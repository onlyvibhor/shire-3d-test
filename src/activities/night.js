// Night events, lighting and weather: the street lamps come on in a wave at dusk, the billboards
// glow brighter after dark, fireflies hang over the pond and the woods edge, sky lanterns go up
// from the jamun tree, fireworks follow a campaign shipped at night, the moon shows a hidden door,
// the T-rex sleeps (and snores), the Night Lab projects its art over the pond, and every so often
// a drizzle rolls in: puddles, umbrellas and a rainbow after.
import * as THREE from 'three';
import { LAMP_WAVE } from '../landmarks.js';
import { SCREEN_MATS, imageTexture } from '../props.js';
import { LAB } from '../data.js';
import { distToPath, rng } from '../world.js';
import about from '../content/about.json';

export function buildNight(A) {
  const { root, fx, state, ui, sfx, dayNight, village, POND, groundAt, PROJECTS } = A;
  const night = () => dayNight.state.night;
  const out = [];

  // ---------- 1. the lamps come on at dusk, in a wave out from the tree ----------
  const L = { on: night() > 0.3, wave: 0, passed: false };
  LAMP_WAVE.value = L.on ? 1e5 : 0;
  out.push((t, dt) => {
    const n = night();
    if (!L.on && n > 0.3) {
      L.on = true;
      L.wave = 0;
      L.passed = false;
      if (A.outside()) ui.toast('<b>💡 Dusk.</b> The lamps are coming on, from the jamun tree outwards.', 3200, { quiet: true });
    } else if (L.on && n < 0.12) {
      L.on = false;
      LAMP_WAVE.value = 0;
    }
    if (L.on && LAMP_WAVE.value < 1e5) {
      L.wave += dt * 26;
      LAMP_WAVE.value = L.wave;
      const d = Math.hypot(state.pos.x, state.pos.z);
      if (!L.passed && L.wave > d) {
        L.passed = true;
        if (A.outside()) {
          sfx('time');
          A.stamp('lamps');
        }
      }
      if (L.wave > 200) LAMP_WAVE.value = 1e5;
    }
  });

  // ---------- 2. picture screens glow brighter after dark ----------
  let lastGlow = -1;
  out.push(() => {
    const k = 1 + night() * 0.32;
    if (Math.abs(k - lastGlow) < 0.01) return;
    lastGlow = k;
    for (const m of SCREEN_MATS) m.color.setScalar(k);
  });

  // ---------- 3. fireflies ----------
  const SWARMS = [
    { x: POND.x, z: POND.z, r: 13, n: 70 },
    // the woods' edge, away from the T-rex's corner
    ...[300, 30].map((deg) => {
      const a = THREE.MathUtils.degToRad(deg);
      return { x: Math.cos(a) * 103, z: Math.sin(a) * 103, r: 14, n: 60 };
    }),
  ];
  const FN = SWARMS.reduce((a, s) => a + s.n, 0);
  const fPos = new Float32Array(FN * 3);
  const fA = new Float32Array(FN);
  const flies = [];
  SWARMS.forEach((s) => {
    for (let k = 0; k < s.n; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * s.r;
      const hx = s.x + Math.cos(a) * r;
      const hz = s.z + Math.sin(a) * r;
      const hy = Math.max(groundAt(hx, hz), POND.water ?? -10) + 0.5 + Math.random() * 2.2;
      flies.push({ h: new THREE.Vector3(hx, hy, hz), p: new THREE.Vector3(hx, hy, hz), v: new THREE.Vector3(), ph: Math.random() * 100, scared: 0 });
    }
  });
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3).setUsage(THREE.DynamicDrawUsage));
  fGeo.setAttribute('aA', new THREE.BufferAttribute(fA, 1).setUsage(THREE.DynamicDrawUsage));
  const fMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 500 } },
    vertexShader: `attribute float aA; varying float vA; uniform float uScale;
      void main() { vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 0.32 * uScale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2) * vA; if (a < 0.004) discard; gl_FragColor = vec4(vec3(0.85, 1.0, 0.45) * (1.0 + (1.0 - d) * 2.0) * a, a); }`,
  });
  const fPoints = new THREE.Points(fGeo, fMat);
  fPoints.frustumCulled = false;
  root.add(fPoints);
  let scattered = 0;
  out.push((t, dt) => {
    const n = night();
    fPoints.visible = n > 0.25 && !state.indoor;
    if (!fPoints.visible) return;
    fMat.uniforms.uScale.value = innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(A.camera.fov / 2)));
    const near = SWARMS.some((s) => A.near(s.x, s.z, s.r + 60));
    if (!near) return;
    const px = state.pos.x;
    const pz = state.pos.z;
    const fast = state.speed > 2.5;
    let burst = 0;
    flies.forEach((f, i) => {
      const dx = f.p.x - px;
      const dz = f.p.z - pz;
      const d = Math.hypot(dx, dz);
      if (d < 2.6 && fast && f.scared <= 0) {
        f.scared = 4 + Math.random() * 2;
        f.v.set((dx / (d || 1)) * 5, 3 + Math.random() * 3, (dz / (d || 1)) * 5);
        burst++;
      }
      if (f.scared > 0) {
        f.scared -= dt;
        f.v.multiplyScalar(Math.exp(-dt * 1.2));
        f.p.addScaledVector(f.v, dt);
      } else {
        // drift home in lazy loops
        const tx = f.h.x + Math.sin(t * 0.4 + f.ph) * 1.2;
        const ty = f.h.y + Math.sin(t * 0.7 + f.ph * 2) * 0.5;
        const tz = f.h.z + Math.cos(t * 0.33 + f.ph) * 1.2;
        f.p.x += (tx - f.p.x) * Math.min(1, dt * 0.8);
        f.p.y += (ty - f.p.y) * Math.min(1, dt * 0.8);
        f.p.z += (tz - f.p.z) * Math.min(1, dt * 0.8);
      }
      fPos[i * 3] = f.p.x;
      fPos[i * 3 + 1] = f.p.y;
      fPos[i * 3 + 2] = f.p.z;
      const blink = Math.max(0, Math.sin(t * 1.7 + f.ph * 3)) ** 3;
      fA[i] = n * (0.25 + blink * 0.95) * (f.scared > 0 ? 1.4 : 1);
    });
    fGeo.attributes.position.needsUpdate = true;
    fGeo.attributes.aA.needsUpdate = true;
    if (burst) {
      scattered += burst;
      if (scattered >= 10) A.stamp('fireflies');
    }
  });

  // ---------- 4. sky lanterns from the jamun tree ----------
  const lanterns = [];
  const paper = new THREE.MeshStandardMaterial({ color: '#ffcf8a', emissive: '#ff9a3a', emissiveIntensity: 1.6, roughness: 0.8, transparent: true, side: THREE.DoubleSide });
  const lanternGeo = new THREE.CylinderGeometry(0.26, 0.2, 0.5, 12, 1, true);
  const flameGeo = new THREE.SphereGeometry(0.07, 8, 6);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#fff0a8', toneMapped: false });
  function lantern(x, y, z, delay = 0) {
    if (lanterns.length > 18) return;
    const g = new THREE.Group();
    const m = new THREE.Mesh(lanternGeo, paper.clone());
    g.add(m);
    const f = new THREE.Mesh(flameGeo, flameMat);
    f.position.y = -0.2;
    g.add(f);
    g.position.set(x, y, z);
    g.visible = delay <= 0;
    root.add(g);
    lanterns.push({ g, m, t: -delay, ph: Math.random() * 10, vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4 });
  }
  const lanternSpot = A.reg({
    label: 'Release a sky lantern',
    verb: 'Light it',
    reach: 2.4,
    x: 3.4,
    z: 6.4,
    when: () => night() > 0.55 && !state.indoor,
    fn: () => {
      A.pose('release', 1.1, ['cheer', 1.6]);
      sfx('whoosh');
      lantern(state.pos.x + Math.sin(state.heading) * 0.5, state.pos.y + 1.9, state.pos.z + Math.cos(state.heading) * 0.5);
      // people round the tree join in
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = 6 + Math.random() * 6;
        lantern(Math.cos(a) * r, groundAt(Math.cos(a) * r, Math.sin(a) * r) + 1.8, Math.sin(a) * r, 0.8 + k * 0.9);
      }
      ui.toast('<b>🏮 Up it goes.</b> A few neighbours light theirs too.', 2800, { quiet: true });
      A.stamp('lantern');
    },
  });
  void lanternSpot;
  // a little paper sign so you know you can
  {
    const sign = new THREE.Group();
    sign.position.set(3.4, groundAt(3.4, 7.2), 7.2);
    sign.rotation.y = Math.atan2(0, 1);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 6), new THREE.MeshStandardMaterial({ color: '#6e5038' }));
    post.position.y = 0.55;
    const l = new THREE.Mesh(lanternGeo, paper);
    l.position.y = 1.35;
    l.scale.setScalar(0.8);
    sign.add(post, l);
    sign.userData.lantern = l;
    root.add(sign);
    out.push(() => {
      paper.emissiveIntensity = 0.2 + night() * 1.6;
    });
  }
  out.push((t, dt) => {
    for (let k = lanterns.length - 1; k >= 0; k--) {
      const L2 = lanterns[k];
      L2.t += dt;
      if (L2.t < 0) continue;
      L2.g.visible = true;
      const rise = Math.min(1, L2.t / 3) * 1.4;
      L2.g.position.y += rise * dt;
      L2.g.position.x += (L2.vx + Math.sin(t * 0.3 + L2.ph) * 0.3) * dt;
      L2.g.position.z += (L2.vz + Math.cos(t * 0.27 + L2.ph) * 0.3) * dt;
      L2.g.rotation.z = Math.sin(t * 0.9 + L2.ph) * 0.08;
      L2.m.material.emissiveIntensity = 1.4 + Math.sin(t * 7 + L2.ph) * 0.25;
      if (L2.t > 50) L2.m.material.opacity = Math.max(0, 1 - (L2.t - 50) / 8);
      if (L2.t > 58) {
        root.remove(L2.g);
        L2.m.material.dispose();
        lanterns.splice(k, 1);
      }
    }
  });

  // ---------- 5. fireworks when a campaign ships at night ----------
  let shipped = A.quest.shipped();
  function fireworks(n = 8) {
    for (let k = 0; k < n; k++) {
      setTimeout(() => {
        const a = Math.random() * Math.PI * 2;
        const from = new THREE.Vector3(Math.cos(a) * 12, groundAt(0, 0) + 1, Math.sin(a) * 12);
        sfx('launch', { pos: from, range: 220 });
        fx.firework(from, { h: 30 + Math.random() * 18, onBurst: (p) => sfx('boom', { pos: p, range: 260 }) });
      }, k * 650 + Math.random() * 300);
    }
  }
  A.fireworks = fireworks;
  out.push(() => {
    const now = A.quest.shipped();
    if (now > shipped) {
      if (night() > 0.5) {
        fireworks(10);
        setTimeout(() => ui.toast('<b>🎆 Shipped, and the island celebrates.</b> Fireworks over the jamun tree.', 3500, { priority: 2, kind: 'reward' }), 900);
        A.stamp('fireworks');
        A.did?.('fireworks');
      } else {
        fx.confetti(state.pos.clone().setY(state.pos.y + 2), { n: 140 });
        sfx('cheer');
      }
    }
    shipped = now;
  });

  // ---------- 6. the moonlit door ----------
  const moonA = Math.atan2(dayNight.moonDir.z, dayNight.moonDir.x);
  const doorSpot = findSpot(moonA, 88, 100, A);
  const door = new THREE.Group();
  door.position.set(doorSpot.x, groundAt(doorSpot.x, doorSpot.z) - 0.2, doorSpot.z);
  door.rotation.y = Math.atan2(-doorSpot.x, -doorSpot.z); // facing the tree
  {
    const rock = new THREE.Mesh(new THREE.SphereGeometry(2.4, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a8f86', roughness: 0.95, flatShading: true }));
    rock.scale.set(1.2, 1.15, 0.9);
    rock.position.z = -0.9;
    const moss = new THREE.Mesh(new THREE.SphereGeometry(2.45, 18, 8, 0, Math.PI * 2, 0, 0.6), new THREE.MeshStandardMaterial({ color: '#5f8f45', roughness: 1, flatShading: true }));
    moss.scale.copy(rock.scale);
    moss.position.copy(rock.position);
    door.add(rock, moss);
    const arch = new THREE.Mesh(new THREE.CircleGeometry(0.85, 32, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#1b2445', emissive: '#6f8cff', emissiveIntensity: 0, roughness: 0.4 }));
    arch.position.set(0, 1.05, 1.07);
    const base = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), arch.material);
    base.position.set(0, 0.53, 1.07);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.05, 6, 32, Math.PI), new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0, toneMapped: false }));
    trim.position.copy(arch.position);
    trim.position.z += 0.01;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#dfe8ff', transparent: true, opacity: 0, toneMapped: false }));
    knob.position.set(0.45, 0.8, 1.12);
    door.add(arch, base, trim, knob);
    // a moonbeam that falls on it
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.2, 40, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    );
    beam.position.set(0, 20, 1.6);
    beam.rotation.z = 0.25;
    door.add(beam);
    door.userData = { arch, trim, knob, beam };
  }
  root.add(door);
  A.colliders.push({ x: doorSpot.x, z: doorSpot.z, r: 2.1 });
  const front = { x: doorSpot.x - Math.sin(door.rotation.y + Math.PI) * 2.1, z: doorSpot.z - Math.cos(door.rotation.y + Math.PI) * 2.1 };
  A.reg({
    label: 'A door in the rock, lit by the moon',
    verb: 'Knock',
    reach: 2.2,
    x: front.x,
    z: front.z,
    when: () => night() > 0.55 && !state.indoor,
    fn: () => {
      sfx('enter');
      A.stamp('moondoor');
      const st = about.studio;
      A.card.open(`
        <p class="eyebrow">🌙 ${A.esc(st.label)}</p>
        <h3>${A.esc(st.title)}</h3>
        ${st.body.split('\n\n').map((p) => `<p>${A.esc(p)}</p>`).join('')}
        <div class="act-card__row"><button class="btn" data-a="lab">${A.esc(st.link.label)} →</button></div>`, {
        color: '#6f8cff',
        onClick: (a) => {
          if (a === 'lab') {
            A.card.close();
            ui.openWeb(st.link.url, 'The Lab');
          }
        },
      });
    },
  });
  out.push((t) => {
    const n = night();
    const { arch, trim, knob, beam } = door.userData;
    const lit = Math.max(0, (n - 0.5) * 2);
    arch.material.emissiveIntensity = lit * (0.5 + Math.sin(t * 1.3) * 0.12);
    trim.material.opacity = lit;
    knob.material.opacity = lit;
    beam.material.opacity = lit * 0.07;
  });

  // ---------- 7. the T-rex sleeps at night ----------
  const C = village.creatures;
  let snoreT = 0;
  let hinted = false;
  out.push((t, dt) => {
    const R = C.state;
    R.sleepy = night() > 0.6;
    if (!R.sleepy) hinted = false;
    if (R.state !== 'sleep' || state.indoor) return;
    const rp = C.rex.position;
    const d = Math.hypot(rp.x - state.pos.x, rp.z - state.pos.z);
    if ((snoreT -= dt) <= 0) {
      snoreT = 3.4;
      sfx('snore', { pos: rp, range: 70 });
      if (d < 45) fx.pop(rp.clone().setY(rp.y + 5.5), 'z<small>z</small><small>z</small>', { color: '#cfe0ff', t: 2.6, rise: 2.4 });
    }
    if (!hinted && d < 30) {
      hinted = true;
      ui.toast('<b>🤫 The T-rex is asleep.</b> Walk, don’t run, and you can get right past it.', 3600);
    }
    if (d < 8 && state.speed < 5) A.stamp('tiptoe');
  });

  // ---------- 8. the Night Lab projects its art over the pond after dark ----------
  const art = LAB.projects.map((slug) => {
    const pr = PROJECTS[slug];
    return { slug, src: pr.images[1] || pr.images[0], title: pr.title };
  });
  const proj = new THREE.Group();
  const toPond = Math.atan2(POND.x - LAB.x, POND.z - LAB.z);
  proj.position.set(POND.x, (POND.water ?? groundAt(POND.x, POND.z)) + 4.2, POND.z);
  proj.rotation.y = toPond + Math.PI; // facing the Lab's bench
  const planes = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
    proj.add(m);
    return m;
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.6), new THREE.MeshBasicMaterial({ color: LAB.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.z = -0.05;
  proj.add(halo);
  proj.visible = false;
  root.add(proj);
  let artK = -1;
  let artT = 0;
  let front2 = 0;
  out.push((t, dt) => {
    const n = night();
    const show = n > 0.55 && !state.indoor && A.near(POND.x, POND.z, 70);
    proj.visible = show || planes[front2].material.opacity > 0.01;
    if (!proj.visible) return;
    artT -= dt;
    if (show && artT <= 0) {
      artT = 8;
      artK = (artK + 1) % art.length;
      front2 = 1 - front2;
      const a = art[artK];
      planes[front2].material.map = imageTexture(a.src, 16 / 9);
      planes[front2].material.needsUpdate = true;
    }
    const target = show ? 0.92 : 0;
    planes[front2].material.opacity += (target - planes[front2].material.opacity) * Math.min(1, dt * 1.5);
    planes[1 - front2].material.opacity *= Math.exp(-dt * 2);
    halo.material.opacity = planes[front2].material.opacity * 0.12;
    proj.position.y = (POND.water ?? 0) + 4.2 + Math.sin(t * 0.6) * 0.15;
    if (show && A.near(POND.x, POND.z, 24)) A.stamp('nightlab');
  });

  // ---------- 9. weather: a drizzle every so often ----------
  const W = { level: 0, want: 0, next: 240 + Math.random() * 200, until: 0, wet: 0, rainbow: 0 };
  A.rainNow = (secs = 70) => {
    W.want = 1;
    W.until = A.now() + secs;
  };
  A.weather = W;
  // the drops: a box of streaks that follows the camera, animated in the shader
  const DROPS = A.LITE ? 700 : 1800;
  const dPos = new Float32Array(DROPS * 2 * 3);
  const dEnd = new Float32Array(DROPS * 2);
  for (let k = 0; k < DROPS; k++) {
    const x = (Math.random() - 0.5) * 44;
    const y = Math.random() * 26;
    const z = (Math.random() - 0.5) * 44;
    dPos.set([x, y, z, x, y, z], k * 6);
    dEnd[k * 2 + 1] = 1;
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aEnd', new THREE.BufferAttribute(dEnd, 1));
  const dMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uRain: { value: 0 }, uNight: { value: 0 } },
    vertexShader: `attribute float aEnd; uniform float uTime; uniform vec3 uCenter; varying float vEnd;
      void main() {
        vEnd = aEnd;
        vec3 p = position;
        p.y = mod(p.y - uTime * 16.0, 26.0) - 6.0;
        p.x = mod(p.x - uCenter.x + 22.0, 44.0) - 22.0 + uCenter.x;
        p.z = mod(p.z - uCenter.z + 22.0, 44.0) - 22.0 + uCenter.z;
        p.y += uCenter.y + aEnd * 0.8;
        p.x += aEnd * 0.1;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float uRain; uniform float uNight; varying float vEnd;
      void main() { gl_FragColor = vec4(mix(vec3(0.9, 0.94, 1.0), vec3(0.6, 0.68, 0.86), uNight), (0.16 + vEnd * 0.5) * uRain); }`,
  });
  const drops = new THREE.LineSegments(dGeo, dMat);
  drops.frustumCulled = false;
  drops.visible = false;
  root.add(drops);
  // puddles on the paths: shiny dark patches that catch the sky and the lights
  const puddleMat = new THREE.MeshPhysicalMaterial({ color: '#1d2a36', metalness: 0.9, roughness: 0.04, transparent: true, opacity: 0, depthWrite: false, envMapIntensity: 1.6, polygonOffset: true, polygonOffsetFactor: -3 });
  const puddles = new THREE.Group();
  {
    const geo = new THREE.CircleGeometry(1, 20);
    geo.rotateX(-Math.PI / 2);
    let made = 0;
    for (let k = 0; made < 46 && k < 400; k++) {
      const s = A.PATHS[Math.floor(Math.random() * A.PATHS.length)];
      const u = 0.15 + Math.random() * 0.7;
      const x = s[0] + (s[2] - s[0]) * u + (Math.random() - 0.5) * (s[4] || 2);
      const z = s[1] + (s[3] - s[1]) * u + (Math.random() - 0.5) * (s[4] || 2);
      if (distToPath(x, z) > 2.2 || Math.hypot(x, z) < 10) continue;
      const m = new THREE.Mesh(geo, puddleMat);
      m.position.set(x, groundAt(x, z) + 0.06, z);
      m.scale.set(0.7 + Math.random() * 1.1, 1, 0.5 + Math.random() * 0.8);
      m.rotation.y = Math.random() * Math.PI;
      puddles.add(m);
      made++;
    }
  }
  puddles.visible = false;
  root.add(puddles);
  // umbrellas: a pool handed to the people nearest you while it rains
  const UMB_COLS = ['#e5484d', '#2f6bff', '#f2b705', '#12a07a', '#7a4dff', '#ff8a3d'];
  const umbGeo = new THREE.ConeGeometry(0.75, 0.32, 10, 1, true);
  const umbPole = new THREE.CylinderGeometry(0.015, 0.015, 0.95, 5);
  const umbMats = UMB_COLS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide }));
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2a2f38' });
  const makeUmbrella = (k) => {
    const g = new THREE.Group();
    const top = new THREE.Mesh(umbGeo, umbMats[k % umbMats.length]);
    top.position.y = 2.22;
    const pole = new THREE.Mesh(umbPole, poleMat);
    pole.position.y = 1.75;
    g.add(top, pole);
    g.position.set(0.18, 0, 0.12);
    g.visible = false;
    return g;
  };
  const POOL = A.LITE ? 12 : 26;
  const umbrellas = Array.from({ length: POOL }, (_, k) => ({ g: makeUmbrella(k), on: null }));
  const mine = makeUmbrella(1);
  A.player.root.add(mine);
  let umbT = 0;
  // the rainbow, opposite the sun
  const rbMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uA;
      vec3 band(float t) { return clamp(vec3(abs(t * 6.0 - 3.0) - 1.0, 2.0 - abs(t * 6.0 - 2.0), 2.0 - abs(t * 6.0 - 4.0)), 0.0, 1.0); }
      void main() { float t = vUv.y; float edge = smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.85, t); float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x); gl_FragColor = vec4(band(1.0 - t) * 0.6, 1.0) * edge * ends * uA; }`,
  });
  const rainbow = new THREE.Mesh(new THREE.RingGeometry(300, 330, 96, 1, 0, Math.PI), rbMat);
  // RingGeometry's uv isn't radial, so give it one: u along the arc, v across it
  {
    const p = rainbow.geometry.attributes.position;
    const uv = rainbow.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      uv.setXY(i, Math.atan2(y, x) / Math.PI, (Math.hypot(x, y) - 300) / 30);
    }
  }
  rainbow.visible = false;
  root.add(rainbow);
  const rainPos = new THREE.Vector3();
  out.push((t, dt) => {
    const nowT = A.now();
    // a shower now and then, never at the very start
    if (W.want === 0 && nowT > W.next && !state.indoor) A.rainNow(60 + Math.random() * 40);
    if (W.want === 1 && nowT > W.until) {
      W.want = 0;
      W.next = nowT + 300 + Math.random() * 360;
      if (night() < 0.4) W.rainbow = 1;
    }
    W.level += (W.want - W.level) * Math.min(1, dt * 0.35);
    const lv = W.level < 0.01 ? 0 : W.level;
    A.rain = state.indoor ? lv * 0.5 : lv;
    dayNight.state.overcast = lv * 0.85;
    W.wet = Math.max(W.wet - dt / 70, Math.min(1, lv * 1.2));
    drops.visible = lv > 0.02 && !state.indoor;
    if (drops.visible) {
      dMat.uniforms.uTime.value = t;
      dMat.uniforms.uRain.value = lv;
      dMat.uniforms.uNight.value = night();
      dMat.uniforms.uCenter.value.copy(A.camera.position);
    }
    puddles.visible = W.wet > 0.02 && !state.indoor;
    puddleMat.opacity = W.wet * 0.85;
    // umbrellas
    if ((umbT -= dt) <= 0) {
      umbT = 1;
      const up = lv > 0.3 && !state.indoor;
      const want = up ? village.npcs.filter((n) => n.p.root.visible && n.d < 40 && !n.rider).sort((a, b) => a.d - b.d).slice(0, POOL) : [];
      const keep = new Set(want);
      for (const u of umbrellas) {
        if (u.on && !keep.has(u.on)) {
          u.g.parent?.remove(u.g);
          u.g.visible = false;
          u.on = null;
        }
      }
      const has = new Set(umbrellas.map((u) => u.on));
      for (const n of want) {
        if (has.has(n)) continue;
        const free = umbrellas.find((u) => !u.on);
        if (!free) break;
        free.on = n;
        n.p.root.add(free.g);
        free.g.visible = true;
      }
      mine.visible = up && !A.ride.active;
    }
    // rainbow
    if (W.rainbow > 0) {
      W.rainbow = Math.max(0, W.rainbow - dt / 45);
      const a = Math.min(1, (1 - W.rainbow) * 8) * Math.min(1, W.rainbow * 4);
      rbMat.uniforms.uA.value = a * (1 - night() * 2);
      rainbow.visible = a > 0.01 && !state.indoor;
      const sd = dayNight.state.sunDir;
      const away = Math.atan2(-sd.x, -sd.z);
      rainPos.set(Math.sin(away) * 520, -60, Math.cos(away) * 520);
      rainbow.position.copy(rainPos);
      rainbow.lookAt(0, -60, 0);
      if (a > 0.5 && !state.indoor && W.rainbow < 0.9) A.stamp('rainbow');
    } else rainbow.visible = false;
  });

  return {
    update(t, dt) {
      for (const f of out) f(t, dt);
    },
  };
}

// an open spot near angle a, between r0 and r1 metres from the tree: off the paths, clear of things
export function findSpot(a, r0, r1, A, clear = 3.5, seed = 11) {
  const rand = rng(seed);
  let best = null;
  let bestScore = -Infinity;
  for (let k = 0; k < 240; k++) {
    const aa = a + (rand() - 0.5) * 0.5;
    const r = r0 + rand() * (r1 - r0);
    const x = Math.cos(aa) * r;
    const z = Math.sin(aa) * r;
    if (A.groundAt(x, z) < A.SEA_LEVEL + 2) continue;
    if (distToPath(x, z) < 4.5) continue;
    let near = Infinity;
    for (const c of A.colliders) near = Math.min(near, Math.hypot(c.x - x, c.z - z) - (c.r || 0));
    const slope = Math.abs(A.groundAt(x + 1.5, z) - A.groundAt(x - 1.5, z)) + Math.abs(A.groundAt(x, z + 1.5) - A.groundAt(x, z - 1.5));
    const score = Math.min(near, 8) - slope * 3 - Math.abs(aa - a) * 4;
    if (near > clear && score > bestScore) {
      bestScore = score;
      best = { x, z };
    }
  }
  return best || { x: Math.cos(a) * r0, z: Math.sin(a) * r0 };
}
