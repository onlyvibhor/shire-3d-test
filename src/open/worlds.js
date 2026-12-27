// The four looks of the open city, and which district wears which. Amer: painted ivory and mirror work.
// Nahargarh: ochre lime plaster, frescoed rooms, a rampart. Cyberpunk: near-black, wired and lit.
// Solarpunk: white earthen ribs, timber, glass and things growing. The rose stone runs through all of it.
import * as THREE from 'three';
import { M, tint, matt, metal, stone, neon } from './build.js';

const OF = { plaza: 'amer', awards: 'amer', grofers: 'nahar', art: 'nahar', razorpay: 'cyber', ai: 'cyber', social: 'cyber', mentorship: 'solar', films: 'solar' };
export const worldOf = (key) => OF[key] || 'amer';

// walls: [tile, colour, strength] three to a district; kit: what the carved stone is multiplied by; lights: the
// lines of light; tone: the walls round the roofs; ground: paving
const LOOK = {
  plaza: { walls: [['amer', '#ffffff', 1.12], ['wall', '#ffe9dc', 1.32], ['amer', '#ffdfd2', 1.12]] },
  awards: { walls: [['amer', '#fff2d6', 1.12], ['amer', '#ffffff', 1.12], ['wall', '#ffe0a8', 1.32]] },
  grofers: { walls: [['nahar', '#ffffff', 1.12], ['nahar', '#ffe0c0', 1.1], ['wall', '#ffc08a', 1.3]] },
  art: { walls: [['nahar', '#ffd8d2', 1.12], ['wall', '#ffd0e0', 1.3], ['nahar', '#e8f0e4', 1.1]] },
  razorpay: { walls: [['cyber', '#dfe6ff', 1.25], ['cyber', '#ffffff', 1.25], ['cyber', '#ccd8ff', 1.2]] },
  ai: { walls: [['cyber', '#e6d4ff', 1.25], ['cyber', '#cfe6ff', 1.25], ['cyber', '#ffffff', 1.2]] },
  social: { walls: [['cyber', '#ffd0ea', 1.35], ['wall', '#ff9fc4', 1.1], ['cyber', '#ffe0d8', 1.35]] },
  mentorship: { walls: [['solar', '#ffffff', 1.1], ['solar', '#fff0dc', 1.1], ['solar', '#eef6e4', 1.08]] },
  films: { walls: [['solar', '#ffffff', 1.1], ['solar', '#e6f4f0', 1.1], ['wall', '#ffe0cc', 1.35]] },
};
const BASE = {
  amer: {
    kit: [1.16, 1.42, 1.32], verdi: ['verdi', '#fff0d0', 1.35], shops: ['shops', '#ffeccc', 1.38], pale: '#ffeed2', deep: '#c98d58', stone: '#e8bd84', tone: '#eac48e', foot: '#a8573c', panel: '#c9564a',
    floor: '#fbe8cc', paving: '#efcda2', walk: '#efc79c', lights: ['#ffc24d', '#ff8a5c', '#ffd98a', '#ffb02e', '#ff9fb4'], metal: '#d8a54a', quiet: true,
  },
  nahar: {
    kit: [1.2, 1.36, 0.92], verdi: ['verdi', '#ffe6b0', 1.35], shops: ['shops', '#ffd9a0', 1.34], pale: '#ffe9bf', deep: '#a5683c', stone: '#dba45a', tone: '#e0ac58', foot: '#9a5636', panel: '#b8553a',
    floor: '#d98a62', paving: '#e2b47c', walk: '#e0b07e', lights: ['#ff9a3c', '#ffc24d', '#ff7a4a', '#5fb8a0', '#ffb02e'], metal: '#b9824a', quiet: true,
  },
  cyber: {
    kit: [0.27, 0.42, 1.25], verdi: ['cyber', '#bff0ff', 1.3], shops: ['cyshop', '#ffffff', 1.35], pale: '#6f6a9a', deep: '#2b2745', stone: '#4a4570', tone: '#46406c', foot: '#241f3a', panel: '#2c2a50',
    floor: '#3a3658', paving: '#575278', walk: '#6a6488', lights: ['#ff2fa8', '#19e6ff', '#a06bff', '#ff2fa8', '#19e6ff'], metal: '#7f86a8', quiet: false,
  },
  solar: {
    kit: [1.28, 1.75, 1.75], verdi: ['solar', '#e4f0dc', 1.1], shops: ['solar', '#ffffff', 1.1], pale: '#fff6e6', deep: '#c49a6c', stone: '#f0dcc0', tone: '#f4e8d2', foot: '#b98a5a', panel: '#7fae6a',
    floor: '#e8c79a', paving: '#ecdcbc', walk: '#eddcc0', lights: ['#ffe08a', '#9be86a', '#6fe0b0', '#ffd23c', '#b8f08a'], metal: '#c9a26a', quiet: true,
  },
};
const cache = {};
export function worldFor(key) {
  if (cache[key]) return cache[key];
  const name = worldOf(key);
  const b = BASE[name];
  return (cache[key] = { name, ...b, ...LOOK[key], hue: new THREE.Color(...b.kit) });
}
const made = ([tile, c, k]) => tint(M[tile], c, k);
// what a block of houses is built from there
const skins = {};
export function skin(key) {
  if (skins[key]) return skins[key];
  const w = worldFor(key);
  return (skins[key] = { roses: w.walls.map(made), verdi: made(w.verdi), shops: made(w.shops), pale: stone(w.pale), deep: stone(w.deep), stone: stone(w.stone) });
}
// colours for things in the street: the ground's paving
export const pavingOf = (key) => (key ? worldFor(key).paving : '#f0c3ad');
export const walkOf = (key) => (key ? worldFor(key).walk : '#eab59f');

// ---------- the insides of rooms ----------
// a sheet of one of the tiles that carry their own layout: `tw` by `th` metres to a repeat
export function sheet(B, mat, w, h, x, y, z, F, { yaw = 0, pitch = 0, tw = 2, th = 2, v0 = 0 }) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  const n = w / tw;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * n, (uv.getY(i) * h) / th + v0);
  if (pitch) g.rotateX(pitch);
  g.rotateY(yaw);
  g.translate(x, y, z);
  B.put(mat, g, F, true);
}
const INSIDE = {
  // mirror palace: glass set in gilt over a painted dado, a ceiling of the same, chequered marble underfoot
  mirror: { wall: ['sheesh', 2, 2], from: 1.2, dado: ['fresco', 5, 4.2], ceil: ['sheesh', 2, 2], floor: ['#fff6e6', '#c98d58'], beam: null, lamp: '#ffd08a' },
  // the painted suites: flowers on the walls, red floors, white ribs overhead
  painted: { wall: ['fresco', 5, 4.2], from: 0, ceil: null, floor: ['#b9583c', '#a64c34'], beam: '#fff0d2', lamp: '#ffb765' },
  court: { wall: ['fresco', 5, 4.2], from: 0, ceil: ['sheesh', 2, 2], floor: ['#fff6e6', '#e8a08f'], beam: null, lamp: '#ffd08a' },
  // the wired room: black panels between lines of light, a grid underfoot
  wired: { panels: true, ceil: null, floor: ['#1d1a30', '#262244'], beam: '#2b2745', lamp: '#19e6ff' },
  // the greenhouse room: timber, moss, a roof of beams with things hanging from it
  grown: { wall: ['slats', 4, 4], from: 0, ceil: null, floor: ['#e0b884', '#d4a870'], beam: '#c9945a', lamp: '#ffe2a0' },
};
const ROOM = { plaza: 'court', awards: 'mirror', grofers: 'painted', art: 'painted', razorpay: 'wired', ai: 'wired', social: 'wired', mentorship: 'grown', films: 'grown' };

// line a room: w by d inside its walls (their middle line), h high, floor at y. `gaps(k)`: doorways in the
// wall towards +z, -z, +x, -x as [from, to, height] along it from its middle.
export function lineRoom(s, key, w, d, y, h, gaps, i = 0) {
  const B = s.B;
  const W = worldFor(key);
  const I = INSIDE[ROOM[key] || 'court'];
  const t = 0.2;
  const iw = w / 2 - t;
  const id = d / 2 - t;
  const c = W.lights;
  const lay = ([name, tw, th], len, hh, x, yy, z, yaw, v0 = 0, more = {}) => sheet(B, tint(M[name], '#ffffff', 1.12), len, hh, x, yy + hh / 2, z, s.F, { yaw, tw, th, v0, ...more });
  for (const [k, L, yaw, at] of [
    [0, iw, Math.PI, (u) => [u, id]],
    [1, iw, 0, (u) => [u, -id]],
    [2, id, -Math.PI / 2, (u) => [iw, u]],
    [3, id, Math.PI / 2, (u) => [-iw, u]],
  ]) {
    // the stretches of wall between the doorways, and what's over them
    const l = [];
    let a = -L;
    for (const [p, q, gh] of [...(gaps(k) || [])].sort((m, n) => m[0] - n[0])) {
      l.push([a, p, 0, h]);
      l.push([p, q, gh, h]);
      a = q;
    }
    l.push([a, L, 0, h]);
    for (const [p, q, lo, hi] of l) {
      const len = q - p;
      if (len < 0.08 || hi - lo < 0.08) continue;
      const [x, z] = at((p + q) / 2);
      if (I.panels) {
        const g = new THREE.PlaneGeometry(len, hi - lo);
        g.rotateY(yaw);
        g.translate(x, y + (lo + hi) / 2, z);
        B.put(metal(['#26223f', '#2d2850', '#221f3a'][k % 3]), g, s.F, true);
        if (lo) continue;
        const n = Math.max(1, Math.round(len / 2.1));
        for (let e = 0; e <= n; e++) {
          const [px, pz] = at(p + (len * e) / n);
          B.box(metal('#5a5480'), k < 2 ? 0.09 : 0.06, h, k < 2 ? 0.06 : 0.09, px, y, pz, s.F);
        }
        // light in the shape of an arch on every other panel
        for (let e = 0; e < n; e++) if ((e + k + i) % 2) {
          const m = p + (len * (e + 0.5)) / n;
          const R = (len / n) * 0.34;
          const pts = [[-R, 0.5], [-R, h - 0.75 - R], [-R * 0.7, h - 0.5 - R * 0.5], [0, h - 0.42], [R * 0.7, h - 0.5 - R * 0.5], [R, h - 0.75 - R], [R, 0.5]];
          for (let v = 0; v < pts.length - 1; v++) {
            const P = ([u, yy]) => {
              const [px, pz] = at(m + u);
              return [px + Math.sin(yaw) * 0.03, y + yy, pz + Math.cos(yaw) * 0.03];
            };
            B.bar(neon(c[(k + e) % 5]), P(pts[v]), P(pts[v + 1]), 0.022, s.F, 5);
          }
        }
        continue;
      }
      if (I.from && !lo) {
        lay(I.dado, len, I.from, x, y, z, yaw);
        lay(I.wall, len, h - I.from, x, y + I.from, z, yaw);
      } else lay(I.wall, len, hi - lo, x, y + lo, z, yaw, lo / I.wall[2]);
    }
    // a skirting and a cornice (left open at the doors)
    for (const [p, q, lo] of l) {
      const len = q - p;
      if (len < 0.3) continue;
      const [x, z] = at((p + q) / 2);
      const along = k < 2;
      if (!lo) B.box(I.panels ? neon(c[k]) : matt(W.foot), along ? len : 0.07, I.panels ? 0.05 : 0.14, along ? 0.07 : len, x, y + 0.02, z, s.F);
    }
    const [cx, cz] = at(0);
    B.box(I.panels ? metal('#5a5480') : stone(W.pale), k < 2 ? L * 2 : 0.16, 0.16, k < 2 ? 0.16 : L * 2, cx, y + h - 0.17, cz, s.F);
  }
  // overhead
  if (I.ceil) lay(I.ceil, iw * 2, id * 2, 0, y + h - 0.012 - id, 0, 0, 0, { pitch: Math.PI / 2 });
  if (I.beam) {
    const n = Math.max(2, Math.round((iw * 2) / 2.4));
    for (let e = 1; e < n; e++) B.box(matt(I.beam), 0.18, 0.2, id * 2, -iw + (iw * 2 * e) / n, y + h - 0.2, 0, s.F);
  }
  // underfoot: squares of two stones round a border
  const cell = I.panels ? 1.5 : 1.1;
  const nx = Math.floor((iw * 2 - 0.8) / cell);
  const nz = Math.floor((id * 2 - 0.8) / cell);
  const pos = [];
  for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) if ((a + b) % 2) {
    const x0 = (a - nx / 2) * cell;
    const z0 = (b - nz / 2) * cell;
    pos.push(x0, 0, z0, x0, 0, z0 + cell, x0 + cell, 0, z0, x0 + cell, 0, z0, x0, 0, z0 + cell, x0 + cell, 0, z0 + cell);
  }
  const flat = (p, m, yy) => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    g.translate(0, y + yy, 0);
    B.put(m, g, s.F, true);
  };
  const q = (x0, z0, x1, z1) => [x0, 0, z0, x0, 0, z1, x1, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1];
  flat(q(-iw, -id, iw, id), matt(I.floor[0]), 0.018);
  flat(pos, matt(I.floor[1]), 0.034);
  if (I.panels) for (let a = 0; a <= nx; a += 2) flat(q((a - nx / 2) * cell - 0.015, (-nz / 2) * cell, (a - nx / 2) * cell + 0.015, (nz / 2) * cell), neon(c[a % 5]), 0.046);
  // what hangs there, and a pot in each back corner
  const kind = ROOM[key] || 'court';
  if (w > 12 && d > 10) furnish(s, kind, W, iw, id, y, i);
  for (const e of [-1, 1]) {
    const x = e * iw * 0.5;
    if (kind === 'wired') {
      const g = new THREE.TorusGeometry(0.75, 0.035, 5, 6);
      g.rotateX(Math.PI / 2);
      g.translate(x, y + h - 0.55, 0);
      B.put(neon(e > 0 ? c[0] : c[1]), g, s.F);
      for (const o of [-0.6, 0.6]) B.bar(metal('#5a5480'), [x + o, y + h, 0], [x + o, y + h - 0.55, 0], 0.012, s.F, 4);
    } else if (kind === 'grown') {
      for (const z of [-0.5, 0.5]) hanging(B, x, y + h - 0.2, z * id, s.F, e + z);
    } else {
      // a lantern of coloured glass
      B.bar(metal(W.metal), [x, y + h, 0], [x, y + h - 0.6, 0], 0.014, s.F, 4);
      B.cyl(metal(W.metal), 0.2, 0.04, 0.14, x, y + h - 0.7, 0, s.F, 8);
      B.cyl(neon(I.lamp), 0.17, 0.17, 0.3, x, y + h - 1, 0, s.F, 8);
      B.cyl(metal(W.metal), 0.06, 0.2, 0.1, x, y + h - 1.1, 0, s.F, 8);
      for (let v = 0; v < 4; v++) B.box(metal(W.metal), 0.025, 0.3, 0.025, x + Math.cos(v * 1.57) * 0.18, y + h - 1, Math.sin(v * 1.57) * 0.18, s.F);
    }
    const px = e * (iw - 0.42);
    const pz = -id + 0.42;
    if (kind === 'wired') {
      B.cyl(metal('#3a3560'), 0.26, 0.26, 1.1, px, y, pz, s.F, 6);
      B.cyl(neon(c[(i + (e > 0)) % 5]), 0.27, 0.27, 0.05, px, y + 0.95, pz, s.F, 6);
    } else {
      B.cyl(kind === 'grown' ? matt('#f4e8d2') : metal(W.metal), 0.17, 0.27, 0.46, px, y, pz, s.F, 12);
      leafy(B, px, y + 0.42, pz, s.F, kind === 'grown' ? 1.25 : 0.8, i + e);
    }
    s.post(0.28, px, y, y + 1.1, pz);
  }
}
const GREEN = ['#4f9a3a', '#6fb44a', '#3a7f3f', '#8cc454'];
// a clump of long leaves
export function leafy(B, x, y, z, F, k = 1, seed = 0) {
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + seed;
    const o = 0.18 + (i % 3) * 0.1;
    const g = new THREE.ConeGeometry(0.075 * k, (0.8 + (i % 3) * 0.22) * k, 4);
    g.scale(1, 1, 0.35);
    g.translate(0, 0.4 * k, 0);
    g.rotateX(o * 1.7);
    g.rotateY(a);
    g.translate(x, y, z);
    B.put(matt(GREEN[(i + Math.abs(Math.round(seed))) % 4]), g, F);
  }
}
// a basket with trails hanging from it
export function hanging(B, x, y, z, F, seed = 0, k = 1) {
  B.bar(matt('#8a6238'), [x, y, z], [x, y - 0.45 * k, z], 0.012, F, 4);
  B.cyl(matt('#b98a5a'), 0.09 * k, 0.21 * k, 0.17 * k, x, y - 0.62 * k, z, F, 8);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + seed;
    const L = (0.35 + ((i * 7) % 5) * 0.12) * k;
    const g = new THREE.ConeGeometry(0.055 * k, L, 4);
    g.rotateX(Math.PI);
    g.translate(x + Math.cos(a) * 0.2 * k, y - 0.42 * k - L / 2, z + Math.sin(a) * 0.2 * k);
    B.put(matt(GREEN[i % 4]), g, F);
  }
  B.bead(matt(['#ff7ab0', '#ffd23c'][Math.abs(Math.round(seed * 2)) % 2]), 0.09 * k, x + 0.1, y - 0.4 * k, z, F);
}

// a carved door with light behind it, its back against a wall at z
export function doorway(s, x, y, z, key) {
  const B = s.B;
  const W = worldFor(key);
  const cusp = (w, h, spring) => {
    const l = [[-w / 2, 0]];
    for (let k = 0; k <= 32; k++) {
      const t = Math.PI - (k / 32) * Math.PI;
      const c = 1 - 0.08 * (1 - Math.abs(Math.sin(t * 4)));
      l.push([(Math.cos(t) * w * c) / 2, spring + Math.sin(t) * (h - spring) * c]);
    }
    l.push([w / 2, 0]);
    return new THREE.Shape(l.map(([a, b]) => new THREE.Vector2(a, b)));
  };
  const put = (m, w, h, spring, d, zz) => {
    const g = new THREE.ExtrudeGeometry(cusp(w, h, spring), { depth: d, bevelEnabled: false });
    g.translate(x, y, zz);
    B.put(m, g, s.F);
  };
  const wired = W.name === 'cyber';
  put(metal(wired ? '#5a5480' : W.metal), 3, 3.35, 2.1, 0.1, z);
  put(wired ? neon(W.lights[0]) : matt(W.foot), 2.72, 3.18, 2.05, 0.1, z + 0.03);
  put(neon(wired ? '#8af0ff' : '#ffb765'), 2.3, 2.9, 1.95, 0.1, z + 0.06);
  // two leaves, a little open, studded
  for (const e of [-1, 1]) {
    B.box(wired ? metal('#2d2a4a') : matt('#7a4426'), 0.92, 2.15, 0.07, x + e * 0.58, y + 0.02, z + 0.18, s.F);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) B.bead(metal(W.metal), 0.045, x + e * 0.58 + (a - 1) * 0.28, y + 0.25 + b * 0.42, z + 0.225, s.F);
  }
}
// somewhere to sit in the middle of the room, in its own taste
function furnish(s, kind, W, iw, id, y, i) {
  const B = s.B;
  const c = W.lights;
  const X = iw * 0.46;
  const disc = (m, r0, r1, yy, x, n = 32) => {
    const g = new THREE.RingGeometry(r0, r1, n, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(x, y + yy, 0.3);
    B.put(m, g, s.F, true);
  };
  for (const e of [-1, 1]) {
    const x = e * X;
    if (kind === 'wired') {
      // a table that shows things, two slabs to sit on
      B.cyl(metal('#2d2a4a'), 0.7, 0.95, 0.62, x, y, 0.3, s.F, 6);
      B.cyl(neon(c[(i + (e > 0)) % 5]), 0.97, 0.97, 0.05, x, y + 0.6, 0.3, s.F, 6);
      B.cyl(metal('#1a1830'), 0.86, 0.86, 0.04, x, y + 0.63, 0.3, s.F, 6);
      for (let k = 0; k < 3; k++) {
        const g = new THREE.TorusGeometry(0.42 - k * 0.12, 0.018, 4, k ? 6 : 24);
        g.rotateX(k ? 1.2 : 0.5);
        g.rotateY(k * 1.1);
        g.translate(x, y + 1.25, 0.3);
        B.put(neon(c[(i + k) % 5]), g, s.F);
      }
      s.block(1.5, 1.5, x, y, y + 0.68, 0.3);
      for (const z of [-1.3, 1.9]) {
        s.box(metal('#3a3560'), 1.7, 0.42, 0.5, x, y, z);
        B.box(neon(c[(i + (z > 0)) % 5]), 1.6, 0.03, 0.42, x, y + 0.02, z, s.F);
      }
    } else if (kind === 'grown') {
      // a round bench of timber with a garden in it
      disc(matt('#a9c98a'), 0, 1.9, 0.052, x, 24);
      disc(matt('#7fae6a'), 1.6, 1.78, 0.066, x, 24);
      B.cyl(matt('#c9945a'), 1, 1.05, 0.42, x, y, 0.3, s.F, 16);
      B.cyl(matt('#f4e8d2'), 0.62, 0.56, 0.62, x, y, 0.3, s.F, 14);
      s.block(1.5, 1.5, x, y, y + 0.44, 0.3);
      for (let k = 0; k < 3; k++) leafy(B, x + Math.cos(k * 2.1) * 0.24, y + 0.58, 0.3 + Math.sin(k * 2.1) * 0.24, s.F, 1.15, k + i);
      s.seat(x, y, 1.15, 0, 0.42);
    } else {
      // a rug like a lotus, low seats with bolsters, a brass table
      const [a, b, d] = kind === 'painted' ? ['#2f4f8c', '#e6b44a', '#fff0d2'] : ['#a8323a', '#e6b44a', '#fff0d2'];
      disc(matt(a), 0, 1.95, 0.05, x);
      disc(matt(b), 1.68, 1.76, 0.064, x);
      const p = [];
      for (let k = 0; k < 12; k++) {
        const t = (k / 12) * Math.PI * 2;
        const at = (r, o) => [x + Math.cos(t + o) * r, 0, 0.3 + Math.sin(t + o) * r];
        p.push(...at(0.6, 0), ...at(1.05, 0.17), ...at(1.05, -0.17), ...at(1.05, -0.17), ...at(1.05, 0.17), ...at(1.52, 0));
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.computeVertexNormals();
      g.translate(0, y + 0.066, 0);
      B.put(matt(d), g, s.F, true);
      B.cyl(metal(W.metal), 0.16, 0.42, 0.36, x, y + 0.05, 0.3, s.F, 14);
      B.bead(neon('#ffc24d'), 0.05, x, y + 0.5, 0.3, s.F);
      for (const z of [-1.35, 1.95]) {
        s.box(matt(a), 1.9, 0.34, 0.72, x, y, z);
        B.box(matt(b), 1.92, 0.05, 0.74, x, y + 0.12, z, s.F);
        for (const u of [-0.78, 0.78]) {
          const r = new THREE.CylinderGeometry(0.14, 0.14, 0.62, 10).rotateX(Math.PI / 2).translate(x + u, y + 0.47, z);
          B.put(matt(d), r, s.F);
        }
      }
      s.seat(x, y, 1.95, Math.PI, 0.34);
    }
  }
}
