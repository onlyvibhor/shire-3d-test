// Memory, on computers that share it between everything (every MacBook does): once the graphics card has a picture
// or a shape, the copy the page made it from is let go. Only for what is never redrawn and never read again.
import * as THREE from 'three';

// a picture that's sent once
export function once(t) {
  t.onUpdate = () => {
    const i = t.image;
    if (typeof HTMLCanvasElement !== 'undefined' && i instanceof HTMLCanvasElement) i.width = i.height = 0;
    else i?.close?.();
    t.onUpdate = null;
  };
  return t;
}

// (the walls and the carving: several materials share a picture, all of them the same one on the card)
export function onceAll(mats) {
  for (const m of mats) for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap']) if (m?.[k]?.image instanceof HTMLCanvasElement) once(m[k]);
}

function gone() {
  this.array = null;
}
const drop = (g) => {
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!g.boundingBox) g.computeBoundingBox();
  for (const a of [...Object.values(g.attributes), g.index]) {
    if (!a) continue;
    if (a.isInterleavedBufferAttribute) a.data.onUpload(gone);
    else a.onUpload(gone);
  }
};
const still = (g) => [...Object.values(g.attributes), g.index].every((a) => !a || (a.isInterleavedBufferAttribute ? a.data : a).usage === THREE.StaticDrawUsage);

// which way each corner faces: four bytes do for what came in twelve
function facing(g) {
  const n = g.attributes.normal;
  if (!n || n.isInterleavedBufferAttribute || !(n.array instanceof Float32Array)) return;
  const a = new Int8Array(n.count * 4);
  for (let i = 0; i < n.count; i++) {
    a[i * 4] = Math.round(n.array[i * 3] * 127);
    a[i * 4 + 1] = Math.round(n.array[i * 3 + 1] * 127);
    a[i * 4 + 2] = Math.round(n.array[i * 3 + 2] * 127);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(a, 4, true));
}

// Goes over the finished city once, before anybody has seen it. Vehicles keep theirs: they get dented.
export function slim(root) {
  const leave = new Set();
  const people = new Set();
  const big = new Set();
  const look = (o, car) => {
    car ||= /^(car|motorbike|bicycle)$/.test(o.name);
    const g = o.geometry;
    if (g?.attributes?.position?.array) {
      if (o.isSkinnedMesh && o.name === 'person') people.add(g);
      else if (car || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.dynamic || g.groups.length || g.morphAttributes.position || !still(g)) leave.add(g);
      else if (!o.userData.fixed && g.attributes.position.count > 1500) big.add(g);
    }
    for (const c of o.children) look(c, car && o !== root);
  };
  look(root, false);
  for (const g of people) if (!leave.has(g)) drop(g);
  for (const g of big) {
    if (leave.has(g) || people.has(g)) continue;
    facing(g);
    drop(g);
  }
}
