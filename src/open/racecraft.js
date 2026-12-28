// How to race: the track as a ribbon with room to either side, the quickest line through it, how fast a
// given car can take each metre of that, and a driver who works the same pedals and wheel you do (the
// car under them is cardrive.js, exactly like yours). Only numbers here, no three.js, so whole races can
// be run and measured on their own.
import { createDrive, DRIVE } from '../cardrive.js';

const G = 9.8;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const GAP = 4; // metres between the track's points

// ---------- the track ----------
// path: points down the middle of the road { x, y, z, half, node }. Comes back as evenly spaced points
// with a direction, and `w`: how far off the middle a car's own middle may go.
// Sideways is counted the way the heading grows: positive to the driver's left.
export function makeTrack(path, loop) {
  const src = path.map((p) => [p.x, p.y, p.z, p.node ? 3.9 : p.half - (p.half > 8 ? 2.5 : 1.6), p.bk || 0]);
  if (loop) src.push(src[0]);
  const at = [0];
  for (let i = 1; i < src.length; i++) at.push(at[i - 1] + Math.hypot(src[i][0] - src[i - 1][0], src[i][2] - src[i - 1][2]));
  const len = at.at(-1);
  const n = Math.max(8, Math.round(len / GAP)) + (loop ? 0 : 1);
  const gap = len / (loop ? n : n - 1);
  const P = [];
  for (let i = 0, k = 0; i < n; i++) {
    const s = i * gap;
    while (k < at.length - 2 && at[k + 1] < s) k++;
    const u = clamp((s - at[k]) / (at[k + 1] - at[k] || 1), 0, 1);
    const [a, b] = [src[k], src[k + 1]];
    P.push({ x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u, w: Math.min(a[3], b[3]), bk: a[4] + (b[4] - a[4]) * u });
  }
  const I = loop ? (i) => ((i % n) + n) % n : (i) => clamp(i, 0, n - 1);
  const soften = (key, times) => {
    for (let t = 0; t < times; t++) {
      const v = P.map((_, i) => (P[I(i - 1)][key] + 2 * P[i][key] + P[I(i + 1)][key]) / 4);
      v.forEach((q, i) => (loop || (i && i < n - 1)) && (P[i][key] = q));
    }
  };
  soften('x', 5);
  soften('z', 5);
  soften('y', 6);
  // (it narrows before a tight place, not in it)
  const tight = P.map((p, i) => Math.min(...[-2, -1, 0, 1, 2].map((d) => P[I(i + d)].w)));
  tight.forEach((w, i) => (P[i].w = w));
  soften('w', 3);
  const T = { P, n, loop, gap, len, I };
  frame(T);
  return T;
}
function frame(T) {
  const { P, I } = T;
  P.forEach((p, i) => {
    const a = P[I(i - 1)];
    const b = P[I(i + 1)];
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p.tx = (b.x - a.x) / L;
    p.tz = (b.z - a.z) / L;
    p.h = Math.atan2(p.tx, p.tz);
    p.slope = Math.atan2(b.y - a.y, L);
  });
}
// where a spot is on it: { i (counting on through the laps), s, e: how far left of the middle }
export function locate(T, x, z, from, out = {}, reach = 10) {
  let best = from;
  let bd = Infinity;
  for (let j = -reach; j <= reach; j++) {
    const i = from + j;
    if (!T.loop && (i < 0 || i >= T.n)) continue;
    const p = T.P[T.I(i)];
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) (bd = d), (best = i);
  }
  const p = T.P[T.I(best)];
  const dx = x - p.x;
  const dz = z - p.z;
  out.i = best;
  out.s = best * T.gap + dx * p.tx + dz * p.tz;
  out.e = dx * p.tz - dz * p.tx;
  return out;
}
export function spot(T, s, e, out = {}) {
  const f = s / T.gap;
  const i = Math.floor(f);
  const u = f - i;
  const a = T.P[T.I(i)];
  const b = T.P[T.I(i + 1)];
  const tx = a.tx + (b.tx - a.tx) * u;
  const tz = a.tz + (b.tz - a.tz) * u;
  out.x = a.x + (b.x - a.x) * u + tz * e;
  out.y = a.y + (b.y - a.y) * u;
  out.z = a.z + (b.z - a.z) * u - tx * e;
  out.h = Math.atan2(tx, tz);
  return out;
}
export const lerpAt = (T, list, s) => {
  const f = s / T.gap;
  const i = Math.floor(f);
  return list[T.I(i)] + (list[T.I(i + 1)] - list[T.I(i)]) * (f - i);
};

// ---------- the racing line ----------
// The offsets that bend least, with a small pull towards the shortest way. Settled coarsely first and then
// finer and finer, or a long bend would never hear of the one after it.
export function racingLine(T) {
  const { P, n, I } = T;
  const e = new Float64Array(n);
  // (not right against the edge: nobody holds a line to the inch at speed)
  const lim = P.map((p) => Math.max(1.5, p.w - Math.min(0.9, p.w * 0.12)));
  const pos = (i, o) => ((o[0] = P[i].x + P[i].tz * e[i]), (o[1] = P[i].z - P[i].tx * e[i]), o);
  const q = Array.from({ length: 5 }, () => [0, 0]);
  for (const step of [16, 8, 4, 2, 1]) {
    for (let round = 0; round < (step > 1 ? 160 : 60); round++) {
      for (let i = 0; i < n; i += step) {
        if (!T.loop && (i < 2 * step || i >= n - 2 * step)) {
          if (i >= n - 2 * step) e[i] = e[I(i - step)] * 0.98;
          continue;
        }
        [-2, -1, 0, 1, 2].forEach((d, k) => pos(I(i + d * step), q[k]));
        const p = P[i];
        const to = (k) => 0.92 * ((4 * (q[1][k] + q[3][k]) - q[0][k] - q[4][k]) / 6) + 0.08 * ((q[1][k] + q[3][k]) / 2);
        const move = (to(0) - q[2][0]) * p.tz - (to(1) - q[2][1]) * p.tx;
        e[i] = clamp(e[i] + move * 0.9, -lim[i], lim[i]);
      }
    }
    if (step > 1) for (let i = 0; i < n; i++) {
      const a = Math.floor(i / step) * step;
      const b = a + step;
      if (i === a) continue;
      const eb = b < n ? e[b] : T.loop ? e[0] : e[a];
      e[i] = clamp(e[a] + (eb - e[a]) * ((i - a) / (Math.min(b, T.loop ? n : n - 1) - a || 1)), -lim[i], lim[i]);
    }
  }
  return measure(T, e);
}
// its bends (k, positive to the left) and lengths, for any set of offsets
function measure(T, e) {
  const { P, n, I } = T;
  const X = P.map((p, i) => p.x + p.tz * e[i]);
  const Z = P.map((p, i) => p.z - p.tx * e[i]);
  let k = P.map((_, i) => {
    if (!T.loop && (i < 1 || i > n - 2)) return 0;
    const [a, b] = [I(i - 1), I(i + 1)];
    const h1 = Math.atan2(X[i] - X[a], Z[i] - Z[a]);
    const h2 = Math.atan2(X[b] - X[i], Z[b] - Z[i]);
    const L = (Math.hypot(X[i] - X[a], Z[i] - Z[a]) + Math.hypot(X[b] - X[i], Z[b] - Z[i])) / 2;
    return wrap(h2 - h1) / Math.max(0.5, L);
  });
  for (let t = 0; t < 2; t++) k = k.map((v, i) => (k[I(i - 1)] + 2 * v + k[I(i + 1)]) / 4);
  const d = P.map((_, i) => Math.hypot(X[I(i + 1)] - X[i], Z[I(i + 1)] - Z[i]) || T.gap);
  return { e, k, d };
}

// ---------- how fast ----------
// the most a car can carry at every point: the bends first, then what it can speed up to coming out of
// them, then what it has to have braked to going in
export function speedPlan(T, L, D, { use = 0.93, from = 0 } = {}) {
  const { n, I, P } = T;
  const v = new Float64Array(n);
  const top = D.spec.top * 1.02;
  for (let i = 0; i < n; i++) {
    let q = top;
    // (a bend that leans the right way holds you in)
    const lean = G * P[i].bk * Math.sign(L.k[i]);
    for (let t = 0; t < 3; t++) q = Math.min(top, Math.sqrt(((D.can(q).hold + lean) * use) / Math.max(1e-4, Math.abs(L.k[i]))));
    v[i] = q;
  }
  const side = (i, q, hold) => Math.sqrt(Math.max(0.06, 1 - ((q * q * Math.abs(L.k[i])) / (hold * Math.max(use, 0.9))) ** 2));
  if (!T.loop) v[0] = Math.max(6, from);
  for (let t = 0, i = 0; t < (T.loop ? 2 * n : n - 1); t++, i = I(i + 1)) {
    const c = D.can(v[i]);
    const a = c.pull * side(i, v[i], c.hold) - G * Math.sin(P[i].slope);
    const j = I(i + 1);
    v[j] = Math.min(v[j], Math.sqrt(Math.max(4, v[i] ** 2 + 2 * a * L.d[i])));
  }
  for (let t = 0, i = n - 1; t < (T.loop ? 2 * n : n - 1); t++, i = I(i - 1)) {
    const j = I(i - 1);
    const c = D.can(v[i]);
    const a = c.brake * 0.72 * side(j, v[i], c.hold) ** 1.4 + G * Math.sin(P[j].slope);
    v[j] = Math.min(v[j], Math.sqrt(v[i] ** 2 + 2 * Math.max(1, a) * L.d[j]));
  }
  let time = 0;
  const at = [0];
  for (let i = 0; i < (T.loop ? n : n - 1); i++) at.push((time += (2 * L.d[i]) / (v[i] + v[I(i + 1)])));
  return { v, at, time };
}

// ---------- the car, as the city drives it ----------
// (planted: more grip and a steadier back end than on the island, for wide roads and long bends)
export const cityTune = (E) => ({
  ...E, grip: (E.grip ?? 1.15) * 1.3, stability: Math.min(1, (E.stability ?? 0.6) + 0.25), rearGrip: (E.rearGrip ?? 1.06) * (E.rear === 1 ? 0.99 : 1.03), hold: E.rear ?? 1, roll: (E.roll ?? 0.0085) * 1.25, dive: (E.dive ?? 0.006) * 1.3,
});
// everybody's in your class: their own car's character, with your car's engine, brakes and tyres
export const classOf = (E, mine) => ({ ...E, ...Object.fromEntries(['top', 'launch', 'grip', 'brake', 'downforce', 'boost'].map((k) => [k, mine[k] ?? DRIVE[k]])), h: Math.min(E.h ?? DRIVE.h, (mine.h ?? DRIVE.h) + 0.1) });

// ---------- a driver ----------
// skill: how much of the car they use (1: all of it); nerve: how they fight for a place, 0..1;
// calm: how rarely they get it wrong, 0..1
export function createRacer({ T, line, spec, size, skill = 0.95, nerve = 0.5, calm = 0.8, random = Math.random }) {
  const D = createDrive(spec);
  // (one that slides or sways easily is given a little more room for it)
  const plan = speedPlan(T, line, D, { use: 0.93 - (D.spec.traction < 0.4 ? 0.06 : 0) - (D.spec.h > 0.6 ? 0.08 : 0) });
  const R = {
    D, T, plan, size, skill, nerve, calm, x: 0, y: 0, z: 0, i: 0, s: 0, e: 0,
    shift: 0, // how far off the line they mean to be
    side: 0, hold: 0, slip: 0, wobble: 0, draft: 0, stuck: 0, rev: 0, mass: spec.bike ? 0.4 : spec.h > 0.6 ? 1.25 : 1,
    inp: { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, launch: 0, done: false,
  };
  const wheelbase = D.spec.a + D.spec.b;
  const aim = {};

  // what the others make you do: where to be, and how fast at the most
  function traffic(dt, others, want, v) {
    if (R.keep !== undefined) return (R.shift = R.keep - lerpAt(T, line.e, R.s + 4 + v * 0.36)), Infinity; // (each in a lane of their own)
    let cap = Infinity;
    let goal = 0; // the shift to make for
    let near = null;
    let nd = 1e9;
    const lineE = lerpAt(T, line.e, R.s + 4 + v * 0.5);
    const w = T.P[T.I(R.i)].w;
    const w2 = Math.min(w, T.P[T.I(R.i + Math.round((v * 0.9) / T.gap))].w);
    const mine = R.e;
    R.draft = 0;
    R.hold = Math.max(0, R.hold - dt);
    for (const o of others) {
      if (o === R) continue;
      const ds = o.s - R.s;
      const de = o.e - mine;
      if (ds > 3.5 && ds < 30 && Math.abs(de) < 1.7 && v > 14) R.draft = Math.max(R.draft, clamp(1.15 - ds / 30, 0, 1) * (1 - Math.abs(de) / 2.4));
      if (ds > 1.5 && ds < nd && ds < 10 + v * 0.95 && (Math.abs(o.e - (lineE + R.shift)) < 2.7 || Math.abs(de) < 2.4)) (nd = ds), (near = o);
    }
    if (near) {
      const vo = Math.max(0, near.D.u);
      const closing = v - vo;
      // worth a go: catching them, or right behind with more to give
      // (nobody goes for a gap in a hairpin unless they're already half in it)
      const tight = Math.abs(lerpAt(T, line.k, R.s + 3 + v * 0.8)) > 0.03 && nd > size.len + 3.4;
      const keen = !tight && (closing * 1.7 > nd - 9 || (nd < 9 + R.nerve * 7 && want > vo + 0.6));
      // until you're clear of their bumper, be able to stop short of it
      const clear = Math.abs(mine - near.e) >= near.size.half + size.half + 0.12;
      const room = nd - near.size.len - size.len - 2.2;
      if (!clear) cap = room > 0 ? Math.sqrt(vo * vo + 2 * 6.5 * room) : Math.max(0, vo - 1.5 + room);
      if (keen) {
        let best = null;
        let bc = 1e9;
        for (const q of [-1, 1]) {
          const to = near.e + q * (near.size.half + size.half + 0.75);
          if (Math.abs(to) > Math.min(w, w2) + 0.35) continue;
          // (somebody there already?)
          if (others.some((o) => o !== R && o !== near && Math.abs(o.s - R.s) < 7 + v * 0.25 && Math.abs(o.e - to) < 2)) continue;
          const bend = lerpAt(T, line.k, R.s + 12 + v * 0.8);
          const c = Math.abs(to - lineE) + Math.abs(to - mine) * 0.6 - q * Math.sign(bend) * Math.min(1.6, Math.abs(bend) * 60) - (R.side === q && R.hold > 0 ? 2.5 : 0);
          if (c < bc) (bc = c), (best = q);
        }
        if (best) {
          if (R.side !== best) (R.side = best), (R.hold = 1.6);
          goal = near.e + best * (near.size.half + size.half + 0.75) - lineE;
        }
      } else if (Math.abs(lerpAt(T, line.k, R.s + v)) < 0.006 && nd > 7) goal = near.e - lineE; // tuck into their wake
    } else if (R.hold <= 0) R.side = 0;
    // side by side: leave them their room
    for (const o of others) {
      if (o === R || Math.abs(o.s - R.s) > 5.4) continue;
      const need = o.size.half + size.half + 0.55;
      const q = Math.sign(mine - o.e) || 1;
      if (Math.abs(mine - o.e) > need + 1.6) continue;
      const to = o.e + q * need;
      if (q * (lineE + goal) < q * to) goal = to - lineE;
      if (Math.abs(to) > w + 0.3 && o.s > R.s) cap = Math.min(cap, o.D.u - 1.5);
    }
    // someone about to come past on a straight: cover it, once
    if (!near && R.nerve > 0.55 && Math.abs(lerpAt(T, line.k, R.s + v * 0.7)) < 0.005) {
      const b = others.find((o) => o !== R && R.s - o.s > 5 && R.s - o.s < 14 && o.D.u > v + 0.4);
      if (b && Math.abs(b.e - mine) < 3) goal = clamp(b.e - lineE, -1.6, 1.6);
    }
    // (moving across costs grip: gently, and more so with a bend coming)
    const rate = (1.4 + Math.min(2.4, v * 0.11)) * (Math.abs(lerpAt(T, line.k, R.s + v * 0.9)) > 0.02 ? 0.6 : 1);
    R.shift += clamp(clamp(lineE + goal, -w2, w2) - lineE - R.shift, -rate * dt, rate * dt);
    return cap;
  }
  
  R.think = (dt, others, env = {}) => {
    const v = Math.hypot(D.u, D.w);
    const I = R.inp;
    locate(T, R.x, R.z, R.i, R);
    // ----- how fast -----
    const lead = R.s + 1 + v * 0.13;
    let want = lerpAt(T, plan.v, T.loop ? lead : Math.min(lead, T.len - T.gap));
    const bend = Math.abs(lerpAt(T, line.k, lead + v * 0.35));
    want *= 0.6 + 0.4 * R.skill ** (bend > 0.004 ? 1.9 : 1);
    if (bend > 0.004) want *= R.skill ** 0.6 - Math.min(0.12, Math.abs(R.shift) * 0.018);
    // now and then one gets it a little wrong: in too fast, and wide
    if (R.slip > 0) (R.slip -= dt), (want *= 1.07);
    else if (bend > 0.012 && random() < dt * 0.16 * (1 - R.calm) ** 1.5) R.slip = 1.1;
    const cap = traffic(dt, others, want, v);
    want = Math.min(want, cap);
    // home: ease off, and stop where there's room
    if (R.done) want = Math.min(want, 14, T.loop ? 14 : Math.sqrt(Math.max(0, 5 * (T.len - 5 - R.place * 7.5 - R.s))));
    // ----- where to -----
    const ahead = clamp(4.5 + v * 0.36, 5, 21);
    const w = T.P[T.I(R.i + Math.round(ahead / T.gap))].w;
    const s = R.s + ahead;
    spot(T, T.loop ? s : Math.min(s, T.len + 30), clamp(lerpAt(T, line.e, s) + R.shift, -w, w), aim);
    if (!T.loop && s > T.len) {
      const p = T.P[T.n - 1];
      aim.x = p.x + p.tx * (s - T.len);
      aim.z = p.z + p.tz * (s - T.len);
    }
    const dx = aim.x - R.x;
    const dz = aim.z - R.z;
    const dist = Math.max(3, Math.hypot(dx, dz));
    // (from where the car is going, not from where it's pointing, so a slide is steered out of)
    const going = D.heading + (D.u > 4 ? D.beta * 0.55 : 0);
    const a = wrap(Math.atan2(dx, dz) - going);
    const k = (2 * Math.sin(clamp(a, -1.3, 1.3))) / dist;
    let steer = Math.atan(wheelbase * k) + clamp((k * D.u - D.r) * 0.055, -0.12, 0.12);
    // tyres work at an angle: what they'll need for this bend
    steer += D.spec.bike ? 0 : D.spec.peak * 0.22 * clamp((k * v * v) / (D.spec.grip * G), -1, 1);
    I.steer = clamp(steer / Math.max(0.03, D.reach || D.spec.steer), -1, 1);
    // ----- the pedals -----
    const over = v - want;
    const turning = Math.abs(D.ay) / (D.spec.grip * G);
    I.throttle = over > 0.6 ? 0 : clamp(0.35 - over * 0.8, 0, 1) * (turning > 0.8 && D.slipR > 1.15 ? 0.45 : 1);
    I.brake = want < 0.5 ? 1 : over > 1 ? clamp((over - 0.6) * 0.42, 0, 1) : 0;
    // braking and turning share the same grip: ease off the one as the other comes on, and if the back
    // starts to go, off the brakes and a little power until it's caught
    const need = Math.min(1, Math.max(turning, Math.abs(k) * v * v / (D.spec.grip * G)));
    I.brake *= clamp(1.4 - need * 1.05 + Math.max(0, over - 3) * 0.08, 0.3, 1);
    if (Math.abs(D.beta) > 0.09 && v > 9) (I.brake *= clamp(1 - (Math.abs(D.beta) - 0.09) * 9, 0, 1)), Math.abs(D.beta) > 0.16 && (I.throttle = Math.min(Math.max(I.throttle, 0.3), 0.5));
    I.boost = !!D.spec.boost && I.throttle > 0.9 && over < -3 && bend < 0.006 && v > 12 && D.boost > (R.boosting ? 0.02 : 0.45);
    R.boosting = I.boost;
    I.handbrake = false;
    if (R.launch > 0) (R.launch -= dt), (I.throttle = Math.min(I.throttle, 0.55));
    // jammed against something: back off it
    if (D.u < -0.5 && R.rev <= 0) (I.throttle = 0.7), (I.brake = 0);
    R.stuck = v < 1.2 && want > 3 && !env.held ? R.stuck + dt : Math.max(0, R.stuck - dt * 2);
    if (R.rev > 0) {
      R.rev -= dt;
      Object.assign(I, { throttle: 0, brake: 1, steer: -I.steer, boost: false });
    } else if (R.stuck > 1.4 && R.stuck < 1.6) R.rev = 1.1;
    return I;
  };
  return R;
}

// ---------- contact ----------
// Two cars (each a line down its middle with a width) that have run into each other: moved apart, and
// their speeds and turns exchanged as two weights would. q: { x, z, D, size, mass }. Returns how hard.
const va = { x: 0, z: 0 };
const vb = { x: 0, z: 0 };
export function bump(A, B, hit = {}) {
  if (Math.abs(A.x - B.x) > 7 || Math.abs(A.z - B.z) > 7) return 0;
  const [as, ac, bs, bc] = [Math.sin(A.D.heading), Math.cos(A.D.heading), Math.sin(B.D.heading), Math.cos(B.D.heading)];
  // the nearest points of the two lines
  const la = A.size.len + 0.35;
  const lb = B.size.len + 0.35;
  const rx = A.x - B.x;
  const rz = A.z - B.z;
  const b = as * bs + ac * bc;
  const c = as * rx + ac * rz;
  const f = bs * rx + bc * rz;
  const den = 1 - b * b;
  let p = den > 1e-4 ? clamp((b * f - c) / den, -la, la) : 0;
  const q = clamp(b * p + f, -lb, lb);
  p = clamp(b * q - c, -la, la);
  let nx = rx + as * p - bs * q;
  let nz = rz + ac * p - bc * q;
  const d = Math.hypot(nx, nz);
  const R = A.size.r + B.size.r;
  if (d >= R || d < 1e-4) return 0;
  nx /= d;
  nz /= d;
  const ma = 1 / A.mass;
  const mb = 1 / B.mass;
  const push = (R - d) * 0.8;
  A.x += (nx * push * ma) / (ma + mb);
  A.z += (nz * push * ma) / (ma + mb);
  B.x -= (nx * push * mb) / (ma + mb);
  B.z -= (nz * push * mb) / (ma + mb);
  // the speeds of the two spots that touch
  A.D.vel(va);
  B.D.vel(vb);
  const pa = p + (A.size.r * (nx * -as + nz * -ac)) * 0.5;
  const pb = q + (B.size.r * (nx * bs + nz * bc)) * 0.5;
  const ax = va.x + ac * pa * A.D.r;
  const az = va.z - as * pa * A.D.r;
  const bx = vb.x + bc * pb * B.D.r;
  const bz = vb.z - bs * pb * B.D.r;
  const vn = (ax - bx) * nx + (az - bz) * nz;
  hit.x = A.x - nx * A.size.r;
  hit.z = A.z - nz * A.size.r;
  hit.nx = nx;
  hit.nz = nz;
  if (vn >= 0) return 0.01;
  // (how much of a push turns each one: its lever about the middle)
  const ta = pa * (nx * ac - nz * as);
  const tb = pb * (nx * bc - nz * bs);
  const Ia = A.D.Iz * 1.6;
  const Ib = B.D.Iz * 1.6;
  const j = (-vn * 1.04) / (ma + mb + (ta * ta * ma) / Ia + (tb * tb * mb) / Ib);
  // paint on paint: a little drag along the side
  const tx = -nz;
  const tz = nx;
  const vt = (ax - bx) * tx + (az - bz) * tz;
  const g = clamp((-vt * 0.5) / (ma + mb), -j * 0.16, j * 0.16);
  const jx = nx * j + tx * g;
  const jz = nz * j + tz * g;
  const spin = (D, r) => (D.r = clamp(D.r + r, -2.6, 2.6));
  A.D.setVel(va.x + jx * ma, va.z + jz * ma);
  B.D.setVel(vb.x - jx * mb, vb.z - jz * mb);
  spin(A.D, clamp((ta * j * ma) / Ia, -1.1, 1.1));
  spin(B.D, clamp((-tb * j * mb) / Ib, -1.1, 1.1));
  return -vn;
}
