// Floors above the ground: the Pink City island's skyway, its ramps, the tower podiums and the
// bridges between them. Where you stand is the highest floor you can step onto from where your
// feet were (so you drive up a ramp, and under a bridge), and railings, ramp sides and podium walls
// keep you from walking off or into them. With no floors registered (the earlier island) this is
// exactly walkY.
import { walkY } from './world.js';
import { insideBuilding } from './solids.js';

// each floor: { at(x, z, prevY) -> height or null (a spiral, which passes over itself, gives the turn
// nearest prevY), solid: true when it's built up from the ground (a ramp, a podium) rather than
// standing on legs (the skyway, a bridge) }
export const FLOORS = [];
const STEP = 0.6;
let hit = null;
// solid drums standing on them (the towers' cores), for the camera: { x, z, r, y0, y1 }
export const CORES = [];

// the height of the floor under (x, z) for someone whose feet were at prevY
export function levelY(x, z, prevY) {
  const g = walkY(x, z);
  hit = null;
  if (!FLOORS.length || prevY === undefined || prevY === null) return g;
  let y = g;
  for (const f of FLOORS) {
    const fy = f.at(x, z, prevY);
    if (fy === null || fy <= y || fy > prevY + STEP) continue;
    y = fy;
    hit = f;
  }
  return y;
}

// up on a floor, clear of the ground's own things (people, trees, posts)?
export function aloft(x, z, y) {
  return FLOORS.length > 0 && y - walkY(x, z) > 2;
}

// how high your feet have to be above a floor to clear its railing: a good jump does it
const RAIL_TOP = 0.8;

// would a step from (cx, cz) to (nx, nz), feet at prevY, go over a railing or into a wall?
export function blockedMove(cx, cz, nx, nz, prevY) {
  if (!FLOORS.length || prevY === undefined || prevY === null) return false;
  const yc = levelY(cx, cz, prevY);
  const on = hit !== null;
  const yn = levelY(nx, nz, prevY);
  if (on && yc - yn > STEP && prevY < yc + RAIL_TOP) return true;
  const gn = walkY(nx, nz);
  // the side of a jump ramp, a high plinth: you don't pop up onto it, you jump
  if (!on && gn > prevY + 0.75 && gn - walkY(cx, cz) > 0.75) return true;
  for (const f of FLOORS) {
    if (!f.solid) continue;
    const fy = f.at(nx, nz, prevY);
    if (fy === null || fy <= prevY + STEP || fy <= gn + STEP) continue;
    // (already inside it somehow: you can always walk out)
    const here = f.at(cx, cz, prevY);
    if (here === null || here <= prevY + STEP) return true;
  }
  return false;
}

// is (x, y, z) inside a deck's slab, a ramp, a podium or a tower's core?
function buried(x, y, z) {
  for (const c of CORES) if (y > c.y0 && y < c.y1 && Math.hypot(x - c.x, z - c.z) < c.r) return true;
  for (const f of FLOORS) {
    // (the prevY that lets a spiral answer with any turn up to 1.5 m overhead)
    const top = f.at(x, z, y + 0.9);
    if (top !== null && y < top + 0.3 && (f.solid || y > top - 1.5)) return true;
  }
  return false;
}

// keep a camera at `pos`, looking at `look`, from going through any of that: pulls it in along the
// line of sight to just short of whatever comes between (a deck overhead, a tower)
export function clearSight(look, pos) {
  if (!FLOORS.length) return false;
  const dx = pos.x - look.x;
  const dy = pos.y - look.y;
  const dz = pos.z - look.z;
  const L = Math.hypot(dx, dy, dz);
  if (L < 0.5) return false;
  const inDeck = buried(look.x, look.y, look.z);
  const n = Math.ceil(L / 0.4);
  // buildings: only what's thick enough to hide you, or has the camera itself inside; a lamp post or a
  // pillar going by shouldn't make it jump
  let run = -1;
  let out = !insideBuilding(look.x, look.y, look.z);
  let hitAt = -1;
  for (let i = 1; i <= n && hitAt < 0; i++) {
    const u = i / n;
    const x = look.x + dx * u;
    const y = look.y + dy * u;
    const z = look.z + dz * u;
    if (!inDeck && buried(x, y, z)) hitAt = i;
    else if (!insideBuilding(x, y, z)) (run = -1), (out = true);
    else if (out) {
      if (run < 0) run = i;
      if (((i - run + 1) * L) / n >= 1.8 || i === n) hitAt = run;
    }
  }
  if (hitAt < 0) return false;
  const k = Math.max(0.8, (hitAt - 1) * (L / n) - 0.3) / L;
  pos.x = look.x + dx * k;
  pos.y = look.y + dy * k;
  pos.z = look.z + dz * k;
  return true;
}

// the same step, sliding along whatever's in the way: the point you end up at. With `r`, the room a
// body needs, you stop that far short of it.
const ROUND = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.55];
export function slideMove(cx, cz, nx, nz, prevY, out, r = 0) {
  if (!FLOORS.length) return ((out.x = nx), (out.z = nz), false);
  const len = Math.hypot(nx - cx, nz - cz);
  const way = Math.atan2(nx - cx, nz - cz);
  const shut = (w) => {
    const s = Math.sin(w);
    const c = Math.cos(w);
    return blockedMove(cx, cz, cx + s * len, cz + c * len, prevY) || (r > 0 && len > 1e-5 && blockedMove(cx, cz, cx + s * (len + r), cz + c * (len + r), prevY));
  };
  if (!shut(way)) return ((out.x = nx), (out.z = nz), false);
  // turned further and further to either side until there's a way along it (a curved railing runs at
  // any angle, so trying only east-west and north-south would stop you dead)
  for (const a of ROUND)
    for (const k of [1, -1]) {
      if (shut(way + k * a)) continue;
      const step = len * Math.max(0.12, Math.cos(a));
      out.x = cx + Math.sin(way + k * a) * step;
      out.z = cz + Math.cos(way + k * a) * step;
      return true;
    }
  out.x = cx;
  out.z = cz;
  return true;
}
