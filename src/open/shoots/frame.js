// One Frame at a Time: a stop-motion film about soup, made from inside it. You're as tall as the carrot. Carry
// it to the next mark, get out of the picture before the shutter goes, and don't mind the cat. What you see at
// the end is exactly what you made, frame by frame, with you in it if you were slow.
import * as THREE from 'three';
import { mix } from './kit.js';
import { Model, scallop, canvas } from './model.js';
import { spot } from './sets.js';
import { clamp, caller, turnTo } from './tools.js';

const O = new THREE.Vector3(3400, 0, 2400);
const W = (x, y, z) => [O.x + x, O.y + y, O.z + z];
const STORIES = [
  { id: 'brave', name: 'The carrot is late for the soup', text: 'Everybody else is already in.', color: '#ff7a3c', say: 'Late for soup. We’ve all been late for soup.' },
  { id: 'love', name: 'The carrot is in love with the pot', text: 'It’s warm. It’s round. It’s fate.', color: '#ff4f9e', say: 'It walks into the pot. For love. Oh, that’s dark. I love it.' },
  { id: 'cold', name: 'It’s snowing, and there’s one warm place', text: 'You already know where.', color: '#35c7d6', say: 'Snow. Out of cotton wool. I have eleven bags of cotton wool.' },
];
const RED = '#ff7a3c';

// knitted things, in rows of stitches
function carrot() {
  const m = new Model();
  const R = (y) => 0.1 + 0.36 * Math.sin(Math.min(1, y / 1.25) * 1.75);
  m.turn(Array.from({ length: 12 }, (_, i) => [R(i * 0.115), i * 0.115]).concat([[0.02, 1.32]]), 0, 0.12, 0, RED, undefined, 18);
  for (let i = 1; i < 11; i++) m.ring(R(i * 0.115) + 0.004, 0.032, 0, 0.12 + i * 0.115, 0, i % 2 ? '#ff9a5c' : '#ee6325', [Math.PI / 2, 0, 0], undefined, 18);
  for (let i = 0; i < 6; i++) m.tube([[0, 1.36, 0], [Math.sin(i * 1.05) * 0.1, 1.62, Math.cos(i * 1.05) * 0.1], [Math.sin(i * 1.05) * (0.24 + (i % 2) * 0.1), 1.85 - (i % 3) * 0.08, Math.cos(i * 1.05) * 0.24]], 0.045, i % 2 ? '#4dae5a' : '#2f8a48', 0.02, 8);
  for (const e of [-1, 1]) {
    m.ball(0.075, e * 0.14, 1.0, 0.38, '#fff6ea').ball(0.04, e * 0.14, 1.0, 0.44, '#1d1218');
    m.tube([[e * 0.36, 0.78, 0.05], [e * 0.58, 0.62, 0.14], [e * 0.6, 0.42, 0.22]], 0.04, '#ee6325', 0.035, 6).ball(0.075, e * 0.6, 0.4, 0.22, '#fff6ea');
    m.cyl(0.035, 0.035, 0.2, e * 0.1, 0.1, 0, '#6b3520').ball(0.085, e * 0.1, 0.045, 0.05, '#6b3520', [1, 0.6, 1.5]);
  }
  m.tube([[-0.09, 0.83, 0.43], [0, 0.79, 0.45], [0.09, 0.83, 0.43]], 0.018, '#6b1f1f', 0.018, 8);
  // a scarf, because it's winter
  m.ring(0.36, 0.075, 0, 0.66, 0, '#e2407a', [Math.PI / 2, 0, 0], undefined, 20).box(0.14, 0.42, 0.06, 0.2, 0.45, 0.38, '#e2407a', [0.1, 0, 0.1]);
  return m.done();
}
function pea(c = '#6cc04a') {
  const m = new Model().ball(0.36, 0, 0.42, 0, c, 1, undefined, 18);
  for (let i = 0; i < 4; i++) m.ring(0.362, 0.02, 0, 0.42, 0, '#8ad868', [i * 0.78, i, 0], undefined, 20);
  for (const e of [-1, 1]) m.ball(0.06, e * 0.12, 0.5, 0.32, '#fff6ea').ball(0.032, e * 0.12, 0.5, 0.37, '#1d1218').ball(0.08, e * 0.13, 0.04, 0.05, '#3f8a2a', [1, 0.6, 1.5]);
  return m.done();
}

export const frame = {
  id: 'frame', name: 'One Frame at a Time', kind: 'Stop motion', thing: 'stop-motion film', skills: ['eye', 'story'], color: '#7fe0d0', set: 'frame',
  line: 'Shrink down to the size of a carrot and animate a film for Garam Soup by hand: move it, run, click, and do it again. Watch out for the cat.',
  async play(m) {
    const { env, state } = m;
    const { s, who } = env.sets.frame;
    const { animator, knitter } = who;
    const at = (x, y, z) => spot(s, x, y, z);
    m.after(() => Object.values(who).forEach((a) => a.home()));

    // ---------- a small idea ----------
    await m.fade(() => {
      env.stand(s, 2.6, 6.6, [1.3, 5.4]);
      m.sky(0, 1, 0.3);
      m.music('story:1', 0.35);
      m.cut({ pos: at(-9, 8, 9), look: at(-1, 4.4, -4), fov: 46 });
    });
    animator.face(at(2.6, 0, 6.6)[0], at(2.6, 0, 6.6)[2]);
    m.pan({ pos: at(-8, 9, 6), look: at(-2, 4.6, -4.4), fov: 48 }, { pos: at(-1, 2.6, 11), look: at(1, 1.8, 2), fov: 44 }, 6.5);
    await m.wait(0.7);
    await m.say(animator, 'It’s a film about soup. Garam Soup. Twelve pictures makes one second. I’ve been here since Monday. I have… one second.');
    m.cut({ pos: at(-0.9, 1.5, 6.0), look: at(-2.4, 1.1, 3.5), fov: 36 });
    await m.say(knitter, 'I knitted the carrot. It took me nine days. It has a scarf. If anyone drops the carrot, I’ll know.');
    m.pan({ pos: at(-0.2, 1.9, 8.2), look: at(1.8, 0.75, 5.0), fov: 46 }, { pos: at(4.4, 1.9, 8.4), look: at(1.6, 0.75, 5.0), fov: 46 }, 40);
    const story = STORIES[await m.pick({ who: animator, q: 'A carrot walks across a table. Why?', options: STORIES })];
    m.cut({ pos: at(2.9, 1.7, 7.0), look: at(1.3, 1.5, 5.4), fov: 34 });
    await m.say(animator, story.say);
    await m.say(animator, 'My hands are too big, that’s the trouble. I need somebody… smaller. Look at this button. Closely. Closer.');

    // ---------- the table, from down here ----------
    const g = new THREE.Group();
    g.position.copy(O);
    const L = { bg: '#c9e2dc', hemi: ['#fff4e2', '#d9a98a', 1.35], sun: ['#ffe6bf', 2.2, 6, 12, 7], exp: 1.0, env: 0.5 };
    const t = new Model();
    t.box(30, 0.6, 22, 0, -0.32, 0, '#d9a066', undefined, 0.01);
    for (let i = -7; i <= 7; i++) t.box(29.9, 0.012, 0.04, 0, -0.012, i * 1.45, '#b87f49', undefined, 0);
    // the backdrop: paper hills, a paper sky, a paper town
    const hill = (r, x, y, z, c, k = 1) => t.ball(r, x, y, z, c, [1.6 * k, 1, 0.12], undefined, 26);
    hill(4.2, -6.5, -1.6, -5.7, '#7fb8a8');
    hill(5.0, 4.5, -2.4, -5.9, '#94c8b2');
    hill(3.2, 0, -1.4, -5.3, '#5f9f94');
    for (let i = 0; i < 9; i++) {
      const [x, h] = [-7.4 + i * 1.85 + (i % 2) * 0.3, 1.5 + ((i * 7) % 5) * 0.42];
      t.box(1.25, h, 0.1, x, h / 2, -4.7 - (i % 2) * 0.22, i % 2 ? '#e98f7c' : '#f2b49a').cut(scallop(0.42, 0.7), 0.03, x, 0.02, -4.63 - (i % 2) * 0.22, '#a84f4c').put(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 20, 1, false, 0, Math.PI), '#ffcf4a', x, h, -4.7 - (i % 2) * 0.22, [Math.PI / 2, Math.PI / 2, 0]);
    }
    if (story.id === 'cold') for (let i = 0; i < 46; i++) t.ball(0.2 + (i % 4) * 0.1, -8 + ((i * 3.7) % 16), 0.02, -4.2 + ((i * 1.9) % 1.6) - (i % 3) * 0.1, '#ffffff', [1.3, 0.5, 1], undefined, 8);
    // tape round what the lens can see
    for (const [w, d, x, z] of [[12.4, 0.14, 0, -3.9], [12.4, 0.14, 0, 1.6], [0.14, 5.5, -6.2, -1.15], [0.14, 5.5, 6.2, -1.15]]) t.box(w, 0.012, d, x, 0.008, z, '#ff4f9e', undefined, 0);
    // the pot
    t.use('gloss').turn([[0.7, 0], [1.15, 0.15], [1.35, 0.7], [1.25, 1.15], [1.38, 1.22], [1.3, 1.26]], 4.7, 0, -1.5, '#1f8f8a', undefined, 34);
    for (const e of [-1, 1]) t.ring(0.24, 0.07, 4.7 + e * 1.42, 0.95, -1.5, '#ffcf4a', [0, 0, 0]);
    t.use('matt').cyl(1.22, 1.22, 0.05, 4.7, 1.08, -1.5, '#f0883a', undefined, 30);
    // the desk's own things, as big as furniture
    t.use('gloss').cyl(0.9, 0.9, 0.22, -8.2, 0.11, 3.0, '#ffcf4a', undefined, 28).ring(0.8, 0.09, -8.2, 0.24, 3.0, '#e8b030', [Math.PI / 2, 0, 0]);
    for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) t.cyl(0.11, 0.11, 0.24, -8.2 + a, 0.12, 3 + b, '#5b3a20');
    t.use('matt').cyl(1.0, 1.0, 0.2, 8.4, 0.1, 3.4, '#d9a468').cyl(1.0, 1.0, 0.2, 8.4, 2.0, 3.4, '#d9a468').cyl(0.75, 0.75, 1.8, 8.4, 1.05, 3.4, '#e2407a');
    for (let i = 0; i < 9; i++) t.ring(0.77, 0.05, 8.4, 0.3 + i * 0.19, 3.4, i % 2 ? '#c92f68' : '#ff6a9a', [Math.PI / 2, 0, 0]);
    t.use('metal').tube([[-9.6, 0.1, 5.4], [-4.2, 0.1, 6.2]], 0.07, '#d9dbe2', 0.02).use('matt');
    t.cyl(0.24, 0.24, 6.4, 3.4, 0.24, 6.0, '#ffb02e', [Math.PI / 2, 0, 1.45], 6).cyl(0.02, 0.24, 0.6, 0.0, 0.24, 6.38, '#e8c89a', [Math.PI / 2, 0, 1.45], 6);
    // and the mess of making anything: chalk, a rule, offcuts, what didn't get into the soup
    for (let i = 0; i < 9; i++) for (const r of [0.6, -0.6]) t.box(0.36, 0.01, 0.06, -5.2 + i * 0.95, 0.006, 2.35 + (i % 3) * 0.12, '#fff6ea', [0, r, 0], 0);
    t.box(9.5, 0.09, 0.95, 5.2, 0.045, 5.75, '#ffcf4a', [0, 0.07, 0], 0.02);
    for (let i = 0; i < 24; i++) t.box(0.035, 0.01, i % 4 ? 0.22 : 0.42, 0.75 + i * 0.38, 0.096, 5.72 - i * 0.027 + (i % 4 ? 0.02 : -0.06), '#5b3a20', [0, 0.07, 0], 0);
    for (const [x, z, r] of [[-4.6, 5.0, 0.62], [-3.7, 5.5, 0.52], [-5.3, 5.8, 0.44], [-2.9, 4.9, 0.4]]) t.cyl(r, r, 0.13, x, 0.065, z, RED, [0.02, 0, 0.03], 24).cyl(r * 0.42, r * 0.42, 0.135, x, 0.068, z, '#ffb066', [0.02, 0, 0.03], 18);
    for (let i = 0; i < 11; i++) t.ball(0.2, -7 + ((i * 2.9) % 5.4), 0.2, 6.3 + ((i * 1.7) % 1.5), i % 3 ? '#6cc04a' : '#8ad868', 1, undefined, 12);
    for (const [x, z, w, d, c, r] of [[6.4, 3.9, 1.3, 0.8, '#ff9fd0', 0.4], [7.0, 4.5, 0.9, 1.0, '#7fe0d0', -0.3], [5.7, 4.6, 0.8, 0.6, '#a56bff', 0.9], [-7.0, 4.4, 1.1, 0.7, '#e2407a', -0.5]]) t.box(w, 0.05, d, x, 0.03, z, c, [0, r, 0], 0.01);
    // thread, off the reel and away
    t.tube([[8.4, 0.05, 2.6], [6.6, 0.05, 2.3], [5.8, 0.05, 3.2], [7.0, 0.05, 3.3], [6.2, 0.05, 2.5], [4.0, 0.05, 2.9]], 0.035, '#e2407a', 0.035, 40);
    // two lamps that could heat a street
    for (const e of [-1, 1]) t.tube([[e * 10.5, 0, -1], [e * 10.9, 5, -1], [e * 8.6, 7.6, 0.4]], 0.2, '#e2407a', 0.18, 14).put(new THREE.ConeGeometry(1.2, 1.5, 24, 1, true), '#e2407a', e * 8.1, 7.4, 0.6, [0.35, 0, e * -0.6]).use('glow').ball(0.55, e * 7.9, 7.0, 0.75, '#fff0c8').use('matt');
    const tableObj = t.done();
    g.add(tableObj);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshBasicMaterial({ color: story.id === 'cold' ? '#bcd4ea' : story.id === 'love' ? '#ffc4cf' : '#bfe6de' }));
    sky.material.userData.looked = true;
    sky.position.set(0, 7, -7.4);
    g.add(sky);
    // the storyboard, flat on the table, with tea on it
    const board = canvas(1024, 512, (c) => {
      c.fillStyle = '#fffaf0';
      c.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 10; i++) {
        const [x, y] = [30 + (i % 5) * 198, 34 + Math.floor(i / 5) * 230];
        c.strokeStyle = '#3a2430';
        c.lineWidth = 5;
        c.strokeRect(x, y, 172, 130);
        c.fillStyle = '#f0a070';
        c.save();
        c.translate(x + 26 + i * 12, y + 78);
        c.rotate(i % 2 ? 0.16 : -0.16);
        c.beginPath(), c.moveTo(-15, -26), c.quadraticCurveTo(0, -44, 15, -26), c.lineTo(3, 36), c.lineTo(-3, 36), c.fill();
        c.fillStyle = '#4dae5a';
        c.fillRect(-9, -54, 5, 22), c.fillRect(3, -56, 5, 24);
        c.restore();
        c.fillStyle = 'rgba(58,36,48,.5)';
        c.fillRect(x, y + 146, 150 - (i % 3) * 26, 7), c.fillRect(x, y + 162, 96 + (i % 2) * 30, 7);
      }
      c.strokeStyle = 'rgba(170,100,50,.34)';
      c.lineWidth = 13;
      c.beginPath(), c.arc(858, 372, 88, 0.4, 6.1), c.stroke();
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: board, roughness: 0.95 }));
    sheet.material.userData.looked = true;
    sheet.receiveShadow = true;
    sheet.position.set(0.2, 0.012, 4.35);
    sheet.rotation.y = -0.09;
    g.add(sheet);
    m.after(() => board.dispose?.());
    const hero = carrot();
    const ghost = carrot();
    const ghostMat = new THREE.MeshBasicMaterial({ color: '#58f0a0', transparent: true, opacity: 0.34, depthWrite: false });
    ghostMat.userData.looked = true;
    ghost.traverse((o) => o.isMesh && ((o.material = ghostMat), (o.castShadow = false)));
    const pal = pea();
    const wool = new Model().ball(0.75, 0, 0, 0, '#a56bff', 1, undefined, 20);
    for (let i = 0; i < 7; i++) wool.ring(0.76, 0.045, 0, 0, 0, i % 2 ? '#c49bff' : '#8a4fe0', [i * 0.6, i * 1.1, 0], undefined, 24);
    const ballW = wool.done();
    const paw = new THREE.Group();
    const pm = new Model();
    pm.cyl(0.75, 0.62, 7, 0, 0.85, 4.0, '#e8a04c', [Math.PI / 2, 0, 0], 20).ball(0.95, 0, 0.8, 0.3, '#fff6ea', [1, 0.8, 1.15]);
    for (let i = 0; i < 4; i++) pm.ball(0.33, -0.6 + i * 0.4, 0.62, -0.62, '#fff6ea').ball(0.13, -0.6 + i * 0.4, 0.44, -0.86, '#ff9fb0');
    for (let i = 0; i < 4; i++) pm.ring(0.72, 0.09, 0, 0.85, 2.2 + i * 1.2, '#c97f2e', undefined, undefined, 24);
    paw.add(pm.done());
    paw.position.set(0, 0, 20);
    g.add(hero, ghost, pal, ballW, paw);
    pal.visible = ballW.visible = false;
    const steam = Array.from({ length: 7 }, (_, i) => {
      const q = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }));
      q.material.userData.looked = true;
      g.add(q);
      return { q, u: i / 7 };
    });
    const room = { id: 'frame', group: g, origin: O, h: 40, bounds: { minX: -9.6, maxX: 9.6, minZ: -3.6, maxZ: 5.0 }, colliders: [{ x: O.x + 4.7, z: O.z - 1.5, r: 1.35 }, { x: O.x + 8.4, z: O.z + 3.4, r: 1.0 }, { x: O.x - 8.2, z: O.z + 3, r: 0.8 }], interactables: [], updaters: [], spawn: { x: -7.6, z: 0.4, heading: Math.PI / 2 }, exit: { x: 0, z: 90 } };
    let sway = 0;
    room.updaters.push({ update(tt, dt) {
      for (const p of steam) {
        p.u = (p.u + dt * 0.22) % 1;
        p.q.position.set(4.7 + Math.sin(p.u * 7 + p.q.id) * 0.35, 1.2 + p.u * 2.4, -1.5);
        p.q.scale.setScalar(0.4 + p.u);
        p.q.material.opacity = 0.42 * Math.sin(p.u * Math.PI);
      }
      ghostMat.opacity = 0.28 + Math.sin(tt * 5) * 0.09;
      sway += dt;
    } });
    m.after(() => g.traverse((o) => o.geometry?.dispose()));

    await m.fade(() => {
      env.goSet(room, L);
      m.music('walk:films:0', 0.45);
      m.cut({ pos: W(-9.4, 1.4, 2.4), look: W(-6.4, 1.1, 0), fov: 48 });
    });
    const god = caller('The animator, from above', '#7fe0d0', 1.0);
    const marks = [];
    const N = 10;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      marks.push({ x: mix(-4.9, 2.2, u), y: 0, z: -1.3 + Math.sin(u * 6.3) * 0.75, h: Math.PI / 2 - Math.cos(u * 6.3) * 0.5, tilt: (i % 2 ? 1 : -1) * 0.14 });
    }
    const S0 = { x: -5.9, z: -1.2, h: Math.PI / 2 };
    hero.position.set(S0.x, 0, S0.z);
    hero.rotation.y = S0.h;
    ghost.visible = false;
    m.pan({ pos: W(-9.2, 1.2, 3.2), look: W(-6.4, 1.0, -0.4), fov: 50 }, { pos: W(-3, 3.4, 8), look: W(-2, 1.0, -1.4), fov: 50 }, 6);
    await m.say(god, 'THERE YOU ARE. SORRY. There you are. Pick up the carrot, put it on the green one, then get out past the pink tape.');
    await m.say(god, 'When the clock runs out I take the picture. Whatever’s in it is in the film. Forever. Yes, you too.');

    // ---------- frame by frame ----------
    const cam = (_, tt) => ({ pos: W(Math.sin(tt * 0.2) * 0.12, 5.4, innerWidth < innerHeight ? 17 : 11.4), look: W(0, 0.9, -0.5), fov: 46 });
    m.rig(cam, true);
    m.keys([['move', 'Walk'], ['shift', 'Run'], ['e', 'Pick up, put down']]);
    state.yaw = 0; // (up the screen is into the picture)
    m.hold(false);
    m.view('<div class="cfr"><i></i><i></i><i></i><i></i><b></b></div>');
    const box = document.querySelector('.cfr');
    const film = [];
    let held = false;
    let caught = 0;
    let err = 0;
    let knocked = 0;
    let pawT = -1;
    let pawX = 0;
    let woolT = -1;
    const P = env.pos;
    const local = () => [P.x - O.x, P.z - O.z];
    const inShot = (x, z) => Math.abs(x) < 6.45 && z < 1.85;
    const v3 = new THREE.Vector3();
    m.after(() => env.pose(null));
    m.each((dt) => {
      if (!state.indoor) return;
      state.yaw = 0;
      const [x, z] = local();
      if (held) {
        hero.position.set(x + Math.sin(state.heading) * 0.62, 0.42, z + Math.cos(state.heading) * 0.62);
        hero.rotation.set(0.12, turnTo(hero.rotation.y, state.heading, dt * 8), Math.sin(sway * 9) * 0.04 * Math.min(1, state.speed));
      }
      if (pawT >= 0) {
        pawT += dt;
        const u = pawT / 3.4;
        const reach = u < 0.35 ? mix(16, 4.2, clamp(u / 0.35)) : u < 0.7 ? mix(4.2, -0.6, Math.sin(((u - 0.35) / 0.35) * Math.PI) ** 0.7) : mix(4.2, 16, (u - 0.7) / 0.3);
        paw.position.set(pawX + Math.sin(pawT * 5) * (u > 0.3 && u < 0.7 ? 0.9 : 0.1), u < 0.35 ? 1.2 : 0, reach);
        const d = Math.hypot(paw.position.x - x, paw.position.z - z);
        if (d < 1.35 && u > 0.33 && u < 0.72) (state.vz = -5), (state.vx = x > paw.position.x ? 5 : -5), held || env.acting.do('dMiss', 0.6), m.sfx('bump', { gap: 0.6 });
        const hd = Math.hypot(paw.position.x - hero.position.x, paw.position.z - hero.position.z);
        if (!held && hd < 1.25 && u > 0.33 && u < 0.72 && !paw.hit) {
          paw.hit = true;
          knocked++;
          m.word('CAT!', false);
          m.sfx('meow');
          m.sfx('tin', { k: 0.6 });
          paw.fly = { vx: hero.position.x > paw.position.x ? 3.4 : -3.4, vz: -1.6, t: 0 };
        }
        if (u >= 1) (pawT = -1), (paw.position.z = 20);
      }
      if (paw.fly) {
        const f = paw.fly;
        f.t += dt;
        hero.position.x = clamp(hero.position.x + f.vx * dt, -8.6, 3.2);
        hero.position.z = clamp(hero.position.z + f.vz * dt, -3.2, 4);
        hero.position.y = Math.max(0.3, Math.sin(Math.min(1, f.t / 0.7) * Math.PI) * 1.4);
        hero.rotation.z += dt * 9 * Math.sign(-f.vx) * (f.t < 0.7 ? 1 : 0);
        if (f.t > 0.7) (paw.fly = null), (hero.rotation.z = Math.PI / 2), (hero.position.y = 0.36), m.sfx('thump');
      }
      if (woolT >= 0) {
        woolT += dt;
        const wx = 10 - woolT * 4.4;
        ballW.visible = wx > -12;
        ballW.position.set(wx, 0.75, 2.6 + Math.sin(woolT * 2) * 0.5);
        ballW.rotation.z = woolT * 5.6;
        if (Math.hypot(wx - x, ballW.position.z - z) < 1.15) (state.vx = -8), (state.vy = Math.max(state.vy, 3.4)), m.sfx('bump', { gap: 0.6 });
        if (wx < -12) woolT = -1;
      }
    });
    const SAY = { 1: 'Lovely. Again. Only nine more of those.', 2: 'Oh no. Oh no, who let him in? CAT! There’s a CAT!', 4: 'Now the pea walks on. He’s an extra. Don’t speak to the pea.', 5: 'The wool! The wool’s rolling! JUMP!', 7: 'He’s back! The cat’s back! He likes the scarf!', 9: 'Last one! Right up to the pot! Nobody breathe!' };
    for (let i = 0; i < N; i++) {
      const M = marks[i];
      ghost.visible = true;
      ghost.position.set(M.x, 0, M.z);
      ghost.rotation.set(0, M.h, M.tilt);
      const lim = (i ? 11.5 - i * 0.28 : 17) * m.more('nerve', 0.05);
      let T = lim;
      let done = false;
      paw.hit = false;
      if (SAY[i]) m.line(god, SAY[i]);
      if (i === 2 || i === 7) m.sfx('meow'), (pawT = 0), (pawX = hero.position.x + 0.3);
      if (i === 5) woolT = 0;
      if (i === 4) pal.visible = true;
      m.sfx('beep', { hi: false });
      let early = 0;
      await m.until((dt) => {
        T -= dt;
        const [x, z] = local();
        const near = Math.hypot(hero.position.x - x, hero.position.z - z);
        const over = Math.hypot(hero.position.x - M.x, hero.position.z - M.z);
        if (held) {
          const good = over < 0.55;
          ghostMat.color.set(good ? '#58f0a0' : '#ffcf4a');
          m.action('Put it down', 'e', () => {
            held = false;
            done = over < 1.6;
            env.pose(null);
            env.acting.do('cPut', 0.5, true);
            // (near enough snaps the last little bit, the steadier your hand the more)
            const k = clamp(1 - over / (0.62 * m.more('eye', 0.12)));
            hero.position.set(mix(hero.position.x, M.x, 0.35 + k * 0.65), 0, mix(hero.position.z, M.z, 0.35 + k * 0.65));
            hero.rotation.set(0, done ? M.h : state.heading, done ? M.tilt : 0);
            m.sfx('stamp');
          });
        } else if (near < 1.35 && !paw.fly) {
          m.action(hero.rotation.z > 1 || hero.rotation.z < -1 ? 'Stand it up' : 'Pick it up', 'e', () => ((held = true), (done = false), (env.player.load = 0.3), env.acting.face(hero.position.x + O.x, hero.position.z + O.z), env.pose('cHold'), env.acting.do('cPick', 0.5, true), m.sfx('collect')));
        } else m.action(null);
        ghost.visible = !done || held;
        const out = !inShot(x, z);
        box.className = `cfr ${done && out ? 'is-ok' : !out && T < 3 ? 'is-bad' : ''}`;
        box.lastChild.textContent = done && out ? 'Clear!' : !out && done ? 'Get out of the picture!' : '';
        m.hud({ time: T, goal: `Frame ${i + 1} of ${N}`, meters: [] });
        // clear, and everything's still: no need to wait
        if (done && out && pawT < 0) early += dt;
        else early = 0;
        return T <= 0 || early > 0.5;
      });
      m.action(null);
      if (held) (held = false), env.pose(null), (hero.position.y = 0);
      if (i >= 4) pal.position.set(mix(-6.4, 1.0, (i - 4) / 5), 0, -0.2 + Math.sin(i * 2) * 0.2), (pal.rotation.y = 1.3);
      ghost.visible = false;
      const [x, z] = local();
      const me = inShot(x, z);
      if (me) caught++;
      const e = Math.hypot(hero.position.x - M.x, hero.position.z - M.z) + (Math.abs(hero.rotation.z) > 1 ? 0.8 : 0);
      err += clamp(e / 1.4);
      film.push({ p: hero.position.clone(), r: hero.rotation.clone(), pal: pal.visible ? pal.position.clone() : null, me: me ? [x, z, state.heading] : null });
      box.classList.add('is-shot');
      m.sfx('shutter');
      m.word(me ? 'You’re in it!' : e < 0.25 ? 'Perfect' : e < 0.8 ? 'Got it' : 'That’ll jump about', !me && e < 0.8);
      await m.wait(0.55);
      box.classList.remove('is-shot');
    }
    env.pose(null);
    m.hud(null);
    m.view(null);

    // ---------- the rushes ----------
    pawT = -1;
    paw.position.z = 20;
    paw.fly = null;
    await m.fade(() => {
      m.hold(true);
      m.cut({ pos: W(0, 2.6, 9.2), look: W(-0.2, 1.1, -1.4), fov: 42 });
      m.music('hush', 0);
      env.hide(true);
    });
    m.view('<div class="crec is-on"><i></i>Rushes</div>');
    m.line(god, 'Right. Lights down. Twelve seconds of soup. Let’s see what we’ve got.');
    await m.wait(2.4);
    m.music('walk:films:2', 0.9);
    m.bed('projector', 0.8);
    for (let loop = 0; loop < 2; loop++) for (let i = 0; i < N; i++) {
      const f = film[i];
      const n = film[i + 1] || f;
      for (const h of [0, 1]) {
        hero.position.copy(f.p).lerp(n.p, h * 0.5);
        hero.position.y = Math.abs(f.r.z) > 1 ? 0.36 : h ? 0.22 : 0;
        hero.rotation.set(0, f.r.y, h ? -f.r.z * 0.5 : f.r.z);
        pal.visible = !!f.pal;
        if (f.pal) pal.position.copy(f.pal), (pal.position.y = h ? 0.15 : 0);
        env.hide(!f.me);
        if (f.me) P.set(O.x + f.me[0], O.y, O.z + f.me[1]), (state.heading = f.me[2] + h);
        if (loop) m.cut({ pos: W(hero.position.x + 1.2, 1.6, 4.6), look: W(hero.position.x + 0.3, 0.95, -1.2), fov: 44 });
        await m.wait(0.15);
      }
    }
    env.hide(true);
    // and in it goes
    const from = hero.position.clone();
    let u = 0;
    m.cut({ pos: W(1.6, 2.8, 4.4), look: W(3.8, 1.4, -1.5), fov: 46 });
    await m.until((dt) => {
      u += dt / 0.9;
      const k = Math.floor(clamp(u) * 8) / 8; // (still in steps: it's still that film)
      hero.position.set(mix(from.x, 4.7, k), mix(0, 0.62, k) + Math.sin(k * Math.PI) * 2.4, mix(from.z, -1.5, k));
      hero.rotation.set(0, Math.PI * 0.5 - k * 1.3, -k * Math.PI * 2);
      return u >= 1;
    });
    m.sfx('plunge');
    m.bed('projector', 0);
    m.bed('soup', 0.8);
    hero.position.set(4.7, 0.62, -1.5);
    hero.rotation.set(0, 0.2, 0);
    m.pan({ pos: W(2.8, 2.7, 4.0), look: W(4.6, 1.7, -1.5), fov: 42 }, { pos: W(3.4, 2.5, 2.6), look: W(4.6, 1.75, -1.5), fov: 38 }, 4);
    m.view(`<div class="ctitle"><h2>Garam Soup</h2><p>${{ brave: 'Come in. You’re just in time.', love: 'Some things you fall into.', cold: 'Come in from the cold.' }[story.id]}</p></div>`);
    m.sting('badge');
    await m.wait(3.6);
    m.view(null);

    const acc = 1 - err / N;
    const score = acc * 0.6 + (1 - Math.min(1, caught / 5)) * 0.4 * Math.min(1, acc * 1.6); // (keeping out of a film nobody's moving isn't animating)
    const stars = score >= 0.85 ? 3 : score >= 0.62 ? 2 : score >= 0.35 ? 1 : 0;
    await m.fade(() => {
      env.hide(false);
      env.leaveSet();
      env.stand(s, 2.6, 6.6, [1.3, 5.4]);
      m.sky(1, 1, 0);
      m.cut({ pos: at(2.9, 1.7, 7.4), look: at(0.8, 1.45, 5.0), fov: 42 });
    });
    knitter.act = 'cheer';
    await m.say(knitter, knocked ? 'I saw that cat. I SAW that cat. …The carrot was very good, though.' : 'Not one dropped stitch. You can come and hold my wool any time.');
    knitter.home();
    m.cut((q, tt) => ({ pos: at(-8 + Math.sin(tt * 0.1) * 1.6, 5.6, 9), look: at(4, 3.4, -2), fov: 50 }));
    m.music('walk:films:1', 0.5);
    return m.done({
      stars, title: 'Garam Soup, the film',
      text: ['It’s a film about you, really. There’s a carrot in some of it.', 'The carrot moves like it’s had a long night. People love it.', 'You can’t see the hands. That’s the hard bit, and nobody will ever know.', 'It walks. You’d swear it walks. A child in Kota has named it.'][stars],
      rows: [
        ['Steps landed on the mark', `${Math.round(acc * 100)}%`, acc > 0.8, 'Set the carrot down once its ghost turns green.'],
        ['Times you’re in the film', caught ? `${caught}` : 'Never', !caught, 'Leave three seconds to get out past the pink tape.'],
        ['Incidents involving a cat', `${knocked}`, !knocked, 'Hold the carrot while the cat’s about. He only bats what’s standing.'],
        ['Why it’s walking', story.name, true],
      ],
      real: { slug: 'winter-foods', img: env.img('winter-foods'), say: 'The real one: knitted in wool, shot in stop motion', title: 'Winter Foods' },
    });
  },
};
