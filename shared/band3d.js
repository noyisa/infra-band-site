/*
 * INFRA band — procedural 3D model (no external assets).
 * Screenless graphite pill shell on a woven loop strap, 96-dot emitter array on the skin side,
 * sensor ring, flat cell, base shell. Everything is generated in code.
 *
 *   const band = createBand(canvas, { accent:'#ff5a1f', drag:true });
 *   band.setTurn(0..1)     // tilt to show the emitter face
 *   band.setExplode(0..1)  // pull the stack apart (vertical, labelled)
 *   band.setAccent('#hex'); band.setLedColors('#ff2b2b','#ffa31a'); band.pulse();
 *   band.project('array')  // -> {x,y} in canvas CSS px, for HTML callouts
 *
 * Needs an import map for "three" and "three/addons/" in the host page.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);

function weaveTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1c1d22'; g.fillRect(0, 0, 256, 256);
  const n = 16, s = 256 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const over = (x + y) % 2 === 0, gx = x * s, gy = y * s;
    const gr = over ? g.createLinearGradient(gx, gy, gx + s, gy) : g.createLinearGradient(gx, gy, gx, gy + s);
    gr.addColorStop(0, '#24262c'); gr.addColorStop(.5, '#7a7e8b'); gr.addColorStop(1, '#24262c');
    g.fillStyle = gr; g.fillRect(gx + 1, gy + 1, s - 2, s - 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.22, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.4, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createBand(canvas, opts = {}) {
  const o = { accent: '#ff5a1f', led1: '#ff2b2b', led2: '#ffa31a', drag: true, parallax: true, fov: 30, floor: true, ...opts };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return null; }
  if (!renderer.getContext()) return null;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(o.fov, 1, 0.1, 100);
  const camBase = 11;
  camera.position.set(0, 0, camBase);

  const accent = new THREE.Color(o.accent);
  scene.add(new THREE.AmbientLight(0x8890b0, 0.45));
  const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(-3, 4, 6); scene.add(key);
  const rimWarm = new THREE.PointLight(accent, 90, 30); rimWarm.position.set(4, -1, -3); scene.add(rimWarm);
  const softbox = new THREE.RectAreaLight ? null : null;
  const topKey = new THREE.DirectionalLight(0xdfe6ff, 1.2); topKey.position.set(1, 6, 2); scene.add(topKey);
  const rimCool = new THREE.PointLight(0x6b7cff, 60, 30); rimCool.position.set(-5, 2, -3); scene.add(rimCool);
  const fill = new THREE.PointLight(0xffe6d8, 40, 30); fill.position.set(2, .5, 7); scene.add(fill);

  /* ---------- materials ---------- */
  const weave = weaveTexture(); weave.repeat.set(20, 4);
  const mats = {
    graphite: new THREE.MeshPhysicalMaterial({ color: 0x17181d, roughness: .32, metalness: .35, clearcoat: 1, clearcoatRoughness: .14, sheen: .4, sheenColor: new THREE.Color(0x8b93c9), envMapIntensity: 1.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, metalness: 0, transmission: 0, transparent: true, opacity: .16, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 2.2, depthWrite: false }),
    graphiteDark: new THREE.MeshStandardMaterial({ color: 0x0f1014, roughness: .55, metalness: .4, envMapIntensity: .8 }),
    strap: new THREE.MeshStandardMaterial({ map: weave, bumpMap: weave, bumpScale: 1.4, roughness: .85, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .7 }),
    strapInner: new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 1, side: THREE.BackSide }),
    metal: new THREE.MeshStandardMaterial({ color: 0xc4c8d2, metalness: 1, roughness: .26, envMapIntensity: 1.3 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd9a43c, metalness: 1, roughness: .3, envMapIntensity: 1.2 }),
  };

  const root = new THREE.Group(); scene.add(root);
  const R = 1.3, W = .66, PS = 1.32, PZ = .74; /* thinner strap; pod squeezed across the wrist */
  const parts = {};

  /* strap: open woven loop + rounded edges + slide buckle */
  {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(R, R, W, 96, 1, true), mats.strap);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(R - .045, R - .045, W - .02, 96, 1, true), mats.strapInner);
    g.add(outer, inner);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.TorusGeometry(R - .02, .024, 10, 96), mats.graphiteDark);
      e.rotation.x = Math.PI / 2; e.position.y = s * W / 2; g.add(e);
    }
    const buckle = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.TorusGeometry(.26, .05, 10, 28), mats.graphiteDark);
    frame.scale.set(1, 1.5, 1); buckle.add(frame);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .56, 12), mats.graphiteDark);
    bar.rotation.z = Math.PI / 2; buckle.add(bar);
    const a = -2.35; buckle.position.set(Math.sin(a) * (R + .03), 0, Math.cos(a) * (R + .03));
    buckle.rotation.y = a; buckle.rotation.z = Math.PI / 2; buckle.rotation.x = 0;
    g.add(buckle);
    g.scale.set(.9, 1, 1);
    root.add(g); parts.strap = g;
  }

  /* pod parts (long axis = x). Local +y is the outward face. */
  const capsule = (r, len, sy, mat) => {
    const geo = new THREE.CapsuleGeometry(r, len, 8, 40); geo.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.scale.set(1, sy, 1); return m;
  };
  parts.shell = new THREE.Group(); parts.shell.add(capsule(.46, 1.22, .58, mats.graphite));
  { const lip = new THREE.Mesh(new THREE.TorusGeometry(.43, .012, 8, 64), mats.metal); lip.rotation.x = Math.PI / 2; lip.scale.set(2.2, 1, .98); lip.position.y = -.02; parts.shell.add(lip);
    const cap = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .55, 6, 24), mats.graphiteDark); cap.rotation.z = Math.PI / 2; cap.scale.set(1, .3, 1); cap.position.set(.42, .27, 0); parts.shell.add(cap); }
  parts.base = new THREE.Group(); parts.base.add(capsule(.42, 1.2, .2, mats.graphiteDark));
  parts.ring = new THREE.Group(); {
    const t = new THREE.Mesh(new THREE.TorusGeometry(.4, .022, 10, 56), mats.metal);
    t.rotation.x = Math.PI / 2; t.scale.set(2.05, 1, 1); parts.ring.add(t);
  }
  parts.cell = new THREE.Group(); {
    parts.cell.add(new THREE.Mesh(new RoundedBoxGeometry(1.45, .07, .5, 3, .03), mats.metal));
    for (const z of [-.1, .1]) { const tm = new THREE.Mesh(new THREE.BoxGeometry(.1, .02, .06), mats.gold); tm.position.set(.78, 0, z); parts.cell.add(tm); }
  }

  /* emitter array: plate + 16x6 = 96 emitters on the +y face */
  const COLS = 16, ROWS = 6, N = COLS * ROWS;
  parts.array = new THREE.Group();
  const plate = capsule(.29, 1.22, .13, mats.graphiteDark); parts.array.add(plate);
  const dotY = .29 * .13 + .006;
  const dotGeo = new THREE.SphereGeometry(.017, 10, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const dots = new THREE.InstancedMesh(dotGeo, dotMat, N); parts.array.add(dots);
  const haloGeo = new THREE.BufferGeometry();
  const hp = new Float32Array(N * 3), hc = new Float32Array(N * 3);
  const dummy = new THREE.Object3D(); const cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color();
  const dotX = [];
  let i = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const x = lerp(-.78, .78, c / (COLS - 1)), z = lerp(-.2, .2, r / (ROWS - 1));
    dotX.push((x + .78) / 1.56);
    dummy.position.set(x, dotY, z); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix);
    hp[i * 3] = x; hp[i * 3 + 1] = dotY + .004; hp[i * 3 + 2] = z; i++;
  }
  haloGeo.setAttribute('position', new THREE.BufferAttribute(hp, 3));
  haloGeo.setAttribute('color', new THREE.BufferAttribute(hc, 3));
  const haloMat = new THREE.PointsMaterial({ map: glowTexture(), size: .2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, opacity: .9 });
  const halo = new THREE.Points(haloGeo, haloMat); parts.array.add(halo);
  { const lens = capsule(.285, 1.2, .13, mats.glass); lens.position.y = .004; lens.renderOrder = 3; parts.array.add(lens); }
  function paintLeds() {
    cA.set(o.led1); cB.set(o.led2);
    for (let k = 0; k < N; k++) {
      cT.copy(cA).lerp(cB, dotX[k]);
      const b = .75 + .25 * Math.sin(k * 1.7);
      dots.setColorAt(k, cT.clone().multiplyScalar(1.6 * b));
      hc[k * 3] = cT.r * b; hc[k * 3 + 1] = cT.g * b; hc[k * 3 + 2] = cT.b * b;
    }
    dots.instanceColor.needsUpdate = true; haloGeo.attributes.color.needsUpdate = true;
  }
  paintLeds();

  for (const k of ['shell', 'array', 'ring', 'cell', 'base']) { parts[k].scale.set(PS, PS, PS * PZ); root.add(parts[k]); }

  /* assembled vs exploded transforms */
  const Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  const T = {
    shell: { a: [0, R + .36, 0, Q(0, 0, 0)], e: [0, 3.5, 0, Q(0, 0, 0)] },
    cell: { a: [0, R + .32, 0, Q(0, 0, 0)], e: [0, .78, 0, Q(0, 0, 0)] },
    base: { a: [0, R + .16, 0, Q(0, 0, 0)], e: [0, -.08, 0, Q(0, 0, 0)] },
    ring: { a: [0, R + .04, 0, Q(0, 0, 0)], e: [0, 1.58, 0, Q(0, 0, 0)] },
    array: { a: [0, R - .03, 0, Q(Math.PI, 0, 0)], e: [0, 2.4, 0, Q(0, 0, 0)] },
    strap: { a: [0, 0, 0, Q(Math.PI / 2, 0, 0)], e: [0, -1.75, 0, Q(0, 0, 0)] },
  };

  /* floor glow */
  let floor = null;
  if (o.floor) {
    floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: floorTexture(), color: accent, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2.6; scene.add(floor);
  }

  /* ---------- state + loop ---------- */
  const dragQ = new THREE.Quaternion(), baseQ = new THREE.Quaternion(), baseE = new THREE.Euler(0, 0, 0, 'XYZ'), qa = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), IDQ = new THREE.Quaternion();
  let lastTouch = -99;
  const st = { vx: 0, vy: 0, turn: 0, explode: 0, expT: 0, pulse: 0, led: 1, dragYaw: 0, vel: 0, mx: 0, my: 0, scale: 1, offX: 0, offY: 0, yawBase: 0 };
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let inFrame = false, w = 1, h = 1, visible = true, raf = 0, last = performance.now(), time = 0;
  const callbacks = [];
  const v3 = new THREE.Vector3();

  function layout() {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = camBase * Math.max(1, 1 / camera.aspect * .95);
    camera.updateProjectionMatrix();
  }

  function frame(now) {
    raf = 0; inFrame = true;
    if (!visible) { inFrame = false; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
    st.expT += (st.explode - st.expT) * (1 - Math.exp(-dt * 5));
    const e = smooth(clamp(st.expT, 0, 1));
    for (const k in T) {
      const p = parts[k], A = T[k].a, E = T[k].e;
      p.position.set(lerp(A[0], E[0], e), lerp(A[1], E[1], e), lerp(A[2], E[2], e));
      p.quaternion.copy(A[3]).slerp(E[3], e);
    }
    if (!dragging) {
      if (Math.abs(st.vx) + Math.abs(st.vy) > 1e-4) { dragQ.premultiply(qa.setFromAxisAngle(AY, st.vx)).premultiply(qa.setFromAxisAngle(AX, st.vy)); const d = Math.pow(.06, dt); st.vx *= d; st.vy *= d; }
      else if (time - lastTouch > 3) dragQ.slerp(IDQ, 1 - Math.exp(-dt * .8)); /* ease back to the resting pose once left alone */
    }
    const turn = smooth(clamp(st.turn, 0, 1));
    const pitchT = lerp(.2, -.95, turn), yawT = lerp(-.72, -.42, turn);
    const idle = reduced ? 0 : Math.sin(time * .5) * .1;
    baseE.set(lerp(pitchT, .72, e) + (o.parallax ? st.my * .06 : 0), lerp(yawT, 0, e) + idle + st.yawBase + (o.parallax ? st.mx * .12 : 0), 0);
    baseQ.setFromEuler(baseE); root.quaternion.copy(dragQ).multiply(baseQ);
    const sc = lerp(1, .74, e) * st.scale;
    root.scale.setScalar(sc);
    root.position.set(st.offX, lerp(0, -.85, e) + st.offY + (reduced ? 0 : Math.sin(time * .9) * .05), 0);
    const breathe = .78 + .22 * Math.sin(time * 2.2) + st.pulse * .6;
    haloMat.opacity = clamp(.55 * breathe * st.led, 0, 1.2); haloMat.size = .2 * (1 + st.pulse * .5);
    st.pulse = Math.max(0, st.pulse - dt * 1.6);
    if (floor) floor.material.opacity = .28 + .1 * breathe;
    for (const cb of callbacks) cb(dt, time);
    renderer.render(scene, camera);
    inFrame = false;
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && visible && !inFrame) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const ro = new ResizeObserver(() => { layout(); wake(); }); ro.observe(canvas);
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) wake(); else { cancelAnimationFrame(raf); raf = 0; } });
  io.observe(canvas);
  layout(); wake();

  /* drag to spin + parallax */
  let dragging = false, lx = 0, ly = 0;
  const down = ev => { if (!o.drag || ev.button > 0) return; dragging = true; lx = ev.clientX; ly = ev.clientY; st.vx = st.vy = 0; lastTouch = time; try { canvas.setPointerCapture(ev.pointerId); } catch (_) {} canvas.style.cursor = 'grabbing'; };
  const move = ev => {
    if (dragging) { const dx = ev.clientX - lx, dy = ev.clientY - ly; lx = ev.clientX; ly = ev.clientY; st.vx = dx * .012; st.vy = dy * .012; dragQ.premultiply(qa.setFromAxisAngle(AY, st.vx)).premultiply(qa.setFromAxisAngle(AX, st.vy)); lastTouch = time; }
    const r = canvas.getBoundingClientRect(); st.mx = clamp(((ev.clientX - r.left) / r.width) * 2 - 1, -1, 1); st.my = clamp(((ev.clientY - r.top) / r.height) * 2 - 1, -1, 1);
  };
  const up = () => { if (dragging) lastTouch = time; dragging = false; canvas.style.cursor = o.drag ? 'grab' : ''; };
  canvas.style.touchAction = 'pan-y'; if (o.drag) canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);

  return {
    THREE, scene, camera, root, parts,
    setTurn(t) { st.turn = t; wake(); },
    setExplode(t) { st.explode = t; wake(); },
    setAccent(hex) { accent.set(hex); rimWarm.color.copy(accent); if (floor) floor.material.color.copy(accent); wake(); },
    setLedColors(a, b) { o.led1 = a; o.led2 = b; paintLeds(); wake(); },
    setLed(v) { st.led = v; wake(); },
    setView({ x, y, scale, yaw } = {}) { if (x !== undefined) st.offX = x; if (y !== undefined) st.offY = y; if (scale !== undefined) st.scale = scale; if (yaw !== undefined) st.yawBase = yaw; wake(); },
    pulse() { st.pulse = 1; wake(); },
    onFrame(cb) { callbacks.push(cb); },
    project(name, local) {
      const p = parts[name]; if (!p) return null;
      v3.set(local ? local[0] : 0, local ? local[1] : 0, local ? local[2] : 0);
      p.localToWorld(v3); v3.project(camera);
      return { x: (v3.x * .5 + .5) * w, y: (-v3.y * .5 + .5) * h, visible: v3.z < 1 };
    },
    get explodeValue() { return smooth(clamp(st.expT, 0, 1)); },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      canvas.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      renderer.dispose(); pmrem.dispose();
    },
  };
}
