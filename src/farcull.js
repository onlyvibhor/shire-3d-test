// (Pink City island) far things aren't drawn: the island is big, and every person, bicycle, car and
// little prop is a cluster of small meshes that also casts a shadow. Small detailed groups further
// than a set distance from the camera move to a render layer nobody draws (and back as you come
// near). Visibility flags are left alone, so the game's own hiding (a car you've taken, someone the
// T-rex ate) keeps working.
import * as THREE from 'three';

const OFF = 31; // a layer no camera or shadow pass looks at
const box = new THREE.Box3();
const sph = new THREE.Sphere();
const wp = new THREE.Vector3();

export function createFarCull(root, { near = 135, far = 200 } = {}) {
  let items = [];
  let k = 0;
  let scanned = false;
  // the topmost groups that are small (fit in a few metres) but made of many meshes
  function scan() {
    items = [];
    root.updateMatrixWorld(true);
    const add = (o, r, cx, cz) => {
      o.updateWorldMatrix(true, false);
      o.getWorldPosition(wp);
      items.push({ o, r, dist: r < 1.6 ? near : far, off: false, cx: cx - wp.x, cz: cz - wp.z });
    };
    const visit = (o) => {
      if (o.isInstancedMesh || o.isLight || o.isCamera || o.userData.noCull) return;
      // a lone small mesh (a prop, a lamp, a drone): one draw call each, and there are thousands
      if (o.isMesh || o.isPoints || o.isLine) {
        if (!o.geometry) return;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
        if (sph.radius <= 3.6 && o.children.length === 0) add(o, sph.radius, sph.center.x, sph.center.z);
        return;
      }
      let meshes = 0;
      o.traverse((c) => {
        if (c.isMesh && !c.isInstancedMesh) meshes++;
      });
      if (meshes >= 2) {
        box.setFromObject(o);
        if (!box.isEmpty()) {
          box.getBoundingSphere(sph);
          if (sph.radius <= 3.6) {
            add(o, sph.radius, sph.center.x, sph.center.z);
            return;
          }
        }
      }
      for (const c of o.children) visit(c);
    };
    for (const c of root.children) visit(c);
  }
  function set(it, off) {
    it.off = off;
    it.o.traverse((c) => {
      if (!(c.isMesh || c.isSprite || c.isPoints || c.isLine)) return;
      if (off) {
        if (c.userData._layers === undefined) c.userData._layers = c.layers.mask;
        c.layers.set(OFF);
      } else if (c.userData._layers !== undefined) {
        c.layers.mask = c.userData._layers;
        delete c.userData._layers;
      }
    });
  }
  return {
    get count() {
      return items.length;
    },
    hidden: () => items.filter((i) => i.off).length,
    // t: seconds since start; checks a slice of the list every frame. `reach` stretches the
    // distances (the overview camera sees much further)
    update(t, camera, reach = 1) {
      if (!scanned) {
        if (t < 3) return;
        scan();
        scanned = true;
      }
      if (!items.length) return;
      camera.getWorldPosition(wp);
      const cx = wp.x;
      const cz = wp.z;
      const n = Math.ceil(items.length / 10);
      for (let i = 0; i < n; i++) {
        const it = items[k++ % items.length];
        it.o.getWorldPosition(wp);
        const d = Math.hypot(wp.x + it.cx - cx, wp.z + it.cz - cz);
        // a little slack either way, so nothing flickers at the edge
        const D = it.dist * reach;
        if (!it.off && d > D + 6) set(it, true);
        else if (it.off && d < D) set(it, false);
      }
    },
  };
}
