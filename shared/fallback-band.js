/* Non-module fallback: draws a flat INFRA band illustration when WebGL / CDN is unavailable
   (for example when the page is opened straight from disk). Usage: INFRA_fallbackBand(containerEl, {c1:'#ff2b2b', c2:'#ffa31a'}) */
(function () {
  window.INFRA_fallbackBand = function (el, o) {
    o = Object.assign({ c1: '#ff2b2b', c2: '#ffa31a' }, o || {});
    let dots = '';
    const cols = 4, rows = 14;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = r / (rows - 1), x = 166 + c * 18 + (r % 2) * 5, y = 118 + r * 14;
      const col = c === 0 && r === 0 ? o.c1 : (t < .5 ? o.c1 : o.c2);
      dots += '<circle cx="' + x + '" cy="' + y + '" r="3.2" fill="' + col + '" opacity="' + (0.55 + 0.45 * Math.sin(r * 1.3 + c)) + '"/>';
    }
    el.innerHTML =
      '<svg viewBox="0 0 400 520" role="img" aria-label="Illustration of the INFRA band" style="width:100%;height:auto;display:block">' +
      '<defs>' +
      '<pattern id="fbw" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#17181c"/><rect x="1" y="1" width="4" height="4" fill="#3b3e47"/><rect x="6" y="6" width="4" height="4" fill="#3b3e47"/><rect x="6" y="1" width="3" height="3" fill="#24262d"/><rect x="1" y="6" width="3" height="3" fill="#24262d"/></pattern>' +
      '<linearGradient id="fbp" x1="0" x2="1"><stop offset="0" stop-color="#2b2d35"/><stop offset=".45" stop-color="#16171c"/><stop offset="1" stop-color="#0c0d11"/></linearGradient>' +
      '<radialGradient id="fbg" cx="50%" cy="55%" r="50%"><stop offset="0" stop-color="' + o.c2 + '" stop-opacity=".35"/><stop offset="1" stop-color="' + o.c2 + '" stop-opacity="0"/></radialGradient>' +
      '<filter id="fbb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>' +
      '</defs>' +
      '<ellipse cx="200" cy="300" rx="190" ry="220" fill="url(#fbg)"/>' +
      '<ellipse cx="205" cy="300" rx="112" ry="176" fill="none" stroke="#0b0c0f" stroke-width="86"/>' +
      '<ellipse cx="200" cy="296" rx="112" ry="176" fill="none" stroke="url(#fbw)" stroke-width="76"/>' +
      '<ellipse cx="200" cy="296" rx="112" ry="176" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="76" stroke-dasharray="2 8"/>' +
      '<g transform="rotate(-12 200 200)">' +
      '<rect x="144" y="70" width="112" height="262" rx="56" fill="url(#fbp)" stroke="rgba(255,255,255,.18)" stroke-width="2"/>' +
      '<rect x="158" y="104" width="84" height="212" rx="42" fill="#07080b"/>' +
      '<g filter="url(#fbb)" opacity=".8">' + dots + '</g>' + dots +
      '</g>' +
      '</svg>';
  };
})();
