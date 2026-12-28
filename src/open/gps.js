// The way there by road: every road is cut where a slip road joins it, and the shortest way through the
// pieces is found from wherever you are. Also the driving line round a roundabout, for the races.
import { ROADS, NODES, NODE_R, TRACKS } from './plan.js';

const LANE = NODE_R - 7; // the ring you drive on a roundabout
// each road's stops: [node, index]
const stops = new Map(ROADS.map((r) => [r, [...(r.a ? [[r.a, 0]] : []), ...(r.b ? [[r.b, r.s.length - 1]] : [])]]));
for (const r of ROADS) {
  if (!r.slip) continue;
  const e = r.s.at(-1);
  let best = null;
  let bd = 40;
  for (const h of ROADS) if (h.highway) h.s.forEach((p, i) => {
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d < bd) (bd = d), (best = [h, i]);
  });
  if (!best) continue;
  const id = `join${r.id}`;
  stops.get(r).push([id, r.s.length - 1]);
  stops.get(best[0]).push([id, best[1]]);
}
for (const r of ROADS) {
  if (!r.ring) continue;
  if (r.loop) {
    stops.get(r).push([`round${r.id}`, 0], [`round${r.id}`, r.s.length - 1]);
    continue;
  }
  // (every loose end is on something else)
  for (const k of r.a ? [r.s.length - 1] : [0, r.s.length - 1]) {
    const e = r.s[k];
    let best = null;
    let bd = 30;
    for (const h of ROADS) if (h !== r && (h.highway || (h.ring && h.part !== 'link'))) h.s.forEach((p, i) => {
      const d = Math.hypot(p.x - e.x, p.z - e.z);
      if (d < bd) (bd = d), (best = [h, i]);
    });
    if (!best) continue;
    stops.get(r).push([`end${r.id}-${k}`, k]);
    stops.get(best[0]).push([`end${r.id}-${k}`, best[1]]);
  }
}
const links = new Map();
const link = (a, b, r, i, j) => (links.get(a) || links.set(a, []).get(a)).push({ to: b, r, i, j, len: Math.abs(r.s[j].s - r.s[i].s) });
for (const [r, list] of stops) {
  list.sort((a, b) => a[1] - b[1]);
  for (let k = 1; k < list.length; k++) {
    link(list[k - 1][0], list[k][0], r, list[k - 1][1], list[k][1]);
    link(list[k][0], list[k - 1][0], r, list[k][1], list[k - 1][1]);
  }
}
export function onRoad(x, z, y = null) {
  let best = null;
  let bd = Infinity;
  for (const r of ROADS) for (let i = 0; i < r.s.length; i += 2) {
    const p = r.s[i];
    const d = Math.hypot(p.x - x, p.z - z) + (y === null ? (r.raised ? 60 : 0) : Math.abs(p.y - y) * 6);
    if (d < bd) (bd = d), (best = { r, i, d });
  }
  return best;
}
const piece = (r, i, j) => {
  const out = [];
  const e = j >= i ? 1 : -1;
  for (let k = i; k !== j + e; k += e) out.push(r.s[k]);
  return out;
};
// points from here to there along the roads, ending at the spot itself
export function route(x, z, y, tx, tz, ty = null) {
  const A = onRoad(x, z, y);
  const Z = onRoad(tx, tz, ty);
  const near = (q) => {
    const list = stops.get(q.r);
    let k = list.findIndex((s) => s[1] >= q.i);
    if (k < 0) k = list.length;
    return [list[k - 1], list[k]].filter(Boolean);
  };
  const na = near(A);
  const nz = near(Z);
  const D = new Map();
  const from = new Map();
  const open = [];
  for (const [n, i] of na) {
    const d = Math.abs(A.r.s[i].s - A.r.s[A.i].s);
    if (d < (D.get(n) ?? Infinity)) (D.set(n, d), from.set(n, { r: A.r, i: A.i, j: i, prev: null }), open.push(n));
  }
  while (open.length) {
    open.sort((a, b) => D.get(b) - D.get(a));
    const n = open.pop();
    for (const l of links.get(n) || []) {
      const d = D.get(n) + l.len + 12;
      if (d >= (D.get(l.to) ?? Infinity) - 1e-6) continue;
      D.set(l.to, d);
      from.set(l.to, { r: l.r, i: l.i, j: l.j, prev: n });
      if (!open.includes(l.to)) open.push(l.to);
    }
  }
  let best = null;
  let bd = Infinity;
  for (const [n, i] of nz) {
    const d = (D.get(n) ?? Infinity) + Math.abs(Z.r.s[i].s - Z.r.s[Z.i].s);
    if (d < bd) (bd = d), (best = [n, i]);
  }
  let pts;
  if (A.r === Z.r && Math.abs(A.r.s[A.i].s - Z.r.s[Z.i].s) <= bd) pts = piece(A.r, A.i, Z.i);
  else if (best) {
    const parts = [piece(Z.r, best[1], Z.i)];
    for (let n = best[0]; n; ) {
      const f = from.get(n);
      parts.unshift(piece(f.r, f.i, f.j));
      n = f.prev;
    }
    pts = parts.flat();
  } else pts = [];
  return [...pts.map((p) => [p.x, p.z, p.y]), [tx, tz, ty ?? Z.r.s[Z.i].y]];
}

// a race's line along named roads: down the left lane, clockwise round each roundabout on the way.
// Each point: { x, y, z, h, s, half, node } (node: on a roundabout). lane: how far off the middle, 0 for down it
export function line(nodes, close = false, lane = 0.45) {
  const legs = [];
  const seq = close ? [...nodes, nodes[0]] : nodes;
  for (let k = 1; k < seq.length; k++) {
    const r = ROADS.find((q) => (q.a === seq[k - 1] && q.b === seq[k]) || (q.b === seq[k - 1] && q.a === seq[k]));
    const back = r.a !== seq[k - 1];
    const s = back ? [...r.s].reverse() : r.s;
    legs.push(s.filter((p) => [seq[k - 1], seq[k]].every((n) => Math.hypot(p.x - NODES[n][0], p.z - NODES[n][1]) > NODE_R + 6)).map((p) => {
      const tx = back ? -p.tx : p.tx;
      const tz = back ? -p.tz : p.tz;
      const o = r.half * lane;
      return { x: p.x + tz * o, z: p.z - tx * o, y: p.y, half: r.half };
    }));
  }
  const out = [];
  legs.forEach((leg, k) => {
    out.push(...leg);
    const next = legs[k + 1] || (close ? legs[0] : null);
    if (!next) return;
    const [nx, nz] = NODES[seq[k + 1]];
    const a = leg.at(-1);
    const b = next[0];
    const a0 = Math.atan2(a.x - nx, a.z - nz);
    let da = Math.atan2(b.x - nx, b.z - nz) - a0;
    while (da > 0) da -= Math.PI * 2;
    while (da < -Math.PI * 2) da += Math.PI * 2;
    // (keeping left, you go round clockwise seen from above: the angle from +z towards +x falls)
    const n = Math.max(3, Math.round((Math.abs(da) * LANE) / 3));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const edge = Math.min(1, Math.min(t, 1 - t) * 4);
      const R = LANE + (NODE_R + 6 - LANE) * (1 - edge) ** 2 * 0.7;
      out.push({ x: nx + Math.sin(a0 + da * t) * R, z: nz + Math.cos(a0 + da * t) * R, y: a.y + (b.y - a.y) * t, half: 7, node: true });
    }
  });
  let len = 0;
  out.forEach((p, i) => {
    const q = out[Math.max(0, i - 1)];
    const n = out[Math.min(out.length - 1, i + 1)];
    len += Math.hypot(p.x - q.x, p.z - q.z);
    p.s = len;
    p.h = Math.atan2(n.x - q.x, n.z - q.z);
  });
  return out;
}

// a race's line along the ring, the speedway or the strip (TRACKS in plan.js), down the middle of it
export function track(name) {
  const t = TRACKS[name];
  const r = ROADS.find((q) => q.part === t.part);
  const s = r.loop ? r.s.slice(0, -1) : r.s;
  const n = s.length;
  const near = ([x, z]) => s.reduce((m, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(s[m].x - x, s[m].z - z) ? i : m), 0);
  const a = near(t.from);
  const m = t.loop ? n : (((near(t.to) - a) * t.dir + n) % n) + 1;
  const out = [];
  for (let i = 0; i < m; i++) {
    const p = s[(a + i * t.dir + n * 2) % n];
    out.push({ x: p.x, z: p.z, y: p.y, half: r.half, bk: p.bk * t.dir, h: Math.atan2(p.tx * t.dir, p.tz * t.dir), s: 0 });
  }
  for (let i = 1; i < m; i++) out[i].s = out[i - 1].s + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z);
  return out;
}
