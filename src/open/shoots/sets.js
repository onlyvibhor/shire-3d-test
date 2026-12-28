// Where the productions happen, standing in the city all day with their crews at work: a film unit by the road
// in the films quarter, a newspaper press off the bazaar, and an AI studio with a door into its own picture.
import * as THREE from 'three';
import { makePerson, giveProp, animateBlend } from '../../characters.js';
import { manner } from './acting.js';
import { text, sign, matt, metal, stone, neon } from '../build.js';
import { Model, scallop, canvas, MATS } from './model.js';
import { MORE } from './places.js';
import { buildWall } from './trade.js';

const TAU = Math.PI * 2;

const SEATED = /sit$|^sit|^read$|^cWheel$/;

// somebody with a name and a voice. They do their job until spoken to
export function actor({ name, color = '#ffcf4a', act = 'idle', voice = 1, prop = null, ...look }) {
  const p = makePerson({ noBag: true, ...look });
  if (prop) giveProp(p, ...[prop].flat());
  const A = {
    name, color, voice, p, root: p.root, act, was: act,
    talk(on, says = '') {
      if (on) A.how = manner(says, (A.said = (A.said || 0) + 1));
      A.speaking = on;
    },
    at(x, y, z, yaw = 0) {
      p.root.position.set(x, y, z);
      p.root.rotation.y = A.yaw = yaw;
      return A;
    },
    face(x, z) {
      A.want = Math.atan2(x - p.root.position.x, z - p.root.position.z);
    },
    home() {
      A.want = A.yaw;
      A.act = A.was;
    },
    update(t, dt) {
      const r = p.root;
      if (A.want !== undefined) {
        const d = Math.atan2(Math.sin(A.want - r.rotation.y), Math.cos(A.want - r.rotation.y));
        r.rotation.y += d * Math.min(1, dt * 7);
      }
      // (one thing melts into the next, and it's plain from the hands how somebody feels about what they're saying)
      const pose = A.speaking && !['cheer', 'angry', 'fall', 'cWheel'].includes(A.act) ? A.how || 'cSay' : A.gust > 0.35 && !A.busy ? 'cShield' : A.act;
      p.pace = A.speed || 0;
      p.gust = A.gust || 0;
      p.seated = SEATED.test(A.act);
      if (pose !== A.now) (A.prev = A.now), (A.now = pose), (A.mix = 0);
      A.mix = Math.min(1, (A.mix ?? 1) + dt * 4.5);
      animateBlend(p, A.prev, pose, A.mix, t + (A.off ??= Math.random() * 9), A.speed || 0);
    },
  };
  return A;
}
// where the camera stands or looks, given on the plot
export const spot = (s, x, y, z) => {
  const [a, b] = s.at(x, z);
  return [a, s.y + y, b];
};
export function model(C, s, m, x = 0, y = 0, z = 0, yaw = 0) {
  const g = m.isObject3D ? m : m.done();
  const [a, b] = s.at(x, z);
  g.position.set(a, s.y + y, b);
  g.rotation.y = s.yaw + yaw;
  g.userData.live = true;
  C.world.add(g);
  return g;
}
export const cast = (C, s, who) => Object.fromEntries(Object.entries(who).map(([k, d]) => {
  const { x, z, y = 0, yaw = 0, ...o } = d;
  const a = actor(o);
  const [wx, wz] = s.at(x, z);
  a.at(wx, s.y + y, wz, s.yaw + yaw);
  C.world.add(a.root);
  return [k, a];
}));

// ---------- a film unit's own things ----------
export function filmCamera(big = true) {
  const m = new Model().use('metal');
  m.box(0.34, 0.36, 0.7, 0, 0, 0, '#25252c').box(0.2, 0.2, 0.3, 0.26, 0.02, -0.12, '#3a3a44').cyl(0.14, 0.17, 0.34, 0, 0, 0.5, '#17171c', [Math.PI / 2, 0, 0]);
  m.use('matt').box(0.52, 0.36, 0.2, 0, 0.02, 0.76, '#111116').box(0.6, 0.03, 0.3, 0, 0.24, 0.8, '#111116', [-0.3, 0, 0]);
  m.use('metal').cyl(0.21, 0.21, 0.12, 0, 0.36, 0.02, '#2f2f39', [0, 0, Math.PI / 2]).cyl(0.21, 0.21, 0.12, 0, 0.36, -0.34, '#2f2f39', [0, 0, Math.PI / 2]);
  m.use('glow').box(0.2, 0.13, 0.02, -0.34, 0.18, -0.2, '#9fdcff', [0, Math.PI, 0]).ball(0.025, 0.12, 0.2, 0.36, '#ff3048');
  if (big) m.use('metal').cyl(0.1, 0.13, 0.3, 0, -0.32, 0, '#4b4b57');
  return m;
}
export function softbox(tall = 3.4, warm = '#ffe2b0') {
  const m = new Model().use('metal');
  for (let i = 0; i < 3; i++) m.cyl(0.03, 0.03, 1.5, Math.sin(i * 2.09) * 0.45, 0.55, Math.cos(i * 2.09) * 0.45, '#2b2b33', [Math.cos(i * 2.09) * -0.6, 0, Math.sin(i * 2.09) * 0.6]);
  m.cyl(0.035, 0.03, tall - 0.8, 0, 0.8 + (tall - 0.8) / 2, 0, '#5b5b66');
  m.use('matt').put(new THREE.CylinderGeometry(0.72, 0.2, 0.5, 4, 1), '#17171c', 0, tall, 0.18, [Math.PI / 2 - 0.35, Math.PI / 4, 0]);
  m.use('glow').box(0.96, 0.96, 0.03, 0, tall - 0.1, 0.44, warm, [0.35, 0, 0]);
  return m;
}
export function chair(m, x, z, yaw, cloth) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const P = (a, b) => [x + c * a + s * b, z - s * a + c * b];
  for (const e of [-1, 1]) for (const k of [-1, 1]) {
    const [a, b] = P(e * 0.26, 0);
    m.cyl(0.02, 0.02, 0.86, a, 0.4, b, '#8a5a34', [0, yaw, 0].map((v, i) => (i === 0 ? k * 0.55 : v)), 6);
  }
  const [a, b] = P(0, 0.02);
  m.box(0.52, 0.03, 0.42, a, 0.74, b, cloth, [0, yaw, 0]);
  const [d, f] = P(0, -0.22);
  m.box(0.54, 0.24, 0.03, d, 1.12, f, cloth, [0, yaw, 0]);
}

function goldenSet(C) {
  const s = C.claim([470, 60], 12, 'films');
  const G = metal('#5b5b66');
  // the bit of street they built: a front with nothing behind it but timber
  const f = new Model();
  const w = 7;
  const wall = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, 5], [0, 5.7], [-w / 2, 5]].map(([a, b]) => new THREE.Vector2(a, b)));
  const hole = (x, y, a, b) => wall.holes.push(new THREE.Path(scallop(a, b).map(([p, q]) => new THREE.Vector2(p + x, q + y))));
  hole(0, 0.02, 2.2, 3);
  hole(-2.3, 1.2, 1.1, 1.8);
  hole(2.3, 1.2, 1.1, 1.8);
  f.put(new THREE.ExtrudeGeometry(wall, { depth: 0.16, bevelEnabled: false }), '#e98f7c', 0, 0, 0, [0, 0, 0], 1, 0.12);
  for (const [x, y, a, b] of [[0, 0, 2.2, 3], [-2.3, 1.2, 1.1, 1.8], [2.3, 1.2, 1.1, 1.8]]) {
    const o = scallop(a + 0.3, b + 0.16);
    for (let i = 1; i < o.length; i++) {
      const [x0, y0] = o[i - 1];
      const [x1, y1] = o[i];
      f.box(Math.hypot(x1 - x0, y1 - y0) + 0.04, 0.09, 0.07, x + (x0 + x1) / 2, y + (y0 + y1) / 2, 0.2, '#fff0df', [0, 0, Math.atan2(y1 - y0, x1 - x0)], 0.02);
    }
  }
  for (let i = 0; i < 15; i++) f.ball(0.07, -3.3 + i * 0.47, 4.55, 0.18, '#fff0df', 1, undefined, 8);
  f.box(7.2, 0.13, 0.16, 0, 4.35, 0.2, '#fff0df').box(7.2, 0.16, 0.2, 0, 4.92, 0.2, '#fff0df');
  // (round the back: what's holding it up)
  for (const x of [-3, -1.3, 1.3, 3]) f.box(0.1, 4.8, 0.08, x, 2.4, -0.08, '#d2a26a').box(0.08, 4.6, 0.08, x, 2.0, -1.0, '#c08d58', [0.42, 0, 0]).box(0.5, 0.22, 0.34, x, 0.12, -1.9, '#8a7d6a');
  for (const y of [0.6, 2.6, 4.2]) f.box(6.8, 0.09, 0.06, 0, y, -0.12, '#d2a26a');
  model(C, s, f, 0, 0, -6);
  s.block(2.2, 0.5, -2.4, 0, 5, -6);
  s.block(2.2, 0.5, 2.4, 0, 5, -6);
  // the chai stall it's all about
  const k = new Model();
  k.box(2.2, 0.95, 0.9, 0, 0.48, 0, '#8a4a2c').box(2.4, 0.08, 1.05, 0, 0.98, 0, '#e8c48a').box(2.0, 0.6, 0.04, 0, 0.48, 0.47, '#ffcf4a');
  for (const x of [-1.1, 1.1]) k.cyl(0.04, 0.04, 2.7, x, 1.35, -0.4, '#6b4128');
  for (let i = 0; i < 8; i++) k.box(0.32, 0.04, 1.5, -1.12 + i * 0.32, 2.62, 0.12, i % 2 ? '#fff4e2' : '#e2407a', [0.26, 0, 0]);
  k.use('metal').turn([[0.02, 0], [0.24, 0], [0.27, 0.16], [0.22, 0.34], [0.09, 0.42], [0.03, 0.48]], -0.6, 1.02, 0, '#d9dbe2').tube([[-0.38, 1.18, 0], [-0.2, 1.3, 0.02], [-0.12, 1.44, 0.04]], 0.045, '#d9dbe2', 0.03, 8).use('matt');
  for (let i = 0; i < 9; i++) k.turn([[0.03, 0], [0.045, 0], [0.06, 0.12], [0.05, 0.12], [0.035, 0.02]], 0.05 + (i % 5) * 0.17, 1.02 + (i > 4 ? 0.12 : 0), -0.1 + (i % 2) * 0.22, '#c4643c', undefined, 10);
  model(C, s, k, 0, 0, -3.6);
  s.block(2.3, 1, 0, 0, 1.1, -3.6);
  sign(s.B, text('Toofan Chai', { fg: '#7a1230', glow: false }), 0.44, 0, 0.5, -3.1, s.F);
  // the camera, on rails round it
  const r = new Model().use('metal');
  for (const R of [6.2, 6.9]) r.ring(R, 0.035, 0, 0.09, -3.6, '#a9adb8', [Math.PI / 2, 0, -0.95 - Math.PI / 2 + Math.PI], 1.9);
  for (let i = 0; i < 13; i++) {
    const a = -0.95 + (i / 12) * 1.9;
    r.use('matt').box(1.0, 0.05, 0.12, Math.sin(a) * 6.55, 0.04, -3.6 + Math.cos(a) * 6.55, '#8a5a34', [0, a + Math.PI / 2, 0]);
  }
  model(C, s, r);
  const dolly = new THREE.Group();
  const d = new Model().use('metal').box(1.3, 0.12, 0.95, 0, 0.26, 0, '#e0a020');
  for (const [x, z] of [[-0.5, -0.35], [0.5, -0.35], [-0.5, 0.35], [0.5, 0.35]]) d.cyl(0.11, 0.11, 0.08, x, 0.15, z, '#22222a', [Math.PI / 2, 0, 0]);
  d.cyl(0.09, 0.12, 0.95, 0, 0.8, 0, '#4b4b57').use('matt').box(0.4, 0.08, 0.4, 0, 0.62, -0.5, '#22222a');
  dolly.add(d.done());
  const cam = filmCamera().done();
  cam.position.y = 1.55;
  cam.scale.setScalar(1.1);
  dolly.add(cam);
  C.world.add(dolly);
  // lamps, chairs, the monitor under its own umbrella
  for (const [x, z, a, h] of [[-5.2, -2.4, 1.15, 3.6], [5.3, -2.2, -1.2, 3.2]]) model(C, s, softbox(h), x, 0, z, a), s.post(0.4, x, 0, 3, z);
  const v = new Model();
  chair(v, -4.6, 4.4, 2.5, '#e2407a');
  chair(v, -5.9, 3.9, 2.4, '#1f8f8a');
  v.box(0.9, 0.7, 0.55, -4.1, 0.55, 2.9, '#2a2a33').use('glow').box(0.72, 0.42, 0.02, -4.1, 1.16, 3.03, '#ffd08a', [-0.12, 0, 0]).use('matt').box(0.84, 0.54, 0.08, -4.1, 1.16, 2.97, '#17171c', [-0.12, 0, 0]);
  v.cyl(0.03, 0.03, 2.6, -5.1, 1.3, 2.9, '#6b4128').put(new THREE.ConeGeometry(1.7, 0.6, 8), '#ff7a3c', -5.1, 2.8, 2.9);
  for (const [x, z, c] of [[4.4, 4.4, '#2b2b33'], [5.2, 4.7, '#2b2b33'], [4.8, 5.2, '#8d8fa3'], [6.4, 1.6, '#2b2b33']]) v.box(0.7, 0.46, 0.5, x, 0.23, z, c).box(0.72, 0.05, 0.52, x, 0.3, z, '#c9ccd6');
  // a clapper as tall as you are, to find the place by
  v.box(1.9, 1.15, 0.12, 6.6, 1.35, 6.1, '#17171c', [0, -0.5, 0]).box(0.12, 0.8, 0.12, 6.6, 0.4, 6.1, '#6b4128');
  for (let i = 0; i < 6; i++) v.box(0.32, 0.26, 0.13, 5.93 + i * 0.27, 2.08 + i * 0.045, 5.73 + i * 0.148, i % 2 ? '#17171c' : '#fff4e2', [0, -0.5, 0.16]);
  model(C, s, v);
  s.block(0.9, 0.6, -4.1, 0, 1.4, 2.9);
  s.post(0.5, 6.6, 0, 2, 6.1);
  const q = s.sub(6.6, 0, 6.1, -0.5);
  sign(s.B, text('Golden Hour', { fg: '#ffcf4a', glow: false }), 0.4, 0, 1.55, 0.08, q.F);
  sign(s.B, text('Scene 1  Take 1', { fg: '#fff4e2', glow: false }), 0.24, 0, 1.12, 0.08, q.F);
  // the unit's truck
  const t = new Model();
  t.box(2.3, 2.1, 4.2, 0, 1.75, -0.5, '#f4ecdf', undefined, 0.1).box(2.2, 1.6, 1.4, 0, 1.45, 2.4, '#e2407a', undefined, 0.24).box(2.34, 0.2, 4.24, 0, 1.2, -0.5, '#e2407a').box(2.3, 0.3, 5.9, 0, 0.6, 0.2, '#2b2b33');
  t.use('gloss').box(1.9, 0.7, 0.05, 0, 1.75, 3.1, '#223044', [-0.1, 0, 0]).use('matt');
  for (const x of [-1.02, 1.02]) for (const z of [-1.7, 2.3]) t.cyl(0.46, 0.46, 0.3, x, 0.46, z, '#1b1b22', [0, 0, Math.PI / 2]).cyl(0.2, 0.2, 0.32, x, 0.46, z, '#c9ccd6', [0, 0, Math.PI / 2]);
  model(C, s, t, 8.4, 0, -3, 0);
  s.block(2.4, 6, 8.4, 0, 2.8, -2.7);
  const T = s.sub(8.4, 0, -3, 0);
  sign(s.B, text('Film unit', { fg: '#e2407a', glow: false }), 0.6, -1.17, 2.2, -0.5, T.F, { yaw: -Math.PI / 2 });
  void G;
  const who = cast(C, s, {
    director: { name: 'Director', color: '#ffb02e', voice: 1.1, x: -3.4, z: 5.2, yaw: 2.6, act: 'point', seed: 0.2, fem: true, style: 'streetwear', top: '#ffb02e', outer: '#2d2a4a', pants: '#2b2b33', hair: '#1a1216' },
    writer: { name: 'Writer', color: '#7fe0d0', voice: 0.95, x: -5.8, z: 5.2, yaw: 2.2, act: 'write', prop: 'book', seed: 0.62, fem: false, top: '#1f8f8a', pants: '#e8dcc6' },
    op: { name: 'Camera operator', color: '#9fdcff', voice: 0.8, x: 0, z: 0, act: 'camera', seed: 0.44, fem: false, top: '#22222a', pants: '#3a4a3a', beard: true },
    chai: { name: 'Chai wala', color: '#e8a06a', voice: 0.86, x: 0, z: -4.6, act: 'coffee', prop: 'cup', seed: 0.83, fem: false, top: '#f4ecdf', pants: '#f4ecdf', beard: true },
    sound: { name: 'Sound recordist', color: '#c9b6ff', voice: 1.2, x: 3.7, z: 0.8, yaw: -2.2, act: 'wave', seed: 0.11, fem: true, top: '#6a4ad0', pants: '#2b2b33' },
  });
  C.npc({ ...world(s, 5.0, 3.4), yaw: s.yaw + 2.2, act: 'box', role: 'Spark', lines: ['Sun’s free. It’s the other lamps that cost money.', 'Mind the cable. Everyone minds the cable after the first time.'] });
  C.npc({ ...world(s, -6.6, -0.6), yaw: s.yaw + 1.4, act: 'phone', role: 'Line producer', lines: ['We lose the light in ninety minutes. No, eighty-nine.', 'Yes, the wall is fake. No, you can’t live in it.'] });
  return {
    s, who, start: world(s, -1.4, 7.4), dolly, cam,
    update(t) {
      const a = Math.sin(t * 0.16) * 0.8;
      const [x, z] = s.at(Math.sin(a) * 6.55, -3.6 + Math.cos(a) * 6.55);
      dolly.position.set(x, s.y, z);
      dolly.rotation.y = s.yaw + a + Math.PI;
      const o = who.op;
      const [ox, oz] = s.at(Math.sin(a) * 7.3, -3.6 + Math.cos(a) * 7.3);
      o.root.position.set(ox, s.y, oz);
      o.root.rotation.y = s.yaw + a + Math.PI;
      o.want = undefined;
    },
  };
}
export const world = (s, lx, lz) => {
  const [x, z] = s.at(lx, lz);
  return { x, y: s.y, z };
};

// ---------- the newspaper ----------
export const paperTex = canvas(420, 560, (c, w, h) => {
  c.fillStyle = '#f7e8d4';
  c.fillRect(0, 0, w, h);
});
export const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.95, side: THREE.DoubleSide });
paperMat.userData.looked = true;
function editionSet(C) {
  const s = C.claim([-60, 70], 13, 'plaza');
  // a hall with no front: three arches, a roof, and the machine
  s.wall(stone('#e98a78'), -8, -7, 8, -7, 0, 6.2);
  s.box(neon('#c9703c'), 15.2, 5.2, 0.06, 0, 0.5, -6.76, { solid: false });
  s.wall(stone('#e98a78'), -8, -7, -8, 1.4, 0, 6.2, [[3, 5.4, 3.2]]);
  s.wall(stone('#e98a78'), 8, -7, 8, 1.4, 0, 6.2);
  s.box(stone('#f4d9c4'), 17, 0.4, 9.4, 0, 6.2, -2.7);
  const a = new Model();
  for (const x of [-5.35, 0, 5.35]) {
    const o = new THREE.Shape([[-2.67, 0], [2.67, 0], [2.67, 6.1], [-2.67, 6.1]].map(([p, q]) => new THREE.Vector2(p, q)));
    o.holes.push(new THREE.Path(scallop(4.3, 5, 7).map(([p, q]) => new THREE.Vector2(p, q + 0.01))));
    a.put(new THREE.ExtrudeGeometry(o, { depth: 0.4, bevelEnabled: false }), '#f0a08c', x, 0, 1.2, [0, 0, 0], 1, 0.1);
    a.box(4.6, 0.14, 0.2, x, 5.5, 1.66, '#fff0df').box(5.3, 0.26, 0.3, x, 6.0, 1.64, '#fff0df');
  }
  model(C, s, a);
  for (const x of [-8, -2.67, 2.67, 8]) s.block(0.7, 0.5, x, 0, 6, 1.4);
  sign(s.B, text('The Pink Post', { fg: '#fff3dc' }), 1.35, 0, 7.4, 1.5, s.F);
  s.box(neon('#ff4f9e'), 9, 0.09, 0.09, 0, 6.72, 1.5, { solid: false });
  sign(s.B, text('On your step by sunrise', { fg: '#ffcf4a' }), 0.5, 0, 6.32, 1.68, s.F);
  // the press: two frames, drums between them, paper running through
  const m = new Model();
  for (const z of [-5.7, -3.1]) {
    // (the near side is cut low, so you can see the paper run)
    m.cut(z < -4 ? [[-5, 0], [5, 0], [5, 2.2], [4, 3.2], [1.2, 3.2], [0.6, 3.9], [-2.6, 3.9], [-3.2, 3.2], [-5, 2.6]] : [[-5, 0], [5, 0], [5, 0.9], [4.6, 1.3], [-4.6, 1.3], [-5, 0.9]], 0.2, 0, 0, z, '#2fa3a8', [0, 0, 0], 1, 0.03);
    m.use('metal');
    for (const [x, y, r] of [[-3.6, 1.6, 0.34], [-1.7, 1.6, 0.5], [0.5, 1.6, 0.5], [2.7, 1.6, 0.5], [-0.8, 3.1, 0.26], [2.2, 2.7, 0.2]]) if (z < -4 || y < 2) m.cyl(r * (z < -4 ? 1 : 0.8), r * (z < -4 ? 1 : 0.8), 0.12, x, y, z + (z < -4 ? 0.26 : 0.26), '#e9b63a', [Math.PI / 2, 0, 0], 24).cyl(0.09, 0.09, 0.3, x, y, z + 0.2, '#d9dbe2', [Math.PI / 2, 0, 0]);
    m.use('matt');
  }
  for (let i = 0; i < 4; i++) m.box(0.5, 0.5, 0.34, -2.8 + i * 2.1, 3.65 - (i > 1 ? 0.55 : 0), -5.3, ['#19b9d6', '#e2407a', '#ffcf4a', '#22222a'][i], undefined, 0.08);
  m.box(3, 0.7, 2.2, 6, 0.36, -4.3, '#2a2a33').use('glow').ball(0.09, 4.2, 3.35, -2.8, '#58f0a0').ball(0.09, 3.9, 3.35, -2.8, '#ff3b4e');
  model(C, s, m);
  s.block(10.4, 3, 0, 0, 3.9, -4.3);
  const drums = [[-3.6, 1.6, 0.6], [-1.7, 1.6, 0.78], [0.5, 1.6, 0.78], [2.7, 1.6, 0.78], [-0.8, 3.1, 0.42], [2.2, 2.7, 0.34]].map(([x, y, r], i) => {
    const d = new Model().use('metal').cyl(r, r, 2.4, 0, 0, 0, '#c9ccd6', [Math.PI / 2, 0, 0], 28).use('matt');
    for (let k = 0; k < 6; k++) d.box(0.05, 0.12, 2.2, Math.cos(k * 1.047) * r, Math.sin(k * 1.047) * r, 0, ['#8d8fa3', '#19b9d6', '#e2407a', '#ffcf4a', '#8d8fa3', '#8d8fa3'][i], [0, 0, k * 1.047]);
    const g = model(C, s, d, x, y, -4.3);
    g.rotation.order = 'YXZ';
    return { g, r, e: i % 2 ? -1 : 1 };
  });
  const sheets = Array.from({ length: 7 }, (_, i) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.3), paperMat);
    p.rotation.order = 'YXZ';
    p.castShadow = true;
    C.world.add(p);
    return { p, u: i / 7 };
  });
  // bundles, ink, the editor's desk
  const b = new Model();
  for (let i = 0; i < 9; i++) b.box(0.75, 0.42, 1, -6.6 + (i % 3) * 0.86, 0.21 + Math.floor(i / 3) * 0.43, 3.2 + (i % 2) * 0.05, i % 2 ? '#f4e2cc' : '#ecd4ba').box(0.1, 0.44, 1.03, -6.6 + (i % 3) * 0.86, 0.21 + Math.floor(i / 3) * 0.43, 3.2 + (i % 2) * 0.05, '#e2407a');
  for (let i = 0; i < 4; i++) b.cyl(0.3, 0.3, 0.85, 6.9 - (i % 2) * 0.7, 0.43, -0.4 - Math.floor(i / 2) * 0.75, ['#19b9d6', '#e2407a', '#ffcf4a', '#22222a'][i]);
  b.box(2.2, 0.09, 1.1, 5.2, 0.95, 3.4, '#a8683c').box(0.1, 0.92, 1, 4.2, 0.46, 3.4, '#8a5230').box(0.1, 0.92, 1, 6.2, 0.46, 3.4, '#8a5230').box(0.6, 0.03, 0.42, 4.9, 1.01, 3.3, '#fff4e2', [0, 0.2, 0]).box(0.5, 0.03, 0.36, 5.5, 1.02, 3.55, '#fff4e2', [0, -0.35, 0]);
  b.cyl(0.13, 0.16, 0.05, 6.0, 1.02, 3.1, '#1f8f5a').tube([[6.0, 1.05, 3.1], [6.02, 1.35, 3.1], [5.85, 1.5, 3.15]], 0.02, '#e9b63a', 0.02, 8).put(new THREE.ConeGeometry(0.17, 0.2, 14, 1, true), '#1f8f5a', 5.8, 1.47, 3.17, [0.2, 0, 0.3]).use('glow').ball(0.07, 5.79, 1.42, 3.18, '#ffe2a0');
  model(C, s, b);
  s.block(2.3, 1.2, 5.2, 0, 1, 3.4);
  s.block(2.7, 1.2, -5.7, 0, 1.3, 3.2);
  for (const x of [-5.3, 0, 5.3]) s.box(neon('#ffe2b0'), 2.6, 0.08, 0.16, x, 5.4, -2.6, { solid: false });
  const who = cast(C, s, {
    editor: { name: 'Night editor', color: '#ff7eb0', voice: 0.9, x: 5.2, z: 2.4, yaw: 0, act: 'write', seed: 0.7, fem: true, hair: '#cfc6c0', hairStyle: 'bun', top: '#7a1230', pants: '#2b2b33', style: 'linen' },
    printer: { name: 'Printer', color: '#7fe0d0', voice: 0.72, x: -3.4, z: -1.6, yaw: 0.4, act: 'point', seed: 0.36, fem: false, beard: true, top: '#1f6f78', pants: '#1b2b3a' },
    rider: { name: 'Head of deliveries', color: '#ffcf4a', voice: 1.25, x: -3.6, z: 4.3, yaw: 0.7, act: 'wave', seed: 0.09, fem: true, top: '#ffcf4a', pants: '#3a4a6a', style: 'streetwear' },
  });
  C.npc({ ...world(s, -6.6, 4.7), yaw: s.yaw + Math.PI, act: 'box', role: 'Bundler', lines: ['Fifty to a bundle. Count them if you like. I have.', 'By six, everyone in the city has read what we did at two.'] });
  C.npc({ ...world(s, 7.6, 5.6), yaw: s.yaw - 2.4, act: 'phone', role: 'Reporter', lines: ['Hold the front page! …I have always wanted to say that.', 'How many Ts in “startup”? Two. Good. Good.'] });
  const E = { s, who, start: world(s, 0, 4.6), speed: 0.4 };
  E.update = (t, dt) => {
    for (const d of drums) d.g.rotation.z += (dt * E.speed * 4 * d.e) / d.r;
    for (const q of sheets) {
      q.u = (q.u + dt * 0.09 * E.speed) % 1;
      const x = -5.6 + q.u * 11.4;
      const y = 2.5 + Math.sin(q.u * TAU * 1.5) * 0.24 - (q.u > 0.86 ? (q.u - 0.86) * 12 : 0);
      const [wx, wz] = s.at(x, -4.3);
      q.p.position.set(wx, s.y + Math.max(0.78, y), wz);
      q.p.rotation.set(-Math.PI / 2, s.yaw + Math.PI / 2, 0);
    }
  };
  return E;
}

// ---------- the AI studio ----------
function promptSet(C) {
  const s = C.claim([352, -222], 11, 'ai');
  const m = new Model();
  // a door standing on its own, with somewhere else on the other side
  m.cyl(4.3, 4.1, 0.36, 0, 0.18, -2.4, '#3a2c5c', undefined, 40).cyl(3.6, 3.5, 0.24, 0, 0.46, -2.4, '#4c3a78', undefined, 40);
  m.ring(2.7, 0.34, 0, 3.1, -2.4, '#e98a78', undefined, TAU, 60);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    m.ball(0.2, Math.cos(a) * 3.05, 3.1 + Math.sin(a) * 3.05, -2.4, i % 2 ? '#fff0df' : '#e2407a', [1, 1, 0.6]);
  }
  m.use('glow').ring(2.42, 0.05, 0, 3.1, -2.25, '#35f0ff', undefined, TAU, 60);
  for (const x of [-1, 1]) {
    m.use('matt').box(1.5, 0.95, 0.7, x * 4.9, 0.48, 0.6, '#2a2050', [0, x * -0.5, 0], 0.08).use('glow').box(1.3, 0.72, 0.03, x * 4.9 - x * 0.1, 1.5, 0.52, x > 0 ? '#ff7ec0' : '#7fd8ff', [-0.1, x * -0.5, 0]).use('matt').box(1.42, 0.84, 0.06, x * 4.9 - x * 0.08, 1.5, 0.47, '#151022', [-0.1, x * -0.5, 0]);
  }
  for (let i = 0; i < 6; i++) m.use('metal').box(0.8, 2.3, 0.7, -5.6 + i * 0.0 + (i > 2 ? 11.2 : 0), 1.15, -5.2 + (i % 3) * 0.85, '#20203a').use('glow').box(0.03, 1.7, 0.06, (i > 2 ? 5.18 : -5.18), 1.2, -5.2 + (i % 3) * 0.85, i % 2 ? '#35f0ff' : '#ff4f9e');
  model(C, s, m);
  s.slab(matt('#4c3a78'), 6.4, 6.4, 0, 0.58, -2.4, 0.1);
  for (const x of [-2.9, 2.9]) s.block(0.9, 0.8, x, 0, 5, -2.4);
  s.block(1.5, 0.8, 4.9, 0, 1.9, 0.6);
  s.block(1.5, 0.8, -4.9, 0, 1.9, 0.6);
  s.block(0.8, 2.6, -5.6, 0, 2.3, -4.35);
  s.block(0.8, 2.6, 5.6, 0, 2.3, -4.35);
  sign(s.B, text('Step inside the prompt', { fg: '#9ff6ff' }), 0.72, 0, 6.95, -2.2, s.F);
  const portal = new THREE.Mesh(new THREE.CircleGeometry(2.42, 48), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 u; uniform float t;
      void main(){ float r = length(u); float a = atan(u.y, u.x);
        float w = sin(a * 5.0 + r * 9.0 - t * 1.5) * 0.5 + 0.5; float v = sin(a * 3.0 - r * 14.0 + t * 1.1) * 0.5 + 0.5;
        vec3 c = mix(vec3(0.10, 0.05, 0.30), vec3(0.95, 0.30, 0.65), w * r); c = mix(c, vec3(0.25, 0.92, 1.0), v * v * (1.0 - r) + pow(r, 7.0) * 0.7); c += vec3(1.0, 0.9, 0.7) * pow(1.0 - r, 5.0);
        gl_FragColor = vec4(c, 0.94); }`,
  }));
  const [px, pz] = s.at(0, -2.4);
  portal.position.set(px, s.y + 3.1, pz);
  portal.rotation.y = s.yaw;
  portal.userData.looked = true;
  C.world.add(portal);
  const who = cast(C, s, {
    lead: { name: 'AI director', color: '#9ff6ff', voice: 1.05, x: -2.7, z: 2.2, yaw: 0.5, act: 'present', seed: 0.53, fem: false, top: '#35c7d6', outer: '#1c1838', pants: '#22222a', style: 'streetwear' },
    artist: { name: 'Prompt artist', color: '#ff9fd0', voice: 1.3, x: 4.4, z: 1.7, yaw: 3.6, act: 'type', seed: 0.27, fem: true, top: '#ff7ec0', pants: '#3a2c5c' },
  });
  C.npc({ ...world(s, -4.4, 1.7), yaw: s.yaw + 2.7, act: 'type', role: 'Continuity artist', lines: ['Shot 14: one tail. Shot 15: two tails. This is my whole life.', 'Lock the room first. Then nobody can move the window on you.'] });
  C.npc({ ...world(s, 2.6, 3.8), yaw: s.yaw + 3.4, act: 'read', role: 'Editor', lines: ['Forty tries for four seconds. Worth it.', 'The first one looks amazing. Then you count the fingers.'] });
  return { s, who, portal, start: world(s, 0, 2.6), update: (t) => void (portal.material.uniforms.t.value = t) };
}

export function buildSets(C) {
  const sets = {};
  for (const [k, fn] of [['golden', goldenSet], ['edition', editionSet], ['prompt', promptSet], ...MORE]) {
    sets[k] = fn(C);
    // a ring to stand in
    const S = sets[k];
    const g = new THREE.Group();
    const c = new THREE.Color(S.color || { golden: '#ffb02e', edition: '#ff4f9e', prompt: '#35f0ff' }[k]).multiplyScalar(1.5);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false }));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 40, 1, true).translate(0, 2.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: c } },
      vertexShader: 'varying float h; void main(){ h = position.y / 5.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float h; uniform vec3 c; void main(){ gl_FragColor = vec4(c, pow(1.0 - h, 2.4) * 0.4); }',
    }));
    ring.userData.looked = beam.userData.looked = true;
    g.add(ring, beam);
    g.position.set(S.start.x, S.start.y + 0.12, S.start.z);
    C.world.add(g);
    S.ring = g;
  }
  void MATS;
  Object.defineProperty(sets, 'hang', { value: buildWall(C) }); // (not a set: where the finished work hangs)
  return sets;
}
