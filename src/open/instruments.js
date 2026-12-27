// The city's band, made from scratch: every instrument is worked out as samples once, in a worker while the
// city loads, and then only played back. Nothing is recorded or downloaded.
export const RATE = 32000;
const TAU = Math.PI * 2;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const make = (sec) => new Float32Array(Math.round(sec * RATE));

// ---------- tools ----------
// a state-variable filter over a buffer; f can be a number or a function of seconds
function filt(x, type, f, q = 0.7) {
  let lo = 0;
  let bd = 0;
  const fn = typeof f === 'function' ? f : null;
  let g = Math.tan((Math.PI * Math.min(f, RATE * 0.45)) / RATE);
  const k = 1 / q;
  for (let i = 0; i < x.length; i++) {
    if (fn && i % 16 === 0) g = Math.tan((Math.PI * Math.min(Math.max(20, fn(i / RATE)), RATE * 0.45)) / RATE);
    const hp = (x[i] - (k + g) * bd - lo) / (1 + g * (g + k));
    const v1 = g * hp;
    const b = v1 + bd;
    bd = b + v1;
    const v2 = g * b;
    const l = v2 + lo;
    lo = l + v2;
    x[i] = type === 'lp' ? l : type === 'hp' ? hp : b * k;
  }
  return x;
}
const noise = (sec) => make(sec).map(rnd);
function mix(...list) {
  const out = new Float32Array(Math.max(...list.map(([b, , at = 0]) => b.length + Math.round(at * RATE))));
  for (const [b, v, at = 0] of list) {
    const o = Math.round(at * RATE);
    for (let i = 0; i < b.length; i++) out[i + o] += b[i] * v;
  }
  return out;
}
const shape = (x, fn) => {
  for (let i = 0; i < x.length; i++) x[i] = fn(x[i], i / RATE);
  return x;
};
const fade = (x, a = 0.002, r = 0.02) => {
  const A = Math.max(1, a * RATE);
  const R = Math.max(1, r * RATE);
  for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, i / A, (x.length - 1 - i) / R);
  return x;
};
const level = (x, peak = 0.9) => {
  let m = 1e-6;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return shape(x, (v) => (v / m) * peak);
};
// a sum of partials [ratio, level, decay per second]; amp(k, t) can shape them over time, bend(t) the pitch
function partials(sec, f, list, amp = null, bend = null) {
  const out = make(sec);
  for (const [ratio, v, dec, ph = 0] of list) {
    if (f * ratio > RATE * 0.44) continue;
    let p = ph;
    let a = 1;
    for (let i = 0; i < out.length; i++) {
      if (i % 32 === 0) {
        const t = i / RATE;
        a = v * Math.exp(-t * dec) * (amp ? amp(ratio, t) : 1);
      }
      if (a < 1e-5) continue;
      out[i] += Math.sin(p) * a;
      p += (TAU * f * ratio * (bend ? bend(i / RATE) : 1)) / RATE;
    }
  }
  return out;
}
// a sawtooth without the harshness of a naive one
function saw(sec, f, det = 0, bend = null, start = Math.abs(rnd())) {
  const out = make(sec);
  let p = start;
  const f0 = (f * 2 ** (det / 1200)) / RATE;
  for (let i = 0; i < out.length; i++) {
    const d = bend && i % 8 === 0 ? (out.d = f0 * bend(i / RATE)) : bend ? out.d : f0;
    p += d;
    if (p >= 1) p -= 1;
    let v = 2 * p - 1;
    if (p < d) v -= (p / d) * 2 - (p / d) ** 2 - 1;
    else if (p > 1 - d) v -= ((p - 1) / d) ** 2 + (2 * (p - 1)) / d + 1;
    out[i] = v;
  }
  return out;
}
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const vib = (rate, depth, after) => (t) => 1 + Math.sin(TAU * rate * t) * depth * Math.min(1, Math.max(0, (t - after) / 0.4));
// resonances of a wooden or skin body
const body = (x, peaks) => mix([x, 0.35], ...peaks.map(([f, q, v]) => [filt(x.slice(), 'bp', f, q), v]));

// ---------- instruments with a pitch: [notes to make, how] ----------
const PITCHED = {
  // the bridge lets a string buzz: a crest of overtones that slides down as it rings
  sitar: [[50, 55, 60, 65, 70, 75, 80, 86], (n) => {
    const f = hz(n);
    const list = Array.from({ length: 34 }, (_, i) => [(i + 1) * (1 + i * i * 0.000025), (i % 7 === 6 ? 0.4 : 1) / (i + 1) ** 0.72, 1.25 + i * 0.13, rnd() * 3]);
    const crest = (t) => 3.5 + 17 * Math.exp(-t * 2.6);
    const s = partials(2.4, f, list, (k, t) => 0.42 + 2.1 * bell(k, crest(t), 3 + crest(t) * 0.22), (t) => 1 - 0.012 * Math.exp(-t * 38));
    const pluck = filt(noise(0.03), 'bp', 3200, 1.2);
    // the strings underneath, ringing along
    const under = partials(2.4, f, [[1.5, 0.05, 0.9], [2.003, 0.07, 0.7], [3.004, 0.05, 0.8], [4.01, 0.04, 0.9]], (k, t) => Math.min(1, t * 6));
    return fade(level(mix([body(s, [[420, 2, 0.5], [2600, 1.6, 0.45]]), 1], [under, 6], [pluck, 1.2]), 0.85), 0.0015, 0.25);
  }],
  // hammered pairs of strings, not quite in tune with each other
  santoor: [[62, 67, 72, 77, 82, 88], (n) => {
    const f = hz(n);
    const p = (d, ph) => partials(1.8, f * 2 ** (d / 1200), Array.from({ length: 12 }, (_, i) => [(i + 1) * (1 + i * i * 0.0003), 1 / (i + 1) ** 1.15, 2 + i * 0.9, ph * i]));
    return fade(level(mix([p(-4, 1), 1], [p(5, 2), 1], [filt(noise(0.012), 'bp', 4200, 1), 0.9])), 0.001, 0.2);
  }],
  // a bamboo flute: mostly the note itself, breath around it, the shake coming in late
  bansuri: [[62, 67, 72, 77, 82, 87], (n) => {
    const f = hz(n);
    const v = vib(5.1, 0.0085, 0.35);
    const bend = (t) => v(t) * (1 - 0.018 * Math.exp(-t * 26));
    const s = partials(3.2, f, [[1, 1, 0.06], [2, 0.3, 0.1], [3, 0.16, 0.2], [4, 0.05, 0.3], [5, 0.025, 0.3]], (k, t) => Math.min(1, t * (k > 1 ? 14 : 22)) * (1 + 0.1 * Math.sin(TAU * 5.1 * t) * Math.min(1, t)), bend);
    const air = filt(noise(3.2), 'bp', Math.min(f * 2, 5200), 1.4);
    shape(air, (x, t) => x * (0.1 + 0.5 * Math.exp(-t * 16)));
    return fade(level(mix([s, 1], [air, 0.5]), 0.8), 0.02, 0.3);
  }],
  // a bowed fiddle that sings through its nose
  sarangi: [[50, 55, 60, 65, 70, 76, 82], (n) => {
    const v = vib(5.6, 0.0075, 0.22);
    const bend = (t) => v(t) * (1 - 0.03 * Math.exp(-t * 13));
    const s = mix([saw(3.2, hz(n), -4, bend), 0.6], [saw(3.2, hz(n), 5, bend), 0.5]);
    filt(s, 'lp', (t) => 1900 + 1700 * Math.min(1, t * 4), 0.7);
    const bow = filt(noise(3.2), 'bp', 2800, 1);
    return fade(level(mix([body(s, [[520, 3, 0.8], [1150, 3.4, 0.9], [2450, 3, 0.5]]), 1], [shape(bow, (x, t) => x * (0.02 + 0.14 * Math.exp(-t * 12))), 1]), 0.8), 0.045, 0.3);
  }],
  // the wedding oboe: bright, reedy, proud
  shehnai: [[60, 65, 70, 75, 80, 86], (n) => {
    const f = hz(n);
    const v = vib(5.9, 0.009, 0.2);
    const list = Array.from({ length: 22 }, (_, i) => {
      const q = f * (i + 1);
      return [i + 1, (0.22 + 1.4 * bell(q, 1250, 520) + 1.1 * bell(q, 2900, 750)) / (i + 1) ** 0.3, 0.05, rnd() * 3];
    });
    const s = partials(2.8, f, list, (k, t) => Math.min(1, t * 26) * (0.8 + 0.35 * Math.exp(-t * 9)), (t) => v(t) * (1 - 0.035 * Math.exp(-t * 20)));
    return fade(level(s, 0.75), 0.01, 0.25);
  }],
  // reeds and bellows
  harmonium: [[48, 53, 58, 63, 68, 73, 78], (n) => {
    const f = hz(n);
    const r = (d) => partials(2.6, f * 2 ** (d / 1200), Array.from({ length: 16 }, (_, i) => [i + 1, (i % 2 ? 0.7 : 1) / (i + 1) ** 0.95, 0, rnd() * 3]), (k, t) => Math.min(1, t * 16) * (1 + 0.05 * Math.sin(TAU * 3.1 * t)));
    return fade(level(body(mix([r(-3), 1], [r(4), 0.8], [partials(2.6, f / 2, [[1, 0.4, 0], [2, 0.2, 0], [3, 0.15, 0]]), 1]), [[700, 2, 0.4], [1800, 2, 0.3]]), 0.75), 0.03, 0.25);
  }],
  // a tine piano for the quiet places
  keys: [[48, 53, 58, 63, 68, 73, 78], (n) => {
    const f = hz(n);
    const o = make(2.6);
    for (let i = 0; i < o.length; i++) {
      const t = i / RATE;
      const m = Math.sin(TAU * f * t) * 1.5 * Math.exp(-t * 3.2) + Math.sin(TAU * f * 14 * t) * 0.14 * Math.exp(-t * 26);
      o[i] = Math.sin(TAU * f * t + m) * Math.exp(-t * 1.5) * (1 + 0.12 * Math.sin(TAU * 4.6 * t));
    }
    return fade(level(o, 0.8), 0.003, 0.3);
  }],
  // thumb piano
  kalimba: [[60, 66, 72, 78, 84], (n) => fade(level(mix([partials(1.3, hz(n), [[1, 1, 3.2], [2, 0.12, 5], [5.42, 0.22, 18], [8.9, 0.08, 30]]), 1], [filt(noise(0.015), 'bp', 1800, 1), 0.4])), 0.001, 0.1)],
  glass: [[72, 78, 84, 90], (n) => fade(level(partials(2.6, hz(n), [[1, 1, 1.4], [2.76, 0.4, 2.6], [5.4, 0.22, 4.5], [0.5, 0.2, 1.2]])), 0.002, 0.4)],
  // ----- the machines -----
  arp: [[50, 56, 62, 68, 74, 80, 86], (n) => {
    const s = mix([saw(0.7, hz(n), -5), 0.6], [saw(0.7, hz(n), 6), 0.6]);
    filt(s, 'lp', (t) => 500 + 5200 * Math.exp(-t * 15), 1.8);
    return fade(level(shape(s, (x, t) => x * Math.exp(-t * 6))), 0.001, 0.1);
  }],
  lead: [[55, 60, 65, 70, 75, 80, 86], (n) => {
    const v = vib(5.4, 0.006, 0.25);
    const s = mix(...[-14, -5, 0, 6, 13].map((d) => [saw(2.4, hz(n), d, v), 0.3]));
    filt(s, 'lp', (t) => 2300 + 2600 * Math.exp(-t * 3), 0.9);
    return fade(level(s, 0.8), 0.006, 0.2);
  }],
  // a wide, soft wall of saws (both ears)
  pad: [[48, 54, 60, 66, 72, 78], (n) => [0, 1].map((e) => {
    const s = mix(...[-17, -8, 1, 9, 16].map((d) => [saw(5.6, hz(n), d * (e ? -1 : 1) + rnd() * 2), 0.3]));
    filt(s, 'lp', (t) => 700 + 700 * Math.sin((Math.min(5.6, t) / 5.6) * Math.PI), 0.7);
    return fade(level(s, 0.7), 0.5, 1.6);
  })],
  strings: [[48, 54, 60, 66, 72, 78], (n) => {
    const s = mix(...[-9, 0, 8].map((d) => [saw(0.6, hz(n), d), 0.4]), [filt(noise(0.6), 'bp', 2600, 1), 0.08]);
    filt(s, 'lp', (t) => 1200 + 3400 * Math.exp(-t * 14), 0.8);
    return fade(level(shape(body(s, [[600, 2, 0.4], [1500, 2, 0.4]]), (x, t) => x * Math.exp(-t * 7))), 0.008, 0.1);
  }],
  bass: [[26, 31, 36, 41, 46], (n) => {
    const f = hz(n);
    const s = mix([saw(1.1, f, 0, null, 0), 0.6], [saw(1.1, f, 8, null, 0.5), 0.35]);
    filt(s, 'lp', (t) => 170 + 1500 * Math.exp(-t * 13), 1.5);
    const sub = partials(1.1, f, [[1, 0.8, 0.8]]);
    return fade(level(shape(mix([s, 1], [sub, 1]), (x, t) => Math.tanh(x * 1.6) * Math.exp(-t * 1.6))), 0.003, 0.06);
  }],
  // two saws grinding against each other
  reese: [[26, 31, 36, 41, 46], (n) => {
    const f = hz(n);
    const s = mix([saw(2.4, f, -13, null, 0), 0.6], [saw(2.4, f, 13, null, 0.4), 0.6], [saw(2.4, f * 2, 5, null, 0.7), 0.2]);
    filt(s, 'lp', (t) => 480 + 340 * Math.sin(TAU * 0.8 * t), 1.6);
    return fade(level(shape(mix([s, 1.1], [partials(2.4, f, [[1, 0.8, 0]]), 1]), (x) => Math.tanh(x * 1.8))), 0.005, 0.12);
  }],
  // ----- the orchestra -----
  // low horns that swell until the ground hums
  horn: [[26, 31, 36, 41, 46], (n) => {
    const f = hz(n);
    const bend = (t) => 1 - 0.02 * Math.exp(-t * 9);
    const s = mix([saw(3.4, f, -9, bend), 0.5], [saw(3.4, f, 7, bend), 0.5], [saw(3.4, f * 2, 3, bend), 0.42], [saw(3.4, f * 3, -4, bend), 0.16]);
    filt(s, 'lp', (t) => 170 + 1500 * Math.min(1, t * 2.6) ** 1.6 * Math.exp(-Math.max(0, t - 0.5) * 0.9), 1);
    return fade(level(shape(body(s, [[240, 2, 0.5], [620, 2.4, 0.5]]), (x, t) => Math.tanh(x * 1.9) * Math.min(1, 0.35 + t * 2.4) * Math.exp(-t * 0.35)), 0.85), 0.03, 0.7);
  }],
  // the whole section, one short blow
  brass: [[50, 55, 60, 65, 70, 75], (n) => {
    const f = hz(n);
    const bend = (t) => 1 - 0.03 * Math.exp(-t * 34);
    const s = mix(...[-11, -3, 4, 12].map((d) => [saw(0.95, f, d, bend), 0.34]), [saw(0.95, f / 2, 2, bend), 0.3]);
    filt(s, 'lp', (t) => 600 + 4600 * Math.min(1, t * 26) * Math.exp(-t * 5.5), 0.8);
    return fade(level(shape(body(s, [[520, 2, 0.4], [1250, 2.2, 0.5]]), (x, t) => Math.tanh(x * 1.4) * Math.exp(-t * 2.3))), 0.01, 0.2);
  }],
  // violins and cellos on long bows
  bow: [[50, 56, 62, 68, 74, 80], (n) => {
    const f = hz(n);
    const s = mix(...[-15, -7, 0, 6, 14].map((d, i) => [saw(3.2, f, d, vib(4.9 + i * 0.27, 0.005, 0.15)), 0.3]));
    filt(s, 'lp', (t) => 1500 + 1900 * Math.min(1, t * 2.2), 0.7);
    return fade(level(body(s, [[480, 2, 0.4], [1400, 2.4, 0.4], [2900, 2, 0.3]]), 0.78), 0.11, 0.45);
  }],
  // men and women holding one open vowel (both ears)
  choir: [[50, 56, 62, 68], (n) => [0, 1].map((e) => {
    const f = hz(n);
    const s = mix(...[-13, -5, 4, 12].map((d, i) => [saw(4.4, f, e ? -d : d, vib(4.6 + i * 0.33, 0.006, 0.1)), 0.3]), [filt(noise(4.4), 'bp', 1900, 0.8), 0.05]);
    const o = mix([filt(s.slice(), 'bp', 640, 5), 1], [filt(s.slice(), 'bp', 1090, 7), 0.62], [filt(s.slice(), 'bp', 2650, 8), 0.24], [filt(s, 'lp', 360, 0.7), 0.24]);
    return fade(level(o, 0.75), 0.42, 1.1);
  })],
  // one voice, far off across the sand
  voice: [[62, 67, 72, 77, 82], (n) => {
    const f = hz(n);
    const v = vib(5.7, 0.013, 0.4);
    const bend = (t) => v(t) * (1 - 0.055 * Math.exp(-t * 11));
    const s = mix([saw(3.2, f, 0, bend), 0.8], [saw(3.2, f, 5, bend), 0.25], [filt(noise(3.2), 'bp', 2400, 1), 0.09]);
    const o = mix([filt(s.slice(), 'bp', (t) => 560 + 260 * Math.min(1, t * 2), 5), 1], [filt(s.slice(), 'bp', 1180, 7), 0.7], [filt(s.slice(), 'bp', 2850, 8), 0.3], [filt(s, 'lp', 700, 0.7), 0.4]);
    return fade(level(o, 0.78), 0.07, 0.4);
  }],
  // a jaw harp from the desert: one note, a mouth that opens and shuts round it
  morchang: [[38, 43, 50], (n) => {
    const f = hz(n);
    const s = partials(0.62, f, Array.from({ length: 30 }, (_, i) => [i + 1, 1 / (i + 1) ** 0.35, 3 + i * 0.09, rnd() * 3]));
    const wah = filt(s.slice(), 'bp', (t) => 700 + 1900 * Math.sin(Math.min(1, t / 0.42) * Math.PI), 4.5);
    return fade(level(mix([wah, 1], [s, 0.13])), 0.001, 0.1);
  }],
  // the long low drop
  sub: [[24, 30, 36, 42], (n) => fade(level(shape(partials(1.9, hz(n), [[1, 1, 1.3], [2, 0.12, 2]], null, (t) => 1 + 0.9 * Math.exp(-t * 42)), (x) => Math.tanh(x * 1.9))), 0.002, 0.2)],
  // a cowbell with a tune in it
  cow: [[62, 68, 74, 80], (n) => {
    const f = hz(n);
    const s = make(0.5);
    for (let i = 0; i < s.length; i++) {
      const t = i / RATE;
      s[i] = ((Math.sin(TAU * f * t) > 0 ? 1 : -1) * 0.5 + (Math.sin(TAU * f * 1.504 * t) > 0 ? 1 : -1) * 0.5) * (Math.exp(-t * 9) * 0.7 + Math.exp(-t * 50) * 0.5);
    }
    return fade(level(filt(s, 'bp', f * 2.1, 0.9)), 0.001, 0.05);
  }],
  // drone: four strings, one after the other, always buzzing
  tanpura: [[38, 45, 50], (n) => {
    const list = Array.from({ length: 30 }, (_, i) => [i + 1, 1 / (i + 1) ** 0.7, 0.42 + i * 0.03, rnd() * 3]);
    return fade(level(partials(5, hz(n), list, (k, t) => 0.2 + 1.8 * bell(k, 6 + 9 * Math.exp(-t * 0.9), 5)), 0.7), 0.012, 1.2);
  }],
};

// ---------- drums and noises ----------
const skin = (sec, f, list, bend, click = 0.2, cf = 2500) => fade(level(mix([partials(sec, f, list, null, bend), 1], [shape(filt(noise(0.03), 'bp', cf, 0.8), (x, t) => x * Math.exp(-t * 160)), click])), 0.0008, 0.03);
const metal = (sec, fs, dec, hp) => {
  const s = make(sec);
  for (let i = 0; i < s.length; i++) {
    const t = i / RATE;
    let v = 0;
    for (const f of fs) v += Math.sin(TAU * f * t) > 0 ? 1 : -1;
    s[i] = (v / fs.length) * 0.6 + rnd() * 0.5;
  }
  return fade(level(shape(filt(filt(s, 'hp', hp, 0.8), 'hp', hp * 0.6, 0.7), (x, t) => x * Math.exp(-t * dec))), 0.0008, 0.02);
};
const HATS = [3169, 4210, 5530, 6843, 8240, 9400];
const DRUMS = {
  kick: () => fade(level(mix([partials(0.42, 47, [[1, 1, 8]], null, (t) => 1 + 3.6 * Math.exp(-t * 46)), 1], [shape(filt(noise(0.02), 'bp', 3600, 0.8), (x, t) => x * Math.exp(-t * 240)), 0.35]).map((x) => Math.tanh(x * 1.6))), 0.0008, 0.05),
  boom: () => fade(level(partials(1.1, 41, [[1, 1, 3.4], [2, 0.2, 9]], null, (t) => 1 + 2.4 * Math.exp(-t * 34)).map((x) => Math.tanh(x * 1.7))), 0.001, 0.1),
  snare: () => fade(level(mix([partials(0.3, 188, [[1, 0.9, 17], [1.58, 0.5, 22]], null, (t) => 1 + 0.5 * Math.exp(-t * 60)), 0.8], [shape(filt(noise(0.3), 'hp', 1500, 0.7), (x, t) => x * Math.exp(-t * 17)), 0.75])), 0.0008, 0.03),
  clap: () => {
    const n = filt(noise(0.34), 'bp', 1500, 1.1);
    return fade(level(shape(n, (x, t) => x * ([0, 0.011, 0.022].reduce((s, a) => s + (t >= a ? Math.exp(-(t - a) * 170) : 0), 0) + (t > 0.03 ? 0.8 * Math.exp(-(t - 0.03) * 15) : 0)))), 0.0005, 0.03);
  },
  rim: () => skin(0.09, 1700, [[1, 1, 60], [1.52, 0.6, 70]], null, 0.5),
  hat: () => metal(0.07, HATS, 75, 7200),
  open: () => metal(0.34, HATS, 11, 6800),
  crash: () => metal(2.2, [2100, 3300, 4170, 5480, 7100, 8600], 2.1, 3800),
  shaker: () => fade(level(shape(filt(noise(0.11), 'bp', 6800, 1), (x, t) => x * Math.min(1, t * 45) * Math.exp(-t * 38))), 0.004, 0.02),
  // tabla: the small drum is nearly a tuned note, the big one bends under the heel of the hand
  na: () => skin(0.42, 294, [[1, 0.25, 14], [2, 1, 11], [3, 0.75, 13], [4.01, 0.4, 17], [5.02, 0.3, 24]], null, 0.55, 3800),
  tin: () => skin(0.8, 294, [[1, 1, 5], [2, 0.35, 8], [3, 0.12, 12]], null, 0.2, 2600),
  te: () => skin(0.09, 410, [[1, 0.6, 50], [1.6, 0.5, 60], [2.3, 0.4, 70]], null, 0.9, 1900),
  ge: () => skin(0.7, 82, [[1, 1, 5.5], [2, 0.3, 9], [3, 0.1, 14]], (t) => 0.92 + 0.42 * (1 - Math.exp(-t * 9)) * Math.exp(-t * 2.2), 0.12, 700),
  ka: () => skin(0.08, 190, [[1, 0.6, 55], [1.7, 0.4, 60]], null, 0.8, 1100),
  // dhol: a boom on one side, a cane on the other
  dhol: () => fade(level(mix([partials(0.5, 73.4, [[1, 1, 8.5], [1.5, 0.4, 12], [2.01, 0.28, 16]], null, (t) => 1 + 0.55 * Math.exp(-t * 28)), 1], [shape(filt(noise(0.05), 'bp', 900, 0.8), (x, t) => x * Math.exp(-t * 90)), 0.5]).map((x) => Math.tanh(x * 1.5))), 0.0008, 0.04),
  tili: () => skin(0.17, 440, [[1, 0.8, 24], [1.5, 0.6, 28], [2.32, 0.5, 34], [2.92, 0.35, 40]], null, 0.9, 4200),
  // two slips of hard wood in each hand
  khartal: () => fade(level(mix([partials(0.1, 1180, [[1, 1, 55], [1.83, 0.8, 62], [2.71, 0.5, 80]]), 1], [partials(0.1, 1390, [[1, 0.7, 60], [2.2, 0.4, 75]]), 0.8, 0.011], [filt(noise(0.03), 'bp', 3300, 1), 0.5])), 0.0005, 0.02),
  // the biggest drum there is, heard from the next dune
  war: () => fade(level(mix([partials(2, 43, [[1, 1, 2.5], [1.52, 0.5, 4], [2.13, 0.35, 6], [2.9, 0.2, 9]], null, (t) => 1 + 0.5 * Math.exp(-t * 19)), 1], [shape(filt(noise(0.5), 'lp', 900, 0.7), (x, t) => x * Math.exp(-t * 14)), 0.7]).map((x) => Math.tanh(x * 1.5))), 0.001, 0.4),
  taiko: () => fade(level(mix([partials(1.3, 58, [[1, 1, 3.6], [1.5, 0.4, 6], [2.1, 0.25, 9]], null, (t) => 1 + 0.35 * Math.exp(-t * 22)), 1], [shape(filt(noise(0.08), 'lp', 1400, 0.7), (x, t) => x * Math.exp(-t * 50)), 0.7]).map((x) => Math.tanh(x * 1.4))), 0.001, 0.1),
  // finger cymbals and ankle bells
  manjira: () => fade(level(partials(1.3, 2350, [[1, 1, 4], [1.007, 0.8, 4.4], [2.71, 0.5, 8], [4.2, 0.25, 14]])), 0.0008, 0.2),
  ghungroo: () => {
    const l = [];
    for (let k = 0; k < 9; k++) l.push([partials(0.2, 4300 + rnd() * 1300, [[1, 1, 26], [1.43, 0.6, 34]]), 0.35 + Math.abs(rnd()) * 0.5, Math.abs(rnd()) * 0.07]);
    return fade(level(mix(...l)), 0.0008, 0.03);
  },
  // lifts and landings
  rise: () => fade(level(shape(filt(noise(2.6), 'bp', (t) => 350 * 2 ** (t * 1.75), 1.6), (x, t) => x * (t / 2.6) ** 2.2)), 0.05, 0.03),
  fall: () => fade(level(mix([shape(filt(noise(2.4), 'lp', (t) => 200 + 5000 * Math.exp(-t * 2.6), 0.8), (x, t) => x * Math.exp(-t * 2)), 0.6], [partials(2.4, 44, [[1, 1, 1.8]], null, (t) => 1 + 1.2 * Math.exp(-t * 12)), 1])), 0.001, 0.5),
  // dust on an old record, to loop
  dust: () => {
    const s = shape(filt(noise(4), 'bp', 2400, 0.5), (x) => x * 0.05);
    for (let k = 0; k < 46; k++) s[Math.floor(Math.abs(rnd()) * (s.length - 1))] += rnd() * 0.9;
    return level(filt(s, 'lp', 5200, 0.7), 0.6);
  },
};

// every piece of work there is, the ones a listener needs first at the front: [name, note or null]
const FIRST = ['tanpura', 'sub', 'pad', 'strings', 'horn', 'sitar', 'bansuri', 'choir', 'voice', 'brass', 'morchang', 'santoor', 'bass'];
export const JOBS = [
  ...Object.keys(DRUMS).map((k) => [k, null]),
  ...[...FIRST, ...Object.keys(PITCHED).filter((k) => !FIRST.includes(k))].flatMap((k) => PITCHED[k][0].map((n) => [k, n])),
];
export const NOTES = Object.fromEntries(Object.entries(PITCHED).map(([k, [n]]) => [k, n]));
// the samples for one of them: a list of channels
export function bake([name, note]) {
  seed = 7 + name.length * 131 + (note || 0) * 17;
  const s = note === null ? DRUMS[name]() : PITCHED[name][1](note);
  return Array.isArray(s) ? s : [s];
}
