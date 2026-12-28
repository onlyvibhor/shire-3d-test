// A wind you can see coming and feel arrive: leaves stir first, then streaks of it go past, cloth pulls, people
// throw an arm up, the picture shudders, and you're leaning into it and being pushed about.
import * as THREE from 'three';
import { clamp } from './tools.js';
import { floorAt } from '../phys.js';

const N = 90; // streaks
const L = 110; // leaves and petals
const BOX = 13; // (how far round you it's drawn)
const wrap = (v) => ((((v + BOX) % (BOX * 2)) + BOX * 2) % (BOX * 2)) - BOX;

export function createWind(m, { colors = ['#ff9a1f', '#ffcf4a', '#ff4f9e', '#8fae4a', '#d9785a'], push = 1.25, onFoot = true } = {}) {
  const { env, state } = m;
  const { acting } = env;
  const sm = new THREE.MeshBasicMaterial({ color: '#fff3de', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const lm = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, emissive: '#5a3018', emissiveIntensity: 0.5 });
  sm.userData.looked = lm.userData.looked = true;
  // (a streak is thickest in the middle and nothing at its ends)
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, 0, 0, 0, 1, 0, -0.5, 0], 3));
  const lg = new THREE.CircleGeometry(0.5, 5).scale(0.6, 1, 1);
  lg.computeVertexNormals();
  const streaks = m.add(new THREE.InstancedMesh(sg, sm, N));
  const leaves = m.add(new THREE.InstancedMesh(lg, lm, L));
  streaks.frustumCulled = leaves.frustumCulled = false;
  const c = new THREE.Color();
  for (let i = 0; i < L; i++) leaves.setColorAt(i, c.set(colors[i % colors.length]));
  const r = (i, k) => Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1;
  const S = Array.from({ length: N }, (_, i) => ({ x: (r(i, 1) - 0.5) * 2 * BOX, z: (r(i, 2) - 0.5) * 2 * BOX, y: 0.25 + r(i, 3) * 3.4, v: 0.8 + r(i, 4) * 0.6, l: 0.7 + r(i, 5) * 1.3 }));
  const F = Array.from({ length: L }, (_, i) => ({ x: (r(i, 6) - 0.5) * 2 * BOX, z: (r(i, 7) - 0.5) * 2 * BOX, y: 0, up: r(i, 8), v: 0.6 + r(i, 9) * 0.5, a: r(i, 10) * 6, s: 0.09 + r(i, 11) * 0.09 }));
  const O = new THREE.Object3D();
  let from = null;
  let gone = 0;
  const wasFast = [state.fast, state.fastUntil];
  const W = {
    k: 0, dir: 0, // how hard, and which way it's going
    left: 0, lead: 0, how: 1,
    get warned() { return W.lead > 0; },
    get on() { return W.left > 0 && W.lead <= 0; },
    // secs of it, after a moment's warning
    blow(secs, how = 1, dir = W.dir + (Math.random() - 0.5) * 2.2, lead = 0.9) {
      Object.assign(W, { left: secs, lead, how, dir });
      m.sfx('gust');
    },
    // (somewhere else to draw it round: the camera's looking at something other than you)
    round: (p) => (from = p),
    update(dt) {
      if (W.lead > 0) W.lead -= dt;
      else if (W.left > 0) W.left -= dt;
      const want = W.lead > 0 ? 0.22 : W.left > 0 ? W.how : 0;
      W.k += (want - W.k) * Math.min(1, dt * (want > W.k ? 6 : 2.4));
      const k = W.k;
      const [sx, sz] = [Math.sin(W.dir), Math.cos(W.dir)];
      const P = from || env.pos;
      sm.opacity = clamp((k - 0.24) * 0.85, 0, 0.6);
      streaks.visible = sm.opacity > 0.01;
      if (streaks.visible) {
        S.forEach((q, i) => {
          q.x = wrap(q.x + sx * dt * 21 * q.v * (0.4 + k));
          q.z = wrap(q.z + sz * dt * 21 * q.v * (0.4 + k));
          O.position.set(P.x + q.x, P.y + q.y + Math.sin(m.t * 3 + i) * 0.12, P.z + q.z);
          O.rotation.set(0, W.dir, 0);
          O.scale.set(1, 0.028, q.l * (0.5 + k));
          O.updateMatrix();
          streaks.setMatrixAt(i, O.matrix);
        });
        streaks.instanceMatrix.needsUpdate = true;
      }
      const y0 = from ? P.y : floorAt(P.x, P.z, P.y + 0.6, 0.4);
      gone += dt * (0.5 + k * 7);
      F.forEach((q, i) => {
        const v = k * 11 * q.v;
        q.x = wrap(q.x + sx * dt * v);
        q.z = wrap(q.z + sz * dt * v);
        const up = k * (0.3 + q.up * 2.5) * (0.6 + 0.4 * Math.sin(gone * 0.9 + q.a));
        q.y += (up - q.y) * Math.min(1, dt * 3);
        O.position.set(P.x + q.x, y0 + 0.05 + q.y, P.z + q.z);
        O.rotation.set(-1.45 + q.y * Math.sin(gone + q.a) * 1.4, q.a + gone * k, q.y * Math.cos(gone * 1.3 + q.a) * 1.4);
        O.scale.setScalar(q.s);
        O.updateMatrix();
        leaves.setMatrixAt(i, O.matrix);
      });
      leaves.instanceMatrix.needsUpdate = true;
      // and what it does to everything it meets
      env.stage?.blow(k, W.dir);
      state.sway = k > 0.3 ? k : 0;
      const p = env.player;
      p.gust = k > 0.25 ? k : 0;
      const a = W.dir + Math.PI - state.heading;
      p.windA = Math.atan2(Math.sin(a), Math.cos(a));
      m.bed('wind', clamp(k * 0.95), { rate: 0.75 + k * 0.4 });
      if (onFoot && !acting.still && k > 0.36) {
        state.vx = sx * k * push;
        state.vz = sz * k * push;
        // (harder going into it than away from it)
        state.fast = 1 - 0.4 * k * clamp(0.45 + Math.cos(p.windA) * 0.55);
        state.fastUntil = m.C.time + 0.1;
      }
    },
  };
  m.after(() => {
    [state.fast, state.fastUntil] = wasFast;
    state.sway = 0;
    state.vx = state.vz = 0;
    env.stage?.blow(0, 0);
    for (const q of [streaks, leaves]) q.dispose();
    for (const q of [sg, lg, sm, lm]) q.dispose();
  });
  return W;
}
