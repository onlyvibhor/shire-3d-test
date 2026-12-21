// Traffic on the Pink City island's ring roads (?look=pink): roadsters and café racers lapping the
// boulevard, the flower-country road and the marine drive. They keep their lane, keep their
// distance, and stop for you. Walk up to one and press E to take it: the driver climbs out, throws
// their hands up and stomps off, and the vehicle is yours to drive. Theirs comes back later.
import * as THREE from 'three';
import { groundAt, rng } from './world.js';
import { BR, R2, MR } from './city.js';
import { makeCar, makeMotorbike } from './vehicles.js';
import { makePerson, animate } from './characters.js';

const TAU = Math.PI * 2;
const LOOPS = [
  { rf: BR, lane: 1.4, name: 'the boulevard' },
  { rf: R2, lane: 1.5, name: 'the flower road' },
  { rf: MR, lane: 1.7, name: 'the marine drive' },
];
const CAR_COLOURS = ['#e88a9a', '#5cc8ff', '#ffd27a', '#9b7bff', '#4fd1a5', '#ff8a5c', '#fbf3e4'];
const MOTO_COLOURS = ['#2aa39a', '#e2504b', '#3d5f9e', '#f2a93b', '#7a3b8a'];

export function buildCityTraffic(scene, { lite = false, onTake, ui }) {
  const rand = rng(909);
  const list = [];
  const n = lite ? 9 : 18;
  for (let i = 0; i < n; i++) {
    const loop = LOOPS[i % 3];
    const kind = i % 3 === 1 ? 'motorbike' : 'car';
    const color = kind === 'car' ? CAR_COLOURS[i % CAR_COLOURS.length] : MOTO_COLOURS[i % MOTO_COLOURS.length];
    const model = kind === 'car' ? makeCar(color) : makeMotorbike(color);
    const g = new THREE.Group();
    g.name = 'city-traffic';
    g.userData.noFit = true;
    g.add(model);
    const driver = makePerson({ seed: rand(), accent: color });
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
      loop,
      dir: (i >> 1) % 2 ? 1 : -1,
      u: rand(),
      v: 0,
      cruise: kind === 'car' ? 12 + rand() * 4 : 14 + rand() * 4,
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
    v.driver.root.position.set(v.x - side.x * out, groundAt(v.x - side.x * out, v.z - side.z * out), v.z - side.z * out);
    v.driver.root.rotation.y = Math.atan2(-side.x, -side.z);
    v.walker = { until: now + 7, dx: -side.x, dz: -side.z };
    const lines = ['“Hey! That’s mine!”', '“Arre! My ride!”', '“Seriously? Again?”', '“I was only stopping for chai!”'];
    ui?.toast(`<b>${v.kind === 'car' ? '🚗' : '🏍️'} You took a stranger’s ${v.kind === 'car' ? 'roadster' : 'motorcycle'}.</b> ${lines[Math.floor(Math.random() * lines.length)]} They throw their hands up and stomp off.`, 4200, { quiet: true });
    onTake?.(v.kind, v.color, v.x, v.z, v.heading);
  }

  const solids = [];
  function update(t, dt, state, riding) {
    now = t;
    solids.length = 0;
    for (const v of list) {
      // a driver who lost their ride walks off grumbling, then goes home (and so does the vehicle)
      if (v.walker) {
        const w = v.walker;
        const p = v.driver.root.position;
        if (t < w.until) {
          p.x += w.dx * 1.3 * dt;
          p.z += w.dz * 1.3 * dt;
          p.y = groundAt(p.x, p.z);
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
        // back on the road, somewhere out of sight of you
        v.taken = false;
        v.u = (Math.atan2(state.pos.z, state.pos.x) / TAU + 0.5 + 1) % 1;
        v.v = 0;
        v.g.visible = true;
      }
      const { rf, lane } = v.loop;
      const a = v.u * TAU;
      const r = rf(a) + lane * v.dir;
      const tx = -Math.sin(a) * v.dir;
      const tz = Math.cos(a) * v.dir;
      v.x = Math.cos(a) * r;
      v.z = Math.sin(a) * r;
      // how fast: cruise, but stop for you, and keep a gap behind whoever's ahead
      let target = v.cruise;
      const px = state.pos.x - v.x;
      const pz = state.pos.z - v.z;
      const along = px * tx + pz * tz;
      const lateral = Math.abs(px * tz - pz * tx);
      if (along > -1 && along < (riding ? 10 : 16) && lateral < (riding ? 2.4 : 3.2)) target = along < 5 ? 0 : Math.min(target, (along - 5) * 1.2);
      for (const o of list) {
        if (o === v || o.taken || o.loop !== v.loop || o.dir !== v.dir) continue;
        const ox = o.x - v.x;
        const oz = o.z - v.z;
        const al = ox * tx + oz * tz;
        if (al > 0 && al < 18 && Math.abs(ox * tz - oz * tx) < 2) target = Math.min(target, Math.max(0, (al - 7) * 1.1));
      }
      const acc = target > v.v ? 3.2 : 9;
      v.v += Math.sign(target - v.v) * Math.min(Math.abs(target - v.v), acc * dt);
      v.u = (((v.u + (v.v * dt * v.dir) / (r * TAU)) % 1) + 1) % 1;
      v.heading = Math.atan2(tx, tz);
      v.g.position.set(v.x, groundAt(v.x, v.z) + 0.07, v.z);
      v.g.rotation.y = v.heading;
      v.model.userData.spin(v.v * dt);
      if (!v.walker) animate(v.driver, 'cycle', t, 0);
      // you can take it when it's (nearly) stopped
      const slow = v.v < 2;
      v.interact.x = slow ? v.x : 1e6;
      v.interact.z = slow ? v.z : 1e6;
      solids.push({ x: v.x, z: v.z, r: v.r });
    }
  }

  return { list, update, solids: () => solids, interactables: list.map((v) => v.interact) };
}
