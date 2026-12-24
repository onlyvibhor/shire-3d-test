// (Pink City) finding out, on the computer where it happens, what makes the picture blink.
//   ?look=pink&check      a small panel: stand where it blinks, press the button, wait a minute. The
//                         picture is measured with parts of it switched off in turn, and the report
//                         says which part stops the blinking, with the blinking frame itself
//   ?look=pink&off=glow   play with one or more of those parts off (comma separated)
import * as THREE from 'three';

const W = 240;
const H = 135;
const GX = 24;
const GY = 15; // blocks the picture is averaged into, so grass and sparkles don't count
const FRAMES = +new URLSearchParams(location.search).get('check') || 100; // (?check=20: a quick run)
const SETTLE = Math.ceil(FRAMES / 4);

const PARTS = {
  base: 'Everything on',
  post: 'All picture effects',
  glow: 'Glow',
  shade: 'Contact shading',
  smooth: 'Edge smoothing',
  shadows: 'Shadows',
  reflections: 'Reflections',
  glass: 'Glass and see-through things',
  flyover: 'Flyovers',
  neon: 'Neon towers',
  city: 'City buildings',
  people: 'People',
  vehicles: 'Vehicles',
  cinema: 'Open-air cinema screen',
  tidy: 'Hiding far things',
};

export function createFlickerCheck(g) {
  const { renderer, scene, composer, camera, sun, ink, bloom, state } = g;
  const draw = composer.render.bind(composer);
  let plain = false;
  let onFrame = null;
  composer.render = (...a) => {
    if (plain) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    } else draw(...a);
    onFrame?.();
  };

  // things leave the picture by render layer, so the game's own hiding isn't disturbed
  function hide(test) {
    const was = [];
    scene.traverse((o) => {
      if (o.layers.mask && (o.isMesh || o.isSprite || o.isPoints || o.isLine) && test(o)) {
        was.push([o, o.layers.mask]);
        o.layers.mask = 0;
      }
    });
    return () => {
      for (const [o, m] of was) o.layers.mask = m;
    };
  }
  const under = (...names) => hide((o) => {
    for (let p = o; p; p = p.parent) if (names.includes(p.name)) return true;
    return false;
  });
  const flag = (o, k, v) => {
    const was = o[k];
    o[k] = v;
    return () => (o[k] = was);
  };
  const off = {
    base: () => () => {},
    post: () => {
      plain = true;
      return () => (plain = false);
    },
    glow: () => flag(bloom, 'enabled', false),
    shade: () => flag(ink, 'noShade', true),
    smooth: () => {
      const rt = composer.renderTarget2;
      const n = rt.samples;
      rt.samples = 0;
      rt.dispose();
      return () => {
        rt.samples = n;
        rt.dispose();
      };
    },
    shadows: () => flag(sun, 'castShadow', false),
    reflections: () => flag(scene, 'environment', null),
    glass: () => hide((o) => [].concat(o.material).some((m) => m?.transparent)),
    flyover: () => under('skyway'),
    neon: () => under('city-neon'),
    city: () => under('city', 'city-screen', 'city-result', 'adboard'),
    people: () => under('person'),
    vehicles: () => under('motorbike', 'bicycle', 'car'),
    cinema: () => flag(state, 'noCinema', true),
    tidy: () => flag(state, 'noTidy', true),
  };

  const small = document.createElement('canvas');
  small.width = W;
  small.height = H;
  const x = small.getContext('2d', { willReadFrequently: true });

  // run one setting and count blinks: blocks that change and change back within a few frames
  function measure(part) {
    return new Promise((done) => {
      const undo = off[part]();
      const pics = [];
      const grids = [];
      let n = 0;
      let t0 = 0;
      onFrame = () => {
        if (++n <= SETTLE) {
          t0 = performance.now();
          return;
        }
        x.drawImage(renderer.domElement, 0, 0, W, H);
        const im = x.getImageData(0, 0, W, H);
        const grid = new Float32Array(GX * GY);
        for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
          const p = (y * W + i) * 4;
          grid[Math.floor(y / 9) * GX + Math.floor(i / 10)] += (im.data[p] + im.data[p + 1] + im.data[p + 2]) / 270;
        }
        pics.push(im);
        grids.push(grid);
        if (pics.length < FRAMES) return;
        onFrame = null;
        undo();
        const fps = Math.round((FRAMES * 1000) / (performance.now() - t0));
        const hit = new Uint8Array(FRAMES);
        let worst = { v: 0 };
        for (const k of [1, 2, 4, 8]) for (let f = k; f < FRAMES - k; f++) {
          let blocks = 0;
          let sum = 0;
          for (let b = 0; b < GX * GY; b++) {
            const A = grids[f - k][b];
            const B = grids[f][b];
            const C = grids[f + k][b];
            const d = Math.min(Math.abs(B - A), Math.abs(B - C));
            if (d < 9 || (B - A) * (B - C) <= 0 || Math.abs(A - C) > d * 0.5) continue;
            blocks++;
            sum += d;
          }
          if (blocks < 12 && sum < 300) continue; // (a train or a bird going by)
          hit[f] = 1;
          if (sum > worst.v) worst = { v: sum, f, k, blocks };
        }
        done({ part, fps, blinks: hit.reduce((a, b) => a + b, 0), blocks: worst.blocks || 0, size: Math.round(worst.v), before: worst.v ? pics[worst.f - worst.k] : pics[0], during: worst.v ? pics[worst.f] : pics[1] });
      };
    });
  }

  function gpu() {
    const gl = renderer.getContext();
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  }

  function panel() {
    const el = document.createElement('div');
    el.id = 'flicker-check';
    el.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99990;width:min(520px,calc(100vw - 28px));max-height:calc(100vh - 28px);overflow:auto;box-sizing:border-box;padding:16px 18px;border-radius:16px;background:#131826;color:#f4f7ff;font:500 14px/1.5 Inter,system-ui,sans-serif;box-shadow:0 20px 50px -20px #000';
    const msg = document.createElement('p');
    msg.style.cssText = 'margin:0 0 12px';
    msg.setAttribute('role', 'status');
    msg.textContent = 'Blink checker. Stand where it blinks, looking at it, then press the button. It takes about a minute; parts of the picture will vanish and come back.';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
    const button = (text, fn) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.style.cssText = 'min-height:44px;padding:0 16px;border:0;border-radius:999px;background:#3dd36d;color:#0b2a15;font:600 14px Inter,system-ui,sans-serif;cursor:pointer';
      b.onclick = () => {
        b.blur(); // (Space and Enter belong to the game)
        fn(b);
      };
      row.append(b);
      return b;
    };
    el.append(msg, row);
    document.body.append(el);
    for (const type of ['pointerdown', 'wheel', 'keydown']) el.addEventListener(type, (e) => e.stopPropagation());

    async function run() {
      row.replaceChildren();
      // hold the view where it is, so only real blinking is counted
      const wasShot = state.shot;
      const dir = camera.getWorldDirection(new THREE.Vector3());
      const p = camera.position;
      state.shot = { pos: p.toArray(), look: [p.x + dir.x * 10, p.y + dir.y * 10, p.z + dir.z * 10] };
      const all = [];
      const only = new URLSearchParams(location.search).get('parts')?.split(','); // (&parts=glow,flyover: just these)
      const parts = ['base', ...Object.keys(PARTS).filter((k) => k !== 'base' && (!only || only.includes(k))), 'base'];
      for (let i = 0; i < parts.length; i++) {
        msg.textContent = `Checking ${i + 1} of ${parts.length}: ${PARTS[parts[i]]}${parts[i] === 'base' ? '' : ' off'}…`;
        all.push(await measure(parts[i]));
      }
      state.shot = wasShot;
      report(all);
    }

    function report(all) {
      const base = all[0];
      const again = all[all.length - 1];
      const normal = Math.min(base.blinks, again.blinks);
      const cures = normal > FRAMES * 0.02 ? all.slice(1, -1).filter((r) => r.blinks <= normal * 0.15) : [];
      const lines = [
        `Graphics: ${gpu()}`,
        `Window ${innerWidth}x${innerHeight}, density ${devicePixelRatio}, drawn at ${renderer.getPixelRatio().toFixed(2)}, hour ${g.dayNight.state.hour.toFixed(1)}`,
        `Place ${state.pos.toArray().map((v) => v.toFixed(1)).join(', ')}, camera ${camera.position.toArray().map((v) => v.toFixed(1)).join(', ')}`,
        `Pictures ${renderer.info.memory.textures}, shapes ${renderer.info.memory.geometries}, GL error ${renderer.getContext().getError()}`,
        '',
        ...all.map((r) => `${r.part.padEnd(12)} blinks ${String(r.blinks).padStart(3)}/${FRAMES}  blocks ${String(r.blocks).padStart(3)}  size ${String(r.size).padStart(5)}  ${r.fps} fps`),
      ];
      msg.textContent = cures.length
        ? `Found it: the blinking stops without “${PARTS[cures[0].part]}”. Save the report and send it to me.`
        : normal > FRAMES * 0.02
          ? 'It blinks here, but no single part explains it. Save the report and send it to me.'
          : 'The game’s own picture was steady while I measured. If you saw it blink just now, save the report, then try “Hide the menus”.';
      const pic = document.createElement('canvas');
      pic.width = 1000;
      pic.height = 340 + lines.length * 20;
      const c = pic.getContext('2d');
      c.fillStyle = '#131826';
      c.fillRect(0, 0, pic.width, pic.height);
      c.fillStyle = '#f4f7ff';
      c.font = '14px Consolas, monospace';
      const bad = again.size > base.size ? again : base;
      [['before', bad.before], ['blinking', bad.during]].forEach(([name, im], i) => {
        x.putImageData(im, 0, 0);
        c.drawImage(small, 10 + i * 495, 30, 485, 273);
        c.fillText(name, 10 + i * 495, 20);
      });
      lines.forEach((l, i) => c.fillText(l, 10, 330 + i * 20));
      pic.style.cssText = 'width:100%;border-radius:8px;margin-top:12px;display:block';
      el.querySelector('canvas')?.remove();
      el.append(pic);
      row.replaceChildren();
      button('Save the report', () => {
        const a = document.createElement('a');
        a.download = 'blink-report.png';
        a.href = pic.toDataURL('image/png');
        a.click();
      });
      if (cures.length) button('Play without it', () => {
        const u = new URL(location.href);
        u.searchParams.delete('check');
        u.searchParams.set('off', cures[0].part);
        location.assign(u);
      });
      button('Hide the menus', (b) => {
        const hidden = document.body.classList.toggle('check-bare');
        b.textContent = hidden ? 'Show the menus' : 'Hide the menus';
      });
      button('Run again', run);
      api.report = { lines, cures: cures.map((r) => r.part), picture: pic };
    }
    const css = document.createElement('style');
    css.textContent = 'body.check-bare > *:not(#scene):not(#flicker-check) { display: none !important; }';
    document.head.append(css);
    button('Find the blinking', run);
  }

  const api = { panel, turnOff: (list) => list.forEach((p) => off[p]?.()), report: null };
  return api;
}
