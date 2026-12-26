// What driving leaves behind on the Pink City island: tyre smoke, dust off the grass and sand, sparks,
// boost flame (one pooled cloud of soft points), and rubber on the road (one pooled ribbon).
import * as THREE from 'three';

const N = 420;
const M = 700; // ribbon pieces
const COL = { grass: [0.62, 0.58, 0.4], sand: [0.95, 0.82, 0.6], road: [0.8, 0.78, 0.76] };

export function createDriveFX(scene, camera) {
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 4);
  const size = new Float32Array(N);
  const P = Array.from({ length: N }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, grow: 0, a: 0, size: 0, g: 0 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uScale: { value: 700 }, uDim: { value: 1 } },
    vertexShader: `
      attribute vec4 aCol; attribute float aSize; varying vec4 vCol; uniform float uScale;
      void main() {
        vCol = aCol;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(240.0, aSize * uScale / max(0.8, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec4 vCol; uniform float uDim;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.15, d) * vCol.a;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol.rgb * (max(vCol.r, max(vCol.g, vCol.b)) > 1.0 ? 1.0 : uDim), a);
      }`,
  });
  const cloud = new THREE.Points(geo, mat);
  cloud.frustumCulled = false;
  cloud.renderOrder = 6;
  cloud.visible = false;
  cloud.name = 'drive-smoke';
  cloud.userData.noCull = true;
  scene.add(cloud);
  let next = 0;
  let alive = 0;
  function emit(x, y, z, o) {
    const i = next;
    next = (next + 1) % N;
    const p = P[i];
    Object.assign(p, { life: o.life, max: o.life, vx: o.vx, vy: o.vy, vz: o.vz, grow: o.grow ?? 1, a: o.a, size: o.size, g: o.g ?? 0 });
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    col[i * 4] = o.col[0];
    col[i * 4 + 1] = o.col[1];
    col[i * 4 + 2] = o.col[2];
    alive = 3;
  }
  const r = (k = 1) => (Math.random() - 0.5) * 2 * k;
  // how many this frame, so the amount doesn't depend on the frame rate
  const owe = {};
  const due = (key, rate, dt) => {
    owe[key] = Math.min(4, (owe[key] || 0) + rate * dt);
    const k = Math.floor(owe[key]);
    owe[key] -= k;
    return k;
  };

  // ----- rubber -----
  const rp = new Float32Array(M * 4 * 3);
  const ra = new Float32Array(M * 4);
  const idx = new Uint16Array(M * 6);
  for (let i = 0; i < M; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage));
  rg.setAttribute('aA', new THREE.BufferAttribute(ra, 1).setUsage(THREE.DynamicDrawUsage));
  rg.setIndex(new THREE.BufferAttribute(idx, 1));
  const rm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    side: THREE.DoubleSide,
    vertexShader: 'attribute float aA; varying float vA; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vA; void main() { if (vA < 0.01) discard; gl_FragColor = vec4(0.045, 0.04, 0.05, vA); }',
  });
  const ribbon = new THREE.Mesh(rg, rm);
  ribbon.frustumCulled = false;
  ribbon.renderOrder = 3;
  ribbon.name = 'drive-rubber';
  ribbon.userData.noCull = true;
  scene.add(ribbon);
  let seg = 0;
  let dirty = false;
  const last = [null, null];

  return {
    smoke(x, y, z, k, dt, v) {
      for (let n = due('s' + (x > z ? 1 : 0), 26 * k + 5, dt); n > 0; n--) emit(x + r(0.15), y, z + r(0.15), { life: 0.9 + Math.random() * 0.8, vx: v.x * 0.18 + r(0.6), vy: 0.7 + Math.random() * 0.7, vz: v.z * 0.18 + r(0.6), grow: 2.6, size: 0.7, a: 0.2 + 0.16 * Math.min(1, k), col: [0.93, 0.92, 0.94] });
    },
    trail(x, y, z, surf, k, dt, v) {
      for (let n = due('t' + (x > z ? 1 : 0), 20 * k, dt); n > 0; n--) emit(x + r(0.2), y, z + r(0.2), { life: 0.6 + Math.random() * 0.7, vx: v.x * 0.25 + r(0.8), vy: 0.8 + Math.random() * 1.2, vz: v.z * 0.25 + r(0.8), grow: 2.2, size: 0.55, a: surf === 'sand' ? 0.34 : 0.2, g: 1.2, col: COL[surf] || COL.grass });
    },
    dust(x, y, z, surf, k) {
      for (let n = 0; n < 6 + k; n++) {
        const a = Math.random() * 6.283;
        emit(x + Math.cos(a) * 0.9, y + 0.1, z + Math.sin(a) * 0.9, { life: 0.7 + Math.random() * 0.5, vx: Math.cos(a) * (1.5 + k * 0.15), vy: 0.6 + Math.random(), vz: Math.sin(a) * (1.5 + k * 0.15), grow: 2.4, size: 0.7, a: 0.3, g: 1, col: COL[surf] || COL.road });
      }
    },
    sparks(x, y, z, k, v) {
      for (let n = 0; n < k; n++) emit(x, y, z, { life: 0.25 + Math.random() * 0.35, vx: v.x * 0.5 + r(4), vy: 1 + Math.random() * 4, vz: v.z * 0.5 + r(4), grow: 0.4, size: 0.12, a: 1, g: 12, col: [2.4, 1.5, 0.6] });
    },
    // a burst of dust, powder or steam in any colour (hex), drifting off at (vx, vz)
    puff(x, y, z, hex, n = 8, big = 1.5, vx = 0, vz = 0) {
      const c = parseInt(hex.slice(1), 16);
      const lin = [c >> 16, (c >> 8) & 255, c & 255].map((q) => 0.1 + 0.85 * (q / 255) ** 2.2);
      for (let k = 0; k < n; k++) {
        const f = 0.3 + Math.random() * 0.8;
        emit(x + r(0.35), y + r(0.3), z + r(0.35), { life: 0.9 + Math.random() * 1.1, vx: vx * f + r(1.6), vy: 0.7 + Math.random() * 1.8, vz: vz * f + r(1.6), grow: 3.2, size: 0.4 * big, a: 0.4, g: 0.5, col: lin });
      }
    },
    flame(x, y, z, s, c, k, dt, v) {
      for (let n = due('f', 70 * k, dt); n > 0; n--) emit(x + r(0.3) * c, y + r(0.05), z - r(0.3) * s, { life: 0.12 + Math.random() * 0.14, vx: v.x * 0.75 - s * 5, vy: r(0.3), vz: v.z * 0.75 - c * 5, grow: 0.5, size: 0.34, a: 0.8, col: Math.random() < 0.5 ? [0.6, 1.6, 2.6] : [2.4, 1.2, 2.0] });
    },
    splash(x, y, z) {
      for (let n = 0; n < 40; n++) emit(x + r(1), y + 0.2, z + r(1), { life: 0.6 + Math.random() * 0.6, vx: r(3), vy: 3 + Math.random() * 4, vz: r(3), grow: 1.2, size: 0.5, a: 0.6, g: 9, col: [0.85, 0.95, 1] });
    },
    // one tyre's line: call every frame, with 0 to lift it off the road
    mark(k, x, y, z, s, c, a) {
      if (!a) return (last[k] = null);
      const w = 0.11;
      const now = { lx: x + c * w, lz: z - s * w, rx: x - c * w, rz: z + s * w, y: y + 0.025, x, z, a };
      const was = last[k];
      if (!was) return (last[k] = now);
      const d = Math.hypot(x - was.x, z - was.z);
      if (d < 0.28) return;
      if (d < 4) {
        const i = seg;
        seg = (seg + 1) % M;
        rp.set([was.lx, was.y, was.lz, was.rx, was.y, was.rz, now.lx, now.y, now.lz, now.rx, now.y, now.rz], i * 12);
        ra.set([was.a, was.a, now.a, now.a], i * 4);
        // the oldest ones wear away ahead of the pen
        for (let j = 1; j < 60; j++) {
          const o = ((i + j) % M) * 4;
          const f = j / 60;
          for (let q = 0; q < 4; q++) ra[o + q] = Math.min(ra[o + q], 0.6 * f);
        }
        dirty = true;
      }
      last[k] = now;
    },
    update(dt, height, night = 0) {
      if (dirty) {
        rg.attributes.position.needsUpdate = true;
        rg.attributes.aA.needsUpdate = true;
        dirty = false;
      }
      if (alive <= 0) return void (cloud.visible = false);
      mat.uniforms.uScale.value = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      mat.uniforms.uDim.value = 1 - night * 0.62;
      let any = false;
      for (let i = 0; i < N; i++) {
        const p = P[i];
        if (p.life <= 0) {
          if (size[i]) size[i] = col[i * 4 + 3] = 0;
          continue;
        }
        any = true;
        p.life -= dt;
        const k = Math.max(0, p.life / p.max);
        p.vy -= p.g * dt;
        const f = Math.exp(-dt * 1.6);
        p.vx *= f;
        p.vz *= f;
        pos[i * 3] += p.vx * dt;
        pos[i * 3 + 1] += p.vy * dt;
        pos[i * 3 + 2] += p.vz * dt;
        size[i] = p.size * (1 + (1 - k) * (p.grow - 1) * 1.2);
        col[i * 4 + 3] = p.a * Math.min(1, (1 - k) * 8 + 0.3) * k;
      }
      if (!any) alive--;
      cloud.visible = true;
      for (const n of ['position', 'aCol', 'aSize']) geo.attributes[n].needsUpdate = true;
    },
  };
}
