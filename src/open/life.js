// The moving city: traffic that keeps left and goes round the roundabouts, people at work and walking,
// and every vehicle you can take.
import * as THREE from 'three';
import { ROADS, NODES, NODE_R, NODE_Y, ground, roadsAt } from './plan.js';
import { floorAt, collide, inWater, surface } from './phys.js';
import { CARS, MOTO, rideSpec } from '../carspecs.js';
import { rideModel } from '../ridemodels.js';
import { makeCar, makeMotorbike } from '../vehicles.js';
import { createDrive } from '../cardrive.js';
import { makePerson, animate, hit } from '../characters.js';

const TAU = Math.PI * 2;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const CYCLE = { id: 'cycle', model: 'cycle', name: 'A town bicycle', short: 'bicycle', icon: '🚲', color: '#ff7eb0', colours: ['#ff7eb0', '#4fc4c0', '#ffd34d'], sound: null, drive: { bike: true, electric: true, top: 13, launch: 5.5, grip: 1.2, offroad: 0.8, steer: 0.6, steerRate: 6, a: 0.55, b: 0.55 }, size: { half: 0.3, len: 0.35, r: 0.4 } };

function makeRide(spec, color) {
  const obj = rideModel(spec.model, color) || (spec.id === 'moto' || spec.id === 'cycle' ? makeMotorbike(color) : makeCar(color));
  return obj;
}

// ---------- vehicles standing about, yours to take ----------
export function createGarage(C) {
  const all = [];
  const cars = CARS;
  let k = 0;
  const add = (spec, x, z, yaw, y = null) => {
    const color = pick(spec.colours || [spec.color]);
    const v = { spec: spec.id === 'cycle' ? spec : rideSpec(spec), obj: makeRide(spec, color), x, z, heading: yaw, y: y ?? floorAt(x, z, 60, 0), color };
    v.obj.position.set(x, v.y, z);
    v.obj.rotation.y = yaw;
    C.scene.add(v.obj);
    all.push(v);
    return v;
  };
  for (const [x, z, yaw] of C.parked) add(cars[k++ % cars.length], x, z, yaw, ground(x, z) + 0.14);
  for (const [x, z, yaw, kind] of C.parkedBikes) add(kind === 'moto' ? MOTO : CYCLE, x, z, yaw, ground(x, z) + 0.14);
  for (const [x, z, yaw] of C.parkedDune) add(cars.find((c) => c.id === 'dune'), x, z, yaw, ground(x, z) + 0.14);
  return {
    all, add,
    update(P) {
      for (const v of all) if (!v.driven) v.obj.visible = Math.hypot(v.x - P.x, v.z - P.z) < 110;
    },
    near(x, y, z, r = 3) {
      let best = null;
      let bd = r;
      for (const v of all) {
        const d = Math.hypot(v.x - x, v.z - z);
        if (!v.driven && d < bd && Math.abs(v.y - y) < 2) (bd = d), (best = v);
      }
      return best;
    },
  };
}

// ---------- driving ----------
export function createDriver(C, fx, sfx) {
  let V = null;
  let D = null;
  const S = { on: false, x: 0, y: 0, z: 0, heading: 0, v: 0, air: 0, vy: 0, pitch: 0, roll: 0 };
  const rig = new THREE.Group();
  const seat = new THREE.Group();
  const vel = { x: 0, z: 0 };
  let stuck = 0;
  let last = null;
  const eng = { on: false };
  function take(v, player) {
    V = v;
    v.driven = true;
    D = createDrive(v.spec.drive);
    D.heading = v.heading;
    Object.assign(S, { on: true, x: v.x, y: v.y, z: v.z, heading: v.heading, vy: 0, air: 0, pitch: 0, roll: 0, spec: v.spec });
    const u = v.obj.userData;
    v.obj.rotation.set(0, v.heading, 0, 'YXZ');
    v.obj.visible = true;
    v.obj.add(seat);
    seat.position.set(u.mount?.seatX || 0, 0, 0);
    if (u.hide) player.root.visible = false;
    else {
      player.root.visible = true;
      seat.add(player.root);
      player.root.position.set(0, 0, 0);
      player.root.rotation.set(0, 0, 0);
      player.mount = u.mount;
    }
    last = [S.x, S.y, S.z, S.heading];
  }
  function leave(player, home) {
    if (!V) return null;
    const v = V;
    Object.assign(v, { x: S.x, y: S.y, z: S.z, heading: D.heading, driven: false });
    v.obj.rotation.set(S.pitch, v.heading, 0, 'YXZ');
    home.add(player.root);
    player.root.visible = true;
    player.mount = null;
    V = D = null;
    S.on = false;
    eng.on = false;
    return v;
  }
  function onMove(dx, dz, h) {
    let x = S.x + dx;
    let z = S.z + dz;
    const Z = V.spec.size;
    const s = Math.sin(h);
    const c = Math.cos(h);
    let bump = null;
    const reach = Z.len + (V.spec.id === 'moto' || V.spec.id === 'cycle' ? 0.2 : 0.35);
    for (const e of [1, -1]) {
      const px = x + s * reach * e;
      const pz = z + c * reach * e;
      const o = collide(px, pz, Z.r, S.y + 0.05, 1.3, 0.28);
      if (o.hit) {
        bump = [o.nx, o.nz];
        x += o.x - px;
        z += o.z - pz;
      }
      for (const t of C.traffic?.cars || []) {
        if (t.v3 === V || Math.abs(t.y - S.y) > 2) continue;
        const ex = px - t.x;
        const ez = pz - t.z;
        const d = Math.hypot(ex, ez);
        if (d < 1.9 && d > 0.01) {
          x += (ex / d) * (1.9 - d);
          z += (ez / d) * (1.9 - d);
          bump = [ex / d, ez / d];
          t.hit(-ex / d, -ez / d, Math.abs(D.u));
        }
      }
      for (const t of C.garage.all) {
        if (t.driven || Math.abs(t.y - S.y) > 2) continue;
        const ex = px - t.x;
        const ez = pz - t.z;
        const d = Math.hypot(ex, ez);
        const R = Z.r + (t.spec.size.r || 0.9);
        if (d < R && d > 0.01) {
          // parked ones get shoved
          t.x -= (ex / d) * (R - d) * 0.7;
          t.z -= (ez / d) * (R - d) * 0.7;
          t.obj.position.set(t.x, t.y, t.z);
          bump = [ex / d, ez / d];
        }
      }
    }
    // a wall of ground (a kerb is fine)
    const f = floorAt(x + s * reach * Math.sign(D.u || 1), z + c * reach * Math.sign(D.u || 1), S.y, 1.1);
    if (f > S.y + 1.05 && S.air < 0.1) return;
    S.x = x;
    S.z = z;
    if (bump) {
      D.vel(vel);
      const k = vel.x * bump[0] + vel.z * bump[1];
      if (k < 0) {
        D.setVel(vel.x - bump[0] * k * 1.25, vel.z - bump[1] * k * 1.25);
        if (k < -4) {
          sfx('crash', { gap: 0.4 });
          fx?.sparks(x - bump[0], S.y + 0.5, z - bump[1], 14, vel);
          S.jolt = Math.min(1, -k / 14);
        }
      }
    }
  }
  function reset() {
    let best = null;
    let bd = 1e9;
    for (const r of ROADS) for (const p of r.s) {
      const d = Math.hypot(p.x - S.x, p.z - S.z) + Math.abs(p.y - S.y) * 4;
      if (d < bd) (bd = d), (best = [p, r]);
    }
    const [p, r] = best;
    S.x = p.x + p.tz * r.half * 0.5;
    S.z = p.z - p.tx * r.half * 0.5;
    S.y = p.y + 0.4;
    S.vy = 0;
    D.heading = Math.atan2(p.tx, p.tz);
    D.setVel(0, 0);
    D.stop?.();
  }
  function update(dt, inp, t) {
    const u = V.obj.userData;
    const bike = !!V.spec.drive.bike;
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    const L = V.spec.size.len + 0.45;
    const gnd = floorAt(S.x, S.z, S.y, 0.9);
    const kind = floorAt.kind;
    const surf = kind === 'grass' ? surface(S.x, S.z) : 'road';
    const front = floorAt(S.x + s * L, S.z + c * L, S.y, 1);
    const back = floorAt(S.x - s * L, S.z - c * L, S.y, 1);
    const left = floorAt(S.x + c * 0.8, S.z - s * 0.8, S.y, 0.9);
    const right = floorAt(S.x - c * 0.8, S.z + s * 0.8, S.y, 0.9);
    const grounded = S.y - gnd < 0.22;
    const slope = Math.max(-0.7, Math.min(0.7, Math.atan2(front - back, L * 2)));
    const bank = Math.max(-0.4, Math.min(0.4, Math.atan2(left - right, 1.6)));
    if (bike && inp.hop && grounded) (S.vy = V.spec.id === 'cycle' ? 4 : 5), (S.y += 0.23), sfx('jump', { gap: 0.3 });
    D.step(dt, inp, { grounded, surface: surf, slope: grounded ? slope : 0, bank: grounded ? bank : 0 }, onMove);
    const g2 = floorAt(S.x, S.z, S.y, 0.9);
    if (S.y - g2 < 0.22 && S.vy <= 0.05) {
      if (S.air > 0.35) {
        S.jolt = Math.min(1, S.air * 0.6);
        sfx('land', { gap: 0.2 });
        fx?.dust(S.x, g2, S.z, surf, S.air * 6);
        if (S.air > 1) C.toast(`<b>🛞 ${S.air.toFixed(1)} s in the air!</b>`, 1500);
      }
      // carries its climb over a crest
      const up = (g2 - S.y) / Math.max(dt, 0.008);
      S.y = g2;
      S.vy = 0;
      S.climb = Math.max(-6, Math.min(11, D.u * Math.sin(slope)));
      S.air = 0;
      if (up > 30) S.climb = 0;
    } else {
      if (S.air === 0) S.vy = Math.max(S.vy, S.climb || 0);
      S.air += dt;
      S.vy -= 15 * dt;
      S.y = Math.max(g2, S.y + S.vy * dt);
    }
    if (inWater(S.x, S.z, S.y + 0.4) || S.y < -8) {
      sfx('splash');
      fx?.splash(S.x, -1, S.z);
      C.toast('<b>Splash!</b> Back on the road.', 2000);
      reset();
    }
    const k = Math.min(1, dt * (grounded ? 12 : 1.6));
    const air = S.air > 0.12;
    S.pitch += ((air ? -Math.atan2(S.vy, Math.max(6, Math.abs(D.u))) * 0.6 : -slope) - S.pitch) * k;
    S.roll += ((bike ? Math.max(-0.8, Math.min(0.8, -Math.atan((D.u * D.r) / 9.8))) : air ? 0 : bank) - S.roll) * Math.min(1, dt * 9);
    S.heading = D.heading;
    S.v = D.u;
    S.jolt = Math.max(0, (S.jolt || 0) - dt * 2.6);
    V.obj.position.set(S.x, S.y - (S.jolt || 0) * 0.08, S.z);
    V.obj.rotation.set(S.pitch, D.heading, S.roll, 'YXZ');
    if (!bike && u.body) {
      u.body.rotation.set(D.dive, 0, D.roll);
      seat.rotation.set(D.dive, 0, D.roll);
    } else seat.rotation.set(0, 0, 0);
    u.steer?.(D.steer);
    u.spin?.(D.u * dt);
    const v = Math.hypot(D.u, D.w);
    const slide = grounded && surf === 'road' ? Math.max(0, Math.min(1.5, Math.max(D.slipR - 1.05, D.lock ? 0.7 : 0, D.spin * 0.8) * Math.min(1, v / 5 + D.spin))) : 0;
    if (fx && u.axles) {
      const A = u.axles;
      D.vel(vel);
      for (const e of [1, -1]) {
        const wx = S.x + s * A.b + c * e * A.x;
        const wz = S.z + c * A.b - s * e * A.x;
        if (slide > 0.12) fx.smoke(wx, g2 + 0.12, wz, slide, dt, vel);
        fx.mark(e === 1 ? 0 : 1, wx, g2, wz, s, c, slide > 0.18 ? Math.min(0.62, slide * 0.7) : 0);
        if (surf !== 'road' && grounded && v > 5) fx.trail(wx, g2 + 0.1, wz, surf, Math.min(1, (v - 5) / 18), dt, vel);
      }
      if (D.boosting > 0.3) fx.flame(S.x - s * (A.f + 0.75), S.y + 0.38, S.z - c * (A.f + 0.75), s, c, D.boosting, dt, vel);
    }
    Object.assign(eng, { on: V.spec.id !== 'cycle', kind: V.spec.sound, rpm: D.spec.electric ? D.rpm : D.rpm / D.spec.redline, load: D.thr, slip: slide, off: surf === 'road' ? 0 : Math.min(1, v / 22), boost: D.boosting, v, air, shift: D.shift });
    // people in the way are knocked over (they get up again)
    if (v > 3) for (const p of C.people?.near(S.x, S.z, 2.1) || []) if (Math.abs(p.p.root.position.y - S.y) < 2) C.people.knock(p, s, c, v);
    stuck = inp.throttle && v < 0.4 ? stuck + dt : 0;
    return stuck > 4;
  }
  return { S, take, leave, update, reset, eng, last: () => last, get car() { return V; }, get D() { return D; }, rig };
}

// ---------- traffic ----------
export function createTraffic(C, count) {
  const roads = ROADS.filter((r) => r.a && r.b);
  const out = {};
  for (const r of roads) {
    (out[r.a] ||= []).push([r, 1]);
    (out[r.b] ||= []).push([r, -1]);
  }
  const lane = (r, outer) => (r.half > 9 ? (outer ? 6.9 : 3.2) : r.half > 6 ? 3.5 : 2.6);
  // a road in one direction, in the left lane, from roundabout edge to roundabout edge
  function along(r, dir, outer) {
    const L = lane(r, outer);
    const pts = [];
    const s = dir > 0 ? r.s : [...r.s].reverse();
    const A = NODES[dir > 0 ? r.a : r.b];
    const E = NODES[dir > 0 ? r.b : r.a];
    s.forEach((p, i) => {
      if (Math.hypot(p.x - A[0], p.z - A[1]) < NODE_R + 1 || Math.hypot(p.x - E[0], p.z - E[1]) < NODE_R + 1) return;
      if (i % 2 && i > 3) return;
      pts.push([p.x + p.tz * dir * L, p.y + 0.06, p.z - p.tx * dir * L]);
    });
    return pts;
  }
  const next = (node, from) => {
    const o = out[node].filter(([r]) => r !== from);
    return pick(o.length ? o : out[node]);
  };
  // the way round a roundabout, from where you are to the start of the next road (clockwise)
  function round(node, a, b) {
    const [x, z] = NODES[node];
    const R = 15.6;
    const y = NODE_Y[node] + 0.08;
    const t0 = Math.atan2(a[2] - z, a[0] - x);
    let t1 = Math.atan2(b[2] - z, b[0] - x);
    const in0 = t0 + 0.3;
    while (t1 - 0.3 < in0 + 0.05) t1 += TAU;
    const pts = [];
    const n = Math.max(2, Math.ceil((t1 - 0.3 - in0) / 0.2));
    for (let i = 0; i <= n; i++) {
      const t = in0 + ((t1 - 0.3 - in0) * i) / n;
      pts.push([x + Math.cos(t) * R, y, z + Math.sin(t) * R]);
    }
    return pts;
  }
  const cars = [];
  const bag = CARS.flatMap((c) => Array(Math.round((c.traffic || 0) * 2)).fill(c));
  function start(c, P, wide) {
    // somewhere out of sight, on a road near enough to matter
    for (let i = 0; i < 60; i++) {
      const r = pick(roads);
      const p = pick(r.s);
      const d = Math.hypot(p.x - P.x, p.z - P.z);
      if (d < (wide ? 25 : 170) || d > 300) continue;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const pts = along(r, dir, c.outer);
      let k = 0;
      let bd = 1e9;
      pts.forEach((q, j) => {
        const e = Math.hypot(q[0] - p.x, q[2] - p.z);
        if (e < bd) (bd = e), (k = j);
      });
      if (k > pts.length - 4) continue;
      if (cars.some((o) => o !== c && Math.hypot(o.x - pts[k][0], o.z - pts[k][2]) < 14)) continue;
      Object.assign(c, { road: r, dir, pts, i: k, u: 0, v: 6, round: false, slow: false, ox: 0, oz: 0, kx: 0, kz: 0, cruise: (r.highway ? 17 : 10) + Math.random() * 4, on: true });
      [c.x, c.y, c.z] = pts[k];
      c.h = Math.atan2(pts[k + 1][0] - c.x, pts[k + 1][2] - c.z);
      return;
    }
    c.on = false;
  }
  for (let i = 0; i < count; i++) {
    const moto = i % 6 === 5;
    const spec = moto ? MOTO : pick(bag);
    const color = pick(spec.colours);
    const obj = makeRide(spec, color);
    const c = { spec, color, obj, on: false, outer: Math.random() < 0.6, x: 0, y: -99, z: 0, h: 0, v: 0, kx: 0, kz: 0, wait: 0, roll: 0 };
    if (moto && obj.userData.mount) {
      const p = makePerson({ seed: i * 0.37 });
      obj.add(p.root);
      p.mount = obj.userData.mount;
      c.rider = p;
    }
    c.hit = (nx, nz, v) => {
      c.kx = nx * Math.min(7, 2 + v * 0.35);
      c.kz = nz * Math.min(7, 2 + v * 0.35);
      c.wait = 1.6;
      C.sfx('horn', { pos: obj.position, gap: 1.2 });
    };
    C.scene.add(obj);
    cars.push(c);
  }
  let first = true;
  const v3 = new THREE.Vector3();
  function update(t, dt, P) {
    for (const c of cars) {
      const far = Math.hypot(c.x - P.x, c.z - P.z);
      if (c.taken) {
        if (far > 60) c.taken = false;
        c.on = false;
        c.obj.visible = false;
        if (c.taken) continue;
      }
      if (!c.on || far > 320) start(c, P, first);
      c.obj.visible = c.on && far < 240;
      if (!c.on) continue;
      // slow down for whatever is ahead
      let want = c.cruise * (c.slow ? 0.62 : 1);
      const sx = Math.sin(c.h);
      const sz = Math.cos(c.h);
      const look = 5 + c.v * 0.9;
      const block = (x, z, y, r = 1.7) => {
        const dx = x - c.x;
        const dz = z - c.z;
        const f = dx * sx + dz * sz;
        if (f < 0.5 || f > look + 3 || Math.abs(y - c.y) > 2.4) return;
        if (Math.abs(dx * sz - dz * sx) < r) want = Math.min(want, Math.max(0, (f - 5.2) * 0.9));
      };
      for (const o of cars) if (o !== c && o.on && c.patience < 6) block(o.x, o.z, o.y);
      block(P.x, P.z, P.y, 2);
      for (const g of C.garage.all) if (Math.abs(g.x - c.x) < 20 && Math.abs(g.z - c.z) < 20) block(g.x, g.z, g.y, 1.5);
      c.patience = c.v < 0.5 ? (c.patience || 0) + dt : 0;
      if (c.patience > 2.5 && far < 26) C.sfx('horn', { pos: v3.set(c.x, c.y, c.z), gap: 4 });
      if (c.wait > 0) (c.wait -= dt), (want = 0);
      c.v += Math.max(-13 * dt, Math.min(4.5 * dt, want - c.v));
      let step = c.v * dt;
      while (step > 0) {
        const a = c.pts[c.i];
        const b = c.pts[c.i + 1];
        if (!b) {
          // the end of this piece: on to the next
          if (c.round) {
            Object.assign(c, { pts: [c.pts.at(-1), ...c.after.pts], road: c.after.road, dir: c.after.dir, i: 0, u: 0, round: false, slow: false });
            c.cruise = (c.road.highway ? 17 : c.road.half < 6 ? 8 : 10) + Math.random() * 4;
          } else {
            const node = c.dir > 0 ? c.road.b : c.road.a;
            const [r, d] = next(node, c.road);
            const pts = along(r, d, c.outer);
            c.after = { road: r, dir: d, pts };
            const arc = round(node, c.pts.at(-1), pts[0]);
            Object.assign(c, { pts: [c.pts.at(-1), ...arc], i: 0, u: 0, round: true, slow: true });
          }
          continue;
        }
        const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 0.01;
        const left = L * (1 - c.u);
        if (step < left) {
          c.u += step / L;
          step = 0;
        } else {
          step -= left;
          c.u = 0;
          c.i++;
        }
      }
      if (!c.round && c.pts.length - c.i < 12) c.slow = true;
      const a = c.pts[c.i];
      const b = c.pts[c.i + 1] || a;
      if (a !== b) {
        const h = Math.atan2(b[0] - a[0], b[2] - a[2]);
        const dh = Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h));
        const turn = dh * Math.min(1, dt * (2 + c.v * 0.35));
        c.h += turn;
        c.roll += (-turn * 6 - c.roll) * Math.min(1, dt * 5);
        c.obj.userData.steer?.(Math.max(-0.5, Math.min(0.5, dh)));
      }
      c.kx *= 1 - Math.min(1, dt * 2.4);
      c.kz *= 1 - Math.min(1, dt * 2.4);
      c.ox = (c.ox || 0) * (1 - Math.min(1, dt * 0.7)) + c.kx * dt;
      c.oz = (c.oz || 0) * (1 - Math.min(1, dt * 0.7)) + c.kz * dt;
      c.x = a[0] + (b[0] - a[0]) * c.u + c.ox;
      c.y = a[1] + (b[1] - a[1]) * c.u;
      c.z = a[2] + (b[2] - a[2]) * c.u + c.oz;
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      c.obj.position.set(c.x, c.y, c.z);
      c.obj.rotation.set(-Math.atan2(b[1] - a[1], L), c.h, c.rider ? c.roll * 3 : 0, 'YXZ');
      if (far < 130) c.obj.userData.spin?.(c.v * dt);
      if (c.rider && far < 90) animate(c.rider, 'ride', t, c.v);
    }
    first = false;
  }
  return {
    cars, update,
    near(x, y, z, r) {
      return cars.find((c) => c.on && c.v < 12 && Math.abs(c.y - y) < 2 && Math.hypot(c.x - x, c.z - z) < r) || null;
    },
  };
}

// ---------- people ----------
export function createPeople(C, count) {
  const slots = C.npcs;
  const pool = [];
  const walkers = [];
  const make = (i) => {
    const p = makePerson({ seed: (i * 0.618) % 1 });
    p.root.visible = false;
    C.scene.add(p.root);
    return p;
  };
  for (let i = 0; i < count; i++) pool.push({ p: make(i + 3), slot: null, look: 0 });
  const paths = ROADS.filter((r) => r.walk > 1);
  for (let i = 0; i < Math.round(count * 0.6); i++) walkers.push({ p: make(i + 71), r: null });
  let tick = 0;
  function assign(P) {
    const want = slots
      .filter((s) => s.sit !== false)
      .map((s) => [Math.hypot(s.x - P.x, s.z - P.z) + Math.abs(s.y - P.y) * 0.8, s])
      .filter(([d]) => d < 95)
      .sort((a, b) => a[0] - b[0])
      .slice(0, pool.length)
      .map(([, s]) => s);
    const keep = new Set(want);
    for (const m of pool) if (m.slot && !keep.has(m.slot)) (m.slot.by = null), (m.slot = null), (m.p.root.visible = false);
    const idle = pool.filter((m) => !m.slot);
    for (const s of want) if (!s.by && idle.length) {
      const m = idle.pop();
      m.slot = s;
      s.by = m;
      m.p.root.visible = true;
      m.p.root.position.set(s.x, s.y + (s.act === 'sit' ? (s.h ?? 0.46) - 0.46 : 0), s.z);
      m.p.root.rotation.set(0, s.yaw, 0);
    }
  }
  function place(w, P) {
    for (let i = 0; i < 30; i++) {
      const r = pick(paths);
      const k = 8 + Math.floor(Math.random() * Math.max(1, r.s.length - 16));
      const p = r.s[k];
      const d = p ? Math.hypot(p.x - P.x, p.z - P.z) : 0;
      if (!p || d < 28 || d > 110) continue;
      Object.assign(w, { r, k, u: 0, dir: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? 1 : -1, v: 1.1 + Math.random() * 0.5, act: Math.random() < 0.2 ? 'phone' : 'walk' });
      w.p.root.visible = true;
      return;
    }
    w.p.root.visible = false;
    w.r = null;
  }
  function update(t, dt, P) {
    if ((tick -= dt) < 0) {
      tick = 0.7;
      assign(P);
    }
    for (const m of pool) {
      if (!m.slot) continue;
      const d = Math.hypot(m.slot.x - P.x, m.slot.z - P.z);
      m.near = d;
      if (m.p.down > t) animate(m.p, 'idle', t, 0);
      else animate(m.p, m.slot.act, t, 0);
      // they turn their heads to you
      const a = Math.atan2(P.x - m.slot.x, P.z - m.slot.z) - m.slot.yaw;
      const q = Math.atan2(Math.sin(a), Math.cos(a));
      m.p.look = Math.max(-1, Math.min(1, q));
      m.p.lookW = (m.p.lookW || 0) + ((d < 6 && Math.abs(q) < 1.7 ? 1 : 0) - (m.p.lookW || 0)) * Math.min(1, dt * 4);
    }
    for (const w of walkers) {
      const q = w.p.root.position;
      if (!w.r || Math.hypot(q.x - P.x, q.z - P.z) > 130) place(w, P);
      if (!w.r) continue;
      if (w.hold > t) {
        animate(w.p, 'idle', t, 0);
        continue;
      }
      w.u += (w.v * dt) / 3;
      while (w.u >= 1) (w.u -= 1), (w.k += w.dir);
      if (w.k < 9 || w.k > w.r.s.length - 10) {
        w.dir *= -1;
        w.k = Math.max(9, Math.min(w.r.s.length - 10, w.k));
      }
      const a = w.r.s[w.k];
      const b = w.r.s[w.k + w.dir] || a;
      if (!a) {
        w.r = null;
        continue;
      }
      const o = (w.r.half + w.r.walk * 0.5) * w.side;
      q.set(a.x + (b.x - a.x) * w.u - a.tz * o, a.y + (b.y - a.y) * w.u + 0.2, a.z + (b.z - a.z) * w.u + a.tx * o);
      w.p.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      animate(w.p, w.act === 'phone' ? 'walk' : 'walk', t + w.v * 9, w.v);
    }
  }
  return {
    pool, walkers, update,
    near: (x, z, r) => [...pool.filter((m) => m.slot), ...walkers.filter((w) => w.r)].filter((m) => Math.hypot(m.p.root.position.x - x, m.p.root.position.z - z) < r && !(m.hold > C.time)),
    knock(m, sx, sz, v) {
      m.hold = C.time + 4;
      m.p.down = C.time + 4;
      hit(m.p, v > 9 ? 'thrown' : 'fall', new THREE.Vector3(sx, 0, sz), C.time, { speed: v });
      C.sfx('bump');
    },
    talking(x, y, z) {
      let best = null;
      let bd = 3.6;
      for (const m of pool) if (m.slot?.lines?.length && m.near < bd && Math.abs(m.slot.y - y) < 2) (bd = m.near), (best = m);
      return best;
    },
  };
}
export { roadsAt };
