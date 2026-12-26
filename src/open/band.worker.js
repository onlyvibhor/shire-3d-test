// makes the instruments away from the game's own thread
import { JOBS, bake } from './instruments.js';
let i = 0;
(function next() {
  if (i >= JOBS.length) return void self.close();
  const job = JOBS[i++];
  const ch = bake(job);
  self.postMessage([job, ch], ch.map((c) => c.buffer));
  setTimeout(next, 0);
})();
