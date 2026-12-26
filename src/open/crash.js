// What happens when something heavy hits something solid. Metal crumples: a crash swallows nearly all of
// the speed that goes into it and gives next to nothing back; what's left goes into sliding and turning.
// Everything on wheels that isn't being driven is a `body`: { x, z, y, D, size, mass }, and skids to a stop
// on its tyres.
import * as THREE from 'three';
import { floorAt, collide } from './phys.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const v = { x: 0, z: 0 };
const UP = 0.42;

// something with a speed and a turn of its own (the same few things a driven car's numbers have)
export function rolling(heading = 0, mass = 1) {
  const L = {
    heading, vx: 0, vz: 0, r: 0, Iz: mass < 0.5 ? 0.7 : 1.7,
    vel(o) {
      o.x = L.vx;
      o.z = L.vz;
      return o;
    },
    setVel(x, z) {
      L.vx = x;
      L.vz = z;
    },
  };
  return L;
}
export const massOf = (s) => (s.id === 'cycle' ? 0.12 : s.id === 'moto' ? 0.25 : s.id === 'dune' ? 1.25 : 1);

// against something that won't move. (ox, oz): where it touches, from the middle; (nx, nz): the way out.
// Takes the speed at that spot out, turns the car by its lever, and scrapes along. Returns how hard it was.
export function strike(D, ox, oz, nx, nz, { bounce = 0.03, scrape = 0.2 } = {}) {
  D.vel(v);
  const I = D.Iz * 1.7;
  const px = v.x + D.r * oz;
  const pz = v.z - D.r * ox;
  const vn = px * nx + pz * nz;
  if (vn >= 0) return 0;
  const lever = oz * nx - ox * nz;
  const j = (-vn * (1 + bounce)) / (1 + (lever * lever) / I);
  const tx = -nz;
  const tz = nx;
  const lt = oz * tx - ox * tz;
  const f = clamp(-(px * tx + pz * tz) / (1 + (lt * lt) / I), -j * scrape, j * scrape);
  D.setVel(v.x + nx * j + tx * f, v.z + nz * j + tz * f);
  D.r = clamp(D.r + clamp((lever * j + lt * f) / I, -1.2, 1.2), -2.8, 2.8);
  return j;
}

// a body nobody's driving, sliding: its tyres hold it sideways, drag lengthwise, and wind its turn down
export function skid(b, dt, onHit) {
  const D = b.D;
  const n = Math.max(1, Math.ceil((Math.hypot(D.vx, D.vz) * dt) / 0.5));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const sp = Math.hypot(D.vx, D.vz);
    if (sp > 1e-3) {
      const across = Math.abs(D.vx * Math.cos(D.heading) - D.vz * Math.sin(D.heading)) / sp;
      const k = Math.max(0, sp - (5.2 + 3.6 * across) * h) / sp;
      D.vx *= k;
      D.vz *= k;
    }
    D.r -= Math.sign(D.r) * Math.min(Math.abs(D.r), 4.6 * h);
    D.heading += D.r * h;
    b.x += D.vx * h;
    b.z += D.vz * h;
    for (const e of [1, -1]) {
      const ox = Math.sin(D.heading) * b.size.len * e;
      const oz = Math.cos(D.heading) * b.size.len * e;
      let o = collide(b.x + ox, b.z + oz, b.size.r, b.y + 0.05, 1.3, UP);
      if (o.hit && o.wall.item && onHit?.(o.wall, D)) o = collide(b.x + ox, b.z + oz, b.size.r, b.y + 0.05, 1.3, UP);
      if (!o.hit) continue;
      const cx = o.x - b.x - ox;
      const cz = o.z - b.z - oz;
      const l = Math.hypot(cx, cz);
      if (l < 1e-5) continue;
      b.x += cx;
      b.z += cz;
      strike(D, ox - (cx / l) * b.size.r, oz - (cz / l) * b.size.r, cx / l, cz / l);
    }
  }
  const g = floorAt(b.x, b.z, b.y, UP);
  if (g < b.y - 0.35) (b.vy = (b.vy || 0) - 21 * dt), (b.y = Math.max(g, b.y + b.vy * dt));
  else (b.vy = 0), (b.y += (g - b.y) * Math.min(1, dt * 14));
}
export const still = (D) => Math.hypot(D.vx, D.vz) < 0.12 && Math.abs(D.r) < 0.05;

// ---------- bodywork ----------
// push the panels in round a spot (across, up, ahead: in the car's own terms). The model is shared by every
// car like it, so the one that's hit gets panels of its own first; mend() gives it the good ones back.
const inv = new THREE.Matrix4();
const m4 = new THREE.Matrix4();
const p3 = new THREE.Vector3();
const DEEP = 0.34;
export function dent(obj, x, z, v) {
  const body = obj.userData.body;
  if (!body || v < 4) return false;
  const deep = clamp((v - 3) * 0.024, 0.04, 0.3);
  const R = 0.55 + Math.min(0.5, v * 0.02);
  const l = Math.hypot(x, z) || 1;
  obj.updateMatrixWorld(true);
  inv.copy(obj.matrixWorld).invert();
  body.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.position?.array || m.geometry.attributes.position.count > 60000) return;
    let P = m.geometry.attributes.position;
    m4.multiplyMatrices(inv, m.matrixWorld);
    if (!m.userData.whole) {
      m.userData.whole = m.geometry;
      const g = new THREE.BufferGeometry();
      for (const k in m.geometry.attributes) g.setAttribute(k, m.geometry.attributes[k]);
      if (m.geometry.index) g.setIndex(m.geometry.index);
      // (plain numbers, whatever they were packed as, so a nudge isn't rounded away)
      const a = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) (a[i * 3] = P.getX(i)), (a[i * 3 + 1] = P.getY(i)), (a[i * 3 + 2] = P.getZ(i));
      g.setAttribute('position', (P = new THREE.BufferAttribute(a, 3)));
      g.boundingSphere = m.geometry.boundingSphere?.clone() || null;
      g.boundingBox = m.geometry.boundingBox?.clone() || null;
      m.geometry = g;
    }
    const W = m.userData.whole.attributes.position;
    const back = m4.clone().invert();
    for (let i = 0; i < P.count; i++) {
      p3.fromBufferAttribute(P, i).applyMatrix4(m4);
      const d = Math.hypot(p3.x - x, (p3.y - 0.55) * 0.8, p3.z - z);
      if (d > R) continue;
      const f = (1 - d / R) ** 1.4 * deep * (0.7 + 0.3 * Math.sin(p3.x * 13 + p3.y * 17 + p3.z * 11));
      p3.x -= (x / l) * f;
      p3.z -= (z / l) * f;
      p3.y -= f * 0.25;
      p3.applyMatrix4(back);
      // (only so far in, however often)
      const ex = p3.x - W.getX(i);
      const ey = p3.y - W.getY(i);
      const ez = p3.z - W.getZ(i);
      const e = Math.hypot(ex, ey, ez);
      const k = e > DEEP ? DEEP / e : 1;
      P.setXYZ(i, W.getX(i) + ex * k, W.getY(i) + ey * k, W.getZ(i) + ez * k);
    }
    P.needsUpdate = true;
  });
  return true;
}
export function mend(obj) {
  obj.traverse((m) => {
    if (!m.userData.whole) return;
    m.geometry.dispose();
    m.geometry = m.userData.whole;
    m.userData.whole = null;
  });
}
