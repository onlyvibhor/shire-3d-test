// Productions: missions in which you make the campaign yourself. Each is a script (golden.js, edition.js,
// prompt.js) that reads top to bottom: a scene, a choice, something to play, the finished piece. This is
// what they're written with: the camera, the talking, the questions, the counters, and the way out.
import './shoots.css';
import { pad, rumble } from '../pad.js';
import { createBeds } from './sounds.js';

import { picture } from './model.js';

const STOP = { stop: true };
const later = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (id, html = '') => {
  const e = document.createElement('div');
  e.id = id;
  e.innerHTML = html;
  document.body.appendChild(e);
  return e;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (u) => u * u * (3 - 2 * u);
export const mix = (a, b, u) => a + (b - a) * u;
const reading = (s) => 1.1 + String(s).split(/\s+/).length * 0.27;

export function createKit(env) {
  const beds = createBeds();
  const { C, state, sfx, sting, setSky, ui, stick } = env;
  // what's being held down: scripts with a machine to work read it, even while the camera's theirs
  const down = new Set();
  addEventListener('keyup', (e) => down.delete(e.key.toLowerCase()), true);
  addEventListener('blur', () => down.clear());
  const talk = el('ctalk', '<b></b><p></p><kbd>E</kbd>');
  const ask = el('cask');
  const hud = el('chud', '<div class="ch__a"><b></b><span></span></div><div class="ch__m"></div>');
  const word = el('cword');
  const doing = el('cdo');
  const view = el('cview');
  const end = el('cend');
  const halt = el('chalt');
  const hint = el('ckeys');
  const load = el('cload');
  const { acting } = env;
  let run = null;
  let halted = false;

  // ---------- the parts of a script ----------
  function script(def) {
    const R = { def, t: 0, tasks: [], each: [], undo: [], cam: null, keys: {}, dead: false, slow: 0, music: null, night: null };
    const wait = (test) => new Promise((ok, no) => {
      if (R.dead) return no(STOP);
      R.tasks.push({ test, ok, no });
    });
    const m = {
      R, env, C, state, rumble,
      // (you're heard from where you stand; when it's the camera that's there, it's simply near)
      sfx: (id, o) => sfx(id, o?.pos && R.cam && !R.cam.walk ? { ...o, pos: undefined } : o),
      get t() { return R.t; },
      until: (fn) => wait((dt) => fn(dt)),
      wait: (s) => wait((dt) => (s -= dt) <= 0),
      // runs every frame until the script ends, or until what it returns is called
      each(fn) {
        R.each.push(fn);
        return () => void (R.each = R.each.filter((q) => q !== fn));
      },
      // something to put back when it's over, however it ends
      after: (fn) => R.undo.push(fn),
      add(o, parent = env.world) {
        parent.add(o);
        R.undo.push(() => (o.parent?.remove(o), letGo(o)));
        return o;
      },
      music: (id, energy = 0.5) => (R.music = { id, energy }),
      sting,
      // something that goes on sounding while it's going on (sounds.js); 0 stops it
      bed: (id, level, o) => !R.dead && beds.set(id, level, o?.pos && R.cam && !R.cam.walk ? { ...o, pos: undefined } : o),
      // left/right and up/down, from whatever you play with: 1 is right, 1 is up
      axis() {
        const on = (...k) => (k.some((q) => down.has(q)) ? 1 : 0);
        const c = (v) => clamp(v, -1, 1);
        return {
          x: c(on('d', 'arrowright') - on('a', 'arrowleft') + pad.lx + (stick.active ? stick.x : 0)),
          y: c(on('w', 'arrowup') - on('s', 'arrowdown') + pad.ly + (stick.active ? stick.y : 0)),
        };
      },
      held: (...k) => k.some((q) => down.has(q)),
      // what you've learned on the way here (career.js)
      skill: (id) => env.skill(id),
      more: (id, k = 0.06) => 1 + (env.skill(id) - 1) * k,
      // ----- the camera -----
      // shot(u, t): { pos, look, fov }, held until the next one or free()
      cut(shot, secs = 1) {
        R.cam = { shot: typeof shot === 'function' ? shot : () => shot, t: 0, secs };
        document.body.classList.add('is-cine', 'is-film');
      },
      pan(a, b, secs) {
        m.cut((u) => {
          const e = smooth(u);
          const l = (p, q) => p.map((v, i) => mix(v, q[i], e));
          return { pos: l(a.pos, b.pos || a.pos), look: l(a.look, b.look || a.look), fov: mix(a.fov || 45, b.fov || a.fov || 45, e) };
        }, secs);
      },
      // the script has the camera, and you've still got something to do: no black bars
      // (and with `walk`, it's you on your own two feet in front of it)
      rig(shot, walk = false) {
        R.cam = { shot, t: 0, secs: 1, open: true, walk };
        document.body.classList.remove('is-cine');
        document.body.classList.add('is-film');
      },
      free() {
        R.cam = null;
        state.shot = null;
        document.body.classList.remove('is-cine', 'is-film');
      },
      // hold: you can't move, though the picture is still yours
      hold: (on) => (R.hold = on),
      slow(k, secs) {
        C.slow = k;
        R.slow = secs * k;
      },
      // ----- talking -----
      async say(who, text, secs = reading(text)) {
        speak(who, text);
        acting.listen = who?.root ? who : null;
        talk.classList.add('is-key');
        R.skip = false;
        await wait((dt) => (secs -= dt) <= 0 || R.skip);
        R.skip = false;
        acting.listen = null;
        hush(who);
      },
      // over whatever you're doing: it doesn't wait
      line(who, text, secs = reading(text) + 0.8) {
        const id = (R.lineId = (R.lineId || 0) + 1);
        speak(who, text);
        talk.classList.remove('is-key');
        wait((dt) => (secs -= dt) <= 0).then(() => R.lineId === id && !talk.classList.contains('is-key') && hush(who), () => {});
      },
      // ----- questions -----
      // cards side by side, or answers one under another; gives back which
      async pick({ who, q, options, secs = 0, late = 0, tall = false, onLook }) {
        if (who) speak(who, q), (acting.listen = who.root ? who : null);
        talk.classList.remove('is-key');
        R.lineId = (R.lineId || 0) + 1;
        ask.className = `is-on ${tall ? 'is-tall' : ''}`;
        ask.innerHTML = `${who ? '' : `<h2>${esc(q)}</h2>`}<div class="ck__c">${options.map((o, i) => `<button data-i="${i}" style="--c:${o.color || '#ff4f9e'}"><i>${i + 1}</i>${o.art ? `<span class="ck__a">${o.art}</span>` : ''}<b>${esc(o.name)}</b>${o.text ? `<em>${esc(o.text)}</em>` : ''}</button>`).join('')}</div>${secs ? '<u class="ck__t"><s></s></u>' : ''}`;
        const cards = [...ask.querySelectorAll('button')];
        let at = -1;
        let got = -1;
        const look = (i) => {
          at = (i + cards.length) % cards.length;
          cards.forEach((c, k) => c.classList.toggle('is-at', k === at));
          onLook?.(at);
        };
        const take = (i) => {
          if (i >= 0 && i < cards.length) got = i;
        };
        cards.forEach((c, i) => ((c.onclick = () => take(i)), (c.onpointerenter = () => at !== i && (look(i), sfx('hover')))));
        secs *= m.more('charm', 0.08);
        if (options.length && !secs) look(0);
        R.ask = {
          key(k) {
            if (+k >= 1 && +k <= cards.length) return take(+k - 1), true;
            const d = { a: -1, arrowleft: -1, w: -1, arrowup: -1, d: 1, arrowright: 1, s: 1, arrowdown: 1 }[k];
            if (d) return look(at < 0 ? (d > 0 ? 0 : cards.length - 1) : at + d), sfx('click'), true;
            if ((k === 'e' || k === 'enter' || k === ' ') && at >= 0) return take(at), true;
            return k !== 'escape';
          },
        };
        const bar = ask.querySelector('s');
        let left = secs;
        await wait((dt) => {
          if (secs) {
            const was = Math.ceil(left);
            left -= dt;
            bar.style.transform = `scaleX(${clamp(left / secs, 0, 1)})`;
            if (Math.ceil(left) !== was && left < 4 && left > 0) sfx('tick');
            if (left <= 0 && got < 0) return true;
          }
          return got >= 0;
        });
        const timedOut = got < 0;
        if (timedOut) got = late;
        R.ask = null;
        // (and it's you who says it: a hand out, or both of them on your head)
        acting.listen = null;
        if (!acting.hands && R.cam) acting.do(timedOut ? 'cNo' : 'cReply', 1.1);
        cards.forEach((c, k) => c.classList.add(k === got ? 'is-got' : 'is-no'));
        sfx(timedOut ? 'time' : 'stamp');
        let hold = 0.45;
        await wait((dt) => (hold -= dt) <= 0);
        ask.className = '';
        if (who) hush(who);
        m.timedOut = timedOut;
        return got;
      },
      // who comes along: a table of people, what each costs, what each is good for
      async team({ q, sub, budget, stats, people }) {
        if (env.skill('charm') > 3) budget++;
        const on = new Set();
        const sum = (k) => people.reduce((s, p, i) => s + (on.has(i) ? p.gives[k] || 0 : 0), 0);
        const spent = () => people.reduce((s, p, i) => s + (on.has(i) ? p.cost : 0), 0);
        let at = 0;
        let ok = false;
        ask.className = 'is-on is-team';
        const draw = () => {
          const left = budget - spent();
          ask.innerHTML = `<div class="ck__h"><div><h2>${esc(q)}</h2><p>${esc(sub)}</p></div><div class="ck__b" aria-label="${left} of ${budget} left">${Array.from({ length: budget }, (_, i) => `<i class="${i < left ? 'is-on' : ''}"></i>`).join('')}</div></div>
            <div class="ck__p">${people.map((p, i) => `<button data-i="${i}" class="${on.has(i) ? 'is-got' : p.cost > left ? 'is-dear' : ''} ${at === i ? 'is-at' : ''}"><i>${i + 1}</i><b>${esc(p.name)}</b><em>${esc(p.text)}</em><span>${Array.from({ length: p.cost }, () => '<s></s>').join('')}</span></button>`).join('')}</div>
            <div class="ck__s">${stats.map((s) => `<div><b>${esc(s.name)}</b><u>${Array.from({ length: s.max }, (_, i) => `<i class="${i < s.base ? 'is-base' : i < s.base + sum(s.id) ? 'is-on' : ''}"></i>`).join('')}</u><span>${esc(s.text)}</span></div>`).join('')}</div>
            <button class="btn" data-go ${on.size ? '' : 'disabled'}>That's my crew <kbd>E</kbd></button>`;
          for (const b of ask.querySelectorAll('[data-i]')) b.onclick = () => flip(+b.dataset.i);
          ask.querySelector('[data-go]').onclick = () => (ok = on.size > 0);
        };
        const flip = (i) => {
          if (!people[i]) return;
          at = i;
          if (on.has(i)) on.delete(i), sfx('click');
          else if (people[i].cost <= budget - spent()) on.add(i), sfx('stamp');
          else sfx('bump', { gap: 0.2 });
          draw();
        };
        draw();
        R.ask = {
          key(k) {
            if (+k >= 1 && +k <= people.length) return flip(+k - 1), true;
            const d = { a: -1, arrowleft: -1, d: 1, arrowright: 1 }[k];
            if (d) return (at = (at + d + people.length) % people.length), sfx('click'), draw(), true;
            if (k === ' ') return flip(at), true;
            if (k === 'e' || k === 'enter') return (ok = on.size > 0), true;
            return k !== 'escape';
          },
        };
        await wait(() => ok);
        R.ask = null;
        sfx('goal');
        ask.className = '';
        return Object.fromEntries([...stats.map((s) => [s.id, s.base + sum(s.id)]), ['who', [...on].map((i) => people[i].id)]]);
      },
      // ----- what's on the screen while you play -----
      hud(o) {
        hud.classList.toggle('is-on', !!o);
        if (!o) return void ((R.hud = null), (hint.className = ''));
        const s = R.hud || {};
        const [a, b] = hud.querySelector('.ch__a').children;
        const clock = o.time === undefined ? o.big ?? '' : `${Math.floor(Math.max(0, o.time) / 60)}:${String(Math.floor(Math.max(0, o.time) % 60)).padStart(2, '0')}`;
        if (s.clock !== clock) a.textContent = clock;
        if (s.goal !== o.goal) b.textContent = o.goal || '';
        const n = Math.ceil(o.time);
        if (n !== s.n && n < 6 && n > 0 && s.n) sfx('low', { n });
        a.classList.toggle('is-low', o.time !== undefined && o.time < 15);
        const M = hud.querySelector('.ch__m');
        const list = o.meters || [];
        const key = list.map((q) => q.name).join('|');
        if (s.key !== key) M.innerHTML = list.map((q) => `<div style="--c:${q.color || '#ffcf4a'}"><span>${esc(q.name)}</span><u><s></s></u></div>`).join('');
        list.forEach((q, i) => {
          M.children[i].querySelector('s').style.transform = `scaleX(${clamp(q.v, 0, 1).toFixed(3)})`;
          M.children[i].classList.toggle('is-low', q.v < 0.25);
        });
        R.hud = { clock, goal: o.goal, key, n };
      },
      word(text, good = true) {
        word.textContent = text;
        word.className = '';
        void word.offsetWidth;
        word.className = `is-on ${good ? 'is-good' : 'is-bad'}`;
        // how it went is on you, too
        if (!acting.hands && !acting.one && !env.driver.S.on && state.speed < 0.3) acting.do(good ? 'cYes' : 'cNo', 0.95);
      },
      // the one thing to press; tapping it works too
      action(label, key = 'e', fn = null) {
        if (!label) {
          if (R.doing) (delete R.keys[R.doing.key], (R.doing = null), (doing.className = ''));
          return;
        }
        if (R.doing?.label === label && R.doing.key === key) return void ((R.doing.fn = fn), (R.keys[key] = fn));
        if (R.doing) delete R.keys[R.doing.key];
        R.doing = { label, key, fn };
        R.keys[key] = fn;
        doing.innerHTML = `<button><kbd>${key === ' ' ? 'Space' : key.toUpperCase()}</kbd>${esc(label)}</button>`;
        doing.className = 'is-on';
        doing.firstChild.onpointerdown = (e) => (e.preventDefault(), e.stopPropagation(), R.doing?.fn?.());
      },
      // thrown off, or it's upside down: back on, on the road
      remount(v, p) {
        if (env.mounted() === v) return false;
        env.mount(v.spec.id, p);
        return true;
      },
      key: (k, fn) => (fn ? (R.keys[k] = fn) : delete R.keys[k]),
      // what you've got to work with, for as long as it takes to read: [['move', 'Steer'], ['e', 'Throw']]
      keys(list) {
        const touch = matchMedia('(pointer: coarse)').matches;
        const names = pad.on ? { move: 'Stick', lr: 'Stick', ud: 'Stick', e: 'X', space: 'A', shift: 'RT' }
          : touch ? { move: 'Stick', lr: 'Stick', ud: 'Stick', e: 'Button', space: 'Button', shift: '' }
            : { move: 'W A S D', lr: 'A D', ud: 'W S', e: 'E', space: 'Space', shift: 'Shift' };
        const how = (k) => (names[k] ?? k).split(' ').filter(Boolean);
        hint.innerHTML = list.map(([k, text]) => [how(k), text]).filter(([k]) => k.length).map(([k, text]) => `<div><span>${k.map((q) => `<kbd>${q}</kbd>`).join('')}</span>${esc(text)}</div>`).join('');
        hint.className = '';
        void hint.offsetWidth;
        hint.className = 'is-on';
      },
      // a layer of its own for a script to draw on
      screen(o) {
        run.screen = o;
      },
      view(html, cls = '') {
        if (html === null) return void ((view.className = ''), (view.innerHTML = ''));
        view.innerHTML = html;
        view.className = `is-on ${cls}`;
        return view;
      },
      // (whatever a scene brings with it is made ready in the dark, so it never stutters into view)
      fade: (fn) => new Promise((ok, no) => {
        const go = async () => {
          try {
            await fn?.();
            if (R.dead) return no(STOP);
            await warm(R);
            if (R.loading) await lift(R);
            ok();
          } catch (e) {
            no(e);
          }
        };
        if (R.loading || ui.fade(go) === false) go();
      }),
      sky(a, b, u, over) {
        R.sky = true;
        setSky(a, b, u, over);
      },
      // ----- the end -----
      async done({ stars, title, text, rows, real, extra = [] }) {
        m.hud(null);
        m.action(null);
        m.view(null);
        hint.className = '';
        hush();
        const old = env.save.camps?.[def.id] || { stars: 0, runs: 0 };
        const up = Math.max(0, stars - old.stars);
        const was = env.skills();
        (env.save.camps ||= {})[def.id] = { stars: Math.max(old.stars, stars), runs: old.runs + 1 };
        env.keep(true);
        const best = old.runs > 0 && stars > old.stars;
        // the first thing on the list that would have earned more
        const tip = stars < 3 && rows.find(([, , good, how]) => !good && how)?.[3];
        const grew = env.skills().filter((q, i) => q.points > was[i].points);
        end.style.setProperty('--c', def.color);
        end.innerHTML = `<div class="ce"><div class="ce__s" aria-label="${stars} of 3 stars">${[0, 1, 2].map((i) => `<i class="${i < stars ? 'is-on' : ''}" style="--i:${i}"></i>`).join('')}${best ? '<em>Your best yet</em>' : ''}</div>
          <h2>${esc(title)}</h2>${env.save.name ? `<p class="ce__b">Made by ${esc(env.save.name)}</p>` : ''}<p class="ce__t">${esc(text)}</p>
          <ul>${rows.map(([a, b, good]) => `<li class="${good ? 'is-good' : ''}"><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('')}</ul>
          ${tip ? `<p class="ce__n"><b>For another star</b> ${esc(tip)}</p>` : ''}
          ${grew.length ? `<div class="ce__k">${grew.map((q) => `<div class="${q.level > was.find((w) => w.id === q.id).level ? 'is-up' : ''}"><b>${esc(q.name)} ${q.level}</b><u><s style="--a:${(was.find((w) => w.id === q.id).points / q.max).toFixed(2)};--b:${(q.points / q.max).toFixed(2)}"></s></u></div>`).join('')}</div>` : ''}
          ${real ? `<button class="ce__r" data-do="real"><img src="${esc(real.img)}" alt=""><span><em>${esc(real.say)}</em><b>${esc(real.title)}</b></span></button>` : ''}
          <div class="gd__b"><button class="btn" data-do="done">Back to the city <kbd>E</kbd></button><button class="btn btn--ghost" data-do="again">Make another</button>${extra.map((x) => `<button class="btn btn--ghost" data-do="${x.id}">${esc(x.name)}</button>`).join('')}</div></div>`;
        end.classList.add('is-on');
        beds.clear();
        sting(stars ? 'win' : 'lose');
        // (each star lands with its picture)
        let lit = 0;
        let clock = -0.35;
        m.each((dt) => {
          clock += dt;
          if (lit < stars && clock >= lit * 0.22) sfx('star', { n: lit++, gap: 0 });
        });
        if (stars === 3) {
          const P = state.pos;
          let n = 0;
          let next = 0.5;
          m.each((dt) => {
            if (n > 5 || (next -= dt) > 0) return;
            next = 0.7;
            sfx(n % 2 ? 'boom' : 'launch', { gap: 0 });
            C.fireworks(P.x + Math.sin(n * 2.4) * 14, P.y + 13 + (n % 3) * 3, P.z + Math.cos(n * 2.4) * 14);
            C.confetti(P.x, P.z, ['#ffcf4a', def.color, '#35c7d6'][n++ % 3], 40, P.y + 3);
          });
        }
        env.xp(60 + up * 120, title);
        env.badges();
        for (;;) {
          let got = null;
          for (const b of end.querySelectorAll('[data-do]')) b.onclick = () => (got = b.dataset.do);
          R.ask = { key: (k) => (k === 'e' || k === 'enter' || k === 'escape' ? ((got = 'done'), true) : false) };
          await wait(() => got);
          const x = extra.find((q) => q.id === got);
          if (x) {
            x.fn();
            continue;
          }
          if (got === 'real') {
            env.openReal(real.slug);
            continue;
          }
          R.ask = null;
          end.classList.remove('is-on');
          return got;
        }
      },
    };
    let mouth = null;
    function speak(who, text) {
      const w = who || {};
      if (mouth && mouth !== w) mouth.talk?.(false);
      mouth = w;
      w.talk?.(true, text);
      talk.style.setProperty('--c', w.color || '#ffcf4a');
      talk.children[0].textContent = w.name || '';
      talk.children[1].textContent = text;
      talk.classList.remove('is-on');
      void talk.offsetWidth;
      talk.classList.add('is-on');
      sfx('mumble', { text, pitch: w.voice || 1, rough: w.rough || 0 });
    }
    function hush() {
      mouth?.talk?.(false);
      mouth = null;
      talk.classList.remove('is-on', 'is-key');
    }
    R.hush = hush;
    R.mouth = () => mouth;
    return m;
  }

  // ---------- starting and stopping ----------
  // getting the shaders and pictures of what's in front of the camera on to the graphics card
  async function warm(R) {
    if (!env.renderer?.compileAsync) return;
    const c = R.cam;
    const q = c?.shot(0, 0);
    if (q) {
      state.shot = q;
      env.camera.position.fromArray(q.pos);
      env.camera.lookAt(...q.look);
      env.camera.updateMatrixWorld();
    }
    try {
      await Promise.race([env.renderer.compileAsync(env.scene, env.camera), later(5000)]);
    } catch {
      /* the first frames will do whatever's left */
    }
  }
  // the loading screen: what it is, what you'll be doing, and how far along everything really is
  const filled = (k, text) => {
    load.querySelector('.cl__f s').style.transform = `scaleX(${k})`;
    if (text) load.querySelector('.cl__f em').textContent = text;
  };
  function curtain(def) {
    const b = env.brief(def.id);
    const touch = matchMedia('(pointer: coarse)').matches;
    const name = (k) => (touch ? '' : pad.on ? { E: 'X', Space: 'A' }[k] || 'Stick' : k || '');
    load.style.setProperty('--c', def.color);
    load.innerHTML = `<img src="${env.cover(def.id)}" alt=""><div class="cl__t"><p>${esc(def.kind)}</p><h2>${esc(def.name)}</h2></div>
      <ol>${b.do.map(([t, how, k]) => `<li><b>${esc(t)}</b><span>${esc(how)}</span>${name(k) ? `<kbd>${esc(name(k))}</kbd>` : ''}</li>`).join('')}</ol>
      <div class="cl__f"><em></em><button class="btn" hidden>Start ${touch ? '' : `<kbd>${pad.on ? 'A' : 'E'}</kbd>`}</button><u><s></s></u></div>`;
    load.className = 'is-on';
    void load.offsetWidth;
  }
  async function lift(R) {
    filled(1, 'Ready');
    const b = load.querySelector('button');
    b.hidden = false;
    let go = false;
    // it starts by itself once there's been time to read it; or when you say so
    await new Promise((ok, no) => {
      let t = 9 - (R.t - R.loadAt);
      R.ask = { key: (k) => (k === 'e' || k === 'enter' || k === ' ' ? ((go = true), true) : k !== 'escape') };
      b.onclick = () => (go = true);
      R.tasks.push({ test: (dt) => (t -= dt) <= 0 || go, ok, no });
    });
    R.ask = null;
    R.loading = false;
    sfx('whoosh');
    if (R.cam) R.cam.t = 0;
    load.className = 'is-on is-off';
    setTimeout(() => load.className === 'is-on is-off' && ((load.className = ''), (load.innerHTML = '')), 650);
  }
  async function play(def, before) {
    if (run) stop();
    const m = script(def);
    run = m.R;
    halted = false;
    document.body.classList.add('is-shoot');
    document.body.dataset.shoot = def.id;
    talk.className = ask.className = '';
    down.clear();
    const R = run;
    R.loading = true;
    R.loadAt = 0;
    let again = false;
    try {
      curtain(def);
      const stop = () => {
        if (R.dead) throw STOP;
      };
      // (each step gets a frame, so the bar can be seen to move)
      await later(60);
      stop();
      before?.();
      const b = env.brief(def.id);
      const art = [env.cover(def.id), ...b.pics.map((q) => env.img(q))];
      let got = 0;
      filled(0.08, 'Hanging the pictures');
      await Promise.race([Promise.all(art.map((q) => picture(q).then(() => filled(0.08 + (++got / art.length) * 0.3)))), later(6000)]);
      await Promise.race([document.fonts?.ready, later(2000)]);
      stop();
      filled(0.42, 'Dressing the set');
      await later(30);
      stop();
      env.stage.show(def.id);
      filled(0.68, 'Calling the crew');
      await later(30);
      stop();
      filled(0.82, 'Setting the lights');
      again = (await def.play(m)) === 'again';
    } catch (e) {
      if (e !== STOP) {
        console.error(e);
        C.toast('<b>That production fell apart.</b> Try it again from its marker.', 4000);
      }
    }
    if (run === R || R.dead) clean(R);
    if (again) play(def);
  }
  // off the graphics card with it. (Never what belongs to the city: its shapes can't be sent twice, see lean.js)
  function letGo(o) {
    o.traverse((q) => {
      const p = q.geometry?.attributes.position;
      if (p && (p.array || p.data?.array)) q.geometry.dispose();
      if (q.isSkinnedMesh) q.skeleton?.dispose();
    });
  }
  function clean(R) {
    if (R.cleaned) return;
    R.cleaned = true;
    R.dead = true;
    R.hush();
    beds.clear();
    for (const f of R.undo.reverse()) {
      try {
        f();
      } catch (e) {
        console.error(e);
      }
    }
    C.slow = 1;
    state.shot = null;
    state.glance = state.lift = 0;
    if (R.sky) setSky(null);
    for (const e of [talk, ask, hud, word, doing, view, end, halt, hint, load]) e.className = '';
    env.stage.clear();
    view.innerHTML = '';
    document.body.classList.remove('is-shoot', 'is-cine', 'is-film');
    delete document.body.dataset.shoot;
    if (run === R) run = null;
    env.onStop?.();
  }
  function stop() {
    const R = run;
    if (!R) return;
    R.dead = true;
    for (const q of R.tasks.splice(0)) q.no(STOP);
    clean(R);
  }
  function pause(on = !halted) {
    if (!run) return;
    halted = on;
    down.clear();
    halt.className = on ? 'is-on' : '';
    if (!on) return;
    halt.innerHTML = `<div><h2>${esc(run.def.name)}</h2><p>Paused.</p><div class="gd__b"><button class="btn" data-k="on">Keep going <kbd>E</kbd></button><button class="btn btn--ghost" data-k="again">Start over <kbd>R</kbd></button><button class="btn btn--ghost" data-k="out">Leave <kbd>X</kbd></button></div></div>`;
    for (const b of halt.querySelectorAll('button')) b.onclick = () => halting(b.dataset.k);
  }
  function halting(what) {
    pause(false);
    const def = run?.def;
    if (what === 'again') (stop(), env.start(def));
    else if (what === 'out') stop();
  }

  // ---------- keys ----------
  function key(k) {
    if (!run) return false;
    down.add(k);
    if (halted) {
      if (k === 'e' || k === 'enter' || k === 'escape') halting('on');
      else if (k === 'r') halting('again');
      else if (k === 'x') halting('out');
      return true;
    }
    if (run.ask?.key(k)) return true;
    if (k === 'escape') return run.loading ? stop() : pause(true), true;
    if (run.ask) return true;
    if (talk.classList.contains('is-key') && (k === 'e' || k === 'enter' || k === ' ')) return (run.skip = true), true;
    if (run.keys[k]) return run.keys[k](), true;
    // (none of the city's other keys while you're working: getting out, the map, the time of day…)
    return !['w', 'a', 's', 'd', ' ', 'shift', 'c', 'v', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'r'].includes(k) || (!!run.cam && !run.cam.walk);
  }
  talk.onclick = () => run && (run.skip = true);

  function buttons() {
    if (!pad.on || !run) return;
    const hit = (i) => pad.hit[i];
    if (hit(9)) return void pause();
    if (halted) return void ((hit(0) || hit(2)) && halting('on'));
    if (run.ask || talk.classList.contains('is-key')) {
      if (hit(0) || hit(2)) key('e');
      if (hit(3)) key(' ');
      if (hit(14)) key('a');
      if (hit(15)) key('d');
    } else if (hit(2) && run.doing) run.doing.fn?.();
  }

  const mouthOf = (R) => (R.mouth()?.root ? R.mouth() : null);
  function update(dt) {
    buttons();
    beds.update(halted);
    const R = run;
    if (!R || halted) return;
    R.t += dt;
    if (R.slow > 0 && (R.slow -= dt) <= 0) C.slow = 1;
    if (R.cam) {
      const c = R.cam;
      c.t += dt;
      const s = c.shot(clamp(c.t / c.secs, 0, 1), c.t);
      if (s) state.shot = s;
    }
    acting.eye(R.cam || acting.listen ? mouthOf(R) : null, dt);
    for (const f of R.each) f(dt);
    for (const q of [...R.tasks]) {
      if (R.dead) break;
      const v = q.test(dt);
      if (!v) continue;
      R.tasks.splice(R.tasks.indexOf(q), 1);
      q.ok(v);
    }
  }
  return {
    beds,
    play, stop, pause, key, update,
    get run() { return run; },
    get hold() { return !!run && (halted || run.loading || acting.still || (!!run.cam && !run.cam.walk) || !!run.hold || !!run.ask); },
    get film() { return !!run?.cam && !run.cam.open; },
    get music() { return run?.music || null; },
    get halted() { return halted; },
    get screen() { return ((!run?.cam || run.cam.open) && run?.screen) || null; },
  };
}
