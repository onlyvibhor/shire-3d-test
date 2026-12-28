// The city's map: a card with every road, river, district and place; and the small round one in the corner.
import { ROADS, NODES, DISTRICTS, LAKE, ISLE, RIVER, RIVER_HALF, coastZ, BOUNDS } from './plan.js';
import { FIELDS } from './land.js';

const W = BOUNDS.x1 - BOUNDS.x0;
const HH = BOUNDS.z1 - BOUNDS.z0;
// the whole city drawn once, k pixels to the metre
function draw(k, sky = {}) {
  const cv = document.createElement('canvas');
  cv.width = W * k;
  cv.height = HH * k;
  const c = cv.getContext('2d');
  c.scale(k, k);
  c.translate(-BOUNDS.x0, -BOUNDS.z0);
  c.fillStyle = '#9fd07a';
  c.fillRect(BOUNDS.x0, BOUNDS.z0, W, HH);
  const blob = (x, z, r, a, b) => {
    const g = c.createRadialGradient(x, z, 0, x, z, r);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fillRect(x - r, z - r, r * 2, r * 2);
  };
  blob(-680, -260, 170, 'rgba(79,139,74,.8)', 'rgba(79,139,74,0)');
  blob(-660, -425, 170, 'rgba(201,150,120,.95)', 'rgba(201,150,120,0)');
  blob(705, -260, 150, 'rgba(244,206,140,1)', 'rgba(244,206,140,0)');
  for (const f of FIELDS) {
    c.save();
    c.translate(f[0], f[1]);
    c.rotate(-f[4]);
    f[5].forEach((q, i) => {
      c.fillStyle = q;
      for (let v = -f[3] + i * 7; v < f[3]; v += 21) c.fillRect(-f[2], v, f[2] * 2, 6);
    });
    c.restore();
  }
  for (const d of DISTRICTS) {
    c.beginPath();
    d.poly.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
    c.closePath();
    c.fillStyle = d.ground;
    c.fill();
    c.strokeStyle = 'rgba(150,80,70,.5)';
    c.lineWidth = 2;
    c.stroke();
  }
  // water
  c.beginPath();
  c.moveTo(BOUNDS.x0, BOUNDS.z1);
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 8) c.lineTo(x, coastZ(x) - 8);
  c.lineTo(BOUNDS.x1, BOUNDS.z1);
  c.closePath();
  c.fillStyle = '#4db8cc';
  c.fill();
  c.strokeStyle = '#f7e3b4';
  c.lineWidth = 12;
  c.beginPath();
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 8) c.lineTo(x, coastZ(x) - 14);
  c.stroke();
  c.strokeStyle = '#4db8cc';
  c.lineWidth = RIVER_HALF * 2;
  c.beginPath();
  RIVER.forEach(([x, z]) => c.lineTo(x, z));
  c.stroke();
  c.fillStyle = '#4db8cc';
  c.beginPath();
  c.ellipse(LAKE.x, LAKE.z, LAKE.rx, LAKE.rz, 0, 0, 7);
  c.fill();
  c.fillStyle = '#f7e3b4';
  c.beginPath();
  c.arc(ISLE.x, ISLE.z, ISLE.r, 0, 7);
  c.fill();
  c.fillStyle = '#a8d58a';
  c.beginPath();
  c.arc(ISLE.x, ISLE.z, ISLE.r - 16, 0, 7);
  c.fill();
  // roads, the highways over them
  c.lineJoin = c.lineCap = 'round';
  for (const pass of [0, 1]) for (const top of [0, 1]) for (const r of ROADS) {
    if (!!r.raised !== !!pass || r.ring) continue;
    c.strokeStyle = top ? (r.highway ? '#ff7eb0' : r.slip ? '#ffa9c8' : '#fff6ea') : 'rgba(80,40,60,.55)';
    c.lineWidth = r.half * 2 + (top ? 0 : 5);
    c.beginPath();
    r.s.forEach((p, i) => i % 2 || c.lineTo(p.x, p.z));
    c.stroke();
  }
  // the outer ring, round everything
  for (const top of [0, 1]) for (const r of ROADS) if (r.ring) {
    c.strokeStyle = top ? (r.part === 'link' ? '#ffd79a' : '#ffb02e') : 'rgba(80,40,60,.6)';
    c.lineWidth = r.half * 1.7 + (top ? 0 : 6);
    c.beginPath();
    r.s.forEach((p, i) => (i % 2 && i < r.s.length - 1) || c.lineTo(p.x, p.z));
    c.stroke();
  }
  // the ways up above: between the roofs, and between the towers
  for (const [l, col, w] of [[sky.bridges || [], '#c98a4a', 3], [sky.walks || [], '#1f9f96', 6]]) {
    c.lineWidth = w;
    c.strokeStyle = col;
    for (const [a, b, x, z] of l) c.beginPath(), c.moveTo(a, b), c.lineTo(x, z), c.stroke();
  }
  for (const [k2, [x, z]] of Object.entries(NODES)) {
    c.fillStyle = '#fff6ea';
    c.beginPath();
    c.arc(x, z, 20, 0, 7);
    c.fill();
    c.fillStyle = DISTRICTS.some((d) => d.key === k2) ? '#ff5f8a' : '#7ab35a';
    c.beginPath();
    c.arc(x, z, 9, 0, 7);
    c.fill();
  }
  return cv;
}

// races are flags, viewpoints a kite shape, work a small square
function icon(c, x, y, color, kind, r) {
  c.beginPath();
  if (kind === 'view') c.moveTo(x, y - r * 1.4), c.lineTo(x + r, y), c.lineTo(x, y + r * 1.4), c.lineTo(x - r, y);
  else if (kind === 'fest') c.arc(x, y, r * 1.1, 0, 7);
  else if (kind === 'race') c.moveTo(x - r, y + r * 1.3), c.lineTo(x - r, y - r * 1.3), c.lineTo(x + r * 1.2, y - r * 0.4), c.lineTo(x - r * 0.5, y + r * 0.4), c.lineTo(x - r * 0.5, y + r * 1.3);
  else c.rect(x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4);
  c.closePath();
  c.fillStyle = color;
  c.strokeStyle = '#2a1838';
  c.lineWidth = r * 0.42;
  c.stroke();
  c.fill();
}

export function createCityMap({ sky = {}, marks = () => [], places, stops, getState, onTravel, onOpen, onClose }) {
  const small = draw(0.75, sky);
  const el = document.createElement('div');
  el.id = 'mapview';
  el.className = 'modal';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Map');
  el.innerHTML = `<div class="mapview__card" style="width:min(1080px,96vw);max-width:none">
      <header class="mapview__head"><div><b>The open city</b><span>Pick a place to go there</span></div><button class="close" data-close aria-label="Close map">×</button></header>
      <div class="mapview__body" style="grid-template-columns:minmax(0,1fr) 210px"><canvas id="mv-canvas" width="${Math.round(W * 0.8)}" height="${Math.round(HH * 0.8)}" style="width:100%;height:auto;border-radius:16px;cursor:pointer"></canvas><div style="overflow:auto"><ul id="mv-list" class="mapview__list" style="max-height:62vh;overflow:auto"></ul><ul class="mv-key"><li>The gold road is the outer ring: no traffic, no limit</li><li>Pink roads are flyovers</li><li>Green lines are skywalks, brown ones roof bridges</li><li>Flags are races</li><li>Diamonds are viewpoints: sync one and the work around it shows up</li><li>The gold dot is the night festival</li></ul></div></div>
      <p class="mapview__foot">Pink roads are flyovers. Flags are races, diamonds are viewpoints. Sync one and the work around it shows up. The gold dot on the beach is the night festival.</p></div>`;
  document.body.appendChild(el);
  const cv = el.querySelector('canvas');
  const c = cv.getContext('2d');
  const K = 0.8;
  const px = (x, z) => [(x - BOUNDS.x0) * K, (z - BOUNDS.z0) * K];
  const all = [...places.map((p) => ({ id: p.id, name: p.name, color: p.color, x: p.x, z: p.z, main: true })), ...stops];
  el.querySelector('#mv-list').innerHTML = all.map((p) => `<li><button data-go="${p.id}" style="--c:${p.color}"><i></i><span>${p.name}</span></button></li>`).join('');
  let big = null;
  function render() {
    big ||= draw(K, sky);
    c.drawImage(big, 0, 0);
    const s = getState();
    c.textAlign = 'center';
    const names = [];
    for (const p of all) {
      const [x, y] = px(p.x, p.z);
      c.fillStyle = p.color;
      c.strokeStyle = '#fff';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, p.main ? 9 : 6, 0, 7);
      c.fill();
      c.stroke();
      c.font = `800 ${p.main ? 26 : 18}px "Bricolage Grotesque", system-ui, sans-serif`;
      // above it, or below, or further off: wherever no other name is
      const w = c.measureText(p.name).width / 2 + 5;
      const tx = Math.max(w, Math.min(cv.width - w, x));
      const hit = (q) => names.some((n) => Math.abs(n[0] - tx) < n[2] + w && Math.abs(n[1] - q) < (p.main ? 27 : 22));
      const ty = [y - 18, y + 34, y - 46, y + 62, y - 74].find((q) => !hit(q)) ?? y - 18;
      names.push([tx, ty, w, p.name]);
      names.at(-1).font = c.font;
    }
    for (const [mx, mz, color, r, kind] of marks()) {
      const [a, b] = px(mx, mz);
      icon(c, a, b, color, kind, r + 3);
    }
    for (const n of names) {
      c.font = n.font;
      c.lineWidth = 7;
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(36,17,45,.92)';
      c.strokeText(n[3], n[0], n[1]);
      c.fillStyle = '#fff';
      c.fillText(n[3], n[0], n[1]);
    }
    const [x, y] = px(s.x, s.z);
    c.save();
    c.translate(x, y);
    c.rotate(Math.PI - s.heading);
    c.fillStyle = '#ffd84a';
    c.strokeStyle = '#2a1838';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, -15);
    c.lineTo(10, 11);
    c.lineTo(0, 5);
    c.lineTo(-10, 11);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  const isOpen = () => el.classList.contains('is-open');
  const close = () => {
    if (!isOpen()) return false;
    el.classList.remove('is-open');
    onClose?.();
    return true;
  };
  const body = el.querySelector('.mapview__body');
  body.addEventListener('click', (e) => {
    e.stopPropagation();
    const go = e.target.closest('[data-go]');
    if (go) return close(), onTravel(go.dataset.go);
    if (e.target === cv) {
      // (the picture sits inside its box, against the left edge and halfway down)
      const b = cv.getBoundingClientRect();
      const f = Math.min(b.width / cv.width, b.height / cv.height);
      const x = (e.clientX - b.left) / f;
      const y = (e.clientY - b.top - (b.height - cv.height * f) / 2) / f;
      let best = null;
      let bd = 34;
      for (const p of all) {
        const [a, q] = px(p.x, p.z);
        const d = Math.hypot(a - x, q - y);
        if (d < bd) (bd = d), (best = p);
      }
      if (best) return close(), onTravel(best.id);
    }
  });
  el.addEventListener('click', (e) => (e.target === el || e.target.closest('[data-close]')) && close());
  const mini = document.getElementById('minimap');
  const m = mini.getContext('2d');
  let n = 0;
  return {
    isOpen, close,
    // the pause menu's page
    mount(host) {
      host.append(body);
      render();
    },
    open() {
      el.classList.add('is-open');
      onOpen?.();
      render();
    },
    mini(s, marks, extra = [], way = null, wayColor = '#ff4f9e') {
      if (n++ % 4) return;
      const S = 200;
      const k = s.fast ? 0.42 : way?.lines ? 1.15 : 0.72;
      m.save();
      m.fillStyle = '#4db8cc';
      m.fillRect(0, 0, S, S);
      m.translate(S / 2, S / 2);
      m.rotate(s.yaw);
      m.scale(k, k);
      m.translate(-s.x, -s.z);
      m.drawImage(small, BOUNDS.x0, BOUNDS.z0, W, HH);
      // the way there, and what's about
      if (way?.lines) {
        for (const pass of [0, 1]) for (const L of way.lines) {
          m.strokeStyle = pass ? L.color : '#fff1dc';
          m.lineWidth = pass ? 5 : 9;
          m.lineJoin = m.lineCap = 'round';
          m.beginPath();
          L.p.forEach((p) => m.lineTo(p.x, p.z));
          m.stroke();
        }
      } else if (way) for (const [w, col] of [[13, '#2a1838'], [8, wayColor]]) {
        m.strokeStyle = col;
        m.lineWidth = w;
        m.lineJoin = m.lineCap = 'round';
        m.beginPath();
        way.forEach((p, i) => (i % 3 && i < way.length - 1) || m.lineTo(p[0], p[1]));
        m.stroke();
      }
      for (const [x, z, color, r, kind] of extra) if (Math.abs(x - s.x) < 230 && Math.abs(z - s.z) < 230) {
        m.save();
        m.translate(x, z);
        m.rotate(-s.yaw);
        icon(m, 0, 0, color, kind, (r + 1) / k);
        m.restore();
      }
      for (const p of [...all.map((q) => [q.x, q.z, q.color]), ...marks]) {
        m.fillStyle = p[2];
        m.strokeStyle = '#fff';
        m.lineWidth = 3 / k;
        m.beginPath();
        m.arc(p[0], p[1], (p[3] || 5) / k, 0, 7);
        m.fill();
        m.stroke();
      }
      m.restore();
      m.save();
      m.translate(S / 2, S / 2);
      m.rotate(s.yaw - s.heading + Math.PI);
      m.fillStyle = '#ffd84a';
      m.strokeStyle = '#2a1838';
      m.lineWidth = 2.5;
      m.beginPath();
      m.moveTo(0, -11);
      m.lineTo(7.5, 8);
      m.lineTo(0, 4);
      m.lineTo(-7.5, 8);
      m.closePath();
      m.fill();
      m.stroke();
      m.restore();
    },
  };
}
