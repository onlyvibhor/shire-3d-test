// Things the scripts share: a crowd that costs almost nothing, a light to walk towards, places to put
// things, and people who are only on the phone.
import { pad } from '../pad.js';
import * as THREE from 'three';
import { Model } from './model.js';
import { roadGap } from '../plan.js';
import { floorAt, collide } from '../phys.js';

export const caller = (name, color = '#ffcf4a', voice = 1, rough = 0) => ({ name, color, voice, rough, talk() {} });
export const rnd = (k = 1) => (Math.random() - 0.5) * 2 * k;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

// ---------- a crowd ----------
const SKIN = ['#b9784f', '#8f5a3c', '#d09a70', '#a86a45', '#754630'];
const LOOKS = [
  ['#e2407a', '#fff0df', 'kurta'], ['#1f8f8a', '#ffcf4a', 'sari'], ['#ffb02e', '#2b2b45', 'shirt'],
  ['#6a4ad0', '#ff9fd0', 'sari'], ['#f4ecdf', '#e8dcc6', 'kurta'], ['#ff7a3c', '#3a4a6a', 'shirt'],
];
function body(k, up) {
  const [c, d, cut] = LOOKS[k];
  const skin = SKIN[k % SKIN.length];
  const m = new Model();
  if (cut === 'sari') {
    m.turn([[0.25, 0], [0.22, 0.3], [0.16, 0.75], [0.17, 0.95]], 0, 0.05, 0, d, undefined, 12).ball(0.19, 0, 1.18, 0, c, [1, 1.25, 0.78], undefined, 10);
    m.tube([[-0.16, 1.4, 0.06], [0.02, 1.2, 0.17], [0.16, 0.95, 0.12], [0.2, 0.5, -0.06]], 0.055, d, 0.08, 8);
  } else {
    for (const e of [-1, 1]) m.cyl(0.07, 0.085, 0.8, e * 0.09, 0.42, 0, d, undefined, 8).ball(0.075, e * 0.09, 0.05, 0.05, '#2b1c1c', [1, 0.7, 1.7], undefined, 8);
    m.ball(0.2, 0, 1.15, 0, c, [1, 1.35, 0.76], undefined, 10);
    if (cut === 'kurta') m.turn([[0.25, 0], [0.19, 0.5]], 0, 0.6, 0, c, undefined, 12);
  }
  for (const e of [-1, 1]) {
    const p = up ? [[e * 0.18, 1.33, 0], [e * 0.33, 1.52, 0.05], [e * 0.27, 1.86, 0.08]] : [[e * 0.18, 1.33, 0], [e * 0.27, 1.08, 0.02], [e * 0.24, 0.82, 0.12]];
    m.tube(p.slice(0, 2), 0.058, c, 0.05, 4).tube(p.slice(1), 0.045, skin, 0.04, 4);
  }
  m.cyl(0.055, 0.055, 0.12, 0, 1.44, 0, skin, undefined, 8).ball(0.125, 0, 1.6, 0.01, skin, [0.92, 1.12, 1], undefined, 12);
  m.ball(0.137, 0, 1.645, -0.025, '#1d1218', [0.98, 0.98, 1], undefined, 10);
  if (cut === 'sari') m.ball(0.075, 0, 1.62, -0.15, '#1d1218', 1, undefined, 8);
  for (const e of [-1, 1]) m.ball(0.016, e * 0.045, 1.6, 0.125, '#160d10', 1, undefined, 6);
  return m.done().children[0].geometry;
}
let bodies = null;
let mat = null;
export class Crowd {
  constructor(m, most) {
    bodies ||= LOOKS.map((_, k) => [body(k, false), body(k, true)]);
    if (!mat) (mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.6 })), (mat.userData.looked = true);
    this.list = [];
    this.all = bodies.map((g) => g.map((q) => {
      const i = new THREE.InstancedMesh(q, mat, Math.ceil(most / LOOKS.length) + 1);
      i.frustumCulled = false;
      i.castShadow = true;
      i.count = 0;
      m.add(i);
      return i;
    }));
    m.after(() => this.all.flat().forEach((i) => i.dispose()));
    this.o = new THREE.Object3D();
    this.max = most;
  }
  // somebody: they stand, or walk to (tx, tz) at `v`; mood > 0.5 has their arms up
  put(x, y, z, h = 0, more = {}) {
    if (this.list.length >= this.max) return null;
    const p = { x, y, z, h, v: 1.7 + Math.random() * 0.7, mood: 0, look: this.list.length % LOOKS.length, off: Math.random() * 6, size: 0.93 + Math.random() * 0.14, hop: 0, ...more };
    this.list.push(p);
    return p;
  }
  update(t, dt) {
    const n = this.all.map(() => [0, 0]);
    const o = this.o;
    for (const p of this.list) {
      let step = 0;
      if (p.tx !== undefined) {
        const dx = p.tx - p.x;
        const dz = p.tz - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.15) (p.tx = undefined), p.there?.(p);
        else {
          const s = Math.min(d, p.v * dt);
          p.x += (dx / d) * s;
          p.z += (dz / d) * s;
          p.h = turnTo(p.h, Math.atan2(dx, dz), dt * 8);
          step = 1;
        }
      } else if (p.face !== undefined) p.h = turnTo(p.h, p.face, dt * 5);
      p.hop += ((p.mood > 0.5 ? 1 : 0) - p.hop) * Math.min(1, dt * 5);
      const w = t * (step ? 9 : 7.4) + p.off * (p.beat ? 0.08 : 1);
      o.position.set(p.x, p.y + Math.abs(Math.sin(w)) * (step ? 0.045 : 0.2 * p.hop), p.z);
      o.rotation.set(step ? 0.06 : 0, p.h, Math.sin(w) * (step ? 0.05 : 0.02 + 0.07 * p.hop), 'YXZ');
      o.scale.setScalar(p.gone ? 0 : p.size);
      o.updateMatrix();
      const up = p.mood > 0.5 && !step ? 1 : 0;
      const g = this.all[p.look][up];
      if (n[p.look][up] < g.instanceMatrix.count) g.setMatrixAt(n[p.look][up]++, o.matrix);
    }
    this.all.forEach((q, k) => q.forEach((g, u) => ((g.count = n[k][u]), (g.instanceMatrix.needsUpdate = true))));
  }
}

// ---------- a light over a place ----------
const beamGeo = new THREE.CylinderGeometry(0.7, 0.7, 14, 24, 1, true).translate(0, 7, 0);
export function pin(m, color = '#ffcf4a') {
  const c = new THREE.Color(color);
  const g = new THREE.Group();
  const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: c.clone().multiplyScalar(1.5) }, k: { value: 1 } },
    vertexShader: 'varying float h; void main(){ h = position.y / 14.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float h; uniform vec3 c; uniform float k; void main(){ gl_FragColor = vec4(c, pow(1.0 - h, 1.8) * 0.55 * k); }',
  }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.3), toneMapped: false }));
  beam.material.userData.looked = tip.material.userData.looked = true;
  g.add(beam, tip);
  g.visible = false;
  m.add(g);
  return {
    g,
    at(p, up = 2.6) {
      g.visible = !!p;
      if (p) g.position.set(p.x, p.y, p.z), (this.up = up);
    },
    tint(k) {
      beam.material.uniforms.c.value.set(k).multiplyScalar(1.5);
      tip.material.color.set(k).multiplyScalar(1.3);
    },
    update(t) {
      // (it's to find the place by: once you're there it's out of your way)
      const P = m.env.pos;
      const d = Math.min(Math.hypot(g.position.x - P.x, g.position.z - P.z), Math.hypot(g.position.x - m.env.camera.position.x, g.position.z - m.env.camera.position.z));
      beam.material.uniforms.k.value = clamp((d - 2.2) / 5);
      (tip.position.y = (this.up || 2.6) + Math.sin(t * 4) * 0.2), (tip.rotation.y = t * 2);
    },
  };
}

// ---------- room to put things ----------
// n places round (x, z), level with it, off the road, with r clear on all sides and `apart` between them
export function places(x, z, y, near, far, n, { r = 1.8, apart = 16, from = 0, high = 1.4 } = {}) {
  const out = [];
  for (let gap = apart; out.length < n && gap > 4; gap *= 0.7) for (let k = 0; k < 220 && out.length < n; k++) {
    const a = from + k * 2.39996;
    const d = near + (far - near) * ((k * 0.618) % 1);
    const px = x + Math.sin(a) * d;
    const pz = z + Math.cos(a) * d;
    const py = floorAt(px, pz, y + 3, 1);
    if (Math.abs(py - y) > high || roadGap(px, pz, 6) < 2.2) continue;
    if (out.some((q) => Math.hypot(q.x - px, q.z - pz) < gap)) continue;
    const o = collide(px, pz, r, py + 0.1, 1.8);
    if (Math.hypot(o.x - px, o.z - pz) > 0.02) continue;
    if ([0, 1, 2, 3].some((i) => Math.abs(floorAt(px + Math.sin(i * 1.57) * r, pz + Math.cos(i * 1.57) * r, py + 2, 1) - py) > 0.4)) continue;
    out.push({ x: px, y: py, z: pz });
  }
  return out;
}
// what's nearest, of the things you can do
export const nearest = (list, p, most) => {
  let best = null;
  let bd = most;
  for (const q of list) {
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < bd && Math.abs(q.y - p.y) < 2.5) (bd = d), (best = q);
  }
  return best;
};
// a cue on the beat: a ring that closes on a key. Gives back how close you were, 0 to 1
export async function cue(m, { key, label, secs = 1.5, color = '#ffcf4a', slack = 0.24, tick }) {
  const v = m.view(`<div class="cring" style="--c:${color}"><i></i><b>${key[0]}</b><span>${label}</span></div>`);
  const el = v.firstChild;
  const ring = el.firstChild;
  const win = slack * m.more('eye', 0.07);
  const wide = Math.min(1.5, 3 / secs); // (a long wait isn't a ring the size of the room)
  let t = 0;
  let hit = null;
  const press = () => (hit ??= Math.abs(t - secs) < win ? 1 - (Math.abs(t - secs) / win) * 0.6 : 0);
  for (const k of key[1]) m.key(k, press);
  el.onpointerdown = press;
  await m.until((dt) => {
    t += dt;
    tick?.(t / secs, dt);
    ring.style.transform = `scale(${Math.max(0.6, 1 + (secs - t) * wide).toFixed(3)})`;
    el.classList.toggle('is-now', Math.abs(t - secs) < win);
    return hit !== null || t > secs + win;
  });
  for (const k of key[1]) m.key(k, null);
  hit ??= 0;
  el.className = `cring ${hit ? 'is-hit' : 'is-miss'}`;
  m.sfx(hit ? 'goal' : 'bump');
  if (hit) m.rumble(0.5, 90);
  return hit;
}
export const ARROWS = [['←', ['a', 'arrowleft']], ['↑', ['w', 'arrowup']], ['→', ['d', 'arrowright']], ['↓', ['s', 'arrowdown']]];

// ---------- what you're making, on the city's empty hoardings while you make it ----------
// `draw(c, w, h)` paints one; only boards still waiting for a picture of their own are borrowed
export function dress(m, draw) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 480;
  draw(c.getContext('2d'), 768, 480);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map });
  mat.userData.looked = true;
  const g = new THREE.PlaneGeometry(1, 1);
  const list = m.C.boards.boards.filter((b) => b.slot && !b.src);
  const mesh = m.add(new THREE.InstancedMesh(g, mat, list.length));
  mesh.frustumCulled = false;
  const o = new THREE.Object3D();
  list.forEach((b, i) => {
    o.position.set(b.x + Math.sin(b.yaw) * 0.05, b.y, b.z + Math.cos(b.yaw) * 0.05);
    o.rotation.y = b.yaw;
    o.scale.set(b.w, b.h, 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  m.after(() => (mesh.dispose(), g.dispose(), mat.dispose(), map.dispose()));
  return mesh;
}
// the simplest poster there is: a colour, a shape, a name, a line
export const poster = ({ bg, ink, hot, name, line, art }) => (c, w, h) => {
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(w * 0.77, h * 0.5);
  art(c, h * 0.36);
  c.restore();
  c.fillStyle = ink;
  c.textBaseline = 'alphabetic';
  const words = name.split('|');
  const face = '"Bricolage Grotesque", system-ui, sans-serif';
  let size = 128;
  do c.font = `800 ${(size -= 4)}px ${face}`;
  while (Math.max(...words.map((q) => c.measureText(q).width)) > w * 0.52);
  words.forEach((q, i) => c.fillText(q, 44, h * 0.44 + (i - (words.length - 1) / 2) * size * 0.94 + size * 0.2));
  c.fillStyle = hot;
  let s2 = 38;
  do c.font = `700 ${(s2 -= 1)}px ${face}`;
  while (c.measureText(line).width > w * 0.52);
  c.fillText(line, 46, h * 0.86);
};

// a button you hold: Space, the pad's A, or a thumb on the glass
export function holdButton(m, label) {
  const v = m.view(`<button class="cups"><kbd>${pad.on ? 'A' : 'Space'}</kbd>${label}</button>`);
  v.style.pointerEvents = 'none';
  const btn = v.firstChild;
  let thumb = false;
  btn.onpointerdown = (e) => (e.preventDefault(), (thumb = true));
  const up = () => (thumb = false);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  m.after(() => (removeEventListener('pointerup', up), removeEventListener('pointercancel', up)));
  return {
    get on() { return thumb || m.held(' ') || !!pad.held[0]; },
    show: (now, on) => (btn.className = `cups ${now && !on ? 'is-now' : ''} ${on ? 'is-on' : ''}`),
  };
}
