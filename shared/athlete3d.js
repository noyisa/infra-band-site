/*
 * INFRA athlete art v2: a posed 3D mannequin, lit like a studio shoot and rendered offscreen with three.js.
 * No photos, no external assets. Everything is geometry and light.
 *
 *   renderFigure(kind, {w,h,style,fit,palette}) -> { canvas, J2 } | null   kind: 'run' | 'ride' | 'recover'
 *       style 'duo'  : periwinkle key, plum shadow, pink rim (for the duotone frames)
 *       style 'heat' : thermal ramp (plum -> crimson -> orange -> cream), hot core, cool edges
 *   heatRunner3d({pad}) -> dataURL | null   full heat-art composition (same look as the old heatRunner, but with a lit 3D body)
 *   dispose()           -> release the offscreen WebGL context
 *
 * Needs the host page's import map for "three". Returns null when WebGL is unavailable so callers can fall back.
 */
import * as THREE from 'three';

const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rng = seed => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

/* ---------- renderer (one shared offscreen context) ---------- */
let R = null;
function getRenderer(w, h) {
  if (!R) {
    try { R = new THREE.WebGLRenderer({ canvas: mkCanvas(4, 4), alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return null; }
    if (!R.getContext()) { R = null; return null; }
    R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.setClearColor(0x000000, 0); R.setPixelRatio(1);
  }
  R.setSize(w, h, false);
  return R;
}
export function dispose() { if (R) { R.getContext()?.getExtension('WEBGL_lose_context')?.loseContext(); R.dispose(); R = null; } }

/* ---------- geometry helpers ---------- */
const pl = keys => t => { let k = 0; while (k < keys.length - 2 && t > keys[k + 1][0]) k++; const [t0, r0] = keys[k], [t1, r1] = keys[k + 1]; const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); return r0 + (r1 - r0) * (u * u * (3 - 2 * u)); };
function lathe(fn, n = 22) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector2(fn(t), t)); } return new THREE.LatheGeometry(pts, 28); }
function limb(g, A, B, fn, mat, { sx = 1, sz = 1 } = {}) {
  const a = V3(...A), d = V3(...B).sub(a), len = d.length();
  const m = new THREE.Mesh(lathe(fn), mat); m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.scale.set(sx, len, sz); g.add(m); return m;
}
function ball(g, P, r, mat, s = [1, 1, 1], rotZ = 0) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat); m.position.set(P[0], P[1], P[2] || 0); m.scale.set(...s); m.rotation.z = rotZ; g.add(m); return m; }
function rod(g, A, B, r, mat) {
  const a = V3(A[0], A[1], A[2] || 0), d = V3(B[0], B[1], B[2] || 0).sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 14), mat); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.scale.y = len; g.add(m); return m;
}
/* two-bone IK in the x-y plane; bend = +1 puts the knee/elbow to the left of the hip->target line */
function ik(H, A, L1, L2, bend = 1, z = 0) {
  const dx = A[0] - H[0], dy = A[1] - H[1]; let d = Math.hypot(dx, dy); d = Math.min(d, L1 + L2 - 1e-3);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), ux = dx / d, uy = dy / d;
  return [H[0] + ux * a - uy * h * bend, H[1] + uy * a + ux * h * bend, z];
}
const mid = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, (A[2] || 0) + ((B[2] || 0) - (A[2] || 0)) * t];

/* ---------- the athlete ---------- */
function human(g, M, S) {
  // torso + pelvis + neck + head
  limb(g, S.pelvis, S.neck, pl([[0, .15], [.28, .135], [.72, .2], [1, .15]]), M("torso"), { sx: .95, sz: 1.35 });
  ball(g, S.pelvis, .15, M('torso'), [.95, .85, 1.3]);
  limb(g, S.neck, mid(S.neck, S.head, .75), pl([[0, .052], [1, .046]]), M('neck'));
  ball(g, S.head, .1, M('head'), [1, 1.25, .88], S.tilt || 0);
  if (S.helmet) ball(g, [S.head[0] - .035, S.head[1] + .022, 0], .12, M('helmet'), [1.55, .98, .9], S.tilt || 0);
  for (const s of ['N', 'F']) {
    const sh = S['sh' + s], el = S['el' + s], ha = S['ha' + s], hip = S['hip' + s], kn = S['kn' + s], an = S['an' + s], to = S['to' + s];
    ball(g, sh, .068, M('arm'));
    limb(g, sh, el, pl([[0, .054], [.4, .057], [1, .041]]), M('arm')); ball(g, el, .042, M('arm'));
    limb(g, el, ha, pl([[0, .043], [.3, .046], [1, .031]]), M('fore')); ball(g, ha, .037, M('hand'), [1.25, 1, .8]);
    ball(g, hip, .098, M('thigh'));
    limb(g, hip, kn, pl([[0, .098], [.35, .09], [1, .059]]), M('thigh')); ball(g, kn, .058, M('thigh'));
    limb(g, kn, an, pl([[0, .057], [.22, .064], [.55, .046], [1, .034]]), M('shin')); ball(g, an, .036, M('foot'));
    limb(g, an, to, pl([[0, .036], [1, .022]]), M('foot'), { sz: .85 });
  }
}
function bike(g, mat, K, wheelMat) {
  for (const c of [K.rw, K.fw]) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(.335, .021, 14, 72), mat); tire.position.set(c[0], c[1], 0); g.add(tire);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(.318, .318, .022, 56), wheelMat); disc.rotation.x = Math.PI / 2; disc.position.set(c[0], c[1], 0); g.add(disc);
    ball(g, [c[0], c[1], 0], .026, mat);
  }
  rod(g, K.bb, K.seat, .017, mat); rod(g, K.bb, K.headB, .022, mat); rod(g, K.seat, K.headT, .017, mat);
  rod(g, K.rw, K.bb, .011, mat); rod(g, K.rw, K.seat, .011, mat); rod(g, K.headB, K.fw, .014, mat);
  rod(g, K.headT, K.stem, .018, mat); rod(g, K.stem, K.hood, .014, mat); rod(g, K.hood, K.drop1, .014, mat); rod(g, K.drop1, K.drop2, .014, mat);
  rod(g, K.crankA, K.crankB, .011, mat);
  ball(g, [K.seat[0] - .03, K.seat[1] + .02, 0], .1, mat, [1, .2, .55]);
  for (const p of [K.pedN, K.pedF]) ball(g, p, .028, mat, [1.9, .5, 1.1]);
}

/* ---------- poses (x forward, y up; z is lateral, N = near the camera) ---------- */
function posRun() {
  const S = {
    pelvis: [0, 1.0, 0], neck: [.27, 1.5, 0], head: [.39, 1.68, 0], tilt: -.28,
    shN: [.27, 1.47, .19], shF: [.27, 1.47, -.19], hipN: [.01, .98, .09], hipF: [.01, .98, -.09],
    // lead leg (near): knee up, shin back; trailing leg (far): pushed off behind
    knN: [.56, 1.16, .1], anN: [.46, .70, .1], toN: [.58, .62, .1],
    knF: [-.36, .76, -.1], anF: [-.70, .50, -.1], toF: [-.83, .43, -.1],
    // arms swing opposite to the legs
    elN: [.01, 1.38, .21], haN: [.14, 1.13, .21], elF: [.52, 1.33, -.21], haF: [.66, 1.56, -.21],
  };
  return { S, kind: 'run' };
}
function posRide() {
  const K = { rw: [-.52, .335], fw: [.5, .335], bb: [-.02, .3], seat: [-.2, .98], headT: [.4, .8], headB: [.44, .62], stem: [.49, .84], hood: [.58, .82], drop1: [.62, .72], drop2: [.54, .68] };
  const th = .86; K.crankA = [K.bb[0] + .17 * Math.sin(th), K.bb[1] - .17 * Math.cos(th)]; K.crankB = [K.bb[0] - .17 * Math.sin(th), K.bb[1] + .17 * Math.cos(th)];
  K.pedN = [...K.crankA, .12]; K.pedF = [...K.crankB, -.12];
  const hipN = [-.2, 1.06, .09], hipF = [-.2, 1.06, -.09], aN = [K.pedN[0] - .02, K.pedN[1] + .09], aF = [K.pedF[0] - .02, K.pedF[1] + .09];
  const shN = [.2, 1.31, .19], shF = [.2, 1.31, -.19], hand = [.57, .83];
  const S = {
    pelvis: [-.2, 1.06, 0], neck: [.22, 1.33, 0], head: [.39, 1.37, 0], tilt: -.55, helmet: true,
    shN, shF, hipN, hipF,
    knN: ik(hipN, aN, .43, .43, 1, .1), anN: [...aN, .1], toN: [aN[0] + .13, aN[1] - .035, .1],
    knF: ik(hipF, aF, .43, .43, 1, -.1), anF: [...aF, -.1], toF: [aF[0] + .13, aF[1] - .035, -.1],
    elN: ik(shN, hand, .3, .3, -1, .2), haN: [...hand, .17], elF: ik(shF, hand, .3, .3, -1, -.2), haF: [...hand, -.17],
  };
  return { S, K, kind: 'ride' };
}
function posRecover() {
  const S = {
    pelvis: [0, .15, 0], neck: [.3, .64, 0], head: [.47, .7, 0], tilt: -1.0,
    shN: [.3, .6, .19], shF: [.3, .6, -.19], hipN: [0, .14, .09], hipF: [0, .14, -.09],
    // near leg stretched out along the floor; far leg folded in
    knN: [.5, .11, .1], anN: [.98, .1, .1], toN: [1.08, .2, .1],
    knF: [.34, .42, -.24], anF: [.1, .08, -.16], toF: [.28, .07, -.2],
    elN: [.6, .46, .2], haN: [.9, .24, .12], elF: [.58, .42, -.2], haF: [.88, .22, -.12],
  };
  return { S, kind: 'recover' };
}
const POSE = { run: posRun, ride: posRide, recover: posRecover };

/* ---------- materials ---------- */
const HOT = { torso: .95, thigh: .9, shin: .72, arm: .62, fore: .5, head: .55, neck: .6, foot: .38, hand: .42, helmet: .3 };
function thermalMat(hot) {
  return new THREE.ShaderMaterial({
    uniforms: { uHot: { value: hot } },
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vN; uniform float uHot;
      vec3 ramp(float t){
        vec3 c0=vec3(.16,.04,.11), c1=vec3(.55,.09,.12), c2=vec3(1.,.29,.10), c3=vec3(1.,.62,.23), c4=vec3(1.,.9,.69);
        if(t<.25) return mix(c0,c1,t/.25); if(t<.5) return mix(c1,c2,(t-.25)/.25); if(t<.78) return mix(c2,c3,(t-.5)/.28); return mix(c3,c4,min(1.,(t-.78)/.22));
      }
      void main(){
        vec3 n = normalize(vN); float ndv = max(n.z, 0.); float core = pow(ndv, .75);
        float key = max(dot(n, normalize(vec3(-.45,.6,.65))), 0.);
        float t = uHot * (.46 + .5 * core) + .14 * key - .06;
        gl_FragColor = vec4(ramp(clamp(t, 0., 1.)), 1.);
      }`,
  });
}
function duoMaterials(pal) {
  const body = new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.body), roughness: .58, metalness: 0 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1230, roughness: .4, metalness: .35 });
  const glossy = new THREE.MeshStandardMaterial({ color: 0x2b2147, roughness: .22, metalness: .5 });
  return { body, dark, glossy };
}

/* ---------- render ---------- */
export function renderFigure(kind = 'run', { w = 800, h = 1100, style = 'duo', fit = {}, palette = {} } = {}) {
  const r = getRenderer(w, h); if (!r) return null;
  const pal = { body: '#46338a', light: '#aab4f2', mid: '#7a6fc4', dark: '#3a1236', rim: '#ff7ab8', ...palette };
  const scene = new THREE.Scene(), g = new THREE.Group(); scene.add(g);
  const P = POSE[kind](), S = P.S;
  let M, extra = null;
  if (style === 'heat') {
    const cache = {}; M = n => cache[n] || (cache[n] = thermalMat(HOT[n] ?? .6));
    if (P.K) extra = { mat: thermalMat(.25) };
  } else {
    const m = duoMaterials(pal);
    M = () => m.body; /* helmet and head share the body colour */
    extra = { mat: m.dark, wheel: m.dark };
    scene.add(new THREE.HemisphereLight(new THREE.Color(pal.light), new THREE.Color(pal.dark), .8));
    const key = new THREE.DirectionalLight(0xeef0ff, 2.6); key.position.set(-3, 4, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color(pal.rim), 3.4); rim.position.set(5, 2, -5); scene.add(rim);
    const top = new THREE.DirectionalLight(new THREE.Color(pal.light), 1.1); top.position.set(0, 6, -1); scene.add(top);
  }
  human(g, M, S);
  if (P.K) bike(g, style === 'heat' ? extra.mat : extra.mat, P.K, extra.wheel || extra.mat);

  // frame the figure: world point -> pixel, orthographic, side-on
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(V3(0, 0, 0)), ctr = box.getCenter(V3(0, 0, 0));
  const maxW = fit.maxW ?? w * .74, maxH = fit.maxH ?? h * .64, fx = fit.cx ?? w * .5, fy = fit.cy ?? h * .46;
  const s = Math.min(maxW / size.x, maxH / size.y);
  const camX = ctr.x - (fx - w / 2) / s, camY = ctr.y + (fy - h / 2) / s;
  const cam = new THREE.OrthographicCamera(-w / (2 * s), w / (2 * s), h / (2 * s), -h / (2 * s), .1, 60); cam.position.set(camX, camY, 12); cam.lookAt(camX, camY, 0);
  r.render(scene, cam);
  const out = mkCanvas(w, h); out.getContext('2d').drawImage(r.domElement, 0, 0);
  const J2 = {}; for (const k in S) if (Array.isArray(S[k])) J2[k] = [w / 2 + (S[k][0] - camX) * s, h / 2 - (S[k][1] - camY) * s];
  J2._s = s;
  scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  return { canvas: out, J2 };
}

/* ---------- heat art: composed scene around the thermal figure ---------- */
export function heatRunner3d({ pad = 0, plum = '#1a0714', clean = false, portrait = false } = {}) {
  const W = portrait ? 900 : 1600, H = portrait ? 1100 : 900, rnd = rng(41);
  const fig = renderFigure('run', { w: W, h: H, style: 'heat', fit: portrait ? { cx: W * .5, cy: H * .36, maxW: W * .78, maxH: H * .46 } : { cx: W * .49, cy: H * .5, maxW: W * .6, maxH: H * .82 } });
  if (!fig) return null;
  const J = fig.J2, out = mkCanvas(W, H), g = out.getContext('2d');

  const bg = g.createRadialGradient(W * .54, H * .46, 40, W * .54, H * .5, W * .62); bg.addColorStop(0, '#2e0b1c'); bg.addColorStop(.5, plum); bg.addColorStop(1, '#07030a');
  g.fillStyle = clean ? "#07030a" : bg; g.fillRect(0, 0, W, H);
  if (!clean) g.fillStyle = 'rgba(255,170,120,.07)'; for (let y = clean ? H : 8; y < H; y += 14) for (let x = (y / 14 % 2) * 7; x < W; x += 14) { g.beginPath(); g.arc(x, y, 1.6, 0, 6.283); g.fill(); }
  const fy = Math.max(J.toN[1], J.toF[1], J.anN[1]) + 30;
  const fl = g.createRadialGradient(W * .49, fy, 10, W * .49, fy, 420); fl.addColorStop(0, 'rgba(255,100,40,.5)'); fl.addColorStop(1, 'rgba(255,100,40,0)');
  if (!clean) { g.save(); g.translate(0, fy); g.scale(1, .16); g.translate(0, -fy); g.fillStyle = fl; g.fillRect(W * .49 - 520, fy - 520, 1040, 1040); g.restore(); }
  for (let i = 0; i < (clean ? 0 : 16); i++) {
    const y = 250 + rnd() * 470, x1 = 60 + rnd() * 420, len = 260 + rnd() * 520, x0 = Math.max(0, x1 - len);
    const lg = g.createLinearGradient(x0, 0, x1 + len * .35, 0); lg.addColorStop(0, 'rgba(255,110,70,0)'); lg.addColorStop(1, `rgba(255,160,100,${.12 + rnd() * .3})`);
    g.strokeStyle = lg; g.lineWidth = 1.5 + rnd() * 2.2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1 + len * .35, y); g.stroke();
  }
  // aura + motion ghosts
  if (!clean) { g.save(); g.shadowColor = 'rgba(255,90,40,.95)'; g.shadowBlur = 90; g.globalAlpha = .5; g.drawImage(fig.canvas, 0, 0); g.restore(); }
  for (let i = clean ? 0 : 3; i >= 1; i--) { g.save(); g.globalAlpha = .2 / i * 1.4; g.translate(-i * 46, 0); g.filter = 'blur(' + (i * 2) + 'px)'; g.drawImage(fig.canvas, 0, 0); g.restore(); }

  // body with glowing vessels, clipped to the figure
  const body = mkCanvas(W, H), b = body.getContext('2d'); b.drawImage(fig.canvas, 0, 0); b.globalCompositeOperation = 'source-atop';
  const vein = (pts, wd) => { for (const [lw, col, blur] of [[wd * 2.6, 'rgba(255,80,30,.5)', 20], [wd, 'rgba(255,236,210,.95)', 7]]) {
    b.lineCap = 'round'; b.lineJoin = 'round'; b.lineWidth = lw; b.strokeStyle = col; b.shadowColor = '#ff4a1a'; b.shadowBlur = blur;
    b.beginPath(); b.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) b.lineTo(pts[i][0], pts[i][1]); b.stroke(); } };
  const twig = (x, y, a, len, wd, d) => {
    if (d <= 0) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    b.lineCap = 'round'; b.lineWidth = wd; b.strokeStyle = 'rgba(255,220,190,.8)'; b.shadowColor = '#ff4a1a'; b.shadowBlur = 8;
    b.beginPath(); b.moveTo(x, y); b.quadraticCurveTo((x + x2) / 2 + (rnd() - .5) * len * .35, (y + y2) / 2 + (rnd() - .5) * len * .35, x2, y2); b.stroke();
    twig(x2, y2, a + .45 + rnd() * .3, len * .7, wd * .75, d - 1); twig(x2, y2, a - .45 - rnd() * .3, len * .7, wd * .75, d - 1);
  };
  const k = J._s / 420;
  const lines = [[[J.neck, mid2(J.neck, J.pelvis, .5), J.pelvis], 5], [[J.hipN, J.knN, J.anN, J.toN], 5], [[J.hipF, J.knF, J.anF, J.toF], 5], [[J.shN, J.elN, J.haN], 3.5], [[J.shF, J.elF, J.haF], 3.5]];
  for (const [pts, wd] of lines) { vein(pts, wd * k);
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1];
      for (const t of [.3, .7]) { const x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t, ang = Math.atan2(c[1] - a[1], c[0] - a[0]);
        for (const sgn of [-1, 1]) twig(x, y, ang + sgn * (1.1 + rnd() * .3), (22 + rnd() * 20) * k, 2.2 * k, 2); } } }
  g.drawImage(body, 0, 0);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .2; g.shadowColor = '#ffb48a'; g.shadowBlur = 14; g.drawImage(fig.canvas, 3, -2); g.restore();

  // the INFRA band on the forward wrist: graphite pill, red-orange emitter dots
  const ang = Math.atan2(J.haF[1] - J.elF[1], J.haF[0] - J.elF[0]), bs = k * 1.05;
  g.save(); g.translate(J.haF[0] - 20 * k * Math.cos(ang), J.haF[1] - 20 * k * Math.sin(ang)); g.rotate(ang); g.scale(bs, bs);
  g.shadowColor = '#ff7a3c'; g.shadowBlur = 34; g.fillStyle = '#0b0b10'; g.strokeStyle = '#ffb48a'; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(-12, -28, 24, 56, 12); g.fill(); g.stroke();
  g.shadowBlur = 12; g.fillStyle = '#ff9a4a'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.arc(0, i * 6.5, 2.2, 0, 6.283); g.fill(); }
  g.restore();

  if (!clean) g.fillStyle = 'rgba(0,0,0,.14)'; for (let y = clean ? H : 0; y < H; y += 4) g.fillRect(0, y, W, 1.5);
  if (pad > 0) {
    const fin = mkCanvas(W + pad, H), f = fin.getContext('2d');
    f.fillStyle = '#07030a'; f.fillRect(0, 0, W + pad, H);
    const pg = f.createRadialGradient(pad * .5, H * .5, 10, pad * .5, H * .5, pad); pg.addColorStop(0, clean ? 'rgba(7,3,10,0)' : 'rgba(70,12,40,.55)'); pg.addColorStop(1, 'rgba(7,3,10,0)'); f.fillStyle = pg; f.fillRect(0, 0, pad + 200, H);
    f.drawImage(out, pad, 0); return fin.toDataURL('image/jpeg', .92);
  }
  return out.toDataURL('image/png');
}
function mid2(A, B, t) { return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; }
