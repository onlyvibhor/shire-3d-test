// Riding Vibhor's bicycle: pedal, brake, steer and lean into corners; slopes slow you down or speed you up;
// hop with Space; hit something hard (or land badly) and you're thrown off, the bike skids onto its side,
// and you can walk back and get on again. The bike lives outside Home and stays wherever you leave it.
import * as THREE from 'three';
import { makeBicycle } from './jaipur.js';
import { hit, clearRun } from './characters.js';
import { sfx } from './audio.js';
import { PINK } from './lookmode.js';
import { levelY, aloft, blockedMove, slideMove } from './levels.js';
import { solidAt, solidsNear } from './solids.js';
import { createDriver } from './drive.js';

const WHEELBASE = 1.06;
const G = 9.8;

// The bicycle's handling. Other vehicles (the Pink City island's car and motorcycle) pass their own.
export const BICYCLE = {
  make: () => makeBicycle('#2f6bff'),
  name: 'Your bicycle',
  kind: 'bicycle',
  wheelbase: WHEELBASE,
  accel: 2.2,
  sprintAccel: 3.4,
  top: 8,
  sprintTop: 11,
  maxV: 16,
  reverse: -2,
  brake: 7,
  drag: 0.035,
  steer: 0.55,
  steerFade: 0.45,
  leanMax: 0.4,
  hop: 4.6,
  crashAt: 12,
  throwOff: true,
  radius: 0.42,
  bell: 'bell',
  color: '#2f6bff',
  keys: '<kbd>W</kbd> pedal <kbd>S</kbd> brake <kbd>A</kbd><kbd>D</kbd> steer <kbd>Shift</kbd> sprint <kbd>Space</kbd> hop <kbd>B</kbd> bell <kbd>X</kbd> get off',
  toast: '<b>🚲 On your bike.</b> <kbd>W</kbd> pedal · <kbd>S</kbd> brake · <kbd>A</kbd><kbd>D</kbd> steer · <kbd>Space</kbd> hop · <kbd>B</kbd> bell · <kbd>X</kbd> get off',
};

const hitDir = new THREE.Vector3();
const hitQ = new THREE.Quaternion();
let lastHitToast = -99;
export function createRide({ scene, player, state, colliders, npcs, groundAt, walkY, heightAt, SEA_LEVEL, jettyAt, onFerry, ui, home, spec = BICYCLE, obstacles = null, surfaceAt = null, fx = null }) {
  const V = { ...BICYCLE, ...spec };
  const bike = V.make();
  // the rider and the bike lean and pitch together inside this frame
  const rig = new THREE.Group();
  const lean = new THREE.Group();
  rig.add(lean);
  scene.add(rig);
  lean.add(bike);
  const seat = new THREE.Group(); // the rider (on a car's springs, they go with the body)
  lean.add(seat);
  // a little ring so the parked bike is easy to spot
  const ringR = Math.max(0.75, V.radius + 0.4);
  const marker = new THREE.Mesh(new THREE.RingGeometry(ringR, ringR + 0.15, 32), new THREE.MeshBasicMaterial({ color: V.color, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
  marker.rotation.x = -Math.PI / 2;
  marker.position.y = 0.05;
  rig.add(marker);

  const R = {
    active: false,
    v: 0, // forward speed, m/s
    heading: home.heading,
    steer: 0,
    leanAngle: 0,
    pitch: 0,
    vy: 0,
    air: 0,
    fallen: null, // { side, t } while the bike lies on its side
    stunUntil: 0,
    crankDist: 0,
  };
  const pos = new THREE.Vector3(home.x, 0, home.z);
  // (up on the Pink City island's skyway, the floor you're on: levels.js)
  const base = () => rig.position.y - R.air;
  const ground = (x, z) => {
    const d = onFerry(x, z);
    if (d !== null) return d;
    const j = jettyAt(x, z);
    return j ? j.y : levelY(x, z, base());
  };
  const slid = { x: 0, z: 0 };
  const water = (x, z) => !jettyAt(x, z) && onFerry(x, z) === null && heightAt(x, z) < SEA_LEVEL + 0.5;
  function place() {
    rig.position.set(pos.x, ground(pos.x, pos.z) + R.air, pos.z);
    rig.rotation.y = R.heading;
    lean.rotation.set(R.pitch, 0, R.leanAngle, 'YXZ');
  }
  // parked: standing on its kickstand, leaning a touch
  function park() {
    R.leanAngle = V.kind === 'car' ? 0 : 0.12;
    R.pitch = 0;
    R.air = 0;
    if (V.kind === 'car') {
      // level with the ground it's left on
      const s = Math.sin(R.heading);
      const c = Math.cos(R.heading);
      const at = (f, l) => ground(pos.x + s * f + c * l, pos.z + c * f - s * l);
      R.pitch = THREE.MathUtils.clamp(-Math.atan2(at(1.2, 0) - at(-1.2, 0), 2.4), -0.5, 0.5);
      R.leanAngle = THREE.MathUtils.clamp(Math.atan2(at(0, 0.8) - at(0, -0.8), 1.6), -0.4, 0.4);
    }
    place();
  }
  // (a vehicle taken up on the skyway starts up there)
  if (home.y !== undefined) rig.position.y = home.y;
  // (Pink City island) cars and motorcycles have an engine and tyres of their own: drive.js
  const driver =
    PINK && V.drive
      ? createDriver({
          V, R, pos, rig, lean, seat, bike, water, colliders, obstacles, state, player, ui, fx,
          surfaceAt: surfaceAt || (() => 'road'),
          special: (x, z) => onFerry(x, z) ?? jettyAt(x, z)?.y ?? null,
          people: (t, x, z) => people(t, x, z),
          crash: (t, why) => crash(t, why),
        })
      : null;
  park();

  // the thing you walk up to and press E on
  const interact = { kind: 'ride', label: V.name, verb: V.kind === 'car' ? 'Drive' : 'Ride', x: pos.x, z: pos.z };

  function mount() {
    if (R.active || state.indoor) return;
    R.fallen = null;
    R.active = true;
    R.v = 0;
    R.steer = 0;
    R.vy = 0;
    R.air = 0;
    R.prevG = undefined;
    player.react = null;
    player.parts.tilt.quaternion.identity();
    seat.add(player.root);
    if (bike.userData.hide) player.root.visible = false;
    player.root.position.set(bike.userData.mount.seatX || 0, 0, 0);
    player.root.rotation.set(0, 0, 0);
    player.mount = bike.userData.mount;
    state.pos.set(pos.x, ground(pos.x, pos.z), pos.z);
    state.heading = R.heading;
    state.target = null;
    marker.visible = false;
    sfx(V.bell);
    ui.toast(V.toast, 5200, { quiet: true });
    const kb = document.querySelector('.ridebar__keys');
    if (kb) kb.innerHTML = V.keys;
    driver?.start(rig.position.y);
    document.body.classList.add('is-riding');
  }

  function release(dir) {
    // put the player back in the world where the bike is
    scene.add(player.root);
    if (bike.userData.hide) player.root.visible = true;
    if (driver) {
      rig.position.y = driver.leave();
      R.air = 0;
    }
    player.mount = null;
    R.active = false;
    document.body.classList.remove('is-riding');
    const side = new THREE.Vector3(Math.cos(R.heading), 0, -Math.sin(R.heading)).multiplyScalar(driver && dir && V.kind === 'car' ? -1.7 : dir);
    const shut = () => blockedMove(pos.x, pos.z, pos.x + side.x * 0.9, pos.z + side.z * 0.9, base());
    if (shut() && driver) side.negate();
    if (shut()) side.set(0, 0, 0);
    if (solidAt(pos.x + side.x * 0.9, pos.z + side.z * 0.9)) {
      side.negate();
      if (shut() || solidAt(pos.x + side.x * 0.9, pos.z + side.z * 0.9)) side.set(0, 0, 0);
    }
    state.pos.set(pos.x + side.x * 0.9, 0, pos.z + side.z * 0.9);
    state.pos.y = ground(state.pos.x, state.pos.z);
    state.heading = R.heading;
    state.speed = 0;
  }

  function dismount() {
    if (!R.active) return;
    if (driver && R.air > 1) return; // (not in mid-air)
    release(1);
    R.v = 0;
    park();
    marker.visible = true;
  }

  function crash(t, why) {
    if (!R.active) return;
    const speed = Math.abs(R.v);
    const slide = R.v * (driver ? 0.35 : 0.6);
    release(0);
    // thrown forward off the bike
    const fwd = new THREE.Vector3(Math.sin(R.heading), 0, Math.cos(R.heading));
    const fling = 1.1 + speed * 0.12;
    if (!blockedMove(pos.x, pos.z, pos.x + fwd.x * fling, pos.z + fwd.z * fling, base())) state.pos.addScaledVector(fwd, fling);
    state.pos.y = ground(state.pos.x, state.pos.z);
    state.vy = 3;
    hit(player, 'fall', new THREE.Vector3(0, 0, 1), t, { angry: false });
    R.stunUntil = t + 2.6;
    R.fallen = { side: R.leanAngle >= 0 ? 1 : -1, t, slide };
    R.v = 0;
    marker.visible = true;
    sfx('crash');
    ui.toast(`<b>💥 ${why}</b> You came off the ${V.kind === 'motorbike' ? 'motorcycle' : 'bike'}. Walk back to it and press <kbd>E</kbd> to get on again.`, 5200, { quiet: true });
  }

  // summon the bike next to you (from Home's panel) and hop on
  function bring() {
    if (state.indoor) return false;
    const fwd = new THREE.Vector3(Math.sin(state.heading), 0, Math.cos(state.heading));
    const feet = state.pos.y - (state.air || 0);
    const k = blockedMove(state.pos.x, state.pos.z, state.pos.x + fwd.x * 1.5, state.pos.z + fwd.z * 1.5, feet) ? 0 : 1.5;
    pos.set(state.pos.x + fwd.x * k, 0, state.pos.z + fwd.z * k);
    rig.position.y = feet;
    R.heading = state.heading;
    R.fallen = null;
    park();
    mount();
    return true;
  }

  const tmp = new THREE.Vector3();
  function people(t, nx, nz) {
    // people: you brake hard rather than go over the handlebars; at speed they go flying (and get up
    // furious), slower they stagger out of the way
    for (const n of npcs) {
      if (!n.p.root.visible) continue;
      (n.p.parts.tilt || n.p.root).getWorldPosition(tmp);
      const ddx = tmp.x - nx;
      const ddz = tmp.z - nz;
      if (Math.hypot(ddx, ddz) < V.radius + 0.3 && Math.abs(tmp.y - state.pos.y) < 1.5 && Math.abs(R.v) > 2) {
        // (the earlier island: just the hard brake)
        if (!PINK) {
          R.v *= 0.5;
          continue;
        }
        const sp = Math.abs(R.v);
        // the push: mostly the way you're going, partly away from where you hit them
        const fx = Math.sin(R.heading) * Math.sign(R.v);
        const fz = Math.cos(R.heading) * Math.sign(R.v);
        const l = Math.hypot(ddx, ddz) || 1;
        hitDir.set(fx * 0.7 + (ddx / l) * 0.5, 0, fz * 0.7 + (ddz / l) * 0.5).normalize();
        // (only as far as the open ground goes: nobody lands inside a wall)
        const room = clearRun(colliders, tmp.x, tmp.z, hitDir.x, hitDir.z, 4.5);
        n.p.root.getWorldQuaternion(hitQ);
        hitDir.applyQuaternion(hitQ.invert());
        const type = sp > 4.5 && !n.rider ? 'thrown' : 'stumble';
        if (hit(n.p, type, hitDir, t, { speed: sp, room })) {
          sfx(type === 'thrown' ? 'crash' : 'bump', { gap: 0.4 });
          if (type === 'thrown' && t - lastHitToast > 20) {
            lastHitToast = t;
            ui.toast(`<b>Whoa!</b> You sent ${n.role ? `a ${n.role.toLowerCase()}` : 'someone'} flying. They’re fine, just furious.`, 2600);
          }
        }
        R.v *= type === 'thrown' ? 0.7 : 0.5;
      }
    }
  }
  function update(t, dt, keys) {
    // a bike on the ground slides to a stop and lies on its side
    if (R.fallen) {
      const f = R.fallen;
      const u = Math.min(1, (t - f.t) / 0.45);
      R.leanAngle = THREE.MathUtils.lerp(R.leanAngle, f.side * 1.42, u);
      if (f.slide > 0.05) {
        slideMove(pos.x, pos.z, pos.x + Math.sin(R.heading) * f.slide * dt, pos.z + Math.cos(R.heading) * f.slide * dt, base(), slid);
        pos.x = slid.x;
        pos.z = slid.z;
        f.slide *= Math.exp(-dt * 3);
      }
      R.air = Math.max(0, R.air - dt * 4);
      place();
      rig.position.y -= Math.abs(Math.sin(R.leanAngle)) * 0.05;
    }
    // while you're on it, the bike shouldn't offer itself as something to ride
    interact.x = R.active ? 1e6 : pos.x;
    interact.z = R.active ? 1e6 : pos.z;
    interact.verb = R.fallen ? 'Pick it up and ride' : V.kind === 'car' ? 'Drive' : 'Ride';
    interact.label = R.fallen ? `${V.name} (on its side)` : V.name;
    marker.material.opacity = 0.35 + Math.sin(t * 3) * 0.2;
    if (!R.active) return;
    if (driver) return driver.update(t, dt, keys);

    const fwdKey = keys.has('w') || keys.has('arrowup');
    const brake = keys.has('s') || keys.has('arrowdown');
    const left = keys.has('a') || keys.has('arrowleft');
    const right = keys.has('d') || keys.has('arrowright');
    const sprint = keys.has('shift');
    const grounded = R.air <= 0.001;

    // pedalling, braking, rolling resistance and air drag
    let acc = 0;
    if (fwdKey && grounded) acc += sprint ? V.sprintAccel : V.accel;
    if (brake) acc += R.v > 0.2 ? -V.brake : R.v > V.reverse * 0.8 ? -1.6 * (V.kind === 'car' ? 2 : 1) : 0;
    acc -= Math.sign(R.v) * (0.25 + V.drag * R.v * R.v);
    // slope: compare the ground under each wheel
    const hw = V.wheelbase / 2;
    const fx = pos.x + Math.sin(R.heading) * hw;
    const fz = pos.z + Math.cos(R.heading) * hw;
    const bx = pos.x - Math.sin(R.heading) * hw;
    const bz = pos.z - Math.cos(R.heading) * hw;
    const slope = Math.atan2(ground(fx, fz) - ground(bx, bz), V.wheelbase);
    let pull = G * Math.sin(slope) * 0.85;
    // (Pink City island) a low gear: pedalling gets a bicycle up the steep ramps, slowly
    if (PINK && V.kind === 'bicycle' && fwdKey && R.v >= 0) pull = Math.min(pull, V.accel * 0.55);
    if (grounded) acc -= pull;
    R.v += acc * dt;
    // pedalling can't push past a cruising speed (sprinting a bit more); hills can still run you faster
    const top = sprint ? V.sprintTop : V.top;
    if (fwdKey && R.v > top) R.v -= (R.v - top) * Math.min(1, dt * 2);
    R.v = THREE.MathUtils.clamp(R.v, V.reverse, V.maxV);
    if (Math.abs(R.v) < 0.05 && !fwdKey) R.v = 0;

    // steering: tighter at low speed, gentle at speed; the bike leans into the turn
    const maxSteer = V.steer / (1 + Math.abs(R.v) * V.steerFade);
    const want = (left ? 1 : 0) - (right ? 1 : 0);
    R.steer = THREE.MathUtils.lerp(R.steer, want * maxSteer, Math.min(1, dt * 6));
    const yawRate = (R.v * Math.tan(R.steer)) / V.wheelbase;
    bike.userData.steer?.(R.steer * 1.4);
    R.heading += yawRate * dt;
    // a sturdy ride: the bike leans into turns but only so far, and doesn't wobble
    // (a car doesn't lean in; it rolls a touch the other way)
    const leanTarget = V.leanMax > 0 ? THREE.MathUtils.clamp(-Math.atan((R.v * yawRate) / G) * 0.7, -V.leanMax, V.leanMax) : THREE.MathUtils.clamp(Math.atan((R.v * yawRate) / G) * 0.12, -0.06, 0.06);
    R.leanAngle = THREE.MathUtils.lerp(R.leanAngle, leanTarget, Math.min(1, dt * 6));
    R.pitch = THREE.MathUtils.lerp(R.pitch, -slope, Math.min(1, dt * 8));

    // hop
    if (keys.has(' ') && grounded && V.hop) {
      R.vy = V.hop;
      sfx('jump');
    }
    if (keys.has('b')) sfx(V.bell, { gap: 0.6 });

    // move, with collisions against the world
    const step = R.v * dt;
    let nx = pos.x + Math.sin(R.heading) * step;
    let nz = pos.z + Math.cos(R.heading) * step;
    if (water(nx, nz)) {
      // the shore stops you; only a flat-out plunge goes in
      if (Math.abs(R.v) > 13 && V.throwOff) return crash(t, 'Splash!');
      R.v = 0;
      nx = pos.x;
      nz = pos.z;
    }
    // up on the skyway, the ground's posts, trees and people are far below
    const high = aloft(pos.x, pos.z, base());
    for (const c of high ? [] : base() - groundAt(pos.x, pos.z) < 0.8 ? [...solidsNear(nx, nz, V.radius + 0.4), ...colliders] : colliders) {
      if (c.walkers) continue;
      if (c.box) {
        const b = c.box;
        const pad = V.radius - 0.02;
        if (nx > b.minX - pad && nx < b.maxX + pad && nz > b.minZ - pad && nz < b.maxZ + pad) {
          if (Math.abs(R.v) > V.crashAt && V.throwOff) return crash(t, 'Crash!');
          if (Math.abs(R.v) > 6) sfx('crash', { gap: 0.8 });
          nx = pos.x;
          nz = pos.z;
          R.v *= -0.15;
        }
        continue;
      }
      const dx = nx - c.x;
      const dz = nz - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + V.radius;
      if (d < min && d > 1e-4) {
        // how hard are we riding into it? only a flat-out head-on hit throws you off; anything less
        // stops or slows you and slides you along
        const nxu = dx / d;
        const nzu = dz / d;
        const into = -(Math.sin(R.heading) * nxu + Math.cos(R.heading) * nzu) * R.v;
        if (into > V.crashAt && V.throwOff) return crash(t, 'Crash!');
        if (into > 6 && !V.throwOff) sfx('crash', { gap: 0.8 });
        nx = c.x + nxu * min;
        nz = c.z + nzu * min;
        if (into > 0) R.v *= into > 2.5 ? 0.45 : 0.85;
      }
    }
    // moving traffic (the Pink City island's cars and motorcycles)
    for (const c of obstacles?.() || []) {
      if (c.y !== undefined && Math.abs(c.y - base()) > 2.5) continue;
      const dx = nx - c.x;
      const dz = nz - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + V.radius;
      if (d < min && d > 1e-4) {
        const into = -(Math.sin(R.heading) * (dx / d) + Math.cos(R.heading) * (dz / d)) * R.v;
        if (into > V.crashAt && V.throwOff) return crash(t, 'Crash!');
        nx = c.x + (dx / d) * min;
        nz = c.z + (dz / d) * min;
        if (into > 0) {
          if (into > 4) sfx('crash', { gap: 0.8 });
          R.v *= 0.4;
        }
      }
    }
    if (!high) people(t, nx, nz);
    // the skyway's railings, ramp sides and podium walls: slide along them
    if (slideMove(pos.x, pos.z, nx, nz, base(), slid)) {
      if (Math.abs(R.v) > 6) sfx('crash', { gap: 0.8 });
      R.v *= 0.97;
    }
    nx = slid.x;
    nz = slid.z;
    pos.x = nx;
    pos.z = nz;
    // off the end of a ramp (or over a drop) at speed: you fly, carrying the climb you had
    const gNew = ground(pos.x, pos.z);
    if (R.prevG !== undefined) {
      const drop = R.prevG - gNew;
      if (R.air > 0 || R.vy !== 0) R.air = Math.max(0, R.air + drop);
      else if (drop > 0.3 && Math.abs(R.v) > 4) {
        R.air = drop;
        R.vy = Math.abs(R.v) * Math.sin(Math.max(0, R.prevSlope || 0)) * 1.3;
        if (R.air > 0.8) sfx('jump');
      }
    }
    R.prevG = gNew;
    // remember the climb for a moment: at a ramp's lip the front wheel is already over the edge, so
    // the slope under the wheels then reads downhill
    if (grounded) R.prevSlope = Math.max(slope, (R.prevSlope || 0) * Math.exp(-dt * 2.5));

    // gravity and landing
    if (R.vy !== 0 || R.air > 0) {
      R.vy -= 18 * dt;
      R.air += R.vy * dt;
      if (R.air <= 0) {
        // only a big drop throws you; the wheels soak up hops and kerbs
        if (R.vy < -15 && V.throwOff) {
          R.air = 0;
          R.vy = 0;
          return crash(t, 'Bad landing!');
        }
        if (R.vy < -4) sfx('land');
        R.air = 0;
        R.vy = 0;
      }
    }
    // flying off a drop: keep the airborne height relative to falling ground
    place();

    // the rider pedals in step with the distance travelled
    bike.userData.spin(step);
    player.crank = bike.userData.crank();
    state.pos.set(pos.x, rig.position.y, pos.z);
    state.heading = R.heading;
    state.speed = Math.abs(R.v);
    state.air = R.air;
  }

  // move the (parked) bike to a spot and heading: a borrowed bicycle becomes this one for a while
  function placeAt(x, z, heading, y) {
    if (R.active) return;
    pos.set(x, 0, z);
    // (with a height: where it is up on the skyway; without, on the ground)
    rig.position.y = y ?? -1e4;
    R.heading = heading;
    R.fallen = null;
    R.v = 0;
    park();
    marker.visible = true;
  }

  const api = {
    spec: V,
    get active() {
      return R.active;
    },
    get speed() {
      return R.v;
    },
    get stunned() {
      return R.stunUntil;
    },
    get driver() {
      return R.active ? driver : null;
    },
    get pedaling() {
      return R.active && R.v > 0.3;
    },
    interact,
    bike,
    mount,
    dismount,
    bring,
    placeAt,
    get heading() {
      return R.heading;
    },
    update,
    pos,
  };
  interact.vehicle = api;
  api.dispose = () => {
    if (R.active) dismount();
    scene.remove(rig);
  };
  api.mountNow = () => mount();
  return api;
}

// Several vehicles behind the one interface the game talks to: whichever you're on is "the ride";
// the bicycle is the one Home can bring you.
export function createGarage(first) {
  const list = [first];
  const cur = () => list.find((v) => v.active) || first;
  return {
    list,
    add(v) {
      list.push(v);
    },
    remove(v) {
      const i = list.indexOf(v);
      if (i > 0) list.splice(i, 1);
      v.dispose?.();
    },
    get active() {
      return list.some((v) => v.active);
    },
    get speed() {
      return cur().speed;
    },
    get stunned() {
      return Math.max(...list.map((v) => v.stunned || 0));
    },
    get pedaling() {
      return cur().pedaling && cur().spec.kind === 'bicycle';
    },
    get kind() {
      return cur().spec.kind;
    },
    get driver() {
      return cur().driver;
    },
    get spec() {
      return cur().spec;
    },
    get interact() {
      return first.interact;
    },
    get bike() {
      return first.bike;
    },
    mount: (v) => (v || first).mount(),
    dismount: () => cur().dismount(),
    bring: () => first.bring(),
    placeAt: (...a) => first.placeAt(...a),
    // the bicycle's own place (the borrowed-bike game moves it about)
    get heading() {
      return first.heading;
    },
    update(t, dt, keys) {
      for (const v of list) v.update(t, dt, keys);
    },
    get pos() {
      return first.pos;
    },
  };
}
