// The others in a rooftop run: people, on the same line of roofs, bridges, leaps and ropes as you. They
// look like a field of cars to the race (places, gaps, a finish), and like runners to you.
import * as THREE from 'three';
import { makePerson, animate } from '../characters.js';
import { floorAt } from './phys.js';

export const LEVELS = [
  { id: 0, name: 'Easy', skill: [0.7, 0.8], wait: 0.12, chase: 0.05 },
  { id: 1, name: 'Medium', skill: [0.82, 0.92], wait: 0.08, chase: 0.05 },
  { id: 2, name: 'Hard', skill: [0.94, 1.02], wait: 0.02, chase: 0.04 },
];
const TOP = { run: 9.9, cross: 9.9, jump: 10.4, zip: 14, launch: 17 };

// the line with its lengths, how fast each piece can be run, and the time a perfect run would take
export function footLine(pts) {
  const p = pts.filter((q, i) => !i || Math.hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z) > 0.05 || q.kind !== 'run').map((q) => ({ ...q }));
  let s = 0;
  p.forEach((q, i) => {
    if (i) s += Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z);
    q.s = s;
  });
  p.forEach((q, i) => {
    const n = p[i + 1];
    q.h = n ? Math.atan2(n.x - q.x, n.z - q.z) : p[i - 1].h;
    const turn = i ? Math.abs(Math.atan2(Math.sin(q.h - p[i - 1].h), Math.cos(q.h - p[i - 1].h))) : 0;
    q.slow = Math.max(0.4, 1 - turn * 0.34); // (what's left of your speed after the corner)
  });
  const L = { p, len: s, T: [] };
  let t = 0;
  const R = { s: 0, u: 0, k: 0 };
  while (R.s < s && t < 900) {
    while (L.T.length * 2 <= R.s) L.T.push(t);
    pace(L, R, 1 / 30, 1);
    t += 1 / 30;
  }
  L.time = t;
  return L;
}
const kindOf = (L, k) => (TOP[L.p[k].kind] ? L.p[k].kind : 'run');
function pace(L, R, dt, skill) {
  const kind = kindOf(L, R.k);
  const top = TOP[kind] * (kind === 'zip' || kind === 'launch' ? 1 : skill);
  R.u += Math.max(-20 * dt, Math.min((kind === 'zip' ? 9 : 11) * dt, top - R.u));
  if (kind === 'jump') R.u = Math.max(R.u, 7);
  if (kind === 'launch') R.u = 17;
  else if (kind === 'run') R.u = Math.min(R.u, 11);
  R.s = Math.min(L.len, R.s + R.u * dt);
  while (R.k < L.p.length - 2 && L.p[R.k + 1].s <= R.s) {
    R.k++;
    R.u *= L.p[R.k].slow;
  }
}

// how far round the main line a spot along any other line counts as
export function along(L, k, s) {
  const [a, b] = [L.p[k], L.p[k + 1] || L.p[k]];
  return a.m + (b.m - a.m) * Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
}

export function createRunners(C, { r, who, level, state, sfx }) {
  const L0 = r.foot;
  const lv = LEVELS[level] || LEVELS[1];
  const me = { me: true, D: { u: 0 }, s: 0, place: who.length + 1, home: 0 };
  const cars = who.map((d, i) => {
    const p = makePerson({ seed: (i * 0.37 + 0.13) % 1, noBag: true, style: 'streetwear', outer: null, top: d.paint, fem: i % 2 === 0 });
    C.scene.add(p.root);
    const base = lv.skill[0] + ((lv.skill[1] - lv.skill[0]) * (who.length - 1 - i)) / Math.max(1, who.length - 1);
    // (they don't all go the same way round)
    const L = r.lines[(i * 2 + 1) % r.lines.length];
    return { d, p, base, L, o: { s: 0, u: 0, k: 0 }, s: 0, u: 0, x: 0, y: 0, z: 0, h: 0, side: (i % 2 ? 1 : -1) * (0.45 + (i >> 1) * 0.35), D: { u: 0 }, home: 0, place: i + 1, pose: 'idle', trip: 0, t: 0 };
  });
  // on the grid: a little ahead of you, off the line
  cars.forEach((R, i) => {
    R.s = R.o.s = Math.min(L0.p[1].s * 0.6, 0.6 + (cars.length - i) * 0.55);
  });
  const order = [...cars, me];
  const go = (R, dt, skill, t) => {
    pace(R.L, R.o, dt, skill);
    R.s = along(R.L, R.o.k, R.o.s);
    R.u = R.o.u;
    if (R.o.s >= R.L.len - 0.05) (R.home = t), (R.u = 0), (R.s = L0.len);
  };
  const v = new THREE.Vector3();
  function stand(R, dt, t) {
    const { L, o: at } = R;
    const a = L.p[at.k];
    const b = L.p[at.k + 1] || a;
    const u = b === a ? 1 : Math.max(0, Math.min(1, (at.s - a.s) / (b.s - a.s || 1)));
    const kind = kindOf(L, at.k);
    // out to one side of the line where there's room; on it where there isn't
    const room = kind === 'run' ? Math.min(1, u * (b.s - a.s), (1 - u) * (b.s - a.s)) : 0;
    const o = R.side * Math.max(0, room) * (at.k < 1 ? 1 : 0.7);
    let x = a.x + (b.x - a.x) * u + Math.cos(a.h) * o;
    let z = a.z + (b.z - a.z) * u - Math.sin(a.h) * o;
    let y;
    let pose = R.u > 0.3 ? 'walk' : 'idle';
    if (kind === 'jump' || kind === 'launch') {
      y = a.y + (b.y - a.y) * u + a.lift * 4 * u * (1 - u);
      pose = u < 0.6 ? 'jump' : 'fall';
    } else if (kind === 'zip') {
      // (along the rope itself, which starts and ends a step inside the railings)
      a.link.at(u, v);
      x = v.x;
      z = v.z;
      y = Math.max(v.y - 2.3, b.y);
      pose = 'zip';
    } else {
      const f = floorAt(x, z, R.y + 0.9, 0.2);
      y = f > Math.min(a.y, b.y) - 4 ? f : a.y + (b.y - a.y) * u;
      // over a low wall in the way
      if (R.y && y - R.y > 0.5) R.hop = 1;
      y = R.y && kind !== 'jump' ? R.y + (y - R.y) * Math.min(1, dt * 16) : y;
      if (R.was === 'jump' || R.was === 'zip' || R.was === 'launch') R.roll = t;
    }
    R.was = kind;
    R.x = x;
    R.y = y;
    R.z = z;
    R.h += Math.atan2(Math.sin(a.h - R.h), Math.cos(a.h - R.h)) * Math.min(1, dt * 10);
    const near = Math.hypot(x - state.pos.x, z - state.pos.z);
    R.p.root.visible = near < 190;
    if (!R.p.root.visible) return;
    R.p.root.position.set(x, y, z);
    R.p.root.rotation.y = R.h;
    R.p.stride = (R.p.stride || 0) + dt * (4.2 + R.u * 1.05);
    if (near < 90 || (R.t = (R.t + 1) % 3) === 0) animate(R.p, R.home ? (R.place === 1 ? 'cheer' : 'idle') : pose, t, R.u);
    if (kind === 'jump' && u < 0.1 && near < 30 && !R.said) sfx('jump', { gap: 0.2 }), (R.said = true);
    if (kind !== 'jump') R.said = false;
  }
  return {
    cars, me, order, L: L0, end: L0.len, level: lv, foot: true,
    wait(dt, t) {
      cars.forEach((R) => ((R.h ||= L0.p[0].h), (R.y ||= L0.p[0].y), stand(R, dt, t)));
    },
    update(dt, t) {
      for (const R of cars) {
        if (R.home) {
          stand(R, dt, t);
          continue;
        }
        const k = Math.max(-1, Math.min(1, (R.s - me.s) / 40));
        const skill = me.home ? R.base : R.base - Math.max(0, k) * lv.wait + Math.max(0, -k) * lv.chase;
        // brushing past you costs them a step
        const d = Math.hypot(R.x - state.pos.x, R.z - state.pos.z);
        const bumped = d < 0.6 && Math.abs(R.y - state.pos.y) < 1 && state.speed > R.u + 1;
        go(R, dt, bumped ? 0.6 : skill * (1 + Math.sin(t * 0.7 + R.side * 9) * 0.02), t);
        R.D.u = R.u;
        stand(R, dt, t);
      }
      order.sort((a, b) => (a.home && b.home ? a.home - b.home : a.home ? -1 : b.home ? 1 : b.s - a.s));
      order.forEach((R, i) => (R.place = i + 1));
    },
    rewindTo() {},
    loudest: () => null,
    cool(dt, t) {
      let left = 0;
      for (const R of cars) {
        if (!R.home) {
          go(R, dt, R.base, t);
        }
        stand(R, dt, t);
        if (Math.hypot(R.x - state.pos.x, R.z - state.pos.z) < 45 && t < me.home + 40) left++;
      }
      if (left) return false;
      this.clear();
      return true;
    },
    clear() {
      for (const R of cars) R.p.root.removeFromParent();
    },
  };
}
