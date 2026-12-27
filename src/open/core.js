// What every builder of the open city shares: finding room for things, hooks into the game, the pool of
// pictures for each district.
import * as THREE from 'three';
import { H, G, NODES, NODE_R, ROADS, DISTRICTS, ground, roadGap, riverDist, coastZ, nearRoad, districtAt, smooth } from './plan.js';
import { addFloor, addPost } from './phys.js';
import { Builder, stone, neon, frameAt, metal, matt } from './build.js';
import { sweep } from './land.js';
import { Site } from './site.js';
import { pavingOf, worldFor } from './worlds.js';

const POOL = {
  razorpay: ['ring', 'magic-checkout', 'ace', 'passport', 'whatsapp', 'money', 'conv', 'intl', 't20', 'btb', 'trial', 'upi', 'upi-autopay', 'digital-billing', 'agent-studio', 'launch-film-1', 'launch-film-2', 'launch-film-3', 'launch-post-1', 'launch-post-2', 'launch-post-3', 'launch-post-4'],
  grofers: ['grofers-brand-films', 'moms-priceless', 'timeformom', 'grofers-corporate', 'grofers', 'winter-foods', 'love-story', 'diwali-2020', 'afsaane', 'unskippable', 'grofery', 'emotions-stickers', 'diwali-recipes', 'rakhi'],
  social: ['rakhi', 'emotions-stickers', 'diwali-recipes', 'social-gen', 'razorbae', 'winter-foods', 'love-story', 'diwali-2020', 'grofery', 'conv', 't20'],
  mentorship: ['mentor', 'mentor-samanvaya', 'mentor-growthschool', 'mentor-iiitd', 'mentor-designland', 'mentor-xtended', 'mentor-designtank', 'mentor-groundbreakin'],
  art: ['eyes', 'birds', 'power', 'habitats', 'absolut', 'jaipur-ai'],
  ai: ['toolkit', 'jaipur-ai', 'ai-works', 'khwaab', 'undying-light', 'houseparty', 'agent-studio', 'habitats'],
  films: ['houseparty', 'khwaab', 'undying-light', 'ai-works', 'urbanclap', 'veggie-people', 'holi-stop-motion', 'modern-junkyard', 'valentines-week', 'btb', 'grofers-brand-films'],
  awards: ['trial', 'btb', 't20', 'ring'],
  plaza: ['jaipur-ai', 'btb', 't20', 'ring', 'ace', 'money', 'passport'],
};
// what goes up in lights: the work, the clients, the crafts
const NAMES = {
  razorpay: ['Back in the Ring', 'Magic Checkout', 'Agentic Commerce', 'Passport', 'MoneySaver', 'UPI Autopay', 'Break To Build', 'Launch', 'Product films', 'Netbanking'],
  grofers: ['Grofery Talks', 'Afsaane Aam ke', 'Love Story', 'Winter Foods', 'Unskippable', 'Rakhi', 'Moms Make It Priceless', 'Grocery Saga'],
  social: ['Razorbae', 'Social Content Gen', 'Stories', 'Reels', 'Stickers', 'Rakhi', 'Diwali Recipes', 'Melancholy'],
  mentorship: ['ADPList', 'GrowthSchool', 'Designland', 'Design Tank', 'Groundbreakin', 'Fireside chat', 'Samanvaya'],
  art: ['Eyes', 'Birds', 'Power', 'Habitats', 'Absolut Landscapes', 'Found objects', 'Collage'],
  ai: ['AI Toolkit', 'Agent Studio', 'Midjourney', 'Higgsfield', 'Automation', 'AI films', 'Rajasthan in Midjourney'],
  films: ['Houseparty', 'Khwaab', 'Undying Light', 'Veggie People', 'All Things A', 'Happy Holi', 'Stop motion', 'Modern Junkyard'],
  awards: ['Shorty Awards', 'Kyoorius', 'ET Brand Disruption', 'Trial of the Century', 'Gold', 'First List'],
  plaza: ['Vibhor Mathur', 'Creative direction', 'Design leadership', 'Storytelling', 'Jaipur', 'Culture', 'Brand'],
};

export function createCore(scene, game) {
  const C = {
    scene, B: new Builder(), roads: ROADS, ground, pool: Object.fromEntries(Object.entries(POOL).map(([k, v]) => [k, [...v]])), names: NAMES,
    claims: [], acts: [], npcs: [], trees: [], parked: [], parkedBikes: [], parkedDune: [], ramps: [], hooks: [], ...game,
  };
  C.B.hueAt = (x, z) => {
    const D = districtAt(x, z);
    return D ? worldFor(D.key).hue : null;
  };
  C.each = (fn) => C.hooks.push(fn);
  C.act = (a) => (C.acts.push(a), a);
  C.npc = (n) => C.npcs.push(n);
  C.post = addPost;
  const wet = (x, z) => ground(x, z) < -0.25;
  C.open = (x, z, r) => {
    if (roadGap(x, z, r + 6) < r * 0.93 + 0.8) return false;
    if (C.claims.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r)) return false;
    for (let i = 0; i < 8; i++) if (wet(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r)) return false;
    return !wet(x, z);
  };
  // room for a turned rectangle, clear of roads (the raised ones too), water and everything claimed
  C.clear = (x, z, w, d, yaw, gap = 2) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const within = (px, pz, q, m) => {
      const k = Math.cos(q.yaw);
      const l = Math.sin(q.yaw);
      return Math.abs((px - q.x) * k - (pz - q.z) * l) < q.w / 2 + m && Math.abs((px - q.x) * l + (pz - q.z) * k) < q.d / 2 + m;
    };
    const me = { x, z, w, d, yaw };
    for (const q of C.claims) {
      if (Math.hypot(q.x - x, q.z - z) > q.r + Math.hypot(w, d) / 2 + 2) continue;
      if (!q.house) {
        if (Math.hypot(q.x - x, q.z - z) < q.r + Math.min(w, d) * 0.55) return false;
        continue;
      }
      const k = Math.cos(q.yaw);
      const l = Math.sin(q.yaw);
      for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) for (const t of [-0.5, 0, 0.5]) {
        if (within(q.x + k * u * q.w + l * t * q.d, q.z - l * u * q.w + k * t * q.d, me, 1.1)) return false;
        if (within(x + c * u * w + s * t * d, z - s * u * w + c * t * d, q, 1.1)) return false;
      }
    }
    for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) {
      const px = x + c * u * w + s * v * d;
      const pz = z - s * u * w + c * v * d;
      if (wet(px, pz) || roadGap(px, pz, 8) < gap || riverDist(px, pz) < 31) return false;
      if (C.claims.some((q) => !q.house && Math.hypot(q.x - px, q.z - pz) < q.r + 0.5)) return false;
    }
    return true;
  };
  // the nearest free, level plot to a spot: r across each way, facing the street, with a drive to it
  C.claim = (at, r, key, other = null) => {
    let spot = null;
    for (const [ax, az] of other ? [at, other] : [at]) {
      for (let d = 0; d <= 84 && !spot; d += 4) for (let i = 0, n = d ? Math.ceil(d / 2) : 1; i < n && !spot; i++) {
        const x = ax + Math.cos((i / n) * 6.283) * d;
        const z = az + Math.sin((i / n) * 6.283) * d;
        if (C.open(x, z, r)) spot = [x, z];
      }
      if (spot) break;
    }
    if (!spot) {
      console.warn('no room near', at, key);
      spot = at;
    }
    const [x, z] = spot;
    // level it, a little under its paving
    let y = 0;
    for (let i = 0; i < 9; i++) y += ground(x + (i ? Math.cos(i * 0.785) * r * 0.7 : 0), z + (i ? Math.sin(i * 0.785) * r * 0.7 : 0)) / 9;
    y = Math.max(0.05, y);
    for (let j = Math.floor((z - r - 16 - G.z0) / G.step); j <= (z + r + 16 - G.z0) / G.step + 1; j++)
      for (let i = Math.floor((x - r - 16 - G.x0) / G.step); i <= (x + r + 16 - G.x0) / G.step + 1; i++) {
        const px = G.x0 + i * G.step;
        const pz = G.z0 + j * G.step;
        const d = Math.hypot(px - x, pz - z);
        const w = (1 - smooth(r + 6, r + 16, d)) * smooth(1, 7, roadGap(px, pz, 10));
        const k = j * G.nx + i;
        if (w > 0 && H[k] > -0.4) H[k] += (y - (d < r + 7 ? 0.14 : 0) - H[k]) * w;
      }
    const n = nearRoad(x, z);
    const yaw = Math.atan2(n.x - x, n.z - z);
    C.claims.push({ x, z, r });
    addFloor(x, z, r * 2, r * 2, 0, (a, b) => (a * a + b * b < r * r ? y : null));
    const g = new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2);
    const D = districtAt(x, z)?.key;
    const W = D && worldFor(D);
    C.B.put(stone(pavingOf(D)), g, frameAt(x, y, z));
    C.B.cyl(stone(W ? W.deep : '#c67865'), r + 0.06, r + 0.06, 0.9, x, y - 0.9, z, null, 48, true);
    C.B.put(neon(W ? W.lights[1] : '#22e0ee'), new THREE.RingGeometry(r - 0.5, r - 0.36, 48).rotateX(-Math.PI / 2), frameAt(x, y + 0.03, z), false);
    const s = new Site(C, x, z, yaw, y);
    s.r = r;
    C.drive(x, z, y, r, n);
    return s;
  };
  // a drive wide enough for a car, from a plot's edge to the road, sloping gently between the two
  C.drive = (x, z, y, r, n) => {
    const L = Math.hypot(n.x - x, n.z - z);
    const ux = (n.x - x) / L;
    const uz = (n.z - z) / L;
    const end = L - 7;
    if (end - r < 1) return;
    const s = [];
    const N = Math.max(3, Math.ceil((end - r + 1.5) / 3));
    for (let i = 0; i <= N; i++) {
      const d = r - 1.5 + ((end - r + 1.5) * i) / N;
      const px = x + ux * d;
      const pz = z + uz * d;
      const k = i / N;
      s.push({ x: px, z: pz, y: y + (n.y + 0.1 - y) * k * k * (3 - 2 * k), tx: ux, tz: uz });
    }
    sweep(C.B, stone('#eab59f'), s, 0, N, [[-3.1, -0.9], [-3, 0], [3, 0], [3.1, -0.9]], 0.05);
    for (const e of [-1, 1]) sweep(C.B, neon('#ff4f9e'), s, 0, N, [[e * 2.9 - 0.06, 0], [e * 2.9 + 0.06, 0]], 0.075);
    const M = N;
    addFloor(x + ux * (r + end) * 0.5, z + uz * (r + end) * 0.5, 6, end - r + 3, Math.atan2(ux, uz), (lx, lz) => {
      const k = Math.max(0, Math.min(1, (lz + (r + end) * 0.5 - r + 1.5) / (end - r + 1.5)));
      return y + (n.y + 0.1 - y) * k * k * (3 - 2 * k) + 0.05;
    });
    C.claims.push({ x: x + ux * (r + (end - r) / 2), z: z + uz * (r + (end - r) / 2), r: 3.4, drive: true });
    return M;
  };
  // car parks: a level bay for each district, with things to drive in it
  C.carparks = () => {
    for (const d of [...DISTRICTS.map((q) => q.key), 'forest', 'fields', 'dunes', 'farms', 'cw', 'cp', 'cf', 'hs', 'hn', 'he']) {
      const [nx, nz] = NODES[d];
      let s = null;
      for (let i = 0; i < 12 && !s; i++) {
        const a = i * 0.524 + 0.3;
        const x = nx + Math.sin(a) * (NODE_R + 12);
        const z = nz + Math.cos(a) * (NODE_R + 12);
        if (C.open(x, z, 7.5)) s = C.claim([x, z], 7.5, d);
      }
      if (!s) continue;
      for (let i = -2; i <= 2; i++) C.B.box(matt('#fff8ea'), 0.14, 0.03, 5, i * 2.9, 0.01, -1.5, s.F);
      C.B.box(metal('#4b3a55'), 0.14, 3, 0.14, -6.2, 0, 3.4, s.F);
      C.B.box(neon('#4d8bff'), 0.9, 0.9, 0.1, -6.2, 2.6, 3.4, s.F);
      const free = [-4.35, -1.45, 1.45, 4.35].map((x) => s.at(x, -1.5));
      C.parked.push([...free[0], s.yaw, 'any'], [...free[1], s.yaw, 'any']);
      C.parkedBikes.push([...free[2], s.yaw, 'moto'], [...free[3], s.yaw, 'cycle']);
    }
  };
  C.coastZ = coastZ;
  return C;
}
