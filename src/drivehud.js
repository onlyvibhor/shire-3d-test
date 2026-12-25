// The dials: a rev arc with the speed and gear inside it, a boost arc, the car's name, and the running
// score for drifts, jumps and near misses. Only while you're in a car or on the motorcycle (?look=pink).
const A0 = 135;
const A1 = 405;
const pt = (a, r) => [100 + Math.cos((a * Math.PI) / 180) * r, 100 + Math.sin((a * Math.PI) / 180) * r];
const arc = (r, a, b) => {
  const [x0, y0] = pt(a, r);
  const [x1, y1] = pt(b, r);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

export function createDriveHUD() {
  const el = document.createElement('div');
  el.id = 'dash';
  el.setAttribute('aria-hidden', 'true');
  const RED = A0 + (A1 - A0) * 0.88;
  let ticks = '';
  for (let i = 0; i <= 9; i++) {
    const a = A0 + ((A1 - A0) * i) / 9;
    const [x0, y0] = pt(a, 84);
    const [x1, y1] = pt(a, i % 1 ? 80 : 76);
    ticks += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}"/>`;
  }
  el.innerHTML = `<svg viewBox="0 0 200 200"><path class="d-back" d="${arc(90, A0, A1)}"/><path class="d-red" d="${arc(90, RED, A1)}"/><path class="d-rev" pathLength="100" d="${arc(90, A0, A1)}"/><g class="d-tick">${ticks}</g><path class="d-bback" d="${arc(66, 150, 390)}"/><path class="d-boost" pathLength="100" d="${arc(66, 150, 390)}"/></svg>
    <div class="d-in"><b class="d-speed">0</b><small>km/h</small><i class="d-gear">1</i></div><div class="d-name"></div>`;
  document.body.appendChild(el);
  const sk = document.createElement('div');
  sk.id = 'skill';
  sk.setAttribute('aria-hidden', 'true');
  sk.innerHTML = '<span></span><b></b>';
  document.body.appendChild(sk);
  const q = (s) => el.querySelector(s);
  const rev = q('.d-rev');
  const boost = q('.d-boost');
  const speed = q('.d-speed');
  const gear = q('.d-gear');
  const name = q('.d-name');
  const label = sk.children[0];
  const score = sk.children[1];
  let on = null;
  let was = '';
  const set = (n, k, v) => n[k] !== v && (n[k] = v);
  return {
    update(t, drive, spec) {
      if (!drive) {
        if (on) (el.classList.remove('is-on'), sk.classList.remove('is-on'), document.body.classList.remove('is-driving'));
        on = null;
        return;
      }
      if (on !== spec) {
        on = spec;
        el.classList.add('is-on');
        document.body.classList.add('is-driving');
        el.classList.toggle('is-electric', !!spec.drive.electric);
        el.classList.toggle('has-boost', !!spec.drive.boost);
        name.innerHTML = `${spec.name.replace(/^(The|A borrowed) (.)/, (m, a, c) => c.toUpperCase())}<small>${spec.trait}</small>`;
      }
      const D = drive.D;
      const x = Math.min(1, D.spec.electric ? D.rpm : D.rpm / D.spec.redline);
      rev.style.strokeDashoffset = (100 - x * 100).toFixed(1);
      el.classList.toggle('is-red', x > 0.93 && !D.spec.electric);
      boost.style.strokeDashoffset = (100 - D.boost * 100).toFixed(1);
      el.classList.toggle('is-boosting', D.boosting > 0.3);
      set(speed, 'textContent', `${Math.round(Math.hypot(D.u, D.w) * 3.6)}`);
      set(gear, 'textContent', D.u < -0.4 ? 'R' : D.spec.electric ? 'D' : `${D.gear}`);
      const s = drive.skill;
      let show = '';
      if (s.points > 30) show = `run|${[...s.parts].join(' + ')}${s.chain > 1 ? ` ×${s.chain}` : ''}|${Math.round(s.points / 5) * 5}`;
      else if (t < s.flash) show = `won|${s.record ? 'New best run' : 'Banked'}|+${s.banked}`;
      if (show !== was) {
        was = show;
        const [mode, l, n] = show.split('|');
        sk.classList.toggle('is-on', !!show);
        if (show) {
          sk.classList.toggle('is-won', mode === 'won');
          set(label, 'textContent', l);
          set(score, 'textContent', n);
        }
      }
    },
  };
}
