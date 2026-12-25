// (Pink City island) The Skyway: an elevated ring road over the flower road, carried on pink
// sandstone portals with cusped Rajput arches (you drive under them down below), lined with
// parapets, lanterns and neon, and spanned every so often by a neon torana. Three ramps climb to it
// along side streets from the boulevard, and six Jaipur-cyberpunk towers (stepped sandstone tiers,
// jharokha balconies, neon edges and a gold chhatri crown) stand beside it on podiums you can drive
// onto over short bridges. All of it is a floor in levels.js, so you can walk, ride and drive on it.
import { TITLES, HONOURS } from './areas.js';
import * as THREE from 'three';
import { groundAt, walkY, SEA_LEVEL } from './world.js';
import { FLOORS, CORES } from './levels.js';
import { art, artModel, artReady } from './cityart.js';
import { Buckets } from './city.js';
import { canvasTexture } from './materials.js';

const TAU = Math.PI * 2;
const keep = (m) => ((m.userData.looked = true), m);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export const DECK_HALF = 4.2; // the carriageway up top
const RAIL = 0.45; // parapet thickness
const COL = 4.8; // portal columns, out from the centre line
const LIFT = 6.4; // over the ground, give or take
const RAMP_W = 2.9;
const PODIUM = 9.5;
const CORE = 5.6;
const NR = 720;
// the Sky Loop, a level higher: through every tower, 16 m over its podium; spirals climb to it
export const UP = 16;
const UP_HALF = 3.4;
const COLLAR = PODIUM - 0.9; // inside the spiral's inner rail
const HELIX_R = 11.4;
const HELIX_W = 1.5;
const HELIX_OUT = HELIX_R + HELIX_W + RAIL + 0.5; // all of it, posts included
const SPAN = (7 * Math.PI) / 2 - 0.45;
const ENTRY = 0.9; // the stretch of its foot that meets the podium // the spiral's sweep: from just past the bridge round to the loop

// ---------- the plan (before the city's lots go in, so they keep clear) ----------

export function planSkyway({ R2, BR, bHalf, roadHalf, streets, clear }) {
  // the deck: a smooth line over the highest ground under it, never less than ~6 m clear
  const raw = new Float32Array(NR);
  for (let i = 0; i < NR; i++) {
    const a = (i / NR) * TAU;
    const r = R2(a);
    let hi = -Infinity;
    for (const o of [-COL, -2, 0, 2, COL]) hi = Math.max(hi, groundAt(Math.cos(a) * (r + o), Math.sin(a) * (r + o)));
    raw[i] = hi;
  }
  const win = (src, k, max) => {
    const out = new Float32Array(NR);
    for (let i = 0; i < NR; i++) {
      let acc = max ? -Infinity : 0;
      for (let j = -k; j <= k; j++) {
        const v = src[(i + j + NR) % NR];
        acc = max ? Math.max(acc, v) : acc + v;
      }
      out[i] = max ? acc : acc / (2 * k + 1);
    }
    return out;
  };
  let Y = win(win(raw, 12, true), 18, false);
  for (let i = 0; i < NR; i++) Y[i] = Math.max(Y[i] + LIFT, raw[i] + 5.6);
  Y = win(Y, 8, false);
  for (let i = 0; i < NR; i++) Y[i] = Math.max(Y[i], raw[i] + 5.2);
  const ringY = (a) => {
    const u = ((((a / TAU) % 1) + 1) % 1) * NR;
    const i = Math.floor(u);
    const f = u - i;
    return Y[i % NR] * (1 - f) + Y[(i + 1) % NR] * f;
  };

  // three ramps, up side streets from the boulevard
  const side = streets.filter((s) => !s.avenue && s.r0 < R2(s.a) - 25 && s.r1 > R2(s.a) + 5);
  const ramps = [];
  for (const deg of [50, 170, 290]) {
    const want = (deg * Math.PI) / 180;
    const s = side.slice().sort((p, q) => Math.abs(angDiff(p.a, want)) - Math.abs(angDiff(q.a, want)))[0];
    if (!s || Math.abs(angDiff(s.a, want)) > 0.4 || ramps.some((r) => r.a === s.a)) continue;
    const a = s.a;
    const rb = s.r0 + 0.6;
    // the solid end stops short of the road below; the deck reaches over to it
    const rt = R2(a) - roadHalf - 0.8;
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    const gb = walkY(ux * rb, uz * rb);
    ramps.push({ a, ux, uz, rb, rt, gb, top: ringY(a), W: RAMP_W });
  }
  const rampY = (p, r) => {
    const u = Math.min(1, Math.max(0, (r - p.rb) / (p.rt - p.rb)));
    return p.gb + (p.top - p.gb) * (0.85 * u + 0.15 * u * u * (3 - 2 * u));
  };

  // six towers beside the skyway, between the side streets, each on a podium
  const towers = [];
  for (const deg of [40, 80, 160, 200, 280, 320]) {
    for (const [dd, dr] of [[0, 20], [2, 20], [-2, 20], [4, 21], [-4, 21], [0, 22], [6, 20], [-6, 20], [8, 21], [-8, 21]]) {
      const a = ((deg + dd) * Math.PI) / 180;
      const rc = R2(a) - dr;
      const x = Math.cos(a) * rc;
      const z = Math.sin(a) * rc;
      if (rc - PODIUM < BR(a) + bHalf + 2) continue;
      // (the spiral round it clears the skyway's portals)
      if (dr < HELIX_OUT + COL + 1.2) continue;
      if (groundAt(x, z) < SEA_LEVEL + 2) continue;
      if (streets.some((s) => !s.avenue && rc > s.r0 - 16 && rc < s.r1 + 16 && Math.abs(Math.sin(angDiff(s.a, a))) * rc < HELIX_OUT + 3)) continue;
      if (ramps.some((p) => Math.abs(Math.sin(angDiff(p.a, a))) * rc < HELIX_OUT + p.W + 3)) continue;
      if (!clear(x, z, HELIX_OUT + 1)) continue;
      towers.push({ a, x, z, rc, dr, y: ringY(a), deg });
      break;
    }
  }
  const bridges = towers.map((t) => ({ a: t.a, ux: Math.cos(t.a), uz: Math.sin(t.a), r0: t.rc + PODIUM - 0.4, r1: R2(t.a) - DECK_HALF + 0.4, W: 2.8, y: t.y }));

  // the Sky Loop: round the island through the towers, easing in height and radius between them
  const ts = towers.slice().sort((p, q) => p.a - q.a);
  const between = (a, key) => {
    a = ((a % TAU) + TAU) % TAU;
    let k = ts.length - 1;
    for (let i = 0; i < ts.length; i++) if (ts[i].a <= a) k = i;
    const t0 = ts[k];
    const t1 = ts[(k + 1) % ts.length];
    let span = t1.a - t0.a;
    if (span <= 0) span += TAU;
    let d = a - t0.a;
    if (d < 0) d += TAU;
    const p0 = 15 / t0.rc;
    const p1 = 15 / t1.rc;
    let u = Math.min(1, Math.max(0, (d - p0) / Math.max(1e-3, span - p0 - p1)));
    u = u * u * (3 - 2 * u);
    return key(t0) * (1 - u) + key(t1) * u;
  };
  const loop = ts.length >= 2;
  const upY = (a) => between(a, (t) => t.y + UP);
  const upR = (a) => R2(a) - between(a, (t) => t.dr);
  for (const t of towers) {
    t.top = t.y + UP;
    // the spiral starts just past the bridge and comes out on the loop, on the far side from the island
    t.phi0 = t.a + 0.45;
    t.tx = -Math.sin(t.a);
    t.tz = Math.cos(t.a);
  }
  const helixY = (t, d) => t.y + (UP * d) / SPAN;
  // the upper level's height at (x, z): the collar round a tower, or the loop
  const upAt = (x, z) => {
    for (const t of towers) if (Math.hypot(x - t.x, z - t.z) < COLLAR + 0.5) return t.top;
    return upY(Math.atan2(z, x));
  };
  // a lap of the loop for traffic: dir 1 keeps to the outside and swings out round the towers'
  // cores, dir -1 the inside
  const upPoints = (dir) => {
    const pts = [];
    for (let k = 0; k < NR; k++) {
      const i = dir > 0 ? k : NR - k;
      const a = (i / NR) * TAU;
      let lat = dir * 1.3;
      const r = upR(a);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      for (const t of towers) {
        const sAlong = (x - t.x) * t.tx + (z - t.z) * t.tz;
        if (Math.abs(sAlong) < 12 && Math.hypot(x - t.x, z - t.z) < 14) lat += dir * 5.8 * Math.cos((Math.PI * sAlong) / 24) ** 2;
      }
      pts.push([Math.cos(a) * (r + lat), Math.sin(a) * (r + lat)]);
    }
    return pts;
  };

  // where something of the skyway stands (for the lots, fields and trees to keep clear of);
  // corridor: the deck and its portals too (the ground road under it is clear anyway)
  const along = (p, x, z, r0, r1, W, pad) => {
    const r = x * p.ux + z * p.uz;
    const lat = -x * p.uz + z * p.ux;
    return Math.abs(lat) < W + pad && r > r0 - pad && r < r1 + pad;
  };
  function blocked(x, z, pad = 0, corridor = true) {
    if (corridor) {
      const r = Math.hypot(x, z);
      if (Math.abs(r - R2(Math.atan2(z, x))) < COL + 0.7 + pad) return true;
    }
    for (const p of ramps) if (along(p, x, z, p.rb, p.rt, p.W + RAIL + 0.3, pad)) return true;
    for (const t of towers) if (Math.hypot(t.x - x, t.z - z) < HELIX_OUT + pad) return true;
    if (corridor && loop) {
      const r = Math.hypot(x, z);
      if (r > 190 && r < 245 && Math.abs(r - upR(Math.atan2(z, x))) < UP_HALF + RAIL + 0.8 + pad) return true;
    }
    for (const b of bridges) if (along(b, x, z, b.r0, b.r1, b.W + RAIL, pad)) return true;
    return false;
  }

  // the floors
  const floors = [];
  floors.push({
    name: 'skyway',
    solid: false,
    at(x, z) {
      const r = Math.hypot(x, z);
      if (r < 222 || r > 250) return null;
      const a = Math.atan2(z, x);
      return Math.abs(r - R2(a)) <= DECK_HALF ? ringY(a) : null;
    },
  });
  for (const p of ramps) {
    floors.push({
      name: 'ramp',
      solid: true,
      at(x, z) {
        const r = x * p.ux + z * p.uz;
        if (r < p.rb || r > p.rt) return null;
        const lat = -x * p.uz + z * p.ux;
        return Math.abs(lat) <= p.W ? rampY(p, r) : null;
      },
    });
  }
  for (const t of towers) {
    floors.push({
      name: 'podium',
      solid: true,
      at(x, z) {
        const d = Math.hypot(x - t.x, z - t.z);
        return d >= CORE && d <= PODIUM ? t.y : null;
      },
    });
  }
  for (const b of bridges) {
    floors.push({
      name: 'bridge',
      solid: false,
      at(x, z) {
        const r = x * b.ux + z * b.uz;
        if (r < b.r0 || r > b.r1) return null;
        return Math.abs(-x * b.uz + z * b.ux) <= b.W ? b.y : null;
      },
    });
  }
  if (loop) {
    floors.push({
      name: 'sky loop',
      solid: false,
      at(x, z) {
        const r = Math.hypot(x, z);
        if (r < 195 || r > 240) return null;
        const a = Math.atan2(z, x);
        if (Math.abs(r - upR(a)) > UP_HALF) return null;
        for (const t of towers) if (Math.hypot(x - t.x, z - t.z) < COLLAR - 0.2) return null;
        return upY(a);
      },
    });
    for (const t of towers) {
      floors.push({
        name: 'collar',
        solid: false,
        at(x, z) {
          const d = Math.hypot(x - t.x, z - t.z);
          return d >= CORE && d <= COLLAR ? t.top : null;
        },
      });
      floors.push({
        name: 'spiral',
        solid: false,
        at(x, z, prevY) {
          const dx = x - t.x;
          const dz = z - t.z;
          const dist = Math.hypot(dx, dz);
          if (dist < PODIUM - 0.3 || dist > HELIX_R + HELIX_W) return null;
          let d0 = (Math.atan2(dz, dx) - t.phi0) % TAU;
          if (d0 < 0) d0 += TAU;
          // (at its foot it widens to meet the podium's edge)
          if (dist < HELIX_R - HELIX_W) return d0 < ENTRY && (prevY === undefined || helixY(t, d0) <= prevY + 0.6) ? helixY(t, d0) : null;
          // the turn nearest your feet that you could step onto
          let best = null;
          for (let d = d0; d <= SPAN; d += TAU) {
            const y = helixY(t, d);
            if (prevY !== undefined && y > prevY + 0.6) break;
            best = y;
          }
          return best;
        },
      });
    }
  }
  return { R2, ringY, rampY, ramps, towers, bridges, floors, blocked, streets: side, loop, upY, upR, upAt, upPoints, helixY };
}

// ---------- the look ----------

const ID = new THREE.Matrix4();
let MT = null;
function mats() {
  if (MT) return MT;
  // carved sandstone: a row of white cusped arches over a gold band, for the fascias and walls
  const fascia = canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#e59a86';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#c9735f';
    c.fillRect(0, h - 18, w, 18);
    c.fillStyle = '#f2c24e';
    c.fillRect(0, h - 24, w, 6);
    c.fillRect(0, 4, w, 4);
    c.strokeStyle = '#fbf3e4';
    c.lineWidth = 5;
    for (let k = 0; k < 4; k++) {
      const cx = (k + 0.5) * (w / 4);
      const bw = w / 4 - 18;
      const top = 22;
      const base = h - 32;
      c.beginPath();
      c.moveTo(cx - bw / 2, base);
      c.lineTo(cx - bw / 2, top + 30);
      // three lobes, then the point
      c.arc(cx - bw / 3.2, top + 30, bw / 6, Math.PI, Math.PI * 1.6);
      c.quadraticCurveTo(cx - 6, top + 4, cx, top);
      c.quadraticCurveTo(cx + 6, top + 4, cx + bw / 6.5, top + 14);
      c.arc(cx + bw / 3.2, top + 30, bw / 6, Math.PI * 1.4, 0);
      c.lineTo(cx + bw / 2, base);
      c.stroke();
      c.fillStyle = 'rgba(120,40,50,0.28)';
      c.fill();
    }
  });
  fascia.wrapS = fascia.wrapT = THREE.RepeatWrapping;
  // tower glass: night-violet curtain wall, windows lit in rose, cyan and amber
  const windows = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = '#231a40';
    c.fillRect(0, 0, w, h);
    const lit = ['#ff8fd0', '#7ff3ff', '#ffd27a', '#fff1cf'];
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let y = 6; y < h; y += 16) {
      for (let x = 4; x < w; x += 12) {
        c.fillStyle = rnd() < 0.55 ? lit[Math.floor(rnd() * lit.length)] : '#3a2d63';
        c.fillRect(x, y, 8, 10);
      }
    }
    c.fillStyle = 'rgba(242,194,78,0.8)';
    for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 3, h);
  });
  windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
  windows.repeat.set(3, 3);
  const podiumMap = fascia.clone();
  podiumMap.repeat.set(12, 3);
  podiumMap.needsUpdate = true;
  const neon = (color) => keep(new THREE.MeshBasicMaterial({ color, toneMapped: false, side: THREE.DoubleSide }));
  const std = (color, extra = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide, ...extra }));
  MT = {
    road: std('#2b2442', { roughness: 0.7 }),
    fascia: std('#ffffff', { map: fascia, emissive: '#e59a86', emissiveIntensity: 0.08 }),
    sand: std('#e59a86', { emissive: '#e59a86', emissiveIntensity: 0.08 }),
    plinth: std('#d98c78', { emissive: '#d98c78', emissiveIntensity: 0.06 }),
    // seen only from below, in the deck's own shade: lit warmer so it isn't a brown slab
    under: std('#f2c0ae', { emissive: '#e59a86', emissiveIntensity: 0.2 }),
    podium: std('#ffffff', { map: podiumMap, emissive: '#e59a86', emissiveIntensity: 0.08 }),
    lime: std('#fbf3e4'),
    dark: std('#221c3c', { roughness: 0.45, metalness: 0.6 }),
    facade: keep(new THREE.MeshStandardMaterial({ map: windows, emissiveMap: windows, emissive: '#ffffff', emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.5 })),
    gold: keep(new THREE.MeshPhysicalMaterial({ color: '#f2c24e', metalness: 1, roughness: 0.22, emissive: '#6a3d00', emissiveIntensity: 0.4, clearcoat: 0.6, side: THREE.DoubleSide })),
    lantern: neon('#ffd27a'),
    // (lines of lamplight along the decks)
    cyan: neon('#ffd9a0'),
    magenta: neon('#ffb46a'),
    edge: std('#4f9a80', { metalness: 0.3, roughness: 0.6 }),
    white: neon('#fff6ea'),
  };
  if (artReady()) {
    const two = { side: THREE.DoubleSide };
    Object.assign(MT, {
      road: art('road', { color: '#6d6470', envMapIntensity: 0.8, ...two }),
      fascia: art('frieze', two),
      sand: art('stone', { color: '#f2ab96', emissive: '#e59a86', emissiveIntensity: 0.06, ...two }),
      plinth: art('stone', { color: '#d98c78', emissive: '#d98c78', emissiveIntensity: 0.05, ...two }),
      lime: art('stone', { color: '#fbf3e4', ...two }),
      podium: art('haveli', two),
      facade: art('rose', { color: new THREE.Color(1.3, 1.34, 1.3) }),
      facade2: art('verdi', { color: new THREE.Color(1.25, 1.25, 1.22) }),
      edge: art('patina', { roughness: 0.62, metalness: 0.3 }),
    });
  }
  return MT;
}

// a holographic sign: a word in neon on a dark glass panel
// (the arches over the road name his work, the towers what it won: areas.js)
const signCache = new Map();
export function signMat(word, color, k = 1) {
  const key = word + color + k;
  if (signCache.has(key)) return signCache.get(key);
  const t = canvasTexture(512 * k, 160, (c, w, h) => {
    c.fillStyle = '#541722';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = color;
    c.lineWidth = 8;
    c.strokeRect(10, 10, w - 20, h - 20);
    let size = 84;
    do c.font = `800 ${size}px system-ui, sans-serif`;
    while (c.measureText(word).width > w - 56 && (size -= 4) > 28);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = color;
    c.shadowBlur = 24;
    c.fillStyle = '#ffffff';
    c.fillText(word, w / 2, h / 2 + 4);
    c.fillStyle = color;
    c.globalAlpha = 0.6;
    c.fillText(word, w / 2, h / 2 + 4);
  });
  const m = keep(new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  signCache.set(key, m);
  return m;
}

// the same sign on both sides, so it never reads backwards
export function sign2(B, mat, w, h, x, y, z, yaw) {
  for (const s of [0, Math.PI]) {
    const g = new THREE.PlaneGeometry(w, h);
    g.rotateY(yaw + s);
    g.translate(x + Math.sin(yaw + s) * 0.08, y, z + Math.cos(yaw + s) * 0.08);
    B.put(mat, g);
  }
}

// two rails, one quad between each pair of points along them; skip(i) leaves a gap
const A = new THREE.Vector3();
const Bv = new THREE.Vector3();
const C = new THREE.Vector3();
const D = new THREE.Vector3();
function loft(B, mat, n, rail0, rail1, skip = null, uLen = 6) {
  const pos = [];
  const uv = [];
  let u0 = 0;
  for (let i = 0; i < n; i++) {
    rail0(i, A);
    rail1(i, Bv);
    rail0(i + 1, C);
    rail1(i + 1, D);
    const u1 = u0 + A.distanceTo(C) / uLen;
    if (!skip || !skip(i)) {
      pos.push(A.x, A.y, A.z, Bv.x, Bv.y, Bv.z, C.x, C.y, C.z, Bv.x, Bv.y, Bv.z, D.x, D.y, D.z, C.x, C.y, C.z);
      uv.push(u0, 0, u0, 1, u1, 0, u0, 1, u1, 1, u1, 0);
    }
    u0 = u1;
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  B.put(mat, g);
}
// where a parapet stops at a gap, its cut end is closed: it's a wall, not two sheets
function caps(B, mat, n, skip, inner, outer, h, ring = true) {
  for (let i = ring ? 0 : 1; i < n; i++) {
    if (!!skip(i) === !!skip((i - 1 + n) % n)) continue;
    const at = (p, dy) => (k, v) => (p(i, v), (v.y += dy + k * h), v);
    loft(B, mat, 1, at(inner, 0), at(outer, 0));
  }
}
function put(B, mat, geo, x, y, z, yaw = 0) {
  if (yaw) geo.rotateY(yaw);
  geo.translate(x, y, z);
  B.put(mat, geo);
}

// ---------- building it ----------

export function buildSkyway(scene, plan, { colliders, lite = false }) {
  const M = mats();
  const B = new Buckets();
  const { R2, ringY, rampY, ramps, towers, bridges } = plan;
  const pt = (i, off, dy, v) => {
    const a = (i / NR) * TAU;
    const r = R2(a) + off;
    return v.set(Math.cos(a) * r, ringY(a) + dy, Math.sin(a) * r);
  };
  // where the ramps and bridges come in from the inside, the inner parapet opens
  const joins = [...ramps.map((p) => ({ a: p.a, W: p.W + RAIL + 0.2 })), ...bridges.map((b) => ({ a: b.a, W: b.W + RAIL + 0.2 }))];
  const gapAt = (a) => joins.some((j) => Math.abs(angDiff(a, j.a)) * 236 < j.W);
  const inGap = (i) => gapAt(((i + 0.5) / NR) * TAU);
  const R = (off, dy) => (i, v) => pt(i, off, dy, v);
  const H = DECK_HALF;
  // the deck: road, underside, fascias, parapets, lines and neon
  loft(B, M.road, NR, R(-H, 0), R(H, 0));
  loft(B, M.under, NR, R(-H - RAIL, -1), R(H + RAIL, -1));
  // strip lights under the deck, either side of the road below
  for (const s of [-1, 1]) loft(B, M.cyan, NR, R(s * 1.6, -1.01), R(s * 1.75, -1.01));
  for (const s of [-1, 1]) {
    const o = s * (H + RAIL);
    loft(B, M.fascia, NR, R(o, -1.05), R(o, 0), null, 6);
    const gap = s < 0 ? inGap : null;
    loft(B, M.fascia, NR, R(o, 0), R(o, 1.0), gap, 6);
    loft(B, M.sand, NR, R(s * H, 1.0), R(o, 1.0), gap);
    loft(B, M.sand, NR, R(s * H, 0), R(s * H, 1.0), gap);
    if (gap) caps(B, M.sand, NR, gap, R(s * H, 0), R(o, 0), 1);
    loft(B, M.cyan, NR, R(s * H, 1.01), R(s * (H + 0.09), 1.01), gap);
    loft(B, M.magenta, NR, R(o - s * 0.12, -1.06), R(o, -1.06));
    loft(B, M.white, NR, R(s * (H - 0.45), 0.02), R(s * (H - 0.3), 0.02), gap);
  }
  loft(B, M.lantern, NR, R(-0.09, 0.025), R(0.09, 0.025), (i) => i % 3 === 2);

  // portals every ~26 m: two octagonal columns, a beam, a cusped arch you drive under below
  const crossings = [...plan.streets.map((s) => s.a), ...joins.map((j) => j.a)];
  const portals = [];
  for (let i = 0; i < NR; i += 13) {
    const a = (i / NR) * TAU;
    if (crossings.some((c) => Math.abs(angDiff(a, c)) * 236 < 9)) continue;
    const top = ringY(a) - 1.0;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r = R2(a);
    let wet = false;
    for (const s of [-1, 1]) if (groundAt(ca * (r + s * COL), sa * (r + s * COL)) < SEA_LEVEL + 0.3) wet = true;
    if (wet) continue;
    portals.push(a);
    for (const s of [-1, 1]) {
      const x = ca * (r + s * COL);
      const z = sa * (r + s * COL);
      const gy = groundAt(x, z);
      const h = top - gy + 0.6;
      put(B, M.plinth, new THREE.BoxGeometry(1.7, 0.7, 1.7), x, gy + 0.2, z, -a);
      put(B, M.sand, new THREE.CylinderGeometry(0.55, 0.62, h, 8), x, gy - 0.6 + h / 2, z);
      put(B, M.gold, new THREE.CylinderGeometry(0.8, 0.6, 0.4, 8), x, top - 0.2, z);
      put(B, M.cyan, new THREE.CylinderGeometry(0.66, 0.66, 0.08, 8, 1, true), x, gy + 2.2, z);
      colliders.push({ x, z, r: 0.75 });
    }
    // the beam and the arch, across the road below
    put(B, M.sand, new THREE.BoxGeometry(2 * COL + 1.6, 0.8, 1.2), ca * r, top - 0.43, sa * r, -a);
    const arch = new THREE.TorusGeometry(COL - 0.35, 0.24, 6, 30, Math.PI);
    put(B, M.gold, arch, ca * r, top - 0.8 - (COL - 0.35), sa * r, -a);
    const glowArch = new THREE.TorusGeometry(COL - 0.75, 0.06, 4, 30, Math.PI);
    put(B, M.magenta, glowArch, ca * r, top - 0.8 - (COL - 0.35), sa * r, -a);
    // lanterns on the parapets up top
    for (const s of [-1, 1]) {
      if (s < 0 && gapAt(a)) continue;
      const x = ca * (r + s * (H + RAIL / 2));
      const z = sa * (r + s * (H + RAIL / 2));
      const y = ringY(a) + 1;
      put(B, M.gold, new THREE.CylinderGeometry(0.06, 0.08, 1.6, 6), x, y + 0.8, z);
      put(B, M.lantern, new THREE.OctahedronGeometry(0.26), x, y + 1.8, z);
    }
  }

  // toranas over the deck: slim pylons and a neon-lined arch, with a word between
  let w = 0;
  for (let k = 0; k < portals.length; k += lite ? 8 : 5) {
    const a = portals[k];
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r = R2(a);
    const y = ringY(a) + 1;
    for (const s of [-1, 1]) put(B, M.sand, new THREE.CylinderGeometry(0.28, 0.34, 3.4, 8), ca * (r + s * (H + RAIL / 2)), y + 1.7, sa * (r + s * (H + RAIL / 2)));
    const cy = y + 3.4;
    put(B, M.gold, new THREE.TorusGeometry(H + RAIL / 2, 0.26, 6, 32, Math.PI), ca * r, cy, sa * r, -a);
    put(B, M.cyan, new THREE.TorusGeometry(H + RAIL / 2 + 0.38, 0.06, 4, 32, Math.PI), ca * r, cy, sa * r, -a);
    put(B, M.magenta, new THREE.TorusGeometry(H + RAIL / 2 - 0.36, 0.07, 4, 32, Math.PI), ca * r, cy, sa * r, -a);
    // facing along the road, both ways
    sign2(B, signMat(TITLES[w++ % TITLES.length], w % 2 ? '#ffd27a' : '#ffe9c0'), 5.8, 1.8, ca * r, cy + H - 1.9, sa * r, -a);
  }

  // the ramps: a road on a solid sandstone wedge, parapets rising with it, neon along the top
  for (const p of ramps) {
    const n = Math.ceil((p.rt - p.rb) / 1.5);
    const at = (i, lat, v) => {
      const r = p.rb + ((p.rt - p.rb) * i) / n;
      return v.set(p.ux * r - p.uz * lat, rampY(p, r), p.uz * r + p.ux * lat);
    };
    const rise = (v) => Math.min(1, Math.max(0, v.y - walkY(v.x, v.z)));
    const top = (lat, dy) => (i, v) => (at(i, lat, v), (v.y += dy), v);
    const wallTop = (lat) => (i, v) => (at(i, lat, v), (v.y += rise(v)), v);
    const foot = (lat) => (i, v) => (at(i, lat, v), (v.y = groundAt(v.x, v.z) - 0.4), v);
    loft(B, M.road, n, top(-p.W, 0), top(p.W, 0));
    loft(B, M.lantern, n, top(-0.09, 0.025), top(0.09, 0.025), (i) => i % 3 === 2);
    for (const s of [-1, 1]) {
      const o = s * (p.W + RAIL);
      loft(B, M.fascia, n, foot(o), wallTop(o), null, 6);
      loft(B, M.sand, n, wallTop(s * p.W), wallTop(o));
      loft(B, M.sand, n, top(s * p.W, 0), wallTop(s * p.W));
      loft(B, M.cyan, n, wallTop(s * p.W), (i, v) => (wallTop(s * (p.W + 0.09))(i, v), (v.y += 0.01), v));
    }
    // the end wall, facing the road below
    const end = (dy) => (k, v) => {
      const lat = -p.W - RAIL + ((2 * (p.W + RAIL)) * k) / 4;
      v.set(p.ux * p.rt - p.uz * lat, 0, p.uz * p.rt + p.ux * lat);
      v.y = dy === null ? groundAt(v.x, v.z) - 0.4 : rampY(p, p.rt) + dy;
      return v;
    };
    loft(B, M.fascia, 4, end(null), end(0), null, 6);
    // a neon totem at the foot: SKYWAY, this way up
    const tl = p.W + RAIL + 1.6;
    const tx = p.ux * (p.rb + 3) - p.uz * tl;
    const tz = p.uz * (p.rb + 3) + p.ux * tl;
    const ty = groundAt(tx, tz);
    put(B, M.dark, new THREE.BoxGeometry(0.5, 6, 0.5), tx, ty + 3, tz);
    put(B, M.cyan, new THREE.BoxGeometry(0.08, 6, 0.56), tx, ty + 3, tz);
    put(B, signMat('SKYWAY ↑', '#ffe9c0'), new THREE.PlaneGeometry(3.2, 1.0), tx - p.ux * 0.32, ty + 5.4, tz - p.uz * 0.32, Math.atan2(-p.ux, -p.uz));
    put(B, signMat(TITLES[0], '#ffd27a'), new THREE.PlaneGeometry(3.2, 1.0), tx + p.ux * 0.32, ty + 5.4, tz + p.uz * 0.32, Math.atan2(p.ux, p.uz));
    colliders.push({ x: tx, z: tz, r: 0.5 });
  }

  // the bridges from the deck to the podiums
  for (const b of bridges) {
    const n = Math.max(2, Math.ceil((b.r1 - b.r0) / 1.5));
    const at = (lat, dy) => (i, v) => {
      const r = b.r0 + ((b.r1 - b.r0) * i) / n;
      return v.set(b.ux * r - b.uz * lat, b.y + dy, b.uz * r + b.ux * lat);
    };
    loft(B, M.road, n, at(-b.W, 0), at(b.W, 0));
    loft(B, M.under, n, at(-b.W - RAIL, -0.9), at(b.W + RAIL, -0.9));
    for (const s of [-1, 1]) {
      const o = s * (b.W + RAIL);
      loft(B, M.fascia, n, at(o, -0.9), at(o, 1.0), null, 6);
      loft(B, M.sand, n, at(s * b.W, 1.0), at(o, 1.0));
      loft(B, M.sand, n, at(s * b.W, 0), at(s * b.W, 1.0));
      loft(B, M.cyan, n, at(s * b.W, 1.01), at(s * (b.W + 0.09), 1.01));
      loft(B, M.magenta, n, at(o - s * 0.12, -0.91), at(o, -0.91));
    }
  }

  // the towers
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const accents = [M.cyan, M.magenta];
  towers.forEach((t, k) => {
    const { x, z, y } = t;
    let lo = Infinity;
    for (let j = 0; j < 8; j++) lo = Math.min(lo, groundAt(x + Math.cos((j / 8) * TAU) * PODIUM, z + Math.sin((j / 8) * TAU) * PODIUM));
    // the podium, a drum of carved arches; a road round its top
    const ph = y - lo + 1.2;
    // (open at the top: a lid would lie in exactly the same plane as the road and flicker through it)
    put(B, M.podium, new THREE.CylinderGeometry(PODIUM, PODIUM + 0.35, ph, 32, 1, true), x, lo - 1.2 + ph / 2, z);
    const top = new THREE.RingGeometry(CORE, PODIUM, 40, 1);
    top.rotateX(-Math.PI / 2);
    put(B, M.road, top, x, y, z);
    for (const [r0, r1, m] of [[PODIUM - 0.6, PODIUM - 0.48, M.cyan], [CORE + 0.6, CORE + 0.72, M.magenta]]) {
      const g = new THREE.RingGeometry(r0, r1, 48, 1);
      g.rotateX(-Math.PI / 2);
      put(B, m, g, x, y + 0.02, z);
    }
    // the parapet, open towards its bridge
    const thB = Math.atan2(Math.cos(t.a), Math.sin(t.a));
    const gap = (2.8 + RAIL + 0.2) / PODIUM;
    // (and, with the loop, towards the spiral's foot just past it)
    const gap2 = plan.loop ? 1.0 : gap;
    put(B, M.sand, new THREE.CylinderGeometry(PODIUM, PODIUM, 1, 40, 1, true, thB + gap, TAU - gap - gap2), x, y + 0.5, z);
    {
      const a0 = thB + gap;
      const a1 = thB + TAU - gap2;
      const inR = PODIUM - 0.3;
      put(B, M.sand, new THREE.CylinderGeometry(inR, inR, 1, 40, 1, true, a0, a1 - a0), x, y + 0.5, z);
      const rim = (r, dy) => (i, v) => {
        const th = a0 + ((a1 - a0) * i) / 40;
        return v.set(x + Math.sin(th) * r, y + dy, z + Math.cos(th) * r);
      };
      loft(B, M.sand, 40, rim(inR, 1), rim(PODIUM, 1));
      for (const e of [0, 40]) loft(B, M.sand, 1, (k, v) => (rim(inR, k)(e, v), v), (k, v) => (rim(PODIUM, k)(e, v), v));
    }
    put(B, M.cyan, new THREE.CylinderGeometry(PODIUM + 0.03, PODIUM + 0.03, 0.08, 40, 1, true, thB + gap, TAU - gap - gap2), x, y + 1.0, z);
    // three stepped tiers, each ringed with a jharokha band and neon
    const tiers = [
      [CORE, 22 + rnd() * 10],
      [CORE - 1.2, 16 + rnd() * 10],
      [CORE - 2.2, 10 + rnd() * 8],
    ];
    let ty = y;
    tiers.forEach(([r, h], ti) => {
      put(B, (ti + k) % 2 && M.facade2 ? M.facade2 : M.facade, new THREE.CylinderGeometry(r, r, h, 8, 1), x, ty + h / 2, z);
      // a copper pipe down every corner
      for (let e = 0; e < 8; e++) {
        const th = (e / 8) * TAU;
        put(B, M.edge, new THREE.CylinderGeometry(0.2, 0.2, h, 8), x + Math.sin(th) * r, ty + h / 2, z + Math.cos(th) * r, th);
      }
      // jharokhas: little balconies with gold domes, on the first tier
      if (ti === 0) {
        // (clear of the loop's collar, which rings the first tier)
        for (const fy of plan.loop ? [h * 0.3, ...(h > UP + 7 ? [UP + 4.5] : [])] : [h * 0.3, h * 0.62]) {
          for (let e = 0; e < 8; e++) {
            const th = ((e + 0.5) / 8) * TAU;
            const ap = r * Math.cos(Math.PI / 8) + 0.45;
            const bx = x + Math.sin(th) * ap;
            const bz = z + Math.cos(th) * ap;
            if (artReady()) {
              const j = artModel('bay2');
              j.scale.setScalar(0.82);
              j.position.set(x + Math.sin(th) * (ap - 0.45), ty + fy - 0.7, z + Math.cos(th) * (ap - 0.45));
              j.rotation.y = th;
              B.absorb(j, ID);
              continue;
            }
            put(B, M.sand, new THREE.BoxGeometry(1.8, 1.3, 0.9), bx, ty + fy, bz, th);
            put(B, M.lime, new THREE.BoxGeometry(2.0, 0.16, 1.1), bx, ty + fy - 0.7, bz, th);
            const dome = new THREE.SphereGeometry(0.62, 10, 6, 0, TAU, 0, Math.PI / 2);
            dome.scale(1.3, 1, 0.8);
            put(B, M.gold, dome, bx, ty + fy + 0.65, bz, th);
          }
        }
      }
      ty += h;
      put(B, M.sand, new THREE.CylinderGeometry(r + 0.55, r + 0.4, 1.4, 8, 1), x, ty + 0.7, z);
      const band = new THREE.TorusGeometry(r + 0.62, 0.07, 4, 8);
      band.rotateX(Math.PI / 2);
      put(B, accents[(ti + k) % 2], band, x, ty + 1.45, z);
      ty += 1.4;
    });
    // the crown: a gold chhatri on slim posts, a neon ring and a finial
    const cr = CORE - 2.4;
    const top3 = artModel('crown');
    if (top3) {
      top3.scale.setScalar(cr * 1.05);
      top3.position.set(x, ty, z);
      B.absorb(top3, ID);
    } else for (let e = 0; e < 8; e++) {
      const th = (e / 8) * TAU;
      put(B, M.gold, new THREE.CylinderGeometry(0.12, 0.12, 3, 6), x + Math.sin(th) * cr, ty + 1.5, z + Math.cos(th) * cr);
    }
    if (!top3) put(B, M.sand, new THREE.CylinderGeometry(cr + 0.5, cr + 0.5, 0.4, 16), x, ty + 3.2, z);
    if (!top3) put(B, M.gold, new THREE.SphereGeometry(cr + 0.3, 20, 10, 0, TAU, 0, Math.PI / 2), x, ty + 3.4, z);
    const ring = new THREE.TorusGeometry(cr + 0.7, 0.09, 4, 32);
    ring.rotateX(Math.PI / 2);
    put(B, accents[k % 2], ring, x, ty + 3.3, z);
    if (!top3) put(B, M.gold, new THREE.ConeGeometry(0.3, 2.4, 8), x, ty + 3.4 + cr + 1.4, z);
    // a holo sign on the side facing the skyway
    const yaw = Math.atan2(Math.cos(t.a), Math.sin(t.a));
    const sy = y + tiers[0][1] + 1.4 + tiers[1][1] * 0.5;
    const sr = tiers[1][0] + 0.6;
    put(B, signMat(HONOURS[k % HONOURS.length], k % 2 ? '#ffe9c0' : '#ffd27a', 1.5), new THREE.PlaneGeometry(12, 2.5), x + Math.cos(t.a) * sr, sy - 5.0, z + Math.sin(t.a) * sr, yaw);
    // (a great screen goes above it, and one on the island side: areas.js)
    t.screen = { y: sy + 1.2, r: sr + 0.3 };
    colliders.push({ x, z, r: PODIUM + 0.4 });
    t.height = ty + 6 - y;
    CORES.push({ x, z, r: CORE + 0.4, y0: y, y1: ty });
  });

  if (plan.loop) buildLoop(B, M, plan, colliders);

  const group = B.build(scene, 'skyway');
  group.traverse((o) => {
    if (o.isMesh && o.material.toneMapped === false) o.castShadow = false;
  });
  for (const f of plan.floors) FLOORS.push(f);
  return { group, ringY, plan };
}

// ---------- the Sky Loop, the spirals and the collars ----------

function buildLoop(B, M, plan, colliders) {
  const { towers, upY, upR, helixY } = plan;
  const H = UP_HALF;
  const pt = (i, off, dy, v) => {
    const a = (i / NR) * TAU;
    const r = upR(a) + off;
    return v.set(Math.cos(a) * r, upY(a) + dy, Math.sin(a) * r);
  };
  const R = (off, dy) => (i, v) => pt(i, off, dy, v);
  const tmp = new THREE.Vector3();
  const near = (i, off, lim) => {
    pt(i + 0.5, off, 0, tmp);
    return towers.some((t) => Math.hypot(tmp.x - t.x, tmp.z - t.z) < lim);
  };
  // where the spiral comes up onto the loop, the inner parapet opens
  const ends = towers.map((t) => [t.x - t.tx * HELIX_R, t.z - t.tz * HELIX_R]);
  const atEnd = (i, off) => {
    pt(i + 0.5, off, 0, tmp);
    return ends.some(([ex, ez]) => Math.hypot(tmp.x - ex, tmp.z - ez) < HELIX_W + 2.2);
  };
  const road = (i) => near(i, 0, 8);
  loft(B, M.road, NR, R(-H, 0), R(H, 0), road);
  loft(B, M.under, NR, R(-H - RAIL, -1.1), R(H + RAIL, -1.1), road);
  loft(B, M.lantern, NR, R(-0.09, 0.025), R(0.09, 0.025), (i) => i % 3 === 2 || road(i));
  for (const sd of [-1, 1]) {
    const o = sd * (H + RAIL);
    const side = (i) => near(i, o, COLLAR + 0.6);
    const rail = (i) => side(i) || atEnd(i, o);
    loft(B, M.fascia, NR, R(o, -1.15), R(o, 0), side, 6);
    loft(B, M.fascia, NR, R(o, 0), R(o, 1.0), rail, 6);
    loft(B, M.sand, NR, R(sd * H, 1.0), R(o, 1.0), rail);
    loft(B, M.sand, NR, R(sd * H, 0), R(sd * H, 1.0), rail);
    caps(B, M.sand, NR, rail, R(sd * H, 0), R(o, 0), 1);
    loft(B, M.magenta, NR, R(sd * H, 1.01), R(sd * (H + 0.09), 1.01), rail);
    loft(B, M.cyan, NR, R(o - sd * 0.12, -1.16), R(o, -1.16), side);
    loft(B, M.white, NR, R(sd * (H - 0.4), 0.02), R(sd * (H - 0.26), 0.02), (i) => road(i) || rail(i));
  }
  // one tall pillar every ~26 m, clear of the streets, the ramps and the spirals
  const lines = [...plan.streets.map((s) => ({ a: s.a, W: 6 })), ...plan.ramps.map((p) => ({ a: p.a, W: p.W + 4 }))];
  for (let i = 0; i < NR; i += 14) {
    const a = (i / NR) * TAU;
    const r = upR(a);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (towers.some((t) => Math.hypot(x - t.x, z - t.z) < HELIX_OUT + 2)) continue;
    if (lines.some((l) => Math.abs(Math.sin(angDiff(a, l.a))) * r < l.W && Math.cos(angDiff(a, l.a)) > 0)) continue;
    const gy = groundAt(x, z);
    if (gy < SEA_LEVEL + 0.3) continue;
    const top = upY(a) - 1.1;
    const h = top - gy + 0.6;
    put(B, M.plinth, new THREE.BoxGeometry(2.4, 0.8, 2.4), x, gy + 0.2, z, -a);
    put(B, M.sand, new THREE.CylinderGeometry(0.85, 1.0, h, 8), x, gy - 0.6 + h / 2, z);
    for (const f of [0.35, 0.7]) put(B, M.magenta, new THREE.CylinderGeometry(0.95, 0.95, 0.12, 8, 1, true), x, gy + h * f, z);
    // a lotus capital under the deck
    put(B, M.gold, new THREE.CylinderGeometry(2.6, 0.9, 1.2, 8), x, top - 0.6, z);
    colliders.push({ x, z, r: 1.1 });
  }
  // a gateway sign over the loop every so often
  let w = 3;
  for (let i = 30; i < NR; i += 120) {
    if (near(i, 0, HELIX_OUT + 4)) continue;
    const a = (i / NR) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r = upR(a);
    const y = upY(a) + 1;
    for (const sd of [-1, 1]) put(B, M.sand, new THREE.CylinderGeometry(0.26, 0.32, 3.2, 8), ca * (r + sd * (H + RAIL / 2)), y + 1.6, sa * (r + sd * (H + RAIL / 2)));
    put(B, M.gold, new THREE.TorusGeometry(H + RAIL / 2, 0.24, 6, 32, Math.PI), ca * r, y + 3.2, sa * r, -a);
    put(B, M.magenta, new THREE.TorusGeometry(H + RAIL / 2 - 0.34, 0.07, 4, 32, Math.PI), ca * r, y + 3.2, sa * r, -a);
    sign2(B, signMat(TITLES[w++ % TITLES.length], '#ffc94a'), 4.4, 1.38, ca * r, y + 3.2 + H - 1.5, sa * r, -a);
  }

  for (const t of towers) {
    // the collar round the core, a road you can drive round, open where the loop runs through
    const top = new THREE.RingGeometry(CORE, COLLAR, 40, 1);
    top.rotateX(-Math.PI / 2);
    put(B, M.road, top, t.x, t.top + 0.012, t.z);
    const under = new THREE.RingGeometry(CORE, COLLAR + RAIL, 40, 1);
    under.rotateX(-Math.PI / 2);
    put(B, M.under, under, t.x, t.top - 1.1, t.z);
    const ring = new THREE.RingGeometry(COLLAR - 0.55, COLLAR - 0.45, 48, 1);
    ring.rotateX(-Math.PI / 2);
    put(B, M.magenta, ring, t.x, t.top + 0.03, t.z);
    const edge = new THREE.CylinderGeometry(COLLAR + RAIL, COLLAR + RAIL, 1.1, 40, 1, true);
    if (artReady()) for (let i = 0, uv = edge.attributes.uv; i < uv.count; i++) uv.setX(i, uv.getX(i) * 9); // the carving at its own size
    put(B, M.fascia, edge, t.x, t.top - 0.55, t.z);
    // (theta here runs from +z towards +x; the loop leaves along the tangent both ways)
    const g = (H + RAIL + 0.3) / COLLAR;
    const th1 = -t.a;
    for (const th of [th1, th1 + Math.PI]) {
      put(B, M.sand, new THREE.CylinderGeometry(COLLAR + RAIL / 2, COLLAR + RAIL / 2, 1, 24, 1, true, th + g, Math.PI - 2 * g), t.x, t.top + 0.5, t.z);
      put(B, M.cyan, new THREE.CylinderGeometry(COLLAR + RAIL / 2 + 0.03, COLLAR + RAIL / 2 + 0.03, 0.08, 24, 1, true, th + g, Math.PI - 2 * g), t.x, t.top + 1.0, t.z);
    }
    // the spiral: from the podium, a turn and three quarters round the tower, up to the loop
    const n = Math.ceil((SPAN * HELIX_R) / 1.4);
    const at = (off, dy) => (i, v) => {
      const d = (SPAN * i) / n;
      const ph = t.phi0 + d;
      const rr = HELIX_R + off;
      return v.set(t.x + Math.cos(ph) * rr, helixY(t, d) + dy, t.z + Math.sin(ph) * rr);
    };
    const W = HELIX_W;
    const o = W + RAIL;
    const startGap = (i) => (SPAN * i) / n < 0.55;
    const endGap = (i) => (SPAN * (i + 1)) / n > SPAN - 0.42;
    loft(B, M.road, n, at(-W, 0), at(W, 0));
    loft(B, M.road, n, at(-(HELIX_R - PODIUM + 0.3), 0), at(-W, 0), (i) => (SPAN * (i + 1)) / n > ENTRY);
    loft(B, M.lantern, n, at(-0.08, 0.025), at(0.08, 0.025), (i) => i % 3 === 2);
    loft(B, M.under, n, at(-o, -0.8), at(o, -0.8));
    for (const sd of [-1, 1]) {
      const rail = (i) => endGap(i) || (sd < 0 && startGap(i));
      loft(B, M.fascia, n, at(sd * o, -0.85), at(sd * o, 0), null, 6);
      loft(B, M.fascia, n, at(sd * o, 0), at(sd * o, 1.0), rail, 6);
      loft(B, M.sand, n, at(sd * W, 1.0), at(sd * o, 1.0), rail);
      loft(B, M.sand, n, at(sd * W, 0), at(sd * W, 1.0), rail);
      caps(B, M.sand, n, rail, at(sd * W, 0), at(sd * o, 0), 1, false);
      loft(B, sd > 0 ? M.cyan : M.magenta, n, at(sd * W, 1.01), at(sd * (W + 0.09), 1.01), rail);
      loft(B, M.magenta, n, at(sd * (o - 0.1), -0.86), at(sd * o, -0.86));
    }
    // posts under its outer edge, round the first turn (the second rests on the tower)
    for (let d = 0.9; d < TAU - 0.5; d += 0.75) {
      const ph = t.phi0 + d;
      const px = t.x + Math.cos(ph) * (HELIX_R + W + 0.2);
      const pz = t.z + Math.sin(ph) * (HELIX_R + W + 0.2);
      const gy = groundAt(px, pz);
      const h = helixY(t, d) - 0.8 - gy + 0.5;
      if (h < 1) continue;
      put(B, M.sand, new THREE.CylinderGeometry(0.4, 0.48, h, 8), px, gy - 0.5 + h / 2, pz);
      colliders.push({ x: px, z: pz, r: 0.55 });
    }
    // spokes from the core to the upper turn, so it doesn't float
    for (let d = TAU + 0.6; d < SPAN - 0.9; d += 1.1) {
      const ph = t.phi0 + d;
      const len = HELIX_R + HELIX_W - CORE; // right across, under the road it carries
      const mid = CORE + len / 2 - 0.2;
      const g2 = new THREE.BoxGeometry(len, 0.7, 0.6);
      g2.rotateY(-ph);
      put(B, M.sand, g2, t.x + Math.cos(ph) * mid, helixY(t, d) - 1.2, t.z + Math.sin(ph) * mid);
    }
  }
}
