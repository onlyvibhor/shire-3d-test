// The game over the city: chapters to play, races, viewpoints, points and levels, the way there drawn on
// the road, and the work presented as you come to it. main.js calls the hooks; everything you've done is
// kept in this browser.
import * as THREE from 'three';
import { DISTRICTS, inPoly, roadGap } from './plan.js';
import { floorAt, collide } from './phys.js';
import { route } from './gps.js';
import { createRaces, RACES, DUELS, MEDALS, clockTime, carName, roofOf } from './races.js';
import { CHAPTERS, BADGES, LEVELS, levelNeed, levelOf, emblem } from './missions.js';
import { createPhoto, SLOTS } from './photo.js';
import { createFestival } from './festival.js';
import { registerPose } from '../characters.js';
import { CARS, MOTO } from '../carspecs.js';
import same from '../content/bb-same.json'; // hoarding picture -> the same one in its case study
import './game.css';

const KEY = 'shire-city-game';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (id, cls = '', html = '') => {
  const e = document.createElement('div');
  e.id = id;
  if (cls) e.className = cls;
  e.innerHTML = html;
  document.body.appendChild(e);
  return e;
};
const num = (n) => Math.round(n).toLocaleString('en-IN');

registerPose('dive', (p, { hips, chest, head, armL, armR, legL, legR }) => {
  const u = p.mv?.u || 0;
  // a swan dive that ends on its back
  hips.rotation.x = 1.45 + Math.max(0, u - 0.55) * 7.2;
  chest.rotation.x = -0.18;
  head.rotation.x = -0.4;
  for (const a of [armL, armR]) (a.shoulder.rotation.set(-0.2, 0, -a.side * 1.5)), (a.elbow.rotation.x = -0.05);
  legL.hip.rotation.x = legR.hip.rotation.x = 0.12;
  legL.knee.rotation.x = legR.knee.rotation.x = 0.1;
}, [0.6, 0.6]);

export function createGame({ C, ui, map, world, camera, renderer, scene, owner, setTime, state, driver, player, projects, places, quest, getIn, getOut, leaveRoom, putAt, travelTo, startPlay, sfx, hidden, trophies }) {
  // ---------- what's been done ----------
  const save = { xp: 0, tasks: [], chapters: [], badges: [], work: [], spotted: [], synced: [], races: {}, ghosts: {}, duels: {}, shots: [], bank: 0, shipped: 0, track: 'arrive' };
  try {
    Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {
    /* a fresh start */
  }
  let dirty = false;
  const keep = () => (dirty = true);
  const write = () => {
    dirty = false;
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
    } catch {
      // full: the ghosts are the big part
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...save, ghosts: {} }));
      } catch {
        /* private mode: this visit only */
      }
    }
  };
  addEventListener('pagehide', () => dirty && write());
  const G = { save, onRace };
  const raceOf = (id) => RACES.find((q) => q.id === id) || DUELS.find((q) => q.id === id);
  const chapter = (id) => CHAPTERS.find((c) => c.id === id);
  const placeOf = (c) => places.find((p) => p.id === c.at);
  const poolOf = (c) => (c.pool === 'plaza' ? [] : C.pool[c.pool]).filter((s) => projects[s]);
  const doneTask = (c, t) => save.tasks.includes(`${c.id}.${t.id}`);
  const story = (c) => (c.story === 'place' ? placeOf(c).lead : c.story);
  const seen = (s) => save.work.includes(s);

  // ---------- screen ----------
  const pill = el('gp', '', '<div class="gp__lv"></div><div class="gp__in"><b></b><i class="gp__bar"><u></u></i><span></span></div><kbd>Esc</kbd>');
  const feed = el('gfeed');
  const track = el('gtrack');
  const banner = el('gbanner');
  const title = el('gtitle');
  const raceEl = el('grace');
  const count = el('gcount');
  const spot = el('gspot');
  const card = el('gcard', 'modal');
  const menu = el('gmenu', 'modal');
  const mark = el('gmark', '', '<i></i><span></span>');
  pill.setAttribute('role', 'button');
  pill.tabIndex = 0;
  pill.title = 'Map, missions, races and settings (Esc)';
  pill.onclick = () => openMenu();
  for (const m of [card, menu]) (m.setAttribute('role', 'dialog'), m.setAttribute('aria-modal', 'true'));
  menu.setAttribute('aria-label', 'Missions, races, work and badges');
  document.body.classList.add('has-game');

  // your level steps back when nothing's happening to it
  let quietT = 0;
  function hush() {
    pill.classList.remove('is-quiet');
    clearTimeout(quietT);
    quietT = setTimeout(() => pill.classList.add('is-quiet'), 5200);
  }
  hush();
  function points() {
    const n = levelOf(save.xp);
    const a = levelNeed(n);
    const b = levelNeed(n + 1);
    const max = n === LEVELS.length;
    pill.children[0].textContent = n;
    pill.querySelector('b').textContent = LEVELS[n - 1];
    pill.querySelector('u').style.transform = `scaleX(${max ? 1 : (save.xp - a) / (b - a)})`;
    pill.querySelector('span').textContent = max ? `${num(save.xp)} points` : `${num(save.xp)} of ${num(b)}`;
  }
  function xp(n, why) {
    if (!n) return;
    const was = levelOf(save.xp);
    save.xp += Math.round(n);
    keep();
    points();
    const row = document.createElement('div');
    row.innerHTML = `<b>+${Math.round(n)}</b> ${esc(why)}`;
    feed.prepend(row);
    while (feed.children.length > 4) feed.lastChild.remove();
    setTimeout(() => row.classList.add('is-out'), 2600);
    setTimeout(() => row.remove(), 3000);
    pill.classList.remove('is-hit');
    void pill.offsetWidth;
    pill.classList.add('is-hit');
    hush();
    const now = levelOf(save.xp);
    if (now > was) shout({ art: `<div class="gb__lv">${now}</div>`, head: `Level ${now}`, name: LEVELS[now - 1], text: now === LEVELS.length ? 'As high as it goes.' : `${num(levelNeed(now + 1) - save.xp)} points to the next.`, sound: 'trophy' });
  }
  // big moments, one at a time
  const queue = [];
  let showing = 0;
  function shout(b) {
    queue.push(b);
    if (!showing) nextShout();
  }
  function nextShout() {
    // (nothing across the road while you race: it keeps)
    if (races.run || spotNow || pan) return void ((showing = 1), setTimeout(nextShout, 700));
    const b = queue.shift();
    if (!b) return void (showing = 0);
    showing = 1;
    banner.innerHTML = `${b.art}<div><p>${esc(b.head)}</p><h2>${esc(b.name)}</h2>${b.text ? `<span>${esc(b.text)}</span>` : ''}</div>`;
    banner.style.setProperty('--c', b.color || '#ff4f9e');
    banner.classList.add('is-on');
    sfx(b.sound || 'goal');
    setTimeout(() => banner.classList.remove('is-on'), b.ms || 3400);
    setTimeout(nextShout, (b.ms || 3400) + 450);
  }
  let titleT = 0;
  function areaTitle(head, sub, color) {
    title.style.setProperty('--c', color);
    title.innerHTML = `<h2>${esc(head)}</h2><p>${esc(sub)}</p>`;
    title.classList.add('is-on');
    clearTimeout(titleT);
    titleT = setTimeout(() => title.classList.remove('is-on'), 5200);
  }

  // ---------- badges ----------
  function badges() {
    for (const b of BADGES) {
      if (save.badges.includes(b.id) || b.of(save) < b.n) continue;
      save.badges.push(b.id);
      keep();
      shout({ art: emblem(b.icon, b.color), head: 'Badge earned', name: b.name, text: b.text, color: b.color, sound: 'trophy' });
      xp(200, b.name);
    }
  }

  // ---------- chapters ----------
  const countOf = (c, t) => {
    if (t.on === 'work') return t.only ? +seen(t.only) : Math.min(t.n, poolOf(c).filter(seen).length);
    if (t.on === 'medal') return Math.min(t.n, Object.values(save.races).filter((r) => r.medal >= 0).length);
    return 0;
  };
  const met = (c, t) => {
    if (t.on === 'work') return t.only ? seen(t.only) : countOf(c, t) >= t.n;
    if (t.on === 'medal') return countOf(c, t) >= t.n;
    if (t.on === 'sync') return save.synced.includes(c.id);
    if (t.on === 'ship') return save.shipped > 0;
    return false;
  };
  const open = (c) => c.tasks.filter((t) => !doneTask(c, t));
  function check(ev, data) {
    for (const c of CHAPTERS) {
      if (save.chapters.includes(c.id)) continue;
      for (const t of c.tasks) {
        if (doneTask(c, t)) continue;
        if (!(met(c, t) || (t.on === ev && !['work', 'medal', 'sync', 'ship'].includes(ev) && (!t.test || t.test(data))))) continue;
        save.tasks.push(`${c.id}.${t.id}`);
        keep();
        xp(60, t.text);
        sfx('stamp');
        // (whatever you're busy with becomes the chapter you're on, unless you picked one)
        if (!save.picked && c.id !== save.track) save.track = c.id;
      }
      if (!open(c).length) finishChapter(c);
    }
    badges();
    drawTrack();
    aimAt = null;
  }
  function finishChapter(c) {
    save.chapters.push(c.id);
    save.badges.push(`c-${c.id}`);
    save.picked = false;
    const next = CHAPTERS.find((q) => !save.chapters.includes(q.id));
    if (next) save.track = next.id;
    keep();
    write();
    later(1.1, () => {
      xp(400, c.name);
      C.confetti(state.pos.x, state.pos.z, c.color, 60, state.pos.y + 2.4);
      if (c.id === 'legend') C.fireworks(state.pos.x, state.pos.y + 30, state.pos.z);
      const d = DUELS.find((q) => q.chapter === c.id);
      if (d) paintMarks(), shout({ art: emblem('flag', d.color), head: 'A rival turns up', name: d.name, text: d.sub, color: d.color, sound: 'horn' });
      chapterDone(c, next);
    });
  }
  // what you've been round, told in the work's own numbers
  function chapterDone(c, next) {
    const list = [...poolOf(c).filter(seen), ...poolOf(c).filter((s) => !seen(s))].filter((s) => projects[s].metrics?.length).slice(0, 3);
    showCard(`<div class="gd" style="--c:${c.color}">
      ${emblem(c.icon, c.color)}
      <p class="gd__k">Chapter complete</p>
      <h2>${esc(c.name)}</h2>
      <p class="gd__s">${esc(story(c))}</p>
      ${list.length ? `<ul class="gd__n">${list.map((s) => `<li><button data-open="${s}"><b>${esc(projects[s].metrics[0][0])}</b><span>${esc(projects[s].metrics[0][1])}</span><em>${esc(projects[s].title)}</em></button></li>`).join('')}</ul>` : ''}
      <div class="gd__b">${next ? `<button class="btn" data-ok>Next: ${esc(next.name)}</button>` : '<button class="btn" data-festival>Start the night festival</button>'}<button class="btn btn--ghost" data-badges>See your badges</button></div></div>`);
    sfx('goal');
  }

  // ---------- the card in the middle ----------
  let cardKeys = null;
  function showCard(html, keys = {}) {
    closeSpot(true);
    card.innerHTML = `<div class="gcard__in">${html}</div>`;
    card.classList.add('is-open');
    cardKeys = keys;
  }
  function closeCard() {
    if (!card.classList.contains('is-open')) return;
    card.classList.remove('is-open');
    const f = cardKeys?.close;
    cardKeys = null;
    f?.();
  }
  card.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return void (e.target === card && closeCard());
    if (b.dataset.open) return ui.openProject(b.dataset.open);
    if (b.dataset.festival !== undefined) return festive();
    if (b.dataset.save !== undefined) return savePoster();
    if (b.dataset.badges !== undefined) return closeCard(), openMenu('badges');
    if (b.dataset.car) return cardKeys?.car?.(b.dataset.car);
    if (b.dataset.race) return go(b.dataset.race);
    if (b.dataset.start !== undefined) return cardKeys?.enter?.();
    closeCard();
  });

  // ---------- races ----------
  const races = createRaces(C, { world, state, driver, getIn, getOut, putAt, fade: ui.fade, sfx, G });
  const medalDot = (m) => `<i class="gm-medal" data-m="${m}"></i>`;
  const goalText = (r, g) => (r.kind === 'score' ? num(g) : clockTime(g).replace(/\.00$/, ''));
  function go(id) {
    const r = raceOf(id);
    if (!races.open(r)) return;
    closeMenu();
    let car = r.cars?.includes(driver.S.on ? driver.car.spec.id : save.car) ? (driver.S.on ? driver.car.spec.id : save.car) : r.cars?.[0];
    const mine = r.duel ? save.duels[id] : save.races[id];
    const draw = () => {
      const sp = car && (car === 'moto' ? MOTO : CARS.find((q) => q.id === car));
      showCard(`<div class="gr" style="--c:${r.color}">
        <header><svg viewBox="0 0 200 120" class="gr__map">${miniTrack(r)}</svg><div><h2>${r.duel ? `Race ${esc(r.name)}` : esc(r.name)}</h2><p>${esc(r.sub)}</p>
        <p class="gr__f">${r.kind === 'score' ? '60 seconds' : `${(r.dist / 1000).toFixed(r.dist < 1000 ? 2 : 1)} km`}${mine?.best !== undefined ? `, your best ${r.kind === 'score' ? num(mine.best) : clockTime(mine.best)}` : ''}</p></div></header>
        ${r.duel ? `<p class="gr__v">${emblem('flag', r.color)}<span><b>${esc(r.name)}</b> drives the ${esc(carName(r.car))}. ${mine?.won ? 'You\'ve beaten them once already.' : 'First to the last arch wins.'}</span></p>` : ''}
        <ul class="gr__m"${r.duel ? ' hidden' : ''}>${[2, 1, 0].map((m) => `<li class="${(mine?.medal ?? -1) >= m ? 'is-won' : ''}">${medalDot(m)}<span>${MEDALS[m]}</span><b>${goalText(r, r.goals[m])}</b></li>`).join('')}</ul>
        ${r.cars ? `<div class="gr__c">${r.cars.map((q) => `<button data-car="${q}" class="${q === car ? 'is-on' : ''}">${esc(carName(q))}</button>`).join('')}</div><p class="gr__t">${esc(sp.trait)}</p>` : '<p class="gr__t">Sprint, jump, climb. Every roof has a way up.</p>'}
        <div class="gd__b"><button class="btn" data-start>Start <kbd>E</kbd></button><button class="btn btn--ghost" data-ok>Not now <kbd>Esc</kbd></button></div></div>`, {
        car: (q) => ((car = q), draw()),
        side: (d) => r.cars && ((car = r.cars[(r.cars.indexOf(car) + d + r.cars.length) % r.cars.length]), sfx('click'), draw()),
        enter: () => (closeCard(), races.start(id, car)),
      });
    };
    draw();
    sfx('open');
  }
  function miniTrack(r) {
    const pts = r.path ? r.path.filter((_, i) => i % 4 === 0 || i === r.path.length - 1) : r.gates ? [r.start, ...r.gates] : null;
    if (!pts) return '<circle cx="100" cy="60" r="38"/><path d="M100 38v24l15 9"/>';
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const k = Math.min(176 / Math.max(1, x1 - x0), 96 / Math.max(1, z1 - z0));
    const f = (p) => `${(100 + (p.x - (x0 + x1) / 2) * k).toFixed(1)} ${(60 + (p.z - (z0 + z1) / 2) * k).toFixed(1)}`;
    const e = f(pts[0]).split(' ');
    return `<path d="M${pts.map(f).join('L')}${r.laps ? 'Z' : ''}"/><circle class="s" cx="${e[0]}" cy="${e[1]}" r="5"/>`;
  }
  let raceWas = '';
  function onRace(ev, d) {
    if (ev === 'line') {
      count.className = 'is-on';
      count.textContent = '';
      count.style.setProperty('--c', d.r.color);
      ui.hidePlace({ auto: true });
    } else if (ev === 'count') {
      count.textContent = d > 0 ? d : 'Go!';
      count.className = 'is-on';
      void count.offsetWidth;
      count.className = 'is-on is-beat';
      if (d <= 0) setTimeout(() => (count.className = ''), 700);
    } else if (ev === 'quit') {
      count.className = '';
      if (d.quiet) return;
      areaTitle('Race over', `${d.r.name}. The start is where you left it.`, d.r.color);
    } else if (ev === 'done' && d.duel) {
      const p = state.pos;
      sfx(d.won ? 'trophy' : 'time');
      if (d.won) C.confetti(p.x, p.z, d.r.color, 90, p.y + 3);
      stopping = 1.6;
      later(1.6, () => {
        xp(d.won ? (d.first ? 300 : 60) : 30, d.won ? `Beat ${d.r.name}` : `Raced ${d.r.name}`);
        badges();
        write();
        if (!card.classList.contains('is-open')) duelResult(d);
      });
    } else if (ev === 'done') {
      const won = Math.max(0, d.medal - d.was);
      const pay = (d.r.kind === 'score' ? 20 : 30) + (won ? [0, 100, 220, 400][d.medal + 1] - [0, 100, 220, 400][d.was + 1] : 0) + (d.better && d.old !== undefined ? 60 : 0);
      sfx(d.medal >= 0 ? 'trophy' : 'goal');
      const p = state.pos;
      C.confetti(p.x, p.z, d.medal >= 0 ? ['#cd8a55', '#dfe6ee', '#ffcf4a'][d.medal] : d.r.color, 60, p.y + 3);
      stopping = 1.6;
      later(1.6, () => {
        xp(pay, d.r.name);
        check('medal');
        write();
        if (!card.classList.contains('is-open')) result(d);
      });
    }
  }
  function duelResult(d) {
    const { r } = d;
    const next = DUELS.find((q) => races.open(q) && !save.duels[q.id]?.won);
    showCard(`<div class="gr gr--end" style="--c:${r.color}">
      <div class="gr__big">${emblem(d.won ? 'crown' : 'flag', r.color, d.won)}<div><h2>${d.won ? 'You won' : `${esc(r.name)} won`}</h2><p>${esc(r.sub)}</p></div></div>
      <ul class="gr__s"><li><span>Your time</span><b>${clockTime(d.time)}</b></li><li${d.won ? ' class="is-new"' : ''}><span>${d.won ? 'Ahead by' : 'Behind by'}</span><b>${Math.abs(d.by || 0).toFixed(1)} s</b></li></ul>
      <div class="gd__b"><button class="btn" data-start>${d.won ? 'Race again' : 'Try again'} <kbd>E</kbd></button>${next && next !== r ? `<button class="btn btn--ghost" data-race="${next.id}">Next rival: ${esc(next.name)}</button>` : ''}<button class="btn btn--ghost" data-ok>Drive on</button></div></div>`, { enter: () => (closeCard(), races.start(r.id, d.car)) });
  }
  function result(d) {
    const { r } = d;
    const score = r.kind === 'score';
    const v = (q) => (score ? num(q) : clockTime(q));
    const target = d.medal < 2 ? r.goals[d.medal + 1] : null;
    const next = RACES[(RACES.indexOf(r) + 1) % RACES.length];
    const splits = d.laps.length ? d.laps.map((l, i) => [`Lap ${i + 1}`, clockTime(l)]) : (d.splits || []).slice(-1 - 4, -1).map((s, i, a) => [`Gate ${d.splits.length - a.length + i}`, clockTime(s)]);
    showCard(`<div class="gr gr--end" style="--c:${r.color}">
      <div class="gr__big" data-m="${d.medal}">${medalDot(d.medal)}<div><h2>${v(score ? d.score : d.time)}</h2><p>${d.medal >= 0 ? `${MEDALS[d.medal][0].toUpperCase()}${MEDALS[d.medal].slice(1)}, ${esc(r.name)}` : esc(r.name)}</p></div></div>
      <ul class="gr__s">
        ${d.better ? `<li class="is-new"><span>${d.old === undefined ? 'First time on the board' : 'New best, by'}</span><b>${d.old === undefined ? '' : score ? num(d.score - d.old) : `${(d.old - d.time).toFixed(2)} s`}</b></li>` : `<li><span>Your best</span><b>${v(d.old)}</b></li>`}
        ${target !== null ? `<li><span>${MEDALS[d.medal + 1][0].toUpperCase()}${MEDALS[d.medal + 1].slice(1)} is</span><b>${goalText(r, target)}</b></li>` : ''}
        ${d.lapRecord && d.old !== undefined ? '<li class="is-new"><span>Fastest lap yet</span><b></b></li>' : ''}
        ${splits.map(([a, b]) => `<li><span>${a}</span><b>${b}</b></li>`).join('')}
      </ul>
      <div class="gd__b"><button class="btn" data-start>Again <kbd>E</kbd></button><button class="btn btn--ghost" data-race="${next.id}">Next: ${esc(next.name)}</button><button class="btn btn--ghost" data-ok>Drive on</button></div></div>`, { enter: () => (closeCard(), races.start(r.id, d.car)) });
  }
  function drawRace() {
    const run = races.run;
    if (!run) {
      if (raceWas) (raceWas = ''), raceEl.classList.remove('is-on');
      return;
    }
    const r = run.r;
    const score = r.kind === 'score';
    if (raceWas !== r.id) {
      raceWas = r.id;
      raceEl.style.setProperty('--c', r.color);
      raceEl.innerHTML = '<div class="grc__a"><b></b><span></span></div><div class="grc__b"></div><i class="grc__p"><u></u><em></em><em></em></i><p></p>';
      raceEl.classList.add('is-on');
    }
    const q = raceEl.children;
    const left = score ? Math.max(0, r.secs - run.t) : run.t;
    q[0].children[0].textContent = clockTime(left);
    const n = r.gates?.length;
    q[0].children[1].textContent = score ? `${num(run.score + driver.skill.points * driver.skill.chain)} points` : r.laps ? `Lap ${Math.min(r.laps, run.lap + 1)} of ${r.laps}` : `${run.i} of ${n}`;
    // against the ghost, and against the medal you're on course for
    const gapEl = q[1];
    if (score) {
      const s = run.score + driver.skill.points * driver.skill.chain;
      const m = r.goals.findIndex((g) => s < g);
      gapEl.innerHTML = m < 0 ? `${medalDot(2)} Gold` : `${medalDot(m)} ${num(r.goals[m])}`;
    } else if (r.duel) {
      gapEl.innerHTML = run.beaten ? `${esc(r.name)} is home. Finish within ${Math.ceil(12 - run.t + run.beaten)}` : run.gap === undefined ? esc(r.name) : `<b class="${run.gap >= 0 ? 'up' : 'down'}">${Math.abs(run.gap).toFixed(1)} s</b> ${run.gap >= 0 ? 'ahead of' : 'behind'} ${esc(r.name)}`;
    } else if (run.gap !== null && run.gap !== undefined && run.t > 2) {
      const own = !!save.ghosts?.[r.id];
      gapEl.innerHTML = `<b class="${run.gap >= 0 ? 'up' : 'down'}">${run.gap >= 0 ? '−' : '+'}${Math.abs(run.gap).toFixed(1)}</b> ${own ? 'on your best' : 'on the silver pace car'}`;
    } else {
      const m = [2, 1, 0].find((k) => run.t <= r.goals[k]) ?? -1;
      gapEl.innerHTML = m < 0 ? '' : `${medalDot(m)} ${goalText(r, r.goals[m])}`;
    }
    const total = score ? r.secs : r.path ? r.dist : r.gates.length * 100;
    q[2].children[0].style.transform = `scaleX(${Math.min(1, (score ? run.t : run.s) / total)})`;
    q[2].children[1].style.left = run.them ? `${(100 * run.them) / r.dist}%` : '-9px';
    q[3].textContent = run.count > 0 ? '' : run.wrong > 1 ? 'Wrong way' : run.missed ? 'Missed a gate. Hold R to rewind, or Backspace for the last one.' : run.off > 0.5 ? `Back in a car: ${Math.ceil(10 - run.off)}` : '';
  }

  // ---------- viewpoints ----------
  const views = [];
  {
    const gold = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 0.9, roughness: 0.25, emissive: '#6a4500', emissiveIntensity: 0.6 });
    const pts = [[0, 0], [0.3, 0], [0.34, 0.06], [0.12, 0.16], [0.1, 0.24], [0.3, 0.42], [0.34, 0.6], [0.24, 0.78], [0.09, 0.9], [0.13, 1.0], [0.05, 1.1], [0.02, 1.4], [0, 1.42]].map(([a, b]) => new THREE.Vector2(a, b));
    const kalash = new THREE.LatheGeometry(pts, 18);
    const leaf = new THREE.MeshStandardMaterial({ color: '#ff9a1f', roughness: 0.9 });
    const leaf2 = new THREE.MeshStandardMaterial({ color: '#ffc53a', roughness: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: '#7d4a35', roughness: 0.8 });
    const heapGeo = heap();
    for (const c of CHAPTERS) {
      if (c.id === 'legend') continue;
      const d = DISTRICTS.find((q) => q.key === c.pool);
      const p = placeOf(c);
      const list = C.claims.filter((q) => q.house && inPoly(d.poly, q.x, q.z) && Math.hypot(q.x - p.x, q.z - p.z) > 34).map(roofOf).filter((r) => r && r.top > 8 && r.top < 34).sort((a, b) => b.top - a.top);
      let got = null;
      for (const r of list.slice(0, 26)) {
        const drop = landing(r);
        if (drop) {
          got = { r, drop };
          break;
        }
      }
      if (!got && !list[0]) continue;
      const r = got?.r || list[0];
      const g = new THREE.Group();
      const cup = new THREE.Mesh(kalash, gold);
      cup.scale.setScalar(1.25);
      const ringM = new THREE.MeshBasicMaterial({ color: c.color, transparent: true, opacity: 0.85, toneMapped: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 6, 40).rotateX(Math.PI / 2), ringM);
      ring.position.y = 0.12;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 60, 14, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: c.color, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }));
      g.add(cup, ring, beam);
      g.position.set(r.x, r.y, r.z);
      world.add(g);
      const v = { c, x: r.x, y: r.y, z: r.z, top: r.top, g, cup, ring, beam, drop: got?.drop || null };
      if (v.drop) {
        const h = new THREE.Group();
        const a = new THREE.Mesh(heapGeo, leaf);
        const b = new THREE.Mesh(heapGeo, leaf2);
        b.scale.set(0.8, 1.12, 0.8);
        b.rotation.y = 1;
        const cart = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.5, 2.9).translate(0, 0.35, 0), wood);
        h.add(cart, a, b);
        for (const m of h.children) (m.castShadow = m.receiveShadow = true);
        h.position.set(v.drop.x, v.drop.y, v.drop.z);
        h.rotation.y = v.drop.h;
        world.add(h);
        v.heap = h;
      }
      views.push(v);
    }
  }
  // somewhere clear to land beside the house: open ground off one of its walls
  function landing(r) {
    const q = r.house;
    const c = Math.cos(q.yaw);
    const s = Math.sin(q.yaw);
    for (const [u, v, L] of [[0, 1, q.d], [0, -1, q.d], [1, 0, q.w], [-1, 0, q.w]]) {
      const o = L / 2 + 4.6;
      const x = q.x + (c * u + s * v) * o;
      const z = q.z + (-s * u + c * v) * o;
      const y = floorAt(x, z, C.ground(x, z) + 1.2, 0.5);
      if (Math.abs(y - C.ground(x, z)) > 0.5 || y < -0.2 || roadGap(x, z, 12) < 2.6 || collide(x, z, 1.9, y).hit) continue;
      if (floorAt(x, z, 120, 0) - y > 0.6) continue;
      if (C.acts.some((a) => Math.hypot(a.x - x, a.z - z) < 3.4)) continue;
      return { x, y, z, h: Math.atan2(c * u + s * v, -s * u + c * v) };
    }
    return null;
  }
  let pan = null; // the slow look round from the top
  function sync(v) {
    state.speed = 0;
    pan = { v, t: 0, dur: 6.2, a: state.yaw };
    document.body.classList.add('is-film');
    sfx('chime');
  }
  function synced(v) {
    pan = null;
    state.shot = null;
    document.body.classList.remove('is-film');
    if (!save.synced.includes(v.c.id)) {
      save.synced.push(v.c.id);
      keep();
      xp(150, `${v.c.name}, from above`);
      const n = poolOf(v.c).length;
      areaTitle(placeOf(v.c).name, n ? `${n} projects marked on your map` : 'The whole city is below you', v.c.color);
      check('sync');
      paintMarks();
    }
  }
  function leap(v) {
    const from = state.pos.clone();
    const d = v.drop;
    const H = from.y - d.y;
    const dur = 0.55 + Math.sqrt((2 * (H + 2.2)) / 17);
    const up = 2.4;
    state.heading = Math.atan2(d.x - from.x, d.z - from.z);
    startPlay({
      dur, pose: 'dive', out: [d.x + Math.sin(d.h) * 2.7, d.z + Math.cos(d.h) * 2.7],
      path: (u, o) => {
        player.mv = { u };
        // out and over the edge first, then down
        const k = Math.min(1, u * 1.25);
        o.x = from.x + (d.x - from.x) * k;
        o.z = from.z + (d.z - from.z) * k;
        o.y = from.y + up * 4 * u * (1 - u) * (1 - u * 0.4) - H * u * u * u + (u > 0.97 ? 0.6 : 0);
      },
      end: () => {
        C.confetti(d.x, d.z, '#ffae2e', 90, d.y + 1);
        sfx('rustle');
        if (!save.leapt) (save.leapt = true), keep();
        xp(25, 'Leap into the marigolds');
      },
    });
  }

  // ---------- the camera, and the poster it makes ----------
  const photo = createPhoto({ C, state, camera, renderer, scene, projects, owner, sfx, onShot(slot, s, first) {
    if (!slot) return ui.toast('<b>Nice, but whose is it?</b> Get a whole hoarding in the frame.', 2200);
    if (!save.shots.includes(slot)) save.shots.push(slot), keep();
    xp(first ? 60 : 5, first ? `Photographed ${s.title}` : 'Another angle');
    if (s.slug) {
      if (!save.spotted.includes(s.slug)) save.spotted.push(s.slug);
    }
    if (first && photo.count() === SLOTS.length) later(1.2, () => (photo.close(), showPoster()));
    badges();
  } });
  let sheet = null;
  async function showPoster() {
    sheet = await photo.poster();
    if (!sheet) return;
    showCard(`<div class="gp-post"><img src="${sheet.toDataURL('image/jpeg', 0.85)}" alt="A poster of your photographs from the city"><div class="gd__b"><button class="btn" data-save>Save the poster <kbd>E</kbd></button><button class="btn btn--ghost" data-ok>Close</button></div></div>`, { enter: () => savePoster() });
    sfx('goal');
  }
  function savePoster() {
    sheet?.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `${owner.name.toLowerCase().replace(/\s+/g, '-')}-city-poster.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }

  // ---------- the festival ----------
  const festival = createFestival({ C, world, state, putAt, setTime, sfx, story: () => [ // (told afresh each time)
    { words: owner.name.toUpperCase().split(' '), color: '#ff4f9e' },
    { words: ['GROFERS'], icon: 'basket', color: '#ff9f3c' },
    { words: ['RAZORPAY'], icon: 'tower', color: '#4d8bff' },
    { icon: 'reel', color: '#4fd1a5' },
    { words: ['AI LAB'], icon: 'chip', color: '#a56bff' },
    { icon: 'cup', color: '#ffcf4a' },
    { icon: 'eagle', color: '#35f0ff' },
    ...(unlocked() ? [{ words: ['CITY', 'LEGEND'], color: '#ff4f9e' }] : []),
  ] });
  const unlocked = () => CHAPTERS.every((c) => save.chapters.includes(c.id));
  function festive() {
    closeCard();
    closeMenu();
    photo.close();
    if (driver.S.on) getOut();
    if (festival.on) return void festival.stop();
    races.quit(true);
    const begin = () => (leaveRoom(true), festival.start());
    if (ui.fade(begin) === false) begin();
  }

  // ---------- the work, presented ----------
  let spotNow = null; // { slug, b, k, t, from, pos, look, pics }
  function present(slug) {
    let b = null;
    let bd = 26;
    for (const q of C.boards.boards) {
      if (q.slug !== slug) continue;
      const d = Math.hypot(q.x - state.pos.x, q.y - state.pos.y - 2, q.z - state.pos.z);
      const front = (state.pos.x - q.x) * Math.sin(q.yaw) + (state.pos.z - q.z) * Math.cos(q.yaw);
      if (front > 0 && d < bd) (bd = d), (b = q);
    }
    const p = projects[slug];
    if (!b || state.indoor) return false;
    const fov = 42;
    const asp = innerWidth / innerHeight;
    // the board sits in the upper two thirds, clear of the words
    const D = Math.max((b.h / 2 / Math.tan((fov * Math.PI) / 360)) * 2, (b.w / 2 / (Math.tan((fov * Math.PI) / 360) * asp)) * 1.3);
    const nx = Math.sin(b.yaw);
    const nz = Math.cos(b.yaw);
    let dist = D;
    // (no further back than there's room)
    for (let d = 1.5; d < D; d += 0.5) if (collide(b.x + nx * d, b.z + nz * d, 0.25, b.y - 0.4, 0.8, 0.1).hit) {
      dist = Math.max(3, d - 0.6);
      break;
    }
    // (short of room: a wider lens instead)
    const wide = Math.min(78, (Math.atan((D / dist) * Math.tan((fov * Math.PI) / 360)) * 360) / Math.PI);
    const drop = b.h * 0.34;
    spotNow = { slug, b, k: 0, t: 0, from: camera.position.clone(), q: camera.quaternion.clone(), f0: camera.fov, fov: wide, nx, nz, dist, drop, src: b.src, pics: [b.src, ...p.images.filter((q) => q !== same[b.src] && q !== b.src)] };
    spot.innerHTML = `<div class="gs__w"><h2>${esc(p.title)}</h2><p class="gs__c">${esc(p.client)}, ${esc(p.year)}. ${esc(p.role)}</p><p class="gs__t">${esc(p.tagline)}</p></div>
      <ul class="gs__n">${(p.metrics || []).slice(0, 4).map((m) => `<li><b data-v="${esc(m[0])}">${esc(m[0])}</b><span>${esc(m[1])}</span></li>`).join('')}</ul>
      <div class="gs__k"><button class="btn" data-read>Read the case study <kbd>E</kbd></button>${spotNow.pics.length > 1 ? `<button class="btn btn--ghost" data-pic>Next picture <kbd>→</kbd></button>` : ''}<button class="btn btn--ghost" data-off>Walk on <kbd>Esc</kbd></button></div>`;
    spot.classList.add('is-on');
    document.body.classList.add('is-film');
    player.root.visible = false;
    sfx('project');
    studied(slug);
    return true;
  }
  // numbers run up to where they stand
  function runUp(k) {
    for (const b of spot.querySelectorAll('[data-v]')) {
      const m = b.dataset.v.match(/^([^\d]*)([\d,.]+)(.*)$/);
      if (!m) continue;
      const v = parseFloat(m[2].replace(/,/g, ''));
      const dec = (m[2].split('.')[1] || '').length;
      b.textContent = k >= 1 ? b.dataset.v : `${m[1]}${(v * k).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${m[3]}`;
    }
  }
  function picture(d) {
    const s = spotNow;
    if (!s || s.pics.length < 2) return;
    s.k = (s.k + d + s.pics.length) % s.pics.length;
    C.boards.swap(s.b, s.pics[s.k]);
    sfx('shutter');
  }
  function closeSpot(quiet = false) {
    if (!spotNow) return;
    const s = spotNow;
    spotNow = null;
    if (s.k) C.boards.swap(s.b, s.src);
    state.shot = null;
    spot.classList.remove('is-on');
    document.body.classList.remove('is-film');
    player.root.visible = true;
    if (!quiet) sfx('close');
  }
  spot.addEventListener('click', (e) => {
    if (e.target.closest('[data-read]')) read();
    else if (e.target.closest('[data-pic]')) picture(1);
    else if (e.target.closest('[data-off]')) closeSpot();
  });
  function read() {
    const s = spotNow?.slug;
    closeSpot(true);
    if (s) ui.openProject(s);
  }
  function studied(slug) {
    if (!projects[slug] || seen(slug)) return;
    save.work.push(slug);
    if (!save.spotted.includes(slug)) save.spotted.push(slug);
    keep();
    xp(50, projects[slug].title);
    later(0.1, () => check('work'));
  }

  // ---------- where to go, and the way there ----------
  let aimAt = null; // { x, y, z, id, color, text }
  function targetOf(c) {
    const P = state.pos;
    const near = (list) => list.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
    const first = open(c);
    // (the nearest thing left to do, once you're in the district)
    const at = [];
    for (const t of first) {
      let s = null;
      if (t.find === 'car') s = near(C.garage.all.filter((v) => !v.driven && !['cycle', 'moto'].includes(v.spec.id)).map((v) => ({ x: v.x, y: v.y, z: v.z })));
      else if (t.find === 'brief') s = null;
      else if (t.find) {
        const f = (re) => near(C.acts.filter((a) => re.test(`${a.verb || ''} ${a.label || ''}`)).map((a) => ({ x: a.x, y: a.y, z: a.z })));
        s = f(t.find);
        if (t.via && s && Math.abs(P.y - s.y) > 12) s = f(t.via) || s;
      } else if (t.on === 'work') s = near(C.acts.filter((a) => a.kind === 'project' && !seen(a.slug) && (t.only ? a.slug === t.only : poolOf(c).includes(a.slug))).map((a) => ({ x: a.x, y: a.y, z: a.z })));
      else if (t.on === 'sync') {
        const v = views.find((q) => q.c === c);
        s = v && { x: v.x, y: v.y, z: v.z };
      } else if (t.on === 'medal') s = near(RACES.filter((r) => !((save.races[r.id]?.medal ?? -1) >= 0)).map((r) => ({ x: r.sign.x, y: r.sign.y, z: r.sign.z })));
      if (s) at.push({ ...s, t });
    }
    return near(at) || null;
  }
  // the line on the road ahead: arrows of light, only while you drive
  const N = 26;
  const arrows = new THREE.InstancedMesh(chevron(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), N);
  arrows.frustumCulled = false;
  arrows.visible = false;
  world.add(arrows);
  const O = new THREE.Object3D();
  const col = new THREE.Color();
  let way = [];
  let wayAt = -9;
  function drawWay(t) {
    const run = races.run;
    const on = driver.S.on && !state.indoor;
    if (run?.r.path) {
      const p = run.r.path;
      const n = p.length;
      way = [];
      for (let i = 0; i < 90; i++) {
        const k = run.k + i;
        if (!run.r.laps && k >= n) break;
        way.push([p[k % n].x, p[k % n].z, p[k % n].y, run.r.T, k % n]);
      }
    } else if (run) way = [];
    else if (aimAt && t - wayAt > 1.2) {
      wayAt = t;
      const far = Math.hypot(aimAt.x - state.pos.x, aimAt.z - state.pos.z);
      way = far < 45 ? [] : route(state.pos.x, state.pos.z, state.pos.y, aimAt.x, aimAt.z, aimAt.y < 20 ? aimAt.y : null);
    } else if (!aimAt) way = [];
    arrows.visible = on && way.length > 4;
    if (!arrows.visible) return;
    // from the nearest point on, one arrow every six metres
    let k = 0;
    let bd = 1e9;
    for (let i = 0; i < Math.min(way.length, 60); i++) {
      const d = Math.hypot(way[i][0] - state.pos.x, way[i][1] - state.pos.z);
      if (d < bd) (bd = d), (k = i);
    }
    const sp = Math.abs(driver.S.v);
    let n = 0;
    for (let i = k + 3; i < way.length - 2 && n < N; i += 3) {
      const [x, z, y] = way[i];
      const [x2, z2, y2] = way[i + 1];
      const hd = Math.atan2(x2 - x, z2 - z);
      // (a route follows the middle of the road; you drive on its left)
      const lane = run ? 0 : 3;
      // tipped up to face you, just clear of the road
      O.position.set(x + Math.cos(hd) * lane, y + 0.75, z - Math.sin(hd) * lane);
      O.rotation.set(-0.3 - Math.atan2(y2 - y, Math.hypot(x2 - x, z2 - z)), hd, 0, 'YXZ');
      const fade = 1 - n / N;
      O.scale.setScalar(0.75 + 0.25 * Math.max(0, Math.sin(t * 6 - n * 0.7)));
      O.updateMatrix();
      arrows.setMatrixAt(n, O.matrix);
      // on a race the line tells you when to brake, as well as where to go
      if (run) {
        const j = way[i][4];
        const T = run.r.T;
        const want = 9 / Math.max(0.01, T[Math.min(T.length - 1, j + 2)] - T[Math.max(0, j - 1)]);
        const over = sp - want;
        col.set(over > 9 ? '#ff3b4e' : over > 2 ? '#ffb52e' : '#35f0ff');
      } else col.set(aimAt.color);
      arrows.setColorAt(n++, col.multiplyScalar(0.35 + fade * 0.65));
    }
    arrows.count = n;
    arrows.instanceMatrix.needsUpdate = true;
    if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
  }
  const v3 = new THREE.Vector3();
  function pointer() {
    const run = races.run;
    const g = races.target;
    const a = run ? (g ? { x: g.x, y: g.y + (run.r.kind === 'foot' ? 1 : 4), z: g.z, color: run.r.color } : null) : aimAt && !quest.activeId() ? { ...aimAt, y: aimAt.y + 2.6 } : null;
    const d = a ? Math.hypot(a.x - state.pos.x, a.z - state.pos.z) : 0;
    if (!a || state.indoor || state.mode !== 'walk' || state.shot || (d < 5 && Math.abs(a.y - state.pos.y) < 6) || state.scope) return void mark.classList.remove('is-on');
    v3.set(a.x, a.y, a.z).project(camera);
    let x = v3.x;
    let y = v3.y;
    const back = v3.z > 1;
    if (back) (x = -x), (y = -y);
    const edge = back || Math.abs(x) > 0.86 || Math.abs(y) > 0.72;
    if (edge) {
      const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.72, 1e-3);
      (x /= m), (y /= m);
    }
    const up = Math.round(a.y - 2.6 - state.pos.y);
    mark.style.transform = `translate(${((x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`;
    mark.style.setProperty('--c', a.color);
    mark.style.setProperty('--r', edge ? `${Math.atan2(-y, x) + Math.PI / 2}rad` : `${Math.PI}rad`);
    mark.classList.toggle('is-edge', edge);
    mark.children[1].textContent = `${d > 995 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`}${!run && Math.abs(up) > 6 && d < 60 ? (up > 0 ? ', climb' : ', below') : ''}`;
    mark.classList.add('is-on');
  }

  function drawTrack() {
    const c = chapter(save.track);
    if (!c || save.chapters.includes(c.id)) return void track.classList.remove('is-on');
    const i = CHAPTERS.indexOf(c);
    const next = c.tasks.find((t) => !doneTask(c, t));
    track.style.setProperty('--c', c.color);
    track.innerHTML = `<button class="gt__h" title="All missions (J)">${emblem(c.icon, c.color)}<span><b>${esc(c.name)}</b><em>${i ? `Chapter ${i} · ${esc(c.when)}` : esc(c.when)} · ${c.tasks.length - open(c).length} of ${c.tasks.length}</em></span></button>
      <ul>${c.tasks.map((t) => {
        const ok = doneTask(c, t);
        const n = t.n && !ok ? ` <em>${countOf(c, t)}/${t.n}</em>` : '';
        return `<li class="${ok ? 'is-done' : t === next ? 'is-now' : ''}"><i></i><span>${esc(t.text)}${n}${t === next && t.key ? ` <kbd>${t.key}</kbd>` : ''}</span></li>`;
      }).join('')}</ul>`;
    track.classList.add('is-on');
    track.querySelector('.gt__h').onclick = () => openMenu('missions');
  }

  // ---------- the menu ----------
  let tab = 'map';
  function openMenu(which) {
    if (which) tab = which;
    if (races.run) return;
    closeSpot(true);
    photo.close();
    draw();
    if (!menu.classList.contains('is-open')) sfx('open');
    menu.classList.add('is-open');
  }
  function closeMenu() {
    if (!menu.classList.contains('is-open')) return;
    menu.classList.remove('is-open');
    sfx('close');
  }
  const btn = (attr, label, ghost = true) => `<button class="btn ${ghost ? 'btn--ghost' : ''}" ${attr}>${label}</button>`;
  const TABS = {
    missions: ['Missions', () => `${save.chapters.length}/${CHAPTERS.length}`, () => `<div class="gm-fe is-on"><div><h3>The night festival</h3><p>Drones, lanterns and fireworks over the beach. ${unlocked() ? 'The last picture is yours.' : 'Finish all ten chapters and the last picture is about you.'}</p></div>${btn('data-festival', festival.on ? 'End it' : 'Watch it', false)}</div><ol class="gm-ch">${CHAPTERS.map((c) => {
      const done = save.chapters.includes(c.id);
      const n = c.tasks.length - open(c).length;
      return `<li style="--c:${c.color}" class="${done ? 'is-done' : ''}${save.track === c.id && !done ? ' is-now' : ''}">${emblem(c.icon, c.color, done)}<div><h3>${esc(c.name)}</h3><p class="gm-when">${esc(c.when)}</p><p>${esc(story(c))}</p>
        <ul>${c.tasks.map((t) => `<li class="${doneTask(c, t) ? 'is-done' : ''}">${esc(t.text)}${t.n ? ` (${countOf(c, t)}/${t.n})` : ''}</li>`).join('')}</ul></div>
        <div class="gm-side"><i class="gm-bar"><u style="transform:scaleX(${n / c.tasks.length})"></u></i>${done ? '' : btn(`data-track="${c.id}"`, save.track === c.id ? 'On this one' : 'Play this', save.track === c.id)}${btn(`data-go="${c.at}"`, 'Go there')}</div></li>`;
    }).join('')}</ol>
    <h3 class="gm-h">Real briefs</h3><p class="gm-p">Carry one to every team it went through.</p><ul class="gm-br">${quest.briefs().map((b) => `<li style="--c:${b.color}"><div><h3>${esc(b.title)}</h3><p>${esc(b.client)}, ${esc(b.year)}. ${b.stops} stops${b.done ? '. Shipped' : ''}</p></div>${btn(b.active ? 'data-drop' : `data-brief="${b.id}"`, b.active ? 'Drop it' : b.done ? 'Run it again' : 'Take it')}</li>`).join('')}</ul>`],
    races: ['Races', () => `${Object.values(save.races).filter((r) => r.medal >= 0).length}/${RACES.length}`, () => `<ul class="gm-ra">${RACES.map((r) => {
      const m = save.races[r.id];
      return `<li style="--c:${r.color}"><button data-race="${r.id}"><svg viewBox="0 0 200 120" class="gr__map">${miniTrack(r)}</svg><h3>${esc(r.name)}</h3><p>${esc(r.sub)}</p><footer>${[0, 1, 2].map((k) => `<i class="gm-medal${(m?.medal ?? -1) >= k ? '' : ' is-off'}" data-m="${k}"></i>`).join('')}<b>${m?.best !== undefined ? (r.kind === 'score' ? num(m.best) : clockTime(m.best)) : 'Not run yet'}</b></footer></button></li>`;
    }).join('')}</ul><h3 class="gm-h">Rivals</h3><p class="gm-p">Finish a chapter and its rival comes looking for you. First to the last arch wins.</p><ul class="gm-ra">${DUELS.map((r) => {
      const d = save.duels[r.id];
      const ok = races.open(r);
      return `<li style="--c:${r.color}" class="${ok ? '' : 'is-shut'}"><button ${ok ? `data-race="${r.id}"` : 'disabled'}><svg viewBox="0 0 200 120" class="gr__map">${miniTrack(r)}</svg><h3>${esc(r.name)}</h3><p>${esc(ok ? r.sub : `Finish ${chapter(r.chapter).name}`)}</p><footer>${emblem('crown', r.color, !!d?.won)}<b>${d?.won ? clockTime(d.best) : ok ? 'Waiting' : 'Locked'}</b></footer></button></li>`;
    }).join('')}</ul>`],
    photos: ['Photos', () => `${photo.count()}/${SLOTS.length}`, () => photo.tab()],
    work: ['The work', () => `${save.work.length}/${Object.keys(projects).length}`, () => {
      const used = new Set();
      return [...CHAPTERS.filter((c) => c.pool !== 'plaza'), null].map((c) => {
        const list = (c ? poolOf(c) : Object.keys(projects)).filter((s) => !used.has(s) && used.add(s));
        if (!list.length) return '';
        return `<h3 class="gm-h">${esc(c ? c.name : 'And more')}</h3><ul class="gm-wk" style="--c:${c?.color || '#ff7eb0'}">${list.map((s) => `<li class="${seen(s) ? 'is-done' : ''}"><button data-open="${s}"><img src="${projects[s].images[0]}" alt="" loading="lazy"><b>${esc(projects[s].title)}</b><span>${esc(projects[s].client)}, ${esc(projects[s].year)}</span></button></li>`).join('')}</ul>`;
      }).join('');
    }],
    badges: ['Badges', () => `${save.badges.length}/${CHAPTERS.length + BADGES.length}`, () => `<ul class="gm-ba">${[...CHAPTERS.map((c) => ({ id: `c-${c.id}`, name: c.badge, icon: c.icon, color: c.color, text: c.name, n: c.tasks.length, v: c.tasks.length - open(c).length })), ...BADGES.map((b) => ({ ...b, v: Math.min(b.n, b.of(save)) }))].map((b) => {
      const on = save.badges.includes(b.id);
      return `<li class="${on ? 'is-done' : ''}">${emblem(b.icon, b.color, on)}<h3>${esc(b.name)}</h3><p>${esc(b.text)}</p>${on ? '' : `<i class="gm-bar" style="--c:${b.color}"><u style="transform:scaleX(${b.v / b.n})"></u></i>`}</li>`;
    }).join('')}</ul>`],
    finds: ['Secrets', () => `${hidden().filter((h) => h.found).length + trophies.size}/${hidden().length + trophies.total}`, () => `<p class="gm-p">Things tucked away on roofs, down steps and behind walls. ${trophies.size} of ${trophies.total} golden trophies found.</p><ul class="gm-fi">${hidden().map((h) => `<li class="${h.found ? 'is-done' : ''}"><b>${h.found ? esc(h.title) : esc(h.hint || 'Still hidden')}</b></li>`).join('')}</ul>`],
  };
  function turn(d) {
    const names = Object.keys(TABS);
    tab = names[(names.indexOf(tab) + d + names.length) % names.length];
    sfx('click');
    draw();
  }
  function addTab(key, def, first) {
    const was = { ...TABS };
    if (first) for (const k of Object.keys(TABS)) delete TABS[k];
    TABS[key] = def;
    if (first) Object.assign(TABS, was);
  }
  function draw() {
    const n = levelOf(save.xp);
    const old = menu.querySelector('.gm__b')?.scrollTop || 0;
    const same = menu.dataset.tab === tab;
    menu.dataset.tab = tab;
    menu.innerHTML = `<div class="gm"><header><div class="gb__lv">${n}</div><div class="gm__me"><h2>${LEVELS[n - 1]}</h2><p>${num(save.xp)} points${n < LEVELS.length ? `, ${num(levelNeed(n + 1) - save.xp)} to ${LEVELS[n]}` : ''}</p></div>
      <nav role="tablist">${Object.entries(TABS).map(([k, [name, c]]) => `<button role="tab" aria-selected="${k === tab}" data-tab="${k}">${name}<em>${c()}</em></button>`).join('')}</nav><button class="close" data-close aria-label="Close">×</button></header><div class="gm__b">${TABS[tab][2]()}</div><footer><span><kbd>Q</kbd><kbd>E</kbd> turn the page</span><span><kbd>Esc</kbd> back to the city</span></footer></div>`;
    api.onTab?.(tab, menu);
    if (same) menu.querySelector('.gm__b').scrollTop = old;
  }
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return void (e.target === menu && closeMenu());
    const d = b.dataset;
    if (d.tab) return (tab = d.tab), draw();
    if (d.track) {
      save.track = d.track;
      save.picked = true;
      keep();
      aimAt = null;
      drawTrack();
      return closeMenu();
    }
    if (d.shell) return api.onShell?.(d.shell, d.v);
    if (d.go) return closeMenu(), enter(), travelTo(d.go);
    if (d.race) return go(d.race);
    if (d.festival !== undefined) return festive();
    if (d.poster !== undefined) return closeMenu(), void showPoster();
    if (d.open) return ui.openProject(d.open);
    if (d.brief) return closeMenu(), quest.start(d.brief);
    if (d.drop !== undefined) return quest.cancel(), draw();
    closeMenu();
  });
  const reading = () => document.getElementById('case').classList.contains('is-open'); // (a case study, over the top)
  // the journal's button, and everything that used to open the journal, opens this
  document.getElementById('btn-journal').addEventListener('click', (e) => (e.stopImmediatePropagation(), openMenu('missions')), true);
  document.getElementById('btn-journal').querySelector('span').textContent = 'Missions';
  ui.openJournal = ui.toggleJournal = () => openMenu('missions');
  quest.openChooser = () => openMenu('missions');
  ui.addOverlay({ isOpen: () => menu.classList.contains('is-open') && !reading(), close: closeMenu });
  ui.addOverlay({ isOpen: () => card.classList.contains('is-open') && !reading(), close: closeCard });
  ui.addOverlay({ isOpen: () => !!spotNow, close: () => closeSpot() });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || reading()) return;
    const k = e.key.toLowerCase();
    const eat = () => (e.stopImmediatePropagation(), e.preventDefault());
    if (spotNow) {
      if (k === 'e' || k === 'enter') return eat(), read();
      if (k === 'arrowright' || k === 'd') return eat(), picture(1);
      if (k === 'arrowleft' || k === 'a') return eat(), picture(-1);
      if (k === 'escape' || 'ws '.includes(k)) return eat(), closeSpot();
    } else if (card.classList.contains('is-open')) {
      if ((k === 'e' || k === 'enter') && !e.repeat) return eat(), cardKeys?.enter ? cardKeys.enter() : closeCard();
      if (k === 'arrowright' || k === 'd') return eat(), cardKeys?.side?.(1);
      if (k === 'arrowleft' || k === 'a') return eat(), cardKeys?.side?.(-1);
    } else if (menu.classList.contains('is-open')) {
      if (k === 'j') return eat(), closeMenu();
      if (k === 'arrowright' || k === 'e') return e.target.type === 'range' ? 0 : (eat(), turn(1));
      if (k === 'arrowleft' || k === 'q') return e.target.type === 'range' ? 0 : (eat(), turn(-1));
    } else if (photo.on) {
      if ((k === 'e' || k === 'enter' || k === ' ') && !e.repeat) return eat(), void photo.shoot();
      if (k === 'escape' || k === 'g') return eat(), photo.close();
    } else if (festival.on && k === 'escape') return eat(), void festival.stop();
    else if (pan && k === 'escape') return eat(), void (pan.t = pan.dur);
    else if (races.run && k === 'escape') return eat(), void races.quit();
  }, true);

  // ---------- marks on the maps ----------
  let marks = [];
  function paintMarks() {
    marks = [[festival.x, festival.z, '#ffcf4a', 5, 'fest', 'Night festival']];
    for (const v of views) marks.push([v.x, v.z, save.synced.includes(v.c.id) ? '#ffffff' : v.c.color, 4, 'view', v.c.name]);
    for (const r of [...RACES, ...DUELS.filter((q) => races.open(q))]) marks.push([r.sign.x, r.sign.z, r.color, 5, 'race', r.name]);
    for (const v of views) if (save.synced.includes(v.c.id)) {
      const pool = new Set(poolOf(v.c));
      const had = new Set();
      for (const a of C.acts) if (a.kind === 'project' && pool.has(a.slug) && !had.has(a.slug) && !seen(a.slug)) (had.add(a.slug), marks.push([a.x, a.z, '#fff3c4', 3, 'work', projects[a.slug].title]));
    }
  }

  // ---------- every tick ----------
  const waits = [];
  const later = (s, fn) => waits.push([C.time + s, fn]);
  let stopping = 0;
  let sprinted = 0;
  let wasUp = false;
  let boardK = 0;
  let sawT = 0;
  let saveT = 0;
  let slowT = 0;
  let area = null;
  let shipped = -1;
  function update(t, dt, { modal, blocked }) {
    for (let i = waits.length - 1; i >= 0; i--) if (waits[i][0] <= t) waits.splice(i, 1)[0][1]();
    stopping = Math.max(0, stopping - dt);
    const P = state.pos;
    const on = state.mode === 'walk';
    document.body.classList.toggle('game-on', on && !state.indoor);
    races.update(t, dt, modal || !on);
    drawRace();
    photo.update(t);
    if (!modal) festival.update(t, dt);
    // ----- the camera, when it's telling you something
    if (spotNow) {
      const s = spotNow;
      s.t += dt;
      const u = Math.min(1, s.t / 1.1);
      const e = 1 - (1 - u) ** 3;
      const sway = Math.sin(t * 0.35) * 0.05 * s.dist;
      const x = s.b.x + s.nx * s.dist + s.nz * sway;
      const z = s.b.z + s.nz * s.dist - s.nx * sway;
      const y = s.b.y - s.drop * 0.25;
      state.shot = { pos: [s.from.x + (x - s.from.x) * e, s.from.y + (y - s.from.y) * e, s.from.z + (z - s.from.z) * e], look: null, fov: s.f0 + (s.fov - s.f0) * e };
      const f = v3.set(0, 0, -s.dist).applyQuaternion(s.q).add(s.from);
      state.shot.look = [f.x + (s.b.x - f.x) * e, f.y + (s.b.y - s.drop - f.y) * e, f.z + (s.b.z - f.z) * e];
      if (s.t < 2.4) runUp(Math.max(0, Math.min(1, (s.t - 0.5) / 1.2)) ** 0.5);
      player.root.visible = false;
    } else if (pan) {
      pan.t += dt;
      const u = Math.min(1, pan.t / pan.dur);
      const e = u * u * (3 - 2 * u);
      const a = pan.a + e * Math.PI * 2;
      const R = 7 + Math.sin(u * Math.PI) * 26;
      const v = pan.v;
      state.shot = { pos: [P.x + Math.sin(a) * R, P.y + 2.6 + Math.sin(u * Math.PI) * 11, P.z + Math.cos(a) * R], look: [P.x, P.y + 1.4 - Math.sin(u * Math.PI) * 1.5, P.z], fov: 58 };
      state.yaw = pan.a;
      if (u >= 1) synced(v);
    }
    drawWay(t);
    pointer();
    for (const v of views) {
      const d = Math.hypot(v.x - P.x, v.z - P.z);
      v.g.visible = d < 520 && !races.run;
      const done = save.synced.includes(v.c.id);
      v.beam.visible = !done;
      v.cup.visible = d < 200;
      v.ring.visible = d < 120;
      v.ring.scale.setScalar(1 + (done ? 0 : Math.sin(t * 2.4) * 0.12));
      if (v.heap) v.heap.visible = d < 170;
    }
    if (!on) return;
    // ----- things you do without pressing anything
    if (!driver.S.on && !state.indoor && !blocked) {
      if (state.speed > 7.6) {
        if ((sprinted += dt) > 1.2 && sprinted - dt <= 1.2) check('sprint');
      } else sprinted = 0;
      const high = !state.air && !state.play && P.y - C.ground(P.x, P.z) > 5;
      if (high && !wasUp) check('roof');
      wasUp = high;
    }
    if ((saveT += dt) > 4) {
      saveT = 0;
      if (dirty) write();
    }
    if (blocked || state.indoor) return;
    // a hoarding you pass, seen from the front
    const list = C.boards.boards;
    for (let n = 6; n--; ) {
      const b = list[boardK++ % list.length];
      if (!b.slug || save.spotted.includes(b.slug) || t - sawT < 1.6) continue;
      const dx = P.x - b.x;
      const dz = P.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d > 26 || (dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) / d < 0.35) continue;
      v3.set(b.x, b.y, b.z).project(camera);
      if (v3.z > 1 || Math.abs(v3.x) > 0.8 || Math.abs(v3.y) > 0.9) continue;
      sawT = t;
      save.spotted.push(b.slug);
      keep();
      xp(10, `${b.title}, spotted`);
      badges();
    }
    if ((slowT -= dt) > 0) return;
    slowT = 0.5;
    if (quest.shipped() !== shipped) {
      const first = shipped < 0;
      shipped = save.shipped = Math.max(save.shipped, quest.shipped());
      if (!first || shipped) check('ship');
    }
    const c = chapter(save.track);
    const g = c && !save.chapters.includes(c.id) ? targetOf(c) : null;
    aimAt = g ? { x: g.x, y: g.y, z: g.z, color: c.color, id: c.id } : null;
    // coming into a part of town
    const D = CHAPTERS.find((q) => q.id !== 'legend' && inPoly(DISTRICTS.find((r) => r.key === q.pool).poly, P.x, P.z)) || null;
    if (D !== area && !races.run) {
      if (D) {
        areaTitle(placeOf(D).name, story(D), D.color);
        if (!save.picked && !save.chapters.includes(D.id) && save.chapters.includes('arrive') && save.track !== D.id) (save.track = D.id), drawTrack();
      }
      area = D;
    }
  }

  points();
  drawTrack();
  paintMarks();
  // (a mission picked from the title screen starts the game)
  const enter = () => state.mode === 'intro' && api.onEnter?.();
  const api = {
    addTab, turn, areaTitle, redraw: draw, menuOpen: () => menu.classList.contains('is-open') && !reading(),
    save, races, views, photo, festival, festive, showPoster, DUELS, update, openMenu, closeMenu, present, sync, leap, check, xp, go, chapterDone, CHAPTERS, RACES, targetOf,
    get film() {
      return !!(spotNow || pan);
    },
    get hold() {
      return races.held || stopping > 0 || !!pan;
    },
    get frozen() {
      return !!pan;
    },
    // what E would do here, before anything else
    near() {
      if (state.indoor || state.play || races.run) return null;
      const P = state.pos;
      if (driver.S.on ? Math.abs(driver.S.v) < 9 : true) {
        const r = races.near(P.x, P.y, P.z, driver.S.on ? 6.5 : 2.6);
        if (r) return { kind: 'game', verb: r.duel ? 'Challenge' : 'Race', label: r.name, fn: () => go(r.id) };
      }
      if (driver.S.on) return null;
      if (!festival.on && Math.hypot(festival.x - P.x, festival.z - P.z) < 3) return { kind: 'game', verb: 'Watch', label: 'the night festival', fn: festive };
      for (const v of views) {
        if (Math.hypot(v.x - P.x, v.z - P.z) > 3 || Math.abs(v.y - P.y) > 1.2) continue;
        if (!save.synced.includes(v.c.id)) return { kind: 'game', verb: 'Sync', label: 'the viewpoint', fn: () => sync(v) };
        if (v.drop) return { kind: 'game', verb: 'Leap', label: 'into the marigolds', fn: () => leap(v) };
        return { kind: 'game', verb: 'Look round', label: 'again', fn: () => sync(v) };
      }
      return null;
    },
    did(a) {
      if (a.kind === 'project') return;
      check('act', a);
    },
    studied,
    bank(n) {
      if (races.run?.r.kind === 'score') races.run.score += n;
      if (n > save.bank) (save.bank = n), keep();
      xp(Math.min(120, n / 8), 'Driving with style');
      check('bank', n);
    },
    onPlace: () => check('place'),
    marks: () => marks,
    way: () => (way.length > 4 && (driver.S.on || !races.run) ? way : null),
    wayColor: () => (races.run ? races.run.r.color : aimAt?.color || '#ff4f9e'),
    back: () => races.back(),
  };
  return api;
}

function chevron() {
  const s = new THREE.Shape();
  // (long, because you see it nearly edge on)
  s.moveTo(-1.3, -1.7);
  s.lineTo(0, 0.7);
  s.lineTo(1.3, -1.7);
  s.lineTo(1.3, -0.3);
  s.lineTo(0, 2.1);
  s.lineTo(-1.3, -0.3);
  s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI);
}
// a mound of marigold heads
function heap() {
  const g = new THREE.IcosahedronGeometry(1, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + Math.sin(x * 23 + z * 5) * Math.cos(z * 21 - y * 9) * 0.06;
    p.setXYZ(i, x * 1.75 * k, 0.55 + Math.max(-0.1, y) * 0.95 * k, z * 1.35 * k);
  }
  g.computeVertexNormals();
  return g;
}
