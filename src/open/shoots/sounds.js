// What the missions sound like. Two kinds of thing: sounds that happen once (a bat, a cow, a gavel, a bucket of paint),
// played with m.sfx like any other; and beds, which keep going while something does (a press rolling, a crowd, a flame),
// asked for with m.bed(name, how loud, { rate }) and gone when the mission is. All of it is made here, none of it recorded.

import { kit as K } from '../../audio.js';

const { tone, burst, midi, now } = K;
const rnd = (a, b) => a + Math.random() * (b - a);
const list = (v) => (Array.isArray(v) ? v : [v, v]);

// a throat: a buzz whose pitch bends through `f`, heard through a mouth that opens and shuts (`form`: [pitches, how much])
function throat(o, { t = now(), f, d, v = 0.2, type = 'sawtooth', form, q = 5, trem, a = 0.04, breath = 0 }) {
  const c = K.ctx;
  const src = c.createOscillator();
  src.type = type;
  src.frequency.setValueCurveAtTime(new Float32Array(list(f)), t, d);
  const amp = c.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(v, t + a);
  amp.gain.setValueAtTime(v, t + d * 0.6);
  amp.gain.linearRampToValueAtTime(0.0001, t + d);
  amp.connect(o);
  let into = amp;
  if (trem) {
    into = c.createGain();
    into.gain.value = 1 - trem[1] / 2;
    const l = c.createOscillator();
    const lg = c.createGain();
    l.frequency.value = trem[0];
    lg.gain.value = trem[1] / 2;
    l.connect(lg).connect(into.gain);
    l.start(t);
    l.stop(t + d);
    into.connect(amp);
  }
  for (const [p, g] of form) {
    const b = c.createBiquadFilter();
    b.type = 'bandpass';
    b.Q.value = q;
    b.frequency.setValueCurveAtTime(new Float32Array(list(p)), t, d);
    const w = c.createGain();
    w.gain.value = g * 2;
    src.connect(b).connect(w).connect(into);
  }
  src.start(t);
  src.stop(t + d);
  if (breath) burst({ kind: 'pink', t, a, d: d * 0.8, v: breath, f: list(form.at(-1)[0])[0], q: 1.5, dest: o });
}
const knock = (o, t, v = 1, f = 210) => {
  tone({ type: 'triangle', f, f2: f * 0.55, t, d: 0.09, v: 0.34 * v, dest: o });
  burst({ kind: 'pink', t, a: 0.001, d: 0.035, v: 0.3 * v, f: f * 5, q: 1.4, dest: o });
};
const dha = (o, t, v = 1) => {
  tone({ f: 105, f2: 52, t, d: 0.26, v: 0.42 * v, dest: o });
  burst({ kind: 'brown', t, d: 0.07, v: 0.25 * v, f: 500, type: 'lowpass', dest: o });
};
const na = (o, t, v = 1) => {
  tone({ type: 'triangle', f: 390, f2: 330, t, d: 0.09, v: 0.17 * v, dest: o });
  burst({ kind: 'white', t, a: 0.001, d: 0.035, v: 0.2 * v, f: 2700, q: 1.5, dest: o });
};
const glint = (o, f, t, d, v) => [1, 2.76, 5.4].forEach((k, i) => tone({ f: f * k, t, a: 0.002, d: d / (1 + i * 0.8), v: v / (1 + i * 1.6), dest: o }));

Object.assign(K.SFX, {
  // ----- how you're doing -----
  right: (o) => {
    const t = now();
    [79, 84, 88].forEach((n, i) => tone({ type: 'triangle', f: midi(n), t: t + i * 0.075, d: 0.24 + i * 0.08, v: 0.1, dest: o }));
    glint(o, midi(96), t + 0.17, 0.5, 0.022);
  },
  wrong: (o) => {
    const t = now();
    [62, 57].forEach((n, i) => tone({ type: 'sawtooth', f: midi(n), f2: midi(n - 1), t: t + i * 0.15, a: 0.012, d: 0.2 + i * 0.1, v: 0.1, dest: o, filter: { f: 900, f2: 380 } }));
  },
  // the last few seconds
  low: (o, { n = 5 } = {}) => tone({ type: 'triangle', f: n <= 3 ? 1175 : 880, d: 0.07, v: n <= 3 ? 0.12 : 0.08, dest: o }),
  star: (o, { n = 0 } = {}) => {
    const t = now();
    burst({ kind: 'pink', t, d: 0.08, v: 0.14, f: 700, dest: o });
    [0, 7].forEach((s, i) => tone({ type: 'triangle', f: midi([76, 80, 83][n] + s), t: t + i * 0.05, d: 0.45, v: 0.12, dest: o }));
    glint(o, midi([88, 92, 95][n]), t + 0.05, 0.9, 0.035);
  },
  // ----- creatures -----
  moo: (o, { pitch = 1 } = {}) => throat(o, { f: [88, 112, 126, 120, 92].map((q) => q * pitch), d: 1.5, v: 0.42, a: 0.14, q: 4, form: [[[230, 420, 560, 480, 260], 1], [[700, 860, 1050, 900, 700], 0.35], [[2100, 2300], 0.06]], breath: 0.02 }),
  bleat: (o) => {
    const t = now();
    throat(o, { t, f: [300, 372, 360, 318], d: 0.8, v: 0.3, trem: [9, 0.85], form: [[[620, 820, 780, 640], 1], [[1500, 1850, 1800, 1500], 0.6]], breath: 0.03 });
    throat(o, { t: t + 1.0, f: [330, 385, 350], d: 0.45, v: 0.22, trem: [10, 0.85], form: [[[640, 820, 700], 1], [[1550, 1850, 1600], 0.6]] });
  },
  bark: (o, { pitch = 1 } = {}) => {
    const t = now();
    for (const dt of Math.random() < 0.5 ? [0, 0.2] : [0]) throat(o, { t: t + dt, f: [250, 430, 210].map((q) => q * pitch * rnd(0.94, 1.06)), d: 0.13, v: 0.5, a: 0.008, q: 3, form: [[[600, 1000, 520], 1], [[1700, 2100, 1500], 0.5]], breath: 0.16 });
  },
  // the biggest cat you ever met
  meow: (o) => throat(o, { f: [250, 330, 390, 340, 230], d: 1.05, v: 0.36, a: 0.09, q: 4.5, form: [[[380, 900, 1100, 760, 420], 1], [[1500, 1900, 2200, 1700, 1200], 0.45]], breath: 0.03 }),
  // a gallery full of small, cross birds
  squawk: (o, { n = 7 } = {}) => {
    const t = now();
    for (let i = 0; i < n; i++) {
      const p = rnd(0.8, 1.35);
      throat(o, { t: t + rnd(0, 0.55), f: [760 * p, 1240 * p, 640 * p], d: rnd(0.08, 0.17), v: 0.13, a: 0.008, q: 3, form: [[[1500 * p, 2400 * p, 1300 * p], 1], [3600, 0.4]] });
    }
  },
  // ----- people -----
  // a ground's worth of them, all at once (k: how many turned up)
  crowd: (o, { k = 1 } = {}) => {
    const t = now();
    burst({ kind: 'pink', t, a: 0.28, d: 2.5, v: 0.34 * k, f: 640, f2: 820, q: 0.7, dest: o });
    burst({ kind: 'pink', t, a: 0.4, d: 2.0, v: 0.16 * k, f: 1500, q: 0.8, dest: o });
    for (let i = 0; i < 13; i++) {
      const p = rnd(170, 430);
      throat(o, { t: t + rnd(0, 0.7), f: [p, p * 1.25, p * 1.2, p * 0.9], d: rnd(0.6, 1.5), v: 0.045 * k, a: 0.12, q: 4, form: [[[600, 800, 700], 1], [[1100, 1300, 1100], 0.7]] });
    }
    for (let i = 0; i < 26; i++) burst({ kind: 'white', t: t + 0.3 + Math.random() * 2.1, a: 0.001, d: 0.03, v: 0.09 * k, f: rnd(1300, 2700), q: 1.4, dest: o });
    for (const dt of [0.55, 1.3]) tone({ f: 1900, f2: 2700, t: t + dt + rnd(0, 0.2), a: 0.03, d: 0.26, v: 0.022 * k, dest: o });
  },
  // the same people, let down
  aww: (o) => {
    const t = now();
    for (let i = 0; i < 9; i++) {
      const p = rnd(190, 360);
      throat(o, { t: t + rnd(0, 0.15), f: [p * 1.1, p, p * 0.74], d: rnd(0.75, 1.0), v: 0.075, a: 0.09, q: 4, form: [[[760, 640, 480], 1], [[1150, 1000, 850], 0.6]] });
    }
    burst({ kind: 'pink', t, a: 0.12, d: 0.9, v: 0.09, f: 700, f2: 420, q: 0.8, dest: o });
  },
  // ----- the job -----
  slate: (o) => {
    const t = now();
    burst({ kind: 'white', t, a: 0.001, d: 0.028, v: 0.7, f: 2300, q: 0.9, dest: o });
    tone({ type: 'triangle', f: 940, f2: 700, t, d: 0.05, v: 0.3, dest: o });
    burst({ kind: 'pink', t: t + 0.03, d: 0.22, v: 0.07, f: 1500, q: 0.7, dest: o });
  },
  ring: (o) => {
    const t = now();
    for (const s of [0, 0.75]) for (let i = 0; i < 10; i++) tone({ type: 'triangle', f: i % 2 ? 1396 : 1108, t: t + s + i * 0.045, a: 0.003, d: 0.045, v: 0.11, dest: o });
  },
  ping: (o) => (tone({ f: 1318, d: 0.12, v: 0.1, dest: o }), tone({ f: 1975, t: now() + 0.09, d: 0.3, v: 0.08, dest: o })),
  honk: (o) => [392, 494].forEach((f) => tone({ type: 'sawtooth', f, a: 0.012, d: 0.3, v: 0.13, dest: o, filter: { f: 1700, q: 1 } })),
  temple: (o, { n = 0 } = {}) => {
    const f = midi([74, 76, 78, 81, 83, 86][n % 6]);
    [[1, 1.8, 0.13], [2.0, 1.3, 0.07], [2.99, 0.9, 0.05], [4.2, 0.6, 0.035], [5.4, 0.35, 0.025]].forEach(([k, d, v]) => tone({ f: f * k, a: 0.002, d, v, dest: o }));
  },
  gavel: (o, { n = 2 } = {}) => {
    const t = now();
    for (let i = 0; i < n; i++) knock(o, t + i * 0.2, 1 - i * 0.12, 190);
    burst({ kind: 'brown', t: t + 0.02, d: 0.5, v: 0.14, f: 500, type: 'lowpass', dest: o });
  },
  dhol: (o) => {
    const t = now();
    [[0, 1], [0.13, 0], [0.26, 0], [0.39, 1], [0.52, 0], [0.585, 0], [0.65, 0], [0.78, 1]].forEach(([dt, low], i) => (low ? dha(o, t + dt, 1) : na(o, t + dt, 0.7 + i * 0.05)));
  },
  // one beat, to play along to
  beat: (o, { low = false } = {}) => (low ? dha(o, now(), 0.95) : na(o, now(), 1.1)),
  // a ball off the middle, or the edge
  bat: (o, { k = 1 } = {}) => {
    const t = now();
    burst({ kind: 'white', t, a: 0.001, d: 0.022, v: 0.4 + 0.5 * k, f: 1500 + k * 500, q: 1.6, dest: o });
    tone({ type: 'triangle', f: 560, f2: 330, t, d: 0.07, v: 0.2 + 0.28 * k, dest: o });
    if (k > 0.5) tone({ f: 130, f2: 60, t, d: 0.14, v: 0.3 * k, dest: o }), burst({ kind: 'pink', t: t + 0.03, d: 0.3, v: 0.06, f: 1300, q: 0.6, dest: o });
  },
  // a coin going up, turning over all the way
  coin: (o) => {
    const t = now();
    glint(o, 2350, t, 0.9, 0.09);
    for (let i = 0; i < 9; i++) tone({ f: 3100, t: t + 0.09 + i * 0.075, a: 0.004, d: 0.045, v: 0.035 * (1 - i / 12), dest: o });
  },
  // a rolled-up paper on a doorstep
  paper: (o, { k = 1 } = {}) => {
    const t = now();
    burst({ kind: 'pink', t, a: 0.001, d: 0.06, v: 0.5 * k, f: 1100, q: 0.9, dest: o });
    tone({ f: 170, f2: 80, t, d: 0.09, v: 0.26 * k, dest: o });
    [0.07, 0.12, 0.18].forEach((dt) => burst({ kind: 'white', t: t + dt, a: 0.004, d: 0.035, v: 0.07 * k, f: 3600, q: 0.8, dest: o }));
  },
  glass: (o) => {
    const t = now();
    burst({ kind: 'white', t, a: 0.001, d: 0.09, v: 0.4, f: 4200, q: 0.7, dest: o });
    for (let i = 0; i < 15; i++) tone({ type: 'triangle', f: rnd(2300, 6000), t: t + 0.01 + Math.random() ** 2 * 0.65, a: 0.001, d: rnd(0.04, 0.14), v: 0.045, dest: o });
  },
  // a plate going down on the page
  clunk: (o) => {
    const t = now();
    tone({ f: 96, f2: 44, t, d: 0.2, v: 0.48, dest: o });
    [230, 347, 611].forEach((f) => tone({ type: 'square', f, t, d: 0.12, v: 0.035, dest: o, filter: { type: 'bandpass', f: 900, q: 1.5 } }));
    burst({ kind: 'pink', t, a: 0.001, d: 0.05, v: 0.34, f: 1400, q: 1, dest: o });
    burst({ kind: 'white', t: t + 0.09, a: 0.02, d: 0.24, v: 0.07, f: 5200, type: 'highpass', dest: o });
  },
  splat: (o) => {
    const t = now();
    burst({ kind: 'brown', t, a: 0.002, d: 0.17, v: 0.7, f: 480, type: 'lowpass', dest: o });
    burst({ kind: 'white', t, a: 0.002, d: 0.16, v: 0.3, f: 1900, f2: 500, q: 0.7, dest: o });
    for (let i = 0; i < 6; i++) tone({ f: rnd(500, 900), f2: rnd(200, 320), t: t + 0.14 + Math.random() * 0.55, d: 0.05, v: 0.055, dest: o });
  },
  // something wet, thumbed
  squelch: (o) => burst({ kind: 'pink', a: 0.03, d: 0.13, v: 0.13, f: rnd(380, 560), f2: rnd(800, 1200), q: 5, dest: o }),
  creak: (o) => {
    const t = now();
    for (let i = 0; i < 9; i++) burst({ kind: 'pink', t: t + i * 0.042 + rnd(0, 0.012), a: 0.001, d: 0.02, v: 0.22, f: 620 + i * 46, q: 9, dest: o });
  },
  ignite: (o) => {
    const t = now();
    burst({ kind: 'pink', t, a: 0.03, d: 0.42, v: 0.3, f: 380, f2: 1500, q: 0.7, dest: o });
    for (let i = 0; i < 7; i++) burst({ kind: 'white', t: t + 0.08 + Math.random() * 0.5, a: 0.001, d: 0.012, v: 0.16, f: rnd(2500, 5000), q: 2, dest: o });
  },
  snuff: (o) => {
    burst({ kind: 'white', a: 0.01, d: 0.65, v: 0.13, f: 5200, f2: 2200, q: 0.6, dest: o });
    tone({ f: 420, f2: 130, d: 0.35, v: 0.13, dest: o });
  },
  gust: (o) => {
    const t = now();
    burst({ kind: 'pink', t, a: 0.55, d: 1.3, v: 0.36, f: 320, f2: 620, q: 1.6, dest: o });
    burst({ kind: 'pink', t: t + 0.2, a: 0.4, d: 0.9, v: 0.12, f: 900, f2: 1500, q: 4, dest: o });
  },
  // a machine having the wrong idea
  glitch: (o) => {
    const t = now();
    for (let i = 0; i < 13; i++) tone({ type: 'square', f: [110, 220, 880, 1320, 1760, 2640][Math.floor(Math.random() * 6)] * rnd(0.97, 1.03), t: t + i * 0.042, a: 0.002, d: rnd(0.012, 0.04), v: 0.055, dest: o, filter: { f: 3800 } });
    throat(o, { t: t + 0.1, f: [70, 52], d: 0.6, v: 0.12, type: 'square', form: [[[300, 900, 200, 700], 1]] });
  },
  // a picture putting itself together out of cubes
  build: (o, { k = 1 } = {}) => {
    const t = now();
    burst({ kind: 'pink', t, a: 0.18, d: 0.5, v: 0.12 * k, f: 300, f2: 2400, q: 1, dest: o });
    for (let i = 0; i < 12; i++) tone({ type: 'triangle', f: midi(72 + [0, 2, 4, 7, 9][i % 5] + 12 * Math.floor(i / 5)), t: t + i * 0.034, a: 0.002, d: 0.06, v: 0.05 * k, dest: o });
  },
  lights: (o) => {
    const t = now();
    knock(o, t, 1.1, 150);
    knock(o, t + 0.07, 0.6, 260);
    tone({ type: 'sawtooth', f: 100, t: t + 0.08, a: 0.04, d: 0.7, v: 0.07, dest: o, filter: { type: 'bandpass', f: 700, q: 1 } });
  },
  // a hoarding catching, a note higher than the one before it
  neon: (o, { n = 0 } = {}) => {
    const t = now();
    [0, 0.05, 0.12].forEach((dt) => burst({ kind: 'white', t: t + dt, a: 0.001, d: 0.025, v: 0.16, f: 3000, q: 1.5, dest: o }));
    const f = midi(67 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][n % 10]);
    tone({ type: 'sawtooth', f, t: t + 0.05, a: 0.02, d: 0.5, v: 0.085, dest: o, filter: { f: 3200, f2: 900 } });
    tone({ type: 'triangle', f: f * 2, t: t + 0.05, d: 0.4, v: 0.08, dest: o });
  },
  steam: (o) => {
    const t = now();
    burst({ kind: 'white', t, a: 0.3, d: 1.5, v: 0.1, f: 4200, q: 0.6, dest: o });
    tone({ f: 1250, f2: 2150, t, a: 0.6, d: 0.9, v: 0.06, dest: o });
    tone({ f: 1258, f2: 2170, t, a: 0.6, d: 0.9, v: 0.05, dest: o });
  },
  // a generator that needs talking to, and then doesn't
  cough: (o) => {
    const t = now();
    [0, 0.24, 0.43, 0.57, 0.67, 0.75, 0.82, 0.88, 0.94].forEach((dt, i) => {
      burst({ kind: 'brown', t: t + dt, a: 0.004, d: 0.09, v: 0.45, f: 260 + i * 18, type: 'lowpass', dest: o });
      tone({ type: 'sawtooth', f: 62 + i * 4, t: t + dt, d: 0.08, v: 0.11, dest: o, filter: { f: 500 } });
    });
  },
  // a microphone finding its own speaker
  feedback: (o) => {
    knock(o, now(), 0.6, 170);
    tone({ f: 1480, f2: 1530, t: now() + 0.12, a: 0.28, d: 0.35, v: 0.05, dest: o });
  },
  plunge: (o) => {
    const t = now();
    tone({ f: 260, f2: 70, t, d: 0.3, v: 0.4, dest: o });
    burst({ kind: 'white', t, a: 0.006, d: 0.45, v: 0.26, f: 1500, f2: 450, q: 0.6, dest: o });
    for (let i = 0; i < 9; i++) tone({ f: rnd(260, 480), f2: rnd(600, 950), t: t + 0.3 + Math.random() * 0.9, a: 0.008, d: 0.06, v: 0.07, dest: o });
  },
  // fruit, picked up and put back
  fruit: (o) => {
    const t = now();
    for (let i = 0; i < 8; i++) tone({ f: rnd(150, 230), f2: 90, t: t + i * 0.15 + rnd(0, 0.05), d: 0.09, v: 0.26, dest: o });
  },
});

// (evened out against each other, by measuring them)
const LOUD = { crowd: 1.7, aww: 0.6, bark: 0.6, squawk: 0.7, ring: 1.8, squelch: 7, creak: 9, ignite: 2.2, build: 2, gust: 1.8, beat: 1.5, neon: 1.2 };
for (const [id, k] of Object.entries(LOUD)) {
  const plain = K.SFX[id];
  K.SFX[id] = (o, q) => {
    const g = K.ctx.createGain();
    g.gain.value = k;
    g.connect(o);
    plain(g, q);
  };
}

// ---------- beds ----------
// make(d): the parts, playing into d. set(rate, t) turns them; every(rate) and hit(d, t, rate) are for anything with a rhythm.
const at = (p, v, t, k = 0.12) => p.setTargetAtTime(v, t, k);
function hiss(d, kind, type, f, q, v) {
  const s = K.loopNoise(kind);
  const b = K.ctx.createBiquadFilter();
  [b.type, b.frequency.value, b.Q.value] = [type, f, q];
  const g = K.ctx.createGain();
  g.gain.value = v;
  s.connect(b).connect(g).connect(d);
  return { s: [s], b, g };
}
function drone(d, fs, type, cut, v) {
  const b = K.ctx.createBiquadFilter();
  b.frequency.value = cut;
  const g = K.ctx.createGain();
  g.gain.value = v;
  b.connect(g).connect(d);
  const s = fs.map((f) => {
    const o = K.ctx.createOscillator();
    [o.type, o.frequency.value] = [type, f];
    o.connect(b);
    o.start();
    return o;
  });
  return { s, b, g, tune: (k, t) => s.forEach((o, i) => at(o.frequency, fs[i] * k, t)) };
}
// Gungun's tune, more or less: it only knows the one
const HUM = [[69, 2], [71, 1], [73, 1], [76, 3], [73, 1], [71, 2], [69, 1], [66, 1], [69, 4]];
const BEDS = {
  // the press in the basement: rollers, and the page going by
  press: {
    make(d) {
      const a = drone(d, [49, 98.6], 'sawtooth', 260, 0.13);
      const b = hiss(d, 'pink', 'bandpass', 1700, 0.8, 0.05);
      return { s: [...a.s, ...b.s], set: (r, t) => (a.tune(0.7 + r * 0.12, t), at(b.g.gain, 0.03 + r * 0.012, t)) };
    },
    every: (r) => 0.62 / (0.6 + r * 0.42),
    hit(d, t, r, n) {
      tone({ f: 82, f2: 46, t, d: 0.1, v: 0.24, dest: d });
      burst({ kind: 'pink', t, a: 0.002, d: 0.045, v: n % 2 ? 0.12 : 0.2, f: n % 2 ? 1500 : 850, q: 1.4, dest: d });
      if (n % 4 === 3) burst({ kind: 'white', t: t + 0.05, a: 0.01, d: 0.07, v: 0.06, f: 3800, q: 0.8, dest: d });
    },
  },
  // a potter's wheel; rate is how hard you're leaning on the clay
  wheel: {
    make(d) {
      const a = hiss(d, 'brown', 'lowpass', 210, 0.7, 0.34);
      const b = hiss(d, 'pink', 'bandpass', 700, 2.2, 0);
      return { s: [...a.s, ...b.s], set: (r, t) => (at(b.g.gain, 0.2 * r, t, 0.06), at(b.b.frequency, 520 + r * 420, t)) };
    },
    every: () => 0.698,
    hit: (d, t) => burst({ kind: 'brown', t, a: 0.03, d: 0.12, v: 0.2, f: 330, q: 2, dest: d }),
  },
  // a wet roller on a wall
  roller: {
    make(d) {
      const a = hiss(d, 'pink', 'bandpass', 1150, 1.1, 0.24);
      const b = hiss(d, 'white', 'bandpass', 3400, 1.2, 0.05);
      return { s: [...a.s, ...b.s], set: (r, t) => (at(a.b.frequency, 800 + r * 620, t, 0.07), at(b.g.gain, r * 0.06, t)) };
    },
  },
  crane: {
    make(d) {
      const a = drone(d, [73, 110.4, 147], 'sawtooth', 620, 0.1);
      const b = drone(d, [590], 'triangle', 1500, 0.035);
      return { s: [...a.s, ...b.s], set: (r, t) => (a.tune(0.72 + r * 0.42, t), b.tune(0.6 + r * 0.6, t)) };
    },
  },
  // people, waiting; rate is how much they like it
  crowd: {
    bus: 'ambience',
    make(d) {
      const a = hiss(d, 'pink', 'bandpass', 480, 0.9, 0.3);
      const b = hiss(d, 'pink', 'bandpass', 1050, 1.6, 0.13);
      return { s: [...a.s, ...b.s], set: (r, t) => (at(a.b.frequency, 420 + r * 330, t, 0.4), at(a.g.gain, 0.22 + r * 0.24, t, 0.4), at(b.g.gain, (0.08 + r * 0.17) * (0.8 + 0.2 * Math.sin(t * 2.3)), t, 0.3)) };
    },
    every: (r) => 0.5 - Math.min(1, r) * 0.36,
    hit(d, t, r) {
      const p = rnd(150, 330);
      if (Math.random() < 0.6) throat(d, { t, f: [p, p * rnd(0.85, 1.3)], d: rnd(0.12, 0.35 + r * 0.3), v: 0.05 + r * 0.03, form: [[[500, 760], 1], [[1000, 1250], 0.5]], q: 4 });
      if (Math.random() < r) burst({ kind: 'white', t, a: 0.001, d: 0.03, v: 0.07, f: rnd(1400, 2600), q: 1.4, dest: d });
    },
  },
  flame: {
    make: (d) => hiss(d, 'brown', 'bandpass', 260, 0.8, 0.4),
    every: () => 0.13,
    hit(d, t) {
      if (Math.random() < 0.5) burst({ kind: 'white', t: t + rnd(0, 0.1), a: 0.001, d: 0.012, v: rnd(0.05, 0.2), f: rnd(1800, 5200), q: 2.5, dest: d });
    },
  },
  wind: {
    bus: 'ambience',
    make(d) {
      const a = hiss(d, 'pink', 'bandpass', 380, 1.7, 0.42);
      const b = hiss(d, 'pink', 'bandpass', 1100, 5, 0.12);
      return { s: [...a.s, ...b.s], set: (r, t) => (at(a.b.frequency, 300 + r * 340 + Math.sin(t * 1.9) * 60, t, 0.3), at(b.b.frequency, 820 + r * 620 + Math.sin(t * 2.7) * 160, t, 0.3)) };
    },
  },
  projector: {
    make: (d) => hiss(d, 'pink', 'bandpass', 900, 0.7, 0.07),
    every: () => 1 / 12,
    hit: (d, t, r, n) => burst({ kind: 'white', t, a: 0.001, d: 0.014, v: n % 2 ? 0.24 : 0.4, f: n % 2 ? 2600 : 1700, q: 2, dest: d }),
  },
  // a room with too much equipment in it
  machines: {
    bus: 'ambience',
    make(d) {
      const a = drone(d, [100, 200.6, 301], 'triangle', 900, 0.05);
      const b = hiss(d, 'pink', 'bandpass', 520, 0.6, 0.13);
      return { s: [...a.s, ...b.s] };
    },
    every: () => 0.8,
    hit: (d, t) => Math.random() < 0.3 && tone({ f: rnd(1500, 2300), t, d: 0.03, v: 0.025, dest: d }),
  },
  generator: {
    make: (d) => drone(d, [51, 102.4], 'sawtooth', 340, 0.09),
    every: () => 0.085,
    hit: (d, t) => burst({ kind: 'brown', t, a: 0.004, d: 0.04, v: 0.18, f: 300, type: 'lowpass', dest: d }),
  },
  soup: {
    make: (d) => hiss(d, 'brown', 'lowpass', 320, 0.8, 0.22),
    every: () => 0.14,
    hit: (d, t) => Math.random() < 0.75 && tone({ f: rnd(170, 340), f2: rnd(420, 720), t: t + rnd(0, 0.1), a: 0.008, d: rnd(0.04, 0.09), v: 0.09, dest: d }),
  },
  // somebody else's engine; rate is its speed over thirty
  motor: {
    make(d) {
      const a = drone(d, [58, 87.4, 116], 'sawtooth', 700, 0.15);
      const b = hiss(d, 'pink', 'bandpass', 640, 0.8, 0.05);
      return { s: [...a.s, ...b.s], set: (r, t) => (a.tune(0.7 + r * 1.9, t), at(a.b.frequency, 420 + r * 1300, t), at(b.g.gain, 0.02 + r * 0.1, t)) };
    },
  },
  scooter: {
    make(d) {
      const a = drone(d, [118, 236.8], 'square', 1300, 0.075);
      return { s: a.s, set: (r, t) => a.tune(0.6 + r * 1.35 + Math.sin(t * 31) * 0.02, t) };
    },
  },
  // a kettle, and by the end of it a city, humming
  hum: {
    make: () => ({ s: [] }),
    every: (r, n) => HUM[n % HUM.length][1] * 0.26,
    hit(d, t, r, n) {
      const [p, len] = HUM[n % HUM.length];
      for (const [k, v] of r > 0.5 ? [[0, 0.12], [-12, 0.09], [7, 0.04]] : [[0, 0.17]]) throat(d, { t, f: [midi(p + k) * 0.985, midi(p + k), midi(p + k)], d: len * 0.26 + 0.05, v, a: 0.05, type: 'triangle', q: 1, form: [[midi(p + k), 0.9]] });
    },
  },
};

const LEAD = 0.18; // how far ahead a rhythm is written: enough to ride out a slow frame
export function createBeds() {
  const on = new Map();
  const start = (id, dest) => {
    const def = BEDS[id];
    const g = K.ctx.createGain();
    g.gain.value = 0.0001;
    const pan = K.ctx.createStereoPanner();
    g.connect(pan).connect(dest || K.bus(def.bus || 'sfx'));
    return { def, g, pan, parts: def.make(g), n: 0, next: K.now() + 0.05, was: -1, side: 0 };
  };
  const turn = (b, rate, until) => {
    const t = K.now();
    b.parts.set?.(rate, t);
    if (!b.def.hit) return;
    if (b.next < t) b.next = t + 0.02;
    while (b.next < until) {
      b.def.hit(b.g, b.next, rate, b.n);
      b.next += b.def.every(rate, b.n++);
    }
  };
  const end = (b) => {
    const t = K.now();
    b.g.gain.cancelScheduledValues(t);
    b.g.gain.setTargetAtTime(0.0001, t, 0.12);
    b.parts.s.forEach((s) => s.stop(t + 1));
    setTimeout(() => b.pan.disconnect(), 1300);
  };
  const api = {
    // asked for once and it stays, or every frame if it moves; 0 lets it go
    set(id, level = 1, { rate = 0.5, pos, range = 60 } = {}) {
      const q = on.get(id);
      if (level < 0.004 && !q) return;
      on.set(id, Object.assign(q || { b: null }, { level, rate, pos, range }));
    },
    // quiet: paused, or nobody's looking
    update(quiet) {
      if (!on.size || !K.live()) return;
      for (const [id, q] of on) {
        if (!q.b) q.b = start(id);
        let v = quiet ? 0 : q.level;
        if (q.pos && v) {
          const sp = K.near(q.pos, q.range);
          v *= sp.level;
          if (Math.abs(sp.side - q.b.side) > 0.02) q.b.pan.pan.setTargetAtTime((q.b.side = sp.side), K.now(), 0.08);
        }
        if (Math.abs(v - q.b.was) > 0.01) q.b.g.gain.setTargetAtTime(Math.max(0.0001, (q.b.was = v)), K.now(), 0.14);
        if (v > 0.004) turn(q.b, q.rate, K.now() + LEAD), (q.off = 0);
        else if (!quiet && !q.level && (q.off = (q.off || 0) + 1) > 60) end(q.b), on.delete(id);
      }
    },
    clear() {
      for (const q of on.values()) if (q.b) end(q.b);
      on.clear();
    },
    get names() { return [...on].filter(([, q]) => q.level > 0.004).map(([id]) => id); },
    all: Object.keys(BEDS),
    // written out rather than played (for checking them)
    once: (id, o, secs) => K.render((dest) => K.SFX[id](dest, o), secs),
    fx: K.SFX,
    sounds: Object.keys(K.SFX),
    sample: (id, rate, secs) => K.render((dest) => {
      const b = start(id, dest);
      b.g.gain.value = 1;
      turn(b, rate, secs);
    }, secs),
  };
  document.addEventListener('visibilitychange', () => document.hidden && api.update(true));
  return api;
}
