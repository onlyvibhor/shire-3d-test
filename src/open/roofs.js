// The city above the city: roofs joined by bridges, rope walks, beams, springboards to leap from and ropes
// to slide down, with a paved way across each roof, things to vault and bounce on, and stairs and ladders up
// from the street. Planned from what's really there: every way is only built where a body can get through.
import * as THREE from 'three';
import { ground, roadGap, rng } from './plan.js';
import { addFloor, addWall, addPost, addBlock, addTop, floorAt, collide } from './phys.js';
import { Site } from './site.js';
import { matt, metal, stone, neon, text, sign } from './build.js';
import { createRopeway } from './ropeway.js';
import { roofLife } from './rooflife.js';
import { openWalk } from './skywalk.js';
import { planCircuits, courseOf, offLane, liftOf, ROUTES } from './circuits.js';

const NEON = ['#ffb45e', '#8fd0cc', '#ffd08a', '#ff9a78', '#ffe0b0'];
const CLOTH = ['#ff7eb0', '#ffd34d', '#4fc4c0', '#ff8a4c', '#c98bff', '#ffffff'];
const CELL = 0.5;
const WIDE = 2.1; // a rope walk, or a bridge where there's no room for more
const WIDER = [4.4, 3.6, 2.9]; // … and where there is, the widest that fits
const N = [[0, 1], [0, -1], [1, 0], [-1, 0]]; // the four sides of a roof: +z, -z, +x, -x
const YAW = [0, Math.PI, Math.PI / 2, -Math.PI / 2];

// a roof: its middle, size and height; `rim(gaps)` puts up the railing once the gaps in it are known
export function roofNode({ x, z, yaw, w, d, y, key, rim, sides = [0, 1, 2, 3], house = null }) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    x, z, yaw, w, d, y, key, rim, sides, house, c, s, gaps: [[], [], [], []], links: [], ports: [],
    at: (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz],
    to: (px, pz) => [(px - x) * c - (pz - z) * s, (px - x) * s + (pz - z) * c],
  };
}

// (bridges are planned round whole shapes; what's really there, to climb on or walk under, follows)
const later = [];
export const onceJoined = (fn) => later.push(fn);
// what stands on a house's roof, told to the physics
export function solidStuff(b, x, y, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz];
  const Y = y + b.top;
  for (const q of b.stuff) {
    const [px, pz] = at(q.x, q.z);
    if (q.lawn) addFloor(px, pz, q.w, q.d, yaw, Y + q.lawn);
    else if (q.hall) {
      addFloor(px, pz, 6.4 * q.k, 4.4 * q.k, yaw, Y + 0.35 * q.k);
      for (const [cx, cz] of [...[-3, -1.8, -0.6, 0.6, 1.8, 3].flatMap((u) => [[u, 2], [u, -2]]), [3, 0.7], [3, -0.7], [-3, 0.7], [-3, -0.7]]) addPost(...at(q.x + cx * q.k, q.z + cz * q.k), 0.13 * q.k, Y, Y + 3.3 * q.k);
    } else if (q.r) addPost(px, pz, q.r, Y, Y + q.h);
    else {
      const w = addWall(px, pz, q.w, q.d, yaw, Y, Y + q.h);
      const put = (lx, lz, wide, deep, y0, y1) => addWall(...at(q.x + lx, q.z + lz), wide, deep, yaw, Y + y0, Y + y1);
      if (q.top) onceJoined(() => {
        // a pipe: only as high as it is, and flat enough to stand on
        w.y1 = Y + q.top;
        addFloor(px, pz, q.w, q.d, yaw, Y + q.top);
      });
      if (q.tilt) onceJoined(() => {
        // a solar panel: run up it
        w.on = false;
        const up = (lz) => 1.55 - Math.tan(q.tilt) * lz;
        for (let i = 0; i < 5; i++) put(0, ((i + 0.5) / 5 - 0.5) * q.d, q.w, q.d / 5, 0, up(((i + 1) / 5 - 0.5) * q.d) - 0.05);
        addFloor(px, pz, q.w, q.d, yaw, (lx, lz) => Y + up(lz));
      });
      if (q.frame) onceJoined(() => {
        // a hoarding: walk underneath, between its legs, or over the struts behind
        w.on = false;
        put(0, 1.2, q.w, 0.4, 1.86, q.h);
        for (const e of [-0.36, 0, 0.36]) {
          put(e * q.w, 0.85, 0.24, 0.24, 0, q.h);
          for (let i = 0; i < 4; i++) {
            const t = (i + 0.5) / 4;
            const y1 = 0.45 + t * (q.h - 2);
            put(e * q.w, -1.85 + t * 2.6, 0.18, 0.65, Math.max(0, y1 - 1.3), y1);
          }
        }
      });
    }
  }
}

export function buildRoofs(C, nodes) {
  const { B } = C;
  const r = rng(4711);
  const wood = matt('#9a5b3a');
  const wood2 = matt('#b97648');
  const rope = matt('#e9c48f');
  const iron = metal('#4b3a55');
  const pale = stone('#ffd9c8');
  const brass = metal('#d8a54a');
  const tile = [matt('#ffe6d6'), matt('#eeb19c')];
  const net = { nodes, links: [], bounces: [], stairs: [], routes: {} };

  // ---------- each roof as squares you can stand on ----------
  for (const n of nodes) {
    n.nx = Math.max(1, Math.floor(n.w / CELL));
    n.nz = Math.max(1, Math.floor(n.d / CELL));
    n.free = new Uint8Array(n.nx * n.nz);
    n.of = (i, j) => [-n.w / 2 + (i + 0.5) * (n.w / n.nx), -n.d / 2 + (j + 0.5) * (n.d / n.nz)];
    n.cell = (lx, lz) => {
      const i = Math.floor(((lx + n.w / 2) / n.w) * n.nx);
      const j = Math.floor(((lz + n.d / 2) / n.d) * n.nz);
      return i < 0 || j < 0 || i >= n.nx || j >= n.nz ? -1 : j * n.nx + i;
    };
    sweep(n);
    // (the largest stretch that hangs together)
    const seen = new Uint8Array(n.free.length);
    let best = [];
    n.bits = [];
    for (let k = 0; k < n.free.length; k++) {
      if (!n.free[k] || seen[k]) continue;
      const list = [k];
      seen[k] = 1;
      for (let q = 0; q < list.length; q++) for (const m of around(n, list[q])) if (n.free[m] && !seen[m]) (seen[m] = 1), list.push(m);
      if (list.length > 24) n.bits.push(list);
      if (list.length > best.length) best = list;
    }
    n.main = new Uint8Array(n.free.length);
    for (const k of best) n.main[k] = 1;
    enter(n, 0.7, 1.7, 0.75);
  }
  // where a bridge could come in
  function enter(n, step, edge, girth) {
    n.ports.length = 0;
    for (const k of n.sides) {
      const [ox, oz] = N[k];
      const L = k < 2 ? n.w : n.d;
      for (let u = -L / 2 + edge; u <= L / 2 - edge; u += step) {
        const ex = k < 2 ? u : (ox * n.w) / 2;
        const ez = k < 2 ? (oz * n.d) / 2 : u;
        const lx = ex - ox * 1.15;
        const lz = ez - oz * 1.15;
        const q = n.cell(lx, lz);
        if (q < 0 || !n.main[q]) continue;
        const [px, pz] = n.at(ex, ez);
        const [ix, iz] = n.at(lx, lz);
        if (collide(ix, iz, girth, n.y, 1.8, 0.5).hit) continue;
        n.ports.push({ n, k, u, x: px, z: pz, ix, iz, q, nx: ox * n.c + oz * n.s, nz: -ox * n.s + oz * n.c });
      }
    }
  }
  function sweep(n) {
    // (people who are up there already stand in the way as much as their tables do)
    const folk = C.npcs.filter((p) => Math.abs((p.y ?? 0) - n.y) < 1.5 && Math.hypot(p.x - n.x, p.z - n.z) < n.w + n.d).map((p) => n.to(p.x, p.z));
    for (let j = 0; j < n.nz; j++) for (let i = 0; i < n.nx; i++) {
      const [lx, lz] = n.of(i, j);
      const [x, z] = n.at(lx, lz);
      n.free[j * n.nx + i] = Math.abs(lx) < n.w / 2 - 0.55 && Math.abs(lz) < n.d / 2 - 0.55 && !collide(x, z, 0.42, n.y, 1.8, 0.5).hit && !folk.some(([a, b]) => (a - lx) ** 2 + (b - lz) ** 2 < 0.55) ? 1 : 0;
    }
  }
  function around(n, k) {
    const i = k % n.nx;
    const j = (k - i) / n.nx;
    const l = [];
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && i + a >= 0 && i + a < n.nx && j + b >= 0 && j + b < n.nz) l.push((j + b) * n.nx + i + a);
    return l;
  }
  const spot = (n, k) => n.at(...n.of(k % n.nx, Math.floor(k / n.nx)));
  // the way over a roof from one square to any of some others, straightened
  function way(n, from, goals, wide = false) {
    const dist = new Float32Array(n.free.length).fill(1e9);
    const prev = new Int32Array(n.free.length).fill(-1);
    const open = [from];
    dist[from] = 0;
    let end = -1;
    while (open.length) {
      let b = 0;
      for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[b]]) b = i;
      const k = open.splice(b, 1)[0];
      if (goals.has(k)) {
        end = k;
        break;
      }
      for (const m of around(n, k)) {
        if (!n.free[m] && !goals.has(m)) continue;
        const d = dist[k] + (m % n.nx === k % n.nx || Math.floor(m / n.nx) === Math.floor(k / n.nx) ? 1 : 1.414) + (around(n, m).some((q) => !n.free[q]) ? (wide ? 1.6 : 0.6) : 0);
        if (d < dist[m] - 1e-4) {
          if (dist[m] > 1e8) open.push(m);
          dist[m] = d;
          prev[m] = k;
        }
      }
    }
    if (end < 0) return null;
    const cells = [];
    for (let k = end; k >= 0; k = prev[k]) cells.unshift(k);
    const out = [spot(n, cells[0])];
    let a = 0;
    while (a < cells.length - 1) {
      let b = cells.length - 1;
      while (b > a + 1 && !sees(n, cells[a], cells[b])) b--;
      out.push(spot(n, cells[b]));
      a = b;
    }
    return { cells, pts: out };
  }
  function sees(n, a, b) {
    const [ax, az] = n.of(a % n.nx, Math.floor(a / n.nx));
    const [bx, bz] = n.of(b % n.nx, Math.floor(b / n.nx));
    const L = Math.hypot(bx - ax, bz - az);
    for (let t = 0; t <= L; t += 0.2) {
      const k = n.cell(ax + ((bx - ax) * t) / L, az + ((bz - az) * t) / L);
      if (k < 0 || !n.free[k]) return false;
    }
    return true;
  }

  // ---------- which roofs to join, and how ----------
  // nothing in the way of a body that goes from a to b (heights ya, yb), `wide` each side
  function clear(a, b, ya, yb, wide, m0 = 0.9, m1 = 0.9, tall = 2.6, sag = 0) {
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    for (let t = m0; t <= L - m1; t += 0.8) {
      const x = a.x + ((b.x - a.x) * t) / L;
      const z = a.z + ((b.z - a.z) * t) / L;
      const y = ya + ((yb - ya) * t) / L - (sag * 4 * t * (L - t)) / (L * L);
      if (floorAt(x, z, y + tall, 0) > y - 0.7) return false;
      // (the two houses themselves don't count)
      const e = Math.min(t, L - t);
      if (collide(x, z, Math.min(wide, e * 0.8), y, tall, 0.1).hit) return false;
    }
    return true;
  }
  const kindOf = (L, dh) => {
    const a = Math.abs(dh);
    const k = r();
    if (a <= 0.7) return L <= 6.6 && k < 0.42 ? 'jump' : L > 5 && L <= 11 && k < 0.3 ? 'beam' : L <= 12 ? 'bridge' : L <= 34 ? 'rope' : null;
    if (a <= 4.6 && L >= a / 0.6 && L <= 30) return 'bridge';
    if (a <= 4 && L <= 6.2) return 'jump';
    if (L <= 78 && a / L > 0.05 && a / L < 0.55) return 'zip';
    return null;
  };
  const cand = [];
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i];
    const b = nodes[j];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 84 || !a.ports.length || !b.ports.length) continue;
    const list = [];
    for (const p of a.ports) for (const q of b.ports) {
      const L = Math.hypot(q.x - p.x, q.z - p.z);
      if (L < 1.5 || L > 78) continue;
      const ux = (q.x - p.x) / L;
      const uz = (q.z - p.z) / L;
      const e = p.nx * ux + p.nz * uz;
      const f = -(q.nx * ux + q.nz * uz);
      if (e < 0.76 || f < 0.76) continue;
      list.push({ p, q, L, e, f, cost: L + 5 * (2 - e - f) + 0.12 * (Math.abs(p.u) + Math.abs(q.u)) });
    }
    list.sort((u, v) => u.cost - v.cost);
    if (list.length) cand.push({ a, b, list, dh: b.y - a.y });
  }
  const price = (c) => c.list[0].cost + Math.abs(c.dh) * 1.6 + (Math.abs(c.dh) > 4.6 || c.list[0].L > 34 ? 16 : 0);
  cand.sort((u, v) => price(u) - price(v));
  const boss = new Map(nodes.map((n) => [n, n]));
  const top = (n) => (boss.get(n) === n ? n : (boss.set(n, top(boss.get(n))), boss.get(n)));
  const hops = (a, b, most) => {
    let ring = [a];
    const seen = new Set(ring);
    for (let h = 1; h <= most; h++) {
      const next = [];
      for (const n of ring) for (const l of n.links) {
        const o = l.a === n ? l.b : l.a;
        if (o === b) return h;
        if (!seen.has(o)) seen.add(o), next.push(o);
      }
      ring = next;
    }
    return 99;
  };
  const cross = (p, q, l) => {
    const o = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    return o(p, q, l.p) * o(p, q, l.q) < 0 && o(l.p, l.q, p) * o(l.p, l.q, q) < 0;
  };
  function join(c, s, kind) {
    // (from the higher one, where it only goes down; from the lower, where it's a ladder up)
    const down = kind === 'ladder' ? c.dh < 0 : c.dh > 0;
    const l = down ? { a: c.b, b: c.a, p: s.q, q: s.p } : { a: c.a, b: c.b, p: s.p, q: s.q };
    Object.assign(l, { kind, L: s.L, e: Math.min(s.e, s.f), color: NEON[Math.floor(r() * 5)], ux: (l.q.x - l.p.x) / s.L, uz: (l.q.z - l.p.z) / s.L });
    net.links.push(l);
    c.a.links.push(l);
    c.b.links.push(l);
    boss.set(top(c.a), top(c.b));
    for (const P of [l.p, l.q]) {
      const half = (kind === 'bridge' || kind === 'rope' || kind === 'ladder' ? WIDE / 2 + 0.1 : 0.85) / l.e + 0.05;
      const gap = [P.u - half, P.u + half];
      gap.of = l;
      P.n.gaps[P.k].push(gap);
    }
    return l;
  }
  const taken = (P, room = 3.1) => P.n.links.some((l) => [l.p, l.q].some((o) => o.n === P.n && o.k === P.k && Math.abs(o.u - P.u) < room));
  // how high a way is, `t` along it (0 to 1)
  const droop = (L) => 0.35 + L * 0.035;
  const high = (kind, ya, yb, L, t) => (kind === 'ladder' ? Math.min(ya, yb) : ya + (yb - ya) * t) - (kind === 'rope' ? droop(L) * 4 * t * (1 - t) : 0) + (kind === 'zip' ? 1 : 0) + (kind === 'launch' ? liftOf(kind, L, yb - ya) * 4 * t * (1 - t) : 0);
  // the circuits come first, while every roof is still open; the rest is joined up round them
  net.plans = planCircuits(nodes, { around, clear, way });
  for (const plan of net.plans) for (const h of plan.all) {
    h.link = join({ a: h.p.n, b: h.q.n, dh: h.q.n.y - h.p.n.y }, { p: h.p, q: h.q, L: h.L, e: h.e, f: h.f }, h.kind);
    h.link.run = plan.id;
  }
  // (a rope's gantry or a springboard would stand in a lane)
  const inLane = (P, kind) => P.n.run && offLane(P.n, P.ix, P.iz) < (kind === 'zip' || kind === 'jump' ? 2 : 0.4);
  for (const c of cand) {
    const joined = top(c.a) === top(c.b);
    if (joined && (c.a.links.length > 2 || c.b.links.length > 2 || price(c) > 40 || hops(c.a, c.b, 3) < 4)) continue;
    if (c.a.links.length > 4 || c.b.links.length > 4) continue;
    let tries = 0;
    for (const s of c.list) {
      if (++tries > 14) break;
      const kind = kindOf(s.L, c.dh);
      if (!kind) continue;
      if (inLane(s.p, kind) || inLane(s.q, kind) || taken(s.p) || taken(s.q) || net.links.some((l) => cross(s.p, s.q, l))) continue;
      const zip = kind === 'zip';
      if (!clear(s.p, s.q, c.a.y + (zip ? 0.7 : 0), c.b.y + (zip ? 0.6 : 0), zip ? 0.9 : 1.3, zip ? 0.5 : 0.9, zip ? 0.5 : 0.9, zip ? 2.6 : kind === 'bridge' ? 3.7 : 2.5)) continue;
      join(c, s, kind);
      break;
    }
  }

  // ---------- whatever is still on its own: further, steeper, over and under ----------
  const ways = (L, dh) => {
    const a = Math.abs(dh);
    const k = [];
    if (a <= 0.7 && L <= 12) k.push('bridge');
    if (a > 0.7 && a <= 9.5 && L >= a / 0.6 && L <= 36) k.push('bridge');
    if (a <= 4 && L <= 6.2) k.push('jump');
    if (L > 8 && L <= 92 && a / L < 0.12) k.push('rope');
    if (a > 3 && a <= 15 && L <= 11) k.push('ladder');
    if (L <= 190 && a / L > 0.05 && a / L < 0.6) k.push('zip');
    return k;
  };
  const tangled = (p, q, kind, L) => net.links.some((l) => {
    if (!cross(p, q, l)) return false;
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const ex = l.q.x - l.p.x;
    const ez = l.q.z - l.p.z;
    const w = dx * ez - dz * ex;
    const t = ((l.p.x - p.x) * ez - (l.p.z - p.z) * ex) / w;
    const v = ((l.p.x - p.x) * dz - (l.p.z - p.z) * dx) / w;
    return Math.abs(high(kind, p.n.y, q.n.y, L, t) - high(l.kind, l.a.y, l.b.y, l.L, v)) < 4.6;
  });
  // a landing against the wall of the taller one: how far out it is, if there's a sheer wall to go up
  const sheer = (P, Q, L) => {
    const ux = (Q.x - P.x) / L;
    const uz = (Q.z - P.z) / L;
    const y = P.n.y;
    let d = 0;
    while (d < L + 1 && !collide(P.x + ux * d, P.z + uz * d, 0.1, y, 1.8, 0.3).hit) d += 0.1;
    if (d < 1.6 || d > L + 0.9 || d < L - 1) return 0;
    for (let h = 0.5; h < Q.n.y - y - 0.4; h += 0.7) for (const e of [-0.45, 0, 0.45]) {
      const x = P.x + ux * (d - 0.55) - uz * e;
      const z = P.z + uz * (d - 0.55) + ux * e;
      if (collide(x, z, 0.3, y + h, 0.5, 0.05).hit || !collide(x + ux * 0.9, z + uz * 0.9, 0.2, y + h, 0.3, 0.05).hit) return 0;
    }
    return d;
  };
  for (let round = 0; round < 4; round++) {
    // (last of all, a closer look at the roofs still left out: narrower ways in, at more of a slant)
    const slant = round < 2 ? 0.52 : 0.36;
    if (round === 2) for (const n of nodes) if (nodes.filter((m) => top(m) === top(n)).length < 20) {
      enter(n, 0.35, 1.35, 0.6);
      // (or in by another part of it, if the largest is shut in)
      for (const list of n.bits.sort((p, q) => q.length - p.length)) {
        if (n.ports.length) break;
        n.main.fill(0);
        for (const k of list) n.main[k] = 1;
        enter(n, 0.35, 1.35, 0.6);
      }
    }
    const far = [];
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (top(a) === top(b) || !a.ports.length || !b.ports.length) continue;
      const g = Math.hypot(a.x - b.x, a.z - b.z);
      if (g < 215) far.push({ a, b, dh: b.y - a.y, g: g + Math.abs(b.y - a.y) });
    }
    far.sort((u, v) => u.g - v.g);
    let more = false;
    for (const c of far) {
      if (top(c.a) === top(c.b) || c.a.links.length > 5 + (round >> 1) || c.b.links.length > 5 + (round >> 1)) continue;
      const list = [];
      for (const p of c.a.ports) for (const q of c.b.ports) {
        const L = Math.hypot(q.x - p.x, q.z - p.z);
        if (L < 1.5 || L > 190) continue;
        const e = (p.nx * (q.x - p.x) + p.nz * (q.z - p.z)) / L;
        const f = -(q.nx * (q.x - p.x) + q.nz * (q.z - p.z)) / L;
        // (the towers stand skew to each other: any way between two of them will do)
        const lean = Math.min(c.a.y, c.b.y) > 25 ? 0.36 : slant;
        if (e > lean && f > lean) list.push({ p, q, L, e, f, cost: L + 5 * (2 - e - f) });
      }
      list.sort((u, v) => u.cost - v.cost);
      let left = 160;
      find: for (const s of list) {
        if (taken(s.p, round > 1 ? 2.5 : 3.1) || taken(s.q, round > 1 ? 2.5 : 3.1)) continue;
        if (left-- < 0) break;
        for (const kind of ways(s.L, c.dh)) {
          if (inLane(s.p, kind) || inLane(s.q, kind) || tangled(s.p, s.q, kind, s.L)) continue;
          if (kind === 'ladder') {
            if (Math.min(s.e, s.f) < 0.97) continue;
            const [P, Q] = c.dh > 0 ? [s.p, s.q] : [s.q, s.p];
            const out = sheer(P, Q, s.L);
            if (!out || !clear(P, { x: P.x + ((Q.x - P.x) * out) / s.L, z: P.z + ((Q.z - P.z) * out) / s.L }, P.n.y, P.n.y, 1, 0.9, 0.9, 2.5)) continue;
            join(c, s, kind).out = out;
          } else {
            const zip = kind === 'zip';
            if (kind === 'jump' && Math.min(s.e, s.f) < 0.8) continue;
            if (!clear(s.p, s.q, c.a.y + (zip ? 0.7 : 0), c.b.y + (zip ? 0.6 : 0), zip ? 0.9 : 1.3, zip ? 0.5 : 0.9, zip ? 0.5 : 0.9, zip ? 2.6 : kind === 'bridge' ? 3.7 : 2.5, kind === 'rope' ? droop(s.L) : zip ? s.L * 0.018 : 0)) continue;
            join(c, s, kind);
          }
          more = true;
          break find;
        }
      }
    }
    if (!more && round > 1) break;
  }

  // ---------- more bridges: between neighbours you could only reach the long way round ----------
  const next = (a, b) => a.links.some((l) => l.a === b || l.b === b);
  let extra = 0;
  for (const c of cand) {
    if (extra >= 48) break;
    if (next(c.a, c.b) || c.a.links.length > 5 || c.b.links.length > 5) continue;
    let left = 30;
    for (const s of c.list) {
      if (left-- < 0) break;
      if (s.L < 3.5 || s.L > 26 || Math.min(s.e, s.f) < 0.74 || Math.abs(c.dh) > s.L * 0.5) continue;
      if ([s.p, s.q].some((P) => taken(P, 3.6) || (P.n.run && offLane(P.n, P.ix, P.iz) < 1.6)) || tangled(s.p, s.q, 'bridge', s.L)) continue;
      if (!clear(s.p, s.q, c.a.y, c.b.y, 1.8, 0.9, 0.9, 3.7)) continue;
      join(c, s, 'bridge').extra = true;
      extra++;
      break;
    }
  }
  // ---------- and every bridge as wide as there's room for, the circuits' first ----------
  for (const l of net.links.filter((o) => o.kind === 'bridge').sort((a, b) => !!b.run - !!a.run)) {
    const ends = [l.p, l.q].map((P) => [P, P.n.gaps[P.k].find((g) => g.of === l), (P.k < 2 ? P.n.w : P.n.d) / 2]);
    for (const W of WIDER) {
      const half = (W / 2 + 0.1) / l.e + 0.05;
      if ((W / 2) * Math.sqrt(1 / (l.e * l.e) - 1) > 1.3) continue;
      if (ends.some(([P, g, side]) => Math.abs(P.u) + half > side - 0.25 || P.n.gaps[P.k].some((o) => o !== g && P.u + half > o[0] - 0.5 && P.u - half < o[1] + 0.5))) continue;
      if (!clear(l.p, l.q, l.a.y, l.b.y, W / 2 + 0.2, 0.9, 0.9, 3.7)) continue;
      l.wide = W;
      for (const [P, g] of ends) (g[0] = P.u - half), (g[1] = P.u + half);
      break;
    }
  }

  // ---------- up from the street: a flight of stairs, or a ladder ----------
  const level = (x, z, y) => Math.abs(ground(x, z) - y) < 0.55 && floorAt(x, z, y + 2.2, 0) < y + 0.6 && !collide(x, z, 0.55, y, 3.4, 0.4).hit && roadGap(x, z, 8) > 1.4 && !C.claims.some((q) => !q.house && Math.hypot(q.x - x, q.z - z) < q.r + 0.4);
  const housed = nodes.filter((n) => n.house && n.links.length).sort((a, b) => a.y - a.house.y - (b.y - b.house.y));
  for (const n of housed) {
    const h = n.house;
    const H = n.y - h.y;
    if (H > 17) continue;
    const near = net.stairs.filter((q) => Math.hypot(q.x - n.x, q.z - n.z) < 62);
    const steps = !near.some((q) => q.steps);
    if (!steps && (near.some((q) => !q.steps && Math.hypot(q.x - n.x, q.z - n.z) < 34) || near.length > 4)) continue;
    let done = false;
    for (const k of steps ? [1, 2, 3, 1, 2, 3] : [1, 2, 3]) {
      if (done) break;
      const W = k < 2 ? h.w : h.d;
      const D = k < 2 ? h.d : h.w;
      const face = new Site(C, ...n.at((N[k][0] * h.w) / 2, (N[k][1] * h.d) / 2), n.yaw + YAW[k], h.y);
      if (steps) {
        const run = Math.min(7.6, W - 4.6);
        const fl = Math.max(2, Math.round(H / 4.2));
        if (run < 5.6 || H / fl / run > 0.8) continue;
        let ok = true;
        for (let x = -run / 2 - 2; x <= run / 2 + 2 && ok; x += 1.2) for (const z of [0.7, 2, 3.4, 4.9]) if (!level(...face.at(x, z), h.y)) ok = false;
        const end = fl % 2 ? 1 : -1;
        const u = end * (run / 2 + 0.95); // (in the face's own x)
        const [rx, rz] = n.to(...face.at(u, -1.3));
        const cell = n.cell(rx, rz);
        if (!ok || cell < 0 || !n.main[cell]) continue;
        const g = k < 2 ? rx : rz;
        if (n.gaps[k].some(([a, b]) => g > a - 1.1 && g < b + 1.1)) continue;
        const s = face.sub(0, 0, 1.25);
        const at = s.climb(stone('#e6a594'), 0, 0, fl, { rise: H / fl, run, light: '#ff5fa8' });
        // the last step across, onto the roof
        s.slab(stone('#e6a594'), 1.9, 1.5, at, H, -0.7, 0.28);
        s.rail(at - 0.95, -1.25, at - 0.95, 0, H, { light: '#ff5fa8' });
        s.rail(at + 0.95, -1.25, at + 0.95, 0, H, { light: '#ff5fa8' });
        n.gaps[k].push([g - 0.95, g + 0.95]);
        const [ex, ez] = face.at(0, 3);
        C.claims.push({ x: ex, z: ez, r: 3.6 }, ...[-1, 1].map((e) => ({ x: face.at(e * run * 0.5, 3)[0], z: face.at(e * run * 0.5, 3)[1], r: 3 })));
        const t = text('ROOFTOPS ↑', { fg: '#8ff3ff', bg: '#1d1430' });
        sign(B, t, 0.72, -run / 2 - 1.2, 2.5, 5.3, face.F, { max: 3.4 });
        B.bar(iron, [-run / 2 - 1.2, 0, 5.25], [-run / 2 - 1.2, 2.2, 5.25], 0.06, face.F);
        n.stair = { cell, k, foot: face.at(-run / 2 - 0.9, 1.25 + 0.85) };
        net.stairs.push({ x: ex, z: ez, steps: true, n, top: face.at(u, 1.9) });
        done = true;
      } else {
        for (const u of [0.28, -0.28]) {
          const x = u * W;
          const [px, pz] = face.at(x, 1);
          if (!level(px, pz, h.y) || !level(...face.at(x, 2.2), h.y)) continue;
          const lift = 0.42;
          for (const e of [-0.32, 0.32]) B.bar(metal('#d8a54a'), [x + e, 0, lift], [x + e, H + 0.1, lift], 0.045, face.F);
          for (let y = 0.4; y < H; y += 0.45) B.bar(metal('#d8a54a'), [x - 0.32, y, lift], [x + 0.32, y, lift], 0.028, face.F, 4);
          B.box(neon('#22e0ee'), 0.06, H, 0.05, x - 0.42, 0, lift, face.F);
          for (let y = 3; y < H; y += 3.5) for (const e of [-0.32, 0.32]) B.bar(iron, [x + e, y, 0], [x + e, y, lift], 0.03, face.F, 4);
          sign(B, text('↑', { fg: '#8ff3ff', bg: '#1d1430' }), 0.6, x + 0.85, 2.1, 0.45, face.F);
          const a = face.act(x, 0, 0.95, { kind: 'call', verb: 'Climb', label: 'to the roofs', r: 1.5, fn: () => C.climb?.(Math.atan2(-Math.sin(face.yaw), -Math.cos(face.yaw)), px, pz) });
          C.claims.push({ x: px, z: pz, r: 1.6 });
          net.stairs.push({ x: px, z: pz, n, act: a });
          done = true;
          break;
        }
      }
    }
  }

  net.ropeway = createRopeway(C, net);

  // ---------- the railings, with their gaps, and what they mean to your feet ----------
  for (const n of nodes) {
    n.rim?.(n.gaps, net.ropeway?.stops.find((s) => s.n === n)?.k);
    if (!n.house) continue;
    for (let k = 0; k < 4; k++) {
      const L = (k < 2 ? n.w : n.d) + 0.2;
      let at = -L / 2;
      for (const [a, b] of [...n.gaps[k].sort((p, q) => p[0] - q[0]), [L / 2, L / 2]]) {
        if (a - at > 0.2) {
          const u = (at + a) / 2;
          const [x, z] = n.at(k < 2 ? u : N[k][0] * (n.w / 2 + 0.05), k < 2 ? N[k][1] * (n.d / 2 + 0.05) : u);
          addWall(x, z, a - at, 0.3, n.yaw + (k < 2 ? 0 : Math.PI / 2), n.y - 0.1, n.y + 1.12).soft = true;
        }
        at = Math.max(at, b);
      }
    }
  }
  function frame(n) {
    return (n.F ||= new THREE.Matrix4().makeRotationY(n.yaw).setPosition(n.x, n.y, n.z));
  }

  // ---------- the ways across ----------
  for (const l of net.links) {
    const { a, b, p, q, L, color } = l;
    const yaw = Math.atan2(l.ux, l.uz);
    const s = new Site(C, (p.x + q.x) / 2, (p.z + q.z) / 2, yaw, 0);
    const lap = 0.4 + ((l.wide || WIDE) / 2) * Math.sqrt(1 / (l.e * l.e) - 1);
    const dh = b.y - a.y;
    if (l.kind === 'bridge') bridge(s, l, L, a.y + 0.04, b.y + 0.04, dh, lap, color);
    else if (l.kind === 'rope') ropeWalk(s, l, L, a.y + 0.04, b.y + 0.04, lap, color);
    else if (l.kind === 'beam') {
      const W = 0.62;
      const LL = L + 0.9;
      const g = new THREE.BoxGeometry(W, 0.3, LL);
      g.rotateX(Math.atan2(-dh, L));
      g.translate(0, (a.y + b.y) / 2 - 0.1, 0);
      B.put(wood, g, s.F);
      for (const e of [-1, 1]) B.bar(neon(color), [e * (W / 2 + 0.02), a.y - 0.05, -L / 2], [e * (W / 2 + 0.02), b.y - 0.05, L / 2], 0.03, s.F, 4);
      for (const e of [-1, 1]) B.bar(iron, [0, (e < 0 ? a.y : b.y) - 2.2, (e * L) / 2], [0, (e < 0 ? a.y : b.y) - 0.25, e * (L / 2 - Math.min(2.4, L * 0.3))], 0.07, s.F);
      const f = addFloor(s.x, s.z, W + 0.2, LL, yaw, (lx, lz) => a.y + 0.05 + dh * Math.max(0, Math.min(1, lz / L + 0.5)));
      f.beam = { x: s.x, z: s.z, c: s.c, s: s.s };
    } else if (l.kind === 'jump') {
      for (const [n, P, e] of [[a, p, -1], [b, q, 1]]) {
        const out = Math.min(1.15, L * 0.24);
        const z = e * (L / 2 - out / 2 + 0.25);
        B.box(wood2, 1.35, 0.12, out + 0.9, 0, n.y + 0.02, z, s.F);
        for (const x of [-0.45, 0, 0.45]) B.box(wood, 0.05, 0.02, out + 0.9, x, n.y + 0.14, z, s.F);
        for (const x of [-0.5, 0.5]) B.bar(iron, [x, n.y - 1.1, (e * L) / 2], [x, n.y, e * (L / 2 - out + 0.1)], 0.05, s.F);
        // chevrons that say: go
        for (let i = 0; i < 2; i++) for (const x of [-1, 1]) {
          const g = new THREE.BoxGeometry(0.62, 0.03, 0.12);
          g.rotateY(x * e * -0.62);
          g.translate(x * 0.24, n.y + 0.165, z + e * (0.15 - i * 0.38));
          B.put(neon(color), g, s.F);
        }
        addFloor(...s.at(0, z), 1.4, out + 0.9, yaw, n.y + 0.14);
        P.tip = s.at(0, e * (L / 2 - out));
      }
      // something soft-looking strung between, well below
      if (L > 3 && r() < 0.7) {
        const y = Math.min(a.y, b.y) - 2.6;
        const col = CLOTH[Math.floor(r() * CLOTH.length)];
        for (let i = 0; i < 4; i++) {
          const t = (i + 0.5) / 4 - 0.5;
          const g = new THREE.BoxGeometry(1.9, 0.05, L / 4 + 0.04);
          g.rotateX(t * 0.5);
          g.translate(0, y - 0.55 + t * t * 2.2, t * L);
          B.put(matt(col), g, s.F);
        }
      }
    } else if (l.kind === 'launch') launch(l);
    else if (l.kind === 'ladder') ladder(l, yaw, lap, color);
    else zip(l);
  }
  // a footbridge to a taller neighbour's wall, and a ladder up it
  function ladder(l, yaw, lap, color) {
    const { a, b, p } = l;
    const L = l.out;
    const H = b.y - a.y;
    const s = new Site(C, p.x + (l.ux * L) / 2, p.z + (l.uz * L) / 2, yaw, a.y);
    bridge({ F: new THREE.Matrix4().makeRotationY(yaw).setPosition(s.x, 0, s.z), x: s.x, z: s.z, yaw, block: (w, d, x, y0, y1, z) => s.block(w, d, x, y0 - a.y, y1 - a.y, z) }, l, L, a.y + 0.04, a.y + 0.04, 0, Math.min(lap, 0.5), color, true);
    const z = L / 2 - 0.12;
    const gold = metal('#d8a54a');
    for (const e of [-0.34, 0.34]) B.bar(gold, [e, 0, z], [e, H + 0.9, z], 0.05, s.F);
    for (let y = 0.4; y < H + 0.1; y += 0.42) B.bar(gold, [-0.34, y, z], [0.34, y, z], 0.03, s.F, 4);
    for (const e of [-0.46, 0.46]) B.box(neon(color), 0.06, H, 0.05, e, 0, z, s.F);
    l.foot = s.at(0, L / 2 - 0.75);
    l.head = [l.q.ix, l.q.iz];
    C.act({ kind: 'call', verb: 'Climb', label: 'to the next roof', r: 1.6, x: l.foot[0], y: a.y, z: l.foot[1], fn: () => C.climb?.(Math.atan2(l.ux, l.uz), ...l.foot) });
    const down = (k, o) => {
      const t = Math.min(1, k * 1.25);
      const u = Math.min(1, k * 5);
      o.set(l.head[0] + (l.foot[0] - l.head[0]) * u, a.y + 0.05 + H * (1 - Math.max(0, (t - 0.2) / 0.8)), l.head[1] + (l.foot[1] - l.head[1]) * u);
    };
    l.down = { dur: 0.7 + H / 6, pose: 'zip', free: true, path: down };
    C.act({ kind: 'call', verb: 'Slide down', label: 'the ladder', r: 1.6, x: l.head[0], y: b.y, z: l.head[1], fn: () => C.play({ ...l.down }) });
  }
  // stone and glass, with steps in it if one end is higher (skywalk.js); what you bump into is told here
  function bridge(s, l, L, ya, yb, dh, lap, color, bare = false) {
    const W = l.wide || WIDE;
    const LL = L + lap * 2;
    const y = (z) => ya + dh * Math.max(0, Math.min(1, z / L + 0.5));
    const flat = Math.abs(dh) < 0.75;
    l.style = openWalk(B, s.F, { L, W, y, dh, lap, color, tone: C.roofTone?.[l.a.key], r, bare });
    addFloor(s.x, s.z, W, LL, s.yaw, flat && Math.abs(dh) < 0.05 ? ya : (lx, lz) => y(lz));
    for (const e of [-1, 1]) {
      const x = e * (W / 2 - 0.05);
      const parts = flat ? 1 : Math.ceil(Math.abs(dh) / 0.8);
      for (let i = 0; i < parts; i++) {
        const z0 = -L / 2 + (L * i) / parts;
        const z1 = z0 + L / parts;
        s.block(0.2, L / parts, x, Math.min(y(z0), y(z1)) - 0.25, Math.max(y(z0), y(z1)) + 1.1, (z0 + z1) / 2);
      }
    }
  }
  // planks on ropes, hanging between
  function ropeWalk(s, l, L, ya, yb, lap, color) {
    const sag = 0.35 + L * 0.035;
    const y = (z) => {
      const t = Math.max(0, Math.min(1, z / L + 0.5));
      return ya + (yb - ya) * t - sag * 4 * t * (1 - t);
    };
    l.y = y;
    const n = Math.round(L / 0.46);
    for (let i = 0; i < n; i++) {
      const z = -L / 2 + ((i + 0.5) * L) / n;
      const g = new THREE.BoxGeometry(1.7 + ((i * 7) % 3) * 0.06, 0.09, 0.36);
      g.rotateX(-Math.atan2(y(z + 0.2) - y(z - 0.2), 0.4));
      g.translate(0, y(z) - 0.05, z);
      B.put(i % 4 === 1 ? wood2 : wood, g, s.F);
    }
    for (const e of [-1, 1]) B.box(wood, WIDE - 0.2, 0.12, lap + 0.2, 0, (e < 0 ? ya : yb) - 0.12, e * (L / 2 + lap / 2), s.F);
    const parts = Math.max(4, Math.round(L / 2.4));
    for (const e of [-1, 1]) {
      for (let i = 0; i < parts; i++) {
        const z0 = -L / 2 + (L * i) / parts;
        const z1 = z0 + L / parts;
        B.bar(rope, [e * 0.82, y(z0) - 0.06, z0], [e * 0.82, y(z1) - 0.06, z1], 0.05, s.F, 5);
        B.bar(rope, [e * 0.98, y(z0) + 1.02, z0], [e * 0.98, y(z1) + 1.02, z1], 0.04, s.F, 5);
        B.bar(rope, [e * 0.86, y(z0), z0], [e * 0.98, y(z0) + 1.02, z0], 0.022, s.F, 4);
        B.bar(rope, [e * 0.86, y(z0), z0], [e * 0.98, y(z1) + 1.02, z1], 0.016, s.F, 4);
        s.block(0.12, L / parts, e * 0.98, Math.min(y(z0), y(z1)) - 0.2, Math.max(y(z0), y(z1)) + 1, (z0 + z1) / 2);
        // little lamps along the hand rope
        const g = new THREE.OctahedronGeometry(0.1);
        g.translate(e * 0.98, y((z0 + z1) / 2) + 0.9, (z0 + z1) / 2);
        B.put(neon(i % 2 ? color : '#ffd27a'), g, s.F);
      }
      for (const f of [-1, 1]) {
        const by = f < 0 ? ya : yb;
        B.cyl(wood, 0.13, 0.1, 2.1, e * 1.02, by, (f * L) / 2, s.F, 8);
        B.ball(neon(color), 0.15, e * 1.02, by + 2.2, (f * L) / 2, s.F);
      }
    }
    addFloor(s.x, s.z, 1.96, L + lap * 2, s.yaw, (lx, lz) => y(lz));
  }
  // a drum on a spring at each end: run onto it and it throws you to the other
  function launch(l) {
    const { a, b, p, q, color } = l;
    const L = Math.hypot(q.ix - p.ix, q.iz - p.iz);
    const lift = liftOf('launch', L, b.y - a.y);
    for (const [P, Q, n, o] of [[p, q, a, b], [q, p, b, a]]) {
      const F = new THREE.Matrix4().makeRotationY(Math.atan2(Q.ix - P.ix, Q.iz - P.iz)).setPosition(P.ix, n.y, P.iz);
      B.cyl(iron, 0.98, 0.98, 0.05, 0, 0.02, 0, F, 26);
      B.cyl(brass, 0.9, 0.86, 0.09, 0, 0.07, 0, F, 26);
      B.cyl(matt('#fff1dc'), 0.76, 0.76, 0.03, 0, 0.16, 0, F, 26);
      for (let i = 0; i < 3; i++) for (const x of [-1, 1]) {
        const g = new THREE.BoxGeometry(0.44, 0.03, 0.12);
        g.rotateY(x * 0.7);
        g.translate(x * 0.15, 0.205, -0.36 + i * 0.3);
        B.put(i === 1 ? neon(color) : matt('#d9564a'), g, F);
      }
      C.act({ kind: 'call', verb: 'Launch', label: 'to the next roof', r: 1.2, x: P.ix, y: n.y, z: P.iz, fn: () => C.play(net.leap([P.ix, n.y, P.iz], [Q.ix, o.y, Q.iz], lift, 'launch')) });
    }
  }
  // through the air from one spot to another, landing on your feet
  net.leap = (from, to, lift, kind) => {
    const L = Math.hypot(to[0] - from[0], to[2] - from[2]);
    return {
      dur: kind === 'jump' ? Math.max(0.34, L / 10.5) : 0.42 + L / 19, pose: 'jump', leap: kind, keep: kind === 'jump' ? 9 : 10,
      path: (u, o) => o.set(from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u + lift * 4 * u * (1 - u), from[2] + (to[2] - from[2]) * u),
    };
  };
  // a rope to slide down
  function zip(l) {
    const { a, b, p, q, color } = l;
    const A = new THREE.Vector3(p.ix, a.y + 3.05, p.iz);
    const D = new THREE.Vector3(q.ix, b.y + 2.95, q.iz);
    const len = A.distanceTo(D);
    const side = [l.uz, -l.ux];
    const W = l.run ? 1.25 : 0.62; // (room to run through it on a circuit)
    for (const [P, y] of [[A, a.y], [D, b.y]]) {
      for (const e of [-W, W]) {
        B.bar(iron, [P.x + side[0] * e, y, P.z + side[1] * e], [P.x + side[0] * e, y + 3.3, P.z + side[1] * e], 0.085);
        addPost(P.x + side[0] * e, P.z + side[1] * e, 0.1, y, y + 3.2);
      }
      B.bar(iron, [P.x - side[0] * (W + 0.18), y + 3.2, P.z - side[1] * (W + 0.18)], [P.x + side[0] * (W + 0.18), y + 3.2, P.z + side[1] * (W + 0.18)], 0.09);
      B.bar(neon(color), [P.x - side[0] * (W + 0.18), y + 3.36, P.z - side[1] * (W + 0.18)], [P.x + side[0] * (W + 0.18), y + 3.36, P.z + side[1] * (W + 0.18)], 0.05);
    }
    const sag = len * 0.018;
    const at = (t, o) => o.set(A.x + (D.x - A.x) * t, A.y + (D.y - A.y) * t - sag * 4 * t * (1 - t), A.z + (D.z - A.z) * t);
    const u = new THREE.Vector3();
    let last = A.toArray();
    for (let i = 1; i <= 8; i++) {
      const now = at(i / 8, u).toArray();
      B.bar(metal('#c9bfc4'), last, now, 0.05, null, 5);
      B.bar(neon(color), [last[0], last[1] + 0.09, last[2]], [now[0], now[1] + 0.09, now[2]], 0.022, null, 4);
      last = now;
    }
    l.at = at;
    l.path = (k, o) => {
      const e = k * k * (1.55 - 0.55 * k);
      at(Math.min(1, e), o);
      o.y -= 2.3;
      // off the ground at the start, onto it at the end
      if (e > 0.93) o.y = Math.max(b.y + 0.05, o.y - (e - 0.93) * 9);
    };
    l.dur = 0.6 + len / 14;
    C.act({ kind: 'call', verb: 'Slide down', label: 'the rope', r: 1.9, x: A.x, y: a.y, z: A.z, fn: () => C.play({ dur: l.dur, pose: 'zip', drop: 13, rope: true, free: true, path: l.path }) });
  }

  for (const fn of later.splice(0)) fn();

  // ---------- a paved way over every roof, and things to do on it ----------
  for (const n of nodes) {
    if (!n.links.length) continue;
    sweep(n); // (the posts and gates are up now)
    const ins = n.links.map((l) => (l.p.n === n ? l.p : l.q).q);
    if (n.stair) ins.push(n.stair.cell);
    for (const s of net.ropeway?.stops || []) if (s.n === n) ins.push(n.cell(...n.to(s.px, s.pz)));
    n.paved = new Set([ins[0]]);
    n.pave = [];
    n.swept = new Set();
    // the first way in goes to the middle, if there's nowhere else to go
    if (ins.length === 1) {
      let best = -1;
      let bd = 1e9;
      for (let k = 0; k < n.main.length; k++) if (n.main[k]) {
        const [x, z] = n.of(k % n.nx, Math.floor(k / n.nx));
        const d = Math.hypot(x, z);
        if (d < bd) (bd = d), (best = k);
      }
      if (best >= 0) ins.push(best);
    }
    for (const k of ins.slice(1)) {
      const w = way(n, k, n.paved);
      if (!w) continue;
      for (const c of w.cells) n.paved.add(c);
      n.pave.push(w.pts);
      // (kept clear along the straightened way, not just the squares it was found by)
      for (let i = 1; i < w.pts.length; i++) {
        const [a, b] = [w.pts[i - 1], w.pts[i]];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let t = 0; t < L; t += 0.3) {
          const c = n.cell(...n.to(a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L));
          if (c >= 0) n.swept.add(c);
        }
      }
    }
    if (n.run) {
      // (a circuit goes over this one: nothing and nobody on it but the track)
      pave(n);
      track(n);
      continue;
    }
    // (a walk is held free while the people settle in, then found again round where they and their things are)
    const ways = new Set(n.swept);
    if (n.house) round(n);
    const busy = live(n);
    if (busy) {
      n.swept = ways;
      round(n);
    }
    pave(n);
    furnish(n, busy ? 1 : 2);
  }
  // and a walk all the way round, just inside the wall
  function round(n) {
    const [ex, ez] = [n.w / 2 - 1.6, n.d / 2 - 1.6];
    const slim = Math.min(ex, ez) < 1.5;
    const at = slim ? (ex > ez ? [[-ex, 0], [ex, 0]] : [[0, -ez], [0, ez]]) : [[-ex, -ez], [ex, -ez], [ex, ez], [-ex, ez]];
    const stops = at.map(([x, z]) => {
      let best = -1;
      let bd = 3.4 ** 2;
      for (let k = 0; k < n.main.length; k++) {
        if (!n.main[k] || !n.free[k]) continue;
        const [a, b] = n.of(k % n.nx, Math.floor(k / n.nx));
        const d = (a - x) ** 2 + (b - z) ** 2 + (around(n, k).some((q) => !n.free[q]) ? 1 : 0);
        if (d < bd) (bd = d), (best = k);
      }
      return best;
    }).filter((k) => k >= 0);
    n.loop = [];
    n.walk = [];
    const add = (w) => {
      if (!w) return;
      for (const c of w.cells) if (!n.swept.has(c) && !n.paved.has(c)) n.swept.add(c), n.walk.push(c);
      n.loop.push(w.pts);
    };
    stops.forEach((k, i) => {
      const to = stops[(i + 1) % stops.length];
      if (to !== k && (stops.length > 2 || !i)) add(way(n, k, new Set([to]), true));
    });
    // (and joined to the ways in)
    if (stops.length) add(way(n, stops[0], n.paved));
  }
  // squares laid to the roof's own grid wherever the ways go, with a strip of brass or light down both sides
  function pave(n) {
    const [cw, cd] = [n.w / n.nx, n.d / n.nz];
    const [tx, tz] = [Math.floor(n.nx / 2), Math.floor(n.nz / 2)];
    const on = new Set();
    for (const k of [...n.paved, ...n.swept]) {
      const i = Math.floor((k % n.nx) / 2);
      const j = Math.floor(Math.floor(k / n.nx) / 2);
      if (i < tx && j < tz) on.add(j * tx + i);
    }
    // (wide enough to walk two abreast where a way runs dead straight)
    const F = frame(n);
    const at = (i, j) => [-n.w / 2 + (i * 2 + 1) * cw, -n.d / 2 + (j * 2 + 1) * cd];
    const flat = new Map();
    for (const k of on) {
      const [i, j] = [k % tx, Math.floor(k / tx)];
      const [lx, lz] = at(i, j);
      if (n.run && offLane(n, ...n.at(lx, lz)) < 0.95 + cw * 1.45) continue; // (the track's own floor)
      if (Math.abs(lx) > n.w / 2 - cw - 0.4 || Math.abs(lz) > n.d / 2 - cd - 0.4) continue;
      // (a scene has its own floor)
      const [wx, wz] = n.at(lx, lz);
      if (C.roofScenes?.some((q) => {
        if (q.n !== n) return false;
        const [dx, dz] = [wx - q.x, wz - q.z];
        const [c, s] = [Math.cos(q.yaw), Math.sin(q.yaw)];
        return Math.abs(dx * c - dz * s) < q.w / 2 + cw * 0.9 && Math.abs(dx * s + dz * c) < q.d / 2 + cd * 0.9;
      })) continue;
      const hs = [[0, 0], [-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].map(([a, b]) => floorAt(...n.at(lx + a * cw, lz + b * cd), n.y + 0.7, 0));
      if (hs.every((h) => Math.abs(h - hs[0]) < 0.02) && Math.abs(hs[0] - n.y) < 0.5) flat.set(k, hs[0] - n.y);
    }
    const c = n.links[0].color;
    for (const [k, y] of flat) {
      const [i, j] = [k % tx, Math.floor(k / tx)];
      const [lx, lz] = at(i, j);
      B.box(tile[(i + j) % 2], cw * 2 - 0.05, 0.045, cd * 2 - 0.05, lx, y, lz, F);
      for (const [a, b] of N) {
        const [p, q] = [i + a, j + b];
        if (p >= 0 && q >= 0 && p < tx && q < tz && flat.has(q * tx + p)) continue;
        const lit = (i + j) % 3 === 0;
        B.box(lit ? neon(c) : brass, a ? 0.07 : cw * 2 - 0.05, 0.06, a ? cd * 2 - 0.05 : 0.07, lx + a * (cw + 0.01), y, lz + b * (cd + 0.01), F);
      }
    }
  }
  // the running track: a painted lane for each way over, chevrons down the middle
  function track(n) {
    const done = [];
    const clay = matt('#b9524a');
    const cream = matt('#fff1dc');
    for (const { pts, route } of [...n.tracks].sort((a, b) => a.route - b.route)) {
      // (round the corners, a point every 30 cm)
      const line = [];
      const put = (x, z) => line.push([x, z]);
      const soft = pts.flatMap((p, i) => {
        const [a, c] = [pts[i - 1], pts[i + 1]];
        if (!a || !c) return [[p, p, p, 1]];
        const k = (e) => Math.min(1.5, Math.hypot(e[0] - p[0], e[1] - p[1]) * 0.45) / Math.hypot(e[0] - p[0], e[1] - p[1]);
        const on = (e, t) => [p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t];
        return [[on(a, k(a)), p, on(c, k(c)), 7]];
      });
      let last = null;
      for (const [a, m, c, many] of soft) {
        if (last) {
          const L = Math.hypot(a[0] - last[0], a[1] - last[1]);
          const s = Math.ceil(L / 0.3);
          for (let i = 1; i < s; i++) put(last[0] + ((a[0] - last[0]) * i) / s, last[1] + ((a[1] - last[1]) * i) / s);
        }
        for (let i = 0; i < many; i++) {
          const t = many > 1 ? i / (many - 1) : 0;
          put(...[0, 1].map((e) => a[e] * (1 - t) ** 2 + m[e] * 2 * t * (1 - t) + c[e] * t * t));
        }
        last = c;
      }
      // (never two coats of paint on the same floor)
      let run = [];
      const runs = [run];
      for (const q of line) {
        if (done.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 1.92)) run.length && runs.push((run = []));
        else run.push(q);
      }
      done.push(...line);
      for (const l of runs) if (l.length > 3) {
        ribbon(n, l, -0.86, 0.86, 0.05, route ? matt(ROUTES[route]) : clay);
        for (const e of [-1, 1]) ribbon(n, l, e * 0.86 - 0.05, e * 0.86 + 0.05, 0.075, cream);
        for (let i = 6; i < l.length - 5; i += 9) {
          const [x, z] = l[i];
          const F = new THREE.Matrix4().makeRotationY(Math.atan2(l[i + 1][0] - l[i - 1][0], l[i + 1][1] - l[i - 1][1])).setPosition(x, floorAt(x, z, n.y + 0.6, 0) + 0.062, z);
          for (const s of [-1, 1]) {
            const g = new THREE.BoxGeometry(0.52, 0.02, 0.13);
            g.rotateY(s * 0.7);
            g.translate(s * 0.18, 0.01, 0);
            B.put(cream, g, F);
          }
        }
      }
    }
  }
  function ribbon(n, l, from, to, up, mat) {
    const at = [];
    const ix = [];
    l.forEach(([x, z], i) => {
      const [a, b] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [rx, rz] = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
      const y = floorAt(x, z, n.y + 0.6, 0) + up;
      at.push(x + rx * from, y, z + rz * from, x + rx * to, y, z + rz * to);
      if (i) ix.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) {
      for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
      g.setIndex(ix);
      g.computeVertexNormals();
    }
    B.put(mat, g, null);
  }
  // people with something to do, on the floor that's left
  function live(n) {
    if (!n.house) return false;
    const walk = (n.walk || []).map((k) => [k % n.nx, Math.floor(k / n.nx)]);
    const clearOf = [...new Set([...n.paved, ...n.swept])].filter((k) => !n.walk?.includes(k)).map((k) => [k % n.nx, Math.floor(k / n.nx)]);
    const doors = n.links.map((l) => (l.p.n === n ? l.p : l.q)).map((P) => [P.ix, P.iz]);
    for (const s of net.ropeway?.stops || []) if (s.n === n) doors.push([s.px, s.pz]);
    const ok = (k) => {
      if (!n.free[k] || !n.main[k]) return false;
      const i = k % n.nx;
      const j = Math.floor(k / n.nx);
      if (clearOf.some(([a, b]) => Math.max(Math.abs(a - i), Math.abs(b - j)) < 2)) return false;
      if (walk.some(([a, b]) => a === i && b === j)) return false;
      const [x, z] = spot(n, k);
      return !doors.some(([a, b]) => Math.hypot(a - x, b - z) < 1.7) && Math.abs(floorAt(x, z, n.y + 0.6, 0) - n.y) < 0.3;
    };
    n.life = roofLife(C, n, ok, (x, z) => floorAt(x, z, n.y + 0.6, 0), r);
    if (n.life.length) sweep(n);
    return n.life.length > 0;
  }
  const dist2 = (n, a, b) => ((a % n.nx) - (b % n.nx)) ** 2 + (Math.floor(a / n.nx) - Math.floor(b / n.nx)) ** 2;
  // the ways a person strolling up here can take: over a roof from one way in to another
  function strolls() {
    for (const n of nodes) {
      n.walks = [];
      if (!n.links.length || n.run) continue;
      sweep(n);
      const inn = n.links.filter((l) => l.kind === 'bridge' || l.kind === 'rope').map((l) => [l, l.p.n === n ? l.p : l.q]);
      if (n.stair) inn.push([null, { q: n.stair.cell }]);
      for (let i = 0; i < inn.length; i++) for (let j = i + 1; j < inn.length; j++) {
        const w = way(n, inn[i][1].q, new Set([inn[j][1].q]));
        if (w) n.walks.push({ n, a: inn[i][0], b: inn[j][0], pts: w.pts });
      }
      // (only one way in: to the far end of the paving, a look over the wall, and back)
      if (inn.length && !n.walks.length) {
        const end = [...n.paved].filter((k) => n.free[k]).sort((a, b) => dist2(n, b, inn[0][1].q) - dist2(n, a, inn[0][1].q))[0];
        const w = end >= 0 && way(n, inn[0][1].q, new Set([end]));
        if (w && w.pts.length > 1) n.walks.push({ n, a: inn[0][0], b: null, pts: w.pts });
      }
    }
  }
  function furnish(n, left = 2) {
    const spots = [];
    for (let k = 0; k < n.free.length; k++) if (n.main[k] && !n.paved.has(k)) spots.push(k);
    const taken = (x, z, m) => C.roofScenes?.some((q) => {
      if (q.n !== n) return false;
      const [dx, dz] = [x - q.x, z - q.z];
      const [c, s] = [Math.cos(q.yaw), Math.sin(q.yaw)];
      return Math.abs(dx * c - dz * s) < q.w / 2 + m && Math.abs(dx * s + dz * c) < q.d / 2 + m;
    });
    const nearPath = (k, m) => {
      const i = k % n.nx;
      const j = Math.floor(k / n.nx);
      for (const q of [...n.paved, ...n.swept]) if (Math.hypot((q % n.nx) - i, Math.floor(q / n.nx) - j) * CELL < m) return true;
      return net.ropeway?.stops.some((s) => s.n === n && Math.hypot(s.px - spot(n, k)[0], s.pz - spot(n, k)[1]) < m + 1.4) || n.links.some((l) => [l.p, l.q].some((P) => P.n === n && Math.hypot(P.ix - spot(n, k)[0], P.iz - spot(n, k)[1]) < m + 1));
    };
    const things = ['crates', 'charpai', 'line', 'wall', 'crates', 'coop', 'charpai', 'mats'];
    for (let t = 0; t < 18 && left && spots.length; t++) {
      const k = spots[Math.floor(r() * spots.length)];
      const [x, z] = spot(n, k);
      const kind = things[Math.floor(r() * things.length)];
      const size = kind === 'crates' ? 1.25 : kind === 'charpai' ? 1.35 : 1.1;
      const [lx, lz] = n.to(x, z);
      if (Math.abs(lx) > n.w / 2 - size - 0.5 || Math.abs(lz) > n.d / 2 - size - 0.5) continue;
      if (nearPath(k, size + 0.75) || taken(x, z, size + 0.3) || collide(x, z, size, n.y, 2.4, 0.3).hit || Math.abs(floorAt(x, z, n.y + 0.6, 0) - n.y) > 0.4) continue;
      thing(kind, n, new Site(C, x, z, n.yaw + (Math.floor(r() * 4) * Math.PI) / 2, floorAt(x, z, n.y + 0.6, 0)));
      left--;
    }
    // a low wall right across the path, where there's room to go round it: straight over at a run
    for (const pts of n.pave) for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 5.2 || r() < 0.35) continue;
      const x = (ax + bx) / 2;
      const z = (az + bz) / 2;
      const ux = (bx - ax) / L;
      const uz = (bz - az) / L;
      const round = [-1, 1].some((e) => {
        for (const o of [1.7, 2.2]) for (const f of [-1, 0, 1]) {
          const px = x + uz * e * o + ux * f;
          const pz = z - ux * e * o + uz * f;
          const c = n.cell(...n.to(px, pz));
          if (c < 0 || !n.main[c] || collide(px, pz, 0.45, n.y, 1.7, 0.5).hit) return false;
        }
        return true;
      });
      // (and clear to land on, both sides)
      if ([-2.2, -1.6, -1, 1, 1.6, 2.2].some((d) => collide(x + ux * d, z + uz * d, 0.55, n.y, 1.7, 0.4).hit)) continue;
      if (!round || Math.abs(floorAt(x, z, n.y + 0.7, 0) - n.y) > 0.1) continue;
      const s = new Site(C, x, z, Math.atan2(ux, uz), n.y);
      s.box(stone('#d9785f'), 2.1, 0.78, 0.34, 0, 0, 0);
      B.box(pale, 2.3, 0.1, 0.5, 0, 0.78, 0, s.F);
      B.box(neon(n.links[0].color), 1.9, 0.05, 0.04, 0, 0.62, 0.19, s.F);
      B.box(neon(n.links[0].color), 1.9, 0.05, 0.04, 0, 0.62, -0.19, s.F);
      break;
    }
  }
  function thing(kind, n, s) {
    const col = CLOTH[Math.floor(r() * CLOTH.length)];
    if (kind === 'crates') {
      // steps up to a lookout
      const crate = (x, y, z, k, h) => {
        s.box(wood2, k, h, k, x, y, z);
        for (const e of [-1, 1]) B.box(wood, k + 0.04, 0.1, 0.06, x, y + h * 0.5, z + e * (k / 2), s.F), B.box(wood, 0.06, 0.1, k + 0.04, x + e * (k / 2), y + h * 0.5, z, s.F);
      };
      crate(0.35, 0, 0.35, 1.3, 1.2);
      crate(-0.75, 0, 0.5, 0.8, 0.58);
      if (r() < 0.6) crate(0.4, 1.2, 0.4, 0.95, 0.95);
    } else if (kind === 'charpai') {
      // a string bed, stretched tight: it throws you
      for (const x of [-0.95, 0.95]) B.box(wood, 0.11, 0.11, 2, x, 0.46, 0, s.F);
      for (const z of [-0.95, 0.95]) B.box(wood, 1.9, 0.11, 0.11, 0, 0.46, z, s.F);
      for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) B.cyl(matt('#d9483b'), 0.09, 0.07, 0.66, x, 0, z, s.F, 8);
      B.box(matt(col), 1.8, 0.05, 1.8, 0, 0.49, 0, s.F);
      for (let i = -3; i <= 3; i++) B.box(matt('#fff1dc'), 1.82, 0.015, 0.06, 0, 0.545, i * 0.26, s.F);
      B.box(neon('#4dffb0'), 0.5, 0.02, 0.1, 0, 0.56, 0, s.F);
      B.box(neon('#4dffb0'), 0.1, 0.02, 0.5, 0, 0.56, 0, s.F);
      const f = addFloor(s.x, s.z, 2, 2, s.yaw, s.y + 0.55);
      f.bounce = 10.6;
      net.bounces.push({ x: s.x, y: s.y + 0.55, z: s.z, n });
    } else if (kind === 'line') {
      // the washing, block-printed
      for (const x of [-1.15, 1.15]) B.cyl(iron, 0.05, 0.05, 2.3, x, 0, 0, s.F, 6), s.post(0.07, x, 0, 2.3, 0);
      B.bar(rope, [-1.15, 2.2, 0], [1.15, 2.2, 0], 0.02, s.F, 4);
      for (let i = 0; i < 3; i++) B.box(matt(CLOTH[(i + Math.floor(r() * 5)) % CLOTH.length]), 0.66, 1.25 + r() * 0.4, 0.04, -0.74 + i * 0.74, 0.62, 0, s.F);
    } else if (kind === 'wall') {
      s.box(stone('#d9785f'), 2, 0.85, 0.4, 0, 0, 0);
      B.box(pale, 2.2, 0.1, 0.56, 0, 0.85, 0, s.F);
    } else if (kind === 'coop') {
      // a pigeon loft: high enough to pull up onto
      s.box(matt('#4fc4c0'), 1.7, 1.9, 1.1, 0, 0, 0);
      B.box(pale, 1.95, 0.12, 1.35, 0, 1.9, 0, s.F);
      for (const x of [-0.5, 0, 0.5]) for (const y of [0.5, 1.2]) B.box(matt('#2b2230'), 0.3, 0.34, 0.04, x, y, 0.56, s.F), B.box(wood, 0.34, 0.04, 0.16, x, y - 0.05, 0.62, s.F);
    } else {
      // chillies and papads out to dry
      B.box(matt('#fff1dc'), 2, 0.03, 1.5, 0, 0, 0, s.F);
      for (let i = 0; i < 12; i++) B.cyl(matt(i % 3 ? '#d9342b' : '#ffe2a8'), 0.13, 0.13, 0.03, -0.8 + (i % 4) * 0.53, 0.03, -0.5 + Math.floor(i / 4) * 0.5, s.F, 8);
    }
  }
  // people up here too, where there's floor to spare
  const talk = [['kitetug', 'Kite flyer', ['Pull, then let it go. Pull, then let it go.', 'The wind is better up here.', 'You can walk half the city without touching the street.']], ['phone', 'Rooftop regular', ['I never take the stairs any more. Bridges only.', 'That rope drops you right on the next roof.']], ['coffee', 'Neighbour', ['Mind the washing.', 'Sprint at the board and you clear it. Every time.', 'The string beds? Jump on one. You will see.']], ['wave', 'Runner', ['Race you to the last roof.', 'Hold Shift and the edges take care of themselves.']]];
  let who = 0;
  nodes.forEach((n, i) => {
    if (!n.house || n.run || !n.links.length || n.life?.length || i % 2) return;
    for (let t = 0; t < 14; t++) {
      const k = Math.floor(r() * n.main.length);
      const [x, z] = spot(n, k);
      if (!n.main[k] || collide(x, z, 0.7, n.y, 1.7, 0.4).hit || [...n.paved, ...n.swept].some((q) => Math.hypot(...[0, 1].map((e) => spot(n, q)[e] - [x, z][e])) < 1.3) || Math.abs(floorAt(x, z, n.y + 0.5, 0) - n.y) > 0.1) continue;
      const [act, role, lines] = talk[who++ % talk.length];
      C.npc({ x, y: n.y, z, yaw: r() * 6.28, act, role, lines });
      break;
    }
  });

  strolls();

  // ---------- the runs ----------
  net.course = (id) => {
    const plan = net.plans.find((p) => p.id === id);
    return plan && courseOf(plan);
  };
  C.net = net;
  return net;
}
export { addBlock };
