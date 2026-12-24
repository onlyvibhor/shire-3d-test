// Traffic on the Pink City island's roads (?look=pink): roadsters and café racers lapping the
// boulevard, the flower-country road and the marine drive, and on the inner roads (DRIVES in
// world.js) out along the spokes, round the ring road between the departments and the roundabout
// at the tree. Every route is a closed line, smoothed, with a speed for each bend. They keep their lane, keep their
// distance, and stop for you. Walk up to one and press E to take it: the driver climbs out, throws
// their hands up and stomps off, and the vehicle is yours to drive. Theirs comes back later.
import * as THREE from 'three';
import { groundAt, rng, DRIVES, DRIVE_SLOW, distToSegment } from './world.js';
import { BR, R2, MR } from './city.js';
import { makeCar, makeMotorbike } from './vehicles.js';
import { makePerson, animate } from './characters.js';

const TAU = Math.PI * 2;
const LOOPS = [
  { rf: BR, lane: 1.4, name: 'the boulevard' },
  { rf: R2, lane: 1.5, name: 'the flower road' },
  { rf: MR, lane: 1.7, name: 'the marine drive' },
];
// a closed route from key points [x, z, keep-left offset]: offset, densified, rounded, with lengths
// and the speed each point can be taken at
function makeRoute(keys, name) {
  // densify, so offsets follow the road and corners stay local
  let pts = [];
  for (let i = 0; i < keys.length; i++) {
    const a = keys[i];
    const b = keys[(i + 1) % keys.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(l / 4));
    for (let k = 0; k < n; k++) {
      const u = k / n;
      pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
    }
  }
  // to the left of the way of travel
  pts = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const o = pts[(i + pts.length - 1) % pts.length];
    const dx = q[0] - o[0];
    const dz = q[1] - o[1];
    const l = Math.hypot(dx, dz) || 1;
    return [p[0] + (dz / l) * p[2], p[1] - (dx / l) * p[2]];
  });
  // round the corners (Chaikin)
  for (let it = 0; it < 3; it++) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    pts = next;
  }
  const R = routeFrom(pts, name);
  // walking pace through the bazaar
  for (let i = 0; i < R.n; i++) for (const z of DRIVE_SLOW) if (distToSegment(R.xs[i], R.zs[i], z.seg) < z.pad) R.vmax[i] = Math.min(R.vmax[i], z.v);
  return R;
}
function routeFrom(pts, name) {
  const n = pts.length;
  const xs = new Float32Array(n);
  const zs = new Float32Array(n);
  const cum = new Float32Array(n + 1);
  const vmax = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = pts[i][0];
    zs[i] = pts[i][1];
    if (i) cum[i] = cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
  }
  cum[n] = cum[n - 1] + Math.hypot(xs[0] - xs[n - 1], zs[0] - zs[n - 1]);
  for (let i = 0; i < n; i++) {
    // the bend here, over a few metres either side
    const j = (i + 3) % n;
    const k = (i + n - 3) % n;
    const a1 = Math.atan2(zs[i] - zs[k], xs[i] - xs[k]);
    const a2 = Math.atan2(zs[j] - zs[i], xs[j] - xs[i]);
    let d = Math.abs(a2 - a1);
    if (d > Math.PI) d = TAU - d;
    const len = Math.hypot(xs[j] - xs[k], zs[j] - zs[k]) / 2 || 1;
    const R = d > 1e-3 ? len / d : 1e4;
    vmax[i] = Math.min(30, Math.sqrt(3.2 * R));
  }
  return { name, xs, zs, cum, vmax, n, L: cum[n] };
}
function circleRoute(rf, lane, dir, name) {
  const pts = [];
  const n = 720;
  for (let k = 0; k < n; k++) {
    const a = ((dir > 0 ? k : n - k) / n) * TAU;
    const r = rf(a) + lane * dir;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return routeFrom(pts, name);
}

const CAR_COLOURS = ['#e88a9a', '#5cc8ff', '#ffd27a', '#9b7bff', '#4fd1a5', '#ff8a5c', '#fbf3e4'];
const MOTO_COLOURS = ['#2aa39a', '#e2504b', '#3d5f9e', '#f2a93b', '#7a3b8a'];

export function buildCityTraffic(scene, { lite = false, onTake, ui, movers = null, skyway = null }) {
  const rand = rng(909);
  const list = [];
  const n = lite ? 9 : 18;
  const outer = LOOPS.flatMap((l) => [1, -1].map((dir) => circleRoute(l.rf, l.lane, dir, l.name)));
  const inner = DRIVES.map((d) => ({ route: makeRoute(d.pts, d.name), cars: lite ? Math.ceil(d.cars / 2) : d.cars }));
  const jobs = [];
  for (let i = 0; i < n; i++) jobs.push({ route: outer[(i % 3) * 2 + ((i >> 1) % 2 ? 0 : 1)], cruise: null });
  inner.forEach((d, k) => {
    if (lite && k % 2) return;
    for (let c = 0; c < d.cars; c++) jobs.push({ route: d.route, u: (c + rand() * 0.3) / d.cars, inner: true });
  });
  // up on the skyway: a lap each way, at deck height
  if (skyway) {
    for (const dir of [1, -1]) {
      const route = circleRoute(R2, 1.7, dir, 'the skyway');
      route.yAt = (x, z) => skyway.ringY(Math.atan2(z, x));
      const cars = lite ? 2 : 4;
      for (let c = 0; c < cars; c++) jobs.push({ route, u: (c + rand() * 0.3) / cars, sky: true });
    }
    // and a level higher, round the Sky Loop through the towers
    const P = skyway.plan;
    if (P?.loop) {
      for (const dir of [1, -1]) {
        const route = routeFrom(P.upPoints(dir), 'the sky loop');
        route.yAt = P.upAt;
        const cars = lite ? 1 : 2;
        for (let c = 0; c < cars; c++) jobs.push({ route, u: (c + 0.5 + rand() * 0.2) / cars, sky: true });
      }
    }
  }
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    const kind = i % 3 === 1 ? 'motorbike' : 'car';
    const color = kind === 'car' ? CAR_COLOURS[i % CAR_COLOURS.length] : MOTO_COLOURS[i % MOTO_COLOURS.length];
    const model = kind === 'car' ? makeCar(color) : makeMotorbike(color);
    const g = new THREE.Group();
    g.name = 'city-traffic';
    g.userData.noFit = true;
    g.add(model);
    const driver = makePerson({ seed: rand(), noBag: true, accent: color });
    driver.mount = model.userData.mount;
    driver.root.position.x = model.userData.mount.seatX || 0;
    g.add(driver.root);
    scene.add(g);
    const v = {
      g,
      model,
      driver,
      kind,
      color,
      route: job.route,
      s: (job.u ?? rand()) * job.route.L,
      i: 0,
      v: 0,
      wait: 0,
      cruise: job.inner ? (kind === 'car' ? 9 : 10) + rand() * 2 : job.sky ? 13 + rand() * 4 : kind === 'car' ? 12 + rand() * 4 : 14 + rand() * 4,
      y: 0,
      taken: false,
      back: 0,
      x: 0,
      z: 0,
      heading: 0,
      r: kind === 'car' ? 1.3 : 0.6,
      walker: null,
    };
    v.interact = {
      kind: 'call',
      label: kind === 'car' ? 'A stranger’s roadster' : 'A stranger’s motorcycle',
      verb: 'Take it',
      x: 1e6,
      z: 1e6,
      fn: () => take(v),
    };
    list.push(v);
  }

  let now = 0;
  function take(v) {
    if (v.taken) return;
    v.taken = true;
    v.back = now + 50;
    v.g.visible = false;
    v.interact.x = v.interact.z = 1e6;
    // the driver climbs out on the far side, grumbling, and walks off the road
    const side = new THREE.Vector3(Math.cos(v.heading), 0, -Math.sin(v.heading));
    v.g.remove(v.driver.root);
    v.driver.mount = null;
    scene.add(v.driver.root);
    const out = (v.kind === 'car' ? 1.6 : 1.0);
    const yAt = v.route.yAt || groundAt;
    v.driver.root.position.set(v.x - side.x * out, yAt(v.x - side.x * out, v.z - side.z * out), v.z - side.z * out);
    // (up on the skyway they stomp off back along the deck, not over the side)
    const away = v.route.yAt ? new THREE.Vector3(-Math.sin(v.heading), 0, -Math.cos(v.heading)) : side.clone().negate();
    v.driver.root.rotation.y = Math.atan2(away.x, away.z);
    v.walker = { until: now + 7, dx: away.x, dz: away.z, yAt };
    const lines = ['“Hey! That’s mine!”', '“Arre! My ride!”', '“Seriously? Again?”', '“I was only stopping for chai!”'];
    ui?.toast(`<b>${v.kind === 'car' ? '🚗' : '🏍️'} You took a stranger’s ${v.kind === 'car' ? 'roadster' : 'motorcycle'}.</b> ${lines[Math.floor(Math.random() * lines.length)]} They throw their hands up and stomp off.`, 4200, { quiet: true });
    onTake?.(v.kind, v.color, v.x, v.z, v.heading, v.route.yAt ? v.y : undefined);
  }

  const solids = [];
  // the village's walkers and riders near the roads: where they are and which way they're going
  const seen = new Map();
  const near = [];
  function update(t, dt, state, riding) {
    now = t;
    solids.length = 0;
    near.length = 0;
    if (movers) {
      for (const w of movers()) {
        const p = w.p?.root?.position;
        if (!p || !w.p.root.visible) continue;
        let m = seen.get(w);
        if (!m) seen.set(w, (m = { x: p.x, z: p.z, vx: 0, vz: 0 }));
        if (dt > 0) {
          m.vx = m.vx * 0.8 + ((p.x - m.x) / dt) * 0.2;
          m.vz = m.vz * 0.8 + ((p.z - m.z) / dt) * 0.2;
        }
        m.x = p.x;
        m.z = p.z;
        near.push(m);
      }
    }
    for (const v of list) {
      // a driver who lost their ride walks off grumbling, then goes home (and so does the vehicle)
      if (v.walker) {
        const w = v.walker;
        const p = v.driver.root.position;
        if (t < w.until) {
          p.x += w.dx * 1.3 * dt;
          p.z += w.dz * 1.3 * dt;
          p.y = w.yAt(p.x, p.z);
          animate(v.driver, 'walk', t, 1.3);
        } else {
          scene.remove(v.driver.root);
          v.driver.root.position.set(v.model.userData.mount.seatX || 0, 0, 0);
          v.driver.root.rotation.set(0, 0, 0);
          v.driver.mount = v.model.userData.mount;
          v.g.add(v.driver.root);
          v.walker = null;
        }
      }
      if (v.taken) {
        if (t < v.back) continue;
        v.taken = false;
        const R = v.route;
        let best = 0;
        let far = -1;
        for (let k = 0; k < R.n; k += 8) {
          const d = Math.hypot(R.xs[k] - state.pos.x, R.zs[k] - state.pos.z);
          if (d > far) ((far = d), (best = k));
        }
        v.s = R.cum[best];
        v.i = best;
        v.v = 0;
        v.g.visible = true;
      }
      const R = v.route;
      // where along the route: the point at or before s, and the way on from it
      while (v.s >= R.L) ((v.s -= R.L), (v.i = 0));
      while (R.cum[v.i + 1] <= v.s) v.i++;
      const i0 = v.i;
      const i1 = (i0 + 1) % R.n;
      const seg = R.cum[i0 + 1] - R.cum[i0] || 1;
      const f = (v.s - R.cum[i0]) / seg;
      v.x = R.xs[i0] + (R.xs[i1] - R.xs[i0]) * f;
      v.z = R.zs[i0] + (R.zs[i1] - R.zs[i0]) * f;
      const tx = (R.xs[i1] - R.xs[i0]) / seg;
      const tz = (R.zs[i1] - R.zs[i0]) / seg;
      // how fast: cruise, slow for the bends ahead, stop for you, keep a gap behind whoever's ahead
      let target = v.cruise;
      for (let k = 0, d = 0; k < 120 && d < 40; k += 2) {
        const j = (i0 + k) % R.n;
        d = R.cum[j] - v.s + (j < i0 ? R.L : 0);
        target = Math.min(target, Math.sqrt(R.vmax[j] * R.vmax[j] + 2 * 4 * Math.max(0, d)));
      }
      const px = state.pos.x - v.x;
      const pz = state.pos.z - v.z;
      const along = px * tx + pz * tz;
      const lateral = Math.abs(px * tz - pz * tx);
      // (you on the skyway don't hold up the road below, or the other way round)
      const level = Math.abs(state.pos.y - v.y) < 3;
      if (level && along > -1 && along < (riding ? 10 : 16) && lateral < (riding ? 2.4 : 3.2)) target = along < 5 ? 0 : Math.min(target, (along - 5) * 1.2);
      let crossing = false;
      for (const o of list) {
        if (o === v || o.taken || !o.route.yAt !== !R.yAt) continue;
        const ox = o.x - v.x;
        const oz = o.z - v.z;
        if (Math.abs(ox) > 20 || Math.abs(oz) > 20) continue;
        const al = ox * tx + oz * tz;
        if (al <= 0 || al > 18 || Math.abs(ox * tz - oz * tx) > 2.2) continue;
        const same = Math.sin(o.heading) * tx + Math.cos(o.heading) * tz;
        if (same > 0.5) target = Math.min(target, Math.max(0, (al - 7) * 1.1));
        else if (al < 9 && !(t < v.through)) {
          // someone across the way: wait for them to clear (but never for ever: no gridlock)
          target = 0;
          crossing = true;
        }
      }
      // people and bicycles in the lane: slow behind those going your way, stop for anyone else
      for (const m of R.yAt ? [] : near) {
        const ox = m.x - v.x;
        const oz = m.z - v.z;
        if (Math.abs(ox) > 16 || Math.abs(oz) > 16) continue;
        const al = ox * tx + oz * tz;
        if (al <= 0 || al > 15 || Math.abs(ox * tz - oz * tx) > 1.35) continue;
        const along = m.vx * tx + m.vz * tz;
        if (along > 1) target = Math.min(target, Math.max(0, along + (al - 6) * 0.8));
        else if (!(t < v.through)) {
          target = Math.min(target, Math.max(0, (al - 4.5) * 1.2));
          if (al < 6) crossing = true;
        }
      }
      // held up a while: ease on through (whoever it is will step aside), so nothing gridlocks
      v.wait = crossing && v.v < 0.5 ? v.wait + dt : crossing ? v.wait : 0;
      if (v.wait > 3) ((v.through = t + 3), (v.wait = 0));
      const acc = target > v.v ? 3.2 : 9;
      v.v += Math.sign(target - v.v) * Math.min(Math.abs(target - v.v), acc * dt);
      v.s += v.v * dt;
      v.heading = Math.atan2(tx, tz);
      v.y = (R.yAt ? R.yAt(v.x, v.z) : groundAt(v.x, v.z)) + 0.07;
      v.g.position.set(v.x, v.y, v.z);
      v.g.rotation.y = v.heading;
      v.model.userData.spin(v.v * dt);
      if (!v.walker) animate(v.driver, 'cycle', t, 0);
      // you can take it when it's (nearly) stopped
      const slow = v.v < 2 && level;
      v.interact.x = slow ? v.x : 1e6;
      v.interact.z = slow ? v.z : 1e6;
      solids.push({ x: v.x, z: v.z, r: v.r, y: v.y });
    }
  }

  return { list, update, solids: () => solids, interactables: list.map((v) => v.interact) };
}
