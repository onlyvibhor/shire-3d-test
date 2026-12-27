// Everybody's voice. Nobody in the city speaks a real language: each person has a throat of their own (how high,
// how big, how quick, how rough, how much they sing), and what they say follows the letters of the line in their
// speech bubble, so a question goes up at the end and a long story takes longer. All of it is made here.
import { kit as K } from '../audio.js';

// the mouth's shape for each vowel: three resonances
const MOUTH = { a: [740, 1180, 2480], e: [510, 1880, 2520], i: [310, 2250, 2950], o: [540, 900, 2420], u: [340, 820, 2280] };
const HISS = { s: [5600, 0.05], z: [4800, 0.03], c: [3600, 0.05], h: [1500, 0.03], f: [3900, 0.035], t: [4200, 0.045], k: [2100, 0.045], p: [900, 0.05], x: [4600, 0.04], j: [3000, 0.03], b: [420, 0.04], d: [2600, 0.025], g: [1500, 0.03] };

// a line as beats: [vowel, the sound before it, how long the pause after]
export function syllables(text, most = 16) {
  const out = [];
  const s = text.toLowerCase();
  let before = '';
  for (let i = 0; i < s.length && out.length < most; i++) {
    const c = s[i];
    if (MOUTH[c] || (c === 'y' && !MOUTH[s[i + 1]])) {
      if (MOUTH[s[i - 1]]) continue;
      if (c === 'e' && !/[a-z]/.test(s[i + 1] || ' ') && out.length && MOUTH[s[i - 2]]) continue; // (a silent e)
      out.push([c === 'y' ? 'i' : c, before, 0]);
      before = '';
    } else if (/[a-z]/.test(c)) before = c;
    else {
      before = '';
      const q = out.at(-1);
      if (q) q[2] = Math.max(q[2], /[.!?…]/.test(c) ? 0.24 : /[,;:—]/.test(c) ? 0.14 : 0.028);
    }
  }
  return out;
}

// v: { f0, size, pace, rough, lilt }
export function speak(o, text, v, { mood = 'say', most = 16, level = 1 } = {}) {
  const c = K.ctx;
  const t0 = K.now() + 0.02;
  const beats = syllables(text, most);
  if (!beats.length) return 0;
  const up = /\?\s*$/.test(text);
  const loud = /!\s*$/.test(text) || mood === 'shout';
  const src = c.createOscillator();
  src.type = 'sawtooth';
  const soft = c.createOscillator(); // (an octave of body under it, so it isn't a buzzer)
  soft.type = 'triangle';
  const amp = c.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  const out = c.createGain();
  out.gain.value = 0.5 * level * (loud ? 1.25 : 1) * (mood === 'aside' ? 0.62 : 1);
  const warm = c.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = loud ? 4600 : 3500;
  const forms = [0, 1, 2].map((i) => {
    const b = c.createBiquadFilter();
    b.type = 'bandpass';
    b.Q.value = [5, 8, 9][i];
    const g = c.createGain();
    g.gain.value = [1.5, 0.95, 0.34][i];
    src.connect(b).connect(g).connect(amp);
    return b;
  });
  const body = c.createGain();
  body.gain.value = 0.16;
  soft.connect(body).connect(amp);
  amp.connect(warm).connect(out).connect(o);
  let rough = null;
  if (v.rough > 0.05) {
    rough = c.createOscillator();
    const rg = c.createGain();
    rough.frequency.value = 27 + v.rough * 20;
    rg.gain.value = v.f0 * 0.09 * v.rough;
    rough.connect(rg);
    rg.connect(src.frequency);
    rough.start(t0);
  }
  let t = t0;
  const n = beats.length;
  const top = v.f0 * (loud ? 1.28 : 1) * (mood === 'aside' ? 0.96 : 1);
  beats.forEach(([vowel, before, rest], i) => {
    const u = n > 1 ? i / (n - 1) : 1;
    // the tune: a slow fall, a sway of their own, and the last word up or down
    let f = top * (1.1 - 0.2 * u) * (1 + v.lilt * Math.sin(i * 2.1 + v.f0) * 0.13);
    if (i === n - 1) f *= up ? 1.32 : 0.84;
    else if (up && i === n - 2) f *= 1.1;
    const d = ((i === n - 1 ? 0.17 : 0.095 + (rest > 0.02 ? 0.03 : 0)) * (loud ? 1.12 : 1)) / v.pace;
    const h = HISS[before];
    if (h) K.burst({ kind: 'white', t, a: 0.002, d: h[1], v: 0.055 * level * (mood === 'aside' ? 0.6 : 1), f: h[0], q: 1.3, dest: o }), (t += h[1] * 0.55);
    src.frequency.setTargetAtTime(f, t, 0.016);
    src.frequency.setTargetAtTime(f * (i === n - 1 && up ? 1.18 : 0.93), t + d * 0.45, 0.04);
    soft.frequency.setTargetAtTime(f, t, 0.016);
    MOUTH[vowel].forEach((q, k) => forms[k].frequency.setTargetAtTime(q * v.size, t, 0.014));
    amp.gain.setTargetAtTime(0.4, t, 0.011);
    amp.gain.setTargetAtTime(0.0001, t + d * 0.72, 0.02);
    t += d + (rest * 0.9) / v.pace + 0.012;
  });
  const end = t + 0.15;
  src.start(t0);
  soft.start(t0);
  src.stop(end);
  soft.stop(end);
  rough?.stop(end);
  src.onended = () => out.disconnect();
  return end - t0;
}
Object.assign(K.SFX, {
  voice: (o, { text = 'la la', v, mood, most, level } = {}) => speak(o, text, v || voiceOf(0.3, false), { mood, most, level }),
  // (the missions' crews speak with it too: they ask by pitch, and for how long)
  mumble: (o, { n = 5, pitch = 1, rough = 0, text } = {}) => {
    const s = text || Array.from({ length: Math.max(1, n) }, () => 'bdkmnstlr'[Math.floor(Math.random() * 9)] + 'aeiou'[Math.floor(Math.random() * 5)]).join('');
    speak(o, s, { f0: Math.max(78, Math.min(330, 128 * pitch)), size: Math.max(0.86, Math.min(1.3, 0.8 + pitch * 0.22)), pace: 1.12, rough, lilt: 1 }, { most: 18, level: 0.95 });
  },
});

// someone's own voice, the same every time you meet them
export function voiceOf(seed, fem) {
  const k = (n) => (((seed * n * 7.31 + n * 0.137) % 1) + 1) % 1;
  return {
    f0: fem ? 178 + k(3) * 84 : 92 + k(3) * 62,
    size: (fem ? 1.15 : 0.98) + (k(5) - 0.5) * 0.13,
    pace: 0.88 + k(7) * 0.4,
    rough: k(11) < 0.22 ? 0.3 + k(13) * 0.7 : 0,
    lilt: 0.4 + k(17) * 1.3,
  };
}

// ---------- who's talking ----------
const PASSING = ['Did you see the match?', 'No, no, left at the big tree.', 'Chai first. Then we decide.', 'Is that thing safe up there?', 'I told them, not on a Monday.', 'Where did I park?', 'Look at the colour of that sky!', 'Two more minutes, I promise.', 'So I said yes, obviously.', 'Who drives like that?', 'Have you eaten?', 'It was here yesterday.', 'Ha! That is what they all say.', 'You go, I will catch up.', 'What a view.'];
export const HELLO = ['Namaste!', 'Lovely evening for it.', 'Mind the scooters.', 'Good day!', 'Nice shoes.', 'All well?', 'Have you been up on the roofs yet?', 'Careful, somebody drives like a film star.', 'The chai cart by the tree. Trust me.', 'Lost? Follow the lights.'];
const YELL = { bump: ['Hey! Walking here!', 'Oi! Watch it!', 'Arre, careful!', 'Excuse me!'], hit: ['Aaah!', 'Oof! My leg!', 'Hey hey hey!'], run: ['Look out!', 'Move, move!', 'Aaah!', 'Not again!'] };
const pick = (l) => l[Math.floor(Math.random() * l.length)];

export function createVoices(C) {
  const sfx = (...a) => C.sfx(...a);
  let wait = 2;
  let last = null; // whose bubble was read out last, and what it said
  const busy = []; // [until, person]
  const V = (p) => (p.voice ||= voiceOf(p.phase / 10, p.fem));
  const count = (t) => {
    for (let i = busy.length; i--; ) if (busy[i][0] < t) busy.splice(i, 1);
    return busy.length;
  };
  const api = {
    voiceOf: V,
    said: 0,
    // someone says something, from where they stand
    say(p, text, { mood = 'say', range = 24, most = 16, level = 1 } = {}) {
      const t = C.time;
      if (count(t) > 3) return false;
      const n = syllables(text, most).length;
      busy.push([t + n * 0.13 + 0.3, p]);
      p.talking = t + n * 0.13 + 0.2;
      sfx('voice', { text, v: V(p), mood, most, level, pos: p.root.position, range, gap: 0 });
      api.said++;
      return true;
    },
    // the bubble over someone's head, read out once each time it changes
    line(p, text) {
      if (!p || !text) return void (last = null);
      if (last && last[0] === p && last[1] === text) return;
      last = [p, text];
      api.say(p, text);
    },
    // knocked, hit or running for it: a shout, and what it was
    shout(p, how) {
      const t = C.time;
      if (p.shout && t < p.shout.until + 1.5) return;
      const text = pick(YELL[how]);
      p.shout = { text, until: t + 1.7 };
      api.say(p, text, { mood: 'shout', range: 40, most: 8, level: 1.1 });
    },
    // the talk you catch in passing
    update(dt, P, quiet) {
      if (quiet || !K.live()) return;
      if ((wait -= dt) > 0) return;
      const near = [];
      for (const [p, lines, act] of C.people.around(P, 17)) {
        if (busy.some((b) => b[1] === p)) continue;
        const q = p.root.position;
        const d = Math.hypot(q.x - P.x, q.y - P.y, q.z - P.z);
        // (people sitting or standing together talk; people alone mostly don't)
        const w = /chat|talk|discuss|toast|present|eat|sit$/.test(act) ? 3 : act === 'phone' ? 2 : /dance|dj|stretch|kite/.test(act) ? 0.5 : 0.8;
        near.push([p, lines, w * (1 - d / 19)]);
      }
      if (!near.length) return void (wait = 0.8);
      let r = Math.random() * near.reduce((a, q) => a + q[2], 0);
      const who = near.find((q) => (r -= q[2]) <= 0) || near[0];
      if (count(C.time) < 2) api.say(who[0], pick(who[1]?.length && Math.random() < 0.5 ? who[1] : PASSING), { mood: 'aside', range: 19, most: 5 + Math.floor(Math.random() * 7) });
      wait = (1.2 + Math.random() * 2.6) * (near.length > 4 ? 0.75 : near.length > 1 ? 1.1 : 2.2);
    },
  };
  return api;
}

// ---------- the roof parties' music: a kick, a clap, a rolling bass, only as loud as you are near ----------
const BASS = [38, 38, 41, 38, 36, 36, 43, 41];
const BPS = 1.9; // (the dancers' beat)
export function createPartyMusic(C) {
  let on = null; // { g, pan, next }
  const stop = () => {
    if (!on) return;
    const q = on;
    on = null;
    q.g.gain.setTargetAtTime(0.0001, K.now(), 0.15);
    setTimeout(() => q.pan.disconnect(), 900);
  };
  return {
    get playing() { return !!on; },
    update(P, quiet) {
      if (!K.live()) return;
      let best = null;
      let bd = 40;
      for (const q of quiet ? [] : C.parties || []) {
        const d = Math.hypot(q.x - P.x, (q.y - P.y) * 1.3, q.z - P.z);
        if (d < bd) (bd = d), (best = q);
      }
      if (!best) return stop();
      const t = K.now();
      if (!on) {
        const g = K.ctx.createGain();
        g.gain.value = 0.0001;
        const pan = K.ctx.createStereoPanner();
        const lp = K.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        g.connect(lp).connect(pan).connect(K.bus('sfx'));
        on = { g, pan, lp, beat: Math.ceil(C.time * BPS * 2) };
      }
      const near = K.near(best, 40);
      on.g.gain.setTargetAtTime(Math.max(0.0001, near.level * 0.5), t, 0.1);
      on.lp.frequency.setTargetAtTime(500 + 5200 * near.level, t, 0.1); // (from far off, only the thump)
      on.pan.pan.setTargetAtTime(near.side * 0.8, t, 0.1);
      const now = C.time * BPS * 2;
      if (on.beat < now) on.beat = Math.ceil(now);
      while (on.beat < now + 0.2 * BPS * 2) {
        const at = t + Math.max(0, (on.beat - now) / (BPS * 2));
        const b = on.beat++;
        const o = on.g;
        if (b % 2 === 0) K.tone({ f: 118, f2: 46, t: at, a: 0.002, d: 0.2, v: 0.5, dest: o });
        else K.burst({ kind: 'white', t: at, a: 0.001, d: 0.05, v: 0.12, f: 8200, q: 1.2, dest: o });
        if (b % 4 === 2) K.burst({ kind: 'pink', t: at, a: 0.001, d: 0.12, v: 0.26, f: 1700, q: 0.9, dest: o });
        const n = BASS[(b >> 1) % 8];
        if (b % 8 !== 0) K.tone({ type: 'sawtooth', f: K.midi(n + (b % 4 === 3 ? 12 : 0)), t: at, a: 0.006, d: 0.17, v: 0.2, dest: o, filter: { f: 700, f2: 240, q: 4 } });
        if (b % 32 < 12 && b % 3 === 0) K.tone({ type: 'triangle', f: K.midi([74, 77, 81, 79][(b / 3) % 4 | 0]), t: at, a: 0.004, d: 0.13, v: 0.09, dest: o });
      }
    },
  };
}
