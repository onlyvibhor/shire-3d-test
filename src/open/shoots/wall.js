import { Model } from './model.js';
// Biggest Wall in the City: one picture, one line, one night. Hang off the roof in a cradle and paint it, while
// a man on the next rope paints it grey again. Then the sun comes up, and people get three seconds.
import { alongHands } from './acting.js';
import { createWind } from './wind.js';
import * as THREE from 'three';
import { mix } from './kit.js';
import { spot, actor } from './sets.js';
import { WALL, bare } from './places.js';
import { clamp, caller, Crowd, holdButton } from './tools.js';

const [CW, CH] = [1024, 614];
const cloud = (c, x, y, r, f) => {
  c.fillStyle = f;
  c.beginPath();
  for (const [a, b, k] of [[-1.1, 0.2, 0.7], [-0.4, -0.3, 0.9], [0.5, -0.2, 0.8], [1.2, 0.2, 0.6], [0, 0.3, 0.9]]) c.moveTo(x + a * r + k * r, y + b * r), c.arc(x + a * r, y + b * r, k * r, 0, 7);
  c.fill();
};
function brolly(c, x, y, r, a = '#ffcf4a', b = '#ff7a3c') {
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 ? b : a;
    c.beginPath();
    c.moveTo(x, y - r * 0.98);
    c.quadraticCurveTo(x + (i - 3) * r * 0.42, y - r * 0.8, x + ((i - 3) / 3) * r, y);
    c.quadraticCurveTo(x + ((i - 2.5) / 3) * r, y - r * 0.16, x + ((i - 2) / 3) * r, y);
    c.quadraticCurveTo(x + (i - 2) * r * 0.42, y - r * 0.8, x, y - r * 0.98);
    c.fill();
  }
  c.strokeStyle = '#1d102a';
  c.lineWidth = r * 0.05;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, y - r * 0.1);
  c.lineTo(x, y + r * 0.75);
  c.arc(x - r * 0.12, y + r * 0.75, r * 0.12, 0, Math.PI);
  c.stroke();
}
const rain = (c, col) => {
  c.strokeStyle = col;
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % (CW + 80);
    const y = (i * 97) % CH;
    c.moveTo(x, y);
    c.lineTo(x - 14, y + 40);
  }
  c.stroke();
};
const PICS = [
  { id: 'cat', name: 'One dry cat', text: 'The whole street’s wet. He isn’t.', color: '#ffcf4a', k: 1, draw(c) {
    c.fillStyle = '#2b4a8a';
    c.fillRect(0, 0, CW, CH);
    rain(c, '#6f93d8');
    c.fillStyle = '#ffcf4a';
    c.beginPath();
    c.ellipse(700, 566, 250, 46, 0, 0, 7);
    c.fill();
    brolly(c, 700, 300, 215);
    c.fillStyle = '#1d102a';
    c.beginPath();
    c.ellipse(700, 500, 74, 78, 0, 0, 7);
    c.ellipse(700, 402, 56, 50, 0, 0, 7);
    c.moveTo(650, 384), c.lineTo(652, 322), c.lineTo(692, 360);
    c.moveTo(750, 384), c.lineTo(748, 322), c.lineTo(708, 360);
    c.fill();
    c.lineWidth = 22;
    c.strokeStyle = '#1d102a';
    c.beginPath();
    c.moveTo(762, 545);
    c.quadraticCurveTo(850, 556, 832, 470);
    c.stroke();
    c.fillStyle = '#ffcf4a';
    for (const e of [-1, 1]) c.beginPath(), c.ellipse(700 + e * 23, 400, 13, 7, 0, 0, 7), c.fill();
  } },
  { id: 'huge', name: 'An umbrella over the whole wall', text: 'People will stand under it. Watch.', color: '#ff4f9e', k: 0.9, draw(c) {
    c.fillStyle = '#e2407a';
    c.fillRect(0, 0, CW, CH);
    rain(c, '#f587ab');
    brolly(c, 512, 330, 480, '#fff0df', '#ffcf4a');
  } },
  { id: 'range', name: 'All fourteen models, in a row', text: 'With prices.', color: '#8d8fa3', k: 0.3, draw(c) {
    c.fillStyle = '#d9ecec';
    c.fillRect(0, 0, CW, CH);
    c.font = '700 22px "Inter Tight", sans-serif';
    for (let i = 0; i < 14; i++) {
      const [x, y] = [90 + (i % 7) * 141, 150 + Math.floor(i / 7) * 190];
      brolly(c, x, y, 54, ['#e2407a', '#1f8f8a', '#ff7a3c', '#6a4ad0'][i % 4], '#fff0df');
      c.fillStyle = '#1d102a';
      c.textAlign = 'center';
      c.fillText(`₹${299 + i * 40}`, x, y + 82);
    }
  } },
];
const LINES = [
  { id: 'let', name: 'Let it.', text: 'Two words. One’s “it”.', color: '#58f0a0', k: 1 },
  { id: 'long', name: 'Quality umbrellas for every member of the family since 1962', text: 'All of it’s true.', color: '#8d8fa3', k: 0.25 },
  { id: 'logo', name: 'BAARISH', text: 'Just the name. Really, really big.', color: '#ffcf4a', k: 0.6 },
];
function draw(c, pic, line, extra) {
  pic.draw(c);
  c.textAlign = 'left';
  c.fillStyle = pic.id === 'range' ? '#1d102a' : '#fff6ea';
  const F = '"Bricolage Grotesque", sans-serif';
  if (line.id === 'let') {
    c.font = `800 ${pic.id === 'cat' ? 190 : 150}px ${F}`;
    if (pic.id === 'huge') (c.textAlign = 'center'), (c.fillStyle = '#fff6ea'), c.fillText('Let it.', 512, 560);
    else if (pic.id === 'cat') c.fillText('Let', 60, 300), c.fillText('it.', 60, 470);
    else c.fillText('Let it.', 60, 560);
  } else if (line.id === 'long') {
    c.font = `800 40px ${F}`;
    ['Quality umbrellas for every', 'member of the family', 'since 1962'].forEach((t, i) => c.fillText(t, 44, (pic.id === 'cat' ? 90 : 470) + i * 46));
  } else {
    c.font = `800 ${pic.id === 'cat' ? 118 : 200}px ${F}`;
    c.textAlign = pic.id === 'cat' ? 'left' : 'center';
    c.fillText('BAARISH', pic.id === 'cat' ? 30 : 512, pic.id === 'cat' ? 160 : 570);
  }
  if (line.id !== 'logo') (c.font = `800 44px ${F}`), (c.textAlign = 'right'), (c.fillStyle = pic.id === 'range' ? '#1d102a' : '#fff6ea'), c.fillText('Baarish Umbrellas', CW - 34, CH - 26);
  if (extra) {
    c.fillStyle = '#fff';
    c.fillRect(30, 440, 300, 144);
    c.fillStyle = '#1d102a';
    c.textAlign = 'left';
    c.font = '700 19px "Inter Tight", sans-serif';
    ['14 branches. Closed Tuesdays.', 'Call, write, fax or visit', 'Next to the old post office,', 'not the new post office', '*Umbrella not included'].forEach((t, i) => c.fillText(t, 42, 466 + i * 25));
    for (let i = 0; i < 49; i++) if ((i * 7) % 3) c.fillRect(CW - 130 + (i % 7) * 15, 24 + Math.floor(i / 7) * 15, 13, 13);
  }
}

export const wall = {
  id: 'wall', name: 'Biggest Wall in the City', kind: 'Outdoor', thing: 'giant mural', skills: ['nerve', 'story'], color: '#ff9a5c', set: 'wall',
  line: 'Put Baarish Umbrellas on the biggest wall in the city: choose what goes up, then paint it from a hanging cradle before the grey crew paint you out.',
  async play(m) {
    const { env, C, state } = m;
    const S = env.sets.wall;
    const { s, who, tex, cradles } = S;
    const { art, painter, rival } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    const g = tex.image.getContext('2d');
    m.after(() => {
      Object.values(who).forEach((a) => a.home());
      cradles[0].at(-5, 3.2);
      cradles[1].at(6.4, 7.4);
    });

    // ---------- a wall ----------
    await m.fade(() => {
      bare(g, CW, CH);
      tex.needsUpdate = true;
      env.stand(s, 3.4, 6.2, [4, 4]);
      m.sky(1, 1, 0);
      m.music('walk:plaza:1', 0.4);
      m.cut({ pos: at(-1, 1.2, 13), look: at(0, 7.4, -9), fov: 56 });
    });
    for (const a of [art, painter]) a.face(at(3.4, 0, 6.2)[0], at(3.4, 0, 6.2)[2]);
    m.pan({ pos: at(-3, 0.9, 14), look: at(0, 8.6, -9), fov: 58 }, { pos: at(1, 2.4, 12), look: at(2, 4.0, -5), fov: 50 }, 6.5);
    await m.wait(0.7);
    await m.say(art, 'Two hundred square metres. Everybody in the city drives past it. For three seconds. Looking at their phone.');
    m.cut({ pos: at(2.3, 1.6, 6.6), look: at(3.0, 1.5, 3.6), fov: 42 });
    await m.say(painter, 'It’s for Baarish. They make umbrellas. It’s monsoon on Monday. We paint tonight. We get one go, sir. Paint’s not a computer.');
    m.pan({ pos: at(0.6, 1.9, 8.8), look: at(3.8, 1.4, 4.0), fov: 46 }, { pos: at(6.6, 1.9, 8.8), look: at(3.8, 1.4, 4.0), fov: 46 }, 40);
    const pic = PICS[await m.pick({ who: art, q: 'One picture. It has to work at sixty.', options: PICS })];
    const line = LINES[await m.pick({ who: art, q: 'And how many words can you read in three seconds?', options: LINES })];
    env.pose('phone');
    m.sfx('ring');
    const client = caller('Baarish Umbrellas, on the phone', '#8fd0ff', 0.8);
    m.cut({ pos: at(2.1, 1.7, 7.7), look: at(3.4, 1.55, 6.1), fov: 40 });
    const extra = (await m.pick({
      who: client, q: 'Wonderful! Just add the address, the phone number, all fourteen branches, and a code to scan. There’s plenty of room!', secs: 12, late: 0, tall: true,
      options: [
        { name: '“Of course. I’ll put it all on.”', color: '#ff8d97' },
        { name: '“Nobody reads a wall. They remember it.”', color: '#58f0a0' },
        { name: '“Put your best thing on it. Which one is it?”', color: '#ffcf4a' },
      ],
    })) === 0;
    await m.say(client, extra ? 'Lovely! And the fax number.' : 'Hm. …My father would have said that. He was annoying too. All right.');
    env.pose(null);
    const final = document.createElement('canvas');
    [final.width, final.height] = [CW, CH];
    draw(final.getContext('2d'), pic, line, extra);

    // ---------- the other crew ----------
    m.cut({ pos: at(6.6, 1.75, -0.6), look: at(9.6, 1.7, -3.3), fov: 38 });
    rival.face(at(6.6, 0, -0.6)[0], at(6.6, 0, -0.6)[2]);
    await m.say(rival, 'This wall’s ours. Grey and Sons. We’ve painted it grey since 1974. It’s a good grey. It’s got NOTHING to say. That’s the point of it.');
    const deal = await m.pick({
      who: rival, q: 'So here’s how it’ll go. You paint. We paint over it. Problem?', secs: 11, late: 1, tall: true,
      options: [
        { name: '“Have some chai first. Long night.”', color: '#58f0a0' },
        { name: '“Whoever has more wall when the sun’s up, keeps it.”', color: '#ffcf4a' },
        { name: '“What a lovely grey. Which one is it? Boring?”', color: '#ff8d97' },
      ],
    });
    await m.say(rival, ['…Is there sugar in this? Hm. We’ll start in ten minutes, then.', 'Done. I’m up at four every day, son. You’ll be asleep by two.', 'BORING? It’s called DOVE. Right. RIGHT. Get the big rollers!'][deal]);
    let lead = [9, 4, 1][deal];
    const keen = [0.9, 1, 1.22][deal];

    // ---------- the night ----------
    const { w, h, y, z } = WALL;
    const NX = 42;
    const NY = 25;
    const mine = new Uint8Array(NX * NY);
    let count = 0;
    const foe = actor({ name: 'Grey', act: 'cRoller', seed: 0.47, fem: false, top: '#8d8fa3', pants: '#5b5b66' });
    m.add(foe.root);
    let dirty = false;
    const grey = document.createElement('canvas');
    [grey.width, grey.height] = [CW, CH];
    {
      const c = grey.getContext('2d');
      c.fillStyle = '#a9abb5';
      c.fillRect(0, 0, CW, CH);
      c.fillStyle = 'rgba(80,80,95,0.09)';
      for (let i = 0; i < 90; i++) c.fillRect((i * 61) % CW, 0, 14, CH);
    }
    const px = (x) => ((x + w / 2) / w) * CW;
    const py = (Y) => (1 - (Y - y) / h) * CH;
    const dab = (from, x, Y, r, own, rag = 9) => {
      const [a, b, q] = [px(x), py(Y), (r / w) * CW];
      g.save();
      g.beginPath();
      for (let i = 0; i <= 26; i++) {
        const t = (i / 26) * 6.283;
        const k = q * (1 + (Math.sin(t * rag + x * 9) * 0.5 + Math.sin(t * 5 + Y * 7) * 0.5) * 0.07);
        g[i ? 'lineTo' : 'moveTo'](a + Math.cos(t) * k, b + Math.sin(t) * k);
      }
      g.clip();
      g.drawImage(from, Math.max(0, a - q * 1.2), Math.max(0, b - q * 1.2), q * 2.4, q * 2.4, Math.max(0, a - q * 1.2), Math.max(0, b - q * 1.2), q * 2.4, q * 2.4);
      g.restore();
      dirty = true;
      const [cx, cy] = [((x + w / 2) / w) * NX, ((Y - y) / h) * NY];
      const cr = (r / w) * NX;
      for (let j = Math.max(0, Math.floor(cy - cr)); j <= Math.min(NY - 1, cy + cr); j++) for (let i = Math.max(0, Math.floor(cx - cr)); i <= Math.min(NX - 1, cx + cr); i++) {
        if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy) > cr || mine[j * NX + i] === own) continue;
        count += own ? 1 : -1;
        mine[j * NX + i] = own;
      }
    };
    const wind = createWind(m, { onFoot: false, colors: ['#ff9a1f', '#8fae4a', '#d9785a', '#fff0df'] });
    let hang = true;
    const you = { x: -6, Y: y + 1.2, vx: 0, vy: 0, tilt: 0 };
    const him = { x: 8, Y: y + h - 1.4, vx: 0, vy: 0, tilt: 0, stun: 0, tx: 6, tY: 9, think: 0 };
    // a roller each, wet with whichever paint it is
    const roller = (color) => {
      const g = m.add(new Model().use('matt').cyl(0.022, 0.022, 1.0, 0, 0, 0.5, '#c98f55', [Math.PI / 2, 0, 0]).use('metal').box(0.02, 0.2, 0.02, 0, 0.09, 1.0, '#c9ccd6').use('gloss').cyl(0.085, 0.085, 0.44, 0, 0.19, 1.04, color, [0, 0, Math.PI / 2]).done());
      return g;
    };
    const rolls = [[roller(pic.color), env.player], [roller('#a9abb5'), foe.p]];
    m.each(() => rolls.forEach(([o, p], i) => {
      o.visible = hang && (i ? foe.act === 'cRoller' : env.acting.hands === 'cRoller' && !env.acting.one);
      if (o.visible) alongHands(p, o);
    }));
    let near = 0;
    const hold = () => {
      cradles[0].at(you.x, you.Y - 0.9, you.tilt);
      cradles[1].at(him.x, him.Y - 0.9, him.tilt);
      const [a, b, c] = at(you.x, you.Y - 0.82, z + 1.05);
      state.pos.set(a, b, c);
      state.vy = 0;
      state.vx = state.vz = 0;
      state.heading = s.yaw + Math.PI + clamp(you.vx * 0.12, -0.5, 0.5);
      foe.root.position.set(...at(him.x, him.Y - 0.82, z + 1.05));
      foe.root.rotation.y = s.yaw + Math.PI;
    };
    await m.fade(() => {
      m.sky(2, 2, 0);
      m.music('grid', 0.7);
      env.pose('cRoller');
      rival.root.visible = false;
      m.hold(true);
      hold();
      // (in close when you're hanging on, so you can see what you're hanging on to)
      m.rig(() => ({
        pos: at(mix(you.x * 0.42, you.x + (you.x < 0 ? 3.4 : -3.4), near), mix(7.4 + (you.Y - 7.6) * 0.25, you.Y + 0.4, near), mix(innerWidth < innerHeight ? 19 : 8.6, z + 6.2, near)),
        look: at(mix(you.x * 0.5, you.x, near), mix(7.3 + (you.Y - 7.6) * 0.3, you.Y, near), z), fov: mix(58, 50, near),
      }));
    });
    m.after(() => (rival.root.visible = true));
    // (after everything else has had its say about where you are)
    m.each(() => hang && hold());
    m.line(painter, 'Move the cradle, the roller does the rest! Throw a bucket when you need a lot of wall in a hurry!');
    const grip = holdButton(m, 'Hold on to the ropes');
    m.keys([['move', 'Move the cradle'], ['e', 'Throw a bucket'], ['space', 'Hold on in the wind']]);
    const T0 = 78 * m.more('nerve', 0.04);
    let left = T0;
    let buckets = 3 + (env.skill('nerve') > 2 ? 1 : 0);
    let gustT = 11;
    let gustW = 0;
    let splat = 0;
    let last = 0;
    const fly = [];
    const lob = () => {
      if (!buckets) return m.sfx('wrong');
      buckets--;
      m.sfx('whoosh');
      env.acting.do('cHeave', 0.6);
      const near = Math.hypot(him.x - you.x, him.Y - you.Y) < 7.5;
      const tx = near ? him.x : clamp(you.x + (Math.abs(you.vx) > 0.6 ? Math.sign(you.vx) : you.x < 0 ? 1 : -1) * 4.2, -w / 2 + 1, w / 2 - 1);
      const tY = near ? him.Y : clamp(you.Y + (you.vy > 0.6 ? 2.6 : you.vy < -0.6 ? -2.6 : 0), y + 1, y + h - 1);
      const o = m.add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshStandardMaterial({ color: pic.color, roughness: 0.3 })));
      o.material.userData.looked = true;
      fly.push({ o, u: 0, x0: you.x, Y0: you.Y, tx, tY });
    };
    m.each((dt) => foe.update(m.t, dt));
    let texT = 0;
    await m.until((dt) => {
      left -= dt;
      const a = m.axis();
      // the wind has a go
      if ((gustT -= dt) < 0) (gustW = Math.random() < 0.5 ? -1 : 1), (gustT = 12), wind.blow(2.4, 1, s.yaw + (gustW * Math.PI) / 2, 1.0), m.sfx('creak'), m.line(painter, gustW > 0 ? 'WIND! From the left! HOLD ON!' : 'WIND! From the right! HOLD ON!', 1.6), m.sfx('flap');
      const brace = grip.on;
      grip.show(wind.warned || wind.on, brace);
      near = mix(near, brace ? 0.85 : 0, Math.min(1, dt * 4));
      if (env.acting.hands !== (brace ? 'cBrace' : 'cRoller')) env.pose(brace ? 'cBrace' : 'cRoller');
      wind.round(state.pos);
      wind.update(dt);
      foe.gust = 0;
      env.player.gust = wind.k > 0.25 ? wind.k * (brace ? 0.5 : 1) : 0;
      const shove = wind.on ? gustW * wind.k * 6.4 : 0;
      const roll = clamp(Math.hypot(you.vx, you.vy) / 5);
      m.bed('roller', roll > 0.05 ? 0.3 + roll * 0.5 : 0, { rate: roll });
      you.vx += (a.x * (brace ? 1.2 : 5.4) + shove * (brace ? 0.1 : 1) - you.vx) * Math.min(1, dt * 3.4);
      you.vy += (a.y * (brace ? 1.2 : 4.6) - you.vy) * Math.min(1, dt * 4.2);
      you.x = clamp(you.x + you.vx * dt, -w / 2 + 0.7, w / 2 - 0.7);
      you.Y = clamp(you.Y + you.vy * dt, y + 0.5, y + h - 0.5);
      you.tilt = mix(you.tilt, clamp(-you.vx * 0.035, -0.22, 0.22) + Math.sin(m.t * 2) * 0.012 + (wind.k > 0.3 ? Math.sin(m.t * 6) * 0.09 * wind.k * (brace ? 0.4 : 1) : 0), Math.min(1, dt * 5));
      if ((splat -= dt) < 0 && Math.hypot(you.vx, you.vy) > 0.25) (splat = 0.05), (env.player.stroke = Math.sin(m.t * 8)), dab(final, you.x, you.Y, 1.02, 1);
      // and so does he: he goes where there's most of yours
      lead -= dt;
      him.stun -= dt;
      if (him.stun <= 0 && lead <= 0) {
        if ((him.think -= dt) < 0) {
          him.think = 1.5;
          let bs = -1e9;
          for (let k = 0; k < 40; k++) {
            const i = Math.floor(Math.random() * NX);
            const j = Math.floor(Math.random() * NY);
            const qx = ((i + 0.5) / NX - 0.5) * w;
            const qY = y + ((j + 0.5) / NY) * h;
            let sum = 0;
            for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) sum += mine[clamp(j + v, 0, NY - 1) * NX + clamp(i + u, 0, NX - 1)];
            const sc = sum - Math.hypot(qx - him.x, qY - him.Y) * 1.3 - (Math.hypot(qx - you.x, qY - you.Y) < 3 ? 8 : 0);
            if (sc > bs) (bs = sc), (him.tx = qx), (him.tY = qY);
          }
        }
        const dx = him.tx - him.x;
        const dY = him.tY - him.Y;
        const d = Math.hypot(dx, dY) || 1;
        const v = Math.min(3.1 * keen, d * 3);
        him.vx = (dx / d) * v + shove * 0.5;
        him.x = clamp(him.x + him.vx * dt, -w / 2 + 0.7, w / 2 - 0.7);
        him.Y = clamp(him.Y + (dY / d) * v * dt, y + 0.5, y + h - 0.5);
        if (Math.round(m.t * 14) !== Math.round((m.t - dt) * 14)) dab(grey, him.x, him.Y, 0.78, 0, 7);
        foe.act = 'cRoller';
        foe.p.stroke = Math.sin(m.t * 7);
      } else if (him.stun > 0) foe.act = 'cSplat';
      him.tilt = mix(him.tilt, clamp(-him.vx * 0.035, -0.2, 0.2), Math.min(1, dt * 4));
      for (const f of [...fly]) {
        f.u += dt / 0.55;
        const u = Math.min(1, f.u);
        f.o.position.set(...at(mix(f.x0, f.tx, u), mix(f.Y0, f.tY, u) + Math.sin(u * Math.PI) * 1.6, z + 1.6 + Math.sin(u * Math.PI) * 1.8 - u * 1.4));
        if (u < 1) continue;
        fly.splice(fly.indexOf(f), 1);
        f.o.visible = false;
        dab(final, f.tx, f.tY, 2.5, 1, 11);
        m.sfx('splat');
        m.rumble(1, 160);
        C.confetti(...((q) => [q[0], q[2]])(at(f.tx, 0, z + 1)), pic.color, 26, s.y + f.tY);
        if (Math.hypot(him.x - f.tx, him.Y - f.tY) < 2.2) (him.stun = 5), m.word('Direct hit!'), m.line(rival, ['MY OVERALLS! These were GREY!', 'I’m… I’m colourful. I hate it.', 'Forty years! Never been PINK!'][buckets % 3]);
        else m.word('Splat!');
      }
      if (dirty && (texT -= dt) < 0) (texT = 0.07), (dirty = false), (tex.needsUpdate = true);
      const u = 1 - left / T0;
      if (Math.floor(u * 24) !== last) (last = Math.floor(u * 24)), u > 0.62 && m.sky(2, 'dawn', clamp((u - 0.62) / 0.38));
      if (buckets) m.action(`Throw a bucket (${buckets})`, 'e', lob);
      else m.action(null);
      m.hud({ time: left, goal: left < 14 ? 'Sun’s nearly up!' : 'Paint the wall', meters: [{ name: 'Yours', v: count / (NX * NY), color: '#58f0a0' }] });
      return left <= 0 || count >= NX * NY * 0.985;
    });
    m.action(null);
    m.view(null);
    wind.left = 0;
    m.each((dt) => wind.k > 0.01 && wind.update(dt));
    tex.needsUpdate = true;
    const mineK = count / (NX * NY);
    fly.forEach((f) => (f.o.visible = false));

    // ---------- three seconds ----------
    m.bed('roller', 0);
    m.bed('wind', 0);
    m.music('hush', 0);
    await m.fade(() => {
      m.hud(null);
      hang = false;
      env.pose(null);
      foe.root.visible = false;
      rival.root.visible = true;
      env.stand(s, 3.4, 6.2, [0, -9]);
      cradles[0].at(-8.4, 1.2);
      cradles[1].at(8.4, 1.2);
      m.sky(0, 0, 0);
      m.cut((_, t) => ({ pos: at(-15 + t * 1.6, 1.7, 13.4), look: at(-9 + t * 2.2, 5, -9), fov: 50 }));
    });
    m.music('story:1', 0.4);
    await m.say(art, 'Morning. Here they come. They get as long as it takes to drive past. Count it.');
    m.sfx('whoosh');
    m.view('<div class="cwin"></div>');
    m.cut((u) => ({ pos: at(mix(-15, 15, u), 1.5, 14.6), look: at(mix(-7, 5, u), 5.6 + u * 0.8, -9), fov: 62 }), 3);
    for (const n of ['1', '2', '3']) m.word(n), m.sfx('tick'), await m.wait(1.0);
    m.view(null);
    const read = pic.k * 0.4 + line.k * 0.35 + (extra ? 0 : 0.25);
    const seen = clamp((mineK - 0.35) / 0.5);
    const land = read * (0.3 + 0.7 * seen);
    const crowd = new Crowd(m, 14);
    const n = Math.round(2 + land * 11);
    await m.fade(() => {
      for (let i = 0; i < n; i++) {
        const [a, b, c] = at(-6 + (i % 7) * 1.2, 0, -2.6 + Math.floor(i / 7) * 1.4);
        crowd.put(a, b, c, s.yaw + Math.PI, { mood: i % 3 ? 0 : 1 });
      }
      m.cut((_, t) => ({ pos: at(-7 + t * 0.35, 1.8, 6), look: at(0, 5.6, -9), fov: 60 }));
    });
    m.each((dt) => crowd.update(m.t, dt));
    const folk = [caller('A bus driver', '#ffcf4a', 0.75), caller('A schoolgirl', '#ff9fd0', 1.6), caller('A man on a scooter', '#7fe0d0', 1.0)];
    await m.say(folk[0], seen < 0.35 ? 'The grey wall? With the… bit on it?' : pic.id === 'cat' ? 'The cat! The dry cat! I went round again to look at him.' : pic.id === 'huge' ? 'I slowed down. I thought it was going to rain. Then I thought, let it.' : 'Umbrellas. Lots. Something was two hundred and ninety nine?');
    await m.say(folk[1], extra ? 'There was a lot of writing. We were past it by “closed Tuesdays”.' : line.id === 'let' ? '“Let it.” I’ve been saying it all day. Mum says stop.' : line.id === 'logo' ? 'It said Baarish. Very loudly.' : 'It started “Quality umbrellas for every”… and then we turned left.');
    if (land > 0.55) {
      m.cut({ pos: at(6.9, 1.75, -0.8), look: at(9.6, 1.7, -3.3), fov: 38 });
      await m.say(rival, 'I’ve looked at that wall for forty years. First time it’s looked back. …Don’t tell my sons.');
    } else await m.say(folk[2], 'What wall?');

    const score = land * 0.62 + mineK * 0.38;
    const stars = score >= 0.84 ? 3 : score >= 0.56 ? 2 : score >= 0.28 ? 1 : 0;
    if (stars === 3) C.confetti(...((q) => [q[0], q[2]])(at(0, 0, -4)), pic.color, 90, s.y + 8);
    m.music('walk:plaza:0', 0.5);
    m.cut((u, t) => ({ pos: at(-6 + Math.sin(t * 0.09) * 1.5, 2.6, 12), look: at(5.4, 5.8, -9), fov: 62 }));
    return m.done({
      stars, title: line.id === 'let' ? '“Let it.”' : 'Baarish, on the wall',
      text: ['It’s a very big wall to say nothing on.', 'Some of it stuck. Mostly the paint.', 'People look up from their phones. On a road. That’s everything, that is.', 'It rained on Monday. Everyone stood in front of the wall and let it.'][stars],
      rows: [
        ['Wall that’s yours', `${Math.round(mineK * 100)}%`, mineK > 0.7, 'Keep moving, and throw a bucket when he’s near. It stops him.'],
        ['The picture', pic.name, pic.k > 0.8, 'Choose a picture that still works from a moving bus.'],
        ['Read in three seconds', line.k > 0.8 && !extra ? 'All of it' : extra ? 'Up to “closed Tuesdays”' : line.k > 0.5 ? 'The name' : 'Four words of eleven', line.k > 0.5 && !extra, 'Three seconds is three words. Turn down the extras.'],
        ['Grey and Sons', ['Had chai', 'Lost the bet fair and square', 'Still upset about “Dove”'][deal], deal === 0],
      ],
      real: { slug: 'btb', img: env.img('btb'), say: 'A real idea you get in one look', title: 'Break To Build' },
    });
  },
};
