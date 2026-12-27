// The player: takes a mood (where you are, how fast, how close the race) and keeps the band on it. Changes
// wait for the bar line, layers come and go with the energy, and nothing is ever cut off mid-phrase unless a
// race is starting. Works on a live context or an offline one, so it can be checked as a file.
import { RATE, JOBS, NOTES, bake } from './instruments.js';
import { track, STINGS, BASANT } from './tracks.js';

const HIT = { X: 1, x: 0.8, o: 0.42 };
const parsed = new Map();
const melody = (s) => {
  if (!parsed.has(s)) parsed.set(s, s ? s.split(' ').map((q) => q.split(/[:/]/).map(Number)) : []);
  return parsed.get(s);
};
const SUSTAIN = new Set(['bansuri', 'sarangi', 'shehnai', 'harmonium', 'lead', 'reese', 'pad', 'horn', 'bow', 'choir', 'voice']);
const GLIDE = new Set(['bansuri', 'sarangi', 'lead', 'voice']);
// the balance between them, set by measuring: less of what rumbles, more of what sparkles
const MIX = {
  kick: 0.5, sub: 0.3, bass: 0.4, reese: 0.42, taiko: 0.42, dhol: 0.55, ge: 0.5, boom: 0.4, tanpura: 0.8, pad: 0.85, fall: 0.35, keys: 0.8,
  hat: 2.6, open: 2.3, shaker: 2.4, ghungroo: 1.7, manjira: 1.3, snare: 1, clap: 1.15, tili: 1.6, na: 1.5, te: 1.5, rim: 1.3,
  sitar: 1.5, santoor: 1.45, bansuri: 1.05, sarangi: 1.1, shehnai: 1.15, harmonium: 0.9, lead: 1.1, arp: 1.35, strings: 1.4, kalimba: 1.1, glass: 1.3, cow: 1.2,
  horn: 0.5, brass: 1.1, bow: 1.1, choir: 1.2, voice: 1.1, morchang: 1.2, khartal: 1.5, war: 0.5,
};
const ROOT = 50; // everything is in D, so any two pieces can follow each other
const URGENT = /^(grid|race|tops|festival)/;

export function createScore({ ctx, out, reverb = null, live = true }) {
  const kit = {};
  const ready = ([name, note], ch) => {
    const b = ctx.createBuffer(ch.length, ch[0].length, RATE);
    ch.forEach((c, i) => b.copyToChannel(c, i));
    (kit[name] ||= {})[note ?? 0] = b;
  };
  const rest = [...JOBS];
  const here = () => {
    // (no worker to be had: make them here, one at a time, between frames)
    const job = rest.shift();
    if (!job) return;
    if (!kit[job[0]]?.[job[1] ?? 0]) ready(job, bake(job));
    setTimeout(here, 30);
  };
  if (!live) for (const job of JOBS) ready(job, bake(job));
  else {
    try {
      const w = new Worker(new URL('./band.worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => ready(...e.data);
      w.onerror = here;
    } catch {
      here();
    }
  }

  // ---------- the desk: two decks, so one piece can go out as the next comes in ----------
  const gain = (v, to) => {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  };
  const room = ctx.createBiquadFilter(); // shut a little indoors and behind a menu
  room.type = 'lowpass';
  room.frequency.value = 18000;
  room.Q.value = 0.4;
  const all = gain(1, out);
  // (nothing below hearing, a little air on top, and level with the rest of the city's sound)
  const floor = ctx.createBiquadFilter();
  floor.type = 'highpass';
  floor.frequency.value = 34;
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 3600;
  air.gain.value = 5;
  const trim = gain(0.25, all);
  room.connect(floor).connect(air).connect(trim);
  const wet = reverb ? gain(0.3, reverb) : null;
  function deck(T) {
    const top = gain(0, room);
    const D = { top, drums: gain(1, top), tune: gain(1, top), pans: {}, T, dead: 0 };
    if (wet) D.revIn = gain(0, wet);
    // an echo in time with it, three sixteenths back
    const dl = ctx.createDelay(1.5);
    dl.delayTime.value = Math.min(1.4, (60 / T.bpm / 4) * 3);
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;
    const fb = gain(0.38, dl);
    dl.connect(damp).connect(fb);
    damp.connect(D.tune);
    D.echo = dl;
    return D;
  }
  const panned = (D, group, p) => {
    if (!p) return D[group];
    const k = group + p;
    if (!D.pans[k]) {
      const s = ctx.createStereoPanner();
      s.pan.value = p;
      s.connect(D[group]);
      D.pans[k] = s;
    }
    return D.pans[k];
  };
  // one sound: a drum (note null) or a note, `len` seconds long, slid into from `from`
  function sound(D, name, note, t, { v = 0.5, len = 0, pan = 0, rev = 0, echo = 0, from = null, group = 'tune' }) {
    const set = kit[name];
    if (!set) return;
    v *= MIX[name] ?? 1;
    let b = set[0];
    let rate = 1;
    if (note !== null) {
      let best = 99;
      for (const n of NOTES[name]) if (set[n] && Math.abs(n - note) < Math.abs(best)) (best = note - n), (b = set[n]);
      if (best === 99 || !b) return;
      rate = 2 ** (best / 12);
    }
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.playbackRate.setValueAtTime(from === null ? rate : rate * 2 ** ((from - note) / 12), t);
    if (from !== null) s.playbackRate.exponentialRampToValueAtTime(rate, t + 0.075);
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t);
    let end = t + b.duration / rate;
    if (len) {
      const r = SUSTAIN.has(name) ? 0.14 : 0.3;
      if (t + len + r < end) {
        g.gain.setValueAtTime(v, t + len);
        g.gain.linearRampToValueAtTime(0, t + len + r);
        end = t + len + r;
      }
    }
    s.connect(g).connect(panned(D, group, pan));
    for (const [bus, amt] of [[D.revIn, rev], [D.echo, echo]]) if (bus && amt) {
      const q = ctx.createGain();
      q.gain.value = amt;
      g.connect(q).connect(bus);
    }
    s.start(t);
    s.stop(end + 0.02);
  }

  // (the short phrases have a place of their own: they outlast the piece they came in over)
  const aside = { drums: gain(0.3, all), tune: gain(0.3, all), pans: {}, revIn: wet && gain(1, wet) };

  // ---------- the clock ----------
  let cur = null; // { id, T, D, step, at }
  let want = { id: null, energy: 0.4 };
  let next = 0;
  let energy = 0.4;
  let old = [];
  let hold = 0; // until when the tune keeps out of a sting's way
  const degree = (T, d) => ROOT + T.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const hours = (id) => (/^(walk|radio)/.test(id) ? id.split(':')[2] : null);
  function begin(id, t, quick) {
    const T = track(id);
    const D = deck(T);
    const g = D.top.gain;
    const lift = T.gain ?? 1;
    g.setValueAtTime(0.0001, t);
    g.linearRampToValueAtTime(lift, t + (quick ? 0.03 : cur ? 0.7 : 2.2));
    D.revIn?.gain.setValueAtTime(lift, t);
    if (cur) {
      const o = cur.D;
      // (day into night, or back: one lies down under the other)
      const f = quick ? 0.12 : hours(id) !== hours(cur.id) ? 3.4 : 1.1;
      o.top.gain.cancelScheduledValues(t);
      o.top.gain.setValueAtTime(cur.T.gain ?? 1, t);
      o.top.gain.linearRampToValueAtTime(0, t + f);
      o.revIn?.gain.setValueAtTime(0, t + f);
      o.dead = t + 7;
      old.push(o);
      if (quick && /^(race|tops|festival)/.test(id)) sound(D, 'crash', null, t, { v: 0.4, rev: 0.4 }), sound(D, 'fall', null, t, { v: 0.4 });
    }
    cur = { id, T, D, step: 0, last: {} };
    next = t;
  }
  const chance = (n) => {
    // (the same every time round: a choice, not noise)
    const x = Math.sin((n + 1) * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  function play(t) {
    const { T, D, step } = cur;
    const six = step % 16;
    const bar = Math.floor(step / 16);
    const spb = 60 / T.bpm / 4;
    const sec = T.form[Math.floor(bar / 8) % T.form.length];
    const inPart = bar % 8;
    const chord = T.chords[bar % T.chords.length];
    if (six === 0) energy += (want.energy - energy) * 0.6;
    const E = energy;
    const lastBar = inPart === 7;
    // the joins: a lift out of one part, a crash into the next
    if (six === 0 && inPart === 0 && bar && sec !== 'C' && E > 0.45) sound(D, 'crash', null, t, { v: 0.16, rev: 0.3, group: 'drums' });
    if (lastBar && six === 0 && E > 0.55 && spb * 16 > 1.2) sound(D, 'rise', null, t + spb * 16 - Math.min(2.55, spb * 16), { v: 0.1, len: 2.6 });
    const quietTune = t < hold;
    T.parts.forEach((p, ix) => {
      if ((p.on && !p.on.includes(sec)) || (p.not && p.not.includes(sec)) || (p.min && E < p.min)) return;
      const late = p.loose ? (chance(step * 7 + ix) - 0.4) * 0.012 : 0;
      const o = { pan: p.pan || 0, rev: p.rev || 0, echo: p.echo || 0 };
      if (p.d) {
        const bars = p.p;
        if (p.every && bar % p.every) return;
        let c = bars[bar % bars.length][six];
        // (the hands fill the last half bar)
        if (lastBar && six >= 8 && p.loose && sec !== 'C' && 'na tili te dhol'.includes(p.d)) c = six % 2 && p.d !== 'tili' ? 'o' : 'x';
        const v = HIT[c];
        if (!v) return;
        sound(D, p.d, null, Math.max(t, t + late), { v: p.v * v * (0.88 + 0.2 * chance(step + ix * 31)), ...o, group: 'drums' });
        if (p.pump) {
          const g = D.tune.gain;
          g.setValueAtTime(1 - 0.42 * p.pump, t);
          g.linearRampToValueAtTime(1, t + spb * 3.4);
        }
      } else if (p.drone) {
        // Pa, Sa, Sa, low Sa
        if (six % 8 === 0) {
          const k = (bar * 2 + six / 8) % 4;
          sound(D, 'tanpura', [45, 50, 50, 38][k], t, { v: p.v, ...o });
        }
      } else if (p.pad) {
        const held = T.chords[(bar + T.chords.length - 1) % T.chords.length] === chord && bar % 2;
        if (six || held) return;
        const two = T.chords[(bar + 1) % T.chords.length] === chord && bar % 2 === 0;
        for (const q of [0, 2, 4]) {
          let n = degree(T, chord + q);
          while (n > 67) n -= 12;
          while (n < 55) n += 12;
          sound(D, p.i, n, t, { v: p.v, len: spb * 16 * (two ? 2 : 1) - 0.1, ...o });
        }
      } else if (p.comp) {
        if (!p.comp.includes(String(six))) return;
        for (const q of [0, 2, 4, 6]) {
          let n = degree(T, chord + q);
          while (n > 70) n -= 12;
          while (n < 56) n += 12;
          sound(D, p.i, n, t + q * 0.004, { v: p.v * (six ? 0.7 : 1), len: spb * 5, ...o });
        }
      } else if (p.a) {
        const c = p.a[six];
        if (c === '.') return;
        const n = degree(T, chord + Number(c)) + 12 * (p.o || 0);
        sound(D, p.i, n > 86 ? n - 12 : n, t, { v: p.v * (six % 4 ? 0.8 : 1), len: spb * 1.6, ...o });
      } else if (p.low) {
        for (const [at, d, len] of melody(p.m[bar % p.m.length])) if (at === six) {
          let n = degree(T, chord + d) - 24;
          while (n > 45) n -= 12;
          sound(D, p.i, n, t, { v: p.v, len: len * spb * 0.95, ...o });
        }
      } else {
        // the tune: four bars of it, then a breath, so it never wears out its welcome
        const slow = p.half ? 2 : 1;
        const at16 = p.half ? (bar % 2) * 8 + six / 2 : six;
        const mbar = p.half ? Math.floor(bar / 2) % 4 : bar % 4;
        const calm = T.bpm < 100;
        if (calm && !p.half && inPart > 3 && !(sec === 'D' || E > 0.7)) return;
        if (quietTune) return;
        for (const [at, d, len] of melody(p.m[mbar])) if (at === at16) {
          const n = degree(T, d) + 12 * (p.o || 0);
          const secs = len * slow * spb;
          const prev = cur.last[ix];
          const joined = prev && t - prev.end < 0.06 && GLIDE.has(p.i) && Math.abs(prev.n - n) < 6;
          // a little grace note on the way into a long one
          const grace = !joined && len >= 3 && (p.i === 'sitar' || p.i === 'santoor') && chance(step + ix) < 0.4;
          if (grace) sound(D, p.i, degree(T, d + 1) + 12 * (p.o || 0), t, { v: p.v * 0.6, len: 0.06, ...o });
          sound(D, p.i, n, t + (grace ? 0.075 : Math.max(0, late)), { v: p.v * (at % 4 ? 0.86 : 1), len: secs * (SUSTAIN.has(p.i) ? 0.97 : 1.6), from: joined ? prev.n : null, ...o });
          cur.last[ix] = { n, end: t + secs };
        }
      }
    });
  }
  const due = () => {
    if (!cur || !want.id || want.id === cur.id) return false;
    if (URGENT.test(want.id)) return true;
    // (out of a race, or into a car: at the next beat; from one part of town to the next: at the end of a phrase)
    const near = cur.id.split(':')[0] === want.id.split(':')[0];
    return near ? cur.step % 64 === 0 && cur.step >= 64 : cur.step % 16 === 0 || (URGENT.test(cur.id) && cur.step % 4 === 0);
  };
  // write the music up to time `until`
  function advance(until) {
    if (!cur) {
      if (!want.id) return;
      begin(want.id, Math.max(ctx.currentTime + 0.08, 0.02), false);
    }
    // (back from a hidden tab: start again from now rather than all at once)
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
    while (next < until) {
      if (due()) begin(want.id, next, URGENT.test(want.id));
      const { T } = cur;
      const spb = 60 / T.bpm / 4;
      const sw = T.swing && cur.step % 2 ? T.swing * spb : 0;
      play(Math.max(next + sw, ctx.currentTime + 0.004));
      cur.step++;
      next += spb;
    }
    const now = ctx.currentTime;
    old = old.filter((o) => {
      if (now < o.dead) return true;
      o.top.disconnect();
      o.revIn?.disconnect();
      o.echo.disconnect();
      return false;
    });
  }
  let was = '';
  function set(m) {
    want = { id: m.id, energy: m.energy ?? 0.4 };
    const k = `${m.indoor ? 1 : 0}${m.quiet || 0}`;
    if (k === was) return;
    was = k;
    const t = ctx.currentTime;
    // 0 as it is, 1 behind a menu, 2 out of the way of a film
    room.frequency.setTargetAtTime(m.quiet ? 700 : m.indoor ? 2600 : 18000, t, 0.25);
    all.gain.setTargetAtTime([m.indoor ? 0.75 : 1, 0.55, 0][m.quiet || 0], t, 0.3);
  }
  function sting(kind) {
    const S = STINGS[kind];
    if (!S || !cur) return;
    const t = ctx.currentTime + 0.05;
    const D = aside;
    const T = { scale: kind === 'lose' ? BASANT : cur.T.scale };
    if (S.secs > 2) hold = t + S.secs;
    const s = 0.105;
    for (const [at, d, len] of melody(S.m)) for (const i of S.i) sound(D, i, degree(T, d) + (i === 'glass' ? 24 : 12), t + at * s, { v: 0.3, len: len * s, rev: 0.4 });
    for (const h of S.hit) sound(D, h, null, t + (h === 'manjira' || h === 'taiko' ? 0 : 4 * s), { v: 0.4, rev: 0.3 });
  }
  let timer = null;
  if (live) timer = setInterval(() => ctx.state === 'running' && advance(ctx.currentTime + 0.22), 45);
  return {
    set, sting, advance,
    stop: () => clearInterval(timer),
    get id() {
      return cur?.id || null;
    },
    get energy() {
      return energy;
    },
    get loaded() {
      return Object.values(kit).reduce((s, q) => s + Object.keys(q).length, 0) / JOBS.length;
    },
  };
}
