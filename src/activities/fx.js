// Particles for the activities: glowing sparks (fireworks, rocket trails, fireflies' scatter,
// the AI core's pulse), paper confetti, splash rings on water, and little "+1" pop-ups.
// Everything is pooled: one Points cloud, one instanced confetti mesh, a handful of rings.
import * as THREE from 'three';

const SPARKS = 1600;
const CONFETTI = 420;
const RINGS = 10;

export function createFX(root, { camera, LITE = false } = {}) {
  // ----- sparks: additive round points -----
  const N = LITE ? 900 : SPARKS;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const alpha = new Float32Array(N);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const max = new Float32Array(N);
  const grav = new Float32Array(N);
  const drag = new Float32Array(N);
  const base = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 300 } },
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
      varying vec3 vColor; varying float vAlpha;
      uniform float uScale;
      void main() {
        vColor = aColor; vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale / max(0.5, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d);
        a = a * a * vAlpha;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vColor * (1.0 + (1.0 - d) * 1.5) * a, a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  root.add(points);
  let next = 0;
  let live = 0;
  const tmpC = new THREE.Color();

  function spark(x, y, z, vx, vy, vz, { color = '#ffffff', s = 0.35, t = 1.2, g = 9, d = 0.6 } = {}) {
    const i = next;
    next = (next + 1) % N;
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    vel[i * 3] = vx;
    vel[i * 3 + 1] = vy;
    vel[i * 3 + 2] = vz;
    tmpC.set(color);
    col[i * 3] = tmpC.r;
    col[i * 3 + 1] = tmpC.g;
    col[i * 3 + 2] = tmpC.b;
    base[i] = size[i] = s;
    life[i] = max[i] = t * (0.7 + Math.random() * 0.6);
    alpha[i] = 1;
    grav[i] = g;
    drag[i] = d;
    live = Math.max(live, 1);
  }
  // a burst of sparks from a point: a sphere (fireworks) or a cone upwards (a fountain)
  function burst(p, { n = 40, speed = 8, colors = ['#ffd84a'], s = 0.4, t = 1.4, g = 6, d = 1.2, up = 0, spread = 1 } = {}) {
    for (let k = 0; k < n; k++) {
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const sp = speed * (0.6 + Math.random() * 0.4);
      spark(p.x, p.y, p.z, Math.cos(th) * r * sp * spread, (u * spread + up) * sp, Math.sin(th) * r * sp * spread, { color: colors[k % colors.length], s, t, g, d });
    }
  }

  // ----- confetti: little paper squares, tumbling -----
  const CN = LITE ? 200 : CONFETTI;
  const cGeo = new THREE.PlaneGeometry(0.12, 0.08);
  const cMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
  const conf = new THREE.InstancedMesh(cGeo, cMat, CN);
  conf.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  conf.frustumCulled = false;
  conf.count = 0;
  root.add(conf);
  const C = Array.from({ length: CN }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), t: 0 }));
  let cNext = 0;
  const PALETTE = ['#ff4f8b', '#ffd84a', '#3d7bff', '#12f0c0', '#ffffff', '#ff8a3d', '#7a4dff'];
  for (let k = 0; k < CN; k++) conf.setColorAt(k, tmpC.set(PALETTE[k % PALETTE.length]));
  function confetti(p, { n = 120, speed = 7, up = 1.2, spread = 1 } = {}) {
    for (let k = 0; k < n; k++) {
      const c = C[cNext];
      cNext = (cNext + 1) % CN;
      c.on = true;
      c.p.copy(p);
      const th = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.7);
      c.v.set(Math.cos(th) * sp * 0.5 * spread, up * sp * (0.6 + Math.random() * 0.5), Math.sin(th) * sp * 0.5 * spread);
      c.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.w.set(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5);
      c.t = 4 + Math.random() * 2;
    }
    conf.count = CN;
  }
  // confetti falling from above an area (a ceiling, the sky over a stage)
  function rainConfetti(p, { n = 160, w = 6, h = 5 } = {}) {
    for (let k = 0; k < n; k++) {
      const c = C[cNext];
      cNext = (cNext + 1) % CN;
      c.on = true;
      c.p.set(p.x + (Math.random() - 0.5) * w, p.y + h + Math.random() * 2, p.z + (Math.random() - 0.5) * w);
      c.v.set((Math.random() - 0.5) * 0.6, -0.5 - Math.random(), (Math.random() - 0.5) * 0.6);
      c.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.w.set(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5);
      c.t = 5 + Math.random() * 2;
    }
    conf.count = CN;
  }

  // ----- expanding rings on water -----
  const ringGeo = new THREE.RingGeometry(0.8, 1, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: RINGS }, () => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false;
    root.add(m);
    return { m, t: 0, max: 1, s: 1 };
  });
  let rNext = 0;
  function ripple(p, { size = 1.2, t = 1.4 } = {}) {
    const r = rings[rNext];
    rNext = (rNext + 1) % RINGS;
    r.m.position.set(p.x, p.y + 0.02, p.z);
    r.m.visible = true;
    r.t = 0;
    r.max = t;
    r.s = size;
  }
  function splash(p, { n = 14, s = 0.18 } = {}) {
    ripple(p);
    burst(p, { n, speed: 2.6, colors: ['#e9fbff', '#bfe9ff'], s, t: 0.6, g: 12, d: 0.4, up: 1.4, spread: 0.45 });
  }

  // ----- a firework: a rising rocket, then a burst in two colours -----
  const shells = [];
  const SHELL_COLORS = [['#ff4f8b', '#ffd84a'], ['#3d7bff', '#ffffff'], ['#12f0c0', '#7a4dff'], ['#ffb000', '#ff4f8b'], ['#00d2ff', '#ffd84a']];
  function firework(from, { h = 34, colors = SHELL_COLORS[Math.floor(Math.random() * SHELL_COLORS.length)], onBurst } = {}) {
    shells.push({ p: from.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 3, 24 + Math.random() * 4, (Math.random() - 0.5) * 3), top: from.y + h, colors, onBurst });
  }

  // ----- pop-up text over the world ("+1 ♥", "SPLASH!") -----
  const pops = [];
  const tmpV = new THREE.Vector3();
  function pop(p, html, { color = '#ffffff', t = 1.4, rise = 1.4 } = {}) {
    const el = document.createElement('div');
    el.className = 'fx-pop';
    el.innerHTML = html;
    el.style.color = color;
    el.style.opacity = '0'; // placed on the next update, never seen at the corner first
    document.body.appendChild(el);
    pops.push({ el, p: p.clone(), t: 0, max: t, rise });
  }

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  function update(dt) {
    // sparks
    if (live) {
      let any = 0;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) {
          alpha[i] = 0;
          continue;
        }
        any++;
        const k = Math.exp(-drag[i] * dt);
        vel[i * 3] *= k;
        vel[i * 3 + 1] = vel[i * 3 + 1] * k - grav[i] * dt;
        vel[i * 3 + 2] *= k;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const f = life[i] / max[i];
        alpha[i] = Math.min(1, f * 2.5) * (0.75 + Math.random() * 0.25);
        size[i] = base[i] * (0.6 + f * 0.4);
      }
      live = any;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aColor.needsUpdate = true;
    }
    mat.uniforms.uScale.value = window.innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    // shells rising, then bursting
    for (let k = shells.length - 1; k >= 0; k--) {
      const s = shells[k];
      s.v.y -= 9 * dt;
      s.p.addScaledVector(s.v, dt);
      spark(s.p.x, s.p.y, s.p.z, (Math.random() - 0.5), -2, (Math.random() - 0.5), { color: '#ffcf8a', s: 0.5, t: 0.5, g: 2, d: 2 });
      if (s.p.y >= s.top || s.v.y < 3) {
        burst(s.p, { n: LITE ? 70 : 130, speed: 15, colors: s.colors, s: 1.1, t: 2.0, g: 4, d: 1.1 });
        burst(s.p, { n: 30, speed: 6, colors: ['#ffffff'], s: 0.8, t: 1.2, g: 3, d: 1.6 });
        s.onBurst?.(s.p.clone());
        shells.splice(k, 1);
      }
    }
    // confetti
    if (conf.count) {
      let any = false;
      for (let k = 0; k < CN; k++) {
        const c = C[k];
        if (!c.on) {
          m4.makeScale(0, 0, 0);
          conf.setMatrixAt(k, m4);
          continue;
        }
        c.t -= dt;
        c.v.y -= 6 * dt;
        c.v.multiplyScalar(Math.exp(-dt * 1.6));
        if (c.v.y < -1.6) c.v.y = -1.6; // paper flutters down slowly
        c.p.addScaledVector(c.v, dt);
        c.p.x += Math.sin(c.t * 3 + k) * dt * 0.4;
        c.r.x += c.w.x * dt;
        c.r.y += c.w.y * dt;
        c.r.z += c.w.z * dt;
        if (c.t <= 0) c.on = false;
        any = true;
        q.setFromEuler(c.r);
        m4.compose(c.p, q, one);
        conf.setMatrixAt(k, m4);
      }
      conf.instanceMatrix.needsUpdate = true;
      if (!any) conf.count = 0;
    }
    // rings
    for (const r of rings) {
      if (!r.m.visible) continue;
      r.t += dt;
      const f = r.t / r.max;
      if (f >= 1) {
        r.m.visible = false;
        continue;
      }
      r.m.scale.setScalar(0.2 + f * r.s * 2);
      r.m.material.opacity = (1 - f) * 0.7;
    }
    // pop-ups
    for (let k = pops.length - 1; k >= 0; k--) {
      const p = pops[k];
      p.t += dt;
      const f = p.t / p.max;
      tmpV.copy(p.p);
      tmpV.y += f * p.rise;
      tmpV.project(camera);
      if (f >= 1 || tmpV.z > 1) {
        p.el.remove();
        pops.splice(k, 1);
        continue;
      }
      p.el.style.transform = `translate(${(tmpV.x * 0.5 + 0.5) * innerWidth}px, ${(-tmpV.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -50%) scale(${0.8 + Math.min(1, f * 6) * 0.3})`;
      p.el.style.opacity = String(Math.min(1, (1 - f) * 3));
    }
  }

  return { spark, burst, confetti, rainConfetti, ripple, splash, firework, pop, update, PALETTE };
}
