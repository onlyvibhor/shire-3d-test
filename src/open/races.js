// Races: both highways end to end, laps of the middle of town, the coast, the hill, a minute of drifting
// or jumping, and one over the rooftops on foot. Each has three medals, splits, and a ghost: your own
// best run, or until you have one, a pace car driving the silver time.
import * as THREE from 'three';
import { NODES } from './plan.js';
import { line } from './gps.js';
import { floorAt, collide } from './phys.js';
import { CARS, MOTO } from '../carspecs.js';
import { rideModel } from '../ridemodels.js';
import { createField, LEVELS } from './field.js';
import { createRunners, footLine } from './runners.js';
export { LEVELS };

export const RACES = [
  { id: 'rose', name: 'Rose Highway', sub: 'End to end, west to east', kind: 'drive', nodes: ['hw', 'he'], color: '#ff4f9e', cars: ['hyper', 'roadster', 'volt', 'drift', 'moto'] },
  { id: 'river', name: 'River Skyway', sub: 'Hills to the sea, over the top of town', kind: 'drive', nodes: ['hn', 'hs'], color: '#22d3e0', cars: ['hyper', 'roadster', 'volt', 'drift', 'moto'] },
  { id: 'lap', name: 'Ring of the old town', sub: 'Two laps, four roundabouts', kind: 'drive', nodes: ['plaza', 'social', 'razorpay', 'awards'], laps: 2, color: '#ffb02e', cars: ['roadster', 'volt', 'drift', 'moto', 'dune'] },
  { id: 'coast', name: 'Coast road', sub: 'The whole shoreline in one go', kind: 'drive', nodes: ['cw', 'cb', 'cp', 'cs', 'cf', 'ce'], color: '#4fd1a5', cars: ['roadster', 'hyper', 'volt', 'moto', 'dune'] },
  { id: 'hill', name: 'Hilltop climb', sub: 'Hairpins from the forest to the telescope', kind: 'drive', nodes: ['forest', 'hilltop'], color: '#8bd15a', cars: ['volt', 'roadster', 'drift', 'moto', 'dune'] },
  { id: 'neon', name: 'Neon sprint', sub: 'Art to AI to the dunes', kind: 'drive', nodes: ['art', 'ai', 'dunes'], color: '#a56bff', cars: ['roadster', 'hyper', 'volt', 'drift', 'moto'] },
  { id: 'drift', name: 'Sixty seconds sideways', sub: 'Every slide scores. Chain them.', kind: 'score', secs: 60, at: ['cb', 'cp'], goals: [1000, 2500, 5000], color: '#ff7a3c', cars: ['drift', 'roadster', 'hyper'] },
  { id: 'stunt', name: 'Stunt minute', sub: 'Air time, near misses and anything that falls over', kind: 'score', secs: 60, spot: [664, -262, 2.6], goals: [300, 900, 1800], color: '#ffd34d', cars: ['moto', 'dune', 'drift'] },
  { id: 'smash', name: 'Kabadi minute', sub: 'Boxes, carts, stalls, trees: if it breaks, it pays', kind: 'score', secs: 60, at: ['grofers', 'plaza'], goals: [800, 1700, 3200], color: '#ff9f3c', cars: ['dune', 'drift', 'volt'] },
  { id: 'tops', name: 'Rooftop run', sub: 'Over the plaza by bridge, leap and rope', kind: 'foot', node: 'plaza', color: '#ff7eb0' },
  { id: 'tops-grofers', name: 'Bazaar rooftops', sub: 'The close-packed roofs of the Grofers years', kind: 'foot', node: 'grofers', color: '#ff9f3c' },
  { id: 'tops-art', name: 'Art quarter rooftops', sub: 'The long way over the art quarter', kind: 'foot', node: 'art', color: '#ff6f61' },
];
// a rival for every part of town, once you've played its chapter: `pace` is how close to a clean run they get
const ALL_CARS = ['roadster', 'volt', 'drift', 'dune', 'hyper', 'moto'];
export const DUELS = [
  { id: 'd-grofers', chapter: 'grofers', name: 'Mirchi', nodes: ['grofers', 'plaza', 'social'], car: 'dune', paint: '#e2402f', color: '#ff9f3c', pace: 1.36, sub: 'Bazaar to the carnival' },
  { id: 'd-films', chapter: 'films', name: 'Clapper', nodes: ['films', 'razorpay', 'awards'], car: 'volt', paint: '#1f9d78', color: '#4fd1a5', pace: 1.32, sub: 'Film quarter to the Hall of Fame' },
  { id: 'd-art', chapter: 'art', name: 'Rang', nodes: ['art', 'awards', 'plaza'], car: 'drift', paint: '#f04f78', color: '#ff6f61', pace: 1.28, sub: 'Art quarter to the plaza' },
  { id: 'd-social', chapter: 'social', name: 'Chakkar', nodes: ['social', 'plaza', 'cp', 'cb'], car: 'roadster', paint: '#ffd27a', color: '#ffd34d', pace: 1.25, sub: 'The big wheel to the beach' },
  { id: 'd-razorpay', chapter: 'razorpay', name: 'Rocket', nodes: ['razorpay', 'ai', 'art'], car: 'hyper', paint: '#12b5c9', color: '#4d8bff', pace: 1.2, sub: 'Towers to the art quarter' },
  { id: 'd-ai', chapter: 'ai', name: 'Glitch', nodes: ['ai', 'dunes', 'he'], car: 'volt', paint: '#a56bff', color: '#a56bff', pace: 1.17, sub: 'The lab to the end of the highway' },
  { id: 'd-mentorship', chapter: 'mentorship', name: 'Guru', nodes: ['mentorship', 'grofers', 'fields', 'forest'], car: 'dune', paint: '#4f9b3a', color: '#8bd15a', pace: 1.14, sub: 'Through the fields to the forest' },
  { id: 'd-awards', chapter: 'awards', name: 'Taj', nodes: ['awards', 'razorpay', 'social', 'plaza'], car: 'roadster', paint: '#fbf3e4', color: '#ffcf4a', pace: 1.11, sub: 'Three sides of the old town' },
  { id: 'd-legend', chapter: 'legend', name: 'Rani', nodes: ['hw', 'he'], car: 'hyper', paint: '#e6a51e', color: '#ff4f9e', pace: 1.06, sub: 'The whole Rose Highway' },
].map((d) => ({ ...d, kind: 'drive', duel: true, cars: ALL_CARS }));
// five of them turn up for every race on the road (the quickest first)
const FIELD = 5;
const lineup = (r) => {
  const n = RACES.filter((q) => q.id !== 'smash').indexOf(r) * 2;
  const all = [...DUELS].reverse();
  return all.filter((_, k) => (k * 4 + n) % 9 < FIELD).slice(0, FIELD);
};
export const MEDALS = ['bronze', 'silver', 'gold'];
export const clockTime = (t) => (!Number.isFinite(t) ? '–' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`);
const spec = (id) => (id === 'moto' ? MOTO : CARS.find((c) => c.id === id));
export const carName = (id) => spec(id).name.replace(/^(The|A borrowed) (.)/, (m, a, c) => c.toUpperCase());

// how fast a good driver could take the line: slow enough for each bend, and no quicker than the car
// can speed up or brake between them
function pace(path) {
  const n = path.length;
  const v = path.map((p, i) => {
    const a = path[Math.max(0, i - 2)];
    const b = path[Math.min(n - 1, i + 2)];
    const turn = Math.abs(Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h))) / Math.max(1, b.s - a.s);
    return Math.min(41, Math.sqrt(11 / Math.max(turn, 1e-4)));
  });
  v[0] = 2;
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * Math.max(1.2, 8 * (1 - v[i - 1] / 46)) * (path[i].s - path[i - 1].s)));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 11 * (path[i + 1].s - path[i].s)));
  let t = 0;
  return path.map((p, i) => (t += i ? (2 * (p.s - path[i - 1].s)) / (v[i] + v[i - 1]) : 0));
}

// the arch you drive through: a scalloped Jaipur doorway in light
function archGeo() {
  const pts = [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-1, 0.5, 0)];
  const N = 5;
  // five cusps from springing to springing, rising to a point
  const at = (a) => [-Math.cos(a), 0.55 + Math.sin(a) * 0.62 + (Math.abs(a - Math.PI / 2) < 0.02 ? 0.06 : 0)];
  for (let k = 0; k < N; k++) {
    const [x0, y0] = at((k / N) * Math.PI);
    const [x1, y1] = at(((k + 1) / N) * Math.PI);
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const b = Math.sin(u * Math.PI) * 0.12;
      const mx = x0 + (x1 - x0) * u;
      const my = y0 + (y1 - y0) * u;
      const l = Math.hypot(mx, my - 0.55) || 1;
      pts.push(new THREE.Vector3(mx + (mx / l) * b, my + ((my - 0.55) / l) * b, 0));
    }
  }
  pts.push(new THREE.Vector3(1, 0.5, 0), new THREE.Vector3(1, 0, 0));
  const path = new THREE.CurvePath();
  for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > 1e-4) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
  return new THREE.TubeGeometry(path, 90, 0.022, 5);
}

export function createRaces(C, { world, state, driver, getIn, getOut, putAt, fade, sfx, fx, G }) {
  const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const arch = archGeo();
  const veil = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0);
  const gates = [0, 1].map((k) => {
    const g = new THREE.Group();
    const m = glow('#ffffff', k ? 0.35 : 0.95);
    const m2 = glow('#ffffff', k ? 0.03 : 0.09);
    const a = new THREE.Mesh(arch, m);
    const b = new THREE.Mesh(arch, m);
    b.scale.set(0.9, 0.93, 1);
    const w = new THREE.Mesh(veil, m2);
    g.add(a, b, w);
    g.visible = false;
    world.add(g);
    return { g, m, m2 };
  });
  // the foot race's marks: a ring and a column over a roof
  const spotMark = new THREE.Group();
  const sm = glow('#ff7eb0', 0.8);
  const sc = glow('#ff7eb0', 0.22);
  spotMark.add(new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.07, 6, 40).rotateX(Math.PI / 2), sm), new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 26, 28, 1, true).translate(0, 13, 0), sc));
  spotMark.visible = false;
  world.add(spotMark);

  // ---------- where each one starts ----------
  C0 = C;
  const ALL = [...RACES, ...DUELS];
  const open = (r) => !r.duel || G.save.chapters.includes(r.chapter);
  for (const r of ALL) {
    if (r.kind === 'drive') {
      r.path = line(r.nodes, !!r.laps);
      r.len = r.path.at(-1).s;
      const T = pace(r.path);
      r.T = T;
      const par = T.at(-1) * (r.laps || 1);
      r.par = par;
      // (every roundabout costs you a little more than the sums say)
      const extra = 1.6 * (r.laps ? r.nodes.length * r.laps : r.nodes.length - 2);
      r.goals = [1.42, 1.18, 1.03].map((k) => Math.round((par + extra) * k));
      r.start = r.path[r.laps ? 6 : 2];
      r.dist = r.len * (r.laps || 1);
      const N = Math.max(3, Math.round(r.len / (r.kind === 'drive' && r.len > 900 ? 190 : 110)));
      r.gates = [];
      for (let i = 1; i <= N; i++) {
        let s = (r.len * i) / N - (i === N && !r.laps ? 55 : 0);
        let p = r.path.find((q) => q.s >= s) || r.path.at(-1);
        // (never on a roundabout: there are two ways round one)
        while (p.node && p !== r.path[0]) p = r.path[r.path.indexOf(p) - 1];
        r.gates.push(p);
      }
      if (r.laps) r.gates[r.gates.length - 1] = r.path[6];
    } else if (r.kind === 'score') {
      if (r.at) {
        const L = line(r.at);
        r.start = L[4];
      } else r.start = { x: r.spot[0], z: r.spot[1], y: floorAt(r.spot[0], r.spot[1], 60, 0), h: r.spot[2] };
    } else {
      // the best line over the roofs of this quarter: a gate on every one
      const way = C.net.route(r.node, NODES[r.node], 17);
      r.foot = footLine(way.pts);
      r.gates = r.foot.p.filter((q) => q.kind === 'gate');
      r.gates[r.gates.length - 1] = r.foot.p.at(-1);
      r.start = { ...r.foot.p[0], node: way.from };
      r.par = r.foot.time;
      r.goals = [1.9, 1.4, 1.14].map((k) => Math.round(r.par * k));
      r.dist = r.foot.len;
    }
    // the sign you walk or drive up to: on the pavement by the start
    if (r.kind === 'drive' || r.at) {
      const p = r.kind === 'drive' ? r.path[r.duel ? 9 : r.laps ? 8 : 4] : line(r.at)[6];
      const o = p.half * 0.55 + 3.6;
      r.sign = { x: p.x + Math.cos(p.h) * o, z: p.z - Math.sin(p.h) * o, y: p.y };
    } else if (r.kind === 'score') r.sign = { x: r.start.x, z: r.start.z, y: r.start.y };
    else {
      // (by the stairs or the ladder nearest the start)
      const a = C.net.stairs.reduce((m, q) => (Math.hypot(q.x - r.start.x, q.z - r.start.z) - (q.steps ? 25 : 0) < Math.hypot(m.x - r.start.x, m.z - r.start.z) - (m.steps ? 25 : 0) ? q : m));
      r.sign = { x: a.x, z: a.z, y: 0 };
      const out = Math.hypot(a.x - a.n.x, a.z - a.n.z);
      r.sign.x += ((a.x - a.n.x) / out) * 3.4;
      r.sign.z += ((a.z - a.n.z) / out) * 3.4;
      r.sign.y = floorAt(r.sign.x, r.sign.z, C.ground(r.sign.x, r.sign.z) + 1.5, 0);
    }
  }
  const signs = ALL.map((r) => {
    const g = new THREE.Group();
    const m = glow(r.color, 0.9);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.06, 6, 40).rotateX(Math.PI / 2), m);
    const small = new THREE.Mesh(arch, new THREE.MeshBasicMaterial({ color: r.color, toneMapped: false }));
    small.scale.set(0.8, 1.3, 1.6);
    small.position.y = 1.5;
    const flag = new THREE.Mesh(flagGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
    flag.position.y = 1.72;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 12, 1, true).translate(0, 20, 0), glow(r.color, 0.16));
    g.add(ring, small, flag, col);
    g.position.set(r.sign.x, r.sign.y + 0.12, r.sign.z);
    world.add(g);
    return { g, small, flag, r };
  });

  // ---------- the ghost ----------
  const ghostMat = glow('#37e6ff', 0.4);
  const ghosts = new Map();
  let ghost = null; // { obj, S: samples [t, x, y, z, h, s], best }
  function ghostFor(r, carId) {
    const kind = r.kind === 'foot' ? 'foot' : spec(carId).model;
    if (!ghosts.has(kind)) {
      let o;
      if (kind === 'foot') {
        o = new THREE.Group();
        o.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.85, 4, 12).translate(0, 0.72, 0)), new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10).translate(0, 1.6, 0)));
      } else o = rideModel(kind, '#37e6ff') || new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 4).translate(0, 0.7, 0));
      o.traverse((m) => m.isMesh && ((m.material = ghostMat), (m.castShadow = m.receiveShadow = false), (m.renderOrder = 3)));
      world.add(o);
      ghosts.set(kind, o);
    }
    const o = ghosts.get(kind);
    let S = null;
    const mine = G.save.ghosts?.[r.id];
    if (mine) S = mine.map((q) => [q[0] / 10, q[1] / 10, q[2] / 10, q[3] / 10, q[4] / 100, q[5]]);
    else if (r.kind === 'drive') {
      const k = r.goals[1] / r.par;
      S = [];
      for (let l = 0; l < (r.laps || 1); l++) r.path.forEach((p, i) => i % 2 || S.push([(r.T[i] + l * r.T.at(-1)) * k, p.x, p.y, p.z, p.h, p.s + l * r.len]));
    }
    else if (r.foot) {
      const k = r.goals[1] / r.par;
      const L = r.foot;
      S = L.T.map((t, i) => {
        const s = i * 2;
        const j = Math.max(0, L.p.findIndex((q) => q.s > s) - 1);
        const a = L.p[j];
        const b = L.p[j + 1] || a;
        const u = (s - a.s) / (b.s - a.s || 1);
        const up = a.kind === 'jump' ? 4 * u * (1 - u) * 1.2 : 0;
        return [t * k, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + up, a.z + (b.z - a.z) * u, a.h, s];
      });
    }
    ghostMat.color.set(mine ? '#37e6ff' : '#ff5fb8');
    ghost = S && S.length > 3 ? { obj: o, S, mine: !!mine, k: 0, m: 0 } : null;
  }
  function ghostAt(t) {
    if (!ghost) return;
    const S = ghost.S;
    while (ghost.k < S.length - 2 && S[ghost.k + 1][0] <= t) ghost.k++;
    while (ghost.k > 0 && S[ghost.k][0] > t) ghost.k--;
    const a = S[ghost.k];
    const b = S[ghost.k + 1];
    const u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)));
    const d = Math.atan2(Math.sin(b[4] - a[4]), Math.cos(b[4] - a[4]));
    ghost.obj.position.set(a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u + 0.05, a[3] + (b[3] - a[3]) * u);
    ghost.obj.rotation.y = a[4] + d * u;
    // (out of your way when you're inside it)
    const near = Math.hypot(ghost.obj.position.x - state.pos.x, ghost.obj.position.z - state.pos.z);
    ghostMat.opacity = Math.min(0.42, Math.max(0, (near - 3) * 0.06));
    ghost.obj.visible = t < S.at(-1)[0] + 1 && ghostMat.opacity > 0.01;
  }
  // how far ahead (+) or behind (-) the ghost you are, in seconds
  function gap(t, s) {
    if (!ghost) return null;
    const S = ghost.S;
    while (ghost.m < S.length - 2 && S[ghost.m + 1][5] <= s) ghost.m++;
    while (ghost.m > 0 && S[ghost.m][5] > s) ghost.m--;
    const a = S[ghost.m];
    const b = S[ghost.m + 1];
    return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (s - a[5]) / (b[5] - a[5] || 1))) - t;
  }

  // ---------- the others ----------
  let field = null; // the race you're in: createField(…)
  let after = null; // … and the last one, its cars still rolling to a stop
  const level = () => G.save.level ?? 1;
  function gather(r) {
    // a rival on their own is as good as they were made; a field is as good as you asked for
    const who = r.duel ? [{ ...r, skill: 0.985 - (r.pace - 1.06) * 0.417 }] : lineup(r);
    if (r.foot) return void (field = createRunners(C, { r, who: who.slice(0, 4), level: level(), state, sfx }));
    field = createField(C, { r, who, car: run.car, level: r.duel ? (r.pace > 1.26 ? 0 : r.pace > 1.13 ? 1 : 2) : level(), driver, state, sfx, fx });
  }
  // away on the word: how you left the line. pedal: 0..1, the throttle as you're holding it
  function launch(dt) {
    const p = C.pedal || 0;
    if (p > 0.3) run.revs = (run.revs || 0) + dt;
    else run.revs = 0;
    const D = driver.D;
    if (!D) return;
    const idle = D.spec.idle || 0;
    const want = D.spec.electric ? 0.05 : idle + (D.spec.redline - idle) * (p * 0.72 + (p > 0.3 ? Math.sin(C.time * 31) * 0.03 : 0));
    D.rpm += (want - D.rpm) * Math.min(1, dt * (p ? 7 : 4));
    driver.eng.rpm = D.spec.electric ? D.rpm : D.rpm / D.spec.redline;
    driver.eng.load = p;
  }
  function away() {
    const D = driver.D;
    if (!D) return;
    // on it just as the lights change: everything hooks up. Sat on it since the start: it all goes up in smoke
    const t = run.revs || 0;
    if (t > 0.02 && t < 0.62) {
      run.kick = 0.6;
      D.boost = 1;
      run.start = 'perfect';
    } else if (t > 1.3) (run.bog = 0.9), (run.start = 'spin');
  }

  // ---------- a run ----------
  let run = null;
  const place = (g, p, r, gold = false) => {
    g.g.visible = !!p;
    if (!p) return;
    g.g.position.set(p.x, p.y - 0.1, p.z);
    g.g.rotation.y = p.h;
    const w = (p.half || 6.5) * 0.62 + 1.6;
    g.g.scale.set(w, 7.4, 7);
    g.m.color.set(gold ? '#ffd45e' : r.color);
    g.m2.color.copy(g.m.color);
  };
  const gateAt = (i) => {
    const r = run.r;
    const n = r.gates.length * (r.laps || 1);
    return i < n ? r.gates[i % r.gates.length] : null;
  };
  function show() {
    const r = run.r;
    if (r.kind === 'drive') {
      const n = r.gates.length * (r.laps || 1);
      place(gates[0], gateAt(run.i), r, run.i === n - 1);
      place(gates[1], gateAt(run.i + 1), r, run.i + 1 === n - 1);
    } else if (r.kind === 'foot') {
      const p = gateAt(run.i);
      spotMark.visible = !!p;
      if (p) spotMark.position.set(p.x, p.y + 0.1, p.z);
    }
  }
  function lineUp() {
    const r = run.r;
    const p = run.i ? gateAt(run.i - 1) : r.start;
    if (r.kind === 'foot') {
      putAt(p.x, p.z, [p.x + Math.sin(p.h ?? 0), p.z + Math.cos(p.h ?? 0)], p.y + 0.6);
      return;
    }
    let v = driver.S.on ? driver.car : null;
    if (!v || v.spec.id !== run.car) {
      if (v) getOut(true);
      v = C.garage.all.filter((q) => !q.driven && q.spec.id === run.car).sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z))[0] || C.garage.add(spec(run.car), p.x, p.z, p.h, p.y);
    } else getOut(true);
    // (nobody parked on the start line)
    for (const q of C.garage.all) if (q !== v && !q.driven && Math.hypot(q.x - p.x, q.z - p.z) < 6) (q.x += Math.cos(p.h) * 9), (q.z -= Math.sin(p.h) * 9);
    Object.assign(v, { x: p.x, z: p.z, y: p.y + 0.08, heading: p.h, vx: 0, vz: 0 });
    v.obj.position.set(v.x, v.y, v.z);
    putAt(p.x, p.z, null, p.y + 2);
    getIn(v, true);
    driver.repair();
    for (const c of C.traffic.cars) if (c.on && !c.rival && Math.hypot(c.x - p.x, c.z - p.z) < 40) (c.on = false), (c.y = -99);
  }
  // versus: with others on the road (a duel always is)
  function start(id, car, versus = false) {
    const r = ALL.find((q) => q.id === id);
    quit(true);
    const go = () => {
      run = { r, car: car || r.cars?.[0], t: 0, count: 3.4, i: 0, k: 0, s: 0, lap: 0, laps: [], splits: [], tape: [], tapeT: 0, score: 0, off: 0, tick: 4 };
      if (r.cars) G.save.car = run.car;
      lineUp();
      marks.length = 0;
      after?.clear();
      after = null;
      run.versus = r.kind !== 'score' && (r.duel || versus);
      if (run.versus) gather(r);
      else ghostFor(r, run.car);
      show();
      document.body.classList.add('is-racing');
      G.onRace?.('line', run);
    };
    if (fade(go) === false) go();
  }
  function clear() {
    for (const g of gates) g.g.visible = false;
    spotMark.visible = false;
    if (ghost) ghost.obj.visible = false;
    ghost = null;
    C.raceT = 0;
    driver.S.draft = 0;
    document.body.classList.remove('is-racing');
  }
  function quit(quiet = false) {
    if (!run) return false;
    const r = run.r;
    run = null;
    clear();
    field?.clear();
    field = null;
    G.onRace?.('quit', { r, quiet });
    return true;
  }
  function finish() {
    const r = run.r;
    if (field) {
      // home: the rest race on behind you
      field.me.home = run.t;
      field.cars.forEach((R) => (R.at = R.home || run.t + Math.max(0.05, (field.end - R.s) / Math.max(field.foot ? 6 : 14, R.D.u))));
      after = field;
      field = null;
    }
    if (r.duel) {
      const d = (G.save.duels[r.id] ||= {});
      const them = after.cars[0];
      const res = { r, car: run.car, duel: true, won: !them.home, time: run.t, by: them.at - run.t, first: !d.won, old: d.best, start: run.start };
      if (res.won) (d.won = true), (d.best = Math.min(d.best ?? 1e9, +run.t.toFixed(2)));
      d.tries = (d.tries || 0) + 1;
      run = null;
      clear();
      return G.onRace?.('done', res);
    }
    const res = { r, car: run.car, laps: run.laps, splits: run.splits, versus: run.versus };
    if (run.versus) {
      res.table = [...after.cars.map((R) => ({ name: R.d.name, car: field?.foot || after.foot ? null : R.d.car, color: R.d.paint, t: R.at })), { name: G.save.name || 'You', car: r.foot ? null : run.car, t: run.t, me: true }].sort((a, b) => a.t - b.t);
      res.place = res.table.findIndex((q) => q.me) + 1;
      res.level = after.level.id;
      const cup = ((G.save.cups ||= {})[r.id] ||= { place: 9, level: -1 });
      res.cupWas = { ...cup };
      if (res.place < cup.place) cup.place = res.place;
      if (res.place === 1 && res.level > cup.level) cup.level = res.level;
    }
    const old = G.save.races[r.id] || {};
    let medal = -1;
    let better;
    if (r.kind === 'score') {
      const sk = driver.skill;
      run.score += Math.round(((sk?.points || 0) * (sk?.chain || 1)) / 5) * 5;
      res.score = run.score;
      r.goals.forEach((g, i) => run.score >= g && (medal = i));
      better = !(old.best >= run.score);
      res.old = old.best;
      if (better) old.best = run.score;
    } else {
      res.time = run.t;
      r.goals.forEach((g, i) => run.t <= g && (medal = i));
      better = !(old.best <= run.t);
      res.old = old.best;
      if (better) {
        old.best = +run.t.toFixed(2);
        run.tape.push([Math.round(run.t * 10), ...where(), Math.round(run.s)]);
        (G.save.ghosts ||= {})[r.id] = run.tape;
      }
    }
    if (run.laps.length) {
      const l = Math.min(...run.laps);
      res.lap = l;
      res.lapRecord = !(old.lap <= l);
      if (res.lapRecord) old.lap = +l.toFixed(2);
    }
    res.medal = medal;
    res.was = old.medal ?? -1;
    res.better = better;
    old.medal = Math.max(res.was, medal);
    old.runs = (old.runs || 0) + 1;
    G.save.races[r.id] = old;
    run = null;
    clear();
    G.onRace?.('done', res);
  }
  // which gate, which lap: kept with the time, for winding back
  const marks = [];
  function snap() {
    if (marks.at(-1)?.i !== run.i) marks.push({ t: run.t, i: run.i, lap: run.lap, n: run.laps.length });
  }
  function wind(t) {
    if (!(t < run.t)) return;
    run.t = t;
    while (marks.length > 1 && marks.at(-1).t > t) marks.pop();
    const m = marks[0] && marks.at(-1);
    if (m && m.i < run.i) {
      Object.assign(run, { i: m.i, lap: m.lap });
      run.splits.length = m.i;
      run.laps.length = m.n;
      show();
    }
    while (run.tape.length && run.tape.at(-1)[0] > t * 10) run.tape.pop();
    run.wrong = run.missed = 0;
    field.rewindTo(t);
  }
  const where = () => {
    const h = driver.S.on ? driver.S.heading : state.heading;
    return [Math.round(state.pos.x * 10), Math.round(state.pos.y * 10), Math.round(state.pos.z * 10), Math.round(h * 100)];
  };

  function update(t, dt, paused) {
    for (const s of signs) {
      const d = Math.hypot(s.g.position.x - state.pos.x, s.g.position.z - state.pos.z);
      s.g.visible = !run && d < 420 && open(s.r);
      if (!s.g.visible) continue;
      s.small.rotation.y = s.flag.rotation.y = t * 0.9;
      s.g.children[0].scale.setScalar(1 + Math.sin(t * 3) * 0.05);
    }
    if (paused) return;
    if (after && !run) {
      if (after.cool(dt, (after.t = (after.t ?? after.me.home) + dt))) after = null;
      return;
    }
    if (!run) return;
    // winding time back winds everybody's back
    if (field && driver.S.back > 0 && !(run.count > 0)) return wind(driver.S.undo);
    const r = run.r;
    if (run.count > 0) {
      run.count -= dt;
      const n = Math.ceil(run.count);
      if (n !== run.tick) {
        run.tick = n;
        sfx('beep', { hi: n <= 0 });
        if (n <= 0) away();
        G.onRace?.('count', n);
      }
      if (run.count > 0) {
        launch(dt);
        field?.wait(dt, t);
        return void ghostAt(0);
      }
    }
    run.t += dt;
    C.raceT = run.t;
    field?.update(dt, run.t);
    if (run.kick > 0 && driver.D) (run.kick -= dt), (driver.D.u += 9 * dt);
    if (run.bog > 0 && driver.D) (run.bog -= dt), (driver.D.spin = 1), driver.D.u > 3 && (driver.D.u -= 9 * dt);
    const P = state.pos;
    if (r.kind === 'score') {
      if (run.t >= r.secs) return finish();
      if (!driver.S.on && run.t > 1) return quit();
      return;
    }
    if (r.kind === 'drive' && !driver.S.on) {
      // out of the car: ten seconds to get back in one
      run.off += dt;
      if (run.off > 10) return quit();
    } else run.off = 0;
    // how far along the line you've got
    if (r.path) {
      const n = r.path.length;
      let best = run.k;
      let bd = 1e9;
      for (let j = -10; j <= 26; j++) {
        const k = run.k + j;
        if (!r.laps && (k < 0 || k >= n)) continue;
        const p = r.path[((k % n) + n) % n];
        const d = Math.hypot(p.x - P.x, p.z - P.z);
        if (d < bd) (bd = d), (best = k);
      }
      if (bd < 40) run.k = Math.max(0, best);
      run.s = Math.floor(run.k / n) * r.len + r.path[run.k % n].s;
      const h = r.path[run.k % n].h;
      const back = driver.S.on && driver.S.v > 6 && Math.cos(driver.S.heading - h) < -0.5;
      run.wrong = back ? (run.wrong || 0) + dt : 0;
      const next = gateAt(run.i);
      const gs = next.s + Math.floor(run.i / r.gates.length) * r.len + (r.laps && run.i % r.gates.length === r.gates.length - 1 ? r.len : 0);
      run.missed = run.s > gs + 28;
    } else {
      // on foot: the nearest bit of the line, not far from where you were
      const p = r.foot.p;
      let bd = 1e9;
      let bs = run.s;
      for (let j = Math.max(0, run.k - 3); j < Math.min(p.length - 1, run.k + 9); j++) {
        const a = p[j];
        const b = p[j + 1];
        const l = b.s - a.s || 1;
        const u = Math.max(0, Math.min(1, ((P.x - a.x) * (b.x - a.x) + (P.z - a.z) * (b.z - a.z)) / (l * l)));
        const d = Math.hypot(a.x + (b.x - a.x) * u - P.x, a.z + (b.z - a.z) * u - P.z) + Math.abs(a.y + (b.y - a.y) * u - P.y) * 0.5;
        if (d < bd) (bd = d), (bs = a.s + l * u), (run.kn = j);
      }
      // (never past a gate you haven't been through)
      if (bd < 12) (run.k = run.kn), (run.s = Math.min(bs, gateAt(run.i).s));
      if (field) field.me.s = run.s;
    }
    if (field) {
      const o = field.order;
      const k = field.me.place - 1;
      const secs = (q) => (q.s - field.me.s) / Math.max(field.foot ? 5 : 9, field.me.s > q.s ? q.D.u : Math.abs(field.foot ? state.speed : driver.S.v));
      run.front = o[k - 1];
      run.back = o[k + 1];
      run.gapFront = run.front ? Math.max(0, run.front.home ? run.t - run.front.home + (field.end - field.me.s) / (field.foot ? 7 : Math.max(12, driver.S.v)) : secs(run.front)) : 0;
      run.gapBack = run.back ? Math.max(0, -secs(run.back)) : 0;
      if (r.duel) run.gap = run.front ? -run.gapFront : run.gapBack;
      if (run.place && run.place !== field.me.place && run.t > 1) (run.moved = { up: field.me.place < run.place, t: run.t });
      run.place = field.me.place;
      if (r.duel && !run.beaten && field.cars[0].home) (run.beaten = run.t), sfx('time');
      if (run.beaten && run.t - run.beaten > 12) return finish();
      snap();
    } else run.gap = gap(run.t, run.s);
    ghostAt(run.t);
    run.tapeT -= dt;
    if (run.tapeT <= 0 && run.tape.length < 2400) (run.tapeT = 0.2), run.tape.push([Math.round(run.t * 10), ...where(), Math.round(run.s)]);
    const g = gateAt(run.i);
    const d = Math.hypot(g.x - P.x, g.z - P.z);
    gates[0].m.opacity = 0.75 + Math.sin(t * 6) * 0.2;
    if (d < (r.kind === 'foot' ? 3.4 : (g.half || 6.5) + 5) && Math.abs(P.y - g.y) < (r.kind === 'foot' ? 2 : 5)) {
      run.i++;
      run.splits.push(run.t);
      if (r.laps && run.i % r.gates.length === 0) run.laps.push(run.t - run.laps.reduce((a, b) => a + b, 0)), run.lap++;
      if (run.i >= r.gates.length * (r.laps || 1)) return finish();
      sfx('collect', { n: run.i });
      G.onRace?.('gate', run);
      show();
    }
  }
  return {
    start, quit, update, signs, open,
    lineup,
    get field() {
      return field;
    },
    get after() {
      return after;
    },
    // the others, for the little map
    dots() {
      return (field || after)?.cars.map((R) => [R.x, R.z, R.d.paint, 6]) || [];
    },
    loudest: () => (field || after)?.loudest(),
    get run() {
      return run;
    },
    get held() {
      return !!run && run.count > 0;
    },
    get target() {
      return run && run.r.kind !== 'score' ? gateAt(run.i) : null;
    },
    // back to the last gate you went through
    back() {
      if (!run || run.r.kind === 'score') return false;
      const p = run.i ? gateAt(run.i - 1) : run.r.start;
      lineUp();
      if (field && !field.foot) field.me.i = Math.round(p.s / field.T.gap) + run.lap * field.T.n;
      if (run.r.foot) run.k = Math.max(0, run.r.foot.p.indexOf(p));
      if (run.r.path) run.k = Math.max(0, run.r.path.indexOf(p)) + run.lap * run.r.path.length;
      return true;
    },
    near(x, y, z, r) {
      if (run) return null;
      for (const q of ALL) if (open(q) && Math.hypot(q.sign.x - x, q.sign.z - z) < r && Math.abs(q.sign.y - y) < 3) return q;
      return null;
    },
  };
}

function flagGeo() {
  const g = new THREE.PlaneGeometry(0.72, 0.5, 6, 4).toNonIndexed();
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 6) {
    const q = i / 6;
    const v = (Math.floor(q / 6) + (q % 6)) % 2 ? 0.04 : 1;
    for (let k = 0; k < 6; k++) c.set([v, v, v], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g.translate(0, 0.42, 0);
}

// a flat, clear bit of roof on a house: { x, y, z, top } or null
export function roofOf(q) {
  const c = Math.cos(q.yaw);
  const s = Math.sin(q.yaw);
  for (const [u, v] of [[0, 0], [0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2], [0.28, 0], [-0.28, 0], [0, 0.3], [0, -0.3], [0.32, 0.25], [-0.32, 0.25], [0.32, -0.25], [-0.32, -0.25]]) {
    const x = q.x + c * u * q.w + s * v * q.d;
    const z = q.z - s * u * q.w + c * v * q.d;
    const y = floorAt(x, z, 120, 0);
    const g = C0.ground(x, z);
    if (y - g < 5 || collide(x, z, 0.9, y).hit) continue;
    if (C0.B.tops?.some((t) => Math.abs(t.y - y) < 4 && Math.hypot(t.x - x, t.z - z) < t.r + 0.8)) continue;
    let flat = true;
    for (let k = 0; k < 6; k++) if (Math.abs(floorAt(x + Math.cos(k * 1.05) * 1.7, z + Math.sin(k * 1.05) * 1.7, 120, 0) - y) > 0.3) flat = false;
    if (flat) return { x, y, z, top: y - g, house: q };
  }
  return null;
}
let C0 = null;
