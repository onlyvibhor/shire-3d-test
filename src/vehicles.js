// The Pink City island's own car and motorcycle (?look=pink): drawn for the island's look, original
// designs. Each one carries what the rider pose needs (userData.mount: where the hips, hands and
// feet go) and spins its wheels with the distance travelled (userData.spin).
import * as THREE from 'three';
import { rideModel } from './ridemodels.js';

const keep = (m) => ((m.userData.looked = true), m);
const std = (color, extra = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra }));
const phys = (color, extra = {}) => keep(new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, ...extra }));
const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

function wheel(r, w, tyre, hub, spokes = 6) {
  const g = new THREE.Group();
  const t = add(g, new THREE.TorusGeometry(r - w * 0.35, w * 0.42, 10, 28), tyre);
  t.rotation.y = Math.PI / 2;
  const disc = add(g, new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 0.6, 20), hub);
  disc.rotation.z = Math.PI / 2;
  for (let i = 0; i < spokes; i++) {
    const s = add(g, new THREE.BoxGeometry(w * 0.3, r * 1.1, r * 0.12), hub);
    s.rotation.x = (i / spokes) * Math.PI;
  }
  return g;
}

// A two-seat open roadster: a rounded rose-pink body with a cream belt line, gold trim, a glass
// windscreen, round lamps and a little chhatri-shaped bonnet ornament.
export function makeCar(color = '#e88a9a', model = 'car') {
  const made = rideModel(model, color);
  if (made) return made;
  const g = new THREE.Group();
  g.name = 'car';
  const paint = phys(color, { metalness: 0.35 });
  const cream = std('#fbf3e4', { roughness: 0.5 });
  const gold = keep(new THREE.MeshPhysicalMaterial({ color: '#f2c24e', metalness: 1, roughness: 0.22, emissive: '#6a3d00', emissiveIntensity: 0.35 }));
  const dark = std('#2b2230', { roughness: 0.7 });
  const seat = std('#7a3b2a', { roughness: 0.8 });
  // tinted windscreens: mostly solid, with just a hint of the driver behind
  const glass = keep(new THREE.MeshPhysicalMaterial({ color: '#9fc9e0', transparent: true, opacity: 0.82, roughness: 0.05, metalness: 0.3, clearcoat: 1 }));
  const lamp = keep(new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd98a', emissiveIntensity: 0.9 }));
  const tail = keep(new THREE.MeshStandardMaterial({ color: '#ff4a5a', emissive: '#ff2040', emissiveIntensity: 0.6 }));
  // body: a long capsule, squashed, with the cockpit cut in as a dark well
  const body = add(g, new THREE.CapsuleGeometry(0.78, 2.5, 8, 20), paint, 0, 0.62, 0);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.08, 1, 0.5);
  const belt = add(g, new THREE.TorusGeometry(1, 0.035, 6, 48), cream, 0, 0.78, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(0.86, 1.95, 1);
  add(g, new THREE.BoxGeometry(1.25, 0.22, 1.5), dark, 0, 0.92, -0.25);
  // seats with rolled backs
  for (const x of [-0.32, 0.32]) {
    add(g, new THREE.BoxGeometry(0.48, 0.14, 0.5), seat, x, 0.82, -0.3);
    const back = add(g, new THREE.CapsuleGeometry(0.16, 0.32, 4, 10), seat, x, 1.08, -0.62);
    back.rotation.z = Math.PI / 2;
  }
  // windscreen in a gold frame, steering wheel
  const ws = add(g, new THREE.PlaneGeometry(1.2, 0.36), glass, 0, 1.16, 0.42);
  ws.rotation.x = -0.35;
  const wsf = add(g, new THREE.TorusGeometry(0.62, 0.025, 4, 24, Math.PI), gold, 0, 0.98, 0.36);
  wsf.rotation.x = -0.35;
  wsf.scale.set(1, 0.55, 1);
  const sw = add(g, new THREE.TorusGeometry(0.17, 0.025, 6, 20), dark, -0.32, 1.02, 0.18);
  sw.rotation.x = -1.0;
  // bonnet: a gold ornament and two round lamps; tail lamps
  add(g, new THREE.ConeGeometry(0.06, 0.18, 8), gold, 0, 0.98, 1.55);
  for (const x of [-0.5, 0.5]) {
    const l = add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.1, 16), lamp, x, 0.74, 1.66);
    l.rotation.x = Math.PI / 2;
    add(g, new THREE.TorusGeometry(0.13, 0.02, 4, 16), gold, x, 0.74, 1.71);
    add(g, new THREE.BoxGeometry(0.22, 0.08, 0.05), tail, x, 0.74, -1.7);
  }
  // bumpers
  add(g, new THREE.BoxGeometry(1.5, 0.08, 0.08), gold, 0, 0.45, 1.86);
  add(g, new THREE.BoxGeometry(1.5, 0.08, 0.08), gold, 0, 0.45, -1.86);
  // wheels under round arches
  const wheels = [];
  for (const [x, z] of [[-0.78, 1.05], [0.78, 1.05], [-0.78, -1.05], [0.78, -1.05]]) {
    const w = wheel(0.36, 0.24, dark, cream);
    w.position.set(x, 0.36, z);
    g.add(w);
    wheels.push(w);
  }
  const front = wheels.slice(0, 2);
  // (without the models, the other cars are this one in other proportions)
  const shape = { hyper: [1.06, 0.78, 1.12], jeep: [1.05, 1.3, 0.95], hatch: [0.95, 1.12, 0.82], auto: [0.72, 1.2, 0.7] }[model];
  if (shape) for (const o of g.children) (o.scale.multiply(new THREE.Vector3(...shape)), o.position.multiply(new THREE.Vector3(...shape)));
  let spin = 0;
  g.userData.spin = (d) => {
    spin += d / 0.36;
    for (const w of wheels) w.rotation.x = spin;
  };
  g.userData.steer = (s) => {
    for (const w of front) w.rotation.y = s;
  };
  g.userData.crank = () => 0;
  g.userData.mount = {
    seatY: 0.62,
    seatZ: -0.32,
    gripY: 1.02,
    gripZ: 0.16,
    lean: 0.05,
    seatX: -0.32,
    foot: () => [0.5, 0.75],
  };
  return g;
}

// A café-racer motorcycle: teal tank with a gold stripe, cream seat, round headlamp, swept exhaust.
export function makeMotorbike(color = '#2aa39a') {
  const made = rideModel('moto', color);
  if (made) return made;
  const g = new THREE.Group();
  g.name = 'motorbike';
  const paint = phys(color, { metalness: 0.4 });
  const cream = std('#fbf3e4', { roughness: 0.5 });
  const gold = keep(new THREE.MeshPhysicalMaterial({ color: '#f2c24e', metalness: 1, roughness: 0.22, emissive: '#6a3d00', emissiveIntensity: 0.35 }));
  const chrome = keep(new THREE.MeshPhysicalMaterial({ color: '#eef2f6', metalness: 1, roughness: 0.12 }));
  const dark = std('#2b2230', { roughness: 0.7 });
  const lamp = keep(new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd98a', emissiveIntensity: 0.9 }));
  // frame and engine
  add(g, new THREE.BoxGeometry(0.34, 0.36, 0.62), dark, 0, 0.5, 0.05);
  for (const x of [-0.12, 0.12]) {
    const fin = add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14), chrome, x * 2.1, 0.52, 0.12);
    fin.rotation.z = Math.PI / 2;
  }
  // tank, seat and tail
  const tank = add(g, new THREE.SphereGeometry(0.3, 18, 12), paint, 0, 0.86, 0.22);
  tank.scale.set(0.85, 0.62, 1.35);
  add(g, new THREE.BoxGeometry(0.05, 0.03, 0.7), gold, 0, 1.03, 0.22);
  add(g, new THREE.BoxGeometry(0.3, 0.1, 0.55), cream, 0, 0.86, -0.32);
  const cowl = add(g, new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), paint, 0, 0.88, -0.62);
  cowl.scale.set(1, 0.7, 1.2);
  // front fork, bars and lamp
  const fork = add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.75, 8), chrome, 0, 0.66, 0.66);
  fork.rotation.x = 0.35;
  const bars = add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), chrome, 0, 1.0, 0.6);
  bars.rotation.z = Math.PI / 2;
  const hl = add(g, new THREE.CylinderGeometry(0.11, 0.09, 0.1, 16), lamp, 0, 0.9, 0.8);
  hl.rotation.x = Math.PI / 2;
  add(g, new THREE.TorusGeometry(0.11, 0.018, 4, 16), gold, 0, 0.9, 0.85);
  // exhaust
  const ex = add(g, new THREE.CylinderGeometry(0.045, 0.06, 0.8, 10), chrome, 0.2, 0.38, -0.35);
  ex.rotation.x = Math.PI / 2 - 0.15;
  // wheels
  const front = wheel(0.33, 0.13, dark, chrome, 8);
  front.position.set(0, 0.33, 0.78);
  const back = wheel(0.33, 0.16, dark, chrome, 8);
  back.position.set(0, 0.33, -0.62);
  g.add(front, back);
  let spin = 0;
  g.userData.spin = (d) => {
    spin += d / 0.33;
    front.rotation.x = back.rotation.x = spin;
  };
  g.userData.steer = (s) => (front.rotation.y = s);
  g.userData.crank = () => 0;
  g.userData.mount = {
    seatY: 0.84,
    seatZ: -0.3,
    gripY: 1.0,
    gripZ: 0.52,
    lean: 0.42,
    foot: (side) => [0.42, -0.05],
  };
  return g;
}
