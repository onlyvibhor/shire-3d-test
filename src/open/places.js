// The places of the open city: what you can walk down into, climb, ride and use, district by district.
import * as THREE from 'three';
import { H, G, roadGap, NODES, NODE_Y, ISLE, ground, coastZ, rng, SEA } from './plan.js';
import { addFloor, addWall, addPost, addPit } from './phys.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Site } from './site.js';
import { haveli, cafe, tower, NEON, skyBridge } from './houses.js';
import { matt, metal, stone, neon, glass, wallTile, frameAt, text, sign, keep, tint, M } from './build.js';
import { rosePart, roseGate } from '../rose.js';
import { razorpayLogo, grofersLogo } from '../logo3d.js';
import { makeRex, poseRex } from '../creatures.js';
import { AWARDS, AWARD_LIST, CAREERS, PROJECTS, PILLARS, NPC_TALK } from '../data.js';
import { CHAPTERS } from '../chapters.js';

const TAU = Math.PI * 2;

// a thing that moves in one piece is drawn in one piece: its parts joined, one mesh for each look
function weld(group) {
  const looks = new Map();
  for (const m of [...group.children]) {
    const { type, color: c, roughness, metalness } = m.material;
    const k = [type, c.r, c.g, c.b, roughness, metalness, m.castShadow].join();
    if (!looks.has(k)) looks.set(k, []);
    m.updateMatrix();
    looks.get(k).push(m);
  }
  group.clear();
  for (const l of looks.values()) {
    const m = new THREE.Mesh(mergeGeometries(l.map((p) => p.geometry.applyMatrix4(p.matrix))), l[0].material);
    m.castShadow = l[0].castShadow;
    group.add(m);
  }
  return group;
}

export function buildPlaces(C) {
  const { B, boards, scene } = C;
  const r = rng(11);
  const M3 = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    return m;
  };
  const solid = (c, o = {}) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }));
  const glowing = (c, k = 1.4) => {
    const m = keep(new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    m.color.multiplyScalar(k);
    return m;
  };
  const pics = (key, max = 99) => {
    let n = 0;
    return () => (n++ < max ? boards.next(C.pool[key]) : undefined);
  };
  const talk = (id) => NPC_TALK[id] || NPC_TALK.hq;

  // ---------- small things used again and again ----------
  // a screen that plays a film while you're near
  function screen(s, x, y, z, yaw, w, h, url, { slug, label } = {}) {
    const m = keep(new THREE.MeshBasicMaterial({ color: '#1a1226' }));
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    s.put(g, x, y, z, yaw);
    const F = frameAt(...s.at(x, z).flatMap((v, i) => (i ? [s.y + y, v] : [v])), s.yaw + yaw);
    B.box(matt('#1d1430'), w + 0.6, h + 0.6, 0.3, 0, -h / 2 - 0.3, -0.2, F);
    for (const e of [-1, 1]) B.box(neon(e > 0 ? '#ff4f9e' : '#22e0ee'), w + 0.8, 0.09, 0.1, 0, (e * (h + 0.7)) / 2, 0, F);
    let v = null;
    const [wx, wz] = s.at(x, z);
    C.each((t, dt, P) => {
      const near = !P.indoor && Math.hypot(P.x - wx, P.z - wz) < 46;
      if (near && !v) {
        v = document.createElement('video');
        Object.assign(v, { src: url, loop: true, muted: true, playsInline: true, preload: 'auto' });
        const tex = new THREE.VideoTexture(v);
        tex.colorSpace = THREE.SRGBColorSpace;
        v.addEventListener('playing', () => ((m.map = tex), m.color.set('#ffffff'), (m.needsUpdate = true)), { once: true });
        v.play().catch(() => {});
      } else if (v && near && v.paused) v.play().catch(() => {});
      else if (v && !near && !v.paused) v.pause();
    });
    if (slug) s.act(x + Math.sin(yaw) * 5, y - h / 2 - 1, z + Math.cos(yaw) * 5, { kind: 'project', slug, label: label || PROJECTS[slug].title, verb: 'About the film', r: 4 });
  }
  // a fountain or a pool with a lit rim
  const pool = (s, x, z, R) => {
    B.cyl(stone('#ffc9b4'), R + 0.4, R + 0.4, 0.5, x, 0, z, s.F, 32);
    B.cyl(matt('#46bcd0'), R, R, 0.06, x, 0.48, z, s.F, 32);
    B.cyl(neon('#22e0ee'), R + 0.42, R + 0.42, 0.06, x, 0.36, z, s.F, 32, true);
    s.post(R + 0.4, x, 0, 0.55, z);
  };
  const gate = (s, name, half = 3.4) => roseGate(B, s.F, half, matt('#2a1838')) && sign(B, text(name, { fg: '#ffe9c4' }), 1.1, 0, 10.75, 1.72, s.F, { max: half * 2 - 1.8 });
  const holo = [];
  // a hologram turning above something
  const hologram = (obj, s, x, y, z, spin = 0.4) => {
    s.put(obj, x, y, z);
    holo.push([obj, obj.position.y, spin]);
    return obj;
  };
  C.each((t) => holo.forEach(([o, y, k], i) => ((o.rotation.y = t * k + i), (o.position.y = y + Math.sin(t * 1.1 + i) * 0.22))));

  // ---------- stepwells ----------
  // an upside-down pyramid of steps you can walk down on every side to the water (after Chand Baori)
  function stepwell(x, z, W, tiers, name) {
    const s = new Site(C, x, z, 0);
    addPit(x, z, W, W);
    const Tn = 1.5; // each tier's drop
    const In = (W / 2 - 5) / tiers;
    const top = s.y;
    const st = [stone('#f3b9a2'), stone('#e3a08c')];
    // the ground sits a little under the paving round the rim
    for (let k = 0; k < H.length; k++) {
      const m = Math.max(Math.abs(G.x0 + (k % G.nx) * G.step - x), Math.abs(G.z0 + Math.floor(k / G.nx) * G.step - z)) - W / 2;
      if (m < 14 && m > -99 && roadGap(G.x0 + (k % G.nx) * G.step, G.z0 + Math.floor(k / G.nx) * G.step, 9) > 3) H[k] += (top - 0.16 - H[k]) * (1 - Math.max(0, Math.min(1, (m - 7) / 7)));
    }
    B.box(stone('#eab39c'), W + 9, 0.6, 4.5, 0, -0.62, W / 2 + 2.25, s.F);
    B.box(stone('#eab39c'), W + 9, 0.6, 4.5, 0, -0.62, -W / 2 - 2.25, s.F);
    for (const e of [-1, 1]) B.box(stone('#eab39c'), 4.5, 0.6, W, e * (W / 2 + 2.25), -0.62, 0, s.F);
    addFloor(x, z, W + 9, W + 9, 0, (lx, lz) => (Math.max(Math.abs(lx), Math.abs(lz)) >= W / 2 ? top : null));
    // to stand on: ledges with steps between, all the way round
    const yAt = (lx, lz) => {
      const m = Math.max(Math.abs(lx), Math.abs(lz));
      const q = (W / 2 - m) / In;
      const k = Math.min(tiers, Math.floor(q));
      if (k >= tiers) return top - tiers * Tn;
      const f = q - k;
      return top - (k + Math.max(0, Math.min(1, (f - 0.42) / 0.56))) * Tn;
    };
    addFloor(x, z, W, W, 0, (lx, lz, most) => Math.min(most, yAt(lx, lz)));
    for (let k = 0; k < tiers; k++) {
      const hi = W / 2 - k * In;
      const ledge = hi - In * 0.42;
      for (let q = 0; q < 4; q++) {
        const F = frameAt(x, top, z, (q * Math.PI) / 2);
        // the ledge you walk along
        B.box(st[k % 2], hi * 2, 0.3, hi - ledge + 0.02, 0, -k * Tn - 0.3, hi - (hi - ledge) / 2, F);
        // the drop below it, and the little double stairs that zigzag down it
        const drop = hi - In;
        B.box(st[(k + 1) % 2], ledge * 2, Tn + 0.3, 0.3, 0, -(k + 1) * Tn - 0.3, ledge - 0.12, F);
        const n = Math.max(2, Math.round((ledge * 2 - 1.2) / 3.1));
        const pw = (ledge * 2 - 1.2) / n;
        for (let i = 0; i < n; i++) {
          const cx = -ledge + 0.6 + pw * (i + 0.5);
          for (let a = 0; a < 4; a++) B.box(st[a % 2], pw * 0.94 - a * pw * 0.21, Tn / 4, In * 0.56 - a * 0.02, cx, -(k + 1) * Tn + (a * Tn) / 4, drop + In * 0.28, F);
        }
        if (k % 2 === 0) B.box(neon(q % 2 ? '#22e0ee' : '#ffb02e'), ledge * 2, 0.05, 0.05, 0, -k * Tn - 0.12, ledge - 0.02, F);
        if (!k) B.box(st[0], W + 1.4, 0.36, 0.7, 0, -0.26, W / 2 + 0.3, F);
        if (k === tiers - 1) for (let i = -1; i <= 1; i++) B.cyl(neon('#ffb648'), 0.1, 0.02, 0.24, i * 2.6, -(k + 1) * Tn + 0.1, 4.6, F, 6);
      }
    }
    B.box(stone('#a9695c'), 10.6, 0.4, 10.6, 0, -tiers * Tn - 0.42, 0, s.F);
    B.box(matt('#2f9fae'), 8.4, 0.1, 8.4, 0, -tiers * Tn + 0.02, 0, s.F);
    // the gallery on the far side: two storeys of arches looking down
    for (let i = -2; i <= 2; i++) rosePart(B, 'jharokha', i * (W / 6.4), 3.6, -W / 2 - 2.3, 0, 1.1, s.F);
    s.box(wallTile('#ffe2d2'), W * 0.82, 7.4, 1.4, 0, 0, -W / 2 - 3.2);
    B.box(stone('#ffc9b4'), W * 0.86, 0.3, 2.4, 0, 7.4, -W / 2 - 3.2, s.F);
    B.box(neon('#ff4f9e'), W * 0.8, 0.08, 0.08, 0, 7.2, -W / 2 - 2.4, s.F);
    for (const i of [-1, 0, 1]) rosePart(B, i ? 'chhatri' : 'pavilion', i * W * 0.34, 7.7, -W / 2 - 3.2, 0, i ? 0.8 : 0.5, s.F);
    for (const [a, b] of [[-1, 1], [1, 1]]) {
      rosePart(B, 'chhatri', a * (W / 2 + 2.4), 0, b * (W / 2 + 2.4), 0, 0.8, s.F);
      s.post(0.7, a * (W / 2 + 2.4), 0, 4, b * (W / 2 + 2.4));
    }
    sign(B, text(name, { fg: '#ffe9c4', bg: '#2a1838' }), 1.2, 0, 2.1, -W / 2 - 2.44, s.F, { max: W * 0.7 });
    s.act(0, -tiers * Tn, 3.4, { kind: 'call', verb: 'Float a lamp on', label: 'the water', r: 5.4, fn: () => {
      const d = new THREE.Group();
      d.add(M3(new THREE.CylinderGeometry(0.22, 0.12, 0.12, 10), solid('#c96a3a')), new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6).translate(0, 0.16, 0), glowing('#ffc04a', 2)));
      const a = r() * TAU;
      s.put(d, Math.cos(a) * 2.8, -tiers * Tn + 0.16, Math.sin(a) * 2.8);
      C.each((t) => ((d.position.y = s.y - tiers * Tn + 0.16 + Math.sin(t * 1.4 + a) * 0.03), (d.rotation.y = t * 0.2)));
      C.sfx('chime');
      C.toast('<b>🪔 Your lamp is on the water.</b> Make a wish.');
    } });
    s.npc(-3, -Tn, -W / 2 + In * 1.2, 0, 'idle', { lines: ['It’s ten degrees cooler at the bottom.', 'Every side goes down to the water. Try to count the steps.'] });
    return s;
  }

  // ====================== Vibhor Mathur Plaza ======================
  {
    const [x, z] = NODES.plaza;
    const s = new Site(C, x, z, 0, NODE_Y.plaza + 0.34);
    // the jamun tree, much older than the city round it, with a lit canopy
    B.cyl(matt('#7d5a45'), 1.3, 0.75, 6.5, 0, 0, 0, s.F, 12);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      B.bar(matt('#7d5a45'), [0, 5, 0], [Math.cos(a) * 4.2, 8.4 + (i % 2), Math.sin(a) * 4.2], 0.3, s.F);
      const g = new THREE.IcosahedronGeometry(3.3 + (i % 3) * 0.4, 1);
      g.translate(Math.cos(a) * 4.4, 9.4 + (i % 2) * 1.2, Math.sin(a) * 4.4);
      B.put(matt(i % 2 ? '#5fa84c' : '#4b9145'), g, s.F, false);
      B.ball(neon('#a56bff'), 0.16, Math.cos(a + 0.4) * 4.8, 6.6 - (i % 3) * 0.5, Math.sin(a + 0.4) * 4.8, s.F);
      B.bar(matt('#2b2230'), [Math.cos(a + 0.4) * 4.8, 6.7, Math.sin(a + 0.4) * 4.8], [Math.cos(a + 0.4) * 4.8, 9, Math.sin(a + 0.4) * 4.8], 0.015, s.F, 3);
    }
    B.put(matt('#57a048'), new THREE.IcosahedronGeometry(4.6, 1).translate(0, 11.6, 0), s.F, false);
    s.post(1.3, 0, 0, 6, 0);
    for (let i = 0; i < 5; i++) s.bench(Math.sin((i / 5) * TAU + 0.3) * 4.6, Math.cos((i / 5) * TAU + 0.3) * 4.6, (i / 5) * TAU + 0.3);
    PILLARS.forEach((p, i) => {
      const a = (i / PILLARS.length) * TAU;
      s.act(Math.sin(a) * 7, 0, Math.cos(a) * 7, { kind: 'toast', verb: 'Read', label: p.name, text: `<b>${p.rune} ${p.name}</b><br>${p.text}`, r: 1.7 });
      B.cyl(stone('#ffd9c8'), 0.45, 0.35, 1.0, Math.sin(a) * 7, 0, Math.cos(a) * 7, s.F, 8);
      const g = new THREE.OctahedronGeometry(0.42);
      g.translate(Math.sin(a) * 7, 1.7, Math.cos(a) * 7);
      B.put(neon(NEON[i % 5]), g, s.F);
      s.post(0.45, Math.sin(a) * 7, 0, 1, Math.cos(a) * 7);
    });
    s.act(0, 0, 2.4, { kind: 'call', verb: 'Shake', label: 'the jamun tree', r: 2.6, fn: () => (C.sfx('rustle'), C.confetti(x, z, '#5a2d82', 8), C.toast('<b>🫐 Jamuns!</b> They fall all round you.')) });
  }
  {
    // home: the pink house, open upstairs, its door leads inside
    const s = C.claim([-168, 118], 13, 'plaza');
    haveli(s, 15, 12, 2, { key: 'plaza', name: 'Vibhor’s home', light: '#ff8ec4', roof: (q, w, d) => {
      for (const px of [-w / 2 + 1.2, w / 2 - 3, 0]) q.kit(px ? 'bougain' : 'planter', px, 0, d / 2 - 0.6);
      q.bench(0, -1, 0);
      q.act(3.4, 0, -2, { kind: 'call', verb: 'Fly', label: 'a kite', fn: () => C.kite(q, 3.4, -2) });
      q.B.box(matt('#ff7eb0'), 1, 1, 0.06, 3.4, 0.1, -3, q.F, 0.78);
    }, room: (q, i, y) => {
      if (i) return;
      q.act(0, y, -3.2, { kind: 'enter', room: 'home', verb: 'Go into', label: 'Vibhor’s home', r: 2.4 });
      q.B.box(metal('#d8a54a'), 2.4, 3, 0.2, 0, y, -5.7, q.F);
      q.B.box(neon('#ffd27a'), 2, 2.7, 0.1, 0, y, -5.62, q.F);
    } });
  }
  {
    // the career in order, on a wall you can walk along: nine arches, a year on each
    const s = C.claim([-78, 200], 15, 'plaza');
    CHAPTERS.forEach((c, i) => {
      const a = (i - 4) * 0.27;
      const X = Math.sin(a) * 12.5;
      const Z = -Math.cos(a) * 12.5 + 9;
      const q = s.sub(X, 0, Z, -a);
      q.box(wallTile('#ffffff'), 2.7, 3.9, 0.7, 0, 0, 0);
      q.B.box(stone('#ffc9b4'), 3, 0.25, 1, 0, 3.9, 0, q.F);
      rosePart(q.B, 'cupola', 0, 4.15, 0, 0, 0.8, q.F);
      q.B.box(neon(c.color), 2.3, 0.07, 0.07, 0, 3.55, 0.37, q.F);
      sign(q.B, text(c.years, { fg: c.color, bg: '#1d1430' }), 0.42, 0, 3.05, 0.38, q.F, { max: 2.4 });
      sign(q.B, text(c.title, { fg: '#ffe9c4', bg: '#1d1430', glow: false }), 0.46, 0, 2.4, 0.38, q.F, { max: 2.3 });
      q.act(0, 0, 1.5, { kind: 'chapter', index: i, view: q.at(0, 8), verb: 'Read', label: `${c.years}: ${c.title}`, r: 1.5 });
    });
    pool(s, 0, 6.4, 1.8);
    sign(B, text('The story so far', { fg: '#ffe9c4', bg: '#2a1838' }), 0.8, 0, 6.2, -3.1, s.F, {});
  }
  {
    // the letter desk, the flower market and somebody playing a sarangi
    const s = C.claim([-150, 205], 12, 'plaza');
    s.box(stone('#c67865'), 4, 1.05, 1, 0, 0, -5);
    B.box(matt('#fff1dc'), 4.2, 0.08, 1.2, 0, 1.05, -5, s.F);
    B.box(matt('#ff7eb0'), 5, 0.16, 3, 0, 3.2, -5.4, s.F);
    for (const e of [-2.4, 2.4]) B.box(metal('#4b3a55'), 0.12, 3.2, 0.12, e, 0, -4.2, s.F);
    sign(B, text('Write to Vibhor', { fg: '#ff8ec4' }), 0.8, 0, 3.75, -3.9, s.F);
    s.npc(0, 0, -6, 0, 'write', { role: 'Letter desk', lines: ['Leave a note. It goes straight to Vibhor.', 'A brief, a job, a hello: all welcome.'] });
    s.act(0, 0, -3.5, { kind: 'hire', verb: 'Write to', label: 'Vibhor', r: 2.6 });
    for (let i = 0; i < 6; i++) {
      const X = -7 + (i % 3) * 7;
      const Z = i < 3 ? 1.5 : 7;
      if (!i) s.npc(X, 0, Z - 1.5, 0, 'wave', { role: 'Flower seller', lines: ['Marigolds! Fresh from the fields up north.'] });
      s.box(matt(['#ffb52e', '#ff5f9a', '#8d6bff'][i % 3]), 2.6, 0.75, 1.3, X, 0, Z);
      for (let k = 0; k < 6; k++) B.ball(matt(['#ffb52e', '#ff7a2e', '#ff5f9a', '#ffe07a', '#c69bff'][(k + i) % 5]), 0.34, X - 1 + (k % 3), 0.9, Z - 0.3 + Math.floor(k / 3) * 0.6, s.F);
      B.cyl(matt(['#ff7eb0', '#4fc4c0', '#ffd34d'][i % 3]), 2, 0.1, 0.8, X, 2.4, Z, s.F, 8, true);
      B.cyl(metal('#4b3a55'), 0.04, 0.04, 2.5, X, 0.7, Z, s.F, 5);
      s.act(X, 0, Z + 1.6, { kind: 'call', verb: 'Pick', label: 'a marigold garland', r: 1.7, fn: () => (C.confetti(s.at(X, Z)[0], s.at(X, Z)[1], '#ffb52e', 16), C.sfx('pop'), C.toast('<b>🌼 A garland for you.</b> Throw some petals about.')) });
    }
  }
  C.big = stepwell(-227, 190, 30, 6, 'Vibhor ki Baori');
  C.claims.push({ x: -227, z: 190, r: 23, done: true });

  // ====================== Awards ======================
  {
    const [x, z] = NODES.awards;
    const s = new Site(C, x, z, 0, NODE_Y.awards + 0.34);
    B.cyl(stone('#ffd9a0'), 3.4, 2.8, 1, 0, 0, 0, s.F, 24);
    B.cyl(metal('#d8a54a'), 1, 0.5, 2.4, 0, 1, 0, s.F, 16);
    B.cyl(metal('#ffcf5e'), 0.6, 2.2, 3.4, 0, 3.3, 0, s.F, 24);
    for (const e of [-1, 1]) B.put(metal('#ffcf5e'), new THREE.TorusGeometry(1.1, 0.18, 8, 24, Math.PI).rotateZ((-e * Math.PI) / 2).translate(e * 1.7, 5.2, 0), s.F);
    for (let i = 0; i < 3; i++) B.put(neon('#ffd45e'), new THREE.TorusGeometry(3.4 + i, 0.07, 6, 48).rotateX(Math.PI / 2).translate(0, 7.6 + i * 0.8, 0), s.F);
    s.post(3.2, 0, 0, 6, 0);
  }
  {
    const s = C.claim([-165, -130], 20, 'awards');
    // the stage at the end of a red carpet
    B.box(matt('#d3203f'), 4, 0.05, 20, 0, 0.02, 8, s.F);
    s.box(matt('#2a1838'), 18, 1, 7, 0, 0, -6.5);
    s.stairs(matt('#d3203f'), 4, 1.8, 1, 0, 0, -2.1, Math.PI, { rails: false });
    s.box(wallTile('#ffe9b8'), 20, 10, 1, 0, 0, -10.6);
    for (const e of [-1, 1]) {
      rosePart(B, 'cupola', e * 9, 10, -10.6, 0, 1.8, s.F);
      for (let i = 0; i < 4; i++) {
        B.cyl(metal('#d8a54a'), 0.05, 0.05, 1, e * 2.6, 0, 3 + i * 4, s.F, 6);
        if (i) B.cable(matt('#d3203f'), [e * 2.6, 0.95, 3 + i * 4], [e * 2.6, 0.95, i * 4 - 1], 0.25, 0.05, s.F);
      }
      s.npc(e * 4, 0, 6, -e * 1.57, 'camera', { lines: ['Over here! One more for the front page!'] });
      s.npc(e * 4.4, 0, 9.4, -e * 1.57, 'cheer', {});
    }
    sign(B, text(`${AWARD_LIST.length} awards`, { fg: '#ffd45e' }), 1.5, 0, 8.7, -10, s.F);
    s.hang(0, 5.2, -10, 0, 8, 4.4, boards.next(['trial']), { color: '#ffd45e', floor: 1 });
    AWARDS.forEach((a, i) => {
      const X = (i - 1.5) * 4.2;
      s.box(stone('#ffd9a0'), 1, 1.1, 1, X, 1, -5.6);
      const g = new THREE.Group();
      const gold = solid('#ffcf5e', { metalness: 0.9, roughness: 0.25 });
      g.add(M3(new THREE.CylinderGeometry(0.42, 0.14, 0.7, 16).translate(0, 0.75, 0), gold), M3(new THREE.CylinderGeometry(0.08, 0.28, 0.4, 12).translate(0, 0.2, 0), gold));
      hologram(g, s, X, 2.25, -5.6, 0.8);
      s.act(X, 1, -4.4, { kind: 'toast', verb: 'Read', label: a.name, text: `<b>🏆 ${a.name}</b><br>${a.detail}`, r: 1.6 });
    });
    s.act(0, 1, -7.6, { kind: 'call', verb: 'Take', label: 'a bow', r: 2.2, fn: () => (C.sfx('cheer'), C.confetti(...s.at(0, -5), '#ffd45e', 60), C.pose('cheer', 3)) });
  }
  {
    const s = C.claim([-70, -120], 15, 'awards');
    haveli(s, 17, 13, 1, { key: 'awards', name: 'Hall of Fame', light: '#ffb02e', rise: 5, roof: (q) => {
      q.bench(-3, 0, 0);
      q.bench(3, 0, 0);
      hologram(M3(new THREE.TorusKnotGeometry(1, 0.2, 90, 10), glowing('#ffd45e', 1.1)), q, 0, 3, -3);
    }, room: (q, i, y) => {
      q.act(0, y, -3.4, { kind: 'enter', room: 'awards', verb: 'Go into', label: 'the Hall of Fame', r: 2.6 });
      q.B.box(neon('#ffd27a'), 2.4, 3, 0.1, 0, y, -6.1, q.F);
    } });
  }

  // ====================== Razorpay ======================
  {
    const [x, z] = NODES.razorpay;
    const s = new Site(C, x, z, 0, NODE_Y.razorpay + 0.34);
    B.cyl(stone('#dfe3ff'), 4, 3.4, 1.2, 0, 0, 0, s.F, 32);
    B.cyl(neon('#4d8bff'), 3.6, 3.6, 0.08, 0, 1.1, 0, s.F, 32, true);
    s.post(3.8, 0, 0, 1.2, 0);
    hologram(razorpayLogo(8), s, 0, 6.4, 0);
    s.act(0, 0, 5.4, { kind: 'career', id: 'razorpay', verb: 'Read', label: `Razorpay, ${CAREERS.razorpay.years}`, r: 3 });
    // the sky deck: a tower with a lift you ride, a deck with a glass floor, a bridge and a zip line
    const q = C.claim([150, -10], 17, 'razorpay', [272, 40]);
    const H = 46;
    const w = 15;
    const d = 13;
    tower(C, q.x, q.z, q.yaw, w, d, H - 1, rng(5), 'razorpay', ['Razorpay'], { y: q.y });
    // (its top is cut flat by the deck)
    q.slab(stone('#ffd9c8'), 25, 21, 0, H, -1.6, 0.6);
    B.box(neon('#4d8bff'), 25.3, 0.14, 21.3, 0, H - 0.5, -1.6, q.F);
    const zf = 8.9;
    const xs = 12.5;
    for (const [a, b, c2, e] of [[-xs, zf, -1.9, zf], [1.9, zf, xs, zf], [xs, zf, xs, -2], [xs, -6, xs, -12.1], [-xs, zf, -xs, -12.1], [-xs, -12.1, xs, -12.1]]) q.rail(a, b, c2, e, H, { light: '#4d8bff' });
    // lift
    const L = new THREE.Group();
    const lm = solid('#c9d6ff', { metalness: 0.4 });
    L.add(M3(new THREE.BoxGeometry(3.4, 0.25, 3.2).translate(0, -0.13, 0), lm));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 3, 0.1).translate(a * 1.6, 1.5, b * 1.5), lm));
    L.add(M3(new THREE.BoxGeometry(3.5, 0.2, 3.3).translate(0, 3.05, 0), lm), new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.06).translate(0, 2.9, 1.55), glowing('#22e0ee')));
    const lz = zf + 1.75;
    q.put(L, 0, 0.15, lz);
    for (const e of [-1, 1]) for (const f of [-1, 1]) {
      B.box(metal('#6d5a86'), 0.22, H + 5, 0.22, e * 1.9, 0, lz + f * 1.75, q.F);
      q.post(0.16, e * 1.9, 0, H + 4, lz + f * 1.75);
    }
    for (let y = 5; y < H + 4; y += 6) for (const f of [-1, 1]) B.box(y % 12 < 6 ? neon('#4d8bff') : metal('#6d5a86'), 3.8, 0.14, 0.14, 0, y, lz + f * 1.75, q.F);
    const [lx, lzw] = q.at(0, lz);
    const fl = addFloor(lx, lzw, 3.4, 3.2, q.yaw, q.y + 0.15);
    const gt = q.block(3.6, 0.2, 0, H - 0.4, H + 1.1, zf);
    const lift = { y: q.y + 0.15, to: q.y + 0.15 };
    const down = q.y + 0.15;
    const upY = q.y + H;
    const go = (to) => {
      lift.to = to;
      C.sfx('whoosh');
    };
    C.each((t, dt) => {
      const D = lift.to - lift.y;
      const v = Math.min(9, 1.2 + Math.abs(D) * 1.4, 1.2 + Math.abs(lift.y - (lift.to === upY ? down : upY)) * 2);
      lift.y += Math.sign(D) * Math.min(Math.abs(D), v * dt);
      fl.y = lift.y;
      L.position.y = lift.y;
      gt.on = Math.abs(lift.y - upY) > 0.4;
    });
    const ride = () => ({ kind: 'call', verb: lift.y > down + 20 ? 'Ride the lift down to' : 'Ride the lift up to', label: lift.y > down + 20 ? 'the street' : 'the Sky Deck' });
    C.liftAt = { x: lx, z: lzw, get y() { return lift.y; } };
    for (const y of [0.15, H]) q.act(0, y, lz, { ...ride(), verb: y > 1 ? 'Take the lift down' : 'Take the lift up', label: y > 1 ? 'to the street' : 'to the Sky Deck', r: 2.2, fn: () => go(y > 1 ? down : upY) });
    q.act(0, 0, lz + 3.4, { kind: 'call', verb: 'Call', label: 'the lift', r: 1.7, fn: () => go(down) });
    q.act(0, H, zf - 2, { kind: 'call', verb: 'Call', label: 'the lift', r: 1.7, fn: () => go(upY) });
    sign(B, text('Sky Deck ↑', { fg: '#8fb4ff', bg: '#1d1430' }), 1, 0, 3.9, lz + 1.95, q.F, { max: 3.6 });
    // up there
    const dk = q.sub(0, H, -1.6);
    dk.npc(-5, 0, 4, 0.4, 'coffee', { role: 'Product marketer', lines: talk('pmm').thoughts.slice(0, 4) });
    dk.npc(6, 0, -4, 2.4, 'phone', { role: 'Brand manager', lines: talk('brand').thoughts.slice(0, 4) });
    for (const X of [-8, 8]) {
      B.bar(metal('#d8a54a'), [X, 1.2, 8.9], [X, 1.5, 9.8], 0.1, dk.F);
      B.bar(metal('#4b3a55'), [X, 0, 9.2], [X, 1.25, 9.2], 0.06, dk.F);
      dk.act(X, 0, 8.4, { kind: 'scope', verb: 'Look through', label: 'the telescope', r: 1.8 });
    }
    dk.hang(-6.5, 2.4, -9.6, 0, 5.6, 3.2, boards.next(C.pool.razorpay), { color: '#4d8bff' });
    dk.hang(6.5, 2.4, -9.6, 0, 5.6, 3.2, boards.next(C.pool.razorpay), { color: '#4d8bff' });
    dk.box(matt('#ff4f9e'), 1.1, 1.05, 1.1, 0, 0, -6);
    B.cyl(neon('#ff3b4f'), 0.34, 0.3, 0.2, 0, 1.05, -6, dk.F, 16);
    sign(B, text('LAUNCH', { fg: '#ffffff' }), 0.34, 0, 0.6, -5.43, dk.F);
    dk.act(0, 0, -4.6, { kind: 'call', verb: 'Press', label: 'the launch button', r: 1.8, fn: () => (C.fireworks(q.x, q.y + H + 10, q.z), C.toast('<b>🚀 Launched.</b> The whole city sees it.')) });
    // the zip line: from the deck across the river to the plaza
    const A = new THREE.Vector3(...[dk.at(12.6, -2.4)].flatMap(([a, b]) => [a, q.y + H + 2.6, b]));
    // the landing stand, on the way to the river
    const end = C.claim([60, 172], 6, 'plaza', [250, -130]);
    end.box(stone('#f3cdb8'), 5, 0.4, 5, 0, 0, 0);
    const D = new THREE.Vector3(end.x, end.y + 4.4, end.z);
    B.cyl(metal('#4b3a55'), 0.16, 0.16, 4.8, 0, 0.4, -1.6, end.F, 8);
    B.bar(metal('#c9bfc4'), A.toArray(), D.toArray(), 0.05, null, 5);
    B.bar(neon('#22e0ee'), [A.x, A.y + 0.12, A.z], [D.x, D.y + 0.12, D.z], 0.025, null, 4);
    B.bar(metal('#4b3a55'), [12.6, 0, -2.4], [12.6, 2.7, -2.4], 0.12, dk.F);
    const len = A.distanceTo(D);
    dk.act(11.2, 0, -2.4, { kind: 'call', verb: 'Ride', label: 'the zip line', r: 2, fn: () => C.play({ dur: len / 21, pose: 'zip', path: (u, o) => {
      const e = u * u * (1.6 - 0.6 * u);
      o.lerpVectors(A, D, Math.min(1, e));
      o.y -= 2.3;
    }, end: () => C.toast('<b>🌊 Across the river in one breath.</b>') }) });
  }
  {
    // the launch gallery: product pictures over two floors, tables on the roof
    const s = C.claim([265, -110], 16, 'razorpay');
    haveli(s, 18, 13, 2, { key: 'razorpay', name: 'Launch House', light: '#4d8bff', pics: pics('razorpay'), roof: (q, w, d) => cafe(q, w, d, { name: 'Checkout Café', cols: ['#4d8bff', '#ffffff', '#22e0ee'], menu: 'a cold brew' }) });
  }
  {
    const s = C.claim([245, 25], 13, 'razorpay');
    gate(s, 'Brand street', 2.6);
    for (const e of [-1, 1]) {
      s.block(5.6, 3, e * 6.4, 0, 12, 0);
      s.hang(e * 6.2, 5.6, 1.9, 0, 4.6, 3, boards.next(C.pool.razorpay), { color: '#4d8bff' });
    }
  }

  // ====================== Grofers ======================
  {
    const [x, z] = NODES.grofers;
    const s = new Site(C, x, z, 0, NODE_Y.grofers + 0.34);
    // the giant grocery bag
    B.box(matt('#ecc48c'), 5, 6, 3.4, 0, 0, 0, s.F);
    B.box(matt('#ff7f1f'), 5.06, 2, 3.46, 0, 2, 0, s.F);
    sign(B, text('grofers', { fg: '#ffffff', glow: false }), 1.7, 0, 3, 1.76, s.F, { max: 4.6 });
    sign(B, text('grofers', { fg: '#ffffff', glow: false }), 1.7, 0, 3, -1.76, s.F, { max: 4.6, yaw: Math.PI });
    for (const [c, X, q, Z] of [['#e0432f', -1.4, 1, 0.6], ['#4f9a33', 0.2, 1.2, -0.3], ['#ffb52e', 1.5, 0.95, 0.5], ['#8d4bb0', 0.9, 0.8, -0.8]]) B.ball(matt(c), q, X, 6.1, Z, s.F);
    s.block(5, 3.4, 0, 0, 6, 0);
    hologram(grofersLogo(6), s, 0, 9.6, 0);
    s.act(0, 0, 4.4, { kind: 'career', id: 'grofers', verb: 'Read', label: `Grofers, ${CAREERS.grofers.years}`, r: 3 });
  }
  {
    const s = C.claim([-385, -30], 16, 'grofers');
    haveli(s, 18, 13, 2, { key: 'grofers', name: 'The Grofers years', light: '#ff8a2e', pics: pics('grofers'), roof: (q, w, d) => cafe(q, w, d, { name: 'Terrace Kitchen', cols: ['#ff7f1f', '#ffd34d', '#4f9a33'], menu: 'masala chai' }) });
  }
  {
    // the market street: stalls under cloth, and an order to deliver
    const s = C.claim([-300, 78], 15, 'grofers');
    for (let i = 0; i < 8; i++) {
      const e = i % 2 ? 1 : -1;
      const Z = -9 + Math.floor(i / 2) * 6;
      const q = s.sub(e * 6, 0, Z, (-e * Math.PI) / 2);
      const c = ['#ff7f1f', '#ffd34d', '#e0432f', '#4f9a33'][i % 4];
      q.box(matt('#a8623c'), 4.2, 0.85, 1.2, 0, 0, 0.5);
      for (let k = 0; k < 10; k++) B.ball(matt(['#e0432f', '#ffb52e', '#4f9a33', '#8d4bb0', '#ff7f1f'][(k + i) % 5]), 0.2, -1.8 + (k % 5) * 0.9, 0.98, 0.25 + Math.floor(k / 5) * 0.5, q.F);
      const g = new THREE.PlaneGeometry(4.8, 2.8);
      g.rotateX(-1.25);
      g.translate(0, 2.9, 0.6);
      B.put(matt(c), g, q.F);
      B.put(matt(c), new THREE.PlaneGeometry(4.8, 2.8).rotateX(Math.PI / 2 + 0.32).translate(0, 2.89, 0.6), q.F);
      for (const x of [-2.2, 2.2]) B.cyl(metal('#4b3a55'), 0.05, 0.05, 3.2, x, 0, -0.6, q.F, 5);
      B.box(neon(c), 4.6, 0.06, 0.06, 0, 2.5, 1.8, q.F);
      if (i % 2 === 0 || i === 3) q.npc(0, 0, -0.7, 0, i % 4 ? 'wave' : 'talk', { role: 'Vendor', lines: ['Fresh this morning!', 'Take two, the second one’s for the road.'] });
      if (i < 4) q.act(0, 0, 2, { kind: 'food', verb: 'Try', label: ['an orange', 'a mango', 'a guava', 'a sugarcane juice'][i], r: 1.8 });
    }
    s.stringLights(-5, 4.6, -11, 5, 4.6, 11);
    s.stringLights(5, 4.6, -11, -5, 4.6, 11, 0.7, '#ff9a5a');
    s.act(0, 0, 11, { kind: 'call', verb: 'Pick up', label: 'an order to deliver', r: 2.6, fn: () => C.delivery(s) });
    B.box(matt('#ecc48c'), 0.8, 1, 0.6, 1.6, 0, 11.6, s.F);
    B.box(matt('#ecc48c'), 0.7, 0.8, 0.6, 2.5, 0, 11.4, s.F);
  }

  // ====================== Mentorship ======================
  {
    const [x, z] = NODES.mentorship;
    const s = new Site(C, x, z, 0, NODE_Y.mentorship + 0.34);
    // an open book of light on a plinth
    B.cyl(stone('#d4e6b8'), 3, 2.6, 1, 0, 0, 0, s.F, 24);
    for (const e of [-1, 1]) {
      const g = new THREE.BoxGeometry(3.4, 0.24, 4.4);
      g.rotateZ(e * 0.35);
      g.translate(e * 1.6, 3, 0);
      B.put(matt('#fff8ea'), g, s.F);
      for (let i = 0; i < 4; i++) B.box(neon('#4dffb0'), 2.2, 0.05, 0.12, e * 1.65, 3.66 - 0.02 * i, -1.3 + i * 0.85, s.F);
    }
    B.cyl(metal('#d8a54a'), 0.5, 0.3, 2, 0, 1, 0, s.F, 10);
    s.post(2.8, 0, 0, 3, 0);
  }
  {
    // the amphitheatre: seats down to a stage, sessions on its screen
    const s = C.claim([-635, -25], 24, 'mentorship');
    for (let i = 0; i < 6; i++) {
      const R = 9 + i * 2;
      for (let k = 0; k < 13; k++) {
        const a = -1.25 + (k / 12) * 2.5;
        const q = s.sub(Math.sin(a) * R, 0, Math.cos(a) * R - 4, a);
        q.box(stone(i % 2 ? '#e4f0c0' : '#ffe2c4'), R * 0.215, 0.5 + i * 0.5, 2.02, 0, 0, 0);
        if ((k * 7 + i * 5) % 11 < 2) q.npc(0, 0.5 + i * 0.5, -0.4, Math.PI, 'sit', { chair: true });
        else if ((k + i) % 5 === 0) q.seat(0, 0.5 + i * 0.5, -0.4, Math.PI, 0.05);
      }
    }
    s.box(matt('#3a2a4a'), 11, 0.6, 6, 0, 0, -8);
    s.box(wallTile('#e4f0c0'), 14, 8, 1, 0, 0, -12);
    for (const e of [-1, 1]) rosePart(B, 'chhatri', e * 6, 8, -12, 0, 0.7, s.F);
    s.hang(0, 4.6, -11.4, 0, 8.6, 5, boards.next(['mentor']), { color: '#4dffb0', floor: 0.6 });
    s.npc(1.6, 0.6, -7.4, 0, 'present', { role: 'Vibhor’s mentee', lines: talk('mentorship').thoughts.slice(0, 5) });
    s.act(-2, 0.6, -7, { kind: 'call', verb: 'Give', label: 'a talk', r: 2, fn: () => (C.pose('present', 5), C.sfx('cheer'), C.toast('<b>🎤 The front row is taking notes.</b>')) });
    s.act(3.6, 0.6, -7, { kind: 'place', id: 'mentorship', verb: 'Read about', label: 'the mentoring', r: 1.8 });
  }
  {
    const s = C.claim([-545, 18], 15, 'mentorship');
    haveli(s, 17, 12.5, 2, { key: 'mentorship', name: 'Mentors’ Court', light: '#4dffb0', pics: pics('mentorship'), roof: (q, w, d) => cafe(q, w, d, { name: 'Office Hours Café', cols: ['#4dc48a', '#ffd34d', '#ffffff'], menu: 'a lemon soda' }) });
  }
  C.small = stepwell(-647, -105, 20, 4, 'Chhoti Baori');
  C.claims.push({ x: -647, z: -105, r: 17, done: true });

  // ====================== Art ======================
  {
    const [x, z] = NODES.art;
    const s = new Site(C, x, z, 0, NODE_Y.art + 0.34);
    // three eyes and a flock, after the collages
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      const X = Math.sin(a) * 2.2;
      const Z = Math.cos(a) * 2.2;
      B.cyl(metal('#4b3a55'), 0.14, 0.1, 3 + i, X, 0, Z, s.F, 8);
      const e = new THREE.Group();
      e.add(M3(new THREE.SphereGeometry(1.1, 24, 18), solid('#fff8f0', { roughness: 0.2 })), new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14).translate(0, 0, 0.62), solid(['#22a8e0', '#e0558a', '#6fae3c'][i])), new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12).translate(0, 0, 1.0), solid('#141020')));
      s.put(e, X, 4 + i, Z);
      C.each((t, dt, P) => {
        const w = Math.atan2(P.x - e.position.x, P.z - e.position.z);
        e.rotation.set(Math.max(-0.5, Math.min(0.9, (e.position.y - P.y - 1.5) / 12)), w, 0);
      });
      s.post(0.3, X, 0, 5, Z);
    }
  }
  {
    const s = C.claim([-130, -385], 16, 'art');
    haveli(s, 18, 13, 2, { key: 'art', name: 'The Night Lab', light: '#a56bff', pics: pics('art'), roof: (q, w, d) => cafe(q, w, d, { name: 'Midnight Oil', cols: ['#a56bff', '#ff4f9e', '#22e0ee'], menu: 'a midnight kaapi' }) });
  }
  {
    // the open gallery: walls in a garden, films of the art, and one wall to paint yourself
    const s = C.claim([-20, -400], 17, 'art');
    const films = ['eyes-05', 'birds-02', 'power-love-shine'];
    for (let i = 0; i < 3; i++) {
      const X = (i - 1) * 9;
      s.box(wallTile('#ffe4b8'), 6.6, 4.8, 0.6, X, 0, -9);
      B.box(neon(NEON[i]), 6.8, 0.08, 0.7, X, 4.8, -9, s.F);
      screen(s, X, 2.5, -8.55, 0, 3.8, 3.8, `assets/vid/lab/${films[i]}.mp4`, { slug: ['eyes', 'birds', 'power'][i] });
    }
    for (const e of [-1, 1]) {
      s.box(wallTile('#d2ecdf'), 0.6, 4.4, 9, e * 13, 0, 0);
      for (let k = 0; k < 2; k++) s.hang(e * 12.6, 2.4, -2.3 + k * 4.5, (-e * Math.PI) / 2, 3.9, 3, boards.next(C.pool.art), { color: NEON[k + 2] });
    }
    // paint
    s.box(matt('#fff8f0'), 8, 3.6, 0.4, 0, 0, 7);
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 230;
    const c = cv.getContext('2d');
    c.fillStyle = '#fff8f0';
    c.fillRect(0, 0, 512, 230);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    s.put(new THREE.Mesh(new THREE.PlaneGeometry(7.8, 3.5), keep(new THREE.MeshBasicMaterial({ map: tex }))), 0, 1.8, 6.78, Math.PI);
    let col = 0;
    const paint = [];
    for (let i = 0; i < 6; i++) B.cyl(matt(['#ff4f9e', '#22b8d0', '#ffb02e', '#7a4bd0', '#4fae5c', '#2b2230'][i]), 0.24, 0.24, 0.5, -2.4 + i * 0.9, 0, 6, s.F, 10);
    s.act(0, 0, 5.2, { kind: 'call', verb: 'Throw paint at', label: 'the wall', r: 3.4, fn: (P) => {
      const lx = (P.x - s.x) * s.c - (P.z - s.z) * s.s;
      const px = 256 - (lx / 7.8) * 512 + (Math.random() - 0.5) * 90;
      const py = 60 + Math.random() * 110;
      c.fillStyle = ['#ff4f9e', '#22b8d0', '#ffb02e', '#7a4bd0', '#4fae5c', '#2b2230'][col++ % 6];
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * TAU;
        const q = Math.random() ** 2 * 62;
        c.beginPath();
        c.arc(px + Math.cos(a) * q, py + Math.sin(a) * q, (i ? 11 : 27) * (1 - q / 80), 0, TAU);
        c.fill();
      }
      c.fillRect(px - 3, py, 6, 30 + Math.random() * 60);
      tex.needsUpdate = true;
      C.sfx('splash');
      C.pose('wave', 0.8);
      paint.push(1);
    } });
    sign(B, text('Paint this wall', { fg: '#ff8ec4' }), 0.7, 0, 4.1, 6.75, s.F, { yaw: Math.PI });
  }

  // ====================== AI ======================
  {
    const [x, z] = NODES.ai;
    const s = new Site(C, x, z, 0, NODE_Y.ai + 0.34);
    B.cyl(stone('#dccfff'), 3.4, 3, 1, 0, 0, 0, s.F, 6);
    s.post(3.2, 0, 0, 1, 0);
    const core = new THREE.Group();
    core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 1), glowing('#a56bff', 1.3)), new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), keep(new THREE.MeshBasicMaterial({ color: '#7ff3ff', wireframe: true }))));
    const rings = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(3.2 + i * 0.6, 0.06, 6, 60), glowing(NEON[i], 1.5));
      core.add(m);
      return m;
    });
    s.put(core, 0, 5.4, 0);
    C.each((t) => rings.forEach((m, i) => m.rotation.set(t * (0.4 + i * 0.13), t * 0.3 * (i - 1), i)));
    holo.push([core, core.position.y, 0.3]);
  }
  {
    // the AI Lab: a glass dome on a stone drum
    const s = C.claim([300, -365], 17, 'ai');
    B.cyl(wallTile('#dccfff'), 12, 12, 4.4, 0, 0, 0, s.F, 36);
    B.cyl(stone('#ffc9b4'), 12.8, 12.8, 0.4, 0, 4.4, 0, s.F, 36);
    B.cyl(neon('#22e0ee'), 12.85, 12.85, 0.12, 0, 4.3, 0, s.F, 36, true);
    B.ball(tint(M.tower, '#d9f4ff', 1.3), 11, 0, 4.8, 0, s.F, true, 0.85);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      let p = null;
      for (let k = 0; k <= 7; k++) {
        const b = (k / 7) * (Math.PI / 2);
        const n = [Math.sin(a) * Math.cos(b) * 11.1, 4.8 + Math.sin(b) * 9.45, Math.cos(a) * Math.cos(b) * 11.1];
        if (p) B.bar(i % 3 ? metal('#d8a54a') : neon('#a56bff'), p, n, i % 3 ? 0.13 : 0.08, s.F);
        p = n;
      }
      if (i) rosePart(B, 'jharokha', Math.sin(a) * 12, 1, Math.cos(a) * 12, a, 0.7, s.F);
    }
    rosePart(B, 'cupola', 0, 14.2, 0, 0, 2, s.F);
    s.post(12, 0, 0, 13, 0);
    B.box(matt('#1d1430'), 4.4, 4, 1.4, 0, 0, 12, s.F);
    B.box(neon('#22e0ee'), 3, 3.1, 0.1, 0, 0.1, 12.7, s.F);
    sign(B, text('AI Lab', { fg: '#7ff3ff' }), 1.5, 0, 5.4, 12.9, s.F);
    s.act(0, 0, 14, { kind: 'enter', room: 'ai', verb: 'Go into', label: 'the AI Lab', r: 2.6 });
  }
  {
    const s = C.claim([410, -330], 15, 'ai');
    haveli(s, 17, 12.5, 3, { key: 'ai', name: 'Agent Studio', light: '#a56bff', pics: pics('ai'), roof: (q, w, d) => {
      cafe(q, w, d, { name: 'Robot Café', cols: ['#a56bff', '#22e0ee', '#ff4f9e'], menu: 'a robot-poured latte' });
      // the robot that pours
      const bot = new THREE.Group();
      const wm = solid('#f4f1ff', { metalness: 0.2, roughness: 0.3 });
      bot.add(M3(new THREE.CapsuleGeometry(0.36, 0.6, 6, 14).translate(0, 0.9, 0), wm), M3(new THREE.SphereGeometry(0.34, 18, 14).translate(0, 1.72, 0), wm), new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.1).translate(0, 1.75, 0.29), glowing('#22e0ee', 1.6)));
      const arm = M3(new THREE.CapsuleGeometry(0.08, 0.6, 4, 8).translate(0, -0.3, 0), wm);
      arm.position.set(0.48, 1.3, 0.1);
      bot.add(arm);
      q.put(bot, -w * 0.18 + 1.6, 0, -d / 2 + 1.5);
      C.each((t) => ((arm.rotation.x = -1.2 + Math.sin(t * 2) * 0.5), (bot.rotation.y = q.yaw + Math.sin(t * 0.7) * 0.4)));
    } });
  }
  {
    // the drone pad: fly over the district and back
    const s = C.claim([330, -270], 10, 'ai', [440, -262]);
    B.cyl(matt('#2a1838'), 4.6, 4.6, 0.3, 0, 0, 0, s.F, 32);
    for (const R of [4.4, 2.6]) B.put(neon('#22e0ee'), new THREE.RingGeometry(R - 0.12, R, 40).rotateX(-Math.PI / 2).translate(0, 0.32, 0), s.F);
    addFloor(s.x, s.z, 9, 9, s.yaw, (a, b) => (a * a + b * b < 21 ? s.y + 0.3 : null));
    const dr = new THREE.Group();
    dr.add(M3(new THREE.BoxGeometry(1.5, 0.35, 2), solid('#3a2a5a')), new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.06).translate(0, 0, 1.02), glowing('#ff4f9e', 2)));
    const props = [];
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      dr.add(M3(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6).rotateZ(Math.PI / 2).rotateY(a * b * 0.7).translate(a * 0.9, 0.1, b * 1), solid('#6d5a86')));
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.03, 20).translate(0, 0, 0), keep(new THREE.MeshBasicMaterial({ color: '#7ff3ff', transparent: true, opacity: 0.35, depthWrite: false })));
      p.position.set(a * 1.45, 0.3, b * 1.45);
      props.push(p);
      dr.add(p);
    }
    s.put(dr, 0, 0.75, 0);
    const [hx, hz] = NODES.ai;
    let flying = false;
    s.act(0, 0.3, 2, { kind: 'call', verb: 'Fly', label: 'the drone', r: 2.8, fn: () => {
      flying = true;
      C.play({ dur: 26, pose: 'sit', free: true, path: (u, o) => {
        const a = u * TAU + Math.atan2(s.x - hx, s.z - hz);
        const R = Math.hypot(s.x - hx, s.z - hz) + Math.sin(u * Math.PI) * 70;
        o.set(hx + Math.sin(a) * R, s.y + 1 + Math.sin(u * Math.PI) ** 0.7 * 62, hz + Math.cos(a) * R);
        dr.position.copy(o).setY(o.y - 0.05);
        dr.rotation.set(0.18, a + Math.PI / 2, 0.1);
        o.y += 0.2 - 0.46;
      }, end: () => {
        flying = false;
        s.put(dr, 0, 0.75, 0);
      } });
    } });
    C.each((t) => props.forEach((p) => (p.material.opacity = flying ? 0.45 : 0.2 + Math.sin(t * 3) * 0.05)));
  }

  // ====================== Films ======================
  {
    const [x, z] = NODES.films;
    const s = new Site(C, x, z, 0, NODE_Y.films + 0.34);
    // a clapperboard the size of a house
    B.box(matt('#221733'), 6, 3.8, 0.7, 0, 1.4, 0, s.F);
    B.box(metal('#4b3a55'), 0.4, 1.4, 0.4, -2, 0, 0, s.F);
    B.box(metal('#4b3a55'), 0.4, 1.4, 0.4, 2, 0, 0, s.F);
    const clap = new THREE.Group();
    for (let i = 0; i < 6; i++) clap.add(M3(new THREE.BoxGeometry(1.02, 0.7, 0.72).translate(0.5 + i, 0.35, 0), solid(i % 2 ? '#221733' : '#fff8ea')));
    s.put(clap, -3, 5.2, 0);
    clap.position.copy(new THREE.Vector3(s.at(-3, 0)[0], s.y + 5.2, s.at(-3, 0)[1]));
    C.each((t) => (clap.rotation.z = Math.max(0, Math.sin(t * 0.9)) ** 6 * 0.5));
    for (const e of [1, -1]) sign(B, text('Films', { fg: '#ffe9c4' }), 2, 0, 3.4, e * 0.4, s.F, { yaw: e > 0 ? 0 : Math.PI });
    s.block(6, 0.8, 0, 0, 6, 0);
  }
  {
    // the cinema: walk in, sit down, three films
    const s = C.claim([495, 95], 19, 'films');
    const W = 26;
    const D = 18;
    s.slab(matt('#3a2444'), W, D, 0, 0.12, 0, 0.6);
    const wm = wallTile('#c4ece0');
    s.wall(wm, -W / 2, D / 2, W / 2, D / 2, 0.12, 8, [[W / 2 - 3, W / 2 + 3, 3.4]]);
    s.wall(wm, -W / 2, -D / 2, W / 2, -D / 2, 0.12, 8, []);
    for (const e of [-1, 1]) s.wall(wm, (e * W) / 2, -D / 2, (e * W) / 2, D / 2, 0.12, 8, []);
    s.slab(stone('#ffc9b4'), W + 1.4, D + 1.4, 0, 8.6, 0, 0.5);
    B.box(neon('#ff4f9e'), W + 1.5, 0.16, D + 1.5, 0, 8.2, 0, s.F);
    for (const e of [-1, 1]) for (const f of [-1, 1]) rosePart(B, 'chhatri', e * (W / 2 - 1.4), 8.6, f * (D / 2 - 1.4), 0, 0.8, s.F);
    // marquee
    B.box(matt('#221733'), 12, 2.6, 1.6, 0, 3.9, D / 2 + 0.9, s.F);
    for (let i = 0; i < 13; i++) B.ball(neon(i % 2 ? '#ffb02e' : '#ff4f9e'), 0.13, -6 + i, 3.85, D / 2 + 1.72, s.F);
    sign(B, text('Now showing: Vibhor’s films', { fg: '#ffe9c4' }), 1.3, 0, 5.2, D / 2 + 1.74, s.F, { max: 11 });
    // (three screens inside: ahead, left and right)
    screen(s, 0, 4.1, -D / 2 + 0.6, 0, 9.4, 5.3, 'assets/vid/hero/houseparty.mp4', { slug: 'houseparty' });
    screen(s, -W / 2 + 0.6, 3.6, -1, Math.PI / 2, 6.4, 3.6, 'assets/vid/ai/dance-of-the-creator.mp4', { slug: 'ai-works', label: 'Dance of the creator' });
    screen(s, W / 2 - 0.6, 3.6, -1, -Math.PI / 2, 6.4, 3.6, 'assets/vid/ai/where-did-all-the-time-go.mp4', { slug: 'ai-works', label: 'Where did all the time go' });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) {
      const X = (k - 2.5) * 1.7;
      const Z = -0.5 + i * 2.3;
      s.box(matt('#d3203f'), 1.2, 0.5, 0.8, X, 0.12, Z, { top: false });
      B.box(matt('#b01835'), 1.2, 0.9, 0.2, X, 0.5, Z + 0.45, s.F);
      if ((i * 6 + k) % 4 === 1) s.npc(X, 0.12, Z, Math.PI, 'sit', { chair: true });
      else if ((i + k) % 3 === 0) s.seat(X, 0.12, Z, Math.PI, 0.5);
    }
    for (const e of [-1, 1]) s.hang(e * 9.4, 3.6, D / 2 + 0.35, 0, 4.6, 5.6, boards.next(C.pool.films), { color: '#ffb02e' });
    s.act(W / 2 - 3, 0.12, D / 2 - 2.4, { kind: 'food', verb: 'Grab', label: 'some popcorn', r: 1.9 });
    B.box(matt('#e0432f'), 2, 1.1, 1, W / 2 - 2, 0.12, D / 2 - 1.2, s.F);
    B.cyl(matt('#fff1dc'), 0.3, 0.4, 0.6, W / 2 - 2, 1.2, D / 2 - 1.2, s.F, 10);
  }
  {
    // drive-in: bring a car
    const s = C.claim([395, 190], 17, 'films');
    for (const e of [-1, 1]) B.box(metal('#4b3a55'), 0.6, 5, 0.6, e * 6, 0, -12.6, s.F);
    s.block(14, 1.2, 0, 0, 14, -12.6);
    B.box(matt('#221733'), 15.4, 8.8, 0.5, 0, 3.6, -12.7, s.F);
    screen(s, 0, 8, -12.2, 0, 14, 7.8, 'assets/vid/hero/houseparty.mp4');
    B.box(matt('#6d6470'), 26, 0.08, 20, 0, 0.0, 1, s.F);
    for (let i = -3; i <= 3; i++) B.box(neon('#22e0ee'), 0.1, 0.05, 5, i * 3.6, 0.07, 3, s.F);
    C.parked.push([...s.at(-5.4, 3), s.yaw + Math.PI], [...s.at(1.8, 3), s.yaw + Math.PI]);
    sign(B, text('Drive-in', { fg: '#ff8ec4' }), 1.6, 0, 13.2, -12.3, s.F);
    s.act(0, 0, -7, { kind: 'project', slug: 'houseparty', verb: 'About', label: 'Houseparty', r: 3.4 });
  }
  {
    // stop motion: clay on a table, one frame at a time
    const s = C.claim([505, 185], 15, 'films');
    haveli(s, 17, 12.5, 2, { key: 'films', name: 'Modern Junkyard', light: '#ffb02e', pics: pics('films'), roof: (q, w, d) => cafe(q, w, d, { name: 'Wrap Party', cols: ['#ffb02e', '#ff4f9e', '#4fc4c0'], menu: 'a cutting chai' }), room: (q, i, y) => {
      if (i) return;
      q.box(matt('#a8623c'), 3.4, 0.9, 1.6, 0, y, -0.4);
      const set = new THREE.Group();
      const body = [];
      for (let k = 0; k < 4; k++) {
        const m = M3(k % 2 ? new THREE.SphereGeometry(0.2, 14, 10) : new THREE.CapsuleGeometry(0.13, 0.26, 4, 10), solid(['#e0432f', '#4f9a33', '#ffb52e', '#8d4bb0'][k]));
        m.position.set(-1 + k * 0.65, 1.15, 0);
        set.add(m);
        body.push(m);
      }
      q.put(set, 0, y, -0.4);
      let fr = 0;
      q.act(0, y, 1.2, { kind: 'call', verb: 'Shoot', label: 'one frame of clay', r: 2.2, fn: () => {
        fr++;
        body.forEach((m, k) => (m.position.y = 1.15 + Math.abs(Math.sin(fr * 0.5 + k)) * 0.4) && (m.rotation.z = Math.sin(fr * 0.7 + k) * 0.6) && m.scale.setScalar(0.85 + Math.abs(Math.cos(fr * 0.4 + k)) * 0.4));
        C.sfx('camera');
        C.toast(`<b>🎞️ Frame ${fr}.</b> ${fr % 12 ? `${12 - (fr % 12)} more for one second of film.` : 'That’s a whole second of film!'}`, 1500);
      } });
    } });
    const q = C.claim([470, 215], 11, 'films');
    haveli(q, 13, 11.5, 1, { key: 'films', name: 'The Playhouse', light: '#ff4f9e', rise: 4.6, room: (a, i, y) => {
      a.act(0, y, -3, { kind: 'enter', room: 'fun', verb: 'Go into', label: 'the Playhouse', r: 2.5 });
      a.B.box(neon('#ff8ec4'), 2.2, 2.9, 0.1, 0, y, -5.4, a.F);
    } });
  }

  // ====================== Social ======================
  {
    const [x, z] = NODES.social;
    const s = new Site(C, x, z, 0, NODE_Y.social + 0.34);
    // a tower of hearts and notifications
    B.cyl(metal('#d8a54a'), 0.4, 0.2, 9, 0, 0, 0, s.F, 10);
    s.post(0.6, 0, 0, 9, 0);
    const heart = new THREE.Shape();
    heart.moveTo(0, -1);
    heart.bezierCurveTo(-1.7, 0.1, -1.2, 1.4, -0.45, 1.2);
    heart.bezierCurveTo(-0.15, 1.1, 0, 0.8, 0, 0.7);
    heart.bezierCurveTo(0, 0.8, 0.15, 1.1, 0.45, 1.2);
    heart.bezierCurveTo(1.2, 1.4, 1.7, 0.1, 0, -1);
    const hg = new THREE.ExtrudeGeometry(heart, { depth: 0.4, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -0.2);
    for (let i = 0; i < 5; i++) {
      const m = M3(hg, i % 2 ? glowing('#ff4f7e', 1.2) : solid('#ff7eb0'));
      m.scale.setScalar(i ? 0.9 : 2);
      hologram(m, s, i ? Math.sin(i * 1.57) * 3 : 0, i ? 3 + i * 0.9 : 10.6, i ? Math.cos(i * 1.57) * 3 : 0, i ? 1 : 0.5);
    }
  }
  {
    // the big wheel: twelve cabins, get on at the bottom
    const s = C.claim([165, 300], 22, 'social');
    const R = 17;
    const cy = R + 2.4;
    const W = new THREE.Group();
    const wm = solid('#ffd9c8', { metalness: 0.4 });
    for (const e of [-1, 1]) {
      W.add(M3(new THREE.TorusGeometry(R, 0.22, 8, 72).translate(0, 0, e * 1.3), wm), new THREE.Mesh(new THREE.TorusGeometry(R - 0.5, 0.09, 6, 72).translate(0, 0, e * 1.45), glowing(e > 0 ? '#ff4f9e' : '#22e0ee')));
      for (let i = 0; i < 12; i++) W.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, R, 5).translate(0, R / 2, 0).rotateZ((i / 12) * TAU).translate(0, 0, e * 1.3), i % 2 ? wm : glowing('#ffb02e', 1.1)));
    }
    W.add(M3(new THREE.CylinderGeometry(1, 1, 3.6, 20).rotateX(Math.PI / 2), solid('#d8a54a', { metalness: 0.8, roughness: 0.3 })));
    s.put(weld(W), 0, cy, 0);
    for (const e of [-1, 1]) for (const f of [-1, 1]) {
      B.bar(stone('#c67865'), [f * 7.5, 0, e * 2.6], [0, cy, e * 2.2], 0.4, s.F, 8);
      s.post(0.5, f * 7.5, 0, 3, e * 2.6);
    }
    const cabins = [];
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Group();
      const m = solid(['#ff7eb0', '#4fc4c0', '#ffd34d', '#a56bff'][i % 4]);
      c.add(M3(new THREE.CylinderGeometry(1, 0.8, 0.9, 12).translate(0, -1.9, 0), m), M3(new THREE.ConeGeometry(1.25, 0.7, 12).translate(0, -0.1, 0), m));
      for (let k = 0; k < 4; k++) c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 5).translate(Math.cos(k * 1.57 + 0.78) * 0.9, -0.95, Math.sin(k * 1.57 + 0.78) * 0.9), wm));
      scene.add(weld(c));
      cabins.push(c);
    }
    let ang = 0;
    let riding = -1;
    const at = (i, o) => {
      const a = ang + (i / 12) * TAU;
      const [X, Z] = s.at(Math.sin(a) * R, 0);
      return o.set(X, s.y + cy - Math.cos(a) * R + 1.6, Z);
    };
    C.each((t, dt) => {
      ang += dt * (riding >= 0 ? 0.2 : 0.12);
      W.rotation.set(0, s.yaw, 0);
      W.rotateZ(ang);
      cabins.forEach((c, i) => (at(i, c.position), (c.rotation.y = s.yaw)));
    });
    s.box(stone('#f3cdb8'), 5, 0.3, 4, 0, 0, 4.6);
    s.act(0, 0.3, 4.4, { kind: 'call', verb: 'Ride', label: 'the big wheel', r: 3, fn: () => {
      let b = 0;
      let bd = 9;
      for (let i = 0; i < 12; i++) {
        const a = Math.abs(Math.atan2(Math.sin(ang + (i / 12) * TAU), Math.cos(ang + (i / 12) * TAU)));
        if (a < bd) (bd = a), (b = i);
      }
      riding = b;
      C.play({ dur: TAU / 0.2, pose: 'sit', free: true, path: (u, o) => at(b, o).setY(o.y - 1.6 - 0.46 + 0.2), end: () => (riding = -1), out: s.at(0, 6) });
    } });
    sign(B, text('The Feed', { fg: '#ff8ec4' }), 1.5, 0, 3.5, 5.2, s.F);
    s.npc(3, 0, 5.8, 0.3, 'wave', { role: 'Wheel keeper', lines: ['Best scroll in town: up, over and down.'] });
  }
  {
    // the fair: rings to toss, balloons to burst, sweets
    const s = C.claim([268, 222], 16, 'social');
    const stall = (X, Z, yaw, name, c) => {
      const q = s.sub(X, 0, Z, yaw);
      q.box(matt(c), 5, 1, 0.9, 0, 0, 1);
      B.box(matt('#fff1dc'), 5.2, 0.08, 1.1, 0, 1, 1, q.F);
      B.box(wallTile('#ffc6bd'), 5, 3.6, 0.3, 0, 0, -2, q.F);
      q.block(5, 0.3, 0, 0, 3.6, -2);
      for (let i = 0; i < 6; i++) B.box(matt(i % 2 ? c : '#fff8ea'), 0.9, 0.1, 3.8, -2.25 + i * 0.9, 3.4, -0.3, q.F);
      B.box(neon(c), 5.4, 0.07, 0.07, 0, 3.36, 1.66, q.F);
      sign(B, text(name, { fg: '#ffffff', bg: '#2a1838' }), 0.75, 0, 4.05, 1.4, q.F, { max: 5.2 });
      q.npc(1.8, 0, 0, 0, 'wave', { role: 'Stall keeper', lines: ['Three tries, no charge!'] });
      return q;
    };
    const a = stall(-8, -4, 0.5, 'Ring toss', '#ff4f9e');
    const pegs = [];
    for (let i = 0; i < 5; i++) {
      const p = M3(new THREE.CylinderGeometry(0.06, 0.1, 0.8, 8), solid(NEON[i]));
      a.put(p, -1.8 + i * 0.9, 1.3, -1.2);
      pegs.push(p);
      B.box(matt('#fff1dc'), 0.7, 0.9, 0.6, -1.8 + i * 0.9, 0, -1.2, a.F);
    }
    let won = 0;
    a.act(0, 0, 2.4, { kind: 'call', verb: 'Toss', label: 'a ring', r: 2, fn: () => {
      const k = Math.floor(Math.random() * 5);
      const hit = Math.random() < 0.55;
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 20).rotateX(Math.PI / 2), glowing('#ffd45e'));
      const [x0, z0] = a.at(0, 1.8);
      const P = pegs[k].position;
      scene.add(m);
      let u = 0;
      const off = hit ? 0 : 0.45;
      C.pose('wave', 0.6);
      C.each((t, dt) => {
        if (u >= 1) return;
        u = Math.min(1, u + dt * 1.6);
        m.position.set(x0 + (P.x + off - x0) * u, s.y + 1.5 + Math.sin(u * Math.PI) * 1.1 - u * 0.4, z0 + (P.z - z0) * u);
        if (u === 1) {
          C.sfx(hit ? 'chime' : 'thud');
          if (hit) (won++, C.confetti(P.x, P.z, '#ffd45e', 20));
          C.toast(hit ? `<b>🎯 On the peg!</b> That’s ${won}.` : '<b>So close.</b> Go again.', 1500);
          setTimeout(() => scene.remove(m), 1400);
        }
      });
    } });
    const b = stall(2, -8, 0, 'Balloons', '#22b8d0');
    const bal = [];
    for (let i = 0; i < 12; i++) {
      const m = M3(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.2, 1), solid(NEON[i % 5], { roughness: 0.25 }));
      b.put(m, -1.9 + (i % 6) * 0.76, 1.75 + Math.floor(i / 6) * 0.85, -1.6);
      bal.push(m);
    }
    b.act(0, 0, 2.4, { kind: 'call', verb: 'Burst', label: 'a balloon', r: 2, fn: () => {
      const up = bal.filter((m) => m.visible);
      const m = up[Math.floor(Math.random() * up.length)];
      if (m) {
        m.visible = false;
        C.sfx('pop');
        C.confetti(m.position.x, m.position.z, '#22e0ee', 14, m.position.y);
      }
      if (up.length <= 1) (C.toast('<b>🎈 Every last one!</b>'), setTimeout(() => bal.forEach((q) => (q.visible = true)), 2500));
    } });
    const c = stall(11, -3, -0.6, 'Kulfi & jalebi', '#ffb02e');
    c.act(0, 0, 2.4, { kind: 'food', verb: 'Try', label: 'a malai kulfi', r: 2 });
    for (let i = 0; i < 4; i++) s.table(-6 + i * 4, 0, 6, { umbrella: ['#ff7eb0', '#ffd34d', '#4fc4c0', '#a56bff'][i] });
    s.stringLights(-12, 5.6, -8, 12, 5.6, 9);
    s.stringLights(12, 5.6, -8, -12, 5.6, 9, 1, '#ff9ac4');
    for (const [X, Z] of [[-12, -8], [12, 9], [12, -8], [-12, 9]]) (B.box(metal('#4b3a55'), 0.2, 5.8, 0.2, X, 0, Z, s.F), s.post(0.2, X, 0, 5, Z));
  }
  {
    const s = C.claim([288, 285], 15, 'social');
    haveli(s, 17, 12.5, 2, { key: 'social', name: 'Social House', light: '#ff4f9e', pics: pics('social'), roof: (q, w, d) => cafe(q, w, d, { name: 'Story Time Café', cols: ['#ff4f9e', '#ffd34d', '#ffffff'], menu: 'a rose sherbet' }) });
    // phones as tall as houses
    const p = C.claim([140, 240], 10, 'social');
    for (let i = 0; i < 3; i++) {
      const q = p.sub((i - 1) * 6.4, 0, i === 1 ? -2 : 0, -(i - 1) * 0.35);
      q.box(matt('#1d1430'), 4, 7.6, 0.6, 0, 0, 0);
      B.box(neon(NEON[i]), 4.16, 0.1, 0.7, 0, 7.6, 0, q.F);
      q.hang(0, 3.9, 0.36, 0, 3.6, 6.6, boards.next(C.pool.social, true), { frame: null });
    }
  }

  // ====================== the sea front ======================
  {
    // the lighthouse: a stair winds up the outside of it
    const px = 330;
    const s = C.claim([px, coastZ(px) - 22], 9, 'cs');
    s.done = true;
    const R = 3.2;
    const wide = 1.9;
    const H = 26;
    const turns = 4;
    const pitch = H / turns;
    B.cyl(wallTile('#ffffff'), R + 0.1, R - 0.1, H + 0.2, 0, 0, 0, s.F, 28);
    for (let i = 0; i < 3; i++) B.cyl(matt('#ff5f8a'), R + 0.14, R + 0.1, 2.6, 0, 4 + i * 8, 0, s.F, 28, true);
    s.post(R, 0, 0, H + 0.1, 0);
    const [ax, az] = s.at(0, 0);
    addFloor(ax, az, (R + wide) * 2 + 0.4, (R + wide) * 2 + 0.4, s.yaw, (lx, lz, most) => {
      const q = Math.hypot(lx, lz);
      if (q < R - 0.2 || q > R + wide + 0.1) return null;
      let a = Math.atan2(lx, lz) / TAU;
      if (a < 0) a += 1;
      let best = null;
      for (let k = 0; k < turns; k++) {
        const y = s.y + (a + k) * pitch;
        if (y <= most) best = y;
      }
      return best;
    });
    const steps = turns * 34;
    for (let i = 0; i < steps; i++) {
      const a = (i / 34) * TAU;
      const q = s.sub(Math.sin(a) * (R + wide / 2), (i / steps) * H, Math.cos(a) * (R + wide / 2), a);
      B.box(stone('#e6a594'), 1.02, 0.34, wide, 0, -0.3, 0, q.F);
      if (i % 2 === 0) {
        B.box(metal('#5e463f'), 0.07, 1, 0.07, 0, 0, wide / 2 - 0.08, q.F);
        if (i > 3) q.block(1.9, 0.14, 0, -0.2, 1, wide / 2 - 0.05);
      }
      B.box(i % 2 ? metal('#7a5a4c') : neon('#22e0ee'), 1.02, 0.08, 0.08, 0, 0.98, wide / 2 - 0.08, q.F);
    }
    // the top: a ring to walk round, the lamp room in the middle
    addFloor(ax, az, 14, 14, s.yaw, (lx, lz) => {
      const q = Math.hypot(lx, lz);
      const a = Math.atan2(lx, lz);
      return q > 6.6 || (q > R - 0.1 && q < R + wide + 0.15 && a < 0 && a > -1.15) ? null : s.y + H;
    });
    const ring = new THREE.RingGeometry(R + wide + 0.1, 6.6, 48, 1).rotateX(-Math.PI / 2).translate(0, H, 0);
    B.put(stone('#ffd9c8'), ring, s.F, false);
    B.put(stone('#ffd9c8'), new THREE.RingGeometry(R - 0.3, R + wide + 0.1, 40, 1, -Math.PI / 2, TAU - 1.15).rotateX(-Math.PI / 2).translate(0, H, 0), s.F, false);
    B.cyl(stone('#e6a594'), 5.1, 6.6, 0.6, 0, H - 0.62, 0, s.F, 40, true);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const b = ((i + 1) / 24) * TAU;
      s.rail(Math.sin(a) * 6.4, Math.cos(a) * 6.4, Math.sin(b) * 6.4, Math.cos(b) * 6.4, H, { light: '#22e0ee' });
    }
    B.cyl(glass('#dff6ff'), 1.9, 1.9, 2.8, 0, H, 0, s.F, 16, true);
    s.post(1.9, 0, H, H + 3, 0);
    B.cyl(neon('#ffe2a0'), 0.6, 0.6, 1.5, 0, H + 0.6, 0, s.F, 14);
    rosePart(B, 'cupola', 0, H + 2.8, 0, 0, 2.6, s.F);
    C.lamp = [s.at(-4.6, -3)[0], s.y + H + 0.02, s.at(-4.6, -3)[1]];
    s.act(4.6, H, 3, { kind: 'scope', verb: 'Look through', label: 'the telescope', r: 2.4 });
    sign(B, text('Lighthouse', { fg: '#ffe9c4', bg: '#2a1838' }), 0.8, 0, 3.6, R + wide + 0.6, s.F);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(5, 90, 20, 1, true).translate(0, -45, 0).rotateX(-Math.PI / 2 + 0.06), keep(new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })));
    s.put(beam, 0, H + 1.4, 0);
    C.each((t, dt, P) => ((beam.rotation.y = t * 0.5), (beam.material.opacity = P.night * 0.1), (beam.visible = P.night > 0.2)));
  }
  {
    // the pier, with boats, and the promenade's sun beds
    const px = 205;
    const z0 = coastZ(px) - 14;
    const s = new Site(C, px, z0, 0, 0.3);
    C.claims.push({ x: px, z: z0 + 10, r: 12, done: true });
    s.slab(matt('#a8745a'), 7, 72, 0, 0.3, 34, 0.4);
    // a ramp up on to it from the promenade
    B.box(stone('#eab39c'), 7, 0.4, 7, 0, 0.02, -5.4, new THREE.Matrix4().multiplyMatrices(s.F, new THREE.Matrix4().makeRotationX(-0.09).setPosition(0, -0.32, -0.1)));
    addFloor(...s.at(0, -5.4), 7, 7, 0, (lx, lz) => s.y - 0.36 + 0.66 * Math.min(1, (lz + 3.5) / 6.6));
    for (let i = 0; i < 9; i++) for (const e of [-1, 1]) (B.cyl(matt('#7d5a45'), 0.24, 0.24, 6, e * 3, -5.4, 4 + i * 8, s.F, 8), B.cyl(neon('#22e0ee'), 0.26, 0.26, 0.08, e * 3, -0.3, 4 + i * 8, s.F, 8));
    for (const e of [-1, 1]) s.rail(e * 3.4, 10, e * 3.4, 62, 0.3, { light: '#22e0ee' });
    s.slab(matt('#b8836a'), 16, 13, 0, 0.3, 76, 0.4);
    rosePart(B, 'pavilion', 0, 0.3, 77, 0, 0.62, s.F);
    for (const [a, b] of [[-3, 74.6], [3, 74.6], [-3, 79.6], [3, 79.6]]) s.post(0.35, a, 0, 4, b);
    s.act(0, 0.3, 80.5, { kind: 'call', verb: 'Dive', label: 'into the sea', r: 2, fn: () => C.leap() });
    s.act(6, 0.3, 76, { kind: 'scope', verb: 'Look through', label: 'the telescope', r: 2 });
    for (let i = 0; i < 3; i++) s.hang((i - 1) * 0.001 + 4.2, 3, 16 + i * 15, -Math.PI / 2, 4.4, 2.8, null, { color: NEON[i] });
    for (let i = 0; i < 26; i++) {
      const X = -430 + i * 33;
      const Z = coastZ(X) - 11;
      if (!C.open(X, Z, 3)) continue;
      const q = new Site(C, X, Z, 0);
      const c = ['#ff7eb0', '#4fc4c0', '#ffd34d', '#a56bff'][i % 4];
      B.box(matt(c), 0.9, 0.18, 2.1, -1.1, 0.3, 0, q.F);
      B.box(matt(c), 0.9, 0.18, 2.1, 1.1, 0.3, 0, q.F);
      B.cyl(metal('#fff1e2'), 0.05, 0.05, 2.7, 0, 0, -0.4, q.F, 6);
      B.cyl(matt(c), 1.9, 0.06, 0.65, 0, 2.3, -0.4, q.F, 10, true);
      q.seat(1.1, 0, 0.3, 0, 0.5);
      if (i % 3 === 0) q.npc(-1.1, 0.02, 0.2, 0, 'sit', { chair: true });
    }
  }
  {
    // Night Island: lanterns to send up, a ring of stones, the end of the southern highway
    const s = new Site(C, ISLE.x, ISLE.z + 14, 0);
    C.claims.push({ x: s.x, z: s.z, r: 15, done: true });
    B.cyl(stone('#c67865'), 1.6, 1.8, 0.5, 0, 0, 0, s.F, 14);
    for (let i = 0; i < 4; i++) B.put(neon(i % 2 ? '#ff8a2e' : '#ffd23e'), new THREE.ConeGeometry(0.5 - i * 0.08, 1.4 + i * 0.4, 6).translate(Math.cos(i * 1.6) * 0.4, 1.2, Math.sin(i * 1.6) * 0.4), s.F);
    s.post(1.6, 0, 0, 1, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      s.bench(Math.sin(a) * 5.4, Math.cos(a) * 5.4, a + Math.PI);
    }
    s.npc(0, 0, -5.4, 0, 'sit', { chair: true, h: 0.5, lines: ['Wait for dark. Then send one up.'] });
    s.act(7.5, 0, 0, { kind: 'call', verb: 'Send up', label: 'a sky lantern', r: 3, fn: (P) => C.lantern(P.x, P.y + 1.6, P.z) });
    for (let i = 0; i < 6; i++) {
      B.cyl(neon('#ffb648'), 0.24, 0.3, 0.6, 7.5 + (i % 3) * 0.8, 0.1, -0.6 + Math.floor(i / 3) * 0.9, s.F, 6);
    }
    s.hang(-10, 3.4, 2, 1.2, 6, 3.6, null, { color: '#ffb02e' });
  }

  // ====================== the open country ======================
  {
    // the viewpoint on the hill, the city laid out below
    const [x, z] = NODES.hilltop;
    const s = new Site(C, x, z, 0.75, NODE_Y.hilltop + 0.34);
    rosePart(B, 'pavilion', 0, 0, 0, 0, 0.72, s.F);
    for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) s.post(0.4, a, 0, 5, b);
    B.bar(metal('#4b3a55'), [0, 0, 5.4], [0, 1.25, 5.4], 0.06, s.F);
    B.bar(metal('#d8a54a'), [0, 1.2, 5], [0, 1.55, 6], 0.1, s.F);
    s.act(0, 0, 4.6, { kind: 'scope', verb: 'Look through', label: 'the telescope', r: 2.4 });
    s.bench(-5, 3, 0);
    s.bench(5, 3, 0);
    s.npc(-5, 0, 3.1, 0, 'sit', { chair: true, h: 0.5, lines: ['Nine districts. You can point at a whole career from here.'] });
  }
  {
    // the stunt park: ramps to jump, a loop of banks
    const ramp = (x, z, yaw, w, L, h, c) => {
      const s = new Site(C, x, z, yaw);
      const g = new THREE.BufferGeometry();
      const a = w / 2;
      const b = L / 2;
      const v = [[-a, 0, -b], [a, 0, -b], [a, h, b], [-a, h, b], [-a, 0, b], [a, 0, b]].map(([p, q, t]) => [p, q - (q ? 0 : 0.6), t]);
      const f = [[0, 2, 1], [0, 3, 2], [0, 4, 3], [1, 2, 5], [3, 4, 5], [3, 5, 2]];
      g.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap((i) => v[i]), 3));
      g.computeVertexNormals();
      B.put(matt(c), g, s.F, false);
      for (const e of [-1, 1]) B.bar(neon('#22e0ee'), [e * a, 0.05, -b], [e * a, h + 0.05, b], 0.09, s.F);
      for (let i = 1; i < 4; i++) {
        const t = i / 4;
        B.bar(neon('#ffb02e'), [-a * 0.6, h * t + 0.05, -b + L * t], [0, h * t + 0.05 + h * 0.07, -b + L * (t + 0.07)], 0.06, s.F);
        B.bar(neon('#ffb02e'), [a * 0.6, h * t + 0.05, -b + L * t], [0, h * t + 0.05 + h * 0.07, -b + L * (t + 0.07)], 0.06, s.F);
      }
      addFloor(s.x, s.z, w, L, s.yaw, (lx, lz, most) => {
        const y = s.y + h * (lz / L + 0.5);
        return lz > b - 1.5 && most < y - 0.8 ? null : Math.min(y, most);
      });
      addWall(...s.at(0, b - 0.1), w, 0.2, s.yaw, s.y - 1, s.y + h - 0.7);
      C.ramps.push(s);
    };
    ramp(676, -292, 0.4, 9, 14, 3.4, '#ff7eb0');
    ramp(700, -236, -1.2, 9, 14, 3.2, '#4fc4c0');
    ramp(742, -300, 2.6, 9, 16, 4.6, '#ffd34d');
    ramp(655, -330, 1.6, 8, 12, 2.6, '#a56bff');
    const s = C.claim([606, -200], 11, 'dunes');
    haveli(s, 14, 12, 1, { key: 'art', name: 'Stunt garage', airy: true, light: '#22e0ee', roof: (q, w, d) => cafe(q, w, d, { name: 'Pit Stop', menu: 'a cold nimbu soda' }) });
    for (let i = 0; i < 3; i++) C.parkedBikes.push([...s.at(-4 + i * 2.4, 9), s.yaw, 'moto']);
    C.parkedDune.push([...s.at(5, 9.6), s.yaw]);
  }
  {
    // the farms: a windmill and a tea stall among the flowers
    const s = C.claim([660, 175], 9, 'farms');
    B.cyl(wallTile('#ffe2c4'), 3, 2, 11, 0, 0, 0, s.F, 14);
    s.post(2.9, 0, 0, 11, 0);
    rosePart(B, 'cupola', 0, 11, 0, 0, 2.2, s.F);
    const W = new THREE.Group();
    for (let i = 0; i < 6; i++) W.add(M3(new THREE.BoxGeometry(1.1, 6.4, 0.1).translate(0, 3.6, 0).rotateZ((i / 6) * TAU), solid(i % 2 ? '#ff7eb0' : '#fff1dc')));
    s.put(W, 0, 10, 2.6);
    C.each((t) => (W.rotation.set(0, s.yaw, 0), W.rotateZ(t * 0.5)));
    s.table(4.6, 0, 4, { umbrella: '#ffd34d' });
    s.act(4.6, 0, 5.6, { kind: 'food', verb: 'Try', label: 'a jaggery chai', r: 1.6 });
  }
  {
    // the woods: the T-rex, its nest, and a warning you should read
    const hx = -722;
    const hz = -335;
    const rex = makeRex();
    scene.add(rex.root);
    const p = rex.root.position.set(hx, ground(hx, hz), hz);
    const R = { mood: 'sleep', cool: 0, roar: 0, turn: 0 };
    const n = new Site(C, -742, -352, 0);
    for (let i = 0; i < 16; i++) B.bar(matt('#8f6549'), [Math.cos(i * 0.4) * 1.7, 0.1 + (i % 3) * 0.12, Math.sin(i * 0.4) * 1.7], [Math.cos(i * 0.4 + 0.9) * 1.7, 0.25, Math.sin(i * 0.4 + 0.9) * 1.7], 0.09, n.F);
    for (let i = 0; i < 3; i++) B.ball(matt('#f1ead6'), 0.42, Math.cos(i * 2.1) * 0.6, 0.4, Math.sin(i * 2.1) * 0.6, n.F, false, 1.3);
    n.act(0, 0, 0, { kind: 'egg', verb: 'Look at', label: 'the three big eggs', r: 2.6 });
    const g = new Site(C, -650, -298, 2.2);
    B.box(matt('#ffd23e'), 2.6, 1.3, 0.1, 0, 1.5, 0, g.F);
    B.box(matt('#7d5a45'), 0.16, 1.6, 0.16, 0, 0, -0.1, g.F);
    sign(B, text('⚠ T-REX', { fg: '#221733', glow: false }), 0.6, 0, 2.35, 0.07, g.F);
    sign(B, text('in the woods. Run.', { fg: '#221733', glow: false }), 0.36, 0, 1.85, 0.07, g.F);
    C.each((t, dt, P) => {
      const dx = P.x - p.x;
      const dz = P.z - p.z;
      const d = Math.hypot(dx, dz);
      const homeD = Math.hypot(P.x - hx, P.z - hz);
      rex.root.visible = d < 380 && !P.indoor;
      if (!rex.root.visible) return;
      R.cool -= dt;
      if (P.free && d < 26 && homeD < 80 && R.cool < 0 && R.mood !== 'chase' && (P.speed > 7 || d < 9 || R.mood === 'awake')) {
        R.mood = 'chase';
        R.roar = 1.3;
        C.sfx('roar');
        C.toast('<b>🦖 ROAR!</b> The T-rex wants you out of its woods. RUN!', 2600);
      }
      let sp = 0;
      if (R.roar > 0) R.roar -= dt;
      else if (R.mood === 'chase') {
        sp = P.driving ? 13 : 7.4;
        if (homeD > 105 || !P.free) {
          R.mood = 'home';
          R.cool = 8;
          C.find('rex');
        } else if (d < 3.4) {
          R.mood = 'home';
          R.cool = 12;
          C.sfx('chomp');
          C.shove(dx / d, dz / d);
          C.toast('<b>🦖 SHOVE!</b> The T-rex knocked you out of its woods.', 2600);
        }
      } else if (R.mood === 'home') {
        sp = 3.4;
        if (Math.hypot(hx - p.x, hz - p.z) < 3) (R.mood = 'sleep'), (R.cool = 4);
      }
      if (sp || R.roar > 0) {
        const w = R.mood === 'home' ? Math.atan2(hx - p.x, hz - p.z) : Math.atan2(dx, dz);
        R.turn += Math.atan2(Math.sin(w - R.turn), Math.cos(w - R.turn)) * Math.min(1, dt * 2.6);
        p.x += Math.sin(R.turn) * sp * dt;
        p.z += Math.cos(R.turn) * sp * dt;
      }
      p.y = ground(p.x, p.z);
      rex.root.rotation.y = R.turn;
      poseRex(rex, t, sp, R.roar > 0 ? 'roar' : R.mood === 'chase' ? 'chase' : R.mood === 'home' ? 'walk' : 'sleep');
    });
  }

  // ====================== hidden finds: small stories about the work ======================
  const eggs = [];
  const hide = (id, icon, x, y, z, slug, line, hint) => eggs.push({ id, icon, x, y, z, slug, line, hint });
  const P = PROJECTS;
  const w1 = (slug) => P[slug].metrics?.[0] ? `${P[slug].metrics[0][0]} ${P[slug].metrics[0][1]}` : P[slug].tagline;
  const near = (key, a, d) => {
    const [x, z] = NODES[key];
    return [x + Math.sin(a) * d, z + Math.cos(a) * d];
  };
  hide('gavel', '⚖️', C.big.x, C.big.y - 9, C.big.z - 4.6, 'trial', P.trial.tagline, 'Where the water is');
  hide('gloves', '🥊', 60, 0.2, 128, 'ring', w1('ring'), 'Under the tallest flyover');
  hide('jersey', '🏏', ...C.lamp, 't20', w1('t20'), 'Where the light turns');
  hide('passport', '🛂', ...at3(NODES.he, null, 30, 0.9), 'passport', P.passport.tagline, 'Past the last exit east');
  hide('chat', '💬', 205, 0.8, coastZ(205) + 58, 'whatsapp', w1('whatsapp'), 'At the end of the pier');
  hide('diya', '🪔', C.small.x + 0.5, C.small.y - 6, C.small.z + 3.6, 'diwali-2020', P['diwali-2020'].tagline, 'Down the smaller well');
  hide('sticker', '🥕', ...at3(NODES.fields, null, 34, 3.4), 'emotions-stickers', P['emotions-stickers'].tagline, 'Among the flowers in the north');
  hide('clay', '🎞️', ...at3(NODES.farms, null, 40, 5.2), 'modern-junkyard', P['modern-junkyard'].tagline, 'Out by the farms');
  hide('eye', '👁️', ...at3(NODES.hilltop, null, 13, 3.9), 'eyes', P.eyes.tagline, 'The top of the hill road');
  hide('wing', '🐦', -690, null, -205, 'birds', P.birds.tagline, 'Off the forest road');
  hide('robot', '🤖', ...at3(NODES.hn, null, 28, 2.5), 'toolkit', P.toolkit.tagline, 'Past the last exit north');
  hide('rakhi', '🧵', ...at3(NODES.cw, null, 32, 1.6), 'rakhi', P.rakhi.tagline, 'The quiet end of the west beach');
  hide('coin', '🪙', ...at3([ISLE.x, ISLE.z], null, 44, 0.3), 'money', w1('money'), 'The far shore of Night Island');
  hide('cart', '🛒', ...at3([700, -262], null, 6, 0), 'magic-checkout', w1('magic-checkout'), 'Between the ramps');
  function at3([x, z], up, d, a) {
    const X = x + Math.sin(a) * d;
    const Z = z + Math.cos(a) * d;
    return [X, up === null ? null : ground(x, z) + up, Z];
  }
  C.eggs = eggs.map((e) => ({ ...e, y: e.y ?? ground(e.x, e.z) }));
  C.golden = [[...near('art', 2.2, 19), null], [C.big.x + 9, C.big.z + 9, C.big.y - 3], [NODES.dunes[0] + 40, NODES.dunes[1] - 60, null], [ISLE.x - 26, ISLE.z + 18, null]].map(([x, z, y]) => [x, y ?? ground(x, z), z]);
  C.places = { skyBridge, SEA };
}
