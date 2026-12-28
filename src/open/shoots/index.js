// Productions: which there are, where they start, and everything the city lends them.
import * as THREE from 'three';
import { createKit } from './kit.js';
import { buildSets } from './sets.js';
import { golden } from './golden.js';
import { edition } from './edition.js';
import { prompt } from './prompt.js';
import { always } from './always.js';
import { doors } from './doors.js';
import { toss } from './toss.js';
import { frame } from './frame.js';
import { wall } from './wall.js';
import { thursday } from './thursday.js';
import { diya } from './diya.js';
import { createTrade } from './trade.js';
import { stick } from '../../touch.js';
import { line } from '../gps.js';
import { floorAt, collide } from '../phys.js';
import { giveProp } from '../../characters.js';
import { MISSIONS, cover } from '../covers.js';
import { createActing } from './acting.js';
import { createStage } from './stage.js';
import { BRIEF } from './brief.js';

const UP = 0.42; // (what a wheel can climb)

export { buildSets };
export const SHOOTS = [golden, always, edition, doors, wall, toss, frame, prompt, thursday, diya];
const ART = {
  golden: '<svg viewBox="0 0 120 86" aria-hidden="true"><circle cx="60" cy="50" r="30" fill="#fff1c9"/><path d="M0 62h120v24H0z" fill="#1d102a"/><path d="M34 60c2-9 8-13 16-14l7-9h17l9 10c8 1 13 4 14 13z" fill="#e8283c"/><circle cx="48" cy="62" r="7" fill="#1d102a" stroke="#fff1c9" stroke-width="3"/><circle cx="83" cy="62" r="7" fill="#1d102a" stroke="#fff1c9" stroke-width="3"/><path d="M8 10v10M8 10h12M112 10v10M112 10h-12M8 78v-8M112 78v-8" stroke="#1d102a" stroke-width="3" fill="none"/></svg>',
  edition: '<svg viewBox="0 0 120 86" aria-hidden="true"><g transform="rotate(-9 60 43)"><path d="M32 6h56v74H32z" fill="#f7e8d4"/><path d="M32 6h56v13H32z" fill="#1d102a"/><path d="M37 25h46v28H37z" fill="#ffb02e"/><circle cx="60" cy="39" r="9" fill="#1d102a"/><path d="M37 59h46M37 65h46M37 71h30" stroke="#1d102a" stroke-width="2.5"/></g><path d="M2 34h18M6 46h14M0 58h20" stroke="#1d102a" stroke-width="4" stroke-linecap="round"/></svg>',
  always: '<svg viewBox="0 0 120 86" aria-hidden="true"><rect x="39" y="3" width="42" height="80" rx="7" fill="#1d102a"/><rect x="43" y="9" width="34" height="68" rx="2" fill="#fff1c9"/><path d="M60 50 47 37c-6-8 6-17 13-8 7-9 19 0 13 8z" fill="#ff3f7f"/><path d="M48 60h24M48 67h15" stroke="#1d102a" stroke-width="4"/><path d="M99 32l-8-8c-3-5 4-10 8-5 4-5 11 0 8 5zM20 56l-10-10c-4-6 5-12 10-6 5-6 14 0 10 6z" fill="#1d102a"/></svg>',
  doors: '<svg viewBox="0 0 120 86" aria-hidden="true"><path d="M26 82V40c0-18 16-28 34-32 18 4 34 14 34 32v42z" fill="#1d102a"/><path d="M38 82V44c0-12 11-19 22-22 11 3 22 10 22 22v38z" fill="#e2407a"/><circle cx="60" cy="45" r="13" fill="#fff1c9"/><path d="M42 82c2-12 6-16 9-16s7 4 9 16c2-12 6-16 9-16s7 4 9 16z" fill="#1d102a"/><path d="M6 12l12 5-6 11-10-5zM106 22l9 6-7 9-9-6z" fill="#1d102a"/></svg>',
  toss: '<svg viewBox="0 0 120 86" aria-hidden="true"><rect x="12" y="12" width="96" height="60" rx="7" fill="#1d102a"/><path d="M19 19h82v46H19z" fill="#6fae55"/><g transform="rotate(38 60 42)"><path d="M55 4h10v18H55z" fill="#1d102a"/><path d="M52 21h16v46c-5 5-11 5-16 0z" fill="#fff1c9"/></g><circle cx="88" cy="32" r="7.500" fill="#e8283c"/><path d="M38 82h44" stroke="#1d102a" stroke-width="6"/></svg>',
  frame: '<svg viewBox="0 0 120 86" aria-hidden="true"><path d="M8 72h104v8H8z" fill="#1d102a"/><g fill="#1d102a" opacity=".28"><path d="M22 70 16 36h20l-4 34z"/><path d="M46 70 40 30h20l-4 40z"/></g><path d="M80 72 68 26c6-7 20-7 26 0z" fill="#ff7a3c"/><path d="M72 38h18M74 48h14M76 58h9" stroke="#c4501f" stroke-width="2.500"/><path d="M81 23C76 14 70 13 68 7c6 0 9 4 12 8 0-6 2-11 6-13 1 6 0 11-2 16 3-3 7-5 12-4-2 5-7 8-13 9z" fill="#2c8a4a"/><circle cx="77" cy="36" r="2.500" fill="#1d102a"/><circle cx="86" cy="36" r="2.500" fill="#1d102a"/></svg>',
  wall: '<svg viewBox="0 0 120 86" aria-hidden="true"><path d="M8 6h104v64H8z" fill="#fff1c9"/><path d="M8 6h62c-6 20 8 40-4 64H8z" fill="#e2407a"/><circle cx="38" cy="34" r="16" fill="#ffcf4a"/><path d="M58 0v46M94 0v46M54 46h44v12H54z" fill="#1d102a" stroke="#1d102a" stroke-width="3"/><path d="M8 78h104" stroke="#1d102a" stroke-width="7"/><circle cx="76" cy="36" r="6" fill="#1d102a"/></svg>',
  thursday: '<svg viewBox="0 0 120 86" aria-hidden="true"><path d="M60 2c14 14 18 32 14 52H46C42 34 46 16 60 2z" fill="#fff1c9"/><path d="M46 40 32 58l3 10 13-9zM74 40l14 18-3 10-13-9z" fill="#e2407a"/><circle cx="60" cy="30" r="8" fill="#1d102a"/><path d="M50 58h20l-4 16-6 10-6-10z" fill="#ff7a3c"/><path d="M12 14v14M5 21h14M104 30v12M98 36h12" stroke="#1d102a" stroke-width="4"/></svg>',
  diya: '<svg viewBox="0 0 120 86" aria-hidden="true"><circle cx="60" cy="32" r="30" fill="#ffe08a" opacity=".6"/><path d="M60 6c11 15 14 22 8 31-4 6-13 5-16-1-4-9 3-16 8-30z" fill="#ff7a3c"/><path d="M60 21c5 7 5 11 2 14-3 2-6 0-6-4 0-3 2-6 4-10z" fill="#fff1c9"/><path d="M12 44h96c-4 22-24 34-48 34S16 66 12 44z" fill="#1d102a"/><path d="M26 55h68" stroke="#e2407a" stroke-width="5" stroke-dasharray="2 9" stroke-linecap="round"/></svg>',
  prompt: '<svg viewBox="0 0 120 86" aria-hidden="true"><path d="M18 80V42c0-24 20-36 42-40 22 4 42 16 42 40v38z" fill="#1d102a"/><path d="M29 80V46c0-18 14-27 31-31 17 4 31 13 31 31v34z" fill="#ff7ec0"/><ellipse cx="60" cy="48" rx="17" ry="16" fill="#8d8fa3"/><ellipse cx="38" cy="47" rx="10" ry="13" fill="#7c7e93"/><ellipse cx="82" cy="47" rx="10" ry="13" fill="#7c7e93"/><path d="M60 52c0 12 0 22 9 22" stroke="#8d8fa3" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="53" cy="44" r="3" fill="#1d102a"/><circle cx="67" cy="44" r="3" fill="#1d102a"/></svg>',
};

export function createShoots(D) {
  const { C, state, driver, player, camera, G, sets } = D;
  const save = G.save;
  let hidden = false;
  let props = null;
  let way = null;
  let trade = null;
  const acting = (state.acting = createActing(player, state, C));
  const env = {
    acting, SETOF: (id) => SHOOTS.find((q) => q.id === id).set,
    stick, skill: (id) => trade?.skill(id) || 1, skills: () => trade?.skills() || [],
    ...D, sets, save, spec: D.spec, line,
    keep: G.keep, xp: G.xp, badges: G.badges,
    get pos() { return driver.S.on ? driver.S : state.pos; },
    heading: () => (driver.S.on ? driver.S.heading : state.heading),
    img: (slug) => D.img(D.projects[slug].images[0]),
    sun: () => D.sun(),
    // you, at a place on a set, turned to somebody there
    stand(s, x, z, to) {
      const [a, b] = s.at(x, z);
      D.putAt(a, b, s.at(...to), s.y + 1);
      state.pos.set(a, floorAt(a, b, s.y + 1, UP), b);
    },
    face(x, z) {
      const r = state.indoor;
      if (!r) return;
      state.pos.set(r.origin.x + x, r.origin.y, r.origin.z + z);
      state.heading = Math.PI;
      state.yaw = 0;
      state.pitch = 0.2;
    },
    pose(kind) {
      if (kind === 'phone') kind = 'cCall';
      const ring = kind === 'cCall' || kind === 'cFilm';
      if (ring && !props) props = giveProp(player, 'phone');
      if (props) props.visible = ring;
      // (what your hands are full of goes with you; anything else, you stand still for)
      acting.hands = /^[cd][A-Z]/.test(kind || '') ? kind : null;
      if (acting.hands) kind = null;
      state.pose = kind;
      state.poseUntil = kind ? C.time + 60 : 0;
    },
    hide: (on) => ((hidden = on), (player.root.visible = !on)),
    // a car of the unit's own, ready on the road
    mount(id, p) {
      if (driver.S.on) D.getOut(true);
      const y = floorAt(p.x, p.z, p.y + 1, UP);
      let v = C.garage.all.find((q) => q.unit === id && !q.driven);
      if (!v) (v = C.garage.add(D.spec(id), p.x, p.z, p.h, y)), (v.unit = id);
      for (const q of C.garage.all) if (q !== v && !q.driven && Math.hypot(q.x - p.x, q.z - p.z) < 6) (q.x += Math.cos(p.h) * 9), (q.z -= Math.sin(p.h) * 9);
      Object.assign(v, { x: p.x, z: p.z, y: y + 0.08, heading: p.h, vx: 0, vz: 0, lie: 0, down: 0 });
      v.obj.position.set(v.x, v.y, v.z);
      D.putAt(p.x, p.z, null, y + 1);
      D.getIn(v, true);
      driver.repair();
      return v;
    },
    mounted: () => (driver.S.on ? driver.car : null),
    off: () => driver.S.on && D.getOut(true),
    // (left where the unit keeps it)
    park(v, s, x, z) {
      const [a, b] = s.at(x, z);
      const y = floorAt(a, b, s.y + 2, UP);
      Object.assign(v, { x: a, z: b, y, heading: s.yaw, vx: 0, vz: 0 });
      v.obj.position.set(a, y, b);
      v.obj.rotation.set(0, s.yaw, 0);
    },
    // the road's yours: nobody else on it till you're done
    shut(L) {
      const cell = new Set();
      for (const p of L) for (const a of [-12, 0, 12]) for (const b of [-12, 0, 12]) cell.add(`${Math.round((p.x + a) / 12)},${Math.round((p.z + b) / 12)}`);
      const on = (x, z) => cell.has(`${Math.round(x / 12)},${Math.round(z / 12)}`);
      C.traffic.course = on;
      for (const c of C.traffic.cars) if (c.on && !c.rival && on(c.x, c.z)) (c.on = false), (c.y = -99);
    },
    // is there room for something this wide?
    free(x, z, r, y) {
      const o = collide(x, z, r, y + 0.1, 2);
      if (Math.hypot(o.x - x, o.z - z) > 0.05) return false;
      return !C.garage.all.some((v) => !v.driven && Math.hypot(v.x - x, v.z - z) < r + 2.4);
    },
    bounce(nx, nz, deep) {
      const S = driver.S;
      const o = collide(S.x + nx * (deep + 0.1), S.z + nz * (deep + 0.1), 0.6, S.y + 0.05, 1.3, UP);
      S.x = o.x;
      S.z = o.z;
      const v = driver.D.vel(new THREE.Vector3());
      const d = v.x * nx + v.z * nz;
      if (d < 0) driver.D.setVel(v.x - nx * d * 1.35, v.z - nz * d * 1.35);
    },
    arrow: (p) => (way = p),
    goSet: D.goSet, leaveSet: () => D.leaveRoom(true), light: D.light, backdrop: D.backdrop,
    openReal: D.openReal,
    start: (def) => start(def.id),
    onStop() {
      hidden = false;
      player.root.visible = true;
      way = null;
      env.pose(null);
      acting.clear();
      state.sway = 0;
      state.close = 0;
      C.traffic.course = null;
      if (state.indoor?.id === 'prompt' || state.indoor?.id === 'frame') D.leaveRoom(true);
      trade?.ended();
      G.repaint();
    },
  };
  env.stage = createStage(env, C);
  env.brief = (id) => BRIEF[id];
  env.cover = cover;
  const kit = createKit(env);
  trade = createTrade({ env, G, SHOOTS, ART, sets, kit });

  function start(id) {
    const def = SHOOTS.find((q) => q.id === id);
    if (!def) return;
    G.clear();
    // from wherever you were: a loading screen, and the first scene comes up on the set
    kit.play(def, () => {
      if (state.indoor) D.leaveRoom(true);
      env.off();
    });
  }
  const near = (x, y, z) => {
    for (const d of SHOOTS) {
      const p = sets[d.set].start;
      if (Math.hypot(p.x - x, p.z - z) < 2.2 && Math.abs(p.y - y) < 2) return d;
    }
    return null;
  };
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffcf4a', transparent: true, opacity: 0.85 }));
  cone.material.userData.looked = true;
  cone.visible = false;
  D.world.add(cone);

  return {
    where: (id) => { const p = sets[SHOOTS.find((q) => q.id === id).set].start; return { x: p.x, y: p.y, z: p.z }; },
    ring: () => trade.soon(),
    start, near, kit, SHOOTS, env, trade, favour: (id) => trade.favour(id),
    beds: kit.beds,
    get run() { return kit.run; },
    get hold() { return kit.hold; },
    get film() { return kit.film; },
    get music() { return kit.music; },
    get screen() { return kit.screen; },
    get halted() { return kit.halted; },
    key: kit.key,
    stop: kit.stop,
    stars: () => SHOOTS.reduce((s, d) => s + (save.camps?.[d.id]?.stars || 0), 0),
    marks: () => SHOOTS.map((d) => [sets[d.set].start.x, sets[d.set].start.z, d.color, 6, 'shoot', d.name]),
    tab: () => `<h2 class="gm-h">Campaigns</h2><p class="gm-p">Make each one yourself: write it, crew it, shoot it, and see it go out.</p>${trade.head()}<ul class="gm-sh">${MISSIONS.map((d) => {
      const n = save.camps?.[d.id]?.stars || 0;
      return `<li><button data-shoot="${d.id}" style="--c:${d.color}"><img class="shot" src="${cover(d.id, true)}" alt="" loading="lazy"><span class="k">${d.kind}</span><h3>${d.name}</h3><p>${d.line}</p><span class="st" aria-label="${n} of 3 stars">${[0, 1, 2].map((i) => `<i class="${i < n ? 'is-on' : ''}"></i>`).join('')}</span></button></li>`;
    }).join('')}</ul>`,
    update(t, dt, busy) {
      // the crews, whenever you're about
      const P = state.shot ? { x: state.shot.pos[0], z: state.shot.pos[2] } : state.pos;
      for (const S of Object.values(sets)) {
        const d = Math.hypot(S.s.x - P.x, S.s.z - P.z);
        const on = d < 90 && !state.indoor;
        for (const a of Object.values(S.who)) {
          a.root.visible = on || (kit.run && Math.hypot(a.root.position.x - P.x, a.root.position.z - P.z) < 60 && !state.indoor);
          if (a.root.visible) a.update(t, dt);
        }
        if (on) S.update?.(t, dt);
        S.ring.visible = !kit.run && d < 220;
        S.ring.children[0].scale.setScalar(1 + Math.sin(t * 2.4) * 0.06);
        // (nobody by the ring: they look round at whoever walks in)
        if (on && !kit.run && Math.hypot(state.pos.x - S.start.x, state.pos.z - S.start.z) < 6) for (const a of Object.values(S.who)) if (['point', 'wave', 'present'].includes(a.was)) a.face(state.pos.x, state.pos.z);
      }
      env.stage.update(t, dt, P);
      cone.visible = !!way && !kit.film;
      if (way) {
        cone.position.set(way.x, way.y + 2.6 + Math.sin(t * 4) * 0.15, way.z);
        cone.rotation.y = way.h;
      }
      if (!busy) kit.update(dt);
      else kit.beds.update(true);
      if (!busy) trade.update(dt);
      if (hidden) player.root.visible = false;
      void camera;
    },
  };
}
