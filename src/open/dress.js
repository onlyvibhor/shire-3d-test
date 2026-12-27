// What makes the streets a cyberpunk Jaipur: carved gateways edged in neon, food stalls and vending walls,
// holograms, copper pipes that surface and dive again, courtyards between the houses, and pods overhead.
import * as THREE from 'three';
import { ROADS, NODES, DISTRICTS, NODE_Y, ground, roadGap, inPoly, rng, nearRoad } from './plan.js';
import { addWall, addFloor } from './phys.js';
import { matt, metal, stone, neon, wallTile, frameAt, text, sign } from './build.js';
import { Site } from './site.js';
import { NEON } from './houses.js';
import { worldFor, skin } from './worlds.js';
import { KINDS, CENTRE, lightArch, pergola, garlands } from './street.js';
import { rosePart } from '../rose.js';

const FOOD = [
  ['Pyaaz kachori', 'a pyaaz kachori'], ['Kulhad chai', 'a kulhad chai'], ['Ghewar', 'a slice of ghewar'], ['Lassi', 'a cold lassi'], ['Mirchi vada', 'a mirchi vada'],
  ['Pani puri', 'a plate of pani puri'], ['Kulfi', 'a malai kulfi'], ['Dal baati', 'some dal baati'], ['Nimbu soda', 'a nimbu soda'], ['Jalebi', 'hot jalebi'],
];
const LINES = ['Fresh off the pan!', 'First one’s on the house.', 'You look like you need two.', 'The neon’s new. The recipe isn’t.', 'Mind the pipe, it’s hot.', 'Everyone stops here on the way to the baori.'];

// ---------- one stall ----------
const stall = (s, r, i) => s.breakable('stall', 7, 2, () => setStall(s, r, i), { cloth: ['#ff5f8a', '#2fb7c4', '#ffb02e'][i % 3], food: true });
function setStall(s, r, i) {
  const B = s.B;
  const c = NEON[i % NEON.length];
  const [name, label] = FOOD[i % FOOD.length];
  s.box(wallTile('#e8907c'), 3, 1, 0.8, 0, 0, 0.5);
  B.box(matt('#fff1dc'), 3.2, 0.08, 1, 0, 1, 0.5, s.F);
  for (const x of [-1.5, 1.5]) for (const z of [-0.9, 0.9]) B.box(metal('#4b3a55'), 0.09, 2.7, 0.09, x, 0, z, s.F);
  // a striped awning
  for (let k = 0; k < 6; k++) {
    const g = new THREE.BoxGeometry(0.56, 0.06, 2.6);
    g.rotateX(0.2);
    g.translate(-1.4 + k * 0.56, 2.72, 0.25);
    B.put(matt(k % 2 ? '#fff4e2' : ['#ff5f8a', '#2fb7c4', '#ffb02e'][i % 3]), g, s.F);
  }
  B.box(neon(c), 3.36, 0.05, 0.05, 0, 2.42, 1.54, s.F);
  sign(B, text(name, { fg: c }), 0.62, 0, 3.4, 0.5, s.F, { max: 3.4 });
  for (const x of [-1.2, 1.2]) B.bar(metal('#4b3a55'), [x, 2.7, 0.44], [x, 3.7, 0.44], 0.035, s.F);
  // pots, jars, a steamer
  for (let k = 0; k < 4; k++) B.cyl(metal(k % 2 ? '#d8a54a' : '#c07a50'), 0.2, 0.15, 0.26 + (k % 3) * 0.08, -1.1 + k * 0.72, 1.08, 0.5, s.F, 10);
  B.box(matt('#d9785f'), 1.2, 1.7, 0.5, 0.8, 0, -1.1, s.F);
  B.box(neon('#ffd27a'), 1, 0.5, 0.04, 0.8, 1, -0.84, s.F);
  s.block(3, 2, 0, 0, 1.2, 0.1);
  s.npc(-0.4, 0, -0.35, 0, i % 3 ? 'talk' : 'wave', { role: name, lines: [LINES[i % LINES.length], LINES[(i + 2) % LINES.length]] });
  s.act(0, 0, 1.7, { kind: 'food', verb: 'Try', label, r: 1.7 });
}
// two humming machines
const vending = (s, r, i) => s.breakable('machine', 9, 1.6, () => setVending(s, r, i));
function setVending(s, r, i) {
  const B = s.B;
  for (const [x, c] of [[-0.62, NEON[i % 5]], [0.62, NEON[(i + 2) % 5]]]) {
    B.box(metal('#3a2c4c'), 1.1, 2.1, 0.8, x, 0, 0, s.F);
    B.box(matt('#120c20'), 0.72, 1.2, 0.04, x - 0.1, 0.72, 0.4, s.F);
    for (let k = 0; k < 9; k++) B.box(neon(NEON[(k + i) % 5]), 0.13, 0.22, 0.05, x - 0.32 + (k % 3) * 0.22, 0.8 + Math.floor(k / 3) * 0.38, 0.41, s.F);
    B.box(neon(c), 1.1, 0.14, 0.05, x, 1.94, 0.4, s.F);
    B.box(neon(c), 0.05, 2, 0.05, x + 0.53, 0, 0.4, s.F);
  }
  B.box(stone('#c67865'), 2.7, 0.14, 1.1, 0, -0.06, 0, s.F);
  s.block(2.4, 0.8, 0, 0, 2.1, 0);
  s.act(0, 0, 1.2, { kind: 'food', verb: 'Buy', label: 'a fizzy masala soda', r: 1.5 });
}
// a tree in a carved planter you can sit on
function planter(s, r, i) {
  s.box(stone(i % 2 ? '#e8a792' : '#f3c3ad'), 2.6, 0.55, 2.6, 0, 0, 0);
  s.B.box(neon(NEON[i % 5]), 2.64, 0.05, 2.64, 0, 0.1, 0, s.F);
  s.kit('tree', 0, 0.5, 0, r() * 6, 0.75 + r() * 0.35);
  s.post(0.25, 0, 0, 3, 0);
  s.act(0, 0, 1.7, { kind: 'sit', verb: 'Sit', label: 'by the tree', r: 1.3, seat: { yaw: s.yaw, h: 0.5 } });
}
// pipes that come up, bend over and go down again
function pipes(s, r, i) {
  const B = s.B;
  const cu = metal(i % 2 ? '#c07a50' : '#5f9f8c');
  for (let k = 0; k < 3; k++) {
    const h = 1.3 + k * 0.55;
    const z = -0.4 + k * 0.4;
    const x0 = -1.5 + k * 0.2;
    const x1 = 1.5 - k * 0.25;
    B.bar(cu, [x0, -0.2, z], [x0, h, z], 0.13, s.F, 9);
    B.bar(cu, [x0, h, z], [x1, h, z], 0.13, s.F, 9);
    B.bar(cu, [x1, h, z], [x1, -0.2, z], 0.13, s.F, 9);
    for (const x of [x0, x1]) B.ball(cu, 0.16, x, h, z, s.F);
    for (const x of [x0, x1]) B.cyl(metal('#7a5a4c'), 0.21, 0.21, 0.1, x, 0.35, z, s.F, 9);
  }
  const g = new THREE.TorusGeometry(0.26, 0.04, 6, 16);
  g.translate(-0.3, 1.86, 0.62);
  B.put(neon('#ff4f4f'), g, s.F);
  B.box(neon(NEON[i % 5]), 0.5, 0.3, 0.05, 0.6, 1.62, 0.2, s.F);
  s.block(3.3, 1.1, 0, 0, 2.3, 0);
}
// a carved post with a hologram turning above it
function holoPost(s, r, i, holos) {
  const B = s.B;
  B.cyl(stone('#c67865'), 0.62, 0.5, 0.5, 0, 0, 0, s.F, 8);
  B.cyl(stone('#f0b7a0'), 0.36, 0.4, 0.7, 0, 0.5, 0, s.F, 8);
  B.cyl(neon(NEON[i % 5]), 0.42, 0.42, 0.07, 0, 1.2, 0, s.F, 12);
  s.post(0.5, 0, 0, 2.2, 0);
  holos.push([s.x, s.y + 2.3, s.z, i]);
}

// ---------- a gateway over a road ----------
function gateway(C, F, half, y0, name, key) {
  const { B } = C;
  const W = worldFor(key);
  const c = W.lights[1];
  const sunny = W.quiet ? '#ffb02e' : W.lights[0];
  const wide = half * 2; // clear width, pavements and all
  const T = 2.4;
  const pier = 2.3;
  const spring = 5.2;
  const rise = 3.9;
  const top = 11.2;
  // a cusped arch: a row of scallops along an ellipse
  const pts = [];
  const cusps = 9;
  for (let i = 0; i <= cusps * 6; i++) {
    const a = Math.PI - (i / (cusps * 6)) * Math.PI;
    const f = (i % 6) / 6;
    const k = 1 - 0.055 * (1 - Math.sin(f * Math.PI)) - (i && i < cusps * 6 && i % 6 === 0 ? 0.02 : 0);
    pts.push([Math.cos(a) * half * k, spring + Math.sin(a) * rise * k]);
  }
  const sh = new THREE.Shape();
  sh.moveTo(-half - pier, -3);
  sh.lineTo(-half - pier, top);
  sh.lineTo(half + pier, top);
  sh.lineTo(half + pier, -3);
  sh.lineTo(half, -3);
  for (const p of [...pts].reverse()) sh.lineTo(p[0], p[1]);
  sh.lineTo(-half, -3);
  const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false });
  g.translate(0, 0, -T / 2);
  B.put(W.name === 'cyber' ? metal('#2d2a4a') : skin(key).stone, g, F);
  for (const e of [-1, 1]) {
    for (let i = 0; i < pts.length - 1; i++) B.bar(neon(c), [pts[i][0] * 1.02, pts[i][1] + 0.12, e * (T / 2 + 0.05)], [pts[i + 1][0] * 1.02, pts[i + 1][1] + 0.12, e * (T / 2 + 0.05)], 0.075, F, 5);
    for (const s of [-1, 1]) {
      B.box(neon(c), 0.1, spring, 0.1, s * (half + 0.12), 0.1, e * (T / 2 + 0.05), F);
      // sun wheels in the shoulders
      const w = new THREE.TorusGeometry(1, 0.07, 5, 28);
      w.translate(s * (half * 0.8), 9.05, e * (T / 2 + 0.06));
      B.put(neon(sunny), w, F);
      for (let q = 0; q < 6; q++) B.bar(neon(sunny), [s * half * 0.8, 9.05, e * (T / 2 + 0.06)], [s * half * 0.8 + Math.cos(q * 1.047) * 0.95, 9.05 + Math.sin(q * 1.047) * 0.95, e * (T / 2 + 0.06)], 0.03, F, 4);
      B.box(metal('#c07a50'), 0.22, top - 0.6, 0.22, s * (half + pier - 0.4), 0.3, e * (T / 2 + 0.12), F);
    }
    B.box(matt('#1d1430'), Math.min(wide * 0.62, 11), 1.5, 0.2, 0, 9.35, e * (T / 2 + 0.05), F);
    sign(B, text(name, { fg: '#ffe9c4' }), 1.15, 0, 10.1, e * (T / 2 + 0.18), F, { yaw: e > 0 ? 0 : Math.PI, max: Math.min(wide * 0.58, 10.4) });
  }
  B.box(skin(key).pale, wide + pier * 2 + 1, 0.4, T + 1, 0, top, 0, F);
  B.box(neon(c), wide + pier * 2 + 1.04, 0.08, T + 1.04, 0, top - 0.1, 0, F);
  for (const x of [-half - pier / 2, 0, half + pier / 2]) rosePart(B, 'chhatri', x, top + 0.4, 0, 0, x ? 0.75 : 1.05, F);
  const e = F.elements;
  const yaw = Math.atan2(e[8], e[0]);
  for (const s of [-1, 1]) {
    const lx = s * (half + pier / 2);
    addWall(e[12] + e[0] * lx, e[14] + e[2] * lx, pier, T, yaw, y0 - 3, y0 + top);
  }
}

// ---------- a holographic shape for each part of the work ----------
const lathe = (p) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 28);
function shape(key) {
  const flat = (pts, d = 0.9) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return [g];
  };
  switch (key) {
    case 'awards': return [lathe([[1.7, -4], [1.7, -3.4], [0.5, -3], [0.4, -1.2], [1.6, -0.4], [2.6, 1.4], [2.9, 3.6]])];
    case 'social': {
      const s = new THREE.Shape();
      s.moveTo(0, -3.2);
      s.bezierCurveTo(-5.4, 0.6, -3.2, 4.4, 0, 1.9);
      s.bezierCurveTo(3.2, 4.4, 5.4, 0.6, 0, -3.2);
      const g = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 16 });
      return [g.translate(0, 0, -0.6)];
    }
    case 'art': return [new THREE.SphereGeometry(1.7, 24, 16), new THREE.TorusGeometry(3.6, 0.14, 8, 60).scale(1, 0.55, 1), new THREE.TorusGeometry(2.4, 0.1, 8, 48)];
    case 'ai': return [new THREE.IcosahedronGeometry(3, 1), new THREE.TorusGeometry(4.2, 0.1, 8, 60).rotateX(1.2), new THREE.TorusGeometry(4.6, 0.1, 8, 60).rotateX(-1.1)];
    case 'films': {
      const l = [new THREE.TorusGeometry(3.4, 0.5, 8, 48), new THREE.CylinderGeometry(0.7, 0.7, 0.8, 20).rotateX(Math.PI / 2)];
      for (let i = 0; i < 5; i++) l.push(new THREE.TorusGeometry(0.75, 0.16, 8, 24).translate(Math.cos(i * 1.257) * 1.9, Math.sin(i * 1.257) * 1.9, 0));
      return l;
    }
    case 'grofers': return [...flat([[-2.6, -3], [2.6, -3], [3, 2.4], [-3, 2.4]], 2.2), new THREE.TorusGeometry(1.3, 0.16, 8, 30, Math.PI).translate(0, 2.4, 0)];
    case 'mentorship': return flat([[-3.4, -1.6], [-1.4, -1.6], [-2, -3.4], [0.6, -1.6], [3.4, -1.6], [3.4, 2.6], [-3.4, 2.6]], 0.9);
    case 'razorpay': return flat([[0.6, 4], [-2.6, -0.6], [-0.3, -0.6], [-1.2, -4], [2.6, 1], [0.4, 1]], 1);
    default: return null;
  }
}
const holoMat = (color, k = 1) => new THREE.ShaderMaterial({
  uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 }, k: { value: k } },
  vertexShader: 'varying vec3 n; varying vec3 v; varying float y; void main(){ n = normalize(normalMatrix*normal); vec4 p = modelViewMatrix*vec4(position,1.); v = normalize(-p.xyz); y = (modelMatrix*vec4(position,1.)).y; gl_Position = projectionMatrix*p; }',
  fragmentShader: 'uniform vec3 c; uniform float t; uniform float k; varying vec3 n; varying vec3 v; varying float y; void main(){ float f = 1.-abs(dot(n,v)); float s = .72+.28*sin(y*9.-t*4.); gl_FragColor = vec4(c*1.3, (.2+.75*f*f)*s*k); }',
  transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide, toneMapped: false,
});

export function buildGates(C) {
  let gates = 0;
  const take = (x, z, q) => C.claims.push({ x, z, r: q });
  // ----- a gateway where a road comes into a district -----
  for (const rd of ROADS) {
    if (rd.raised || rd.half < 6 || rd.highway) continue;
    const N = rd.s.length;
    for (const [end, dir] of [[rd.a, 1], [rd.b, -1]]) {
      const D = DISTRICTS.find((d) => d.key === end);
      if (!D) continue;
      let at = -1;
      for (let i = 16; i < N / 2 - 3 && at < 0; i++) {
        const p = rd.s[dir > 0 ? i : N - 1 - i];
        if (!inPoly(D.poly, p.x, p.z) || i > 34) at = i;
      }
      if (at < 0) at = Math.floor(N / 2) - 4;
      for (let i = at; i > 13; i--) {
        const p = rd.s[dir > 0 ? i : N - 1 - i];
        const o = rd.half + rd.walk + 1.4;
        const sides = [1, -1].map((e) => [p.x - p.tz * o * e, p.z + p.tx * o * e]);
        const ok = sides.every(([x, z]) => {
          if (ground(x, z) < -0.5 || C.claims.some((c) => (c.house ? Math.hypot(c.x - x, c.z - z) < Math.min(c.w, c.d) / 2 + 2.4 : Math.hypot(c.x - x, c.z - z) < c.r + 1.6))) return false;
          let hit = false;
          for (const q of ROADS) if (q !== rd) for (let k = 0; k < q.s.length; k += 2) if (Math.hypot(q.s[k].x - x, q.s[k].z - z) < q.half + q.walk + 2) hit = true;
          return !hit;
        });
        // nothing overhead either
        const low = ROADS.some((q) => q.raised && q.s.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < q.half + rd.half + 6));
        if (!ok || low) continue;
        gateway(C, frameAt(p.x, p.y, p.z, Math.atan2(p.tx, p.tz)), rd.half + rd.walk + 0.2, p.y, D.name, D.key);
        for (const [x, z] of sides) take(x, z, 1.8);
        gates++;
        break;
      }
    }
  }
  return gates;
}

export function dressCity(C) {
  const { B } = C;
  const r = rng(77);
  const holos = [];
  let n = 0;
  const count = { bits: 0, courts: 0 };
  // is a round spot clear of the houses' own walls, and of everything else that's been set down?
  const free = (x, z, q) => {
    if (roadGap(x, z, 8) < q - 0.2 || ground(x, z) < -0.2) return false;
    for (const c of C.claims) {
      if (c.house) {
        const dx = x - c.x;
        const dz = z - c.z;
        if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
        const co = Math.cos(c.yaw);
        const si = Math.sin(c.yaw);
        if (Math.abs(dx * co - dz * si) < c.w / 2 + q + 0.5 && Math.abs(dx * si + dz * co) < c.d / 2 + q + 1) return false;
      } else if (Math.hypot(c.x - x, c.z - z) < c.r + q) return false;
    }
    return true;
  };
  const take = (x, z, q) => C.claims.push({ x, z, r: q });

  // ----- the strip between the pavement and the fronts -----
  const kinds = [stall, vending, planter, pipes, holoPost, stall, planter];
  for (const rd of ROADS) {
    if (rd.raised || rd.walk < 1.5) continue;
    for (let i = 9; i < rd.s.length - 8; i += 3) for (const e of [-1, 1]) {
      const p = rd.s[i];
      const D = !p.up && DISTRICTS.find((d) => inPoly(d.poly, p.x, p.z));
      if (!D) continue;
      const o = (rd.half + rd.walk + 1.75) * e;
      const x = p.x - p.tz * o;
      const z = p.z + p.tx * o;
      // (every other one belongs to that district's own world)
      const W = worldFor(D.key);
      const own = n % 2 ? KINDS[W.name][(n >> 1) % 3] : null;
      let f = own?.[0] || kinds[(n >> 1) % kinds.length];
      if (W.quiet && (f === vending || f === holoPost)) f = planter;
      const q = own?.[1] || (f === stall ? 1.75 : f === holoPost ? 0.9 : 1.5);
      if (!free(x, z, q)) continue;
      if (r() < 0.15) continue;
      const yaw = Math.atan2(p.tz * e, -p.tx * e);
      f(new Site(C, x, z, yaw, ground(x, z) + 0.02), r, n, holos);
      take(x, z, q + 1.1);
      n++;
      count.bits++;
    }
  }

  // ----- over the roads: arches of light, pergolas, garlands -----
  let arches = 0;
  for (const rd of ROADS) {
    if (rd.raised || rd.walk < 1.5 || rd.half < 5) continue;
    let last = -99;
    for (let i = 12; i < rd.s.length - 12; i++) {
      const p = rd.s[i];
      if (p.up || i - last < 15) continue;
      const D = DISTRICTS.find((d) => inPoly(d.poly, p.x, p.z));
      if (!D) continue;
      const half = rd.half + rd.walk + 0.1;
      const ok = [1, -1].every((e) => {
        const x = p.x - p.tz * (half + 0.4) * e;
        const z = p.z + p.tx * (half + 0.4) * e;
        return ground(x, z) > -0.2 && Math.abs(ground(x, z) - p.y) < 1 && roadGap(x, z, 8) > 0.05 && free(x, z, 0.35);
      });
      if (!ok || ROADS.some((q) => q !== rd && q.s.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < q.half + half + 3))) continue;
      last = i;
      const W = worldFor(D.key);
      const F = frameAt(p.x, p.y, p.z, Math.atan2(p.tx, p.tz));
      if (W.name === 'cyber') lightArch(B, F, half, arches, D.key);
      else if (W.name === 'solar') pergola(B, F, half, arches);
      else garlands(B, F, half, arches);
      for (const e of [1, -1]) {
        const x = p.x - p.tz * (half + 0.35) * e;
        const z = p.z + p.tx * (half + 0.35) * e;
        C.post(x, z, 0.3, p.y - 1, p.y + 7);
        take(x, z, 1);
      }
      arches++;
    }
  }
  count.over = arches;

  // ----- courtyards in the gaps behind the fronts -----
  for (const D of DISTRICTS) {
    let made2 = 0;
    const xs = D.poly.map((p) => p[0]);
    const zs = D.poly.map((p) => p[1]);
    const spots = [];
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 7) for (let z = Math.min(...zs); z < Math.max(...zs); z += 7) spots.push([r(), x, z]);
    // (in no order, so they spread over the district)
    for (const [, x, z] of spots.sort((a, b) => a[0] - b[0])) {
      const R = 6.4;
      if (made2 > 11 || !inPoly(D.poly, x, z) || !free(x, z, R + 0.6)) continue;
      const p = nearRoad(x, z);
      const hs = [0, 1, 2, 3].map((k) => ground(x + Math.cos(k * 1.57) * R, z + Math.sin(k * 1.57) * R));
      const y = Math.max(...hs) + 0.06;
      if (y - Math.min(...hs) > 0.5) continue;
      const s = new Site(C, x, z, Math.atan2(p.x - x, p.z - z), y);
      const W = worldFor(D.key);
      B.cyl(stone(W.paving), R, R, 0.8, 0, -0.78, 0, s.F, 8);
      addFloor(x, z, R * 1.75, R * 1.75, s.yaw, y + 0.02);
      const g = new THREE.RingGeometry(R - 0.35, R - 0.2, 8, 1);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.05, 0);
      B.put(neon(W.lights[made2 % 5]), g, s.F);
      const kind = made2 % 2 ? (made2 + D.key.length) % 4 : 9;
      if (kind === 9) {
        // that world's own centrepiece
        CENTRE[W.name](s, r, made2);
        for (const a of [0.8, 2.4, 3.9, 5.5]) s.bench(Math.sin(a) * 5, Math.cos(a) * 5, a + Math.PI);
      } else if (kind === 0) {
        // a fountain between four trees
        B.cyl(stone('#ffc9b4'), 2, 2, 0.5, 0, 0, 0, s.F, 16);
        B.cyl(neon('#35d5e8'), 1.75, 1.75, 0.04, 0, 0.5, 0, s.F, 16);
        B.cyl(stone('#ffc9b4'), 0.2, 0.8, 1.2, 0, 0.5, 0, s.F, 10);
        s.post(2, 0, 0, 1.2, 0);
        for (const [a, b] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]]) planter(s.sub(a, 0, b, Math.atan2(-a, -b)), r, made2);
      } else if (kind === 1) {
        for (const [a, b] of [[-3, -2.6], [2.6, -3], [0, 2.6]]) s.table(a, 0, b, { umbrella: ['#ff7eb0', '#ffd34d', '#4fc4c0'][made2 % 3] });
        for (const [a, b] of [[-4.6, 0], [4.6, 0], [0, -4.8]]) B.box(metal('#4b3a55'), 0.12, 4.2, 0.12, a, 0, b, s.F);
        s.stringLights(-4.6, 4.1, 0, 4.6, 4.1, 0);
        s.stringLights(-4.6, 4.1, 0, 0, 4.1, -4.8);
        s.stringLights(4.6, 4.1, 0, 0, 4.1, -4.8, 0.7, '#ff9ac4');
      } else if (kind === 2) {
        stall(s.sub(-2.2, 0, -2, 0.4), r, made2 * 3 + 1);
        stall(s.sub(2.4, 0, -2.2, -0.4), r, made2 * 3 + 2);
        s.bench(0, 3.2, Math.PI);
      } else {
        // a machine that waters the garden: pipes, a tank and a dish
        B.cyl(metal('#5f9f8c'), 1.3, 1.3, 3.4, 0, 1.6, 0, s.F, 16);
        B.ball(metal('#5f9f8c'), 1.3, 0, 5, 0, s.F, true, 0.5);
        for (const a of [0, 1.57, 3.14, 4.71]) B.bar(metal('#7a5a4c'), [Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3], [Math.cos(a) * 1.2, 2, Math.sin(a) * 1.2], 0.1, s.F);
        B.cyl(neon(NEON[made2 % 5]), 1.33, 1.33, 0.1, 0, 3.2, 0, s.F, 20);
        s.post(1.4, 0, 0, 5, 0);
        pipes(s.sub(-3.6, 0, 0, 1.57), r, made2);
        holoPost(s.sub(3.8, 0, 0), r, made2, holos);
      }
      take(x, z, R);
      made2++;
      count.courts++;
    }
    // gardens in what ground is left: a tree or a bed of flowers, and grass round them
    const petal = ['#ff5f9a', '#ffd34d', '#ff7a2e', '#c69bff', '#ff9ec0', '#fff0a0'];
    for (const [k, x0, z0] of spots) {
      const x = x0 + (k - 0.5) * 5;
      const z = z0 + (r() - 0.5) * 5;
      if (!inPoly(D.poly, x, z) || !free(x, z, 2.2)) continue;
      const y = ground(x, z);
      if (k < (worldFor(D.key).name === 'cyber' ? 0.12 : 0.42)) {
        const big = 0.75 + r() * 0.5;
        B.kit('tree', x, y - 0.05, z, k * 14, big);
        Object.assign(C.post(x, z, 0.3, y - 1, y + 4), { kind: 'tree', k: big });
      } else if (k < 0.8) {
        const pet = petal[Math.floor(r() * petal.length)];
        for (let i = 0; i < 12; i++) {
          const a = r() * 6.28;
          const q = Math.sqrt(r()) * 2.4;
          B.kit(`flower${pet}`, x + Math.cos(a) * q, y, z + Math.sin(a) * q, r() * 6, 0.8 + r() * 0.5);
        }
      }
      for (let i = 0; i < 4; i++) B.kit('tuft', x + (r() - 0.5) * 5, y - 0.03, z + (r() - 0.5) * 5, r() * 6, 0.8 + r() * 0.7);
      take(x, z, 2.2);
    }
  }

  // ----- small holograms: one draw for all of each shape -----
  const mats = [];
  const small = [new THREE.OctahedronGeometry(0.62), new THREE.TorusKnotGeometry(0.42, 0.11, 64, 8), new THREE.IcosahedronGeometry(0.6), new THREE.ConeGeometry(0.55, 1.1, 5), new THREE.TorusGeometry(0.5, 0.16, 8, 30)];
  const sets = small.map((g, k) => {
    const list = holos.filter((h) => h[3] % 5 === k);
    if (!list.length) return null;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON[k]).multiplyScalar(1.25), transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false });
    mat.userData.looked = true;
    const m = new THREE.InstancedMesh(g, mat, list.length);
    m.frustumCulled = false;
    C.scene.add(m);
    return { m, list };
  }).filter(Boolean);
  // ----- big ones, over the middle of each district -----
  const big = [];
  DISTRICTS.forEach((D, i) => {
    const parts = shape(D.key);
    if (!parts) return;
    const mat = holoMat(NEON[i % 5]);
    mat.userData.looked = true;
    mats.push(mat);
    const g = new THREE.Group();
    for (const p of parts) g.add(new THREE.Mesh(p, mat));
    const y = NODE_Y[D.key] + 27;
    g.position.set(NODES[D.key][0], y, NODES[D.key][1]);
    g.scale.setScalar(1.7);
    const beam = holoMat(NEON[i % 5], 0.22);
    beam.userData.looked = true;
    mats.push(beam);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 0.6, 17, 24, 1, true), beam);
    cone.position.set(NODES[D.key][0], NODE_Y[D.key] + 11.5, NODES[D.key][1]);
    C.scene.add(g, cone);
    big.push({ g, y, i });
  });

  // ----- pods: little domed shuttles on loops above the roofs -----
  const loops = [];
  const over = (keys, y, bend) => new THREE.CatmullRomCurve3(keys.map((k, i) => new THREE.Vector3(NODES[k][0] + bend * (i % 2 ? 1 : -1), y + (i % 3) * 5, NODES[k][1] + bend * (i % 3 ? 0.6 : -0.8))), true);
  loops.push(over(['razorpay', 'ai', 'art', 'awards', 'plaza', 'social', 'films'], 44, 24), over(['grofers', 'awards', 'razorpay', 'social', 'plaza'], 33, -30), over(['mentorship', 'grofers', 'plaza', 'awards', 'art'], 30, 26));
  const each = 11;
  const body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10).scale(1.15, 0.75, 1.9), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.3, metalness: 0.45 }), loops.length * each);
  const glow = new THREE.InstancedMesh(new THREE.TorusGeometry(1.25, 0.09, 5, 26).rotateX(Math.PI / 2).scale(1, 1, 1.5).translate(0, -0.3, 0), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), loops.length * each);
  const dome = new THREE.InstancedMesh(new THREE.SphereGeometry(0.8, 14, 8, 0, 6.3, 0, 1.6).scale(1, 0.9, 1.3).translate(0, 0.42, 0.15), new THREE.MeshStandardMaterial({ color: '#243a5e', roughness: 0.08, metalness: 0.7 }), loops.length * each);
  for (const m of [body, glow, dome]) {
    m.frustumCulled = false;
    m.material.userData.looked = true;
    for (let i = 0; i < loops.length * each; i++) m.setColorAt(i, new THREE.Color(m === glow ? NEON[i % 5] : m === dome ? '#ffffff' : ['#f6c6b4', '#e9907c', '#8fd3c8', '#ffe0a8'][i % 4]));
    C.scene.add(m);
  }
  const speeds = loops.map((l) => 15 / l.getLength());
  const o = new THREE.Object3D();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  let tick = 0;
  C.each((t, dt, P) => {
    if (P.indoor) return;
    for (const m of mats) m.uniforms.t.value = t;
    for (const g of big) {
      g.g.rotation.y = t * 0.35 + g.i;
      g.g.position.y = g.y + Math.sin(t * 0.7 + g.i) * 0.6;
    }
    if (tick++ % 2) return;
    for (const { m, list } of sets) {
      list.forEach(([x, y, z, i], k) => {
        o.position.set(x, y + Math.sin(t * 1.4 + i) * 0.1, z);
        o.rotation.set(0.3, t * 0.9 + i, 0);
        o.scale.setScalar(1);
        o.updateMatrix();
        m.setMatrixAt(k, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    loops.forEach((l, j) => {
      for (let k = 0; k < each; k++) {
        const u = (t * speeds[j] + k / each) % 1;
        l.getPointAt(u, a);
        l.getPointAt((u + 0.004) % 1, b);
        o.position.copy(a);
        o.lookAt(b);
        o.scale.setScalar(1.25);
        o.updateMatrix();
        for (const m of [body, glow, dome]) m.setMatrixAt(j * each + k, o.matrix);
      }
    });
    for (const m of [body, glow, dome]) m.instanceMatrix.needsUpdate = true;
  });
  return count;
}
