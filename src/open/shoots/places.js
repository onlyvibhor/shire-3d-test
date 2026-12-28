// The rest of the city's departments, each at its own place and busy all day: the social desk, the event lawn
// by the sea, the pitch and the broadcast van, the small studio, the big wall, the war room, potters' lane.
import * as THREE from 'three';
import { text, sign, matt, stone, neon, glass, metal } from '../build.js';
import { Model, scallop, canvas } from './model.js';
import { model, cast, world, chair, filmCamera } from './sets.js';

const TAU = Math.PI * 2;
const screenMat = (tex) => {
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  m.userData.looked = true;
  return m;
};
const put = (C, s, o, x, y, z, yaw = 0) => {
  const [a, b] = s.at(x, z);
  o.position.set(a, s.y + y, b);
  o.rotation.y = s.yaw + yaw;
  C.world.add(o);
  return o;
};
export function heart(size = 1, d = 0.2) {
  const h = [];
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * TAU;
    h.push([(size * 16 * Math.sin(t) ** 3) / 32, (size * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 32]);
  }
  return [h, d];
}

// ---------- the social desk ----------
function alwaysSet(C) {
  const s = C.claim([300, 170], 12, 'social');
  // three phones as tall as a house, leaning in, with the feed running down them
  const m = new Model();
  m.cyl(8.6, 8.4, 0.24, 0, 0.12, -2.2, '#ffb7cf', undefined, 48).cyl(8.0, 7.9, 0.16, 0, 0.3, -2.2, '#ff7ea9', undefined, 48);
  for (const [x, z, a] of [[-5.3, -5.4, 0.42], [0, -6.6, 0], [5.3, -5.4, -0.42]]) {
    m.box(4.5, 8.2, 0.5, x, 4.5, z, '#1d1430', [0, a, 0], 0.22).box(5, 0.5, 1.6, x, 0.55, z, '#e2407a', [0, a, 0], 0.1);
    m.use('glow').box(1.1, 0.09, 0.03, x + Math.sin(a) * 0.27, 8.28, z + Math.cos(a) * 0.27, '#5a4a78', [0, a, 0]).use('matt');
  }
  // the desk, bent round whoever's on shift
  for (let i = 0; i < 9; i++) {
    const a = -1.05 + i * 0.26;
    m.box(1.0, 0.1, 0.85, Math.sin(a) * 3.6, 1.24, -3.2 + Math.cos(a) * 3.6, '#fff0df', [0, a, 0]).box(0.92, 0.85, 0.12, Math.sin(a) * 3.85, 0.8, -3.2 + Math.cos(a) * 3.85, i % 2 ? '#e2407a' : '#ff8fb4', [0, a, 0]);
  }
  for (const a of [-0.65, 0, 0.65]) m.box(0.72, 0.46, 0.05, Math.sin(a) * 3.5, 1.56, -3.2 + Math.cos(a) * 3.5, '#1d1430', [-0.15, a, 0], 0.03).use('glow').box(0.64, 0.38, 0.01, Math.sin(a) * 3.47, 1.56, -3.2 + Math.cos(a) * 3.47, '#ff9fd0', [0.15, a + Math.PI, 0]).use('matt');
  m.cyl(0.06, 0.05, 0.11, 0.7, 1.35, 0.3, '#ffcf4a').cyl(0.06, 0.05, 0.11, -1.7, 1.35, -0.2, '#35c7d6');
  // a hash you can sit in, hearts, beanbags, a ring of light for filming in
  for (const e of [-1, 1]) m.box(0.42, 3.1, 0.5, -7.6 + e * 0.6, 1.75, 3.0, '#ffcf4a', [0, 0.5, -0.14], 0.08).box(2.6, 0.42, 0.5, -7.6, 1.75 + e * 0.55, 3.0, '#ffcf4a', [0, 0.5, 0], 0.08);
  for (const [x, z, c] of [[-4.4, 4.6, '#35c7d6'], [-5.8, 5.9, '#a56bff'], [6.5, 1.2, '#ffcf4a']]) m.ball(0.75, x, 0.42, z, c, [1, 0.62, 1]).ball(0.5, x, 0.72, z - 0.35, c, [1, 0.9, 0.6]);
  m.use('metal').cyl(0.04, 0.03, 2.1, 5.4, 1.3, 4.0, '#2b2b33');
  for (let i = 0; i < 3; i++) m.cyl(0.02, 0.02, 0.7, 5.4 + Math.sin(i * 2.09) * 0.25, 0.42, 4 + Math.cos(i * 2.09) * 0.25, '#2b2b33', [Math.cos(i * 2.09) * -0.7, 0, Math.sin(i * 2.09) * 0.7]);
  m.use('glow').ring(0.62, 0.07, 5.4, 2.5, 4.0, '#fff2d8', [0, -0.7, 0]);
  m.use('gloss');
  const [h] = heart(1);
  for (const [x, y, z, k, c] of [[7.6, 2.2, -2, 1.9, '#ff3f7f'], [8.4, 4.4, -2.6, 1.1, '#ff9fc0'], [-8.3, 5.0, -2.4, 1.3, '#ff3f7f']]) m.cut(h, 0.4, x, y, z, c, [0, x > 0 ? -0.5 : 0.5, 0.1], k, 0.12);
  m.use('metal').cyl(0.03, 0.03, 3.4, 8.4, 2.3, -2.6, '#fff0df').cyl(0.03, 0.03, 4.2, -8.3, 2.4, -2.4, '#fff0df').cyl(0.05, 0.05, 1.6, 7.6, 1.0, -2, '#fff0df');
  model(C, s, m);
  s.slab(matt('#ff7ea9'), 11.6, 11.6, 0, 0.38, -2.2, 0.1);
  for (const [x, z, a] of [[-5.3, -5.4, 0.42], [0, -6.6, 0], [5.3, -5.4, -0.42]]) s.block(4.6, 0.8, x, 0, 8.6, z, a);
  for (const a of [-0.8, -0.3, 0.3, 0.8]) s.block(1.9, 0.9, Math.sin(a) * 3.6, 0, 1.3, -3.2 + Math.cos(a) * 3.6, a);
  s.block(2.4, 0.7, -7.6, 0, 3, 3, 0.5);
  sign(s.B, text('The social desk', { fg: '#ff9ac8' }), 1.15, 0, 9.4, -6.3, s.F);
  sign(s.B, text('Never closed', { fg: '#ffcf4a' }), 0.5, 0, 0.8, 0.86, s.F);
  // the feed itself: cards, faces, hearts, going past for ever
  const HUE = ['#ff4f9e', '#ffcf4a', '#35c7d6', '#a56bff', '#ff7a3c', '#4dd06a'];
  const tex = canvas(256, 1024, (c, w) => {
    c.fillStyle = '#fff6ea';
    c.fillRect(0, 0, w, 1024);
    for (let i = 0; i < 4; i++) {
      const y = i * 256;
      c.fillStyle = HUE[i];
      c.beginPath();
      c.arc(28, y + 26, 14, 0, 7);
      c.fill();
      c.fillStyle = '#3a2048';
      c.fillRect(50, y + 15, 90, 9);
      c.fillStyle = '#c9b4c4';
      c.fillRect(50, y + 30, 56, 6);
      c.fillStyle = HUE[(i + 2) % 6];
      c.fillRect(10, y + 50, w - 20, 146);
      c.fillStyle = HUE[(i + 4) % 6];
      c.beginPath();
      if (i === 0) c.arc(128, y + 124, 48, 0, 7);
      if (i === 1) for (let k = 0; k < 14; k++) c.lineTo(128 + Math.cos(k * 0.449) * (k % 2 ? 26 : 62), y + 124 + Math.sin(k * 0.449) * (k % 2 ? 26 : 62));
      if (i === 2) c.moveTo(60, y + 186), c.lineTo(128, y + 66), c.lineTo(196, y + 186);
      if (i === 3) c.rect(76, y + 72, 104, 104);
      c.fill();
      c.fillStyle = '#ff3f7f';
      c.font = '30px sans-serif';
      c.fillText('♥', 12, y + 230);
      c.fillStyle = '#3a2048';
      c.fillRect(48, y + 214, 120, 8);
      c.fillRect(48, y + 230, 72, 6);
    }
  });
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.y = 0.72;
  const feeds = [[-5.3, -5.4, 0.42], [0, -6.6, 0], [5.3, -5.4, -0.42]].map(([x, z, a], i) => {
    const t = tex.clone();
    t.offset.y = i * 0.3;
    return put(C, s, new THREE.Mesh(new THREE.PlaneGeometry(4.0, 7.5), screenMat(t)), x + Math.sin(a) * 0.28, 4.45, z + Math.cos(a) * 0.28, a);
  });
  // hearts, going up all day
  const pop = Array.from({ length: 12 }, (_, i) => {
    const g = new Model().use('gloss').cut(h, 0.12, 0, 0, 0, ['#ff3f7f', '#ff9fc0', '#ffcf4a'][i % 3], undefined, 0.42, 0.04).done(false);
    return { g: put(C, s, g, 0, 0, 0), u: i / 12, x: Math.sin(i * 2.4) * 6.4, z: -4.6 + Math.cos(i * 2.4) * 1.1 };
  });
  const who = cast(C, s, {
    lead: { name: 'Social lead', color: '#ff7eb0', voice: 1.35, x: -1.4, y: 0.38, z: 2.2, yaw: 0.5, act: 'phone', prop: 'phone', seed: 0.33, fem: true, style: 'streetwear', top: '#ff4f9e', outer: '#2d2a4a', pants: '#2b2b33' },
    creator: { name: 'Creator', color: '#ffcf4a', voice: 1.15, x: 5.0, y: 0, z: 5.6, yaw: 2.9, act: 'cheer', seed: 0.71, fem: false, top: '#ffcf4a', pants: '#3a4a6a', style: 'streetwear' },
    manager: { name: 'Community manager', color: '#7fe0d0', voice: 0.9, x: 0, y: 0.38, z: -1.7, yaw: 0, act: 'type', seed: 0.18, fem: true, top: '#1f8f8a', pants: '#2b2b33' },
  });
  C.npc({ ...world(s, -4.4, 5.6), yaw: s.yaw + 0.4, act: 'phone', role: 'Night shift', lines: ['Somebody in Ajmer has asked us a question. At four in the morning. I love them.', 'I scroll so you don’t have to.'] });
  return {
    s, who, start: world(s, 0.6, 7.6), color: '#ff4f9e', feeds, speed: 0.05,
    update(t, dt) {
      feeds.forEach((f, i) => (f.material.map.offset.y -= dt * this.speed * (i === 1 ? 1.5 : 1)));
      for (const q of pop) {
        q.u = (q.u + dt * 0.11 * (1 + this.speed * 4)) % 1;
        const [x, z] = s.at(q.x + Math.sin(q.u * 9 + q.z) * 0.4, q.z);
        q.g.position.set(x, s.y + 0.6 + q.u * 9.5, z);
        q.g.rotation.y = s.yaw + Math.sin(t + q.u * 12) * 0.6;
        q.g.scale.setScalar(Math.min(1, q.u * 6, (1 - q.u) * 6));
      }
    },
  };
}

// ---------- the event lawn ----------
function doorsSet(C) {
  const s = C.claim([-170, 242], 16, 'plaza');
  const m = new Model();
  m.box(12, 0.9, 6, 0, 0.45, -8, '#3a2350').box(12.2, 0.12, 6.2, 0, 0.94, -8, '#6a4a8a');
  for (let i = 0; i < 12; i++) m.box(0.9, 0.8, 0.05, -5.5 + i, 0.45, -4.97, i % 2 ? '#ffcf4a' : '#e2407a');
  for (let i = 0; i < 3; i++) m.box(2.2, 0.3 * (3 - i), 0.42, 4.2, 0.15 * (3 - i), -4.75 + i * 0.42, '#6a4a8a');
  // the gate, the chai counter, the generator, crates
  for (const e of [-1, 1]) m.box(1.1, 4.4, 1.1, e * 3, 2.2, 13, '#e98f7c', undefined, 0.06).box(1.4, 0.3, 1.4, e * 3, 4.5, 13, '#fff0df').turn([[0.1, 0], [0.75, 0.1], [0.8, 0.5], [0.4, 1.1], [0.04, 1.5]], e * 3, 4.65, 13, '#ffcf4a');
  const arch = new THREE.Shape([[-2.5, 0], [2.5, 0], [2.5, 1.7], [-2.5, 1.7]].map(([a, b]) => new THREE.Vector2(a, b)));
  arch.holes.push(new THREE.Path(scallop(4.4, 2.6, 7).map(([a, b]) => new THREE.Vector2(a, b - 1.44)).filter((p) => p.y >= 0.01)));
  m.put(new THREE.ExtrudeGeometry(arch, { depth: 0.5, bevelEnabled: false }), '#e98f7c', 0, 3.0, 12.75);
  m.box(3.4, 1.05, 0.9, -11, 0.53, 1.5, '#1f8f8a', [0, 1.1, 0]).box(3.6, 0.09, 1.05, -11, 1.1, 1.5, '#fff0df', [0, 1.1, 0]);
  for (let i = 0; i < 8; i++) m.box(0.48, 0.05, 1.9, -11 + Math.cos(1.1) * (i - 3.5) * 0.48, 2.85, 1.5 - Math.sin(1.1) * (i - 3.5) * 0.48, i % 2 ? '#fff4e2' : '#1f8f8a', [0, 1.1, 0]);
  for (const e of [-1, 1]) m.cyl(0.05, 0.05, 2.8, -11 + Math.cos(1.1) * e * 1.8, 1.4, 1.5 - Math.sin(1.1) * e * 1.8, '#6b4128');
  m.use('metal').turn([[0.02, 0], [0.3, 0], [0.34, 0.3], [0.28, 0.6], [0.1, 0.75]], -11.2, 1.15, 1.1, '#d9dbe2').use('matt');
  m.box(2.6, 1.7, 1.5, 11.6, 0.95, -5.2, '#ffb02e', [0, -0.5, 0], 0.08).box(2.7, 0.2, 1.6, 11.6, 0.2, -5.2, '#2b2b33', [0, -0.5, 0]).cyl(0.09, 0.09, 0.7, 10.9, 2.1, -5.7, '#2b2b33');
  for (let i = 0; i < 6; i++) m.box(0.06, 0.8, 0.02, 11.05 + i * 0.16, 1.0, -4.26 + i * 0.085, '#2b2b33', [0, -0.5, 0]);
  for (const [x, z, a] of [[9.6, 6.6, 0.3], [10.8, 7.4, 0.9], [10.2, 5.5, 0]]) m.box(1.1, 0.8, 0.8, x, 0.4, z, '#2b2b45', [0, a, 0]).box(1.13, 0.06, 0.83, x, 0.55, z, '#c9ccd6', [0, a, 0]);
  model(C, s, m);
  s.box(neon('#a56bff'), 12.1, 0.07, 0.06, 0, 0.98, -4.92, { solid: false });
  s.slab(matt('#6a4a8a'), 12, 6, 0, 1.0, -8, 0.1);
  s.stairs(matt('#6a4a8a'), 2.2, 1.3, 1.0, 4.2, 0, -4.3, Math.PI, { rails: false });
  s.block(9, 0.3, -1.4, 0, 0.95, -5.0);
  for (const e of [-1, 1]) s.block(1.1, 1.1, e * 3, 0, 4.4, 13);
  s.block(3.4, 0.9, -11, 0, 1.1, 1.5, 1.1);
  s.block(2.6, 1.5, 11.6, 0, 1.8, -5.2, -0.5);
  sign(s.B, text('Udaan', { fg: '#ffcf4a' }), 1.2, 0, 5.4, 13.4, s.F);
  sign(s.B, text('A night for kites', { fg: '#ff9ac8' }), 0.5, 0, 6.35, 13.4, s.F);
  // the crane: a mast, an arm that turns, a trolley on it, and a hook
  const crane = new THREE.Group();
  const mast = new Model().use('metal');
  const Y = '#ffb02e';
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) mast.box(0.13, 14, 0.13, x, 7, z, Y);
  for (let i = 0; i < 13; i++) for (const r of [0, 1.57]) mast.box(1.4, 0.07, 0.07, r ? 0.5 * (i % 2 ? 1 : -1) : 0, 0.8 + i * 1.04, r ? 0 : 0.5 * (i % 2 ? 1 : -1), Y, [0, r, i % 2 ? 0.7 : -0.7]);
  mast.use('matt').box(2.4, 0.7, 2.4, 0, 0.35, 0, '#8a7d6a');
  crane.add(mast.done());
  const arm = new THREE.Group();
  arm.position.y = 14;
  const a = new Model().use('metal');
  for (const [y, z] of [[0, -0.35], [0, 0.35], [0.8, 0]]) a.box(21, 0.11, 0.11, 6.5, y, z, Y);
  for (let i = 0; i < 20; i++) a.box(0.06, 0.95, 0.06, -3.5 + i * 1.04, 0.4, i % 2 ? 0.17 : -0.17, Y, [i % 2 ? 0.4 : -0.4, 0, i % 2 ? 0.5 : -0.5]);
  a.use('matt').box(1.8, 1.5, 1.5, -3.5, -0.5, 0, '#8a7d6a').box(1.3, 1.5, 1.2, 0.9, -0.95, 0.9, '#fff0df').use('gloss').box(1.0, 0.8, 0.04, 1.0, -0.85, 1.52, '#2f4a66').box(0.04, 0.8, 0.9, 1.57, -0.85, 0.9, '#2f4a66');
  a.use('glow').ball(0.14, 17, 0.95, 0, '#ff3b4e');
  arm.add(a.done());
  const trolley = new Model().use('metal').box(0.8, 0.22, 1.0, 0, -0.14, 0, '#2b2b33').done();
  arm.add(trolley);
  crane.add(arm);
  put(C, s, crane, -12.4, 0, -7.4);
  s.post(1.2, -12.4, 0, 6, -7.4);
  const who = cast(C, s, {
    producer: { name: 'Event producer', color: '#ffcf4a', voice: 1.0, x: 2.0, z: 6.6, yaw: 0.4, act: 'phone', prop: 'phone', seed: 0.41, fem: true, top: '#2b2b33', pants: '#2b2b33', style: 'streetwear', outer: '#ffb02e' },
    rigger: { name: 'Rigger', color: '#7fe0d0', voice: 0.72, x: -8.6, z: -3.6, yaw: 1.2, act: 'point', seed: 0.88, fem: false, beard: true, top: '#ff7a3c', pants: '#3a4a6a' },
    host: { name: 'The host', color: '#ff9fd0', voice: 1.25, x: 1.6, y: 1.0, z: -7.4, yaw: 0, act: 'read', seed: 0.57, fem: true, top: '#a81f6a', pants: '#a81f6a', style: 'linen' },
    chai: { name: 'Caterer', color: '#e8a06a', voice: 0.85, x: -11.9, z: 1.0, yaw: 1.1, act: 'coffee', prop: 'cup', seed: 0.29, fem: false, top: '#1f8f8a', pants: '#f4ecdf' },
  });
  C.npc({ ...world(s, 9.4, -3.4), yaw: s.yaw + 2.4, act: 'box', role: 'Electrician', lines: ['It’s all one generator. Don’t tell the producer.', 'If the lights go, it’s the samosa machine.'] });
  return {
    s, who, start: world(s, 3.4, 8.8), color: '#ffcf4a', crane, arm, trolley,
    update(t) {
      if (this.busy) return;
      arm.rotation.y = -0.5 + Math.sin(t * 0.12) * 0.5;
      trolley.position.x = 9 + Math.sin(t * 0.21) * 5;
    },
  };
}

// ---------- the pitch, and the van it all goes out from ----------
function tossSet(C) {
  const s = C.claim([350, -20], 16, 'razorpay');
  const m = new Model();
  m.cyl(13.6, 13.6, 0.08, 0, 0.05, -1, '#5f9a4a', undefined, 60).cyl(13.0, 13.0, 0.02, 0, 0.1, -1, '#6fae55', undefined, 60);
  for (let i = -3; i <= 3; i++) if (i % 2) m.box(1.8, 0.02, 24, i * 1.8, 0.115, -1, '#7dbb60', undefined, 0.004);
  m.box(2.7, 0.03, 15, 0, 0.13, -1, '#d9b98a', undefined, 0.01);
  for (const e of [-1, 1]) m.box(2.6, 0.01, 0.07, 0, 0.152, -1 + e * 6.1, '#ffffff', undefined, 0).box(0.05, 0.01, 1.2, -1.1, 0.152, -1 + e * 6.6, '#ffffff', undefined, 0).box(0.05, 0.01, 1.2, 1.1, 0.152, -1 + e * 6.6, '#ffffff', undefined, 0);
  m.ring(12.4, 0.05, 0, 0.16, -1, '#ffffff', [Math.PI / 2, 0, 0], TAU, 80);
  // four masts of lamps, and a stand to shout from
  for (const [x, z] of [[-12.6, -10.4], [12.6, -10.4]]) {
    m.use('metal').cyl(0.16, 0.24, 11, x, 5.5, z, '#c9ccd6').box(3.4, 2.0, 0.2, x, 11.6, z, '#4b4b57', [0.25, x > 0 ? -0.6 : 0.6, 0]).use('glow');
    for (let i = 0; i < 12; i++) m.ball(0.2, x + (-1.2 + (i % 4) * 0.8) * Math.cos(0.6), 11.0 + Math.floor(i / 4) * 0.62, z + 0.2 + (x > 0 ? 1 : -1) * (-1.2 + (i % 4) * 0.8) * Math.sin(0.6), '#fff6dc', 1, undefined, 8);
    m.use('matt');
  }
  for (let i = 0; i < 4; i++) m.box(11, 0.5, 1.0, 0, 0.35 + i * 0.5, -12.4 - i * 0.62, i % 2 ? '#35c7d6' : '#ffcf4a');
  // the van: a dish, a door you can see the desk through
  m.box(2.7, 2.7, 6.2, 11.4, 1.75, 6.2, '#f4ecdf', [0, 0.5, 0], 0.14).box(2.74, 0.5, 6.24, 11.4, 1.5, 6.2, '#1f8f8a', [0, 0.5, 0], 0.02).box(2.3, 1.3, 0.1, 11.4 + Math.sin(0.5) * 3.1, 2.1, 6.2 + Math.cos(0.5) * 3.1, '#223044', [0, 0.5, 0]);
  for (const [a, b] of [[-1.25, -2], [1.25, -2], [-1.25, 2.1], [1.25, 2.1]]) m.cyl(0.46, 0.46, 0.32, 11.4 + a * Math.cos(0.5) + b * Math.sin(0.5), 0.46, 6.2 - a * Math.sin(0.5) + b * Math.cos(0.5), '#1b1b22', [0, 0.5, Math.PI / 2]);
  m.use('metal').cyl(0.08, 0.08, 1.2, 11.2, 3.6, 5.4, '#8d8fa3').put(new THREE.SphereGeometry(1.35, 24, 10, 0, TAU, 0, 1.05), '#f4ecdf', 11.2, 5.2, 5.4, [2.3, 0, 0.3]).cyl(0.03, 0.03, 1.3, 11.1, 4.6, 6.0, '#2b2b33', [0.9, 0, 0]);
  model(C, s, m);
  for (const e of [-1, 1]) {
    const w = new Model();
    for (const x of [-0.18, 0, 0.18]) w.cyl(0.03, 0.03, 0.95, x, 0.55, 0, '#ffcf4a');
    w.box(0.2, 0.03, 0.04, -0.09, 1.04, 0, '#fff0df').box(0.2, 0.03, 0.04, 0.09, 1.04, 0, '#fff0df');
    model(C, s, w, 0, 0.1, -1 + e * 6.9);
  }
  s.block(2.7, 6.2, 11.4, 0, 3.1, 6.2, 0.5);
  for (const x of [-12.6, 12.6]) s.post(0.3, x, 0, 11, -10.4);
  for (let i = 0; i < 4; i++) s.block(11, 1.0, 0, 0, 0.6 + i * 0.5, -12.4 - i * 0.62);
  const v = s.sub(11.4, 0, 6.2, 0.5);
  sign(s.B, text('On air', { fg: '#ff6a7a' }), 0.8, -1.42, 2.55, 0, v.F, { yaw: -Math.PI / 2 });
  sign(s.B, text('Outside broadcast', { fg: '#1f6f6a', glow: false }), 0.44, -1.4, 1.5, 0, v.F, { yaw: -Math.PI / 2 });
  s.box(metal('#7a5a4c'), 7, 0.2, 0.2, -8, 4.6, 9.4, { solid: false });
  for (const x of [-11.4, -4.6]) s.box(metal('#7a5a4c'), 0.18, 4.7, 0.18, x, 0, 9.4);
  sign(s.B, text('Toss at 7:30', { fg: '#58f0a0' }), 1.3, -8, 3.6, 9.5, s.F);
  const who = cast(C, s, {
    producer: { name: 'Broadcast producer', color: '#58f0a0', voice: 0.95, x: 7.2, z: 5.6, yaw: -0.6, act: 'phone', prop: 'phone', seed: 0.27, fem: false, top: '#1f6f6a', pants: '#2b2b33' },
    captain: { name: 'Team captain', color: '#ffcf4a', voice: 0.8, x: -4.4, z: 4.8, yaw: 0.8, act: 'idle', seed: 0.93, fem: false, beard: true, top: '#2f5fd0', pants: '#2f5fd0' },
    bowler: { name: 'Net bowler', color: '#ff9fd0', voice: 1.2, x: 0.8, z: -8.2, yaw: 0, act: 'idle', seed: 0.52, fem: true, top: '#ff7a3c', pants: '#2b2b45', style: 'streetwear' },
    director: { name: 'Ad director', color: '#c9b6ff', voice: 1.1, x: 4.6, z: 7.4, yaw: -0.9, act: 'point', seed: 0.14, fem: true, top: '#6a4ad0', pants: '#22222a' },
  });
  C.npc({ ...world(s, -8.4, -9), yaw: s.yaw + 0.8, act: 'cheer', role: 'Fan, early', lines: ['I’ve been here since Tuesday. Good seats go fast.', 'I only come for the ads. The cricket’s all right too.'] });
  return { s, who, start: world(s, 1.4, 10.4), color: '#58f0a0', update() {} };
}

// ---------- the small studio ----------
function frameSet(C) {
  const s = C.claim([360, 130], 12, 'films');
  // somebody's desk, twenty times too big
  const m = new Model();
  m.box(15, 0.7, 9, 0, 3.6, -3.4, '#c98f55', undefined, 0.12).box(15.2, 0.12, 9.2, 0, 3.98, -3.4, '#e0ab6c', undefined, 0.05);
  for (const [x, z] of [[-6.8, -7.2], [6.8, -7.2], [-6.8, 0.4], [6.8, 0.4]]) m.turn([[0.42, 0], [0.3, 0.5], [0.5, 0.9], [0.34, 1.4], [0.46, 3.3]], x, 0, z, '#a8683c');
  // a matchbox to live in, a reel of thread, a needle, buttons, a lamp bending over it all
  m.box(3.6, 1.5, 2.2, -4.4, 4.8, -4.8, '#e2407a', [0, 0.25, 0], 0.04).box(3.4, 1.2, 0.5, -4.1, 4.75, -3.6, '#fff0df', [0, 0.25, 0], 0.03).box(0.5, 0.9, 0.06, -4.0, 4.6, -3.32, '#6b3520', [0, 0.25, 0]);
  m.cyl(1.1, 1.1, 0.22, 4.6, 4.15, -5.2, '#d9a468').cyl(1.1, 1.1, 0.22, 4.6, 6.1, -5.2, '#d9a468').cyl(0.82, 0.82, 1.8, 4.6, 5.15, -5.2, '#35c7d6', undefined, 28);
  for (let i = 0; i < 9; i++) m.ring(0.84, 0.045, 4.6, 4.4 + i * 0.19, -5.2, i % 2 ? '#2aa5b4' : '#55d8e6', [Math.PI / 2, 0, 0]);
  m.use('metal').tube([[1.8, 4.1, -2.2], [6.4, 4.9, -0.9]], 0.09, '#d9dbe2', 0.03).use('gloss');
  for (const [x, z, c, r] of [[-0.6, -1.4, '#ffcf4a', 0.6], [-6.3, -0.9, '#35c7d6', 0.5], [1.2, -6.6, '#ff7a3c', 0.7]]) {
    m.cyl(r, r, 0.14, x, 4.12, z, c, undefined, 28).ring(r * 0.9, 0.06, x, 4.2, z, c, [Math.PI / 2, 0, 0]);
    for (const e of [-1, 1]) m.cyl(r * 0.13, r * 0.13, 0.16, x + e * r * 0.26, 4.13, z, '#2b1838');
  }
  m.use('matt').cyl(1.5, 1.3, 0.4, -7.2, 4.2, -7.0, '#1f8f8a').tube([[-7.2, 4.3, -7.0], [-7.6, 8.4, -6.6], [-5.6, 10.6, -5.0], [-3.8, 10.0, -3.9]], 0.16, '#1f8f8a', 0.16, 30).put(new THREE.ConeGeometry(1.7, 1.9, 28, 1, true), '#1f8f8a', -3.1, 9.3, -3.5, [0.2, 0, 0.42]).use('glow').ball(0.62, -2.9, 8.8, -3.4, '#ffe2a0');
  // the way up
  model(C, s, m);
  s.slab(matt('#e0ab6c'), 15, 9, 0, 4.05, -3.4, 0.1);
  s.stairs(stone('#c67865'), 2.0, 6.2, 4.05, 9.1, 0, 0.6, Math.PI, { light: '#ffcf4a' });
  s.slab(stone('#c67865'), 3.0, 2.2, 8.6, 4.05, -3.6, 0.3);
  for (const [x, z] of [[-6.8, -7.2], [6.8, -7.2], [-6.8, 0.4], [6.8, 0.4]]) s.post(0.5, x, 0, 3.4, z);
  s.block(3.6, 3.0, -4.3, 4, 5.5, -4.4, 0.25);
  s.post(1.0, 4.6, 4, 6.2, -5.2);
  sign(s.B, text('The small studio', { fg: '#7fe0d0' }), 0.95, 0, 3.6, 1.2, s.F);
  // two chairs under it, and wool everywhere
  const k = new Model();
  chair(k, -2.4, 3.4, 0.4, '#1f8f8a');
  k.box(3, 0.1, 1.4, 1.4, 0.95, 4.0, '#e0ab6c').box(0.1, 0.92, 1.3, 0.1, 0.46, 4, '#a8683c').box(0.1, 0.92, 1.3, 2.7, 0.46, 4, '#a8683c');
  for (const [x, y, z, r, c] of [[0.6, 1.2, 4.1, 0.24, '#ff7a3c'], [1.2, 1.17, 3.8, 0.2, '#4dd06a'], [1.8, 1.2, 4.2, 0.23, '#e2407a'], [-4.4, 0.6, 2.4, 0.6, '#ffcf4a'], [-5.5, 0.45, 3.3, 0.45, '#a56bff'], [-4.6, 0.35, 3.9, 0.35, '#35c7d6']]) {
    k.ball(r, x, y, z, c);
    for (let i = 0; i < 5; i++) k.ring(r * 1.0, r * 0.07, x, y, z, c, [i * 0.7, i * 1.1, 0], TAU, 20);
  }
  model(C, s, k);
  const cam = filmCamera().done();
  cam.scale.setScalar(1.3);
  put(C, s, cam, 2.0, 5.6, -0.2, Math.PI + 0.3);
  const who = cast(C, s, {
    animator: { name: 'Animator', color: '#7fe0d0', voice: 1.25, x: 1.3, z: 5.4, yaw: 0.3, act: 'idle', seed: 0.64, fem: true, style: 'linen', top: '#1f8f8a', pants: '#e8dcc6', hairStyle: 'bun' },
    knitter: { name: 'Knitter', color: '#ff9fd0', voice: 0.8, x: -2.4, z: 3.5, y: 0, yaw: 0.4, act: 'sit', seed: 0.37, fem: true, hair: '#cfc6c0', hairStyle: 'bun', top: '#a81f6a', pants: '#e8dcc6' },
  });
  C.npc({ ...world(s, 5.8, 3.8), yaw: s.yaw - 0.4, act: 'coffee', role: 'Lamp operator', lines: ['Twelve pictures a second. So far today we’ve made one second.', 'Nobody sneeze.'] });
  return { s, who, start: world(s, 3.0, 7.0), color: '#7fe0d0', update() {} };
}

// ---------- the big wall ----------
export const WALL = { w: 19, h: 11.4, y: 2.2, z: -9.6 };
function wallSet(C) {
  const s = C.claim([-20, 90], 16, 'plaza');
  const { w, h, y, z } = WALL;
  const m = new Model();
  m.box(w + 1, y + h + 0.6, 1.0, 0, (y + h + 0.6) / 2, z - 0.56, '#b9614f', undefined, 0.05).box(w + 1.5, 0.5, 1.5, 0, y + h + 0.8, z - 0.56, '#fff0df').box(w + 1.3, 0.8, 1.4, 0, 0.4, z - 0.5, '#8a3f4a');
  for (let i = 0; i < 19; i++) m.ball(0.24, -w / 2 + 0.25 + (i * (w - 0.5)) / 18, y + h + 1.25, z - 0.5, '#fff0df', [1, 1.5, 1], undefined, 8);
  for (const e of [-1, 1]) m.use('metal').box(0.18, 0.2, 2.6, e * 4.6, y + h + 1.1, z + 0.6, '#ffb02e').box(0.18, 0.2, 2.6, e * 7.6, y + h + 1.1, z + 0.6, '#8d8fa3').use('matt');
  // pots, ladders, a trestle, dropped sheets
  const P = ['#e2407a', '#ffcf4a', '#35c7d6', '#ff7a3c', '#a56bff'];
  m.box(9, 0.03, 4, -4, 0.03, -6, '#f4ecdf', [0, 0.05, 0], 0.01);
  for (let i = 0; i < 11; i++) {
    const [x, q] = [-7.4 + (i % 6) * 1.1, -5.4 - Math.floor(i / 6) * 0.9];
    m.cyl(0.26, 0.28, 0.5, x, 0.28, q, '#d9dbe2').cyl(0.25, 0.25, 0.02, x, 0.54, q, P[i % 5]).box(0.09, 0.2, 0.02, x + 0.1, 0.42, q + 0.27, P[i % 5]);
  }
  for (const e of [-1, 1]) m.box(0.09, 5.2, 0.1, 6.2 + e * 0.3, 2.5, -7.4, '#ffb02e', [-0.3, 0, 0]);
  for (let i = 0; i < 11; i++) m.box(0.6, 0.06, 0.08, 6.2, 0.4 + i * 0.44, -6.8 - i * 0.135, '#ffb02e');
  m.box(3, 0.1, 1.2, 5.6, 0.95, 3.2, '#e0ab6c').box(0.1, 0.92, 1, 4.3, 0.46, 3.2, '#a8683c').box(0.1, 0.92, 1, 6.9, 0.46, 3.2, '#a8683c').box(1.6, 0.02, 0.9, 5.5, 1.01, 3.2, '#fff6ea', [0, 0.1, 0]);
  for (const [i, x] of [4.6, 5.0, 6.6].entries()) m.cyl(0.07, 0.07, 0.24, x, 1.12, 2.9 + i * 0.1, P[i]);
  model(C, s, m);
  s.block(w + 1, 1, 0, 0, y + h + 1, z - 0.56);
  s.block(3, 1.2, 5.6, 0, 1, 3.2);
  // the wall's own picture: bare plaster, till somebody paints it
  const tex = canvas(1024, 614, (c, W, H) => bare(c, W, H));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.16 }));
  face.material.userData.looked = true;
  face.receiveShadow = true;
  put(C, s, face, 0, y + h / 2, z + 0.02);
  // two cradles on ropes: one yours, one theirs
  const cradles = ['#ffb02e', '#8d8fa3'].map((c, i) => {
    const g = new THREE.Group();
    const k = new Model().use('metal').box(2.9, 0.1, 1.0, 0, 0, 0, c);
    for (const q of [-0.46, 0.46]) for (const Y of [0.55, 1.05]) if (q > 0 || Y < 1) k.box(2.9, 0.06, 0.06, 0, Y, q, c);
    for (const q of [-1.42, 1.42]) k.box(0.07, 1.1, 0.07, q, 0.55, 0.46, c).box(0.07, 1.1, 0.07, q, 0.55, -0.46, c).box(0.07, 0.07, 1, q, 1.05, 0, c).cyl(0.1, 0.1, 0.12, q, 1.2, 0, '#2b2b33', [Math.PI / 2, 0, 0]);
    k.use('matt').cyl(0.2, 0.22, 0.36, 0.95, 0.24, 0.1, '#d9dbe2').cyl(0.19, 0.19, 0.02, 0.95, 0.42, 0.1, i ? '#8d8fa3' : '#e2407a').cyl(0.2, 0.22, 0.36, -0.95, 0.24, 0.1, '#d9dbe2').cyl(0.19, 0.19, 0.02, -0.95, 0.42, 0.1, i ? '#6a6c7c' : '#ffcf4a');
    g.add(k.done());
    const ropes = [-1.42, 1.42].map((q) => {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#f4ecdf' }));
      r.position.set(q, 1.2, 0);
      g.add(r);
      return r;
    });
    C.world.add(g);
    return {
      g,
      at(x, Y, tilt = 0) {
        const [a, b] = s.at(x, z + 1.15);
        g.position.set(a, s.y + Y, b);
        g.rotation.set(0, s.yaw, tilt, 'YXZ');
        for (const r of ropes) (r.scale.y = Math.max(0.1, y + h - Y)), (r.rotation.z = -tilt);
      },
    };
  });
  cradles[0].at(-5, 3.2);
  cradles[1].at(6.4, 7.4);
  sign(s.B, text('The big wall', { fg: '#ff9a5c' }), 1.1, 0, y + h + 2.3, z + 0.2, s.F);
  const who = cast(C, s, {
    art: { name: 'Art director', color: '#c9b6ff', voice: 1.1, x: 4.8, z: 4.6, yaw: 0.4, act: 'think', seed: 0.23, fem: true, top: '#2b2b33', pants: '#2b2b33', style: 'linen' },
    painter: { name: 'Site painter', color: '#ff9a5c', voice: 0.8, x: 2.6, z: 3.6, yaw: 0.2, act: 'idle', seed: 0.81, fem: false, beard: true, top: '#fff0df', pants: '#3a4a6a' },
    rival: { name: 'Grey & Sons, wall contractors', color: '#c9ccd6', voice: 0.6, rough: 0.3, x: 9.6, z: -3.2, yaw: -0.8, act: 'angry', seed: 0.47, fem: false, top: '#8d8fa3', pants: '#5b5b66' },
  });
  C.npc({ ...world(s, -8.6, 3.2), yaw: s.yaw + 0.5, act: 'phone', role: 'Paint supplier', lines: ['Forty litres of pink. Forty. I asked twice.', 'It dries in an hour. It’s argued about for a year.'] });
  return { s, who, start: world(s, 0, 8.6), color: '#ff7a3c', tex, cradles, face, update() {} };
}
export function bare(c, W, H) {
  c.fillStyle = '#e9d3bf';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(${120 + (i % 5) * 20},${80 + (i % 7) * 10},70,${0.03 + (i % 4) * 0.012})`;
    c.beginPath();
    c.ellipse((i * 197) % W, (i * 131) % H, 20 + (i % 9) * 9, 8 + (i % 5) * 7, i, 0, 7);
    c.fill();
  }
  c.strokeStyle = 'rgba(120,70,60,0.16)';
  for (let y = 0; y < H; y += 34) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
}

// ---------- the war room ----------
function thursdaySet(C) {
  const s = C.claim([260, 110], 16, 'razorpay');
  // a glass room, so everyone can see how secret it is
  s.box(stone('#e98a78'), 17, 0.4, 13, 0, 0, -4);
  for (const [x, z, w, a] of [[0, -10.3, 16.4, 0], [-8.2, -4, 12.4, 1], [8.2, -4, 12.4, 1]]) (s.box(glass('#bfeff5'), a ? 0.1 : w, 4.4, a ? w : 0.1, x, 0.4, z, { top: false }));
  for (const x of [-8.2, -4.1, 4.1, 8.2]) for (const z of [-10.3, 2.3]) s.box(stone('#fff0df'), 0.4, 4.6, 0.4, x, 0.4, z, { top: false });
  s.box(stone('#f4d9c4'), 18, 0.45, 14, 0, 5, -4);
  s.box(neon('#35c7d6'), 17.6, 0.1, 0.1, 0, 5.1, 3.06, { solid: false });
  s.stairs(stone('#c67865'), 5, 0.8, 0.4, 0, 0, 2.9, Math.PI, { rails: false });
  // the table, with the whole city on it
  const m = new Model();
  m.cyl(3.4, 3.2, 0.2, 0, 1.3, -4.6, '#3a2350', undefined, 48).cyl(0.7, 1.4, 0.9, 0, 0.8, -4.6, '#2b1838', undefined, 24).cyl(3.2, 3.2, 0.03, 0, 1.42, -4.6, '#ecd0b8', undefined, 48);
  const R = (k) => Math.abs(Math.sin(k * 127.1) * 43758.5) % 1;
  for (let i = 0; i < 86; i++) {
    const a = R(i) * TAU;
    const d = 0.5 + R(i + 200) * 2.5;
    const h = 0.12 + R(i + 400) * (d < 1.6 ? 0.75 : 0.35);
    const w = 0.14 + R(i + 500) * 0.12;
    m.box(w, h, w, Math.cos(a) * d, 1.43 + h / 2, -4.6 + Math.sin(a) * d, ['#e98a78', '#d9785f', '#fff0df', '#c67865'][i % 4], [0, a, 0], 0.01);
    if (i % 7 === 0) m.ball(w * 0.5, Math.cos(a) * d, 1.43 + h, -4.6 + Math.sin(a) * d, '#ffcf4a', 1, undefined, 8);
  }
  m.use('glow');
  for (const r of [1.2, 2.3]) m.ring(r, 0.018, 0, 1.46, -4.6, '#35f0ff', [Math.PI / 2, 0, 0], TAU, 60);
  for (let i = 0; i < 5; i++) m.box(4.4, 0.012, 0.03, Math.cos(i * 1.257) * 0.9, 1.455, -4.6 + Math.sin(i * 1.257) * 0.9, '#ffcf4a', [0, -i * 1.257, 0], 0).cyl(0.05, 0.05, 0.4, Math.cos(i * 1.257 + 0.4) * 2.4, 1.7, -4.6 + Math.sin(i * 1.257 + 0.4) * 2.4, ['#ff4f9e', '#ffcf4a', '#35f0ff', '#58f0a0', '#a56bff'][i]);
  // the plan, all over the back wall; the thing itself, under a cloth
  m.use('matt').box(9, 2.9, 0.12, 0, 2.9, -10.0, '#fff6ea');
  for (let d = 0; d < 4; d++) {
    m.box(2.0, 0.34, 0.03, -3.3 + d * 2.2, 4.05, -9.92, d === 3 ? '#e2407a' : '#3a2350');
    for (let k = 0; k < 4 + (d === 3 ? 4 : 0); k++) m.box(0.52, 0.38, 0.03, -3.95 + d * 2.2 + (k % 3) * 0.64, 3.55 - Math.floor(k / 3) * 0.5, -9.92, ['#ffcf4a', '#ff9fd0', '#7fe0d0', '#ffb46a'][(k + d) % 4], [0, 0, (R(k * 3 + d) - 0.5) * 0.14]);
  }
  m.box(1.4, 1.1, 1.4, 5.6, 0.95, -1.4, '#3a2350', undefined, 0.06).ball(0.86, 5.6, 1.9, -1.4, '#e2407a', [1, 0.95, 1]).turn([[1.15, 0], [0.98, 0.5], [0.85, 0.9]], 5.6, 1.2, -1.4, '#c92f68', undefined, 10);
  for (let i = 0; i < 4; i++) chair(m, Math.sin(i * 1.4 + 0.4) * 4.5, -4.6 + Math.cos(i * 1.4 + 0.4) * 4.5, i * 1.4 + 0.4 + Math.PI, i % 2 ? '#1f8f8a' : '#e2407a');
  model(C, s, m, 0, 0.0, 0);
  s.post(3.3, 0, 0, 1.5, -4.6);
  s.block(1.6, 1.6, 5.6, 0, 2.6, -1.4);
  sign(s.B, text('Thursday', { fg: '#7ff0ff' }), 1.5, 0, 6.3, 2.6, s.F);
  sign(s.B, text('Please don’t look in', { fg: '#ffcf4a' }), 0.5, 0, 5.2, 3.12, s.F);
  // how long there is
  const clockTex = canvas(512, 160, () => {});
  const clock = put(C, s, new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.12), screenMat(clockTex)), -5.6, 3.9, -9.6);
  let was = '';
  const who = cast(C, s, {
    lead: { name: 'Launch lead', color: '#7ff0ff', voice: 1.05, x: -1.6, y: 0.4, z: -0.4, yaw: 0.4, act: 'present', seed: 0.77, fem: true, top: '#1c3a5a', pants: '#1c3a5a', style: 'linen' },
    pr: { name: 'Press office', color: '#ff9fd0', voice: 1.3, x: 3.6, y: 0.4, z: -6.8, yaw: -0.5, act: 'phone', prop: 'phone', seed: 0.31, fem: false, top: '#ff7eb0', pants: '#2b2b33' },
    maker: { name: 'The person who made it', color: '#ffcf4a', voice: 0.85, x: 4.0, y: 0.4, z: -0.4, yaw: 0.7, act: 'think', seed: 0.06, fem: false, beard: true, top: '#ffcf4a', pants: '#3a4a6a' },
  });
  C.npc({ ...world(s, -9.6, 5), yaw: s.yaw + 0.4, act: 'idle', role: 'Door', lines: ['What’s in there? Nothing. What’s a launch? Never heard of one.', 'You’re not on the list. There is no list.'] });
  return {
    s, who, start: world(s, 0, 6.4), color: '#35c7d6', clock,
    update(t) {
      const left = this.left ?? 86400 * 2 + 3600 * 14 - (t % 86400);
      const q = [Math.floor(left / 3600), Math.floor(left / 60) % 60, Math.floor(left) % 60].map((v) => String(Math.max(0, v)).padStart(2, '0')).join(':');
      if (q === was) return;
      was = q;
      const c = clockTex.image.getContext('2d');
      c.fillStyle = '#1d0f2a';
      c.fillRect(0, 0, 512, 160);
      c.fillStyle = '#ff5f74';
      c.font = '800 108px "Bricolage Grotesque", sans-serif';
      c.textAlign = 'center';
      c.fillText(q, 256, 118);
      clockTex.needsUpdate = true;
    },
  };
}

// ---------- potters' lane ----------
export function diyaModel(m, x, y, z, k = 1, a = 0) {
  return m.turn([[0.02, 0], [0.07, 0], [0.13, 0.05], [0.14, 0.075], [0.11, 0.06], [0.02, 0.03]].map(([r, h]) => [r * k, h * k]), x, y, z, '#c4643c', undefined, 12).ball(0.045 * k, x + Math.sin(a) * 0.125 * k, y + 0.06 * k, z + Math.cos(a) * 0.125 * k, '#c4643c', 1, undefined, 6);
}
function diyaSet(C) {
  const s = C.claim([-350, 150], 16, 'grofers');
  // two mud houses with painted doorways, a yard between them
  const house = (x, z, w, d, yaw, c) => {
    const q = s.sub(x, 0, z, yaw);
    const m = new Model();
    m.box(w, 3, d, 0, 1.5, 0, c, undefined, 0.12).box(w + 0.7, 0.24, d + 0.7, 0, 3.1, 0, '#a8683c', undefined, 0.08);
    for (let i = 0; i < Math.floor(w / 0.42); i++) m.cyl(0.13, 0.13, d + 1, -w / 2 + 0.2 + i * 0.42, 3.32, 0, i % 2 ? '#c98f55' : '#b57a47', [Math.PI / 2, 0, 0], 8);
    m.cut(scallop(1.5, 2.3), 0.06, 0, 0.02, d / 2, '#fff0df').cut(scallop(1.2, 2.05), 0.08, 0, 0.02, d / 2, '#6b2c3c');
    for (const e of [-1, 1]) {
      m.cut(scallop(0.8, 1), 0.05, e * w * 0.33, 1.1, d / 2, '#fff0df').use('glow').cut(scallop(0.6, 0.82), 0.06, e * w * 0.33, 1.16, d / 2, '#b0703a').use('matt');
      for (let i = 0; i < 5; i++) m.ball(0.05, e * (1.0 + (i % 2) * 0.12), 0.3 + i * 0.38, d / 2 + 0.01, '#fff6ea', [1, 1, 0.3], undefined, 6);
    }
    for (let i = 0; i < 14; i++) m.put(new THREE.ConeGeometry(0.09, 0.18, 3), '#fff6ea', -w / 2 + 0.3 + (i * (w - 0.6)) / 13, 2.78, d / 2 + 0.02, [0, 0, Math.PI], [1, 1, 0.2]);
    model(C, q, m);
    q.block(w, d, 0, 0, 3.4, 0);
    return q;
  };
  house(-6.2, -8.4, 6.4, 4.6, 0.35, '#e0a07c');
  house(6.4, -8.6, 5.6, 4.4, -0.35, '#d98f74');
  const m = new Model();
  // the kiln, still warm
  m.turn([[1.9, 0], [2.0, 0.6], [1.6, 1.5], [0.8, 2.1], [0.45, 2.3]], 0.2, 0, -10.4, '#a8543c').cut(scallop(0.9, 0.9), 0.1, 0.2, 0.05, -8.52, '#2b1218').use('glow').ball(0.3, 0.2, 0.35, -8.7, '#ff8a3c').use('matt');
  // boards of diyas drying in rows, and pots stacked as high as they'll go
  for (let b = 0; b < 3; b++) {
    m.box(3.4, 0.08, 0.7, -8.6 + b * 0.25, 0.4 + b * 0.02, -1.6 + b * 1.15, '#c98f55').box(0.1, 0.4, 0.6, -10 + b * 0.25, 0.2, -1.6 + b * 1.15, '#8a5a34').box(0.1, 0.4, 0.6, -7.2 + b * 0.25, 0.2, -1.6 + b * 1.15, '#8a5a34');
    for (let i = 0; i < 18; i++) diyaModel(m, -10.1 + b * 0.25 + (i % 9) * 0.37, 0.45 + b * 0.02, -1.77 + b * 1.15 + Math.floor(i / 9) * 0.34, 1.05, i);
  }
  for (let i = 0; i < 11; i++) {
    const [x, y, z] = [i > 7 ? 8.6 + (i - 8) * 0.82 : 8.2 + (i % 4) * 0.82, i > 7 ? 0.62 : 0, i > 7 ? -2.2 : -2.6 + Math.floor(i / 4) * 0.8];
    m.turn([[0.16, 0], [0.34, 0.16], [0.4, 0.36], [0.22, 0.58], [0.26, 0.68]], x, y, z, ['#c4643c', '#d9785a', '#b5553a'][i % 3], undefined, 16);
  }
  m.box(0.5, 0.5, 2.2, 6.2, 0.28, 2.4, '#8a5a34').ball(0.55, 6.2, 0.55, 1.8, '#9a5a40', [1, 0.7, 1]).ball(0.45, 6.3, 0.5, 2.9, '#9a5a40', [1, 0.7, 1]);
  model(C, s, m);
  s.post(1.9, 0.2, 0, 2.3, -10.4);
  for (let b = 0; b < 3; b++) s.block(3.4, 0.6, -8.6 + b * 0.25, 0, 0.5, -1.6 + b * 1.15);
  s.block(3.4, 1.8, 9.4, 0, 2, -2.2);
  // the wheel
  const wheel = new THREE.Group();
  const w = new Model().cyl(0.85, 0.85, 0.14, 0, 0.42, 0, '#8d7a6a', undefined, 36).cyl(0.3, 0.42, 0.36, 0, 0.18, 0, '#5b4640');
  for (let i = 0; i < 6; i++) w.box(0.05, 0.02, 0.6, Math.sin(i * 1.047) * 0.5, 0.5, Math.cos(i * 1.047) * 0.5, '#6b5a4c', [0, i * 1.047, 0]);
  wheel.add(w.done());
  put(C, s, wheel, 0, 0, 1.4);
  const lump = new THREE.Mesh(new THREE.LatheGeometry([[0.01, 0], [0.3, 0], [0.34, 0.12], [0.24, 0.3], [0.01, 0.34]].map(([a, b]) => new THREE.Vector2(a, b)), 28), new THREE.MeshPhysicalMaterial({ color: '#a8583c', roughness: 0.42, clearcoat: 0.3 }));
  lump.material.userData.looked = true;
  lump.position.y = 0.5;
  lump.castShadow = true;
  wheel.add(lump);
  s.post(0.8, 0, 0, 0.6, 1.4);
  s.box(metal('#7a5a4c'), 0.16, 3.4, 0.16, -4.4, 0, 9.6);
  s.box(metal('#7a5a4c'), 0.16, 3.4, 0.16, 4.4, 0, 9.6);
  s.stringLights(-4.4, 3.3, 9.6, 4.4, 3.3, 9.6, 0.4, '#ffb46a');
  sign(s.B, text('Potters’ lane', { fg: '#ffb46a' }), 1.0, 0, 3.9, 9.6, s.F);
  const who = cast(C, s, {
    potter: { name: 'Potter', color: '#ffb46a', voice: 0.85, x: 0, z: 0.66, yaw: 0, act: 'cWheel', seed: 0.69, fem: true, hair: '#d9d2cc', hairStyle: 'bun', top: '#a81f45', pants: '#e8dcc6' },
    girl: { name: 'Her granddaughter', color: '#ff9fd0', voice: 1.6, x: -2.6, z: 3.2, yaw: 0.6, act: 'wave', seed: 0.25, fem: true, top: '#ffcf4a', pants: '#e2407a' },
    art: { name: 'Art lead', color: '#7fe0d0', voice: 1.0, x: 2.8, z: 4.2, yaw: -0.3, act: 'write', prop: 'book', seed: 0.59, fem: false, top: '#1f6f6a', pants: '#2b2b33' },
  });
  who.girl.root.scale.setScalar(0.78);
  C.npc({ ...world(s, 7.6, 1.2), yaw: s.yaw + 0.5, act: 'box', role: 'Neighbour', lines: ['Forty years I’ve heard that wheel. I can’t sleep without it.', 'Plastic doesn’t smell of rain. Clay does.'] });
  who.potter.p.clayAt = [0.2, 0.68, 0.66];
  s.box(matt('#a8683c'), 0.42, 0.36, 0.42, 0, 0, 0.64, { solid: false });
  return { s, who, start: world(s, 0, 6.6), color: '#ffb46a', wheel, lump, spin: 2.4, update(t, dt) { wheel.rotation.y += dt * this.spin; } };
}

export const MORE = [['always', alwaysSet], ['doors', doorsSet], ['toss', tossSet], ['frame', frameSet], ['wall', wallSet], ['thursday', thursdaySet], ['diya', diyaSet]];
