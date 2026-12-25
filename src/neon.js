// The neon districts of the Pink City island (?look=pink only).
// In three of the wedges between the departments, an avenue runs out from the ring road to the
// boulevard, through a gate of neon arches, round a plaza with a holographic lotus, between towers
// 50 to 170 metres tall: dark glass full of lit windows, neon on every edge, holographic boards,
// sky bridges, and crowns of spires, helipads and glass chhatris.
import { BOARDS } from './areas.js';
import { signMat } from './skyway.js';
import * as THREE from 'three';
import { groundAt, rng } from './world.js';
import { Buckets, box, strip } from './city.js';
import { art, artModel, artReady } from './cityart.js';

const keep = (m) => ((m.userData.looked = true), m);
const TAU = Math.PI * 2;

// a facade tile 8 m wide and 16 m tall: four bays of windows over eight floors
function windowTexture(seed) {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#1b1436');
  grd.addColorStop(1, '#120e26');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 512);
  const lit = ['#7ff6ff', '#ff6fd8', '#ffd27a', '#b9a4ff', '#fff3e0'];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 64 + 6;
      const y = row * 64 + 10;
      const on = r() < 0.55;
      g.fillStyle = on ? lit[Math.floor(r() * lit.length)] : '#2a2550';
      g.globalAlpha = on ? 0.55 + r() * 0.45 : 1;
      g.fillRect(x, y, 52, 44);
    }
  }
  g.globalAlpha = 1;
  // mullions and floor lines
  g.fillStyle = '#0c0a1a';
  for (let col = 0; col <= 4; col++) g.fillRect(col * 64 - 2, 0, 4, 512);
  for (let row = 0; row <= 8; row++) g.fillRect(0, row * 64 - 2, 256, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// holographic boards: his name, his work and what it did (the words are in areas.js), scrolling slowly
function boardTexture({ bg, fg, lines }) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 512);
  g.strokeStyle = fg;
  g.lineWidth = 8;
  g.strokeRect(10, 10, 236, 492);
  g.fillStyle = fg;
  g.shadowColor = fg;
  g.shadowBlur = 18;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((s, i) => {
    let size = 84;
    do g.font = `800 ${size}px system-ui, sans-serif`;
    while (g.measureText(s).width > 206 && (size -= 3) > 20);
    g.fillText(s, 128, 110 + i * 150);
  });
  // scan lines
  g.shadowBlur = 0;
  g.globalAlpha = 0.18;
  g.fillStyle = '#000';
  for (let y = 0; y < 512; y += 6) g.fillRect(0, y, 256, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

let N = null;
function mats() {
  if (N) return N;
  const neon = (color) => keep(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  N = {
    facades: [11, 23, 37].map((s) => {
      const t = windowTexture(s);
      return keep(new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.5 }));
    }),
    dark: keep(new THREE.MeshStandardMaterial({ color: '#221c3c', roughness: 0.45, metalness: 0.6 })),
    deck: keep(new THREE.MeshStandardMaterial({ color: '#2e2650', roughness: 0.7 })),
    road: keep(new THREE.MeshStandardMaterial({ color: '#2b2442', roughness: 0.75 })),
    // tinted glass for the chhatri domes and the sky-bridges: solid, so nothing reads as see-through
    glass: keep(new THREE.MeshPhysicalMaterial({ color: '#8f7dff', roughness: 0.08, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#3b2a9a', emissiveIntensity: 0.6, envMapIntensity: 1.4 })),
    cyan: neon('#3ff0ff'),
    magenta: neon('#ff3fc8'),
    gold: neon('#ffc94a'),
    violet: neon('#9a7bff'),
    red: keep(new THREE.MeshBasicMaterial({ color: '#ff2a3a', toneMapped: false })),
    boards: BOARDS.map((b) => keep(new THREE.MeshBasicMaterial({ map: boardTexture(b), toneMapped: false, side: THREE.DoubleSide }))),
    lotus: keep(new THREE.MeshBasicMaterial({ color: '#ff7ad9', transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })),
  };
  if (artReady()) {
    N.facades = [art('neon0'), art('neon1'), art('neon0', { color: '#c9d4ff' })];
    N.road = art('road', { color: '#6d6470', envMapIntensity: 0.8 });
  }
  return N;
}

// a box whose window texture tiles at a fixed size on every face
function facadeBox(w, h, d, du) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const nrm = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    const across = nx > 0.5 ? d : w;
    if (ny > 0.5) uv.setXY(i, 0, 0);
    else uv.setXY(i, uv.getX(i) * (across / 5) + du, uv.getY(i) * (h / 10));
  }
  return g;
}

// four thin neon bars round a rectangle at height y
function neonFrame(B, mat, w, d, y, frame, t = 0.22) {
  box(B, mat, w + t, t, t, 0, y, d / 2, frame);
  box(B, mat, w + t, t, t, 0, y, -d / 2, frame);
  box(B, mat, t, t, d, w / 2, y, 0, frame);
  box(B, mat, t, t, d, -w / 2, y, 0, frame);
}

function tower(B, m, frame, w, d, H, rand, accent, boardList) {
  const fac = m.facades[Math.floor(rand() * m.facades.length)];
  // a podium with neon trim
  box(B, m.dark, w + 4, 3, d + 4, 0, -1, 0, frame);
  neonFrame(B, accent, w + 4, d + 4, 1.95, frame);
  // the shaft in two or three setbacks
  const parts = H > 95 ? [0.55, 0.3, 0.15] : [0.68, 0.32];
  let y = 2;
  let cw = w;
  let cd = d;
  parts.forEach((f, k) => {
    const h = H * f;
    const du = rand();
    const g = artReady() ? new THREE.BoxGeometry(cw, h, cd) : facadeBox(cw, h, cd, du);
    g.translate(0, y + h / 2, 0);
    B.put(fac, g, frame);
    // neon on the corners of the lowest setback, and a band at every setback's top
    if (k === 0) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(B, accent, 0.24, h, 0.24, (sx * cw) / 2, y, (sz * cd) / 2, frame);
    box(B, m.dark, cw + 0.8, 0.6, cd + 0.8, 0, y + h, 0, frame);
    neonFrame(B, k % 2 ? m.cyan : accent, cw + 0.8, cd + 0.8, y + h + 0.3, frame);
    // a holographic board on the front of the lowest setback
    if (k === 0 && h > 24) {
      const bw = Math.min(cw * 0.6, 7);
      const bh = Math.min(h * 0.45, bw * 2.2);
      const p = new THREE.PlaneGeometry(bw, bh);
      p.translate(0, y + h * 0.55, cd / 2 + 0.6);
      const mat = m.boards[Math.floor(rand() * m.boards.length)];
      B.put(mat, p, frame);
      boardList.add(mat);
    }
    y += h;
    cw *= 0.78;
    cd *= 0.78;
  });
  // the crown
  const kind = rand();
  const lamps = [];
  if (kind < 0.4) {
    // a spire with a red light
    const sh = 12 + rand() * 18;
    const sp = new THREE.CylinderGeometry(0.12, 0.55, sh, 6);
    sp.translate(0, y + sh / 2, 0);
    B.put(m.dark, sp, frame);
    const l = new THREE.SphereGeometry(0.55, 8, 6);
    l.translate(0, y + sh + 0.3, 0);
    B.put(m.red, l, frame);
    lamps.push(y + sh);
  } else if (kind < 0.75) {
    // a glass chhatri: Jaipur's little domed pavilion, in neon
    const R = Math.min(cw, cd) * 0.42;
    const dome = new THREE.SphereGeometry(R, 16, 8, 0, TAU, 0, Math.PI / 2);
    dome.translate(0, y + 3, 0);
    B.put(m.glass, dome, frame);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      box(B, accent, 0.25, 3, 0.25, Math.cos(a) * R * 0.95, y, Math.sin(a) * R * 0.95, frame);
    }
    const ring = new THREE.TorusGeometry(R, 0.18, 6, 32);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, y + 3, 0);
    B.put(accent, ring, frame);
    const fin = new THREE.ConeGeometry(0.35, 3, 6);
    fin.translate(0, y + 3 + R + 1.4, 0);
    B.put(m.gold, fin, frame);
  } else {
    // a helipad
    const pad = new THREE.CylinderGeometry(Math.min(cw, cd) * 0.48, Math.min(cw, cd) * 0.48, 0.5, 24);
    pad.translate(0, y + 1.2, 0);
    B.put(m.deck, pad, frame);
    const ring = new THREE.TorusGeometry(Math.min(cw, cd) * 0.4, 0.15, 6, 32);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, y + 1.5, 0);
    B.put(m.gold, ring, frame);
    box(B, m.dark, 1, 1.2, 1, 0, y, 0, frame);
  }
  return { top: y, lamps };
}

// the neon arches over the avenue's mouth: a Jaipur gateway drawn in light
function gate(B, m, frame, half, colliders, x, z, a, name) {
  const span = half + 2.2;
  for (const s of [-1, 1]) {
    box(B, m.dark, 1.6, 14, 1.6, s * span, 0, 0, frame);
    box(B, m.magenta, 0.2, 14, 0.2, s * span + 0.85 * s, 0, 0.85, frame);
    box(B, m.cyan, 0.2, 14, 0.2, s * span - 0.85 * s, 0, 0.85, frame);
    colliders.push({ x: x - Math.sin(a) * s * span, z: z + Math.cos(a) * s * span, r: 1.2 });
  }
  for (const [R, mat, y] of [[span, m.magenta, 14], [span - 1.2, m.cyan, 13.4], [span * 0.45, m.gold, 18.5]]) {
    const t = new THREE.TorusGeometry(R, 0.22, 6, 40, Math.PI);
    t.translate(0, y, 0);
    B.put(mat, t, frame);
  }
  box(B, m.dark, span * 2 + 1.6, 0.8, 1.8, 0, 14, 0, frame);
  // whose district it is, across the beam, both ways
  for (const s of [0, Math.PI]) {
    const g = new THREE.PlaneGeometry(span * 2 - 1.8, 2.4);
    g.translate(0, 14.4, 1.05);
    g.rotateY(s);
    B.put(signMat(name.toUpperCase(), '#ff3fc8', 1.8), g, frame);
  }
  box(B, m.dark, span * 2 - 1.4, 2.8, 1.9, 0, 13, 0, frame);
  const dome = new THREE.SphereGeometry(2.2, 14, 7, 0, TAU, 0, Math.PI / 2);
  dome.translate(0, 15.8, 0);
  B.put(m.glass, dome, frame);
}

// streets: [{ a, r0, r1, half, neon }] - the neon ones get a district
export function buildNeon(scene, { streets, ok, colliders, lite = false }) {
  const rand = rng(2077);
  const m = mats();
  const B = new Buckets();
  const footprints = [];
  const lamps = [];
  const boardMats = new Set();
  const lotus = [];
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const frame = new THREE.Matrix4();
  const at = (a, r, lat) => {
    const x = Math.cos(a) * r - Math.sin(a) * lat;
    const z = Math.sin(a) * r + Math.cos(a) * lat;
    return [x, z];
  };
  // named for whose board stands at the gate (the same order as citywork.js puts them up in)
  const NAMES = ['The Razorpay years', 'The Grofers years', 'Vibhor Mathur Plaza'];
  const TURN = Math.PI * 2;
  const order = streets.filter((t) => t.neon).sort((p, r) => ((p.a + TURN) % TURN) - ((r.a + TURN) % TURN));
  const districts = [];
  for (const s of streets.filter((t) => t.neon)) {
    const { a, r0, r1, half } = s;
    districts.push({ x: Math.cos(a) * ((r0 + r1) / 2), z: Math.sin(a) * ((r0 + r1) / 2), r: (r1 - r0) / 2 + 12, name: NAMES[order.indexOf(s) % NAMES.length] });
    const ax = Math.cos(a) * r0;
    const az = Math.sin(a) * r0;
    const bx = Math.cos(a) * r1;
    const bz = Math.sin(a) * r1;
    // the avenue: dark asphalt, neon edge lines and a dashed magenta centre
    strip(B, m.road, ax, az, bx, bz, -half + 1.2, half - 1.2, 0.08);
    strip(B, m.deck, ax, az, bx, bz, -half, -half + 1.2, 0.1);
    strip(B, m.deck, ax, az, bx, bz, half - 1.2, half, 0.1);
    strip(B, m.cyan, ax, az, bx, bz, -half + 1.2, -half + 1.4, 0.11);
    strip(B, m.cyan, ax, az, bx, bz, half - 1.4, half - 1.2, 0.11);
    for (let r = r0 + 2; r < r1 - 2; r += 4) {
      const [x0, z0] = at(a, r, 0);
      const [x1, z1] = at(a, r + 2, 0);
      strip(B, m.magenta, x0, z0, x1, z1, -0.1, 0.1, 0.11);
    }
    // the gate at the mouth
    {
      const r = r0 + 4;
      const [x, z] = at(a, r, 0);
      q.setFromAxisAngle(up, -a + Math.PI / 2);
      frame.compose(new THREE.Vector3(x, groundAt(x, z), z), q, new THREE.Vector3(1, 1, 1));
      gate(B, m, frame, half, colliders, x, z, a, NAMES[order.indexOf(s) % NAMES.length]);
      footprints.push({ x, z, rad: 2 });
    }
    // the plaza and its holographic lotus, a roundabout halfway along
    const rc = (r0 + r1) / 2;
    {
      const [x, z] = at(a, rc, 0);
      const y = groundAt(x, z);
      for (const [R0, R1, mat, lift] of [[0, 14, m.deck, 0.12], [13.6, 14, m.cyan, 0.14], [5.2, 5.6, m.magenta, 0.15]]) {
        const ring = new THREE.RingGeometry(R0, R1, 48, 1);
        ring.rotateX(-Math.PI / 2);
        ring.translate(x, y + lift, z);
        B.put(mat, ring);
      }
      const base = new THREE.CylinderGeometry(4, 4.4, 1, 24);
      base.translate(x, y + 0.5, z);
      B.put(m.dark, base);
      colliders.push({ x, z, r: 4.4 });
      const g = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m.lotus);
        p.scale.set(1.1, 4.2, 0.35);
        p.position.set(Math.cos((i / 8) * TAU) * 1.6, 3.8, Math.sin((i / 8) * TAU) * 1.6);
        p.rotation.set(0, -(i / 8) * TAU, 0.5);
        p.rotation.order = 'YXZ';
        p.rotation.x = 0;
        p.rotation.z = 0.45;
        const pivot = new THREE.Group();
        pivot.rotation.y = (i / 8) * TAU;
        p.position.set(1.7, 3.6, 0);
        p.rotation.set(0, 0, -0.45);
        pivot.add(p);
        g.add(pivot);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.12, 6, 40), m.cyan);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 7.5;
      g.add(ring);
      g.position.set(x, y + 1, z);
      g.userData.noFit = true;
      g.name = 'neon-lotus';
      scene.add(g);
      lotus.push(g);
      footprints.push({ x, z, rad: 14 });
    }
    // towers in rows along both sides, the tallest round the plaza; one giant per district
    const towers = [];
    const accentFor = () => [m.magenta, m.cyan, m.violet, m.gold][Math.floor(rand() * 4)];
    let giant = true;
    let tries = 0;
    for (let r = r0 + 12; r < r1 - 4; r += 13 + rand() * 2) {
      for (const side of [-1, 1]) {
        for (const row of [0, 1, 2, 3, 4]) {
          tries++;
          const w = 9 + rand() * 5;
          const d = 9 + rand() * 5;
          const lat = side * (half + 3.5 + d / 2 + row * 17);
          const [x, z] = at(a, r + (row % 2 ? 7 : 0), lat);
          const rad = Math.hypot(w, d) / 2 + 1.5;
          if (Math.hypot(x - Math.cos(a) * rc, z - Math.sin(a) * rc) < 14 + rad) continue;
          if (!ok(x, z, rad)) continue;
          if (footprints.some((f) => Math.hypot(f.x - x, f.z - z) < f.rad + rad)) continue;
          let lo = Infinity;
          for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lo = Math.min(lo, groundAt(x + (u * w) / 2, z + (v * d) / 2));
          const nearPlaza = Math.abs(r - rc) < 30;
          let H = 40 + rand() * 40 + Math.min(row, 2) * 22 + (nearPlaza ? 25 : 0) - (row > 2 ? 20 : 0);
          if (giant && nearPlaza && row === 1) ((H = 150 + rand() * 20), (giant = false));
          if (lite) H *= 0.8;
          // facing the avenue
          q.setFromAxisAngle(up, Math.atan2(-Math.sin(a) * -side, Math.cos(a) * -side) + 0);
          const face = new THREE.Vector3(-Math.sin(a) * -side, 0, Math.cos(a) * -side);
          q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), face);
          frame.compose(new THREE.Vector3(x, lo, z), q, new THREE.Vector3(1, 1, 1));
          const t = tower(B, m, frame, w, d, H, rand, accentFor(), boardMats);
          for (const ly of t.lamps) lamps.push(ly);
          towers.push({ x, z, y: lo, H, side, row, w, d, q: q.clone() });
          footprints.push({ x, z, rad });
          colliders.push({ x, z, r: Math.max(w, d) / 2 + 2.2 });
        }
      }
    }
    // sky bridges between neighbouring towers on the same side
    for (let i = 0; i < towers.length; i++) {
      for (let k = i + 1; k < towers.length; k++) {
        const p = towers[i];
        const o = towers[k];
        if (p.side !== o.side || p.row !== o.row) continue;
        if (rand() < 0.4) continue;
        const L = Math.hypot(o.x - p.x, o.z - p.z);
        if (L > 34) continue;
        const y = Math.max(p.y, o.y) + Math.min(p.H, o.H) * (0.35 + rand() * 0.2);
        const mx = (p.x + o.x) / 2;
        const mz = (p.z + o.z) / 2;
        const yaw = Math.atan2(o.x - p.x, o.z - p.z);
        q.setFromAxisAngle(up, yaw);
        frame.compose(new THREE.Vector3(mx, y, mz), q, new THREE.Vector3(1, 1, 1));
        box(B, m.glass, 3, 2.6, L, 0, 0, 0, frame);
        box(B, m.dark, 3.4, 0.4, L, 0, -0.2, 0, frame);
        box(B, m.cyan, 0.15, 0.15, L, 1.6, 0, 0, frame);
        box(B, m.magenta, 0.15, 0.15, L, -1.6, 0, 0, frame);
      }
    }
  }
  const group = B.build(scene, 'city-neon');
  group.traverse((o) => {
    if (o.isMesh && (o.material.toneMapped === false || o.material.transparent)) o.castShadow = false;
  });
  return {
    footprints,
    districts,
    update(t) {
      for (const mat of boardMats) mat.map.offset.y = (t * 0.03) % 1;
      m.red.color.setScalar(0).r = 0.35 + 0.65 * (Math.sin(t * 3) > 0.6 ? 1 : 0.15);
      m.red.color.setRGB(m.red.color.r, 0.05, 0.08);
      for (const g of lotus) {
        g.rotation.y = t * 0.3;
        g.children.forEach((c, i) => {
          if (c.isMesh) c.position.y = 7.5 + Math.sin(t * 1.4) * 0.4;
          else c.scale.setScalar(1 + Math.sin(t * 1.2 + i) * 0.06);
        });
      }
    },
  };
}
