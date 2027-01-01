// The Pink City's people as sculpted by tools/blender/people.py: bodies for each outfit and build, heads,
// hair and beards, kept as plain arrays. charbody.js still makes the skeleton (so every pose, prop and
// reaction works as before) and hands it here to be dressed: the parts are joined into one skinned mesh
// in the person's own colours, with two lighter copies for the distance. Until `loadPeople` has finished, on
// light devices or if it fails, `peopleReady()` is false and charbody.js builds its own simpler bodies.
import * as THREE from 'three';

const BIN = `/assets/city/people.bin?v=${__ART__}`; // (the mark comes from vite.config.js)
let kit = null;

export async function loadPeople() {
  try {
    const res = await fetch(BIN);
    if (!res.ok) throw new Error(`people.bin: ${res.status}`);
    let buf = await res.arrayBuffer();
    if (new DataView(buf).getUint16(0) === 0x1f8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x314c5050) throw new Error('people.bin: not the file it should be');
    const len = dv.getUint32(4, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len)));
    const at = 8 + len;
    const parts = {};
    for (const [name, p] of Object.entries(head.parts)) {
      parts[name] = {
        n: p.n,
        pos: new Int16Array(buf, at + p.p, p.n * 3),
        nor: new Int8Array(buf, at + p.nr, p.n * 3),
        ao: new Uint8Array(buf, at + p.a, p.n),
        zone: new Uint8Array(buf, at + p.z, p.n),
        tint: new Uint8Array(buf, at + p.m, p.n),
        j: new Uint8Array(buf, at + p.j, p.n * 4),
        w: new Uint8Array(buf, at + p.w, p.n * 4),
        idx: new Uint16Array(buf, at + p.i, p.t * 3),
      };
    }
    if (!parts['head-m0'] || !parts['hair-bob']) throw new Error('people.bin is missing a part');
    kit = { ...head, parts };
  } catch (e) {
    kit = null;
    console.info('sculpted people not loaded, using simple ones:', e.message);
  }
}
export const peopleReady = () => !!kit;

// what charbody.js still adds itself: things worn on top
export const KEEP = new Set(['rim', 'lens', 'temple', 'bridgeG', 'capc', 'brim', 'capbtn', 'beaniem', 'beanief', 'cuffBm', 'cuffBf', 'ear-ring', 'band', 'cup', 'tote', 'totestrap', 'badge']);

// stand the skeleton the way the bodies were modelled (arms and legs a little apart); returns the undo
export function modelPose({ armL, armR, legL, legR }) {
  const all = [[armL.shoulder, -kit.arm], [armR.shoulder, kit.arm], [legL.hip, -kit.leg], [legR.hip, kit.leg]];
  for (const [b, a] of all) b.rotation.set(0, 0, a);
  return () => {
    for (const [b] of all) b.rotation.set(0, 0, 0);
  };
}

// ---------- the material ----------
// surf = [roughness, cloth, skin]. Cloth gets a fine weave up close and a soft fuzz where it turns away
// from you; skin stays warm in the shade.
export const PEOPLE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.55 });
PEOPLE_MAT.userData.looked = true;
PEOPLE_MAT.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 surf;\nvarying vec3 vSurf;\nvarying vec3 vRest;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;\nvRest = position;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSurf;\nvarying vec3 vRest;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        vec3 q = vRest * 760.0;
        float far = max( length( dFdx( q ) ), length( dFdy( q ) ) );
        float k = vSurf.y * ( 1.0 - smoothstep( 0.7, 1.9, far ) );
        if ( k > 0.01 ) {
          vec2 w = vec2( sin( q.y + q.x + q.z ), sin( q.y - q.x - q.z ) );
          normal += vec3( w, 0.0 ) * 0.085 * k;
          normal /= max( length( normal ), 1e-4 );
          diffuseColor.rgb *= 1.0 + 0.05 * k * ( w.x * w.y );
        }
      }`,
    )
    .replace(
      '#include <opaque_fragment>',
      `float ndv = saturate( dot( normal, normalize( vViewPosition ) ) );
      float edge = pow( 1.0 - ndv, 3.0 );
      outgoingLight += reflectedLight.indirectDiffuse * ( vSurf.y * edge * 0.5 + vSurf.z * vec3( 0.17, 0.045, 0.01 ) );
      outgoingLight += reflectedLight.directDiffuse * vSurf.z * edge * vec3( 0.30, 0.12, 0.06 );
      #include <opaque_fragment>`,
    );
};
PEOPLE_MAT.customProgramCacheKey = () => 'people-surf';

// ---------- assembling ----------
const ROUGH = { skin: 0.52, top: 0.86, outer: 0.84, pants: 0.84, shoes: 0.48, accent: 0.72, hair: 0.46, beard: 0.7, white: 0.16, iris: 0.12, dark: 0.35, glint: 0.4, sole: 0.7, belt: 0.42, metal: 0.28, lining: 0.9, lip: 0.4, knit: 0.95 };
const CLOTH = { top: 1, outer: 1, pants: 1, accent: 0.8, knit: 1 };
const IRIS = ['#4a2c17', '#3a2212', '#5d3b1c', '#2e1c10', '#6a4a26'];
const HAIRS_M = { crop: 'crop', quiff: 'quiff', fade: 'fade', curly: 'curly', wavy: 'wavym', long: 'long', bun: 'bun', pony: 'pony', bob: 'bob' };
const HAIRS_F = { ...HAIRS_M, wavy: 'wavyf', crop: 'bob' };
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const col = (c) => new THREE.Color(c);

function pickBody({ style, sex, sleeves }) {
  const st = style === 'dress' ? 'f' : sex;
  const s = style;
  for (const sl of [sleeves, 'long', 'rolled', 'short']) if (kit.parts[`body-${s}-${st}-${sl}`]) return `body-${s}-${st}-${sl}`;
  return `body-overshirt-${sex}-long`;
}

function paletteOf(o) {
  const skin = col(o.skin);
  const hair = col(o.hair);
  const pal = {
    skin,
    top: col(o.top),
    outer: col(o.outer),
    pants: col(o.pants),
    shoes: col(o.shoes),
    accent: col(o.accent),
    hair,
    beard: hair.clone().lerp(skin, 0.16),
    white: col('#f3eee6'),
    iris: col(IRIS[Math.floor(o.seed * 71) % IRIS.length]),
    dark: col(['techwear', 'blazer'].includes(o.style) ? '#17161b' : '#140d0b'),
    glint: col('#ffffff'),
    sole: col(o.style === 'blazer' ? '#2a1d14' : o.style === 'techwear' ? '#1c1c20' : o.style === 'kurta' ? '#6b4a2f' : '#f4f1ea'),
    belt: col('#3a2418'),
    metal: col('#d3a84a'),
    lining: col(o.outer).multiplyScalar(0.6),
    lip: skin.clone().lerp(col('#a8433f'), o.sex === 'f' ? 0.5 : 0.26),
    knit: (o.style === 'hoodie' ? col(o.outer) : col(o.top)).multiplyScalar(0.9),
  };
  if (o.style === 'techwear') pal.metal = col('#aab0ba');
  if (o.style === 'overshirt') pal.metal = col(o.outer).lerp(col('#fff3dc'), 0.45);
  // even a white shirt gives back only so much light: any brighter and it glows under the room lamps
  for (const z of ['top', 'outer', 'pants', 'shoes', 'accent', 'sole', 'knit']) {
    const c = pal[z];
    const m = Math.max(c.r, c.g, c.b);
    if (m > 0.62) c.multiplyScalar((0.62 + (m - 0.62) * 0.25) / m);
  }
  return kit.zones.map((z) => pal[z]);
}

// a cap or a beanie presses the hair flat: what would stand above its edge is left out
function under(part, hat) {
  if (!hat) return part.idx;
  const lim = (hat === 'cap' ? 0.046 : 0.052) / kit.step;
  const out = [];
  for (let i = 0; i < part.idx.length; i += 3) {
    const [a, b, c] = [part.idx[i], part.idx[i + 1], part.idx[i + 2]];
    if (Math.min(part.pos[a * 3 + 1], part.pos[b * 3 + 1], part.pos[c * 3 + 1]) < lim) out.push(a, b, c);
  }
  return out;
}

function join(list, extras, bones, inv, o, pal) {
  let nv = 0;
  let ni = 0;
  for (const p of list) {
    nv += p.part.n;
    ni += p.idx.length;
  }
  for (const [, gs] of extras) for (const g of gs) {
    nv += g.attributes.position.count;
    ni += g.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Int8Array(nv * 3 + nv); // padded to four
  const color = new Uint16Array(nv * 4);
  const surf = new Uint8Array(nv * 4);
  const sj = new Uint8Array(nv * 4);
  const sw = new Uint8Array(nv * 4);
  const idx = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  let v = 0;
  let q = 0;
  const Z = kit.zones;
  const rough = Z.map((z) => Math.round((ROUGH[z] ?? 0.8) * 255));
  const cloth = Z.map((z) => Math.round((CLOTH[z] || 0) * 255));
  const lip = pal[Z.indexOf('lip')];
  const stubble = o.sex === 'm' && !o.beard;
  const c = new THREE.Color();
  for (const { part, idx: ix, y0, z0, head, press } of list) {
    for (let i = 0; i < ix.length; i++) idx[q++] = ix[i] + v;
    for (let i = 0; i < part.n; i++, v++) {
      let x = part.pos[i * 3] * kit.step;
      let y = part.pos[i * 3 + 1] * kit.step;
      let z = part.pos[i * 3 + 2] * kit.step;
      if (press) {
        // (long locks run up inside the hat, not through it)
        const u = THREE.MathUtils.smoothstep(y, 0.024, 0.046);
        x *= 1 - 0.2 * u;
        z = z * (1 - 0.2 * u) - 0.003 * u;
        y = Math.min(y, 0.115);
      }
      pos[v * 3] = x;
      pos[v * 3 + 1] = y + y0;
      pos[v * 3 + 2] = z + z0;
      for (let k = 0; k < 3; k++) nor[v * 4 + k] = part.nor[i * 3 + k];
      const zi = part.zone[i];
      const zn = Z[zi];
      c.copy(pal[zi]);
      let a = part.ao[i] / 255;
      if (zn === 'skin') {
        if (head) {
          const ax = Math.abs(x);
          // a little blood in the cheeks, nose and ears
          const blush = Math.exp(-(((ax - 0.05) / 0.02) ** 2) - ((y + 0.03) / 0.02) ** 2) * (z > 0 ? 1 : 0) * 0.8 + Math.exp(-((ax / 0.013) ** 2) - ((y + 0.03) / 0.014) ** 2) * (z > 0.09 ? 0.7 : 0) + (ax > 0.084 ? 0.6 : 0);
          c.r *= 1 + 0.03 * blush;
          c.g *= 1 - 0.07 * blush;
          c.b *= 1 - 0.07 * blush;
          if (stubble && z > -0.01) {
            const s = THREE.MathUtils.smoothstep(-y, 0.045, 0.075) * 0.16;
            c.lerp(pal[Z.indexOf('hair')], s);
          }
          const t = part.tint[i] / 255;
          if (t > 0) c.lerp(lip, t);
        }
        // shade on skin goes warm, never grey
        a = 0.28 + 0.72 * a;
        color[v * 4] = Math.min(1, c.r * a ** 0.8) * 65535;
        color[v * 4 + 1] = Math.min(1, c.g * a ** 1.15) * 65535;
        color[v * 4 + 2] = Math.min(1, c.b * a ** 1.25) * 65535;
      } else {
        a = zn === 'hair' ? 0.12 + 0.88 * a ** 1.5 : 0.22 + 0.78 * a;
        color[v * 4] = Math.min(1, c.r * a) * 65535;
        color[v * 4 + 1] = Math.min(1, c.g * a) * 65535;
        color[v * 4 + 2] = Math.min(1, c.b * a) * 65535;
      }
      surf[v * 4] = rough[zi];
      surf[v * 4 + 1] = cloth[zi];
      surf[v * 4 + 2] = zn === 'skin' ? 255 : 0;
      for (let k = 0; k < 4; k++) {
        sj[v * 4 + k] = part.j[i * 4 + k];
        sw[v * 4 + k] = part.w[i * 4 + k];
      }
    }
  }
  for (const [bone, gs] of extras) {
    const bi = bones.indexOf(bone);
    _m.multiplyMatrices(inv, bone.matrixWorld);
    for (const g of gs) {
      const P = g.attributes.position;
      const N = g.attributes.normal;
      for (let i = 0; i < P.count; i++, v++) {
        _v.fromBufferAttribute(P, i).applyMatrix4(_m).toArray(pos, v * 3);
        _v.fromBufferAttribute(N, i).transformDirection(_m);
        nor[v * 4] = _v.x * 127;
        nor[v * 4 + 1] = _v.y * 127;
        nor[v * 4 + 2] = _v.z * 127;
        color[v * 4] = Math.min(1, g.attributes.color.getX(i)) * 65535;
        color[v * 4 + 1] = Math.min(1, g.attributes.color.getY(i)) * 65535;
        color[v * 4 + 2] = Math.min(1, g.attributes.color.getZ(i)) * 65535;
        surf[v * 4] = g.attributes.rough.getX(i) * 255;
        surf[v * 4 + 1] = g.attributes.rough.getX(i) > 0.75 ? 200 : 0;
        sj[v * 4] = bi;
        sw[v * 4] = 255;
        idx[q++] = v;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  const four = (arr, norm, size = 3) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(arr, 4), size, 0, norm);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', four(nor, true));
  geo.setAttribute('color', four(color, true));
  geo.setAttribute('surf', four(surf, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(sj, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

/** Dress the skeleton. `extras` is charbody's Map of bone → pieces worn on top. */
export function assemble(root, b, extras, o) {
  const named = {
    hips: b.hips, spine: b.spine, chest: b.chest, neck: b.neck, head: b.head, skirtF: b.skirtF, skirtB: b.skirtB,
    shoulderL: b.armL.shoulder, elbowL: b.armL.elbow, wristL: b.armL.wrist, fingersL: b.armL.fingers, tipsL: b.armL.tips,
    shoulderR: b.armR.shoulder, elbowR: b.armR.elbow, wristR: b.armR.wrist, fingersR: b.armR.fingers, tipsR: b.armR.tips,
    hipL: b.legL.hip, kneeL: b.legL.knee, ankleL: b.legL.ankle, hipR: b.legR.hip, kneeR: b.legR.knee, ankleR: b.legR.ankle,
  };
  const bones = kit.bones.map((n) => named[n]);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const face = `${o.sex}${Math.floor(((o.seed * 41.7) % 1) * 3)}`;
  const hairName = (o.sex === 'f' ? HAIRS_F : HAIRS_M)[o.hairStyle] || (o.sex === 'f' ? 'long' : 'crop');
  const names = [[pickBody(o), 0], [`head-${face}`, 1], [`hair-${o.hat && o.sex === 'm' && hairName !== 'long' ? 'crop' : hairName}`, 2]];
  if (o.beard && o.sex === 'm') names.push([`beard-${face}`, 1]);
  const at = new THREE.Vector3().setFromMatrixPosition(b.head.matrixWorld).applyMatrix4(inv);
  const pal = paletteOf(o);
  const make = (tail, more) => {
    const list = names.map(([n, kind]) => {
      const part = kit.parts[n + tail];
      return { part, idx: kind === 2 ? under(part, o.hat) : part.idx, y0: kind ? at.y : 0, z0: kind ? at.z : 0, head: kind === 1, press: kind === 2 && !!o.hat };
    });
    return join(list, more, bones, inv, o, pal);
  };
  const skeleton = new THREE.Skeleton(bones);
  const lod = new THREE.LOD();
  for (const [tail, dist] of [['', 0], ['=', 6.5], ['~', 19]]) {
    const geo = make(tail, extras);
    const mesh = new THREE.SkinnedMesh(geo, PEOPLE_MAT);
    mesh.name = 'person';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.dynamic = true;
    mesh.boundingSphere = geo.boundingSphere.clone();
    mesh.boundingSphere.radius += 0.6; // a fixed bound, so culling never has to pose the skeleton
    lod.addLevel(mesh, dist, 0.1);
  }
  root.add(lod);
  root.updateMatrixWorld(true);
  for (const { object } of lod.levels) object.bind(skeleton);
  for (const gs of extras.values()) for (const g of gs) g.dispose();
  return lod;
}
