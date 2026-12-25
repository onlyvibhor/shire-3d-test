// (Pink City island) the work, out in the new city: big double-sided screens along the boulevard
// running real project screenshots, totems with the headline results on the avenues, and boards for
// the two careers and the profile at the neon districts' gates. Every screen and board is clickable
// and opens the project, the career story or the hire panel. All the words are the site's own copy.
import * as THREE from 'three';
import { OWNER, CAREERS, PROJECTS, HAMLETS } from './data.js';
import { groundAt, distToPath, QUARTERS } from './world.js';
import { onCityRoad, BR, R2 } from './city.js';
import { DARK, mesh, glow } from './materials.js';
import { metricTexture, signPlateTexture } from './type.js';
import { Buckets } from './city.js';
import { roseMats, rosePart, roseBox } from './rose.js';

const TAU = Math.PI * 2;
const B_HALF = 5.2; // the boulevard's half-width, kerb to kerb with its footways
const deg = (d) => (d * Math.PI) / 180;
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function blank() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }));
  m.userData.dynamic = true;
  return m;
}
function plane(W, H, map) {
  return new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
}

export function buildCityWork(scene, { gallery, colliders, clickables, streets = [], sky = null, road = null, boards = [] }) {
  const out = [];
  const quarters = Object.values(QUARTERS || {});
  // free ground: off every road, clear of buildings, departments and the open quarters
  const free = (x, z, r) => {
    if (onCityRoad(x, z, r + 0.6) || distToPath(x, z) < r + 2.5) return false;
    if (sky?.blocked(x, z, r + 1.5)) return false;
    if (HAMLETS.some((h) => Math.hypot(h.x - x, h.z - z) < r + 24)) return false;
    if (quarters.some((q) => Math.hypot(q.x - x, q.z - z) < r + q.flat + 2)) return false;
    for (const c of colliders) {
      if (c.box) {
        const dx = Math.max(c.box.minX - x, 0, x - c.box.maxX);
        const dz = Math.max(c.box.minZ - z, 0, z - c.box.maxZ);
        if (Math.hypot(dx, dz) < r) return false;
      } else if ((c.r || 0) >= 0.25 && Math.hypot(c.x - x, c.z - z) < r + c.r) return false;
    }
    return true;
  };
  const { patina, copper, lantern } = roseMats();
  const neonFrame = [lantern, lantern, lantern]; // lines of lamplight

  // ---- the boulevard screens: 16:9, 11 m wide, on two dark masts, facing the traffic both ways
  {
    const W = 11.2;
    const H = 6.3;
    const lift = 6.2;
    const avenueAngles = streets.filter((s) => s.avenue).map((s) => s.a);
    const sideAngles = streets.filter((s) => !s.avenue).map((s) => s.a);
    let n = 0;
    // the boulevard, then the flower road further out (its screens fall between the boulevard's)
    const RINGS = [[BR, B_HALF, 7.5], [R2, 3.2, 0]];
    for (let k = 0; k < 48; k++) {
      const [RF, HALF, off] = RINGS[k < 24 ? 0 : 1];
      const a = deg((k % 24) * 15 + off);
      if (avenueAngles.some((s) => Math.abs(angDiff(a, s)) < deg(9))) continue;
      if (sideAngles.some((s) => Math.abs(angDiff(a, s)) < deg(3.5))) continue;
      // the outer verge first, then the inner one, a little either way along the road
      let spot = null;
      for (const side of k % 2 ? [-1, 1] : [1, -1]) {
        for (const da of [0, 1.5, -1.5, 3, -3]) {
          const aa = a + deg(da);
          const rc = RF(aa) + side * (HALF + W / 2 + 1.2);
          const ca = Math.cos(aa);
          const sa = Math.sin(aa);
          const posts = [-1, 1].map((s) => [(rc + s * (W / 2 - 1.4)) * ca, (rc + s * (W / 2 - 1.4)) * sa]);
          if (!posts.every(([x, z]) => free(x, z, 1.2)) || !free(rc * ca, rc * sa, 2)) continue;
          spot = { aa, rc, posts };
          break;
        }
        if (spot) break;
      }
      if (!spot) continue;
      const { aa, rc, posts } = spot;
      const x = Math.cos(aa) * rc;
      const z = Math.sin(aa) * rc;
      const y0 = Math.max(...posts.map(([px, pz]) => groundAt(px, pz)));
      const g = new THREE.Group();
      g.name = 'city-screen';
      // (keep clear of the screens already up, so two never crowd one stretch)
      if (out.some((o) => o.type === 'screen' && Math.hypot(o.x - x, o.z - z) < 30)) continue;
      g.position.set(x, y0, z);
      g.rotation.y = -aa; // its face looks along the road
      for (const s of [-1, 1]) {
        const px = s * (W / 2 - 1.4);
        const low = Math.min(...posts.map(([qx, qz]) => groundAt(qx, qz))) - y0 - 1;
        const tall = lift + H / 2 - low;
        g.add(mesh(new THREE.BoxGeometry(0.5, tall, 0.5), patina, px, low + tall / 2, 0));
        g.add(mesh(new THREE.BoxGeometry(0.08, tall - 1, 0.52), neonFrame[n % 3], px + s * 0.22, low + tall / 2, 0, false));
      }
      g.add(mesh(new THREE.BoxGeometry(W + 0.5, H + 0.5, 0.36), copper, 0, lift + H / 2, 0));
      const edge = mesh(new THREE.BoxGeometry(W + 0.7, 0.14, 0.4), neonFrame[n % 3], 0, lift + H + 0.3, 0, false);
      g.add(edge);
      const faces = [];
      for (const [zz, ry] of [[0.19, 0], [-0.19, Math.PI]]) {
        const img = blank();
        img.scale.set(W, H, 1);
        img.position.set(0, lift + H / 2, zz);
        img.rotation.y = ry;
        const plate = blank();
        plate.scale.set(5, 1, 1);
        plate.position.set(ry ? W / 2 - 2.5 : -W / 2 + 2.5, lift - 0.75, zz * 1.05);
        plate.rotation.y = ry;
        g.add(img, plate);
        faces.push([img, plate]);
      }
      scene.add(g);
      g.updateMatrixWorld(true);
      // (on the Story Road, the work of the chapter you're driving through)
      const slugs = road?.chapterAt(aa)?.screens || null;
      for (const [img, plate] of faces) gallery.exhibit(img, plate, { pool: 'land', slugs, x, z });
      for (const [px, pz] of posts) colliders.push({ x: px, z: pz, r: 0.6 });
      out.push({ type: 'screen', x, z });
      n++;
    }
  }

  const put = (x, y, z, yaw, w, h) => {
    const img = blank();
    img.scale.set(w, h, 1);
    img.position.set(x, y, z);
    img.rotation.y = yaw;
    scene.add(img);
    img.updateMatrixWorld(true);
    return img;
  };
  const F = new Buckets(); // their frames, all together
  const mats = roseMats();
  const framed = (x, y, z, yaw) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);

  // ---- hoardings on the houses: across the fronts, up on the roofs, hung out over the footways
  for (const b of boards) {
    const fr = framed(b.x, b.y, b.z, b.yaw);
    if (b.kind === 'banner') {
      gallery.exhibit(put(b.x, b.y, b.z, b.yaw, b.w, b.h), null, { pool: 'port', x: b.x, z: b.z });
      continue;
    }
    roseBox(F, mats.iron, b.w + 0.5, b.h + 0.5, 0.2, 0, -b.h / 2 - 0.25, -0.12, fr);
    for (const s of [-1, 1]) {
      roseBox(F, mats.patina, 0.16, b.h + 0.6, 0.3, s * (b.w / 2 + 0.2), -b.h / 2 - 0.3, -0.06, fr);
      roseBox(F, mats.copper, b.w + 0.6, 0.16, 0.3, 0, s * (b.h / 2 + 0.2) - 0.08, -0.06, fr);
      if (b.kind === 'wall') roseBox(F, mats.iron, 0.16, 0.16, 0.8, s * b.w * 0.36, b.h * 0.3, -0.5, fr);
    }
    // lamps on arms over the top edge
    for (const s of [-0.34, 0, 0.34]) {
      roseBox(F, mats.iron, 0.08, 0.08, 0.9, s * b.w, b.h / 2 + 0.42, 0.35, fr);
      roseBox(F, mats.lantern, 0.5, 0.1, 0.2, s * b.w, b.h / 2 + 0.3, 0.78, fr);
    }
    const plate = blank();
    const pw = Math.min(4.6, b.w * 0.5);
    const at = new THREE.Vector3(-b.w / 2 + pw / 2, -b.h / 2 - 0.35 - pw / 10, 0.06).applyMatrix4(fr);
    plate.scale.set(pw, pw / 5, 1);
    plate.position.copy(at);
    plate.rotation.y = b.yaw;
    scene.add(plate);
    gallery.exhibit(put(b.x, b.y, b.z, b.yaw, b.w, b.h), plate, { pool: 'land', x: b.x, z: b.z });
    out.push({ type: b.kind, x: b.x, z: b.z });
  }

  // ---- bus shelters along the boulevard and poster columns on the roads further out and in
  {
    const angles = streets.map((s) => s.a);
    const RINGS = [[BR, B_HALF, 'shelter', 20], [BR, B_HALF, 'column', 20], [R2, 3.2, 'column', 26]];
    for (const [RF, HALF, type, count] of RINGS) {
      for (let k = 0; k < count; k++) {
        const tries = [0, 1.6, -1.6, 3.2, -3.2, 4.8, -4.8].flatMap((o) => (k % 2 ? [[1, o], [-1, o]] : [[-1, o], [1, o]]));
        for (const [side, o] of tries) {
          const a = ((k + (type === 'column' ? 0.5 : 0)) / count) * TAU + deg(o);
          if (angles.some((s) => Math.abs(angDiff(a, s)) < deg(4))) continue;
          const rc = RF(a) + side * (HALF + (type === 'shelter' ? 1.7 : 1.6));
          const x = Math.cos(a) * rc;
          const z = Math.sin(a) * rc;
          const r = type === 'shelter' ? 0.9 : 0.8;
          // (a shelter lies along the road: check its length)
          const ends = type === 'shelter' ? [-1.8, 1.8].map((o) => [x - Math.sin(a) * o, z + Math.cos(a) * o]) : [[x, z]];
          if (groundAt(x, z) < 0.6 || !ends.every(([ex, ez]) => free(ex, ez, r - 0.55)) || out.some((p) => p.type !== 'wall' && p.type !== 'roof' && Math.hypot(p.x - x, p.z - z) < 9)) continue;
          const y = groundAt(x, z);
          if (type === 'column') {
            // three posters round a stone drum under a little dome
            const yaw = -a + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
            const fr = framed(x, y, z, yaw);
            roseBox(F, mats.deep, 1.9, 1.1, 1.9, 0, -0.6, 0, fr);
            roseBox(F, mats.stone, 1.5, 3.1, 1.5, 0, 0.5, 0, fr);
            roseBox(F, mats.pale, 2, 0.2, 2, 0, 3.6, 0, fr);
            rosePart(F, 'cupola', 0, 3.8, 0, 0, 0.8, fr);
            for (let f = 0; f < 4; f++) {
              const n = (f * Math.PI) / 2;
              const p = new THREE.Vector3(Math.sin(n) * 0.78, 2.05, Math.cos(n) * 0.78).applyMatrix4(fr);
              gallery.exhibit(put(p.x, p.y, p.z, yaw + n, 1.7, 2.55), null, { pool: 'port', x, z });
            }
            colliders.push({ x, z, r: 1 });
          } else {
            const yaw = -a + (side > 0 ? -Math.PI / 2 : Math.PI / 2); // its open side to the road
            const fr = framed(x, y, z, yaw);
            roseBox(F, mats.paving, 5, 1.1, 2, 0, -0.98, 0, fr);
            for (const sx of [-1, 1]) for (const sz of [-1, 1]) roseBox(F, mats.patina, 0.16, 2.7, 0.16, sx * 2.2, 0.1, sz * 0.75, fr);
            roseBox(F, mats.pale, 5.2, 0.14, 2.3, 0, 2.8, 0, fr);
            roseBox(F, mats.stone, 4.6, 0.3, 1.8, 0, 2.94, 0, fr);
            for (const sx of [-1, 0, 1]) rosePart(F, sx ? 'planter' : 'bougain', sx * 1.6, 3.2, 0.7, 0, 0.9, fr);
            roseBox(F, mats.stone, 4.4, 1, 0.14, 0, 0.1, -0.8, fr);
            roseBox(F, mats.deep, 3, 0.12, 0.5, 0, 0.55, -0.45, fr);
            for (const sx of [-1, 1]) roseBox(F, mats.stone, 0.2, 0.45, 0.4, sx * 1.2, 0.1, -0.45, fr);
            // the poster case at one end, seen from both ways along the road, and one on the back wall
            roseBox(F, mats.iron, 0.14, 2.3, 1.6, 2.2, 0.35, 0, fr);
            for (const f of [1, -1]) {
              const p = new THREE.Vector3(2.2 + f * 0.09, 1.5, 0).applyMatrix4(fr);
              gallery.exhibit(put(p.x, p.y, p.z, yaw + (f * Math.PI) / 2, 1.4, 2.1), null, { pool: 'port', x, z });
            }
            for (const f of [1, -1]) {
              const p = new THREE.Vector3(-0.4, 1.95, -0.8 + f * 0.09).applyMatrix4(fr);
              gallery.exhibit(put(p.x, p.y, p.z, yaw + (f > 0 ? 0 : Math.PI), 2.6, 1.4625), null, { pool: 'land', x, z });
            }
            roseBox(F, mats.iron, 2.8, 1.64, 0.14, -0.4, 1.13, -0.8, fr);
            for (const [ex, ez] of ends) colliders.push({ x: ex, z: ez, r: 0.7 });
          }
          out.push({ type, x, z });
          break;
        }
      }
    }
  }
  F.build(scene, 'city-hoardings');

  // ---- result totems on the avenues: the number up top, that project's pictures below
  {
    const avenues = streets.filter((s) => s.avenue && !s.neon);
    // one project at a time before any repeats
    const all = OWNER.results || [];
    const results = [...all.filter((r, k) => all.findIndex((q) => q.slug === r.slug) === k), ...all.filter((r, k) => all.findIndex((q) => q.slug === r.slug) !== k)];
    let i = 0;
    for (const s of avenues) {
      for (const side of [1, -1]) {
        const res = results[i % results.length];
        if (!res || !PROJECTS[res.slug]) continue;
        let spot = null;
        for (const [t, l] of [0.55, 0.45, 0.65, 0.35, 0.75, 0.25, 0.85].flatMap((t) => [[t, 4], [t, 6.5]])) {
          const r = s.r0 + (s.r1 - s.r0) * t;
          const lat = side * ((s.half ?? 3.2) + l);
          const x = Math.cos(s.a) * r - Math.sin(s.a) * lat;
          const z = Math.sin(s.a) * r + Math.cos(s.a) * lat;
          if (free(x, z, 2.2) && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 14)) {
            spot = { x, z };
            break;
          }
        }
        if (!spot) continue;
        i++;
        const { x, z } = spot;
        if (out.some((o) => o.type !== 'result' && Math.hypot(o.x - x, o.z - z) < 14)) continue;
        const color = PROJECTS[res.slug].color || '#ff4f8b';
        const g = new THREE.Group();
        g.name = 'city-result';
        g.position.set(x, groundAt(x, z), z);
        g.rotation.y = -s.a; // faces along the avenue, both ways
        g.add(mesh(new THREE.CylinderGeometry(1.6, 1.9, 0.6, 24), DARK, 0, 0.3, 0));
        g.add(mesh(new THREE.BoxGeometry(0.7, 11, 0.7), patina, 0, 5.5, 0));
        g.add(mesh(new THREE.BoxGeometry(0.1, 10, 0.74), lantern, 0, 5.6, 0, false));
        const tex = metricTexture(res.value, res.label, '#d6246e');
        const action = { kind: 'project', slug: res.slug, label: PROJECTS[res.slug].title, verb: 'View project' };
        for (const [zz, ry] of [[0.42, 0], [-0.42, Math.PI]]) {
          const num = plane(6.4, 2.6, tex);
          num.position.set(0, 9.6, zz);
          num.rotation.y = ry;
          num.userData.action = action;
          g.add(num);
          clickables.push(num);
          const img = blank();
          img.scale.set(4.8, 2.7, 1);
          img.position.set(0, 6.2, zz);
          img.rotation.y = ry;
          g.add(img);
          g.updateMatrixWorld(true);
          gallery.exhibit(img, null, { pool: 'land', slugs: [res.slug], x, z });
        }
        g.add(mesh(new THREE.BoxGeometry(6.8, 3, 0.7), DARK, 0, 9.6, 0));
        g.add(mesh(new THREE.BoxGeometry(5.2, 3.1, 0.7), DARK, 0, 6.2, 0));
        g.add(mesh(new THREE.BoxGeometry(7, 0.12, 0.8), glow(color, 2.2), 0, 11.15, 0, false));
        scene.add(g);
        colliders.push({ x, z, r: 1.8 });
        out.push({ type: 'result', x, z, slug: res.slug });
      }
    }
  }

  // ---- the careers and the profile, on great boards at the neon districts' gates
  {
    const neon = streets.filter((s) => s.neon).sort((p, q) => ((p.a + TAU) % TAU) - ((q.a + TAU) % TAU));
    const boards = [
      CAREERS.razorpay && { title: CAREERS.razorpay.org, sub: `${CAREERS.razorpay.years} · ${CAREERS.razorpay.role}`, color: CAREERS.razorpay.color, action: { kind: 'career', id: 'razorpay', label: CAREERS.razorpay.org, verb: 'Read the story' } },
      CAREERS.grofers && { title: CAREERS.grofers.org, sub: `${CAREERS.grofers.years} · ${CAREERS.grofers.role}`, color: CAREERS.grofers.color, action: { kind: 'career', id: 'grofers', label: CAREERS.grofers.org, verb: 'Read the story' } },
      { title: OWNER.name, sub: OWNER.tagline, color: '#ff4f8b', action: { kind: 'hire', label: OWNER.name, verb: 'Work together' } },
    ].filter(Boolean);
    neon.forEach((s, k) => {
      const b = boards[k];
      if (!b) return;
      let spot = null;
      for (const t of [0.12, 0.2, 0.28, 0.36]) {
        for (const side of [1, -1]) {
          const r = s.r0 + (s.r1 - s.r0) * t;
          const lat = side * ((s.half ?? 4.6) + 6.5);
          const x = Math.cos(s.a) * r - Math.sin(s.a) * lat;
          const z = Math.sin(s.a) * r + Math.cos(s.a) * lat;
          const ex = Math.cos(s.a) * 4.5;
          const ez = Math.sin(s.a) * 4.5;
          if (free(x - ex, z - ez, 1.4) && free(x + ex, z + ez, 1.4) && free(x, z, 2.5)) {
            spot = { x, z, side };
            break;
          }
        }
        if (spot) break;
      }
      if (!spot) return;
      const { x, z, side } = spot;
      const g = new THREE.Group();
      g.name = 'city-career';
      g.position.set(x, groundAt(x, z), z);
      // set along the avenue, its face turned to the road
      g.lookAt(x - (-Math.sin(s.a)) * side * 10, g.position.y, z - Math.cos(s.a) * side * 10);
      const W = 12;
      const H = 4;
      for (const px of [-4.5, 4.5]) {
        g.add(mesh(new THREE.BoxGeometry(0.6, 9.5, 0.6), patina, px, 4.75, -0.2));
        g.add(mesh(new THREE.BoxGeometry(0.1, 9, 0.64), glow(b.color, 2.4), px, 4.75, -0.2, false));
      }
      g.add(mesh(new THREE.BoxGeometry(W + 0.5, H + 0.5, 0.3), DARK, 0, 7.4, -0.2));
      const face = plane(W, H, signPlateTexture(b.title, b.sub, b.color, { aspect: W / H }));
      face.position.set(0, 7.4, 0.2); // (in front of its posts)
      face.userData.action = b.action;
      g.add(face);
      clickables.push(face);
      g.add(mesh(new THREE.BoxGeometry(W + 0.7, 0.14, 0.4), glow(b.color, 2.4), 0, 9.75, -0.2, false));
      scene.add(g);
      for (const px of [-4.5, 4.5]) {
        const v = new THREE.Vector3(px, 0, -0.2).applyMatrix4(g.matrixWorld.copy(g.matrix.compose(g.position, g.quaternion, g.scale)));
        colliders.push({ x: v.x, z: v.z, r: 0.6 });
      }
      out.push({ type: 'board', x, z, title: b.title });
    });
  }
  return { placed: out };
}
