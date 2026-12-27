// Life on the roofs: cafés, long lunches, parties, people at work in the breeze, gardens, kites and classes.
// Each is laid out to fit whatever clear floor a roof has left beside its ways across.
import * as THREE from 'three';
import { registerPose } from '../characters.js';
import '../ambient/poses.js';
import { Site } from './site.js';
import { matt, metal, stone, neon } from './build.js';

const TAU = Math.PI * 2;
const CLOTH = ['#ff7eb0', '#ffd34d', '#4fc4c0', '#ff8a4c', '#c98bff', '#fff1dc'];
const NEON = ['#ff4f9e', '#22e0ee', '#ffb02e', '#a56bff', '#4dffb0'];

// ---------- what they do up there ----------
const seat = ({ hips, legL, legR }, open = 0.14) => {
  hips.position.y = 0.5;
  legL.hip.rotation.set(-1.3, 0, -open);
  legR.hip.rotation.set(-1.3, 0, open);
  legL.knee.rotation.x = legR.knee.rotation.x = 1.25;
};
const arm = (a, x, z, e) => {
  a.shoulder.rotation.set(x, 0, z);
  a.elbow.rotation.x = e;
};
// a bite, a chew, a word to whoever's opposite
registerPose('eatsit', (p, q, ph) => {
  seat(q);
  const u = (ph * 0.42) % 1;
  const up = u < 0.18 ? u / 0.18 : u < 0.3 ? 1 : u < 0.48 ? 1 - (u - 0.3) / 0.18 : 0;
  const k = up * up * (3 - 2 * up);
  arm(q.armR, -0.62 - 0.62 * k, -0.12 - 0.26 * k, -1.02 - 1.08 * k);
  arm(q.armL, -0.6, 0.1, -1.0);
  q.chest.rotation.x = 0.1 + 0.05 * k;
  q.head.rotation.x = 0.2 - 0.12 * k + (u > 0.4 ? Math.sin(ph * 9) * 0.025 : 0);
  q.head.rotation.y = u > 0.55 ? Math.sin(ph * 0.7) * 0.4 : 0;
}, [0.5, 1.1]);
// telling a story over the table
registerPose('chatsit', (p, q, ph) => {
  seat(q, 0.18);
  const on = Math.sin(ph * 0.55) > -0.2 ? 1 : 0.15;
  arm(q.armL, -0.55 + Math.sin(ph * 2.3) * 0.2 * on, 0.05, -1.05 + Math.sin(ph * 3) * 0.2 * on);
  arm(q.armR, -0.6 + Math.sin(ph * 2 + 1) * 0.25 * on, 0.1 * on, -1.1 + Math.sin(ph * 2.6) * 0.25 * on);
  q.chest.rotation.x = -0.02 + Math.sin(ph * 0.8) * 0.05;
  q.head.rotation.y = Math.sin(ph * 0.6) * 0.3;
  q.head.rotation.x = Math.sin(ph * 2.2) * 0.05 * on;
});
// a glass up to the others, a sip, back to the beat
registerPose('toast', (p, q, ph) => {
  const k = Math.max(0, Math.sin(ph * 0.8)) ** 4;
  const b = Math.sin(ph * 5.9);
  arm(q.armR, -0.75 - k * 0.85, 0.05, -1.35 + k * 0.6);
  arm(q.armL, -0.1 + b * 0.05, -0.12, -0.35);
  q.hips.position.x = b * 0.025;
  q.hips.rotation.z = b * 0.02;
  q.chest.rotation.z = -b * 0.03;
  q.head.rotation.x = Math.sin(ph * 11.8) * 0.04;
  q.head.rotation.y = Math.sin(ph * 0.5) * 0.35;
}, [0.35, 1.3]);
// one hand on the deck, the other in the air
registerPose('dj', (p, q, ph) => {
  const b = Math.sin(ph * 11.8);
  const up = Math.sin(ph * 0.6) > 0.1 ? 1 : 0;
  arm(q.armL, -0.72, 0.1, -0.85 + Math.sin(ph * 6) * 0.08);
  arm(q.armR, up ? -2.5 + b * 0.18 : -0.72, up ? 0.3 : -0.1, up ? -0.35 : -0.85);
  q.head.rotation.x = 0.12 + b * 0.09;
  q.chest.rotation.x = 0.1 + b * 0.03;
  q.hips.position.y = 0.95 - Math.abs(b) * 0.02;
}, [0.4, 0.5]);
// slow, both arms up, over to one side and back
registerPose('stretch', (p, q, ph) => {
  const s = Math.sin(ph * 0.5);
  const k = (1 - Math.cos(ph * 1)) / 2;
  arm(q.armL, -0.1 - 2.75 * k, -0.18, -0.12);
  arm(q.armR, -0.1 - 2.75 * k, 0.18, -0.12);
  q.chest.rotation.z = s * 0.3 * k;
  q.head.rotation.z = s * 0.15 * k;
  q.head.rotation.x = -0.12 * k;
});
registerPose('waterpot', (p, q, ph) => {
  arm(q.armR, -0.85, -0.05 + Math.sin(ph * 1.4) * 0.2, -0.45);
  arm(q.armL, -0.25, -0.15, -0.5);
  q.chest.rotation.x = 0.2;
  q.chest.rotation.y = Math.sin(ph * 1.4) * 0.12;
  q.head.rotation.x = 0.32;
}, [0.35, 1.4]);
registerPose('chop', (p, q, ph) => {
  arm(q.armR, -0.62 + Math.abs(Math.sin(ph * 5)) * -0.16, -0.12, -1.0);
  arm(q.armL, -0.62, 0.2, -1.05);
  q.chest.rotation.x = 0.14;
  q.head.rotation.x = 0.36;
}, [0.8, 1.2]);

// ---------- what they say ----------
const SAY = {
  Barista: ['Filter coffee? Two minutes.', 'We carried that machine up four floors.', 'Sit anywhere. Not on the wall.', 'Best table is the one you find empty.'],
  Regular: ['I came for one coffee. That was at ten.', 'Try the toast. Trust me.', 'You hear the city better from up here.', 'They know my order. I know their gossip.'],
  Friend: ['So then I said, it is only a logo.', 'No, no, you tell it better.', 'Wait, whose turn is it to pay?', 'Look, you can see the ropeway from here.'],
  'Long lunch': ['Eat, eat. There is more coming.', 'Who made the pickle? I need to know.', 'One more roti. Just one. Last one.', 'Nobody leaves until the kheer.'],
  Host: ['There is always space for one more.', 'Take a plate, you look like you ran here.', 'The whole lane is coming up later.'],
  Dancer: ['This is my song! They are all my song!', 'Come on, nobody is watching. Everybody is dancing.', 'The neighbours are here. That is why it is so loud.'],
  DJ: ['Requests? No.', 'Wait for the drop. Wait for it.', 'This roof has the best bass in the city.'],
  'Party guest': ['I only came up to complain about the noise.', 'Have you tried the green one? Do not try the green one.', 'We do this every night there is a roof.'],
  Designer: ['Two more pixels to the left. Then we ship.', 'Wifi is better up here. So is the light.', 'I moved the button. Now everyone has an opinion.', 'Final final. This one is really final.'],
  Writer: ['I need one good line and the pigeons will not help.', 'Read this back to me. Is it funny?', 'Six words. It took the whole morning.'],
  'Team lead': ['Say it in one line. Then half a line.', 'What if we did it the other way round?', 'Stand-up, on the roof. Nobody sits, so nobody rambles.'],
  Teammate: ['Good point. Write that one down.', 'Can we do that by Thursday?', 'I like it. It scares me a bit.'],
  Gardener: ['Tomatoes love it up here. No goats.', 'Morning and evening, a little water.', 'Smell this. Now you know why I climb the stairs.'],
  'Kite flyer': ['Pull, then let it go. Pull, then let it go.', 'The wind is better up here.', 'You can walk half the city without touching the street.'],
  Teacher: ['Breathe in… and look, the whole city breathes out.', 'Slowly. The roof is not going anywhere.'],
  Student: ['I can feel muscles I have never met.', 'Is it over? It feels over.'],
  Cook: ['Careful, the pan is hot.', 'Butter first, questions later.', 'Pav bhaji, pav bhaji, pav bhaji!'],
};

// ---------- small things ----------
function stool(s, x, z, col) {
  s.B.cyl(matt(col), 0.24, 0.21, 0.08, x, 0.38, z, s.F, 14);
  s.B.cyl(metal('#5b4640'), 0.17, 0.05, 0.38, x, 0, z, s.F, 8);
}
function chair(s, x, z, yaw, col) {
  const q = s.sub(x, 0, z, yaw);
  const iron = metal('#4b3a55');
  s.B.box(matt(col), 0.46, 0.07, 0.46, 0, 0.4, 0, q.F);
  s.B.box(matt(col), 0.46, 0.4, 0.05, 0, 0.55, -0.22, q.F);
  for (const e of [-0.19, 0.19]) for (const f of [-0.19, 0.19]) s.B.box(iron, 0.035, f < 0 ? 0.6 : 0.4, 0.035, e, 0, f, q.F);
}
function plate(s, x, y, z, food) {
  s.B.cyl(matt('#fff8ee'), 0.12, 0.15, 0.025, x, y, z, s.F, 14);
  s.B.cyl(matt(food), 0.09, 0.05, 0.04, x, y + 0.025, z, s.F, 10);
}
const FOOD = ['#e8a33d', '#c9542c', '#8fae3e', '#f3d9a4', '#b5432a'];
function glassOf(s, x, y, z, col) {
  s.B.cyl(matt(col), 0.035, 0.042, 0.12, x, y, z, s.F, 8);
}
function pot(s, x, z, r, k = 1) {
  s.B.cyl(stone('#c8745c'), 0.19 * k, 0.27 * k, 0.4 * k, x, 0, z, s.F, 12);
  s.B.cyl(stone('#e59a80'), 0.3 * k, 0.3 * k, 0.07 * k, x, 0.38 * k, z, s.F, 12);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r();
    const g = new THREE.IcosahedronGeometry((0.18 + r() * 0.1) * k, 0);
    g.translate(x + Math.cos(a) * 0.15 * k, (0.58 + r() * 0.3) * k, z + Math.sin(a) * 0.15 * k);
    s.B.put(matt(i % 3 ? '#5f9f45' : '#7dbb55'), g, s.F);
  }
  const c = CLOTH[Math.floor(r() * 5)];
  for (let i = 0; i < 4; i++) s.B.bead(matt(c), 0.055 * k, x + Math.cos(i * 1.7) * 0.24 * k, (0.72 + (i % 2) * 0.16) * k, z + Math.sin(i * 1.7) * 0.24 * k, s.F);
  s.post(0.28 * k, x, 0, 0.8, z);
}
function umbrella(s, x, z, col, R = 1.35) {
  const B = s.B;
  B.cyl(metal('#5b4640'), 0.035, 0.035, 2.45, x, 0, z, s.F, 8);
  const g = new THREE.CylinderGeometry(0.05, R, 0.46, 8, 1, true).toNonIndexed();
  g.computeVertexNormals();
  g.translate(x, 2.42, z);
  B.put(matt(col), g, s.F);
  const u = g.clone();
  const a = u.attributes.position.array;
  for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]];
  u.translate(0, -0.02, 0);
  u.computeVertexNormals();
  B.put(matt('#fff1dc'), u, s.F);
}
// posts at the corners and lights from one to the next
function canopy(s, w, d, h, col, r) {
  const at = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  for (const [x, z] of at) {
    s.B.cyl(metal('#4b3a55'), 0.15, 0.15, 0.05, x, 0, z, s.F, 10);
    s.B.cyl(metal('#4b3a55'), 0.045, 0.045, h, x, 0, z, s.F, 8);
    s.post(0.08, x, 0, h, z);
  }
  at.forEach(([x, z], i) => s.stringLights(x, h - 0.05, z, ...[at[(i + 1) % 4]].flatMap(([a, b]) => [a, h - 0.05, b]), 0.32, i % 2 ? col : '#ffd27a'));
}

// ---------- the scenes: each fills w by d (w the longer), facing +z ----------
const SCENES = {
  cafe: { min: [2, 1.9], build(s, w, d, r) {
    const B = s.B;
    const counter = w > 3.6 && d > 2.4;
    const col = CLOTH[Math.floor(r() * 5)];
    let x0 = -w / 2;
    if (counter) {
      // a bar down the short side
      const x = -w / 2 + 0.9;
      s.box(stone('#c67865'), 0.62, 0.98, Math.min(d - 0.3, 2.4), x, 0, 0);
      B.box(matt('#fff1dc'), 0.8, 0.07, Math.min(d - 0.1, 2.6), x, 0.98, 0, s.F);
      B.box(neon('#ff5fa8'), 0.04, 0.05, Math.min(d - 0.4, 2.2), x + 0.33, 0.8, 0, s.F);
      B.box(metal('#d8d0d6'), 0.42, 0.42, 0.62, x - 0.02, 1.05, -0.5, s.F);
      B.box(metal('#e2b36a'), 0.44, 0.06, 0.64, x - 0.02, 1.47, -0.5, s.F);
      for (let i = 0; i < 4; i++) B.cyl(matt('#ffffff'), 0.045, 0.06, 0.1, x + 0.12, 1.05, 0.2 + i * 0.17, s.F, 8);
      s.npc(x - 0.62, 0, 0.1, Math.PI / 2, 'coffee', { role: 'Barista', lines: SAY.Barista, prop: 'cup' });
      s.act(x + 0.75, 0, 0, { kind: 'food', verb: 'Order', label: ['filter coffee', 'a cutting chai', 'a cold coffee'][Math.floor(r() * 3)], r: 1.5 });
      x0 = x + 1.15;
    }
    const free = w / 2 - x0;
    const cols = Math.max(1, Math.floor(free / 2.1));
    const rows = Math.max(1, Math.floor(d / 2.3));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = x0 + ((i + 0.5) * free) / cols;
      const z = -d / 2 + ((j + 0.5) * d) / rows;
      B.cyl(metal('#5b4640'), 0.26, 0.26, 0.04, x, 0, z, s.F, 14);
      B.cyl(metal('#5b4640'), 0.05, 0.05, 0.7, x, 0, z, s.F, 8);
      B.cyl(matt('#fff1dc'), 0.46, 0.46, 0.05, x, 0.7, z, s.F, 20);
      s.post(0.42, x, 0, 0.8, z);
      umbrella(s, x, z, CLOTH[(i + j * 2 + Math.floor(s.x)) % 5 < 0 ? 0 : (i + j * 2 + Math.abs(Math.floor(s.x))) % 5]);
      const a = r() * 0.5 - 0.25;
      [0, 1, 2].slice(0, r() < 0.4 ? 3 : 2).forEach((k) => {
        const t = a + (k === 2 ? Math.PI / 2 : k * Math.PI);
        const [cx, cz] = [x + Math.sin(t) * 0.86, z + Math.cos(t) * 0.86];
        if (Math.abs(cx) > w / 2 + 0.2 || Math.abs(cz) > d / 2 + 0.25) return;
        chair(s, cx, cz, t + Math.PI, col);
        plate(s, x + Math.sin(t) * 0.25, 0.75, z + Math.cos(t) * 0.25, FOOD[Math.floor(r() * 5)]);
        glassOf(s, x + Math.sin(t + 0.7) * 0.32, 0.75, z + Math.cos(t + 0.7) * 0.32, '#8a4a2c');
        if (k === 2 || (i + j > 1 && r() < 0.5)) return s.seat(cx, 0, cz, t + Math.PI, 0.46);
        const role = k ? 'Friend' : 'Regular';
        s.npc(cx, 0, cz, t + Math.PI, k ? 'chatsit' : 'eatsit', { chair: true, role, lines: SAY[role] });
      });
    }
  } },
  // one long table and everybody round it
  lunch: { min: [2.6, 1.9], build(s, w, d, r) {
    const B = s.B;
    const L = Math.min(w - 0.7, 4.6);
    s.box(matt('#b97648'), L, 0.07, 0.86, 0, 0.68, 0, { solid: false });
    B.box(matt(CLOTH[Math.floor(r() * 5)]), L + 0.03, 0.02, 0.34, 0, 0.75, 0, s.F);
    s.block(L, 0.8, 0, 0, 0.78, 0), s.slabTop(L, 0.8, 0, 0.78, 0);
    for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) for (const z of [-0.33, 0.33]) B.box(matt('#8d5433'), 0.09, 0.68, 0.09, x, 0, z, s.F);
    const n = Math.max(2, Math.floor(L / 0.95));
    for (const e of [-1, 1]) {
      B.box(matt('#9a5b3a'), L - 0.1, 0.07, 0.34, 0, 0.39, e * 0.84, s.F);
      for (const x of [-L / 2 + 0.3, L / 2 - 0.3]) B.box(matt('#8d5433'), 0.09, 0.39, 0.28, x, 0, e * 0.84, s.F);
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + ((i + 0.5) * L) / n;
        B.cyl(metal('#e2c9a0'), 0.16, 0.18, 0.02, x, 0.77, e * 0.28, s.F, 16);
        for (let k = 0; k < 3; k++) B.cyl(matt(FOOD[(i + k) % 5]), 0.04, 0.05, 0.035, x - 0.08 + k * 0.08, 0.79, e * 0.28 - e * 0.05, s.F, 8);
        if ((i + (e > 0 ? 1 : 0)) % 3 === 2) {
          s.seat(x, 0, e * 0.84, e > 0 ? Math.PI : 0, 0.46);
          continue;
        }
        s.npc(x, 0, e * 0.86, e > 0 ? Math.PI : 0, (i * 2 + (e > 0 ? 1 : 0)) % 3 === 1 ? 'chatsit' : 'eatsit', { chair: true, role: i || e < 0 ? 'Long lunch' : 'Host', lines: i || e < 0 ? SAY['Long lunch'] : SAY.Host });
      }
    }
    for (let i = 0; i < 3; i++) B.cyl(metal('#d8a54a'), 0.11, 0.14, 0.11, (i - 1) * L * 0.3, 0.77, 0, s.F, 14), B.cyl(matt(FOOD[i]), 0.12, 0.12, 0.02, (i - 1) * L * 0.3, 0.87, 0, s.F, 14);
    s.act(0, 0, d / 2, { kind: 'food', verb: 'Try', label: ['some hot jalebi', 'a bite of kachori', 'a little of everything'][Math.floor(r() * 3)], r: 1.6 });
    canopy(s, w - 0.1, d - 0.1, 2.75, NEON[Math.floor(r() * 5)], r);
  } },
  // a lit floor, a deck, two stacks and whoever turned up
  party: { min: [3.6, 3], build(s, w, d, r) {
    const B = s.B;
    const cs = [NEON[Math.floor(r() * 5)], NEON[Math.floor(r() * 5)], '#ff4f9e'];
    const zf = -d / 2 + 1.75; // where the floor begins
    const T = 0.72;
    const nx = Math.max(3, Math.floor((w - 0.5) / T));
    const nz = Math.max(2, Math.floor((d / 2 - zf - 0.1) / T));
    B.box(metal('#3a2c48'), nx * T + 0.14, 0.05, nz * T + 0.14, 0, 0, zf + (nz * T) / 2, s.F);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const on = (i * 3 + j * 5 + Math.floor(r() * 3)) % 3;
      B.box(on === 0 ? neon(cs[(i + j) % 3]) : matt(on === 1 ? '#5a4272' : '#6d4f86'), T - 0.06, 0.02, T - 0.06, -(nx * T) / 2 + (i + 0.5) * T, 0.05, zf + (j + 0.5) * T, s.F);
    }
    // the deck
    s.box(matt('#2b1d3c'), 1.9, 0.95, 0.62, 0, 0, -d / 2 + 0.98);
    B.box(neon(cs[0]), 1.7, 0.05, 0.02, 0, 0.72, -d / 2 + 1.3, s.F);
    B.box(neon(cs[1]), 1.7, 0.05, 0.02, 0, 0.28, -d / 2 + 1.3, s.F);
    for (const x of [-0.55, 0.55]) B.cyl(metal('#c9bfc4'), 0.24, 0.24, 0.05, x, 0.95, -d / 2 + 0.98, s.F, 20), B.cyl(matt('#1a1226'), 0.21, 0.21, 0.02, x, 1, -d / 2 + 0.98, s.F, 20), B.cyl(neon(cs[1]), 0.05, 0.05, 0.02, x, 1.02, -d / 2 + 0.98, s.F, 10);
    B.box(metal('#4b3a55'), 0.36, 0.06, 0.4, 0, 0.95, -d / 2 + 0.98, s.F);
    s.npc(0, 0, -d / 2 + 0.38, 0, 'dj', { role: 'DJ', lines: SAY.DJ });
    for (const e of [-1, 1]) {
      const x = e * (w / 2 - 0.42);
      s.box(matt('#241832'), 0.66, 1.7, 0.6, x, 0, -d / 2 + 0.6);
      for (const [y, q] of [[0.45, 0.24], [1.02, 0.18], [1.42, 0.1]]) {
        for (const [R, m, o] of [[q, metal('#6a5b78'), 0.02], [q * 0.8, matt('#120c1c'), 0.03], [q * 0.3, metal('#c9bfc4'), 0.045]]) {
          const g = new THREE.CylinderGeometry(R, R, 0.03, 18);
          g.rotateX(Math.PI / 2);
          g.translate(x, y, -d / 2 + 0.89 + o);
          B.put(m, g, s.F);
        }
      }
    }
    const many = Math.min(7, Math.max(3, Math.round((nx * nz) / 3.2)));
    for (let i = 0; i < many; i++) {
      const u = ((i % 3) - 1) * (w * 0.29) + (r() - 0.5) * 0.35;
      const v = zf + 0.5 + (Math.floor(i / 3) + (i % 2) * 0.35) * 0.95;
      if (v > d / 2 - 0.1) continue;
      s.npc(u, 0.07, v, i % 2 ? Math.PI + (r() - 0.5) * 1.2 : (r() - 0.5) * 2.4, ['dance', 'dance2', 'toast', 'dance2', 'dance', 'cheer', 'toast'][i], i === 2 || i === 6 ? { role: 'Party guest', lines: SAY['Party guest'], prop: 'cup' } : { role: 'Dancer', lines: SAY.Dancer });
    }
    canopy(s, w - 0.05, d - 0.05, 3, cs[0], r);
    // a mirror ball over the middle
    B.bar(metal('#4b3a55'), [-w / 2, 2.95, 0.3], [w / 2, 2.95, 0.3], 0.03, s.F, 5);
    B.ball(metal('#f3eef6'), 0.27, 0, 2.6, 0.3, s.F);
    s.act(0, 0, zf + (nz * T) / 2, { kind: 'call', verb: 'Dance', label: 'with everyone', r: 1.7, fn: () => s.C.dance?.() });
    (s.C.parties ||= []).push({ x: s.x, y: s.y, z: s.z });
  } },
  // desks in the shade, a board, a stand-up
  work: { min: [3, 2.1], build(s, w, d, r) {
    const B = s.B;
    const board = d > 3.1;
    const zr = board ? d / 2 - 0.95 : 0.1;
    const n = Math.max(1, Math.floor(w / 1.75));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      s.block(1.35, 0.66, x, 0, 0.76, zr), s.slabTop(1.35, 0.66, x, 0.76, zr);
      B.box(matt('#d9a06b'), 1.35, 0.05, 0.66, x, 0.7, zr, s.F);
      for (const e of [-0.58, 0.58]) for (const f of [-0.25, 0.25]) B.box(metal('#4b3a55'), 0.05, 0.7, 0.05, x + e, 0, zr + f, s.F);
      // a laptop, lit
      const q = s.sub(x, 0.75, zr);
      B.box(metal('#c9ccd6'), 0.42, 0.02, 0.28, 0, 0, 0.02, q.F);
      const g = new THREE.BoxGeometry(0.42, 0.28, 0.015);
      g.translate(0, 0.14, 0);
      g.rotateX(0.28);
      g.translate(0, 0.01, 0.16);
      B.put(metal('#c9ccd6'), g, q.F);
      const f = new THREE.PlaneGeometry(0.38, 0.24);
      f.rotateY(Math.PI);
      f.translate(0, 0.14, -0.012);
      f.rotateX(0.28);
      f.translate(0, 0.01, 0.16);
      B.put(neon(['#bfe9ff', '#ffd9ec', '#d8ffe9'][i % 3]), f, q.F);
      glassOf(s, x + 0.45, 0.75, zr + 0.05, '#fff1dc');
      B.box(matt(CLOTH[i % 5]), 0.2, 0.03, 0.26, x - 0.46, 0.75, zr + 0.02, s.F);
      chair(s, x, zr - 0.62, 0, CLOTH[(i + 1) % 5]);
      const role = i % 2 ? 'Writer' : 'Designer';
      s.npc(x, 0, zr - 0.62, 0, i === 2 ? 'chatsit' : 'typesit', { chair: true, role, lines: SAY[role] });
      umbrella(s, x + 0.62, zr + 0.42, i % 2 ? '#4fc4c0' : '#ff7eb0', 1.05);
    }
    if (!board) return;
    const zb = -d / 2 + 0.3;
    s.block(1.7, 0.12, 0.3, 0, 1.9, zb);
    B.box(metal('#4b3a55'), 1.78, 1.16, 0.05, 0.3, 0.78, zb, s.F);
    B.box(matt('#fffaf2'), 1.68, 1.06, 0.02, 0.3, 0.83, zb + 0.03, s.F);
    for (const e of [-0.75, 0.75]) B.box(metal('#4b3a55'), 0.05, 1.95, 0.05, 0.3 + e, 0, zb - 0.04, s.F), B.box(metal('#4b3a55'), 0.05, 0.05, 0.6, 0.3 + e, 0, zb, s.F);
    for (let i = 0; i < 7; i++) B.box(matt(CLOTH[i % 5]), 0.24, 0.2, 0.012, -0.32 + (i % 4) * 0.36, 1.5 - Math.floor(i / 4) * 0.34 + (i % 2) * 0.04, zb + 0.042, s.F);
    B.box(matt('#d9483b'), 1.2, 0.02, 0.012, 0.3, 1.02, zb + 0.042, s.F);
    s.npc(-0.95, 0, zb + 0.32, 0.6, 'present', { role: 'Team lead', lines: SAY['Team lead'] });
    if (d > 4) for (const [x, act] of [[0.15, 'listen'], [1, 'discuss']]) s.npc(x, 0, zb + 1.2, Math.PI, act, { role: 'Teammate', lines: SAY.Teammate });
  } },
  // pots in rows, a trellis, someone with a can
  garden: { min: [1.9, 1.4], build(s, w, d, r) {
    const B = s.B;
    const n = Math.floor(w / 0.8);
    for (let i = 0; i < n; i++) pot(s, -w / 2 + ((i + 0.5) * w) / n, -d / 2 + 0.3, r, 0.9 + r() * 0.35);
    if (d > 2.2) {
      // a raised bed
      const L = Math.min(w - 0.6, 3.4);
      s.box(stone('#c8745c'), L, 0.42, 0.7, 0, 0, d / 2 - 0.55);
      B.box(matt('#5b3a2a'), L - 0.14, 0.03, 0.56, 0, 0.41, d / 2 - 0.55, s.F);
      for (let i = 0; i < Math.floor(L / 0.3); i++) {
        const x = -L / 2 + 0.2 + i * 0.3;
        const g = new THREE.ConeGeometry(0.11, 0.36 + (i % 3) * 0.08, 6);
        g.translate(x, 0.62, d / 2 - 0.55 + (i % 2 ? 0.12 : -0.12));
        B.put(matt(i % 2 ? '#6fae4c' : '#4f9a3c'), g, s.F);
        if (i % 2) B.bead(matt('#e2452f'), 0.055, x + 0.08, 0.6, d / 2 - 0.4, s.F);
      }
    }
    s.npc(0.2, 0, d > 2.2 ? 0 : d / 2 - 0.3, Math.PI, 'waterpot', { role: 'Gardener', lines: SAY.Gardener, prop: 'can' });
  } },
  // three spools and a sky full of kites
  kites: { min: [1.7, 1.4], build(s, w, d, r) {
    const n = Math.min(3, Math.floor(w / 1.4));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      s.npc(x, 0, i % 2 ? 0.3 : -0.2, r() * 0.6 - 0.3, i === 1 ? 'cheer' : 'kitetug', { role: 'Kite flyer', lines: SAY['Kite flyer'] });
      if (i === 1) continue;
      // its kite, out over the street
      const [kx, ky, kz] = [x + (r() - 0.5) * 5, 9 + r() * 6, d / 2 + 8 + r() * 7];
      const g = new THREE.PlaneGeometry(1.25, 1.25);
      g.rotateZ(Math.PI / 4);
      const back = g.clone().rotateY(Math.PI);
      const c = CLOTH[Math.floor(r() * 5)];
      for (const q of [g, back]) {
        q.rotateX(0.5);
        q.translate(kx, ky, kz);
        s.B.put(matt(c), q, s.F);
      }
      s.B.bar(matt('#fff1dc'), [x, 1.25, 0.2], [kx, ky, kz], 0.012, s.F, 3);
      for (let k = 1; k < 5; k++) s.B.box(matt(CLOTH[(k + 1) % 5]), 0.16, 0.1, 0.02, kx + Math.sin(k) * 0.12, ky - 0.9 - k * 0.26, kz + 0.2 + k * 0.05, s.F);
    }
    s.B.cyl(matt('#ff8a4c'), 0.12, 0.12, 0.24, w / 2 - 0.3, 0, -d / 2 + 0.3, s.F, 12);
  } },
  // mats out, everyone reaching up
  yoga: { min: [2.8, 2.2], build(s, w, d, r) {
    const n = Math.max(2, Math.min(4, Math.floor(w / 1.1)));
    const rows = d > 3.6 ? 2 : 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      const z = -d / 2 + 1.75 + j * 1.5;
      s.B.box(matt(CLOTH[(i + j * 2) % 5]), 0.68, 0.025, 1.3, x, 0, z, s.F);
      if ((i + j) % 4 !== 3) s.npc(x, 0.02, z, Math.PI, 'stretch', { role: 'Student', lines: SAY.Student });
    }
    s.B.box(matt('#fff1dc'), 0.75, 0.025, 1.1, 0, 0, -d / 2 + 0.55, s.F);
    s.npc(0, 0.02, -d / 2 + 0.5, 0, 'stretch', { role: 'Teacher', lines: SAY.Teacher });
  } },
  // a pan the size of a cartwheel
  cook: { min: [2, 1.8], build(s, w, d, r) {
    const B = s.B;
    s.box(stone('#c67865'), 1.5, 0.78, 0.8, 0, 0, -d / 2 + 0.95, { top: false });
    B.box(stone('#ffdccb'), 1.64, 0.07, 0.94, 0, 0.78, -d / 2 + 0.95, s.F);
    B.cyl(metal('#5b4a52'), 0.42, 0.46, 0.09, 0, 0.85, -d / 2 + 0.95, s.F, 22);
    B.cyl(matt('#d9592c'), 0.4, 0.4, 0.02, 0, 0.93, -d / 2 + 0.95, s.F, 22);
    B.cyl(neon('#ff8a2e'), 0.36, 0.36, 0.03, 0, 0.83, -d / 2 + 0.95, s.F, 18);
    for (let i = 0; i < 4; i++) B.box(matt('#e9b06a'), 0.13, 0.08, 0.13, -0.62 + (i % 2) * 0.15, 0.85 + Math.floor(i / 2) * 0.08, -d / 2 + 0.95, s.F);
    s.npc(0, 0, -d / 2 + 0.28, 0, 'chop', { role: 'Cook', lines: SAY.Cook });
    s.act(0, 0, -d / 2 + 1.8, { kind: 'food', verb: 'Try', label: ['pav bhaji', 'a mirchi vada', 'a pyaaz kachori'][Math.floor(r() * 3)], r: 1.5 });
    if (d > 2.6) for (const e of w > 2.8 ? [-1, 1] : [1]) {
      const x = e * w * 0.27;
      stool(s, x, d / 2 - 0.5, CLOTH[Math.floor(r() * 5)]);
      s.npc(x, 0, d / 2 - 0.5, Math.PI - e * 0.25, 'eatsit', { chair: true, role: 'Regular', lines: SAY.Regular });
    }
  } },
};

// what each part of town does with its roofs
const LIKES = {
  razorpay: ['work', 'cafe', 'party', 'lunch'], ai: ['work', 'party', 'cafe', 'yoga'], grofers: ['cook', 'lunch', 'garden', 'cafe'],
  social: ['party', 'cafe', 'kites', 'lunch'], art: ['garden', 'work', 'party', 'cafe'], mentorship: ['cafe', 'work', 'yoga', 'garden'],
  films: ['party', 'work', 'cafe', 'cook'], awards: ['party', 'lunch', 'cafe', 'kites'], plaza: ['cafe', 'party', 'lunch', 'work'],
};
const REST = ['cook', 'garden', 'kites', 'yoga', 'lunch', 'cafe'];

// the largest rectangle of true cells: [i, j, across, deep]
function largest(m, nx, nz) {
  const h = new Int16Array(nx);
  let best = [0, 0, 0, 0];
  let most = 0;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) h[i] = m[j * nx + i] ? h[i] + 1 : 0;
    for (let i = 0; i < nx; i++) {
      let low = h[i];
      for (let k = i; k >= 0 && low; k--) {
        low = Math.min(low, h[k]);
        const a = (i - k + 1) * low;
        // (nearer to square is more use than long and thin)
        const v = a * Math.min(1, Math.min(i - k + 1, low) / 4);
        if (v > most) (most = v), (best = [k, j - low + 1, i - k + 1, low]);
      }
    }
  }
  return best;
}

const done = {};
// puts up to `many` scenes on a roof, wherever `ok(k)` says its squares are clear; returns their names
export function roofLife(C, n, ok, level, r, many = 2) {
  const out = [];
  const m = new Uint8Array(n.free.length);
  for (let k = 0; k < m.length; k++) m[k] = ok(k) ? 1 : 0;
  const [cw, cd] = [n.w / n.nx, n.d / n.nz];
  for (let q = 0; q < many; q++) {
    const [i, j, a, b] = largest(m, n.nx, n.nz);
    let w = a * cw;
    let d = b * cd;
    if (Math.max(w, d) < 1.7 || Math.min(w, d) < 1.4) break;
    const lx = -n.w / 2 + (i + a / 2) * cw;
    const lz = -n.d / 2 + (j + b / 2) * cd;
    const turned = d > w;
    if (turned) [w, d] = [d, w];
    w = Math.min(w, 5.6);
    d = Math.min(d, 4.4);
    // (each quarter takes turns at what it likes)
    const likes = LIKES[n.key] || LIKES.plaza;
    const t = (done[n.key] = (done[n.key] ?? -1) + 1);
    const list = [...likes.map((_, k) => likes[(k + t) % likes.length]), ...REST];
    const kind = list.find((k) => !out.includes(k) && w >= SCENES[k].min[0] && d >= SCENES[k].min[1]);
    for (let y = j; y < j + b; y++) for (let x = i; x < i + a; x++) m[y * n.nx + x] = 0;
    if (!kind) continue;
    const [x, z] = n.at(lx, lz);
    // (their backs to the nearer edge)
    const flip = turned ? lx > 0 : lz > 0;
    const s = new Site(C, x, z, n.yaw + (turned ? Math.PI / 2 : 0) + (flip ? Math.PI : 0), level(x, z));
    const from = C.npcs.length;
    SCENES[kind].build(s, w, d, r);
    for (const p of C.npcs.slice(from)) p.roof = true;
    out.push(kind);
    (C.roofScenes ||= []).push({ kind, x, z, y: s.y, w, d, yaw: s.yaw, n });
  }
  return out;
}
