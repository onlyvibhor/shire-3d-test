// The court: a porcupine, an elephant, an owl, a camel, a bull, a tiger, a peacock and some birds, all dressed for
// the occasion. Head, jaw and arms move; the rest is one piece.
import * as THREE from 'three';
import { Model } from './model.js';

const HEADS = {
  elephant(h, j) {
    const c = '#8d8fa3';
    const d = '#7c7e93';
    h.ball(0.52, 0, 0.36, 0, c, [1, 1.05, 0.98]).ball(0.3, -0.17, 0.74, 0.02, c, [1, 0.72, 1]).ball(0.3, 0.17, 0.74, 0.02, c, [1, 0.72, 1]);
    for (const s of [-1, 1]) {
      h.ball(0.5, s * 0.72, 0.38, -0.12, d, [1, 1.16, 0.13], [0, s * 0.45, s * -0.12]).ball(0.4, s * 0.72, 0.36, -0.06, '#d9a0a6', [1, 1.16, 0.1], [0, s * 0.45, s * -0.12]);
      h.tube([[s * 0.24, 0.12, 0.4], [s * 0.34, -0.1, 0.66], [s * 0.36, -0.06, 0.9]], 0.07, '#fff4dd', 0.02);
      eye(h, s * 0.22, 0.46, 0.44, 0.075, '#4a2c1a');
      h.box(0.2, 0.045, 0.05, s * 0.23, 0.58, 0.45, '#5f6176', [0, 0, s * -0.2]);
    }
    h.tube([[0, 0.3, 0.46], [0, 0.02, 0.74], [0, -0.38, 0.78], [0.05, -0.68, 0.86], [0.16, -0.72, 1.04]], 0.17, c, 0.075, 30);
    for (let i = 0; i < 6; i++) h.ring(0.15 - i * 0.012, 0.012, 0, 0.02 - i * 0.1, 0.735 + i * 0.012, d, [1.35, 0, 0], Math.PI * 2, 16);
    j.ball(0.26, 0, -0.04, 0.24, d, [1, 0.5, 1]);
    // half-moon spectacles
    h.use('metal');
    for (const s of [-1, 1]) h.ring(0.11, 0.013, s * 0.17, 0.32, 0.62, '#e9b63a', [0, 0, 0]);
    h.box(0.13, 0.02, 0.02, 0, 0.34, 0.63, '#e9b63a').use('matt');
    return { up: 0.9 };
  },
  owl(h, j) {
    const c = '#9a6238';
    h.ball(0.52, 0, 0.36, 0, c, [1.06, 1, 0.92]);
    for (const s of [-1, 1]) {
      h.ball(0.3, s * 0.21, 0.4, 0.3, '#f3dfb8', [1, 1.05, 0.5]);
      h.use('gloss').ball(0.175, s * 0.21, 0.42, 0.42, '#ffb52e', [1, 1, 0.5]).ball(0.095, s * 0.21, 0.42, 0.5, '#1b0f14', [1, 1, 0.4]).ball(0.03, s * 0.24, 0.47, 0.54, '#ffffff').use('matt');
      h.put(new THREE.ConeGeometry(0.13, 0.42, 10), '#7c4a28', s * 0.34, 0.86, 0.02, [0.1, 0, s * -0.42]);
      h.box(0.34, 0.07, 0.09, s * 0.22, 0.67, 0.42, '#6d3f20', [0.1, 0, s * 0.3]);
    }
    h.put(new THREE.ConeGeometry(0.09, 0.24, 8), '#f29a2e', 0, 0.27, 0.56, [2.5, 0, 0]);
    j.put(new THREE.ConeGeometry(0.07, 0.15, 8), '#d97e1c', 0, 0.02, 0.46, [2.0, 0, 0]);
    for (let i = 0; i < 14; i++) h.ball(0.09, Math.sin(i * 0.45) * 0.42, 0.02 + (i % 3) * 0.05, Math.cos(i * 0.45) * 0.36, i % 2 ? '#b77a48' : '#8b5630', [1, 0.7, 0.5]);
    return { up: 0.92 };
  },
  camel(h, j) {
    const c = '#d6a468';
    h.tube([[0, -0.3, -0.16], [0, 0.1, 0.02], [0, 0.6, -0.06]], 0.19, c, 0.2);
    h.ball(0.29, 0, 0.72, 0.04, c, [0.9, 0.9, 1.1]).ball(0.24, 0, 0.62, 0.42, '#e6bd85', [0.92, 0.75, 1.15]).ball(0.13, 0, 0.7, 0.66, '#e6bd85', [1.3, 0.8, 0.8]);
    for (const s of [-1, 1]) {
      h.ball(0.1, s * 0.25, 0.94, -0.1, '#c08c52', [0.7, 1.2, 0.5], [0, 0, s * -0.5]);
      eye(h, s * 0.18, 0.79, 0.23, 0.08, '#3a1f12');
      h.box(0.18, 0.05, 0.12, s * 0.2, 0.88, 0.25, '#a9753f', [0, s * 0.5, s * -0.1]).ball(0.025, s * 0.07, 0.7, 0.77, '#5b3a20');
    }
    for (let i = 0; i < 7; i++) h.ball(0.1, (i % 3 - 1) * 0.12, 1.0 + (i % 2) * 0.05, -0.04 - (i % 4) * 0.05, '#a9753f');
    j.ball(0.19, 0, 0.5, 0.42, '#d9ab70', [0.95, 0.5, 1.2]);
    return { up: 1.08 };
  },
  bull(h, j) {
    const c = '#4a3230';
    h.ball(0.46, 0, 0.36, 0, c, [1.08, 1, 0.95]).ball(0.33, 0, 0.17, 0.36, '#c98f82', [1.12, 0.78, 0.9]);
    for (const s of [-1, 1]) {
      h.tube([[s * 0.32, 0.64, 0.02], [s * 0.66, 0.74, 0.08], [s * 0.78, 1.04, 0.16]], 0.1, '#f2e3c4', 0.025);
      h.ball(0.17, s * 0.52, 0.44, -0.04, '#3a2624', [1.4, 0.55, 0.5], [0, 0, s * -0.25]);
      eye(h, s * 0.2, 0.45, 0.38, 0.08, '#b0261e');
      h.box(0.27, 0.085, 0.09, s * 0.2, 0.575, 0.41, '#1f1312', [0, 0, s * 0.42]).ball(0.06, s * 0.13, 0.2, 0.64, '#4a2320', [1, 0.8, 0.5]);
    }
    h.use('metal').ring(0.1, 0.02, 0, 0.09, 0.66, '#ffcf4a', [0.2, 0, 0]).use('matt');
    for (let i = 0; i < 5; i++) h.ball(0.13, (i - 2) * 0.09, 0.78, 0.1, '#1f1312', [1, 0.7, 1]);
    // a moustache to be proud of
    for (const s of [-1, 1]) h.tube([[s * 0.03, 0.03, 0.66], [s * 0.2, -0.02, 0.62], [s * 0.36, 0.1, 0.5]], 0.05, '#1f1312', 0.015);
    j.ball(0.27, 0, 0.0, 0.32, '#b77c70', [1.05, 0.45, 0.85]);
    return { up: 0.92 };
  },
  tiger(h, j) {
    const c = '#f0892b';
    h.ball(0.47, 0, 0.38, 0, c, [1.08, 0.98, 0.92]);
    for (const s of [-1, 1]) {
      h.ball(0.16, s * 0.35, 0.78, -0.03, c, [1, 1, 0.5]).ball(0.1, s * 0.35, 0.78, 0.04, '#f7d9c0', [1, 1, 0.4]);
      h.ball(0.2, s * 0.14, 0.2, 0.36, '#fff4e2', [1, 0.82, 0.8]).ball(0.24, s * 0.4, 0.2, 0.08, '#fff4e2', [0.7, 1, 0.9]);
      eye(h, s * 0.2, 0.5, 0.37, 0.09, '#7ac74a');
      for (const [a, b, r] of [[0.34, 0.62, 0.6], [0.44, 0.44, 0.2], [0.45, 0.3, -0.1]]) h.box(0.2, 0.05, 0.12, s * a, b, 0.17, '#2b1712', [0, s * 0.7, s * r]);
      for (const k of [-1, 0, 1]) h.cyl(0.006, 0.004, 0.4, s * 0.38, 0.2 + k * 0.05, 0.42, '#fff4e2', [0, 0, 1.57 + k * 0.16]);
    }
    for (const y of [0.68, 0.76, 0.84]) h.box(0.26 - (y - 0.68), 0.04, 0.08, 0, y, 0.33 - (y - 0.68) * 0.9, '#2b1712', [-0.5, 0, 0]);
    h.ball(0.08, 0, 0.3, 0.52, '#c4504e', [1.2, 0.8, 0.8]);
    j.ball(0.2, 0, 0.08, 0.33, '#fff4e2', [1, 0.6, 0.9]);
    return { up: 0.88 };
  },
  peacock(h, j) {
    const c = '#1766c9';
    h.tube([[0, -0.32, -0.05], [0, 0.1, 0.05], [0, 0.56, 0.0]], 0.2, c, 0.13);
    h.use('gloss').ball(0.24, 0, 0.7, 0.05, '#1a78e0', [0.9, 0.95, 1.1]).use('matt');
    for (const s of [-1, 1]) h.ball(0.1, s * 0.15, 0.73, 0.15, '#ffffff', [0.7, 0.7, 0.9]), eye(h, s * 0.19, 0.74, 0.2, 0.05, '#20120f');
    h.put(new THREE.ConeGeometry(0.06, 0.26, 8), '#e8c46a', 0, 0.68, 0.4, [1.62, 0, 0]);
    j.put(new THREE.ConeGeometry(0.045, 0.2, 8), '#c79e44', 0, 0.62, 0.36, [1.7, 0, 0]);
    for (let i = -2; i <= 2; i++) h.cyl(0.008, 0.006, 0.3, i * 0.05, 1.03, -0.02, '#1f9d78', [-0.15, 0, i * -0.2]).ball(0.045, i * 0.11, 1.18, -0.05, '#22c7a0');
    // the fan, behind
    for (let i = -6; i <= 6; i++) {
      const a = i * 0.2;
      for (const [R, k] of [[1.0, 1], [1.45, 1.25]]) {
        const x = Math.sin(a) * R;
        const y = Math.cos(a) * R - 0.2;
        h.ball(0.16 * k, x, y, -0.5, '#1f9d78', [0.8, 1.2, 0.16], [0, 0, -a]).ball(0.1 * k, x, y + 0.02, -0.46, '#e9b63a', [0.8, 1.1, 0.16], [0, 0, -a]).ball(0.065 * k, x, y + 0.03, -0.43, '#1766c9', [0.8, 1, 0.16]);
      }
      h.cyl(0.015, 0.012, 1.5, Math.sin(a) * 0.7, Math.cos(a) * 0.7 - 0.2, -0.52, '#2a7a5a', [0, 0, -a], 5);
    }
    return { up: 1.05 };
  },
  porcupine(h, j) {
    h.ball(0.4, 0, 0.32, 0, '#a87c5a', [1, 0.95, 0.95]).ball(0.22, 0, 0.24, 0.33, '#c79c78', [0.95, 0.8, 1.15]).ball(0.075, 0, 0.3, 0.6, '#2b1712');
    for (const s of [-1, 1]) {
      eye(h, s * 0.17, 0.42, 0.31, 0.1, '#3a1f12');
      h.ball(0.1, s * 0.34, 0.52, 0.04, '#8b6244', [0.8, 1, 0.5]).box(0.18, 0.04, 0.06, s * 0.18, 0.57, 0.33, '#5b3d28', [0, 0, s * -0.4]);
    }
    for (let i = 0; i < 60; i++) {
      const a = i * 2.4;
      const u = i / 60;
      const r = 0.12 + u * 0.4;
      const x = Math.cos(a) * r;
      const y = 0.62 + Math.sin(u * 2.6) * 0.1 - u * 0.36;
      const z = -0.1 - Math.abs(Math.sin(a)) * r * 0.7;
      const L = 0.42 + (i % 4) * 0.07;
      h.put(new THREE.ConeGeometry(0.022, L, 5), i % 3 ? '#4a3426' : '#f6e8d0', x * 1.15, y + 0.14, z - 0.06, [-0.75 - u * 0.5, 0, -x * 1.5]);
    }
    j.ball(0.16, 0, 0.1, 0.33, '#b98d69', [0.95, 0.5, 1]);
    return { up: 0.8 };
  },
};
function eye(h, x, y, z, r, iris) {
  h.use('gloss').ball(r, x, y, z, '#fffaf0', [1, 1.1, 0.6]).ball(r * 0.58, x, y, z + r * 0.42, iris, [1, 1, 0.4]).ball(r * 0.3, x, y, z + r * 0.62, '#120a0c', [1, 1, 0.4]).ball(r * 0.15, x + r * 0.24, y + r * 0.28, z + r * 0.72, '#ffffff').use('matt');
}
const ROBES = {
  judge: { robe: '#7a1230', trim: '#ffcf4a', hand: null, wide: 1.2 },
  lawyer: { robe: '#17151f', trim: '#f4f1ea', hand: null, wide: 1 },
  accused: { robe: '#e7ddc6', trim: '#7a5a3a', hand: '#a87c5a', wide: 0.86 },
};
const SKIN = { elephant: '#8d8fa3', owl: '#8b5630', camel: '#d6a468', bull: '#4a3230', tiger: '#f0892b', peacock: '#1766c9', porcupine: '#a87c5a' };

export function makeAnimal(kind, role = 'lawyer') {
  const R = ROBES[role];
  const w = R.wide;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const b = new Model();
  b.turn([[0.02, 0], [0.62 * w, 0], [0.6 * w, 0.1], [0.5 * w, 0.7], [0.46 * w, 1.05], [0.42 * w, 1.3], [0.2 * w, 1.46], [0.02, 1.47]], 0, 0, 0, R.robe, undefined, 30);
  for (let i = 0; i < 12; i++) b.cyl(0.05, 0.028, 0.98, Math.sin(i * 0.524) * 0.55 * w, 0.5, Math.cos(i * 0.524) * 0.55 * w, i % 2 ? R.robe : new THREE.Color(R.robe).multiplyScalar(0.72).getStyle(), [Math.cos(i * 0.524) * -0.13 * w, 0, Math.sin(i * 0.524) * 0.13 * w], 8);
  b.ring(0.615 * w, 0.03, 0, 0.05, 0, R.trim, [Math.PI / 2, 0, 0]);
  if (role === 'lawyer') {
    // the white bands
    for (const s of [-1, 1]) b.box(0.1, 0.34, 0.03, s * 0.065, 1.13, 0.47, '#fffdf6', [-0.12, 0, s * 0.13]);
    b.ring(0.23, 0.05, 0, 1.42, 0, '#fffdf6', [Math.PI / 2, 0, 0]);
  } else if (role === 'judge') {
    b.ring(0.36, 0.09, 0, 1.38, 0, '#fff4e2', [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) b.box(0.13, 0.95, 0.05, s * 0.13, 0.92, 0.55, R.trim, [-0.14, 0, 0]);
    b.use('metal').ball(0.1, 0, 1.12, 0.6, '#ffcf4a', [1, 1, 0.4]).use('matt');
  } else {
    b.box(0.12, 0.6, 0.04, 0, 1.0, 0.41, '#b03048', [-0.15, 0, 0]).box(0.17, 0.1, 0.06, 0, 1.31, 0.36, '#b03048');
  }
  body.add(b.done());
  const neck = new THREE.Group();
  neck.position.y = 1.44;
  body.add(neck);
  const h = new Model();
  const j = new Model();
  const { up } = HEADS[kind](h, j);
  const head = h.done();
  const jaw = j.done();
  neck.add(head, jaw);
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group();
    a.position.set(s * 0.42 * w, 1.24, 0.03);
    const m = new Model();
    m.tube([[0, 0, 0], [s * 0.1, -0.3, 0.05], [s * 0.05, -0.56, 0.2]], 0.15, R.robe, 0.2);
    m.ring(0.2, 0.028, s * 0.05, -0.57, 0.2, R.trim, [1.15, 0, 0], Math.PI * 2, 18);
    m.ball(0.14, s * 0.05, -0.68, 0.27, R.hand || SKIN[kind], [0.9, 1, 1]);
    a.add(m.done());
    body.add(a);
    return a;
  });
  const A = {
    kind, role, root, body, head: neck, jaw, arms, up, talking: 0, mad: 0, voice: 1, name: '',
    shades: null,
    // dark glasses nobody asked for
    glasses(on = true) {
      if (!A.shades) {
        const g = new Model().use('gloss');
        for (const s of [-1, 1]) g.box(0.32, 0.2, 0.05, s * 0.19, 0, 0, '#141018', [0, 0, s * -0.06], 0.07);
        g.box(0.12, 0.045, 0.04, 0, 0.05, 0, '#141018');
        for (const s of [-1, 1]) g.box(0.03, 0.04, 0.5, s * 0.36, 0.05, -0.24, '#141018', [0, s * 0.1, 0]);
        A.shades = g.done();
        A.shades.position.set(0, { elephant: 0.47, owl: 0.43, camel: 0.8, bull: 0.46, tiger: 0.51, peacock: 0.75, porcupine: 0.43 }[kind], { elephant: 0.52, owl: 0.55, camel: 0.36, bull: 0.48, tiger: 0.47, peacock: 0.32, porcupine: 0.43 }[kind]);
        neck.add(A.shades);
      }
      A.shades.visible = on;
    },
    update(t, dt) {
      const on = A.talking ? 1 : 0;
      A.k = (A.k || 0) + (on - (A.k || 0)) * Math.min(1, dt * 9);
      const s = A.seed ??= Math.random() * 9;
      const chat = A.k * Math.max(0, Math.sin(t * 15 + s) * 0.6 + Math.sin(t * 23.7) * 0.4);
      jaw.rotation.x = chat * 0.34;
      jaw.position.y = -chat * 0.05;
      body.scale.y = 1 + Math.sin(t * 1.7 + s) * 0.008;
      neck.rotation.x = Math.sin(t * 1.1 + s) * 0.03 + A.k * Math.sin(t * 5.2) * 0.07;
      neck.rotation.z = Math.sin(t * 0.7 + s) * 0.03 + A.k * Math.sin(t * 3.1) * 0.06;
      neck.rotation.y = (A.look || 0) + Math.sin(t * 0.5 + s) * 0.08;
      arms[0].rotation.x = -0.15 - A.k * (0.5 + Math.sin(t * 4.4) * 0.35) - A.mad * 1.1;
      arms[1].rotation.x = -0.15 - A.k * (0.7 + Math.sin(t * 5.1 + 1) * 0.45) - A.mad * (1.4 + Math.sin(t * 13) * 0.5);
      body.rotation.z = Math.sin(t * 0.9 + s) * 0.012;
    },
    talk: (on) => (A.talking = on),
  };
  return A;
}

export function makeBird(i = 0) {
  const c = ['#ff6f91', '#ffd34d', '#4fd1c5', '#7fa8ff', '#a6e05a'][i % 5];
  const m = new Model();
  m.ball(0.17, 0, 0.17, 0, c, [1, 1, 1.15]).ball(0.12, 0, 0.35, 0.09, c).put(new THREE.ConeGeometry(0.035, 0.11, 6), '#ff9a1f', 0, 0.34, 0.24, [1.57, 0, 0]);
  for (const s of [-1, 1]) m.ball(0.024, s * 0.06, 0.38, 0.18, '#1b0f14').ball(0.12, s * 0.15, 0.18, -0.02, c, [0.3, 0.8, 1.2], [0.3, 0, 0]);
  m.box(0.1, 0.03, 0.2, 0, 0.18, -0.24, c, [0.4, 0, 0]).box(0.05, 0.13, 0.02, 0, 0.17, 0.2, '#2b3a67');
  const g = m.done();
  return g;
}

// ---------- the street's own ----------
export function makeDog(i = 0) {
  const c = ['#c98a4b', '#e8dcc6', '#6a4a36'][i % 3];
  const root = new THREE.Group();
  const m = new Model();
  m.ball(0.17, 0, 0.5, 0.2, c, [1, 1.05, 1.1]).ball(0.15, 0, 0.5, -0.18, c, [0.95, 1, 1.2]).cyl(0.145, 0.15, 0.36, 0, 0.5, 0, c, [1.57, 0, 0]);
  m.tube([[0, 0.55, -0.32], [0, 0.72, -0.44], [0, 0.86, -0.36]], 0.04, c, 0.02, 10);
  root.add(m.done());
  const h = new Model();
  h.ball(0.14, 0, 0, 0, c).ball(0.08, 0, -0.04, 0.15, i % 3 === 2 ? '#c98a4b' : '#f3e5cc', [0.9, 0.8, 1.3]).ball(0.032, 0, -0.01, 0.25, '#1b0f14');
  for (const s of [-1, 1]) h.ball(0.022, s * 0.06, 0.04, 0.12, '#1b0f14').put(new THREE.ConeGeometry(0.055, 0.15, 6), c, s * 0.09, 0.14, -0.02, [0, 0, s * -0.4]);
  const head = h.done();
  head.position.set(0, 0.72, 0.36);
  root.add(head);
  const legs = [[-0.09, 0.2], [0.09, 0.2], [-0.09, -0.24], [0.09, -0.24]].map(([x, z]) => {
    const l = new Model().cyl(0.032, 0.045, 0.42, 0, -0.2, 0, c, undefined, 8).ball(0.045, 0, -0.42, 0.02, c, [1, 0.6, 1.3]).done();
    l.position.set(x, 0.44, z);
    root.add(l);
    return l;
  });
  return {
    root, x: 0, z: 0, y: 0, h: 0, v: 0,
    update(t) {
      const run = Math.min(1, this.v / 7);
      const p = t * (6 + this.v * 1.5);
      legs.forEach((l, k) => (l.rotation.x = Math.sin(p + (k < 2 ? 0 : 2.4) + (k % 2) * 0.6) * (0.1 + run * 0.95) * Math.min(1, this.v)));
      root.position.set(this.x, this.y + Math.abs(Math.sin(p)) * 0.09 * run, this.z);
      root.rotation.set(Math.sin(p) * 0.07 * run, this.h, 0);
      head.rotation.x = Math.sin(p * 0.5) * 0.12 - (this.bark ? Math.max(0, Math.sin(t * 22)) * 0.35 : 0);
    },
  };
}
export function makeCow() {
  const root = new THREE.Group();
  const c = '#f4ecdf';
  const m = new Model();
  m.ball(0.46, 0, 1.12, 0.42, c, [0.95, 1, 1.05]).ball(0.5, 0, 1.12, -0.45, c, [0.98, 1, 1.05]).cyl(0.45, 0.47, 0.9, 0, 1.12, 0, c, [1.57, 0, 0]).ball(0.27, 0, 1.6, 0.42, c, [0.8, 0.8, 1]);
  m.ball(0.3, 0.3, 1.2, -0.3, '#b9774e', [0.6, 0.8, 1]).ball(0.26, -0.32, 1.1, 0.2, '#b9774e', [0.5, 0.9, 1]);
  for (const [x, z] of [[-0.24, 0.5], [0.24, 0.5], [-0.24, -0.6], [0.24, -0.6]]) m.cyl(0.08, 0.13, 0.8, x, 0.42, z, c, undefined, 10).cyl(0.1, 0.095, 0.13, x, 0.065, z, '#4a3230', undefined, 10);
  m.tube([[0, 1.35, -0.95], [0, 1.0, -1.08], [0, 0.6, -1.04]], 0.035, c, 0.03, 10).ball(0.08, 0, 0.55, -1.04, '#4a3230', [0.8, 1.6, 0.8]);
  m.box(0.98, 0.04, 0.9, 0, 1.585, -0.12, '#e2407a').box(1.0, 0.05, 0.1, 0, 1.6, 0.32, '#ffcf4a').box(1.0, 0.05, 0.1, 0, 1.6, -0.55, '#ffcf4a');
  root.add(m.done());
  const h = new Model();
  h.tube([[0, -0.26, -0.3], [0, 0, 0]], 0.24, c, 0.19, 8).ball(0.23, 0, 0.05, 0.1, c, [0.95, 1, 1.1]).ball(0.17, 0, -0.06, 0.34, '#e7b3a4', [1, 0.8, 1]);
  for (const s of [-1, 1]) {
    h.tube([[s * 0.12, 0.22, 0.02], [s * 0.26, 0.38, 0], [s * 0.22, 0.58, 0.05]], 0.045, s > 0 ? '#22a7c0' : '#e2407a', 0.015, 10).ball(0.1, s * 0.3, 0.1, -0.02, '#e7cfc0', [1.4, 0.5, 0.5], [0, 0, s * -0.3]);
    h.ball(0.035, s * 0.16, 0.12, 0.26, '#1b0f14').ball(0.022, s * 0.06, -0.03, 0.5, '#8a4a44');
  }
  for (let i = 0; i < 12; i++) h.ball(0.055, Math.sin(i * 0.524) * 0.27, -0.24 - Math.cos(i * 0.524) * 0.06, -0.16 + Math.cos(i * 0.524) * 0.24, i % 2 ? '#ff9a1f' : '#ffcf4a');
  const head = h.done();
  head.position.set(0, 1.5, 1.05);
  root.add(head);
  return { root, update: (t) => ((head.rotation.y = Math.sin(t * 0.5) * 0.4), (head.rotation.x = 0.1 + Math.sin(t * 2.1) * 0.05)) };
}
