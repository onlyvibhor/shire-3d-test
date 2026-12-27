// What stands in the street of each world, over and above the stalls and benches they all share.
import * as THREE from 'three';
import { matt, metal, stone, neon } from './build.js';
import { rosePart } from '../rose.js';
import { worldFor, leafy, hanging } from './worlds.js';
import { petals, lineDome } from './towers.js';

const TAU = Math.PI * 2;
const torus = (B, m, R, t, x, y, z, F, seg = 28, flat = true) => {
  const g = new THREE.TorusGeometry(R, t, 5, seg);
  if (flat) g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  B.put(m, g, F);
};

// ---------- cyberpunk ----------
// a tall slab of light with bars that read like writing
function totem(s, r, i) {
  const B = s.B;
  const c = worldFor('ai').lights;
  B.box(metal('#2d2a4a'), 1.3, 0.3, 0.8, 0, 0, 0, s.F);
  B.box(metal('#201d36'), 1, 4.4, 0.34, 0, 0.3, 0, s.F);
  for (const e of [-1, 1]) {
    B.box(neon(c[i % 5]), 0.05, 4.4, 0.05, e * 0.52, 0.3, 0.17, s.F);
    B.box(neon(c[(i + 1) % 5]), 0.05, 4.4, 0.05, e * 0.52, 0.3, -0.17, s.F);
    for (let k = 0; k < 9; k++) B.box(neon(c[(i + (k > 5 ? 1 : 0)) % 5]), 0.25 + ((k * 7 + i * 3) % 5) * 0.11, 0.16, 0.02, 0, 0.9 + k * 0.4, e * 0.18, s.F);
  }
  s.post(0.55, 0, 0, 4.7, 0);
}
// a counter with steam and paper lamps, three stools
function noodles(s, r, i) {
  s.breakable('stall', 7, 2, () => {
    const B = s.B;
    const c = worldFor('social').lights;
    s.box(metal('#2d2a4a'), 3.2, 1.02, 0.7, 0, 0, 0.3);
    B.box(metal('#c07a48'), 3.4, 0.07, 0.95, 0, 1.02, 0.34, s.F);
    B.box(neon(c[i % 5]), 3.2, 0.05, 0.03, 0, 0.8, 0.67, s.F);
    for (const x of [-1.6, 1.6]) for (const z of [-1, 0.9]) B.box(metal('#5a5480'), 0.09, 2.8, 0.09, x, 0, z, s.F);
    B.box(metal('#2d2a4a'), 3.7, 0.14, 2.6, 0, 2.8, 0, s.F);
    for (const e of [-1, 1]) B.box(neon(c[(i + 1) % 5]), 3.72, 0.06, 0.05, 0, 2.84, e * 1.31, s.F);
    for (let k = 0; k < 4; k++) {
      B.ball(neon(k % 2 ? '#ff5a3c' : '#ffb23c'), 0.2, -1.2 + k * 0.8, 2.42, 1.05, s.F, false, 1.2);
      B.cyl(metal('#7f86a8'), 0.12, 0.18, 0.14, -1.1 + k * 0.7, 1.09, 0.3, s.F, 10);
    }
    for (let k = 0; k < 3; k++) B.cyl(metal('#5a5480'), 0.2, 0.2, 0.62, -1 + k, 0, 1.35, s.F, 8), B.cyl(neon(c[(i + k) % 5]), 0.22, 0.22, 0.04, -1 + k, 0.62, 1.35, s.F, 8);
    B.box(metal('#201d36'), 3.2, 1.6, 0.3, 0, 1.1, -1, s.F);
    for (let k = 0; k < 8; k++) B.box(neon(c[k % 5]), 0.2, 0.18 + ((k * 3 + i) % 4) * 0.1, 0.02, -1.25 + k * 0.36, 1.8, -0.84, s.F);
    s.block(3.3, 2, 0, 0, 1.2, 0);
    s.npc(0, 0, -0.45, 0, i % 2 ? 'talk' : 'wave', { role: 'Noodle counter', lines: ['Hot, sour, and faster than your render.', 'Sit. The rain’s only light tonight.', 'Everyone from the towers eats here. Everyone.'] });
    s.act(0, 0, 1.7, { kind: 'food', verb: 'Try', label: 'a bowl of ker sangri noodles', r: 1.7 });
  }, { cloth: '#ff4f9e', food: true });
}
// an arch of light across a road: `half` clear each way
export function lightArch(B, F, half, i, key) {
  const c = worldFor(key).lights;
  const H = 8;
  for (const e of [-1, 1]) {
    B.box(metal('#2d2a4a'), 0.5, H, 0.7, e * (half + 0.35), 0, 0, F);
    B.box(metal('#5a5480'), 0.8, 0.5, 1.1, e * (half + 0.35), 0, 0, F);
    for (const z of [-0.37, 0.37]) B.box(neon(c[i % 5]), 0.07, H - 0.4, 0.05, e * (half + 0.08), 0.5, z, F);
  }
  // cusped, as every arch in the city is
  let p = null;
  const n = 45;
  for (let k = 0; k <= n; k++) {
    const a = Math.PI - (k / n) * Math.PI;
    const m = 1 - 0.05 * (1 - Math.abs(Math.sin(a * 4.5)));
    const q = [Math.cos(a) * (half + 0.3) * m, H - 2.6 + Math.sin(a) * 3.6 * m];
    if (p) {
      for (const z of [-0.37, 0.37]) B.bar(neon(c[i % 5]), [...p, z], [...q, z], 0.05, F, 5);
      if (k % 5 === 0) B.bar(metal('#5a5480'), [...q, -0.4], [...q, 0.4], 0.07, F, 5);
    }
    p = q;
  }
  B.box(metal('#2d2a4a'), half * 2 + 1.6, 0.4, 0.8, 0, H + 0.9, 0, F);
  for (const z of [-0.42, 0.42]) B.box(neon(c[(i + 1) % 5]), half * 2 + 1.4, 0.06, 0.04, 0, H + 1.05, z, F);
}
// a ring of light over a pool of it
function holoPit(s, r, i) {
  const B = s.B;
  const c = worldFor('ai').lights;
  B.cyl(metal('#201d36'), 3, 2.8, 0.45, 0, 0, 0, s.F, 6);
  B.cyl(neon(c[(i + 1) % 5]), 2.2, 2.2, 0.03, 0, 0.45, 0, s.F, 6);
  B.cyl(metal('#3a3560'), 1.9, 1.9, 0.06, 0, 0.46, 0, s.F, 6);
  s.post(2.7, 0, 0, 0.5, 0);
  lineDome(B, s.F, 1.7, 0.4, c[i % 5], c[(i + 1) % 5], 0.7);
}

// ---------- solarpunk ----------
// a tree made for shade and power: ribs that open into a crown of solar petals, planted up its trunk
export function superTree(s, H = 12, R = 4.6) {
  const B = s.B;
  const rib = matt('#c98f5a');
  B.cyl(stone('#fff6e6'), 1.5, 1.3, 0.55, 0, 0, 0, s.F, 14);
  B.cyl(matt('#4f8a3f'), 1.15, 1.15, 0.1, 0, 0.52, 0, s.F, 14);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    let p = null;
    for (let j = 0; j <= 9; j++) {
      const u = j / 9;
      const q = 0.75 - 0.3 * Math.sin(u * 2.4) + Math.max(0, u - 0.62) ** 1.6 * R * 4.4;
      const b = a + u * 0.7;
      const P = [Math.cos(b) * q, 0.5 + u * H, Math.sin(b) * q];
      if (p) B.bar(rib, p, P, 0.1 - u * 0.045, s.F, 5);
      p = P;
    }
  }
  for (let k = 0; k < 26; k++) rosePart(B, k % 3 ? 'planter' : 'bougain', Math.cos(k * 2.4) * 0.5, 1 + k * H * 0.021, Math.sin(k * 2.4) * 0.5, Math.PI / 2 - k * 2.4, 0.9, s.F);
  petals(B, s.F, 0, H + 0.45, 0, R * 0.78, 11, 0.32, 1.35);
  torus(B, neon('#ffe08a'), R * 0.5, 0.05, 0, H - 0.6, 0, s.F, 40);
  B.cyl(neon('#ffe9b0'), 0.35, 0.6, 0.3, 0, H * 0.92, 0, s.F, 10);
  s.post(1.2, 0, 0, H * 0.7, 0);
}
function beds(s, r, i) {
  const B = s.B;
  for (const e of [-0.75, 0.75]) {
    s.box(matt('#b87a42'), 2.8, 0.5, 1, 0, 0, e);
    B.box(matt('#5a3f2c'), 2.6, 0.04, 0.8, 0, 0.5, e, s.F);
    for (let k = 0; k < 6; k++) {
      leafy(B, -1.1 + k * 0.44, 0.5, e, s.F, 0.42 + ((k + i) % 3) * 0.12, k + i);
      if ((k + i) % 2) B.bead(matt(['#e8453c', '#ffb52e', '#7a4aa0'][(k + i) % 3]), 0.09, -1 + k * 0.44, 0.74, e + 0.2, s.F);
    }
  }
}
function lilies(s, r, i) {
  const B = s.B;
  B.cyl(stone('#fff6e6'), 1.5, 1.4, 0.42, 0, 0, 0, s.F, 18);
  B.cyl(matt('#3f9fa0'), 1.24, 1.24, 0.03, 0, 0.42, 0, s.F, 18);
  for (let k = 0; k < 6; k++) {
    const a = k * 1.1 + i;
    const q = 0.35 + (k % 3) * 0.32;
    B.cyl(matt('#5fae4c'), 0.24, 0.24, 0.02, Math.cos(a) * q, 0.45, Math.sin(a) * q, s.F, 9);
    if (k % 2) B.cyl(matt('#ff9ec4'), 0.03, 0.13, 0.14, Math.cos(a) * q, 0.47, Math.sin(a) * q, s.F, 7);
  }
  s.post(1.4, 0, 0, 0.45, 0);
}
function windmill(s, r, i) {
  s.B.cyl(stone('#fff6e6'), 0.7, 0.55, 0.5, 0, 0, 0, s.F, 10);
  (s.B.spinners ||= []).push({ m: s.F.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.4, 0)), k: 1.7 });
  s.post(0.55, 0, 0, 5, 0);
}
// a timber pergola across a road, grown over
export function pergola(B, F, half, i) {
  const H = 6.8;
  const wood = matt('#b87a42');
  for (const e of [-1, 1]) for (const z of [-1.1, 1.1]) {
    B.box(wood, 0.32, H, 0.32, e * (half + 0.3), 0, z, F);
    B.box(stone('#fff6e6'), 0.6, 0.5, 0.6, e * (half + 0.3), 0, z, F);
  }
  for (const z of [-1.1, 1.1]) {
    let p = null;
    for (let k = 0; k <= 12; k++) {
      const u = (k / 12) * 2 - 1;
      const q = [u * (half + 0.5), H + (1 - u * u) * 1.7, z];
      if (p) B.bar(wood, p, q, 0.17, F, 6);
      p = q;
    }
  }
  for (let k = 0; k <= 14; k++) {
    const u = (k / 14) * 2 - 1;
    const y = H + (1 - u * u) * 1.7;
    B.box(wood, 0.12, 0.14, 3, u * (half + 0.4), y + 0.1, 0, F);
    if (k % 2) rosePart(B, k % 4 === 1 ? 'bougain' : 'planter', u * (half + 0.4), y + 0.2, 0.2, 0, 1.35, F);
    if (k % 3 === 1) hanging(B, u * half, y, (k % 2 ? 1 : -1) * 0.7, F, k + i, 1.25);
  }
}

// ---------- Amer and Nahargarh ----------
// a pierced screen of ivory stone to stand behind, with a bench along it
function screen(s, r, i) {
  const B = s.B;
  const m = stone('#ffe9c8');
  s.box(m, 3, 0.45, 0.8, 0, 0, 0);
  for (const x of [-1.45, 1.45]) B.box(m, 0.22, 2.7, 0.24, x, 0.45, -0.2, s.F);
  B.box(m, 3.2, 0.2, 0.4, 0, 2.9, -0.2, s.F);
  for (let a = 0; a < 6; a++) for (let b = 0; b < 5; b++) {
    const g = new THREE.TorusGeometry(0.2, 0.045, 4, 6);
    g.rotateZ((a + b) % 2 ? 0.52 : 0);
    g.translate(-1.12 + a * 0.45, 0.72 + b * 0.46, -0.2);
    B.put(m, g, s.F);
  }
  rosePart(B, 'cupola', 0, 3.1, -0.2, 0, 0.55, s.F);
  s.block(3, 0.3, 0, 0.4, 3, -0.2);
  s.seat(0, 0, 0.3, 0, 0.46);
}
// a brass urn of marigolds on a plinth
function urn(s, r, i) {
  const B = s.B;
  B.cyl(stone('#ffe9c8'), 0.75, 0.62, 0.9, 0, 0, 0, s.F, 8);
  B.cyl(metal('#d8a54a'), 0.3, 0.72, 0.7, 0, 0.9, 0, s.F, 14);
  for (let k = 0; k < 16; k++) B.bead(matt(['#ffb52e', '#ff7a2e', '#ffd34d'][k % 3]), 0.2, Math.cos(k * 2.4) * 0.09 * Math.sqrt(k) * 1.7, 1.75 - k * 0.012, Math.sin(k * 2.4) * 0.09 * Math.sqrt(k) * 1.7, s.F);
  s.post(0.7, 0, 0, 1.7, 0);
}
// a tower of lamps, lit every evening
function lampTower(s, r, i) {
  const B = s.B;
  const m = stone('#e8b468');
  B.cyl(m, 0.85, 0.75, 0.6, 0, 0, 0, s.F, 8);
  B.cyl(m, 0.55, 0.26, 4.2, 0, 0.6, 0, s.F, 8);
  for (let k = 0; k < 6; k++) for (let a = 0; a < 8; a++) {
    const R = 0.62 - k * 0.055;
    const [x, z] = [Math.cos(a * 0.785) * R, Math.sin(a * 0.785) * R];
    B.cyl(m, 0.05, 0.12, 0.08, x, 1.15 + k * 0.58, z, s.F, 6);
    B.bead(neon('#ffb648'), 0.055, x, 1.29 + k * 0.58, z, s.F);
  }
  B.cyl(metal('#d8a54a'), 0.3, 0.02, 0.6, 0, 4.8, 0, s.F, 8);
  s.post(0.7, 0, 0, 5, 0);
}
function pots(s, r, i) {
  s.breakable('stall', 5, 1.6, () => {
    const B = s.B;
    B.box(matt('#c9a26a'), 2.8, 0.05, 1.8, 0, 0.01, 0, s.F);
    for (let k = 0; k < 14; k++) {
      const [x, z, y] = k < 8 ? [-1 + (k % 4) * 0.66, -0.45 + Math.floor(k / 4) * 0.7, 0.04] : k < 12 ? [-0.7 + (k - 8) * 0.5, -0.1, 0.55] : [-0.3 + (k - 12) * 0.6, -0.1, 1.05];
      const c = matt(['#c9653c', '#b5502e', '#2f5a98', '#e0a040'][(k + i) % 4]);
      const R = 0.27;
      B.ball(c, R, x, y + R, z, s.F, false, 0.95);
      B.cyl(c, R * 0.5, R * 0.68, 0.12, x, y + R * 1.75, z, s.F, 10);
    }
    s.block(2.5, 1.3, 0, 0, 1, 0);
    s.npc(1.5, 0, -0.3, 0.3, 'sit', { chair: false, role: 'Potter', lines: ['Blue ones are from the city. Red ones are from the river.', 'Tap it. If it rings, it’s ready.'] });
  }, { cloth: '#c9653c' });
}
// garlands and little flags across a road
export function garlands(B, F, half, i, y = 7.4) {
  const cs = ['#ffb52e', '#ff7a2e', '#ff4f7a', '#ffd34d'];
  for (const e of [-1, 1]) {
    B.cyl(metal('#8a6238'), 0.09, 0.06, y + 0.4, e * (half + 0.3), 0, 0, F, 6);
    B.bead(metal('#d8a54a'), 0.16, e * (half + 0.3), y + 0.5, 0, F);
  }
  const n = 22;
  for (let k = 0; k <= n; k++) {
    const u = (k / n) * 2 - 1;
    const h = y - (1 - u * u) * 1;
    B.bead(matt(cs[k % 2]), 0.17, u * (half + 0.3), h, 0, F);
    if (k % 2) continue;
    if (i % 2) for (let j = 1; j < 4; j++) B.bead(matt(cs[(k / 2 + j) % 2 ? 1 : 3]), 0.13, u * (half + 0.3), h - j * 0.26, 0, F);
    else {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.34, 0, 0, 0, -0.8, 0, 0.34, 0, 0, 0.34, 0, 0, 0, -0.8, 0, -0.34, 0, 0], 3));
      g.computeVertexNormals();
      g.translate(u * (half + 0.3), h, 0);
      B.put(matt(cs[(k / 2) % 4]), g, F);
    }
  }
}
// eight-sided pool with a chhatri standing in it
function waterPavilion(s, r, i) {
  const B = s.B;
  B.cyl(stone('#ffe9c8'), 3, 3, 0.5, 0, 0, 0, s.F, 8);
  B.cyl(neon('#3fbcc8'), 2.7, 2.7, 0.03, 0, 0.5, 0, s.F, 8);
  rosePart(B, 'chhatri', 0, 0.5, 0, 0, 0.8, s.F);
  for (let k = 0; k < 8; k++) urnSmall(B, s.F, Math.cos(k * 0.785 + 0.39) * 2.85, Math.sin(k * 0.785 + 0.39) * 2.85, k);
  s.post(2.9, 0, 0, 0.6, 0);
}
const urnSmall = (B, F, x, z, k) => (B.cyl(metal('#d8a54a'), 0.1, 0.22, 0.22, x, 0.5, z, F, 8), B.bead(matt(k % 2 ? '#ffb52e' : '#ff7a2e'), 0.2, x, 0.82, z, F));

// what each world adds: [what, how much room it needs]
export const KINDS = {
  cyber: [[totem, 0.9], [noodles, 1.75], [totem, 0.9]],
  solar: [[beds, 1.7], [lilies, 1.5], [windmill, 0.9]],
  amer: [[screen, 1.6], [urn, 0.9], [urn, 0.9]],
  nahar: [[lampTower, 1], [pots, 1.7], [urn, 0.9]],
};
export const CENTRE = {
  cyber: holoPit,
  solar: (s, r, i) => superTree(s, 10.5 + (i % 3) * 2, 4.4),
  amer: waterPavilion,
  nahar: (s, r, i) => (lampTower(s, r, i), urn(s.sub(-2, 0, 1), r, i), urn(s.sub(2, 0, 1), r, i)),
};
