// Places that give the open land of the Pink City island a purpose (?look=pink only):
//   - inside the ring road: a stepwell like Abhaneri's Chand Baori, and a Mughal charbagh garden
//   - outside it: a lake palace like Jal Mahal with ghats round the water, a stunt park for the
//     motorcycle, and a palace of winds (Hawa Mahal's honeycomb of windows) on the bazaar avenue
// Positions and levelled ground come from QUARTERS in world.js.
import * as THREE from 'three';
import { QUARTERS, rng, groundAt } from './world.js';
import { Buckets, box, strip, makeRamp } from './city.js';
import { makeChhatri, nicheMat } from './jaipur.js';
import { waterMaps } from './pond.js';
import { buildLeisure } from './leisure.js';

const keep = (m) => ((m.userData.looked = true), m);
const TAU = Math.PI * 2;
const std = (color, extra = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));

let M = null;
function mats() {
  if (M) return M;
  const { map, normal } = waterMaps();
  M = {
    sand: std('#f2c48e', { emissive: '#f2c48e', emissiveIntensity: 0.08 }),
    ghat: std('#f2c48e', { emissive: '#f2c48e', emissiveIntensity: 0.08, side: THREE.DoubleSide }),
    sandDark: std('#d9a066'),
    pink: std('#e8957a', { emissive: '#e8957a', emissiveIntensity: 0.08 }),
    lime: std('#fbf3e4'),
    lawn: std('#6dbb4c'),
    hedge: std('#3f8a3a'),
    cypress: std('#2f6e3a'),
    marigold: std('#f49a2a'),
    rose: std('#e8577a'),
    paving: std('#f1d6b8'),
    asphalt: std('#3a3448'),
    tyre: std('#1d1b22', { roughness: 0.95 }),
    white: std('#f7f3ea'),
    red: std('#d94545'),
    gold: keep(new THREE.MeshStandardMaterial({ color: '#f2c24e', metalness: 0.9, roughness: 0.25, emissive: '#6a3d00', emissiveIntensity: 0.35 })),
    glass: keep(new THREE.MeshStandardMaterial({ color: '#bfe8ff', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.55 })),
    water: keep(new THREE.MeshStandardMaterial({ map, normalMap: normal, normalScale: new THREE.Vector2(0.2, 0.2), roughness: 0.08, metalness: 0.1, envMapIntensity: 1.2 })),
    spray: keep(new THREE.MeshBasicMaterial({ color: '#e9fbff', transparent: true, opacity: 0.55, depthWrite: false })),
    jali: keep(nicheMat(6, 3, '#f2c48e', '#c98a56')),
    jaliPink: keep(nicheMat(1, 1, '#ec9c80', '#b9675a')),
    dark: std('#15131c', { roughness: 0.6 }),
    bark: std('#7a4a2a'),
    rope: std('#d9c08a'),
    mango: std('#3d8a3a'),
    mangoDark: std('#2a6a32'),
    dhurrie: std('#c2413a', { emissive: '#c2413a', emissiveIntensity: 0.1 }),
  };
  return M;
}

// a frame at a place, local +z towards the island's centre (or `yaw` given)
function frameAt(x, y, z, yaw) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
}
const toWorld = (frame, lx, lz) => new THREE.Vector3(lx, 0, lz).applyMatrix4(frame);

// ---------- the stepwell ----------
function stepwell(B, m, W, colliders, info) {
  const yaw = Math.atan2(-W.x, -W.z);
  const F = frameAt(W.x, W.y, W.z, yaw);
  const h = W.half;
  const D = W.depth;
  const tiers = 10;
  const run = (h - 2) / tiers;
  const rise = D / tiers;
  for (let k = 0; k < tiers; k++) {
    const outer = h - k * run;
    const y = -(k + 1) * rise;
    // a square ring of step, on three sides; the far side is the arcaded pavilion
    for (const [w, d, x, z] of [[outer * 2, run, 0, outer - run / 2], [run, outer * 2 - run, outer - run / 2, -run / 2], [run, outer * 2 - run, -outer + run / 2, -run / 2]]) {
      box(B, k % 2 ? m.sand : m.sandDark, w, rise + 0.02, d, x, y, z, F);
    }
    // the zigzag flights: little stairs in a V on each face of the tier
    for (const side of [0, 1, 2]) {
      for (let v = -1; v <= 1; v++) {
        const along = v * outer * 0.55;
        for (let st = 0; st < 3; st++) {
          const off = (st - 1) * 0.5 * (k % 2 ? 1 : -1);
          const sx = side === 0 ? along + off : side === 1 ? outer - run - 0.15 : -outer + run + 0.15;
          const sz = side === 0 ? outer - run - 0.15 : along + off;
          box(B, m.lime, side === 0 ? 0.45 : 0.3, rise * ((st + 1) / 3), side === 0 ? 0.3 : 0.45, sx, y, sz, F);
        }
      }
    }
  }
  // water at the bottom
  const pool = new THREE.PlaneGeometry(4.2, 4.2);
  pool.rotateX(-Math.PI / 2);
  pool.translate(0, -D + 0.25, 0);
  B.put(m.water, pool, F);
  // the far side: a gallery of arches three storeys high, with chhatris on top
  box(B, m.jali, h * 2 + 2, D + 6, 4.4, 0, -D - 0.2, -h + 0.6, F);
  // a paved apron round the top hides where the pit meets the meadow
  for (const [w, d, x, z] of [[h * 2 + 6, 3, 0, h + 1.5], [3, h * 2 + 6, h + 1.5, 0], [3, h * 2 + 6, -h - 1.5, 0], [h * 2 + 6, 3, 0, -h - 3]]) box(B, m.paving, w, 0.5, d, x, -0.42, z, F);
  box(B, m.lime, h * 2 + 2.6, 0.5, 5, 0, D + 6 - D - 0.2, -h + 0.6, F);
  for (const x of [-h * 0.6, 0, h * 0.6]) {
    const c = makeChhatri(1.4);
    c.position.set(x, 6.3, -h + 0.6);
    B.absorb(c, F);
  }
  // a low parapet round the top, and posts that keep you from falling in
  for (const [w, d, x, z] of [[h * 2 + 1, 0.5, 0, h + 0.25], [0.5, h * 2, h + 0.25, 0], [0.5, h * 2, -h - 0.25, 0]]) box(B, m.lime, w, 0.9, d, x, 0, z, F);
  for (let u = -h; u <= h; u += 2) {
    for (const [lx, lz] of [[u, h + 0.25], [h + 0.25, u], [-h - 0.25, u], [u, -h - 0.4]]) {
      const p = toWorld(F, lx, lz);
      colliders.push({ x: p.x, z: p.z, r: 1.1 });
    }
  }
  const p = toWorld(F, 0, h + 3);
  info.push({ kind: 'toast', label: 'The stepwell', verb: 'Look down', x: p.x, z: p.z, text: '<b>🪜 A stepwell, like Chand Baori at Abhaneri near Jaipur.</b> Thirteen storeys of zigzag steps lead down to the water, built so people could reach it however low it fell in the dry months.' });
  return { x: W.x, z: W.z, rad: h * 1.45 + 1 };
}

// ---------- the charbagh garden ----------
function garden(B, m, G, colliders, info, sprays) {
  const yaw = Math.atan2(-G.x, -G.z);
  const F = frameAt(G.x, G.y, G.z, yaw);
  const h = G.half;
  // a paved walk round the outside and along the water channels
  box(B, m.paving, h * 2, 0.12, h * 2, 0, -0.06, 0, F);
  const ch = 0.8;
  for (const q of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    // each quarter: a lawn with a flower parterre, cypresses at its corners
    const cx = (q[0] * (h + 2.2)) / 2;
    const cz = (q[1] * (h + 2.2)) / 2;
    const s = h - 4.2;
    box(B, m.hedge, s + 0.6, 0.45, s + 0.6, cx, 0, cz, F);
    box(B, m.lawn, s, 0.5, s, cx, 0, cz, F);
    box(B, m.marigold, s * 0.55, 0.56, s * 0.55, cx, 0, cz, F);
    box(B, m.rose, s * 0.3, 0.62, s * 0.3, cx, 0, cz, F);
    for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const tree = new THREE.ConeGeometry(0.7, 4.2, 8);
      tree.translate(cx + (u * s) / 2, 2.6, cz + (v * s) / 2);
      B.put(m.cypress, tree, F);
      const trunk = new THREE.CylinderGeometry(0.12, 0.15, 0.6, 6);
      trunk.translate(cx + (u * s) / 2, 0.3, cz + (v * s) / 2);
      B.put(m.sandDark, trunk, F);
    }
  }
  // the four rivers of paradise: water channels in a cross, with jets along them
  for (const rot of [0, Math.PI / 2]) {
    box(B, m.sand, ch * 2 + 0.6, 0.25, h * 2 - 2, 0, 0, 0, F, rot);
    const w = new THREE.PlaneGeometry(ch * 2, h * 2 - 2.4);
    w.rotateX(-Math.PI / 2);
    w.rotateY(rot);
    w.translate(0, 0.27, 0);
    B.put(m.water, w, F);
    for (let k = -3; k <= 3; k++) {
      if (!k) continue;
      const along = (k * (h - 3)) / 3.4;
      const lx = rot ? along : 0;
      const lz = rot ? 0 : along;
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.4, 6, 1, true), m.spray);
      const p = toWorld(F, lx, lz);
      jet.position.set(p.x, G.y + 0.95, p.z);
      jet.userData.noFit = true;
      sprays.push(jet);
    }
  }
  // the pavilion in the middle: a raised platform, twelve columns and a dome
  box(B, m.sand, 7.5, 0.7, 7.5, 0, 0, 0, F);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const col = new THREE.CylinderGeometry(0.2, 0.24, 3.4, 8);
    col.translate(Math.cos(a) * 3.1, 0.7 + 1.7, Math.sin(a) * 3.1);
    B.put(m.lime, col, F);
  }
  box(B, m.lime, 7.6, 0.45, 7.6, 0, 4.1, 0, F);
  const dome = new THREE.SphereGeometry(2.7, 20, 10, 0, TAU, 0, Math.PI / 2);
  dome.translate(0, 4.55, 0);
  B.put(m.lime, dome, F);
  const fin = new THREE.ConeGeometry(0.22, 1.4, 8);
  fin.translate(0, 7.9, 0);
  B.put(m.gold, fin, F);
  // the gate on the side facing the island's centre, and a wall round the rest
  for (const sx of [-1, 1]) {
    box(B, m.pink, 1.4, 5.4, 1.4, sx * 2.6, 0, h, F);
    const c = makeChhatri(0.9);
    c.position.set(sx * 2.6, 5.4, h);
    B.absorb(c, F);
  }
  box(B, m.pink, 6.6, 1.1, 1.4, 0, 4.3, h, F);
  for (const [w, d, x, z] of [[h - 3.6, 0.5, -(h + 3.6) / 2, h], [h - 3.6, 0.5, (h + 3.6) / 2, h], [h * 2, 0.5, 0, -h], [0.5, h * 2, h, 0], [0.5, h * 2, -h, 0]]) box(B, m.pink, w, 1.3, d, x, 0, z, F);
  for (let u = -h; u <= h; u += 1.8) {
    for (const [lx, lz] of [[u, -h], [h, u], [-h, u], ...(Math.abs(u) > 3.4 ? [[u, h]] : [])]) {
      const p = toWorld(F, lx, lz);
      colliders.push({ x: p.x, z: p.z, r: 0.8 });
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const p = toWorld(F, Math.cos(a) * 3.1, Math.sin(a) * 3.1);
    colliders.push({ x: p.x, z: p.z, r: 0.35 });
  }
  const p = toWorld(F, 0, h + 3);
  info.push({ kind: 'toast', label: 'The charbagh garden', verb: 'Read', x: p.x, z: p.z, text: '<b>🌿 A charbagh: a Mughal garden in four.</b> Channels of water cross in the middle, for the four rivers of paradise, round a pavilion open to the breeze. Jaipur’s own is at Sisodia Rani ka Bagh.' });
  return { x: G.x, z: G.z, rad: h * 1.45 + 1 };
}

// ---------- the lake palace ----------
function lake(B, m, L, colliders, info, lotus) {
  const W = L.y - 0.55;
  // the water
  const water = new THREE.CircleGeometry(L.r + 0.4, 64);
  water.rotateX(-Math.PI / 2);
  water.translate(L.x, W, L.z);
  B.put(m.water, water);
  // ghats: sandstone steps all round, down to the water
  const prof = [];
  const n = 5;
  const rise = (L.y + 0.05 - (W - 0.5)) / (n + 1);
  for (let k = 0; k <= n; k++) {
    const r = L.r - 1.2 + k * 0.8;
    const y = W - 0.5 + (k + 1) * rise;
    prof.push(new THREE.Vector2(r, y - rise), new THREE.Vector2(r, y));
  }
  prof.push(new THREE.Vector2(L.r + 6, L.y + 0.06), new THREE.Vector2(L.r + 6, L.y - 0.6));
  const ghat = new THREE.LatheGeometry(prof, 72);
  ghat.translate(L.x, 0, L.z);
  B.put(m.ghat, ghat);
  // a balustrade on the top step, lamps round the promenade
  const rail = new THREE.TorusGeometry(L.r + 2.9, 0.09, 6, 96);
  rail.rotateX(Math.PI / 2);
  rail.translate(L.x, L.y + 0.95, L.z);
  B.put(m.lime, rail);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    const x = L.x + Math.cos(a) * (L.r + 2.9);
    const z = L.z + Math.sin(a) * (L.r + 2.9);
    const post = new THREE.CylinderGeometry(0.1, 0.12, 1, 6);
    post.translate(x, L.y + 0.5, z);
    B.put(m.lime, post);
    colliders.push({ x, z, r: 1.6 });
    if (i % 5 === 0) {
      const lx = L.x + Math.cos(a) * (L.r + 5.2);
      const lz = L.z + Math.sin(a) * (L.r + 5.2);
      const pole = new THREE.CylinderGeometry(0.07, 0.1, 3.4, 6);
      pole.translate(lx, L.y + 1.7, lz);
      B.put(m.sandDark, pole);
      const lamp = new THREE.SphereGeometry(0.28, 10, 6);
      lamp.translate(lx, L.y + 3.5, lz);
      B.put(m.gold, lamp);
    }
  }
  // the palace, its lower floors under the water like Jal Mahal's
  const yaw = Math.atan2(-L.x, -L.z);
  const F = frameAt(L.x, W - 0.4, L.z, yaw);
  box(B, m.sandDark, 15, 0.8, 10, 0, 0, 0, F);
  box(B, m.jali, 13.5, 4.2, 8.5, 0, 0.8, 0, F);
  box(B, m.lime, 14.2, 0.4, 9.2, 0, 5, 0, F);
  box(B, m.jali, 9, 2.6, 6, 0, 5.4, 0, F);
  box(B, m.lime, 9.6, 0.35, 6.6, 0, 8, 0, F);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const tw = new THREE.CylinderGeometry(1.25, 1.35, 5.6, 8);
    tw.translate(sx * 6.75, 0.8 + 2.8, sz * 4.25);
    B.put(m.sand, tw, F);
    const c = makeChhatri(1.5);
    c.position.set(sx * 6.75, 6.4, sz * 4.25);
    B.absorb(c, F);
  }
  const c = makeChhatri(2.1);
  c.position.set(0, 8.35, 0);
  B.absorb(c, F);
  // lotus pads
  const r = rng(313);
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU;
    const d = 9 + r() * (L.r - 11);
    const pad = new THREE.CircleGeometry(0.45 + r() * 0.35, 10, 0.4, TAU - 0.4);
    pad.rotateX(-Math.PI / 2);
    pad.translate(L.x + Math.cos(a) * d, W + 0.03, L.z + Math.sin(a) * d);
    B.put(m.hedge, pad);
    if (i % 4 === 0) {
      const bloom = new THREE.ConeGeometry(0.22, 0.4, 6);
      bloom.translate(L.x + Math.cos(a) * d, W + 0.22, L.z + Math.sin(a) * d);
      B.put(m.rose, bloom);
    }
  }
  // a little wooden boat drifting round the palace
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 3.2), std('#8a5a3a'));
  hull.position.y = 0.15;
  boat.add(hull);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.7, 4), m.pink);
  canopy.position.y = 1.35;
  boat.add(canopy);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), m.sandDark);
    post.position.set(sx * 0.45, 0.85, 0);
    boat.add(post);
  }
  boat.userData.noFit = true;
  lotus.boat = { g: boat, L, W };
  const p = new THREE.Vector3(L.x - Math.cos((L.deg * Math.PI) / 180) * (L.r + 4.4), 0, L.z - Math.sin((L.deg * Math.PI) / 180) * (L.r + 4.4));
  info.push({ kind: 'toast', label: 'The palace in the lake', verb: 'Look out', x: p.x, z: p.z, text: '<b>🏯 Like Jal Mahal, in Jaipur’s Man Sagar lake.</b> When the lake fills, four of its five storeys sit under the water, and only the top floor and its chhatris show.' });
  return { x: L.x, z: L.z, rad: L.r + 6.5 };
}

// ---------- the stunt park ----------
function stuntTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#3a3448';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#ffd34d';
  g.lineWidth = 6;
  g.setLineDash([24, 18]);
  for (const r of [120, 190]) {
    g.beginPath();
    g.arc(256, 256, r, 0, TAU);
    g.stroke();
  }
  g.setLineDash([]);
  g.strokeStyle = '#ff5fa2';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(256, 256, 248, 0, TAU);
  g.stroke();
  // skid marks
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 5;
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    const a = (i / 14) * TAU;
    g.arc(256, 256, 140 + (i % 3) * 20, a, a + 0.5);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return keep(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
}
function signTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = fg;
  g.font = '900 72px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return keep(new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }));
}
function stunt(scene, B, m, S, colliders, info) {
  const R = S.r;
  const pad = new THREE.CircleGeometry(R, 72);
  pad.rotateX(-Math.PI / 2);
  pad.translate(S.x, S.y + 0.07, S.z);
  B.put(stuntTexture(), pad);
  // ramps round a circuit: ride round anticlockwise and take them one after another
  const ramps = [[0, 8, 2.2], [Math.PI / 2, 8, 2.2], [Math.PI, 11, 3.2], [(3 * Math.PI) / 2, 8, 2.2]];
  for (const [a, L, H] of ramps) {
    const r = 11;
    const x = S.x + Math.cos(a) * r;
    const z = S.z + Math.sin(a) * r;
    // heading along the circle (anticlockwise as seen from above: +a)
    const hx = -Math.sin(a);
    const hz = Math.cos(a);
    makeRamp(scene, B, x - (hx * L) / 2, z - (hz * L) / 2, hx, hz, L, H, 4.6);
  }
  // a wall of tyre stacks round the edge, open towards the avenue and the boulevard
  const au = [Math.cos((60 * Math.PI) / 180), Math.sin((60 * Math.PI) / 180)];
  const along = S.x * au[0] + S.z * au[1];
  const open = [Math.atan2(au[1] * along - S.z, au[0] * along - S.x), Math.atan2(S.z, S.x)];
  const n = 64;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    if (open.some((o) => Math.abs(Math.atan2(Math.sin(a - o), Math.cos(a - o))) < 0.22)) continue;
    const x = S.x + Math.cos(a) * (R + 0.6);
    const z = S.z + Math.sin(a) * (R + 0.6);
    for (let k = 0; k < 3; k++) {
      const t = new THREE.TorusGeometry(0.45, 0.2, 6, 12);
      t.rotateX(Math.PI / 2);
      t.translate(x, S.y + 0.2 + k * 0.38, z);
      B.put(k === 1 ? m.red : m.tyre, t);
    }
    colliders.push({ x, z, r: 0.75 });
  }
  // a grandstand on the far side, under a striped canopy
  const back = Math.atan2(S.z, S.x) + Math.PI / 2;
  const gx = S.x + Math.cos(back) * (R + 6);
  const gz = S.z + Math.sin(back) * (R + 6);
  const F = frameAt(gx, S.y, gz, Math.atan2(S.x - gx, S.z - gz));
  for (let k = 0; k < 4; k++) box(B, k % 2 ? m.white : m.pink, 16, 0.7 * (k + 1), 1.4, 0, 0, -k * 1.4, F);
  for (const sx of [-1, 1]) box(B, m.sandDark, 0.3, 5.2, 0.3, sx * 7.8, 0, -4.6, F);
  box(B, m.red, 16.6, 0.25, 6.2, 0, 5.2, -2, F);
  for (const [lx, lz] of [[-6, -2], [-2, -2], [2, -2], [6, -2]]) {
    const p = toWorld(F, lx, lz);
    colliders.push({ x: p.x, z: p.z, r: 2.6 });
  }
  // an arch over the way in from the avenue, with the park's name
  const ia = open[0];
  const ix = S.x + Math.cos(ia) * (R + 0.6);
  const iz = S.z + Math.sin(ia) * (R + 0.6);
  const G = frameAt(ix, groundAt(ix, iz), iz, Math.atan2(Math.cos(ia), Math.sin(ia)) + Math.PI / 2);
  for (const sx of [-1, 1]) {
    box(B, m.tyre, 0.8, 6, 0.8, sx * 4.6, 0, 0, G);
    const p = toWorld(G, sx * 4.6, 0);
    colliders.push({ x: p.x, z: p.z, r: 0.7 });
  }
  const sign = new THREE.PlaneGeometry(9.6, 2.4);
  sign.translate(0, 6.6, 0);
  B.put(signTexture('STUNT PARK', '#1d1b22', '#ffd34d'), sign, G);
  const p = toWorld(G, 0, 3);
  info.push({ kind: 'toast', label: 'The stunt park', verb: 'Read', x: p.x, z: p.z, text: '<b>🏍️ The stunt park.</b> Bring the café racer: ride round the ring anticlockwise and take the four ramps one after another. The big one is on the far side. Hold <kbd>Shift</kbd> for speed.' });
  return { x: S.x, z: S.z, rad: R + 3 };
}

// ---------- the palace of winds ----------
function hawa(B, m, H, colliders, info) {
  // facing the bazaar avenue (which runs out along 180 degrees)
  const toAvenue = new THREE.Vector2(0, -H.z).normalize();
  const yaw = Math.atan2(toAvenue.x, toAvenue.y);
  const F = frameAt(H.x, H.y, H.z, yaw);
  const tiers = [[26, 4.2], [22, 3.6], [17, 3.4], [12, 3.2], [7, 3]];
  let y = 0;
  const bay = new THREE.BoxGeometry(1.5, 1.9, 0.9);
  const cap = new THREE.SphereGeometry(0.55, 8, 4, 0, TAU, 0, Math.PI / 2);
  tiers.forEach(([w, h], k) => {
    const d = 5 - k * 0.6;
    box(B, m.pink, w, h, d, 0, y, -d / 2, F);
    box(B, m.lime, w + 0.3, 0.22, d + 0.4, 0, y + h - 0.1, -d / 2, F);
    // a row of little projecting windows, the honeycomb that lets the breeze through
    const n = Math.floor(w / 1.9);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.9;
      const b = bay.clone();
      b.translate(x, y + h / 2, 0.4);
      B.put(m.jaliPink, b, F);
      const c = cap.clone();
      c.translate(x, y + h / 2 + 0.95, 0.4);
      B.put(m.lime, c, F);
    }
    y += h;
  });
  for (const x of [-2.6, 0, 2.6]) {
    const c = makeChhatri(0.9, '#f2c48e');
    c.position.set(x, y, -1.4);
    B.absorb(c, F);
  }
  for (let x = -12; x <= 12; x += 3) {
    const p = toWorld(F, x, -2.5);
    colliders.push({ x: p.x, z: p.z, r: 2.6 });
  }
  const p = toWorld(F, 0, 4);
  info.push({ kind: 'toast', label: 'The palace of winds', verb: 'Look up', x: p.x, z: p.z, text: '<b>🪟 Like Hawa Mahal, the Palace of Winds.</b> 953 little windows, so the royal women could watch the street festivals unseen while the breeze kept them cool. It is only one room deep.' });
  return { x: H.x, z: H.z, rad: 14 };
}

// ---------- all of them ----------
export function buildQuarters(scene, { colliders, interactables, trees }) {
  if (!QUARTERS) return null;
  const m = mats();
  const B = new Buckets();
  const info = [];
  const sprays = [];
  const extra = {};
  const Q = QUARTERS;
  const zones = [
    stepwell(B, m, Q.stepwell, colliders, info),
    garden(B, m, Q.garden, colliders, info, sprays),
    lake(B, m, Q.lake, colliders, info, extra),
    stunt(scene, B, m, Q.stunt, colliders, info),
    hawa(B, m, Q.hawa, colliders, info),
  ];
  const leisure = buildLeisure(scene, B, m, Q, { colliders, info, people: [] });
  zones.push(...leisure.zones);
  // a lane from the avenue to the lake's promenade
  {
    const L = Q.lake;
    const a = (300 * Math.PI) / 180;
    const r = Math.hypot(L.x, L.z) * Math.cos(a - Math.atan2(L.z, L.x));
    const ax = Math.cos(a) * r;
    const az = Math.sin(a) * r;
    const dx = L.x - ax;
    const dz = L.z - az;
    const l = Math.hypot(dx, dz);
    strip(B, m.paving, ax + (dx / l) * 3, az + (dz / l) * 3, L.x - (dx / l) * (L.r + 5.5), L.z - (dz / l) * (L.r + 5.5), -1.6, 1.6, 0.09);
  }
  const g = B.build(scene, 'quarters');
  g.traverse((o) => {
    if (o.isMesh && o.material.transparent) o.castShadow = false;
  });
  for (const s of sprays) scene.add(s);
  if (extra.boat) scene.add(extra.boat.g);
  for (const i of info) interactables.push(i);

  // clear the woods and grass off them
  const inside = (x, z, pad = 0) => zones.some((q) => Math.hypot(q.x - x, q.z - z) < q.rad + pad);
  for (const it of trees?.items || []) if (!it.out && inside(it.x, it.z, 1.5)) ((it.out = true), trees.hide(it));
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const mt = new THREE.Matrix4();
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isInstancedMesh || o.count < 2000) return;
    let n = 0;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, mt);
      v.setFromMatrixPosition(mt);
      if (inside(v.x, v.z, 0.5)) {
        o.setMatrixAt(i, zero);
        n++;
      }
    }
    if (n) o.instanceMatrix.needsUpdate = true;
  });
  return {
    zones,
    places: [
      { x: Q.stepwell.x, z: Q.stepwell.z, name: 'Stepwell' },
      { x: Q.garden.x, z: Q.garden.z, name: 'Charbagh' },
      { x: Q.lake.x, z: Q.lake.z, name: 'Lake palace' },
      { x: Q.stunt.x, z: Q.stunt.z, name: 'Stunt park' },
      { x: Q.hawa.x, z: Q.hawa.z, name: 'Palace of winds' },
      ...leisure.places,
    ],
    update(t, o = {}) {
      leisure.update(t, o);
      for (let i = 0; i < sprays.length; i++) sprays[i].scale.y = 0.85 + Math.sin(t * 6 + i) * 0.15;
      if (extra.boat) {
        const { g: b, L, W } = extra.boat;
        const a = t * 0.06;
        const r = L.r - 5;
        b.position.set(L.x + Math.cos(a) * r, W + Math.sin(t * 1.3) * 0.04, L.z + Math.sin(a) * r);
        b.rotation.y = -a;
      }
    },
  };
}
