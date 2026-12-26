// Modelling for the productions: shapes gathered by finish and merged, so a whole machine is three draws.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const MATS = {
  matt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.6 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.8, envMapIntensity: 1.2 }),
  gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
for (const m of Object.values(MATS)) m.userData.looked = true;
const col = new THREE.Color();
const e = new THREE.Euler();
const q = new THREE.Quaternion();
const M4 = new THREE.Matrix4();

export class Model {
  constructor() {
    this.list = { matt: [], metal: [], gloss: [], glow: [] };
    this.mat = 'matt';
  }
  use(mat) {
    this.mat = mat;
    return this;
  }
  // a geometry at a place; r: [x, y, z] turns, s: a scale or three. `shade` darkens towards the bottom
  put(geo, color, x = 0, y = 0, z = 0, r = [0, 0, 0], s = 1, shade = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    const k = Array.isArray(s) ? s : [s, s, s];
    g.applyMatrix4(M4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(...r)), new THREE.Vector3(...k)));
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    col.set(color);
    if (this.mat === 'glow') col.multiplyScalar(1.6);
    g.computeBoundingBox();
    const b = g.boundingBox;
    for (let i = 0; i < n; i++) {
      const d = shade ? 1 - shade * (1 - (g.attributes.position.getY(i) - b.min.y) / Math.max(0.001, b.max.y - b.min.y)) : 1;
      c.set([col.r * d, col.g * d, col.b * d], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.list[this.mat].push(g);
    return this;
  }
  box(w, h, d, x, y, z, color, r, round = 0.03) {
    const R = Math.min(round, w / 2.2, h / 2.2, d / 2.2);
    return this.put(R > 0.008 ? new RoundedBoxGeometry(w, h, d, 2, R) : new THREE.BoxGeometry(w, h, d), color, x, y, z, r);
  }
  cyl(r0, r1, h, x, y, z, color, r, seg = 18) {
    return this.put(new THREE.CylinderGeometry(r1, r0, h, seg), color, x, y, z, r);
  }
  ball(r, x, y, z, color, s = 1, rot, seg = 20) {
    return this.put(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), color, x, y, z, rot, s);
  }
  // turned on a lathe: [[radius, height], …]
  turn(pts, x, y, z, color, r, seg = 24) {
    return this.put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg), color, x, y, z, r);
  }
  ring(R, t, x, y, z, color, r, arc = Math.PI * 2, seg = 36) {
    return this.put(new THREE.TorusGeometry(R, t, 8, seg, arc), color, x, y, z, r);
  }
  // a tube through points, thick at one end if asked
  tube(pts, r0, color, r1 = r0, seg = 22) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(c, seg, 1, 10);
    const p = g.attributes.position;
    const at = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      c.getPointAt(i / seg, at);
      const k = r0 + (r1 - r0) * (i / seg);
      for (let j = 0; j <= 10; j++) {
        const n = i * 11 + j;
        v.fromBufferAttribute(p, n).sub(at).multiplyScalar(k).add(at);
        p.setXYZ(n, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    this.put(g, color);
    return this.ball(r0, ...pts[0], color, 1, undefined, 12).ball(r1, ...pts.at(-1), color, 1, undefined, 12);
  }
  // a flat outline with some thickness: [[x, y], …]
  cut(pts, depth, x, y, z, color, r, s = 1, bevel = 0) {
    const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
    return this.put(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }), color, x, y, z, r, s);
  }
  done(shadow = true) {
    const g = new THREE.Group();
    for (const [k, list] of Object.entries(this.list)) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeometries(list), MATS[k]);
      m.castShadow = shadow && k !== 'glow';
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }
}
export { MATS };
// a scalloped Jaipur arch, as an outline: w wide, h high, standing on 0
export function scallop(w, h, n = 5) {
  const pts = [[-w / 2, 0], [-w / 2, h * 0.55]];
  const cy = h * 0.55;
  const ry = h * 0.42;
  for (let k = 0; k < n; k++) for (let i = 1; i <= 7; i++) {
    const a = ((k + i / 7) / n) * Math.PI;
    const b = 1 + Math.sin((i / 7) * Math.PI) * 0.09;
    pts.push([(-Math.cos(a) * w * b) / 2, cy + Math.sin(a) * ry * b + (Math.abs(a - Math.PI / 2) < 0.05 ? h * 0.05 : 0)]);
  }
  pts.push([w / 2, 0]);
  return pts;
}
export const canvas = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const pics = new Map();
export function picture(src) {
  if (!pics.has(src)) pics.set(src, new Promise((ok) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  }));
  return pics.get(src);
}
export function cover(c, img, x, y, w, h) {
  if (!img) return;
  const k = Math.max(w / img.width, h / img.height);
  const sw = w / k;
  const sh = h / k;
  c.drawImage(img, (img.width - sw) / 2, (img.height - sh) * 0.35, sw, sh, x, y, w, h);
}
