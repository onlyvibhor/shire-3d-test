// The Pink City look: an illustrated restyle of the island (banded painted light, ink outlines, a
// storybook grade, a bold terracotta palette). It only touches shading, colours, materials and box
// edges: no shape moves, so walking, riding and collisions are exactly as they were. Shown with ?look=pink; the plain address keeps the earlier island.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { HAMLETS, LAB } from './data.js';
import { ZONES } from './world.js';

import { LOOK, PINK } from './lookmode.js';
export { LOOK, PINK };

// ---------- illustrated shading ----------
// Patched into three's own lighting code before anything compiles, so every lit material keeps its
// identity (glows, highlights and recolours that hold a material still work): sunlight falls in
// flat painted bands instead of a smooth gradient, and shadows get a crisp edge.
if (PINK) {
  const C = THREE.ShaderChunk;
  C.common += `
float toonBand( float x ) {
  // painted bands over a true falloff: carved stone keeps its modelling
  float b = 0.34 * smoothstep( 0.0, 0.05, x ) + 0.4 * smoothstep( 0.2, 0.3, x ) + 0.26 * smoothstep( 0.6, 0.7, x );
  return mix( x, b, 0.45 );
}
float toonShadow( float s ) { return smoothstep( 0.42, 0.58, s ); }
`;
  const band = 'vec3 irradiance = dotNL * directLight.color;';
  const banded = 'vec3 irradiance = toonBand( dotNL ) * directLight.color;';
  for (const k of ['lights_physical_pars_fragment', 'lights_lambert_pars_fragment']) {
    if (C[k].includes(band)) C[k] = C[k].replace(band, banded);
  }
  // physical: a softer, smaller highlight so it reads as paint, not plastic
  C.lights_physical_pars_fragment = C.lights_physical_pars_fragment.replace(
    'reflectedLight.directSpecular += irradiance *',
    'reflectedLight.directSpecular += 0.8 * irradiance *',
  );
  // no mirror-sharp varnish: the sun's reflection in it is a single pixel hundreds of times brighter than
  // white, there one frame and gone the next, and the glow turns each into a flash
  C.lights_physical_fragment = C.lights_physical_fragment
    .replace('material.roughness = max( roughnessFactor, 0.0525 )', 'material.roughness = max( roughnessFactor, 0.14 )')
    .replace('material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 )', 'material.clearcoatRoughness = max( material.clearcoatRoughness, 0.2 )');
  let L = C.lights_fragment_begin;
  L = L.replace('? getShadow( directionalShadowMap[ i ]', '? toonShadow( getShadow( directionalShadowMap[ i ]')
    .replace('vDirectionalShadowCoord[ i ] ) : 1.0;', 'vDirectionalShadowCoord[ i ] ) ) : 1.0;')
    .replace('? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;', '? toonShadow( getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) ) : 1.0;');
  C.lights_fragment_begin = L;
}

// ---------- ink and grade ----------
// One full-screen pass straight after the scene: dark ink lines where the depth jumps (silhouettes)
// or folds (creases), fading out with distance, then a storybook grade (richer colour, plum shadows,
// warm light, a soft vignette). Grass and flower fields write alpha 0 so they never get inked.
// ambient occlusion from the depth buffer, at half size: how much of the space just in front of each
// point is filled by something near. The ink pass smooths it and lays it into the shade.
export class AOPass {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.UnsignedByteType });
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tDepth: { value: null }, near: { value: 1 }, far: { value: 1 }, px: { value: new THREE.Vector2() }, half2: { value: new THREE.Vector2() } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `
        uniform sampler2D tDepth; uniform float near; uniform float far; uniform vec2 px; uniform vec2 half2;
        varying vec2 vUv;
        vec3 P( vec2 uv ) {
          float z = near * far / ( far - texture2D( tDepth, uv ).x * ( far - near ) );
          return vec3( ( uv * 2.0 - 1.0 ) * half2 * z, -z );
        }
        void main() {
          vec3 p = P( vUv );
          float d = -p.z;
          if ( d > 320.0 ) { gl_FragColor = vec4( 1.0 ); return; }
          vec3 r = P( vUv + vec2( px.x, 0.0 ) ) - p, l = p - P( vUv - vec2( px.x, 0.0 ) );
          vec3 u = P( vUv + vec2( 0.0, px.y ) ) - p, b = p - P( vUv - vec2( 0.0, px.y ) );
          vec3 n = cross( abs( r.z ) < abs( l.z ) ? r : l, abs( u.z ) < abs( b.z ) ? u : b );
          n /= max( length( n ), 1e-12 );
          float R = clamp( d * 0.035, 0.5, 5.0 );
          float rs = R / ( d * half2.y * 2.0 );
          ivec2 c = ivec2( gl_FragCoord.xy ) & 3;
          float ph = float( ( c.x * 4 + c.y * 7 + c.x * c.y * 3 ) & 15 ) / 16.0;
          float occ = 0.0;
          for ( int i = 0; i < 12; i ++ ) {
            float k = ( float( i ) + ph ) / 12.0;
            float a = ( float( i ) + ph ) * 2.39996;
            vec2 o = vec2( cos( a ) * half2.y / half2.x, sin( a ) ) * rs * mix( 0.12, 1.0, k );
            vec3 v = P( vUv + o ) - p;
            float vv = dot( v, v );
            occ += max( 0.0, dot( v, n ) - 0.02 * R - d * 0.0012 ) / ( sqrt( vv ) + 1e-4 ) * ( 1.0 - smoothstep( R * R * 0.6, R * R * 2.2, vv ) );
          }
          gl_FragColor = vec4( vec3( clamp( 1.0 - occ / 12.0 * 2.1, 0.0, 1.0 ) ), 1.0 );
        }`,
      depthTest: false,
      depthWrite: false,
    }));
  }
  setSize(w, h) {
    this.target.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1));
  }
  render(renderer, depth) {
    const u = this.quad.material.uniforms;
    const c = this.camera;
    const t = Math.tan((c.fov * Math.PI) / 360) / c.zoom;
    u.tDepth.value = depth;
    u.near.value = c.near;
    u.far.value = c.far;
    u.half2.value.set(t * c.aspect, t);
    u.px.value.set(1 / this.target.width, 1 / this.target.height);
    renderer.setRenderTarget(this.target);
    this.quad.render(renderer);
  }
}

const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
WHITE.needsUpdate = true;
export class InkPass extends Pass {
  constructor(camera, { lite = false, scale = 1 } = {}) {
    super();
    this.camera = camera;
    this.ao = lite ? null : new AOPass(camera);
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      defines: { LITE: lite ? 1 : 0 },
      uniforms: {
        tAO: { value: null },
        aoPx: { value: new THREE.Vector2() },
        sunV: { value: new THREE.Vector3(0, 0, 1) },
        sunC: { value: new THREE.Color(0, 0, 0) },
        half2: { value: new THREE.Vector2() },
        tColor: { value: null },
        tDepth: { value: null },
        texel: { value: new THREE.Vector2() },
        near: { value: camera.near },
        far: { value: camera.far },
        night: { value: 0 },
        ink: { value: new THREE.Color('#2e1a26') },
        strength: { value: 1 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `
        uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 texel;
        uniform float near; uniform float far; uniform float night; uniform vec3 ink; uniform float strength;
        uniform sampler2D tAO; uniform vec2 aoPx; uniform vec3 sunV; uniform vec3 sunC; uniform vec2 half2;
        varying vec2 vUv;
        float lin( float d ) { return near * far / ( far - d * ( far - near ) ); }
        float D( vec2 o ) { return lin( texture2D( tDepth, vUv + o * texel ).x ); }
        float A( vec2 o ) { return texture2D( tColor, vUv + o * texel ).a; }
        // one broken or blinding pixel must never reach the glow, which would spread it over the screen.
        // (tested on the bits: graphics drivers may optimise isnan() away)
        bool broken( vec3 v ) {
          uvec3 b = floatBitsToUint( v ) & 0x7f800000u;
          return b.x == 0x7f800000u || b.y == 0x7f800000u || b.z == 0x7f800000u;
        }
        vec4 clean( vec2 o ) {
          vec4 s = texture2D( tColor, vUv + o * texel );
          return broken( s.rgb ) || broken( s.aaa ) ? vec4( 0.0, 0.0, 0.0, -1.0 ) : s;
        }
        void main() {
          vec4 c = clean( vec2( 0.0 ) );
          if ( c.a < 0.0 ) c = clean( vec2( 2.0, 0.0 ) );
          if ( c.a < 0.0 ) c = clean( vec2( 0.0, -2.0 ) );
          c = max( c, 0.0 );
          c.rgb *= min( 1.0, 4.0 / max( max( c.r, max( c.g, c.b ) ), 1e-4 ) );
          float d = D( vec2( 0.0 ) );
          float l = D( vec2( -1.0, 0.0 ) ), r = D( vec2( 1.0, 0.0 ) ), u = D( vec2( 0.0, 1.0 ) ), b = D( vec2( 0.0, -1.0 ) );
          // silhouette: a nearer neighbour well in front (the line sits on the far side, one pixel wide)
          float jump = max( max( d - l, d - r ), max( d - u, d - b ) ) / d;
          float sil = smoothstep( 0.05, 0.12, jump );
          // crease: the surface bends (second difference of depth, relative to distance)
          float lap = ( abs( l + r - 2.0 * d ) + abs( u + b - 2.0 * d ) ) / d;
          float crease = smoothstep( 0.012, 0.03, lap ) * ( 1.0 - smoothstep( 40.0, 90.0, d ) );
          #if LITE == 0
          float lr = D( vec2( -1.0, 1.0 ) ), rb = D( vec2( 1.0, -1.0 ) ), lb = D( vec2( -1.0, -1.0 ) ), ru = D( vec2( 1.0, 1.0 ) );
          sil = max( sil, smoothstep( 0.06, 0.14, max( max( d - lr, d - rb ), max( d - lb, d - ru ) ) / d ) * 0.8 );
          #endif
          // no ink on grass, nor where a neighbour is grass's own blades in front
          float mask = c.a * min( min( A( vec2( -1.0, 0.0 ) ), A( vec2( 1.0, 0.0 ) ) ), min( A( vec2( 0.0, 1.0 ) ), A( vec2( 0.0, -1.0 ) ) ) );
          mask = max( mask, c.a * step( 0.5, sil ) * 0.6 );
          float fade = 1.0 - smoothstep( 90.0, 260.0, d );
          float e = clamp( max( sil, crease * 0.75 ), 0.0, 1.0 ) * mask * fade * strength;
          vec3 col = c.rgb;
          #if LITE == 0
          // contact shade: a 4 x 4 average hides the sampling pattern; it stays off lamps and lit windows
          float ao = 0.0;
          for ( int i = 0; i < 4; i ++ ) for ( int j = 0; j < 4; j ++ ) ao += texture2D( tAO, vUv + ( vec2( float( i ), float( j ) ) - 1.5 ) * aoPx ).r;
          ao = mix( 1.0, ao / 16.0, 1.0 - smoothstep( 140.0, 320.0, d ) );
          float lum = max( col.r, max( col.g, col.b ) );
          vec3 occ = mix( vec3( 0.30, 0.22, 0.36 ), vec3( 1.0 ), ao );
          col *= mix( occ, vec3( 1.0 ), smoothstep( 0.9, 1.8, lum ) );
          // air: haze that lights up towards the sun
          vec3 ray = normalize( vec3( ( vUv * 2.0 - 1.0 ) * half2, -1.0 ) );
          float to = max( dot( ray, sunV ), 0.0 );
          float air = 1.0 - exp( -min( d, 900.0 ) * 0.0022 );
          col += sunC * air * ( 0.05 + 0.5 * pow( to, 10.0 ) );
          #endif
          // grade, in linear light before tone mapping
          float Y = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) );
          col = max( mix( vec3( Y ), col, 1.1 ), 0.0 );
          float t = Y / ( Y + 0.35 );
          vec3 shade = mix( vec3( 0.86, 0.80, 1.06 ), vec3( 0.72, 0.74, 1.12 ), night );
          col *= mix( shade, vec3( 1.06, 1.0, 0.9 ), smoothstep( 0.15, 0.8, t ) );
          // ink: multiply toward a deep plum, never pure black
          col = mix( col, col * 0.2 + ink * 0.04, e * 0.55 );
          vec2 q = vUv - 0.5;
          col *= 1.0 - 0.32 * smoothstep( 0.25, 0.85, dot( q, q ) * 2.2 );
          gl_FragColor = vec4( col, 1.0 );
        }`,
      depthTest: false,
      depthWrite: false,
    }));
    this.scale = scale;
  }
  setSize(w, h) {
    this.ao?.setSize(w, h);
    if (this.ao) this.quad.material.uniforms.aoPx.value.set(1 / this.ao.target.width, 1 / this.ao.target.height);
    this.quad.material.uniforms.texel.value.set(this.scale / w, this.scale / h);
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.quad.material.uniforms;
    u.tColor.value = readBuffer.texture;
    u.tDepth.value = readBuffer.depthTexture;
    u.near.value = this.camera.near;
    u.far.value = this.camera.far;
    if (this.ao) {
      this.ao.render(renderer, readBuffer.depthTexture);
      u.tAO.value = this.noShade ? WHITE : this.ao.target.texture;
      u.half2.value.copy(this.ao.quad.material.uniforms.half2.value);
      if (this.sun) {
        u.night.value = this.indoors ? 0 : this.sun.state.night; // (rooms keep their own light at any hour)
        u.sunV.value.copy(this.sun.dir).transformDirection(this.camera.matrixWorldInverse);
        u.sunC.value.copy(this.sun.light.color).multiplyScalar(this.indoors ? 0 : Math.min(1, this.sun.light.intensity / 3) * (1 - u.night.value));
      }
    }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

// grass, flower and lavender fields (big instanced crowds): told to write alpha 0, which the ink
// pass reads as "no lines here"
function noInk(m) {
  if (m.userData.noInk) return;
  m.userData.noInk = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, '  gl_FragColor.a = 0.0;\n}');
  };
  const key = m.customProgramCacheKey?.bind(m);
  m.customProgramCacheKey = () => (key ? key() : '') + '|noink';
  m.needsUpdate = true;
}

const S = THREE.SRGBColorSpace;
const BLUSH = new THREE.Color('#f2a58c'); // rose terracotta, for what was white
const CREAM = new THREE.Color('#f8dcc0'); // warm cream, for light greys
const STONE = new THREE.Color('#c0705a'); // deep sandstone, for what was grey
// the roads, by name: Jaipur's pink sandstone paving
const ROADS = { 'roads-spoke': '#e8a184', 'roads-plaza': '#f4bfa3', 'roads-ring': '#df947a', 'roads-lane': '#f2c2a4', 'roads-foot': '#f7d2b4', 'roads-verge': '#5f8a34', 'roads-zebra': '#fff6ea', 'road-edges': '#b8604a' };
const hsl = { h: 0, s: 0, l: 0 };
const tmp = new THREE.Color();

// one colour, in place: a bold storybook palette
export function remapColor(c) {
  c.getHSL(hsl, S);
  const { h, s, l } = hsl;
  if (s < 0.22 && l > 0.82) return c.lerp(BLUSH, 0.85 * Math.min(1, (l - 0.82) / 0.08)).lerp(CREAM, 0.15); // whites: terracotta
  if (s < 0.22 && l > 0.6) return c.lerp(CREAM, 0.8); // light greys: cream
  if (s < 0.22 && l > 0.28) return c.lerp(STONE, 0.6); // greys: sandstone
  if (s < 0.22) return c.lerp(tmp.set('#3a2440'), 0.35); // darks lean plum
  if (h > 0.17 && h < 0.46) {
    // greens: juicy and yellow-leaning, like gouache
    return c.setHSL(h + (0.26 - h) * 0.3, Math.min(0.78, s * 1.05), Math.min(0.5, l * 0.96), S);
  }
  if (h > 0.5 && h < 0.68 && s > 0.2) return c.setHSL(h + (0.5 - h) * 0.5, Math.min(1, s * 1.15), l, S); // blues go turquoise
  return c.setHSL(h, Math.min(1, s * 1.2), l, S); // everything else, richer
}

// the sky and fog through the day: pastel blue above, peach at the horizon; nights a little plum
export function restyleSky(keys) {
  if (!PINK) return;
  const T = (hex) => new THREE.Color(hex);
  for (const k of keys) {
    const day = k.night < 0.5;
    const mix = (key, to, f) => {
      k[key] = '#' + tmp.set(k[key]).lerp(T(to), f).getHexString();
    };
    if (day) {
      mix('top', '#3f8be8', 0.55);
      mix('mid', '#9fd0f5', 0.4);
      mix('hor', '#ffd3a6', 0.7);
      mix('fog', '#f9d2ab', 0.65); // a golden haze
      mix('sun', '#ffd6a8', 0.45);
    } else {
      mix('top', '#24164a', 0.45);
      mix('mid', '#3c2462', 0.45);
      mix('fog', '#4a2358', 0.5);
      mix('hor', '#b8566a', 0.55); // the city's glow along the horizon
    }
  }
}
export const HEMI_SKY = PINK ? '#ffe4d8' : '#cfe9ff';

// the whole island, once, after it's built
export function applyLook({ root, renderer, sun, hemi, colliders, terrain, LITE, paths, walkY, ocean }) {
  if (!PINK) return null;
  const t0 = performance.now();
  // light: softer shadow edges, and a warm bounce from the ground
  sun.shadow.radius = LITE ? 1 : 2;
  hemi.groundColor.set('#c07a6a');
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps colours bright and true, like paint
  const mats = new Set();
  const geos = new Set();
  const inst = new Set();
  const boxes = [];
  root.traverse((o) => {
    if (!o.isMesh && !o.isPoints) return;
    if (o.isInstancedMesh && o.count > 500) for (const m of [].concat(o.material)) noInk(m);
    for (const m of [].concat(o.material)) mats.add(m);
    // instance colours on painted geometry are only brightness multipliers: leave those
    if (o.isInstancedMesh && o.instanceColor && ![].concat(o.material).some((m) => m.vertexColors)) inst.add(o);
    if (ROADS[o.name] && !o.material.userData.looked) {
      o.material.color.set(ROADS[o.name]);
      o.material.userData.looked = true;
    }
    if ([].concat(o.material).some((m) => m.vertexColors) && o.geometry.attributes.color) geos.add(o.geometry);
    if (o.geometry?.type === 'BoxGeometry' && !Array.isArray(o.material) && !o.material.map && !o.isInstancedMesh) boxes.push(o);
  });
  // materials: recoloured, and matte like painted clay (glass keeps its shine)
  let nm = 0;
  for (const m of mats) {
    if (m.userData.looked || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial)) continue;
    m.userData.looked = true;
    if (m.map || m.vertexColors) continue; // pictures and painted geometry are handled elsewhere
    if (m.isMeshStandardMaterial && m.roughness < 0.15 && m.metalness > 0.2) continue; // glass and chrome keep their shine
    nm++;
    remapColor(m.color);
    if (!m.isMeshStandardMaterial) continue;
    const glass = m.isMeshPhysicalMaterial && m.roughness < 0.1 && m.color.b > m.color.r;
    const gold = m.metalness > 0.9 && m.color.r > m.color.b * 1.6;
    if (glass) {
      m.metalness = Math.min(m.metalness, 0.2);
    } else if (!gold) {
      m.metalness = Math.min(m.metalness, 0.12);
      m.roughness = Math.max(m.roughness, 0.55);
      if (m.isMeshPhysicalMaterial) m.clearcoat *= 0.3;
    }
    m.needsUpdate = true;
  }
  // painted geometry (the ground, flowers, trees) and instanced colours
  const lin = (a) => {
    for (let i = 0; i < a.count; i++) {
      tmp.setRGB(a.getX(i), a.getY(i), a.getZ(i)); // stored linear
      remapColor(tmp);
      a.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    a.needsUpdate = true;
  };
  for (const g of geos) lin(g.attributes.color);
  for (const o of inst) lin(o.instanceColor);
  // soft contact shading on the ground round everything that stands on it
  if (terrain) shadeGround(terrain, colliders);
  // rounded edges on boxes, same size and place
  const cache = new Map();
  let nb = 0;
  const bb = new THREE.Box3();
  const size = new THREE.Vector3();
  const mid = new THREE.Vector3();
  for (const o of boxes) {
    const g = o.geometry;
    const p = g.parameters;
    if (!g.boundingBox) g.computeBoundingBox();
    bb.copy(g.boundingBox).getSize(size);
    bb.getCenter(mid);
    // only plain boxes (moved or turned by right angles): anything else is left alone
    const a = [p.width, p.height, p.depth].sort((x, y) => x - y);
    const b = [size.x, size.y, size.z].sort((x, y) => x - y);
    if (a.some((v, i) => Math.abs(v - b[i]) > 1e-3) || g.attributes.position.count !== 24) continue;
    const min = b[0];
    if (min < 0.14 || b[2] > 60) continue;
    const r = Math.min(0.1, min * 0.22);
    const key = [size.x, size.y, size.z, mid.x, mid.y, mid.z, r].map((v) => v.toFixed(3)).join();
    let rg = cache.get(key);
    if (!rg) {
      rg = new RoundedBoxGeometry(size.x, size.y, size.z, 2, r);
      rg.translate(mid.x, mid.y, mid.z);
      rg.computeBoundingBox();
      rg.computeBoundingSphere();
      cache.set(key, rg);
    }
    o.geometry = rg;
    nb++;
  }
  const nature = restyleNature(root, ocean);
  const chhatris = paths ? addChhatris(root, paths, colliders, walkY) : 0;
  const surf = paintSurfaces(root, terrain);
  const flags = paths ? addBunting(root, paths, colliders, walkY) : 0;
  renderer.shadowMap.needsUpdate = true;
  return { flags, chhatris, nature, surf, materials: nm, painted: geos.size + inst.size, boxes: nb, ms: Math.round(performance.now() - t0) };
}

// darken the ground a little under and round things: a baked stand-in for ambient occlusion
function shadeGround(terrain, colliders) {
  const g = terrain.geometry;
  const pos = g.attributes.position;
  const col = g.attributes.color;
  if (!col) return;
  const m = terrain.matrixWorld;
  const v = new THREE.Vector3();
  // a coarse bucket grid of colliders so each vertex only checks its neighbours
  const cell = 8;
  const grid = new Map();
  const put = (c, x0, x1, z0, z1) => {
    for (let gx = Math.floor((x0 - 2) / cell); gx <= Math.floor((x1 + 2) / cell); gx++)
      for (let gz = Math.floor((z0 - 2) / cell); gz <= Math.floor((z1 + 2) / cell); gz++) {
        const k = gx + ',' + gz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
      }
  };
  for (const c of colliders) {
    if (c.walkers) continue;
    if (c.box) put(c, c.box.minX, c.box.maxX, c.box.minZ, c.box.maxZ);
    else if (c.r < 12) put(c, c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r);
  }
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    const list = grid.get(Math.floor(v.x / cell) + ',' + Math.floor(v.z / cell));
    if (!list) continue;
    let dark = 0;
    for (const c of list) {
      let d;
      if (c.box) {
        const dx = Math.max(c.box.minX - v.x, 0, v.x - c.box.maxX);
        const dz = Math.max(c.box.minZ - v.z, 0, v.z - c.box.maxZ);
        d = Math.hypot(dx, dz);
      } else d = Math.hypot(v.x - c.x, v.z - c.z) - c.r;
      if (d < 1.6) dark = Math.max(dark, 1 - Math.max(0, d) / 1.6);
    }
    if (!dark) continue;
    const k = 1 - 0.28 * dark * dark;
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k * 0.98, col.getZ(i) * k * 0.96);
  }
  col.needsUpdate = true;
}

// festival bunting strung across the main roads: poles just off the road edge, a sagging string,
// triangle flags in rani pink, marigold, turquoise and cream. Poles get small colliders; nothing
// stands on the road itself.
const FLAG_COLOURS = ['#e8457a', '#ff9f1c', '#1fb5a8', '#fff4e0', '#ffcf3a', '#7b4bb7'];
function addBunting(root, paths, colliders, walkY) {
  const strings = [];
  const clear = (x, z) => !colliders.some((c) => (c.box ? x > c.box.minX - 0.6 && x < c.box.maxX + 0.6 && z > c.box.minZ - 0.6 && z < c.box.maxZ + 0.6 : Math.hypot(c.x - x, c.z - z) < c.r + 0.6));
  for (const seg of paths) {
    const [x0, z0, x1, z1, w, kind] = seg;
    if (kind !== 'spoke' && kind !== 'ring') continue;
    const L = Math.hypot(x1 - x0, z1 - z0);
    const dx = (x1 - x0) / L;
    const dz = (z1 - z0) / L;
    // strung from just outside the footpaths on the avenues; across the plain roads elsewhere
    const off = w + 0.75;
    const at = seg.street ? [L * 0.25, L * 0.75] : [L / 2];
    for (const d of at) {
      if (!seg.street && (d < 12 || d > L - 12)) continue;
      const cx = x0 + dx * d;
      const cz = z0 + dz * d;
      const a = { x: cx - dz * off, z: cz + dx * off };
      const b = { x: cx + dz * off, z: cz - dx * off };
      if (!clear(a.x, a.z) || !clear(b.x, b.z)) continue;
      strings.push([a, b]);
    }
  }
  if (!strings.length) return 0;
  const H = 4.3;
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.16, 0, 0, 0.16, 0, 0, 0, -0.36, 0], 3));
  tri.computeVertexNormals();
  const flagsPer = [];
  const polePos = [];
  const ropes = [];
  for (const [a, b] of strings) {
    const ya = walkY(a.x, a.z) + H;
    const yb = walkY(b.x, b.z) + H;
    polePos.push([a.x, ya - H, a.z], [b.x, yb - H, b.z]);
    const span = Math.hypot(b.x - a.x, b.z - a.z);
    const sag = Math.min(0.7, span * 0.06);
    const pts = [];
    const n = Math.max(6, Math.round(span / 0.42));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push(new THREE.Vector3(a.x + (b.x - a.x) * u, ya + (yb - ya) * u - sag * 4 * u * (1 - u), a.z + (b.z - a.z) * u));
    }
    ropes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.012, 4, false));
    const yaw = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2;
    for (let i = 1; i < n; i++) flagsPer.push({ p: pts[i], yaw, k: flagsPer.length });
    colliders.push({ x: a.x, z: a.z, r: 0.14 }, { x: b.x, z: b.z, r: 0.14 });
  }
  const flags = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flagsPer.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();
  for (const f of flagsPer) {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.yaw);
    flags.setMatrixAt(f.k, m4.compose(f.p, q, one));
    flags.setColorAt(f.k, col.set(FLAG_COLOURS[f.k % FLAG_COLOURS.length]));
  }
  flags.castShadow = true;
  flags.name = 'bunting-flags';
  const rope = new THREE.Mesh(mergeGeometries(ropes), new THREE.MeshStandardMaterial({ color: '#6b4a3a', roughness: 0.9 }));
  rope.name = 'bunting-rope';
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, H, 8);
  poleGeo.translate(0, H / 2, 0);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: '#8a5a44', roughness: 0.8 }), polePos.length);
  polePos.forEach((p, i) => poles.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2])));
  poles.castShadow = true;
  poles.name = 'bunting-poles';
  for (const o of [flags, rope, poles]) {
    o.userData.looked = true;
    root.add(o);
  }
  return flagsPer.length;
}

// ---------- painted surfaces ----------
// Hand-painted texture without UVs or images: each surface is patterned in world space, so blocks line
// up across walls and nothing stretches. Sandstone courses on buildings and walls, laid stones on the
// roads, painterly mottling on the ground, grain on timber. Fine detail fades out with distance.
const SURF_GLSL = `
varying vec3 vLkP; varying vec3 vLkN;
float lkH( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float lkN( vec3 x ) {
  vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( lkH( i ), lkH( i + vec3( 1, 0, 0 ) ), f.x ), mix( lkH( i + vec3( 0, 1, 0 ) ), lkH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( lkH( i + vec3( 0, 0, 1 ) ), lkH( i + vec3( 1, 0, 1 ) ), f.x ), mix( lkH( i + vec3( 0, 1, 1 ) ), lkH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
float lkF( vec3 p ) { return 0.55 * lkN( p ) + 0.3 * lkN( p * 2.1 ) + 0.15 * lkN( p * 4.3 ); }
// a running-bond block pattern on a plane: x 0..1 tint factor; returns shade
float lkBlocks( vec2 uv, vec2 size, float mortar, out vec2 id ) {
  vec2 q = uv / size;
  q.x += 0.5 * mod( floor( q.y ), 2.0 );
  id = floor( q );
  vec2 f = fract( q );
  vec2 w = fwidth( q );
  vec2 m = mortar / size;
  vec2 e = smoothstep( m, m + w * 1.5, f ) * smoothstep( m, m + w * 1.5, 1.0 - f );
  float line = e.x * e.y;
  float far = smoothstep( 0.12, 0.35, max( w.x, w.y ) ); // lines thinner than a pixel: let them go
  return mix( line, 1.0, far );
}
// rangoli: a painted mandala on every plaza floor, in rani pink, marigold, turquoise and cream
vec3 lkRangoli( vec3 c, vec3 p ) {
  for ( int i = 0; i < LK_NPLZ; i++ ) {
    vec3 z = LK_PLZ[ i ];
    vec2 d = p.xz - z.xy;
    float r = length( d ) / ( z.z * 0.78 );
    if ( r > 1.0 ) continue;
    float a = atan( d.y, d.x );
    float aa = fwidth( r ) * 1.5;
    float band = 0.0; vec3 tone = vec3( 0.0 );
    // outer ring of petals
    float pet = abs( cos( a * 8.0 ) );
    float petal = smoothstep( 0.0, aa * 6.0, pet * 0.34 - abs( r - 0.82 ) );
    // a turquoise ring, a marigold star, a pink core
    float ring = smoothstep( aa, 0.0, abs( r - 0.62 ) - 0.035 );
    float star = smoothstep( 0.0, aa * 6.0, ( 0.5 - r ) - 0.16 * ( 1.0 - abs( cos( a * 6.0 ) ) ) ) * step( 0.2, r );
    float dots = smoothstep( 0.05, 0.03, length( vec2( fract( a * 16.0 / 6.2831853 ) - 0.5, ( r - 0.71 ) * 6.0 ) ) );
    float core = smoothstep( aa, 0.0, r - 0.18 );
    c = mix( c, vec3( 0.80, 0.07, 0.20 ), petal * 0.85 );
    c = mix( c, vec3( 0.03, 0.45, 0.40 ), ring * 0.9 );
    c = mix( c, vec3( 1.0, 0.36, 0.02 ), star * 0.85 );
    c = mix( c, vec3( 0.95, 0.88, 0.74 ), dots * 0.9 );
    c = mix( c, vec3( 0.80, 0.07, 0.20 ), core * 0.85 );
    c = mix( c, vec3( 1.0, 0.62, 0.05 ), smoothstep( aa, 0.0, r - 0.09 ) * 0.9 );
  }
  return c;
}
vec3 lkSurface( vec3 col, int kind ) {
  vec3 p = vLkP; vec3 n = normalize( vLkN ); vec3 an = abs( n );
  float dist = length( cameraPosition - p );
  float near = 1.0 - smoothstep( 40.0, 140.0, dist );
  if ( kind == 1 ) { // masonry
    vec2 id; float line;
    if ( an.y > 0.7 ) line = lkBlocks( p.xz, vec2( 0.9, 0.9 ), 0.03, id );
    else line = lkBlocks( vec2( an.x > an.z ? p.z : p.x, p.y ), vec2( 0.8, 0.36 ), 0.025, id );
    float tint = 0.93 + 0.12 * lkH( vec3( id, 7.0 ) );
    float grain = 0.94 + 0.12 * lkF( p * 3.0 );
    float k = mix( 1.0, tint * grain * mix( 0.72, 1.0, line ), near );
    k *= 0.93 + 0.07 * lkN( p * 0.45 ); // patchy weathering
    return col * k;
  }
  if ( kind == 2 ) { // laid paving
    vec2 id;
    float line = lkBlocks( p.xz, vec2( 1.1, 0.7 ), 0.04, id );
    float tint = 0.9 + 0.18 * lkH( vec3( id, 3.0 ) );
    float big = 0.92 + 0.16 * lkF( p * 0.12 );
    vec3 c = col * big * mix( 1.0, tint * mix( 0.7, 1.0, line ), near );
    return lkRangoli( c, p );
  }
  if ( kind == 3 ) { // ground: painterly mottling, warm and cool patches
    float big = lkF( p * 0.045 );
    float mid = lkF( p * 0.32 );
    vec3 c = col * ( 0.84 + 0.3 * big );
    c = mix( c, c * vec3( 1.12, 1.04, 0.78 ), smoothstep( 0.55, 0.75, mid ) * 0.5 ); // sunny dry patches
    c = mix( c, c * vec3( 0.8, 0.92, 1.05 ), smoothstep( 0.45, 0.2, mid ) * 0.4 ); // cool damp patches
    return c;
  }
  if ( kind == 4 ) { // timber grain
    float axis = an.x > an.z ? p.z : p.x;
    float g = sin( ( p.y + axis * 0.15 ) * 38.0 + lkN( p * vec3( 0.6, 3.0, 0.6 ) ) * 9.0 );
    return col * mix( 1.0, 0.92 + 0.08 * g + 0.06 * lkN( p * 6.0 ), near );
  }
  return col;
}
`;
function plazaGLSL() {
  const list = [...HAMLETS.map((h) => [h.x, h.z, 9.4]), [0, 0, 9.2], [LAB.x, LAB.z, 8.4], ...ZONES.map((z) => [z.x, z.z, 12.5])].filter((v) => Number.isFinite(v[0]));
  return `#define LK_NPLZ ${list.length}\nconst vec3 LK_PLZ[ ${list.length} ] = vec3[]( ${list.map((v) => `vec3( ${v.map((n) => n.toFixed(2)).join(', ')} )`).join(', ')} );\n`;
}
function surfaceMaterial(src, kind) {
  const m = src.clone();
  m.userData = { ...src.userData, surface: kind };
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vLkP; varying vec3 vLkN;\n' + sh.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      {
        vec4 lkp = vec4( transformed, 1.0 ); vec3 lkn = objectNormal;
        #ifdef USE_INSTANCING
        lkp = instanceMatrix * lkp; lkn = mat3( instanceMatrix ) * lkn;
        #endif
        vLkP = ( modelMatrix * lkp ).xyz; vLkN = mat3( modelMatrix ) * lkn;
      }`,
    );
    sh.fragmentShader = plazaGLSL() + SURF_GLSL + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>\n diffuseColor.rgb = lkSurface( diffuseColor.rgb, ${kind} );`,
    );
  };
  m.customProgramCacheKey = () => 'lksurf' + kind;
  return m;
}
function paintSurfaces(root, terrain) {
  const made = new Map();
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const count = [0, 0, 0, 0, 0];
  const pick = (o, m) => {
    if (o === terrain) return 3;
    if (/^roads-(spoke|plaza|ring|lane|foot)$/.test(o.name)) return 2;
    if (o.name === 'roads-verge') return 3;
    if (!m.isMeshStandardMaterial || m.map || m.userData.noInk || m.transparent) return 0;
    if (m.emissive && m.emissive.getHex() !== 0 && m.emissiveIntensity > 0) return 0; // glows keep their identity
    if (m.metalness > 0.3 || m.roughness < 0.3) return 0;
    if (o.isInstancedMesh || o.isSkinnedMesh) return 0;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).getSize(size);
    const big = Math.max(size.x, size.y, size.z);
    if (big < 2.2 || Math.min(size.x, size.z) < 0.12) return 0; // people, props and thin panels stay plain
    m.color.getHSL(hsl, S);
    if (hsl.h > 0.04 && hsl.h < 0.12 && hsl.s > 0.25 && hsl.l < 0.4) return 4; // timber
    if (hsl.h > 0.17 && hsl.h < 0.5 && hsl.s > 0.25) return 0; // living green things
    if (hsl.h < 0.13 || hsl.h > 0.88 || hsl.s < 0.25) return 1; // sandstone, plaster, cream, stone
    return 0;
  };
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const m = o.material;
    const kind = pick(o, m);
    if (!kind) return;
    const key = m.uuid + kind;
    if (!made.has(key)) made.set(key, surfaceMaterial(m, kind));
    o.material = made.get(key);
    count[kind]++;
  });
  return { masonry: count[1], paving: count[2], ground: count[3], timber: count[4], materials: made.size };
}

// ---------- storybook nature ----------
// Trees become soft puffy clumps (same footprint and height, so colliders and sign-clearing still
// hold), poplars become tiered cypresses, the far mountains become rounded mauve hills, and the sea is
// painted: hard sparkles, drawn ripple lines and banded foam.
function puffGeo(parts, detail) {
  const gs = parts.map(([x, y, z, r, sy = 1]) => {
    const g = new THREE.IcosahedronGeometry(r, detail);
    g.scale(1, sy, 1);
    g.translate(x, y, z);
    return g;
  });
  const g = mergeGeometries(gs);
  g.computeVertexNormals();
  return g;
}
function restyleNature(root, ocean) {
  let trees = 0;
  let hills = 0;
  root.traverse((o) => {
    if (o.name === 'tree-round') {
      o.geometry = puffGeo([[0, 3.7, 0, 1.9, 0.9], [1.35, 3.25, 0.35, 1.35, 0.85], [-1.25, 3.35, -0.25, 1.45, 0.85], [0.1, 4.85, -0.15, 1.45, 0.8], [-0.35, 3.15, 1.15, 1.2, 0.85], [0.55, 3.3, -1.15, 1.15, 0.85], [-0.6, 4.4, 0.7, 1.05, 0.8]], 2);
      o.material.flatShading = false;
      o.material.roughness = 0.9;
      o.material.needsUpdate = true;
      trees += o.count;
    }
    if (o.name === 'tree-poplar') {
      // tiers of a cypress, widest at the bottom
      o.geometry = puffGeo([[0, 2.6, 0, 1.15, 1.25], [0, 4.0, 0, 1.0, 1.3], [0, 5.3, 0, 0.82, 1.35], [0, 6.5, 0, 0.62, 1.4], [0, 7.4, 0, 0.38, 1.6]], 2);
      o.material.flatShading = false;
      o.material.needsUpdate = true;
      trees += o.count;
    }
    if (o.name === 'mountain' && o.geometry.type === 'ConeGeometry') {
      o.receiveShadow = false; // (far slopes only catch streaks of their own shadow)
      const { radius: r, height: h } = o.geometry.parameters;
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        // a soft bell: broad shoulders, a rounded top
        pts.push(new THREE.Vector2(r * Math.max(0.001, Math.sin((1 - t) * Math.PI / 2)) ** 0.8, h * (t ** 0.9) - h / 2));
      }
      o.geometry = new THREE.LatheGeometry(pts, 24);
      o.material = HILL;
      for (const c of [...o.children]) c.visible = false; // the old snow caps
      hills++;
    }
  });
  if (ocean?.fragmentShader) {
    let f = ocean.fragmentShader;
    // calmer long swells (the crossed ones read as a checkerboard from above)
    f = f.replace('g += vec2(cos(p.x * 0.21 + t * 1.3), 0.0) * 0.20;', 'g += vec2(cos(p.x * 0.21 + p.y * 0.07 + t * 1.3), 0.0) * 0.07;');
    f = f.replace('g += vec2(0.0, cos(p.y * 0.17 - t * 1.1)) * 0.20;', 'g += vec2(0.0, cos(p.y * 0.17 + p.x * 0.05 - t * 1.1)) * 0.07;');
    f = f.replace('float spec = pow(max(dot(n, h), 0.0), 220.0) * (1.0 - uNight * 0.8);', 'float spec = step(0.985, max(dot(n, h), 0.0)) * 0.6 * (1.0 - uNight * 0.8);');
    f = f.replace('col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.8);', `col = mix(col, vec3(1.0), step(0.45, foam) * 0.85);
        // drawn ripple lines on open water
        float rw = sin(p.x * 0.16 + p.y * 0.05 + sin(p.y * 0.09 + t * 0.4) * 2.5 + sin(p.x * 0.031) * 3.0 - t * 0.5);
        float rm = sin(p.y * 0.043 + p.x * 0.021 + sin(p.x * 0.017) * 2.0) * 0.5 + 0.5;
        float rip = smoothstep(0.93, 0.97, rw) * smoothstep(0.45, 0.85, rm);
        col = mix(col, vec3(0.95, 1.0, 1.0), rip * 0.3 * (1.0 - shore) * (1.0 - smoothstep(120.0, 420.0, length(cameraPosition.xz - p))));`);
    ocean.fragmentShader = f;
    ocean.uniforms.uDeep.value.set('#1a86b8');
    ocean.uniforms.uShallow.value.set('#56dcd0');
    ocean.needsUpdate = true;
  }
  return { trees, hills };
}
const HILL = new THREE.MeshStandardMaterial({ color: '#b596cf', roughness: 1 });

// ---------- chhatris ----------
// Domed sandstone pavilions flanking the main avenues, in pairs, set back from the road. Each gets a
// round collider the size of its plinth; spots that would touch a road, a building or anything solid are
// skipped.
function addChhatris(root, paths, colliders, walkY) {
  const spots = [];
  const segDist = (x, z, [x0, z0, x1, z1]) => {
    const dx = x1 - x0, dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
  };
  const H = 1.5; // half the plinth
  const clear = (x, z) =>
    paths.every((p) => segDist(x, z, p) > p[4] + H + 0.6) &&
    !colliders.some((c) => (c.box ? x > c.box.minX - H - 1 && x < c.box.maxX + H + 1 && z > c.box.minZ - H - 1 && z < c.box.maxZ + H + 1 : Math.hypot(c.x - x, c.z - z) < c.r + H + 1)) &&
    spots.every((s) => Math.hypot(s.x - x, s.z - z) > 8);
  for (const seg of paths) {
    const [x0, z0, x1, z1, w, kind] = seg;
    if (kind !== 'spoke' || !seg.street) continue;
    const L = Math.hypot(x1 - x0, z1 - z0);
    const dx = (x1 - x0) / L, dz = (z1 - z0) / L;
    for (const d of [L * 0.35, L * 0.8]) {
      for (const side of [1, -1]) {
        for (const off of [w + H + 1.0, w + H + 2.2]) {
          const x = x0 + dx * d - dz * off * side;
          const z = z0 + dz * d + dx * off * side;
          if (!clear(x, z)) continue;
          spots.push({ x, z, yaw: Math.atan2(dx, dz) });
          break;
        }
      }
    }
  }
  if (!spots.length) return 0;
  const parts = {
    plinth: [new THREE.BoxGeometry(3, 1.4, 3).translate(0, -0.3, 0), new THREE.BoxGeometry(2.6, 0.2, 2.6).translate(0, 0.5, 0)],
    pillar: [],
    eave: [new THREE.CylinderGeometry(2.05, 1.7, 0.22, 4, 1).rotateY(Math.PI / 4).translate(0, 3.05, 0), new THREE.BoxGeometry(2.3, 0.35, 2.3).translate(0, 3.32, 0)],
    dome: [new THREE.SphereGeometry(1.05, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1).translate(0, 3.5, 0), new THREE.CylinderGeometry(1.08, 1.08, 0.18, 20).translate(0, 3.55, 0)],
    finial: [new THREE.SphereGeometry(0.16, 10, 8).translate(0, 4.82, 0), new THREE.ConeGeometry(0.06, 0.45, 8).translate(0, 5.12, 0), new THREE.CylinderGeometry(0.05, 0.08, 0.2, 8).translate(0, 4.68, 0)],
  };
  for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    parts.pillar.push(new THREE.CylinderGeometry(0.13, 0.16, 2.4, 10).translate(px * 0.95, 1.8, pz * 0.95));
    parts.pillar.push(new THREE.BoxGeometry(0.42, 0.2, 0.42).translate(px * 0.95, 0.7, pz * 0.95));
    parts.pillar.push(new THREE.BoxGeometry(0.36, 0.18, 0.36).translate(px * 0.95, 2.92, pz * 0.95));
  }
  const mats = {
    plinth: new THREE.MeshStandardMaterial({ color: '#d98068', roughness: 0.85 }),
    pillar: new THREE.MeshStandardMaterial({ color: '#f7d9bd', roughness: 0.8 }),
    eave: new THREE.MeshStandardMaterial({ color: '#e99a7d', roughness: 0.85 }),
    dome: new THREE.MeshStandardMaterial({ color: '#f6c3a6', roughness: 0.75 }),
    finial: new THREE.MeshStandardMaterial({ color: '#ffc94a', roughness: 0.4, metalness: 0.5 }),
  };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  for (const [k, gs] of Object.entries(parts)) {
    const im = new THREE.InstancedMesh(mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g))), mats[k], spots.length);
    spots.forEach((s, i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, walkY(s.x, s.z), s.z), q.setFromAxisAngle(up, s.yaw), one)));
    im.castShadow = im.receiveShadow = true;
    im.name = 'chhatri-' + k;
    im.userData.looked = true;
    for (const mm of [mats[k]]) mm.userData.looked = true;
    root.add(im);
  }
  // a round collider just inside the plinth's corners: walkers steer round it too
  for (const s of spots) colliders.push({ x: s.x, z: s.z, r: 2.0 });
  return spots.length;
}

// Pictures lie a few millimetres in front of their frames, lit panes in front of gold bands, dressing
// on the grass. From far off that's less than the depth buffer can tell apart, and the two flicker
// through each other. So the backing always loses: it's drawn a hair further away than it is.
const BACKING = new Set(['302b3b', '221c3c', 'efbb80', 'f2c24e', 'f1d6b8', 'f2c48e', 'f8f0e0', 'fbf3e4']);
export function settleLayers(root, terrain) {
  const back = (m, factor, units) => {
    if (m.polygonOffset || m.transparent) return;
    m.polygonOffset = true;
    m.polygonOffsetFactor = factor;
    m.polygonOffsetUnits = units;
  };
  if (terrain) for (const m of [].concat(terrain.material)) back(m, 1, 6);
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.userData.dynamic) return;
    for (const m of [].concat(o.material)) if (!m.map && m.color && BACKING.has(m.color.getHexString())) back(m, 0.5, 4);
  });
}
