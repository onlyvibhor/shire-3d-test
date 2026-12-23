// Floors above the ground: the Pink City island's skyway, its ramps, the tower podiums and the
// bridges between them. Where you stand is the highest floor you can step onto from where your
// feet were (so you drive up a ramp, and under a bridge), and railings, ramp sides and podium walls
// keep you from walking off or into them. With no floors registered (the earlier island) this is
// exactly walkY.
import { walkY } from './world.js';

// each floor: { at(x, z, prevY) -> height or null (a spiral, which passes over itself, gives the turn
// nearest prevY), solid: true when it's built up from the ground (a ramp, a podium) rather than
// standing on legs (the skyway, a bridge) }
export const FLOORS = [];
const STEP = 0.6;
let hit = null;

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

// would a step from (cx, cz) to (nx, nz), feet at prevY, go over a railing or into a wall?
export function blockedMove(cx, cz, nx, nz, prevY) {
  if (!FLOORS.length || prevY === undefined || prevY === null) return false;
  const yc = levelY(cx, cz, prevY);
  const on = hit !== null;
  const yn = levelY(nx, nz, prevY);
  if (on && yc - yn > STEP) return true;
  const gn = walkY(nx, nz);
  for (const f of FLOORS) {
    if (!f.solid) continue;
    const fy = f.at(nx, nz, prevY);
    if (fy !== null && fy > prevY + STEP && fy > gn + STEP) return true;
  }
  return false;
}

// the same step, sliding along whatever's in the way: the point you end up at
export function slideMove(cx, cz, nx, nz, prevY, out) {
  if (!blockedMove(cx, cz, nx, nz, prevY)) return ((out.x = nx), (out.z = nz), false);
  if (!blockedMove(cx, cz, nx, cz, prevY)) return ((out.x = nx), (out.z = cz), true);
  if (!blockedMove(cx, cz, cx, nz, prevY)) return ((out.x = cx), (out.z = nz), true);
  out.x = cx;
  out.z = cz;
  return true;
}
