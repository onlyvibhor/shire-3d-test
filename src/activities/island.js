// Island-wide play: a cutting chai that puts a spring in your step, a parcel run against the clock,
// pigeons to scatter, the T-rex (outrun it, feed it a jamun, follow its footprints), kites on the
// hill, photo spots, a guestbook, time trials and something different on the island every day.
import * as THREE from 'three';
import { findSpot } from './night.js';
import { HAMLETS } from '../data.js';
import { JANTAR, ROUNDABOUT, onDrive } from '../world.js';

export function buildIsland(A) {
  const { root, fx, state, ui, sfx, dayNight, village, groundAt, PLACES, coast, ride, player, POND, BAZAAR } = A;
  const out = [];
  const v1 = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  // ---------- the day's event ----------
  const DAYS = [
    { id: 'chai', icon: '☕', name: 'Chai day', text: 'The chai stall in the bazaar pours a stronger cup today.', does: 'chai' },
    { id: 'kite', icon: '🪁', name: 'Kite day', text: 'The sky over Kite Hill is full, and the wind is up. Fly one.', does: 'kite' },
    { id: 'monsoon', icon: '🌧️', name: 'Monsoon day', text: 'Showers roll in often today. Get caught in one.', does: 'rain' },
    { id: 'parcel', icon: '📦', name: 'Parcel day', text: 'The bazaar’s couriers are short-handed. Run a parcel for them.', does: 'delivery' },
    { id: 'dance', icon: '💃', name: 'Dance day', text: 'A trend is going round Beacon Hill. Start the dance there.', does: 'dance' },
    { id: 'fireworks', icon: '🎆', name: 'Fireworks night', text: 'Fireworks over the jamun tree every so often after dark.', does: 'fireworks' },
    { id: 'jamun', icon: '🫐', name: 'Jamun season', text: 'The jamun tree is heavy with fruit. Give it a shake.', does: 'shake' },
  ];
  const d = new Date();
  const dayNo = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  const today = DAYS[(dayNo + d.getFullYear()) % DAYS.length];
  A.today = today;
  A.did = (what) => {
    if (what === today.does) A.stamp('daily');
  };
  A.extras.push(() => `<p class="pp-today"><b>${today.icon} Today: ${A.esc(today.name)}</b> ${A.esc(today.text)}${A.has('daily') ? ' ✓' : ''}</p>`);
  let told = false;
  out.push(() => {
    if (told || state.mode !== 'walk') return;
    told = true;
    setTimeout(() => ui.toast(`<b>📅 Today on the island: ${today.icon} ${A.esc(today.name)}.</b><br>${A.esc(today.text)}`, 5500, { quiet: true }), 9000);
  });
  if (today.id === 'monsoon' && A.weather) A.weather.next = A.now() + 45;
  // being out in the rain on a monsoon day
  out.push(() => {
    if (A.rain > 0.5 && A.outside()) A.did('rain');
  });

  // ---------- chai: a little speed for a while ----------
  const chai = village.interactables.find((it) => it.label === 'Chai stall');
  let boostUntil = 0;
  if (chai) {
    const text = chai.text;
    Object.assign(chai, {
      kind: 'call',
      verb: 'Have a cutting chai',
      fn: () => {
        const strong = today.id === 'chai';
        state.speed = 0;
        A.pose('coffee', 3.2);
        A.hold(A.PROPS.propCup());
        ui.toast(`${text}<br><b>☕ Chai rush:</b> you’re quicker on your feet for a bit.`, 3600, { quiet: true });
        boostUntil = A.now() + (strong ? 40 : 25);
        state.boost = strong ? 1.75 : 1.5;
        A.stamp('chai');
        A.did('chai');
        setTimeout(() => A.drop(), 3200);
      },
    });
  }
  out.push((t) => {
    if (!boostUntil) return;
    const left = boostUntil - A.now();
    if (left <= 0) {
      boostUntil = 0;
      state.boost = 1;
      A.hud.hide('chai');
      ui.toast('<b>☕ The chai’s worn off.</b>', 1600, { quiet: true });
      return;
    }
    if (!A.current()) A.hud.show(`☕ <b>Chai rush</b> · ${Math.ceil(left)} s`, 'chai');
    if (state.speed > 5 && Math.random() < 0.3) fx.spark(state.pos.x, state.pos.y + 0.2, state.pos.z, (Math.random() - 0.5), 0.6, (Math.random() - 0.5), { color: '#ffe2a8', s: 0.25, t: 0.5, g: 0, d: 2 });
    void t;
  });

  // ---------- the parcel run ----------
  const bmx = (BAZAAR.ax + BAZAAR.bx) / 2;
  const bmz = (BAZAAR.az + BAZAAR.bz) / 2;
  // on the tree side of the bazaar street
  const inward = Math.hypot(bmx, bmz);
  const counter = A.freeNear(bmx - (bmx / inward) * 5.5, bmz - (bmz / inward) * 5.5, 1.2);
  A.signpost(counter.x, counter.z, '📦', 'Parcel run', '#c9772b', 1.3);
  const depts = PLACES.filter((p) => p.angle !== undefined && !p.empty);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.32), new THREE.MeshStandardMaterial({ color: '#c9a06a', roughness: 0.9 }));
  parcel.position.set(0, 1.12, 0.42);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.31, 0.06), new THREE.MeshStandardMaterial({ color: '#8a6a3a', roughness: 0.8 }));
  parcel.add(tape);
  const dropBeacon = A.beacon('#ffb000');
  A.TRIALS.delivery = 'Fastest parcel delivery';
  A.reg({
    label: 'The parcel counter',
    verb: 'Take a parcel',
    reach: 1.8,
    x: counter.x,
    z: counter.z,
    fn: () => A.run(delivery()),
  });
  function delivery() {
    const p = depts[Math.floor(Math.random() * depts.length)];
    const tx = p.x - Math.cos(p.angle) * 10;
    const tz = p.z - Math.sin(p.angle) * 10;
    const dist = Math.hypot(tx - state.pos.x, tz - state.pos.z);
    const limit = Math.round(dist / 4.6 + 12);
    let t0 = A.now();
    return {
      name: 'delivery',
      start() {
        player.root.add(parcel);
        state.carry = true;
        dropBeacon.position.set(tx, groundAt(tx, tz), tz);
        dropBeacon.visible = true;
        sfx('stamp');
        ui.toast(`<b>📦 A parcel for ${A.esc(p.name)}.</b> ${limit} seconds. Follow the light. Run with <kbd>Shift</kbd>.`, 3200);
      },
      onKey(k) {
        if (k === 'escape') {
          A.end('drop');
          return true;
        }
        return false;
      },
      update(t) {
        const left = limit - (t - t0);
        const dd = Math.hypot(tx - state.pos.x, tz - state.pos.z);
        A.hud.show(`📦 <b>${A.esc(p.name)}</b> · ${Math.round(dd)} m · <b class="${left < 10 ? 'hot' : ''}">${Math.max(0, left).toFixed(1)} s</b>`, 'delivery');
        dropBeacon.children[1].scale.setScalar(1 + Math.sin(t * 4) * 0.1);
        if (state.indoor) return;
        if (dd < 4) {
          const secs = t - t0;
          sfx('stamp');
          sfx('cheer');
          fx.confetti(v1.set(state.pos.x, state.pos.y + 2, state.pos.z), { n: 100 });
          const rec = A.best('delivery', secs);
          ui.toast(`<b>📦 Delivered to ${A.esc(p.name)}</b> in ${A.fmt(secs)}${rec ? ' · a new record!' : ''}${A.earn ? ' · <b>+₹40</b> 🪙' : ''}`, 3200, { priority: 2, kind: 'reward' });
          A.stamp('delivery');
          A.earn?.(40);
          A.did('delivery');
          A.end('done');
          A.pose('handover', 1.2, ['cheer', 1.4]);
        } else if (left <= 0) {
          sfx('bump');
          ui.toast('<b>⏰ Too late.</b> The parcel goes back to the counter. Try again?', 2800);
          A.end('late');
        }
      },
      end() {
        player.root.remove(parcel);
        state.carry = false;
        dropBeacon.visible = false;
        A.hud.hide('delivery');
      },
    };
  }

  // ---------- pigeons ----------
  const flocks = [];
  {
    const grey = new THREE.MeshStandardMaterial({ color: '#8b8f9a', roughness: 0.8 });
    const neck = new THREE.MeshStandardMaterial({ color: '#5f7d78', roughness: 0.5, metalness: 0.2 });
    const bodyGeo = new THREE.SphereGeometry(0.11, 8, 6);
    const headGeo = new THREE.SphereGeometry(0.055, 8, 6);
    const wingGeo = new THREE.PlaneGeometry(0.2, 0.1);
    wingGeo.translate(0.1, 0, 0);
    const wingMat = new THREE.MeshStandardMaterial({ color: '#4d525e', roughness: 0.8, side: THREE.DoubleSide });
    const make = () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, grey);
      body.scale.set(0.85, 0.8, 1.35);
      body.position.y = 0.12;
      const head = new THREE.Mesh(headGeo, neck);
      head.position.set(0, 0.24, 0.12);
      const wl = new THREE.Mesh(wingGeo, wingMat);
      const wr = new THREE.Mesh(wingGeo, wingMat);
      wl.position.set(0.05, 0.16, 0);
      wr.position.set(-0.05, 0.16, 0);
      wr.rotation.y = Math.PI;
      g.add(body, head, wl, wr);
      return { g, head, wl, wr };
    };
    const spots = [
      { x: 5.5, z: -9 },
      { x: bmx + (bmx / inward) * 0.5, z: bmz + (bmz / inward) * 0.5 },
      { x: JANTAR.x - 8, z: JANTAR.z + 6 },
    ];
    for (const s of spots) {
      const c = A.freeNear(s.x, s.z, 2);
      const birds = [];
      for (let k = 0; k < (A.LITE ? 6 : 9); k++) {
        const b = make();
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 2.4;
        b.hx = c.x + Math.cos(a) * r;
        b.hz = c.z + Math.sin(a) * r;
        b.g.position.set(b.hx, groundAt(b.hx, b.hz), b.hz);
        b.g.rotation.y = Math.random() * Math.PI * 2;
        b.ph = Math.random() * 10;
        b.fly = 0;
        b.v = new THREE.Vector3();
        root.add(b.g);
        birds.push(b);
      }
      flocks.push({ x: c.x, z: c.z, birds, up: 0, shown: true });
    }
  }
  function scatter(f, why) {
    if (f.up > 0) return;
    f.up = 9 + Math.random() * 4;
    sfx('flap', { pos: v1.set(f.x, groundAt(f.x, f.z) + 1, f.z), range: 40 });
    for (const b of f.birds) {
      const a = Math.atan2(b.g.position.z - state.pos.z, b.g.position.x - state.pos.x) + (Math.random() - 0.5) * 1.2;
      b.v.set(Math.cos(a) * (3 + Math.random() * 2), 3.5 + Math.random() * 2, Math.sin(a) * (3 + Math.random() * 2));
      b.fly = 1;
    }
    if (why === 'you') A.stamp('pigeons');
  }
  A.onBell = () => {
    for (const f of flocks) if (A.near(f.x, f.z, 9)) scatter(f, 'you');
  };
  out.push((t, dt) => {
    for (const f of flocks) {
      // small birds: only drawn when you're close enough to see them
      const show = !state.indoor && A.near(f.x, f.z, f.up > 0 ? 70 : 45);
      if (show !== f.shown) {
        f.shown = show;
        for (const b of f.birds) b.g.visible = show;
      }
      if (!show) continue;
      if (f.up <= 0 && A.near(f.x, f.z, 4) && (state.speed > 4.5 || ride.active)) scatter(f, 'you');
      if (f.up > 0) f.up -= dt;
      for (const b of f.birds) {
        const g = b.g;
        if (b.fly) {
          if (f.up > 2) {
            // up and round in a loose circle
            b.v.y = Math.max(b.v.y - dt * 2, f.up > 6 ? 0.6 : 0);
            b.v.x += (-(g.position.z - f.z) * 0.3 - b.v.x * 0.2) * dt;
            b.v.z += ((g.position.x - f.x) * 0.3 - b.v.z * 0.2) * dt;
          } else {
            // glide back down to where they were
            b.v.set((b.hx - g.position.x) * 1.2, (groundAt(b.hx, b.hz) - g.position.y) * 1.4, (b.hz - g.position.z) * 1.2);
          }
          g.position.addScaledVector(b.v, dt);
          g.rotation.y = Math.atan2(b.v.x, b.v.z);
          const flap = Math.sin(t * 28 + b.ph) * 0.9;
          b.wl.rotation.z = flap;
          b.wr.rotation.z = -flap;
          if (f.up <= 0 && Math.hypot(g.position.x - b.hx, g.position.z - b.hz) < 0.15) {
            b.fly = 0;
            g.position.set(b.hx, groundAt(b.hx, b.hz), b.hz);
            b.wl.rotation.z = b.wr.rotation.z = 0;
          }
        } else {
          // pecking about
          b.head.position.y = 0.24 - Math.max(0, Math.sin(t * 3 + b.ph)) ** 8 * 0.12;
          if (Math.sin(t * 0.4 + b.ph) > 0.995) g.rotation.y += 0.05;
        }
      }
    }
  });

  // ---------- the T-rex: outrun it, feed it, follow its footprints ----------
  const C = village.creatures;
  let chasing = false;
  let lastEnd = null;
  out.push(() => {
    const R = C.state;
    if (R.state === 'chase' && !chasing) chasing = true;
    if (chasing) {
      A.hud.show(`🦖 <b>RUN!</b> Survive 20 s · <b class="${R.chaseT > 15 ? 'good' : 'hot'}">${R.chaseT.toFixed(1)} s</b>`, 'rex');
    }
    if (R.chaseEnd && R.chaseEnd !== lastEnd) {
      lastEnd = R.chaseEnd;
      chasing = false;
      A.hud.hide('rex');
      if (R.chaseEnd.result === 'escaped' && A.outside()) {
        A.stamp('rexrun');
        ui.toast(`<b>🦖 You outran the T-rex</b> after ${R.chaseEnd.time.toFixed(1)} s.`, 2600, { quiet: true });
      }
    }
    if (chasing && R.state !== 'chase' && !R.chaseEnd) {
      chasing = false;
      A.hud.hide('rex');
    }
  });
  const feedIt = A.reg({
    label: 'Feed the T-rex a jamun',
    verb: 'Toss it a jamun',
    reach: 7,
    x: 0,
    z: 0,
    when: () => A.S.jamuns > 0 && !state.indoor && C.state.state !== 'eat' && A.near(C.rex.position.x, C.rex.position.z, 8),
    fn: () => {
      A.S.jamuns--;
      A.save();
      A.pose('fling', 1);
      C.feed();
      sfx('whoosh');
      C.head.getWorldPosition(v1);
      setTimeout(() => {
        fx.pop(v1.clone().setY(v1.y + 1.2), '♥ 🫐', { color: '#ff4f8b', t: 2, rise: 2 });
        ui.toast('<b>🦖 Nom.</b> The T-rex loves jamuns. It’ll leave you alone for a while.', 3000);
      }, 500);
      A.stamp('rexfed');
      ui.refreshPassport();
    },
  });
  out.push(() => {
    feedIt.x = C.rex.position.x;
    feedIt.z = C.rex.position.z;
  });
  // footprints from the warning sign, round the edge of the woods, to a nest
  {
    const a0 = THREE.MathUtils.degToRad(150);
    const a1 = THREE.MathUtils.degToRad(206);
    const pts = [];
    for (let s = 0, a = a0; a < a1; a += 0.0145, s++) {
      const r = 104 + Math.sin(s * 0.13) * 3 + (a - a0) * 7;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (groundAt(x, z) < A.SEA_LEVEL + 1) continue;
      if (onDrive(x, z, 3)) continue; // (Pink City island) prints and nest stay off the slip roads
      pts.push({ x, z, a, s });
    }
    const geo = new THREE.CircleGeometry(0.28, 3);
    geo.rotateX(-Math.PI / 2);
    const prints = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#3b2f22', roughness: 1, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2 }), pts.length * 3);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let n = 0;
    pts.forEach((p, k) => {
      const next = pts[k + 1] || pts[k - 1];
      const dir = Math.atan2(next.x - p.x, next.z - p.z) * (pts[k + 1] ? 1 : -1);
      const side = k % 2 ? 0.45 : -0.45;
      const x = p.x + Math.cos(dir) * side;
      const z = p.z - Math.sin(dir) * side;
      // three toes
      for (const t of [-0.35, 0, 0.35]) {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), dir + t);
        tmp.set(x + Math.sin(dir + t) * 0.3, groundAt(x, z) + 0.04, z + Math.cos(dir + t) * 0.3);
        m4.compose(tmp, q, new THREE.Vector3(0.7, 1, 1.6));
        prints.setMatrixAt(n++, m4);
      }
    });
    prints.count = n;
    root.add(prints);
    const end = pts[pts.length - 1];
    const nest = new THREE.Group();
    nest.position.set(end.x, groundAt(end.x, end.z), end.z);
    const twig = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.28, 8, 20), new THREE.MeshStandardMaterial({ color: '#7a5a36', roughness: 1, flatShading: true }));
    twig.rotation.x = Math.PI / 2;
    twig.position.y = 0.2;
    nest.add(twig);
    const eggs = [];
    for (let k = 0; k < 3; k++) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), new THREE.MeshStandardMaterial({ color: ['#e9e2cf', '#d9e6c9', '#efe1d6'][k], roughness: 0.6 }));
      e.scale.y = 1.3;
      const a = (k / 3) * Math.PI * 2;
      e.position.set(Math.cos(a) * 0.35, 0.36, Math.sin(a) * 0.35);
      nest.add(e);
      eggs.push(e);
    }
    root.add(nest);
    A.colliders.push({ x: end.x, z: end.z, r: 1.2 });
    A.reg({
      label: 'A nest at the end of the footprints',
      verb: 'Look closer',
      reach: 2.6,
      x: end.x,
      z: end.z,
      fn: () => {
        A.pose('crouch', 2.5);
        sfx('rustle');
        A.stamp('tracks');
        ui.toast('<b>👣 Three big eggs in a nest of twigs.</b> One of them wobbles. Best not be here when mum gets back.', 4200);
        eggs[1].userData.wobble = A.now();
      },
    });
    out.push((t) => {
      const w = eggs[1].userData.wobble;
      eggs[1].rotation.z = Math.sin(t * 3) * 0.04 + (w && t - w < 2 ? Math.sin(t * 30) * 0.2 * (1 - (t - w) / 2) : 0);
    });
  }

  // ---------- kites on the hill ----------
  const hillA = THREE.MathUtils.degToRad(262);
  const hill = findSpot(hillA, 94, 106, A, 4, 23);
  const hillY = groundAt(hill.x, hill.z);
  A.signpost(hill.x + 1.4, hill.z + 1.4, '🪁', 'Kite Hill', '#e5484d', 1.3);
  const wind = { dir: 0, speed: 1 };
  A.wind = wind;
  const kiteCols = [['#e5484d', '#ffd84a'], ['#2f6bff', '#ffffff'], ['#12a07a', '#ffb000'], ['#7a4dff', '#ff4f8b'], ['#ff8a3d', '#2f6bff']];
  function makeKite(cols) {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.55);
    shape.lineTo(0.42, 0);
    shape.lineTo(0, -0.6);
    shape.lineTo(-0.42, 0);
    shape.closePath();
    const body = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: cols[0], side: THREE.DoubleSide, roughness: 0.6 }));
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 1.1), new THREE.MeshStandardMaterial({ color: cols[1], side: THREE.DoubleSide }));
    stripe.position.z = 0.005;
    g.add(body, stripe);
    // the tail: five bows in one mesh, waved by moving its vertices
    const pos = new Float32Array(5 * 4 * 3);
    const col = new Float32Array(5 * 4 * 3);
    const idx = [];
    const c0 = new THREE.Color(cols[0]);
    const c1 = new THREE.Color(cols[1]);
    for (let k = 0; k < 5; k++) {
      const y = -0.7 - k * 0.22;
      [[-0.07, y - 0.04], [0.07, y - 0.04], [0.07, y + 0.04], [-0.07, y + 0.04]].forEach(([x, yy], v) => {
        pos.set([x, yy, 0], (k * 4 + v) * 3);
        (k % 2 ? c1 : c0).toArray(col, (k * 4 + v) * 3);
      });
      const b = k * 4;
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    tg.setIndex(idx);
    tg.computeVertexNormals();
    const tail = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }));
    tail.frustumCulled = false;
    g.add(tail);
    g.userData.tail = tail;
    g.userData.tailX = Float32Array.from({ length: 20 }, (_, i) => pos[i * 3]);
    return g;
  }
  const strGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const strMat = new THREE.LineBasicMaterial({ color: '#f4f4f2', transparent: true, opacity: 0.55 });
  function stringLine() {
    const l = new THREE.Line(strGeo.clone(), strMat);
    l.frustumCulled = false;
    root.add(l);
    return l;
  }
  // a few kites always up over the hill, tied to stakes (more on kite day)
  const ambient = [];
  for (let k = 0; k < (today.id === 'kite' ? 9 : 4); k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const sx = hill.x + Math.cos(a) * (3 + k * 0.7);
    const sz = hill.z + Math.sin(a) * (3 + k * 0.7);
    const kite = makeKite(kiteCols[k % kiteCols.length]);
    root.add(kite);
    ambient.push({ kite, line: stringLine(), sx, sz, sy: groundAt(sx, sz) + 0.5, len: 16 + k * 3, ph: k * 1.7 });
  }
  function placeKite(kite, line, ax, ay, az, len, lift, t, ph) {
    const up = 0.45 + lift * 0.5; // the string's angle up from the ground
    const dx = Math.cos(wind.dir) * Math.cos(up);
    const dz = Math.sin(wind.dir) * Math.cos(up);
    kite.position.set(ax + dx * len + Math.sin(t * 0.9 + ph) * 0.8, ay + Math.sin(up) * len + Math.sin(t * 1.3 + ph) * 0.5, az + dz * len + Math.cos(t * 0.7 + ph) * 0.8);
    kite.lookAt(ax, ay, az);
    kite.rotateZ(Math.sin(t * 1.7 + ph) * 0.25);
    {
      const tail = kite.userData.tail;
      const p = tail.geometry.attributes.position;
      const bx = kite.userData.tailX;
      for (let i = 0; i < 5; i++) {
        const off = Math.sin(t * 4 + ph + i * 0.8) * 0.08 * (i + 1);
        for (let v = 0; v < 4; v++) p.array[(i * 4 + v) * 3] = bx[i * 4 + v] + off;
      }
      p.needsUpdate = true;
    }
    const p = line.geometry.attributes.position;
    p.setXYZ(0, ax, ay, az);
    p.setXYZ(1, kite.position.x, kite.position.y, kite.position.z);
    p.needsUpdate = true;
  }
  out.push((t) => {
    // the wind veers slowly and gusts
    wind.dir = Math.atan2(-hill.z, -hill.x) + Math.PI + Math.sin(t * 0.021) * 0.9;
    wind.speed = (today.id === 'kite' ? 1.3 : 1) * (0.55 + 0.3 * Math.sin(t * 0.07) + 0.15 * Math.max(0, Math.sin(t * 0.61)) + 0.1 * Math.sin(t * 1.9));
    if (!A.near(hill.x, hill.z, 160)) return;
    for (const k of ambient) placeKite(k.kite, k.line, k.sx, k.sy, k.sz, k.len, wind.speed * 0.8, t, k.ph);
  });
  A.reg({ label: 'Fly a kite', verb: 'Take a kite', reach: 2.6, x: hill.x, z: hill.z, fn: () => A.run(kiteGame()) });
  function kiteGame() {
    const kite = makeKite(kiteCols[Math.floor(Math.random() * kiteCols.length)]);
    const line = stringLine();
    let lift = 0.15;
    let vel = 0;
    let len = 4;
    let up = 0;
    let crashed = false;
    let tugUntil = 0;
    const hand = new THREE.Vector3();
    return {
      name: 'kite',
      start() {
        root.add(kite);
        state.speed = 0;
        state.heading = wind.dir + Math.PI / 2 - Math.PI / 2;
        A.pose('kite', Infinity);
        ui.toast('<b>🪁 Keep it up for 20 seconds.</b> Tap <kbd>E</kbd> to tug the string when it dips. Move to stop.', 3600, { quiet: true });
      },
      onKey(k) {
        if (k === 'e' || k === ' ' || k === 'enter') {
          if (crashed) {
            crashed = false;
            lift = 0.15;
            vel = 0;
            len = 4;
          } else vel += 0.22;
          tugUntil = A.now() + 0.45;
          sfx('whoosh', { gap: 0.1 });
          return true;
        }
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'escape'].includes(k)) A.end();
        return false;
      },
      update(t, dt) {
        if (A.moving()) return A.end();
        // lean back and haul on the string while tugging
        const tug = A.now() < tugUntil || A.held.has('e') || A.held.has(' ') ? 'kitetug' : 'kite';
        if (state.forcePose !== tug) A.pose(tug, Infinity);
        // face the kite (downwind is behind you: kites fly with their backs to the wind)
        state.heading = Math.atan2(Math.cos(wind.dir), Math.sin(wind.dir));
        player.parts.armR.elbow.getWorldPosition(hand);
        if (!crashed) {
          const holding = A.held.has('e') || A.held.has(' ');
          vel += (wind.speed * 0.55 - 0.42 + (holding ? 0.25 : 0)) * dt;
          vel *= Math.exp(-dt * 1.4);
          lift = THREE.MathUtils.clamp(lift + vel * dt, 0, 1);
          len = Math.min(26, len + dt * (3 + wind.speed * 3) * (lift > 0.1 ? 1 : 0.3));
          if (lift <= 0 && len > 8) {
            crashed = true;
            sfx('bump');
            A.hud.show('🪁 <b>Crashed!</b> <kbd>E</kbd> to relaunch', 'kite');
          }
          if (lift > 0.12) up += dt;
          if (up > 20) {
            A.stamp('kite');
            A.did('kite');
          }
        }
        if (crashed) {
          kite.position.lerp(tmp.set(hand.x + Math.cos(wind.dir) * len * 0.5, groundAt(hand.x, hand.z) + 0.3, hand.z + Math.sin(wind.dir) * len * 0.5), dt * 3);
          const p = line.geometry.attributes.position;
          p.setXYZ(0, hand.x, hand.y, hand.z);
          p.setXYZ(1, kite.position.x, kite.position.y, kite.position.z);
          p.needsUpdate = true;
          return;
        }
        placeKite(kite, line, hand.x, hand.y, hand.z, len, lift, t, 0);
        const arrow = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][Math.round((((wind.dir - Math.atan2(-Math.sin(state.yaw), -Math.cos(state.yaw)) + Math.PI * 4) % (Math.PI * 2)) / (Math.PI * 2)) * 8) % 8];
        A.hud.show(`🪁 <span class="ah-label">Wind ${arrow} ${'▮'.repeat(Math.max(1, Math.round(wind.speed * 4)))}</span><span class="ah-meter"><i style="--p:${lift.toFixed(3)}"></i></span><b class="${up > 20 ? 'good' : ''}">${Math.min(20, up).toFixed(1)}/20 s</b>`, 'kite');
        state.camShot = { pos: [state.pos.x - Math.cos(wind.dir) * 5 + Math.sin(wind.dir) * 2, state.pos.y + 2.2, state.pos.z - Math.sin(wind.dir) * 5 - Math.cos(wind.dir) * 2], look: [kite.position.x, kite.position.y * 0.6 + state.pos.y * 0.4, kite.position.z], k: 2.5 };
      },
      end() {
        root.remove(kite, line);
        A.unpose();
        state.camShot = null;
        A.hud.hide('kite');
        if (up > 3) ui.toast(`<b>🪁 ${up.toFixed(1)} s in the air.</b>`, 2000, { quiet: true });
      },
    };
  }

  // ---------- photo spots ----------
  const ghat = { x: POND.x + Math.cos(POND.ghat) * (POND.r + 3.5), z: POND.z + Math.sin(POND.ghat) * (POND.r + 3.5) };
  const lhPier = coast.piers.find((p) => /lighthouse/i.test(p.name)) || coast.piers[0];
  const SPOTS = [
    { id: 'tree', name: 'The jamun tree', ...A.freeNear(0, 26, 1.5) },
    { id: 'pond', name: 'The pond and the Night Lab', ...A.freeNear(ghat.x, ghat.z, 1.2) },
    { id: 'pier', name: 'Lighthouse Pier', x: lhPier.x0 - lhPier.dx * 2, z: lhPier.z0 - lhPier.dz * 2 },
    { id: 'jantar', name: 'Jantar Mantar', ...A.freeNear(JANTAR.x - JANTAR.r - 4, JANTAR.z + 3, 1.5) },
  ];
  const camTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fill();
    g.font = '72px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('📷', 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  for (const s of SPOTS) {
    s.y = groundAt(s.x, s.z);
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: camTex, depthWrite: false, toneMapped: false }));
    icon.scale.setScalar(0.7);
    icon.position.set(s.x, s.y + 2.6, s.z);
    root.add(icon);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, s.y + 0.08, s.z);
    root.add(ring);
    s.icon = icon;
    A.reg({ label: `Photo spot · ${s.name}`, verb: 'Open photo mode', reach: 1.6, x: s.x, z: s.z, fn: () => A.togglePhoto(true) });
  }
  out.push((t) => {
    for (const s of SPOTS) {
      s.icon.position.y = s.y + 2.6 + Math.sin(t * 2 + s.x) * 0.12;
      s.icon.material.opacity = A.S.shots[s.id] ? 0.45 : 1;
    }
  });
  A.onSnap = () => {
    const s = SPOTS.find((p) => A.near(p.x, p.z, 4.5));
    if (!s) return;
    if (!A.S.shots[s.id]) {
      A.S.shots[s.id] = Date.now();
      A.save();
      A.stamp('photo');
      if (SPOTS.every((p) => A.S.shots[p.id])) A.stamp('photos');
    }
  };

  // ---------- the guestbook ----------
  // (Pink City island: on the tree's deck, inside the roundabout)
  const gb = ROUNDABOUT ? A.freeNear(-1.1, 6.2, 0.4) : A.freeNear(-6.2, 6.8, 1.2);
  {
    const g = new THREE.Group();
    g.position.set(gb.x, groundAt(gb.x, gb.z), gb.z);
    g.rotation.y = Math.atan2(-gb.x, -gb.z) + Math.PI;
    const wood = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.8 });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.0, 8), wood).translateY(0.5));
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.45), wood);
    top.position.y = 1.05;
    top.rotation.x = -0.35;
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.34), new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.9 }));
    book.position.set(0, 1.09, 0.01);
    book.rotation.x = -0.35;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.35), new THREE.MeshStandardMaterial({ color: '#a8432f' }));
    spine.position.set(0, 1.1, 0.01);
    spine.rotation.x = -0.35;
    g.add(top, book, spine);
    root.add(g);
    A.colliders.push({ x: gb.x, z: gb.z, r: 0.35 });
  }
  A.reg({ label: 'The visitors’ book', verb: 'Sign it', reach: 1.6, x: gb.x + Math.sin(Math.atan2(-gb.x, -gb.z)) * 0.9, z: gb.z + Math.cos(Math.atan2(-gb.x, -gb.z)) * 0.9, fn: openBook });
  function openBook() {
    const notes = A.S.notes;
    A.card.open(`
      <p class="eyebrow">✍️ The visitors’ book</p>
      <h3>Leave a note under the jamun tree.</h3>
      <form class="gb" data-gb>
        <input name="name" maxlength="40" placeholder="Your name (optional)" autocomplete="name">
        <textarea name="msg" maxlength="280" rows="3" placeholder="What did you like on the island?" required></textarea>
        <label class="gb__send"><input type="checkbox" name="send"> Also send it to Vibhor</label>
        <p class="gb__note">Your notes stay in this book on this device. Tick the box to send a copy to Vibhor as well; it isn’t shown to other visitors.</p>
        <div class="act-card__row"><button class="btn" type="submit">Sign the book</button></div>
      </form>
      ${notes.length ? `<h4 class="jh">Your notes</h4><ul class="gb__list">${notes.slice(-5).reverse().map((n) => `<li><p>${A.esc(n.msg)}</p><em>${A.esc(n.name || 'You')} · ${new Date(n.t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}${n.sent ? ' · sent' : ''}</em></li>`).join('')}</ul>` : ''}`, { color: '#a8432f', onClose: () => state.forcePose === 'write' && A.unpose() });
    A.pose('write', Infinity);
    const f = A.card.box.querySelector('[data-gb]');
    setTimeout(() => f.msg.focus(), 50);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = f.msg.value.trim();
      if (!msg) return;
      const note = { name: f.name.value.trim(), msg, t: Date.now(), sent: false };
      if (f.send.checked && A.CONTACT?.endpoint) {
        try {
          await fetch(A.CONTACT.endpoint, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ name: note.name || 'Island visitor', email: '', intent: 'Guestbook', message: msg, website: '', page: location.href }) });
          note.sent = true;
        } catch {
          // offline: the note still goes in the book
        }
      }
      A.S.notes.push(note);
      A.save();
      A.card.close();
      A.pose('cheer', 1.4);
      sfx('stamp');
      A.stamp('guestbook');
      ui.toast(`<b>✍️ Signed.</b> ${note.sent ? 'A copy is on its way to Vibhor.' : 'It’s in the book.'} Thank you!`, 3000, { priority: 2, kind: 'success' });
    });
  }

  // ---------- time trials ----------
  A.TRIALS.tour = 'Grand tour by bike';
  A.TRIALS.lighthouse = 'Jamun tree to the top of the lighthouse';
  A.TRIALS.ferry = 'Fastest ferry crossing';
  const trialSign = A.freeNear(-5.5, 11.5, 1.4);
  A.signpost(trialSign.x, trialSign.z, '⏱️', 'Time trials', '#2f6bff', 1.4);
  const cpBeacon = A.beacon('#00d2ff');
  A.reg({
    label: 'Time trial: the grand tour by bike',
    verb: 'Ride all six corners',
    reach: 1.8,
    x: trialSign.x + 0.9,
    z: trialSign.z,
    fn: () => A.run(tour()),
  });
  A.reg({
    label: 'Time trial: race to the lighthouse',
    verb: 'Race to the top',
    reach: 1.8,
    x: trialSign.x - 0.9,
    z: trialSign.z,
    fn: () => A.run(raceLighthouse()),
  });
  function countdown(onGo) {
    let s = 3;
    const tick = () => {
      if (s > 0) {
        A.hud.big(String(s), { ms: 700 });
        sfx('beep');
        s--;
        setTimeout(tick, 800);
      } else {
        A.hud.big('GO!', { color: '#12f0c0', ms: 800 });
        sfx('beep', { hi: true });
        onGo();
      }
    };
    tick();
  }
  function tour() {
    const cps = HAMLETS.map((h) => ({ x: h.x, z: h.z, name: h.name })).concat([{ x: 0, z: 0, name: 'the jamun tree' }]);
    // start from the corner nearest your heading
    let i = 0;
    let t0 = 0;
    let going = false;
    let cancelled = false;
    return {
      name: 'tour',
      start() {
        if (!ride.active) ride.bring();
        ui.toast('<b>🚲 The grand tour.</b> Ride through all six corners of the ring, then back to the tree.', 3000, { quiet: true });
        countdown(() => {
          if (cancelled) return;
          going = true;
          t0 = A.now();
        });
      },
      onKey(k) {
        if (k === 'escape') {
          A.end();
          return true;
        }
        return false;
      },
      update(t) {
        const cp = cps[i];
        cpBeacon.visible = true;
        cpBeacon.position.set(cp.x, groundAt(cp.x, cp.z), cp.z);
        if (!going) return;
        const secs = t - t0;
        A.hud.show(`🚲 <b>Grand tour</b> · ${i}/${cps.length} · next: ${A.esc(cp.name)} · <b>${A.fmt(secs)}</b>${A.S.best.tour ? ` · best ${A.fmt(A.S.best.tour)}` : ''}`, 'trial');
        if (A.near(cp.x, cp.z, i === cps.length - 1 ? 9 : 13)) {
          sfx('collect', { n: i });
          i++;
          if (i >= cps.length) {
            const rec = A.best('tour', secs);
            sfx('cheer');
            fx.confetti(v1.set(state.pos.x, state.pos.y + 2, state.pos.z), { n: 120 });
            ui.toast(`<b>🏁 Grand tour: ${A.fmt(secs)}</b>${rec ? ' · a new record!' : ''}`, 3500, { priority: 2, kind: 'reward' });
            A.end('done');
          }
        }
      },
      end() {
        cancelled = true;
        cpBeacon.visible = false;
        A.hud.hide('trial');
      },
    };
  }
  function raceLighthouse() {
    let t0 = 0;
    let going = false;
    let cancelled = false;
    const LH = coast.lighthouse;
    return {
      name: 'race',
      start() {
        ui.toast('<b>🗼 Race to the top of the lighthouse.</b> Any way you like: run, ride, or take the ferry.', 3200, { quiet: true });
        countdown(() => {
          if (cancelled) return;
          going = true;
          t0 = A.now();
        });
        A.trialHit = (what) => {
          if (what !== 'lighthouse' || !going) return;
          const secs = A.now() - t0;
          const rec = A.best('lighthouse', secs);
          sfx('cheer');
          ui.toast(`<b>🏁 Tree to the top: ${A.fmt(secs)}</b>${rec ? ' · a new record!' : ''}`, 3500, { priority: 2, kind: 'reward' });
          going = false;
          A.trialHit = null;
          // the lighthouse view takes over as the current activity
        };
      },
      onKey(k) {
        if (k === 'escape') {
          A.end();
          return true;
        }
        return false;
      },
      update(t) {
        cpBeacon.visible = true;
        cpBeacon.position.set(LH.x, LH.y, LH.z);
        if (!going) return;
        A.hud.show(`🗼 <b>Race to the lighthouse</b> · ${Math.round(Math.hypot(LH.x - state.pos.x, LH.z - state.pos.z))} m · <b>${A.fmt(t - t0)}</b>`, 'trial');
      },
      end() {
        cancelled = true;
        // climbing the lighthouse replaces this activity; the finish is still counted
        if (!going) A.trialHit = null;
        else {
          const keep = A.trialHit;
          setTimeout(() => {
            if (A.trialHit === keep) A.trialHit = null;
          }, 100);
        }
        cpBeacon.visible = false;
        A.hud.hide('trial');
      },
    };
  }
  // the ferry crossing is timed on its own, whenever you ride it
  const ferry = { on: false, t0: 0, stop: 0 };
  out.push(() => {
    const F = coast.ferry;
    if (F.onboard && !ferry.on) {
      ferry.on = true;
      ferry.t0 = A.now();
      ferry.stop = F.stop;
    }
    if (ferry.on && F.onboard && !A.current()) A.hud.show(`⛴ <b>Crossing</b> · ${A.fmt(A.now() - ferry.t0)}${A.S.best.ferry ? ` · best ${A.fmt(A.S.best.ferry)}` : ''}`, 'ferry');
    if (ferry.on && !F.onboard) {
      ferry.on = false;
      A.hud.hide('ferry');
      if (F.stop !== ferry.stop && A.jettyAt(state.pos.x, state.pos.z)) {
        const secs = A.now() - ferry.t0;
        if (A.best('ferry', secs)) ui.toast(`<b>⛴ Fastest crossing yet:</b> ${A.fmt(secs)}`, 2600, { quiet: true });
      }
    }
  });

  // ---------- the day's event, where it needs a nudge ----------
  let fwT = 120;
  out.push((t, dt) => {
    if (today.id === 'fireworks' && A.isNight() && !state.indoor) {
      if ((fwT -= dt) <= 0) {
        fwT = 90;
        A.fireworks(6);
        if (A.near(0, 0, 90)) setTimeout(() => A.did('fireworks'), 2500);
      }
    }
  });

  return {
    update(t, dt) {
      for (const f of out) f(t, dt);
    },
  };
}
