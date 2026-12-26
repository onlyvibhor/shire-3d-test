// What makes the city feel switched on rather than opened: the title screen, the shot that brings you
// down into it, and the pause menu's own pages (you, the settings, the map), with a controller too.
import about from '../content/about.json';
import { OWNER } from '../data.js';
import { audioSettings, setLevel, toggleMute, startAudio } from '../audio.js';
import { NODES } from './plan.js';
import './shell.css';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const kb = (s) => s.split(' ').map((k) => `<kbd>${k}</kbd>`).join('');
const CONTROLS = [
  ['On foot', [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump, vault, climb'], ['S', 'Climb down'], ['E', 'Use, talk, get in'], ['G', 'Lift the camera'], ['B', 'Bring my ride'], ['Q', 'Stroll'], ['V', 'Mouse look']]],
  ['Driving', [['W S', 'Go, brake'], ['A D', 'Steer'], ['Space', 'Handbrake, to drift'], ['Shift', 'Boost'], ['R', 'Hold to rewind'], ['C', 'Change the view'], ['N', 'Next radio station'], ['E', 'Get out']]],
  ['Anywhere', [['Esc', 'This menu'], ['J', 'Missions'], ['O', 'Map'], ['P', 'About this place'], ['L', 'Time of day'], ['I', 'Vibhor'], ['H', 'Work with me']]],
];
const LEVELS = [['master', 'Master'], ['music', 'Music'], ['ambience', 'Ambience'], ['sfx', 'Effects'], ['films', 'Film audio']];

export function createShell({ game, ui, map, state, camera, times, getTime, setTime, setMode, cams, getCam, setCam, travelTo, pad, pace, setPicture }) {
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
    return `<div class="gm-set"><section><h3>Sound</h3>${LEVELS.map(([k, n]) => `<label>${n}<input type="range" min="0" max="1" step="0.01" value="${a[k]}" data-vol="${k}"></label>`).join('')}<button class="btn btn--ghost" data-shell="mute">${a.muted ? 'Unmute' : 'Mute'}</button>
      <h3>Time of day</h3>${pick('time', times.map((q) => q.label), getTime())}<h3>Camera on foot</h3>${pick('cam', cams.map((q) => q[0]), getCam())}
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
    if (what === 'time') setTime(+v);
    if (what === 'cam') setCam(+v);
    if (what === 'picture') setPicture(+v);
    if (what === 'tour') return game.closeMenu(), setMode('tour');
    game.redraw();
  };
  document.addEventListener('input', (e) => e.target.dataset?.vol && setLevel(e.target.dataset.vol, +e.target.value));
  map.open = () => game.openMenu('map');

  // ---------- the title screen ----------
  const begun = game.save.tasks.length > 0;
  const now = game.CHAPTERS.find((c) => c.id === game.save.track);
  const nav = $('.title__nav');
  const say = (id, b, em) => (($(`#${id} b`).textContent = b), ($(`#${id} em`).textContent = em));
  say('btn-enter', begun ? 'Continue' : 'Start', begun ? now?.name || 'The city is yours' : 'Walk, climb and drive the city');
  say('btn-brief-intro', 'Missions', 'Ten chapters of real work');
  say('btn-about-intro', 'Vibhor', 'Work, awards and path');
  const set = document.createElement('button');
  set.className = 'tm';
  set.innerHTML = '<span><b>Settings</b><em>Sound, controls and time of day</em></span>';
  set.onclick = () => game.openMenu('settings');
  nav.append(set);
  const logo = document.createElement('p');
  logo.className = 'title__logo';
  logo.innerHTML = OWNER.name.split(' ').map((w) => `<span>${esc(w)}</span>`).join('');
  $('.title__copy').prepend(logo);
  $('.title__h').textContent = 'A portfolio you can walk through.';
  const lead = $('.title__m-lead');
  if (lead) lead.textContent = OWNER.tagline;
  const start = $('[data-explore-island]');
  if (start) start.textContent = 'Start';
  $('.title__menu').insertAdjacentHTML('beforeend', `<p class="title__hint keys-desktop">${kb('↑ ↓')} choose ${kb('Enter')} go</p>`);
  const items = [...nav.children];
  let at = 0;
  const choose = (i) => {
    at = (i + items.length) % items.length;
    items.forEach((b, k) => b.classList.toggle('is-on', k === at));
  };
  // (a mouse that moves, not a row that slides under one at rest)
  items.forEach((b, i) => b.addEventListener('pointermove', (e) => (e.movementX || e.movementY) && at !== i && choose(i)));
  choose(0);
  const idle = () => state.mode === 'intro' && !ui.modalOpen();
  addEventListener('keydown', (e) => {
    if (film && !e.repeat) return e.stopImmediatePropagation(), e.preventDefault(), void end();
    if (!idle() || document.querySelector('#browse.is-open, #rotate.is-open')) return;
    const k = e.key.toLowerCase();
    const d = { arrowdown: 1, s: 1, arrowup: -1, w: -1 }[k];
    if (d) return e.stopImmediatePropagation(), e.preventDefault(), choose(at + d);
    // (a focused control keeps its own Enter)
    if ((k === 'enter' || k === ' ') && !/^(BUTTON|A)$/.test(document.activeElement?.tagName)) return e.stopImmediatePropagation(), e.preventDefault(), items[at].click();
  }, true);
  addEventListener('pointerdown', () => film && film.t > 0.4 && end(), true);

  // ---------- down out of the sky, once ----------
  let film = null;
  let shown = false;
  const smooth = (u) => u * u * (3 - 2 * u);
  function enter() {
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
    setTime(0);
    game.areaTitle('Vibhor’s city', OWNER.tagline, '#ff7eb0');
  }
  function end() {
    if (!film) return;
    film = null;
    state.shot = null;
    document.body.classList.remove('is-arriving');
    first();
  }
  function update(dt) {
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
    if (!pad.on) return;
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
      if (pad.hit[13]) choose(at + 1);
      if (pad.hit[12]) choose(at - 1);
      if (pad.hit[0] || pad.hit[9]) items[at].click();
    } else if (pad.hit[9] && state.mode === 'walk' && !ui.modalOpen()) game.openMenu();
  }
  return { enter, update, end, get film() { return !!film; } };
}
