// The moving city: traffic that keeps left and goes round the roundabouts, people at work and walking,
// and every vehicle you can take.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rumble } from './pad.js';
import { ROADS, NODES, NODE_R, NODE_Y, ground, roadsAt } from './plan.js';
import { floorAt, collide, inWater, surface } from './phys.js';
import { CARS, MOTO, rideSpec } from '../carspecs.js';
import { rideModel } from '../ridemodels.js';
import { makeCar, makeMotorbike } from '../vehicles.js';
import { createDrive } from '../cardrive.js';
import { cityTune, bump } from './racecraft.js';
import { rolling, massOf, strike, skid, still, dent, mend } from './crash.js';
import { makePerson, animate, hit, flee, giveProp } from '../characters.js';
import { HELLO } from './voices.js';

const TAU = Math.PI * 2;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const CYCLE = { id: 'cycle', model: 'cycle', name: 'A town bicycle', short: 'bicycle', icon: '🚲', color: '#ff7eb0', colours: ['#ff7eb0', '#4fc4c0', '#ffd34d'], sound: null, drive: { bike: true, electric: true, top: 13, launch: 5.5, grip: 1.2, offroad: 0.8, steer: 0.6, steerRate: 6, a: 0.55, b: 0.55 }, size: { half: 0.3, len: 0.35, r: 0.4 } };

// someone in a seat; a low car asks for a smaller person (the seat's own heights stay as they are)
function settle(root, m) {
  const k = m?.scale || 1;
  root.scale.setScalar(k);
  root.position.set(m?.seatX || 0, 0, 0);
}

function makeRide(spec, color) {
  const obj = rideModel(spec.model, color) || (spec.id === 'moto' || spec.id === 'cycle' ? makeMotorbike(color) : makeCar(color));
  return obj;
}

// ---------- vehicles standing about, yours to take ----------
export function createGarage(C) {
  const all = [];
  const cars = CARS;
  let k = 0;
  const add = (spec, x, z, yaw, y = null) => {
    const color = pick(spec.colours || [spec.color]);
    const v = { spec: spec.id === 'cycle' ? spec : rideSpec(spec), obj: makeRide(spec, color), x, z, heading: yaw, y: y ?? floorAt(x, z, 60, 0), color, size: spec.size, mass: massOf(spec), D: rolling(yaw, massOf(spec)) };
    v.obj.position.set(x, v.y, z);
    v.obj.rotation.y = yaw;
    C.scene.add(v.obj);
    all.push(v);
    return v;
  };
  for (const [x, z, yaw] of C.parked) add(cars[k++ % cars.length], x, z, yaw, ground(x, z) + 0.14);
  for (const [x, z, yaw, kind] of C.parkedBikes) add(kind === 'moto' ? MOTO : CYCLE, x, z, yaw, ground(x, z) + 0.14);
  for (const [x, z, yaw] of C.parkedDune) add(cars.find((c) => c.id === 'dune'), x, z, yaw, ground(x, z) + 0.14);
  return {
    all, add,
    update(P, dt = 0) {
      for (const v of all) {
        if (v.driven) continue;
        v.obj.visible = Math.hypot(v.x - P.x, v.z - P.z) < 110;
        if (v.dented && !v.obj.visible) mend(v.obj), (v.dented = false);
        const D = v.D;
        const moving = !still(D);
        if (!v.obj.visible || (!moving && !v.down && Math.abs(v.obj.position.x - v.x) + Math.abs(v.obj.position.z - v.z) < 1e-3)) continue;
        if (moving) {
          skid(v, dt, C.through);
          v.heading = D.heading;
        } else D.setVel(0, (D.r = 0)), (D.heading = v.heading);
        // (two wheels go over when they're hit)
        v.lie = (v.lie || 0) + ((v.down || 0) - (v.lie || 0)) * Math.min(1, dt * 7);
        v.obj.position.set(v.x, v.y, v.z);
        v.obj.rotation.set(0, v.heading, v.lie, 'YXZ');
      }
    },
    near(x, y, z, r = 3) {
      let best = null;
      let bd = r;
      for (const v of all) {
        const d = Math.hypot(v.x - x, v.z - z);
        if (!v.driven && d < bd && Math.abs(v.y - y) < 2) (bd = d), (best = v);
      }
      return best;
    },
  };
}

// ---------- driving ----------
export function createDriver(C, fx, sfx) {
  let V = null;
  let D = null;
  const S = { on: false, x: 0, y: 0, z: 0, heading: 0, v: 0, air: 0, vy: 0, pitch: 0, roll: 0 };
  const rig = new THREE.Group();
  const seat = new THREE.Group();
  const vel = { x: 0, z: 0 };
  let stuck = 0;
  let last = null;
  const eng = { on: false };
  // the running score for showing off: slides, air, near misses, flat out, street furniture
  const skill = { points: 0, chain: 1, calm: 0, banked: 0, flash: 0, record: false, best: Number(localStorage.getItem('shire-city-drive-best') || 0), parts: new Set() };
  const passed = new Map();
  function award(kind, pts) {
    skill.points += pts;
    skill.calm = 0;
    skill.parts.add(kind);
    skill.chain = Math.min(5, skill.parts.size);
  }
  function score(dt, v, grounded) {
    const t = C.time;
    if (!V || V.spec.id === 'cycle') return;
    if (grounded && Math.abs(D.beta) > 0.24 && D.u > 8) award('Drift', dt * v * Math.min(0.7, Math.abs(D.beta)) * 24);
    if (v > D.spec.top * 0.93) award('Flat out', dt * 45);
    for (const c of C.traffic?.cars || []) {
      if (!c.on || Math.abs(c.y - S.y) > 1.6) continue;
      const d = Math.hypot(c.x - S.x, c.z - S.z);
      const p = passed.get(c);
      if (d < 3.1 && v > 15) passed.set(c, { at: p?.at || 0, in: true, hit: p?.hit || C.time - bumped < 0.4 });
      else if (p?.in && d > 4) {
        if (!p.hit && t - p.at > 4) award('Near miss', 120), sfx('whoosh', { gap: 0.3 });
        passed.set(c, { at: t, in: false, hit: false });
      }
    }
    skill.calm += dt;
    if (skill.points > 0 && skill.calm > 1.8) {
      const got = Math.round((skill.points * skill.chain) / 5) * 5;
      if (got >= 50) {
        skill.banked = got;
        C.onBank?.(got);
        skill.record = got > skill.best;
        skill.flash = t + 2.2;
        if (skill.record) {
          skill.best = got;
          try {
            localStorage.setItem('shire-city-drive-best', got);
          } catch {
            /* no storage: no record */
          }
        }
      }
      skill.points = 0;
      skill.parts.clear();
      skill.chain = 1;
    }
  }
  // rewind: the last while, a snapshot every thirtieth of a second
  const KEEP = 30 * 14;
  const tape = [];
  let tapeT = 0;
  function record(dt) {
    tapeT += dt;
    if (tapeT < 1 / 30) return;
    tapeT = 0;
    tape.push([S.x, S.y, S.z, D.heading, D.u, D.w, D.r, S.vis, S.pitch, S.roll, S.vy, S.fly, S.climb, D.gear, D.steer, C.raceT || 0]);
    if (tape.length > KEEP) tape.shift();
  }
  function rewind(dt) {
    if (!S.back) sfx('whoosh');
    S.back = (S.back || 0) + dt * 30 * Math.min(3, 1.4 + (S.wound = (S.wound || 0) + dt));
    let f = null;
    while (S.back >= 1 && tape.length) (f = tape.pop()), (S.back -= 1);
    if (!f) return;
    [S.x, S.y, S.z, D.heading, D.u, D.w, D.r, S.vis, S.pitch, S.roll, S.vy, S.fly, S.climb, D.gear, D.steer, S.undo] = f;
    S.back = Math.max(0.01, S.back);
    S.shake = S.air = 0;
    skill.points = 0;
    skill.parts.clear();
  }
  // lamps and trees give way at speed: over they go, and they're back up once you've gone
  const downed = [];
  const lm = new THREE.Matrix4();
  const lq = new THREE.Quaternion();
  const lq2 = new THREE.Quaternion();
  const lp = new THREE.Vector3();
  const ls = new THREE.Vector3();
  const TIMBER = { lamp: 6, tree: 11, palm: 11 };
  const gives = (w, v) => (w.kind === 'lamp' ? v > TIMBER.lamp : w.kind in TIMBER && v > TIMBER[w.kind] + ((w.k || 1) - 0.8) * 6);
  function fell(w, dx, dz, v) {
    let best = null;
    let bd = 1;
    for (const c of C.B.list) {
      if (Math.abs(c.x - w.x) > 90 || Math.abs(c.z - w.z) > 90) continue;
      for (const { im } of c.kits) if (im.name === w.kind) for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, lm);
        const d = Math.hypot(lm.elements[12] - w.x, lm.elements[14] - w.z);
        if (d < bd) (bd = d), (best = { im, i, m: lm.clone() });
      }
    }
    w.on = false;
    const l = Math.hypot(dx, dz) || 1;
    const lamp = w.kind === 'lamp';
    dx /= l;
    dz /= l;
    downed.push({ w, ...best, t: 0, ax: new THREE.Vector3(dz, 0, -dx), push: Math.min(lamp ? 3.4 : 1.6, v * (lamp ? 0.12 : 0.05)), dx, dz, secs: lamp ? 0.6 : 1.05, lie: lamp ? 1.5 : 1.36, y: S.y });
    sfx(lamp ? 'crash' : 'timber', { gap: 0.2 });
    if (lamp) fx?.sparks(w.x, S.y + 0.7, w.z, 16, vel);
    else {
      const o = { x: w.x, y: S.y, z: w.z };
      C.smash?.planks(9, o, dx * v * 0.6, dz * v * 0.6, ['#8f6549', '#a5795a', '#6d4a33'], 0.5);
      C.smash?.shower(16, { ...o, y: S.y + 2.4 }, dx * v * 0.25, dz * v * 0.25, () => ['box', 0.22, 0.02, 0.16, pick(['#4fa055', '#69b45e', '#8cc864', '#ff7ab0'])], { up: 2, spread: 3, wide: 1.6, h: 1.8 });
      fx?.puff?.(w.x, S.y + 0.4, w.z, '#b99a78', 7, 1.6, dx * 2, dz * 2);
    }
    C.people?.scare(w.x, S.y, w.z, 7, dx, dz);
    S.shake = Math.max(S.shake, lamp ? 0.4 : 0.6);
    rumble(lamp ? 0.5 : 0.8, 200);
    award('Smash', lamp ? 60 : 90);
    C.smash?.on.smash?.(w.kind, 0);
    // a lamp is nothing much; a tree you feel
    const keep = lamp ? 0.94 : 1 - Math.min(0.42, (0.2 * (w.k || 1) * 16) / Math.max(12, v));
    D.u *= keep;
    D.w *= keep;
    if (!lamp) (D.r += (Math.random() - 0.5) * 0.5), hurt(v * 0.55, dx * -1, dz * -1, w.x, w.z, true);
  }
  // whatever can be driven through is: returns whether it gave way
  function through(w, dx, dz) {
    const v = Math.hypot(D.u, D.w);
    const l = Math.hypot(dx, dz) || 1;
    const two = V.spec.drive.bike;
    if (w.item) {
      if (v < w.item.v || (two && w.item.r > 1)) return false;
      const cost = C.smash.hit(w.item, (dx / l) * v, (dz / l) * v);
      D.u *= 1 - cost;
      D.w *= 1 - cost;
      if (D.spec.boost) D.boost = Math.min(1, D.boost + 0.035);
      if (cost > 0.045) (S.shake = Math.max(S.shake, 0.3)), rumble(0.45, 120), hurt(v * 0.35, -dx / l, -dz / l, w.x, w.z, true);
      return true;
    }
    if (two || !gives(w, v)) return false;
    fell(w, dx, dz, v);
    return true;
  }
  function lampsUpdate(dt) {
    for (let i = downed.length - 1; i >= 0; i--) {
      const o = downed[i];
      const was = o.t;
      o.t += dt;
      const away = Math.hypot(o.w.x - S.x, o.w.z - S.z);
      if (o.t > 25 && away > (o.w.kind === 'lamp' ? 90 : 170)) {
        o.w.on = true;
        if (o.im) (o.im.setMatrixAt(o.i, o.m), (o.im.instanceMatrix.needsUpdate = true));
        downed.splice(i, 1);
      } else if (o.im && was < o.secs + 0.35) {
        const u = Math.min(1, o.t / o.secs);
        const a = o.lie * u * u + (u === 1 ? Math.sin((o.t - o.secs) * 22) * 0.05 * Math.max(0, 1 - (o.t - o.secs) * 3.4) : 0);
        o.m.decompose(lp, lq, ls);
        lq2.setFromAxisAngle(o.ax, a);
        lp.x += o.dx * o.push * u;
        lp.z += o.dz * o.push * u;
        lp.y += 0.12 * u;
        o.im.setMatrixAt(o.i, lm.compose(lp, lq2.multiply(lq), ls));
        o.im.instanceMatrix.needsUpdate = true;
        // the crown comes down
        if (o.w.kind !== 'lamp' && was < o.secs && o.t >= o.secs) {
          const h = 3.6 * (o.w.k || 1);
          const q = { x: o.w.x + o.dx * h, y: o.y + 0.3, z: o.w.z + o.dz * h };
          C.smash?.shower(18, q, o.dx * 2, o.dz * 2, () => ['box', 0.22, 0.02, 0.16, pick(['#4fa055', '#69b45e', '#8cc864'])], { up: 3, spread: 3, wide: 1.8 });
          fx?.puff?.(q.x, q.y, q.z, '#a9bf8a', 9, 2, o.dx, o.dz);
          sfx('rustle', { gap: 0.1 });
        }
      }
    }
  }
  const me = { x: 0, z: 0, D: null, size: null, mass: 1 };
  const hitAt = {};
  let close = [];
  function take(v, player) {
    V = v;
    v.lie = v.down = 0;
    v.D.setVel(0, (v.D.r = 0));
    v.driven = true;
    D = createDrive(cityTune(v.spec.drive));
    D.heading = v.heading;
    Object.assign(me, { D, size: v.spec.size, mass: massOf(v.spec) });
    S.daze = S.harm = 0;
    close = [];
    tape.length = 0;
    Object.assign(S, { on: true, x: v.x, y: v.y, z: v.z, heading: v.heading, vy: 0, air: 0, pitch: 0, roll: 0, slope: 0, bank: 0, climb: 0, fly: false, vis: v.y, shake: 0, back: 0, wound: 0, wheel: 0, rough: 0, hub: null, spec: v.spec });
    const u = v.obj.userData;
    v.obj.rotation.set(0, v.heading, 0, 'YXZ');
    v.obj.visible = true;
    v.obj.add(seat);
    seat.position.set(0, 0, 0);
    if (u.hide) player.root.visible = false;
    else {
      player.root.visible = true;
      seat.add(player.root);
      settle(player.root, u.mount);
      player.root.rotation.set(0, 0, 0);
      player.mount = u.mount;
    }
    last = [S.x, S.y, S.z, S.heading];
  }
  function leave(player, home) {
    if (!V) return null;
    const v = V;
    Object.assign(v, { x: S.x, y: S.y, z: S.z, heading: D.heading, driven: false });
    v.obj.rotation.set(S.pitch, v.heading, 0, 'YXZ');
    v.obj.position.set(S.x, S.y, S.z);
    v.D = rolling(D.heading, massOf(v.spec));
    home.add(player.root);
    player.root.scale.setScalar(1);
    player.root.visible = true;
    player.mount = null;
    V = D = null;
    S.on = false;
    eng.on = false;
    return v;
  }
  // the ground under the car: what's under its middle, evened out with what's under its axles
  const UP = 0.42; // what a wheel can climb; anything higher is a wall
  function footing(x, z, s, c) {
    const g = floorAt(x, z, S.y, UP);
    const kind = floorAt.kind;
    S.crest = floorAt.ring;
    const f = floorAt(x + s * 1.1, z + c * 1.1, S.y, UP);
    const b = floorAt(x - s * 1.1, z - c * 1.1, S.y, UP);
    floorAt.kind = kind;
    return Math.abs(f - g) < 0.6 && Math.abs(b - g) < 0.6 ? g * 0.5 + (f + b) * 0.25 : g;
  }
  let bumped = 0;
  // a crash, felt: v is how much speed it took, (nx, nz) the way out of it, (x, z) where it touched
  function hurt(v, nx, nz, x, z, soft = false) {
    if (v < 1.2) return;
    if (C.time - bumped < 0.22 && v < S.last * 1.4) return;
    bumped = C.time;
    S.last = v;
    if (!soft) {
      sfx(v > 9 ? 'wreck' : 'crash', { gap: 0.15, k: Math.min(1, 0.3 + v / 20) });
      S.shake = Math.min(0.85, Math.max(S.shake, v / 22));
      rumble(v / 14, 120 + v * 12);
      if (v > 3) fx?.sparks(x, S.y + 0.45, z, Math.min(22, v * 1.6), { x: nx * v * 0.4, z: nz * v * 0.4 });
      if (v > 9) (skill.points = 0), skill.parts.clear();
      // the wind knocked out of it: a moment before the engine pulls again
      if (v > 7) S.daze = Math.min(0.7, v * 0.03);
    }
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    // the body goes down on its springs towards the hit, once
    D.diveV += Math.min(0.32, v * 0.014) * Math.sign(-(nx * s + nz * c) || 1);
    D.rollV += Math.max(-0.35, Math.min(0.35, (nx * c - nz * s) * v * 0.025));
    S.settle = 0.5;
    if (V.spec.drive.bike || v < 4) return;
    const lx = (x - S.x) * c - (z - S.z) * s;
    const lz = (x - S.x) * s + (z - S.z) * c;
    if (dent(V.obj, lx, lz, v)) (V.dented = true), C.smash?.trim(x, S.y + 0.5, z, -nx * v * 0.3 + nz * 2, -nz * v * 0.3 - nx * 2, v, V.color);
    S.harm = Math.min(1, (S.harm || 0) + (v - 4) * 0.022);
  }
  // called for every small step of the engine's sums (h: how long it is)
  function onMove(dx, dz, h) {
    const Z = V.spec.size;
    const two = V.spec.id === 'moto' || V.spec.id === 'cycle';
    const reach = Z.len + (two ? 0.2 : 0.35);
    let x = S.x + dx;
    let z = S.z + dz;
    // other vehicles: two weights meeting, each taking its share of the speed and the turn
    for (const t of close) {
      if (Math.abs(t.y - S.y) > 1.6 || t.driven || t.on === false) continue;
      me.x = x;
      me.z = z;
      const ox = t.x;
      const oz = t.z;
      const u0 = D.vel(vel).x;
      const w0 = vel.z;
      const v = bump(me, t, hitAt);
      if (!v) continue;
      x = me.x;
      z = me.z;
      D.vel(vel);
      const mine = Math.hypot(vel.x - u0, vel.z - w0);
      if (t.struck) t.struck(v, hitAt, ox, oz);
      else if (t.mass < 0.5 && v > 3 && !t.down) t.down = (hitAt.nx * Math.cos(t.heading) - hitAt.nz * Math.sin(t.heading) > 0 ? 1 : -1) * 1.38;
      if (v > 0.6) hurt(Math.max(mine, v * 0.3), hitAt.nx, hitAt.nz, hitAt.x, hitAt.z);
      if (v > 5) dentOther(t, v * 0.55);
    }
    // walls, posts, and what stands about
    for (const e of [1, -1]) {
      const s = Math.sin(D.heading) * reach * e;
      const c = Math.cos(D.heading) * reach * e;
      let o = collide(x + s, z + c, Z.r, S.y + 0.05, 1.3, UP);
      for (let k = 0; k < 5 && o.hit && through(o.wall, dx, dz); k++) o = collide(x + s, z + c, Z.r, S.y + 0.05, 1.3, UP);
      if (!o.hit) continue;
      const cx = o.x - x - s;
      const cz = o.z - z - c;
      const l = Math.hypot(cx, cz);
      if (l < 1e-6) continue;
      const nx = cx / l;
      const nz = cz / l;
      x += cx;
      z += cz;
      const v = strike(D, s - nx * Z.r, c - nz * Z.r, nx, nz);
      hurt(v, nx, nz, x + s - nx * Z.r, z + c - nz * Z.r);
      // (leaning on it at a crawl, it slides round and doesn't stick)
      if (!two && Math.abs(D.u) < 8) D.heading += Math.max(-0.006, Math.min(0.006, (((nx * Math.cos(D.heading) - nz * Math.sin(D.heading)) * e) / reach) * l * 0.6));
    }
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    const g = footing(x, z, s, c);
    if (g > S.y + UP + 0.06) {
      // a bank too steep to drive up
      const l = Math.hypot(dx, dz);
      if (l > 1e-5) {
        hurt(strike(D, 0, 0, -dx / l, -dz / l), -dx / l, -dz / l, x, z);
        D.setVel(0, 0);
      }
      return;
    }
    S.x = x;
    S.z = z;
    if (S.fly) return;
    const dg = g - S.y;
    if (dg < -0.5) {
      // over an edge: off it goes, carrying the climb it had
      S.fly = true;
      S.vy = Math.max(-3, Math.min(9, S.climb));
      return;
    }
    const most = Math.abs(D.u) * 0.6;
    const rate = Math.max(-most, Math.min(most, dg / h));
    if (S.crest && S.climb > 2 && rate < S.climb - 3.2) {
      // over a crest faster than the road falls away
      S.fly = true;
      S.vy = Math.min(9, S.climb);
      return;
    }
    S.climb += (rate - S.climb) * Math.min(1, h * 12);
    S.y = g;
  }
  function dentOther(t, v) {
    if (!t.obj) return;
    const h = t.D.heading;
    const dx = hitAt.x - t.x;
    const dz = hitAt.z - t.z;
    dent(t.obj, dx * Math.cos(h) - dz * Math.sin(h), dx * Math.sin(h) + dz * Math.cos(h), v);
    t.dented = true;
  }
  function reset() {
    let best = null;
    let bd = 1e9;
    for (const r of ROADS) for (const p of r.s) {
      const d = Math.hypot(p.x - S.x, p.z - S.z) + Math.abs(p.y - S.y) * 4;
      if (d < bd) (bd = d), (best = [p, r]);
    }
    const [p, r] = best;
    S.x = p.x + p.tz * r.half * 0.5;
    S.z = p.z - p.tx * r.half * 0.5;
    S.y = r.ring ? floorAt(S.x, S.z, p.y + 3, 0) : p.y + 0.06;
    Object.assign(S, { vy: 0, vis: S.y, climb: 0, fly: false, air: 0, pitch: 0, roll: 0, slope: 0, bank: 0 });
    D.heading = Math.atan2(p.tx, p.tz);
    D.setVel(0, 0);
    D.stop?.();
  }
  const wheels = [0, 0, 0, 0];
  const A0 = (v) => v.obj.userData.axles?.f ?? 0.6;
  function update(dt, inp, t) {
    const u = V.obj.userData;
    const bike = !!V.spec.drive.bike;
    // the wheel: keys wind it on, slower the faster you go, and it springs back quicker than it goes on
    if (inp.wheel != null) S.wheel = inp.wheel * (0.45 + 0.55 * Math.abs(inp.wheel));
    else {
      const on = 6.5 - 3.6 * Math.min(1, Math.abs(D.u) / 45);
      const rate = !inp.steer || Math.sign(inp.steer) !== Math.sign(S.wheel) ? 9 : on;
      S.wheel += Math.max(-rate * dt, Math.min(rate * dt, inp.steer - S.wheel));
    }
    inp.steer = S.wheel;
    lampsUpdate(dt);
    // who could be reached this frame
    const far = 7 + Math.abs(D.u) * dt * 1.5;
    close.length = 0;
    for (const c of C.traffic?.cars || []) if (c.on && !c.racer && !c.rival && Math.abs(c.x - S.x) < far && Math.abs(c.z - S.z) < far) c.sync(), close.push(c);
    for (const c of C.garage.all) if (c !== V && !c.driven && Math.abs(c.x - S.x) < far && Math.abs(c.z - S.z) < far) (c.D.heading = c.heading), close.push(c);
    if (S.daze > 0) (S.daze -= dt), (inp.throttle *= 0.15), (inp.boost = false);
    // (a hit settles, it doesn't bob)
    if (S.settle > 0) {
      S.settle -= dt;
      const k = Math.exp(-dt * 9);
      D.diveV *= k;
      D.rollV *= k;
      D.heaveV *= k;
    }
    S.harm = Math.max(0, (S.harm || 0) - dt * 0.012);
    if (S.harm > 0.45 && fx?.puff && Math.random() < dt * 9 * S.harm) fx.puff(S.x + Math.sin(D.heading) * A0(V), S.y + 0.95, S.z + Math.cos(D.heading) * A0(V), S.harm > 0.75 ? '#4a444c' : '#c9c4cc', 1, 1.3, 0, 0);
    if (inp.rewind && tape.length) rewind(dt);
    else {
      if (S.back && inp.rewind) S.back = 0; // (the tape's run out)
      S.back = S.wound = 0;
    }
    const wound = S.back > 0;
    floorAt(S.x, S.z, S.y, UP);
    const surf = floorAt.kind === 'grass' ? surface(S.x, S.z) : 'road';
    const grounded = !S.fly;
    if (bike && inp.hop && grounded && !S.hopped) (S.fly = true), (S.vy = V.spec.id === 'cycle' ? 4 : 5), sfx('jump', { gap: 0.3 });
    S.hopped = inp.hop;
    if (!wound) record(dt), D.step(dt, inp, { grounded, surface: surf, slope: grounded ? S.slope : 0, bank: grounded ? S.bank : 0, draft: S.draft || 0 }, onMove);
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    const g2 = footing(S.x, S.z, s, c);
    if (S.fly && !wound) {
      S.air += dt;
      S.vy -= 21 * dt;
      S.y += S.vy * dt;
      if (S.y <= g2) {
        S.y = g2;
        S.fly = false;
        if (S.air > 0.3) {
          D.heaveV -= Math.min(1.6, -S.vy * 0.16);
          sfx('land', { gap: 0.2 });
          fx?.dust(S.x, g2, S.z, surf, Math.min(8, -S.vy));
          rumble(Math.min(1, -S.vy / 14));
          if (S.air > 0.5) award('Air', S.air * 220);
          if (S.air > 1) C.toast(`<b>🛞 ${S.air.toFixed(1)} s in the air!</b>`, 1500);
        }
        S.air = S.vy = S.climb = 0;
      }
    }
    if (inWater(S.x, S.z, S.y + 0.4) || S.y < -8) {
      sfx('splash');
      fx?.splash(S.x, -1, S.z);
      C.toast('<b>Splash!</b> Back on the road.', 2000);
      reset();
    }
    // how it sits: by what's under each wheel
    const A = u.axles || { f: V.spec.size.len + 0.2, b: -V.spec.size.len - 0.2, x: 0.3, R: 0.34 };
    let k = 0;
    for (const lz of [A.f, A.b]) for (const lx of [-A.x, A.x]) {
      const h = floorAt(S.x + s * lz + c * lx, S.z + c * lz - s * lx, S.y, UP);
      wheels[k++] = Math.max(S.y - 1, h);
    }
    const slope = Math.max(-0.6, Math.min(0.6, Math.atan2((wheels[0] + wheels[1] - wheels[2] - wheels[3]) / 2, A.f - A.b)));
    const bank = Math.max(-0.35, Math.min(0.35, Math.atan2((wheels[1] + wheels[3] - wheels[0] - wheels[2]) / 2, A.x * 2)));
    const near = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
    S.slope = near(S.slope || 0, S.fly ? 0 : slope, 9);
    S.bank = near(S.bank || 0, S.fly ? 0 : bank, 9);
    S.pitch = S.fly ? near(S.pitch, -Math.atan2(S.vy, Math.max(8, Math.abs(D.u))) * 0.55, 2.4) : near(S.pitch, -S.slope, 14);
    S.roll = near(S.roll, bike ? Math.max(-0.8, Math.min(0.8, -Math.atan((D.u * D.r) / 9.8))) : S.fly ? 0 : S.bank, 10);
    // the springs: the body follows the road, a moment behind, and soaks up kerbs and seams
    S.vis = Math.max(S.y - 0.26, Math.min(S.y + 0.2, near(S.vis ?? S.y, S.y + (S.fly ? 0 : S.climb * 0.045), S.fly ? 40 : 15)));
    const air = S.air > 0.12;
    S.heading = D.heading;
    S.v = D.u;
    S.shake = Math.max(0, (S.shake || 0) - dt * 2.6);
    V.obj.position.set(S.x, S.vis, S.z);
    V.obj.rotation.set(S.pitch, D.heading, S.roll, 'YXZ');
    if (!bike && u.body) {
      u.body.rotation.set(D.dive, 0, D.roll);
      seat.rotation.set(D.dive, 0, D.roll);
      u.body.position.y = seat.position.y = D.heave * 0.7;
      // each wheel finds the ground by itself
      if (u.drop) {
        S.hub ||= [0, 0, 0, 0];
        for (let i = 0; i < 4; i++) {
          const lz = i < 2 ? A.f : A.b;
          const lx = i % 2 ? A.x : -A.x;
          const plane = S.vis - S.pitch * lz + S.roll * lx;
          S.hub[i] = near(S.hub[i], S.fly ? -0.09 : Math.max(-0.1, Math.min(0.24, wheels[i] - plane)), 30);
        }
        u.drop((x, z) => S.hub[(z > 0 ? 0 : 2) + (x > 0 ? 1 : 0)]);
      }
    } else seat.rotation.set(0, 0, 0);
    u.steer?.(D.steer);
    u.spin?.(D.u * dt);
    const v = Math.hypot(D.u, D.w);
    S.rough = near(S.rough || 0, surf === 'road' || S.fly ? 0 : 1, 6);
    if (!wound) score(dt, v, grounded);
    const slide = grounded && surf === 'road' ? Math.max(0, Math.min(1.5, Math.max(D.slipR - 1.05, D.lock ? 0.7 : 0, D.spin * 0.8) * Math.min(1, v / 5 + D.spin))) : 0;
    if (fx && u.axles) {
      D.vel(vel);
      for (const e of [1, -1]) {
        const wx = S.x + s * A.b + c * e * A.x;
        const wz = S.z + c * A.b - s * e * A.x;
        if (slide > 0.12) fx.smoke(wx, g2 + 0.12, wz, slide, dt, vel);
        fx.mark(e === 1 ? 0 : 1, wx, g2, wz, s, c, slide > 0.18 ? Math.min(0.62, slide * 0.7) : 0);
        if (surf !== 'road' && grounded && v > 5) fx.trail(wx, g2 + 0.1, wz, surf, Math.min(1, (v - 5) / 18), dt, vel);
      }
      if (D.boosting > 0.3) fx.flame(S.x - s * (A.f + 0.75), S.y + 0.38, S.z - c * (A.f + 0.75), s, c, D.boosting, dt, vel);
    }
    Object.assign(eng, { on: V.spec.id !== 'cycle', kind: V.spec.sound, rpm: D.spec.electric ? D.rpm : D.rpm / D.spec.redline, load: D.thr, slip: slide, off: surf === 'road' ? 0 : Math.min(1, v / 22), boost: D.boosting, v, air, shift: D.shift });
    C.people?.meet(S, D, s, c, v, V.spec.size);
    stuck = inp.throttle && v < 0.4 ? stuck + dt : 0;
    return stuck > 4;
  }
  // moved by another car in a race (field.js has already shared out the speed): not into a wall, and felt
  function shove(dx, dz, v, hit) {
    const o = collide(S.x + dx, S.z + dz, V.spec.size.r, S.y + 0.05, 1.3, UP);
    S.x = o.x;
    S.z = o.z;
    if (v > 1.5) hurt(v * 0.6, hit.nx, hit.nz, hit.x, hit.z);
  }
  return { S, skill, award, repair: () => V && (mend(V.obj), (V.dented = false), (S.harm = S.daze = 0)), take, leave, update, reset, eng, shove, last: () => last, get car() { return V; }, get D() { return D; }, rig };
}

// ---------- traffic ----------
export function createTraffic(C, count) {
  const roads = ROADS.filter((r) => r.a && r.b);
  const out = {};
  for (const r of roads) {
    (out[r.a] ||= []).push([r, 1]);
    (out[r.b] ||= []).push([r, -1]);
  }
  const lane = (r, outer) => (r.half > 9 ? (outer ? 6.9 : 3.2) : r.half > 6 ? 3.5 : 2.6);
  // a road in one direction, in the left lane, from roundabout edge to roundabout edge
  function along(r, dir, outer) {
    const L = lane(r, outer);
    const pts = [];
    const s = dir > 0 ? r.s : [...r.s].reverse();
    const A = NODES[dir > 0 ? r.a : r.b];
    const E = NODES[dir > 0 ? r.b : r.a];
    s.forEach((p, i) => {
      if (Math.hypot(p.x - A[0], p.z - A[1]) < NODE_R + 1 || Math.hypot(p.x - E[0], p.z - E[1]) < NODE_R + 1) return;
      if (i % 2 && i > 3) return;
      pts.push([p.x + p.tz * dir * L, p.y + 0.06, p.z - p.tx * dir * L]);
    });
    return pts;
  }
  const next = (node, from) => {
    const o = out[node].filter(([r]) => r !== from);
    return pick(o.length ? o : out[node]);
  };
  // the way round a roundabout, from where you are to the start of the next road (clockwise)
  function round(node, a, b) {
    const [x, z] = NODES[node];
    const R = 15.6;
    const y = NODE_Y[node] + 0.08;
    const t0 = Math.atan2(a[2] - z, a[0] - x);
    let t1 = Math.atan2(b[2] - z, b[0] - x);
    const in0 = t0 + 0.3;
    while (t1 - 0.3 < in0 + 0.05) t1 += TAU;
    const pts = [];
    const n = Math.max(2, Math.ceil((t1 - 0.3 - in0) / 0.2));
    for (let i = 0; i <= n; i++) {
      const t = in0 + ((t1 - 0.3 - in0) * i) / n;
      pts.push([x + Math.cos(t) * R, y, z + Math.sin(t) * R]);
    }
    return pts;
  }
  const cars = [];
  const out0 = { course: null }; // course: (x, z, y) => is a race being run here? (field.js)
  const bag = CARS.flatMap((c) => Array(Math.round((c.traffic || 0) * 2)).fill(c));
  function start(c, P, wide) {
    // somewhere out of sight, on a road near enough to matter
    for (let i = 0; i < 60; i++) {
      const r = pick(roads);
      const p = pick(r.s);
      const d = Math.hypot(p.x - P.x, p.z - P.z);
      if (d < (wide ? 25 : 170) || d > 300 || out0.course?.(p.x, p.z, p.y)) continue;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const pts = along(r, dir, c.outer);
      let k = 0;
      let bd = 1e9;
      pts.forEach((q, j) => {
        const e = Math.hypot(q[0] - p.x, q[2] - p.z);
        if (e < bd) (bd = e), (k = j);
      });
      if (k > pts.length - 4) continue;
      if (cars.some((o) => o !== c && Math.hypot(o.x - pts[k][0], o.z - pts[k][2]) < 14)) continue;
      Object.assign(c, { road: r, dir, pts, i: k, u: 0, v: 6, round: false, slow: false, ox: 0, oz: 0, spinA: 0, side: 0, loose: false, lie: 0, wait: 0, cruise: (r.highway ? 17 : 10) + Math.random() * 4, on: true });
      [c.x, c.y, c.z] = pts[k];
      if (c.dented) mend(c.obj), (c.dented = false);
      c.h = Math.atan2(pts[k + 1][0] - c.x, pts[k + 1][2] - c.z);
      return;
    }
    c.on = false;
  }
  function make(i, spec, color) {
    const moto = spec.id === 'moto';
    const obj = makeRide(spec, color);
    const c = { spec, color, obj, on: false, outer: Math.random() < 0.6, x: 0, y: -99, z: 0, h: 0, v: 0, ox: 0, oz: 0, wait: 0, roll: 0, side: 0 };
    c.bike = moto;
    if (obj.userData.mount && !obj.userData.hide) {
      // someone at the wheel of every one
      const p = makePerson({ seed: (i * 0.37) % 1, noBag: true });
      c.rider = p;
      c.sit = () => {
        (obj.userData.body || obj).add(p.root);
        p.mount = obj.userData.mount;
        settle(p.root, obj.userData.mount);
        p.root.rotation.set(0, 0, 0);
        p.react = p.ep = null;
        p.root.visible = true;
        c.out = 0;
      };
      // turned out of their own car: they land beside it and tell you about it
      c.evict = (how = 'fall') => {
        const s = Math.sin(c.h);
        const k = Math.cos(c.h);
        C.scene.add(p.root);
        p.mount = null;
        p.root.scale.setScalar(1);
        const x = c.x - k * 1.9;
        const z = c.z + s * 1.9;
        p.root.position.set(x, floorAt(x, z, c.y, 0.5), z);
        p.root.rotation.set(0, c.h - Math.PI / 2, 0);
        hit(p, how, new THREE.Vector3(0, 0, 1), C.time, { angry: true });
        c.out = C.time;
      };
      c.sit();
    }
    // on its rails until something hits it; then it's a ton of metal, sliding
    c.size = spec.size;
    c.mass = massOf(spec);
    c.D = rolling(0, c.mass);
    c.sync = () => {
      if (c.loose) return;
      const h = c.h + (c.spinA || 0);
      c.D.heading = h;
      c.D.r = 0;
      c.D.setVel(Math.sin(h) * c.v, Math.cos(h) * c.v);
    };
    c.struck = (v, hit, x0 = c.x, z0 = c.z) => {
      if (!c.loose) {
        if (v < 0.7) {
          // a nudge: it shifts over
          c.ox += c.x - x0;
          c.oz += c.z - z0;
          return;
        }
        c.loose = true;
        c.bad = 0;
      }
      c.calm = 0;
      if (v > 1.5) {
        c.bad = Math.max(c.bad, v * (c.mass < 0.5 ? 1.6 : 0.6));
        C.sfx('horn', { pos: obj.position, gap: 1.6 });
      }
    };
    C.scene.add(obj);
    cars.push(c);
    return c;
  }
  for (let i = 0; i < count; i++) {
    const spec = i % 6 === 5 ? MOTO : pick(bag);
    make(i, spec, pick(spec.colours));
  }
  // someone to race: one of these cars, but driven by the race (races.js)
  const rivals = new Map();
  function rival(spec, color) {
    const k = spec.id + color;
    if (!rivals.has(k)) rivals.set(k, Object.assign(make(90 + rivals.size, spec, color), { rival: true }));
    return rivals.get(k);
  }
  // back into its lane from wherever it ended up, if it can still drive
  function rejoin(c) {
    let bi = -1;
    let bd = 5.5;
    for (let i = Math.max(0, c.i - 6); i < Math.min(c.pts.length - 2, c.i + 12); i++) {
      const d = Math.hypot(c.pts[i][0] - c.x, c.pts[i][2] - c.z);
      if (d < bd) (bd = d), (bi = i);
    }
    if (bi < 0) return false;
    const a = c.pts[bi];
    const b = c.pts[bi + 1];
    const h = Math.atan2(b[0] - a[0], b[2] - a[2]);
    const off = Math.atan2(Math.sin(c.D.heading - h), Math.cos(c.D.heading - h));
    if (Math.abs(off) > 1.1) return false;
    Object.assign(c, { i: bi, u: 0, h, spinA: off, ox: c.x - a[0], oz: c.z - a[2], v: 0, loose: false, wait: 0.3 });
    return true;
  }
  // knocked off its rails
  function slide(c, t, dt, P, far) {
    const D = c.D;
    if (!still(D)) {
      skid(c, dt, C.through);
      // (and into the next one)
      if (Math.hypot(D.vx, D.vz) > 1) for (const o of cars) {
        if (o === c || !o.on || o.rival || Math.abs(o.x - c.x) > 6 || Math.abs(o.z - c.z) > 6 || Math.abs(o.y - c.y) > 1.6) continue;
        o.sync();
        const x = o.x;
        const z = o.z;
        const v = bump(c, o, pile);
        if (v) o.struck(v, pile, x, z);
        if (v > 3 && far < 90) C.sfx('crash', { pos: c.obj.position, gap: 0.3, k: Math.min(1, v / 14) });
      }
    } else {
      D.setVel(0, (D.r = 0));
      c.calm = (c.calm || 0) + dt;
      // a bad one: the driver gets out to look at it, and to tell you
      if (c.bad > 5 && c.calm > 0.5 && !c.told && c.rider && !c.out && far < 45) (c.told = true), c.evict('stumble');
      if ((c.bad <= 5 && c.calm > 1.4) || (c.calm > 24 && !c.out)) {
        c.told = false;
        if (!rejoin(c)) c.bad = 9;
      }
    }
    if (c.bad > 6 && far < 80 && Math.random() < dt * 5) C.fx?.puff(c.x + Math.sin(D.heading) * 1.3, c.y + 0.9, c.z + Math.cos(D.heading) * 1.3, '#8a848c', 1, 1.3, 0, 0);
    if (far > 75 && c.calm > 1) (c.on = c.loose = c.told = false), c.out && c.sit();
    if (!c.loose) return;
    c.v = 0;
    c.h = D.heading;
    c.spinA = 0;
    c.lie = (c.lie || 0) + ((c.bike && c.bad > 4 ? 1.3 : 0) - (c.lie || 0)) * Math.min(1, dt * 6);
    c.obj.position.set(c.x, c.y, c.z);
    c.obj.rotation.set(0, D.heading, c.lie, 'YXZ');
    c.obj.userData.spin?.((D.vx * Math.sin(D.heading) + D.vz * Math.cos(D.heading)) * dt * 0.3);
    if (c.rider && !c.out && (c.rider.root.visible = far < 75)) animate(c.rider, 'ride', t, 0);
  }
  const pile = {};
  let first = true;
  const v3 = new THREE.Vector3();
  function update(t, dt, P) {
    for (const c of cars) {
      const far = Math.hypot(c.x - P.x, c.z - P.z);
      if (c.rival) {
        c.obj.visible = c.on && far < 420;
        if (!c.on) continue;
        c.obj.position.set(c.x, c.y, c.z);
        c.obj.rotation.set(c.tilt || 0, c.h + (c.spinA || 0), c.bike ? (c.lean || 0) * -3 : 0, 'YXZ');
        c.obj.userData.spin?.(c.v * dt);
        if (c.rider && (c.rider.root.visible = far < 75)) animate(c.rider, 'ride', t, c.v);
        continue;
      }
      if (c.out) {
        // the one you turned out: up again, shouting, then off on foot
        const p = c.rider;
        const q = p.root.position;
        const e = t - c.out;
        animate(p, p.react || p.ep ? 'idle' : 'walk', t, p.react || p.ep ? 0 : 1.6);
        if (!p.react && !p.ep && e > 1) {
          const f = p.root.rotation.y;
          const o = collide(q.x + Math.sin(f) * 1.6 * dt, q.z + Math.cos(f) * 1.6 * dt, 0.35, q.y);
          if (o.hit) p.root.rotation.y += dt * 2.5;
          q.set(o.x, floorAt(o.x, o.z, q.y), o.z);
        }
        if ((e > 26 && !c.loose) || e > 23 || Math.hypot(q.x - P.x, q.z - P.z) > 70) c.sit();
      }
      if (c.taken) {
        if (far > 60 && !c.out) c.taken = false;
        c.on = false;
        c.obj.visible = false;
        if (c.taken) continue;
      }
      if (!c.on || far > 320) start(c, P, first);
      // (a race has the road: anyone still on it out of sight is taken off it)
      if (c.on && far > 60 && out0.course?.(c.x, c.z, c.y)) c.on = false;
      c.obj.visible = c.on && far < 240;
      if (!c.on) continue;
      if (c.loose) {
        slide(c, t, dt, P, far);
        continue;
      }
      c.lie = 0;
      // slow down for whatever is ahead
      let want = c.cruise * (c.slow ? 0.62 : 1);
      const sx = Math.sin(c.h);
      const sz = Math.cos(c.h);
      const look = 5 + c.v * 0.9;
      const block = (x, z, y, r = 1.7) => {
        const dx = x - c.x;
        const dz = z - c.z;
        const f = dx * sx + dz * sz;
        if (f < 0.5 || f > look + 3 || Math.abs(y - c.y) > 2.4) return;
        if (Math.abs(dx * sz - dz * sx) < r) want = Math.min(want, Math.max(0, (f - 5.2) * 0.9));
      };
      let by = null;
      for (const o of cars) if (o !== c && o.on && c.patience < 6) {
        const w = want;
        block(o.x, o.z, o.y);
        if (o.loose && want < w) by = o;
      }
      // (stuck behind a wreck: round it, slowly)
      if (by && c.v < 1.5 && c.patience > 1.2) c.dodge = { o: by, e: (by.x - c.x) * sz - (by.z - c.z) * sx > 0 ? -1 : 1 };
      if (c.dodge) {
        const { o, e } = c.dodge;
        if (!o.loose || (o.x - c.x) * sx + (o.z - c.z) * sz < -5) c.dodge = null;
        c.side += Math.max(-1.6 * dt, Math.min(1.6 * dt, (c.dodge ? e * 3.1 : 0) - c.side));
        want = Math.max(want, Math.abs(c.side) > 2.2 ? 4 : 1);
      } else c.side -= Math.max(-1.6 * dt, Math.min(1.6 * dt, c.side));
      block(P.x, P.z, P.y, 2);
      if (out0.course?.(c.x + sx * (6 + c.v * 0.6), c.z + sz * (6 + c.v * 0.6), c.y) && !out0.course(c.x, c.z, c.y)) (want = 0), (c.patience = 0);
      for (const w of C.people?.walkers || []) if (w.r && (w.p.react || w.p.ep)) block(w.p.root.position.x + w.p.parts.tilt.position.x, w.p.root.position.z + w.p.parts.tilt.position.z, w.p.root.position.y, 2);
      for (const g of C.garage.all) if (Math.abs(g.x - c.x) < 20 && Math.abs(g.z - c.z) < 20) block(g.x, g.z, g.y, 1.5);
      c.patience = c.v < 0.5 ? (c.patience || 0) + dt : 0;
      if (c.patience > 2.5 && far < 26) C.sfx('horn', { pos: v3.set(c.x, c.y, c.z), gap: 4 });
      if (c.wait > 0) (c.wait -= dt), (want = 0);
      c.v += Math.max(-13 * dt, Math.min(4.5 * dt, want - c.v));
      let step = c.v * dt;
      while (step > 0) {
        const a = c.pts[c.i];
        const b = c.pts[c.i + 1];
        if (!b) {
          // the end of this piece: on to the next
          if (c.round) {
            Object.assign(c, { pts: [c.pts.at(-1), ...c.after.pts], road: c.after.road, dir: c.after.dir, i: 0, u: 0, round: false, slow: false });
            c.cruise = (c.road.highway ? 17 : c.road.half < 6 ? 8 : 10) + Math.random() * 4;
          } else {
            const node = c.dir > 0 ? c.road.b : c.road.a;
            const [r, d] = next(node, c.road);
            const pts = along(r, d, c.outer);
            c.after = { road: r, dir: d, pts };
            const arc = round(node, c.pts.at(-1), pts[0]);
            Object.assign(c, { pts: [c.pts.at(-1), ...arc], i: 0, u: 0, round: true, slow: true });
          }
          continue;
        }
        const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 0.01;
        const left = L * (1 - c.u);
        if (step < left) {
          c.u += step / L;
          step = 0;
        } else {
          step -= left;
          c.u = 0;
          c.i++;
        }
      }
      if (!c.round && c.pts.length - c.i < 12) c.slow = true;
      const a = c.pts[c.i];
      const b = c.pts[c.i + 1] || a;
      if (a !== b) {
        const h = Math.atan2(b[0] - a[0], b[2] - a[2]);
        const dh = Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h));
        const turn = dh * Math.min(1, dt * (2 + c.v * 0.35));
        c.h += turn;
        c.roll += (-turn * 6 - c.roll) * Math.min(1, dt * 5);
        c.obj.userData.steer?.(Math.max(-0.5, Math.min(0.5, dh)));
      }
      // back towards the lane by driving there, not by being pulled
      const lx = a[0] + (b[0] - a[0]) * c.u + Math.cos(c.h) * c.side;
      const lz = a[2] + (b[2] - a[2]) * c.u - Math.sin(c.h) * c.side;
      const k = Math.exp((-dt * c.v) / 9);
      c.ox *= k;
      c.oz *= k;
      c.spinA = (c.spinA || 0) * Math.exp((-dt * c.v) / 4);
      c.x = lx + c.ox;
      c.y = a[1] + (b[1] - a[1]) * c.u;
      c.z = lz + c.oz;
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      c.obj.position.set(c.x, c.y, c.z);
      c.tilt = (c.tilt || 0) + (-Math.atan2(b[1] - a[1], L) - (c.tilt || 0)) * Math.min(1, dt * 6);
      c.obj.rotation.set(c.tilt, c.h + c.spinA, c.bike ? c.roll * 3 : 0, 'YXZ');
      if (c.obj.userData.body) c.obj.userData.body.rotation.z = c.roll * -0.25;
      if (far < 130) c.obj.userData.spin?.(c.v * dt);
      if (c.rider && !c.out && (c.rider.root.visible = far < 75)) animate(c.rider, 'ride', t, c.v);
    }
    first = false;
  }
  return Object.assign(out0, {
    cars, update, rival,
    near(x, y, z, r) {
      return cars.find((c) => c.on && !c.rival && c.v < 12 && Math.abs(c.y - y) < 2 && Math.hypot(c.x - x, c.z - z) < r) || null;
    },
  });
}

// ---------- people ----------
export function createPeople(C, count) {
  const slots = C.npcs;
  const pool = [];
  const walkers = [];
  const make = (i) => {
    const p = makePerson({ seed: (i * 0.618) % 1 });
    p.root.visible = false;
    C.scene.add(p.root);
    return p;
  };
  for (let i = 0; i < count; i++) pool.push({ p: make(i + 3), slot: null, look: 0 });
  const paths = ROADS.filter((r) => r.walk > 1);
  // what's in their hand, if anything: the cup, the phone, the watering can
  const HOLDS = { coffee: 'cup', toast: 'cup', phone: 'phone', camera: 'camera', waterpot: 'can' };
  function hold(p, kind) {
    for (const k in p.props) p.props[k].visible = k === kind;
    p.gripR = !!kind;
    if (!kind || p.props[kind]) return;
    if (kind === 'can') {
      const m = new THREE.Mesh(CAN(), CANS);
      m.position.set(0, -0.44, 0.06);
      m.castShadow = true;
      p.parts.armR.elbow.add(m);
      p.props.can = m;
    } else p.props[kind] = giveProp(p, kind);
    p.gripR = true;
  }
  for (let i = 0; i < Math.round(count * 0.6); i++) walkers.push({ p: make(i + 71), r: null });
  let tick = 0;
  const busy = (p) => (p.react && p.react.type !== 'wave') || p.ep;
  const everyone = function* () {
    for (const m of pool) if (m.slot) yield m;
    for (const w of walkers) if (w.r || w.way) yield w;
  };
  const way = new THREE.Vector3();
  // a direction in the world, as the person sees it
  const local = (p, x, z) => {
    const y = p.root.rotation.y;
    return way.set(x * Math.cos(y) - z * Math.sin(y), 0, x * Math.sin(y) + z * Math.cos(y)).normalize();
  };
  // knocked off a kerb, they lie on the road and not in the air over it
  function settleDown(p, y, dt) {
    const q = p.root.position;
    const o = p.parts.tilt.position;
    const a = p.root.rotation.y;
    const f = floorAt(q.x + o.x * Math.cos(a) + o.z * Math.sin(a), q.z - o.x * Math.sin(a) + o.z * Math.cos(a), y, 0.5);
    if (Math.abs(f - y) < 0.7) q.y += (f - q.y) * Math.min(1, dt * 7);
  }
  // how far they can go that way before a wall
  const room = (q, x, z, most) => {
    let d = 0;
    for (; d < most; d += 0.4) if (collide(q.x + x * (d + 0.4), q.z + z * (d + 0.4), 0.35, q.y).hit || Math.abs(floorAt(q.x + x * (d + 0.4), q.z + z * (d + 0.4), q.y) - q.y) > 0.5) break;
    return d;
  };
  function assign(P) {
    const want = slots
      .filter((s) => s.sit !== false && !s.tag?.broken)
      .map((s) => [Math.hypot(s.x - P.x, s.z - P.z) + Math.abs(s.y - P.y) * (s.roof && s.y > P.y + 3 ? 1.8 : 0.8), s])
      .filter(([d]) => d < 95)
      .sort((a, b) => a[0] - b[0])
      .slice(0, pool.length)
      .map(([, s]) => s);
    const keep = new Set(want);
    for (const m of pool) if (m.slot && !keep.has(m.slot)) (m.slot.by = null), (m.slot = null), (m.p.root.visible = false);
    const idle = pool.filter((m) => !m.slot);
    for (const s of want) if (!s.by && idle.length) {
      const m = idle.pop();
      m.slot = s;
      s.by = m;
      m.p.root.visible = true;
      m.p.root.position.set(s.x, s.y + (s.act === 'sit' ? (s.h ?? 0.46) - 0.46 : 0), s.z);
      m.p.root.rotation.set(0, s.yaw, 0);
      hold(m.p, s.prop || HOLDS[s.act]);
    }
  }
  // ----- strolling over the roofs, across the bridges and back -----
  function overRoofs(w, P) {
    const l = C.net?.nodes.filter((n) => n.walks?.length && Math.hypot(n.x - P.x, n.z - P.z) < 78 && Math.abs(n.y - P.y) < 26) || [];
    for (let i = 0; i < 8 && l.length; i++) {
      const n = pick(l);
      const k = pick(n.walks);
      const [x, z] = k.pts[0];
      if (Math.hypot(x - P.x, z - P.z) < 9 || walkers.some((q) => q !== w && q.way && Math.hypot(q.p.root.position.x - x, q.p.root.position.z - z) < 4)) continue;
      w.r = null;
      Object.assign(w, { way: k, back: false, i: 1, v: 1 + Math.random() * 0.45, act: Math.random() < 0.18 ? 'phone' : 'walk', over: null, rest: 0 });
      w.p.root.position.set(x, n.y, z);
      w.p.root.visible = true;
      hold(w.p, w.act === 'phone' ? 'phone' : null);
      return true;
    }
    return false;
  }
  function stroll(w, t, dt, P) {
    const q = w.p.root.position;
    if (w.rest > 0) {
      // (a moment at the wall, looking out)
      w.rest -= dt;
      animate(w.p, w.act === 'phone' ? 'phone' : 'idle', t, 0);
      return;
    }
    const k = w.way;
    const to = w.over ? w.over[0] : w.back ? k.pts[k.pts.length - 1 - w.i] : k.pts[w.i];
    if (!to) {
      // the end of this roof: over the bridge, if there's a way on from the other side
      const l = w.back ? k.a : k.b;
      const n = l && (l.a === k.n ? l.b : l.a);
      const on = n?.walks?.filter((o) => o.a === l || o.b === l) || [];
      if (!l || !on.length || Math.hypot(n.x - P.x, n.z - P.z) > 95) {
        w.back = !w.back;
        w.i = 1;
        w.stop = 1.5 + Math.random() * 3; // (how far in from the gate they'll stand a while)
        return;
      }
      const [A, B] = l.a === k.n ? [l.p, l.q] : [l.q, l.p];
      const o = pick(on);
      w.over = [[A.x, A.z], [B.x, B.z], [B.ix, B.iz]];
      w.way = o;
      w.back = o.a !== l;
      w.i = 1;
      return;
    }
    const dx = to[0] - q.x;
    const dz = to[1] - q.z;
    const d = Math.hypot(dx, dz);
    const go = w.v * dt;
    if (w.stop > 0 && (w.stop -= go) <= 0) w.rest = 2 + Math.random() * 5;
    if (d < Math.max(0.12, go)) {
      if (w.over) {
        w.over.shift();
        if (!w.over.length) w.over = null;
      } else w.i++;
      return;
    }
    // (they wait rather than walk through you)
    const near = Math.hypot(P.x - q.x, P.z - q.z) < 0.95 && Math.abs(P.y - q.y) < 1.2 && (P.x - q.x) * dx + (P.z - q.z) * dz > 0;
    if (!near) {
      q.x += (dx / d) * go;
      q.z += (dz / d) * go;
    }
    const y = floorAt(q.x, q.z, q.y + 0.7, 0.2);
    if (Math.abs(y - q.y) < 1.4) q.y += (y - q.y) * Math.min(1, dt * 12);
    w.y = q.y;
    const h = Math.atan2(dx, dz) - w.p.root.rotation.y;
    w.p.root.rotation.y += Math.atan2(Math.sin(h), Math.cos(h)) * Math.min(1, dt * 6);
    animate(w.p, near ? 'idle' : 'walk', t + w.v * 9, near ? 0 : w.v);
  }
  function place(w, P) {
    // (up here with you, mostly; the odd one to spot from the street)
    const up = P.y > C.ground(P.x, P.z) + 5;
    w.way = w.over = null;
    if ((up ? walkers.indexOf(w) % 4 !== 3 : walkers.indexOf(w) % 6 === 5) && overRoofs(w, P)) return;
    hold(w.p, null);
    for (let i = 0; i < 30; i++) {
      const r = pick(paths);
      const k = 8 + Math.floor(Math.random() * Math.max(1, r.s.length - 16));
      const p = r.s[k];
      const d = p ? Math.hypot(p.x - P.x, p.z - P.z) : 0;
      if (!p || d < 28 || d > 110) continue;
      Object.assign(w, { r, k, u: 0, dir: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? 1 : -1, v: 1.1 + Math.random() * 0.5, act: Math.random() < 0.2 ? 'phone' : 'walk' });
      w.p.root.visible = true;
      return;
    }
    w.p.root.visible = false;
    w.r = null;
  }
  function update(t, dt, P) {
    if ((tick -= dt) < 0) {
      tick = 0.7;
      assign(P);
    }
    for (const m of pool) {
      if (!m.slot) continue;
      const d = Math.hypot(m.slot.x - P.x, m.slot.z - P.z);
      m.near = d;
      const rest = m.slot.y + (m.slot.act === 'sit' ? (m.slot.h ?? 0.46) - 0.46 : 0);
      if (busy(m.p)) {
        animate(m.p, 'idle', t, 0);
        settleDown(m.p, m.slot.y, dt);
        continue;
      }
      m.p.root.position.y = rest;
      // (dancers all keep the same beat)
      if (m.slot.roof) m.p.beatT = t + Math.floor(m.p.phase * 3) / 1.9;
      animate(m.p, m.slot.act, t, 0);
      // they turn their heads to you
      const a = Math.atan2(P.x - m.slot.x, P.z - m.slot.z) - m.slot.yaw;
      const q = Math.atan2(Math.sin(a), Math.cos(a));
      m.p.look = Math.max(-1, Math.min(1, q));
      m.p.lookW = (m.p.lookW || 0) + ((d < 6 && Math.abs(q) < 1.7 ? 1 : 0) - (m.p.lookW || 0)) * Math.min(1, dt * 4);
    }
    for (const w of walkers) {
      const q = w.p.root.position;
      w.near = Math.hypot(q.x - P.x, q.z - P.z);
      if ((!w.r && !w.way) || w.near > (w.way ? 105 : 130) || (w.r && w.near > 45 && P.y > C.ground(P.x, P.z) + 5 && walkers.indexOf(w) % 4 !== 3 && Math.random() < dt * 0.6)) place(w, P);
      if (!w.r && !w.way) continue;
      if (busy(w.p)) {
        animate(w.p, 'idle', t, 0);
        settleDown(w.p, w.y ?? q.y, dt);
        continue;
      }
      // a glance as you pass
      const face = Math.atan2(P.x - q.x, P.z - q.z) - w.p.root.rotation.y;
      w.p.look = Math.max(-1, Math.min(1, Math.atan2(Math.sin(face), Math.cos(face))));
      w.p.lookW = (w.p.lookW || 0) + ((w.near < 5 && Math.abs(Math.atan2(Math.sin(face), Math.cos(face))) < 1.6 ? 0.9 : 0) - (w.p.lookW || 0)) * Math.min(1, dt * 4);
      if (w.way) {
        stroll(w, t, dt, P);
        continue;
      }
      w.u += (w.v * dt) / 3;
      while (w.u >= 1) (w.u -= 1), (w.k += w.dir);
      if (w.k < 9 || w.k > w.r.s.length - 10) {
        w.dir *= -1;
        w.k = Math.max(9, Math.min(w.r.s.length - 10, w.k));
      }
      const a = w.r.s[w.k];
      const b = w.r.s[w.k + w.dir] || a;
      if (!a) {
        w.r = null;
        continue;
      }
      const o = (w.r.half + w.r.walk * 0.5) * w.side;
      q.set(a.x + (b.x - a.x) * w.u - a.tz * o, a.y + (b.y - a.y) * w.u + 0.2, a.z + (b.z - a.z) * w.u + a.tx * o);
      w.y = q.y;
      w.p.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      animate(w.p, w.act === 'phone' ? 'walk' : 'walk', t + w.v * 9, w.v);
    }
  }
  return {
    pool, walkers, update,
    busy,
    // a vehicle among people: it knocks over whoever it reaches, and those who see it coming run
    meet(S, D, s, c, v, size) {
      if (v < 1.2) return;
      const go = D.u < 0 ? -1 : 1;
      for (const m of everyone()) {
        const p = m.p;
        const q = p.root.position;
        const dx = q.x - S.x;
        const dz = q.z - S.z;
        if (Math.abs(dx) > 24 || Math.abs(dz) > 24 || Math.abs(q.y - S.y) > 1.6) continue;
        const on = (dx * s + dz * c) * go;
        const side = dx * c - dz * s;
        if (Math.abs(side) < size.r + 0.35 && on < size.len + size.r + 0.4 && on > -size.len - 0.6) {
          if (p.react && p.react.type !== 'stumble' && p.react.type !== 'wave') continue;
          if (p.ep && C.time - p.ep.t0 < 0.5 && p.ep.runT) continue;
          const l = Math.sign(side || 1) * 0.35;
          let wx = s * go + c * l;
          let wz = c * go - s * l;
          const n = Math.hypot(wx, wz);
          wx /= n;
          wz /= n;
          const kind = v > 8 ? 'thrown' : v > 3 ? 'fall' : 'stumble';
          if (hit(p, kind, local(p, wx, wz), C.time, { speed: v, room: room(q, wx, wz, 4.5), angry: true })) {
            C.sfx('bump');
            C.voices?.shout(p, 'hit');
            if (kind !== 'stumble') D.u *= 0.93;
          }
        } else if (v > 7 && on > 0 && on < v * 0.75 + 2 && Math.abs(side) < 2.4 && !busy(p)) {
          const l = Math.sign(side || Math.random() - 0.5);
          const far = room(q, c * l, -s * l, 2.8);
          if (far > 1 && flee(p, local(p, c * l, -s * l), C.time, { dist: far })) C.voices?.shout(p, 'run');
        }
      }
    },
    // something's just come apart next to them
    scare(x, y, z, R, wx = 0, wz = 0) {
      for (const m of everyone()) {
        const q = m.p.root.position;
        const dx = q.x - x;
        const dz = q.z - z;
        const d = Math.hypot(dx, dz);
        if (d > R || Math.abs(q.y - y) > 2 || busy(m.p)) continue;
        const l = Math.hypot(wx, wz) || 1;
        // away from it, and out of the way of what's coming
        const e = Math.sign(dx * wz - dz * wx) || 1;
        const ax = dx / (d || 1) + (e * wz) / l;
        const az = dz / (d || 1) - (e * wx) / l;
        const n = Math.hypot(ax, az) || 1;
        const far = room(q, ax / n, az / n, 3);
        if (far > 0.8 && flee(m.p, local(m.p, ax / n, az / n), C.time, { dist: far })) C.voices?.shout(m.p, 'run');
      }
    },
    // you, on foot: you don't walk through people, and running into them sends them reeling
    brush(P, sp) {
      for (const m of everyone()) {
        const p = m.p;
        const q = p.root.position;
        const dx = q.x + (p.ep ? p.ep.off.x : 0) - P.x;
        const dz = q.z + (p.ep ? p.ep.off.z : 0) - P.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.62 || d < 0.01 || Math.abs(q.y - P.y) > 1.2 || (p.react && p.react.type !== 'wave' && p.react.type !== 'stumble')) continue;
        // (someone out for a stroll gives way: it's their roof, but it's narrow up here)
        if (m.way) {
          const o = collide(q.x + (dx / d) * (0.64 - d), q.z + (dz / d) * (0.64 - d), 0.25, q.y);
          if (Math.abs(floorAt(o.x, o.z, q.y + 0.5, 0) - q.y) < 0.3) (q.x = o.x), (q.z = o.z);
          if (sp > 7 && hit(p, 'stumble', local(p, dx / d, dz / d), C.time)) C.sfx('bump'), C.voices?.shout(p, 'bump');
          continue;
        }
        // (and round them: you slip past on whichever side you're nearer)
        const by = sp > 1 ? 0.045 * (m.pass ||= Math.random() < 0.5 ? 1 : -1) : 0;
        const o = collide(P.x - (dx / d) * (0.62 - d) - (dz / d) * by, P.z - (dz / d) * (0.62 - d) + (dx / d) * by, 0.36, P.y);
        P.x = o.x;
        P.z = o.z;
        if (sp > 7 && hit(p, 'stumble', local(p, dx / d, dz / d), C.time)) C.sfx('bump'), C.voices?.shout(p, 'bump');
      }
    },
    talking(x, y, z) {
      let best = null;
      let bd = 3.6;
      // (somebody shouting comes first)
      for (const m of everyone()) if (m.p.shout?.until > C.time && m.near < 14) return { p: m.p, slot: { role: m.slot?.role || 'Passer-by', lines: [m.p.shout.text] }, loud: true };
      for (const m of pool) if (m.slot?.lines?.length && m.near < bd && Math.abs(m.slot.y - y) < 2 && !busy(m.p)) (bd = m.near), (best = m);
      if (best) return best;
      // a word from someone walking by, once in a while
      for (const w of walkers) {
        if (!(w.r || w.way) || w.near > 2.8 || Math.abs(w.p.root.position.y - y) > 1.6 || busy(w.p)) continue;
        if (!(w.hi > C.time - 40)) (w.hi = C.time), (w.word = pick(HELLO));
        if (C.time - w.hi < 3.2) return { p: w.p, slot: { role: w.way ? 'Out for a stroll' : 'Passer-by', lines: [w.word] } };
      }
      return null;
    },
    // who's within earshot: [person, what they'd say, what they're doing]
    *around(P, R) {
      for (const m of everyone()) if (m.near < R && !busy(m.p) && Math.abs(m.p.root.position.y - P.y) < 6) yield [m.p, m.slot?.lines, m.slot?.act || m.act || 'walk'];
    },
  };
}
let can = null;
const CANS = new THREE.MeshStandardMaterial({ color: '#3fae9b', roughness: 0.45, metalness: 0.4 });
// a watering can
function CAN() {
  if (can) return can;
  const l = [new THREE.CylinderGeometry(0.1, 0.12, 0.2, 14), new THREE.CylinderGeometry(0.018, 0.026, 0.3, 8).rotateX(0.9).translate(0, 0.04, 0.2), new THREE.CylinderGeometry(0.05, 0.02, 0.04, 10).rotateX(0.9).translate(0, 0.14, 0.33), new THREE.TorusGeometry(0.09, 0.014, 6, 14, Math.PI).rotateY(Math.PI / 2).translate(0, 0.1, 0)];
  return (can = mergeGeometries(l.map((g) => g.toNonIndexed())));
}
export { roadsAt };
