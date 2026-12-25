// (Pink City island) What's solid, taken from the buildings and walls themselves rather than from
// rough circles round them: a fine grid over the island marking where something as tall as a person
// stands. You, the cars and the bikes stop at it; and a coarser grid of how high the buildings reach
// keeps the camera from sitting inside one and looking out through its walls.
import * as THREE from 'three';

const HALF = 300; // the island, and a little sea
const C = 0.25; // a cell for bodies, metres
const N = (HALF * 2) / C;
const BC = 0.5; // a cell for the camera
const BN = (HALF * 2) / BC;

let body = null; // 1: something stands here
let low = null; // for the camera: where it starts and ends, in quarter metres
let top = null;
const LIFT = 20; // (metres added so heights stay positive)

const SKIP = /^(sky|terrain|ocean|mountain|road|street-(trunks|guards|trees|marigolds)|tree|grass|flower|meadow|floating|couriers|drones|scooters|bicycle|traffic|creatures|person|people|ride|vehicle|car|moto|fingerpost|lamps|skyrail|sky-|cloud|drive-|halo|marker|petal|bird|kite|balloon|boat|ferry|pod|hover|firefl|tower-crystal|orb|city-ramps)/i;

function wanted(o) {
  if (!o.isMesh || o.isSkinnedMesh || !o.visible || !o.geometry?.attributes?.position) return false;
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  if (!m || m.transparent || m.isShaderMaterial || o.userData.noSolid) return false;
  return true;
}

// collects the meshes; what moves between now and build() isn't a wall
export function gatherSolids(root) {
  const list = [];
  const visit = (o) => {
    if (o.isLight || o.isCamera || o.isSkinnedMesh || o.userData.noSolid || SKIP.test(o.name) || o.userData.rig) return;
    // (nameless instanced things out in the open are the grass and the flowers)
    if (wanted(o) && !(o.isInstancedMesh && !o.name)) list.push({ o, m: o.matrixWorld.clone() });
    for (const c of o.children) visit(c);
  };
  root.updateMatrixWorld(true);
  visit(root);
  return list;
}

// marks the grids, a slice of work at a time so nothing stutters. Returns a promise.
export async function buildSolids(list, groundAt, { budget = 6, pause = () => new Promise((r) => setTimeout(r, 0)), trace = null } = {}) {
  const lo = new Int8Array(N * N).fill(127); // lowest and highest bit of wall in each cell, dm above the ground
  const hi = new Int8Array(N * N).fill(-1);
  const bl = new Int16Array(BN * BN).fill(32767);
  const bt = new Int16Array(BN * BN).fill(-1);
  const gc = new Float32Array(BN * BN).fill(NaN); // the ground, looked up once per coarse cell
  const ground = (x, z) => {
    const i = Math.floor((x + HALF) / BC) + Math.floor((z + HALF) / BC) * BN;
    if (gc[i] !== gc[i]) gc[i] = groundAt(x, z);
    return gc[i];
  };
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const inst = new THREE.Matrix4();
  const mat = new THREE.Matrix4();
  let clock = performance.now();
  // one bit of surface at (x, y, z)
  let id = 0;
  const mark = (x, y, z, wall, reach) => {
    if (x <= -HALF || x >= HALF || z <= -HALF || z >= HALF) return;
    const g = ground(x, z);
    const k = Math.floor((x + HALF) / BC) + Math.floor((z + HALF) / BC) * BN;
    const q0 = Math.round((y - reach + LIFT) * 4);
    const q1 = Math.round((y + reach + LIFT) * 4);
    if (y > g + 0.4) {
      if (q0 < bl[k]) bl[k] = q0;
      if (q1 > bt[k]) bt[k] = q1;
    }
    if (!wall) return;
    const h0 = (y - reach - g) * 10;
    const h1 = (y + reach - g) * 10;
    if (h1 < 4 || h0 > 17) return;
    const i = Math.floor((x + HALF) / C) + Math.floor((z + HALF) / C) * N;
    if (h0 < lo[i]) lo[i] = Math.max(-1, h0);
    if (h1 > hi[i]) hi[i] = Math.min(120, h1);
    if (trace) trace(i, id);
  };
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const triangle = () => {
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    nn.crossVectors(ab, ac);
    const area = nn.length() / 2;
    if (area < 1e-5) return;
    const wall = Math.abs(nn.y) / (area * 2) < 0.75;
    const ymin = Math.min(a.y, b.y, c.y);
    const ymax = Math.max(a.y, b.y, c.y);
    // small pieces: their middle, and how far they reach up and down
    const L = Math.max(ab.length(), ac.length(), a.distanceTo(b), b.distanceTo(c));
    if (L < 0.22) return mark((a.x + b.x + c.x) / 3, (ymin + ymax) / 2, (a.z + b.z + c.z) / 3, wall, (ymax - ymin) / 2);
    // bigger ones: walked over in steps finer than a cell. Upright walls only need that along the
    // ground, but a triangle's outline changes with height, so both ways it is
    const n = Math.min(400, Math.ceil(L / 0.2));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      for (let j = 0; j <= n - i; j++) {
        const v = j / n;
        mark(a.x + ab.x * u + ac.x * v, a.y + ab.y * u + ac.y * v, a.z + ab.z * u + ac.z * v, wall, 0.1);
      }
    }
  };
  for (const it of list) {
    const o = it.o;
    if (!o.parent || !o.visible) continue;
    // (moved since: a door, a lift, somebody)
    let moved = false;
    for (let i = 0; i < 16; i++) if (Math.abs(o.matrixWorld.elements[i] - it.m.elements[i]) > 1e-3) moved = true;
    if (moved) continue;
    id++;
    const P = o.geometry.attributes.position;
    const I = o.geometry.index;
    const count = I ? I.count : P.count;
    const copies = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < copies; k++) {
      mat.copy(o.matrixWorld);
      if (o.isInstancedMesh) (o.getMatrixAt(k, inst), mat.multiply(inst));
      for (let i = 0; i < count; i += 3) {
        const i0 = I ? I.getX(i) : i;
        const i1 = I ? I.getX(i + 1) : i + 1;
        const i2 = I ? I.getX(i + 2) : i + 2;
        a.fromBufferAttribute(P, i0).applyMatrix4(mat);
        b.fromBufferAttribute(P, i1).applyMatrix4(mat);
        c.fromBufferAttribute(P, i2).applyMatrix4(mat);
        triangle();
        if ((i & 255) === 0 && performance.now() - clock > budget) {
          await pause();
          clock = performance.now();
        }
      }
    }
  }
  // a wall is something that starts below the waist and ends above it: not a kerb, not an awning
  const out = new Uint8Array(N * N);
  for (let i = 0; i < out.length; i++) if (hi[i] >= 12 && lo[i] <= 9) out[i] = 1;
  await pause();
  // walled in on every side: solid all through, however hollow the model is
  const open = new Uint8Array(N * N);
  let q = new Int32Array(1 << 20);
  let head = 0;
  const push = (k) => {
    if (open[k] || out[k]) return;
    open[k] = 1;
    if (head === q.length) {
      const more = new Int32Array(q.length * 2);
      more.set(q);
      q = more;
    }
    q[head++] = k;
  };
  push(0);
  while (head) {
    const k = q[--head];
    const i = k % N;
    if (i > 0) push(k - 1);
    if (i < N - 1) push(k + 1);
    if (k >= N) push(k - N);
    if (k < N * (N - 1)) push(k + N);
    if ((k & 1023) === 0 && performance.now() - clock > budget) {
      await pause();
      clock = performance.now();
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (open[i + j * N]) continue;
      out[i + j * N] = 1;
      // and for the camera it stands on the ground, whatever height its roof is at
      const k = (i >> 1) + (j >> 1) * BN;
      if (bt[k] < 0) continue;
      const g = Math.round((ground((i + 0.5) * C - HALF, (j + 0.5) * C - HALF) + LIFT) * 4);
      if (g < bl[k]) bl[k] = g;
    }
  }
  await pause();
  // the camera only minds big things: a lamp post or a sign going past shouldn't make it jump
  const seen = new Uint8Array(BN * BN);
  const stack = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || bt[i] < 0) continue;
    const part = [];
    stack.push(i);
    seen[i] = 1;
    let tall = 0;
    while (stack.length) {
      const k = stack.pop();
      part.push(k);
      tall = Math.max(tall, bt[k] - bl[k]);
      for (const d of [1, -1, BN, -BN]) {
        const n = k + d;
        if (n >= 0 && n < seen.length && !seen[n] && bt[n] >= 0) (seen[n] = 1), stack.push(n);
      }
    }
    if (part.length < 14 || tall < 10) for (const k of part) (bt[k] = -1), (bl[k] = 32767);
    if (performance.now() - clock > budget) {
      await pause();
      clock = performance.now();
    }
  }
  body = out;
  low = bl;
  top = bt;
  return { body: out, low: bl, top: bt };
}

export const solidsReady = () => !!body;

// does something solid stand at (x, z)?
export function solidAt(x, z) {
  if (!body || Math.abs(x) >= HALF || Math.abs(z) >= HALF) return false;
  return body[Math.floor((x + HALF) / C) + Math.floor((z + HALF) / C) * N] === 1;
}

// put somewhere inside a wall by whatever means (stepping out of a car, a push): the nearest place to
// stand. Returns null when (x, z) is fine as it is.
export function wayOut(x, z, r = 0.45) {
  if (!solidAt(x, z)) return null;
  for (let d = 0.25; d < 14; d += 0.25) {
    const n = Math.max(8, Math.round(d * 10));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      if (solidAt(px, pz)) continue;
      let room = true;
      for (let k = 0; k < 8 && room; k++) if (solidAt(px + Math.cos(k * 0.785) * r, pz + Math.sin(k * 0.785) * r)) room = false;
      if (room) return { x: px, z: pz };
    }
  }
  return null;
}

// open or close a spot by hand: a doorway you walk in through, a stand you step up to
export function clearSolid(x, z, r) {
  if (!body) return;
  for (let i = Math.floor((x - r + HALF) / C); i <= (x + r + HALF) / C; i++)
    for (let j = Math.floor((z - r + HALF) / C); j <= (z + r + HALF) / C; j++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      if (Math.hypot((i + 0.5) * C - HALF - x, (j + 0.5) * C - HALF - z) <= r) body[i + j * N] = 0;
    }
}

// the solid cells within `reach` of (x, z), as little round posts, for the same code that already
// handles posts and trees
const pool = [];
export function solidsNear(x, z, reach, out = []) {
  out.length = 0;
  if (!body) return out;
  const i0 = Math.max(0, Math.floor((x - reach + HALF) / C));
  const i1 = Math.min(N - 1, Math.floor((x + reach + HALF) / C));
  const j0 = Math.max(0, Math.floor((z - reach + HALF) / C));
  const j1 = Math.min(N - 1, Math.floor((z + reach + HALF) / C));
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      if (!body[i + j * N]) continue;
      const p = (pool[out.length] ||= { x: 0, z: 0, r: C * 0.55, grid: true });
      p.x = (i + 0.5) * C - HALF;
      p.z = (j + 0.5) * C - HALF;
      out.push(p);
    }
  // nearest first, so a flat wall pushes you straight back instead of sideways
  return out.sort((p, q) => (p.x - x) ** 2 + (p.z - z) ** 2 - (q.x - x) ** 2 - (q.z - z) ** 2);
}

// is a camera at (x, y, z) inside a building?
export function insideBuilding(x, y, z) {
  if (!top || Math.abs(x) >= HALF || Math.abs(z) >= HALF) return false;
  const k = Math.floor((x + HALF) / BC) + Math.floor((z + HALF) / BC) * BN;
  if (top[k] < 0) return false;
  const q = (y + LIFT) * 4;
  return q >= low[k] - 1 && q <= top[k] + 1;
}
