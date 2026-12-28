// What can be stood on and what can't be walked through, on every level of the open city: the land,
// roads and flyovers, floors, roofs, stairs and ramps, and walls that stand between two heights (so you
// can walk under a bridge, and jump over a railing).
import { ground, roadsAt, BOUNDS, SEA, coastZ, ISLE, NODES, NODE_R, NODE_Y } from './plan.js';

const CELL = 12;
const key = (i, j) => (i + 500) * 4096 + (j + 500);
const floors = new Map();
const walls = new Map();
const pits = []; // places where the land is cut away: { x, z, hw, hd }
export const STEP = 0.62;
// (while something breakable is being put up, what it adds is noted down, so it can be taken away again)
let grab = null;
export const noting = (list) => {
  const was = grab;
  grab = list;
  return was;
};
const note = (b, floor) => {
  if (!grab) return b;
  grab.push(b);
  if (!floor) b.item = grab.item;
  return b;
};

function spread(map, it, hx, hz) {
  for (let i = Math.floor((it.x - hx) / CELL); i <= Math.floor((it.x + hx) / CELL); i++)
    for (let j = Math.floor((it.z - hz) / CELL); j <= Math.floor((it.z + hz) / CELL); j++) {
      const k = key(i, j);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(it);
    }
}
const at = (map, x, z) => map.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));

// a turned rectangle to stand on, w by d; y is its height, or y(lx, lz, py) for stairs, ramps and pits
export function addFloor(x, z, w, d, yaw, y) {
  const f = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), y: typeof y === 'function' ? 0 : y, fn: typeof y === 'function' ? y : null, on: true };
  const r = Math.hypot(w, d) / 2;
  spread(floors, f, r, r);
  return note(f, true);
}
// something solid between two heights
export function addWall(x, z, w, d, yaw, y0, y1) {
  const b = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), y0, y1, on: true };
  const r = Math.hypot(w, d) / 2 + 1.5;
  spread(walls, b, r, r);
  return note(b);
}
export function addPost(x, z, r, y0, y1) {
  const b = { x, z, r, y0, y1, on: true };
  spread(walls, b, r + 1.5, r + 1.5);
  return note(b);
}
// a round top to stand on
export function addTop(x, z, r, y) {
  return addFloor(x, z, r * 2, r * 2, 0, (lx, lz) => (lx * lx + lz * lz < r * r ? y : null));
}
// solid, with a top you can stand on
export function addBlock(x, z, w, d, yaw, y0, y1) {
  addWall(x, z, w, d, yaw, y0, y1);
  return addFloor(x, z, w, d, yaw, y1);
}
export function addPit(x, z, w, d) {
  pits.push({ x, z, hw: w / 2, hd: d / 2 });
}
export const allPits = pits;
export const wallsNear = (x, z) => at(walls, x, z) || [];

// the highest thing to stand on that isn't above `y` by more than a step
export function floorAt(x, z, y, step = STEP) {
  const most = y + step;
  let best = -50;
  let kind = 'grass';
  let ring = false;
  let pit = false;
  for (const p of pits) if (Math.abs(x - p.x) < p.hw && Math.abs(z - p.z) < p.hd) pit = true;
  if (!pit) best = ground(x, z);
  roadsAt(x, z, (r, ry, d) => {
    const y1 = ry + (d > r.half && !r.raised ? 0.2 : 0.06);
    if (y1 <= most && y1 > best && (r.raised ? d <= r.half + 0.3 : true)) (best = y1), (kind = 'road'), (ring = !!r.ring);
  });
  for (const f of at(floors, x, z) || []) {
    if (!f.on) continue;
    const dx = x - f.x;
    const dz = z - f.z;
    const lx = dx * f.c - dz * f.s;
    const lz = dx * f.s + dz * f.c;
    if (Math.abs(lx) > f.hw || Math.abs(lz) > f.hd) continue;
    const fy = f.fn ? f.fn(lx, lz, most) : f.y;
    if (fy !== null && fy <= most && fy > best) (best = fy), (kind = 'stone'), (ring = false), (floorAt.last = f);
  }
  floorAt.kind = kind;
  floorAt.ring = ring; // (on the outer ring: fast enough to leave the ground over a crest)
  return best;
}

// push a circle of radius r, feet at y and h tall, out of anything solid; returns how it was pushed
const out = { x: 0, z: 0, hit: false, nx: 0, nz: 0 };
export function collide(x, z, r, y, h = 1.7, knee = 0.5) {
  out.hit = false;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const b of at(walls, x, z) || []) {
      if (!b.on || b.y1 < y + knee || b.y0 > y + h || (b.soft && knee < 0.3)) continue; // (a roof's railing: leapt over)
      const dx = x - b.x;
      const dz = z - b.z;
      let nx;
      let nz;
      let push;
      if (b.r !== undefined) {
        const d = Math.hypot(dx, dz) || 1e-5;
        push = b.r + r - d;
        if (push <= 0) continue;
        nx = dx / d;
        nz = dz / d;
      } else {
        const lx = dx * b.c - dz * b.s;
        const lz = dx * b.s + dz * b.c;
        const qx = Math.max(-b.hw, Math.min(b.hw, lx));
        const qz = Math.max(-b.hd, Math.min(b.hd, lz));
        let ox = lx - qx;
        let oz = lz - qz;
        const d = Math.hypot(ox, oz);
        if (d >= r) continue;
        if (d > 1e-5) (ox /= d), (oz /= d), (push = r - d);
        else {
          // right inside: out by the nearest face
          const ex = b.hw - Math.abs(lx);
          const ez = b.hd - Math.abs(lz);
          if (ex < ez) (ox = Math.sign(lx) || 1), (oz = 0), (push = ex + r);
          else (ox = 0), (oz = Math.sign(lz) || 1), (push = ez + r);
        }
        nx = ox * b.c + oz * b.s;
        nz = -ox * b.s + oz * b.c;
      }
      x += nx * push;
      z += nz * push;
      out.hit = moved = true;
      out.nx = nx;
      out.nz = nz;
      out.wall = b;
    }
    if (!moved) break;
  }
  out.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, x));
  out.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, z));
  return out;
}
// is this point inside something solid (for the camera)?
export function inside(x, y, z) {
  for (const b of at(walls, x, z) || []) {
    if (!b.on || b.soft || b.clear || y < b.y0 || y > b.y1) continue;
    const dx = x - b.x;
    const dz = z - b.z;
    if (b.r !== undefined ? Math.hypot(dx, dz) < b.r + 0.2 : Math.abs(dx * b.c - dz * b.s) < b.hw + 0.25 && Math.abs(dx * b.s + dz * b.c) < b.hd + 0.25) return true;
  }
  return false;
}
export const inWater = (x, z, y) => y < SEA - 0.1 && ground(x, z) < SEA - 0.5;
export const surface = (x, z) => (floorAt.kind !== 'grass' ? 'road' : coastZ(x) - z < 22 || Math.hypot(x - ISLE.x, z - ISLE.z) < ISLE.r + 10 ? 'sand' : 'grass');

// roundabouts are roads too
for (const [k, [x, z]] of Object.entries(NODES)) addFloor(x, z, NODE_R * 2, NODE_R * 2, 0, (lx, lz) => (lx * lx + lz * lz < NODE_R * NODE_R ? NODE_Y[k] + 0.08 : null));
// … with a pavement round each, but for where the roads come in
const onRoad = (x, z) => {
  let on = false;
  roadsAt(x, z, (r, y, d) => (on ||= d < r.half + 0.6));
  return on;
};
for (const [k, [x, z]] of Object.entries(NODES)) addFloor(x, z, NODE_R * 2 + 4.6, NODE_R * 2 + 4.6, 0, (lx, lz) => {
  const q = lx * lx + lz * lz;
  return q >= NODE_R * NODE_R && q < (NODE_R + 2.3) ** 2 && !onRoad(x + lx, z + lz) ? NODE_Y[k] + 0.19 : null;
});

// is there a floor between two heights here (a ceiling, seen from below)?
export function slabBetween(x, z, y0, y1) {
  for (const f of at(floors, x, z) || []) {
    if (!f.on || f.fn || f.y <= y0 || f.y > y1) continue;
    const dx = x - f.x;
    const dz = z - f.z;
    if (Math.abs(dx * f.c - dz * f.s) < f.hw && Math.abs(dx * f.s + dz * f.c) < f.hd) return true;
  }
  let deck = false;
  roadsAt(x, z, (r, ry, d) => {
    if (d < r.half && ry > y0 && ry - 1 < y1 && ry - ground(x, z) > 2.5) deck = true;
  });
  return deck;
}
