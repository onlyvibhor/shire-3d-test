// Everything on Thursday: a launch, from the inside of the secret. Plan three days that build, chase down the
// one photograph that got out, and then turn the whole city over at once, hoarding by hoarding.
import * as THREE from 'three';
import { floorAt } from '../phys.js';
import { mix } from './kit.js';
import { Model, canvas } from './model.js';
import { spot, actor } from './sets.js';
import { clamp, caller, cue, dress } from './tools.js';

const UP = 0.42;
const DAYS = [
  { day: 'Monday', q: 'Monday. Nobody knows it exists. What do they see?', options: [
    { name: 'Just the hum. No picture', text: 'On every bus. Where’s it coming from?', color: '#a56bff', k: 1, say: 'Just… hmmm-hm-hmm. From nowhere. My mother will call the police.' },
    { name: 'A photo of the kettle', text: 'There it is.', color: '#8d8fa3', k: 0.3, say: 'So that’s it. That’s the secret gone. On a Monday.' },
    { name: '“Something is coming”', text: 'Something always is.', color: '#ffcf4a', k: 0.5, say: 'Everybody says that. A dentist said that to me last week.' },
  ] },
  { day: 'Tuesday', q: 'Tuesday. They’re humming it. Now what?', options: [
    { name: 'Tell them everything', text: 'Volts, litres, warranty.', color: '#8d8fa3', k: 0.35, say: 'Volts. On a Tuesday. Slow down, tiger.' },
    { name: 'Steam, on the hoardings', text: 'Real steam. No words. Same hum.', color: '#35c7d6', k: 1, say: 'Steam out of a hoarding. The fire station’s going to ring. Good.' },
    { name: 'Say nothing. Let them guess', text: 'Brave.', color: '#ffcf4a', k: 0.65, say: 'Say nothing. I can’t even say nothing about lunch.' },
  ] },
  { day: 'Wednesday', q: 'Wednesday. The day before. One more thing.', options: [
    { name: 'A poll: is it a bird?', text: 'It’s not a bird.', color: '#ffcf4a', k: 0.5, say: '“Is it a bird.” Sixty per cent will say bird.' },
    { name: 'A big red countdown', text: 'To the second.', color: '#ff8d97', k: 0.7, say: 'A countdown. People do love a number getting smaller.' },
    { name: 'One chai stall gets the kettle, early', text: 'No sign. Just the hum, and good chai.', color: '#58f0a0', k: 1, say: 'And everyone finds out from a chai wala. That’s how everyone finds out everything.' },
  ] },
];
export function kettle(k = 1) {
  const m = new Model().use('gloss');
  m.turn([[0.62, 0], [0.74, 0.06], [0.8, 0.3], [0.7, 0.72], [0.5, 1.0], [0.34, 1.08]], 0, 0, 0, '#e2407a', undefined, 36).ball(0.35, 0, 1.08, 0, '#ffcf4a', [1, 0.42, 1]).ball(0.09, 0, 1.27, 0, '#fff0df');
  m.tube([[0.66, 0.35, 0], [1.02, 0.5, 0], [1.12, 0.86, 0], [1.3, 0.98, 0]], 0.13, '#e2407a', 0.075, 16);
  m.tube([[-0.45, 0.98, 0], [-0.62, 1.55, 0], [0, 1.82, 0], [0.62, 1.55, 0], [0.45, 0.98, 0]], 0.055, '#ffcf4a', 0.055, 26);
  for (const e of [-1, 1]) m.ball(0.075, e * 0.2, 0.62, 0.72, '#1d102a', [1, 1.2, 0.5]).ball(0.09, e * 0.36, 0.45, 0.68, '#ff9fc0', [1, 0.6, 0.4]);
  m.tube([[-0.11, 0.48, 0.77], [0, 0.42, 0.79], [0.11, 0.48, 0.77]], 0.024, '#1d102a', 0.024, 10);
  const g = m.done();
  g.scale.setScalar(k);
  return g;
}

export const thursday = {
  id: 'thursday', name: 'Everything on Thursday', kind: 'Launch', thing: 'product launch', skills: ['story', 'nerve'], color: '#7ff0ff', set: 'thursday',
  line: 'Launch Gungun, a kettle that hums. Build the secret over three days, chase down the leak by car, then switch the whole city over, live.',
  async play(m) {
    const { env, C } = m;
    const S = env.sets.thursday;
    const { s, who } = S;
    const { lead, pr, maker } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    m.after(() => (Object.values(who).forEach((a) => a.home()), (S.left = undefined)));
    dress(m, (c, w, h) => {
      c.fillStyle = '#e2407a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffcf4a';
      c.font = '800 150px "Bricolage Grotesque", system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('Thursday.', w / 2, h * 0.6);
    });

    // ---------- the secret ----------
    await m.fade(() => {
      env.stand(s, 1.8, 0.9, [4, -0.4]);
      m.sky(0, 1, 0.6);
      m.music('walk:razorpay:1', 0.4);
      m.cut({ pos: at(0, 2.2, 10), look: at(0, 2.4, -4), fov: 46 });
    });
    maker.face(at(1.8, 0, 0.9)[0], at(1.8, 0, 0.9)[2]);
    m.pan({ pos: at(-1.6, 2.4, 7.4), look: at(0, 2.2, -4), fov: 50 }, { pos: at(-2.0, 2.2, 1.6), look: at(0.8, 1.8, -4.6), fov: 50 }, 6.5);
    await m.wait(0.7);
    await m.say(lead, 'Door shut? Phones away? Good. Nobody outside this room knows. It’s under the pink cloth.');
    const k0 = m.add(kettle(0.85));
    k0.position.set(...at(5.6, 1.5, -1.4));
    k0.rotation.y = s.yaw + 0.3;
    m.cut({ pos: at(3.0, 2.3, 1.5), look: at(5.0, 1.75, -1.0), fov: 40 });
    await m.say(maker, 'It’s a kettle. It’s called Gungun. When it boils it doesn’t scream. It hums. Whatever tune’s been stuck in your head.');
    m.cut({ pos: at(0.6, 1.9, 2.0), look: at(-1.6, 1.85, -0.4), fov: 38 });
    await m.say(lead, 'Eleven years he’s been working on it. On Thursday at eight o’clock, everyone finds out. All at once. We’ve got three days to make them want to.');
    let build = 0;
    const plan = [];
    for (const [i, d] of DAYS.entries()) {
      m.pan({ pos: at(-3.4 + i * 1.6, 2.6, -2.4), look: at(-2.4 + i * 1.9, 3.0, -9.9), fov: 52 }, { pos: at(-2.8 + i * 1.6, 2.7, -3.2), look: at(-2.2 + i * 1.9, 3.1, -9.9), fov: 48 }, 14);
      const o = d.options[await m.pick({ who: lead, q: d.q, options: d.options })];
      build += o.k / 3;
      plan.push(o);
      await m.say(i === 1 ? pr : lead, o.say);
    }

    // ---------- wednesday, ten at night ----------
    await m.fade(() => {
      m.sky(2, 2, 0);
      m.music('hush', 0);
      pr.at(...at(1.6, 0.4, 1.6), s.yaw + Math.PI);
      m.cut({ pos: at(-1.0, 1.9, -1.4), look: at(1.6, 1.8, 1.7), fov: 42 });
    });
    m.after(() => pr.at(...at(3.6, 0.4, -6.8), s.yaw - 0.5));
    m.sfx('ring');
    pr.act = 'angry';
    await m.say(pr, 'LEAK! There’s a LEAK! Somebody’s been at the cloth! A man on a scooter with a PHOTOGRAPH! He’s LEAVING!');
    const L = env.line(['razorpay', 'social', 'plaza', 'awards']);
    const long = L.at(-1).s;
    const road = (q, off = 0) => {
      q = clamp(q, 0, long - 0.5);
      let i = L.findIndex((p) => p.s >= q);
      i = Math.max(1, i);
      const [a, b] = [L[i - 1], L[i]];
      const u = clamp((q - a.s) / Math.max(0.001, b.s - a.s));
      const h = a.h + Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h)) * u;
      const x = mix(a.x, b.x, u) + Math.cos(h) * off;
      const z = mix(a.z, b.z, u) - Math.sin(h) * off;
      return { x, z, h, y: floorAt(x, z, mix(a.y, b.y, u) + 1, UP) };
    };
    const run = C.traffic.rival(env.spec('moto'), '#58f0a0');
    const was = run.struck;
    m.after(() => Object.assign(run, { on: false, y: -99, struck: was, tilt: 0, lean: 0, spinA: 0, loose: false }));
    let hits = 0;
    let hitT = 0;
    run.struck = () => hitT <= 0 && (hits++, (hitT = 1.4), m.sfx('honk'), m.sfx('tin'));
    let car = null;
    m.after(() => env.mounted() === car && env.off());
    const T = { s: 62, v: 0, off: 0 };
    const place = (dt) => {
      const want = Math.sin(m.t * 0.9) * 2.6 + Math.sin(m.t * 2.1) * 0.7;
      const d = (want - T.off) * Math.min(1, dt * 2);
      T.off += d;
      const p = road(T.s, T.off);
      Object.assign(run, { on: true, x: p.x, y: p.y, z: p.z, h: p.h + d * 6, v: T.v, loose: false, lean: d * 10 });
      run.obj.visible = true;
      run.obj.position.set(p.x, p.y, p.z);
      run.obj.rotation.set(0, p.h + d * 6 + (hitT > 0 ? Math.sin(hitT * 24) * 0.18 : 0), clamp(d * -14, -0.5, 0.5), 'YXZ');
      return p;
    };
    const paper = [];
    const photo = canvas(128, 128, (c) => {
      c.fillStyle = '#fff';
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = '#ffcf4a';
      c.fillRect(8, 8, 112, 90);
      c.fillStyle = '#e2407a';
      c.beginPath();
      c.arc(64, 62, 26, 0, 7);
      c.fill();
    });
    await m.fade(() => {
      env.shut(L);
      car = env.mount('roadster', road(22));
      m.hold(true);
      m.free();
      m.music('race', 0.95);
      place(0.1);
    });
    const thief = caller('The man on the scooter', '#58f0a0', 1.15);
    m.line(pr, 'That’s him! Green one! Stay on him! Get close and STAY close!');
    await m.wait(0.7);
    m.hold(false);
    m.keys([['move', 'Drive'], ['shift', 'Boost'], ['space', 'Handbrake']]);
    const heaps = [];
    let grip = 0;
    let left = 72 * m.more('nerve', 0.05);
    let dropT = 5;
    let said = 0;
    let got = false;
    await m.until((dt) => {
      left -= dt;
      hitT -= dt;
      const P = env.pos;
      m.remount(car, road(T.s - 18));
      const d = Math.hypot(run.x - P.x, run.z - P.z);
      const want = hitT > 0 ? 8 : d > 70 ? 11 : d > 36 ? 17 : d > 15 ? 22 : 24.5;
      const bend = Math.abs(Math.sin(road(T.s + 14).h - road(T.s).h));
      T.v += clamp(want * (1 - Math.min(0.4, bend * 0.55)) - T.v, -10 * dt, 9 * dt);
      T.s += T.v * dt;
      const p = place(dt);
      m.bed('scooter', 0.9, { rate: T.v / 24, pos: run, range: 75 });
      if (d < 17) (grip += dt / 6.5), m.rumble(0.2, 60);
      else grip = Math.max(0, grip - dt * 0.03);
      if (hitT > 1.35 && !run.told) (run.told = 1), (grip += 0.14), m.line(thief, 'Hey! This is a RENTAL!');
      if (hitT <= 0) run.told = 0;
      // things fall off the back
      if ((dropT -= dt) < 0 && T.s < long - 60) {
        dropT = 4.6;
        const g = new Model();
        for (let k = 0; k < 6; k++) g.box(0.8, 0.6, 0.6, ((k % 3) - 1) * 0.86, 0.31 + (k > 2 ? 0.62 : 0), 0, k % 2 ? '#c98f55' : '#58c090', [0, (k % 3) * 0.12, 0]);
        const o = m.add(g.done());
        o.position.set(p.x, p.y, p.z);
        o.rotation.y = p.h;
        heaps.push(o);
        m.sfx('carton');
        const f = m.add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: photo, side: THREE.DoubleSide })));
        paper.push({ f, t: 0, x: p.x, y: p.y + 1.6, z: p.z, h: p.h });
      }
      for (const q of paper) (q.t += dt), q.f.position.set(q.x + Math.sin(q.t * 3) * 0.8, q.y + 1.2 - q.t * 0.4, q.z + Math.cos(q.t * 2.3) * 0.6), q.f.rotation.set(q.t * 3, q.t * 4, 0), (q.f.visible = q.t < 6);
      for (const g of heaps) {
        if (!g.visible || Math.hypot(g.position.x - P.x, g.position.z - P.z) > 2.6) continue;
        g.visible = false;
        const h = env.heading();
        C.smash.planks(18, g.position, Math.sin(h) * 12, Math.cos(h) * 12, undefined, 0.8, { up: 5, spread: 4, wide: 1.8, h: 1.5 });
        m.sfx('wood');
        m.rumble(1, 200);
      }
      if (grip > 0.35 && !said) (said = 1), m.line(thief, 'It’s only ONE photo! It’s BLURRY!');
      if (grip > 0.7 && said === 1) (said = 2), m.line(thief, 'All right, it’s a very GOOD photo!');
      env.arrow(d > 18 ? p : null);
      m.hud({ time: left, goal: d < 17 ? 'Stay on him!' : `Catch the leak, ${Math.round(d)} m`, meters: [{ name: 'Nearly got him', v: grip, color: '#58f0a0' }] });
      got = grip >= 1;
      return got || left <= 0 || T.s >= long - 12;
    });
    env.arrow(null);
    m.hold(true);
    m.word(got ? 'Got him!' : 'He’s run out of petrol', got);
    m.bed('scooter', 0);
    m.sfx(got ? 'right' : 'cough');
    m.slow(0.35, 0.8);
    await m.wait(0.7);
    const end = road(Math.min(long - 20, T.s + 4), 0);
    const guy = actor({ name: 'The man on the scooter', color: '#58f0a0', voice: 1.15, act: 'think', seed: 0.39, fem: false, top: '#58c090', pants: '#3a4a6a', style: 'streetwear' });
    m.add(guy.root);
    const E = (f, sd, up) => [end.x + Math.sin(end.h) * f + Math.cos(end.h) * sd, end.y + up, end.z + Math.cos(end.h) * f - Math.sin(end.h) * sd];
    await m.fade(() => {
      m.hud(null);
      if (env.mounted() === car) env.off();
      const [x, , z] = E(-1.8, 0, 0);
      env.putAt(x, z, null, end.y + 1);
      env.state.heading = end.h;
      run.obj.position.set(...E(0.6, 1.5, 0));
      run.obj.rotation.set(0, end.h + 0.6, 0);
      guy.at(...E(0.4, 0, 0), end.h + Math.PI);
      m.music('hush', 0);
      m.cut({ pos: E(-2.6, -1.5, 1.75), look: E(0.5, 0.2, 1.5), fov: 40 });
    });
    m.each((dt) => guy.update(m.t, dt));
    await m.say(guy, 'I wasn’t going to SELL it! I heard the hum on Monday. On the bus. I can’t stop. I just wanted to know what it WAS.');
    const mercy = await m.pick({
      who: guy, q: 'Are you going to call the police?', secs: 12, late: 0, tall: true,
      options: [
        { name: '“Give me the photo. Go home.”', color: '#ffcf4a' },
        { name: '“Come and press the button with us tomorrow.”', color: '#58f0a0' },
        { name: '“Yes.”', color: '#ff8d97' },
      ],
    });
    guy.act = ['think', 'cheer', 'angry'][mercy];
    await m.say(guy, ['…Okay. Hm-hm-hmm. Sorry. It just comes out.', 'ME? The BUTTON? I’ll bring my mum!', 'For a KETTLE photo? They’ll laugh at you! …They’ll laugh at me.'][mercy]);

    // ---------- thursday, eight o'clock ----------
    const art = [canvas(512, 320, (c) => poster(c, 512, 320, 0)), canvas(512, 320, (c) => poster(c, 512, 320, 1)), canvas(512, 320, (c) => poster(c, 512, 320, 2))];
    const all = C.boards.boards.filter((b) => b.w > 3.2 && b.y < 26 && Math.hypot(b.x - s.x, b.z - s.z) < 420);
    // hop from one to the next, each a good way on from the last
    const route = [];
    let from = { x: s.x, z: s.z };
    const clear = (b, d) => {
      if (floorAt(b.x + Math.sin(b.yaw + 0.3) * d, b.z + Math.cos(b.yaw + 0.3) * d, b.y + 2, 1) > b.y - 1.6) return false;
      for (let q = 1; q <= d; q += 1) {
        const [x, z] = [b.x + Math.sin(b.yaw + 0.3) * q, b.z + Math.cos(b.yaw + 0.3) * q];
        if (!env.free(x, z, 0.3, Math.max(floorAt(x, z, b.y + 2, 1), b.y - 1.2))) return false;
      }
      return true;
    };
    while (route.length < 9) {
      const near = all.filter((b) => !route.includes(b) && !route.some((r) => Math.hypot(r.x - b.x, r.z - b.z) < 26)).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z)).slice(0, 24);
      const b = near.find((q) => clear(q, Math.min(13, q.w * 1.15 + 3.4)));
      if (!b) break;
      route.push((from = b));
    }
    const panels = route.map((b, i) => {
      const p = m.add(new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshBasicMaterial({ map: art[i % 3], toneMapped: false })));
      p.material.userData.looked = true;
      p.position.set(b.x + Math.sin(b.yaw) * 0.2, b.y, b.z + Math.cos(b.yaw) * 0.2);
      p.rotation.y = b.yaw;
      p.visible = false;
      return p;
    });
    await m.fade(() => {
      env.stand(s, 0, 1.0, [0, -4.6]);
      pr.at(...at(1.6, 0.4, 0.6), s.yaw + Math.PI);
      pr.act = 'phone';
      guy.at(...at(-3.0, 0.4, -0.2), s.yaw + Math.PI - 0.4);
      guy.root.visible = mercy === 1;
      run.on = false;
      run.obj.visible = false;
      m.sky(1, 'dusk', 0.9);
      m.cut({ pos: at(-4.6, 2.6, 1.6), look: at(0.8, 1.9, -5), fov: 50 });
    });
    S.left = 12;
    m.each((dt) => (S.left = Math.max(0, S.left - dt)));
    await m.say(lead, 'Eight o’clock. It goes hoarding to hoarding, right across the city. Hit it as the light gets there. Miss one and it’s a dark patch.');
    m.sfx('lights');
    m.line(mercy === 1 ? guy : maker, mercy === 1 ? 'I’m pressing it! I’m PRESSING it! Mum, look!' : 'Eleven years. …Go on, then.');
    m.music('festival', 0.95);
    await m.wait(1.6);
    // the button, and you on it
    const btn = m.add(new Model().use('metal').cyl(0.2, 0.26, 0.86, 0, 0.43, 0, '#c9ccd6').cyl(0.24, 0.24, 0.05, 0, 0.88, 0, '#2b2b33').done());
    btn.position.set(...at(0, 0.4, 0.42));
    const cap = m.add(new Model().use('gloss').cyl(0.17, 0.18, 0.1, 0, 0, 0, '#ff3048').done());
    cap.position.set(...at(0, 1.35, 0.42));
    m.cut((u, t) => ({ pos: at(1.75 - t * 0.12, 1.95, -1.5), look: at(0, 1.55, 0.85), fov: 36 }));
    env.acting.do('cPress', 1.25, true);
    await m.wait(0.68);
    cap.position.y -= 0.06;
    m.sfx('stamp');
    m.rumble(0.8, 160);
    await m.wait(1.3);
    // the light that runs from one to the next
    const spark = m.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#35f0ff').multiplyScalar(2.4), toneMapped: false })));
    spark.material.userData.looked = true;
    let lit = 0;
    let sum = 0;
    for (const [i, b] of route.entries()) {
      const secs = 1.75 - i * 0.075;
      const D = Math.min(13, b.w * 1.15 + 3.4);
      const a = b.yaw + 0.3;
      const pos = [b.x + Math.sin(a) * D, Math.max(b.y - 0.6, floorAt(b.x + Math.sin(a) * D, b.z + Math.cos(a) * D, b.y + 2, 1) + 1.4), b.z + Math.cos(a) * D];
      m.cut((_, t) => ({ pos: [pos[0], pos[1], pos[2]], look: [b.x, b.y - 0.4 + Math.sin(t) * 0.05, b.z], fov: 56 - Math.min(6, t * 3) }));
      document.body.classList.remove('is-cine');
      const h = await cue(m, { key: ['E', ['e', ' ', 'enter']], label: `Hoarding ${i + 1}`, secs, slack: 0.25, color: '#35f0ff', tick(u) {
        const q = clamp(u);
        const side = i % 2 ? 1 : -1;
        spark.position.set(b.x + Math.cos(b.yaw) * side * (1 - q) * (b.w / 2 + 16) + Math.sin(b.yaw) * 0.9, b.y + Math.sin(q * 9) * (1 - q) * 1.6, b.z - Math.sin(b.yaw) * side * (1 - q) * (b.w / 2 + 16) + Math.cos(b.yaw) * 0.9);
      } });
      sum += h / route.length;
      spark.position.y = -99;
      if (h) {
        lit++;
        panels[i].visible = true;
        C.confetti(b.x + Math.sin(b.yaw), b.z + Math.cos(b.yaw), ['#e2407a', '#ffcf4a', '#35c7d6'][i % 3], 34, b.y + b.h / 2);
        m.sfx('neon', { n: i });
        if (h > 0.8) m.word(['On it!', 'Beautiful!', 'Next!'][i % 3]);
      } else m.word('Dark patch', false), m.sfx('wrong');
      await m.wait(h ? 0.5 : 0.35);
    }
    m.view(null);
    spark.visible = false;

    // ---------- and there it is ----------
    const big = m.add(kettle(0.1));
    big.position.set(...at(0, 5.4, -4));
    big.rotation.y = s.yaw + 0.3;
    let grow = 0;
    m.each((dt) => {
      grow = Math.min(1, grow + dt * 0.42);
      const e = 1 - (1 - grow) ** 3;
      big.scale.setScalar(0.1 + e * 6.2 + Math.sin(m.t * 5) * 0.06 * e);
      big.rotation.z = Math.sin(m.t * 2.5) * 0.05;
      if (Math.random() < dt * 9) env.fx.puff(...at(8.4 * e, 5.4 + 6.6 * e, -4 - 1.9 * e), '#ffffff', 2, 1.6);
    });
    await m.fade(() => {
      m.sky(2, 2, 0);
      m.pan({ pos: at(-13, 3.4, 18), look: at(0, 11.4, -4), fov: 60 }, { pos: at(9, 9, 24), look: at(0, 11.2, -4), fov: 60 }, 8);
    });
    for (let i = 0; i < 4; i++) C.fireworks(...at(-14 + i * 9, 18, -18));
    m.sfx('crowd');
    m.sfx('boom');
    await m.wait(1.7);
    m.sfx('steam');
    m.view('<div class="ctitle"><h2>Gungun</h2><p>it hums</p></div>');
    m.sting('badge');
    await m.wait(3.2);
    m.view(null);
    m.music('hush', 0);
    m.bed('hum', 0.8, { rate: lit > 6 ? 1 : 0.3 });
    maker.act = 'cheer';
    m.cut({ pos: at(1.6, 2.0, 1.9), look: at(4.0, 1.85, -0.4), fov: 36 });
    maker.root.rotation.y = s.yaw - 0.8;
    await m.say(maker, lit > 6 ? 'There’s a man outside humming. I don’t know him. He’s humming my kettle.' : 'Half the city’s humming. The other half’s asking the first half to stop.');

    const chase = got ? clamp(0.6 + left / 60) : 0.12;
    const score = build * 0.3 + chase * 0.24 + sum * 0.34 + [0.06, 0.12, 0][mercy];
    const stars = score >= 0.76 ? 3 : score >= 0.52 ? 2 : score >= 0.34 ? 1 : 0;
    m.music('walk:razorpay:2', 0.5);
    m.cut((u, t) => ({ pos: at(-10 + Math.sin(t * 0.09) * 2, 3.6, 17), look: at(6.4, 7.4, -4), fov: 58 }));
    return m.done({
      stars, title: 'Gungun is out',
      text: ['It’s out. Quietly. Very, very quietly.', 'Thursday happened. Friday, people asked what it was.', 'By nine o’clock they were humming it back at us.', 'Nobody remembers seeing an ad. Everybody remembers Thursday.'][stars],
      rows: [
        ['Three days that built', plan.filter((o) => o.k === 1).length === 3 ? 'Every one of them' : build > 0.6 ? 'Mostly' : 'We told them on Monday', build > 0.75, 'Three days of posters should each say a little more than the last.'],
        ['The leak', got ? `Caught, ${Math.max(0, Math.round(left))} seconds left` : 'Ran out of petrol', got, 'Get within a car’s length of the scooter and stay there.'],
        ['The man on the scooter', ['Sent home, humming', 'Pressed the button', 'Told his mum about you'][mercy], mercy === 1, 'The man on the scooter is a fan. Treat him like one.'],
        ['Hoardings turned over', `${lit} of ${route.length}`, lit >= route.length - 1, 'Hit each hoarding as the light reaches it.'],
      ],
      real: { slug: 'passport', img: env.img('passport'), say: 'A real launch: one identity, everywhere', title: env.projects.passport.title },
    });
  },
};
function poster(c, w, h, k) {
  const [bg, a, b] = [['#ffcf4a', '#e2407a', '#1d102a'], ['#e2407a', '#ffcf4a', '#fff6ea'], ['#35c7d6', '#e2407a', '#1d102a']][k];
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  const x = k === 1 ? w * 0.71 : w * 0.28;
  const y = h * 0.62;
  c.fillStyle = a;
  c.beginPath();
  c.ellipse(x, y, 92, 80, 0, 0, 7);
  c.fill();
  c.lineWidth = 26;
  c.strokeStyle = a;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + 70, y + 6);
  c.quadraticCurveTo(x + 128, y - 10, x + 134, y - 62);
  c.stroke();
  c.lineWidth = 12;
  c.strokeStyle = b;
  c.beginPath();
  c.arc(x, y - 66, 60, Math.PI, 0);
  c.stroke();
  c.fillStyle = b;
  for (const e of [-1, 1]) c.beginPath(), c.ellipse(x + e * 24, y - 6, 8, 11, 0, 0, 7), c.fill();
  c.lineWidth = 6;
  c.beginPath();
  c.arc(x, y + 14, 14, 0.2, Math.PI - 0.2);
  c.stroke();
  c.font = `800 ${[54, 66, 48][k]}px "Bricolage Grotesque", sans-serif`;
  c.textAlign = 'center';
  const tx = k === 1 ? w * 0.26 : w * 0.74;
  if (k === 0) c.fillText('Hmm', tx, h * 0.42), c.fillText('hm hmm.', tx, h * 0.68);
  else if (k === 1) c.fillText('Gungun', tx, h * 0.5), (c.font = '700 34px "Inter Tight", sans-serif'), c.fillText('It hums.', tx, h * 0.66);
  else c.fillText('You’re', tx, h * 0.34), c.fillText('humming', tx, h * 0.57), c.fillText('it.', tx, h * 0.8);
}
