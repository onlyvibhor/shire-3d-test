// The camera: look through it, frame a hoarding, and it knows whose work it is. Nine shots, one from
// each part of the city and one of the skyline, make a poster you can keep.
import { collide, floorAt } from './phys.js';
import { CHAPTERS, emblem } from './missions.js';

const KEY = 'shire-city-photos';
const W = 720;
const H = 540;
const el = (id, html) => {
  const e = document.createElement('div');
  e.id = id;
  e.innerHTML = html;
  document.body.appendChild(e);
  return e;
};
export const SLOTS = [
  ...CHAPTERS.filter((c) => c.pool !== 'plaza').map((c) => ({ id: c.pool, name: c.name, color: c.color, icon: c.icon, hint: `Any hoarding from ${c.name[0].toLowerCase() === 't' && c.name.startsWith('The ') ? `t${c.name.slice(1)}` : c.name}` })),
  { id: 'city', name: 'The skyline', color: '#ff7eb0', icon: 'tower', hint: 'The city from a rooftop' },
];

export function createPhoto({ C, state, camera, renderer, scene, projects, owner, sfx, onShot }) {
  let album = {};
  try {
    album = JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    /* an empty album */
  }
  const keep = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(album));
      return true;
    } catch {
      return false; // full, or private: they last as long as this visit
    }
  };
  const ui = el('gcam', '<i></i><i></i><i></i><i></i><p></p><footer><span><kbd>E</kbd> or click to shoot</span><span>Scroll to zoom</span><span><kbd>G</kbd> put it away</span></footer><b></b><button class="btn" type="button">Take it</button>');
  const cap = ui.querySelector('p');
  const flash = ui.querySelector('b');
  ui.querySelector('button').onclick = () => shoot();
  let subject = null; // { slug, title } or { city: true }
  let close_ = false; // nose against a board
  let lookT = 0;
  const slotOf = (s) => {
    if (s.city) return 'city';
    const had = SLOTS.find((q) => album[q.id]?.slug === s.slug); // (one place on the poster each)
    if (had) return had.id;
    const pools = SLOTS.filter((q) => C.pool[q.id]?.includes(s.slug)).map((q) => q.id);
    return pools.find((q) => !album[q]) || pools[0] || null;
  };
  // the biggest hoarding you can see all of, face on enough to read
  function find() {
    let best = null;
    let size = 0.13;
    close_ = false;
    const e = camera.position;
    camera.updateMatrixWorld();
    const half = Math.tan((camera.fov * Math.PI) / 360);
    for (const b of C.boards.boards) {
      if (!projects[b.slug]) continue;
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const dz = b.z - e.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 160) continue;
      if (-(dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) / Math.max(d, 0.01) < 0.3) continue;
      const v = camera.position.clone().set(b.x, b.y, b.z).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 0.72 || Math.abs(v.y) > 0.8) continue;
      const k = b.h / (2 * d * half);
      if (k > 1.15) close_ = true;
      if (k < size || k > 1.15) continue;
      let clear = true;
      for (let s = 1.5; s < d - 2.5 && clear; s += 1.2) {
        const x = e.x + (dx * s) / d;
        const y = e.y + (dy * s) / d;
        const z = e.z + (dz * s) / d;
        if (collide(x, z, 0.05, y, 0.05, 0).hit) clear = false;
        // (nor through a roof or a bridge)
        const rise = Math.abs((dy * 1.2) / d);
        if (rise > 0.02 && floorAt(x, z, y + rise, 0) > y) clear = false;
      }
      if (clear) (size = k), (best = b);
    }
    if (best) return { slug: best.slug, title: projects[best.slug].title };
    if (close_) return null;
    return state.pos.y - C.ground(state.pos.x, state.pos.z) > 7 ? { city: true, title: 'The skyline' } : null;
  }
  function open() {
    if (state.indoor || state.play || state.seat || state.mode !== 'walk') return false;
    state.scope = { yaw: state.yaw, pitch: -0.02, fov: 46, max: 62, photo: true };
    document.body.classList.add('is-photo');
    lookT = 0;
    sfx('open');
    return true;
  }
  function close() {
    if (state.scope?.photo) state.scope = null;
    document.body.classList.remove('is-photo');
  }
  function shoot() {
    if (!state.scope?.photo) return null;
    subject = find();
    // (the picture's only there straight after it's drawn)
    renderer.info.render.frame++;
    renderer.render(scene, camera);
    const src = renderer.domElement;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const k = Math.min(src.width / W, src.height / H);
    c.getContext('2d').drawImage(src, (src.width - W * k) / 2, (src.height - H * k) / 2, W * k, H * k, 0, 0, W, H);
    flash.classList.remove('is-on');
    void flash.offsetWidth;
    flash.classList.add('is-on');
    sfx('shutter');
    const slot = subject && slotOf(subject);
    if (!slot) {
      onShot(null, null, false);
      return null;
    }
    const first = !album[slot];
    album[slot] = { slug: subject.slug || null, src: c.toDataURL('image/jpeg', 0.8) };
    keep();
    onShot(slot, subject, first);
    return slot;
  }
  function update(t) {
    const on = !!state.scope?.photo;
    if (!on) return void (document.body.classList.contains('is-photo') && close());
    if (t - lookT < 0.2) return;
    lookT = t;
    subject = find();
    const s = subject && slotOf(subject);
    cap.textContent = subject ? subject.title : close_ ? 'Too close. Step back or zoom out' : 'Frame a hoarding, or climb up for the skyline';
    cap.classList.toggle('is-on', !!subject);
    cap.dataset.new = s && !album[s] ? 'On your list' : '';
  }
  const image = (src) => new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });
  async function poster() {
    const list = SLOTS.filter((s) => album[s.id]);
    if (!list.length) return null;
    const cols = list.length === 1 ? 1 : list.length < 5 ? 2 : 3;
    const rows = Math.ceil(list.length / cols);
    const PW = 1800;
    const M = 110;
    const G = 34;
    const cw = (PW - M * 2 - G * (cols - 1)) / cols;
    const ch = cw * 0.75;
    const cap2 = 96;
    const top = 620;
    const PH = Math.round(top + rows * (ch + cap2) + (rows - 1) * 10 + 230);
    const c = document.createElement('canvas');
    c.width = PW;
    c.height = PH;
    const g = c.getContext('2d');
    const F = '"Bricolage Grotesque", "Inter Tight", system-ui, sans-serif';
    const S = 'Inter, system-ui, sans-serif';
    const sky = g.createLinearGradient(0, 0, 0, PH);
    sky.addColorStop(0, '#ff7f8f');
    sky.addColorStop(0.3, '#c23a7c');
    sky.addColorStop(0.62, '#4a1c5c');
    sky.addColorStop(1, '#1e0e26');
    g.fillStyle = sky;
    g.fillRect(0, 0, PW, PH);
    // a sun behind the name, and the old town's domes along it
    g.fillStyle = 'rgba(255, 216, 120, .92)';
    g.beginPath();
    g.arc(PW - 380, 330, 210, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(74, 28, 92, .55)';
    for (let i = 0; i < 13; i++) {
      const x = i * 150 - 30;
      const h = 90 + ((i * 67) % 5) * 24;
      const w = 118;
      g.beginPath();
      g.moveTo(x, top - 40);
      g.lineTo(x, top - 40 - h);
      g.quadraticCurveTo(x + w * 0.08, top - 40 - h - 62, x + w / 2, top - 40 - h - 88);
      g.quadraticCurveTo(x + w * 0.92, top - 40 - h - 62, x + w, top - 40 - h);
      g.lineTo(x + w, top - 40);
      g.fill();
    }
    g.fillStyle = '#4a1c5c';
    g.globalAlpha = 0.55;
    g.fillRect(0, top - 41, PW, PH - top + 41);
    g.globalAlpha = 1;
    g.fillStyle = '#fff';
    g.textBaseline = 'alphabetic';
    g.font = `800 230px ${F}`;
    if ('letterSpacing' in g) g.letterSpacing = '-9px';
    const [a, ...b] = owner.name.split(' ');
    g.fillText(a, M - 8, 270);
    g.fillText(b.join(' '), M - 8, 460);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    for (const [i, s] of list.entries()) {
      const x = M + (i % cols) * (cw + G);
      const y = top + Math.floor(i / cols) * (ch + cap2 + 10);
      const im = await image(album[s.id].src);
      g.save();
      // each in a window with a scalloped head
      g.beginPath();
      const e = 26;
      g.moveTo(x, y + ch);
      g.lineTo(x, y + e * 2);
      g.quadraticCurveTo(x + e, y + e * 2, x + e, y + e);
      g.quadraticCurveTo(x + e * 2, y + e, x + e * 2, y);
      g.lineTo(x + cw - e * 2, y);
      g.quadraticCurveTo(x + cw - e * 2, y + e, x + cw - e, y + e);
      g.quadraticCurveTo(x + cw - e, y + e * 2, x + cw, y + e * 2);
      g.lineTo(x + cw, y + ch);
      g.closePath();
      g.fillStyle = s.color;
      g.fill();
      g.clip();
      if (im) g.drawImage(im, x, y, cw, ch);
      g.restore();
      const p = projects[album[s.id].slug];
      const fit = (t, font, y2) => {
        g.font = font;
        let q = t;
        while (q.length > 4 && g.measureText(q).width > cw) q = `${q.slice(0, -2).trimEnd()}…`;
        g.fillText(q, x, y2);
      };
      g.fillStyle = '#fff';
      fit(p ? p.title : s.name, `700 ${cols === 3 ? 32 : 40}px ${F}`, y + ch + 44);
      g.fillStyle = 'rgba(255, 241, 220, .8)';
      fit(p ? `${p.client}, ${p.year}` : 'From the rooftops', `500 ${cols === 3 ? 23 : 28}px ${S}`, y + ch + 76);
    }
    g.fillStyle = '#ffcf4a';
    g.fillRect(M, PH - 170, 120, 7);
    g.fillStyle = '#fff1dc';
    g.font = `600 34px ${S}`;
    const words = owner.tagline.split(' ');
    let row = '';
    let y = PH - 112;
    for (const w of words) {
      if (g.measureText(`${row} ${w}`).width > PW - M * 2) (g.fillText(row, M, y), (row = w), (y += 46));
      else row = row ? `${row} ${w}` : w;
    }
    g.fillText(row, M, y);
    return c;
  }
  const count = () => SLOTS.filter((s) => album[s.id]).length;
  return {
    open, close, shoot, update, poster, count, find,
    get on() {
      return !!state.scope?.photo;
    },
    tab: () => `<p class="gm-p">Press <kbd>G</kbd> on foot to lift the camera. One hoarding from each part of town and one skyline make a poster.</p>${count() ? '<div class="gm-po"><button class="btn" data-poster>Make the poster</button></div>' : ''}<ul class="gm-ph">${SLOTS.map((s) => {
      const p = album[s.id];
      const t = p && (projects[p.slug]?.title || s.name);
      return `<li style="--c:${s.color}">${p ? `<img src="${p.src}" alt=""><h3>${t}</h3>` : `<div>${emblem(s.icon, s.color, false)}</div><h3>${s.hint}</h3>`}</li>`;
    }).join('')}</ul>`,
  };
}
