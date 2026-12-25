// The night festival, for anyone who wants it: from the menu, or the big lantern on the beach. Eight hundred drones draw
// it in the sky, lanterns go up, the beach dances, and the fireworks don't stop.
import * as THREE from 'three';
import { floorAt } from './phys.js';
import { makePerson, animate } from '../characters.js';
import { iconPath } from './missions.js';

const N = 800;
const SECS = 9; // each picture, the changing included

// where the drones stand for a picture: points spread evenly over what's drawn
function formation({ words = [], icon = null }) {
  const W = 260;
  const H = 130;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = g.strokeStyle = '#fff';
  if (icon) {
    g.save();
    const k = (words.length ? 62 : 118) / 24;
    g.translate(W / 2 - 12 * k, words.length ? 2 : 6);
    g.scale(k, k);
    g.lineWidth = words.length ? 1.5 : 1.1;
    g.lineCap = g.lineJoin = 'round';
    g.stroke(new Path2D(iconPath(icon)));
    g.restore();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const room = icon ? 62 : H;
  words.forEach((w, i) => {
    let s = Math.min(room / words.length, 74);
    do g.font = `800 ${(s -= 1)}px "Bricolage Grotesque", "Inter Tight", sans-serif`;
    while (g.measureText(w).width > W - 8);
    g.fillText(w, W / 2, H - room + (room / words.length) * (i + 0.5));
  });
  const d = g.getImageData(0, 0, W, H).data;
  const on = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 120) on.push([x, y]);
  // a lattice as fine as the drones allow, then the odd ones doubled up
  const step = Math.max(1, Math.sqrt(on.length / N));
  const cells = new Map();
  for (const [x, y] of on) {
    const key = `${Math.floor(x / step)},${Math.floor(y / step)}`;
    if (!cells.has(key)) cells.set(key, [x, y]);
  }
  const pts = [...cells.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const p = pts[Math.floor((i * pts.length) / N)];
    out[i * 2] = p[0] - W / 2;
    out[i * 2 + 1] = H / 2 - p[1];
  }
  return out;
}

export function createFestival({ C, world, state, putAt, setTime, sfx, story }) {
  let on = null;
  let tale = [];
  let kit = null;
  // on the sand, looking out to sea: nothing in the way of the sky
  const X = -360;
  const Z = 322;
  // a great paper lantern on the sand: touch it off
  const sign = new THREE.Group();
  sign.add(
    new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8).scale(1, 1.25, 1).translate(0, 1.9, 0), new THREE.MeshBasicMaterial({ color: '#ffb648', toneMapped: false })),
    new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 10).translate(0, 2.86, 0), new THREE.MeshBasicMaterial({ color: '#7d2c4c' })),
    new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 6, 40).rotateX(Math.PI / 2).translate(0, 0.12, 0), new THREE.MeshBasicMaterial({ color: '#ffcf4a', toneMapped: false })),
    new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 12, 1, true).translate(0, 22, 0), new THREE.MeshBasicMaterial({ color: '#ffcf4a', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })),
  );
  const SX = X - 5;
  const SZ = Z + 3;
  sign.position.set(SX, floorAt(SX, SZ, C.ground(SX, SZ) + 1.5, 0.4), SZ);
  world.add(sign);
  function build() {
    const dot = document.createElement('canvas');
    dot.width = dot.height = 32;
    const g = dot.getContext('2d');
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, '#fff');
    r.addColorStop(0.35, 'rgba(255,255,255,.9)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const sky = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.9, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    sky.frustumCulled = false;
    const L = 90;
    const lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.28, 0.75, 8), new THREE.MeshBasicMaterial({ color: '#ffb648', toneMapped: false }), L);
    lamps.material.color.multiplyScalar(1.35);
    lamps.frustumCulled = false;
    const beams = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 0.35, 120, 12, 1, true).translate(0, 60, 0), new THREE.MeshBasicMaterial({ color: ['#ff4f9e', '#35f0ff', '#ffcf4a'][i % 3], transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
      const a = (i / 6) * Math.PI * 2;
      b.position.set(X + (i - 2.5) * 34, 0, Z + 26 + Math.abs(i - 2.5) * -7);
      b.position.y = Math.max(-0.6, C.ground(b.position.x, b.position.z));
      beams.add(b);
    }
    const crowd = Array.from({ length: 9 }, (_, i) => {
      const p = makePerson({ seed: (i * 0.618 + 0.2) % 1, noBag: true });
      // a crescent on either side, turned to the show
      const e = i < 5 ? -1 : 1;
      const n = i < 5 ? i : i - 5;
      const x = X + e * (2.6 + n * 1.5);
      const z = Z + 3.4 + (n % 2) * 1.6 - n * 0.7;
      const a = -e * 0.25;
      p.root.position.set(x, floorAt(x, z, C.ground(x, z) + 1.5, 0.4), z);
      p.root.rotation.y = a;
      p.home = a;
      return p;
    });
    kit = { sky, lamps, beams, crowd, at: Array.from({ length: L }, (_, i) => ({ x: (Math.random() - 0.5) * 210, z: (Math.random() - 0.5) * 210, v: 1.5 + Math.random() * 1.6, d: (i / L) * 40, a: Math.random() * 6 })), shapes: [], cur: new Float32Array(N * 2), from: new Float32Array(N * 2), rnd: Float32Array.from({ length: N }, () => Math.random()) };
    kit.o = new THREE.Object3D();
  }
  function start() {
    if (on) return stop();
    if (!kit) build();
    tale = story();
    kit.shapes = tale.map(formation);
    sign.visible = false;
    const yaw = Math.PI;
    putAt(X, Z, [X, Z + 10]);
    state.yaw = yaw;
    state.pitch = -0.14;
    on = { t: 0, k: -1, boom: 5, back: setTime(2), x: X, z: Z + 125, y: 55, yaw };
    kit.cur.fill(0);
    for (let i = 0; i < N; i++) (kit.cur[i * 2] = (kit.rnd[i] - 0.5) * 200), (kit.cur[i * 2 + 1] = -80);
    document.body.classList.add('is-show');
    world.add(kit.sky, kit.lamps, kit.beams);
    for (const p of kit.crowd) C.scene.add(p.root);
    sfx('cheer');
    return true;
  }
  function stop() {
    if (!on) return false;
    kit.sky.removeFromParent();
    kit.lamps.removeFromParent();
    kit.beams.removeFromParent();
    for (const p of kit.crowd) p.root.removeFromParent();
    document.body.classList.remove('is-show');
    setTime(on.back);
    sign.visible = true;
    on = null;
    return true;
  }
  const tint = new THREE.Color();
  function update(t, dt) {
    if (!on) return void ((sign.visible = Math.hypot(state.pos.x - SX, state.pos.z - SZ) < 420), (sign.children[0].position.y = Math.sin(t * 1.6) * 0.09), (sign.children[1].position.y = sign.children[0].position.y));
    on.t += dt;
    const { sky, lamps, beams, crowd, shapes, cur, from, rnd, o, at } = kit;
    const k = Math.floor(on.t / SECS);
    if (k >= shapes.length + 1) return void stop();
    if (k !== on.k) {
      on.k = k;
      from.set(cur);
      if (k && k < shapes.length) sfx('chime');
    }
    const s = shapes[k];
    const u = (on.t % SECS) / 2.6;
    const pos = sky.geometry.attributes.position.array;
    const col = sky.geometry.attributes.color.array;
    const cx = Math.cos(on.yaw); // (left to right as you see it)
    const sz = -Math.sin(on.yaw);
    for (let i = 0; i < N; i++) {
      // (each sets off in its own time, and swings out on the way)
      const e = Math.max(0, Math.min(1, u * 1.35 - rnd[i] * 0.35));
      const q = e * e * (3 - 2 * e);
      const tx = s ? s[i * 2] : (rnd[i] - 0.5) * 240;
      const ty = s ? s[i * 2 + 1] : -90;
      const bow = Math.sin(q * Math.PI);
      cur[i * 2] = from[i * 2] + (tx - from[i * 2]) * q;
      cur[i * 2 + 1] = from[i * 2 + 1] + (ty - from[i * 2 + 1]) * q;
      const x = cur[i * 2] * 0.6 + Math.sin(rnd[i] * 40 + t * 0.7) * (0.12 + bow * 4);
      const y = cur[i * 2 + 1] * 0.6 + Math.cos(rnd[i] * 60 + t * 0.6) * (0.12 + bow * 4);
      const z = bow * (rnd[i] - 0.5) * 34;
      pos[i * 3] = on.x + x * cx + z * sz;
      pos[i * 3 + 1] = on.y + y;
      pos[i * 3 + 2] = on.z + x * sz - z * cx;
      const c = s ? tint.set(tale[k].color) : tint.set('#ffcf4a');
      // a band of white runs across every so often
      const shine = Math.max(0, 1 - Math.abs(((cur[i * 2] + 130 - t * 90) % 420 + 420) % 420 - 210) / 22);
      const tw = 0.8 + 0.2 * Math.sin(t * 5 + rnd[i] * 30);
      col[i * 3] = Math.min(1.4, c.r * tw + shine);
      col[i * 3 + 1] = Math.min(1.4, c.g * tw + shine);
      col[i * 3 + 2] = Math.min(1.4, c.b * tw + shine);
    }
    sky.geometry.attributes.position.needsUpdate = sky.geometry.attributes.color.needsUpdate = true;
    at.forEach((l, i) => {
      const e = on.t - l.d;
      const y = Math.max(0, e) * l.v;
      o.position.set(X + l.x + Math.sin(l.a + e * 0.3) * 3, Math.max(-0.6, C.ground(X + l.x, Z + l.z)) + y, Z + l.z + Math.cos(l.a + e * 0.25) * 3);
      o.scale.setScalar(e < 0 || y > 150 ? 0 : Math.min(1, e));
      o.updateMatrix();
      lamps.setMatrixAt(i, o.matrix);
    });
    lamps.instanceMatrix.needsUpdate = true;
    beams.children.forEach((b, i) => b.rotation.set(0.35 * Math.sin(t * 0.5 + i), 0, 0.35 * Math.cos(t * 0.4 + i * 1.7)));
    crowd.forEach((p, i) => {
      p.root.rotation.y = p.home + Math.sin(t * 1.1 + i) * 0.5;
      animate(p, 'cheer', t + i * 0.37, 0);
    });
    if ((on.boom -= dt) < 0) {
      on.boom = 8;
      C.fireworks(on.x + (Math.random() - 0.5) * 120, on.y - 34, on.z + (Math.random() - 0.5) * 60);
      C.confetti(state.pos.x, state.pos.z, ['#ff9a1f', '#ff4f9e', '#ffcf4a'][k % 3], 40, state.pos.y + 5);
    }
  }
  return {
    start, stop, update, x: SX, z: SZ,
    get on() {
      return !!on;
    },
  };
}
