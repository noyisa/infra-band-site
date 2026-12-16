/*
 * Procedural athlete art (no photos, no external assets).
 *   heatRunner({w,h,accent})   -> dataURL   thermal "heat-art" sprinter on plum, glowing vessels, band on wrist
 *   duotoneFrame(kind,{w,h})   -> dataURL   periwinkle / plum motion-blur silhouette. kind: 'run' | 'ride' | 'recover'
 * All figures are stylised illustrations — placeholders for real photography.
 */

const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rng = seed => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

function taper(c, a, b, wa, wb) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  c.beginPath(); c.moveTo(a[0] + nx * wa / 2, a[1] + ny * wa / 2); c.lineTo(b[0] + nx * wb / 2, b[1] + ny * wb / 2);
  c.lineTo(b[0] - nx * wb / 2, b[1] - ny * wb / 2); c.lineTo(a[0] - nx * wa / 2, a[1] - ny * wa / 2); c.closePath(); c.fill();
  c.beginPath(); c.arc(a[0], a[1], wa / 2, 0, 6.283); c.fill(); c.beginPath(); c.arc(b[0], b[1], wb / 2, 0, 6.283); c.fill();
}

/* ---------- poses (1600x900 reference space for the runner) ---------- */
const RUN = {
  head: [914, 203], neck: [886, 262], sh: [858, 302], hip: [758, 468],
  fEl: [950, 384], fHa: [1008, 322], bEl: [750, 374], bHa: [688, 436],
  fKn: [910, 530], fAn: [858, 664], fTo: [932, 678],
  bKn: [684, 614], bAn: [558, 696], bTo: [512, 744],
};
function runnerSilhouette(c, J, k = 1) {
  c.fillStyle = '#fff'; const T = (a, b, wa, wb) => taper(c, a, b, wa * k, wb * k);
  T(J.sh, J.hip, 92, 74); T(J.neck, J.sh, 30, 40);
  c.save(); c.translate(J.head[0], J.head[1]); c.rotate(.28); c.beginPath(); c.ellipse(0, 0, 33 * k, 41 * k, 0, 0, 6.283); c.fill(); c.restore();
  T(J.sh, J.bEl, 42, 30); T(J.bEl, J.bHa, 30, 20); c.beginPath(); c.arc(J.bHa[0], J.bHa[1], 13 * k, 0, 6.283); c.fill();
  T(J.hip, J.bKn, 82, 54); T(J.bKn, J.bAn, 54, 30); T(J.bAn, J.bTo, 28, 16);
  T(J.hip, J.fKn, 84, 56); T(J.fKn, J.fAn, 56, 32); T(J.fAn, J.fTo, 30, 18);
  T(J.sh, J.fEl, 44, 32); T(J.fEl, J.fHa, 32, 22); c.beginPath(); c.arc(J.fHa[0], J.fHa[1], 14 * k, 0, 6.283); c.fill();
}

/* ================= HEAT ART ================= */
export function heatRunner({ w = 1600, h = 900, hot = '#ff6a1a', plum = '#1a0714', pad = 0 } = {}) {
  const W = 1600, H = 900, J = RUN, rnd = rng(41);
  const out = mkCanvas(W, H), g = out.getContext('2d');
  const mask = mkCanvas(W, H); runnerSilhouette(mask.getContext('2d'), J);

  // deep plum stage
  const bg = g.createRadialGradient(W * .54, H * .46, 40, W * .54, H * .5, W * .62);
  bg.addColorStop(0, '#2e0b1c'); bg.addColorStop(.5, plum); bg.addColorStop(1, '#07030a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // halftone dots (dot-matrix surface)
  g.fillStyle = 'rgba(255,170,120,.07)';
  for (let y = 8; y < H; y += 14) for (let x = (y / 14 % 2) * 7; x < W; x += 14) { g.beginPath(); g.arc(x, y, 1.6, 0, 6.283); g.fill(); }
  // floor glow
  const fl = g.createRadialGradient(780, 775, 10, 780, 775, 400); fl.addColorStop(0, 'rgba(255,100,40,.45)'); fl.addColorStop(1, 'rgba(255,100,40,0)');
  g.save(); g.scale(1, .18); g.translate(0, 775 * (1 / .18 - 1)); g.fillStyle = fl; g.fillRect(260, 775, 1040, 1200); g.restore();
  // speed streaks
  for (let i = 0; i < 16; i++) {
    const y = 250 + rnd() * 470, x1 = 60 + rnd() * 420, len = 260 + rnd() * 520, x0 = Math.max(0, x1 - len);
    const lg = g.createLinearGradient(x0, 0, x1 + len * .35, 0); lg.addColorStop(0, 'rgba(255,110,70,0)'); lg.addColorStop(1, `rgba(255,160,100,${.12 + rnd() * .3})`);
    g.strokeStyle = lg; g.lineWidth = 1.5 + rnd() * 2.2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1 + len * .35, y); g.stroke();
  }
  g.save(); g.shadowColor = 'rgba(255,90,40,.95)'; g.shadowBlur = 80; g.globalAlpha = .55; g.drawImage(mask, 0, 0); g.restore();

  // thermal body
  const body = mkCanvas(W, H), b = body.getContext('2d');
  const base = b.createLinearGradient(0, 150, 0, 780); base.addColorStop(0, '#9a2a1c'); base.addColorStop(.55, '#8a1f1c'); base.addColorStop(1, '#43091a');
  b.fillStyle = base; b.fillRect(0, 0, W, H);
  const heat = (x, y, r, c, a) => { const rg = b.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${c},${a})`); rg.addColorStop(1, `rgba(${c},0)`); b.fillStyle = rg; b.fillRect(x - r, y - r, r * 2, r * 2); };
  heat(830, 370, 160, '255,130,50', .9); heat(842, 345, 80, '255,225,180', .6);
  heat(840, 500, 130, '255,170,60', .9); heat(715, 540, 120, '255,150,60', .75);
  heat(884, 610, 90, '255,140,50', .65); heat(610, 655, 90, '255,140,50', .65);
  heat(920, 200, 70, '255,190,120', .55); heat(960, 350, 65, '255,160,70', .55);
  const vein = (pts, wd) => { for (const [lw, col, blur] of [[wd * 2.6, 'rgba(255,80,30,.5)', 20], [wd, 'rgba(255,236,210,.95)', 7]]) {
    b.lineCap = 'round'; b.lineJoin = 'round'; b.lineWidth = lw; b.strokeStyle = col; b.shadowColor = '#ff4a1a'; b.shadowBlur = blur;
    b.beginPath(); b.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) b.lineTo(pts[i][0], pts[i][1]); b.stroke(); } };
  const twig = (x, y, a, len, wd, d) => {
    if (d <= 0) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    b.lineCap = 'round'; b.lineWidth = wd; b.strokeStyle = 'rgba(255,220,190,.8)'; b.shadowColor = '#ff4a1a'; b.shadowBlur = 8;
    b.beginPath(); b.moveTo(x, y); b.quadraticCurveTo((x + x2) / 2 + (rnd() - .5) * len * .35, (y + y2) / 2 + (rnd() - .5) * len * .35, x2, y2); b.stroke();
    twig(x2, y2, a + .45 + rnd() * .3, len * .7, wd * .75, d - 1); twig(x2, y2, a - .45 - rnd() * .3, len * .7, wd * .75, d - 1);
  };
  const lines = [[[J.neck, [850, 330], [800, 410], J.hip], 5], [[J.hip, J.fKn, J.fAn, J.fTo], 5], [[J.hip, J.bKn, J.bAn, J.bTo], 5], [[J.sh, J.fEl, J.fHa], 3.5], [[J.sh, J.bEl, J.bHa], 3.5]];
  for (const [pts, wd] of lines) { vein(pts, wd);
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1];
      for (const t of [.3, .7]) { const x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t, ang = Math.atan2(c[1] - a[1], c[0] - a[0]);
        for (const s of [-1, 1]) twig(x, y, ang + s * (1.1 + rnd() * .3), 22 + rnd() * 20, 2.2, 2); } } }
  b.shadowBlur = 0; b.globalCompositeOperation = 'destination-in'; b.drawImage(mask, 0, 0); b.globalCompositeOperation = 'source-over';
  for (let i = 3; i >= 1; i--) { g.save(); g.globalAlpha = .2 / i * 1.4; g.translate(-i * 46, 0); g.filter = 'blur(' + (i * 2) + 'px)'; g.drawImage(body, 0, 0); g.restore(); }
  g.drawImage(body, 0, 0);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .22; g.shadowColor = '#ffb48a'; g.shadowBlur = 14; g.drawImage(mask, 3, -2); g.restore();

  // the INFRA band on the front wrist: graphite pill with a row of red-orange emitter dots
  const ang = Math.atan2(J.fHa[1] - J.fEl[1], J.fHa[0] - J.fEl[0]);
  g.save(); g.translate(J.fHa[0] - 16 * Math.cos(ang), J.fHa[1] - 16 * Math.sin(ang)); g.rotate(ang);
  g.shadowColor = '#ff7a3c'; g.shadowBlur = 34; g.fillStyle = '#0b0b10'; g.strokeStyle = '#ffb48a'; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(-12, -28, 24, 56, 12); g.fill(); g.stroke();
  g.shadowBlur = 12; g.fillStyle = '#ff9a4a'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.arc(0, i * 6.5, 2.2, 0, 6.283); g.fill(); }
  g.restore();

  g.fillStyle = 'rgba(0,0,0,.14)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5);
  if (pad > 0) {
    const fin = mkCanvas(W + pad, H), f = fin.getContext('2d');
    f.fillStyle = '#07030a'; f.fillRect(0, 0, W + pad, H);
    const pg = f.createRadialGradient(pad * .5, H * .5, 10, pad * .5, H * .5, pad); pg.addColorStop(0, 'rgba(70,12,40,.55)'); pg.addColorStop(1, 'rgba(7,3,10,0)'); f.fillStyle = pg; f.fillRect(0, 0, pad + 200, H);
    f.drawImage(out, pad, 0); return fin.toDataURL('image/jpeg', .92);
  }
  if (w === W && h === H) return out.toDataURL('image/png');
  const fin = mkCanvas(w, h), f = fin.getContext('2d'); f.drawImage(out, 0, 0, w, h); return fin.toDataURL('image/png');
}

/* ================= DUOTONE FRAMES ================= */
const POSES = {
  run: (W, H) => {
    const xs = Object.values(RUN).map(p => p[0]), ys = Object.values(RUN).map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys) + 40;
    const k = Math.min(W * .74 / (x1 - x0), H * .62 / (y1 - y0)), ox = (W - (x1 - x0) * k) / 2 - x0 * k, oy = H * .12 - y0 * k;
    const J = {}; for (const n in RUN) J[n] = [RUN[n][0] * k + ox, RUN[n][1] * k + oy]; return { type: 'run', J, k };
  },
  ride: (W, H) => {
    const u = H / 1000, x = v => W * .5 + (v - 490) * u * .82, y = v => H * .5 + (v - 500) * u * .82;
    return { type: 'ride', x, y, wheelR: 150 * u * .82, J: {
      head: [x(690), y(300)], neck: [x(650), y(335)], sh: [x(625), y(365)], hip: [x(455), y(450)],
      el: [x(715), y(425)], ha: [x(775), y(455)], kn: [x(590), y(520)], an: [x(545), y(630)], to: [x(590), y(640)],
      kn2: [x(500), y(560)], an2: [x(440), y(650)], el2: [x(700), y(440)], ha2: [x(770), y(470)] } };
  },
  recover: (W, H) => {
    const u = H / 1000, x = v => W * .5 + (v - 500) * u * 1.1, y = v => H * .5 + (v - 500) * u * 1.1;
    return { type: 'recover', J: {
      head: [x(640), y(290)], neck: [x(600), y(350)], sh: [x(560), y(395)], hip: [x(430), y(600)],
      kn: [x(670), y(600)], an: [x(690), y(790)], to: [x(760), y(800)], kn2: [x(740), y(640)], an2: [x(740), y(800)],
      el: [x(640), y(520)], ha: [x(675), y(595)], el2: [x(580), y(520)], ha2: [x(690), y(610)] } };
  },
};
function drawPose(c, p) {
  c.fillStyle = '#fff'; const J = p.J;
  if (p.type === 'run') { c.save(); c.scale(1, 1); runnerSilhouette(c, J, p.k); c.restore(); return; }
  if (p.type === 'ride') {
    c.strokeStyle = '#fff'; c.lineWidth = 12; c.lineCap = 'round';
    for (const cx of [p.x(300), p.x(680)]) { c.beginPath(); c.arc(cx, p.y(650), p.wheelR, 0, 6.283); c.stroke(); }
    c.lineWidth = 11; c.beginPath(); c.moveTo(p.x(300), p.y(650)); c.lineTo(p.x(440), p.y(490)); c.lineTo(p.x(560), p.y(650)); c.lineTo(p.x(300), p.y(650));
    c.moveTo(p.x(440), p.y(490)); c.lineTo(p.x(640), p.y(480)); c.lineTo(p.x(680), p.y(650)); c.moveTo(p.x(640), p.y(480)); c.lineTo(p.x(650), p.y(430)); c.lineTo(p.x(740), p.y(440)); c.stroke();
    const s = p.wheelR / 150;
    taper(c, J.sh, J.hip, 84 * s, 70 * s); taper(c, J.neck, J.sh, 28 * s, 36 * s);
    c.beginPath(); c.ellipse(J.head[0], J.head[1], 34 * s, 40 * s, .4, 0, 6.283); c.fill();
    taper(c, J.hip, J.kn, 74 * s, 50 * s); taper(c, J.kn, J.an, 50 * s, 26 * s); taper(c, J.an, J.to, 24 * s, 14 * s);
    taper(c, J.hip, J.kn2, 70 * s, 48 * s); taper(c, J.kn2, J.an2, 48 * s, 26 * s);
    taper(c, J.sh, J.el, 38 * s, 28 * s); taper(c, J.el, J.ha, 28 * s, 18 * s);
    return;
  }
  const s = 1;
  taper(c, J.sh, J.hip, 100, 86); taper(c, J.neck, J.sh, 32, 44);
  c.beginPath(); c.ellipse(J.head[0], J.head[1], 36, 44, .9, 0, 6.283); c.fill();
  taper(c, J.hip, J.kn, 88, 60); taper(c, J.kn, J.an, 58, 32); taper(c, J.an, J.to, 30, 16);
  taper(c, J.hip, J.kn2, 84, 58); taper(c, J.kn2, J.an2, 56, 30);
  taper(c, J.sh, J.el, 46, 34); taper(c, J.el, J.ha, 34, 24); taper(c, J.sh, J.el2, 44, 32); taper(c, J.el2, J.ha2, 32, 22);
  c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.moveTo(J.sh[0] - 20, J.sh[1] - 22); c.quadraticCurveTo(J.sh[0] + 6, J.sh[1] - 70, J.sh[0] + 40, J.sh[1] - 24); c.stroke(); // towel
}

export function duotoneFrame(kind = 'run', { w = 900, h = 1125, light = '#aab4f2', mid = '#7a6fc4', dark = '#3a1236', deep = '#13071c', blur = 1, figure = null } = {}) {
  const out = mkCanvas(w, h), g = out.getContext('2d'), rnd = rng(kind === 'run' ? 11 : kind === 'ride' ? 23 : 37);
  // lit backdrop: periwinkle falling to plum, light from upper-left
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, light); bg.addColorStop(.5, mid); bg.addColorStop(1, dark);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w * .25, h * .22, 10, w * .25, h * .22, w * .8); glow.addColorStop(0, 'rgba(255,255,255,.45)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  // ground shadow
  const sh = g.createLinearGradient(0, h * .62, 0, h); sh.addColorStop(0, 'rgba(19,7,28,0)'); sh.addColorStop(1, 'rgba(19,7,28,.8)'); g.fillStyle = sh; g.fillRect(0, h * .62, w, h * .38);

  // figure silhouette
  const m = figure || mkCanvas(w, h); if (!figure) drawPose(m.getContext("2d"), POSES[kind](w, h));
  // tint the silhouette: plum body, periwinkle rim
  const fig = mkCanvas(w, h), fc = fig.getContext('2d');
  const body = fc.createLinearGradient(0, 0, w, h); body.addColorStop(0, '#4a2a74'); body.addColorStop(1, deep);
  if (figure) fc.drawImage(figure, 0, 0); else { fc.fillStyle = body; fc.fillRect(0, 0, w, h); fc.globalCompositeOperation = "destination-in"; fc.drawImage(m, 0, 0); }
  // heavy motion blur: trailing smears (left for run/ride, subtle for recover)
  const steps = kind === 'recover' ? 3 : 9;
  for (let i = steps; i >= 1; i--) { g.save(); g.globalAlpha = (kind === 'recover' ? .16 : .1) * (1 - i / (steps + 1)) * 1.8; g.filter = 'blur(' + (3 + i * 2.2 * blur) + 'px)'; g.translate(-i * (kind === 'recover' ? 4 : 22) * blur, i * 1.5); g.drawImage(fig, 0, 0); g.restore(); }
  const rim = mkCanvas(w, h), rc = rim.getContext('2d'); rc.fillStyle = light; rc.fillRect(0, 0, w, h); rc.globalCompositeOperation = 'destination-in'; rc.drawImage(m, 0, 0);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .8; g.shadowColor = light; g.shadowBlur = 18; g.drawImage(rim, 7, -5); g.restore();
  g.drawImage(fig, 0, 0);
  // speed streaks
  if (kind !== 'recover') for (let i = 0; i < 14; i++) { const y = rnd() * h * .8, x = rnd() * w * .5, len = 120 + rnd() * 340;
    const lg = g.createLinearGradient(x, 0, x + len, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, `rgba(255,255,255,${.08 + rnd() * .16})`);
    g.strokeStyle = lg; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.stroke(); }
  // warm heat bloom at the wrist/torso (a nod to the heat art)
  const hb = g.createRadialGradient(w * .62, h * .46, 0, w * .62, h * .46, w * .35); hb.addColorStop(0, 'rgba(255,92,150,.28)'); hb.addColorStop(1, 'rgba(255,92,150,0)');
  g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = hb; g.fillRect(0, 0, w, h); g.restore();
  // film grain
  const gr = g.getImageData(0, 0, w, h), d = gr.data; for (let i = 0; i < d.length; i += 4) { const n = (rnd() - .5) * 26; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(gr, 0, 0);
  return out.toDataURL('image/jpeg', .9);
}
