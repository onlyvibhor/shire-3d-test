// The houses of the open city: rose-stone Jaipur below, wired and glowing above. Blocks line the streets;
// havelis are open: walk in, take the stairs, come out on the roof.
import * as THREE from 'three';
import { DISTRICTS, inPoly, roadGap, nearRoad, riverDist, coastZ, ground, rng } from './plan.js';
import { addBlock, addWall, addPost, addTop } from './phys.js';
import { roofNode, solidStuff, buildRoofs, onceJoined } from './roofs.js';
import { roseBlock, rosePart } from '../rose.js';
import { matt, metal, stone, neon, glass, wallTile, tint, M, frameAt, text, sign } from './build.js';
import { skywalks } from './skywalk.js';
import { skin, worldFor, lineRoom } from './worlds.js';
import { cyberStack, blueStack, offLine } from './towers.js';
import { roofWall, wallRun, cornerPier, gatePier, wallColours, duct, tank, dish, mast, COPPER, VERDI } from './roofkit.js';

export const NEON = ['#ffb45e', '#8fd0cc', '#ffd08a', '#ff9a78', '#ffe0b0'];
export { skin };
const p = new THREE.Vector3();
// ---------- the wiring: what turns a Jaipur house into a cyberpunk one ----------
// w wide, d deep, h tall at the front face (+z); `names` go up in lights
// `tiers`: the house's storeys, each set back from the one below, so everything is fixed to a wall that's there;
// `stuff`: what already stands on its roof
export function wire(B, F, w, d, h, r, names, { roof = true, dense = 1, tiers = [{ x: 0, z: 0, w, d, y: h }], stuff = [], turrets = [[]], key = null } = {}) {
  // (each world wires its houses its own way: cyberpunk in tubes of light, the others in gilt, paint and leaves)
  const Wd = key && worldFor(key);
  const lights = Wd?.lights || NEON;
  const c = lights[Math.floor(r() * NEON.length)];
  const c2 = lights[Math.floor(r() * NEON.length)];
  const solar = Wd?.name === 'solar';
  const line = () => metal(Wd?.metal || '#c9a26a');
  const at = (y) => tiers.find((t) => y < t.y - 0.05) || tiers.at(-1);
  const low = tiers[0].y; // the top of the wall that rises straight from the street
  const f = d / 2;
  // light up the corners and along the storeys
  for (const s of [-1, 1]) if (r() < 0.8 * dense) {
    const tall = Math.min(low - 5.6, h * (0.45 + r() * 0.5));
    const out = turrets[0]?.includes(s) ? 0.45 : 0;
    if (solar) for (let y = 5.8; y < 5.4 + tall; y += 1.15) rosePart(B, y % 2 < 1 ? 'bougain' : 'planter', s * (w / 2 + out - 0.4), y, f + out + 0.05, 0, 0.9, F);
    else B.box(line(s > 0 ? c : c2), 0.1, tall, 0.1, s * (w / 2 + out + 0.06), 5.4, f + out + 0.06, F);
  }
  if (r() < 0.75) B.box(neon(c), w * 0.92, 0.09, 0.09, 0, 5.35, f + 0.95, F);
  for (let y = 9; y < h - 1; y += 7 + r() * 6) if (r() < 0.5) {
    const t = at(y);
    const long = t.w * (0.3 + r() * 0.6);
    B.box(line(c2), long, 0.07, 0.07, 0, y, t.z + t.d / 2 + 0.05, F);
    if (solar) for (let q = -long / 2; q < long / 2; q += 0.95) rosePart(B, (q * 7) % 2 > 0.6 ? 'bougain' : 'planter', q, y + 0.06, t.z + t.d / 2 + 0.05, 0, 0.8, F);
  }
  // a name down the corner, another over the door
  if (names?.length && h > 9) {
    const top = Math.max(9.2, Math.min(h, low));
    const t = text(names[Math.floor(r() * names.length)].toUpperCase(), { fg: c });
    const sw = Math.min(1.15, (top - 6) / t.aspect);
    const s = r() < 0.5 ? -1 : 1;
    const len = sw * t.aspect;
    const y = Math.min(top - len / 2 - 0.5, 5.8 + len / 2 + r() * 3);
    const z = f + 1.3;
    B.box(matt(solar ? '#2f5a3c' : Wd?.quiet ? '#5a2a22' : '#1d1430'), 0.16, len + 0.5, sw + 0.35, s * (w / 2 - 0.15), y - len / 2 - 0.25, z, F);
    for (const e of [-1, 1]) sign(B, t, sw, s * (w / 2 - 0.15) + e * 0.1, y, z, F, { up: true, yaw: (e * Math.PI) / 2 });
    B.box(neon(c), 0.2, 0.06, sw + 0.4, s * (w / 2 - 0.15), y + len / 2 + 0.25, z, F);
    for (const k of len > 1.4 ? [-0.32, 0.32] : [0]) B.bar(metal('#4b3a55'), [s * (w / 2 - 0.15), y + len * k, f - 0.05], [s * (w / 2 - 0.15), y + len * k, z - sw / 2], 0.055, F);
    if (r() < 0.8) sign(B, text(names[Math.floor(r() * names.length)], { fg: '#fff3dc' }), 0.7, 0, 4.7, f + 0.2, F, { max: w - 1.5 });
  }
  // pipes on the walls: out of the stone, up, and back into it
  const copper = r() < 0.5;
  const cu = { mat: metal(copper ? COPPER : VERDI), sides: 8 };
  const cols = Math.max(1, Math.floor((w - 3) / 3.1));
  const used = new Set();
  for (let i = 0; i < 2 + r() * 3 * dense; i++) {
    const u = r() - 0.5;
    const front = r() < 0.5;
    const y0 = 5.75;
    const y1 = Math.min(low - 0.7, y0 + (h - y0) * (0.4 + r() * 0.6));
    const side = (r() - 0.5) * 3;
    // (at the front, between the bays)
    const k = Math.round(u * cols + cols / 2);
    const x = front ? Math.max(-w / 2 + 0.5, Math.min(w / 2 - 0.5, (k - cols / 2) * 3.1)) : Math.round((u * w * 0.8) / 0.7) * 0.7;
    const id = `${front}${x.toFixed(1)}`;
    if (used.has(id) || y1 < y0 + 1.2 || (front && turrets[0]?.some((s) => x * s > w / 2 - 2.4))) continue;
    used.add(id);
    const s = front ? 1 : -1;
    const wall = s * f;
    const z = s * (f + 0.2);
    const run = [[x, y0, wall], [x, y0, z], [x, y1, z]];
    if (!front && Math.abs(side) > 0.7) {
      const x1 = Math.max(-w / 2 + 0.4, Math.min(w / 2 - 0.4, x + side));
      if (Math.abs(x1 - x) > 0.5) run.push([x1, y1, z], [x1, y1, wall]);
      else run.push([x, y1, wall]);
    } else run.push([x, y1, wall]);
    duct(B, F, run, 0.105, { ...cu, back: { dir: [0, 0, -s], gap: 0.2 } });
  }
  // (the coolers, on their brackets)
  for (let i = 0; i < 3 + h / 7; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const y = 5.5 + r() * (h - 7);
    const u = r() - 0.5;
    const t = at(y + 0.8);
    const z = t.z + t.d * (0.17 + (u + 0.5) * 0.18);
    const x = side * (t.x + t.w / 2);
    B.box(metal('#d8d0d6'), 0.6, 0.75, 1.1, x + side * 0.32, y, z, F);
    B.box(metal('#3a3142'), 0.05, 0.55, 0.76, x + side * 0.635, y + 0.1, z, F);
    for (const e of [-0.38, 0.38]) B.box(metal('#4b3a55'), 0.66, 0.07, 0.07, x + side * 0.33, y - 0.07, z + e, F), B.bar(metal('#4b3a55'), [x, y - 0.5, z + e], [x + side * 0.56, y - 0.05, z + e], 0.03, F, 4);
  }
  if (!roof) return c;
  const T = tiers.at(-1);
  const H = T.y + (stuff.length || tiers.length > 1 ? 0.08 : 0);
  const solid = (r0, x, z, y0, y1, top = 0) => {
    p.set(x, H, z).applyMatrix4(F);
    const post = addPost(p.x, p.z, r0, p.y + y0, p.y + y1);
    if (top < 0) return onceJoined(() => (post.y1 += top));
    const [px, pz, py] = [p.x, p.z, p.y + y1];
    if (top) onceJoined(() => addTop(px, pz, r0, py));
  };
  // somewhere up there with nothing on it yet
  const mine = [];
  const spot = (R, l) => {
    for (const [a, b] of l) {
      const x = a * T.w;
      const z = T.z + b * T.d;
      if (Math.abs(x) > T.w / 2 - R - 0.35 || Math.abs(z - T.z) > T.d / 2 - R - 0.35) continue;
      const hit = [...stuff, ...mine].some((q) => {
        if (q.lawn) return false;
        const [hw, hd] = q.hall ? [3.3 * q.k, 2.3 * q.k] : q.r ? [q.r, q.r] : [q.w / 2, q.d / 2];
        return Math.abs(x - q.x) < hw + R + 0.1 && Math.abs(z - q.z) < hd + R + 0.1;
      });
      if (hit) continue;
      mine.push({ x, z, r: R });
      return [x, z];
    }
    return null;
  };
  // up on top: a tank, a mast, a dish, a halo
  const t1 = spot(1.1, [[-0.28, -0.2], [-0.36, -0.34], [0.36, -0.34], [-0.36, 0.05], [0.36, 0.05], [0.3, 0.3], [-0.3, 0.3]]);
  if (t1) tank(B, F, t1[0], H, t1[1], copper ? '#c98a63' : '#5fa592'), solid(0.98, ...t1, 0, 2.2, 1);
  const tall = 4 + r() * 5;
  const m1 = spot(0.35, [[0.3, -0.25], [0.42, -0.4], [-0.42, -0.4], [0.42, 0.1], [-0.42, 0.1]]);
  if (m1) mast(B, F, m1[0], H, m1[1], tall), solid(0.14, ...m1, 0, 4);
  if (r() < 0.6) {
    const q = spot(0.8, [[0.05, -0.28], [0.12, -0.38], [-0.1, -0.38], [0.38, -0.1], [-0.38, -0.1], [0.38, 0.3]]);
    if (q) dish(B, F, q[0], H, q[1]), solid(0.5, ...q, 0, 2.4, -0.5);
  }
  if (r() < 0.4) {
    // held up by four arms from the corners of the wall
    const R = Math.min(T.w, T.d) * 0.42;
    r();
    const y = H + 4.2 + r() * 1.6;
    if (solar) {
      // a turbine, and petals that follow the sun
      const u = spot(0.7, [[-0.4, 0.1], [0.4, -0.1], [0.1, -0.4], [-0.1, 0.38], [0.42, 0.42]]);
      if (u) (B.spinners ||= []).push({ m: F.clone().multiply(frameAt(u[0], H, u[1])), k: 1.15 }), solid(0.16, ...u, 0, 4);
      return c;
    }
    const g = new THREE.TorusGeometry(R, 0.085, 8, 56);
    g.rotateX(Math.PI / 2);
    g.translate(0, y, T.z);
    B.put(metal(Wd?.metal || '#d8a54a'), g, F);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const n = Math.hypot(T.w, T.d);
      B.bar(metal('#4b3a55'), [(sx * T.w) / 2, H + 1.3, T.z + (sz * T.d) / 2], [(sx * T.w * R) / n, y, T.z + (sz * T.d * R) / n], 0.05, F, 6);
    }
  }
  return c;
}

// the stonework and plumbing handed to the block builder
const KIT = {
  copper: () => metal(COPPER),
  wall: (B, F, o) => roofWall(B, F, o),
  pipe: (B, F, pts, r, green, back) => duct(B, F, pts, r, { mat: metal(green ? VERDI : COPPER), back, band: green ? '#22e0ee' : '#ffb45e' }),
};
const kitFor = (key) => ({ ...KIT, wall: (B, F, o) => roofWall(B, F, { ...o, tone: worldFor(key) }) });

// ---------- towers: a haveli at the foot, glass and stone fins above, chhatris at the top ----------
export function tower(Ctx, x, z, yaw, w, d, H, r, key, names, { block = true, y = ground(x, z), flat = false } = {}) {
  const { B } = Ctx;
  const F = frameAt(x, y, z, yaw);
  r();
  r();
  const W = worldFor(key);
  const base = 11.5;
  roseBlock(B, F, w, d, base, r, { near: 2, board: false, skin: skin(key), signs: false, kit: kitFor(key) });
  // (three kinds stand side by side in the towers' own districts: mostly glass and rose stone, some glazed in blue
  // pottery, a few dark ones between)
  // (and none of them so tall that it stands in the way of the zip line)
  const under = Ctx.zipline && offLine(x, z, ...Ctx.zipline) < Math.hypot(w, d) / 2 + 5;
  const tall = flat || W.name !== 'cyber' ? H : H * (under ? 1.1 : 1.75);
  const kind = W.name !== 'cyber' || flat ? 'glass' : ['glass', 'blue', 'glass', 'dark', 'glass', 'blue'][Math.abs(Math.round(x * 3.1 + z * 1.7)) % 6];
  const place = (l) => {
    const [co, si] = [Math.cos(yaw), Math.sin(yaw)];
    for (const s of l) (Ctx.screens ||= []).push({ x: x + co * s.x + si * s.z, y: y + s.y, z: z - si * s.x + co * s.z, yaw, w: s.w, h: s.h, y0: y, key });
  };
  if (kind !== 'glass') {
    // (the same throws of the dice as the glass kind below, so the streets round it stay as they were)
    const parts = H > 45 ? 3 : 2;
    let q = w * 0.86;
    r();
    for (let k = 0; k < parts; k++, q *= 0.76) for (let i = Math.max(2, Math.round(q / 4)) + 4; i > 0; i--) r();
    r();
    if (names?.length) r();
    const screens = [];
    const top = (kind === 'blue' ? blueStack : cyberStack)(B, F, w * 0.96, d * 0.96, base + 0.4, tall, rng(Math.round(x * 13 + z * 7)), key, names, flat ? null : screens, !flat);
    place(screens);
    if (block) addBlock(x, z, w, d, yaw, y - 2, y + tall);
    return { F, H: top };
  }
  const rose = W.name === 'cyber' ? skin('plaza') : skin(key); // (the ribs are carved from rose stone, wherever it stands)
  const gold = metal('#d8a54a');
  const was = B.hue;
  if (W.name === 'cyber') B.hue = worldFor('plaza').hue;
  let cw = w * 0.86;
  let cd = d * 0.86;
  let y0 = base + 0.4;
  const parts = H > 45 ? [0.5, 0.32, 0.18] : [0.62, 0.38];
  if (W.name === 'cyber' && !flat && cw > 9) {
    const bw = Math.min(cw - 2.4, 13);
    if ((tall - base) * parts[0] > (bw * 9) / 16 + 13) place([{ x: 0, y: y0 + 2.6 + (bw * 9) / 32, z: cd / 2 + 0.75, w: bw, h: (bw * 9) / 16 }]);
  }
  const glassy = [tint(M.tower, '#ffffff', 1.2), tint(M.tower, '#ffd9ec', 1.25), tint(M.tower, '#d9f4ff', 1.25)][Math.floor(r() * 3)];
  parts.forEach((p, k) => {
    const h = (tall - base) * p;
    B.box(glassy, cw, h, cd, 0, y0, 0, F);
    // stone ribs up the glass, and a band of jharokhas at each setback
    const n = Math.max(2, Math.round(cw / 4));
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) B.box(rose.roses[k % 3], 0.7, h, 0.4, -cw / 2 + (cw * i) / n, y0, s * (cd / 2 + 0.1), F);
    for (const s of [-1, 1]) B.box(rose.roses[0], 0.4, h, 1.2, s * (cw / 2 + 0.1), y0, 0, F);
    B.box(rose.pale, cw + 1.8, 0.5, cd + 1.8, 0, y0 + h, 0, F);
    B.box(gold, cw + 1.9, 0.1, cd + 1.9, 0, y0 + h - 0.16, 0, F);
    for (let i = 0; i < n; i++) if (r() < 0.75) rosePart(B, 'bay2', -cw / 2 + (cw * (i + 0.5)) / n, y0 + h - 7.2, cd / 2 + 0.05, 0, 0.92, F);
    for (const s of [-1, 1]) for (const t of [-1, 1]) if (r() < 0.7) rosePart(B, k === parts.length - 1 ? 'chhatri' : 'cupola', (s * cw) / 2, y0 + h + 0.5, (t * cd) / 2, 0, k === parts.length - 1 ? 0.7 : 1.3, F);
    // a brass line up the corners
    for (const s of [-1, 1]) B.box(gold, 0.12, h, 0.12, s * (cw / 2 + 0.16), y0, cd / 2 + 0.34, F);
    y0 += h + 0.5;
    cw *= 0.76;
    cd *= 0.76;
  });
  // crown: a dome or a mast in rings of light
  if (r() < 0.55) {
    B.ball(metal('#d8a54a'), cw * 0.5, 0, y0, 0, F, true, 1.15);
    B.cyl(metal('#d8a54a'), 0.2, 0.03, 7, 0, y0 + cw * 0.5, 0, F, 8);
  } else B.cyl(metal('#8a7f96'), 0.55, 0.08, 15, 0, y0, 0, F, 8);
  {
    const g = new THREE.TorusGeometry(cw * 0.62, 0.12, 6, 44);
    g.rotateX(Math.PI / 2);
    g.translate(0, y0 + 0.9, 0);
    B.put(gold, g, F);
  }
  B.hue = was;
  // its name, reading down the front
  if (names?.length) {
    const t = text(names[Math.floor(r() * names.length)].toUpperCase(), { fg: '#ffffff' });
    const h = Math.min(2.4, ((tall - base) * 0.5) / t.aspect);
    if (W.name !== 'cyber' || flat) sign(B, t, h, 0, base + 1 + (h * t.aspect) / 2 + 1, d * 0.43 + 0.5, F, { up: true });
  }
  if (block) addBlock(x, z, w, d, yaw, y - 2, y + tall);
  return { F, H: y0 };
}

// ---------- an open haveli: rooms on every floor, stairs up the outside, a terrace on the roof ----------
// w across, d deep, n floors. `pics(floor)` hands out pictures for the walls; `roof(site)` furnishes the top.
export function haveli(s, w, d, n, { key = 'plaza', pics = null, roof = null, name = '', room = null, light = '#ff5fa8', side = 1, airy = false, rise = 4.2, r = rng(Math.round(s.x * 7 + s.z * 3)) } = {}) {
  const B = s.B;
  const Wd = worldFor(key);
  const wm = skin(key).roses[0];
  const pale = stone(Wd.pale);
  const floor = stone(Wd.floor);
  const was = B.hue;
  B.hue = Wd.hue;
  const T = 0.4;
  // the stairs climb one side; that side's frame has its front along the wall
  const st = s.sub((side * w) / 2, 0, 0, (side * Math.PI) / 2);
  const run = Math.min(8, d - 5.2);
  const top = st.climb(stone(Wd.stone), 0, 0, n, { rise, run, light });
  const doors = [];
  let end = 1;
  for (let i = 1; i <= n; i++) {
    doors.push(end * (run / 2 + 0.95));
    end = -end;
  }
  s.slab(floor, w, d, 0, 0.12, 0, 0.6);
  for (let i = 0; i < n; i++) {
    const y = i * rise + (i ? 0 : 0.12);
    const h = rise - 0.35 - (i ? 0 : 0.12);
    // front: a wide door on the street, arcades above
    if (!i) s.wall(wm, -w / 2, d / 2, w / 2, d / 2, y, h, [[w / 2 - 1.9, w / 2 + 1.9, 3.1]]);
    else {
      s.wall(wm, -w / 2, d / 2, w / 2, d / 2, y, h, [[w / 2 - 1.2, w / 2 + 1.2, 2.7]]);
      // a balcony outside each upper door
      s.slab(pale, 4.4, 1.7, 0, y, d / 2 + 0.95, 0.25);
      s.rail(-2.2, d / 2 + 1.75, 2.2, d / 2 + 1.75, y, { light });
      s.rail(-2.2, d / 2 + 0.2, -2.2, d / 2 + 1.75, y);
      s.rail(2.2, d / 2 + 0.2, 2.2, d / 2 + 1.75, y);
      for (const e of [-1, 1]) for (let x = 3.9; x < w / 2 - 0.8; x += 3) rosePart(B, i % 2 ? 'bay1' : 'bay1', e * x, y + 0.5, d / 2 + 0.18, 0, 0.9, s.F);
    }
    if (!i) for (const e of [-1, 1]) {
      // shop windows, lit
      B.box(neon('#ffcf8a'), Math.max(1.4, w / 2 - 4), 1.7, 0.05, e * (w / 4 + 0.9), 0.9, d / 2 + 0.2, s.F);
      B.box(metal('#4b3a55'), Math.max(1.6, w / 2 - 3.8), 0.14, 0.4, e * (w / 4 + 0.9), 0.72, d / 2 + 0.3, s.F);
    }
    s.wall(wm, -w / 2, -d / 2, w / 2, -d / 2, y, h, []);
    // sides: a door off each stair landing (local x of the stair side runs along the wall)
    for (const e of [-1, 1]) {
      const gaps = [];
      if (e === side && i > 0) {
        const u = doors[i - 1]; // along the stair side's x
        const zc = -side * u; // on the plot
        gaps.push([zc + d / 2 - 0.9, zc + d / 2 + 0.9, 2.7]);
      }
      s.wall(wm, (e * w) / 2, -d / 2, (e * w) / 2, d / 2, y, h, gaps);
    }
    s.slab(i === n - 1 ? pale : floor, w + (i === n - 1 ? 0.8 : 0), d + (i === n - 1 ? 0.8 : 0), 0, (i + 1) * rise, 0, 0.35);
    // ceiling light and a cornice outside
    for (const e of [-1, 1]) B.box(neon(e > 0 ? '#ffe2b0' : light), w * 0.7, 0.05, 0.12, 0, (i + 1) * rise - 0.42, e * d * 0.22, s.F);
    B.box(pale, w + 1, 0.2, d + 1, 0, (i + 1) * rise - 0.3, 0, s.F);
    // the room's own dress (worlds.js)
    lineRoom(s, key, w, d, y, h, (k) => {
      if (!k) return i ? [[-1.2, 1.2, 2.7]] : [[-1.9, 1.9, 3.1]];
      if (k > 1 && i && (k === 2 ? 1 : -1) === side) return [[-side * doors[i - 1] - 0.9, -side * doors[i - 1] + 0.9, 2.7]];
      return [];
    }, i);
    if (pics) {
      // pictures round the room
      const at = [];
      const cols = Math.max(1, Math.floor((w - 2) / 5));
      for (let k = 0; k < cols; k++) at.push([(k - (cols - 1) / 2) * ((w - 1.4) / cols), -d / 2 + 0.34, 0]);
      at.push([-side * (w / 2 - 0.34), 0, side * (Math.PI / 2)]);
      if (!i) at.push([side * (w / 2 - 0.34), 0, -side * (Math.PI / 2)]);
      for (const [x, z, yaw] of at) {
        const it = pics(i);
        if (it === undefined) continue;
        s.hang(x, y + 1.95, z, yaw, Math.min(4.2, (w - 1.4) / cols - 0.5), 2.5, it, { frame: 'neon', color: light, floor: y });
      }
    }
    room?.(s, i, y);
  }
  // the roof: rails, corner chhatris, a gap where the stairs arrive
  const H = n * rise;
  const e = 0.25;
  const tone = wallColours(worldFor(key));
  // (as solid as the rails were)
  const edge = (x0, z0, x1, z1, y) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.2) return;
    wallRun(B, s.F, x0, z0, x1, z1, y, tone, { light, ends: [false, false] });
    s.block(L, 0.3, (x0 + x1) / 2, y - 0.2, y + 1.12, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0));
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cornerPier(B, s.F, sx * (w / 2 + e), sz * (d / 2 + e), H, tone);
  if (!airy) edge(-w / 2 - e, d / 2 + e, w / 2 + e, d / 2 + e, H);
  // (the back and the side away from the stairs wait for the bridges)
  (s.C.openRoofs ||= []).push(roofNode({
    x: s.x, z: s.z, yaw: s.yaw, w: w + 0.6, d: d + 0.6, y: s.y + H, key, sides: [1, side > 0 ? 3 : 2, ...(airy ? [0] : [])],
    rim: (gaps) => {
      for (const k of [1, side > 0 ? 3 : 2, ...(airy ? [0] : [])]) {
        const L = (k < 2 ? w : d) / 2 + e;
        let at = -L;
        for (const [a, b] of [...gaps[k].sort((p, q) => p[0] - q[0]), [L, L]]) {
          const P = (u) => (k < 2 ? [u, (k ? -1 : 1) * (d / 2 + e)] : [-side * (w / 2 + e), u]);
          edge(...P(at), ...P(a), H);
          for (const u of [a, b]) if (Math.abs(u) < L - 0.3) gatePier(B, s.F, ...P(u), H, tone);
          at = b;
        }
      }
    },
  }));
  const zt = -side * top;
  edge(side * (w / 2 + e), -d / 2 - e, side * (w / 2 + e), zt - 0.95, H);
  edge(side * (w / 2 + e), zt + 0.95, side * (w / 2 + e), d / 2 + e, H);
  for (const u of [zt - 0.95, zt + 0.95]) if (Math.abs(u) < d / 2 - 0.3) gatePier(B, s.F, side * (w / 2 + e), u, H, tone);
  for (const [x, z] of [[-side * (w / 2 - 1.4), -d / 2 + 1.4], [-side * (w / 2 - 1.4), d / 2 - 1.4]]) {
    rosePart(B, 'chhatri', x, H, z, 0, 0.62, s.F);
    s.post(0.5, x, H, H + 3, z);
  }
  wire(B, s.F, w, d, H, r, name ? [name] : null, { roof: false, dense: 0.8, key });
  if (name) sign(B, text(name, { fg: '#ffe9c4', bg: '#2a1838' }), 1.05, 0, H + 1.55, d / 2 + 0.45, s.F, { max: w });
  roof?.(s.sub(0, H, 0), w, d);
  B.hue = was;
  return H;
}

// a café on a roof: counter, tables under umbrellas, strings of light, someone to pour
export function cafe(s, w, d, { name, cols = ['#ff7eb0', '#ffd34d', '#4fc4c0'], side = 1, menu = 'filter coffee', extra = null } = {}) {
  const B = s.B;
  const bx = -side * w * 0.18;
  s.box(stone('#c67865'), 4.6, 1.05, 0.8, bx, 0, -d / 2 + 2.4);
  B.box(matt('#fff1dc'), 4.9, 0.08, 1.05, bx, 1.05, -d / 2 + 2.4, s.F);
  B.box(neon('#ff5fa8'), 4.6, 0.06, 0.05, bx, 0.86, -d / 2 + 2.84, s.F);
  for (const x of [-2.6, 2.6]) s.B.box(metal('#4b3a55'), 0.12, 3.1, 0.12, bx + x, 0, -d / 2 + 2.9, s.F);
  B.box(matt('#ff7eb0'), 5.8, 0.14, 2.8, bx, 3.1, -d / 2 + 1.9, s.F);
  B.box(metal('#c9bfc4'), 0.8, 0.55, 0.55, bx - 1.2, 1.13, -d / 2 + 2.3, s.F);
  B.cyl(metal('#d8a54a'), 0.22, 0.16, 0.5, bx + 1.1, 1.13, -d / 2 + 2.3, s.F, 10);
  for (let i = 0; i < 4; i++) B.cyl(matt('#fff'), 0.07, 0.09, 0.14, bx - 0.4 + i * 0.28, 1.13, -d / 2 + 2.55, s.F, 8);
  sign(B, text(name, { fg: '#ff8ec4' }), 0.85, bx, 3.75, -d / 2 + 3.3, s.F, { max: w - 2 });
  s.npc(bx, 0, -d / 2 + 1.5, 0, 'coffee', { role: 'Barista', lines: [`One ${menu}, coming up.`, 'Best view in the city, this one.', 'Stay for sunset. The lights are something else.'] });
  s.act(bx, 0, -d / 2 + 3.6, { kind: 'food', verb: 'Order', label: menu, r: 2.6, to: [bx, -d / 2] });
  let k = 0;
  for (const z of [d / 2 - 2.3, 0.4]) for (let x = -w / 2 + 2.6; x < w / 2 - 1.8; x += 3.9) {
    if (Math.abs(z - 0.4) < 0.1 && (k % 2 || d < 10)) {
      k++;
      continue;
    }
    if (Math.abs(x + side * (w / 2)) < 3 && z > 1) continue;
    s.table(x, 0, z, { umbrella: cols[k++ % cols.length] });
  }
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) B.box(metal('#4b3a55'), 0.12, 4, 0.12, x, 0, z, s.F);
  s.stringLights(-w / 2, 3.9, -d / 2, w / 2, 3.9, d / 2);
  s.stringLights(w / 2, 3.9, -d / 2, -w / 2, 3.9, d / 2, 0.9, '#ff9ac4');
  s.stringLights(-w / 2, 3.9, d / 2, w / 2, 3.9, d / 2, 0.6);
  // a telescope at the front rail
  B.bar(metal('#4b3a55'), [w / 2 - 1.2, 0, d / 2 - 0.9], [w / 2 - 1.2, 1.25, d / 2 - 0.9], 0.06, s.F);
  B.bar(metal('#d8a54a'), [w / 2 - 1.2, 1.2, d / 2 - 1.2], [w / 2 - 1.2, 1.55, d / 2 - 0.3], 0.1, s.F);
  s.act(w / 2 - 1.4, 0, d / 2 - 1.4, { kind: 'scope', verb: 'Look through', label: 'the telescope', r: 1.6 });
  extra?.(s);
}

// ---------- the blocks that make the streets ----------
export function fillStreets(Ctx) {
  const { B } = Ctx;
  const made = [];
  const boards = [];
  const roofs = [...(Ctx.openRoofs || [])];
  const r = rng(2026);
  for (const D of DISTRICTS) {
    B.hue = worldFor(D.key).hue;
    const names = Ctx.names[D.key];
    const sk = skin(D.key);
    const spots = [];
    if (D.fan) {
      // rings of houses round the middle, facing in
      for (const R of [36, 58, 80, 102]) for (let a = 0; a < Math.PI * 2; a += (D.build[0] * 1.55) / R) spots.push([D.at[0] + Math.cos(a) * R, D.at[1] + Math.sin(a) * R]);
    } else {
      const c = Math.cos(D.rot);
      const s = Math.sin(D.rot);
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) spots.push([D.at[0] + i * D.cell[0] * c - j * D.cell[1] * s, D.at[1] + i * D.cell[0] * s + j * D.cell[1] * c]);
    }
    // … and a row of fronts along its avenues
    for (const rd of Ctx.roads) {
      if (rd.raised) continue;
      for (let i = 8; i < rd.s.length - 8; i += 3) for (const e of [-1, 1]) {
        const p = rd.s[i];
        const o = (rd.half + rd.walk + D.build[1] / 2 + 4.6) * e;
        spots.push([p.x - p.tz * o, p.z + p.tx * o]);
      }
    }
    for (const [x, z] of spots) {
      if (!inPoly(D.poly, x, z)) continue;
      const p = nearRoad(x, z);
      const yaw = D.fan || Math.hypot(p.x - x, p.z - z) < 42 ? Math.atan2(p.x - x, p.z - z) : -D.rot + (Math.floor(r() * 4) * Math.PI) / 2;
      const w = D.build[0] * (0.85 + r() * 0.3);
      const d = D.build[1] * (0.85 + r() * 0.3);
      if (!Ctx.clear(x, z, w + 1.6, d + 1.6, yaw, 2.6)) continue;
      const tall = D.tall[0] + (D.tall[1] - D.tall[0]) * r() ** 1.6;
      Ctx.claims.push({ x, z, r: Math.hypot(w, d) / 2 + 0.8, house: true, w, d, yaw });
      const y = ground(x, z);
      const F = frameAt(x, y, z, yaw);
      if (tall > 24 && r() < 0.8) {
        const t = tower(Ctx, x, z, yaw, w, d, tall, r, D.key, names);
        made.push({ x, z, yaw, w, d, H: tall, y, tower: true, key: D.key, t });
      } else {
        const H = Math.min(tall, 26);
        const b = roseBlock(B, F, w, d, H, r, { near: 2, board: r() < 0.75, skin: sk, signs: false, late: true, kit: kitFor(D.key) });
        for (const q of b.boards) boards.push({ ...q, y0: y, key: D.key });
        // as solid as it looks, terrace by terrace
        b.tiers.forEach((t, i) => addBlock(x + Math.sin(yaw) * t.z, z + Math.cos(yaw) * t.z, t.w, t.d, yaw, i ? y + b.tiers[i - 1].y - 0.1 : y - 2, y + t.y + 0.08));
        const t = b.tiers.at(-1);
        solidStuff(b, x, y, z, yaw);
        wire(B, F, w, d, Math.min(H, b.top), r, names, { tiers: b.tiers, stuff: b.stuff, turrets: b.turrets, key: D.key });
        const q = { x, z, yaw, w, d, H: b.top, y, key: D.key, front: b.front, tiers: b.tiers };
        made.push(q);
        roofs.push(roofNode({ x: x + Math.sin(yaw) * t.z, z: z + Math.cos(yaw) * t.z, yaw, w: t.w, d: t.d, y: y + t.y + 0.08, key: D.key, rim: b.rim, house: q }));
      }
    }
  }
  B.hue = null;
  Ctx.roofTone = Object.fromEntries(DISTRICTS.map((d) => [d.key, worldFor(d.key)]));
  const net = buildRoofs(Ctx, roofs);
  skywalks(Ctx, made, boards);
  // cables of light between neighbours
  for (let i = 0; i < made.length; i++)
    for (let j = i + 1; j < made.length; j++) {
      const a = made[i];
      const b = made[j];
      const L = Math.hypot(a.x - b.x, a.z - b.z);
      if (L > 62 || a.key !== b.key) continue;
      const h = Math.min(a.H, b.H);
      const gap = L - (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) * 0.36;
      if (gap < 3) continue;
      const ux = (b.x - a.x) / L;
      const uz = (b.z - a.z) / L;
      const ra = Math.min(a.w, a.d) / 2 - 0.3;
      const rb = Math.min(b.w, b.d) / 2 - 0.3;
      const [mx, mz] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
      if (r() < 0.45 && !Ctx.skywalks.some((s) => Math.hypot(s.x - mx, s.z - mz) < s.L / 2 + 9)) {
        const y = Math.max(a.y, b.y) + Math.max(9.6, h * 0.82);
        if (y > Math.max(a.y, b.y) + h - 0.5) continue;
        for (let k = 0; k < 2; k++) B.cable(k ? neon(NEON[(i + j) % 5]) : matt('#2b2230'), [a.x + ux * ra, y - k, a.z + uz * ra], [b.x - ux * rb, y - 1 - k, b.z - uz * rb], 1.4 + k, k ? 0.045 : 0.06);
      }
    }
  return { made, boards, net };
}

export { addWall, coastZ, riverDist, roadGap };
