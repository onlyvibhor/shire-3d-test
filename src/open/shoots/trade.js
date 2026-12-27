// Life in the trade, between productions: what you're getting good at, who rings you up with the next job,
// what the people you've worked with will do for you, and the wall where your campaigns hang.
import * as THREE from 'three';
import { Model, canvas } from './model.js';
import { sign, text } from '../build.js';
import { pad } from '../pad.js';
import { onRoad } from '../gps.js';
import { MISSIONS } from '../covers.js';
import { CHAPTERS } from '../missions.js';

export const SKILLS = [
  { id: 'story', name: 'Story', perk: 'People give you a little longer to find the words' },
  { id: 'eye', name: 'Eye', perk: 'Framing and aiming are more forgiving' },
  { id: 'nerve', name: 'Nerve', perk: 'Every deadline is a little further away' },
  { id: 'charm', name: 'Charm', perk: 'Longer to answer; at 4, a bigger crew for the money' },
];
const STEP = [0, 3, 6, 10, 14];
// who rings, and what they say
export const CALLS = {
  golden: { who: 'Director', color: '#ffb02e', voice: 1.1, lines: ['{n}? You write, don’t you? Somebody said you write.', 'I have a crew, a sunset and no film. Come to the set. Bring an idea. Any idea.'] },
  edition: { who: 'Night editor', color: '#ff7eb0', voice: 0.9, lines: ['{n}! They said you’re new. It’s two in the morning and page one is empty.', 'Do you know what that does to a person? Come to the press hall. Run.'] },
  always: { who: 'Social lead', color: '#ff4f9e', voice: 1.35, lines: ['{n}, are you looking at the feed? Don’t look at the feed. Come HERE.', 'Something’s trending in every street, and we’ve posted a picture of a bottle.'] },
  doors: { who: 'Event producer', color: '#ffcf4a', voice: 1.0, lines: ['{n}! Quick one. Doors open at seven. There is currently no stage.', 'It’s by the sea. You’ll see the crane. Please don’t touch the cr… actually, do.'] },
  toss: { who: 'Broadcast producer', color: '#58f0a0', voice: 0.95, lines: ['{n}, the toss is at half past seven. The whole country’s watching.', 'There’s a ten second hole right before it. It’s yours. There’s nothing in it yet.'] },
  frame: { who: 'Animator', color: '#7fe0d0', voice: 1.25, lines: ['I’ve moved a carrot four centimetres since lunch.', 'It’s going very well. I need somebody small. How small can you get?'] },
  wall: { who: 'Site painter', color: '#ff7a3c', voice: 0.8, lines: ['{n}, you know the big wall by the plaza? It’s ours tonight.', 'Trouble is, somebody else says it’s theirs. Whoever covers more by sunrise keeps it.'] },
  thursday: { who: 'Launch lead', color: '#35c7d6', voice: 1.05, lines: ['{n}. It’s all going out on Thursday. All of it. Everywhere. At eight.', 'Nobody outside this building knows what it is. Please keep walking normally.'] },
  diya: { who: 'Potter', color: '#ffb46a', voice: 0.85, lines: ['Beta, they said you make people look at things.', 'I’ve made four thousand diyas this year. Nobody’s come down our lane. Will you?'] },
  prompt: { who: 'AI director', color: '#9ff6ff', voice: 1.05, lines: ['Good news, {n}. We can film anything now. Anything at all.', 'Bad news. It believes everything you type. Come and hold its hand.'] },
};
const FAVOURS = {
  golden: { name: 'Stunt driver', text: 'Brings the red one round.', go: (e) => bring(e, 'hyper') },
  edition: { name: 'Head of deliveries', text: 'Lends you a bike. Papers not included.', go: (e) => bring(e, 'moto') },
  thursday: { name: 'Launch lead', text: 'Sends the war room’s jeep.', go: (e) => bring(e, 'dune') },
  toss: { name: 'Team captain', text: 'A pep talk. You run faster for a minute.', go: (e) => ((e.state.fast = 1.3), (e.state.fastUntil = e.C.time + 60), e.C.toast('<b>“Singles win matches. Run!”</b> You’re faster for a minute.', 3400)) },
  doors: { name: 'Event producer', text: 'Still has fireworks left over.', go: (e) => e.C.fireworks(e.state.pos.x, e.state.pos.y + 12, e.state.pos.z) },
  diya: { name: 'Potter', text: 'Sends lanterns up over wherever you are.', go: (e) => e.C.lantern(e.state.pos.x, e.state.pos.y + 1.5, e.state.pos.z) },
};
const ORDER = MISSIONS.map((m) => m.id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function bring(e, id) {
  if (e.state.indoor) return;
  const q = onRoad(e.state.pos.x, e.state.pos.z, e.state.pos.y);
  const p = q.r.s[Math.max(1, Math.min(q.r.s.length - 2, q.i))];
  const h = Math.atan2(p.tx, p.tz);
  const go = () => e.mount(id, { x: p.x + p.tz * 3, z: p.z - p.tx * 3, y: p.y, h });
  if (e.ui.fade(go) === false) go();
  e.sfx('horn');
}

// ---------- the wall your work hangs on ----------
export function buildWall(C) {
  const s = C.claim([-100, 60], 9, 'plaza');
  const W = 11.4;
  const H = 5.4;
  const f = new Model();
  f.box(W + 0.9, 0.5, 1.5, 0, 0.25, 0, '#c67865').box(W + 0.5, H + 0.5, 0.36, 0, 0.6 + H / 2, 0, '#8a3f55').box(W + 0.9, 0.3, 0.7, 0, H + 0.98, 0, '#fff0df');
  for (let i = 0; i <= 22; i++) f.ball(0.13, -W / 2 + (i * W) / 22, H + 1.24, 0, i % 2 ? '#ffcf4a' : '#e2407a', 1, undefined, 8);
  for (const e of [-1, 1]) f.cyl(0.24, 0.2, H + 1, e * (W / 2 + 0.35), H / 2 + 0.7, 0, '#fff0df').ball(0.3, e * (W / 2 + 0.35), H + 1.5, 0, '#ffcf4a', [1, 1.3, 1]);
  for (let i = 0; i < 10; i++) f.use('metal').tube([[-W / 2 + 1.1 + (i % 5) * 2.3, i < 5 ? 5.75 : 3.12, 0.18], [-W / 2 + 1.1 + (i % 5) * 2.3, i < 5 ? 5.85 : 3.2, 0.42]], 0.03, '#c9a24a', 0.03, 4).use('glow').ball(0.07, -W / 2 + 1.1 + (i % 5) * 2.3, i < 5 ? 5.82 : 3.17, 0.44, '#ffe2a0', 1, undefined, 8).use('matt');
  const g = f.done();
  g.position.set(s.x, s.y, s.z);
  g.rotation.y = s.yaw;
  g.userData.live = true;
  C.world.add(g);
  s.block(W + 0.8, 1.2, 0, 0, H + 1, 0);
  const tex = canvas(1280, 590, (c, w, h) => ((c.fillStyle = '#2a1230'), c.fillRect(0, 0, w, h)));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(W, H - 0.15), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.22 }));
  board.material.userData.looked = true;
  board.position.set(0, 0.62 + H / 2, 0.2);
  g.add(board);
  const T = s.sub(0, 0, 0, 0);
  sign(s.B, text('Your campaigns', { fg: '#ffcf4a' }), 0.8, 0, H + 1.85, 0.1, T.F);
  return { s, tex, board };
}

export function createTrade({ env, G, SHOOTS, ART, sets, kit }) {
  const { C, state, sfx } = env;
  const { save } = G;
  const doneOf = (id) => save.camps?.[id]?.runs > 0;
  // ---------- what you're good at ----------
  const skills = () => SKILLS.map((s) => {
    const points = SHOOTS.reduce((n, d) => n + (d.skills.includes(s.id) ? save.camps?.[d.id]?.stars || 0 : 0), 0);
    return { ...s, points, max: SHOOTS.filter((d) => d.skills.includes(s.id)).length * 3, level: STEP.filter((q) => points >= q).length };
  });
  let kept = null;
  const skill = (id) => (kept ||= Object.fromEntries(skills().map((q) => [q.id, q.level])))[id] || 1;

  // ---------- the phone ----------
  const phone = document.createElement('div');
  phone.id = 'cphone';
  phone.innerHTML = '<b></b><p></p><button type="button"><kbd>Y</kbd><span>Answer</span></button>';
  document.body.appendChild(phone);
  const [whoEl, sayEl, btn] = phone.children;
  let ring = null; // { id, c, t, line }
  let quiet = 45;
  let missed = 0;
  // whatever the chapter you're on is waiting for, then the rest in order
  const next = () => {
    const c = CHAPTERS.find((q) => q.id === save.track && !save.chapters.includes(q.id));
    return c?.tasks.find((t) => t.camp && !doneOf(t.camp))?.camp || ORDER.find((id) => !doneOf(id)) || null;
  };
  const answer = () => {
    if (!ring || ring.line >= 0) return;
    ring.line = -1;
    ring.on = true;
    ring.t = 0;
    missed = 0;
    phone.classList.add('is-talking');
  };
  btn.onclick = (e) => (e.stopPropagation(), answer());
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'y' && ring && !ring.on && !e.repeat) answer();
  });
  const hangUp = (again) => {
    ring = null;
    quiet = again;
    phone.className = '';
  };
  function phoneUpdate(dt, free) {
    if (!free) return void (ring && !ring.on ? hangUp(30) : ring && kit.run && hangUp(20));
    if (!ring) {
      if ((quiet -= dt) > 0 || missed > 1) return;
      const id = next();
      if (!id) return void (quiet = 1e9);
      const c = CALLS[id];
      ring = { id, c, t: 0, line: -1, beat: 0 };
      phone.style.setProperty('--c', c.color);
      whoEl.textContent = c.who;
      sayEl.textContent = 'is calling';
      phone.className = 'is-on';
      return;
    }
    ring.t += dt;
    if (!ring.on) {
      if (pad.on && pad.hit[13]) answer();
      if ((ring.beat -= dt) <= 0) (ring.beat = 1.7), sfx('bell');
      if (ring.t > 14) (missed++, hangUp(150));
      return;
    }
    if (ring.t > 0 && (ring.line < 0 || ring.t > ring.hold)) {
      ring.line++;
      ring.t = 0;
      const line = ring.c.lines[ring.line]?.replace('{n}', save.name || 'Hello');
      if (!line) {
        const d = SHOOTS.find((q) => q.id === ring.id);
        const p = sets[d.set].start;
        G.errand({ x: p.x, y: p.y + 1, z: p.z, color: d.color, id: d.id, text: d.name });
        C.toast(`<b>${esc(d.name)}</b> The way there is on your map.`, 4200);
        return hangUp(400);
      }
      ring.hold = 1.4 + line.split(' ').length * 0.27;
      sayEl.textContent = line;
      sfx('mumble', { text: line, pitch: ring.c.voice });
    }
  }

  const { s, tex, board } = sets.hang;
  const art = {};
  async function hang() {
    kept = null;
    for (const d of SHOOTS) if (!art[d.id]) {
      const i = new Image();
      i.src = `data:image/svg+xml;utf8,${encodeURIComponent(ART[d.id].replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="172"'))}`;
      await i.decode().catch(() => {});
      art[d.id] = i;
    }
    const c = tex.image.getContext('2d');
    c.fillStyle = '#2a1230';
    c.fillRect(0, 0, 1280, 590);
    c.textAlign = 'center';
    SHOOTS.forEach((d, k) => {
      const x = 14 + (k % 5) * 252;
      const y = 14 + Math.floor(k / 5) * 286;
      const n = save.camps?.[d.id]?.stars || 0;
      const made = doneOf(d.id);
      c.fillStyle = made ? '#fff0df' : '#46244c';
      c.fillRect(x, y, 244, 274);
      c.fillStyle = made ? d.color : '#33183a';
      c.fillRect(x + 9, y + 9, 226, 178);
      if (made) c.drawImage(art[d.id], x + 14, y + 16, 216, 156);
      c.fillStyle = made ? '#1d102a' : '#a583a8';
      c.font = '800 25px "Bricolage Grotesque", sans-serif';
      c.fillText(d.name, x + 122, y + 221, 224);
      for (let q = 0; q < 3; q++) {
        c.fillStyle = q < n ? '#e2407a' : made ? '#dcc7b4' : '#5a3560';
        c.beginPath();
        for (let a = 0; a < 10; a++) c.lineTo(x + 90 + q * 32 + Math.sin((a * Math.PI) / 5) * (a % 2 ? 5.5 : 13), y + 249 - Math.cos((a * Math.PI) / 5) * (a % 2 ? 5.5 : 13));
        c.fill();
      }
    });
    tex.needsUpdate = true;
  }
  document.fonts.ready.then(hang);

  return {
    skill, skills, hang, wall: s,
    favour(id) {
      if (doneOf(id)) FAVOURS[id]?.go(env);
    },
    ended: () => (hang(), (quiet = 28), (missed = 0)),
    update(dt) {
      phoneUpdate(dt, !kit.run && !G.busy && state.mode === 'walk');
      board.visible = Math.hypot(state.pos.x - s.x, state.pos.z - s.z) < 160;
    },
    get ringing() { return ring; },
    ring: () => (quiet = 0),
    soon: () => ((quiet = 26), (missed = 0)),
    head: () => `<div class="gm-tr"><ul class="gm-sk">${skills().map((q) => `<li><h3>${q.name}<em>${q.level}</em></h3><u><s style="width:${((q.points / q.max) * 100).toFixed(0)}%"></s></u><p>${q.perk}</p></li>`).join('')}</ul>${Object.keys(FAVOURS).some(doneOf) ? `<div class="gm-fv"><h3>People who owe you one</h3>${Object.entries(FAVOURS).filter(([id]) => doneOf(id)).map(([id, q]) => `<button data-favour="${id}"><b>${q.name}</b><span>${q.text}</span></button>`).join('')}</div>` : ''}</div>`,
  };
}
