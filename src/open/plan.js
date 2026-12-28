// The open city's plan: the land, the river, the districts and every road, as numbers. Nothing is drawn
// here. x runs east, z runs south (the sea is along the south); one unit is a metre.
import * as THREE from 'three';

export const SEA = -1; // water level
export const BOUNDS = { x0: -900, x1: 900, z0: -622, z1: 632 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v));
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- lines ----------
export function curve(pts, step = 3) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  c.arcLengthDivisions = Math.max(200, pts.length * 60);
  const n = Math.max(2, Math.round(c.getLength() / step));
  return c.getSpacedPoints(n).map((p) => [p.x, p.z]);
}
function distTo(line, x, z) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i];
    const dx = line[i + 1][0] - ax;
    const dz = line[i + 1][1] - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// ---------- the land ----------
const COAST = curve([[-1000, 262], [-830, 262], [-700, 278], [-590, 248], [-470, 285], [-360, 355], [-230, 345], [-150, 298], [-70, 280], [20, 290], [90, 348], [210, 392], [330, 360], [430, 312], [540, 330], [640, 392], [770, 372], [900, 350], [1000, 350]], 8);
export function coastZ(x) {
  if (x <= COAST[0][0]) return COAST[0][1];
  for (let i = 0; i < COAST.length - 1; i++) if (x <= COAST[i + 1][0]) return COAST[i][1] + ((COAST[i + 1][1] - COAST[i][1]) * (x - COAST[i][0])) / (COAST[i + 1][0] - COAST[i][0] || 1);
  return COAST.at(-1)[1];
}
export const RIVER = curve([[130, -700], [130, -560], [95, -430], [150, -330], [95, -230], [20, -150], [-10, -60], [40, 40], [20, 150], [-20, 230], [-25, 340]], 14);
export const RIVER_HALF = 25;
export const LAKE = { x: 482, z: -28, rx: 66, rz: 56 };
export const ISLE = { x: -45, z: 508, r: 62 };
export const riverDist = (x, z) => distTo(RIVER, x, z);

function noise(x, z) {
  return Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.024 - 0.6) * 0.6 + Math.sin(x * 0.047 - z * 0.031 + 2.1) * 0.3 + Math.sin(z * 0.083 + x * 0.061) * 0.1;
}
// the land before any road is cut into it
export function rawHeight(x, z) {
  let h = 0;
  // the hills behind the city, the forest's folds, the hill road's hill, the dunes, the old town's rise
  h += smooth(-455, -600, z) * (26 + noise(x, z) * 22);
  h += smooth(-740, -900, x) * smooth(180, 60, z) * (22 + noise(x + 90, z) * 14);
  h += 30 * smooth(190, 20, Math.hypot(x + 660, (z + 425) * 1.05));
  h += smooth(170, 40, Math.hypot(x + 700, z + 250)) * (3.5 + noise(x * 2, z * 2) * 4);
  h += smooth(150, 50, Math.hypot(x - 705, z + 260)) * (3.4 + Math.sin(x * 0.075 + Math.sin(z * 0.04) * 1.4) * 2.6);
  h += smooth(120, 40, Math.hypot(x + 325, z + 300)) * (1.4 + noise(x * 1.6, z * 1.6) * 1.6);
  h += 9 * smooth(118, 22, Math.hypot(x + 75, z + 340));
  // the sea, the river and the lake
  const inland = coastZ(x) - z;
  if (inland < 24) h = Math.min(h, inland > 0 ? -1.5 * (1 - smooth(0, 24, inland)) : -1.5 - smooth(0, -50, inland) * 4.5);
  if (x > -80 && x < 190) {
    const r = riverDist(x, z);
    if (r < RIVER_HALF + 5) h = Math.min(h, -3 * smooth(RIVER_HALF + 5, RIVER_HALF - 9, r));
  }
  const l = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
  if (l < 1.08) h = Math.min(h, -2.8 * smooth(1.08, 0.75, l));
  // (the land ends in a ragged shore on every side)
  const out = Math.max(Math.abs(x) - 888, -z - 612) + Math.sin(x * 0.05) * 4 + Math.sin(z * 0.043 + 1) * 4;
  if (out > 0) h += (-5 - h) * smooth(0, 24, out);
  const i = Math.hypot(x - ISLE.x, z - ISLE.z);
  if (i < ISLE.r + 25) h = Math.max(h, -4 + 5.4 * smooth(ISLE.r + 22, ISLE.r - 16, i));
  return h;
}

// ---------- the districts ----------
export const DISTRICTS = [
  { id: 'pmm', key: 'razorpay', name: 'Razorpay years', at: [215, -40], poly: [[112, -150], [215, -190], [318, -140], [338, -20], [300, 80], [200, 108], [104, 55], [86, -60]], ground: '#b3aebd', rot: 0.21, cell: [36, 34], build: [20, 15], tall: [28, 74] },
  { id: 'awards', key: 'awards', name: 'Awards', at: [-125, -90], poly: [[-222, -168], [-120, -200], [-42, -152], [-38, -40], [-62, 12], [-190, 12], [-236, -80]], ground: '#f0dcae', rot: 0, cell: [38, 40], build: [18, 14], tall: [15, 26] },
  { id: 'social', key: 'social', name: 'Social', at: [220, 270], poly: [[100, 205], [205, 170], [330, 190], [368, 255], [290, 318], [190, 322], [100, 296]], ground: '#c0b0bc', fan: true, build: [12, 10], tall: [8, 16] },
  { id: 'grofers', key: 'grofers', name: 'Grofers years', at: [-345, 30], poly: [[-452, -50], [-330, -84], [-262, -40], [-256, 80], [-310, 132], [-430, 120], [-482, 40]], ground: '#e0b06a', rot: 0.6, cell: [23, 23], build: [13, 11], tall: [8, 16] },
  { id: 'mentorship', key: 'mentorship', name: 'Mentorship', at: [-575, -50], poly: [[-690, -130], [-580, -160], [-500, -110], [-488, 0], [-560, 60], [-680, 40], [-720, -50]], ground: '#93c96c', rot: -0.26, cell: [50, 46], build: [18, 12], tall: [8, 12] },
  { id: 'lab', key: 'art', name: 'Art', at: [-75, -340], poly: [[-165, -440], [-60, -452], [26, -396], [22, -300], [-50, -238], [-150, -245], [-198, -330]], ground: '#ecca98', fan: true, build: [11, 10], tall: [8, 16] },
  { id: 'ai', key: 'ai', name: 'AI', at: [350, -320], poly: [[238, -400], [350, -430], [470, -390], [482, -290], [390, -228], [270, -245], [218, -320]], ground: '#aeabbf', rot: 0.78, cell: [46, 46], build: [16, 14], tall: [14, 32] },
  { id: 'home', key: 'plaza', name: 'Vibhor Mathur Plaza', at: [-110, 155], poly: [[-205, 80], [-120, 62], [-40, 96], [-34, 190], [-84, 226], [-196, 228], [-238, 165]], ground: '#f1d6bd', fan: true, build: [15, 11], tall: [12, 22] },
  { id: 'fun', key: 'films', name: 'Films', at: [450, 130], poly: [[392, 72], [505, 68], [548, 110], [545, 205], [500, 238], [400, 232], [366, 165]], ground: '#a4d084', rot: -0.35, cell: [40, 40], build: [22, 16], tall: [10, 18] },
];
export function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
const BOX = DISTRICTS.map(({ poly }) => [Math.min(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[1]))]);
export const districtAt = (x, z) => DISTRICTS.find((d, i) => x >= BOX[i][0] && x <= BOX[i][1] && z >= BOX[i][2] && z <= BOX[i][3] && inPoly(d.poly, x, z));

// ---------- the roads ----------
export const NODE_R = 22;
export const NODES = {
  ...Object.fromEntries(DISTRICTS.map((d) => [d.key, d.at])),
  forest: [-640, -262], fields: [-325, -222], dunes: [640, -240], farms: [690, 215], hilltop: [-660, -425],
  hw: [-752, -152], he: [752, -108], hn: [240, -478], hs: [-45, 480],
  cw: [-752, 224], cb: [-465, 240], cp: [-130, 252], cs: [205, 350], cf: [425, 272], ce: [752, 326],
};
const AV = 6.5; // half the carriageway of an avenue
const HW = 10; // … and of a highway
// [from, to, points between, options]
const PLAN = [
  ['mentorship', 'grofers', [[-460, 18]]],
  ['grofers', 'plaza', [[-228, 108]]],
  ['plaza', 'social', [[0, 176], [110, 220]]],
  ['grofers', 'awards', [[-240, -52]]],
  ['awards', 'razorpay', [[-20, -108], [95, -96]]],
  ['razorpay', 'films', [[330, 26]]],
  ['plaza', 'awards', [[-130, 30]]],
  ['awards', 'art', [[-92, -222]]],
  ['art', 'ai', [[80, -374], [215, -340]]],
  ['ai', 'dunes', [[490, -250]]],
  ['razorpay', 'ai', [[272, -170]]],
  ['social', 'razorpay', [[232, 120]]],
  ['films', 'farms', [[590, 176]]],
  ['mentorship', 'forest', [[-610, -170]]],
  ['mentorship', 'hw', [[-690, -96]]],
  ['forest', 'hw', [[-704, -205]]],
  ['grofers', 'fields', [[-336, -110]]],
  ['fields', 'art', [[-220, -300]]],
  ['fields', 'forest', [[-480, -262]]],
  ['grofers', 'cb', [[-418, 138]]],
  ['plaza', 'cp', []],
  ['social', 'cs', []],
  ['films', 'cf', []],
  ['farms', 'ce', [[742, 268]]],
  ['dunes', 'he', [[722, -186]]],
  ['ai', 'hn', [[292, -412]]],
  ['forest', 'hilltop', [[-722, -284], [-746, -310], [-722, -334], [-660, -328], [-606, -326], [-583, -349], [-606, -373], [-660, -372], [-714, -376], [-738, -399], [-712, -424]], { half: 5 }],
  ['cw', 'cb', [[-690, 236], [-590, 204]], { coast: true }],
  ['cb', 'cp', [[-355, 312], [-235, 306]], { coast: true }],
  ['cp', 'cs', [[-60, 236], [28, 246], [100, 312]], { coast: true }],
  ['cs', 'cf', [[322, 322]], { coast: true }],
  ['cf', 'ce', [[540, 288], [645, 348]], { coast: true }],
  // the two highways: [x, z, height]
  ['hw', 'he', [[-700, -182, 3.4], [-634, -201, 8], [-540, -205, 8], [-400, -188, 8], [-285, -150, 8], [-250, -60, 8], [-212, 28, 8], [-125, 40, 8], [0, 28, 8], [112, 136, 8], [255, 142, 8], [366, 44, 8], [412, -118, 8], [560, -132, 8], [690, -96, 2.5]], { half: HW, highway: true }],
  ['hn', 'hs', [[215, -440, 1.5], [180, -350, 7.5], [165, -220, 8], [78, -168, 8], [62, -60, 9], [64, 10, 13], [66, 84, 15.5], [62, 140, 12.5], [58, 195, 8.4], [55, 250, 8], [60, 330, 8], [22, 420, 5]], { half: HW, highway: true }],
  // slip roads up to them
  ['films', null, [[448, 66, 2.6], [422, 10, 6.6], [403, -52, 8], [404, -92, 8.03]], { half: 5, slip: true }],
  ['plaza', null, [[-62, 112, 2.4], [-28, 66, 5.6], [6, 38, 7.9], [40, 58, 8.03]], { half: 5, slip: true }],
  ['grofers', null, [[-285, 48, 2.4], [-241, 30, 5.6], [-231, -14, 7.9], [-243, -52, 8.03]], { half: 5, slip: true }],
  ['social', null, [[150, 276, 2.6], [88, 262, 6], [61, 215, 8.1], [59, 176, 9.6]], { half: 5, slip: true }],
];

export const ROADS = PLAN.map(([a, b, via, o = {}], id) => {
  const A = NODES[a];
  const Bn = b && NODES[b];
  const raised = !!(o.highway || o.slip);
  const pts = [[...A, 0], ...via, ...(Bn ? [[...Bn, b === 'hs' ? 1.4 : 0]] : [])];
  const line = curve(pts, 3);
  const n = line.length;
  // heights: given for the highways, found from the land for the rest
  let ys;
  if (raised) {
    const at = pts.map(([x, z]) => {
      let k = 0;
      let bd = Infinity;
      line.forEach(([px, pz], i) => {
        const d = (px - x) ** 2 + (pz - z) ** 2;
        if (d < bd) (bd = d), (k = i);
      });
      return k;
    });
    ys = line.map((_, i) => {
      let j = 0;
      while (j < at.length - 2 && i > at[j + 1]) j++;
      const t = smooth(at[j], at[j + 1], i);
      return pts[j][2] + (pts[j + 1][2] - pts[j][2]) * t;
    });
  } else {
    ys = line.map(([x, z]) => Math.max(0, rawHeight(x, z)));
    for (let k = 0; k < 14; k++) ys = ys.map((y, i) => (ys[Math.max(0, i - 1)] + y * 2 + ys[Math.min(n - 1, i + 1)]) / 4);
  }
  const s = [];
  let len = 0;
  line.forEach(([x, z], i) => {
    const [px, pz] = line[Math.max(0, i - 1)];
    const [nx, nz] = line[Math.min(n - 1, i + 1)];
    const L = Math.hypot(nx - px, nz - pz) || 1;
    if (i) len += Math.hypot(x - px, z - pz);
    s.push({ x, z, y: ys[i], tx: (nx - px) / L, tz: (nz - pz) / L, s: len });
  });
  return { id, a, b, half: o.half ?? AV, walk: raised ? 0 : o.half ? 0.8 : 2.3, len, s, raised, highway: !!o.highway, slip: !!o.slip, coast: !!o.coast };
});

// ---------- the outer ring, the speedway and the strip ----------
// straights and true arcs through a list of corners [x, z, radius]; closed: { pts: evenly spaced, arcs }
function rounded(V, step) {
  const n = V.length;
  const arcs = V.map(([x, z, r], i) => {
    const [ax, az] = V[(i + n - 1) % n];
    const [bx, bz] = V[(i + 1) % n];
    const l1 = Math.hypot(x - ax, z - az);
    const l2 = Math.hypot(bx - x, bz - z);
    const [ux, uz, vx, vz] = [(x - ax) / l1, (z - az) / l1, (bx - x) / l2, (bz - z) / l2];
    const turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz); // (positive: clockwise on the map)
    const t = r * Math.tan(Math.abs(turn) / 2);
    const e = Math.sign(turn);
    const a = [x - ux * t, z - uz * t];
    const c = [a[0] - uz * r * e, a[1] + ux * r * e];
    return { a, b: [x + vx * t, z + vz * t], c, r, turn, a0: Math.atan2(a[1] - c[1], a[0] - c[0]) };
  });
  const fine = [];
  for (const k of arcs) {
    const m = Math.max(2, Math.ceil(Math.abs(k.turn) * k.r));
    for (let i = 0; i <= m; i++) fine.push([k.c[0] + Math.cos(k.a0 + (k.turn * i) / m) * k.r, k.c[1] + Math.sin(k.a0 + (k.turn * i) / m) * k.r]);
  }
  fine.push(fine[0]);
  return { pts: even(fine, step), arcs };
}
// a line cut into equal steps
function even(fine, step) {
  const at = [0];
  for (let i = 1; i < fine.length; i++) at.push(at[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const n = Math.max(2, Math.round(at.at(-1) / step));
  const out = [];
  for (let i = 0, k = 0; i <= n; i++) {
    const s = (at.at(-1) * i) / n;
    while (k < at.length - 2 && at[k + 1] < s) k++;
    const u = (s - at[k]) / (at[k + 1] - at[k] || 1);
    out.push([fine[k][0] + (fine[k + 1][0] - fine[k][0]) * u, fine[k][1] + (fine[k + 1][1] - fine[k][1]) * u]);
  }
  return out;
}
// (clockwise on the map: up the west side, through the hills, down the east side and home over the sea)
const LOOP = rounded([
  [-858, 575, 90], [-868, 150, 500], [-846, -150, 500], [-858, -575, 230], [-380, -545, 500], [-80, -597, 500], [250, -545, 500], [560, -597, 400],
  [855, -565, 85], [845, -250, 500], [868, -20, 500], [838, 250, 400], [855, 582, 90], [500, 560, 400], [250, 570, 400], [-45, 612, 400], [-300, 600, 400],
], 4);
// its height, at places on the way round
const HIGH = [[-858, 485, 5], [-868, 150, 6], [-846, -150, 7], [-858, -345, 15], [-790, -505, 22], [-628, -572, 20], [-380, -550, 17], [-80, -592, 20], [130, -562, 14], [250, -548, 13], [430, -575, 14], [560, -592, 15], [690, -578, 10], [770, -565, 8], [855, -480, 8], [845, -250, 7], [868, -20, 5], [838, 250, 6], [855, 492, 5], [765, 582, 5], [500, 560, 6], [250, 570, 7], [-45, 612, 9], [-300, 600, 7], [-768, 575, 5]];
// crests to fly off, whichever way you come at them
export const CRESTS = [[853, 118], [385, 565], [-185, 606]].map(([x, z]) => ({ x, z, h: 3.6, L: 29 }));
// the three great roundabouts: { x, z, y, r (their middle line), name }
export const CIRCLES = [[0, 5, 'Sagar Circle'], [8, 8, 'Yantra Circle'], [12, 5, 'Lahar Circle']].map(([i, y, name]) => ({ x: LOOP.arcs[i].c[0], z: LOOP.arcs[i].c[1], r: LOOP.arcs[i].r, y, name, arc: LOOP.arcs[i] }));
const RINGS = 14; // half its width: six lanes
{
  const add = (part, pts, half, y, o = {}) => {
    const n = pts.length;
    const loop = part === 'main' || part === 'oval';
    let len = 0;
    const s = pts.map(([x, z], i) => {
      const [px, pz] = pts[loop && !i ? n - 2 : Math.max(0, i - 1)];
      const [nx, nz] = pts[loop && i === n - 1 ? 1 : Math.min(n - 1, i + 1)];
      const L = Math.hypot(nx - px, nz - pz) || 1;
      if (i) len += Math.hypot(x - px, z - pz);
      return { x, z, y, tx: (nx - px) / L, tz: (nz - pz) / L, s: len, bk: 0 };
    });
    const r = { id: ROADS.length, a: null, b: null, half, walk: 0, len, s, raised: true, highway: false, slip: false, coast: false, ring: true, part, loop, ...o };
    ROADS.push(r);
    return r;
  };
  const nearest = (s, x, z) => s.reduce((m, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(s[m].x - x, s[m].z - z) ? i : m), 0);
  const blur = (v, w) => v.map((_, i) => {
    let t = 0;
    for (let d = -w; d <= w; d++) t += v[(i + d + v.length) % v.length];
    return t / (2 * w + 1);
  });
  // how much each bend leans in: the outside is the higher side
  const lean = (r, k, most) => {
    const s = r.s.slice(0, -1);
    const n = s.length;
    let v = s.map((p, i) => {
      const a = s[(i + n - 1) % n];
      const b = s[(i + 1) % n];
      const h = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / 8; // (clockwise)
      if (r.part === 'main' && CIRCLES.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r + 40)) return 0;
      return Math.max(-most, Math.min(most, -h * k));
    });
    v = blur(blur(v, 5), 5);
    r.s.forEach((p, i) => (p.bk = v[i % n]));
  };
  const main = add('main', LOOP.pts, RINGS, 0);
  {
    const n = main.s.length - 1;
    const at = HIGH.map(([x, z, y]) => [nearest(main.s, x, z) % n, y]).sort((a, b) => a[0] - b[0]);
    let ys = main.s.slice(0, -1).map((_, i) => {
      let j = at.findIndex((q) => q[0] > i);
      if (j < 0) j = 0;
      const [b, a] = [at[j], at[(j + at.length - 1) % at.length]];
      const L = (b[0] - a[0] + n) % n || n;
      return a[1] + (b[1] - a[1]) * smooth(0, L, (i - a[0] + n) % n);
    });
    ys = blur(blur(ys, 6), 6);
    for (const c of CRESTS) {
      const k = nearest(main.s, c.x, c.z);
      c.i = k;
      for (let d = -10; d <= 10; d++) ys[(k + d + n) % n] += Math.max(0, c.h * (1 - Math.abs(d * 4) / c.L));
    }
    main.s.forEach((p, i) => (p.y = ys[i % n]));
    lean(main, 36, 0.16);
  }
  // the rest of the way round each great roundabout
  for (const c of CIRCLES) {
    const { a0, turn } = c.arc;
    const full = -Math.sign(turn) * (Math.PI * 2 - Math.abs(turn));
    const pts = [];
    for (let i = 0; i <= 400; i++) pts.push([c.x + Math.cos(a0 + (full * i) / 400) * c.r, c.z + Math.sin(a0 + (full * i) / 400) * c.r]);
    // (round it the same way as everybody else: clockwise)
    add('arc', even(turn > 0 ? pts.reverse() : pts, 4), RINGS, c.y);
  }
  const oval = add('oval', rounded([[-670, 502, 61.9], [-670, 378, 61.9], [-290, 378, 61.9], [-290, 502, 61.9]], 4).pts, 11, 5);
  lean(oval, 24, 0.3);
  add('strip', even([[-686, 540], [-128, 540]], 4), 10, 5);
  // ways on to it: [from a roundabout or null, points]
  for (const [a, pts, half] of [
    ['cw', [[-756, 300], [-762, 392]]], ['ce', [[754, 360], [758, 398]]], ['he', [[800, -84], [840, -20], [864, 40]]], ['hw', [[-800, -132], [-838, -84], [-853, -20]]],
    ['hn', [[300, -497], [372, -532], [446, -574]]], ['cb', [[-466, 300], [-466, 372]]],
    [null, [[62, 306], [86, 400], [160, 510], [262, 566]]], [null, [[-420, 506], [-450, 524], [-500, 537]], 5], [null, [[-140, 540], [-112, 570], [-64, 608]]],
  ]) add('link', curve(a ? [NODES[a], ...pts] : pts, 3), half || 6, 5, { a });
  // each comes in at the height of what it meets
  for (const r of ROADS) {
    if (r.part !== 'link' && r.part !== 'arc') continue;
    const on = r.s.map((p) => {
      let y = null;
      let bd = 1e9;
      for (const h of ROADS) if (h !== r && (h.highway || (h.ring && h.part !== 'link'))) for (const q of h.s) {
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < bd && d < h.half + r.half + 1.5) (bd = d), (y = q.y + ((q.x - p.x) * q.tz - (q.z - p.z) * q.tx) * (q.bk || 0));
      }
      return y;
    });
    if (r.part === 'arc') continue;
    const n = on.length;
    let i = 0;
    let y0 = on[0];
    if (r.a) {
      y0 = Math.max(0, rawHeight(...NODES[r.a]));
      while (r.s[i].s < NODE_R + 6) i++;
    } else while (on[i + 1] !== null) y0 = on[++i];
    let j = n - 1;
    while (on[j - 1] !== null && j > i + 2) j--;
    r.s.forEach((p, k) => {
      if (k <= i) return void (p.y = r.a ? y0 : on[k]);
      if (k >= j) return void (p.y = on[k]);
      const t = (p.s - r.s[i].s) / (r.s[j].s - r.s[i].s);
      p.y = y0 + (on[j] - y0) * (0.5 * t + 0.5 * t * t * (3 - 2 * t));
    });
  }
}
// where the races on them run: which road, from where, which way (1: as it's drawn), and whether it's a loop
export const TRACKS = {
  ring: { part: 'main', from: [-862, 60], dir: 1, loop: true },
  canyon: { part: 'main', from: [-850, -60], to: [853, -330], dir: 1 },
  sea: { part: 'main', from: [846, 330], to: [-640, 582], dir: 1 },
  oval: { part: 'oval', from: [-400, 502], dir: 1, loop: true },
  strip: { part: 'strip', from: [-672, 540], to: [-128, 540], dir: 1 },
  mile: { part: 'main', from: [-858, 440], to: [-660, -560], dir: 1 },
};

// a slip road meets its highway level: from where their edges touch it has the highway's own height, and
// climbs to that evenly from its roundabout
for (const r of ROADS) {
  if (!r.slip) continue;
  let join = null;
  for (const p of r.s) {
    let best = null;
    let bd = HW + r.half + 1.5;
    for (const h of ROADS) if (h.highway) for (const q of h.s) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd) (bd = d), (best = q);
    }
    if (best) {
      join ||= { s: p.s, y: best.y };
      p.y = best.y;
    }
  }
  if (!join) continue;
  const from = NODE_R + 1;
  for (const p of r.s) if (p.s < join.s) {
    const t = clamp((p.s - from) / (join.s - from), 0, 1);
    p.y = join.y * (0.85 * t + 0.15 * t * t * (3 - 2 * t));
  }
}

// every piece of road by where it is
const CELL = 16;
const grid = new Map();
const key = (i, j) => i * 4096 + j;
for (const r of ROADS) {
  r.s.forEach((p, i) => {
    if (!i) return;
    const q = r.s[i - 1];
    const pad = r.half + r.walk + 1;
    for (let a = Math.floor((Math.min(p.x, q.x) - pad) / CELL); a <= Math.floor((Math.max(p.x, q.x) + pad) / CELL); a++)
      for (let b = Math.floor((Math.min(p.z, q.z) - pad) / CELL); b <= Math.floor((Math.max(p.z, q.z) + pad) / CELL); b++) {
        const k = key(a, b);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(r, i);
      }
  });
}
// calls back with (road, height, distance from the middle line, segment) for each piece over a point
export function roadsAt(x, z, fn) {
  const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return;
  for (let k = 0; k < list.length; k += 2) {
    const r = list[k];
    const i = list[k + 1];
    const a = r.s[i - 1];
    const b = r.s[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
    if (t < -0.25 || t > 1.25) continue;
    const u = clamp(t, 0, 1);
    const d = Math.hypot(x - a.x - dx * u, z - a.z - dz * u);
    if (d > r.half + r.walk + 0.4) continue;
    let y = a.y + (b.y - a.y) * u;
    if (r.ring) y += ((a.x - x) * a.tz - (a.z - z) * a.tx) * (a.bk + (b.bk - a.bk) * u); // (a bend that leans)
    fn(r, y, d, i);
  }
}
// how far (roughly) a spot is from the edge of any road or roundabout; negative on it
// (the roads in short runs, each with the box it fits in, so whole stretches can be passed over at once)
let runs = null;
function makeRuns() {
  runs = [];
  for (const r of ROADS) for (let i = 0; i < r.s.length; i += 32) {
    const q = { p: [], e: r.half + r.walk, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
    for (let k = i; k < Math.min(i + 32, r.s.length); k += 2) {
      const { x, z } = r.s[k];
      q.p.push(x, z);
      if (x < q.x0) q.x0 = x;
      if (x > q.x1) q.x1 = x;
      if (z < q.z0) q.z0 = z;
      if (z > q.z1) q.z1 = z;
    }
    runs.push(q);
  }
}
const HUBS = Object.values(NODES);
export function roadGap(x, z, most = 40) {
  if (!runs) makeRuns();
  let g = most;
  for (const q of runs) {
    const m = g + q.e;
    if (m <= 0 || x < q.x0 - m || x > q.x1 + m || z < q.z0 - m || z > q.z1 + m) continue;
    let best = m * m;
    for (let i = 0; i < q.p.length; i += 2) {
      const dx = q.p[i] - x;
      const dz = q.p[i + 1] - z;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    if (best < m * m) g = Math.sqrt(best) - q.e;
  }
  for (const [nx, nz] of HUBS) g = Math.min(g, Math.hypot(nx - x, nz - z) - NODE_R);
  return g;
}
export function nearRoad(x, z) {
  let best = null;
  let bd = Infinity;
  for (const r of ROADS) {
    if (r.raised) continue;
    for (const p of r.s) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) (bd = d), (best = p);
    }
  }
  return best;
}

// ---------- the ground as it's walked on ----------
export const G = { x0: -920, z0: -640, step: 5, nx: 369, nz: 257 };
export const NODE_Y = Object.fromEntries(Object.entries(NODES).map(([k, [x, z]]) => [k, k === 'hs' ? 1.4 : Math.max(0, rawHeight(x, z))]));
// every road is graded: level at its roundabouts, and never steeper than a car can enjoy
for (const r of ROADS) {
  if (r.ring) continue;
  const n = r.s.length;
  const most = r.raised ? 0.12 : 0.085;
  const fix = r.s.map((p) => {
    if (r.a && p.s < 30) return NODE_Y[r.a];
    if (r.b && r.len - p.s < 30) return NODE_Y[r.b];
    return null;
  });
  if (r.raised) {
    r.s.forEach((p) => {
      for (const [k, d] of [[r.a, p.s], [r.b, r.len - p.s]]) if (k && d < 75) p.y = NODE_Y[k] + (p.y - NODE_Y[k]) * smooth(30, 75, d);
    });
    continue;
  }
  for (let k = 0; k < 400; k++) {
    for (let i = 0; i < n; i++) {
      if (fix[i] !== null) (r.s[i].y = fix[i]);
      else r.s[i].y = (r.s[i - 1].y + r.s[i].y * 2 + r.s[i + 1].y) / 4;
    }
    let steep = 0;
    for (let i = 1; i < n; i++) steep = Math.max(steep, Math.abs(r.s[i].y - r.s[i - 1].y) / (r.s[i].s - r.s[i - 1].s));
    if (k > 12 && steep < most) break;
  }
}
export const H = new Float32Array(G.nx * G.nz);
for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) H[j * G.nx + i] = rawHeight(G.x0 + i * G.step, G.z0 + j * G.step);
{
  const best = new Float32Array(H.length).fill(1e9);
  const near = new Float32Array(H.length).fill(1e9);
  const level = new Float32Array(H.length);
  const lay = (x, z, y, flat, fade) => {
    const R = flat + fade;
    for (let j = Math.floor((z - R - G.z0) / G.step); j <= (z + R - G.z0) / G.step + 1; j++)
      for (let i = Math.floor((x - R - G.x0) / G.step); i <= (x + R - G.x0) / G.step + 1; i++) {
        if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) continue;
        const k = j * G.nx + i;
        const c = Math.hypot(G.x0 + i * G.step - x, G.z0 + j * G.step - z);
        const d = Math.max(0, c - flat);
        if (d < best[k] || (d === best[k] && c < near[k])) (best[k] = d), (near[k] = c), (level[k] = y);
      }
  };
  // the ring first: a cutting through the hills, with long slopes to it
  {
    const FADE = 46;
    for (const r of ROADS) if (r.ring) for (const p of r.s) {
      const raw = rawHeight(p.x, p.z);
      p.up = p.y > raw + 0.25;
      if (!p.up) lay(p.x, p.z, p.y - r.half * Math.abs(p.bk) - 0.12, r.half + 5, FADE);
      else if (p.y < raw + 14) lay(p.x, p.z, Math.min(raw, p.y - r.half * Math.abs(p.bk) - 2.4), r.half + 3, FADE); // (nothing beside it stands over it)
    }
    for (const c of CIRCLES) if (rawHeight(c.x, c.z) > SEA + 1) lay(c.x, c.z, c.y - 0.3, c.r + 18, FADE);
    for (let k = 0; k < H.length; k++) {
      if (best[k] < FADE && H[k] > -0.4) {
        const w = 1 - smooth(0, FADE, best[k]);
        H[k] += (level[k] - H[k]) * w;
      }
      best[k] = near[k] = 1e9;
    }
  }
  for (const r of ROADS) for (const p of r.s) {
    if (r.ring) continue;
    const raw = rawHeight(p.x, p.z);
    p.up = r.raised ? p.y > raw + 0.25 : raw < -0.5; // carried on a bridge or flyover
    if (!p.up) lay(p.x, p.z, p.y, r.half + r.walk + 5, 16);
  }
  for (const [k, [x, z]] of Object.entries(NODES)) lay(x, z, NODE_Y[k], NODE_R + 6, 14);
  for (let k = 0; k < H.length; k++) if (best[k] < 16) {
    const w = 1 - smooth(0, 16, best[k]);
    // (banks and beds stay as they are)
    if (H[k] > -0.4 || !best[k]) H[k] += (level[k] - (best[k] ? 0 : 0.1) - H[k]) * w;
  }
  // nothing pokes up through a road: where the land stands higher than one, it's cut down to it
  for (let pass = 0; pass < 2; pass++) for (const r of ROADS) for (const p of r.s) for (let o = -r.half - r.walk; o <= r.half + r.walk + 0.1; o += (r.half + r.walk) / 4) {
    const x = p.x + p.tz * o;
    const z = p.z - p.tx * o;
    const i = Math.floor((x - G.x0) / G.step);
    const j = Math.floor((z - G.z0) / G.step);
    if (i < 0 || j < 0 || i >= G.nx - 1 || j >= G.nz - 1) continue;
    const y = p.y - o * (p.bk || 0);
    const over = ground(x, z) - (y - 0.05);
    if (over > 0 && over < 4) for (const k of [0, 1, G.nx, G.nx + 1]) H[j * G.nx + i + k] = Math.min(H[j * G.nx + i + k], y - 0.1);
  }
}
export function ground(x, z) {
  const fx = clamp((x - G.x0) / G.step, 0, G.nx - 1.001);
  const fz = clamp((z - G.z0) / G.step, 0, G.nz - 1.001);
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const k = j * G.nx + i;
  const a = H[k];
  const b = H[k + 1];
  const c = H[k + G.nx];
  const d = H[k + G.nx + 1];
  // (split along the same diagonal as the mesh)
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
