// What the city's band plays. One tune runs through all of it: strolled on a sitar in the plaza, bowed at
// night, hammered out in a race. Notes are steps of a scale (0 is Sa, 7 the Sa above), so the same tune turns
// bright or dark with the scale it is put in.
//
// a melody bar: 'when:step/length …' in sixteenths; a drum bar: sixteen of X (hard) x o (soft) .
const KHAMAJ = [0, 2, 4, 5, 7, 9, 10]; // weddings, and a slow drive
const CHARU = [0, 2, 4, 5, 7, 8, 10]; // daylight: bright below, a shadow above, like sand with the sun behind it
const KAFI = [0, 2, 3, 5, 7, 9, 10]; // the golden hour
const BASANT = [0, 1, 4, 5, 7, 8, 10]; // night, and anything with a chase in it

export const HOOK = ['0:4/3 3:5/1 4:4/2 6:3/2 8:2/4 12:3/2 14:4/2', '0:1/6 6:2/2 8:0/8', '0:4/3 3:5/1 4:7/4 8:6/2 10:5/2 12:4/2 14:5/2', '0:4/10 12:2/2 14:3/2'];
const ANSWER = ['0:7/6 6:8/2 8:9/4 12:8/2 14:7/2', '0:6/3 3:7/1 4:6/2 6:5/2 8:4/8', '0:5/3 3:6/1 4:5/2 6:4/2 8:3/4 12:2/2 14:3/2', '0:4/4 4:2/2 6:1/2 8:0/8'];
const LONG = ['0:4/14', '0:2/6 6:3/2 8:1/8', '0:4/6 6:5/2 8:7/8', '0:4/14'];
const REST = ['', '', '', ''];
const TAIL = ['', '8:7/2 10:6/2 12:4/4', '', '4:2/2 6:1/2 8:0/8'];
// the tune cut up into something to run to
const RIFF = ['0:0/1 2:0/1 3:4/1 6:4/1 8:5/1 10:4/1 11:3/1 14:2/1', '0:1/1 2:1/1 3:3/1 6:3/1 8:4/1 10:3/1 11:2/1 14:1/1', '0:0/1 2:0/1 3:4/1 6:4/1 8:7/1 10:6/1 11:5/1 14:4/1', '0:1/1 2:2/1 3:3/1 6:2/1 8:1/1 10:0/1 11:-1/1 14:0/2'];

// the desert's own tune, for the day score: a long call over two bars at a time, and its answer
const CALL = ['0:4/6 6:5/1 7:4/1 8:2/8', '0:3/4 4:2/2 6:1/2 8:0/8', '0:4/4 4:7/6 10:6/2 12:5/4', '0:4/6 6:3/2 8:2/2 10:1/2 12:0/4'];
const DUNES = ['0:7/8 8:8/2 10:7/6', '0:5/6 6:6/2 8:4/8', '0:7/4 4:9/4 8:8/4 12:7/4', '0:5/4 4:4/2 6:3/2 8:4/8'];
// the brass, hitting where the drums leave room
const MARCH = ['0:0/3 3:0/2 6:1/3 10:2/2 12:1/3', '0:0/3 3:0/2 6:4/5 12:3/2 14:2/2', '0:0/3 3:0/2 6:1/3 10:2/2 12:4/3', '0:5/5 6:4/3 10:2/2 12:0/4'];

const drum = (d, v, p, o = {}) => ({ d, v, p: [].concat(p), ...o });
const tune = (i, v, m, o = {}) => ({ i, v, m, ...o });
const low = (i, v, m, o = {}) => ({ i, v, m: [].concat(m), low: true, ...o });
const arp = (i, v, a, o = {}) => ({ i, v, a, ...o });
const pad = (v, o = {}) => ({ i: 'pad', v, pad: true, ...o });
const drone = (v, o = {}) => ({ i: 'tanpura', v, drone: true, ...o });

// the hands: patterns more than one place uses
const KEHERWA = { ge: ['x.....o...x...o.', 'x.....o.x.....x.'], na: ['..x.x..x..x.x.xo', '..x.x..x.x.xx.x.'] };
const CHAAL = { dhol: ['X..x..X...x.X...', 'X..x..X...x.X.x.'], tili: ['x.xxx.xxx.xxx.xx', 'x.xxx.xxx.xxxxxx'] };
const tabla = (v, o = {}) => [drum('ge', v, KEHERWA.ge, { pan: -0.2, loose: 1, ...o }), drum('na', v * 0.8, KEHERWA.na, { pan: 0.2, loose: 1, ...o }), drum('te', v * 0.35, '.o.o...o.o.o..o.', { pan: 0.25, loose: 1, ...o })];
const dhol = (v, o = {}) => [drum('dhol', v, CHAAL.dhol, { loose: 1, ...o }), drum('tili', v * 0.42, CHAAL.tili, { pan: 0.25, loose: 1, ...o })];

// ---------- on foot by day: one big piece for the whole city ----------
// Half-time hip-hop drums, an orchestra on top of them, and Rajasthan in front: war drums and khartal, a jaw harp
// for a bassline's shadow, low horns, a choir. It breaks down to a voice in the dunes, then drops with the kick
// on every beat. Each part of town puts its own players in front of it: [who has the tune, who answers]
const FRONT = {
  plaza: ['sitar', 'bansuri'], razorpay: ['lead', 'sitar'], awards: ['shehnai', 'bow'], social: ['sitar', 'kalimba'], grofers: ['harmonium', 'sarangi'],
  mentorship: ['bansuri', 'santoor'], art: ['santoor', 'bansuri'], ai: ['lead', 'santoor'], films: ['sarangi', 'bow'], wild: ['bansuri', 'sarangi'],
};
const LOUD = { sitar: 0.52, bansuri: 0.42, lead: 0.24, shehnai: 0.3, bow: 0.36, kalimba: 0.5, harmonium: 0.36, sarangi: 0.42, santoor: 0.46 };
const LOW = { sarangi: 1, bow: 1 }; // (these sing an octave down)
const choir = (v, o = {}) => ({ i: 'choir', v, pad: true, ...o });
const today = (place, gold, high) => {
  const [a, b] = FRONT[place] || FRONT.wild;
  const wild = place === 'wild';
  const k = wild ? 0.75 : 1;
  return {
    bpm: 140, swing: 0, scale: gold ? KAFI : CHARU, chords: gold ? [0, 0, 6, 6, 3, 3, 0, 0] : [0, 0, 3, 3, 6, 6, 0, 0], form: gold ? 'ACBC' : wild ? 'CABACD' : 'ABCDAD', gain: gold ? 0.92 : 1,
    parts: [
      // the beat
      drum('kick', 0.74 * k, ['x.....x...x.....', 'x..x......x...x.'], { on: 'AB', pump: 0.7 }), drum('kick', 0.78 * k, 'x...x...x...x...', { on: 'D', pump: 1 }),
      drum('snare', 0.4 * k, ['........x.......', '........x.....o.'], { on: 'AB', rev: 0.3 }), drum('clap', 0.36 * k, '........x.......', { on: 'AB', rev: 0.3 }), drum('clap', 0.42 * k, '....x.......x...', { on: 'D', rev: 0.25 }),
      drum('hat', 0.21 * k, ['x.x.x.x.x.xxx.x.', 'x.x.x.xxx.x.xxxx'], { on: 'ABD', pan: 0.22 }), drum('open', 0.13 * k, '..x...x...x...x.', { on: 'D', pan: -0.2 }),
      // the desert's hands
      drum('war', 0.62, ['x...............', 'x.........x.....'], { on: 'ACD', rev: 0.4 }), drum('taiko', 0.44, ['......x...x.....', '....x.....x.x.x.'], { on: 'BD', rev: 0.35 }),
      drum('khartal', 0.24, ['..x.x.xx..x.x.xx', '..x.x.xx..xxx.xx'], { on: 'ABD', pan: -0.35, loose: 1 }), drum('dhol', 0.4, ['X..x..X...x.X...', 'X..x..X...x.X.x.'], { on: 'D', loose: 1 }), drum('ghungroo', 0.13, '....x.......x...', { on: 'C', pan: 0.3, rev: 0.4 }),
      arp('morchang', 0.24, '0..0..0.0..0.0..', { on: 'AB', o: -1, pan: 0.18, echo: 0.12 }),
      // the floor
      low('sub', 0.72 * k, ['0:0/6 6:0/3 10:0/5', '0:0/3 3:0/3 10:4/2 12:0/4'], { on: 'AB' }), low('bass', 0.5 * k, '2:0/2 6:0/2 10:0/2 14:0/2', { on: 'D' }), low('sub', 0.6 * k, '0:0/15', { on: 'CD' }),
      // the orchestra
      low('horn', 0.55, ['0:0/15', ''], { on: 'ACD', rev: 0.35 }), arp('strings', 0.34, '0.02.024.0420.24', { on: 'ABD', o: 0, rev: 0.25, pan: -0.22 }), arp('strings', 0.22, '0.0.4.0.2.0.4.2.', { on: 'BD', o: 1, rev: 0.3, pan: 0.32 }),
      choir(0.3, { on: 'CD', rev: 0.4 }), pad(0.14, { on: 'ABC' }), drone(0.16, { on: 'AC', pan: -0.1 }),
      ...(gold ? [] : [tune('brass', 0.46, MARCH, { on: 'D', o: 0, rev: 0.3 }), tune('brass', 0.28, MARCH, { on: 'D', o: 1, rev: 0.3, pan: 0.2 })]),
      // who's in front
      tune(a, LOUD[a], CALL, { on: 'A', o: LOW[a] ? 0 : 1, half: true, rev: 0.35, echo: 0.15 }), tune(b, LOUD[b], DUNES, { on: 'B', o: LOW[b] ? 0 : 1, half: true, rev: 0.4, pan: 0.12 }),
      tune('voice', 0.4, CALL, { on: 'C', o: 1, half: true, rev: 0.7, echo: 0.3 }), tune(a, LOUD[a] * 1.05, HOOK, { on: 'D', o: LOW[a] ? 0 : 1, rev: 0.25, pan: -0.12 }),
      ...(high ? [arp('santoor', 0.2, '0.2.4.7.4.2.4.7.', { on: 'ABD', o: 1, echo: 0.25, pan: 0.38 }), tune('bow', 0.24, DUNES, { on: 'D', o: 1, half: true, rev: 0.45 })] : []),
    ],
  };
};

// ---------- and after dark: each part of town has its own players ----------
const SKIN = {
  // home ground: sitar, tabla, a slow heavy beat under them
  plaza: (n) => [
    ...tabla(0.5), drum('kick', 0.62, ['x.....x...x.....', 'x.....x.x.....x.'], { min: 0.25, not: 'C' }), drum('clap', 0.3, '....x.......x...', { min: 0.3, not: 'C', rev: 0.3 }),
    low('sub', 0.55, ['0:0/5 6:0/3 10:4/4', '0:0/7 8:0/4 14:-3/2'], { not: 'C' }),
    tune('sitar', 0.5, HOOK, { on: 'AD', o: 1, rev: 0.25, pan: -0.1 }), tune('sitar', 0.46, ANSWER, { on: 'B', o: 0, rev: 0.25, pan: -0.1 }), tune('bansuri', 0.36, LONG, { on: 'CD', o: 1, rev: 0.5, pan: 0.2 }),
    arp('santoor', 0.13, '0.2.4.2.0.4.2.4.', { on: 'BD', o: 1, pan: 0.4, rev: 0.4 }),
  ],
  // clean lines, glass and steel
  razorpay: (n) => [
    drum('kick', 0.6, 'x...x...x...x...', { min: 0.2, not: 'C', pump: 1 }), drum('rim', 0.22, '...x..x....x..x.', { pan: 0.3 }), drum('hat', 0.14, '..x...x...x...x.', {}), ...tabla(0.26, { on: 'BD' }),
    low('bass', 0.46, ['0:0/1 3:0/1 6:0/2 10:0/1 12:4/2', '0:0/1 3:0/1 6:0/2 10:7/1 12:4/2'], { not: 'C' }),
    arp('arp', 0.2, '0.24..4.2.40..2.', { o: 1, echo: 0.35, pan: -0.25 }), tune('santoor', 0.4, HOOK, { on: 'AD', o: 1, rev: 0.35, pan: 0.15 }), tune('lead', 0.16, ANSWER, { on: 'BD', o: 1, rev: 0.3, echo: 0.25 }),
  ],
  // a slow walk up to a stage
  awards: (n) => [
    drum('taiko', 0.6, ['x.......x.....x.', 'x.......x...x.x.'], { rev: 0.35 }), drum('dhol', 0.3, '....x.......x...', { min: 0.3 }), drum('manjira', 0.1, '....x.......x...', { rev: 0.4, pan: 0.3 }),
    low('sub', 0.5, ['0:0/8 8:4/8', '0:0/12'], {}), arp('strings', 0.3, '0.0.4.0.2.0.4.2.', { o: 0, rev: 0.35, on: 'ABD' }),
    tune('shehnai', 0.27, HOOK, { on: 'AD', o: 1, rev: 0.5 }), tune('sarangi', 0.33, ANSWER, { on: 'BC', o: 0, rev: 0.45, pan: -0.15 }),
  ],
  // everyone out at once
  social: (n) => [
    drum('kick', 0.6, ['x..x..x...x.x...', 'x..x..x...x...x.'], { min: 0.2, not: 'C' }), drum('clap', 0.26, ['....x..x....x...', '....x..x....x.x.'], { min: 0.25, rev: 0.25 }), drum('shaker', 0.16, 'x.oxx.oxx.oxx.ox', { pan: -0.35 }), ...dhol(0.26, { on: 'BD' }),
    low('bass', 0.46, ['0:0/2 3:0/1 6:2/2 10:4/1 12:4/2', '0:0/2 3:0/1 6:4/2 10:2/1 14:-1/1'], { not: 'C' }),
    arp('kalimba', 0.32, '0.4.2.7.4.2.0.4.', { o: 1, pan: 0.3, rev: 0.2 }), tune('kalimba', 0.5, HOOK, { on: 'AD', o: 1, rev: 0.25, pan: -0.15 }), tune('harmonium', 0.26, ANSWER, { on: 'B', o: 1, rev: 0.25 }),
  ],
  // the bazaar: harmonium, hands and little bells
  grofers: (n) => [
    ...tabla(0.56), ...dhol(0.34, { on: 'BD', min: 0.2 }), drum('manjira', 0.11, 'x...x...x...x...', { pan: 0.35 }), drum('ghungroo', 0.16, '..x...x...x.x.x.', { pan: -0.35 }), drum('kick', 0.5, 'x.......x.....x.', { min: 0.4, not: 'C' }),
    low('sub', 0.5, ['0:0/4 8:0/3 12:4/3', '0:0/4 6:4/2 8:0/6'], { not: 'C' }),
    tune('harmonium', 0.36, HOOK, { on: 'AD', o: 1, rev: 0.2 }), tune('sarangi', 0.33, ANSWER, { on: 'B', o: 0, rev: 0.3, pan: -0.2 }), tune('bansuri', 0.34, LONG, { on: 'C', o: 1, rev: 0.45 }),
  ],
  // somebody has time for you
  mentorship: (n) => [
    drum('dust', 0.05, 'x...............', { every: 2 }), drum('kick', 0.44, 'x.......x.x.....', { min: 0.3, not: 'C' }), drum('rim', 0.2, '....x.......x...', {}), drum('shaker', 0.1, 'x.o.x.o.x.o.x.o.', { pan: 0.3 }),
    low('sub', 0.44, ['0:0/6 8:4/6', '0:0/10'], {}), { i: 'keys', v: 0.24, comp: ['0', '6', '11'], rev: 0.25 },
    tune('bansuri', 0.38, HOOK, { on: 'AD', o: 1, rev: 0.45 }), tune('keys', 0.34, ANSWER, { on: 'B', o: 1, rev: 0.35, pan: 0.15 }), tune('santoor', 0.26, TAIL, { on: 'C', o: 1, rev: 0.5 }),
  ],
  // paint not dry yet
  art: (n) => [
    drum('kick', 0.52, ['x......x..x.....', 'x..x......x..x..'], { min: 0.25, not: 'C' }), drum('snare', 0.24, ['....x.......x..o', '....x..o....x...'], { min: 0.25, rev: 0.2 }), drum('hat', 0.12, 'x.xox.x.x.xox.xx', { pan: 0.3 }), drum('ghungroo', 0.12, '......x.......x.', { pan: -0.4 }),
    low('bass', 0.4, ['0:0/3 7:0/1 10:2/3', '0:0/3 6:4/2 10:-1/3'], { not: 'C' }),
    arp('glass', 0.15, '0...4..2...7..4.', { o: 1, rev: 0.6, echo: 0.3, pan: -0.3 }), tune('bansuri', 0.36, HOOK, { on: 'AD', o: 1, rev: 0.5, echo: 0.2 }), tune('sitar', 0.42, ANSWER, { on: 'B', o: 0, rev: 0.3 }),
  ],
  // the machines hum along
  ai: (n) => [
    drum('kick', 0.6, ['x...x...x...x...', 'x...x...x...x.x.'], { min: 0.2, not: 'C', pump: 1 }), drum('hat', 0.13, 'x.xxx.xxx.xxx.xx', { pan: 0.25 }), drum('snare', 0.24, '....x.......x...', { min: 0.35, rev: 0.25 }), drum('na', 0.2, '..x..x..x..x..x.', { on: 'BD', pan: -0.3 }),
    low('reese', 0.33, ['0:0/6 6:0/2 8:0/6 14:-1/2', '0:0/8 8:4/8'], { not: 'C' }),
    arp('arp', 0.24, '0247420424724024', { o: 1, echo: 0.3, pan: 0.2 }), tune('lead', 0.21, HOOK, { on: 'AD', o: 1, rev: 0.35, echo: 0.25 }), tune('sitar', 0.4, ANSWER, { on: 'B', o: 1, rev: 0.3 }),
  ],
  // the lights go down
  films: (n) => [
    drum('taiko', 0.5, ['x.....x...x.....', 'x.....x...x.x.x.'], { rev: 0.3 }), drum('tili', 0.13, 'x.xxx.x.x.xxx.x.', { pan: 0.3, min: 0.3 }), drum('kick', 0.5, 'x...x...x...x...', { min: 0.45, not: 'C' }),
    low('sub', 0.5, ['0:0/8 8:0/6', '0:0/6 8:-1/6'], {}), arp('strings', 0.36, '0.02.024.0420.24', { o: 0, rev: 0.25, pan: -0.15 }),
    tune('sarangi', 0.4, HOOK, { on: 'AD', o: 0, rev: 0.45 }), tune('shehnai', 0.22, ANSWER, { on: 'B', o: 0, rev: 0.5, pan: 0.15 }), tune('glass', 0.2, TAIL, { on: 'C', o: 1, rev: 0.6 }),
  ],
  // open country: hardly anything, and room to hear it
  wild: (n) => [
    drum('ge', 0.24, ['x.........x.....', ''], { min: 0.3, loose: 1 }), drum('na', 0.18, ['....x..x....x...', '....x.......x..x'], { min: 0.3, loose: 1, pan: 0.2 }),
    low('sub', 0.3, ['0:0/14', ''], {}), tune('bansuri', 0.36, LONG, { on: 'AD', o: 1, rev: 0.6 }), tune('santoor', 0.26, TAIL, { on: 'ABC', o: 1, rev: 0.55, pan: 0.3 }), tune(n ? 'sarangi' : 'sitar', 0.32, ANSWER, { on: 'B', o: 0, rev: 0.45, pan: -0.2 }),
  ],
};
const walk = (place, n, high) => ({
  bpm: 86, swing: place === 'razorpay' || place === 'ai' ? 0 : 0.1, scale: [KHAMAJ, KAFI, BASANT][n], chords: [[0, 0, 6, 0, 3, 3, 6, 0], [0, 0, 3, 3, 6, 6, 0, 0], [0, 0, 1, 1, 6, 6, 1, 0]][n], form: 'ABCAD', gain: { wild: 1.1, razorpay: 1.35, films: 1.1 }[place] || 1,
  parts: [
    drone(place === 'wild' ? 0.34 : 0.2, { pan: -0.1 }), pad(n === 2 ? 0.24 : 0.17), ...SKIN[place](n),
    // after dark the neon comes on
    ...(n === 2 && !['ai', 'razorpay'].includes(place) ? [arp('arp', 0.1, '0.2.4.7.4.2.4.0.', { o: 1, echo: 0.4, pan: 0.35 })] : []),
    ...(high ? [arp('strings', 0.2, '0.0.4.0.2.0.4.2.', { o: 1, rev: 0.3, pan: -0.3 }), ...dhol(0.2, { min: 0.4 })] : []),
  ],
});

// ---------- in the car: three stations ----------
export const STATIONS = [
  { id: 'gulabi', name: 'Gulabi FM', say: 'desert drive by day, slow neon by night' },
  { id: 'dhol', name: 'Dhol & Bass', say: 'loud and proud' },
  { id: 'chai', name: 'Chai FM', say: 'slow and warm' },
  { id: null, name: 'Radio off', say: 'just the engine and the city' },
];
const RADIO = {
  gulabi: (n) => (n === 2 ? RADIO.neon(n) : {
    // by day: the same desert, at a hundred and twenty-eight, with the roof down
    bpm: 128, swing: 0, scale: n ? KAFI : CHARU, chords: n ? [0, 0, 6, 6, 3, 3, 0, 0] : [0, 0, 3, 3, 6, 6, 0, 0], form: 'ADBCDD',
    parts: [
      drum('kick', 0.78, 'x...x...x...x...', { not: 'C', pump: 1 }), drum('clap', 0.42, '....x.......x...', { not: 'C', rev: 0.25 }), drum('open', 0.14, '..x...x...x...x.', { on: 'BD', pan: -0.15 }), drum('hat', 0.13, 'x.xxx.xxx.xxx.xx', { not: 'C', pan: 0.2 }),
      drum('war', 0.6, ['x...............', 'x.........x.x...'], { on: 'CD', rev: 0.4 }), drum('khartal', 0.17, '..x.x.xx..x.x.xx', { pan: -0.35, loose: 1 }), ...dhol(0.36, { on: 'D' }),
      low('bass', 0.56, '2:0/2 6:0/2 10:0/2 14:0/2', { not: 'C' }), low('sub', 0.55, '0:0/15', { on: 'CD' }), low('horn', 0.55, ['0:0/15', ''], { on: 'CD', rev: 0.35 }),
      arp('strings', 0.34, '0.02.024.0420.24', { o: 0, rev: 0.2, pan: -0.2 }), arp('arp', 0.18, '0.4.7.4.2.4.9.4.', { on: 'BD', o: 1, echo: 0.35, pan: 0.25 }), choir(0.3, { on: 'CD', rev: 0.4 }),
      tune('brass', 0.34, MARCH, { on: 'D', o: 0, rev: 0.25 }), tune('sitar', 0.5, HOOK, { on: 'AD', o: 1, rev: 0.25 }), tune('sarangi', 0.4, DUNES, { on: 'B', o: 0, half: true, rev: 0.35 }), tune('voice', 0.4, CALL, { on: 'C', o: 1, half: true, rev: 0.6, echo: 0.3 }),
    ],
  }),
  neon: (n) => ({
    bpm: 112, swing: 0, scale: n === 2 ? BASANT : KAFI, chords: n === 2 ? [0, 0, 1, 1, 6, 6, 0, 0] : [0, 0, 5, 5, 3, 3, 6, 6], form: 'ABADCD',
    parts: [
      drum('kick', 0.74, 'x...x...x...x...', { not: 'C', pump: 1 }), drum('snare', 0.42, '....x.......x...', { min: 0.15, rev: 0.4 }), drum('hat', 0.13, 'x.xox.xox.xox.xo', { min: 0.3, pan: 0.2 }), drum('open', 0.13, '..x...x...x...x.', { min: 0.5, pan: -0.15 }), drum('na', 0.2, '...x..x..x..x.xx', { on: 'BD', pan: -0.3 }),
      low('bass', 0.56, '0:0/1 2:0/1 4:7/1 6:0/1 8:0/1 10:0/1 12:7/1 14:0/1', {}), pad(0.26),
      arp('arp', 0.2, '0.4.7.4.2.4.9.4.', { o: 1, echo: 0.35, pan: 0.25, min: 0.2 }), tune('lead', 0.27, HOOK, { on: 'AD', o: 1, rev: 0.35, echo: 0.25 }), tune('sitar', 0.44, ANSWER, { on: 'B', o: 1, rev: 0.25 }), tune('bansuri', 0.34, LONG, { on: 'C', o: 1, rev: 0.5 }), tune('sitar', 0.3, HOOK, { on: 'D', o: 1, rev: 0.25, pan: -0.25 }),
    ],
  }),
  dhol: (n) => ({
    bpm: 100, swing: 0.16, scale: n === 2 ? BASANT : KHAMAJ, chords: n === 2 ? [0, 0, 1, 0] : [0, 0, 6, 0], form: 'ABADCD',
    parts: [
      ...dhol(0.62), drum('kick', 0.6, ['x.....x...x.....', 'x.....x.x...x...'], { not: 'C' }), drum('clap', 0.36, '....x.......x...', { min: 0.2, rev: 0.25 }), drum('hat', 0.12, 'x.x.xxx.x.x.xxxx', { min: 0.45, pan: 0.2 }), drum('ghungroo', 0.18, 'x...x...x...x...', { pan: -0.3 }),
      low('sub', 0.68, ['0:0/3 6:0/3 10:4/2 12:0/3', '0:0/3 6:0/2 8:-1/3 12:0/3'], {}), drone(0.12),
      tune('shehnai', 0.28, HOOK, { on: 'AD', o: 1, rev: 0.25 }), tune('harmonium', 0.34, ANSWER, { on: 'B', o: 1, rev: 0.2 }), tune('sitar', 0.44, RIFF, { on: 'CD', o: 0, rev: 0.2, pan: -0.2 }), arp('cow', 0.1, '0..0..0..0..0.0.', { on: 'BD', min: 0.5, o: 1, pan: 0.3 }),
    ],
  }),
  chai: (n) => ({
    bpm: 80, swing: 0.2, scale: n === 2 ? KAFI : KHAMAJ, chords: n === 2 ? [0, 5, 3, 6] : [0, 5, 3, 4], form: 'ABCAB',
    parts: [
      drum('dust', 0.07, 'x...............', { every: 2 }), drum('kick', 0.56, ['x.....x...x.....', 'x......x..x.....'], { not: 'C' }), drum('snare', 0.26, '....x.......x...', { rev: 0.2 }), drum('hat', 0.12, 'x.x.x.xox.x.x.x.', { pan: 0.2 }), ...tabla(0.24, { on: 'BC' }),
      low('sub', 0.52, ['0:0/6 7:0/1 10:4/4', '0:0/6 10:2/2 12:4/3'], {}), { i: 'keys', v: 0.3, comp: ['0', '6', '10'], rev: 0.2 },
      tune('sitar', 0.4, HOOK, { on: 'A', o: 0, rev: 0.35, echo: 0.15 }), tune('bansuri', 0.34, ANSWER, { on: 'B', o: 0, rev: 0.45 }), tune('keys', 0.36, TAIL, { on: 'C', o: 1, rev: 0.4 }),
    ],
  }),
};

// ---------- when it matters ----------
const OTHER = {
  // the title: the tune comes up out of a drone
  intro: () => ({
    bpm: 80, swing: 0, scale: KAFI, chords: [0, 0, 5, 5, 3, 3, 6, 6], form: 'CADB',
    parts: [drone(0.32), pad(0.3), drum('taiko', 0.4, ['x...............', 'x.........x.....'], { rev: 0.5 }), drum('ghungroo', 0.12, '....x.......x...', { on: 'DB', pan: 0.3, rev: 0.3 }), ...tabla(0.28, { on: 'DB' }), low('sub', 0.44, ['0:0/14'], {}), tune('bansuri', 0.38, LONG, { on: 'C', o: 1, rev: 0.6 }), tune('sitar', 0.5, HOOK, { on: 'AD', o: 0, rev: 0.45 }), tune('sarangi', 0.34, ANSWER, { on: 'BD', o: 0, rev: 0.5, pan: 0.15 }), arp('glass', 0.09, '0...4...2...7...', { o: 1, rev: 0.6, echo: 0.3 })],
  }),
  // a chapter being told: under the words, not over them
  story: (n) => ({
    bpm: 76, swing: 0.08, scale: n === 2 ? KAFI : KHAMAJ, chords: [0, 0, 5, 5, 3, 3, 6, 4], form: 'CACB', gain: 0.8,
    parts: [drone(0.16), pad(0.24), { i: 'keys', v: 0.24, comp: ['0', '8'], rev: 0.4 }, drum('ge', 0.22, 'x.........x.....', { on: 'AB', loose: 1 }), drum('na', 0.15, '....x..x....x...', { on: 'AB', loose: 1 }), low('sub', 0.36, ['0:0/14'], {}), tune('bansuri', 0.26, HOOK, { on: 'A', o: 0, rev: 0.6 }), tune('sarangi', 0.24, ANSWER, { on: 'B', o: 0, rev: 0.55 }), tune('santoor', 0.18, TAIL, { on: 'C', o: 1, rev: 0.6 })],
  }),
  // on the line, waiting for the lights
  grid: () => ({ bpm: 170, swing: 0, scale: BASANT, chords: [0], form: 'A', parts: [drone(0.2), drum('taiko', 0.7, 'x.......x.......', { rev: 0.3 }), drum('tili', 0.16, 'x.x.x.x.x.x.xxxx', { pan: 0.2 }), low('reese', 0.26, '0:0/16', {})] }),
  // cars: breakbeats, a dhol on top, the tune cut to ribbons
  race: () => ({
    bpm: 170, swing: 0, scale: BASANT, chords: [0, 0, 0, 0, 1, 1, 6, 6], form: 'ABDAED', gain: 0.96,
    parts: [
      drum('kick', 0.74, ['x.........x.....', 'x.........x..x..'], { pump: 0.6 }), drum('snare', 0.5, ['....x.......x...', '....x..o.o..x..o'], { rev: 0.12 }), drum('hat', 0.15, 'x.x.x.x.x.x.x.x.', { pan: 0.2 }), drum('open', 0.13, '......x.......x.', { min: 0.55, pan: -0.2 }), drum('shaker', 0.12, 'xoxoxoxoxoxoxoxo', { min: 0.6, pan: -0.3 }),
      drum('dhol', 0.36, ['x..x..x...x.x...', 'x..x..x.x.x.x.x.'], { on: 'BDE', min: 0.4 }), drum('tili', 0.16, 'x.xxx.xxx.xxx.xx', { min: 0.7, pan: 0.3 }),
      low('reese', 0.5, ['0:0/6 6:0/2 8:0/4 12:7/2 14:0/2', '0:0/6 6:0/2 8:0/4 12:4/2 14:-1/2'], {}), pad(0.13, { on: 'DE' }),
      tune('sitar', 0.5, RIFF, { on: 'ABE', o: 0, rev: 0.2, pan: -0.3 }), tune('santoor', 0.26, RIFF, { on: 'AE', o: 1, rev: 0.25, pan: 0.45 }), tune('sitar', 0.3, RIFF, { on: 'BD', min: 0.6, o: 1, rev: 0.2, pan: 0.25 }), tune('lead', 0.25, HOOK, { on: 'D', o: 1, half: 1, rev: 0.3, echo: 0.2 }), arp('arp', 0.15, '0.4.7.4.0.4.8.4.', { min: 0.5, o: 1, echo: 0.2, pan: 0.3 }), tune('shehnai', 0.2, ANSWER, { on: 'E', o: 0, half: 1, rev: 0.3 }),
    ],
  }),
  // roofs: hands and feet, quick and light
  tops: () => ({
    bpm: 138, swing: 0.05, scale: BASANT, chords: [0, 0, 1, 0, 6, 6, 1, 0], form: 'ABAD', gain: 1,
    parts: [
      drum('kick', 0.64, ['x..x..x...x.....', 'x..x..x...x...x.'], { pump: 0.5 }), drum('clap', 0.36, '....x.......x...', { rev: 0.2 }), ...tabla(0.52), drum('ghungroo', 0.2, 'x.x.x.x.x.x.x.x.', { pan: -0.3 }), drum('hat', 0.13, 'x.xxx.xxx.xxx.xx', { min: 0.55, pan: 0.25 }), ...dhol(0.36, { on: 'BD', min: 0.45 }),
      low('bass', 0.5, ['0:0/1 3:0/1 6:0/2 10:4/1 12:0/2', '0:0/1 3:0/1 6:0/2 10:-1/1 12:0/2'], {}),
      tune('sitar', 0.5, RIFF, { on: 'AB', o: 0, rev: 0.18 }), tune('santoor', 0.4, HOOK, { on: 'BD', o: 1, rev: 0.25, pan: 0.2 }), tune('bansuri', 0.32, ANSWER, { on: 'D', o: 1, rev: 0.35, pan: -0.15 }), arp('strings', 0.24, '0.02.024.0420.24', { min: 0.5, o: 1, rev: 0.2, pan: -0.25 }),
    ],
  }),
  // the whole town out, fireworks up
  festival: () => ({
    bpm: 126, swing: 0.08, scale: KHAMAJ, chords: [0, 0, 6, 6, 3, 3, 0, 0], form: 'ADBDCD',
    parts: [
      drum('kick', 0.72, 'x...x...x...x...', { not: 'C', pump: 0.8 }), ...dhol(0.6), drum('clap', 0.36, '....x.......x...', { rev: 0.25 }), drum('open', 0.13, '..x...x...x...x.', { pan: -0.2, not: 'C' }), drum('manjira', 0.1, 'x...x...x...x...', { pan: 0.35 }),
      low('sub', 0.6, ['0:0/3 4:0/3 8:0/3 12:4/3', '0:0/3 4:0/3 8:4/3 12:0/3'], {}), pad(0.24),
      tune('shehnai', 0.32, HOOK, { on: 'AD', o: 1, rev: 0.35 }), tune('lead', 0.2, HOOK, { on: 'D', o: 1, rev: 0.3 }), tune('harmonium', 0.32, ANSWER, { on: 'BC', o: 1, rev: 0.3 }), arp('santoor', 0.2, '0.2.4.7.4.2.4.7.', { on: 'BCD', o: 1, rev: 0.35, pan: 0.3 }),
    ],
  }),
};

const made = {};
// 'walk:plaza:2:h', 'radio:gulabi:1', 'race'…
export function track(id) {
  if (!made[id]) {
    const [k, a, b, c] = id.split(':');
    made[id] = k === 'walk' ? (+b < 2 ? today(a, +b === 1, c === 'h') : walk(a, +b, c === 'h')) : k === 'radio' ? RADIO[a](+b) : OTHER[k](+a || 0);
  }
  return made[id];
}
// short phrases for a moment: scale steps, a sixteenth apart unless told otherwise
export const STINGS = {
  win: { m: '0:0/1 1:2/1 2:4/1 3:4/1 4:7/6', i: ['shehnai', 'lead'], hit: ['dhol', 'crash', 'fall'], secs: 2.6 },
  lose: { m: '0:4/2 2:3/2 4:1/2 6:0/6', i: ['sarangi'], hit: ['taiko'], secs: 2.4 },
  badge: { m: '0:4/1 1:5/1 2:7/1 3:9/3', i: ['santoor', 'glass'], hit: ['manjira'], secs: 1.2 },
};
export { BASANT };
