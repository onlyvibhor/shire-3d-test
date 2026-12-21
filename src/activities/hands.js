// Things to do with your hands: pick things up, carry them, throw them, eat them, give them away.
//
//   things      balls, coconuts, paper planes, clay pots, crates and a watering can lie about the island.
//               E picks one up, R throws it (hold R to throw further), X puts it down, E eats food.
//               Thrown things bounce, roll, float or sink, break (pots), knock people over, and a ball
//               thrown to someone gets thrown back. Walk into a ball and you kick it.
//   people      walk up to someone: a high five, or give them what you're holding. Cyclists will hand
//               over their bicycle if you ask (they're not happy about it).
//   bicycles    parked bikes stand in racks round the island: ride off on one. A borrowed bike goes
//               back to its owner (or its rack) once you leave it and walk away.
//   food carts  a samosa cart, a fruit cart and a bhutta-and-jalebi cart. Take something and pay at the
//               cart, or walk off without paying and the vendor comes after you. Sell what you grow.
//   gardens     two community gardens: pull the weeds, plant seeds, water them with the can by the tap,
//               and come back when they've grown to harvest tomatoes, carrots, chillies and flowers.
//   litter      eat a samosa and you're left with the paper; a banana leaves a peel (people slip on it).
//               Bin your litter: the bins are by the carts and the tree.
import * as THREE from 'three';
import { registerPose, makePerson, animate, hit } from '../characters.js';
import { makeBicycle } from '../jaipur.js';
import { Walker } from '../village.js';
import { PINK } from '../lookmode.js';

// ---------- poses ----------
registerPose('hold', (p, { armR }) => {
  armR.shoulder.rotation.set(-0.5, 0, -0.05);
  armR.elbow.rotation.x = -1.15;
}, [0.35, 1.2]);
registerPose('eat', (p, { armR, armL, head, chest }, ph) => {
  const k = (Math.sin(ph * 5) + 1) / 2;
  armR.shoulder.rotation.set(-1.1 - 0.45 * k, 0, -0.38);
  armR.elbow.rotation.x = -1.85 - 0.35 * k;
  armL.shoulder.rotation.set(-0.25, 0, 0.1);
  armL.elbow.rotation.x = -0.6;
  head.rotation.x = 0.06 + 0.1 * k;
  head.rotation.z = Math.sin(ph * 10) * 0.03;
  chest.rotation.x = 0.06;
}, [0.35, 1.3]);
registerPose('sniff', (p, { armR, head }, ph) => {
  armR.shoulder.rotation.set(-1.35, 0, -0.35);
  armR.elbow.rotation.x = -2.05;
  head.rotation.x = -0.12 + Math.sin(ph * 2) * 0.05;
}, [0.35, 1.25]);
registerPose('water', (p, { armR, armL, chest, head }, ph) => {
  armR.shoulder.rotation.set(-0.95, 0, -0.12 + Math.sin(ph * 3) * 0.06);
  armR.elbow.rotation.x = -0.35;
  armL.shoulder.rotation.set(-0.3, 0, 0.15);
  chest.rotation.x = 0.16;
  head.rotation.x = 0.38;
}, [0.35, 1.4]);
registerPose('dig', (p, { armR, armL, hips, legL, legR, chest, head }, ph) => {
  hips.position.y = 0.66;
  legL.hip.rotation.x = legR.hip.rotation.x = -1.15;
  legL.knee.rotation.x = legR.knee.rotation.x = 1.9;
  chest.rotation.x = 0.6;
  head.rotation.x = 0.25;
  armR.shoulder.rotation.x = -0.95 + Math.sin(ph * 9) * 0.35;
  armR.elbow.rotation.x = -0.45;
  armL.shoulder.rotation.x = -0.75;
  armL.elbow.rotation.x = -0.5;
}, [0.6, 0.9]);
registerPose('pull', (p, { armR, armL, hips, legL, legR, chest }, ph) => {
  const j = Math.max(0, Math.sin(ph * 3.2));
  hips.position.y = 0.7 + 0.16 * j;
  legL.hip.rotation.x = legR.hip.rotation.x = -1.0 * (1 - j * 0.6);
  legL.knee.rotation.x = legR.knee.rotation.x = 1.6 * (1 - j * 0.6);
  chest.rotation.x = 0.55 - 0.45 * j;
  armR.shoulder.rotation.x = armL.shoulder.rotation.x = -1.05 + 0.55 * j;
  armR.elbow.rotation.x = armL.elbow.rotation.x = -0.5 - 0.6 * j;
}, [1.4, 1.4]);
registerPose('highfive', (p, { armR, chest, head }) => {
  armR.shoulder.rotation.set(-2.55, 0, 0.3);
  armR.elbow.rotation.x = -0.25;
  chest.rotation.y = -0.15;
  head.rotation.x = -0.15;
}, [0.35, 0.05]);
registerPose('catch', (p, { armR, armL, head }) => {
  armR.shoulder.rotation.set(-1.6, 0, -0.22);
  armL.shoulder.rotation.set(-1.6, 0, 0.22);
  armR.elbow.rotation.x = armL.elbow.rotation.x = -0.45;
  head.rotation.x = -0.2;
}, [0.8, 0.8]);
registerPose('scold', (p, { armR, armL, head }, ph) => {
  armR.shoulder.rotation.set(-1.3 + Math.sin(ph * 12) * 0.12, 0, -0.1);
  armR.elbow.rotation.x = -1.0;
  armL.shoulder.rotation.set(-0.2, 0, -0.55);
  armL.elbow.rotation.x = -1.6;
  head.rotation.y = Math.sin(ph * 8) * 0.22;
}, [0.35, 0.2]);

// ---------- what lies about ----------
const KINDS = {
  ball: { name: 'rubber ball', icon: '🔴', r: 0.11, bounce: 0.72, roll: 1.1, float: true, catchable: true, kick: 2.4 },
  coconut: { name: 'coconut', icon: '🥥', r: 0.13, bounce: 0.3, roll: 1.5, float: true, kick: 1.2 },
  plane: { name: 'paper plane', icon: '✈️', r: 0.12, glide: true, bounce: 0.1, roll: 5, kick: 0.6 },
  pot: { name: 'clay pot', icon: '🏺', r: 0.17, bounce: 0.15, roll: 3, breaks: 6.5, kick: 0.5 },
  crate: { name: 'wooden crate', icon: '📦', r: 0.26, big: true, bounce: 0.12, roll: 5, float: true, kick: 0.2 },
  can: { name: 'watering can', icon: '🚿', r: 0.16, bounce: 0.2, roll: 5, kick: 0.4 },
  samosa: { name: 'samosa', icon: '🥟', r: 0.06, food: true, price: 20, effect: 'energy', leaves: 'wrapper' },
  mango: { name: 'mango', icon: '🥭', r: 0.07, food: true, price: 30, effect: 'happy' },
  banana: { name: 'banana', icon: '🍌', r: 0.07, food: true, price: 15, effect: 'energy', leaves: 'peel' },
  bhutta: { name: 'roasted bhutta', icon: '🌽', r: 0.07, food: true, price: 25, effect: 'energy', leaves: 'cob' },
  jalebi: { name: 'jalebi', icon: '🍥', r: 0.06, food: true, price: 20, effect: 'sugar', leaves: 'wrapper' },
  tomato: { name: 'tomato', icon: '🍅', r: 0.06, food: true, effect: 'happy', sell: 15, grown: true },
  carrot: { name: 'carrot', icon: '🥕', r: 0.06, food: true, effect: 'energy', sell: 15, grown: true },
  chilli: { name: 'green chilli', icon: '🌶️', r: 0.05, food: true, effect: 'spicy', sell: 10, grown: true },
  marigold: { name: 'marigold', icon: '🌼', r: 0.07, flower: true, sell: 20, grown: true },
  sunflower: { name: 'sunflower', icon: '🌻', r: 0.09, flower: true, sell: 25, grown: true },
  wrapper: { name: 'paper wrapper', icon: '🧻', r: 0.05, litter: true, bounce: 0.1, roll: 6 },
  peel: { name: 'banana peel', icon: '🍌', r: 0.06, litter: true, slippery: true, bounce: 0.05, roll: 8 },
  cob: { name: 'corn cob', icon: '🌽', r: 0.05, litter: true, bounce: 0.2, roll: 4 },
};
for (const k of Object.values(KINDS)) {
  k.bounce ??= 0.2;
  k.roll ??= 3;
  k.kick ??= 0.5;
}
const SAY = {
  bonk: ['Ow!', 'Oi!', 'Arre!', 'Watch it!', 'Who threw that?'],
  thanks: ['Thank you!', 'For me? 🥰', 'Arre wah!', 'So kind!', 'Made my day!'],
  yum: ['Mmm! 😋', 'Wah, tasty!', 'Just what I needed', 'Delicious!'],
  odd: ['Er… thanks?', 'What do I do with this?', 'Okay…?'],
  catch: ['Catch!', 'Back to you!', 'Here you go!', 'Nice throw!'],
  hi5: ['✋ Yes!', 'High five!', '✋', 'Nice!'],
  slow: ['Too slow! 😜', 'Ha! Missed!'],
  bike: ['Arre! My cycle!', 'Hey! Bring it back!', 'That’s mine!'],
  litter: ['Don’t litter!', 'Bin it, please!', 'Tch. Litter.'],
  slip: ['Whoa!', 'Who left a peel here?!', 'Aaah!'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function buildHands(A) {
  const { root, fx, state, ui, sfx, village, player, ride, THREE: T3 } = A;
  void T3;
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const v3 = new THREE.Vector3();
  const out = [];
  A.S.coins ??= 100;
  A.S.ate ||= {};
  A.S.garden ||= {};
  A.S.hi5 ||= 0;
  const t = () => A.now();
  const later = [];
  const after = (secs, fn) => later.push({ at: t() + secs, fn });
  const outside = () => A.outside() && !ride.active;
  const fwd = () => [Math.sin(state.heading), Math.cos(state.heading)];
  const money = () => `₹${A.S.coins}`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  // where things rest: the ground, a jetty, or the water
  function surface(x, z) {
    const j = A.jettyAt(x, z);
    if (j) return { y: j.y, water: false };
    if (Math.hypot(x - A.POND.x, z - A.POND.z) < A.POND.r - 0.4) return { y: A.POND.water, water: true };
    const h = A.heightAt(x, z);
    if (h < A.SEA_LEVEL + 0.05) return { y: A.SEA_LEVEL, water: true };
    return { y: A.walkY(x, z), water: false };
  }
  // open, dry, flat ground near (x, z) that isn't a road
  function spot(x, z, clear = 1.4, road = 2.6) {
    for (let r = 0; r < 14; r += 0.7) {
      for (let k = 0; k < (r ? 14 : 1); k++) {
        const a = (k / 14) * Math.PI * 2 + r;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (A.heightAt(px, pz) < A.SEA_LEVEL + 0.6) continue;
        if (A.roadDist && A.roadDist(px, pz) < road) continue;
        if (Math.abs(A.walkY(px + 1, pz) - A.walkY(px - 1, pz)) > 0.5 || Math.abs(A.walkY(px, pz + 1) - A.walkY(px, pz - 1)) > 0.5) continue;
        const f = A.freeNear(px, pz, clear);
        if (Math.hypot(f.x - px, f.z - pz) < 0.01) return { x: px, z: pz };
      }
    }
    return A.freeNear(x, z, clear);
  }

  // ---------- meshes ----------
  const M = {};
  const mat = (c, o = {}) => (M[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o }));
  const G = {
    sphere: new THREE.SphereGeometry(1, 12, 9),
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
    cone: new THREE.ConeGeometry(1, 1, 10),
  };
  const part = (g, m, sx, sy, sz, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(G[g], m);
    o.scale.set(sx, sy, sz);
    o.position.set(x, y, z);
    o.castShadow = true;
    return o;
  };
  function makeMesh(kind) {
    const g = new THREE.Group();
    const K = KINDS[kind];
    const r = K.r;
    switch (kind) {
      case 'ball':
        g.add(part('sphere', mat('#e5484d'), r, r, r));
        g.add(part('cyl', mat('#ffd84a'), r * 1.01, r * 0.25, r * 1.01));
        break;
      case 'coconut':
        g.add(part('sphere', mat('#6b4a2b', { roughness: 1 }), r, r * 1.1, r));
        for (const a of [0, 2.1, 4.2]) g.add(part('sphere', mat('#2c1d10'), r * 0.14, r * 0.14, r * 0.14, Math.cos(a) * r * 0.3, r * 1.02, Math.sin(a) * r * 0.3));
        break;
      case 'plane': {
        const m = mat('#fbfaf6', { side: THREE.DoubleSide, roughness: 0.9 });
        const shape = new THREE.Shape();
        shape.moveTo(0, 0.18);
        shape.lineTo(0.11, -0.1);
        shape.lineTo(0, -0.05);
        shape.lineTo(-0.11, -0.1);
        shape.closePath();
        const w = new THREE.Mesh(new THREE.ShapeGeometry(shape), m);
        w.rotation.x = -Math.PI / 2;
        w.castShadow = true;
        g.add(w);
        const keel = part('box', m, 0.004, 0.035, 0.22, 0, -0.018, 0.02);
        g.add(keel);
        break;
      }
      case 'pot':
        g.add(part('sphere', mat('#c46a3a', { roughness: 0.9 }), r, r * 0.9, r));
        g.add(part('cyl', mat('#b35d30', { roughness: 0.9 }), r * 0.55, r * 0.35, r * 0.55, 0, r * 0.85, 0));
        g.add(part('cyl', mat('#5a3b22'), r * 0.48, 0.01, r * 0.48, 0, r * 1.03, 0));
        break;
      case 'crate': {
        const w = mat('#b98a4a', { roughness: 0.95 });
        const d = mat('#8a6331', { roughness: 0.95 });
        g.add(part('box', w, r * 1.9, r * 1.5, r * 1.9));
        for (const y of [-0.55, 0.55]) g.add(part('box', d, r * 1.96, r * 0.2, r * 1.96, 0, y * r, 0));
        break;
      }
      case 'can': {
        const m = mat('#2f9e6e', { metalness: 0.4, roughness: 0.45 });
        g.add(part('cyl', m, r * 0.7, r * 1.1, r * 0.7));
        const sp = part('cyl', m, 0.018, 0.26, 0.018, 0, 0.03, 0.15);
        sp.rotation.x = 1.0;
        g.add(sp);
        g.add(part('cyl', mat('#a9d8c2'), 0.035, 0.02, 0.035, 0, 0.13, 0.25));
        const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 14, Math.PI), m);
        h.position.set(0, r * 0.55, -0.02);
        h.rotation.y = Math.PI / 2;
        g.add(h);
        g.userData.spout = new THREE.Vector3(0, 0.13, 0.26);
        break;
      }
      case 'samosa':
        g.add(part('cone', mat('#d7a24a', { roughness: 0.8 }), 0.07, 0.09, 0.05).rotateZ(Math.PI / 2).rotateY(0.3));
        break;
      case 'mango':
        g.add(part('sphere', mat('#f2a516'), 0.06, 0.075, 0.055));
        g.add(part('sphere', mat('#7fbf3f'), 0.02, 0.012, 0.03, 0, 0.07, 0.01));
        break;
      case 'banana': {
        const b = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 12, Math.PI * 0.75), mat('#f5d33b'));
        b.rotation.z = 0.4;
        b.castShadow = true;
        g.add(b);
        break;
      }
      case 'bhutta':
        g.add(part('cyl', mat('#f2c230'), 0.025, 0.14, 0.025).rotateZ(1.2));
        g.add(part('cone', mat('#8bb35a'), 0.03, 0.08, 0.03, 0.06, -0.03, 0).rotateZ(1.2));
        break;
      case 'jalebi': {
        const j = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 16), mat('#ff8a1f', { roughness: 0.3 }));
        j.rotation.x = Math.PI / 2;
        g.add(j);
        const j2 = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.011, 6, 12), mat('#ff8a1f', { roughness: 0.3 }));
        j2.rotation.x = Math.PI / 2;
        g.add(j2);
        break;
      }
      case 'tomato':
        g.add(part('sphere', mat('#e5383b', { roughness: 0.35 }), 0.055, 0.048, 0.055));
        g.add(part('cone', mat('#3d8b3d'), 0.025, 0.02, 0.025, 0, 0.05, 0));
        break;
      case 'carrot':
        g.add(part('cone', mat('#f28c28'), 0.025, 0.16, 0.025).rotateX(Math.PI));
        g.add(part('cone', mat('#4caf50'), 0.03, 0.07, 0.03, 0, 0.11, 0));
        break;
      case 'chilli':
        g.add(part('cone', mat('#3a9d3a', { roughness: 0.3 }), 0.014, 0.12, 0.014).rotateZ(0.3));
        break;
      case 'marigold':
      case 'sunflower': {
        const big = kind === 'sunflower';
        g.add(part('cyl', mat('#4f8a3a'), 0.008, big ? 0.5 : 0.3, 0.008, 0, big ? -0.22 : -0.12, 0));
        g.add(part('sphere', mat(big ? '#f5c518' : '#ff9a1f'), big ? 0.1 : 0.05, big ? 0.025 : 0.035, big ? 0.1 : 0.05, 0, 0.04, 0).rotateX(big ? -1.1 : 0));
        if (big) g.add(part('sphere', mat('#5a3b1c'), 0.05, 0.03, 0.05, 0, 0.055, 0.02).rotateX(-1.1));
        break;
      }
      case 'wrapper':
        g.add(part('box', mat('#efe6d2', { roughness: 1 }), 0.09, 0.01, 0.07).rotateY(0.6).rotateZ(0.3));
        break;
      case 'peel': {
        for (let k = 0; k < 3; k++) {
          const s = part('box', mat('#f5d33b'), 0.025, 0.006, 0.08, Math.cos(k * 2.1) * 0.03, 0, Math.sin(k * 2.1) * 0.03);
          s.rotation.y = k * 2.1;
          g.add(s);
        }
        break;
      }
      case 'cob':
        g.add(part('cyl', mat('#e8d9a0'), 0.018, 0.1, 0.018).rotateZ(Math.PI / 2));
        break;
    }
    return g;
  }

  // ---------- the things ----------
  const things = [];
  let held = null; // the thing in your hands
  function add(kind, x, z, { home = true, cart = null, y = null, label = null } = {}) {
    const K = KINDS[kind];
    const mesh = makeMesh(kind);
    const s = surface(x, z);
    mesh.position.set(x, y ?? s.y + K.r, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    root.add(mesh);
    const th = { kind, K, mesh, vel: new THREE.Vector3(), state: 'rest', home: home ? { x, z, y: mesh.position.y } : null, cart, onCart: cart, unpaid: null, restT: t(), kickT: -9, flyT: 0, thrower: null };
    th.it = A.reg({
      label: label || (cart ? `${K.icon} ${cap(K.name)} · ₹${K.price}` : `${K.icon} ${cap(K.name)}`),
      verb: cart ? 'Take one' : K.big ? 'Pick it up' : K.food ? 'Pick it up' : 'Pick it up',
      reach: K.big ? 1.7 : 1.45,
      x,
      z,
      when: () => !held && (th.state === 'rest') && outside() && !A.current(),
      fn: () => take(th),
    });
    things.push(th);
    return th;
  }
  function attach(th) {
    const m = th.mesh;
    m.removeFromParent();
    m.rotation.set(0, 0, 0);
    if (th.K.big) {
      player.root.add(m);
      m.position.set(0, 1.05, 0.38);
      state.carry = true;
    } else {
      player.parts.armR.elbow.add(m);
      m.position.set(0, -0.34, 0.07);
      if (th.kind === 'can') m.rotation.set(0, 0, 0);
      if (th.kind === 'plane') m.rotation.set(-1.2, 0, 0);
    }
  }
  function release(th) {
    const m = th.mesh;
    m.getWorldPosition(v1);
    m.removeFromParent();
    root.add(m);
    root.worldToLocal(m.position.copy(v1));
    if (th.K.big) state.carry = false;
    if (held === th) held = null;
  }
  function take(th, { quiet = false } = {}) {
    if (held) putDown();
    held = th;
    th.state = 'held';
    th.vel.set(0, 0, 0);
    const low = th.mesh.position.y < state.pos.y + 0.6;
    if (!quiet) {
      A.pose(low ? 'crouch' : 'handover', low ? 0.35 : 0.3, ['hold', 1.2]);
      sfx('collect', { gap: 0.1 });
    }
    attach(th);
    if (th.onCart) {
      th.unpaid = th.onCart;
      th.onCart = null;
      if (!A.has('honest') && !A.has('thief')) ui.toast(`<b>${th.K.icon} ₹${th.K.price}.</b> Pay at the cart with <kbd>E</kbd>… or just walk off with it.`, 3600, { quiet: true });
    }
    A.stamp('pick', { quiet: true });
    hint(true);
  }
  function putDown() {
    const th = held;
    if (!th) return;
    release(th);
    const [fx0, fz0] = fwd();
    const x = state.pos.x + fx0 * 0.55;
    const z = state.pos.z + fz0 * 0.55;
    th.mesh.position.set(x, state.pos.y + 1.0, z);
    th.vel.set(0, -0.5, 0);
    th.state = 'fly';
    th.thrower = 'player';
    th.flyT = 0;
    A.pose('crouch', 0.3);
    if (th.K.litter) litterWatch(th, x, z);
  }
  // throwing: hold R (or the throw button) to wind up further
  let charge = null;
  function windUp() {
    if (!held || charge !== null || !outside()) return;
    charge = t();
    A.pose('windup', Infinity);
  }
  function letGo() {
    if (charge === null) return;
    const p = THREE.MathUtils.clamp((t() - charge) / 0.9, 0.12, 1);
    charge = null;
    if (!held) return A.unpose();
    const th = held;
    release(th);
    const [fx0, fz0] = fwd();
    const K = th.K;
    const sp = K.big ? 3 + p * 4 : K.glide ? 5 + p * 6 : 6 + p * 12;
    const a = K.glide ? 0.12 : K.big ? 0.6 : 0.42;
    th.vel.set(fx0 * sp * Math.cos(a), sp * Math.sin(a), fz0 * sp * Math.cos(a));
    // it leaves from in front of you, not off to the side where the hand was: it goes where you're facing
    const m = th.mesh.position;
    m.set(state.pos.x + fx0 * 0.45, Math.max(m.y, state.pos.y + 1.3), state.pos.z + fz0 * 0.45);
    th.state = 'fly';
    th.flyT = 0;
    th.thrower = 'player';
    th.from = { x: state.pos.x, z: state.pos.z };
    th.spin = (Math.random() - 0.5) * 14;
    A.pose('fling', 0.45);
    sfx('whoosh');
    hint(true);
  }

  // ---------- physics ----------
  const cols = () => A.colliders;
  function collide(th) {
    const p = th.mesh.position;
    const r = th.K.r;
    for (const c of cols()) {
      if (c.walkers || (c.bin && p.y > c.top - 0.3)) continue;
      if (c.box) {
        const b = c.box;
        if (p.x > b.minX - r && p.x < b.maxX + r && p.z > b.minZ - r && p.z < b.maxZ + r) {
          const dl = p.x - (b.minX - r);
          const dr = b.maxX + r - p.x;
          const dn = p.z - (b.minZ - r);
          const df = b.maxZ + r - p.z;
          const m = Math.min(dl, dr, dn, df);
          if (m === dl) {
            p.x = b.minX - r;
            th.vel.x = -Math.abs(th.vel.x) * 0.4;
          } else if (m === dr) {
            p.x = b.maxX + r;
            th.vel.x = Math.abs(th.vel.x) * 0.4;
          } else if (m === dn) {
            p.z = b.minZ - r;
            th.vel.z = -Math.abs(th.vel.z) * 0.4;
          } else {
            p.z = b.maxZ + r;
            th.vel.z = Math.abs(th.vel.z) * 0.4;
          }
          bonkSound(th);
        }
        continue;
      }
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      if (Math.abs(dx) > c.r + r || Math.abs(dz) > c.r + r) continue;
      const d = Math.hypot(dx, dz);
      if (d < c.r + r && d > 1e-4) {
        const nx = dx / d;
        const nz = dz / d;
        p.x = c.x + nx * (c.r + r);
        p.z = c.z + nz * (c.r + r);
        const vn = th.vel.x * nx + th.vel.z * nz;
        if (vn < 0) {
          th.vel.x -= 1.45 * vn * nx;
          th.vel.z -= 1.45 * vn * nz;
          bonkSound(th);
        }
      }
    }
  }
  function bonkSound(th) {
    if (th.vel.lengthSq() < 4 || t() - (th.sndT || 0) < 0.15) return;
    th.sndT = t();
    sfx(th.K.big ? 'bump' : 'tick', { pos: th.mesh.position, range: 25, gap: 0.05 });
  }
  const npcPos = new THREE.Vector3();
  function physics(th, dt) {
    const p = th.mesh.position;
    const K = th.K;
    th.flyT += dt;
    if (th.state === 'float') {
      const s = surface(p.x, p.z);
      th.vel.multiplyScalar(Math.max(0, 1 - dt * 0.6));
      p.x += th.vel.x * dt;
      p.z += th.vel.z * dt;
      p.y = s.y + Math.sin(t() * 2 + th.flyT) * 0.03;
      th.mesh.rotation.z = Math.sin(t() * 1.3) * 0.2;
      // drifted ashore, or floated long enough: back home
      if (!s.water) th.state = 'rest';
      else if (th.flyT > 25) respawn(th);
      return;
    }
    th.vel.y -= (K.glide ? 2.6 : 9.8) * dt;
    if (K.glide) {
      th.vel.y = Math.max(th.vel.y, -1.1);
      th.vel.x *= 1 - dt * 0.12;
      th.vel.z *= 1 - dt * 0.12;
    }
    p.addScaledVector(th.vel, dt);
    const hs = Math.hypot(th.vel.x, th.vel.z);
    if (K.glide && hs > 0.5) {
      th.mesh.rotation.y = Math.atan2(th.vel.x, th.vel.z);
      th.mesh.rotation.x = 0;
      th.mesh.rotation.z = Math.sin(th.flyT * 3) * 0.25;
    }
    collide(th);
    const s = surface(p.x, p.z);
    if (s.water && p.y < s.y) {
      v1.set(p.x, s.y, p.z);
      fx.splash(v1, { n: K.big ? 16 : 8, s: K.big ? 0.22 : 0.14 });
      fx.ripple(v1, { size: K.big ? 1.6 : 0.9 });
      sfx(K.big ? 'splash' : 'plop', { pos: v1, range: 35, gap: 0.1 });
      if (K.float) {
        th.state = 'float';
        th.flyT = 0;
        th.vel.y = 0;
        th.vel.x *= 0.3;
        th.vel.z *= 0.3;
      } else gone(th, 25);
      return;
    }
    const gy = s.y + K.r;
    if (p.y <= gy) {
      p.y = gy;
      const impact = -th.vel.y;
      if (K.breaks && Math.hypot(hs, impact) > K.breaks) return smash(th);
      if (impact > 1.3) {
        th.vel.y = impact * K.bounce;
        th.vel.x *= 0.78;
        th.vel.z *= 0.78;
        if (impact > 2.2) sfx(K.big ? 'bump' : th.kind === 'ball' ? 'kick' : 'tick', { pos: p, range: 25, gap: 0.08 });
      } else {
        th.vel.y = 0;
        const f = Math.max(0, 1 - K.roll * dt);
        th.vel.x *= f;
        th.vel.z *= f;
        // rolling: turn about the axis across the way it's going
        if (hs > 0.05 && !K.glide && !K.big) {
          v2.set(th.vel.z, 0, -th.vel.x).normalize();
          th.mesh.rotateOnWorldAxis(v2, (hs * dt) / K.r);
        }
        if (hs < 0.12) {
          th.state = 'rest';
          th.restT = t();
          th.vel.set(0, 0, 0);
          th.it.x = p.x;
          th.it.z = p.z;
          landed(th);
          return;
        }
      }
    } else if (!K.glide) th.mesh.rotation.x += (th.spin || 0) * dt;
    th.it.x = p.x;
    th.it.z = p.z;
    // people in the way
    const speed = th.vel.length();
    if (th.flyT > 0.12 && speed > 2.5) {
      for (const n of village.npcs) {
        if (!n.p.root.visible || n === th.thrower) continue;
        n.p.root.getWorldPosition(npcPos);
        const dx = p.x - npcPos.x;
        const dz = p.z - npcPos.z;
        if (Math.abs(dx) > 1.2 || Math.abs(dz) > 1.2) continue;
        const h = p.y - npcPos.y;
        if (h < 0.15 || h > 2.0) continue;
        const d = Math.hypot(dx, dz);
        // a ball thrown to someone (not too hard): they catch it and throw it back
        if (K.catchable && !n.rider && !n.p.react && d < 1.0 && speed < 15 && h > 0.6 && th.thrower === 'player') return npcCatch(th, n);
        if (d < 0.5 + K.r) {
          npcBonk(n, th, speed);
          th.vel.x *= -0.3;
          th.vel.z *= -0.3;
          th.vel.y = Math.max(th.vel.y, 1);
          break;
        }
      }
    }
    // the player catches things coming their way
    if (!held && th.flyT > 0.35 && !K.big && !K.litter && th.thrower && th.thrower !== 'player') {
      const d = Math.hypot(p.x - state.pos.x, p.z - state.pos.z);
      const h = p.y - state.pos.y;
      if (d < 0.75 && h > 0.5 && h < 2.1 && outside()) {
        const from = th.thrower;
        take(th, { quiet: true });
        A.pose('catch', 0.5, ['hold', 1]);
        sfx('collect');
        if (from && from !== 'player') {
          A.S.rally = (A.S.rally || 0) + 1;
          if (A.S.rally >= 3) A.stamp('catch');
          fx.pop(v1.set(state.pos.x, state.pos.y + 2.2, state.pos.z), A.S.rally >= 3 ? '🤾 Rally!' : 'Caught!', { t: 1 });
        }
      }
    }
  }
  function landed(th) {
    // a long throw
    if (th.thrower === 'player' && th.from) {
      const d = Math.hypot(th.mesh.position.x - th.from.x, th.mesh.position.z - th.from.z);
      if (d > 25) A.stamp('throw');
      th.from = null;
    }
    if (th.K.litter) litterWatch(th, th.mesh.position.x, th.mesh.position.z);
  }
  function smash(th) {
    const p = th.mesh.position;
    for (let k = 0; k < 16; k++) fx.spark(p.x, p.y, p.z, (Math.random() - 0.5) * 4, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 4, { color: k % 3 ? '#c46a3a' : '#5a3b22', s: 0.16, t: 0.9, g: 9.8, d: 0.4 });
    sfx('crash', { pos: p, range: 40 });
    A.stamp('smash');
    const n = nearestNpc(p.x, p.z, 9);
    if (n) say(n, pick(['Arre! My pot!', 'Who broke that?!', 'Tch tch tch.']));
    gone(th, 40);
  }
  function gone(th, secs) {
    th.state = 'gone';
    th.mesh.visible = false;
    if (held === th) release(th);
    th.mesh.removeFromParent();
    root.add(th.mesh);
    th.unpaid = null;
    if (!th.home) {
      // grown things and litter don't come back
      const i = things.indexOf(th);
      if (i >= 0) things.splice(i, 1);
      th.it.when = () => false;
      return;
    }
    th.backAt = t() + secs;
  }
  function respawn(th) {
    if (!th.home) return gone(th, 0);
    th.mesh.visible = true;
    th.mesh.position.set(th.home.x, th.home.y, th.home.z);
    th.mesh.rotation.set(0, Math.random() * 6, 0);
    th.vel.set(0, 0, 0);
    th.state = 'rest';
    th.restT = t();
    th.onCart = th.cart;
    th.unpaid = null;
    th.it.x = th.home.x;
    th.it.z = th.home.z;
    if (A.near(th.home.x, th.home.z, 25)) fx.burst(v1.set(th.home.x, th.home.y + 0.1, th.home.z), { n: 8, speed: 1.5, colors: ['#ffffff', '#ffd84a'], s: 0.12, t: 0.6, g: 1 });
  }

  // ---------- people ----------
  function nearestNpc(x, z, r, filter = () => true) {
    let best = null;
    let bd = r;
    for (const n of village.npcs) {
      if (!n.p.root.visible || !filter(n)) continue;
      n.p.root.getWorldPosition(npcPos);
      const d = Math.hypot(npcPos.x - x, npcPos.z - z);
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    return best;
  }
  const headPos = (n) => n.p.parts.head.getWorldPosition(new THREE.Vector3()).add(v3.set(0, 0.55, 0));
  function say(n, text) {
    fx.pop(headPos(n), text, { t: 1.8, rise: 0.6 });
  }
  function face(n, x, z) {
    const r = n.p.root;
    r.getWorldPosition(npcPos);
    const a = Math.atan2(x - npcPos.x, z - npcPos.z) - (r.parent?.rotation.y || 0);
    r.rotation.y = a;
  }
  function npcPose(n, name, secs, delay = 0) {
    const now = t();
    n.p.join = { pose: name, from: now + delay, until: now + delay + secs };
    n.p.halt = Math.max(n.p.halt || 0, now + delay + secs);
  }
  function npcBonk(n, th, speed) {
    n.p.root.getWorldQuaternion(q1);
    v2.copy(th.vel).setY(0).normalize().applyQuaternion(q1.invert());
    if (hit(n.p, speed > 11 ? 'fall' : 'stumble', v2, t())) {
      sfx('bump', { pos: th.mesh.position, range: 25 });
      say(n, pick(SAY.bonk));
      if (th.thrower === 'player') A.stamp('bonk');
    }
  }
  const q1 = new THREE.Quaternion();
  function npcCatch(th, n) {
    th.state = 'npc';
    th.vel.set(0, 0, 0);
    face(n, state.pos.x, state.pos.z);
    npcPose(n, 'catch', 0.9);
    th.mesh.removeFromParent();
    n.p.parts.armR.elbow.add(th.mesh);
    th.mesh.position.set(0, -0.34, 0.07);
    sfx('collect', { pos: npcPos, range: 25 });
    after(0.9, () => {
      face(n, state.pos.x, state.pos.z);
      npcPose(n, 'windup', 0.45);
      npcPose(n, 'windup', 0.45);
    });
    after(1.35, () => {
      n.p.join = { pose: 'fling', from: t(), until: t() + 0.5 };
      // a lob that lands in your hands
      th.mesh.getWorldPosition(v1);
      th.mesh.removeFromParent();
      root.add(th.mesh);
      th.mesh.position.copy(v1);
      const tx = state.pos.x;
      const tz = state.pos.z;
      const ty = state.pos.y + 1.25;
      const dist = Math.hypot(tx - v1.x, tz - v1.z);
      const T = THREE.MathUtils.clamp(dist / 8, 0.55, 1.5);
      th.vel.set((tx - v1.x) / T, (ty - v1.y + 0.5 * 9.8 * T * T) / T, (tz - v1.z) / T);
      th.state = 'fly';
      th.flyT = 0;
      th.thrower = n;
      sfx('whoosh', { pos: v1, range: 25 });
      say(n, pick(SAY.catch));
    });
  }

  // high fives, gifts, borrowing a bicycle: one prompt that follows whoever's nearest
  const facing = (x, z) => {
    const [fx0, fz0] = fwd();
    const dx = x - state.pos.x;
    const dz = z - state.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    return (dx * fx0 + dz * fz0) / d;
  };
  let mate = null;
  const mateIt = A.reg({
    label: 'Someone',
    verb: 'High five',
    reach: 2.0,
    x: 1e6,
    z: 1e6,
    when: () => !!mate && outside() && !A.current(),
    fn: () => mate && meet(mate),
  });
  function findMate() {
    mate = null;
    if (!outside() || A.current()) return;
    let bd = 2.4;
    for (const n of village.npcs) {
      if (!n.p.root.visible || (n.p.react && n.p.react.type !== 'wave') || n.borrowedFrom) continue;
      n.p.root.getWorldPosition(npcPos);
      const d = Math.hypot(npcPos.x - state.pos.x, npcPos.z - state.pos.z);
      const bike = n.rider && bicycleOf(n);
      if (n.rider && !bike) continue;
      if (d < bd && (facing(npcPos.x, npcPos.z) > 0.2 || d < 1.1)) {
        bd = d;
        mate = n;
      }
    }
    if (!mate) {
      mateIt.x = mateIt.z = 1e6;
      return;
    }
    mate.p.root.getWorldPosition(npcPos);
    mateIt.x = npcPos.x;
    mateIt.z = npcPos.z;
    const who = mate.role || 'Neighbour';
    if (mate.rider) {
      mateIt.label = `🚲 ${who}`;
      mateIt.verb = held ? 'Wave them down' : 'Borrow their bicycle';
    } else {
      mateIt.label = who;
      mateIt.verb = held ? `Give them the ${held.K.name}` : 'High five';
    }
  }
  function meet(n) {
    if (n.rider) {
      if (held) {
        npcPose(n, 'wave', 1.2);
        return say(n, 'Hello!');
      }
      return borrowFrom(n);
    }
    face(n, state.pos.x, state.pos.z);
    n.p.root.getWorldPosition(npcPos);
    state.heading = Math.atan2(npcPos.x - state.pos.x, npcPos.z - state.pos.z);
    if (held) return give(n, held);
    // a high five (now and then they leave you hanging)
    const slow = Math.random() < 0.15;
    A.pose('highfive', 0.7, ['cheer', 0.8]);
    npcPose(n, 'highfive', slow ? 0.25 : 0.8);
    if (slow) {
      after(0.3, () => {
        npcPose(n, 'point', 1.2);
        say(n, pick(SAY.slow));
      });
      return;
    }
    after(0.3, () => {
      sfx('clap');
      n.p.parts.head.getWorldPosition(v1);
      v1.lerp(state.pos, 0.5).setY(state.pos.y + 2.15);
      fx.pop(v1, '✋', { t: 1, rise: 0.8 });
      fx.burst(v1, { n: 10, speed: 2.5, colors: ['#ffd84a', '#ffffff'], s: 0.14, t: 0.5, g: 2 });
      say(n, pick(SAY.hi5));
      if (++A.S.hi5 >= 5) A.stamp('highfive');
      A.save();
    });
  }
  function give(n, th) {
    A.pose('handover', 0.8);
    release(th);
    th.state = 'npc';
    th.mesh.removeFromParent();
    n.p.parts.armR.elbow.add(th.mesh);
    th.mesh.position.set(0, -0.34, 0.07);
    th.mesh.rotation.set(0, 0, 0);
    if (th.kind === 'ball') {
      say(n, 'Oh, catch?');
      npcPose(n, 'catch', 0.6);
      after(0.6, () => npcCatchFromHand(th, n));
      return;
    }
    const K = th.K;
    if (K.food) {
      npcPose(n, 'eat', 2.6);
      after(0.4, () => say(n, pick(SAY.yum)));
      after(2.6, () => {
        crumbs(th.mesh, K);
        gone(th, 20);
      });
    } else if (K.flower) {
      npcPose(n, 'sniff', 2.2);
      after(0.3, () => {
        say(n, pick(SAY.thanks));
        fx.burst(headPos(n), { n: 8, speed: 1.5, colors: ['#ff4f8b', '#ffd1e0'], s: 0.18, t: 1, g: -0.5 });
      });
      after(2.4, () => gone(th, 0));
      if (K.flower) A.stamp('flowers');
    } else if (th.kind === 'can') {
      npcPose(n, 'hold', 1.2);
      say(n, 'I’ll put it back by the tap');
      after(1.2, () => gone(th, 1));
    } else {
      npcPose(n, 'hold', 1.4);
      say(n, pick(SAY.odd));
      after(1.5, () => {
        // they put it down at their feet
        th.mesh.getWorldPosition(v1);
        th.mesh.removeFromParent();
        root.add(th.mesh);
        th.mesh.position.copy(v1);
        th.vel.set(0, 0, 0);
        th.state = 'fly';
        th.thrower = n;
        th.flyT = 0;
      });
    }
    if (!K.litter) A.stamp('gift');
    else say(n, pick(SAY.litter));
    hint(true);
  }
  function npcCatchFromHand(th, n) {
    th.mesh.removeFromParent();
    root.add(th.mesh);
    n.p.parts.armR.elbow.getWorldPosition(th.mesh.position);
    npcCatch(th, n);
  }
  function crumbs(obj, K) {
    obj.getWorldPosition(v1);
    const c = { samosa: '#d7a24a', mango: '#f2a516', banana: '#f5d33b', bhutta: '#f2c230', jalebi: '#ff8a1f', tomato: '#e5383b', carrot: '#f28c28', chilli: '#3a9d3a' }[Object.keys(KINDS).find((k) => KINDS[k] === K)] || '#d7a24a';
    for (let k = 0; k < 6; k++) fx.spark(v1.x, v1.y, v1.z, (Math.random() - 0.5) * 1.2, Math.random() * 0.8, (Math.random() - 0.5) * 1.2, { color: c, s: 0.08, t: 0.7, g: 9, d: 0.5 });
  }

  // ---------- eating ----------
  let eating = null;
  function eat() {
    const th = held;
    if (!th || !th.K.food || eating) return;
    eating = { th, t0: t(), bites: 0 };
    A.pose('eat', 2.4);
  }
  function eatTick() {
    const e = eating;
    if (!e) return;
    const k = t() - e.t0;
    if (held !== e.th || state.speed > 1.5) {
      eating = null;
      return;
    }
    const want = Math.min(3, Math.floor(k / 0.75));
    while (e.bites < want) {
      e.bites++;
      e.th.mesh.scale.multiplyScalar(0.68);
      crumbs(e.th.mesh, e.th.K);
      sfx('chomp', { gap: 0.2 });
    }
    if (k < 2.4) return;
    eating = null;
    const th = e.th;
    const K = th.K;
    if (th.unpaid) {
      th.unpaid.owed += K.price;
      th.unpaid = null;
    }
    release(th);
    th.mesh.scale.setScalar(1);
    gone(th, 20);
    A.S.ate[th.kind] = (A.S.ate[th.kind] || 0) + 1;
    if (Object.keys(A.S.ate).length >= 5) A.stamp('foodie');
    A.save();
    afterTaste(K, th.kind);
    // what's left in your hand
    if (K.leaves) {
      const l = add(K.leaves, state.pos.x, state.pos.z, { home: false });
      take(l, { quiet: true });
    }
    hint(true);
  }
  let boostUntil = 0;
  let steamUntil = 0;
  let myBoost = 0;
  function boost(k, secs) {
    if ((state.boost || 1) <= k) state.boost = myBoost = k;
    boostUntil = Math.max(boostUntil, t() + secs);
  }
  function afterTaste(K, kind) {
    const head = player.parts.head.getWorldPosition(new THREE.Vector3()).add(v3.set(0, 0.5, 0));
    if (K.effect === 'energy') {
      boost(1.3, 25);
      fx.pop(head, `${K.icon} Energy!`, { t: 1.4 });
      ui.toast(`<b>${K.icon} That hit the spot.</b> You’re a bit quicker for a while.`, 2400, { quiet: true });
    } else if (K.effect === 'sugar') {
      boost(1.2, 15);
      fx.pop(head, '🍥 Sugar rush!', { t: 1.4 });
      sugarUntil = t() + 15;
    } else if (K.effect === 'spicy') {
      boost(1.6, 6);
      steamUntil = t() + 6;
      fx.pop(head, '🌶️ SPICY!', { color: '#ff6b4a', t: 1.6 });
      sfx('puff');
      A.stamp('chilli');
    } else {
      fx.pop(head, `${K.icon} 😋`, { t: 1.4 });
      fx.burst(head, { n: 8, speed: 1.2, colors: ['#ff4f8b', '#ffd1e0'], s: 0.16, t: 0.9, g: -0.5 });
    }
    void kind;
  }
  let sugarUntil = 0;

  // ---------- litter, bins and banana peels ----------
  const bins = [];
  function makeBin(x, z) {
    const g = new THREE.Group();
    const y = A.walkY(x, z);
    g.position.set(x, y, z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.8, 14, 1, true), mat('#2f8f5b', { side: THREE.DoubleSide, roughness: 0.6 }));
    body.position.y = 0.4;
    body.castShadow = true;
    g.add(body);
    g.add(part('cyl', mat('#22252b'), 0.24, 0.02, 0.24, 0, 0.05, 0));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 18), mat('#1f6b43'));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.8;
    g.add(rim);
    // a little recycling arrow badge
    g.add(part('box', mat('#ffffff'), 0.16, 0.16, 0.01, 0, 0.45, 0.255));
    root.add(g);
    const b = { x, z, y, top: y + 0.8 };
    bins.push(b);
    A.colliders.push({ x, z, r: 0.3, bin: true, top: b.top });
    return b;
  }
  function binCheck(th) {
    const p = th.mesh.position;
    for (const b of bins) {
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      if (d < 0.3 && p.y < b.top + 0.15 && p.y > b.top - 0.4 && th.vel.y < 0) {
        const far = th.from ? Math.hypot(b.x - th.from.x, b.z - th.from.z) : 0;
        v1.set(b.x, b.top + 0.4, b.z);
        sfx('goal', { pos: v1, range: 30 });
        fx.pop(v1, far > 4 ? '🏀 Three-pointer!' : th.K.litter ? '♻️ Binned!' : 'In the bin!', { t: 1.4 });
        fx.burst(v1, { n: 10, speed: 2, colors: ['#2f9e6e', '#ffffff'], s: 0.14, t: 0.6, g: 3 });
        if (th.K.litter) {
          A.stamp('bin');
          if (far > 4) A.stamp('threepointer');
        }
        th.thrower = null;
        th.home ? respawn(th) : gone(th, 0);
        return true;
      }
    }
    return false;
  }
  // litter left on the ground: someone nearby has a word
  function litterWatch(th, x, z) {
    if (th.watched) return;
    th.watched = true;
    const n = nearestNpc(x, z, 7, (m) => !m.rider);
    if (n) after(0.6, () => {
      face(n, state.pos.x, state.pos.z);
      npcPose(n, 'scold', 1.4);
      say(n, pick(SAY.litter));
    });
    th.home = null; // litter doesn't come back
    th.dropAt = t();
  }
  // walkers stepping on a banana peel
  function peelTick() {
    for (const th of things) {
      if (!th.K.slippery || th.state !== 'rest') continue;
      const p = th.mesh.position;
      for (const n of village.npcs) {
        if (!n.p.root.visible || n.rider || n.p.react) continue;
        n.p.root.getWorldPosition(npcPos);
        if (Math.abs(npcPos.x - p.x) > 0.4 || Math.abs(npcPos.z - p.z) > 0.4) continue;
        n.p.root.getWorldQuaternion(q1);
        if (hit(n.p, 'fall', v2.set(0, 0, -1), t())) {
          sfx('bump', { pos: p, range: 25 });
          say(n, pick(SAY.slip));
          A.stamp('slip');
          // a peel's good for three falls, then it's mush
          if ((th.slips = (th.slips || 0) + 1) >= 3) {
            gone(th, 0);
            break;
          }
          th.vel.set((Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3);
          th.state = 'fly';
          th.thrower = null;
          th.flyT = 0;
        }
      }
      // and you: at a run you go flying too
      if (state.speed > 6 && Math.hypot(state.pos.x - p.x, state.pos.z - p.z) < 0.35 && outside()) {
        if (hit(player, 'stumble', v2.set(0, 0, 1), t())) {
          state.speed *= 0.2;
          sfx('bump');
          ui.toast('<b>🍌 Whoops.</b> Who left a banana peel there? (You did.)', 2400, { quiet: true });
        }
      }
    }
  }

  // ---------- kicking: walk into a ball and it goes ----------
  function kickTick() {
    if (!outside() || state.speed < 1.3) return;
    const [fx0, fz0] = fwd();
    for (const th of things) {
      if (th.state !== 'rest' && th.state !== 'fly') continue;
      const p = th.mesh.position;
      const dx = p.x - state.pos.x;
      const dz = p.z - state.pos.z;
      if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue;
      if (Math.hypot(dx, dz) > th.K.r + 0.38 || p.y - state.pos.y > 0.6 || t() - th.kickT < 0.4) continue;
      th.kickT = t();
      const s = state.speed * (th.K.big ? 0.45 : 1.15);
      th.vel.set(fx0 * s, th.K.kick * Math.min(1, state.speed / 5), fz0 * s);
      th.state = 'fly';
      th.flyT = 0.2;
      th.thrower = 'player';
      th.from = { x: state.pos.x, z: state.pos.z };
      sfx(th.kind === 'ball' ? 'kick' : th.K.big ? 'bump' : 'tick', { gap: 0.1 });
      if (th.kind === 'ball') A.stamp('kick');
    }
  }

  // ---------- bicycles: parked ones in racks, and ones you borrow from people ----------
  let borrowed = null;
  const racks = [];
  const BIKE_COLOURS = ['#e5484d', '#2f9e6e', '#f2a516', '#7b61ff', '#1f2937', '#ff6fb1', '#00a3c4', '#b98a4a'];
  function makeRack(x, z, heading, n = 2) {
    const g = new THREE.Group();
    const y = A.walkY(x, z);
    g.position.set(x, y, z);
    g.rotation.y = heading;
    root.add(g);
    const steel = mat('#c9ced6', { metalness: 0.8, roughness: 0.3 });
    for (let k = 0; k < n + 1; k++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 6, 14, Math.PI), steel);
      hoop.position.set((k - n / 2) * 0.9, 0.02, 0);
      hoop.rotation.y = Math.PI / 2;
      hoop.castShadow = true;
      g.add(hoop);
    }
    for (let k = 0; k < n; k++) {
      const color = BIKE_COLOURS[(racks.length * 3 + k) % BIKE_COLOURS.length];
      const bike = makeBicycle(color);
      const lx = (k - (n - 1) / 2) * 0.9;
      bike.position.set(lx, 0, 0);
      bike.rotation.z = 0.08;
      g.add(bike);
      const wx = x + Math.cos(heading) * lx;
      const wz = z - Math.sin(heading) * lx;
      const r = { bike, color, x: wx, z: wz, heading, takenAt: 0 };
      r.it = A.reg({
        label: '🚲 A parked bicycle',
        verb: 'Ride off on it',
        reach: 1.6,
        x: wx,
        z: wz,
        when: () => r.bike.visible && !ride.active && !held && outside() && !A.current() && !borrowed,
        fn: () => takeParked(r),
      });
      racks.push(r);
    }
    A.colliders.push({ x, z, r: 0.5, walkers: true });
  }
  function bicycleOf(n) {
    return n.p.root.children.find((o) => o.userData?.bicycle && o.visible) || null;
  }
  // your own bike is moved to the borrowed one's place, in its colour; it all goes back afterwards
  function borrowBike(x, z, heading, color, what) {
    borrowed = { ...what, own: { x: ride.pos.x, z: ride.pos.z, heading: ride.heading }, at: t(), label: ride.interact.label };
    A.paintBike(color);
    ride.placeAt(x, z, heading);
    ride.interact.label = 'A borrowed bicycle';
    ride.mount();
  }
  function takeParked(r) {
    r.bike.visible = false;
    r.takenAt = t();
    borrowBike(r.x, r.z, r.heading + Math.PI / 2, r.color, { type: 'rack', rack: r });
    A.stamp('parked');
    ui.toast('<b>🔓 Nobody was looking.</b> It’s yours till you leave it somewhere and walk off.', 3600, { quiet: true });
  }
  function borrowFrom(n) {
    const bike = bicycleOf(n);
    const w = Walker.all.find((x) => x.p === n.p);
    if (!bike || !w || ride.active || held) return;
    n.p.root.getWorldPosition(npcPos);
    const heading = n.p.root.rotation.y + (n.p.root.parent?.rotation.y || 0);
    const keep = { action: w.action, idle: w.idle, speed: w.speed, mount: n.p.mount };
    bike.visible = false;
    n.p.mount = null;
    w.action = 'walk';
    w.idle = 'talk';
    w.speed = 1.5;
    n.rider = false;
    n.borrowedFrom = true;
    // off the bike, onto their feet, beside it
    const side = 0.9;
    n.p.root.position.x += Math.cos(heading) * side;
    n.p.root.position.z -= Math.sin(heading) * side;
    face(n, npcPos.x, npcPos.z);
    npcPose(n, 'scold', 2.2);
    say(n, pick(SAY.bike));
    sfx('bell');
    borrowBike(npcPos.x, npcPos.z, heading, bike.userData.color || '#1f2937', { type: 'rider', n, w, bike, keep });
    A.stamp('borrow');
    ui.toast('<b>🚲 You borrowed a stranger’s bicycle.</b> They’re not thrilled. Leave it anywhere when you’re done: it finds its way back.', 4200, { quiet: true });
  }
  function giveBack() {
    const b = borrowed;
    borrowed = null;
    if (b.type === 'rack') {
      b.rack.bike.visible = true;
    } else {
      const { n, w, bike, keep } = b;
      bike.visible = true;
      n.p.mount = keep.mount;
      w.action = keep.action;
      w.idle = keep.idle;
      w.speed = keep.speed;
      n.rider = true;
      n.borrowedFrom = false;
    }
    ride.placeAt(b.own.x, b.own.z, b.own.heading);
    ride.interact.label = b.label;
    A.paintBike(null);
  }
  function bikeTick() {
    if (!borrowed || ride.active) return;
    // left it and walked off (or went inside): it goes back where it came from
    const far = Math.hypot(state.pos.x - ride.pos.x, state.pos.z - ride.pos.z) > 30 || state.indoor;
    if (far) giveBack();
  }

  // ---------- food carts ----------
  const carts = [];
  function makeCart(id, name, icon, color, x, z, heading, kinds, call) {
    const g = new THREE.Group();
    const y = A.walkY(x, z);
    g.position.set(x, y, z);
    g.rotation.y = heading;
    root.add(g);
    const wood = mat('#a0683a', { roughness: 0.9 });
    const dark = mat('#5a3b22', { roughness: 0.9 });
    g.add(part('box', wood, 1.6, 0.12, 0.8, 0, 0.85, 0));
    g.add(part('box', dark, 1.6, 0.3, 0.04, 0, 0.7, 0.39));
    g.add(part('box', dark, 1.6, 0.3, 0.04, 0, 0.7, -0.39));
    for (const sx of [-1, 1]) {
      const wh = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 18), dark);
      wh.position.set(sx * 0.5, 0.32, 0.44);
      wh.castShadow = true;
      g.add(wh);
      const wh2 = wh.clone();
      wh2.position.z = -0.44;
      g.add(wh2);
      for (const sz of [-1, 1]) g.add(part('cyl', dark, 0.025, 1.2, 0.025, sx * 0.75, 1.5, sz * 0.35));
    }
    g.add(part('cyl', dark, 0.03, 0.9, 0.03, 1.05, 0.75, 0).rotateZ(1.1));
    // a striped canopy
    for (let k = 0; k < 5; k++) g.add(part('box', mat(k % 2 ? '#fbfaf6' : color), 0.34, 0.05, 1.0, -0.68 + k * 0.34, 2.12, 0));
    // the sign
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const x2 = c.getContext('2d');
    x2.fillStyle = color;
    x2.fillRect(0, 0, 256, 64);
    x2.fillStyle = '#fff';
    x2.font = '800 30px "Bricolage Grotesque", Inter, sans-serif';
    x2.textAlign = 'center';
    x2.textBaseline = 'middle';
    x2.fillText(`${icon} ${name}`, 128, 34, 240);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    for (const sz of [-1, 1]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.37), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      sign.position.set(0, 1.9, sz * 0.52);
      if (sz < 0) sign.rotation.y = Math.PI;
      g.add(sign);
    }
    g.updateMatrixWorld(true);
    // the vendor, behind the cart
    const vendor = makePerson({ seed: Math.random(), accent: color, top: color });
    const home = g.localToWorld(new THREE.Vector3(0, 0, -0.95));
    vendor.root.position.set(home.x, A.walkY(home.x, home.z), home.z);
    vendor.root.rotation.y = heading;
    root.add(vendor.root);
    const cart = { id, name, icon, color, x, z, heading, g, vendor, home, owed: 0, chase: null, grudge: 0, callT: t() + Math.random() * 8, items: [] };
    // the goods on top
    kinds.forEach((k, i) => {
      for (let j = 0; j < 2; j++) {
        const p = g.localToWorld(new THREE.Vector3(-0.55 + i * (1.1 / Math.max(1, kinds.length - 1)) + (j - 0.5) * 0.18, 0.92, 0.15 - j * 0.25));
        cart.items.push(add(k, p.x, p.z, { cart, y: p.y + KINDS[k].r }));
      }
    });
    A.colliders.push({ x, z, r: 0.95 });
    const front = g.localToWorld(new THREE.Vector3(0, 0, 1.1));
    cart.front = front;
    // pay, or sell what you grew
    cart.it = A.reg({
      label: `${icon} ${name}`,
      verb: 'Pay',
      reach: 2.3,
      x: front.x,
      z: front.z,
      when: () => outside() && !cart.chase && (owing(cart) > 0 || (held && held.K.sell && !held.unpaid)),
      fn: () => deal(cart),
    });
    cart.call = call;
    carts.push(cart);
    return cart;
  }
  const owing = (cart) => cart.owed + (held && held.unpaid === cart ? held.K.price : 0);
  function deal(cart) {
    const due = owing(cart);
    if (due > 0) {
      if (A.S.coins < due) {
        vendorSay(cart, 'No money? Tch.');
        ui.toast(`<b>Not enough money.</b> You have ${money()}, it’s ₹${due}. Deliver parcels (+₹40) or sell what you grow to earn some. Or… run.`, 4200, { quiet: true });
        return;
      }
      A.S.coins -= due;
      cart.owed = 0;
      if (held && held.unpaid === cart) held.unpaid = null;
      A.save();
      sfx('collect');
      A.pose('handover', 0.6);
      cart.vendor.join = { pose: 'wave', from: t(), until: t() + 1.4 };
      vendorSay(cart, pick(['Shukriya! 🙏', 'Thank you, come again!', 'Enjoy!']));
      A.stamp('honest');
      ui.toast(`<b>🪙 Paid ₹${due}.</b> ${money()} left.`, 2200, { quiet: true });
      hint(true);
      return;
    }
    if (held && held.K.sell) {
      const th = held;
      const k = th.K;
      A.S.coins += k.sell;
      A.save();
      A.pose('handover', 0.6);
      release(th);
      gone(th, 0);
      sfx('collect');
      vendorSay(cart, pick(['Fresh! I’ll take it.', 'Very nice. ₹' + k.sell + '.', 'Home-grown? Wah!']));
      ui.toast(`<b>🪙 Sold your ${k.name} for ₹${k.sell}.</b> ${money()} now.`, 2400, { quiet: true });
      A.stamp('market');
      hint(true);
    }
  }
  function vendorSay(cart, text) {
    cart.vendor.parts.head.getWorldPosition(v1);
    v1.y += 0.55;
    fx.pop(v1, text, { t: 1.8, rise: 0.6 });
  }
  function startChase(cart) {
    cart.chase = { t0: t() };
    vendorSay(cart, 'Chor! Chor! 🗣️');
    sfx('toot');
    ui.toast(`<b>🏃 The ${cart.name.toLowerCase()} vendor is after you!</b> Run (<kbd>Shift</kbd>), or go back and pay.`, 3200, { priority: 2 });
    // people round about point
    for (const n of village.npcs) {
      if (n.rider || !n.p.root.visible) continue;
      n.p.root.getWorldPosition(npcPos);
      if (Math.hypot(npcPos.x - state.pos.x, npcPos.z - state.pos.z) < 14) {
        face(n, state.pos.x, state.pos.z);
        npcPose(n, 'point', 1.6, Math.random() * 0.4);
        if (Math.random() < 0.4) after(0.3, () => say(n, pick(['Thief!', 'Stop!', 'Hey!'])));
      }
    }
  }
  function cartTick(dt) {
    const now = t();
    for (const cart of carts) {
      const V = cart.vendor;
      const vp = V.root.position;
      const pd = Math.hypot(state.pos.x - cart.x, state.pos.z - cart.z);
      // walking off with something you haven't paid for
      if (!cart.chase && owing(cart) > 0 && pd > 6 && outside()) startChase(cart);
      if (cart.chase) {
        const c = cart.chase;
        const dx = state.pos.x - vp.x;
        const dz = state.pos.z - vp.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.0 && !state.indoor) {
          // caught
          cart.chase = null;
          cart.returning = true;
          V.join = { pose: 'scold', from: now, until: now + 2 };
          V.halt = now + 2;
          const due = owing(cart);
          let msg;
          if (held && held.unpaid === cart) {
            const th = held;
            release(th);
            respawn(th);
            msg = `The ${th.K.name} goes back on the cart.`;
          } else {
            const fine = Math.min(A.S.coins, cart.owed);
            A.S.coins -= fine;
            msg = fine ? `₹${fine} out of your pocket.` : 'You’ve no money, so you get a lecture instead.';
          }
          cart.owed = 0;
          A.save();
          vendorSay(cart, 'Pay up! 😤');
          v2.set(-dx, 0, -dz).normalize();
          hit(player, 'stumble', v2.set(0, 0, 1), now);
          ui.toast(`<b>🫣 Caught!</b> ${msg}`, 3000, { priority: 2 });
          void due;
          hint(true);
        } else if (d > 28 || now - c.t0 > 12 || state.indoor) {
          // got away
          cart.chase = null;
          cart.returning = true;
          cart.grudge = cart.owed + (held && held.unpaid === cart ? held.K.price : 0);
          cart.owed = 0;
          for (const th of things) if (th.unpaid === cart) th.unpaid = null;
          vendorSay(cart, 'Next time! 😠');
          A.stamp('thief');
          ui.toast(`<b>🏃 You got away with it.</b> The vendor will remember your face.`, 3000, { quiet: true });
          hint(true);
        } else {
          const sp = 5.4;
          vp.x += (dx / d) * sp * dt;
          vp.z += (dz / d) * sp * dt;
          keepOut(vp);
          vp.y = A.walkY(vp.x, vp.z);
          V.root.rotation.y = Math.atan2(dx, dz);
          animate(V, 'walk', now, sp);
          continue;
        }
      }
      if (cart.returning) {
        const dx = cart.home.x - vp.x;
        const dz = cart.home.z - vp.z;
        const d = Math.hypot(dx, dz);
        if (V.halt && now < V.halt) animate(V, 'idle', now, 0);
        else if (d > 0.15) {
          const sp = Math.min(2.4, d / dt);
          vp.x += (dx / d) * sp * dt;
          vp.z += (dz / d) * sp * dt;
          keepOut(vp);
          vp.y = A.walkY(vp.x, vp.z);
          V.root.rotation.y = Math.atan2(dx, dz);
          animate(V, 'walk', now, 2.4);
          continue;
        } else {
          cart.returning = false;
          V.root.rotation.y = cart.heading;
        }
      }
      // at the cart: calling out to passers-by, and remembering faces
      if (pd < 9 && !state.indoor) {
        V.lookW = Math.min(1, (V.lookW || 0) + 0.05);
        V.look = THREE.MathUtils.clamp(Math.atan2(state.pos.x - vp.x, state.pos.z - vp.z) - cart.heading, -1.1, 1.1);
        if (cart.grudge && pd < 4) {
          cart.owed += cart.grudge;
          cart.grudge = 0;
          vendorSay(cart, 'You again! Pay for last time!');
        } else if (now > cart.callT && pd > 2.5) {
          cart.callT = now + 10 + Math.random() * 8;
          vendorSay(cart, cart.call);
        }
      } else V.lookW = Math.max(0, (V.lookW || 0) - 0.05);
      animate(V, 'talk', now, 0);
    }
  }
  function keepOut(p) {
    for (const c of A.colliders) {
      if (c.box || c.walkers) continue;
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      if (Math.abs(dx) > c.r + 0.4 || Math.abs(dz) > c.r + 0.4) continue;
      const d = Math.hypot(dx, dz);
      if (d < c.r + 0.35 && d > 1e-4) {
        p.x = c.x + (dx / d) * (c.r + 0.35);
        p.z = c.z + (dz / d) * (c.r + 0.35);
      }
    }
  }

  // ---------- community gardens ----------
  const CROPS = ['tomato', 'marigold', 'carrot', 'sunflower', 'chilli', 'marigold'];
  const GROW_MS = 40000;
  const plots = [];
  const soilDry = mat('#9a7650', { roughness: 1 });
  const soilWet = mat('#4e3726', { roughness: 0.85 });
  const leaf = mat('#4caf50', { roughness: 0.8 });
  const leafDark = mat('#2f7d32', { roughness: 0.8 });
  const dropTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x2 = c.getContext('2d');
    x2.fillStyle = 'rgba(255,255,255,0.92)';
    x2.beginPath();
    x2.arc(32, 32, 28, 0, Math.PI * 2);
    x2.fill();
    x2.fillStyle = '#2f8fff';
    x2.beginPath();
    x2.moveTo(32, 12);
    x2.bezierCurveTo(48, 32, 46, 50, 32, 50);
    x2.bezierCurveTo(18, 50, 16, 32, 32, 12);
    x2.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  function plant(crop, stage) {
    const g = new THREE.Group();
    if (stage === 1) {
      for (let k = 0; k < 4; k++) g.add(part('sphere', soilWet, 0.12, 0.05, 0.12, (k % 2 - 0.5) * 0.5, 0.02, (Math.floor(k / 2) - 0.5) * 0.5));
      return g;
    }
    for (let k = 0; k < 4; k++) {
      const s = new THREE.Group();
      s.position.set((k % 2 - 0.5) * 0.5, 0, (Math.floor(k / 2) - 0.5) * 0.5);
      s.rotation.y = k * 1.3;
      g.add(s);
      if (stage === 2) {
        s.add(part('cyl', leaf, 0.01, 0.1, 0.01, 0, 0.05, 0));
        s.add(part('sphere', leaf, 0.05, 0.012, 0.025, 0.04, 0.1, 0).rotateZ(0.4));
        s.add(part('sphere', leaf, 0.05, 0.012, 0.025, -0.04, 0.1, 0).rotateZ(-0.4));
        continue;
      }
      const tall = crop === 'sunflower' ? (stage === 3 ? 0.55 : 1.3) : crop === 'carrot' ? 0.18 : stage === 3 ? 0.25 : 0.42;
      s.add(part('cyl', leafDark, 0.015, tall, 0.015, 0, tall / 2, 0));
      for (let j = 0; j < 4; j++) {
        const lf = part('sphere', j % 2 ? leaf : leafDark, 0.09, 0.015, 0.04, Math.cos(j * 1.6) * 0.07, tall * (0.35 + j * 0.15), Math.sin(j * 1.6) * 0.07);
        lf.rotation.y = j * 1.6;
        lf.rotation.z = 0.4;
        s.add(lf);
      }
      if (stage < 4) continue;
      if (crop === 'tomato') {
        s.add(part('sphere', leafDark, 0.16, 0.14, 0.16, 0, tall * 0.8, 0));
        for (let j = 0; j < 4; j++) s.add(part('sphere', mat('#e5383b', { roughness: 0.35 }), 0.045, 0.04, 0.045, Math.cos(j * 1.7) * 0.13, tall * 0.7 + (j % 2) * 0.08, Math.sin(j * 1.7) * 0.13));
      } else if (crop === 'chilli') {
        s.add(part('sphere', leaf, 0.14, 0.12, 0.14, 0, tall * 0.8, 0));
        for (let j = 0; j < 5; j++) s.add(part('cone', mat(j % 2 ? '#e5383b' : '#3a9d3a'), 0.012, 0.08, 0.012, Math.cos(j * 1.3) * 0.11, tall * 0.6, Math.sin(j * 1.3) * 0.11).rotateX(Math.PI));
      } else if (crop === 'carrot') {
        s.add(part('cone', mat('#f28c28'), 0.035, 0.05, 0.035, 0, 0.02, 0));
        for (let j = 0; j < 3; j++) s.add(part('cone', leaf, 0.025, 0.22, 0.025, Math.cos(j * 2) * 0.03, 0.14, Math.sin(j * 2) * 0.03).rotateZ((j - 1) * 0.3));
      } else if (crop === 'marigold') {
        for (let j = 0; j < 3; j++) {
          const x = Math.cos(j * 2.1) * 0.08;
          const z = Math.sin(j * 2.1) * 0.08;
          s.add(part('cyl', leafDark, 0.008, 0.12, 0.008, x, tall + 0.04, z));
          s.add(part('sphere', mat('#ff9a1f'), 0.06, 0.04, 0.06, x, tall + 0.11, z));
        }
      } else if (crop === 'sunflower') {
        const head = new THREE.Group();
        head.position.set(0, tall, 0.04);
        head.rotation.x = -0.4;
        for (let j = 0; j < 12; j++) {
          const pt = part('sphere', mat('#f5c518'), 0.05, 0.012, 0.11, Math.sin((j / 12) * Math.PI * 2) * 0.13, 0, Math.cos((j / 12) * Math.PI * 2) * 0.13);
          pt.rotation.y = (j / 12) * Math.PI * 2;
          head.add(pt);
        }
        head.add(part('cyl', mat('#5a3b1c'), 0.1, 0.03, 0.1));
        head.rotation.order = 'YXZ';
        s.add(head);
      }
    }
    if (stage === -1) g.clear();
    return g;
  }
  function weeds() {
    const g = new THREE.Group();
    for (let k = 0; k < 9; k++) {
      const w = part('cone', k % 2 ? leaf : mat('#7a9a3a'), 0.04, 0.16 + Math.random() * 0.12, 0.04, (Math.random() - 0.5) * 0.9, 0.08, (Math.random() - 0.5) * 0.9);
      w.rotation.z = (Math.random() - 0.5) * 0.6;
      g.add(w);
    }
    return g;
  }
  function makeGarden(gid, x, z, heading) {
    const g = new THREE.Group();
    g.position.set(x, A.walkY(x, z), z);
    g.rotation.y = heading;
    root.add(g);
    // a low bamboo fence with a gap at the front
    const bamboo = mat('#c8a55a', { roughness: 0.8 });
    const W = 5.6;
    const D = 4.0;
    const rail = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az);
      for (const y of [0.25, 0.5]) {
        const r = part('cyl', bamboo, 0.025, L, 0.025, (ax + bx) / 2, y, (az + bz) / 2);
        r.rotation.z = Math.PI / 2;
        r.rotation.y = -Math.atan2(bz - az, bx - ax);
        r.rotation.order = 'YZX';
        g.add(r);
      }
      for (let k = 0; k <= Math.round(L / 0.9); k++) {
        const u = k / Math.round(L / 0.9);
        g.add(part('cyl', bamboo, 0.035, 0.65, 0.035, ax + (bx - ax) * u, 0.32, az + (bz - az) * u));
      }
    };
    rail(-W / 2, -D / 2, W / 2, -D / 2);
    rail(-W / 2, -D / 2, -W / 2, D / 2);
    rail(W / 2, -D / 2, W / 2, D / 2);
    rail(-W / 2, D / 2, -0.9, D / 2);
    rail(0.9, D / 2, W / 2, D / 2);
    // a tap on a post, by the gap, with the watering can at its foot
    const tapL = new THREE.Vector3(W / 2 + 0.5, 0, D / 2 - 0.2);
    g.add(part('box', mat('#8a8f98'), 0.1, 0.9, 0.1, tapL.x, 0.45, tapL.z));
    g.add(part('cyl', mat('#c9ced6', { metalness: 0.8, roughness: 0.3 }), 0.025, 0.16, 0.025, tapL.x, 0.82, tapL.z + 0.08).rotateX(Math.PI / 2));
    g.updateMatrixWorld(true);
    const tapW = g.localToWorld(tapL.clone().add(new THREE.Vector3(0, 0, 0.45)));
    add('can', tapW.x, tapW.z);
    // the plots: three across, two deep
    for (let k = 0; k < 6; k++) {
      const lx = (k % 3 - 1) * 1.65;
      const lz = (Math.floor(k / 3) - 0.5) * 1.6 - 0.15;
      const soil = part('box', soilDry, 1.25, 0.16, 1.25, lx, 0.06, lz);
      soil.receiveShadow = true;
      g.add(soil);
      for (const fz of [-0.35, 0, 0.35]) g.add(part('box', mat('#6e5038', { roughness: 1 }), 1.15, 0.03, 0.08, lx, 0.15, lz + fz));
      const crops = new THREE.Group();
      crops.position.set(lx, 0.14, lz);
      g.add(crops);
      const drop = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropTex, depthWrite: false, transparent: true }));
      drop.scale.setScalar(0.42);
      drop.position.set(lx, 1.0, lz);
      drop.visible = false;
      g.add(drop);
      const w = g.localToWorld(new THREE.Vector3(lx, 0, lz));
      const id = `${gid}:${k}`;
      const crop = CROPS[(k + gid.length) % CROPS.length];
      const P = { id, crop, soil, crops, drop, x: w.x, z: w.z, shown: null, g };
      A.S.garden[id] ||= { stage: Math.random() < 0.4 ? -1 : 0, wet: false, since: Date.now() };
      P.it = A.reg({
        label: `🌱 ${cap(KINDS[crop].name)} plot`,
        verb: 'Look',
        reach: 1.25,
        x: w.x,
        z: w.z,
        when: () => outside() && !A.current() && !!verbFor(P),
        fn: () => tend(P),
      });
      plots.push(P);
      A.colliders.push({ x: w.x, z: w.z, r: 0.2, walkers: true });
    }
    // on a gentle slope, everything sits on its own bit of ground
    const base = g.position.y;
    for (const o of [...g.children]) {
      o.getWorldPosition(v1);
      o.position.y += A.walkY(v1.x, v1.z) - base;
    }
    for (const P of plots.slice(-6)) P.drop.position.y = P.soil.position.y + 0.95;
    A.signpost(...(() => {
      const s = g.localToWorld(new THREE.Vector3(-1.4, 0, D / 2 + 0.6));
      return [s.x, s.z];
    })(), '🌱', 'Community garden', '#2f9e6e', 1.2);
    A.colliders.push({ x, z, r: 3.2, walkers: true });
  }
  const st = (P) => A.S.garden[P.id];
  function verbFor(P) {
    const s = st(P);
    const name = KINDS[P.crop].name;
    if (s.stage === -1) return held ? null : 'Pull the weeds';
    if (s.stage === 0) return held ? null : `Plant ${name} seeds`;
    if (s.stage >= 1 && s.stage <= 3) {
      if (s.wet) return held ? null : 'Growing…';
      return held?.kind === 'can' ? `Water the ${s.stage === 1 ? 'seeds' : name}` : held ? null : 'Thirsty: fetch the watering can';
    }
    if (s.stage === 4) return held ? null : `Harvest the ${name}`;
    return null;
  }
  let tending = null;
  function tend(P) {
    const s = st(P);
    const now = t();
    state.heading = Math.atan2(P.x - state.pos.x, P.z - state.pos.z);
    if (s.stage === -1) {
      A.pose('pull', 1.4);
      tending = { P, until: now + 1.3, kind: 'weed' };
      sfx('rustle');
    } else if (s.stage === 0) {
      A.pose('dig', 1.6);
      tending = { P, until: now + 1.5, kind: 'plant' };
      sfx('rustle');
    } else if (s.stage >= 1 && s.stage <= 3 && !s.wet && held?.kind === 'can') {
      A.pose('water', 1.9);
      tending = { P, until: now + 1.8, kind: 'water' };
      sfx('splash', { gap: 0.3 });
    } else if (s.stage >= 1 && s.stage <= 3 && !s.wet) {
      ui.toast('<b>💧 It needs water.</b> The watering can is by the tap at the garden gate.', 2600, { quiet: true });
    } else if (s.stage >= 1 && s.stage <= 3) {
      const left = Math.max(0, Math.ceil((GROW_MS - (Date.now() - s.since)) / 1000));
      ui.toast(`<b>🌱 Growing.</b> Come back in about ${left} s, then give it some more water.`, 2400, { quiet: true });
    } else if (s.stage === 4) {
      A.pose('pull', 1.1);
      tending = { P, until: now + 1.0, kind: 'harvest' };
      sfx('rustle');
    }
  }
  function tendTick() {
    const k = tending;
    if (!k) return;
    const P = k.P;
    const s = st(P);
    if (state.speed > 1.5) {
      tending = null;
      return;
    }
    // the water pours while you hold the can over the plot
    if (k.kind === 'water' && held?.kind === 'can') {
      held.mesh.rotation.x = -0.7;
      held.mesh.localToWorld(v1.copy(held.mesh.userData.spout || v2.set(0, 0.13, 0.26)));
      for (let j = 0; j < 2; j++) fx.spark(v1.x, v1.y, v1.z, (Math.random() - 0.5) * 0.4, -0.5, (Math.random() - 0.5) * 0.4, { color: '#7cc4ff', s: 0.07, t: 0.6, g: 9.8, d: 0.1 });
    }
    if (k.kind === 'weed' || k.kind === 'plant') {
      if (Math.random() < 0.3) fx.spark(P.x + (Math.random() - 0.5) * 0.8, P.soil.getWorldPosition(v1).y + 0.15, P.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.5, 1.5, (Math.random() - 0.5) * 1.5, { color: k.kind === 'weed' ? '#5a8a2a' : '#6e5038', s: 0.1, t: 0.6, g: 9, d: 0.5 });
    }
    if (t() < k.until) return;
    tending = null;
    if (k.kind === 'weed') {
      s.stage = 0;
      s.since = Date.now();
      A.stamp('weeds');
      fx.pop(v1.set(P.x, state.pos.y + 1.5, P.z), '🌿 Weeded!', { t: 1 });
    } else if (k.kind === 'plant') {
      s.stage = 1;
      s.wet = false;
      s.since = Date.now();
      fx.pop(v1.set(P.x, state.pos.y + 1.5, P.z), '🌱 Planted', { t: 1 });
      if (!A.has('gardener')) ui.toast('<b>🌱 Planted.</b> Water it with the can by the tap. It grows a stage every 40 s or so, if it’s watered.', 4200, { quiet: true });
    } else if (k.kind === 'water') {
      s.wet = true;
      s.since = Date.now();
      if (held?.kind === 'can') held.mesh.rotation.x = 0;
      fx.pop(v1.set(P.x, state.pos.y + 1.5, P.z), '💧', { t: 1 });
      A.stamp('water');
    } else if (k.kind === 'harvest') {
      s.stage = 0;
      s.wet = false;
      s.since = Date.now();
      const th = add(P.crop, P.x, P.z, { home: false });
      take(th, { quiet: true });
      A.pose('cheer', 0.9);
      sfx('collect');
      A.stamp('gardener');
      fx.burst(v1.set(P.x, state.pos.y + 0.5, P.z), { n: 12, speed: 2, colors: ['#4caf50', '#ffd84a'], s: 0.14, t: 0.7, g: 4 });
      ui.toast(`<b>${KINDS[P.crop].icon} You grew a ${KINDS[P.crop].name}!</b> ${KINDS[P.crop].food ? 'Eat it (<kbd>E</kbd>), give' : 'Give'} it to someone, or sell it at a food cart.`, 3600, { quiet: true });
    }
    A.save();
    draw(P);
  }
  function draw(P) {
    const s = st(P);
    const key = `${s.stage}:${s.wet}`;
    if (P.shown === key) return;
    P.shown = key;
    P.crops.clear();
    if (s.stage === -1) P.crops.add(weeds());
    else if (s.stage >= 1) P.crops.add(plant(P.crop, s.stage));
    P.soil.material = s.wet ? soilWet : soilDry;
    P.drop.visible = s.stage >= 1 && s.stage <= 3 && !s.wet;
  }
  let gardenT = 0;
  function gardenTick(dt) {
    for (const P of plots) if (P.drop.visible) P.drop.position.y = P.soil.position.y + 0.95 + Math.sin(t() * 3 + P.x) * 0.06;
    if ((gardenT -= dt) > 0) return;
    gardenT = 1;
    const now = Date.now();
    for (const P of plots) {
      const s = st(P);
      // it grows while it's wet, then dries out and wants water again
      if (s.stage >= 1 && s.stage <= 3 && s.wet && now - s.since > GROW_MS) {
        s.stage++;
        s.wet = false;
        s.since = now;
        A.save();
        if (A.near(P.x, P.z, 14) && s.stage === 4) fx.pop(v1.set(P.x, A.walkY(P.x, P.z) + 1.3, P.z), `${KINDS[P.crop].icon} Ready!`, { t: 1.4 });
      }
      // a plot left bare for a few minutes grows weeds
      if (s.stage === 0 && now - s.since > 240000) {
        s.stage = -1;
        s.since = now;
        A.save();
      }
      draw(P);
      P.it.verb = verbFor(P) || 'Look';
    }
  }

  // ---------- placing it all ----------
  const bmx = (A.BAZAAR.ax + A.BAZAAR.bx) / 2;
  const bmz = (A.BAZAAR.az + A.BAZAAR.bz) / 2;
  const inward = Math.hypot(bmx, bmz) || 1;
  // carts: the bazaar, the jamun tree, the pond
  const cartSpots = [
    ['samosa', 'Samosa cart', '🥟', '#e5484d', spot(bmx - (bmx / inward) * 4 + 6, bmz - (bmz / inward) * 4, 2.2, 2.2), ['samosa', 'samosa'], 'Garam samosa! ₹20!'],
    ['fruit', 'Fruit cart', '🥭', '#2f9e6e', spot(9, 14, 2.2, 2.4), ['mango', 'banana'], 'Mango! Banana! Fresh fruit!'],
    ['bhutta', 'Bhutta & jalebi', '🌽', '#f2a516', spot(A.POND.x + A.POND.r + 5, A.POND.z + 6, 2.2, 2.4), ['bhutta', 'jalebi'], 'Bhutta! Hot jalebi!'],
  ];
  for (const [id, name, icon, color, p, kinds, call] of cartSpots) {
    const h = Math.atan2(-p.x, -p.z); // the front faces the middle of the island
    makeCart(id, name, icon, color, p.x, p.z, h, kinds, call);
    const bp = spot(p.x + Math.cos(h) * 2.6, p.z - Math.sin(h) * 2.6, 1.1, 1.5);
    makeBin(bp.x, bp.z);
  }
  {
    const b = spot(-4, 13, 0.9, 1.6);
    makeBin(b.x, b.z);
  }
  // gardens: by the jamun tree, and out by the pond
  {
    const g1 = spot(-47, -17.1, 3.6, 2.5);
    makeGarden('bazaar', g1.x, g1.z, Math.atan2(-g1.x, -g1.z));
    // the whole bed (3.2 m round) clear of the road's edge, avenues included
    const g2 = spot(A.POND.x - A.POND.r - 9, A.POND.z - 6, 3.6, PINK ? 6.4 : 3.5);
    makeGarden('pond', g2.x, g2.z, Math.atan2(A.POND.x - g2.x, A.POND.z - g2.z));
  }
  // bike racks: the tree, the bazaar, the pond, Beacon Hill and the Launch Field
  for (const [x, z] of [[6, 19], [bmx - (bmx / inward) * 4 - 6, bmz - (bmz / inward) * 4], [A.POND.x + 4, A.POND.z - A.POND.r - 4], [4, 62], [58, -24]]) {
    // (on the Pink City island, clear of the avenues' footpaths too)
    const p = spot(x, z, 1.6, PINK ? 3.4 : 1.6);
    makeRack(p.x, p.z, Math.atan2(-p.x, -p.z));
  }
  // things lying about
  const scatter = [
    ['ball', 4, 9], ['ball', -6, -6], ['ball', -22, -92], ['ball', -2, 68], ['ball', 14, -26],
    ['coconut', A.POND.x - 3, A.POND.z + A.POND.r + 2], ['coconut', -84, -116], ['coconut', 78, 136],
    ['plane', -5, 8], ['plane', -8, 70],
    ['pot', 8, -5], ['pot', -9, 3], ['pot', bmx - (bmx / inward) * 3 + 2, bmz - (bmz / inward) * 3 + 2],
    ['crate', bmx - (bmx / inward) * 4.5 + 3, bmz - (bmz / inward) * 4.5 - 2], ['crate', bmx - (bmx / inward) * 4.5 + 3.6, bmz - (bmz / inward) * 4.5 - 1.2], ['crate', 60, -28],
  ];
  for (const [k, x, z] of scatter) {
    const p = spot(x, z, 0.7, 0.8);
    add(k, p.x, p.z);
  }

  // ---------- the HUD line while you hold something ----------
  let hintKey = '';
  function hint(force = false) {
    if (A.current() || !held || ride.active) {
      if (hintKey) A.hud.hide('hands');
      hintKey = '';
      return;
    }
    const K = held.K;
    const unpaid = held.unpaid ? ` · <b class="hot">unpaid ₹${K.price}</b>` : '';
    const html = `${K.icon} <b>${cap(K.name)}</b>${unpaid} · <kbd>R</kbd> throw${K.food ? ' · <kbd>E</kbd> eat' : ''} · <kbd>X</kbd> put down${K.litter ? ' · 🗑️ bin it!' : ''}`;
    if (html !== hintKey || force) {
      hintKey = html;
      A.hud.show(html, 'hands');
    }
  }

  // ---------- touch: throw and put-down buttons while you're holding something ----------
  if (A.isTouch) {
    const tb = document.getElementById('touchbar');
    const mk = (id, label, down, up) => {
      const b = document.createElement('button');
      b.id = id;
      b.className = 'tb tb--act';
      b.textContent = label;
      b.style.display = 'none';
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        down();
      });
      if (up) b.addEventListener('pointerup', (e) => {
        e.preventDefault();
        up();
      });
      tb.appendChild(b);
      return b;
    };
    const bThrow = mk('tb-throw', '🤾', windUp, letGo);
    const bDrop = mk('tb-drop', '⤵️', () => putDown());
    out.push(() => {
      const on = !!held && !ride.active && !A.current();
      const d = on ? '' : 'none';
      if (bThrow.style.display !== d) {
        bThrow.style.display = d;
        bDrop.style.display = d;
        A.placeTouch?.();
      }
    });
  }

  // other activities take your hands: put down whatever you're holding first
  const run0 = A.run;
  A.run = (g) => {
    if (held) putDown();
    return run0(g);
  };
  const hold0 = A.hold;
  A.hold = (o) => {
    if (o && held) putDown();
    return hold0(o);
  };
  addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'r') letGo();
  });

  A.extras.push(() => `<p class="pp-line">🪙 Wallet: <b>${money()}</b> · 🌱 plots growing: <b>${plots.filter((P) => st(P).stage >= 1 && st(P).stage <= 3).length}</b></p>`);
  A.earn = (n) => {
    A.S.coins += n;
    A.save();
  };

  // for the test scripts (and curious people in the console)
  A.hands = { things, carts, plots, racks, bins, take, putDown, eat, deal, meet, tend, get held() { return held; }, get borrowed() { return borrowed; }, get mate() { return mate; } };
  let lastIndoor = false;
  return {
    onKey(k) {
      if (state.mode !== 'walk') return false;
      if (k === 'r' && held && !ride.active) {
        windUp();
        return true;
      }
      if (k === 'x' && held && !ride.active) {
        putDown();
        return true;
      }
      if ((k === 'e' || k === 'enter') && held && !A.nearThing?.()) {
        if (held.K.food) eat();
        else ui.toast(`<b>${held.K.icon}</b> <kbd>R</kbd> to throw it, <kbd>X</kbd> to put it down.`, 1600, { quiet: true });
        return true;
      }
      return false;
    },
    onUse() {
      if (held && !A.nearThing?.()) {
        if (held.K.food) eat();
        else putDown();
        return true;
      }
      return false;
    },
    update(tt, dt) {
      for (let i = later.length - 1; i >= 0; i--) {
        if (t() >= later[i].at) {
          const f = later[i].fn;
          later.splice(i, 1);
          f();
        }
      }
      // going inside, or onto a bike: you leave what you're holding at the door
      if (held && (state.indoor || ride.active) && !lastIndoor) {
        const th = held;
        release(th);
        if (th.unpaid) {
          th.unpaid.owed += th.K.price;
          th.unpaid = null;
        }
        th.state = 'rest';
        respawn(th);
      }
      lastIndoor = !!state.indoor;
      if (held && held.mesh.parent == null) held = null;
      if (held && !held.K.big && held.mesh.parent !== player.parts.armR.elbow) {
        // something else took your hand (a phone, a cup): it goes down at your feet
        const th = held;
        held = null;
        root.add(th.mesh);
        th.mesh.position.set(state.pos.x, state.pos.y + 0.3, state.pos.z);
        th.state = 'fly';
        th.flyT = 0;
      }
      if (boostUntil && t() > boostUntil) {
        boostUntil = 0;
        if (state.boost === myBoost) state.boost = 1;
        myBoost = 0;
      }
      if (steamUntil > t() && Math.random() < 0.5) {
        player.parts.head.getWorldPosition(v1);
        fx.spark(v1.x + (Math.random() - 0.5) * 0.2, v1.y + 0.2, v1.z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.3, 1.2, (Math.random() - 0.5) * 0.3, { color: '#ffffff', s: 0.18, t: 0.8, g: -0.5, d: 1.5 });
      }
      if (sugarUntil > t() && Math.random() < 0.4) {
        player.parts.head.getWorldPosition(v1);
        fx.spark(v1.x + (Math.random() - 0.5) * 0.5, v1.y + (Math.random() - 0.5) * 0.6, v1.z + (Math.random() - 0.5) * 0.5, 0, 0.5, 0, { color: '#ffb000', s: 0.12, t: 0.6, g: 0, d: 1 });
      }
      if (charge !== null) {
        const p = Math.min(1, (t() - charge) / 0.9);
        A.hud.show(`🤾 <span class="ah-label">Throw</span><span class="ah-meter"><i style="--p:${p.toFixed(3)}"></i></span>`, 'hands');
        hintKey = '';
        if (!held) charge = null;
      } else hint();
      // physics for everything in the air (or the water); a far, still thing drifts home
      const now = t();
      for (const th of things) {
        if (th.state === 'fly' || th.state === 'float') {
          physics(th, dt);
          if (th.state === 'fly' && th.vel.y < 0) binCheck(th);
        } else if (th.state === 'gone') {
          if (th.backAt && now > th.backAt && !A.near(th.home.x, th.home.z, 6)) respawn(th);
        } else if (th.state === 'rest' && th.home) {
          const away = Math.hypot(th.mesh.position.x - th.home.x, th.mesh.position.z - th.home.z) > 3;
          if (away && now - th.restT > 120 && !A.near(th.mesh.position.x, th.mesh.position.z, 25) && !A.near(th.home.x, th.home.z, 20)) respawn(th);
        } else if (th.state === 'rest' && th.K.litter && th.dropAt && now - th.dropAt > 300) gone(th, 0);
      }
      kickTick();
      peelTick();
      eatTick();
      tendTick();
      findMate();
      bikeTick();
      cartTick(dt);
      gardenTick(dt);
      for (const f of out) f(tt, dt);
    },
  };
}
