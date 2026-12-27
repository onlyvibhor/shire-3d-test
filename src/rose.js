// The rose city (?look=pink only): how the new Jaipur is built. Terraced townhouses and towers of carved
// rose sandstone, some clad in oxidised copper: shops at street level, jharokha bays and arcaded balconies
// above, planted terraces, domed roofs, green copper pipes up the walls, sun-wheels and observatory dials on
// the skyline and arched bridges from house to house. Its walls and models are modelled in Blender
// (tools/blender/tiles.py, rosekit.py). Every building can also offer places to hang his work: `boards`.
import * as THREE from 'three';
import { art, artGeo, artKitMat, artModel, artReady } from './cityart.js';
import { nightGlow, glow, canvasTexture } from './materials.js';
import { PROJECTS } from './data.js';

const TAU = Math.PI * 2;
const FH = 3.5; // a floor
const SHOP = 5; // the shops' floor
const keep = (m) => ((m.userData.looked = true), m);

// ---------- materials ----------

// for light devices, or if the baked walls don't load: arches and lit windows, painted
function plainWall(stone, deep) {
  const t = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = stone;
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) {
      c.fillStyle = deep;
      c.fillRect(0, y * 64, w, 5);
      for (let x = 0; x < 4; x++) {
        c.fillStyle = (x * 7 + y * 5) % 3 ? '#4a2322' : '#ffc070';
        c.beginPath();
        c.arc(x * 64 + 32, y * 64 + 30, 15, Math.PI, 0);
        c.lineTo(x * 64 + 47, y * 64 + 56);
        c.lineTo(x * 64 + 17, y * 64 + 56);
        c.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = keep(nightGlow(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })));
  m.userData.tile = { w: 10, h: 14, bay: 2.5, floor: FH };
  return m;
}

let M = null;
export function roseMats() {
  if (M) return M;
  const std = (color, extra = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.86, ...extra }));
  M = {
    rose: plainWall('#cf7f6d', '#a9574a'),
    verdi: plainWall('#5d8f79', '#3f6b5a'),
    shops: plainWall('#cf7f6d', '#a9574a'),
    stone: std('#cf7f6d'),
    pale: std('#e2a08c'),
    deep: std('#a9574a'),
    patina: std('#4f9a80', { metalness: 0.3, roughness: 0.6 }),
    copper: std('#a8623c', { metalness: 0.8, roughness: 0.42 }),
    iron: std('#3d3a3a', { metalness: 0.5, roughness: 0.6 }),
    panel: std('#26334f', { metalness: 0.4, roughness: 0.3 }),
    water: std('#5fb8c4', { metalness: 0.2, roughness: 0.12 }),
    lawn: std('#6aa548'),
    asphalt: std('#6b6468'),
    paving: std('#d99a84'),
    kerbLight: std('#f3e6d6'),
    kerbDark: std('#4a3f42'),
    line: std('#f6efe4'),
    lantern: keep(new THREE.MeshBasicMaterial({ color: '#ffd08a', toneMapped: false })),
    awnings: ['#d9c3a0', '#c9503f', '#3f8f78', '#e0a040'].map((c) => {
      const t = canvasTexture(128, 32, (g, w, h) => {
        g.fillStyle = '#f6ead6';
        g.fillRect(0, 0, w, h);
        g.fillStyle = c;
        for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 16, h);
      });
      t.wrapS = THREE.RepeatWrapping;
      return std('#ffffff', { map: t, side: THREE.DoubleSide });
    }),
  };
  M.roses = [M.rose, M.rose, M.rose];
  if (artReady()) {
    const sun = (r, g, b) => new THREE.Color(r, g, b); // (sun-bleached: a little over white lifts the bake)
    const stone = (color) => art('stone', { color });
    Object.assign(M, {
      roses: [art('rose', { color: sun(1.3, 1.34, 1.3) }), art('rose', { color: sun(1.34, 1.5, 1.32) }), art('rose', { color: sun(1.22, 1.18, 1.22) })],
      verdi: art('verdi', { color: sun(1.25, 1.25, 1.22) }),
      shops: art('bazaar', { color: sun(1.28, 1.32, 1.28) }),
      stone: stone('#eda592'),
      pale: stone('#ffc9b4'),
      deep: stone('#c67865'),
      patina: art('patina', { roughness: 0.62, metalness: 0.3 }),
      copper: art('patina', { color: '#ff9a68', roughness: 0.45, metalness: 0.7 }),
      asphalt: art('road', { color: '#8d868a', envMapIntensity: 0.7 }),
      paving: stone('#eab59f'),
      frieze: art('frieze', { color: '#eab8a6' }),
    });
  }
  return M;
}

// ---------- small pieces ----------

const mtx = new THREE.Matrix4();
function box(B, mat, w, h, d, x, y, z, frame, yaw = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y + h / 2, z);
  B.put(mat, g, frame);
}
// one of the kit's models, at a place in a building's own frame
function part(B, name, x, y, z, yaw, k, frame, ky = k) {
  if (!artGeo(name)) return false;
  mtx.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(k, ky, k));
  B.model(name, frame.clone().multiply(mtx));
  return true;
}
// a carved parapet: the frieze on both faces, a coping on top
function parapet(B, m, len, x, y, z, yaw, frame, h = 1) {
  if (!m.frieze) return box(B, m.pale, len, h, 0.3, x, y, z, frame, yaw);
  for (const s of [1, -1]) {
    const g = new THREE.PlaneGeometry(len, h);
    const uv = g.attributes.uv;
    const n = Math.max(1, Math.round(len / 0.6)) / 10;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    if (s < 0) g.rotateY(Math.PI);
    g.translate(0, h / 2, s * 0.14);
    if (yaw) g.rotateY(yaw);
    g.translate(x, y, z);
    B.put(m.frieze, g, frame);
  }
  box(B, m.pale, len + 0.1, 0.12, 0.4, x, y + h, z, frame, yaw);
  // (its two ends, so it never looks hollow)
  for (const e of [-1, 1]) box(B, m.stone, 0.24, h, 0.3, x + Math.cos(yaw) * (len / 2 - 0.1) * e, y, z - Math.sin(yaw) * (len / 2 - 0.1) * e, frame, yaw);
}
// a pipe through these points with round elbows, flanges on its long runs
export function pipe(B, m, mat, pts, r, frame) {
  const P = pts.map((p) => new THREE.Vector3(...p));
  const path = new THREE.CurvePath();
  let from = P[0];
  const e = r * 2.6;
  for (let i = 1; i < P.length; i++) {
    const last = i === P.length - 1;
    const dir = P[i].clone().sub(P[i - 1]).normalize();
    const to = last ? P[i] : P[i].clone().addScaledVector(dir, -e);
    path.add(new THREE.LineCurve3(from, to));
    const L = from.distanceTo(to);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    for (let k = 0, n = Math.max(1, Math.round(L / 5)); k <= n; k++) {
      const f = new THREE.CylinderGeometry(r * 1.32, r * 1.32, r * 0.55, 8);
      f.applyQuaternion(q);
      const at = from.clone().lerp(to, k / n);
      f.translate(at.x, at.y, at.z);
      B.put(mat, f, frame);
    }
    if (!last) {
      const nd = P[i + 1].clone().sub(P[i]).normalize();
      const next = P[i].clone().addScaledVector(nd, e);
      path.add(new THREE.QuadraticBezierCurve3(to, P[i], next));
      from = next;
    }
  }
  // (sampled by hand: two points to a straight run, five to an elbow)
  const c = [];
  for (const s of path.curves) for (const v of s.isLineCurve3 ? [s.v1, s.v2] : s.getPoints(5).slice(1, -1)) c.push(v);
  const g = tubeThrough(c, r);
  B.put(mat, g, frame);
}
function tubeThrough(c, r, n = 8) {
  const pos = [];
  const idx = [];
  const T = c.map((_, i) => (c[Math.min(i + 1, c.length - 1)].clone().sub(c[Math.max(i - 1, 0)])).normalize());
  let N = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  c.forEach((p, i) => {
    const b = new THREE.Vector3().crossVectors(T[i], N).normalize();
    N = new THREE.Vector3().crossVectors(b, T[i]).normalize();
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * r;
      pos.push(p.x + N.x * u + b.x * v, p.y + N.y * u + b.y * v, p.z + N.z * u + b.z * v);
    }
  });
  for (let i = 0; i < c.length - 1; i++) for (let k = 0; k < n; k++) {
    const a = i * n + k;
    const b = i * n + ((k + 1) % n);
    idx.push(a, a + n, b, b, a + n, b + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// an iron lattice mast
function lattice(B, m, w, h, x, y, z, frame) {
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(B, m.iron, 0.24, h, 0.24, x + (sx * w) / 2, y, z + (sz * w) / 2, frame);
  const n = Math.max(2, Math.round(h / w));
  const s = h / n;
  const L = Math.hypot(w, s);
  for (let i = 0; i < n; i++) {
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2;
      const g = new THREE.BoxGeometry(0.12, L, 0.12);
      g.rotateZ(((i + f) % 2 ? 1 : -1) * Math.atan2(w, s));
      g.translate(0, y + (i + 0.5) * s, w / 2);
      g.rotateY(a);
      g.translate(x, 0, z);
      B.put(m.iron, g, frame);
      const bar = new THREE.BoxGeometry(w, 0.14, 0.14);
      bar.translate(0, y + (i + 1) * s, w / 2);
      bar.rotateY(a);
      bar.translate(x, 0, z);
      B.put(m.iron, bar, frame);
    }
  }
}

// ---------- shop signs: his projects, over every shop ----------

const SIGN_COLORS = [['#7d1f2c', '#ffe2a0'], ['#23584a', '#fff0cf'], ['#f3e2c4', '#7d1f2c'], ['#26334f', '#ffd27a']];
const SHOPS = Object.values(PROJECTS).map((p) => p.title).filter((t) => t.length < 27);
const COLS = 3;
const ROWS = Math.ceil(SHOPS.length / COLS);
let signSheet = null;
function signMaterial() {
  if (signSheet) return signSheet;
  const W = 640;
  const H = 96;
  const tex = canvasTexture(W * COLS, H * ROWS, (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    SHOPS.forEach((name, n) => {
      const [bg, fg] = SIGN_COLORS[n % SIGN_COLORS.length];
      const x = (n % COLS) * W;
      const y = Math.floor(n / COLS) * H;
      c.fillStyle = bg;
      c.fillRect(x, y, W, H);
      c.strokeStyle = fg;
      c.lineWidth = 4;
      c.strokeRect(x + 8, y + 8, W - 16, H - 16);
      c.fillStyle = fg;
      let s = 58;
      do c.font = `800 ${s}px system-ui, sans-serif`;
      while (c.measureText(name.toUpperCase()).width > W - 60 && (s -= 3) > 20);
      c.fillText(name.toUpperCase(), x + W / 2, y + H / 2 + 3);
    });
  });
  return (signSheet = keep(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.8 })));
}
// a sign's plane, its corner of the sheet
function signPlane(i, w, h) {
  const n = i % SHOPS.length;
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ((n % COLS) + 0.004 + uv.getX(k) * 0.992) / COLS, 1 - (Math.floor(n / COLS) + 0.02 + (1 - uv.getY(k)) * 0.96) / ROWS);
  return g;
}
let signAt = 0;

// ---------- the wheels: they turn, so they're kept apart ----------

export const WHEELS = [];
function wheel(kind, x, y, z, yaw, k, frame, tilt = 0) {
  const p = new THREE.Vector3(x, y, z).applyMatrix4(frame);
  const q = new THREE.Quaternion().setFromRotationMatrix(frame).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')));
  WHEELS.push({ kind, p, q, k, speed: (kind === 'sunwheel' ? 0.05 : 0.09) * (WHEELS.length % 2 ? 1 : -1) });
}
export function buildWheels(scene) {
  const sets = [];
  for (const kind of ['sunwheel', 'dial']) {
    const list = WHEELS.filter((w) => w.kind === kind);
    if (!list.length || !artGeo(kind)) continue;
    const im = new THREE.InstancedMesh(artGeo(kind), artKitMat(kind), list.length);
    im.name = 'sky-wheels';
    im.castShadow = true;
    im.frustumCulled = false;
    im.userData.noSolid = true;
    scene.add(im);
    sets.push([im, list]);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 0, 1);
  const s = new THREE.Vector3();
  let last = -1;
  const update = (t) => {
    if (t - last < 0.03 && last >= 0) return;
    last = t;
    for (const [im, list] of sets) {
      list.forEach((w, i) => im.setMatrixAt(i, m.compose(w.p, q.setFromAxisAngle(axis, t * w.speed).premultiply(w.q), s.setScalar(w.k))));
      im.instanceMatrix.needsUpdate = true;
    }
  };
  update(0);
  return update;
}

// ---------- a building ----------

// In its own frame: x along the street, +z towards it, y up from the ground; w by d on the ground, about H
// tall. `near` counts how much carving to give it (2 on the street, 0 deep in the skyline). Returns the
// places on it a hoarding can go.
export function roseBlock(B, frame, w, d, H, rand, { near = 2, skirt = 1.6, landmark = false, back = false, board = true, verdi = null, skin = null, signs = true, late = false, kit = null } = {}) {
  // (kit: the open city's own stonework and plumbing: { wall(B, frame, o), pipe(B, frame, pts, r, back) })
  const m = skin ? { ...roseMats(), ...skin } : roseMats();
  const boards = [];
  const metal = verdi ?? rand() < 0.2;
  const rose = m.roses[Math.floor(rand() * 3)];
  const wall = metal ? m.verdi : rose;
  const floors = Math.max(1, Math.round((H - SHOP) / FH));
  box(B, m.deep, w + 0.5, skirt + 0.25, d + 0.5, 0, -skirt, 0, frame);
  box(B, m.shops, w, SHOP, d, 0, 0.2, 0, frame);
  box(B, m.pale, w + 1.7, 0.16, d + 1.7, 0, SHOP + 0.2, 0, frame);
  let y = SHOP + 0.36;
  const sides = back ? [0, 2] : [0];
  if (near) {
    // awnings, and a name over the shops
    const n = Math.max(1, Math.floor(w / 5));
    for (const side of sides) {
      const s = side ? -1 : 1;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (w / n);
        const sg = signPlane(signAt, Math.min(4.7, w / n - 0.4), 0.72);
        if (side) sg.rotateY(Math.PI);
        sg.translate(x, 4.35, s * (d / 2 + 0.16));
        if (signs) B.put(signMaterial(), sg, frame);
        signAt += 7;
        if (rand() < 0.72) {
          const g = new THREE.PlaneGeometry(w / n - 0.5, 1.9);
          const uv = g.attributes.uv;
          for (let q = 0; q < uv.count; q++) uv.setX(q, uv.getX(q) * 2);
          g.rotateX(-1.12);
          if (side) g.rotateY(Math.PI);
          g.translate(x, 3.5, s * (d / 2 + 0.95));
          B.put(m.awnings[Math.floor(rand() * m.awnings.length)], g, frame);
        }
      }
    }
  }
  // the house: tiers, each set back behind a planted terrace
  const nt = floors < 4 ? 1 : floors < 9 ? 2 : floors < 16 ? 3 : 4;
  const share = { 1: [1], 2: [0.62, 0.38], 3: [0.46, 0.32, 0.22], 4: [0.36, 0.28, 0.21, 0.15] }[nt];
  let cw = w;
  let cd = d;
  let cz = 0;
  let done = 0;
  const tiers = [];
  const stuff = []; // what stands on the roof: { x, z, w, d, h, r }
  let rim = null;
  const turrets = []; // which front corners have one, tier by tier
  for (let t = 0; t < nt; t++) {
    turrets.push([]);
    const nf = t === nt - 1 ? Math.max(1, floors - done) : Math.max(1, Math.round(floors * share[t]));
    done += nf;
    const h = nf * FH;
    box(B, t && metal && t % 2 ? rose : wall, cw, h, cd, 0, y, cz, frame);
    box(B, m.pale, cw + 1.2, 0.18, cd + 1.2, 0, y + h - 0.1, cz, frame);
    // (the top ones' domes come up past the roof: they wait to hear if a bridge comes in there)
    const bays = [];
    const bay = (high, k, u, a) => (late && t === nt - 1 && high ? bays.push([k, u, a]) : part(B, ...a, frame));
    const detail = near >= 2 ? y < 46 : near === 1 ? y < 30 || t === nt - 1 : false;
    // a corner turret or two, proud of the wall, under little domes
    if (near >= 1 || t === nt - 1) {
      const th = h + (t === nt - 1 ? 1.6 : 1.1);
      for (const sx of [-1, 1]) {
        if (rand() < (t === 0 ? 0.42 : 0.5)) continue;
        turrets[t].push(sx);
        box(B, wall, 2.5, th, 2.5, sx * (cw / 2 - 0.8), y, cz + cd / 2 - 0.8, frame);
        box(B, m.pale, 3.1, 0.16, 3.1, sx * (cw / 2 - 0.8), y + th, cz + cd / 2 - 0.8, frame);
        part(B, 'cupola', sx * (cw / 2 - 0.8), y + th + 0.16, cz + cd / 2 - 0.8, 0, 1.2, frame);
        if (t === nt - 1) stuff.push({ x: sx * (cw / 2 - 0.8), z: cz + cd / 2 - 0.8, w: 2.5, d: 2.5, h: 4.4 });
      }
    }
    // a hoarding across the front, where there's wall enough for one
    let hung = 0;
    if (board && !boards.length && cw >= 9 && h >= 10.4 && y < 30 && near >= 2 && rand() < 0.7) {
      const bw = Math.min(cw - 2.6, 9.6);
      const bh = (bw * 9) / 16;
      const by = y + Math.min(h - bh / 2 - 0.9, bh / 2 + FH + 0.4);
      boards.push({ x: 0, y: by, z: cz + cd / 2 + 0.75, yaw: 0, w: bw, h: bh, kind: 'wall' });
      hung = by - bh / 2 - 1;
    }
    if (detail && !hung) {
      // bays and balconies on the street face (and the back, where a street runs behind too)
      for (const side of sides) {
        const s = side ? -1 : 1;
        const yaw = side ? Math.PI : 0;
        const z = cz + s * (cd / 2);
        const cols = Math.max(1, Math.floor((cw - 3) / 3.1));
        const mid = cols % 2 && nf >= 2 && rand() < 0.6 && cw > 8;
        for (let f = 0; f + 1 < nf + 0.01; f += 2) {
          for (let c = 0; c < cols; c++) {
            const x = (c - (cols - 1) / 2) * 3.1;
            if (mid && Math.abs(x) < 0.1) {
              bay(f + 2 >= nf, side ? 1 : 0, 0, ['balcony', 0, y + f * FH + 0.4, z, yaw, 0.94]);
              continue;
            }
            if (mid && Math.abs(x) < 3.4 && cols > 3) continue;
            if (rand() < 0.3) continue;
            bay(f + 2 >= nf, side ? 1 : 0, x, f + 2 <= nf ? ['bay2', x, y + f * FH + 0.75, z, yaw, 0.92] : ['bay1', x, y + f * FH + 0.55, z, yaw, 0.86]);
          }
        }
      }
      // bays round the sides
      if (near >= 2) for (const s of [-1, 1]) if (rand() < 0.6) {
        bay(nf <= 2, s > 0 ? 2 : 3, 0, ['bay2', (s * cw) / 2, y + 0.75, cz, (s * Math.PI) / 2, 0.92]);
      }
    }
    y += h;
    // the terrace: a parapet and planting
    const nw = t < nt - 1 ? cw * (0.74 + rand() * 0.12) : cw;
    const nd = t < nt - 1 ? cd * (0.74 + rand() * 0.1) : cd;
    const plants = [];
    if (near || t >= nt - 2) {
      for (let x = -cw / 2 + 1.3; x < cw / 2 - 1; x += 2.05) {
        if (rand() < 0.42) continue;
        plants.push([rand() < 0.34 ? 'bougain' : 'planter', x, 0.95 + rand() * 0.35]);
      }
    }
    tiers.push({ x: 0, z: cz, w: cw, d: cd, y });
    // (round the roof it can wait, until it's known where the bridges come in: gaps along +z, -z, +x, -x)
    const [W, D, Z, Y] = [cw, cd, cz, y + 0.08];
    const edge = (gaps = [[], [], [], []], bare = null) => {
      for (const [k, u, a] of bays) if (k !== bare && !gaps[k].some(([p, q]) => u > p - 1.25 && u < q + 1.25)) part(B, ...a, frame);
      if (kit) kit.wall(B, frame, { W, D, Z, Y, gaps, towers: turrets[t] });
      else gaps.forEach((list, k) => {
        const along = k < 2;
        const L = along ? W + 0.2 : D;
        const s = k % 2 ? -1 : 1;
        let at = -L / 2;
        for (const [a, b] of [...[...list].sort((p, q) => p[0] - q[0]), [L / 2, L / 2]]) {
          const len = a - at;
          const u = (at + a) / 2;
          if (len > 0.15) along ? parapet(B, m, len, u, Y, Z + s * (D / 2 + 0.05), 0, frame) : parapet(B, m, len, s * (W / 2 + 0.05), Y, Z + u, Math.PI / 2, frame);
          at = b;
        }
      });
      for (const [name, x, k] of plants) if (!gaps[0].some(([a, b]) => x > a - 0.8 && x < b + 0.8)) part(B, name, x, Y + (kit ? 1.08 : 0.9), Z + D / 2 + 0.05, 0, k, frame);
    };
    if (late && t === nt - 1) rim = edge;
    else edge();
    if (t < nt - 1) {
      // (towers step back from the street, so the terraces look out over it)
      cz -= (cd - nd) / 2 - 0.5;
      cw = nw;
      cd = nd;
    }
  }
  // ---------- the roof
  const roof = landmark ? 0.1 : rand();
  if (board && near >= 2 && !landmark && !boards.length && y < 32 && cw > 6 && rand() < 0.62) {
    // a hoarding on an iron frame, looking down the street
    const bw = Math.min(10.4, cw + 2.4);
    const bh = (bw * 9) / 16;
    const bz = cz + cd / 2 - 1.1;
    for (const s of [-1, 0, 1]) {
      box(B, m.iron, 0.2, bh + 2, 0.2, s * bw * 0.36, y, bz - 0.35, frame);
      const g = new THREE.BoxGeometry(0.14, Math.hypot(bh, 2.6), 0.14);
      g.rotateX(Math.atan2(2.6, bh));
      g.translate(s * bw * 0.36, y + bh / 2 + 0.4, bz - 1.75);
      B.put(m.iron, g, frame);
    }
    boards.push({ x: 0, y: y + 1.9 + bh / 2, z: bz, yaw: 0, w: bw, h: bh, kind: 'roof' });
    part(B, 'cupola', -cw / 2 + 1.4, y, cz - cd / 2 + 1.4, 0, 1.1, frame);
    stuff.push({ x: 0, z: bz - 1.2, w: bw, d: 3, h: bh + 2, frame: 1 }, { x: -cw / 2 + 1.4, z: cz - cd / 2 + 1.4, r: 1.2, h: 3 });
  } else if (roof < 0.3) {
    // a sun-wheel or an observatory dial on its mast
    const k = landmark ? 2.3 : 1 + rand() * 0.55;
    const mh = 2.6 + 3 * k;
    lattice(B, m, 1.1 + k * 0.3, mh - 1, 0, y, cz, frame);
    stuff.push({ x: 0, z: cz, w: 1.3 + k * 0.3, d: 1.3 + k * 0.3, h: mh });
    box(B, kit ? kit.copper() : m.copper, 1.3, 1.1, 1.3, 0, y + mh - 1, cz, frame);
    wheel(landmark || rand() < 0.62 ? 'sunwheel' : 'dial', 0, y + mh, cz + 1, 0, k, frame, rand() < 0.4 && !landmark ? -0.5 : -0.12);
  } else if (roof < 0.62 && cw > 6.4 && cd > 5) {
    const k = Math.min(1.25, (cw - 0.6) / 7.4, (cd - 0.4) / 5.2);
    part(B, 'pavilion', 0, y, cz, 0, k, frame);
    stuff.push({ x: 0, z: cz, k, hall: true });
  } else if (roof < 0.8) {
    // solar panels in a tilted row
    for (let i = -1; i <= 1; i++) {
      const g = new THREE.BoxGeometry(cw * 0.26, 0.1, 2.2);
      g.rotateX(0.5);
      g.translate(i * cw * 0.29, y + 1.5, cz);
      B.put(m.panel, g, frame);
      box(B, m.iron, 0.14, 1.4, 0.14, i * cw * 0.29, y, cz, frame);
      stuff.push({ x: i * cw * 0.29, z: cz, w: cw * 0.26, d: 1.9, h: 1.9, tilt: 0.5 });
    }
    part(B, 'cupola', cw / 2 - 1.6, y, cz - cd / 2 + 1.5, 0, 1.1, frame);
    stuff.push({ x: cw / 2 - 1.6, z: cz - cd / 2 + 1.5, r: 1.2, h: 3 });
  } else {
    // a garden
    box(B, m.lawn, cw - 0.8, 0.25, cd - 0.8, 0, y, cz, frame);
    for (const [x, z] of [[-0.25, -0.1], [0.27, 0.12]]) part(B, 'tree', x * cw, y + 0.2, cz + z * cd, rand() * TAU, 0.6 + rand() * 0.2, frame), stuff.push({ x: x * cw, z: cz + z * cd, r: 0.35, h: 3 });
    part(B, 'cupola', 0, y + 0.2, cz - cd * 0.22, 0, 1, frame);
    stuff.push({ x: 0, z: cz - cd * 0.22, r: 1.1, h: 3 }, { x: 0, z: cz, w: cw - 0.8, d: cd - 0.8, lawn: 0.25 });
  }
  // ---------- the pipes: up from the street, along under an eave, up again and in over a terrace
  const np = near ? 1 + Math.floor(rand() * 2) + (metal ? 1 : 0) : rand() < 0.5 ? 1 : 0;
  const h1 = Math.max(1, Math.round(floors * share[0])) * FH;
  for (let i = 0; i < np; i++) {
    const r = 0.16 + rand() * 0.22;
    const mat = rand() < 0.62 ? m.patina : m.copper;
    const s = i % 2 ? -1 : 1;
    const x0 = s * (w / 2 - 0.35 - (i > 1 ? 1 : 0));
    const x1 = x0 - s * (0.6 + rand() * 2.2);
    const z = d / 2 + r + 0.12;
    const zo = d / 2 + 0.95;
    const y1 = SHOP + 1.4 + rand() * Math.max(0.5, h1 - 4);
    const top = SHOP + 0.36 + h1;
    const over = nt === 1 && i < 9;
    if (kit) {
      // out of the pavement, up the front (round a turret, if there's one on that corner), over the wall and
      // down into the terrace; or straight up the side
      const flat = tiers[0].y + 0.08;
      if (rand() < 0.6) {
        const tur = turrets[0].includes(s);
        const xe = i > 1 ? x0 - s * 1.2 : tur ? s * (w / 2 - 2.2 - r) : x0 - s * 0.9;
        const zf = d / 2 + (tur ? 0.45 : 0) + r + 0.14;
        const zi = d / 2 - 0.55 - r;
        if (over) stuff.push({ x: xe, z: d / 2 - 0.3, w: r * 2.6 + 0.2, d: 1.7, h: 1.9, top: 1.2 + r * 2 });
        kit.pipe(B, frame, [[x0, 0.02, zo], [x0, SHOP + 1, zo], [x0, SHOP + 1, zf], [x0, y1 + 1.2, zf], [xe, y1 + 1.2, zf], [xe, flat + 1.2 + r, zf], [xe, flat + 1.2 + r, zi], [xe, flat, zi]], r, mat === m.patina, { dir: [0, 0, -1], gap: zf - d / 2 });
      } else {
        const gap = r + 0.14;
        const sx = s * (w / 2 + gap);
        const zp = -d * 0.3 - (i > 1 ? 0.9 : 0);
        const xi = s * (w / 2 - 0.55 - r);
        if (over) stuff.push({ x: s * (w / 2 - 0.3), z: zp, w: 1.7, d: r * 2.6 + 0.2, h: 1.9, top: 1.2 + r * 2 });
        kit.pipe(B, frame, [[sx, 0.02, zp], [sx, flat + 1.2 + r, zp], [xi, flat + 1.2 + r, zp], [xi, flat, zp]], r, mat === m.patina, { dir: [-s, 0, 0], gap });
      }
      continue;
    }
    if (rand() < 0.6) over && stuff.push({ x: x1, z: d / 2 - 0.8, w: r * 2 + 0.3, d: 1.9, h: 1.9 }), pipe(B, m, mat, [[x0, 0.3, zo], [x0, SHOP + 1.1, zo], [x0, SHOP + 1.1 + 0.01, z], [x0, y1 + 1.2, z], [x1, y1 + 1.2, z], [x1, top + 1.7, z], [x1, top + 1.7, d / 2 - 1.6]].filter((p, k) => k !== 2), r, frame);
    else {
      // along the side wall
      const sx = s * (w / 2 + r + 0.12);
      if (over) stuff.push({ x: s * (w / 2 - 0.8), z: -d * 0.2, w: 1.9, d: r * 2 + 0.3, h: 1.9 });
      pipe(B, m, mat, [[sx, 0.3, d * 0.2], [sx, y1, d * 0.2], [sx, y1, -d * 0.2], [sx, top + 1.6, -d * 0.2], [s * (w / 2 - 1.6), top + 1.6, -d * 0.2]], r, frame);
    }
  }
  return { top: y, tiers, stuff, rim, turrets, front: boards.some((b) => b.kind === 'wall'), boards: boards.map((b) => world(b, frame)) };
}
function world(b, frame) {
  const p = new THREE.Vector3(b.x, b.y, b.z).applyMatrix4(frame);
  const f = new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw)).transformDirection(frame);
  return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(f.x, f.z), w: b.w, h: b.h, kind: b.kind };
}

// ---------- bridges between the houses ----------

// from (ax, az) to (bx, bz), its walk at height y; a segmental arch below, a carved rail each side
export function archBridge(B, ax, az, bx, bz, y, wide, rand, { copper = false, covered = false } = {}) {
  const m = roseMats();
  const L = Math.hypot(bx - ax, bz - az);
  const frame = new THREE.Matrix4().makeRotationY(-Math.atan2(bz - az, bx - ax)).setPosition((ax + bx) / 2, y, (az + bz) / 2);
  const rise = Math.min(3.4, L * 0.17);
  const sh = new THREE.Shape();
  sh.moveTo(-L / 2, 0);
  sh.lineTo(-L / 2, -rise - 0.7);
  sh.lineTo(-L / 2 + 0.5, -rise - 0.7);
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1;
    sh.lineTo(u * (L / 2 - 0.5), -0.7 - rise * u * u);
  }
  sh.lineTo(L / 2, -rise - 0.7);
  sh.lineTo(L / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: wide, bevelEnabled: false });
  g.translate(0, 0, -wide / 2);
  B.put(copper ? m.patina : m.stone, g, frame);
  box(B, copper ? m.copper : m.pale, L, 0.18, wide + 0.5, 0, -0.1, 0, frame);
  if (covered) {
    box(B, copper ? m.verdi : m.roses[1], L, FH, wide - 0.3, 0, 0.08, 0, frame);
    box(B, m.pale, L, 0.2, wide + 0.9, 0, FH + 0.08, 0, frame);
  }
  const top = covered ? FH + 0.28 : 0.08;
  for (const s of [-1, 1]) parapet(B, m, L, 0, top, s * (wide / 2 - 0.05), 0, frame, covered ? 0.8 : 1);
  for (let x = -L / 2 + 1.6; x < L / 2 - 1; x += 2.2) if (rand() < 0.5) for (const s of [-1, 1]) part(B, rand() < 0.4 ? 'bougain' : 'planter', x, top + 0.85, s * (wide / 2 - 0.05), s > 0 ? 0 : Math.PI, 0.95, frame);
}

// ---------- the great gate ----------

// a Jaipur pol across a road `half` wide each way: one cusped arch over the traffic, a smaller one each side
// for people, chhatris and a pavilion along the top, a name carved in the band
export function roseGate(B, frame, half, sign) {
  const m = roseMats();
  const W = half * 2 + 9;
  const H = 12;
  const cusp = (sh, cx, w, h, spring) => {
    const p = new THREE.Path();
    const lobes = 5;
    const G = Array.from({ length: lobes + 1 }, (_, i) => {
      const a = ((i / lobes) * Math.PI) / 2;
      return [Math.cos(a) ** 0.92 * (w / 2), spring + (h - spring) * Math.sin(a) ** 1.05];
    });
    const side = [];
    for (let i = 0; i < lobes; i++) {
      const [x0, y0] = G[i];
      const [x1, y1] = G[i + 1];
      const l = Math.hypot(x1 - x0, y1 - y0);
      for (let k = 0; k < 6; k++) {
        const b = Math.sin((k / 6) * Math.PI) * 0.15 * l;
        side.push([x0 + ((x1 - x0) * k) / 6 + ((y1 - y0) / l) * b, y0 + ((y1 - y0) * k) / 6 - ((x1 - x0) / l) * b]);
      }
    }
    const pts = [[w / 2, -0.02], ...side, [0, h], ...side.map(([x, y]) => [-x, y]).reverse(), [-w / 2, -0.02]];
    pts.forEach(([x, y], i) => (i ? p.lineTo(cx + x, y) : p.moveTo(cx + x, y)));
    sh.holes.push(p);
  };
  // (feet stay open: the outline runs down round each pier)
  const sh = new THREE.Shape([[-W / 2, -1.6], [W / 2, -1.6], [W / 2, H], [-W / 2, H]].map(([x, y]) => new THREE.Vector2(x, y)));
  cusp(sh, 0, half * 2 + 0.4, 9.4, 5.2);
  for (const s of [-1, 1]) cusp(sh, s * (half + 2.35), 2.7, 5.2, 3.1);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -1.5);
  B.put(m.stone, g, frame);
  box(B, m.pale, W + 1.4, 0.24, 4.4, 0, H, 0, frame);
  for (const s of [-1, 1]) parapet(B, m, W + 0.4, 0, H + 0.24, s * 1.7, 0, frame, 1);
  for (const s of [-1, 1]) {
    for (const x of [-1, 1]) {
      box(B, m.roses[0], 2.5, H + 1.2, 1, x * (W / 2 - 1.25), 0, s * 1.35, frame);
      if (s > 0) part(B, 'cupola', x * (W / 2 - 1.25), H + 1.2, 0, 0, 1.5, frame);
    }
    for (const x of [-1, 1]) part(B, 'bay1', x * (half + 0.55), 6.6, s * 1.5, s > 0 ? 0 : Math.PI, 0.9, frame);
    const p = new THREE.PlaneGeometry(half * 2 - 1.6, 1.5);
    if (s < 0) p.rotateY(Math.PI);
    p.translate(0, 10.75, s * 1.62);
    B.put(sign, p, frame);
  }
  part(B, 'pavilion', 0, H + 0.24, 0, 0, 0.72, frame);
  return W;
}

export { part as rosePart, box as roseBox, parapet as roseParapet };
