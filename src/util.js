/* SKIP LEVEL — shared helpers. Every module hangs off window.SL so the game runs from file:// with plain <script> tags. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const U = (SL.U = {});

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.ease = (t) => { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  U.easeOut = (t) => 1 - Math.pow(1 - U.clamp(t, 0, 1), 3);
  U.easeIn = (t) => Math.pow(U.clamp(t, 0, 1), 3);

  // Seeded RNG (mulberry32): boards, names and avatars are reproducible per floor.
  U.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
  U.shuffle = (arr, r = Math.random) => {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  };

  U.hex2rgb = (h) => { const n = parseInt(h.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  U.rgba = (h, a) => { const [r, g, b] = U.hex2rgb(h); return `rgba(${r},${g},${b},${a})`; };
  // shade(hex, +0.3) lightens toward white, shade(hex, -0.3) darkens toward black
  U.shade = (h, amt) => {
    const [r, g, b] = U.hex2rgb(h), f = amt < 0 ? 0 : 255, k = Math.abs(amt);
    const m = (v) => Math.round(U.lerp(v, f, k));
    return '#' + ((1 << 24) | (m(r) << 16) | (m(g) << 8) | m(b)).toString(16).slice(1);
  };
  U.pad = (n, w) => String(Math.max(0, Math.floor(n))).padStart(w, '0');
  U.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  U.roundRect = (ctx, x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
})();
