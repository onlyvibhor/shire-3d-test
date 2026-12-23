// (Pink City island) The Story Road: the career told in order, as nine gates over the boulevard. Each is
// a Jaipur pol with a neon edge that carries its chapter's years and title. Drive or walk through one
// and it lights up for good; between two gates the roadside screens show that chapter's work
// (src/citywork.js). The words are in src/chapters.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHAPTERS } from './chapters.js';
import { groundAt, walkY } from './world.js';
import { BR, Buckets, onCityRoad } from './city.js';
import { art, artModel } from './cityart.js';
import { archCurve } from './rooms/kit.js';
import { canvasTexture, mesh } from './materials.js';
import { FONT, fit, fitWrap } from './type.js';
import { makeChhatri } from './jaipur.js';

const TAU = Math.PI * 2;
const HALF = 5.2; // the boulevard, kerb to kerb with its footways
const POST = 2.2; // a tower's side
const MID = HALF + 0.5 + POST / 2; // from the middle of the road to the middle of a tower
const SPRING = 5.4;
const RISE = 2.5;
const TOP = 11.4;
const KEY = 'shire-story-road';
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// where the gates stand: evenly round the boulevard, each nudged to the nearest clear stretch
function sites({ colliders, streets, sky }) {
  const clear = (a) => {
    for (const s of streets) if (Math.abs(wrapA(a - s.a)) * BR(a) < (s.half ?? 2.2) + 9) return false;
    for (const side of [-1, 1]) {
      const r = BR(a) + side * MID;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (sky?.blocked(x, z, 2.4) || onCityRoad(x, z, -0.2)) return false;
      if (sky?.blocked(Math.cos(a) * (BR(a) + side * 3), Math.sin(a) * (BR(a) + side * 3), 1)) return false;
      for (const c of colliders) {
        if (c.box) {
          if (x > c.box.minX - 1.8 && x < c.box.maxX + 1.8 && z > c.box.minZ - 1.8 && z < c.box.maxZ + 1.8) return false;
        } else if (Math.hypot(c.x - x, c.z - z) < c.r + 1.7) return false;
      }
    }
    return true;
  };
  const step = TAU / CHAPTERS.length;
  let best = null;
  // the first gate stands near the way out from the arrival road; slide the whole ring until all fit
  for (let k = 0; k < 40; k++) {
    const a0 = 1.22 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.02;
    const got = [];
    let off = 0;
    for (let i = 0; i < CHAPTERS.length; i++) {
      for (let j = 0; j < 60; j++) {
        const d = (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.0075;
        if (!clear(a0 + i * step + d)) continue;
        got.push(a0 + i * step + d);
        off += Math.abs(d);
        break;
      }
    }
    const score = got.length * 10 - off;
    if (!best || score > best.score) best = { score, got };
    if (got.length === CHAPTERS.length && off < 0.35) break;
  }
  return best.got;
}

// the cusped span between the towers, flatter than a full half-circle
function spanShape(w) {
  const arc = archCurve(w, 0, 'scallop', 9).map(([x, y]) => [x, SPRING + (y / (w / 2)) * RISE]);
  return [[-w / 2, SPRING], ...arc, [w / 2, SPRING]];
}

function signTexture(c) {
  return canvasTexture(1536, 400, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#241033');
    bg.addColorStop(1, '#3a1440');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = c.color;
    g.fillRect(0, h - 12, w, 12);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = c.color;
    g.font = `600 54px ${FONT.mono}`;
    g.fillText(`CHAPTER ${c.n}  ·  ${c.years}`, w / 2, 66);
    g.fillStyle = '#ffffff';
    fit(g, c.title, { weight: 800, size: 144, min: 60, maxW: w - 120 });
    g.fillText(c.title, w / 2, 188);
    g.fillStyle = 'rgba(255,240,228,0.9)';
    const { size, lines } = fitWrap(g, c.line, { weight: 500, size: 50, min: 34, family: FONT.sans, maxW: w - 110, maxLines: 2 });
    lines.forEach((l, i) => g.fillText(l, w / 2, (lines.length > 1 ? 296 : 316) + i * size * 1.15));
  });
}
function numberTexture(c) {
  return canvasTexture(256, 384, (g, w, h) => {
    g.fillStyle = '#241033';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = c.color;
    g.lineWidth = 8;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = `800 210px ${FONT.display}`;
    g.fillText(String(c.n), w / 2, h * 0.44);
    g.fillStyle = c.color;
    g.font = `600 30px ${FONT.mono}`;
    g.fillText(`OF ${CHAPTERS.length}`, w / 2, h * 0.84);
  });
}

export function buildStoryRoad(scene, { colliders, interactables, clickables, streets = [], sky = null }) {
  const at = sites({ colliders, streets, sky });
  const B = new Buckets();
  const keep = (m) => ((m.userData.looked = true), m);
  const stone = art('stone', { color: '#f2ab96', emissive: '#f2ab96', emissiveIntensity: 0.08 }) || keep(new THREE.MeshStandardMaterial({ color: '#e59a86', roughness: 0.85 }));
  const lime = art('stone', { color: '#fbf3e4' }) || keep(new THREE.MeshStandardMaterial({ color: '#fbf3e4', roughness: 0.85 }));
  const frieze = art('frieze');
  const dark = keep(new THREE.MeshStandardMaterial({ color: '#2a1636', roughness: 0.6 }));
  const saved = new Set((() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } })());
  const gates = [];
  const M = new THREE.Matrix4();

  at.forEach((a, k) => {
    const c = CHAPTERS[k];
    const x = Math.cos(a) * BR(a);
    const z = Math.sin(a) * BR(a);
    const foot = (o) => groundAt(Math.cos(a) * (BR(a) + o), Math.sin(a) * (BR(a) + o));
    const y = Math.max(foot(0), foot(-MID), foot(MID));
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = -a; // its face looks along the road
    // two towers, each on a plinth with a cornice and a chhatri
    for (const s of [-1, 1]) {
      const low = foot(s * MID) - y - 0.8;
      g.add(mesh(new THREE.BoxGeometry(POST, TOP - low, POST + 0.5), stone, s * MID, (TOP + low) / 2, 0));
      g.add(mesh(new THREE.BoxGeometry(POST + 0.4, 1.1 - low, POST + 0.9), lime, s * MID, (1.1 + low) / 2, 0));
      for (const yy of [SPRING - 0.2, TOP]) g.add(mesh(new THREE.BoxGeometry(POST + 0.5, 0.3, POST + 1), lime, s * MID, yy + 0.1, 0));
      const dome = artModel('chhatri') || makeChhatri(1);
      dome.scale.setScalar(1.15);
      dome.position.set(s * MID, TOP + 0.25, 0);
      g.add(dome);
    }
    // the span: a cusped arch under a carved band
    const w = (MID - POST / 2) * 2;
    const line = spanShape(w);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, TOP);
    for (const [px, py] of line) shape.lineTo(px, py);
    shape.lineTo(w / 2, TOP);
    shape.closePath();
    const span = new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: false });
    span.translate(0, 0, -0.75);
    g.add(mesh(span, stone));
    g.add(mesh(new THREE.BoxGeometry(w, 0.3, 2), lime, 0, TOP + 0.1, 0));
    if (frieze) {
      for (const s of [-1, 1]) {
        const f = new THREE.PlaneGeometry(w, 0.9);
        const uv = f.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (Math.round((w / 6) * 10) / 10));
        const m = new THREE.Mesh(f, frieze);
        m.position.set(0, TOP + 0.72, s * 0.62);
        if (s < 0) m.rotation.y = Math.PI;
        g.add(m);
      }
      g.add(mesh(new THREE.BoxGeometry(w, 0.92, 1.2), lime, 0, TOP + 0.71, 0));
    }
    // the backing of the sign
    g.add(mesh(new THREE.BoxGeometry(9.1, 2.5, 1.72), dark, 0, TOP - 1.4, 0));
    g.updateMatrixWorld(true);
    B.absorb(g, M.identity());

    // what moves or lights up: the neon round the arch and up the towers, the sign, the numbers
    const neon = keep(new THREE.MeshStandardMaterial({ color: c.color, emissive: c.color, emissiveIntensity: 1 }));
    const live = new THREE.Group();
    live.name = 'story-gate';
    live.position.copy(g.position);
    live.rotation.copy(g.rotation);
    const tubes = [];
    for (const s of [-1, 1]) {
      tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.slice(1, -1).map(([px, py]) => new THREE.Vector3(px * 0.985, py - 0.05, s * 0.78))), 150, 0.07, 5));
      for (const e of [-1, 1]) {
        const p = new THREE.BoxGeometry(0.09, TOP - 1.4, 0.09);
        p.translate(e * (MID - POST / 2 - 0.02), (TOP + 1.2) / 2, s * (POST / 2 + 0.27));
        const q = p.clone();
        q.translate(e * (POST + 0.04), 0, 0);
        tubes.push(p, q);
      }
    }
    const tube = new THREE.Mesh(mergeGeometries(tubes.map((t) => (t.index ? t.toNonIndexed() : t))), neon);
    tube.userData.dynamic = true;
    live.add(tube);
    const action = { kind: 'chapter', index: k, label: `Chapter ${c.n}: ${c.title}`, verb: 'Read the chapter' };
    const st = signTexture(c);
    const nt = numberTexture(c);
    for (const s of [-1, 1]) {
      const plate = (W, H, map, px, py, pz) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
        m.position.set(px, py, s * pz);
        if (s < 0) m.rotation.y = Math.PI;
        m.userData.dynamic = true;
        m.userData.action = action;
        live.add(m);
        clickables.push(m);
        return m;
      };
      plate(8.7, 2.27, st, 0, TOP - 1.4, 0.88);
      for (const e of [-1, 1]) plate(1.3, 1.95, nt, e * MID, 3.1, POST / 2 + 0.28);
    }
    // a curtain of light you pass through
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.4, SPRING + 1.6),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color(c.color) } },
        vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        fragmentShader: `varying vec2 v; uniform float t; uniform float k; uniform vec3 c;
          void main() {
            float s = pow( abs( sin( v.x * 38.0 + sin( v.y * 5.0 - t * 2.0 ) * 1.4 ) ), 8.0 );
            float rise = fract( v.y * 1.4 - t * 0.45 + sin( v.x * 21.0 ) * 0.4 );
            float a = ( 0.10 + 0.5 * s * smoothstep( 0.55, 1.0, rise ) ) * pow( 1.0 - v.y, 1.6 ) * k;
            gl_FragColor = vec4( c * a, a );
          }`,
      })
    );
    veil.position.y = (SPRING + 1.6) / 2;
    veil.userData.dynamic = true;
    live.add(veil);
    scene.add(live);

    for (const s of [-1, 1]) {
      const r = BR(a) + s * MID;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      colliders.push({ x: px, z: pz, r: 1.75 });
      const inner = BR(a) + s * (MID - 2.6);
      interactables.push({ ...action, x: Math.cos(a) * inner, z: Math.sin(a) * inner });
    }
    gates.push({ a, x, y, z, c, neon, veil, seen: saved.has(c.id), flash: 0 });
  });
  const statics = B.build(scene, 'storyroad');

  const story = { title: 'The Story Road', intro: '', chapters: CHAPTERS.slice(0, gates.length).map((c) => ({ title: `${c.years} · ${c.title}`, line: c.line })), done: 'That’s the whole road. Turn into any avenue to explore the work.' };
  const nextOf = () => gates.findIndex((g) => !g.seen);
  let card = -1;
  let cardUntil = 0;
  const mid = new THREE.Vector3();

  return {
    gates,
    statics,
    chapters: CHAPTERS,
    // the chapter whose stretch of road this angle is on
    chapterAt(a) {
      if (!gates.length) return null;
      let best = gates.length - 1;
      let bd = Infinity;
      gates.forEach((g, k) => {
        const d = (((a - g.a) % TAU) + TAU) % TAU;
        if (d < bd) {
          bd = d;
          best = k;
        }
      });
      return CHAPTERS[best];
    },
    next: nextOf,
    progress: () => ({ n: gates.filter((g) => g.seen).length, total: gates.length }),
    // where to put someone who wants to start at gate k: a little before it, on the road, facing it
    start(k) {
      const g = gates[k];
      const a = g.a - 0.11;
      return { x: Math.cos(a) * (BR(a) - 1.4), z: Math.sin(a) * (BR(a) - 1.4), look: g };
    },
    // returns the guide card to show, if you're at a gate or have just passed one
    update(t, dt, { pos, on, fx, onReach }) {
      const next = nextOf();
      let near = -1;
      gates.forEach((g, k) => {
        const d = Math.hypot(pos.x - g.x, pos.z - g.z);
        g.flash = Math.max(0, g.flash - dt * 0.5);
        const breathe = k === next ? 0.6 + Math.sin(t * 2.4) * 0.4 : 0;
        g.neon.emissiveIntensity = (g.seen ? 1.5 : 0.5) + breathe + g.flash * 4;
        g.veil.visible = d < 160;
        g.veil.material.uniforms.t.value = t;
        g.veil.material.uniforms.k.value = (k === next ? 1 : g.seen ? 0.25 : 0.5) + g.flash * 2;
        if (!on) return;
        if (d < 30) near = k;
        if (d < 5.6 && Math.abs(walkY(pos.x, pos.z) - pos.y) < 3 && !g.inside) {
          g.inside = true;
          const first = !g.seen;
          g.seen = true;
          g.flash = 1;
          if (first) {
            saved.add(g.c.id);
            try { localStorage.setItem(KEY, JSON.stringify([...saved])); } catch { /* private mode */ }
          }
          fx?.rainConfetti(mid.set(g.x, g.y + 1, g.z), { n: first ? 170 : 60, w: 9, h: 6 });
          onReach?.(k, first, nextOf() < 0);
          cardUntil = t + 9;
          card = k;
        } else if (d > 12) g.inside = false;
      });
      if (near >= 0) {
        card = near;
        cardUntil = Math.max(cardUntil, t + 1.5);
      }
      if (!on || t > cardUntil) return null;
      return { ...story, current: card, next: nextOf(), seen: gates.map((g, k) => (g.seen ? k : -1)).filter((k) => k >= 0) };
    },
  };
}
