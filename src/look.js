// The Pink City look: a warmer, softer, clay-like restyle of the island, applied once after it's built.
// It only touches colours, materials, lighting and box edges: no shape moves, so walking, riding and
// collisions are exactly as they were. Switch with ?look=pink or ?look=classic (remembered).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const LOOK = (() => {
  const q = new URLSearchParams(location.search).get('look');
  try {
    if (q) localStorage.setItem('look', q);
    return q || localStorage.getItem('look') || 'classic';
  } catch {
    return q || 'classic';
  }
})();
export const PINK = LOOK === 'pink';

const S = THREE.SRGBColorSpace;
const BLUSH = new THREE.Color('#f0c6b4'); // rose sandstone, for what was white
const STONE = new THREE.Color('#c98f7a'); // warm stone, for what was grey
// the roads, by name: Jaipur's pink sandstone paving
const ROADS = { 'roads-spoke': '#e8b9a3', 'roads-plaza': '#ebc0aa', 'roads-ring': '#dea993', 'roads-lane': '#e9c6ae', 'road-edges': '#c4826b' };
const hsl = { h: 0, s: 0, l: 0 };
const tmp = new THREE.Color();

// one colour, in place
export function remapColor(c) {
  c.getHSL(hsl, S);
  const { h, s, l } = hsl;
  if (s < 0.2 && l > 0.7) return c.lerp(BLUSH, 0.78 * Math.min(1, (l - 0.7) / 0.12)); // whites: rose sandstone
  if (s < 0.2 && l > 0.3) return c.lerp(STONE, 0.45); // greys: warm stone
  if (s < 0.2) return c; // darks keep their contrast
  if (h > 0.17 && h < 0.46) {
    // greens: a touch warmer, softer and lighter
    return c.setHSL(h + (0.25 - h) * 0.25, Math.min(1, s * 1.04), l + (1 - l) * 0.07, S);
  }
  if (h > 0.5 && h < 0.68 && s > 0.2) return c.setHSL(h + (0.5 - h) * 0.4, s * 0.9, l, S); // blues lean turquoise
  return c.setHSL(h, s * 0.92, l + (1 - l) * 0.04, S);
}

// the sky and fog through the day: pastel blue above, peach at the horizon; nights a little plum
export function restyleSky(keys) {
  if (!PINK) return;
  const T = (hex) => new THREE.Color(hex);
  for (const k of keys) {
    const day = k.night < 0.5;
    const mix = (key, to, f) => {
      k[key] = '#' + tmp.set(k[key]).lerp(T(to), f).getHexString();
    };
    if (day) {
      mix('top', '#5d9ee0', 0.3);
      mix('mid', '#f2cdbf', 0.25);
      mix('hor', '#ffe6d6', 0.4);
      mix('fog', '#f6e4da', 0.3);
      mix('sun', '#ffdcb8', 0.3);
    } else {
      mix('top', '#2a1f4a', 0.25);
      mix('mid', '#3a2a5a', 0.25);
      mix('fog', '#2c2448', 0.25);
    }
  }
}
export const HEMI_SKY = PINK ? '#ffe4d8' : '#cfe9ff';

// the whole island, once, after it's built
export function applyLook({ root, renderer, sun, hemi, colliders, terrain, LITE, paths, walkY }) {
  if (!PINK) return null;
  const t0 = performance.now();
  // light: softer shadow edges, and a warm bounce from the ground
  sun.shadow.radius = LITE ? 2 : 4;
  hemi.groundColor.set('#b48a6e');
  const mats = new Set();
  const geos = new Set();
  const inst = new Set();
  const boxes = [];
  root.traverse((o) => {
    if (!o.isMesh && !o.isPoints) return;
    for (const m of [].concat(o.material)) mats.add(m);
    // instance colours on painted geometry are only brightness multipliers: leave those
    if (o.isInstancedMesh && o.instanceColor && ![].concat(o.material).some((m) => m.vertexColors)) inst.add(o);
    if (ROADS[o.name] && !o.material.userData.looked) {
      o.material.color.set(ROADS[o.name]);
      o.material.userData.looked = true;
    }
    if ([].concat(o.material).some((m) => m.vertexColors) && o.geometry.attributes.color) geos.add(o.geometry);
    if (o.geometry?.type === 'BoxGeometry' && !Array.isArray(o.material) && !o.material.map && !o.isInstancedMesh) boxes.push(o);
  });
  // materials: recoloured, and matte like painted clay (glass keeps its shine)
  let nm = 0;
  for (const m of mats) {
    if (m.userData.looked || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial)) continue;
    m.userData.looked = true;
    if (m.map || m.vertexColors) continue; // pictures and painted geometry are handled elsewhere
    if (m.isMeshStandardMaterial && m.roughness < 0.15 && m.metalness > 0.2) continue; // glass and chrome keep their shine
    nm++;
    remapColor(m.color);
    if (!m.isMeshStandardMaterial) continue;
    const glass = m.isMeshPhysicalMaterial && m.roughness < 0.1 && m.color.b > m.color.r;
    const gold = m.metalness > 0.9 && m.color.r > m.color.b * 1.6;
    if (glass) {
      m.metalness = Math.min(m.metalness, 0.2);
    } else if (!gold) {
      m.metalness = Math.min(m.metalness, 0.12);
      m.roughness = Math.max(m.roughness, 0.55);
      if (m.isMeshPhysicalMaterial) m.clearcoat *= 0.3;
    }
    m.needsUpdate = true;
  }
  // painted geometry (the ground, flowers, trees) and instanced colours
  const lin = (a) => {
    for (let i = 0; i < a.count; i++) {
      tmp.setRGB(a.getX(i), a.getY(i), a.getZ(i)); // stored linear
      remapColor(tmp);
      a.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    a.needsUpdate = true;
  };
  for (const g of geos) lin(g.attributes.color);
  for (const o of inst) lin(o.instanceColor);
  // soft contact shading on the ground round everything that stands on it
  if (terrain) shadeGround(terrain, colliders);
  // rounded edges on boxes, same size and place
  const cache = new Map();
  let nb = 0;
  const bb = new THREE.Box3();
  const size = new THREE.Vector3();
  const mid = new THREE.Vector3();
  for (const o of boxes) {
    const g = o.geometry;
    const p = g.parameters;
    if (!g.boundingBox) g.computeBoundingBox();
    bb.copy(g.boundingBox).getSize(size);
    bb.getCenter(mid);
    // only plain boxes (moved or turned by right angles): anything else is left alone
    const a = [p.width, p.height, p.depth].sort((x, y) => x - y);
    const b = [size.x, size.y, size.z].sort((x, y) => x - y);
    if (a.some((v, i) => Math.abs(v - b[i]) > 1e-3) || g.attributes.position.count !== 24) continue;
    const min = b[0];
    if (min < 0.14 || b[2] > 60) continue;
    const r = Math.min(0.1, min * 0.22);
    const key = [size.x, size.y, size.z, mid.x, mid.y, mid.z, r].map((v) => v.toFixed(3)).join();
    let rg = cache.get(key);
    if (!rg) {
      rg = new RoundedBoxGeometry(size.x, size.y, size.z, 2, r);
      rg.translate(mid.x, mid.y, mid.z);
      rg.computeBoundingBox();
      rg.computeBoundingSphere();
      cache.set(key, rg);
    }
    o.geometry = rg;
    nb++;
  }
  const flags = paths ? addBunting(root, paths, colliders, walkY) : 0;
  renderer.shadowMap.needsUpdate = true;
  return { flags, materials: nm, painted: geos.size + inst.size, boxes: nb, ms: Math.round(performance.now() - t0) };
}

// darken the ground a little under and round things: a baked stand-in for ambient occlusion
function shadeGround(terrain, colliders) {
  const g = terrain.geometry;
  const pos = g.attributes.position;
  const col = g.attributes.color;
  if (!col) return;
  const m = terrain.matrixWorld;
  const v = new THREE.Vector3();
  // a coarse bucket grid of colliders so each vertex only checks its neighbours
  const cell = 8;
  const grid = new Map();
  const put = (c, x0, x1, z0, z1) => {
    for (let gx = Math.floor((x0 - 2) / cell); gx <= Math.floor((x1 + 2) / cell); gx++)
      for (let gz = Math.floor((z0 - 2) / cell); gz <= Math.floor((z1 + 2) / cell); gz++) {
        const k = gx + ',' + gz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
      }
  };
  for (const c of colliders) {
    if (c.walkers) continue;
    if (c.box) put(c, c.box.minX, c.box.maxX, c.box.minZ, c.box.maxZ);
    else if (c.r < 12) put(c, c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r);
  }
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    const list = grid.get(Math.floor(v.x / cell) + ',' + Math.floor(v.z / cell));
    if (!list) continue;
    let dark = 0;
    for (const c of list) {
      let d;
      if (c.box) {
        const dx = Math.max(c.box.minX - v.x, 0, v.x - c.box.maxX);
        const dz = Math.max(c.box.minZ - v.z, 0, v.z - c.box.maxZ);
        d = Math.hypot(dx, dz);
      } else d = Math.hypot(v.x - c.x, v.z - c.z) - c.r;
      if (d < 1.6) dark = Math.max(dark, 1 - Math.max(0, d) / 1.6);
    }
    if (!dark) continue;
    const k = 1 - 0.28 * dark * dark;
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k * 0.98, col.getZ(i) * k * 0.96);
  }
  col.needsUpdate = true;
}

// festival bunting strung across the main roads: poles just off the road edge, a sagging string,
// triangle flags in rani pink, marigold, turquoise and cream. Poles get small colliders; nothing
// stands on the road itself.
const FLAG_COLOURS = ['#e8457a', '#ff9f1c', '#1fb5a8', '#fff4e0', '#ffcf3a', '#7b4bb7'];
function addBunting(root, paths, colliders, walkY) {
  const strings = [];
  const clear = (x, z) => !colliders.some((c) => (c.box ? x > c.box.minX - 0.6 && x < c.box.maxX + 0.6 && z > c.box.minZ - 0.6 && z < c.box.maxZ + 0.6 : Math.hypot(c.x - x, c.z - z) < c.r + 0.6));
  for (const [x0, z0, x1, z1, w, kind] of paths) {
    if (kind !== 'spoke' && kind !== 'ring') continue;
    const L = Math.hypot(x1 - x0, z1 - z0);
    const dx = (x1 - x0) / L;
    const dz = (z1 - z0) / L;
    const off = w / 2 + 0.75;
    const at = kind === 'spoke' ? [15, 25] : [L / 2];
    for (const d of at) {
      if (d < 12 || d > L - 12) continue;
      const cx = x0 + dx * d;
      const cz = z0 + dz * d;
      const a = { x: cx - dz * off, z: cz + dx * off };
      const b = { x: cx + dz * off, z: cz - dx * off };
      if (!clear(a.x, a.z) || !clear(b.x, b.z)) continue;
      strings.push([a, b]);
    }
  }
  if (!strings.length) return 0;
  const H = 4.3;
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.16, 0, 0, 0.16, 0, 0, 0, -0.36, 0], 3));
  tri.computeVertexNormals();
  const flagsPer = [];
  const polePos = [];
  const ropes = [];
  for (const [a, b] of strings) {
    const ya = walkY(a.x, a.z) + H;
    const yb = walkY(b.x, b.z) + H;
    polePos.push([a.x, ya - H, a.z], [b.x, yb - H, b.z]);
    const span = Math.hypot(b.x - a.x, b.z - a.z);
    const sag = Math.min(0.7, span * 0.06);
    const pts = [];
    const n = Math.max(6, Math.round(span / 0.42));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push(new THREE.Vector3(a.x + (b.x - a.x) * u, ya + (yb - ya) * u - sag * 4 * u * (1 - u), a.z + (b.z - a.z) * u));
    }
    ropes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.012, 4, false));
    const yaw = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2;
    for (let i = 1; i < n; i++) flagsPer.push({ p: pts[i], yaw, k: flagsPer.length });
    colliders.push({ x: a.x, z: a.z, r: 0.14 }, { x: b.x, z: b.z, r: 0.14 });
  }
  const flags = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flagsPer.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();
  for (const f of flagsPer) {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.yaw);
    flags.setMatrixAt(f.k, m4.compose(f.p, q, one));
    flags.setColorAt(f.k, col.set(FLAG_COLOURS[f.k % FLAG_COLOURS.length]));
  }
  flags.castShadow = true;
  flags.name = 'bunting-flags';
  const rope = new THREE.Mesh(mergeGeometries(ropes), new THREE.MeshStandardMaterial({ color: '#6b4a3a', roughness: 0.9 }));
  rope.name = 'bunting-rope';
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, H, 8);
  poleGeo.translate(0, H / 2, 0);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: '#8a5a44', roughness: 0.8 }), polePos.length);
  polePos.forEach((p, i) => poles.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2])));
  poles.castShadow = true;
  poles.name = 'bunting-poles';
  for (const o of [flags, rope, poles]) {
    o.userData.looked = true;
    root.add(o);
  }
  return flagsPer.length;
}
