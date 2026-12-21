// The island's mini activities: things to do with your hands between the billboards.
//
//   index.js   the framework: the passport (stamps, collections, records, rewards), the HUD,
//              cards, emotes (G), photo mode (P), the bell (B), touch buttons, and the runner
//              that keeps one mini game going at a time
//   fx.js      sparks, confetti, ripples, fireworks and pop-ups
//   night.js   dusk lamps, glowing billboards, fireflies, lanterns, fireworks, night secrets, rain
//   places.js  the jamun tree, the pond and coast, and the activity at each place
//   island.js  the bazaar and streets, the woods, kites, photo spots, the guestbook, time trials
//              and the day's event
//
// Everything plugs into the game through `kind: 'call'` interactables and a few hooks in main.js.
import * as THREE from 'three';
import { registerPose } from '../characters.js';
import { createFX } from './fx.js';
import { buildNight } from './night.js';
import { buildPlaces } from './places.js';
import { buildIsland } from './island.js';
import { buildHands } from './hands.js';
import { PINK } from '../lookmode.js';
import './activities.css';

const KEY = 'shire-play';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- poses the activities need ----------
registerPose('selfie', (p, { armR, armL, head, chest }, ph) => {
  armR.shoulder.rotation.set(-1.75, 0, 0.5);
  armR.elbow.rotation.x = -0.35;
  armL.shoulder.rotation.z = -0.25;
  armL.elbow.rotation.x = -0.4;
  head.rotation.set(-0.12, 0.35, Math.sin(ph * 2) * 0.08);
  chest.rotation.y = 0.1;
}, [0, 1.2]);
registerPose('rod', (p, { armR, armL, head }, ph) => {
  armR.shoulder.rotation.set(-0.95 + Math.sin(ph * 1.3) * 0.03, 0, -0.1);
  armR.elbow.rotation.x = -0.55;
  armL.shoulder.rotation.set(-0.8, 0, 0.25);
  armL.elbow.rotation.x = -0.9;
  head.rotation.x = 0.15;
}, [1.2, 1.2]);
registerPose('windup', (p, { armR, armL, chest, head }) => {
  armR.shoulder.rotation.set(0.6, 0, 0.9);
  armR.elbow.rotation.x = -0.6;
  armL.shoulder.rotation.set(-0.7, 0, -0.2);
  chest.rotation.y = 0.55;
  head.rotation.y = -0.35;
}, [0, 1.1]);
registerPose('fling', (p, { armR, armL, chest }) => {
  armR.shoulder.rotation.set(-1.3, 0, -0.35);
  armR.elbow.rotation.x = -0.1;
  armL.shoulder.rotation.set(0.3, 0, -0.2);
  chest.rotation.y = -0.4;
}, [0, 0.1]);
registerPose('lift', (p, { armR, armL, hips, head, legL, legR }, ph) => {
  const j = Math.max(0, Math.sin(ph * 4));
  armL.shoulder.rotation.set(0, 0, -2.95);
  armR.shoulder.rotation.set(0, 0, 2.95);
  armL.elbow.rotation.x = armR.elbow.rotation.x = -0.15;
  head.rotation.x = -0.35;
  hips.position.y = 0.95 + j * 0.06;
  legL.knee.rotation.x = legR.knee.rotation.x = (1 - j) * 0.15;
}, [1.0, 1.0]);
// both hands on the trunk, shoving in time
registerPose('push', (p, { armR, armL, chest, head, hips, legL, legR }, ph) => {
  const j = Math.max(0, Math.sin(ph * 9));
  armR.shoulder.rotation.set(-1.45 + j * 0.15, 0, -0.2);
  armL.shoulder.rotation.set(-1.45 + j * 0.15, 0, 0.2);
  armR.elbow.rotation.x = armL.elbow.rotation.x = -0.35 - j * 0.35;
  chest.rotation.x = 0.25 + j * 0.08;
  head.rotation.x = -0.1;
  hips.position.y = 0.93;
  legL.hip.rotation.x = -0.35;
  legL.knee.rotation.x = 0.45;
  legR.hip.rotation.x = 0.3;
}, [0.2, 0.2]);
// a hand out over the water, shaking out the feed
registerPose('sprinkle', (p, { armR, armL, chest, head }, ph) => {
  armR.shoulder.rotation.set(-1.15 + Math.sin(ph * 14) * 0.06, 0, -0.15 + Math.sin(ph * 7) * 0.12);
  armR.elbow.rotation.x = -0.25;
  armL.shoulder.rotation.set(-0.5, 0, 0.2);
  armL.elbow.rotation.x = -1.3;
  chest.rotation.x = 0.18;
  head.rotation.x = 0.35;
}, [0.2, 0.3]);
// leaning back, pulling the kite string in
registerPose('kitetug', (p, { armR, armL, chest, head, hips, legL, legR }, ph) => {
  const j = Math.max(0, Math.sin(ph * 7));
  armR.shoulder.rotation.set(-0.9 + j * 0.35, 0, -0.1);
  armL.shoulder.rotation.set(-0.7 + j * 0.3, 0, 0.15);
  armR.elbow.rotation.x = -0.9 - j * 0.4;
  armL.elbow.rotation.x = -1.0 - j * 0.4;
  chest.rotation.x = -0.18 - j * 0.06;
  head.rotation.x = -0.45;
  hips.position.y = 0.95;
  legL.hip.rotation.x = 0.35;
  legL.knee.rotation.x = 0.3;
}, [0.2, 0.2]);
// hands up under something, then letting it go
registerPose('release', (p, { armR, armL, head }, ph) => {
  armR.shoulder.rotation.set(-2.7, 0, -0.25);
  armL.shoulder.rotation.set(-2.7, 0, 0.25);
  armR.elbow.rotation.x = armL.elbow.rotation.x = -0.3;
  head.rotation.x = -0.5;
  void ph;
}, [0.25, 0.15]);
// handing something over
registerPose('handover', (p, { armR, armL, chest, head }) => {
  armR.shoulder.rotation.set(-1.25, 0, -0.1);
  armL.shoulder.rotation.set(-1.25, 0, 0.1);
  armR.elbow.rotation.x = armL.elbow.rotation.x = -0.2;
  chest.rotation.x = 0.2;
  head.rotation.x = 0.15;
}, [0.2, 0.2]);
registerPose('crouch', (p, { armR, armL, hips, legL, legR, chest, head }) => {
  hips.position.y = 0.62;
  legL.hip.rotation.x = legR.hip.rotation.x = -1.2;
  legL.knee.rotation.x = legR.knee.rotation.x = 2.0;
  chest.rotation.x = 0.45;
  head.rotation.x = 0.2;
  armR.shoulder.rotation.x = -0.9;
  armL.shoulder.rotation.x = -0.6;
}, [0.4, 0.4]);

// ---------- the passport's stamps ----------
const ALL_STAMPS = [
  // night
  ['lamps', '💡', 'Watched the lamps come on', 'Be out at dusk'],
  ['fireflies', '✨', 'Scattered the fireflies', 'Walk through them at night, by the pond or the woods'],
  ['lantern', '🏮', 'Released a lantern', 'At the jamun tree, after dark'],
  ['fireworks', '🎆', 'Fireworks for a shipped campaign', 'Ship a campaign at night'],
  ['moondoor', '🌙', 'Found the moonlit door', 'Only the moon shows where it is'],
  ['tiptoe', '🤫', 'Tiptoed past the sleeping T-rex', 'At night, walk (don’t run) close by'],
  ['nightlab', '🌌', 'Saw the Night Lab after dark', 'Visit the Lab at night'],
  ['rainbow', '🌈', 'Saw the rainbow', 'Wait out a drizzle'],
  // the tree, the pond and the coast
  ['shake', '🌳', 'Shook the jamun tree', 'Give the trunk a shake'],
  ['jamuns', '🫐', 'Caught 10 jamuns', 'Catch them as they fall'],
  ['timelapse', '⏩', 'Watched a day go by', 'Sit under the jamun tree'],
  ['skip', '🪨', 'Five skips on the pond', 'Skip a stone from the ghat'],
  ['feed', '🦆', 'Fed the koi and the ducks', 'Throw some feed from the ghat'],
  ['fish', '🎣', 'Caught a memento off the jetty', 'Fish from the end of the jetty'],
  ['lighthouse', '🗼', 'Climbed the lighthouse', 'Find the door at its foot'],
  ['beam', '🔦', 'Swept the lighthouse beam', 'Up top, after dark'],
  // places
  ['take', '🎬', 'Called action on set', 'The clapperboard in the Brand arena'],
  ['director', '🎥', 'Directed all three angles', 'Switch cameras during a take'],
  ['selfie', '🤳', 'Selfie on Beacon Hill', 'The selfie spot in the Social arena'],
  ['dance', '💃', 'Started the trend dance', 'Beacon Hill, by the reel studio'],
  ['launch', '🚀', 'Launched a rocket', 'The big red button on the Launch Field'],
  ['core', '🧠', 'Touched the AI core', 'Inside the AI Lab'],
  ['trophy', '🏆', 'Lifted the trophy', 'In the Hall of Fame foyer'],
  ['advice', '💬', 'Took a mentor’s advice', 'The advice board at Mentorship'],
  // streets and woods
  ['chai', '☕', 'Had a cutting chai', 'The chai stall in the bazaar'],
  ['bell', '🔔', 'Rang your way through a crowd', 'Press B near people'],
  ['delivery', '📦', 'Delivered a parcel in time', 'The parcel counter in the bazaar'],
  ['pigeons', '🕊️', 'Scattered the pigeons', 'Run at them'],
  ['rexrun', '🦖', 'Outran the T-rex', 'Get away from a chase'],
  ['rexfed', '🍇', 'Fed the T-rex a jamun', 'Carry a jamun into the woods'],
  ['tracks', '👣', 'Followed the dino footprints', 'They start near the warning sign'],
  ['kite', '🪁', 'Kept a kite up for 20 s', 'Kite Hill'],
  ['photo', '📸', 'Took a photo at a photo spot', 'Press P at a 📷 spot'],
  ['photos', '🖼️', 'Shot every photo spot', 'There are four'],
  ['guestbook', '✍️', 'Signed the guestbook', 'By the jamun tree'],
  ['trial', '⏱️', 'Set a time-trial record', 'The race signs at the tree'],
  ['daily', '📅', 'Joined the day’s event', 'Something different every day'],
  ['emote', '🕺', 'Struck a pose', 'Press G'],
  // hands: picking up, throwing, eating, people, bicycles, carts and gardens
  ['pick', '✋', 'Picked something up', 'Balls, pots, coconuts, crates… press E'],
  ['throw', '🤾', 'A 25 m throw', 'Hold R to wind up, let go to throw'],
  ['kick', '⚽', 'Kicked a ball', 'Run into one'],
  ['bonk', '🎯', 'Bonked someone', 'Throw something at a passer-by (sorry)'],
  ['catch', '🤾', 'Played catch', 'Throw a ball to someone, catch it three times'],
  ['smash', '🏺', 'Smashed a clay pot', 'Throw it hard'],
  ['highfive', '✋', 'Five high fives', 'Walk up to people, press E'],
  ['gift', '🎁', 'Gave someone a present', 'Hold something, walk up to them, press E'],
  ['flowers', '💐', 'Gave someone flowers', 'Grow them first'],
  ['honest', '🪙', 'Paid at a food cart', 'Take something, then pay at the cart'],
  ['thief', '🏃', 'Got away without paying', 'Outrun a cart vendor'],
  ['foodie', '😋', 'Tried five foods', 'Samosa, mango, banana, bhutta, jalebi, and what you grow'],
  ['chilli', '🌶️', 'Ate a green chilli', 'Grow one'],
  ['bin', '♻️', 'Binned your litter', 'Throw or drop it in a green bin'],
  ['threepointer', '🏀', 'A three-pointer into the bin', 'From over 4 m away'],
  ['slip', '🍌', 'Someone slipped on your peel', 'Leave a banana peel where people walk'],
  ['borrow', '🚲', 'Borrowed a stranger’s bicycle', 'Walk up to a cyclist, press E'],
  ['parked', '🔓', 'Rode off on a parked bicycle', 'Bike racks by the tree, bazaar, pond and hills'],
  ['weeds', '🌿', 'Pulled the weeds', 'The community gardens'],
  ['water', '💧', 'Watered a plot', 'Fetch the can from the tap'],
  ['gardener', '🧑‍🌾', 'Harvested something you grew', 'Weed, plant, water, wait'],
  ['market', '🧺', 'Sold your harvest', 'At any food cart'],
];
// picking things up, throwing, eating, bikes, carts and gardens are on the Pink City island (?look=pink) only;
// the earlier island at the plain address keeps the things to do it had before them
const HANDS_FROM = ALL_STAMPS.findIndex(([id]) => id === 'pick');
const STAMPS = PINK ? ALL_STAMPS : ALL_STAMPS.slice(0, HANDS_FROM);

// rewards: unlocked by stamps (or jamuns), worn from the passport
const REWARDS = [
  { id: 'safa', icon: '👳', name: 'Jaipur safa', need: { stamps: 5 }, slot: 'hat' },
  { id: 'shades', icon: '🕶️', name: 'Sunglasses', need: { stamps: 12 }, slot: 'face' },
  { id: 'jamunbike', icon: '🚲', name: 'Jamun-purple bike', need: { jamuns: 10 }, slot: 'bike', color: '#5b2a6e' },
  { id: 'goldbike', icon: '✨', name: 'Gold bike', need: { stamps: 20 }, slot: 'bike', color: '#d9a520' },
  { id: 'sparkle', icon: '🌟', name: 'Sparkle trail', need: { stamps: 30 }, slot: 'trail' },
];

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function createActivities(ctx) {
  const { state, player, ui, sfx, camera, renderer, canvas, outdoor, keys } = ctx;
  const saved = load();
  const S = {
    stamps: saved.stamps || {},
    jamuns: saved.jamuns || 0,
    jamunsCaught: saved.jamunsCaught || 0,
    likes: saved.likes || 0,
    best: saved.best || {},
    caught: saved.caught || [],
    wear: saved.wear || {},
    notes: saved.notes || [],
    shots: saved.shots || {},
    day: saved.day || null,
    coins: saved.coins ?? 100,
    ate: saved.ate || {},
    garden: saved.garden || {},
    hi5: saved.hi5 || 0,
    rally: saved.rally || 0,
  };
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch {
      // private mode: progress lasts for this visit
    }
  };

  // everything the activities add to the island lives here (skipped by the ground fit)
  const root = new THREE.Group();
  root.name = 'activities';
  outdoor.add(root);
  const fx = createFX(ctx.scene, { camera, LITE: ctx.LITE });

  // ---------- HUD: a strip at the top for timers, counters and power bars ----------
  const hudEl = document.createElement('div');
  hudEl.id = 'act-hud';
  document.body.appendChild(hudEl);
  const bigEl = document.createElement('div');
  bigEl.id = 'act-big';
  document.body.appendChild(bigEl);
  let hudOwner = null;
  const hud = {
    show(html, owner = 'x') {
      hudOwner = owner;
      hudEl.innerHTML = html;
      hudEl.classList.add('is-open');
    },
    hide(owner) {
      if (owner && owner !== hudOwner) return;
      hudOwner = null;
      hudEl.classList.remove('is-open');
    },
    // a big word in the middle of the screen: 3, 2, 1, ACTION!
    big(text, { color = '#ffffff', ms = 800 } = {}) {
      bigEl.textContent = text;
      bigEl.style.color = color;
      bigEl.classList.remove('is-on');
      void bigEl.offsetWidth;
      bigEl.classList.add('is-on');
      clearTimeout(bigEl._t);
      bigEl._t = setTimeout(() => bigEl.classList.remove('is-on'), ms);
    },
  };

  // ---------- a card: fishing catches, advice, the guestbook, the moonlit door ----------
  const cardEl = document.createElement('div');
  cardEl.id = 'act-card';
  cardEl.className = 'modal';
  cardEl.setAttribute('role', 'dialog');
  cardEl.innerHTML = '<div class="act-card__box"></div>';
  document.body.appendChild(cardEl);
  const cardBox = cardEl.firstChild;
  let cardClose = null;
  const card = {
    open(html, { onClick, onClose, color = '#3d7bff' } = {}) {
      cardBox.innerHTML = `<button class="close" data-x aria-label="Close">×</button>${html}`;
      cardBox.style.setProperty('--c', color);
      cardEl.classList.add('is-open');
      cardClose = onClose || null;
      cardBox.onclick = (e) => {
        if (e.target.closest('[data-x]')) return card.close();
        const b = e.target.closest('[data-a]');
        if (b && onClick) onClick(b.dataset.a, b, e);
      };
      sfx('open');
    },
    close() {
      if (!cardEl.classList.contains('is-open')) return;
      cardEl.classList.remove('is-open');
      sfx('close');
      const f = cardClose;
      cardClose = null;
      f?.();
    },
    isOpen: () => cardEl.classList.contains('is-open'),
    box: cardBox,
  };
  cardEl.addEventListener('click', (e) => {
    if (e.target === cardEl) card.close();
  });
  ui.addOverlay({ isOpen: card.isOpen, close: card.close });

  // ---------- stamps ----------
  const byId = Object.fromEntries(STAMPS.map(([id, icon, name, hint]) => [id, { id, icon, name, hint }]));
  const placeStamps = ctx.PLACES.map((p) => ({ id: 'place:' + p.id, icon: '📍', name: p.name, hint: 'Visit it', color: p.color }));
  for (const p of placeStamps) byId[p.id] = p;
  const total = STAMPS.length + placeStamps.length;
  const count = () => Object.keys(S.stamps).filter((k) => byId[k]).length;
  function has(id) {
    return !!S.stamps[id];
  }
  function stamp(id, { quiet = false } = {}) {
    const s = byId[id];
    if (!s || S.stamps[id]) return false;
    S.stamps[id] = Date.now();
    save();
    if (!quiet) {
      sfx('stamp');
      ui.toast(`<b>🛂 Passport stamp: ${s.icon} ${esc(s.name)}</b><br>${count()}/${total} stamps · open your Journal (<kbd>J</kbd>) → Passport`, 4200, { priority: 2, kind: 'reward' });
    }
    checkRewards();
    ui.refreshPassport();
    return true;
  }

  // ---------- rewards and what you're wearing ----------
  const unlocked = (r) => (r.need.stamps ? count() >= r.need.stamps : true) && (r.need.jamuns ? S.jamunsCaught >= r.need.jamuns : true);
  const announced = new Set(REWARDS.filter(unlocked).map((r) => r.id));
  function checkRewards() {
    for (const r of REWARDS) {
      if (announced.has(r.id) || !unlocked(r)) continue;
      announced.add(r.id);
      setTimeout(() => {
        sfx('trophy');
        ui.toast(`<b>🎁 Unlocked: ${r.icon} ${esc(r.name)}</b><br>Wear it from your passport (Journal → Passport).`, 5500, { priority: 2, kind: 'reward' });
      }, 4400);
    }
  }
  const wearables = buildWearables(player);
  function applyWear() {
    wearables.safa.visible = S.wear.hat === 'safa';
    wearables.shades.visible = S.wear.face === 'shades';
    const bike = REWARDS.find((r) => r.id === S.wear.bike);
    ctx.ride && recolourBike(ctx.ride.bike, bike?.color || null);
  }
  function toggleWear(id) {
    const r = REWARDS.find((x) => x.id === id);
    if (!r || !unlocked(r)) return;
    S.wear[r.slot] = S.wear[r.slot] === id ? null : id;
    save();
    applyWear();
    sfx('pop');
    ui.refreshPassport();
  }
  applyWear();

  // ---------- the passport page in the Journal ----------
  const fmt = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : `${s.toFixed(1)} s`);
  const extras = []; // modules add rows: () => html
  const handlers = {}; // passport buttons: data-pp="name:arg"
  const TRIALS = {}; // record names
  ui.setPassport({
    n: count,
    total: () => total,
    html() {
      const tile = (s) => {
        const got = has(s.id);
        return `<li class="pp-stamp${got ? ' is-got' : ''}" style="--c:${s.color || '#3d7bff'}" title="${esc(got ? s.name : s.hint)}"><i>${got ? s.icon : '?'}</i><span>${esc(got ? s.name : s.hint)}</span></li>`;
      };
      const best = Object.entries(S.best);
      return `
        <p class="jnote">Stamps for things you do on the island. They unlock things to wear.</p>
        <div class="pp-counters">
          <span><b>${count()}</b>/${total} stamps</span>
          <span>🫐 <b>${S.jamuns}</b> jamuns</span>
          <span>♥ <b>${S.likes.toLocaleString('en-IN')}</b> likes</span>
          <span>🎣 <b>${S.caught.length}</b> caught</span>
        </div>
        ${extras.map((f) => f()).join('')}
        <h4 class="jh">Rewards</h4>
        <ul class="pp-rewards">${REWARDS.map((r) => {
          const on = unlocked(r);
          const worn = S.wear[r.slot] === r.id;
          const need = r.need.stamps ? `${r.need.stamps} stamps` : `${r.need.jamuns} jamuns caught`;
          return `<li><button data-pp="wear:${r.id}" class="pp-reward${on ? ' is-on' : ''}${worn ? ' is-worn' : ''}" ${on ? '' : 'disabled'}><i>${r.icon}</i><b>${esc(r.name)}</b><em>${on ? (worn ? 'Wearing · tap to take off' : 'Tap to wear') : `Unlocks at ${need}`}</em></button></li>`;
        }).join('')}</ul>
        ${best.length ? `<h4 class="jh">Records</h4><ul class="pp-records">${best.map(([k, v]) => `<li><span>${esc(TRIALS[k] || k)}</span><b>${fmt(v)}</b></li>`).join('')}</ul>` : ''}
        <h4 class="jh">Places <em>${placeStamps.filter((s) => has(s.id)).length}/${placeStamps.length}</em></h4>
        <ul class="pp-grid">${placeStamps.map(tile).join('')}</ul>
        <h4 class="jh">Things to do <em>${STAMPS.filter(([id]) => has(id)).length}/${STAMPS.length}</em></h4>
        <ul class="pp-grid">${STAMPS.map(([id]) => tile(byId[id])).join('')}</ul>
        ${S.caught.length ? `<h4 class="jh">Caught off the jetty</h4><ul class="pp-caught">${S.caught.map((slug) => `<li><button data-pp="open:${esc(slug)}">${esc(ctx.PROJECTS[slug]?.title || slug)}</button></li>`).join('')}</ul>` : ''}`;
    },
    click(el) {
      const [what, arg] = el.dataset.pp.split(':');
      if (what === 'wear') toggleWear(arg);
      else if (what === 'open') ui.openProject(arg);
      else handlers[what]?.(arg);
    },
  });
  // ---------- interactables that come and go ----------
  const dyn = []; // interactables that come and go (their when() decides)
  function reg(item, list = ctx.village.interactables) {
    item.kind ||= 'call';
    item._list = list;
    if (!item.when) list.push(item);
    else dyn.push(item);
    return item;
  }
  function syncDyn() {
    for (const it of dyn) {
      const on = !!it.when();
      const i = it._list.indexOf(it);
      if (on && i < 0) it._list.push(it);
      else if (!on && i >= 0) it._list.splice(i, 1);
    }
  }

  // ---------- one mini game at a time ----------
  let current = null;
  function run(act) {
    if (current) end();
    current = act;
    act.start?.();
    return act;
  }
  function end(reason) {
    const a = current;
    if (!a) return;
    current = null;
    a.end?.(reason);
  }

  // ---------- quick poses for the player ----------
  let poseUntil = 0;
  let poseName = null;
  // `then`: [name, secs] to move on to when this one's done (a shove, then a cheer)
  let poseNext = null;
  function pose(name, secs = 3, then = null) {
    if (state.seat) return;
    state.forcePose = name;
    poseName = name;
    poseUntil = secs === Infinity ? Infinity : ctx.elapsed() + secs;
    poseNext = then;
  }
  function unpose() {
    if (state.forcePose === poseName && !state.seat) state.forcePose = null;
    poseName = null;
    poseUntil = 0;
    poseNext = null;
  }
  // a prop in the right hand (a phone, a rod, a stone)
  let handProp = null;
  function hold(obj) {
    drop();
    if (!obj) return;
    handProp = obj;
    player.parts.armR.elbow.add(obj);
  }
  function drop() {
    handProp?.parent?.remove(handProp);
    handProp = null;
  }

  // a held key set of our own, for activities that read held keys while the game's own are paused
  const held = new Set();
  window.addEventListener('keydown', (e) => held.add(e.key.toLowerCase()));
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  // ---------- the shared API the modules get ----------
  const A = {
    ...ctx, THREE, root, fx, hud, card, stamp, has, save, S, reg, dyn, run, end, pose, unpose, hold, drop, held, esc, fmt, PROPS,
    extras, handlers, TRIALS,
    current: () => current,
    now: () => ctx.elapsed(),
    isNight: () => ctx.dayNight.state.night > 0.55,
    outside: () => !state.indoor && state.mode === 'walk',
    near: (x, z, r) => Math.hypot(state.pos.x - x, state.pos.z - z) < r,
    moving: () => state.speed > 1.2 || ctx.ride.active,
    best(id, secs) {
      if (S.best[id] && S.best[id] <= secs) return false;
      S.best[id] = +secs.toFixed(2);
      save();
      stamp('trial');
      ui.refreshPassport();
      return true;
    },
    // a soft beam of light marking a destination, like the quest beacon
    beacon(color = '#ffd84a') {
      const g = new THREE.Group();
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 0.9, 60, 20, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
      );
      m.position.y = 30;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.0, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      g.add(m, ring);
      g.visible = false;
      root.add(g);
      return g;
    },
  };

  // ---------- emotes (G) ----------
  const EMOTES = [
    ['cheer', '🙌', 'Cheer'],
    ['point', '👉', 'Point'],
    ['think', '🤔', 'Think'],
    ['coffee', '☕', 'Coffee'],
    ['phone', '📱', 'Phone'],
    ['dance', '💃', 'Dance'],
  ];
  const wheel = document.createElement('div');
  wheel.id = 'emote-wheel';
  wheel.innerHTML = `<div class="ew">${EMOTES.map(([id, icon, name], k) => `<button data-emote="${id}" style="--k:${k}"><i>${icon}</i><span>${name}</span><kbd>${k + 1}</kbd></button>`).join('')}<p>Pick a move · <kbd>G</kbd> to close</p></div>`;
  document.body.appendChild(wheel);
  const wheelOpen = () => wheel.classList.contains('is-open');
  function toggleWheel(force) {
    const open = force ?? !wheelOpen();
    wheel.classList.toggle('is-open', open);
    if (open) {
      sfx('open');
      // the key press that opened it is still on its way to the listener below: don't let it close it again
      openedAt = performance.now();
    }
  }
  let openedAt = 0;
  wheel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-emote]');
    if (b) emote(b.dataset.emote);
    else if (e.target === wheel) toggleWheel(false);
  });
  ui.addOverlay({ isOpen: wheelOpen, close: () => toggleWheel(false) });
  window.addEventListener('keydown', (e) => {
    if (!wheelOpen() || e.timeStamp <= openedAt) return;
    const k = e.key.toLowerCase();
    if (/^[1-6]$/.test(k)) emote(EMOTES[Number(k) - 1][0]);
    else if (k === 'g') toggleWheel(false);
  });
  function emote(id) {
    toggleWheel(false);
    if (ctx.ride.active) return ui.toast('<b>Hands on the handlebars.</b> Get off the bike to strike a pose.', 2200, { quiet: true });
    state.speed = 0;
    pose(id, id === 'dance' ? 8 : 4);
    sfx(id === 'dance' ? 'pop' : id === 'cheer' ? 'cheer' : id === 'coffee' ? 'sip' : 'pop');
    if (id === 'phone') hold(propPhone());
    else if (id === 'coffee') hold(propCup());
    else drop();
    // people nearby notice
    for (const n of state.indoor ? state.indoor.npcs : ctx.village.npcs) if (n.d < 7 && !n.p.react && Math.random() < 0.7) n.p.react = { type: 'wave', t0: ctx.elapsed() + Math.random() * 0.4 };
    stamp('emote');
    A.onEmote?.(id);
  }
  A.emote = emote;

  // ---------- photo mode (P) ----------
  const FILTERS = [
    ['Natural', ''],
    ['Golden', 'sepia(.25) saturate(1.3) contrast(1.05) brightness(1.05)'],
    ['Film', 'contrast(1.12) saturate(.85) sepia(.12) brightness(.98)'],
    ['Vivid', 'saturate(1.55) contrast(1.08)'],
    ['Mono', 'grayscale(1) contrast(1.15)'],
  ];
  const photo = { on: false, filter: 0, frame: true, snap: false };
  const bar = document.createElement('div');
  bar.id = 'photo-bar';
  bar.innerHTML = `
    <div class="pb-frame"></div>
    <div class="pb-row">
      <button data-p="filter" title="Filter (F)">◐ <span>Natural</span></button>
      <button data-p="frame" title="Frame (V)">▢ Frame</button>
      <button data-p="snap" class="pb-snap" title="Take the photo (Space)" aria-label="Take the photo"></button>
      <button data-p="pose" title="Pose (G)">🙂 Pose</button>
      <button data-p="exit" title="Leave photo mode (P)">✕ Done</button>
    </div>
    <p class="pb-tip">Drag to frame the shot · scroll to zoom · <kbd>Space</kbd> snap · <kbd>F</kbd> filter · <kbd>G</kbd> pose</p>`;
  document.body.appendChild(bar);
  const flash = document.createElement('div');
  flash.id = 'photo-flash';
  document.body.appendChild(flash);
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const k = b.dataset.p;
    if (k === 'filter') cycleFilter();
    else if (k === 'frame') toggleFrame();
    else if (k === 'snap') photo.snap = true;
    else if (k === 'pose') toggleWheel(true);
    else if (k === 'exit') togglePhoto(false);
  });
  function cycleFilter() {
    photo.filter = (photo.filter + 1) % FILTERS.length;
    canvas.style.filter = FILTERS[photo.filter][1];
    bar.querySelector('[data-p="filter"] span').textContent = FILTERS[photo.filter][0];
    sfx('click');
  }
  function toggleFrame() {
    photo.frame = !photo.frame;
    bar.classList.toggle('no-frame', !photo.frame);
    sfx('click');
  }
  function togglePhoto(force) {
    const on = force ?? !photo.on;
    if (on === photo.on) return;
    if (on && (state.mode !== 'walk' || ui.modalOpen())) return;
    photo.on = on;
    document.body.classList.toggle('photo-mode', on);
    canvas.style.filter = on ? FILTERS[photo.filter][1] : '';
    sfx(on ? 'open' : 'close');
    if (on) {
      photo.prevDist = state.dist;
      ui.toast('<b>📸 Photo mode.</b> Frame your shot and press <kbd>Space</kbd>.', 2600, { quiet: true });
    }
    A.onPhoto?.(on);
  }
  A.photo = photo;
  A.togglePhoto = togglePhoto;
  function placeName() {
    if (state.indoor) return ctx.PLACES.find((p) => p.id === state.indoor.id)?.name || 'Vibhor’s Island';
    let best = null;
    let bd = 60;
    for (const p of ctx.PLACES) {
      const d = Math.hypot(state.pos.x - p.x, state.pos.z - p.z);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best ? best.name : 'Vibhor’s Island';
  }
  function capture() {
    // called straight after the frame was drawn, so the canvas still holds it
    const src = renderer.domElement;
    const W = src.width;
    const H = src.height;
    const c = document.createElement('canvas');
    const out = Math.min(1, 2400 / W);
    c.width = Math.round(W * out);
    c.height = Math.round(H * out);
    const g = c.getContext('2d');
    g.filter = FILTERS[photo.filter][1] || 'none';
    g.drawImage(src, 0, 0, c.width, c.height);
    g.filter = 'none';
    if (photo.frame) {
      const m = Math.round(c.width * 0.022);
      const foot = Math.round(c.width * 0.06);
      const f = document.createElement('canvas');
      f.width = c.width + m * 2;
      f.height = c.height + m + foot;
      const fg = f.getContext('2d');
      fg.fillStyle = '#fbfaf6';
      fg.fillRect(0, 0, f.width, f.height);
      fg.drawImage(c, m, m);
      fg.fillStyle = '#16191c';
      fg.font = `700 ${Math.round(foot * 0.34)}px "Bricolage Grotesque", Inter, sans-serif`;
      fg.textBaseline = 'middle';
      fg.fillText(placeName(), m, c.height + m + foot / 2);
      fg.font = `500 ${Math.round(foot * 0.24)}px Inter, sans-serif`;
      fg.fillStyle = '#6b7280';
      fg.textAlign = 'right';
      fg.fillText(`Vibhor’s Island · ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`, f.width - m, c.height + m + foot / 2);
      return f;
    }
    return c;
  }
  function snap() {
    let out;
    try {
      out = capture();
    } catch {
      return ui.toast('<b>The photo didn’t come out.</b> Try again.', 2000);
    }
    sfx('shutter');
    flash.classList.remove('is-on');
    void flash.offsetWidth;
    flash.classList.add('is-on');
    out.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vibhors-island-${placeName().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now() % 100000}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      ui.toast(`<b>📸 Saved.</b> <img class="pb-thumb" src="${url}" alt=""> Check your downloads.`, 3200, { quiet: true });
    }, 'image/jpeg', 0.92);
    A.onSnap?.();
  }

  // ---------- the bell (B): people step aside, pigeons scatter ----------
  function bell() {
    sfx('bell', { gap: 0.4 });
    const t = ctx.elapsed();
    let moved = 0;
    const fwdX = Math.sin(state.heading);
    const fwdZ = Math.cos(state.heading);
    const v = new THREE.Vector3();
    for (const n of state.indoor ? [] : ctx.village.npcs) {
      // riders stay on their bikes; they ring back instead
      if (!n.p.root.visible || n.d > 10) continue;
      if (n.rider) {
        if (n.d < 8 && Math.random() < 0.5) setTimeout(() => sfx('bell', { gap: 1 }), 350);
        continue;
      }
      n.p.root.getWorldPosition(v);
      const dx = v.x - state.pos.x;
      const dz = v.z - state.pos.z;
      if (dx * fwdX + dz * fwdZ < -1) continue; // behind you
      // step to whichever side they're already on, in their own frame
      const side = dx * fwdZ - dz * fwdX > 0 ? 1 : -1;
      const q = new THREE.Quaternion();
      n.p.root.getWorldQuaternion(q);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
      const want = new THREE.Vector3(fwdZ * side, 0, -fwdX * side);
      n.p.aside = { t0: t, until: t + 3.2, dir: Math.sign(right.dot(want)) || 1 };
      if (!n.p.react) n.p.react = { type: 'wave', t0: t };
      moved++;
    }
    if (moved >= 2) stamp('bell');
    A.onBell?.();
  }
  A.bell = bell;

  let placeTouch = null;
  // ---------- touch: a pose button and a camera button ----------
  if (ctx.isTouch) {
    const tb = document.getElementById('touchbar');
    for (const [id, label, fn] of [
      ['tb-emote', '🙂', () => toggleWheel()],
      ['tb-photo', '📸', () => togglePhoto()],
      ['tb-ring', '🔔', () => bell()],
    ]) {
      const b = document.createElement('button');
      b.id = id;
      b.className = 'tb tb--act';
      b.textContent = label;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
      tb.appendChild(b);
    }
    document.getElementById('tb-bell')?.addEventListener('pointerdown', () => A.onBell?.());
    // stack the extra buttons above whatever sits lowest on the right: the use / jump buttons or the minimap
    const place = () => {
      const bar = tb.getBoundingClientRect();
      const mm = document.getElementById('minimap');
      const mr = mm && getComputedStyle(mm).display !== 'none' && mm.offsetWidth ? mm.getBoundingClientRect() : null;
      const top = Math.min(bar.top, mr && mr.right > innerWidth - 160 ? mr.top : Infinity);
      const right = innerWidth - bar.right;
      let k = 0;
      ['tb-ring', 'tb-photo', 'tb-emote', 'tb-drop', 'tb-throw'].forEach((id) => {
        const b = document.getElementById(id);
        if (!b || b.style.display === 'none') return;
        b.style.right = `${right}px`;
        b.style.bottom = `${innerHeight - top + 10 + k * (b.offsetHeight + 8)}px`;
        k++;
      });
    };
    placeTouch = place;
    addEventListener('resize', () => setTimeout(place, 300));
    setTimeout(place, 500);
    setInterval(place, 2000); // the HUD moves as drawers open and close
  }

  // ---------- the modules ----------
  A.paintBike = (color) => (color ? recolourBike(ctx.ride.bike, color) : applyWear());
  A.placeTouch = () => placeTouch?.();
  const mods = [buildNight(A), buildPlaces(A), buildIsland(A), ...(PINK ? [buildHands(A)] : [])];

  // ---------- hooks for main.js ----------
  function onKey(k) {
    if (photo.on) {
      if (k === ' ') photo.snap = true;
      else if (k === 'f') cycleFilter();
      else if (k === 'v') toggleFrame();
      else if (k === 'g') toggleWheel(true);
      else if (k === 'p' || k === 'escape') togglePhoto(false);
      else return false;
      return true;
    }
    if (current?.onKey && current.onKey(k)) return true;
    for (const m of mods) if (m.onKey?.(k)) return true;
    if (k === 'g' && state.mode === 'walk') {
      toggleWheel();
      return true;
    }
    if (k === 'p' && state.mode === 'walk') {
      togglePhoto();
      return true;
    }
    if (k === 'b' && state.mode === 'walk') {
      bell();
      return true;
    }
    return false;
  }
  // the Use button on phones, before the game's own use
  function onUse() {
    if (current?.onKey) return current.onKey('e');
    for (const m of mods) if (m.onUse?.()) return true;
    return false;
  }

  let syncT = 0;
  let lastPlace = null;
  function update(t, dt) {
    // a passing camera shot (not a mini-game's own) lets go as soon as you walk off
    if (state.camShot?.auto && state.speed > 1.5) state.camShot = null;
    fx.update(dt);
    if ((syncT -= dt) <= 0) {
      syncT = 0.2;
      syncDyn();
      // a stamp for every place you reach
      const id = state.indoor ? state.indoor.id : nearestPlaceId();
      if (id && id !== lastPlace) stamp('place:' + id, { quiet: has('place:' + id) || !ctx.ready() });
      lastPlace = id;
    }
    if (poseUntil && t > poseUntil) {
      const next = poseNext;
      if (next && state.forcePose === poseName && state.speed < 1) pose(next[0], next[1]);
      else unpose();
    }
    // moving off cancels a pose (and anything held for it)
    if (poseName && state.speed > 1.2) {
      unpose();
      drop();
    }
    if (current?.update) current.update(t, dt);
    for (const m of mods) m.update?.(t, dt);
    // the sparkle trail cosmetic: a few gold sparks behind you while you move
    if (S.wear.trail === 'sparkle' && !state.indoor && state.speed > 1.5) {
      trailAcc += dt * Math.min(40, 10 + state.speed * 3);
      const p = state.pos;
      while (trailAcc >= 1) {
        trailAcc -= 1;
        fx.spark(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.2 + Math.random() * 1.1, p.z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 0.6,
          { color: Math.random() < 0.5 ? '#ffd84a' : '#fff3b0', s: 0.22, t: 0.9, g: 1.2, d: 1.5 });
      }
    }
  }
  let trailAcc = 0;
  function nearestPlaceId() {
    for (const p of ctx.PLACES) if (Math.hypot(state.pos.x - p.x, state.pos.z - p.z) < p.reach * 0.6) return p.id;
    return null;
  }
  function afterRender() {
    if (photo.snap) {
      photo.snap = false;
      snap();
    }
    for (const m of mods) m.afterRender?.();
  }

  const api = {
    onKey, onUse, update, afterRender, bell, stamp, emote,
    get rain() {
      return A.rain || 0;
    },
    get photo() {
      return photo.on;
    },
    get busy() {
      return !!current;
    },
    S, A,
  };
  return api;
}

// ---------- props and wearables ----------
function propPhone() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.012), new THREE.MeshStandardMaterial({ color: '#1c1f26', roughness: 0.3, metalness: 0.4 }));
  m.position.set(0, -0.33, 0.04);
  return m;
}
function propCup() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.09, 12), new THREE.MeshStandardMaterial({ color: '#f4efe7', roughness: 0.6 })));
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), new THREE.MeshStandardMaterial({ color: '#b07a45', roughness: 0.3 }));
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 0.04;
  g.add(tea);
  g.position.set(0, -0.35, 0.06);
  return g;
}
export const PROPS = { propPhone, propCup };

function buildWearables(player) {
  const head = player.parts.head;
  // a Jaipur safa: wound turban in saffron and pink, with a tail at the back
  const safa = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: '#ff8a1f', roughness: 0.75 });
  const cloth2 = new THREE.MeshStandardMaterial({ color: '#e8457a', roughness: 0.75 });
  for (let k = 0; k < 4; k++) {
    const r = 0.112 - k * 0.011;
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(r, 0.032, 8, 24), k % 2 ? cloth2 : cloth);
    wrap.rotation.x = Math.PI / 2 + (k % 2 ? 0.12 : -0.12);
    wrap.position.y = 0.112 + k * 0.032;
    safa.add(wrap);
  }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
  crown.position.y = 0.2;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.015), cloth2);
  tail.position.set(0, 0.04, -0.12);
  tail.rotation.x = 0.25;
  safa.add(crown, tail);
  safa.visible = false;
  head.add(safa);
  // sunglasses
  const shades = new THREE.Group();
  const lens = new THREE.MeshStandardMaterial({ color: '#0b0d12', roughness: 0.1, metalness: 0.6 });
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.008), lens);
    l.position.set(sx * 0.037, 0.016, 0.122); // over the eyes (charbody puts them at ±0.037, 0.016)
    shades.add(l);
  }
  shades.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.006, 0.006), lens).translateY(0.028).translateZ(0.122));
  shades.visible = false;
  head.add(shades);
  return { safa, shades };
}
const bikePaint = new WeakMap();
function recolourBike(bike, color) {
  if (!bike) return;
  bike.traverse((o) => {
    if (!o.isMesh) return;
    if (!bikePaint.has(o)) {
      const m = o.material;
      const isFrame = m && m.color && m.color.getHexString() === '2f6bff';
      bikePaint.set(o, isFrame ? { orig: m, mine: m.clone() } : null);
    }
    const p = bikePaint.get(o);
    if (!p) return;
    if (color) {
      p.mine.color.set(color);
      o.material = p.mine;
    } else o.material = p.orig;
  });
}
