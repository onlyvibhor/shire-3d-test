// (Pink City island) the rooms answer when you walk up to things: the picture, screen or trophy in
// front of you gets a spotlight and a lit frame, and trophies rise and turn on their stands.
import * as THREE from 'three';

const REACH = 5.2;
const v = new THREE.Vector3();
const n = new THREE.Vector3();
const q = new THREE.Quaternion();

export function addExhibits(room, color, { lite = false } = {}) {
  room.group.updateMatrixWorld(true);
  const list = [];
  // flat things you can open: pictures, screens, panels
  for (const o of room.clickables) {
    if (o.geometry?.type !== 'PlaneGeometry') continue;
    const p = o.geometry.parameters;
    if (p.width < 0.7 || p.width * p.height < 0.5) continue;
    o.getWorldPosition(v);
    o.getWorldQuaternion(q);
    n.set(0, 0, 1).applyQuaternion(q);
    if (Math.abs(n.y) > 0.5) continue;
    list.push({ kind: 'flat', o, w: p.width, h: p.height, x: v.x - room.origin.x, y: v.y - room.origin.y, z: v.z - room.origin.z, nx: n.x, nz: n.z, k: 0 });
  }
  // things on stands, registered by the room: { obj, x, z, y, rise }
  for (const e of room.exhibits || []) list.push({ kind: 'stand', k: 0, seen: false, ...e, base: e.obj.position.y, turn: 0 });

  // one frame of light and one lamp for the whole room, moved to whatever you're at
  const bars = new THREE.Group();
  const barMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.7), transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const bar = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.03), barMat);
    m.userData.dynamic = true;
    bars.add(m);
    return m;
  });
  bars.visible = false;
  room.group.add(bars);
  let spot = null;
  if (!lite) {
    spot = new THREE.SpotLight('#ffe9c8', 0, 11, 0.62, 0.7, 1.2);
    room.group.add(spot, spot.target);
  }
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 1, 1, 28, 1, true),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { k: { value: 0 } },
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: 'varying vec2 u; uniform float k; void main() { float a = pow( u.y, 1.5 ) * 0.16 * k; gl_FragColor = vec4( vec3( 1.0, 0.86, 0.62 ) * a, a ); }',
    })
  );
  cone.userData.dynamic = true;
  cone.visible = false;
  room.group.add(cone);

  let cur = null;
  let glowK = 0;
  return {
    list,
    // where you are (in room coordinates) and which way you face
    update(t, dt, x, z, heading, { fx, sfx } = {}) {
      const fxX = Math.sin(heading);
      const fzZ = Math.cos(heading);
      let best = null;
      let bs = Infinity;
      for (const e of list) {
        const dx = e.x - x;
        const dz = e.z - z;
        const d = Math.hypot(dx, dz);
        const reach = e.kind === 'stand' ? 3.6 : Math.max(REACH, e.w * 0.9);
        if (d > reach) continue;
        const facing = (dx * fxX + dz * fzZ) / (d || 1);
        if (e.kind === 'flat' && (facing < 0.35 || -(dx * e.nx + dz * e.nz) < 0.3)) continue; // in front of it, and looking its way
        const s = d * (1.6 - facing) * (e === cur ? 0.8 : 1);
        if (s < bs) {
          bs = s;
          best = e;
        }
      }
      if (best !== cur) {
        // the light goes down on the last thing before it comes up on the next
        glowK = Math.max(0, glowK - dt * 7);
        if (glowK === 0) {
          cur = best;
          if (cur) {
            if (cur.kind === 'flat') {
              bars.position.set(cur.x + cur.nx * 0.03, cur.y, cur.z + cur.nz * 0.03);
              bars.rotation.y = Math.atan2(cur.nx, cur.nz);
              const b = Math.min(0.06, 0.02 + cur.w * 0.008);
              [[0, cur.h / 2, cur.w + b, b], [0, -cur.h / 2, cur.w + b, b], [cur.w / 2, 0, b, cur.h], [-cur.w / 2, 0, b, cur.h]].forEach(([bx, by, bw, bh], i) => {
                bar[i].position.set(bx, by, 0);
                bar[i].scale.set(bw, bh, 1);
              });
              spot?.position.set(cur.x + cur.nx * 2.6, Math.min(room.h - 0.5, cur.y + cur.h / 2 + 1.8), cur.z + cur.nz * 2.6);
              spot?.target.position.set(cur.x, cur.y - 0.2, cur.z);
            } else {
              const top = Math.min(room.h - 0.4, cur.y + 4.2);
              spot?.position.set(cur.x + (cur.nx || 0) * 1.2, top, cur.z + (cur.nz || 0) * 1.2 + 0.01);
              spot?.target.position.set(cur.x, cur.y, cur.z);
              cone.position.set(cur.x, (top + cur.y) / 2, cur.z);
              cone.scale.set(cur.r || 0.8, top - cur.y, cur.r || 0.8);
              if (!cur.seen) {
                cur.seen = true;
                fx?.burst({ x: room.origin.x + cur.x, y: room.origin.y + cur.y + 0.9, z: room.origin.z + cur.z }, { n: 26, speed: 2.2, colors: ['#ffd84a', '#fff1c8', '#ffb35a'], s: 0.16, t: 1.3, g: 1.2, d: 1.6, up: 0.4 });
                sfx?.('collect', { n: list.filter((e) => e.kind === 'stand' && e.seen).length });
              }
            }
          }
        }
      } else if (cur) glowK = Math.min(1, glowK + dt * 3.2);
      const flat = cur?.kind === 'flat';
      bars.visible = flat && glowK > 0.01;
      barMat.opacity = glowK * (0.8 + Math.sin(t * 3) * 0.12);
      cone.visible = !!cur && !flat && glowK > 0.01 && cur.beam !== false;
      cone.material.uniforms.k.value = glowK;
      if (spot) spot.intensity = cur ? glowK * (flat ? 3.6 : 9) : 0;
      for (const e of list) {
        if (e.kind !== 'stand') continue;
        e.k += ((e === cur ? 1 : 0) - e.k) * Math.min(1, dt * 4);
        e.obj.position.y = e.base + e.k * (e.rise ?? 0.16) + (e.k > 0.01 ? Math.sin(t * 2) * 0.025 * e.k : 0);
        e.turn += dt * e.k * 1.6;
        if (e.spin) e.obj.rotation.y = e.spin(t) + e.turn;
      }
    },
  };
}
