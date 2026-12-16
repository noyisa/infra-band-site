/* Small SVG/DOM widget factories shared by the three INFRA designs. All return markup strings or elements. */

/* 5x7 dot-matrix font (digits + a few symbols) */
const FONT = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};
export function dotMatrix(text, { dot = 5, gap = 3, on = '#fff', off = 'rgba(255,255,255,.12)' } = {}) {
  const chars = String(text).split(''), cw = 5 * (dot + gap) + gap * 2;
  const W = chars.length * cw, H = 7 * (dot + gap);
  let d = '';
  chars.forEach((ch, ci) => {
    const g = FONT[ch] || FONT[' '];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      const lit = g[r][c] === '1';
      d += `<circle cx="${ci * cw + c * (dot + gap) + dot / 2}" cy="${r * (dot + gap) + dot / 2}" r="${dot / 2}" fill="${lit ? on : off}"/>`;
    }
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${text}" style="display:block;overflow:visible">${d}</svg>`;
}

/* tick ruler: horizontal ruler with a marker. returns an element; setValue(0..1) */
export function tickRuler({ ticks = 48, label = '', accent = '#c6f432' } = {}) {
  const el = document.createElement('div'); el.className = 'tickruler';
  let t = ''; for (let i = 0; i < ticks; i++) t += `<i class="${i % 6 === 0 ? 'maj' : ''}"></i>`;
  el.innerHTML = `<div class="ticks">${t}</div><b class="mark" style="--a:${accent}"></b>${label ? `<span class="lab">${label}</span>` : ''}`;
  const mark = el.querySelector('.mark');
  el.setValue = v => { mark.style.left = (Math.min(1, Math.max(0, v)) * 100) + '%'; };
  el.setValue(.5); return el;
}

/* segmented capsule bar: setValue(0..1) lights segments */
export function segBar({ n = 28, accent = '#ff7a3c' } = {}) {
  const el = document.createElement('div'); el.className = 'segbar'; el.style.setProperty('--a', accent);
  el.innerHTML = Array.from({ length: n }, () => '<i></i>').join('');
  const segs = [...el.children];
  el.setValue = v => { const k = Math.round(Math.min(1, Math.max(0, v)) * n); segs.forEach((s, i) => s.classList.toggle('on', i < k)); };
  return el;
}

/* arc ring with head dot. setValue(0..1) */
export function ring({ size = 150, stroke = 12, a = '#ff7a3c', b = '#ffb86b', track = 'rgba(255,255,255,.08)' } = {}) {
  const r = (size - stroke) / 2 - 2, C = 2 * Math.PI * r, id = 'rg' + Math.random().toString(36).slice(2, 7);
  const el = document.createElement('div'); el.className = 'ringw'; el.style.width = size + 'px'; el.style.height = size + 'px';
  el.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><defs><linearGradient id="${id}" x1="0" x2="1" y1="1" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <g transform="rotate(-90 ${size / 2} ${size / 2})"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}"/>
  <circle class="arc" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></g>
  <circle class="head" r="${stroke / 2 + 1.5}" fill="#fff"/></svg><div class="in"></div>`;
  const arc = el.querySelector('.arc'), head = el.querySelector('.head');
  el.setValue = v => {
    v = Math.min(1, Math.max(0, v)); arc.style.strokeDashoffset = C * (1 - v);
    const ang = v * 2 * Math.PI - Math.PI / 2; head.setAttribute('cx', size / 2 + r * Math.cos(ang)); head.setAttribute('cy', size / 2 + r * Math.sin(ang));
  };
  el.setValue(.7); return el;
}

/* twin-sine heart-rate line on a canvas; returns {el, setBpm(), setColors(a,b), stop()} */
export function hrLine({ w = 320, h = 90, a = '#ff7a3c', b = '#ffb86b' } = {}) {
  const el = document.createElement('canvas'); el.width = w * 2; el.height = h * 2; el.style.width = w + 'px'; el.style.height = h + 'px';
  const g = el.getContext('2d'); let bpm = 72, t = 0, raf = 0, ca = a, cb = b, vis = true;
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(draw); }); io.observe(el);
  function draw() {
    raf = 0; if (!vis) return; t += bpm / 60 / 60;
    g.clearRect(0, 0, el.width, el.height); g.lineWidth = 3; g.lineCap = 'round';
    for (const [col, ph, amp, alpha] of [[ca, 0, 1, 1], [cb, 1.6, .7, .55]]) {
      g.strokeStyle = col; g.globalAlpha = alpha; g.beginPath();
      for (let x = 0; x <= el.width; x += 3) {
        const u = x / el.width, beat = Math.pow(Math.max(0, Math.sin((u * 6 - t * 2.2 + ph) * Math.PI)), 12) * 1.6;
        const y = el.height / 2 - (Math.sin(u * 9 - t * 3 + ph) * .22 + beat * (.9 + .2 * Math.sin(ph))) * amp * el.height * .3;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      } g.stroke();
    }
    g.globalAlpha = 1; raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);
  return { el, setBpm(v) { bpm = v; }, setColors(x, y) { ca = x; cb = y; }, stop() { cancelAnimationFrame(raf); io.disconnect(); } };
}

/* equaliser bars. setLevel(0..1) */
export function equalizer({ n = 22, accent = '#ff7a3c' } = {}) {
  const el = document.createElement('div'); el.className = 'eq'; el.style.setProperty('--a', accent);
  el.innerHTML = Array.from({ length: n }, () => '<i></i>').join('');
  const bars = [...el.children]; let level = .6, raf = 0, t = 0, vis = true;
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(tick); }); io.observe(el);
  function tick() { raf = 0; if (!vis) return; t += .05; bars.forEach((b, i) => { const v = .18 + level * (.5 + .5 * Math.sin(t * (1.2 + (i % 5) * .35) + i * .7)); b.style.height = Math.min(100, v * 100) + '%'; }); raf = requestAnimationFrame(tick); }
  raf = requestAnimationFrame(tick);
  el.setLevel = v => { level = v; }; return el;
}

/* tick dial stopwatch: running seconds hand */
export function dial({ size = 150, accent = '#ff7a3c' } = {}) {
  const el = document.createElement('div'); el.className = 'dialw'; el.style.width = size + 'px'; el.style.height = size + 'px'; el.style.setProperty('--a', accent);
  let ticks = ''; for (let i = 0; i < 60; i++) { const maj = i % 5 === 0; ticks += `<line x1="50" y1="${maj ? 4 : 6}" x2="50" y2="${maj ? 13 : 10}" transform="rotate(${i * 6} 50 50)" stroke="${maj ? '#fff' : 'rgba(255,255,255,.35)'}" stroke-width="${maj ? 1.6 : .8}"/>`; }
  el.innerHTML = `<svg viewBox="0 0 100 100" width="${size}" height="${size}">${ticks}<line class="hand" x1="50" y1="50" x2="50" y2="14" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/><circle cx="50" cy="50" r="3" fill="${accent}"/></svg><div class="digits">00:00</div>`;
  const hand = el.querySelector('.hand'), digits = el.querySelector('.digits'); let t0 = performance.now(), raf = 0, vis = true;
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(tick); }); io.observe(el);
  function tick(n) { raf = 0; if (!vis) return; const s = ((n - t0) / 1000) * 6; hand.setAttribute('transform', `rotate(${(s % 60) * 6} 50 50)`);
    const sec = Math.floor((n - t0) / 1000) % 3600; digits.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); raf = requestAnimationFrame(tick); }
  raf = requestAnimationFrame(tick); return el;
}

/* count-up / ease number to target on an element */
export function tween(el, to, { dur = 900, fmt = v => Math.round(v), from } = {}) {
  const f = from !== undefined ? from : parseFloat(el.dataset.v || '0') || 0, t0 = performance.now();
  const step = n => { const u = Math.min(1, (n - t0) / dur), e = 1 - Math.pow(1 - u, 3); const v = f + (to - f) * e; el.textContent = fmt(v); el.dataset.v = v; if (u < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
