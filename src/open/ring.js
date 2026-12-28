// The outer ring: six lanes right round the city with no traffic on them, three great roundabouts with a
// plaza to play in inside each, a banked speedway and a drag strip out on the water. (Where they run is in
// plan.js; the races on them in races.js.) Speed traps and jumps along the way keep your best.
import * as THREE from 'three';
import { ROADS, NODES, NODE_R, CIRCLES, CRESTS, ground, rawHeight, roadsAt, SEA } from './plan.js';
import { addWall, addPost, addTop, addFloor } from './phys.js';
import { matt, metal, stone, neon, tint, M, frameAt, text, sign } from './build.js';
import { rosePart } from '../rose.js';
import { sweep, shared } from './land.js';
import { Site } from './site.js';
import { CARS, MOTO } from '../carspecs.js';

const main = ROADS.find((r) => r.part === 'main');
const oval = ROADS.find((r) => r.part === 'oval');
const strip = ROADS.find((r) => r.part === 'strip');
const nearest = (s, x, z) => s.reduce((m, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(s[m].x - x, s[m].z - z) ? i : m), 0);
// a spot beside a piece of road: o to its right
const beside = (p, o) => [p.x - p.tz * o, p.y + o * p.bk, p.z + p.tx * o];
const inPlaza = (x, z, m = 0) => CIRCLES.some((c) => Math.hypot(c.x - x, c.z - z) < c.r - 6 + m);

export function buildRing(C) {
  const { B } = C;
  // (the same tarmac as in town, its patches further apart: nobody wants to count them at two hundred)
  const tar = { userData: { ...tint(M.road, '#77717b').userData, tile: { ...M.road.userData.tile, w: 23, h: 23 } } };
  const white = matt('#fff8ea');
  const red = matt('#c2453a');
  const rose = stone('#e9a493');
  const cap = matt('#fff1e2');
  const deck = stone('#b5695b');
  const pale = stone('#ffc9b4');
  const brass = metal('#c9a26a');

  for (const r of ROADS) {
    if (!r.ring) continue;
    const s = r.s;
    const n = s.length;
    const h = r.half;
    const slim = r.part === 'link';
    const lift = { main: 0.06, oval: 0.06, arc: 0.075, strip: 0.066, link: 0.088 }[r.part] + r.id * 0.0003;
    // (where it lies wholly on another it isn't drawn twice)
    const under = s.map((p) => r.part !== 'main' && r.part !== 'oval' && [-1, 0, 1].every((e) => {
      const [x, y, z] = beside(p, e * h);
      return shared(r, x, z, y);
    }));
    const off = s.map((p) => (r.a ? Math.hypot(NODES[r.a][0] - p.x, NODES[r.a][1] - p.z) : 1e9));
    const bend = s.map((p, i) => {
      const a = s[Math.max(0, i - 3)];
      const b = s[Math.min(n - 1, i + 3)];
      return (a.tx * b.tz - a.tz * b.tx) / 6 / 4;
    });
    for (let i = 0; i < n - 1; i++) {
      const p = s[i];
      const q = s[i + 1];
      if (under[i] && under[i + 1]) continue;
      sweep(B, tar, s, i, i + 1, [[-h, 0], [h, 0]], lift);
      if (Math.min(off[i], off[i + 1]) < NODE_R - 0.5) continue;
      // lanes
      if (r.part === 'strip') {
        for (const o of [-5, 0, 5]) sweep(B, white, s, i, i + 1, [[o - 0.09, 0], [o + 0.09, 0]], 0.11, true);
      } else if (!slim) {
        if (r.part !== 'oval') for (const o of [-0.24, 0.24]) sweep(B, white, s, i, i + 1, [[o - 0.08, 0], [o + 0.08, 0]], 0.11, true);
        if (i % 3 === 0) for (const o of r.part === 'oval' ? [-h / 3, h / 3] : [-h / 3, h / 3, -h * 0.66, h * 0.66]) sweep(B, white, s, i, i + 1, [[o - 0.09, 0], [o + 0.09, 0]], 0.11, true);
      } else if (i % 3 === 0) sweep(B, white, s, i, i + 1, [[-0.09, 0], [0.09, 0]], 0.11, true);
      for (const e of [-1, 1]) {
        const [x, y, z] = beside(p, e * h);
        const [x2, , z2] = beside(q, e * h);
        const open = shared(r, x, z, y) || shared(r, x2, z2, y);
        // the edge: a white line, and kerbs in red and ivory round the bends
        if (!open) {
          const kerbs = !slim && Math.abs(bend[i]) > 0.004;
          const w = kerbs ? 0.9 : 0.18;
          sweep(B, kerbs && i % 2 ? red : white, s, i, i + 1, e > 0 ? [[h - 0.3 - w, 0], [h - 0.3, 0]] : [[-h + 0.3, 0], [-h + 0.3 + w, 0]], 0.112, true);
        }
        // its side: deep enough that a leaning bend never shows a gap under it
        const deep = 1.2 + 2 * h * Math.abs(p.bk);
        sweep(B, deck, s, i, i + 1, e > 0 ? [[h + 0.32, 0.05], [h + 0.32, -deep], [0, -deep - 0.3]] : [[0, -deep - 0.3], [-h - 0.32, -deep], [-h - 0.32, 0.05]], 0);
        if (open || inPlaza((x + x2) / 2, (z + z2) / 2)) continue;
        // a low wall, capped, that you can lean on at two hundred
        const a = e > 0 ? h : -h - 0.34;
        sweep(B, rose, s, i, i + 1, [[a, 0], [a, 0.86], [a + 0.34, 0.86], [a + 0.34, -0.1]], 0);
        sweep(B, cap, s, i, i + 1, [[a - 0.05, 0.86], [a - 0.05, 0.97], [a + 0.39, 0.97], [a + 0.39, 0.86]], 0, true);
        const m = [(x + x2) / 2 - p.tz * e * 0.17, (z + z2) / 2 + p.tx * e * 0.17];
        addWall(m[0], m[1], Math.hypot(x2 - x, z2 - z) + 0.1, 0.34, -Math.atan2(p.tz, p.tx), y - 1.2, y + 1);
      }
      // piers, with an arch's shoulders on each
      if (i % 9 === 4 && p.up && p.y - ground(p.x, p.z) > 2) {
        const low = p.y - 1.5 - 2 * h * Math.abs(p.bk);
        for (const e of slim ? [0] : [-1, 1]) {
          const [x, , z] = beside(p, e * h * 0.6);
          let ok = true;
          roadsAt(x, z, (o, oy, d) => {
            if (o !== r && oy < p.y - 2.5 && d < o.half + o.walk + 0.8) ok = false;
          });
          for (const [nx, nz] of Object.values(NODES)) if (Math.hypot(nx - x, nz - z) < NODE_R + 1.6) ok = false;
          if (!ok) continue;
          const gy = Math.min(rawHeight(x, z), ground(x, z)) - 0.5;
          B.cyl(deck, 1.15, 0.95, low - gy, x, gy, z, null, 10);
          B.cyl(pale, 1.6, 1.6, 0.6, x, Math.max(gy + 0.5, SEA - 0.2), z, null, 10);
          B.cyl(pale, 1.1, 1.9, 0.9, x, low - 0.9, z, null, 10);
          addPost(x, z, 1.2, gy, low);
        }
      }
      if (!slim && i % 14 === 6 && !inPlaza(p.x, p.z, 24)) {
        const e = (i / 14) % 2 < 1 ? 1 : -1;
        const [x, y, z] = beside(p, e * (h + 0.75));
        if (!shared(r, x, z, y)) B.kit('lamp', x, y + 0.1, z, Math.atan2(p.tz * e, -p.tx * e), 1.35);
      }
    }
  }

  // ---------- gateways over the road ----------
  // two rose towers and a beam; `name` to read as you go under. Returns its frame
  function gateway(p, h, name, { small = false, both = true, color = rose } = {}) {
    const F = frameAt(p.x, p.y, p.z, Math.atan2(p.tx, p.tz));
    const T = small ? 7.4 : 9.4;
    const w = small ? 1.1 : 2.2;
    const X = h + 0.5 + w / 2;
    for (const e of [-1, 1]) {
      const [x, , z] = beside(p, e * X);
      const g = Math.min(ground(x, z), p.y) - 1;
      B.box(color, w, T + p.y - g, w, -e * X, g - p.y, 0, F);
      B.box(cap, w + 0.5, 0.3, w + 0.5, -e * X, T, 0, F);
      addWall(x, z, w, w, Math.atan2(p.tx, p.tz), g, p.y + T);
      if (!small) rosePart(B, 'chhatri', -e * X, T + 0.3, 0, 0, 0.72, F), rosePart(B, 'bay1', -e * X, 3.4, w / 2, 0, 0.7, F), rosePart(B, 'bay1', -e * X, 3.4, -w / 2, Math.PI, 0.7, F);
    }
    const H = small ? 1.3 : 2;
    B.box(color, X * 2 - w, H, w * 0.6, 0, T - H - 0.2, 0, F);
    B.box(brass, X * 2 - w, 0.12, w * 0.6 + 0.1, 0, T - H - 0.3, 0, F);
    B.box(brass, X * 2 - w, 0.12, w * 0.6 + 0.1, 0, T - 0.2, 0, F);
    const t = text(name.toUpperCase(), { fg: '#fff1d6' });
    for (const e of both ? [1, -1] : [-1]) {
      const G = frameAt(p.x, p.y, p.z, Math.atan2(p.tx * e, p.tz * e));
      sign(B, t, H * 0.62, 0, T - H / 2 - 0.2, w * 0.3 + 0.06, G, { max: h * 1.6 });
    }
    return F;
  }
  const at = (x, z, r = main) => r.s[nearest(r.s, x, z)];
  gateway(at(-862, 60), main.half, 'The Outer Ring');
  gateway(at(-640, -574), main.half, 'Aravalli Pass');
  gateway(at(-80, -590), main.half, 'Aravalli Pass');
  gateway(at(600, -590), main.half, 'Yantra Circle');
  gateway(at(850, -300), main.half, 'Dunes Mile');
  gateway(at(842, 300), main.half, 'Lahar Circle');
  gateway(at(620, 570), main.half, 'Sea Viaduct');
  gateway(at(-560, 588), main.half, 'Sagar Circle');
  gateway(oval.s[nearest(oval.s, -424, 502)], oval.half, 'Sagar Speedway');

  // ---------- the work, along the way: big enough to read at speed ----------
  {
    const all = C.boards.boards.filter((b) => b.item && b.item.aspect > 1.2).map((b) => b.item);
    const seen = new Set();
    const list = all.filter((i) => !seen.has(i.slug) && seen.add(i.slug));
    let k = 0;
    const cols = ['#ffb02e', '#ff9a78', '#9ad2cc'];
    const put = (p, o, w, h, up = 2.6) => {
      const [x, y, z] = beside(p, o);
      if (shared(null, x, z, y) || roadNear(x, z, y) || !list.length) return;
      // (turned a little to meet whoever's coming)
      const yaw = Math.atan2(-p.tx, -p.tz) + (o > 0 ? -1 : 1) * 0.3;
      const F = frameAt(x, y, z, yaw);
      const g = Math.min(ground(x, z), y) - 0.6;
      const b = C.boards.hang({ x, z, y: 0, yaw, w, h, foot: y + up, ground: y - 9 }, list[k++ % list.length], { color: cols[k % 3], act: false });
      for (const e of [-1, 1]) B.box(metal('#6d5a66'), 0.34, y + up - g + b.h * 0.5, 0.34, e * b.w * 0.34, g - y, -0.5, F);
    };
    const roadNear = (x, z, y) => {
      let hit = false;
      roadsAt(x, z, (q, qy, d) => Math.abs(qy - y) < 9 && d < q.half + 1 && (hit = true));
      return hit;
    };
    for (let i = 16; i < main.s.length - 10; i += 32) {
      const p = main.s[i];
      if (CIRCLES.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r + 26)) continue;
      put(p, ((i / 32) % 2 < 1 ? -1 : 1) * (main.half + 7.5), 12, 7);
    }
    for (const x of [-600, -540, -350]) put(at(x, 502, oval), 0 + oval.half + 6.4, 10, 6, 1.6);
  }

  // ---------- the three plazas ----------
  const kick = (s, x, z, yaw, w, L, h) => kicker(C, s.sub(x, 0, z, yaw), w, L, h);
  CIRCLES.forEach((c, i) => {
    const R = c.r - 10;
    const y = c.y;
    B.cyl(stone('#eec3a8'), R, R, 0.9, c.x, y - 0.9, c.z, null, 72);
    if (rawHeight(c.x, c.z) < SEA) {
      B.cyl(deck, R - 6, R - 2, 1.2, c.x, y - 2.1, c.z, null, 48);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        for (const q of k % 2 ? [0.82] : [0.82, 0.4]) {
          const [x, z] = [c.x + Math.cos(a) * R * q, c.z + Math.sin(a) * R * q];
          B.cyl(deck, 1.3, 1.1, y - 2 - SEA + 5, x, SEA - 5, z, null, 9);
          B.cyl(pale, 1.8, 1.8, 0.6, x, SEA - 0.2, z, null, 9);
        }
      }
    }
    addTop(c.x, c.z, R, y + 0.02);
    // rings of colour in the paving
    for (const [q, col] of [[R - 1.4, '#c2453a'], [R * 0.62, '#1f9f96'], [R * 0.6, '#fff1e2'], [15, '#d8a54a']]) {
      const g = new THREE.RingGeometry(q - 0.7, q, 72).rotateX(-Math.PI / 2).translate(c.x, y + 0.03, c.z);
      B.put(matt(col), g, null, false);
    }
    const s = new Site(C, c.x, c.z, 0, y);
    if (i === 1) {
      // the great sundial of Jaipur: its long straight back is the biggest ramp in the city
      yantra(C, s);
      kick(s, -44, -8, 0, 9, 14, 3);
      kick(s, 44, 8, Math.PI, 9, 14, 3);
    } else if (i === 0) {
      s.box(stone('#e2897a'), 13, 1, 13, 0, 0, 0);
      rosePart(B, 'pavilion', 0, 1, 0, 0, 1.25, s.F);
      for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) s.post(0.7, a, 1, 9, b);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.5;
        kick(s, Math.sin(a) * 42, Math.cos(a) * 42, a + Math.PI / 2, 9, 13, 2.8);
      }
    } else {
      // a wave: three crests in a row, each a little higher
      [2, 2.8, 3.8].forEach((h, k) => kick(s, 0, -44 + k * 36, 0, 12, 13 + k * 2, h));
      for (const e of [-1, 1]) kick(s, e * 36, 22, Math.PI, 9, 14, 3.2);
    }
    // its name, both ways, on the rim
    for (const a of [0.8, 3.9]) {
      const q = s.sub(Math.sin(a) * (R - 5), 0, Math.cos(a) * (R - 5), a + Math.PI);
      q.box(rose, 13, 2.4, 1.1, 0, 0, 0);
      B.box(brass, 13.2, 0.16, 1.3, 0, 2.4, 0, q.F);
      for (const f of [0, Math.PI]) sign(B, text(c.name.toUpperCase(), { fg: '#fff1d6' }), 1.3, 0, 1.25, 0.6, q.sub(0, 0, 0, f).F, { max: 11.6 });
    }
  });

  // ---------- the speedway: stands along its straight, a lotus in the middle ----------
  {
    const z0 = 440;
    const s = new Site(C, -480, z0, 0, 1.2);
    B.cyl(stone('#eec3a8'), 34, 34, 0.8, 0, -0.8, 0, s.F, 48);
    B.cyl(deck, 30, 33, 6, 0, -6.6, 0, s.F, 32);
    addTop(s.x, s.z, 34, s.y);
    const petal = new THREE.SphereGeometry(1, 12, 8).scale(3.4, 0.7, 9).translate(0, 0, 9);
    for (const [n, k, lift, col] of [[12, 1.7, 0.5, '#f4b6b0'], [10, 1.2, 1, '#ef8f94'], [8, 0.75, 1.5, '#e2617a']]) for (let i = 0; i < n; i++) {
      const g = petal.clone().rotateX(-lift * 0.42).scale(k, k, k).rotateY((i / n) * Math.PI * 2 + k);
      B.put(matt(col), g, frameAt(s.x, s.y + 0.5, s.z, 0), false);
    }
    B.cyl(metal('#d8a54a'), 3.4, 2.4, 5, 0, 0, 0, s.F, 20);
    B.ball(metal('#d8a54a'), 3.3, 0, 5, 0, s.F, true, 0.7);
    s.post(5, 0, 0, 6, 0);
  }
  {
    // between the oval and the strip: people to watch both
    const cols = ['#e2617a', '#ffb02e', '#1f9f96', '#fff1e2', '#5b7fd6', '#d9622b', '#8b6bff'].map((c) => matt(c));
    const skin = ['#8d5a3b', '#b97a50', '#6d4330'].map((c) => matt(c));
    let k = 7;
    const rand = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (const x of [-590, -550, -370]) {
      const s = new Site(C, x, 521.5, 0, 5);
      B.box(stone('#eec3a8'), 34, 1, 14, 0, -1.05, 0, s.F);
      addFloor(s.x, s.z, 34, 14, 0, 4.95);
      for (const u of [-14, 0, 14]) B.cyl(deck, 1.1, 1.1, 10, u, -11, 0, s.F, 9);
      for (let i = 0; i < 4; i++) {
        s.box(stone(i % 2 ? '#e2a08c' : '#efc0aa'), 32, 0.7 * (i + 1), 1.5, 0, 0, 3.4 - i * 1.5);
        for (let j = 0; j < 26; j++) if (rand() < 0.74) {
          const u = -15 + j * 1.2 + rand() * 0.2;
          const c = cols[Math.floor(rand() * cols.length)];
          B.box(c, 0.5, 0.78, 0.34, u, 0.7 * (i + 1), 3.2 - i * 1.5, s.F, rand() * 0.3);
          B.bead(skin[Math.floor(rand() * 3)], 0.17, u, 0.7 * (i + 1) + 0.95, 3.2 - i * 1.5, s.F);
        }
      }
      for (const u of [-15.4, -5, 5, 15.4]) B.box(brass, 0.2, 6.6, 0.2, u, 0, -3.6, s.F);
      B.box(matt('#c2453a'), 34, 0.22, 7.4, 0, 6.4, -0.8, s.F);
      B.box(matt('#fff1e2'), 34.1, 0.24, 1.2, 0, 6.4, 2.4, s.F);
    }
  }

  // ---------- the strip: its lights, its boards ----------
  const start = strip.s[nearest(strip.s, -664, 540)];
  const bulbs = [];
  for (const o of [-5, 5]) {
    const [x, y, z] = beside(start, o);
    const F = frameAt(x + 13, y, z, -Math.PI / 2);
    B.box(metal('#3a3342'), 0.16, 3.4, 0.16, 0, 0.1, 0, F);
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) {
      const m = new THREE.Mesh(BULB, new THREE.MeshBasicMaterial({ color: '#2a1a16', toneMapped: false }));
      m.position.set(x + 12.86, y + 3.3 - i * 0.62, z + e * 0.3);
      m.userData.i = i;
      C.scene.add(m);
      bulbs.push(m);
    }
    addPost(x + 13, z, 0.2, y, y + 3.4);
  }
  for (const [m, name] of [[201, '200 m'], [402, 'Quarter mile']]) gateway(strip.s[nearest(strip.s, start.x + 8 + m, 540)], strip.half, name, { small: true });
  for (let i = 0; i < 20; i++) for (const e of [0, 1]) B.box(matt((i + e) % 2 ? '#241a2e' : '#fff8ea'), 1, 0.02, 1, start.x + 8.5 + 402 + e, start.y + 0.1, start.z - 9.5 + i, null);

  // ---------- traps and jumps ----------
  const traps = [
    { id: 'west', name: 'West side', x: -858, z: -260, goals: [45, 53, 60] }, { id: 'pass', name: 'Aravalli Pass', x: 60, z: -580, goals: [40, 48, 55] },
    { id: 'dunes', name: 'Dunes Mile', x: 848, z: -180, goals: [43, 51, 58] }, { id: 'viaduct', name: 'Sea Viaduct', x: 40, z: 600, goals: [43, 51, 58] },
  ].map((q) => ({ ...q, kind: 'speed', p: at(q.x, q.z) }));
  for (const q of traps) {
    gateway(q.p, main.half, 'Speed trap', { small: true, color: stone('#e8b23f') });
    for (const o of [-main.half / 2, main.half / 2]) {
      const [x, y, z] = beside(q.p, o);
      B.box(metal('#3a3342'), 0.9, 0.6, 1.1, 0, 5.1, 0, frameAt(x, y, z, Math.atan2(q.p.tx, q.p.tz)));
      B.ball(neon('#ffd9a8'), 0.2, 0, 5.3, 0.6, frameAt(x, y, z, Math.atan2(q.p.tx, q.p.tz)));
    }
  }
  const jumps = [
    ...CRESTS.map((c, i) => ({ id: `crest${i}`, name: ['Dunes crest', 'Viaduct crest', 'Island crest'][i], x: main.s[c.i].x, z: main.s[c.i].z, y: main.s[c.i].y, r: 20, goals: [30, 45, 60] })),
    { id: 'yantra', name: 'Yantra jump', x: CIRCLES[1].x, z: CIRCLES[1].z, y: CIRCLES[1].y + 6, r: 24, goals: [25, 38, 50] },
  ];
  for (const c of CRESTS) for (const d of [-14, 14]) {
    const p = main.s[c.i + d];
    for (const e of [-1, 1]) {
      const [x, y, z] = beside(p, e * (main.half + 1.4));
      const F = frameAt(x, y, z, Math.atan2(p.tx * Math.sign(d), p.tz * Math.sign(d)));
      B.box(metal('#6d5a66'), 0.16, 4.6, 0.16, 0, -1, 0, F);
      B.box(matt('#ffb02e'), 2.3, 2.3, 0.1, 0, 2.6, 0.1, F);
      for (const g of [-1, 1]) {
        B.bar(matt('#241a2e'), [g * 0.85, 3.2, 0.2], [0, 4.25, 0.2], 0.13, F);
        B.bar(matt('#241a2e'), [g * 0.95, 3, 0.2], [g * 0.4, 3, 0.2], 0.09, F);
      }
    }
  }

  let was = null;
  let shown = 0;
  let fly = null;
  let lit = 0;
  C.each((t, dt, P) => {
    // the lights on the strip
    const n = C.lights == null ? 0 : C.lights < 0 ? 9 : 4 - Math.ceil(C.lights);
    if (n !== lit) {
      lit = n;
      for (const b of bulbs) b.material.color.set(n === 9 ? (b.userData.i === 3 ? '#6dff9a' : '#2a1a16') : b.userData.i < n ? '#ffb02e' : '#2a1a16');
    }
    const D = C.driving?.();
    if (!D || !C.records) return void (was = fly = null);
    const v = Math.abs(D.v);
    if (was && Math.hypot(P.x - was.x, P.z - was.z) < 12) for (const q of traps) {
      const f = (a) => (a.x - q.p.x) * q.p.tx + (a.z - q.p.z) * q.p.tz;
      const across = (P.x - q.p.x) * -q.p.tz + (P.z - q.p.z) * q.p.tx;
      if (f(P) * f(was) > 0 || Math.abs(across) > main.half + 1 || Math.abs(P.y - q.p.y) > 6 || v < 15 || t - shown < 2) continue;
      shown = t;
      C.records(q, v);
    }
    was = { x: P.x, z: P.z };
    if (D.fly && !fly) fly = { x: P.x, z: P.z, y: P.y, q: jumps.find((q) => Math.hypot(q.x - P.x, q.z - P.z) < q.r && Math.abs(q.y - P.y) < 5) };
    else if (!D.fly && fly) {
      const far = Math.hypot(P.x - fly.x, P.z - fly.z);
      if (fly.q && far > 12 && far < 260 && D.air !== undefined) C.records({ ...fly.q, kind: 'jump' }, far);
      fly = null;
    }
  });
  C.ringTargets = [...traps, ...jumps.map((q) => ({ ...q, kind: 'jump' }))];
  // cars waiting where you'd want one
  C.ringCars = () => {
    const id = (k) => (k === 'moto' ? MOTO : CARS.find((c) => c.id === k));
    const park = (k, r, x, z, o) => {
      const p = r.s[nearest(r.s, x, z)];
      const [a, y, b] = beside(p, o);
      C.garage.add(id(k), a, b, Math.atan2(p.tx, p.tz), y + 0.08);
    };
    park('volt', strip, -674, 540, -7.5);
    park('hyper', strip, -674, 540, 7.5);
    park('roadster', oval, -440, 502, 8.6);
    park('hyper', main, -861, 20, -11.6);
    park('moto', main, -861, 34, 11.8);
  };
}
const BULB = new THREE.SphereGeometry(0.22, 12, 8);

// a ramp to jump: stone, with a painted face. Its front (+z) is the lip
function kicker(C, s, w, L, h, { face = '#e2897a', solid = true } = {}) {
  const { B } = C;
  const [a, b] = [w / 2, L / 2];
  // (it curves up: gentle to run on to)
  const up = (t) => h * (0.55 * t + 0.45 * t * t);
  const N = 8;
  const top = [];
  const side = [];
  for (let i = 0; i < N; i++) {
    const [z0, z1] = [-b + (L * i) / N, -b + (L * (i + 1)) / N];
    const [y0, y1] = [up(i / N) + 0.02, up((i + 1) / N) + 0.02];
    top.push(-a, y0, z0, a, y1, z1, a, y0, z0, -a, y0, z0, -a, y1, z1, a, y1, z1);
    side.push(-a, 0, z0, -a, y1, z1, -a, y0, z0, -a, 0, z0, -a, 0, z1, -a, y1, z1);
    side.push(a, 0, z0, a, y0, z0, a, y1, z1, a, 0, z0, a, y1, z1, a, 0, z1);
  }
  side.push(-a, 0, b, a, 0, b, a, h, b, -a, 0, b, a, h, b, -a, h, b);
  for (const [m, l] of [[matt(face), top], [stone('#efc0aa'), side]]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
    g.computeVertexNormals();
    B.put(m, g, s.F, false);
  }
  for (let i = 1; i < 4; i++) for (const e of [-1, 1]) {
    const t = i / 4;
    B.bar(matt('#fff1e2'), [e * a * 0.6, up(t) + 0.05, -b + L * t], [0, up(t + 0.08) + 0.05, -b + L * (t + 0.08)], 0.09, s.F);
  }
  for (const e of [-1, 1]) B.bar(metal('#c9a26a'), [e * a, h + 0.04, b - 0.05], [0, h + 0.04, b - 0.05], 0.07, s.F);
  addFloor(s.x, s.z, w, L, s.yaw, (lx, lz, most) => {
    const y = s.y + up(lz / L + 0.5);
    return y > most ? null : y;
  });
  if (solid) for (let i = 1; i < 4; i++) {
    const t = (i + 0.5) / 4;
    s.block(w, L / 4, 0, 0, up(i / 4) - 0.5, -b + L * t);
  }
  s.block(w, 0.2, 0, 0, h - 0.7, b - 0.1);
  C.ramps.push(s);
}

// the Samrat Yantra: a stair of a wall pointing at the pole star, between two great curved scales
function yantra(C, s) {
  const { B } = C;
  const wall = stone('#e2897a');
  const pale = stone('#f6d9c0');
  kicker(C, s.sub(0, 0, -4), 9, 34, 6.2, { face: '#f1c9a2' });
  for (const e of [-1, 1]) {
    // a quarter of a great ring, rising away from the wall, stepped along its edge
    const N = 16;
    for (let i = 0; i < N; i++) {
      const at = (k) => [9 + Math.sin((k / N) * 1.35) * 15, 15.5 - Math.cos((k / N) * 1.35) * 14.5];
      const [x0, y0] = at(i);
      const [x1, y1] = at(i + 1);
      const h = (y0 + y1) / 2;
      B.box(wall, x1 - x0 + 0.02, h, 3.4, e * ((x0 + x1) / 2), 0, 2, s.F);
      B.box(i % 2 ? pale : metal('#c9a26a'), x1 - x0 + 0.04, 0.3, 3.7, e * ((x0 + x1) / 2), h, 2, s.F);
      s.block(x1 - x0, 3.4, e * ((x0 + x1) / 2), 0, h, 2);
    }
    for (const z of [-19, 11]) {
      s.box(wall, 2, 5, 2, e * 28, 0, z);
      rosePart(B, 'chhatri', e * 28, 5, z, 0, 0.7, s.F);
    }
  }
}
