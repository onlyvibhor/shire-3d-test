// Skywalks: the stone-and-glass ways between buildings. The open ones join roofs (an arched deck, paved, with
// glass between its posts, and overhead a glass vault, cloth or a garden); the closed ones hang between two
// taller buildings with a glass lift up to them from the street.
import * as THREE from 'three';
import { matt, metal, neon, glass, frameAt } from './build.js';
import { ground, roadGap, rng } from './plan.js';
import { addFloor, addPost, addWall, floorAt, collide } from './phys.js';
import { Site } from './site.js';
import { liftOf } from './circuits.js';

const NEON = ['#ffb45e', '#8fd0cc', '#ffd08a', '#ff9a78', '#ffe0b0'];
const CLOTH = ['#ff7eb0', '#ffd34d', '#4fc4c0', '#ff8a4c', '#c98bff'];
const BRASS = '#d8a54a';
const mats = (tone) => ({ body: matt(tone), foot: matt('#b9685a'), cap: matt('#ffe3d3'), tile: [matt('#ffe6d6'), matt('#eeb19c')], brass: metal(BRASS), iron: metal('#4b3a55'), pane: glass('#cfeeff') });

// pieces that follow a line `Y(z)` up and down while their uprights stay upright
function follow(B, F, Y) {
  // a bar of stone from z0 to z1, x0 to x1 across, from `lo` to `hi` over the line (lo may be a curve of z)
  const strip = (mat, x0, x1, lo, hi, z0, z1, seg = 1) => {
    const g = new THREE.BoxGeometry(x1 - x0, 1, z1 - z0, 1, 1, seg);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i) + (z0 + z1) / 2;
      const o = p.getY(i) < 0 ? (typeof lo === 'function' ? lo(z) : lo) : hi;
      p.setXYZ(i, p.getX(i) + (x0 + x1) / 2, Y(z) + o, z);
    }
    g.computeVertexNormals();
    B.put(mat, g, F);
  };
  // a hoop over the way, springing from `up` on either side
  const hoop = (mat, R, r, z, up, ky = 1, seg = 14) => {
    const g = new THREE.TorusGeometry(R, r, 5, seg, Math.PI);
    g.scale(1, ky, 1);
    g.translate(0, Y(z) + up, z);
    B.put(mat, g, F);
  };
  // the curved glass between hoops
  const vault = (mat, R, z0, z1, up, ky = 1) => {
    const g = new THREE.CylinderGeometry(R, R, z1 - z0, 14, 1, true, -Math.PI / 2, Math.PI);
    g.rotateX(-Math.PI / 2);
    g.scale(1, ky, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i) + (z0 + z1) / 2;
      p.setXYZ(i, p.getX(i), Math.abs(p.getY(i)) + Y(z) + up, z);
    }
    g.computeVertexNormals();
    B.put(mat, g, F);
  };
  return { strip, hoop, vault };
}

// from roof to roof: L long, W wide, its floor on the line y(z); `lap`: how far it goes in over each roof
export function openWalk(B, F, { L, W, y, dh, lap, color, tone = '#e8a692', r, bare = false }) {
  const m = mats(tone);
  const { strip, hoop, vault } = follow(B, F, y);
  const h = L / 2;
  const E = h + lap;
  const w = W / 2;
  const flat = Math.abs(dh) < 0.75;
  // the arch it stands on: deep where it leaves the walls, thin in the middle
  const deep = bare ? 0 : Math.min(1.25, L * 0.15);
  strip(m.body, -w + 0.1, w - 0.1, (z) => -0.3 - deep * Math.min(1, Math.abs(z) / h) ** 2.4, -0.05, -h - 0.12, h + 0.12, bare ? 1 : 10);
  for (const e of [-1, 1]) {
    const [a, b] = e < 0 ? [-w - 0.1, -w + 0.14] : [w - 0.14, w + 0.1];
    strip(m.cap, a, b, -0.24, 0.06, -h, h);
    strip(neon(color), e < 0 ? a - 0.03 : b, e < 0 ? a : b + 0.03, -0.16, -0.08, -h, h);
    strip(m.foot, e < 0 ? a + 0.04 : b - 0.08, e < 0 ? a + 0.08 : b - 0.04, -0.36, -0.24, -h, h);
  }
  // underfoot: paving in two stones, or a flight of steps
  if (flat) {
    const n = Math.max(2, Math.round((E * 2) / 1.05));
    for (let i = 0; i < n; i++) {
      const z0 = -E + (E * 2 * i) / n;
      for (const s of [0, 1]) strip(m.tile[(i + s) % 2], s ? 0 : -w + 0.14, s ? w - 0.14 : 0, -0.14, 0, z0, z0 + (E * 2) / n);
    }
  } else {
    const n = Math.ceil(Math.abs(dh) / 0.17);
    const up = dh > 0 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const z = -h + (i * L) / n;
      const top = y(-h) + (dh * (i + up)) / n;
      B.box(m.tile[i % 2], W - 0.28, 0.24, L / n + 0.02, 0, top - 0.24, z + L / n / 2, F);
      B.box(m.cap, W - 0.28, 0.05, 0.07, 0, top - 0.045, z + (up ? 0.03 : L / n - 0.03), F);
    }
    for (const e of [-1, 1]) B.box(m.tile[0], W - 0.28, 0.14, lap, 0, y(e * h) - 0.14, e * (h + lap / 2), F);
  }
  // posts with caps, panes between them and a stone rail along the top
  const n = Math.max(1, Math.round(L / 2.3));
  const at = (i) => -h + 0.1 + ((L - 0.2) * i) / n;
  for (const e of [-1, 1]) {
    const x = e * (w - 0.02);
    for (let i = 0; i <= n; i++) {
      strip(m.body, x - 0.1, x + 0.1, 0.02, 1.0, at(i) - 0.1, at(i) + 0.1);
      strip(m.cap, x - 0.14, x + 0.14, 1.09, 1.16, at(i) - 0.14, at(i) + 0.14);
      if (i < n) strip(m.pane, x - 0.015, x + 0.015, 0.14, 0.94, at(i) + 0.13, at(i + 1) - 0.13);
    }
    strip(m.cap, x - 0.11, x + 0.11, 0.98, 1.09, -h, h);
    strip(m.body, x - 0.07, x + 0.07, 0.04, 0.14, -h, h);
  }
  if (bare || L < 4.5) return 'open';
  const kind = ['vault', 'cloth', 'garden'][Math.floor(r() * 3)];
  if (kind === 'vault') {
    // slim columns up from the posts, hoops, and glass over the top
    const R = w - 0.02;
    for (let i = 0; i <= n; i++) {
      for (const e of [-1, 1]) strip(m.brass, e * R - 0.045, e * R + 0.045, 1.16, 2.35, at(i) - 0.045, at(i) + 0.045);
      hoop(m.brass, R, 0.055, at(i), 2.35, 0.9);
      if (i < n) vault(m.pane, R, at(i) + 0.04, at(i + 1) - 0.04, 2.35, 0.9);
    }
    for (const e of [-1, 1]) strip(m.brass, e * R - 0.05, e * R + 0.05, 2.3, 2.38, at(0), at(n));
    strip(neon(color), -0.05, 0.05, 2.33 + R * 0.9, 2.4 + R * 0.9, at(0), at(n));
  } else if (kind === 'cloth') {
    // a frame, and cloth hung from beam to beam
    const k = Math.floor(r() * CLOTH.length);
    const T = 3.0;
    for (let i = 0; i <= n; i++) {
      for (const e of [-1, 1]) strip(m.brass, e * (w - 0.02) - 0.045, e * (w - 0.02) + 0.045, 1.16, T, at(i) - 0.045, at(i) + 0.045);
      strip(m.brass, -w - 0.12, w + 0.12, T, T + 0.09, at(i) - 0.05, at(i) + 0.05);
      if (i === n) break;
      const g = new THREE.PlaneGeometry(W + 0.1, at(i + 1) - at(i), 1, 6);
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      const mid = (at(i) + at(i + 1)) / 2;
      const half = (at(i + 1) - at(i)) / 2;
      for (let q = 0; q < p.count; q++) {
        const z = p.getZ(q);
        p.setY(q, y(z + mid) + T + 0.07 - 0.42 * (1 - (z / half) ** 2));
        p.setZ(q, z + mid);
      }
      g.computeVertexNormals();
      B.put(matt(CLOTH[(k + i) % CLOTH.length]), g, F);
      // (and its underside)
      const u = g.clone();
      for (let q = 0, a = u.index.array; q < a.length; q += 3) [a[q], a[q + 1]] = [a[q + 1], a[q]];
      u.translate(0, -0.015, 0);
      u.computeVertexNormals();
      B.put(matt(CLOTH[(k + i) % CLOTH.length]), u, F);
    }
  } else {
    // flowers outside the glass, and a string of lamps
    for (const e of [-1, 1]) for (let i = 0; i < n; i++) {
      const [z0, z1] = [at(i) + 0.18, at(i + 1) - 0.18];
      const x = e * (w + 0.27);
      strip(m.foot, x - 0.15, x + 0.15, 0.0, 0.3, z0, z1);
      strip(m.cap, x - 0.18, x + 0.18, 0.28, 0.34, z0 - 0.03, z1 + 0.03);
      for (let z = z0 + 0.15, j = 0; z < z1 - 0.05; z += 0.36, j++) {
        const g = new THREE.IcosahedronGeometry(0.2 + r() * 0.07, 0);
        g.translate(x, y(z) + 0.44, z);
        B.put(matt(j % 3 === 2 ? '#e0357c' : j % 2 ? '#4f9a3f' : '#3f8536'), g, F);
      }
    }
    for (let i = 0; i <= n; i += Math.max(1, n)) for (const e of [-1, 1]) strip(m.brass, e * (w - 0.02) - 0.045, e * (w - 0.02) + 0.045, 1.16, 3.1, at(i) - 0.045, at(i) + 0.045);
    for (const e of [-1, 1]) {
      const x = e * (w - 0.02);
      const q = Math.max(4, n * 2);
      const P = (i) => { const t = i / q; const z = at(0) + (at(n) - at(0)) * t; return [x, y(z) + 3.05 - Math.min(0.7, L * 0.06) * 4 * t * (1 - t), z]; };
      for (let i = 0; i < q; i++) {
        B.bar(m.iron, P(i), P(i + 1), 0.016, F, 4);
        const [a, b, c] = P(i + 0.5);
        B.bead(neon(i % 2 ? color : '#ffd27a'), 0.07, a, b - 0.08, c, F);
      }
    }
  }
  return kind;
}

// ---------- closed ones, between two buildings ----------
const W = 4.6; // across, inside
const LINES = [
  ['Tourist', 'camera', ['The whole street fits in one frame from here.', 'Nobody looks up. Their loss.']],
  ['On a call', 'phone', ['I’m on the skywalk. No, the glass one.', 'Say it again, a scooter just went under me.']],
  ['Coffee break', 'coffee', ['I take the long way to every meeting now.', 'Best corridor in the city.']],
];
// the wall of a building at a height: where, how wide and deep
function boxAt(q, y) {
  const t = q.tiers?.find((k) => q.y + k.y > y + 4) || (q.tiers ? null : { w: q.w, d: q.d, z: 0 });
  if (!t) return null;
  return { x: q.x + Math.sin(q.yaw) * t.z, z: q.z + Math.cos(q.yaw) * t.z, c: Math.cos(q.yaw), s: Math.sin(q.yaw), hw: t.w / 2, hd: t.d / 2, yaw: q.yaw };
}
// from a point inside it, heading (ux, uz): how far to its wall, and how squarely it's met
function leave(b, x, z, ux, uz) {
  const lx = (x - b.x) * b.c - (z - b.z) * b.s;
  const lz = (x - b.x) * b.s + (z - b.z) * b.c;
  const dx = ux * b.c - uz * b.s;
  const dz = ux * b.s + uz * b.c;
  const tx = (Math.sign(dx) * b.hw - lx) / (dx || 1e-9);
  const tz = (Math.sign(dz) * b.hd - lz) / (dz || 1e-9);
  return tx < tz ? { t: tx, square: Math.abs(dx), room: b.hd - Math.abs(lz + dz * tx), front: false } : { t: tz, square: Math.abs(dz), room: b.hw - Math.abs(lx + dx * tz), front: dz > 0 };
}

export function skywalks(C, made, boards = [], most = 28) {
  const r = rng(909);
  const plans = [];
  for (let i = 0; i < made.length; i++) for (let j = i + 1; j < made.length; j++) {
    const a = made[i];
    const b = made[j];
    const D = Math.hypot(a.x - b.x, a.z - b.z);
    if (D > 90 || Math.min(a.H, b.H) < 14) continue;
    const y0 = Math.max(a.y, b.y);
    const top = Math.min(a.y + a.H, b.y + b.H);
    let best = null;
    for (const f of [0.72, 0.6, 0.48]) {
      const y = Math.min(y0 + (top - y0) * f, y0 + 34);
      if (y < y0 + 8.4 || y > top - 4.4) continue;
      const A = boxAt(a, y);
      const Q = boxAt(b, y);
      if (!A || !Q) continue;
      for (const u of [0, -0.45, 0.45]) for (const v of [0, -0.45, 0.45]) for (const k of [0, 1]) for (const l of [0, 1]) {
        const p = (e, o, side) => (side ? [e.x - e.s * e.hd * o * -1, e.z + e.c * e.hd * o] : [e.x + e.c * e.hw * o, e.z - e.s * e.hw * o]);
        const [ax, az] = p(A, u, k);
        const [bx, bz] = p(Q, v, l);
        const L0 = Math.hypot(bx - ax, bz - az);
        const [ux, uz] = [(bx - ax) / L0, (bz - az) / L0];
        const m = leave(A, ax, az, ux, uz);
        const n = leave(Q, bx, bz, -ux, -uz);
        const L = L0 - m.t - n.t;
        const sq = Math.min(m.square, n.square);
        if (L < 8 || L > 58 || sq < 0.9 || m.room < 3.2 || n.room < 3.2) continue;
        const cost = Math.abs(L - 24) * 0.5 + (1 - sq) * 160 + (m.front || n.front ? 5 : 0);
        if (best && best.cost <= cost) continue;
        const from = [ax + ux * m.t, az + uz * m.t];
        const to = [bx - ux * n.t, bz - uz * n.t];
        if ([[from, A], [to, Q]].some(([q]) => boards.some((o) => Math.hypot(o.x - q[0], o.z - q[1]) < (o.w || 6) / 2 + 2.4 && Math.abs(o.y - y) < (o.h || 6) / 2 + 4))) continue;
        best = { a, b, y, L, ux, uz, from, to, cost, ya: A.yaw, yb: Q.yaw };
      }
    }
    if (best) plans.push(best);
  }
  plans.sort((p, q) => p.cost - q.cost);
  const uses = new Map();
  const done = [];
  for (const p of plans) {
    if (done.length >= most) break;
    if ((uses.get(p.a) || 0) + (uses.get(p.b) || 0) > 2 || done.some((q) => Math.hypot(q.x - (p.from[0] + p.to[0]) / 2, q.z - (p.from[1] + p.to[1]) / 2) < 27)) continue;
    if (!clear(p, C.net?.links)) continue;
    const lifts = [liftSpot(p.from, p.ux, p.uz, p.y), liftSpot(p.to, -p.ux, -p.uz, p.y)];
    if (!lifts[0] && !lifts[1]) continue;
    for (const q of [p.a, p.b]) uses.set(q, (uses.get(q) || 0) + 1);
    done.push(closedWalk(C, p, lifts, NEON[done.length % 5], r));
  }
  return (C.skywalks = done);
}
function clear({ from, y, L, ux, uz }, links = []) {
  // (nor through the way of anyone in the air between two roofs)
  for (const l of links) if (l.kind !== 'bridge' && l.kind !== 'jump') {
    const [ex, ez] = [l.q.x - l.p.x, l.q.z - l.p.z];
    for (let t = 0; t <= 1; t += 0.04) {
      const [x, z] = [l.p.x + ex * t - from[0], l.p.z + ez * t - from[1]];
      const a = x * ux + z * uz;
      if (a < -2 || a > L + 2 || Math.abs(x * uz - z * ux) > 4.4) continue;
      const h = l.a.y + (l.b.y - l.a.y) * t + (l.kind === 'launch' ? liftOf('launch', l.L, l.b.y - l.a.y) * 4 * t * (1 - t) : 0);
      if (h > y - 5 && h < y + 7) return false;
    }
  }
  for (let t = 1.1; t <= L - 1.1; t += 0.8) {
    const [x, z] = [from[0] + ux * t, from[1] + uz * t];
    if (floorAt(x, z, y + 4.6, 0) > y - 2.4) return false;
    if (collide(x, z, Math.min(2.8, Math.min(t, L - t) * 0.85), y - 1.6, 6, 0.1).hit) return false;
  }
  return true;
}
// somewhere under the end of it for a lift to stand
function liftSpot([wx, wz], ux, uz, y) {
  const [x, z] = [wx + ux * 1.75, wz + uz * 1.75];
  const g = ground(x, z);
  const f = floorAt(x, z, g + 0.7, 0);
  if (floorAt(x, z, y - 1, 0) > f + 0.05 || roadGap(x, z, 8) < 2.4) return null;
  if (collide(x, z, 1.3, f, y - f - 1, 0.35).hit) return null;
  // (room to walk up to it)
  const [px, pz] = [x + ux * 2.1, z + uz * 2.1];
  if (collide(px, pz, 0.6, floorAt(px, pz, f + 0.6, 0), 1.8, 0.5).hit) return null;
  return { x, z, y: f };
}

// the lit plate that carries you
function car(C, at) {
  if (!C.liftPlate) {
    const g = new THREE.CylinderGeometry(1.02, 1.02, 0.1, 24);
    C.liftPlate = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffd9a0' }));
    C.scene.add(C.liftPlate);
  }
  C.liftPlate.visible = !!at;
  if (at) C.liftPlate.position.set(at.x, at.y - 0.07, at.z);
}

function closedWalk(C, p, lifts, color, r) {
  const { B } = C;
  const { L, y } = p;
  const x = (p.from[0] + p.to[0]) / 2;
  const z = (p.from[1] + p.to[1]) / 2;
  const yaw = Math.atan2(p.ux, p.uz);
  const s = new Site(C, x, z, yaw, y);
  const F = frameAt(x, y, z, yaw);
  const m = mats('#e2b4a6');
  const { strip, hoop, vault } = follow(B, F, () => 0);
  const h = L / 2;
  const w = W / 2;
  const TOP = 2.75;
  // where the floor is stone; over a lift it's glass
  const [z0, z1] = [lifts[0] ? -h + 3.1 : -h, lifts[1] ? h - 3.1 : h];
  const deep = Math.min(1.5, (z1 - z0) * 0.07);
  strip(m.body, -w - 0.05, w + 0.05, (q) => -0.42 - deep * Math.abs((q - (z0 + z1) / 2) / ((z1 - z0) / 2)) ** 2.4, -0.05, z0, z1, 14);
  const n = Math.max(2, Math.round((z1 - z0) / 1.5));
  for (let i = 0; i < n; i++) for (const e of [0, 1]) strip(m.tile[(i + e) % 2], e ? 0 : -w + 0.1, e ? w - 0.1 : 0, -0.1, 0, z0 + ((z1 - z0) * i) / n, z0 + ((z1 - z0) * (i + 1)) / n);
  // along both sides: a kerb, the glass, a stone beam, and light
  const bays = Math.max(3, Math.round(L / 2.7));
  const at = (i) => -h + 0.16 + ((L - 0.32) * i) / bays;
  for (const e of [-1, 1]) {
    const X = e * (w + 0.05);
    strip(m.cap, X - 0.17, X + 0.17, -0.42, 0.26, -h, h);
    strip(m.cap, X - 0.18, X + 0.18, TOP, TOP + 0.26, -h, h);
    strip(neon(color), X + e * 0.175 - 0.02, X + e * 0.175 + 0.02, -0.2, -0.08, -h, h);
    strip(neon('#ffd9a0'), X - e * 0.185 - 0.02, X - e * 0.185 + 0.02, TOP + 0.05, TOP + 0.12, -h, h);
    for (let i = 0; i <= bays; i++) {
      strip(m.body, X - 0.13, X + 0.13, 0.26, TOP, at(i) - 0.13, at(i) + 0.13);
      strip(m.cap, X - 0.19, X + 0.19, TOP - 0.3, TOP - 0.18, at(i) - 0.19, at(i) + 0.19);
      if (i < bays) {
        strip(m.pane, X - 0.02, X + 0.02, 0.26, TOP, at(i) + 0.13, at(i + 1) - 0.13);
        strip(m.brass, X - 0.05, X + 0.05, 1.04, 1.12, at(i) + 0.13, at(i + 1) - 0.13);
      }
    }
    s.block(0.2, L, e * (w + 0.02), -0.4, TOP, 0).clear = true;
  }
  for (let i = 0; i <= bays; i++) {
    hoop(m.brass, w + 0.02, 0.075, at(i), TOP + 0.24, 0.62, 16);
    if (i < bays) vault(m.pane, w + 0.02, at(i) + 0.05, at(i + 1) - 0.05, TOP + 0.24, 0.62);
  }
  strip(neon(color), -0.06, 0.06, TOP + 0.3 + (w + 0.02) * 0.62, TOP + 0.4 + (w + 0.02) * 0.62, -h, h);
  addFloor(x, z, W, L + 0.4, yaw, y);
  // a stone porch where it meets each building, with a lit door in it
  for (const e of [-1, 1]) {
    const by = e < 0 ? p.ya : p.yb;
    const [px, pz] = e < 0 ? p.from : p.to;
    // (square to the wall it's on)
    let turn = by - yaw;
    turn -= Math.round(turn / (Math.PI / 2)) * (Math.PI / 2);
    const G = frameAt(px, y, pz, yaw + turn);
    const O = e; // into the building
    const T = 1.9;
    for (const q of [-1, 1]) B.box(m.body, 0.62, 3.95, T, q * (w + 0.47), -0.7, O * (T / 2 - 0.42), G);
    B.box(m.body, W + 1.56, 0.62, T, 0, 3.05 + 0.2, O * (T / 2 - 0.42), G);
    B.box(m.cap, W + 1.86, 0.18, T + 0.2, 0, 3.87, O * (T / 2 - 0.42), G);
    B.box(m.body, W + 0.32, 0.5, T, 0, -0.72, O * (T / 2 - 0.42), G);
    B.box(m.cap, W + 1.86, 0.16, T + 0.2, 0, -0.86, O * (T / 2 - 0.42), G);
    B.box(matt('#2b1838'), W + 0.4, 3.3, 0.12, 0, 0, O * -0.02, G);
    for (const q of [-1, 1]) B.box(neon('#a8683a'), 0.92, 2.2, 0.05, q * 0.52, 0.04, O * -0.1, G), B.box(m.brass, 0.05, 1.1, 0.07, q * 0.12, 0.6, O * -0.15, G);
    B.box(m.brass, 2.24, 0.1, 0.1, 0, 2.28, O * -0.1, G);
    for (const q of [-1, 1]) B.box(m.brass, 0.1, 2.34, 0.1, q * 1.07, 0, O * -0.1, G);
    B.box(neon(color), 2.0, 0.09, 0.05, 0, 2.62, O * -0.1, G);
  }
  const ends = lifts.map((l, i) => l && lift(C, l, i ? 1 : -1));
  function lift(C, l, e) {
    const H = y - l.y;
    const G = frameAt(l.x, l.y, l.z, yaw);
    // the shaft: a glass tube in brass, from a round plinth to the floor above
    B.cyl(m.cap, 1.5, 1.42, 0.12, 0, 0, 0, G, 24);
    B.cyl(m.pane, 1.12, 1.12, H - 0.35, 0, 0.12, 0, G, 20, true);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      B.box(m.brass, 0.09, H - 0.25, 0.09, Math.sin(a) * 1.14, 0.12, Math.cos(a) * 1.14, G);
    }
    const ring = (mat, R, t, yy) => {
      const g = new THREE.TorusGeometry(R, t, 6, 28);
      g.rotateX(Math.PI / 2);
      g.translate(0, yy, 0);
      B.put(mat, g, G);
    };
    const k = Math.max(2, Math.round(H / 3.4));
    for (let i = 1; i <= k; i++) ring(i % 2 ? m.brass : neon(color), 1.17, 0.055, 0.12 + ((H - 0.45) * i) / k);
    // the way in, away from the wall
    const o = -e;
    B.box(m.body, 0.24, 2.5, 0.3, -0.78, 0.1, o * 1.12, G), B.box(m.body, 0.24, 2.5, 0.3, 0.78, 0.1, o * 1.12, G);
    B.box(m.cap, 2, 0.3, 0.44, 0, 2.6, o * 1.12, G);
    B.box(neon('#ffcf8a'), 1.28, 0.08, 0.06, 0, 2.5, o * 1.24, G);
    for (const t of [0, 1]) for (const q of [-1, 1]) B.bar(neon(color), [q * 0.2, 2.68 + t * 0.12, o * 1.36], [0, 2.8 + t * 0.12, o * 1.36], 0.025, G, 4);
    // up there: a glass floor over it, in a brass ring
    const mid = e * (h - 1.75);
    strip(m.pane, -w + 0.05, w - 0.05, -0.08, 0, e < 0 ? -h : h - 3.1, e < 0 ? -h + 3.1 : h);
    for (const q of [e * h - e * 0.1, e * (h - 3.02)]) strip(m.brass, -w, w, -0.3, 0.005, q - 0.08, q + 0.08);
    for (const R of [1.17, 0.7]) {
      const g = new THREE.TorusGeometry(R, 0.05, 5, 32);
      g.rotateX(Math.PI / 2);
      g.scale(1, 0.4, 1);
      g.translate(0, 0.01, mid);
      B.put(R > 1 ? m.brass : neon(color), g, F);
    }
    addPost(l.x, l.z, 1.14, l.y, y - 0.4).clear = true;
    const [ox0, oz0] = [l.x - Math.sin(yaw) * e * 2.6, l.z - Math.cos(yaw) * e * 2.6];
    const ride = (up) => {
      let from = null;
      C.sfx('whoosh');
      const [a, b] = up ? [l.y + 0.14, y] : [y, l.y + 0.14];
      const D = 1.3 + H / 7;
      const [ox, oz] = [l.x - Math.sin(yaw) * e * 2.3, l.z - Math.cos(yaw) * e * 2.3];
      C.play({ dur: D, pose: 'idle', path: (u, out) => {
        from ||= out.clone();
        const t = u * D;
        const k1 = Math.min(1, t / 0.45);
        const k2 = Math.max(0, Math.min(1, (t - 0.45) / (D - 0.9)));
        const k3 = up ? 0 : Math.max(0, (t - D + 0.45) / 0.45);
        const v = k2 * k2 * (3 - 2 * k2);
        out.set(from.x + (l.x - from.x) * k1 + (ox - l.x) * k3, k2 ? a + (b - a) * v : from.y + (a - from.y) * k1, from.z + (l.z - from.z) * k1 + (oz - l.z) * k3);
        car(C, k2 > 0 && k2 < 1 ? out : null);
      }, end: () => car(C, null) });
    };
    C.claims.push({ x: l.x, z: l.z, r: 2 }, { x: ox0, z: oz0, r: 1.6 });
    C.act({ kind: 'call', verb: 'Take the lift up', label: 'to the skywalk', r: 2.7, x: l.x, y: l.y, z: l.z, fn: () => ride(true) });
    C.act({ kind: 'call', verb: 'Take the lift down', label: 'to the street', r: 1.6, x: l.x, y, z: l.z, fn: () => ride(false) });
    return l;
  }
  // somewhere to sit, something green, and someone looking out
  const free = (z1 - z0) / 2 - 1;
  if (free > 1.6) {
    const q = (z0 + z1) / 2;
    s.box(m.foot, 0.42, 0.44, 1.7, -w + 0.42, 0, q + 1.2, { top: true });
    B.box(m.cap, 0.5, 0.07, 1.8, -w + 0.42, 0.44, q + 1.2, F);
    for (const t of [-0.3, 2.7]) {
      s.box(m.foot, 0.46, 0.4, 0.46, -w + 0.42, 0, q + t);
      for (let i = 0; i < 3; i++) {
        const g = new THREE.IcosahedronGeometry(0.26, 0);
        g.translate(-w + 0.42 + (i - 1) * 0.12, 0.6 + (i % 2) * 0.2, q + t + (i - 1) * 0.1);
        B.put(matt(i % 2 ? '#e0357c' : '#4f9a3f'), g, F);
      }
    }
    const [role, act, lines] = LINES[Math.floor(r() * LINES.length)];
    s.npc(w - 0.62, 0, q - 1.4, Math.PI / 2, act, { role, lines, roof: true });
  }
  return { x, z, y, L, yaw, lifts: ends.filter(Boolean), color, h };
}
