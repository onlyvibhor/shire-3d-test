// (Pink City island) Whose city this is. Every open quarter, tower and gateway carries one of Vibhor
// Mathur's own series, films or results: the garden shows Birds, the palace of windows shows Eyes, the
// mango grove tells Afsaane Aam ke. All titles, lines and numbers are the site's own copy (data.js).
import * as THREE from 'three';
import { OWNER, PROJECTS } from './data.js';
import { QUARTERS, POND, groundAt, distToPath, coastR, SEA_LEVEL } from './world.js';
import { onCityRoad } from './city.js';
import { DARK, mesh, glow, canvasTexture } from './materials.js';
import { FONT, fitWrap, fit } from './type.js';

const TAU = Math.PI * 2;
const two = (n) => String(n).padStart(2, '0');
const lab = (name, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `assets/vid/lab/${name}-${two(from + i)}.mp4`);

// what each quarter shows. `clips` are square loops of the work itself; without them, stills
export const AREAS = {
  stepwell: { slug: 'power', map: 'Power stepwell', color: '#ffb03a', clips: ['happy', 'love', 'procrastination', 'destiny'].map((n) => `assets/vid/lab/power-${n}-sq.mp4`) },
  garden: { slug: 'birds', map: 'Birds garden', color: '#39c27a', clips: lab('birds', 1, 16) },
  lake: { slug: 'khwaab', map: 'Khwaab lake', color: '#7b8cff', second: 'undying-light' },
  stunt: { slug: 'ring', map: 'Back in the Ring', color: '#ff5a4a', slugs: ['ring'] },
  hawa: { slug: 'eyes', map: 'Eyes palace', color: '#ff5f8f', clips: lab('eyes', 1, 27) },
  theatre: { slug: 'modern-junkyard', map: 'Modern Junkyard', color: '#ffd34d', slugs: ['modern-junkyard', 'urbanclap', 'veggie-people', 'holi-stop-motion', 'valentines-week'] },
  kites: { slug: 'jaipur-ai', map: 'Midjourney terrace', color: '#ff8a4f', slugs: ['jaipur-ai'] },
  grove: { slug: 'afsaane', map: 'Afsaane Aam ke grove', color: '#f2a516', still: 'behance/afsaane/cover.jpg' },
};
// the action behind a quarter's own sign
export const areaAction = (key, where) => {
  const p = PROJECTS[AREAS[key].slug];
  return { kind: 'project', slug: AREAS[key].slug, label: `${p.title}: ${where}`, verb: 'View project' };
};

// words for the arches over the flyover: the work, and the name
export const TITLES = [
  OWNER.name, PROJECTS.btb.title, PROJECTS.trial.title, PROJECTS.ring.title, OWNER.name, PROJECTS['modern-junkyard'].title, PROJECTS.houseparty.title,
  PROJECTS.habitats.title, OWNER.name, PROJECTS['love-story'].title, PROJECTS.grofery.title, PROJECTS['magic-checkout'].title.replace(' Landing Page', ''), PROJECTS.birds.title, PROJECTS.eyes.title, PROJECTS.power.title,
].map((s) => s.toUpperCase());
// and for the six towers beside it: what it won, and what it did
export const HONOURS = ['SHORTY AWARDS WINNER', 'KYOORIUS FIRST LIST', 'ET DISRUPTION TEAM GOLD', '81 TV FILMS, NO CAMERAS', '30 FOUNDERS, 30 FILMS', '8.1M UNIQUE VIEWERS'];
// the tall boards on the neon towers
export const BOARDS = [
  { bg: '#2a0b3a', fg: '#ff5fd2', lines: ['VIBHOR', 'MATHUR', '✦'] },
  { bg: '#04263a', fg: '#5ff4ff', lines: ['81', 'TV FILMS', '0 SHOOTS'] },
  { bg: '#2b1a05', fg: '#ffcf5a', lines: ['SHORTY', 'AWARDS', 'WINNER'] },
  { bg: '#1a0b3a', fg: '#b9a4ff', lines: ['BREAK', 'TO', 'BUILD'] },
  { bg: '#04263a', fg: '#7dffc8', lines: ['8.1M', 'UNIQUE', 'VIEWERS'] },
  { bg: '#2b0a16', fg: '#ff8aa8', lines: ['TRIAL', 'OF THE', 'CENTURY'] },
  { bg: '#1b1405', fg: '#ffb25a', lines: ['BACK', 'IN THE', 'RING'] },
  { bg: '#0b1f12', fg: '#8dff9a', lines: ['WORK', 'WITH', 'VIBHOR'] },
];

const flat = (m) => ((m.userData.looked = true), m);

function panelTexture(p, color) {
  return canvasTexture(900, 1000, (c, w, h) => {
    c.fillStyle = '#12101f';
    c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    c.fillRect(0, 0, 18, h);
    const pad = 70;
    const W = w - pad * 2 + 20;
    c.textBaseline = 'top';
    c.textAlign = 'left';
    c.fillStyle = color;
    fit(c, OWNER.name.toUpperCase(), { weight: 700, size: 44, min: 20, family: FONT.sans, maxW: W });
    c.fillText(OWNER.name.toUpperCase(), pad, 70);
    c.fillStyle = '#ffffff';
    const t = fitWrap(c, p.title, { weight: 800, size: 128, min: 56, maxW: W, maxLines: 3 });
    t.lines.forEach((l, i) => c.fillText(l, pad, 160 + i * t.size * 1.04));
    let y = 160 + t.lines.length * t.size * 1.04 + 40;
    c.fillStyle = 'rgba(255,255,255,0.72)';
    const sub = [p.client, p.year].filter(Boolean).join(' · ');
    fit(c, sub, { weight: 600, size: 40, min: 18, family: FONT.sans, maxW: W });
    c.fillText(sub, pad, y);
    y += 86;
    c.fillStyle = '#ffffff';
    const b = fitWrap(c, p.tagline, { weight: 500, size: 50, min: 30, family: FONT.sans, maxW: W, maxLines: 5 });
    b.lines.forEach((l, i) => c.fillText(l, pad, y + i * b.size * 1.3));
  });
}
const plane = (w, h, map) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(new THREE.MeshBasicMaterial({ map, toneMapped: false })));
function blank(w, h) {
  const m = plane(1, 1, null);
  m.scale.set(w, h, 1);
  m.userData.dynamic = true;
  return m;
}

export function buildAreas(scene, { gallery, colliders, clickables, interactables, city, cinema = null, lite = false }) {
  const plan = city.skyway?.plan;
  const placed = [];
  const reels = []; // screens that play a loop when you're near

  // a loop over a still: the still shows until the film is running, and again once you've gone
  function reel(parent, w, h, clips, at, x, z) {
    if (lite || !clips?.length) return;
    const v = plane(w, h, null);
    v.position.set(at[0], at[1], at[2] + 0.02);
    v.visible = false;
    v.userData.dynamic = true;
    v.userData.noSolid = true;
    parent.add(v);
    reels.push({ mesh: v, clips, i: 0, x, z, el: null, on: false });
    return v;
  }
  function start(r) {
    r.on = true;
    if (!r.el) {
      const el = (r.el = document.createElement('video'));
      el.muted = true;
      el.playsInline = true;
      el.preload = 'auto';
      const tex = new THREE.VideoTexture(el);
      tex.colorSpace = THREE.SRGBColorSpace;
      r.mesh.material.map = tex;
      r.mesh.material.needsUpdate = true;
      el.addEventListener('playing', () => (r.mesh.visible = r.on));
      el.addEventListener('ended', () => {
        r.i = (r.i + 1) % r.clips.length;
        el.src = r.clips[r.i];
        if (r.on) el.play().catch(() => {});
      });
      el.addEventListener('error', () => (r.mesh.visible = false));
      el.src = r.clips[r.i];
    }
    r.el.play().catch(() => {});
  }
  function stop(r) {
    r.on = false;
    r.el?.pause();
    r.mesh.visible = false;
  }

  const stills = new THREE.TextureLoader();
  // an exhibition board: the work on the left, what it is on the right
  function board(area, x, z, yaw, first, slug = area.slug) {
    const p = PROJECTS[slug];
    const g = new THREE.Group();
    g.name = 'area-board';
    // (clear of the ground at both ends, on a slope)
    const y = Math.max(...[-4.8, -2.4, 0, 2.4, 4.8].map((k) => groundAt(x + Math.cos(yaw) * k, z - Math.sin(yaw) * k)));
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    const square = !!area.clips;
    const pw = square ? 5 : 8.4;
    const ph = square ? 5 : 4.72;
    const tw = ph * 0.9;
    const W = pw + tw;
    const lift = 1.5;
    const cy = lift + ph / 2;
    const px = -W / 2 + pw / 2;
    g.add(mesh(new THREE.BoxGeometry(W + 0.5, ph + 0.5, 0.3), DARK, 0, cy, -0.2));
    g.add(mesh(new THREE.BoxGeometry(W + 0.7, 0.14, 0.42), glow(area.color, 2.2), 0, lift + ph + 0.32, -0.2, false));
    g.add(mesh(new THREE.BoxGeometry(W + 0.7, 0.14, 0.42), glow(area.color, 2.2), 0, lift - 0.32, -0.2, false));
    for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.45, lift + 3, 0.45), DARK, s * (W / 2 - 0.9), (lift - 3) / 2, -0.2));
    const action = { kind: 'project', slug, label: p.title, verb: 'View project' };
    const text = plane(tw, ph, panelTexture(p, area.color));
    text.position.set(W / 2 - tw / 2, cy, 0);
    text.userData.action = action;
    g.add(text);
    clickables.push(text);
    scene.add(g);
    g.updateMatrixWorld(true);
    if (area.still) {
      const im = blank(pw, ph);
      im.position.set(px, cy, 0);
      stills.load(area.still, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        // (fill the frame, trimming the longer side)
        const k = t.image.width / t.image.height / (pw / ph);
        if (k > 1) (t.repeat.set(1 / k, 1), t.offset.set((1 - 1 / k) / 2, 0));
        else (t.repeat.set(1, k), t.offset.set(0, (1 - k) / 2));
        im.material.map = t;
        im.material.needsUpdate = true;
      });
      im.userData.action = action;
      g.add(im);
      clickables.push(im);
    } else {
      const im = blank(pw, square ? pw * 0.5625 : ph);
      im.position.set(px, cy, 0);
      g.add(im);
      gallery.exhibit(im, null, { pool: 'land', slugs: area.slugs || [slug], x, z });
    }
    if (area.clips) {
      const v = reel(g, pw, ph, [...area.clips.slice(first), ...area.clips.slice(0, first)], [px, cy, 0], x, z);
      if (v) (v.userData.action = action), clickables.push(v);
    }
    // the back: its name again, for whoever comes the other way
    const back = plane(W, ph, nameTexture(p.title, OWNER.name, area.color));
    back.position.set(0, cy, -0.37);
    back.rotation.y = Math.PI;
    back.userData.action = action;
    g.add(back);
    clickables.push(back);
    for (let k = -2; k <= 2; k++) colliders.push({ x: x + Math.cos(yaw) * k * (W / 5), z: z - Math.sin(yaw) * k * (W / 5), r: 0.5 });
    interactables.push({ ...action, x: x + Math.sin(yaw) * 2, z: z + Math.cos(yaw) * 2 });
    placed.push({ x, z, slug: area.slug });
  }

  // ----- a pair of boards by each quarter, facing the road or path people come by -----
  const open = (x, z, r) => {
    if (onCityRoad(x, z, r + 0.4) || distToPath(x, z) < r + 1.8 || plan?.blocked(x, z, r + 1) || groundAt(x, z) < SEA_LEVEL + 3.6 || Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.2 + r + 3) return false;
    if (Object.values(QUARTERS).some((q) => Math.hypot(q.x - x, q.z - z) < q.flat + r * 0.3)) return false;
    if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < 16)) return false;
    return !colliders.some((c) => !c.walkers && (c.box ? x > c.box.minX - r && x < c.box.maxX + r && z > c.box.minZ - r && z < c.box.maxZ + r : c.r >= 0.25 && Math.hypot(c.x - x, c.z - z) < c.r + r));
  };
  const near = (x, z) => {
    // the nearest way past: how far, and which way it lies
    for (let d = 2; d < 34; d += 1)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        const px = x + Math.sin(a) * d;
        const pz = z + Math.cos(a) * d;
        if (onCityRoad(px, pz, -0.5) || distToPath(px, pz) < 1.2) return { d, a };
      }
    return null;
  };
  for (const [key, area] of Object.entries(AREAS)) {
    const q = QUARTERS?.[key];
    if (!q) continue;
    const spots = [];
    for (const out of [2, 4, 6.5, 9, 12])
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * TAU;
        const x = q.x + Math.cos(a) * (q.flat + out);
        const z = q.z + Math.sin(a) * (q.flat + out);
        if (!open(x, z, 1)) continue;
        const n = near(x, z);
        if (!n || n.d < 4) continue;
        // both ends of the board need ground to stand on
        const ends = [-3.6, 3.6].map((k) => [x + Math.cos(n.a) * k, z - Math.sin(n.a) * k]);
        if (!ends.every(([ex, ez]) => open(ex, ez, 0.8) && Math.abs(groundAt(ex, ez) - groundAt(x, z)) < 1.1)) continue;
        // nothing tall right in front of it
        const fx = x + Math.sin(n.a) * 5;
        const fz = z + Math.cos(n.a) * 5;
        if (colliders.some((c) => !c.walkers && !c.box && c.r >= 0.6 && Math.hypot(c.x - fx, c.z - fz) < c.r + 5)) continue;
        spots.push({ x, z, a: n.a, cost: Math.abs(n.d - 7) + out * 0.4 });
      }
    spots.sort((s, t) => s.cost - t.cost);
    let n = 0;
    for (const s of spots) {
      if (n && placed.some((o) => o.slug === area.slug && Math.hypot(o.x - s.x, o.z - s.z) < q.flat * 1.2)) continue;
      board(area, s.x, s.z, s.a, n * 5, (n && area.second) || area.slug);
      if (++n === 2) break;
    }
  }

  // ----- the towers by the flyover: his work on great screens, towards the road and towards the island -----
  const sets = [['t20'], ['btb'], ['trial'], ['ace', 'magic-checkout'], ['toolkit', 'money'], ['ring', 'love-story']];
  (plan?.towers || []).forEach((t, k) => {
    if (!t.screen) return;
    for (const s of [1, -1]) {
      const { y, r } = t.screen;
      const w = 12;
      const h = 6.75;
      const g = new THREE.Group();
      g.name = 'tower-screen';
      const ca = Math.cos(t.a) * s;
      const sa = Math.sin(t.a) * s;
      g.position.set(t.x + ca * r, y, t.z + sa * r);
      g.rotation.y = Math.atan2(ca, sa);
      g.add(mesh(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.5), DARK, 0, 0, -0.3));
      g.add(mesh(new THREE.BoxGeometry(w + 0.7, 0.16, 0.6), glow('#ffd27a', 2), 0, h / 2 + 0.3, -0.3, false));
      const im = blank(w, h);
      g.add(im);
      scene.add(g);
      gallery.exhibit(im, null, { pool: 'land', slugs: sets[k % sets.length], x: t.x, z: t.z });
    }
  });

  // ----- the open-air cinema plays his films -----
  if (cinema) {
    const im = blank(cinema.w, cinema.h);
    im.name = 'cinema-screen';
    im.position.copy(cinema.pos);
    im.rotation.y = cinema.yaw;
    scene.add(im);
    im.updateMatrixWorld(true);
    gallery.exhibit(im, null, { pool: 'land', slugs: ['houseparty', 'khwaab', 'undying-light', ...AREAS.theatre.slugs], x: cinema.pos.x, z: cinema.pos.z });
    const holder = new THREE.Group();
    holder.position.copy(cinema.pos);
    holder.rotation.y = cinema.yaw;
    scene.add(holder);
    const v = reel(holder, cinema.w, cinema.h, [PROJECTS.houseparty.video], [0, 0, 0], cinema.pos.x, cinema.pos.z);
    if (v) (v.userData.action = { kind: 'project', slug: 'houseparty', label: PROJECTS.houseparty.title, verb: 'Watch' }), clickables.push(v);
  }

  // ----- VIBHOR MATHUR, in letters as tall as a house, standing in the shallows off the beach -----
  if (!lite) nameInTheSea(scene);

  let last = -9;
  return {
    placed,
    // only what's close plays: two loops at most
    update(t, { pos, active, night = 0 }) {
      if (t - last < 0.4) return;
      last = t;
      if (nameFace) nameFace.emissiveIntensity = 0.3 + night * 1.5;
      const byNear = active ? reels.map((r) => [Math.hypot(r.x - pos.x, r.z - pos.z), r]).sort((a, b) => a[0] - b[0]) : [];
      const want = new Set(byNear.filter(([d], i) => i < 2 && d < 42).map(([, r]) => r));
      for (const r of reels) {
        if (want.has(r) && !r.on) start(r);
        else if (!want.has(r) && r.on) stop(r);
      }
    },
  };
}

function nameTexture(title, sub, color) {
  return canvasTexture(1400, 720, (c, w, h) => {
    c.fillStyle = '#12101f';
    c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    c.fillRect(0, h - 22, w, 22);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    const t = fitWrap(c, title.toUpperCase(), { weight: 800, size: 190, min: 60, maxW: w - 140, maxLines: 2 });
    t.lines.forEach((l, i) => c.fillText(l, w / 2, h * 0.42 + (i - (t.lines.length - 1) / 2) * t.size * 1.05));
    c.fillStyle = color;
    fit(c, sub, { weight: 600, size: 64, min: 20, family: FONT.sans, maxW: w - 200 });
    c.fillText(sub, w / 2, h * 0.82);
  });
}

let nameFace = null; // the front of the letters, lit after dark
async function nameInTheSea(scene) {
  const { default: L } = await import('./content/name-letters.json');
  const H = 24; // metres to a letter
  const text = OWNER.name.toUpperCase();
  const face = flat((nameFace = new THREE.MeshStandardMaterial({ color: '#ff2f6d', roughness: 0.5, emissive: '#ff2f6d', emissiveIntensity: 0.3 })));
  const side = flat(new THREE.MeshStandardMaterial({ color: '#f2b544', roughness: 0.3, metalness: 0.75, emissive: '#7a3f00', emissiveIntensity: 0.45 }));
  const geo = {};
  const shape = (ch, key) =>
    (geo[ch + key] ||= (() => {
      const d = L[ch];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(d.v.map((v) => v / 1000), 3));
      g.setIndex(d[key]);
      const flatG = g.toNonIndexed();
      flatG.computeVertexNormals();
      return flatG;
    })());
  const adv = [...text].map((ch) => (ch === ' ' ? 420 : L[ch].x1 - L[ch].x0 + 110));
  const total = (adv.reduce((a, b) => a + b, 0) / 1000) * H;
  const mid = (100 * Math.PI) / 180;
  const R = coastR(mid) + 30;
  const root = new THREE.Group();
  root.name = 'sky-name';
  let run = -total / 2;
  [...text].forEach((ch, i) => {
    const w = (adv[i] / 1000) * H;
    if (ch !== ' ') {
      // read from the island, left to right is the way the angle grows
      const a = mid + (run + w / 2) / R;
      const g = new THREE.Group();
      g.position.set(Math.cos(a) * R, SEA_LEVEL - 0.6, Math.sin(a) * R);
      g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      const d = L[ch];
      for (const [key, m] of [['f', face], ['s', side]]) {
        const o = new THREE.Mesh(shape(ch, key), m);
        o.scale.setScalar(H);
        o.position.x = (-(d.x0 + d.x1) / 2000) * H;
        g.add(o);
      }
      root.add(g);
    }
    run += w;
  });
  root.updateMatrixWorld(true);
  scene.add(root);
}
