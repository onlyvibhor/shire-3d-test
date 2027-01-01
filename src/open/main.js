// The open city (?look=city): a land of its own, about 1.6 km across, with a district for each part of the
// work, highways over it and open country round it. It shares the case studies, the interface, the people
// and the vehicles with the island; everything else lives in this folder.
import { capRenderer } from '../compat.js';
import { repairAllNormals } from '../normals.js';
import * as THREE from 'three';
import { step, finishLoading, hideLoader } from '../loading.js';
import { loadFonts } from '../type.js';
import { createYou } from './wardrobe.js';
import { startAudio, sfx, updateAudio, useScore, sting, audioDebug } from '../audio.js';
import { createScore } from './score.js';
import { STATIONS } from './tracks.js';
import '../style.css';
import '../theme.css';
import '../mobile.css';
import { OWNER, PILLARS, PROJECTS, AWARDS, CONTACT, FAVOURITES, TOOLS, AWARD_LIST, CAREERS, NPC_TALK } from '../data.js';
import { CHAPTERS } from '../chapters.js';
import { PLACES as BASE } from '../mini/layout.js';
import { hillFort, mirrorPalace } from './forts.js';
import { spires, buildSpinners } from './towers.js';
import { worldFor } from './worlds.js';
import { loadCityArt, loadCityEnv, artKitMat } from '../cityart.js';
import { loadPeople } from '../people.js';
import { loadRides } from '../ridemodels.js';
import { NIGHT_GLOWS } from '../materials.js';
import { makePerson, animate, animateBlend, hit, registerPose, giveProp } from '../characters.js';
import { createDriveFX } from '../drivefx.js';
import { createUI } from '../ui.js';
import { createQuest } from '../quest.js';
import { INDOOR_PINK } from '../rooms/finish.js';
import { isTouch, stick, initTouch, goLandscape, resetStick } from '../touch.js';
import { createMoves } from './moves.js';
import { pad, readPad, rumble } from './pad.js';
import { createDriveHUD } from '../drivehud.js';
import { pixelRatio, contextLost, LOW } from '../gfxmem.js';
import { NODES, NODE_R, NODE_Y, DISTRICTS, ground, coastZ, roadGap, districtAt, nearRoad, BOUNDS, SEA } from './plan.js';
import { floorAt, collide, inside, slabBetween, inWater, surface } from './phys.js';
import * as phys from './phys.js';
import { makeMats, registerKit, plainKits, shutSheets, M } from './build.js';
import { createCore } from './core.js';
import { createVoices, createPartyMusic } from './voices.js';
import { buildLand, buildSky, buildRoads, buildSigns, registerNature, plantLand } from './land.js';
import { fillStreets } from './houses.js';
import { dressCity, buildGates } from './dress.js';
import { buildRing } from './ring.js';
import { buildPlaces } from './places.js';
import { buildSets, createShoots } from './shoots/index.js';
import { createBoards, SLOTS } from './boards.js';
import { createSmash } from './smash.js';
import { playerPos } from '../playerpos.js';
import { CYCLE, createGarage, createDriver, createTraffic, createPeople } from './life.js';
import { createCityMap } from './map.js';
import { createGame } from './game.js';
import { CARS, MOTO } from '../carspecs.js';
import { slim, onceAll } from './lean.js';
import { createBodies } from './bodies.js';
import { createPace } from './pace.js';
import { createShell } from './shell.js';

const NIGHT_SEA = new THREE.Color('#16406e');

document.title = 'Vibhor Mathur · The open city';
document.body.classList.add('is-city');
document.getElementById('map-title').textContent = 'Vibhor’s city';

// ---------- renderer, scene, light ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// (a MacBook's screen has more points than the eye can tell apart in a moving city: two and a half million will do)
const sharp = () => Math.min(pixelRatio(innerWidth, innerHeight), Math.sqrt(2.6e6 / Math.max(1, innerWidth * innerHeight)));
renderer.setPixelRatio(sharp());
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = !LOW;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
capRenderer(renderer);
canvas.addEventListener('webglcontextlost', (e) => (e.preventDefault(), contextLost()));
const scene = new THREE.Scene();
const world = new THREE.Group();
scene.add(world);
scene.fog = new THREE.Fog('#ffd9d6', 240, 1250);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.35, 2600);
const hemi = new THREE.HemisphereLight('#ffeef2', '#c98f7a', 1);
const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
sun.castShadow = !LOW;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 320 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.09;
scene.add(hemi, sun, sun.target);

await step('Laying the roads', 0.06);
await Promise.all([loadFonts(), loadCityArt(renderer, true), loadPeople(), loadRides(renderer)]);
const env = await loadCityEnv(renderer);
await step('Raising the city', 0.3);
makeMats();
registerNature();

// ---------- the city ----------
const state = {
  mode: 'intro', pos: new THREE.Vector3(NODES.plaza[0] + 4, 0.4, NODES.plaza[1] + 15), heading: Math.PI, yaw: 0, pitch: 0.2, dist: 5, peak: 0, skid: 0, turn: 0,
  speed: 0, vy: 0, air: 0, seat: null, pose: null, poseUntil: 0, night: 0, indoor: null, play: null, scope: null, fast: 1, fastUntil: 0, tourIndex: 0,
};
let ui = null;
let game = null;
let shell = null; // (title screen, arrival, pause menu)
const toast = (h, ms = 3000) => ui?.toast(h, ms, { quiet: true });
const ALIAS = { chime: 'collect', thud: 'bump', camera: 'shutter' };
const say = (n, o) => sfx(ALIAS[n] || n, o);
const C = createCore(world, {
  toast, sfx: say, time: 0,
  pose: (p, s) => ((state.pose = p), (state.poseUntil = C.time + s)),
  play: (p) => startPlay(p),
  stopPlay: ([x, y, z], h) => {
    state.play = null;
    state.pos.set(x, y, z);
    state.heading = h;
    state.vy = state.air = state.speed = 0;
    state.peak = y;
  },
  find: (id) => found(id),
  shove: (x, z) => ((state.vx = x * 11), (state.vz = z * 11), (state.vy = 4)),
  leap: () => ((state.vy = 7), (state.vz = 11), (state.vx = 0)),
});
C.boards = createBoards(world, C);
C.claims.push({ x: -227, z: 190, r: 23 }, { x: -647, z: -105, r: 17 }, { x: 690, z: -285, r: 70 }, { x: -722, z: -335, r: 12 });
const effects = createEffects();
Object.assign(C, effects.api);
buildPlaces(C);
C.world = world;
const sets = buildSets(C);
C.carparks();
await step('Building the streets', 0.42);
const gates = buildGates(C);
const streets = fillStreets(C);
hillFort(C);
mirrorPalace(C, [-241, -182]);
C.spires = spires(C);
placePictures();
const dressed = { ...dressCity(C), gates };
buildSpinners(C);
buildRoads(C);
buildRing(C);
buildSigns(C);
plantLand(C);
await step('Pouring the sea', 0.5);
const land = buildLand(world);
const sky = buildSky(scene);
C.B.build(world);
C.garage = createGarage(C);
C.ringCars();
C.traffic = createTraffic(C, LOW || isTouch ? 14 : 32);
C.people = createPeople(C, LOW || isTouch ? 14 : 30);
C.voices = createVoices(C);
const partyMusic = createPartyMusic(C);
C.dance = () => {
  state.pose = Math.random() < 0.5 ? 'dance' : 'dance2';
  state.poseUntil = C.time + 9;
  player.beatT = undefined;
};
await step('Opening the shops', 0.56);

// every picture that isn't up yet, on the houses, along the streets and over the roads; the numbered
// boards for pictures still to come go between them
function placePictures() {
  const bd = C.boards;
  const any = Object.keys(C.pool);
  const take = (key, tall = null) => bd.next(C.pool[key], tall) || any.reduce((a, k) => a || bd.next(C.pool[k], tall), null) || bd.next([...new Set(bd.unused().map((u) => u.slug))], tall);
  let n = 0;
  const cols = ['#22e0ee', '#ff4f9e', '#ffb02e', '#a56bff', '#4dffb0'];
  for (const q of streets.boards) {
    n++;
    bd.hang({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, w: q.w, h: q.h, ground: q.y0 }, n % 6 === 0 ? null : take(q.key, false), { color: cols[n % 5] });
  }
  // the great screens on the towers: always a picture
  for (const q of C.screens || []) bd.hang({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, w: q.w, h: q.h, ground: q.y0 }, take(q.key, false), { color: worldFor(q.key).lights[n++ % 5] });
  // along every road, facing whoever is coming
  let k = 0;
  const spots = [];
  for (const r of C.roads) {
    if (r.raised) continue;
    for (let i = 14; i < r.s.length - 14; i += 13) {
      const p = r.s[i];
      if (p.up) continue;
      const e = (i / 13) % 2 < 1 ? -1 : 1;
      const o = (r.half + r.walk + 5.6) * e;
      const x = p.x - p.tz * o;
      const z = p.z + p.tx * o;
      spots.push([x, z, p, e, r]);
    }
  }
  for (const [x, z, p, e] of spots) {
    const dir = e < 0 ? -1 : 1; // (you drive on the left: boards on your left face you)
    const yaw = Math.atan2(p.tx * dir, p.tz * dir) + dir * e * 0.25;
    if (!C.clear(x, z, 8, 2, yaw, 0.8)) continue;
    const left = bd.unused().length;
    if (!left && k > 400) break;
    const D = districtAt(x, z);
    k++;
    const it = left && k % 6 ? take(D?.key || any[k % any.length], k % 4 === 0 ? true : null) : null;
    if (!it && bd.boards.filter((b) => b.slot).length >= SLOTS) continue;
    const tall = it && it.aspect < 1;
    bd.stand(x, z, yaw, tall ? 5 : 8.4, tall ? 6.6 : 4.8, it, { leg: 2.1, color: cols[k % 5] });
    C.claims.push({ x, z, r: 4.6 });
  }
  // anything still waiting stands in open ground by the promenade
  let gx = -720;
  for (let t = 0; bd.unused().length && t < 600; t++) {
    gx += 13;
    const z = coastZ(gx) - 26 - (t > 110 ? 16 : 0) - (t > 220 ? 190 : 0);
    if (gx > 760) gx = -730;
    if (!C.clear(gx, z, 8, 2, 0, 1)) continue;
    const it = bd.next([...new Set(bd.unused().map((u) => u.slug))]);
    if (it) (bd.stand(gx, z, 0, it.aspect < 1 ? 4.6 : 7, it.aspect < 1 ? 6 : 4.2, it, {}), C.claims.push({ x: gx, z, r: 4.6 }));
  }
  if (bd.unused().length) console.warn('pictures without a place:', bd.unused().length);
}

// ---------- places, for the panels, the tour, the map and the campaigns ----------
const at = (key, a = 0, d = NODE_R + 5) => [NODES[key][0] + Math.sin(a) * d, NODES[key][1] + Math.cos(a) * d];
const door = (label) => {
  const a = C.acts.find((q) => q.kind === 'enter' && q.room === label);
  return a ? [a.x, a.z] : null;
};
const WHERE = { hq: NODES.plaza, home: door('home'), pmm: NODES.razorpay, brand: null, social: NODES.social, mentorship: NODES.mentorship, lab: NODES.art, ai: NODES.ai, fun: NODES.films, awards: NODES.awards };
// (the brand campaign's own hoarding, one you can walk up to)
const brandBoard = () => C.boards.boards.find((q) => ['btb', 'ring', 't20', 'ace'].includes(q.slug) && Math.hypot(q.x - 215, q.z + 40) < 190 && floorAt(q.x, q.z, 60, 0) < 1.5 && q.y < 9) || { x: 260, z: 40, yaw: 0 };
WHERE.brand = (() => {
  const b = brandBoard();
  return [b.x, b.z];
})();
const PLACES = BASE.filter((p) => WHERE[p.id]).map((p) => ({ ...p, x: WHERE[p.id][0], z: WHERE[p.id][1], reach: p.id === 'home' || p.id === 'brand' ? 14 : 30 }));
{
  const g = CAREERS.grofers;
  PLACES.push({ id: 'grofers', name: 'Grofers years', place: g.place, color: g.color, lead: g.headline, how: g.did, makes: [], projects: g.projects, quotes: [], x: NODES.grofers[0], z: NODES.grofers[1], reach: 30 });
}
const placeName = { fun: 'Films & Play', pmm: 'Razorpay years', lab: 'Art' };
for (const p of PLACES) if (placeName[p.id]) p.name = placeName[p.id];
const STOPS = [
  { id: 's-baori', name: 'Vibhor ki Baori', color: '#22b8d0', x: C.big.x, z: C.big.z, to: [C.big.x + 17.5, C.big.z + 12, -2.2] },
  { id: 's-hill', name: 'Hilltop view', color: '#7ab35a', x: NODES.hilltop[0], z: NODES.hilltop[1] },
  { id: 's-dunes', name: 'Stunt park', color: '#ff9f3c', x: NODES.dunes[0], z: NODES.dunes[1] },
  { id: 's-isle', name: 'Night Island', color: '#a56bff', x: NODES.hs[0], z: NODES.hs[1] },
  { id: 's-pier', name: 'Pier', color: '#4fc4c0', x: 205, z: coastZ(205) - 8, to: [205, coastZ(205) - 12, 0] },
  { id: 's-ring', name: 'Outer Ring', color: '#ffb02e', x: -861, z: 60, to: [-855, 48, 9] },
  { id: 's-speedway', name: 'Sagar Speedway', color: '#ff5f8a', x: -480, z: 440, to: [-676, 536, 5.4] },
  { id: 's-forest', name: 'Forest', color: '#4f8b4a', x: NODES.forest[0], z: NODES.forest[1] },
];

ui = createUI({
  owner: OWNER, pillars: PILLARS, places: PLACES, projects: PROJECTS, awards: AWARDS, contact: CONTACT, favourites: FAVOURITES, tools: TOOLS, awardList: AWARD_LIST,
  onEnter: ({ portrait = false } = {}) => {
    if (isTouch && !portrait) goLandscape();
    shell ? shell.enter() : setMode('walk');
  },
  onPromptTap: (a) => act(a),
  onBriefs: () => quest.openChooser(),
  onHomeVisit: () => travelTo('home'),
  onTour: () => setMode('tour'),
  onWalk: () => setMode('walk'),
  onRide: () => bringRide(),
  onOverview: () => map.open(),
  onExitRoom: () => leaveRoom(),
  onPlan: () => map.open(),
  onTravel: (id) => travelTo(id),
  onTourStep: (d) => tourStep(d),
  onExitTour: () => {
    setMode('walk');
    travelTo(PLACES[state.tourIndex].id);
  },
  onTime: () => cycleTime(),
  onProject: (slug) => game?.studied(slug),
});
const quest = createQuest({ scene: world, places: PLACES, ui, camera, groundAt: (x, z) => floorAt(x, z, 60, 0), travelTo: (id) => travelTo(id), openProject: (s) => ui.openProject(s), openWeb: (u, t) => ui.openWeb(u, t) });
ui.addOverlay({ isOpen: quest.isOpen, close: quest.closeChooser });
ui.attachQuest(quest);
ui.onCampaigns(quest.shipped(), quest.total);
const map = createCityMap({ sky: { walks: C.skywalks.map((w) => [...w.from, ...w.to]), bridges: C.net.links.filter((l) => l.kind === 'bridge').map((l) => [l.p.x, l.p.z, l.q.x, l.q.z]) }, marks: () => game?.marks() || [], places: PLACES, stops: STOPS, getState: () => ({ x: state.pos.x, z: state.pos.z, heading: driver.S.on ? driver.S.heading : state.heading }), onTravel: (id) => {
  game.closeMenu();
  if (state.mode === 'intro') setMode('walk');
  travelTo(id);
} });
ui.addOverlay({ isOpen: map.isOpen, close: map.close });

// ---------- you ----------
registerPose('zip', (p, { chest, head, armL, armR, legL, legR }) => {
  armL.shoulder.rotation.set(-3.0, 0, 0.12);
  armR.shoulder.rotation.set(-3.0, 0, -0.12);
  legL.hip.rotation.x = -0.5;
  legR.hip.rotation.x = -0.3;
  legL.knee.rotation.x = legR.knee.rotation.x = 0.7;
  chest.rotation.x = 0.06;
  head.rotation.x = 0.15;
}, [1.4, 1.4]);
registerPose('swim', (p, { chest, head, armL, armR, legL, legR }, ph) => {
  const s = Math.sin(ph * 4);
  armL.shoulder.rotation.set(-1.4 + s * 0.5, 0, 0.5 + s * 0.5);
  armR.shoulder.rotation.set(-1.4 + s * 0.5, 0, -0.5 - s * 0.5);
  armL.elbow.rotation.x = armR.elbow.rotation.x = -0.4;
  legL.hip.rotation.x = Math.sin(ph * 7) * 0.4;
  legR.hip.rotation.x = -Math.sin(ph * 7) * 0.4;
  chest.rotation.x = 0.35;
  head.rotation.x = -0.35;
}, [0.2, 0.2]);
const wardrobe = createYou(world, (() => {
  try {
    return JSON.parse(localStorage.getItem('shire-city-game') || '{}').look || 0;
  } catch {
    return 0;
  }
})());
const player = wardrobe.you;
state.pos.y = floorAt(state.pos.x, state.pos.z, 20, 0);
const fx = createDriveFX(world, camera);
const tmpAt = new THREE.Vector3();
const rolls = {};
const driver = createDriver(C, fx, say);
C.driver = driver;
C.driving = () => (driver.S.on ? driver.S : null);
C.fx = fx;
C.smash = createSmash(C, world, fx, (n, k, o) => say(n, { k, pos: tmpAt.set(o.x, o.y, o.z), range: 60, gap: 0.02 }));
// anything else on wheels that runs into what can be broken: `w` the wall it met, D its speed
C.through = (w, D) => {
  const u = D.vel({});
  if (Math.hypot(u.x, u.z) < w.item.v) return false;
  const k = 1 - C.smash.hit(w.item, u.x, u.z, 'them');
  D.setVel(u.x * k, u.z * k);
  return true;
};

// ---------- going places ----------
let snap = true;
let lastPlace = null;
function putAt(x, z, look = null, y = 60) {
  endPlay();
  if (state.indoor) leaveRoom(true);
  if (driver.S.on) getOut(true);
  moves.stop();
  state.speed = 0;
  state.seat = null;
  state.scope = null;
  state.pos.set(x, y, z);
  state.pos.y = floorAt(x, z, y, 0);
  const o = collide(x, z, 0.4, state.pos.y);
  state.pos.x = o.x;
  state.pos.z = o.z;
  if (look) state.heading = Math.atan2(look[0] - x, look[1] - z);
  state.yaw = state.heading + Math.PI;
  state.pitch = 0.22;
  state.vx = state.vz = state.vy = state.air = 0;
  snap = true;
  lastPlace = null;
}
function spotFor(id) {
  const s = STOPS.find((q) => q.id === id);
  if (s) {
    if (s.to) return [s.to[0], s.to[1], [s.x, s.z]];
    return [s.x + 13, s.z + 13, [s.x, s.z]];
  }
  const p = PLACES.find((q) => q.id === id);
  if (id === 'home') {
    const a = C.acts.find((q) => q.room === 'home');
    const r = nearRoad(a.x, a.z);
    const L = Math.hypot(r.x - a.x, r.z - a.z);
    return [a.x + ((r.x - a.x) / L) * 13, a.z + ((r.z - a.z) / L) * 13, [a.x, a.z]];
  }
  if (id === 'brand') {
    const b = brandBoard();
    return [b.x + Math.sin(b.yaw) * 8, b.z + Math.cos(b.yaw) * 8, [b.x, b.z]];
  }
  // just inside the roundabout's outer lane, looking at what stands in the middle
  const [x, z] = [p.x, p.z];
  let best = null;
  let bd = -1;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283;
    const g = roadGap(x + Math.sin(a) * (NODE_R + 1.3), z + Math.cos(a) * (NODE_R + 1.3), 30);
    let far = 99;
    for (const r of C.roads) if (!r.raised) for (let k = 0; k < r.s.length; k += 3) far = Math.min(far, Math.hypot(r.s[k].x - x - Math.sin(a) * NODE_R, r.s[k].z - z - Math.cos(a) * NODE_R));
    if (far > bd) (bd = far), (best = a);
    void g;
  }
  return [x + Math.sin(best) * (NODE_R + 1.3), z + Math.cos(best) * (NODE_R + 1.3), [x, z]];
}
function travelTo(id, then) {
  const [x, z, look] = spotFor(id);
  const go = () => {
    if (state.mode !== 'walk') setMode('walk');
    const keep = driver.S.on && !STOPS.find((s) => s.id === id)?.to ? driver.car : null;
    putAt(x, z, look);
    if (keep) void keep;
    then?.();
  };
  if (ui.fade(go) === false) go();
}
function setMode(m) {
  const was = state.mode;
  state.mode = m;
  document.body.dataset.mode = m;
  ui.setMode?.(m);
  if (m === 'tour') goTour();
  if (was === 'intro' && m === 'walk') snap = false;
}
function goTour() {
  const p = PLACES[state.tourIndex];
  const [x, z, look] = spotFor(p.id);
  putAt(x, z, look);
  const at = { tour: true, index: state.tourIndex, total: PLACES.length };
  if (!game?.scenes.place(p, { ...at, onNext: () => tourStep(1) })) ui.showPlace(p, at);
  ui.setTourProgress((state.tourIndex + 1) / PLACES.length);
}
function tourStep(d) {
  state.tourIndex = (state.tourIndex + d + PLACES.length) % PLACES.length;
  ui.fade(goTour);
}

// ---------- scripted rides: the wheel, the zip line, the drone ----------
function startPlay(p) {
  if (state.play) return;
  state.play = { ...p, t: 0 };
  state.seat = null;
  sfx('whoosh');
}
function endPlay(done = false) {
  const p = state.play;
  if (!p) return;
  state.play = null;
  p.end?.();
  if (p.out) state.pos.set(p.out[0], state.pos.y, p.out[1]);
  if (p.drop && p.t < p.dur) {
    // let go halfway: you keep your speed, and fall
    state.speed = Math.min(p.drop, 8.8);
    state.vy = 1;
    state.air = 0.13;
    state.peak = state.pos.y;
    return;
  }
  if (p.drop) state.speed = 6.5;
  if (p.keep) state.speed = p.keep;
  if (done || p.out) state.pos.y = floorAt(state.pos.x, state.pos.z, state.pos.y + 3, 3);
  state.vy = 0;
  state.air = 0;
}

// ---------- vehicles ----------
const KEYS_CAR = '<kbd>W</kbd><kbd>S</kbd> go, brake <kbd>A</kbd><kbd>D</kbd> steer <kbd>Space</kbd> handbrake <kbd>Shift</kbd> boost <kbd>R</kbd> hold to rewind <kbd>C</kbd> view <kbd>N</kbd> radio <kbd>E</kbd> get out';
const bar = document.getElementById('ridebar');
const barKeys = bar.querySelector('.ridebar__keys');
const speedEl = document.getElementById('ride-speed');
function getIn(v, quiet = false) {
  moves.stop();
  player.root.rotation.z = 0;
  state.seat = null;
  state.scope = null;
  driver.take(v, player);
  C.mine = v;
  ui.hidePlace({ auto: true });
  sfx('door');
  document.body.classList.add('is-riding');
  barKeys.innerHTML = v.spec.id === 'cycle' || v.spec.id === 'moto' ? KEYS_CAR.replace('handbrake', 'hop').replace('get out', 'get off') : KEYS_CAR;
  if (!quiet) toast(v.spec.toast || `<b>${v.spec.icon} ${v.spec.name}.</b> Pedal with <kbd>W</kbd>, <kbd>E</kbd> to get off.`, 4200);
  if (v.spec.id !== 'cycle' && !quiet) game?.check('drive');
  state.yaw = v.heading + Math.PI;
  state.pitch = 0.2;
}
function getOut(quiet = false) {
  const v = driver.leave(player, world);
  if (!v) return;
  document.body.classList.remove('is-riding');
  player.root.visible = true;
  snap = true;
  const c = Math.cos(v.heading);
  const s = Math.sin(v.heading);
  let spot = null;
  for (const [a, b] of [[1.7, 0], [-1.7, 0], [0, -2.9], [0, 2.9], [2.4, 1.5], [-2.4, 1.5]]) {
    const x = v.x + c * a + s * b;
    const z = v.z - s * a + c * b;
    const o = collide(x, z, 0.4, v.y);
    if (Math.hypot(o.x - x, o.z - z) < 0.2 && Math.abs(floorAt(x, z, v.y, 1) - v.y) < 1.2) {
      spot = [x, z];
      break;
    }
  }
  spot ||= [v.x, v.z];
  state.pos.set(spot[0], floorAt(spot[0], spot[1], v.y + 0.5, 1), spot[1]);
  state.heading = v.heading;
  state.speed = state.vy = state.air = 0;
  if (!quiet) sfx('close');
}
function bringRide() {
  if (state.mode !== 'walk' || state.indoor || driver.S.on) return;
  let v = C.mine;
  if (!v || Math.hypot(v.x - state.pos.x, v.z - state.pos.z) > 25) {
    v = C.garage.all.filter((q) => !q.driven).sort((a, b) => Math.hypot(b.x - state.pos.x, b.z - state.pos.z) - Math.hypot(a.x - state.pos.x, a.z - state.pos.z))[0];
    const p = nearRoad(state.pos.x, state.pos.z);
    Object.assign(v, { x: p.x + p.tz * 3.2, z: p.z - p.tx * 3.2, y: p.y + 0.06, heading: Math.atan2(p.tx, p.tz) });
    v.obj.position.set(v.x, v.y, v.z);
    v.obj.rotation.set(0, v.heading, 0);
    putAt(v.x + p.tz * 2, v.z - p.tx * 2, [v.x, v.z], p.y + 3);
  }
  getIn(v);
}

// ---------- indoors ----------
const rooms = {};
const MAKE = {
  ai: () => import('../rooms/aihub.js').then((m) => m.buildAIHub),
  home: () => import('../rooms/home.js').then((m) => m.buildHome),
  fun: () => import('../rooms/playhouse.js').then((m) => m.buildPlayhouse),
  awards: () => import('../rooms/hall.js').then((m) => m.buildHall),
};
let entering = false;
// Everything about to be seen for the first time goes to the graphics card behind the curtain, a little at
// a time, instead of all at once in the first picture
let warming = false;
const PACE = 'shire-city-pace';
const pace = createPace({
  start: Number(sessionStorage.getItem(PACE) || 0),
  mode: Number(localStorage.getItem('shire-city-picture') || 0),
  save: (n) => sessionStorage.setItem(PACE, n),
  // (drawn again in the same frame, so the change itself is never seen)
  apply: (s) => renderer.setPixelRatio(sharp() * s.sharp),
});
pace.skip(6);
const nap = () => new Promise((r) => setTimeout(r));
async function warm(group) {
  warming = true;
  try {
    await Promise.race([renderer.compileAsync(group, camera, scene), new Promise((r) => setTimeout(r, 6000))]);
    const pics = new Set();
    group.traverseVisible((o) => {
      for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'bumpMap']) {
        const t = m[k];
        if (t && !t.isVideoTexture && t.image && t.image.complete !== false) pics.add(t);
      }
    });
    let a = performance.now();
    for (const t of pics) {
      renderer.initTexture(t);
      if (performance.now() - a > 10) (await nap(), (a = performance.now()));
    }
    await nap();
    tick(0);
    renderer.info.render.frame++;
    if (window.DRAW !== 0) renderer.render(scene, camera); // (the shapes, and the first shadows)
  } catch (e) {
    console.warn(e);
  }
  clock.getDelta();
  pace.skip(3);
  warming = false;
}
const fetched = {};
const fetchRoom = (id) => (fetched[id] ??= Promise.all([MAKE[id](), import('../interiors.js')]).catch((e) => (delete fetched[id], Promise.reject(e))));
// Every room's plans are fetched once the city is up. After that no door needs the site again: a game left open
// while a new version goes up would be asking for files that are no longer there.
(function early() {
  if (!document.body.classList.contains('is-ready')) return setTimeout(early, 1000);
  setTimeout(() => Object.keys(MAKE).forEach((id, i) => setTimeout(() => fetchRoom(id).catch(() => {}), i * 400)), 1500);
})();
async function enterRoom(id) {
  if (entering) return;
  entering = true;
  sfx('enter');
  const sign = document.getElementById('fader');
  sign.dataset.say = PLACES.find((p) => p.id === id).name;
  const open = async () => {
    try {
      await goInside(id);
    } finally {
      entering = false;
      setTimeout(() => delete sign.dataset.say, 600);
    }
  };
  if (ui.fade(open) === false) open();
}
async function goInside(id) {
  const first = !rooms[id];
  try {
    if (first) {
      const [make, { dressRoom }] = await fetchRoom(id);
      const room = make(new THREE.Vector3(3000, 0, { ai: 0, home: 400, fun: 800, awards: 1200 }[id]));
      dressRoom(id, room, scene);
      room.id = id;
      repairAllNormals(room.group);
      room.interactables.push({ kind: 'exit', label: 'Back to the city', verb: 'Exit', x: room.origin.x + room.exit.x, z: room.origin.z + room.exit.z });
      // (by the door: be shown round)
      room.interactables.push({ kind: 'place', id, verb: 'See', label: `${PLACES.find((p) => p.id === id).name}, stop by stop`, x: room.origin.x + room.spawn.x, z: room.origin.z + room.spawn.z - 1.4 });
      rooms[id] = room;
    }
  } catch (e) {
    console.error(e);
    return toast('<b>That door is stuck.</b> The city may have been updated, or you’re offline. Refresh the page to get in.', 7000);
  }
  if (driver.S.on) getOut(); // (cars stay outside)
  const room = rooms[id];
  {
    state.back = [state.pos.x, state.pos.y, state.pos.z, state.heading];
    state.indoor = room;
    world.visible = false;
    room.group.visible = true;
    scene.add(player.root);
    state.pos.set(room.origin.x + room.spawn.x, room.origin.y, room.origin.z + room.spawn.z);
    state.heading = room.spawn.heading;
    state.yaw = state.heading + Math.PI;
    state.pitch = 0.3;
    const L = INDOOR_PINK[id];
    skyMesh(false);
    scene.fog = null;
    scene.background = new THREE.Color(L.bg);
    hemi.color.set(L.hemi[0]);
    hemi.groundColor.set(L.hemi[1]);
    hemi.intensity = L.hemi[2];
    sun.color.set(L.sun[0]);
    sun.intensity = L.sun[1];
    sun.target.position.set(room.origin.x, 0, room.origin.z);
    sun.position.set(room.origin.x + 6, 40, room.origin.z + 10);
    renderer.toneMappingExposure = L.exp;
    scene.environmentIntensity = L.env ?? 0.6;
    ui.setIndoor(PLACES.find((p) => p.id === id));
    ui.hidePlace();
    snap = true;
  }
  if (first) await warm(room.group);
}
// a set of a scene's own, away from the city; lit as it asks
function goSet(room, L) {
  if (driver.S.on) getOut(true);
  state.back = [state.pos.x, state.pos.y, state.pos.z, state.heading + Math.PI];
  state.indoor = room;
  world.visible = false;
  room.group.visible = true;
  scene.add(room.group, player.root);
  room.onLeave = () => scene.remove(room.group);
  state.pos.set(room.origin.x + room.spawn.x, room.origin.y, room.origin.z + room.spawn.z);
  state.heading = room.spawn.heading;
  state.yaw = state.heading + Math.PI;
  state.pitch = 0.2;
  skyMesh(false);
  scene.fog = null;
  lightSet(L);
  document.body.classList.add('is-indoor');
  snap = true;
}
function lightSet(L) {
  const o = state.indoor.origin;
  scene.background = new THREE.Color(L.bg);
  hemi.color.set(L.hemi[0]);
  hemi.groundColor.set(L.hemi[1]);
  hemi.intensity = L.hemi[2];
  sun.color.set(L.sun[0]);
  sun.intensity = L.sun[1];
  sun.target.position.copy(o);
  sun.target.updateMatrixWorld();
  sun.position.set(o.x + L.sun[2], o.y + L.sun[3], o.z + L.sun[4]);
  renderer.toneMappingExposure = L.exp;
  scene.environmentIntensity = L.env;
}
// your bicycle, by the door at home: out to the street and away on it
function rideOut() {
  leaveRoom(false, () => {
    const at = (o) => Math.hypot(o.x - state.pos.x, o.z - state.pos.z);
    const o = C.openRoofs.reduce((a, b) => (at(b) < at(a) ? b : a));
    const d = o.d / 2 + 3.5;
    const [x, z] = [o.x + Math.sin(o.yaw) * d, o.z + Math.cos(o.yaw) * d];
    const y = floorAt(x, z, 1);
    const v = (C.myBike ||= C.garage.add(CYCLE, x, z, o.yaw, y));
    Object.assign(v, { x, z, y, heading: o.yaw });
    state.pos.set(x, y, z);
    state.yaw = o.yaw + Math.PI;
    getIn(v);
  });
}
function leaveRoom(now = false, then = null) {
  const room = state.indoor;
  if (!room) return;
  const go = () => {
    if (!state.indoor) return;
    room.onLeave?.();
    room.group.visible = false;
    state.indoor = null;
    playerPos.set(1e6, 0, 1e6);
    state.seat = null;
    world.visible = true;
    world.add(player.root);
    skyMesh(true);
    scene.background = null;
    scene.fog = fog;
    const [x, y, z, h] = state.back;
    state.pos.set(x, y, z);
    state.heading = h + Math.PI;
    state.yaw = h;
    ui.setIndoor(null);
    document.getElementById('map-title').textContent = 'Vibhor’s city';
    applyTime(true);
    snap = true;
    then?.();
  };
  if (now === true) go();
  else {
    sfx('exit');
    if (ui.fade(go) === false) go();
  }
}
const fog = scene.fog;
const skyObj = scene.children.find((o) => o.material?.uniforms?.disc);
const skyMesh = (on) => (skyObj.visible = on);

// ---------- time of day ----------
const TIMES = [
  { id: 'day', label: 'Morning', icon: '☀️', hour: 10.5, top: '#4f9fdc', mid: '#a9d6ee', low: '#ffe0d2', fog: '#f7dcd6', sun: '#fff0d6', si: 2.7, hi: 0.85, sky: '#e8f2ff', gr: '#d59a86', el: 0.95, az: 0.7, ex: 0.86, night: 0, env: 0.55, disc: '#fff3cf' },
  { id: 'sunset', label: 'Golden hour', icon: '🌅', hour: 18.1, top: '#5a5fb0', mid: '#f49a9c', low: '#ffc27a', fog: '#f7b093', sun: '#ffb878', si: 2.6, hi: 0.72, sky: '#ffd2d8', gr: '#b8776f', el: 0.3, az: -1.1, ex: 0.92, night: 0.45, env: 0.55, disc: '#ffd08a' },
  { id: 'night', label: 'After dark', icon: '🌙', hour: 22, top: '#0b0f2e', mid: '#2a2560', low: '#8a3f7e', fog: '#4a2f66', sun: '#a9b8ff', si: 0.75, hi: 0.72, sky: '#8f8fe0', gr: '#7a3f66', el: 0.8, az: -0.5, ex: 1.05, night: 1, env: 0.7, disc: '#cfd6ff' },
];
// A day goes by on its own, in about a quarter of an hour: [hour, the sky then, seconds until the next one].
// `hour` runs on past midnight to the next dawn.
const DAWN = 6.2;
const CLOCK = 'shire-city-clock';
const ENVK = 0.92; // how bright the night's reflections are, next to the day's
const day = { hour: 10.5, auto: localStorage.getItem(CLOCK) !== 'held', own: false, to: null, drawn: 0 };
let timeI = 0; // the nearest of the three, for whoever asks
const sunDir = new THREE.Vector3();
let envNow = null;
function applyTime() {
  day.own = false;
  day.drawn = 0;
  skyAs(skyAt(day.hour));
}
// in between two of them, for a scene: numbers, or one of these two that only scenes have
const MORE = {
  dusk: { ...TIMES[1], hour: 19.1, top: '#2f2f78', mid: '#d85f8e', low: '#ff8f4a', fog: '#d97a8a', sun: '#ff8a4a', si: 2.1, hi: 0.58, el: 0.075, ex: 0.94, night: 0.85, disc: '#ffb060' },
  dawn: { ...TIMES[0], hour: 6.1, top: '#6f8fd0', mid: '#f7b0b4', low: '#ffd9a0', fog: '#f9cdbd', sun: '#ffc890', si: 2.4, hi: 0.8, el: 0.22, az: 1.0, ex: 0.92, night: 0.1, disc: '#ffe0a8' },
};
const cA = new THREE.Color();
const cB = new THREE.Color();
const lerpC = (a, b, u) => `#${cA.set(a).lerp(cB.set(b), u).getHexString()}`;
const DAY = [
  [DAWN, MORE.dawn, 40], [7.6, { ...TIMES[0], el: 0.55, az: 0.95, top: '#5f9fdc', low: '#ffe2c4', si: 2.6 }, 90], [10.5, TIMES[0], 110], [14, { ...TIMES[0], el: 1.0, az: -0.15 }, 100],
  [16.6, { ...TIMES[0], el: 0.6, az: -0.85, sun: '#ffe2b4', low: '#ffdcb4', fog: '#f8d8c2' }, 60], [18.1, TIMES[1], 45], [19.1, MORE.dusk, 40], [20.2, TIMES[2], 90], [22, TIMES[2], 180], [28.8, TIMES[2], 45], [24 + DAWN, MORE.dawn, 0],
];
const clockIn = (h) => (h < DAWN ? h + 24 : h >= DAWN + 24 ? h - 24 : h);
const legOf = (h) => Math.max(0, DAY.findIndex((q, i) => i && h < q[0]) - 1);
function mixSky(A, B, u) {
  const T = {};
  for (const k of Object.keys(A)) T[k] = typeof A[k] === 'number' ? A[k] + (B[k] - A[k]) * u : A[k]?.[0] === '#' ? lerpC(A[k], B[k], u) : A[k];
  // (the sun goes out before the moon comes up somewhere else: one light can't be in both places)
  if ((A.el < 0.3) !== (B.el < 0.3) && Math.abs(A.night - B.night) > 0.1 && Math.max(A.night, B.night) === 1) {
    const M = u < 0.5 ? A : B;
    T.el = M.el;
    T.az = M.az;
    T.si *= Math.abs(u * 2 - 1);
    T.disc = lerpC('#000000', M.disc, Math.abs(u * 2 - 1));
  }
  return T;
}
function skyAt(hour) {
  const h = clockIn(hour);
  const i = legOf(h);
  const [h0, a] = DAY[i];
  const [h1, b] = DAY[i + 1];
  hour = h % 24;
  if (a === b) return { ...a, hour };
  const u = (h - h0) / (h1 - h0);
  return u < 1e-6 ? { ...a, hour } : { ...mixSky(a, b, u), hour };
}
// what the clock does by itself: it stands still indoors, on the title screen, and while a scene has the sky
function runClock(dt) {
  if (day.own || state.indoor || (state.mode === 'intro' && day.to === null)) return;
  if (day.to !== null) {
    // sent on to another part of the day: the hours fly past
    const left = day.to - day.hour;
    day.hour += Math.min(left, dt * Math.max(0.5, Math.min(4.2, left * 1.6)));
    if (day.to - day.hour < 0.01) (day.hour = clockIn(day.to)), (day.to = null);
  } else if (day.auto && !game?.festival.on) {
    const i = legOf(clockIn(day.hour));
    day.hour = clockIn(clockIn(day.hour) + ((DAY[i + 1][0] - DAY[i][0]) / DAY[i][2]) * dt);
  } else return;
  const h = clockIn(day.hour);
  timeI = h < 16.8 ? 0 : h < 19.4 ? 1 : 2;
  if ((day.drawn -= dt) > 0) return;
  day.drawn = day.to === null ? 0.12 : 0;
  skyAs(skyAt(day.hour));
}
// i: one of the three, or an hour handed back by an earlier call
function setTime(i) {
  const was = { hour: day.hour };
  day.hour = typeof i === 'object' ? i.hour : TIMES[i].hour;
  day.to = null;
  const h = clockIn(day.hour);
  timeI = h < 16.8 ? 0 : h < 19.4 ? 1 : 2;
  applyTime();
  return was;
}
function holdClock(on) {
  day.auto = !on;
  localStorage.setItem(CLOCK, on ? 'held' : 'auto');
}
function setSky(a, b, u) {
  if (a === null) return applyTime();
  const A = MORE[a] || TIMES[a];
  const B = MORE[b] || TIMES[b];
  day.own = true;
  day.to = null;
  if (!state.indoor) skyAs(mixSky(A, B, u));
}
function skyAs(T) {
  state.night = T.night;
  state.hour = T.hour;
  sky.top.value.set(T.top);
  sky.mid.value.set(T.mid);
  sky.low.value.set(T.low);
  sky.disc.value.set(T.disc);
  sky.night.value = THREE.MathUtils.smoothstep(T.night, 0.72, 1);
  const ce = Math.cos(T.el);
  sunDir.set(Math.sin(T.az) * ce, Math.sin(T.el), Math.cos(T.az) * ce);
  sky.sun.value.copy(sunDir);
  fog.color.set(T.fog);
  hemi.color.set(T.sky);
  hemi.groundColor.set(T.gr);
  hemi.intensity = T.hi;
  sun.color.set(T.sun);
  sun.intensity = T.si;
  renderer.toneMappingExposure = T.ex;
  envNow = env ? (T.night > 0.9 ? env.night : env.day) : null;
  scene.environment = envNow;
  // (the day's reflections fade to the night's own brightness before they're swapped for them, so nothing jumps)
  scene.environmentIntensity = T.night > 0.9 ? T.env : T.env * (1 - THREE.MathUtils.smoothstep(T.night, 0.5, 0.9) * (1 - ENVK));
  M.neon.color.setScalar(0.6 + 0.4 * T.night);
  for (const m of NIGHT_GLOWS) if (m.userData?.base !== undefined || m.userData?.glowBase !== undefined) m.emissiveIntensity = (m.userData.glowBase ?? m.userData.base) * (0.25 + T.night * 0.75);
  land.water.envMapIntensity = 1.1 - T.night * 0.9;
  land.water.color.set('#2fa6bd').lerp(NIGHT_SEA, T.night);
  land.water.roughness = 0.16 + T.night * 0.22;
  land.water.normalScale.setScalar(0.35 - T.night * 0.22);
  M.road.envMapIntensity = 0.6 - T.night * 0.45;
  M.tower.envMapIntensity = 1.7 - T.night * 1.25;
  C.boards.night(T.night);
  effects.night(T.night);
  const h = Math.floor(T.hour);
  ui.setClock(`${String(h).padStart(2, '0')}:${String(Math.round((T.hour - h) * 60)).padStart(2, '0')}`, T.hour);
  // (shadows turn in small steps, like the hand of a clock)
  if (sunDir.angleTo(sunAt) > 0.007) shadowAt.x = 1e9;
}
function cycleTime() {
  if (state.indoor || day.own || game?.festival.on) return;
  timeI = (timeI + 1) % TIMES.length;
  const h = clockIn(day.hour);
  day.to = TIMES[timeI].hour + (TIMES[timeI].hour <= h ? 24 : 0);
  ui.toast(`<b>${TIMES[timeI].icon} ${TIMES[timeI].label}</b> <kbd>L</kbd> to change it.`, 2200, { quiet: true });
  sfx('time');
}
const shadowAt = { x: 1e9, z: 0 };
const sunAt = new THREE.Vector3();

// ---------- hidden finds ----------
const FOUND = 'shire-city-found';
const have = new Set((() => {
  try {
    return JSON.parse(localStorage.getItem(FOUND) || '[]');
  } catch {
    return [];
  }
})());
const REX = { id: 'rex', slug: null, title: 'Outran the T-rex', hint: 'Something sleeps in the woods' };
const NEST = { id: 'nest', slug: null, title: 'The nest', hint: 'Three of them, one wobbling' };
const LISTED = [...C.eggs.map((e) => ({ ...e, title: `${e.icon} ${PROJECTS[e.slug].title}` })), REX, NEST];
const report = () => ui.onHidden(LISTED.filter((e) => have.has(e.id)).length, LISTED.length, LISTED.map((e) => ({ found: have.has(e.id), org: e.title, years: e.slug ? PROJECTS[e.slug].client : 'An old island secret' })));
function found(id) {
  if (have.has(id)) return false;
  have.add(id);
  try {
    localStorage.setItem(FOUND, JSON.stringify([...have]));
  } catch {
    /* private mode */
  }
  const e = LISTED.find((q) => q.id === id);
  sfx('trophy');
  const n = LISTED.filter((q) => have.has(q.id)).length;
  ui.toast(`<b>✨ You found: ${e.title}</b> (${n}/${LISTED.length})${e.line ? `<br>${e.line}` : ''}`, 6500, { priority: 2, kind: 'reward' });
  report();
  if (n === LISTED.length) C.fireworks(state.pos.x, state.pos.y + 25, state.pos.z);
  return true;
}
report();
const gems = [];
{
  const icon = new Map();
  for (const e of C.eggs) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    c.font = '92px serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(e.icon, 64, 72);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    icon.set(e.id, t);
    const g = new THREE.Group();
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, toneMapped: false }));
    s.scale.setScalar(0.9);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 6, 36), new THREE.MeshBasicMaterial({ color: '#ffd45e', toneMapped: false }));
    g.add(s, ring);
    g.position.set(e.x, e.y + 1.1, e.z);
    world.add(g);
    gems.push({ g, ring, e, y: e.y + 1.1 });
    C.act({ x: e.x, y: e.y, z: e.z, r: 2.4, kind: 'find', e, verb: 'Look closer at', label: 'something hidden' });
  }
}
const cups = AWARDS.slice(0, C.golden.length).map((award, i) => {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 0.95, roughness: 0.2, emissive: '#6a4500', emissiveIntensity: 0.6 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.12, 0.5, 14).translate(0, 0.75, 0), m), new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.24, 0.45, 12).translate(0, 0.24, 0), m));
  const [x, y, z] = C.golden[i];
  g.position.set(x, y + 0.5, z);
  world.add(g);
  return { g, y: y + 0.5, award, taken: false };
});

// ---------- using things ----------
const bodies = createBodies({ C, state, player, driver, scene: world, carrying: () => effects.job && !game?.shoots?.run && !state.indoor });
const eat = (a) => {
  const fed = () => {
    state.fast = 1.25;
    state.fastUntil = C.time + 40;
    sfx('sip');
    toast(`<b>${a.label[0].toUpperCase()}${a.label.slice(1)}.</b> That hit the spot. You’re a bit quicker for a while.`, 2600);
  };
  if (bodies.eat(a, fed)) return;
  state.pose = 'coffee';
  state.poseUntil = C.time + 3.2;
  state.cup ||= giveProp(player, 'cup');
  state.cup.visible = true;
  state.prop = C.time + 3.4;
  fed();
};
const chapterPage = (i) => ui.openCareer(CHAPTERS[i], { chapters: CHAPTERS, go: (k) => game.tellCareer(k), visit: travelTo });
// a place, introduced: as a scene out in the city, on its card indoors
function tell(id) {
  const p = PLACES.find((q) => q.id === id);
  if (!game.scenes.room(p) && !game.scenes.place(p)) ui.showPlace(p, { expand: true });
}
function act(a, done = false) {
  if (!a || entering || (!done && bodies.busy)) return;
  if (!['enter', 'exit', 'project', 'call'].includes(a.kind)) sfx('interact');
  const k = a.kind;
  if (!done) game?.did(a);
  // (your hands first, then whatever it is they do)
  if (!done && ['call', 'find', 'egg'].includes(k) && bodies.act(a, () => act(a, true))) return;
  if (k === 'game') a.fn();
  else if (k === 'project') game?.present(a.slug) || ui.openProject(a.slug);
  else if (k === 'getin') getIn(a.v);
  else if (k === 'steal') {
    const c = a.c;
    c.taken = true;
    c.evict?.();
    const v = C.garage.add(c.spec, c.x, c.z, c.h, c.y);
    toast('<b>🔓 “Hey! That’s mine!”</b> You’ll bring it back. Probably.', 2600);
    getIn(v);
    driver.D.u = c.v;
  } else if (k === 'getout') getOut();
  else if (k === 'career') game.scenes.chapter(CHAPTERS.findIndex((c) => c.id === a.id)) || ui.openCareer(a.id);
  else if (k === 'chapter') game.scenes.chapter(a.index) || chapterPage(a.index);
  else if (k === 'place') tell(a.id);
  else if (k === 'hire' || k === 'contact') ui.toggleHire(true, true);
  else if (k === 'home' || k === 'fun') tell(k);
  else if (k === 'toast') ui.toast(a.text, 5500);
  else if (k === 'poster') ui.toast(`<b>${a.item.title}</b> ${a.item.year ? `(${a.item.year})` : ''}<br>${a.item.note || ''}`, 6000);
  else if (k === 'food') eat(a);
  else if (k === 'scope') state.scope = { yaw: state.heading + Math.PI, pitch: -0.05, fov: 20 };
  else if (k === 'sit') sit(a);
  else if (k === 'enter') enterRoom(a.room);
  else if (k === 'exit') leaveRoom();
  else if (k === 'ride-out') rideOut();
  else if (k === 'call') a.fn?.({ x: state.pos.x, y: state.pos.y, z: state.pos.z });
  else if (k === 'find') {
    found(a.e.id);
    if (a.e.slug) ui.openProject(a.e.slug);
  } else if (k === 'egg') {
    found('nest');
    ui.toast('<b>👣 Three big eggs in a nest of twigs.</b> One of them wobbles. Best not be here when mum gets back.', 4200);
  } else if (k === 'screen') {
    const slug = a.screen?.userData?.action?.slug;
    game.scenes.project(slug) || ui.openProject(slug);
  }
  else if (k === 'link') ui.openWeb(a.url, a.title || a.label);
  else if (k === 'tools' || k === 'playbook' || k === 'leadership') ui.openPlaybook?.();
  else if (k === 'awards') tell('awards');
  else if (k === 'briefs') quest.openChooser();
  else if (k === 'kick') a.kick?.(state.heading);
}
function sit(a) {
  const s = a.seat || {};
  state.seat = { indoor: !!state.indoor, h: s.h ?? 0.46, y: a.y ?? state.pos.y };
  state.pos.x = s.x ?? a.x;
  state.pos.z = s.z ?? a.z;
  state.heading = s.heading ?? s.yaw ?? state.heading;
  state.yaw = state.heading + Math.PI * 0.85;
  state.speed = 0;
  toast(s.msg || '<b>You sit down.</b> Move to get up again.', 2200);
}

// ---------- input ----------
const keys = new Set();
const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName) || e.target?.isContentEditable;
addEventListener('keydown', (e) => {
  if (typing(e)) return;
  const k = e.key.toLowerCase();
  if ((map.isOpen() || ui.modalOpen()) && locked()) document.exitPointerLock();
  if (map.isOpen() || ui.modalOpen()) {
    if (k === 'escape') map.close() || ui.closeOverlays();
    if (k === 'o') map.close();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  if (e.repeat && !keys.has(k)) return;
  keys.add(k);
  if (e.repeat) return;
  if (state.mode === 'intro') return void ((k === 'enter' || k === ' ') && document.getElementById('btn-enter')?.click());
  if (state.scope && (k === 'e' || k === 'escape')) return void (state.scope = null);
  if (state.play?.near && k === 'e') return void state.play.near()?.fn?.();
  if (state.play && (k === 'e' || (k === ' ' && state.play.drop)) && state.play.free) return endPlay(true);
  if (game?.frozen) return;
  if (k === 'escape') {
    if (document.body.classList.contains('panel-open')) ui.hidePlace();
    else if (!ui.closeOverlays()) game.openMenu();
  } else if (k === 'e' || k === 'enter') act(near);
  else if (k === 'x' && driver.S.on) getOut();
  else if (k === 'f' && !driver.S.on) {
    const v = vehicleNear(4.5);
    if (v) act(v);
  } else if (k === ' ' && !driver.S.on) jump();
  else if (k === 'o' || k === 'm') map.open();
  else if (k === 'l') cycleTime();
  else if (k === 'c') cycleCam();
  else if (k === 'v') mouseLook();
  else if (k === 'q' && !driver.S.on) toast((state.stroll = !state.stroll) ? '<b>🚶 Strolling.</b> <kbd>Q</kbd> to pick up the pace.' : '<b>🏃 Back to a jog.</b>', 1400);
  else if (k === 'backspace') game?.back() || (driver.S.on && driver.reset());
  else if (k === 'p' && lastPlace) tell(lastPlace);
  else if (k === 'j') ui.toggleJournal();
  else if (k === 'g' && !driver.S.on) game.photo.open();
  else if (k === 'i') ui.openAbout();
  else if (k === 'h') ui.toggleHire(true);
  else if (k === 'b' && !driver.S.on) bringRide();
  else if (k === 'n' && driver.S.on) nextStation();
  else if (k === 't') setMode(state.mode === 'tour' ? 'walk' : 'tour');
  else if (state.mode === 'tour' && (k === 'arrowright' || k === 'arrowleft')) tourStep(k === 'arrowright' ? 1 : -1);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
useScore(createScore);
for (const ev of ['pointerdown', 'keydown', 'touchstart', 'touchend', 'click']) addEventListener(ev, startAudio, { passive: true });
initTouch({ onJump: () => (driver.S.on ? 0 : jump()), onBell: () => sfx('horn'), onGetOff: () => !game?.shoots?.run && getOut(), onUse: () => act(near), isRiding: () => driver.S.on });
let drag = null;
let looked = -9;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.far += Math.abs(dx) + Math.abs(dy);
  if (state.mode === 'intro' || drag.far < 7) return;
  looked = C.time;
  if (state.scope) {
    state.scope.yaw -= dx * 0.0016;
    state.scope.pitch = Math.max(-0.7, Math.min(0.7, state.scope.pitch - dy * 0.0014));
  } else {
    state.yaw -= dx * 0.0055;
    state.pitch = Math.max(-0.5, Math.min(1.25, state.pitch + dy * 0.004));
  }
});
// V: the mouse turns your head without a button held, as in any big open world; V or Esc to let go
const locked = () => document.pointerLockElement === canvas;
function mouseLook() {
  if (locked()) return document.exitPointerLock();
  const p = canvas.requestPointerLock?.();
  p?.catch?.(() => {});
}
document.addEventListener('pointerlockchange', () => toast(locked() ? '<b>🖱️ Mouse look on.</b> <kbd>V</kbd> or <kbd>Esc</kbd> to let go.' : '<b>🖱️ Mouse look off.</b>', 1600));
document.addEventListener('mousemove', (e) => {
  if (!locked() || state.mode !== 'walk') return;
  turnEye(-e.movementX * 0.0026, e.movementY * 0.0022);
});
function turnEye(dx, dy) {
  looked = C.time;
  if (state.scope) {
    state.scope.yaw += dx * 0.3;
    state.scope.pitch = Math.max(-0.7, Math.min(0.7, state.scope.pitch - dy * 0.3));
  } else {
    state.yaw += dx;
    state.pitch = Math.max(-0.5, Math.min(1.25, state.pitch + dy));
  }
}
const ray = new THREE.Raycaster();
canvas.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const tap = drag.far < 7;
  drag = null;
  if (!tap || state.mode !== 'walk' || state.indoor || ui.modalOpen()) return;
  if (game.photo.on) return void game.photo.shoot();
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  ray.far = 70;
  const h = ray.intersectObjects(C.boards.boards.filter((b) => b.mesh.visible && b.slug && Math.hypot(b.x - state.pos.x, b.z - state.pos.z) < 75).map((b) => b.mesh), false)[0];
  if (h) game.scenes.project(h.object.userData.board.slug, h.object.userData.board);
});
canvas.addEventListener('pointercancel', () => (drag = null));
canvas.addEventListener('wheel', (e) => {
  if (state.scope) state.scope.fov = Math.max(6, Math.min(state.scope.max || 40, state.scope.fov + e.deltaY * 0.02));
  else state.dist = Math.max(2.4, Math.min(16, state.dist * (1 + e.deltaY * 0.001)));
}, { passive: true });
const CAMS = [['Close', 3.2], ['Standard', 5], ['Far', 9]];
let camI = 1;
// behind the wheel: near, far, and over the bonnet
const CARCAMS = [['Chase', 5.7], ['Far chase', 8.4], ['Bonnet', 0]];
let carCam = 0;
function cycleCam() {
  if (driver.S.on) {
    carCam = (carCam + 1) % CARCAMS.length;
    snap = true;
    return void toast(`<b>🎥 ${CARCAMS[carCam][0]} camera</b>`, 1200);
  }
  camI = (camI + 1) % CAMS.length;
  state.dist = CAMS[camI][1];
  toast(`<b>🎥 ${CAMS[camI][0]} camera</b>`, 1200);
}
document.getElementById('btn-cam').addEventListener('click', cycleCam);

function jump() {
  if (state.mode !== 'walk' || state.play || bodies.busy) return;
  if (state.seat) return void (state.seat = null);
  if (moves.on) return void moves.leap();
  if (player.react) return;
  if (!state.indoor && !state.swim && !state.safe) {
    // facing something you can get over or up? then that
    const l = moves.look(state.heading, 1.05);
    if (l && l.h > 0.6 && (state.air < 0.12 || l.stand) && moves.start(l)) return;
  }
  if (state.air > 0.12 && !state.swim) return void (state.wantJump = C.time);
  // off an edge with somewhere to land: as hard as that takes
  if (!state.swim && !state.indoor && !state.safe && state.speed > 4 && gapLeap(3.2)) return;
  state.vy = state.swim ? 4 : 6.6;
  state.air = 0.13;
  state.peak = state.pos.y;
  sfx('jump');
}

// ---------- walking ----------
const moves = createMoves(C, state, sfx);
C.climb = (h, x, z) => {
  putAt(x, z, null, state.pos.y);
  state.heading = h;
  const l = moves.look(h, 1.4);
  if (l) moves.start(l);
};
// a leap across a gap, if there's an edge within `near` and something to land on beyond it
function gapLeap(near) {
  const l = moves.gap(state.heading, near);
  if (!l) return false;
  state.vy = l.vy;
  state.leap = { v: l.v, h: l.h };
  state.speed = l.v;
  state.air = 0.13;
  state.peak = state.pos.y;
  sfx('jump');
  return true;
}
function walk(dt) {
  let ix = 0;
  let iz = 0;
  if (keys.has('w') || keys.has('arrowup')) iz += 1;
  if (keys.has('s') || keys.has('arrowdown')) iz -= 1;
  if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
  if (keys.has('d') || keys.has('arrowright')) ix += 1;
  if (stick.active) (ix += stick.x), (iz += stick.y);
  (ix += pad.lx), (iz += pad.ly);
  // knocked down: nothing to do but get up
  if ((player.react && player.react.type === 'fall') || bodies.busy) ix = iz = 0;
  bodies.hold();
  const mag = Math.min(1, Math.hypot(ix, iz));
  state.wants = mag > 0.3;
  if (mag > 0.1 && state.scope) state.scope = null;
  if (state.seat) {
    if (mag > 0.1) {
      state.seat = null;
      state.pos.x += Math.sin(state.heading) * 0.5;
      state.pos.z += Math.cos(state.heading) * 0.5;
    } else return;
  }
  const run = keys.has('shift') || (stick.active && mag > 0.93) || pad.rt > 0.4 || pad.held[10];
  const P = state.pos;
  if (moves.on) {
    if (player.react) moves.stop();
    else return void moves.update(dt, ix, iz, run);
  }
  // on foot you have some weight: a moment to get going, a moment to stop, wide turns at a sprint
  const airborne = state.air > 0.12 && !state.swim;
  const pace = state.swim ? 3.2 : (run ? 8.8 : state.stroll ? 1.9 : 4.9) * (C.time < state.fastUntil ? state.fast : 1);
  let target = mag > 0.05 ? pace * mag : 0;
  state.turn *= Math.exp(-dt * 9);
  if (mag > 0.05) {
    const s = Math.sin(state.yaw);
    const c = Math.cos(state.yaw);
    let want = Math.atan2(-s * iz + c * ix, -c * iz - s * ix);
    // (in a rooftop race a corner you're nearly taking right is taken right)
    if (state.safe && state.guide !== null && state.guide !== undefined) {
      const g = Math.atan2(Math.sin(state.guide - want), Math.cos(state.guide - want));
      if (state.pull) want += g;
      else if (Math.abs(g) < 0.75) want += g * 0.6;
    }
    const diff = Math.atan2(Math.sin(want - state.heading), Math.cos(want - state.heading));
    if (!airborne && !state.skid && state.speed > 5.8 && Math.abs(diff) > 2.1) (state.skid = 0.3), sfx('land', { gap: 0.3 });
    const rate = airborne ? 2.6 : state.skid ? (state.skid < 0.14 ? 20 : 0) : Math.max(5, 13.5 - state.speed * 0.95);
    const step = Math.sign(diff) * Math.min(Math.abs(diff), rate * Math.min(1, Math.abs(diff) * 2 + 0.2) * dt);
    state.heading += step;
    state.turn += (step / Math.max(dt, 1e-3)) * Math.min(1, dt * 9);
    target *= Math.max(state.speed < 1 ? 0.15 : 0.4, Math.cos(Math.min(1.5, Math.abs(diff))));
    if (state.poseUntil > C.time && state.pose !== 'coffee') state.poseUntil = 0;
  }
  if (state.skid) {
    state.skid = Math.max(0, state.skid - dt);
    target = state.skid ? 0 : target;
  }
  if (state.leap && !airborne) state.leap = null;
  if (state.leap && mag > 0.05) (target = state.speed = state.leap.v), (state.heading += Math.atan2(Math.sin(state.leap.h - state.heading), Math.cos(state.leap.h - state.heading)) * Math.min(1, dt * 10));
  const pull = airborne ? (mag > 0.05 ? 4 : 1) : target > state.speed ? (state.speed < 4 ? 24 : 9) : state.skid ? 34 : mag > 0.05 ? 13 : 21;
  state.speed += Math.max(-pull * dt, Math.min(pull * dt, target - state.speed));
  let dx = Math.sin(state.heading) * state.speed * dt;
  let dz = Math.cos(state.heading) * state.speed * dt;
  // in your stride over what's low; and in the air, hands out for a ledge
  if (!state.indoor && !state.swim && !state.safe && mag > 0.4 && !player.react) {
    if (airborne) {
      const l = moves.scan(state.heading, 0.35);
      if (l && l.stand && state.vy < 4.5 && l.h > 0.5 && l.h < 2.5) return void moves.start(l);
      if (l && l.stand && l.h >= 2.5 && (keys.has(' ') || pad.held[0]) && state.vy < 1) return void moves.start(l);
    } else if (state.speed > 6.2 && !state.skid) {
      const l = moves.scan(state.heading, 0.25 + state.speed * 0.07);
      if (moves.vaultable(l)) return void moves.start(l);
      // at a sprint the edges take care of themselves
      if (run && P.y - ground(P.x, P.z) > 3) gapLeap(0.35 + state.speed * 0.09);
    }
  }
  // along a beam you keep to the middle of it
  if (!airborne && floorAt.kind === 'stone' && floorAt.last?.beam && floorAt.last.on && Math.abs(floorAt.last.y) > -1) {
    const b = floorAt.last.beam;
    const off = (P.x - b.x) * b.c - (P.z - b.z) * b.s;
    const along = Math.abs(Math.sin(state.heading) * b.s + Math.cos(state.heading) * b.c);
    if (Math.abs(off) < 0.6 && along > 0.6 && mag > 0.05) {
      const k = -off * Math.min(1, dt * 9);
      dx += b.c * k;
      dz -= b.s * k;
      const side = dx * b.c - dz * b.s;
      dx -= side * b.c * 0.8;
      dz += side * b.s * 0.8;
    }
  }
  if (state.vx || state.vz) {
    dx += state.vx * dt;
    dz += state.vz * dt;
    state.vx *= 1 - dt * 1.8;
    state.vz *= 1 - dt * 1.8;
    if (Math.hypot(state.vx, state.vz) < 0.4) state.vx = state.vz = 0;
  }
  const room = state.indoor;
  if (room) {
    const o = room.origin;
    let x = P.x + dx;
    let z = P.z + dz;
    for (const k of room.colliders) {
      if (k.box) {
        const b = k.box;
        const qx = Math.max(b.minX, Math.min(b.maxX, x));
        const qz = Math.max(b.minZ, Math.min(b.maxZ, z));
        const d = Math.hypot(x - qx, z - qz);
        if (d >= 0.36) continue;
        if (d > 1e-4) (x = qx + ((x - qx) / d) * 0.36), (z = qz + ((z - qz) / d) * 0.36);
        else {
          const m = [x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z];
          const i = m.indexOf(Math.min(...m));
          if (i === 0) x = b.minX - 0.36;
          else if (i === 1) x = b.maxX + 0.36;
          else if (i === 2) z = b.minZ - 0.36;
          else z = b.maxZ + 0.36;
        }
      } else {
        const d = Math.hypot(x - k.x, z - k.z);
        if (d < k.r + 0.36 && d > 1e-4) (x = k.x + ((x - k.x) / d) * (k.r + 0.36)), (z = k.z + ((z - k.z) / d) * (k.r + 0.36));
      }
    }
    P.x = o.x + Math.max(room.bounds.minX, Math.min(room.bounds.maxX, x - o.x));
    P.z = o.z + Math.max(room.bounds.minZ, Math.min(room.bounds.maxZ, z - o.z));
    state.vy -= 18 * dt;
    P.y = Math.max(o.y, P.y + state.vy * dt);
    if (P.y === o.y) state.vy = state.air = 0;
    else state.air += dt;
    return;
  }
  // in small steps, so nothing thin is ever jumped through
  const x0 = P.x;
  const z0 = P.z;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
  for (let i = 0; i < n; i++) {
    let o = collide(P.x + dx / n, P.z + dz / n, 0.36, P.y, 1.7, state.air > 0.12 ? (state.safe ? 0.35 : 0.2) : 0.58);
    let gy = floorAt(o.x, o.z, P.y);
    if (state.safe && gy < P.y - 2.6) {
      // (in a race the edge holds you: along it, not over it)
      let held = true;
      for (const [ex, ez] of [[dx / n, 0], [0, dz / n]]) {
        const q = collide(P.x + ex, P.z + ez, 0.36, P.y, 1.7, 0.35);
        const y = floorAt(q.x, q.z, P.y);
        if (y < P.y - 2.6) continue;
        (o = { x: q.x, z: q.z }), (gy = y), (held = false);
        break;
      }
      if (held) break;
    }
    if (gy < -45 || (state.air < 0.1 && ground(o.x, o.z) > P.y + 1.2 && gy < P.y - 3)) break; // (never through the ground)
    P.x = o.x;
    P.z = o.z;
    if (state.air < 0.12 && state.vy <= 0 && P.y - gy < STEP_DOWN) P.y += (gy - P.y) * (gy > P.y ? 0.75 : 1);
  }
  // against a wall you stop running
  if (!state.vx && !state.vz && dt > 0) state.speed = Math.min(state.speed, Math.hypot(P.x - x0, P.z - z0) / dt + 1.4);
  C.people.brush(P, state.speed);
  // at a sprint you go through the light stuff
  if (state.speed > 6.5) C.smash.sweep(P.x, P.y, P.z, 0.62, Math.sin(state.heading) * 5.5, Math.cos(state.heading) * 5.5);
  // cars, moving and parked: round their real shape
  for (const t of nearCars(P)) {
    const h = t.h ?? t.heading;
    const ts = Math.sin(h);
    const tc = Math.cos(h);
    const l = t.spec.size.len;
    const k = Math.max(-l, Math.min(l, (P.x - t.x) * ts + (P.z - t.z) * tc));
    const ex = P.x - t.x - ts * k;
    const ez = P.z - t.z - tc * k;
    const d = Math.hypot(ex, ez);
    const R = (t.spec.size.r || 0.4) + 0.3;
    if (d >= R || d < 0.01) continue;
    const o = collide(P.x + (ex / d) * (R - d), P.z + (ez / d) * (R - d), 0.36, P.y);
    P.x = o.x;
    P.z = o.z;
    // (only if it's coming at you)
    const at = (t.v || 0) * ((ex / d) * ts + (ez / d) * tc);
    if (at > 3 && !player.react) {
      const y = state.heading;
      const wx = ts * 0.8 + (ex / d) * 0.4;
      const wz = tc * 0.8 + (ez / d) * 0.4;
      hit(player, 'fall', tmp.set(wx * Math.cos(y) - wz * Math.sin(y), 0, wx * Math.sin(y) + wz * Math.cos(y)), C.time, { angry: false });
      state.vx = wx * Math.min(9, 2 + at * 0.6);
      state.vz = wz * Math.min(9, 2 + at * 0.6);
      state.vy = 2.4;
      state.air = 0.13;
      t.wait = 3;
      sfx('bump');
      sfx('horn', { gap: 1 });
    }
  }
  const g = floorAt(P.x, P.z, P.y);
  const wasAir = state.air;
  // (the bottom of a stepwell is lower than the sea, but it isn't in it)
  if (g < SEA - 0.6 && P.y < SEA - 0.9 && ground(P.x, P.z) < SEA - 0.5) {
    // in the water: up to the chest, slowly back to the shore
    if (!state.swim) (sfx('splash'), fx.splash(P.x, SEA, P.z));
    state.swim = true;
    P.y += (SEA - 1.18 - P.y) * Math.min(1, dt * 5);
    state.vy = Math.max(0, state.vy - 18 * dt);
    if (state.vy > 0) P.y += state.vy * dt;
    state.air = 0;
  } else {
    if (state.swim && g > SEA - 1.3) P.y = Math.max(P.y, g);
    state.swim = false;
    if (P.y - g > 0.03 || state.vy > 0) {
      state.vy -= (state.vy < 0 ? 25 : 18) * dt;
      state.peak = Math.max(state.air < 0.02 ? P.y : state.peak, P.y);
      const ny = P.y + state.vy * dt;
      if (state.vy > 0 && slabBetween(P.x, P.z, P.y + 1.3, ny + 1.95)) state.vy = 0;
      else P.y = Math.max(g, ny);
      state.air += dt;
    }
    if (P.y - g <= 0.03 && state.vy <= 0) {
      const drop = state.peak - g;
      if (state.air > 0.3) {
        sfx('land', { gap: 0.15 });
        if (drop > 11) {
          // too far to walk away from at once
          hit(player, 'fall', tmp.set(0, 0, 1), C.time, { angry: false });
          state.speed = 0;
          rumble(1, 300);
          toast('<b>Ouch.</b> Aim for the water next time.', 1800);
        } else if (drop > 2.6 && state.speed > 3) (state.rollAt = C.time), rumble(0.4);
        else if (drop > 1.9) (state.landed = C.time), (state.speed *= 0.3);
        else state.speed *= 0.86;
      }
      P.y = g;
      state.vy = 0;
      if (floorAt.kind === 'stone' && floorAt.last?.bounce && state.air > 0.2) {
        // a string bed: up again
        state.vy = floorAt.last.bounce;
        state.air = 0.13;
        state.peak = P.y;
        state.rollAt = -9;
        sfx('jump');
        rumble(0.4);
        return;
      }
      state.air = 0;
      if (C.time - (state.wantJump ?? -9) < 0.14) (state.wantJump = -9), jump();
    }
  }
  if (P.y < -40) putAt(...at('plaza', 0.4), NODES.plaza);
  void wasAir;
}
const STEP_DOWN = 0.75;
function* nearCars(P) {
  for (const t of C.traffic.cars) if (t.on && Math.abs(t.x - P.x) < 6 && Math.abs(t.z - P.z) < 6 && Math.abs(t.y - P.y) < 1.4) yield t;
  for (const t of C.garage.all) if (!t.driven && Math.abs(t.x - P.x) < 6 && Math.abs(t.z - P.z) < 6 && Math.abs(t.y - P.y) < 1.4) yield t;
}

// ---------- what's in reach ----------
let near = null;
const cell = new Map();
for (const a of C.acts) {
  const k = `${Math.floor(a.x / 20)},${Math.floor(a.z / 20)}`;
  (cell.get(k) || cell.set(k, []).get(k)).push(a);
}
function vehicleNear(r) {
  const P = state.pos;
  const v = C.garage.near(P.x, P.y, P.z, r);
  if (v) return { kind: 'getin', v, verb: v.spec.id === 'cycle' || v.spec.id === 'moto' ? 'Ride' : 'Drive', label: v.spec.name.replace(/^The /, 'the ') };
  const c = C.traffic.near(P.x, P.y, P.z, r + 0.4);
  return c ? { kind: 'steal', c, verb: 'Take', label: `this ${c.spec.short}` } : null;
}
function reachFor() {
  const P = state.pos;
  if (state.indoor) {
    let best = null;
    let bd = 99;
    for (const a of state.indoor.interactables) {
      const d = Math.hypot(a.x - P.x, a.z - P.z);
      const r = a.reach ?? (a.kind === 'enter' || a.kind === 'exit' ? 1.8 : 2.4);
      if (d < r && d < bd) (bd = d), (best = a);
    }
    return best;
  }
  let best = null;
  let bd = 99;
  const ci = Math.floor(P.x / 20);
  const cj = Math.floor(P.z / 20);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const a of cell.get(`${ci + i},${cj + j}`) || []) {
    if (Math.abs((a.y ?? P.y) - P.y) > 1.5) continue;
    if (a.kind === 'find' && have.has(a.e.id)) continue;
    const d = Math.hypot(a.x - P.x, a.z - P.z) / a.r;
    if (d < 1 && d < bd) (bd = d), (best = a);
  }
  return best || vehicleNear(2.8);
}
let lastRow = 0;
const tmp = new THREE.Vector3();
function proximity(t) {
  if (state.mode !== 'walk') {
    near = null;
    ui.prompt(null);
    ui.speech(null);
    return;
  }
  const P = state.pos;
  if (driver.S.on) near = Math.abs(driver.S.v) < 5 ? { kind: 'getout', verb: 'Get out of', label: driver.car.spec.short } : null;
  else if (state.play) near = state.play.near ? state.play.near() : state.play.free ? { kind: 'call', verb: state.play.drop ? 'Let' : 'Get off', label: state.play.drop ? 'go' : 'early', fn: () => endPlay(true) } : null;
  else if (state.scope?.photo) near = null;
  else if (state.scope) near = { kind: 'call', verb: 'Step back from', label: 'the telescope', fn: () => (state.scope = null) };
  else if (state.seat) near = null;
  else near = reachFor();
  if (!state.seat && !state.scope) near = game?.near() || near;
  if (game?.shoots?.run) near = null; // (a production has its own things to press)
  if (near?.kind === 'enter' && !rooms[near.room]) fetchRoom(near.room).catch(() => {}); // (its plans, ahead of the door)
  ui.prompt(near);
  let line = null;
  if (!state.indoor && !driver.S.on) {
    const m = C.people.talking(P.x, P.y, P.z);
    if (!m) C.voices.line(null);
    else {
      tmp.copy(m.p.root.position).setY(m.p.root.position.y + 2.15).project(camera);
      const text = m.slot.lines[Math.floor(t / 5) % m.slot.lines.length];
      if (!game?.shoots?.run) C.voices.line(m.p, text);
      if (tmp.z < 1) line = { name: m.slot.role || 'Local', text, color: m.loud ? '#ffb02e' : '#ff7eb0', x: (tmp.x * 0.5 + 0.5) * innerWidth, y: (-tmp.y * 0.5 + 0.5) * innerHeight };
    }
  }
  ui.speech(line);
  if (state.indoor) return;
  if (t - lastRow > 0.4) {
    lastRow = t;
    let here = null;
    let bd = 1;
    for (const p of PLACES) {
      const d = Math.hypot(P.x - p.x, P.z - p.z) / (p.reach * (p.id === lastPlace ? 1.25 : 1));
      if (d < bd) (bd = d), (here = p);
    }
    if ((here?.id || null) !== lastPlace) {
      lastPlace = here?.id || null;
      ui.hidePlace({ auto: true });
      if (here && !driver.S.on && !state.play) ui.markVisited(here.id);
    }
    const D = districtAt(P.x, P.z);
    document.getElementById('map-sub').textContent = D ? D.name : coastZ(P.x) - P.z < 40 ? 'The coast' : 'Open country';
  }
  for (const c of cups) if (!c.taken && Math.hypot(P.x - c.g.position.x, P.z - c.g.position.z) < 2.2 && Math.abs(P.y - c.y) < 2.4) {
    c.taken = true;
    c.g.visible = false;
    ui.collectTrophy(c.award);
  }
}
// (no place's name peeps out from behind the task card, the level or the map)
let cards = [];
let cardsAt = -9;
const covered = (x, y) => cards.some((r) => x > r.left - 70 && x < r.right + 70 && y > r.top && y < r.bottom + 40);
function labels() {
  if (C.time - cardsAt > 0.5 || C.time < cardsAt) {
    cardsAt = C.time;
    cards = ['gtrack', 'gp', 'minimap'].map((id) => document.getElementById(id)?.getBoundingClientRect()).filter((r) => r?.width);
  }
  for (const p of PLACES) {
    tmp.set(p.x, 9 + ground(p.x, p.z), p.z);
    const d = camera.position.distanceTo(tmp);
    tmp.project(camera);
    const lx = (tmp.x * 0.5 + 0.5) * innerWidth;
    const ly = (-tmp.y * 0.5 + 0.5) * innerHeight;
    ui.placeLabel(p.id, lx, ly, !state.indoor && state.mode === 'walk' && tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1 && lastPlace !== p.id && d > 45 && d < 330 && !covered(lx, ly), d);
  }
}

// ---------- effects and small games ----------
function createEffects() {
  // confetti: one pool of little squares
  const N = 260;
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), N);
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const bits = Array.from({ length: N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0 }));
  const o = new THREE.Object3D();
  o.scale.setScalar(0);
  o.updateMatrix();
  for (let i = 0; i < N; i++) (m.setMatrixAt(i, o.matrix), m.setColorAt(i, new THREE.Color('#fff')));
  world.add(m);
  let next = 0;
  let live = 0;
  // fireworks and lanterns
  const sparks = [];
  const lamps = [];
  const lampGeo = new THREE.CylinderGeometry(0.34, 0.24, 0.62, 8);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#ffb648', toneMapped: false });
  lampMat.color.multiplyScalar(1.4);
  let kite = null;
  let job = null;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 60, 20, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: '#ffd45e', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.visible = false;
  world.add(beam);
  const api = {
    confetti(x, z, color, n = 24, y = null) {
      const c = new THREE.Color(color);
      const y0 = y ?? floorAt(x, z, state.pos.y + 3, 1) + 2.6;
      for (let i = 0; i < n; i++) {
        const b = bits[next];
        b.life = 2.6;
        b.p.set(x + (Math.random() - 0.5) * 2, y0 + Math.random(), z + (Math.random() - 0.5) * 2);
        b.v.set((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4);
        b.s = Math.random() * 6;
        m.setColorAt(next, i % 3 ? c : c.clone().offsetHSL(0.08, 0, 0.12));
        next = (next + 1) % N;
      }
      m.instanceColor.needsUpdate = true;
      live = 3;
    },
    fireworks(x, y, z) {
      for (let k = 0; k < 7; k++) setTimeout(() => {
        const n = 130;
        const pos = new Float32Array(n * 3);
        const vel = [];
        const cx = x + (Math.random() - 0.5) * 60;
        const cy = y + 14 + Math.random() * 26;
        const cz = z + (Math.random() - 0.5) * 60;
        for (let i = 0; i < n; i++) {
          pos.set([cx, cy, cz], i * 3);
          const v = new THREE.Vector3().randomDirection().multiplyScalar(11 + Math.random() * 5);
          vel.push(v);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const p = new THREE.Points(g, new THREE.PointsMaterial({ color: ['#ff4f9e', '#22e0ee', '#ffd45e', '#a56bff', '#4dffb0'][k % 5], size: 1.1, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
        p.frustumCulled = false;
        world.add(p);
        sparks.push({ p, vel, t: 0 });
        say('boom', { gap: 0.1 });
      }, k * 420);
    },
    lantern(x, y, z) {
      const l = new THREE.Mesh(lampGeo, lampMat);
      l.position.set(x, y, z);
      world.add(l);
      lamps.push({ l, t: 0, a: Math.random() * 6 });
      say('whoosh');
      toast('<b>🏮 Up it goes.</b> A few neighbours light theirs too.', 2400);
      for (let i = 0; i < 5; i++) setTimeout(() => {
        const q = new THREE.Mesh(lampGeo, lampMat);
        q.position.set(x + (Math.random() - 0.5) * 40, y, z + (Math.random() - 0.5) * 40);
        world.add(q);
        lamps.push({ l: q, t: 0, a: Math.random() * 6 });
      }, 900 + i * 700);
    },
    kite() {
      if (kite) return;
      const g = new THREE.Mesh(new THREE.CircleGeometry(0.9, 4), new THREE.MeshBasicMaterial({ color: '#ff4f9e', side: THREE.DoubleSide, toneMapped: false }));
      const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: '#fff8ea' }));
      line.frustumCulled = false;
      world.add(g, line);
      kite = { g, line, t: 0, x: state.pos.x, y: state.pos.y, z: state.pos.z };
      C.pose('kite', 18);
      toast('<b>🪁 Up it goes.</b> Walk off to let it go.', 2400);
    },
    delivery(from) {
      const spots = PLACES.filter((p) => p.id !== 'grofers' && Math.hypot(p.x - from.x, p.z - from.z) < 620);
      const p = spots[Math.floor(Math.random() * spots.length)];
      const [x, z] = spotFor(p.id);
      const d = Math.hypot(x - from.x, z - from.z);
      job = { x, z, p, t: 0, max: Math.round(35 + d / 5.5) };
      beam.position.set(x, ground(x, z), z);
      beam.visible = true;
      say('collect');
      toast(`<b>📦 An order for ${p.name}.</b> ${job.max} seconds. Follow the golden light. There’s a car park round the corner.`, 5000);
    },
  };
  return {
    api,
    night: () => {},
    get job() { return !!job; },
    mark: () => (job ? [[job.x, job.z, '#ffd45e', 8]] : []),
    update(t, dt) {
      if (live > 0) {
        live -= dt;
        bits.forEach((b, i) => {
          if (b.life <= 0) return;
          b.life -= dt;
          b.v.y -= 7 * dt;
          b.v.multiplyScalar(1 - dt * 1.3);
          b.p.addScaledVector(b.v, dt);
          o.position.copy(b.p);
          o.rotation.set(b.s + t * 6, b.s + t * 4, 0);
          o.scale.setScalar(b.life > 0 ? Math.min(1, b.life * 2) : 0);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.t += dt;
        const a = s.p.geometry.attributes.position;
        s.vel.forEach((v, k) => {
          v.multiplyScalar(1 - dt * 0.9);
          v.y -= 4 * dt;
          a.setXYZ(k, a.getX(k) + v.x * dt, a.getY(k) + v.y * dt, a.getZ(k) + v.z * dt);
        });
        a.needsUpdate = true;
        s.p.material.opacity = Math.max(0, 1 - s.t / 2.2);
        if (s.t > 2.2) {
          world.remove(s.p);
          s.p.geometry.dispose();
          s.p.material.dispose();
          sparks.splice(i, 1);
        }
      }
      for (let i = lamps.length - 1; i >= 0; i--) {
        const l = lamps[i];
        l.t += dt;
        l.l.position.y += dt * (1.2 + Math.min(1.4, l.t * 0.1));
        l.l.position.x += Math.sin(t * 0.4 + l.a) * dt * 0.8 + dt * 0.4;
        if (l.t > 60) (world.remove(l.l), lamps.splice(i, 1));
      }
      if (kite) {
        kite.t += dt;
        const k = Math.min(1, kite.t / 5);
        kite.g.position.set(kite.x + 9 * k + Math.sin(t * 0.8) * 3 * k, kite.y + 2 + 19 * k + Math.sin(t * 1.3) * 1.2 * k, kite.z - 13 * k);
        kite.g.rotation.set(0.5, Math.sin(t) * 0.4, Math.sin(t * 1.7) * 0.3);
        const a = kite.line.geometry.attributes.position;
        a.setXYZ(0, state.pos.x, state.pos.y + 1.3, state.pos.z);
        a.setXYZ(1, kite.g.position.x, kite.g.position.y, kite.g.position.z);
        a.needsUpdate = true;
        if (kite.t > 18 || Math.hypot(state.pos.x - kite.x, state.pos.z - kite.z) > 2.5) {
          world.remove(kite.g, kite.line);
          kite = null;
          if (state.pose === 'kite') state.poseUntil = 0;
        }
      }
      if (job) {
        const was = Math.ceil(job.max - job.t);
        job.t += dt;
        const left = Math.ceil(job.max - job.t);
        const d = Math.hypot(state.pos.x - job.x, state.pos.z - job.z);
        beam.scale.x = beam.scale.z = 1 + Math.sin(t * 3) * 0.12;
        if (d < 7) {
          say('trophy');
          game?.check('delivery');
          game?.xp(80, 'Order delivered');
          api.confetti(job.x, job.z, '#ffd45e', 50);
          toast(`<b>📦 Delivered to ${job.p.name}</b> in ${job.t.toFixed(1)} s. Thirty-minute promise, kept.`.replace(' Thirty-minute promise, kept.', ''), 3600);
          job = null;
          beam.visible = false;
        } else if (left <= 0) {
          toast('<b>⏰ Too late.</b> The order goes back to the shop. Try again?', 3000);
          job = null;
          beam.visible = false;
        } else if (left !== was && (left % 15 === 0 || left < 6)) toast(`<b>📦 ${left} s</b> · ${Math.round(d)} m to ${job.p.name}`, 1100);
      }
    },
  };
}

// ---------- the camera ----------
const camPos = new THREE.Vector3();
const look = new THREE.Vector3();
const eye = new THREE.Vector3();
let camDist = 6;
let fovNow = 58;
// the camera's height follows gently: bumps are the car's business, not yours
let eyeY = null;
function camY(y, dt) {
  if (snap || eyeY === null || Math.abs(y - eyeY) > 3) eyeY = y;
  return (eyeY += (y - eyeY) * (1 - Math.exp(-dt * 9)));
}
const hud = createDriveHUD();
// the eye trails a little behind what it's watching
const lag = { x: 0, z: 0, side: 0, pull: 0, yaw: 0, close: 0 };
function aim(dt, t) {
  let fov = 58;
  if (state.shot) {
    camera.position.fromArray(state.shot.pos);
    camera.lookAt(...state.shot.look);
    fov = state.shot.fov || 58;
  } else if (state.mode === 'intro') {
    const a = -0.5 + Math.sin(t * 0.035) * 0.6;
    camera.position.set(NODES.plaza[0] + Math.sin(a) * 165, 58, NODES.plaza[1] + Math.cos(a) * 165);
    camera.lookAt(30, 12, 0);
  } else if (state.scope) {
    const s = state.scope;
    camera.position.set(state.pos.x, state.pos.y + 1.7, state.pos.z);
    camera.position.x -= Math.sin(s.yaw) * 1.2;
    camera.position.z -= Math.cos(s.yaw) * 1.2;
    camera.rotation.set(s.pitch, s.yaw, 0, 'YXZ');
    fov = s.fov;
  } else {
    const drive = driver.S.on;
    const sp = drive ? Math.abs(driver.S.v) : 0;
    const near = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
    const V = drive ? driver.D : null;
    const top = drive ? V.spec.top : 1;
    if (drive && CARCAMS[carCam][1] === 0) {
      // over the bonnet: fixed to the car, pitching and rolling with it
      const h = V.heading;
      const bike = V.spec.bike;
      const f = bike ? 0.35 : 0.62;
      const free = t - looked < 1.4 ? state.yaw - (h + Math.PI) : 0;
      camera.position.set(driver.S.x + Math.sin(h) * f, driver.S.vis + (bike ? 1.45 : 1.18) + V.heave * 0.5 - driver.S.pitch * f, driver.S.z + Math.cos(h) * f);
      camera.rotation.set(-driver.S.pitch * 0.8 - V.dive * 0.6 - 0.05, h + Math.PI + free, (driver.S.roll + V.roll * 0.5) * -0.8, 'YXZ');
      if (!free) state.yaw = h + Math.PI;
      player.root.visible = false;
      fovNow += (66 + 18 * Math.min(1, sp / top) - fovNow) * Math.min(1, dt * 5);
      camera.fov = fovNow;
      camera.updateProjectionMatrix();
      return;
    }
    if (drive) {
      eye.set(driver.S.x, camY(driver.S.y, dt) + 1.02 + (state.lift || 0), driver.S.z);
      if (t - looked > 1.2) {
        // look where the car is going, not only where it points: slides open up in front of you
        const slip = sp > 3 && V.u > 0 ? Math.max(-0.5, Math.min(0.5, Math.atan2(V.w, V.u))) : 0;
        const back = (state.glance || 0) + (V.u < -1.5 ? V.heading : V.heading + Math.PI) + (V.u < -1.5 ? 0 : slip * 0.55 + Math.max(-0.22, Math.min(0.22, V.r * 0.13)));
        state.yaw += Math.atan2(Math.sin(back - state.yaw), Math.cos(back - state.yaw)) * (1 - Math.exp(-dt * (2.2 + sp * 0.11)));
        state.pitch = near(state.pitch, 0.2 - 0.07 * Math.min(1, sp / 35) + driver.S.pitch * 0.5, 2.5);
      }
      // speed stretches the view, power pushes you back from the car, brakes bring you up to it
      lag.pull = near(lag.pull, Math.max(-0.7, Math.min(1.1, V.ax * 0.075 + V.boosting * 0.5)), 3.2);
      fov = 60 + 24 * Math.min(1, sp / 58) + V.boosting * 6;
    } else {
      const run = Math.min(1, Math.max(0, (state.speed - 5) / 3.8));
      if (snap || Math.hypot(state.pos.x - lag.x, state.pos.z - lag.z) > 4) (lag.x = state.pos.x), (lag.z = state.pos.z);
      lag.x = near(lag.x, state.pos.x, 13);
      lag.z = near(lag.z, state.pos.z, 13);
      // over the shoulder, and swinging round behind you as you go
      const wide = state.indoor || state.play || state.seat || state.swim || state.safe ? 0 : 0.42;
      lag.side = near(lag.side, wide, 4);
      eye.set(lag.x + Math.cos(state.yaw) * lag.side, camY(state.stepY, dt) + (state.seat ? 1.15 : state.swim ? 1.5 : 1.6), lag.z - Math.sin(state.yaw) * lag.side);
      if (lag.side > 0.05 && inside(eye.x, eye.y, eye.z)) eye.set(lag.x, eye.y, lag.z);
      if (state.safe && t - looked > 0.8) {
        // (a rooftop race: from higher up, over whatever's on the roofs, and round the corners with you)
        const to = (state.play ? state.heading : (state.guide ?? state.heading)) + Math.PI - state.yaw;
        state.yaw += Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-dt * (0.6 + state.speed * 0.16)));
        state.pitch = near(state.pitch, 0.38, 2.2);
      } else if (t - looked > 1.1 && state.speed > 1.2 && !state.play && !state.scope) {
        const d = Math.atan2(Math.sin(state.heading + Math.PI - state.yaw), Math.cos(state.heading + Math.PI - state.yaw));
        if (Math.abs(d) < 2.3) state.yaw += d * (1 - Math.exp(-dt * (0.25 + state.speed * 0.045)));
        state.pitch = near(state.pitch, 0.17, 0.6);
      }
      if (moves.on?.kind === 'climb' && t - looked > 1.1) {
        const d = Math.atan2(Math.sin(moves.on.h + Math.PI + 0.5 - state.yaw), Math.cos(moves.on.h + Math.PI + 0.5 - state.yaw));
        state.yaw += d * (1 - Math.exp(-dt * 1.4));
        state.pitch = near(state.pitch, 0.02, 1.2);
      }
      lag.pull = near(lag.pull, run * 0.5, 3);
      fov = 58 + run * 7;
    }
    let want = (state.indoor ? Math.min(4.6, state.dist) : state.safe ? Math.max(7.4, state.dist) + lag.pull : state.play ? 7.5 : drive ? CARCAMS[carCam][1] + lag.pull : (moves.on?.kind === 'climb' ? Math.max(5.4, state.dist) : state.dist) + lag.pull);
    // (hands doing something you want to see: in close, and round to where you can see them)
    lag.close = drive || state.indoor ? 0 : near(lag.close, state.close || 0, 4.5);
    if (lag.close > 0.01) (want += (2.35 - want) * lag.close), (eye.y -= 0.3 * lag.close);
    const pitch = state.pitch + (0.34 - state.pitch) * lag.close * 0.8;
    const yaw = state.yaw + lag.close * 1.15;
    const cp = Math.cos(pitch);
    const dir = tmp.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    // come in if something's in the way
    let free = want;
    if (state.indoor) {
      const b = state.indoor.bounds;
      const o = state.indoor.origin;
      for (let d = 0.4; d < want; d += 0.2) {
        const x = eye.x + dir.x * d - o.x;
        const z = eye.z + dir.z * d - o.z;
        if (x < b.minX - 0.1 || x > b.maxX + 0.1 || z < b.minZ - 0.1 || z > b.maxZ + 0.1 || eye.y + dir.y * d > o.y + state.indoor.h - 0.3) {
          free = d - 0.2;
          break;
        }
      }
    } else {
      let py = eye.y;
      for (let d = 0.3; d < want; d += 0.3) {
        const x = eye.x + dir.x * d;
        const y = eye.y + dir.y * d;
        const z = eye.z + dir.z * d;
        if (inside(x, y, z) || (y > py ? slabBetween(x, z, py - 0.02, y + 0.35) : false)) {
          free = Math.max(0.7, d - 0.35);
          break;
        }
        py = y;
      }
    }
    if (snap) camDist = free;
    else camDist += (free - camDist) * Math.min(1, dt * (free < camDist ? 22 : 3.5));
    camPos.copy(eye).addScaledVector(dir, camDist);
    if (!state.indoor) {
      const g = floorAt(camPos.x, camPos.z, eye.y, 0.2) + 0.35;
      if (camPos.y < g && g < eye.y + 1.5) camPos.y = g;
      if (camPos.y < SEA + 0.4 && ground(camPos.x, camPos.z) < SEA) camPos.y = SEA + 0.4;
    }
    look.copy(eye);
    camera.position.copy(camPos);
    camera.lookAt(look);
    if (drive) {
      // the road comes up through the car: a tremor at speed, more off the tarmac, a jolt when you hit something
      const k = (sp > 26 ? (sp - 26) * 0.00022 : 0) + (driver.S.rough || 0) * Math.min(1, sp / 25) * 0.007 + V.boosting * 0.0022 + (driver.S.shake || 0) * 0.03;
      if (k > 1e-4) {
        camera.rotateX((Math.sin(t * 61) + Math.sin(t * 37.3)) * k * 0.5);
        camera.rotateY((Math.sin(t * 53.7 + 1) + Math.sin(t * 29.1)) * k * 0.5);
      }
      if (!V.spec.bike) camera.rotateZ(Math.max(-0.045, Math.min(0.045, V.ay * 0.0022)));
    }
    player.root.visible = !(drive && driver.car.obj.userData.hide) && camDist > (drive ? 0 : 0.95);
    snap = false;
  }
  // (a wind strong enough to feel in the picture)
  if (state.sway) camera.rotateZ((Math.sin(t * 7.3) + Math.sin(t * 11.9)) * 0.006 * state.sway), camera.rotateX(Math.sin(t * 9.1) * 0.004 * state.sway);
  fovNow += (fov - fovNow) * (state.shot ? 1 : Math.min(1, dt * 6));
  if (Math.abs(camera.fov - fovNow) > 0.01) {
    camera.fov = fovNow;
    camera.updateProjectionMatrix();
  }
}

// ---------- the loop ----------
const clock = new THREE.Clock();
const ear = { pos: new THREE.Vector3(), yaw: 0, room: null, night: 0, speed: 0, running: false, surface: 'grass', coastDist: 100, crowd: 0, woods: 0, droneDist: 999, mode: 'intro', air: 0, riding: false, pedaling: false, engine: null };
const P = { x: 0, y: 0, z: 0, speed: 0, indoor: false, driving: false, free: false, night: 0 };
let modalWas = false;
let frameN = 0;
let introDone = false;
function tick(dt) {
  C.time += dt;
  const t = C.time;
  const modal = ui.modalOpen() || map.isOpen();
  if (modal && !modalWas) (keys.clear(), resetStick());
  modalWas = modal;
  readPad();
  shell?.update(dt);
  runClock(dt);
  if (pad.on && state.mode === 'walk' && !modal) {
    if (pad.rx || pad.ry) turnEye(-pad.rx * dt * 2.9, pad.ry * dt * 1.7);
    if (game?.shoots?.run) {
      if (pad.hit[0] && !driver.S.on && !game.hold) jump();
    } else if (driver.S.on) {
      if (pad.hit[1]) getOut();
    } else {
      if (pad.hit[0]) jump();
      if (pad.hit[2]) act(near);
      if (pad.hit[3]) {
        const v = vehicleNear(4.5);
        if (v) act(v);
      }
    }
    if (pad.hit[11]) cycleCam();
    if (pad.hit[15] && driver.S.on) nextStation();
  }
  hud.update(t, driver.S.on && driver.car.spec.id !== 'cycle' ? driver : null, driver.S.on ? driver.car.spec : null);
  if (state.mode === 'walk' && !modal) {
    if (driver.S.on) {
      const has = (...k) => k.some((x) => keys.has(x));
      const inp = {
        throttle: Math.max(has('w', 'arrowup') ? 1 : 0, stick.active ? Math.max(0, stick.y) : 0, pad.rt),
        brake: Math.max(has('s', 'arrowdown') ? 1 : 0, stick.active ? Math.max(0, -stick.y) : 0, pad.lt),
        // keys are all or nothing, so they wind the wheel on; a stick is the wheel
        steer: (has('a', 'arrowleft') ? 1 : 0) - (has('d', 'arrowright') ? 1 : 0),
        wheel: stick.active ? -stick.x : pad.lx ? -pad.lx : null,
        handbrake: has(' ') || !!pad.held[0], boost: has('shift') || !!pad.held[2], hop: has(' ') || !!pad.held[0], rewind: has('r') || !!pad.held[3],
      };
      C.pedal = inp.throttle;
      if (game?.hold) Object.assign(inp, { throttle: 0, steer: 0, wheel: null, boost: false, rewind: false, hop: false, brake: driver.D.u > 0.6 ? 1 : 0, handbrake: Math.abs(driver.D.u) < 3 });
      const stuck = driver.update(dt, inp, t);
      if (stuck) driver.reset();
      state.pos.set(driver.S.x, driver.S.y, driver.S.z);
      state.speed = Math.abs(driver.S.v);
      speedEl.textContent = Math.round(state.speed * 3.6);
    } else if (state.play) {
      const p = state.play;
      p.t += dt;
      const before = tmp.copy(state.pos);
      const bx = before.x;
      const bz = before.z;
      p.path(Math.min(1, p.t / p.dur), state.pos);
      if (Math.hypot(state.pos.x - bx, state.pos.z - bz) > 0.03) {
        const h = Math.atan2(state.pos.x - bx, state.pos.z - bz);
        state.heading += Math.atan2(Math.sin(h - state.heading), Math.cos(h - state.heading)) * Math.min(1, dt * 3);
        if (t - looked > 2) state.yaw += Math.atan2(Math.sin(state.heading + Math.PI - state.yaw), Math.cos(state.heading + Math.PI - state.yaw)) * Math.min(1, dt * 1.2);
      }
      if (p.t >= p.dur) endPlay(true);
    } else if (!game?.hold && !shell?.film) walk(dt);
    else state.speed = 0;
  } else if (!driver.S.on) state.speed *= 0.8;

  Object.assign(P, { x: state.pos.x, y: state.pos.y, z: state.pos.z, speed: state.speed, indoor: !!state.indoor, driving: driver.S.on, free: state.mode === 'walk' && !state.play && !modal && !state.indoor, night: state.night });
  if (state.mode === 'intro') (P.x = NODES.plaza[0]), (P.z = NODES.plaza[1] + 25);
  // steps and kerbs are eased, for the body and for the camera
  state.stepY ??= state.pos.y;
  // (in the air what's left of a step fades out as you fall, so running off a ledge or into water never snaps)
  let lift = state.air > 0.05 ? state.stepOff || 0 : state.pos.y - state.stepY;
  lift = Math.abs(lift) > 0.9 || state.play || moves.on ? 0 : lift * Math.exp(-dt * 16);
  state.stepOff = lift;
  state.stepY = state.pos.y - lift;
  if (!driver.S.on) {
    const r = player.root;
    r.position.set(state.pos.x, state.stepY, state.pos.z);
    r.rotation.order = 'YXZ';
    if (state.seat) r.position.y = state.seat.y + (state.seat.h - 0.46);
    r.rotation.y = state.heading;
    if (state.prop && state.prop < t) ((state.cup.visible = false), (state.prop = 0));
    const rolling = t - (state.rollAt ?? -9) < 0.62;
    if (rolling) player.mv = { u: (t - state.rollAt) / 0.62 };
    const pose = state.play ? state.play.pose : state.seat ? 'sit' : moves.pose(player) || (state.swim ? 'swim' : null) || state.acting?.pose(state.speed) || (state.air > 0.14 ? (state.vy > -3 ? 'jump' : 'fall') : rolling ? 'roll' : state.landed > t - 0.3 ? 'land' : state.skid > 0.12 ? 'skid' : state.poseUntil > t && state.speed < 1 ? state.pose : state.speed > 0.15 ? 'walk' : 'idle');
    player.stride = (player.stride || 0) + dt * (4.2 + state.speed * 1.05);
    // one pose melts into the next, and the body leans into its turns
    if (pose !== state.was) (state.from = state.was), (state.was = pose), (state.mix = 0);
    state.mix = Math.min(1, (state.mix ?? 1) + dt * (pose === 'roll' || pose === 'mantle' ? 14 : 8));
    if (player.react || player.ep || state.mix >= 1) animate(player, pose, t, state.speed);
    else animateBlend(player, state.from, pose, state.mix, t, state.speed);
    const lean = moves.on || state.swim || state.seat || player.react ? 0 : Math.max(-0.24, Math.min(0.24, -state.turn * state.speed * 0.0062));
    r.rotation.z += (lean - r.rotation.z) * Math.min(1, dt * 10);
  } else if (!driver.car.obj.userData.hide) {
    const cy = driver.car.spec.id === 'cycle';
    player.crank = driver.car.obj.userData.crank?.() || 0;
    animate(player, cy ? 'cycle' : 'ride', t, state.speed);
    state.acting?.ride(dt);
  }
  for (const h of C.hooks) h(t, dt, P);
  bodies.update(t, dt);
  if (state.indoor) {
    playerPos.copy(state.pos); // (the cat, the ball and whoever's home go by this)
    for (const u of state.indoor.updaters) u.update(t, dt);
  }
  else {
    C.garage.update(P, dt);
    C.traffic.update(t, dt, P);
    C.people.update(t, dt, P);
    C.voices.update(dt, P, !!game?.shoots?.run || driver.S.on && Math.abs(driver.S.v) > 12);
    partyMusic.update(P, !!game?.shoots?.run);
    if (driver.S.on) driver.D.vel(rolls);
    C.smash.update(dt, P, driver.S.on ? Object.assign(rolls, { x: P.x, y: P.y, z: P.z, vx: rolls.x, vz: rolls.z, v: state.speed }) : null);
    effects.update(t, dt);
    for (const g of gems) {
      const on = !have.has(g.e.id);
      g.g.visible = on;
      if (!on) continue;
      g.g.position.y = g.y + Math.sin(t * 2 + g.e.x) * 0.12;
      g.ring.rotation.y = t * 1.8;
    }
    for (const c of cups) (c.g.rotation.y = t * 1.5), (c.g.position.y = c.y + Math.sin(t * 2) * 0.12);
    land.update(t);
    sky.t.value = t;
  }
  game?.update(t, dt, { modal, blocked: modal || game.film });
  aim(dt, t);
  fx.update(dt, renderer.domElement.height, state.night);
  proximity(t);
  labels();
  quest.update(t, dt, { pos: state.pos, indoorId: state.indoor?.id || null, mode: state.mode, blocked: modal });
  if (!state.indoor) {
    C.B.update(camera.position.x, camera.position.z, state.scope ? 1.8 : pace.step.reach);
    C.boards.update(camera);
    map.mini({ x: state.pos.x, z: state.pos.z, yaw: state.yaw, heading: driver.S.on ? driver.S.heading : state.heading, fast: driver.S.on }, game?.races.field ? game.races.dots() : effects.mark(), game?.marks(), game?.way(), game?.wayColor());
    // the shadow moves on in strides, on its own grid, so its edges never crawl
    const sx = state.shot ? state.shot.look[0] : P.x;
    const sz = state.shot ? state.shot.look[2] : P.z;
    if (Math.hypot(sx - shadowAt.x, sz - shadowAt.z) > 10) {
      shadowAt.x = Math.round(sx / 6) * 6;
      shadowAt.z = Math.round(sz / 6) * 6;
      const y = ground(sx, sz);
      sun.target.position.set(shadowAt.x, y, shadowAt.z);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 150);
      sunAt.copy(sunDir);
      sun.target.updateMatrixWorld();
    }
  }
  if (frameN++ % pace.step.shade === 0) renderer.shadowMap.needsUpdate = true;

  Object.assign(ear, { yaw: state.yaw, night: state.night, speed: driver.S.on ? 0 : state.speed, running: state.speed > 7, mode: state.mode, room: state.indoor?.id || null, surface: state.indoor ? 'stone' : surface(P.x, P.z), coastDist: coastZ(P.x) - P.z, air: state.air, riding: driver.S.on, engine: driver.S.on && driver.eng.on ? driver.eng : null, other: state.indoor ? null : game?.races.loudest(), crowd: districtAt(P.x, P.z) ? 0.8 : 0.1, woods: Math.max(0, 1 - Math.hypot(P.x + 690, P.z + 260) / 160) });
  ear.score = mood(dt);
  ear.pos.copy(state.pos);
  if (driver.S.on) ear.speed = state.speed;
  try {
    updateAudio(ear, dt);
  } catch {
    /* sound is a nicety */
  }
}
// ---------- what the band should be playing ----------
let station = 0;
try {
  station = Math.max(0, Math.min(STATIONS.length - 1, +(localStorage.getItem('city-radio') || 0)));
} catch {
  /* storage may be blocked */
}
const radioOn = () => driver.S.on && driver.car.spec.id !== 'cycle' && STATIONS[station].id;
function nextStation() {
  if (!driver.S.on || driver.car.spec.id === 'cycle' || game.races.run) return;
  station = (station + 1) % STATIONS.length;
  try {
    localStorage.setItem('city-radio', station);
  } catch {
    /* it just won't be remembered */
  }
  toast(`<b>📻 ${STATIONS[station].name}</b> ${STATIONS[station].say} <kbd>N</kbd>`, 2200);
}
// rooms share the music of the part of town they belong to
const ROOM_SKIN = { home: 'plaza', brand: 'plaza', pmm: 'razorpay', lab: 'art', fun: 'films' };
const band = { skin: 'plaza', for: 0, push: 0 };
function mood(dt) {
  const n = state.night > 0.7 ? 2 : state.hour >= 16.8 || clockIn(state.hour) > 28 || state.night > 0.3 ? 1 : 0;
  const run = game?.races.run;
  const m = { id: null, energy: 0.4, indoor: false, quiet: 0 };
  // a film or a page of somebody's work playing its own sound comes first; behind a menu it only steps back
  if (document.querySelector('#webpop.is-open')) m.quiet = 2;
  else if (state.mode !== 'intro' && !game?.scenes.on && !run && ui.modalOpen()) m.quiet = 1;
  if (state.mode === 'intro') m.id = 'intro';
  else if (game?.shoots?.music) {
    const q = game.shoots.music;
    if (q.id === 'hush') m.quiet = 2;
    else (m.id = q.id), (m.energy = q.energy);
  } else if (run) {
    // (it builds towards the line, and with somebody right behind you)
    const to = run.r.kind === 'score' ? run.t / run.r.secs : (run.s || 0) / (game.races.field?.end || run.r.len * (run.r.laps || 1));
    m.id = run.count > 0 ? 'grid' : run.r.foot ? 'tops' : 'race';
    m.energy = run.count > 0 ? 0.1 : Math.min(1, 0.45 + to * 0.35 + (Math.min(run.gapFront || 9, run.gapBack || 9) < 1 ? 0.2 : 0));
  } else if (game?.festival.on) (m.id = 'festival'), (m.energy = 0.9);
  else if (game?.scenes.on) m.id = `story:${n}`;
  else if (radioOn()) (m.id = `radio:${STATIONS[station].id}:${n}`), (m.energy = Math.min(1, 0.12 + Math.abs(driver.S.v) / 36));
  else {
    const room = state.indoor?.id;
    const here = room ? ROOM_SKIN[room] || room : districtAt(state.pos.x, state.pos.z)?.key || 'wild';
    // (only once you've really gone somewhere: not for cutting a corner)
    if (here !== band.skin && (band.for += dt) > (room ? 0.2 : 2.5)) (band.skin = here), (band.for = 0);
    else if (here === band.skin) band.for = 0;
    const high = !room && state.pos.y - ground(state.pos.x, state.pos.z) > 6;
    band.push += ((state.speed > 5 ? 1 : 0) - band.push) * Math.min(1, dt * 0.35);
    m.id = `walk:${band.skin}:${n}${high ? ':h' : ''}`;
    m.energy = room ? 0.28 : 0.35 + band.push * 0.3 + (high ? 0.2 : 0);
    m.indoor = !!room;
  }
  return m;
}
function frame() {
  if (warming) return;
  const dt = clock.getDelta();
  tick(Math.min(0.05, dt) * (C.slow || 1));
  if (window.DRAW === undefined && !document.hidden && !ui.modalOpen()) pace.frame(dt);
  // (three.js poses skinned bodies once per frame number, and the shadow pass uses the number up: on
  // frames without one, people would be drawn where they were a frame ago)
  renderer.info.render.frame++;
  // (the title screen covers the city: nothing behind it to draw)
  if (window.DRAW !== 0 && !shell?.covered) {
    renderer.render(scene, camera);
    const Q = game?.shoots?.screen;
    if (Q?.cams) filmTo(Q.cams[(Q.n = (Q.n + 1) % Q.cams.length)], Q.to[Q.n]);
    else if (Q) monitor(Q);
  }
  if (window.DRAW > 0) window.DRAW--;
}
// what a film camera sees, in a small screen in the corner of yours
function monitor({ cam, el, off }) {
  const r = el.getBoundingClientRect();
  if (r.width < 8) return;
  const { fog, background } = scene;
  const y = innerHeight - r.bottom;
  off.visible = false;
  renderer.autoClear = false;
  renderer.setScissorTest(true);
  renderer.setScissor(r.left, y, r.width, r.height);
  renderer.setViewport(r.left, y, r.width, r.height);
  renderer.setClearColor(fog ? fog.color : '#ffc9a8', 1);
  renderer.clear(true, true, false);
  cam.aspect = r.width / r.height;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  scene.background = null;
  renderer.render(scene, cam);
  scene.background = background;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.autoClear = true;
  off.visible = true;
}
// the same city from somewhere else, onto a screen that's standing in it
function filmTo(cam, target) {
  const auto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  cam.updateMatrixWorld();
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = auto;
}
function resize() {
  renderer.setPixelRatio(sharp() * pace.step.sharp);
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 350));
void introDone;
void registerKit;
void BOUNDS;
void NODE_Y;
void NPC_TALK;
void DISTRICTS;

// the controls, as they are here
document.getElementById('keys').innerHTML = `<div><kbd>WASD</kbd> move <kbd>Shift</kbd> sprint <kbd>Space</kbd> jump, vault, climb <kbd>S</kbd> climb down <kbd>Q</kbd> stroll <kbd>V</kbd> mouse look</div>
  <div><kbd>E</kbd> use, get in <kbd>G</kbd> camera to take photos <kbd>B</kbd> bring my ride <kbd>C</kbd> view <kbd>R</kbd> rewind (driving) <kbd>L</kbd> time <kbd>O</kbd> map <kbd>J</kbd> missions <kbd>P</kbd> about here <kbd>H</kbd> hire · or plug in a controller</div>`;

C.onBank = (n) => game?.bank(n);
C.smash.on.smash = (kind, pay) => {
  if (pay && driver.S.on) driver.award('Smash', pay);
  game?.smashed();
};
game = createGame({
  C, ui, map, world, camera, renderer, scene, fx, owner: OWNER, state, driver, player, projects: PROJECTS, career: CHAPTERS, places: PLACES, quest, getIn, getOut, leaveRoom, putAt, spotFor, travelTo, startPlay, sting, sfx: say,
  setTime,
  hidden: () => LISTED.map((e) => ({ found: have.has(e.id), title: e.title, hint: e.hint })),
  trophies: { get size() { return cups.filter((c) => c.taken).length; }, total: cups.length },
});

shell = createShell({
  C, wardrobe, sets, putAt, sfx: say, sting, driver,
  pace, setPicture: (m) => (localStorage.setItem('shire-city-picture', m), sessionStorage.removeItem(PACE), pace.setMode(m)),
  game, ui, map, state, camera, setMode, travelTo, pad, times: TIMES, cams: CAMS, setTime,
  // (the settings page: 0 lets it run, the others stop it there)
  getClock: () => (day.auto ? 0 : timeI + 1), setClock: (v) => (holdClock(v > 0), v && !state.indoor && setTime(v - 1)),
  getCam: () => camI, setCam: (i) => ((camI = i), (state.dist = CAMS[i][1])),
});
game.onEnter = () => setMode('walk');
game.onChapterPage = (i) => chapterPage(i);
game.onLeaveTour = () => setMode('walk');
setTime(2); // the title screen, over the city by night
await step('Hanging the pictures', 0.7);
repairAllNormals(scene);
await plainKits().catch((e) => console.warn(e)); // (without them everything is just drawn in full)
shutSheets();
slim(world);
onceAll([...Object.values(M), artKitMat('bay1'), artKitMat('chhatri')]);
C.B.update(camera.position.x, camera.position.z);
tick(0.016);
await finishLoading({ renderer, scene, camera, render: () => renderer.render(scene, camera) });
game.attach(createShoots({
  filmTo,
  C, ui, state, driver, player, camera, scene, renderer, world, projects: PROJECTS, sets, sfx: say, sting, fx, setSky, goSet, light: lightSet, getIn, getOut, putAt, leaveRoom,
  G: game.lend, spec: (id) => [...CARS, MOTO].find((q) => q.id === id), sun: () => sunDir, img: (n) => n,
  backdrop: (c) => state.indoor && (scene.background ||= new THREE.Color()).copy(c),
  openReal: (slug) => ui.openProject(slug),
}));
window.__shire = { ui }; // (how the rooms speak: src/rooms)
window.__city = { audio: audioDebug, nextStation, game, shell, player, moves, phys, dressed, streets, C, state, driver, map, scene, camera, renderer, ui, act, putAt, travelTo, tick, enterRoom, leaveRoom, getIn, getOut, floorAt, collide, ground, PLACES, STOPS, keys, setMode, cycleTime, time: (i) => ((day.auto = false), setTime(i)), day, runClock, skyAt, get near() { return near; } };
renderer.setAnimationLoop(frame);
hideLoader();
ui.ready();
