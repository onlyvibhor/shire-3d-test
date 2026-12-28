// How the open city is put together: every piece goes into a square of the map with the others of its
// material, so each square is a few meshes. Its big shapes show from anywhere; its carving, planting and
// street things only near you.
import * as THREE from 'three';
import { once } from './lean.js';
import { tileUV, artGeo, artKitMat, art, artReady, hasArt } from '../cityart.js';
import { nightGlow, canvasTexture } from '../materials.js';

const CELL = 88;

// ---------- small numbers ----------
// Seven million corners, so every byte of one counts. A colour goes in four bytes: the square root of half of it,
// which keeps the darks true and leaves room for twice as bright as white; the shader squares it again. (Only this
// file's meshes carry four numbers to a colour, which is what the shader goes by.)
const packed = (c) => Math.round(Math.sqrt(Math.min(2, Math.max(0, c)) / 2) * 255);
THREE.ShaderChunk.color_vertex = THREE.ShaderChunk.color_vertex.replace('vColor *= color;', 'vColor.rgb *= color.rgb * color.rgb * 2.0;');

// One piece, as small as it goes: corners in the same place, facing the same way with the same bit of picture, are
// one corner. (A round thing out of three.js has its seam, its poles and the middle of its lids many times over.)
let table = new Int32Array(1 << 12);
const flo = new Float32Array(2);
const int = new Int32Array(flo.buffer);
function piece(g, c, tag) {
  const { position: p, normal: q, uv } = g.attributes;
  const n = p.count;
  const from = g.index;
  const P = new Float32Array(n * 3);
  const N = new Int8Array(n * 4);
  const U = uv ? new Float32Array(n * 2) : null;
  const to = new Uint32Array(n);
  let size = 64;
  while (size < n * 2) size *= 2;
  if (table.length < size) table = new Int32Array(size);
  table.fill(0, 0, size);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [a, b, d] = [Math.round(q.getX(i) * 127), Math.round(q.getY(i) * 127), Math.round(q.getZ(i) * 127)];
    if (U) (flo[0] = uv.getX(i)), (flo[1] = uv.getY(i));
    const [X, Y1, Z] = [Math.round(x * 4096), Math.round(y * 4096), Math.round(z * 4096)];
    let h = Math.imul(X, 73856093) ^ Math.imul(Y1, 19349663) ^ Math.imul(Z, 83492791) ^ Math.imul((a + 128) | ((b + 128) << 8) | ((d + 128) << 16), 2654435761 | 0);
    if (U) h ^= Math.imul(int[0], 40503) ^ Math.imul(int[1], 65599);
    h = (h ^ (h >>> 15)) & (size - 1);
    let k;
    while ((k = table[h])) {
      k--;
      if (N[k * 4] === a && N[k * 4 + 1] === b && N[k * 4 + 2] === d && Math.round(P[k * 3] * 4096) === X && Math.round(P[k * 3 + 1] * 4096) === Y1 && Math.round(P[k * 3 + 2] * 4096) === Z && (!U || (U[k * 2] === flo[0] && U[k * 2 + 1] === flo[1]))) break;
      h = (h + 1) & (size - 1);
    }
    if (!table[h]) {
      k = m++;
      table[h] = k + 1;
      (P[k * 3] = x), (P[k * 3 + 1] = y), (P[k * 3 + 2] = z);
      (N[k * 4] = a), (N[k * 4 + 1] = b), (N[k * 4 + 2] = d);
      if (U) (U[k * 2] = flo[0]), (U[k * 2 + 1] = flo[1]);
    }
    to[i] = k;
  }
  const L = from ? from.count : n;
  const I = m < 65536 ? new Uint16Array(L) : new Uint32Array(L);
  let w = 0;
  for (let i = 0; i + 2 < L; i += 3) {
    const [a, b, d] = from ? [to[from.getX(i)], to[from.getX(i + 1)], to[from.getX(i + 2)]] : [to[i], to[i + 1], to[i + 2]];
    if (a !== b && b !== d && a !== d) (I[w++] = a), (I[w++] = b), (I[w++] = d); // (no slivers with nothing in them)
  }
  return { n: m, P: m < n ? P.slice(0, m * 3) : P, N: m < n ? N.slice(0, m * 4) : N, U: U && (m < n ? U.slice(0, m * 2) : U), I: w < L ? I.slice(0, w) : I, c, tag };
}
const keep = (m) => ((m.userData.looked = true), m);
const Y = new THREE.Vector3(0, 1, 0);
const CARVED = /^(bay|balcony|pavilion|cupola|chhatri)/;

// ---------- materials ----------
// a colour laid over one of the shared materials, so a hundred colours stay one draw
const tints = new Map();
export function tint(base, color, k = 1) {
  const id = `${base.uuid}|${color}|${k}`;
  if (!tints.has(id)) {
    const c = new THREE.Color(color).multiplyScalar(k);
    tints.set(id, { userData: { base, c, tile: base.userData.tile, looked: true } });
  }
  return tints.get(id);
}
export const M = {};
export function makeMats() {
  const std = (o) => keep(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }));
  M.matt = std({ roughness: 0.86 });
  M.metal = std({ roughness: 0.38, metalness: 0.75, envMapIntensity: 1.2 });
  M.glass = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide }));
  // neon: bright by day, glowing at night
  M.neon = keep(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  M.stone = (artReady() && art('stone', { vertexColors: true })) || M.matt;
  M.wall = (artReady() && art('rose', { vertexColors: true })) || M.matt;
  M.verdi = (artReady() && art('verdi', { vertexColors: true })) || M.matt;
  M.shops = (artReady() && art('bazaar', { vertexColors: true })) || M.matt;
  M.road = (artReady() && art('road', { vertexColors: true, envMapIntensity: 0.6 })) || M.matt;
  M.tower = (artReady() && art('glass', { vertexColors: true, envMapIntensity: 1.7 })) || M.metal;
  if (M.tower.emissiveMap) M.tower.emissive.set('#ffd9a8'); // (lamplight in the windows, not daylight)
  // the four worlds (worlds.js)
  for (const [n, k, plain] of [['amer', 1, M.wall], ['nahar', 0.8, M.wall], ['cyber', 1.5, M.wall], ['solar', 1, M.wall], ['cytower', 1.8, M.tower], ['soltower', 1.1, M.tower], ['blue', 1.3, M.wall], ['blutower', 1.4, M.tower], ['rampart', 0.6, M.stone], ['sheesh', 1.8, M.matt], ['fresco', 0.7, M.matt], ['slats', 0.7, M.matt]])
    M[n] = (hasArt(n) && art(n, { vertexColors: true, envMapIntensity: k })) || plain;
  return M;
}
// shorthands: matt('#fff'), stone('#e59'), …
const of = (n, k = 1) => (c) => tint(M[n], c, k);
export const matt = of('matt');
export const metal = of('metal');
export const glass = of('glass');
// (lamplight, mostly: the hard pinks, cyans and violets are kept for very little, and toned down where they stay)
const CALM = { '#ff4f9e': '#ff9a78', '#ff5fa8': '#ff9a78', '#ff9ac4': '#ffc9a0', '#22e0ee': '#9ad2cc', '#22d3e0': '#9ad2cc', '#a56bff': '#ffc58a', '#4dffb0': '#ffe0b0', '#ff2fa8': '#ff9a78', '#19e6ff': '#9ad2cc', '#a06bff': '#ffc58a' };
const glow = of('neon', 1.12);
export const neon = (c) => glow(CALM[c] || c);
export const stone = of('stone', 1.3);
export const wallTile = of('wall', 1.35);

// ---------- models drawn many times ----------
const KITS = {}; // name -> { geo, mat, far, shadow }
export function registerKit(name, geo, mat, { far = 190, shadow = true } = {}) {
  KITS[name] = { geo, mat, far, shadow };
}

// The carved pieces keep every petal close by; further off the same points make a plainer shape, with about
// a third of the triangles. Only the list of triangles is new, so it costs next to no memory.
const PLAIN = { bay1: 0.3, bay2: 0.3, cupola: 0.42, chhatri: 0.42, pavilion: 0.3, balcony: 0.3, lamp: 0.35, tree: 0.5 };
export async function plainKits() {
  const { MeshoptSimplifier: S } = await import('three/addons/libs/meshopt_simplifier.module.js');
  if (!S.supported) return;
  await S.ready;
  for (const [name, share] of Object.entries(PLAIN)) {
    const g = KITS[name]?.geo;
    if (!g?.index || !g.attributes.position.array || g.groups.length) continue;
    const { position: p, normal: q, uv } = g.attributes;
    const pos = new Float32Array(p.count * 3);
    const more = new Float32Array(p.count * 5);
    for (let i = 0; i < p.count; i++) {
      pos.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
      more.set([q.getX(i), q.getY(i), q.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0], i * 5);
    }
    const [index] = S.simplifyWithAttributes(new Uint32Array(g.index.array), pos, 3, more, 5, [0.5, 0.5, 0.5, 1, 1], null, Math.floor((g.index.count * share) / 3) * 3, 0.06, ['Permissive']);
    const far = new THREE.BufferGeometry();
    for (const k in g.attributes) far.setAttribute(k, g.attributes[k]);
    far.setIndex(new THREE.BufferAttribute(p.count < 65536 ? new Uint16Array(index) : index, 1));
    far.boundingBox = g.boundingBox;
    far.boundingSphere = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere);
    KITS[name].plain = far;
  }
}
const kitOf = (name) => (KITS[name] ||= artGeo(name) ? { geo: artGeo(name), mat: artKitMat(name), far: name === 'tree' ? 330 : name === 'pavilion' ? 420 : 185, shadow: ['tree', 'pavilion', 'lamp', 'chhatri'].includes(name) } : null);

// ---------- the squares ----------
const box = new THREE.Box3();
const v = new THREE.Vector3();
const S = new THREE.Vector3();
const q = new THREE.Quaternion();
const mm = new THREE.Matrix4();
export const frameAt = (x, y, z, yaw = 0) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);

export class Builder {
  constructor() {
    this.cells = new Map();
    this.solids = new Map();
  }
  solid(x, z, b, inv) {
    const k = `${Math.floor(x / 24)},${Math.floor(z / 24)}`;
    if (!this.solids.has(k)) this.solids.set(k, []);
    this.solids.get(k).push({ b, inv, tag: this.tag });
  }
  // the outlines within reach of a spot
  solidsNear(x, z) {
    const l = [];
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) l.push(...(this.solids.get(`${Math.floor(x / 24) + i},${Math.floor(z / 24) + j}`) || []));
    return l.filter((q) => !q.tag?.broken);
  }
  cell(x, z) {
    const i = Math.floor(x / CELL);
    const j = Math.floor(z / CELL);
    const k = `${i},${j}`;
    if (!this.cells.has(k)) this.cells.set(k, { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, big: new Map(), small: new Map(), kits: new Map() });
    return this.cells.get(k);
  }
  put(mat, geo, matrix, small) {
    const base = mat.userData.base || mat;
    // (plain colours keep their shared corners and carry no picture coordinates: a third of the memory)
    const plain = base === M.matt || base === M.metal || base === M.neon;
    const g = geo.index && !plain ? geo.toNonIndexed() : geo.clone();
    if (plain && !g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    if (mat.userData.tile) {
      if (!g.attributes.normal) g.computeVertexNormals();
      tileUV(g, geo, mat.userData.tile);
    }
    if (matrix) g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k) || (plain && k === 'uv')) g.deleteAttribute(k);
    const n = g.attributes.position.count;
    if (!plain && !g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.computeBoundingBox();
    box.copy(g.boundingBox);
    box.getCenter(v);
    box.getSize(S);
    const cell = this.cell(v.x, v.z);
    // (outlines of the larger boxes, kept for whoever climbs over them)
    if (geo.type === 'BoxGeometry' && Math.max(S.x, S.y, S.z) > 1.4 && Math.max(S.x, S.y, S.z) < 60) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      this.solid(v.x, v.z, geo.boundingBox.clone(), matrix ? matrix.clone().invert() : new THREE.Matrix4());
    }
    const map = small ?? Math.max(S.x, S.y, S.z) < 4.2 ? cell.small : cell.big;
    if (!map.has(base)) map.set(base, []);
    const c = mat.userData.c || WHITE;
    map.get(base).push(piece(g, base.vertexColors ? [packed(c.r), packed(c.g), packed(c.b)] : null, this.tag));
  }
  model(name, matrix) {
    if (!kitOf(name)) return;
    const c = this.cell(matrix.elements[12], matrix.elements[14]);
    if (!c.kits.has(name)) c.kits.set(name, []);
    const m = matrix.clone();
    if (CARVED.test(name)) m.hue = this.hue || this.hueAt?.(m.elements[12], m.elements[14]); // (carved from that district's stone)
    c.kits.get(name).push(m);
  }
  kit(name, x, y, z, yaw = 0, k = 1, ky = k) {
    this.model(name, mm.compose(v.set(x, y, z), q.setFromAxisAngle(Y, yaw), S.set(k, ky, k)));
  }
  // ----- simple shapes: sizes, then where (the bottom's middle), in a frame -----
  box(mat, w, h, d, x, y, z, frame, yaw = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (yaw) g.rotateY(yaw);
    g.translate(x, y + h / 2, z);
    this.put(mat, g, frame);
  }
  cyl(mat, r0, r1, h, x, y, z, frame, seg = 14, open = false) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open);
    g.translate(x, y + h / 2, z);
    this.put(mat, g, frame);
  }
  ball(mat, r, x, y, z, frame, half = false, ky = 1) {
    const g = new THREE.SphereGeometry(r, 20, half ? 8 : 14, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI);
    g.scale(1, ky, 1);
    g.translate(x, y, z);
    this.put(mat, g, frame);
  }
  // a small round thing: a bead, a berry, a lamp
  bead(mat, r, x, y, z, frame) {
    const g = new THREE.SphereGeometry(r, 8, 6);
    g.translate(x, y, z);
    this.put(mat, g, frame);
  }
  // a bar between two points
  bar(mat, a, b, r, frame, seg = 6) {
    const A = new THREE.Vector3(...a);
    const D = new THREE.Vector3(...b).sub(A);
    const L = D.length();
    if (L < 1e-3) return;
    const g = new THREE.CylinderGeometry(r, r, L, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, D.clone().divideScalar(L)));
    g.translate(A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2);
    this.put(mat, g, frame);
  }
  // a hanging cable
  cable(mat, a, b, sag, r = 0.05, frame) {
    let p = a;
    for (let i = 1; i <= 7; i++) {
      const t = i / 7;
      const c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
      this.bar(mat, p, c, r, frame, 4);
      p = c;
    }
  }
  build(root) {
    this.root = root;
    const list = [];
    this.bytes = 0;
    // one mesh from many pieces; its copy in main memory goes once the card has it
    const fuse = (list, mat) => {
      let n = 0;
      let l = 0;
      for (const q of list) (n += q.n), (l += q.I.length);
      const P = new Float32Array(n * 3);
      const N = new Int8Array(n * 4);
      const K = list[0].c && new Uint8Array(n * 4).fill(255);
      const U = list[0].U && new Float32Array(n * 2);
      const I = n < 65536 ? new Uint16Array(l) : new Uint32Array(l);
      const cuts = []; // (which stretch of it belongs to anything that can be broken)
      let at = 0;
      let v0 = 0;
      for (const q of list) {
        P.set(q.P, v0 * 3);
        N.set(q.N, v0 * 4);
        if (U && q.U) U.set(q.U, v0 * 2);
        if (K) for (let i = v0; i < v0 + q.n; i++) (K[i * 4] = q.c[0]), (K[i * 4 + 1] = q.c[1]), (K[i * 4 + 2] = q.c[2]);
        for (let i = 0; i < q.I.length; i++) I[at + i] = q.I[i] + v0;
        if (q.tag) cuts.push([q.tag, at, q.I.length]);
        at += q.I.length;
        v0 += q.n;
      }
      list.length = 0;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
      if (K) g.setAttribute('color', new THREE.BufferAttribute(K, 4, true));
      if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      g.setIndex(new THREE.BufferAttribute(I, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      for (const k in g.attributes) {
        this.bytes += g.attributes[k].array.byteLength;
        g.attributes[k].onUpload(function () {
          this.array = null;
        });
      }
      if (g.index) {
        this.bytes += g.index.array.byteLength;
        g.index.onUpload(function () {
          this.array = null;
        });
      }
      const m = new THREE.Mesh(g, mat);
      m.castShadow = !mat.transparent && mat !== M.neon;
      m.receiveShadow = mat !== M.neon;
      m.matrixAutoUpdate = false;
      m.userData.fixed = true;
      if (cuts.length) {
        m.userData.gone = [];
        for (const [tag, from, n] of cuts) {
          const last = tag.parts.at(-1);
          if (last?.m === m && last.from + last.n === from) last.n += n;
          else tag.parts.push({ m, from, n });
        }
      }
      return m;
    };
    // the big shapes in squares twice the size: they're always there, so fewer, larger pieces
    const coarse = new Map();
    for (const c of this.cells.values()) {
      const k = `${Math.floor(c.x / CELL / 2)},${Math.floor(c.z / CELL / 2)}`;
      if (!coarse.has(k)) coarse.set(k, new Map());
      const into = coarse.get(k);
      for (const [mat, geos] of c.big) into.has(mat) ? into.get(mat).push(...geos) : into.set(mat, geos);
    }
    for (const maps of coarse.values()) for (const [mat, geos] of maps) root.add(fuse(geos, mat));
    for (const c of this.cells.values()) {
      const near = new THREE.Group();
      for (const [mat, geos] of c.small) near.add(fuse(geos, mat));
      const kits = [];
      for (const [name, ms] of c.kits) {
        const K = kitOf(name);
        const im = new THREE.InstancedMesh(K.geo, K.mat, ms.length);
        ms.forEach((m, i) => im.setMatrixAt(i, m));
        if (CARVED.test(name)) ms.forEach((m, i) => im.setColorAt(i, m.hue || WHITE));
        if (/^(bay|balcony|chhatri|cupola|planter)/.test(name)) {
          if (!K.geo.boundingBox) K.geo.computeBoundingBox();
          for (const m of ms) this.solid(m.elements[12], m.elements[14], K.geo.boundingBox, m.clone().invert());
        }
        im.name = name;
        // (where the roof furniture stands, for anything looking for a clear roof)
        if (/^(pavilion|chhatri|cupola)/.test(name)) for (const m of ms) (this.tops ||= []).push({ x: m.elements[12], y: m.elements[13], z: m.elements[14], r: 3.4 * Math.hypot(m.elements[0], m.elements[2]) });
        im.castShadow = K.shadow;
        im.receiveShadow = true;
        im.computeBoundingSphere();
        im.matrixAutoUpdate = false;
        kits.push({ im, far: K.far, K });
        root.add(im);
      }
      root.add(near);
      list.push({ x: c.x, z: c.z, near, kits });
    }
    this.cells.clear();
    this.list = list;
  }
  // take something out of the city's big meshes, or put it back: they're drawn in stretches round the gaps
  hide(tag, on) {
    for (const q of tag.parts) {
      const { m } = q;
      const gone = m.userData.gone;
      if (on) gone.push(q);
      else gone.splice(gone.indexOf(q), 1);
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      m.geometry.clearGroups();
      m.material = gone.length ? [mat] : mat;
      if (!gone.length) continue;
      gone.sort((a, b) => a.from - b.from);
      let at = 0;
      for (const g of gone) {
        if (g.from > at) m.geometry.addGroup(at, g.from - at, 0);
        at = Math.max(at, g.from + g.n);
      }
      const all = (m.geometry.index || m.geometry.attributes.position).count;
      if (at < all) m.geometry.addGroup(at, all - at, 0);
    }
  }
  // what's worth drawing from here
  update(x, z, reach = 1) {
    for (const c of this.list) {
      const d = Math.max(0, Math.hypot(c.x - x, c.z - z) - CELL * 0.6);
      const slack = c.near.visible ? 14 : 0;
      c.near.visible = d < (120 + slack) * reach;
      for (const k of c.kits) {
        k.im.visible = d < (k.far - 60 + slack) * reach;
        if (k.K.plain) k.im.geometry = d > (k.im.geometry === k.K.geo ? 62 : 55) * reach ? k.K.plain : k.K.geo;
      }
    }
  }
}
const WHITE = new THREE.Color(1, 1, 1);

// ---------- painted signs: all on a few sheets ----------
const SHEET = 2048;
const RH = 64;
const sheets = [];
let cur = null;
// text drawn once on a shared sheet; returns { mat, uv, aspect } for sign()
const texts = new Map();
// the city's signs are all painted: anything written after this goes on a small sheet of its own
let shut = false;
export function shutSheets() {
  shut = true;
  for (const s of sheets) (s.shut = true), (s.c = null), once(s.tex);
}
export function text(str, { fg = '#fff', bg = null, weight = 800, glow = true, sub = '' } = {}) {
  const id = [str, fg, bg, weight, glow, sub].join('|');
  if (texts.has(id)) return texts.get(id);
  const probe = (text.c ||= document.createElement('canvas').getContext('2d'));
  const font = `${weight} 42px "Bricolage Grotesque", "Inter Tight", system-ui, sans-serif`;
  probe.font = font;
  const w = Math.min(SHEET, Math.ceil(probe.measureText(str).width) + 40);
  let sh = sheets.find((s) => !s.shut && s.glow === glow && (s.x + w <= SHEET || s.y + RH * 2 <= s.h));
  if (!sh) {
    const H = shut ? SHEET / 8 : SHEET;
    const tex = canvasTexture(SHEET, H, (c) => c.clearRect(0, 0, SHEET, H));
    const mat = glow ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.8 });
    if (glow) mat.color.setScalar(1.25);
    sh = { tex, mat: keep(mat), glow, h: H, x: 0, y: 0, c: tex.image.getContext('2d') };
    sheets.push(sh);
  }
  if (sh.x + w > SHEET) (sh.x = 0), (sh.y += RH);
  const c = sh.c;
  if (bg) {
    c.fillStyle = bg;
    c.fillRect(sh.x, sh.y, w, RH);
  }
  c.font = font;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (glow && !bg) (c.shadowColor = fg), (c.shadowBlur = 12);
  c.fillStyle = fg;
  c.fillText(str, sh.x + w / 2, sh.y + RH / 2 + 2, w - 16);
  c.shadowBlur = 0;
  const out = { mat: sh.mat, u0: (sh.x + 0.5) / SHEET, u1: (sh.x + w - 0.5) / SHEET, v0: 1 - (sh.y + RH - 0.5) / sh.h, v1: 1 - (sh.y + 0.5) / sh.h, aspect: w / RH };
  sh.x += w;
  sh.tex.needsUpdate = true;
  texts.set(id, out);
  return out;
}
// a sign h tall at a place in a frame; turned upright (reading down) if asked
export function sign(B, t, h, x, y, z, frame, { yaw = 0, up = false, max = Infinity } = {}) {
  let w = h * t.aspect;
  if (w > max) (h *= max / w), (w = max);
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, t.u0 + (t.u1 - t.u0) * uv.getX(i), t.v0 + (t.v1 - t.v0) * uv.getY(i));
  if (up) g.rotateZ(-Math.PI / 2);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y, z);
  B.put(t.mat, g, frame, w < 7);
  return w;
}
export { keep, nightGlow };
