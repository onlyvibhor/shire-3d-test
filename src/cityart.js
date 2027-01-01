// The city's Blender-made art (?look=pink only): facades modelled in 3D and baked to tileable maps
// (colour with occlusion, normals, roughness/metalness, and the light their own windows and neon throw
// on them), and the hero models (chhatri, jharokha, tower crown) with their shared atlas.
// Sources: tools/blender. Everything asks here at build time; before `loadCityArt` has finished, or if
// it fails or this is a light device, `art()` returns null and the builders fall back to plain materials.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { nightGlow } from './materials.js';

const DIR = '/assets/city/';
const V = `?v=${__ART__}`; // (from vite.config.js: changes when the files do, so browsers may keep them for good)
// size in metres of one tile; bay and floor: what a facade must be cut to so no window is sliced
const TILES = {
  // the rose city's walls (src/rose.js)
  rose: { w: 10, h: 14, bay: 2.5, floor: 3.5, light: 1.35, glow: '#ffbe85' },
  verdi: { w: 10, h: 14, bay: 2.5, floor: 3.5, light: 1.35, glow: '#ffbe85' },
  bazaar: { w: 10, h: 5, bay: 2.5, floor: 5, light: 1.3 },
  patina: { w: 2, h: 2, only: ['color', 'normal'] },
  glass: { w: 10, h: 9, bay: 2, floor: 3, light: 0.9 },
  haveli: { w: 10, h: 5, bay: 2.5, floor: 5, light: 0.9 },
  frieze: { w: 6, h: 1, light: 0.9, own: true }, // laid with its own UVs
  stone: { w: 4, h: 4, only: ['color', 'normal'] },
  road: { w: 9, h: 9, only: ['color', 'normal', 'orm'] },
  // for the rooms (src/rooms/finish.js)
  dado: { w: 6, h: 1.5, only: ['color', 'normal', 'orm'], own: true },
  panel: { w: 4, h: 4, light: 0.5 },
  buti: { w: 1.6, h: 1.6, light: 0.3 },
};
// the open city's four worlds (tools/blender/worlds.py, src/open/worlds.js), loaded for it alone
const WORLDS = {
  amer: { w: 10, h: 14, bay: 2.5, floor: 3.5, light: 1.35, glow: '#ffd09a' },
  nahar: { w: 10, h: 14, bay: 2.5, floor: 3.5, light: 1.35, glow: '#ffbe85' },
  cyber: { w: 10, h: 14, bay: 2.5, floor: 3.5, light: 1.5 },
  solar: { w: 10, h: 14, bay: 2.5, floor: 3.5, light: 1.2, glow: '#ffe0a8' },
  cytower: { w: 10, h: 9, bay: 2, floor: 3, light: 1.4 },
  blue: { w: 10, h: 14, bay: 2.5, floor: 3.5, light: 1.2, glow: '#ffd09a' },
  blutower: { w: 10, h: 9, bay: 2, floor: 3, light: 1.2, glow: '#ffd09a', own: true },
  soltower: { w: 10, h: 9, bay: 2, floor: 3, light: 1.1, glow: '#ffe0a8' },
  rampart: { w: 4, h: 4, only: ['color', 'normal'] },
  sheesh: { w: 2, h: 2, light: 0.9, own: true },
  fresco: { w: 5, h: 4.2, only: ['color', 'normal'], own: true },
  slats: { w: 4, h: 4, only: ['color', 'normal', 'light'], light: 0.9, own: true },
};
const KITS = {
  kit: ['chhatri', 'jharokha', 'crown'],
  'rose-kit': ['bay1', 'bay2', 'balcony', 'pavilion', 'cupola', 'sunwheel', 'dial', 'lamp', 'tree', 'planter', 'bougain', 'pot'],
};
let sets = null;
let kit = null; // model name -> { geo, mat }

export async function loadCityArt(renderer, worlds = false) {
  if (worlds) Object.assign(TILES, WORLDS);
  const tl = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = async (file, srgb, repeat = true) => {
    const t = await tl.loadAsync(DIR + file + V);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    return t;
  };
  try {
    const out = {};
    const jobs = Object.entries(TILES).map(async ([n, d]) => {
      const want = d.only || ['color', 'normal', 'orm', 'light'];
      const all = Promise.all(want.map((p) => (p === 'light' && !d.light ? null : tex(`${n}-${p}.webp`, p === 'color' || p === 'light'))));
      // (one of the open city's own walls may be missing: its houses fall back to rose stone)
      const got = n in WORLDS ? await all.catch(() => null) : await all;
      if (!got) return;
      out[n] = Object.fromEntries(want.map((p, i) => [p, got[i]]));
    });
    const models = {};
    const kits = Object.entries(KITS).map(async ([file, names]) => {
      const [glb, color, orm, light] = await Promise.all([new GLTFLoader().loadAsync(`${DIR}${file}.glb${V}`), ...['color', 'orm', 'light'].map((p) => tex(`${file}-${p}.webp`, p !== 'orm', false))]);
      for (const t of [color, orm, light]) t.flipY = false; // (glTF's UVs run down)
      const mat = nightGlow(new THREE.MeshStandardMaterial({ map: color, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, emissiveMap: light, emissive: '#ffffff', emissiveIntensity: 1.6, envMapIntensity: 1.2 }));
      mat.userData.looked = true;
      glb.scene.traverse((o) => {
        if (o.isMesh && names.includes(o.name)) models[o.name] = { geo: o.geometry, mat };
      });
      if (names.some((m) => !models[m])) throw new Error(`${file}.glb is missing a model`);
    });
    await Promise.all([...jobs, ...kits]);
    kit = models;
    sets = out;
  } catch (e) {
    sets = kit = null;
    console.info('city art not loaded, using plain materials:', e.message);
  }
}

// What the glass and gold reflect: two panoramas of the city itself, path-traced in Blender from the
// middle of the new town, one by day and one lit by its neon. Returns { day, night } or null.
export async function loadCityEnv(renderer) {
  try {
    const pm = new THREE.PMREMGenerator(renderer);
    const one = async (f) => {
      const t = await new HDRLoader().loadAsync(DIR + f + V);
      t.mapping = THREE.EquirectangularReflectionMapping;
      const e = pm.fromEquirectangular(t).texture;
      t.dispose();
      return e;
    };
    const [day, night] = await Promise.all([one('env-day.hdr'), one('env-night.hdr')]);
    pm.dispose();
    return { day, night };
  } catch (e) {
    console.info('city reflections not loaded:', e.message);
    return null;
  }
}

export const artReady = () => !!sets;
export const hasArt = (name) => !!sets?.[name];

// a material made of one of the tiles, or null
export function art(name, props = {}, Mat = THREE.MeshStandardMaterial) {
  if (!sets) return null;
  const s = sets[name];
  const d = TILES[name];
  const m = new Mat({ map: s.color, normalMap: s.normal, roughness: 1, metalness: 0, ...(s.orm ? { roughnessMap: s.orm, metalnessMap: s.orm, metalness: 1 } : { roughness: 0.85 }), ...props });
  if (s.light) {
    m.emissiveMap = s.light;
    m.emissive.set(d.glow || '#ffffff');
    m.emissiveIntensity = d.light;
    nightGlow(m);
  }
  m.userData.looked = true;
  if (!d.own) m.userData.tile = d;
  else m.userData.size = [d.w, d.h];
  return m;
}

// one of the models as a mesh (shared geometry and material), or null. Buckets draw these instanced.
export function artModel(name) {
  if (!kit) return null;
  const m = new THREE.Mesh(kit[name].geo, kit[name].mat);
  m.castShadow = m.receiveShadow = true;
  m.userData.art = name;
  return m;
}
export const artGeo = (name) => kit?.[name]?.geo;
export const artKitMat = (name = 'chhatri') => kit?.[name]?.mat;

// UVs in metres for a tiled material. `g` is the unindexed copy of `geo`, still in its own space.
let turn = 0;
export function tileUV(g, geo, t) {
  const uv = g.attributes.uv;
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const q = geo.parameters;
  const snap = (len, unit) => (unit ? Math.max(1, Math.round(len / unit)) * unit : len);
  // (each wall starts at another bay and floor, so neighbours differ)
  turn++;
  const u0 = t.bay ? ((turn * 3) % Math.round(t.w / t.bay)) * (t.bay / t.w) : 0;
  const v0 = t.bay ? ((turn * 5) % Math.round(t.h / t.floor)) * (t.floor / t.h) : 0;
  const cyl = geo.type === 'CylinderGeometry';
  if (uv && t.bay && (geo.type === 'BoxGeometry' || cyl)) {
    if (cyl && q.radialSegments <= 16) {
      g.computeVertexNormals(); // flat facets
    }
    const arc = cyl ? q.thetaLength ?? Math.PI * 2 : 0;
    const R = cyl ? Math.max(q.radiusTop, q.radiusBottom) : 0;
    const facet = cyl && q.radialSegments <= 16 ? 2 * R * Math.sin(arc / q.radialSegments / 2) : 0;
    const around = facet ? q.radialSegments * snap(facet, t.bay) : snap(R * arc, t.bay);
    const V = snap(q.height, t.floor) / t.h;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(n.getX(i));
      const ny = Math.abs(n.getY(i));
      if (ny > 0.7) uv.setXY(i, 0.004, 0.004); // roofs: a plain patch
      else {
        const U = cyl ? around : snap(nx > 0.5 ? q.depth : q.width, t.bay);
        uv.setXY(i, uv.getX(i) * (U / t.w) + u0, uv.getY(i) * V + v0);
      }
    }
    return;
  }
  if (!uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2));
  const w = g.attributes.uv;
  // anything else: laid flat along each triangle's own facing
  for (let i = 0; i < p.count; i += 3) {
    const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2));
    const ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2));
    const nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) {
      if (ny > nx && ny > nz) w.setXY(k, p.getX(k) / t.w, p.getZ(k) / t.h);
      else w.setXY(k, (nx > nz ? p.getZ(k) : p.getX(k)) / t.w, p.getY(k) / t.h);
    }
  }
}
