// Getting about on foot when a wall's in the way: vault what's low, pull up onto what's in reach, climb
// the front of a building to its roof, hang on at the top, leap off backwards. The walls and roofs come
// from phys.js; how far a balcony sticks out is kept from when it was built.
import * as THREE from 'three';
import { registerPose } from '../characters.js';
import { collide, floorAt, wallsNear, inside } from './phys.js';
import { ground } from './plan.js';

const ease = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, k) => a + (b - a) * k;
const REACH = 1.75; // from the feet to a hand on the ledge

export function createMoves(C, state, sfx) {
  const P = state.pos;
  const ray = new THREE.Ray();
  const from = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const back = new THREE.Matrix4();
  const M = { on: null, u: 0, scan, start, vaultable, leap, gap, update, stop: () => (M.on = null), climbed: 0, look };

  // what's straight ahead, within `reach` of the chest: how high, what's on top, and what's behind it
  function scan(h, reach = 0.6) {
    const dx = Math.sin(h);
    const dz = Math.cos(h);
    let best = null;
    let bt = reach + 0.36;
    for (const b of wallsNear(P.x + dx * 0.5, P.z + dz * 0.5)) {
      if (!b.on || b.soft || b.y1 < P.y + 0.58 || b.y0 > P.y + 1.6 || b.r < 0.2 || (b.r < 0.7 && b.y1 > P.y + 2.3)) continue;
      const ox = P.x - b.x;
      const oz = P.z - b.z;
      let t;
      let nx;
      let nz;
      if (b.r !== undefined) {
        const k = ox * dx + oz * dz;
        const q = k * k - (ox * ox + oz * oz - b.r * b.r);
        if (q < 0) continue;
        t = -k - Math.sqrt(q);
        nx = (ox + dx * t) / b.r;
        nz = (oz + dz * t) / b.r;
      } else {
        const lx = ox * b.c - oz * b.s;
        const lz = ox * b.s + oz * b.c;
        const vx = dx * b.c - dz * b.s;
        const vz = dx * b.s + dz * b.c;
        const tx = Math.abs(vx) < 1e-6 ? (Math.abs(lx) < b.hw ? -1e9 : 1e9) : (-Math.sign(vx) * b.hw - lx) / vx;
        const tz = Math.abs(vz) < 1e-6 ? (Math.abs(lz) < b.hd ? -1e9 : 1e9) : (-Math.sign(vz) * b.hd - lz) / vz;
        t = Math.max(tx, tz);
        if (tx > tz ? Math.abs(lz + vz * t) > b.hd : Math.abs(lx + vx * t) > b.hw) continue;
        const ax = tx > tz ? -Math.sign(vx) : 0;
        const az = tx > tz ? 0 : -Math.sign(vz);
        nx = ax * b.c + az * b.s;
        nz = -ax * b.s + az * b.c;
      }
      if (t < -0.3 || t > bt || nx * dx + nz * dz > -0.55) continue;
      bt = t;
      best = { b, nx, nz, x: P.x + dx * t, z: P.z + dz * t };
    }
    if (!best) return null;
    const { nx, nz, x, z } = best;
    // (one wall may stand on another)
    let top = best.b.y1;
    for (let k = 0; k < 4; k++) {
      let more = false;
      for (const b of wallsNear(x, z)) if (b.on && !b.soft && b.r === undefined && b.y0 <= top + 0.3 && b.y1 > top + 0.05 && within(b, x - nx * 0.15, z - nz * 0.15)) (top = b.y1), (more = true);
      if (!more) break;
    }
    const s = { ...best, top, h: top - P.y, stand: null, over: null };
    for (const d of [0.55, 0.9]) {
      const f = floorAt(x - nx * d, z - nz * d, top + 0.3, 0.15);
      if (Math.abs(f - top) < 0.75 && f > P.y + 0.4 && !collide(x - nx * d, z - nz * d, 0.28, f, 1.6, 0.5).hit) {
        s.stand = [x - nx * d, f, z - nz * d];
        break;
      }
    }
    for (const d of [0.7, 1.1, 1.6, 2.1]) {
      const px = x - nx * d;
      const pz = z - nz * d;
      if (within(best.b, px, pz)) continue;
      const o = collide(px, pz, 0.34, P.y, 1.7, 0.58);
      if (o.hit && Math.hypot(o.x - px, o.z - pz) > 0.25) continue;
      if (someone(px, pz)) continue;
      const f = floorAt(px, pz, P.y + 0.6, 0);
      if (f > -40) s.over = [px, f, pz];
      break;
    }
    return s;
  }
  // (nobody sitting where you'd land)
  const someone = (x, z) => C.npcs?.some((p) => Math.abs(p.x - x) < 0.6 && Math.abs(p.z - z) < 0.6 && Math.abs(p.y - P.y) < 1.2);
  const within = (b, x, z) => {
    const dx = x - b.x;
    const dz = z - b.z;
    return b.r !== undefined ? Math.hypot(dx, dz) < b.r : Math.abs(dx * b.c - dz * b.s) < b.hw && Math.abs(dx * b.s + dz * b.c) < b.hd;
  };
  // straight ahead first, then a little to either side: near enough is good enough
  function look(h, reach) {
    let some = null;
    for (const a of [0, 0.35, -0.35, 0.7, -0.7]) {
      const s = scan(h + a, reach);
      if (s && (s.stand || s.over)) return s;
      some ||= s;
    }
    return some;
  }
  // low enough to take in your stride?
  function vaultable(s) {
    return s && s.h <= 1.35 && ((s.over && P.y - s.over[1] < 1.6) || s.stand);
  }

  // begin whatever suits: returns false if there's nothing to be done with it
  function start(s, { climb = true } = {}) {
    if (!s) return false;
    const h = Math.atan2(-s.nx, -s.nz);
    const go = (kind, dur, to) => {
      M.on = { kind, dur, t: 0, from: P.clone(), to: to && new THREE.Vector3(...to), h, s, speed: state.speed };
      state.vy = state.vx = state.vz = state.air = 0;
      return true;
    };
    if (s.h <= 1.35 && s.over) {
      const drop = P.y - s.over[1];
      sfx('jump', { gap: 0.2 });
      return go('vault', Math.max(0.42, 0.62 - state.speed * 0.022), [s.over[0], drop > 1.2 ? P.y : s.over[1], s.over[2]]);
    }
    if (s.h <= 2.7 && s.stand) return go('mantle', 0.32 + Math.max(0.3, s.h) * 0.2, s.stand);
    // too thin to stand on, but not too high to go over
    if (s.h <= 2.3 && s.over && P.y - s.over[1] < 1.2 && P.y - ground(P.x, P.z) > 3) {
      sfx('jump', { gap: 0.2 });
      return go('vault', 0.55 + s.h * 0.16, s.over);
    }
    if (climb && s.h > 1.35 && s.stand) {
      go('climb', 0);
      M.climbed = 0;
      Object.assign(M.on, { faces: new Map(), out: 0, solids: C.B.solidsNear(s.x, s.z), base: [s.x, s.z], side: 0, move: 0 });
      return true;
    }
    return false;
  }
  // how far the building stands out from its wall, at this height: its bays, balconies and ledges
  function sticksOut(o, side, y) {
    const k = `${Math.round(side / 0.7)},${Math.round(y / 0.4)}`;
    if (!o.faces.has(k)) {
      const { nx, nz } = o.s;
      let most = 0;
      for (const { b, inv } of o.solids) {
        ray.origin.set(P0.x + nx * 2.6, Math.round(y / 0.4) * 0.4, P0.z + nz * 2.6);
        ray.direction.set(-nx, 0, -nz);
        ray.applyMatrix4(inv);
        const at = ray.intersectBox(b, hit);
        if (!at) continue;
        const d = hit.applyMatrix4(back.copy(inv).invert()).sub(from.set(P0.x, 0, P0.z));
        const out = d.x * nx + d.z * nz;
        if (out < 2.5 && out > most) most = out;
      }
      o.faces.set(k, Math.min(1.8, most));
    }
    return o.faces.get(k);
  }
  const P0 = { x: 0, z: 0 };

  // an edge just ahead, and a roof, a bridge or a ledge beyond it that a good jump would reach: the jump
  // (up, and how fast) that lands well on it
  function gap(h0, near) {
    let best = null;
    for (const a of [0, 0.16, -0.16, 0.32, -0.32]) {
      const h = h0 + a;
      const dx = Math.sin(h);
      const dz = Math.cos(h);
      let edge = -1;
      for (let d = 0.2; d <= near; d += 0.2) if (floorAt(P.x + dx * d, P.z + dz * d, P.y + 0.3, 0.3) < P.y - 1.2) {
        edge = d;
        break;
      }
      if (edge < 0) continue;
      for (let d = edge + 1; d < edge + 9.5; d += 0.3) {
        const x = P.x + dx * d;
        const z = P.z + dz * d;
        const y = floorAt(x, z, P.y + 1.3, 0);
        if (y < P.y - 7 || y < ground(x, z) + 2.5) continue;
        // (room to come down on, not just a rail)
        const x1 = x + dx * 0.75;
        const z1 = z + dz * 0.75;
        if (Math.abs(floorAt(x1, z1, y + 0.7, 0) - y) > 0.7 || collide(x1, z1, 0.3, y, 1.7, 0.2).hit) continue;
        const vy = y > P.y + 0.4 ? 7.6 : 6.6;
        const top = P.y + (vy * vy) / 36;
        const t = vy / 18 + Math.sqrt((2 * Math.max(0.05, top - y)) / 25);
        const v = (d + 0.75) / t;
        if (v > 11.6) break;
        const w = Math.abs(a) * 4 + v * 0.1;
        if (!best || w < best.w) best = { w, vy, v: Math.max(5, v), h, x: x1, y, z: z1, d };
        break;
      }
    }
    return best;
  }

  function leap() {
    const o = M.on;
    if (!o || o.kind !== 'climb') return false;
    M.on = null;
    state.heading = Math.atan2(o.s.nx, o.s.nz);
    state.speed = 5.5;
    state.vy = 5.2;
    state.air = 0.13;
    state.peak = P.y;
    sfx('jump');
    return true;
  }

  function update(dt, ix, iz, run) {
    const o = M.on;
    o.t += dt;
    state.air = 0;
    state.vy = 0;
    state.peak = P.y;
    state.heading += Math.atan2(Math.sin(o.h - state.heading), Math.cos(o.h - state.heading)) * Math.min(1, dt * 14);
    if (o.kind === 'climb') {
      const { nx, nz, top, b } = o.s;
      const pace = run ? 4.6 : 2.9;
      const up = Math.max(-1.4, Math.min(1, iz)) * pace;
      // along the wall, as long as there's wall
      if (Math.abs(ix) > 0.2) {
        const st = ix * pace * 0.75 * dt;
        const x = o.base[0] + nz * st;
        const z = o.base[1] - nx * st;
        if (within(b, x - nx * 0.2 + nz * Math.sign(st) * 0.3, z - nz * 0.2 - nx * Math.sign(st) * 0.3) && !inside(x + nx * 0.7, P.y + 1, z + nz * 0.7)) (o.base = [x, z]), (o.side += st);
      }
      P0.x = o.base[0];
      P0.z = o.base[1];
      const y = P.y + up * dt;
      const g = floorAt(o.base[0] + nx * 0.6, o.base[1] + nz * 0.6, P.y + 0.3, 0.2);
      if (up < 0 && y < g + 0.05) {
        P.y = g;
        M.on = null;
        return;
      }
      P.y = Math.min(y, top - REACH + 0.02);
      M.climbed += (Math.abs(P.y - o.from.y) > 0 ? up * dt : 0) + Math.abs(ix) * pace * 0.75 * dt;
      o.move = Math.abs(up) + Math.abs(ix);
      let out = 0;
      for (const e of [0.1, 0.5, 0.9, 1.3, 1.7, 2.1]) if (P.y + e < top - 0.1) out = Math.max(out, sticksOut(o, o.side, P.y + e));
      o.out += (out - o.out) * Math.min(1, dt * 7);
      const d = 0.34 + o.out;
      const k = Math.min(1, dt * 12);
      P.x += (o.base[0] + nx * d - P.x) * k;
      P.z += (o.base[1] + nz * d - P.z) * k;
      state.speed = 0;
      if (up > 0 && P.y >= top - REACH) {
        for (const e of [0.55, 0.9, 1.4]) {
          const x = o.base[0] - nx * e;
          const z = o.base[1] - nz * e;
          const f = floorAt(x, z, top + 0.3, 0.15);
          if (Math.abs(f - top) < 0.75 && !collide(x, z, 0.28, f, 1.6, 0.5).hit) {
            M.on = { kind: 'mantle', dur: 0.7, t: 0, from: P.clone(), to: new THREE.Vector3(x, f, z), h: o.h, s: o.s, speed: 1, hung: true };
            return;
          }
        }
      }
      return;
    }
    const u = Math.min(1, o.t / o.dur);
    M.u = u;
    if (o.kind === 'vault') {
      P.x = lerp(o.from.x, o.to.x, u);
      P.z = lerp(o.from.z, o.to.z, u);
      const mid = (o.from.y + o.to.y) / 2;
      P.y = lerp(o.from.y, o.to.y, u) + 4 * u * (1 - u) * Math.max(0.3, o.s.top - 0.32 - mid);
      state.speed = Math.max(3.4, o.speed * 0.94);
    } else {
      // up to the ledge, then over it
      const a = o.hung ? 0.12 : 0.5;
      const lift = Math.max(o.from.y, o.to.y - 1.05);
      if (u < a) P.y = lerp(o.from.y, lift, ease(u / a));
      else {
        const k = ease((u - a) / (1 - a));
        P.y = lerp(lift, o.to.y, Math.min(1, k * 1.35));
        P.x = lerp(o.from.x, o.to.x, Math.max(0, k * 1.3 - 0.3));
        P.z = lerp(o.from.z, o.to.z, Math.max(0, k * 1.3 - 0.3));
      }
      state.speed = Math.min(3, o.speed);
    }
    if (u >= 1) {
      P.copy(o.to);
      M.on = null;
      state.peak = P.y;
    }
  }
  // what the body's doing: read by the poses below
  M.pose = (player) => {
    const o = M.on;
    if (!o) return null;
    player.mv = { u: M.u, k: M.climbed, still: (o.move || 0) < 0.1, hung: o.hung };
    return o.kind;
  };
  return M;
}

registerPose('climb', (p, { hips, chest, head, armL, armR, legL, legR }, ph) => {
  const s = Math.sin((p.mv?.k || 0) * 4.6);
  hips.position.z = -0.08;
  chest.rotation.x = 0.02;
  chest.rotation.y = s * 0.1;
  hips.rotation.z = s * 0.06;
  head.rotation.x = -0.3 + Math.sin(ph * 0.8) * 0.04;
  for (const [arm, leg, k] of [[armL, legR, s], [armR, legL, -s]]) {
    arm.shoulder.rotation.set(-2.45 - k * 0.45, 0, -arm.side * 0.12);
    arm.elbow.rotation.x = -0.75 + k * 0.55;
    leg.hip.rotation.x = -0.95 - k * 0.55;
    leg.knee.rotation.x = 1.45 + k * 0.5;
  }
}, [1.0, 1.0]);
registerPose('vault', (p, { hips, chest, head, armL, armR, legL, legR }) => {
  const u = p.mv?.u || 0;
  const k = Math.sin(Math.PI * Math.min(1, u * 1.1));
  hips.position.y = 0.95 - k * 0.12;
  hips.rotation.set(k * 0.35, 0, -k * 0.55);
  chest.rotation.set(0.15 + k * 0.2, k * 0.3, k * 0.2);
  head.rotation.x = -0.2 * k;
  armR.shoulder.rotation.set(-0.55 * k, 0, 0.25 * k);
  armR.elbow.rotation.x = -0.1;
  armL.shoulder.rotation.set(0.5 * k, 0, -0.9 * k);
  armL.elbow.rotation.x = -0.5;
  legL.hip.rotation.x = -1.5 * k;
  legR.hip.rotation.x = -1.15 * k;
  legL.knee.rotation.x = 0.9 * k + 0.1;
  legR.knee.rotation.x = 1.5 * k + 0.1;
});
registerPose('mantle', (p, { hips, chest, head, armL, armR, legL, legR }) => {
  const u = p.mv?.u || 0;
  const a = p.mv?.hung ? 0.12 : 0.5;
  const k = u < a ? 0 : ease((u - a) / (1 - a));
  const crouch = Math.sin(Math.PI * Math.min(1, k * 1.05));
  for (const arm of [armL, armR]) {
    arm.shoulder.rotation.set(lerp(-2.95, -0.35, Math.min(1, k * 1.6)), 0, -arm.side * 0.1);
    arm.elbow.rotation.x = lerp(-0.25, -0.35, k) - crouch * 0.7;
  }
  chest.rotation.x = crouch * 0.75;
  head.rotation.x = -0.35 * (1 - k);
  hips.position.y = 0.95 - crouch * 0.28;
  legL.hip.rotation.x = -crouch * 1.75;
  legL.knee.rotation.x = 0.35 * (1 - k) + crouch * 1.7;
  legR.hip.rotation.x = 0.1 - crouch * 0.4;
  legR.knee.rotation.x = 0.55 * (1 - k) + crouch * 1.1;
}, [0.5, 0.5]);
// out of a long drop: over the shoulder and back to the feet
registerPose('roll', (p, { hips, chest, head, armL, armR, legL, legR }) => {
  const u = p.mv?.u || 0;
  const k = Math.min(1, Math.sin(Math.PI * u) * 1.7);
  hips.rotation.x = Math.PI * 2 * ease(u);
  hips.position.y = 0.95 - k * 0.5;
  chest.rotation.x = k * 0.95;
  head.rotation.x = k * 0.7;
  for (const l of [legL, legR]) (l.hip.rotation.x = -k * 2.0), (l.knee.rotation.x = k * 2.0);
  for (const a of [armL, armR]) (a.shoulder.rotation.x = -k * 1.2), (a.elbow.rotation.x = -0.2 - k * 1.3);
});
// a hard stop before turning back
registerPose('skid', (p, { hips, chest, armL, armR, legL, legR }) => {
  hips.rotation.x = -0.3;
  hips.position.y = 0.84;
  chest.rotation.x = 0.32;
  legL.hip.rotation.x = -0.75;
  legL.knee.rotation.x = 0.35;
  legR.hip.rotation.x = 0.1;
  legR.knee.rotation.x = 0.95;
  armL.shoulder.rotation.set(0.5, 0, -0.7);
  armR.shoulder.rotation.set(-0.6, 0, 0.6);
  armL.elbow.rotation.x = armR.elbow.rotation.x = -0.8;
});
