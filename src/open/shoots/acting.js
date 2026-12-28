// What bodies do in the productions. Every key you press happens on the person first: hands that reach real
// points, props that sit in them, legs that keep walking while the arms are busy, and a wind you lean into.
// Settings a pose reads off the person `p`:
//   pace  how fast they're going       u     how far through a one-off action (0 to 1)
//   cup   hands round the flame, 0..1  gust  how hard the wind is on them, 0..1; windA: from where, off their nose
import * as THREE from 'three';
import { registerPose, reach, LEG } from '../../characters.js';
import { CHEST_Y } from '../../charbody.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (u) => ((u = clamp(u)), u * u * (3 - 2 * u));
const mix = (a, b, u) => a + (b - a) * u;
const bell = (u, a = 0.3, b = 0.7) => ease(u / a) * (1 - ease((u - b) / (1 - b))); // up by a, down again from b
const LEAN = 0.45; // (how much of a chest bend the spine takes: see settle() in characters.js)
const L1 = 0.3;
const L2 = 0.315; // (to the palm, not the wrist)

// put a hand on a point, measured from the chest: x to their armR side, y up, z ahead
export function hand(a, x, y, z, flare = 0.2) {
  const s = a.shoulder.position;
  let tx = x - s.x;
  let ty = y - s.y;
  let tz = z - s.z;
  const d = Math.hypot(tx, ty, tz) || 0.01;
  const D = clamp(d, 0.09, L1 + L2 - 0.004);
  (tx *= D / d), (ty *= D / d), (tz *= D / d);
  const e = -(Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1)));
  const Y = L1 + L2 * Math.cos(e);
  const Z = -L2 * Math.sin(e);
  const w = Z / (Math.abs(Y) + Z);
  // out at the elbow a little, and across the body with whatever's left over
  const r = Math.asin(clamp((tx * (1 - w)) / (Math.abs(Y) < 0.05 ? 0.05 : Y), -0.98, 0.98)) + a.side * flare * w;
  const A = Y * Math.sin(r);
  const R = Math.hypot(A, Z) || 0.001;
  const b = Math.asin(clamp(tx / R, -0.999, 0.999)) - Math.atan2(A, Z);
  let sh = Math.atan2(tz, ty) - Math.atan2(Z * Math.cos(b) - A * Math.sin(b), -Y * Math.cos(r));
  while (sh > 1.9) sh -= Math.PI * 2;
  while (sh < -4.4) sh += Math.PI * 2;
  a.shoulder.rotation.set(sh, b, r);
  a.elbow.rotation.set(e, 0, 0);
}
// a point off the ground in front of them, in the same terms, for a body bent by `lean` with its hips at hy
function low(y, z, hy, lean, hz = 0) {
  const cy = hy + CHEST_Y * Math.cos(LEAN * lean);
  const cz = hz + CHEST_Y * Math.sin(LEAN * lean);
  const [dy, dz] = [y - cy, z - cz];
  return [dy * Math.cos(lean) + dz * Math.sin(lean), -dy * Math.sin(lean) + dz * Math.cos(lean)];
}
// [[when, x, y, z], …]: a hand's way through an action
function way(keys, u) {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < u) i++;
  const [a, b] = [keys[i - 1], keys[i]];
  const k = ease((u - a[0]) / Math.max(0.001, b[0] - a[0]));
  return a.slice(1).map((v, j) => mix(v, b[j + 1], k));
}
// feet that stay where they are while the hips go down
function plant({ hips, legL, legR }, drop, fl = [0, 0], fr = [0, 0], up = 0) {
  hips.position.y = 0.95 - drop;
  for (const [leg, [fx, fz]] of [[legL, fl], [legR, fr]]) {
    const dy = -(hips.position.y - 0.06) + up;
    const [h, k] = reach(LEG, dy, fz - hips.position.z, 1);
    leg.hip.rotation.set(h, 0, Math.atan2(fx - hips.position.x, -dy));
    leg.knee.rotation.x = k;
  }
}
// walking, running or in the air, from the waist down
function stride(p, { hips, chest, legL, legR }, ph) {
  const v = p.pace || 0;
  if ((p.aloft || 0) > 0.14) {
    legL.hip.rotation.x = -0.6;
    legR.hip.rotation.x = -0.1;
    legL.knee.rotation.x = 1.0;
    legR.knee.rotation.x = 0.6;
    return 0;
  }
  const a = Math.min(1, v / 2.2);
  if (a < 0.05) {
    // (standing still is never quite still)
    hips.position.x = Math.sin(ph * 0.7) * 0.012;
    plant({ hips, legL, legR }, 0.012, [-0.03, 0.02], [0.03, -0.02]);
    return 0;
  }
  const run = clamp((v - 4.5) / 3);
  const w = p.stride ?? ph * (4.2 + v * 1.05);
  const [s, c] = [Math.sin(w), Math.cos(w)];
  const amp = 0.5 + run * 0.35;
  legL.hip.rotation.x = -s * amp * a;
  legR.hip.rotation.x = s * amp * a;
  legL.knee.rotation.x = (Math.max(0, c) * (0.9 + run * 0.7) + 0.08) * a;
  legR.knee.rotation.x = (Math.max(0, -c) * (0.9 + run * 0.7) + 0.08) * a;
  hips.position.y = 0.95 + Math.abs(c) * (0.03 + run * 0.045) * a;
  hips.rotation.y = s * 0.08 * a;
  chest.rotation.y = -s * 0.08 * a;
  chest.rotation.x = 0.04 + run * 0.16;
  return Math.abs(c) * a;
}
// the wind on somebody: into it, and shoved about by it
function blown(p, { hips, chest, head }, t) {
  const g = p.gust || 0;
  if (g < 0.01) return 0;
  const a = p.windA || 0;
  const k = g * (0.85 + Math.sin(t * 11) * 0.1 + Math.sin(t * 17.3) * 0.08);
  chest.rotation.x += Math.cos(a) * 0.3 * k;
  chest.rotation.z -= Math.sin(a) * 0.26 * k;
  hips.position.x -= Math.sin(a) * 0.05 * k;
  head.rotation.x += 0.2 * k;
  return k;
}

const SIDES = (P) => [[P.armL, -1], [P.armR, 1]];

// ---------- things you carry ----------
// the lamp, on one palm; the other hand hovers, and comes round it the moment you cup it
registerPose('cLamp', (p, P, ph, t) => {
  stride(p, P, ph);
  const c = ease(p.cup || 0);
  const k = blown(p, P, t);
  P.chest.rotation.x += 0.44 * c;
  P.head.rotation.x += 0.16 + 0.16 * c;
  P.chest.rotation.y += -Math.sin(p.windA || 0) * 0.5 * c;
  if (p.pace < 0.3) P.hips.position.y -= 0.05 * c, P.legL.knee.rotation.x += 0.2 * c, P.legR.knee.rotation.x += 0.2 * c, P.legL.hip.rotation.x -= 0.1 * c, P.legR.hip.rotation.x -= 0.1 * c;
  const shake = Math.sin(t * 23) * 0.006 * k;
  hand(P.armL, -0.035 + shake, mix(-0.02, -0.03, c), mix(0.4, 0.3, c), 0.25);
  // out to the side and in again, so it reads as a clap closing
  hand(P.armR, mix(0.17, 0.05, c) + Math.sin(c * Math.PI) * 0.13, mix(-0.06, 0.15, c), mix(0.3, 0.42, c), 0.3 + c * 0.3);
}, [0.1, 0.5]);
// down on a knee, the flame along the row of them
registerPose('cLight', (p, P, ph) => {
  const u = p.u ?? 0.5;
  const k = bell(u, 0.24, 0.84);
  const over = Math.sin(clamp((u - 0.22) / 0.6) * Math.PI - Math.PI / 2);
  plant(P, 0.4 * k, [-0.04, 0.24 * k], [0.05, -0.34 * k], 0.02 * k);
  const lean = 0.7 * k;
  P.chest.rotation.x = lean;
  P.chest.rotation.y = over * 0.3 * k;
  P.head.rotation.x = 0.2 * k;
  const [y, z] = low(0.36, 0.5, P.hips.position.y, lean);
  hand(P.armL, mix(-0.035, over * 0.22 - 0.05, k), mix(-0.02, y, k), mix(0.4, z, k), 0.25);
  hand(P.armR, mix(0.17, over * 0.2 + 0.16, k), mix(-0.06, y + 0.06, k), mix(0.3, z - 0.05, k), 0.4);
  void ph;
}, [0.1, 0.5]);
// a thing in both arms: `load` is half its width
registerPose('cHold', (p, P, ph, t) => {
  const b = stride(p, P, ph);
  blown(p, P, t);
  P.chest.rotation.x -= 0.1;
  const w = p.load || 0.2;
  for (const [a, s] of SIDES(P)) hand(a, s * w, -0.1 + b * 0.02, 0.36, 0.5);
}, [0.8, 0.8]);
// down for it, up with it; and the other way about
const stoop = (P, k, lean, w, tuck) => {
  plant(P, 0.42 * k, [-0.12 * k, 0.1 * k], [0.12 * k, -0.08 * k]);
  P.chest.rotation.x = lean * k;
  P.head.rotation.x = -0.12 * k;
  const [y, z] = low(0.22, 0.44, P.hips.position.y, lean * k);
  for (const [a, s] of SIDES(P)) hand(a, s * w, mix(tuck[0], y, k), mix(tuck[1], z, k), 0.4);
};
registerPose('cPick', (p, P) => {
  const u = p.u ?? 0.5;
  stoop(P, u < 0.5 ? ease(u / 0.42) : 1 - ease((u - 0.5) / 0.5), 0.95, mix(0.26, p.load || 0.2, ease(u * 2)), u < 0.5 ? [-0.24, 0.16] : [-0.1, 0.36]);
}, [0.7, 0.7]);
registerPose('cPut', (p, P) => {
  const u = p.u ?? 0.5;
  stoop(P, u < 0.55 ? ease(u / 0.5) : 1 - ease((u - 0.55) / 0.45), 0.95, mix(p.load || 0.2, 0.28, ease((u - 0.5) * 3)), u < 0.55 ? [-0.1, 0.36] : [-0.24, 0.16]);
}, [0.7, 0.7]);

// ---------- things you do ----------
const THROW = [[0, 0.2, -0.2, 0.15], [0.3, 0.42, 0.42, -0.16], [0.42, 0.34, 0.56, 0.02], [0.56, 0.06, 0.34, 0.52], [0.72, -0.14, -0.06, 0.4], [1, 0.2, -0.24, 0.14]];
registerPose('cThrow', (p, P, ph) => {
  const u = p.u ?? 0;
  stride(p, P, ph);
  const k = bell(u, 0.25, 0.7);
  P.chest.rotation.y = mix(0, u < 0.42 ? 0.6 : -0.5, k);
  P.chest.rotation.x += (u < 0.42 ? -0.16 : 0.24) * k;
  hand(P.armR, ...way(THROW, u), 0.4);
  hand(P.armL, mix(-0.2, -0.3, k), mix(-0.24, 0.16, k * (u < 0.5 ? 1 : 0.3)), mix(0.14, 0.38, k), 0.4);
}, [0.35, 0.5]);
// a bucket, from the hip, with everything you've got
const HEAVE = [[0, 0.12, -0.14, 0.28], [0.34, 0.34, -0.26, -0.02], [0.56, 0.1, 0.2, 0.5], [0.72, -0.02, 0.4, 0.44], [1, 0.12, -0.14, 0.28]];
registerPose('cHeave', (p, P) => {
  const u = p.u ?? 0;
  const k = bell(u, 0.3, 0.72);
  plant(P, 0.14 * k * (u < 0.5 ? 1 : 0.4), [-0.12, 0.12 * k], [0.12, -0.16 * k]);
  P.chest.rotation.y = (u < 0.42 ? 0.7 : -0.35) * k;
  P.chest.rotation.x = (u < 0.42 ? 0.2 : -0.12) * k;
  const [x, y, z] = way(HEAVE, u);
  hand(P.armR, x + 0.08, y, z, 0.3);
  hand(P.armL, x - 0.1, y + 0.03, z, 0.3);
}, [1.2, 1.2]);
registerPose('cKick', (p, P) => {
  const u = p.u ?? 0;
  const back = bell(clamp(u / 0.45), 0.5, 0.7);
  const go = bell(clamp((u - 0.3) / 0.6), 0.25, 0.45);
  P.hips.position.y = 0.94;
  P.legL.hip.rotation.x = -0.12;
  P.legL.knee.rotation.x = 0.24;
  P.legR.hip.rotation.x = 0.6 * back - 1.45 * go;
  P.legR.knee.rotation.x = 1.3 * back + 0.16 * go;
  P.chest.rotation.x = 0.14 * back - 0.34 * go;
  P.chest.rotation.y = 0.3 * go;
  hand(P.armL, -0.42, 0.12 + 0.1 * go, 0.22 - 0.2 * back, 0.3);
  hand(P.armR, 0.44, 0.1, -0.05 - 0.2 * go, 0.3);
}, [0.9, 0.9]);
// your whole weight on something that doesn't want to move
registerPose('cPush', (p, P, ph) => {
  const u = p.u ?? 0.5;
  const k = bell(u, 0.2, 0.86);
  const s = Math.sin(ph * 7);
  P.hips.position.z = -0.1 * k;
  plant(P, 0.12 * k, [-0.05, -0.18 * k + s * 0.2 * k], [0.05, -0.18 * k - s * 0.2 * k], Math.abs(s) * 0.02 * k);
  P.chest.rotation.x = 0.52 * k;
  P.head.rotation.x = 0.1 * k;
  for (const [a, q] of SIDES(P)) hand(a, q * 0.19, mix(-0.2, 0.3, k), mix(0.14, 0.44, k), 0.3);
}, [0.05, 0.05]);
// a big lever: up to it, and hang off it
registerPose('cLever', (p, P) => {
  const u = p.u ?? 0;
  const up = ease(u / 0.28);
  const dn = ease((u - 0.32) / 0.2);
  const off = 1 - ease((u - 0.72) / 0.28);
  plant(P, 0.16 * dn * off, [-0.1, 0.1], [0.1, -0.12]);
  P.chest.rotation.x = (-0.12 * up + 0.44 * dn) * off;
  P.head.rotation.x = (-0.2 * up + 0.3 * dn) * off;
  const y = mix(-0.24, mix(0.52, -0.04, dn), up * off);
  hand(P.armR, 0.07, y, mix(0.14, 0.4, up * off), 0.25);
  hand(P.armL, -0.05, y + 0.02, mix(0.14, 0.4, up * off), 0.25);
}, [1.3, 1.3]);
// a button that matters
registerPose('cPress', (p, P) => {
  const u = p.u ?? 0;
  const up = bell(u, 0.34, 0.42);
  const dn = bell(clamp((u - 0.34) / 0.66), 0.22, 0.6);
  plant(P, 0.08 * dn, [-0.06, 0.12], [0.06, -0.12]);
  P.chest.rotation.x = -0.14 * up + 0.42 * dn;
  P.chest.rotation.y = 0.3 * up - 0.2 * dn;
  P.head.rotation.x = 0.16 * dn;
  hand(P.armR, 0.14, mix(-0.24, 0.52, up) + 0.14 * dn, mix(0.14, 0.2, up) + 0.3 * dn, 0.35);
  hand(P.armL, -0.24, -0.2 + 0.1 * dn, 0.12 + 0.12 * dn, 0.5);
}, [0.35, 0.1]);
// a cloth off something: hold of it, and away
registerPose('cPull', (p, P) => {
  const u = p.u ?? 0;
  const on = ease(u / 0.3);
  const go = ease((u - 0.38) / 0.24);
  const off = 1 - ease((u - 0.76) / 0.24);
  plant(P, 0.12 * on * off, [-0.08, 0.22 * on * (1 - go * 2) * off], [0.08, -0.2 * on * (1 - go * 2) * off]);
  P.chest.rotation.x = (0.36 * on - 0.56 * go) * off;
  P.chest.rotation.y = 0.6 * go * off;
  for (const [a, s] of SIDES(P)) hand(a, s * 0.1 + 0.2 * go * off, mix(-0.22, mix(0.22, 0.36, go), on * off), mix(0.14, mix(0.5, 0.12, go), on * off), 0.4);
}, [1.4, 1.4]);
// putting something right that's as tall as you are
registerPose('cMend', (p, P, ph) => {
  const u = p.u ?? 0.5;
  const k = bell(u, 0.18, 0.86);
  const s = Math.sin(ph * 16) * 0.05 * k;
  P.hips.position.y = 0.95 + 0.03 * k;
  P.chest.rotation.x = -0.1 * k;
  P.chest.rotation.z = s * 0.8;
  P.head.rotation.x = -0.24 * k;
  for (const [a, q] of SIDES(P)) hand(a, q * mix(0.2, 0.2 + s, k), mix(-0.24, 0.42 + q * s, k), mix(0.14, 0.42, k), 0.4);
}, [0.5, 0.5]);
// the phone, up in front of you in both hands, and a thumb
registerPose('cFilm', (p, P, ph, t) => {
  stride(p, P, ph);
  const tap = Math.max(0, 1 - Math.abs((p.u ?? 0) - 0.5) * 8);
  P.head.rotation.x += 0.02;
  P.chest.rotation.x += 0.04 + tap * 0.05;
  hand(P.armR, 0.07, 0.24 + Math.sin(t * 1.9) * 0.01, 0.4, 0.5);
  hand(P.armL, -0.05 + tap * 0.05, 0.2 + Math.sin(t * 1.9) * 0.01, 0.4 - tap * 0.03, 0.5);
}, [0.9, 1.1]);
// a ringing phone, answered
registerPose('cCall', (p, P, ph, t) => {
  stride(p, P, ph);
  const s = p.says ? 1 : 0.35;
  hand(P.armR, 0.15, 0.4, 0.13, 0.7);
  hand(P.armL, -0.26, -0.06 + Math.sin(t * 3.1) * 0.09 * s, 0.24 + Math.sin(t * 2.3) * 0.07 * s, 0.4);
  P.head.rotation.z = 0.12;
  P.head.rotation.x = Math.sin(t * 2.6) * 0.06 * s;
  P.hips.rotation.y = Math.sin(t * 0.6) * 0.14;
}, [0.3, 1.2]);
// two sticks and a load on the end of a rope
registerPose('cJoy', (p, P) => {
  const [x, y] = [p.jx || 0, p.jy || 0];
  plant(P, 0.05 + Math.abs(x) * 0.03, [-0.13, 0.05], [0.13, -0.05]);
  P.hips.position.x = x * 0.05;
  P.chest.rotation.set(0.12 - y * 0.12, -x * 0.12, -x * 0.13);
  P.head.rotation.x = p.lookUp ?? -0.28;
  hand(P.armL, -0.13 + x * 0.05, -0.05, 0.34, 0.35);
  hand(P.armR, 0.13, -0.05 + Math.abs(y) * 0.01, 0.34 + y * 0.055, 0.35);
}, [1.2, 1.2]);
// headset on, a hand to it, and the other calls it
registerPose('cCue', (p, P, ph) => {
  const u = p.u ?? 1;
  const up = ease(u / 0.18) * (1 - ease((u - 0.24) / 0.12));
  const go = ease((u - 0.24) / 0.12) * (1 - ease((u - 0.66) / 0.34));
  plant(P, 0.02 + 0.07 * go, [-0.08, 0.1], [0.08, -0.1]);
  P.chest.rotation.x = 0.03 + 0.18 * go;
  P.chest.rotation.y = 0.24 * up - 0.18 * go;
  P.head.rotation.x = Math.sin(ph * 5) * 0.03;
  hand(P.armL, -0.17, 0.42, 0.1, 0.8);
  hand(P.armR, 0.24 - 0.12 * go, mix(-0.1, 0.62, up) + 0.32 * go, mix(0.24, 0.1, up) + 0.32 * go, 0.4);
}, [0.6, 0.1]);

// a roller on a pole: `stroke` is where it is on the wall, -1 to 1
registerPose('cRoller', (p, P, ph, t) => {
  const s = p.stroke || 0;
  const k = blown(p, P, t);
  plant(P, 0.08 - s * 0.07, [-0.16, 0.08], [0.16, -0.12]);
  P.chest.rotation.x += 0.05 - s * 0.16;
  P.chest.rotation.y += 0.16;
  P.head.rotation.x -= 0.1 + s * 0.24;
  hand(P.armL, -0.02 + k * 0.03, 0.2 + s * 0.2, 0.42, 0.4);
  hand(P.armR, 0.12, -0.1 + s * 0.17, 0.26, 0.5);
}, [1.4, 1.4]);
// hanging on to the ropes while the whole cradle goes for a walk
registerPose('cBrace', (p, P, ph, t) => {
  const k = blown(p, P, t);
  plant(P, 0.2, [-0.26, 0.06], [0.26, -0.1]);
  P.chest.rotation.x += 0.2;
  P.head.rotation.x += 0.2;
  const s = Math.sin(t * 17) * 0.012 * k;
  hand(P.armL, -0.46, 0.26 + s, 0.16, 0);
  hand(P.armR, 0.46, 0.26 - s, 0.16, 0);
}, [1.5, 1.5]);
// covered in the other fellow's paint
registerPose('cSplat', (p, P, ph, t) => {
  const f = Math.sin(t * 13);
  plant(P, 0.1, [-0.2, 0], [0.2, 0]);
  P.chest.rotation.x = 0.3;
  P.head.rotation.x = 0.3;
  P.head.rotation.y = f * 0.4;
  hand(P.armL, -0.4, 0.08 + f * 0.12, 0.16, 0.2);
  hand(P.armR, 0.4, 0.08 - f * 0.12, 0.16, 0.2);
}, [0.1, 0.1]);

// ---------- cricket ----------
// hands [x, y, z], then which way the bat points from them
export const BAT = [
  [0, 0.14, -0.2, 0.3, 0.12, -0.96, 0.24], [0.2, 0.3, 0.2, 0.0, 0.5, 0.5, -0.7], [0.36, 0.24, -0.1, 0.24, 0.5, -0.85, 0.1],
  [0.5, 0.04, -0.1, 0.44, -0.1, -0.5, 0.86], [0.7, -0.2, 0.34, 0.26, -0.7, 0.66, 0.2], [0.86, -0.22, 0.36, 0.2, -0.7, 0.66, 0.0], [1, 0.14, -0.2, 0.3, 0.12, -0.96, 0.24],
];
registerPose('cBat', (p, P, ph) => {
  const u = p.u ?? 0;
  const go = bell(u, 0.3, 0.8);
  const tap = p.u > 0 && p.u < 1 ? 0 : Math.max(0, Math.sin(ph * 4)) * 0.03;
  const [x, y, z] = way(BAT, u);
  P.hips.position.z = -0.03 + 0.08 * ease((u - 0.3) / 0.2) * go;
  plant(P, 0.13 + 0.05 * go, [-0.2, 0.18 * go], [0.2, -0.06]);
  P.chest.rotation.x = 0.36 - 0.24 * ease((u - 0.5) / 0.2) * go;
  P.chest.rotation.y = (u < 0.36 ? 0.55 : -0.7) * go;
  P.head.rotation.x = -0.24;
  P.head.rotation.y = p.watch || 0;
  hand(P.armR, x + 0.02, y - 0.05 + tap, z, 0.4);
  hand(P.armL, x - 0.02, y + 0.05 + tap, z, 0.4);
}, [1.5, 1.5]);
export const batAim = (u) => way(BAT, u);
// in off a few steps, over the shoulder, and through
const ARMOVER = [[0, 0.22, -0.1, 0.3], [0.3, 0.3, -0.3, -0.2], [0.5, 0.26, 0.6, 0.06], [0.64, 0.05, 0.2, 0.5], [0.8, -0.16, -0.24, 0.24], [1, 0.2, -0.24, 0.14]];
registerPose('cBowl', (p, P, ph) => {
  const u = p.u ?? 0;
  const k = bell(u, 0.2, 0.8);
  if (u < 0.3) stride(p, P, ph);
  else plant(P, 0.12 * k, [-0.05, 0.36 * k], [0.05, -0.36 * k]);
  P.chest.rotation.x += (u < 0.45 ? -0.2 : 0.5) * k;
  P.chest.rotation.y = (u < 0.45 ? 0.5 : -0.4) * k;
  hand(P.armR, ...way(ARMOVER, u), 0.1);
  hand(P.armL, -0.24, mix(-0.1, u < 0.45 ? 0.6 : -0.2, k), mix(0.2, u < 0.45 ? 0.3 : -0.1, k), 0.2);
}, [0.35, 0.9]);

// ---------- the dance: four steps nobody could mistake for each other ----------
const groove = (P, u, ph) => {
  const b = Math.abs(Math.sin(ph * 6.8));
  return [Math.min(1, u * 5), b];
};
registerPose('dUp', (p, P, ph) => {
  const [k, b] = groove(P, p.u ?? 1, ph);
  const j = Math.sin(clamp((p.u ?? 1) / 0.55) * Math.PI);
  plant(P, 0.05 + b * 0.05 * (1 - j), [-0.14, 0], [0.14, 0]);
  P.hips.position.y += j * 0.2;
  P.head.rotation.x = -0.2;
  for (const [a, s] of SIDES(P)) hand(a, s * mix(0.2, 0.2, k), mix(0, 0.82, k), 0.08 + b * 0.05, 0.1);
}, [0.05, 0.05]);
registerPose('dLeft', (p, P, ph) => {
  const [k, b] = groove(P, p.u ?? 1, ph);
  P.hips.position.x = 0.13 * k;
  plant(P, 0.1 + b * 0.03, [-0.1, 0], [0.36 * k, 0]);
  P.chest.rotation.z = -0.3 * k;
  P.head.rotation.z = -0.12 * k;
  hand(P.armR, mix(0.2, 0.74, k), 0.42 + b * 0.06, 0.1, 0);
  hand(P.armL, -0.22, -0.18, 0.06, 1.2);
}, [0.8, 0.05]);
registerPose('dRight', (p, P, ph) => {
  const [k, b] = groove(P, p.u ?? 1, ph);
  P.hips.position.x = -0.13 * k;
  plant(P, 0.1 + b * 0.03, [-0.36 * k, 0], [0.1, 0]);
  P.chest.rotation.z = 0.3 * k;
  P.head.rotation.z = 0.12 * k;
  hand(P.armL, mix(-0.2, -0.74, k), 0.42 + b * 0.06, 0.1, 0);
  hand(P.armR, 0.22, -0.18, 0.06, 1.2);
}, [0.05, 0.8]);
registerPose('dDown', (p, P, ph) => {
  const [k, b] = groove(P, p.u ?? 1, ph);
  plant(P, 0.34 * k + b * 0.05, [-0.24, 0.05], [0.24, 0.05]);
  P.chest.rotation.x = 0.42 * k;
  P.chest.rotation.z = Math.sin(ph * 13.6) * 0.13;
  P.head.rotation.x = -0.3 * k;
  const s = Math.sin(ph * 13.6) * 0.09;
  hand(P.armL, -0.12, 0.02 + s, 0.34, 0.9);
  hand(P.armR, 0.12, 0.02 - s, 0.34, 0.9);
}, [1.4, 1.4]);
registerPose('dMiss', (p, P, ph) => {
  const k = bell(p.u ?? 0.5, 0.2, 0.6);
  P.hips.rotation.y = 0.5 * k;
  plant(P, 0.12 * k, [-0.02, 0.24 * k], [0.02, -0.1]);
  P.chest.rotation.z = Math.sin(ph * 22) * 0.12 * k;
  hand(P.armL, -0.45, 0.1 + 0.2 * k, 0.1, 0);
  hand(P.armR, 0.45, 0.1 - 0.1 * k, 0.1, 0);
}, [0.1, 0.1]);

// ---------- at the wheel ----------
// on a low stool, elbows on knees, hands on the clay. `clayAt`: [half its width there, how high, how far ahead]
registerPose('cWheel', (p, P, ph, t) => {
  const [r, y, z] = p.clayAt || [0.3, 0.6, 0.62];
  const lean = 0.5 + (0.75 - y) * 0.35;
  P.hips.position.y = 0.46;
  for (const [leg, s] of [[P.legL, -1], [P.legR, 1]]) {
    leg.hip.rotation.set(-1.35, 0, s * 0.62);
    leg.knee.rotation.x = 1.5;
  }
  P.chest.rotation.x = lean;
  P.chest.rotation.y = Math.sin(t * 1.3) * 0.02;
  P.head.rotation.x = 0.05;
  const [cy, cz] = low(y, z, 0.46, lean);
  const s = Math.sin(t * 19) * 0.004 + (p.squeeze || 0) * -0.012;
  for (const [a, q] of SIDES(P)) hand(a, q * (r + 0.045 + s), cy, cz, 0.6);
}, [0.5, 0.5]);

// ---------- weather, and everybody in it ----------
// an arm across the face, clothes held down
registerPose('cShield', (p, P, ph, t) => {
  stride(p, P, ph);
  const k = Math.max(0.5, p.gust || 0);
  const w = Math.sin(t * 9) * 0.02;
  P.chest.rotation.x += 0.3 * k;
  P.chest.rotation.y += 0.3 * k;
  P.head.rotation.x += 0.2;
  P.legL.knee.rotation.x += 0.16;
  hand(P.armR, 0.0, 0.42 + w, 0.26, 1.1);
  hand(P.armL, -0.1, -0.16 - w, 0.22, 0.3);
}, [0.9, 0.2]);

// ---------- talking with your hands ----------
const seatIt = (p, P) => {
  if (!p.seated) return;
  P.hips.position.y = 0.5;
  P.legL.hip.rotation.set(-1.3, 0, -0.15);
  P.legR.hip.rotation.set(-1.3, 0, 0.15);
  P.legL.knee.rotation.x = P.legR.knee.rotation.x = 1.25;
};
const talks = {
  // making a point, in beats
  cSay: (P, t) => {
    const b = Math.max(0, Math.sin(t * 5.2)) ** 2;
    const w = Math.sin(t * 0.9);
    hand(P.armR, 0.24 + w * 0.06, 0.0 + b * 0.14, 0.34 + b * 0.05, 0.3);
    hand(P.armL, -0.22 + w * 0.05, -0.12 + b * 0.05, 0.28, 0.3);
    P.head.rotation.x = b * 0.09;
    P.head.rotation.y = w * 0.16;
    P.chest.rotation.y = w * 0.1;
  },
  // both palms up: well?
  cAsk: (P, t) => {
    const k = ease(Math.sin(t * 1.7) * 0.8 + 0.7);
    for (const [a, s] of SIDES(P)) hand(a, s * mix(0.2, 0.4, k), mix(-0.12, 0.08, k), 0.28, 0.1);
    P.head.rotation.z = Math.sin(t * 1.7) * 0.13;
    P.head.rotation.x = -0.07;
    P.chest.rotation.x = -0.05 * k;
  },
  // arms, volume, all of it
  cBig: (P, t) => {
    const b = Math.max(0, Math.sin(t * 6.4));
    hand(P.armR, 0.42, 0.34 + b * 0.24, 0.2, 0.1);
    hand(P.armL, -0.42, 0.3 + (1 - b) * 0.2, 0.2, 0.1);
    P.chest.rotation.x = 0.08 + b * 0.1;
    P.head.rotation.x = -0.1 + b * 0.08;
    P.hips.position.y += b * 0.03;
  },
  // not sure about this: a hand to the neck, a look at the floor
  cShy: (P, t) => {
    hand(P.armR, 0.03, 0.31, 0.2, 0.7);
    hand(P.armL, 0.04, -0.02, 0.24, 0.5);
    P.head.rotation.x = 0.2 + Math.sin(t * 1.4) * 0.06;
    P.head.rotation.z = 0.12;
    P.chest.rotation.z = Math.sin(t * 0.8) * 0.04;
  },
};
for (const [id, fn] of Object.entries(talks)) registerPose(id, (p, P, ph, t) => {
  stride(p, P, ph);
  fn(P, t + p.phase);
  blown(p, P, t);
  seatIt(p, P);
}, [0.15, 0.15]);
// what they do when it's you talking, or when they've just heard it
registerPose('cHear', (p, P, ph, t) => {
  stride(p, P, ph);
  const n = Math.max(0, Math.sin(t * 2.2 + p.phase)) ** 3;
  P.head.rotation.x = 0.05 + n * 0.13;
  P.chest.rotation.y = Math.sin(t * 0.5 + p.phase) * 0.06;
  hand(P.armL, -0.1, -0.03, 0.24, 0.6);
  hand(P.armR, 0.06, 0.02, 0.27, 0.6);
  seatIt(p, P);
}, [0.6, 0.6]);
registerPose('cReply', (p, P, ph) => {
  stride(p, P, ph);
  const k = bell(p.u ?? 0.5, 0.25, 0.7);
  hand(P.armR, mix(0.2, 0.26, k), mix(-0.24, 0.12, k), mix(0.12, 0.42, k), 0.2);
  P.head.rotation.x = Math.sin((p.u ?? 0) * 12) * 0.08 * k;
  P.chest.rotation.x += 0.07 * k;
}, [0.3, 0.05]);
registerPose('cYes', (p, P, ph) => {
  stride(p, P, ph);
  const k = bell(p.u ?? 0.5, 0.2, 0.7);
  const s = Math.sin((p.u ?? 0) * 19) * 0.06 * k;
  hand(P.armR, mix(0.24, 0.36, k), mix(-0.24, 0.6 + s, k), mix(0.12, 0.22, k), 0.1);
  P.hips.position.y -= 0.05 * k;
  P.head.rotation.x = -0.12 * k;
}, [0.35, 1.6]);
registerPose('cNo', (p, P, ph) => {
  stride(p, P, ph);
  const k = bell(p.u ?? 0.5, 0.2, 0.75);
  for (const [a, s] of SIDES(P)) hand(a, s * mix(0.2, 0.1, k), mix(-0.24, 0.42, k), mix(0.12, 0.12, k), 0.9);
  P.head.rotation.x = 0.26 * k;
  P.head.rotation.y = Math.sin((p.u ?? 0) * 15) * 0.2 * k;
}, [0.3, 0.3]);
// work that goes on behind you
registerPose('cPaintLow', (p, P, ph, t) => {
  plant(P, 0.5, [-0.1, 0.2], [0.14, -0.24], 0.02);
  P.chest.rotation.x = 0.55;
  P.head.rotation.x = 0.12;
  const [y, z] = low(0.3, 0.46, 0.45, 0.55);
  hand(P.armR, 0.08 + Math.sin(t * 2.4 + p.phase) * 0.12, y + Math.sin(t * 4.8) * 0.02, z, 0.5);
  hand(P.armL, -0.16, y - 0.04, z - 0.1, 0.5);
}, [0.6, 1.3]);
registerPose('cSweep', (p, P, ph, t) => {
  const s = Math.sin(t * 2.6 + p.phase);
  plant(P, 0.05, [-0.1, 0.1], [0.1, -0.12]);
  P.chest.rotation.set(0.3, s * 0.3, 0);
  P.head.rotation.x = 0.2;
  hand(P.armL, -0.04 + s * 0.1, 0.06, 0.3, 0.5);
  hand(P.armR, 0.08 + s * 0.2, -0.2, 0.32, 0.4);
}, [1.4, 1.4]);
registerPose('cReachUp', (p, P, ph, t) => {
  const s = Math.sin(t * 3 + p.phase);
  P.hips.position.y = 0.96;
  P.head.rotation.x = -0.35;
  P.chest.rotation.x = -0.06;
  hand(P.armL, -0.1, 0.74, 0.2 + s * 0.02, 0.2);
  hand(P.armR, 0.1 + s * 0.05, 0.76, 0.2, 0.2);
}, [0.9, 0.9]);
registerPose('cSort', (p, P, ph, t) => {
  const s = Math.sin(t * 3.4 + p.phase);
  P.chest.rotation.set(0.24, s * 0.22, 0);
  P.head.rotation.x = 0.26;
  hand(P.armR, 0.1 + s * 0.2, -0.12 + Math.max(0, Math.cos(t * 3.4 + p.phase)) * 0.1, 0.38, 0.4);
  hand(P.armL, -0.16 + s * 0.08, -0.13, 0.36, 0.4);
}, [0.5, 0.7]);

// ---------- over whatever else you're doing (on a bike, say): one arm's worth ----------
export function throwOver(P, u, side = 1) {
  const k = bell(u, 0.22, 0.72);
  if (k < 0.01) return;
  const a = side > 0 ? P.armR : P.armL;
  const was = [a.shoulder.rotation.x, a.shoulder.rotation.y, a.shoulder.rotation.z, a.elbow.rotation.x];
  const [x, y, z] = way(THROW, u);
  hand(a, side * Math.max(0.1, x + 0.12), y, z, 0.3);
  a.shoulder.rotation.set(mix(was[0], a.shoulder.rotation.x, k), mix(was[1], a.shoulder.rotation.y, k), mix(was[2], a.shoulder.rotation.z, k));
  a.elbow.rotation.x = mix(was[3], a.elbow.rotation.x, k);
  P.chest.rotation.y += side * (u < 0.42 ? 0.4 : -0.35) * k;
  P.head.rotation.y += side * 0.7 * k;
}

// something long held in both hands: `o` lies along +z, its back end in one of them and out through the other
const [LA, LB] = [new THREE.Vector3(), new THREE.Vector3()];
export function alongHands(p, o, back = 0.12) {
  for (const [a, v] of [[p.parts.armR, LA], [p.parts.armL, LB]]) a.wrist.updateWorldMatrix(true, false), a.wrist.localToWorld(v.set(0, -0.06, 0.015));
  o.position.copy(LA);
  o.lookAt(LB);
  o.translateZ(-back);
}

// which way somebody talks, from what they're saying
export function manner(text, n) {
  if (/[A-Z]{4,}|!/.test(text)) return 'cBig';
  if (/^\s*…|\.\.\.|…/.test(text)) return 'cShy';
  if (/\?\s*$/.test(text)) return 'cAsk';
  return n % 3 === 2 ? 'cAsk' : 'cSay';
}

// ---------- your own body, as the scripts see it ----------
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
export function createActing(player, state, C) {
  const A = {
    // what your hands are busy with while you walk about; null: nothing
    hands: null,
    listen: null, // somebody talking to you
    one: null, // the thing you're doing right now: { name, t0, secs, still }
    do(name, secs = 0.8, still = false) {
      A.one = { name, t0: C.time, secs, still };
    },
    get still() { return !!A.one?.still && C.time - A.one.t0 < A.one.secs; },
    // which pose, if the script has a say in it
    pose(speed) {
      player.pace = speed;
      player.aloft = state.air;
      const o = A.one;
      if (o) {
        player.u = clamp((C.time - o.t0) / o.secs);
        if (player.u < 1) return o.name;
        A.one = null;
      }
      return A.hands || (A.listen && speed < 0.3 ? 'cHear' : null);
    },
    over: 0,
    // (on something with wheels)
    ride(dt) {
      if (!A.over) return;
      A.over = A.over + dt / 0.62;
      if (A.over >= 1) A.over = 0;
      else throwOver(player.parts, A.over, A.side || 1);
    },
    // where your palms are, for things that sit in your hands
    palm(which, out = new THREE.Vector3()) {
      const a = which === 'L' ? player.parts.armL : player.parts.armR;
      a.wrist.updateWorldMatrix(true, false);
      return a.wrist.localToWorld(out.set(0, -0.06, 0.015));
    },
    // halfway between the two of them
    between(out) {
      A.palm('L', out);
      return out.lerp(A.palm('R', V), 0.5);
    },
    face(x, z) { state.heading = Math.atan2(x - state.pos.x, z - state.pos.z); },
    turn: (out = Q) => player.parts.chest.getWorldQuaternion(out),
    clear() {
      Object.assign(A, { hands: null, one: null, over: 0, listen: null });
      Object.assign(player, { cup: 0, gust: 0, u: 0, load: 0, stroke: 0, clayAt: null, squeeze: 0, jx: 0, jy: 0, watch: 0, says: false });
      player.look = player.lookW = 0;
    },
    // turn your head to somebody
    eye(who, dt) {
      const r = who?.root;
      let w = 0;
      if (r && player.root.visible) {
        const d = Math.atan2(r.position.x - state.pos.x, r.position.z - state.pos.z) - state.heading;
        const a = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(a) < 1.9 && Math.hypot(r.position.x - state.pos.x, r.position.z - state.pos.z) < 14) (w = 0.85), (player.look = mix(player.look || 0, clamp(a, -1.05, 1.05), Math.min(1, dt * 7)));
      }
      player.lookW = mix(player.lookW || 0, w, Math.min(1, dt * 6));
    },
  };
  return A;
}

// ---------- out in the city ----------
// something to eat: out of the one hand, with the other, three good bites
registerPose('cEat', (p, P, ph) => {
  stride(p, P, ph);
  const u = p.u ?? 0;
  const k = u > 0.92 ? 0 : Math.max(0, Math.sin((u / 0.92) * Math.PI * 6 - Math.PI / 2));
  const on = bell(u, 0.08, 0.9);
  hand(P.armR, mix(0.18, mix(0.02, 0.03, k), on), mix(-0.24, mix(-0.02, 0.33, k), on), mix(0.12, mix(0.32, 0.27, k), on), 0.6);
  hand(P.armL, mix(-0.2, -0.1, on), mix(-0.24, -0.08, on), mix(0.12, 0.33, on), 0.5);
  P.head.rotation.x = 0.16 * k + Math.sin(u * 60) * 0.03 * on * (1 - k);
}, [0.7, 0.8]);
// something to drink
registerPose('cSip', (p, P, ph) => {
  stride(p, P, ph);
  const u = p.u ?? 0;
  const on = bell(u, 0.1, 0.9);
  const k = Math.max(bell(clamp(u / 0.48), 0.4, 0.75), bell(clamp((u - 0.52) / 0.44), 0.35, 0.7));
  hand(P.armR, mix(0.2, mix(0.12, 0.02, k), on), mix(-0.24, mix(0.04, 0.33, k), on), mix(0.12, mix(0.34, 0.24, k), on), 0.6);
  hand(P.armL, -0.22, -0.22, 0.1, 0.4);
  P.head.rotation.x = -0.24 * k;
}, [1.0, 0.3]);
// a paper lantern, let go over your head
registerPose('cLoft', (p, P) => {
  const u = p.u ?? 0;
  const k = ease(clamp((u - 0.12) / 0.5)) * (1 - ease(clamp((u - 0.86) / 0.14)));
  plant(P, 0.06 * (1 - k), [-0.12, 0.06], [0.12, -0.06]);
  P.chest.rotation.x = 0.1 - 0.2 * k;
  P.head.rotation.x = -0.42 * k;
  const w = 0.13 + 0.16 * ease(clamp((u - 0.6) / 0.16)) * k;
  hand(P.armR, w, mix(-0.08, 0.62, k), mix(0.36, 0.24, k), 0.4);
  hand(P.armL, -w, mix(-0.08, 0.62, k), mix(0.36, 0.24, k), 0.4);
}, [0.6, 0.6]);
// a bow: arms wide, one across, and right down
registerPose('cBow', (p, P) => {
  const u = p.u ?? 0;
  const k = bell(u, 0.4, 0.72);
  const wide = bell(clamp(u / 0.4), 0.45, 0.7);
  plant(P, 0.05 * k, [-0.08, 0.16 * k], [0.08, -0.12 * k]);
  P.hips.position.z -= 0.1 * k;
  P.chest.rotation.x = 1.0 * k - 0.1 * wide;
  P.head.rotation.x = 0.35 * k - 0.1 * wide;
  hand(P.armR, mix(mix(0.2, 0.5, wide), 0.0, k), mix(mix(-0.24, 0.24, wide), -0.02, k), mix(0.12, 0.26, k), 0.5);
  hand(P.armL, mix(mix(-0.2, -0.5, wide), -0.48, k), mix(mix(-0.24, 0.24, wide), 0.16, k), mix(0.12, -0.12, k), 0.2);
}, [0.2, 0.2]);
// down for a closer look, hands on your knees
registerPose('cPeer', (p, P) => {
  const u = p.u ?? 0;
  const k = bell(u, 0.3, 0.78);
  plant(P, 0.16 * k, [-0.11, 0.06], [0.11, 0.0]);
  P.hips.position.z -= 0.12 * k;
  P.chest.rotation.x = 0.72 * k;
  P.head.rotation.x = -0.38 * k;
  P.head.rotation.y = Math.sin(u * 9) * 0.22 * k;
  hand(P.armR, mix(0.2, 0.13, k), mix(-0.24, -0.3, k), mix(0.12, 0.3, k), 0.5);
  hand(P.armL, mix(-0.2, -0.13, k), mix(-0.24, -0.3, k), mix(0.12, 0.3, k), 0.5);
}, [0.3, 0.3]);
