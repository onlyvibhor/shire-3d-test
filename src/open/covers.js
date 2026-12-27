// The pictures of the campaigns: each one taken in the game, while making it (public/shots).
import { golden } from './shoots/golden.js';
import { edition } from './shoots/edition.js';
import { prompt } from './shoots/prompt.js';
import { always } from './shoots/always.js';
import { doors } from './shoots/doors.js';
import { toss } from './shoots/toss.js';
import { frame } from './shoots/frame.js';
import { wall } from './shoots/wall.js';
import { thursday } from './shoots/thursday.js';
import { diya } from './shoots/diya.js';

// in the order a career meets them
export const MISSIONS = [edition, diya, golden, frame, wall, always, thursday, toss, prompt, doors];
// the ones the loading screen shows (index.html), and for how long each
export const SHOW = ['golden', 'doors', 'prompt', 'edition'];
export const cover = (id, small) => `shots/${id}${small ? '-s' : ''}.webp`;
