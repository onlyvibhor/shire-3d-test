// The stonework and plumbing of the open city's houses: walls round the roofs with a foot, panels, a coping and
// piers, and pipes that come out of something, turn proper corners and go into something.
import * as THREE from 'three';
import { matt, metal, neon } from './build.js';

const UP = new THREE.Vector3(0, 1, 0);
const V = (p) => new THREE.Vector3(...p);
export const WALL_H = 1.12; // how high a roof's wall is

// a flat face, standing: w wide, h high, its foot's middle at (x, y, z), looking along `yaw`
function face(B, mat, w, h, x, y, z, yaw, F) {
  const g = new THREE.PlaneGeometry(w, h);
  g.translate(0, h / 2, 0);
  g.rotateY(yaw);
  g.translate(x, y, z);
  B.put(mat, g, F);
}

// (tone: one colour, or { tone, foot, pale, panel })
export const wallColours = (t = '#e8a692') => (typeof t === 'string' ? { body: matt(t), foot: matt('#b9685a'), cap: matt('#ffe3d3'), panel: matt('#d98f7c') } : { body: matt(t.tone), foot: matt(t.foot), cap: matt(t.pale), panel: matt(t.panel) });

// one straight stretch of wall from (x0, z0) to (x1, z1), y its foot; ends: which have a pier of their own already
export function wallRun(B, F, x0, z0, x1, z1, y, c, { light = null, ends = [true, true], step = 3.1 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  if (L < 0.12) return;
  const yaw = -Math.atan2(z1 - z0, x1 - x0);
  const [ux, uz] = [(x1 - x0) / L, (z1 - z0) / L];
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  B.box(c.body, L, 1, 0.26, x, y, z, F, yaw);
  B.box(c.foot, L, 0.17, 0.4, x, y - 0.02, z, F, yaw);
  B.box(c.cap, L, 0.12, 0.44, x, y + 1, z, F, yaw);
  if (light) for (const e of [-1, 1]) B.box(neon(light), L - 0.1, 0.035, 0.03, x - uz * e * 0.15, y + 0.93, z + ux * e * 0.15, F, yaw);
  // piers, and a sunk panel on both faces between them
  const n = Math.max(1, Math.round(L / step));
  for (let i = 0; i <= n; i++) {
    if ((!i && !ends[0]) || (i === n && !ends[1])) continue;
    pier(B, F, x0 + ux * (L * i) / n, z0 + uz * (L * i) / n, y, yaw, c);
  }
  const w = L / n - 0.74;
  if (w > 0.4) for (let i = 0; i < n; i++) for (const e of [-1, 1]) {
    const u = ((i + 0.5) * L) / n;
    const at = (o) => [x0 + ux * u - uz * e * o, z0 + uz * u + ux * e * o];
    const turn = yaw + (e > 0 ? 0 : Math.PI);
    const [ax, az] = at(0.142);
    face(B, c.cap, w, 0.56, ax, y + 0.28, az, turn, F);
    const [bx, bz] = at(0.156);
    face(B, c.panel, w - 0.12, 0.44, bx, y + 0.34, bz, turn, F);
  }
}
function pier(B, F, x, z, y, yaw, c) {
  B.box(c.body, 0.36, 1.12, 0.38, x, y, z, F, yaw);
  B.box(c.cap, 0.48, 0.1, 0.52, x, y + 1.12, z, F, yaw);
}
// a corner: stouter, with a little pointed cap
export function cornerPier(B, F, x, z, y, c, yaw = 0) {
  B.box(c.body, 0.54, 1.24, 0.54, x, y, z, F, yaw);
  B.box(c.foot, 0.64, 0.17, 0.64, x, y - 0.02, z, F, yaw);
  B.box(c.cap, 0.7, 0.12, 0.7, x, y + 1.24, z, F, yaw);
  const g = new THREE.CylinderGeometry(0.03, 0.4, 0.34, 4, 1).toNonIndexed();
  g.computeVertexNormals();
  g.rotateY(Math.PI / 4 + yaw);
  g.translate(x, y + 1.53, z);
  B.put(c.body, g, F);
  B.bead(metal('#d8a54a'), 0.075, x, y + 1.74, z, F);
}
// either side of a way through: a post with a lamp on it
export function gatePier(B, F, x, z, y, c) {
  B.box(c.body, 0.4, 1.3, 0.4, x, y, z, F);
  B.box(c.foot, 0.5, 0.17, 0.5, x, y - 0.02, z, F);
  B.box(c.cap, 0.52, 0.1, 0.52, x, y + 1.3, z, F);
  B.box(neon('#ffb45e'), 0.24, 0.2, 0.24, x, y + 1.4, z, F);
  B.box(c.cap, 0.34, 0.06, 0.34, x, y + 1.6, z, F);
}
// the wall right round a roof: W by D round (0, Z), its floor at Y; gaps along +z, -z, +x, -x;
// `towers`: which front corners have a turret on them
export function roofWall(B, F, { W, D, Z, Y, gaps, towers = [], tone }) {
  const c = wallColours(tone);
  const [w, d] = [W / 2 + 0.05, D / 2 + 0.05];
  gaps.forEach((list, k) => {
    const along = k < 2;
    const s = k % 2 ? -1 : 1;
    const E = along ? w : d;
    const P = (u) => (along ? [u, Z + s * d] : [s * w, Z + u]);
    let at = -E;
    const l = [];
    for (const [a, b] of [...list].sort((p, q) => p[0] - q[0])) {
      if (a > at) l.push([at, a]);
      at = Math.max(at, b);
      for (const u of [a, b]) if (Math.abs(u) < E - 0.3) gatePier(B, F, ...P(u), Y, c);
    }
    if (E > at) l.push([at, E]);
    for (const [a, b] of l) wallRun(B, F, ...P(a), ...P(b), Y, c, { ends: [false, false] });
    // a clean margin round the floor, inside it
    const M = 0.42;
    along
      ? B.box(c.foot, W - 0.24, 0.045, M, 0, Y, Z + s * (D / 2 - 0.1 - M / 2), F)
      : B.box(c.foot, M, 0.045, D - 0.2 - M * 2, s * (W / 2 - 0.1 - M / 2), Y, Z, F);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (!(sz > 0 && towers.includes(sx))) cornerPier(B, F, sx * w, Z + sz * d, Y, c);
}

// ---------- pipes ----------
export const COPPER = '#c4764a';
export const VERDI = '#5fa592';
// a pipe through these points, with round elbows. `ends`: a plate where it goes into something; `back`: which
// way the wall is, for its brackets, with how far off
export function duct(B, F, pts, r, { mat = metal(COPPER), trim = metal('#e2b36a'), ends = [1, 1], back = null, band = null, sides = 12 } = {}) {
  const P = pts.map(V).filter((p, i, l) => !i || p.distanceTo(l[i - 1]) > 0.02);
  const n = P.length;
  if (n < 2) return;
  const D = P.slice(1).map((p, i) => p.clone().sub(P[i]).normalize());
  // each corner's elbow takes what the runs either side can spare
  const cut = P.map((p, i) => (!i || i === n - 1 || D[i - 1].dot(D[i]) > 0.999 ? 0 : Math.min(Math.max(r * 2.1, 0.16), p.distanceTo(P[i - 1]) * 0.48, p.distanceTo(P[i + 1]) * 0.48)));
  const c = [];
  const plate = (at, dir, R, t, m = trim) => {
    const g = new THREE.CylinderGeometry(R, R, t, sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
    g.translate(at.x, at.y, at.z);
    B.put(m, g, F);
  };
  for (let i = 0; i < n; i++) {
    if (!cut[i]) c.push(P[i]);
    else {
      const a = P[i].clone().addScaledVector(D[i - 1], -cut[i]);
      const b = P[i].clone().addScaledVector(D[i], cut[i]);
      // a true quarter circle: from the middle of the bend
      const mid = a.clone().add(b).sub(P[i]);
      const u = a.clone().sub(mid);
      const w = b.clone().sub(mid);
      const turn = Math.acos(Math.max(-1, Math.min(1, D[i - 1].dot(D[i]))));
      if (Math.abs(turn - Math.PI / 2) < 0.05) for (let k = 0; k <= 4; k++) c.push(mid.clone().addScaledVector(u, Math.cos((k / 4) * turn)).addScaledVector(w, Math.sin((k / 4) * turn)));
      else for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        c.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(P[i], 2 * t * (1 - t)).addScaledVector(b, t * t));
      }
      plate(a, D[i - 1], r * 1.24, r * 0.42);
      plate(b, D[i], r * 1.24, r * 0.42);
    }
    if (i === n - 1) break;
    // couplings and brackets along the long runs
    const L = P[i].distanceTo(P[i + 1]) - cut[i] - cut[i + 1];
    const m = Math.floor(L / 3.4);
    for (let k = 1; k <= m; k++) {
      const at = P[i].clone().addScaledVector(D[i], cut[i] + (L * k) / (m + 1));
      plate(at, D[i], r * 1.2, r * 0.7, band && k === 1 ? neon(band) : trim);
      if (back && Math.abs(V(back.dir).dot(D[i])) < 0.2) {
        const to = at.clone().addScaledVector(V(back.dir), back.gap);
        B.bar(metal('#4b3a55'), at.toArray(), to.toArray(), Math.max(0.035, r * 0.3), F, 6);
        plate(to, V(back.dir), r * 0.9, 0.05, metal('#4b3a55'));
      }
    }
  }
  if (ends[0]) plate(P[0], D[0], r * 1.65, 0.09);
  if (ends[1]) plate(P[n - 1], D[n - 2], r * 1.65, 0.09);
  B.put(mat, tube(c, r, sides), F);
}
function tube(c, r, n) {
  const pos = [];
  const nor = [];
  const idx = [];
  const T = c.map((_, i) => c[Math.min(i + 1, c.length - 1)].clone().sub(c[Math.max(i - 1, 0)]).normalize());
  let N = Math.abs(T[0].y) < 0.9 ? UP.clone() : new THREE.Vector3(1, 0, 0);
  c.forEach((p, i) => {
    const b = new THREE.Vector3().crossVectors(T[i], N).normalize();
    N = new THREE.Vector3().crossVectors(b, T[i]).normalize();
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const q = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
      nor.push(q.x, q.y, q.z);
      pos.push(p.x + q.x * r, p.y + q.y * r, p.z + q.z * r);
    }
  });
  const m = n + 1;
  for (let i = 0; i < c.length - 1; i++) for (let k = 0; k < n; k++) {
    const a = i * m + k;
    idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// ---------- what stands on a roof ----------
// a water tank on its stand, plumbed into the floor
export function tank(B, F, x, y, z, col = '#5fa592') {
  const leg = metal('#4b3a55');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(leg, 0.11, 0.6, 0.11, x + sx * 0.52, y, z + sz * 0.52, F);
  B.box(leg, 1.5, 0.1, 1.5, x, y + 0.55, z, F);
  const m = metal(col);
  B.cyl(m, 0.84, 0.84, 1.3, x, y + 0.65, z, F, 16);
  for (const h of [0.72, 1.24, 1.82]) B.cyl(metal('#4a8b7b'), 0.88, 0.88, 0.09, x, y + h, z, F, 16);
  B.cyl(m, 0.84, 0.3, 0.22, x, y + 1.95, z, F, 16);
  B.cyl(metal('#e2b36a'), 0.2, 0.2, 0.09, x, y + 2.16, z, F, 12);
  duct(B, F, [[x + 0.72, y + 0.92, z], [x + 1.08, y + 0.92, z], [x + 1.08, y, z]], 0.06, { sides: 8 });
}
export function dish(B, F, x, y, z) {
  y -= 0.5; // (low enough to hop)
  const iron = metal('#4b3a55');
  B.cyl(iron, 0.24, 0.24, 0.06, x, y + 0.5, z, F, 12);
  B.cyl(iron, 0.06, 0.06, 1.05, x, y + 0.5, z, F, 8);
  for (const back of [0, 1]) {
    const g = new THREE.SphereGeometry(1, 18, 5, 0, Math.PI * 2, 0, 0.72);
    if (back) for (let i = 0, q = g.index.array; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]];
    if (back) g.scale(1.02, 1.02, 1.02), g.computeVertexNormals();
    g.rotateX(2.2);
    g.translate(x, y + 2.2, z);
    B.put(matt(back ? '#fff1e2' : '#ead6c8'), g, F);
  }
  const tip = [x, y + 2.42, z + 0.52];
  for (const e of [-0.4, 0.4]) B.bar(iron, [x + e, y + 1.75, z - 0.2], tip, 0.022, F, 5);
  B.bead(metal('#e2b36a'), 0.09, ...tip, F);
}
export function mast(B, F, x, y, z, h) {
  const iron = metal('#4b3a55');
  B.cyl(iron, 0.3, 0.3, 0.07, x, y, z, F, 12);
  B.cyl(iron, 0.085, 0.045, h, x, y, z, F, 8);
  for (const [k, w] of [[0.62, 1.1], [0.74, 0.8], [0.86, 0.5]]) B.box(metal('#c9bfc4'), w, 0.045, 0.045, x, y + h * k, z, F);
  for (let i = 0; i < 3; i++) B.bar(iron, [x, y + h * 0.55, z], [x + Math.cos(i * 2.1) * 0.62, y, z + Math.sin(i * 2.1) * 0.62], 0.018, F, 4);
  B.bead(neon('#ff3b4f'), 0.13, x, y + h + 0.05, z, F);
}
