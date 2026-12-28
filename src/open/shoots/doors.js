// Doors at Seven: a night for kites on a lawn by the sea. Decide what it is, swing it into place with a crane
// that has opinions about wind, keep it standing when the doors open and everything goes wrong at once, then
// call the show: lights, sound, kites, go.
import * as THREE from 'three';
import { floorAt } from '../phys.js';
import { Model } from './model.js';
import { actor, spot } from './sets.js';
import { mix } from './kit.js';
import { Crowd, pin, caller, clamp, turnTo, cue, ARROWS, dress, poster } from './tools.js';

const IDEAS = [
  { id: 'moon', name: 'A paper moon', text: 'So low you could touch it.', color: '#ffe6a8', say: 'A moon. People will cry. I’ll cry. I’m crying now. What does a moon weigh?' },
  { id: 'river', name: 'A river of lamps', text: 'Walk through it to get in.', color: '#ffb46a', say: 'A river you walk through. Nobody’s feet get wet. Fire officer’s going to love us.' },
  { id: 'kites', name: 'A sky full of kites', text: 'Hung so thick there’s no sky left.', color: '#ff9fd0', say: 'You want to hang the sky. All right. I’ve hung worse.' },
];
const FIRST = [
  { id: 'dark', name: 'Total darkness. Then all of it', text: 'Ten seconds of nothing.', color: '#a56bff' },
  { id: 'chai', name: 'Hot chai in cold hands', text: 'They’re yours by the second sip.', color: '#e8a06a' },
  { id: 'kite', name: 'A kite of their own', text: 'Everybody’s in the show.', color: '#35c7d6' },
];
const K = ['#ff4f9e', '#ffcf4a', '#35c7d6', '#ff7a3c', '#a56bff', '#4dd06a'];
export function kite(m, x, y, z, k, size = 1, r = [0, 0, 0]) {
  const h = [[0, -0.75], [0.52, 0.05], [0, 0.6], [-0.52, 0.05]];
  return m.cut(h, 0.03, x, y, z, k, r, size);
}
// what hangs from the hook, four of them
function piece(id, i) {
  const m = new Model();
  if (i === 3) {
    m.box(1.3, 0.3, 1.3, 0, 0.15, 0, '#2b2b45').box(1.1, 2.3, 0.9, 0, 1.45, 0, '#33334f', undefined, 0.06);
    for (const y of [0.8, 1.5, 2.15]) m.cyl(0.32, 0.32, 0.06, 0, y, 0.45, '#15151f', [Math.PI / 2, 0, 0]).cyl(0.13, 0.13, 0.08, 0, y, 0.47, '#8d8fa3', [Math.PI / 2, 0, 0]);
    return m.done();
  }
  if (id === 'moon') {
    if (i === 0) {
      m.use('glow').ball(2.1, 0, 2.6, 0, '#ffe2a0', 1, undefined, 34).use('matt').box(2.6, 0.5, 1.6, 0, 0.25, 0, '#3a2350');
      for (const [x, y, r] of [[-0.7, 3.3, 0.45], [0.8, 2.3, 0.6], [-0.2, 1.6, 0.35], [0.9, 3.5, 0.25]]) m.use('glow').ball(r, x, y, Math.sqrt(Math.max(0, 4.1 - x * x - (y - 2.6) ** 2)) - r * 0.65, '#e0b878', 1, undefined, 14);
    } else {
      m.box(1.2, 0.3, 1.2, 0, 0.15, 0, '#3a2350').use('metal').cyl(0.06, 0.06, 3, 0, 1.8, 0, '#ffcf4a');
      m.use('glow');
      for (let k = 0; k < 6; k++) m.cut(Array.from({ length: 10 }, (_, q) => [Math.sin(q * 0.628) * (q % 2 ? 0.2 : 0.46), Math.cos(q * 0.628) * (q % 2 ? 0.2 : 0.46)]), 0.08, Math.sin(k * 2.1) * 0.6, 1.1 + k * 0.42, Math.cos(k * 2.1) * 0.5, '#ffe6a8', [0, k, 0], 0.8);
    }
  } else if (id === 'river') {
    const n = i ? 3 : 5;
    m.box(n * 0.8, 0.2, 2, 0, 0.1, 0, '#1f4a6a');
    for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) {
      const [x, z, h] = [(k - (n - 1) / 2) * 0.76, (q - 1) * 0.62, 0.5 + ((k * 3 + q) % 4) * (i ? 0.3 : 0.62)];
      m.use('metal').cyl(0.03, 0.03, h, x, 0.2 + h / 2, z, '#c98f55').use('glow').ball(0.24, x, h + 0.4, z, ['#ffb46a', '#ff8a4c', '#ffcf8a'][(k + q) % 3], [1, 1.25, 1], undefined, 12);
    }
  } else {
    m.box(1.6, 0.3, 1.2, 0, 0.15, 0, '#3a2350').use('metal').cyl(0.07, 0.07, i ? 2.6 : 3.8, 0, i ? 1.6 : 2.2, 0, '#ffcf4a').use('gloss');
    const n = i ? 7 : 15;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4;
      const r = i ? 0.75 : 0.5 + (k / n) * 1.3;
      kite(m, Math.sin(a) * r, 1.4 + (k / n) * (i ? 1.6 : 2.9), Math.cos(a) * r * 0.6, K[(k + i) % 6], 0.95, [0.1, Math.sin(a) * 0.5, Math.sin(k) * 0.5]);
    }
  }
  return m.done();
}

function makeGoat() {
  const root = new THREE.Group();
  const b = new Model().ball(0.3, 0, 0.62, 0, '#fff0df', [0.8, 0.85, 1.45], undefined, 16).ball(0.17, 0, 0.66, -0.36, '#fff0df', 1, undefined, 12);
  for (const x of [-0.13, 0.13]) for (const z of [-0.26, 0.26]) b.cyl(0.05, 0.038, 0.46, x, 0.24, z, '#ead2bd').cyl(0.05, 0.05, 0.06, x, 0.03, z, '#3a2430');
  b.tube([[0, 0.78, -0.44], [0, 0.92, -0.52], [0.02, 0.98, -0.48]], 0.04, '#fff0df', 0.02, 6);
  b.ball(0.2, 0.1, 0.7, 0.05, '#c98f55', [0.75, 0.7, 1.1], undefined, 12);
  root.add(b.done());
  const h = new Model().cyl(0.1, 0.13, 0.36, 0, 0.1, 0.05, '#fff0df', [0.5, 0, 0], 12).ball(0.13, 0, 0.3, 0.16, '#fff0df', [0.8, 0.9, 1.35], undefined, 14).ball(0.075, 0, 0.26, 0.32, '#e8b8a8', [0.9, 0.8, 1], undefined, 10);
  for (const e of [-1, 1]) {
    h.tube([[e * 0.05, 0.4, 0.1], [e * 0.08, 0.56, 0.02], [e * 0.1, 0.62, -0.1]], 0.03, '#b89a78', 0.012, 8).ball(0.09, e * 0.17, 0.33, 0.06, '#c98f55', [1.3, 0.3, 0.6], undefined, 10);
    h.use('gloss').ball(0.026, e * 0.095, 0.35, 0.23, '#1d102a').use('matt');
  }
  h.cyl(0.03, 0.01, 0.16, 0, 0.12, 0.27, '#ead2bd', undefined, 8);
  // whatever it's eating
  h.box(0.12, 0.075, 0.012, 0.07, 0.232, 0.365, '#ff4f9e', [0.1, 0.5, 0.25], 0);
  const head = h.done();
  head.position.set(0, 0.68, 0.34);
  root.add(head);
  return { root, update: (t) => head.rotation.set(Math.sin(t * 9) * 0.05 + 0.1 + Math.max(0, Math.sin(t * 0.7)) * 0.5, Math.sin(t * 0.9) * 0.3, 0) };
}

export const doors = {
  id: 'doors', name: 'Doors at Seven', kind: 'Event', thing: 'live event', skills: ['nerve', 'charm'], color: '#ffcf4a', set: 'doors',
  line: 'Stage Udaan, a night for kites: swing the set in with a crane, survive everything that goes wrong when the doors open, then call the show.',
  async play(m) {
    const { env, C, state } = m;
    const S = env.sets.doors;
    const { s, who } = S;
    const { producer, rigger, host, chai } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    const W = (x, y, z) => { const [a, b, c] = at(x, y, z); return { x: a, y: b, z: c }; };
    m.after(() => (Object.values(who).forEach((a) => a.home()), (S.busy = false)));
    dress(m, poster({ bg: '#241457', ink: '#fff1dc', hot: '#ffcf4a', name: 'Udaan', line: 'A night for kites. Gates at seven.', art(c, r) {
      c.rotate(0.35);
      for (const [a, x, y, q] of [['#ff4f9e', 1, 0, 0], ['#ffcf4a', 0, -1.15, 1], ['#35c7d6', -1, 0, 0], ['#ff8a4c', 0, 1.15, 1]]) {
        const n = [[1, 0], [0, 1.15], [-1, 0], [0, -1.15]];
        const i = n.findIndex(([u, v]) => u === x && v === y);
        const z = n[(i + 1) % 4];
        c.fillStyle = a;
        c.beginPath(), c.moveTo(0, 0), c.lineTo(x * r, y * r), c.lineTo(z[0] * r, z[1] * r), c.fill();
        void q;
      }
      c.strokeStyle = '#fff1dc';
      c.lineWidth = r * 0.05;
      c.beginPath(), c.moveTo(0, r * 1.15), c.bezierCurveTo(r * 0.5, r * 1.5, -r * 0.5, r * 1.6, 0, r * 2), c.stroke();
    } }));
    const goat = makeGoat();
    m.add(goat.root);
    goat.root.position.set(...at(5.4, 0, 3.4));
    goat.root.rotation.y = s.yaw - 0.5;
    m.each(() => goat.update(m.t));

    // ---------- a field ----------
    await m.fade(() => {
      env.stand(s, 0.6, 7.6, [2, 6.6]);
      producer.face(...[at(0.6, 0, 7.6)].map((p) => [p[0], p[2]])[0]);
      m.sky(0, 1, 0.4);
      m.music('walk:plaza:0', 0.4);
      m.cut({ pos: at(11, 9, 20), look: at(-2, 3, -5), fov: 48 });
    });
    m.pan({ pos: at(13, 9, 21), look: at(-1, 3, -5), fov: 50 }, { pos: at(5, 2.6, 12), look: at(0.4, 1.8, 0), fov: 44 }, 6.5);
    await m.wait(0.8);
    await m.say(producer, 'This is a field. At seven o’clock it’s Udaan, a night for kites, and four hundred people walk through that gate.');
    m.cut({ pos: at(-0.4, 1.75, 5.0), look: at(1.9, 1.55, 6.6), fov: 36 });
    await m.say(producer, 'Right now it’s one crane, one goat, and you. So. What do they see?');
    m.pan({ pos: at(4.2, 0.9, 6.4), look: at(5.4, 0.65, 3.4), fov: 32 }, { pos: at(4.4, 0.85, 5.9), look: at(5.4, 0.68, 3.4), fov: 28 }, 2);
    m.sfx('bleat');
    await m.wait(1.7);
    m.pan({ pos: at(-4, 2.2, 10.6), look: at(1.4, 0.7, 5), fov: 48 }, { pos: at(6, 2.2, 10.6), look: at(1.2, 0.7, 5), fov: 48 }, 40);
    const idea = IDEAS[await m.pick({ who: producer, q: 'One idea. What do they tell people about tomorrow?', options: IDEAS })];
    m.cut({ pos: at(-6.6, 1.7, -1.6), look: at(-8.5, 1.55, -3.6), fov: 38 });
    await m.say(rigger, idea.say);
    m.cut({ pos: at(0.0, 1.75, 5.0), look: at(1.9, 1.55, 6.6), fov: 36 });
    const first = FIRST[await m.pick({ who: producer, q: 'And the very first thing that happens to them, at the gate?', options: FIRST })];
    await m.say(producer, { dark: 'Four hundred people in the dark. Nobody fall over. Please. Nobody fall over.', chai: 'Chai. You’re a good person. Someone order two hundred more cups.', kite: 'Four hundred kites. Who’s tying four hundred knots? …You’re looking at me.' }[first.id]);

    // ---------- the crane ----------
    S.busy = true;
    const HOOK = 11.4;
    const base = [-12.4, -7.4];
    let th = 0.25;
    let r = 11;
    const wants = [[0, 1, -8.6], [-4.6, 1, -8.0], [-2.4, 0, 1.4], [3.2, 0, -1.6]];
    const placed = [];
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: '#2b2b33' }));
    line.material.userData.looked = true;
    line.frustumCulled = false;
    m.add(line);
    const ghostMat = new THREE.MeshBasicMaterial({ color: '#58f0a0', transparent: true, opacity: 0.32, depthWrite: false });
    ghostMat.userData.looked = true;
    const light = pin(m, '#58f0a0');
    const top = new THREE.Vector3();
    const load = new THREE.Vector3();
    const down = new THREE.Vector3(0, -1, 0);
    const dir = new THREE.Vector3();
    m.each(() => {
      S.arm.rotation.y = th;
      S.trolley.position.x = r;
    });
    const hookAt = () => {
      const [x, y, z] = at(base[0] + Math.cos(th) * r, 13.8, base[1] - Math.sin(th) * r);
      return top.set(x, y, z);
    };
    await m.fade(() => {
      env.stand(s, 3.4, 6.4, [-12, -7]);
      m.hold(true);
      m.music('walk:creative:1', 0.55);
      m.cut({ pos: at(9, 6.5, 14), look: at(-4, 5, -6), fov: 54 });
    });
    env.pose('cJoy');
    // you drive it from up on a scaffold, where you can see over everything (and be seen doing it)
    const PX = 9.15;
    const PZ = 5.1;
    const PY = 7.15;
    const perch = new Model().use('metal');
    for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) perch.cyl(0.05, 0.05, PY + (z < 0 ? 0.95 : 0), x, (PY + (z < 0 ? 0.95 : 0)) / 2, z, '#ffcf4a');
    for (let y = 1.2; y < PY - 0.4; y += 1.45) for (const q of [-0.95, 0.95]) perch.box(1.9, 0.05, 0.05, 0, y, q, '#d9a52c').box(0.05, 0.05, 1.9, q, y + 0.12, 0, '#d9a52c');
    perch.box(1.9, 0.05, 0.05, 0, PY + 0.92, -0.95, '#ffcf4a').use('matt').box(2.2, 0.12, 2.2, 0, PY - 0.07, 0, '#8a5a3a');
    const tower = m.add(perch.done());
    tower.position.set(...at(PX, 0, PZ));
    tower.rotation.y = s.yaw;
    let perched = true;
    m.each(() => {
      if (!perched) return;
      state.pos.set(...at(PX, PY, PZ));
      state.vx = state.vy = state.vz = 0;
    });
    // (the box it's all driven from, on a strap)
    const box = m.add(new Model().box(0.42, 0.15, 0.24, 0, 0, 0, '#ffcf4a', undefined, 0.02).box(0.1, 0.03, 0.1, 0, 0.09, 0.03, '#e8283c').use('metal').cyl(0.014, 0.014, 0.12, -0.13, 0.13, 0, '#2b2b33').cyl(0.014, 0.014, 0.12, 0.13, 0.13, 0, '#2b2b33').done());
    m.each(() => {
      box.visible = env.acting.hands === 'cJoy';
      if (!box.visible) return;
      env.acting.between(box.position);
      box.position.y -= 0.13;
      box.rotation.y = state.heading;
    });
    m.line(rigger, 'Left and right swings the arm. Up and down runs the hook out and in. And let it settle before you drop it!');
    m.keys([['lr', 'Swing the arm'], ['ud', 'Run the hook out and in'], ['e', 'Lower it']]);
    let craneScore = 0;
    let craneT = 96 * m.more('nerve', 0.06);
    let breeze = 0;
    for (const [i, q] of wants.entries()) {
      const obj = m.add(piece(idea.id, i));
      const ghost = obj.clone();
      ghost.traverse((o) => o.isMesh && ((o.material = ghostMat), (o.castShadow = false)));
      m.add(ghost);
      const T = W(q[0], q[1], q[2]);
      ghost.position.set(T.x, T.y, T.z);
      ghost.rotation.y = obj.rotation.y = s.yaw;
      light.at(T, i ? 4.4 : 6);
      let ox = 0;
      let oz = 0;
      let vx = 0;
      let vz = 0;
      let h = HOOK - 5.5; // (rope)
      let vth = 0;
      let vr = 0;
      let drop = false;
      let t = 0;
      const was = hookAt().clone();
      const wv = new THREE.Vector3();
      const cam = new THREE.Vector3().copy(top);
      m.rig(() => {


        cam.lerp(dir.set((load.x + T.x) / 2, (load.y + T.y) / 2 + 1.2, (load.z + T.z) / 2), 0.08);
        const [px, py, pz] = at(8.5, 10.5, 12.5);
        return { pos: [px, py, pz], look: [cam.x, cam.y, cam.z], fov: 46 };
      });
      m.action('Lower it', 'e', () => (drop = true));
      let score = null;
      await m.until((dt) => {
        t += dt;
        craneT -= dt;
        light.update(m.t);
        const a = drop ? { x: 0, y: 0 } : m.axis();
        env.player.jx = mix(env.player.jx || 0, a.x, Math.min(1, dt * 9));
        env.player.jy = mix(env.player.jy || 0, a.y, Math.min(1, dt * 9));
        env.acting.face(load.x, load.z);
        vth += ((-a.x * 0.34) - vth) * Math.min(1, dt * 3);
        vr += ((a.y * 4.6) - vr) * Math.min(1, dt * 3);
        const nth = clamp(th + vth * dt, -0.95, 0.75);
        const nr = clamp(r + vr * dt, 5, 16.4);
        if (nth === th) vth = 0;
        if (nr === r) vr = 0;
        th = nth;
        r = nr;
        const p = hookAt();
        const ax = p.x - was.x;
        const az = p.z - was.z;
        const nx = ax / Math.max(dt, 0.001);
        const nz = az / Math.max(dt, 0.001);
        // the load stays where it was, and swings after
        breeze = Math.sin(m.t * 0.6) * 0.5 + Math.sin(m.t * 1.7) * 0.25;
        const w2 = 15 / Math.max(3, h);
        vx += (-w2 * ox - vx * 0.36 + breeze * 0.35 * (i + 0.4)) * dt - (nx - wv.x) * 0.8;
        vz += (-w2 * oz - vz * 0.36) * dt - (nz - wv.z) * 0.8;
        wv.set(nx, 0, nz);
        was.copy(p);
        ox = clamp(ox + vx * dt, -4, 4);
        oz = clamp(oz + vz * dt, -4, 4);
        if (drop) h += dt * 5.2;
        const len = Math.max(3, h);
        load.set(p.x + ox, p.y - Math.sqrt(Math.max(4, len * len - ox * ox - oz * oz)), p.z + oz);
        const tall = i === 0 ? (idea.id === 'river' ? 3.4 : 4.8) : 3.3;
        obj.position.set(load.x, load.y - tall, load.z);
        obj.rotation.x = clamp(oz * 0.06, -0.3, 0.3);
        obj.rotation.z = clamp(-ox * 0.06, -0.3, 0.3);
        line.position.copy(p);
        dir.copy(load).sub(p);
        line.scale.y = dir.length();
        line.quaternion.setFromUnitVectors(down, dir.normalize());
        const d = Math.hypot(load.x - T.x, load.z - T.z);
        ghostMat.color.set(d < 0.8 ? '#58f0a0' : d < 1.9 ? '#ffcf4a' : '#ff8d97');
        ghostMat.opacity = 0.28 + Math.sin(m.t * 5) * 0.08;
        m.hud({ time: craneT, goal: drop ? 'Down she goes' : d < 0.8 ? 'Over it. Lower it!' : 'Swing it over the ghost', meters: [{ name: 'Swing', v: Math.hypot(ox, oz) / 3, color: Math.hypot(ox, oz) > 1.2 ? '#ff8d97' : '#58f0a0' }] });
        const go = clamp(Math.abs(vth) * 2.4 + Math.abs(vr) * 0.2 + (drop ? 0.7 : 0));
        m.bed('crane', 0.25 + go * 0.6, { rate: go });
        if (Math.hypot(ox, oz) > 0.9 && Math.random() < dt * 0.7) m.sfx('creak', { gap: 1.2 });
        if (craneT < 0 && !drop) drop = true;
        if (obj.position.y <= T.y) score = clamp(1.25 - d / 2.2);
        return score !== null;
      });
      m.action(null);
      obj.position.y = floorAt(obj.position.x, obj.position.z, T.y + 1, 1);
      ghost.visible = false;
      env.fx.puff(obj.position.x, obj.position.y + 0.2, obj.position.z, '#e8d8c0', 12, 1.2);
      m.sfx('thump');
      m.sfx('clunk');
      m.bed('crane', 0.2, { rate: 0 });
      m.rumble(0.8, 200);
      m.word(score > 0.85 ? 'Like a feather!' : score > 0.45 ? 'Close enough' : 'Crooked', score > 0.45);
      if (score <= 0.45) obj.rotation.z = 0.12;
      else obj.rotation.set(0, s.yaw, 0);
      craneScore += score / 4;
      placed.push(obj);
      if (i === 1) m.line(rigger, score > 0.6 ? 'You’ve done this before. You haven’t? Don’t tell anyone.' : 'It’s… it’s art. It leans. It’s art.');
      await m.wait(0.7);
    }
    line.visible = false;
    perched = false;
    env.pose(null);
    m.bed('crane', 0);
    light.at(null);

    // ---------- doors ----------
    const crowd = new Crowd(m, 120);
    m.each((dt) => crowd.update(m.t, dt));
    const seats = [];
    for (let i = 0; i < 110; i++) seats.push([-6.4 + (i % 14) * 0.98 + ((i / 14) | 0) % 2 * 0.45, -2.6 + Math.floor(i / 14) * 1.1]);
    const seat = seats.filter(([x, z]) => !wants.slice(2).some((w) => Math.hypot(w[0] - x, w[2] - z) < 1.7));
    const arrive = (n, far = true) => {
      for (let i = 0; i < n && crowd.list.length < seat.length; i++) {
        const k = crowd.list.length;
        const p = W(-1.6 + (k % 5) * 0.8, 0, far ? 15 + (i % 6) : 11);
        const q = W(...[seat[k][0], 0, seat[k][1]]);
        crowd.put(p.x, p.y, p.z, s.yaw + Math.PI, { tx: q.x, tz: q.z, face: s.yaw + Math.PI, v: 1.9 + (k % 4) * 0.25 });
      }
    };
    await m.fade(() => {
      m.hud(null);
      tower.visible = false;
      env.stand(s, 1.2, 8.4, [0, 13]);
      m.sky(1, 'dusk', 0.5);
      m.cut({ pos: at(3.6, 2.4, 5.4), look: at(0, 2, 13), fov: 48 });
    });
    producer.face(at(0, 0, 13)[0], at(0, 0, 13)[2]);
    m.sfx('temple');
    await m.say(producer, 'Seven o’clock. It’s standing. It’s actually standing. OPEN THE DOORS!');
    arrive(16);
    m.sfx('crowd');
    m.bed('crowd', 0.6, { rate: 0.4 });
    m.free();
    m.hold(false);
    m.keys([['move', 'Walk'], ['shift', 'Run'], ['e', 'Sort it out']]);
    m.music('race', 0.6);
    const kid = actor({ name: 'A small person', color: '#ff9fd0', voice: 1.7, act: 'think', seed: 0.44, fem: true, top: '#ffcf4a', pants: '#e2407a' });
    kid.root.scale.setScalar(0.68);
    const mum = actor({ name: 'A mother', color: '#ff9fd0', voice: 1.2, act: 'wave', seed: 0.75, fem: true, top: '#a56bff', pants: '#f4ecdf' });
    m.add(kid.root);
    m.add(mum.root);
    kid.at(...at(12.6, 0, 3.0), s.yaw - 1);
    mum.at(...at(-5.4, 0, 9.6), s.yaw + 0.6);
    m.each((dt) => (kid.update(m.t, dt), mum.update(m.t, dt)));
    const load2 = new Model().box(0.62, 0.42, 0.42, 0, 0, 0, '#d9a468').box(0.64, 0.06, 0.44, 0, 0.02, 0, '#e2407a').done();
    load2.visible = false;
    m.add(load2);
    let mood = 0.72;
    let carry = null;
    let follow = false;
    let sparks = 0;
    // what goes wrong, in order; two at a time
    const jobs = [
      { id: 'gen', at: [9.9, -3.4], up: 3, need: 'Kick the generator', n: 3, say: [producer, 'Lights! We’ve lost the lights! The generator’s coughing. Kick it!'], ok: 'And there was light!' },
      { id: 'gate', at: [1.4, 11.2], up: 3, need: 'Open the other gate', n: 1, say: [producer, 'There’s a queue to the sea. Open the other half of the gate!'], ok: 'They’re pouring in!' },
      { id: 'kid', at: [12.0, 3.2], up: 2.2, need: 'Hello, are you lost?', n: 1, say: [mum, 'My daughter! She was right here! Yellow top!'], next: { at: [-4.8, 9.0], need: 'Here she is' }, ok: 'Found her!' },
      { id: 'chai', at: [9.2, 5.0], up: 2.4, need: 'Pick up the milk', n: 1, say: [chai, 'I’m out of milk! There’s more by the crates! It’s an EMERGENCY!'], next: { at: [-9.8, 1.8], need: 'Milk!' }, ok: 'Chai is served!' },
      { id: 'mic', at: [9.4, 7.6], up: 2.4, need: 'Grab the spare mic', n: 1, say: [host, 'Hello? Hello? …This is dead. I can’t shout for two hours. Can I? I can’t.'], next: { at: [4.2, -4.2], need: 'Your mic' }, ok: 'One two, one two!' },
      { id: 'vip', at: [-2.0, 11.4], up: 3, need: 'Talk to him', n: 1, ask: true, say: [producer, 'There’s a very important man at the gate. He says he’s on a list. We don’t have a list.'], ok: 'Handled' },
      { id: 'gen2', at: [9.9, -3.4], up: 3, need: 'Kick it again', n: 4, say: [producer, 'The generator again! Kick it like it owes you money!'], ok: 'It’s purring' },
    ];
    const open = [];
    const pins = [pin(m, '#ffcf4a'), pin(m, '#ff8d97')];
    let k = 0;
    let done = 0;
    let wait = 0.5;
    let T = 78;
    let mash = 0;
    let dark = false;
    let busy = false;
    const vip = caller('Very important man', '#c9ccd6', 0.65, 0.3);
    const finish = (j) => {
      done++;
      open.splice(open.indexOf(j), 1);
      mood = Math.min(1, mood + 0.12);
      m.word(j.ok);
      m.sfx(j.id.startsWith('gen') ? 'cough' : 'right');
      C.confetti(env.pos.x, env.pos.z, '#ffcf4a', 20, env.pos.y + 2.4);
      arrive(j.id === 'gate' ? 30 : 9);
      if (j.id.startsWith('gen')) (dark = false), m.sky(1, 'dusk', 0.7);
      wait = Math.min(wait, 1.2);
      carry = null;
      env.pose(null);
      load2.visible = false;
    };
    const gen = W(11, 1, -5.6);
    const work = async (j) => {
      if (busy) return;
      if (j.ask) {
        busy = true;
        m.hold(true);
        const a = await m.pick({ who: vip, q: 'Do you know who I am?', secs: 9, late: 2, tall: true, options: [
          { name: '“No. But I know what you’d love: row one, and a kite.”', color: '#58f0a0' },
          { name: '“Sir, there is no list.”', color: '#ffcf4a' },
          { name: '“Security!”', color: '#ff8d97' },
        ] });
        m.line(vip, ['A kite? …Can I have the pink one?', 'No list? Then I’m not not on it.', 'This will be in the papers! I own a paper!'][a]);
        mood = clamp(mood + [0.1, -0.02, -0.12][a]);
        m.hold(false);
        busy = false;
        return finish(j);
      }
      // whatever it is, you do it
      const w = W(j.at[0] + (j.n > 1 ? 1.1 : 0), 0, j.at[1] - (j.n > 1 ? 2.2 : 0));
      if (j.n > 1 || Math.hypot(w.x - env.pos.x, w.z - env.pos.z) > 0.5) env.acting.face(w.x, w.z);
      if (j.n > 1) env.acting.do('cKick', 0.44, true);
      else if (j.id === 'gate') state.heading = s.yaw, env.acting.do('cPush', 1.1, true);
      else if (j.id === 'kid') env.acting.do('cReply', 0.9, true);
      else env.acting.do(j.half ? 'cPut' : 'cPick', 0.7, true);
      if (++mash < j.n) return m.sfx('tin'), m.rumble(0.6, 90), env.fx.puff(...at(j.at[0] + 1, 1.4, j.at[1] - 1), '#5b5b66', 5, 0.8);
      mash = 0;
      if (j.next && !j.half) {
        j.half = true;
        [j.at, j.need] = [j.next.at, j.next.need];
        m.sfx(j.id === 'mic' ? 'feedback' : 'collect');
        if (j.id === 'kid') (follow = true), (kid.act = 'walk'), m.line(kid, 'I was looking at the moon. Are you a moon person?');
        else (carry = j), (env.player.load = j.id === 'mic' ? 0.14 : 0.31), env.pose('cHold'), (load2.visible = true);
        return;
      }
      if (j.id === 'kid') (follow = false), (kid.act = 'cheer'), (mum.act = 'cheer');
      finish(j);
    };
    await m.until((dt) => {
      if (busy) return false;
      T -= dt;
      wait -= dt;
      m.bed('generator', dark ? 0 : 0.7, { pos: gen, range: 26 });
      m.bed('crowd', 0.6, { rate: mood * 0.8 });
      if (wait <= 0 && open.length < 2 && k < jobs.length && T > 8) {
        const j = jobs[k++];
        open.push(j);
        wait = 7.5;
        m.sfx('prompt');
        m.line(...j.say);
        if (j.id.startsWith('gen')) (dark = true), m.sky(2, 2, 0);
      }
      mood = clamp(mood - dt * (open.length * 0.0125 + (dark ? 0.008 : 0) - 0.006));
      if ((sparks -= dt) < 0 && dark) (sparks = 0.4), env.fx.puff(...at(11, 2.4, -5.6), '#4b4b57', 4, 0.9);
      const P = env.pos;
      // two lights: the nearer one's the one you do
      let near = null;
      let nd = 2.5;
      pins.forEach((p, i) => {
        const j = open[i];
        const w = j && W(j.at[0], 0, j.at[1]);
        p.at(w || null, j?.up);
        p.update(m.t);
        if (!j) return;
        const d = Math.hypot(w.x - P.x, w.z - P.z);
        if (d < nd && (!carry || carry === j)) (near = j), (nd = d);
      });
      if (near) m.action(near.need, 'e', () => work(near));
      else m.action(null);
      if (follow) {
        const b = kid.root;
        const dx = P.x - b.position.x;
        const dz = P.z - b.position.z;
        const d = Math.hypot(dx, dz);
        kid.want = undefined;
        b.rotation.y = turnTo(b.rotation.y, Math.atan2(dx, dz), dt * 8);
        const v = d > 1.5 ? Math.min(7.5, (d - 1.2) * 4) : 0;
        b.position.x += (dx / (d || 1)) * v * dt;
        b.position.z += (dz / (d || 1)) * v * dt;
        kid.act = v > 0.4 ? 'walk' : 'idle';
        kid.speed = v;
      }
      if (carry) load2.scale.setScalar(carry.id === 'mic' ? 0.45 : 1), env.acting.between(load2.position), (load2.rotation.y = state.heading);
      for (const p of crowd.list) if (p.tx === undefined) p.mood = mood > 0.75 && p.off > 3 ? 1 : 0;
      m.hud({ time: T, goal: open.length ? open.map((j) => j.need).join('  /  ') : 'Quiet. Too quiet.', meters: [{ name: 'The crowd’s mood', v: mood, color: mood > 0.5 ? '#58f0a0' : '#ff8d97' }] });
      return T <= 0 || (k >= jobs.length && !open.length) || mood <= 0.02;
    });
    m.action(null);
    pins.forEach((p) => p.at(null));
    env.pose(null);
    load2.visible = false;
    mum.at(...at(-6.8, 0, 8.4), s.yaw + Math.PI);
    kid.at(...at(-6.1, 0, 8.2), s.yaw + Math.PI);
    kid.act = mum.act = 'cheer';

    // ---------- the show ----------
    const beams = Array.from({ length: 6 }, (_, i) => {
      const g = new THREE.Mesh(new THREE.ConeGeometry(1.5, 15, 24, 1, true).translate(0, -7.5, 0).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(K[i]).multiplyScalar(0.55), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      g.material.userData.looked = true;
      g.position.set(...at(-5.4 + i * 2.15, 1.1, -10.4));
      return m.add(g);
    });
    const shape = new Model().use('gloss');
    kite(shape, 0, 0, 0, '#ffffff', 1);
    const kg = shape.done().children[0].geometry;
    const KN = 90;
    const kites = new THREE.InstancedMesh(kg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), KN);
    kites.material.userData.looked = true;
    kites.frustumCulled = false;
    kites.count = 0;
    m.add(kites);
    for (let i = 0; i < KN; i++) kites.setColorAt(i, new THREE.Color(K[i % 6]));
    m.after(() => kites.dispose());
    let up = 0;
    let bright = 0;
    let glow = 0;
    const O3 = new THREE.Object3D();
    m.each((dt) => {
      bright += (glow - bright) * Math.min(1, dt * 3);
      beams.forEach((b, i) => {
        b.material.opacity = bright * 0.34;
        b.rotation.set(0.42 + Math.sin(m.t * 0.9 + i) * 0.22, s.yaw, Math.sin(m.t * 1.3 + i * 1.7) * 0.4, 'YXZ');
      });
      if (kites.count) {
        up = Math.min(1, up + dt * 0.24);
        for (let i = 0; i < kites.count; i++) {
          const a = i * 2.4;
          const u = clamp(up * 1.6 - (i / KN) * 0.6);
          const e = 1 - (1 - u) ** 3;
          const [x, y, z] = at(Math.sin(a) * (4 + (i % 9) * 1.4) * (0.4 + 0.6 * e), 1 + e * (6 + (i % 13) * 1.05) + Math.sin(m.t * 1.4 + i) * 0.35, -8 + Math.cos(a) * (3 + (i % 7) * 1.4) * (0.4 + 0.6 * e));
          O3.position.set(x, y, z);
          O3.rotation.set(-0.35 + Math.sin(m.t * 1.7 + i) * 0.2, s.yaw + Math.sin(i) * 0.6, Math.sin(m.t * 1.1 + i * 2) * 0.45);
          O3.scale.setScalar(u ? 0.95 : 0);
          O3.updateMatrix();
          kites.setMatrixAt(i, O3.matrix);
        }
        kites.instanceMatrix.needsUpdate = true;
      }
    });
    arrive(110);
    for (const p of crowd.list) if (p.tx !== undefined) (p.x = p.tx), (p.z = p.tz), (p.tx = undefined);
    await m.fade(() => {
      m.hud(null);
      m.hold(true);
      m.sky(2, 2, 0);
      m.music('hush', 0);
      env.stand(s, 2.6, 8.9, [0, -8]); // (inside the gate, so that it isn't in the way)
      for (const p of crowd.list) p.mood = 0;
      m.cut({ pos: at(4.2, 1.9, 11.5), look: at(0, 2.6, -6), fov: 48 });
    });
    producer.at(...at(3.7, 0, 9.0), s.yaw + Math.PI);
    m.after(() => producer.at(...at(2.0, 0, 6.6), s.yaw + 0.4));
    await m.say(producer, 'Here’s the headset. It’s your show, so you call it. Press as the ring closes. Breathe. Stand by…');
    m.pan({ pos: at(4.6, 2.7, 12.2), look: at(1.0, 3.7, -7), fov: 52 }, { pos: at(1.5, 3.0, 12.2), look: at(0.6, 4.0, -7), fov: 54 }, 24);
    goat.root.position.set(...at(1.6, 1.0, -7.2));
    goat.root.position.y = floorAt(goat.root.position.x, goat.root.position.z, s.y + 3, 1);
    goat.root.rotation.y = s.yaw - 0.3;
    const cues = [
      [0, 'Lights, go', '#ffcf4a', () => ((glow = 0.55), m.sfx('lights'))], [2, 'Sound, go', '#35c7d6', () => m.music('festival', 0.85)], [0, 'Lights, sweep', '#ffcf4a', () => ((glow = 1), m.sfx('lights'))],
      [3, 'Host on', '#ff9fd0', () => ((host.act = 'cheer'), m.sfx('crowd', { k: 0.6 }), crowd.list.forEach((p) => (p.mood = 1)))], [1, 'Kites, go', '#ff4f9e', () => ((kites.count = KN), m.sfx('flap'), m.sfx('whoosh'))],
      [2, 'Drums', '#35c7d6', () => m.sfx('dhol')], [0, 'Every light we have', '#ffcf4a', () => ((glow = 1.6), m.sfx('lights'), C.confetti(...[at(0, 0, -4)].map((p) => [p[0], p[2]])[0], '#ffcf4a', 90, s.y + 7))],
      [1, 'And… everything', '#ff4f9e', () => {
        for (let i = 0; i < 3; i++) C.fireworks(...at(-8 + i * 8, 16, -16));
        m.sfx('crowd');
        m.sfx('boom');
      }],
    ];
    let show = 0;
    env.pose('cCue');
    for (const [i, [a, label, color, go]] of cues.entries()) {
      const h = await cue(m, { key: ARROWS[a], label, color, secs: i ? 1.35 - (i > 3 ? 0.2 : 0) : 1.9 });
      show += h / cues.length;
      env.acting.do('cCue', 0.85, true);
      if (!h) m.sfx('aww');
      if (!h && i !== 4) m.line(producer, ['That was early. Or late. One of those.', 'Go! GO! I said go! You say go!', 'They think it’s on purpose. Keep going.'][i % 3]);
      go();
      if (h > 0.8) m.word('Perfect!');
      await m.wait(i > 4 ? 0.7 : 0.45);
    }
    m.view(null);
    env.pose(null);
    crowd.list.forEach((p) => (p.mood = 1));
    placed.forEach((o) => o.position.y = floorAt(o.position.x, o.position.z, o.position.y + 0.5, 1));
    m.pan({ pos: at(0, 5, 11), look: at(0, 5, -8), fov: 58 }, { pos: at(6, 15, 24), look: at(0, 6, -6), fov: 56 }, 6);
    await m.wait(1.4);
    m.view('<div class="ctitle"><h2>Udaan</h2><p>a night for kites</p></div>');
    m.sting('badge');
    await m.wait(3.2);
    m.view(null);
    m.cut({ pos: at(1.6, 1.75, 7.6), look: at(3.7, 1.55, 9.0), fov: 38 });
    producer.act = 'cheer';
    producer.at(...at(3.7, 0, 9.0), s.yaw + Math.PI + 0.98);
    producer.face(at(1.6, 0, 7.6)[0], at(1.6, 0, 7.6)[2]);
    await m.say(producer, mood > 0.6 ? 'Did you see their faces? Did you SEE their faces? Nobody even asked about the goat.' : 'It nearly fell apart. It didn’t. That’s what an event is.');

    const score = craneScore * 0.3 + (done / jobs.length) * 0.22 + mood * 0.2 + show * 0.28;
    const stars = score >= 0.72 ? 3 : score >= 0.48 ? 2 : score >= 0.24 ? 1 : 0;
    m.music('walk:plaza:2', 0.5);
    m.cut((u, t) => ({ pos: at(-6 + Math.sin(t * 0.1) * 2, 3.6, 10.6), look: at(4.4, 4.6, -4), fov: 54 }));
    return m.done({
      stars, title: `Udaan: ${idea.name.toLowerCase()}`,
      text: ['People came. People left. One of them took a chair.', 'A good night, with a bit of a lean to it.', 'They stayed till the last kite came down. So did you, sweeping.', 'Four hundred people are telling somebody about it right now. All of them say you had to be there.'][stars],
      rows: [
        ['The set went in', craneScore > 0.85 ? 'Like a feather' : craneScore > 0.5 ? 'Slightly crooked' : 'It leans. It’s art', craneScore > 0.7, 'Let the load stop swinging before you lower it.'],
        ['Disasters dealt with', `${done} of ${jobs.length}`, done >= jobs.length - 1, 'Do the nearer light first, and run.'],
        ['The crowd’s mood', mood > 0.7 ? 'Glowing' : mood > 0.4 ? 'Warm enough' : 'Asking about refunds', mood > 0.6, 'Fix the generator before anything else. Nobody likes the dark.'],
        ['First thing they felt', { dark: 'The dark, then all of it', chai: 'Warm hands', kite: 'A string of their own' }[first.id], true],
        ['Cues you called', `${Math.round(show * 100)}% on time`, show > 0.7, 'Press each cue as the ring closes, not when you hear it.'],
      ],
      real: { slug: 'mentor-samanvaya', img: env.img('mentor-samanvaya'), say: 'Vibhor’s first live room', title: 'Design in brand building' },
    });
  },
};

