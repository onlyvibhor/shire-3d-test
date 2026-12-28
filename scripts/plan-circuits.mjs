// Finds the rooftop circuits. node scripts/plan-circuits.mjs hops.json [seconds each] [out.json]
// hops.json is `__hops` from the city opened with &plan: the roofs, and every way that goes from a door on one to a
// door on another. Out come closed loops, one way round, with other ways that leave them and come back.
import fs from 'fs';

const [, , from, secs = '12', to = 'src/open/circuits.json', only, luck = '0'] = process.argv;
const data = JSON.parse(fs.readFileSync(from, 'utf8'));
// (they start in their own quarter and may stray next door)
const CIRCUITS = [
  { id: 'tops', keys: ['awards'], len: 480, wide: 150 },
  { id: 'tops-art', keys: ['art'], len: 520 },
  { id: 'tops-grofers', keys: ['grofers'], len: 480 },
];
const LIKE = { jump: 4, launch: 0.5, zip: 1.3, bridge: 1.6 };
const liftOf = (L, dh) => 1.5 + L * 0.085 + Math.abs(dh) * 0.35;

const nodes = new Map(data.nodes.map((n) => [n.no, n]));
const door = ([no, k, u, ix, iz, x, z, part]) => ({ n: nodes.get(no), k, u, ix, iz, x, z, part });
const hops = data.hops.map(([a, b, kind]) => {
  const [p, q] = [door(a), door(b)];
  const L = Math.hypot(q.x - p.x, q.z - p.z);
  return { p, q, kind, L, ux: (q.x - p.x) / L, uz: (q.z - p.z) / L, raw: [a.slice(0, 3), b.slice(0, 3), kind] };
});
let seed = 1;
const r = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (l) => l[Math.floor(r() * l.length)];
const o3 = (p, q, s) => (q.x - p.x) * (s.z - p.z) - (q.z - p.z) * (s.x - p.x);
const height = (h, t) => h.p.n.y + (h.q.n.y - h.p.n.y) * t + (h.kind === 'zip' ? 1 : h.kind === 'launch' ? liftOf(h.L, h.q.n.y - h.p.n.y) * 4 * t * (1 - t) : 0);
const seg = (a, b, c, d) => o3(a, b, c) * o3(a, b, d) < 0 && o3(c, d, a) * o3(c, d, b) < 0;
const tangled = (h, l) => l.some((g) => {
  if (g === h || !seg(h.p, h.q, g.p, g.q)) return false;
  const [ax, az, bx, bz] = [h.q.x - h.p.x, h.q.z - h.p.z, g.q.x - g.p.x, g.q.z - g.p.z];
  const w = ax * bz - az * bx;
  const t = ((g.p.x - h.p.x) * bz - (g.p.z - h.p.z) * bx) / w;
  const v = ((g.p.x - h.p.x) * az - (g.p.z - h.p.z) * ax) / w;
  return Math.abs(height(h, t) - height(g, v)) < 5.5;
});
const apart = (P, Q) => P.k !== Q.k || Math.abs(P.u - Q.u) >= 2.7;
const flows = (h, g) => {
  const [P, Q] = [h.q, g.p];
  if (P.n !== Q.n || !apart(P, Q) || P.part !== Q.part) return false;
  const [dx, dz] = [Q.ix - P.ix, Q.iz - P.iz];
  const l = Math.hypot(dx, dz);
  return l > 2.4 && (dx * h.ux + dz * h.uz) / l > -0.5 && (dx * g.ux + dz * g.uz) / l > -0.5;
};
const long = (l) => l.reduce((s, h, i) => s + h.L + (i ? Math.hypot(h.p.ix - l[i - 1].q.ix, h.p.iz - l[i - 1].q.iz) : 0), 0);

// how long a way takes, with the run over the roofs at either end of it
const secsOf = (l, from, to) => {
  let at = from;
  let t = 0;
  for (const h of l) {
    t += Math.hypot(h.p.ix - at.ix, h.p.iz - at.iz) / 10 + (h.kind === 'launch' ? 0.42 + h.L / 19 : h.kind === 'zip' ? 0.6 + h.L / 14 : (h.L + 1.2) / 10);
    at = h.q;
  }
  return t + Math.hypot(to.ix - at.ix, to.iz - at.iz) / 10;
};

const taken = new Set();
const out = [];
for (const def of CIRCUITS) {
  if (only && def.id !== only) continue;
  seed = def.id.length * 7919 + def.len + luck * 104729;
  const own = data.nodes.filter((n) => def.keys.includes(n.key));
  const mid = [0, 1].map((k) => own.reduce((s, n) => s + (k ? n.z : n.x), 0) / own.length);
  const reach = Math.max(...own.map((n) => Math.hypot(n.x - mid[0], n.z - mid[1]))) + 45;
  const inside = (n) => !taken.has(n) && (def.keys.includes(n.key) || Math.hypot(n.x - mid[0], n.z - mid[1]) < reach);
  const off = new Map(); // roof → ways off it
  for (const h of hops) if (inside(h.p.n) && inside(h.q.n)) {
    if (!off.has(h.p.n)) off.set(h.p.n, []);
    off.get(h.p.n).push(h);
  }
  const like = (h, last) => r() ** (1 / (LIKE[h.kind] * (h.kind === last ? 0.5 : 1)));
  let left = 0;
  // from the end of one hop to the start of another, over at most `deep` roofs nobody's using
  const via = (h, g, start, end, deep, busy, all) => {
    const l = off.get(start) || [];
    for (const [, o] of l.map((o) => [like(o, h?.kind), o]).sort((a, b) => b[0] - a[0])) {
      if (left-- < 0) return null;
      const c = o.q.n;
      const home = c === end;
      if ((!home && (deep < 1 || busy.has(c) || Math.hypot(c.x - end.x, c.z - end.z) > 58 * deep)) || (h && !flows(h, o)) || tangled(o, all)) continue;
      if (home) {
        if (!g || flows(o, g)) return [o];
        continue;
      }
      const rest = via(o, g, c, end, deep - 1, new Set([...busy, c]), [...all, o]);
      if (rest) return [o, ...rest];
    }
    return null;
  };
  const starts = [...off.values()].flat().filter((h) => def.keys.includes(h.p.n.key));
  console.log(def.id, off.size, 'roofs,', [...off.values()].flat().length, 'ways');
  const ring = (l) => long(l) + Math.hypot(l[0].p.ix - l.at(-1).q.ix, l[0].p.iz - l.at(-1).q.iz);
  const rate = (l) => {
    const n = {};
    let same = 0;
    l.forEach((h, i) => ((n[h.kind] = (n[h.kind] || 0) + 1), (same += h.kind === l[(i + 1) % l.length].kind ? 1 : 0)));
    const L = ring(l);
    // (a loop with some room in it, not a strip there and back)
    let area = 0;
    l.forEach((h) => (area += h.p.n.x * h.q.n.z - h.q.n.x * h.p.n.z));
    return Math.min(L, def.len + (L - def.len) * 0.2) * (1 - 0.5 * (same / l.length)) * (1 - Math.max(0, (n.launch || 0) / l.length - 0.3)) * (0.7 + 0.3 * Math.min(1, Math.abs(area) / 2 / 9000));
  };
  let best = null;
  const t0 = Date.now();
  let tries = 0;
  const shapes = [];
  while (Date.now() - t0 < secs * 1000) {
    tries++;
    const h = pick(starts);
    left = 3000;
    const v = via(h, h, h.q.n, h.p.n, 5, new Set([h.p.n, h.q.n]), [h]);
    if (!v) continue;
    const loop = [h, ...v];
    // … then longer, one way at a time
    let dull = 0;
    const want = def.len * (0.65 + r() * 0.4);
    while (dull < 200 && ring(loop) < want) {
      const N = loop.length;
      const i = Math.floor(r() * N);
      const many = Math.min(Math.max(1, N - 2), 1 + Math.floor(r() * 3));
      if (i + many > N) (loop.push(...loop.splice(0, i)));
      const at = i + many > N ? 0 : i;
      const old = loop.slice(at, at + many);
      const keep = loop.filter((q) => !old.includes(q));
      left = 500;
      const w = via(loop[(at + N - 1) % N], loop[(at + many) % N], old[0].p.n, old.at(-1).q.n, many + 1, new Set(keep.flatMap((q) => [q.p.n, q.q.n])), keep);
      if (w && long(w) > long(old) + 3) loop.splice(at, many, ...w), (dull = 0);
      else dull++;
    }
    const score = rate(loop);
    shapes.push({ score, loop });
    if (!best || score > best) best = score;
  }
  // (a few of each length: the shorter ones leave more roofs for other ways)
  shapes.sort((a, b) => b.score - a.score);
  const some = [0, 1, 2, 3].flatMap((k) => shapes.filter((q) => Math.floor((ring(q.loop) / def.len - 0.6) / 0.12) === k).slice(0, def.wide || 22));
  // the other ways: off at one roof, over different ones, back on at another. The best loop is one with plenty
  let top = null;
  for (const { score, loop: base } of some) {
    for (let turn = 0; turn < base.length; turn += 2) {
      const loop = [...base.slice(turn), ...base.slice(0, turn)];
      if (!def.keys.includes(loop[0].p.n.key)) continue;
      const N = loop.length;
      const busy = new Set(loop.map((h) => h.p.n));
      const all = [...loop];
      const offers = [];
      for (let t = 0; t < 700; t++) {
        const i = 1 + Math.floor(r() * (N - 3));
        const j = i + 2 + Math.floor(r() * 5);
        if (j > N - 1) continue;
        left = 700;
        const v = via(loop[i - 1], loop[j], loop[i].p.n, loop[j].p.n, j - i, busy, all);
        if (!v || !apart(v[0].p, loop[i].p) || !apart(v.at(-1).q, loop[j - 1].q)) continue;
        const k = secsOf(v, loop[i - 1].q, loop[j].p) / secsOf(loop.slice(i, j), loop[i - 1].q, loop[j].p);
        if (k < 0.86 || k > 1.17) continue; // (none of them a trap)
        offers.push({ i, j, hops: v, score: (j - i) * 2 + v.length - Math.abs(1 - k) * 12 });
      }
      offers.sort((a, b) => b.score - a.score);
      if (globalThis.process.env.V && turn < 2) console.log('offers', offers.length, 'of a loop of', N);
      const side = [];
      const cov = new Uint8Array(N + 1);
      for (const o of offers) {
        const twin = side.filter((s) => s.i === o.i && s.j === o.j);
        if (twin.length > 1 || (!twin.length && cov.slice(o.i, o.j + 1).some(Boolean))) continue;
        const own = o.hops.slice(1).map((h) => h.p.n);
        if (!own.length || own.some((n) => busy.has(n)) || o.hops.some((h) => tangled(h, all))) continue;
        const ends = [o.hops[0].p, o.hops.at(-1).q];
        if (all.some((h) => [h.p, h.q].some((P) => ends.some((E) => P.n === E.n && !apart(P, E))))) continue;
        side.push({ i: o.i, j: o.j, hops: o.hops, route: twin.length + 1 });
        all.push(...o.hops);
        own.forEach((n) => busy.add(n));
        cov.fill(1, o.i, o.j + 1);
      }
      const split = side.filter((s) => s.route === 1).reduce((s, q) => s + long(loop.slice(q.i, q.j)), 0) / ring(loop);
      const total = score * (0.35 + split * 1.5 + 0.45 * Math.min(1, side.filter((s) => s.route === 2).length) + 0.15 * side.filter((s) => s.route === 1).length);
      if (!top || total > top.total) top = { total, loop, side, busy, split };
    }
  }
  if (!top) {
    console.log(def.id, 'nothing', tries, 'tries');
    continue;
  }
  top.busy.forEach((n) => taken.add(n));
  const n = {};
  for (const h of [...top.loop, ...top.side.flatMap((s) => s.hops)]) n[h.kind] = (n[h.kind] || 0) + 1;
  console.log(top.total.toFixed(0), def.id, luck, `${tries} tries, ${shapes.length} loops; ${top.loop.length} roofs, ${ring(top.loop).toFixed(0)} m, ${(top.split * 100).toFixed(0)}% split:`, top.side.map((s) => `${s.i}-${s.j} over ${s.hops.length - 1}`).join(', '), JSON.stringify(n), top.loop.map((h) => h.kind[0]).join(''));
  out.push({ id: def.id, loop: top.loop.map((h) => h.raw), side: top.side.map((s) => ({ i: s.i, j: s.j, route: s.route, hops: s.hops.map((h) => h.raw) })) });
}
fs.writeFileSync(to, `[\n${out.map((o) => JSON.stringify(o)).join(',\n')}\n]\n`);
