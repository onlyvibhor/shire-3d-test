// First Edition: a front page. Argue it out with the night editor, get four inks to land on top of each other,
// then ride it round the city and throw it at people's doors before the sun comes up.
import * as THREE from 'three';
import { floorAt, collide } from '../phys.js';
import { mix } from './kit.js';
import { Model, scallop } from './model.js';
import { makeCow, makeDog } from './animals.js';
import { actor, spot, paperTex, paperMat } from './sets.js';

const UP = 0.42; // (what a wheel can climb)

const PICS = [
  { name: 'The founder, lit like a captain', text: 'Floodlights behind her, tiffin under one arm.', color: '#ff7a3c', draw: founder },
  { name: 'One enormous lunchbox', text: 'Bigger than the news. Shinier, too.', color: '#ffcf4a', draw: lunchbox },
  { name: 'Almost nothing', text: 'A whole empty page, and one small tiffin.', color: '#7fe0d0', draw: nothing },
];
const HEADS = [
  { name: 'Lunch just hit a six', text: 'Everyone’s still thinking about the match.', color: '#ff4f9e' },
  { name: 'She packed forty lunches. Then forty thousand', text: 'The whole story, in one breath.', color: '#a56bff' },
  { name: 'Turn to page two. We dare you', text: 'There is nothing on page two.', color: '#35c7d6' },
];
const LAYS = [
  { name: 'Picture wins', text: 'Edge to edge. The words can stand in it.', color: '#ffb02e' },
  { name: 'Words win', text: 'Type you can read from a moving bus.', color: '#58f0a0' },
];
const QUIZ = [
  { q: 'That pink glows on your screen. What will newsprint do to it?', a: ['Make it glow more', 'Drink it, and turn it dull', 'Nothing, pink is pink'], ok: 1, yes: 'Right. So we push the pink before it sinks.', no: 'It drinks it. Paper is thirsty. Push that pink up!' },
  { q: 'Who reads a front page first?', a: ['The person who bought it', 'Their boss', 'Whoever’s across the train from them'], ok: 2, yes: 'Exactly. We’re designing for the seat opposite.', no: 'The seat opposite! Always the seat opposite.' },
  { q: 'Four minutes to press, and it says “statrup”. Do we stop?', a: ['Stop everything and fix it', 'Nobody will notice', 'Tell them it’s the brand name'], ok: 0, yes: 'Stop the press! …I’ve waited thirty years to say that.', no: 'Forty thousand people will notice! Stop the press!' },
];

// ---------- the page ----------
function founder(c, x, y, w, h) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#241457');
  g.addColorStop(0.55, '#d2327a');
  g.addColorStop(1, '#ffb347');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  for (const e of [0.14, 0.86]) {
    const X = x + w * e;
    c.fillStyle = 'rgba(255,240,200,.24)';
    c.beginPath();
    c.moveTo(X, y + h * 0.27);
    c.lineTo(x + w * (e < 0.5 ? 0.35 : 0.1), y + h);
    c.lineTo(x + w * (e < 0.5 ? 0.9 : 0.65), y + h);
    c.fill();
    c.fillStyle = '#fff6da';
    for (let i = 0; i < 6; i++) c.beginPath(), c.arc(X - 12 + (i % 3) * 12, y + h * 0.25 + Math.floor(i / 3) * 12, 5, 0, 7), c.fill();
  }
  const m = x + w / 2;
  c.fillStyle = '#1a0d2c';
  c.beginPath();
  c.moveTo(m - w * 0.2, y + h);
  c.quadraticCurveTo(m - w * 0.21, y + h * 0.52, m - w * 0.05, y + h * 0.48);
  c.lineTo(m + w * 0.05, y + h * 0.48);
  c.quadraticCurveTo(m + w * 0.21, y + h * 0.52, m + w * 0.2, y + h);
  c.fill();
  c.beginPath();
  c.arc(m, y + h * 0.36, w * 0.082, 0, 7);
  c.fill();
  c.beginPath();
  c.ellipse(m + w * 0.06, y + h * 0.42, w * 0.04, h * 0.14, -0.2, 0, 7);
  c.fill();
  c.strokeStyle = '#ffb347';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(m, y + h * 0.36, w * 0.084, 3.5, 5.2);
  c.stroke();
  tiffin(c, m + w * 0.17, y + h * 0.7, w * 0.15);
}
function tiffin(c, x, y, s) {
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#f4f6fa', '#cfd5df', '#aab2c0'][i];
    c.beginPath();
    c.roundRect(x - s / 2, y - s * 0.75 + i * s * 0.5, s, s * 0.46, s * 0.1);
    c.fill();
    c.fillStyle = 'rgba(255,79,158,.75)';
    c.fillRect(x - s / 2, y - s * 0.5 + i * s * 0.5, s, s * 0.05);
  }
  c.strokeStyle = '#8a92a3';
  c.lineWidth = s * 0.07;
  c.beginPath();
  c.arc(x, y - s * 0.75, s * 0.34, Math.PI, 0);
  c.stroke();
}
function lunchbox(c, x, y, w, h) {
  c.fillStyle = '#ffcf4a';
  c.fillRect(x, y, w, h);
  c.fillStyle = '#ff7a3c';
  for (let i = 0; i < 18; i++) {
    c.beginPath();
    c.moveTo(x + w / 2, y + h * 0.55);
    c.arc(x + w / 2, y + h * 0.55, w, i * 0.349, i * 0.349 + 0.17);
    c.fill();
  }
  tiffin(c, x + w / 2, y + h * 0.55, Math.min(w, h) * 0.56);
}
function nothing(c, x, y, w, h) {
  c.fillStyle = '#fbeee0';
  c.fillRect(x, y, w, h);
  tiffin(c, x + w * 0.8, y + h * 0.8, w * 0.11);
}
function wrap(c, str, x, y, w, size, lead = 0.98) {
  const words = str.split(' ');
  let line = '';
  const out = [];
  for (const q of words) {
    if (c.measureText(`${line} ${q}`).width > w && line) out.push(line), (line = q);
    else line = line ? `${line} ${q}` : q;
  }
  out.push(line);
  out.forEach((l, i) => c.fillText(l, x, y + i * size * lead));
  return out.length * size * lead;
}
const HD = '"Bricolage Grotesque", system-ui, sans-serif';
function page(o, w = 420, h = 560) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#f7e8d4';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#e2407a';
  c.fillRect(0, 0, w, 62);
  c.fillStyle = '#fff6ea';
  c.textBaseline = 'alphabetic';
  c.font = `800 44px ${HD}`;
  c.fillText('The Pink Post', 16, 46);
  c.font = `600 11px ${HD}`;
  c.textAlign = 'right';
  c.fillText('Sunrise edition', w - 16, 44);
  c.textAlign = 'left';
  const ink = '#241427';
  const pic = PICS[o.pic ?? 0];
  const head = HEADS[o.head ?? 0].name;
  if (o.pic === undefined) {
    c.strokeStyle = ink;
    c.setLineDash([8, 7]);
    c.strokeRect(24, 90, w - 48, h - 130);
    c.font = `800 60px ${HD}`;
    c.fillStyle = 'rgba(36,20,39,.3)';
    c.fillText('?', w / 2 - 18, h / 2 + 30);
  } else if (o.lay === 1) {
    c.fillStyle = ink;
    const s = head.length > 30 ? 49 : 66;
    c.font = `800 ${s}px ${HD}`;
    const H = o.head === undefined ? 40 : wrap(c, head, 16, 62 + s, w - 30, s);
    pic.draw(c, 16, 84 + H, w - 32, h - H - 148);
    news(c, 16, h - 52, w - 32, 40);
  } else {
    pic.draw(c, 0, 62, w, h - 62);
    if (o.head !== undefined) {
      const dark = o.pic === 2 || o.pic === 1;
      c.fillStyle = dark ? ink : '#fff6ea';
      const s = head.length > 30 ? 35 : 45;
      c.font = `800 ${s}px ${HD}`;
      wrap(c, head, 18, o.pic === 2 ? 150 : 66 + s, w - 40, s);
    }
    c.font = `700 15px ${HD}`;
    c.fillStyle = o.pic ? ink : '#fff6ea';
    c.fillText('Chhota Dabba. Lunch, on time.', 18, h - 18);
  }
  return cv;
}
function news(c, x, y, w, h) {
  c.fillStyle = 'rgba(36,20,39,.55)';
  for (let k = 0; k < 3; k++) for (let i = 0; i < h / 7; i++) c.fillRect(x + (k * w) / 3, y + i * 7, w / 3 - 12 - ((i * 7 + k * 3) % 5) * 5, 2.4);
}
// four plates, one for each ink
function plates(cv) {
  const { width: w, height: h } = cv;
  const src = cv.getContext('2d').getImageData(0, 0, w, h).data;
  return [0, 1, 2, 3].map((n) => {
    const p = document.createElement('canvas');
    p.width = w;
    p.height = h;
    const c = p.getContext('2d');
    const im = c.createImageData(w, h);
    const d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const k = 255 - Math.max(src[i], src[i + 1], src[i + 2]);
      if (n === 3) d[i] = d[i + 1] = d[i + 2] = 255 - k;
      else {
        d[i] = d[i + 1] = d[i + 2] = 255;
        d[i + n] = 255 - Math.max(0, 255 - src[i + n] - k);
      }
      d[i + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    return p;
  });
}
function printed(c, P, off, ghost) {
  const { width: w, height: h } = P[0];
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#fff';
  c.fillRect(0, 0, w, h);
  // (what's still to come, faintly, to line up with)
  if (ghost) (c.globalAlpha = 0.24), c.drawImage(ghost, 0, 0), (c.globalAlpha = 1);
  c.globalCompositeOperation = 'multiply';
  off.forEach((o, i) => o && c.drawImage(P[i], o[0], o[1]));
  c.globalCompositeOperation = 'source-over';
}
function onPress(cv) {
  paperTex.image.getContext('2d').drawImage(cv, 0, 0);
  paperTex.needsUpdate = true;
}

// ---------- somebody's front door ----------
const DOORS = ['#e2407a', '#1f8f8a', '#ff9a1f', '#5a4ad0'];
const doors = [];
function door(i) {
  const k = i % 4;
  if (!doors[k]) {
    const m = new Model();
    m.box(3, 0.24, 1.6, 0, 0.12, 0.1, '#f3cdb8').box(2.5, 0.2, 1.1, 0, 0.32, -0.15, '#fbe3d2');
    const o = new THREE.Shape([[-1.35, 0], [1.35, 0], [1.35, 3], [-1.35, 3]].map(([a, b]) => new THREE.Vector2(a, b)));
    o.holes.push(new THREE.Path(scallop(1.5, 2.4).map(([a, b]) => new THREE.Vector2(a, b + 0.01))));
    m.put(new THREE.ExtrudeGeometry(o, { depth: 0.35, bevelEnabled: false }), '#f0a08c', 0, 0.4, -0.75, [0, 0, 0], 1, 0.12);
    m.box(1.4, 2.4, 0.08, 0, 1.6, -0.62, DOORS[k]).box(0.05, 2.2, 0.05, 0, 1.6, -0.55, '#241427');
    for (const x of [-0.35, 0.35]) for (const y of [1, 1.7]) m.box(0.42, 0.5, 0.04, x, y, -0.56, DOORS[(k + 1) % 4]);
    m.box(3.1, 0.2, 0.6, 0, 3.45, -0.55, '#fff0df').ball(0.42, 0, 3.6, -0.55, '#e98a78', [1.4, 0.8, 0.7]).use('metal').cyl(0.03, 0.02, 0.4, 0, 4.05, -0.55, '#ffcf4a').ball(0.08, 0.12, 1.5, -0.52, '#ffcf4a').use('matt');
    for (const x of [-1.2, 1.2]) m.turn([[0.02, 0], [0.16, 0], [0.24, 0.24], [0.2, 0.3], [0.02, 0.3]], x, 0.42, 0.2, '#c4643c').ball(0.26, x, 0.95, 0.2, '#3f8a4a', [1, 1, 1], undefined, 9).ball(0.08, x + 0.1, 1.15, 0.32, '#ff4f9e', 1, undefined, 8);
    doors[k] = m.done();
  }
  const g = new THREE.Group();
  g.add(doors[k].clone());
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.9), new THREE.MeshBasicMaterial({ color: '#ffd890', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  lamp.position.set(0, 1.7, -0.3);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.085, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffcf4a', toneMapped: false }));
  ring.position.set(0, 1.75, 0.35);
  g.add(lamp, ring);
  for (const q of [lamp, ring]) q.material.userData.looked = true;
  return { g, lamp, ring };
}

export const edition = {
  id: 'edition', name: 'First Edition', kind: 'Print', thing: 'front page', skills: ['story', 'nerve'], color: '#ff4f9e', set: 'edition',
  line: 'Argue out a front page with the night editor, get four inks to land in one place, then throw it at every door in town before sunrise.',
  async play(m) {
    const { env, C, state } = m;
    const E = env.sets.edition;
    const { s, who } = E;
    const { editor, printer, rider } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    m.after(() => (Object.values(who).forEach((a) => a.home()), (E.speed = 0.4)));
    onPress(page({}));
    let press = true;
    m.each(() => m.bed('press', press && E.speed > 0 ? 0.3 + E.speed * 0.05 : 0, { rate: E.speed }));

    // ---------- eleven minutes to midnight ----------
    await m.fade(() => {
      env.stand(s, 3.2, 3.9, [5.2, 2.4]);
      m.sky(2, 2, 0);
      m.music('story:2', 0.35);
      E.speed = 0;
      m.cut({ pos: at(-2, 1.1, 9), look: at(0, 4, 0), fov: 50 });
    });
    m.pan({ pos: at(-11, 5.5, 17), look: at(0, 3.4, 0), fov: 46 }, { pos: at(2, 3, 9), look: at(0.5, 2.2, -3), fov: 50 }, 7);
    m.sfx('temple');
    m.bed('crowd', 0.7, { rate: 0.9 });
    await m.wait(1);
    await m.say({ name: 'The whole city', color: '#ffcf4a', voice: 1.4, talk() {} }, 'We won! We won! We WON!');
    m.sfx('crowd');
    await m.say(editor, 'The match is over, the city is singing, and my front page is a question mark.');
    m.pan({ pos: at(-6.6, 1.6, -1), look: at(0, 2.2, -4.3), fov: 44 }, { pos: at(-3.4, 1.9, 0.2), look: at(2, 2.2, -4.3), fov: 44 }, 5);
    m.bed('crowd', 0.2, { rate: 0.4 });
    await m.say(printer, 'Press rolls at two. With a page or without one.');
    m.cut({ pos: at(4.5, 1.6, 5.5), look: at(5.2, 1.4, 2.5), fov: 36 });
    await m.say(editor, 'By sunrise, everyone has to know one name: Chhota Dabba. She makes lunch. Nobody has heard of her. You have one page. Go.');

    // ---------- the page ----------
    m.bed('crowd', 0);
    const o = {};
    const board = m.view('<div class="cpage"><canvas width="420" height="560"></canvas></div>');
    const show = () => board.querySelector('canvas').getContext('2d').drawImage(page(o), 0, 0);
    show();
    m.cut((u, t) => ({ pos: at(4.7 + t * 0.02, 1.65, 6.4), look: at(6.0, 1.15, 2.6), fov: 38 }));
    o.pic = await m.pick({ who: editor, q: 'What do they see, before they’ve had tea?', options: PICS, onLook: (i) => ((o.pic = i), show()) });
    show();
    o.head = await m.pick({ who: editor, q: 'And what does it say?', options: HEADS, onLook: (i) => ((o.head = i), show()) });
    show();
    o.lay = await m.pick({ who: editor, q: 'There’s a fight in the middle of the page. Who wins?', options: LAYS, onLook: (i) => ((o.lay = i), show()) });
    show();
    const suits = o.pic === 2 ? o.lay === 1 || o.head === 2 : o.head === 2 ? false : o.lay === 0 || o.head === 1;
    await m.say(editor, suits ? 'Oh, that’s good. That’s annoyingly good. Three questions, fast.' : 'Hm. It’s arguing with itself. I respect that. Three questions, fast.');
    let right = 0;
    for (const q of QUIZ) {
      const a = await m.pick({ who: editor, q: q.q, secs: 7, late: -1, tall: true, options: q.a.map((name, i) => ({ name, color: ['#ffcf4a', '#7fe0d0', '#ff7ec0'][i] })) });
      if (a === q.ok) right++, m.sfx('right');
      else m.sfx('wrong');
      m.word(a === q.ok ? 'Yes!' : m.timedOut ? 'Too slow!' : 'No!', a === q.ok);
      await m.say(editor, a === q.ok ? q.yes : q.no);
    }

    // ---------- four inks ----------
    const whole = page(o);
    const P = plates(whole);
    m.pan({ pos: at(-3.6, 1.9, 1), look: at(0.6, 2.2, -4), fov: 48 }, { pos: at(2.2, 1.9, 1), look: at(0.6, 2.2, -4), fov: 48 }, 60);
    E.speed = 1;
    env.stand(s, 2.1, -1.5, [2.1, -4.3]);
    await m.say(printer, 'Four inks. Four plates. They’ve never once agreed. Stop each one when it lines up.');
    const B = m.view('<div class="cpage is-big"><canvas width="420" height="560"></canvas><p>Cyan</p></div>');
    const cv = B.querySelector('canvas').getContext('2d');
    const off = [];
    const errs = [];
    B.style.pointerEvents = 'auto';
    for (let i = 0; i < 4; i++) {
      const name = ['Cyan', 'Magenta', 'Yellow', 'Black'][i];
      B.querySelector('p').textContent = name;
      B.querySelector('p').style.color = ['#5fe3ff', '#ff7ec0', '#ffe04a', '#ffffff'][i];
      let hit = null;
      const press = () => (hit = off[i]);
      m.action(`Stop the ${name.toLowerCase()}`, 'e', press);
      m.key(' ', press);
      B.onpointerdown = press;
      const w = 1.5 + i * 0.45;
      const t0 = m.t - 0.6;
      await m.until(() => {
        const t = (m.t - t0) * w;
        off[i] = [Math.sin(t) * 74, i % 2 ? Math.sin(t * 2) * 10 : Math.sin(t) * 16];
        printed(cv, P, off, whole);
        return hit;
      });
      env.acting.do('cLever', 0.7, true);
      const e = Math.hypot(...hit);
      off[i] = e < 5 ? [0, 0] : [hit[0] * 0.45, hit[1] * 0.45];
      errs.push(e);
      printed(cv, P, off, i < 3 ? whole : null);
      m.sfx('clunk');
      m.word(e < 5 ? 'Spot on!' : e < 16 ? 'Close enough' : 'Blurry!', e < 16);
      E.speed = 1 + i;
      await m.wait(0.55);
    }
    m.action(null);
    m.key(' ', null);
    B.onpointerdown = null;
    B.style.pointerEvents = '';
    onPress(B.querySelector('canvas'));
    const sharp = Math.max(0, 1 - errs.reduce((a, b) => a + b) / 4 / 34);
    await m.wait(0.7);
    m.view(null);
    E.speed = 6;
    m.sfx('whoosh');
    m.pan({ pos: at(5.4, 2.6, -1.6), look: at(-1, 2.3, -4.4), fov: 46 }, { pos: at(1, 3.2, -1.2), look: at(-3, 2.4, -4.4), fov: 46 }, 5);
    await m.say(printer, sharp > 0.8 ? 'Look at that. All four, in one place. I might frame it.' : sharp > 0.5 ? 'Bit of a wobble. Looks like the page is dancing. Ship it.' : 'You’ll want to read it from far away. Very far away. Ship it!');
    m.cut({ pos: at(-1.4, 1.5, 6.4), look: at(-3.7, 1.35, 4.2), fov: 40 });
    await m.say(rider, 'My paper boys are all out celebrating. Can you ride? Doesn’t matter. Can you throw?');

    // ---------- the round ----------
    const L = env.line(['plaza', 'cp', 'cb', 'grofers', 'awards', 'plaza']);
    const long = L.at(-1).s;
    const road = (q) => L[Math.max(0, L.findIndex((p) => p.s >= Math.min(long, q)))];
    const list = [];
    const folk = [];
    const cows = [];
    const dogs = [];
    const paper = (big) => {
      const g = new THREE.Mesh(big ? new THREE.PlaneGeometry(0.78, 1.04) : new THREE.CylinderGeometry(0.075, 0.075, 0.62, 12), paperMat);
      g.castShadow = true;
      return g;
    };
    const fly = [];
    let bike = null;
    await m.fade(() => {
      const from = road(24);
      press = false;
      bike = env.mount('moto', { ...from, y: from.y });
      env.shut(L);
      const N = 20;
      for (let i = 0; i < N; i++) {
        const q0 = 74 + ((long - 130) * i) / (N - 1);
        const want = [1, -1, 1, 1, -1, -1, 1, -1][i % 8];
        find: for (const dq of [0, 7, -7, 14, -14]) for (const e of [want, -want]) {
          const p = road(q0 + dq);
          if (p.node) continue;
          const lx = Math.cos(p.h);
          const lz = -Math.sin(p.h);
          const d = p.half * 0.45;
          const far = p.half + 3.6;
          const x = p.x - lx * d + lx * far * e;
          const z = p.z - lz * d + lz * far * e;
          const y = floorAt(x, z, p.y + 1.5, UP);
          if (Math.abs(y - p.y) > 0.9 || !env.free(x, z, 1.7, y)) continue;
          const D = door(i);
          m.add(D.g);
          D.g.position.set(x, y, z);
          D.g.rotation.y = Math.atan2(-lx * e, -lz * e);
          list.push({ ...D, x, y, z, s: p.s, e, p, state: 0 });
          break find;
        }
      }
      for (const [i, k] of [2, 6, 10, 14, 18].entries()) {
        const d = list[k];
        if (!d) continue;
        const a = actor({ name: 'Neighbour', act: 'wave', seed: 0.13 + i * 0.19, fem: i % 2 === 0 });
        const r = d.g.rotation.y;
        a.at(d.x + Math.cos(r) * 1.9 + Math.sin(r) * 0.4, d.y, d.z - Math.sin(r) * 1.9 + Math.cos(r) * 0.4, r);
        m.add(a.root);
        folk.push(Object.assign(a, { d }));
      }
      for (const [i, u] of [0.27, 0.52, 0.76].entries()) {
        const p = road(long * u);
        const c = makeCow();
        const k = i % 2 ? -1.2 : 0.6;
        m.add(c.root);
        c.x = p.x + Math.cos(p.h) * k;
        c.z = p.z - Math.sin(p.h) * k;
        c.root.position.set(c.x, floorAt(c.x, c.z, p.y + 1, UP), c.z);
        c.root.rotation.y = p.h + 1.35;
        cows.push(c);
      }
      for (let i = 0; i < 2; i++) {
        const p = road(long * [0.4, 0.68][i]);
        const d = makeDog(i);
        m.add(d.root);
        Object.assign(d, { x: p.x + Math.cos(p.h) * 5, z: p.z - Math.sin(p.h) * 5, y: p.y, on: 0 });
        dogs.push(d);
      }
      for (let i = 0; i < 8; i++) fly.push({ g: m.add(paper()), t: 9 });
      for (const f of fly) f.g.visible = false;
      m.free();
      m.hold(true);
      m.music('grid', 0.2);
    });
    m.after(() => env.mounted() === bike && env.off());
    const T = 88;
    let left = T;
    m.hud({ time: left, goal: 'Sunrise is coming' });
    m.keys([['move', 'Ride'], ['shift', 'Boost'], ['e', 'Throw a paper']]);
    m.line(rider, 'Press E as the ring turns green. Don’t wake the cows!');
    for (const w of ['Ready', 'Steady', 'Throw!']) {
      await m.wait(0.85);
      m.word(w);
      m.sfx('beep', { hi: w === 'Throw!' });
    }
    m.hold(false);
    m.music('race', 0.6);
    const pos = env.pos;
    let hit = 0;
    let bull = 0;
    let run = 0;
    let best = 0;
    let moo = 0;
    let bumped = 0;
    let skyT = 0;
    let barked = 0;
    let you = 24;
    const G = new THREE.Color('#58f0a0').multiplyScalar(1.7);
    const Y = new THREE.Color('#ffcf4a').multiplyScalar(1.4);
    const aim = () => {
      let q = null;
      for (const d of list) if (!d.state && d.f > -4 && d.f < 26 && (!q || d.f < q.f)) q = d;
      return q;
    };
    const lob = () => {
      const d = aim();
      const f = fly.find((q) => q.t > 1) || fly[0];
      m.sfx('whoosh');
      env.acting.side = d ? d.e : 1;
      env.acting.over = 0.001;
      f.t = 0;
      f.from = [pos.x, pos.y + 1.3, pos.z];
      if (!d) {
        const h = env.heading();
        f.to = [pos.x + Math.sin(h) * 14 + Math.cos(h) * 5, pos.y, pos.z + Math.cos(h) * 14 - Math.sin(h) * 5];
        f.d = null;
        return;
      }
      // (you're moving, so a throw is meant to be early)
      const e = Math.abs(d.f - 7);
      d.state = e < 4 ? 3 : e < 10 ? 2 : 1;
      const miss = d.state === 1 ? (d.f > 7 ? -4.5 : 4) : d.state === 2 ? 0.6 : 0;
      f.d = d;
      f.to = [d.x + Math.sin(d.p.h) * miss, d.y + (d.state > 1 ? 1.5 : 0.2), d.z + Math.cos(d.p.h) * miss];
    };
    m.action('Throw', 'e', lob);
    m.key('enter', lob);
    await m.until((dt) => {
      left -= dt;
      m.remount(bike, road(you));
      if ((skyT -= dt) < 0) (skyT = 0.5), m.sky(2, 'dawn', Math.min(1, (1 - left / T) ** 1.3));
      const h = env.heading();
      const sh = Math.sin(h);
      const ch = Math.cos(h);
      let near = 1e9;
      for (const p of L) {
        if (p.s < you - 25 || p.s > you + 60) continue;
        const d = Math.hypot(p.x - pos.x, p.z - pos.z);
        if (d < near) (near = d), (you = p.s);
      }
      let to = null;
      for (const d of list) {
        d.f = (d.x - pos.x) * sh + (d.z - pos.z) * ch;
        const dist = Math.hypot(d.x - pos.x, d.z - pos.z);
        d.g.visible = dist < 170;
        if (dist > 60) d.f = 99;
        if (!d.state) {
          const on = Math.abs(d.f - 7) < 4;
          if (d.f < 26 && d.f > -4 && (!to || d.f < to.f)) to = d;
          d.ring.material.color.copy(on ? G : Y);
          const k = d.f < 60 ? 1 + Math.max(0, d.f - 7) * 0.022 : 1.6;
          d.ring.scale.setScalar(on ? 1.12 : k);
          d.ring.rotation.z = m.t;
          if (d.f < -5 && dist < 45) {
            d.state = 1;
            run = 0;
            m.word('Missed one!', false);
          }
        } else {
          d.ring.visible = false;
          d.lamp.material.opacity += ((d.state > 1 && d.lit ? 0.85 : 0) - d.lamp.material.opacity) * Math.min(1, dt * 5);
        }
      }
      for (const f of fly) {
        if (f.t > 1) {
          if (f.g.visible && (f.lie = (f.lie || 0) + dt) > 5) f.g.visible = false;
          continue;
        }
        f.lie = 0;
        f.t = Math.min(1.001, f.t + dt / 0.5);
        f.g.visible = true;
        const u = Math.min(1, f.t);
        f.g.position.set(mix(f.from[0], f.to[0], u), mix(f.from[1], f.to[1], u) + Math.sin(u * Math.PI) * 1.9, mix(f.from[2], f.to[2], u));
        f.g.rotation.set(u * 17, u * 4, 1.2);
        if (f.t > 1 && f.d) {
          const d = f.d;
          f.g.position.y = d.y + (d.state > 1 ? 0.55 : 0.12);
          f.g.rotation.set(0, 0.6, Math.PI / 2);
          if (d.state > 1) {
            hit++;
            run++;
            best = Math.max(best, run);
            d.lit = true;
            left += d.state === 3 ? 1.5 : 0.5;
            if (d.state === 3) bull++;
            m.word(d.state === 3 ? (run > 3 ? `${run} in a row!` : ['Bullseye!', 'Special delivery!', 'Perfect!'][bull % 3]) : 'Delivered');
            m.sfx('paper');
            m.sfx(d.state === 3 ? 'right' : 'collect');
            if (d.state === 3) C.confetti(d.x, d.z, '#ffcf4a', 12, d.y + 2);
            const a = folk.find((q) => q.d === d);
            if (a) a.act = 'cheer';
          } else {
            run = 0;
            m.word(['The flowerpots got it', 'That’s a window', 'The dog has it now'][hit % 3], false);
            m.sfx(['pots', 'glass', 'bark'][hit % 3]);
          }
        }
      }
      moo = Math.max(0, moo - dt);
      for (const c of cows) {
        c.update(m.t);
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.75) {
          env.bounce(dx / d, dz / d, 1.8 - d);
          if (!moo) (moo = 2.5), bumped++, (run = 0), (left -= 3), m.word('Moo.', false), m.sfx('moo'), m.rumble(0.9, 300);
        }
      }
      for (const d of dogs) {
        const dx = pos.x - d.x;
        const dz = pos.z - d.z;
        const far = Math.hypot(dx, dz);
        if (!d.on && far < 24) (d.on = 9), barked++ || m.line(rider, 'That dog has never liked the news. Go, go, go!');
        d.on = Math.max(0, d.on - dt);
        d.bark = d.on > 0;
        if (d.bark && Math.random() < dt * 1.6) m.sfx('bark', { pos: d, range: 40, gap: 0.16, pitch: 1.1 });
        const want = d.on > 0 && far > 2.6 ? Math.min(15, 5 + far) : 0;
        d.v = mix(d.v, want, Math.min(1, dt * 3));
        if (d.v > 0.1) (d.h = Math.atan2(dx, dz)), (d.x += Math.sin(d.h) * d.v * dt), (d.z += Math.cos(d.h) * d.v * dt), (d.y = floorAt(d.x, d.z, d.y + 1, 0.8));
        d.update(m.t);
      }
      for (const a of folk) if (Math.hypot(a.root.position.x - pos.x, a.root.position.z - pos.z) < 70) (a.root.visible = true), a.update(m.t, dt);
      else a.root.visible = false;
      m.hud({ time: left, goal: `${hit} of ${list.length} doors` });
      env.arrow(road(you + 16));
      return left <= 0 || you > long - 40 || list.every((d) => d.state && d.f < 0 && d.s < you) ;
    });
    m.action(null);
    m.key('enter', null);
    m.hold(true);
    m.hud(null);
    env.arrow(null);
    m.word(left > 0 ? 'Round done!' : 'Sunrise!');
    m.sting('badge');
    await m.wait(1.3);

    // ---------- the city, reading ----------
    const got = list.filter((d) => d.state > 1);
    const front = folk.filter((a) => a.d.state > 1);
    const readers = [...front, ...folk.filter((a) => !front.includes(a))].slice(0, 3);
    let big = null;
    await m.fade(() => {
      env.off();
      env.park(bike, s, -8.6, 6.4);
      env.hide(true);
      m.sky(2, 'dawn', 1);
      m.music('story:0', 0.6);
      for (const d of list) d.ring.visible = false;
      for (const a of readers) {
        const r = a.d.g.rotation.y;
        a.at(a.d.x + Math.sin(r) * 0.55, a.d.y + 0.42, a.d.z + Math.cos(r) * 0.55, r);
        a.act = 'read';
        a.d.g.visible = a.root.visible = true;
        a.d.lamp.material.opacity = 0;
        big = m.add(paper(true));
        big.scale.setScalar(0.8);
        big.position.set(a.d.x + Math.sin(r) * 1.05, a.d.y + 1.08, a.d.z + Math.cos(r) * 1.05);
        big.rotation.order = 'YXZ';
        big.rotation.set(-0.24, r, 0);
      }
    });
    m.each((dt) => readers.forEach((a) => a.update(m.t, dt)));
    const NEWS = suits
      ? ['Who is this? Who IS this?', 'Beta! Come and see! It’s lunch!', 'I’ve read it three times. Now I’m hungry.']
      : ['I don’t know what it means, but I’m hungry.', 'Is it upside down? No. No, it’s meant to be like that.', 'I’m cutting this out for the fridge.'];
    for (const [i, a] of readers.entries()) {
      const r = a.d.g.rotation.y;
      const c = (f, y, l) => [a.d.x + Math.sin(r) * f + Math.cos(r) * l, a.d.y + y, a.d.z + Math.cos(r) * f - Math.sin(r) * l];
      const e = i % 2 ? 1 : -1;
      m.pan({ pos: c(4.8 - i * 0.6, 1.9, 1.5 * e), look: c(0.8, 1.6, 0), fov: 42 }, { pos: c(3.3, 1.75, 0.7 * e), look: c(0.8, 1.62, 0), fov: 38 }, 4);
      m.sfx('flap');
      await m.say({ ...a, name: 'Neighbour', color: ['#ffcf4a', '#7fe0d0', '#ff7ec0'][i], voice: 0.8 + i * 0.25, talk() {} }, NEWS[i]);
    }
    const share = got.length / list.length;
    const score = share * 0.55 + (bull / list.length) * 0.15 + sharp * 0.15 + (right / 3) * 0.1 + (suits ? 0.05 : 0) - bumped * 0.02;
    const stars = score >= 0.74 ? 3 : score >= 0.5 ? 2 : score >= 0.22 ? 1 : 0;
    await m.fade(() => {
      env.hide(false);
      env.stand(s, 1.2, 5.4, [5.2, 2.4]);
      editor.act = stars > 1 ? 'cheer' : 'idle';
      const [x, z] = s.at(-1.1, 5.6);
      big.position.set(x, s.y + 1.75, z);
      big.scale.setScalar(1.9);
      big.rotation.set(-0.04, s.yaw + 0.18, 0);
      m.cut((u, t) => ({ pos: at(1.0 + Math.sin(t * 0.3) * 0.3, 1.8, 11.2), look: at(0.7, 1.9, 3), fov: 42 }));
    });
    return m.done({
      stars, title: stars ? 'On every doorstep' : 'Yesterday’s news',
      text: ['Most of them landed in flowerbeds. The marigolds are very well informed.', 'Half the city knows her name. The other half is asking the first half.', 'By eight, Chhota Dabba had run out of dabbas.', 'By eight there was a queue round the palace. For lunch. At eight.'][stars],
      rows: [
        ['Doors reached', `${got.length} of ${list.length}`, share > 0.7, 'Slow down a touch before each door, and throw as its ring turns green.'],
        ['Bullseyes', `${bull}, best run ${best}`, bull >= list.length / 2, 'Throw a moment before you’re level with the door.'],
        ['The four inks', sharp > 0.8 ? 'In one place' : sharp > 0.5 ? 'Slightly dancing' : 'Four opinions', sharp > 0.8, 'Stop each ink the moment it sits on the others.'],
        ['The editor’s questions', `${right} of 3`, right === 3, 'The editor’s questions count too. Think like whoever’s holding the paper.'],
        ['Cows woken', `${bumped}`, !bumped],
      ],
      real: { slug: 't20', img: env.img('t20'), say: 'A front page Vibhor really made', title: 'Backing India’s Start-Up Champions' },
    });
  },
};
void collide;
