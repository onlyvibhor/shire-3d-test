// (Pink City island, computers) keeping graphics memory in hand. The island carries some 700 photos,
// signs and painted boards; all of them on the graphics card at once, plus full-size antialiased
// buffers, is more than many cards have, and then the browser drops the picture: blinking, grey.
//   - LOW: a lighter setting the page picks for itself once a card has run out (?gfx=high undoes it)
//   - pixelRatio(): sharpness limited by the number of pixels, not only by the screen's own density
//   - createTextureBudget(): pictures nobody has looked at for a while leave the card; they're still in
//     ordinary memory and go straight back the next time they're in view
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const KEY = 'shire-gfx';
const mem = (fn) => {
  try {
    return fn();
  } catch {
    return null; // private mode
  }
};
if (q.get('gfx') === 'high') mem(() => localStorage.removeItem(KEY));
export const LOW = q.get('gfx') === 'low' || (q.get('gfx') !== 'high' && mem(() => localStorage.getItem(KEY)) === 'low');

export function pixelRatio(w, h) {
  const most = LOW ? 1.5e6 : 3.2e6;
  return Math.min(window.devicePixelRatio, LOW ? 1 : 1.5, Math.sqrt(most / Math.max(1, w * h)));
}

// the card gave up. The first time, come back with the lighter setting; if even that fails, say so
export function contextLost() {
  const again = !LOW && mem(() => (localStorage.setItem(KEY, 'low'), localStorage.getItem(KEY) === 'low'));
  const el = document.createElement('div');
  el.setAttribute('role', 'alert');
  el.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-content:center;gap:14px;justify-items:center;text-align:center;padding:24px;background:#131826;color:#f4f7ff;font:500 16px/1.5 Inter,system-ui,sans-serif';
  el.textContent = again ? 'Your graphics card ran out of memory. Reopening the island with lighter graphics…' : 'Your graphics card ran out of memory. Closing other tabs and games usually helps.';
  if (!again) {
    const b = document.createElement('button');
    b.textContent = 'Reload the island';
    b.style.cssText = 'min-height:44px;padding:0 18px;border:0;border-radius:999px;background:#3dd36d;color:#0b2a15;font:600 14px Inter,system-ui,sans-serif;cursor:pointer';
    b.onclick = () => location.reload();
    el.append(b);
  }
  document.body.append(el);
  if (!again) return;
  const u = new URL(location.href);
  u.searchParams.delete('gfx'); // (an explicit ?gfx=high would only fail again)
  setTimeout(() => location.replace(u), 1800);
}

const IDLE = 45; // seconds out of view before a picture may leave
export function createTextureBudget(scene, { cap = 1024, budget = LOW ? 160e6 : 450e6 } = {}) {
  const seen = new Map(); // source -> { bytes, used, on, textures }
  const hooked = new WeakSet();
  let now = 0;
  let next = 4;
  let rescan = 0;
  const big = (t) => {
    if (!t?.isTexture || t.isVideoTexture || t.isRenderTargetTexture || t.isDataTexture || t.isCubeTexture || t.isCompressedTexture) return 0;
    const i = t.image;
    let w = i?.naturalWidth || i?.width || 0;
    let h = i?.naturalHeight || i?.height || 0;
    if (!w || !h) return 0;
    const s = Math.min(1, cap / Math.max(w, h));
    w *= s;
    h *= s;
    return w * h * 4 * (t.generateMipmaps ? 1.34 : 1);
  };
  function touch(m) {
    for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) {
      const t = m[k];
      if (!t) continue;
      let e = seen.get(t.source);
      if (!e) {
        const bytes = big(t);
        seen.set(t.source, (e = { bytes, used: now, on: true, textures: new Set() }));
      }
      e.used = now;
      e.on = true;
      if (e.bytes) e.textures.add(t);
    }
  }
  // told by the renderer each time a thing with a picture on it is drawn
  function used(renderer, sc, camera, geometry, material) {
    touch(material);
  }
  function scan() {
    scene.traverse((o) => {
      if (!o.material || hooked.has(o)) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      if (!ms.some((m) => big(m.map) || big(m.emissiveMap))) return;
      hooked.add(o);
      const was = Object.hasOwn(o, 'onBeforeRender') ? o.onBeforeRender : null;
      o.onBeforeRender = was
        ? function (...a) {
            was.apply(this, a);
            used(...a);
          }
        : used;
    });
  }
  return {
    total: () => [...seen.values()].reduce((a, e) => a + (e.on ? e.bytes : 0), 0),
    update(t) {
      now = t;
      if (t < next) return 0;
      next = t + 1;
      if (t >= rescan) {
        rescan = t + 15; // (posters and signs that came later)
        scan();
      }
      let sum = this.total();
      if (sum <= budget) return 0;
      let n = 0;
      const idle = [...seen.values()].filter((e) => e.on && e.bytes && t - e.used > IDLE).sort((a, b) => a.used - b.used);
      for (const e of idle) {
        if (sum <= budget * 0.85 || n >= 40) break;
        for (const x of e.textures) x.dispose();
        e.textures.clear();
        e.on = false;
        sum -= e.bytes;
        n++;
      }
      return n;
    },
  };
}
