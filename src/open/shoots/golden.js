// Golden Hour: a brand film. Write it at the table, pick a crew you can afford, chase the hero car into the
// sunset with a camera on your jeep, then cut the footage you got into the film.
import * as THREE from 'three';
import { floorAt } from '../phys.js';
import { mix, smooth } from './kit.js';
import { Model } from './model.js';
import { makeDog } from './animals.js';
import { filmCamera, spot } from './sets.js';
import { dress, poster } from './tools.js';

const UP = 0.42; // (what a wheel can climb)

const HERO = [
  { name: 'A racer', text: 'Red car, no patience, nowhere to be.', spec: 'hyper', paint: '#e8283c', color: '#ff5a6a', long: 4.4, say: 'A racer who only stops for tea. I like it. It’s expensive. I like it.' },
  { name: 'A delivery rider', text: 'One bike, one parcel, four minutes.', spec: 'moto', paint: '#ffb02e', color: '#ffb02e', long: 2.2, say: 'Everyone knows a delivery rider. Everyone has shouted at one. Good.' },
  { name: 'Dadi, in her auto', text: 'She is seventy-four. She will not be overtaken.', spec: 'auto', paint: '#2fc48a', color: '#4dffb0', long: 2.8, say: 'Dadi. In an auto. Give me a second, I’m not crying.' },
];
const EVENT = [
  { id: 'crates', name: 'Straight through the market', text: 'Two walls of mango crates. We only have two.', color: '#ff7a3c', say: 'I’ll tell the mango people. Actually, you tell them.', title: 'Worth the mess.' },
  { id: 'dogs', name: 'Every dog wants some', text: 'One dog follows. Then another. Then all of them.', color: '#c98a4b', say: 'Dogs. On a schedule. Fine. I’ll bring biscuits.', title: 'Everyone wants some.' },
  { id: 'rockets', name: 'It sets off the fireworks', text: 'The kettle boils over. So does the city.', color: '#a56bff', say: 'So the tea is so strong the sky explodes. Is that legal? Don’t check.', title: 'Handle with chai.' },
];
const END = [
  { id: 'jump', name: 'A jump into the sun', text: 'One ramp. One take.', color: '#ffcf4a', line: 'Tea can’t wait.' },
  { id: 'stop', name: 'Stops dead for a cup', text: 'All that hurry, for this.', color: '#7fe0d0', line: 'The rest of the world can.' },
  { id: 'holi', name: 'Bursts out in colour', text: 'Ten kilos of gulal, all at once.', color: '#ff4f9e', line: 'Now you’re awake.' },
];
const CALLS = {
  tail: { goal: 'Stay on its tail', say: 'Rolling! Get on its tail and stay there.', ok: (f, s) => f < -4 && f > -27 && s < 9 },
  side: { goal: 'Get level with it', say: 'Now go beside it! Door to door!', ok: (f, s) => Math.abs(f) < 7.5 && s > 1.5 && s < 12 },
  close: { goal: 'Closer. Fill the frame', say: 'Closer! I want to see dust on the paint!', ok: (f, s) => Math.hypot(f, s) < 12.5 },
  lead: { goal: 'Get in front, look back', say: 'Overtake it! Shoot it coming at us!', ok: (f, s) => f > 5 && f < 32 && s < 10 },
  wide: { goal: 'Hang back. Go wide', say: 'Drop back, go wide. Show me the city!', ok: (f, s) => f < -17 && f > -52 && s < 14 },
};

export const golden = {
  id: 'golden', name: 'Golden Hour', kind: 'Brand film', thing: 'brand film', skills: ['eye', 'nerve'], color: '#ffb02e', set: 'golden',
  line: 'Write a film for Toofan Chai, pick a crew you can afford, then chase the hero car into the sunset with a camera on your jeep.',
  async play(m) {
    const { env, C, state } = m;
    const { s, who, dolly } = env.sets.golden;
    const { director, writer, chai, op } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    const you = env.player.root;
    m.after(() => Object.values(who).forEach((a) => a.home()));
    dress(m, poster({ bg: '#e2542f', ink: '#fff1dc', hot: '#ffcf4a', name: 'Toofan|Chai', line: 'Home before it cools.', art(c, r) {
      // a glass of it, and the storm it's named for
      c.fillStyle = '#ffcf4a';
      c.beginPath(), c.arc(0, 0, r * 1.18, 0, 7), c.fill();
      c.fillStyle = '#8a4320';
      c.beginPath(), c.moveTo(-r * 0.5, -r * 0.1), c.lineTo(r * 0.5, -r * 0.1), c.lineTo(r * 0.36, r * 0.95), c.lineTo(-r * 0.36, r * 0.95), c.fill();
      c.fillStyle = '#c87a3c';
      c.beginPath(), c.ellipse(0, -r * 0.1, r * 0.5, r * 0.12, 0, 0, 7), c.fill();
      c.strokeStyle = '#fff1dc';
      c.lineWidth = r * 0.1;
      c.lineCap = 'round';
      for (let i = 0; i < 4; i++) c.beginPath(), c.ellipse(Math.sin(i * 1.7) * r * 0.08, -r * (0.32 + i * 0.2), r * (0.14 + i * 0.1), r * 0.07, 0, 0.5, 5.6), c.stroke();
    } }));

    // ---------- the unit, losing the light ----------
    await m.fade(() => {
      env.stand(s, -2.2, 6.6, [-3.4, 5.2]);
      const [px, , pz] = at(-2.2, 0, 6.6);
      director.face(px, pz);
      writer.face(px, pz);
      m.sky(1, 1, 0);
      m.music('story:1', 0.4);
      m.cut({ pos: at(0, 1.2, 2.4), look: at(0, 1.4, -3.6), fov: 40 });
    });
    m.pan({ pos: at(-2.6, 1.15, 0.6), look: at(0, 1.5, -3.6), fov: 38 }, { pos: at(2.4, 1.9, 1.6), look: at(0, 1.9, -4.6), fov: 46 }, 6);
    await m.wait(1.2);
    await m.say(chai, 'And… I pour. And… I smile. How was that?');
    m.pan({ pos: at(4, 2.4, -11), look: at(0, 1.8, -3), fov: 48 }, { pos: at(8.2, 6.4, -13), look: at(-1, 0.6, 1), fov: 52 }, 7);
    await m.say(director, 'Cut. It’s a man pouring tea in front of a wall. The wall isn’t even real.');
    director.act = 'angry';
    m.cut({ pos: at(-1.9, 1.6, 8.1), look: at(-3.5, 1.35, 5.0), fov: 36 });
    await m.say(director, 'The sun goes in ten minutes and we have no film. You! You’re the new creative. Sit down.');
    director.act = 'idle';

    // ---------- the writers' table ----------
    const table = (n) => m.cut((u, t) => ({ pos: at([-1.7, -3.0, -1.2][n] + t * 0.03, 1.7, [7.6, 8.3, 6.9][n]), look: at([-5.0, -4.6, -4.2][n], 1.0, 5.1), fov: 40 }));
    env.hide(true); // (you're the one looking over their shoulders)
    table(0);
    const hero = HERO[await m.pick({ who: writer, q: 'Blank page. Who is this film about?', options: HERO })];
    await m.say(writer, hero.say);
    table(1);
    const event = EVENT[await m.pick({ who: writer, q: 'They’re rushing home for a cup of tea. What goes wrong?', options: EVENT })];
    await m.say(director, event.say);
    table(2);
    const end = END[await m.pick({ who: writer, q: 'And how does it end?', options: END })];
    m.cut({ pos: at(-1.5, 1.5, 3.4), look: at(-4.6, 1.3, 5.2), fov: 40 });
    await m.say(writer, `“${event.title}” ${end.line} That’s it. That’s the film.`);
    director.act = 'cheer';
    await m.say(director, 'We are shooting it right now. Who do we need?');
    director.home();

    // ---------- the crew ----------
    env.hide(false);
    m.pan({ pos: at(6, 5, 9), look: at(0, 0.8, 0), fov: 50 }, { pos: at(-5, 4.6, 9.4), look: at(0, 0.8, 0), fov: 50 }, 40);
    const crew = await m.team({
      q: 'You can feed four cups’ worth of crew', sub: 'Nobody works without chai. Choose what your film needs most.', budget: 4,
      stats: [
        { id: 'light', name: 'Daylight', text: 'How long before the sun goes', base: 1, max: 5 },
        { id: 'focus', name: 'Focus', text: 'How forgiving the framing is', base: 1, max: 5 },
        { id: 'action', name: 'Action', text: 'How much goes bang', base: 1, max: 5 },
      ],
      people: [
        { id: 'focus', name: 'Focus puller', text: 'Keeps it sharp even when you don’t.', cost: 1, gives: { focus: 2 } },
        { id: 'line', name: 'Line producer', text: 'Has the road shut by the time you arrive.', cost: 1, gives: { light: 2 } },
        { id: 'stunt', name: 'Stunt driver', text: 'Twice the stunts, half the paperwork.', cost: 2, gives: { action: 3 } },
        { id: 'chai', name: 'Second chai wala', text: 'Everybody gets a little better.', cost: 1, gives: { light: 1, focus: 1 } },
        { id: 'drone', name: 'Drone pilot', text: 'One shot from the sky, for the edit.', cost: 2, gives: { action: 1, focus: 1 } },
      ],
    });

    // ---------- the phone always rings ----------
    const client = { name: 'Toofan Chai, on the phone', color: '#e8a06a', voice: 0.78, talk() {} };
    m.cut((u, t) => ({ pos: at(-1.0 - t * 0.04, 1.55, 8.6), look: at(-2.6, 1.3, 6.0), fov: 38 }));
    env.pose('phone');
    m.sfx('ring');
    await m.say(client, 'Hello! Love it. One small thing. Can the logo be bigger?');
    const said = await m.pick({
      who: client, q: '…Hello? Are you there? The logo?', secs: 9, late: 2, tall: true,
      options: [
        { name: 'Bigger, right across the screen, all the way through', color: '#ff8d97' },
        { name: 'Paint it on the hero. Then every frame has it', color: '#58f0a0' },
        { name: '“You’re… breaking up… tunnel…”', color: '#ffcf4a' },
      ],
    });
    const brand = [0.3, 1, 0.55][said];
    await m.say(client, ['Perfect! You’re so easy to work with!', 'Oh. Oh, that’s clever. Then I don’t even need to ask.', 'You’re standing in a field! Hello? Hello?'][said]);
    env.pose(null);

    // ---------- the take ----------
    const L = env.line(['films', 'cf', 'cs', 'cp', 'cb']);
    const long = L.at(-1).s;
    const road = (q) => {
      q = Math.max(0, Math.min(long - 0.5, q));
      let a = 0;
      let b = L.length - 1;
      while (b - a > 1) {
        const c = (a + b) >> 1;
        if (L[c].s <= q) a = c;
        else b = c;
      }
      const u = (q - L[a].s) / Math.max(0.001, L[b].s - L[a].s);
      const dh = Math.atan2(Math.sin(L[b].h - L[a].h), Math.cos(L[b].h - L[a].h));
      const y = mix(L[a].y, L[b].y, u);
      const x = mix(L[a].x, L[b].x, u);
      const z = mix(L[a].z, L[b].z, u);
      return { x, z, h: L[a].h + dh * u, y: floorAt(x, z, y + 1, UP), s: q };
    };
    const car = C.traffic.rival(env.spec(hero.spec), hero.paint);
    const struck = car.struck;
    m.after(() => Object.assign(car, { on: false, y: -99, struck, tilt: 0, lean: 0, spinA: 0, loose: false }));
    const S0 = 26;
    const H = { s: S0, v: 0, hop: 0, tilt: 0, bump: 0 };
    let show = true;
    const set = () => {
      const p = road(H.s);
      const q = road(H.s + 5);
      const turn = Math.atan2(Math.sin(q.h - p.h), Math.cos(q.h - p.h));
      Object.assign(H, { x: p.x, z: p.z, y: p.y + H.hop, h: p.h });
      put(H, turn * Math.min(1, H.v / 14));
    };
    const put = (q, lean = 0) => {
      Object.assign(car, { on: show, x: q.x, y: q.y, z: q.z, h: q.h, v: H.v, loose: false, lean, tilt: q.tilt || 0 });
      const o = car.obj;
      o.visible = show;
      o.position.set(q.x, q.y, q.z);
      o.rotation.set(q.tilt || 0, q.h + (H.bump > 0 ? Math.sin(H.bump * 22) * H.bump * 0.2 : 0), car.bike ? lean * -3 : 0, 'YXZ');
    };
    // (the film may well be playing a long way from where you're standing)
    m.each(() => car.on && show && (car.obj.visible = true));
    m.each(() => m.bed('motor', show && H.v > 0.5 ? 0.75 : 0, { rate: H.v / 30, pos: H, range: 60 }));
    let hits = 0;
    car.struck = () => {
      if (H.bump <= 0) {
        hits++;
        H.bump = 0.8;
        m.sfx('honk', { pos: car.obj.position });
        m.line(director, ['That is the hero! Do not hit the hero!', 'Insurance! That’s the insurance gone!', 'Film it. With the camera. Not the bumper.'][hits % 3]);
      }
    };

    // what happens on the way
    const stunts = [];
    const n = crew.action >= 4 ? 3 : 2;
    const wall = () => {
      const w = new Model();
      for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r > 2 ? 2 : 0); i++) {
        const x = (i - (r > 2 ? 1 : 2)) * 1.02;
        const y = 0.36 + r * 0.68;
        for (const e of [-1, 1]) w.box(0.96, 0.17, 0.05, x, y - 0.2, e * 0.42, '#c98f55').box(0.96, 0.17, 0.05, x, y + 0.06, e * 0.42, '#d9a468');
        for (const e of [-1, 1]) w.box(0.06, 0.6, 0.86, x + e * 0.46, y, 0, '#b67c44');
        for (let k = 0; k < 5; k++) w.ball(0.15, x - 0.3 + (k % 3) * 0.3, y + 0.2, k > 2 ? 0.2 : -0.2, k % 2 ? '#ffb02e' : '#ff8a1e', 1, undefined, 9);
      }
      return w.done();
    };
    const dogs = [];
    for (let i = 0; i < n; i++) {
      const q = 0.24 + (i * 0.52) / (n - 1 || 1);
      const p = road(long * q);
      const e = { s: p.s, p, done: false, near: false };
      if (event.id === 'crates') {
        const g = m.add(wall());
        g.position.set(p.x, p.y, p.z);
        g.rotation.y = p.h;
        e.go = () => {
          g.visible = false;
          const v = 13;
          const o = { x: p.x, y: p.y, z: p.z };
          const vx = Math.sin(p.h) * v;
          const vz = Math.cos(p.h) * v;
          C.smash.planks(26, o, vx, vz, undefined, 0.9, { up: 6, spread: 5, wide: 2.2, h: 2.4 });
          C.smash.shower(34, o, vx, vz, () => ['ball', 0.27, 0.27, 0.27, Math.random() < 0.5 ? '#ffb02e' : '#ff8a1e', 12], { up: 7, spread: 5, wide: 2, h: 2.2 });
          m.sfx('wood', { pos: g.position, range: 90 });
          m.sfx('wreck', { pos: g.position, range: 90 });
        };
        e.undo = () => (g.visible = true);
      } else if (event.id === 'dogs') {
        const k0 = dogs.length;
        for (let k = 0; k < 5; k++) {
          const d = makeDog(k0 + k);
          d.root.scale.setScalar(1.25);
          m.add(d.root);
          dogs.push(Object.assign(d, { from: e, back: 4.5 + (k0 + k) * 1.35, side: Math.sin((k0 + k) * 2.3) * 2.1, wait: road(p.s + 3 + k), e: k % 2 ? 1 : -1, bark: true }));
        }
        e.go = () => m.sfx('bark', { pos: car.obj.position, range: 80 });
        e.undo = () => {};
      } else {
        e.go = () => {
          for (let k = 0; k < 9; k++) boom.push([k * 0.36, road(p.s + 18 + k * 9), k % 2 ? 1 : -1]);
        };
        e.undo = () => (boom.length = 0);
      }
      stunts.push(e);
    }
    const boom = [];
    const extras = (dt, t) => {
      for (const e of stunts) if (!e.done && H.s >= e.s) (e.done = true), e.go();
      for (let i = boom.length - 1; i >= 0; i--) if ((boom[i][0] -= dt) <= 0) {
        const [, p, e] = boom.splice(i, 1)[0];
        C.fireworks(p.x + Math.cos(p.h) * 11 * e, p.y + 9 + Math.random() * 7, p.z - Math.sin(p.h) * 11 * e);
        m.sfx('boom', { pos: { x: p.x, y: p.y + 9, z: p.z }, range: 130 });
      }
      for (const d of dogs) {
        const on = d.from.done;
        if (on && Math.random() < dt * 0.8) m.sfx('bark', { pos: d.root.position, range: 70, gap: 0.14, pitch: 0.75 + Math.abs(d.side) * 0.3 });
        const p = on ? road(H.s - d.back + Math.sin(t * 1.3 + d.back) * 0.7) : d.wait;
        const off = on ? d.side : d.e * 6.6;
        d.k = mix(d.k ?? off, off, Math.min(1, dt * 2));
        d.y = p.y;
        d.x = p.x + Math.cos(p.h) * d.k;
        d.z = p.z - Math.sin(p.h) * d.k;
        d.h = on ? p.h : p.h - (d.e * Math.PI) / 2;
        d.v = on ? H.v : 0;
        d.root.visible = show;
        d.update(t + d.back);
      }
    };

    let jeep = null;
    const rig = new THREE.Group();
    const arm = new Model().use('metal').tube([[0, 0, 0], [0, 0.75, 0.7], [0, 1.0, 1.7]], 0.07, '#e0a020', 0.05).cyl(0.22, 0.26, 0.2, 0, 0, 0, '#2b2b33').done();
    const eye = filmCamera().done();
    eye.scale.setScalar(0.72);
    eye.position.set(0, 1.12, 1.75);
    rig.add(arm, eye);
    await m.fade(() => {
      const p = road(S0 - 13);
      jeep = env.mount('dune', p);
      jeep.obj.add(rig);
      rig.position.set(0, 1.55, -0.7);
      m.after(() => jeep.obj.remove(rig));
      env.shut(L);
      m.free();
      m.hold(true);
      m.music('grid', 0.2);
      set();
    });
    m.each((dt) => {
      if (!mode) return;
      extras(dt, m.t);
    });
    let mode = 'take';
    const T = 62 + crew.light * 7;
    let left = T;
    const view = m.view('<div class="crec"><i></i>Standby</div><div class="cmon"></div><div class="cf"><i></i><i></i><i></i><i></i><span></span><u><s></s></u></div>');
    const [recEl, mon, box] = view.children;
    const lens = new THREE.PerspectiveCamera(40, 16 / 9, 0.3, 120);
    m.screen({ cam: lens, el: mon, off: jeep.obj });
    const seen = new THREE.Vector3(H.x, H.y + 1, H.z);
    const [, , , , tagEl, holdEl] = box.children;
    m.hud({ time: left, goal: 'Follow the hero', meters: [{ name: 'Good footage', v: 0, color: '#58f0a0' }] });
    m.line(director, `Quiet on the road! ${hero.name === 'Dadi, in her auto' ? 'Dadi, whenever you’re ready, ma’am.' : 'Hero, stand by.'}`);
    for (const c of ['Sound', 'Camera', 'Action!']) {
      await m.wait(1.0);
      m.word(c);
      m.sfx('beep', { hi: c === 'Action!' });
    }
    m.sfx('slate');
    m.hold(false);
    m.keys([['move', 'Drive'], ['space', 'Handbrake'], ['shift', 'Boost']]);
    m.music('race', 0.7);
    recEl.className = 'crec is-on';
    recEl.lastChild.textContent = 'Rolling';

    const plan = ['tail', 'side', 'close', 'lead', 'wide', 'side', 'lead', 'tail'];
    const goal = long - 34;
    const tape = [];
    const P = env.pos;
    let k = -1;
    let call = null;
    let inFor = 0;
    let good = 0;
    let all = 0;
    let callT = 0;
    let got = 0;
    let caught = 0;
    let tapeT = 0;
    let lost = false;
    let skyT = 0;
    const v3 = new THREE.Vector3();
    const next = () => {
      k++;
      call = CALLS[plan[k % plan.length]];
      callT = inFor = 0;
      m.line(director, call.say);
      m.sfx('prompt');
    };
    next();
    await m.until((dt) => {
      left -= dt;
      m.remount(jeep, road(H.s - 13));
      if ((skyT -= dt) < 0) (skyT = 0.5), m.sky(1, 'dusk', Math.min(1, 1 - left / T));
      // the hero waits for you, but not so you'd notice
      const dx = P.x - H.x;
      const dz = P.z - H.z;
      const f = dx * Math.sin(H.h) + dz * Math.cos(H.h);
      const side = Math.abs(dx * Math.cos(H.h) - dz * Math.sin(H.h));
      const base = call === CALLS.lead ? 15 : call === CALLS.side ? 17.5 : call === CALLS.wide ? 23 : 21;
      const want = f < -60 ? 5 : f < -34 && call !== CALLS.wide ? 12 : f > 45 ? 29 : base;
      const bend = Math.abs(Math.sin(road(H.s + 16).h - H.h));
      H.v += Math.max(-9 * dt, Math.min(7.5 * dt, want * (1 - Math.min(0.42, bend * 0.6)) - H.v));
      H.s += H.v * dt;
      H.bump = Math.max(0, H.bump - dt);
      set();
      // framed?
      const g = 1 + (crew.focus - 1) * 0.12;
      const ok = call.ok(f / (f < 0 || call !== CALLS.lead ? g : 1), side / g) || (g > 1 && call.ok(f, side));
      callT += dt;
      all += dt;
      if (ok) (inFor += dt), (good += dt);
      const need = 3.4;
      if (inFor > need) {
        got++;
        m.word(['Lovely!', 'Got it!', 'Beautiful!', 'Print that!', 'Oh, yes!'][got % 5]);
        m.sfx('right');
        m.rumble(0.4, 120);
        next();
      } else if (callT > 14) next();
      for (const e of stunts) if (e.done && !e.seen) {
        e.seen = true;
        const d = Math.hypot(dx, dz);
        if (d < 34 && f < 30) caught++, m.word('Caught on camera!'), m.slow(0.35, 1.1);
        else m.word('You missed it', false), m.sfx('wrong');
      }
      // the monitor's frame lines sit round the hero
      v3.set(H.x, H.y + 0.9, H.z).project(env.camera);
      const W = innerWidth;
      const Hh = innerHeight;
      const d = Math.max(4, env.camera.position.distanceTo(car.obj.position));
      let w = Math.min(W * 0.6, (Hh * hero.long * 1.5) / d);
      let x = (v3.x * 0.5 + 0.5) * W;
      let y = (-v3.y * 0.5 + 0.5) * Hh;
      const back = v3.z > 1 || Math.abs(v3.x) > 1.05;
      if (back) (x = v3.z > 1 ? W / 2 : v3.x > 0 ? W - 110 : 110), (y = Hh * 0.72), (w = 96);
      w = Math.max(74, w);
      const h = w * 0.66;
      box.style.width = `${w}px`;
      box.style.height = `${h}px`;
      box.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px)`;
      box.className = `cf ${ok ? 'is-ok' : ''}`;
      box.style.display = back && ok ? 'none' : ''; // (behind you, and in the monitor)
      tagEl.textContent = ok ? 'Hold it' : back ? (f > 0 ? 'It’s behind you' : 'Over there') : '';
      tagEl.style.display = tagEl.textContent ? '' : 'none';
      holdEl.firstChild.style.transform = `scaleX(${Math.min(1, inFor / need).toFixed(3)})`;
      // the picture leans towards what you're filming
      const aimH = Math.atan2(H.x - P.x, H.z - P.z);
      const off = Math.atan2(Math.sin(aimH - env.heading()), Math.cos(aimH - env.heading()));
      const lookAt = d < 34 && (call === CALLS.side || call === CALLS.lead) && f > -7 ? Math.max(-0.8, Math.min(0.8, off * 0.42)) : f < -4 && f > -24 ? 0.3 : 0; // (round to one side, so the jeep isn't in the way)
      state.lift = mix(state.lift || 0, f < -3 ? 1.15 : 0.4, Math.min(1, dt * 1.5));
      state.glance = mix(state.glance || 0, lookAt, Math.min(1, dt * 2.2));
      // the monitor
      const far = Math.max(3, Math.hypot(H.x - P.x, H.z - P.z));
      lens.position.set(P.x + Math.sin(env.heading()) * 1.2, P.y + 1.75 - UP, P.z + Math.cos(env.heading()) * 1.2);
      seen.lerp(v3.set(H.x, H.y + 0.9, H.z), Math.min(1, dt * 14));
      lens.lookAt(seen);
      lens.fov += (Math.max(16, Math.min(64, (hero.long * 1.15 * 57) / far)) - lens.fov) * Math.min(1, dt * 4);
      mon.classList.toggle('is-ok', ok);
      eye.rotation.y = mix(eye.rotation.y, off, Math.min(1, dt * 6));
      m.hud({ time: left, goal: call.goal, meters: [{ name: 'Good footage', v: got / 9, color: '#58f0a0' }] });
      if ((tapeT -= dt) <= 0) (tapeT = 0.05), tape.push([H.x, H.y, H.z, H.h, H.s, H.v]);
      if (left <= 0 && !lost) {
        lost = true;
        m.line(director, 'There goes the sun. Keep rolling! We’ll call it moody.');
      }
      return H.s >= goal || left < -14;
    });
    state.glance = state.lift = 0;
    m.screen(null);
    mon.remove();
    recEl.className = 'crec';
    recEl.lastChild.textContent = 'Cut';
    m.hold(true);
    m.word('Cut!');
    m.sfx('slate');
    m.hud(null);
    const taken = Math.min(1, got / 9);
    await m.wait(1.1);

    // ---------- the last shot ----------
    const cold = lost ? 0.85 : 0.72;
    const F = road(H.s + 10);
    const sun = env.sun();
    const flat = Math.hypot(sun.x, sun.z) || 1;
    const sx = sun.x / flat;
    const sz = sun.z / flat;
    let ramp = null;
    let hand = null;
    await m.fade(() => {
      m.view(null);
      mode = null;
      for (const d of dogs) d.root.visible = false;
      env.off();
      jeep.obj.remove(rig);
      env.park(jeep, s, 12.5, 8);
      env.hide(true);
      m.sky(1, 'dusk', cold);
      m.music('story:1', 0.6);
      if (end.id === 'jump') {
        const w = new Model();
        for (let i = 0; i < 10; i++) w.box(3.4, 0.07, 0.44, 0, 0.12 + i * 0.13, -2 + i * 0.42, i % 2 ? '#d9a468' : '#c98f55', [-0.3, 0, 0]);
        for (const x of [-1.5, 1.5]) w.box(0.12, 1.4, 0.12, x, 0.7, 1.9, '#8a5a34').box(0.12, 0.9, 0.12, x, 0.4, 0.4, '#8a5a34');
        ramp = m.add(w.done());
        ramp.position.set(F.x, F.y, F.z);
        ramp.rotation.y = F.h;
      }
      if (end.id === 'stop') {
        const [hx, hz] = [F.x + Math.cos(F.h) * 2.2, F.z - Math.sin(F.h) * 2.2];
        const was = [chai.root.position.clone(), chai.root.rotation.y];
        chai.root.position.set(hx, F.y, hz);
        chai.want = F.h - Math.PI / 2;
        hand = () => (chai.root.position.copy(was[0]), (chai.root.rotation.y = was[1]));
        m.after(hand);
      }
    });
    const finale = async (secs) => {
      let t = 0;
      let bang = false;
      // low, with the sun straight behind it
      const c = [F.x - sx * 11 + Math.sin(F.h) * 5, F.y + 0.75, F.z - sz * 11 + Math.cos(F.h) * 5];
      m.cut((u) => ({ pos: c, look: [mix(H.x, F.x, 0.35), Math.max(F.y + 1.1, H.y + 0.6), mix(H.z, F.z, 0.35)], fov: 42 - u * 6 }), secs);
      await m.until((dt) => {
        t += dt;
        H.v = 14;
        if (end.id === 'stop') {
          const u = Math.min(1, t / 2.2);
          const q = mix(-24, 0, 1 - (1 - u) ** 2);
          H.tilt = u > 0.7 && u < 1 ? Math.sin(((u - 0.7) / 0.3) * Math.PI) * 0.06 : 0;
          H.v = 14 * (1 - u);
          fly(q, 0, H.tilt);
          if (u > 0.55 && u < 0.98) env.fx.puff(H.x, H.y + 0.2, H.z, '#e8d2b8', 2, 1.6);
          if (u >= 1 && !bang) (bang = true), m.sfx('stomp'), (chai.act = 'cheer'), C.confetti(F.x, F.z, '#ffcf4a', 40, F.y + 2);
        } else {
          const q = -24 + t * 14.5 * (C.slow < 1 ? 1 : 1);
          const j = end.id === 'jump' ? Math.max(0, q - 2) : 0;
          const hop = end.id === 'jump' && q > -2 ? (q < 2 ? ((q + 2) / 4) * 1.35 : 1.35 + j * 0.36 - j * j * 0.021) : 0;
          fly(q, Math.max(0, hop), hop > 0 ? -0.3 + j * 0.03 : 0);
          if (q > 3 && !bang) {
            bang = true;
            m.slow(0.3, 2.6);
            m.sfx(end.id === 'jump' ? 'whoosh' : 'boom');
            if (end.id === 'holi') for (const [i, g] of ['#ff4f9e', '#ffcf4a', '#35c7d6', '#a56bff', '#4dd06a', '#ff7a3c'].entries()) {
              env.fx.puff(H.x + Math.sin(i) * 2, H.y + 1 + (i % 3) * 0.8, H.z + Math.cos(i) * 2, g, 16, 4.5);
              C.confetti(H.x, H.z, g, 14, H.y + 1.5);
            }
          }
        }
        return t > secs;
      });
      if (end.id === 'stop') chai.act = 'coffee';
    };
    const fly = (q, hop, tilt) => {
      const p = road(F.s + q);
      Object.assign(H, { x: p.x, z: p.z, y: p.y + hop, h: p.h });
      put({ ...H, tilt });
    };
    const lastTime = end.id === 'stop' ? 3.6 : 3.1;
    await finale(lastTime);
    m.sfx('crowd', { k: 0.7 });
    await m.fade(() => {
      m.sky(2, 2, 0);
      hand?.();
      show = false;
      set();
      env.hide(true); // (it's you she's talking to)
      env.stand(s, -3.2, 4.6, [-4.1, 2.9]);
      const [px, , pz] = at(-1.9, 0, 3.2);
      director.face(px, pz);
      m.cut({ pos: at(-1.4, 1.7, 2.9), look: at(-3.5, 1.35, 5.1), fov: 40 });
    });
    await m.say(director, got >= 7 ? 'That was filthy. I loved every second. Now cut it, before they ask to see it.' : got >= 4 ? 'We have a film in there somewhere. Go and find it.' : 'It’s… mostly road. You’re a brave editor. Go.');

    // ---------- the cut ----------
    // the best of the tape: the stunts, with driving in between
    const beat = 60 / 112;
    const bar = beat * 4;
    const near = (q) => tape.reduce((b, p, i) => (Math.abs(p[4] - q) < Math.abs(tape[b][4] - q) ? i : b), 0);
    const spots = [0.04, 0.12, ...stunts.map((e) => (e.s - 15) / long), 0.4, 0.52, 0.62, 0.9].sort((a, b) => a - b).slice(0, 9).map((q) => near(q * long));
    const ANGLES = [
      (h, t) => [h.x + Math.sin(h.h) * (13 - t * 2), h.y + 0.55, h.z + Math.cos(h.h) * (13 - t * 2), 34],
      (h) => [h.x + Math.cos(h.h) * 6.2, h.y + 1.1, h.z - Math.sin(h.h) * 6.2, 46],
      (h, t) => [h.x - Math.sin(h.h) * 7 - Math.cos(h.h) * 2, h.y + 2.2 + t, h.z - Math.cos(h.h) * 7 + Math.sin(h.h) * 2, 50],
      (h) => [h.x + Math.sin(h.h) * 5.4 - Math.cos(h.h) * 2.4, h.y + 0.5, h.z + Math.cos(h.h) * 5.4 + Math.sin(h.h) * 2.4, 44],
      (h, t) => [h.x + Math.sin(h.h + t * 0.5) * 15, h.y + (crew.who.includes('drone') ? 17 : 6), h.z + Math.cos(h.h + t * 0.5) * 15, 40],
      (h) => [h.x - sx * 14, h.y + 0.8, h.z - sz * 14, 30],
    ];
    let shot = -1;
    let shotT = 0;
    const roll = (dt) => {
      if (shot < 0) return;
      shotT += dt;
      const f = Math.min(tape.length - 2, spots[Math.min(shot, spots.length - 1)] + shotT * 20);
      const i = Math.floor(f);
      const u = f - i;
      const [a, b] = [tape[i], tape[i + 1]];
      const dh = Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3]));
      Object.assign(H, { x: mix(a[0], b[0], u), y: mix(a[1], b[1], u), z: mix(a[2], b[2], u), h: a[3] + dh * u, s: mix(a[4], b[4], u), v: a[5] });
      put(H);
      extras(dt, m.t);
    };
    const jump = () => {
      shot++;
      shotT = 0;
      const i = spots[Math.min(shot, spots.length - 1)];
      H.s = tape[i][4];
      for (const e of stunts) {
        if (e.s > H.s - 1) (e.done = false), e.undo();
        else e.done = true;
      }
      for (const d of dogs) d.k = undefined;
      boom.length = 0;
      const A = ANGLES[(shot * 5 + (shot % 2)) % ANGLES.length];
      m.cut((_, t) => {
        const [x, y, z, fov] = A(H, t);
        return { pos: [x, Math.max(y, floorAt(x, z, y + 1, 0.4) + 0.4), z], look: [H.x, H.y + 0.8, H.z], fov };
      }, 3);
      m.sfx('shutter');
    };
    await m.fade(() => {
      show = true;
      env.hide(true);
      m.sky(1, 'dusk', 0.45);
      m.music('hush', 0);
      jump();
    });
    m.each((dt) => roll(dt));
    const cuts = spots.length - 1;
    m.view(`<div class="cbeat"><i></i><b>E</b></div><div class="cstrip">${'<i></i>'.repeat(cuts)}</div>`);
    const v = document.querySelector('#cview');
    const ringEl = v.querySelector('.cbeat i');
    const beatEl = v.querySelector('.cbeat');
    const strip = v.querySelector('.cstrip').children;
    m.line({ name: 'Edit suite', color: '#ffb02e', voice: 1.1, talk() {} }, 'Cut on the beat: press E as the ring closes.', 4);
    let clock = -bar;
    let done = 0;
    let onBeat = 0;
    let last = -99;
    let pressed = false;
    m.key('e', () => (pressed = true));
    m.key(' ', () => (pressed = true));
    v.onpointerdown = () => (pressed = true);
    v.style.pointerEvents = 'auto';
    await m.until((dt) => {
      clock += dt;
      const b = Math.floor(clock / beat);
      if (b !== last) {
        last = b;
        // (a small kit of its own, so you can hear where the beat is)
        m.sfx(((b % 4) + 4) % 4 === 0 ? 'thump' : ((b % 4) + 4) % 4 === 2 ? 'clap' : 'tick', { gap: 0.05 });
      }
      const due = done * bar;
      const u = (due - clock) / bar;
      ringEl.style.transform = `scale(${(1 + Math.max(0, u) * 1.7).toFixed(3)})`;
      ringEl.style.opacity = String(1 - Math.max(0, u) * 0.7);
      const off = clock - due;
      const cut = (hit) => {
        strip[done].className = hit ? 'is-on' : 'is-off';
        beatEl.className = `cbeat ${hit ? 'is-hit' : 'is-miss'}`;
        if (hit) onBeat++;
        done++;
        jump();
      };
      if (pressed && off > -bar * 0.45) cut(Math.abs(off) < 0.2);
      else if (off > 0.34) cut(false);
      pressed = false;
      return done >= cuts && clock > (done - 1) * bar + bar * 0.9;
    });
    m.key('e', null);
    m.key(' ', null);
    v.onpointerdown = null;
    v.style.pointerEvents = '';
    m.view(null);

    // ---------- the film's own ending, and its name ----------
    shot = -1;
    for (const d of dogs) d.root.visible = false;
    boom.length = 0;
    show = true;
    m.sky(1, 'dusk', cold);
    m.music('story:1', 0.7);
    if (end.id === 'stop') (chai.root.position.set(F.x + Math.cos(F.h) * 2.2, F.y, F.z - Math.sin(F.h) * 2.2), (chai.want = F.h - Math.PI / 2));
    if (dogs.length) for (const d of dogs) d.from.done = false;
    await finale(lastTime);
    m.view(`<div class="ctitle"><h2>${event.title}</h2><p>Toofan Chai. ${end.line}</p></div>`);
    m.sting('badge');
    await m.wait(3.4);
    hand?.();
    m.view(null);

    const score = taken * 0.5 + (onBeat / cuts) * 0.25 + (caught / stunts.length) * 0.13 + brand * 0.12 - Math.min(0.1, hits * 0.03);
    const stars = score >= 0.76 ? 3 : score >= 0.5 ? 2 : score >= 0.24 ? 1 : 0;
    m.cut((u, t) => ({ pos: at(-9 + Math.sin(t * 0.05) * 3, 5.4, 13), look: at(3.4, 1.5, -1), fov: 48 }));
    m.sky(2, 2, 0);
    show = false;
    env.hide(false);
    env.stand(s, -1.4, 6.6, [-3.4, 5.2]);
    director.act = stars > 1 ? 'cheer' : 'idle';
    void dolly;
    void op;
    return m.done({
      stars, title: event.title,
      text: ['There’s a film in there. It’s hiding.', 'It’s a film! It has a beginning, a middle and a nice bit of road.', 'The client has watched it four times and is now crying at tea.', 'They’re playing it at the cinema. The mango people have forgiven you.'][stars],
      rows: [
        ['Shots the director asked for', `${Math.min(9, got)} of 9`, got >= 7, 'Read the line at the top as it changes: close, in front, or far behind.'],
        ['Stunts caught on camera', `${caught} of ${stunts.length}`, caught === stunts.length, 'Have the hero on your monitor when something goes bang.'],
        ['Cuts on the beat', `${onBeat} of ${cuts}`, onBeat >= cuts * 0.7, 'Cut as the ring closes, on the beat.'],
        ['The logo', ['Bigger. So much bigger', 'Painted on the hero', 'We never spoke of it'][said], said === 1, 'When the client rings, find the answer that suits you both.'],
        ['Light left', left > 0 ? `${Math.round(left)} seconds` : 'None at all', left > 0],
      ],
      real: { slug: 'btb', img: env.img('btb'), say: 'One Vibhor made for real', title: 'Break To Build' },
    });
  },
};
