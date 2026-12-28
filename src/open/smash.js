// Things that break. Boxes, drums, carts and scrap on the roads; stalls, tables and benches beside them;
// lamps and trees. Each comes apart into what it's made of, costs you a little speed, and is back in its
// place once you've gone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROADS, NODES, NODE_R, ground, rng, roadGap } from './plan.js';
import { floorAt, collide, addPost } from './phys.js';

const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
const rnd = (k = 1) => (Math.random() - 0.5) * 2 * k;
const GULAL = ['#ff3f8f', '#ffc21f', '#22c26a', '#2f8dff', '#a24bff', '#ff6a1f'];
const FRUIT = ['#ff9a1f', '#e2402f', '#ffd23e', '#7dbb3a', '#ff7a3c'];
const WOOD = ['#c98f5a', '#b57a47', '#d9a56c'];

// ---------- the things themselves: one small coloured model each ----------
const paint = (g, c) => {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const k = new THREE.Color(c);
  const a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) (a[i] = k.r), (a[i + 1] = k.g), (a[i + 2] = k.b);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
const at = (g, x, y, z, c, turn) => {
  if (turn) turn(g);
  g.translate(x, y, z);
  return paint(g, c);
};
const box = (w, h, d, x, y, z, c, turn) => at(new THREE.BoxGeometry(w, h, d), x, y, z, c, turn);
const cyl = (r0, r1, h, x, y, z, c, seg = 12, turn) => at(new THREE.CylinderGeometry(r1, r0, h, seg), x, y, z, c, turn);
const ball = (r, x, y, z, c, turn, seg = 8) => at(new THREE.SphereGeometry(r, seg, 6), x, y, z, c, turn);
const ring = (R, r, x, y, z, c, turn) => at(new THREE.TorusGeometry(R, r, 7, 14), x, y, z, c, turn);
const flat = (g) => g.rotateX(Math.PI / 2);

const MODELS = {
  crate() {
    const l = [box(0.8, 0.8, 0.8, 0, 0.45, 0, '#8a5a34')];
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const y = 0.17 + k * 0.187;
        l.push(box(0.88, 0.15, 0.05, 0, y, s * 0.42, WOOD[k % 3]), box(0.05, 0.15, 0.88, s * 0.42, y, 0, WOOD[(k + 1) % 3]));
      }
      for (const q of [-1, 1]) l.push(box(0.1, 0.9, 0.1, s * 0.4, 0.45, q * 0.4, '#a56c3e'));
    }
    for (let k = 0; k < 5; k++) l.push(box(0.9, 0.05, 0.16, 0, 0.88, -0.36 + k * 0.18, WOOD[k % 3]));
    return l;
  },
  carton: () => [box(0.72, 0.56, 0.58, 0, 0.28, 0, '#d2a06c'), box(0.735, 0.565, 0.1, 0, 0.281, 0, '#f0d9b0'), box(0.2, 0.14, 0.595, 0.18, 0.2, 0, '#ff4f9e'), box(0.05, 0.02, 0.05, 0, 0.57, 0, '#8a5a34')],
  drum: () => [cyl(0.31, 0.31, 0.92, 0, 0.46, 0, '#ffffff', 16), ring(0.31, 0.025, 0, 0.3, 0, '#d8d8d8', flat), ring(0.31, 0.025, 0, 0.62, 0, '#d8d8d8', flat), ring(0.3, 0.03, 0, 0.92, 0, '#bbbbbb', flat), ball(0.27, 0, 0.92, 0, '#ffffff', (g) => g.scale(1, 0.55, 1)), box(0.3, 0.2, 0.02, 0, 0.46, 0.31, '#fff6e4')],
  sack: () => [ball(0.36, 0, 0.3, 0, '#e8d3a8', (g) => g.scale(1, 0.86, 0.9), 10), cyl(0.25, 0.31, 0.14, 0, 0.6, 0, '#dcc393', 10), ball(0.27, 0, 0.62, 0, '#ffffff', (g) => g.scale(1, 0.75, 1), 10)],
  cone: () => [box(0.46, 0.05, 0.46, 0, 0.025, 0, '#2b2230'), cyl(0.18, 0.04, 0.7, 0, 0.4, 0, '#ff6a1f'), cyl(0.137, 0.1, 0.13, 0, 0.4, 0, '#fff4e2'), cyl(0.095, 0.065, 0.1, 0, 0.56, 0, '#fff4e2')],
  barricade() {
    const l = [];
    for (const s of [-0.75, 0.75]) l.push(box(0.09, 1.05, 0.09, s, 0.52, 0, '#4b3a55'), box(0.1, 0.07, 0.7, s, 0.04, 0, '#4b3a55'), ball(0.09, s, 1.12, 0, '#ffb02e'));
    for (const y of [0.86, 0.5]) for (let k = 0; k < 6; k++) l.push(box(0.301, 0.22, 0.07, -0.75 + k * 0.3, y, 0.05, k % 2 ? '#fff4e2' : '#ff4f9e'));
    return l;
  },
  matka() {
    const l = [];
    const pot = (x, y, z, c, k = 1) => l.push(ball(0.23 * k, x, y + 0.2 * k, z, c, (g) => g.scale(1, 0.88, 1), 10), cyl(0.1 * k, 0.13 * k, 0.09 * k, x, y + 0.42 * k, z, c, 10));
    pot(-0.24, 0, -0.14, '#c4643c');
    pot(0.24, 0, -0.14, '#b85a36');
    pot(0, 0, 0.26, '#cf7146');
    pot(0, 0.36, 0, '#c4643c', 0.92);
    return l;
  },
  tyres: () => [0.12, 0.35, 0.58].map((y, k) => ring(0.27, 0.115, k % 2 ? 0.03 : -0.02, y, 0.02, k === 1 ? '#3a3340' : '#2a2530', flat)),
  scrap() {
    const l = [];
    const r = rng(9);
    const c = ['#b8764e', '#7f8f8a', '#5f9f8c', '#8a7466', '#c9a13b', '#6b5a7a'];
    for (let k = 0; k < 7; k++) l.push(box(0.3 + r() * 0.6, 0.05 + r() * 0.3, 0.25 + r() * 0.4, rndr(r, 0.45), 0.12 + r() * 0.4, rndr(r, 0.4), c[k % 6], (g) => g.rotateY(r() * 6).rotateX((r() - 0.5) * 0.9)));
    for (let k = 0; k < 4; k++) l.push(cyl(0.05, 0.05, 1.1, rndr(r, 0.3), 0.5, rndr(r, 0.3), c[(k * 2) % 6], 7, (g) => g.rotateZ(0.7 + r()).rotateY(r() * 6)));
    l.push(ring(0.25, 0.06, 0.35, 0.36, 0.35, '#c9a13b', (g) => g.rotateX(0.5)), box(0.5, 0.42, 0.36, -0.25, 0.62, 0.05, '#3a2c4c'), box(0.38, 0.3, 0.02, -0.25, 0.63, 0.24, '#22e0ee'));
    return l;
  },
  // a cart of fruit on bicycle wheels
  thela() {
    const l = [box(2, 0.09, 1.1, 0, 0.8, 0, '#2f8f9a'), box(2.06, 0.14, 0.05, 0, 0.88, 0.55, '#ff4f9e'), box(2.06, 0.14, 0.05, 0, 0.88, -0.55, '#ff4f9e'), box(0.05, 0.14, 1.1, 1, 0.88, 0, '#ffb02e'), box(0.05, 0.14, 1.1, -1, 0.88, 0, '#ffb02e')];
    for (const x of [-0.68, 0.68]) for (const z of [-0.6, 0.6]) l.push(ring(0.34, 0.035, x, 0.37, z, '#2a2530'), cyl(0.05, 0.05, 0.1, x, 0.37, z, '#c9a13b', 8, flat), box(0.02, 0.64, 0.02, x, 0.37, z, '#c9c3cf'), box(0.64, 0.02, 0.02, x, 0.37, z, '#c9c3cf'));
    for (const x of [-0.9, 0.9]) l.push(box(0.05, 1.35, 0.05, x, 1.5, -0.45, '#8a5a34'));
    for (let k = 0; k < 6; k++) l.push(box(0.35, 0.04, 1.35, -0.875 + k * 0.35, 2.17, -0.02, k % 2 ? '#fff4e2' : '#ff7a3c', (g) => g.rotateX(0.16)));
    const r = rng(4);
    for (let q = 0; q < 4; q++) for (let k = 0; k < 9; k++) l.push(ball(0.1, -0.72 + q * 0.48 + ((k % 3) - 1) * 0.14 * (k > 5 ? 0.5 : 1), 0.92 + (k > 5 ? 0.13 : 0), (Math.floor(k / 3) - 1) * 0.2 * (k > 5 ? 0.4 : 1) + r() * 0.05, FRUIT[q], null, 6));
    return l;
  },
  // fireworks, in their box
  patakha: () => [box(0.66, 0.5, 0.5, 0, 0.25, 0, '#d92546'), box(0.67, 0.12, 0.51, 0, 0.25, 0, '#ffcf4a'), ...[-0.2, 0, 0.2].flatMap((x, k) => [cyl(0.055, 0.055, 0.34, x, 0.62, 0, GULAL[k * 2 % 6], 8), cyl(0.09, 0, 0.14, x, 0.86, 0, '#ffcf4a', 8)])],
};
const rndr = (r, k) => (r() - 0.5) * 2 * k;
// v: how fast it takes to go through one; cost: the share of your speed it keeps; r: how wide it stands
const KIND = {
  crate: { r: 0.46, h: 0.9, v: 3, cost: 0.02, pay: 25 },
  carton: { r: 0.36, h: 0.55, v: 1.2, cost: 0.004, pay: 15 },
  drum: { r: 0.32, h: 0.95, v: 3, cost: 0.02, pay: 30, tints: GULAL },
  sack: { r: 0.36, h: 0.7, v: 3, cost: 0.02, pay: 30, tints: GULAL },
  cone: { r: 0.2, h: 0.7, v: 0.6, cost: 0.002, pay: 10 },
  barricade: { r: 0.7, h: 1.1, v: 3, cost: 0.02, pay: 30 },
  matka: { r: 0.45, h: 0.8, v: 1.5, cost: 0.01, pay: 25 },
  tyres: { r: 0.38, h: 0.7, v: 3, cost: 0.035, pay: 20 },
  scrap: { r: 0.72, h: 0.8, v: 5, cost: 0.05, pay: 40 },
  thela: { r: 0.85, h: 1, v: 5, cost: 0.06, pay: 60 },
  patakha: { r: 0.38, h: 0.7, v: 1.5, cost: 0.01, pay: 60 },
  // (these are part of the city: site.js breakable)
  stall: { cost: 0.1, pay: 80 },
  machine: { cost: 0.16, pay: 70 },
  table: { cost: 0.025, pay: 25 },
  bench: { cost: 0.07, pay: 30 },
};

export function createSmash(C, scene, fx, say) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  mat.userData.looked = true;
  const mesh = (geo, n, shadow, name) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    m.count = 0;
    m.visible = false;
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.userData.noCull = true;
    m.name = name;
    scene.add(m);
    return m;
  };

  // ---------- what flies ----------
  // a few plain shapes stretched into planks, shards, fruit, cloth…; the oldest make way for the newest
  const SHAPES = {
    box: [mergeGeometries([box(1, 1, 1, 0, 0, 0, '#ffffff')]), 260],
    ball: [mergeGeometries([ball(0.5, 0, 0, 0, '#ffffff', null, 7)]), 120],
    ring: [mergeGeometries([ring(0.42, 0.13, 0, 0, 0, '#ffffff')]), 24],
    cone: [mergeGeometries(MODELS.cone().map((g) => g.translate(0, -0.25, 0))), 24],
    drum: [mergeGeometries(MODELS.drum().slice(0, 4).map((g) => g.translate(0, -0.46, 0))), 20],
  };
  const pools = {};
  for (const [k, [geo, n]] of Object.entries(SHAPES)) {
    const m = mesh(geo, n, true, `bits-${k}`);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pools[k] = { m, n, next: 0, live: 0, P: Array.from({ length: n }, () => ({ on: false, q: new THREE.Quaternion(), s: new THREE.Vector3(), ax: new THREE.Vector3() })) };
  }
  const tint = new THREE.Color();
  function bit(shape, x, y, z, sx, sy, sz, color, vx, vy, vz, life = 9) {
    const L = pools[shape];
    const i = L.next;
    L.next = (i + 1) % L.n;
    const p = L.P[i];
    Object.assign(p, { on: true, x, y, z, vx, vy, vz, t: 0, life: life * (0.8 + Math.random() * 0.4), low: Math.min(sx, sy, sz) * (shape === 'box' ? 0.5 : shape === 'ball' ? 0.5 : shape === 'ring' ? 0.13 : 0.24), g: null, look: 0, w: 5 + Math.random() * 9, rest: false, round: shape === 'ball', wide: Math.max(sx, sy, sz) });
    p.s.set(sx, sy, sz);
    p.q.setFromEuler(eul.set(rnd(3), rnd(3), rnd(3)));
    p.ax.set(rnd(), rnd(), rnd()).normalize();
    L.m.setColorAt(i, tint.set(color));
    L.m.instanceColor.needsUpdate = true;
    L.live = Math.max(L.live, i + 1);
    return p;
  }
  const eul = new THREE.Euler();
  const dq = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const UPV = new THREE.Vector3(0, 1, 0);
  let frame = 0;
  function fly(dt, car) {
    frame++;
    for (const L of Object.values(pools)) {
      if (!L.live) continue;
      let top = 0;
      for (let i = 0; i < L.live; i++) {
        const p = L.P[i];
        if (!p.on) continue;
        p.t += dt;
        if (p.t > p.life) {
          p.on = false;
          L.m.setMatrixAt(i, m4.makeScale(0, 0, 0));
          continue;
        }
        top = i + 1;
        // (a wheel through what's lying about sends it off again)
        if (car && p.rest && Math.abs(p.x - car.x) < 1.3 && Math.abs(p.z - car.z) < 1.3 && Math.abs(p.y - car.y) < 1 && car.v > 4) {
          p.rest = false;
          p.vx = car.vx * (0.5 + Math.random() * 0.5) + rnd(2);
          p.vz = car.vz * (0.5 + Math.random() * 0.5) + rnd(2);
          p.vy = 1 + Math.random() * Math.min(4, car.v * 0.15);
          p.w = 6 + Math.random() * 8;
        }
        if (!p.rest) {
          p.vy -= 17 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (p.g === null || (frame + i) % 5 === 0) p.g = floorAt(p.x, p.z, p.y + 0.4, 0.3);
          dq.setFromAxisAngle(p.ax, p.w * dt);
          p.q.premultiply(dq);
          if (p.y < p.g + p.low) {
            p.y = p.g + p.low;
            // wood and tin don't bounce much; fruit rolls on
            const soft = p.round ? 0.38 : 0.2;
            if (p.vy < -2.2) p.vy *= -soft;
            else p.vy = 0;
            const k = Math.exp(-dt * (p.round ? 1.6 : 7));
            p.vx *= k * (p.vy ? 0.75 : 1);
            p.vz *= k * (p.vy ? 0.75 : 1);
            p.w *= p.round ? 0.96 : 0.6;
            if (!p.vy && Math.hypot(p.vx, p.vz) < 0.35) {
              p.rest = true;
              if (!p.round) lie(p);
            }
          }
        }
        const f = Math.min(1, (p.life - p.t) * 1.6);
        L.m.setMatrixAt(i, m4.compose(pos.set(p.x, p.y, p.z), p.q, scl.copy(p.s).multiplyScalar(f)));
      }
      L.live = top;
      L.m.count = top;
      L.m.visible = top > 0;
      L.m.instanceMatrix.needsUpdate = true;
    }
  }
  // down on its broadest side
  const thin = new THREE.Vector3();
  function lie(p) {
    const { x, y, z } = p.s;
    thin.set(x <= y && x <= z ? 1 : 0, 0, 0);
    if (!thin.x) thin.set(0, y <= z ? 1 : 0, y <= z ? 0 : 1);
    thin.applyQuaternion(p.q);
    if (thin.y < 0) thin.negate();
    p.q.premultiply(dq.setFromUnitVectors(thin, UPV));
  }

  // ---------- coming apart ----------
  // o: { x, y, z } what's hit; (vx, vz): the way it's sent; every piece leaves near it and goes roughly along
  function shower(n, o, vx, vz, make, { up = 3.2, spread = 2.6, wide = 0.5, h = 0.8 } = {}) {
    for (let i = 0; i < n; i++) {
      const k = 0.35 + Math.random() * 0.75;
      const [shape, sx, sy, sz, c, life] = make(i);
      bit(shape, o.x + rnd(wide), o.y + 0.15 + Math.random() * h, o.z + rnd(wide), sx, sy, sz, c, vx * k + rnd(spread), 0.8 + Math.random() * up, vz * k + rnd(spread), life);
    }
  }
  const planks = (n, o, vx, vz, c = WOOD, L = 0.8, more) => shower(n, o, vx, vz, () => ['box', L * (0.5 + Math.random() * 0.6), 0.04, 0.1 + Math.random() * 0.07, pick(c)], more);
  const PARTS = {
    crate(o, vx, vz) {
      planks(11, o, vx, vz);
      const c = pick(FRUIT);
      if (o.full) shower(7, o, vx, vz, () => ['ball', 0.17, 0.17, 0.17, c, 12]);
      say('wood', 0.8, o);
    },
    carton(o, vx, vz) {
      shower(5, o, vx * 0.9, vz * 0.9, (i) => ['box', 0.6, 0.02, 0.45, i % 2 ? '#d2a06c' : '#c08d58']);
      shower(4, o, vx, vz, () => ['box', 0.13, 0.09, 0.13, pick(GULAL)]);
      say('carton', 0.7, o);
    },
    drum(o, vx, vz) {
      bit('drum', o.x, o.y + 0.5, o.z, 1, 1, 1, o.tint, vx * 0.9, 2.5 + Math.random() * 2, vz * 0.9, 12);
      cloud(o, vx, vz, o.tint, 1.2);
      say('tin', 0.9, o);
    },
    sack(o, vx, vz) {
      shower(4, o, vx, vz, () => ['box', 0.4, 0.03, 0.3, '#e8d3a8']);
      cloud(o, vx, vz, o.tint, 1.5);
      say('thump', 0.8, o);
    },
    cone(o, vx, vz) {
      bit('cone', o.x, o.y + 0.35, o.z, 1, 1, 1, '#ffffff', vx * 0.85 + rnd(1.5), 2 + Math.random() * 2.5, vz * 0.85 + rnd(1.5), 12);
      say('carton', 0.5, o);
    },
    barricade(o, vx, vz) {
      shower(8, o, vx, vz, (i) => ['box', 0.5 + Math.random() * 0.3, 0.2, 0.06, i % 2 ? '#fff4e2' : '#ff4f9e']);
      shower(2, o, vx, vz, () => ['box', 0.09, 1, 0.09, '#4b3a55']);
      say('wood', 0.8, o);
    },
    matka(o, vx, vz) {
      shower(18, o, vx * 0.7, vz * 0.7, () => ['box', 0.1 + Math.random() * 0.16, 0.03, 0.1 + Math.random() * 0.12, pick(['#c4643c', '#b85a36', '#cf7146'])], { up: 2.6 });
      fx?.puff(o.x, o.y + 0.4, o.z, '#d98a5c', 5, 1, vx, vz);
      say('pots', 0.9, o);
    },
    tyres(o, vx, vz) {
      for (let k = 0; k < 3; k++) bit('ring', o.x + rnd(0.2), o.y + 0.2 + k * 0.23, o.z + rnd(0.2), 0.9, 0.9, 0.9, '#2f2a35', vx * (0.6 + k * 0.2) + rnd(2), 1.5 + k, vz * (0.6 + k * 0.2) + rnd(2), 12);
      say('thump', 0.7, o);
    },
    scrap(o, vx, vz) {
      const c = ['#b8764e', '#7f8f8a', '#5f9f8c', '#c9a13b', '#6b5a7a', '#22e0ee'];
      shower(13, o, vx, vz, () => ['box', 0.15 + Math.random() * 0.5, 0.05 + Math.random() * 0.14, 0.12 + Math.random() * 0.3, pick(c)]);
      shower(1, o, vx, vz, () => ['ring', 0.6, 0.6, 0.6, '#c9a13b']);
      fx?.sparks(o.x, o.y + 0.5, o.z, 18, { x: vx, z: vz });
      say('tin', 1, o);
    },
    thela(o, vx, vz) {
      planks(9, o, vx, vz, ['#2f8f9a', '#ff4f9e', '#ffb02e', '#c98f5a'], 1.1);
      for (let k = 0; k < 3; k++) bit('ring', o.x + rnd(0.6), o.y + 0.5, o.z + rnd(0.6), 0.85, 0.85, 0.3, '#2a2530', vx * 0.8 + rnd(3), 2 + Math.random() * 2, vz * 0.8 + rnd(3), 12);
      shower(22, o, vx * 0.9, vz * 0.9, () => ['ball', 0.19, 0.19, 0.19, pick(FRUIT), 13], { up: 4.5, spread: 3.4, wide: 0.8 });
      shower(3, o, vx * 0.5, vz * 0.5, (i) => ['box', 0.7, 0.03, 0.9, i % 2 ? '#fff4e2' : '#ff7a3c'], { up: 5, h: 1.8 });
      say('wood', 1, o);
    },
    patakha(o, vx, vz) {
      shower(5, o, vx, vz, () => ['box', 0.35, 0.03, 0.3, pick(['#d92546', '#ffcf4a'])]);
      fx?.puff(o.x, o.y + 0.5, o.z, '#fff0c8', 8, 1.6, vx * 0.3, vz * 0.3);
      for (let k = 0; k < 3; k++) wait.push([0.05 + k * 0.17, () => (C.confetti(o.x + rnd(2 + k), o.z + rnd(2 + k), pick(GULAL), 34, o.y + 1.5 + k * 1.6), fx?.sparks(o.x + rnd(k), o.y + 1 + k * 1.4, o.z + rnd(k), 22, { x: 0, z: 0 }), say('bang', 1 - k * 0.2, o))]);
      // … and it sets off whatever is next to it
      wait.push([0.12, () => blast(o.x, o.y, o.z, 4.5)]);
    },
    stall(o, vx, vz) {
      planks(12, o, vx, vz, ['#e8907c', '#fff1dc', '#d9785f', '#4b3a55'], 1.2, { wide: 1.2, h: 1.6 });
      shower(6, o, vx * 0.6, vz * 0.6, (i) => ['box', 0.56, 0.03, 1.1, i % 2 ? '#fff4e2' : o.cloth || '#ff5f8a'], { up: 5.5, wide: 1.2, h: 2.4 });
      shower(16, o, vx, vz, () => ['ball', 0.15, 0.13, 0.15, pick(['#d8a54a', '#c07a50', '#ff9a1f', '#8a5a34']), 12], { up: 4.5, spread: 3.5, wide: 1 });
      fx?.puff(o.x, o.y + 1, o.z, '#ffe6c8', 8, 1.5, vx * 0.4, vz * 0.4);
      fx?.sparks(o.x, o.y + 2.2, o.z, 14, { x: vx, z: vz });
      say('wood', 1.1, o);
      say('pots', 0.7, o);
    },
    machine(o, vx, vz) {
      shower(4, o, vx, vz, () => ['box', 0.9, 0.06, 0.8, '#3a2c4c'], { h: 1.8 });
      shower(20, o, vx, vz, () => ['box', 0.12, 0.22, 0.12, pick(['#ff4f9e', '#22e0ee', '#ffb02e', '#a56bff', '#4dffb0']), 12], { up: 4.5, spread: 3.2, h: 1.6 });
      fx?.sparks(o.x, o.y + 1.2, o.z, 30, { x: vx, z: vz });
      say('tin', 1.1, o);
      say('pots', 0.6, o);
    },
    table(o, vx, vz) {
      planks(6, o, vx, vz, ['#fff1dc', '#d9785f'], 0.7);
      if (o.cloth) shower(4, o, vx * 0.5, vz * 0.5, () => ['box', 0.9, 0.03, 0.9, o.cloth], { up: 5, h: 2.2 });
      say('wood', 0.6, o);
    },
    bench(o, vx, vz) {
      shower(8, o, vx * 0.7, vz * 0.7, () => ['box', 0.2 + Math.random() * 0.45, 0.12, 0.2 + Math.random() * 0.25, pick(['#f3cdb8', '#c67865'])], { up: 2, wide: 0.9, h: 0.4 });
      fx?.puff(o.x, o.y + 0.4, o.z, '#e8c4b0', 5, 1.1, vx * 0.3, vz * 0.3);
      say('thump', 0.9, o);
    },
  };
  // gulal: a sackful of colour in the air
  function cloud(o, vx, vz, c, k) {
    fx?.puff(o.x, o.y + 0.6, o.z, c, 16 * k, 2.4, vx * 0.55, vz * 0.55);
  }
  const wait = [];
  const gone = [];
  // take it down. by: who (null for you). Returns what it costs them.
  function hit(o, vx, vz, by = null) {
    if (o.broken) return 0;
    const K = KIND[o.kind];
    o.broken = true;
    o.at = C.time;
    for (const s of o.solids) s.on = false;
    if (o.parts) C.B.hide(o, true);
    else dirty = true;
    gone.push(o);
    const sp = Math.hypot(vx, vz) || 1;
    const k = Math.min(1, 17 / sp); // (nothing leaves faster than you can follow)
    PARTS[o.kind](o, vx * k, vz * k);
    if (o.npcs?.length || sp > 9) C.people?.scare(o.x, o.y, o.z, o.r + 5, vx, vz);
    // (the rest of a pile comes down with it)
    if (o.pile) for (const q of o.pile) if (!q.broken && Math.hypot(q.x - o.x, q.z - o.z) < 1.5) wait.push([0.03 + Math.random() * 0.12, () => hit(q, vx * (0.4 + Math.random() * 0.4), vz * (0.4 + Math.random() * 0.4), by)]);
    if (!by) on.smash?.(o.kind, K.pay);
    return K.cost;
  }
  function blast(x, y, z, R) {
    for (const o of around(x, z)) {
      const d = Math.hypot(o.x - x, o.z - z);
      if (!o.broken && d < R + o.r && Math.abs(o.y - y) < 2.5) hit(o, ((o.x - x) / (d || 1)) * 8, ((o.z - z) / (d || 1)) * 8);
    }
  }

  // ---------- what's out on the roads ----------
  const items = [];
  const cells = new Map();
  const cellOf = (x, z) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
  const file = (o) => {
    const k = cellOf(o.x, o.z);
    (cells.get(k) || cells.set(k, []).get(k)).push(o);
  };
  function* around(x, z) {
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) yield* cells.get(cellOf(x + i * 40, z + j * 40)) || [];
  }
  for (const T of C.breakables || []) file(T);
  const r = rng(41);
  function put(kind, x, z, y, { yaw = r() * 6.3, up = 0, pile = null, k = 1 } = {}) {
    const K = KIND[kind];
    const o = { kind, x, z, y: y + up, yaw, r: K.r, k, v: K.v, solids: [], pile, tint: K.tints ? pick(K.tints, r) : '#ffffff', full: r() < 0.55 };
    const w = addPost(x, z, K.r * k, y + up - 0.1, y + up + K.h * k);
    w.item = o;
    o.solids.push(w);
    pile?.push(o);
    items.push(o);
    file(o);
    return o;
  }
  const level = (x, z, y) => {
    const h = floorAt(x, z, y + 1, 0.3);
    return Math.abs(h - y) < 0.4 && !collide(x, z, 0.7, h, 1.5).hit ? h : null;
  };
  // a heap: three deep, two on top of those, one on top of that
  function heap(x, z, y, yaw, kinds, wide = 3) {
    const pile = [];
    const s = 0.94;
    for (let l = 0; l < wide; l++) for (let i = 0; i < wide - l; i++) {
      const o = (i - (wide - l - 1) / 2) * s;
      put(pick(kinds, r), x + Math.cos(yaw) * o, z - Math.sin(yaw) * o, y, { up: l * 0.9, yaw: yaw + (r() - 0.5) * 0.3, pile });
    }
  }
  const quiet = (x, z) => Object.values(NODES).every(([a, b]) => Math.hypot(a - x, b - z) > NODE_R + 9);
  for (const rd of ROADS) {
    if (rd.slip || rd.ring) continue;
    const big = rd.half > 9;
    const mid = rd.half > 6;
    // clear of the lanes: the line down the middle, and hard by the edge
    const edge = rd.half - (big ? 1 : 0.75);
    let i = 10 + Math.floor(r() * 6);
    while (i < rd.s.length - 9) {
      const p = rd.s[i];
      const side = r() < 0.5 ? 1 : -1;
      const spot = (along, off) => {
        const q = rd.s[Math.max(0, Math.min(rd.s.length - 1, i + Math.floor(along / 3)))];
        const a = along - Math.floor(along / 3) * 3;
        const x = q.x + q.tx * a - q.tz * off;
        const z = q.z + q.tz * a + q.tx * off;
        const y = level(x, z, q.y + 0.06);
        return y === null ? null : [x, z, y, Math.atan2(q.tx, q.tz)];
      };
      const lay = (kind, along, off, o = {}) => {
        const s = spot(along, off);
        if (s && quiet(s[0], s[1])) put(kind, s[0], s[1], s[2], { yaw: s[3] + (r() - 0.5) * 0.5, ...o });
      };
      if (quiet(p.x, p.z)) {
        const w = r();
        if (mid && w < 0.2) for (let k = 0; k < 4; k++) lay('cone', k * 3, 0);
        else if (w < 0.36) for (let k = 0, n = 2 + Math.floor(r() * 3); k < n; k++) lay(pick(['carton', 'carton', 'crate'], r), k * 1.05, edge * side);
        else if (w < 0.48) for (let k = 0; k < 3; k++) lay(pick(['drum', 'sack'], r), k * 0.95, edge * side);
        else if (w < 0.58) lay('matka', 0, edge * side), lay('matka', 1.2, edge * side);
        else if (w < 0.68) lay('tyres', 0, edge * side), lay('tyres', 1, edge * side), lay('cone', 3.4, edge * side);
        else if (w < 0.78) {
          if (mid) lay('barricade', 0, edge * side - side * 0.1, { yaw: Math.atan2(p.tx, p.tz) }), lay('cone', -2.5, edge * side), lay('cone', 3, edge * side), lay('drum', 5, edge * side);
          else lay('crate', 0, edge * side);
        } else if (w < 0.87) lay('scrap', 0, (edge - (mid ? 0.1 : -0.2)) * side);
        else if (w < 0.94 && mid) lay('thela', 0, (edge + 0.05) * side, { yaw: Math.atan2(p.tx, p.tz) + Math.PI / 2 });
        else lay('crate', 0, edge * side), lay('patakha', 1.1, edge * side), lay('crate', 2.2, edge * side);
      }
      i += Math.round((big ? 15 : 10) + r() * 9);
    }
  }
  // out in the open: walls of boxes to drive through, off the roads and away from everything
  let heaps = 0;
  for (let i = 0; i < 2600 && heaps < 46; i++) {
    const n = pick(['dunes', 'fields', 'farms', 'forest', 'cb', 'cp', 'cf', 'ce', 'he', 'hw', 'social', 'grofers'], r);
    const a = r() * 6.3;
    const d = 34 + r() * 130;
    const x = NODES[n][0] + Math.cos(a) * d;
    const z = NODES[n][1] + Math.sin(a) * d;
    const y = ground(x, z);
    const gap = roadGap(x, z, 60);
    if (y < 0.3 || gap < 3 || gap > 40 || C.claims.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 5)) continue;
    const yaw = r() * 6.3;
    let ok = true;
    for (const e of [-2.4, 0, 2.4]) {
      const px = x + Math.cos(yaw) * e;
      const pz = z - Math.sin(yaw) * e;
      if (Math.abs(ground(px, pz) - y) > 0.3 || floorAt(px, pz, y + 2, 0) > ground(px, pz) + 0.1 || collide(px, pz, 1.6, y, 3).hit) ok = false;
    }
    if (!ok) continue;
    heap(x, z, y, yaw, i % 3 === 0 ? ['drum', 'drum', 'crate'] : i % 3 === 1 ? ['crate', 'crate', 'carton'] : ['crate', 'crate', 'crate', 'patakha'], 3 + (i % 2) + (i % 5 === 0 ? 1 : 0));
    heaps++;
  }

  const CAP = 150;
  const REACH = 125;
  const stock = {};
  for (const [k, make] of Object.entries(MODELS)) stock[k] = mesh(mergeGeometries(make()), CAP, true, `prop-${k}`);
  let dirty = true;
  const seen = { x: 1e9, z: 1e9 };
  // which of them to draw: the nearest, looked up afresh as you move on
  function show(P) {
    if (!dirty && Math.hypot(P.x - seen.x, P.z - seen.z) < 12) return;
    dirty = false;
    seen.x = P.x;
    seen.z = P.z;
    const n = {};
    const near = [];
    for (const o of items) {
      if (o.broken) continue;
      const d = Math.max(Math.abs(o.x - P.x), Math.abs(o.z - P.z));
      if (d < REACH) near.push([d, o]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, o] of near) {
      const m = stock[o.kind];
      const i = n[o.kind] || 0;
      if (i >= CAP) continue;
      n[o.kind] = i + 1;
      m.setMatrixAt(i, m4.compose(pos.set(o.x, o.y, o.z), dq.setFromAxisAngle(UPV, o.yaw), scl.setScalar(o.k)));
      m.setColorAt(i, tint.set(o.tint));
    }
    for (const [k, m] of Object.entries(stock)) {
      m.count = n[k] || 0;
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }

  const on = { smash: null };
  let slow = 0;
  return {
    on, items, hit, blast, bit, shower, planks, KIND,
    get bits() {
      return Object.values(pools).reduce((s, L) => s + L.P.filter((p) => p.on).length, 0);
    },
    // a car (or anything) going through here at (vx, vz): what it breaks without having bumped into it
    sweep(x, y, z, R, vx, vz, by) {
      const v = Math.hypot(vx, vz);
      for (const o of around(x, z)) if (!o.broken && v > o.v && Math.abs(o.y - y) < 1.6 && Math.hypot(o.x - x, o.z - z) < R + o.r * 0.7) hit(o, vx, vz, by);
    },
    // glass, lights and trim off a car
    trim(x, y, z, vx, vz, v, color = '#d8dbe2') {
      shower(Math.min(14, Math.round(v * 0.6)), { x, y: y + 0.2, z }, vx * 0.6, vz * 0.6, (i) => (i % 3 ? ['box', 0.06 + Math.random() * 0.07, 0.02, 0.05 + Math.random() * 0.08, '#cfe9f5', 6] : ['box', 0.16 + Math.random() * 0.25, 0.03, 0.1, i % 2 ? color : '#2b2530', 9]), { up: 2.6, wide: 0.4, h: 0.5 });
    },
    update(dt, P, car) {
      for (let i = wait.length - 1; i >= 0; i--) if ((wait[i][0] -= dt) <= 0) wait.splice(i, 1)[0][1]();
      fly(dt, car);
      show(P);
      // back where they were, once there's nobody to see it
      if ((slow -= dt) < 0) {
        slow = 1;
        for (let i = gone.length - 1; i >= 0; i--) {
          const o = gone[i];
          if (C.time - o.at < 30 || Math.hypot(o.x - P.x, o.z - P.z) < 140) continue;
          o.broken = false;
          for (const s of o.solids) s.on = true;
          if (o.parts) C.B.hide(o, false);
          dirty = true;
          gone.splice(i, 1);
        }
      }
    },
  };
}
