// The city's story as chapters: one for each part of the work, in the order it happened, each a handful of
// things to do there. The words about the work are the site's own (data.js); the rest is how to play.
import { CAREERS, OWNER, PROJECTS, AWARD_LIST, CAMPAIGNS } from '../data.js';

// making one of the campaigns (shoots/)
const make = (id, text) => ({ id: `make-${id}`, text, key: 'E', on: 'camp', camp: id });
const act = (re) => ({ on: 'act', test: (a) => re.test(`${a.verb || ''} ${a.label || ''}`), find: re });
export const CHAPTERS = [
  {
    id: 'arrive', at: 'hq', pool: 'plaza', name: 'Day one', badge: 'First steps', icon: 'gate', color: '#ff7eb0', when: 'The plaza',
    story: OWNER.tagline,
    tasks: [
      { id: 'sprint', text: 'Break into a sprint', key: 'Shift', on: 'sprint' },
      { id: 'roof', text: 'Climb a house to its roof', key: 'Space', on: 'roof' },
      { id: 'car', text: 'Get into any car', key: 'E', on: 'drive', find: 'car' },
      make('edition', 'Fill page one before the press rolls'),
    ],
  },
  {
    id: 'grofers', at: 'grofers', pool: 'grofers', name: 'The Grofers years', badge: 'Bazaar hand', icon: 'basket', color: '#ff9f3c', when: CAREERS.grofers.years,
    story: CAREERS.grofers.headline,
    tasks: [
      { id: 'read', text: 'Read the sign at the roundabout', key: 'E', ...act(/Read Grofers/) },
      { id: 'order', text: 'Deliver an order before the clock runs out', key: 'E', on: 'delivery', find: /order to deliver/ },
      make('diya', 'Make a campaign for the lane where the diyas come from'),
      { id: 'work', text: 'Study three campaigns from Grofers', on: 'work', n: 3 },
      { id: 'view', text: 'Sync the viewpoint', on: 'sync' },
    ],
  },
  {
    id: 'films', at: 'fun', pool: 'films', name: 'Films and play', badge: 'Projectionist', icon: 'reel', color: '#4fd1a5', when: 'The film quarter',
    story: 'place',
    tasks: [
      { id: 'clay', text: 'Shoot one frame of clay', key: 'E', ...act(/frame of clay/) },
      { id: 'corn', text: 'Grab popcorn for the screening', key: 'E', ...act(/popcorn/) },
      make('golden', 'Shoot a brand film before the sun goes'),
      make('frame', 'Make a second of stop motion'),
      { id: 'work', text: 'Study three films', on: 'work', n: 3 },
      { id: 'view', text: 'Sync the viewpoint', on: 'sync' },
    ],
  },
  {
    id: 'art', at: 'lab', pool: 'art', name: 'The art quarter', badge: 'Paint thrower', icon: 'brush', color: '#ff6f61', when: 'Personal work',
    story: 'place',
    tasks: [
      { id: 'paint', text: 'Throw paint at the wall', key: 'E', ...act(/Throw paint/) },
      make('wall', 'Paint the biggest wall in the city'),
      { id: 'work', text: 'Study three art projects', on: 'work', n: 3 },
      { id: 'view', text: 'Sync the viewpoint', on: 'sync' },
    ],
  },
  {
    id: 'social', at: 'social', pool: 'social', name: 'Social', badge: 'Main character', icon: 'wheel', color: '#ffd34d', when: 'By the carnival',
    story: 'place',
    tasks: [
      { id: 'wheel', text: 'Ride the big wheel', key: 'E', ...act(/big wheel/) },
      { id: 'balloon', text: 'Burst a balloon', key: 'E', ...act(/balloon/) },
      make('always', 'Run the social desk for a night'),
      { id: 'work', text: 'Study three social campaigns', on: 'work', n: 3 },
      { id: 'view', text: 'Sync the viewpoint', on: 'sync' },
    ],
  },
  {
    id: 'razorpay', at: 'pmm', pool: 'razorpay', name: 'The Razorpay years', badge: 'Sky decker', icon: 'tower', color: '#4d8bff', when: CAREERS.razorpay.years,
    story: CAREERS.razorpay.headline,
    tasks: [
      { id: 'read', text: 'Read the sign at the roundabout', key: 'E', ...act(/Read Razorpay/) },
      { id: 'launch', text: 'Take the lift to the Sky Deck and press launch', key: 'E', ...act(/launch button/), via: /lift up/ },
      { id: 'zip', text: 'Leave by the zip line', key: 'E', ...act(/zip line/), via: /lift up/ },
      make('thursday', 'Launch the thing nobody’s allowed to mention'),
      make('toss', 'Get an ad on air before the toss'),
      { id: 'work', text: 'Study four launches', on: 'work', n: 4 },
      { id: 'view', text: 'Sync the viewpoint', on: 'sync' },
    ],
  },
  {
    id: 'ai', at: 'ai', pool: 'ai', name: 'The AI lab', badge: 'Prompt runner', icon: 'chip', color: '#a56bff', when: 'The lab',
    story: 'place',
    tasks: [
      { id: 'lab', text: 'Go inside the lab', key: 'E', ...act(/Go into the AI Lab/) },
      { id: 'drone', text: 'Fly the drone', key: 'E', ...act(/the drone/) },
      make('prompt', 'Direct a film from inside the prompt'),
      { id: 'work', text: 'Study three AI projects', on: 'work', n: 3 },
      { id: 'view', text: 'Sync the viewpoint', on: 'sync' },
    ],
  },
  {
    id: 'mentorship', at: 'mentorship', pool: 'mentorship', name: 'Mentorship', badge: 'Front row', icon: 'mic', color: '#8bd15a', when: 'The amphitheatre',
    story: 'place',
    tasks: [
      { id: 'talk', text: 'Give a talk on the stage', key: 'E', ...act(/Give a talk/) },
      make('doors', 'Build a show by seven o’clock'),
      { id: 'work', text: 'Look up two sessions', on: 'work', n: 2 },
      { id: 'view', text: 'Sync the viewpoint', on: 'sync' },
    ],
  },
  {
    id: 'awards', at: 'awards', pool: 'awards', name: 'The awards', badge: 'Hall of Famer', icon: 'cup', color: '#ffcf4a', when: 'The Hall of Fame',
    story: `${AWARD_LIST[0].show} ${AWARD_LIST[0].year}: ${AWARD_LIST[0].title}, ${AWARD_LIST[0].category}.`,
    tasks: [
      { id: 'bow', text: 'Take a bow', key: 'E', ...act(/Take a bow/) },
      { id: 'hall', text: 'Go inside the Hall of Fame', key: 'E', ...act(/Hall of Fame/) },
      { id: 'trial', text: `Study ${PROJECTS.trial.title}`, on: 'work', only: 'trial' },
      { id: 'view', text: 'Sync the viewpoint', on: 'sync' },
    ],
  },
  {
    id: 'legend', at: 'hq', pool: 'plaza', name: 'The whole city', badge: 'City legend', icon: 'crown', color: '#ff4f9e', when: 'Everything, together',
    story: CAREERS.razorpay.story[0],
    tasks: [
      { id: 'all', text: 'Make all ten campaigns', on: 'camp', n: 10 },
      { id: 'medals', text: 'Win a medal in three races', on: 'medal', n: 3 },
      { id: 'ship', text: 'Carry one real brief through every team', on: 'ship', find: 'brief' },
      { id: 'hello', text: 'Write to Vibhor', key: 'E', on: 'act', test: (a) => a.kind === 'hire', find: /Write to Vibhor/ },
    ],
  },
];

// badges for the rest: what you do again and again
export const BADGES = [
  { id: 'reader', name: 'Well read', icon: 'book', color: '#ff9f3c', text: 'Study 10 projects', n: 10, of: (s) => s.work.length },
  { id: 'scholar', name: 'Knows the work', icon: 'stack', color: '#a56bff', text: 'Study 30 projects', n: 30, of: (s) => s.work.length },
  { id: 'spotter', name: 'Hoarding spotter', icon: 'eye', color: '#22d3e0', text: 'Pass 40 different hoardings', n: 40, of: (s) => s.spotted.length },
  { id: 'roofs', name: 'Eagle of Amer', icon: 'eagle', color: '#ffd34d', text: 'Sync every viewpoint', n: 9, of: (s) => s.synced.length },
  { id: 'racer', name: 'Street racer', icon: 'flag', color: '#ff4f9e', text: 'Win a medal in every race', n: 12, of: (s) => Object.values(s.races).filter((r) => r.medal >= 0).length },
  { id: 'gold', name: 'Rose gold', icon: 'medal', color: '#ffcf4a', text: 'Win five golds', n: 5, of: (s) => Object.values(s.races).filter((r) => r.medal === 2).length },
  { id: 'style', name: 'Sideways', icon: 'drift', color: '#ff7a3c', text: 'Bank 1,000 points in one go', n: 1000, of: (s) => s.bank },
  { id: 'kabadi', name: 'Kabadi king', icon: 'folder', color: '#ff9f3c', text: 'Break 200 things', n: 200, of: (s) => s.smashed || 0 },
  { id: 'rivals', name: 'Unbeaten', icon: 'crown', color: '#ff4f9e', text: 'Beat every rival', n: 9, of: (s) => Object.values(s.duels).filter((d) => d.won).length },
  { id: 'champion', name: 'Champion', icon: 'crown', color: '#ffb02e', text: 'Come first in six road races', n: 6, of: (s) => Object.values(s.cups || {}).filter((c) => c.place === 1).length },
  { id: 'camera', name: 'Good eye', icon: 'camera', color: '#22d3e0', text: 'Fill the shot list', n: 9, of: (s) => s.shots.length },
  { id: 'reel', name: 'Showreel', icon: 'reel', color: '#4fd1a5', text: 'Three stars on five campaigns', n: 5, of: (s) => Object.values(s.camps || {}).filter((c) => c.stars === 3).length },
  { id: 'studio', name: 'Shipped it', icon: 'folder', color: '#4d8bff', text: 'Ship every campaign', n: CAMPAIGNS.length, of: (s) => s.shipped },
];

export const LEVELS = ['Day one', 'Intern', 'Junior designer', 'Designer', 'Senior designer', 'Art director', 'Senior art director', 'Associate creative director', 'Creative director', 'City legend'];
export const levelNeed = (n) => 150 * (n - 1) * n;
export const levelOf = (xp) => {
  let n = 1;
  while (n < LEVELS.length && xp >= levelNeed(n + 1)) n++;
  return n;
};

// ---------- the emblems: a scalloped window of the old city, lit, with a sign in it ----------
const I = {
  gate: 'M6 20V11a6 6 0 0 1 12 0v9M3 20h18M12 5V3',
  basket: 'M4 10h16l-1.6 9H5.6zM8 10l3-6M16 10l-3-6M9.5 13v3M14.5 13v3',
  reel: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 7.5v2M12 14.500v2M7.5 12h2M14.5 12h2M12 20h9',
  brush: 'M19 4 10 13M8.5 13.500a3 3 0 0 1 2.5 2.800c0 2.5-3 3.7-7 3.7 1.5-1 1.5-2 1.7-3.5.2-1.8 1.3-3 2.8-3',
  wheel: 'M12 3.500a7 7 0 1 0 0 14a7 7 0 1 0 0-14M12 3.500v14M5 10.500h14M7 5.600l10 9.800M17 5.6 7 15.400M9 21l3-10.500L15 21',
  tower: 'M9 21V8l3-5 3 5v13M6 21h12M9 12h6M9 16h6',
  chip: 'M7 7h10v10H7zM10 10h4v4h-4zM9 7V4M15 7V4M9 20v-3M15 20v-3M7 9H4M7 15H4M20 9h-3M20 15h-3',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  cup: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H5c0 3 1 4 3 4.500M16 6h3c0 3-1 4-3 4.500M12 14v4M8.5 20h7M10 18h4',
  crown: 'M4 18 3 8l5 4 4-7 4 7 5-4-1 10zM5 21h14',
  book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  stack: 'M12 3 3 8l9 5 9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5',
  eye: 'M2.5 12S6 6 12 6s9.5 6 9.5 6S18 18 12 18s-9.5-6-9.5-6M12 9.500a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5',
  eagle: 'M2 8c4 0 7 1 10 5 3-4 6-5 10-5-2 5-5 7-8 7l-2 5-2-5c-3 0-6-2-8-7',
  flag: 'M5 21V4M5 5h13l-2.5 4L18 13H5',
  medal: 'M8 3l4 7 4-7M12 10a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 13v4',
  drift: 'M3 17c4 0 4-9 9-9s5 9 9 9M3 21c5 0 5-6 9-6',
  camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7',
  folder: 'M3 7a1.5 1.5 0 0 1 1.5-1.500H9l2 2h8.500A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.500h-15A1.5 1.5 0 0 1 3 18z',
};
export const iconPath = (k) => I[k];
const FRAME = 'M50 4c5 7 10 9 17 9 2 8 7 13 15 15 0 8 3 13 8 18v46c0 9-6 14-14 14H24c-8 0-14-5-14-14V46c5-5 8-10 8-18 8-2 13-7 15-15 7 0 12-2 17-9z';
export const emblem = (icon, color, on = true) => `<svg class="emblem${on ? ' is-on' : ''}" viewBox="0 0 100 110" style="--c:${color}" aria-hidden="true"><path class="em-a" d="${FRAME}"/><path class="em-b" d="${FRAME}" transform="translate(9 9.9) scale(.82)"/><g transform="translate(27 35) scale(1.920)"><path class="em-i" d="${I[icon]}"/></g></svg>`;
