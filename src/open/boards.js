// The pictures of the city: every image of the work on a board, a wall or a screen, and numbered boards
// waiting for more (src/content/slots). From afar they all share one small sheet; the full picture loads
// as you come near and is let go again once you've left.
import * as THREE from 'three';
import { TEXTURE_CAP } from '../compat.js';
import list from '../content/open-boards.json';
import { PROJECTS } from '../data.js';
import { canvasTexture } from '../materials.js';
import { once } from './lean.js';
import { keep, matt, metal, neon, sign, text, frameAt } from './build.js';

const files = import.meta.glob('../content/slots/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { eager: true, query: '?url', import: 'default' });
const MINE = {};
for (const [path, url] of Object.entries(files)) {
  const m = path.split('/').pop().match(/^0*(\d+)[\s_-]*(.*)\.\w+$/);
  if (m) MINE[+m[1]] = { url, title: m[2].trim() };
}
export const SLOTS = 48; // placeholder boards in the city
const MAX = 30; // full pictures held at once

export function createBoards(scene, C) {
  const boards = [];
  const queue = new Map();
  for (const it of list.items) (queue.get(it.slug) || queue.set(it.slug, []).get(it.slug)).push(it);
  const used = new Set();
  let slot = 0;

  const sheet = new THREE.TextureLoader().load('assets/img/open-thumbs.webp');
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.generateMipmaps = false;
  sheet.minFilter = THREE.LinearFilter;
  const farMat = keep(new THREE.MeshBasicMaterial({ map: sheet }));
  // the waiting boards, painted on one sheet
  const COLS = 6;
  const ROWS = Math.ceil(SLOTS / COLS);
  const wait = canvasTexture(COLS * 320, ROWS * 200, (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const col = ['#ff5fa8', '#22d3e0', '#ffb02e', '#8b6bff'];
    for (let i = 0; i < SLOTS; i++) {
      const x = (i % COLS) * 320;
      const y = Math.floor(i / COLS) * 200;
      c.fillStyle = '#221733';
      c.fillRect(x, y, 320, 200);
      c.strokeStyle = col[i % 4];
      c.lineWidth = 5;
      c.setLineDash([14, 9]);
      c.strokeRect(x + 14, y + 14, 292, 172);
      c.setLineDash([]);
      c.fillStyle = col[i % 4];
      c.font = '800 84px "Bricolage Grotesque", system-ui, sans-serif';
      c.fillText(String(i + 1).padStart(2, '0'), x + 160, y + 84);
      c.fillStyle = '#fff';
      c.font = '700 25px "Inter Tight", system-ui, sans-serif';
      c.fillText('YOUR IMAGE', x + 160, y + 146);
    }
  });
  once(wait);
  const waitMat = keep(new THREE.MeshBasicMaterial({ map: wait }));

  const uvs = (g, u0, u1, v0, v1) => {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
    return g;
  };
  function face(b) {
    const g = new THREE.PlaneGeometry(b.w, b.h);
    if (b.slot) {
      const i = (b.slot - 1) % SLOTS;
      const u = (i % COLS) / COLS;
      const v = 1 - Math.floor(i / COLS) / ROWS;
      uvs(g, u + 0.002, u + 1 / COLS - 0.002, v - 1 / ROWS + 0.004, v - 0.004);
    } else {
      const u = ((b.item.at % list.cols) * list.w + 1) / list.sw;
      const v = 1 - (Math.floor(b.item.at / list.cols) * list.h + 1) / list.sh;
      uvs(g, u, u + (list.w - 2) / list.sw, v - (list.h - 2) / list.sh, v);
    }
    const m = new THREE.Mesh(g, b.slot ? waitMat : farMat);
    m.position.set(b.x, b.y, b.z);
    m.rotation.y = b.yaw;
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    m.userData.board = b;
    b.mesh = m;
    b.far = m.material;
    b.g0 = g;
    scene.add(m);
  }
  const title = (slug) => PROJECTS[slug]?.title || '';

  // ---------- choosing pictures ----------
  // the next picture of these projects, one whose shape suits if there is one
  function next(slugs, tall = null) {
    for (const strict of tall === null ? [false] : [true, false])
      for (const s of slugs) {
        const q = queue.get(s);
        const i = q ? q.findIndex((it) => !strict || (tall ? it.aspect < 1.05 : it.aspect >= 1.05)) : -1;
        if (i < 0) continue;
        const [it] = q.splice(i, 1);
        used.add(it);
        // (take turns, so neighbours show different work)
        slugs.push(slugs.splice(slugs.indexOf(s), 1)[0]);
        return it;
      }
    return null;
  }
  const left = (slugs) => slugs.reduce((n, s) => n + (queue.get(s)?.length || 0), 0);

  // ---------- hanging them ----------
  // a picture in a space w by h; `frame`: 'neon', 'plain' or none; without a picture, a numbered board
  function hang(at, item, { frame = 'neon', color = '#22d3e0', act = true } = {}) {
    let { w, h } = at;
    const b = { x: at.x, y: at.y, z: at.z, yaw: at.yaw };
    if (item) {
      const a = Math.max(0.5, Math.min(2.4, item.aspect));
      if (w / h > a) w = h * a;
      else h = w / a;
      Object.assign(b, { item, slug: item.slug, src: item.src, title: title(item.slug) });
    } else {
      b.slot = (slot++ % SLOTS) + 1;
      const mine = MINE[b.slot];
      if (mine) (b.src = mine.url), (b.title = mine.title);
    }
    if (at.foot !== undefined) b.y = at.foot + h / 2;
    b.w = w;
    b.h = h;
    face(b);
    const F = frameAt(b.x, b.y, b.z, b.yaw);
    const B = C.B;
    if (frame) {
      B.box(matt('#241a2e'), w + 0.36, h + 0.36, 0.22, 0, -h / 2 - 0.18, -0.15, F);
      // the back, for boards you can walk round
      B.box(matt('#b8604f'), w + 0.3, h + 0.3, 0.05, 0, -h / 2 - 0.15, -0.28, F);
      if (frame === 'neon') {
        const n = neon(color);
        for (const s of [-1, 1]) {
          B.box(n, w + 0.5, 0.07, 0.07, 0, (s * (h + 0.44)) / 2 - 0.035, 0, F);
          B.box(n, 0.07, h + 0.5, 0.07, (s * (w + 0.44)) / 2, -h / 2 - 0.25, 0, F);
        }
      }
    }
    boards.push(b);
    if (act && b.y - h / 2 - (at.ground ?? 0) < 4.2 && !b.slot) C.act({ x: b.x + Math.sin(b.yaw) * 1.8, y: at.ground ?? 0, z: b.z + Math.cos(b.yaw) * 1.8, r: Math.max(2.4, w * 0.5), kind: 'project', slug: b.slug, label: b.title, verb: 'Open case study' });
    if (b.slot && act && b.y - h / 2 - (at.ground ?? 0) < 4.2) C.act({ x: b.x + Math.sin(b.yaw) * 1.8, y: at.ground ?? 0, z: b.z + Math.cos(b.yaw) * 1.8, r: 2.6, kind: 'toast', label: b.title || `Board ${b.slot}`, verb: 'Look at', text: b.title ? `<b>${b.title}</b>` : `<b>Board ${String(b.slot).padStart(2, '0')} is waiting for a picture.</b><br>More work is on its way.` });
    return b;
  }
  // a hoarding on legs beside a street
  function stand(x, z, yaw, w, h, item, { y = C.ground(x, z), leg = 2, color, name = true } = {}) {
    const b = hang({ x, z, yaw, w, h, foot: y + leg, ground: y, y: 0 }, item, { color });
    const F = frameAt(x, y, z, yaw);
    const B = C.B;
    const top = leg + b.h;
    for (const s of [-1, 1]) {
      B.box(metal('#4a3b52'), 0.2, top, 0.2, s * b.w * 0.36, 0, -0.36, F);
      C.post(x + Math.cos(yaw) * s * b.w * 0.36 - Math.sin(yaw) * 0.36, z - Math.sin(yaw) * s * b.w * 0.36 - Math.cos(yaw) * 0.36, 0.2, y, y + top);
    }
    // its back: ribs and a glow, so it's worth seeing from behind too
    B.box(matt('#b8604f'), b.w + 0.2, b.h + 0.2, 0.06, 0, leg - 0.1, -0.3, F);
    for (const e of [-1, 1]) B.bar(neon(color || '#22d3e0'), [-b.w * 0.42 * e, leg + 0.3, -0.36], [b.w * 0.42 * e, leg + b.h - 0.3, -0.36], 0.035, F, 4);
    for (let i = -1; i <= 1; i++) B.box(metal('#8a5a48'), b.w * 0.96, 0.12, 0.12, 0, leg + b.h * (0.5 + i * 0.36), -0.42, F);
    if (name && b.title) sign(B, text(b.title.toUpperCase(), { fg: '#ffe9c4' }), 0.52, 0, leg - 0.42, 0.02, F, { max: b.w });
    return b;
  }

  // ---------- the full pictures, near you ----------
  let busy = 0;
  let held = 0;
  const pos = new THREE.Vector3();
  async function load(b) {
    b.state = 1;
    busy++;
    try {
      const blob = await (await fetch(b.src)).blob();
      const probe = await createImageBitmap(blob);
      // (never over the renderer's limit: it would shrink it again, and may turn it upside down doing so)
      const k = Math.min(1, Math.min(b.fit ? 1600 : 1024, TEXTURE_CAP) / Math.max(probe.width, probe.height));
      const img = await createImageBitmap(probe, { resizeWidth: Math.max(1, Math.round(probe.width * k)), resizeHeight: Math.max(1, Math.round(probe.height * k)), resizeQuality: 'high', imageOrientation: 'flipY' });
      const a = probe.width / probe.height;
      probe.close();
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      t.anisotropy = 4;
      // (fills its board, cropped from the middle)
      const f = b.w / b.h;
      if (b.fit); // (or the whole of it, for a story)
      else if (a > f) (t.repeat.x = f / a), (t.offset.x = (1 - f / a) / 2);
      else (t.repeat.y = a / f), (t.offset.y = (1 - a / f) / 2);
      t.needsUpdate = true;
      once(t);
      b.tex = t;
      b.mesh.material = keep(new THREE.MeshBasicMaterial({ map: t, color: farMat.color }));
      b.mesh.geometry = b.fit ? new THREE.PlaneGeometry(Math.min(b.w, b.h * a), Math.min(b.h, b.w / a)) : new THREE.PlaneGeometry(b.w, b.h);
      b.state = 2;
      held++;
    } catch {
      b.state = 3; // couldn't be read: the small one stays
    }
    busy--;
  }
  function drop(b) {
    b.mesh.geometry.dispose();
    b.mesh.geometry = b.g0;
    b.mesh.material.dispose();
    b.mesh.material = b.far;
    b.tex.dispose();
    b.tex.image.close?.();
    b.tex = null;
    b.state = 0;
    held--;
  }
  // another picture on the same board, for as long as someone's looking at it
  // what shows round a picture that doesn't fill its board
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#1a0b22' }));
  mat.visible = false;
  scene.add(mat);
  function behind(b, on) {
    mat.visible = on;
    if (!on) return;
    mat.position.set(b.x - Math.sin(b.yaw) * 0.02, b.y, b.z - Math.cos(b.yaw) * 0.02);
    mat.rotation.y = b.yaw;
    mat.scale.set(b.w, b.h, 1);
  }
  // a clip, played on the board
  function film(b, url) {
    const el = document.createElement('video');
    Object.assign(el, { src: url, muted: true, loop: true, playsInline: true });
    const ticket = (b.ticket = (b.ticket || 0) + 1);
    el.addEventListener('playing', () => {
      if (b.ticket !== ticket) return;
      const a = el.videoWidth / el.videoHeight;
      const t = new THREE.VideoTexture(el);
      t.colorSpace = THREE.SRGBColorSpace;
      if (b.state === 2) drop(b);
      b.src = url;
      b.fit = true;
      b.tex = t;
      b.mesh.material = keep(new THREE.MeshBasicMaterial({ map: t }));
      b.mesh.geometry = new THREE.PlaneGeometry(Math.min(b.w, b.h * a), Math.min(b.h, b.w / a));
      b.state = 2;
      held++;
      if (!b.frame) behind(b, true);
    }, { once: true });
    el.play().catch(() => {});
    return el;
  }
  async function swap(b, src, fit = false) {
    b.src = src;
    b.fit = fit;
    const ticket = (b.ticket = (b.ticket || 0) + 1);
    const n = { ...b, state: 0, tex: null, mesh: { geometry: null, material: null } };
    // (its own picture may still be on the way)
    while (b.state === 1) await new Promise((r) => setTimeout(r, 40));
    if (b.ticket !== ticket) return;
    await load(n);
    if (n.state !== 2) return;
    if (b.ticket !== ticket) return void (n.tex.dispose(), n.mesh.material.dispose(), n.mesh.geometry.dispose(), held--);
    if (b.state === 2) drop(b);
    b.mesh.material = n.mesh.material;
    b.mesh.geometry = n.mesh.geometry;
    b.tex = n.tex;
    b.state = 2;
    if (!b.frame) behind(b, fit);
  }
  let k = 0;
  function update(camera) {
    camera.getWorldPosition(pos);
    let want = null;
    let wd = Infinity;
    for (let n = Math.ceil(boards.length / 12); n--; ) {
      const b = boards[k++ % boards.length];
      const d = Math.hypot(b.x - pos.x, b.y - pos.y, b.z - pos.z);
      const reach = Math.min(190, 22 * Math.max(b.w, b.h));
      b.mesh.visible = d < Math.max(260, reach * 2.6);
      if (b.state === 2 && !b.keep && d > reach * 1.35) drop(b);
      else if (!b.state && b.src && d < reach && d / reach < wd) (want = b), (wd = d / reach);
    }
    if (want && busy < 3 && held + busy < MAX) load(want);
  }
  return {
    // (one that's about to be looked at from far off)
    warm: (b, on) => ((b.keep = on), on && !b.state && b.src && load(b)),
    boards, next, left, hang, stand, update, swap, film,
    release: (b) => (b.ticket = (b.ticket || 0) + 1) && b.state === 2 && drop(b),
    // (pictures shine less at night, so they don't glare)
    night: (n) => {
      const c = 1 - n * 0.22;
      farMat.color.setScalar(c);
      waitMat.color.setScalar(c);
      for (const b of boards) if (b.tex) b.mesh.material.color.setScalar(c);
    },
    unused: () => list.items.filter((it) => !used.has(it)),
    get held() {
      return held;
    },
    total: list.items.length,
  };
}
