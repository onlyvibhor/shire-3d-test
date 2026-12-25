// The high streets of the Pink City island (?look=pink only).
// In three of the wedges between the departments, an avenue runs out from the ring road to the boulevard:
// through a great cusped gate, between terraced rose-stone houses that climb away from the street in three
// rows to the skyline, under arched bridges, round a plaza with a fountain and an observatory dial.
import * as THREE from 'three';
import { BOARDS } from './areas.js';
import { signMat } from './skyway.js';
import { groundAt, rng } from './world.js';
import { Buckets, strip } from './city.js';
import { roseMats, roseBlock, archBridge, roseGate, rosePart, roseBox } from './rose.js';
import { artGeo, artKitMat } from './cityart.js';

const keep = (m) => ((m.userData.looked = true), m);

// tall painted banners, all on one sheet: his name, his work and what it did (the words are in areas.js)
function bannerSheet() {
  const c = document.createElement('canvas');
  c.width = 256 * BOARDS.length;
  c.height = 512;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  BOARDS.forEach(({ lines }, i) => {
    const [bg, fg] = [['#7d1f2c', '#ffe2a0'], ['#23584a', '#fff0cf'], ['#f3e2c4', '#8a2433'], ['#26334f', '#ffd27a']][i % 4];
    const x = i * 256;
    g.fillStyle = bg;
    g.fillRect(x, 0, 256, 512);
    g.strokeStyle = fg;
    g.lineWidth = 5;
    g.strokeRect(x + 12, 12, 232, 488);
    g.fillStyle = fg;
    lines.forEach((s, k) => {
      let size = 84;
      do g.font = `800 ${size}px system-ui, sans-serif`;
      while (g.measureText(s).width > 196 && (size -= 3) > 20);
      g.fillText(s, x + 128, 118 + k * 138);
    });
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return keep(new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.4, roughness: 0.85 }));
}

// streets: [{ a, r0, r1, half, neon }] - the ones marked `neon` are the high streets
export function buildAvenues(scene, { streets, ok, colliders, lite = false }) {
  const rand = rng(2077);
  const m = roseMats();
  const B = new Buckets();
  const footprints = [];
  const boards = [];
  const banners = bannerSheet();
  const spin = [];
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const at = (a, r, lat) => [Math.cos(a) * r - Math.sin(a) * lat, Math.sin(a) * r + Math.cos(a) * lat];
  const frameAt = (x, y, z, yaw) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(1, 1, 1));
  // named for whose board stands at the gate (the same order as citywork.js puts them up in)
  const NAMES = ['The Razorpay years', 'The Grofers years', 'Vibhor Mathur Plaza'];
  const TURN = Math.PI * 2;
  const high = streets.filter((t) => t.neon);
  const order = high.slice().sort((p, r) => ((p.a + TURN) % TURN) - ((r.a + TURN) % TURN));
  const districts = [];
  for (const s of high) {
    const { a, r0, r1, half } = s;
    const name = NAMES[order.indexOf(s) % NAMES.length];
    districts.push({ x: Math.cos(a) * ((r0 + r1) / 2), z: Math.sin(a) * ((r0 + r1) / 2), r: (r1 - r0) / 2 + 12, name });
    const road = half - 1.2;
    const S = (mat, u0, u1, o0, o1, lift) => {
      const [x0, z0] = at(a, u0, 0);
      const [x1, z1] = at(a, u1, 0);
      strip(B, mat, x0, z0, x1, z1, o0, o1, lift);
    };
    // asphalt, white lines, black and white kerbs, stone footways out to the shop doors
    S(m.asphalt, r0, r1, -road, road, 0.08);
    for (const e of [-1, 1]) {
      S(m.paving, r0 + 6, r1 - 2, e < 0 ? -half - 1.7 : road, e < 0 ? -road : half + 1.7, 0.12);
      S(m.line, r0, r1, e * (road - 0.32) - 0.06, e * (road - 0.32) + 0.06, 0.11);
      let k = 0;
      for (let r = r0 + 6; r < r1 - 2; r += 1.3) {
        const [x, z] = at(a, r + 0.65, e * (road + 0.12));
        const g = new THREE.BoxGeometry(1.3, 0.34, 0.26);
        g.rotateY(-a);
        g.translate(x, groundAt(x, z) + 0.12, z);
        B.put(k++ % 2 ? m.kerbDark : m.kerbLight, g);
      }
    }
    for (let r = r0 + 2; r < r1 - 2; r += 4) S(m.line, r, r + 2, -0.07, 0.07, 0.11);
    // the gate at the mouth
    {
      const [x, z] = at(a, r0 + 4, 0);
      const W = roseGate(B, frameAt(x, groundAt(x, z), z, -a + Math.PI / 2), half, signMat(name.toUpperCase(), '#ffd27a', 1.8));
      footprints.push({ x, z, rad: 2 });
      for (const e of [-1, 1]) {
        const [cx, cz] = at(a, r0 + 4, e * (W / 2 - 0.6));
        colliders.push({ x: cx, z: cz, r: 0.9 });
      }
    }
    // the plaza halfway along, a roundabout: a fountain with an observatory dial over it
    const rc = (r0 + r1) / 2;
    const RP = 14;
    {
      const [x, z] = at(a, rc, 0);
      const y = groundAt(x, z);
      for (const [R0, R1, mat, lift] of [[0, RP, m.asphalt, 0.13], [RP, RP + 4, m.paving, 0.1], [RP - 0.3, RP, m.kerbLight, 0.16], [5.6, 5.76, m.line, 0.16]]) {
        const ring = new THREE.RingGeometry(R0, R1, 48, 1);
        ring.rotateX(-Math.PI / 2);
        ring.translate(x, y + lift, z);
        B.put(mat, ring);
      }
      const F = frameAt(x, y, z, 0);
      const cyl = (mat, rt, rb, h, yy, n = 24) => {
        const g = new THREE.CylinderGeometry(rt, rb, h, n);
        g.translate(0, yy + h / 2, 0);
        B.put(mat, g, F);
      };
      cyl(m.stone, 4.5, 4.7, 0.5, 0);
      cyl(m.pale, 4, 3.7, 0.75, 0.5);
      cyl(m.water, 3.66, 3.66, 0.06, 1.24);
      cyl(m.stone, 0.8, 1.1, 2.3, 0.6, 12);
      cyl(m.pale, 1.7, 0.7, 0.4, 2.6, 16);
      cyl(m.patina, 0.22, 0.34, 1.6, 3, 10);
      for (let i = 0; i < 8; i++) {
        const an = (i / 8) * TURN;
        rosePart(B, i % 2 ? 'bougain' : 'pot', Math.cos(an) * 4.25, 0.5, Math.sin(an) * 4.25, Math.PI / 2 - an, 0.8, F);
      }
      if (artGeo('dial')) {
        const g = new THREE.Mesh(artGeo('dial'), artKitMat('dial'));
        g.name = 'sky-dial';
        g.position.set(x, y + 7.3, z);
        g.castShadow = true;
        g.userData.noFit = g.userData.noSolid = true;
        scene.add(g);
        spin.push(g);
      }
      colliders.push({ x, z, r: 4.6 });
      footprints.push({ x, z, rad: RP });
      // shade trees round the edge, clear of the road
      for (let i = 0; i < 12; i++) {
        const an = a + ((i + 0.5) / 12) * TURN;
        if (Math.abs(Math.sin(an - a)) < 0.45) continue;
        const [tx, tz] = [x + Math.cos(an) * (RP + 1.6), z + Math.sin(an) * (RP + 1.6)];
        if (rosePart(B, 'tree', tx, groundAt(tx, tz) - 0.1, tz, i, 0.85 + rand() * 0.2, new THREE.Matrix4())) colliders.push({ x: tx, z: tz, r: 0.35 });
      }
    }
    // lamps down both kerbs
    for (let r = r0 + 13; r < r1 - 5; r += 14) {
      if (Math.abs(r - rc) < RP + 1) continue;
      for (const e of [-1, 1]) {
        const [x, z] = at(a, r, e * (half + 0.1));
        if (rosePart(B, 'lamp', x, groundAt(x, z), z, -a + Math.PI / 2, 0.95, new THREE.Matrix4())) colliders.push({ x, z, r: 0.42 });
      }
    }
    // the houses: rows shoulder to shoulder, each row taller than the one in front
    const ROWS = [
      { lat: half + 1.7, d: 10, H: [20, 33] },
      { lat: half + 1.7 + 14, d: 11, H: [36, 56] },
      { lat: half + 1.7 + 29, d: 12, H: [52, 88] },
      { lat: half + 1.7 + 46, d: 12, H: [38, 70] },
    ];
    const front = { 1: [], [-1]: [] };
    for (const side of [-1, 1]) {
      ROWS.forEach((row, ri) => {
        const c = side * (row.lat + row.d / 2);
        let r = r0 + (ri ? 4 : 7.5) + rand() * 2;
        while (r < r1 - 7) {
          const w = [10, 12.5, 12.5, 15][Math.floor(rand() * 4)];
          const mid = r + w / 2;
          const [x, z] = at(a, mid, c);
          // the plaza is round: the houses on it keep to its edge
          const near = Math.hypot(Math.max(0, Math.abs(mid - rc) - w / 2), Math.abs(c) - row.d / 2);
          if (near < RP + 1.5 || !ok(x, z, Math.min(w, row.d) / 2 + 0.6) || !ok(...at(a, r + 2, c), 2.5) || !ok(...at(a, r + w - 2, c), 2.5)) {
            r += 2;
            continue;
          }
          let lo = Infinity;
          let hi = -Infinity;
          for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0.5]) {
            const g = groundAt(...at(a, mid + u * w, c + v * row.d));
            lo = Math.min(lo, g);
            hi = Math.max(hi, g);
          }
          // the shops' floor sits at the street, not on the lowest corner
          const [sx, sz] = at(a, mid, c - side * row.d / 2);
          const y = ri ? hi : Math.max(groundAt(sx, sz) + 0.1, hi - 1.2);
          const giant = ri === 2 && Math.abs(mid - rc) < 9;
          let H = row.H[0] + rand() * (row.H[1] - row.H[0]);
          if (giant) H = 112 + rand() * 12;
          if (lite) H *= 0.8;
          const face = Math.atan2(Math.sin(a) * side, -Math.cos(a) * side); // towards the avenue
          const b = roseBlock(B, frameAt(x, y, z, face), w - 0.15, row.d, H, rand, { near: ri === 0 ? 2 : giant ? 1 : ri === 1 ? 1 : 0, skirt: y - lo + 1.2, landmark: giant });
          boards.push(...b.boards.map((o) => ({ ...o, district: name })));
          if (ri === 0) {
            front[side].push({ mid, w, y, H, hung: b.front });
            // a tall banner hung out over the footway
            if (rand() < 0.9) {
              const fr = frameAt(x, y, z, face);
              const bx = (rand() < 0.5 ? -1 : 1) * (w / 2 - 2.9);
              const own = rand() < 0.7; // (his work, or a painted one)
              if (b.front) {
                // (that house has a hoarding: a banner would hang in front of it)
              } else if (own) {
                for (const f of [0, Math.PI]) {
                  const p = new THREE.Vector3(bx + (f ? -0.06 : 0.06), 8.6, row.d / 2 + 1.75).applyMatrix4(fr);
                  boards.push({ x: p.x, y: p.y, z: p.z, yaw: face + Math.PI / 2 + f, w: 2, h: 3, kind: 'banner', district: name });
                }
              } else for (const f of [0, Math.PI]) {
                const g = new THREE.PlaneGeometry(1.5, 3);
                const uv = g.attributes.uv;
                for (let k = 0; k < uv.count; k++) uv.setX(k, (Math.floor(mid) % BOARDS.length + uv.getX(k)) / BOARDS.length);
                g.rotateY(Math.PI / 2 + f);
                g.translate(bx + (f ? -0.05 : 0.05), 8.6, row.d / 2 + 1.75);
                B.put(banners, g, fr);
              }
              if (!b.front) for (const yy of [7, 10.15]) roseBox(B, m.iron, 0.1, 0.1, 2.9, bx, yy, row.d / 2 + 1.4, fr);
            }
          }
          for (const u of [-1, 1]) {
            const o = u * Math.max(0, w / 2 - row.d / 2);
            const [cx, cz] = at(a, mid + o, c);
            colliders.push({ x: cx, z: cz, r: Math.min(w, row.d) / 2 - 0.2 });
          }
          footprints.push({ x, z, rad: Math.hypot(w, row.d) / 2 });
          r += w + (rand() < 0.22 ? 2.6 : 0);
        }
      });
    }
    // bridges over the avenue, from house to house, at different heights
    let last = -99;
    let n = 0;
    for (const p of front[1]) {
      const o = front[-1].find((f) => Math.abs(f.mid - p.mid) < 4.5);
      // (never across a hoarding)
      const covers = (f) => f.hung && Math.abs(f.mid - (p.mid + (o?.mid ?? p.mid)) / 2) < f.w / 2 + 2;
      if (!o || p.mid - last < 13 || front[1].some(covers) || front[-1].some(covers)) continue;
      last = p.mid;
      const mid = (p.mid + o.mid) / 2;
      const y = Math.max(p.y, o.y) + [12.4, 16, 12.4, 19.5][n % 4];
      const reach = half + 1.7 + 0.6;
      const [ax, az] = at(a, mid, reach);
      const [bx, bz] = at(a, mid, -reach);
      archBridge(B, ax, az, bx, bz, y, 3, rand, { copper: n % 3 === 1, covered: n % 2 === 1 });
      n++;
    }
  }
  const group = B.build(scene, 'city-avenues');
  group.traverse((o) => {
    if (o.isMesh && (o.material.toneMapped === false || o.material.transparent)) o.castShadow = false;
  });
  return {
    footprints,
    districts,
    boards,
    update(t) {
      for (const g of spin) g.rotation.y = t * 0.25;
    },
  };
}
