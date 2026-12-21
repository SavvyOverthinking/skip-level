/* SKIP LEVEL — the in-game sprites (pre-rendered from models.js) and the generated employee faces. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const U = SL.U;
  const K = '#1b1b26';

  // Solid-color silhouette of a sprite (used for hit flashes and freeze tint)
  function tint(c, col) {
    const t = U.canvas(c.width, c.height), x = t.getContext('2d');
    x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return t;
  }

  const SP = (SL.Sprites = {});
  // Pre-rendered from the 3D models, so what you meet in a cinematic is exactly what you see on the board
  SP.init = function () {
    const M = SL.Models, S = (parts, w, h, yaw) => SL.S3.sprite(parts, w, h, { yaw });
    SP.hero = [0, 1, 2, 3].map((tier) => {
      const m = M.hero({ tier }), d = S(m, 18, 23, 0.45), u = S(m, 18, 23, Math.PI - 0.5);
      return { DR: d, DL: S(m, 18, 23, -0.45), UR: u, UL: S(m, 18, 23, Math.PI + 0.5), white: tint(d, '#ffffff') };
    });
    SP.mm = { R: S(M.mm(), 34, 36, 0.22), L: S(M.mm(), 34, 36, -0.3) };
    SP.egg = S(M.egg(), 24, 24, 0);
    SP.ask = S(M.ask({}), 21, 21, 0);
    SP.askGood = S(M.ask({ good: true }), 21, 21, 0);
    SP.holiday = S(M.holiday(), 28, 26, 0);
    SP.credit = [0, 1].map((v) => ({ R: S(M.credit({ v }), 22, 35, 0.35), L: S(M.credit({ v }), 22, 35, -0.35) }));
    SP.coin = [0, 1.1, 1.57, 2.04].map((y) => S(M.coin(), 15, 16, y));
    SP.iceOf = new Map();
  };
  SP.ice = (c) => { let t = SP.iceOf.get(c); if (!t) { t = U.canvas(c.width, c.height); const x = t.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(150,215,255,0.72)'; x.fillRect(0, 0, c.width, c.height); SP.iceOf.set(c, t); } return t; };

  // Seeded 10x10 face for each org-chart box.
  const SKINS = ['#ffdbac', '#f5d0a9', '#e6b48a', '#c68642', '#a1665e', '#8d5524', '#5c3a21'];
  const HAIRS = ['#2b1b0f', '#5a3825', '#a0522d', '#d4a017', '#d9d4c7', '#111111', '#b03a2e', '#3d2b1f'];
  const acache = new Map();
  SP.avatar = function (seed, shirt) {
    const key = seed + shirt;
    let c = acache.get(key);
    if (c) return c;
    const r = U.rng(seed * 7919 + 13), skin = U.pick(SKINS, r), hair = U.pick(HAIRS, r), style = Math.floor(r() * 6), specs = r() < 0.24;
    c = U.canvas(10, 10);
    const x = c.getContext('2d');
    x.fillStyle = shirt; x.fillRect(1, 8, 8, 2);
    x.fillStyle = U.shade(shirt, -0.25); x.fillRect(4, 8, 2, 2);
    x.fillStyle = skin; x.fillRect(4, 7, 2, 1); x.fillRect(3, 2, 4, 1); x.fillRect(2, 3, 6, 3); x.fillRect(3, 6, 4, 1);
    x.fillStyle = K; x.fillRect(3, 4, 1, 1); x.fillRect(6, 4, 1, 1);
    x.fillStyle = U.shade(skin, -0.3); x.fillRect(4, 6, 2, 1);
    x.fillStyle = hair;
    switch (style) {
      case 0: x.fillRect(3, 1, 4, 1); x.fillRect(2, 2, 6, 1); x.fillRect(2, 3, 1, 1); x.fillRect(7, 3, 1, 1); break;
      case 1: x.fillRect(3, 1, 4, 1); x.fillRect(2, 2, 6, 1); x.fillRect(1, 3, 1, 4); x.fillRect(8, 3, 1, 4); x.fillRect(2, 3, 1, 2); x.fillRect(7, 3, 1, 2); break;
      case 2: x.fillRect(4, 0, 2, 1); x.fillRect(3, 1, 4, 1); x.fillRect(2, 2, 6, 1); break;
      case 3: x.fillRect(2, 3, 1, 2); x.fillRect(7, 3, 1, 2); break;
      case 4: x.fillRect(2, 0, 6, 1); x.fillRect(1, 1, 8, 2); x.fillRect(1, 3, 1, 2); x.fillRect(8, 3, 1, 2); break;
      default: x.fillRect(2, 1, 5, 1); x.fillRect(2, 2, 6, 1); x.fillRect(2, 3, 2, 1); break;
    }
    if (specs) { x.fillStyle = K; x.fillRect(2, 4, 6, 1); x.fillStyle = '#9bd3ff'; x.fillRect(3, 4, 1, 1); x.fillRect(6, 4, 1, 1); }
    acache.set(key, c);
    return c;
  };
})();
