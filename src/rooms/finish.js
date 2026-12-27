// (Pink City island) the finish on the four buildings: their plain walls dressed with the Blender-made
// art (src/cityart.js), carved dados, cornices, ceilings and calmer light. The rooms themselves are
// built in their own files; walls are marked by the kit. Without the art, the plain rooms stay.
import * as THREE from 'three';
import { art, artReady, hasArt, tileUV } from '../cityart.js';
import { mesh, solid, glow } from '../materials.js';

// light for the pink look, whose brighter tone mapping burned pale floors out (see INDOOR in main.js)
export const INDOOR_PINK = {
  ai: { bg: '#060b16', hemi: ['#cfe9ff', '#2c3a68', 1.35], sun: ['#e6f4ff', 1.15], exp: 1.0, bloom: [0.18, 1.25], env: 0.7 },
  home: { bg: '#f4e9db', hemi: ['#fff1de', '#d9a98c', 0.95], sun: ['#ffe0b8', 1.35], exp: 0.92, bloom: [0.1, 1.05], env: 0.45 },
  fun: { bg: '#120a1c', hemi: ['#ffd9f0', '#4a2c58', 1.25], sun: ['#ffd7a8', 1.4], exp: 1.02, bloom: [0.22, 1.0], env: 0.6 },
  awards: { bg: '#121119', hemi: ['#ffeed4', '#4a3a4a', 0.8], sun: ['#ffe9c4', 1.0], exp: 0.98, bloom: [0.2, 1.0], env: 0.8 },
};

const STYLE = {
  ai: { wall: ['panel', { color: '#93a6d8', emissive: '#19b9ff', emissiveIntensity: 0.55 }], part: ['panel', { color: '#a9bdf0', emissive: '#19b9ff', emissiveIntensity: 0.55 }] },
  fun: { wall: ['panel', { color: '#a87bd0', emissive: '#ff5aa0', emissiveIntensity: 0.5 }], part: ['panel', { color: '#bd8be6', emissive: '#ff9f3c', emissiveIntensity: 0.5 }] },
  home: { wall: ['buti', { color: '#f7e2c8', emissiveIntensity: 0.12 }], part: ['buti', { color: '#ee9f88', emissiveIntensity: 0.2 }], dado: [1.15, '#fff1e2'], cornice: [4.62, 0.6], beams: ['#7a4a2c', 2.6, 0.26, 0.3] },
  awards: { wall: ['buti', { color: '#5a3c58', emissiveIntensity: 0.55 }], part: ['buti', { color: '#6b4666', emissiveIntensity: 0.55 }], dado: [1.35, '#c9a6a8'], cornice: [6.55, 0.95], beams: ['#3a2a38', 3.4, 0.34, 0.42, true], floor: '#8b7770' },
};

// the open city's own (it alone loads these tiles): the lab wired like a tower, a frescoed home, films behind
// timber and moss, and the awards in a hall of mirrors
const CITY = {
  ai: { ...STYLE.ai, wall: ['cyber', { color: '#c9d4ff', emissiveIntensity: 0.9 }], part: ['cyber', { color: '#e2d4ff', emissiveIntensity: 0.9 }] },
  fun: { ...STYLE.fun, wall: ['slats', { color: '#ffffff', emissiveIntensity: 0.8 }], part: ['slats', { color: '#ffe9d8', emissiveIntensity: 0.8 }] },
  home: { ...STYLE.home, wall: ['fresco', { color: '#fff6ea' }], part: ['fresco', { color: '#ffe2d8' }], dado: null, cornice: null, tall: true },
  awards: { ...STYLE.awards, wall: ['sheesh', { color: '#c9b4ac', emissiveIntensity: 1.2 }], part: ['sheesh', { color: '#d8beb0', emissiveIntensity: 1.2 }] },
};

// lay a tile on a wall's geometry, in metres
function lay(o, mat, slot = null, tall = 0) {
  const size = mat.userData.tile || (mat.userData.size && { w: mat.userData.size[0], h: mat.userData.size[1] });
  if (size) {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (o.geometry.index === null) for (const gr of o.geometry.groups) if (!g.groups.length) g.addGroup(gr.start, gr.count, gr.materialIndex);
    tileUV(g, { type: 'any', parameters: {} }, { w: size.w, h: size.h });
    // (a painted wall is one picture from the floor to the ceiling)
    const w = o.userData.wall;
    if (tall && w) {
      const uv = g.attributes.uv;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) uv.setY(i, Math.min(0.999, Math.max(0.001, (p.getY(i) + (w.mid || 0)) / tall)));
    }
    o.geometry = g;
  }
  if (slot === null) o.material = mat;
  else o.material = o.material.map((m, i) => (i === slot ? mat : m));
}

export function finishRoom(room) {
  const S = hasArt('sheesh') && hasArt('fresco') && hasArt('slats') && hasArt('cyber') ? CITY[room.id] : STYLE[room.id];
  if (!S || !artReady()) return;
  const g = room.group;
  const mk = ([tile, props]) => {
    const m = art(tile, { roughness: 0.9, ...props });
    if (props.emissive) m.emissive.set(props.emissive);
    if (props.emissiveIntensity) m.emissiveIntensity = props.emissiveIntensity;
    return m;
  };
  const wall = mk(S.wall);
  const part = mk(S.part);
  const dado = S.dado && art('dado', { color: S.dado[1], envMapIntensity: 0.8 });
  const frieze = S.cornice && art('frieze', { envMapIntensity: 0.8 });
  if (frieze) frieze.emissiveIntensity = 0.35;

  // a flat strip of a tile that carries its own layout: whole bays, stretched a little to fit
  const strip = (mat, len, h, tileLen, bays) => {
    const geo = new THREE.PlaneGeometry(len, h);
    const n = Math.max(1, Math.round((len / tileLen) * bays)) / bays;
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    return m;
  };

  // on a wall's own face, but a child of the room (the merge at the end takes only the room's own)
  const place = (o, m, y, z, back = false) => {
    o.updateMatrix();
    m.position.set(0, y, z);
    if (back) m.rotation.y = Math.PI;
    m.updateMatrix();
    m.applyMatrix4(o.matrix);
    g.add(m);
  };
  for (const o of [...g.children]) {
    const w = o.userData.wall;
    if (!w) continue;
    if (w === 'head') {
      lay(o, part, 0);
      continue;
    }
    lay(o, w.shell ? wall : part, null, S.tall ? room.h : 0);
    // dados along the foot of every wall that reaches the floor
    if (dado && w.y0 < 0.1 && w.len > 0.6 && w.top > S.dado[0]) {
      const [h] = S.dado;
      for (const s of w.shell ? [1] : [1, -1]) {
        const m = strip(dado, w.len, h, 6 * (h / 1.5), 8);
        place(o, m, h / 2 - w.mid, s * (w.shell ? 0.135 : w.t / 2 + 0.012), s < 0);
      }
    }
    // the lotus band, high on the outer walls
    if (frieze && w.shell && w.y0 < 0.1) {
      const [y, h] = S.cornice;
      const m = strip(frieze, w.len, h, 6 * h, 10);
      place(o, m, y + h / 2 - w.mid, 0.05);
    }
  }

  // ceilings: beams both ways make coffers; the hall's are edged in gold
  if (S.beams) {
    const [color, step, bw, bh, gold] = S.beams;
    const beam = solid(color, { roughness: 0.75 });
    const edge = solid('#d9b77a', { metalness: 0.8, roughness: 0.35, emissive: '#6a4514', emissiveIntensity: 0.4 });
    const nx = Math.round(room.w / step);
    const nz = Math.round(room.d / step);
    for (let i = 1; i < nx; i++) {
      const x = -room.w / 2 + (i * room.w) / nx;
      g.add(mesh(new THREE.BoxGeometry(bw, bh, room.d), beam, x, room.h - bh / 2, 0, false));
      if (gold) g.add(mesh(new THREE.BoxGeometry(bw * 0.3, 0.03, room.d), edge, x, room.h - bh - 0.012, 0, false));
    }
    for (let k = 1; k < nz; k += gold ? 1 : 2) {
      const z = -room.d / 2 + (k * room.d) / nz;
      g.add(mesh(new THREE.BoxGeometry(room.w, bh * 0.8, bw), beam, 0, room.h - bh * 0.4, z, false));
      if (gold) g.add(mesh(new THREE.BoxGeometry(room.w, 0.03, bw * 0.3), edge, 0, room.h - bh * 0.8 - 0.012, z, false));
    }
  } else {
    // the lab and the playground: a sky of small lights
    const pts = [];
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) pts.push((rnd() - 0.5) * room.w, room.h - 0.15 - rnd() * 0.5, (rnd() - 0.5) * room.d);
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: room.id === 'ai' ? '#9fe6ff' : '#ffc98a', size: 0.07, transparent: true, opacity: 0.9, depthWrite: false }));
    stars.userData.dynamic = true;
    g.add(stars);
    const t = glow(room.id === 'ai' ? '#33c8ff' : '#ff9f3c', 1.3);
    for (const x of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.08, 0.06, room.d - 1), t, x * (room.w / 2 - 0.5), room.h - 0.4, 0, false));
  }
  // (a glossy floor threw every lamp back as a white blob)
  room.floor.material.roughness = Math.max(room.floor.material.roughness, 0.62);
  room.floor.material.metalness = Math.min(room.floor.material.metalness, 0.1);
  // (its varnish mirrored the lamps of the studio environment as white blobs)
  if (room.floor.material.clearcoat !== undefined) room.floor.material.clearcoat *= 0.12;
  room.floor.material.envMapIntensity = 0.35;
  if (S.floor) {
    room.floor.material.color.set(S.floor);
    room.floor.material.roughness = 0.5;
  }
  // pools of light, not floodlights
  for (const l of room.lights) l.intensity *= room.id === 'awards' ? 0.45 : room.id === 'home' ? 0.42 : 0.6;
}
