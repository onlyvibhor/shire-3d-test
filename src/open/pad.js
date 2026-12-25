// A game controller, if there is one: sticks, triggers, and which buttons have just gone down.
export const pad = { on: false, lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, held: [], hit: [] };
const dead = (x = 0, d = 0.14) => (Math.abs(x) < d ? 0 : (x - Math.sign(x) * d) / (1 - d));
let gp = null;
export function readPad() {
  gp = null;
  for (const g of navigator.getGamepads?.() || []) if (g && g.connected && g.mapping === 'standard') {
    gp = g;
    break;
  }
  const was = pad.held;
  if (!gp) return Object.assign(pad, { on: false, lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, held: [], hit: [] });
  pad.held = gp.buttons.map((b) => b.pressed);
  pad.hit = pad.held.map((b, i) => b && !was[i]);
  const [a, b, c, d] = gp.axes;
  return Object.assign(pad, { on: true, lx: dead(a), ly: -dead(b), rx: dead(c), ry: dead(d), lt: gp.buttons[6]?.value || 0, rt: gp.buttons[7]?.value || 0 });
}
export function rumble(power, ms = 160) {
  gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, power), weakMagnitude: Math.min(1, power * 0.6) }).catch?.(() => {});
}
