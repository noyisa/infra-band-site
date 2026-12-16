/*
 * GlitchText: vanilla port of the React Bits GlitchText behaviour (modes slices | rgb | scan; trigger always | hover | click).
 * Wraps the element's existing HTML (so gradients and spans keep their colours) in a main layer plus two offset slice layers.
 *   createGlitch(el, { mode:'slices', trigger:'always', speed:1, intensity:.5, burstDuration:.6, offset:10, skew:0, flicker:false, enableShadows:true, shadowColors:['#ff0000','#00ffff'] })
 */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STOPS = [[20, 50], [10, 60], [15, 55], [25, 35], [30, 40], [40, 20], [10, 60], [15, 55], [25, 35], [30, 40], [20, 50], [10, 60], [15, 55], [25, 35], [30, 40], [40, 20], [20, 50], [10, 60], [15, 55], [25, 35], [30, 40]];
const bandAt = u => { const x = clamp(u, 0, 1) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i; return [STOPS[i][0] + (STOPS[i + 1][0] - STOPS[i][0]) * f, STOPS[i][1] + (STOPS[i + 1][1] - STOPS[i][1]) * f]; };
const pingPong = (t, p) => { const q = (t / p) % 2; return q < 1 ? 1 - q : q - 1; };
const fit = (t, b) => { t = clamp(t, 0, 100); b = clamp(b, 0, 100); return t + b >= 100 ? [0, 100] : [t, b]; };
const mkEvent = (now, ms) => { const r = Math.random, sg = () => (r() < .5 ? -1 : 1); return { until: now + ms * (1 + Math.floor(r() * 3)), aTop: r() * 80, aH: 5 + r() * 22, bTop: r() * 85, bH: 3 + r() * 14, ax: sg() * (1.3 + r() * 1.5), bx: sg() * (1.1 + r() * 1.2), ay: (r() - .5) * .5, by: (r() - .5) * .5, skew: sg() * (.4 + r() * .6) }; };
const stepLen = sp => 70 * Math.sqrt(Math.max(.05, sp) / .5);

export function createGlitch(el, o = {}) {
  const S = { mode: 'slices', trigger: 'always', speed: .5, intensity: .5, burstDuration: .6, offset: 10, skew: 0, flicker: false, enableShadows: true, shadowColors: ['#ff0000', '#00ffff'], ...o };
  const html = el.innerHTML, label = el.textContent.trim();
  el.innerHTML = `<span class="glitch__text" aria-hidden="true">${html}</span><span class="glitch__slice glitch__slice--b" aria-hidden="true">${html}</span><span class="glitch__slice glitch__slice--a" aria-hidden="true">${html}</span>`;
  el.setAttribute('aria-label', label); el.classList.add('glitch', 'glitch--' + S.mode);
  el.style.setProperty('--glitch-color-a', S.enableShadows ? S.shadowColors[0] : 'currentColor'); el.style.setProperty('--glitch-color-b', S.enableShadows ? S.shadowColors[1] : 'currentColor');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, written = {};
  let raf = 0, last = 0, clock = 0, vis = true, hover = false, bStart = 0, bEnd = 0, nextStep = 0, ev = null, alpha = 1, jit = [1, 1, 0, 0];
  const w = (n, v) => { if (written[n] !== v) { written[n] = v; el.style.setProperty(n, v); } };
  const rest = () => { for (const [n, v] of [['a-top', '0%'], ['a-bottom', '100%'], ['b-top', '0%'], ['b-bottom', '100%'], ['a-x', '0px'], ['a-y', '0px'], ['b-x', '0px'], ['b-y', '0px'], ['a-shadow', 'none'], ['b-shadow', 'none'], ['skew', '0deg'], ['alpha', '1'], ['split', '0']]) w('--glitch-' + n, v); ev = null; };
  const active = now => !reduce && vis && (S.trigger === 'always' || (S.trigger === 'hover' && hover) || now < bEnd);
  const frame = now => {
    raf = 0; if (!active(now)) { rest(); last = 0; return; }
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now; clock += dt;
    const bursting = now < bEnd, left = bursting ? 1 - ((now - bStart) / Math.max(1, bEnd - bStart)) * .55 : 0, power = Math.max(clamp(S.intensity, 0, 1), left);
    if (now >= nextStep) { const ms = stepLen(S.speed); if (ev && now >= ev.until) ev = null; if (!ev && Math.random() < power * power * .35) ev = mkEvent(now, ms); jit = [.6 + Math.random() * .8, .6 + Math.random() * .8, Math.random() * 2 - 1, Math.random() * 2 - 1]; alpha = S.flicker && Math.random() < .04 + .16 * power ? .45 + Math.random() * .35 : 1; nextStep = now + ms * (.7 + Math.random() * .6); }
    const live = ev && now < ev.until ? ev : null, scale = .4 + 1.2 * power, off = Math.max(0, S.offset), pace = Math.max(.05, S.speed);
    let a = [0, 100], b = [0, 100], ax = 0, ay = 0, bx = 0, by = 0, split = 0;
    if (S.mode === 'slices') {
      a = bandAt(pingPong(clock, 3 * pace)); b = bandAt(pingPong(clock, 2 * pace)); ax = off * scale; bx = -off * scale;
      if (live) { a = [live.aTop, 100 - live.aTop - live.aH]; b = [live.bTop, 100 - live.bTop - live.bH]; ax = off * scale * live.ax; bx = off * scale * live.bx; ay = off * live.ay; by = off * live.by; }
    } else if (S.mode === 'rgb') {
      const sp = off * (.22 + .45 * power); ax = sp * jit[0]; bx = -sp * jit[1]; ay = off * .06 * jit[2]; by = off * .06 * jit[3];
      if (live) { ax = off * scale * Math.abs(live.ax); bx = -off * scale * Math.abs(live.bx); ay = off * live.ay; by = off * live.by; }
      split = S.enableShadows ? .9 : .4;
    } else {
      const pass = 2.4 * pace, cycle = pass * (1 + (1 - power) * 1.2), loc = clock % cycle, h = 9 + 9 * power;
      if (loc < pass) { const dir = Math.floor(clock / cycle) % 2 ? -1 : 1, c = -h + (loc / pass) * (100 + 2 * h), tr = c - h * 1.5, th = h * .35; a = [c - h / 2, 100 - (c + h / 2)]; b = [tr - th / 2, 100 - (tr + th / 2)]; ax = off * scale * 1.5 * dir * (.75 + .25 * Math.sin(clock * 23)); bx = -ax * .5; }
    }
    a = fit(a[0], a[1]); b = fit(b[0], b[1]); const sh = S.enableShadows && S.mode !== 'rgb';
    w('--glitch-a-top', a[0].toFixed(2) + '%'); w('--glitch-a-bottom', a[1].toFixed(2) + '%'); w('--glitch-b-top', b[0].toFixed(2) + '%'); w('--glitch-b-bottom', b[1].toFixed(2) + '%');
    w('--glitch-a-x', ax.toFixed(2) + 'px'); w('--glitch-a-y', ay.toFixed(2) + 'px'); w('--glitch-b-x', bx.toFixed(2) + 'px'); w('--glitch-b-y', by.toFixed(2) + 'px');
    w('--glitch-a-shadow', sh ? `${(-ax / 2).toFixed(2)}px 0 ${S.shadowColors[0]}` : 'none'); w('--glitch-b-shadow', sh ? `${(-bx / 2).toFixed(2)}px 0 ${S.shadowColors[1]}` : 'none');
    w('--glitch-skew', (live ? S.skew * live.skew : 0).toFixed(2) + 'deg'); w('--glitch-alpha', alpha.toFixed(2)); w('--glitch-split', String(split));
    raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (raf || !active(performance.now())) return; last = 0; raf = requestAnimationFrame(frame); };
  if (S.trigger === 'hover') { el.addEventListener('pointerenter', () => { hover = true; wake(); }); el.addEventListener('pointerleave', () => { hover = false; }); }
  if (S.trigger === 'click') el.addEventListener('click', () => { const n = performance.now(); bStart = n; bEnd = n + Math.max(.1, S.burstDuration) * 1000; ev = mkEvent(n, stepLen(S.speed)); nextStep = n; wake(); });
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) wake(); }); io.observe(el); wake();
  return { destroy() { cancelAnimationFrame(raf); io.disconnect(); rest(); } };
}
