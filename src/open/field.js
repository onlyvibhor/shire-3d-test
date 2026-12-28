// The others in a race. Each is a real car on the same physics as yours (cardrive.js) with a driver at the
// wheel (racecraft.js): they brake for bends, slide, slipstream, pass, hold you off and get shoved about.
// Here they meet the city: the ground, the walls, one another and you.
import { floorAt, collide } from './phys.js';
import { NODES, NODE_R, NODE_Y } from './plan.js';
import { line, track as ringLine } from './gps.js';
import { CARS, MOTO } from '../carspecs.js';
import { makeTrack, racingLine, locate, spot, createRacer, bump, cityTune, classOf } from './racecraft.js';

const spec = (id) => (id === 'moto' ? MOTO : CARS.find((c) => c.id === id));
const UP = 0.42;
// how good they are, and how much they wait for you or hurry after you
export const LEVELS = [
  { id: 0, name: 'Easy', skill: [0.76, 0.85], nerve: 0.25, calm: 0.4, wait: 0.16, chase: 0.04 },
  { id: 1, name: 'Medium', skill: [0.86, 0.935], nerve: 0.55, calm: 0.7, wait: 0.1, chase: 0.05 },
  { id: 2, name: 'Hard', skill: [0.945, 0.995], nerve: 0.9, calm: 0.92, wait: 0.03, chase: 0.03 },
];

// the track a race is run on: down the middle of its roads, and on round the last roundabout, where
// everybody slows down once they're home
const tracks = new Map();
export function trackOf(r) {
  if (tracks.has(r.id)) return tracks.get(r.id);
  const path = r.track ? ringLine(r.track) : line(r.nodes, !!r.laps, 0);
  if (!r.laps && !r.track) {
    const id = r.nodes.at(-1);
    const [nx, nz] = NODES[id];
    const e = path.at(-1);
    const a0 = Math.atan2(e.x - nx, e.z - nz);
    const R = NODE_R - 7;
    for (let i = 1; i < 26; i++) {
      const t = i / 26;
      const q = R + (NODE_R + 6 - R) * (1 - Math.min(1, t * 5)) ** 2 * 0.7;
      const a = a0 - t * 4.9;
      path.push({ x: nx + Math.sin(a) * q, z: nz + Math.cos(a) * q, y: NODE_Y[id] ?? e.y, half: 7, node: true });
    }
  }
  const T = makeTrack(path, !!r.laps);
  // where a wall or a post leans into the road (a slip road's end, a lamp), the track is that much narrower
  const free = T.P.map((p) => {
    let w = p.w;
    for (; w > 2; w -= 0.5) if (![-w, w].some((e) => {
      const x = p.x + p.tz * e;
      const z = p.z - p.tx * e;
      return collide(x, z, 1.9, floorAt(x, z, p.y + (r.track ? 4 : 1), UP) + 0.05, 1.3, UP).hit;
    })) break;
    return w;
  });
  T.P.forEach((p, i) => (p.w = Math.min(...[-3, -2, -1, 0, 1, 2, 3].map((d) => free[T.I(i + d)]))));
  const W = { T, L: racingLine(T), cells: new Map() };
  for (const p of T.P) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
    const k = `${Math.floor(p.x / 12) + a},${Math.floor(p.z / 12) + b}`;
    W.cells.set(k, p.y);
  }
  tracks.set(r.id, W);
  return W;
}

const KEEP = 30 * 14; // as long as the player's own rewind
const N = 13;

export function createField(C, { r, who, car, level, driver, state, sfx, fx }) {
  const W = trackOf(r);
  const { T, L } = W;
  const lv = LEVELS[level];
  const mine = spec(car);
  const me = { x: 0, y: 0, z: 0, i: 0, s: 0, e: 0, size: mine.size, mass: mine.drive.bike ? 0.4 : (mine.drive.h ?? 0) > 0.6 ? 1.25 : 1, D: null, me: true };
  const from = locate(T, r.start.x, r.start.z, Math.round(((r.path.indexOf(r.start) + 1) * 3) / T.gap), {}, 40);
  const last = r.gates.at(-1);
  // (an arch counts from a few metres off, for them as for you)
  const end = (r.laps ? from.s + T.len * r.laps : locate(T, last.x, last.z, r.run ? Math.round((r.run + 8) / T.gap) : T.n - 30, {}, 60).s) - (last.half + 5) * 0.85;
  const cars = who.map((d, k) => {
    const sp = spec(d.car);
    const c = C.traffic.rival(sp, d.paint);
    const t = who.length > 1 ? k / (who.length - 1) : 0.5;
    const base = d.skill ?? lv.skill[1] + (lv.skill[0] - lv.skill[1]) * t;
    const R = createRacer({
      T, line: L, size: sp.size, spec: cityTune(classOf(sp.drive, mine.drive)), skill: base,
      nerve: Math.min(1, lv.nerve + (k % 3) * 0.12), calm: lv.calm,
    });
    // two by two, ahead of you, the quickest at the front
    const lane = r.lanes && T.P[0].w * [1, -0.33, -1][k];
    const s = r.duel || r.lanes ? from.s : from.s + 7.5 * (who.length - k);
    const side = Math.max(1.9, Math.abs(from.e)) * Math.sign(from.e || 1);
    const at = spot(T, s, r.lanes ? lane : (who.length - k) % 2 ? -side : side);
    if (r.lanes) R.keep = lane;
    Object.assign(R, { d, c, base, x: at.x, z: at.z, y: floorAt(at.x, at.z, at.y + (r.track ? 4 : 1), UP), i: Math.round(s / T.gap), vis: null, fly: false, vy: 0, air: 0, pitch: 0, roll: 0, lost: 0, place: k + 1, home: 0, gone: 0, sinceHit: 9 });
    R.vis = R.y;
    R.D.heading = at.h;
    // some get away better than others
    R.launch = 0.05 + Math.random() * (0.55 - level * 0.2);
    Object.assign(c, { on: true, racer: R, kx: 0, kz: 0, ox: 0, oz: 0, spinA: 0, spinV: 0, wait: 0, tilt: 0, lean: 0 });
    show(R, 0);
    return R;
  });
  const everyone = [...cars, me];
  const order = [...everyone];
  const vel = { x: 0, z: 0 };
  const hit = {};
  let warned = 0;

  // ----- the road is closed: the traffic keeps off it -----
  const course = (x, z, y) => {
    const h = W.cells.get(`${Math.floor(x / 12)},${Math.floor(z / 12)}`);
    return h !== undefined && Math.abs(h - y) < 3.5;
  };
  C.traffic.course = course;
  for (const c of C.traffic.cars) if (c.on && !c.rival && course(c.x, c.z, c.y)) (c.on = false), (c.y = -99), (c.obj.visible = false);
  // and nobody's parked on it
  for (const q of C.garage.all) {
    if (q.driven) continue;
    const near = locate(T, q.x, q.z, Math.floor(T.n / 2), {}, Math.ceil(T.n / 2));
    const p = T.P[T.I(near.i)];
    if (Math.abs(near.e) > p.w + 1 || Math.abs(q.y - p.y) > 2 || Math.abs(near.s - T.gap * near.i) > T.gap) continue;
    const to = spot(T, near.s, Math.sign(near.e || 1) * (p.w + 3.4));
    if (!collide(to.x, to.z, 1.1, p.y + 0.1).hit) Object.assign(q, { x: to.x, z: to.z, vx: 0, vz: 0 }), q.obj.position.set(to.x, q.y, to.z);
  }

  // ----- one small step in the world -----
  function shift(R) {
    return (dx, dz, h) => {
      R.x += dx;
      R.z += dz;
      if (R.fly) return;
      const g = floorAt(R.x, R.z, R.y, UP);
      const dg = g - R.y;
      if (dg < -0.5) return void ((R.fly = true), (R.vy = Math.max(-3, Math.min(7, R.climb || 0))));
      const rate = Math.max(-20, Math.min(20, dg / h));
      if (floorAt.ring && R.climb > 2 && rate < R.climb - 3.2) return void ((R.fly = true), (R.vy = Math.min(9, R.climb)));
      R.climb = (R.climb || 0) + (rate - (R.climb || 0)) * Math.min(1, h * 12);
      R.y = g;
    };
  }
  for (const R of cars) R.move = shift(R);
  function walls(R) {
    const s = Math.sin(R.D.heading);
    const c = Math.cos(R.D.heading);
    for (const e of [1, -1]) {
      const px = R.x + s * (R.size.len + 0.3) * e;
      const pz = R.z + c * (R.size.len + 0.3) * e;
      let o = collide(px, pz, R.size.r, R.y + 0.05, 1.3, UP);
      for (let k = 0; k < 4 && o.hit && o.wall.item && C.through(o.wall, R.D); k++) o = collide(px, pz, R.size.r, R.y + 0.05, 1.3, UP);
      if (!o.hit) continue;
      const cx = o.x - px;
      const cz = o.z - pz;
      const l = Math.hypot(cx, cz);
      if (l < 1e-4) continue;
      R.x += cx;
      R.z += cz;
      R.D.vel(vel);
      const k = (vel.x * cx + vel.z * cz) / l;
      if (k < 0) {
        R.D.setVel(vel.x - (cx / l) * k * 1.02, vel.z - (cz / l) * k * 1.02);
        if (k < -5) crash(R, -k, o.x, o.z);
      }
      R.D.heading += Math.max(-0.02, Math.min(0.02, ((cx * c - cz * s) * e * 0.6) / R.size.len));
    }
  }
  function crash(R, v, x, z) {
    const far = Math.hypot(x - state.pos.x, z - state.pos.z);
    if (far > 90 || R.sinceHit < 0.3) return;
    R.sinceHit = 0;
    sfx('crash', { pos: R.c.obj.position, gap: 0.3 });
    fx?.sparks(x, R.y + 0.5, z, Math.min(14, v * 1.6), vel);
  }
  // back on the road, rolling, when there's no driving out of it (never where you'd run into them)
  function rescue(R) {
    const s = Math.max(2, R.s);
    if (everyone.some((o) => o !== R && Math.abs(o.s - s) < 11)) return;
    const at = spot(T, s, 0);
    Object.assign(R, { x: at.x, z: at.z, y: floorAt(at.x, at.z, at.y + 1, UP), fly: false, vy: 0, lost: 0, stuck: 0, rev: 0, shift: 0, climb: 0 });
    R.vis = R.y;
    R.D.stop();
    R.D.heading = at.h;
    R.D.setVel(Math.sin(at.h) * 9, Math.cos(at.h) * 9);
  }

  // ----- what it looks like -----
  function show(R, dt) {
    const { D, c } = R;
    const near = (a, b, k) => a + (b - a) * (dt ? 1 - Math.exp(-dt * k) : 1);
    const p = T.P[T.I(R.i)];
    const along = Math.cos(D.heading - p.h) * p.slope;
    R.pitch = near(R.pitch, R.fly ? -Math.atan2(R.vy, Math.max(8, D.u)) * 0.5 : -along, R.fly ? 2.4 : 12);
    R.vis = Math.max(R.y - 0.2, Math.min(R.y + 0.2, near(R.vis ?? R.y, R.y, R.fly ? 40 : 15)));
    Object.assign(c, { x: R.x, y: R.vis, z: R.z, h: D.heading, v: D.u, tilt: R.pitch });
    c.lean = c.bike ? Math.max(-0.8, Math.min(0.8, Math.atan((D.u * D.r) / 9.8))) / 3 : 0;
    const u = c.obj.userData;
    if (!c.bike && u.body) {
      u.body.rotation.set(D.dive, 0, D.roll);
      u.body.position.y = D.heave * 0.7;
    }
    u.steer?.(D.steer);
    const d = Math.hypot(R.x - state.pos.x, R.z - state.pos.z);
    if (!dt || !fx || d > 70 || !u.axles) return;
    const v = Math.hypot(D.u, D.w);
    const s = Math.sin(D.heading);
    const k = Math.cos(D.heading);
    const slide = R.fly ? 0 : Math.max(0, Math.min(1.4, Math.max(D.slipR - 1.1, D.spin * 0.8) * Math.min(1, v / 5 + D.spin)));
    D.vel(vel);
    if (slide > 0.2) for (const e of [1, -1]) fx.smoke(R.x + s * u.axles.b + k * e * u.axles.x, R.y + 0.12, R.z + k * u.axles.b - s * e * u.axles.x, slide * 0.8, dt, vel);
    if (D.boosting > 0.3) fx.flame(R.x - s * (u.axles.f + 0.75), R.y + 0.38, R.z - k * (u.axles.f + 0.75), s, k, D.boosting, dt, vel);
  }

  // ----- rewind: where everyone was, thirty times a second -----
  const tape = new Float32Array(KEEP * cars.length * N);
  const times = new Float32Array(KEEP).fill(-1);
  let head = 0;
  let tapeT = 0;
  function record(dt, t) {
    tapeT += dt;
    if (tapeT < 1 / 30) return;
    tapeT = 0;
    head = (head + 1) % KEEP;
    times[head] = t;
    cars.forEach((R, k) => tape.set([R.x, R.y, R.z, R.D.heading, R.D.u, R.D.w, R.D.r, R.i, R.shift, R.D.boost, R.D.gear, R.D.steer, R.home], (head * cars.length + k) * N));
  }
  function rewindTo(t) {
    let n = KEEP;
    while (n-- > 1 && times[head] > t && times[(head + KEEP - 1) % KEEP] >= 0) (times[head] = -1), (head = (head + KEEP - 1) % KEEP);
    if (times[head] < 0) return;
    cars.forEach((R, k) => {
      const a = (head * cars.length + k) * N;
      const D = R.D;
      [R.x, R.y, R.z, D.heading, D.u, D.w, D.r, R.i, R.shift, D.boost, D.gear, D.steer, R.home] = tape.subarray(a, a + N);
      R.done = R.home > 0;
      R.fly = false;
      R.vis = R.y;
      R.stuck = R.rev = R.lost = 0;
      show(R, 0);
    });
    track();
  }

  // ----- where you are among them -----
  function track() {
    me.x = driver.S.on ? driver.S.x : state.pos.x;
    me.z = driver.S.on ? driver.S.z : state.pos.z;
    me.y = state.pos.y;
    me.D = driver.D || me.D;
    locate(T, me.x, me.z, me.i, me, 8);
    // (lost sight of the road, or put back on it: look everywhere near)
    if (Math.abs(me.e) > 25 || Math.abs(me.s - me.i * T.gap) > 25) locate(T, me.x, me.z, me.i, me, 70);
    for (const R of cars) locate(T, R.x, R.z, R.i, R, 10);
  }
  me.i = from.i;

  function places() {
    order.sort((a, b) => (a.home && b.home ? a.home - b.home : a.home ? -1 : b.home ? 1 : b.s - a.s));
    order.forEach((q, k) => (q.place = k + 1));
  }

  const drop = (R) => ((R.c.on = false), (R.c.racer = null), (R.c.obj.visible = false), (R.c.y = -99));
  track();
  places();
  return {
    cars, me, T, L, W, end, order, level: lv,
    // the count: everyone sits on the line and blips the throttle
    wait(dt, t) {
      for (const R of cars) {
        if (!R.D.spec.electric) R.D.rpm += (R.D.spec.idle + (Math.sin(t * 5 + R.x) > 0.3 ? 2600 : 300) - R.D.rpm) * Math.min(1, dt * 6);
        show(R, dt);
      }
    },
    update(dt, t) {
      // how far ahead or behind you they are decides how hard they push, within what they could do anyway
      for (const R of cars) {
        const lead = R.s - me.s;
        const k = Math.max(-1, Math.min(1, lead / 110));
        R.skill = me.home ? R.base : Math.min(0.997, R.base - Math.max(0, k) * lv.wait + Math.max(0, -k) * lv.chase);
        R.sinceHit += dt;
      }
      const field = me.D && driver.S.on ? everyone : cars;
      for (const R of cars) R.think(dt, field);
      for (const R of cars) {
        const p = T.P[T.I(R.i)];
        const along = Math.cos(R.D.heading - p.h);
        R.done = R.home > 0;
        const off = Math.abs(R.e) > p.w + 2.4 && !R.fly;
        R.D.step(dt, R.inp, { grounded: !R.fly, surface: off && floorAt.kind === 'grass' ? 'grass' : 'road', slope: along * p.slope, bank: -along * p.bk, draft: R.draft }, R.move);
        if (R.fly) {
          R.vy -= 21 * dt;
          R.y += R.vy * dt;
          const g = floorAt(R.x, R.z, R.y + 0.3, UP);
          if (R.y <= g) (R.y = g), (R.fly = false), (R.D.heaveV -= Math.min(1.4, -R.vy * 0.14)), (R.climb = 0), (R.vy = 0);
        }
        walls(R);
        // off the edge, facing the wrong way, or going nowhere
        const wrong = Math.abs(R.e) > p.w + 7 || Math.abs(R.y - p.y) > 3.5 || along < -0.3 || (Math.abs(R.D.u) < 1.2 && !R.home);
        R.lost = wrong ? R.lost + dt : Math.max(0, R.lost - dt * 2);
        if (R.lost > 3.2 || R.y < -6) rescue(R);
      }
      // everyone against everyone
      for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
        if (Math.abs(cars[a].y - cars[b].y) > 1.6) continue;
        const v = bump(cars[a], cars[b], hit);
        if (v > 3) crash(cars[a], v, hit.x, hit.z);
      }
      if (me.D && driver.S.on && !driver.S.back) {
        track();
        const x = me.x;
        const z = me.z;
        for (const R of cars) {
          if (Math.abs(R.y - me.y) > 1.6) continue;
          const v = bump(me, R, hit);
          if (v > 0) driver.shove(me.x - x, me.z - z, v, hit);
        }
      } else track();
      for (const R of cars) if (!R.home && R.s >= end) R.home = t;
      for (const R of cars) show(R, dt);
      places();
      if (!me.home) record(dt, t);
      // the hole you punch in the air for the one behind
      let draft = 0;
      if (me.D && driver.S.on && me.D.u > 14) for (const R of cars) {
        const ds = R.s - me.s;
        const de = Math.abs(R.e - me.e);
        if (ds > 3.5 && ds < 32 && de < 2 && R.D.u > 10) draft = Math.max(draft, Math.min(1, 1.2 - ds / 32) * (1 - de / 2.6));
      }
      me.draft = (me.draft || 0) + (draft - (me.draft || 0)) * Math.min(1, dt * 4);
      driver.S.draft = me.draft;
      // someone right beside you, going by
      for (const R of cars) {
        const ds = R.s - me.s;
        if (R.was !== undefined && Math.sign(ds) !== Math.sign(R.was) && Math.abs(ds) < 5 && t > 5 && t - warned > 0.8 && Math.abs(R.D.u - (me.D?.u || 0)) > 1.5) (warned = t), sfx('whoosh', { pos: R.c.obj.position, gap: 0.5 });
        R.was = ds;
      }
    },
    rewindTo,
    // the nearest one's engine, for the ear: { kind, rpm, load, dist, x, z, closing }
    loudest() {
      let best = null;
      let bd = 60;
      for (const R of cars) {
        const d = Math.hypot(R.x - state.pos.x, R.z - state.pos.z);
        if (d < bd) (bd = d), (best = R);
      }
      if (!best) return null;
      const D = best.D;
      const ear = loud;
      const dx = best.x - state.pos.x;
      const dz = best.z - state.pos.z;
      D.vel(vel);
      let c = (vel.x * dx + vel.z * dz) / Math.max(4, bd);
      if (me.D && driver.S.on) me.D.vel(vel), (c -= (vel.x * dx + vel.z * dz) / Math.max(4, bd));
      return Object.assign(ear, { kind: best.c.spec.sound, rpm: D.spec.electric ? D.rpm : D.rpm / D.spec.redline, load: D.thr, dist: bd, pos: best.c.obj.position, away: c });
    },
    // after a race the road opens again, and each of them is gone once you've left them behind
    cool(dt, t) {
      if (C.traffic.course === course) C.traffic.course = null;
      this.update(dt, t);
      driver.S.draft = 0;
      for (let k = cars.length - 1; k >= 0; k--) {
        const R = cars[k];
        if (Math.hypot(R.x - state.pos.x, R.z - state.pos.z) < 110) continue;
        cars.splice(k, 1);
        everyone.splice(everyone.indexOf(R), 1);
        order.splice(order.indexOf(R), 1);
        drop(R);
      }
      return !cars.length;
    },
    clear() {
      cars.forEach(drop);
      if (C.traffic.course === course) C.traffic.course = null;
      driver.S.draft = 0;
    },
  };
}
const loud = {};
