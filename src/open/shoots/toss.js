// Toss at 7:30: a ten-second ad that has to be on air before the first ball. Think of it, bat in it, carry the
// tape across the city on a motorbike with the clock running, then sit down in the van, cut the match live
// between four cameras, and press the button at exactly nought.
import * as THREE from 'three';
import { batAim } from './acting.js';
import { mix } from './kit.js';
import { Model, canvas } from './model.js';
import { makeCow } from './animals.js';
import { actor, spot } from './sets.js';
import { Crowd, clamp, cue, caller, dress, poster } from './tools.js';

const IDEAS = [
  { id: 'ball', name: 'The ball that won’t come down', text: 'Hit for six. Meets the fan. Stays up there.', color: '#ffcf4a', say: 'It just… stays there? For the whole ad? That’s cheap. I love cheap.' },
  { id: 'blow', name: 'The fielders blow away', text: 'One fan. Eleven grown adults. Goodbye.', color: '#35c7d6', say: 'Can we blow people away? Legally? …I’ll take that as a yes.' },
  { id: 'paper', name: 'The weather forecast', text: '“Clear skies.” Somebody turns it on. Not any more.', color: '#ff9fd0', say: 'And the forecast flies off. Everybody’s been that weatherman.' },
];
const LINES = [
  { id: 0, name: 'Hold on to something.', text: 'Four words.', color: '#58f0a0', k: 1 },
  { id: 1, name: 'Superior airflow at five speeds.', text: 'It’s on the box.', color: '#8d8fa3', k: 0.35 },
  { id: 2, name: 'Feels like the last over.', text: 'It’s cricket. They’re watching cricket.', color: '#ffcf4a', k: 0.85 },
];
const BALLS = [
  { n: 'Slow one', d: 1.55, x: 0 }, { n: 'A bit quicker', d: 1.25, x: 0.25 }, { n: 'Looper', d: 1.85, x: -0.2, up: 1.6 }, { n: 'Fast!', d: 0.98, x: 0 },
  { n: 'She’s smiling', d: 1.7, x: 0.3, late: 0.25 }, { n: 'Very fast!', d: 0.86, x: -0.2 }, { n: 'Another looper', d: 2.0, x: 0, up: 2.4 }, { n: 'Last ball', d: 1.05, x: 0.1 },
];

function giantFan() {
  const g = new THREE.Group();
  const m = new Model().use('gloss').cyl(1.5, 1.3, 0.35, 0, 0.18, 0, '#2fa3a8', undefined, 30).cyl(0.22, 0.28, 2.4, 0, 1.4, 0, '#fff0df').ball(0.55, 0, 3.4, -0.35, '#2fa3a8', [1, 1, 1.4]);
  m.use('metal');
  for (const r of [0.7, 1.35, 2.0]) m.ring(r, 0.035, 0, 3.4, 0.42, '#d9dbe2').ring(r, 0.035, 0, 3.4, -0.1, '#d9dbe2');
  for (let i = 0; i < 18; i++) m.box(0.03, 2.0, 0.03, Math.sin(i * 0.349) * 1.0, 3.4 + Math.cos(i * 0.349) * 1.0, 0.44, '#d9dbe2', [0, 0, -i * 0.349]);
  g.add(m.done());
  const b = new Model().use('gloss');
  for (let i = 0; i < 4; i++) b.ball(0.62, Math.sin(i * 1.571) * 0.95, Math.cos(i * 1.571) * 0.95, 0, '#ffcf4a', [i % 2 ? 1.35 : 0.8, i % 2 ? 0.8 : 1.35, 0.1], [0.3, 0.3, 0]);
  b.ball(0.24, 0, 0, 0.08, '#e2407a');
  const blades = b.done();
  blades.position.set(0, 3.4, 0.16);
  g.add(blades);
  return { g, blades };
}

export const toss = {
  id: 'toss', name: 'Toss at 7:30', kind: 'TV', thing: 'TV ad', skills: ['nerve', 'eye'], color: '#58f0a0', set: 'toss',
  line: 'Make a ten-second ad for Hawa-Hawai Fans before the match starts: bat in it, race the tape to the van, cut the game live, roll it at nought.',
  async play(m) {
    const { env, C } = m;
    const S = env.sets.toss;
    const { s, who } = S;
    const { producer, captain, bowler, director } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    const put = (o, x, y, z) => o.position.set(...at(x, y, z));
    m.after(() => Object.values(who).forEach((a) => a.home()));
    dress(m, poster({ bg: '#0f8a86', ink: '#fff1dc', hot: '#ffcf4a', name: 'Hawa-|Hawai', line: 'Fans. They go round.', art(c, r) {
      c.fillStyle = '#fff1dc';
      c.beginPath(), c.arc(0, 0, r * 1.15, 0, 7), c.fill();
      for (let i = 0; i < 4; i++) c.rotate(Math.PI / 2), (c.fillStyle = i % 2 ? '#ff4f9e' : '#ffb02e'), c.beginPath(), c.ellipse(r * 0.5, r * 0.16, r * 0.5, r * 0.27, 0.25, 0, 7), c.fill();
      c.fillStyle = '#1d102a';
      c.beginPath(), c.arc(0, 0, r * 0.17, 0, 7), c.fill();
    } }));

    // ---------- four o'clock ----------
    await m.fade(() => {
      env.stand(s, 5.6, 8.8, [6.2, 5.8]);
      m.sky(0, 0, 0);
      m.music('walk:razorpay:0', 0.45);
      m.cut({ pos: at(-13, 5, 13), look: at(2, 2, -2), fov: 48 });
    });
    producer.face(at(5.6, 0, 8.8)[0], at(5.6, 0, 8.8)[2]);
    m.pan({ pos: at(-9, 6.0, 9), look: at(1, 2.4, -3), fov: 52 }, { pos: at(-3, 2.6, 13), look: at(5, 1.8, 4), fov: 44 }, 6.5);
    await m.wait(0.8);
    await m.say(producer, 'The toss is at seven thirty. The whole country’s watching. Right before it there’s a hole. Ten seconds long.');
    m.cut({ pos: at(5.2, 1.75, 9.9), look: at(7.1, 1.55, 5.7), fov: 34 });
    await m.say(producer, 'In the hole there’s meant to be an ad. For Hawa-Hawai Fans. The ad… isn’t. It does not exist. It’s four o’clock.');
    m.pan({ pos: at(1.4, 1.9, 10.6), look: at(5.6, 0.72, 6.6), fov: 46 }, { pos: at(8.4, 1.9, 11.0), look: at(5.6, 0.72, 6.6), fov: 46 }, 40);
    const idea = IDEAS[await m.pick({ who: director, q: 'It’s a fan. It goes round. Sell me it in ten seconds.', options: IDEAS })];
    m.cut({ pos: at(3.2, 1.7, 9.4), look: at(4.6, 1.55, 7.4), fov: 36 });
    await m.say(director, idea.say);
    const words = LINES[await m.pick({ who: director, q: 'And the last thing on the screen?', options: LINES })];
    m.cut({ pos: at(-2.6, 1.7, 7.4), look: at(-4.3, 1.6, 4.8), fov: 36 });
    captain.face(at(-2.6, 0, 7.4)[0], at(-2.6, 0, 7.4)[2]);
    await m.say(captain, 'I’ll lend you the pitch. But my batter’s asleep in the bus. Have you ever held one of these? Other way up.');

    // ---------- you, batting ----------
    const fan = giantFan();
    m.add(fan.g);
    put(fan.g, 7.2, 0.1, -9.2);
    fan.g.rotation.y = s.yaw - 0.5;
    let blow = 3;
    m.each((dt) => (fan.blades.rotation.z -= dt * blow));
    const crowd = new Crowd(m, 60);
    for (let i = 0; i < 52; i++) {
      const [x, y, z] = at(-5.2 + (i % 13) * 0.86, 0.6 + Math.floor(i / 13) * 0.5, -12.4 - Math.floor(i / 13) * 0.62);
      crowd.put(x, y, z, s.yaw, { mood: 0 });
    }
    m.each((dt) => crowd.update(m.t, dt));
    const ball = m.add(new Model().use('gloss').ball(0.11, 0, 0, 0, '#e8283c', 1, undefined, 14).ring(0.108, 0.012, 0, 0, 0, '#fff0df').done());
    const bat = new THREE.Group();
    const blade = new Model().box(0.14, 0.62, 0.05, 0, -0.55, 0, '#e8c88a', undefined, 0.02).cyl(0.022, 0.022, 0.34, 0, -0.1, 0, '#e2407a').done();
    bat.add(blade);
    m.add(bat);
    const YOU = [-0.55, 5.1];
    let swing = -1;
    const SWING = 0.62;
    const downs = new THREE.Vector3(0, -1, 0);
    const aimed = new THREE.Vector3();
    const batAt = (dt) => {
      if (swing >= 0) swing += dt;
      // (the bat goes where your hands take it)
      const chest = env.player.parts.chest;
      chest.updateWorldMatrix(true, false);
      const [x, y, z, a, b, c] = batAim(clamp(swing / SWING));
      chest.localToWorld(bat.position.set(x, y, z));
      bat.quaternion.setFromUnitVectors(downs, aimed.set(a, b, c).normalize().applyQuaternion(env.acting.turn()));
      if (swing > SWING) swing = -1;
    };
    await m.fade(() => {
      env.stand(s, YOU[0], YOU[1], [0.6, -7]);
      env.pose('cBat');
      m.hold(true);
      bowler.at(...at(0.5, 0.1, -7.6), s.yaw);
      m.music('festival', 0.55);
      m.cut({ pos: at(1.5, 2.35, 10.6), look: at(-0.1, 0.45, -4), fov: 42 });
    });
    m.each(batAt);
    m.bed('crowd', 0.6, { rate: 0.35 });
    m.after(() => bowler.at(...at(0.8, 0, -8.2), s.yaw));
    m.line(director, 'I need three big ones. Over the rope, past the fan. Camera’s rolling. Swing as it gets to you!');
    m.keys([['e', 'Swing as it reaches you'], ['lr', 'Choose a side']]);
    await m.wait(1.8);
    let big = 0;
    let runs = 0;

    const v = new THREE.Vector3();
    for (const [i, b] of BALLS.entries()) {
      let t = -1.15 - (b.late || 0);
      let hit = null;
      let press = false;
      let side = 0;
      let aim = 0;
      const vel = new THREE.Vector3();
      const D = b.d;
      m.rig((_, tt) => ({ pos: at(1.5, 2.35, 10.6 - Math.min(0.6, tt * 0.1)), look: at(hit && hit.p > 0.35 ? clamp(aim * 4, -5, 5) : 0.5, hit && hit.p > 0.35 ? 1.9 : -0.5, -4), fov: 42 }));
      m.action('Swing!', 'e', () => (press = true));
      m.key(' ', () => (press = true));
      const from = [0.35, 2.0, -7.0];
      const bz = 0.6; // (where it bounces)
      const path = (u) => {
        const z = mix(from[2], 5.0, u);
        const k = (bz - from[2]) / (5.0 - from[2]);
        const y = u < k ? mix(from[1], 0.2, (u / k) ** 1.7) + Math.sin((u / k) * Math.PI) * (b.up || 0.1) : 0.2 + Math.sin(((u - k) / (1 - k)) * 1.7) * 0.85;
        return [mix(from[0], b.x, u), y, z];
      };
      await m.until((dt) => {
        t += dt;
        side = m.axis().x || side;
        bowler.act = t < -0.42 ? 'walk' : t < 0.45 ? 'cBowl' : 'idle';
        bowler.p.u = clamp(0.5 + t / 0.88);
        bowler.speed = 5;
        bowler.root.position.set(...at(0.5, 0.1, t < 0 ? -9.8 + (1.2 + t) * 1.7 : -7.7));
        if (press && swing < 0 && t > -0.3) {
          // (the pose is at the ball, not at the back of its lift, when the key goes down)
          swing = SWING * 0.36;
          env.acting.do('cBat', SWING, true);
          env.acting.one.t0 -= swing;
          const off = t - D;
          const p = clamp(1 - (Math.abs(off) - 0.045) / (0.19 * m.more('eye', 0.07)));
          hit = { p: Math.abs(off) < 0.24 ? p : 0, off };
          m.sfx('whoosh');
          if (hit.p > 0) {
            aim = clamp(side * 0.8 + off * -3 + (Math.sin(i * 7) * 0.2), -1.2, 1.2);
            const pw = 8 + p * 17;
            const [ax, az] = [Math.sin(aim), -Math.cos(aim)];
            const c = Math.cos(s.yaw);
            const q = Math.sin(s.yaw);
            vel.set((ax * c + az * q) * pw, 3 + p * 10, (-ax * q + az * c) * pw);
            m.sfx('bat', { k: p });
            m.rumble(0.9, 140);
            if (p > 0.6) m.slow(0.25, 0.5);
          }
        }
        press = false;
        if (hit?.p > 0) {
          vel.y -= 12 * dt;
          ball.position.addScaledVector(vel, dt);
          if (ball.position.y < s.y + 0.2) (ball.position.y = s.y + 0.2), (vel.y *= -0.4), (vel.x *= 0.7), (vel.z *= 0.7);
          return t > D + (hit.p > 0.4 ? 1.9 : 1.1);
        }
        if (t < 0) v.copy(bowler.root.position), ball.position.set(v.x, v.y + 1.6 + Math.max(0, t + 0.2) * 2, v.z);
        else ball.position.set(...at(...path(t / D)));
        ball.rotation.x += dt * 20;
        m.hud({ big: `${big} of 3`, goal: `${b.n} · ball ${i + 1} of ${BALLS.length}`, meters: [] });
        return t > D + 0.55;
      });
      const p = hit?.p || 0;
      const got = p > 0.72 ? 6 : p > 0.42 ? 4 : p > 0 ? 1 : 0;
      runs += got;

      if (got >= 4) big++;
      m.word(got === 6 ? 'SIX!' : got === 4 ? 'Four!' : got ? 'A nudge' : hit ? 'Swing and a miss' : 'Leave it. Bold', got >= 4);
      for (const c of crowd.list) c.mood = got >= 4 ? 1 : 0;
      m.sfx(got >= 4 ? 'crowd' : got ? 'clap' : 'aww', { k: got === 6 ? 1 : 0.7 });
      if (got === 6) C.confetti(...((q) => [q[0], q[2]])(at(0, 0, -11)), '#ffcf4a', 40, s.y + 5);
      if (!got && i % 2) m.line(bowler, ['It’s the red one. You hit the red one.', 'I can bowl underarm. If that’s better. Emotionally.', 'My nephew hit that. He’s four.'][(i >> 1) % 3]);
      m.action(null);
      await m.wait(got >= 4 ? 0.8 : 0.45);
      if (big >= 3 && i >= 4) break;
    }
    m.key(' ', null);
    m.hud(null);
    bat.visible = false;
    env.pose(null);
    for (const c of crowd.list) c.mood = 0;
    m.cut({ pos: at(3.0, 1.75, 9.6), look: at(4.6, 1.55, 7.4), fov: 36 });
    director.act = big >= 3 ? 'cheer' : 'think';
    await m.say(director, big >= 3 ? 'That’s the ad! That’s the whole ad! Get it to the edit. No, further. Across the city. Yes, now.' : 'I can cut round it. I can cut round most of it. Get it to the edit suite, across the city. Go!');

    // ---------- the tape ----------
    const L = env.line(['ce', 'farms', 'films', 'razorpay']);
    const long = L.at(-1).s;
    const road = (q) => L[Math.max(0, L.findIndex((p) => p.s >= clamp(q, 0, long)))];
    let bike = null;
    const clocks = [];
    const heaps = [];
    m.after(() => env.mounted() === bike && env.off());
    await m.fade(() => {
      bike = env.mount('moto', road(14));
      m.hold(false);
      m.free();
      m.sky(1, 'dusk', 0.2);
      m.music('race', 0.95);
      ball.visible = false;
      for (let i = 0; i < 11; i++) {
        const p = road(70 + ((long - 130) * i) / 10);
        const e = [1, -1, 0, -1, 1][i % 5] * 2.6;
        const g = new Model().use('gloss').cyl(0.75, 0.75, 0.16, 0, 0, 0, '#58f0a0', [Math.PI / 2, 0, 0], 30).cyl(0.6, 0.6, 0.18, 0, 0, 0, '#fff6ea', [Math.PI / 2, 0, 0], 30).box(0.09, 0.42, 0.22, 0, 0.17, 0, '#1d102a').box(0.34, 0.09, 0.22, 0.14, 0, 0, '#1d102a').done();
        g.position.set(p.x + Math.cos(p.h) * e, p.y + 1.25, p.z - Math.sin(p.h) * e);
        m.add(g);
        clocks.push(g);
      }
      for (let i = 0; i < 6; i++) {
        const p = road(105 + ((long - 190) * i) / 5);
        const e = [-1, 1, 1, -1, 0, 1][i] * 2.7;
        const g = new Model();
        for (let k = 0; k < 9; k++) g.box(0.85, 0.62, 0.62, ((k % 4) - 1.5) * 0.9 + (k > 6 ? 0.9 : 0), 0.32 + (k > 3 ? 0.64 : 0) + (k > 6 ? 0.64 : 0), 0, k % 2 ? '#c98f55' : '#d9a468', [0, (k % 3) * 0.1, 0]);
        const o = g.done();
        o.position.set(p.x + Math.cos(p.h) * e, p.y, p.z - Math.sin(p.h) * e);
        o.rotation.y = p.h;
        m.add(o);
        heaps.push(o);
      }
    });
    const T0 = 38 * m.more('nerve', 0.05);
    let left = T0;
    let clk = 0;
    let warned = 0;
    m.line(producer, 'Edited! Ten seconds exactly! They’re walking out to the middle! WHERE ARE YOU!');
    let along = 14;
    m.keys([['move', 'Ride'], ['shift', 'Boost'], ['space', 'Handbrake']]);
    const S0 = long - 16;
    await m.until((dt) => {
      left -= dt;
      const P = env.pos;
      m.remount(bike, road(along));
      let bd = 1e9;
      for (const p of L) {
        if (Math.abs(p.s - along) > 70) continue;
        const d = Math.hypot(p.x - P.x, p.z - P.z);
        if (d < bd) (bd = d), (along = p.s);
      }
      for (const g of clocks) {
        if (!g.visible) continue;
        g.rotation.y = m.t * 2.6;
        if (Math.hypot(g.position.x - P.x, g.position.z - P.z) < 2.3) (g.visible = false), (left += 2), clk++, m.word('+2 seconds'), m.sfx('collect', { n: clk });
      }
      for (const g of heaps) {
        if (!g.visible || Math.hypot(g.position.x - P.x, g.position.z - P.z) > 2.5) continue;
        g.visible = false;
        const h = env.heading();
        C.smash.planks(20, g.position, Math.sin(h) * 11, Math.cos(h) * 11, undefined, 0.8, { up: 5, spread: 4, wide: 1.8, h: 1.8 });
        m.sfx('wood');
        m.rumble(1, 200);
        m.line(caller('Somebody on the pavement', '#c9ccd6', 0.8, 0.3), ['My boxes!', 'I’d just stacked those!', 'There’s a ROAD! Oh, you’re on it.'][heaps.indexOf(g) % 3]);
      }
      const p = road(along + 20);
      env.arrow(p);
      if (left < 16 && !warned) (warned = 1), m.line(producer, 'He’s got the coin! He’s got the coin in his hand!');
      if (left < 6 && warned === 1) (warned = 2), m.line(captain, 'I’ll… I’ll tie my shoelaces. Slowly.');
      m.hud({ time: left, goal: `The van, ${Math.round(long - along)} m`, meters: [{ name: 'Tape', v: along / long, color: '#58f0a0' }] });
      return along >= S0 || left < -20;
    });
    env.arrow(null);
    const spare = left;
    const madeIt = along >= S0;

    // ---------- the van ----------
    const RW = 416;
    const RH = 234;
    const to = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(RW, RH, { samples: 2 }));
    m.after(() => to.forEach((q) => q.dispose()));
    const cams = Array.from({ length: 4 }, () => new THREE.PerspectiveCamera(36, RW / RH, 0.3, 260));
    const Y = 74;
    const room = m.add(new THREE.Group());
    room.position.set(s.x, s.y + Y, s.z);
    const basic = (o) => ((o = new THREE.MeshBasicMaterial({ fog: false, ...o })), (o.userData.looked = true), o);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 12), basic({ color: '#1e1030', side: THREE.BackSide }));
    room.add(walls);
    const kit = new Model().use('glow').box(9.4, 0.05, 0.04, 0, -2.05, -2.6, '#58f0a0');
    room.add(kit.done(false));
    const deskGeo = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 1.8), basic({ color: '#2a1838' }));
    deskGeo.position.set(0, -2.3, -2.2);
    room.add(deskGeo);
    const order = [2, 0, 3, 1]; // (which camera is on which screen, so you have to look)
    const tiles = order.map((c, i) => {
      const x = (i - 1.5) * 2.36;
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(2.32, 1.36), basic({ color: '#4a3a5e' }));
      edge.position.set(x, -1.12, -3.92);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.215), basic({ map: to[c].texture, toneMapped: true }));
      pic.position.set(x, -1.12, -3.9);
      room.add(edge, pic);
      return { edge, pic, c };
    });
    const main = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.15), basic({ map: to[order[0]].texture, toneMapped: true }));
    main.position.set(0, 1.35, -3.9);
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.35), basic({ color: '#ff3b4e' }));
    rim.position.set(0, 1.35, -3.93);
    room.add(main, rim);
    // the van itself: racks, faders, a mug, two people who've done this a thousand times, and the clock
    const block = (w, h, d, x, y, z, color, geo) => {
      const o = new THREE.Mesh(geo || new THREE.BoxGeometry(w, h, d), basic({ color }));
      o.position.set(x, y, z);
      room.add(o);
      return o;
    };
    const lamps = new Model().use('glow');
    for (const e of [-1, 1]) {
      block(1.7, 6, 1.2, e * 5.4, 0.2, -3.0, '#2c1c46').rotation.y = -e * 0.42;
      for (let i = 0; i < 9; i++) for (let k = 0; k < 7; k++) if ((i * 5 + k * 3) % 4) lamps.box(0.09, 0.045, 0.03, e * (4.72 + k * 0.145), 2.6 - i * 0.44, -2.61 + k * 0.065, (i * k) % 5 === 0 ? '#ff4f9e' : (i + k) % 3 ? '#2a7f62' : '#c98a2a', [0, -e * 0.42, 0], 0);
    }
    for (let i = 0; i < 22; i++) for (let k = 0; k < 2; k++) lamps.box(0.17, 0.05, 0.13, -3.15 + i * 0.3, -2.13, -2.3 + k * 0.24, i % 7 === 3 ? '#ff3b4e' : i % 5 === 1 ? '#ffb02e' : k ? '#35708c' : '#6a4a8c', undefined, 0.01);
    for (let i = 0; i < 9; i++) block(0.03, 0.02, 0.44, -1.6 + i * 0.4, -2.14, -1.68, '#0d0714'), block(0.13, 0.08, 0.09, -1.6 + i * 0.4, -2.1, -1.83 + ((i * 7) % 5) * 0.075, '#fff1dc');
    room.add(lamps.done(false));
    block(0, 0, 0, 3.75, -1.98, -1.75, '#e2407a', new THREE.CylinderGeometry(0.13, 0.11, 0.3, 18));
    const crew = [-1, 1].map((e) => {
      const p = new THREE.Group();
      const add = (geo, color, x, y, z) => ((geo = new THREE.Mesh(geo, basic({ color }))), geo.position.set(x, y, z), p.add(geo), geo);
      add(new THREE.CapsuleGeometry(0.42, 0.5, 6, 16), e < 0 ? '#5a2348' : '#1f4a55', 0, -0.72, 0).scale.set(1.15, 1, 0.7);
      add(new THREE.SphereGeometry(0.25, 20, 14), '#1a0d14', 0, 0.12, 0);
      add(new THREE.TorusGeometry(0.27, 0.035, 8, 22, Math.PI), '#7f748c', 0, 0.12, 0);
      for (const k of [-1, 1]) add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 14).rotateZ(Math.PI / 2), '#7f748c', k * 0.27, 0.1, 0);
      p.position.set(e * 3.2, -1.72, -0.7);
      room.add(p);
      return p;
    });
    let air = 19 * 3600 + 28 * 60 + 22; // (what the clock on the wall says; it's the ad's clock too)
    let hold = air + 82;
    let told = -1;
    const face = canvas(256, 80, () => {});
    const digits = block(1.5, 0.47, 0, 3.86, 2.5, -3.86, '#ffffff', new THREE.PlaneGeometry(1.5, 0.47));
    digits.material.map = face;
    digits.material.needsUpdate = true;
    m.after(() => face.dispose());
    m.each((dt) => {
      if (!room.visible) return;
      crew.forEach((p, i) => ((p.rotation.z = Math.sin(m.t * (1.1 + i * 0.4) + i) * 0.035), (p.rotation.y = Math.sin(m.t * 0.7 + i * 2) * 0.18)));
      air = Math.min(hold, air + dt);
      if (Math.floor(air) === told) return;
      told = Math.floor(air);
      const c = face.image.getContext('2d');
      c.fillStyle = '#0a0510';
      c.fillRect(0, 0, 256, 80);
      c.fillStyle = '#ff5a5f';
      c.font = '800 58px "Bricolage Grotesque", system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText([told / 3600, (told / 60) % 60, told % 60].map((q) => String(Math.floor(q)).padStart(2, '0')).join(':'), 128, 60);
      face.needsUpdate = true;
    });
    const cow = makeCow();
    const dance = actor({ name: 'Dadi', act: 'cheer', seed: 0.7, fem: true, hair: '#e4deda', hairStyle: 'bun', top: '#a56bff', pants: '#f4ecdf' });
    m.add(cow.root);
    m.add(dance.root);
    const coin = m.add(new Model().use('metal').cyl(0.17, 0.17, 0.03, 0, 0, 0, '#ffcf4a', undefined, 24).done());

    let what = '';
    let since = 0;
    const act = (id) => {
      what = id;
      since = 0;
      cow.root.visible = id === 'cow';
      dance.root.visible = id === 'dance';
      coin.visible = id === 'coin';
      ball.visible = id === 'ball';
      captain.act = id === 'coin' ? 'point' : id === 'angry' ? 'angry' : 'idle';
      for (const c of crowd.list) c.mood = id === 'roar' ? 1 : 0;
      const [say, o] = { roar: ['crowd'], cow: ['moo'], coin: ['coin'], dance: ['dhol'], angry: ['mumble', { n: 9, pitch: 0.75, rough: 0.8 }], ball: ['bat', { k: 0.2 }] }[id] || [];
      if (say) m.sfx(say, o);
    };
    captain.at(...at(-1.2, 0.1, -1), s.yaw + 1.2);
    bowler.at(...at(1.3, 0.1, -1), s.yaw - 1.2);
    m.after(() => captain.at(...at(-4.4, 0, 4.8), s.yaw + 0.8));
    // wide, the middle, the stand, the grass
    const eyes = [[[-15, 8, 9], [1, 0.4, -2], 40], [[0.6, 1.9, 4.6], [0, 1.45, -1], 34], [[0.4, 2.8, -4.2], [0, 2.0, -13], 40], [[7.4, 1.1, 1.6], [3.2, 0.5, -4.0], 34]];
    cams.forEach((c, i) => {
      c.position.set(...at(...eyes[i][0]));
      c.lookAt(...at(...eyes[i][1]));
      c.fov = eyes[i][2];
      c.updateProjectionMatrix();
    });
    m.each((dt) => {
      since += dt;
      cow.update(m.t, dt);
      dance.update(m.t, dt);
      const u = (since * 0.55) % 1.2;
      cow.root.position.set(...at(5.6 - since * 0.8, 0.12, -3.8 + Math.sin(since) * 0.3));
      cow.root.rotation.y = s.yaw - Math.PI / 2;
      dance.root.position.set(...at(0.4 + Math.sin(m.t * 4) * 0.5, 0.1 + Math.abs(Math.sin(m.t * 6)) * 0.25, -10.4));
      dance.root.rotation.y = s.yaw + m.t * 3;
      coin.position.set(...at(-0.5, 1.2 + Math.max(0, Math.sin(Math.min(1, u) * Math.PI)) * 0.95, -0.9));
      coin.rotation.x = m.t * 24;
      if (what === 'ball') ball.position.set(...at(5.4 - ((since * 2) % 5), 0.24 + Math.abs(Math.sin(since * 5)) * 0.5, -3.4));
    });
    await m.fade(() => {
      m.hud(null);
      if (env.mounted() === bike) env.off();
      env.stand(s, 8.4, 9.4, [11, 6]);
      m.hold(true);
      m.sky(2, 2, 0);
      m.music('hush', 0);
      act('');
      clocks.concat(heaps).forEach((g) => (g.visible = false));
      m.cut({ pos: at(6.2, 2.1, 12.4), look: at(10.4, 2.2, 6.4), fov: 46 });
    });
    producer.face(at(8.4, 0, 9.4)[0], at(8.4, 0, 9.4)[2]);
    await m.say(producer, !madeIt || spare < 0 ? 'He tied his shoelaces NINE times for you. Get in the van!' : 'You did it! You beautiful maniac! Give me the tape. Get in the van!');
    await m.say(producer, 'Oh, and our vision mixer’s gone home. So you’re cutting the match. Four screens. Give me what I shout for!');
    await m.fade(() => {
      m.rig((_, t) => ({ pos: [s.x + Math.sin(t * 0.4) * 0.07, s.y + Y + 0.1, s.z + 4.2], look: [s.x, s.y + Y + 0.3, s.z - 4], fov: innerWidth < innerHeight ? 78 : 50 }));
      m.screen({ cams, to, n: 0 });
      m.music('grid', 0.8);
      m.bed('machines', 0.7);
      m.bed('crowd', 0.35, { rate: 0.3 });
      env.hide(true);
    });
    m.after(() => env.hide(false));
    const CALLS = [
      ['coin', 1, 'The coin! Coin’s in the air! Give me the coin!'], ['cow', 3, 'There’s a cow on the pitch. THERE’S A COW ON THE PITCH!'], ['roar', 2, 'Listen to that! Show me who’s shouting!'],
      ['ball', 3, 'Who dropped the ball? Follow that ball!'], ['dance', 2, 'Is that somebody’s DADI? Dancing? Get me her!'], ['angry', 1, 'Captain’s arguing with the umpire. Get in there!'],
      ['cow', 3, 'The cow’s back! I love that cow! Give me the cow!'], ['wide', 0, 'Give me everything. The whole ground. Wide!'], ['dance', 2, 'She’s still going! Dadi! DADI!'], ['coin', 1, 'He’s tossing it again! The coin!'],
    ];
    let pressed = -1;
    const show = (i) => {

      main.material.map = to[tiles[i].c].texture;
      tiles.forEach((q, k) => q.edge.material.color.set(k === i ? '#ff3b4e' : '#4a3a5e'));
    };
    show(0);
    m.view(`<div class="cgal">${[1, 2, 3, 4].map((n) => `<button data-i="${n - 1}">${n}</button>`).join('')}</div>`);
    for (const b of document.querySelectorAll('.cgal button')) b.onpointerdown = () => (pressed = +b.dataset.i);
    for (let i = 0; i < 4; i++) m.key(String(i + 1), () => (pressed = i));
    m.keys([['1 2 3 4', 'Cut to that screen']]);
    let cuts = 0;
    let quick = 0;
    await m.wait(0.6);
    for (const [i, [id, cam, say]] of CALLS.entries()) {
      act(id);
      m.line(producer, say, 9);
      pressed = -1;
      let t = 0;
      const lim = (5.0 - i * 0.2) * m.more('eye', 0.06);
      const good = tiles.findIndex((q) => q.c === cam);
      await m.until((dt) => {
        t += dt;
        m.hud({ big: `${cuts} of ${CALLS.length}`, goal: 'Cut to what they’re shouting about', meters: [{ name: 'Before we miss it', v: 1 - t / lim, color: '#ffcf4a' }] });
        if (pressed >= 0) show(pressed), m.sfx('click');
        return pressed >= 0 || t > lim;
      });
      const ok = pressed === good;
      if (ok) cuts++, (quick += 1 - t / lim);
      m.word(ok ? ['Yes!', 'That’s it!', 'Beautiful cut!', 'You’re good at this!'][i % 4] : pressed < 0 ? 'We missed it' : ['Why is that on TV?', 'Not that!', 'My mother’s watching!'][i % 3], ok);
      m.sfx(ok ? 'right' : 'wrong');
      await m.wait(ok ? 0.9 : 0.7);
    }
    for (let i = 0; i < 4; i++) m.key(String(i + 1), null);
    act('coin');
    m.bed('crowd', 0.25, { rate: 0.1 });
    show(tiles.findIndex((q) => q.c === 1));
    m.hud(null);
    m.view(null);
    m.music('hush', 0);
    m.line(producer, 'Here it comes. The hole. Ten seconds. On nought, roll the ad. Not before! Not after! NOUGHT!', 5);
    await m.wait(2.6);
    let sec = 6;
    air = 19.5 * 3600 - 5; // (and now it matters)
    hold = air + 60;
    const roll = await cue(m, { key: ['E', ['e', ' ', 'enter']], label: 'Roll the ad at nought', secs: 5, slack: 0.3, color: '#ff3b4e', tick(u) {
      const n = Math.ceil(5 - u * 5);
      if (n !== sec && n > 0) (sec = n), m.word(String(n), n > 1), m.sfx('beep', { hi: n === 1 });
    } });
    await m.wait(0.5);
    m.view(null);

    // ---------- on air ----------
    m.screen(null);
    m.bed('machines', 0);
    m.bed('crowd', 0.6, { rate: 0.5 });
    room.visible = false;
    act('');
    env.hide(false);
    captain.at(...at(-3.4, 0.1, -3), s.yaw);
    bowler.at(...at(3.2, 0.1, -1.6), s.yaw);
    env.stand(s, YOU[0], YOU[1], [0.6, -7]);
    bat.visible = ball.visible = true;
    env.pose('cBat');
    m.sting('badge');
    m.music('festival', 0.9);
    m.sky(0, 0, 0);
    m.view('<div class="crec is-on"><i></i>On air</div>');
    swing = 0;
    let bt = 0;
    const stop = m.each((dt) => {
      bt += dt;
      const u = clamp(bt / 1.9);
      if (idea.id === 'ball' && bt > 1.9) ball.position.set(...at(7.2 - 0.9, 7.6 + Math.sin(bt * 3) * 0.3, -7.6));
      else ball.position.set(...at(mix(0, 6.3, u), 1 + Math.sin(u * 1.9) * 7.4, mix(4.6, -7.6, u)));
    });
    m.sfx('bat');
    m.cut((_, t) => ({ pos: at(2.2, 1.0, 7.6 - t * 0.3), look: at(-0.2, 1.7 + t * 0.7, 3), fov: 50 }));
    await m.wait(1.9);
    m.cut((_, t) => ({ pos: at(3.4 - t * 0.3, 1.0, -3.4), look: at(6.8, 5.0, -8.6), fov: 56 }));
    blow = 34;
    m.sfx('whoosh');
    await m.wait(1.7);
    m.sfx('crowd');
    if (idea.id === 'blow') {
      let bb = 0;
      m.each((dt) => {
        bb += dt;
        for (const [k, a] of [captain, bowler, director].entries()) {
          a.act = 'fall';
          const q = Math.min(3.5, Math.max(0, bb - k * 0.25));
          a.root.position.set(...at(3 - k * 2.4 - q * 4.2, 0.3 + Math.sin(Math.min(1, q / 1.4) * Math.PI) * 4 + (k ? 0.4 : 0), -4 + k * 2 + q * 2.4));
          a.root.rotation.set(q * 3, q * 2, 0);
        }
      });
      m.after(() => [captain, bowler, director].forEach((a) => (a.root.rotation.set(0, a.yaw, 0), (a.act = a.was))));
    } else for (let i = 0; i < 5; i++) C.confetti(...((q) => [q[0], q[2]])(at(4 - i * 2.5, 0, -6 + i)), idea.id === 'paper' ? '#ffffff' : ['#ffcf4a', '#35c7d6'][i % 2], idea.id === 'paper' ? 60 : 24, s.y + 4);
    if (idea.id === 'paper') (director.act = 'cheer'), director.at(...at(2.4, 0.1, -5), s.yaw);
    crowd.list.forEach((c) => (c.mood = 1));
    m.cut((_, t) => ({ pos: at(-7.5, 1.7, 1.5 + t * 0.25), look: at(3.4, 3.2 + (idea.id === 'ball' ? 1.4 : 0), -6.4), fov: 56 }));
    await m.wait(3.0);
    m.view(`<div class="crec is-on"><i></i>On air</div><div class="ctitle"><h2>Hawa-Hawai Fans</h2><p>${words.name}</p></div>`);
    await m.wait(3.0);
    m.view(null);
    stop();
    blow = 5;
    director.home();
    director.at(...at(4.6, 0, 7.4), s.yaw - 0.9);
    await m.fade(() => {
      bat.visible = ball.visible = false;
      env.stand(s, 5.6, 8.8, [6.2, 5.8]);
      m.sky(2, 2, 0);
      m.cut({ pos: at(5.2, 1.75, 9.9), look: at(7.1, 1.55, 5.7), fov: 34 });
    });
    producer.act = 'cheer';
    await m.say(producer, roll > 0.6 ? 'On the nose. ON THE NOSE. My mother just rang. She wants a fan.' : roll ? 'A hair off. The country saw half a second of my sandwich. Nobody died.' : 'We showed eleven seconds of a car park. But THEN it was brilliant.');

    const time = madeIt ? clamp(0.55 + spare / 20) : 0.15;
    const score = Math.min(1, big / 3) * 0.24 + time * 0.22 + (cuts / CALLS.length) * 0.26 + roll * 0.16 + words.k * 0.12;
    const stars = score >= 0.74 ? 3 : score >= 0.5 ? 2 : score >= 0.26 ? 1 : 0;
    m.music('walk:razorpay:2', 0.5);
    m.cut((u, t) => ({ pos: at(-1 + Math.sin(t * 0.09) * 2, 2.6, 12.6), look: at(8.4, 2.6, -2), fov: 52 }));
    return m.done({
      stars, title: `“${words.name}”`,
      text: ['It went out. Some of it, to some people.', 'Ten seconds. Eight of them good.', 'Nobody went to make tea. That’s the whole job.', 'The match was dull. Everyone’s talking about the fan.'][stars],
      rows: [
        ['Big hits for the camera', `${big}, and ${runs} runs`, big >= 3, 'Swing as the ball reaches the bat, not as it leaves the hand.'],
        ['The tape', !madeIt ? 'Came by post' : spare > 0 ? `${Math.round(spare)} seconds to spare` : 'After nine shoelaces', madeIt && spare > 0, 'Collect the green clocks. Each one buys two seconds.'],
        ['Cuts they were shouting for', `${cuts} of ${CALLS.length}`, cuts >= 8, 'Learn which screen is which before he starts shouting.'],
        ['Rolled the ad', roll > 0.85 ? 'At nought' : roll > 0 ? 'Nearly at nought' : 'Not at nought', roll > 0.6, 'Roll the ad exactly on nought.'],
        ['The last line', words.k > 0.8 ? 'They’re saying it already' : 'It’s on the box, too', words.k > 0.8, 'The last line should be something a person would say.'],
      ],
      real: { slug: 't20', img: env.img('t20'), say: '81 TV films, on air through a real tournament', title: 'Start-Up Champions' },
    });
  },
};
