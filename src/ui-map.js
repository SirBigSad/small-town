// Small Town: the Map in the Emerald night look. It keeps the old map (blocks, streets, the scrub bar, the legend)
// and adds street name plates (CSS) and small faces for the people you follow, where they are right now (E8 markup).
// Display only and safe in node: no document, no dice, no clock.
(function (ST) {
  'use strict';
  const UI = ST.UI, LOOK = ST.LOOK, esc = LOOK.esc, P = (id) => ST.P(id);
  const map0 = UI.map;
  // Faces for followed people in town, on top of the block they are in. Several in one place sit side by side.
  UI.mapPins = (A) => {
    const T = ST.T, fol = T.follow || []; if (!fol.length || !ST.Faces) return '';
    const MA = UI.mapA ? UI.mapA(A) : A, snap = ST.snapshot(MA.now()), byPl = {};
    fol.forEach((id) => { const p = P(id), w = p && !p.d && !p.aw ? snap.where[id] : null; if (w && w.pl >= 0 && T.L[w.pl]) (byPl[w.pl] = byPl[w.pl] || []).push(p); });
    let g = '';
    Object.keys(byPl).sort((a, b) => a - b).forEach((k) => {
      const l = T.L[+k], ps = byPl[k], n = Math.min(ps.length, 3), s = 22, y = l.y - s / 2 - 2;
      // Right-aligned on the block's top edge, clear of the name, which starts at the left.
      const cx = l.x + l.w - (n * (s - 6) + 6) / 2 - (ps.length > 3 ? 16 : 2);
      ps.slice(0, n).forEach((p, i) => {
        const x = Math.round(cx - (n * (s - 6) + 6) / 2 + i * (s - 6));
        g += '<g class="fpin" data-act="person" data-arg="' + p.id + '" role="button" aria-label="' + esc(ST.full(p)) + '"><circle cx="' + (x + s / 2) + '" cy="' + (y + s / 2) + '" r="' + (s / 2 + 2) + '" fill="var(--bg)" stroke="var(--gold)" stroke-width="1.6"/>'
          + ST.Faces.svg(p, s).replace('<svg ', '<svg x="' + x + '" y="' + Math.round(y) + '" ') + '</g>';
      });
      if (ps.length > 3) g += '<text class="fpinmore" x="' + Math.round(cx + (n * (s - 6) + 6) / 2 + 4) + '" y="' + Math.round(y + s / 2 + 4) + '">+' + (ps.length - 3) + '</text>';
    });
    return g;
  };
  UI.map = (A) => {
    let h = map0(A);
    const pins = UI.mapPins(A), i = h.indexOf('</svg></div>');
    if (pins && i >= 0) h = h.slice(0, i) + pins + h.slice(i);
    // The tip floats at the bottom, over the key, never inside the header: the header's height sets where the map starts.
    const tip = UI.tip ? UI.tip(A, 'map', 'Each block is a place. Tap one to see who is there. People you follow show up as faces.', 'left', UI.chapter ? UI.chapter('The map and places') : null) : '';
    // The key moves into the same corner, just above the tip, so neither covers the other.
    if (tip) { const i = h.indexOf('<div class="maplegend">'), j = i < 0 ? -1 : h.indexOf('</div>', i); let key = ''; if (j >= 0) { key = h.slice(i, j + 6); h = h.slice(0, i) + h.slice(j + 6); } h += '<div class="maptip">' + key + tip + '</div>'; }
    return h;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
