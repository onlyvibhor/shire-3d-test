// Two old places: a rampart round the top of the hill, with painted suites looking over the city (after
// Nahargarh), and a mirror palace with its garden beside the Awards (after Amer).
import * as THREE from 'three';
import { NODES, NODE_Y } from './plan.js';
import { addFloor, addPost, addWall } from './phys.js';
import { matt, metal, stone, neon, tint, M, text, sign } from './build.js';
import { Site } from './site.js';
import { rosePart } from '../rose.js';
import { skin, worldFor, lineRoom, sheet } from './worlds.js';

const TAU = Math.PI * 2;
// a rounded merlon, as along the top of every fort in Rajasthan
const merlon = (w, h, d) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h * 0.5);
  s.quadraticCurveTo(-w / 2, h * 0.85, 0, h);
  s.quadraticCurveTo(w / 2, h * 0.85, w / 2, h * 0.5);
  s.lineTo(w / 2, 0);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -d / 2);
};

export function hillFort(C) {
  const { B } = C;
  const W = worldFor('grofers');
  const was = B.hue;
  B.hue = W.hue;
  const [cx, cz] = NODES.hilltop;
  const y = NODE_Y.hilltop + 0.02;
  const rock = tint(M.rampart, '#ffffff', 1.25);
  const lime = tint(M.nahar, '#ffffff', 1.1);
  const pale = stone(W.pale);
  const R = 32;
  const N = 11;
  const TOP = 4.4;
  const T = 3.2; // how thick the wall is: room for two to pass
  // the road comes in from the west; the sides are laid out from there
  const at = (k) => Math.PI + ((k + 0.5) / N) * TAU;
  const corner = (k) => [cx + Math.cos(at(k)) * R, cz + Math.sin(at(k)) * R];
  const drop = 5.5; // (its foot goes down past the slope)
  const SUITE = 6;
  for (let k = 0; k < N; k++) {
    const [ax, az] = corner(k);
    // a round bastion at every corner
    const s = new Site(C, ax, az, Math.atan2(cx - ax, cz - az), y);
    const r = 2.7;
    B.cyl(rock, r + 0.7, r, TOP + drop, 0, -drop, 0, s.F, 18);
    B.cyl(pale, r + 0.16, r + 0.16, 0.22, 0, TOP - 0.5, 0, s.F, 18);
    B.cyl(stone(W.floor), r - 0.02, r - 0.02, 0.1, 0, TOP - 0.03, 0, s.F, 18);
    addFloor(ax, az, r * 1.8, r * 1.8, s.yaw, y + TOP + 0.07);
    addPost(ax, az, r + 0.2, y - drop, y + TOP - 0.25);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i - 3) * 0.42;
      const g = merlon(0.86, 1.25, 0.42);
      g.rotateY(a);
      g.translate(Math.sin(a) * (r - 0.24), TOP + 0.06, Math.cos(a) * (r - 0.24));
      B.put(rock, g, s.F);
    }
    for (const a of [-0.9, -0.3, 0.3, 0.9]) s.block(1.7, 0.4, Math.sin(Math.PI + a) * (r - 0.24), TOP, TOP + 1.1, Math.cos(Math.PI + a) * (r - 0.24), Math.PI + a);
    if (k % 2) {
      // a flag, or a chhatri to sit under
      B.cyl(metal('#8a6238'), 0.07, 0.05, 6.4, 0, TOP, 0, s.F, 6);
      const f = new THREE.Shape([[0, 0], [2.2, -0.5], [0, -1.1]].map(([p, q]) => new THREE.Vector2(p, q)));
      const g = new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: false });
      g.translate(0.05, TOP + 6.2, 0);
      B.put(matt(['#ff9a3c', '#ff4f7a', '#ffd34d'][k % 3]), g, s.F, false);
      s.post(0.12, 0, TOP, TOP + 5, 0);
    } else if (k !== 0 && k !== N - 1) rosePart(B, 'chhatri', 0, TOP + 0.05, 0, 0, 0.62, s.F);
    if (k === N - 1) continue;
    // the wall to the next corner
    const [bx, bz] = corner(k + 1);
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    const L = Math.hypot(bx - ax, bz - az);
    // (+z looks into the fort)
    const q = new Site(C, mx, mz, Math.atan2(cx - mx, cz - mz), y);
    B.box(rock, L - 2, TOP + drop - 0.12, T, 0, -drop, 0, q.F);
    B.box(stone(W.floor), L - 2, 0.12, T - 0.2, 0, TOP - 0.12, 0, q.F);
    B.box(pale, L - 2, 0.2, T + 0.24, 0, TOP - 0.52, 0, q.F);
    addFloor(mx, mz, L, T, q.yaw, y + TOP);
    addWall(mx, mz, L - 1, T, q.yaw, y - drop, y + TOP - 0.3);
    const n = Math.round((L - 5.6) / 1.35);
    for (let i = 0; i < n; i++) {
      const g = merlon(0.95, 1.25, 0.42);
      g.translate((i - (n - 1) / 2) * 1.35, TOP, -T / 2 + 0.24);
      B.put(rock, g, q.F);
    }
    B.box(rock, L - 4.6, 0.42, 0.4, 0, TOP, -T / 2 + 0.24, q.F);
    q.block(L - 4, 0.42, 0, TOP, TOP + 1.1, -T / 2 + 0.24);
    // niches for lamps along the inside
    if (k !== SUITE && k !== SUITE - 1) for (let i = -2; i <= 2; i++) {
      const sh = new THREE.Shape([[-0.32, 0], [0.32, 0], [0.32, 0.6], [0, 1], [-0.32, 0.6]].map(([p, w]) => new THREE.Vector2(p, w)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false });
      g.translate(i * 2.6, 1.7, T / 2);
      B.put(matt('#5a2f22'), g, q.F);
      B.cyl(neon('#ffb648'), 0.09, 0.03, 0.2, i * 2.6, 1.76, T / 2 + 0.09, q.F, 6);
    }
    if (k === 1 || k === N - 3) {
      // a flight up to the walk
      q.stairs(stone(W.stone), 2, 8, TOP, -0.6, 0, T / 2 + 1, Math.PI / 2);
      q.slab(stone(W.floor), 2, 2.04, 4.4, TOP, T / 2 + 1, TOP);
      q.block(1.9, 1.9, 4.4, 0, TOP - 0.3, T / 2 + 1);
      q.rail(3.4, T / 2 + 2, 5.4, T / 2 + 2, TOP);
      q.rail(5.4, T / 2, 5.4, T / 2 + 2, TOP);
    } else if (k !== SUITE) B.box(rock, L - 5.2, 0.4, 0.3, 0, TOP, T / 2 - 0.16, q.F);
    if (k === SUITE) suite(C, q, L, T, TOP, W, lime, pale);
  }
  // the gate over the road: two drums and an arch between
  {
    const [x, z] = [cx - R * Math.cos(Math.PI / N), cz];
    const s = new Site(C, x, z, -Math.PI / 2, y);
    const half = 7.4;
    const sh = new THREE.Shape([[-half - 0.6, 7.4], [-half - 0.6, 11.4], [half + 0.6, 11.4], [half + 0.6, 7.4]].map(([p, q]) => new THREE.Vector2(p, q)));
    // (the arch's own curve, cusped)
    for (let i = 40; i >= 0; i--) {
      const a = (i / 40) * Math.PI;
      const c = 1 - 0.05 * (1 - Math.abs(Math.sin(a * 5)));
      sh.lineTo(Math.cos(Math.PI - a) * half * -1 * c, 5.2 + Math.sin(a) * 4.6 * c);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 2.2, bevelEnabled: false });
    g.translate(0, 0, -1.1);
    B.put(lime, g, s.F);
    B.box(pale, half * 2 + 2, 0.26, 2.9, 0, 11.4, 0, s.F);
    for (const e of [-1, 1]) {
      B.cyl(rock, 2, 1.7, 12.6 + drop, e * (half + 1.7), -drop, 0, s.F, 16);
      B.cyl(pale, 1.95, 1.95, 0.24, e * (half + 1.7), 12.6, 0, s.F, 16);
      rosePart(B, 'cupola', e * (half + 1.7), 12.8, 0, 0, 1.7, s.F);
      s.post(2.1, e * (half + 1.7), -drop, 12, 0);
      sign(B, text('Hilltop fort', { fg: '#5a2a1c', bg: '#ffe9bf', glow: false }), 1, 0, 10.7, e * 1.13, s.F, { yaw: e > 0 ? 0 : Math.PI, max: 7 });
    }
    for (let i = -4; i <= 4; i++) {
      const m = merlon(1, 1.3, 0.5);
      m.translate(i * 1.75, 11.66, 0);
      B.put(rock, m, s.F);
    }
  }
  // in the yard: a stepped tank, an old gun, somebody who knows the view
  {
    const a = at(3.6);
    const s = new Site(C, cx + Math.cos(a) * 27.4, cz + Math.sin(a) * 27.4, Math.atan2(-Math.cos(a), -Math.sin(a)), y);
    for (let i = 0; i < 3; i++) s.box(stone(i % 2 ? W.floor : W.pale), 7 - i * 1.1, 0.24, 4.6 - i * 1, 0, i * 0.24, 0);
    B.box(neon('#3fc8c0'), 4, 0.03, 1.8, 0, 0.72, 0, s.F);
    const b = at(4.9); // (clear of the stairs)
    const g = new Site(C, cx + Math.cos(b) * 27.4, cz + Math.sin(b) * 27.4, Math.atan2(Math.cos(b), Math.sin(b)), y);
    B.box(matt('#6b4428'), 1.1, 0.5, 2.2, 0, 0.45, 0, g.F);
    for (const e of [-1, 1]) for (const zz of [-0.6, 0.7]) {
      const w = new THREE.CylinderGeometry(0.5, 0.5, 0.16, 12).rotateZ(Math.PI / 2).translate(e * 0.66, 0.5, zz);
      B.put(matt('#4a2f1e'), w, g.F);
    }
    B.bar(metal('#6f5a48'), [0, 1.1, -1.1], [0, 1.55, 2.3], 0.3, g.F, 12);
    B.bar(metal('#c98d4a'), [0, 1.5, 2], [0, 1.56, 2.36], 0.37, g.F, 12);
    g.block(1.6, 3, 0, 0, 1.6, 0.4);
    g.act(1.6, 0, -0.8, { kind: 'call', verb: 'Light', label: 'the old gun', r: 2, fn: () => (C.sfx('bump'), C.fireworks(g.x + Math.sin(g.yaw) * 60, g.y + 34, g.z + Math.cos(g.yaw) * 60), C.toast('<b>💥 Boom.</b> Marigolds, not cannonballs.')) });
    g.npc(-2.2, 0, 0, 2.4, 'talk', { role: 'Fort keeper', lines: ['Take the steps up to the walk. The whole city is laid out from there.', 'The rooms at the far side are painted wall to wall. Go in.', 'Come back after dark, when the towers light up.'] });
  }
  B.hue = was;
}
// the painted suites: three rooms in a row against the wall, their roof level with its walk
function suite(C, q, L, T, TOP, W, lime, pale) {
  const { B } = C;
  const w = 4.6;
  const d = 5.2;
  const z = T / 2 + d / 2 - 0.1;
  const h = TOP - 0.45;
  B.box(stone(W.floor), w * 3 + 0.6, 0.5, d + 1.6, 0, -0.4, z + 0.5, q.F);
  addFloor(...q.at(0, z + 0.5), w * 3 + 0.6, d + 1.6, q.yaw, q.y + 0.1);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * w;
    const a = q.sub(x, 0, z);
    // front: an arch to each; doors between them
    a.wall(lime, -w / 2, d / 2, w / 2, d / 2, 0.1, h, [[w / 2 - 1.15, w / 2 + 1.15, 2.9]]);
    if (!i) a.wall(lime, -w / 2, -d / 2, -w / 2, d / 2, 0.1, h);
    a.wall(lime, w / 2, -d / 2, w / 2, d / 2, 0.1, h, i < 2 ? [[d / 2 - 0.8, d / 2 + 0.8, 2.5]] : []);
    a.wall(lime, -w / 2, -d / 2, w / 2, -d / 2, 0.1, h);
    lineRoom(a, ['grofers', 'awards', 'grofers'][i], w, d, 0.1, h, (k) => (!k ? [[-1.15, 1.15, 2.9]] : (k === 2 && i < 2) || (k === 3 && i) ? [[-0.8, 0.8, 2.5]] : []), i);
    B.box(neon('#ffb648'), 1.6, 0.05, 0.05, 0, 3.15, d / 2 + 0.24, a.F);
    if (i !== 1) a.seat(0, 0.1, -d / 2 + 1, 0, 0.42);
    B.box(matt(['#b8342c', '#e6b44a', '#33508c'][i]), 1.9, 0.42, 0.7, 0, 0.1, -d / 2 + 0.9, a.F);
  }
  q.slab(pale, w * 3 + 0.9, d + 0.5, 0, TOP + 0.02, z + 0.1, 0.4);
  q.rail(-w * 1.5 - 0.3, z + d / 2 + 0.25, w * 1.5 + 0.3, z + d / 2 + 0.25, TOP, { color: W.pale });
  for (const e of [-1, 1]) q.rail(e * (w * 1.5 + 0.3), T / 2 + 0.2, e * (w * 1.5 + 0.3), z + d / 2 + 0.25, TOP, { color: W.pale });
  rosePart(B, 'pavilion', 0, TOP + 0.02, z + 0.1, 0, 0.6, q.F);
  for (const [px, pz] of [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2], [1.8, 1.2]]) q.post(0.25, px, TOP, TOP + 3, z + 0.1 + pz);
}

// ---------- the mirror palace ----------
export function mirrorPalace(C, near) {
  const s = C.claim(near, 21, 'awards');
  (C.lawns ||= []).push({ x: s.x, z: s.z, r: 23 }); // (no wild flowers here)
  const { B } = C;
  const W = worldFor('awards');
  const was = B.hue;
  B.hue = W.hue;
  const wall = skin('awards').roses[0];
  const pale = stone(W.pale);
  // the garden in quarters: channels of water, beds cut like stars
  for (const [w, d, x, z] of [[1.1, 17, 0, 8.6], [17, 1.1, 0, 8.6]]) {
    B.box(pale, w + 0.7, 0.16, d + 0.7, x, 0.01 + (w > 2 ? 0.012 : 0), z, s.F);
    B.box(neon('#4fc8d0'), w, 0.03, d, x, 0.17 + (w > 2 ? 0.012 : 0), z, s.F);
  }
  B.cyl(pale, 2.1, 2.1, 0.5, 0, 0, 8.6, s.F, 8);
  B.cyl(neon('#4fc8d0'), 1.8, 1.8, 0.03, 0, 0.5, 8.6, s.F, 8);
  B.cyl(pale, 0.5, 0.16, 0.9, 0, 0.5, 8.6, s.F, 8);
  B.cyl(pale, 0.2, 0.8, 0.22, 0, 1.4, 8.6, s.F, 12);
  s.post(2.1, 0, 0, 1.4, 8.6);
  const petal = ['#ff5f9a', '#ffd34d', '#ff7a2e', '#fff0a0'];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [bx, bz] = [sx * 4.6, 8.6 + sz * 4.6];
    const star = new THREE.Shape();
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * TAU + 0.196;
      const r = i % 2 ? 2 : 2.85;
      i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    for (const [m, k, h] of [[pale, 1.1, 0.14], [matt('#5f9f45'), 1, 0.24]]) {
      const g = new THREE.ExtrudeGeometry(star, { depth: h, bevelEnabled: false });
      g.scale(k, k, 1);
      g.rotateX(-Math.PI / 2);
      g.translate(bx, 0, bz);
      B.put(m, g, s.F);
    }
    s.kit('tree', bx, 0.2, bz, sx + sz, 0.62);
    s.post(0.2, bx, 0, 3, bz);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      s.kit(`flower${petal[(i + (sx > 0 ? 1 : 0) + (sz > 0 ? 2 : 0)) % 4]}`, bx + Math.cos(a) * 1.75, 0.22, bz + Math.sin(a) * 1.75, i, 0.9);
    }
  }
  // the hall: columns and cusped arches in front, glass on every wall and overhead
  const w = 19;
  const d = 8.4;
  const zc = -8.4;
  const h = 4.6;
  const q = s.sub(0, 0, zc);
  s.box(pale, w + 3, 0.5, d + 3, 0, 0, zc + 0.4, { solid: false });
  s.stairs(pale, 5, 1.2, 0.5, 0, 0, zc + d / 2 + 2.5, Math.PI, { rails: false });
  const a = q.sub(0, 0.5, 0);
  a.wall(wall, -w / 2, -d / 2, w / 2, -d / 2, 0, h);
  for (const e of [-1, 1]) a.wall(wall, (e * w) / 2, -d / 2, (e * w) / 2, d / 2, 0, h, [[d / 2 - 1, d / 2 + 1, 2.8]]);
  // the front: five arches cut in one slab
  const sh = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([p, r]) => new THREE.Vector2(p, r)));
  const bay = w / 5;
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * bay;
    const p = new THREE.Path();
    p.moveTo(x - 1.4, 0.001);
    for (let k = 0; k <= 30; k++) {
      const t = Math.PI - (k / 30) * Math.PI;
      const c = 1 - 0.07 * (1 - Math.abs(Math.sin(t * 4.5)));
      p.lineTo(x + Math.cos(t) * 1.4 * c, 2.3 + Math.sin(t) * 1.45 * c);
    }
    p.lineTo(x + 1.4, 0.001);
    sh.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false });
  g.translate(0, 0, d / 2 - 0.2);
  B.put(stone('#ffe9c8'), g, a.F, false);
  // painted: a vine over the arches, a flower between each pair
  sheet(B, tint(M.fresco, '#ffffff', 1.12), w, 0.62, 0, h - 0.33, d / 2 + 0.215, a.F, { tw: 5, th: 4.2, v0: 0.855 });
  for (let i = 0; i <= 5; i++) {
    const x = (i - 2.5) * bay;
    for (const o of i % 5 ? [-0.16, 0.16] : [0]) B.cyl(pale, 0.13, 0.11, 2.5, x + o, 0, d / 2 + 0.36, a.F, 10);
    B.box(pale, 0.8, 0.16, 0.5, x, 2.5, d / 2 + 0.32, a.F);
    a.block(1, 0.6, x, 0, h, d / 2 + 0.05);
  }
  lineRoom(a, 'awards', w, d - 0.05, 0, h, (k) => (!k ? [[-w / 2 + 0.2, w / 2 - 0.2, h]] : k > 1 ? [[-1, 1, 2.8]] : []), 0);
  for (const e of [-1, 1]) {
    a.column(tint(M.stone, '#fff2dc', 1.3), 0.26, h, e * 3.2, 0, -0.6);
    a.column(tint(M.stone, '#fff2dc', 1.3), 0.26, h, e * 6.6, 0, -0.6);
  }
  // the eave, the roof, and what crowns it
  a.slab(pale, w + 2, d + 2, 0, h + 0.4, 0, 0.4);
  B.box(metal('#d8a54a'), w + 2.1, 0.08, d + 2.1, 0, h + 0.1, 0, a.F);
  rosePart(B, 'pavilion', 0, h + 0.4, 0, 0, 1.05, a.F);
  for (const x of [-1, 1]) for (const zz of [-1, 1]) rosePart(B, 'chhatri', x * (w / 2 - 0.9), h + 0.4, zz * (d / 2 - 0.9), 0, 0.72, a.F);
  sign(B, text('Mirror palace', { fg: '#7a3a1c', bg: '#ffeed2', glow: false }), 0.8, 0, h + 0.62, d / 2 + 0.98, a.F, { max: 6 });
  // one candle: every mirror has it
  const n = 420;
  const pos = new Float32Array(n * 3);
  const ph = new Float32Array(n);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u = Math.random() - 0.5;
    const f = Math.random();
    if (f < 0.55) v.set(u * (w - 1), h - 0.06, (Math.random() - 0.5) * (d - 1));
    else if (f < 0.85) v.set(u * (w - 1), 1.3 + Math.random() * (h - 1.6), -d / 2 + 0.26);
    else v.set((u > 0 ? 1 : -1) * (w / 2 - 0.26), 1.3 + Math.random() * (h - 1.6), (Math.random() - 0.5) * (d - 3));
    v.applyMatrix4(a.F).toArray(pos, i * 3);
    ph[i] = Math.random() * 6.28;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, on: { value: 0.25 } },
    vertexShader: 'attribute float ph; uniform float t; uniform float on; varying float a; void main(){ a = on*(.35+.65*pow(.5+.5*sin(t*(1.6+fract(ph)*2.4)+ph*3.),3.)); vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; gl_PointSize = clamp(90./-p.z,1.5,16.)*(.5+a); }',
    fragmentShader: 'varying float a; void main(){ vec2 q = gl_PointCoord-.5; float d = length(q); float s = max(0.,1.-d*2.); float r = max(0.,1.-abs(q.x*q.y)*260.)*s; gl_FragColor = vec4(1.,.86,.55,(s*s*.8+r*.6)*a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  mat.userData.looked = true;
  const pts = new THREE.Points(geo, mat);
  C.scene.add(pts);
  let lit = 0;
  C.each((t, dt, P) => {
    pts.visible = !P.indoor && Math.hypot(P.x - a.x, P.z - a.z) < 70;
    if (!pts.visible) return;
    mat.uniforms.t.value = t;
    mat.uniforms.on.value += ((t < lit ? 1.5 : 0.25) - mat.uniforms.on.value) * Math.min(1, dt * 1.6);
  });
  a.box(stone('#ffe9c8'), 0.7, 0.9, 0.7, 0, 0, -2.4);
  B.cyl(matt('#fff8ea'), 0.07, 0.07, 0.3, 0, 0.9, -2.4, a.F, 8);
  B.cyl(neon('#ffc24d'), 0.045, 0.005, 0.16, 0, 1.2, -2.4, a.F, 6);
  a.act(0, 0, -1.3, { kind: 'call', verb: 'Light', label: 'one candle', r: 2, fn: () => ((lit = C.time + 24), C.sfx('chime'), C.toast('<b>🕯️ One candle.</b> The room does the rest.')) });
  a.npc(5, 0, 1.6, -2.4, 'talk', { role: 'Glass setter', lines: ['Every piece is set by hand, a little crooked. That’s why it moves.', 'Light the candle and look up.'] });
  B.hue = was;
  return s;
}
