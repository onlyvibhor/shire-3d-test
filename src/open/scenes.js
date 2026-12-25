// Scenes in the city: a project told on its own hoarding, and a place introduced from the air, the street
// and the work it made. They play by themselves; every beat can be stepped, held or left.
import * as THREE from 'three';
import { floorAt, collide } from './phys.js';
import { beatsOf, holds, from } from './stories.js';
import { roomBeats, stopAt } from './roomshots.js';
import { chapterBeats, SET } from './career.js';
import './scenes.css';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const FOV = 42;
const T = Math.tan((FOV * Math.PI) / 360);

export function createScenes({ C, ui, camera, renderer, scene, state, player, projects, places, chapters, owner, spotFor, sfx, el, onStudied, onStory, onClose }) {
  let S = null; // the scene that's on
  let paused = false;
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const v = new THREE.Vector3();

  // ---------- where to put the camera ----------
  const nearest = (slug, x, y, z, max, facing) => {
    let best = null;
    for (const q of C.boards.boards) {
      if (q.slug !== slug) continue;
      const d = Math.hypot(q.x - x, q.y - y, q.z - z);
      if (facing && (x - q.x) * Math.sin(q.yaw) + (z - q.z) * Math.cos(q.yaw) <= 0) continue;
      if (d < max) (max = d), (best = q);
    }
    return best;
  };
  // in front of a board: `side` swings round it, `near` steps in
  function front(b, side = 0, near = 1, squeeze = 1) {
    const asp = innerWidth / innerHeight;
    const D = Math.max((b.h / 2 / T) * 2.12, (b.w / 2 / (T * asp)) * 1.3) * near;
    const nx = Math.sin(b.yaw + side);
    const nz = Math.cos(b.yaw + side);
    let dist = D * squeeze;
    if (b.frame) {
      // indoors: up to the walls, closer still if asked
      const R = b.frame.bounds;
      const o = b.frame.origin;
      while (dist > 0.8 && (b.x + nx * dist < o.x + R.minX + 0.4 || b.x + nx * dist > o.x + R.maxX - 0.4 || b.z + nz * dist < o.z + R.minZ + 0.4 || b.z + nz * dist > o.z + R.maxZ - 0.4)) dist -= 0.2;
    } else
    // (no further back than there's room, and then a wider lens)
    for (let d = 1.5; d < D; d += 0.5) if (collide(b.x + nx * d, b.z + nz * d, 0.25, b.y - 0.4, 0.8, 0.1).hit) {
      dist = Math.max(3, d - 0.6);
      break;
    }
    if (side && !b.frame && dist < D * 0.85) return front(b, 0, near);
    const drop = b.h * 0.4;
    return { pos: [b.x + nx * dist, b.y - drop * 0.25, b.z + nz * dist], look: [b.x, b.y - drop, b.z], fov: Math.min(78, (Math.atan((D / dist) * T) * 360) / Math.PI) };
  }
  // the nearest hoarding of a project with room to stand back from it, or else simply the nearest
  function roomy(slug, x, z, max) {
    const near = C.boards.boards.filter((b) => b.slug === slug).map((b) => ({ b, d: Math.hypot(b.x - x, b.y - 4, b.z - z) })).filter((q) => q.d < max).sort((p, q) => p.d - q.d);
    return (near.find((q) => front(q.b).fov < 52) || near[0])?.b || null;
  }
  // ---------- frames and screens indoors ----------
  // Each stands in for a hoarding: a picture of its own is hung over it while its story plays.
  const none = new THREE.MeshBasicMaterial({ color: '#1a0b22' });
  function frames(room) {
    if (room.frames) return room.frames;
    const n = new THREE.Vector3();
    room.frames = [];
    room.group.updateMatrixWorld(true);
    for (const m of room.clickables) {
      const a = m.userData?.action;
      const g = m.geometry?.parameters;
      if (a?.kind !== 'project' || !a.slug || m.geometry.type !== 'PlaneGeometry') continue;
      m.getWorldPosition(v);
      n.set(0, 0, 1).transformDirection(m.matrixWorld);
      if (Math.abs(n.y) > 0.6) continue;
      room.frames.push({ frame: room, of: m, n: n.clone(), turn: m.getWorldQuaternion(new THREE.Quaternion()), x: v.x + n.x * 0.04, y: v.y + n.y * 0.04, z: v.z + n.z * 0.04, yaw: Math.atan2(n.x, n.z), w: g.width, h: g.height });
    }
    return room.frames;
  }
  // the one to use: near, and big enough to see
  function frame(slug, x, z, max = 60) {
    const list = frames(state.indoor).filter((b) => slug === '*' || b.of.userData.action.slug === slug).map((b) => ({ b, d: Math.hypot(b.x - x, b.z - z) })).filter((q) => q.d < max).sort((p, q) => p.d - q.d);
    return (list.find((q) => q.b.w * q.b.h > 1.7) || list[0])?.b || null;
  }
  function hang(b) {
    const g0 = new THREE.PlaneGeometry(b.w, b.h);
    b.mesh = new THREE.Mesh(g0, none);
    b.back = new THREE.Mesh(g0, none);
    Object.assign(b, { g0, far: none, state: 0, tex: null });
    b.mesh.position.set(b.x, b.y, b.z);
    b.mesh.quaternion.copy(b.turn);
    b.back.quaternion.copy(b.turn);
    b.back.position.copy(b.mesh.position).addScaledVector(b.n, -0.015);
    b.mesh.visible = b.back.visible = false;
    scene.add(b.mesh, b.back);
  }
  function unhang(b) {
    C.boards.release(b);
    scene.remove(b.mesh, b.back);
    b.g0.dispose();
    b.mesh = b.back = null;
  }

  // How much of a board that view really shows: drawn very small, everything in black, then the board in
  // green, and counted. (Trees, wires and arches have no walls to ask. One plain material for the lot, or
  // the graphics card would have to prepare every material in the city a second time.)
  const tiny = new THREE.WebGLRenderTarget(128, 72);
  const px = new Uint8Array(128 * 72 * 4);
  const flat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 1, 0), fog: false, toneMapped: false });
  const dark = new THREE.MeshBasicMaterial({ color: '#000000', fog: false, toneMapped: false });
  const eye = new THREE.PerspectiveCamera();
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat);
  const alone = new THREE.Scene().add(card);
  function count(b, shot, near) {
    eye.fov = shot.fov;
    eye.aspect = innerWidth / innerHeight;
    eye.near = near;
    eye.far = depth(b, shot, Math.max) + 1; // (nothing beyond it matters)
    eye.position.fromArray(shot.pos);
    eye.lookAt(...shot.look);
    eye.updateProjectionMatrix();
    card.position.set(b.x, b.y, b.z);
    if (b.turn) card.quaternion.copy(b.turn);
    else card.rotation.set(0, b.yaw, 0);
    card.position.addScaledVector(v.set(0, 0, 1).applyQuaternion(card.quaternion), 0.05);
    card.scale.set(b.w, b.h, 1);
    renderer.info.render.frame++;
    renderer.setRenderTarget(tiny);
    renderer.clear();
    scene.overrideMaterial = dark;
    renderer.render(scene, eye);
    scene.overrideMaterial = null;
    renderer.render(alone, eye);
    renderer.readRenderTargetPixels(tiny, 0, 0, 128, 72, px);
    let n = 0;
    for (let i = 1; i < px.length; i += 4) if (px[i] > 128) n++;
    return n;
  }
  // the depth of its nearest corner from there
  function depth(b, shot, pick = Math.min) {
    const f = v.fromArray(shot.look).sub(pos2.fromArray(shot.pos)).normalize();
    let d = pick === Math.min ? Infinity : 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) d = pick(d, (b.x + (Math.cos(b.yaw) * sx * b.w) / 2 - shot.pos[0]) * f.x + (b.y + (sy * b.h) / 2 - shot.pos[1]) * f.y + (b.z - (Math.sin(b.yaw) * sx * b.w) / 2 - shot.pos[2]) * f.z);
    return d;
  }
  const pos2 = new THREE.Vector3();
  // the good places to look at a board from, best first
  function views(b, most = 5) {
    const shadows = renderer.shadowMap.autoUpdate;
    const clearing = renderer.autoClear;
    const back = scene.background;
    renderer.shadowMap.autoUpdate = renderer.autoClear = false;
    renderer.shadowMap.needsUpdate = false;
    scene.background = null;
    // (light, glass and holograms don't stand in the way)
    const air = [];
    scene.traverseVisible((o) => {
      if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && (o.isSprite || [].concat(o.material).every((m) => m.transparent || m.side === THREE.BackSide))) air.push(o);
    });
    for (const o of air) o.visible = false;
    const list = [];
    try {
      const all = count(b, front(b), depth(b, front(b)) * 0.96) || 1;
      const tries = [[0, 1], [0.2, 1], [-0.2, 1], [0.4, 1], [-0.4, 1], ...(b.frame ? [[0, 1, 0.75], [0.25, 1, 0.75], [-0.25, 1, 0.75], [0, 1, 0.55], [0.25, 1, 0.55], [-0.25, 1, 0.55]] : [[0.6, 1], [-0.6, 1], [0, 0.7]])];
      for (const [side, near, squeeze] of tries) {
        const shot = front(b, side, near, squeeze);
        shot.seen = count(b, shot, 0.35) / (all * Math.cos(side) * (near < 1 ? 1 / near ** 2 : 1));
        shot.near = 0.35;
        list.push(shot);
        if (list.filter((q) => q.seen > 0.93).length >= Math.min(3, most)) break;
      }
      const good = list.filter((q) => q.seen > 0.93);
      if (good.length) return good.slice(0, most);
      // nowhere is clear: leave out what's in the way
      const best = list.sort((p, q) => q.seen - p.seen)[0];
      if (best.seen < 0.8) best.near = Math.max(0.35, depth(b, best) * 0.9);
      return [best];
    } finally {
      for (const o of air) o.visible = true;
      scene.background = back;
      renderer.setRenderTarget(null);
      renderer.autoClear = clearing;
      renderer.shadowMap.autoUpdate = shadows;
    }
  }
  // round a point, from the sides nothing stands in the way of
  function clear(x, y, z, tx, ty, tz) {
    if (floorAt(x, z, y + 1, 0) > y - 1.2 || collide(x, z, 0.8, y - 0.8, 1.6, 0).hit) return false;
    const d = Math.hypot(tx - x, ty - y, tz - z);
    // (hoardings have no walls either: none across the view, none looming beside it)
    for (const b of C.boards.boards) {
      const bx = b.x - x;
      const by = b.y - y;
      const bz = b.z - z;
      const r = Math.hypot(bx, by, bz);
      if (r > d) continue;
      const along = (bx * (tx - x) + by * (ty - y) + bz * (tz - z)) / d;
      const off = Math.sqrt(Math.max(0, r * r - along * along));
      const big = Math.max(b.w, b.h) / 2;
      if (along > -big && (off < big + 1.5 || (r < big * 5 && off < along * 0.9 + big))) return false;
    }
    for (let s = 1; s < d - 7; s += 1.4) {
      const u = s / d;
      const px = x + (tx - x) * u;
      const py = y + (ty - y) * u;
      const pz = z + (tz - z) * u;
      if (collide(px, pz, 0.4, py - 0.3, 0.6, 0).hit || floorAt(px, pz, py + 0.6, 0) > py - 0.2) return false;
    }
    return true;
  }
  function round(p, R, H, want, most = 3.2) {
    const g = Math.max(-0.5, C.ground(p.x, p.z));
    const t = [p.x, g + 4, p.z];
    for (const k of [1, 1.35, 1.8, 2.4]) for (let i = 0; i < 24; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12);
      if (Math.abs(a - want) > most) break;
      const at = (q) => [p.x + Math.sin(q) * R, g + H * k, p.z + Math.cos(q) * R];
      if ([a - 0.1, a, a + 0.1].every((q) => clear(...at(q), ...t))) return { a, at, look: t, fov: 50 };
    }
    // (hemmed in: from as low over the roofs as is free)
    let y = g + H;
    while (y < g + 90 && [want - 0.1, want, want + 0.1].some((q) => floorAt(p.x + Math.sin(q) * R, p.z + Math.cos(q) * R, y + 1, 0) > y - 1.2 || collide(p.x + Math.sin(q) * R, p.z + Math.cos(q) * R, 0.8, y - 0.8, 1.6, 0).hit)) y += 3;
    return { a: want, at: (q) => [p.x + Math.sin(q) * R, y, p.z + Math.cos(q) * R], look: t, fov: 50 };
  }

  // ---------- starting ----------
  function begin(s) {
    close(true);
    S = s;
    paused = still.matches;
    s.k = -1;
    pos.copy(camera.position);
    look.set(0, 0, -20).applyQuaternion(camera.quaternion).add(camera.position);
    s.f = camera.fov;
    el.classList.add('is-on');
    document.body.classList.add('is-film');
    sfx('project');
    show(0);
    return true;
  }
  // a project, on the nearest of its hoardings (or the one given)
  function project(slug, board = null) {
    if (!projects[slug]) return false;
    const P = state.pos;
    const room = state.indoor;
    const b = board || (room ? frame(slug, P.x, P.z) : nearest(slug, P.x, P.y + 2, P.z, 26, true));
    if (!b) return false;
    const src = room ? projects[slug].images[0] : b.src;
    close(true);
    player.root.visible = false;
    if (room) hang(b);
    begin({ kind: 'project', slug, b, src, beats: beatsOf(slug, projects[slug], src), swing: views(b) });
    if (!room && b.state !== 2) C.boards.swap(b, src);
    onStudied(slug);
    return true;
  }
  // three looks at a place
  function around(p) {
    const wide = Math.atan2(state.pos.x - p.x, state.pos.z - p.z);
    // a square is seen from the air; a front door or a single hoarding from the street
    const own = C.boards.boards.find((b) => p.id === 'brand' && Math.hypot(b.x - p.x, b.z - p.z) < 1);
    if (own) {
      const good = views(own);
      if (!own.state) C.boards.swap(own, own.src);
      return [0, 1, 2].map((i) => good[i % good.length]);
    }
    if (p.id === 'home') {
      const [sx, sz] = spotFor(p.id);
      const out = Math.atan2(sx - p.x, sz - p.z);
      return [round(p, 22, 7.5, out, 0.5), round(p, 21, 5, out + 0.5, 0.5), round(p, 25, 10, out - 0.4, 0.5)];
    }
    return [round(p, 58, 26, wide), round(p, 34, 9, wide + 1.3), round(p, 42, 16, wide - 1.5)];
  }
  // a place: what it is, what I do there, and what we made
  function place(p, { tour = false, index = 0, total = 0, onNext } = {}) {
    if (state.indoor || !p) return false;
    const air = around(p);
    const beats = [{ title: true, head: p.name, label: tour ? `Stop ${index + 1} of ${total}` : '', text: p.lead, chips: p.makes, shot: air[0], nums: [], pics: [] }];
    const how = { hq: 'What I do', lab: 'What happens here', home: 'About me', fun: 'After hours' }[p.id] || 'How I work with this team';
    p.how.forEach((t, i) => beats.push({ label: how, head: t, long: true, shot: air[(i + 1) % 3], pics: [] }));
    if (p.id === 'home' || p.id === 'hq') beats.push({ label: '', head: '', nums: owner.numbers.map((n) => [n.value, n.label]), big: true, shot: air[0], pics: [] });
    for (const slug of p.projects) {
      const b = roomy(slug, p.x, p.z, 220);
      const q = projects[slug];
      if (b && q) beats.push({ label: 'Work shipped together', head: q.title, sub: q.client, text: q.tagline, nums: (q.metrics || []).slice(0, 2), board: b, slug, pics: [] });
    }
    const next = places[(places.indexOf(p) + 1) % places.length];
    beats.at(-1).last = true;
    ui.markVisited(p.id);
    ui.hidePlace();
    return begin({ kind: 'place', p, beats, tour, next, onNext, more: index + 1 < total });
  }

  // the building you're in, stop by stop
  function room(p) {
    const r = state.indoor;
    if (!r || r.id !== p?.id) return false;
    const k = stopAt(r, state.pos.x, state.pos.z);
    ui.hidePlace();
    player.root.visible = false;
    begin({ kind: 'room', p, beats: roomBeats(r, frame), next: places[(places.indexOf(p) + 1) % places.length] });
    player.root.visible = false;
    if (k) show(k);
    return true;
  }
  // a chapter of the career, from its arch on the story wall
  function chapter(k) {
    const c = chapters[k];
    const p = places.find((q) => q.id === SET[c?.id]);
    if (state.indoor || !p) return false;
    const arch = (i) => {
      const a = C.acts.find((q) => q.kind === 'chapter' && q.index === i);
      return { pos: [a.view[0], a.y + 2.5, a.view[1]], look: [a.x, a.y + 1.1, a.z], fov: 50 };
    };
    const beats = chapterBeats(chapters, k, { projects, arch, air: around(p), board: (slug) => roomy(slug, p.x, p.z, Infinity) });
    ui.hidePlace();
    return begin({ kind: 'chapter', c, i: k, p, beats, more: k + 1 < chapters.length });
  }

  // ---------- a beat ----------
  const key = (act, name, k, ghost = true) => `<button class="btn${ghost ? ' btn--ghost' : ''}" data-do="${act}">${name}${k ? ` <kbd>${k}</kbd>` : ''}</button>`;
  function show(k) {
    const s = S;
    if (!s) return;
    s.k = Math.max(0, Math.min(s.beats.length - 1, k));
    const b = (s.beat = s.beats[s.k]);
    s.t = 0;
    s.pic = -1;
    s.long = holds(b);
    // how the camera sits for it
    if (s.kind === 'project') s.shot = s.swing[s.k % s.swing.length];
    else {
      const was = s.shot;
      s.shot = b.board ? (b.shot ||= views(b.board, 1)[0]) : b.shot;
      if (b.board && !b.board.frame && !b.board.state) C.boards.swap(b.board, b.board.src);
      // (a cut, not a flight through houses, whenever it's somewhere else)
      if (was !== s.shot) s.cut = true;
    }
    const nums = (b.nums || []).slice(0, 6);
    const last = s.k === s.beats.length - 1;
    const list = nums.length ? `<ul class="gs__n${b.big ? ' is-big' : ''}">${nums.map((m) => `<li><b data-v="${esc(m[0])}">${esc(m[0])}</b><span>${esc(m[1])}</span></li>`).join('')}</ul>` : '';
    const alone = !b.head && !b.quote && !b.tale; // (numbers by themselves take the words' place)
    const words = b.quote
      ? `<blockquote>${esc(b.quote)}</blockquote>${b.who ? `<p class="gs__c">${esc(b.who)}</p>` : ''}`
      : `${b.label ? `<p class="gs__c">${esc(b.label)}</p>` : ''}${b.tale ? `<p class="gs__o">${esc(b.tale)}</p>` : ''}${b.head ? `<h2 class="${b.long ? 'is-long' : ''}">${esc(b.head)}</h2>` : ''}${b.sub ? `<p class="gs__r">${esc(b.sub)}</p>` : ''}${alone ? list : ''}`;
    const side = `${b.text ? `<p class="gs__t">${esc(b.text)}</p>` : ''}${b.items ? `<ol class="gs__i${b.plain ? ' is-plain' : ''}">${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ol>` : ''}${b.rows ? `<dl class="gs__d">${b.rows.map((r) => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>` : ''}${b.chips?.length ? `<p class="gs__h">${b.chips.map(esc).join(', ')}</p>` : ''}
      ${alone ? '' : list}<p class="gs__p" aria-live="polite"></p>`;
    const keys = [];
    if (s.kind === 'project') {
      keys.push(last ? key('again', 'Watch again', '→', false) : key('next', 'Next', '→', false));
      if (b.pics.some((p) => p.film)) keys.push(key('film', 'Watch the film', 'F'));
      if (last && projects[s.slug].play) keys.push(key('play', esc(projects[s.slug].play.label)));
      keys.push(key('page', 'Full case study', 'E'));
    } else {
      if (!last) keys.push(key('next', 'Next', '→', false));
      if (b.slug) keys.push(key('story', 'Play its story', 'E', !last));
      if (s.kind === 'chapter') {
        if (last && s.more) keys.unshift(key('chapter', 'Play this chapter', 'N', false));
        else if (s.more) keys.push(key('chapter', 'Next chapter', 'N'));
        else if (last) keys.push(key('hire', 'Work with me', '', false));
        if (s.c.visit && last) keys.push(key('visit', 'Visit the Hall of Fame'));
      } else if (last && !s.tour) {
        if (s.p.id === 'home') keys.push(key('hire', 'Write to me', '', false));
        keys.push(key('go', `Go to ${esc(s.next.name)}`, 'N'));
      }
      if (s.tour) keys.push(s.more ? key('stop', 'Next stop', 'N', !last) : '');
      if (!b.slug) keys.push(key('page', s.kind === 'chapter' ? 'Read it as a page' : 'All about this place', 'E'));
    }
    if (!last) keys.push(`<button class="btn btn--ghost" data-do="hold" aria-pressed="${paused}">${paused ? 'Play' : 'Pause'} <kbd>Space</kbd></button>`);
    keys.push(key('off', s.tour ? 'Explore from here' : 'Walk on', 'Esc'));
    // (a button that had the focus hands it to its successor)
    const had = el.contains(document.activeElement) ? document.activeElement.dataset.do : null;
    el.innerHTML = `<ol class="gs__b" aria-hidden="true">${s.beats.map((_, i) => `<li><u style="transform:scaleX(${i < s.k ? 1 : 0})"></u></li>`).join('')}</ol>
      ${b.rail && s.kind === 'chapter' ? `<ol class="gs__y" aria-label="Chapters">${chapters.map((c, i) => `<li><button data-ch="${i}" style="--c:${c.color}"${i === s.i ? ' aria-current="true"' : ''} aria-label="Chapter ${c.n}, ${esc(c.years)}: ${esc(c.title)}"><b>${esc(c.years)}</b><span>${esc(c.title)}</span></button></li>`).join('')}</ol>` : ''}<div class="gs__w">${words}</div><div class="gs__s">${side}</div><div class="gs__k">${keys.join('')}</div>`;
    if (had) (el.querySelector(`[data-do="${had}"]`) || el.querySelector('[data-do]')).focus();
    s.bar = el.querySelectorAll('.gs__b u')[s.k];
    el.classList.remove('is-beat');
    void el.offsetWidth;
    el.classList.add('is-beat');
    runUp(0);
    const on = el.querySelector('.gs__y [aria-current]');
    if (on) on.closest('ol').scrollLeft = on.offsetLeft - on.closest('ol').offsetLeft - 60;
    // (the next hoarding's picture, fetched ahead)
    const ahead = s.beats[s.k + 1]?.board;
    if (ahead && ahead !== b.board && ahead.src && !ahead.state) new Image().src = ahead.src;
    if (b.pics.length) picture(0);
    else stopFilm();
    if (last && s.kind !== 'place' && !s.told) (s.told = true), onStory(...(s.kind === 'project' ? [s.slug, projects[s.slug].title] : s.kind === 'room' ? [`room-${s.p.id}`, s.beats[0].head] : [`chapter-${s.c.id}`, s.c.title]));
  }
  let filmed = null;
  function stopFilm() {
    filmed?.pause();
    filmed?.removeAttribute('src');
    filmed = null;
  }
  function picture(i) {
    const s = S;
    const p = s.beat.pics[i];
    s.pic = i;
    stopFilm();
    if (s.b.frame) s.b.mesh.visible = s.b.back.visible = true;
    if (p.video) filmed = C.boards.film(s.b, p.video);
    else if (p.src) C.boards.swap(s.b, p.src, p.src !== s.src);
    const n = s.beat.pics.length;
    const bare = !s.beat.head && !s.beat.quote && !s.beat.nums?.length;
    if (bare) el.querySelector('.gs__w').innerHTML = p.cap ? `<h2 class="is-long">${esc(p.cap)}</h2>` : `<h2>${esc(projects[s.slug].title)}</h2>`;
    el.querySelector('.gs__p').textContent = [p.cap && !bare && p.cap !== s.beat.head ? p.cap : '', n > 1 ? `${i + 1} of ${n}` : ''].filter(Boolean).join('  ·  ');
    if (i) sfx('shutter');
    // (have the next one ready)
    const n1 = s.beat.pics[i + 1] || s.beats[s.k + 1]?.pics[0];
    if (n1?.src && !n1.video) new Image().src = n1.src;
  }
  // numbers run up to where they stand
  function runUp(k) {
    for (const b of el.querySelectorAll('[data-v]')) {
      const m = b.dataset.v.match(/^([^\d]*)([\d,.]+)(.*)$/);
      if (!m) continue;
      const val = parseFloat(m[2].replace(/,/g, ''));
      const dec = (m[2].split('.')[1] || '').length;
      b.textContent = k >= 1 ? b.dataset.v : `${m[1]}${(val * k).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${m[3]}`;
    }
  }

  // ---------- what the buttons and keys do ----------
  function step(d) {
    const s = S;
    if (!s) return;
    // picture by picture, then on
    const i = s.pic + d;
    if (i >= 0 && i < s.beat.pics.length) return (s.done = from(s.beat, i)), picture(i);
    if (s.k + d >= s.beats.length) return s.kind === 'project' ? show(0) : undefined;
    if (s.k + d < 0) return;
    sfx('click');
    show(s.k + d);
  }
  function doIt(what) {
    const s = S;
    if (!s) return;
    if (what === 'next') step(1);
    else if (what === 'again') show(0);
    else if (what === 'hold') {
      paused = !paused;
      const b = el.querySelector('[data-do="hold"]');
      if (b) (b.firstChild.textContent = paused ? 'Play ' : 'Pause '), b.setAttribute('aria-pressed', paused);
    } else if (what === 'off') leave();
    else if (what === 'film') {
      const p = s.beat.pics[Math.max(0, s.pic)];
      const f = p?.film ? p : s.beat.pics.find((q) => q.film);
      if (f) (paused = true), doIt.sync(), ui.openWeb(f.film, f.cap || s.beat.head || projects[s.slug].title);
    } else if (what === 'play') window.open(projects[s.slug].play.url, '_blank', 'noopener');
    else if (what === 'page') {
      if (s.kind === 'project') return close(true), ui.openProject(s.slug);
      close(true);
      if (s.kind === 'chapter') return onClose?.('chapter', s.i);
      ui.showPlace(s.p, { expand: true });
    } else if (what === 'story') {
      const { slug, board } = s.beat;
      const back = { ...s };
      close(true);
      project(slug, board);
      S.back = back; // (and then on from there)
    } else if (what === 'go') close(true), onClose?.('go', s.next.id);
    else if (what === 'stop') close(true), s.onNext?.();
    else if (what === 'chapter') chapter(s.i + 1);
    else if (what === 'visit') close(true), onClose?.('go', s.c.visit);
    else if (what === 'hire') close(true), ui.openAbout('contact');
  }
  doIt.sync = () => {
    const b = el.querySelector('[data-do="hold"]');
    if (b) (b.firstChild.textContent = paused ? 'Play ' : 'Pause '), b.setAttribute('aria-pressed', paused);
  };
  el.addEventListener('click', (e) => {
    const ch = e.target.closest('[data-ch]');
    if (ch) return void chapter(+ch.dataset.ch);
    const b = e.target.closest('[data-do]');
    if (b) doIt(b.dataset.do);
  });
  function press(k) {
    const has = (w) => el.querySelector(`[data-do="${w}"]`);
    if (k === 'arrowright' || k === 'd') return step(1), true;
    if (k === 'arrowleft' || k === 'a') return step(-1), true;
    if (k === ' ') return doIt('hold'), true;
    if (k === 'escape' || k === 's' || k === 'w') return leave(), true;
    if (k === 'f' && has('film')) return doIt('film'), true;
    if (k === 'n') return has('stop') ? doIt('stop') : has('chapter') ? doIt('chapter') : has('go') && doIt('go'), true;
    if (k === 'e') return doIt(has('story') ? 'story' : 'page'), true;
    return false;
  }

  // ---------- ending ----------
  function leave() {
    const s = S;
    if (!s) return;
    // back to the place it was opened from
    if (s.back) {
      const back = s.back;
      const { k } = back;
      close(true);
      begin(back);
      if (back.kind === 'room') player.root.visible = false;
      return show(k);
    }
    close();
    if (s.tour) onClose?.('tour');
  }
  function close(quiet = false) {
    if (!S) return;
    const s = S;
    S = null;
    stopFilm();
    if (s.b?.frame) unhang(s.b);
    else if (s.b && (s.b.src !== s.src || s.b.fit)) C.boards.swap(s.b, s.src);
    state.shot = null;
    camera.near = 0.35;
    camera.updateProjectionMatrix();
    el.classList.remove('is-on');
    if (el.contains(document.activeElement)) document.activeElement.blur();
    document.body.classList.remove('is-film');
    player.root.visible = true;
    if (!quiet) sfx('close');
  }

  function update(dt) {
    const s = S;
    if (!s) return;
    if (s.tour && state.mode !== 'tour') return close(true);
    // (something's open on top: hold)
    const under = document.querySelector('#webpop.is-open');
    const go = !paused && !under;
    s.t += dt;
    if (go) s.done = (s.t === dt ? 0 : s.done || 0) + dt;
    else if (s.t === dt) s.done = 0;
    // (everything between here and the board goes, when there's no clear view of it)
    if (camera.near !== (s.shot.near || 0.35)) (camera.near = s.shot.near || 0.35), camera.updateProjectionMatrix();
    if (s.t < 2.4) runUp(Math.max(0, Math.min(1, (s.t - 0.35) / 1.1)) ** 0.5);
    if (s.bar) s.bar.style.transform = `scaleX(${Math.min(1, s.done / s.long).toFixed(3)})`;
    const b = s.beat;
    if (b.pics.length > 1) {
      if (s.pic < b.pics.length - 1 && s.done >= from(b, s.pic + 1)) picture(s.pic + 1);
    }
    if (go && s.done >= s.long) {
      if (s.k < s.beats.length - 1) return show(s.k + 1);
      if (s.tour && s.more) return doIt('stop');
      if (s.kind === 'chapter' && s.more) return chapter(s.i + 1);
    }
    // ----- the camera: settles on its mark, then keeps drifting a little
    const q = s.shot;
    const drift = still.matches ? 0 : Math.min(1, s.t / 14);
    let to;
    if (q.at) to = q.at(q.a - 0.1 + drift * 0.2);
    else {
      const [x, y, z] = q.pos;
      const [lx, , lz] = q.look;
      const in_ = 1 - drift * 0.07;
      to = [lx + (x - lx) * in_, y, lz + (z - lz) * in_];
    }
    const e = s.cut || still.matches ? 1 : 1 - Math.exp(-dt * 2.6);
    s.cut = false;
    pos.lerp(v.fromArray(to), e);
    look.lerp(v.fromArray(q.look), e);
    s.f += (q.fov - s.f) * e;
    state.shot = { pos: pos.toArray(), look: look.toArray(), fov: s.f };
  }

  return { project, place, chapter, room, update, close, leave, press, step, nearest, show, get on() { return S; } };
}
