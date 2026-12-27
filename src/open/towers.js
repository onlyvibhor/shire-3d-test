// The very tall ones. A cyberpunk tower is a dark stack of slabs cut by lines of light, screens up its face and
// a chhatri drawn in neon on its head; a solarpunk one is a pile of planted terraces, white and curving, with a
// glasshouse on top and petals of solar glass round it.
import * as THREE from 'three';
import { rng, ground, roadGap, DISTRICTS } from './plan.js';
import { addBlock } from './phys.js';
import { matt, metal, stone, neon, glass, tint, M, frameAt, text, sign } from './build.js';
import { rosePart } from '../rose.js';
import { worldFor, leafy } from './worlds.js';

const TAU = Math.PI * 2;
const ring = (B, m, R, t, y, F, seg = 40, x = 0, z = 0) => {
  const g = new THREE.TorusGeometry(R, t, 5, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  B.put(m, g, F);
};

// a dome in lines of light: ribs, rings and a kalash, over eight posts
export function lineDome(B, F, R, y, c, c2, k = 1) {
  const post = R * 0.8;
  const t = 0.05 * k + R * 0.012;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    B.bar(metal('#5a5480'), [Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(a) * R, y + post, Math.sin(a) * R], t * 1.8, F, 6);
    let p = null;
    for (let j = 0; j <= 9; j++) {
      const u = j / 9;
      // an onion: out a little, then in to a point
      const r = R * (u < 0.3 ? 1 + 0.12 * Math.sin((u / 0.3) * Math.PI * 0.5) : 1.12 * Math.cos(((u - 0.3) / 0.7) * Math.PI * 0.5) ** 0.8);
      const q = [Math.cos(a) * r, y + post + 0.3 + u * R * 1.35, Math.sin(a) * r];
      if (p) B.bar(neon(i % 2 ? c2 : c), p, q, t, F, 5);
      p = q;
    }
  }
  B.cyl(metal('#5a5480'), R * 1.22, R * 1.22, 0.3, 0, y + post, 0, F, 8);
  ring(B, neon(c2), R * 1.24, t, y + post - 0.05, F, 40);
  ring(B, neon(c), R * 1.06, t, y + post + 0.3 + R * 0.62, F, 40);
  B.cyl(metal('#d8a54a'), R * 0.09, 0.03, R * 1.1, 0, y + post + 0.3 + R * 1.3, 0, F, 8);
  B.ball(metal('#d8a54a'), R * 0.15, 0, y + post + 0.35 + R * 1.42, 0, F);
}

// from y0 up: what stands on the house at its foot. Returns the top of it.
export function cyberStack(B, F, w, d, y0, H, r, key, names, boards = null, crown = true) {
  const W = worldFor(key);
  const pick = () => W.lights[Math.floor(r() * 5)];
  const c = pick();
  const c2 = c === W.lights[1] ? W.lights[0] : W.lights[1];
  const skin = [tint(M.cytower, '#ffffff', 1.35), tint(M.cytower, '#d9e6ff', 1.35), tint(M.cytower, '#ffe0f4', 1.35)][Math.floor(r() * 3)];
  const dark = metal('#2d2a4a');
  const steel = metal('#6a6496');
  const n = H - y0 > 90 ? 6 : H - y0 > 40 ? 4 : 3;
  let cw = w * 0.9;
  let cd = d * 0.9;
  let y = y0;
  let ox = 0;
  const total = H - y0;
  // a spine up the back, standing over everything
  const back = -d * 0.45 + 1;
  B.box(tint(M.cyber, '#c8d0ff', 1.15), w * 0.34, total * 0.96, 2.4, w * 0.12, y0, back, F);
  for (const s of [-1, 1]) B.box(neon(c), 0.14, total * 0.94, 0.14, w * 0.12 + s * (w * 0.17 + 0.05), y0, back + 1.26, F);
  for (let i = 0; i < n; i++) {
    const h = (total * [1.25, 1.1, 1, 0.9, 0.75, 0.6][i]) / [1.25, 1.1, 1, 0.9, 0.75, 0.6].slice(0, n).reduce((a, b) => a + b);
    // the gap between two slabs: light, seen between columns
    B.box(neon(i % 2 ? c2 : c), cw * 0.8, 0.9, cd * 0.8, ox, y, 0, F);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(steel, 0.5, 1.1, 0.5, ox + sx * cw * 0.42, y - 0.05, sz * cd * 0.42, F);
    B.box(dark, cw + 0.5, 0.35, cd + 0.5, ox, y + 1, 0, F);
    B.box(skin, cw, h - 2, cd, ox, y + 1.35, 0, F);
    B.box(dark, cw + 0.5, 0.35, cd + 0.5, ox, y + h - 0.65, 0, F);
    // corners in light, on alternate slabs
    for (const s of [-1, 1]) if ((i + (s > 0)) % 2) B.box(neon(s > 0 ? c : c2), 0.16, h - 2.2, 0.16, ox + s * (cw / 2 + 0.06), y + 1.4, cd / 2 + 0.06, F);
    // fins on the sides
    for (const s of [-1, 1]) B.box(steel, 0.9, h * 0.8, 0.3, ox + s * (cw / 2 + 0.35), y + 1.4, (r() - 0.5) * cd * 0.5, F);
    // jharokhas where people stand and look out
    if (i < 3) for (let k = 0, m = Math.max(1, Math.round(cw / 5)); k < m; k++) rosePart(B, 'bay2', ox + (k - (m - 1) / 2) * (cw / m), y + h - 7.6, cd / 2 + 0.05, 0, 0.95, F);
    // a screen on the face, or a name in lights
    if (boards && (i === 0 || (i === 2 && n > 4)) && cw > 9) {
      const bw = Math.min(cw - 2.4, 14);
      if (h > (bw * 9) / 16 + 12) boards.push({ x: ox, y: y + 2.4 + (bw * 9) / 32, z: cd / 2 + 0.6, w: bw, h: (bw * 9) / 16 });
    }
    y += h;
    if (i < n - 1) {
      const nw = cw * (0.8 + r() * 0.1);
      ox += (r() - 0.5) * (cw - nw) * 0.9;
      cw = nw;
      cd *= 0.86 + r() * 0.06;
      // what stands on the ledge: a drum, an aerial, a little dome
      rosePart(B, 'cupola', ox + (cw / 2 + 0.5) * (i % 2 ? 1 : -1), y, cd / 2 + 0.3, 0, 1, F);
    }
  }
  // the head: a chhatri in light, and a mast with rings
  const F2 = F.clone().multiply(frameAt(ox, 0, 0));
  const R = Math.min(cw, cd) * 0.42;
  const top = y + R * 3.6;
  if (crown) {
  lineDome(B, F2, R, y - 0.3, c, c2);
  B.cyl(steel, 0.3, 0.05, 16, 0, top - 1, 0, F2, 6);
  for (let i = 0; i < 3; i++) ring(B, neon(i % 2 ? c2 : c), 1.5 - i * 0.35, 0.07, top + 4 + i * 3, F2, 20);
  B.ball(neon('#ff4f4f'), 0.28, 0, top + 15.2, 0, F2);
  }
  if (names?.length) {
    const t = text(names[Math.floor(r() * names.length)].toUpperCase(), { fg: c });
    const h = Math.min(3.4, (total * 0.3) / t.aspect);
    const L = h * t.aspect;
    const yy = y0 + total * 0.62;
    // a blade standing off the corner
    B.box(dark, 0.3, L + 1.4, h + 0.7, -w * 0.45 - 0.1, yy - L / 2 - 0.7, d * 0.36, F);
    for (const e of [-1, 1]) sign(B, t, h, -w * 0.45 - 0.1 + e * 0.18, yy, d * 0.36, F, { up: true, yaw: (e * Math.PI) / 2 });
    B.box(neon(c), 0.34, L + 1.4, 0.1, -w * 0.45 - 0.1, yy - L / 2 - 0.7, d * 0.36 + h / 2 + 0.4, F);
  }
  return top;
}

export function solarStack(B, F, w, d, y0, H, r, key, names) {
  const W = worldFor(key);
  const skin = [tint(M.soltower, '#ffffff', 1.12), tint(M.soltower, '#f2f8ec', 1.12)][Math.floor(r() * 2)];
  const white = matt('#fdf6e8');
  const soil = matt('#7a5a3c');
  const n = H - y0 > 80 ? 6 : 4;
  let R = Math.min(w, d) * 0.5;
  let y = y0;
  const total = H - y0;
  for (let i = 0; i < n; i++) {
    const h = total / n;
    const g = new THREE.CylinderGeometry(R, R * 1.02, h - 0.7, 14, 1);
    const turn = i * 0.21;
    g.rotateY(turn);
    g.translate(0, y + (h - 0.7) / 2, 0);
    B.put(skin, g, F);
    y += h - 0.7;
    // a wide planted rim, and trees standing on it
    B.cyl(white, R + 1, R + 1.7, 0.7, 0, y, 0, F, 22);
    B.cyl(soil, R + 1.4, R + 1.4, 0.12, 0, y + 0.66, 0, F, 22);
    const m = Math.round(R * 1.5);
    for (let k = 0; k < m; k++) {
      const a = (k / m) * TAU + i;
      const x = Math.cos(a) * (R + 0.9);
      const z = Math.sin(a) * (R + 0.9);
      if (k % 3 === 0) B.model('tree', F.clone().multiply(new THREE.Matrix4().makeTranslation(x, y + 0.7, z)).multiply(new THREE.Matrix4().makeScale(0.62, 0.62, 0.62)));
      else rosePart(B, k % 3 === 1 ? 'bougain' : 'planter', x, y + 0.72, z, Math.PI / 2 - a, 1.25, F);
    }
    // leaves spilling over the edge
    for (let k = 0; k < m * 2; k++) {
      const a = ((k + r() * 0.6) / (m * 2)) * TAU;
      const L = 0.9 + r() * 2.2;
      const c = new THREE.ConeGeometry(0.3, L, 4);
      c.rotateX(Math.PI);
      c.translate(Math.cos(a) * (R + 1.72), y + 0.45 - L / 2, Math.sin(a) * (R + 1.72));
      B.put(matt(['#4f9a3a', '#6fb44a', '#3a7f3f', '#8cc454'][k % 4]), c, F, false);
    }
    y += 0.7;
    if (i < n - 1) R *= 0.86 + r() * 0.05;
  }
  // ribs of white earth, all the way up
  const R0 = Math.min(w, d) * 0.5;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.2;
    let p = null;
    for (let j = 0; j <= n * 2; j++) {
      const u = j / (n * 2);
      const q = R0 * 1.25 - (R0 * 1.25 - R * 1.12) * u ** 0.8;
      const b = a + u * 0.7;
      const P = [Math.cos(b) * (q + 0.9), y0 + total * u, Math.sin(b) * (q + 0.9)];
      if (p) B.bar(white, p, P, 0.34 - u * 0.12, F, 6);
      p = P;
    }
  }
  // the glasshouse, with its petals
  const D = R * 0.92;
  B.ball(glass('#dff6ea'), D, 0, y, 0, F, true, 1.25);
  for (let k = 0; k < 8; k++) {
    let p = null;
    for (let j = 0; j <= 6; j++) {
      const u = (j / 6) * Math.PI * 0.5;
      const q = [Math.cos(k * 0.785) * Math.cos(u) * D, y + Math.sin(u) * D * 1.25, Math.sin(k * 0.785) * Math.cos(u) * D];
      if (p) B.bar(metal('#d8a54a'), p, q, 0.09, F, 5);
      p = q;
    }
  }
  leafy(B, 0, y, 0, F, 3.4, 1);
  B.model('tree', F.clone().multiply(new THREE.Matrix4().makeTranslation(D * 0.3, y, D * 0.2)).multiply(new THREE.Matrix4().makeScale(0.8, 0.8, 0.8)));
  petals(B, F, 0, y + 0.2, 0, R + 2.6, 10, 0.5);
  (B.spinners ||= []).push({ m: F.clone().multiply(new THREE.Matrix4().makeTranslation(0, y + D * 1.25, 0)), k: 2.2 });
  if (names?.length) {
    const t = text(names[Math.floor(r() * names.length)], { fg: '#fff6e0', bg: '#3f7a4a', glow: false });
    sign(B, t, 1.8, 0, y0 + 2.2, R0 + 2.1, F, { max: R0 * 1.8 });
  }
  return y + D * 1.25 + 9;
}

// a ring of solar glass, each leaf tipped to the sky
export function petals(B, F, x, y, z, R, n, tip = 0.6, k = 1) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    for (const [m, s, o] of [[matt('#fdf6e8'), 1, -0.05], [metal('#24488c'), 0.88, 0.03]]) {
      const w = ((TAU * R) / n) * 0.42 * s;
      const L = 2.6 * k * s;
      const sh = new THREE.Shape([[0, -L * 0.5], [w, -L * 0.1], [w * 0.8, L * 0.35], [0, L * 0.62], [-w * 0.8, L * 0.35], [-w, -L * 0.1]].map(([p, q]) => new THREE.Vector2(p, q)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false });
      g.translate(0, 0, o);
      g.rotateX(-Math.PI / 2 + tip);
      g.translate(0, 0, R);
      g.rotateY(a);
      g.translate(x, y + 0.2, z);
      B.put(m, g, F);
    }
  }
}

// the turbines on the roofs, every one of them one draw
export function buildSpinners(C) {
  const l = C.B.spinners || [];
  if (!l.length) return;
  // three blades twisted round a pole
  const pos = [];
  for (let b = 0; b < 3; b++) for (let i = 0; i < 9; i++) {
    const P = (j, s) => {
      const u = j / 9;
      const a = b * 2.094 + u * 1.9 + s * 0.42;
      const R = 0.35 + Math.sin(u * Math.PI) * 0.75;
      return [Math.cos(a) * R, 0.9 + u * 2.6, Math.sin(a) * R];
    };
    const [p, q, m, n] = [P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)];
    pos.push(...p, ...q, ...m, ...p, ...m, ...n);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#fdfaf0', roughness: 0.4, side: THREE.DoubleSide });
  mat.userData.looked = true;
  const im = new THREE.InstancedMesh(g, mat, l.length);
  im.frustumCulled = false;
  const pole = matt('#d8cdb8');
  for (const q of l) C.B.bar(pole, [0, 0, 0], [0, 3.7 * q.k, 0], 0.06 * q.k, q.m, 6);
  const o = new THREE.Matrix4();
  const s = new THREE.Matrix4();
  const lay = (t) => {
    l.forEach((q, i) => {
      s.makeRotationY(t * (1.4 + (i % 4) * 0.3) + i).scale(new THREE.Vector3(q.k, q.k, q.k));
      im.setMatrixAt(i, o.multiplyMatrices(q.m, s));
    });
    im.instanceMatrix.needsUpdate = true;
  };
  lay(0);
  C.scene.add(im);
  let n = 0;
  C.each((t, dt, P) => {
    if (!P.indoor && n++ % 2) lay(t);
  });
}

// ---------- the tallest: each stands clear of its neighbours, on ground nobody was using ----------
const offLine = (x, z, a, b) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};
export function spires(C) {
  const { B } = C;
  const out = [];
  const near = [
    ['razorpay', 26, 22, 186], ['ai', 24, 22, 164], ['ai', 22, 20, 138], ['social', 20, 18, 112], ['razorpay', 22, 20, 146],
    ['films', 25, 25, 128], ['mentorship', 25, 25, 108], ['films', 21, 21, 92], ['mentorship', 21, 21, 84],
  ];
  near.forEach(([key, w, d, H], i) => {
    const D = DISTRICTS.find((q) => q.key === key);
    const cx = D.poly.reduce((a, p) => a + p[0], 0) / D.poly.length;
    const cz = D.poly.reduce((a, p) => a + p[1], 0) / D.poly.length;
    for (let R = 20; R < 210; R += 6) for (let k = 0, m = Math.ceil(R / 5); k < m; k++) {
      const a = (k / m) * TAU + i * 1.7;
      const x = cx + Math.cos(a) * R;
      const z = cz + Math.sin(a) * R;
      const yaw = Math.atan2(cx - x, cz - z);
      if (roadGap(x, z, 40) < Math.max(w, d) * 0.72 + 3) continue;
      if (!C.clear(x, z, w + 7, d + 7, yaw, 5)) continue;
      if (C.zipline && offLine(x, z, ...C.zipline) < Math.hypot(w, d) / 2 + 6) continue;
      const y = ground(x, z);
      let flat = true;
      for (let q = 0; q < 8; q++) if (Math.abs(ground(x + Math.cos(q * 0.785) * w * 0.6, z + Math.sin(q * 0.785) * w * 0.6) - y) > 1.6) flat = false;
      if (!flat) continue;
      out.push(spire(C, x, z, yaw, w, d, H, y, key, rng(900 + i * 31)));
      C.claims.push({ x, z, r: Math.hypot(w, d) / 2 + 2 });
      return;
    }
    console.warn('no room for a spire', key, H);
  });
  return out;
}
function spire(C, x, z, yaw, w, d, H, y, key, r) {
  const { B } = C;
  const F = frameAt(x, y, z, yaw);
  const W = worldFor(key);
  const names = C.names[key];
  const solar = W.name === 'solar';
  const was = B.hue;
  B.hue = W.hue;
  // the foot: an open arcade under a cusped skirt
  const base = 13;
  if (solar) {
    B.cyl(stone(W.paving), w * 0.72, w * 0.7, 1.7, 0, -1.4, 0, F, 24);
    B.cyl(tint(M.solar, '#ffffff', 1.1), w * 0.46, w * 0.46, base - 0.3, 0, 0.3, 0, F, 14);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      B.bar(matt('#fdf6e8'), [Math.cos(a) * w * 0.62, 0, Math.sin(a) * w * 0.62], [Math.cos(a + 0.26) * w * 0.52, base, Math.sin(a + 0.26) * w * 0.52], 0.4, F, 7);
      B.bar(matt('#fdf6e8'), [Math.cos(a) * w * 0.62, 0, Math.sin(a) * w * 0.62], [Math.cos(a - 0.26) * w * 0.52, base, Math.sin(a - 0.26) * w * 0.52], 0.4, F, 7);
    }
    B.cyl(matt('#fdf6e8'), w * 0.58, w * 0.6, 0.8, 0, base, 0, F, 24);
    addBlock(x, z, w * 0.92, w * 0.92, yaw, y - 2, y + H);
    addBlock(x, z, w * 0.92, w * 0.92, yaw + Math.PI / 4, y - 2, y + H);
  } else {
    B.box(stone(W.paving), w + 3.4, 1.7, d + 3.4, 0, -1.4, 0, F);
    B.box(tint(M.cyshop, '#ffffff', 1.35), w, 5, d, 0, 0.3, 0, F);
    B.box(metal('#5a5480'), w + 2, 0.4, d + 2, 0, 5.3, 0, F);
    B.box(neon(W.lights[0]), w + 2.06, 0.1, d + 2.06, 0, 5.42, 0, F);
    B.box(tint(M.cyber, '#ffffff', 1.25), w * 0.96, base - 5.7, d * 0.96, 0, 5.7, 0, F);
    addBlock(x, z, w, d, yaw, y - 2, y + H);
  }
  const boards = [];
  const top = solar ? solarStack(B, F, w, d, base + 0.8, H, r, key, names) : cyberStack(B, F, w, d, base, H, r, key, names, boards);
  B.hue = was;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (const q of boards) (C.screens ||= []).push({ x: x + c * q.x + s * q.z, y: y + q.y, z: z - s * q.x + c * q.z, yaw, w: q.w, h: q.h, y0: y, key });
  return { x, z, key, H: top };
}
