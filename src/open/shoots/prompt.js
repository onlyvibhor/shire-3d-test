// Step inside the prompt: an AI film made from the inside. Say what's in the room and it builds itself round
// you; lock the cameras; catch what the machine got wrong before the picture melts; cast a voice; then hold
// your nerve in court. The steps are the ones Trial of the Century was made in.
import * as THREE from 'three';
import { mix, smooth } from './kit.js';
import { Model, scallop, canvas } from './model.js';
import { makeAnimal, makeBird } from './animals.js';
import { filmCamera, spot } from './sets.js';

const O = new THREE.Vector3(3000, 0, 2400);
const W = (x, y, z) => [O.x + x, O.y + y, O.z + z];

const JUDGES = [
  { kind: 'elephant', name: 'A wise elephant', text: 'Has never forgotten a single thing. Will mention it.', color: '#8fa0ff' },
  { kind: 'owl', name: 'An owl who’s up too late', text: 'Knows everything. Slept through most of it.', color: '#ffb02e' },
  { kind: 'camel', name: 'A deeply unimpressed camel', text: 'Has already decided. Is chewing.', color: '#e8a06a' },
];
const LAWYERS = [
  { kind: 'bull', name: 'A bull in a black coat', text: 'Bangs the table. Then bangs another table.', color: '#ff5a6a' },
  { kind: 'tiger', name: 'A tiger with a point', text: 'Several points, actually. All sharp.', color: '#ff8a1e' },
  { kind: 'peacock', name: 'A peacock who loves the camera', text: 'Not here for justice. Here for the close-up.', color: '#35c7d6' },
];
const LIGHTS = [
  { name: 'Dusty afternoon sun', text: 'Long shafts through the jaali.', color: '#ffcf4a', bg: '#3a2030', hemi: ['#ffd9b0', '#7a4a4a', 0.85], sun: ['#ffc47a', 3.0, 9, 13, 5], exp: 1.02, env: 0.4, shaft: '#ffd08a' },
  { name: 'Midnight and oil lamps', text: 'Blue outside. Gold where it matters.', color: '#8fa0ff', bg: '#0d0d26', hemi: ['#6f7ae0', '#2a1c44', 0.75], sun: ['#9fb0ff', 1.5, -8, 14, 6], exp: 1.12, env: 0.35, shaft: '#7f9cff' },
  { name: 'One spotlight. It’s a show', text: 'Pink at the edges, white in the middle.', color: '#ff7ec0', bg: '#1c0a22', hemi: ['#ff9fd6', '#3a1440', 0.72], sun: ['#fff2e0', 2.8, 0, 16, 7], exp: 1.05, env: 0.4, shaft: '#ff9fd6' },
];
const VOICES = [
  { name: 'Deep as a well', text: 'Each word takes the stairs.', color: '#8fa0ff', voice: 0.42, rough: 0.4 },
  { name: 'Somebody’s strict aunt', text: 'You sit up straighter just hearing it.', color: '#ff7ec0', voice: 1.25, rough: 0 },
  { name: 'Fast, nasal, thrilled to be here', text: 'Done before you’ve started listening.', color: '#58f0a0', voice: 1.9, rough: 0.15 },
];
const ASK = [
  { q: 'What does HRA mean on my payslip?', a: ['House rent allowance', 'Holidays, rarely allowed', 'HR’s apology'], ok: 0, yes: 'House rent allowance! Oh! …That’s it?', no: 'It’s house rent allowance! It says so nowhere!' },
  { q: 'And TDS? Who is TDS? Why are they taking my money?', a: ['A man called Mr T. D. S.', 'Tax, deducted before you’re paid', 'A very small courier'], ok: 1, yes: 'Tax deducted at source. I owe that man an apology.', no: 'Tax deducted at source! I’ve been cursing a stranger!' },
  { q: 'Where does my PF money go, then?', a: ['To the office party', 'Nobody has ever known', 'Into a fund, saved for later'], ok: 2, yes: 'It’s mine? For later? I feel rich.', no: 'It’s a provident fund! It’s savings! It was mine!' },
  { q: 'Then why does everybody ask you the same questions, EVERY MONTH?', a: ['Because nobody listens', 'Because the payslip never explains itself', 'Because they like me'], ok: 1, yes: 'The payslip… never explains itself.', no: 'No. Because the payslip never explains itself!' },
];

function hall(L) {
  const g = new THREE.Group();
  const parts = [];
  const add = (o, x = 0, y = 0, z = 0, ry = 0, when = 0) => {
    const m = o.isObject3D ? o : o.done();
    m.position.set(...W(x, y, z));
    m.rotation.y = ry;
    m.visible = false;
    g.add(m);
    const p = { g: m, y: O.y + y, x: O.x + x, z: O.z + z, when, u: 0 };
    parts.push(p);
    return p;
  };
  const tone = '#eaa08a';
  const pale = '#fff0df';
  // floor: black and rose marble
  const f = new Model();
  for (let i = -6; i < 6; i++) for (let k = -7; k < 7; k++) f.put(new THREE.PlaneGeometry(1.98, 1.98), (i + k) & 1 ? '#5a2f3e' : '#e9c3b0', i * 2 + 1, 0.01, k * 2 + 1, [-Math.PI / 2, 0, 0]);
  f.box(3, 0.03, 20, 0, 0.02, 3, '#a81f45', undefined, 0.01).box(3.2, 0.02, 20.2, 0, 0.015, 3, '#ffcf4a', undefined, 0.005);
  add(f, 0, 0, 0, 0, 0);
  // the bench, up its steps, under its own arch
  const b = new Model();
  for (let i = 0; i < 4; i++) b.box(9 - i * 0.5, 0.35, 4.4 - i * 0.55, 0, 0.17 + i * 0.35, -i * 0.12, i % 2 ? pale : tone);
  b.box(4.6, 1.45, 0.5, 0, 2.05, 1.05, '#8a4a2c').box(5, 0.16, 0.9, 0, 2.84, 1.05, '#a8683c').box(4.3, 0.1, 0.1, 0, 2.62, 1.34, '#ffcf4a').box(4.3, 0.1, 0.1, 0, 1.5, 1.34, '#ffcf4a');
  for (let i = -2; i <= 2; i++) b.cut(scallop(0.66, 0.92), 0.05, i * 0.84, 1.56, 1.29, '#6b3520', [0, 0, 0], 1);
  b.use('metal').cyl(0.03, 0.03, 1.1, 1.75, 3.45, 1.0, '#ffcf4a').box(1.15, 0.045, 0.05, 1.75, 3.95, 1.0, '#ffcf4a').ball(0.08, 1.75, 4.05, 1.0, '#ffcf4a');
  for (const x of [-0.52, 0.52]) b.turn([[0.02, 0], [0.22, 0.05], [0.25, 0.12], [0.02, 0.08]], 1.75 + x, 3.35, 1.0, '#ffcf4a').cyl(0.008, 0.008, 0.55, 1.75 + x, 3.68, 1.0, '#ffcf4a');
  b.use('matt');
  add(b, 0, 0, -9.6, 0, 0.1);
  // back wall: three great arches with stone lace in them
  const w = new Model();
  const sh = new THREE.Shape([[-12.6, 0], [12.6, 0], [12.6, 11], [-12.6, 11]].map(([a, c]) => new THREE.Vector2(a, c)));
  for (const [x, a, c, y] of [[0, 6, 8.4, 1.4], [-7.6, 4, 6, 1.4], [7.6, 4, 6, 1.4]]) {
    sh.holes.push(new THREE.Path(scallop(a, c, 7).map(([p, q]) => new THREE.Vector2(p + x, q + y))));
    const o = scallop(a + 0.5, c + 0.25, 7);
    for (let i = 1; i < o.length; i++) {
      const [x0, y0] = o[i - 1];
      const [x1, y1] = o[i];
      w.box(Math.hypot(x1 - x0, y1 - y0) + 0.05, 0.16, 0.12, x + (x0 + x1) / 2, y + (y0 + y1) / 2, 0.42, pale, [0, 0, Math.atan2(y1 - y0, x1 - x0)], 0.03);
    }
    for (let i = 0; i <= Math.round(a / 0.5); i++) for (const e of [-1, 1]) w.box(0.05, c * 1.1, 0.06, x - a / 2 + i * 0.5, y + c * 0.45, 0.1, pale, [0, 0, e * 0.5], 0.01);
  }
  w.put(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false }), tone, 0, 0, 0, [0, 0, 0], 1, 0.15);
  for (const y of [10.2, 10.75]) w.box(25.4, 0.22, 0.4, 0, y, 0.4, pale);
  add(w, 0, 0, -13.4, 0, 0.35);
  // the sky behind it
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), new THREE.MeshBasicMaterial({ color: L.shaft, fog: false }));
  sky.material.color.multiplyScalar(1.15);
  sky.material.userData.looked = true;
  add(sky, 0, 5.8, -14.3, 0, 0.35);
  // light falling in
  const shaft = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(L.shaft) } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform vec3 c; void main(){ float e = smoothstep(0.0, 0.35, u.x) * smoothstep(1.0, 0.65, u.x); gl_FragColor = vec4(c, e * u.y * u.y * 0.17); }',
  });
  shaft.userData.looked = true;
  for (const x of [-7.6, 0, 7.6]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 17), shaft);
    s.rotation.order = 'YXZ';
    s.rotation.x = -0.98;
    add(s, x, 4.1, -6.6, 0, 0.7);
  }
  // columns down both sides, with arches between
  const cols = [];
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) {
    const c = new Model();
    c.box(1.3, 0.5, 1.3, 0, 0.25, 0, pale).turn([[0.5, 0], [0.56, 0.12], [0.42, 0.3], [0.38, 2.6]], 0, 0.5, 0, tone);
    const top = new Model();
    top.turn([[0.38, 0], [0.36, 2.2], [0.5, 2.5], [0.7, 2.8], [0.72, 3]], 0, 0, 0, tone).box(1.5, 0.35, 1.5, 0, 3.15, 0, pale);
    for (let k = 0; k < 10; k++) top.ball(0.13, Math.cos(k * 0.628) * 0.55, 2.62, Math.sin(k * 0.628) * 0.55, pale, [0.8, 1.6, 0.8], undefined, 8);
    cols.push([add(c, e * 9.6, 0, -8 + i * 5.4, 0, 0.45 + i * 0.09), add(top, e * 9.6, 3.1, -8 + i * 5.4, 0, 0.5 + i * 0.09)]);
  }
  for (const e of [-1, 1]) {
    const a = new Model();
    a.box(1, 0.8, 18, 0, 6.8, 0.1, tone).box(1.2, 0.2, 18.2, 0, 7.3, 0.1, pale);
    for (let i = 0; i < 9; i++) a.ball(0.42, 0, 7.6, -8 + i * 2.03, pale, [0.7, 1.4, 1]);
    add(a, e * 9.6, 0, 0, 0, 0.85);
    // (and dark cloth behind them, so the hall ends somewhere)
    const d = new Model();
    for (let i = 0; i < 24; i++) d.cyl(0.55, 0.42, 9.6, 0, 4.8, -13 + i * 1.1, i % 2 ? '#6d1838' : '#8a2148', undefined, 8);
    add(d, e * 12.4, 0, 0, 0, 0.3);
  }
  const back = new Model();
  for (let i = 0; i < 24; i++) back.cyl(0.55, 0.42, 9.6, -12.6 + i * 1.1, 4.8, 0, i % 2 ? '#6d1838' : '#8a2148', undefined, 8);
  add(back, 0, 0, 14.2, 0, 0.3);
  // two boxes: one to accuse from, one to be accused in
  const box = (c) => {
    const m = new Model();
    m.box(2.2, 0.3, 2.2, 0, 0.15, 0, '#6b3520');
    for (const [x, z, r] of [[0, 1, 0], [-1, 0, 1.57], [1, 0, 1.57]]) {
      m.box(2.1, 0.1, 0.16, x, 1.25, z, '#a8683c', [0, r, 0]);
      for (let i = -3; i <= 3; i++) m.cyl(0.045, 0.06, 0.95, x + (r ? 0 : i * 0.3), 0.77, z + (r ? i * 0.3 : 0), c, undefined, 8);
    }
    return m;
  };
  add(box('#c98f55'), -5, 0, -3.6, 0.75, 0.55);
  add(box('#c98f55'), 5, 0, -3.6, -0.75, 0.6);
  // the public gallery
  const birds = [];
  for (const e of [-1, 1]) for (let r = 0; r < 2; r++) {
    const s = new Model();
    s.box(5, 0.12, 0.8, 0, 0.55 + r * 0.4, 0, '#a8683c').box(5, 0.7, 0.1, 0, 1 + r * 0.4, 0.42, '#8a4a2c').box(5, 0.5 + r * 0.4, 0.12, 0, 0.27 + r * 0.2, -0.2, '#6b3520');
    add(s, e * 5, 0, 5 + r * 2.1, 0, 0.7);
    for (let i = 0; i < 4; i++) {
      const p = add(makeBird(birds.length), e * 5 - 1.8 + i * 1.2, 0.6 + r * 0.4, 5 + r * 2.1, Math.PI + e * 0.2, 0.95 + i * 0.03);
      p.k = 1.7;
      p.i = birds.length;
      birds.push(p);
    }
  }
  // lamps, clock, a portrait of somebody important, somebody's chair
  const lamp = () => {
    const m = new Model().use('metal').cyl(0.02, 0.02, 3, 0, 1.9, 0, '#c9a13b', undefined, 6).ring(0.7, 0.05, 0, 0.35, 0, '#ffcf4a', [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) m.use('metal').turn([[0.02, 0], [0.12, 0.02], [0.14, 0.1]], Math.cos(i * 1.047) * 0.7, 0.36, Math.sin(i * 1.047) * 0.7, '#ffcf4a', undefined, 10).use('glow').ball(0.07, Math.cos(i * 1.047) * 0.7, 0.54, Math.sin(i * 1.047) * 0.7, '#ffd890', [0.7, 1.4, 0.7], undefined, 8);
    return m;
  };
  const lamps = [[-4.4, 0], [4.4, 0]].map(([x, z]) => add(lamp(), x, 6.2, z, 0, 0.8));
  const ck = new Model();
  ck.cyl(0.85, 0.85, 0.16, 0, 0, 0, '#8a4a2c', [Math.PI / 2, 0, 0], 32).cyl(0.72, 0.72, 0.18, 0, 0, 0, pale, [Math.PI / 2, 0, 0], 32).box(0.07, 0.5, 0.05, 0, 0.2, 0.12, '#2b1712').box(0.07, 0.36, 0.05, 0.14, 0.05, 0.12, '#2b1712', [0, 0, -1.2]);
  for (let i = 0; i < 12; i++) ck.box(0.05, 0.12, 0.04, Math.sin(i * 0.524) * 0.6, Math.cos(i * 0.524) * 0.6, 0.1, '#2b1712', [0, 0, -i * 0.524]);
  const clock = add(ck, -8.95, 3.4, -5.3, Math.PI / 2, 0.75);
  const pt = canvas(256, 320, (c, a, d) => {
    const gr = c.createLinearGradient(0, 0, 0, d);
    gr.addColorStop(0, '#2a7a7a');
    gr.addColorStop(1, '#0f3a44');
    c.fillStyle = gr;
    c.fillRect(0, 0, a, d);
    c.fillStyle = '#f0b070';
    c.beginPath(), c.ellipse(a / 2, 140, 44, 56, 0, 0, 7), c.fill();
    c.fillStyle = '#e2407a';
    c.beginPath(), c.ellipse(a / 2, 100, 62, 34, -0.1, 0, 7), c.fill();
    c.fillStyle = '#ffcf4a';
    c.beginPath(), c.arc(a / 2 + 10, 74, 12, 0, 7), c.fill();
    c.fillStyle = '#7a1230';
    c.beginPath(), c.ellipse(a / 2, 330, 108, 130, 0, 0, 7), c.fill();
    c.strokeStyle = '#1b0f14';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath(), c.moveTo(94, 158), c.quadraticCurveTo(110, 176, 128, 164), c.quadraticCurveTo(146, 176, 162, 158), c.stroke();
    c.fillStyle = '#1b0f14';
    c.beginPath(), c.arc(112, 134, 5, 0, 7), c.arc(144, 134, 5, 0, 7), c.fill();
  });
  const pic = new THREE.Group();
  pic.add(new Model().box(2.1, 2.55, 0.14, 0, 0, 0, '#c9a13b', undefined, 0.06).done());
  const cv = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.25), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.6 }));
  cv.material.userData.looked = true;
  cv.position.z = 0.08;
  pic.add(cv);
  const portrait = add(pic, 8.95, 3, -5.3, -Math.PI / 2, 0.75);
  const ch = new Model();
  ch.box(0.8, 0.12, 0.8, 0, 0.72, 0, '#e2407a').box(0.8, 1, 0.1, 0, 1.3, -0.36, '#a8683c');
  for (const x of [-0.32, 0.32]) for (const z of [-0.32, 0.32]) ch.cyl(0.05, 0.04, 0.7, x, 0.35, z, '#a8683c', undefined, 8);
  const seat = add(ch, 7, 0, 1.2, -1.9, 0.9);
  const gv = new Model();
  gv.cyl(0.16, 0.16, 0.42, 0, 0, 0, '#a8683c', [0, 0, Math.PI / 2]).cyl(0.18, 0.18, 0.06, -0.14, 0, 0, '#ffcf4a', [0, 0, Math.PI / 2]).cyl(0.18, 0.18, 0.06, 0.14, 0, 0, '#ffcf4a', [0, 0, Math.PI / 2]).cyl(0.035, 0.05, 0.8, 0, -0.45, 0, '#8a4a2c');
  const gavel = add(gv, -1.2, 3.1, -8.5, 0, 0.9);
  gavel.g.rotation.z = 1.2;
  return { g, parts, birds, cols, lamps, clock, portrait, seat, gavel, add };
}

export const prompt = {
  id: 'prompt', name: 'Step Inside the Prompt', kind: 'AI film', thing: 'AI film', skills: ['eye', 'charm'], color: '#35f0ff', set: 'prompt',
  line: 'Say what’s in the scene and it builds itself around you. Then catch everything the machine got wrong, before the picture melts.',
  async play(m) {
    const { env, C, state } = m;
    const { s, who } = env.sets.prompt;
    const { lead, artist } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    m.after(() => Object.values(who).forEach((a) => a.home()));

    // ---------- a booth, and a deadline ----------
    await m.fade(() => {
      env.stand(s, 0.2, 3.1, [0, -2.4]);
      m.sky(2, 2, 0);
      m.music('story:2', 0.3);
      m.bed('machines', 0.6);
      m.cut({ pos: at(0, 1.4, 11), look: at(0, 3, -2), fov: 46 });
    });
    m.pan({ pos: at(-7, 5.4, 12), look: at(0, 2.6, -2), fov: 46 }, { pos: at(-1, 1.9, 8), look: at(0, 2.9, -2.4), fov: 44 }, 6.5);
    await m.say(lead, 'We need a courtroom. Full of animals. By tomorrow.');
    m.cut({ pos: at(2.6, 1.7, 4.5), look: at(4.5, 1.2, 1.4), fov: 40 });
    await m.say(artist, 'We have no courtroom. And no animals. We have a text box.');
    m.pan({ pos: at(-0.6, 1.6, 4.7), look: at(-2.7, 1.45, 2), fov: 38 }, { pos: at(-0.9, 1.6, 4.3), look: at(-2.6, 1.5, 2), fov: 34 }, 4);
    await m.say(lead, 'So somebody has to go in there and direct it. Type carefully. It believes everything you say.');

    // ---------- nothing yet ----------
    const you = env.player.root;
    const VOID = { bg: '#c9c4da', hemi: ['#ffffff', '#b8b0d0', 1.6], sun: ['#ffffff', 1.4, 5, 14, 7], exp: 0.98, env: 0.6 };
    const g = new THREE.Group();
    const grid = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { bg: { value: new THREE.Color(VOID.bg) }, k: { value: 1 } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 p; uniform vec3 bg; uniform float k; void main(){ vec2 q = abs(fract(p * 0.5 + 0.5) - 0.5) / fwidth(p * 0.5); float l = 1.0 - min(min(q.x, q.y), 1.0); float d = smoothstep(30.0, 4.0, length(p)); gl_FragColor = vec4(mix(bg, vec3(0.42, 0.30, 0.72), l * d * 0.55 * k), 1.0); \n#include <colorspace_fragment>\n }',
    }));
    grid.material.userData.looked = true;
    grid.position.set(O.x, O.y - 0.01, O.z);
    g.add(grid);
    // cubes the picture comes out of, and goes back into
    const N = 420;
    const dust = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), N);
    dust.material.userData.looked = true;
    dust.frustumCulled = false;
    dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    g.add(dust);
    const D = Array.from({ length: N }, () => ({ t: 9, d: 1 }));
    let dn = 0;
    const M4 = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const E3 = new THREE.Euler();
    const V = new THREE.Vector3();
    const S3 = new THREE.Vector3();
    const tintC = new THREE.Color();
    for (let i = 0; i < N; i++) dust.setColorAt(i, tintC.set('#fff')), dust.setMatrixAt(i, M4.makeScale(0, 0, 0));
    const mote = (to, from, d, size, color) => {
      const i = dn++ % N;
      Object.assign(D[i], { t: 0, d, to, from, size, r: Math.random() * 6 });
      dust.setColorAt(i, tintC.set(color));
      dust.instanceColor.needsUpdate = true;
    };
    const rnd = (k) => (Math.random() - 0.5) * 2 * k;
    const HUES = ['#ff4f9e', '#ffcf4a', '#35c7d6', '#eaa08a', '#fff0df'];
    const gather = (x, y, z, r, n) => {
      for (let i = 0; i < n; i++) mote([x + rnd(r), y + Math.random() * r * 1.4, z + rnd(r)], [x + rnd(r * 5), y + 2 + Math.random() * 9, z + rnd(r * 5)], 0.5 + Math.random() * 0.5, 0.1 + Math.random() * 0.2, HUES[i % 5]);
    };
    const scatter = (x, y, z, n, up = 5) => {
      for (let i = 0; i < n; i++) mote([x + rnd(5), y + 1 + Math.random() * up, z + rnd(5)], [x + rnd(0.6), y + rnd(0.5), z + rnd(0.6)], 0.8 + Math.random() * 0.7, 0.12 + Math.random() * 0.14, HUES[i % 5]);
    };
    const room = {
      id: 'prompt', group: g, origin: O, h: 12, bounds: { minX: -11.2, maxX: 11.2, minZ: -7.2, maxZ: 12.6 }, colliders: [], interactables: [], updaters: [],
      spawn: { x: 0, z: 5.5, heading: Math.PI }, exit: { x: 0, z: 12 },
    };
    let H = null;
    const beasts = [];
    room.updaters.push({
      update(t, dt) {
        for (let i = 0; i < N; i++) {
          const p = D[i];
          if (p.t > p.d) continue;
          p.t += dt;
          const u = Math.min(1, p.t / p.d);
          const e = u * u * (3 - 2 * u);
          Q.setFromEuler(E3.set(p.r + t * 3, p.r * 2 + t * 2, 0));
          dust.setMatrixAt(i, M4.compose(V.set(mix(p.from[0], p.to[0], e), mix(p.from[1], p.to[1], e), mix(p.from[2], p.to[2], e)), Q, S3.setScalar(u >= 1 ? 0 : p.size * Math.sin(Math.min(1, u * 1.15) * Math.PI) + 0.001)));
        }
        dust.instanceMatrix.needsUpdate = true;
        if (H) {
          for (const p of H.parts) {
            if (p.u >= 1 || !p.on) continue;
            p.u = Math.min(1, p.u + dt * 1.7);
            if (p.u <= 0) continue;
            p.g.visible = true;
            const e = 1 + 2.4 * (p.u - 1) ** 3 + 1.4 * (p.u - 1) ** 2;
            p.g.scale.setScalar(Math.max(0.001, e) * (p.k || 1));
            p.g.position.y = p.y + (1 - Math.min(1, e)) * 3;
          }
          for (const b of H.birds) if (b.u >= 1 && !b.big) b.g.position.y = b.y + Math.max(0, Math.sin(t * (b.mad ? 13 : 2) + b.i * 1.7)) * (b.mad ? 0.35 : 0.05);
        }
        for (const b of beasts) {
          b.update(t, dt);
          if (b.grow < 1) {
            b.grow = Math.min(1, b.grow + dt * 1.6);
            b.root.scale.setScalar(Math.max(0.001, 1 + 2.7 * (b.grow - 1) ** 3 + 1.7 * (b.grow - 1) ** 2) * b.size);
          }
        }
      },
    });
    m.after(() => {
      g.traverse((o) => o.geometry?.dispose());
      dust.dispose();
    });
    const beast = (kind, role, x, y, z, h, size = 1.25) => {
      const b = makeAnimal(kind, role);
      b.root.position.set(...W(x, y, z));
      b.root.rotation.y = h;
      b.size = size;
      b.grow = 0;
      b.root.scale.setScalar(0.001);
      b.color = '#ffcf4a';
      g.add(b.root);
      beasts.push(b);
      const [a, c, d] = W(x, y + 1, z);
      gather(a, c, d, 1.1, 90);
      m.bed('machines', 0);
      m.sfx('build');
      return b;
    };

    await m.fade(() => {
      env.goSet(room, VOID);
      m.music('walk:ai:2', 0.3);
      m.cut((u, t) => ({ pos: W(Math.sin(t * 0.06) * 9, 3.4, 5.5 + Math.cos(t * 0.06) * 9), look: W(0, 1.1, 4), fov: 46 }));
    });
    // what you'd get, in light, while you make up your mind
    const holoMat = new THREE.MeshBasicMaterial({ color: '#6b4cff', transparent: true, opacity: 0.3, depthWrite: false });
    holoMat.userData.looked = true;
    let holos = [];
    let shown = null;
    const holo = (list, role, x, y, z, h, size) => {
      holos = list.map((q) => {
        const r = makeAnimal(q.kind, role).root;
        r.traverse((o) => o.isMesh && ((o.material = holoMat), (o.castShadow = false)));
        r.position.set(...W(x, y, z));
        r.rotation.y = h;
        r.visible = false;
        r.userData.size = size;
        g.add(r);
        return r;
      });
      return (i) => {
        if (shown === holos[i]) return;
        if (shown) shown.visible = false;
        shown = holos[i];
        shown.userData.t = 0;
        shown.visible = true;
        const [a, c, d] = W(x, y + 1, z);
        gather(a, c, d, 1.0, 26);
      };
    };
    const unholo = () => {
      for (const r of holos) g.remove(r), r.traverse((o) => o.isMesh && o.geometry.dispose());
      holos = [];
      shown = null;
    };
    m.each((dt) => {
      if (!shown) return;
      const u = Math.min(1, (shown.userData.t += dt) / 0.35);
      shown.scale.setScalar(shown.userData.size * (0.82 + 0.18 * u * (2 - u)));
      holoMat.opacity = 0.3 * u + Math.sin(m.t * 3) * 0.03;
    });
    const box = { name: 'The text box', color: '#9ff6ff', voice: 1.5, talk() {} };
    await m.say(box, 'Hello. There is nothing here. What would you like there to be?');

    // ---------- explore ----------
    m.cut({ pos: W(1.6, 1.8, 1.6), look: W(0, 2.6, -9), fov: 42 });
    const J = JUDGES[await m.pick({ who: box, q: 'A courtroom. And who is the judge?', options: JUDGES, onLook: holo(JUDGES, 'judge', 0, 1.42, -9.5, 0, 1.55) })];
    unholo();
    const judge = beast(J.kind, 'judge', 0, 1.42, -9.5, 0, 1.55);
    Object.assign(judge, { name: 'The judge', color: J.color, voice: 0.7 });
    m.pan({ pos: W(0.8, 2.4, -2), look: W(0, 3.2, -9.5), fov: 44 }, { pos: W(-0.6, 2.7, -3.4), look: W(0, 3.3, -9.5), fov: 38 }, 4);
    await m.wait(1.1);
    await m.say(judge, { elephant: 'I remember this. I remember all of this.', owl: 'Who? …Sorry. Force of habit.', camel: 'Hmmh. Is this going to take long.' }[J.kind]);
    m.cut({ pos: W(1.2, 1.7, 1.2), look: W(4.6, 1.7, -3.4), fov: 42 });
    const A = LAWYERS[await m.pick({ who: box, q: 'And who is shouting?', options: LAWYERS, onLook: holo(LAWYERS, 'lawyer', 4.9, 0.3, -3.7, -0.75, 1.2) })];
    unholo();
    const law = beast(A.kind, 'lawyer', 4.9, 0.3, -3.7, -0.75, 1.2);
    Object.assign(law, { name: 'The prosecutor', color: A.color, voice: A.kind === 'peacock' ? 1.6 : 0.85, rough: 0.5 });
    m.pan({ pos: W(2.2, 1.6, -0.6), look: W(4.9, 2.1, -3.7), fov: 42 }, { pos: W(2.7, 1.7, -1.2), look: W(4.9, 2.2, -3.7), fov: 36 }, 4);
    await m.wait(0.9);
    law.mad = 0.8;
    await m.say(law, { bull: 'OBJECTION! …What are we objecting to?', tiger: 'I’ll get to the point. Points.', peacock: 'Is this my good side? They’re all my good side.' }[A.kind]);
    law.mad = 0;
    const hr = beast('porcupine', 'accused', -4.9, 0.3, -3.7, 0.75, 1.2);
    Object.assign(hr, { name: 'The HR manager', color: '#e8a06a', voice: 1.35 });
    m.cut({ pos: W(-2.5, 1.6, -0.9), look: W(-4.9, 2.0, -3.7), fov: 38 });
    await m.wait(0.9);
    await m.say(hr, 'I’m the accused? I only work in HR.');
    m.cut((u, t) => ({ pos: W(Math.sin(t * 0.08 + 0.5) * 8, 4, 6), look: W(0, 1.0, -5), fov: 50 }));
    const L = LIGHTS[await m.pick({ who: box, q: 'What does the light look like? This one changes everything.', options: LIGHTS })];

    // the hall goes up all round you
    H = hall(L);
    g.add(H.g);
    const raise = m.pan;
    raise({ pos: W(0, 1.6, 10), look: W(0, 3.4, -9), fov: 62 }, { pos: W(0, 5.4, 12), look: W(0, 3.0, -9), fov: 62 }, 5.5);
    env.light(L);
    grid.material.uniforms.bg.value.set(L.bg);
    grid.material.uniforms.k.value = 0;
    m.music('walk:awards:2', 0.5);
    m.sfx('build', { k: 1.3 });
    for (const p of H.parts) (p.u = -p.when * 3.2), (p.on = true);
    for (let i = 0; i < 9; i++) {
      gather(...W(rnd(9), 0.5, -4 + rnd(8)), 2.4, 34);
      m.sfx(['stomp', 'carton', 'stamp'][i % 3], { gap: 0 });
      await m.wait(0.42);
    }
    for (const c of [[-9.6], [9.6]]) for (let i = 0; i < 4; i++) room.colliders.push({ ...xz(c[0], -8 + i * 5.4), r: 0.55 });
    room.colliders.push(area(-5, -3.6, 2.6, 2.6), area(5, -3.6, 2.6, 2.6), area(-5, 6.1, 5.2, 3.2), area(5, 6.1, 5.2, 3.2));
    await m.say(lead2(lead), 'Oh, that’s lovely. Now pin the cameras down before it moves.');

    // ---------- lock the world ----------
    const CAMS = [
      { x: 0, z: 9.6, look: [0, 2.4, -8], name: 'the wide' },
      { x: -8, z: 0.4, look: [4.9, 1.9, -3.7], name: 'the prosecutor' },
      { x: 8, z: -0.6, look: [-4.9, 1.8, -3.7], name: 'the accused' },
    ];
    for (const c of CAMS) {
      const ghost = new Model().use('glow').ring(0.8, 0.05, 0, 0.06, 0, '#35f0ff', [Math.PI / 2, 0, 0]).put(new THREE.ConeGeometry(0.3, 0.5, 4), '#35f0ff', 0, 2.5, 0, [Math.PI, 0, 0]).done(false);
      ghost.position.set(...W(c.x, 0, c.z));
      g.add(ghost);
      c.ghost = ghost;
    }
    m.free();
    env.face(0, 1);
    let set = 0;
    const P = env.pos;
    const near = (x, z) => Math.hypot(P.x - O.x - x, P.z - O.z - z);
    m.line(box, 'Three cameras. Walk to a blue ring and lock each one, so the room can’t shuffle about between shots.');
    m.keys([['move', 'Walk'], ['shift', 'Run'], ['e', 'Lock a camera']]);
    let lull = 0;
    await m.until((dt) => {
      if ((lull += dt) > 16) (lull = 0), m.line(box, ['The blue rings on the floor. Stand in one.', 'Take your time. I am not made of time. Well. I am.', 'Blue ring. Big one. Follow the arrow over it.'][Math.floor(m.t / 16) % 3]);
      const c = CAMS.find((q) => !q.on && near(q.x, q.z) < 1.7);
      for (const q of CAMS) q.ghost.children.forEach((k) => (k.position.y = Math.sin(m.t * 3) * 0.06));
      if (c) m.action(`Lock ${c.name}`, 'e', () => {
        c.on = true;
        env.acting.face(O.x + c.x, O.z + c.z);
        env.acting.do('cPress', 0.7, true);
        lull = 0;
        set++;
        g.remove(c.ghost);
        const k = filmCamera().done();
        const legs = new Model().use('metal');
        for (let i = 0; i < 3; i++) legs.cyl(0.03, 0.03, 1.6, Math.sin(i * 2.09) * 0.3, 0.72, Math.cos(i * 2.09) * 0.3, '#2b2b33', [Math.cos(i * 2.09) * -0.38, 0, Math.sin(i * 2.09) * 0.38]);
        const T = new THREE.Group();
        T.add(legs.done(), k);
        k.position.y = 1.66;
        const [x, y, z] = W(c.x, 0, c.z);
        T.position.set(x, y, z);
        T.rotation.y = Math.atan2(c.look[0] - c.x, c.look[2] - c.z);
        g.add(T);
        c.T = T;
        room.colliders.push({ ...xz(c.x, c.z), r: 0.4 });
        gather(x, y, z, 0.7, 30);
        m.sfx('shutter');
        m.sfx('stamp');
        m.word(`Locked ${set} of 3`);
        m.action(null);
      });
      else m.action(null);
      m.hud({ big: `${set} of 3`, goal: 'Lock the cameras' });
      return set === 3;
    });
    m.action(null);

    // ---------- what the machine got wrong ----------
    const wrong = [];
    const fault = (name, x, z, on, fix, more = {}) => {
      const f = { name, x, z, r: 2.7, on, fix, ...more };
      wrong.push(f);
      return f;
    };
    // (things sit wrong the moment you look away)
    await m.fade(() => {
      m.cut({ pos: W(0, 3.4, 11.5), look: W(0, 2.4, -6), fov: 56 });
      fault('A gavel that thinks it’s a bird', 0, 0, null, (f) => {
        H.gavel.g.position.set(...W(-1.2, 3.1, -8.5));
        H.gavel.g.rotation.set(0, 0, 1.2);
        f.gone = true;
      }, { r: 2.5, tick(f, t) {
        f.x = Math.sin(t * 0.42) * 6.4;
        f.z = 1.5 + Math.sin(t * 0.84) * 3.2;
        H.gavel.g.position.set(...W(f.x, 1.75 + Math.sin(t * 5) * 0.2, f.z));
        H.gavel.g.rotation.set(Math.sin(t * 9) * 0.6, t * 2, 0);
      } });
      fault('A witness in sunglasses', -4.4, -2.2, () => hr.glasses(true), () => hr.glasses(false));
      const twin = judge.head.clone();
      fault('A judge with two heads', 0, -6.9, () => {
        judge.body.add(twin);
        twin.position.set(0.62, 1.36, 0);
        twin.rotation.z = -0.42;
        twin.scale.setScalar(0.92);
        judge.head.position.x = -0.32;
      }, () => {
        judge.body.remove(twin);
        judge.head.position.x = 0;
      }, { r: 3, tick: (f, t) => (twin.rotation.x = Math.sin(t * 2.2) * 0.12) });
      const col = H.cols[2];
      fault('A column with no middle', -9.0, 2.8, () => (col[1].g.position.y = col[1].y + 1.7), () => (col[1].g.position.y = col[1].y), { r: 2.9, tick: (f, t) => (col[1].g.position.y = col[1].y + 1.7 + Math.sin(t * 1.4) * 0.16) });
      const bird = H.birds[H.birds.length - 3];
      fault('One very large bird', 5, 4.2, () => {
        bird.big = true;
        bird.g.scale.setScalar(6.4);
        bird.g.position.y = bird.y - 0.2;
      }, () => {
        bird.big = false;
        bird.g.scale.setScalar(1.7);
      }, { r: 3.4 });
      fault('A chair out for a walk', 7, 1.2, null, (f) => {
        f.gone = true;
        H.seat.g.position.set(...W(7, 0, 1.2));
        H.seat.g.rotation.set(0, -1.9, 0);
      }, { r: 2.4, tick(f, t) {
        const a = t * 0.5;
        f.x = 2.0 + Math.sin(a) * 5.4;
        f.z = 0.4 + Math.cos(a * 1.3) * 2.2;
        H.seat.g.position.set(...W(f.x, Math.abs(Math.sin(t * 7)) * 0.2, f.z));
        H.seat.g.rotation.set(0, a + 1.57, Math.sin(t * 7) * 0.14);
      } });
      fault('A portrait the wrong way up', 8.4, -5.3, () => (H.portrait.g.rotation.z = Math.PI), () => (H.portrait.g.rotation.z = 0), { r: 3 });
      fault('A clock that’s melting', -8.4, -5.3, () => H.clock.g.scale.set(0.8, 1.9, 1), () => H.clock.g.scale.setScalar(1), { r: 3, tick: (f, t) => (H.clock.g.rotation.z = Math.sin(t * 1.7) * 0.5) });
      const lp = H.lamps[0];
      fault('A lamp growing out of the floor', -4.4, 1.5, () => {
        lp.g.position.set(...W(-4.4, 2.2, 1.5));
        lp.g.rotation.z = Math.PI;
      }, () => {
        lp.g.position.set(lp.x, lp.y, lp.z);
        lp.g.rotation.z = 0;
      }, { r: 2.6 });
      const arm = law.arms[1].clone();
      fault('A lawyer with a spare arm', 4.4, -2.2, () => {
        law.body.add(arm);
        arm.position.set(0.02, 1.0, 0.44);
      }, () => law.body.remove(arm), { r: 2.8, tick: (f, t) => (arm.rotation.x = -1 + Math.sin(t * 6) * 0.6) });
    });
    // (they come in waves: just when you think that's all of them)
    const WAVES = [['glasses', 'two heads', 'large bird', 'lamp'], ['bird', 'column', 'portrait'], ['walk', 'clock', 'spare arm']];
    const wave = (i) => {
      for (const f of wrong) if (!f.live && WAVES[i].some((w) => f.name.includes(w))) (f.live = true), f.on?.(f);
    };
    wave(0);
    m.each(() => {
      for (const f of wrong) if (f.live && !f.done) f.tick?.(f, m.t);
    });
    m.pan({ pos: W(-7, 3.2, 9), look: W(2, 2.0, -4), fov: 54 }, { pos: W(7, 3.0, 8), look: W(-2, 2.2, -4), fov: 54 }, 6);
    m.sfx('glitch');
    await m.say(artist2(artist), 'Hang on. Does that judge have… Is that bird…');
    await m.say(lead2(lead), 'It’s going to get ten things wrong. Fix them before it renders, or that’s the film!');
    m.free();
    env.face(0, 3);
    m.music('race', 0.55);
    const T = 70;
    let left = T;
    let fixed = 0;
    let idle = 0;
    let hint = null;
    let crack = 0;
    let warned = 0;
    const mark = new Model().use('glow').put(new THREE.ConeGeometry(0.28, 0.6, 5), '#ffcf4a', 0, 0, 0, [Math.PI, 0, 0]).done(false);
    mark.visible = false;
    g.add(mark);
    const bgA = new THREE.Color(L.bg);
    const bgB = new THREE.Color('#ff3b6e');
    const bg = new THREE.Color();
    await m.until((dt) => {
      left -= dt;
      idle += dt;
      let f = null;
      let bd = 9;
      for (const q of wrong) {
        if (q.done || !q.live) continue;
        const d = near(q.x, q.z);
        if (d < q.r * 0.76 && d < bd) (bd = d), (f = q);
      }
      if (f) m.action('That’s not right. Fix it', 'e', () => {
        if (f.done) return;
        f.done = true;
        env.acting.face(O.x + f.x, O.z + f.z);
        env.acting.do('cMend', 0.6, true);
        f.fix(f);
        fixed++;
        idle = 0;
        hint = null;
        gather(...W(f.x, 0.8, f.z), 1.3, 50);
        m.sfx('right');
        m.sfx('build', { k: 0.7 });
        m.word(f.name);
        m.rumble(0.3, 100);
        if (fixed === 4 || fixed === 7) {
          wave(fixed === 4 ? 1 : 2);
          m.sfx('glitch');
          m.line(lead2(lead), fixed === 4 ? 'Behind you! It’s making new ones!' : 'It’s doing it AGAIN. Last three, go, go!');
        }
      });
      else m.action(null);
      // help, if you've been wandering
      if (idle > 9 && !hint) hint = wrong.filter((q) => q.live && !q.done).sort((a, b) => near(a.x, a.z) - near(b.x, b.z))[0];
      mark.visible = !!hint && !hint.done;
      if (mark.visible) mark.position.set(...W(hint.x, 4.3 + Math.sin(m.t * 5) * 0.2, hint.z)), (mark.rotation.y = m.t * 2);
      // the picture coming apart, faster and faster
      const u = 1 - left / T;
      if ((crack -= dt) < 0) {
        crack = mix(0.5, 0.07, u * u);
        const a = Math.random() * 6.28;
        const R = mix(11, 4, u);
        const [x, y, z] = W(Math.sin(a) * R, Math.random() * 5, Math.cos(a) * R * 0.8 + 1);
        scatter(x, y, z, 2 + Math.floor(u * 4), 7);
      }
      const k = Math.max(0, u - 0.6) * 2 * (0.5 + Math.sin(m.t * 6) * 0.5) * 0.3;
      env.backdrop(bg.copy(bgA).lerp(bgB, k));
      if (left < 20 && !warned++) m.line(lead2(lead), 'It’s melting! Twenty seconds!');
      m.hud({ time: left, goal: `${fixed} of ${wrong.length} mistakes fixed`, meters: [{ name: 'Rendering', v: u, color: '#35f0ff' }] });
      return left <= 0 || fixed === wrong.length;
    });
    m.action(null);
    m.hud(null);
    mark.visible = false;
    env.backdrop(bgA);
    m.word(fixed === wrong.length ? 'A perfect render!' : 'Render finished!', fixed > 4);
    m.sting(fixed > 5 ? 'badge' : 'lose');
    m.hold(true);
    await m.wait(1.4);
    const early = left > 0;

    // ---------- voice ----------
    m.music('hush', 0);
    m.cut({ pos: W(0.9, 2.5, -3.2), look: W(0, 3.2, -9.5), fov: 40 });
    await m.say(artist2(artist), fixed < wrong.length ? `Some of it’s still wrong. We’re calling that “a choice”. Now: he can’t talk.` : 'Not one extra finger. Now, one problem: he can’t talk.');
    let first = true;
    const voice = VOICES[await m.pick({
      who: artist2(artist), q: 'Three actors, one microphone. Whose voice comes out of the judge?', options: VOICES,
      onLook(i) {
        if (first) return void (first = false);
        m.sfx('mumble', { n: 7, pitch: VOICES[i].voice, rough: VOICES[i].rough, gap: 0.2 });
        judge.talk(true);
        judge.hush = m.t + 1.1;
      },
    })];
    judge.talk(false);
    Object.assign(judge, { voice: voice.voice, rough: voice.rough });
    m.music('story:2', 0.4);
    await m.say(judge, 'Order. ORDER. Is that me? I sound marvellous.');

    // ---------- question after question ----------
    m.cut({ pos: W(CAMS[1].x + 1.4, 1.9, CAMS[1].z), look: W(4.9, 2, -3.7), fov: 40 });
    await m.say(lead2(lead), 'Rolling. You’re the HR manager now. Whatever they ask, answer.');
    for (const b of H.birds) b.mad = !b.big;
    m.sfx('squawk', { n: 12 });
    let right = 0;
    const flock = { name: 'The employees', color: '#ff7ec0', voice: 2, talk() {} };
    for (const [i, q] of ASK.entries()) {
      const last = i === ASK.length - 1;
      const who2 = last ? law : flock;
      if (last) {
        law.mad = 1;
        m.pan({ pos: W(2.1, 1.7, -0.6), look: W(4.9, 2.2, -3.7), fov: 40 }, { pos: W(3.1, 1.9, -1.7), look: W(4.9, 2.35, -3.7), fov: 34 }, 7);
      } else m.pan({ pos: W(i % 2 ? 2 : -2, 1.9, 1.6), look: W(i % 2 ? 5 : -5, 1.2, 6), fov: 46 }, { pos: W(i % 2 ? 2.6 : -2.6, 1.8, 2.2), look: W(i % 2 ? 5 : -5, 1.3, 6), fov: 40 }, 7);
      const a = await m.pick({ who: who2, q: q.q, secs: last ? 9 : 7.5, late: -1, tall: true, options: q.a.map((name, k) => ({ name, color: ['#ffcf4a', '#7fe0d0', '#ff7ec0'][k] })) });
      const ok = a === q.ok;
      law.mad = 0;
      if (ok) right++;
      m.word(ok ? 'Sustained!' : m.timedOut ? 'Speechless!' : 'Overruled!', ok);
      m.sfx(ok ? 'right' : 'wrong');
      m.sfx(ok ? 'gavel' : 'squawk', { n: ok ? 1 : 9 });
      if (ok) scatter(...W(i % 2 ? 5 : -5, 1.6, 6), 24, 3);
      else if (!last) {
        // each one lands, as they do
        const quill = new Model().put(new THREE.ConeGeometry(0.05, 1.1, 6), '#fff0df', 0, 0.5, 0).ball(0.09, 0, 1.05, 0, '#ff4f9e').done();
        quill.position.set(0.25 - i * 0.22, 1.2, -0.42);
        quill.rotation.set(-1.0, 0, 0.3 - i * 0.3);
        hr.body.add(quill);
      }
      m.cut({ pos: W(CAMS[2].x - 5.6, 1.8, CAMS[2].z - 0.6), look: W(-4.9, 1.95, -3.7), fov: 40 });
      hr.mad = ok ? 0.5 : 0;
      await m.say(last ? hr : flock, ok ? q.yes : q.no);
      hr.mad = 0;
    }
    m.pan({ pos: W(1.4, 2.3, -3.4), look: W(0, 3.3, -9.5), fov: 42 }, { pos: W(0.4, 2.8, -4.6), look: W(0, 3.5, -9.5), fov: 32 }, 6);
    m.sfx('gavel', { n: 3 });
    await m.say(judge, right > 2 ? 'Then this court finds HR… not guilty. The payslip, on the other hand, is in a great deal of trouble.' : 'This court has understood nothing. Which is exactly the problem. Case against the payslip!');

    // ---------- the film ----------
    await m.fade(() => {
      m.music('story:2', 0.7);
      for (const b of H.birds) b.mad = false;
      for (const c of CAMS) c.T.visible = false;
      env.hide(true);
    });
    const beat = 60 / 80;
    const REEL = [
      () => m.pan({ pos: W(0, 1.5, 11), look: W(0, 3.2, -9), fov: 40 }, { pos: W(0, 1.9, 6), look: W(0, 3.4, -9), fov: 40 }, beat * 4),
      () => (law.talk(true), (law.mad = 1), m.pan({ pos: W(2.4, 1.2, -1.4), look: W(4.9, 2.2, -3.7), fov: 36 }, { pos: W(2.9, 1.2, -1.6), look: W(4.9, 2.3, -3.7), fov: 32 }, beat * 3)),
      () => (law.talk(false), (law.mad = 0), hr.talk(true), m.pan({ pos: W(-2.7, 1.9, -1.3), look: W(-4.9, 2, -3.7), fov: 34 }, { pos: W(-3.0, 1.9, -1.8), look: W(-4.9, 2.05, -3.7), fov: 28 }, beat * 3)),
      () => (hr.talk(false), H.birds.forEach((b) => (b.mad = !b.big)), m.cut({ pos: W(-1.8, 1.4, 2.4), look: W(-5, 1.2, 6), fov: 38 }, beat * 2)),
      () => (H.birds.forEach((b) => (b.mad = false)), judge.talk(true), m.pan({ pos: W(-1.4, 1.9, -4), look: W(0, 3.5, -9.5), fov: 36 }, { pos: W(-0.5, 2.2, -5), look: W(0, 3.6, -9.5), fov: 28 }, beat * 4)),
    ];
    for (const [i, f] of REEL.entries()) {
      f();
      m.sfx(['shutter', 'shutter', 'shutter', 'squawk', 'gavel'][i]);
      const v = [null, law, hr, flock, judge][i];
      if (v) m.sfx('mumble', { n: 8, pitch: v.voice, rough: v.rough || 0 });
      await m.wait(beat * [4, 3, 3, 2, 3][i]);
    }
    judge.talk(false);
    m.pan({ pos: W(0, 6.5, 9), look: W(0, 2.6, -8), fov: 50 }, { pos: W(0, 7.4, 12), look: W(0, 2.6, -8), fov: 54 }, 6);
    m.view('<div class="ctitle"><h2>The State versus the Payslip</h2><p>Directed from the inside, by you</p></div>');
    m.sting('badge');
    scatter(...W(0, 3, 0), 120, 8);
    await m.wait(3.6);
    m.view(null);

    const score = (fixed / wrong.length) * 0.6 + (right / ASK.length) * 0.3 + (early ? 0.1 : 0);
    const stars = score >= 0.78 ? 3 : score >= 0.5 ? 2 : score >= 0.2 ? 1 : 0;
    await m.fade(() => {
      env.hide(false);
      env.leaveSet();
      env.stand(s, 0.4, 3.4, [-2.7, 2.2]);
      m.sky(2, 2, 0);
      lead.act = stars > 1 ? 'cheer' : 'idle';
      m.cut((u, t) => ({ pos: at(-6.5 + Math.sin(t * 0.1), 2.6, 10), look: at(2.6, 2.6, -1.6), fov: 44 }));
    });
    void you;
    void state;
    void C;
    const same = J.kind === 'elephant' && A.kind === 'bull';
    return m.done({
      stars, title: 'The State versus the Payslip',
      text: ['It rendered. Nobody can say it didn’t render.', 'It’s strange, it’s funny, and only some of it is haunted.', 'A courtroom, a cast and a verdict. No cameras were involved.', 'They want a sequel. The payslip is appealing.'][stars],
      rows: [
        ['Mistakes fixed', `${fixed} of ${wrong.length}`, fixed >= 8, 'Run between the red marks, nearest first.'],
        ['Render', early ? `Finished ${Math.round(left)} seconds early` : 'Went down to the wire', early, 'Fix all ten before the render bar fills.'],
        ['Questions answered', `${right} of ${ASK.length}`, right === ASK.length, 'Listen to the question. The sensible answer is in there.'],
        ['Your cast', `${J.kind[0].toUpperCase()}${J.kind.slice(1)}, ${A.kind}, porcupine`, same],
      ],
      real: { slug: 'trial', img: env.img('trial'), say: same ? 'Same cast as the real one' : 'The real one: an elephant, a bull and a porcupine', title: 'Trial of the Century' },
    });
  },
};
const xz = (x, z) => ({ x: O.x + x, z: O.z + z });
const area = (x, z, w, d) => ({ box: { minX: O.x + x - w / 2, maxX: O.x + x + w / 2, minZ: O.z + z - d / 2, maxZ: O.z + z + d / 2 } });
// (in your ear, from outside)
const lead2 = (a) => ({ ...a, name: 'AI director, in your ear', talk() {} });
const artist2 = (a) => ({ ...a, name: 'Prompt artist, in your ear', talk() {} });
void smooth;
