// Day one. You say who you are, put something on, and the city is shown to you before you're let into it.
import { WEAR } from './wardrobe.js';
import { floorAt } from './phys.js';
import { NODES } from './plan.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const tidy = (s) => String(s || '').replace(/[<>&"\\\n\r\t]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
const LUCKY = ['Riya', 'Kabir', 'Meher', 'Arjun', 'Tara', 'Zoya', 'Dev', 'Noor', 'Isha', 'Rumi', 'Leela', 'Veer'];
const ABC = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ease = (u) => u * u * (3 - 2 * u);

export function createOpening({ C, state, camera, ui, game, wardrobe, pad, sfx, sting, setMode, setTime, sets, putAt }) {
  const { save } = game;
  const el = document.createElement('div');
  el.id = 'day1';
  el.innerHTML = `<form autocomplete="off"><p class="d1__k"></p><h2></h2>
    <div class="d1__n"><input id="d1-name" type="text" maxlength="18" spellcheck="false" autocapitalize="words" enterkeyhint="next" aria-label="Your name" placeholder="Your name"><button type="button" data-lucky>Pick one for me</button></div>
    <div class="d1__w" role="group" aria-label="What you wear">${WEAR.map((w, i) => `<button type="button" data-wear="${i}"><i style="background:linear-gradient(180deg, ${w.sw[0]} 60%, ${w.sw[1]} 60%)"></i>${w.name}</button>`).join('')}</div>
    <div class="d1__b"><button class="btn" type="submit"></button><button class="d1__back" type="button" data-back>Back</button><span class="d1__h"></span></div></form>
    <div class="d1__c" aria-live="polite"></div>`;
  document.body.append(el);
  const form = el.querySelector('form');
  const input = el.querySelector('input');
  const [kEl, hEl] = form.children;
  const go = form.querySelector('[type=submit]');
  const cap = el.querySelector('.d1__c');
  let S = null; // { step, t, then, film, shot }

  // ---------- the camera, in front of you ----------
  const eye = { d: 0, h: 0, side: 0, y: 0 };
  function portrait(dt, set) {
    const P = state.pos;
    const near = S.step === 'name';
    const tall = innerHeight > innerWidth;
    const want = near ? { d: 1.75, h: 1.62, side: tall ? 0 : 0.44, y: tall ? 1.3 : 1.55 } : { d: 3.5, h: 1.35, side: tall ? 0 : 0.86, y: tall ? 0.5 : 0.98 };
    const k = set ? 1 : 1 - Math.exp(-dt * 3.4);
    for (const q in eye) eye[q] += (want[q] - eye[q]) * k;
    const a = state.heading + Math.sin(S.t * 0.35) * 0.06 - 0.2;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    // (you stand to the right of the words, so the eye looks a little past you on the left)
    const ox = sz * eye.side * -1;
    const oz = -sx * eye.side * -1;
    state.shot = { pos: [P.x + sx * eye.d + ox, P.y + eye.h, P.z + sz * eye.d + oz], look: [P.x + ox, P.y + eye.y, P.z + oz], fov: 42 };
  }

  // ---------- asking ----------
  function show() {
    const name = S.step === 'name';
    el.className = `is-on is-${S.step}`;
    kEl.textContent = name ? 'New designer in town' : save.name;
    hEl.textContent = name ? 'What should people call you?' : 'What are you wearing for day one?';
    if (!name && S.short) hEl.textContent = 'What are you wearing today?';
    go.textContent = name ? 'That’s me' : S.short ? 'Back to the city' : 'Go to work';
    el.querySelector('.d1__h').innerHTML = pad.on ? '' : '<kbd>Enter</kbd>';
    if (name) {
      input.value = save.name || '';
      setTimeout(() => S?.step === 'name' && input.focus({ preventScroll: true }), 60);
    } else {
      input.blur();
      mark();
    }
    ready();
  }
  const ready = () => (go.disabled = S.step === 'name' && !tidy(input.value));
  const mark = () => el.querySelectorAll('[data-wear]').forEach((b, i) => b.setAttribute('aria-pressed', i === wardrobe.worn));
  function wear(i) {
    i = (i + WEAR.length) % WEAR.length;
    if (i === wardrobe.worn) return;
    wardrobe.wear(i);
    save.look = i;
    state.pose = 'present';
    state.poseUntil = C.time + 1.1;
    sfx('whoosh');
    mark();
  }
  const lucky = () => {
    const at = LUCKY.indexOf(input.value);
    input.value = LUCKY[(at < 0 ? Math.floor(Math.random() * LUCKY.length) : at + 1) % LUCKY.length];
    sfx('click');
    ready();
  };
  function next() {
    if (!S || S.film) return;
    if (S.step === 'name') {
      const n = tidy(input.value);
      if (!n) return input.focus();
      save.name = n;
      game.named();
      S.step = 'wear';
      state.pose = 'wave';
      state.poseUntil = C.time + 1.8;
      sfx('stamp');
      return show();
    }
    save.look = wardrobe.worn;
    game.named(true);
    sfx('goal');
    if (S.short) return finish();
    film();
  }
  const back = () => S?.step === 'wear' && !S.film && ((S.step = 'name'), show());
  form.addEventListener('submit', (e) => (e.preventDefault(), next()));
  input.addEventListener('input', ready);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (S?.film) return skip();
    if (!b) return;
    if (b.dataset.wear) wear(+b.dataset.wear);
    if (b.dataset.lucky !== undefined) lucky();
    if (b.dataset.back !== undefined) back();
  });
  // (everything typed here is a name, not a game key)
  addEventListener('keydown', (e) => {
    if (!S) return;
    e.stopImmediatePropagation();
    const k = e.key;
    if (S.film) return e.preventDefault(), void (e.repeat || skip(k === 'Escape'));
    if (S.step !== 'wear') return void (k === 'Escape' && e.preventDefault());
    const d = { ArrowRight: 1, ArrowDown: 1, d: 1, ArrowLeft: -1, ArrowUp: -1, a: -1 }[k];
    if (d) e.preventDefault(), wear(wardrobe.worn + d);
    else if (k === 'Escape') e.preventDefault(), back();
    else if (k === 'Enter' && document.activeElement?.closest('#day1') == null) e.preventDefault(), next();
  }, true);

  // ---------- the city, before you're let into it ----------
  function film() {
    const { board } = S;
    const set = sets.golden;
    const at = (s, x, z, y) => {
      const c = Math.cos(s.yaw);
      const q = Math.sin(s.yaw);
      return [s.x + x * c + z * q, s.y + y, s.z - x * q + z * c];
    };
    const P = state.pos;
    const shots = [
      { s: 4.6, a: [P.x - 60, 62, P.z + 150], b: [P.x - 20, 46, P.z + 105], look: [P.x + 60, 14, P.z - 120], to: [P.x + 50, 12, P.z - 120], text: 'This is Vibhor’s city.' , sub: 'One designer’s career, built as streets.' },
    ];
    if (board) {
      const n = [Math.sin(board.yaw), Math.cos(board.yaw)];
      const g = floorAt(board.x + n[0] * 14, board.z + n[1] * 14, board.y, 1);
      shots.push({ s: 4.4, a: [board.x + n[0] * 17 + n[1] * 7, Math.max(g + 1.8, board.y - 2), board.z + n[1] * 17 - n[0] * 7], b: [board.x + n[0] * 13 + n[1] * 3, Math.max(g + 1.8, board.y - 1.4), board.z + n[1] * 13 - n[0] * 3], look: [board.x, board.y, board.z], text: 'The hoardings are real work.', sub: 'Stop at any of them for the whole story.' });
    }
    if (set) shots.push({ s: 4.6, a: at(set.s, 9, 15, 2.6), b: at(set.s, 4, 12, 2.2), look: at(set.s, 0, 0, 1.6), text: 'Its next campaigns don’t exist yet.', sub: 'Ten crews are short of one designer.' });
    const h = state.heading;
    shots.push({ s: 4.2, a: [P.x + Math.sin(h) * 9 + 3, P.y + 5, P.z + Math.cos(h) * 9], b: [P.x + Math.sin(h) * 3.4, P.y + 1.9, P.z + Math.cos(h) * 3.4], look: [P.x, P.y + 1.5, P.z], text: `That’s you, ${save.name}.`, sub: 'Day one.' });
    el.className = 'is-on is-film';
    S.film = { shots, i: -1, t: 0 };
    document.body.classList.add('is-arriving');
    sting('goal');
    cut();
  }
  function cut() {
    const F = S.film;
    F.i++;
    F.t = 0;
    const q = F.shots[F.i];
    if (!q) return finish();
    cap.innerHTML = `<h2>${esc(q.text)}</h2><p>${esc(q.sub)}</p>`;
    cap.classList.remove('is-in');
    void cap.offsetWidth;
    cap.classList.add('is-in');
    if (F.i) sfx('whoosh');
    if (F.i === F.shots.length - 1) (state.pose = 'wave'), (state.poseUntil = C.time + 2.4);
    roll(0);
  }
  const skip = (all) => (all ? finish() : S.film.t > 0.35 && cut());
  function roll(dt) {
    const F = S.film;
    F.t += dt;
    const q = F.shots[F.i];
    const u = ease(Math.min(1, F.t / q.s));
    const m = (a, b) => a.map((v, i) => v + ((b || a)[i] - v) * u);
    state.shot = { pos: m(q.a, q.b), look: m(q.look, q.to), fov: 52 };
    if (F.t > q.s) cut();
  }
  function finish() {
    const { then, board } = S;
    if (board) C.boards.warm(board, false);
    S = null;
    el.className = '';
    input.blur();
    state.shot = null;
    state.pose = null;
    state.poseUntil = 0;
    document.body.classList.remove('is-naming', 'is-arriving');
    then?.();
  }

  // a hoarding worth stopping at
  const pickBoard = () => ['trial', 't20', 'diwali-2020'].map((k) => C.boards.boards.find((b) => b.slug === k && b.w > 5 && b.y < 16)).find(Boolean) || C.boards.boards.filter((b) => b.slug && b.w > 5).sort((a, b) => Math.hypot(a.x - state.pos.x, a.z - state.pos.z) - Math.hypot(b.x - state.pos.x, b.z - state.pos.z))[0];

  // how: `short` just asks; otherwise it goes on to show you the city
  function start({ short = false, then } = {}) {
    if (S) return;
    const on = () => {
      let board = null;
      setMode('walk');
      if (!short) {
        setTime(1);
        // on the forecourt, across from the big tree, with things to drive behind you
        const [x, z] = [NODES.plaza[0] + 24, NODES.plaza[1] + 20];
        putAt(x, z, NODES.plaza, 3);
        board = pickBoard();
        if (board) C.boards.warm(board, true);
      }
      S = { step: 'name', t: 0, then, short, board, film: null };
      document.body.classList.add('is-naming');
      state.speed = 0;
      state.pose = null;
      portrait(0, true);
      show();
    };
    if (ui.fade(on) === false) on();
  }
  function update(dt) {
    if (!S) return;
    S.t += dt;
    if (S.film) roll(dt);
    else portrait(dt);
    if (!S || !pad.on) return;
    const H = pad.hit;
    if (S.film) return void ((H[0] || H[9]) && skip(H[9]));
    if (S.step === 'wear') {
      if (H[15] || H[13]) wear(wardrobe.worn + 1);
      if (H[14] || H[12]) wear(wardrobe.worn - 1);
      if (H[1]) return back();
    } else {
      // no keyboard: up and down turn the last letter, right adds one, left takes one away
      const v = input.value;
      const c = ABC.indexOf((v.at(-1) || ' ').toUpperCase());
      const put = (n) => ((input.value = v.slice(0, -1) + (v.length > 1 ? ABC[n].toLowerCase() : ABC[n])), sfx('click'), ready());
      if (H[13]) put((c + 1) % ABC.length);
      if (H[12]) put((c + ABC.length - 1) % ABC.length);
      if (H[15] && v.length < 18) (input.value = `${v}${v ? 'a' : 'A'}`), ready();
      if (H[14]) (input.value = v.slice(0, -1)), ready();
      if (H[3]) lucky();
    }
    if (H[0] || H[9]) next();
  }
  return { start, update, next, get on() { return !!S; }, get S() { return S; } };
}
