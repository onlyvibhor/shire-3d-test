// The rooftop circuits, planned before anything else joins the roofs: a closed loop over a quarter of town,
// with places where the way splits over other buildings and comes back together. Every roof on one keeps a lane
// two metres wide, clear from the way in to every way out, and nothing else is put in it.
// Finding good ones takes a while, so it was done once and kept (circuits.json); here they're only checked against
// the city as it stands. If the city changes: open it with &plan, save `__hops` as json,
// and give that to scripts/plan-circuits.mjs.
import { floorAt, collide } from './phys.js';
import SAVED from './circuits.json';

// the routes: the main one, and the ones that leave it and come back
export const ROUTES = ['#d9564a', '#1f9f96', '#e0a020'];
const HALF = 0.95; // half a lane, kept clear
// how high over the straight line a leap goes
export const liftOf = (kind, L, dh) => (kind === 'jump' ? Math.max(1.1, dh + 0.6) * 0.9 : 1.5 + L * 0.085 + Math.abs(dh) * 0.35);

export function planCircuits(nodes, { around, clear, way }) {
  // ---------- the lanes a roof has room for ----------
  const lanes = (n) => {
    if (n.wide) return;
    n.wide = new Uint8Array(n.free.length);
    for (let k = 0; k < n.free.length; k++) {
      if (!n.free[k]) continue;
      const [lx, lz] = n.of(k % n.nx, Math.floor(k / n.nx));
      n.wide[k] = Math.abs(lx) < n.w / 2 - HALF && Math.abs(lz) < n.d / 2 - HALF && !collide(...n.at(lx, lz), HALF, n.y, 1.9, 0.4).hit ? 1 : 0;
    }
    n.part = new Int16Array(n.free.length);
    let id = 0;
    for (let k = 0; k < n.wide.length; k++) {
      if (!n.wide[k] || n.part[k]) continue;
      const list = [k];
      n.part[k] = ++id;
      for (const c of list) for (const m of around(n, c)) if (n.wide[m] && !n.part[m]) (n.part[m] = id), list.push(m);
    }
    n.doors = n.ports.filter((p) => n.wide[p.q]);
  };
  const lane = (n, P, Q) => {
    const was = n.free;
    n.free = n.wide;
    const w = way(n, P.q, new Set([Q.q]), true);
    n.free = was;
    return w && [[P.ix, P.iz], ...w.pts.slice(1, -1), [Q.ix, Q.iz]];
  };
  // ---------- how to get from one roof to the next ----------
  const kinds = (L, dh, e) => {
    const k = [];
    // (a launch pad stands in from the edge, so it can throw you off at more of an angle)
    if (L >= 7 && L <= 46 && dh <= 9.5 && dh >= -11 && Math.abs(dh) < L * 0.7) k.push('launch');
    if (e < 0.74) return k;
    if (L >= 1.8 && L <= 5.4 && dh <= 0.5 && dh >= -3.5 && e > 0.84) k.push('jump');
    if (L >= 13 && L <= 74 && -dh / L > 0.06 && -dh / L < 0.5) k.push('zip');
    if (L <= 24 && Math.abs(dh) <= L * 0.5) k.push('bridge');
    return k;
  };
  const arcClear = (p, q, lift) => {
    const L = Math.hypot(q.ix - p.ix, q.iz - p.iz);
    for (let d = 0.6; d < L - 0.6; d += 0.7) {
      const t = d / L;
      const x = p.ix + (q.ix - p.ix) * t;
      const z = p.iz + (q.iz - p.iz) * t;
      const y = p.n.y + (q.n.y - p.n.y) * t + lift * 4 * t * (1 - t);
      if (floorAt(x, z, y + 2.4, 0) > y - 0.1 || collide(x, z, 0.8, y, 2.4, 0.1).hit) return false;
    }
    return true;
  };
  const open = (h) => {
    const [a, b] = [h.p.n, h.q.n];
    const { kind } = h;
    if (kind === 'launch') return arcClear(h.p, h.q, liftOf(kind, Math.hypot(h.q.ix - h.p.ix, h.q.iz - h.p.iz), b.y - a.y));
    const zip = kind === 'zip';
    return clear(h.p, h.q, a.y + (zip ? 0.7 : 0), b.y + (zip ? 0.6 : 0), zip ? 0.9 : kind === 'bridge' ? 1.6 : 1.3, zip ? 0.5 : 0.9, zip ? 0.5 : 0.9, zip ? 2.6 : kind === 'bridge' ? 3.7 : 2.5, zip ? h.L * 0.018 : 0);
  };
  const memo = new Map();
  const hops = (a, b) => {
    const key = a.no * 1000 + b.no;
    if (memo.has(key)) return memo.get(key);
    const by = {};
    for (const p of a.doors) for (const q of b.doors) {
      const L = Math.hypot(q.x - p.x, q.z - p.z);
      if (L < 1.8 || L > 74) continue;
      const ux = (q.x - p.x) / L;
      const uz = (q.z - p.z) / L;
      const e = p.nx * ux + p.nz * uz;
      const f = -(q.nx * ux + q.nz * uz);
      if (e < 0.5 || f < 0.5) continue;
      for (const kind of kinds(L, b.y - a.y, Math.min(e, f))) (by[kind] ||= []).push({ p, q, L, e, f, ux, uz, kind, cost: L + 9 * (2 - e - f) });
    }
    const out = [];
    for (const kind of Object.keys(by)) {
      // (the best few that really go, no two from the same spot)
      const l = by[kind].sort((u, v) => u.cost - v.cost);
      const got = [];
      let tries = 0;
      for (const h of l) {
        if (got.length > 8 || tries > 60) break;
        if (got.some((g) => (g.p.k === h.p.k && Math.abs(g.p.u - h.p.u) < 2 && g.q.k === h.q.k && Math.abs(g.q.u - h.q.u) < 2))) continue;
        tries++;
        if (open(h)) got.push(h);
      }
      out.push(...got);
    }
    memo.set(key, out);
    return out;
  };
  nodes.forEach((n, i) => (n.no = i));
  const plans = [];
  // from what was kept: the same roofs, the same doors
  const door = ([no, k, u]) => {
    const n = nodes[no];
    if (n) lanes(n);
    return n?.doors.find((p) => p.k === k && Math.abs(p.u - u) < 0.02);
  };
  const revive = ([a, b, kind]) => {
    const [p, q] = [door(a), door(b)];
    if (!p || !q) return null;
    const L = Math.hypot(q.x - p.x, q.z - p.z);
    const ux = (q.x - p.x) / L;
    const uz = (q.z - p.z) / L;
    const h = { p, q, L, ux, uz, kind, e: p.nx * ux + p.nz * uz, f: -(q.nx * ux + q.nz * uz) };
    return open(h) ? h : null;
  };
  function finish(def, loop, side) {
    const N = loop.length;
    const all = [...loop, ...side.flatMap((s) => s.hops)];
    const busy = new Set(all.flatMap((h) => [h.p.n, h.q.n]));
    busy.forEach((n) => ((n.run = def.id), (n.tracks = [])));
    const over = (h, g, route) => {
      const pts = lane(h.q.n, h.q, g.p) || [[h.q.ix, h.q.iz], [g.p.ix, g.p.iz]];
      h.q.n.tracks.push({ pts, route });
      return pts;
    };
    // (which lanes: into every roof, and out of it by every way there is)
    loop.forEach((h, i) => (h.lane = over(h, loop[(i + 1) % N], 0)));
    for (const s of side) {
      s.lead = over(loop[s.i - 1], s.hops[0], s.route);
      s.hops.forEach((h, i) => (h.lane = over(h, s.hops[i + 1] || loop[s.j], s.route)));
    }
    plans.push({ id: def.id, loop, side, all });
  }
  if (/[?&]plan\b/.test(globalThis.location?.search || '')) {
    // everything the search needs to know: the doors, and every way that goes from one to another
    const all = nodes.filter((n) => n.house && n.ports.length > 3);
    all.forEach(lanes);
    const out = { nodes: all.map((n) => ({ no: n.no, key: n.key, x: n.x, z: n.z, y: n.y })), hops: [] };
    const door = (P) => [P.n.no, P.k, +P.u.toFixed(3), P.ix, P.iz, P.x, P.z, P.n.part[P.q]];
    for (const a of all) for (const b of all) {
      if (a === b || Math.hypot(a.x - b.x, a.z - b.z) > 70) continue;
      for (const h of hops(a, b)) out.hops.push([door(h.p), door(h.q), h.kind]);
    }
    globalThis.__hops = out;
    return plans;
  }
  for (const s of SAVED) {
    const loop = s.loop.map(revive);
    if (loop.every(Boolean)) finish(s, loop, s.side.map((o) => ({ ...o, hops: o.hops.map(revive) })).filter((o) => o.hops.every(Boolean)));
    else console.warn(`circuit ${s.id}: ${loop.filter((h) => !h).length} ways no longer go`);
  }
  return plans;
}

// how near a spot is to any lane on its roof
export const offLane = (n, x, z) => {
  let d = 99;
  for (const { pts } of n.tracks || []) for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z));
  }
  return d;
};

// ---------- the line to run, as points: the main way round, and each of the others from split to join ----------
export function courseOf(plan) {
  const { loop, side } = plan;
  const N = loop.length;
  const step = (h, laneOnly) => {
    const n = h.q.n;
    const pts = [];
    if (!laneOnly) {
      const [a, b] = [h.p.n, h.q.n];
      const { kind, p, q, link } = h;
      if (kind === 'launch' || kind === 'zip') {
        const L = Math.hypot(q.ix - p.ix, q.iz - p.iz);
        pts.push({ x: p.ix, y: a.y, z: p.iz, kind, link, lift: kind === 'launch' ? liftOf(kind, L, b.y - a.y) : 0 });
      } else {
        pts.push({ x: p.ix, y: a.y, z: p.iz, kind: 'run' }, { x: p.x, y: a.y, z: p.z, kind: kind === 'jump' ? 'jump' : 'cross', link, lift: liftOf('jump', h.L, b.y - a.y) }, { x: q.x, y: b.y, z: q.z, kind: 'run' });
      }
    }
    pts.push({ x: q0(h).ix, y: n.y, z: q0(h).iz, kind: 'gate', n });
    return pts;
  };
  const q0 = (h) => h.q;
  // corners taken as a runner would, not square
  const lane = (l, y) => {
    const out = [];
    for (let i = 1; i < l.length - 1; i++) {
      const [a, b, c] = [l[i - 1], l[i], l[i + 1]];
      for (const e of [a, c]) {
        const d = Math.hypot(e[0] - b[0], e[1] - b[1]);
        const k = Math.min(0.9, d * 0.4) / d;
        const [x, z] = [b[0] + (e[0] - b[0]) * k, b[1] + (e[1] - b[1]) * k];
        out.push({ x, y: floorAt(x, z, y + 0.7, 0), z, kind: 'run' });
      }
    }
    return out;
  };
  const main = [];
  const at = []; // where each roof of the loop begins, in `main`
  // (from the roof the last hop lands on, all the way round to it)
  const first = loop[N - 1];
  main.push({ x: first.q.ix, y: first.q.n.y, z: first.q.iz, kind: 'run', n: first.q.n });
  at[0] = 0;
  loop.forEach((h, i) => {
    const l = (i ? loop[i - 1] : first).lane;
    main.push(...lane(l, h.p.n.y), ...step(h));
    at[i + 1] = main.length - 1;
  });
  const others = side.map((s) => {
    const pts = [{ ...main[at[s.i]], kind: 'run' }];
    s.hops.forEach((h, i) => pts.push(...lane(i ? s.hops[i - 1].lane : s.lead, h.p.n.y), ...step(h)));
    // (… and over the roof they join on, as far as the way off it)
    const g = loop[s.j];
    pts.push(...lane(s.hops.at(-1).lane, g.p.n.y), { x: g.p.ix, y: g.p.n.y, z: g.p.iz, kind: 'run' });
    return { pts, from: at[s.i], route: s.route, i: s.i, j: s.j };
  });
  // the loop's checkpoints: every roof all the ways go over (not where they part, which you pass anyway)
  const split = (i) => side.some((s) => i > s.i && i <= s.j);
  main.forEach((p) => p.kind === 'gate' && (p.skip = true));
  for (let i = 1; i <= N; i++) if (!split(i)) main[at[i]].skip = false;
  for (const o of others) {
    // where the main line leaves the roof they join on
    const g = loop[o.j];
    let k = at[o.j];
    while (k < main.length - 1 && !(Math.hypot(main[k].x - g.p.ix, main[k].z - g.p.iz) < 0.05)) k++;
    o.to = k;
    main[k].join = true;
  }
  return { main, others, start: first.q.n };
}
