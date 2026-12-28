// Two Homes, One Diya: a festival campaign that starts with clay. Decide what it's really about, make a lamp on
// the wheel with your own hands, then carry one flame from door to door through the wind until the whole
// neighbourhood is lit, theirs and yours.
import * as THREE from 'three';
import { floorAt } from '../phys.js';
import { mix } from './kit.js';
import { Model, canvas } from './model.js';
import { spot } from './sets.js';
import { diyaModel } from './places.js';
import { clamp, pin, places, caller, turnTo, holdButton } from './tools.js';
import { createWind } from './wind.js';
import { actor } from './sets.js';

const IDEAS = [
  { id: 'two', name: 'Buy one lamp, light two homes', text: 'Yours, and the one it was made in.', color: '#ffb46a', k: 1, say: 'Yours and mine. …Nobody’s ever put it like that. It’s just true, isn’t it.' },
  { id: 'sale', name: 'Festival sale! Lamps from ₹9', text: 'Hurry.', color: '#8d8fa3', k: 0.25, say: 'Nine rupees. Yes. That’s… that’s what they’re worth, then.' },
  { id: 'glow', name: 'Feel the glow this season', text: 'It’s warm. It’s vague.', color: '#ff9fd0', k: 0.45, say: 'The glow. All right. Whose?' },
];
const FACES = [
  { id: 'her', name: 'Her face. Her name. Big', text: 'She made it. Say so.', color: '#58f0a0', k: 1 },
  { id: 'logo', name: 'Our logo, made out of lamps', text: 'It took four hundred.', color: '#ff8d97', k: 0.3 },
  { id: 'model', name: 'A film star holding one', text: 'She’s never held one before.', color: '#ffcf4a', k: 0.4 },
];
// what the wheel's asked for: the outside, from the foot up
const SHAPES = [
  { name: 'A diya', tip: 'Wide and low, like two hands', r: [0.3, 0.36, 0.45, 0.55, 0.63, 0.66, 0.64, 0.0], H: 0.5, secs: 34 },
  { name: 'A lantern', tip: 'A foot, a belly, a narrow neck', r: [0.42, 0.34, 0.5, 0.62, 0.6, 0.45, 0.3, 0.36], H: 1.15, secs: 40 },
];

export const diya = {
  id: 'diya', name: 'Two Homes, One Diya', kind: 'Cause', thing: 'cause campaign', skills: ['charm', 'story'], color: '#ffb46a', set: 'diya',
  line: 'A festival campaign for the people who make the lamps: find what it’s really about, shape one on the wheel, then carry a single flame to every door.',
  async play(m) {
    const { env, C, state } = m;
    const S = env.sets.diya;
    const { s, who, wheel, lump } = S;
    const { potter, girl, art } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    m.after(() => (Object.values(who).forEach((a) => a.home()), (S.spin = 2.4), (lump.visible = true)));

    // ---------- a lane ----------
    await m.fade(() => {
      env.stand(s, 0.9, 4.6, [0, 1]);
      m.sky(0, 1, 0.3);
      m.music('story:1', 0.35);
      m.cut({ pos: at(-7, 1.2, 9), look: at(0, 1.6, -4), fov: 46 });
    });
    m.pan({ pos: at(-9, 2.6, 11), look: at(0, 1.6, -5), fov: 46 }, { pos: at(-2.6, 1.5, 5.4), look: at(0.2, 1.1, 0.4), fov: 42 }, 4.6);
    await m.wait(3.0);
    m.cut({ pos: at(-1.5, 1.35, 3.5), look: at(0, 0.98, 0.8), fov: 38 });
    await m.say(potter, 'You’re standing in the lamps. …It’s fine. Everybody does it once.');
    m.cut({ pos: at(1.7, 1.3, 3.5), look: at(0, 0.98, 0.75), fov: 34 });
    await m.say(potter, 'This whole lane makes one thing. For one night. If it sells, that’s our year. If it doesn’t, well. We have a lot of lamps.');
    m.cut({ pos: at(1.2, 1.7, 6.2), look: at(2.8, 1.5, 4.2), fov: 38 });
    await m.say(art, 'We’ve got a campaign to make, and three days. I’ve written “sparkle” eleven times. Help me.');
    m.pan({ pos: at(-3.4, 2.0, 8.4), look: at(0.6, 0.5, 2.4), fov: 48 }, { pos: at(3.6, 2.0, 8.4), look: at(0.4, 0.5, 2.4), fov: 48 }, 40);
    const idea = IDEAS[await m.pick({ who: art, q: 'What’s it really about?', options: IDEAS })];
    m.cut({ pos: at(1.5, 1.3, 3.2), look: at(0, 1.05, 0.7), fov: 32 });
    await m.say(potter, idea.say);
    const face = FACES[await m.pick({ who: art, q: 'And who’s on the poster?', options: FACES })];
    m.cut({ pos: at(-1.2, 1.3, 5.0), look: at(-2.6, 1.05, 3.2), fov: 34 });
    girl.act = 'cheer';
    await m.say(girl, face.id === 'her' ? 'DADI’S GOING TO BE ON A WALL! Dadi! Do your hair!' : face.id === 'logo' ? 'That’s a lot of lamps for a drawing.' : 'Does the film star know how to make one? I do. I’m eight.');
    m.cut({ pos: at(1.7, 1.3, 3.5), look: at(0, 0.98, 0.75), fov: 34 });
    await m.say(potter, 'If you’re going to talk about it, you should make one. Sit. Wet your hands. Don’t squeeze. It knows when you’re squeezing.');

    // ---------- the wheel ----------
    const N = 8;
    const clay = new THREE.MeshPhysicalMaterial({ color: '#b0603f', roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
    const want = new THREE.MeshBasicMaterial({ color: '#58f0a0', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    clay.userData.looked = want.userData.looked = true;
    const curve = (r, H) => {
      const pts = r.map((v, i) => new THREE.Vector3(Math.max(0.02, v), (i / (N - 1)) * H, 0));
      return new THREE.CatmullRomCurve3(pts).getPoints(26).map((p) => new THREE.Vector2(Math.max(0.015, p.x), p.y));
    };
    const RIM = 40;
    // (a size you can get your arms round)
    const K = 0.62;
    const lathe = (mat) => {
      const o = new THREE.Mesh(new THREE.LatheGeometry(curve(SHAPES[0].r, 0.5), RIM), mat);
      m.add(o);
      return o;
    };
    const turn = (o, r, H, wob = 0) => {
      const P = curve(r, H);
      const p = o.geometry.attributes.position;
      const row = P.length;
      for (let i = 0; i <= RIM; i++) {
        const a = (i / RIM) * Math.PI * 2;
        for (let j = 0; j < row; j++) {
          const w = 1 + Math.sin(a + j * 0.12) * wob * (j / row);
          p.setXYZ(i * row + j, P[j].x * Math.sin(a) * w, P[j].y, P[j].x * Math.cos(a) * w);
        }
      }
      p.needsUpdate = true;
      o.geometry.computeVertexNormals();
    };
    const pot = lathe(clay);
    const goal = lathe(want);
    pot.scale.setScalar(K);
    goal.scale.set(1.02 * K, 1.008 * K, 1.02 * K);
    const [wx, wy, wz] = at(0, 0.5, 1.4);
    pot.position.set(wx, wy, wz);
    goal.position.set(wx, wy, wz);
    let craft = 0;
    await m.fade(() => {
      lump.visible = false;
      // your turn on the stool: it's your hands on it
      env.stand(s, 0, 0.66, [0, 4]);
      state.heading = s.yaw;
      env.pose('cWheel');
      S.spin = 9;
      potter.at(...at(-1.45, 0, 0.9), s.yaw + 0.75);
      potter.act = potter.was = 'cHear';
      m.music('walk:awards:0', 0.4);
      m.hold(true);
    });
    m.after(() => (potter.at(...at(0, 0, 0.66), s.yaw), (potter.act = potter.was = 'cWheel')));
    for (const [k, shape] of SHAPES.entries()) {
      const r = shape.r.map((_, i) => 0.5 + (i === N - 1 && !k ? -0.2 : 0));
      let y = 0.5;
      let push = 0;
      let wob = 0;
      let T = shape.secs * m.more('eye', 0.06);
      let done = false;
      let shown = 0;
      const target = shape.r;
      turn(goal, target, shape.H);
      m.rig((_, t) => ({ pos: at(0.75, 1.42 + shape.H * 0.12, 3.7), look: at(-0.12, 0.74 + shape.H * 0.16, 1.1), fov: innerWidth < innerHeight ? 62 : 36 }));
      m.line(potter, k ? 'Good. Now a lantern. A foot, a belly, a neck. Like my husband.' : 'Up and down moves your hands. Left squeezes in, right lets it out. Fill the green.');
      const fit = () => 1 - r.reduce((a, v, i) => a + Math.abs(v - target[i]), 0) / N / 0.17;
      m.view('<i class="cpot"></i>');
      if (!k) m.keys([['ud', 'Move your hands'], ['lr', 'Squeeze in, let out'], ['e', 'Done']]);
      m.action('That’s it', 'e', () => (done = true));
      await m.until((dt) => {
        T -= dt;
        const a = m.axis();
        y = clamp(y + a.y * dt * 0.62);
        push += (a.x - push) * Math.min(1, dt * 7);
        for (let i = 0; i < N; i++) {
          const d = (y * (N - 1) - i) / 0.95;
          r[i] = clamp(r[i] + push * dt * 0.3 * Math.exp(-d * d), 0.0, 0.86);
        }
        // clay doesn't like a corner
        for (let i = 1; i < N - 1; i++) {
          const mid = (r[i - 1] + r[i + 1]) / 2;
          if (Math.abs(r[i] - mid) > 0.16) r[i] += (mid - r[i]) * dt * 1.4;
        }
        wob = mix(wob, Math.abs(push) > 0.9 ? 0.035 : 0.006, Math.min(1, dt * 2));
        turn(pot, r, shape.H, wob);
        pot.rotation.y += dt * 9;
        const f = clamp(fit());
        shown = mix(shown, f, Math.min(1, dt * 5));
        want.opacity = 0.2 + Math.sin(m.t * 3) * 0.05 + (1 - f) * 0.14;
        const near = r[Math.round(y * (N - 1))];
        const c = curve(r, shape.H);
        const rr = c[Math.round(y * (c.length - 1))].x || near;
        env.player.clayAt = [rr * K + (push > 0.1 ? 0.02 : 0), 0.5 + y * shape.H * K, 0.72];
        env.player.squeeze = clamp(-push);
        m.bed('wheel', 0.75, { rate: clamp(Math.abs(push)) });
        if (Math.abs(push) > 0.3 && Math.random() < dt * 4) m.sfx('squelch', { gap: 0.2 });
        m.hud({ time: T, goal: `${shape.name}: ${shape.tip.toLowerCase()}`, meters: [{ name: 'Fills the green', v: shown, color: f > 0.8 ? '#58f0a0' : '#ffcf4a' }] });
        return done || T <= 0 || f > 0.955;
      });
      m.action(null);
      const f = clamp(fit());
      craft += f / 2;
      m.word(f > 0.85 ? 'She’s nodding!' : f > 0.6 ? 'It holds water' : 'It has character', f > 0.6);
      m.sfx(f > 0.6 ? 'right' : 'wrong');
      potter.act = f > 0.6 ? 'applaud' : 'cShy';
      await m.wait(1.1);
      potter.act = 'cHear';
    }
    m.hud(null);
    m.view(null);
    goal.visible = false;
    m.bed('wheel', 0);
    m.cut({ pos: at(0.5, 1.6, 3.9), look: at(-1.0, 1.25, 0.8), fov: 38 });
    await m.say(potter, craft > 0.8 ? 'Hm. …Hm! I’ve had apprentices cry before they got that far.' : 'It leans a bit. So do I. It’ll burn.');

    // ---------- one flame ----------
    const home = places(s.x, s.z, s.y, 19, 62, 5, { r: 2.2, apart: 22, from: 0.6 });
    home.sort((a, b) => Math.atan2(a.x - s.x, a.z - s.z) - Math.atan2(b.x - s.x, b.z - s.z));
    const doors = [{ ...((q) => ({ x: q[0], y: q[1], z: q[2] }))(at(4.6, 0, -4.6)), own: true }, ...home];
    const flameGeo = new THREE.SphereGeometry(0.07, 10, 10).scale(0.8, 1.9, 0.8);
    const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb03a').multiplyScalar(2.6), toneMapped: false });
    const haloMat = new THREE.SpriteMaterial({ map: canvas(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,190,90,0.9)');
      g.addColorStop(0.3, 'rgba(255,140,50,0.35)');
      g.addColorStop(1, 'rgba(255,110,40,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    flameMat.userData.looked = haloMat.userData.looked = true;
    const flame = (x, y, z, k = 1) => {
      const g = new THREE.Group();
      const f = new THREE.Mesh(flameGeo, flameMat);
      const h = new THREE.Sprite(haloMat);
      h.scale.setScalar(1.7 * k);
      f.scale.setScalar(k);
      g.add(f, h);
      g.position.set(x, y, z);
      m.add(g);
      return { g, f, h, k };
    };
    const burning = [];
    for (const [i, d] of doors.entries()) {
      const yaw = Math.atan2(s.x - d.x, s.z - d.z);
      const g = new Model();
      if (!d.own) {
        // a doorway of its own: a step, an arch, a bit of wall, flowers on the ground
        g.box(3.6, 0.22, 1.5, 0, 0.11, -0.7, '#c67865').box(0.6, 2.7, 0.5, -1.4, 1.5, -1.2, ['#e0a07c', '#d98f74', '#e8b48f'][i % 3]).box(0.6, 2.7, 0.5, 1.4, 1.5, -1.2, ['#e0a07c', '#d98f74', '#e8b48f'][i % 3]).box(3.6, 0.5, 0.6, 0, 3.0, -1.2, '#fff0df').box(2.2, 2.6, 0.12, 0, 1.5, -1.3, '#6b2c3c');
        for (let k = 0; k < 11; k++) g.ball(0.085, -1.5 + k * 0.3, 2.68 - Math.sin((k / 10) * Math.PI) * 0.22, -0.86, k % 2 ? '#ff9a1f' : '#ffcf4a', 1, undefined, 7);
      }
      for (let k = 0; k < 8; k++) g.cyl(0.24, 0.24, 0.012, Math.sin(k * 0.785) * 0.62, 0.02, 1.1 + Math.cos(k * 0.785) * 0.62, ['#ff4f9e', '#ffcf4a', '#35c7d6', '#fff6ea'][k % 4], undefined, 12);
      g.cyl(0.4, 0.4, 0.014, 0, 0.022, 1.1, '#ff7a3c');
      d.lamps = [];
      for (let k = 0; k < 7; k++) {
        const [lx, lz] = [(k - 3) * 0.44, d.own ? 0.2 : -0.12];
        const ly = d.own ? 0.02 : 0.22;
        diyaModel(g, lx, ly, lz, 1.25);
        d.lamps.push([lx, ly + 0.17, lz + 0.14]);
      }
      const o = m.add(g.done());
      o.position.set(d.x, d.y, d.z);
      o.rotation.y = yaw;
      d.o = o;
      d.yaw = yaw;
      if (!d.own) for (const e of [-1, 1]) {
        const p = o.localToWorld(new THREE.Vector3(e * 1.5, 0, 0.7));
        o.updateMatrixWorld();
        o.localToWorld(p.set(e * 1.7, 0, 0.7));
        const a = actor({ name: '', act: ['cHear', 'think', 'idle'][(i + (e > 0 ? 1 : 0)) % 3], seed: 0.09 + i * 0.17 + (e > 0 ? 0.08 : 0), fem: (i + (e > 0 ? 1 : 0)) % 2 === 0, top: ['#e2407a', '#1f8f8a', '#ffb02e', '#6a4ad0', '#f4ecdf', '#ff7a3c'][(i * 2 + (e > 0 ? 1 : 0)) % 6] });
        a.at(p.x, floorAt(p.x, p.z, d.y + 1, 1), p.z, yaw - e * 0.35);
        m.add(a.root);
        (d.folk ||= []).push(a);
      }
      o.updateMatrixWorld();
    }
    const lamp = m.add(diyaModel(new Model(), 0, 0, 0, 1.0).done());
    const mine = flame(0, 0, 0, 0.8);
    const light = pin(m, '#ffb46a');
    await m.fade(() => {
      pot.position.set(...at(1.6, 0.0, 2.6));
      lump.visible = true;
      S.spin = 0;
      env.hide(false);
      env.stand(s, 1.9, 3.6, [4.6, -4.6]);
      env.player.clayAt = null;
      potter.at(...at(-1.45, 0, 0.9), s.yaw + 0.75);
      m.sky(1, 'dusk', 0.9);
      m.music('story:2', 0.5);
      state.heading = Math.atan2(girl.root.position.x - state.pos.x, girl.root.position.z - state.pos.z);
      m.cut({ pos: at(-0.4, 1.55, 6.4), look: at(0.0, 1.1, 3.3), fov: 40 });
      env.pose('cLamp');
    });
    girl.act = 'wave';
    await m.say(girl, 'It’s nearly dark! One flame. We light everybody’s from the same one. Don’t let it go OUT!');
    m.free();
    m.hold(false);
    let life = 1;
    let outs = 0;
    let litN = 0;
    let T = 128 * m.more('nerve', 0.05);
    let near = null;
    let dead = false;
    let gustT = 5;
    let cupT = 0; // (even a tap closes your hands for a moment)
    let lastP = { x: env.pos.x, z: env.pos.z };
    const P = env.pos;
    const me = env.player;
    const wind = createWind(m);
    wind.dir = s.yaw + 1.9;
    const cover = () => (cupT = 0.7);
    m.key(' ', cover);
    const grip = holdButton(m, 'Hold both hands round it');
    m.keys([['move', 'Walk'], ['shift', 'Run'], ['space', 'Hold: hands round the flame']]);
    const SAY = [
      [potter, 'My own step first. Forty years I’ve lit it last. Go on.'], [caller('A tailor', '#ff9fd0', 1.0), 'You came to our lane? Nobody comes to our lane!'], [caller('A grandmother', '#ffcf4a', 0.8), 'She made this one? I can tell. She always leaves a thumbprint.'],
      [caller('Two brothers', '#7fe0d0', 1.3), 'We did the rangoli! He did the bad half!'], [caller('A night guard', '#c9b6ff', 0.7), 'I’m on shift till six. I thought I’d miss it.'], [girl, 'That’s all of them! That’s EVERYBODY! Look! LOOK!'],
    ];
    const relight = () => {
      let b = null;
      let bd = 1e9;
      for (const d of [{ x: at(0, 0, -8)[0], y: s.y, z: at(0, 0, -8)[2] }, ...doors.filter((q) => q.lit)]) {
        const k = Math.hypot(d.x - P.x, d.z - P.z);
        if (k < bd) (bd = k), (b = d);
      }
      return [b, bd];
    };
    m.each((dt) => {
      for (const d of doors) for (const a of d.folk || []) {
        // (nor in the way of the picture)
        a.root.visible = Math.hypot(d.x - P.x, d.z - P.z) < 60 && Math.hypot(a.root.position.x - env.camera.position.x, a.root.position.z - env.camera.position.z) > 1.5;
        a.gust = d.lit ? 0 : wind.k;
        if (a.root.visible) a.update(m.t, dt);
      }
      for (const f of burning) f.f.scale.set(f.k, f.k * (1 + Math.sin(m.t * 13 + f.g.id) * 0.14), f.k);
    });
    let carrying = true;
    m.each(() => {
      lamp.visible = mine.g.visible = carrying;
      if (!carrying) return;
      // it sits in your palm, wherever that is
      const h = state.heading;
      env.acting.palm('L', lamp.position);
      lamp.position.y += 0.012;
      lamp.rotation.y = h;
      mine.g.position.set(lamp.position.x + Math.sin(h) * 0.13, lamp.position.y + 0.15, lamp.position.z + Math.cos(h) * 0.13);
      mine.f.visible = mine.h.visible = !dead;
      const k = 0.3 + life * 0.5;
      mine.f.scale.set(k, k * (1.2 + Math.sin(m.t * 15) * 0.2), k);
      // laid flat by the wind, until there are hands round it
      const bend = wind.k * (1 - me.cup * 0.88) * (1.15 + Math.sin(m.t * 24) * 0.2);
      mine.f.rotation.set(Math.cos(wind.dir) * bend, 0, -Math.sin(wind.dir) * bend);
      mine.h.scale.setScalar(2.4 * k);
    });
    const target = () => doors.find((d) => !d.lit);
    // down on one knee in front of something, and the flame along it
    let lighting = null;
    const kneel = (p, yaw, on, end) => {
      lighting = { p, yaw, on, end, t: 0 };
      env.acting.do('cLight', 1.9, true);
      m.action(null);
    };
    m.each((dt) => {
      const l = lighting;
      if (!l) return;
      l.t += dt;
      const k = Math.min(1, dt * 7);
      P.x += (l.p.x - P.x) * k;
      P.z += (l.p.z - P.z) * k;
      state.speed = 0;
      state.heading = turnTo(state.heading, l.yaw, dt * 9);
      l.on(clamp((l.t / 1.9 - 0.24) / 0.55), l);
      if (l.t < 1.9) return;
      lighting = null;
      l.end?.();
    });
    await m.until((dt) => {
      T -= dt;
      const sp = Math.hypot(P.x - lastP.x, P.z - lastP.z) / Math.max(dt, 0.001);
      lastP = { x: P.x, z: P.z };
      // hands
      cupT -= dt;
      const want = !dead && !env.acting.one && (cupT > 0 || grip.on) ? 1 : 0;
      const was = me.cup;
      me.cup = clamp(me.cup + (want ? dt / 0.2 : -dt / 0.26));
      if (was < 0.9 && me.cup >= 0.9) m.sfx('clap', { k: 0.35 }), m.rumble(0.3, 60);
      const safe = me.cup > 0.7;
      state.close = lighting ? 0.5 : want ? 1 : 0.22;
      // wind: the leaves go first, and then it's on you
      if (!lighting) gustT -= dt;
      if (gustT < 0) {
        wind.blow(2.3 + Math.random() * 0.9, 1, undefined, 1.1);
        m.word('Here it comes!', false);
        gustT = 6.6 + Math.random() * 2.4;
      }
      wind.update(dt);
      const blowing = wind.k > 0.4;
      if (safe && !blowing) (state.fast = 0.62), (state.fastUntil = C.time + 0.1);
      m.bed('flame', dead ? 0 : 0.35 + life * 0.45);
      if (!dead && !lighting) {
        life += dt * (blowing && !safe ? -0.6 * wind.k : sp > 6.4 && !safe ? -0.1 : safe ? 0.12 : 0.05);
        life = Math.min(1, life);
        if (life <= 0) (dead = true), outs++, m.sfx('snuff'), m.word('It’s out!', false), m.line(girl, 'It’s OUT! It’s okay! Get it from one that’s lit!');
      }
      const d = target();
      if (!d) return true;
      if (dead) {
        const [b, bd] = relight();
        light.tint('#ff8d97');
        light.at(b, 2.6);
        if (bd < 2.8 && !lighting) m.action('Light it again', 'e', () => {
          const h = Math.atan2(b.x - P.x, b.z - P.z);
          kneel({ x: P.x, z: P.z }, h, (u) => {
            if (u < 0.5 || !dead) return;
            dead = false;
            life = 1;
            m.sfx('ignite');
            light.tint('#ffb46a');
          });
        });
        else m.action(null);
      } else {
        light.at(d, d.own ? 2 : 4);
        near = Math.hypot(d.x - P.x, d.z - P.z) < 2.9 ? d : null;
        if (near && !lighting) m.action('Light their lamps', 'e', () => {
          const n = near;
          const spot = n.o.localToWorld(new THREE.Vector3(0, 0, n.own ? 0.86 : 0.62));
          let k = 0;
          kneel(spot, n.yaw + Math.PI, (u) => {
            life = 1;
            // they catch one after another, as your hand goes by
            while (k < n.lamps.length && u >= (k + 0.6) / n.lamps.length) {
              const w = n.o.localToWorld(new THREE.Vector3(...n.lamps[k++]));
              burning.push(flame(w.x, w.y, w.z, 0.95));
              m.sfx('ignite', { gap: 0 });
            }
          }, () => {
            n.lit = true;
            litN++;
            m.sfx('temple', { n: litN - 1 });
            C.lantern?.(n.x, n.y + 3, n.z);
            for (const [i, a] of (n.folk || []).entries()) (a.act = i ? 'applaud' : 'cheer'), a.face(P.x, P.z);
            if (n.own) potter.act = 'applaud';
            m.line(...SAY[litN - 1]);
            m.word(`${litN} of ${doors.length}`);
            m.sky(1, 2, clamp(0.25 + litN * 0.13));
          });
        });
        else m.action(null);
      }
      light.update(m.t);
      const w = dead ? null : d;
      const dd = w ? Math.hypot(w.x - P.x, w.z - P.z) : 0;
      const h = w ? Math.atan2(w.x - P.x, w.z - P.z) : 0;
      env.arrow(dd > 14 ? { x: P.x + Math.sin(h) * 3, y: P.y, z: P.z + Math.cos(h) * 3, h } : null);
      grip.show(blowing || wind.warned, want);
      m.hud({ time: T, goal: dead ? 'Find a flame' : w ? `Next door, ${Math.round(dd)} m` : '', meters: [{ name: 'Your flame', v: dead ? 0 : life, color: life > 0.4 ? '#ffb46a' : '#ff8d97' }] });
      return litN >= doors.length || T <= 0;
    });
    m.action(null);
    m.key(' ', null);
    m.view(null);
    m.hud(null);
    env.arrow(null);
    light.at(null);
    // (and it drops, as if it had only wanted to see)
    m.each((dt) => wind.k > 0.01 && ((wind.left = 0), wind.update(dt)));
    me.cup = state.close = 0;
    await m.wait(1.2);

    // ---------- everybody's ----------
    const M = 460;
    const base = new Model();
    diyaModel(base, 0, 0, 0, 1.7);
    const lampI = new THREE.InstancedMesh(base.done().children[0].geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), M);
    const fireI = new THREE.InstancedMesh(flameGeo, flameMat, M);
    const glow = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 3.4, map: haloMat.map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: '#ffc070' }));
    for (const q of [lampI, fireI, glow]) (q.frustumCulled = false), (q.material.userData.looked = true), m.add(q);
    m.after(() => (lampI.dispose(), fireI.dispose()));
    const spots = [];
    for (let i = 0; i < M; i++) {
      const a = i * 2.39996;
      const r = 4 + Math.sqrt(i / M) * 88;
      const [x, z] = [s.x + Math.sin(a) * r, s.z + Math.cos(a) * r];
      const y = floorAt(x, z, s.y + 40, 1);
      spots.push([x, y, z, r]);
    }
    const O3 = new THREE.Object3D();
    const pp = new Float32Array(M * 3);
    glow.geometry.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    let wave = 0;
    await m.fade(() => {
      m.sky(2, 2, 0);
      m.music('festival', 0.6);
      carrying = false;
      env.pose(null);
      env.stand(s, 0.6, 3.4, [0, -6]);
      potter.at(...at(-0.6, 0, 2.2), s.yaw);
      potter.act = 'applaud';
      m.each((dt) => {
        wave += dt * 19;
        spots.forEach(([x, y, z, r], i) => {
          const u = clamp((wave - r) / 5);
          const k = u * (2 - u);
          O3.position.set(x, y + 0.02, z);
          O3.rotation.set(0, i, 0);
          O3.scale.setScalar(k);
          O3.updateMatrix();
          lampI.setMatrixAt(i, O3.matrix);
          O3.position.y = y + 0.24;
          O3.scale.set(k * 1.5, k * 1.5 * (1 + Math.sin(m.t * 12 + i) * 0.15), k * 1.5);
          O3.updateMatrix();
          fireI.setMatrixAt(i, O3.matrix);
          pp.set([x, k > 0.05 ? y + 0.34 : -500, z], i * 3);
        });
        lampI.instanceMatrix.needsUpdate = fireI.instanceMatrix.needsUpdate = true;
        glow.geometry.attributes.position.needsUpdate = true;
      });
      m.pan({ pos: at(2, 2.0, 9), look: at(0, 1.4, -4), fov: 50 }, { pos: at(8, 30, 46), look: at(0, 0, -8), fov: 54 }, 7.5);
    });
    for (let i = 0; i < 9; i++) C.lantern?.(...at(-12 + i * 3, 3 + (i % 3) * 2, -6 - (i % 4) * 3));
    m.sfx('crowd', { k: 0.8 });
    m.sfx('temple');
    await m.wait(3.6);
    m.view(`<div class="ctitle"><h2>${idea.id === 'two' ? 'One diya.<br>Two homes.' : idea.id === 'sale' ? 'Lamps, from ₹9' : 'Feel the glow'}</h2><p>${face.id === 'her' ? 'Made by hand, on this lane, by her' : face.id === 'logo' ? 'And here’s the logo' : 'And here’s a film star'}</p></div>`);
    m.sting('badge');
    await m.wait(3.6);
    m.view(null);
    m.cut({ pos: at(1.2, 1.55, 5.0), look: at(0.1, 1.35, 2.0), fov: 34 });
    potter.at(...at(0, 0, 2.0), s.yaw);
    potter.act = 'cHear';
    env.stand(s, 1.6, 3.6, [0, 2]);
    await m.say(potter, idea.k === 1 && face.k === 1 ? 'We’ve none left. I went to light ours and we’ve none LEFT. …I’ve never been so happy in the dark.' : idea.k === 1 ? 'They’re asking for them by name. By MY name. Who told them my name?' : 'It went well. I think it went well. The lamps were pretty. Did they know who…? No. It’s fine.');

    const truth = idea.k * 0.6 + face.k * 0.4;
    const score = truth * 0.34 + craft * 0.24 + (litN / doors.length) * 0.32 + clamp(1 - outs / 4) * 0.1;
    const stars = score >= 0.8 ? 3 : score >= 0.56 ? 2 : score >= 0.3 ? 1 : 0;
    m.music('story:2', 0.45);
    m.cut((u, t) => ({ pos: at(-6 + Math.sin(t * 0.08) * 1.6, 2.4, 10), look: at(4.6, 1.8, -3), fov: 52 }));
    return m.done({
      stars, title: idea.name,
      text: ['The lamps were lovely. It wasn’t about the lamps.', 'It sold some. It could have said more.', 'People bought two. One for themselves, and one because of her.', 'Every lamp on the lane is gone, and every step on the lane is lit.'][stars],
      rows: [
        ['What it was about', truth > 0.8 ? 'The people who make them' : truth > 0.5 ? 'Partly them' : 'A price', truth > 0.8, 'It isn’t about the lamps. It’s about who makes them.'],
        ['Your hands on the clay', craft > 0.85 ? 'She nodded' : craft > 0.6 ? 'It holds water' : 'It has character', craft > 0.7, 'On the wheel, follow the green edge from the bottom up.'],
        ['Doors lit from one flame', `${litN} of ${doors.length}`, litN === doors.length, 'Hold your hands round it when the wind’s up, and run when it isn’t.'],
        ['Times it blew out', outs ? `${outs}` : 'Never', !outs, 'When the leaves start to move, hold both hands round it.'],
      ],
      real: { slug: 'diwali-2020', img: env.img('diwali-2020'), say: 'The real one gave local potters a shop window', title: 'Ek Diye Se Do Ghar Roshan' },
    });
  },
};
