// Every building tells its story in chapters, one per room or exhibit. Each chapter is a stop: a
// small numbered medallion in the floor in front of what it's about. The next one you haven't
// reached breathes gently; a guide card on screen follows along. All text comes from the
// portfolio's own content.
import * as THREE from 'three';
import { AWARD_LIST } from './data.js';
import { canvasTexture } from './materials.js';
import { FONT, fit } from './type.js';
import { PINK } from './lookmode.js';

// [x, z] are in room coordinates (origin at the room's centre, the door at +z)
export const STORIES = {
  ai: {
    title: 'Inside the AI Lab',
    intro: 'How the studio turns AI into tools the whole team uses.',
    chapters: [
      { at: [0, 11.4], title: 'Three principles', line: 'Prompts are inputs. Tools are modules. Systems create consistency.' },
      { at: [-14.6, 9.0], title: 'One photo in, a library out', line: 'The image-generation lab: Founder Image Generator, Product Image Generator, Advanced Image Editor.' },
      { at: [13.4, 12.6], title: 'The T20 pipeline', line: '81 TV films and 200+ posts from one automated pipeline.' },
      { at: [-14.5, -1.6], title: 'The stack', line: 'Every tool the studio builds with, sorted by what it’s for.' },
      { at: [15.2, -2.4], title: 'The sandbox', line: 'Lenses and grades from the Cinematography Tool, and Rajasthan in Midjourney.' },
      { at: [0, -14.6], title: 'The AI films', line: 'Undying Light, Khwaab and Houseparty, on the big screen.' },
    ],
  },
  home: {
    title: 'Vibhor’s home',
    intro: 'A walk through the person behind the work.',
    chapters: [
      { at: [3.2, 10.6], title: 'Come in', line: 'Filter coffee, a sleeping cat, and the bicycle by the door.' },
      { at: [-10.2, 9.4], title: 'Game night', line: 'Nikita’s corner: Hollow Knight, then Silksong. And a mini football pitch.' },
      { at: [1, -11.6], title: 'The path', line: 'From Jaipur and an engineering degree to Grofers, then Razorpay.' },
      { at: [-13.6, -7.2], title: 'The campaign playbook', line: 'The four things every campaign has to do, each with a real example.' },
      { at: [-7.6, 1.0], title: 'Mentoring corner', line: 'Crits, workshops and one-to-one sessions on ADPList.' },
      { at: [13.2, -6.4], title: 'Recognition', line: 'The trophy cabinet: awards for the work and the team.' },
      { at: [9.6, 1.0], title: 'Write to me', line: 'The typewriter sends a message to Vibhor.' },
    ],
  },
  fun: {
    title: 'The Playground',
    intro: 'Stop motion, found objects and the art series: the work made for fun.',
    chapters: [
      { at: [1.6, 14.4], title: 'The lobby', line: 'Popcorn first. The cinema is through the arch under the neon sign.' },
      { at: [-1, 3.4], title: 'Now showing', line: 'The stop-motion films: pick one at the selector and it goes up on the big screen.' },
      { at: [9, 4.6], title: 'Modern Junkyard', line: 'The stop-motion studio: puppets that move one frame at a time.' },
      { at: [11, -8.4], title: 'Power', line: 'Found-object art: sockets, switches and wires, as courage and instinct.' },
      { at: [14.4, 15.2], title: 'The art series', line: 'Eyes, Birds, Power and All Things A, one cabinet each.' },
      { at: [-14.6, 14.8], title: 'Films & references', line: 'The films and stories that shaped the work, in the lounge.' },
    ],
  },
  awards: {
    title: 'The Hall of Fame',
    intro: `${AWARD_LIST.length} awards in 2026, for the work and for the team.`,
    chapters: [
      { at: [0, 15.6], title: 'The Golden Gallery', line: 'Every award here was won by the studio, on real briefs, in 2026.' },
      { at: [0, 3.4], title: 'For the team', line: 'ET Brand Disruption Awards, Gold: Most Disruptive Creative & Design Team.' },
      { at: [-13.4, 1], title: 'The Shorty Awards', line: 'Winner for Generative AI, Gold Honor for Financial Services, Finalist for Community Engagement.' },
      { at: [13.4, 1], title: 'Kyoorius and ET Brand Disruption', line: 'First List for Film Craft and for Use of Technology & AI; Silver for Most Disruptive B2B Campaign.' },
      { at: [0, -13.6], title: 'Trial of the Century', line: 'The animal courtroom behind six of the seven awards, on the big screen.' },
      { at: [12.6, 14.6], title: 'The nights', line: 'On stage and at the awards, framed on the photography wall.' },
    ],
  },
};

// (Pink City island) the way to the next stop: a garland of marigolds laid along the floor, round the
// walls and furniture, and a small sign floating over the stop itself
function makeTrail(g, story, color) {
  const N = 64;
  const parts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ff8a1f', emissiveIntensity: 0.45, roughness: 0.8 }), N);
  parts.frustumCulled = false;
  parts.userData.dynamic = true;
  const tones = ['#ffb21f', '#ff7a1a', '#ffd84a'].map((c) => new THREE.Color(c));
  for (let k = 0; k < N; k++) parts.setColorAt(k, tones[k % 3]);
  parts.count = 0;
  g.add(parts);
  const sign = new THREE.Group();
  const eye = new THREE.Vector3();
  const here = new THREE.Vector3();
  sign.userData.dynamic = true;
  const labels = story.chapters.map((ch, k) => {
    const tex = canvasTexture(640, 200, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = 'rgba(24,14,30,0.86)';
      c.beginPath();
      c.roundRect(6, 6, w - 12, h - 12, 44);
      c.fill();
      c.lineWidth = 6;
      c.strokeStyle = color;
      c.stroke();
      c.fillStyle = color;
      c.beginPath();
      c.arc(100, h / 2, 52, 0, Math.PI * 2);
      c.fill();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#180e1e';
      c.font = `800 62px ${FONT.display}`;
      c.fillText(String(k + 1), 100, h / 2 + 4);
      c.textAlign = 'left';
      c.fillStyle = '#ffffff';
      fit(c, ch.title, { weight: 700, size: 56, min: 28, maxW: w - 220 });
      c.fillText(ch.title, 178, h / 2 + 3);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.406), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    m.userData.dynamic = true;
    m.visible = false;
    m.onBeforeRender = (r, sc, cam) => cam.getWorldPosition(eye); // (it turns to the camera)
    sign.add(m);
    return m;
  });
  g.add(sign);
  let route = [];
  let len = 0;
  let asked = -1;
  let grown = 0;
  let target = -1;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const e = new THREE.Euler();
  return {
    update(t, dt, x, z, k, at, find) {
      if (k !== target) {
        target = k;
        grown = 0;
        asked = -1;
        labels.forEach((l, i) => (l.visible = i === k));
      }
      sign.visible = parts.visible = k >= 0;
      if (k < 0) return;
      if (t - asked > 0.7) {
        asked = t;
        const pts = find?.(x, z, at.x, at.z) || [at];
        route = [{ x, z }, ...pts];
        len = 0;
        for (let i = 1; i < route.length; i++) len += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
      }
      grown = Math.min(1, grown + dt * 0.9);
      sign.position.set(at.x, 2.25 + Math.sin(t * 1.7) * 0.05, at.z);
      sign.getWorldPosition(here);
      sign.rotation.y = Math.atan2(eye.x - here.x, eye.z - here.z);
      const near = Math.hypot(x - at.x, z - at.z);
      labels[k].material.opacity = Math.min(1, Math.max(0, (near - 1.6) / 1.2)) * grown;
      // a flower every 34 cm, starting a step ahead of your feet
      const step = Math.max(0.34, (len - 1.6) / N);
      let n = 0;
      let seg = 1;
      let done = 0;
      for (let d = 1.1; d < len - 0.45 && n < N; d += step) {
        while (seg < route.length) {
          const l = Math.hypot(route[seg].x - route[seg - 1].x, route[seg].z - route[seg - 1].z);
          if (d <= done + l || seg === route.length - 1) break;
          done += l;
          seg++;
        }
        if (seg >= route.length) break;
        const a = route[seg - 1];
        const b = route[seg];
        const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const u = Math.min(1, (d - done) / l);
        // a pulse runs along the garland towards the stop
        const wave = Math.max(0, Math.sin(d * 0.9 - t * 4)) ** 6;
        const sc = Math.min(1, Math.max(0, grown * (N * step + 2) - d)) * (0.75 + 0.55 * wave);
        const side = (n % 2 ? 1 : -1) * 0.05;
        p.set(a.x + (b.x - a.x) * u - ((b.z - a.z) / l) * side, 0.05 + wave * 0.05, a.z + (b.z - a.z) * u + ((b.x - a.x) / l) * side);
        parts.setMatrixAt(n++, m4.compose(p, q.setFromEuler(e.set(n, n * 2.1, 0)), s.set(sc, sc * 0.6, sc)));
      }
      parts.count = n;
      parts.instanceMatrix.needsUpdate = true;
    },
  };
}

const numberTex = {};
function markerTexture(n, color, dark) {
  const key = n + color + dark;
  return (numberTex[key] ||= canvasTexture(128, 128, (c, w) => {
    c.clearRect(0, 0, w, w);
    c.beginPath();
    c.arc(w / 2, w / 2, w * 0.44, 0, Math.PI * 2);
    c.fillStyle = dark ? 'rgba(20,18,16,0.55)' : 'rgba(255,250,240,0.55)';
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = color;
    c.stroke();
    c.fillStyle = color;
    c.font = `700 ${w * 0.46}px ${FONT.display}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(n), w / 2, w / 2 + 3);
  }));
}

// Add a room's story: a small numbered medallion set into the floor at each stop. Only the next
// stop you haven't seen breathes a little; the guide card on screen does the talking, so the
// floors stay clear. Returns a controller the game updates with the player's room position.
export function addStory(room, id, color, { dark = true } = {}) {
  const story = STORIES[id];
  if (!story) return null;
  const g = new THREE.Group();
  g.name = 'story';
  room.group.add(g);
  const n = story.chapters.length;
  const markers = [];
  story.chapters.forEach((ch, k) => {
    const [x, z] = ch.at;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ map: markerTexture(k + 1, color, dark), transparent: true, depthWrite: false, opacity: 0.8 }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.022, z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.38, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.021, z);
    disc.userData.dynamic = ring.userData.dynamic = true;
    g.add(disc, ring);
    markers.push({ disc, ring, x, z });
  });

  const seen = new Set();
  let current = -1;
  const trail = PINK ? makeTrail(g, story, color) : null;
  return {
    story,
    find: null, // (x, z, tx, tz) => points: the way round walls and furniture, given by main.js
    onReach: null, // (stop, x, z, all seen)
    // px, pz: the player's position in room coordinates
    update(t, px, pz, dt = 0.016) {
      for (let k = 0; k < n; k++) {
        const m = markers[k];
        if (Math.hypot(px - m.x, pz - m.z) < 1.7) {
          current = k;
          if (!seen.has(k)) {
            seen.add(k);
            this.onReach?.(k, m.x, m.z, seen.size === n);
          }
        }
      }
      let next = -1;
      for (let k = 0; k < n; k++) if (!seen.has(k)) { next = k; break; }
      trail?.update(t, dt, px, pz, next, markers[next], this.find);
      markers.forEach((m, k) => {
        const isNext = k === next;
        const pulse = Math.sin(t * 2.4) * 0.5 + 0.5;
        m.ring.scale.setScalar(isNext ? 1 + pulse * 0.25 : 1);
        m.ring.material.opacity = isNext ? 0.25 + pulse * 0.3 : 0;
        m.disc.material.opacity = seen.has(k) && !isNext ? 0.45 : 0.8;
      });
      return { title: story.title, intro: story.intro, chapters: story.chapters, current, next, seen: [...seen] };
    },
  };
}
