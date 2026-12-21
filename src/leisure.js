// Three more places on the open land of the Pink City island (?look=pink only), each with people
// in it and something for you to do:
//   - an open-air theatre whose screen shows the island live from a sky camera; take a seat
//   - a mango grove with Teej swings (jhulas) hung with marigolds; the free swing is yours
//   - a kite terrace for Makar Sankranti; stand on the mat and fly one
// Built by buildQuarters (quarters.js); positions and level ground come from QUARTERS in world.js.
import * as THREE from 'three';
import { groundAt, walkY, rng } from './world.js';
import { box } from './city.js';
import { makeChhatri } from './jaipur.js';
import { makePerson } from './charbody.js';
import { animate } from './characters.js';

const TAU = Math.PI * 2;
const keep = (m) => ((m.userData.looked = true), m);
const frameAt = (x, y, z, yaw) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
const toWorld = (frame, lx, lz, ly = 0) => new THREE.Vector3(lx, ly, lz).applyMatrix4(frame);
// the heading that faces from (x, z) towards (tx, tz): people face their local +z
const facing = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
// a person sat on a seat whose top is `top` above the ground: their root sits a bench-height lower
const SIT = 0.48;

function kiteTexture(a, b) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.translate(32, 32);
  g.rotate(Math.PI / 4);
  g.fillStyle = a;
  g.fillRect(-22, -22, 44, 44);
  g.fillStyle = b;
  g.fillRect(-22, -22, 22, 22);
  g.fillRect(0, 0, 22, 22);
  g.strokeStyle = '#3a2a1a';
  g.lineWidth = 2;
  g.strokeRect(-22, -22, 44, 44);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const LINE = keep(new THREE.LineBasicMaterial({ color: '#fbf3e4', transparent: true, opacity: 0.7 }));
function makeKite(scene, a, b) {
  const kite = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), keep(new THREE.MeshBasicMaterial({ map: kiteTexture(a, b), side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 })));
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1.4), keep(new THREE.MeshBasicMaterial({ color: b, side: THREE.DoubleSide })));
  tail.position.y = -1.45;
  kite.add(tail);
  kite.userData.decor = true;
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 10 }, () => new THREE.Vector3())), LINE);
  line.frustumCulled = false;
  scene.add(kite, line);
  return { kite, line };
}
// fly a kite from a hand, downwind
function flyKite(k, hand, wind, len, t, ph) {
  const a = wind + Math.sin(t * 0.7 + ph) * 0.3;
  const up = 0.8 + Math.sin(t * 0.5 + ph) * 0.12;
  const kx = hand.x + Math.sin(a) * Math.cos(up) * len;
  const ky = hand.y + Math.sin(up) * len;
  const kz = hand.z + Math.cos(a) * Math.cos(up) * len;
  k.kite.position.set(kx, ky, kz);
  k.kite.rotation.set(0, a, Math.PI / 4 + Math.sin(t * 2.3 + ph) * 0.3);
  const pos = k.line.geometry.attributes.position;
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    pos.setXYZ(i, hand.x + (kx - hand.x) * u, hand.y + (ky - hand.y) * u - Math.sin(u * Math.PI) * len * 0.07, hand.z + (kz - hand.z) * u);
  }
  pos.needsUpdate = true;
}

function signMat(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = fg;
  g.font = '900 120px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(text).width;
  if (w > 960) g.font = `900 ${Math.floor((120 * 960) / w)}px system-ui, sans-serif`;
  g.fillText(text, 512, 136);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return keep(new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
}

// ---------- the open-air theatre ----------
function theatre(scene, B, m, T, ctx) {
  const { colliders, info, people } = ctx;
  // the screen on the downhill side, towards the island's centre; the stand rises away from it
  const yaw = Math.atan2(-T.x, -T.z);
  const F = frameAt(T.x, T.y, T.z, yaw);
  const SC = { z: 7.2, w: 12, h: 6.75, y: 1.6 };
  const focus = new THREE.Vector3(0, 0, 4); // the middle of the stage, which the rows curve round
  // the stage: a low sandstone platform, and the screen in a gold frame on two pylons
  box(B, m.sandDark, 13, 0.35, 4.2, 0, 0, 5.4, F);
  box(B, m.sand, 13.4, 0.08, 4.6, 0, 0.35, 5.4, F);
  for (const sx of [-1, 1]) {
    box(B, m.pink, 1.1, SC.y + SC.h + 0.8, 1.1, sx * (SC.w / 2 + 0.7), 0, SC.z + 0.1, F);
    box(B, m.gold, 1.3, 0.25, 1.3, sx * (SC.w / 2 + 0.7), SC.y + SC.h + 0.8, SC.z + 0.1, F);
    const c = makeChhatri(0.7, '#f2c48e');
    c.position.set(sx * (SC.w / 2 + 0.7), SC.y + SC.h + 1.05, SC.z + 0.1);
    B.absorb(c, F);
    const p = toWorld(F, sx * (SC.w / 2 + 0.7), SC.z + 0.1);
    colliders.push({ x: p.x, z: p.z, r: 1.0 });
  }
  box(B, m.gold, SC.w + 0.5, SC.h + 0.5, 0.25, 0, SC.y - 0.25, SC.z + 0.25, F);
  box(B, m.dark, SC.w + 0.2, SC.h + 0.2, 0.2, 0, SC.y - 0.1, SC.z + 0.36, F);
  box(B, m.pink, SC.w + 0.5, SC.y, 0.5, 0, 0, SC.z + 0.25, F);
  // its back, which is what you see coming from the centre: pink stone and a painted sign
  box(B, m.pink, SC.w + 0.5, SC.h + 0.5, 0.12, 0, SC.y - 0.25, SC.z + 0.44, F);
  box(B, m.lime, SC.w + 0.7, 0.18, 0.3, 0, SC.y + SC.h + 0.25, SC.z + 0.3, F);
  {
    const g = new THREE.PlaneGeometry(9, 2.25);
    g.translate(0, SC.y + SC.h * 0.62, SC.z + 0.51);
    B.put(signMat('OPEN-AIR THEATRE', '#1d1b22', '#ffd34d'), g, F);
    const g2 = new THREE.PlaneGeometry(6.4, 1.1);
    g2.translate(0, SC.y + SC.h * 0.3, SC.z + 0.51);
    B.put(signMat('LIVE FROM THE SKY CAMERA', '#e8577a', '#fbf3e4'), g2, F);
  }
  for (let x = -SC.w / 2; x <= SC.w / 2; x += 2) {
    const p = toWorld(F, x, SC.z + 0.3);
    colliders.push({ x: p.x, z: p.z, r: 0.8 });
  }
  // the screen itself: its own mesh, so it can be hidden while the sky camera renders
  const rtW = 384;
  const rt = new THREE.WebGLRenderTarget(rtW, Math.round((rtW * 9) / 16), { type: THREE.HalfFloatType });
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SC.w, SC.h), keep(new THREE.MeshBasicMaterial({ map: rt.texture })));
  screen.position.copy(toWorld(F, 0, SC.z + 0.12, SC.y + SC.h / 2));
  screen.rotation.y = yaw + Math.PI;
  screen.userData.decor = true;
  scene.add(screen);

  // the rows: six tiers in an arc round the stage, each a step higher
  const rows = 6;
  const deep = 1.25;
  const rise = 0.42;
  const r0 = 5.2;
  const span = (68 * Math.PI) / 180;
  const seats = [];
  for (let k = 0; k < rows; k++) {
    const r = r0 + k * deep + deep / 2;
    const n = Math.ceil((2 * span * r) / 1.4);
    for (let i = 0; i < n; i++) {
      const th = -span + ((i + 0.5) / n) * 2 * span;
      const x = focus.x + Math.sin(th) * r;
      const z = focus.z - Math.cos(th) * r;
      const segW = ((2 * span * r) / n) * 1.04;
      box(B, k % 2 ? m.sand : m.sandDark, segW, (k + 1) * rise, deep + 0.02, x, 0, z, F, -th);
      box(B, m.lime, segW, 0.06, 0.3, x + Math.sin(th) * (-deep / 2 + 0.15), (k + 1) * rise, z - Math.cos(th) * (-deep / 2 + 0.15), F, -th);
      // a seat on the front edge of the step, facing the screen
      if (i % 2 === 0) {
        const fx = focus.x + Math.sin(th) * (r - deep / 2 + 0.35);
        const fz = focus.z - Math.cos(th) * (r - deep / 2 + 0.35);
        const w = toWorld(F, fx, fz);
        const s = toWorld(F, 0, SC.z);
        seats.push({ x: w.x, z: w.z, top: (k + 1) * rise, heading: facing(w.x, w.z, s.x, s.z), k, th });
      }
    }
  }
  // the stand is solid: keep walkers off it round its edge
  const ring = (r, step, rad) => {
    const n = Math.ceil((2 * span * r) / step);
    for (let i = 0; i <= n; i++) {
      const th = -span + (i / n) * 2 * span;
      const p = toWorld(F, focus.x + Math.sin(th) * r, focus.z - Math.cos(th) * r);
      colliders.push({ x: p.x, z: p.z, r: rad });
    }
  };
  ring(r0 + 0.7, 1.3, 0.75);
  ring(r0 + rows * deep - 1.1, 2.2, 1.3);
  for (const sgn of [-1, 1]) {
    for (let r = r0 + 1.6; r < r0 + rows * deep - 1; r += 1.5) {
      const p = toWorld(F, focus.x + Math.sin(sgn * span) * r, focus.z - Math.cos(sgn * span) * r);
      colliders.push({ x: p.x, z: p.z, r: 0.8 });
    }
  }
  // the audience, and three seats left free in the middle rows for you
  const rand = rng(306);
  const mine = [seats.find((s) => s.k === 1 && Math.abs(s.th) < 0.2), seats.find((s) => s.k === 2 && s.th > 0.3), seats.find((s) => s.k === 3 && s.th < -0.3)].filter(Boolean);
  for (const s of mine) {
    info.push({ kind: 'sit', label: 'Watch the screen', verb: 'Sit down', x: s.x, z: s.z, seat: { x: s.x, z: s.z, heading: s.heading, y: s.top - SIT + (groundAt(s.x, s.z) - walkY(s.x, s.z)), pose: 'sit', msg: '<b>🎬 Now showing: the island, live.</b> The sky camera cuts between the whole island, the neon towers, this audience and you. Move to get up.' } });
  }
  const free = seats.filter((s) => !mine.includes(s));
  const crowd = [];
  for (let i = 0; i < 11 && free.length; i++) {
    const s = free.splice(Math.floor(rand() * free.length), 1)[0];
    const p = makePerson({ seed: rand(), accent: ['#e8577a', '#f2c24e', '#2f6bff', '#16a37f', '#f49a2a'][i % 5], noBag: true });
    p.root.position.set(s.x, groundAt(s.x, s.z) + s.top - SIT, s.z);
    p.root.rotation.y = s.heading;
    scene.add(p.root);
    crowd.push({ p, ph: rand() * 10 });
  }
  people.push(...crowd.map((c) => c.p));
  const sign = toWorld(F, 7.8, 3.4);
  info.push({ kind: 'toast', label: 'The open-air theatre', verb: 'Read', x: sign.x, z: sign.z, text: '<b>🎬 The open-air theatre.</b> The screen shows the island live from a sky camera: the whole island, the neon towers, the audience, and whoever is walking about. Take one of the free seats.' });

  // the sky camera: a cut every seven seconds
  const cam = new THREE.PerspectiveCamera(52, 16 / 9, 0.5, 1400);
  const look = new THREE.Vector3();
  const audience = toWorld(F, 0, -2, 2);
  const fromStage = toWorld(F, 0, SC.z - 1, 4.2);
  let frame = 0;
  return {
    zone: { x: T.x, z: T.z, rad: 13.5 },
    update(t, o) {
      const near = o.pos && Math.hypot(o.pos.x - T.x, o.pos.z - T.z) < 90;
      for (const c of crowd) animate(c.p, Math.sin(t * 0.13 + c.ph) > 0.93 ? 'cheer' : 'sit', t + c.ph);
      if (!o.renderer || !o.live || !near || frame++ % 4) return;
      const shot = Math.floor(t / 7) % 4;
      const u = t * 0.05;
      if (shot === 0) {
        cam.position.set(Math.cos(u) * 240, 120, Math.sin(u) * 240);
        look.set(0, 4, 0);
      } else if (shot === 1) {
        // past the neon towers on the 0 degree avenue
        const a = Math.sin(t * 0.08) * 0.25;
        cam.position.set(Math.cos(a) * 196, 38, Math.sin(a) * 196);
        look.set(250, 60, Math.sin(a) * 60);
      } else if (shot === 2) {
        cam.position.copy(fromStage);
        look.copy(audience);
      } else {
        const p = o.pos;
        cam.position.set(p.x + Math.cos(u * 3) * 9, p.y + 9, p.z + Math.sin(u * 3) * 9);
        look.set(p.x, p.y + 1, p.z);
      }
      cam.lookAt(look);
      const r = o.renderer;
      const shadows = r.shadowMap.autoUpdate;
      r.shadowMap.autoUpdate = false;
      screen.visible = false;
      const prev = r.getRenderTarget();
      r.setRenderTarget(rt);
      r.render(o.scene, cam);
      r.setRenderTarget(prev);
      screen.visible = true;
      r.shadowMap.autoUpdate = shadows;
    },
  };
}

// ---------- the mango grove and its Teej swings ----------
function grove(scene, B, m, G, ctx) {
  const { colliders, info, people } = ctx;
  const rand = rng(288);
  const yaw = Math.atan2(-G.x, -G.z);
  const F = frameAt(G.x, G.y, G.z, yaw);
  // a grassy floor with a path through, and a ring of mango trees
  box(B, m.paving, 2.4, 0.06, 26, 0, 0, 0, F);
  const trunk = new THREE.CylinderGeometry(0.28, 0.42, 2.8, 7);
  const crown = new THREE.IcosahedronGeometry(1, 1);
  const fruit = new THREE.SphereGeometry(0.13, 6, 4);
  const trees = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + rand() * 0.2;
    const r = i % 2 ? 11 : 8.2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (Math.abs(x) < 2.6) continue; // the path
    trees.push([x, z]);
  }
  for (const [x, z] of trees) {
    const s = 0.9 + rand() * 0.3;
    const tg = trunk.clone();
    tg.scale(s, s, s);
    tg.translate(x, 1.4 * s, z);
    B.put(m.bark, tg, F);
    for (let j = 0; j < 4; j++) {
      const c = crown.clone();
      const sx = 2.0 + rand() * 0.6;
      c.scale(sx * s, 1.4 * s, sx * s);
      c.translate(x + (rand() - 0.5) * 1.6, (3.4 + rand() * 0.9) * s, z + (rand() - 0.5) * 1.6);
      B.put(j % 2 ? m.mango : m.mangoDark, c, F);
    }
    for (let j = 0; j < 7; j++) {
      const f = fruit.clone();
      const a = rand() * TAU;
      f.translate(x + Math.cos(a) * 2.1 * s, (2.6 + rand() * 0.8) * s, z + Math.sin(a) * 2.1 * s);
      B.put(m.marigold, f, F);
    }
    const p = toWorld(F, x, z);
    colliders.push({ x: p.x, z: p.z, r: 0.6 });
  }
  // three jhulas: a painted frame, a beam hung with marigolds, and a swing on two ropes
  const swings = [];
  const spots = [[-5.2, -1.5], [0, 4.6], [5.2, -1.5]];
  const plank = new THREE.BoxGeometry(1.5, 0.09, 0.55);
  const rope = new THREE.CylinderGeometry(0.025, 0.025, 1, 4);
  spots.forEach(([x, z], k) => {
    const ry = Math.atan2(-x, -z); // the swing faces the grove's middle
    const L = 3.2; // rope length
    const beamY = 4.3;
    for (const sx of [-1, 1]) {
      const off = new THREE.Vector3(sx * 1.25, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      box(B, m.pink, 0.24, beamY, 0.24, x + off.x, 0, z + off.z, F, ry);
      const p = toWorld(F, x + off.x, z + off.z);
      colliders.push({ x: p.x, z: p.z, r: 0.35 });
    }
    box(B, m.gold, 2.9, 0.22, 0.24, x, beamY, z, F, ry);
    for (let i = 0; i < 9; i++) {
      const off = new THREE.Vector3(-1.2 + i * 0.3, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      const f = fruit.clone();
      f.scale(1.2, 1.2, 1.2);
      f.translate(x + off.x, beamY - 0.12 - Math.sin((i / 8) * Math.PI) * 0.25, z + off.z);
      B.put(i % 2 ? m.marigold : m.rose, f, F);
    }
    // the swinging part: pivot at the beam
    const pivot = new THREE.Group();
    const w = toWorld(F, x, z, beamY);
    pivot.position.copy(w);
    pivot.rotation.y = yaw + ry;
    const seat = new THREE.Mesh(plank, m.bark);
    seat.position.y = -L;
    pivot.add(seat);
    for (const sx of [-0.68, 0.68]) {
      const rp = new THREE.Mesh(rope, m.rope);
      rp.scale.y = L;
      rp.position.set(sx, -L / 2, 0);
      pivot.add(rp);
    }
    pivot.traverse((o) => (o.castShadow = true));
    scene.add(pivot);
    const sw = { pivot, L, ph: k * 2.1, amp: 0.38, rider: null, seat: null, heading: yaw + ry };
    if (k !== 1) {
      const p = makePerson({ seed: rand(), style: k ? 'dress' : 'kurta', accent: k ? '#2fae6a' : '#e8577a', noBag: true });
      p.root.position.set(0, -L + 0.05 - SIT, -0.05);
      pivot.add(p.root);
      sw.rider = p;
      people.push(p);
    } else {
      // the free one is yours
      const ground = groundAt(w.x, w.z);
      sw.seat = { x: w.x, z: w.z, heading: sw.heading, y: 0, pose: 'sit', msg: '<b>🌿 On the jhula.</b> Swing high under the mangoes. Move to get off.' };
      sw.ground = ground;
      info.push({ kind: 'sit', label: 'The free swing', verb: 'Swing', x: w.x, z: w.z, seat: sw.seat });
    }
    swings.push(sw);
  });
  // friends under the trees, sat on a dhurrie with a picnic
  box(B, m.dhurrie, 3.2, 0.04, 2.2, -6.5, 0, 5.5, F, 0.4);
  const picnic = [];
  for (const [x, z, h] of [[-7.2, 5.2, 0.5], [-5.6, 6.1, 3.6], [-6.1, 4.4, 1.8]]) {
    const p = makePerson({ seed: rand(), accent: ['#f49a2a', '#2f6bff', '#e8577a'][picnic.length], noBag: true });
    const w = toWorld(F, x, z);
    p.root.position.set(w.x, groundAt(w.x, w.z) + 0.04 - SIT + 0.02, w.z);
    p.root.rotation.y = yaw + h;
    scene.add(p.root);
    picnic.push(p);
  }
  people.push(...picnic);
  const sign = toWorld(F, 1.8, -10.5);
  info.push({ kind: 'toast', label: 'The mango grove', verb: 'Read', x: sign.x, z: sign.z, text: '<b>🌿 Teej in the mango grove.</b> In the monsoon month of Sawan, Jaipur hangs swings from the trees, decks them in flowers and swings to songs for Teej. One of the jhulas is free.' });

  const tmp = new THREE.Vector3();
  return {
    zone: { x: G.x, z: G.z, rad: 14 },
    update(t, o) {
      for (const sw of swings) {
        const mineNow = sw.seat && o.state?.seat === sw.seat;
        const amp = sw.rider ? sw.amp : mineNow ? 0.55 : 0.04;
        sw.pivot.rotation.x = Math.sin(t * 1.75 + sw.ph) * amp;
        if (sw.rider) animate(sw.rider, 'sit', t + sw.ph);
        if (sw.seat) {
          // carry the swinger with the plank
          tmp.set(0, -sw.L + 0.05 - SIT, -0.05);
          sw.pivot.localToWorld(tmp);
          sw.seat.x = tmp.x;
          sw.seat.z = tmp.z;
          sw.seat.y = tmp.y - walkY(tmp.x, tmp.z);
        }
      }
      for (let i = 0; i < picnic.length; i++) animate(picnic[i], Math.sin(t * 0.2 + i * 2) > 0.85 ? 'talk' : 'sit', t + i);
    },
  };
}

// ---------- the kite terrace ----------
function kiteTerrace(scene, B, m, K, ctx) {
  const { colliders, info, people } = ctx;
  const rand = rng(54);
  const yaw = Math.atan2(-K.x, -K.z);
  const F = frameAt(K.x, K.y, K.z, yaw);
  const R = K.r - 1;
  // a round sandstone terrace with a niched parapet, open towards the centre and the sea
  const TOP = 0.12; // thin, so walking on it your feet stay on top
  const disc = new THREE.CylinderGeometry(R + 0.4, R + 0.6, TOP + 0.3, 40);
  disc.translate(0, (TOP - 0.3) / 2, 0);
  B.put(m.sand, disc, F);
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    if (Math.abs(Math.sin(a)) < 0.2) continue; // the two openings, along local z
    const x = Math.sin(a) * R;
    const z = Math.cos(a) * R;
    box(B, i % 2 ? m.pink : m.jaliPink, (TAU * R) / n + 0.05, 1.0, 0.35, x, TOP, z, F, a + Math.PI);
    box(B, m.lime, (TAU * R) / n + 0.08, 0.1, 0.5, x, TOP + 1.0, z, F, a + Math.PI);
    if (i % 2 === 0) {
      const p = toWorld(F, x, z);
      colliders.push({ x: p.x, z: p.z, r: 0.75 });
    }
  }
  for (const a of [0.9, 2.25, -0.9, -2.25]) {
    const x = Math.sin(a) * (R - 0.2);
    const z = Math.cos(a) * (R - 0.2);
    box(B, m.pink, 0.5, 2.4, 0.5, x, TOP, z, F);
    const c = makeChhatri(0.8, '#f2c48e');
    c.position.set(x, TOP + 2.4, z);
    B.absorb(c, F);
  }
  // the kite stall: a counter piled with kites and spools of manjha
  box(B, m.bark, 3.4, 0.9, 1.1, -4.6, TOP, 1.2, F, 0.5);
  const colours = [['#e8577a', '#f2c24e'], ['#2f6bff', '#fbf3e4'], ['#16a37f', '#f49a2a'], ['#f49a2a', '#7a3cff'], ['#d94545', '#fbf3e4']];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.PlaneGeometry(0.75, 0.75);
    g.rotateZ(Math.PI / 4);
    g.rotateX(-Math.PI / 2 + 0.3);
    g.translate(-5.8 + i * 0.6, 1.25 + (i % 2) * 0.04, 1.0 + i * 0.3);
    B.put(keep(new THREE.MeshBasicMaterial({ map: kiteTexture(...colours[i]), side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 })), g, F);
    const s = new THREE.CylinderGeometry(0.16, 0.16, 0.3, 10);
    s.rotateZ(Math.PI / 2);
    s.translate(-5.4 + i * 0.5, 1.37, 1.7 + i * 0.3);
    B.put(i % 2 ? m.rose : m.marigold, s, F);
  }
  {
    const p = toWorld(F, -4.6, 1.2);
    colliders.push({ x: p.x, z: p.z, r: 1.3 });
  }
  // the wind blows out to sea: flyers face it
  const wind = Math.atan2(K.x, K.z);
  const flyers = [];
  for (const [x, z] of [[3.2, -2.4], [4.6, 2.6], [-1.6, -4.8]]) {
    const w = toWorld(F, x, z);
    const p = makePerson({ seed: rand(), accent: colours[flyers.length + 1][0], noBag: true });
    p.root.position.set(w.x, groundAt(w.x, w.z) + TOP, w.z);
    p.root.rotation.y = wind;
    scene.add(p.root);
    const k = makeKite(scene, ...colours[flyers.length + 1]);
    flyers.push({ p, k, len: 16 + rand() * 10, ph: rand() * 10 });
    people.push(p);
  }
  // your mat
  const mw = toWorld(F, 0.6, 2.8);
  box(B, m.dhurrie, 1.6, 0.04, 1.1, 0.6, TOP, 2.8, F);
  const seat = { x: mw.x, z: mw.z, heading: wind, y: TOP + groundAt(mw.x, mw.z) - walkY(mw.x, mw.z), pose: 'kite', msg: '<b>🪁 Kai po che!</b> Your kite is up. Move to reel it in.' };
  info.push({ kind: 'sit', label: 'Fly a kite', verb: 'Fly', x: mw.x, z: mw.z, seat });
  const sign = toWorld(F, -4.6, 2.6);
  info.push({ kind: 'toast', label: 'The kite stall', verb: 'Read', x: sign.x, z: sign.z, text: '<b>🪁 Makar Sankranti.</b> Every 14 January the rooftops of Jaipur fill with kite flyers from dawn, cutting each other’s strings, and the sky fills with lanterns after dark. Stand on the mat to fly one.' });
  const mine = makeKite(scene, '#ffd34d', '#e8577a');
  mine.kite.visible = mine.line.visible = false;
  const hand = new THREE.Vector3();
  return {
    zone: { x: K.x, z: K.z, rad: K.r + 1 },
    update(t, o) {
      for (const f of flyers) {
        animate(f.p, 'kite', t + f.ph);
        f.p.parts.armR.elbow.getWorldPosition(hand);
        flyKite(f.k, hand, wind, f.len, t, f.ph);
      }
      const flying = o.state?.seat === seat && o.player;
      mine.kite.visible = mine.line.visible = !!flying;
      if (flying) {
        o.player.parts.armR.elbow.getWorldPosition(hand);
        flyKite(mine, hand, wind, 20, t, 3);
      }
    },
  };
}

export function buildLeisure(scene, B, m, Q, ctx) {
  const parts = [theatre(scene, B, m, Q.theatre, ctx), grove(scene, B, m, Q.grove, ctx), kiteTerrace(scene, B, m, Q.kites, ctx)];
  return {
    zones: parts.map((p) => p.zone),
    places: [
      { x: Q.theatre.x, z: Q.theatre.z, name: 'Open-air theatre' },
      { x: Q.grove.x, z: Q.grove.z, name: 'Mango grove' },
      { x: Q.kites.x, z: Q.kites.z, name: 'Kite terrace' },
    ],
    update(t, o) {
      for (const p of parts) p.update(t, o);
    },
  };
}
