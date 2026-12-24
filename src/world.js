import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HAMLETS, LAB, HOME, FUN, AIHUB, HALL } from './data.js';
import { windMaterial, canvasTexture } from './materials.js';
import { PINK } from './lookmode.js';

// ---------- Layout ----------

export const HAMLET_RADIUS = 72;
export const WORLD_RADIUS = 175;
export const WATER_LEVEL = -1.0;
export const ROAD_HALF = 2.6;

// ---------- Master plan ----------
// The jamun tree is the origin: Creative Direction & Culture. Six spokes leave it on a hexagon:
// four departments (Brand, Product Launches, Social, Mentorship) and, on the two remaining
// corners, the AI Lab (west) and the Hall of Fame (east), each just past its corner so the spoke
// and ring road meet in a forecourt at its gate. Secondary places take the pockets between the
// spokes: the Playground on the lively side by Social, Home in the quiet pocket between the AI
// Lab and Brand, clear of the bazaar street on the ring road.
export const PLAN = {
  departments: { brand: 75, pmm: 70, product: 66, social: 76, mentorship: 70, design: 66 },
  // the Pink City island (?look=pink) sets every department this much further out, for longer avenues
  // and more room between the places; the sky rail, the ring of hills and the hill boards follow
  spread: PINK ? 70 : 0, // spread across the bigger island: long drives between them
  // ...and the island itself is this much bigger all round, with room on the hills for the skyline
  grow: PINK ? 150 : 0, // about four times the land: room to drive
  zones: { fun: [60, 43], home: [240, 42] }, // degrees, metres
  // places built on an empty corner of the hexagon, this far past the corner
  corners: { ai: ['design', 15], awards: ['product', 14] },
  // half-widths: main spokes from the tree, the ring road between departments, lanes to places
  roads: { spoke: 2.3, ring: PINK ? 1.9 : 1.85, lane: 1.35 },
  // between the plazas the spokes and the ring road open into avenues: a carriageway for scooters and
  // bicycles in the middle, a planted verge each side (trees in guards, marigolds), then a footpath.
  // They narrow back to the plain road this far from the tree and from each department, so the
  // gateways and plazas keep their approach.
  street: {
    // (the Pink City island's carry cars, two lanes each: wider carriageways)
    spoke: { carriage: PINK ? 3.2 : 2.3, verge: 1.0, foot: 1.7 },
    ring: { carriage: PINK ? 3.0 : 1.9, verge: 0.9, foot: 1.5 },
    fromTree: 19, // clear of the sculptures, fingerposts and boards round the tree
    fromPlaza: 20, // the ring road
    fromGate: 24, // the spokes: clear of each department's gateway and its approach lanterns
  },
};
// where people walk and ride across a street of this kind: the middle of the footpath, and a riding
// line on the left of the carriageway (traffic keeps left)
export const streetHalf = (kind) => { const s = PLAN.street[kind]; return s.carriage + s.verge + s.foot; };
export const FOOT = { spoke: PLAN.street.spoke.carriage + PLAN.street.spoke.verge + PLAN.street.spoke.foot / 2, ring: PLAN.street.ring.carriage + PLAN.street.ring.verge + PLAN.street.ring.foot / 2 };
export const RIDE = { spoke: 1.15, ring: 0.95 };

HAMLETS.forEach((h, i) => {
  const a = -Math.PI / 2 + (i / HAMLETS.length) * Math.PI * 2;
  const r = (PLAN.departments[h.id] ?? HAMLET_RADIUS) + PLAN.spread;
  h.angle = a;
  h.x = Math.cos(a) * r;
  h.z = Math.sin(a) * r;
});

const pondAngle = (HAMLETS[0].angle + HAMLETS[1].angle) / 2;
// r is the open water; the bank runs out to POND.bank, where it meets the meadow
export const POND = { x: Math.cos(pondAngle) * 44, z: Math.sin(pondAngle) * 44, r: 7.4, bank: 10 };
LAB.angle = pondAngle;
LAB.x = Math.cos(pondAngle) * 25;
LAB.z = Math.sin(pondAngle) * 25;

// Home and the Playground sit inside the ring, between spokes.
for (const place of [FUN, HOME]) {
  const [deg, r] = PLAN.zones[place.id];
  const a = THREE.MathUtils.degToRad(deg);
  place.angle = a;
  place.x = Math.cos(a) * r;
  place.z = Math.sin(a) * r;
}
// The AI Lab and the Hall of Fame stand on the hexagon's empty corners, facing the tree.
for (const place of [AIHUB, HALL]) {
  const [slot, past] = PLAN.corners[place.id];
  const h = HAMLETS.find((s) => s.id === slot);
  place.corner = h;
  place.angle = h.angle;
  place.x = Math.cos(h.angle) * (Math.hypot(h.x, h.z) + past);
  place.z = Math.sin(h.angle) * (Math.hypot(h.x, h.z) + past);
  place.facing = Math.atan2(h.x - place.x, h.z - place.z);
}
export const ZONES = [HOME, FUN, AIHUB, HALL];

// Jaipur on the island: Jantar Mantar in the free slot between the Lab and the Playhouse,
// and the old-city bazaar along the ring road between Mentorship and the AI Lab.
export const JANTAR = { x: 40, z: 0, r: 13 };
// (Pink City island) the bazaar street's cross-section: carriageway half-width, then a footway
export const BAZAAR_STREET = { carriage: 2.6, foot: 1.7, walk: 3.5 };
export const BAZAAR = (() => {
  const a = HAMLETS[4];
  const b = HAMLETS[5];
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  const u = (L / 2 - 16) / L;
  return { ax: a.x + (b.x - a.x) * u, az: a.z + (b.z - a.z) * u, bx: b.x - (b.x - a.x) * u, bz: b.z - (b.z - a.z) * u, side: -1 };
})();

// Every path is [ax, az, bx, bz, halfWidth, kind]: spokes from the tree, the ring road, lanes.
export const PATHS = [];
// a road from a to b: plain for `plainA` metres at a's end and `plainB` at b's, an avenue between
// (avenues are part of the Pink City island, ?look=pink; the earlier island keeps its plain roads)
function road(ax, az, bx, bz, kind, plainA, plainB, avenue = true) {
  const L = Math.hypot(bx - ax, bz - az);
  const at = (d) => [ax + ((bx - ax) * d) / L, az + ((bz - az) * d) / L];
  if (!PINK || !avenue || L - plainA - plainB < 12) {
    PATHS.push([ax, az, bx, bz, PLAN.roads[kind], kind]);
    return;
  }
  const [p0x, p0z] = at(plainA);
  const [p1x, p1z] = at(L - plainB);
  PATHS.push([ax, az, p0x, p0z, PLAN.roads[kind], kind]);
  const seg = [p0x, p0z, p1x, p1z, streetHalf(kind), kind];
  seg.street = PLAN.street[kind];
  PATHS.push(seg);
  PATHS.push([p1x, p1z, bx, bz, PLAN.roads[kind], kind]);
}
HAMLETS.forEach((h, i) => {
  const n = HAMLETS[(i + 1) % HAMLETS.length];
  const S = PLAN.street;
  road(0, 0, h.x, h.z, 'spoke', S.fromTree, S.fromGate);
  // the ring road between Mentorship and the AI Lab is the bazaar street: a market lane (on the Pink
  // City island a market street for cars too: a wider carriageway between footways, shops behind)
  if (i === 4 && PINK) bazaarStreet(h, n, S.fromPlaza);
  else road(h.x, h.z, n.x, n.z, 'ring', S.fromPlaza, S.fromPlaza, i !== 4);
});
function bazaarStreet(a, b, plain) {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  const at = (d) => [a.x + ((b.x - a.x) * d) / L, a.z + ((b.z - a.z) * d) / L];
  const [p0x, p0z] = at(plain);
  const [p1x, p1z] = at(L - plain);
  PATHS.push([a.x, a.z, p0x, p0z, PLAN.roads.ring, 'ring']);
  const seg = [p0x, p0z, p1x, p1z, BAZAAR_STREET.carriage, 'ring'];
  seg.bazaar = BAZAAR_STREET;
  PATHS.push(seg);
  PATHS.push([p1x, p1z, b.x, b.z, PLAN.roads.ring, 'ring']);
}
export const STREETS = PATHS.filter((p) => p.street);

// (Pink City island) the inner roads carry cars. A roundabout circles the tree's deck, and at each
// department a slip road leaves the spoke's avenue for the ring road on either side, so cars turn
// before the plaza. Through the bazaar between Mentorship and the AI Lab they crawl (DRIVE_SLOW).
// DRIVES are the cars' loops, as [x, z, lane offset to the left] key points; city traffic smooths
// and follows them. Traffic keeps left and goes round the roundabout clockwise (seen from above).
export const ROUNDABOUT = PINK ? { r: 9.6, half: 1.7 } : null;
export const DRIVES = [];
export const DRIVE_SLOW = [];
if (PINK) {
  const RB = ROUNDABOUT;
  const TAU = Math.PI * 2;
  const n = 36;
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU;
    const a1 = ((k + 1) / n) * TAU;
    const seg = [Math.cos(a0) * RB.r, Math.sin(a0) * RB.r, Math.cos(a1) * RB.r, Math.sin(a1) * RB.r, RB.half, 'spoke'];
    seg.drive = 'round';
    PATHS.push(seg);
  }
  const N = HAMLETS.length;
  {
    // the bazaar, its gates and a little either side: walking pace
    const { ax, az, bx, bz } = BAZAAR;
    const l = Math.hypot(bx - ax, bz - az);
    const ex = ((bx - ax) / l) * 9;
    const ez = ((bz - az) / l) * 9;
    DRIVE_SLOW.push({ seg: [ax - ex, az - ez, bx + ex, bz + ez], pad: 5, v: 4.5 });
  }
  const toward = (a, b, d) => {
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    return [a.x + ((b.x - a.x) / l) * d, a.z + ((b.z - a.z) / l) * d];
  };
  const O = { x: 0, z: 0 };
  const P = HAMLETS.map((h) => toward(h, O, 46)); // well short of the gate and its signs
  const Qm = HAMLETS.map((h, i) => toward(h, HAMLETS[(i + N - 1) % N], 22));
  const Qp = HAMLETS.map((h, i) => toward(h, HAMLETS[(i + 1) % N], 22));
  const link = (a, b) => {
    const seg = [a[0], a[1], b[0], b[1], 3.0, 'ring'];
    seg.drive = 'link';
    PATHS.push(seg);
  };
  HAMLETS.forEach((h, i) => {
    link(P[i], Qp[i]);
    link(P[i], Qm[i]);
  });
  // keep-left line on the avenues and slip roads: the inner half of the lane, so bicycles and
  // scooters have the outer edge (LINES)
  const AV = 1.2;
  const IN = 1.1; // ...and on the plain spoke by the tree
  const sp = (i, r, off) => [Math.cos(HAMLETS[i].angle) * r, Math.sin(HAMLETS[i].angle) * r, off];
  const arc = (from, to) => {
    // clockwise from above is increasing angle
    let b = to;
    while (b <= from) b += TAU;
    const out = [];
    for (let a = from + 0.2; a < b - 0.15; a += 0.17) out.push([Math.cos(a) * RB.r, Math.sin(a) * RB.r, 0]);
    return out;
  };
  const outSpoke = (i) => [sp(i, 13, IN), sp(i, PLAN.street.fromTree + 1, AV), [...P[i], AV]];
  const inSpoke = (i) => [[...P[i], AV], sp(i, PLAN.street.fromTree + 1, AV), sp(i, 13, IN)];
  // round the whole hexagon, both ways, through the bazaar: at each department off the ring road
  // onto the spoke and straight back onto the ring road beyond
  for (const dir of [1, -1]) {
    const pts = [];
    for (let k = 0; k < N; k++) {
      const i = dir > 0 ? k : (N - k) % N;
      if (dir > 0) pts.push([...Qm[i], AV], [...P[i], AV], [...Qp[i], AV]);
      else pts.push([...Qp[i], AV], [...P[i], AV], [...Qm[i], AV]);
    }
    DRIVES.push({ name: 'the hexagon', pts, cars: 3 });
  }
  // petals: out along one spoke, back along the ring road to the next department down, in along its
  // spoke, and a sixth of the way round the roundabout to where you started
  HAMLETS.forEach((h, i) => {
    const j = (i + 1) % N;
    const pts = [...outSpoke(j), [...Qm[j], AV], [...Qp[i], AV], ...inSpoke(i), ...arc(HAMLETS[i].angle, HAMLETS[j].angle)];
    DRIVES.push({ name: 'the inner roads', pts, cars: 1 });
  });
}
// Branch paths from the nearest spoke into each inner zone, keeping the centre plaza clear.
for (const [z, i, r, edge] of [[FUN, 2, 32, 11], [HOME, 5, 32, 11], [LAB, 1, 19, 7.4]]) {
  const a = HAMLETS[i].angle;
  const sx = Math.cos(a) * r;
  const sz = Math.sin(a) * r;
  const dx = z.x - sx;
  const dz = z.z - sz;
  const l = Math.hypot(dx, dz);
  PATHS.push([sx, sz, z.x - (dx / l) * edge, z.z - (dz / l) * edge, PLAN.roads.lane, 'lane']);
  // each place's front turns to where its lane arrives from, not blindly to the tree
  z.facing = Math.atan2(sx - z.x, sz - z.z);
  z.laneFrom = [sx, sz];
}
// the corner places: a short lane from the corner's forecourt to the gate
for (const z of [AIHUB, HALL]) {
  const h = z.corner;
  const l = Math.hypot(z.x - h.x, z.z - h.z);
  PATHS.push([h.x, h.z, z.x - ((z.x - h.x) / l) * 11, z.z - ((z.z - h.z) / l) * 11, PLAN.roads.lane, 'lane']);
  z.laneFrom = [h.x, h.z];
}
// on (or within pad of) a road only the cars use: the roundabout and the slip roads (Pink City island)
export function onDrive(x, z, pad = 0) {
  if (!DRIVES.length) return false;
  for (const s of PATHS) if (s.drive && distToSegment(x, z, s) < s[4] + pad) return true;
  return false;
}
export function distToSegment(px, pz, [ax, az, bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
// Distance to the nearest path, measured so that ROAD_HALF is that path's edge whatever its
// width: anything comparing against ROAD_HALF keeps meaning "on the road" / "beside the road".
export function distToPath(x, z) {
  let d = Infinity;
  for (const s of PATHS) d = Math.min(d, distToSegment(x, z, s) - (s[4] ?? ROAD_HALF) + ROAD_HALF);
  return d;
}

// ---------- Height field ----------

export const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// The island's coastline radius at a given angle.
export const SEA_LEVEL = -1.0;
export function coastR(a) {
  return 152 + PLAN.grow + 9 * Math.sin(3 * a + 1) + 6 * Math.sin(5 * a + 0.4) + 3 * Math.sin(9 * a);
}

function rawHeight(x, z) {
  let h =
    2.0 * Math.sin(x * 0.035) * Math.cos(z * 0.03) +
    1.3 * Math.sin(x * 0.07 + 1.3) * Math.sin(z * 0.06 + 0.7) +
    0.45 * Math.sin(x * 0.15 + z * 0.11);
  const r = Math.hypot(x, z);
  const a = Math.atan2(z, x);
  const R = coastR(a);
  h += 6 * Math.exp(-(r * r) / (2 * 22 * 22)); // the Party Tree hill
  // A ring of rolling green hills, easing down to the beaches.
  // (Pink City island) the hills roll between the tree and the departments, which stand out on the
  // broad terrace with the new city
  const ring = (PLAN.grow ? smooth(56, 78, r) : smooth(92 + PLAN.spread * 0.8, 118 + PLAN.spread * 0.4, r)) * (1 - smooth(R - 30, R - 12, r));
  // (Pink City island) past the hills the ground eases into a broad, gentle terrace for the new city
  const T0 = PLAN.grow ? 96 : 126;
  const terrace = PLAN.grow ? 1 - 0.75 * smooth(T0, T0 + 16, r) : 1;
  h += ring * terrace * (6 + 4 * Math.sin(a * 5 + 1.2) + 3 * Math.sin(x * 0.045) * Math.cos(z * 0.05));
  if (PLAN.grow) h += smooth(T0, T0 + 16, r) * (1 - smooth(R - 30, R - 12, r)) * 3.2;
  h += 2.5; // keep the inland meadows comfortably above the sea
  // Beach, then the sea floor.
  // (the Pink City island has a broad beach to ride along)
  const coast = smooth(R - (PLAN.grow ? 24 : 14), R + 16, r);
  h = THREE.MathUtils.lerp(h, -10, coast);
  return h;
}

const CENTER_LEVEL = rawHeight(0, 0);
// Small level pads for things built on the Party Tree hill (the café and the video wall).
export const PADS = [
  { x: 16.5, z: 0, r: 6 },
  { x: Math.cos((120 * Math.PI) / 180) * 15.5, z: Math.sin((120 * Math.PI) / 180) * 15.5, r: 4.5 },
].map((p) => ({ ...p, y: rawHeight(p.x, p.z) }));
HAMLETS.forEach((h) => (h.y = rawHeight(h.x, h.z)));
LAB.y = rawHeight(LAB.x, LAB.z);
for (const z of ZONES) z.y = rawHeight(z.x, z.z);
// a corner's forecourt is part of the place on it: one level for both, so its paving lies on the ground
for (const z of [AIHUB, HALL]) z.corner.y = z.y;
JANTAR.y = rawHeight(JANTAR.x, JANTAR.z);
// (Pink City island) the places that give the open land a purpose: inside the ring road a stepwell
// and a Mughal garden, outside it a lake palace, a stunt park and a palace of winds on the bazaar
// avenue. Each sits on its own level ground; the lake and the stepwell are dug in.
const polar = (deg, r, extra) => ({ x: Math.cos((deg * Math.PI) / 180) * r, z: Math.sin((deg * Math.PI) / 180) * r, deg, ...extra });
export const QUARTERS = PINK
  ? {
      stepwell: polar(120, 66, { half: 9.5, flat: 15, depth: 6.5 }),
      garden: polar(180, 63, { half: 14, flat: 20 }),
      lake: polar(313, 156, { r: 19, flat: 27 }),
      stunt: polar(72, 160, { r: 22, flat: 27 }),
      hawa: polar(188, 158, { r: 14, flat: 18 }),
      theatre: polar(306, 69, { r: 12, flat: 14 }),
      kites: polar(54, 146, { r: 11, flat: 15 }),
      grove: polar(288, 153, { r: 13, flat: 15 }),
    }
  : null;
if (QUARTERS) for (const q of Object.values(QUARTERS)) q.y = rawHeight(q.x, q.z);

// the terrain before any place levels it: the hill, the plaza round the tree and the café pads
function preLevel(x, z) {
  let h = rawHeight(x, z);
  h = THREE.MathUtils.lerp(CENTER_LEVEL, h, smooth(9, 17, Math.hypot(x, z)));
  for (const p of PADS) h = THREE.MathUtils.lerp(p.y, h, smooth(p.r, p.r + 5, Math.hypot(x - p.x, z - p.z)));
  return h;
}
// The bazaar street is level from side to side (it still follows the hill along its length), so the
// shopfronts on its edge stand on flat ground instead of half-buried in a cross-slope. The places
// at either end level their own ground on top of it.
function bazaarLevel(x, z, h) {
  const { ax, az, bx, bz } = BAZAAR;
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  const cx = ax + dx * t;
  const cz = az + dz * t;
  const d = Math.hypot(x - cx, z - cz);
  if (d > 17) return h;
  return THREE.MathUtils.lerp(preLevel(cx, cz), h, smooth(11.5, 17, d));
}

function baseHeight(x, z) {
  let h = bazaarLevel(x, z, preLevel(x, z));
  for (const hm of HAMLETS) h = THREE.MathUtils.lerp(hm.y, h, smooth(16, 28, Math.hypot(x - hm.x, z - hm.z)));
  h = THREE.MathUtils.lerp(LAB.y, h, smooth(9, 14, Math.hypot(x - LAB.x, z - LAB.z)));
  // the corner places have their beds, benches and billboards round them: a wider level setting
  for (const zn of ZONES) h = zn.corner ? THREE.MathUtils.lerp(zn.y, h, smooth(22, 30, Math.hypot(x - zn.x, z - zn.z))) : THREE.MathUtils.lerp(zn.y, h, smooth(14, 22, Math.hypot(x - zn.x, z - zn.z)));
  h = THREE.MathUtils.lerp(JANTAR.y, h, smooth(JANTAR.r + 1, JANTAR.r + 8, Math.hypot(x - JANTAR.x, z - JANTAR.z)));
  if (QUARTERS) {
    for (const q of Object.values(QUARTERS)) {
      const d = Math.hypot(x - q.x, z - q.z);
      if (d < q.flat + 10) h = THREE.MathUtils.lerp(q.y, h, smooth(q.flat, q.flat + 10, d));
    }
    // the lake's bowl, and the stepwell's square pit (its steps are built on top)
    const L = QUARTERS.lake;
    const dl = Math.hypot(x - L.x, z - L.z);
    if (dl < L.r + 1) h -= 2.6 * (1 - smooth(L.r - 4, L.r + 1, dl));
    const W = QUARTERS.stepwell;
    const c = Math.cos(-(W.deg * Math.PI) / 180);
    const sn = Math.sin(-(W.deg * Math.PI) / 180);
    const lx = Math.abs((x - W.x) * c - (z - W.z) * sn);
    const lz = Math.abs((x - W.x) * sn + (z - W.z) * c);
    if (lx < W.half + 1.2 && lz < W.half + 1.2) h -= (W.depth + 1) * (1 - smooth(W.half - 0.3, W.half + 1.2, Math.max(lx, lz)));
  }
  return h;
}

// The pond sits on a level terrace (POND.y) with its water a little below. The terrain itself is
// scooped out well under the bank, and the bank and water are their own fine meshes on top, so
// the shore is a clean circle instead of the terrain grid's 2.5 m steps.
{
  let sum = 0;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    sum += baseHeight(POND.x + Math.cos(a) * (POND.bank + 2), POND.z + Math.sin(a) * (POND.bank + 2));
  }
  POND.y = sum / 16;
  POND.water = POND.y - 0.45;
  // the ghat steps face the Lab and the island centre
  POND.ghat = Math.atan2(-POND.z, -POND.x);
}
const GHAT_HALF = 2.4;
const GHAT_IN = POND.r - 0.4;
const GHAT_OUT = POND.bank - 0.3;
// meadow level on the terrace (before the scoop); the Lab's own pad next door keeps its level
function terrace(x, z, d) {
  const w = (1 - smooth(POND.bank - 1, POND.bank + 4.5, d)) * smooth(9.4, 11.5, Math.hypot(x - LAB.x, z - LAB.z));
  return THREE.MathUtils.lerp(baseHeight(x, z), POND.y, w);
}
// height of the bank (and the ghat steps) at a point, or -Infinity off the pond's ground
export function pondBank(x, z) {
  const dx = x - POND.x;
  const dz = z - POND.z;
  const d = Math.hypot(dx, dz);
  if (d > POND.bank + 0.5) return -Infinity;
  const top = terrace(x, z, d) + 0.03;
  const t = smooth(POND.r - 0.5, POND.bank - 1.5, d);
  let y = THREE.MathUtils.lerp(POND.water - 0.35, top, Math.pow(t, 0.7));
  const ga = Math.cos(POND.ghat);
  const gb = Math.sin(POND.ghat);
  const along = dx * ga + dz * gb;
  const side = -dx * gb + dz * ga;
  if (Math.abs(side) < GHAT_HALF && along > GHAT_IN && along < GHAT_OUT) {
    // steps down to the water, from the bank's top at the Lab's side
    const { n, top: t0, low } = ghatSteps();
    const k = Math.min(n - 1, Math.floor(((GHAT_OUT - along) / (GHAT_OUT - GHAT_IN)) * n));
    y = t0 - (k * (t0 - low)) / (n - 1);
  }
  return y;
}
// the ghat's flight: its top step is level with the bank where it meets the Lab's terrace (which
// stands higher than the pond), its bottom step just above the water, about 22 cm a step
let STEPS = null;
function ghatSteps() {
  if (STEPS) return STEPS;
  const x = POND.x + Math.cos(POND.ghat) * GHAT_OUT;
  const z = POND.z + Math.sin(POND.ghat) * GHAT_OUT;
  const top = terrace(x, z, GHAT_OUT) + 0.03;
  const low = POND.y - 0.48;
  const n = Math.max(4, Math.min(10, Math.round((top - low) / 0.22) + 1));
  return (STEPS = { n, top, low });
}
export const GHAT = { half: GHAT_HALF, inner: GHAT_IN, outer: GHAT_OUT, steps: () => ghatSteps() };

export function heightAt(x, z) {
  const d = Math.hypot(x - POND.x, z - POND.z);
  if (d > POND.bank + 5) return baseHeight(x, z);
  // terrace, then scoop under the bank
  return terrace(x, z, d) - 3 * (1 - smooth(POND.r + 1, POND.bank - 0.5, d));
}

export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- The ground as rendered ----------
// The terrain is a triangle mesh on a 2.5-unit grid, so its surface differs slightly from heightAt between
// vertices. Characters and props use groundAt, which samples the same triangles the GPU draws.
const GRID = PINK ? { size: 1000, n: 400, heights: null } : { size: 640, n: 256, heights: null };
export const SURFACE = 0.03; // roads and plazas sit this far above the grass

export function groundAt(x, z) {
  // the Night Lab's level pad: its deck and paving cover the terrain, which the pond's scoop drags
  // down under the deck's far edge
  if ((x - LAB.x) ** 2 + (z - LAB.z) ** 2 < 8.9 * 8.9) return Math.max(gridAt(x, z), LAB.y);
  if (Math.abs(x - POND.x) < POND.bank + 1 && Math.abs(z - POND.z) < POND.bank + 1) return Math.max(gridAt(x, z), pondBank(x, z));
  return gridAt(x, z);
}
function gridAt(x, z) {
  const H = GRID.heights;
  if (!H) return heightAt(x, z);
  const s = GRID.size / GRID.n;
  const fx = (x + GRID.size / 2) / s;
  const fz = (z + GRID.size / 2) / s;
  const ix = Math.min(GRID.n - 1, Math.max(0, Math.floor(fx)));
  const iz = Math.min(GRID.n - 1, Math.max(0, Math.floor(fz)));
  const u = Math.min(1, Math.max(0, fx - ix));
  const v = Math.min(1, Math.max(0, fz - iz));
  const row = GRID.n + 1;
  const h00 = H[iz * row + ix];
  const h10 = H[iz * row + ix + 1];
  const h01 = H[(iz + 1) * row + ix];
  const h11 = H[(iz + 1) * row + ix + 1];
  // PlaneGeometry splits each cell along the (x0,z1)-(x1,z0) diagonal
  if (u + v <= 1) return h00 + u * (h10 - h00) + v * (h01 - h00);
  return h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
}

// Is this point on a paved surface (road or plaza)?
export function onPaving(x, z) {
  if (distToPath(x, z) < ROAD_HALF) return true;
  if (Math.hypot(x, z) < 9.2) return true;
  if (Math.hypot(x - LAB.x, z - LAB.z) < 8.4) return true;
  for (const h of HAMLETS) if (Math.hypot(x - h.x, z - h.z) < 9.4) return true;
  for (const zn of ZONES) if (Math.hypot(x - zn.x, z - zn.z) < 12.5) return true;
  return false;
}

// Where feet should stand: the rendered ground, plus the paving thickness when on a road or plaza.
// things you can drive (or walk) up that aren't the terrain: the Pink City island's jump ramps
export const RAISE = { at: null };
export function walkY(x, z) {
  return groundAt(x, z) + (onPaving(x, z) ? SURFACE : 0) + (RAISE.at ? RAISE.at(x, z) : 0);
}

// Places where nothing should grow (plazas, roads, water).
function isClearing(x, z, pad = 0) {
  if (Math.hypot(x, z) < 13.5 + pad) return true; // the tree's plaza and the sculptures' fronts
  if (Math.hypot(x - LAB.x, z - LAB.z) < 8.8 + pad) return true;
  for (const zn of ZONES) if (Math.hypot(x - zn.x, z - zn.z) < 13 + pad) return true;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.bank + 1 + pad) return true;
  for (const h of HAMLETS) if (Math.hypot(x - h.x, z - h.z) < 9 + pad) return true;
  if (Math.hypot(x - JANTAR.x, z - JANTAR.z) < JANTAR.r + 2 + pad) return true;
  if (distToSegment(x, z, [BAZAAR.ax, BAZAAR.az, BAZAAR.bx, BAZAAR.bz]) < 11 + pad) return true;
  return distToPath(x, z) < ROAD_HALF + 0.4 + pad;
}

// ---------- Sky ----------

const SKY = { top: '#1f7fd1', mid: '#7cc4f0', horizon: '#e4f4fb' };

export function makeSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(SKY.top) },
      mid: { value: new THREE.Color(SKY.mid) },
      horizon: { value: new THREE.Color(SKY.horizon) },
      sunDir: { value: new THREE.Vector3(0.55, 0.62, 0.35).normalize() },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunDir; varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 c = mix(horizon, mid, smoothstep(-0.03, 0.22, y));
        c = mix(c, top, smoothstep(0.22, 0.85, y));
        float s = max(dot(normalize(vP), sunDir), 0.0);
        c += vec3(1.0, 0.95, 0.85) * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * 0.18);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function buildSky(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 16), makeSkyMaterial());
  sky.renderOrder = -1;
  scene.add(sky);
  return sky;
}

// Soft cumulus clouds painted on canvas, placed on a ring around the valley.
function cloudTexture(seed) {
  const r = rng(seed);
  return canvasTexture(512, 256, (ctx, w, h) => {
    const puffs = [];
    const n = 22 + Math.floor(r() * 10);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = w * (0.12 + t * 0.76) + (r() - 0.5) * 40;
      const big = Math.sin(t * Math.PI);
      const rad = 30 + big * 70 * (0.6 + r() * 0.5);
      const y = h * 0.78 - rad * (0.55 + r() * 0.35);
      puffs.push({ x, y, rad });
    }
    // shadowed base
    for (const p of puffs) {
      const g = ctx.createRadialGradient(p.x, p.y + p.rad * 0.25, 0, p.x, p.y + p.rad * 0.25, p.rad);
      g.addColorStop(0, 'rgba(176,196,214,0.9)');
      g.addColorStop(0.7, 'rgba(190,208,224,0.55)');
      g.addColorStop(1, 'rgba(200,215,230,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y + p.rad * 0.25, p.rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // sunlit tops
    for (const p of puffs) {
      const g = ctx.createRadialGradient(p.x - p.rad * 0.2, p.y - p.rad * 0.3, 0, p.x, p.y, p.rad * 0.95);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.6, 'rgba(250,252,255,0.85)');
      g.addColorStop(1, 'rgba(240,246,252,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function buildClouds(scene) {
  const r = rng(21);
  const textures = [1, 2, 3, 4, 5].map(cloudTexture);
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const mat = new THREE.SpriteMaterial({ map: textures[i % textures.length], fog: false, depthWrite: false, transparent: true });
    const s = new THREE.Sprite(mat);
    const a = r() * Math.PI * 2;
    const d = 380 + r() * 260;
    const scale = 140 + r() * 180;
    s.scale.set(scale, scale * 0.5, 1);
    s.position.set(Math.cos(a) * d, 70 + r() * 110, Math.sin(a) * d);
    s.userData = { a, d, speed: 0.004 + r() * 0.006 };
    scene.add(s);
    clouds.push(s);
  }
  // after dark they're lit by the moon, not glowing white (the Pink City island)
  const DAY = new THREE.Color('#ffffff');
  const NIGHT = new THREE.Color('#3d4672');
  return (t, night = 0) => {
    for (const c of clouds) {
      if (PINK) c.material.color.lerpColors(DAY, NIGHT, night);
      const a = c.userData.a + t * c.userData.speed;
      c.position.x = Math.cos(a) * c.userData.d;
      c.position.z = Math.sin(a) * c.userData.d;
    }
  };
}

// ---------- Ground ----------

const G_DEEP = new THREE.Color('#3f8a2c');
const G_SAND = new THREE.Color('#ecdcb0');
const G_WET = new THREE.Color('#bfa77a');
const G_LUSH = new THREE.Color('#5fae38');
const G_SUNNY = new THREE.Color('#9ccf4c');
// the meadow's colour at a point (shared with anything that has to blend into it, like the pond bank)
export function groundColor(x, z, y, c) {
  const n = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.cos(z * 0.09) * 2.0) * Math.cos(z * 0.07);
  c.copy(G_DEEP).lerp(G_LUSH, 0.45 + n * 0.45);
  c.lerp(G_SUNNY, Math.max(0, Math.sin(x * 0.03 + 2) * Math.sin(z * 0.025 + 1)) * 0.45 + Math.max(0, y - 6) * 0.015);
  // sandy beaches and wet sand under the shallows
  c.lerp(G_SAND, 1 - smooth(SEA_LEVEL + 0.9, SEA_LEVEL + 2.2, y));
  c.lerp(G_WET, 1 - smooth(SEA_LEVEL - 1.5, SEA_LEVEL + 0.2, y));
  return c;
}

// the terrain mesh's height: heightAt, except that the pond's scoop may not drag the grid down
// under the Night Lab's deck (its 2.5 m triangles would reach in under the deck's far edge)
function meshHeight(x, z) {
  const h = heightAt(x, z);
  const dLab = Math.hypot(x - LAB.x, z - LAB.z);
  if (dLab > 12.5) return h;
  const dPond = Math.hypot(x - POND.x, z - POND.z);
  // off the pond's bank: up to the Lab's level
  if (dPond > POND.bank + 0.5) return dLab < 10.4 ? Math.max(h, LAB.y - 0.06) : h;
  // on the bank's flat top, just under the bank's own surface (the slope to the water keeps its scoop)
  if (dPond > POND.bank - 1.2) return Math.max(h, Math.min(LAB.y - 0.06, pondBank(x, z) - 0.08));
  return h;
}

export function buildTerrain(scene) {
  const { size, n } = GRID;
  const geo = new THREE.PlaneGeometry(size, size, n, n);
  const heights = new Float32Array((n + 1) * (n + 1));
  const step = size / n;
  for (let iz = 0; iz <= n; iz++) for (let ix = 0; ix <= n; ix++) heights[iz * (n + 1) + ix] = meshHeight(ix * step - size / 2, iz * step - size / 2);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = meshHeight(x, z);
    pos.setY(i, y);
    groundColor(x, z, y, c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  GRID.heights = heights;
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  terrain.receiveShadow = true;
  terrain.name = 'terrain';
  scene.add(terrain);

  // Roads as real ribbons, so their edges stay crisp at any distance. Three kinds, read at a glance:
  // the spokes from the tree in warm white stone, the ring road a touch greyer, lanes in pale
  // sand. Every road and plaza sits on a slightly wider band of pink Jaipur sandstone: the edge.
  const ROAD_TONE = { spoke: '#e7e3da', ring: '#dcd9d1', lane: '#e9dfcb', plaza: '#e7e3da', foot: '#efe6d6', verge: '#6f8f3c', zebra: '#f7f5ef' };
  const byKind = { spoke: [], ring: [], lane: [], plaza: [], edge: [], foot: [], verge: [], zebra: [] };
  // the ground under a paving vertex, raised by however much the terrain bulges between it and its
  // neighbours: on a crest the terrain's triangles rise above the straight run from one paving
  // vertex to the next, and the grass would show through the road (a plain slope adds nothing)
  const groundUnder = (x, z) => {
    const g = groundAt(x, z);
    let bulge = 0;
    for (const [dx, dz] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4], [0.28, 0.28], [-0.28, 0.28], [0.28, -0.28], [-0.28, -0.28]]) {
      bulge = Math.max(bulge, groundAt(x + dx, z + dz) - (g + groundAt(x + dx * 2, z + dz * 2)) / 2);
    }
    return g + Math.min(bulge, 0.1);
  };
  const ribbon = (ax, az, bx, bz, half, lift, off = 0) => {
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(len / 0.6); // dense enough to follow the ground between terrain vertices
    const nx = -(bz - az) / len;
    const nz = (bx - ax) / len;
    ax += nx * off;
    az += nz * off;
    bx += nx * off;
    bz += nz * off;
    const pos = [];
    const idx = [];
    // vertices across every ~0.7 m so the road follows cross-slopes (wide avenue bands included)
    const nA = PINK ? Math.max(4, Math.ceil((half * 2) / 0.7)) : 4;
    const across = Array.from({ length: nA + 1 }, (_, i) => -1 + (2 * i) / nA);
    const W = across.length;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      for (const side of across) {
        const x = px + nx * half * side;
        const z = pz + nz * half * side;
        pos.push(x, groundUnder(x, z) + lift, z);
      }
      if (k < steps) {
        for (let j = 0; j < W - 1; j++) {
          const i = k * W + j;
          idx.push(i, i + 1, i + W, i + 1, i + W + 1, i + W);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  for (const seg of PATHS) {
    if (seg.drive === 'round') continue;
    const [ax, az, bx, bz, half = ROAD_HALF, kind = 'spoke'] = seg;
    const st = seg.street;
    if (seg.bazaar) {
      // the bazaar street: carriageway, a footway each side, a kerb outside
      const B = seg.bazaar;
      byKind[kind].push(ribbon(ax, az, bx, bz, half, SURFACE));
      for (const side of [-1, 1]) {
        byKind.foot.push(ribbon(ax, az, bx, bz, B.foot / 2, SURFACE + 0.002, side * (half + B.foot / 2)));
        byKind.edge.push(ribbon(ax, az, bx, bz, 0.14, SURFACE + 0.004, side * (half + 0.07)));
      }
      continue;
    }
    if (!st) {
      byKind.edge.push(ribbon(ax, az, bx, bz, half + 0.38, SURFACE - 0.012));
      byKind[kind].push(ribbon(ax, az, bx, bz, half, SURFACE));
      continue;
    }
    // an avenue's sandstone kerb: a strip outside each footpath (a full-width band under ten metres
    // of paving pokes through on curved ground)
    for (const side of [-1, 1]) byKind.edge.push(ribbon(ax, az, bx, bz, 0.2, SURFACE - 0.006, side * (half + 0.18)));
    // an avenue: carriageway, a planted verge each side, footpaths outside
    byKind[kind].push(ribbon(ax, az, bx, bz, st.carriage, SURFACE));
    for (const side of [-1, 1]) {
      byKind.verge.push(ribbon(ax, az, bx, bz, st.verge / 2, SURFACE - 0.004, side * (st.carriage + st.verge / 2)));
      byKind.foot.push(ribbon(ax, az, bx, bz, st.foot / 2, SURFACE, side * (st.carriage + st.verge + st.foot / 2)));
    }
    // a zebra crossing halfway along
    const L = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / L;
    const uz = (bz - az) / L;
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    for (let k = -st.carriage + 0.35; k < st.carriage - 0.2; k += 0.7) {
      const cx = mx - uz * k;
      const cz = mz + ux * k;
      byKind.zebra.push(ribbon(cx - ux * 1.2, cz - uz * 1.2, cx + ux * 1.2, cz + uz * 1.2, 0.2, SURFACE + 0.006));
    }
  }
  // plazas are laid on the ground like the roads: wherever two levelled areas meet, the paving
  // still lies exactly where feet stand
  const drape = (g, x, z, lift) => {
    g.rotateX(-Math.PI / 2);
    g.translate(x, 0, z);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, groundUnder(p.getX(i), p.getZ(i)) + lift);
    g.computeVertexNormals();
    return g;
  };
  const plaza = (x, z, rad) => {
    byKind.plaza.push(drape(new THREE.RingGeometry(0.001, rad, 56, Math.ceil(rad / 1.25)), x, z, SURFACE + 0.004));
    byKind.edge.push(PINK ? drape(new THREE.RingGeometry(rad - 0.05, rad + 0.45, 140, 2), x, z, SURFACE + 0.008) : drape(new THREE.RingGeometry(rad - 0.05, rad + 0.45, 56, 1), x, z, SURFACE + 0.002));
  };
  for (const h of HAMLETS) plaza(h.x, h.z, 9.4, h.y);
  plaza(0, 0, 9.2, heightAt(0, 0));
  if (ROUNDABOUT) {
    const { r, half } = ROUNDABOUT;
    byKind.spoke.push(drape(new THREE.RingGeometry(r - half, r + half, 120, 2), 0, 0, SURFACE + 0.007));
    for (const e of [r - half, r + half]) byKind.zebra.push(drape(new THREE.RingGeometry(e - 0.16, e, 120, 1), 0, 0, SURFACE + 0.009));
  }
  plaza(LAB.x, LAB.z, 8.4, LAB.y);
  for (const zn of ZONES) plaza(zn.x, zn.z, 12.5, zn.y);
  const flat = (list) => mergeGeometries(list.map((g) => { if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.normal && !g.index) return g; return g.index ? g.toNonIndexed() : g; }));
  for (const [kind, list] of Object.entries(byKind)) {
    if (!list.length) continue;
    const edge = kind === 'edge';
    // stacking order where ribbons overlap: verge beds and footpaths lowest, then kerbs and plaza
    // edges, then roads and plazas, zebra on top: where an avenue runs into a plaza (the AI Lab's
    // sits right beside the Brand avenue) the plaza and its kerb win cleanly
    const pri = edge ? -1 : kind === 'verge' ? -0.6 : kind === 'foot' ? -0.8 : kind === 'zebra' ? -3 : -2; // (only roads and edges on the earlier island: -2 and -1 as before)
    const mat = new THREE.MeshStandardMaterial({
      color: edge ? '#e2b9a6' : ROAD_TONE[kind], roughness: edge ? 0.95 : 0.88,
      polygonOffset: true, polygonOffsetFactor: pri, polygonOffsetUnits: pri,
    });
    const m = new THREE.Mesh(flat(list), mat);
    m.receiveShadow = true;
    m.name = edge ? 'road-edges' : `roads-${kind}`;
    scene.add(m);
  }

  return { terrain };
}

// ---------- Grass: ~180k wind-blown blades in one draw call ----------

export function buildGrass(scene, count = 180000) {
  const r = rng(8);
  const blade = new THREE.BufferGeometry();
  const ys = [0, 0.35, 0.7, 1];
  const ws = [0.07, 0.055, 0.03, 0];
  const verts = [];
  const cols = [];
  const base = new THREE.Color('#2f6e21');
  const tip = new THREE.Color('#b6e06a');
  ys.forEach((y, i) => {
    const c = base.clone().lerp(tip, y);
    if (ws[i] === 0) {
      verts.push(0, y, 0);
      cols.push(c.r, c.g, c.b);
    } else {
      verts.push(-ws[i], y, 0, ws[i], y, 0);
      cols.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
  });
  blade.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(7).fill([0, 1, 0.3]).flat(), 3));

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  const wind = windMaterial(mat, { strength: 0.32 });
  const mesh = new THREE.InstancedMesh(blade, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  let i = 0;
  let guard = 0;
  while (i < count && guard++ < count * 4) {
    const a = r() * Math.PI * 2;
    const d = 4 + Math.sqrt(r()) * (165 + Math.min(PLAN.grow, 90));
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (isClearing(x, z)) continue;
    const y = heightAt(x, z);
    if (y < WATER_LEVEL + 0.3 || y < SEA_LEVEL + 2.2) continue;
    const h = 0.35 + r() * 0.5 + smooth(60, 150, d) * 0.5;
    q.setFromAxisAngle(up, r() * Math.PI);
    m.compose(new THREE.Vector3(x, groundAt(x, z) - 0.03, z), q, new THREE.Vector3(1 + r() * 0.6, h, 1));
    mesh.setMatrixAt(i, m);
    const v = 0.85 + r() * 0.3;
    mesh.setColorAt(i, col.setRGB(v * (0.9 + r() * 0.2), v, v * (0.85 + r() * 0.2)));
    i++;
  }
  mesh.count = i;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return wind;
}

// ---------- Lavender meadows on the hillsides ----------

export function buildLavender(scene, count = 14000) {
  const r = rng(31);
  const stem = new THREE.CylinderGeometry(0.012, 0.018, 0.55, 3);
  stem.translate(0, 0.275, 0);
  const head = new THREE.CapsuleGeometry(0.05, 0.22, 2, 5);
  head.translate(0, 0.66, 0);
  const paint = (g, color) => {
    const c = new THREE.Color(color);
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill([c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  const geo = mergeGeometries([paint(stem.toNonIndexed(), '#4f7d34'), paint(head.toNonIndexed(), '#ffffff')]);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const wind = windMaterial(mat, { strength: 0.18 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const shades = ['#9b7fe0', '#b18cf0', '#8a6fd6', '#c4a6f5', '#d9a6e8'];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const patches = [];
  for (let p = 0; p < 34; p++) {
    const a = r() * Math.PI * 2;
    const d = 28 + r() * 130;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (isClearing(x, z, 5)) {
      p--;
      continue;
    }
    patches.push({ x, z, rad: 5 + r() * 9 });
  }
  let i = 0;
  let guard = 0;
  while (i < count && guard++ < count * 5) {
    const p = patches[Math.floor(r() * patches.length)];
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * p.rad;
    const x = p.x + Math.cos(a) * d * 1.4;
    const z = p.z + Math.sin(a) * d;
    if (isClearing(x, z) || heightAt(x, z) < SEA_LEVEL + 2.4) continue;
    const s = 0.8 + r() * 0.7;
    q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3));
    m.compose(new THREE.Vector3(x, groundAt(x, z) - 0.03, z), q, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, col.set(shades[Math.floor(r() * shades.length)]));
    i++;
  }
  mesh.count = i;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return wind;
}

// ---------- Flowers: marigold verges, rose and jasmine beds round the plazas, wildflower meadows ----------

export function buildFlowers(scene, count = 9000) {
  const r = rng(77);
  const paint = (g, color) => {
    const c = new THREE.Color(color);
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill([c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  // a little clump: three blooms on stems over a few leaves
  const parts = [];
  for (const [x, z, h] of [[0, 0, 0.7], [0.14, 0.08, 0.58], [-0.1, 0.12, 0.5]]) {
    const stem = new THREE.CylinderGeometry(0.015, 0.02, h, 3);
    stem.translate(x, h / 2, z);
    const head = new THREE.IcosahedronGeometry(0.15, 1);
    head.scale(1, 0.62, 1);
    head.translate(x, h + 0.04, z);
    parts.push(paint(stem.toNonIndexed(), '#5c8f3a'), paint(head.toNonIndexed(), '#ffffff'));
  }
  for (let k = 0; k < 3; k++) {
    const leaf = new THREE.ConeGeometry(0.09, 0.3, 3);
    leaf.rotateZ(1.0);
    leaf.translate(0.12, 0.12, 0);
    leaf.rotateY((k / 3) * Math.PI * 2);
    parts.push(paint(leaf.toNonIndexed(), '#4c8a30'));
  }
  const geo = mergeGeometries(parts);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true });
  const wind = windMaterial(mat, { strength: 0.14 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const MARIGOLD = ['#ff9f1c', '#ffb703', '#f77f00', '#ffd23f'];
  const BEDS = ['#e63946', '#ff4f8b', '#ffffff', '#ffd6e0', '#d6247a', '#ffb703'];
  const WILD = ['#ffffff', '#ffd23f', '#c4a6f5', '#ff8fb1', '#7bdff2'];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let i = 0;
  const plant = (x, z, palette, s = 1) => {
    if (i >= count || isClearing(x, z) || heightAt(x, z) < SEA_LEVEL + 2.4) return;
    const k = s * (1.0 + r() * 0.6);
    q.setFromEuler(e.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3));
    m.compose(v.set(x, groundAt(x, z) - 0.02, z), q, sc.set(k, k, k));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, col.set(palette[Math.floor(r() * palette.length)]));
    i++;
  };
  const budget = (f) => Math.floor(count * f);
  // marigold verges along the roads
  for (let n = 0, guard = 0; n < budget(0.4) && guard < count * 20; guard++) {
    const seg = PATHS[Math.floor(r() * PATHS.length)];
    const u = r();
    const dx = seg[2] - seg[0];
    const dz = seg[3] - seg[1];
    const L = Math.hypot(dx, dz) || 1;
    const side = r() < 0.5 ? -1 : 1;
    const off = (seg[4] ?? ROAD_HALF) + 0.8 + r() * 1.3;
    const x = seg[0] + dx * u + (-dz / L) * off * side;
    const z = seg[1] + dz * u + (dx / L) * off * side;
    if (distToPath(x, z) < ROAD_HALF + 0.6) continue;
    const before = i;
    plant(x, z, MARIGOLD, 0.95);
    if (i > before) n++;
  }
  // rose and jasmine beds ringing the plazas and domes
  const rings = [
    ...HAMLETS.map((h) => ({ x: h.x, z: h.z, r0: 12.5, r1: 15 })),
    ...ZONES.map((zn) => ({ x: zn.x, z: zn.z, r0: 13.5, r1: 16 })),
    { x: JANTAR.x, z: JANTAR.z, r0: JANTAR.r + 2.2, r1: JANTAR.r + 4 },
    { x: 0, z: 0, r0: 10.5, r1: 13 },
  ];
  for (let n = 0; n < budget(0.3); n++) {
    const g = rings[Math.floor(r() * rings.length)];
    const a = r() * Math.PI * 2;
    const d = g.r0 + r() * (g.r1 - g.r0);
    plant(g.x + Math.cos(a) * d, g.z + Math.sin(a) * d, BEDS, 1.1);
  }
  // wildflower meadows out on the hills
  const patches = [];
  for (let p = 0, guard = 0; p < 40 && guard < 4000; guard++) {
    const a = r() * Math.PI * 2;
    const d = 30 + r() * 120;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (isClearing(x, z, 4)) continue;
    patches.push({ x, z, rad: 4 + r() * 7 });
    p++;
  }
  while (i < count && patches.length) {
    const p = patches[Math.floor(r() * patches.length)];
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * p.rad;
    const before = i;
    plant(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, WILD, 0.85);
    if (i === before && r() < 0.02) break;
  }
  mesh.count = i;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return wind;
}

// ---------- Trees ----------

export function buildTrees(scene, colliders) {
  const r = rng(42);
  const spots = [];
  let guard = 0;
  while (spots.length < 300 && guard++ < 20000) {
    const a = r() * Math.PI * 2;
    const d = 22 + Math.sqrt(r()) * 168;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (isClearing(x, z, 3) || heightAt(x, z) < SEA_LEVEL + 2.6) continue;
    if (HAMLETS.some((h) => Math.hypot(x - h.x, z - h.z) < 27)) continue;
    if (Math.hypot(x, z) < 26) continue;
    if (d < 110 && r() < 0.6) continue;
    spots.push({ x, z, s: 0.8 + r() * 0.7, kind: r() < 0.35 ? 'poplar' : 'round', rot: r() * 6, hue: r() });
  }
  // the trunk runs well below the ground so it meets the terrain even on a slope
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 3.6, 7);
  trunkGeo.translate(0, 0.8, 0);
  const blobs = [];
  for (const [x, y, z, s] of [[0, 3.8, 0, 2.1], [1.2, 3.3, 0.4, 1.4], [-1.1, 3.4, -0.3, 1.5], [0.2, 4.9, -0.2, 1.4], [-0.3, 3.2, 1.1, 1.2]]) {
    const g = new THREE.IcosahedronGeometry(s, 1);
    g.translate(x, y, z);
    blobs.push(g);
  }
  const roundGeo = mergeGeometries(blobs);
  const poplarGeo = new THREE.SphereGeometry(1.1, 10, 12);
  poplarGeo.scale(1, 3.2, 1);
  poplarGeo.translate(0, 4.6, 0);

  const leaf = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true });
  const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#6e5038' }), spots.length);
  const rounds = spots.filter((s) => s.kind === 'round');
  const poplars = spots.filter((s) => s.kind === 'poplar');
  const roundMesh = new THREE.InstancedMesh(roundGeo, leaf, rounds.length);
  const poplarMesh = new THREE.InstancedMesh(poplarGeo, leaf.clone(), poplars.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const greens = ['#3f8f2e', '#4fa336', '#357e2c', '#62b03c', '#2e6e2a'];
  const up = new THREE.Vector3(0, 1, 0);
  spots.forEach((s, i) => {
    q.setFromAxisAngle(up, s.rot);
    m.compose(new THREE.Vector3(s.x, groundAt(s.x, s.z) - 0.15, s.z), q, new THREE.Vector3(s.s, s.s, s.s));
    trunk.setMatrixAt(i, m);
    colliders.push({ x: s.x, z: s.z, r: 0.6 * s.s });
  });
  rounds.forEach((s, i) => {
    q.setFromAxisAngle(up, s.rot);
    m.compose(new THREE.Vector3(s.x, groundAt(s.x, s.z) - 0.15, s.z), q, new THREE.Vector3(s.s, s.s, s.s));
    roundMesh.setMatrixAt(i, m);
    roundMesh.setColorAt(i, col.set(greens[Math.floor(s.hue * 4)]));
  });
  poplars.forEach((s, i) => {
    q.setFromAxisAngle(up, s.rot);
    m.compose(new THREE.Vector3(s.x, groundAt(s.x, s.z) - 0.15, s.z), q, new THREE.Vector3(s.s, s.s, s.s));
    poplarMesh.setMatrixAt(i, m);
    poplarMesh.setColorAt(i, col.set(greens[1 + Math.floor(s.hue * 4)]));
  });
  trunk.name = 'tree-trunks';
  roundMesh.name = 'tree-round';
  poplarMesh.name = 'tree-poplar';
  for (const im of [trunk, roundMesh, poplarMesh]) {
    im.castShadow = true;
    im.receiveShadow = true;
    scene.add(im);
  }
  // every tree, so ones standing in front of a sign can be left out (see declutter.js)
  const items = spots.map((s, i) => ({ x: s.x, z: s.z, r: (s.kind === 'round' ? 2.4 : 1.2) * s.s, top: groundAt(s.x, s.z) + (s.kind === 'round' ? 6.4 : 8.2) * s.s, bottom: groundAt(s.x, s.z) + 2.2 * s.s, spot: s, i }));
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const hide = (item) => {
    trunk.setMatrixAt(item.i, zero);
    const list = item.spot.kind === 'round' ? rounds : poplars;
    const mesh = item.spot.kind === 'round' ? roundMesh : poplarMesh;
    mesh.setMatrixAt(list.indexOf(item.spot), zero);
    trunk.instanceMatrix.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
    const k = colliders.indexOf(item.collider);
    if (k >= 0) colliders.splice(k, 1);
  };
  spots.forEach((s, i) => (items[i].collider = colliders[colliders.length - spots.length + i]));
  return { items, hide };
}

// Distant blue mountains for depth.
export function buildMountains(scene) {
  const r = rng(3);
  const mat = new THREE.MeshStandardMaterial({ color: '#7fa7b8', flatShading: true, roughness: 1 });
  const snow = new THREE.MeshStandardMaterial({ color: '#f3f7fa', flatShading: true });
  for (let i = 0; i < 40; i++) {
    if (r() < 0.45) continue; // gaps of open sea between the far islands
    const a = (i / 40) * Math.PI * 2 + r() * 0.1;
    const d = 420 + r() * 120;
    const h = 60 + r() * 90;
    const rad = 50 + r() * 40;
    const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 8), mat);
    m.position.set(Math.cos(a) * d, h / 2 - 12, Math.sin(a) * d);
    m.rotation.y = r() * 3;
    m.name = 'mountain';
    scene.add(m);
    if (h > 110) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.3, h * 0.3, 8), snow);
      cap.position.y = h * 0.35;
      m.add(cap);
    }
  }
}

// Sunlit pollen drifting through the air.
export function buildPollen(scene) {
  const count = 700;
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const r = rng(5);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 160;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    pos.set([x, heightAt(x, z) + 0.5 + r() * 7, z], i * 3);
    seeds[i] = r() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const base = pos.slice();
  const dot = canvasTexture(32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: '#fff6c8', size: 0.28, map: dot, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  scene.add(pts);
  return (t) => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      pos[i * 3] = base[i * 3] + Math.sin(t * 0.3 + s) * 1.5;
      pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.5 + s * 2) * 0.6;
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.25 + s) * 1.5;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// ---------- The sea ----------

export function buildOcean(scene) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color('#0f6fa6') },
        uShallow: { value: new THREE.Color('#3cc6d8') },
        uSky: { value: new THREE.Color('#bfe6ff') },
        uSun: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() },
        uNight: { value: 0 },
      },
    ]),
    vertexShader: `
      uniform float uTime;
      varying vec3 vW;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        vec4 w = modelMatrix * vec4(p, 1.0);
        float r = length(w.xz);
        w.y += (sin(w.x * 0.08 + uTime * 0.9) + sin(w.z * 0.11 - uTime * 0.7)) * 0.18 * smoothstep(150.0, 260.0, r);
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uSun; uniform float uNight;
      varying vec3 vW;
      #include <fog_pars_fragment>
      float coastR(float a) { return ${(152 + PLAN.grow).toFixed(1)} + 9.0 * sin(3.0 * a + 1.0) + 6.0 * sin(5.0 * a + 0.4) + 3.0 * sin(9.0 * a); }
      void main() {
        float t = uTime;
        vec2 p = vW.xz;
        // layered waves for the normal
        vec2 g = vec2(0.0);
        g += vec2(cos(p.x * 0.21 + t * 1.3), 0.0) * 0.20;
        g += vec2(0.0, cos(p.y * 0.17 - t * 1.1)) * 0.20;
        g += vec2(cos((p.x + p.y) * 0.43 + t * 2.1)) * 0.08;
        g += vec2(cos((p.x - p.y) * 0.9 - t * 2.7)) * 0.04;
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - vW);
        float fres = pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 3.0);
        float r = length(p);
        float R = coastR(atan(p.y, p.x));
        float shore = 1.0 - smoothstep(R - 4.0, R + 34.0, r);
        vec3 col = mix(uDeep, uShallow, shore * 0.85);
        col = mix(col, uSky, fres * 0.6);
        vec3 h = normalize(uSun + v);
        float spec = pow(max(dot(n, h), 0.0), 220.0) * (1.0 - uNight * 0.8);
        col += vec3(1.0, 0.97, 0.9) * spec * 2.5;
        // foam where waves meet the beach
        float band = 1.0 - smoothstep(0.0, 6.0, abs(r - (R + 4.0 + sin(t * 0.8 + atan(p.y, p.x) * 12.0) * 1.2)));
        float foam = band * (0.55 + 0.45 * sin(r * 1.7 - t * 2.4 + sin(p.x * 0.3) * 2.0));
        col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.8);
        col *= mix(1.0, 0.35, uNight);
        gl_FragColor = vec4(col, 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 200, 200), mat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_LEVEL;
  scene.add(sea);
  return mat;
}

// ---------- Avenue planting: saplings in brick tree guards and marigold beds along every verge ----------
// Trees every few metres with small round colliders; gaps where a lane joins and at the zebra crossing
// so people can cross from footpath to footpath. The beds themselves are low enough to step over.
export function buildStreetPlanting(scene, colliders) {
  const r = rng(515);
  const joins = [...ZONES, LAB].filter((z) => z.laneFrom).map((z) => z.laneFrom);
  const trees = [];
  const flowers = [];
  for (const seg of STREETS) {
    const [ax, az, bx, bz, , kind] = seg;
    const st = seg.street;
    const L = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / L;
    const uz = (bz - az) / L;
    const nx = -uz;
    const nz = ux;
    const off = st.carriage + st.verge / 2;
    const plazas = [[0, 0, 9.2], [LAB.x, LAB.z, 8.4], ...HAMLETS.map((h) => [h.x, h.z, 9.4]), ...ZONES.map((zn) => [zn.x, zn.z, 12.5])];
    const onPlaza = (x, z) => plazas.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + 1);
    const gap = (x, z, d) => Math.abs(d - L / 2) < 2.6 || onPlaza(x, z) || onDrive(x, z, 1.2) || joins.some(([jx, jz]) => Math.hypot(jx - x, jz - z) < off + 3.2);
    for (const side of [-1, 1]) {
      for (let d = 3; d < L - 2; d += 6.5) {
        const x = ax + ux * d + nx * off * side;
        const z = az + uz * d + nz * off * side;
        if (gap(x, z, d)) continue;
        trees.push({ x, z, s: 0.85 + r() * 0.3, rot: r() * 6, hue: r() });
        colliders.push({ x, z, r: 0.45 });
      }
      for (let d = 1; d < L - 1; d += 0.42) {
        const lat = (r() - 0.5) * (st.verge - 0.35);
        const x = ax + ux * d + nx * (off + lat) * side;
        const z = az + uz * d + nz * (off + lat) * side;
        if (gap(x, z, d) || trees.some((t) => Math.abs(t.x - x) < 0.6 && Math.abs(t.z - z) < 0.6)) continue;
        flowers.push({ x, z, s: 0.7 + r() * 0.6, c: r() });
      }
    }
  }
  const trunkGeo = new THREE.CylinderGeometry(0.07, 0.1, 2.6, 6);
  trunkGeo.translate(0, 1.2, 0);
  const guardGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.75, 12, 1, true);
  guardGeo.translate(0, 0.3, 0);
  const crown = [];
  for (const [x, y, z, s] of [[0, 2.75, 0, 0.95], [0.55, 2.45, 0.2, 0.62], [-0.5, 2.5, -0.15, 0.66], [0.05, 3.35, -0.1, 0.6]]) {
    const g = new THREE.IcosahedronGeometry(s, 2);
    g.translate(x, y, z);
    crown.push(g);
  }
  const crownGeo = mergeGeometries(crown);
  const n = trees.length;
  const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#6e5038' }), n);
  const guard = new THREE.InstancedMesh(guardGeo, new THREE.MeshStandardMaterial({ color: '#b8553f', roughness: 0.9, side: THREE.DoubleSide }), n);
  const leaves = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const greens = ['#4fa336', '#5aae3a', '#3f8f2e', '#67b43f'];
  trees.forEach((t, i) => {
    const y = groundAt(t.x, t.z) + SURFACE - 0.02;
    q.setFromAxisAngle(up, t.rot);
    m.compose(new THREE.Vector3(t.x, y, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
    trunk.setMatrixAt(i, m);
    leaves.setMatrixAt(i, m);
    leaves.setColorAt(i, col.set(greens[Math.floor(t.hue * greens.length)]));
    m.compose(new THREE.Vector3(t.x, y, t.z), q, new THREE.Vector3(1, 1, 1));
    guard.setMatrixAt(i, m);
  });
  const flowerGeo = new THREE.IcosahedronGeometry(0.13, 0);
  flowerGeo.translate(0, 0.16, 0);
  const bloom = new THREE.InstancedMesh(flowerGeo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), flowers.length);
  const tones = ['#ff8a1c', '#ffb321', '#ff6a1a', '#ffd23a', '#e8457a'];
  flowers.forEach((f, i) => {
    m.compose(new THREE.Vector3(f.x, groundAt(f.x, f.z) + SURFACE - 0.02, f.z), q.setFromAxisAngle(up, f.c * 6), new THREE.Vector3(f.s, f.s * 0.8, f.s));
    bloom.setMatrixAt(i, m);
    bloom.setColorAt(i, col.set(tones[Math.floor(f.c * tones.length)]));
  });
  trunk.name = 'street-trunks';
  guard.name = 'street-guards';
  leaves.name = 'street-trees';
  bloom.name = 'street-marigolds';
  for (const im of [trunk, guard, leaves, bloom]) {
    im.castShadow = im !== bloom;
    im.receiveShadow = true;
    scene.add(im);
  }
  return { trees: n, flowers: flowers.length };
}

// ---------- Routes along the streets ----------
// The ring road as one loop, travelling department to department in order. Each mode keeps its own
// line across the street, to the left of the direction of travel: walkers on the footpath, bicycles
// at the carriageway's edge, scooters nearer the middle. Close to the plazas, where the avenue
// narrows back to a plain road, everyone draws in.
// (on the Pink City island cars take the middle of each lane, so bicycles and scooters ride its
// outer edge; through the bazaar street walkers keep to the footways)
const LINES = PINK ? { foot: [1.3, FOOT.ring], bike: [1.1, 2.6], scoot: [0.5, 2.3] } : { foot: [1.3, FOOT.ring], bike: [1.1, 1.35], scoot: [0.5, 0.55] };
const BAZAAR_LINES = { foot: BAZAAR_STREET.walk, bike: 2.35, scoot: 2.35 };
export function ringPath(mode = 'scoot') {
  const [near, far] = LINES[mode];
  const pts = [];
  const S = PLAN.street;
  HAMLETS.forEach((h, i) => {
    const n = HAMLETS[(i + 1) % HAMLETS.length];
    const avenue = i !== 4; // the bazaar street stays a market lane
    const market = !avenue && PINK; // ...with cars on it, and footways
    const L = Math.hypot(n.x - h.x, n.z - h.z);
    const ux = (n.x - h.x) / L;
    const uz = (n.z - h.z) / L;
    pts.push([h.x - Math.cos(h.angle) * 10, h.z - Math.sin(h.angle) * 10]);
    const ds = avenue ? [14, S.fromPlaza + 2, L / 2, L - S.fromPlaza - 2, L - 14] : [14, L * 0.3, L / 2, L * 0.7, L - 14];
    for (const d of ds) {
      const off = market && d > S.fromPlaza && d < L - S.fromPlaza ? BAZAAR_LINES[mode] : avenue && d > S.fromPlaza && d < L - S.fromPlaza ? far : near;
      pts.push([h.x + ux * d + uz * off, h.z + uz * d - ux * off]);
    }
  });
  return pts;
}
// a walker's line out along a spoke: near the road's middle by the tree and the department, out on
// the footpath (side +1 or -1) along the avenue
export function spokeFootpath(h, side = 1, from = 11, to = 15) {
  const ca = Math.cos(h.angle);
  const sa = Math.sin(h.angle);
  const R = Math.hypot(h.x, h.z);
  const S = PLAN.street;
  const at = (d, off) => [ca * d - sa * off * side, sa * d + ca * off * side];
  return [at(from, 1.2), at(S.fromTree + 1.5, FOOT.spoke), at(R - S.fromGate - 1.5, FOOT.spoke), at(R - to, 1.2)];
}
