// What makes the city feel switched on rather than opened: the title screen, the shot that brings you
// down into it, and the pause menu's own pages (you, the settings, the map), with a controller too.
import about from '../content/about.json';
import { OWNER } from '../data.js';
import { audioSettings, setLevel, toggleMute, startAudio } from '../audio.js';
import { NODES } from './plan.js';
import { createOpening } from './opening.js';
import { MISSIONS, SHOW, cover } from './covers.js';
import './shell.css';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const kb = (s) => s.split(' ').map((k) => `<kbd>${k}</kbd>`).join('');
const CONTROLS = [
  ['On foot', [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump, vault, climb'], ['S', 'Climb down'], ['E', 'Use, talk, get in'], ['G', 'Lift the camera'], ['B', 'Bring my ride'], ['Q', 'Stroll'], ['V', 'Mouse look']]],
  ['Driving', [['W S', 'Go, brake'], ['A D', 'Steer'], ['Space', 'Handbrake, to drift'], ['Shift', 'Boost'], ['R', 'Hold to rewind'], ['C', 'Change the view'], ['N', 'Next radio station'], ['E', 'Get out']]],
  ['Anywhere', [['Esc', 'This menu'], ['J', 'Your journey'], ['O', 'Map'], ['P', 'About this place'], ['L', 'Time of day'], ['I', 'Vibhor'], ['H', 'Work with me']]],
];
const LEVELS = [['master', 'Master'], ['music', 'Music'], ['ambience', 'Ambience'], ['sfx', 'Effects'], ['films', 'Film audio']];

export function createShell({ C, wardrobe, sets, putAt, sfx, sting, driver, game, ui, map, state, camera, times, getClock, setClock, setTime, setMode, cams, getCam, setCam, travelTo, pad, pace, setPicture }) {
  // ---------- pages of the pause menu ----------
  game.addTab('map', ['Map', () => '', () => '<div class="gm-map"></div>'], true);
  game.addTab('me', ['Vibhor', () => '', () => `<div class="gm-me">
      <figure><img src="${OWNER.portrait}" alt="Portrait of Vibhor Mathur"><figcaption>${esc(about.portrait_caption)}</figcaption></figure>
      <div><h2>${esc(OWNER.name)}</h2><p class="gm-me__r">${esc(OWNER.role)}</p><p>${esc(OWNER.tagline)}</p>
        <ul class="gm-me__n">${about.numbers.map((n) => `<li><b>${esc(n.value)}</b><span>${esc(n.label)}</span></li>`).join('')}</ul>
        <div class="gd__b"><button class="btn" data-shell="career">Play my story</button><button class="btn btn--ghost" data-shell="about">Read it</button><button class="btn btn--ghost" data-shell="hire">Work with me</button><button class="btn btn--ghost" data-go="home">Go to my home</button></div></div>
      <section><h3>${esc(about.timeline.label)}</h3><ol class="gm-me__p">${about.timeline.items.map((q) => `<li><em>${esc(q.years)}</em><b>${esc(q.org)}</b><span>${esc(q.role)}</span></li>`).join('')}</ol></section>
      <section><h3>${esc(about.recognition.label)}</h3><ul class="gm-me__w">${about.recognition.items.map((q) => `<li><b>${esc(q.name)}</b><span>${esc(q.detail)}</span><em>${esc([q.work, q.year].filter(Boolean).join(', '))}</em></li>`).join('')}</ul></section>
    </div>`]);
  const pick = (name, list, on) => `<div class="gm-pick" role="group" aria-label="${name}">${list.map((q, i) => `<button data-shell="${name}" data-v="${i}" aria-pressed="${i === on}">${esc(q)}</button>`).join('')}</div>`;
  game.addTab('settings', ['Settings', () => '', () => {
    const a = audioSettings();
    const picture = `<h3>Picture</h3>${pick('picture', ['Automatic', 'Sharpest', 'Smoothest'], pace.mode)}<p style="margin-top:12px">${pace.fps ? `Running at about ${pace.fps} frame${pace.fps === 1 ? "" : "s"} a second.` : 'Automatic softens the picture a little when your computer falls behind.'}</p>`;
    return `<div class="gm-set"><section><div class="gm-you"><p>${esc(game.save.name || 'No name yet')}</p><button class="btn btn--ghost" data-shell="you">Change name or clothes</button></div><h3>Sound</h3>${LEVELS.map(([k, n]) => `<label>${n}<input type="range" min="0" max="1" step="0.01" value="${a[k]}" data-vol="${k}"></label>`).join('')}<button class="btn btn--ghost" data-shell="mute">${a.muted ? 'Unmute' : 'Mute'}</button>
      <h3>Time of day</h3>${pick('time', ['Goes by', ...times.map((q) => q.label)], getClock())}<h3>Camera on foot</h3>${pick('cam', cams.map((q) => q[0]), getCam())}
      <h3>Guided tour</h3><p>Every place, one after another.</p><button class="btn btn--ghost" data-shell="tour">Start the tour</button></section>
      ${CONTROLS.map(([n, l], i) => `<section><h3>${n}</h3><dl>${l.map(([k, v]) => `<div><dt>${kb(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>${i === CONTROLS.length - 1 ? picture : ''}</section>`).join('')}</div>`;
  }]);
  game.onTab = (tab, menu) => {
    if (tab === 'map') map.mount(menu.querySelector('.gm-map'));
    const nav = menu.querySelector('nav');
    const b = nav.querySelector('[aria-selected="true"]');
    nav.scrollLeft = b.offsetLeft - nav.offsetLeft - 60;
  };
  game.onShell = (what, v) => {
    if (what === 'about') return ui.openAbout();
    if (what === 'career') return game.tellCareer(0);
    if (what === 'hire') return ui.openAbout('contact');
    if (what === 'mute') (startAudio(), toggleMute());
    if (what === 'time') setClock(+v);
    if (what === 'cam') setCam(+v);
    if (what === 'picture') setPicture(+v);
    if (what === 'you') {
      if (state.mode === 'intro') return game.closeMenu(), opening.start({ short: true, then: arrive });
      if (state.indoor || driver.S.on || state.play || state.swim || game.shoots?.run) return C.toast('<b>Not just now.</b> Stand somewhere outside, on your own two feet, and try again.', 3600), game.closeMenu();
      return game.closeMenu(), opening.start({ short: true });
    }
    if (what === 'tour') return game.closeMenu(), setMode('tour');
    game.redraw();
  };
  document.addEventListener('input', (e) => e.target.dataset?.vol && setLevel(e.target.dataset.vol, +e.target.value));
  map.open = () => game.openMenu('map');

  // ---------- the title screen: the game itself, full of the campaigns waiting in it ----------
  const { save } = game;
  const opening = createOpening({ C, state, camera, ui, game, wardrobe, pad, sfx, sting, setMode, setTime, sets, putAt });
  game.held = () => opening.on;
  const begun = () => save.tasks.length > 0 || Object.keys(save.camps || {}).length > 0;
  const intro = $('#intro');
  const nav = $('.title__nav');
  const say = (id, b, em) => (($(`#${id} b`).textContent = b), ($(`#${id} em`).textContent = em));
  const set = document.createElement('button');
  set.className = 'tm';
  set.id = 'btn-set-intro';
  set.innerHTML = '<span><b>Settings</b><em>Sound, controls, your name and clothes</em></span>';
  set.onclick = () => game.openMenu('settings');
  nav.append(set);
  function words() {
    const now = game.CHAPTERS.find((c) => c.id === save.track);
    const done = MISSIONS.filter((m) => save.camps?.[m.id]?.runs).length;
    say('btn-enter', begun() ? 'Continue' : 'Start your first day', begun() ? (now && !save.chapters.includes(now.id) ? now.name : 'The city is yours') : 'Choose a name, get dressed, go to work');
    say('btn-brief-intro', 'Your journey', `${game.CHAPTERS.length} chapters, ${done} of ${MISSIONS.length} campaigns made`);
    say('btn-about-intro', 'Vibhor', 'The designer whose city this is');
    $('.title__h').textContent = save.name && begun() ? `Welcome back, ${save.name}.` : 'Be the designer. Make the campaigns.';
  }
  const logo = document.createElement('p');
  logo.className = 'title__logo';
  logo.innerHTML = OWNER.name.split(' ').map((w) => `<span>${esc(w)}</span>`).join('');
  $('.title__copy').prepend(logo);
  $('.title__h').insertAdjacentHTML('afterend', '<p class="title__p">Write it, crew it, shoot it, put it out. A whole city built from real work, with ten campaigns in it still to be made.</p>');
  const lead = $('.title__m-lead');
  if (lead) lead.textContent = 'Write it, crew it, shoot it, put it out. A city built from real work, with ten campaigns still to be made.';
  const go = $('[data-explore-island]');
  if (go) go.textContent = 'Start';
  $('.title__menu').insertAdjacentHTML('beforeend', `<p class="title__hint keys-desktop">${kb('↑ ↓')} choose ${kb('Enter')} go ${kb('← →')} campaigns</p>`);

  // ----- the campaigns behind it, one after another
  const stage = document.createElement('div');
  stage.className = 'show';
  stage.innerHTML = '<div class="show__p"><img alt=""><img alt=""></div>';
  intro.prepend(stage);
  const reel = document.createElement('div');
  reel.className = 'reel';
  reel.innerHTML = `<div class="reel__c"><p></p><h2></h2><span></span></div><div class="reel__s" role="group" aria-label="Campaigns you can make">${MISSIONS.map((m, i) => `<button type="button" data-i="${i}" style="--c:${m.color}" aria-label="${esc(m.name)}, ${esc(m.kind)}"><img src="${cover(m.id, true)}" alt="" loading="lazy"><i></i></button>`).join('')}</div><button type="button" class="btn reel__go">Make this one</button>`;
  $('.title').append(reel);
  const [imgA, imgB] = stage.querySelectorAll('img');
  const cards = [...reel.querySelectorAll('.reel__s button')];
  let on = -1;
  let front = imgB;
  let shownT = 0;
  let held = false; // (once you've picked one it stays)
  function present(i, hold = false) {
    i = (i + MISSIONS.length) % MISSIONS.length;
    held = held || hold;
    shownT = 0;
    if (i === on) return;
    on = i;
    const m = MISSIONS[i];
    const next = front === imgA ? imgB : imgA;
    const flip = () => {
      if (on !== i) return;
      front.classList.remove('is-on');
      next.classList.add('is-on');
      front = next;
    };
    next.src = cover(m.id);
    (next.decode?.() || Promise.resolve()).then(flip, flip);
    reel.style.setProperty('--c', m.color);
    const [k, h, t] = reel.firstElementChild.children;
    k.textContent = m.kind;
    h.textContent = m.name;
    t.textContent = m.line;
    reel.firstElementChild.classList.remove('is-in');
    void reel.offsetWidth;
    reel.firstElementChild.classList.add('is-in');
    cards.forEach((b, q) => (b.classList.toggle('is-on', q === i), b.classList.toggle('is-held', q === i && held)));
    const n = save.camps?.[m.id]?.stars;
    reel.lastElementChild.textContent = n === undefined ? 'Make this one' : `Make it again (${n} of 3 stars)`;
    // (the one after it, ready)
    new Image().src = cover(MISSIONS[(i + 1) % MISSIONS.length].id);
  }
  // begin with the picture the loading screen left off on
  present(Math.max(0, MISSIONS.findIndex((m) => m.id === (window.__shown?.() || SHOW[0]))));
  cards.forEach((b, i) => (b.onclick = () => (on === i && held ? make() : present(i, true))));
  reel.lastElementChild.onclick = () => make();
  const make = () => {
    const id = MISSIONS[on].id;
    const then = () => game.shoots.start(id);
    if (save.name) then();
    else opening.start({ short: true, then });
  };

  const items = [...nav.children].filter((b) => getComputedStyle(b).display !== 'none');
  let at = 0;
  let row = false; // (down among the campaigns)
  const choose = (i) => {
    at = (i + items.length) % items.length;
    row = false;
    items.forEach((b, k) => b.classList.toggle('is-on', k === at));
    reel.classList.remove('is-row');
  };
  const along = (d) => {
    row = true;
    items.forEach((b) => b.classList.remove('is-on'));
    reel.classList.add('is-row');
    present(on + d, true);
    sfx('click');
  };
  // (a mouse that moves, not a row that slides under one at rest)
  items.forEach((b, i) => b.addEventListener('pointermove', (e) => (e.movementX || e.movementY) && at !== i && choose(i)));
  words();
  choose(0);
  const idle = () => state.mode === 'intro' && !opening.on && !ui.modalOpen();
  addEventListener('keydown', (e) => {
    if (film && !e.repeat) return e.stopImmediatePropagation(), e.preventDefault(), void end();
    if (!idle() || document.querySelector('#browse.is-open, #rotate.is-open')) return;
    const k = e.key.toLowerCase();
    const eat = () => (e.stopImmediatePropagation(), e.preventDefault());
    const d = { arrowdown: 1, s: 1, arrowup: -1, w: -1 }[k];
    if (d) return eat(), choose(row ? (d > 0 ? 0 : items.length - 1) : at + d);
    const x = { arrowright: 1, d: 1, arrowleft: -1, a: -1 }[k];
    if (x) return eat(), along(x);
    // (a focused control keeps its own Enter)
    if ((k === 'enter' || k === ' ') && !/^(BUTTON|A)$/.test(document.activeElement?.tagName)) return eat(), row ? make() : items[at].click();
  }, true);
  addEventListener('pointerdown', () => film && film.t > 0.4 && end(), true);

  // ---------- down out of the sky, once ----------
  let film = null;
  let shown = false;
  const smooth = (u) => u * u * (3 - 2 * u);
  function enter() {
    // (the first time in, you're somebody first)
    if (!save.name) return opening.start({ short: begun(), then: begun() ? arrive : first });
    arrive();
  }
  function arrive() {
    if (shown || matchMedia('(prefers-reduced-motion: reduce)').matches) return setMode('walk'), first();
    shown = true;
    const go = () => {
      const from = [camera.position.x, camera.position.y, camera.position.z];
      setMode('walk');
      setTime(0);
      film = { t: 0, from };
      document.body.classList.add('is-arriving');
      update(0);
    };
    if (ui.fade(go) === false) go();
  }
  function first() {
    setTime(begun() ? 0 : 1);
    game.areaTitle(begun() ? 'Vibhor’s city' : `${save.name}, day one`, begun() ? OWNER.tagline : 'Vibhor’s city', '#ff7eb0');
  }
  function end() {
    if (!film) return;
    film = null;
    state.shot = null;
    document.body.classList.remove('is-arriving');
    first();
  }
  function update(dt) {
    opening.update(dt);
    if (state.mode === 'intro' && !held && !document.hidden && !ui.modalOpen() && (shownT += dt) > 6.5) present(on + 1);
    if (film) {
      film.t += dt;
      const u = Math.min(1, film.t / 4.6);
      const P = state.pos;
      const to = [P.x + Math.sin(state.yaw) * 5, P.y + 2.6, P.z + Math.cos(state.yaw) * 5];
      const a = smooth(Math.min(1, u * 1.12));
      const h = smooth(Math.max(0, (u - 0.3) / 0.7)); // (over the roofs first, then down)
      const l = smooth(u);
      state.shot = {
        pos: [film.from[0] + (to[0] - film.from[0]) * a, film.from[1] + (to[1] - film.from[1]) * h, film.from[2] + (to[2] - film.from[2]) * a],
        look: [30 + (P.x - 30) * l, 12 + (P.y + 1.4 - 12) * l, P.z * l + (NODES.plaza[1] - 100) * (1 - l)], fov: 58,
      };
      if (u >= 1) end();
    }
    // ----- a controller, in the menus
    if (!pad.on || opening.on) return;
    const open = game.menuOpen();
    if (open) {
      if (pad.hit[1] || pad.hit[9]) return game.closeMenu();
      if (pad.hit[4] || pad.hit[5]) return game.turn(pad.hit[5] ? 1 : -1);
      const d = pad.hit[13] || pad.hit[15] ? 1 : pad.hit[12] || pad.hit[14] ? -1 : 0;
      const list = [...document.querySelectorAll('#gmenu .gm__b button:not(:disabled)')];
      if (d && list.length) {
        const i = list.indexOf(document.activeElement);
        list[(i + d + list.length) % list.length].focus();
      }
      if (pad.hit[0]) list.includes(document.activeElement) && document.activeElement.click();
    } else if (idle()) {
      if (pad.hit[13]) choose(row ? 0 : at + 1);
      if (pad.hit[12]) choose(row ? items.length - 1 : at - 1);
      if (pad.hit[15]) along(1);
      if (pad.hit[14]) along(-1);
      if (pad.hit[0] || pad.hit[9]) row ? make() : items[at].click();
    } else if (pad.hit[9] && state.mode === 'walk' && !ui.modalOpen()) game.openMenu();
  }
  return { enter, update, end, opening, present, get film() { return !!film || opening.on; }, get covered() { return state.mode === 'intro'; } };
}
