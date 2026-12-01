/* SKIP LEVEL — 5-row bitmap font (same family as Bored Ball) with glyph caching, shadows, outlines and gradient logos. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const U = SL.U;

  // Each glyph: 5 rows of bit patterns, MSB = leftmost column. Width defaults to 5.
  const G = {
    A: [14, 17, 31, 17, 17], B: [30, 17, 30, 17, 30], C: [15, 16, 16, 16, 15], D: [30, 17, 17, 17, 30], E: [31, 16, 30, 16, 31],
    F: [31, 16, 30, 16, 16], G: [15, 16, 19, 17, 15], H: [17, 17, 31, 17, 17], I: [7, 2, 2, 2, 7], J: [7, 1, 1, 17, 14],
    K: [17, 18, 28, 18, 17], L: [16, 16, 16, 16, 31], M: [17, 27, 21, 17, 17], N: [17, 25, 21, 19, 17], O: [14, 17, 17, 17, 14],
    P: [30, 17, 30, 16, 16], Q: [14, 17, 21, 18, 13], R: [30, 17, 30, 18, 17], S: [15, 16, 14, 1, 30], T: [31, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 14], V: [17, 17, 17, 10, 4], W: [17, 17, 21, 27, 17], X: [17, 10, 4, 10, 17], Y: [17, 10, 4, 4, 4], Z: [31, 2, 4, 8, 31],
    0: [14, 19, 21, 25, 14], 1: [2, 6, 2, 2, 7], 2: [30, 1, 14, 16, 31], 3: [30, 1, 14, 1, 30], 4: [18, 18, 31, 2, 2],
    5: [31, 16, 30, 1, 30], 6: [14, 16, 30, 17, 14], 7: [31, 1, 2, 4, 4], 8: [14, 17, 14, 17, 14], 9: [14, 17, 15, 1, 14],
    ' ': [0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 1], ',': [0, 0, 0, 1, 2], ':': [0, 1, 0, 1, 0], ';': [0, 1, 0, 1, 2], '!': [1, 1, 1, 0, 1],
    '?': [30, 1, 6, 0, 4], '-': [0, 0, 7, 0, 0], '+': [0, 2, 7, 2, 0], '/': [1, 1, 2, 4, 4], "'": [1, 1, 0, 0, 0], '"': [5, 5, 0, 0, 0],
    '(': [1, 2, 2, 2, 1], ')': [2, 1, 1, 1, 2], '*': [10, 31, 31, 14, 4], '=': [0, 7, 0, 7, 0], '&': [12, 18, 13, 18, 13],
    '·': [0, 0, 1, 0, 0], '►': [16, 24, 28, 24, 16], '◄': [1, 3, 7, 3, 1], $: [15, 20, 14, 5, 30], '%': [25, 26, 4, 11, 19],
    '#': [10, 31, 10, 31, 10], '✓': [1, 2, 20, 8, 0], '↖': [28, 24, 20, 2, 1], '↗': [7, 3, 5, 8, 16], '↙': [1, 2, 20, 24, 28],
    '↘': [16, 8, 5, 3, 7], '▲': [0, 4, 14, 31, 0], '▼': [0, 31, 14, 4, 0], '<': [1, 2, 4, 2, 1], '>': [4, 2, 1, 2, 4],
    _: [0, 0, 0, 0, 31], '[': [3, 2, 2, 2, 3], ']': [3, 1, 1, 1, 3], '@': [14, 17, 23, 16, 14],
  };
  const W = { I: 3, 1: 3, ' ': 3, '.': 1, ',': 2, ':': 1, ';': 2, '!': 1, '-': 3, '+': 3, '/': 3, "'": 1, '"': 3, '(': 2, ')': 2, '=': 3, '·': 1, '<': 3, '>': 3, '[': 2, ']': 2 };

  const F = (SL.Font = {});
  F.w = (c) => W[c] ?? 5;
  F.width = (s, ps = 1) => { s = String(s).toUpperCase(); let w = 0; for (const c of s) w += F.w(c) + 1; return Math.max(0, w - 1) * ps; };

  const cache = new Map();
  F.glyph = (c, col, ps) => {
    const k = c + '|' + col + '|' + ps;
    let g = cache.get(k);
    if (g) return g;
    const w = F.w(c), rows = G[c] || G['?'];
    g = U.canvas(Math.max(1, w * ps), 5 * ps);
    const x = g.getContext('2d');
    x.fillStyle = col;
    for (let r = 0; r < 5; r++) for (let i = 0; i < w; i++) if ((rows[r] >> (w - 1 - i)) & 1) x.fillRect(i * ps, r * ps, ps, ps);
    cache.set(k, g);
    return g;
  };

  function pass(ctx, s, x, y, ps, col, fx, ox, oy) {
    let cx = x, i = 0;
    for (const ch of s) {
      let cc = col, dy = 0;
      if (fx) { const r = fx(i, ch); if (r) { if (r.c && !ox && !oy) cc = r.c; if (r.dy) dy = r.dy; } }
      if (ch !== ' ') ctx.drawImage(F.glyph(ch, cc, ps), cx + ox, y + oy + Math.round(dy * ps));
      cx += (F.w(ch) + 1) * ps; i++;
    }
  }

  // draw(ctx, text, x, y, {ps, color, align:'l'|'c'|'r', shadow, outline, fx(i,ch)->{c,dy}})
  F.draw = (ctx, s, x, y, o = {}) => {
    const ps = o.ps || 1, col = o.color || '#fff', al = o.align || 'l';
    s = String(s).toUpperCase();
    const w = F.width(s, ps);
    const cx = Math.round(al === 'c' ? x - w / 2 : al === 'r' ? x - w : x), cy = Math.round(y);
    if (o.outline) {
      const oc = o.outline, d = o.od || Math.max(1, Math.round(ps / 2));
      for (const [ox, oy] of [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, d], [-d, d], [d, -d]]) pass(ctx, s, cx, cy, ps, oc, o.fx, ox, oy);
    }
    if (o.shadow) { const d = o.sd || Math.max(1, Math.round(ps / 2)); pass(ctx, s, cx, cy, ps, o.shadow, o.fx, d, d); }
    pass(ctx, s, cx, cy, ps, col, o.fx, 0, 0);
    return w;
  };

  // Vertical-gradient text (logos, big banners). Cached per string/size/stops.
  const gcache = new Map();
  F.gradient = (ctx, s, x, y, ps, stops, o = {}) => {
    s = String(s).toUpperCase();
    const key = s + '|' + ps + '|' + stops.join(',');
    let c = gcache.get(key);
    const w = F.width(s, ps), h = 5 * ps;
    if (!c) {
      c = U.canvas(Math.max(1, w), h);
      const q = c.getContext('2d');
      pass(q, s, 0, 0, ps, '#fff', null, 0, 0);
      q.globalCompositeOperation = 'source-in';
      const gr = q.createLinearGradient(0, 0, 0, h);
      stops.forEach((col, i) => gr.addColorStop(i / Math.max(1, stops.length - 1), col));
      q.fillStyle = gr; q.fillRect(0, 0, w, h);
      gcache.set(key, c);
    }
    const al = o.align || 'c';
    const cx = Math.round(al === 'c' ? x - w / 2 : al === 'r' ? x - w : x), cy = Math.round(y);
    if (o.outline) {
      const d = o.od || Math.max(1, Math.round(ps / 3));
      for (const [ox, oy] of [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, d], [-d, d], [d, -d]]) pass(ctx, s, cx, cy, ps, o.outline, null, ox, oy);
    }
    if (o.shadow) { const d = o.sd || Math.max(2, Math.round(ps / 2)); pass(ctx, s, cx, cy, ps, o.shadow, null, d, d); }
    ctx.drawImage(c, cx, cy);
    return w;
  };

  // Word-wrap to a pixel width; returns lines.
  F.wrap = (s, maxW, ps = 1) => {
    const words = String(s).toUpperCase().split(' '), lines = [];
    let cur = '';
    for (const wd of words) {
      const t = cur ? cur + ' ' + wd : wd;
      if (F.width(t, ps) > maxW && cur) { lines.push(cur); cur = wd; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  };

  F.HUES = [...Array(12)].map((_, i) => `hsl(${i * 30},95%,62%)`);
  F.rainbow = (t, wave = 0) => (i) => ({ c: F.HUES[(Math.floor(t * 10) + i) % 12], dy: wave ? Math.sin(t * 9 + i * 0.8) * wave : 0 });
})();
