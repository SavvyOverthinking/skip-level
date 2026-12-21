/* SKIP LEVEL — the cinematics. Play stops, the flat org chart swings into 3D, and one new thing gets introduced.
   Each scene is data: a camera path, a list of sound cues and an act(t, S) that places actors on the board at time t. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const U = SL.U, F = SL.Font, BD = SL.Board, R3 = SL.S3;
  const W = 384, H = 288, DZ = 30, IN = 1.15, OUT = 0.95;
  const Ci = (SL.Cine = {});
  const RED = '#ff4d57', PUR = '#b48cff', GRN = '#4be38a', YEL = '#ffd23f';

  // ---- which ones this player has already met (remembered between visits when the browser allows it)
  let seen = null;
  const KEY = 'skiplevel.met.v3';
  Ci.seen = (k) => { if (!seen) { try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { seen = {}; } } return !!seen[k]; };
  Ci.mark = (k) => { Ci.seen(k); seen[k] = 1; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* private mode */ } };
  Ci.forget = () => { seen = {}; try { localStorage.removeItem(KEY); } catch (e) { /* private mode */ } };

  // ---- stage helpers, rebuilt every frame
  function stage(g, t) {
    const L = g.L, rows = g.B.rows;
    const S = { g, t, rows, id: 1, list: [], cells: null };
    S.at = (r, c) => { const q = BD.pos(L, r, c); return [q.x - 192, 144 - q.y, r * DZ]; };
    S.lerp = (a, b, u, h) => [U.lerp(a[0], b[0], u), U.lerp(a[1], b[1], u) + (h || 0) * 4 * u * (1 - u), U.lerp(a[2], b[2], u)];
    // Walk a list of cells, one hop every `every` seconds. Returns where it is, plus which hop and how far into it.
    S.path = (cells, t0, every, dur = 0.3) => {
      const P = cells.map((c) => (typeof c[0] === 'number' && c.length === 2 ? S.at(c[0], c[1]) : c.p));
      const k = U.clamp(Math.floor((t - t0) / every), 0, P.length - 1), u = t < t0 ? 0 : U.clamp((t - t0 - k * every) / dur, 0, 1), last = k >= P.length - 1;
      const a = P[k], b = last ? a : P[k + 1], uu = last ? 0 : u;
      return { p: S.lerp(a, b, uu, 13 + Math.abs(a[1] - b[1]) * 0.3), k: last ? k : u >= 1 ? k + 1 : k, u: uu, air: uu > 0 && uu < 1, dx: b[0] - a[0], land: !last && u >= 1 ? 0 : 1 };
    };
    S.put = (parts, p, o) => { const k = U.clamp((S.dur - 0.45 - t) / 0.35, 0, 1); S.list.push([parts, p, Object.assign({}, o, { s: ((o && o.s) == null ? 1 : o.s) * k })]); };
    S.star = (parts, p, o) => S.list.push([parts, p, o || {}]);
    S.sq = (w) => ({ sx: w.air ? 0.93 : 1, sy: w.air ? 1.1 : 1 });
    S.set = (r, c, e) => { if (S.cells[r] && S.cells[r][c]) S.cells[r][c].e = e; };
    S.flash = (r, c, t0) => { const k = 0.35 - (t - t0); if (k > 0 && k <= 0.35 && S.cells[r] && S.cells[r][c]) S.cells[r][c].flash = k; };
    return S;
  }
  const M = () => SL.Models;
  // The hero hops from wherever the player really is to his mark, and back again at the end, so the cut is seamless.
  function hero(S, mark, o) {
    const p = S.g.p, home = S.at(p.r, p.c), t = S.t, d = S.dur;
    let pos = mark, air = false;
    if (t < 1) { const u = U.clamp((t - 0.35) / 0.55, 0, 1); pos = S.lerp(home, S.start || mark, U.ease(u), 26); air = u > 0 && u < 1; }
    else if (t > d - 0.75) { const u = U.clamp((t - d + 0.75) / 0.6, 0, 1); pos = S.lerp(mark, home, U.ease(u), 26); air = u > 0 && u < 1; }
    S.star(M().hero({ tier: S.g.badgeTier(), up: (o && o.up) || air }), pos, Object.assign({ yaw: 0.35 }, o));
  }
  const drop = (S, to, t0, dur = 0.45, from = 130) => { const u = U.clamp((S.t - t0) / dur, 0, 1); return { p: [to[0], to[1] + from * (1 - u * u), to[2]], on: S.t >= t0, u }; };
  const thud = (t, t0) => { const k = t - t0; return k > 0 && k < 0.22 ? { sy: 1 - 0.32 * (1 - k / 0.22), sx: 1 + 0.25 * (1 - k / 0.22) } : {}; };
  const popIn = (t, t0) => { const u = U.clamp((t - t0) / 0.3, 0, 1); return u * (1 + 0.35 * Math.sin(u * 3.14)); };

  // ---- rule demos: the hero hops on and off one box while its state changes
  function rule(name, sub, tag, col, states, notes) {
    const every = 0.62, t0 = 1.9, dur = t0 + states.length * 2 * every + 1.9;
    const cues = [];
    states.forEach((e, i) => cues.push([t0 + i * 2 * every + 0.3, e > (states[i - 1] || 0) ? 'endorse' : 'undo', 6 + i * 2]));
    return {
      dur, name, sub, tag, col, at: 1.0, cues, rule: true,
      cam: (S) => { const a = S.at(S.rows - 2, 0); return [[1.2, [a[0] + 8, a[1] + 2, a[2]], 0.5, 0.4, 128], [dur - 1.2, [a[0] + 6, a[1] + 3, a[2]], 0.18, 0.44, 114]]; },
      act(t, S) {
        const r = S.rows - 2, box = [r, 0], base = [S.rows - 1, 0], way = [base];
        states.forEach((e, i) => { way.push(box); if (i < states.length - 1) way.push(base); });
        S.start = S.at(...base);
        const w = S.path(way, t0, every), n = Math.min(states.length, Math.floor((w.k + 1) / 2));
        S.set(r, 0, n && t < dur - 0.9 ? states[n - 1] : 0);
        if (n) S.flash(r, 0, t0 + (n - 1) * 2 * every + 0.3);
        hero(S, w.p, Object.assign({ yaw: w.dx < 0 || w.k % 2 ? -0.5 : 0.5 }, S.sq(w)));
        if (n && t < dur - 1) S.note = { p: [S.at(r, 0)[0], S.at(r, 0)[1] + 34, S.at(r, 0)[2]], txt: notes[n - 1], col: states[n - 1] >= S.g.B.need ? GRN : states[n - 1] > (states[n - 2] || 0) ? YEL : RED };
      },
    };
  }

  const SC = (Ci.scenes = {
    good: {
      bi: 0, dur: 7.6, name: 'QUICK QUESTIONS', sub: 'INTERNS LOVE THESE. HOP IN.', tag: 'GREEN = GRAB IT', col: GRN, at: 2.7,
      cues: [[1.2, 'fall'], [1.75, 'ask'], [2.6, 'ask'], [3.4, 'ask'], [4.6, 'hop', 1], [4.9, 'collect'], [5.0, 'great']],
      cam: (S) => { const a = S.at(1, 0), b = S.at(3, 1), h = S.at(3, 1); return [[1.3, [a[0], a[1] + 14, a[2]], 0.65, 0.3, 96], [2.9, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 10, b[2]], 0.35, 0.34, 92], [4.4, [h[0] - 6, h[1] + 12, h[2]], -0.45, 0.24, 72], [6.4, [h[0], h[1] + 12, h[2]], -0.2, 0.3, 80]]; },
      act(t, S) {
        const d = drop(S, S.at(1, 0), 1.2), w = S.path([[1, 0], [2, 0], [3, 1]], 2.3, 0.8);
        const mark = S.at(3, 0), end = S.at(3, 1), u = U.clamp((t - 4.6) / 0.3, 0, 1);
        S.start = mark;
        const hit = t >= 4.88;
        if (d.on && !hit) S.put(M().ask({ good: true }), t < 2.3 ? d.p : w.p, Object.assign({ yaw: -0.2 + Math.sin(t * 3) * 0.2 }, t < 2.3 ? thud(t, 1.65) : S.sq(w)));
        hero(S, S.lerp(mark, end, u, 16), { up: hit, yaw: 0.5 });
        if (hit) { S.burst = { p: [end[0], end[1] + 12, end[2]], t: t - 4.88, col: GRN }; if (t < S.dur - 0.8) S.note = { p: [end[0], end[1] + 36, end[2]], txt: '+100', col: GRN }; }
      },
    },
    ask: {
      bi: 1, dur: 7.8, name: 'ASKS', sub: '"QUICK QUESTION..." IT NEVER IS.', tag: 'RED = DODGE IT', col: RED, at: 2.9,
      cues: [[1.2, 'fall'], [1.75, 'ask'], [2.35, 'buzz'], [3.5, 'ask'], [4.2, 'death']],
      cam: (S) => { const a = S.at(1, 0), h = S.at(3, 1); return [[1.3, [a[0], a[1] + 12, a[2]], 0.5, 0.2, 86], [2.7, [a[0], a[1] + 10, a[2]], -0.1, 0.05, 40], [3.7, [h[0], h[1] + 34, h[2] - 20], -0.6, 0.36, 100], [4.3, [h[0], h[1] + 16, h[2]], -0.35, 0.26, 82], [6.7, [h[0], h[1] + 12, h[2]], -0.1, 0.3, 82]]; },
      act(t, S) {
        const d = drop(S, S.at(1, 0), 1.2), w = S.path([[1, 0], [2, 1], { p: [S.at(3, 1)[0], S.at(3, 1)[1] + 17, S.at(3, 1)[2]] }], 3.2, 0.72), red = t > 2.35, mark = S.at(3, 1);
        S.start = mark;
        const hit = t > 4.2, shake = t > 2 && t < 2.6 ? Math.sin(t * 90) * 1.2 : 0;
        const p = t < 3.2 ? [d.p[0] + shake, d.p[1], d.p[2]] : hit ? [mark[0] + 4, mark[1] + 11 + Math.abs(Math.sin((t - 4.2) * 5)) * 5, mark[2]] : w.p;
        if (d.on) S.put(M().ask({ good: !red }), p, Object.assign({ yaw: t < 3 ? 0 : Math.sin(t * 4) * 0.25, flash: t > 2.3 && t < 2.42 }, t < 3.2 ? thud(t, 1.65) : S.sq(w)));
        hero(S, mark, hit && t < S.dur - 0.8 ? { sy: 0.3, sx: 1.5 } : {});
        if (hit && t < S.dur - 0.9) S.note = { p: [mark[0] + 34, mark[1] + 26, mark[2]], txt: 'PER MY LAST EMAIL!', col: '#ffffff' };
      },
    },
    mm: {
      bi: 2, dur: 13.2, name: 'THE MICROMANAGER', sub: '"GOT A MINUTE?"', tag: 'PURPLE = HE HUNTS YOU', col: PUR, at: 4.6, tag2: [8.6, 'HE CAN\'T RIDE THE FAST TRACK'],
      cues: [[1.2, 'fall'], [1.7, 'ask'], [2.5, 'ask'], [3.1, 'buzz'], [3.7, 'hatch'], [4.5, 'gong'], [6.6, 'mmhop'], [7.3, 'mmhop'], [7.2, 'hop', 1], [8.6, 'elevator'], [9.4, 'mmhop'], [10.1, 'mmhop'], [10.4, 'lure']],
      cam: (S) => {
        const n = S.rows - 1, a = S.at(n, 1), k = S.at(n - 1, 0);
        return [[1.3, [a[0], a[1] + 40, a[2] - 20], 0.5, 0.34, 120], [2.9, [a[0], a[1] + 8, a[2]], 0.35, 0.2, 56], [4.3, [a[0], a[1] + 17, a[2]], -0.05, -0.04, 62], [5.9, [a[0] + 2, a[1] + 21, a[2]], 0.12, 0.02, 40], [7, [a[0] - 6, a[1] + 26, a[2] - 10], 0.45, 0.4, 116], [8.7, [k[0] - 8, k[1] + 10, k[2]], 0.35, 0.36, 122], [10.2, [k[0] - 14, k[1] + 8, k[2]], 0.2, 0.3, 118], [10.9, [k[0] - 14, k[1] + 8, k[2]], 0.15, 0.3, 122], [11.9, S.at(1, 0).map((v, i) => v + [6, 10, 0][i]), 0.25, 0.3, 92]];
      },
      act(t, S) {
        const n = S.rows - 1, a = [n, 1], A = S.at(...a), k = [n - 1, 0], K = S.at(...k), off = [K[0] - 38, K[1] + 14, K[2]], top = S.at(1, 0);
        // invite tumbles in, shakes, opens
        if (t < 3.7) { const d = drop(S, S.at(n - 1, 1), 1.2), w = S.path([[n - 1, 1], a], 2.2, 0.6); if (d.on) S.put(M().egg(), t < 2.2 ? d.p : w.p, Object.assign({ yaw: t > 3 ? Math.sin(t * 60) * 0.25 : 0.1, s: t > 3 ? 1 + (t - 3) * 0.4 : 1 }, t < 2.2 ? thud(t, 1.65) : S.sq(w))); }
        else {
          const w = S.path([a, k], 6.5, 0.7), w2 = S.path([k, { p: off }], 10.05, 0.7, 0.3);
          let p = t < 6.8 ? w.p : K, o = { yaw: t < 6 ? Math.sin(t * 1.7) * 0.25 : -0.5, s: popIn(t, 3.7) }, air = w.air;
          if (t >= 10.05) { const u = t - 10.05; p = u < 0.3 ? w2.p : [off[0] - (u - 0.3) * 20, off[1] - 260 * (u - 0.3) * (u - 0.3), off[2]]; o.roll = u * 6; o.pivot = 16; air = true; }
          if (t < 12.2) S.put(M().mm({ walk: air ? 0.8 : 0 }), p, o);
          if (t > 3.7 && t < 4.4) S.burst = { p: [A[0], A[1] + 14, A[2]], t: t - 3.7, col: PUR };
          if (t > 10.6 && t < 11.6) S.note = { p: [K[0] + 12, K[1] + 40, K[2]], txt: 'REASSIGNED! +500', col: YEL };
        }
        // the hero flees left and up, then rides
        const h0 = S.at(n, 0), park = [K[0] - 42, K[1] + 2, K[2]], u1 = U.clamp((t - 6.2) / 0.3, 0, 1), u2 = U.clamp((t - 8.6) / 1.2, 0, 1), ride = S.lerp(park, [top[0] - 40, top[1] + 26, top[2]], U.ease(u2));
        S.start = h0;
        let hp = S.lerp(h0, park, u1, 26);
        if (t >= 8.6) hp = u2 < 1 ? ride : S.lerp(ride, top, U.clamp((t - 9.8) / 0.3, 0, 1), 10);
        if (t > 1.2 && t < S.dur - 0.7 && t < 9.9) S.put(M().track(), t < 8.6 ? park : ride, { s: popIn(t, 1.2) });
        hero(S, hp, { yaw: t > 4 && t < 8.6 ? 0.9 : 0.4, up: t >= 8.6 && t < 12.4 });
      },
    },
    holiday: {
      bi: 3, dur: 8.6, name: 'COMPANY HOLIDAY', sub: 'EVERYBODY FREEZES.', tag: 'GREEN = GRAB IT', col: GRN, at: 4.6,
      cues: [[1.2, 'fall'], [1.7, 'half'], [2.6, 'ask'], [2.9, 'mmhop'], [4.0, 'hop', 1], [4.3, 'freeze'], [4.5, 'great']],
      cam: (S) => { const h = S.at(2, 1); return [[1.4, [h[0], h[1] + 10, h[2]], 0.5, 0.34, 90], [3.2, [h[0], h[1] + 2, h[2]], 0.25, 0.36, 130], [4.5, [h[0] + 6, h[1] + 8, h[2]], -0.15, 0.24, 118], [7.4, [h[0] + 4, h[1] + 4, h[2]], 0.2, 0.32, 134]]; },
      act(t, S) {
        const P = S.at(2, 1), d = drop(S, P, 1.2), ice = t > 4.3, tt = Math.min(t, 4.3), T = S.t; S.start = S.at(3, 1);
        if (d.on && !ice) S.put(M().holiday(), d.p, Object.assign({ yaw: t * 0.8 }, thud(t, 1.65)));
        S.t = tt; // everything else stops the clock when the holiday lands
        const S2 = stage(S.g, tt), a = S2.path([[1, 0], [2, 0], [3, 0]], 2.4, 1.72, 0.4), b = S2.path([[1, 1], [2, 2], [3, 3]], 2.6, 1.5, 0.5), m = S2.path([[3, 2], [2, 2]], 4.12, 3, 0.8);
        S.t = T;
        if (t > 1.8 && t < S.dur - 0.9) {
          S.put(M().ask({}), a.p, { ice, s: popIn(t, 1.8), yaw: Math.sin(tt * 5) * 0.3 }); S.put(M().ask({}), b.p, { ice, s: popIn(t, 2), yaw: 0.2 });
          S.put(M().mm({ walk: 0.7 }), m.p, { ice, s: popIn(t, 2.2), yaw: -0.7 });
        }
        hero(S, S.lerp(S.at(3, 1), P, U.clamp((t - 4) / 0.3, 0, 1), 26), { up: ice, yaw: 0.2 });
        if (ice && t < 5.2) S.burst = { p: [P[0], P[1] + 12, P[2]], t: t - 4.3, col: '#8fd4ff' };
      },
    },
    credit: {
      bi: 4, dur: 9.4, name: 'THE CREDIT TAKERS', sub: 'THEY UNDO YOUR BOXES.', tag: 'GREEN = CATCH THEM', col: GRN, at: 4.4,
      cues: [[1.2, 'fall'], [1.7, 'half'], [2.9, 'undo'], [3.7, 'undo'], [4.4, 'promote'], [6.7, 'hop', 1], [7, 'catch']],
      cam: (S) => { const a = S.at(1, 0), b = S.at(3, 1); return [[1.4, [a[0], a[1] + 14, a[2]], 0.6, 0.28, 92], [3, [b[0], b[1] + 34, b[2] - 25], 0.4, 0.42, 104], [4.5, [b[0], b[1] + 17, b[2]], 0.05, 0.04, 54], [5.9, [b[0], b[1] + 18, b[2]], -0.25, 0.08, 58], [7, [b[0], b[1] + 14, b[2]], -0.4, 0.3, 90], [8.2, [b[0], b[1] + 14, b[2]], -0.1, 0.34, 100]]; },
      act(t, S) {
        const d = drop(S, S.at(1, 0), 1.2), w = S.path([[1, 0], [2, 0], [3, 1]], 2.6, 0.8), b = S.at(3, 1), hs = S.at(3, 2), hit = t > 6.98, full = S.g.B.need;
        S.start = hs;
        const back = t > S.dur - 0.9;
        if (!back) for (const [r, c, tt] of [[1, 0, 1.65], [2, 0, 2.9], [3, 1, 3.7]]) { S.set(r, c, t < tt ? full : 0); S.flash(r, c, tt); }
        if (d.on && !hit) S.put(M().credit({ walk: w.air ? 0.8 : 0 }), t < 2.6 ? d.p : w.p, Object.assign({ yaw: t > 4.2 ? Math.sin(t * 5) * 0.35 : 0.3 }, t < 2.6 ? thud(t, 1.65) : S.sq(w)));
        hero(S, S.lerp(hs, b, U.clamp((t - 6.7) / 0.3, 0, 1), 18), { yaw: t > 7 ? 0.2 : -0.9, up: hit });
        if (hit) { S.burst = { p: [b[0], b[1] + 14, b[2]], t: t - 6.98, col: GRN }; if (!back) S.note = { p: [b[0], b[1] + 40, b[2]], txt: 'CAUGHT! +300', col: GRN }; }
      },
    },
    quota: rule('QUOTA', 'EVERY BOX TAKES TWO HOPS.', 'HOP IT TWICE', YEL, [1, 2], ['1 OF 2', 'QUOTA MET!']),
    toggle: rule('TOGGLE', 'EVERY HOP FLIPS THE BOX.', 'DON\'T DOUBLE BACK', YEL, [1, 0, 1], ['DONE!', 'UNDONE!', 'DONE!']),
    revert: rule('THE THIRD HOP', 'A THIRD HOP UNDOES ONE.', 'STOP AT TWO', YEL, [1, 2, 1], ['1 OF 2', 'DONE!', 'UNDONE!']),
    rebrand: {
      bi: 2, dur: 6.8, name: 'REBRAND!', sub: 'NEW COLORS. DO IT ALL AGAIN.', tag: 'RE-ENDORSE EVERY BOX', col: '#5fe3d6', at: 2.2,
      cues: [[1.6, 'rebrand'], [2.3, 'rebrand'], [3.7, 'endorse', 9]],
      cam: (S) => { const q = S.at(S.g.p.r, S.g.p.c); return [[1.4, [0, -14, 60], 0.6, 0.42, 262], [3.2, [0, -14, 60], -0.1, 0.42, 250], [4.2, [q[0] * 0.8, q[1] + 8, q[2]], -0.15, 0.36, 128], [5.4, [q[0] * 0.8, q[1] + 8, q[2]], -0.3, 0.36, 122]]; },
      act(t, S) {
        const p = S.g.p;
        for (const row of S.cells) for (const c of row) { const tt = 1.6 + (S.rows - 1 - c.r) * 0.22 + c.c * 0.04; if (c.r && t < tt) { c.e = c.old ? 1 : 0; c.old = 0; c.pre = true; } S.flash(c.r, c.c, tt); }
        const again = t > 3.7 && t < S.dur - 0.9;
        if (again) { S.set(p.r, p.c, S.g.B.need); S.flash(p.r, p.c, 3.7); const q = S.at(p.r, p.c); S.note = { p: [q[0], q[1] + 38, q[2]], txt: 'LIKE THIS!', col: '#5fe3d6' }; }
        S.star(M().hero({ tier: S.g.badgeTier(), up: (t > 1.6 && t < 3) || again }), S.at(p.r, p.c), { yaw: 0.3 + Math.sin(t * 2) * 0.3 });
      },
    },
  });
  // What each one says for itself when you meet it in play
  const SAY = {
    good: ['INTERNS LOVE QUESTIONS.', 'HOP INTO ONE FOR +100.'],
    ask: ['THEY BOUNCE DOWN THE CHART.', 'STAY OUT FROM UNDER THEM.'],
    mm: ['HE CHASES YOU EVERYWHERE.', 'RIDE THE FAST TRACK TO LOSE HIM.'],
    holiday: ['GRAB IT AND EVERYBODY FREEZES.', 'EVEN MANAGEMENT.'],
    credit: ['THEY UNDO YOUR FINISHED BOXES.', 'CATCH ONE FOR +300.'],
  };
  const CPS = 30, GAP = 0.55, SAY0 = 0.9; // letters per second, pause between lines, pause after the name
  Ci.TIME = { spot: 1.7, zoom: 2.1, out: 1.5 };
  Ci.sayTime = (k) => SAY0 + SAY[k].reduce((n, l) => n + l.length / CPS + GAP, 0);
  Ci.enemies = ['good', 'ask', 'mm', 'holiday', 'credit'];
  Ci.all = Ci.enemies.concat('quota', 'rebrand', 'toggle', 'revert');
  Ci.ruleBoard = { quota: 1, toggle: 3, revert: 5 };

  // ---- camera: flat front view ⇄ keyframes, moving target, angle, zoom and lens together (a dolly zoom out of 2D)
  const FLAT = { T: [0, 0, 0], yaw: 0, pitch: 0, span: 288, fov: 0.012, k: 0 };
  const mix = (a, b, u) => ({ T: a.T.map((v, i) => U.lerp(v, b.T[i], u)), yaw: U.lerp(a.yaw, b.yaw, u), pitch: U.lerp(a.pitch, b.pitch, u), span: a.span * Math.pow(b.span / a.span, u), fov: a.fov * Math.pow(b.fov / a.fov, u), k: U.lerp(a.k, b.k, u) });
  function camera(sc, S, t) {
    const ks = sc.cam(S).map(([at, T, yaw, pitch, span]) => ({ at, T, yaw, pitch, span, fov: 0.85, k: 1 }));
    if (SL.RM) return ks[0]; // reduced motion: one steady 3D shot, no swoops
    if (t < IN) return mix(FLAT, ks[0], U.ease(U.clamp((t - 0.15) / (IN - 0.15), 0, 1)));
    let i = 0; while (i < ks.length - 1 && t >= ks[i + 1].at) i++;
    const a = ks[i], b = ks[i + 1] || a, cam = b === a ? a : mix(a, b, U.ease(U.clamp((t - a.at) / (b.at - a.at), 0, 1)));
    return t > sc.dur - OUT ? mix(cam, FLAT, U.ease(U.clamp((t - sc.dur + OUT) / (OUT - 0.1), 0, 1))) : cam;
  }

  let layer = null;
  const actor = (g, e) => (e.type === 'ask' ? M().ask({ good: !g.B.lethalAsks }) : e.type === 'egg' && !(e.state === 'hatch' && e.t > 0.5) ? M().egg() : e.type === 'holiday' ? M().holiday() : e.type === 'credit' ? M().credit({ v: e.v }) : M().mm());
  const TALL = { ask: 18, good: 18, mm: 32, holiday: 21, credit: 31 }, CLOSE = { ask: 62, good: 62, mm: 78, holiday: 70, credit: 78 };
  // Everyone exactly where they were when time stopped
  function frozen(g, S, C, k) {
    const at = (e) => { const q = g.entPos(e), mv = e.state === 'hop' || e.state === 'kick'; return [q.x - 192, 144 - q.y, (mv ? U.lerp(e.fr, e.tr, e.t) : e.r) * DZ]; };
    for (const el of g.els) if (!el.used) { const q = BD.pos(g.L, el.cell.r, el.cell.c); S.put(M().track(), [q.x - 192, 144 - q.y, (el.cell.r + 1) * DZ]); }
    for (const c of g.coins) { const q = S.at(c.r, c.c); S.put(M().coin(), q); }
    let f = null;
    for (const e of g.enemies) {
      if (e.state === 'warn' || e.state === 'fall') continue;
      const p = at(e), left = e.facing === 0 || e.facing === 2, y0 = e.type === 'ask' || e.type === 'egg' || e.type === 'holiday' ? 0 : left ? -0.35 : 0.3;
      if (e !== C.e) { S.put(actor(g, e), p, { yaw: y0 }); continue; }
      f = p; // the star of the show is allowed to breathe
      const w = C.t * 2.4, ball = e.type === 'ask', o = { yaw: U.lerp(y0, C.yaw * 0.6 + Math.sin(w * 0.45) * 0.3, k), sy: 1 + Math.sin(w * 1.6) * (ball ? 0.06 : 0.02) * k, sx: 1 - Math.sin(w * 1.6) * (ball ? 0.04 : 0.01) * k };
      S.put(actor(g, e), p, o);
    }
    const p = g.p, up = p.facing < 2, lf = p.facing === 0 || p.facing === 2;
    if (p.state !== 'fall') S.star(M().hero({ tier: g.badgeTier() }), at(p), { yaw: up ? (lf ? Math.PI + 0.5 : Math.PI - 0.5) : lf ? -0.45 : 0.45 });
    return f || at(p);
  }

  // In play: still → spotlight → zoom → explanation → (key) → zoom out
  let snap = null;
  function spotlight(ctx, g, C, k, now) {
    const sc = SC[C.key], p = g.entPos(C.e), h = TALL[C.key], q = { x: p.x, y: p.y - h / 2 }, r = h / 2 + 13;
    const e = U.ease(k), R = U.lerp(340, r, e);
    ctx.fillStyle = `rgba(4,4,12,${0.68 * e})`; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.moveTo(q.x + R, q.y); ctx.arc(q.x, q.y, R, 0, Math.PI * 2); ctx.closePath(); ctx.fill('evenodd');
    if (k < 1) return;
    const pulse = 1.5 + Math.sin(now * 6) * 1.5;
    for (const [w, c] of [[4, '#000000'], [2, sc.col]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(q.x, q.y, R + pulse, 0, 7); ctx.stroke(); }
    const txt = 'SOMETHING NEW...', w = F.width(txt, 2) / 2 + 6, below = q.y + r + 24 < H - 8;
    F.draw(ctx, txt, Math.round(U.clamp(q.x, w, W - w)), Math.round(below ? q.y + r + 10 : q.y - r - 20), { ps: 2, color: '#ffffff', align: 'c', outline: '#000000' });
  }
  Ci.drawLive = function (ctx, g, now) {
    const C = g.cine, T = Ci.TIME, sc = SC[C.key];
    if (Ci.last === C && Math.abs(C.t - Ci.lastT) < 0.032) return;
    Ci.last = C; Ci.lastT = C.t;
    if (!snap) { snap = U.canvas(W, H); snap.x = snap.getContext('2d'); snap.x.imageSmoothingEnabled = false; }
    if (!C.snap) { SL.Render.still(snap.x, g, now); C.snap = true; }
    if (C.ph === 'spot') { ctx.drawImage(snap, 0, 0); spotlight(ctx, g, C, U.clamp((C.pt - 0.25) / 0.7, 0, 1), now); return; }
    const k = SL.RM ? (C.ph === 'out' && C.pt > T.out - 0.3 ? 0 : 1) : C.ph === 'in' ? U.ease(U.clamp(C.pt / T.zoom, 0, 1)) : C.ph === 'out' ? 1 - U.ease(U.clamp(C.pt / (T.out - 0.25), 0, 1)) : 1;
    C.yaw = 0.42 * Math.cos(C.t * 0.32);
    const S = stage(g, C.t); S.dur = 1e9;
    S.cells = g.cells.map((row) => row.map((c) => Object.assign({}, c, { flash: 0 })));
    const p = frozen(g, S, C, k), h = TALL[C.key];
    scene(ctx, g, S, mix(FLAT, { T: [p[0], p[1] + h * 0.5, p[2]], yaw: C.yaw, pitch: 0.2, span: CLOSE[C.key] * 1.12, fov: 0.8, k: 1 }, k), now, 0.335);
    explain(ctx, sc, C, now);
    // the flat still fades over the 3D at both ends, so neither cut is visible
    const fade = C.ph === 'in' ? 1 - C.pt / 0.6 : C.ph === 'out' ? (C.pt - T.out + 0.4) / 0.35 : 0;
    if (fade > 0) { ctx.globalAlpha = Math.min(1, fade); ctx.drawImage(snap, 0, 0); if (C.ph === 'in') spotlight(ctx, g, C, 1, now); ctx.globalAlpha = 1; }
  };
  const chip = (ctx, txt, y, col) => { const w = F.width(txt, 2) + 18; ctx.fillStyle = col; U.roundRect(ctx, Math.round(192 - w / 2), y, w, 18, 4); ctx.fill(); F.draw(ctx, txt, 192, y + 4, { ps: 2, color: '#0a0a12', align: 'c' }); };
  const prompt = (ctx, txt, t) => { if (t % 1 < 0.65) F.draw(ctx, txt, 192, H - 17, { ps: 2, color: YEL, align: 'c' }); };
  function explain(ctx, sc, C, now) {
    const io = C.ph === 'in' ? U.ease(U.clamp((C.pt - 0.7) / 0.9, 0, 1)) : C.ph === 'out' ? 1 - U.ease(U.clamp(C.pt / 0.6, 0, 1)) : 1, low = Math.round(122 * io);
    ctx.fillStyle = '#07070c'; ctx.fillRect(0, 0, W, Math.round(16 * io)); ctx.fillRect(0, H - low, W, low);
    if (C.ph !== 'say') return;
    const t = C.pt, y = H - 115;
    let ps = 4; while (ps > 1 && F.width(sc.name, ps) > 360) ps--;
    ctx.globalAlpha = U.clamp(t / 0.35, 0, 1);
    F.gradient(ctx, sc.name, 192, y, ps, ['#ffffff', sc.col], { outline: '#000000', od: 2 });
    ctx.globalAlpha = U.clamp((t - 0.45) / 0.3, 0, 1); chip(ctx, sc.tag, y + 27, sc.col); ctx.globalAlpha = 1;
    let t0 = SAY0;
    SAY[C.key].forEach((l, i) => { // typed out at reading speed
      const n = Math.floor(U.clamp((t - t0) * CPS, 0, l.length)); t0 += l.length / CPS + GAP;
      if (n) F.draw(ctx, l.slice(0, n), Math.round(192 - F.width(l, 2) / 2), y + 53 + i * 17, { ps: 2, color: '#ffffff' });
    });
    if (C.hold) prompt(ctx, 'PRESS ANY KEY', C.t - C.ht); else F.draw(ctx, 'ENTER: SKIP', W - 8, 5, { color: '#6c7288', align: 'r' });
  }

  // ---- intermissions: the intern demonstrates the floor's rule on a three-row org chart, on a loop
  const DEMO = {
    normal: [[2, 0], [1, 0], [2, 1], [1, 1], [2, 2], [1, 1], [0, 0]],
    quota: [[2, 0], [1, 0], [2, 0], [1, 0], [2, 1], [1, 1], [2, 1], [1, 1], [2, 2], [1, 1], [2, 2], [1, 1], [0, 0]],
    rebrand: [[2, 0], [1, 0], [2, 1], [1, 0], [2, 0], [1, 0], [2, 1], [1, 1], [2, 2], [1, 1], [0, 0]],
    toggle: [[2, 0], [1, 0], [2, 1], [1, 1], [2, 1], [1, 1], [2, 1]],
    revert: [[2, 0], [1, 0], [2, 0], [1, 0], [2, 0], [1, 0], [2, 0]],
  };
  const T0 = 1.1, EV = 0.62;
  Ci.lesson = function (g, time) { // demo state at a given time: cells, how many landings so far, what the last one did
    const m = g.B.mode, way = DEMO[m], loop = T0 + way.length * EV + 1.6, t = time % loop, need = g.B.need, e = {};
    const n = U.clamp(Math.floor((t - T0 - 0.3) / EV) + 2, 1, way.length), done = () => ['1,0', '1,1', '2,0', '2,1', '2,2'].every((k) => (e[k] || 0) >= need);
    let reb = false, rebrand = false, msg = '', undone = false, full = false;
    for (let i = 0; i < n; i++) {
      const k = way[i].join(','), was = e[k] || 0; msg = ''; undone = rebrand = false;
      if (way[i][0] === 0) { msg = 'PROMOTED!'; continue; }
      if (full) continue;
      if (m === 'toggle') e[k] = was ? 0 : 1; else if (m === 'revert' && was >= need) e[k] = need - 1; else e[k] = Math.min(need, was + 1);
      undone = e[k] < was; msg = undone ? 'UNDONE!' : e[k] === was ? '' : e[k] >= need ? 'DONE!' : '1 OF 2';
      if (m === 'rebrand' && !reb && i === 2) { reb = rebrand = true; for (const q in e) e[q] = 0; msg = 'REBRAND!'; }
      full = done();
    }
    return { t, loop, n, e, reb, rebrand, undone, msg, way, at: n < 2 ? 0 : T0 + (n - 2) * EV + 0.3 };
  };
  Ci.drawIntermission = function (ctx, g, now) {
    const B = g.B, th = g.theme, D = Ci.lesson(g, g.stateT), t = D.t;
    const mini = Object.create(g, { L: { value: BD.layout(3) }, B: { value: Object.assign({}, B, { rows: 3 }) }, rebranded: { value: D.reb } });
    const S = stage(mini, t); S.dur = 1e9;
    S.cells = [0, 1, 2].map((r) => g.cells[r].map((c) => Object.assign({}, c, { e: D.e[r + ',' + c.c] || 0, old: 0, flash: 0 })));
    const [lr, lc] = D.way[D.n - 1];
    if (D.n > 1 || t > 0.3) S.flash(lr, lc, D.at);
    if (D.rebrand) for (const row of S.cells) for (const c of row) if (c.r) S.flash(c.r, c.c, D.at);
    const w = S.path(D.way, T0, EV), next = w.air ? w.dx : 1, back = w.air && D.way[w.k + 1] && D.way[w.k + 1][0] < D.way[w.k][0];
    const drop0 = U.clamp(t / 0.4, 0, 1), p = [w.p[0], w.p[1] + 90 * (1 - drop0 * drop0), w.p[2]];
    S.star(M().hero({ tier: g.badgeTier(), up: D.msg === 'PROMOTED!' }), p, Object.assign({ yaw: back ? (next < 0 ? Math.PI + 0.6 : Math.PI - 0.6) : next < 0 ? -0.5 : 0.5 }, S.sq(w)));
    if (D.msg && t > 0.4) S.note = { p: [w.p[0], w.p[1] + 40, w.p[2]], txt: D.msg, col: D.undone ? RED : D.msg === '1 OF 2' ? YEL : D.msg === 'REBRAND!' ? '#5fe3d6' : GRN };
    S.noteTop = 61;
    const a = S.at(0, 0), b = S.at(2, 1), c = [0, (a[1] + b[1]) / 2 - 7, 30];
    scene(ctx, mini, S, { T: c, yaw: SL.RM ? 0.3 : 0.32 * Math.cos(g.stateT * 0.35), pitch: 0.3, span: 296, fov: 0.7, k: 1 }, now, 0.47);
    ctx.fillStyle = '#07070c'; ctx.fillRect(0, 0, W, 56); ctx.fillRect(0, H - 78, W, 78);
    ctx.fillStyle = th.accent; ctx.fillRect(0, 56, W, 2); ctx.fillRect(0, H - 80, W, 2);
    F.draw(ctx, 'FLOOR ' + B.floor + (g.round > 1 ? '  ·  ROUND ' + g.round : ''), 192, 7, { ps: 2, color: th.accent, align: 'c' });
    let ps = 5; while (ps > 1 && F.width(B.name, ps) > 364) ps--;
    F.gradient(ctx, B.name, 192, 25 + (5 - ps) * 2, ps, ['#ffffff', th.accent], { outline: '#000000' });
    B.tips.forEach((l, i) => F.draw(ctx, l, 192, H - 70 + i * 18, { ps: F.width(l, 2) > 376 ? 1 : 2, color: '#ffffff', align: 'c' }));
    if (g.stateT > 0.7) prompt(ctx, 'PRESS ANY KEY TO START', g.stateT - 0.7);
  };

  Ci.draw = function (ctx, g, now) {
    // 30 frames a second is plenty for the 3D, and it keeps slow laptops smooth
    const { t } = g.cine;
    if (Ci.last === g.cine && Math.abs(t - Ci.lastT) < 0.032) return;
    Ci.last = g.cine; Ci.lastT = t;
    stagedFrame(ctx, g, g.cine.key, t, now);
  };
  function stagedFrame(ctx, g, key, t, now) {
    const sc = SC[key];
    const S = stage(g, t); S.dur = sc.dur;
    S.cells = g.cells.map((row) => row.map((c) => Object.assign({}, c, { flash: 0 })));
    sc.act(t, S);
    scene(ctx, g, S, camera(sc, S, t), now, 0.43);
    titles(ctx, sc, t, now, g);
  }
  function scene(ctx, g, S, cam, now, cy) {
    const k = cam.k, th = g.theme, rows = g.B.rows;
    // the flat cards become the front faces of the blocks
    if (!layer) { layer = U.canvas(W, H); layer.x = layer.getContext('2d', { willReadFrequently: true }); }
    layer.x.clearRect(0, 0, W, H);
    SL.Render.cards(layer.x, g, S.cells, now);
    const tex = layer.x.getImageData(0, 0, W, H), bg = SL.Render.backdrop(g.B.key);
    R3.begin(W, H);
    R3.camera(cam.T, cam.yaw, cam.pitch, cam.span, cam.fov, U.lerp(0.5, cy, k));
    const far = -70, X = 1400, dimK = U.lerp(1, 0.5, k);
    R3.quad([[-X, 700, far], [X, 700, far], [X, -700, far], [-X, -700, far]], { tex: bg, uv: [[192 - X, 144 - 700], [192 + X, 144 - 700], [192 + X, 144 + 700], [192 - X, 144 + 700]], wrap: 'mirror', shade: dimK });
    const base = S.at(rows - 1, 0)[1] - BD.CH - 26 * k - 1;
    if (k > 0.02) { // carpet tiles
      const c1 = U.shade(th.edge, -0.45), c2 = U.shade(th.edge, -0.55);
      if (!SL.Cine.tile) SL.Cine.tile = {};
      const tl = SL.Cine.tile[g.B.key] || (SL.Cine.tile[g.B.key] = (() => { const c = U.canvas(64, 64), x = c.getContext('2d'); x.fillStyle = c1; x.fillRect(0, 0, 64, 64); x.fillStyle = c2; x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32); return R3.image(c); })());
      R3.quad([[-X, base, far], [X, base, far], [X, base, 900], [-X, base, 900]], { tex: tl, wrap: true, uv: [[-X, far], [X, far], [X, 900], [-X, 900]], shade: 0.9 });
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c <= r; c++) {
      const cell = S.cells[r][c], q = S.at(r, c), x0 = q[0] - BD.CW / 2, x1 = x0 + BD.CW, y1 = q[1], y0 = y1 - BD.CH, z1 = q[2] + 14, z0 = q[2] - 14;
      const full = r && cell.e >= g.B.need, reb = g.B.mode === 'rebrand' && g.rebranded && !cell.pre;
      const top = full ? (reb ? th.done2 : th.done) : r && cell.e ? th.half : th.card, sx = x0 + 192, sy = 144 - y1;
      const uv = [[sx, sy], [sx + BD.CW, sy], [sx + BD.CW, sy + BD.CH], [sx, sy + BD.CH]];
      R3.quad([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], { tex, uv });
      R3.quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], { col: top, shade: full ? 1.1 : 0.9 });
      const side = U.shade(full ? (reb ? th.done2Edge : th.doneEdge) : th.edge, 0);
      R3.quad([[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], { col: side, shade: 0.85 });
      R3.quad([[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], { col: side, shade: 0.65 });
      if (k > 0.02) { // each step grows a plinth as the chart turns solid
        const p1 = y0, p0 = y0 - 26 * k, i = 2;
        R3.quad([[x0 + i, p1, z1 - i], [x1 - i, p1, z1 - i], [x1 - i, p0, z1 - i], [x0 + i, p0, z1 - i]], { col: side, shade: 0.5 });
        R3.quad([[x1 - i, p1, z1 - i], [x1 - i, p1, z0], [x1 - i, p0, z0], [x1 - i, p0, z1 - i]], { col: side, shade: 0.4 });
        R3.quad([[x0 + i, p1, z0], [x0 + i, p1, z1 - i], [x0 + i, p0, z1 - i], [x0 + i, p0, z0]], { col: side, shade: 0.32 });
      }
    }
    for (const [, p] of S.list) { // shadows on whichever box is underneath
      for (let r = 0; r < rows; r++) for (let c = 0; c <= r; c++) { const q = S.at(r, c); if (Math.abs(p[0] - q[0]) < 23 && Math.abs(p[2] - q[2]) < 14 && p[1] >= q[1] - 2) R3.shadow(p[0], q[1], p[2], Math.max(4, 9 - (p[1] - q[1]) * 0.05)); }
    }
    S.list.forEach(([parts, p, o], i) => R3.model(parts, Object.assign({ x: p[0], y: p[1], z: p[2], id: i + 1 }, o)));
    if (S.burst && S.burst.t < 0.9) {
      const b = S.burst, r = U.rng(7);
      for (let i = 0; i < 22; i++) { const a = r() * 6.28, e = r() * 2.4 - 0.7, v = 30 + r() * 45, s = 2.6 * (1 - b.t / 0.9), o = [Math.cos(a) * Math.cos(e) * v * b.t, Math.sin(e) * v * b.t + 25 * b.t - 90 * b.t * b.t, Math.sin(a) * Math.cos(e) * v * b.t]; R3.model([{ x: 0, y: 0, z: 0, w: s, h: s, d: s, c: i % 3 ? b.col : '#ffffff' }], { x: b.p[0] + o[0], y: b.p[1] + o[1], z: b.p[2] + o[2], yaw: a, roll: b.t * 8, id: 0 }); }
    }
    R3.finish(ctx, k > 0.02);
    if (S.note) { const q = R3.project(S.note.p); if (q) { const w = F.width(S.note.txt, 2) / 2 + 6; F.draw(ctx, S.note.txt, Math.round(U.clamp(q.x, w, W - w)), Math.round(U.clamp(q.y, S.noteTop || 30, 200)), { ps: 2, color: S.note.col, align: 'c', outline: '#000000' }); } }
  }

  function titles(ctx, sc, t, now, g) {
    const io = U.ease(U.clamp(Math.min(t / 0.5, (sc.dur - t) / 0.5), 0, 1)), bar = Math.round(18 * io), low = Math.round(84 * io);
    ctx.fillStyle = '#07070c'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - low, W, low);
    if (io < 1) return;
    const u = U.clamp((t - sc.at) / 0.16, 0, 1);
    if (u > 0) {
      let ps = 5; while (ps > 1 && F.width(sc.name, ps) > 350) ps--;
      const y = H - 78 + Math.round((1 - u) * -60);
      ctx.globalAlpha = u;
      F.gradient(ctx, sc.name, 192, y, ps, ['#ffffff', sc.col], { outline: '#000000', od: 2 });
      ctx.globalAlpha = 1;
      if (t > sc.at + 0.35) F.draw(ctx, sc.sub, 192, H - 47, { ps: F.width(sc.sub, 2) > 376 ? 1 : 2, color: '#ffffff', align: 'c' });
      if (t > sc.at + 0.8) chip(ctx, sc.tag2 && t > sc.tag2[0] ? sc.tag2[1] : sc.tag, H - 27, sc.col);
    } else F.draw(ctx, sc.rule ? 'NEW RULE' : 'NEW ON THE FLOOR', 192, H - 46, { ps: 2, color: Math.floor(now * 6) % 2 ? '#ffffff' : YEL, align: 'c' });
    F.draw(ctx, 'PRESS START', W - 8, 7, { color: '#8d93a6', align: 'r' });
  }
})();
