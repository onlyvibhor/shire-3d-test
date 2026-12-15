// The activity at each place: shake the jamun tree and catch the fruit, sit under it and watch a
// day go by, skip stones and feed the koi from the ghat, fish off the jetty, climb the lighthouse,
// call action in the Brand arena, take a selfie and start a dance on Beacon Hill, launch a rocket
// from the Launch Field, touch the AI core, lift the trophy in the Hall of Fame, and take a
// mentor's advice.
import * as THREE from 'three';
import { TIME_MODES } from '../daynight.js';
import about from '../content/about.json';

export function buildPlaces(A) {
  const { root, fx, state, ui, sfx, dayNight, village, POND, groundAt, walkY, PROJECTS, coast, outdoor, rooms, player, camera, renderer, scene } = A;
  const out = [];
  const keys = [];
  const after = [];
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const faceTo = (x, z) => (state.heading = Math.atan2(x - state.pos.x, z - state.pos.z));
  // the nearest open ground to (x, z): nothing solid within `clear` metres
  function freeNear(x, z, clear = 1.4) {
    for (let r = 0; r < 8; r += 0.5) {
      for (let k = 0; k < (r ? 12 : 1); k++) {
        const a = (k / 12) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        let ok = true;
        for (const c of A.colliders) {
          if (c.box) {
            const b = c.box;
            if (px > b.minX - clear && px < b.maxX + clear && pz > b.minZ - clear && pz < b.maxZ + clear) ok = false;
          } else if (Math.hypot(c.x - px, c.z - pz) < c.r + clear) ok = false;
          if (!ok) break;
        }
        if (ok) return { x: px, z: pz };
      }
    }
    return { x, z };
  }
  A.freeNear = freeNear;
  const local = (name, x, z, y = 0) => {
    const g = outdoor.getObjectByName(name);
    g.updateMatrixWorld(true);
    return g.localToWorld(new THREE.Vector3(x, y, z));
  };
  // a little signpost with a picture on it, for things you'd otherwise not know you can do
  function signpost(x, z, icon, text, color = '#3d7bff', h = 1.3) {
    const g = new THREE.Group();
    g.position.set(x, groundAt(x, z), z);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 6), new THREE.MeshStandardMaterial({ color: '#6e5038', roughness: 0.8 })).translateY(h / 2));
    const c = document.createElement('canvas');
    c.width = 360;
    c.height = 140;
    const x2 = c.getContext('2d');
    x2.fillStyle = '#fbfaf6';
    x2.beginPath();
    x2.roundRect(4, 4, 352, 132, 26);
    x2.fill();
    x2.fillStyle = color;
    x2.fillRect(4, 104, 352, 10);
    x2.font = '64px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    x2.textBaseline = 'middle';
    x2.fillText(icon, 22, 60);
    x2.fillStyle = '#16191c';
    x2.font = '800 34px "Bricolage Grotesque", Inter, sans-serif';
    x2.fillText(text, 104, 60, 240);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.43), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }));
    board.position.y = h + 0.2;
    g.add(board);
    g.userData.board = board;
    root.add(g);
    // walkers and riders steer round the post; you can walk right up to it
    A.colliders.push({ x, z, r: 0.2, walkers: true });
    // turn the board to face whoever walks up
    out.push(() => {
      if (!A.near(x, z, 30)) return;
      board.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
    });
    return g;
  }
  A.signpost = signpost;

  // ======================================================================
  // The jamun tree: shake it, catch the jamuns, sit under it
  // ======================================================================
  const tree = outdoor.getObjectByName('jamun-tree');
  const treeY = groundAt(0, 0);
  const shake = { t: -10, until: 0 };
  const fruitGeo = new THREE.SphereGeometry(0.11, 8, 6);
  fruitGeo.scale(1, 1.25, 1);
  const fruitMat = new THREE.MeshPhysicalMaterial({ color: '#3a1846', roughness: 0.25, clearcoat: 1 });
  const falling = [];
  function addJamuns(n, how) {
    A.S.jamuns += n;
    if (how === 'caught') A.S.jamunsCaught += n;
    A.save();
    if (A.S.jamunsCaught >= 10) A.stamp('jamuns');
    A.hud.show(`<b>🫐 ${A.S.jamuns}</b> jamuns${how === 'caught' ? ` · caught ${A.S.jamunsCaught}` : ''}`, 'jamun');
    clearTimeout(addJamuns.t);
    addJamuns.t = setTimeout(() => A.hud.hide('jamun'), 2400);
    ui.refreshPassport();
  }
  A.addJamuns = addJamuns;
  out.push(() => {
    const s = shake.step;
    if (!s) return;
    const u = Math.min(1, (A.now() - s.t0) / 0.35);
    if (state.speed > 1 || state.indoor) shake.step = null;
    else {
      const e = u * u * (3 - 2 * u);
      const x = s.x0 + (s.x1 - s.x0) * e;
      const z = s.z0 + (s.z1 - s.z0) * e;
      state.pos.set(x, walkY(x, z), z);
      if (u >= 1) shake.step = null;
    }
  });
  A.reg({
    label: 'Shake the jamun tree',
    verb: 'Shake',
    reach: 2.8,
    x: -2.4,
    z: 1.4,
    fn: () => {
      if (A.now() - shake.t < 3.5) return;
      shake.t = A.now();
      faceTo(0, 0);
      // step up and put both hands on the trunk
      const d0 = Math.hypot(state.pos.x, state.pos.z) || 1;
      if (d0 > 2.42) shake.step = { x0: state.pos.x, z0: state.pos.z, x1: (state.pos.x / d0) * 2.37, z1: (state.pos.z / d0) * 2.37, t0: A.now() };
      A.pose('push', 1.3, ['cheer', 1.2]);
      sfx('rustle', { pos: v1.set(0, treeY + 6, 0) });
      sfx('rustle', { pos: v1, gap: 0 });
      A.stamp('shake');
      A.did?.('shake');
      const n = (7 + Math.floor(Math.random() * 5)) * (A.today?.id === 'jamun' ? 2 : 1);
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.6 + Math.random() * 3.6;
        const m = new THREE.Mesh(fruitGeo, fruitMat);
        m.position.set(Math.cos(a) * r, treeY + 7.5 + Math.random() * 2.5, Math.sin(a) * r);
        m.visible = false;
        root.add(m);
        falling.push({ m, vy: 0, wait: 0.2 + Math.random() * 1.1, landed: 0 });
      }
      if (!A.has('jamuns')) ui.toast('<b>🫐 Jamuns!</b> Stand under them to catch them as they fall.', 2600, { quiet: true });
    },
  });
  out.push((t, dt) => {
    // the tree sways after a shake
    const k = t - shake.t;
    if (tree && k < 2.2) {
      const d = Math.exp(-k * 2.2);
      tree.rotation.z = Math.sin(k * 18) * 0.025 * d;
      tree.rotation.x = Math.sin(k * 15 + 1) * 0.018 * d;
    } else if (tree && tree.rotation.z) tree.rotation.set(0, 0, 0);
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i];
      if (f.wait > 0) {
        f.wait -= dt;
        if (f.wait <= 0) f.m.visible = true;
        continue;
      }
      const p = f.m.position;
      const g = groundAt(p.x, p.z) + 0.1;
      if (!f.landed) {
        f.vy -= 9.8 * dt;
        p.y += f.vy * dt;
        // caught: under it, at hand height
        const dxz = Math.hypot(p.x - state.pos.x, p.z - state.pos.z);
        if (dxz < 1.0 && p.y < state.pos.y + 2.3 && p.y > state.pos.y + 0.6) {
          fx.pop(p, '+1 🫐', { color: '#e4b7ff' });
          sfx('collect', { n: A.S.jamunsCaught });
          root.remove(f.m);
          falling.splice(i, 1);
          addJamuns(1, 'caught');
          continue;
        }
        if (p.y <= g) {
          p.y = g;
          f.landed = A.now();
          sfx('tick', { pos: p, range: 20 });
        }
      } else {
        // picked up off the ground
        if (A.near(p.x, p.z, 0.8)) {
          sfx('collect', { n: 1 });
          root.remove(f.m);
          falling.splice(i, 1);
          addJamuns(1, 'picked');
          continue;
        }
        if (A.now() - f.landed > 14) {
          root.remove(f.m);
          falling.splice(i, 1);
        }
      }
    }
  });
  // sit under the tree and watch the day go by
  const seatA = THREE.MathUtils.degToRad(-35);
  const treeSeat = { x: Math.cos(seatA) * 2.35, z: Math.sin(seatA) * 2.35, heading: Math.atan2(Math.cos(seatA), Math.sin(seatA)), y: 0, pose: 'sitrest' };
  // a tree stump to sit on, so you're not sitting on air
  {
    const sy = walkY(treeSeat.x, treeSeat.z);
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.46, 10), new THREE.MeshStandardMaterial({ color: '#7a5a3c', roughness: 0.9 }));
    stump.position.set(treeSeat.x, sy + 0.2, treeSeat.z);
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.29, 14), new THREE.MeshStandardMaterial({ color: '#c9a77a', roughness: 0.85 }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.231;
    stump.add(top);
    stump.castShadow = true;
    root.add(stump);
  }
  let sitT = 0;
  A.reg({
    label: 'Sit under the jamun tree',
    verb: 'Sit and watch the day go by',
    reach: 2,
    x: Math.cos(seatA) * 3.3,
    z: Math.sin(seatA) * 3.3,
    fn: () => {
      A.sitDown(treeSeat);
      sitT = 0;
      if (TIME_MODES[dayNight.state.mode].id !== 'auto') {
        dayNight.state.mode = 0;
        ui.setTimeMode(TIME_MODES[0]);
      }
      ui.toast('<b>🌳 You sit under the jamun tree.</b> Time flies. Move to get up.', 3000, { quiet: true });
    },
  });
  out.push((t, dt) => {
    const sitting = state.seat === treeSeat;
    const want = sitting ? 48 : 1;
    dayNight.state.speed += (want - dayNight.state.speed) * Math.min(1, dt * (sitting ? 0.8 : 4));
    if (sitting) {
      sitT += dt;
      A.hud.show(`⏩ <b>Time flies</b> · ${dayNight.label()}`, 'tree');
      if (sitT > 8) A.stamp('timelapse');
      // the camera drifts round the tree
      const a = seatA + 0.6 + Math.sin(t * 0.05) * 0.5;
      state.camShot = { pos: [Math.cos(a) * 11, treeY + 4.5, Math.sin(a) * 11], look: [0, treeY + 5.5, 0], k: 1.2 };
    } else if (sitT) {
      sitT = 0;
      A.hud.hide('tree');
      state.camShot = null;
    }
  });

  // ======================================================================
  // The pond: skip stones and feed the koi and the ducks from the ghat
  // ======================================================================
  const gA = POND.ghat;
  const gx = Math.cos(gA);
  const gz = Math.sin(gA);
  const W = POND.water;
  const ghat = { x: POND.x + gx * (POND.r + 0.85), z: POND.z + gz * (POND.r + 0.85) };
  const side = { x: -gz, z: gx };
  const skipSpot = { x: ghat.x + side.x * 1.2, z: ghat.z + side.z * 1.2 };
  const feedSpot = { x: ghat.x - side.x * 1.2, z: ghat.z - side.z * 1.2 };
  // ducks
  const ducks = [];
  {
    const white = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.7 });
    const brown = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.8 });
    const green = new THREE.MeshStandardMaterial({ color: '#1f6b4a', roughness: 0.5 });
    const beak = new THREE.MeshStandardMaterial({ color: '#f2a516', roughness: 0.6 });
    for (let k = 0; k < 3; k++) {
      const d = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), k ? brown : white);
      body.scale.set(0.8, 0.6, 1.25);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), k === 1 ? green : k ? brown : white);
      head.position.set(0, 0.2, 0.2);
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), beak);
      b.rotation.x = Math.PI / 2;
      b.position.set(0, 0.18, 0.33);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 5), body.material);
      tail.rotation.x = -2.2;
      tail.position.set(0, 0.08, -0.3);
      d.add(body, head, b, tail);
      root.add(d);
      ducks.push({ d, head, a: (k / 3) * Math.PI * 2, r: 3 + k * 0.9, sp: 0.08 + k * 0.03, x: POND.x, z: POND.z });
    }
  }
  out.push((t, dt) => {
    if (!A.near(POND.x, POND.z, 80)) return;
    const lure = A.pond.lure && t < A.pond.lure.until ? A.pond.lure : null;
    ducks.forEach((dk, k) => {
      dk.a += dk.sp * dt;
      let tx = POND.x + Math.cos(dk.a) * dk.r;
      let tz = POND.z + Math.sin(dk.a) * dk.r;
      if (lure) {
        tx = lure.x + Math.cos(t * 0.8 + k * 2) * 0.9;
        tz = lure.z + Math.sin(t * 0.8 + k * 2) * 0.9;
      }
      const px = dk.x;
      const pz = dk.z;
      dk.x += (tx - dk.x) * Math.min(1, dt * (lure ? 0.7 : 0.4));
      dk.z += (tz - dk.z) * Math.min(1, dt * (lure ? 0.7 : 0.4));
      dk.d.position.set(dk.x, W + 0.05 + Math.sin(t * 2 + k) * 0.015, dk.z);
      if (Math.hypot(dk.x - px, dk.z - pz) > 1e-4) dk.d.rotation.y = Math.atan2(dk.x - px, dk.z - pz);
      // dabbling at the food
      dk.head.rotation.x = lure && Math.hypot(dk.x - tx, dk.z - tz) < 0.6 ? Math.max(0, Math.sin(t * 6 + k)) * 0.9 : 0;
    });
  });
  // skipping stones: a swinging power meter, then hops that get shorter and shorter
  const stoneGeo = new THREE.SphereGeometry(0.08, 8, 5);
  stoneGeo.scale(1.2, 0.45, 1);
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#8d877c', roughness: 0.7 });
  A.S.skipBest ||= 0;
  A.extras.push(() => (A.S.skipBest ? `<p class="pp-line">🪨 Best skip: <b>${A.S.skipBest}</b> · 🫐 jamuns caught: <b>${A.S.jamunsCaught}</b></p>` : ''));
  A.reg({
    label: 'Skip a stone',
    verb: 'Pick up a flat stone',
    reach: 1.8,
    x: skipSpot.x,
    z: skipSpot.z,
    fn: () => A.run(skipGame()),
  });
  function skipGame() {
    let phase = 'aim';
    let t0 = A.now();
    let power = 0;
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    const hops = [];
    return {
      name: 'skip',
      start() {
        faceTo(POND.x, POND.z);
        state.speed = 0;
        A.pose('windup', Infinity);
        A.hold(stone);
        stone.position.set(0, -0.3, 0.04);
        state.camShot = pondShot();
        A.hud.show(skipHud(0), 'skip');
        if (!A.has('skip')) ui.toast('<b>🪨 Skip a stone.</b> Press <kbd>E</kbd> when the meter is in the green.', 3000, { quiet: true });
      },
      onKey(k) {
        if (k === 'e' || k === 'enter' || k === ' ') {
          if (phase === 'aim') release();
          return true;
        }
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && phase !== 'flying') A.end();
        return false;
      },
      update(t, dt) {
        if (phase === 'aim') {
          power = (Math.sin((t - t0) * 3.4 - Math.PI / 2) + 1) / 2;
          A.hud.show(skipHud(power), 'skip');
          if (A.moving()) A.end();
          return;
        }
        if (phase === 'flying') {
          const h = hops[0];
          if (!h) {
            phase = 'done';
            t0 = t;
            return;
          }
          h.u += dt / h.dur;
          const u = Math.min(1, h.u);
          stone.position.set(h.ax + (h.bx - h.ax) * u, h.ay + (h.by - h.ay) * u + Math.sin(u * Math.PI) * h.arc, h.az + (h.bz - h.az) * u);
          stone.rotation.y += dt * 20;
          if (u >= 1) {
            hops.shift();
            v1.set(h.bx, W, h.bz);
            if (hops.length) {
              fx.ripple(v1, { size: 0.6, t: 1.2 });
              sfx('skip', { n: h.n, pos: v1, range: 40 });
              fx.pop(v1.clone().setY(W + 0.6), `${h.n}`, { color: '#e9fbff', t: 0.9, rise: 0.6 });
            } else {
              fx.splash(v1, { n: 10 });
              sfx('plop', { pos: v1, range: 40 });
              root.remove(stone);
            }
          }
          return;
        }
        if (phase === 'done' && t - t0 > 0.8) A.end('done');
      },
      end(reason) {
        A.unpose();
        if (stone.parent && stone.parent !== root) A.drop();
        state.camShot = null;
        A.hud.hide('skip');
        if (phase === 'flying') root.remove(stone);
        void reason;
      },
    };
    function release() {
      phase = 'flying';
      A.drop();
      A.pose('fling', 1.2);
      sfx('whoosh');
      // the sweet spot is near the top, but not right at it
      const q = 1 - Math.min(1, Math.abs(power - 0.82) / 0.5);
      let n = Math.max(0, Math.round(q * q * 8 + (Math.random() - 0.5)));
      if (power < 0.15) n = 0;
      const dirX = Math.sin(state.heading);
      const dirZ = Math.cos(state.heading);
      let x = state.pos.x + dirX * 0.5;
      let z = state.pos.z + dirZ * 0.5;
      let y = state.pos.y + 1.5;
      let len = 2.6 + power * 1.4;
      // first flight to the water, then n skips, then it sinks
      for (let k = 0; k <= n; k++) {
        const bx = x + dirX * len;
        const bz = z + dirZ * len;
        // keep it on the pond
        if (Math.hypot(bx - POND.x, bz - POND.z) > POND.r - 0.4) {
          n = k;
          break;
        }
        hops.push({ ax: x, ay: y, az: z, bx, by: W + 0.03, bz, arc: k === 0 ? 0.3 : 0.25 * len * 0.3, dur: k === 0 ? 0.45 : 0.12 + len * 0.07, u: 0, n: k });
        x = bx;
        z = bz;
        y = W + 0.03;
        len *= 0.7;
      }
      const skips = Math.max(0, hops.length - 1);
      stone.position.set(state.pos.x, state.pos.y + 1.5, state.pos.z);
      root.add(stone);
      setTimeout(() => {
        const best = skips > A.S.skipBest;
        if (best) {
          A.S.skipBest = skips;
          A.save();
        }
        A.hud.show(`🪨 <b>${skips} skip${skips === 1 ? '' : 's'}</b>${best && skips ? ' · new best!' : ''}`, 'skipres');
        setTimeout(() => A.hud.hide('skipres'), 2200);
        if (skips >= 5) A.stamp('skip');
      }, hops.reduce((a, h) => a + h.dur, 0) * 1000 + 200);
    }
  }
  // a camera out over the water's edge, beside you: the frames on the bank would hide you from behind
  function pondShot() {
    const fx0 = Math.sin(state.heading);
    const fz0 = Math.cos(state.heading);
    return { pos: [state.pos.x + fx0 * 1.4 + fz0 * 3.4, state.pos.y + 2.3, state.pos.z + fz0 * 1.4 - fx0 * 3.4], look: [state.pos.x + fx0 * 2.6, state.pos.y + 0.6, state.pos.z + fz0 * 2.6], k: 3 };
  }
  function skipHud(p) {
    return `<span class="ah-label">🪨 Power</span><span class="ah-meter"><i style="--p:${p.toFixed(3)}"></i><em style="left:62%;width:30%"></em></span><kbd>E</kbd>`;
  }
  // feeding
  A.reg({
    label: 'Feed the koi and the ducks',
    verb: 'Throw some feed',
    reach: 1.8,
    x: feedSpot.x,
    z: feedSpot.z,
    fn: () => {
      faceTo(POND.x, POND.z);
      A.pose('fling', 0.6, ['sprinkle', 2.2]);
      sfx('whoosh');
      const lx = feedSpot.x + (POND.x - feedSpot.x) * 0.35;
      const lz = feedSpot.z + (POND.z - feedSpot.z) * 0.35;
      for (let k = 0; k < 18; k++) fx.spark(state.pos.x, state.pos.y + 1.4, state.pos.z, (lx - state.pos.x) * (0.9 + Math.random() * 0.4) + (Math.random() - 0.5), 3 + Math.random(), (lz - state.pos.z) * (0.9 + Math.random() * 0.4) + (Math.random() - 0.5), { color: '#e8c07a', s: 0.12, t: 1.1, g: 9.8, d: 0.2 });
      setTimeout(() => {
        for (let k = 0; k < 5; k++) setTimeout(() => fx.ripple(v2.set(lx + (Math.random() - 0.5) * 1.5, W, lz + (Math.random() - 0.5) * 1.5), { size: 0.5 }), k * 120);
        sfx('plop', { pos: v2, range: 30 });
      }, 900);
      A.pond.lure = { x: lx, z: lz, until: A.now() + 14 };
      if (!A.current()) {
        const shot = (state.camShot = { ...pondShot(), auto: true });
        setTimeout(() => state.camShot === shot && (state.camShot = null), 4200);
      }
      setTimeout(() => {
        fx.pop(v2.set(lx, W + 0.8, lz), '🐟 🦆 🐟', { t: 1.8 });
        A.stamp('feed');
      }, 3500);
    },
  });

  // ======================================================================
  // The jetty: fish for mementos from the work
  // ======================================================================
  const J = coast.jetty;
  const jAlong = J.len - 1.4;
  const fishSpot = { x: J.x0 + J.dx * jAlong, z: J.z0 + J.dz * jAlong };
  const seaY = A.SEA_LEVEL;
  A.reg({
    label: 'Fish off the jetty',
    verb: 'Cast a line',
    reach: 1.8,
    x: fishSpot.x,
    z: fishSpot.z,
    fn: () => A.run(fishGame()),
  });
  const rodMat = new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.6 });
  function makeRod() {
    const g = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.018, 2.3, 6), rodMat);
    rod.position.y = 1.15;
    g.add(rod);
    const tip = new THREE.Object3D();
    tip.position.y = 2.3;
    g.add(tip);
    g.position.set(0, -0.33, 0.05);
    g.rotation.x = 2.4; // in the forearm's frame: out over the water and up
    g.userData.tip = tip;
    return g;
  }
  const bobber = new THREE.Group();
  bobber.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: '#e5484d', roughness: 0.4 })));
  bobber.add(new THREE.Mesh(new THREE.SphereGeometry(0.071, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })));
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#f4f4f2', transparent: true, opacity: 0.6 }));
  line.frustumCulled = false;
  function fishGame() {
    let phase = 'cast';
    let t0 = A.now();
    let biteAt = 0;
    const rod = makeRod();
    const at = new THREE.Vector3();
    return {
      name: 'fish',
      start() {
        state.heading = Math.atan2(J.dx, J.dz);
        state.speed = 0;
        A.pose('rod', Infinity);
        A.hold(rod);
        cast();
      },
      onKey(k) {
        if (k === 'e' || k === 'enter' || k === ' ') {
          if (phase === 'bite') hook();
          else if (phase === 'wait') {
            A.hud.show('🎣 Not yet… wait for the bobber to dip.', 'fish');
          } else if (phase === 'idle') cast();
          return true;
        }
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) A.end();
        return false;
      },
      update(t) {
        if (A.moving()) return A.end();
        rod.userData.tip.getWorldPosition(v1);
        const p = lineGeo.attributes.position;
        p.setXYZ(0, v1.x, v1.y, v1.z);
        p.setXYZ(1, bobber.position.x, bobber.position.y + 0.05, bobber.position.z);
        p.needsUpdate = true;
        const k = t - t0;
        if (phase === 'flying') {
          const u = Math.min(1, k / 0.7);
          bobber.position.set(state.pos.x + (at.x - state.pos.x) * u, state.pos.y + 2 + (seaY - state.pos.y - 2) * u + Math.sin(u * Math.PI) * 2.2, state.pos.z + (at.z - state.pos.z) * u);
          if (u >= 1) {
            phase = 'wait';
            t0 = t;
            biteAt = 2.2 + Math.random() * 4.5;
            fx.ripple(bobber.position, { size: 0.5 });
            sfx('plop', { pos: bobber.position, range: 30 });
            A.hud.show('🎣 Waiting for a bite…', 'fish');
          }
          return;
        }
        bobber.position.y = seaY + 0.03 + Math.sin(t * 2.4) * 0.04;
        if (phase === 'wait' && k > biteAt) {
          phase = 'bite';
          t0 = t;
          sfx('plop', { pos: bobber.position, range: 30 });
          fx.splash(bobber.position, { n: 8, s: 0.14 });
          A.hud.show('❗ <b>Bite!</b> Press <kbd>E</kbd>', 'fish');
          A.hud.big('!', { color: '#ffd84a', ms: 600 });
        }
        if (phase === 'bite') {
          bobber.position.y = seaY - 0.12;
          if (k > 0.95) {
            phase = 'idle';
            A.hud.show('🎣 It got away. <kbd>E</kbd> to cast again', 'fish');
            bobber.parent?.remove(bobber);
            line.parent?.remove(line);
          }
        }
      },
      end() {
        A.unpose();
        A.drop();
        bobber.parent?.remove(bobber);
        line.parent?.remove(line);
        A.hud.hide('fish');
      },
    };
    function cast() {
      phase = 'flying';
      t0 = A.now();
      A.pose('fling', 0.5);
      setTimeout(() => A.current()?.name === 'fish' && A.pose('rod', Infinity), 500);
      sfx('whoosh');
      const d = 6 + Math.random() * 3;
      const sx = (Math.random() - 0.5) * 3;
      at.set(state.pos.x + J.dx * d + -J.dz * sx, seaY, state.pos.z + J.dz * d + J.dx * sx);
      root.add(bobber, line);
      A.hud.show('🎣 Casting…', 'fish');
    }
    function hook() {
      phase = 'idle';
      sfx('reel');
      fx.splash(bobber.position, { n: 18 });
      bobber.parent?.remove(bobber);
      line.parent?.remove(line);
      A.hud.show('🎣 <kbd>E</kbd> to cast again', 'fish');
      const pool = Object.keys(PROJECTS).filter((s) => PROJECTS[s].images?.length);
      const fresh = pool.filter((s) => !A.S.caught.includes(s));
      const slug = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length || pool.length))];
      const pr = PROJECTS[slug];
      if (!A.S.caught.includes(slug)) A.S.caught.push(slug);
      A.save();
      A.stamp('fish');
      sfx('trophy');
      A.card.open(`
        <p class="eyebrow">🎣 You caught a memento · ${A.S.caught.length} so far</p>
        <img class="act-card__img" src="${A.esc(pr.images[0])}" alt="">
        <h3>${A.esc(pr.title)}</h3>
        <p class="act-card__meta">${A.esc(pr.client || '')}${pr.year ? ` · ${A.esc(pr.year)}` : ''}</p>
        ${pr.tagline ? `<p>${A.esc(pr.tagline)}</p>` : ''}
        <div class="act-card__row"><button class="btn" data-a="open">Open the project</button><button class="btn btn--ghost" data-a="again">Keep fishing</button></div>`, {
        color: '#2f6bff',
        onClick: (a) => {
          A.card.close();
          if (a === 'open') ui.openProject(slug);
        },
      });
    }
  }

  // ======================================================================
  // The lighthouse: climb it for the view, and work the beam at night
  // ======================================================================
  const LH = coast.lighthouse;
  const inX = -Math.cos(LH.a);
  const inZ = -Math.sin(LH.a);
  const lhDoor = { x: LH.x + inX * 2.5, z: LH.z + inZ * 2.5 };
  A.reg({
    label: 'Climb the lighthouse',
    verb: 'Climb up',
    reach: 1.9,
    x: lhDoor.x,
    z: lhDoor.z,
    fn: () => ui.fade(() => A.run(lighthouse())),
  });
  // a small arched door at its foot
  {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.7), new THREE.MeshStandardMaterial({ color: '#5a3a24', roughness: 0.7 }));
    d.position.set(LH.x + inX * 1.79, LH.y + 0.85, LH.z + inZ * 1.79);
    d.rotation.y = Math.atan2(inX, inZ);
    root.add(d);
  }
  function lighthouse() {
    const topY = LH.y + 12.2;
    const sx = LH.x + Math.cos(LH.a) * 0.98;
    const sz = LH.z + Math.sin(LH.a) * 0.98;
    const seat = { x: sx, z: sz, heading: Math.atan2(Math.cos(LH.a), Math.sin(LH.a)), y: topY - walkY(sx, sz), pose: 'idle' };
    let th = LH.a;
    let swept = 0;
    let t0 = A.now();
    return {
      name: 'lighthouse',
      start() {
        clear();
        state.seat = seat;
        state.forcePose = 'idle';
        state.pos.set(sx, topY, sz);
        sfx('wave');
        A.stamp('lighthouse');
        A.trialHit?.('lighthouse');
        ui.toast('<b>🗼 The view from the top.</b> <kbd>←</kbd> <kbd>→</kbd> look around · <kbd>E</kbd> climb down' + (A.isNight() ? ' · the beam follows you' : ''), 4200, { quiet: true });
      },
      onKey(k) {
        if (k === 'e' || k === 'enter' || k === 'escape' || k === 'w' || k === 's' || k === 'arrowup' || k === 'arrowdown') {
          ui.fade(() => A.end());
          return true;
        }
        return ['a', 'd', 'arrowleft', 'arrowright', 'q'].includes(k);
      },
      update(t, dt) {
        if (state.seat !== seat) return A.end();
        const turn = (A.held.has('a') || A.held.has('arrowleft') ? 1 : 0) - (A.held.has('d') || A.held.has('arrowright') ? 1 : 0);
        const d = turn ? turn * dt * 0.8 : dt * 0.05;
        th += d;
        seat.heading = Math.atan2(Math.cos(th), Math.sin(th));
        // out past the rail, a little to one side and under the roof's eave, looking out to sea
        const cx = LH.x + Math.cos(th + 0.55) * 2.9;
        const cz = LH.z + Math.sin(th + 0.55) * 2.9;
        state.camShot = { pos: [cx, topY + 1.15, cz], look: [LH.x + Math.cos(th - 0.12) * 60, topY - 7, LH.z + Math.sin(th - 0.12) * 60], k: 3 };
        if (A.isNight()) {
          LH.pivot.rotation.y = -th;
          LH.beam.material.opacity = 0.2;
          swept += Math.abs(d);
          if (swept > Math.PI * 2) A.stamp('beam');
        }
        A.hud.show(`🗼 <b>Lighthouse</b> · <kbd>←</kbd><kbd>→</kbd> look${A.isNight() ? ' and sweep the beam' : ''} · <kbd>E</kbd> down`, 'lh');
        void t0;
      },
      end() {
        state.camShot = null;
        if (state.seat === seat) state.seat = null;
        state.forcePose = null;
        state.pos.set(lhDoor.x, walkY(lhDoor.x, lhDoor.z), lhDoor.z);
        state.heading = Math.atan2(inX, inZ);
        state.yaw = state.heading + Math.PI;
        A.hud.hide('lh');
      },
    };
  }
  function clear() {
    A.unpose();
    A.drop();
  }

  // ======================================================================
  // Brand arena: call action, and direct the take from the set monitor
  // ======================================================================
  const brand = outdoor.getObjectByName('scene:brand');
  if (brand) {
    const at = (x, z, y = 0) => {
      brand.updateMatrixWorld(true);
      return brand.localToWorld(new THREE.Vector3(x, y, z));
    };
    const actor = at(-5.05, -4.8, 1.05);
    const clapSpot = freeNear(at(1.5, -2.6).x, at(1.5, -2.6).z, 0.9);
    // a clapperboard on a stand
    const clap = new THREE.Group();
    clap.position.set(clapSpot.x, groundAt(clapSpot.x, clapSpot.z), clapSpot.z);
    {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.05, 6), new THREE.MeshStandardMaterial({ color: '#222' }));
      stand.position.y = 0.52;
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.03), new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.5 }));
      board.position.y = 1.2;
      const stick = new THREE.Group();
      stick.position.set(-0.21, 1.37, 0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.032), new THREE.MeshBasicMaterial({ map: stripes(), toneMapped: false }));
      bar.position.x = 0.21;
      stick.add(bar);
      clap.add(stand, board, stick);
      clap.userData.stick = stick;
      clap.rotation.y = Math.atan2(actor.x - clapSpot.x, actor.z - clapSpot.z) + Math.PI;
    }
    root.add(clap);
    // three angles on the actor: wide, mid, close
    const ANGLES = [
      { id: 'A', name: 'Wide', pos: at(0.2, -4.4, 1.7), look: at(-5.0, -4.8, 1.0) },
      { id: 'B', name: 'Mid', pos: at(-2.4, -4.2, 1.45), look: at(-5.05, -4.8, 1.15) },
      { id: 'C', name: 'Close', pos: at(-3.9, -4.55, 1.38), look: at(-5.05, -4.8, 1.32) },
    ];
    const cam2 = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 400);
    const keyLight = new THREE.PointLight('#fff1d6', 0, 14, 2);
    keyLight.position.copy(at(-3.2, -3.6, 2.6));
    root.add(keyLight);
    const mon = document.createElement('div');
    mon.id = 'set-monitor';
    mon.innerHTML = '<header><i class="rec"></i><b>SET MONITOR</b><span></span></header><footer><button data-cam="0">1 · Wide</button><button data-cam="1">2 · Mid</button><button data-cam="2">3 · Close</button></footer>';
    document.body.appendChild(mon);
    let take = 0;
    let usedAngles = new Set();
    let mview = null;
    A.reg({ label: 'The clapperboard', verb: 'Call action', reach: 1.8, x: clapSpot.x, z: clapSpot.z, fn: () => A.run(takeGame()) });
    function takeGame() {
      let t0 = A.now();
      let cam = 0;
      let stage = -1;
      take++;
      const crewNear = () => village.npcs.filter((n) => n.d < 14);
      const setCam = (k) => {
        cam = k;
        usedAngles.add(k);
        sfx('click');
        mon.querySelector('span').textContent = `CAM ${ANGLES[k].id} · ${ANGLES[k].name.toUpperCase()}`;
        mon.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.cam) === k));
        if (usedAngles.size === 3) A.stamp('director');
      };
      mon.onclick = (e) => {
        const b = e.target.closest('[data-cam]');
        if (b) setCam(Number(b.dataset.cam));
      };
      return {
        name: 'take',
        start() {
          usedAngles = new Set();
          faceTo(actor.x, actor.z);
          state.speed = 0;
          A.pose('direct', Infinity);
          mon.classList.add('is-open');
          setCam(0);
          mview = { cam2, k: 0 };
          A.hud.show(`🎬 <b>Take ${take}</b> · pick the shot: <kbd>1</kbd> wide <kbd>2</kbd> mid <kbd>3</kbd> close`, 'take');
        },
        onKey(k) {
          if (/^[123]$/.test(k)) {
            setCam(Number(k) - 1);
            return true;
          }
          if (k === 'e' || k === 'enter') {
            if (stage >= 4) A.end();
            return true;
          }
          if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'escape'].includes(k)) {
            A.end();
            return k === 'escape';
          }
          return false;
        },
        update(t) {
          const k = t - t0;
          // the director's view: over your shoulder, onto the set
          state.camShot = { pos: [state.pos.x - Math.sin(state.heading) * 3.2, state.pos.y + 2.3, state.pos.z - Math.cos(state.heading) * 3.2], look: [actor.x, actor.y, actor.z], k: 3 };
          const s = k < 3 ? Math.floor(k) : k < 13 ? 3 : 4;
          if (s !== stage) {
            stage = s;
            if (s < 3) {
              A.hud.big(String(3 - s), { ms: 700 });
              sfx('beep');
            } else if (s === 3) {
              A.hud.big('ACTION!', { color: '#ffd84a', ms: 1000 });
              sfx('clap');
              sfx('beep', { hi: true });
              mon.classList.add('is-rolling');
            } else {
              A.hud.big('CUT!', { color: '#ff5a5a', ms: 1100 });
              sfx('clap');
              setTimeout(() => sfx('cheer'), 300);
              mon.classList.remove('is-rolling');
              const now = A.now();
              for (const n of crewNear()) if (!n.p.react) n.p.react = { type: 'wave', t0: now + Math.random() * 0.5 };
              A.stamp('take');
              A.hud.show(`🎬 <b>That’s a wrap on take ${take}.</b> <kbd>E</kbd> to finish`, 'take');
              setTimeout(() => A.current()?.name === 'take' && A.end(), 3500);
            }
            // the slate snaps shut on the marker
            clap.userData.stick.rotation.z = 0.5;
          }
          clap.userData.stick.rotation.z *= 0.8;
          keyLight.intensity += ((s === 3 ? 26 : 6) - keyLight.intensity) * 0.08;
          const a = ANGLES[cam];
          cam2.position.copy(a.pos);
          cam2.lookAt(a.look);
          // a little handheld drift
          cam2.rotation.z += Math.sin(t * 1.3) * 0.004;
          if (A.moving()) A.end();
        },
        end() {
          A.unpose();
          state.camShot = null;
          mon.classList.remove('is-open', 'is-rolling');
          mview = null;
          keyLight.intensity = 0;
          A.hud.hide('take');
        },
      };
    }
    // draw the chosen angle into the monitor's box, straight after the frame
    after.push(() => {
      if (!mview) return;
      const r = mon.getBoundingClientRect();
      const W = r.width;
      const H = r.height - 52;
      if (W < 10) return;
      const x = r.left;
      const y = innerHeight - (r.top + 26) - H;
      cam2.aspect = W / H;
      cam2.updateProjectionMatrix();
      renderer.setScissorTest(true);
      renderer.setScissor(x, y, W, H);
      renderer.setViewport(x, y, W, H);
      renderer.render(scene, cam2);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, innerWidth, innerHeight);
    });
  }

  // ======================================================================
  // Beacon Hill (Social): the selfie spot and the trend dance
  // ======================================================================
  const social = outdoor.getObjectByName('landmark:social');
  if (social) {
    const sp = local('landmark:social', 6.5, 3.5);
    const selfie = freeNear(sp.x, sp.z, 1.2);
    const dp = local('landmark:social', -6.5, 3.5);
    const dance = freeNear(dp.x, dp.z, 1.2);
    signpost(selfie.x + 0.9, selfie.z, '🤳', 'Selfie spot', '#ff4f8b');
    signpost(dance.x + 0.9, dance.z, '💃', 'Trend dance', '#ff4f8b');
    A.reg({ label: 'The selfie spot', verb: 'Take a selfie', reach: 1.6, x: selfie.x, z: selfie.z, fn: () => A.run(selfieGame()) });
    A.reg({ label: 'Start the trend dance', verb: 'Dance', reach: 1.6, x: dance.x, z: dance.z, fn: () => A.run(danceGame()) });
  }
  function selfieGame() {
    let t0 = A.now();
    let shot = false;
    let likes = 0;
    let goal = 0;
    return {
      name: 'selfie',
      start() {
        state.speed = 0;
        A.pose('selfie', Infinity);
        A.hold(A.PROPS.propPhone());
        A.hud.show('🤳 Smile…', 'selfie');
      },
      onKey(k) {
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'e', 'escape'].includes(k)) A.end();
        return k === 'e' || k === 'escape';
      },
      update(t, dt) {
        const k = t - t0;
        const h = state.heading;
        const px = state.pos.x;
        const pz = state.pos.z;
        const hy = state.pos.y + 1.65;
        state.camShot = { pos: [px + Math.sin(h) * 1.5 + Math.cos(h) * 0.45, hy + 0.35, pz + Math.cos(h) * 1.5 - Math.sin(h) * 0.45], look: [px, hy - 0.05, pz], k: 4 };
        if (!shot && k > 1.4) {
          shot = true;
          sfx('shutter');
          A.flash();
          goal = Math.round(300 + Math.random() * (A.isNight() ? 2600 : 5200));
          A.stamp('selfie');
        }
        if (shot) {
          const before = likes;
          likes = Math.min(goal, likes + dt * goal * 0.45);
          A.hud.show(`<b class="likes">♥ ${Math.round(likes).toLocaleString('en-IN')}</b> likes`, 'selfie');
          if (Math.floor(likes / (goal / 12)) > Math.floor(before / (goal / 12))) {
            fx.pop(v1.set(px + (Math.random() - 0.5), hy + 0.6, pz + (Math.random() - 0.5)), '♥', { color: '#ff4f8b', t: 1.3, rise: 1.6 });
            sfx('pop', { gap: 0.05 });
          }
          if (likes >= goal && k > 5.5) A.end();
        }
        if (A.moving()) A.end();
      },
      end() {
        if (shot) {
          A.S.likes += Math.round(likes);
          A.save();
          ui.toast(`<b>🤳 Posted.</b> ♥ ${Math.round(likes).toLocaleString('en-IN')} likes · ${A.S.likes.toLocaleString('en-IN')} in all`, 2600, { quiet: true });
        }
        A.unpose();
        A.drop();
        state.camShot = null;
        A.hud.hide('selfie');
      },
    };
  }
  function danceGame() {
    let t0 = A.now();
    let beat = -1;
    let joined = 0;
    const LEN = 10;
    return {
      name: 'dance',
      start() {
        state.speed = 0;
        A.pose('dance', Infinity);
        const now = A.now();
        const crowd = village.npcs.filter((n) => n.p.root.visible && n.d < 16 && !n.rider).sort((a, b) => a.d - b.d).slice(0, 14);
        crowd.forEach((n, k) => (n.p.join = { pose: k % 2 ? 'dance2' : 'dance', from: now + 1 + k * 0.45, until: now + LEN }));
        joined = crowd.length;
      },
      onKey(k) {
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'e', 'escape'].includes(k)) A.end();
        return k === 'e' || k === 'escape';
      },
      update(t) {
        const k = t - t0;
        const b = Math.floor(k / 0.42);
        if (b !== beat) {
          beat = b;
          sfx(b % 2 ? 'clap' : 'beep', { gap: 0 });
          if (b % 4 === 0) fx.pop(v1.set(state.pos.x, state.pos.y + 2.3, state.pos.z), '♪', { color: '#ffd84a', t: 1, rise: 1 });
        }
        const n = Math.min(joined, Math.max(0, Math.floor((k - 1) / 0.45) + 1));
        A.hud.show(`💃 <b>Trend dance</b> · ${n ? `${n} ${n === 1 ? 'person has' : 'people have'} joined in` : 'start the trend…'}`, 'dance');
        state.camShot = { pos: [state.pos.x + Math.sin(t * 0.3) * 7, state.pos.y + 3.2, state.pos.z + Math.cos(t * 0.3) * 7], look: [state.pos.x, state.pos.y + 1.1, state.pos.z], k: 2 };
        if (k > LEN) {
          sfx('cheer');
          fx.confetti(v1.set(state.pos.x, state.pos.y + 2.4, state.pos.z), { n: 120 });
          if (joined >= 1) A.stamp('dance');
          A.did?.('dance');
          A.end();
        }
        if (A.moving()) A.end();
      },
      end() {
        A.unpose();
        state.camShot = null;
        A.hud.hide('dance');
        for (const n of village.npcs) if (n.p.join) n.p.join.until = Math.min(n.p.join.until, A.now() + 0.6);
      },
    };
  }

  // ======================================================================
  // Launch Field (Product Launches): the countdown button and a rocket
  // ======================================================================
  if (outdoor.getObjectByName('landmark:pmm')) {
    const bp = local('landmark:pmm', 6.8, -2.5);
    const btn = freeNear(bp.x, bp.z, 1.0);
    const pad = local('landmark:pmm', 6.5, -8.5);
    const padSpot = freeNear(pad.x, pad.z, 1.8);
    const button = new THREE.Group();
    button.position.set(btn.x, groundAt(btn.x, btn.z), btn.z);
    {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.0, 16), new THREE.MeshStandardMaterial({ color: '#eef2f6', metalness: 0.4, roughness: 0.3 }));
      ped.position.y = 0.5;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 20), new THREE.MeshStandardMaterial({ color: '#e5484d', emissive: '#e5484d', emissiveIntensity: 0.6, roughness: 0.3 }));
      cap.position.y = 1.05;
      button.add(ped, cap);
      button.userData.cap = cap;
    }
    root.add(button);
    signpost(btn.x - 0.9, btn.z + 0.4, '🚀', 'Launch!', '#e5484d', 1.1);
    const rocket = new THREE.Group();
    {
      const white = new THREE.MeshStandardMaterial({ color: '#f4f6f8', metalness: 0.3, roughness: 0.35 });
      const red = new THREE.MeshStandardMaterial({ color: '#e5484d', roughness: 0.4 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.2, 20), white);
      body.position.y = 2.0;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 20), red);
      nose.position.y = 4.15;
      const win = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshStandardMaterial({ color: '#3d7bff', emissive: '#3d7bff', emissiveIntensity: 0.5 }));
      win.position.set(0, 2.9, 0.43);
      rocket.add(body, nose, win);
      for (let k = 0; k < 3; k++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.6), red);
        const a = (k / 3) * Math.PI * 2;
        fin.position.set(Math.sin(a) * 0.5, 0.75, Math.cos(a) * 0.5);
        fin.rotation.y = a;
        rocket.add(fin);
      }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.3, 24), new THREE.MeshStandardMaterial({ color: '#2a2f38', roughness: 0.6 }));
      base.position.set(padSpot.x, groundAt(padSpot.x, padSpot.z) + 0.15, padSpot.z);
      root.add(base);
    }
    const padY = groundAt(padSpot.x, padSpot.z) + 0.3;
    rocket.position.set(padSpot.x, padY, padSpot.z);
    root.add(rocket);
    A.colliders.push({ x: padSpot.x, z: padSpot.z, r: 1.3 }, { x: btn.x, z: btn.z, r: 0.4 });
    let flight = null;
    A.reg({
      label: 'The big red button',
      verb: 'Start the countdown',
      reach: 1.6,
      x: btn.x,
      z: btn.z,
      when: () => !flight,
      fn: () => {
        faceTo(padSpot.x, padSpot.z);
        A.pose('point', 6);
        flight = { t0: A.now(), stage: -1, vy: 0 };
        button.userData.cap.position.y = 0.99;
        sfx('click');
      },
    });
    out.push((t, dt) => {
      if (!flight) return;
      const k = t - flight.t0;
      const s = k < 3 ? Math.floor(k) : 3;
      if (s !== flight.stage) {
        flight.stage = s;
        if (s < 3) {
          A.hud.big(String(3 - s), { ms: 700 });
          sfx('beep');
        } else {
          A.hud.big('LIFT-OFF!', { color: '#ffd84a', ms: 1200 });
          sfx('beep', { hi: true });
          sfx('launch', { pos: rocket.position, range: 160 });
          sfx('boom', { pos: rocket.position, range: 120 });
          fx.confetti(v1.set(btn.x, groundAt(btn.x, btn.z) + 2, btn.z), { n: 140 });
          button.userData.cap.position.y = 1.05;
          A.stamp('launch');
        }
      }
      if (s >= 3) {
        flight.vy = Math.min(40, flight.vy + dt * 12);
        rocket.position.y += flight.vy * dt;
        rocket.rotation.z = Math.sin(t * 9) * 0.01;
        for (let i = 0; i < 4; i++) fx.spark(rocket.position.x + (Math.random() - 0.5) * 0.3, rocket.position.y, rocket.position.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 2, -6 - Math.random() * 4, (Math.random() - 0.5) * 2, { color: i % 2 ? '#ffb000' : '#ffe9a8', s: 0.6, t: 0.6, g: -1, d: 1.5 });
        if (rocket.position.y - padY < 30) for (let i = 0; i < 2; i++) fx.spark(padSpot.x + (Math.random() - 0.5) * 2, padY + 0.3, padSpot.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6, 1 + Math.random(), (Math.random() - 0.5) * 6, { color: '#9aa3ad', s: 1.6, t: 1.6, g: -0.5, d: 1.5 });
        if (k < 7) state.camShot = { pos: [state.pos.x - Math.sin(state.heading) * 4, state.pos.y + 1.6, state.pos.z - Math.cos(state.heading) * 4], look: [rocket.position.x, rocket.position.y + 2, rocket.position.z], k: 3 };
        else if (state.camShot) state.camShot = null;
        if (rocket.position.y > padY + 140 && !flight.burst) {
          flight.burst = true;
          rocket.visible = false;
          fx.burst(rocket.position, { n: 160, speed: 18, colors: ['#ff4f8b', '#ffd84a', '#3d7bff', '#ffffff'], s: 1.6, t: 2.2, g: 4, d: 1 });
          sfx('boom', { pos: rocket.position, range: 400 });
        }
        if (k > 20) {
          flight = null;
          state.camShot = null;
          rocket.visible = true;
          rocket.position.set(padSpot.x, padY, padSpot.z);
        }
      }
    });
  }

  // ======================================================================
  // The AI Lab: touch the core
  // ======================================================================
  const ai = rooms.ai;
  if (ai?.core) {
    const CORE_COLS = ['#00c2ff', '#7a4dff', '#12f0c0', '#ff4f8b', '#ffb000'];
    let ci = 0;
    let mats = null;
    let lights = null;
    let pulse = 0;
    const cx = ai.origin.x + ai.core.x;
    const cz = ai.origin.z + ai.core.z;
    const cy = ai.origin.y + 3.6;
    A.reg({
      label: 'The AI core',
      verb: 'Touch it',
      reach: 2,
      x: cx + 2.3,
      z: cz + 2.3,
      fn: () => {
        faceTo(cx, cz);
        A.pose('point', 2);
        if (!mats) {
          // take the core's own copies of its materials, so other glows don't change with it
          const { inner, rings, brain } = ai.core;
          inner.material = inner.material.clone();
          rings.forEach((r) => (r.material = r.material.clone()));
          brain.material = brain.material.clone();
          mats = { inner: inner.material, rings: rings.map((r) => r.material), brain: brain.material };
          lights = [];
          scene.traverse((o) => {
            if (!o.isLight || o.isAmbientLight || o.isHemisphereLight || o.isDirectionalLight) return;
            o.getWorldPosition(v1);
            if (Math.abs(v1.x - ai.origin.x) < ai.w / 2 && Math.abs(v1.z - ai.origin.z) < ai.d / 2) lights.push({ l: o, base: o.color.clone() });
          });
        }
        ci = (ci + 1) % CORE_COLS.length;
        const c = new THREE.Color(CORE_COLS[ci]);
        const c2 = new THREE.Color(CORE_COLS[(ci + 2) % CORE_COLS.length]);
        mats.inner.color.copy(c2);
        mats.inner.emissive?.copy(c2);
        mats.brain.color.copy(c);
        mats.rings.forEach((m, k) => {
          m.color.copy(k === 1 ? c2 : c);
          m.emissive?.copy(k === 1 ? c2 : c);
        });
        for (const { l, base } of lights) l.color.copy(base).lerp(c, 0.65);
        pulse = 1;
        sfx('project');
        fx.burst(v1.set(cx, cy, cz), { n: 90, speed: 7, colors: [CORE_COLS[ci], CORE_COLS[(ci + 2) % CORE_COLS.length], '#ffffff'], s: 0.4, t: 1.4, g: 0, d: 1.6 });
        A.stamp('core');
        ui.toast(`<b>🧠 The core answers.</b> The whole lab turns ${['cyan', 'violet', 'mint', 'pink', 'amber'][ci]}.`, 2200, { quiet: true });
      },
    }, ai.interactables);
    out.push((t, dt) => {
      if (pulse <= 0) return;
      pulse = Math.max(0, pulse - dt * 0.9);
      ai.core.inner.scale.setScalar(1 + pulse * 0.8);
      ai.core.brain.scale.setScalar(1 + pulse * 0.25);
    });
  }

  // ======================================================================
  // The Hall of Fame: lift the trophy
  // ======================================================================
  const hall = rooms.awards || rooms.hall;
  if (hall?.hero) {
    const H = hall.hero;
    const tx = hall.origin.x + H.x;
    const tz = hall.origin.z + H.z;
    const home = H.trophy.position.clone();
    const homeScale = H.trophy.scale.clone();
    let lift = null;
    A.reg({
      label: 'The statement trophy',
      verb: 'Lift it',
      reach: 2,
      x: tx,
      z: tz - 1.5,
      when: () => !lift,
      fn: () => {
        faceTo(tx, tz);
        state.heading += Math.PI; // turn to the room, trophy overhead
        lift = { t0: A.now() };
        A.pose('lift', 5);
        sfx('trophy');
        setTimeout(() => sfx('cheer'), 500);
        fx.rainConfetti(v1.set(state.pos.x, hall.origin.y + 2, state.pos.z), { n: 220, w: 9, h: 4 });
        const now = A.now();
        for (const n of hall.npcs || []) n.p.react = { type: 'wave', t0: now + Math.random() * 0.4 };
        A.stamp('trophy');
        ui.toast('<b>🏆 The Hall goes wild.</b> For the work, and for the team.', 2600, { quiet: true });
      },
    }, hall.interactables);
    out.push((t) => {
      if (!lift) return;
      const k = t - lift.t0;
      const parent = H.trophy.parent;
      // up over your head, then back to its plinth
      v1.set(state.pos.x, state.pos.y + 2.05 + Math.sin(k * 4) * 0.05, state.pos.z);
      parent.worldToLocal(v1);
      const u = k < 0.6 ? k / 0.6 : k > 4.4 ? Math.max(0, 1 - (k - 4.4) / 0.6) : 1;
      const e = u * u * (3 - 2 * u);
      H.trophy.position.lerpVectors(home, v1, e);
      // it's a 2.7 m statement piece: held overhead, it shrinks to something a person can lift
      H.trophy.scale.copy(homeScale).multiplyScalar(1 - 0.6 * e);
      if (k > 5) {
        H.trophy.position.copy(home);
        H.trophy.scale.copy(homeScale);
        lift = null;
      }
    });
  }

  // ======================================================================
  // Mentorship: a mentor's advice, in Vibhor's own words
  // ======================================================================
  if (outdoor.getObjectByName('landmark:mentorship')) {
    const ap = local('landmark:mentorship', 6.2, 3.8);
    const spot = freeNear(ap.x, ap.z, 1.2);
    signpost(spot.x, spot.z, '💬', 'Ask a mentor', '#f2a516', 1.25);
    const L = about.leadership;
    let tip = -1;
    function showTip() {
      tip = (tip + 1) % L.items.length;
      const it = L.items[tip];
      A.pose('think', 3);
      A.stamp('advice');
      A.card.open(`
        <p class="eyebrow">💬 ${A.esc(L.label)} · tip ${tip + 1} of ${L.items.length}</p>
        <h3>${A.esc(it.title)}</h3>
        <p>${A.esc(it.body)}</p>
        <p class="act-card__meta">${A.esc(L.intro)}</p>
        <div class="act-card__row"><button class="btn" data-a="next">Another tip</button><button class="btn btn--ghost" data-a="book">Book a session</button></div>`, {
        color: '#f2a516',
        onClick: (a) => {
          // "Another tip" keeps the card open and turns to the next one
          if (a === 'next') showTip();
          else if (a === 'book') {
            A.card.close();
            ui.openWeb('https://adplist.org/mentors/vibhor-mathur', 'Mentorship on ADPList');
          }
        },
      });
    }
    A.reg({ label: 'Ask a mentor for advice', verb: 'Get a tip', reach: 1.8, x: spot.x, z: spot.z + 0.6, fn: showTip });
  }

  // a camera flash over the screen
  A.flash = () => {
    const f = document.getElementById('photo-flash');
    f.classList.remove('is-on');
    void f.offsetWidth;
    f.classList.add('is-on');
  };

  return {
    update(t, dt) {
      for (const f of out) f(t, dt);
    },
    onKey(k) {
      for (const f of keys) if (f(k)) return true;
      return false;
    },
    afterRender() {
      for (const f of after) f();
    },
  };
}

function stripes() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 20;
  const g = c.getContext('2d');
  for (let k = 0; k < 8; k++) {
    g.fillStyle = k % 2 ? '#ffffff' : '#16181c';
    g.beginPath();
    g.moveTo(k * 16, 0);
    g.lineTo(k * 16 + 16, 0);
    g.lineTo(k * 16 + 8, 20);
    g.lineTo(k * 16 - 8, 20);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
