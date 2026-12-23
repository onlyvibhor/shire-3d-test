// The Pink City island's utopia (?look=pink only): old Jaipur below, glass and gold above.
// - the skyline towers that stand in the new city (city.js): carved jharokha tiers with chhatris
//   at the bottom, a glass shaft with gold fins, a sky garden and a glass crown with a crystal
// - islands floating in the sky round the island, with waterfalls, little pavilions and trees
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './world.js';
import { nicheMat, makeChhatri } from './jaipur.js';
import { makeDome } from './props.js';
import { mesh, glow, nightGlow } from './materials.js';
import { art } from './cityart.js';

const keep = (m) => ((m.userData.looked = true), m);
let M;
function mats() {
  if (M) return M;
  M = {
    sand: keep(new THREE.MeshStandardMaterial({ color: '#efb47c', roughness: 0.85, emissive: '#efb47c', emissiveIntensity: 0.12 })),
    pinkStone: keep(new THREE.MeshStandardMaterial({ color: '#e59a86', roughness: 0.85, emissive: '#e59a86', emissiveIntensity: 0.1 })),
    lime: keep(new THREE.MeshStandardMaterial({ color: '#fbf3e4', roughness: 0.8 })),
    gold: keep(new THREE.MeshPhysicalMaterial({ color: '#f2c24e', metalness: 1, roughness: 0.22, emissive: '#6a3d00', emissiveIntensity: 0.4, clearcoat: 0.6 })),
    // the towers' glass: reflective and tinted, with a soft sheen of colour; opaque so it sorts cleanly
    glass: keep(new THREE.MeshPhysicalMaterial({ color: '#a9dcf5', metalness: 0.25, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.9, iridescenceIOR: 1.4, iridescenceThicknessRange: [200, 600], envMapIntensity: 1.6, emissive: '#1b4f78', emissiveIntensity: 0.12 })),
    windows: keep(nightGlow(new THREE.MeshStandardMaterial({ color: '#fff1cf', emissive: '#ffcf7a', emissiveIntensity: 0.35 }))),
    leaf: keep(new THREE.MeshStandardMaterial({ color: '#4f9a45', roughness: 0.85 })),
    crystal: keep(new THREE.MeshPhysicalMaterial({ color: '#c9f3ff', emissive: '#7fdcff', emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.1, clearcoat: 1, flatShading: true })),
    jali: keep(nicheMat(6, 2, '#f0b47a', '#c98a56')),
  };
  nightGlow(M.crystal);
  M.jali = art('haveli', { color: '#ffe2ae' }) || M.jali;
  return M;
}

// ---------- Skyline ----------

export function makeTower(rand, h) {
  const m = mats();
  const g = new THREE.Group();
  g.name = 'utopia-tower';
  const parts = { sand: [], lime: [], gold: [], glass: [], windows: [], leaf: [] };
  const add = (k, geo, x = 0, y = 0, z = 0) => {
    geo.translate(x, y, z);
    parts[k].push(geo.index ? geo.toNonIndexed() : geo);
  };
  // plinth: a stepped octagon of sandstone with a lime cornice
  add('sand', new THREE.CylinderGeometry(6.2, 6.8, 2.4, 8), 0, 0.2, 0);
  add('lime', new THREE.CylinderGeometry(6.4, 6.4, 0.3, 8), 0, 1.55, 0);
  // the jharokha tiers: carved screens like the Hawa Mahal, each narrower than the last
  const tiers = [[5.2, 6.5], [4.4, 5], [3.6, 4]];
  let y = 1.7;
  const tierMeshes = [];
  for (const [r, th] of tiers) {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(r, r, th, 8, 1, true), m.jali);
    tier.position.y = y + th / 2;
    tier.castShadow = true;
    tierMeshes.push(tier);
    add('sand', new THREE.CylinderGeometry(r - 0.05, r - 0.05, th, 8), 0, y + th / 2, 0); // the solid core behind the screen
    add('lime', new THREE.CylinderGeometry(r + 0.35, r + 0.2, 0.35, 8), 0, y + th + 0.17, 0);
    // a band of lit windows under each cornice
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const w = new THREE.PlaneGeometry(0.7, 0.9);
      w.rotateY(a);
      add('windows', w, Math.sin(a) * (r * 0.925 + 0.02), y + th - 1.1, Math.cos(a) * (r * 0.925 + 0.02));
    }
    y += th + 0.35;
  }
  // chhatris on the corners of the lowest cornice
  const chh = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const c = makeChhatri(1.1, '#fbf3e4');
    c.position.set(Math.sin(a) * 5.1, 1.7 + 6.5 + 0.35, Math.cos(a) * 5.1);
    chh.push(c);
  }
  // the glass shaft with gold fins and lit floors
  const shaftH = h;
  const r0 = 2.7;
  add('glass', new THREE.CylinderGeometry(r0 * 0.82, r0, shaftH, 16), 0, y + shaftH / 2, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const fin = new THREE.BoxGeometry(0.16, shaftH, 0.6);
    fin.rotateY(a);
    add('gold', fin, Math.sin(a) * (r0 * 0.92), y + shaftH / 2, Math.cos(a) * (r0 * 0.92));
  }
  for (let k = 1; k < shaftH / 3.2; k++) {
    const fy = y + k * 3.2;
    const rr = r0 - (r0 * 0.18 * (fy - y)) / shaftH + 0.03;
    const ring = new THREE.TorusGeometry(rr, 0.07, 4, 24);
    ring.rotateX(Math.PI / 2);
    add(k % 3 === 0 ? 'gold' : 'windows', ring, 0, fy, 0);
  }
  y += shaftH;
  // the sky garden: a gold-rimmed terrace with trees round a glass crown
  add('sand', new THREE.CylinderGeometry(4.6, 2.4, 1.2, 16), 0, y + 0.3, 0);
  const rim = new THREE.TorusGeometry(4.6, 0.12, 5, 40);
  rim.rotateX(Math.PI / 2);
  add('gold', rim, 0, y + 0.95, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand();
    add('leaf', new THREE.ConeGeometry(0.55, 1.8 + rand() * 0.8, 7), Math.sin(a) * 3.7, y + 1.8, Math.cos(a) * 3.7);
  }
  const crown = makeDome(2.4, '#ffd27a');
  crown.position.y = y + 0.95;
  // a crystal held above the crown
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), m.crystal);
  crystal.scale.set(1, 1.9, 1);
  crystal.position.y = y + 6.4;
  const merged = new THREE.Group();
  for (const [k, list] of Object.entries(parts)) {
    if (!list.length) continue;
    const mm = new THREE.Mesh(mergeGeometries(list), m[k]);
    mm.castShadow = k !== 'windows';
    mm.receiveShadow = true;
    merged.add(mm);
  }
  g.add(merged, crown, crystal, ...tierMeshes, ...chh);
  g.userData.crystal = crystal;
  g.userData.top = y + 6.4;
  return g;
}

// ---------- Sky islands ----------

function waterfallMat() {
  return keep(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        float x = vUv.x * 9.0;
        float col = floor(x);
        float s = fract(vUv.y * 3.0 + uTime * (0.7 + h(col) * 0.6) + h(col + 7.0));
        float streak = smoothstep(0.0, 0.3, s) * (1.0 - smoothstep(0.55, 1.0, s));
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float fade = smoothstep(0.0, 0.55, vUv.y);
        vec3 c = mix(vec3(0.72, 0.9, 1.0), vec3(1.0), streak);
        gl_FragColor = vec4(c, (0.35 + streak * 0.5) * edge * fade);
      }`,
  }));
}

function makeSkyIsland(rand, size) {
  const m = mats();
  const g = new THREE.Group();
  g.name = 'sky-island';
  // the rock: a squashed, roughened ball with a flat grassy top and a long craggy underside
  const geo = new THREE.IcosahedronGeometry(size, 3);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const cols = [];
  const grass = new THREE.Color('#62a846');
  const rock = new THREE.Color('#e59a86');
  const deep = new THREE.Color('#b8707e');
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 1.3) * Math.cos(v.z * 1.1) * 0.12 + Math.sin(v.y * 2.1 + v.x) * 0.08;
    v.multiplyScalar(1 + n);
    if (v.y > 0) v.y = Math.min(v.y * 0.18, size * 0.12);
    else v.y *= 2.1 + Math.sin(v.x * 0.9 + v.z * 0.7) * 0.4;
    pos.setXYZ(i, v.x, v.y, v.z);
    const c = v.y > -0.25 ? grass : rock.clone().lerp(deep, Math.min(1, -v.y / (size * 2)));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const rockMesh = new THREE.Mesh(geo, keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })));
  rockMesh.castShadow = true;
  g.add(rockMesh);
  const topY = size * 0.1;
  // something on top: a glass pavilion, a chhatri or a grove
  const kind = Math.floor(rand() * 3);
  if (kind === 0) {
    const d = makeDome(size * 0.32, '#ffd27a');
    d.position.y = topY;
    g.add(d);
  } else if (kind === 1) {
    const c = makeChhatri(size * 0.28, '#fbf3e4');
    c.position.y = topY;
    g.add(c);
  }
  const trees = 3 + Math.floor(rand() * 5);
  for (let i = 0; i < trees; i++) {
    const a = rand() * Math.PI * 2;
    const r = size * (0.45 + rand() * 0.35);
    const tr = mesh(new THREE.ConeGeometry(size * 0.08, size * (0.3 + rand() * 0.2), 7), m.leaf, Math.cos(a) * r, topY + size * 0.15, Math.sin(a) * r);
    g.add(tr);
  }
  // a waterfall pouring off one edge, and a pool of mist below
  const wm = waterfallMat();
  const fallH = size * 5;
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.35, fallH), wm);
  const a = rand() * Math.PI * 2;
  fall.position.set(Math.cos(a) * size * 0.98, topY - fallH / 2 + 0.2, Math.sin(a) * size * 0.98);
  fall.rotation.y = -a + Math.PI / 2;
  fall.renderOrder = 3;
  g.add(fall);
  g.userData.fall = wm;
  return g;
}

function buildSkyIslands(scene) {
  const rand = rng(4242);
  const out = [];
  const spots = [
    [20, 205, 62, 11], [75, 150, 48, 7], [140, 215, 70, 13], [200, 160, 52, 8], [255, 205, 66, 10], [310, 145, 44, 6.5], [345, 230, 80, 15],
  ];
  for (const [deg, r, h, size] of spots) {
    const a = (deg * Math.PI) / 180;
    const isl = makeSkyIsland(rand, size);
    isl.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    isl.rotation.y = rand() * Math.PI * 2;
    isl.userData.noFit = true;
    isl.userData.base = h;
    isl.userData.phase = rand() * 6;
    scene.add(isl);
    out.push(isl);
  }
  return out;
}

export function buildUtopia(scene) {
  // (the skyline towers now stand in the new city's blocks: see city.js)
  const islands = buildSkyIslands(scene);
  return (t) => {
    for (const isl of islands) {
      isl.position.y = isl.userData.base + Math.sin(t * 0.25 + isl.userData.phase) * 1.2;
      isl.rotation.y += 0.0004;
      isl.userData.fall.uniforms.uTime.value = t;
    }
  };
}
