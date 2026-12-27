// The land, the water, the sky and every road of the open city.
import * as THREE from 'three';
import { H, G, ROADS, NODES, NODE_R, NODE_Y, DISTRICTS, SEA, LAKE, RIVER, ISLE, ground, roadsAt, roadGap, riverDist, coastZ, districtAt, smooth, rng, rawHeight } from './plan.js';
import { addWall, addPost, addFloor, allPits } from './phys.js';
import { matt, metal, stone, neon, glass, tint, M, keep, frameAt, registerKit, text, sign } from './build.js';
import { canvasTexture } from '../materials.js';
import { walkOf, worldFor } from './worlds.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// the flower fields: [x, z, half width, half depth, turn, colours]
export const FIELDS = [
  [-410, -300, 60, 48, 0.35, ['#ff5f9a', '#ff9ec0', '#ffd34d']],
  [-250, -190, 42, 30, -0.3, ['#ffb52e', '#ff7a2e', '#ffe07a']],
  [625, 90, 66, 44, 0.2, ['#8d6bff', '#c69bff', '#ff7ec4']],
  [600, 262, 40, 24, -0.1, ['#ffd23e', '#fff0a0', '#ff9d3b']],
  [-590, 140, 60, 32, 0.15, ['#ff4f6d', '#ff8c5f', '#ffc2d4']],
];
export function fieldAt(x, z) {
  for (const f of FIELDS) {
    const dx = x - f[0];
    const dz = z - f[1];
    const c = Math.cos(f[4]);
    const s = Math.sin(f[4]);
    const u = dx * c - dz * s;
    const v = dx * s + dz * c;
    if (Math.abs(u) < f[2] && Math.abs(v) < f[3]) return [f, u, v];
  }
  return null;
}

const col = (c) => new THREE.Color(c);
const C = { sand: col('#f2dfb0'), grass: col('#86c063'), grass2: col('#a3cf6b'), forest: col('#4f8b4a'), hill: col('#b98a6a'), hillTop: col('#d9a98c'), bank: col('#c9b07e'), dune: col('#efc98a'), bed: col('#7fb2a8') };

export function buildLand(scene) {
  // ---------- the ground, in squares ----------
  // three pictures in one, a channel each: blades of grass, gravel with pebbles, and soft blotches
  const N = 512;
  const layer = (draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = 'rgb(128,128,128)';
    x.fillRect(0, 0, N, N);
    // (drawn again across each edge, so it repeats without a seam)
    const wrap = (px, py, m, fn) => {
      for (const ox of px < m ? [0, N] : px > N - m ? [0, -N] : [0]) for (const oy of py < m ? [0, N] : py > N - m ? [0, -N] : [0]) (x.save(), x.translate(px + ox, py + oy), fn(x), x.restore());
    };
    draw(x, wrap, rng(9));
    return x.getImageData(0, 0, N, N).data;
  };
  const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
  const blades = layer((x, wrap, r) => {
    for (let i = 0; i < 5200; i++) {
      const k = i / 5200;
      const l = 9 + r() * 20;
      const a = -Math.PI / 2 + (r() - 0.5) * 1.7;
      const v = 62 + k * 105 + r() * 50;
      wrap(r() * N, r() * N, 32, (q) => {
        q.strokeStyle = grey(v, 0.85);
        q.lineWidth = 1.2 + r() * 1.7;
        q.beginPath();
        q.moveTo(0, 0);
        q.quadraticCurveTo(Math.cos(a) * l * 0.4, Math.sin(a) * l * 0.7, Math.cos(a) * l, Math.sin(a) * l);
        q.stroke();
      });
    }
  });
  const gravel = layer((x, wrap, r) => {
    for (let i = 0; i < 9000; i++) wrap(r() * N, r() * N, 4, (q) => ((q.fillStyle = grey(95 + r() * 75, 0.5)), q.fillRect(0, 0, 1 + r() * 2.4, 1 + r() * 2.4)));
    for (let i = 0; i < 420; i++) {
      const w = 2 + r() * r() * 9;
      const h = w * (0.55 + r() * 0.4);
      const t = r() * 3.1;
      const v = 120 + r() * 70;
      wrap(r() * N, r() * N, 16, (q) => {
        q.fillStyle = grey(58, 0.45);
        q.beginPath();
        q.ellipse(1.4, 2, w, h, t, 0, 7);
        q.fill();
        q.fillStyle = grey(v);
        q.beginPath();
        q.ellipse(0, 0, w, h, t, 0, 7);
        q.fill();
        q.fillStyle = grey(v + 45, 0.7);
        q.beginPath();
        q.ellipse(-w * 0.2, -h * 0.25, w * 0.55, h * 0.45, t, 0, 7);
        q.fill();
      });
    }
    // dry cracks
    x.lineWidth = 1.1;
    for (let i = 0; i < 26; i++) {
      let a = r() * 6.3;
      const pts = [[0, 0]];
      for (let k = 0; k < 7; k++) (a += (r() - 0.5) * 1.3), pts.push([pts.at(-1)[0] + Math.cos(a) * 11, pts.at(-1)[1] + Math.sin(a) * 11]);
      wrap(r() * N, r() * N, 90, (q) => {
        q.strokeStyle = grey(66, 0.5);
        q.beginPath();
        pts.forEach((p, k) => (k ? q.lineTo(...p) : q.moveTo(...p)));
        q.stroke();
      });
    }
  });
  const blots = layer((x, wrap, r) => {
    for (let i = 0; i < 260; i++) {
      const R = 18 + r() * 62;
      const v = r() < 0.5 ? 30 : 226;
      wrap(r() * N, r() * N, 84, (q) => {
        const g = q.createRadialGradient(0, 0, 0, 0, 0, R);
        g.addColorStop(0, grey(v, 0.34));
        g.addColorStop(1, grey(v, 0));
        q.fillStyle = g;
        q.fillRect(-R, -R, R * 2, R * 2);
      });
    }
  });
  const px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N * 4; i += 4) (px[i] = blades[i]), (px[i + 1] = gravel[i]), (px[i + 2] = blots[i]), (px[i + 3] = 255);
  const detail = new THREE.DataTexture(px, N, N);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.magFilter = THREE.LinearFilter;
  detail.minFilter = THREE.LinearMipmapLinearFilter;
  detail.generateMipmaps = true;
  detail.anisotropy = 8;
  detail.needsUpdate = true;
  const mat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.detail = { value: detail };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;\nuniform sampler2D detail;\nfloat wet = 0.0;\nfloat glowLine = 0.0;').replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 base = diffuseColor.rgb;
        vec3 a = texture2D(detail, vLand / 3.1).rgb;
        vec3 b = texture2D(detail, vec2(vLand.x * 0.8 - vLand.y * 0.6, vLand.x * 0.6 + vLand.y * 0.8) / 8.3).rgb;
        float big = texture2D(detail, vLand / 61.0).b;
        float mid = texture2D(detail, vLand.yx / 19.0).b;
        // green ground grows grass, the rest is gravel; and each wears through to the other in patches
        float green = smoothstep(-0.02, 0.09, base.g - base.r);
        float patchy = smoothstep(0.455, 0.53, mid * 0.55 + big * 0.35 + b.b * 0.1);
        float lawn = mix(patchy, 1.0 - 0.7 * smoothstep(0.58, 0.68, mid * 0.6 + big * 0.4), green);
        // the edge between them is ragged: tall blades stand over the stones
        lawn = clamp(lawn + (a.r - 0.5) * 1.6 * lawn * (1.0 - lawn) * 2.0, 0.0, 1.0);
        float d = mix(a.g * 0.65 + b.g * 0.35, a.r * 0.6 + b.r * 0.4, lawn) - 0.5;
        vec3 grass = mix(vec3(0.115, 0.255, 0.05), vec3(0.36, 0.40, 0.09), smoothstep(0.38, 0.66, b.b * 0.5 + mid * 0.5));
        vec3 earth = mix(vec3(0.50, 0.30, 0.17), base, 0.55);
        vec3 ground = mix(mix(earth, base * vec3(1.1, 0.84, 0.66), green * 0.6), mix(grass, base, 0.2), lawn);
        // violet ground is the cyberpunk districts' own: dark slabs, wet in patches, a line of light in some seams
        float paved = smoothstep(0.008, 0.03, base.b - base.g);
        vec2 slab = vLand / vec2(3.2, 1.6);
        slab.x += 0.5 * mod(floor(slab.y), 2.0);
        vec2 e = min(fract(slab), 1.0 - fract(slab)) * vec2(3.2, 1.6);
        vec2 fw = max(fwidth(vLand), vec2(1e-4));
        float seam = 1.0 - smoothstep(0.02, 0.05 + fw.x + fw.y, min(e.x, e.y));
        float tone = fract(sin(dot(floor(slab), vec2(12.9898, 78.233))) * 43758.5453);
        vec3 stoneC = base * (0.62 + tone * 0.2) * (1.0 - seam * 0.5 * (1.0 - smoothstep(0.2, 1.2, fw.x + fw.y)));
        wet = paved * smoothstep(0.5, 0.62, mid * 0.6 + big * 0.4);
        ground = mix(ground, stoneC * (1.0 - wet * 0.3), paved);
        d *= 1.0 - paved * 0.7;
        vec2 w = abs(fract(vLand / 12.8) - 0.5) * 12.8;
        float run = step(0.62, fract(sin(dot(floor(vLand / 12.8 + 0.5), vec2(39.3, 11.1))) * 9137.1));
        glowLine = paved * run * (1.0 - smoothstep(0.02, 0.06 + fw.x + fw.y, min(w.x, w.y))) * (1.0 - smoothstep(0.3, 1.4, fw.x + fw.y));
        float close = 1.0 - smoothstep(30.0, 160.0, length(vViewPosition));
        diffuseColor.rgb = ground * (1.0 + d * (1.3 + close * 0.9)) * (0.78 + big * 0.26 + mid * 0.18);
      }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.16, wet);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.05, 0.75, 0.95) * glowLine * 0.9;');
  };
  mat.customProgramCacheKey = () => 'land';
  const tc = new THREE.Color();
  const shades = DISTRICTS.map((d) => [d, col(d.ground)]);
  function colour(x, z, y, slope, out) {
    const n = Math.sin(x * 0.09 + Math.sin(z * 0.07) * 2) * 0.5 + 0.5;
    out.copy(C.grass).lerp(C.grass2, n);
    const wood = Math.max(smooth(190, 110, Math.hypot(x + 690, z + 250)), smooth(-430, -540, z));
    out.lerp(C.forest, wood * 0.75);
    out.lerp(C.dune, smooth(155, 90, Math.hypot(x - 705, z + 260)));
    if (y > 9) out.lerp(C.hill, smooth(12, 26, y) * 0.8).lerp(C.hillTop, smooth(30, 46, y));
    const f = fieldAt(x, z);
    if (f) out.set('#6fae4c');
    out.lerp(C.sand, smooth(34, 22, coastZ(x) - z));
    if (Math.hypot(x - ISLE.x, z - ISLE.z) < ISLE.r + 14) out.copy(C.sand).lerp(C.grass2, smooth(52, 34, Math.hypot(x - ISLE.x, z - ISLE.z)));
    if (y < 0.3 && z < coastZ(x) - 40) out.lerp(C.bank, 0.7);
    const D = districtAt(x, z);
    if (D && y > -0.2) for (const [d, c] of shades) if (d === D) out.copy(c).multiplyScalar(0.94 + n * 0.08);
    if (y < SEA) out.lerp(C.bed, smooth(SEA, -3, y));
    out.lerp(C.hill, smooth(0.45, 0.9, slope) * 0.7);
  }
  const n = 32;
  for (let cj = 0; cj < G.nz - 1; cj += n)
    for (let ci = 0; ci < G.nx - 1; ci += n) {
      const w = Math.min(n, G.nx - 1 - ci);
      const h = Math.min(n, G.nz - 1 - cj);
      const pos = new Float32Array((w + 1) * (h + 1) * 3);
      const nor = new Float32Array(pos.length);
      const cs = new Float32Array(pos.length);
      const uv = new Float32Array((w + 1) * (h + 1) * 2);
      let k = 0;
      const at = (i, j) => H[Math.max(0, Math.min(G.nz - 1, j)) * G.nx + Math.max(0, Math.min(G.nx - 1, i))];
      for (let j = 0; j <= h; j++)
        for (let i = 0; i <= w; i++, k++) {
          const x = G.x0 + (ci + i) * G.step;
          const z = G.z0 + (cj + j) * G.step;
          const y = at(ci + i, cj + j);
          const dx = (at(ci + i + 1, cj + j) - at(ci + i - 1, cj + j)) / (2 * G.step);
          const dz = (at(ci + i, cj + j + 1) - at(ci + i, cj + j - 1)) / (2 * G.step);
          const L = Math.hypot(dx, 1, dz);
          pos.set([x, y, z], k * 3);
          nor.set([-dx / L, 1 / L, -dz / L], k * 3);
          colour(x, z, y, Math.hypot(dx, dz), tc);
          cs.set([tc.r, tc.g, tc.b], k * 3);
          uv.set([x / 9, z / 9], k * 2);
        }
      const ix = [];
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const x = G.x0 + (ci + i + 0.5) * G.step;
          const z = G.z0 + (cj + j + 0.5) * G.step;
          if (allPits.some((p) => Math.abs(x - p.x) < p.hw + G.step * 0.49 && Math.abs(z - p.z) < p.hd + G.step * 0.49)) continue; // (the paving round the rim covers the rest)
          const a = j * (w + 1) + i;
          ix.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(ix);
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      scene.add(m);
    }
  // mountains beyond the edge of the map, on three sides
  {
    const r = rng(41);
    const list = [];
    for (let i = 0; i < 54; i++) {
      const side = i % 3;
      const u = r();
      const [x, z] = side === 0 ? [-1100 + u * 2200, -760 - r() * 260] : side === 1 ? [-1060 - r() * 240, -800 + u * 1000] : [1060 + r() * 240, -800 + u * 1000];
      const g = new THREE.ConeGeometry(110 + r() * 120, 70 + r() * 130, 7, 3).toNonIndexed();
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + Math.sin(p.getX(k) * 0.05 + i) * 8);
      g.rotateY(r() * 6);
      g.translate(x, 20, z);
      g.computeVertexNormals();
      list.push(g);
    }
    const m = new THREE.Mesh(mergeGeometries(list), keep(new THREE.MeshStandardMaterial({ color: '#c98f86', roughness: 1, flatShading: true })));
    m.matrixAutoUpdate = false;
    scene.add(m);
  }

  // ---------- water ----------
  const ripple = canvasTexture(256, 256, (c, w, h) => {
    const d = c.createImageData(w, h);
    const f = (x, y) => Math.sin(((x * 3 + y) * Math.PI) / 64) + Math.sin(((x - y * 2) * Math.PI) / 64 + 1.7) * 0.8 + Math.sin(((x * 5 + y * 6) * Math.PI) / 128) * 0.7;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4;
        d.data[k] = 128 + (f(x + 1, y) - f(x - 1, y)) * 60;
        d.data[k + 1] = 128 + (f(x, y + 1) - f(x, y - 1)) * 60;
        d.data[k + 2] = 255;
        d.data[k + 3] = 255;
      }
    c.putImageData(d, 0, 0);
  });
  ripple.colorSpace = THREE.NoColorSpace;
  ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping;
  ripple.repeat.set(170, 130);
  const wm = keep(new THREE.MeshStandardMaterial({ color: '#2fa6bd', roughness: 0.16, metalness: 0.15, normalMap: ripple, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.1 }));
  // (none of it inside the baoris: they go down below the sea's level)
  const wet = new THREE.Shape([[-2100, -1600], [2100, -1600], [2100, 1600], [-2100, 1600]].map(([x, z]) => new THREE.Vector2(x, z)));
  for (const p of allPits) wet.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(p.x + a * p.hw, -p.z + b * p.hd))));
  const wg = new THREE.ShapeGeometry(wet);
  const wuv = wg.attributes.uv;
  for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wuv.getX(i) / 4200, wuv.getY(i) / 3200);
  const water = new THREE.Mesh(wg, wm);
  water.rotation.x = -Math.PI / 2;
  water.position.y = SEA;
  water.receiveShadow = false;
  scene.add(water);
  return {
    water: wm,
    update(t) {
      ripple.offset.set(t * 0.012, t * 0.009);
    },
  };
}

// ---------- the sky: a gradient, a sun or moon, stars, slow clouds ----------
export function buildSky(scene) {
  const u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, disc: { value: new THREE.Color() }, night: { value: 0 }, t: { value: 0 } };
  const m = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sun, disc; uniform float night, t;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.0);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.16, y)); c = mix(c, top, smoothstep(0.12, 0.75, y));
        float s = max(dot(v, sun), 0.0);
        c += disc * (smoothstep(0.9993, 0.9997, s) + pow(s, 60.0) * 0.16 + pow(s, 6.0) * 0.12);
        if (v.y > 0.02) {
          vec2 p = v.xz / (v.y + 0.12) * 1.3 + t * 0.004;
          float k = n(p) * 0.55 + n(p * 2.3) * 0.3 + n(p * 5.1) * 0.15;
          c = mix(c, mix(vec3(1.0), low, 0.35), smoothstep(0.55, 0.85, k) * smoothstep(0.02, 0.2, v.y) * (0.6 - night * 0.5));
          // (a hash without a sine: that one falls into rows on some cards)
          vec2 q = v.xz / (v.y + 0.4) * 90.0; vec2 g = floor(q);
          vec3 a = fract(vec3(g.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); vec3 w = fract((a.xxy + a.yzz) * a.zyx);
          c += night * step(0.985, w.x) * smoothstep(0.16, 0.02, length(fract(q) - 0.25 - w.yz * 0.5)) * (0.4 + w.y * 0.8);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);
  return u;
}

// ---------- roads ----------
// a cross-section [[across, up], …] drawn along part of a road (over the top left to right, down the right)
function sweep(B, mat, s, i0, i1, prof, up = 0, small) {
  const pos = [];
  for (let i = i0; i < i1; i++) {
    const a = s[i];
    const b = s[i + 1];
    for (let k = 0; k < prof.length - 1; k++) {
      const [p, py] = prof[k];
      const [q, qy] = prof[k + 1];
      const v = (o, y, r) => [r.x - r.tz * o, r.y + up + y, r.z + r.tx * o];
      pos.push(...v(p, py, a), ...v(q, qy, a), ...v(p, py, b), ...v(q, qy, a), ...v(q, qy, b), ...v(p, py, b));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  B.put(mat, g, null, small);
}
// is a spot on some other road (or a roundabout) at about this height?
function shared(r, x, z, y) {
  let on = false;
  roadsAt(x, z, (q, qy, d) => {
    if (q !== r && Math.abs(qy - y) < 1.7 && d < q.half - 0.2) on = true;
  });
  for (const [k, [nx, nz]] of Object.entries(NODES)) if (Math.hypot(nx - x, nz - z) < NODE_R + 0.5 && Math.abs(NODE_Y[k] - y) < 1.7) on = true;
  return on;
}

export function buildRoads(Ctx) {
  const { B } = Ctx;
  const road = tint(M.road, '#8f8890');
  // the pavements and the line of light along the kerb go with the district
  const walkAt = (x, z) => stone(walkOf(districtAt(x, z)?.key));
  const edgeAt = (x, z) => {
    const D = districtAt(x, z);
    return D ? neon(worldFor(D.key).lights[worldFor(D.key).quiet ? 0 : 1]) : cyan;
  };
  const kerb = matt('#fff1e2');
  const line = matt('#fff8ea');
  const cyan = neon('#22e0ee');
  const pink = neon('#ff4f9e');
  const deck = stone('#b5695b');
  const steel = metal('#6d5a66');
  const lamps = [];
  for (const r of ROADS) {
    const s = r.s;
    const n = s.length;
    const h = r.half;
    const nodeR = (p) => {
      let d = 1e9;
      for (const k of [r.a, r.b]) if (k) d = Math.min(d, Math.hypot(NODES[k][0] - p.x, NODES[k][1] - p.z));
      return d;
    };
    for (let i = 0; i < n - 1; i += 8) {
      const e = Math.min(n - 1, i + 8);
      sweep(B, road, s, i, e, [[-h, 0], [h, 0]], 0.06 + (r.slip ? 0.012 : 0) + r.id * 0.0004);
    }
    for (let i = 0; i < n - 1; i++) {
      const p = s[i];
      const q = s[i + 1];
      const nd = Math.min(nodeR(p), nodeR(q));
      if (nd < NODE_R - 0.5) continue;
      const up = p.up || q.up;
      const side = r.raised ? 0 : r.walk;
      // lanes: a double line in the middle, dashes between lanes, a glowing edge
      if (!r.slip) for (const o of [-0.22, 0.22]) sweep(B, line, s, i, i + 1, [[o - 0.07, 0], [o + 0.07, 0]], 0.1, true);
      if (i % 3 === 0 && h > 6) for (const o of h > 9 ? [-h / 3 * 1, h / 3, -h * 0.66, h * 0.66] : [-h / 2, h / 2]) sweep(B, line, s, i, i + 1, [[o - 0.08, 0], [o + 0.08, 0]], 0.1, true);
      for (const e of [-1, 1]) {
        const mid = [p.x - p.tz * e * (h + side / 2), p.z + p.tx * e * (h + side / 2)];
        const bare = shared(r, mid[0], mid[1], p.y);
        if (!bare && !r.raised) sweep(B, edgeAt(...mid), s, i, i + 1, e > 0 ? [[h - 0.32, 0], [h - 0.2, 0]] : [[-h + 0.2, 0], [-h + 0.32, 0]], 0.1, true);
        if (side && !bare) {
          const a = e > 0 ? h : -h - side;
          sweep(B, walkAt(...mid), s, i, i + 1, [[a, 0.2], [a + side, 0.2]], 0);
          sweep(B, kerb, s, i, i + 1, e > 0 ? [[h, 0.02], [h, 0.21], [h + 0.22, 0.21]] : [[-h - 0.22, 0.21], [-h, 0.21], [-h, 0.02]], 0, true);
          if (!up) sweep(B, kerb, s, i, i + 1, e > 0 ? [[h + side, 0.2], [h + side, -0.5]] : [[-h - side, -0.5], [-h - side, 0.2]], 0, true);
        }
        if (!up) continue;
        // carried in the air: a deck under it, a wall you can lean on (and jump over) each side
        const w = (h + side) * e;
        sweep(B, deck, s, i, i + 1, e > 0 ? [[w + 0.3, 0.1], [w + 0.3, -1.1], [0, -1.5]] : [[0, -1.5], [w - 0.3, -1.1], [w - 0.3, 0.1]], 0, false);
        const ex = [p.x - p.tz * w, p.z + p.tx * w];
        if (shared(r, ex[0], ex[1], p.y)) continue;
        const l = w - 0.02;
        const t = 0.32 * e;
        const A = Math.min(l, l + t);
        const D = Math.max(l, l + t);
        sweep(B, stone('#e9a493'), s, i, i + 1, [[A, 0], [A, 0.95], [D, 0.95], [D, -0.1]], 0, false);
        const gl = r.highway ? (e > 0 ? cyan : pink) : cyan;
        sweep(B, gl, s, i, i + 1, [[A - 0.03, 0.62], [A - 0.03, 0.74]], 0, true);
        sweep(B, gl, s, i, i + 1, [[D + 0.03, 0.74], [D + 0.03, 0.62]], 0, true);
        if (r.highway) sweep(B, gl, s, i, i + 1, e > 0 ? [[w + 0.33, -0.3], [w + 0.33, -0.55]] : [[w - 0.33, -0.55], [w - 0.33, -0.3]], 0, false);
        const m = [(p.x + q.x) / 2 - p.tz * (l + t / 2), (p.z + q.z) / 2 + p.tx * (l + t / 2)];
        addWall(m[0], m[1], q.s - p.s + 0.1, 0.34, -Math.atan2(p.tz, p.tx), p.y - 1.1, Math.max(p.y, q.y) + 0.95);
      }
      // columns, where they don't stand on a road or in a roundabout
      if (up && i % 11 === 5) {
        const g0 = ground(p.x, p.z);
        if (p.y - g0 > 2) {
          for (const e of [-1, 1]) {
            const x = p.x - p.tz * e * h * 0.62;
            const z = p.z + p.tx * e * h * 0.62;
            let ok = true;
            roadsAt(x, z, (o, oy, d) => {
              if (o !== r && oy < p.y - 2.5 && d < o.half + o.walk + 0.8) ok = false;
            });
            for (const [nx, nz] of Object.values(NODES)) if (Math.hypot(nx - x, nz - z) < NODE_R + 1.6) ok = false;
            if (!ok) continue;
            const gy = Math.min(rawHeight(x, z), ground(x, z)) - 0.5;
            B.cyl(deck, 1.0, 0.8, p.y - 1.4 - gy, x, gy, z, null, 12);
            B.cyl(stone('#ffc9b4'), 1.35, 1.35, 0.5, x, Math.max(gy + 0.5, SEA - 0.2), z, null, 12);
            B.cyl(e > 0 ? pink : cyan, 0.93, 0.93, 0.14, x, p.y - 2.6, z, null, 12);
            addPost(x, z, 1.05, gy, p.y - 1.4);
          }
          sweep(B, deck, s, i, i + 1, [[h * 0.85, -1.2], [h * 0.85, -2.1], [-h * 0.85, -2.1], [-h * 0.85, -1.2]], 0, false);
          // pipes slung under the flyovers
          if (r.highway) for (const o of [-1.2, -0.5, 0.4]) B.bar(o === 0.4 ? cyan : metal('#b8764e'), [p.x - p.tz * o, p.y - 2.3, p.z + p.tx * o], [s[Math.min(n - 1, i + 11)].x - s[Math.min(n - 1, i + 11)].tz * o, s[Math.min(n - 1, i + 11)].y - 1.9, s[Math.min(n - 1, i + 11)].z + s[Math.min(n - 1, i + 11)].tx * o], o === 0.4 ? 0.07 : 0.2, null, 6);
        }
      }
      // lamps and trees along the avenues; glowing hoops over the highways
      if (!r.highway && !r.slip && i % 10 === 4) {
        const e = (i / 10) % 2 < 1 ? 1 : -1;
        const o = (h + r.walk - 0.5) * e;
        const x = p.x - p.tz * o;
        const z = p.z + p.tx * o;
        if (!shared(r, x, z, p.y) && nd > NODE_R + 3) {
          B.kit('lamp', x, p.y + 0.18, z, Math.atan2(-p.tz * -e, p.tx * -e));
          addPost(x, z, 0.16, p.y, p.y + 5).kind = 'lamp';
          lamps.push([x, p.y, z]);
        }
      }
      if (!r.raised && !up && i % 5 === 2 && nd > NODE_R + 5) {
        for (const e of [-1, 1]) {
          const o = (h + r.walk + 2.6) * e;
          const x = p.x - p.tz * o;
          const z = p.z + p.tx * o;
          if (roadGap(x, z) < 1.4 || riverDist(x, z) < 34 || coastZ(x) - z < 14) continue;
          Ctx.trees.push([x, z]);
        }
      }
      if (r.highway && i % 40 === 20 && p.up) hoop(B, p, h, i % 80 === 20 ? '#ff4f9e' : '#22e0ee');
    }
    // (the open end of a slip road is closed off by the highway it meets)
  }

  // ---------- what's painted on and set into them ----------
  const tar = matt('#4b4550');
  const iron = metal('#6b6470');
  const flat = (m, pts, x, y, z, yaw) => {
    // a flat shape, points going round, drawn as a fan
    const pos = [];
    for (let i = 1; i < pts.length - 1; i++) for (const q of [pts[0], pts[i + 1], pts[i]]) pos.push(q[0], 0, q[1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) {
      for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
    }
    B.put(m, g, frameAt(x, y, z, yaw), true);
  };
  const box = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const ARROW = [[[-0.11, -1.7], [0.11, -1.7], [0.11, 0.5], [-0.11, 0.5]], [[-0.42, 0.5], [0.42, 0.5], [0, 1.7]]];
  const petals = (n, R, k) => Array.from({ length: n * 6 }, (_, i) => {
    const a = (i / (n * 6)) * Math.PI * 2;
    const q = R * (1 - k + k * Math.abs(Math.cos((a * n) / 2)));
    return [Math.cos(a) * q, Math.sin(a) * q];
  });
  const RANGOLI = ['#ff5f9a', '#ffd34d', '#4fc4c0', '#ff8c3b', '#8d6bff'].map((c) => matt(c));
  const mr = rng(5);
  for (const r of ROADS) {
    const s = r.s;
    const h = r.half;
    const lift = 0.102 + r.id * 0.0004;
    if (!r.slip && r.walk) for (const dir of [1, -1]) {
      // before each roundabout: a stop line, a crossing, and arrows for the lanes coming in
      const at = (k) => s[dir > 0 ? s.length - 1 - k : k];
      const node = NODES[dir > 0 ? r.b : r.a];
      if (!node) continue;
      let k = 0;
      while (k < s.length / 2 && Math.hypot(at(k).x - node[0], at(k).z - node[1]) < NODE_R + 3.4) k++;
      const p = at(k);
      if (!p || p.up) continue;
      const yaw = Math.atan2(p.tx * dir, p.tz * dir);
      for (let o = -h + 0.7; o < h - 0.5; o += 1.15) flat(line, box(o, o + 0.6, -1.5, 1.5), p.x, p.y + lift, p.z, yaw);
      flat(line, box(0.35, h - 0.45, -2.6, -2.25), p.x, p.y + lift, p.z, yaw);
      const q = at(k + 4);
      if (q) for (const o of h > 6 ? [h * 0.25, h * 0.75] : [h * 0.5]) for (const a of ARROW) flat(line, a, q.x + Math.cos(yaw) * o, q.y + lift, q.z - Math.sin(yaw) * o, yaw);
    }
    for (let i = 7; i < s.length - 7; i++) {
      const p = s[i];
      if (p.up && !r.raised && mr() < 0.5) continue;
      const yaw = Math.atan2(p.tx, p.tz);
      // mended tarmac, manholes and drains
      if (mr() < 0.05) flat(tar, box(-1.1 - mr(), 0.5 + mr(), -1.4 - mr() * 2, 1), p.x + p.tz * (mr() - 0.5) * h, p.y + lift - 0.022, p.z - p.tx * (mr() - 0.5) * h, yaw);
      if (r.raised || p.up) continue;
      if (i % 17 === 3) {
        const o = h * 0.5 * (i % 2 ? 1 : -1);
        flat(iron, petals(8, 0.42, 0.02), p.x + p.tz * o, p.y + lift, p.z - p.tx * o, yaw);
        flat(tar, petals(6, 0.27, 0.3), p.x + p.tz * o, p.y + lift + 0.006, p.z - p.tx * o, yaw);
      }
      if (i % 9 === 4) for (const e of [-1, 1]) {
        const o = (h - 0.55) * e;
        const x = p.x + p.tz * o;
        const z = p.z - p.tx * o;
        if (shared(r, x, z, p.y)) continue;
        for (let k = 0; k < 5; k++) flat(tar, box(-0.18, 0.18, -0.5 + k * 0.2, -0.4 + k * 0.2), x, p.y + lift, z, yaw);
      }
      // rangolis on the pavements
      if (r.walk > 1.5 && i % 13 === 6) {
        const e = i % 2 ? 1 : -1;
        const o = (h + r.walk * 0.55) * e;
        const x = p.x + p.tz * o;
        const z = p.z - p.tx * o;
        if (!districtAt(x, z) || shared(r, x, z, p.y)) continue;
        const k = Math.floor(mr() * 5);
        const R = Math.min(0.95, r.walk * 0.36);
        for (let j = 0; j < 4; j++) flat(j === 1 ? line : RANGOLI[(k + j) % 5], petals(j % 2 ? 6 : 8, R * (1 - j * 0.24), 0.32), x, p.y + 0.212 + j * 0.006, z, yaw + j * 0.2);
      }
    }
  }

  // ---------- roundabouts ----------
  for (const [k, [x, z]] of Object.entries(NODES)) {
    const y = NODE_Y[k];
    const F = frameAt(x, y, z);
    const disc = new THREE.RingGeometry(9, NODE_R, 56, 1);
    disc.rotateX(-Math.PI / 2);
    disc.translate(0, 0.08, 0);
    B.put(road, disc, F);
    for (const [r0, r1, m] of [[9.35, 9.5, cyan], [15.4, 15.56, line]]) {
      const g = new THREE.RingGeometry(r0, r1, 56, 1);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.11, 0);
      B.put(m, g, F);
    }
    B.cyl(kerb, 9.1, 9, 0.42, 0, -0.1, 0, F, 40);
    B.cyl(k === 'plaza' ? stone('#f3cdb8') : matt('#8cc864'), 8.7, 8.7, 0.44, 0, -0.1, 0, F, 40);
    addPost(x, z, 9, y - 1, y + 0.32);
    addFloor(x, z, 18.2, 18.2, 0, (a, b) => (a * a + b * b < 82 ? y + 0.34 : null));
    // the walk round the outside, open where roads arrive
    for (let a = 0; a < 64; a++) {
      const t0 = (a / 64) * Math.PI * 2;
      const mx = x + Math.cos(t0) * (NODE_R + 1.1);
      const mz = z + Math.sin(t0) * (NODE_R + 1.1);
      if (roadGap(mx, mz) > -1.2 && false) continue;
      let on = false;
      roadsAt(mx, mz, (q, qy, d) => {
        if (d < q.half + 0.6 && Math.abs(qy - y) < 2) on = true;
      });
      if (on) continue;
      const g = new THREE.RingGeometry(NODE_R - 0.05, NODE_R + 2.3, 2, 1, -t0 - Math.PI / 64, Math.PI / 32);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.19, 0);
      B.put(walkAt(mx, mz), g, F, false);
      const c = new THREE.CylinderGeometry(NODE_R, NODE_R, 0.24, 2, 1, true, Math.PI / 2 - t0 - Math.PI / 64, Math.PI / 32);
      c.scale(-1, 1, 1);
      c.rotateY(0);
      if (a % 8 === 4) {
        B.kit('lamp', x + Math.cos(t0) * (NODE_R + 1.8), y + 0.18, z + Math.sin(t0) * (NODE_R + 1.8), Math.atan2(-Math.cos(t0), -Math.sin(t0)));
        addPost(x + Math.cos(t0) * (NODE_R + 1.8), z + Math.sin(t0) * (NODE_R + 1.8), 0.16, y, y + 5).kind = 'lamp';
      }
    }
  }
  return { lamps, steel };
}

// a neon arch over a highway with a cable of lights
function hoop(B, p, h, c) {
  const F = frameAt(p.x, p.y, p.z, Math.atan2(p.tx, p.tz));
  const W = h + 0.9;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    pts.push([-Math.cos(a) * W, 0.4 + Math.sin(a) ** 0.7 * 9, 0]);
  }
  for (let i = 0; i < 12; i++) {
    B.bar(metal('#4b3a55'), pts[i], pts[i + 1], 0.28, F, 6);
    B.bar(neon(c), [pts[i][0] * 0.965, pts[i][1] - 0.25, 0.25], [pts[i + 1][0] * 0.965, pts[i + 1][1] - 0.25, 0.25], 0.07, F, 4);
  }
}

// ---------- direction signs over the avenues ----------
export function buildSigns(Ctx) {
  const { B } = Ctx;
  const label = Object.fromEntries(DISTRICTS.map((d) => [d.key, d.name]));
  Object.assign(label, { forest: 'Forest', fields: 'Flower fields', dunes: 'Stunt park', farms: 'Farms', hilltop: 'Hilltop view', cw: 'West beach', cb: 'Beach', cp: 'Promenade', cs: 'Pier', cf: 'East beach', ce: 'Far beach', hw: 'Highway west', he: 'Highway east', hn: 'Highway north' });
  for (const r of ROADS) {
    if (r.raised || r.len < 120) continue;
    for (const [end, i, dir, home] of [[r.b, 14, 1, r.a], [r.a, r.s.length - 15, -1, r.b]]) {
      const p = r.s[i];
      if (!p || !label[end]) continue;
      const F = frameAt(p.x, p.y, p.z, Math.atan2(-p.tx * dir, -p.tz * dir));
      const w = r.half + r.walk - 0.3;
      const yw = Math.atan2(-p.tx * dir, -p.tz * dir);
      if (shared(r, p.x - Math.cos(yw) * w, p.z + Math.sin(yw) * w, p.y)) continue;
      const post = [p.x - Math.cos(Math.atan2(-p.tx * dir, -p.tz * dir)) * w, p.z + Math.sin(Math.atan2(-p.tx * dir, -p.tz * dir)) * w];
      B.box(metal('#4b3a55'), 0.24, 6.6, 0.24, -w, 0, 0, F);
      B.box(metal('#4b3a55'), w + 0.2, 0.2, 0.2, -w / 2, 6.4, 0, F);
      B.box(matt('#241a2e'), 5.4, 1.1, 0.14, -w / 2, 5.2, 0.02, F);
      B.box(neon('#22e0ee'), 5.4, 0.06, 0.06, -w / 2, 5.12, 0.1, F);
      sign(B, text(`↑ ${label[end]}`, { fg: '#ffe9c4' }), 0.8, -w / 2, 5.75, 0.11, F, { max: 5.1 });
      // (its back names the place you're coming to)
      B.box(neon('#ff4f9e'), 5.4, 0.06, 0.06, -w / 2, 5.12, -0.08, F);
      if (label[home]) sign(B, text(label[home], { fg: '#ffe9c4' }), 0.8, -w / 2, 5.75, -0.07, F, { yaw: Math.PI, max: 5.1 });
      addPost(post[0], post[1], 0.2, p.y, p.y + 6);
    }
  }
}

// ---------- trees, flowers, grass ----------
export function registerNature() {
  const flower = [];
  const add = (g, c) => {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    const k = new THREE.Color(c);
    for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    return g;
  };
  const petals = ['#ff5f9a', '#ff9ec0', '#ffd34d', '#ffb52e', '#ff7a2e', '#ffe07a', '#8d6bff', '#c69bff', '#ff7ec4', '#ffd23e', '#fff0a0', '#ff9d3b', '#ff4f6d', '#ff8c5f', '#ffc2d4'];
  const mat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
  for (const c of petals) {
    // a clump: five heads on stalks
    const l = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4;
      const x = Math.cos(a) * 0.32 * (i ? 1 : 0);
      const z = Math.sin(a) * 0.32 * (i ? 1 : 0);
      const h = 0.5 + (i % 3) * 0.12;
      const s = new THREE.ConeGeometry(0.05, h, 3);
      s.translate(x, h / 2, z);
      l.push(add(s, '#4f9a3c'));
      const p = new THREE.ConeGeometry(0.17, 0.14, 6);
      p.rotateX(Math.PI);
      p.translate(x, h + 0.02, z);
      l.push(add(p, c));
    }
    registerKit(`flower${c}`, mergeGeometries(l), mat, { far: 200, shadow: false });
  }
  flower.push(0);
  const g = [];
  for (let i = 0; i < 7; i++) {
    const b = new THREE.ConeGeometry(0.05, 0.55 + (i % 3) * 0.2, 3);
    b.rotateZ((i - 3) * 0.12);
    b.translate(Math.cos(i * 2.2) * 0.22, 0.25, Math.sin(i * 2.2) * 0.22);
    g.push(add(b, i % 2 ? '#6fae4c' : '#8cc864'));
  }
  registerKit('tuft', mergeGeometries(g), mat, { far: 130, shadow: false });
  // small stuff underfoot, seen only close by: pebbles, fallen petals and leaves, low clover
  const bits = rng(12);
  const st = [];
  for (let i = 0; i < 9; i++) {
    const k = 0.05 + bits() * 0.13;
    const b = new THREE.OctahedronGeometry(k, 0);
    b.scale(1, 0.55, 0.8);
    b.rotateY(bits() * 6);
    b.translate((bits() - 0.5) * 1.7, k * 0.25, (bits() - 0.5) * 1.7);
    st.push(add(b, ['#d9a58e', '#b98673', '#f0cdb6', '#a98f9a'][i % 4]));
  }
  registerKit('pebbles', mergeGeometries(st), mat, { far: 62, shadow: false });
  const lf = (cs, n, R) => {
    const l = [];
    for (let i = 0; i < n; i++) {
      const b = new THREE.CircleGeometry(0.075 + bits() * 0.06, 4);
      b.scale(0.6, 1.25, 1);
      b.rotateX(-Math.PI / 2 + (bits() - 0.5) * 0.5);
      b.rotateY(bits() * 6);
      const q = Math.sqrt(bits()) * R;
      const a = bits() * 6.3;
      b.translate(Math.cos(a) * q, 0.035 + bits() * 0.02, Math.sin(a) * q);
      l.push(add(b, cs[i % cs.length]));
    }
    return mergeGeometries(l);
  };
  registerKit('leaves', lf(['#7da548', '#c9a13b', '#a8c25a', '#d07a3a'], 16, 1.9), mat, { far: 62, shadow: false });
  registerKit('petals', lf(['#ff7ab0', '#ff9ec4', '#ffb13d', '#ff8c3b'], 16, 1.5), mat, { far: 62, shadow: false });
  registerKit('clover', lf(['#5f9f45', '#7dbb55', '#8cc864', '#6fae4c'], 20, 0.8), mat, { far: 62, shadow: false });
  // a palm for the beach
  const pl = [];
  let px = 0;
  for (let i = 0; i < 6; i++) {
    const s = new THREE.CylinderGeometry(0.17 - i * 0.012, 0.2 - i * 0.012, 1.15, 7);
    s.translate(px, 0.55 + i * 1.08, 0);
    px += 0.12 + i * 0.03;
    pl.push(add(s, i % 2 ? '#a5795a' : '#8f6549'));
  }
  for (let i = 0; i < 9; i++) {
    const f = new THREE.PlaneGeometry(0.62, 2.9, 2, 5);
    const p = f.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const v = (p.getY(k) + 1.45) / 2.9;
      p.setXYZ(k, p.getX(k) * (1 - v * 0.75), 0.5 * Math.sin(v * 2.2) - v * v * 1.5 - Math.abs(p.getX(k)) * 0.5, v * 2.9);
    }
    f.rotateY((i / 9) * Math.PI * 2);
    f.translate(px, 6.5, 0);
    f.computeVertexNormals();
    pl.push(add(f, i % 2 ? '#4fa055' : '#69b45e'));
  }
  registerKit('palm', mergeGeometries(pl), mat, { far: 300 });
  const rk = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
  const rp = rk.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const k = 1 + Math.sin(rp.getX(i) * 5 + rp.getZ(i) * 3) * 0.12;
    rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * 0.7 * k, rp.getZ(i) * k);
  }
  rk.computeVertexNormals();
  registerKit('rock', add(rk, '#c08f7c'), mat, { far: 230 });
}

export function plantLand(Ctx) {
  const { B } = Ctx;
  const r = rng(77);
  const bare = (x, z, m = 2) => roadGap(x, z, 12) > m && !Ctx.claims.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.5);
  const tree = (x, z, k = 0.8 + r() * 0.6) => {
    B.kit('tree', x, ground(x, z) - 0.05, z, r() * 6.3, k);
    Object.assign(addPost(x, z, 0.3, ground(x, z) - 1, ground(x, z) + 4), { kind: 'tree', k });
  };
  for (const [x, z] of Ctx.trees) if (!Ctx.claims.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1)) tree(x, z, 0.8 + r() * 0.35);
  // woods round the forest road and up the hill; loose trees over the open country
  for (let i = 0; i < 900; i++) {
    const wood = i < 330;
    const x = wood ? -690 + (r() - 0.5) * 230 : -780 + r() * 1560;
    const z = wood ? -300 + (r() - 0.5) * 330 : -490 + r() * 740;
    if ((!wood && r() < 0.62) || districtAt(x, z) || fieldAt(x, z)) continue;
    if (ground(x, z) < 0 - 0.2 || coastZ(x) - z < 40 || riverDist(x, z) < 34 || Math.hypot(x - 705, z + 260) < 150 || !bare(x, z, 4)) continue;
    tree(x, z, 0.8 + r() * 0.9);
  }
  // underfoot
  const near = (x, z) => {
    let on = false;
    roadsAt(x, z, () => (on = true));
    for (const [nx, nz] of Object.values(NODES)) if (Math.hypot(nx - x, nz - z) < NODE_R + 3) on = true;
    return on || Ctx.claims.some((c) => Math.hypot(c.x - x, c.z - z) < Math.min(c.r, 14));
  };
  for (const [x, z] of Ctx.trees) if (r() < 0.8) B.kit(r() < 0.6 ? 'leaves' : 'petals', x + (r() - 0.5), ground(x, z) + 0.01, z + (r() - 0.5), r() * 6, 0.9 + r() * 0.5);
  for (const d of DISTRICTS) {
    const xs = d.poly.map((p) => p[0]);
    const zs = d.poly.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const w = Math.max(...xs) - x0;
    const z0 = Math.min(...zs);
    const l = Math.max(...zs) - z0;
    for (let i = 0; i < (w * l) / 28; i++) {
      const x = x0 + r() * w;
      const z = z0 + r() * l;
      if (districtAt(x, z) !== d || ground(x, z) < -0.3 || near(x, z)) continue;
      B.kit(['pebbles', 'pebbles', 'clover', 'clover', 'tuft', 'petals'][Math.floor(r() * 6)], x, ground(x, z) + 0.005, z, r() * 6, 0.8 + r() * 0.8);
    }
  }
  for (const q of ROADS) if (!q.raised) for (let i = 3; i < q.s.length; i += 2) for (const e of [-1, 1]) {
    // the verges
    const p = q.s[i];
    if (p.up) continue;
    const o = (q.half + q.walk + 0.7 + r() * 2.6) * e;
    const x = p.x + p.tz * o;
    const z = p.z - p.tx * o;
    if (ground(x, z) < -0.3 || near(x, z)) continue;
    B.kit(['pebbles', 'clover', 'tuft', 'clover'][Math.floor(r() * 4)], x, ground(x, z) + 0.005, z, r() * 6, 0.8 + r() * 0.7);
  }
  // wild flowers in drifts, and mounds of bush, over what would be bare
  const wild = ['#ff5f9a', '#ffd34d', '#ff7a2e', '#c69bff', '#ff9ec0', '#fff0a0'];
  for (let i = 0; i < 260; i++) {
    const x = -770 + r() * 1540;
    const z = -470 + r() * 730;
    if (districtAt(x, z) || Math.hypot(x - 705, z + 260) < 120 || coastZ(x) - z < 42) continue;
    const pet = wild[Math.floor(r() * wild.length)];
    for (let k = 0; k < 16; k++) {
      const a = r() * 6.28;
      const q = r() ** 0.7 * 8;
      const px = x + Math.cos(a) * q;
      const pz = z + Math.sin(a) * q * 0.6;
      if (ground(px, pz) < -0.3 || riverDist(px, pz) < 30 || !bare(px, pz, 1)) continue;
      B.kit(`flower${pet}`, px, ground(px, pz), pz, r() * 6, 0.9 + r() * 0.6);
    }
  }
  // flowers in rows, open to walk and drive through
  for (const f of FIELDS) {
    const c = Math.cos(f[4]);
    const s = Math.sin(f[4]);
    for (let v = -f[3]; v < f[3]; v += 2.3) {
      const pet = f[5][Math.floor((v + f[3]) / 7) % f[5].length];
      for (let u = -f[2]; u < f[2]; u += 1.9) {
        const x = f[0] + u * c + v * s + (r() - 0.5) * 0.7;
        const z = f[1] - u * s + v * c + (r() - 0.5) * 0.7;
        if (roadGap(x, z, 6) < 0.8 || ground(x, z) < -0.3 || Ctx.lawns?.some((q) => Math.hypot(q.x - x, q.z - z) < q.r)) continue;
        B.kit(`flower${pet}`, x, ground(x, z), z, r() * 6, 1 + r() * 0.5);
      }
    }
  }
  for (let i = 0; i < 2600; i++) {
    const x = -780 + r() * 1560;
    const z = -480 + r() * 740;
    if (districtAt(x, z) || ground(x, z) < -0.3 || riverDist(x, z) < 30 || coastZ(x) - z < 34 || fieldAt(x, z) || !bare(x, z, 0.6)) continue;
    B.kit('tuft', x, ground(x, z) - 0.03, z, r() * 6, 1 + r() * 0.8);
  }
  // the beach
  for (let x = -770; x < 775; x += 11) {
    const px = x + r() * 8;
    const z = coastZ(px) - 13 - r() * 12;
    if (bare(px, z, 2) && r() < 0.62) {
      B.kit('palm', px, ground(px, z) - 0.1, z, r() * 6, 0.85 + r() * 0.4);
      Object.assign(addPost(px, z, 0.24, -2, 6), { kind: 'palm', k: 1 });
    }
    if (r() < 0.2 && bare(px, z + 9, 2)) {
      const y = ground(px, z + 9);
      const k = 0.5 + r();
      B.kit('rock', px, y, z + 9, r() * 6, k);
      addPost(px, z + 9, k * 0.9, y - 1, y + k * 0.7);
    }
  }
  for (let i = 0; i < 60; i++) {
    const a = r() * 6.28;
    const q = 14 + r() * 38;
    const x = ISLE.x + Math.cos(a) * q;
    const z = ISLE.z + Math.sin(a) * q;
    if (bare(x, z, 3) && i < 34) B.kit('palm', x, ground(x, z) - 0.1, z, r() * 6, 0.8 + r() * 0.4);
  }
}
export { sweep, LAKE, RIVER, glass };
