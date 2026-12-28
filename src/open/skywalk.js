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
// the wall of a building at a height: where, how wide and deep
function boxAt(q, y) {
  const t = q.tiers?.find((k) => q.y + k.y > y + 4) || (q.tiers ? null : { w: q.w, d: q.d, z: 0 });
  if (!t) return null;
  return { x: q.x + Math.sin(q.yaw) * t.z, z: q.z + Math.cos(q.yaw) * t.z, c: Math.cos(q.yaw), s: Math.sin(q.yaw), hw: t.w / 2, hd: t.d / 2, yaw: q.yaw };
}
const DECK = 4.2; // how far a terrace stands out from the walls it goes round
// the four sides of a building at a height: which way each faces, and how long it is
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const spotOn = (e, lx, lz) => [e.x + lx * e.c + lz * e.s, e.z - lx * e.s + lz * e.c];
const flat = (a, b) => Math.abs(a - b) < 0.05;
const segGap = (p, q) => {
  let d = 1e9;
  for (let t = 0; t <= 1; t += 0.05) for (let v = 0; v <= 1; v += 0.05) d = Math.min(d, Math.hypot(p.from[0] + (p.to[0] - p.from[0]) * t - q.from[0] - (q.to[0] - q.from[0]) * v, p.from[1] + (p.to[1] - p.from[1]) * t - q.from[1] - (q.to[1] - q.from[1]) * v));
  return d;
};

// streets in the air: one building joined to the next at the same height, with a terrace round each to run along
export function skywalks(C, made, boards = []) {
  const T0 = performance.now();
  C.skywalks = [];
  C.skyHubs = [];
  // one lot over the streets, and another high up between the towers
  streets(C, made, boards, 60, false);
  streets(C, made, boards, 30, true);
  C.skyMs = performance.now() - T0;
  return C.skywalks;
}
function streets(C, made, boards, most, high) {
  const r = rng(high ? 911 : 909);
  const links = C.net?.links || [];
  const tall = made.filter((q) => q.H >= (high ? 31 : 14));
  const hubs = new Map(); // building → { y, box, open: which sides have room, walks }
  const walks = [];
  // is there room for a terrace along side `k` of it?
  const memo = new Map();
  const roomy = (q, y, k) => {
    const key = `${made.indexOf(q)}|${y.toFixed(1)}|${k}`;
    if (memo.has(key)) return memo.get(key);
    const e = boxAt(q, y);
    let ok = !!e;
    if (e) {
      const [nx, nz] = SIDES[k];
      const long = nx ? e.hd : e.hw;
      const out = nx ? e.hw : e.hd;
      for (let u = -long; ok && u <= long; u += Math.min(1.4, long / 2)) for (const o of [1.1, 2.6, DECK]) {
        const [x, z] = spotOn(e, nx ? nx * (out + o) : u, nx ? u : nz * (out + o));
        if (floorAt(x, z, y + 3.6, 0) > y - 2.2 || collide(x, z, 0.8, y - 1.2, 4.8, 0.1).hit) ok = false;
      }
      const [mx, mz] = spotOn(e, nx * (e.hw + 1), nz * (e.hd + 1));
      if (ok && boards.some((o) => Math.hypot(o.x - mx, o.z - mz) < long * 0.8 && Math.abs(o.y - y) < (o.h || 6) / 2 + 3.4)) ok = false;
      if (ok && (C.screens || []).some((o) => Math.hypot(o.x - mx, o.z - mz) < long * 0.8 && Math.abs(o.y - y) < o.h / 2 + 3.4)) ok = false;
      const strip = { from: spotOn(e, nx ? nx * (out + 2) : -long, nx ? -long : nz * (out + 2)), to: spotOn(e, nx ? nx * (out + 2) : long, nx ? long : nz * (out + 2)) };
      if (ok && !airy({ from: strip.from, L: long * 2, ux: (strip.to[0] - strip.from[0]) / (long * 2), uz: (strip.to[1] - strip.from[1]) / (long * 2), y }, links)) ok = false;
    }
    memo.set(key, ok);
    return ok;
  };
  const sidesOf = (q, y) => SIDES.map((_, k) => roomy(q, y, k));
  // can you get from side `a` to side `b` along the ones with room?
  const round = (open, a, b) => [1, 3].some((d) => {
    for (let k = a; ; k = (k + d) % 4) {
      if (!open[k]) return false;
      if (k === b) return true;
    }
  });
  const pairs = [];
  for (let i = 0; i < tall.length; i++) for (let j = i + 1; j < tall.length; j++) if (Math.hypot(tall[i].x - tall[j].x, tall[i].z - tall[j].z) < 92) pairs.push([tall[i], tall[j]]);
  const plan = (a, b, y) => {
    const [A, Q] = [boxAt(a, y), boxAt(b, y)];
    if (!A || !Q || [a, b].some((q) => y < q.y + 8 || y > q.y + q.H - 4.4)) return null;
    // (well above whatever went up before between the same towers)
    if (high && [a, b].some((q) => C.skyHubs.some((h) => h.q === q && Math.abs(h.y - y) < 11))) return null;
    // (a new terrace keeps clear of the walks and terraces there are)
    for (const q of [a, b]) if (!hubs.has(q)) {
      const R = Math.hypot(boxAt(q, y).hw, boxAt(q, y).hd) * 0.85 + DECK + 1.5;
      if (walks.some((w) => Math.abs(w.y - y) < 8 && [0, 0.2, 0.4, 0.6, 0.8, 1].some((t) => Math.hypot(w.from[0] + ux(w) * t - q.x, w.from[1] + uz(w) * t - q.z) < R + W / 2))) return null;
      if ([...hubs.values()].some((h) => Math.abs(h.y - y) < 8 && Math.hypot(h.q.x - q.x, h.q.z - q.z) < R + Math.hypot(h.box.hw, h.box.hd) * 0.85 + DECK)) return null;
    }
    const [oa, ob] = [sidesOf(a, y), sidesOf(b, y)];
    const list = [];
    for (let k = 0; k < 4; k++) if (oa[k]) for (let l = 0; l < 4; l++) if (ob[l]) for (const u of [0, -0.5, 0.5]) for (const v of [0, -0.5, 0.5]) {
      const at = (e, [nx, nz], o) => spotOn(e, nx ? nx * (e.hw + DECK) : o * e.hw, nx ? o * e.hd : nz * (e.hd + DECK));
      const from = at(A, SIDES[k], u);
      const to = at(Q, SIDES[l], v);
      const L = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (L < 5 || L > 56) continue;
      const [ux, uz] = [(to[0] - from[0]) / L, (to[1] - from[1]) / L];
      const face = (e, [nx, nz]) => [nx * e.c + nz * e.s, -nx * e.s + nz * e.c];
      const [na, nb] = [face(A, SIDES[k]), face(Q, SIDES[l])];
      const sq = Math.min(na[0] * ux + na[1] * uz, -(nb[0] * ux + nb[1] * uz));
      if (sq < 0.9) continue;
      list.push({ a, b, y, L, ux, uz, from, to, k, l, sq, ya: A.yaw, yb: Q.yaw, cost: Math.abs(L - 20) * 0.4 + (1 - sq) * 120 });
    }
    return list.sort((p, q) => p.cost - q.cost).slice(0, 8).find((p) => {
      for (const [q, P, k] of [[a, p.from, p.k], [b, p.to, p.l]]) {
        const h = hubs.get(q);
        if (h && (h.ports.some((o) => Math.hypot(o.x - P[0], o.z - P[1]) < W + 1.6) || !h.ports.every((o) => round(h.open, o.k, k)))) return false;
      }
      return walks.every((w) => Math.abs(w.y - y) > 8 || segGap(w, p) > W + 2.4) && clear(p, links) && [...hubs].every(([q, h]) => q === a || q === b || Math.abs(h.y - y) > 8 || Math.min(...[0, 0.25, 0.5, 0.75, 1].map((t) => Math.hypot(p.from[0] + ux(p) * t - q.x, p.from[1] + uz(p) * t - q.z))) > Math.hypot(h.box.hw, h.box.hd) + DECK + 2);
    }) || null;
  };
  const ux = (p) => p.to[0] - p.from[0];
  const uz = (p) => p.to[1] - p.from[1];
  const take = (p) => {
    walks.push(p);
    for (const [q, P, k] of [[p.a, p.from, p.k], [p.b, p.to, p.l]]) {
      if (!hubs.has(q)) hubs.set(q, { q, y: p.y, box: boxAt(q, p.y), open: sidesOf(q, p.y), ports: [] });
      hubs.get(q).ports.push({ x: P[0], z: P[1], k });
    }
  };
  // grow from every town's best pair, a building at a time; then close what loops there are
  const levels = (a, b) => {
    if (high) return [25, 31, 38].map((h) => Math.max(a.y, b.y) + h).filter((y) => y < Math.min(a.y + a.H, b.y + b.H) - 4.4);
    const y0 = Math.max(a.y, b.y);
    const top = Math.min(a.y + a.H, b.y + b.H);
    return [0.6, 0.48, 0.72, 0.36].map((f) => Math.min(y0 + Math.max(8.4, (top - y0) * f), y0 + 26)).filter((y) => y < top - 4.4);
  };
  const dead = new Set();
  const known = new Map(); // (what was worked out before, till something's built near it)
  while (walks.length < most) {
    let best = null;
    for (const pass of [0, 1]) {
      for (const pr of pairs) {
        if (dead.has(pr)) continue;
        const [a, b] = pr;
        const [h, g] = [hubs.get(a), hubs.get(b)];
        if (pass === 0 ? !h && !g : h || g) continue;
        if ((h && g && !flat(h.y, g.y)) || h?.ports.length > 3 || g?.ports.length > 3) {
          dead.add(pr);
          continue;
        }
        let p = known.get(pr) || null;
        // (a new one at whatever height most of the neighbours could join it at)
        if (p);
        else if (h || g) p = plan(a, b, (h || g).y);
        else for (const y of levels(a, b)) {
          const q = plan(a, b, y);
          if (q) q.cost -= 2.5 * tall.filter((o) => o !== a && o !== b && Math.min(Math.hypot(o.x - a.x, o.z - a.z), Math.hypot(o.x - b.x, o.z - b.z)) < 80 && y > o.y + 8 && y < o.y + o.H - 4.4 && sidesOf(o, y).filter(Boolean).length > 1).length;
          if (q && (!p || q.cost < p.cost)) p = q;
        }
        if (!p) dead.add(pr);
        else known.set(pr, p);
        if (!p) continue;
        if (!best || p.cost + (h && g ? -6 : 0) < best.cost) best = { ...p, cost: p.cost + (h && g ? -6 : 0) };
      }
      if (best) break;
    }
    if (!best) break;
    take(best);
    for (const pr of known.keys()) if (pr.some((q) => Math.hypot(q.x - best.a.x, q.z - best.a.z) < 95 || Math.hypot(q.x - best.b.x, q.z - best.b.z) < 95)) known.delete(pr);
  }
  // which are joined up with which
  const net = new Map([...hubs.keys()].map((q) => [q, q]));
  const head = (q) => (net.get(q) === q ? q : head(net.get(q)));
  for (const p of walks) net.set(head(p.a), head(p.b));
  // a lift where there's a place for one in the street: one to every network at least, then more, well apart
  const stood = [];
  const lifts = new Map(walks.map((p) => [p, [null, null]]));
  const served = new Set();
  for (const apart of [0, 34]) for (const p of [...walks].sort((a, b) => b.L - a.L)) {
    if (p.L < 6.6 || (!apart && served.has(head(p.a)))) continue;
    for (const i of [0, 1]) {
      const [P, e] = i ? [p.to, -1] : [p.from, 1];
      if (lifts.get(p)[i] || (lifts.get(p)[1 - i] && p.L < 9) || stood.some((l) => Math.hypot(l.x - P[0], l.z - P[1]) < apart)) continue;
      const l = liftSpot(P, p.ux * e, p.uz * e, p.y);
      if (!l) continue;
      stood.push(l);
      lifts.get(p)[i] = l;
      served.add(head(p.a));
      if (!apart) break;
    }
  }
  // (no way up, no walk)
  const done = [];
  for (const p of walks) if (served.has(head(p.a))) done.push(closedWalk(C, p, lifts.get(p), NEON[done.length % 5], r));
  for (const q of [...hubs.keys()]) if (!served.has(head(q))) hubs.delete(q);
  for (const h of hubs.values()) terrace(C, h);
  C.skyHubs.push(...hubs.values());
  C.skywalks.push(...done);
}
// a terrace round a building: a paved floor on brackets, glass along the edge, open where the walks come in
function terrace(C, h) {
  const { B } = C;
  const { box: e, y, open, ports } = h;
  // (only as far round as somebody can get)
  const use = open.map((ok, k) => ok && ports.some((o) => {
    for (const d of [1, 3]) for (let i = o.k; open[i]; i = (i + d) % 4) {
      if (i === k) return true;
      if ((i + d) % 4 === o.k) break;
    }
    return false;
  }));
  h.sides = use;
  const F = frameAt(e.x, y, e.z, e.yaw);
  const m = mats('#e2b4a6');
  const x1 = e.hw + (use[1] ? DECK : 0);
  const x0 = -e.hw - (use[3] ? DECK : 0);
  const z1 = e.hd + (use[0] ? DECK : 0);
  const z0 = -e.hd - (use[2] ? DECK : 0);
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  B.box(m.body, x1 - x0, 0.42, z1 - z0, cx, -0.52, cz, F);
  B.box(m.foot, x1 - x0 - 1.4, 0.3, z1 - z0 - 1.4, cx, -0.82, cz, F);
  B.box(m.tile[0], x1 - x0 - 0.1, 0.1, z1 - z0 - 0.1, cx, -0.1, cz, F);
  addFloor(...spotOn(e, cx, cz), x1 - x0, z1 - z0, e.yaw, y);
  // a running line down the middle of it
  const mid = DECK / 2 + 0.1;
  for (let k = 0; k < 4; k++) if (use[k]) {
    const [nx, nz] = SIDES[k];
    const [p0, p1] = nx ? [use[2] ? -e.hd - mid : z0 + 0.5, use[0] ? e.hd + mid : z1 - 0.5] : [use[3] ? -e.hw - mid : x0 + 0.5, use[1] ? e.hw + mid : x1 - 0.5];
    for (const o of [-0.95, 0.95]) {
      const lane = (nx ? e.hw : e.hd) + mid + o;
      const [a, b] = [p0 - (use[nx ? 2 : 3] ? o : 0), p1 + (use[nx ? 0 : 1] ? o : 0)];
      if (nx) B.box(m.foot, 0.12, 0.012, b - a, nx * lane, 0, (a + b) / 2, F);
      else B.box(m.foot, b - a, 0.012, 0.12, (a + b) / 2, 0, nz * lane, F);
    }
  }
  // the rail, side by side
  const edge = [
    [x0, z1, x1, z1, 0], [x1, z1, x1, z0, 1], [x1, z0, x0, z0, 2], [x0, z0, x0, z1, 3],
  ];
  for (const [ax, az, bx, bz, k] of edge) {
    const L = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / L, (bz - az) / L];
    const gaps = ports.filter((o) => o.k === k).map((o) => {
      const [qx, qz] = [o.x - e.x, o.z - e.z];
      const lx = qx * e.c - qz * e.s;
      const lz = qx * e.s + qz * e.c;
      return (lx - ax) * dx + (lz - az) * dz;
    }).sort((p, q) => p - q);
    let at = 0;
    const bars = [];
    for (const g of [...gaps.map((q) => [q - W / 2 - 0.12, q + W / 2 + 0.12]), [L, L]]) {
      if (g[0] - at > 0.3) bars.push([at, g[0]]);
      at = g[1];
    }
    for (const [p, q] of bars) {
      const l = q - p;
      const [mx, mz] = [ax + (dx * (p + q)) / 2, az + (dz * (p + q)) / 2];
      const G = frameAt(...[...spotOn(e, mx, mz)].flatMap((v, i) => (i ? [y, v] : [v])), e.yaw + Math.atan2(dx, dz));
      B.box(m.cap, 0.3, 0.16, l, 0, 0, 0, G);
      B.box(m.pane, 0.05, 0.9, l, 0, 0.16, 0, G);
      B.box(m.cap, 0.24, 0.1, l + 0.1, 0, 1.06, 0, G);
      const n = Math.max(1, Math.round(l / 2.6));
      for (let i = 0; i <= n; i++) B.box(m.body, 0.24, 1.06, 0.24, 0, 0, -l / 2 + 0.12 + ((l - 0.24) * i) / n, G);
      const w = spotOn(e, mx, mz);
      addWall(w[0], w[1], 0.26, l, e.yaw + Math.atan2(dx, dz), y - 0.4, y + 1.16);
    }
  }
  // brackets under it, down to the wall
  for (let k = 0; k < 4; k++) if (use[k]) {
    const [nx, nz] = SIDES[k];
    const long = nx ? e.hd : e.hw;
    const n = Math.max(2, Math.round((long * 2) / 4.5));
    for (let i = 0; i <= n; i++) {
      const u = -long + 0.5 + ((long * 2 - 1) * i) / n;
      const p = (o, h2) => (nx ? [nx * (e.hw + o), h2, u] : [u, h2, nz * (e.hd + o)]);
      B.bar(m.brass, p(-0.3, -3.6), p(DECK - 0.9, -0.7), 0.1, F);
    }
  }
}
function airy({ from, y, L, ux, uz }, links = []) {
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
  return true;
}
function clear({ from, y, L, ux, uz }, links = []) {
  if (!airy({ from, y, L, ux, uz }, links)) return false;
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
  // a stone arch where it opens onto the terrace
  for (const e of [-1, 1]) {
    for (const q of [-1, 1]) strip(m.body, q * (w + 0.05) - 0.24, q * (w + 0.05) + 0.24, -0.42, TOP + 0.3, e * h - 0.24, e * h + 0.24);
    strip(m.cap, -w - 0.4, w + 0.4, TOP + 0.3, TOP + 0.62, e * h - 0.32, e * h + 0.32);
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
  // (nothing stands in it: it's for walking and running)
  return { x, z, y, L, yaw, from: p.from, to: p.to, lifts: ends.filter(Boolean), color, h };
}
