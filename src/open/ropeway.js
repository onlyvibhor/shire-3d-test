// The ropeway: a ring of little cable cars from roof to roof over the old town. Each stop is the side of a
// real roof: the cars come slowly past its railing, you step on, and get off at any stop you like.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ground, roadGap, riverDist } from './plan.js';
import { addPost, floorAt, collide, wallsNear } from './phys.js';
import { Site } from './site.js';
import { metal, neon, stone, text, sign } from './build.js';

const RING = ['grofers', 'plaza', 'social', 'razorpay', 'ai', 'art', 'awards'];
const OUT = 1.75; // the cars pass this far from the railing
const HANG = 3.3; // the rope over the floor of a car
const SLOW = 1.5;
const FAST = 12.5;
const N = [[0, 1], [0, -1], [1, 0], [-1, 0]];

export function createRopeway(C, net) {
  const { B } = C;
  const mid = (key) => {
    const l = net.nodes.filter((n) => n.key === key && n.links.length);
    return [l.reduce((s, n) => s + n.x, 0) / l.length, l.reduce((s, n) => s + n.z, 0) / l.length];
  };
  const mids = RING.map(mid);
  const crosses = (x, z, y) => net.links.some((l) => {
    const u = Math.max(0, Math.min(l.L, (x - l.p.x) * l.ux + (z - l.p.z) * l.uz));
    return Math.hypot(x - l.p.x - l.ux * u, z - l.p.z - l.uz * u) < 2.6 && l.a.y + ((l.b.y - l.a.y) * u) / l.L + 3 > y;
  });
  // how high the rope has to be to clear what's under it
  const need = (x, z) => {
    let y = -9;
    for (const [a, b] of [[0, 0], [1.9, 0], [-1.9, 0], [0, 1.9], [0, -1.9]]) y = Math.max(y, floorAt(x + a, z + b, 160, 0));
    // (the bridges and ropes between the roofs, soon to be there)
    for (const l of net.links) {
      const u = Math.max(0, Math.min(l.L, (x - l.p.x) * l.ux + (z - l.p.z) * l.uz));
      if (Math.hypot(x - l.p.x - l.ux * u, z - l.p.z - l.uz * u) < 3.4) y = Math.max(y, l.a.y + ((l.b.y - l.a.y) * u) / l.L + 3.2);
    }
    // (signs, tanks and masts as well)
    for (const b of wallsNear(x, z)) {
      const dx = x - b.x;
      const dz = z - b.z;
      if (b.r !== undefined ? Math.hypot(dx, dz) < b.r + 2 : Math.abs(dx * b.c - dz * b.s) < b.hw + 2 && Math.abs(dx * b.s + dz * b.c) < b.hd + 2) y = Math.max(y, b.y1);
    }
    return y;
  };
  // ---------- a side of a roof for each stop, lying along the way ----------
  const stops = [];
  RING.forEach((key, i) => {
    const [ax, az] = stops[i - 1] ? [stops[i - 1].x, stops[i - 1].z] : mids.at(-1);
    const [bx, bz] = mids[(i + 1) % RING.length];
    let best = null;
    for (const n of net.nodes) {
      if (n.key !== key || !n.house || n.run || !n.links.length) continue;
      for (const k of n.sides) {
        const L = k < 2 ? n.w : n.d;
        if (L < 8.5 || (k === 0 && n.house.front)) continue; // (nor in front of a hoarding)
        const nx = N[k][0] * n.c + N[k][1] * n.s;
        const nz = -N[k][0] * n.s + N[k][1] * n.c;
        for (const e of [1]) {
          // (the roof always on the left: the cars are open on that side)
          const tx = nz * e;
          const tz = -nx * e;
          const cx = n.x + nx * ((k < 2 ? n.d : n.w) / 2 + OUT);
          const cz = n.z + nz * ((k < 2 ? n.d : n.w) / 2 + OUT);
          const da = Math.hypot(cx - ax, cz - az);
          const db = Math.hypot(bx - cx, bz - cz);
          const turn = (tx * (cx - ax) + tz * (cz - az)) / da + (tx * (bx - cx) + tz * (bz - cz)) / db;
          // (as nearly along the way as a way with such a bend in it allows)
          const most = Math.hypot((cx - ax) / da + (bx - cx) / db, (cz - az) / da + (bz - cz) / db);
          if (turn < Math.min(0.9, most * 0.55)) continue;
          for (let u = -L / 2 + 1.8; u <= L / 2 - 1.8; u += 0.8) {
            const lx = k < 2 ? u : N[k][0] * (n.w / 2 - 1.2);
            const lz = k < 2 ? N[k][1] * (n.d / 2 - 1.2) : u;
            const q = n.cell(lx, lz);
            if (q < 0 || !n.main[q]) continue;
            // (no other way across in the car's path)
            if (n.links.some((l) => [l.p, l.q].some((P) => P.n === n && P.k === k))) continue;
            const [px, pz] = n.at(lx, lz);
            const mx = px + nx * (1.2 + OUT);
            const mz = pz + nz * (1.2 + OUT);
            const good = turn - Math.hypot(n.x - mids[i][0], n.z - mids[i][1]) * 0.006 - Math.abs(u) * 0.02 + (n.stair ? 0.3 : 0);
            if (best && good <= best.s) continue;
            let ok = true;
            for (let d = -20; d <= 20 && ok; d += 1.5) {
              const x = mx + tx * d;
              const z = mz + tz * d;
              const lift = Math.max(0, Math.abs(d) - 7.5) * 0.36;
              if (floorAt(x, z, n.y + 5, 0) > n.y - 0.6 + lift || crosses(x, z, n.y - 0.6 + lift) || collide(x, z, 1.2, n.y - 0.3 + lift, 4, 0.05).hit) ok = false;
            }
            if (!ok) continue;
            // (nor where the line would have to go up over a tower straight after)
            let tall = 0;
            for (let d = 16; d <= 96; d += 6) for (const f of [-1, 1]) tall = Math.max(tall, need(mx + tx * d * f, mz + tz * d * f) + 3 - n.y - (d - 8) * 0.4);
            const s = good - tall * 0.12;
            if (!best || s > best.s) best = { s, n, k, u, x: mx, z: mz, tx, tz, nx, nz, px, pz, y: n.y, key };
          }
        }
      }
    }
    if (best) stops.push(best);
  });
  if (stops.length < 3) return null;

  // ---------- the line: straight between stops, bent gently into each ----------
  const pts = [];
  const by = (s, d) => new THREE.Vector3(s.x + s.tx * d, 0, s.z + s.tz * d);
  stops.forEach((s, i) => {
    for (const d of [-26, -9, 9, 26]) pts.push(by(s, d));
    // (round the tall towers on the way to the next, rather than over them)
    const e = stops[(i + 1) % stops.length];
    const [a, b] = [by(s, 26), by(e, -26)];
    const far = a.distanceTo(b);
    let best = null;
    for (const at of [0, 0.25, 0.5, 0.75]) for (const o of best?.cost <= 34 ? [] : at ? [-60, -45, -30, -18, 18, 30, 45, 60] : [0]) {
      const m = a.clone().lerp(b, at);
      m.x -= ((b.z - a.z) / far) * o;
      m.z += ((b.x - a.x) / far) * o;
      const c = new THREE.CatmullRomCurve3([by(s, 9), a, ...(at ? [m] : []), b, by(e, -9)], false, 'centripetal');
      const n = Math.ceil(c.getLength() / 4);
      let high = 0;
      for (const p of c.getSpacedPoints(n)) high = Math.max(high, need(p.x, p.z));
      const cost = Math.max(high, 26) + Math.abs(o) * 0.12;
      if (!best || cost < best.cost) best = { cost, m: at ? m : null };
    }
    if (best.m) pts.push(best.m);
  });
  const plan = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const len0 = plan.getLength();
  const M = Math.round(len0 / 2);
  const P = plan.getSpacedPoints(M).slice(0, M);
  const step = len0 / M;
  const gap = (i, j) => {
    const d = Math.abs(i - j);
    return Math.min(d, M - d) * step;
  };
  for (const s of stops) s.i = P.reduce((b, p, i) => (Math.hypot(p.x - s.x, p.z - s.z) < Math.hypot(P[b].x - s.x, P[b].z - s.z) ? i : b), 0);
  const low = P.map((p, i) => {
    const s = stops.find((q) => gap(i, q.i) < 9);
    return s ? s.y + HANG : Math.max(need(p.x, p.z) + HANG + 2.2, 24);
  });
  const near = (i) => stops.reduce((b, s) => (gap(i, s.i) < gap(i, b.i) ? s : b));
  // up as steeply as it must, no steeper; level past the stops
  let Y = P.map((p, i) => {
    let y = low[i];
    for (let d = -70; d <= 70; d++) y = Math.max(y, low[(i + d + M) % M] - Math.abs(d) * step * 0.42);
    const s = near(i);
    return Math.min(y, s.y + HANG + Math.max(0, gap(i, s.i) - 8.5) * 0.6);
  });
  for (let k = 0; k < 14; k++) Y = Y.map((y, i) => (gap(i, near(i).i) < 8 ? near(i).y + HANG : (Y[(i + M - 1) % M] + y * 2 + Y[(i + 1) % M]) / 4));
  P.forEach((p, i) => (p.y = Y[i]));
  // the timetable: crawl through the stops, fly between them
  const T = new Float32Array(M + 1);
  for (let i = 0; i < M; i++) {
    const g = gap(i, near(i).i);
    const v = SLOW + (FAST - SLOW) * THREE.MathUtils.smoothstep(g, 5, 44);
    T[i + 1] = T[i] + step / v;
  }
  const lap = T[M];
  const at = (t, o) => {
    t = ((t % lap) + lap) % lap;
    let a = 0;
    let b = M;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      T[m] <= t ? (a = m) : (b = m);
    }
    const u = (t - T[a]) / (T[a + 1] - T[a]);
    const p = P[a];
    const q = P[(a + 1) % M];
    o.x = p.x + (q.x - p.x) * u;
    o.y = p.y + (q.y - p.y) * u;
    o.z = p.z + (q.z - p.z) * u;
    const p0 = P[(a + M - 1) % M];
    const q1 = P[(a + 2) % M];
    const h0 = Math.atan2(q.x - p0.x, q.z - p0.z);
    const h1 = Math.atan2(q1.x - p.x, q1.z - p.z);
    o.h = h0 + Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) * u;
    return o;
  };
  for (const s of stops) s.t = T[s.i];

  // ---------- rope, pylons, stops ----------
  const every = 4;
  for (let i = 0; i < M; i += every) {
    const a = P[i];
    const b = P[Math.min(i + every, M) % M];
    B.bar(metal('#4b3a55'), a.toArray(), b.toArray(), 0.07, null, 5);
    B.bar(neon('#ff9ac4'), [a.x, a.y + 0.11, a.z], [b.x, b.y + 0.11, b.z], 0.024, null, 4);
  }
  let since = 0;
  for (let i = 0; i < M; i++) {
    since += step;
    const p = P[i];
    const g = ground(p.x, p.z);
    if (since < 46 || gap(i, near(i).i) < 24 || p.y - g < 14) continue;
    if (g < 0.1 || roadGap(p.x, p.z, 8) < 2.4 || riverDist(p.x, p.z) < 33 || Math.abs(need(p.x, p.z) - g) > 0.7 || collide(p.x, p.z, 1.4, g, 12, 0.2).hit || C.claims.some((q) => !q.house && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.6)) continue;
    since = 0;
    const q = P[(i + 1) % M];
    const s = new Site(C, p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z), g);
    const H = p.y - g;
    const arm = 2.2;
    s.column(stone('#e6a594'), 0.62, Math.min(7, H * 0.3), -arm, 0, 0);
    B.cyl(metal('#5b4668'), 0.42, 0.26, H + 0.8, -arm, 0, 0, s.F, 10);
    addPost(...s.at(-arm, 0), 0.7, g, p.y);
    B.box(metal('#5b4668'), arm + 0.7, 0.26, 0.4, -arm / 2, H + 0.5, 0, s.F);
    for (const z of [-0.6, 0, 0.6]) B.cyl(metal('#d8a54a'), 0.2, 0.2, 0.14, 0, H + 0.05, z, s.F, 10);
    for (let y = 8; y < H; y += 5) B.cyl(neon(y % 2 ? '#ff4f9e' : '#22e0ee'), 0.46, 0.46, 0.1, -arm, y, 0, s.F, 12);
    C.claims.push({ x: s.at(-arm, 0)[0], z: s.at(-arm, 0)[1], r: 1.6 });
  }
  const names = { grofers: 'Grofers years', plaza: 'The plaza', social: 'Social', razorpay: 'Razorpay years', ai: 'AI', awards: 'Awards', art: 'Art' };
  for (const s of stops) {
    const S = new Site(C, s.px + s.nx * 1.2, s.pz + s.nz * 1.2, Math.atan2(s.nx, s.nz), s.y);
    // a gap in the railing, a lip to step from, a gate of light over it
    s.n.gaps[s.k].push([s.u - 1.35, s.u + 1.35]);
    S.slab(stone('#ffd9c8'), 2.9, 0.75, 0, 0.02, 0.22, 0.24);
    for (const e of [-1, 1]) {
      B.box(metal('#5b4668'), 0.2, HANG + 1.2, 0.2, e * 1.7, 0, -0.45, S.F);
      S.post(0.14, e * 1.7, 0, 4, -0.45);
      B.box(metal('#5b4668'), 0.2, 0.2, OUT + 0.75, e * 1.7, HANG + 0.55, OUT / 2 - 0.1, S.F);
      B.box(neon('#22e0ee'), 0.06, HANG + 1, 0.06, e * 1.56, 0, -0.45, S.F);
      const w = new THREE.TorusGeometry(0.46, 0.09, 6, 18);
      w.rotateY(Math.PI / 2);
      w.translate(e * 1.7, HANG + 0.2, OUT);
      B.put(metal('#d8a54a'), w, S.F);
    }
    B.box(metal('#5b4668'), 3.6, 0.24, 0.3, 0, HANG + 1.05, -0.45, S.F);
    const t = text('ROPEWAY', { fg: '#ffd27a', bg: '#1d1430' });
    for (const e of [0, Math.PI]) sign(B, t, 0.62, 0, HANG + 1.62, -0.45 + (e ? -0.05 : 0.05), S.F, { yaw: e, max: 3.4 });
    s.S = S;
    s.name = names[s.key];
  }

  // ---------- the cars ----------
  const many = Math.max(10, Math.round(lap / 11));
  const o = { x: 0, y: 0, z: 0, h: 0 };
  const paint = (g, c) => {
    const n = (g = g.index ? g.toNonIndexed() : g).attributes.position.count;
    const a = new Float32Array(n * 3);
    const k = new THREE.Color(c);
    for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    return g;
  };
  const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
  // (its floor at 0; the rope at HANG)
  const parts = [
    box(1.7, 0.16, 2.5, 0, -0.16, 0, '#7a4a3a'), box(1.76, 0.1, 2.56, 0, 0.86, 0, '#ffd27a'),
    paint(new THREE.CylinderGeometry(0.35, 1.28, 0.5, 4, 1).rotateY(Math.PI / 4).scale(0.98, 1, 1.42).translate(0, 2.5, 0), '#ffffff'),
    paint(new THREE.SphereGeometry(0.26, 10, 6).translate(0, 2.8, 0), '#ffcf4a'),
    box(1.9, 0.09, 2.7, 0, 2.2, 0, '#ffd27a'),
    box(0.09, 0.62, 0.09, 0, 2.8, 0, '#4b3a55'), box(0.16, 0.16, 0.7, 0, HANG - 0.04, 0, '#d8a54a'),
    box(0.4, 0.42, 2.2, 0.56, 0, 0, '#b85a48'),
  ];
  for (const x of [-0.8, 0.8]) for (const z of [-1.18, 1.18]) parts.push(box(0.09, 2.24, 0.09, x, 0, z, '#ffd9c8'));
  // (the side you get in by is open; the others have a panel to waist height)
  parts.push(box(0.07, 0.86, 2.4, 0.82, 0, 0, '#ffffff'), box(1.6, 0.86, 0.07, 0, 0, 1.2, '#ffffff'), box(1.6, 0.86, 0.07, 0, 0, -1.2, '#ffffff'));
  const body = new THREE.InstancedMesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 }), many);
  const lamp = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(1.8, 0.07, 0.07).translate(0, 0.02, 1.27), new THREE.BoxGeometry(1.8, 0.07, 0.07).translate(0, 0.02, -1.27), new THREE.BoxGeometry(0.07, 0.07, 2.5).translate(0.88, 0.02, 0), new THREE.SphereGeometry(0.1, 8, 6).translate(0, 2.05, 0)].map((g) => (g.index ? g.toNonIndexed() : g))), new THREE.MeshBasicMaterial({ toneMapped: false }), many);
  // someone in every other one, looking out
  const man = (z, top, legs, hair) => [
    paint(new THREE.CapsuleGeometry(0.17, 0.34, 3, 8).translate(0.55, 0.78, z), top), box(0.42, 0.14, 0.34, 0.32, 0.42, z, legs), box(0.13, 0.4, 0.3, 0.14, 0, z, legs),
    paint(new THREE.SphereGeometry(0.125, 10, 8).translate(0.54, 1.27, z), '#a8754f'), paint(new THREE.SphereGeometry(0.135, 10, 6, 0, 6.3, 0, 1.5).translate(0.555, 1.29, z), hair),
  ];
  const folk = new THREE.InstancedMesh(mergeGeometries([...man(-0.55, '#4fc4c0', '#363b46', '#141010'), ...man(0.4, '#ff8a4c', '#6b4a6e', '#2a1a14')]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), many);
  const col = ['#ff7eb0', '#4fc4c0', '#ffd34d', '#ff8a5c', '#c98bff'];
  for (const m of [body, lamp, folk]) {
    m.frustumCulled = false;
    m.castShadow = m === body;
    m.name = 'ropeway';
    m.material.userData.looked = true;
    for (let i = 0; i < many; i++) m.setColorAt(i, new THREE.Color(m === folk ? '#ffffff' : m === lamp ? '#ffe2a8' : col[i % col.length]));
    C.scene.add(m);
  }
  const O = new THREE.Object3D();
  const flip = -1; // (built open on the right, turned about)
  const W = { stops, lap, many, at, riding: null, count: 0, time: 0 };
  const pose = (i, t) => {
    at(t + (i * lap) / many, o);
    o.y -= HANG;
    return o;
  };
  // the next car to a stop: [which, seconds until its middle is there]
  const next = (s) => {
    let best = [0, 1e9];
    for (let i = 0; i < many; i++) {
      const w = (((s.t - W.time - (i * lap) / many) % lap) + lap) % lap;
      if (w < best[1]) best = [i, w];
    }
    return best;
  };
  const here = (i) => {
    const t = (((W.time + (i * lap) / many) % lap) + lap) % lap;
    return stops.find((s) => Math.abs(t - s.t) < 2.6);
  };
  function board(s, i) {
    W.riding = { i, from: s, off: false, last: s };
    W.count++;
    C.play({
      dur: 1e9, pose: 'idle', car: true,
      path: (u, v) => {
        const q = pose(i, W.time);
        const sway = Math.sin(W.time * 1.3 + i) * 0.03;
        v.set(q.x - Math.cos(q.h) * (0.2 + sway) * flip, q.y + 0.02, q.z + Math.sin(q.h) * (0.2 + sway) * flip);
        const st = here(i);
        if (st && st !== W.riding.last) {
          W.riding.last = st;
          W.riding.from = null;
          C.toast(`<b>🚡 ${st.name}</b><br>${W.riding.off ? 'Mind the gap.' : 'Press E to get off here.'}`, 2400);
          C.sfx('collect');
        }
        if (st && W.riding.off && st !== W.riding.from) W.leave(st);
      },
      near: () => {
        const st = here(i);
        const R = W.riding;
        if (st) return { kind: 'call', verb: 'Get off', label: `at ${st.name}`, fn: () => W.leave(st) };
        if (R?.off) return null;
        return { kind: 'call', verb: 'Get off', label: 'at the next stop', fn: () => (R.off = true) };
      },
    });
    C.toast('<b>🚡 The ropeway.</b> Look around: it goes over the whole old town.', 3200);
  }
  W.leave = (s) => {
    W.riding = null;
    C.stopPlay([s.px, s.y, s.pz], Math.atan2(-s.nx, -s.nz));
  };
  let wait = null;
  for (const s of stops) {
    s.S.act(0, 0, -0.7, {
      kind: 'call', verb: 'Ride', label: 'the ropeway', r: 2.3,
      fn: () => {
        const [i, w] = next(s);
        const now = [...Array(many).keys()].find((k) => here(k) === s);
        if (now !== undefined) return board(s, now);
        wait = s;
        C.toast(`<b>🚡 Next car in ${Math.max(1, Math.ceil(w - 2.4))} seconds.</b> Wait at the gate.`, 2600);
        return i;
      },
    });
  }
  let skip = 0;
  C.each((t, dt, Q) => {
    W.time += dt;
    if (Q.indoor) return;
    if (wait) {
      if (Math.hypot(Q.x - wait.px, Q.z - wait.pz) > 4.2 || !Q.free) wait = null;
      else {
        const s = wait;
        const i = [...Array(many).keys()].find((k) => here(k) === s);
        if (i !== undefined) (wait = null), board(s, i);
      }
    }
    // (far off, every other frame will do)
    if (!W.riding && skip++ % 2 && !stops.some((s) => Math.hypot(Q.x - s.x, Q.z - s.z) < 60)) return;
    for (let i = 0; i < many; i++) {
      const q = pose(i, W.time);
      O.position.set(q.x, q.y, q.z);
      O.rotation.set(0, q.h + (flip > 0 ? 0 : Math.PI), Math.sin(W.time * 1.3 + i) * 0.02);
      O.scale.setScalar(1);
      O.updateMatrix();
      body.setMatrixAt(i, O.matrix);
      lamp.setMatrixAt(i, O.matrix);
      if (i % 2 || W.riding?.i === i) O.scale.setScalar(0), O.updateMatrix();
      folk.setMatrixAt(i, O.matrix);
    }
    for (const m of [body, lamp, folk]) m.instanceMatrix.needsUpdate = true;
  });
  return W;
}
