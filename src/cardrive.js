// How the Pink City island's cars and motorcycles drive (?look=pink). No three.js here, just numbers,
// so it can be run and measured on its own.
//
// A car is a body on two axles. Each axle's tyres can only push so hard (grip × the weight on them), and
// that one budget is shared between speeding up, braking and cornering. Weight moves back when you
// accelerate, forward when you brake. So: brake before the bend, power out of it, and lift the back
// loose with the handbrake or a heavy foot. The engine has a torque curve, a rev limit and an automatic
// gearbox; electric ones have neither. Everything is per kilogram: forces are accelerations.
//
// Axes: u is speed along the nose, w sideways speed (positive to the driver's left, the way the heading
// grows), r the turn rate.
const G = 9.8;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const STEP = 1 / 120;

export const DRIVE = {
  top: 40, // m/s
  launch: 7.5, // first-gear pull, m/s²
  gears: 6,
  idle: 900,
  redline: 7200,
  electric: false,
  rear: 1, // how much of the drive goes to the back wheels: 1 rear, 0 front, .5 all four
  grip: 1.15, // tyre grip on tarmac
  rearGrip: 1.06, // the back's grip against the front's (below 1 it steps out)
  slide: 0.84, // what's left of the grip once a tyre slides
  peak: 0.13, // the slip angle where a tyre grips best, radians
  offroad: 0.35, // how much of its grip it keeps off the tarmac, 0..1
  brake: 13,
  steer: 0.62, // full lock, radians
  steerRate: 7,
  a: 1.2, // centre of mass to the front axle
  b: 1.25, // … and to the back
  h: 0.42, // how high the weight sits: more moves more
  inertia: 1.15,
  downforce: 0.0001, // extra weight at speed, in g per (m/s)²
  angle: 0.55, // how far round it will slide before something catches it, radians
  traction: 0.6, // traction control: 1 never spins its wheels
  stability: 0.6, // how firmly it's kept from spinning round
  counter: 0.7, // how much it helps you steer into a slide
  boost: null, // { push, secs, refill, drift } (drift: refilled by sliding)
  roll: 0.0085, // body roll and dive per m/s²
  dive: 0.006,
  hold: 0, // how far the aids let go of a slide while you're on the power, 0..1
  spring: 9,
  damp: 0.42,
  bike: false,
};

// surfaces: how much grip an ordinary road tyre keeps, and how much they drag
const SURF = { road: [1, 0], grass: [0.5, 0.35], sand: [0.42, 0.75] };

const curve = (x, slide) => {
  const a = Math.abs(x);
  const y = a < 1 ? Math.sin((a * Math.PI) / 2) : 1 - (1 - slide) * Math.min(1, (a - 1) / 2.5);
  return x < 0 ? -y : y;
};
const torque = (x) => (x > 1.02 ? 0 : 0.62 + 1.12 * x - 0.86 * x * x);

export function createDrive(spec) {
  const C = { ...DRIVE, ...spec };
  const L = C.a + C.b;
  const Iz = C.a * C.b * C.inertia;
  // the gearbox: each gear's top speed, and how hard it pulls
  const N = C.electric ? 1 : C.gears;
  const tops = Array.from({ length: N }, (_, i) => (N === 1 ? C.top * 1.05 : C.top * 1.04 * ((i + 1) / N) ** 0.78));
  const pulls = tops.map((t) => C.launch * (tops[0] / t) ** 0.82);
  const pull = (u) => (C.electric ? C.launch * Math.min(1, (C.top * 0.36) / Math.max(1, Math.abs(u))) : pulls[D.gear - 1]);
  // air drag balances the engine exactly at the top speed
  const topPull = C.electric ? C.launch * 0.36 : pulls[N - 1] * torque(C.top / tops[N - 1]);
  const drag = (topPull - 0.15) / (C.top * C.top);

  const D = {
    u: 0, w: 0, r: 0, heading: 0,
    steer: 0, thr: 0, brk: 0,
    gear: 1, rpm: C.electric ? 0 : C.idle, shift: 0, shifted: 0,
    boost: C.boost ? 1 : 0, boosting: 0,
    ax: 0, ay: 0,
    spin: 0, // the driven wheels spinning up, 0..1
    slipF: 0, slipR: 0, // how far past their best each axle's tyres are (1 = at the limit)
    beta: 0, // the angle between where it points and where it goes
    lock: false,
    roll: 0, rollV: 0, dive: 0, diveV: 0, heave: 0, heaveV: 0,
    spec: C, tops,
  };

  function engine(dt, grounded) {
    const v = Math.abs(D.u);
    if (C.electric) {
      D.rpm = v / C.top;
      return D.shift = 0;
    }
    D.shift = Math.max(0, D.shift - dt);
    const wheel = v * (1 + D.spin * 0.7) + (grounded ? 0 : D.thr * 8);
    let x = wheel / tops[D.gear - 1];
    if (D.shift <= 0 && D.u > -0.5) {
      // (it holds a gear while the back's sliding, so the power stays with you)
      const held = Math.abs(D.beta) > 0.25 && x < 1;
      if (x > 0.97 && D.gear < N && D.thr > 0.1 && !held) (D.gear++, (D.shift = 0.14), D.shifted++);
      else if (D.gear > 1 && wheel / tops[D.gear - 2] < (D.brk > 0.2 ? 0.86 : 0.74)) (D.gear--, (D.shift = 0.09), D.shifted--);
      x = wheel / tops[D.gear - 1];
    }
    const want = C.idle + (C.redline - C.idle) * clamp(Math.max(x, D.thr * (v < 3 ? 0.42 : 0)), 0, 1.03);
    D.rpm += (want - D.rpm) * Math.min(1, dt * 16);
  }

  // one small step. env: { grounded, surface, slope, bank } (slope and bank: the ground's rise ahead and to the left, radians)
  function sub(dt, inp, env) {
    const near = (a, b, k) => a + (b - a) * Math.min(1, dt * k);
    // (in another car's wake there's less air to push: env.draft, 0..1)
    const wake = 1 - 0.38 * (env.draft || 0);
    D.thr = near(D.thr, inp.throttle, 9);
    D.brk = near(D.brk, inp.brake, 11);
    const [sg, sd] = SURF[env.surface] || SURF.road;
    const mu = C.grip * (sg + (1 - sg) * C.offroad);
    const v = Math.hypot(D.u, D.w);
    const dir = D.u < 0 ? -1 : 1;
    D.beta = v > 1.5 ? Math.atan2(D.w, Math.abs(D.u)) : 0;

    // ----- steering: as much lock as the tyres can use at this speed, and a hand into the slide -----
    const useful = Math.atan((L * mu * G * (1 + C.downforce * D.u * D.u)) / Math.max(1, D.u * D.u)) + (C.bike ? 0 : C.peak * 0.75);
    const sliding = clamp((Math.abs(D.beta) - 0.09) / 0.22, 0, 1);
    const lock = (D.reach = Math.min(C.steer, useful + sliding * 0.25));
    let want = inp.steer * lock;
    if (D.u > 4 && !C.bike) want += clamp(D.beta + (C.a * D.r) / D.u, -0.6, 0.6) * sliding * C.counter * (1 - 0.4 * Math.max(0, inp.steer * Math.sign(D.r)));
    want = clamp(want, -C.steer, C.steer);
    D.steer = near(D.steer, want, C.steerRate * (Math.sign(want - D.steer) !== Math.sign(D.steer) ? 1.5 : 1));

    engine(dt, env.grounded);
    // boost
    let push = 0;
    if (C.boost) {
      const on = inp.boost && D.boost > 0.01 && D.thr > 0.2;
      D.boosting = near(D.boosting, on ? 1 : 0, 7);
      if (on) D.boost = Math.max(0, D.boost - dt / C.boost.secs);
      else {
        const slip = C.boost.drift && Math.abs(D.beta) > 0.2 && v > 7 ? C.boost.drift : 0;
        const regen = C.boost.regen && D.brk > 0.2 && D.u > 4 ? C.boost.regen : 0;
        D.boost = Math.min(1, D.boost + dt * (C.boost.refill + slip + regen));
      }
      push = D.boosting * C.boost.push * clamp(1.6 - (0.9 * D.u) / C.top, 0.25, 1);
    }
    if (!env.grounded) {
      // flying: nothing to push against
      D.u -= drag * D.u * Math.abs(D.u) * 0.5 * dt;
      D.u += push * 0.6 * dt;
      D.r *= Math.exp(-dt * 0.8);
      D.heading += D.r * dt;
      D.spin = near(D.spin, D.thr, 5);
      D.ax = near(D.ax, 0, 6);
      D.ay = near(D.ay, 0, 6);
      D.slipF = D.slipR = 0;
      D.lock = false;
      return;
    }

    // ----- what the engine and brakes ask for -----
    const back = D.brk > 0.1 && inp.throttle < 0.1 && D.u < 0.6; // reversing
    let drive = 0;
    let brake = 0;
    if (D.u < -0.4 && inp.throttle > 0.1) brake = C.brake;
    else if (back) drive = D.u > -9 ? -C.launch * 0.6 * D.brk : 0;
    else {
      brake = C.brake * D.brk;
      if (D.shift <= 0) drive = D.thr * pull(D.u) * (C.electric ? 1 : torque(Math.abs(D.u) * (1 + D.spin * 0.5) / tops[D.gear - 1]));
      if (D.u > C.top * (1.02 + 0.08 * (env.draft || 0)) && !push) drive *= 0.3;
    }
    drive += push;
    // off the gas: the engine holds you back a little
    if (D.thr < 0.1 && !back && D.u > 1) brake += C.electric ? 2.2 : 1.1;

    // ----- the weight on each axle -----
    const down = C.downforce * D.u * D.u * G;
    const shift = (C.h / L) * D.ax;
    const Nf = Math.max(1.2, (G * C.b) / L - shift + down * 0.45);
    const Nr = Math.max(1.2, (G * C.a) / L + shift + down * 0.55);
    const capF = mu * Nf;
    let capR = mu * Nr * C.rearGrip;

    if (C.bike) {
      // two wheels: it goes where it leans
      const cap = mu * G * 0.96;
      drive = Math.min(drive, cap * 0.92);
      brake = Math.min(brake, cap * 0.92);
      const du = drive - Math.sign(D.u) * brake;
      const u0 = D.u;
      D.u += (du - drag * wake * D.u * Math.abs(D.u) - sd * (1 - C.offroad) * 0.12 * D.u - G * Math.sin(env.slope)) * dt;
      if (brake && !drive && Math.sign(D.u) !== Math.sign(u0)) D.u = 0;
      D.r = near(D.r, (D.u * Math.tan(D.steer)) / L, 9);
      D.w = near(D.w, inp.brake && v > 8 ? -D.steer * 3 : 0, 4);
      D.heading += D.r * dt;
      D.ax = near(D.ax, (D.u - u0) / dt, 7);
      D.ay = D.u * D.r;
      D.spin = 0;
      D.slipF = D.slipR = (Math.abs(D.ay) + brake * 0.6) / cap;
      rest(dt, inp, drive, back);
      return;
    }

    // ----- lengthwise: share it out, and keep inside each axle's grip -----
    let xF = drive * (1 - C.rear);
    let xR = drive * C.rear;
    const tcs = (x, cap) => {
      // traction control trims what the tyres can't use; the rest spins them
      const lim = cap * 0.9;
      return Math.abs(x) > lim ? Math.sign(x) * (lim + (Math.abs(x) - lim) * (1 - Math.max(C.traction, (1 - sg) * 1.4))) : x;
    };
    xF = tcs(xF, capF);
    xR = tcs(xR, capR);
    const bF = Math.min(brake * 0.62, capF * 0.94);
    const bR = Math.min(brake * 0.38, capR * 0.86);
    xF -= Math.sign(D.u) * bF;
    xR -= Math.sign(D.u) * bR;
    D.lock = inp.handbrake && v > 1.5;
    if (D.lock) {
      xR = -Math.sign(D.u) * capR * 0.22 + Math.max(0, xR) * 0.3;
      capR *= 0.66;
    }
    const over = Math.max(0, Math.abs(xR) / capR - 1, Math.abs(xF) / capF - 1);
    D.spin = near(D.spin, drive > 0 ? clamp(over * 2.2, 0, 1) : 0, 8);
    const left = (x, cap) => {
      const q = Math.min(1, Math.abs(x) / cap);
      return cap * Math.max(0.42, Math.sqrt(1 - q * q * 0.92));
    };
    xF = clamp(xF, -capF, capF);
    xR = clamp(xR, -capR, capR);
    const latF = left(xF, capF);
    const latR = left(xR, capR);

    // ----- sideways: each axle's slip angle, and the push it gives -----
    const den = Math.max(2.5, Math.abs(D.u));
    const aF = Math.atan2(D.w + C.a * D.r, den) - D.steer * dir;
    const aR = Math.atan2(D.w - C.b * D.r, den);
    D.slipF = Math.abs(aF) / C.peak;
    D.slipR = Math.abs(aR) / C.peak;
    const yF = -latF * curve(aF / C.peak, C.slide);
    const yR = -latR * curve(aR / C.peak, C.slide);

    const cs = Math.cos(D.steer);
    const sn = Math.sin(D.steer);
    const u0 = D.u;
    const w0 = D.w;
    const fx = xF * cs - yF * sn + xR - drag * wake * D.u * Math.abs(D.u) - sd * (1 - C.offroad) * 0.12 * D.u - 0.15 * Math.sign(D.u) - G * Math.sin(env.slope);
    const fy = yF * cs + xF * sn + yR - G * Math.sin(env.bank) * (v > 1 ? 1 : 0);
    let m = C.a * (yF * cs + xF * sn) - C.b * yR;
    // the aids: hold it near the line you're steering unless you've asked for a slide
    const ask = clamp((D.u * Math.tan(D.steer)) / L, (-mu * G) / den, (mu * G) / den);
    const loose = D.lock ? 0 : 1;
    m += (ask - D.r) * C.stability * 3.2 * loose * Iz * (1 - sliding * (0.6 + 0.4 * (C.hold || 0) * D.thr));
    // held on the power, a slide settles at the angle the wheel asks for, until you lift or steer out of it
    if (C.hold && !D.lock && D.u > 6) {
      const into = -Math.sign(D.beta) * inp.steer;
      const k = sliding * clamp((D.thr - 0.35) * 2.5, 0, 1) * C.hold * (into > -0.1 ? 1 : 0.5);
      const angle = into > 0.05 ? C.angle * (0.45 + 0.55 * into) : 0;
      const rate = D.ay / Math.max(6, v) - 3 * (Math.sign(D.beta) * angle - D.beta);
      m += (rate - D.r) * 9 * k * Iz;
    }
    // … and past a certain angle something has to catch it
    const far = Math.abs(D.beta) - C.angle;
    if (far > 0 && D.u > 0) m += (Math.sign(D.beta) * far * 34 - (Math.sign(D.r) === -Math.sign(D.beta) ? D.r * 5 * Math.min(1, far * 6) : 0)) * Iz;

    // a slide on the power carries its speed instead of scrubbing it all off
    const carry = sliding * D.thr * mu * G * 0.62 * Math.abs(Math.sin(D.beta)) * (v > 5 && v < C.top * 0.8 ? 1 : 0);
    D.u += (fx + carry * Math.cos(D.beta) + D.w * D.r) * dt;
    D.w += (fy + carry * Math.sin(D.beta) - D.u * D.r) * dt;
    D.r += (m / Iz) * dt;
    // braking to a stop, not through it
    if ((brake > 0 || D.lock) && !back && u0 !== 0 && Math.sign(D.u) !== Math.sign(u0) && drive === 0) D.u = 0;
    // walking pace: the tyres simply roll where they point
    const slow = clamp(1 - Math.abs(D.u) / 5, 0, 1);
    if (slow > 0 && v < 5) {
      const rk = (D.u * Math.tan(D.steer)) / L;
      D.r = near(D.r, rk, 30 * slow);
      D.w = near(D.w, rk * C.b, 30 * slow);
    }
    D.heading += D.r * dt;
    D.ax = near(D.ax, (D.u - u0) / dt - D.w * D.r, 8);
    D.ay = near(D.ay, (D.w - w0) / dt + D.u * D.r, 10);
    rest(dt, inp, drive, back);
  }
  // standing still: stay put, even on a hill
  function rest(dt, inp, drive, back) {
    if (!back && Math.abs(drive) < 0.1 && Math.abs(D.u) < 0.35 && Math.abs(D.w) < 0.3) (D.u = 0), (D.w = 0), (D.r = 0);
  }
  // the body on its springs
  function body(dt) {
    const w2 = C.spring * C.spring;
    const c = 2 * C.damp * C.spring;
    D.rollV += ((D.ay * C.roll - D.roll) * w2 - D.rollV * c) * dt;
    D.roll += D.rollV * dt;
    D.diveV += ((-D.ax * C.dive - D.dive) * w2 - D.diveV * c) * dt;
    D.dive += D.diveV * dt;
    D.heaveV += (-D.heave * w2 - D.heaveV * c) * dt;
    D.heave = clamp(D.heave + D.heaveV * dt, -0.16, 0.12);
  }

  // onMove(dx, dz, dt) moves the car in the world after each small step (and may bump it into things)
  D.step = (dt, inp, env, onMove) => {
    const n = Math.max(1, Math.ceil(dt / STEP - 1e-6));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      sub(h, inp, env);
      body(h);
      const s = Math.sin(D.heading);
      const c = Math.cos(D.heading);
      if (onMove && onMove((s * D.u + c * D.w) * h, (c * D.u - s * D.w) * h, h) === false) return;
    }
  };
  // world velocity in and out (for collisions)
  D.vel = (o) => {
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    o.x = s * D.u + c * D.w;
    o.z = c * D.u - s * D.w;
    return o;
  };
  D.setVel = (x, z) => {
    const s = Math.sin(D.heading);
    const c = Math.cos(D.heading);
    D.u = s * x + c * z;
    D.w = c * x - s * z;
  };
  D.Iz = Iz;
  // for whoever plans ahead: how hard it can pull at a speed (in its best gear, air taken off), and what
  // its tyres hold in a bend and under braking at that speed
  D.can = (u) => {
    const g = tops.findIndex((t) => u / t < 0.97);
    const k = g < 0 ? N - 1 : g;
    const p = u > C.top * 1.02 ? 0 : C.electric ? C.launch * Math.min(1, (C.top * 0.36) / Math.max(1, u)) : pulls[k] * torque(u / tops[k]);
    const hold = C.grip * G * (1 + C.downforce * u * u);
    return { pull: Math.min(p, hold * 0.86 * (C.bike ? 1 : 0.55 + 0.45 * Math.min(1, 2 - 2 * Math.abs(C.rear - 0.5)))) - drag * u * u, hold, brake: Math.min(C.brake, hold * 0.86) + drag * u * u };
  };
  D.stop = () => {
    D.u = D.w = D.r = D.steer = D.thr = D.brk = D.ax = D.ay = D.spin = D.beta = D.boosting = 0;
    D.gear = 1;
    D.rpm = C.electric ? 0 : C.idle;
    D.lock = false;
  };
  return D;
}
