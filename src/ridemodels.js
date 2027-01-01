// The city's vehicles as modelled in Blender (tools/blender/vehicles.py): a roadster, a café racer and
// a town bicycle, sharing one baked atlas, and the rest of the garage (cars.py) with another. `loadRides` runs with the rest of the city's art; until it
// has finished, on light devices or if it fails, `rideModel` returns null and the makers in vehicles.js
// and jaipur.js draw their plain versions. Past a few dozen metres each one swaps to a light copy.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { nightGlow } from './materials.js';
import { CITY } from './lookmode.js';

const DIR = '/assets/city/';
const V = `?v=${__ART__}`; // (from vite.config.js: changes when the files do, so browsers may keep them for good)
let kit = null; // the roadster, the café racer and the bicycle
let garage = null; // the other cars (tools/blender/cars.py), with an atlas of their own

async function loadKit(renderer, name, must) {
  const tl = new THREE.TextureLoader();
  const tex = async (p) => {
    const t = await tl.loadAsync(`${DIR}${name}-${p}.webp${V}`);
    if (p !== 'orm') t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false; // (glTF's UVs run down)
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const [glb, color, orm, light] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}${name}.glb${V}`), tex('color'), tex('orm'), tex('light')]);
  glb.scene.updateMatrixWorld(true);
  const geo = {};
  glb.scene.traverse((o) => {
    if (!o.isMesh) return;
    // the file packs its numbers into short integers: unpack them, then undo the packing's scale
    const g = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(o.geometry.attributes)) {
      const out = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
      g.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize));
    }
    g.setIndex(o.geometry.index);
    g.applyMatrix4(o.matrixWorld);
    geo[o.name] = g;
  });
  for (const m of must) if (!geo[m]) throw new Error(`${name}.glb is missing ${m}`);
  const keep = (m) => ((m.userData.looked = true), m);
  const trim = nightGlow(keep(new THREE.MeshStandardMaterial({ map: color, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, emissiveMap: light, emissive: '#ffffff', emissiveIntensity: 1.1, envMapIntensity: 1.25 })));
  const glass = keep(new THREE.MeshPhysicalMaterial({ color: '#cfeaf2', transparent: true, opacity: 0.26, roughness: 0.04, metalness: 0.1, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }));
  return { geo, trim, glass, shade: color, paints: new Map() };
}

export async function loadRides(renderer) {
  const get = (...a) =>
    loadKit(renderer, ...a).catch((e) => {
      console.info('vehicle models not loaded, using plain ones:', e.message);
      return null;
    });
  [kit, garage] = await Promise.all([get('ride', ['car_paint', 'moto_f_trim', 'cycle_lo_trim']), get('cars', ['coupe_paint', 'hyper_paint', 'hatch_paint', 'jeep_paint', 'auto_paint', 'auto_lo_trim'])]);
  if (CITY && garage) for (const [k, y] of [['coupe', 0.72], ['hyper', 0.66], ['hatch', 0.8]]) openGlass(garage, k, y);
}

// The closed cars came with black windows laid on a painted shell. Here the panes become real tinted
// glass, with the shell cut away behind them and a dark lining, so you can see who's driving.
function openGlass(K, name, sill) {
  const trim = K.geo[`${name}_trim`];
  const paint = K.geo[`${name}_paint`];
  try {
    const read = (t) => {
      const c = document.createElement('canvas');
      c.width = c.height = 1024;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(t.image, 0, 0, 1024, 1024);
      return x.getImageData(0, 0, 1024, 1024).data;
    };
    K.px ||= [read(K.trim.map), read(K.trim.roughnessMap), K.trim.map.flipY];
    const [col, orm, flip] = K.px;
    const P = trim.attributes.position;
    const U = trim.attributes.uv;
    const V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const mid = new THREE.Vector3();
    const panes = [];
    const pi = [];
    const rest = [];
    for (let i = 0; i < trim.index.count; i += 3) {
      const id = [0, 1, 2].map((k) => trim.index.getX(i + k));
      const u = (U.getX(id[0]) + U.getX(id[1]) + U.getX(id[2])) / 3;
      const v = (U.getY(id[0]) + U.getY(id[1]) + U.getY(id[2])) / 3;
      const q = (Math.min(1023, Math.floor((flip ? 1 - v : v) * 1024)) * 1024 + Math.min(1023, Math.floor(u * 1024))) * 4;
      id.forEach((n, k) => V[k].fromBufferAttribute(P, n));
      const y = (V[0].y + V[1].y + V[2].y) / 3;
      // (their tint: near black, mirror smooth, a little metal)
      if (y > sill && col[q] + col[q + 1] + col[q + 2] < 84 && orm[q + 1] < 34 && orm[q + 2] > 50 && orm[q + 2] < 140) (pi.push(...id), panes.push(new THREE.Triangle(V[0].clone(), V[1].clone(), V[2].clone())));
      else rest.push(...id);
    }
    if (panes.length < 40) return;
    const with_ = (g, ix) => {
      const n = g.clone();
      n.setIndex(ix);
      return n;
    };
    const cells = new Map();
    const key = (p) => (Math.floor(p.x * 6) + 512) * 1048576 + (Math.floor(p.y * 6) + 512) * 1024 + Math.floor(p.z * 6) + 512;
    for (const t of panes) {
      t.box = new THREE.Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(0.031); // (quickly tells what's nowhere near)
      const seen = new Set();
      for (const p of [t.a, t.b, t.c]) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) seen.add(key(mid.set(p.x + a / 6, p.y + b / 6, p.z + c / 6)));
      for (const k of seen) (cells.get(k) || cells.set(k, []).get(k)).push(t);
    }
    const Q = paint.attributes.position;
    const near = new THREE.Vector3();
    const kept = [];
    const behind = (p) => (cells.get(key(p)) || []).some((t) => t.box.containsPoint(p) && t.closestPointToPoint(p, near).distanceTo(p) < 0.03);
    // triangles that cross a window's edge are split finely, so the paint ends cleanly along it
    const attrs = Object.entries(paint.attributes);
    const more = Object.fromEntries(attrs.map(([k]) => [k, []]));
    let count = Q.count;
    const full = (id) => id.map((n) => Object.fromEntries(attrs.map(([k, at]) => [k, Array.from({ length: at.itemSize }, (_, j) => at.getComponent(n, j))])));
    const half = (a, b) => Object.fromEntries(attrs.map(([k]) => [k, a[k].map((v, j) => (v + b[k][j]) / 2)]));
    const c = new THREE.Vector3();
    const split = (a, b, d, deep) => {
      c.set(0, 0, 0);
      for (const v of [a, b, d]) c.add(near2.fromArray(v.position));
      c.divideScalar(3);
      const inC = behind(c);
      const n = [a, b, d].filter((v) => behind(near2.fromArray(v.position))).length + (inC ? 1 : 0);
      if (n === 4) return;
      if (!n || !deep) {
        if (inC) return;
        for (const v of [a, b, d]) {
          for (const [k] of attrs) more[k].push(...v[k]);
          kept.push(count++);
        }
        return;
      }
      const ab = half(a, b);
      const bd = half(b, d);
      const da = half(d, a);
      split(a, ab, da, deep - 1);
      split(ab, b, bd, deep - 1);
      split(da, bd, d, deep - 1);
      split(ab, bd, da, deep - 1);
    };
    const near2 = new THREE.Vector3();
    for (let i = 0; i < paint.index.count; i += 3) {
      const id = [0, 1, 2].map((k) => paint.index.getX(i + k));
      id.forEach((n, k) => V[k].fromBufferAttribute(Q, n));
      mid.copy(V[0]).add(V[1]).add(V[2]).divideScalar(3);
      if (mid.y > sill - 0.2 && (behind(mid) || V.some(behind))) split(...full(id), 4);
      else kept.push(...id);
    }
    const skin = new THREE.BufferGeometry();
    for (const [k, at] of attrs) {
      const arr = new Float32Array(count * at.itemSize);
      for (let n = 0; n < at.count; n++) for (let j = 0; j < at.itemSize; j++) arr[n * at.itemSize + j] = at.getComponent(n, j);
      arr.set(more[k], at.count * at.itemSize);
      skin.setAttribute(k, new THREE.BufferAttribute(arr, at.itemSize));
    }
    skin.setIndex(kept);
    K.geo[`${name}_trim`] = with_(trim, rest);
    K.geo[`${name}_paint`] = skin;
    K.geo[`${name}_tint`] = with_(trim, pi);
    K.geo[`${name}_lining`] = K.geo[`${name}_paint`];
    K.tint ||= new THREE.MeshStandardMaterial({ color: '#16242c', transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.3, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide });
    K.lining ||= new THREE.MeshStandardMaterial({ color: '#2b2230', roughness: 0.9, side: THREE.BackSide });
    K.tint.userData.looked = K.lining.userData.looked = true;
    const F = FOUR[{ coupe: 'coupe', hyper: 'hyper', hatch: 'hatch' }[name]];
    F.hide = false;
    F.mount = CABIN[name];
    F.seats = true;
  } catch (e) {
    console.info('windows stay dark:', e.message);
  }
}
const CABIN = {
  coupe: { seatY: 0.09, seatZ: -0.32, gripY: 0.66, gripZ: 0.2, gripX: 0.15, lean: -0.12, seatX: -0.33, foot: () => [0.26, 0.56], scale: 0.72 },
  hyper: { seatY: 0.03, seatZ: -0.2, gripY: 0.56, gripZ: 0.36, gripX: 0.15, lean: -0.16, seatX: -0.31, foot: () => [0.16, 0.56], scale: 0.6 },
  hatch: { seatY: 0.4, seatZ: -0.24, gripY: 0.86, gripZ: 0.2, gripX: 0.15, lean: -0.04, seatX: -0.3, foot: () => [0.38, 0.48], scale: 0.84 },
};
let seatGeo = null;
// two seats and a wheel, for the cars whose windows have been opened
function cabin(g, M, K) {
  seatGeo ||= [new THREE.CapsuleGeometry(0.2, 0.3, 4, 10).scale(1, 1, 0.42), new THREE.BoxGeometry(0.44, 0.14, 0.46), new THREE.TorusGeometry(0.15, 0.017, 6, 20), new THREE.BoxGeometry(1.15, 0.16, 0.3)];
  K.leather ||= new THREE.MeshStandardMaterial({ color: '#8a4a3a', roughness: 0.7 });
  K.dash ||= new THREE.MeshStandardMaterial({ color: '#1d1822', roughness: 0.8 });
  const put = (geo, mat, x, y, z, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    m.userData.dynamic = true;
    g.add(m);
  };
  for (const e of [-1, 1]) {
    put(seatGeo[1], K.leather, e * -M.seatX, M.seatY - 0.12, M.seatZ + 0.02);
    put(seatGeo[0], K.leather, e * -M.seatX, M.seatY + 0.24, M.seatZ - 0.26, -0.16);
  }
  put(seatGeo[2], K.dash, M.seatX, M.gripY - 0.02, M.gripZ + 0.02, -0.4);
  put(seatGeo[3], K.dash, 0, M.gripY - 0.1, M.gripZ + 0.26);
}

// lacquer, one per colour: the atlas carries only the shading of its creases
function lacquer(K, color) {
  if (!K.paints.has(color)) {
    const m = new THREE.MeshPhysicalMaterial({ color, map: K.shade, roughness: 0.34, metalness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
    m.userData.looked = true;
    K.paints.set(color, m);
  }
  return K.paints.get(color);
}

function part(name, color, parent, x = 0, y = 0, z = 0) {
  const K = kit?.geo[`${name}_trim`] ? kit : garage;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const k of ['paint', 'trim', 'glass', 'tint', 'lining']) {
    const geo = K.geo[`${name}_${k}`];
    if (!geo) continue;
    const m = new THREE.Mesh(geo, k === 'paint' ? lacquer(K, color) : K[k]);
    m.castShadow = k === 'paint' || k === 'trim';
    m.receiveShadow = true;
    m.userData.dynamic = true;
    g.add(m);
  }
  parent.add(g);
  return g;
}

// the four-wheelers (and the rickshaw): wheel radius, track, front and back axles, where the driver
// sits; `hide`: behind dark glass, so there's no one to see
const FOUR = {
  car: { R: 0.37, x: 0.765, f: 1.24, b: -1.24, mount: { seatY: 0.6, seatZ: -0.34, gripY: 1.03, gripZ: 0.16, gripX: 0.15, lean: 0.02, seatX: -0.32, foot: () => [0.5, 0.75] } },
  coupe: { R: 0.36, x: 0.8, f: 1.3, b: -1.24, hide: true },
  hyper: { R: 0.365, x: 0.82, f: 1.42, b: -1.3, hide: true },
  hatch: { R: 0.33, x: 0.7, f: 1.06, b: -1.04, hide: true },
  jeep: { R: 0.45, x: 0.78, f: 1.22, b: -1.18, mount: { seatY: 0.9, seatZ: -0.22, gripY: 1.27, gripZ: 0.2, gripX: 0.16, lean: 0.02, seatX: -0.34, foot: () => [0.8, 0.36] } },
  auto: { R: 0.25, x: 0.52, f: 0.98, b: -0.66, three: true, bars: [0, 1.13, 0.42], mount: { seatY: 0.78, seatZ: -0.14, gripY: 1.14, gripZ: 0.4, gripX: 0.26, headZ: 0.42, steer: 0, lean: 0.06, seatX: 0, foot: () => [0.4, 0.28] } },
};
const HIDDEN = { seatY: 0.4, seatZ: -0.3, gripY: 0.8, gripZ: 0.1, gripX: 0.15, lean: 0, seatX: -0.3, foot: () => [0.3, 0.5] };

// where the steering turns, and which way its axis leans (vehicles.py)
const HEAD = { moto: new THREE.Vector3(0, 0.95, 0.47), cycle: new THREE.Vector3(0, 0.865, 0.402) };
const AXIS = { moto: new THREE.Vector3(0, 0.95 - 0.335, 0.47 - 0.8).normalize(), cycle: new THREE.Vector3(0, 0.127, -0.032).normalize() };

export function rideModel(kind, color) {
  const four = FOUR[kind];
  if (four && kind !== 'car' ? !garage : !kit) return null;
  const g = new THREE.Group();
  g.name = kind === 'moto' ? 'motorbike' : kind === 'cycle' ? 'bicycle' : 'car';
  const lod = new THREE.LOD();
  const near = new THREE.Group();
  const far = new THREE.Group();
  const body = part(kind, color, near);
  part(`${kind}_lo`, color, far);
  lod.addLevel(near, 0);
  lod.addLevel(far, four ? 48 : kind === 'moto' ? 34 : 28, 0.08);
  g.add(lod);
  const spinners = [];
  const R = four ? four.R : { moto: 0.335, cycle: 0.34 }[kind];
  const wheel = (parent, x, y, z, flip = 1) => {
    const w = part(`${kind}_wheel`, color, parent, x, y, z);
    w.scale.x = flip;
    spinners.push(w);
    return w;
  };
  const u = g.userData;
  u.color = color;
  let turn = 0;
  let crank = null;
  if (four) {
    const hubs = [];
    const spots = four.three ? [[0, four.f], [-1, four.b], [1, four.b]] : [[-1, four.f], [1, four.f], [-1, four.b], [1, four.b]];
    for (const [sx, z] of spots) {
      const hub = new THREE.Group();
      hub.position.set(sx * four.x, R, z);
      near.add(hub);
      const w = wheel(hub, 0, 0, 0, sx || 1);
      hubs.push({ hub, w, front: z > 0, sx, z });
    }
    const bars = four.bars ? part('auto_bars', color, body, ...four.bars) : null;
    u.mount = { ...(four.mount || HIDDEN) };
    u.hide = !!four.hide;
    if (four.seats) cabin(body, u.mount, garage);
    u.steer = (s) => {
      for (const h of hubs) if (h.front) h.hub.rotation.y = s;
      if (bars) bars.rotation.y = u.mount.steer = s * 0.7;
    };
    // the body on its springs (the wheels stay on the road), and how far each wheel hangs down
    u.body = body;
    u.hubs = hubs;
    u.drop = (fn) => {
      for (const h of hubs) h.hub.position.y = R + fn(h.sx * four.x, h.z);
    };
    u.axles = { f: four.f, b: four.b, x: four.x, R };
    // the back wheels can spin up (or lock) on their own
    u.spinRear = (d) => {
      for (const h of hubs) if (!h.front) h.w.rotation.x += d / R;
    };
  } else {
    const H = HEAD[kind];
    const front = part(`${kind}_f`, color, near, H.x, H.y, H.z);
    const fz = kind === 'moto' ? 0.8 : 0.56;
    wheel(front, 0, R - H.y, fz - H.z);
    wheel(near, 0, R, kind === 'moto' ? -0.64 : -0.53, kind === 'moto' ? 1.2 : 1);
    u.steer = (s) => {
      const a = THREE.MathUtils.clamp(s, -0.6, 0.6);
      front.quaternion.setFromAxisAngle(AXIS[kind], a);
      u.mount.steer = a;
    };
    if (kind === 'moto') {
      u.mount = { seatY: 0.84, seatZ: -0.24, gripY: 1.0, gripZ: 0.47, gripX: 0.3, headZ: 0.47, steer: 0, lean: 0.42, foot: () => [0.43, -0.03] };
    } else {
      u.bicycle = true;
      crank = part('cycle_crank', color, near, 0, 0.29, -0.05);
      const pedals = [-1, 1].map((sx) => part('cycle_pedal', color, crank, sx * 0.155, sx * 0.17, 0));
      u.pedals = pedals;
      u.mount = {
        seatY: 0.9,
        seatZ: -0.3,
        gripY: 0.99,
        gripZ: 0.3,
        gripX: 0.3,
        headZ: 0.4,
        steer: 0,
        lean: 0.3,
        foot: (side, c) => [0.29 + side * 0.17 * Math.cos(c) + 0.045, -0.05 + side * 0.17 * Math.sin(c)],
      };
    }
  }
  u.spin = (d) => {
    turn += d / R;
    for (const w of spinners) w.rotation.x = four ? w.rotation.x + d / R : turn;
    if (crank) {
      crank.rotation.x = turn / 2.4;
      for (const p of u.pedals) p.rotation.x = -turn / 2.4; // pedals stay level
    }
  };
  u.crank = () => (crank ? turn / 2.4 : 0);
  return g;
}
