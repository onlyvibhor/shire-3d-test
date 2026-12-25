// Taking a car or motorcycle out on the Pink City island (?look=pink): cardrive.js works out what the
// machine does, this puts it in the world. It climbs ramps and flies off them, glances along walls and
// railings, bumps other traffic, leaves smoke and rubber behind, and keeps score of the showing off.
import * as THREE from 'three';
import { createDrive } from './cardrive.js';
import { groundAt } from './world.js';
import { solidsNear, wayOut } from './solids.js';
import { blockedMove, aloft, levelY } from './levels.js';
import { sfx } from './audio.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const GRAV = 16;
const TURNS = [0.05, 0.1, 0.18, 0.3, 0.45, 0.65, 0.9, 1.15, 1.4];

// a game controller, if there is one: triggers for the pedals, the left stick to steer
const pad = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false, on: false };
function readPad() {
  pad.on = false;
  const list = navigator.getGamepads?.() || [];
  for (const g of list) {
    if (!g || !g.connected || g.mapping !== 'standard') continue;
    const dead = (x) => (Math.abs(x) < 0.12 ? 0 : (x - Math.sign(x) * 0.12) / 0.88);
    pad.throttle = g.buttons[7]?.value || 0;
    pad.brake = g.buttons[6]?.value || 0;
    pad.steer = -dead(g.axes[0] || 0);
    pad.handbrake = !!g.buttons[0]?.pressed;
    pad.boost = !!(g.buttons[2]?.pressed || g.buttons[5]?.pressed);
    pad.horn = !!g.buttons[1]?.pressed;
    pad.on = pad.throttle > 0.02 || pad.brake > 0.02 || Math.abs(pad.steer) > 0 || pad.handbrake || pad.boost || pad.horn;
    if (pad.on) break;
  }
  return pad;
}

export function createDriver({ V, R, pos, rig, lean, seat, bike, special, water, surfaceAt, colliders, obstacles, people, state, player, ui, crash, fx }) {
  const D = createDrive(V.drive);
  const u = bike.userData;
  const isBike = !!V.drive.bike;
  const S = V.size;
  const half = S.half * 0.8;
  const vel = { x: 0, z: 0 };
  // Y: how high the wheels are; gnd: the floor under them
  let Y = 0;
  let gnd = 0;
  let vy = 0;
  let airT = 0;
  let topAir = 0;
  let seeY = 0; // (the eye's version: kerbs smoothed off)
  let pitch = 0;
  let roll = 0;
  let surface = 'road';
  let jolt = 0;
  let near = [];
  let high = false;
  let hbHold = 0;
  let wheelie = 0;
  let safe = [];
  let safeAt = 0;
  let resetAt = -9;
  let now = 0;
  const skill = { points: 0, kind: '', chain: 1, calm: 0, banked: 0, flash: 0, best: Number(localStorage.getItem('shire-drive-best') || 0), parts: new Set() };
  const passed = new Map();

  const ref = () => (Y - gnd > 0.25 ? Y - 0.55 : gnd);
  const floor = (x, z, prev) => special(x, z) ?? levelY(x, z, prev);
  // is there something in the way of this small step: a railing, a wall, a cliff, the sea?
  function wall(x0, z0, x1, z1, prev) {
    if (blockedMove(x0, z0, x1, z1, prev)) return true;
    if (Y - gnd < 1.2 && water(x1, z1)) return true;
    return floor(x1, z1, prev) - prev > Math.max(0.6, Math.hypot(x1 - x0, z1 - z0) * 1.5);
  }

  function award(kind, pts, t) {
    if (pts <= 0) return;
    skill.points += pts;
    skill.kind = kind;
    skill.calm = 0;
    skill.parts.add(kind);
    skill.chain = Math.min(5, skill.parts.size);
  }
  function thump(power, x, z) {
    if (power < 1.2) return;
    jolt = Math.min(1, Math.max(jolt, power / 14));
    sfx(power > 5 ? 'crash' : 'bump', { gap: power > 5 ? 0.45 : 0.3 });
    if (power > 2.5) fx?.sparks(x, Y + 0.5, z, Math.min(18, power * 1.4), vel);
    if (power > 9) (skill.points = 0), skill.parts.clear(), (skill.lost = now);
  }

  // push off something solid touching the car at (ox, oz) from its middle along the nose
  function strike(nx, nz, along, bounce, vx = 0, vz = 0) {
    D.vel(vel);
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    // the touching end also swings with the car's turning
    const sx = vel.x + c * D.r * along - vx;
    const sz = vel.z - s * D.r * along - vz;
    const vn = sx * nx + sz * nz;
    if (vn >= 0) return 0;
    const arm = along * (c * nx - s * nz);
    const j = (-(1 + bounce) * vn) / (1 + (arm * arm) / D.Iz);
    // and scrape along it a little
    const tx = sx - vn * nx;
    const tz = sz - vn * nz;
    const tl = Math.hypot(tx, tz) || 1;
    const f = Math.min(tl * 0.5, j * 0.12);
    D.setVel(vel.x + nx * j - (tx / tl) * f, vel.z + nz * j - (tz / tl) * f);
    D.r = clamp(D.r + (arm * j * 0.7) / D.Iz, -3.5, 3.5);
    return -vn;
  }

  let thrown = false;
  function onMove(dx, dz, h) {
    let nx = pos.x + dx;
    let nz = pos.z + dz;
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    // ----- posts, trees, walls, other cars: two rounds along the body -----
    if (Y - gnd < 2.2)
      for (const off of isBike ? [0] : [S.len, -S.len]) {
        for (const k of near) {
          const px = nx + s * off;
          const pz = nz + c * off;
          let ox;
          let oz;
          let min;
          if (k.box) {
            const b = k.box;
            const qx = clamp(px, b.minX, b.maxX);
            const qz = clamp(pz, b.minZ, b.maxZ);
            ox = px - qx;
            oz = pz - qz;
            min = S.r;
            if (ox === 0 && oz === 0) {
              // right inside: out through the nearest face
              const e = [px - b.minX, b.maxX - px, pz - b.minZ, b.maxZ - pz];
              const i = e.indexOf(Math.min(...e));
              ox = i === 0 ? -1e-3 : i === 1 ? 1e-3 : 0;
              oz = i === 2 ? -1e-3 : i === 3 ? 1e-3 : 0;
              min = S.r + e[i];
            }
          } else {
            ox = px - k.x;
            oz = pz - k.z;
            min = k.r + S.r;
          }
          const d = Math.hypot(ox, oz);
          if (d >= min || d < 1e-6) continue;
          const ux = ox / d;
          const uz = oz / d;
          nx += ux * (min - d);
          nz += uz * (min - d);
          const power = strike(ux, uz, off, k.moving ? 0.35 : 0.18, k.vx || 0, k.vz || 0);
          if (power > V.crashAt && V.throwOff) {
            thrown = 'Crash!';
            return false;
          }
          if (power > 0) thump(power, px - ux * S.r, pz - uz * S.r);
          if (k.moving && power > 1.5) k.hit?.(-ux, -uz, power);
        }
      }
    // ----- railings, ramp sides, podiums, the shore -----
    const prev = ref();
    if (wall(pos.x, pos.z, nx, nz, prev)) {
      const mx = nx - pos.x;
      const mz = nz - pos.z;
      const len = Math.hypot(mx, mz) || 1e-6;
      const way = Math.atan2(mx, mz);
      D.vel(vel);
      const v = Math.hypot(vel.x, vel.z);
      let out = null;
      for (const a of TURNS) {
        for (const k of [1, -1]) if (!wall(pos.x, pos.z, pos.x + Math.sin(way + k * a) * len, pos.z + Math.cos(way + k * a) * len, prev)) {
          out = k * a;
          break;
        }
        if (out !== null) break;
      }
      if (out !== null) {
        // glance along it: keep the speed that runs along, and let the nose follow
        const w = way + out;
        const keep = v * (1 - 0.45 * (1 - Math.cos(out)));
        if (v > 1) D.heading += clamp(out, -0.3, 0.3) * 0.3 * (D.u >= 0 ? 1 : -1);
        D.setVel(Math.sin(w) * keep, Math.cos(w) * keep);
        D.r *= 0.9;
        nx = pos.x + Math.sin(w) * len;
        nz = pos.z + Math.cos(w) * len;
        thump(v * Math.sin(Math.abs(out)) * 0.9, nx, nz);
      } else {
        if (v > V.crashAt && V.throwOff) {
          thrown = 'Crash!';
          return false;
        }
        D.setVel(-vel.x * 0.18, -vel.z * 0.18);
        D.r *= 0.5;
        nx = pos.x;
        nz = pos.z;
        thump(v, pos.x + s, pos.z + c);
      }
    }
    pos.x = nx;
    pos.z = nz;
    // ----- up and down -----
    const g = floor(nx, nz, ref());
    const raw = (g - gnd) / h;
    gnd = g;
    vy -= (GRAV + (Y - g < 0.22 ? 14 : 0)) * h;
    Y += vy * h;
    if (Y <= g) {
      if (airT > 0.22) {
        const drop = Math.max(0, clamp(raw, -12, 12) - vy);
        D.heaveV -= Math.min(2.6, drop * 0.22);
        if (drop > 4) sfx('land', { gap: 0.3 });
        jolt = Math.min(1, Math.max(jolt, (drop - 5) / 22));
        fx?.dust(nx, g, nz, surface, Math.min(14, drop));
        if (airT > 0.55) award('Air', Math.round(airT * 220 + topAir * 60));
        if (V.throwOff && drop > 17) {
          thrown = 'Bad landing!';
          return false;
        }
        vy = 0;
      }
      Y = g;
      airT = 0;
      topAir = 0;
      vy = lerp(vy, clamp(raw, -14, Math.max(2, Math.abs(D.u) * 0.75)), Math.min(1, h * 14));
    } else {
      airT += h;
      topAir = Math.max(topAir, Y - g);
    }
    return true;
  }

  // the corners of a car reach further than its middle: keep them out of railings and walls too
  function corners() {
    if (isBike || Math.abs(D.u) < 0.4) return;
    const dir = D.u > 0 ? 1 : -1;
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    const p0 = ref();
    const mx = pos.x + s * S.len * 0.8 * dir;
    const mz = pos.z + c * S.len * 0.8 * dir;
    const pm = wall(pos.x, pos.z, mx, mz, p0) ? null : floor(mx, mz, p0);
    if (pm === null) {
      // the nose is in it: which way round is shorter, and is it a glance or a head-on?
      const l = S.len * 0.8;
      let out = null;
      for (const q of TURNS) {
        for (const k of [1, -1]) {
          const w = D.heading + k * q;
          if (!wall(pos.x, pos.z, pos.x + Math.sin(w) * l * dir, pos.z + Math.cos(w) * l * dir, p0)) {
            out = k * q;
            break;
          }
        }
        if (out !== null) break;
      }
      if (out !== null && Math.abs(out) < 1.2) {
        const v = Math.hypot(D.u, D.w);
        const loss = 1 - 0.5 * (1 - Math.cos(out));
        thump(v * Math.sin(Math.abs(out)) * 0.9, mx, mz);
        D.heading += out + Math.sign(out) * 0.02;
        D.w = -Math.sign(out) * Math.min(1, v * 0.05);
        D.u *= loss;
        D.r *= 0.4;
        return;
      }
    }
    const at = (k) => {
      if (pm === null) return true;
      return wall(mx, mz, mx + s * S.len * 0.75 * dir + c * k * S.half * 0.85, mz + c * S.len * 0.75 * dir - s * k * S.half * 0.85, pm);
    };
    const L = at(1);
    const Rr = at(-1);
    if (L && Rr) {
      if (Math.abs(D.u) > 2) thump(Math.abs(D.u) * 0.7, mx, mz);
      D.u *= -0.15;
      D.w *= 0.5;
      const bx = pos.x - s * dir * 0.06;
      const bz = pos.z - c * dir * 0.06;
      if (!wall(pos.x, pos.z, bx, bz, p0)) (pos.x = bx), (pos.z = bz);
    } else if (L || Rr) {
      const k = L ? 1 : -1;
      D.heading -= k * dir * 0.022;
      D.r *= 0.8;
      D.w = Math.min(Math.abs(D.w), 1) * -k * 0.4;
      D.u *= 0.994;
      const bx = pos.x - c * k * 0.05;
      const bz = pos.z + s * k * 0.05;
      if (!wall(pos.x, pos.z, bx, bz, p0)) (pos.x = bx), (pos.z = bz);
      if (Math.abs(D.u) > 8) fx?.sparks(mx + c * k * S.half, Y + 0.45, mz - s * k * S.half, 2, D.vel(vel));
      thump(Math.abs(D.u) > 8 ? 1.6 : 0, mx, mz);
    }
  }

  function start(y) {
    gnd = floor(pos.x, pos.z, y);
    Y = seeY = gnd;
    vy = airT = topAir = 0;
    pitch = roll = wheelie = jolt = 0;
    D.stop();
    D.heading = R.heading;
    if (D.spec.boost) D.boost = Math.max(D.boost, 0.6);
    skill.points = 0;
    skill.parts.clear();
    safe = [];
    place(0);
  }

  // back on its wheels where it last had room
  function reset(t) {
    if (t - resetAt < 1) return;
    resetAt = t;
    const p = safe.length > 2 ? safe[Math.max(0, safe.length - 4)] : safe[0];
    if (!p) return;
    pos.x = p.x;
    pos.z = p.z;
    R.heading = p.h;
    const b = D.boost;
    start(p.y + 0.3);
    D.boost = b;
    sfx('whoosh', { gap: 0.3 });
  }

  function place(dt) {
    // (no snapping up kerbs: the springs take them)
    seeY = Y - gnd > 0.22 || Math.abs(seeY - Y) > 0.5 ? Y : lerp(seeY, Y, Math.min(1, dt * 22));
    if (dt === 0) seeY = Y;
    rig.position.set(pos.x, seeY, pos.z);
    rig.rotation.y = D.heading;
    if (isBike) {
      const lift = Math.sin(wheelie) * D.spec.b;
      lean.rotation.set(pitch - wheelie, 0, roll, 'YXZ');
      lean.position.y = lift;
    } else {
      lean.rotation.set(pitch, 0, roll, 'YXZ');
      // the body leans and dives on its springs; the wheels stay down
      for (const o of [u.body, seat]) {
        if (!o) continue;
        o.rotation.set(D.dive, 0, D.roll);
        o.position.y = D.heave;
      }
      const hang = Math.min(0.13, Math.max(0, Y - gnd));
      u.drop?.(() => -hang);
    }
    R.air = Math.max(0, seeY - gnd);
  }

  function update(t, dt, keys) {
    now = t;
    const P = readPad();
    const has = (...k) => k.some((x) => keys.has(x));
    if (keys.has(' ') || keys.has('handbrake')) hbHold = keys.has('handbrake') ? 0.7 : 0.05;
    else hbHold = Math.max(0, hbHold - dt);
    const inp = {
      throttle: Math.max(has('w', 'arrowup') ? 1 : 0, P.on ? P.throttle : 0),
      brake: Math.max(has('s', 'arrowdown') ? 1 : 0, P.on ? P.brake : 0),
      steer: clamp((has('a', 'arrowleft') ? 1 : 0) - (has('d', 'arrowright') ? 1 : 0) + (P.on ? P.steer : 0), -1, 1),
      handbrake: !isBike && (hbHold > 0 || (P.on && P.handbrake)),
      boost: has('shift') || (P.on && P.boost),
    };
    if (keys.has('b') || (P.on && P.horn)) sfx(V.bell, { gap: 0.6 });
    if (keys.has('r')) reset(t);
    const grounded = Y - gnd < 0.22;
    if (isBike && (keys.has(' ') || (P.on && P.handbrake)) && grounded) {
      vy = V.hop + Math.max(0, vy);
      Y += 0.23;
      airT = 0.01;
      sfx('jump', { gap: 0.3 });
    }

    // ----- the lie of the land under the wheels -----
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    const { a, b } = D.spec;
    const prev = ref();
    const up = (x, z) => clamp(floor(x, z, prev) - gnd, -1.6, 0.9);
    const gF = up(pos.x + s * a, pos.z + c * a);
    const gB = up(pos.x - s * b, pos.z - c * b);
    const slope = clamp(Math.atan2(gF - gB, a + b), -0.6, 0.6);
    const bank = isBike ? 0 : clamp(Math.atan2(up(pos.x + c * half, pos.z - s * half) - up(pos.x - c * half, pos.z + s * half), 2 * half), -0.4, 0.4);
    surface = aloft(pos.x, pos.z, gnd) ? 'road' : surfaceAt(pos.x, pos.z);

    // what's close enough to hit in this frame
    const v0 = Math.hypot(D.u, D.w);
    const reach = v0 * dt + 3.5;
    high = aloft(pos.x, pos.z, ref());
    near = [];
    if (!high && gnd - groundAt(pos.x, pos.z) < 0.8 && Y - gnd < 2.2) {
      const free = wayOut(pos.x, pos.z, 1);
      if (free) (pos.x = free.x), (pos.z = free.z);
      near.push(...solidsNear(pos.x, pos.z, v0 * dt + S.len + S.r + 0.4));
    }
    if (!high)
      for (const k of colliders) {
        if (k.walkers) continue;
        if (k.box ? pos.x > k.box.minX - reach && pos.x < k.box.maxX + reach && pos.z > k.box.minZ - reach && pos.z < k.box.maxZ + reach : Math.abs(k.x - pos.x) < k.r + reach && Math.abs(k.z - pos.z) < k.r + reach) near.push(k);
      }
    for (const k of obstacles?.() || []) {
      if (k.y !== undefined && Math.abs(k.y - Y) > 2.5) continue;
      const d = Math.hypot(k.x - pos.x, k.z - pos.z);
      if (d < k.r + reach) near.push(k);
      // brushing past someone at speed
      if (v0 > 13 && d < k.r + S.r + 1.7 && d > k.r + S.r * 0.9 && t - (passed.get(k.id) ?? -9) > 4) {
        const rel = Math.hypot((k.vx || 0) - Math.sin(D.heading) * D.u, (k.vz || 0) - Math.cos(D.heading) * D.u);
        if (rel > 7) (passed.set(k.id, t), award('Near miss', 120), sfx('whoosh', { gap: 0.3 }));
      }
    }

    // ----- drive -----
    thrown = false;
    D.step(dt, inp, { grounded, surface, slope: grounded ? slope : 0, bank: grounded ? bank : 0 }, onMove);
    R.heading = D.heading;
    R.v = D.u;
    R.leanAngle = roll;
    if (thrown) {
      sound(null);
      return crash(t, thrown);
    }
    corners();
    R.heading = D.heading;
    // came down in the sea
    if (Y - gnd < 0.3 && water(pos.x, pos.z)) {
      sfx('splash');
      fx?.splash(pos.x, Y, pos.z);
      ui.toast('<b>Splash!</b> Back on dry land.', 2000, { quiet: true });
      resetAt = -9;
      reset(t);
    }
    // people
    const before = D.u;
    R.v = D.u;
    if (!high && grounded) people(t, pos.x, pos.z);
    if (R.v !== before) D.u = isBike ? R.v : lerp(before, R.v, 0.4);
    R.v = D.u;

    // ----- how it sits -----
    const v = Math.hypot(D.u, D.w);
    if (Y - gnd < 0.22) {
      pitch = lerp(pitch, -slope, Math.min(1, dt * 12));
      roll = lerp(roll, isBike ? clamp(-Math.atan((D.u * D.r) / 9.8), -0.85, 0.85) : bank, Math.min(1, dt * (isBike ? 9 : 12)));
    } else {
      // in the air the nose follows the arc
      pitch = lerp(pitch, clamp(-Math.atan2(vy, Math.max(6, Math.abs(D.u))) * 0.7, -0.5, 0.6), Math.min(1, dt * 1.8));
      if (!isBike) roll = lerp(roll, 0, Math.min(1, dt * 1.2));
    }
    if (isBike) wheelie = lerp(wheelie, grounded && D.u < 24 ? clamp((D.ax - 6.5) * 0.075, 0, 0.42) : 0, Math.min(1, dt * 4));
    jolt = Math.max(0, jolt - dt * 2.6);
    place(dt);
    u.steer?.(D.steer);
    u.spin(D.u * dt);
    if (D.lock) u.spinRear?.(-D.u * dt);
    else if (D.spin > 0.05) u.spinRear?.(D.spin * 14 * dt);

    // ----- smoke, dust, rubber -----
    const onRoad = surface === 'road';
    const slide = grounded ? clamp(Math.max(D.slipR - 1.05, D.lock ? 0.7 : 0, D.spin * 0.8) * Math.min(1, v / 5 + D.spin), 0, 1.5) : 0;
    if (fx && u.axles) {
      const A = u.axles;
      for (const k of [1, -1]) {
        const wx = pos.x - s * -A.b + c * k * A.x;
        const wz = pos.z - c * -A.b - s * k * A.x;
        if (slide > 0.12 && onRoad) fx.smoke(wx, gnd + 0.12, wz, slide, dt, D.vel(vel));
        fx.mark(k === 1 ? 0 : 1, wx, gnd, wz, s, c, onRoad && slide > 0.18 ? Math.min(0.62, slide * 0.7) : 0);
        const f = onRoad ? 0 : clamp((v - 5) / 18, 0, 1);
        if (f && grounded) fx.trail(wx, gnd + 0.1, wz, surface, f, dt, D.vel(vel));
      }
      if (D.boosting > 0.3) fx.flame(pos.x - s * (A.f + 0.75), seeY + 0.38, pos.z - c * (A.f + 0.75), s, c, D.boosting, dt, D.vel(vel));
    }
    sound({ on: true, kind: V.sound, rpm: D.spec.electric ? D.rpm : D.rpm / D.spec.redline, load: D.thr, slip: onRoad ? slide : 0, off: onRoad ? 0 : clamp(v / 22, 0, 1), boost: D.boosting, v, air: !grounded, shift: D.shift });

    // ----- keeping score -----
    const angle = Math.abs(D.beta);
    if (!isBike && grounded && angle > 0.17 && D.u > 7) award('Drift', angle * v * dt * 14);
    else skill.calm += dt;
    if (skill.points > 0 && skill.calm > 1.9) {
      const sum = Math.round(skill.points) * skill.chain;
      if (sum >= 60) {
        skill.banked = sum;
        skill.flash = t + 1.8;
        skill.record = sum > skill.best && sum > 400;
        if (sum > skill.best) localStorage.setItem('shire-drive-best', (skill.best = sum));
        if (sum > 250) sfx('collect', { n: Math.min(4, Math.floor(sum / 600)) });
      }
      skill.points = 0;
      skill.parts.clear();
      skill.chain = 1;
    }
    // somewhere to come back to
    if (grounded && t > safeAt && !near.length && onRoad) {
      safeAt = t + 0.4;
      safe.push({ x: pos.x, z: pos.z, y: gnd, h: D.heading });
      if (safe.length > 12) safe.shift();
    }
    if (!safe.length) safe.push({ x: pos.x, z: pos.z, y: gnd, h: D.heading });

    player.crank = u.crank();
    state.pos.set(pos.x, seeY, pos.z);
    state.heading = D.heading;
    state.speed = v;
    state.air = R.air;
  }

  const sound = (s) => (driver.sound = s);
  const driver = {
    D,
    skill,
    sound: null,
    start,
    update,
    get jolt() {
      return jolt;
    },
    get surface() {
      return surface;
    },
    get grounded() {
      return Y - gnd < 0.22;
    },
    get y() {
      return Y;
    },
    get vy() {
      return vy;
    },
    leave() {
      D.stop();
      driver.sound = null;
      if (u.body) (u.body.rotation.set(0, 0, 0), (u.body.position.y = 0));
      u.steer?.(0);
      u.drop?.(() => 0);
      seat.rotation.set(0, 0, 0);
      seat.position.y = 0;
      lean.position.y = 0;
      fx?.mark(0, 0, 0, 0, 0, 0, 0);
      fx?.mark(1, 0, 0, 0, 0, 0, 0);
      return gnd;
    },
  };
  return driver;
}
