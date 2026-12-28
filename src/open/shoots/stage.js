// The set, dressed. Each production has a crew's worth of extra things that only exist while it's on: built
// behind its loading screen, sent to the graphics card there, and cleared away when you leave. The city itself
// never carries them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addBlock, noting } from '../phys.js';
import { Model } from './model.js';
import { actor, softbox } from './sets.js';

// ---------- cloth, all of it one draw, all of it in the same wind ----------
const air = { t: { value: 0 }, k: { value: 0 }, d: { value: new THREE.Vector2(0, 1) } };
const clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, envMapIntensity: 0.6 });
clothMat.userData.looked = true;
clothMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, { uT: air.t, uK: air.k, uD: air.d });
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float hang; uniform float uT; uniform float uK; uniform vec2 uD;')
    .replace('#include <begin_vertex>', `vec3 transformed = position;
      { float w = position.x * 1.3 + position.z * 1.7; float a = hang * (0.05 + uK * 0.75);
        float f = sin(uT * (2.0 + uK * 9.0) + w * 2.0 - hang * 2.4) * 0.5 + sin(uT * (3.1 + uK * 13.0) + w * 3.7) * 0.28;
        transformed.xz += uD * a * (uK * 0.85 + f * 0.55); transformed.y += hang * uK * uK * 0.28 + f * a * 0.12; }`);
};
clothMat.customProgramCacheKey = () => 'stage-cloth';

class Dress {
  constructor(C, s) {
    Object.assign(this, { C, s, g: new THREE.Group(), who: [], solid: [], rags: [], ticks: [] });
    this.g.position.set(s.x, s.y, s.z);
    this.g.rotation.y = s.yaw;
  }
  put(m, x = 0, y = 0, z = 0, yaw = 0) {
    const o = m.isObject3D ? m : m.done();
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    this.g.add(o);
    return o;
  }
  block(w, d, x, z, h, yaw = 0) {
    const was = noting(this.solid);
    const [a, b] = this.s.at(x, z);
    addBlock(a, b, w, d, this.s.yaw + yaw, this.s.y, this.s.y + h);
    noting(was);
    return this;
  }
  // somebody with a job to do
  extra(x, z, yaw, act, seed, look = {}) {
    const [a, b] = this.s.at(x, z);
    const p = actor({ name: '', act, seed, ...look });
    p.at(a, this.s.y + (look.y || 0), b, this.s.yaw + yaw);
    p.busy = false;
    this.who.push(p);
    return p;
  }
  // a hanging cloth, w by h, its top edge at y; `turn` lays it over a rail
  cloth(w, h, x, y, z, yaw, color, { fold = 0.05, tail = null, flag = false } = {}) {
    const nx = Math.max(4, Math.round(w * 5));
    const ny = Math.max(3, Math.round(h * 4));
    const g = new THREE.PlaneGeometry(w, h, nx, ny).toNonIndexed();
    const p = g.attributes.position;
    const n = p.count;
    const hang = new Float32Array(n);
    const col = new Float32Array(n * 3);
    const c = new THREE.Color(color);
    const c2 = new THREE.Color(tail || color);
    for (let i = 0; i < n; i++) {
      const u = 0.5 - p.getY(i) / h;
      const v = p.getX(i) / w + 0.5;
      hang[i] = flag ? v : u * u;
      p.setY(i, p.getY(i) - h / 2);
      p.setZ(i, Math.sin(p.getX(i) * 9) * fold);
      const q = tail && u > 0.84 ? c2 : c;
      const d = 0.86 + Math.sin(p.getX(i) * 9) * 0.14;
      col.set([q.r * d, q.g * d, q.b * d], i * 3);
    }
    g.deleteAttribute('uv');
    g.setAttribute('hang', new THREE.BufferAttribute(hang, 1));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1)));
    this.rags.push(g);
    return this;
  }
  // little flags along a line that sags
  bunting(x0, y0, z0, x1, y1, z1, colors, sag = 0.5) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.round(L / 0.42);
    const yaw = Math.atan2(-(z1 - z0), x1 - x0);
    const at = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * sag, z0 + (z1 - z0) * u];
    const m = new Model();
    for (let i = 0; i < 8; i++) {
      const [a, b] = [at(i / 8), at((i + 1) / 8)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      m.box(d, 0.018, 0.018, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, '#6b4a3c', [0, yaw, Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]))], 0);
    }
    this.put(m);
    for (let i = 0; i < n; i++) this.cloth(0.26, 0.34, ...at((i + 0.5) / n), yaw, colors[i % colors.length], { fold: 0.012 });
    return this;
  }
  done() {
    if (this.rags.length) {
      const o = new THREE.Mesh(mergeGeometries(this.rags), clothMat);
      for (const r of this.rags) r.dispose();
      this.rags.length = 0;
      o.frustumCulled = false;
      o.castShadow = false;
      o.receiveShadow = true;
      this.g.add(o);
    }
    this.g.traverse((o) => o.isMesh && (o.userData.live = true));
    return this;
  }
}

// ---------- things that turn up on more than one set ----------
const W = '#fff0df';
const wood = '#b57a47';
const flight = (m, x, z, yaw = 0, c = '#2b2b45', h = 0.8) => m.box(1.1, h, 0.75, x, h / 2, z, c, [0, yaw, 0]).box(1.13, 0.05, 0.78, x, h * 0.68, z, '#c9ccd6', [0, yaw, 0]).box(1.13, 0.05, 0.78, x, 0.08, z, '#c9ccd6', [0, yaw, 0]);
const table = (m, x, z, w, d, c = '#d9a468', h = 0.78, yaw = 0) => {
  m.box(w, 0.06, d, x, h, z, c, [0, yaw, 0]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const [u, v] = [a * (w / 2 - 0.1), b * (d / 2 - 0.1)];
    m.box(0.07, h, 0.07, x + u * Math.cos(yaw) + v * Math.sin(yaw), h / 2, z - u * Math.sin(yaw) + v * Math.cos(yaw), '#8a5a34', [0, yaw, 0]);
  }
  return m;
};
const plant = (m, x, z, k = 1, c = '#c4643c') => {
  m.turn([[0.16, 0], [0.24, 0.12], [0.27, 0.36], [0.24, 0.38]].map(([a, b]) => [a * k, b * k]), x, 0, z, c, undefined, 14);
  for (let i = 0; i < 9; i++) m.ball(0.17 * k, x + Math.sin(i * 2.4) * 0.17 * k, (0.5 + (i % 3) * 0.16) * k, z + Math.cos(i * 2.4) * 0.17 * k, i % 2 ? '#3f8a4a' : '#5aa552', [1, 0.8, 1], undefined, 8);
  return m;
};
const pole = (m, x, z, h, c = '#8a5a34') => m.cyl(0.05, 0.06, h, x, h / 2, z, c, undefined, 10).ball(0.09, x, h, z, '#ffcf4a', 1, undefined, 10);
const garland = (m, x0, y0, z0, x1, y1, z1, sag = 0.5, c = ['#ff9a1f', '#ffcf4a']) => {
  const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.17);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    m.ball(0.085, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * sag, z0 + (z1 - z0) * u, c[i % c.length], [1, 0.85, 1], undefined, 7);
  }
  return m;
};
const lantern = (m, x, y, z, c, k = 1) => m.use('glow').turn([[0.02, 0], [0.13, 0.06], [0.17, 0.2], [0.13, 0.34], [0.02, 0.4]].map(([a, b]) => [a * k, b * k]), x, y, z, c, undefined, 12).use('matt').cyl(0.07 * k, 0.07 * k, 0.05, x, y + 0.42 * k, z, '#8a5a34', undefined, 10).cyl(0.06 * k, 0.03 * k, 0.09, x, y - 0.04, z, '#8a5a34', undefined, 10);
const rangoli = (m, x, z, r, c) => {
  for (let k = 0; k < 4; k++) {
    const n = 8 + k * 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.2;
      m.cyl(0.13 + k * 0.012, 0.13 + k * 0.012, 0.012, x + Math.sin(a) * r * (k + 0.7) / 4, 0.024 + k * 0.002, z + Math.cos(a) * r * (k + 0.7) / 4, c[(k + (i % 2)) % c.length], undefined, 10);
    }
  }
  return m.cyl(r * 0.13, r * 0.13, 0.014, x, 0.026, z, c[0], undefined, 14);
};
const PINKS = ['#ff4f9e', '#ffcf4a', '#fff6ea', '#ff7a3c', '#35c7d6'];

// ---------- who gets what ----------
const SETS = {
  diya(d) {
    const m = new Model();
    // a bowl of slip, a wet cloth
    m.turn([[0.1, 0], [0.22, 0.05], [0.25, 0.16], [0.22, 0.17]], 1.15, 0, 1.0, '#c4643c').cyl(0.2, 0.2, 0.02, 1.15, 0.13, 1.0, '#8d7a6a', undefined, 14);
    rangoli(m, 0, 11.2, 1.7, PINKS);
    // the mat where they're painted, and all the little pots of colour
    m.box(3.6, 0.03, 2.2, 7.6, 0.02, 6.4, '#a81f45', [0, -0.3, 0], 0.01).box(3.2, 0.03, 1.8, 7.6, 0.036, 6.4, '#ffcf4a', [0, -0.3, 0], 0.01).box(2.9, 0.03, 1.5, 7.6, 0.052, 6.4, '#e2407a', [0, -0.3, 0], 0.01);
    for (let i = 0; i < 16; i++) m.turn([[0.02, 0], [0.08, 0], [0.14, 0.055], [0.12, 0.06], [0.02, 0.03]], 6.7 + (i % 8) * 0.25, 0.075, 6.1 + Math.floor(i / 8) * 0.34, i % 3 ? '#d9785a' : PINKS[i % 5], undefined, 10);
    for (let i = 0; i < 5; i++) m.cyl(0.07, 0.08, 0.1, 6.5 + i * 0.2, 0.12, 7.0, '#fff0df', undefined, 10).cyl(0.065, 0.065, 0.01, 6.5 + i * 0.2, 0.176, 7.0, PINKS[i], undefined, 10);
    // shelves, water, firewood, a barrow
    for (let k = 0; k < 3; k++) m.box(0.6, 0.07, 3.4, -11.4, 0.5 + k * 0.62, 4.4, wood);
    for (const e of [-1, 1]) m.box(0.6, 2.0, 0.07, -11.4, 1.0, 4.4 + e * 1.66, '#8a5a34');
    for (let i = 0; i < 24; i++) m.turn([[0.05, 0], [0.12, 0.08], [0.14, 0.18], [0.08, 0.28], [0.1, 0.32]].map(([a, b]) => [a, b * (1 - (i % 3) * 0.15)]), -11.4, 0.54 + Math.floor(i / 8) * 0.62, 2.95 + (i % 8) * 0.41, ['#c4643c', '#d9785a', '#b5553a', '#e2407a'][(i * 7) % 4], undefined, 10);
    for (const [x, z, k] of [[-10.4, 7.4, 1], [-9.7, 7.9, 0.8]]) m.use('gloss').turn([[0.16, 0], [0.36, 0.14], [0.42, 0.38], [0.2, 0.62], [0.27, 0.72], [0.24, 0.72]].map(([a, b]) => [a * k, b * k]), x, 0, z, '#8a4a34').use('matt');
    for (let i = 0; i < 14; i++) m.cyl(0.08, 0.08, 1.3, 3.0 + (i % 5) * 0.17 + Math.floor(i / 5) * 0.08, 0.1 + Math.floor(i / 5) * 0.15, -10.2, i % 2 ? '#8a5a34' : '#a8683c', [Math.PI / 2, 0, 0], 8);
    for (const [x, z] of [[-8.4, 9.8], [8.4, 9.8], [-12.2, 1], [11.6, 1.6]]) pole(m, x, z, 3.5);
    garland(m, -8.4, 3.4, 9.8, -4.4, 3.3, 9.7, 0.5), garland(m, 4.4, 3.3, 9.7, 8.4, 3.4, 9.8, 0.5);
    garland(m, -9, 3.0, -5.7, -3.6, 3.0, -6.6, 0.45, ['#ff9a1f', '#ff4f9e']);
    for (const [x, z, y] of [[-6.4, 9.75, 2.4], [6.4, 9.75, 2.4], [-12.1, 5.2, 2.5], [11.3, 5.6, 2.5]]) lantern(m, x, y, z, '#ffc070', 1.2);
    plant(m, -4.6, -5.0, 1.1), plant(m, 4.3, -5.3, 1.0), plant(m, 11.2, 3.4, 1.2);
    d.put(m);
    d.block(0.6, 3.4, -11.4, 4.4, 2);
    // washing, saris and all
    d.bunting(-12.2, 3.4, 1, -8.4, 3.4, 9.8, PINKS, 0.5).bunting(8.4, 3.4, 9.8, 11.6, 3.4, 1.6, PINKS, 0.5);
    [['#e2407a', '#ffcf4a', 1.1], ['#1f8f8a', '#fff0df', 1.0], ['#ff7a3c', '#a81f45', 1.2], ['#a56bff', '#ffcf4a', 0.9]].forEach(([a, b, w], i) => d.cloth(w, 1.9, 11.35 - i * 0.62, 2.75, 3.3 + i * 1.5, 1.94, a, { tail: b }));
    d.extra(6.6, 7.6, 2.6, 'cPaintLow', 0.32, { fem: true, top: '#1f8f8a', pants: '#e2407a' });
    d.extra(8.9, 7.1, 3.0, 'cPaintLow', 0.55, { fem: true, top: '#ffcf4a', pants: '#a81f45' });
    d.extra(-10.7, 3.7, -1.57, 'cSort', 0.86, { fem: false, top: '#f4ecdf', pants: '#e8dcc6', beard: true });
    d.extra(-6.2, 7.0, 0.8, 'cSweep', 0.16, { fem: true, top: '#a56bff', pants: '#fff0df' });
  },
  golden(d) {
    const m = new Model();
    // the costume rail, the mirror, somewhere to sit and be powdered
    for (const e of [-1, 1]) m.use('metal').cyl(0.03, 0.03, 1.8, -9.4, 0.95, 0.6 + e * 1.3, '#c9ccd6').use('matt').box(0.6, 0.06, 0.06, -9.4, 0.08, 0.6 + e * 1.3, '#2b2b33');
    m.use('metal').cyl(0.025, 0.025, 2.7, -9.4, 1.84, 0.6, '#c9ccd6', [Math.PI / 2, 0, 0]).use('matt');
    table(m, -9.1, 4.0, 1.7, 0.7, W, 0.8, 1.3).box(1.4, 1.0, 0.06, -9.42, 1.42, 4.08, '#c98f55', [0, 1.3, 0]).use('gloss').box(1.2, 0.82, 0.02, -9.38, 1.42, 4.07, '#bfe0e6', [0, 1.3, 0], 0).use('glow');
    for (let i = 0; i < 6; i++) m.ball(0.05, -9.36 + 0.03, 1.02 + i * 0.16, 4.07 - 0.68 + 0.02 * i, '#fff0c8', 1, undefined, 8);
    m.use('matt');
    for (let i = 0; i < 6; i++) m.cyl(0.045, 0.05, 0.1 + (i % 3) * 0.05, -9.0 + i * 0.03, 0.88, 3.4 + i * 0.22, PINKS[i % 5], undefined, 10);
    flight(m, 6.3, -5.9, 0.2), flight(m, 6.4, -7.0, -0.1, '#8a2f4a'), flight(m, 6.35, -5.95, 0.3, '#3a4a6a').box(0.01, 0.01, 0.01, 0, -1, 0, W);
    // a barrow of mangoes, plants by the painted door, sandbags
    m.box(1.7, 0.1, 0.9, -3.9, 0.72, -4.2, wood, [0, 0.3, 0]).box(1.7, 0.18, 0.05, -4.03, 0.84, -3.78, '#e2407a', [0, 0.3, 0]).use('metal');
    for (const e of [-1, 1]) m.ring(0.33, 0.035, -3.9 + e * 0.55, 0.34, -4.2 - e * 0.17 + 0.5, '#5b4640', [0, 0.3, 0], undefined, 20);
    m.use('matt');
    for (let i = 0; i < 22; i++) m.ball(0.095, -4.5 + (i % 7) * 0.2, 0.84 + Math.floor(i / 14) * 0.12, -4.34 + Math.floor((i % 14) / 7) * 0.2 - (i % 7) * 0.05, i % 3 ? '#ffb02e' : '#ff8a2e', [1.2, 1, 1], undefined, 8);
    plant(m, -1.7, -5.3, 1.1), plant(m, 1.75, -5.3, 1.1), plant(m, 3.9, -5.2, 1.3, '#1f8f8a');
    for (const [x, z] of [[-5.0, -1.6], [5.0, -1.5], [5.6, -1.7]]) m.ball(0.26, x, 0.13, z, '#c9a070', [1.3, 0.5, 0.8], undefined, 10);
    garland(m, -3.4, 4.2, -5.68, 3.4, 4.2, -5.68, 0.4);
    for (const x of [-2.4, 0, 2.4]) lantern(m, x, 3.35 - (x ? 0 : 0.15), -5.5, '#ffb04a', 0.95);
    d.put(m);
    d.put(softbox(3.0), -8.0, 0, 6.2, 2.2);
    d.block(1.2, 0.8, 6.3, -5.9, 0.8).block(1.2, 0.8, 6.4, -7.0, 0.8);
    [['#e2407a', '#ffcf4a'], ['#1f8f8a', '#fff0df'], ['#a56bff', '#ff9fd0'], ['#ff7a3c', '#a81f45'], ['#fff0df', '#e2407a'], ['#2f5fd0', '#ffcf4a']].forEach(([a, b], i) => d.cloth(0.5, 1.35, -9.4, 1.82, -0.4 + i * 0.4, 0.5, a, { tail: b, fold: 0.03 }));
    d.cloth(1.2, 1.6, 6.9, 2.8, -0.6, -1.1, '#17171c').cloth(1.5, 0.8, -2.3, 3.35, -5.62, 0, '#ffcf4a', { tail: '#e2407a' }).cloth(1.5, 0.8, 2.3, 3.35, -5.62, 0, '#35c7d6', { tail: W });
    d.extra(-8.7, 0.9, -1.57, 'cReachUp', 0.45, { fem: true, top: '#a56bff', pants: '#2b2b33' });
    d.extra(-8.3, 3.8, -1.9, 'cSort', 0.21, { fem: true, top: '#ff7eb0', pants: '#22222a' });
    d.extra(6.9, -4.7, 2.9, 'cHold', 0.66, { fem: false, top: '#3a4a6a', pants: '#22222a' });
  },
  edition(d) {
    const m = new Model();
    // paper by the tonne, the sorting table, delivery bikes with their bags on
    for (const [x, z, y] of [[-10.6, -3.4, 0], [-10.6, -1.8, 0], [-10.6, -2.6, 1.24]]) m.cyl(0.72, 0.72, 1.7, x, y + 0.72, z, '#f7e8d4', [0, 0, Math.PI / 2], 26).cyl(0.14, 0.14, 1.74, x, y + 0.72, z, '#a8683c', [0, 0, Math.PI / 2], 12);
    table(m, 9.7, 3.6, 1.1, 3.0, W);
    for (let i = 0; i < 12; i++) m.box(0.5, 0.05 + (i % 4) * 0.04, 0.36, 9.5 + (i % 2) * 0.42, 0.86 + (i % 4) * 0.02, 2.4 + Math.floor(i / 2) * 0.45, i % 3 ? '#f4e2cc' : '#fff6ea', [0, (i % 5) * 0.05 - 0.1, 0], 0.01);
    for (const [i, z] of [6.0, 7.1].entries()) {
      m.use('metal');
      for (const e of [-0.52, 0.52]) m.ring(0.34, 0.03, -9.6 + e, 0.37, z, '#2b2b33', undefined, undefined, 24);
      m.tube([[-10.12, 0.37, z], [-9.72, 0.85, z], [-9.22, 0.85, z], [-9.08, 0.37, z]], 0.026, i ? '#1f8f8a' : '#e2407a', 0.026, 14).box(0.05, 0.05, 0.46, -9.16, 1.02, z, '#c9ccd6').use('matt').box(0.24, 0.06, 0.15, -9.76, 0.92, z, '#2b1838');
      for (const e of [-1, 1]) m.box(0.44, 0.36, 0.14, -10.05, 0.62, z + e * 0.16, '#ffcf4a').box(0.36, 0.2, 0.1, -10.05, 0.86, z + e * 0.16, '#f7e8d4');
    }
    // proofs drying on a line, and a lamp over the lot
    pole(m, 8.7, 6.9, 2.6), pole(m, 11.6, 5.4, 2.6);
    for (let i = 0; i < 6; i++) m.box(0.62, 0.34, 0.84, -9.7 + (i % 2) * 0.72, 0.17 + Math.floor(i / 2) * 0.35, 3.0, i % 2 ? '#f4e2cc' : '#ecd4ba').box(0.08, 0.35, 0.86, -9.7 + (i % 2) * 0.72, 0.17 + Math.floor(i / 2) * 0.35, 3.0, '#e2407a');
    for (const [x, y] of [[-5.35, 4.5], [0, 4.5], [5.35, 4.5]]) lantern(m, x, y - 0.35, 1.9, '#ffc070', 1.5);
    plant(m, -8.4, 1.9, 1.2), plant(m, 8.5, 1.9, 1.2);
    d.put(m);
    d.block(1.7, 3.2, -10.6, -2.6, 2.6).block(1.1, 3, 9.7, 3.6, 0.8);
    for (let i = 0; i < 5; i++) d.cloth(0.46, 0.62, 9.0 + i * 0.55, 2.42 - Math.sin((i + 0.5) / 5 * 3.14) * 0.12, 6.74 - i * 0.285, 0.48, ['#f7e8d4', '#ffb3cf', '#f7e8d4', '#ffe39a', '#bfeaf0'][i], { fold: 0.006 });
    d.extra(10.7, 3.0, -1.57, 'cSort', 0.35, { fem: true, top: '#1f8f8a', pants: '#2b2b33' });
    d.extra(10.7, 4.3, -1.57, 'cSort', 0.62, { fem: false, top: '#ff7a3c', pants: '#3a4a6a' });
    d.extra(-9.0, 1.6, -0.4, 'cHold', 0.15, { fem: false, top: '#ffcf4a', pants: '#2b2b33' });
  },
  always(d) {
    const m = new Model();
    // a sweet cart, a juice counter, a wall of props, cushions
    m.box(1.9, 0.9, 1.0, -9.6, 0.5, -0.6, '#ff8fb4', [0, 0.9, 0], 0.08).box(2.1, 0.08, 1.2, -9.6, 0.99, -0.6, W, [0, 0.9, 0]);
    for (const e of [-1, 1]) m.cyl(0.035, 0.035, 1.6, -9.6 + Math.cos(0.9) * e * 0.9, 1.75, -0.6 - Math.sin(0.9) * e * 0.9, '#fff0df', undefined, 8);
    for (let i = 0; i < 12; i++) m.use('gloss').cyl(0.06, 0.075, 0.2, -9.95 + (i % 6) * 0.13, 1.13, -0.35 - (i % 6) * 0.16 + (i > 5 ? 0.24 : 0), ['#ffe04a', '#ffcf4a', '#b8e04a'][i % 3], undefined, 10);
    m.use('matt');
    for (let i = 0; i < 9; i++) m.ball(0.1, -9.3 + (i % 3) * 0.2, 1.1 + Math.floor(i / 6) * 0.13, -1.0 + (i % 3) * 0.06 - Math.floor(i / 3) * 0.12, '#ffe04a', [1.2, 0.95, 0.95], undefined, 9);
    for (const [x, z, c] of [[8.6, 3.4, '#ff4f9e'], [9.4, 4.6, '#a56bff'], [8.2, 5.2, '#35c7d6'], [-8.6, 6.4, '#ffcf4a']]) m.ball(0.55, x, 0.2, z, c, [1, 0.4, 1], undefined, 16);
    plant(m, 9.8, 0.4, 1.4, '#ff8fb4'), plant(m, -9.7, 2.0, 1.4, '#35c7d6'), plant(m, 8.9, 1.0, 1.0, '#ffcf4a');
    // a tripod, a second light, a clothes rail that's mostly sequins
    m.use('metal').cyl(0.03, 0.03, 1.5, 7.6, 0.9, 6.9, '#2b2b33');
    for (let i = 0; i < 3; i++) m.cyl(0.02, 0.02, 0.62, 7.6 + Math.sin(i * 2.09) * 0.22, 0.28, 6.9 + Math.cos(i * 2.09) * 0.22, '#2b2b33', [Math.cos(i * 2.09) * -0.7, 0, Math.sin(i * 2.09) * 0.7]);
    m.use('matt').box(0.2, 0.38, 0.03, 7.6, 1.8, 6.9, '#1d1430', [0, -2.6, 0]).use('glow').box(0.17, 0.33, 0.01, 7.585, 1.8, 6.875, '#ff9fd0', [0, -2.6, 0]).use('matt');
    pole(m, -11, 7.6, 3.4, W), pole(m, 11, 7.6, 3.4, W);
    d.put(m);
    d.block(1.9, 1, -9.6, -0.6, 1, 0.9);
    d.bunting(-11, 3.4, 7.6, -5.5, 6.5, -5.6, PINKS, 0.9).bunting(5.5, 6.5, -5.6, 11, 3.4, 7.6, PINKS, 0.9);
    for (let i = 0; i < 5; i++) d.cloth(0.42, 1.0, -9.6 + Math.cos(0.9) * (i - 2) * 0.42, 2.56, -0.6 - Math.sin(0.9) * (i - 2) * 0.42 + 0.02, 0.9, i % 2 ? '#fff6ea' : '#ff4f9e', { fold: 0.02 });
    d.extra(-10.3, -1.2, 0.9, 'cSort', 0.52, { fem: false, top: '#ffe04a', pants: '#3a4a6a' });
    d.extra(6.7, 7.7, 2.4, 'cFilm', 0.27, { fem: true, top: '#35c7d6', pants: '#2b2b33', prop: 'phone' });
    d.extra(8.6, 5.9, -2.2, 'dance', 0.83, { fem: true, top: '#a56bff', pants: '#ff9fd0' });
    d.extra(9.7, 5.5, -2.2, 'dance2', 0.12, { fem: false, top: '#ff7a3c', pants: '#2b2b45' });
  },
  doors(d) {
    const m = new Model();
    // stage cases, cable ramps, the ticket table, dhols, ropes on brass posts
    for (const [x, z, y, c] of [[8.8, -8.6, 0, '#2b2b45'], [10.0, -8.4, 0, '#8a2f4a'], [9.3, -8.5, 0.8, '#1f6f6a']]) { const f = new Model(); flight(f, 0, 0, 0, c); d.put(f, x, y, z, y ? 0.3 : 0.06); }
    m.box(9.4, 0.05, 0.3, 5.2, 0.03, -4.05, '#2b2b33', [0, 0.06, 0]).box(9.4, 0.055, 0.08, 5.2, 0.034, -4.05, '#ffcf4a', [0, 0.06, 0]);
    table(m, 5.7, 12.4, 1.9, 0.8, '#e2407a').box(1.5, 0.32, 0.03, 5.7, 1.0, 12.1, W);
    for (let i = 0; i < 5; i++) m.box(0.2, 0.05, 0.14, 5.1 + i * 0.28, 0.84, 12.5, PINKS[i]);
    m.use('metal');
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) m.cyl(0.035, 0.035, 0.95, e * 1.95, 0.5, 14.6 + i * 1.3, '#e9b63a', undefined, 10).ball(0.07, e * 1.95, 1.0, 14.6 + i * 1.3, '#e9b63a', 1, undefined, 10);
    m.use('matt');
    for (const e of [-1, 1]) for (let i = 0; i < 2; i++) m.tube([[e * 1.95, 0.9, 14.6 + i * 1.3], [e * 1.95, 0.62, 15.25 + i * 1.3], [e * 1.95, 0.9, 15.9 + i * 1.3]], 0.03, '#a81f45', 0.03, 10);
    for (const [x, r] of [[7.6, 0], [8.5, 0.4]]) m.cyl(0.3, 0.3, 0.85, x, 0.34, -4.9, '#a8543c', [0, r, Math.PI / 2], 20).cyl(0.31, 0.31, 0.04, x - 0.43 * Math.cos(r), 0.34, -4.9 + 0.43 * Math.sin(r), W, [0, r, Math.PI / 2], 20);
    for (const [x, z] of [[-7.4, 12.2], [7.4, 12.2], [-14.2, 6.0], [13.8, 9.4]]) pole(m, x, z, 4.2, W);
    garland(m, -3, 4.35, 13.7, 3, 4.35, 13.7, 0.7), garland(m, -5.6, 1.0, -4.9, 2.6, 1.0, -4.9, 0.22);
    rangoli(m, 0, 10.4, 1.5, PINKS);
    // kites waiting their turn
    for (let i = 0; i < 9; i++) m.cut([[0, -0.42], [0.36, 0], [0, 0.42], [-0.36, 0]], 0.02, -12.9 + (i % 3) * 0.5, 0.5 + Math.floor(i / 3) * 0.08, 6.6 + (i % 3) * 0.32, PINKS[(i * 2) % 5], [-1.2, 0.3 * i, 0.2]);
    d.put(m);
    d.block(2.4, 0.9, 9.4, -8.5, 0.8).block(1.9, 0.8, 5.7, 12.4, 0.8);
    d.bunting(-7.4, 4.2, 12.2, -3, 4.3, 12.9, PINKS, 0.4).bunting(3, 4.3, 12.9, 7.4, 4.2, 12.2, PINKS, 0.4).bunting(-14.2, 4.2, 6, -7.4, 4.2, 12.2, PINKS, 0.7).bunting(7.4, 4.2, 12.2, 13.8, 4.2, 9.4, PINKS, 0.6);
    for (const [x, c] of [[-7.4, '#ff4f9e'], [7.4, '#35c7d6']]) d.cloth(0.95, 2.6, x + 0.5, 4.1, 12.2, 0, c, { flag: true, fold: 0.02, tail: '#ffcf4a' });
    d.extra(5.7, 11.5, 0, 'cSort', 0.19, { fem: true, top: '#ffcf4a', pants: '#2b2b33' });
    d.extra(8.2, -7.4, 2.7, 'cHold', 0.72, { fem: false, top: '#22222a', pants: '#22222a' });
    d.extra(-12.2, 7.4, 2.9, 'cPaintLow', 0.38, { fem: true, top: '#ff7a3c', pants: '#1f8f8a' });
    d.extra(-7.0, 11.6, 0.2, 'cReachUp', 0.95, { fem: false, top: '#1f6f6a', pants: '#2b2b33' });
  },
  toss(d) {
    const m = new Model();
    // kit bags, a rack of bats, drinks, boundary boards that say nothing in particular
    for (const [x, z, c, a] of [[-7.8, 5.6, '#2f5fd0', 0.3], [-8.4, 6.5, '#2f5fd0', 1.0], [-7.2, 6.8, '#e2407a', -0.4]]) m.cyl(0.27, 0.27, 1.25, x, 0.28, z, c, [Math.PI / 2, 0, a], 16).box(0.9, 0.03, 0.1, x, 0.57, z, W, [0, a, 0]);
    m.box(1.9, 0.08, 0.5, -10.0, 0.2, 3.4, wood, [0, 1.2, 0]).box(1.9, 0.08, 0.08, -10.12, 0.95, 3.36, wood, [0, 1.2, 0]);
    for (let i = 0; i < 5; i++) m.box(0.12, 0.66, 0.05, -10.05 + Math.cos(1.2) * (i - 2) * 0.33, 0.56, 3.4 - Math.sin(1.2) * (i - 2) * 0.33, '#e8c88a', [0, 1.2, 0]).cyl(0.022, 0.022, 0.3, -10.05 + Math.cos(1.2) * (i - 2) * 0.33, 1.04, 3.4 - Math.sin(1.2) * (i - 2) * 0.33, PINKS[i], undefined, 8);
    m.cyl(0.36, 0.34, 0.8, -6.2, 0.42, 7.9, '#ff7a3c', undefined, 20).cyl(0.38, 0.38, 0.08, -6.2, 0.85, 7.9, W, undefined, 20);
    for (let i = 0; i < 7; i++) {
      const a = (i < 5 ? -2.35 : 0.55) + i * 0.24;
      m.box(2.9, 0.75, 0.1, Math.sin(a) * 13.4, 0.4, -1 + Math.cos(a) * 13.4, ['#e2407a', '#1f8f8a', '#ffcf4a', '#6a4ad0'][i % 4], [0, a, 0]);
    }
    for (const x of [-5.6, 5.6]) pole(m, x, -14.6, 5.4, W);
    // cables out of the van, and everything stacked against it
    m.tube([[9.9, 0.04, 4.6], [8.2, 0.04, 3.0], [9.0, 0.04, 0.6], [12.0, 0.04, -4]], 0.045, '#22222a', 0.045, 26);
    flight(m, 12.4, 10.6, 0.5), flight(m, 11.2, 11.2, 0.4, '#1f6f6a');
    d.put(m);
    for (const [x, c, e] of [[-5.6, '#2f5fd0', '#ffcf4a'], [5.6, '#ff7a3c', W]]) d.cloth(1.7, 1.0, x + 0.9, 5.2, -14.6, 0, c, { flag: true, tail: e, fold: 0.02 });
    d.bunting(-5.5, 3.3, -14.5, 5.5, 3.3, -14.5, PINKS, 0.5);
    d.extra(-9.1, 3.2, -1.9, 'cSort', 0.18, { fem: false, top: '#2f5fd0', pants: '#2f5fd0' });
    d.extra(-5.4, 8.6, -2.4, 'cSort', 0.9, { fem: true, top: '#ff7a3c', pants: '#2b2b45' });
    d.extra(12.0, 9.6, 0.4, 'cHold', 0.48, { fem: false, top: '#1f6f6a', pants: '#22222a' });
  },
  frame(d) {
    const m = new Model();
    // the workbench round the giant's desk: drawers of eyes, a rack of arms, paper trees half made
    m.box(1.0, 1.5, 3.0, -9.8, 0.75, 2.4, '#1f8f8a', undefined, 0.05);
    for (let i = 0; i < 12; i++) m.box(0.04, 0.3, 0.62, -9.28, 0.3 + Math.floor(i / 4) * 0.44, 1.3 + (i % 4) * 0.72, i % 3 ? '#55b4ae' : '#ffcf4a').ball(0.035, -9.24, 0.3 + Math.floor(i / 4) * 0.44, 1.3 + (i % 4) * 0.72, W, 1, undefined, 8);
    for (let i = 0; i < 5; i++) m.cut([[0, 0], [0.24, 0], [0.12, 0.6]], 0.05, -10.1 + (i % 2) * 0.25, 1.5, 1.3 + i * 0.5, i % 2 ? '#4dae5a' : '#7fc8a0', [0, 1.2, 0]);
    table(m, 5.8, 6.4, 2.2, 1.0, W, 0.78, -0.3);
    for (let i = 0; i < 10; i++) m.ball(0.07 + (i % 3) * 0.025, 4.95 + (i % 5) * 0.42, 0.89, 6.1 + Math.floor(i / 5) * 0.42 + (i % 5) * 0.12, ['#ff7a3c', '#6cc04a', '#e2407a', '#ffcf4a'][i % 4], 1, undefined, 10);
    m.put(new THREE.ConeGeometry(0.09, 0.4, 12), '#ff7a3c', 5.7, 1.0, 6.4, [Math.PI, 0, 0.1]).cyl(0.03, 0.05, 0.14, 5.72, 1.26, 6.4, '#4dae5a', undefined, 8);
    for (const [x, z, r, c] of [[8.8, 3.0, 0.5, '#ff7a3c'], [9.6, 3.7, 0.36, '#4dd06a'], [8.9, 4.2, 0.3, '#35c7d6'], [-7.4, 5.8, 0.42, '#e2407a']]) {
      m.ball(r, x, r, z, c, 1, undefined, 16);
      for (let i = 0; i < 4; i++) m.ring(r, r * 0.07, x, r, z, c, [i * 0.8, i * 1.1, 0], undefined, 18);
    }
    plant(m, -7.9, 0.2, 1.2, '#e2407a');
    pole(m, -8.6, 6.8, 2.7), pole(m, -5.0, 7.8, 2.7);
    d.put(m);
    d.put(softbox(3.2), 8.0, 0, 6.8, -2.4);
    d.block(1, 3, -9.8, 2.4, 1.5).block(2.2, 1, 5.8, 6.4, 0.8, -0.3);
    // little jumpers, pegged out
    for (let i = 0; i < 6; i++) d.cloth(0.34, 0.4, -8.2 + i * 0.56, 2.52, 6.92 + i * 0.155, -0.27, ['#ff7a3c', '#4dd06a', '#e2407a', '#ffcf4a', '#a56bff', '#35c7d6'][i], { fold: 0.012, tail: W });
    d.extra(5.6, 7.4, 2.8, 'cSort', 0.29, { fem: true, top: '#ffcf4a', pants: '#3a4a6a' });
    d.extra(-8.6, 2.0, -1.57, 'cReachUp', 0.71, { fem: false, top: '#e2407a', pants: '#2b2b33' });
  },
  wall(d) {
    const m = new Model();
    // drums of paint, a mixing bench, scaffolding with nobody on it, the sheet it's all been drawn on
    for (let i = 0; i < 9; i++) m.cyl(0.32, 0.32, 0.8, 9.2 + (i % 3) * 0.7, 0.4 + (i > 5 ? 0.82 : 0), 1.0 + Math.floor((i % 6) / 3) * 0.7, ['#e2407a', '#ffcf4a', '#35c7d6', '#ff7a3c', '#a56bff'][i % 5], undefined, 18).cyl(0.33, 0.33, 0.04, 9.2 + (i % 3) * 0.7, 0.8 + (i > 5 ? 0.82 : 0), 1.0 + Math.floor((i % 6) / 3) * 0.7, '#d9dbe2', undefined, 18);
    table(m, -11.4, 1.0, 1.0, 2.8, wood);
    for (let i = 0; i < 7; i++) m.cyl(0.14, 0.15, 0.26, -11.4 + (i % 2) * 0.32 - 0.16, 0.94, -0.1 + i * 0.36, '#d9dbe2', undefined, 14).cyl(0.13, 0.13, 0.012, -11.4 + (i % 2) * 0.32 - 0.16, 1.075, -0.1 + i * 0.36, PINKS[i % 5], undefined, 14);
    m.use('metal');
    for (const [x, z] of [[-12.6, -8.4], [-10.8, -8.4], [-12.6, -6.9], [-10.8, -6.9]]) m.cyl(0.045, 0.045, 7.4, x, 3.7, z, '#c9ccd6', undefined, 8);
    for (let k = 0; k < 4; k++) for (const z of [-8.4, -6.9]) m.cyl(0.035, 0.035, 1.8, -11.7, 1.2 + k * 1.9, z, '#c9ccd6', [0, 0, Math.PI / 2], 8).cyl(0.03, 0.03, 2.6, -11.7, 2.1 + k * 1.7, z, '#8d8fa3', [0, 0, k % 2 ? 0.8 : -0.8], 8);
    m.use('matt').box(1.9, 0.07, 1.6, -11.7, 3.2, -7.65, wood).box(1.9, 0.07, 1.6, -11.7, 6.1, -7.65, wood);
    // spills, brushes, a radio
    for (let i = 0; i < 12; i++) m.cyl(0.16 + (i % 4) * 0.08, 0.16 + (i % 4) * 0.08, 0.008, -7 + ((i * 3.7) % 14), 0.055, -4.0 + ((i * 1.3) % 2.4), PINKS[i % 5], undefined, 14);
    plant(m, 11.8, -6.4, 1.3), plant(m, -9.2, 6.4, 1.2);
    pole(m, -11.5, 6.0, 4.0, W), pole(m, 11.6, 6.0, 4.0, W);
    d.put(m);
    d.block(2.1, 1.5, 9.9, 1.35, 1.6).block(1, 2.8, -11.4, 1.0, 0.8).block(2, 1.7, -11.7, -7.65, 7);
    d.cloth(1.8, 2.5, -11.7, 6.1, -6.84, 0, '#f4ecdf', { tail: '#e2407a' }).cloth(1.8, 2.4, -11.7, 3.2, -6.84, 0, '#ffcf4a', { tail: '#ff7a3c' });
    d.cloth(1.6, 0.95, -10.7, 3.8, 6.0, 0, '#e2407a', { flag: true, fold: 0.02 }).cloth(1.6, 0.95, 12.4, 3.8, 6.0, 0, '#35c7d6', { flag: true, fold: 0.02 });
    d.extra(-10.5, 0.4, -1.57, 'cSort', 0.24, { fem: true, top: '#ffcf4a', pants: '#3a4a6a' });
    d.extra(-10.5, 1.7, -1.57, 'cSort', 0.67, { fem: false, top: '#fff0df', pants: '#3a4a6a', beard: true });
    d.extra(8.4, 1.4, 1.57, 'cHold', 0.5, { fem: false, top: '#ff7a3c', pants: '#2b2b33' });
  },
  thursday(d) {
    const m = new Model();
    // the outside of the room: badges, umbrellas, the vans that aren't there. The inside: too much coffee
    table(m, -11.4, 3.2, 1.0, 2.2, '#1c3a5a');
    for (let i = 0; i < 8; i++) m.box(0.13, 0.012, 0.2, -11.55 + (i % 2) * 0.26, 0.82, 2.5 + Math.floor(i / 2) * 0.38, PINKS[i % 5]);
    m.use('metal');
    for (let i = 0; i < 5; i++) m.cyl(0.035, 0.035, 0.95, -10 + i * 1.5, 0.5, 5.4, '#e9b63a', undefined, 10).ball(0.07, -10 + i * 1.5, 1.0, 5.4, '#e9b63a', 1, undefined, 10);
    m.use('matt');
    for (let i = 0; i < 4; i++) m.tube([[-10 + i * 1.5, 0.92, 5.4], [-9.25 + i * 1.5, 0.64, 5.4], [-8.5 + i * 1.5, 0.92, 5.4]], 0.032, '#a81f45', 0.032, 10);
    table(m, -7.2, -7.2, 0.8, 2.2, W);
    for (let i = 0; i < 14; i++) m.cyl(0.04, 0.05, 0.12, -7.35 + (i % 3) * 0.16, 1.27, -8.0 + Math.floor(i / 3) * 0.36, i % 4 ? '#fff6ea' : '#e2407a', undefined, 10);
    const up = new Model();
    for (let i = 0; i < 3; i++) flight(up, 0, i * 0.9, 0.06 * i, ['#1c3a5a', '#2b2b45', '#8a2f4a'][i]);
    d.put(up, 11.0, 0, 0.6, 0.2);
    plant(m, 9.8, 4.4, 1.5, '#1c3a5a'), plant(m, 11.2, 5.2, 1.2, '#35c7d6');
    lantern(m, -2.6, 4.2, 2.9, '#bfeff5', 1.4), lantern(m, 2.6, 4.2, 2.9, '#bfeff5', 1.4);
    d.put(m);
    d.block(1, 2.2, -11.4, 3.2, 0.8).block(1.2, 2.7, 11.0, 1.4, 0.8, 0.2);
    d.extra(-10.4, 3.2, -1.57, 'cSort', 0.44, { fem: true, top: '#1c3a5a', pants: '#1c3a5a' });
    d.extra(10.0, 2.0, 1.4, 'cHold', 0.81, { fem: false, top: '#22222a', pants: '#22222a' });
    d.extra(-6.3, -7.0, -1.57, 'cSort', 0.13, { fem: false, top: '#35c7d6', pants: '#2b2b33', y: 0.4 });
    d.extra(2.4, -8.9, Math.PI, 'cReachUp', 0.58, { fem: true, top: '#ffcf4a', pants: '#3a4a6a', y: 0.4 });
  },
  prompt(d) {
    const m = new Model();
    // cables, a sofa nobody's left since Tuesday, a wall of failed elephants
    for (const e of [-1, 1]) m.tube([[e * 4.9, 0.05, 1.0], [e * 3.6, 0.05, 2.0], [e * 4.4, 0.05, 3.6], [e * 7.6, 0.05, 3.0]], 0.05, e > 0 ? '#ff7ec0' : '#7fd8ff', 0.05, 24);
    m.box(2.6, 0.46, 1.0, -8.2, 0.26, 4.4, '#6a4ad0', [0, 1.0, 0], 0.12).box(2.6, 0.7, 0.28, -8.55, 0.7, 4.18, '#7d5ce0', [0, 1.0, 0], 0.1);
    table(m, -6.9, 5.4, 1.0, 0.6, '#2a2050', 0.42, 1.0).cyl(0.045, 0.05, 0.12, -6.9, 0.51, 5.4, W, undefined, 10).cyl(0.045, 0.05, 0.12, -6.7, 0.51, 5.2, '#ff7ec0', undefined, 10);
    m.box(0.12, 2.5, 3.6, 9.4, 1.35, 2.4, '#20203a');
    for (let i = 0; i < 9; i++) m.box(0.03, 0.6, 0.9, 9.32, 0.62 + Math.floor(i / 3) * 0.72, 1.3 + (i % 3) * 1.1, ['#ffb3cf', '#bfeaf0', '#ffe39a', '#d5c4ff'][i % 4], [0, 0, 0], 0).ball(0.15, 9.31, 0.62 + Math.floor(i / 3) * 0.72, 1.3 + (i % 3) * 1.1, '#8d8fa3', [0.12, 0.9 + (i % 3) * 0.3, 1 + (i % 2) * 0.5], undefined, 12);
    flight(m, 7.4, 5.8, 0.5, '#2a2050'), plant(m, -9.0, 1.2, 1.3, '#4c3a78'), plant(m, 8.8, -1.2, 1.3, '#4c3a78');
    d.put(m);
    d.block(0.3, 3.6, 9.4, 2.4, 2.5).block(2.6, 1, -8.2, 4.4, 0.6, 1.0);
    d.extra(8.5, 2.2, 1.57, 'cReachUp', 0.34, { fem: true, top: '#9ff6ff', pants: '#2b2b45' });
    d.extra(-7.9, 4.3, 1.0 + Math.PI / 2 - 1.57, 'chatsit', 0.77, { fem: false, top: '#ff7ec0', pants: '#2b2b45' });
  },
};

export function createStage(env, C) {
  const made = new Map();
  let on = null;
  const S = {
    who: [],
    show(id) {
      if (on?.id === id) return;
      S.clear();
      let d = made.get(id);
      if (!d) {
        d = new Dress(C, env.sets[env.SETOF(id)].s);
        SETS[id]?.(d);
        d.done();
        d.id = id;
        made.set(id, d);
      }
      for (const b of d.solid) b.on = true;
      C.world.add(d.g);
      for (const a of d.who) C.world.add(a.root);
      S.who = d.who;
      on = d;
    },
    // off the graphics card too: it can go back up behind the next loading screen
    clear() {
      if (!on) return;
      for (const b of on.solid) b.on = false;
      on.g.removeFromParent();
      on.g.traverse((o) => o.geometry?.dispose());
      for (const a of on.who) a.root.removeFromParent();
      S.who = [];
      on = null;
    },
    get id() { return on?.id || null; },
    blow(k, dir) {
      air.k.value = k;
      if (on) air.d.value.set(Math.sin(dir - on.s.yaw), Math.cos(dir - on.s.yaw));
      for (const a of S.who) a.gust = k;
      if (on) for (const a of Object.values(env.sets[env.SETOF(on.id)].who)) a.gust = k;
    },
    update(t, dt, P) {
      air.t.value = t;
      if (!on) return;
      const near = Math.hypot(on.s.x - P.x, on.s.z - P.z) < 90;
      on.g.visible = near;
      for (const a of on.who) (a.root.visible = near) && a.update(t, dt);
    },
  };
  return S;
}
