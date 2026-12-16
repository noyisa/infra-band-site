/*
 * FuzzyText: vanilla canvas port of the React Bits FuzzyText behaviour (written from the prop list and behaviour, no colour split).
 * Draws text to a canvas and redraws it as thin shifted strips, so it shimmers; the fuzz rises on hover, intro resolves from static.
 *   createFuzzy(host, { text, fontSize:px, fontFamily, fontWeight, gradient:[[0,'#fff'],[.3,'#f00']], color, baseIntensity, hoverIntensity, fuzzRange, sliceSize, fps, direction, intro, introDuration, trigger })
 */
export function createFuzzy(host, o = {}) {
  const O = { text: '', fontSize: 64, fontFamily: 'sans-serif', fontWeight: 900, gradient: null, color: '#fff', baseIntensity: .18, hoverIntensity: .5, fuzzRange: 30, sliceSize: 1, fps: 60, direction: 'horizontal', intro: false, introDuration: 1400, trigger: 'hover', enableHover: true, letterSpacing: 0, ...o };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), src = document.createElement('canvas'), sctx = src.getContext('2d'), scr = document.createElement('canvas'), scx = scr.getContext('2d');
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', O.text); canvas.style.cssText = 'display:block;max-width:100%;height:auto;margin:0 auto'; host.appendChild(canvas);
  const vert = O.direction === 'vertical', both = O.direction === 'both';
  const padX = O.fuzzRange + 20, padY = vert || both ? O.fuzzRange + 10 : 0, inset = 5;
  let dpr = 1, box = null, rows, cols, intensity = reduce ? 0 : O.baseIntensity, coarse = 1, drawn = -1, hovering = false, burstAt = 0, introStart = 0, introDone = !O.intro || reduce, raf = 0, last = 0, vis = true, built = false, cancelled = false;
  const font = () => `${O.fontWeight} ${O.fontSize}px ${O.fontFamily}`;
  function build() {
    dpr = Math.min(devicePixelRatio || 1, 2); sctx.font = font();
    const m = sctx.measureText(O.text); let width = (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || m.width);
    if (O.letterSpacing) { width = -O.letterSpacing; for (const ch of O.text) width += sctx.measureText(ch).width + O.letterSpacing; }
    const asc = m.actualBoundingBoxAscent || O.fontSize, desc = m.actualBoundingBoxDescent || O.fontSize * .2, tw = Math.max(1, Math.ceil(width)), th = Math.max(1, Math.ceil(asc + desc));
    box = { left: m.actualBoundingBoxLeft || 0, asc, w: tw, h: th, cw: tw + inset * 2 + padX * 2, ch: th + padY * 2 };
    src.width = Math.ceil((tw + inset * 2) * dpr); src.height = Math.ceil(th * dpr); canvas.width = Math.ceil(box.cw * dpr); canvas.height = Math.ceil(box.ch * dpr); scr.width = canvas.width; scr.height = src.height;
    canvas.style.width = box.cw + 'px'; rows = new Int32Array(src.height + 1); cols = new Int32Array(canvas.width + 1);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0); sctx.clearRect(0, 0, src.width, src.height); sctx.font = font(); sctx.textBaseline = 'alphabetic';
    if (O.gradient) { const g = sctx.createLinearGradient(0, 0, tw + inset * 2, 0); O.gradient.forEach(([p, c]) => g.addColorStop(p, c)); sctx.fillStyle = g; } else sctx.fillStyle = O.color;
    sctx.fillText(O.text, inset + box.left, box.asc);
    if (O.intro && !introDone && !introStart) canvas.style.opacity = '0';
    built = true; drawn = -1; draw();
  }
  function draw() {
    const step = Math.max(1, Math.round(Math.max(1, O.sliceSize) * coarse * dpr)), amp = intensity * O.fuzzRange * dpr, sw = src.width, sh = src.height, ox = Math.round(padX * dpr), oy = Math.round(padY * dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); drawn = intensity;
    if (amp < .5) { ctx.drawImage(src, ox, oy); return; }
    if (vert) { for (let x = 0, i = 0; x < sw; x += step, i++) { const w = Math.min(step, sw - x); ctx.drawImage(src, x, 0, w, sh, ox + x, oy + Math.round((Math.random() - .5) * amp), w, sh); } return; }
    const t = both ? scx : ctx; if (both) scx.clearRect(0, 0, scr.width, scr.height);
    for (let y = 0; y < sh; y += step) { const h = Math.min(step, sh - y); t.drawImage(src, 0, y, sw, h, ox + Math.round((Math.random() - .5) * amp), both ? y : oy + y, sw, h); }
    if (both) for (let x = 0; x < scr.width; x += step) { const w = Math.min(step, scr.width - x); ctx.drawImage(scr, x, 0, w, sh, x, oy + Math.round((Math.random() - .5) * amp * .5), w, sh); }
  }
  function tick(now) {
    raf = 0; if (cancelled || !vis) return; raf = requestAnimationFrame(tick);
    const iv = 1000 / Math.max(1, O.fps); if (now - last < iv - 1) return; last = Math.max(last + iv, now - iv);
    const base = reduce ? 0 : O.baseIntensity; let level = O.trigger === 'always' ? (reduce ? base : O.hoverIntensity) : (O.trigger !== 'click' && hovering && O.enableHover ? O.hoverIntensity : base), energy = 0;
    if (burstAt) { const age = now - burstAt, env = age < 70 ? 1 - Math.pow(1 - age / 70, 2) : Math.exp(-(age - 70) / 240); if (age >= 70 && env < .004) burstAt = 0; else { level += (Math.max(Math.min(2, .6 + O.hoverIntensity * 1.4), level) - level) * env; energy = env; } }
    if (!introDone) { if (!introStart) introStart = now; const p = Math.min(1, (now - introStart) / Math.max(1, O.introDuration)), env = Math.pow(1 - p, 2.5); level += (2 - level) * env; energy = Math.max(energy, env); canvas.style.opacity = p < .3 ? (1 - Math.pow(1 - p / .3, 2)).toFixed(3) : ''; if (p >= 1) introDone = true; }
    intensity = level; coarse = 1 + 3 * energy * energy; if (intensity === 0 && drawn === 0) return; draw();
  }
  const over = e => { const r = canvas.getBoundingClientRect(); if (!built || !r.width) return false; const x = (e.clientX - r.left) * box.cw / r.width, y = (e.clientY - r.top) * box.ch / r.height, l = padX + inset; return x >= l && x <= l + box.w && y >= padY && y <= padY + box.h; };
  const mv = e => { hovering = over(e); }, lv = () => { hovering = false; }, ck = () => { if (O.trigger === 'click') burstAt = performance.now(); };
  canvas.addEventListener('pointermove', mv); canvas.addEventListener('pointerdown', mv); canvas.addEventListener('pointerleave', lv); canvas.addEventListener('pointercancel', lv); canvas.addEventListener('click', ck);
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && built && !raf && !cancelled) raf = requestAnimationFrame(tick); }); io.observe(canvas);
  (async () => { try { await document.fonts?.load(font()); } catch (e) {} if (cancelled) return; build(); if (vis && !raf) raf = requestAnimationFrame(tick); })();
  return { destroy() { cancelled = true; cancelAnimationFrame(raf); io.disconnect(); canvas.remove(); } };
}
