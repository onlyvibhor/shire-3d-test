// The new city round the Pink City island (?look=pink only).
// Jaipur was laid out on a grid by its planners: here a modern Jaipur grows outside the hills. A
// boulevard loops the island with side streets running out to the sea; between them, city blocks
// of sandstone-and-glass havelis, twisting towers, terraced hanging gardens and great arch
// buildings; farmland in a patchwork of mustard, wheat, lavender and marigold; abstract
// sculptures floating over the fields; hover pods gliding along the boulevard; and a gold ring
// gate at the mouth of every side street.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt, distToPath, coastR, rng, SEA_LEVEL, RAISE, QUARTERS } from './world.js';
import { HAMLETS } from './data.js';
import { nicheMat, makeChhatri, archSlab } from './jaipur.js';
import { makeDome } from './props.js';
import { hiddenSites } from './hidden.js';
import { PIERS } from './landmarks.js';
import { makeTower } from './utopia.js';
import { buildNeon } from './neon.js';
import { planSkyway, buildSkyway } from './skyway.js';
import { nightGlow, glow, canvasTexture } from './materials.js';
import { art, artModel, artGeo, artKitMat, artReady, tileUV } from './cityart.js';

const TAU = Math.PI * 2;
const keep = (m) => ((m.userData.looked = true), m);

// ---------- the plan ----------

// the boulevard follows the coast, a comfortable way in from the beach
// ring 1, the boulevard, round the city blocks; ring 2 through the flower country; ring 3, the
// marine drive, just in from the beach
export const BR = (a) => 190 + 4 * Math.sin(3 * a + 0.5);
export const R2 = (a) => 236 + 5 * Math.sin(2 * a + 0.7);
const R2_HALF = 3.2;
// the marine drive: a loop road just in from the beach, bent inland round the shore pavilion
let SITES_CACHE = null;
const MR = (a) => {
  let r = coastR(a) - 30;
  for (const s of (SITES_CACHE ||= hiddenSites())) {
    const w = Math.exp(-((angDiff(a, Math.atan2(s.z, s.x)) / 0.12) ** 2));
    r = r * (1 - w) + Math.min(r, Math.hypot(s.x, s.z) - 14) * w;
  }
  return Math.max(r, R2(a) + 28);
};
export { MR };
const M_HALF = 3.4;
const HALF = { carriage: 2.8, verge: 0.9, foot: 1.5 };
const B_HALF = HALF.carriage + HALF.verge + HALF.foot; // 5.2
const SIDE_HALF = 2.2;
const SIDE_HALF_STREET = SIDE_HALF;
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// is (x, z) on the boulevard or a side street (with some room to spare)?
let STREETS = [];
export function onCityRoad(x, z, pad = 0) {
  const a = Math.atan2(z, x);
  const r = Math.hypot(x, z);
  if (Math.abs(r - BR(a)) < B_HALF + pad) return true;
  if (Math.abs(r - MR(a)) < M_HALF + pad) return true;
  if (Math.abs(r - R2(a)) < R2_HALF + pad) return true;
  for (const s of STREETS) {
    if (r < s.r0 - pad || r > s.r1 + pad) continue;
    if (Math.abs(angDiff(a, s.a)) * r < (s.half ?? SIDE_HALF) + pad) return true;
  }
  return false;
}

// curtain-wall glass: a sky gradient with gold mullions, transoms and a soft reflection
function curtainWall(top, bottom) {
  const t = canvasTexture(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.beginPath();
    c.moveTo(w * 0.15, 0);
    c.lineTo(w * 0.42, 0);
    c.lineTo(w * 0.12, h);
    c.lineTo(-w * 0.15, h);
    c.fill();
    c.fillStyle = 'rgba(214,170,70,0.9)';
    for (let x = 0; x <= w; x += w / 5) c.fillRect(x - 2, 0, 4, h);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    for (let y = h / 3; y < h; y += h / 3) c.fillRect(0, y - 1, w, 2);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// a stone of this colour: dressed blocks when the Blender art is loaded
const stoneMat = (color, emissiveIntensity = 0) => {
  const m = art('stone', { color, emissive: color, emissiveIntensity });
  return m;
};

let M;
function mats() {
  if (M) return M;
  const std = (color, extra = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));
  M = {
    pink: std('#e59a86', { emissive: '#e59a86', emissiveIntensity: 0.1 }),
    ochre: std('#f0b070', { emissive: '#f0b070', emissiveIntensity: 0.1 }),
    sand: std('#f2c48e', { emissive: '#f2c48e', emissiveIntensity: 0.1 }),
    lime: std('#fbf3e4'),
    plinth: std('#d98c78', { emissive: '#d98c78', emissiveIntensity: 0.08 }),
    leaf: std('#57a24a'),
    lawn: std('#7cc25a'),
    gold: keep(new THREE.MeshPhysicalMaterial({ color: '#f2c24e', metalness: 1, roughness: 0.22, emissive: '#6a3d00', emissiveIntensity: 0.4, clearcoat: 0.6 })),
    glass: keep(new THREE.MeshPhysicalMaterial({ map: curtainWall('#d4f0ff', '#6fb3e0'), color: '#ffffff', metalness: 0.25, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.9, iridescenceIOR: 1.4, iridescenceThicknessRange: [200, 600], envMapIntensity: 1.6, emissive: '#1b4f78', emissiveIntensity: 0.12 })),
    glassRose: keep(new THREE.MeshPhysicalMaterial({ map: curtainWall('#ffe3ec', '#e79ab4'), color: '#ffffff', metalness: 0.25, roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessRange: [250, 700], envMapIntensity: 1.5, emissive: '#7a2a4a', emissiveIntensity: 0.1 })),
    windows: keep(nightGlow(new THREE.MeshStandardMaterial({ color: '#fff1cf', emissive: '#ffcf7a', emissiveIntensity: 0.3 }))),
    road: std('#e19a84'),
    foot: std('#f7d2b4'),
    verge: std('#5f8a34'),
    kerb: std('#fbf3e4'),
    dash: std('#fff6ea'),
    jaliPink: keep(nicheMat(4, 1, '#e8a08a', '#b9675a')),
    jaliSand: keep(nicheMat(4, 1, '#f2c48e', '#c98a56')),
  };
  if (artReady()) {
    const G = (color) => art('glass', { color, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.5, iridescenceIOR: 1.35, iridescenceThicknessRange: [200, 600], envMapIntensity: 1.7 }, THREE.MeshPhysicalMaterial);
    Object.assign(M, {
      pink: stoneMat('#f2ab96', 0.08),
      ochre: stoneMat('#f0b070', 0.08),
      sand: stoneMat('#f2c48e', 0.08),
      lime: stoneMat('#fbf3e4'),
      plinth: stoneMat('#d98c78', 0.06),
      glass: G('#ffffff'),
      glassRose: G('#ffc6d6'),
      jaliPink: art('haveli'),
      jaliSand: art('haveli', { color: '#ffe2ae' }),
    });
  }
  return M;
}

// ---------- a bucket of world-space geometry per material, merged at the end ----------

export class Buckets {
  constructor() {
    this.map = new Map();
  }
  put(mat, geo, matrix) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    if (mat.userData.tile) {
      if (!g.attributes.normal) g.computeVertexNormals();
      tileUV(g, geo, mat.userData.tile);
    }
    if (matrix) g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!this.map.has(mat)) this.map.set(mat, []);
    this.map.get(mat).push(g);
  }
  // one of the Blender models, drawn instanced
  model(name, matrix) {
    (this.models ||= new Map()).has(name) || this.models.set(name, []);
    this.models.get(name).push(matrix.clone());
  }
  // every mesh in a built group, at its place in the world
  absorb(group, matrix) {
    group.updateMatrixWorld(true);
    const m = new THREE.Matrix4();
    group.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      m.multiplyMatrices(matrix, o.matrixWorld);
      if (o.userData.art) this.model(o.userData.art, m);
      else this.put(o.material, o.geometry, m);
    });
  }
  build(scene, name) {
    const out = new THREE.Group();
    out.name = name;
    for (const [mat, list] of this.map) {
      for (let i = 0; i < list.length; i += 400) {
        const mesh = new THREE.Mesh(mergeGeometries(list.slice(i, i + 400)), mat);
        mesh.castShadow = mat !== M.windows && !mat.transparent;
        mesh.receiveShadow = true;
        out.add(mesh);
      }
    }
    // (in eight slices of the island, so what's behind you isn't drawn)
    for (const [kind, list] of this.models || []) {
      const slices = Array.from({ length: 8 }, () => []);
      for (const m of list) slices[Math.floor(((Math.atan2(m.elements[14], m.elements[12]) + Math.PI) / TAU) * 7.999)].push(m);
      for (const s of slices) {
        if (!s.length) continue;
        const im = new THREE.InstancedMesh(artGeo(kind), artKitMat(), s.length);
        im.name = 'art-' + kind;
        s.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = im.receiveShadow = true;
        im.computeBoundingSphere();
        out.add(im);
      }
    }
    out.userData.noFit = true;
    scene.add(out);
    return out;
  }
}

// ---------- roads ----------

// a band along the boulevard, draped on the ground, between two offsets across it
function band(B, mat, o0, o1, lift, N = 360, across = 2, RF = BR) {
  const pos = [];
  const idx = [];
  const cols = across + 1;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    const r = RF(a);
    for (let k = 0; k < cols; k++) {
      const o = o0 + ((o1 - o0) * k) / across;
      const x = Math.cos(a) * (r + o);
      const z = Math.sin(a) * (r + o);
      pos.push(x, groundAt(x, z) + lift, z);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < across; k++) {
      const p = i * cols + k;
      idx.push(p, p + cols, p + 1, p + 1, p + cols, p + cols + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  B.put(mat, g);
}

// a straight strip from (ax, az) to (bx, bz), draped, across [o0, o1]
export function strip(B, mat, ax, az, bx, bz, o0, o1, lift) {
  const L = Math.hypot(bx - ax, bz - az);
  const n = Math.max(2, Math.ceil(L / 1.5));
  const across = Math.max(1, Math.ceil((o1 - o0) / 1.2));
  const dx = (bx - ax) / L;
  const dz = (bz - az) / L;
  const pos = [];
  const idx = [];
  const cols = across + 1;
  for (let i = 0; i <= n; i++) {
    for (let k = 0; k < cols; k++) {
      const o = o0 + ((o1 - o0) * k) / across;
      const x = ax + dx * L * (i / n) - dz * o;
      const z = az + dz * L * (i / n) + dx * o;
      pos.push(x, groundAt(x, z) + lift, z);
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < across; k++) {
    const p = i * cols + k;
    idx.push(p, p + 1, p + cols, p + 1, p + cols + 1, p + cols);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  B.put(mat, g);
}

function buildRoads(B, streets) {
  const m = mats();
  const c = HALF.carriage;
  const v = c + HALF.verge;
  band(B, m.road, -c, c, 0.07, 480, 4);
  for (const s of [-1, 1]) {
    band(B, m.verge, s < 0 ? -v : c, s < 0 ? -c : v, 0.06, 480, 1);
    band(B, m.foot, s < 0 ? -B_HALF : v, s < 0 ? -v : B_HALF, 0.08, 480, 1);
    band(B, m.kerb, s < 0 ? -c - 0.18 : c, s < 0 ? -c : c + 0.18, 0.1, 480, 1);
  }
  // ring 2: a country road through the flower fields
  band(B, m.road, -R2_HALF + 0.3, R2_HALF - 0.3, 0.072, 640, 4, R2);
  band(B, m.kerb, -R2_HALF, -R2_HALF + 0.3, 0.092, 640, 1, R2);
  band(B, m.kerb, R2_HALF - 0.3, R2_HALF, 0.092, 640, 1, R2);
  // the marine drive: a wide sandy-pink road with cream edges
  band(B, m.road, -M_HALF + 0.3, M_HALF - 0.3, 0.07, 720, 4, MR);
  band(B, m.kerb, -M_HALF, -M_HALF + 0.3, 0.09, 720, 1, MR);
  band(B, m.kerb, M_HALF - 0.3, M_HALF, 0.09, 720, 1, MR);
  for (let i = 0; i < 420; i++) {
    const a = (i / 420) * TAU;
    const r = MR(a);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const d = new THREE.PlaneGeometry(0.18, 1.6);
    d.rotateX(-Math.PI / 2);
    d.rotateY(-a);
    d.translate(x, groundAt(x, z) + 0.09, z);
    B.put(m.dash, d);
  }
  // dashed centre line
  for (let i = 0; i < 300; i++) {
    const a = (i / 300) * TAU;
    const r = BR(a);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const d = new THREE.PlaneGeometry(0.18, 1.4);
    d.rotateX(-Math.PI / 2);
    d.rotateY(-a);
    d.translate(x, groundAt(x, z) + 0.09, z);
    B.put(m.dash, d);
  }
  // side streets out towards the sea
  for (const s of streets) {
    if (s.neon) continue;
    const SIDE_HALF = s.half ?? SIDE_HALF_STREET;
    const ax = Math.cos(s.a) * s.r0;
    const az = Math.sin(s.a) * s.r0;
    const bx = Math.cos(s.a) * s.r1;
    const bz = Math.sin(s.a) * s.r1;
    strip(B, m.road, ax, az, bx, bz, -SIDE_HALF + 0.6, SIDE_HALF - 0.6, 0.075);
    strip(B, m.foot, ax, az, bx, bz, -SIDE_HALF, -SIDE_HALF + 0.6, 0.085);
    strip(B, m.foot, ax, az, bx, bz, SIDE_HALF - 0.6, SIDE_HALF, 0.085);
  }
}

// ---------- buildings ----------
// each style builds into a local frame: x along the street, +z towards the street, y up from the
// building's floor; w by d is its footprint

export function box(B, mat, w, h, d, x, y, z, frame, rotY = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y + h / 2, z);
  B.put(mat, g, frame);
}

function glassFloors(B, m, w, d, y0, h, frame, glassMat) {
  box(B, glassMat, w, h, d, 0, y0, 0, frame);
  if (!artReady()) for (let y = y0 + 3; y < y0 + h - 0.5; y += 3) box(B, m.windows, w + 0.06, 0.22, d + 0.06, 0, y, 0, frame);
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) box(B, m.gold, 0.22, h, 0.22, x, y0, z, frame);
  box(B, m.gold, w + 0.3, 0.2, d + 0.3, 0, y0 + h, 0, frame);
}

function roofGarden(B, m, w, d, y, frame, rand) {
  box(B, m.lawn, w - 0.6, 0.3, d - 0.6, 0, y, 0, frame);
  const n = 3 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const g = new THREE.ConeGeometry(0.45, 1.6 + rand(), 7);
    g.translate((rand() - 0.5) * (w - 2), y + 1.1, (rand() - 0.5) * (d - 2));
    B.put(m.leaf, g, frame);
  }
}

// the sandstone-and-glass haveli: an arcaded stone base with a lime cornice, glass floors set back
// above with gold corners and lit floor lines, and a chhatri and garden on the roof
function haveli(B, frame, w, d, rand) {
  const m = mats();
  const stone = rand() < 0.5 ? m.jaliPink : m.jaliSand;
  const h0 = 5;
  box(B, stone, w, h0, d, 0, -1.5, 0, frame);
  box(B, m.lime, w + 0.5, 0.35, d + 0.5, 0, h0 - 1.5, 0, frame);
  // jharokha balconies on the street face
  for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 2.6) {
    const j = artModel('jharokha');
    if (j) {
      j.scale.setScalar(0.72);
      j.position.set(x, 1.15, d / 2);
      B.absorb(j, frame);
      continue;
    }
    box(B, m.lime, 1.3, 0.2, 0.7, x, 1.4, d / 2 + 0.35, frame);
    box(B, m.sand, 1.1, 1.2, 0.5, x, 1.6, d / 2 + 0.3, frame);
    const dome = new THREE.SphereGeometry(0.6, 10, 5, 0, TAU, 0, Math.PI / 2);
    dome.scale(1, 0.7, 0.55);
    dome.translate(x, 2.8, d / 2 + 0.3);
    B.put(m.gold, dome, frame);
  }
  const floors = 2 + Math.floor(rand() * 4);
  const top = h0 - 1.15 + floors * 3;
  glassFloors(B, m, w - 1.6, d - 1.6, h0 - 1.15, floors * 3, frame, rand() < 0.3 ? m.glassRose : m.glass);
  roofGarden(B, m, w - 1.6, d - 1.6, top + 0.2, frame, rand);
  const c = makeChhatri(1.3, '#fbf3e4');
  c.position.set(w / 2 - 2.2, top + 0.5, -d / 2 + 2.2);
  B.absorb(c, frame);
  return top + 3;
}

// a tower of slabs, each turned a little further than the one below, sandstone and glass in turn
function twister(B, frame, w, d, rand) {
  const m = mats();
  const n = 6 + Math.floor(rand() * 6);
  const s = Math.min(w, d) * 0.8;
  box(B, m.lime, w, 1.2, d, 0, -1, 0, frame);
  for (let k = 0; k < n; k++) {
    const rot = (k * 9 * Math.PI) / 180;
    box(B, k % 2 ? m.glass : m.pink, s, 2.8, s, 0, 0.2 + k * 3, 0, frame, rot);
    box(B, k % 2 ? m.windows : m.gold, s + 0.3, 0.18, s + 0.3, 0, 0.2 + k * 3 + 2.8, 0, frame, rot);
  }
  const top = 0.2 + n * 3;
  const crown = new THREE.OctahedronGeometry(1.2, 0);
  crown.scale(1, 2, 1);
  crown.translate(0, top + 2, 0);
  B.put(m.gold, crown, frame);
  return top + 4;
}

// hanging gardens: stepped terraces with planting spilling over every edge
function terraces(B, frame, w, d, rand) {
  const m = mats();
  let y = -1.5;
  let ww = w;
  let dd = d;
  const tiers = 3 + Math.floor(rand() * 2);
  for (let k = 0; k < tiers; k++) {
    const h = k === 0 ? 5 : 3.4;
    box(B, k % 2 ? m.glass : m.ochre, ww, h, dd, 0, y, 0, frame);
    box(B, m.windows, ww + 0.05, 0.25, dd + 0.05, 0, y + h - 1.2, 0, frame);
    y += h;
    box(B, m.lawn, ww + 0.3, 0.35, dd + 0.3, 0, y, 0, frame);
    // planting along the terrace edge
    for (let x = -ww / 2 + 0.6; x <= ww / 2 - 0.5; x += 1.3) {
      for (const z of [-dd / 2, dd / 2]) {
        const g = new THREE.IcosahedronGeometry(0.55, 0);
        g.translate(x, y + 0.5, z);
        B.put(m.leaf, g, frame);
      }
    }
    ww *= 0.72;
    dd *= 0.72;
  }
  const dome = makeDome(Math.min(ww, dd) * 0.6, '#ffd27a');
  dome.position.y = y + 0.35;
  B.absorb(dome, frame);
  return y + Math.min(ww, dd) * 0.8;
}

// a great cusped arch, standing alone as a building, with a glass hall inside and a gold rim
function archHall(B, frame, w, d, rand) {
  const m = mats();
  const h = 13 + rand() * 4;
  const mat = rand() < 0.5 ? m.pink : m.ochre;
  const slab = archSlab(w, h, w * 0.32, h * 0.52, Math.min(3, d * 0.3), mat);
  slab.position.z = d / 2 - 1.5;
  slab.position.y = -1.5;
  const g = new THREE.Group();
  g.add(slab);
  B.absorb(g, frame);
  box(B, m.lime, w + 0.6, 0.5, Math.min(3, d * 0.3) + 0.6, 0, h - 1.5, d / 2 - 1.5, frame);
  box(B, m.glass, w * 0.62, h * 0.72, d - 4, 0, -1.5, -1, frame);
  for (let y = 2; y < h * 0.72 - 2; y += 3) box(B, m.windows, w * 0.62 + 0.05, 0.22, d - 3.95, 0, y, -1, frame);
  const ring = new THREE.TorusGeometry(w * 0.32 + 0.3, 0.16, 6, 40, Math.PI);
  ring.translate(0, h * 0.52 - 1.5, d / 2 - 1.5 + Math.min(3, d * 0.3) / 2 + 0.05);
  B.put(m.gold, ring, frame);
  for (const x of [-w / 2 + 1, w / 2 - 1]) {
    const c = makeChhatri(1.2, '#fbf3e4');
    c.position.set(x, h - 1.2, d / 2 - 1.5);
    B.absorb(c, frame);
  }
  return h;
}

// a drum of glass behind a sandstone screen, with a gold-ribbed glass dome on top
function rotunda(B, frame, w, d, rand) {
  const m = mats();
  const r = Math.min(w, d) * 0.46;
  const h = 7 + rand() * 6;
  const drum = new THREE.CylinderGeometry(r, r, h, 24);
  drum.translate(0, -1.5 + h / 2, 0);
  B.put(m.glassRose, drum, frame);
  const screen = new THREE.CylinderGeometry(r + 0.35, r + 0.35, 4.5, 12, 1, true);
  screen.translate(0, -1.5 + 2.25, 0);
  B.put(rand() < 0.5 ? m.jaliPink : m.jaliSand, screen, frame);
  for (let y = 4; y < h - 1; y += 3) {
    const ring = new THREE.TorusGeometry(r + 0.03, 0.1, 4, 32);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, -1.5 + y, 0);
    B.put(m.windows, ring, frame);
  }
  const dome = makeDome(r * 0.98, '#ffd27a');
  dome.position.y = -1.5 + h;
  B.absorb(dome, frame);
  return h + r;
}

// Rotterdam's cube houses, Jaipur-coloured: cubes tipped onto a corner, each on a hexagonal stem
function cubeHouses(B, frame, w, d, rand) {
  const m = mats();
  const n = w > 12 ? 3 : 2;
  const sz = Math.min(w / n, d) * 0.92;
  const tilt = new THREE.Matrix4().makeRotationZ(Math.PI / 4).premultiply(new THREE.Matrix4().makeRotationX(Math.atan(Math.SQRT1_2)));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (w / n);
    const stem = new THREE.CylinderGeometry(0.9, 1.1, 4.2, 6);
    stem.translate(x, 2.1, 0);
    B.put(m.lime, stem, frame);
    const cube = new THREE.BoxGeometry(sz, sz, sz);
    cube.applyMatrix4(tilt);
    cube.translate(x, 4.2 + sz * 0.866, 0);
    B.put([m.sand, m.pink, m.ochre][(i + Math.floor(rand() * 3)) % 3], cube, frame);
    // a glass window band round the cube's waist
    const win = new THREE.BoxGeometry(sz * 1.02, sz * 0.18, sz * 1.02);
    win.applyMatrix4(tilt);
    win.translate(x, 4.2 + sz * 0.866, 0);
    B.put(m.windows, win, frame);
  }
}

// a market hall under a great horseshoe arch (Rotterdam's Markthal), its vault painted like a
// Jaipur ceiling of flowers, kites and fruit
let MURAL = null;
function mural() {
  if (MURAL) return MURAL;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2b5fa8';
  g.fillRect(0, 0, 512, 256);
  const r = rng(99);
  const cols = ['#f2c24e', '#e8577a', '#f08a3c', '#7fd16a', '#ffffff', '#b98cff'];
  for (let i = 0; i < 160; i++) {
    g.fillStyle = cols[Math.floor(r() * cols.length)];
    const x = r() * 512;
    const y = r() * 256;
    const k = r();
    if (k < 0.5) {
      // a flower
      for (let p = 0; p < 6; p++) {
        g.beginPath();
        g.ellipse(x + Math.cos(p) * 7, y + Math.sin(p) * 7, 6, 3, p, 0, Math.PI * 2);
        g.fill();
      }
    } else if (k < 0.75) {
      // a kite
      g.beginPath();
      g.moveTo(x, y - 10);
      g.lineTo(x + 8, y);
      g.lineTo(x, y + 10);
      g.lineTo(x - 8, y);
      g.fill();
    } else {
      g.beginPath();
      g.arc(x, y, 6 + r() * 6, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  MURAL = keep(new THREE.MeshStandardMaterial({ map: t, side: THREE.BackSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.8 }));
  return MURAL;
}
function marketHall(B, frame, w, d, rand) {
  const m = mats();
  const R = Math.min(d / 2, 6.5);
  const L = w;
  const shell = new THREE.CylinderGeometry(R, R, L, 28, 1, true, -Math.PI / 2, Math.PI);
  shell.rotateZ(Math.PI / 2);
  shell.translate(0, 0, 0);
  B.put(m.pink, shell, frame);
  const inner = new THREE.CylinderGeometry(R - 0.4, R - 0.4, L - 0.2, 28, 1, true, -Math.PI / 2, Math.PI);
  inner.rotateZ(Math.PI / 2);
  B.put(mural(), inner, frame);
  // glass ends, gold ribs, market stalls inside
  for (const sx of [-1, 1]) {
    const end = new THREE.CircleGeometry(R - 0.2, 24, 0, Math.PI);
    end.rotateY(Math.PI / 2);
    end.translate((sx * L) / 2, 0, 0);
    B.put(m.glass, end, frame);
    const rib = new THREE.TorusGeometry(R, 0.18, 6, 24, Math.PI);
    rib.rotateY(Math.PI / 2);
    rib.translate((sx * L) / 2, 0, 0);
    B.put(m.gold, rib, frame);
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * (L / 4.5);
    box(B, [m.ochre, m.sand, m.lime][i % 3], 1.8, 1.1, 1.4, x, 0, 0, frame);
    box(B, m.windows, 2, 0.15, 1.6, x, 2.2, 0, frame);
  }
}

const STYLES = [haveli, haveli, twister, terraces, archHall, rotunda, cubeHouses, marketHall];

// ---------- farmland ----------

const CROPS = [
  { ground: '#c9a25a', row: '#f2c94c', puff: '#f7d84f', h: 0.7 }, // mustard
  { ground: '#9c7a46', row: '#93c54b', puff: '#a8d65a', h: 0.6 }, // wheat
  { ground: '#8f6b4a', row: '#b79ad9', puff: '#c3a6ea', h: 0.55 }, // lavender
  { ground: '#9a6f44', row: '#f39c34', puff: '#ffae3d', h: 0.5 }, // marigold
  { ground: '#8d6a4b', row: '#ef8fa8', puff: '#f7a3ba', h: 0.5 }, // roses
  { ground: '#7d6a4a', row: '#5fae63', puff: '#6cc070', h: 0.45 }, // greens
];
function fieldTexture(c) {
  return canvasTexture(64, 256, (ctx, w, h) => {
    ctx.fillStyle = c.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c.row;
    for (let y = 0; y < h; y += 32) ctx.fillRect(0, y + 6, w, 18);
  });
}

function buildFields(scene, colliders, solidOK, rand) {
  const fields = [];
  const tries = 5000;
  for (let k = 0; k < tries && fields.length < 120; k++) {
    const a = rand() * TAU;
    const R = coastR(a);
    // farmland beyond the ring road (inside it the hills are parkland)
    const r = 128 + rand() * (R - 16 - 128);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const w = 14 + rand() * 10;
    const d = 10 + rand() * 8;
    const rad = Math.hypot(w, d) / 2;
    if (onCityRoad(x, z, rad + 1)) continue;
    if (distToPath(x, z) < rad + 2.5) continue;
    if (!solidOK(x, z, rad + 1)) continue;
    if (fields.some((f) => Math.hypot(f.x - x, f.z - z) < f.rad + rad + 1.5)) continue;
    // fairly level, and well above the beach
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < 9; i++) {
      const y = groundAt(x + Math.cos((i / 9) * TAU) * rad * 0.9, z + Math.sin((i / 9) * TAU) * rad * 0.9);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    if (lo < SEA_LEVEL + 2.5 || hi - lo > 4.5) continue;
    fields.push({ x, z, w, d, rad, rot: a + Math.PI / 2 + (rand() - 0.5) * 0.3, crop: CROPS[Math.floor(rand() * CROPS.length)] });
  }
  // the ground of each field, draped, striped in crop rows
  const byCrop = new Map();
  const puffs = [];
  for (const f of fields) {
    const geo = new THREE.PlaneGeometry(f.w, f.d, Math.ceil(f.w / 1.5), Math.ceil(f.d / 1.5));
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    const c = Math.cos(f.rot);
    const s = Math.sin(f.rot);
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const lz = p.getZ(i);
      const x = f.x + lx * c - lz * s;
      const z = f.z + lx * s + lz * c;
      p.setXYZ(i, x, groundAt(x, z) + 0.06, z);
    }
    geo.computeVertexNormals();
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (f.w / 8), uv.getY(i) * (f.d / 8));
    if (!byCrop.has(f.crop)) byCrop.set(f.crop, []);
    byCrop.get(f.crop).push(geo);
    // rows of plants
    for (let lz = -f.d / 2 + 0.6; lz < f.d / 2 - 0.4; lz += 1.0) {
      for (let lx = -f.w / 2 + 0.6; lx < f.w / 2 - 0.4; lx += 0.9) {
        const x = f.x + lx * c - lz * s;
        const z = f.z + lx * s + lz * c;
        puffs.push({ x, z, y: groundAt(x, z), crop: f.crop, s: 0.8 + rand() * 0.4 });
      }
    }
  }
  const group = new THREE.Group();
  group.name = 'city-fields';
  group.userData.noFit = true;
  for (const [crop, list] of byCrop) {
    const tex = fieldTexture(crop);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const mm = new THREE.Mesh(mergeGeometries(list), keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    mm.receiveShadow = true;
    group.add(mm);
  }
  const puffGeo = new THREE.IcosahedronGeometry(0.32, 0);
  puffGeo.scale(1, 1.2, 1);
  const puffMat = keep(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, flatShading: true }));
  const inst = new THREE.InstancedMesh(puffGeo, puffMat, puffs.length);
  const mtx = new THREE.Matrix4();
  const col = new THREE.Color();
  puffs.forEach((p, i) => {
    const h = p.crop.h * p.s;
    mtx.makeScale(p.s, h / 0.77, p.s).setPosition(p.x, p.y + h * 0.4, p.z);
    inst.setMatrixAt(i, mtx);
    inst.setColorAt(i, col.set(p.crop.puff).offsetHSL(0, 0, (rand() - 0.5) * 0.08));
  });
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.name = 'city-crops';
  group.add(inst);
  scene.add(group);
  return fields;
}

// ---------- flower country: great meadows to drive straight through ----------

const BLOOMS = [
  ['#ff9f1c', '#ffbf3c', '#ff7a1a'], // marigold
  ['#ff6f91', '#ff9ab0', '#f5487a'], // roses
  ['#b38cf0', '#c9a8ff', '#9d7ae0'], // lavender
  ['#ffd93d', '#ffe873', '#f2c230'], // sunflower and mustard
  ['#fff6e6', '#ffd6e0', '#ffeaa0'], // jasmine and blush
  ['#ff5d5d', '#ff9f1c', '#ffd93d'], // a riot
];
function buildMeadows(scene, ok, rand, lite) {
  const meadows = [];
  for (let k = 0; k < 1500 && meadows.length < 18; k++) {
    const a = rand() * TAU;
    const r0 = BR(a) + 14;
    const r = r0 + rand() * (MR(a) - 14 - r0);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const rx = 20 + rand() * 22;
    const rz = 14 + rand() * 14;
    const rad = Math.max(rx, rz);
    if (!ok(x, z, rad)) continue;
    if (meadows.some((m) => Math.hypot(m.x - x, m.z - z) < m.rad + rad + 6)) continue;
    meadows.push({ x, z, rx, rz, rad, rot: rand() * Math.PI, pal: BLOOMS[Math.floor(rand() * BLOOMS.length)] });
  }
  const clumps = [];
  const step = lite ? 1.6 : 1.05;
  for (const m of meadows) {
    const c = Math.cos(m.rot);
    const sn = Math.sin(m.rot);
    for (let lx = -m.rx; lx <= m.rx; lx += step) {
      for (let lz = -m.rz; lz <= m.rz; lz += step) {
        const jx = lx + (rand() - 0.5) * step * 0.8;
        const jz = lz + (rand() - 0.5) * step * 0.8;
        const e = (jx / m.rx) ** 2 + (jz / m.rz) ** 2;
        // a soft, ragged edge
        if (e > 1 - rand() * 0.25) continue;
        const x = m.x + jx * c - jz * sn;
        const z = m.z + jx * sn + jz * c;
        if (onCityRoad(x, z, 0.6)) continue;
        clumps.push({ x, z, y: groundAt(x, z), col: m.pal[Math.floor(rand() * 3)], s: 0.7 + rand() * 0.6 });
      }
    }
  }
  const geo = new THREE.IcosahedronGeometry(0.3, 0);
  geo.scale(1.15, 0.85, 1.15);
  const inst = new THREE.InstancedMesh(geo, keep(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.06 })), clumps.length);
  const stemGeo = new THREE.ConeGeometry(0.22, 0.55, 5);
  stemGeo.translate(0, 0.27, 0);
  const stems = new THREE.InstancedMesh(stemGeo, keep(new THREE.MeshStandardMaterial({ color: '#4f9a45', roughness: 0.9, flatShading: true })), clumps.length);
  const mt = new THREE.Matrix4();
  const col = new THREE.Color();
  clumps.forEach((p, i) => {
    mt.makeScale(p.s, p.s, p.s).setPosition(p.x, p.y + 0.55 * p.s, p.z);
    inst.setMatrixAt(i, mt);
    inst.setColorAt(i, col.set(p.col));
    mt.makeScale(p.s, p.s, p.s).setPosition(p.x, p.y - 0.02, p.z);
    stems.setMatrixAt(i, mt);
  });
  inst.name = 'city-meadow-blooms';
  stems.name = 'city-meadow-stems';
  inst.castShadow = true;
  inst.receiveShadow = stems.receiveShadow = true;
  const g = new THREE.Group();
  g.name = 'city-meadows';
  g.userData.noFit = true;
  g.add(stems, inst);
  scene.add(g);
  return meadows;
}

// ---------- jump ramps ----------

export const RAMPS = [];
export function rampAt(x, z) {
  let h = 0;
  for (const r of RAMPS) {
    const dx = x - r.x;
    const dz = z - r.z;
    if (dx * dx + dz * dz > r.reach2) continue;
    const lz = dx * r.s + dz * r.c;
    const lx = dx * r.c - dz * r.s;
    if (Math.abs(lx) < r.w / 2 && lz > 0 && lz < r.L) h = Math.max(h, (r.H * lz) / r.L);
  }
  return h;
}
function chevrons() {
  const t = canvasTexture(128, 256, (c, w, h) => {
    c.fillStyle = '#e8907a';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ffd93d';
    c.lineWidth = 14;
    for (let y = 40; y < h; y += 70) {
      c.beginPath();
      c.moveTo(18, y + 26);
      c.lineTo(w / 2, y);
      c.lineTo(w - 18, y + 26);
      c.stroke();
    }
    c.fillStyle = '#fbf3e4';
    c.fillRect(0, 0, 8, h);
    c.fillRect(w - 8, 0, 8, h);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// a ramp: a striped wedge draped on the ground, rising L metres along (s, c) to H at its lip
let RAMP_TOP = null;
export function makeRamp(scene, B, x, z, s, c, L, H, w = 4.2) {
  const m = mats();
  const top = (RAMP_TOP ||= keep(new THREE.MeshStandardMaterial({ map: chevrons(), roughness: 0.8 })));
  const R = { x, z, s, c, L, H, w, reach2: (L + w) * (L + w) };
  // the wedge, draped on the ground
  const pos = [];
  const uv = [];
  const idx = [];
  const n = 8;
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  // top surface
  for (let i = 0; i <= n; i++) {
    const lz = (L * i) / n;
    for (const lx of [-w / 2, w / 2]) {
      const [px, pz] = at(lx, lz);
      pos.push(px, groundAt(px, pz) + (H * lz) / L + 0.03, pz);
      uv.push(lx < 0 ? 0 : 1, (lz / L) * 2);
    }
  }
  for (let i = 0; i < n; i++) {
    const p = i * 2;
    idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tg.setIndex(idx);
  tg.computeVertexNormals();
  // make the top face up whichever way the indices wound
  if (tg.attributes.normal.getY(0) < 0) {
    tg.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]]));
    tg.computeVertexNormals();
  }
  const topMesh = new THREE.Mesh(tg, top);
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  scene.add(topMesh);
  // sides and the lip, in sandstone
  for (const lx of [-w / 2, w / 2]) {
    const sp = [];
    for (let i = 0; i <= n; i++) {
      const lz = (L * i) / n;
      const [px, pz] = at(lx, lz);
      const g = groundAt(px, pz);
      sp.push([px, g - 0.3, pz], [px, g + (H * lz) / L + 0.03, pz]);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp.flat(), 3));
    const si = [];
    for (let i = 0; i < n; i++) {
      const p = i * 2;
      si.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
    sg.setIndex(si);
    sg.computeVertexNormals();
    B.put(m.pink, sg);
  }
  {
    const [ax, az] = at(-w / 2, L);
    const [bx, bz] = at(w / 2, L);
    const ga = groundAt(ax, az);
    const gb = groundAt(bx, bz);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute([ax, ga - 0.3, az, bx, gb - 0.3, bz, ax, ga + H + 0.03, az, bx, gb + H + 0.03, bz], 3));
    lg.setIndex([0, 1, 2, 1, 3, 2]);
    lg.computeVertexNormals();
    B.put(m.pink, lg);
    // gold rails along the edges and two flags at the lip
    for (const [px, pz, gy] of [[ax, az, ga], [bx, bz, gb]]) {
      const pole = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6);
      pole.translate(px, gy + H + 1.2, pz);
      B.put(m.gold, pole);
      const tip = new THREE.OctahedronGeometry(0.22, 0);
      tip.translate(px, gy + H + 2.5, pz);
      B.put(m.windows, tip);
    }
  }
  RAMPS.push(R);
  return R;
}

function buildRamps(scene, ok, rand) {
  const B = new Buckets();
  const before = RAMPS.length;
  for (let k = 0; k < 400 && RAMPS.length - before < 14; k++) {
    // beside ring 2 or the marine drive, lined up with the road: swing off the road and up you go
    const ring = rand() < 0.55 ? R2 : MR;
    const a = rand() * TAU;
    const side = rand() < 0.5 ? -1 : 1;
    const off = side * (ring === R2 ? 13 : 11);
    const dir = rand() < 0.5 ? -1 : 1;
    const r = ring(a) + off;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const yaw = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir); // along the road
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const big = rand() < 0.4;
    const L = big ? 9 : 7;
    const H = big ? 2.4 : 1.7;
    const w = 4.2;
    // a clear run-up, ramp and landing
    let clear = true;
    for (let d = -14; d <= 34 && clear; d += 4) {
      const px = x + s * d;
      const pz = z + c * d;
      if (!ok(px, pz, 2.5) || onCityRoad(px, pz, 0.5) || groundAt(px, pz) < SEA_LEVEL + 2) clear = false;
    }
    if (!clear || RAMPS.some((q) => Math.hypot(q.x - x, q.z - z) < 40)) continue;
    makeRamp(scene, B, x, z, s, c, L, H, w);
  }
  B.build(scene, 'city-ramps');
  RAISE.at = rampAt;
  return RAMPS;
}

// ---------- abstract sculptures over the fields ----------

function buildSculptures(scene, fields, rand) {
  const m = mats();
  const items = [];
  const pick = fields.filter((_, i) => i % 3 === 0).slice(0, 12);
  for (const f of pick) {
    const g = new THREE.Group();
    g.name = 'city-sculpture';
    g.userData.noFit = true;
    const kind = items.length % 4;
    if (kind === 0) {
      // a gyroscope of gold rings round a glass crystal
      for (let k = 0; k < 3; k++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6 - k * 0.5, 0.12, 6, 48), m.gold);
        ring.userData.spin = [0.3 + k * 0.2, 0.2 - k * 0.15];
        g.add(ring);
      }
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), keep(new THREE.MeshPhysicalMaterial({ color: '#c9f3ff', emissive: '#7fdcff', emissiveIntensity: 0.8, roughness: 0.1, clearcoat: 1, flatShading: true })));
      cr.scale.set(1, 1.6, 1);
      g.add(cr);
    } else if (kind === 1) {
      // sandstone cubes balanced on their corners, stacked and turning
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(1.6 - k * 0.35, 1.6 - k * 0.35, 1.6 - k * 0.35), k % 2 ? m.glass : m.pink);
        c.rotation.set(Math.PI / 4, 0, Math.atan(Math.SQRT1_2));
        c.position.y = k * 2.0;
        c.userData.spin = [0, 0.25 * (k % 2 ? -1 : 1)];
        g.add(c);
      }
    } else if (kind === 2) {
      // a mirror torus standing on its edge
      const t = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.7, 16, 48), keep(new THREE.MeshPhysicalMaterial({ color: '#f5f7fa', metalness: 1, roughness: 0.06 })));
      t.userData.spin = [0, 0.15];
      g.add(t);
    } else {
      // a lotus of glass petals
      for (let k = 0; k < 8; k++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m.glassRose);
        p.scale.set(0.5, 1.6, 0.18);
        const a = (k / 8) * TAU;
        p.position.set(Math.sin(a) * 1.1, 0.8, Math.cos(a) * 1.1);
        p.rotation.set(0.6 * Math.cos(a), a, 0.6 * -Math.sin(a), 'YXZ');
        g.add(p);
      }
      g.userData.slow = true;
    }
    const y = groundAt(f.x, f.z) + 7 + rand() * 4;
    g.position.set(f.x, y, f.z);
    g.userData.base = y;
    g.userData.phase = rand() * 6;
    scene.add(g);
    items.push(g);
  }
  return items;
}

// ---------- hover pods on the boulevard ----------

function buildPods(scene) {
  const pods = [];
  const body = keep(new THREE.MeshPhysicalMaterial({ color: '#fbf3e4', metalness: 0.3, roughness: 0.25, clearcoat: 1 }));
  const glassM = mats().glass;
  const colors = ['#ff6f91', '#ffd27a', '#5cc8ff', '#9b7bff', '#4fd1a5'];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    g.name = 'hover-pod';
    g.userData.noFit = true;
    const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.2, 6, 14), body);
    shell.rotation.x = Math.PI / 2;
    shell.scale.set(1, 1, 0.75);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 8, 0, TAU, 0, Math.PI / 2), glassM);
    canopy.scale.set(0.9, 0.8, 1.4);
    canopy.position.y = 0.3;
    const under = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 6, 24), glow(colors[i % colors.length], 2.2));
    under.rotation.x = Math.PI / 2;
    under.scale.set(1, 1.8, 1);
    under.position.y = -0.55;
    g.add(shell, canopy, under);
    scene.add(g);
    pods.push({ g, u: i / 10, dir: i % 2 ? 1 : -1, speed: 0.011 + (i % 3) * 0.002 });
  }
  return pods;
}

// ---------- the city ----------

export function buildCity(scene, colliders, trees, opts = {}) {
  const rand = rng(1727); // the year Jaipur was founded
  const m = mats();
  const treeCols = new Set((trees?.items || []).map((it) => it.collider));
  const solids = () => colliders.filter((c) => c.box || (c.r >= 0.5 && !treeCols.has(c)));
  let S = solids();
  const sites = hiddenSites();
  const quarterList = Object.values(QUARTERS || {});
  const pierAngles = PIERS.map((p) => (p.deg * Math.PI) / 180);
  const solidOK0 = (x, z, R) => {
    for (const c of S) {
      if (c.box) {
        const dx = Math.max(c.box.minX - x, 0, x - c.box.maxX);
        const dz = Math.max(c.box.minZ - z, 0, z - c.box.maxZ);
        if (Math.hypot(dx, dz) < R) return false;
      } else if (Math.hypot(c.x - x, c.z - z) < R + c.r) return false;
    }
    if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < R + 13)) return false;
    if (HAMLETS.some((h) => Math.hypot(h.x - x, h.z - z) < R + 26)) return false;
    // the open quarters (stunt park pad, lake, gardens) have no solids in their middle, so keep clear of their whole flat
    if (quarterList.some((q) => Math.hypot(q.x - x, q.z - z) < R + q.flat + 2)) return false;
    return true;
  };

  // side streets: every ~22 degrees, out from the boulevard to near the beach (not onto the piers)
  STREETS = [];
  for (let k = 0; k < 18; k++) {
    const a = ((k + 0.5) / 18) * TAU;
    if (pierAngles.some((p) => Math.abs(angDiff(a, p)) < 0.07)) continue;
    const r0 = BR(a) + B_HALF - 0.2;
    const r1 = MR(a) - M_HALF + 0.3;
    if (r1 - r0 < 8) continue;
    STREETS.push({ a, r0, r1 });
  }
  // avenues out from the ring road between the departments to the boulevard: three of them run
  // through the neon districts (the one at 180 degrees leaves through a gap in the bazaar)
  for (const deg of [0, 60, 120, 180, 240, 300]) {
    const a = (deg * Math.PI) / 180;
    let rc = 100;
    let best = Infinity;
    for (let r = 100; r < 150; r += 0.5) {
      const d = distToPath(Math.cos(a) * r, Math.sin(a) * r);
      if (d < best) ((best = d), (rc = r));
    }
    const neon = deg % 120 === 0;
    STREETS.push({ a, r0: rc + 4, r1: BR(a) - B_HALF + 0.3, half: neon ? 4.6 : 3.2, neon, avenue: true });
  }

  // the skyway over the flower road, its ramps and towers: planned first, so everything else keeps clear
  const sky = planSkyway({ R2, BR, bHalf: B_HALF, roadHalf: R2_HALF, streets: STREETS, clear: (x, z, R) => solidOK0(x, z, R) && !onCityRoad(x, z, R) && distToPath(x, z) > R + 3 });
  const solidOK = (x, z, R) => solidOK0(x, z, R) && !sky.blocked(x, z, R);

  const B = new THREE.Group();
  const buckets = new Buckets();
  buildRoads(buckets, STREETS);

  // the neon districts go in first; the city's lots keep clear of their towers
  const neon = buildNeon(scene, { streets: STREETS, colliders, lite: !!opts.lite, ok: (x, z, R) => solidOK(x, z, R) && !onCityRoad(x, z, R * 0.6) && distToPath(x, z) > R + 3 });
  // city blocks: lots along both sides of the boulevard, and a second row out towards the sea
  const lots = neon.footprints.map((f) => ({ ...f, neon: true }));
  const tryLot = (a, rC, w, d, facing) => {
    const x = Math.cos(a) * rC;
    const z = Math.sin(a) * rC;
    const rad = Math.hypot(w, d) / 2;
    if (onCityRoad(x, z, rad * 0.75)) return false;
    if (distToPath(x, z) < rad + 3) return false;
    if (!solidOK(x, z, rad + 1)) return false;
    if (lots.some((l) => Math.hypot(l.x - x, l.z - z) < (l.rad + rad) * 0.82)) return false;
    let lo = Infinity;
    let hi = -Infinity;
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
      const y = groundAt(x + (u * w) / 2, z + (v * d) / 2);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    if (lo < SEA_LEVEL + 2.2 || hi - lo > 4.5) return false;
    lots.push({ a, x, z, w, d, rad, lo, hi, facing });
    return true;
  };
  for (let a = 0; a < TAU; a += 0.012) {
    const R = BR(a);
    const w = 10 + rand() * 4;
    const d = 9 + rand() * 4;
    // outside the boulevard, facing in
    tryLot(a, R + B_HALF + 1.6 + d / 2, w, d, -1);
    // a second row behind, towards the sea
    tryLot(a, R + B_HALF + 1.6 + d + 4 + d / 2, w, d, -1);
    // inside the boulevard, facing out (clear of the sky rail)
    if (R - B_HALF - 1.6 - d > 160) tryLot(a, R - B_HALF - 1.6 - d / 2, w, d, 1);
  }

  // build them: the tallest landmarks (skyline towers) on every seventh lot
  const frame = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const crystals = [];
  lots.forEach((l, i) => {
    if (l.neon) return;
    // local +z faces the boulevard
    const yaw = Math.atan2(Math.cos(l.a) * l.facing, Math.sin(l.a) * l.facing);
    q.setFromAxisAngle(up, yaw);
    frame.compose(new THREE.Vector3(l.x, l.lo, l.z), q, new THREE.Vector3(1, 1, 1));
    // a plinth that takes up any slope under the building
    box(buckets, m.plinth, l.w + 0.8, l.hi - l.lo + 1.6, l.d + 0.8, 0, -1.5, 0, frame);
    if (i % 7 === 3) {
      const t = makeTower(rand, 12 + rand() * 12);
      const cr = t.userData.crystal;
      t.remove(cr);
      t.scale.setScalar(0.78);
      t.position.y = l.hi - l.lo;
      cr.position.multiplyScalar(0.78);
      cr.scale.multiplyScalar(0.78);
      buckets.absorb(t, frame);
      cr.position.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(l.x, l.hi - 0.6, l.z), q, new THREE.Vector3(1, 1, 1)));
      cr.userData.top = cr.position.y;
      cr.name = 'tower-crystal';
      scene.add(cr);
      crystals.push(cr);
      colliders.push({ x: l.x, z: l.z, r: 5.5 });
      return;
    }
    const lift = new THREE.Matrix4().makeTranslation(0, l.hi - l.lo, 0);
    const f2 = frame.clone().multiply(lift);
    STYLES[Math.floor(rand() * STYLES.length)](buckets, f2, l.w, l.d, rand);
    // two circles cover the footprint
    const tx = -Math.sin(l.a);
    const tz = Math.cos(l.a);
    const r = Math.min(l.w, l.d) / 2 + 0.6;
    const off = Math.max(0, l.w / 2 - r + 0.4);
    colliders.push({ x: l.x + tx * off, z: l.z + tz * off, r }, { x: l.x - tx * off, z: l.z - tz * off, r });
  });

  // a gold ring gate at the mouth of every side street
  for (const s of STREETS) {
    if (s.avenue) continue;
    const r = s.r0 + 1.2;
    const x = Math.cos(s.a) * r;
    const z = Math.sin(s.a) * r;
    const gy = groundAt(x, z);
    q.setFromAxisAngle(up, -s.a + Math.PI / 2);
    frame.compose(new THREE.Vector3(x, gy, z), q, new THREE.Vector3(1, 1, 1));
    const ring = new THREE.TorusGeometry(SIDE_HALF + 1.4, 0.28, 8, 48, Math.PI);
    buckets.put(m.gold, ring, frame);
    const inner = new THREE.TorusGeometry(SIDE_HALF + 0.9, 0.08, 6, 40, Math.PI);
    buckets.put(m.windows, inner, frame);
    for (const sgn of [-1, 1]) {
      const foot = new THREE.CylinderGeometry(0.5, 0.65, 0.8, 10);
      foot.translate(sgn * (SIDE_HALF + 1.4), 0.3, 0);
      buckets.put(m.pink, foot, frame);
      const fx = x + -Math.sin(s.a) * sgn * (SIDE_HALF + 1.4);
      const fz = z + Math.cos(s.a) * sgn * (SIDE_HALF + 1.4);
      colliders.push({ x: fx, z: fz, r: 0.6 });
    }
  }
  const city = buckets.build(scene, 'city');
  const skyway = buildSkyway(scene, sky, { colliders, lite: !!opts.lite });

  S = solids();
  const lotOK = (x, z, R) => solidOK(x, z, R) && !onCityRoad(x, z, R * 0.3 + 1) && !lots.some((l) => Math.hypot(l.x - x, l.z - z) < l.rad + R + 2);
  const meadows = buildMeadows(scene, (x, z, R) => lotOK(x, z, R * 0.6) && distToPath(x, z) > R * 0.6 + 3, rand, !!opts.lite);
  const inMeadow = (x, z, pad = 0) => meadows.some((m) => {
    const c = Math.cos(m.rot);
    const sn = Math.sin(m.rot);
    const lx = (x - m.x) * c + (z - m.z) * sn;
    const lz = -(x - m.x) * sn + (z - m.z) * c;
    return (lx / (m.rx + pad)) ** 2 + (lz / (m.rz + pad)) ** 2 < 1;
  });
  const ramps = buildRamps(scene, (x, z, R) => lotOK(x, z, R), rand);
  const fields = buildFields(scene, colliders, (x, z, R) => lotOK(x, z, R) && !inMeadow(x, z, R) && !ramps.some((q) => Math.hypot(q.x - x, q.z - z) < R + 24), rand);
  const sculptures = buildSculptures(scene, fields, rand);
  const pods = buildPods(scene);

  // clear the woods, grass and flowers off the roads, the buildings and the fields
  const covered = (x, z, pad) => {
    if (onCityRoad(x, z, pad)) return true;
    for (const l of lots) if (Math.hypot(l.x - x, l.z - z) < l.rad + pad) return true;
    if (inMeadow(x, z, pad)) return true;
    if (rampAt(x, z) > 0) return true;
    if (sky.blocked(x, z, pad, false)) return true;
    for (const f of fields) {
      const c = Math.cos(f.rot);
      const s = Math.sin(f.rot);
      const lx = (x - f.x) * c + (z - f.z) * s;
      const lz = -(x - f.x) * s + (z - f.z) * c;
      if (Math.abs(lx) < f.w / 2 + pad && Math.abs(lz) < f.d / 2 + pad) return true;
    }
    return false;
  };
  for (const it of trees?.items || []) if (!it.out && (covered(it.x, it.z, 1.5) || sky.blocked(it.x, it.z, 2.5))) ((it.out = true), trees.hide(it));
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const mt = new THREE.Matrix4();
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isInstancedMesh || o.count < 2000 || /^city/.test(o.name)) return;
    let n = 0;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, mt);
      v.setFromMatrixPosition(mt);
      if (Math.hypot(v.x, v.z) < 90) continue;
      if (covered(v.x, v.z, 0.2)) {
        o.setMatrixAt(i, zero);
        n++;
      }
    }
    if (n) o.instanceMatrix.needsUpdate = true;
  });

  const tmp = new THREE.Vector3();
  return {
    lots,
    fields,
    meadows,
    ramps,
    streets: STREETS,
    skyway,
    // for the map
    plan: { rings: [[BR, B_HALF], [R2, R2_HALF], [MR, M_HALF]], streets: STREETS, districts: neon.districts },
    update(t) {
      neon.update(t);
      for (const c of crystals) {
        c.rotation.y = t * 0.5;
        c.position.y = c.userData.top + Math.sin(t * 0.9 + c.position.x) * 0.35;
      }
      for (const g of sculptures) {
        g.position.y = g.userData.base + Math.sin(t * 0.5 + g.userData.phase) * 0.6;
        if (g.userData.slow) g.rotation.y = t * 0.1;
        for (const ch of g.children) {
          const sp = ch.userData.spin;
          if (!sp) continue;
          ch.rotation.x = t * sp[0];
          ch.rotation.y = t * sp[1];
        }
      }
      for (const p of pods) {
        const u = (((p.u + t * p.speed * p.dir) % 1) + 1) % 1;
        const a = u * TAU;
        const r = BR(a) + p.dir * 1.3;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        p.g.position.set(x, groundAt(x, z) + 3.1 + Math.sin(t * 2 + p.u * 9) * 0.08, z);
        tmp.set(-Math.sin(a) * p.dir, 0, Math.cos(a) * p.dir).add(p.g.position);
        p.g.lookAt(tmp);
      }
    },
  };
}
