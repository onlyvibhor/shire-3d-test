// The designer you play: one face, a few things to wear. `player` stays the same object for everybody who
// holds on to it; what's inside it changes with the clothes.
import { makePerson } from '../characters.js';

const FACE = { seed: 0.31, fem: false, skin: '#a8754f', hair: '#141010', hairStyle: 'quiff', beard: true, watch: true, accessory: 'none', noBag: true, scale: 1.02 };
export const WEAR = [
  { name: 'Linen shirt', sw: ['#efe7d6', '#363b46'], look: { style: 'linen', top: '#efe7d6', outer: null, pants: '#363b46', shoes: '#f4f4f2', sleeves: 'rolled' } },
  { name: 'Pink overshirt', sw: ['#e2557f', '#2b2f36'], look: { style: 'overshirt', top: '#fff4e6', outer: '#e2557f', pants: '#2b2f36', shoes: '#f4f4f2' } },
  { name: 'Marigold hoodie', sw: ['#ffae2b', '#2a3350'], look: { style: 'hoodie', top: '#ffffff', outer: '#ffae2b', pants: '#2a3350', shoes: '#ffffff' } },
  { name: 'Indigo kurta', sw: ['#2f4f8b', '#f1ece2'], look: { style: 'kurta', top: '#2f4f8b', outer: '#2f4f8b', pants: '#f1ece2', shoes: '#6b4a2f' } },
  { name: 'Pitch-day blazer', sw: ['#1f2a44', '#c2a27c'], look: { style: 'blazer', top: '#f5f2ec', outer: '#1f2a44', pants: '#c2a27c', shoes: '#3a2418' } },
  { name: 'Teal tee', sw: ['#16a39a', '#c9b99a'], look: { style: 'streetwear', top: '#16a39a', outer: null, pants: '#c9b99a', shoes: '#ffffff' } },
];

export function createYou(world, at = 0) {
  const make = (i) => makePerson({ ...FACE, ...WEAR[i].look });
  let i = WEAR[at] ? at : 0;
  let now = make(i);
  let own = new Set(now.parts.armR.elbow.children);
  world.add(now.root);
  const you = new Proxy({}, {
    get: (_, k) => now[k],
    set: (_, k, v) => ((now[k] = v), true),
    has: (_, k) => k in now,
  });
  function wear(n) {
    if (n === i || !WEAR[n]) return;
    const was = now;
    i = n;
    now = make(n);
    const mine = new Set(now.parts.armR.elbow.children);
    now.root.position.copy(was.root.position);
    now.root.rotation.copy(was.root.rotation);
    now.root.visible = was.root.visible;
    // (whatever's in your hand stays there)
    for (const o of [...was.parts.armR.elbow.children]) if (!own.has(o)) now.parts.armR.elbow.add(o);
    own = mine;
    was.root.removeFromParent();
    world.add(now.root);
  }
  return { you, wear, get worn() { return i; } };
}
