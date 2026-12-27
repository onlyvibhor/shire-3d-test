// Keeps the game running evenly on whatever computer it's on: it times the frames, and when they come too
// slowly it draws a little less sharply. If that makes no difference (the screen is slow, or the browser is
// saving power, not the graphics card) it puts the sharpness back and leaves it alone.
const STEPS = [
  { sharp: 1, shade: 2, reach: 1 },
  { sharp: 0.9, shade: 3, reach: 0.9 },
  { sharp: 0.8, shade: 4, reach: 0.8 },
  { sharp: 0.66, shade: 5, reach: 0.7 },
];
const SLOW = 1 / 48; // a frame longer than this is slow
const WINDOW = 90; // frames in one look
const CALM = 25; // seconds of easy running before trying a step back up

// mode: 0 looks after itself, 1 always as sharp as it gets, 2 always as light as it gets
export function createPace({ apply, start = 0, mode = 0, save = () => {} }) {
  const FIXED = [null, 0, STEPS.length - 1];
  let level = FIXED[mode] ?? Math.max(0, Math.min(STEPS.length - 1, start | 0));
  let mean = 0; // seconds a frame, lately
  let times = [];
  let slowLooks = 0;
  let calm = 0;
  let trial = null; // { from, was }: a change being judged
  let wait = 0; // seconds to leave things alone
  let ups = 0;
  let fails = 0;
  let long = 0;
  let stuck = false;
  const set = (n) => {
    level = n;
    times = [];
    slowLooks = 0;
    calm = 0;
    apply(STEPS[n], n);
  };
  if (level) apply(STEPS[level], level);
  return {
    get level() { return level; },
    get step() { return STEPS[level]; },
    get mode() { return mode; },
    get fps() { return mean ? Math.round(1 / mean) : 0; },
    setMode(m) {
      mode = m;
      trial = null;
      stuck = false;
      ups = fails = 0;
      if (level !== (FIXED[m] ?? 0)) set(FIXED[m] ?? 0);
    },
    // something big just happened (a door, a journey, a hidden tab): don't judge by it
    skip(s = 2) {
      wait = Math.max(wait, s);
      times = [];
    },
    frame(dt) {
      if (dt > 0.4 && ++long < 4) return this.skip(0.3); // (the tab was away; one after another, it's really that slow)
      if (dt <= 0.4) long = 0;
      if (wait > 0) return void (wait -= dt);
      mean += (dt - (mean || dt)) * 0.03 + (mean ? 0 : dt);
      if (mode) return;
      times.push(dt);
      if (times.length < WINDOW && times.reduce((a, b) => a + b, 0) < 3) return;
      const typical = times.sort((a, b) => a - b)[times.length >> 1];
      const span = times.reduce((a, b) => a + b, 0);
      times = [];
      if (trial) {
        const { from, was } = trial;
        // (screens go in beats: one step can look like nothing where two reach the next beat)
        if (level > from && typical > was * 0.93 && level - from < 3 && level < STEPS.length - 1) {
          set(level + 1);
          wait = 0.5;
          return;
        }
        trial = null;
        if (level > from && typical > was * 0.93) {
          stuck = true; // no help: it isn't the drawing
          set(from);
          return;
        }
        if (level < from && typical > SLOW) {
          fails++;
          set(from); // too soon
          return;
        }
        save(level);
      }
      if (typical > SLOW) {
        calm = 0;
        if (++slowLooks >= 2 && level < STEPS.length - 1 && !stuck) {
          trial = { from: level, was: typical };
          set(level + 1);
          wait = 0.5;
        }
        return;
      }
      slowLooks = 0;
      stuck = false;
      calm += span;
      if (level > 0 && fails < 2 && calm > CALM * (ups + 1) && typical < 1 / 56) {
        ups++; // (each try upward waits longer than the last, and two that fail are the end of it, so it never see-saws)
        trial = { from: level, was: typical };
        set(level - 1);
        wait = 0.5;
      }
    },
  };
}
