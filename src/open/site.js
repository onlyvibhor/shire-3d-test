// A plot of the city with its own front (+z): puts things up on it and tells the physics about them in the
// same breath, so what you see is what you can stand on, climb and bump into.
import * as THREE from 'three';
import { frameAt, matt, metal, stone, neon, glass, M, tint } from './build.js';
import { addFloor, addWall, addPost, addPit, noting } from './phys.js';

export class Site {
  constructor(C, x, z, yaw = 0, y = C.ground(x, z)) {
    Object.assign(this, { C, B: C.B, x, z, yaw, y, c: Math.cos(yaw), s: Math.sin(yaw), F: frameAt(x, y, z, yaw) });
  }
  // something a car can go through: whatever `fn` puts up comes down together (smash.js).
  // kind: what it breaks into; v: how fast it takes
  breakable(kind, v, r, fn, more = {}) {
    const C = this.C;
    if (this.B.tag) return fn();
    const T = { kind, v, r, x: this.x, z: this.z, y: this.y, yaw: this.yaw, parts: [], solids: [], acts: [], npcs: [], ...more };
    T.solids.item = T;
    const was = noting(T.solids);
    const a = C.acts.length;
    const n = C.npcs.length;
    this.B.tag = T;
    fn();
    this.B.tag = null;
    noting(was);
    for (const q of (T.acts = C.acts.slice(a))) q.tag = T;
    for (const q of (T.npcs = C.npcs.slice(n))) q.tag = T;
    (C.breakables ||= []).push(T);
  }
  // a place on the plot, in the world
  at(lx, lz) {
    return [this.x + this.c * lx + this.s * lz, this.z - this.s * lx + this.c * lz];
  }
  sub(lx, ly, lz, yaw = 0) {
    const [x, z] = this.at(lx, lz);
    return new Site(this.C, x, z, this.yaw + yaw, this.y + ly);
  }
  // ----- solid pieces (a bottom's middle; w across, d deep) -----
  box(mat, w, h, d, x, y, z, { solid = true, top = solid, yaw = 0 } = {}) {
    this.B.box(mat, w, h, d, x, y, z, this.F, yaw);
    const [wx, wz] = this.at(x, z);
    if (solid) addWall(wx, wz, w, d, this.yaw + yaw, this.y + y, this.y + y + h);
    if (top) return addFloor(wx, wz, w, d, this.yaw + yaw, this.y + y + h);
  }
  // a floor you can walk on and under
  slab(mat, w, d, x, y, z, t = 0.35) {
    this.B.box(mat, w, t, d, x, y - t, z, this.F);
    const [wx, wz] = this.at(x, z);
    return addFloor(wx, wz, w, d, this.yaw, this.y + y);
  }
  // (unseen) a top to stand on
  slabTop(w, d, x, y, z) {
    const [wx, wz] = this.at(x, z);
    return addFloor(wx, wz, w, d, this.yaw, this.y + y);
  }
  // (unseen) something to bump into
  block(w, d, x, y0, y1, z, yaw = 0) {
    const [wx, wz] = this.at(x, z);
    return addWall(wx, wz, w, d, this.yaw + yaw, this.y + y0, this.y + y1);
  }
  post(r, x, y0, y1, z) {
    const [wx, wz] = this.at(x, z);
    return addPost(wx, wz, r, this.y + y0, this.y + y1);
  }
  column(mat, r, h, x, y, z) {
    this.B.cyl(mat, r, r * 0.88, h, x, y, z, this.F, 10);
    this.B.box(mat, r * 2.7, 0.28, r * 2.7, x, y, z, this.F);
    this.B.box(mat, r * 2.9, 0.3, r * 2.9, x, y + h - 0.3, z, this.F);
    this.post(r + 0.06, x, y, y + h, z);
  }
  // a wall from (x0,z0) to (x1,z1) along one axis, with door gaps [[from, to, height], …] along it
  wall(mat, x0, z0, x1, z1, y, h, gaps = [], t = 0.36) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const yaw = -Math.atan2(z1 - z0, x1 - x0);
    const put = (a, b, y0, hh) => {
      if (b - a < 0.05 || hh < 0.05) return;
      const m = (a + b) / 2 / L;
      this.box(mat, b - a, hh, t, x0 + (x1 - x0) * m, y0, z0 + (z1 - z0) * m, { yaw, top: false });
    };
    let at = 0;
    for (const [a, b, gh = 3] of gaps) {
      put(at, a, y, h);
      put(a, b, y + gh, h - gh);
      at = b;
    }
    put(at, L, y, h);
  }
  // a railing you can jump over: carved stone or a neon-topped bar
  rail(x0, z0, x1, z1, y, { h = 1, color = '#e9b49f', light = null } = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.2) return;
    const yaw = -Math.atan2(z1 - z0, x1 - x0);
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;
    this.B.box(metal('#7a5a4c'), L, 0.09, 0.09, x, y + h - 0.09, z, this.F, yaw);
    this.B.box(light ? neon(light) : metal('#7a5a4c'), L, 0.05, 0.05, x, y + h * 0.52, z, this.F, yaw);
    this.B.box(stone(color), L, 0.24, 0.2, x, y, z, this.F, yaw);
    for (let i = 0, n = Math.max(1, Math.round(L / 1.9)); i <= n; i++) this.B.box(metal('#5e463f'), 0.09, h, 0.09, x0 + ((x1 - x0) * i) / n, y, z0 + ((z1 - z0) * i) / n, this.F, yaw);
    this.block(L, 0.16, x, y - 0.2, y + h, z, yaw);
  }
  // a straight flight; it climbs towards `dir` (0: +z, π/2: +x …). (x, z) is the middle of its plan
  stairs(mat, w, run, rise, x, y, z, dir = 0, { rails = true, solidUnder = true, light = null } = {}) {
    const n = Math.max(2, Math.round(rise / 0.2));
    const s = this.sub(x, y, z, dir);
    for (let i = 0; i < n; i++) {
      const h = (rise * (i + 1)) / n;
      const low = solidUnder ? 0 : Math.max(0, h - 0.5);
      this.B.box(mat, w, h - low, run / n + 0.01, 0, low, -run / 2 + ((i + 0.5) * run) / n, s.F);
    }
    addFloor(s.x, s.z, w, run + 0.3, s.yaw, (lx, lz) => s.y + rise * Math.max(0, Math.min(1, lz / run + 0.5)));
    const k = 6;
    for (let i = 1; i < k; i++) {
      const h = (rise * i) / k;
      // what's under a flight is only solid where there's no headroom
      s.block(w - 0.1, run / k, 0, solidUnder ? 0 : Math.max(0, h - 0.4), h - 0.45, -run / 2 + ((i + 0.5) * run) / k);
    }
    if (rails) {
      for (const e of [-1, 1]) {
        const p = (t, up) => [(e * w) / 2, rise * t + up, (t - 0.5) * run];
        this.B.bar(metal('#7a5a4c'), p(0, 1), p(1, 1), 0.05, s.F);
        this.B.bar(light ? neon(light) : metal('#7a5a4c'), p(0, 0.55), p(1, 0.55), 0.035, s.F);
        for (let i = 0; i <= 4; i++) this.B.bar(metal('#5e463f'), p(i / 4, 0), p(i / 4, 1), 0.045, s.F);
        for (let i = 0; i < k; i++) s.block(0.12, run / k, (e * w) / 2, (rise * i) / k - 0.2, (rise * (i + 1)) / k + 0.75, -run / 2 + ((i + 0.5) * run) / k);
      }
    }
    return s;
  }
  // flights zigzagging up the front of a face at z: `n` floors of `rise`. They run along x round `x`.
  // Returns where the top landing is (its x) so the roof can leave its railing open there.
  climb(mat, x, z, n, { rise = 4, run = 7.4, w = 1.7, y = 0, light = '#ff5fa8' } = {}) {
    const land = 1.9;
    let end = 1;
    for (let i = 0; i < n; i++) {
      const lane = i % 2 ? w + 0.16 : 0;
      this.stairs(mat, w, run, rise, x, y + i * rise, z + w / 2 + lane, (end * Math.PI) / 2, { solidUnder: false, light });
      const ly = y + (i + 1) * rise;
      const lx = x + end * (run / 2 + land / 2);
      const deep = w * 2 + 0.16;
      this.slab(mat, land, deep, lx, ly, z + deep / 2, 0.28);
      this.rail(lx + (end * land) / 2, z + 0.05, lx + (end * land) / 2, z + deep, ly, { light });
      this.rail(lx - land / 2, z + deep, lx + land / 2, z + deep, ly, { light });
      // (legs)
      if (i === n - 1 || n > 1) this.B.box(metal('#6b4a40'), 0.18, ly, 0.18, lx + (end * land) / 2 - end * 0.1, 0, z + deep - 0.1, this.F);
      end = -end;
    }
    return x - end * (run / 2 + land / 2);
  }
  act(x, y, z, a) {
    const [wx, wz] = this.at(x, z);
    return this.C.act({ r: 2.4, ...a, to: a.to && this.at(...a.to), x: wx, y: this.y + y, z: wz });
  }
  npc(x, y, z, yaw, act, o = {}) {
    const [wx, wz] = this.at(x, z);
    this.C.npc({ x: wx, y: this.y + y, z: wz, yaw: this.yaw + yaw, act, ...o });
  }
  hang(x, y, z, yaw, w, h, item, o) {
    const [wx, wz] = this.at(x, z);
    return this.C.boards.hang({ x: wx, y: this.y + y, z: wz, yaw: this.yaw + yaw, w, h, ground: this.y + (o?.floor ?? 0) }, item, o);
  }
  kit(name, x, y, z, yaw = 0, k = 1) {
    const [wx, wz] = this.at(x, z);
    this.B.kit(name, wx, this.y + y, wz, this.yaw + yaw, k);
  }
  pit(w, d) {
    addPit(this.x, this.z, w, d);
  }
  // something that moves or is kept apart from the merged city, placed on the plot
  put(obj, x, y, z, yaw = 0) {
    const [wx, wz] = this.at(x, z);
    obj.position.set(wx, this.y + y, wz);
    obj.rotation.y = this.yaw + yaw;
    this.C.scene.add(obj);
    return obj;
  }
  // ----- furniture -----
  table(x, y, z, o = {}) {
    const s = this.sub(x, y, z);
    s.breakable('table', 4, 1, () => s.setTable(0, 0, 0, o), { cloth: o.umbrella });
  }
  setTable(x, y, z, { umbrella = null, seats = 3, act = true } = {}) {
    const B = this.B;
    B.cyl(metal('#5b4640'), 0.05, 0.05, 0.74, x, y, z, this.F, 6);
    B.cyl(matt('#fff1dc'), 0.52, 0.52, 0.05, x, y + 0.74, z, this.F, 14);
    this.post(0.4, x, y, y + 0.8, z);
    if (umbrella) {
      B.cyl(metal('#5b4640'), 0.035, 0.035, 2.5, x, y, z, this.F, 6);
      B.cyl(matt(umbrella), 1.5, 0.06, 0.6, x, y + 2.2, z, this.F, 8, true);
    }
    for (let i = 0; i < seats; i++) {
      const a = (i / seats) * Math.PI * 2 + 0.5;
      const sx = x + Math.sin(a) * 1;
      const sz = z + Math.cos(a) * 1;
      B.cyl(matt('#d9785f'), 0.24, 0.24, 0.46, sx, y, sz, this.F, 10);
      if (act && !i) this.seat(sx, y, sz, a + Math.PI, 0.46);
      else if (i === 1 && (this.x * 7 + this.z * 3) % 2 > 0.6) this.npc(sx, y - 0.02, sz, a + Math.PI, 'sit', { chair: true });
    }
  }
  seat(x, y, z, yaw, h = 0.46, o = {}) {
    this.act(x, y, z, { r: 1.5, kind: 'sit', verb: 'Sit', label: 'here', seat: { yaw: this.yaw + yaw, h }, ...o });
  }
  bench(x, z, yaw = 0, y = 0) {
    const f = this.sub(x, y, z, yaw);
    f.breakable('bench', 10, 1.1, () => {
      this.B.box(stone('#f3cdb8'), 2.1, 0.12, 0.55, 0, 0.4, 0, f.F);
      for (const s of [-1, 1]) this.B.box(stone('#c67865'), 0.26, 0.4, 0.5, s * 0.75, 0, 0, f.F);
      this.B.box(neon('#22d3e0'), 1.7, 0.03, 0.04, 0, 0.36, 0.26, f.F);
      f.block(2.1, 0.5, 0, 0, 0.5, 0);
      f.seat(0, 0, 0.1, 0, 0.5);
    });
  }
  stringLights(x0, y0, z0, x1, y1, z1, sag = 0.7, color = '#ffd27a') {
    const n = Math.max(4, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.2));
    this.B.cable(matt('#2b2230'), [x0, y0, z0], [x1, y1, z1], sag, 0.02, this.F);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const g = new THREE.OctahedronGeometry(0.1);
      g.translate(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t) - 0.1, z0 + (z1 - z0) * t);
      this.B.put(neon(color), g, this.F);
    }
  }
}
export { matt, metal, stone, neon, glass, M, tint };
