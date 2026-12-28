// Always On: a night on the social desk. Give the brand a voice, then run after whatever the city is laughing
// at with a phone in your hand; catch it at its best moment, say the right thing, let the wrong one go; answer
// for it in the comments; and end in a dance the whole street knows.
import * as THREE from 'three';
import { floorAt } from '../phys.js';
import { mix } from './kit.js';
import { Model } from './model.js';
import { makeCow } from './animals.js';
import { actor, spot } from './sets.js';
import { Crowd, pin, places, clamp, dress, poster } from './tools.js';

const VOICES = [
  { id: 0, name: 'The cheeky friend', text: 'Texts in the middle of your meeting. You reply.', color: '#ff4f9e', say: 'Cheeky. Good. Cheeky gets replies. Cheeky also gets lawyers, so, you know. Balance.' },
  { id: 1, name: 'The very serious scientist', text: 'Facts about fizz. Some are even true.', color: '#35c7d6', say: 'A scientist. About a lemon drink. I’m already laughing and nobody has said anything.' },
  { id: 2, name: 'The film star', text: 'Everything is the greatest scene of its life.', color: '#ffcf4a', say: 'A drama queen in a bottle. Fine. Nobody break character. Ever.' },
];
const TRENDS = [
  { id: 'dosa', name: 'Dosa, twelve feet up', cry: 'A man on the corner just threw a dosa over a lamp post! Go, go!', tip: 'Snap it at the top',
    caps: ['Your crush’s reply is also up in the air. Jhatka Soda.', 'Observe: crisp disc, zero wind, perfect fizz. Jhatka Soda.', 'It rose. It fell. It never forgot her. Jhatka Soda.'] },
  { id: 'dadi', name: 'Dadi on a skateboard', cry: 'Dadi. Skateboard. Pink helmet. That is all I know. RUN.', tip: 'Snap her in the air',
    caps: ['Dadi has better balance than your bank account.', 'Subject, 74, produces 2.1 metres of lift. Remarkable.', 'They told her to sit down. She sat… on the wind.'] },
  { id: 'fall', name: 'A cart has tipped over', cry: 'Everyone’s filming something by the road. It’s huge. I don’t know what it is!', hard: true },
  { id: 'cow', name: 'A cow in sunglasses', cry: 'There’s a cow in sunglasses and she is NODDING. To the BEAT.', tip: 'Snap when she looks up',
    caps: ['She’s seen your playlist. She’s being kind.', 'Four stomachs. One mood. Fizz detected in all of them.', 'The sun looked away first. Jhatka Soda.'] },
  { id: 'auto', name: 'Dancing on his auto', cry: 'Last one! An auto driver, on the roof of his auto, and he can really dance!', tip: 'Snap with his arms up',
    caps: ['Meter’s off. He’s very much on.', 'Kinetic energy: yes. Destination: unknown.', 'The city was his stage. The roof… was his roof.'] },
];
const COMMENTS = [
  { who: 'angry_uncle_57', q: 'In MY day a drink was a DRINK. Not a cow!!', a: ['Delete it', 'Uncle, she’s asking for you too. One bottle?', 'Actually, cows are very popular now, sir'], pts: [0, 1, 0.3], re: ['It’s back. He’s posted it four more times.', 'He’s sent a selfie. With a bottle. He’s smiling, I think.', 'He has replied with nine paragraphs.'] },
  { who: 'meera.k', q: 'My bottle came broken and nobody answers the phone.', a: ['Haha, now THAT’S a fizz', 'Copy, paste: “We value your feedback”', 'That’s on us. A new one’s coming today, I’ll check it myself'], pts: [0, 0.2, 1], re: ['Oh no. Oh no no. Screenshots. SCREENSHOTS.', 'She’s replied “do you, though”. It has more likes than us.', 'She’s come back to say thank you. In public. Gold.'] },
  { who: 'a_rival_cola', q: 'cute dance. who are you again?', a: ['The one they’re all dancing to', 'Call our lawyer', 'Say nothing. Cry a little'], pts: [1, 0, 0.4], re: ['The whole feed has gone “OOOOH”.', 'You’ve lawyered an emoji fight. We’re the joke now.', 'Dignified. Damp, but dignified.'] },
];
const STEPS = { w: ['↑', 'dUp'], a: ['←', 'dLeft'], s: ['↓', 'dDown'], d: ['→', 'dRight'] };

function build(id, m, p, face) {
  const g = new THREE.Group();
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = face;
  m.add(g);
  const who = (o, x = 0, y = 0, z = 0, yaw = 0) => {
    const a = actor(o);
    a.root.position.set(x, y, z);
    a.root.rotation.y = yaw;
    g.add(a.root);
    return a;
  };
  const T = { g, ready: 0, aim: new THREE.Vector3(), high: 1.6 };
  if (id === 'dosa') {
    const s = new Model().box(1.9, 0.9, 0.9, 0, 0.45, 0.9, '#1f8f8a').box(2.0, 0.07, 1, 0, 0.93, 0.9, '#d9dbe2').cyl(0.5, 0.5, 0.05, 0, 0.99, 0.9, '#2b2b33');
    for (let i = 0; i < 6; i++) s.box(0.36, 0.04, 1.5, -0.9 + i * 0.36, 2.65, 0.7, i % 2 ? '#fff4e2' : '#ff7a3c');
    for (const e of [-1, 1]) s.cyl(0.03, 0.03, 2.6, e * 1.05, 1.3, 0.1, '#6b4128');
    g.add(s.done());
    const a = who({ name: 'Dosa man', fem: false, act: 'cheer', seed: 0.42, top: '#fff0df', pants: '#1f8f8a', beard: true }, 0, 0, 0.05);
    const d = new Model().cyl(0.62, 0.62, 0.035, 0, 0, 0, '#e8a94c', undefined, 26).ring(0.5, 0.03, 0, 0.02, 0, '#b9752c', [Math.PI / 2, 0, 0]).ball(0.12, 0.1, 0.02, 0, '#c98538', [1, 0.2, 1]).done();
    g.add(d);
    T.high = 2.6;
    T.update = (t, dt) => {
      const u = (t * 0.42) % 1;
      const up = u < 0.72 ? Math.sin((u / 0.72) * Math.PI) : 0;
      d.position.set(0, 1.05 + up * 4.4, 0.9 - up * 0.2);
      d.rotation.set(up * 9, t, up * 3);
      a.act = u < 0.72 ? 'cheer' : 'gavel';
      a.update(t, dt);
      T.ready = up ** 3;
      T.aim.set(0, mix(1.7, 1.05 + up * 4.4, 0.55), 0.6);
    };
  } else if (id === 'dadi') {
    const r = new Model();
    for (const e of [-1, 1]) r.cut([[0, 0], [2.2, 0], [2.2, 1.15], [1.5, 0.5], [0.8, 0.14]].map(([x, y]) => [x * e, y]), 1.8, e * 2.2, 0, -0.9, '#e0a06c');
    g.add(r.done());
    const a = who({ name: 'Dadi', act: 'scoot', seed: 0.7, fem: true, hair: '#e4deda', hairStyle: 'bun', top: '#a56bff', pants: '#f4ecdf' });
    const b = new Model().box(0.95, 0.05, 0.26, 0, 0.13, 0, '#ff4f9e', undefined, 0.02);
    for (const x of [-0.32, 0.32]) for (const z of [-0.1, 0.1]) b.cyl(0.055, 0.055, 0.05, x, 0.06, z, '#ffcf4a', [Math.PI / 2, 0, 0]);
    const board = b.done();
    const hat = new Model().use('gloss').ball(0.18, 0, 0, 0, '#ff4f9e', [1, 0.8, 1.15]).done();
    g.add(board, hat);
    T.update = (t, dt) => {
      const x = Math.sin(t * 1.25) * 4.7;
      const v = Math.cos(t * 1.25);
      const y = Math.abs(x) > 2.4 ? ((Math.abs(x) - 2.4) / 2.0) ** 1.5 * 1.3 : 0;
      a.root.position.set(x, y + 0.14, 0);
      a.root.rotation.set(0, v > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      board.position.set(x, y, 0);
      board.rotation.z = Math.abs(x) > 2.4 ? Math.sign(x) * 0.6 : 0;
      a.update(t, dt);
      hat.position.set(x, y + 1.72, 0);
      T.ready = clamp((y - 0.35) / 1.0);
      T.aim.set(x, y + 1.0, 0);
    };
  } else if (id === 'cow') {
    const c = makeCow();
    g.add(c.root);
    const s = new Model().use('gloss');
    for (const e of [-1, 1]) s.ball(0.12, e * 0.13, 0.1, 0.3, '#160d18', [1.1, 0.85, 0.5]);
    s.box(0.56, 0.05, 0.04, 0, 0.17, 0.34, '#ffcf4a');
    c.root.children.at(-1).add(s.done());
    const box = new Model().box(1.1, 0.7, 0.4, 1.7, 0.36, 0.4, '#2b2b45').use('glow').ring(0.2, 0.05, 1.42, 0.4, 0.62, '#ff4f9e').ring(0.2, 0.05, 1.98, 0.4, 0.62, '#35f0ff').done();
    g.add(box);
    const h = c.root.children.at(-1);
    T.update = (t) => {
      c.update(t);
      const b = Math.sin(t * 4.2);
      const up = Math.max(0, Math.sin(t * 1.05)) ** 6;
      h.rotation.set(0.25 + b * 0.16 - up * 0.75, 0, 0);
      c.root.position.y = Math.abs(b) * 0.05;
      box.scale.setScalar(1 + Math.max(0, b) * 0.05);
      T.ready = up;
      T.aim.set(0, 1.5 + up * 0.25, 1.15);
    };
  } else if (id === 'auto') {
    const a = new Model();
    a.box(1.4, 0.75, 2.5, 0, 0.65, -0.1, '#2fc48a', undefined, 0.16).box(1.36, 0.1, 2.1, 0, 1.86, -0.25, '#ffcf4a', undefined, 0.05).cyl(0.55, 0.5, 0.7, 0, 0.62, 1.2, '#2fc48a', [0.3, 0, 0]);
    for (const x of [-0.62, 0.62]) for (const z of [-1.2, 0.75]) a.box(0.07, 1.1, 0.07, x, 1.35, z, '#ffcf4a');
    a.box(1.3, 0.8, 0.06, 0, 1.42, 0.8, '#bfe4ea').cyl(0.27, 0.27, 0.14, 0, 0.27, 1.45, '#1b1b22', [0, 0, 1.57]);
    for (const x of [-0.65, 0.65]) a.cyl(0.29, 0.29, 0.16, x, 0.29, -0.95, '#1b1b22', [0, 0, 1.57]);
    a.use('glow').ball(0.1, 0, 0.95, 1.62, '#fff2c0');
    const body = a.done();
    g.add(body);
    const d = who({ name: 'Auto driver', fem: false, act: 'cheer', seed: 0.86, top: '#c8a06a', pants: '#c8a06a', beard: true }, 0, 1.92, -0.2);
    T.high = 2.9;
    T.update = (t, dt) => {
      const k = Math.floor(t * 0.7) % 3;
      const u = (t * 0.7) % 1;
      d.act = k === 2 ? 'cheer' : k ? 'wave' : 'point';
      d.root.position.set(Math.sin(t * 4.4) * 0.3, 1.92 + Math.abs(Math.sin(t * 4.4)) * (k === 2 ? 0.45 : 0.12), -0.2);
      d.root.rotation.y = k === 1 ? t * 5 : Math.sin(t * 2.2) * 0.5;
      d.update(t, dt);
      body.rotation.z = Math.sin(t * 4.4) * 0.03;
      T.ready = k === 2 ? clamp(Math.sin(u * Math.PI) * 1.6) : 0;
      T.aim.set(0, 2.9, -0.2);
    };
  } else {
    const c = new Model().box(1.9, 0.12, 1.1, 0, 0.55, 0, '#8a5a34', [0, 0, 0.55]).box(1.9, 0.5, 0.06, 0.05, 0.8, 0.55, '#2fa3a8', [0, 0, 0.55]).box(1.9, 0.5, 0.06, 0.05, 0.8, -0.55, '#2fa3a8', [0, 0, 0.55]);
    for (const z of [-0.6, 0.6]) c.ring(0.36, 0.05, 0.72, 0.4, z, '#2b1c1c').ring(0.36, 0.05, -0.75, 1.0, z, '#2b1c1c');
    g.add(c.done());
    const f = Array.from({ length: 16 }, (_, i) => {
      const b = new Model().ball(0.13, 0, 0, 0, i % 2 ? '#ff8a1e' : '#ffb02e', 1, undefined, 12).done();
      b.position.set(-1.6 + Math.sin(i * 2.4) * 1.5, 0.13, 1.0 + Math.cos(i * 2.4) * 1.3);
      g.add(b);
      return b;
    });
    const a = who({ name: 'Fruit seller', fem: false, color: '#ffb02e', voice: 0.85, act: 'think', seed: 0.35, top: '#fff0df', pants: '#3a4a6a', beard: true }, -0.3, 0, 1.0, 0.4);
    T.seller = a;
    T.fruit = f;
    T.update = (t, dt) => {
      a.update(t, dt);
      if (T.up) f.forEach((b, i) => b.position.lerp(new THREE.Vector3(-0.7 + (i % 4) * 0.4, 0.95 + Math.floor(i / 8) * 0.2, -0.3 + (Math.floor(i / 4) % 2) * 0.35), Math.min(1, dt * 3)));
      if (T.up) g.children[0].rotation.z += (-0.5 - g.children[0].rotation.z) * Math.min(1, dt * 3);
      T.aim.set(-0.5, 1.0, 0.8);
    };
  }
  return T;
}

export const always = {
  id: 'always', name: 'Always On', kind: 'Social campaign', thing: 'social campaign', skills: ['charm', 'eye'], color: '#ff4f9e', set: 'always',
  line: 'One night on the social desk for Jhatka Soda: chase what’s trending through the streets with your phone, then survive the comments.',
  async play(m) {
    const { env, C, state } = m;
    const S = env.sets.always;
    const { s, who } = S;
    const { lead, creator, manager } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    m.after(() => (Object.values(who).forEach((a) => a.home()), (S.speed = 0.05)));
    dress(m, poster({ bg: '#ffe14d', ink: '#1d102a', hot: '#c4246a', name: 'Jhatka|Soda', line: 'Lemon. Very awake.', art(c, r) {
      c.fillStyle = '#58c05a';
      c.beginPath(), c.arc(0, 0, r * 1.15, 0, 7), c.fill();
      c.fillStyle = '#fff6d8';
      c.beginPath(), c.arc(0, 0, r, 0, 7), c.fill();
      c.fillStyle = '#ffc21f';
      for (let i = 0; i < 8; i++) c.beginPath(), c.moveTo(0, 0), c.arc(0, 0, r * 0.88, i * 0.785 + 0.07, i * 0.785 + 0.71), c.fill();
      c.fillStyle = '#c4246a';
      c.beginPath(), c.moveTo(r * 0.25, -r * 0.9), c.lineTo(-r * 0.42, r * 0.14), c.lineTo(-r * 0.02, r * 0.14), c.lineTo(-r * 0.25, r * 0.9), c.lineTo(r * 0.44, -r * 0.2), c.lineTo(r * 0.04, -r * 0.2), c.fill();
    } }));

    // ---------- the desk that never closes ----------
    await m.fade(() => {
      env.stand(s, 0.9, 4.0, [-1.4, 2.2]);
      const [px, , pz] = at(0.9, 0, 4.0);
      lead.face(px, pz);
      m.sky(1, 1, 0);
      m.music('walk:social:1', 0.45);
      m.cut({ pos: at(-7, 1.2, 6), look: at(0, 4.4, -5), fov: 52 });
    });
    m.pan({ pos: at(-7.5, 1.1, 6.6), look: at(-1, 5.6, -5), fov: 56 }, { pos: at(5.6, 2.2, 5.8), look: at(-0.4, 3.0, -3), fov: 50 }, 7);
    await m.wait(1.0);
    await m.say(lead, 'Everybody in the city is asleep. The feed isn’t. The feed has never slept. I’ve asked it.');
    m.cut({ pos: at(1.2, 1.9, 0.6), look: at(0, 1.62, -1.6), fov: 38 });
    await m.say(manager, 'We posted a bottle on a table. It has three likes. Two of them are my mum.');
    m.cut({ pos: at(0.6, 1.95, 4.7), look: at(-1.35, 1.75, 2.2), fov: 38 });
    await m.say(lead, 'This is Jhatka Soda. Lemon. Fizzy. Has the personality of a wet towel. If it were a person… who is it?');
    m.pan({ pos: at(-2.8, 2.3, 5.8), look: at(0.4, 0.75, -1.4), fov: 48 }, { pos: at(2.6, 2.3, 5.8), look: at(0.2, 0.75, -1.4), fov: 48 }, 40);
    const voice = VOICES[await m.pick({ who: lead, q: 'Before you post a single thing: whose voice is it?', options: VOICES })];
    m.cut({ pos: at(0.6, 1.95, 4.7), look: at(-1.35, 1.75, 2.2), fov: 36 });
    await m.say(lead, voice.say);
    m.pan({ pos: at(2.4, 1.6, 7.2), look: at(5.0, 1.35, 5.4), fov: 38 }, { pos: at(2.9, 1.6, 7.0), look: at(5.0, 1.35, 5.4), fov: 32 }, 5);
    creator.act = 'phone';
    await m.say(creator, 'Oh! OH! Something’s going off outside. Several somethings. Phone! Take the phone! They don’t last!');

    // ---------- out into it ----------
    S.speed = 0.35;
    const P = env.pos;
    const around = places(s.x, s.z, s.y, 26, 82, TRENDS.length, { r: 3.0, apart: 34, from: 1.1 });
    // round the neighbourhood, not back and forth across it
    around.sort((a, b) => Math.atan2(a.x - s.x, a.z - s.z) - Math.atan2(b.x - s.x, b.z - s.z));
    const crowd = new Crowd(m, 64);
    const list = TRENDS.map((d, i) => {
      const p = around[i % around.length];
      const face = Math.atan2(s.x - p.x, s.z - p.z);
      const T = build(d.id, m, p, face);
      for (let k = 0; k < 7; k++) {
        const a = face + 1.0 + (k / 6) * 4.3;
        const x = p.x + Math.sin(a) * (d.id === 'dadi' ? 6.6 : 4.4);
        const z = p.z + Math.cos(a) * (d.id === 'dadi' ? 5 : 4.4);
        crowd.put(x, floorAt(x, z, p.y + 1.5, 1), z, a + Math.PI, { mood: d.hard ? 0 : k % 2 });
      }
      return { ...d, ...p, face, T, clip: 0 };
    });
    m.each((dt) => {
      for (const q of list) {
        q.T.g.visible = Math.hypot(q.x - P.x, q.z - P.z) < 150;
        if (q.T.g.visible) q.T.update(m.t, dt);
      }
      crowd.update(m.t, dt);
    });
    const light = pin(m, '#ff4f9e');
    m.free();
    m.keys([['move', 'Walk'], ['shift', 'Run'], ['e', 'Phone out']]);
    m.music('race', 0.55);
    let fans = 312;
    let shown = fans;
    let kind = false;
    let onVoice = 0;
    let filmed = 0;
    let best = 0;
    const count = (n) => (n > 9999 ? `${(n / 1000).toFixed(0)}K` : n.toLocaleString('en-IN'));
    const gain = (n) => {
      fans += n;
      const [x, , z] = [P.x, 0, P.z];
      C.confetti(x, z, '#ff4f9e', 26, P.y + 2.4);
    };
    m.each((dt) => (shown += (fans - shown) * Math.min(1, dt * 4)));

    for (const [i, q] of list.entries()) {
      let left = (24 + Math.hypot(q.x - P.x, q.z - P.z) / 6.2) * m.more('nerve', 0.05);
      const T0 = left;
      m.line(lead, q.cry);
      light.at(q, 5.4);
      let go = false;
      await m.until((dt) => {
        left -= dt;
        light.update(m.t);
        const d = Math.hypot(q.x - P.x, q.z - P.z);
        const h = Math.atan2(q.x - P.x, q.z - P.z);
        env.arrow(d > 14 ? { x: P.x + Math.sin(h) * 3, y: P.y, z: P.z + Math.cos(h) * 3, h } : null);
        m.hud({ time: left, goal: `${q.name}, ${Math.round(d)} m`, meters: [{ name: `${count(shown)} followers`, v: Math.min(1, Math.log10(shown / 100) / 4), color: '#ff4f9e' }] });
        if (d < 8.5) m.action(q.hard ? 'What’s going on?' : 'Phone out!', 'e', () => (go = true));
        else m.action(null);
        return go || left <= 0;
      });
      m.action(null);
      env.arrow(null);
      if (!go) {
        m.word('Too late!', false);
        m.sfx('wrong');
        continue;
      }
      m.hold(true);
      light.at(null);
      const L = new THREE.Vector3();
      if (q.hard) {
        // the one you shouldn't
        const c = q.T.seller;
        const w = q.T.g.localToWorld(new THREE.Vector3(1.7, 1.55, 4.3));
        const l = q.T.g.localToWorld(new THREE.Vector3(-0.6, 0.95, 0.6));
        m.cut((_, t) => ({ pos: [w.x, w.y + t * 0.01, w.z], look: l.toArray(), fov: 46 }));
        await m.say(c, 'Forty years I’ve pushed this cart. Everybody’s stopped. Nobody’s stopped to help.');
        const a = await m.pick({
          who: lead, q: 'It’s the biggest thing on the feed right now. Every brand is posting it. Do we?', secs: 12, late: 2, tall: true,
          options: [
            { name: 'Post it. “When Monday hits.” It’ll fly', color: '#ff8d97' },
            { name: 'Phone away. Help him pick up the mangoes', color: '#58f0a0' },
            { name: 'Walk on. Not ours to touch', color: '#ffcf4a' },
          ],
        });
        q.said = a;
        if (a === 0) {
          gain(9000);
          await m.say(c, '…That’s me. That’s my face. You’ve put a joke on my face.');
          m.line(manager, 'It’s flying. It’s flying and everybody hates us.');
        } else if (a === 1) {
          kind = true;
          q.T.up = true;
          for (let k = 0; k < 2; k++) {
            env.acting.do('cPick', 0.95, true);
            await m.wait(0.45);
            m.sfx('fruit');
            await m.wait(0.55);
          }
          c.act = 'cheer';
          m.sfx('cheer');
          await m.say(c, 'Every last one. Here, take a mango. Take two. What’s your drink called? I’ll tell people.');
          gain(2600);
        } else {
          await m.say(c, 'It’s all right. It’s all right. I’ve got it.');
        }
        m.free();
        m.hold(false);
        continue;
      }
      // ----- through the phone -----
      // phone up, and then through it
      const [fx, fz] = [q.x - P.x, q.z - P.z].map((d) => d / (Math.hypot(q.x - P.x, q.z - P.z) || 1));
      env.acting.face(q.x, q.z);
      env.pose('cFilm');
      m.cut((u) => ({ pos: [P.x - fx * (2.1 - u * 0.5) + fz * 0.95, P.y + 1.75, P.z - fz * (2.1 - u * 0.5) - fx * 0.95], look: [P.x + fx * 3, P.y + 1.35, P.z + fz * 3], fov: 46 }), 0.9);
      await m.wait(0.95);
      env.hide(true);
      m.sfx('camera');
      if (q.id === 'cow') m.sfx('moo');
      const eye = q.T.g.localToWorld(new THREE.Vector3(0.6, q.T.high > 2 ? 1.35 : 1.6, q.id === 'dadi' ? 7.6 : 6.6));
      eye.y = Math.max(eye.y, floorAt(eye.x, eye.z, eye.y + 1, 1) + 1.2);
      let yaw = 0.32 * (i % 2 ? 1 : -1);
      let pit = -0.1;
      let snap = false;
      let shot = 0;
      let t = 0;
      m.view(`<div class="cph"><div class="cph__t"><i></i>${voice.name}</div><div class="cph__b"></div><p>${q.tip}</p></div>`, 'is-phone');
      const frame = document.querySelector('.cph');
      const ring = frame.querySelector('.cph__b');
      const v = new THREE.Vector3();
      m.rig(() => {
        L.copy(q.T.g.localToWorld(v.set(0, 1.6, 0)));
        const h = Math.atan2(L.x - eye.x, L.z - eye.z) + yaw;
        return { pos: [eye.x + Math.sin(m.t * 1.7) * 0.03, eye.y + Math.sin(m.t * 2.3) * 0.025, eye.z], look: [eye.x + Math.sin(h) * 10, eye.y + (pit + 0.1) * 10, eye.z + Math.cos(h) * 10], fov: 46 };
      });
      if (!i) m.keys([['move', 'Aim the phone'], ['e', 'Snap']]);
      m.action('Snap', 'e', () => (snap = true));
      m.key(' ', () => (snap = true));
      await m.until((dt) => {
        t += dt;
        const a = m.axis();
        yaw = clamp(yaw - a.x * dt * 0.75, -0.8, 0.8);
        pit = clamp(pit + a.y * dt * 0.6, -0.5, 0.6);
        v.copy(q.T.g.localToWorld(L.copy(q.T.aim))).project(env.camera);
        m.R.aim = [v.x, v.y];
        const off = Math.hypot(v.x * env.camera.aspect * 0.8, v.y);
        const mid = clamp(1.25 - off / (0.42 * m.more('eye', 0.08)));
        shot = mid * (0.25 + 0.75 * clamp(q.T.ready * 1.25));
        ring.style.transform = `translate(-50%, -50%) scale(${(1.25 - 0.35 * q.T.ready).toFixed(2)})`;
        frame.className = `cph ${mid > 0.6 ? (q.T.ready > 0.55 ? 'is-now' : 'is-in') : ''}`;
        m.hud({ time: 11 - t, goal: `Keep ${q.id === 'dadi' ? 'her' : q.id === 'cow' ? 'the cow' : 'it'} in the middle`, meters: [] });
        return snap || t > 11;
      });
      m.action(null);
      m.key(' ', null);
      m.sfx('shutter');
      m.slow(0.12, 0.9);
      frame.classList.add('is-shot');
      if (snap) filmed++;
      const good = snap ? shot : 0.1;
      best = Math.max(best, good);
      m.word(good > 0.8 ? 'Perfect!' : good > 0.5 ? 'Got it!' : good > 0.25 ? 'A bit blurry' : 'That’s… a thumb', good > 0.5);
      await m.wait(0.16);
      // ----- say something -----
      const order = [0, 1, 2].map((k) => (k + i) % 3);
      const k = order[await m.pick({ q: `Caption it. You’re ${voice.name.toLowerCase()}`, secs: 11, late: 0, tall: true, options: order.map((o) => ({ name: q.caps[o], color: '#ff4f9e' })) })];
      const right = k === voice.id && !m.timedOut;
      if (right) onVoice++;
      const speed = clamp(left / T0 + 0.35);
      const n = Math.round((900 + 9000 * good * good) * (right ? 2 : 0.7) * (0.6 + speed));
      q.clip = good;
      m.view(null);
      env.hide(false);
      env.pose(null);
      m.free();
      m.hold(false);
      gain(n);
      m.sfx('collect', { n: i });
      m.word(right ? `+${count(n)}` : `+${count(n)}. Who said that?`, right);
    }
    light.at(null);
    env.arrow(null);

    // ---------- the comments ----------
    await m.fade(() => {
      m.hud(null);
      m.hold(true);
      env.stand(s, 0.4, 3.1, [0, -6]);
      m.sky(1, 'dusk', 1);
      m.music('hush', 0);
      S.speed = 1.6;
      m.cut({ pos: at(2.6, 2.2, 6.4), look: at(-0.2, 3.2, -4), fov: 50 });
    });
    creator.act = 'idle';
    m.sfx('ping');
    await m.say(manager, `${count(fans)} people. They’re here. They’re in the comments. They have… thoughts.`);
    m.music('grid', 0.4);
    let love = 0;
    for (const [i, c] of COMMENTS.entries()) {
      const u = { name: c.who, color: ['#ff8d97', '#9fdcff', '#c9b6ff'][i], voice: [0.7, 1.3, 1.6][i], rough: i ? 0 : 0.4, talk() {} };
      m.pan({ pos: at(3.4 - i * 3, 1.7, 5.4), look: at(0, 5.0, -6.4), fov: 56 }, { pos: at(2.4 - i * 2.4, 2.4, 2.8), look: at(0, 5.2, -6.4), fov: 50 }, 5);
      m.sfx('ping');
      const a = await m.pick({ who: u, q: c.q, secs: 11, late: 0, tall: true, options: c.a.map((name, k) => ({ name, color: ['#ffcf4a', '#ff9fd0', '#7fe0d0'][k] })) });
      const p = m.timedOut ? 0 : c.pts[a];
      love += p;
      m.sfx(p > 0.8 ? 'crowd' : p > 0.25 ? 'right' : 'aww', { k: 0.6 });
      fans = Math.round(fans * (p > 0.8 ? 1.35 : p > 0.25 ? 1.02 : 0.86));
      m.cut({ pos: at(-1.4, 1.95, 0.9), look: at(0, 1.62, -1.6), fov: 38 });
      await m.say(manager, m.timedOut ? 'You said nothing. They’ve decided what that means.' : c.re[a]);
    }

    // ---------- the dance ----------
    m.cut({ pos: at(4.4, 1.7, 7.4), look: at(5.0, 1.45, 5.4), fov: 34 });
    creator.act = 'cheer';
    await m.say(creator, 'They want the dance. What dance? THE dance. We don’t have a dance! Make one! I’ll film! GO!');
    crowd.list.length = 0;
    const ringAt = [];
    for (let i = 0; i < 60; i++) {
      const r = 3.2 + Math.floor(i / 12) * 1.25;
      const a = -1.25 + ((i % 12) / 11) * 2.5 + (Math.floor(i / 12) % 2) * 0.1;
      ringAt.push([Math.sin(a + Math.PI) * r * 0.9 + 0.4, 9.4 - Math.cos(a + Math.PI) * -r * 0.62 - 3.4]);
    }
    await m.fade(() => {
      env.stand(s, 0.4, 9.0, [0.4, 20]);
      state.heading = s.yaw;
      creator.root.visible = true;
      m.music('festival', 0.9);
      m.sky(2, 2, 0);
      m.cut((_, t) => ({ pos: at(0.4 + Math.sin(t * 0.35) * 2.2, 1.7 + Math.sin(t * 0.2) * 0.3, 13.5), look: at(0.4, 1.15, 7.4), fov: 50 }));
    });
    const N = 18;
    const seq = Array.from({ length: N }, (_, i) => 'wdas'[(i * 3 + (i >> 1) + ((i * i) >> 3) + voice.id) % 4]);
    const beat = 0.92;
    m.view(`<div class="cstep"><div class="cstep__l">${seq.map((k, i) => `<b data-i="${i}">${STEPS[k][0]}</b>`).join('')}</div><i></i></div>`);
    const track = document.querySelector('.cstep__l');
    const cells = [...track.children];
    const touch = matchMedia('(pointer: coarse)').matches;
    let clock = -2.2;
    let k = 0;
    let hits = 0;
    let press = null;
    let last = -9;
    let streak = 0;
    for (const q of 'wasd') m.key(q, () => (press = q));
    for (const [q, r] of [['arrowup', 'w'], ['arrowleft', 'a'], ['arrowdown', 's'], ['arrowright', 'd']]) m.key(q, () => (press = r));
    document.getElementById('cview').style.pointerEvents = 'auto';
    cells.forEach((c, i) => (c.onpointerdown = () => (press = seq[i])));
    m.after(() => (document.getElementById('cview').style.pointerEvents = ''));
    const join = (n) => {
      for (let i = 0; i < n && crowd.list.length < 60; i++) {
        const [x, z] = ringAt[crowd.list.length];
        const [wx, , wz] = at(x, 0, z);
        const [fx, , fz] = at(x * 2.6 + (x > 0 ? 9 : -9), 0, z);
        crowd.put(fx, s.y, fz, s.yaw, { tx: wx, tz: wz, v: 6, face: s.yaw, mood: 1, beat: true, off: 0 });
      }
    };
    join(5);
    m.keys([['move', 'Press each step as it lands']]);
    env.player.ep = false;
    await m.until((dt) => {
      clock += dt;
      const b = Math.floor(clock / beat);
      if (b !== last) (last = b), m.sfx('beat', { low: !(b % 2), gap: 0.05 }), m.bed('crowd', 0.55, { rate: Math.min(1, crowd.list.length / 60) });
      track.style.transform = `translateX(${(-(clock / beat) * 92 - 40).toFixed(1)}px)`;
      const due = k * beat;
      const off = clock - due;
      const hit = (good) => {
        cells[k].className = good ? 'is-hit' : 'is-miss';
        if (good) {
          hits++;
          streak++;
          env.acting.do(STEPS[seq[k]][1], beat * 0.96, true);
          state.heading = s.yaw;
          join(3 + Math.min(3, streak >> 2));
          if (streak % 5 === 0) m.word(['Lovely!', 'The whole street!', 'They know it!'][(streak / 5) % 3]), C.confetti(P.x, P.z, ['#ff4f9e', '#ffcf4a', '#35c7d6'][k % 3], 40, P.y + 3);
        } else {
          streak = 0;
          env.acting.do('dMiss', beat * 0.8, true);
          m.sfx('wrong');
          const gone = crowd.list.at(-1);
          if (gone && crowd.list.length > 6) gone.mood = 0;
        }
        k++;
      };
      if (press && off > -beat * 0.5) hit(press === seq[k] && Math.abs(off) < 0.3 * m.more('eye', 0.05) + (touch ? 0.08 : 0));
      else if (off > 0.36) hit(false);
      press = null;
      return k >= N;
    });
    for (const q of [...'wasd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright']) m.key(q, null);
    m.view(null);
    fans = Math.round(fans * (1 + (hits / N) * 2.4));
    env.pose('cheer');
    m.sfx('crowd');
    m.sfx('boom');
    C.fireworks(s.x, s.y + 10, s.z);
    m.pan({ pos: at(0.4, 2.2, 14), look: at(0.4, 1.8, 6), fov: 50 }, { pos: at(0.4, 13, 24), look: at(0.4, 2.4, 2), fov: 50 }, 4.2);
    await m.wait(1.0);
    m.view(`<div class="ctitle"><h2>${count(fans)}</h2><p>people watching a lemon drink dance</p></div>`);
    m.sting('badge');
    await m.wait(3.0);
    m.view(null);
    env.pose(null);

    const shots = list.reduce((a, q) => a + q.clip, 0) / 4;
    const heartful = list.find((q) => q.hard).said;
    const score = shots * 0.34 + (onVoice / 4) * 0.22 + (love / 3) * 0.2 + (hits / N) * 0.24 - (heartful === 0 ? 0.18 : 0) + (kind ? 0.06 : 0);
    const stars = score >= 0.76 ? 3 : score >= 0.5 ? 2 : score >= 0.24 ? 1 : 0;
    lead.act = stars > 1 ? 'cheer' : 'think';
    m.music('walk:social:2', 0.5);
    m.cut((u, t) => ({ pos: at(-7 + Math.sin(t * 0.08) * 2, 2.6, 9), look: at(3.2, 3.0, -2), fov: 50 }));
    env.stand(s, 0.9, 4.0, [-1.4, 2.2]);
    return m.done({
      stars, title: `${count(fans)} followers`,
      text: ['The feed has moved on. The feed always moves on. There’s another one in nine minutes.', 'People noticed. Some of them even noticed the drink.', 'You had something to say, and you said it before everyone else did.', 'Your mum’s friends are doing the dance. You can’t go outside. Congratulations.'][stars],
      rows: [
        ['Trends caught on the phone', `${filmed} of 4`, filmed === 4, 'Run. Each one only lasts as long as the clock.'],
        ['Sounded like the same person', `${onVoice} of 4`, onVoice >= 3, 'Pick a voice, then keep every caption in it.'],
        ['The man with the mangoes', ['You made him a joke', 'You put the phone down', 'You walked past', 'You never got there'][heartful ?? 3], heartful === 1, 'Some things aren’t content. Put the phone down.'],
        ['In the comments', love > 2.4 ? 'They love you' : love > 1.2 ? 'They’re warming up' : 'Don’t read them', love > 2.4, 'In the comments, own it before you’re funny about it.'],
        ['Steps on the beat', `${hits} of ${N}`, hits >= N * 0.75, 'Press each step as it reaches the line, not before.'],
      ],
      real: { slug: 'social-gen', img: env.img('social-gen'), say: 'How Vibhor kept a real feed fed', title: 'Social Content Gen' },
    });
  },
};
