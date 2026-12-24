// The city's vehicles as modelled in Blender (tools/blender/vehicles.py): a roadster, a café racer and
// a town bicycle, sharing one baked atlas. `loadRides` runs with the rest of the city's art; until it
// has finished, on light devices or if it fails, `rideModel` returns null and the makers in vehicles.js
// and jaipur.js draw their plain versions. Past a few dozen metres each one swaps to a light copy.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { nightGlow } from './materials.js';

const DIR = '/assets/city/ride';
let kit = null;

export async function loadRides(renderer) {
  try {
    const tl = new THREE.TextureLoader();
    const tex = async (p) => {
      const t = await tl.loadAsync(`${DIR}-${p}.webp`);
      if (p !== 'orm') t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false; // (glTF's UVs run down)
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return t;
    };
    const [glb, color, orm, light] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}.glb`), tex('color'), tex('orm'), tex('light')]);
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
    if (!geo.car_paint || !geo.moto_f_trim || !geo.cycle_lo_trim) throw new Error('ride.glb is missing a part');
    const keep = (m) => ((m.userData.looked = true), m);
    const trim = nightGlow(keep(new THREE.MeshStandardMaterial({ map: color, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, emissiveMap: light, emissive: '#ffffff', emissiveIntensity: 1.1, envMapIntensity: 1.25 })));
    const glass = keep(new THREE.MeshPhysicalMaterial({ color: '#cfeaf2', transparent: true, opacity: 0.26, roughness: 0.04, metalness: 0.1, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }));
    kit = { geo, trim, glass, shade: color, paints: new Map() };
  } catch (e) {
    kit = null;
    console.info('vehicle models not loaded, using plain ones:', e.message);
  }
}

// lacquer, one per colour: the atlas carries only the shading of its creases
function lacquer(color) {
  if (!kit.paints.has(color)) {
    const m = new THREE.MeshPhysicalMaterial({ color, map: kit.shade, roughness: 0.34, metalness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
    m.userData.looked = true;
    kit.paints.set(color, m);
  }
  return kit.paints.get(color);
}

function part(name, color, parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const k of ['paint', 'trim', 'glass']) {
    const geo = kit.geo[`${name}_${k}`];
    if (!geo) continue;
    const m = new THREE.Mesh(geo, k === 'paint' ? lacquer(color) : kit[k]);
    m.castShadow = k !== 'glass';
    m.receiveShadow = true;
    m.userData.dynamic = true;
    g.add(m);
  }
  parent.add(g);
  return g;
}

// where the steering turns, and which way its axis leans (vehicles.py)
const HEAD = { moto: new THREE.Vector3(0, 0.95, 0.47), cycle: new THREE.Vector3(0, 0.865, 0.402) };
const AXIS = { moto: new THREE.Vector3(0, 0.95 - 0.335, 0.47 - 0.8).normalize(), cycle: new THREE.Vector3(0, 0.127, -0.032).normalize() };

export function rideModel(kind, color) {
  if (!kit) return null;
  const g = new THREE.Group();
  g.name = kind === 'moto' ? 'motorbike' : kind === 'cycle' ? 'bicycle' : 'car';
  const lod = new THREE.LOD();
  const near = new THREE.Group();
  const far = new THREE.Group();
  part(kind, color, near);
  part(`${kind}_lo`, color, far);
  lod.addLevel(near, 0);
  lod.addLevel(far, kind === 'car' ? 48 : kind === 'moto' ? 34 : 28, 0.08);
  g.add(lod);
  const spinners = [];
  const R = { car: 0.37, moto: 0.335, cycle: 0.34 }[kind];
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
  if (kind === 'car') {
    const hubs = [];
    for (const z of [1.24, -1.24])
      for (const sx of [-1, 1]) {
        const hub = new THREE.Group();
        hub.position.set(sx * 0.765, R, z);
        near.add(hub);
        wheel(hub, 0, 0, 0, sx);
        if (z > 0) hubs.push(hub);
      }
    u.steer = (s) => {
      for (const h of hubs) h.rotation.y = s;
    };
    u.mount = { seatY: 0.6, seatZ: -0.34, gripY: 1.03, gripZ: 0.16, gripX: 0.15, lean: 0.02, seatX: -0.32, foot: () => [0.5, 0.75] };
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
    for (const w of spinners) w.rotation.x = turn;
    if (crank) {
      crank.rotation.x = turn / 2.4;
      for (const p of u.pedals) p.rotation.x = -turn / 2.4; // pedals stay level
    }
  };
  u.crank = () => (crank ? turn / 2.4 : 0);
  return g;
}
