// What your body does for everything there is to do out in the city: which move it is, what's in your hand for it,
// and the moment in the move when the thing happens (so the petals fly when you throw them, not when you press the key).
import * as THREE from 'three';

const mats = new Map();
const matt = (c) => mats.get(c) || (mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })), mats.get(c));
const glow = (c) => mats.get('*' + c) || (mats.set('*' + c, new THREE.MeshBasicMaterial({ color: c, toneMapped: false })), mats.get('*' + c));
const mesh = (g, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};
const group = (...list) => {
  const g = new THREE.Group();
  g.add(...list);
  return g;
};
const ball = (r, c, x, y, z) => mesh(new THREE.SphereGeometry(r, 12, 9), matt(c), x, y, z);
const tube = (a, b, h, c, x, y, z) => mesh(new THREE.CylinderGeometry(a, b, h, 12), matt(c), x, y, z);

// things for your hand, made once each, the first time you need them
const PROPS = {
  cup: () => group(tube(0.05, 0.04, 0.12, '#c96a3a'), tube(0.043, 0.043, 0.01, '#8a5426', 0, 0.056, 0)),
  glass: () => group(tube(0.045, 0.036, 0.17, '#ffd98a'), tube(0.006, 0.006, 0.22, '#e8407a', 0.02, 0.07, 0)),
  fruit: () => group(ball(0.062, '#ff9a2e'), tube(0.006, 0.006, 0.03, '#4b7a35', 0, 0.066, 0)),
  mango: () => { const g = group(ball(0.062, '#ffb82e')); g.scale.set(1, 1.3, 0.9); return g; },
  guava: () => group(ball(0.058, '#a9cf5e')),
  kulfi: () => group(tube(0.03, 0.042, 0.13, '#fff0cf', 0, 0.09, 0), tube(0.007, 0.007, 0.1, '#c98f55', 0, 0, 0)),
  snack: () => group(ball(0.05, '#d98a3a')),
  corn: () => group(...[0, 1, 2].map((i) => ball(0.022, '#fff3c4', Math.sin(i * 2.1) * 0.022, 0, Math.cos(i * 2.1) * 0.022))),
  bucket: () => group(tube(0.12, 0.09, 0.2, '#f4efe6'), tube(0.105, 0.105, 0.012, '#ff4f9e', 0, 0.098, 0)),
  petals: () => group(...[0, 1, 2, 3, 4].map((i) => ball(0.032, i % 2 ? '#ff7a2e' : '#ffb52e', Math.sin(i * 1.26) * 0.045, 0.02, Math.cos(i * 1.26) * 0.045))),
  ring: () => mesh(new THREE.TorusGeometry(0.16, 0.024, 6, 22).rotateX(Math.PI / 2), glow('#ffd45e')),
  dart: () => { const g = group(tube(0.008, 0.008, 0.16, '#c9ccd6'), tube(0.03, 0.004, 0.05, '#e8407a', 0, 0.08, 0)); g.rotation.x = -Math.PI / 2; return group(g); },
  match: () => group(tube(0.007, 0.007, 0.2, '#c98f55', 0, 0.08, 0), mesh(new THREE.ConeGeometry(0.028, 0.09, 8), glow('#ffb648'), 0, 0.21, 0)),
  // (in both hands)
  lamp: () => group(tube(0.13, 0.07, 0.07, '#c96a3a'), mesh(new THREE.ConeGeometry(0.035, 0.12, 8), glow('#ffc04a'), 0, 0.09, 0)),
  lantern: () => group(mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.36, 10, 1, true), glow('#ffb648'), 0, 0.2, 0)),
  // (in the other hand)
  plate: () => group(tube(0.13, 0.08, 0.025, '#e9e2d2'), ball(0.04, '#d98a3a', 0.04, 0.03, 0), ball(0.04, '#c96a3a', -0.03, 0.03, 0.03), ball(0.03, '#5f9a4a', -0.01, 0.03, -0.05)),
  bowl: () => group(tube(0.12, 0.06, 0.09, '#2f8f8a'), tube(0.105, 0.105, 0.012, '#f0c060', 0, 0.042, 0)),
  tub: () => group(tube(0.095, 0.07, 0.17, '#e8283c'), ...[0, 1, 2, 3, 4].map((i) => ball(0.035, '#fff3c4', Math.sin(i * 1.26) * 0.05, 0.095, Math.cos(i * 1.26) * 0.05))),
  parcel: () => group(mesh(new THREE.BoxGeometry(0.42, 0.28, 0.32), matt('#d9a066')), mesh(new THREE.BoxGeometry(0.424, 0.06, 0.324), matt('#ff4f9e'))),
};

// [what it says on the key, { move, how long, when it happens, what's held: r(ight), l(eft), b(oth); off: it leaves your hand }]
const DOES = [
  [/^Throw paint/, { move: 'cHeave', secs: 0.75, at: 0.5, r: 'bucket', keep: true, off: ['#ff4f9e', 0.22] }],
  [/^Pick a marigold/, { move: 'cThrow', secs: 0.95, at: 0.5, r: 'petals' }],
  [/^Pick up an order/, { move: 'cPick', secs: 0.95, at: 0.5 }],
  [/^Toss a ring/, { move: 'cThrow', secs: 0.8, at: 0.5, r: 'ring' }],
  [/^Burst a balloon/, { move: 'cThrow', secs: 0.8, at: 0.5, r: 'dart', off: ['#e8407a', 0.05] }],
  [/^Float a lamp/, { move: 'cPut', secs: 1.5, at: 0.52, b: 'lamp' }],
  [/^Send up/, { move: 'cLoft', secs: 1.5, at: 0.62, b: 'lantern' }],
  [/^Light the old gun/, { move: 'cLight', secs: 1.5, at: 0.55, r: 'match', keep: true }],
  [/^Light one/, { move: 'cLight', secs: 1.5, at: 0.5, r: 'match', keep: true }],
  [/^Shake/, { move: 'cPush', secs: 1.3, at: 0.42 }],
  [/^(Press|Call the lift)/, { move: 'cPress', secs: 0.75, at: 0.55 }],
  [/^Take the lift/, { move: 'cPress', secs: 0.6, at: 0.6 }],
  [/^Shoot one/, { move: 'cPress', secs: 0.6, at: 0.55 }],
  [/^Take a bow/, { move: 'cBow', secs: 2.4, at: 0.3 }],
  [/^Look closer/, { move: 'cPeer', secs: 1.1, at: 0.6 }],
  [/^Look at the three/, { move: 'cPeer', secs: 1.4, at: 0.5 }],
];
// what you've been handed to eat, and how you'd eat it
const FOOD = [
  [/coffee|chai|kaapi|latte/i, { move: 'cSip', r: 'cup' }],
  [/soda|sherbet|lassi|juice|brew/i, { move: 'cSip', r: 'glass' }],
  [/orange/, { move: 'cEat', r: 'fruit' }],
  [/mango/, { move: 'cEat', r: 'mango' }],
  [/guava/, { move: 'cEat', r: 'guava' }],
  [/kulfi/, { move: 'cEat', r: 'kulfi' }],
  [/popcorn/, { move: 'cEat', r: 'corn', l: 'tub' }],
  [/noodles|dal baati/, { move: 'cEat', r: 'snack', l: 'bowl' }],
  [/./, { move: 'cEat', r: 'snack', l: 'plate' }],
];

const V = new THREE.Vector3();
const Q = new THREE.Quaternion();

export function createBodies({ C, state, player, driver, scene, carrying }) {
  const made = {};
  const prop = (id) => {
    if (!made[id]) scene.add((made[id] = PROPS[id]()));
    return made[id];
  };
  let now = null; // { d, t0, go, went, yaw, held }
  const flying = [];
  let box = false; // (an order to deliver, in your arms)
  const acting = () => state.acting;
  const show = (id, on) => made[id] && (made[id].visible = on);
  const over = () => {
    if (!now) return;
    if (!now.went) (now.went = true), now.go();
    for (const id of now.held) show(id, false);
    now = null;
  };
  // the body goes with it if it can; `go` is the thing itself. False: nothing for the body to do
  function run(d, a, go) {
    const A = acting();
    if (!A || driver.S.on || state.play || state.seat || state.swim || state.scope || (A.hands && !box) || state.air > 0.14 || !player.root.visible) return false;
    const [x, z] = a.to || [a.x, a.z];
    const far = Math.hypot(x - state.pos.x, z - state.pos.z);
    now = { d, t0: C.time, go, went: false, yaw: far > 0.35 ? Math.atan2(x - state.pos.x, z - state.pos.z) : null, held: [d.r, d.l, d.b].filter(Boolean) };
    for (const id of now.held) prop(id).visible = true;
    A.do(d.move, d.secs, !d.walk);
    return true;
  }
  const palms = () => {
    if (!now) return;
    const A = acting();
    const { d } = now;
    A.turn(Q);
    const gone = now.went && !d.keep && !d.walk;
    if (d.r) (made[d.r].visible = !gone), A.palm('R', made[d.r].position), made[d.r].quaternion.copy(Q);
    if (d.l) A.palm('L', made[d.l].position), (made[d.l].position.y += 0.05), made[d.l].quaternion.copy(player.root.quaternion);
    if (d.b) (made[d.b].visible = !gone), A.between(made[d.b].position), made[d.b].quaternion.copy(player.root.quaternion);
  };
  return {
    get busy() { return !!now && !now.d.walk; },
    act(a, go) {
      if (now && !now.d.walk) return true; // (one thing at a time)
      over();
      const say = `${a.verb} ${a.label}`;
      const d = DOES.find(([re]) => re.test(say))?.[1];
      return !!d && run(d, a, go);
    },
    eat(a, go) {
      over();
      return run({ secs: 3, at: 0.24, walk: true, ...FOOD.find(([re]) => re.test(a.label))[1] }, a, go);
    },
    // before you're moved: your feet stay put while your hands are busy
    hold() {
      if (!now || now.d.walk) return;
      state.vx = state.vz = 0;
      state.speed = 0;
    },
    // once you're posed: what you're holding goes where your hands are
    update(t, dt) {
      const A = acting();
      if (!A) return;
      const load = carrying() && !state.play && !state.seat && !state.swim && !driver.S.on;
      if (load !== box) {
        box = load;
        // (there you are, one order: down on the step)
        const down = !load && !carrying() && state.speed < 12 && !driver.S.on && !state.play && !state.swim;
        if (load) prop('parcel');
        else if (A.hands === 'cHold') A.hands = null;
        show('parcel', load);
        if (down) run({ move: 'cPut', secs: 1.1, at: 0.55, b: 'parcel' }, { x: state.pos.x, z: state.pos.z }, () => {});
      }
      if (box) {
        A.hands ||= 'cHold';
        player.load = 0.3;
        made.parcel.visible = !now || now.held.includes('parcel');
        A.between(made.parcel.position);
        made.parcel.position.y += 0.12;
        made.parcel.quaternion.copy(player.root.quaternion);
      }
      for (let i = flying.length; i--;) {
        const f = flying[i];
        f.t += dt;
        f.o.position.addScaledVector(f.v, dt);
        f.v.y -= 9 * dt;
        if (f.t < 0.32) continue;
        scene.remove(f.o);
        flying.splice(i, 1);
        f.go();
      }
      if (!now) return;
      const { d } = now;
      if (driver.S.on || state.play || A.one?.name !== d.move) return over();
      const u = (t - now.t0) / d.secs;
      if (now.yaw !== null && u < 0.4) {
        const w = Math.atan2(Math.sin(now.yaw - state.heading), Math.cos(now.yaw - state.heading));
        if (!d.walk || state.speed < 0.3) state.heading += w * Math.min(1, dt * 12);
      }
      if (!now.went && u >= d.at) {
        now.went = true;
        if (d.off) {
          const o = ball(d.off[1], d.off[0]);
          A.palm('R', o.position);
          scene.add(o);
          V.set(Math.sin(state.heading) * 9, 3, Math.cos(state.heading) * 9);
          flying.push({ o, v: V.clone(), t: 0, go: now.go });
        } else now.go();
      }
      // (what you did may have taken you somewhere else: up in a lift, off on a zip line)
      if (!now) return;
      if (u >= 1) return over();
      palms();
    },
  };
}
