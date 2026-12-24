// the whole island, geometry, materials and pictures, handed to a small local server for Blender
// Needs `npm run dev` running and Playwright: node export-scene.mjs [http://localhost:5173] [room: awards, home, ai or fun]
import http from 'node:http'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const ROOM = process.argv[3] || '';
const OUT = fileURLToPath(new URL(`./work/scene${ROOM && '-' + ROOM}/`, import.meta.url)); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Access-Control-Allow-Headers', '*'); if (q.method === 'OPTIONS') return r.end(); const f = decodeURIComponent(q.url.slice(1)).replace(/[^\w.-]/g, '_'); q.pipe(fs.createWriteStream(OUT + f)).on('finish', () => r.end('ok')); }).listen(5199, '127.0.0.1');
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); const ev = (f, a) => page.evaluate(f, a);
await page.goto((process.argv[2] || 'http://localhost:5173') + '/?look=pink&full'); await page.waitForFunction(() => document.body.classList.contains('is-ready'), null, { timeout: 200000 }); await page.click('#btn-enter').catch(() => {});
await page.waitForFunction(() => window.__shire?.dayNight && window.__shire?.city, null, { timeout: 120000 }); await page.keyboard.press('Escape'); await ev(() => { window.__shire.dayNight.state.hour = 17; }); await page.waitForTimeout(3000); if (ROOM) { await ev((id) => window.__shire.nav.enter(id, { fade: false }), ROOM); await page.waitForFunction(() => window.__shire.state.indoor, null, { timeout: 120000 }); await page.waitForTimeout(4000); await ev((id) => window.__shire.rooms[id].group.getObjectByName('story').visible = false, ROOM); }
await ev(() => { window.__shire.storyRoad?.gates.forEach((g) => { g.neon.emissiveIntensity = 4; }); window.__shire.renderer.render = () => {}; });
const info = await ev(async (ROOM) => {
  const s = window.__shire, T = s.THREE; const scene = s.scene || s.city.group?.parent; const room = ROOM && s.rooms[ROOM]; const O = room ? room.origin : { x: 0, y: 0, z: 0 };
  const root = room ? room.group : scene.getObjectByName('outdoor') || scene;
  root.updateMatrixWorld(true);
  const put = (f, b) => fetch('http://127.0.0.1:5199/' + f, { method: 'POST', body: b });
  const geos = new Map(), mats = new Map(), texs = new Map(), objs = []; let parts = [], off = 0, file = 0; const files = [];
  const jobs = [];
  const flush = async () => { if (!parts.length) return; const n = `bin${file++}.bin`; await put(n, new Blob(parts)); parts = []; off = 0; };
  const arr = (a) => { const r = [file, off, a.length]; parts.push(a.slice().buffer); off += a.byteLength; return r; };
  const attr = (at, k) => { const o = new Float32Array(at.count * k); for (let i = 0; i < at.count; i++) for (let j = 0; j < k; j++) o[i * k + j] = at.getComponent(i, j); return o; };
  const geo = (g, o) => { const key = o.isSkinnedMesh ? o.uuid : g.uuid; if (geos.has(key)) return geos.get(key);
    const P = g.attributes.position; if (!P) return -1; let p = attr(P, 3);
    if (o.isSkinnedMesh) { const v = new T.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); o.applyBoneTransform(i, v); p.set([v.x, v.y, v.z], i * 3); } }
    const rec = { p: arr(p) }; if (g.index) { const ix = new Uint32Array(g.index.count); for (let i = 0; i < ix.length; i++) ix[i] = g.index.getX(i); rec.i = arr(ix); }
    if (g.attributes.normal && !o.isSkinnedMesh) rec.n = arr(attr(g.attributes.normal, 3)); if (g.attributes.uv) rec.u = arr(attr(g.attributes.uv, 2)); if (g.attributes.color) rec.c = arr(attr(g.attributes.color, 3));
    if (g.groups?.length) rec.g = g.groups.map(x => [x.start, x.count, x.materialIndex]); const id = geos.size; geos.set(key, id); (geo.list ||= []).push(rec); return id; };
  const tex = (t) => { if (!t || !t.image) return null; const k = t.source.uuid; const url = t.image.currentSrc || t.image.src || ''; const m = url.match(/\/assets\/.*$/);
    if (!texs.has(k)) { let f = m ? 'PUB' + decodeURIComponent(m[0].split('?')[0]) : `tex${texs.size}.png`; try { if (!m) { let c = t.image; if (c.data) f = null; else { if (!(c instanceof HTMLCanvasElement)) { const d = document.createElement('canvas'); d.width = c.videoWidth || c.width; d.height = c.videoHeight || c.height; d.getContext('2d').drawImage(c, 0, 0); c = d; } jobs.push([f, c]); } } } catch { f = null; } texs.set(k, f); }
    return texs.get(k) && { f: texs.get(k), r: [t.repeat.x, t.repeat.y], o: [t.offset.x, t.offset.y], flip: t.flipY !== false, srgb: t.colorSpace === 'srgb' }; };
  const mat = (m) => { if (mats.has(m)) return mats.get(m); const id = mats.size; mats.set(m, id); const c = (x) => x ? [x.r, x.g, x.b] : null;
    (mat.list ||= []).push({ t: m.type, name: m.name, color: c(m.color), map: tex(m.map), normalMap: tex(m.normalMap), roughMap: tex(m.roughnessMap), rough: m.roughness, metal: m.metalness, em: c(m.emissive), emMap: tex(m.emissiveMap), emI: m.emissiveIntensity, base: m.userData.base, tr: m.transparent, op: m.opacity, vc: m.vertexColors, add: m.blending === 2, cc: m.clearcoat, surf: m.userData.surface, trans: m.transmission, at: m.alphaTest, flat: m.flatShading, noInk: m.userData.noInk, one: m.side === 0 }); return id; };
  const pathOf = (o) => { const a = []; while (o && o !== root) { if (o.name) a.unshift(o.name); o = o.parent; } return a.join('/'); };
  let n = 0;
  const walk = async (o, vis) => { vis = vis && o.visible; if (!vis) return;
    if (o.isMesh && o.geometry && o.material) { const g = geo(o.geometry, o); if (g >= 0) { const rec = { g, m: [].concat(o.material).map(mat), n: pathOf(o), w: o.matrixWorld.toArray().map((x, i) => +(x - (i === 12 ? O.x : i === 13 ? O.y : i === 14 ? O.z : 0)).toFixed(5)) };
        const dr = o.geometry.drawRange; if (Number.isFinite(dr.count)) rec.dr = [dr.start, dr.count];
        if (o.isInstancedMesh) { rec.inst = arr(new Float32Array(o.instanceMatrix.array.slice(0, o.count * 16))); if (o.instanceColor) rec.ic = arr(new Float32Array(o.instanceColor.array.slice(0, o.count * 3))); }
        objs.push(rec); n++; if (off > 60e6) await flush(); } }
    for (const c of o.children) await walk(c, vis); };
  await walk(root, true); await flush();
  for (const [f, c] of jobs) { try { let k = c; const M = Math.max(c.width, c.height); if (M > 1024) { k = document.createElement('canvas'); k.width = Math.round(c.width * 1024 / M); k.height = Math.round(c.height * 1024 / M); k.getContext('2d').drawImage(c, 0, 0, k.width, k.height); } const u = k.toDataURL('image/png'); const bin = atob(u.slice(u.indexOf(',') + 1)); const a = new Uint8Array(bin.length); for (let i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i); await put(f, a); } catch (e) { console.log('tex', f, e.message); } }
  const p = s.city.skyway.plan;
  await put('scene.json', JSON.stringify({ geos: geo.list, mats: mat.list, objs, room: room && { w: room.w, d: room.d, h: room.h, lights: room.lights.map((l) => [l.position.x, l.position.y, l.position.z, l.intensity, l.color.r, l.color.g, l.color.b]), stands: room.focus.list.filter((e) => e.kind === 'stand').map((e) => [e.x, e.y, e.z, e.nx || 0]) }, gates: (s.storyRoad?.gates || []).map((g) => [g.a, g.x, g.y, g.z]), towers: p.towers.map(t => ({ a: t.a, x: t.x, z: t.z, y: t.y, top: t.top })), ring: Array.from({ length: 360 }, (_, i) => { const a = i * Math.PI / 180; const g = (r) => s.walkY(Math.cos(a) * r, Math.sin(a) * r); return [p.R2(a), p.ringY(a), p.upR(a), p.upY(a), g(190), g(120)]; }) }));
  return { n, geos: geos.size, mats: mats.size, texs: texs.size, shaders: [...mats.keys()].filter(m => m.isShaderMaterial).length };
}, ROOM);
console.log(info); await browser.close(); srv.close();
