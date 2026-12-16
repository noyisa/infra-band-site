/*
 * MicroSlats (vanilla canvas port of the React Bits idea; written from the prop list, not from its source).
 * An image is rebuilt out of tiny rounded slats. Slats swell in a slow wave, lean and glint under the cursor,
 * leave a fading trail, and rise in on intro.
 *
 *   const m = createMicroSlats(el, { src, color:'#A855F7', glintColor:'#fff', backgroundColor:'#000',
 *     slatWidth:10, slatHeight:25, gap:3, roundness:.75, cursorStrength:1, cursorSize:40, swirl:0, trail:1.4, lean:0, intro:true,
 *     fit:'cover', focusX:.5 })
 *   m.destroy()
 * Resolves to null when the image cannot be sampled.
 */
export async function createMicroSlats(el, o = {}) {
  const O = { color: '#A855F7', glintColor: '#ffffff', backgroundColor: '#000000', slatWidth: 10, slatHeight: 25, gap: 3, roundness: .75, cursorStrength: 1, cursorSize: 40, swirl: 0, trail: 1.4, lean: 0, intro: true, fit: 'cover', focusX: .5, ...o };
  const img = new Image(); img.src = O.src;
  try { await img.decode(); } catch (e) { return null; }
  const cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:100%;height:100%'; el.appendChild(cv);
  const g = cv.getContext('2d'); if (!g) return null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hex = h => { const n = parseInt(h.replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const C = hex(O.color), GL = hex(O.glintColor);
  let W = 1, H = 1, dpr = 1, cols = 0, rows = 0, cw = 0, ch = 0, lum = null, trail = null, intro = O.intro && !reduced ? 0 : 1, t = 0, raf = 0, vis = true;
  const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, on: false }; const bursts = [];

  function build() {
    dpr = Math.min(devicePixelRatio || 1, 2); const r = el.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cw = O.slatWidth + O.gap; ch = O.slatHeight + O.gap; cols = Math.max(1, Math.floor(W / cw)); rows = Math.max(1, Math.floor(H / ch));
    const s = document.createElement('canvas'); s.width = cols; s.height = rows; const sc = s.getContext('2d', { willReadFrequently: true });
    const gw = cols * cw, gh = rows * ch, k = O.fit === 'contain' ? Math.min(gw / img.width, gh / img.height) : Math.max(gw / img.width, gh / img.height);
    const dw = img.width * k, dh = img.height * k, dx = (gw - dw) * O.focusX, dy = (gh - dh) / 2;
    sc.fillStyle = '#000'; sc.fillRect(0, 0, cols, rows); sc.imageSmoothingQuality = 'high';
    sc.drawImage(img, dx / cw, dy / ch, dw / cw, dh / ch);
    const d = sc.getImageData(0, 0, cols, rows).data; lum = new Float32Array(cols * rows);
    for (let i = 0; i < lum.length; i++) { const v = (d[i * 4] * .5 + d[i * 4 + 1] * .35 + d[i * 4 + 2] * .15) / 255; lum[i] = Math.min(1, Math.max(0, (v - .3) * 2.6)); }
    trail = new Float32Array(cols * rows);
  }
  build();

  function frame(now) {
    raf = 0; if (!vis) return; const dt = Math.min(.05, (now - (frame.l || now)) / 1000); frame.l = now; t += dt; if (intro < 1) intro = Math.min(1, intro + dt / 1.6);
    const ox = (W - cols * cw) / 2 + O.gap / 2, oy = (H - rows * ch) / 2 + O.gap / 2, R = O.cursorSize * 3.2, decay = Math.exp(-dt / Math.max(.05, O.trail * .45));
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = O.backgroundColor; g.fillRect(0, 0, W, H);
    for (let i = bursts.length - 1; i >= 0; i--) { bursts[i].r += dt * 520; bursts[i].a -= dt * .9; if (bursts[i].a <= 0) bursts.splice(i, 1); }
    const sw = O.slatWidth, sh = O.slatHeight, rad = Math.min(sw, sh) / 2 * O.roundness;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, cx = ox + c * cw + sw / 2, cy = oy + r * ch + sh / 2; let L = lum[i];
      /* intro: a diagonal wipe grows the slats in */
      const wipe = intro >= 1 ? 1 : Math.min(1, Math.max(0, intro * 2.2 - (c / cols) * .9 - (r / rows) * .3));
      /* swell: a slow wave swells the slats that make up the figure */
      const wave = reduced ? 0 : .5 + .5 * Math.sin(t * 1.3 - c * .16 + r * .22);
      /* cursor: lean away, glint, and leave a trail */
      let inf = 0, ang = O.lean * .3, dx = cx - mouse.x, dy = cy - mouse.y;
      if (mouse.on) { const dd = Math.hypot(dx, dy); inf = Math.max(0, 1 - dd / R); inf = inf * inf * (3 - 2 * inf) * O.cursorStrength; }
      for (const b of bursts) { const dd = Math.abs(Math.hypot(cx - b.x, cy - b.y) - b.r); if (dd < 46) inf = Math.max(inf, (1 - dd / 46) * b.a); }
      trail[i] = Math.max(trail[i] * decay, Math.min(1.4, inf)); const tr = trail[i];
      if (tr > .02) { const a2 = Math.atan2(dy, dx) + O.swirl * 1.5; ang += Math.cos(a2) * tr * .9 * Math.sign(dx || 1) * .6; }
      const scaleY = wipe * (.3 + .7 * Math.min(1, L * 1.1 + .05) + .22 * wave * L + .5 * tr);
      const bright = Math.min(1, .07 + L * (.62 + .38 * wave) + tr * .55);
      const gl = Math.min(1, tr * .9 + Math.max(0, L - .82) * wave * 2.2);
      const rr = C[0] + (GL[0] - C[0]) * gl, gg = C[1] + (GL[1] - C[1]) * gl, bb = C[2] + (GL[2] - C[2]) * gl;
      g.fillStyle = `rgba(${rr | 0},${gg | 0},${bb | 0},${bright * (.25 + .75 * wipe)})`;
      const hh = Math.max(2, sh * Math.min(1.5, scaleY));
      if (ang) { g.save(); g.translate(cx, cy); g.rotate(ang); g.beginPath(); g.roundRect(-sw / 2, -hh / 2, sw, hh, rad); g.fill(); g.restore(); }
      else { g.beginPath(); g.roundRect(cx - sw / 2, cy - hh / 2, sw, hh, rad); g.fill(); }
    }
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && vis) { frame.l = 0; raf = requestAnimationFrame(frame); } };

  const rect = () => el.getBoundingClientRect();
  const move = e => { const r = rect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = mouse.x >= 0 && mouse.y >= 0 && mouse.x <= r.width && mouse.y <= r.height; };
  const leave = () => { mouse.on = false; };
  const down = e => { const r = rect(); bursts.push({ x: e.clientX - r.left, y: e.clientY - r.top, r: 0, a: 1 }); };
  el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave); el.addEventListener('pointerdown', down);
  const ro = new ResizeObserver(() => { build(); wake(); }); ro.observe(el);
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) wake(); }); io.observe(el);
  wake();
  return { destroy() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); el.removeEventListener('pointerdown', down); cv.remove(); } };
}
