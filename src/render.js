/* SKIP LEVEL — draws the game state onto a 384×288 canvas, which crt.js then puts on screen. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const U = SL.U, F = SL.Font, BD = SL.Board;
  const W = 384, H = 288;
  const Rn = (SL.Render = {});
  let cv, ctx;

  Rn.init = function () { cv = U.canvas(W, H); ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; Rn.canvas = cv; };

  Rn.draw = function (g, now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
    if (g.state === 'attract') { drawAttract(g, now); return; }
    if (g.state === 'entry') { drawEntry(g, now); return; }
    if (g.state === 'acquired') { drawAcquired(g, now); return; }
    if (g.state === 'intro') { SL.Cine.drawIntermission(ctx, g, now); if (g.doors > 0) doors(g.doors / 0.6); if (g.paused) pausedOverlay(); return; }
    if (g.state === 'cine') { if (g.cine.live) SL.Cine.drawLive(ctx, g, now); else SL.Cine.draw(ctx, g, now); return; }
    field(g, now);
  };
  // The playfield, HUD and overlays. The board runs on the game's clock, so it slows down with it.
  function field(g, real) {
    const now = g.vt || 0;
    const sh = g.shake > 0.2 ? g.shake : 0;
    ctx.save();
    if (sh) ctx.translate(Math.round((Math.random() - 0.5) * sh), Math.round((Math.random() - 0.5) * sh));
    background(g.B.key, now, g);
    drawBoard(g, now);
    drawTargets(g, now);
    drawAim(g, now);
    drawShadows(g);
    drawEntities(g, now);
    drawFx(g, now);
    ctx.restore();
    drawHud(g, now);
    drawBubbles(g);
    drawOverlays(g, real);
  }
  // A still of the frozen board, for the cinematics to start from and come back to
  Rn.still = function (to, g, now) {
    const keep = ctx; ctx = to; ctx.globalAlpha = 1;
    field(Object.create(g, { state: { value: 'play' }, shake: { value: 0 } }), now); ctx = keep;
  };

  // ================================================================ backgrounds
  const bgCache = {};
  // For cine.js: a floor's backdrop as pixels, and its cards drawn onto any canvas
  const bgPix = {};
  function floorImage(key) {
    if (!bgCache[key]) { const c = U.canvas(W, H), x = c.getContext('2d'); x.imageSmoothingEnabled = false; BG[key](x); bgCache[key] = c; }
    return bgCache[key];
  }
  Rn.backdrop = (key) => bgPix[key] || (bgPix[key] = SL.S3.image(floorImage(key)));
  Rn.cards = function (to, g, cells, now) {
    const keep = ctx, before = Object.create(g, { complete: { value: false }, rebranded: { value: false } }), after = Object.create(g, { complete: { value: false } });
    ctx = to;
    for (const row of cells) for (const c of row) drawCard(c.pre ? before : after, c, now);
    ctx = keep;
  };
  function background(key, now, g) {
    ctx.drawImage(floorImage(key), 0, 0);
    if (ANIM[key]) ANIM[key](now, g);
  }
  function cooler(x, cx, y) {
    x.fillStyle = '#9fd3ff'; x.fillRect(cx - 6, y, 12, 12); x.fillStyle = '#cfeaff'; x.fillRect(cx - 4, y + 2, 3, 8);
    x.fillStyle = '#e9ecef'; x.fillRect(cx - 8, y + 12, 16, 22); x.fillStyle = '#adb5bd'; x.fillRect(cx - 8, y + 12, 16, 2);
    x.fillStyle = '#4dabf7'; x.fillRect(cx + 3, y + 18, 3, 2); x.fillStyle = '#e03131'; x.fillRect(cx - 6, y + 18, 3, 2);
  }
  function plant(x, cx, y, sad) {
    x.fillStyle = '#8d5524'; x.fillRect(cx - 6, y + 8, 12, 10); x.fillStyle = '#6f4518'; x.fillRect(cx - 6, y + 8, 12, 2);
    x.fillStyle = sad ? '#7d8a3a' : '#3f8f46';
    [[-5, -2, 4, 10], [-1, -8, 3, 16], [3, -4, 4, 12], [-8, 2, 4, 6], [5, 1, 4, 7]].forEach(([dx, dy, w, h]) => x.fillRect(cx + dx, y + dy, w, h));
    if (sad) { x.fillStyle = '#b5a042'; x.fillRect(cx - 5, y - 1, 2, 2); x.fillRect(cx + 4, y, 2, 2); x.fillRect(cx - 9, y + 3, 2, 2); }
  }
  function gong(x, cx, cy) {
    x.fillStyle = '#5b3a1a'; x.fillRect(cx - 22, cy - 26, 3, 56); x.fillRect(cx + 19, cy - 26, 3, 56); x.fillRect(cx - 24, cy - 28, 48, 4);
    x.fillStyle = '#3d2c00'; x.fillRect(cx - 1, cy - 25, 2, 10);
    x.fillStyle = '#a8751f'; x.beginPath(); x.arc(cx, cy, 16, 0, 7); x.fill();
    x.fillStyle = '#e0b04a'; x.beginPath(); x.arc(cx, cy, 12, 0, 7); x.fill();
    x.fillStyle = '#f6d47a'; x.beginPath(); x.arc(cx - 3, cy - 3, 4, 0, 7); x.fill();
  }
  function polaroid(x, cx, cy, rot, col) {
    x.save(); x.translate(cx, cy); x.rotate(rot);
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(-12, -12, 28, 32);
    x.fillStyle = '#ffffff'; x.fillRect(-14, -15, 28, 32); x.fillStyle = col; x.fillRect(-11, -12, 22, 20);
    x.restore();
  }
  function frame(x, cx, cy, label) {
    x.fillStyle = '#c9a227'; x.fillRect(cx - 14, cy - 11, 28, 22); x.fillStyle = '#fff8e7'; x.fillRect(cx - 11, cy - 8, 22, 16);
    F.draw(x, label, cx, cy - 2, { color: '#7a5a22', align: 'c' });
  }
  function portrait(x, cx, cy) {
    x.fillStyle = '#c9a227'; x.fillRect(cx - 15, cy - 19, 30, 38); x.fillStyle = '#8a6a1a'; x.fillRect(cx - 13, cy - 17, 26, 34);
    x.fillStyle = '#1f1410'; x.fillRect(cx - 11, cy - 15, 22, 30);
    x.fillStyle = '#3b2a20'; x.beginPath(); x.arc(cx, cy - 4, 6, 0, 7); x.fill(); x.fillRect(cx - 9, cy + 4, 18, 11);
    x.fillStyle = '#f1e3c6'; x.fillRect(cx - 2, cy + 4, 4, 3); x.fillStyle = '#5e0a12'; x.fillRect(cx - 1, cy + 6, 2, 6);
  }
  function skyline(x, seed, base, col, minH, maxH) {
    const r = U.rng(seed); let bx = 0; x.fillStyle = col;
    while (bx < W) { const w = 10 + r() * 22, h = minH + r() * (maxH - minH); x.fillRect(bx, base - h, w, h + 80); bx += w + 2; }
  }
  const BG = {
    interns(x) {
      x.fillStyle = '#55697a'; x.fillRect(0, 0, W, H);
      const r = U.rng(5);
      for (let i = 0; i < 2400; i++) { x.fillStyle = r() < 0.5 ? '#4e6172' : '#5d7285'; x.fillRect(Math.floor(r() * W), Math.floor(r() * H), 1, 1); }
      for (let i = 0; i < W; i += 64) { x.fillStyle = '#45586a'; x.fillRect(i, 34, 2, 204); }
      x.fillStyle = '#d9ddd5'; x.fillRect(0, 25, W, 9);
      for (let i = 10; i < W; i += 64) { x.fillStyle = '#b9beb6'; x.fillRect(i - 1, 26, 46, 7); x.fillStyle = '#f4f7ee'; x.fillRect(i, 27, 44, 5); }
      x.fillStyle = '#8b9aa6'; x.fillRect(0, 238, W, 3);
      x.fillStyle = '#3a4650'; x.fillRect(0, 241, W, 47);
      x.fillStyle = '#333e47'; for (let i = 0; i < W; i += 24) x.fillRect(i, 241, 1, 47); for (let j = 241; j < H; j += 12) x.fillRect(0, j, W, 1);
      cooler(x, 352, 206); plant(x, 22, 222, true);
    },
    sales(x) {
      const g = x.createRadialGradient(W / 2, H * 0.55, 30, W / 2, H * 0.55, 300); g.addColorStop(0, '#14583a'); g.addColorStop(1, '#07261a');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalAlpha = 0.07;
      for (let j = 30; j < 262; j += 22) for (let i = ((j / 22) % 2) * 14; i < W; i += 28) F.draw(x, '$', i, j, { color: '#9ef0c0' });
      x.globalAlpha = 1;
      x.fillStyle = '#c9a227'; x.fillRect(0, 268, W, 2); x.fillStyle = '#05170f'; x.fillRect(0, 270, W, 18);
      gong(x, 44, 62);
    },
    marketing(x) {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffd1e8'); g.addColorStop(0.55, '#e7c6ff'); g.addColorStop(1, '#c7f9e5');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      polaroid(x, 28, 72, -0.12, '#ffafcc'); polaroid(x, 356, 98, 0.1, '#a0e7e5'); polaroid(x, 30, 196, 0.08, '#cdb4db'); polaroid(x, 354, 220, -0.1, '#ffc8dd');
    },
    product(x) {
      x.fillStyle = '#1c4d86'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#255a97'; for (let i = 0; i < W; i += 8) x.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 8) x.fillRect(0, j, W, 1);
      x.fillStyle = '#3d74b8'; for (let i = 0; i < W; i += 32) x.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 32) x.fillRect(0, j, W, 1);
      x.globalAlpha = 0.4; F.draw(x, 'NOW', 8, 66, { color: '#cfe3ff' }); F.draw(x, 'NEXT', 8, 152, { color: '#cfe3ff' }); F.draw(x, 'LATER', 8, 238, { color: '#cfe3ff' }); x.globalAlpha = 1;
    },
    director(x) {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9cc9ee'); g.addColorStop(1, '#e8f3fb');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      skyline(x, 11, 232, '#b6cde0', 30, 100);
      for (let i = 0; i < W; i += 48) { x.fillStyle = 'rgba(255,255,255,0.32)'; x.fillRect(i + 3, 0, 9, H); x.fillStyle = '#7f9db8'; x.fillRect(i, 0, 2, H); }
      x.fillStyle = '#7f9db8'; x.fillRect(0, 232, W, 2); x.fillStyle = '#dfe9f1'; x.fillRect(0, 234, W, 54);
    },
    vp(x) {
      const cols = ['#5b3a29', '#6b4431', '#4e3122', '#63402d'];
      for (let i = 0; i < W; i += 16) { x.fillStyle = cols[(i / 16) % 4]; x.fillRect(i, 0, 16, H); x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(i, 0, 1, H); }
      const r = U.rng(7);
      x.fillStyle = 'rgba(255,220,180,0.06)'; for (let k = 0; k < 70; k++) x.fillRect(Math.floor(r() * W), Math.floor(r() * H), 1, 10 + Math.floor(r() * 20));
      x.fillStyle = '#3a2416'; x.fillRect(0, 236, W, 4); x.fillStyle = '#2b1a10'; x.fillRect(0, 240, W, 48);
      frame(x, 30, 64, '#1'); frame(x, 354, 68, 'MVP'); plant(x, 24, 222, false);
    },
    csuite(x) {
      x.fillStyle = '#ecebe6'; x.fillRect(0, 0, W, H);
      const r = U.rng(23); x.strokeStyle = 'rgba(120,120,130,0.33)'; x.lineWidth = 1;
      for (let k = 0; k < 26; k++) { x.beginPath(); let px = r() * W, py = r() * H; x.moveTo(px, py); for (let s = 0; s < 6; s++) { px += (r() - 0.5) * 60; py += r() * 30; x.lineTo(px, py); } x.stroke(); }
      const g = x.createLinearGradient(0, 0, 0, 4); g.addColorStop(0, '#f6e27a'); g.addColorStop(1, '#a8790a');
      x.fillStyle = g; x.fillRect(0, 25, W, 3); x.fillStyle = '#c9a227'; x.fillRect(0, 284, W, 4);
    },
    board(x) {
      x.fillStyle = '#4a1c14'; x.fillRect(0, 0, W, H);
      const r = U.rng(31);
      for (let k = 0; k < 170; k++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,200,150,0.05)'; x.fillRect(Math.floor(r() * W), Math.floor(r() * H), Math.floor(20 + r() * 60), 1); }
      portrait(x, 30, 70); portrait(x, 354, 70); portrait(x, 30, 172); portrait(x, 354, 172);
      x.fillStyle = '#c9a227'; x.fillRect(0, 285, W, 3);
    },
  };
  function gear(cx, cy, ro, n, ang, col, hole) {
    const ri = ro * 0.8, st = (Math.PI * 2) / n;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = i * st;
      ctx.lineTo(Math.cos(a) * ri, Math.sin(a) * ri); ctx.lineTo(Math.cos(a + st * 0.15) * ro, Math.sin(a + st * 0.15) * ro);
      ctx.lineTo(Math.cos(a + st * 0.5) * ro, Math.sin(a + st * 0.5) * ro); ctx.lineTo(Math.cos(a + st * 0.65) * ri, Math.sin(a + st * 0.65) * ri);
    }
    ctx.closePath(); ctx.fill(); ctx.fillStyle = hole; ctx.beginPath(); ctx.arc(0, 0, ro * 0.32, 0, 7); ctx.fill(); ctx.restore();
  }
  const TICKER = 'QUOTA ▲ 104%  ·  PIPELINE $2.4M ▲  ·  CHURN ▼ 1.2%  ·  ARR ▲ 18%  ·  WIN RATE ▲ 31%  ·  ALWAYS BE CLOSING  ·  ';
  const ANIM = {
    interns(now) { if (Math.sin(now * 23) > 0.6 && Math.sin(now * 3.1) > 0.2) { ctx.fillStyle = '#9ea39b'; ctx.fillRect(138, 27, 44, 5); } },
    sales(now) {
      const tw = F.width(TICKER); let x = -((now * 28) % tw);
      for (; x < W; x += tw) F.draw(ctx, TICKER, x, 276, { color: '#7ae582' });
    },
    marketing(now) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i++) {
        const x = ((now * (6 + i * 3) + i * 150) % (W + 80)) - 40, y = 38 + i * 26;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.arc(x + 10, y - 4, 11, 0, 7); ctx.arc(x + 22, y, 9, 0, 7); ctx.fill(); ctx.fillRect(x, y, 22, 9);
      }
      const r = U.rng(9);
      for (let i = 0; i < 18; i++) {
        const x = Math.floor(r() * W), y = Math.floor(30 + r() * 250), tw = (Math.sin(now * 4 + i * 1.7) + 1) / 2;
        if (tw > 0.55) { ctx.fillStyle = i % 2 ? '#ffffff' : '#ff8fc7'; ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1); }
      }
    },
    product(now) {
      gear(348, 232, 30, 12, now * 0.4, 'rgba(160,200,255,0.18)', '#1c4d86');
      gear(306, 266, 17, 8, -now * 0.72, 'rgba(160,200,255,0.18)', '#1c4d86');
      gear(30, 44, 22, 10, now * 0.5, 'rgba(160,200,255,0.14)', '#1c4d86');
    },
    director(now) {
      const p = (now * 40) % (W * 3);
      if (p < W + 60) { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.moveTo(p - 60, 0); ctx.lineTo(p - 30, 0); ctx.lineTo(p - 110, H); ctx.lineTo(p - 140, H); ctx.fill(); }
    },
    csuite(now) {
      const i = Math.floor(now * 1.5) % 5, x = 40 + i * 76;
      ctx.fillStyle = '#fff6cc'; ctx.fillRect(x, 25, 2, 3); ctx.fillRect(x - 1, 26, 4, 1);
    },
    board(now) {
      for (const [x, y] of [[30, 51], [354, 51], [30, 153], [354, 153]]) {
        if (Math.sin(now * 2 + x * 0.1 + y) > 0.92) { ctx.fillStyle = '#fff6cc'; ctx.fillRect(x - 15, y, 2, 2); }
      }
    },
  };

  // ================================================================ board
  function drawBoard(g, now) {
    const th = g.theme, L = g.L, R = g.B.rows;
    ctx.fillStyle = th.line;
    for (let r = 0; r < R - 1; r++) {
      const a0 = BD.pos(L, r, 0), by = a0.y + BD.CH + Math.floor((BD.DY - BD.CH) / 2);
      for (let c = 0; c <= r; c++) { const a = BD.pos(L, r, c); ctx.fillRect(Math.round(a.x), a.y + BD.CH, 1, by - (a.y + BD.CH)); }
      const left = BD.pos(L, r + 1, 0), right = BD.pos(L, r + 1, r + 1);
      ctx.fillRect(Math.round(left.x), by, Math.round(right.x - left.x) + 1, 1);
      for (let c = 0; c <= r + 1; c++) { const b = BD.pos(L, r + 1, c); ctx.fillRect(Math.round(b.x), by, 1, b.y - by); }
    }
    for (let r = 0; r < R; r++) for (let c = 0; c <= r; c++) drawCard(g, g.cells[r][c], now);
    for (const el of g.els) drawElevator(g, el, now);
    for (const k of g.coins) {
      const q = BD.pos(L, k.r, k.c), f = Math.floor(now * 8) % 4;
      if (k.ttl < 1.5 && Math.floor(now * 10) % 2) continue;
      ctx.drawImage(SL.Sprites.coin[f], Math.round(q.x - 7), Math.round(q.y - 15 + Math.sin(now * 5) * 1.5));
    }
  }
  // Colour is the rule book: red hits you, purple hunts you, green is yours to grab.
  const enemyColor = (g, e) => (e.type === 'egg' || e.type === 'mm' ? '#a55cff' : e.type === 'ask' && g.B.lethalAsks ? '#ff2d3a' : '#25d366');
  // Every box something is about to land on lights up in its colour, so you never have to track the thing itself
  function drawTargets(g, now) {
    for (const e of g.enemies) {
      const inc = e.state === 'warn' || e.state === 'drop';
      if ((!inc && e.state !== 'hop') || (g.freeze > 0)) continue;
      const r = inc ? e.r : e.tr, c = inc ? e.c : e.tc;
      if (!g.exists(r, c)) continue;
      const q = BD.pos(g.L, r, c), x = Math.round(q.x - BD.CW / 2), col = enemyColor(g, e);
      ctx.globalAlpha = inc ? 0.6 + 0.4 * Math.sin(now * 18) : 0.95;
      ctx.strokeStyle = col; ctx.lineWidth = 2; U.roundRect(ctx, x - 1, q.y - 1, BD.CW + 2, BD.CH + 2, 4); ctx.stroke();
      ctx.globalAlpha = 1;
      if (e.state === 'warn' && Math.floor(now * 8) % 2 === 0) F.draw(ctx, '▼', q.x, q.y - 16, { ps: 2, color: col, align: 'c', outline: '#000' });
    }
  }
  function drawCard(g, cell, now) {
    const B = g.B, th = g.theme, q = BD.pos(g.L, cell.r, cell.c), w = BD.CW, h = BD.CH;
    const x = Math.round(q.x - w / 2), y = Math.round(q.y), head = cell.r === 0;
    const full = !head && cell.e >= B.need, part = !head && cell.e > 0 && !full;
    const reb = B.mode === 'rebrand' && g.rebranded, dc = reb ? th.done2 : th.done, de = reb ? th.done2Edge : th.doneEdge;
    let bg = th.card, edge = th.edge, txt = th.text, sub = th.sub;
    if (full) { bg = dc; edge = de; txt = th.doneText; sub = th.doneText; } else if (part) bg = th.half;
    if (head && g.complete && g.state === 'play') { ctx.fillStyle = U.rgba(th.accent, 0.35 + 0.35 * Math.sin(now * 8)); U.roundRect(ctx, x - 4, y - 4, w + 8, h + 9, 6); ctx.fill(); }
    ctx.fillStyle = edge; U.roundRect(ctx, x + 2, y + 3, w, h, 3); ctx.fill();
    ctx.fillStyle = bg; U.roundRect(ctx, x, y, w, h, 3); ctx.fill();
    ctx.fillStyle = full ? U.shade(dc, -0.18) : th.stripe; ctx.fillRect(x + 3, y + 1, w - 6, 2);
    if (head) { ctx.strokeStyle = th.accent; ctx.lineWidth = 1; U.roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3); ctx.stroke(); }
    if (cell.old && !full) { ctx.fillStyle = U.rgba(th.done, 0.7); ctx.fillRect(x + 3, y + h - 4, w - 6, 2); }
    ctx.drawImage(SL.Sprites.avatar(cell.seed, th.shirt), x + 3, y + 7);
    F.draw(ctx, cell.name, x + 15, y + 7, { color: txt });
    if (head) {
      const open = g.complete;
      if (!open || Math.floor(now * 4) % 2) F.draw(ctx, open ? 'OPEN!' : 'BUSY', x + 15, y + 14, { color: open ? '#2bb24c' : '#d62828' });
    } else F.draw(ctx, cell.title, x + 15, y + 14, { color: sub });
    if (B.need === 2 && !head) for (let i = 0; i < 2; i++) { ctx.fillStyle = i < cell.e ? (full ? th.doneText : de) : U.rgba(th.text, 0.18); ctx.fillRect(x + w - 10 + i * 4, y + h - 5, 3, 2); }
    if (full) {
      ctx.fillStyle = '#1b1b26'; ctx.beginPath(); ctx.arc(x + w - 2, y + 1, 5, 0, 7); ctx.fill();
      ctx.fillStyle = de; ctx.beginPath(); ctx.arc(x + w - 2, y + 1, 4, 0, 7); ctx.fill();
      F.draw(ctx, '✓', x + w - 4, y - 1, { color: '#ffffff' });
    }
    if (cell.flash > 0) { ctx.globalAlpha = Math.min(0.85, cell.flash * 3); ctx.fillStyle = '#ffffff'; U.roundRect(ctx, x, y, w, h, 3); ctx.fill(); ctx.globalAlpha = 1; }
  }
  // Key caps on the boxes the up and down keys lead to right now (or an outline on the box under the mouse)
  function drawAim(g, now) {
    const p = g.p, I = SL.Input;
    if (g.demo || g.botOn || I.classic || g.state !== 'play' || (p.state !== 'idle' && p.state !== 'hop') || p.off) return;
    const r = p.state === 'hop' ? p.tr : p.r, c = p.state === 'hop' ? p.tc : p.c;
    const col = (nr) => (nr === 0 && !g.complete && g.B.early !== 'bonus' ? '#ff3b3b' : '#ffffff');
    if (I.dev === 'ptr') {
      const d = I.ptr ? g.aimAt(I.ptr, r, c) : -1;
      if (d < 0) return;
      const nr = r + BD.DR[d], q = BD.pos(g.L, nr, c + BD.DC[d]), x = Math.round(q.x - BD.CW / 2), on = g.exists(nr, c + BD.DC[d]);
      for (const [o, k] of [[3, '#000000'], [2, col(nr)]]) { ctx.strokeStyle = k; ctx.lineWidth = o === 3 ? 4 : 2; U.roundRect(ctx, x - 2, q.y - 2, BD.CW + 4, (on ? BD.CH : 9) + 4, 4); ctx.stroke(); }
      return;
    }
    for (const v of [-1, 1]) {
      const d = g.aimV(v, r, c);
      if (d < 0) continue;
      const nr = r + BD.DR[d], q = BD.pos(g.L, nr, c + BD.DC[d]), x = Math.round(q.x - 5), y = Math.round(q.y - 11 + Math.sin(now * 6));
      ctx.fillStyle = '#000000'; U.roundRect(ctx, x - 1, y - 1, 12, 12, 3); ctx.fill();
      ctx.fillStyle = col(nr); U.roundRect(ctx, x, y, 10, 9, 2); ctx.fill();
      F.draw(ctx, v < 0 ? '▲' : '▼', x + 5, y + 2, { color: '#1b1b26', align: 'c' });
    }
  }
  function drawElevator(g, el, now) {
    let x, y;
    if (el.ride) { x = el.x; y = el.y; }
    else if (!el.used) { const q = BD.pos(g.L, el.cell.r, el.cell.c); x = q.x; y = q.y + Math.sin(now * 3 + el.k) * 2; }
    else if (el.gone > 0) { ctx.globalAlpha = el.gone / 0.6; x = el.x; y = el.y - (0.6 - el.gone) * 40; }
    else return;
    x = Math.round(x - 13); y = Math.round(y);
    ctx.fillStyle = 'rgba(255,214,90,0.22)'; ctx.fillRect(x - 3, y - 2, 32, 11);
    ctx.fillStyle = '#1b1b26'; U.roundRect(ctx, x, y, 26, 7, 3); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + 2, y + 1, 22, 2);
    const on = Math.floor(now * 5) % 3;
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i === on ? '#ffffff' : '#8a7a2a'; ctx.fillRect(x + 6 + i * 6, y + 4, 3, 2); }
    if (!el.used && !el.ride) F.draw(ctx, 'FAST', x + 13, y + 9, { color: '#ffd23f', align: 'c', outline: '#1b1b26', od: 1 });
    ctx.globalAlpha = 1;
  }

  // ================================================================ entities
  function ground(g, e) {
    if (e === g.p) {
      const p = g.p;
      if (p.state === 'hop' || p.state === 'kick') { if (p.off) return null; const a = BD.pos(g.L, p.fr, p.fc), b = BD.pos(g.L, p.tr, p.tc); return { x: U.lerp(a.x, b.x, p.t), y: U.lerp(a.y, b.y, p.t) }; }
      if (p.state === 'idle') return BD.pos(g.L, p.r, p.c);
      return null;
    }
    if (e.state === 'fall' || e.state === 'warn') return null;
    if (e.state === 'hop') { if (!g.exists(e.tr, e.tc)) return null; const a = BD.pos(g.L, e.fr, e.fc), b = BD.pos(g.L, e.tr, e.tc); return { x: U.lerp(a.x, b.x, e.t), y: U.lerp(a.y, b.y, e.t) }; }
    return BD.pos(g.L, e.r, e.c);
  }
  function drawShadows(g) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    const all = g.enemies.concat([g.p]);
    for (const e of all) { const q = ground(g, e); if (q) { ctx.beginPath(); ctx.ellipse(q.x, q.y + 1, 8, 2.2, 0, 0, 7); ctx.fill(); } }
  }
  function drawEntities(g, now) {
    const list = [];
    for (const e of g.enemies) if (e.state !== 'warn') { const q = g.entPos(e); list.push({ e, q, z: q.y }); }
    if (g.state !== 'gameover' || g.p.state !== 'fall') { const q = g.entPos(g.p); list.push({ e: g.p, q, z: q.y + 0.5 }); }
    list.sort((a, b) => a.z - b.z);
    for (const it of list) { if (it.e === g.p) drawPlayer(g, it.q, now); else drawEnemy(g, it.e, it.q, now); }
  }
  function drawPlayer(g, q, now) {
    const p = g.p, S = SL.Sprites.hero[g.badgeTier()];
    if (g.state === 'play' && p.inv > 0 && p.state !== 'kick' && Math.floor(now * 16) % 2 === 0) return;
    let img = p.facing === 0 ? S.UL : p.facing === 1 ? S.UR : p.facing === 2 ? S.DL : S.DR;
    if (g.state === 'promoted' || g.state === 'transition') { const j = Math.abs(Math.sin(now * 8)) * 6; ctx.drawImage(S.DR, Math.round(q.x - 9), Math.round(q.y - 21 - j)); return; }
    if (g.state === 'dying' && Math.floor(now * 12) % 2 === 0) img = S.white;
    if (p.state === 'fall' || p.state === 'kick') {
      ctx.save(); ctx.translate(Math.round(q.x), Math.round(q.y - 10)); ctx.rotate(now * (p.state === 'kick' ? 14 : 9)); ctx.drawImage(img, -9, -11); ctx.restore(); return;
    }
    if (p.wob > 0) { // teetering on the edge
      ctx.save(); ctx.translate(Math.round(q.x), Math.round(q.y)); ctx.rotate(Math.sin(p.wob * 40) * 0.35); ctx.drawImage(img, -9, -21); ctx.restore(); return;
    }
    stand(img, q, p.land > 0 ? 1 : p.state === 'hop' ? 2 : 0);
  }
  function drawEnemy(g, e, q, now) {
    const SP = SL.Sprites, left = e.facing === 0 || e.facing === 2;
    let img, dx = 0;
    switch (e.type) {
      case 'ask': img = g.B.lethalAsks ? SP.ask : SP.askGood; break;
      case 'holiday': img = SP.holiday; break;
      case 'egg':
        img = SP.egg;
        if (e.state === 'hatch') { dx = Math.round(Math.sin(now * 70)); if (e.t > 0.5) img = left ? SP.mm.L : SP.mm.R; }
        break;
      case 'mm': img = left ? SP.mm.L : SP.mm.R; break;
      case 'credit': { const s = SP.credit[e.v]; img = left ? s.L : s.R; break; }
      default: return;
    }
    if (g.freeze > 0 && e.state !== 'fall' && (g.freeze > 0.8 || Math.floor(now * 10) % 2 === 0)) img = SP.ice(img);
    if (e.state === 'fall' && e.type === 'mm') { ctx.save(); ctx.translate(Math.round(q.x), Math.round(q.y - 16)); ctx.rotate(now * 8); ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore(); return; }
    stand(img, { x: q.x + dx, y: q.y }, e.state === 'hop' || e.state === 'drop' ? 2 : e.state === 'idle' && e.wait > e.step - e.hopDur - 0.09 ? 1 : 0);
  }
  // Draw a sprite with its feet at q. pose 1: landing squash, 2: mid-air stretch
  function stand(img, q, pose) {
    const w = img.width + (pose === 1 ? 4 : pose === 2 ? -2 : 0), h = img.height + (pose === 1 ? -4 : pose === 2 ? 2 : 0);
    ctx.drawImage(img, Math.round(q.x - w / 2), Math.round(q.y - h + 2), w, h);
  }

  // ================================================================ fx, bubbles, banners
  function drawFx(g, now) {
    for (const f of g.fx) { ctx.globalAlpha = U.clamp(1 - f.t / f.life, 0, 1); ctx.fillStyle = f.col; ctx.fillRect(Math.round(f.x), Math.round(f.y), f.sz, f.sz); }
    ctx.globalAlpha = 1;
    for (const f of g.floats) { ctx.globalAlpha = 1 - f.t * f.t; F.draw(ctx, f.txt, Math.round(U.clamp(f.x, F.width(f.txt) / 2 + 2, W - F.width(f.txt) / 2 - 2)), Math.round(f.y - f.t * 16), { color: f.col, align: 'c', outline: '#000', od: 1 }); }
    ctx.globalAlpha = 1;
  }
  function drawBubbles(g) {
    for (const b of g.bubbles) {
      const lines = F.wrap(b.txt, 118), tw = Math.max(...lines.map((l) => F.width(l))), bw = tw + 10, bh = lines.length * 7 + 7;
      let bx, by, tx, ty, side = false;
      if (b.who === 'head') {
        const q = BD.pos(g.L, 0, 0); side = true;
        bx = q.x + BD.CW / 2 + 8; by = q.y + 2;
        if (bx + bw > W - 4) bx = q.x - BD.CW / 2 - 8 - bw;
        tx = bx < q.x ? bx + bw : bx; ty = by + bh / 2;
      } else {
        if (!b.who || (b.who.dead && b.who !== g.p)) continue;
        const q = g.entPos(b.who);
        if (q.y > H + 10) continue;
        bx = U.clamp(q.x - bw / 2, 4, W - 4 - bw); { const tall = b.who.type === 'mm' ? 34 : b.who.type === 'credit' ? 32 : 22; by = q.y - tall - 4 - bh; tx = q.x; ty = q.y - tall; }
        if (by < 28) { by = q.y + 6; ty = q.y + 4; }
      }
      const pop = Math.min(1, b.t / 0.08);
      bx = Math.round(bx); by = Math.round(by);
      ctx.globalAlpha = pop;
      ctx.fillStyle = '#1b1b26'; U.roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, 4); ctx.fill();
      ctx.fillStyle = '#ffffff'; U.roundRect(ctx, bx, by, bw, bh, 3); ctx.fill();
      ctx.beginPath();
      if (side) { const dx = tx > bx ? 5 : -5; ctx.moveTo(tx, ty - 3); ctx.lineTo(tx + dx, ty); ctx.lineTo(tx, ty + 3); }
      else { const up = ty > by; const yy = up ? by : by + bh; ctx.moveTo(tx - 3, yy); ctx.lineTo(tx, ty); ctx.lineTo(tx + 3, yy); }
      ctx.fill();
      lines.forEach((l, i) => F.draw(ctx, l, bx + 5, by + 4 + i * 7, { color: '#1b1b26' }));
      ctx.globalAlpha = 1;
    }
  }

  // ================================================================ HUD + icons
  function thermo(x, y) {
    ctx.fillStyle = '#111111'; ctx.fillRect(x + 1, y, 3, 7); ctx.fillRect(x, y + 5, 5, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y + 1, 1, 5);
    ctx.fillStyle = '#e5383b'; ctx.fillRect(x + 2, y + 3, 1, 3); ctx.fillRect(x + 1, y + 6, 3, 2);
  }
  function badgeIcon(x, y, tier, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    if (tier === 0) {
      ctx.fillStyle = '#2f6fdb'; ctx.fillRect(2, 0, 2, 5); ctx.fillRect(8, 0, 2, 5); ctx.fillRect(4, 4, 4, 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(3, 5, 6, 7); ctx.fillStyle = '#9fd3ff'; ctx.fillRect(4, 6, 4, 2);
    } else {
      ctx.fillStyle = tier === 3 ? '#c9a227' : '#111111'; ctx.fillRect(0, 1, 13, 9); // the black card gets a gold edge so it reads on dark panels
      ctx.fillStyle = ['#ffffff', '#7ae582', '#ffd23f', '#1b1b1f'][tier]; ctx.fillRect(1, 2, 11, 7);
      ctx.fillStyle = tier === 3 ? '#c0c0c0' : '#2f6fdb'; ctx.fillRect(1, 3, 11, 2);
      if (tier === 2) { ctx.fillStyle = '#fff3b0'; ctx.fillRect(2, 6, 3, 1); }
    }
    ctx.restore();
  }
  Rn.badgeIcon = badgeIcon;
  function drawHud(g, now) {
    const th = g.theme;
    ctx.fillStyle = 'rgba(8,8,14,0.86)'; ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = th.accent; ctx.fillRect(0, 24, W, 1);
    F.draw(ctx, 'PRESTIGE', 6, 3, { color: '#9aa3ad' });
    F.draw(ctx, U.pad(g.score, 6), 6, 10, { ps: 2, color: '#ffffff' });
    const t = g.title(), tw = F.width(t), bx = Math.round(192 - (tw + 17) / 2);
    badgeIcon(bx, 2, g.badgeTier());
    F.draw(ctx, t, bx + 17, 4, { color: th.accent });
    F.draw(ctx, 'FL ' + g.B.floor + ' · ' + g.B.name, 192, 14, { color: '#c8c8d0', align: 'c' });
    F.draw(ctx, 'HI ' + U.pad(Math.max(g.score, SL.Scores.hi()), 6), 378, 3, { color: '#9aa3ad', align: 'r' });
    for (let i = 0; i < Math.min(6, g.lives); i++) thermo(373 - i * 8, 12);
    if (g.state === 'play' || g.state === 'intro' || g.state === 'dying') {
      const B = g.B, dc = g.doneColor();
      ctx.fillStyle = 'rgba(8,8,14,0.6)'; U.roundRect(ctx, 3, 28, 74, 15, 3); ctx.fill();
      let x = 7;
      if (B.need === 2) { ctx.fillStyle = th.half; ctx.fillRect(x, 32, 8, 7); F.draw(ctx, '►', x + 10, 33, { color: '#ffffff' }); x += 17; }
      ctx.fillStyle = dc; ctx.fillRect(x, 32, 8, 7); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x, 32, 8, 1);
      const lab = B.mode === 'toggle' ? 'TOGGLE' : B.mode === 'revert' ? '3RD UNDOES' : B.mode === 'rebrand' ? (g.rebranded ? 'NEW BRAND' : 'ENDORSE') : B.need === 2 ? 'QUOTA' : 'ENDORSE';
      F.draw(ctx, lab, x + 11, 33, { color: '#ffffff' });
      if (g.freeze > 0) F.draw(ctx, 'HOLIDAY ' + Math.ceil(g.freeze), 378, 31, { color: '#9bd3ff', align: 'r', outline: '#000', od: 1 });
    }
  }

  // ================================================================ overlays
  function dim(a) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H); }
  function panel(x, y, w, h, accent) {
    ctx.fillStyle = 'rgba(10,10,18,0.92)'; U.roundRect(ctx, x, y, w, h, 6); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2; U.roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 5); ctx.stroke();
  }
  function bigTitle(s, y, stops, maxW, ps0) {
    let ps = ps0 || 4;
    while (ps > 1 && F.width(s, ps) > maxW) ps--;
    F.gradient(ctx, s, 192, y, ps, stops, { outline: '#000000', shadow: 'rgba(0,0,0,0.6)' });
    return ps;
  }
  function doors(k) { // k: 0 open … 1 closed
    const w = Math.round((W / 2) * k);
    if (w <= 0) return;
    for (const [x0, dir] of [[0, 1], [W - w, -1]]) {
      ctx.fillStyle = '#9aa3ad'; ctx.fillRect(x0, 25, w, H - 25);
      ctx.fillStyle = '#c8ced4'; for (let i = 6; i < w; i += 12) ctx.fillRect(dir > 0 ? x0 + w - i : x0 + i, 25, 1, H - 25);
      ctx.fillStyle = '#6c757d'; ctx.fillRect(dir > 0 ? x0 + w - 2 : x0, 25, 2, H - 25);
    }
  }
  function pausedOverlay() {
    dim(0.6);
    F.draw(ctx, 'PAUSED', 192, 110, { ps: 4, color: '#ffffff', align: 'c', outline: '#000000' });
    F.draw(ctx, 'PRESS P OR START TO RESUME', 192, 140, { ps: 2, color: '#c8c8d0', align: 'c' });
  }
  function drawOverlays(g, now) {
    const th = g.theme, B = g.B;
    for (let i = 0; i < g.banners.length; i++) {
      const b = g.banners[i], a = b.t < 0.15 ? b.t / 0.15 : b.t > 1.5 ? (1.8 - b.t) / 0.3 : 1;
      ctx.globalAlpha = U.clamp(a, 0, 1);
      F.draw(ctx, b.txt, 192, 118 - i * 20, { ps: 3, color: '#ffffff', align: 'c', outline: '#000000', fx: F.rainbow(now, 0.6) });
    }
    ctx.globalAlpha = 1;
    if (g.state === 'play' && g.complete) {
      if (Math.floor(now * 3) % 2 === 0) F.draw(ctx, 'ASK FOR THE PROMOTION!', 192, 31, { color: th.accent, align: 'c', outline: '#000000' });
      const q = BD.pos(g.L, 0, 0);
      F.draw(ctx, '▼', q.x, q.y - 26 + Math.round(Math.sin(now * 8) * 2), { ps: 2, color: '#ffffff', align: 'c', outline: '#000000' });
    }
    if (g.state === 'promoted') {
      const t = g.stateT;
      dim(Math.min(0.55, t * 0.8));
      if (t > 0.5) {
        panel(40, 50, 304, 190, th.accent);
        F.draw(ctx, 'PROMOTED!', 192, 62, { ps: 4, color: '#ffffff', align: 'c', outline: '#000000', fx: F.rainbow(now, 0.8) });
        F.draw(ctx, 'YOU ARE NOW', 192, 96, { color: '#9aa3ad', align: 'c' });
        bigTitle(g.title(), 106, ['#fff3b0', '#ffd23f', '#c9a227'], 280, 3);
        badgeIcon(186, 128, g.badgeTier(), 1);
        if (t > 1.2) { F.draw(ctx, 'FLOOR BONUS', 72, 152, { color: '#e8e8f0' }); F.draw(ctx, String(g.bonus.floor), 312, 152, { color: '#ffffff', align: 'r' }); }
        if (t > 1.7) { F.draw(ctx, 'UNUSED FAST TRACK', 72, 164, { color: '#e8e8f0' }); F.draw(ctx, String(g.bonus.ft), 312, 164, { color: '#ffffff', align: 'r' }); }
        if (t > 2.2) {
          const nb = SL.BOARDS[g.bi + 1];
          F.draw(ctx, nb ? 'NEXT: FLOOR ' + nb.floor + ' · ' + nb.name : 'NEXT: ???', 192, 188, { color: th.accent, align: 'c' });
          F.draw(ctx, 'PRESTIGE ' + U.pad(g.score, 6), 192, 204, { ps: 2, color: '#ffffff', align: 'c' });
        }
      }
    }
    if (g.state === 'transition') {
      const t = g.stateT;
      doors(U.clamp(t / 0.45, 0, 1));
      if (t > 0.45) {
        ctx.fillStyle = '#1b1b26'; U.roundRect(ctx, 162, 120, 60, 26, 4); ctx.fill();
        const nf = Math.min(8, B.floor + 1);
        F.draw(ctx, '▲ ' + (g.bi >= SL.BOARDS.length - 1 ? 'TOP' : nf), 192, 128, { ps: 2, color: '#ff9f1c', align: 'c' });
      }
    }
    if (g.state === 'gameover') {
      dim(0.65);
      bigTitle('GAME OVER', 96, ['#ffb3b3', '#e5383b'], 320, 5);
      F.draw(ctx, 'PLEASE RETURN YOUR BADGE', 192, 132, { color: '#e8e8f0', align: 'c' });
      F.draw(ctx, 'FINAL TITLE: ' + g.title(), 192, 150, { color: th.accent, align: 'c' });
      F.draw(ctx, 'PRESTIGE ' + U.pad(g.score, 6), 192, 166, { ps: 2, color: '#ffffff', align: 'c' });
    }
    if (g.paused) pausedOverlay();
    if (g.mode === 'demo') {
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 266, W, 22);
      F.draw(ctx, 'DEMO', 8, 274, { color: '#ff9f1c' });
      if (Math.floor(now * 2) % 2 === 0) F.draw(ctx, 'PRESS START', 192, 272, { ps: 2, color: '#ffffff', align: 'c' });
    }
  }

  // ================================================================ attract mode
  function nightBg(now) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e1220'); g.addColorStop(1, '#232a40');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.035)'; for (let i = 0; i < W; i += 16) ctx.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 16) ctx.fillRect(0, j, W, 1);
    const r = U.rng(3); let bx = 0;
    while (bx < W) {
      const w = 12 + r() * 26, h = 20 + r() * 60;
      ctx.fillStyle = '#151a2b'; ctx.fillRect(bx, 288 - h, w, h);
      for (let wy = 288 - h + 4; wy < 284; wy += 6) for (let wx = bx + 3; wx < bx + w - 3; wx += 5) if (r() < 0.32) { ctx.fillStyle = r() < 0.2 ? '#7fe0ff' : '#ffd27a'; ctx.fillRect(wx, wy, 2, 2); }
      bx += w + 2;
    }
  }
  function footer(now) {
    if (Math.floor(now * 1.6) % 2 === 0) F.draw(ctx, 'PRESS START', 192, 252, { ps: 2, color: '#ffffff', align: 'c', outline: '#000000' });
    else F.draw(ctx, 'INSERT BADGE', 192, 252, { ps: 2, color: '#ff9f1c', align: 'c', outline: '#000000' });
    F.draw(ctx, 'A BORED BALL SEQUEL  ·  1-9: MEET THE CAST', 192, 276, { color: '#6c7590', align: 'c' });
  }
  function miniChart(now) {
    // three-row org chart with the intern hopping to the top on a loop
    const pts = [[0, 0], [1, 0], [1, 1], [2, 0], [2, 1], [2, 2]];
    const P = (r, c) => ({ x: 192 + (c - r / 2) * 34, y: 160 + r * 24 });
    ctx.fillStyle = '#4a5578';
    for (let r = 0; r < 2; r++) { const by = P(r, 0).y + 16 + 4; ctx.fillRect(P(r + 1, 0).x, by, P(r + 1, r + 1).x - P(r + 1, 0).x + 1, 1); for (let c = 0; c <= r; c++) ctx.fillRect(P(r, c).x, P(r, c).y + 16, 1, 4); for (let c = 0; c <= r + 1; c++) ctx.fillRect(P(r + 1, c).x, by, 1, 4); }
    const path = [[2, 0], [1, 0], [2, 1], [1, 1], [2, 2], [1, 1], [0, 0]], cyc = 4.2, t = now % cyc, idx = Math.min(path.length - 1, Math.floor(t / 0.5)), u = U.clamp((t - idx * 0.5) / 0.32, 0, 1);
    const lit = new Set(path.slice(0, idx + 1).map(([r, c]) => r + ',' + c));
    for (const [r, c] of pts) {
      const q = P(r, c), on = lit.has(r + ',' + c), top = r === 0 && idx === path.length - 1;
      ctx.fillStyle = '#10131f'; U.roundRect(ctx, q.x - 14, q.y + 2, 30, 16, 3); ctx.fill();
      ctx.fillStyle = top ? '#ffd23f' : on ? '#f5e663' : '#e9e4d6'; U.roundRect(ctx, q.x - 15, q.y, 30, 16, 3); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(q.x - 11, q.y + 5, 6, 6); ctx.fillRect(q.x - 3, q.y + 6, 13, 2); ctx.fillRect(q.x - 3, q.y + 10, 9, 2);
    }
    const a = P(...path[Math.max(0, idx - 1)]), b = P(...path[idx]);
    const k = idx === 0 ? 1 : u, x = U.lerp(a.x, b.x, k), y = U.lerp(a.y, b.y, k) - 12 * 4 * k * (1 - k);
    const S = SL.Sprites.hero[Math.min(3, Math.floor(idx / 2))], up = b.y < a.y;
    ctx.drawImage(up ? (b.x < a.x ? S.UL : S.UR) : (b.x < a.x ? S.DL : S.DR), Math.round(x - 9), Math.round(y - 21));
    if (idx === path.length - 1 && t > idx * 0.5 + 0.3) F.draw(ctx, 'PROMOTED!', 192, 140, { color: '#ffd23f', align: 'c', outline: '#000000', fx: F.rainbow(now, 0.5) });
  }
  function drawAttract(g, now) {
    nightBg(now);
    const t = g.pageT;
    if (g.page === 0) {
      const drop = U.easeOut(Math.min(1, t / 0.6));
      F.gradient(ctx, 'SKIP LEVEL', 192, Math.round(-40 + 74 * drop), 6, ['#fff3b0', '#ffd23f', '#ff9f1c', '#e5383b'], { outline: '#1b1b26', od: 2, shadow: '#000000', sd: 4 });
      if (t > 0.6) F.draw(ctx, 'CLIMB THE ORG CHART', 192, 76, { ps: 2, color: '#9fd3ff', align: 'c', outline: '#000000' });
      if (t > 0.9) { F.draw(ctx, 'HOP EVERY BOX · ASK THE BOSS · GET PROMOTED', 192, 102, { color: '#e8e8f0', align: 'c' }); F.draw(ctx, 'EIGHT FLOORS FROM INTERN TO THE BOARDROOM', 192, 114, { color: '#9aa3ad', align: 'c' }); }
      if (t > 0.9) miniChart(now);
    } else if (g.page === 1) {
      F.gradient(ctx, 'MEET THE ORG', 192, 16, 3, ['#ffffff', '#9fd3ff'], { outline: '#000000' });
      const SP = SL.Sprites, rows = [
        [SP.hero[0].DR, 'YOU · THE INTERN', 'HOP EVERY BOX. ASK FOR THE PROMOTION.', '#f5e663'],
        [SP.ask, 'ASKS', 'RED ONES HURT. INTERNS GET FRIENDLY GREEN ONES.', '#ff5a5f'],
        [SP.mm.R, 'THE MICROMANAGER', '"GOT A MINUTE?" HATCHES FROM AN INVITE AND HUNTS YOU.', '#b48cff'],
        [SP.credit[0].R, 'THE CREDIT TAKERS', '"GREAT WORK, TEAM!" UNDO YOUR BOXES. CATCH THEM.', '#7ae582'],
        [SP.holiday, 'COMPANY HOLIDAY', 'GRAB IT AND EVERYBODY FREEZES. EVEN MANAGEMENT.', '#2ec27e'],
        [null, 'THE FAST TRACK', 'RIDE IT TO THE TOP. MICROMANAGERS CAN\'T.', '#ffd23f'],
      ];
      rows.forEach(([img, name, quote, col], i) => {
        if (t < 0.4 + i * 0.7) return;
        const y = 46 + i * 33;
        if (img) ctx.drawImage(img, 46 - Math.floor(img.width / 2), y + (img.height > 30 ? 22 : 14) - img.height);
        else { ctx.fillStyle = '#1b1b26'; U.roundRect(ctx, 33, y + 2, 26, 7, 3); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(35, y + 3, 22, 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(41, y + 6, 3, 2); }
        F.draw(ctx, name, 72, y - 2, { ps: 2, color: col });
        F.wrap(quote, 300).forEach((l, j) => F.draw(ctx, l, 72, y + 11 + j * 7, { color: '#e8e8f0' }));
      });
    } else {
      F.gradient(ctx, 'TOP PERFORMERS', 192, 16, 3, ['#fff3b0', '#ffd23f'], { outline: '#000000' });
      const L = SL.Scores.list();
      L.forEach((e, i) => {
        const y = 48 + i * 19, hl = i === g.highlight;
        if (hl && Math.floor(now * 4) % 2 === 0) return;
        const col = hl ? '#ffd23f' : i === 0 ? '#ffffff' : '#c8c8d0';
        F.draw(ctx, String(i + 1).padStart(2, ' ') + '.', 70, y, { ps: 2, color: '#6c7590', align: 'r' });
        F.draw(ctx, e.i, 84, y, { ps: 2, color: col });
        F.draw(ctx, U.pad(e.s, 6), 210, y, { ps: 2, color: col, align: 'r' });
        F.draw(ctx, e.t || '', 226, y + 3, { color: '#9aa3ad' });
      });
    }
    footer(now);
  }

  // ================================================================ initials entry
  function drawEntry(g, now) {
    nightBg(now);
    const E = g.entry;
    F.draw(ctx, 'NEW HIGH SCORE!', 192, 30, { ps: 3, color: '#ffffff', align: 'c', outline: '#000000', fx: F.rainbow(now, 0.6) });
    F.draw(ctx, 'YOU MADE ' + g.shortTitle(), 192, 62, { color: '#9fd3ff', align: 'c' });
    F.draw(ctx, U.pad(g.score, 6), 192, 74, { ps: 2, color: '#ffffff', align: 'c' });
    F.draw(ctx, 'ENTER YOUR INITIALS', 192, 100, { color: '#e8e8f0', align: 'c' });
    for (let i = 0; i < 3; i++) {
      const cx = 152 + i * 40, sel = i === E.pos;
      ctx.fillStyle = sel ? 'rgba(255,210,63,0.16)' : 'rgba(255,255,255,0.06)'; U.roundRect(ctx, cx - 16, 122, 32, 44, 4); ctx.fill();
      if (sel) { F.draw(ctx, '▲', cx, 114, { color: '#ffd23f', align: 'c' }); F.draw(ctx, '▼', cx, 172, { color: '#ffd23f', align: 'c' }); }
      if (!sel || Math.floor(now * 4) % 4) F.draw(ctx, E.L[i], cx, 132, { ps: 5, color: sel ? '#ffd23f' : '#ffffff', align: 'c' });
    }
    ctx.fillStyle = '#e5383b'; U.roundRect(ctx, 152, 200, 80, 20, 4); ctx.fill();
    ctx.fillStyle = '#ff6b6b'; ctx.fillRect(156, 202, 72, 2);
    F.draw(ctx, 'DONE', 192, 206, { ps: 2, color: '#ffffff', align: 'c' });
    F.draw(ctx, 'TYPE LETTERS · ▲▼ CHANGE · ◄► MOVE · ENTER', 192, 236, { color: '#9aa3ad', align: 'c' });
  }

  // ================================================================ acquired
  let stamp = null;
  function drawAcquired(g, now) {
    background('board', now, g); dim(0.6);
    const t = g.stateT;
    F.draw(ctx, 'CONGRATULATIONS!', 192, 34, { ps: 3, color: '#ffffff', align: 'c', outline: '#000000', fx: F.rainbow(now, 0.6) });
    if (t > 0.8) {
      if (!stamp) {
        const sw = F.width('ACQUIRED', 5) + 30;
        stamp = U.canvas(sw, 56);
        const x = stamp.getContext('2d');
        x.strokeStyle = '#e5383b'; x.lineWidth = 4; x.strokeRect(4, 4, sw - 8, 48);
        F.draw(x, 'ACQUIRED', sw / 2, 15, { ps: 5, color: '#e5383b', align: 'c' });
      }
      const k = U.clamp((t - 0.8) / 0.18, 0, 1), s = 1 + (1 - k) * 1.6;
      ctx.save(); ctx.globalAlpha = k; ctx.translate(192, 104); ctx.rotate(-0.12); ctx.scale(s, s); ctx.drawImage(stamp, -stamp.width / 2, -28); ctx.restore(); ctx.globalAlpha = 1;
    }
    if (t > 1.6) F.draw(ctx, "YOU'VE BEEN ACQUIRED BY A BIGGER COMPANY", 192, 150, { color: '#e8e8f0', align: 'c' });
    if (t > 2.4) { F.draw(ctx, 'PLEASE REPORT TO', 192, 172, { color: '#9aa3ad', align: 'c' }); F.draw(ctx, 'INTERN ORIENTATION', 192, 184, { ps: 2, color: '#ffd23f', align: 'c' }); }
    if (t > 3.4) { F.draw(ctx, 'ROUND ' + (g.round + 1) + ': EVERYTHING IS FASTER', 192, 214, { color: '#ff9f1c', align: 'c' }); F.draw(ctx, 'YOUR PRESTIGE COMES WITH YOU', 192, 226, { color: '#9aa3ad', align: 'c' }); }
  }
})();
