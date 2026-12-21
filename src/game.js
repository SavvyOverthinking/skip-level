/* SKIP LEVEL — game rules and state. No drawing in here: render.js reads this state, audio listens to game.events. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const U = SL.U, BD = SL.Board, DR = BD.DR, DC = BD.DC;
  const HOP = 0.3, PAUSE = 0.045;
  const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const DEATH = ['CIRCLING BACK!', 'THIS COULD HAVE BEEN AN EMAIL!', 'NEW PHONE, WHO DIS?', 'I WAS ON MUTE!', 'HARD STOP!', 'PER MY LAST EMAIL!'];
  const ATTRACT_PAGES = [7, 9.5, 0, 7]; // title, meet the org, one cinematic, top performers → then a demo

  class Game {
    constructor() {
      this.events = []; this.god = false; this.botOn = false; this.timeScale = 1; this.paused = false;
      this.flash = 0; this.highlight = -1; this.deaths = 0; this.doors = 0; this.els = [];
      this.attractStart(0);
    }
    emit(t, a) { this.events.push([t, a]); }
    sfx(n, a) { if (!this.demo) this.emit('sfx', [n, a]); }
    get B() { return SL.BOARDS[this.bi]; }
    get theme() { return SL.THEMES[this.B.key]; }
    title() { return this.round > 1 && this.ti === 0 ? 'INTERN (ACQUIRED)' : SL.TITLES[Math.min(this.ti, 8)]; }
    shortTitle() { return SL.SHORT_TITLES[Math.min(this.ti, 8)]; }
    badgeTier() { return this.ti <= 1 ? 0 : this.ti <= 3 ? 1 : this.ti <= 5 ? 2 : 3; }
    exists(r, c) { return BD.exists(this.L, r, c); }
    cell(r, c) { return this.exists(r, c) ? this.cells[r][c] : null; }
    pos(r, c) { return BD.pos(this.L, r, c); }

    // ------------------------------------------------------------ flow
    attractStart(page) {
      this.mode = 'attract'; this.state = 'attract'; this.cine = null; this.page = page; this.pageT = 0; this.demo = false; this.music = null;
      this.bi = 0; this.round = 1; this.ti = 0; this.score = 0; this.lives = 3; this.paused = false;
      this.setupBoard();
    }
    newGame() {
      this.mode = 'game'; this.demo = false; this.score = 0; this.lives = 3; this.round = 1; this.bi = 0; this.ti = 0;
      this.nextLife = 10000; this.highlight = -1; this.paused = false;
      this.startBoard(false); this.sfx('start');
    }
    startDemo() {
      this.mode = 'demo'; this.demo = true; this.score = 0; this.lives = 3; this.round = 1; this.ti = 3; this.nextLife = 1e9;
      this.bi = U.pick([1, 2, 3, 4]);
      this.startBoard(true);
    }
    startBoard(skipIntro) {
      this.setupBoard();
      this.state = skipIntro ? 'play' : 'intro'; this.stateT = 0;
      this.music = this.demo ? null : this.B.key;
      SL.Input.flush();
    }
    setupBoard() {
      const B = this.B, rr = U.rng(1000 + this.bi * 97 + this.round * 13);
      this.L = BD.layout(B.rows);
      const names = U.shuffle(SL.NAMES.slice(), rr);
      let ni = 0;
      this.cells = [];
      for (let r = 0; r < B.rows; r++) {
        const row = [];
        for (let c = 0; c <= r; c++) {
          const head = r === 0;
          row.push({
            r, c, e: 0, old: 0, flash: 0, name: head ? B.head : names[ni++ % names.length],
            title: head ? B.titles[0] : B.ctitles ? U.pick(B.ctitles, rr) : B.titles[r], seed: Math.floor(rr() * 1e6),
          });
        }
        this.cells.push(row);
      }
      this.ramp = null; this.cine = null;
      this.enemies = []; this.coins = []; this.fx = []; this.floats = []; this.bubbles = []; this.banners = [];
      this.els = B.elevators.map(([side, k]) => ({ side, k, used: false, cell: BD.elevatorCell(side, k), x: 0, y: 0, ride: false, gone: 0 }));
      this.p = this.mkPlayer(B.rows - 1, 0);
      this.bt = 0; this.complete = false; this.rebranded = false; this.freeze = 0; this.lure = null; this.shake = 0;
      this.quarterNoted = false; this.lastAsk = -9; this.speed = 1;
      this.next = {};
      for (const k in B.spawn) this.next[k] = B.spawn[k][0];
    }
    mkPlayer(r, c) {
      return { r, c, fr: r, fc: c, tr: r, tc: c, t: 0, state: 'idle', cool: 0.15, facing: 1, inv: 0, side: 1, aim: false, byV: false, wob: 0, off: false, land: 0, arc: 0, ride: null, fx: 0, fy: 0, vx: 0, vy: 0 };
    }

    // ------------------------------------------------------------ main update
    update(dt) {
      if (this.paused) return;
      if (this.ramp) dt = this.rampTime(dt);
      if (!(this.cine && this.cine.live)) this.tick(dt);
      switch (this.state) {
        case 'attract': this.updAttract(dt); break;
        case 'intro':
          this.updIntro(dt);
          break;
        case 'cine': this.updCine(dt); break;
        case 'play': this.demoStart(); if (this.state === 'play') this.updPlay(dt); break;
        case 'dying': this.updDying(dt); break;
        case 'promoted': this.stateT += dt; if (this.stateT >= 4.4) { this.state = 'transition'; this.stateT = 0; this.sfx('elevator'); } break;
        case 'transition': this.stateT += dt; if (this.stateT >= 1.2) this.nextBoard(); break;
        case 'acquired':
          this.stateT += dt;
          if (this.stateT >= 6.5) { this.round++; this.bi = 0; this.ti = 0; this.startBoard(false); this.doors = 0.6; }
          break;
        case 'gameover':
          this.stateT += dt;
          if (this.stateT >= 3.6 || (this.stateT > 1.2 && (SL.Input.takePress('Enter', 'Space', 'NumpadEnter') || SL.Input.takeTap()))) this.afterGameOver();
          break;
        case 'entry': this.updEntry(dt); break;
      }
    }
    tick(dt) {
      this.vt = (this.vt || 0) + dt; // the board's own clock: it slows and stops with the game
      this.shake = Math.max(0, this.shake - dt * 18);
      this.flash = Math.max(0, this.flash - dt * 2.5);
      this.doors = Math.max(0, this.doors - dt);
      for (const f of this.fx) { f.t += dt; f.vy += (f.g ?? 220) * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
      this.fx = this.fx.filter((f) => f.t < f.life);
      for (const f of this.floats) f.t += dt;
      this.floats = this.floats.filter((f) => f.t < 1);
      for (const b of this.bubbles) b.t += dt;
      this.bubbles = this.bubbles.filter((b) => b.t < b.life);
      for (const b of this.banners) b.t += dt;
      this.banners = this.banners.filter((b) => b.t < 1.8);
      for (const row of this.cells) for (const c of row) if (c.flash > 0) c.flash -= dt;
      for (const el of this.els) if (el.gone > 0) el.gone -= dt;
    }
    demoStart() {
      if (this.mode === 'demo' && (SL.Input.takePress('Enter', 'Space', 'NumpadEnter') || SL.Input.takeTap())) this.newGame();
    }
    // Between floors: a little org chart where the intern shows how this floor works, until you press a key
    updIntro(dt) {
      const a = SL.Cine.lesson(this, this.stateT), b = SL.Cine.lesson(this, this.stateT + dt);
      this.stateT += dt;
      if (b.n > a.n && this.stateT < b.loop) { this.sfx('hop', 1); this.sfx(b.undone ? 'undo' : 'endorse', b.n * 2); if (b.rebrand) this.sfx('rebrand'); } // sound on the first pass only
      const go = SL.Input.takeAnyPress() || SL.Input.takeTap();
      if (this.botOn ? this.stateT > 2 : go && this.stateT > 0.7) { this.state = 'play'; this.stateT = 0; SL.Input.flush(); this.sfx('select'); }
    }
    // The first time a new character shows up, the game slows to a standstill around it, spotlights it, zooms in and
    // explains it. A key press zooms back out and time ramps up again from exactly where it stopped.
    // ramp.dir: -1 slowing down, 1 speeding back up.
    meet(key, e) {
      if (this.mode !== 'game' || this.state !== 'play' || this.complete || this.ramp || !SL.Cine || !SL.Cine.scenes[key] || (this.botOn && !this.botCine) || SL.Cine.seen(key)) return false;
      this.ramp = { dir: -1, t: 0, dur: 1.6, key, e }; this.sfx('slow');
      return true;
    }
    rampTime(dt) { // real seconds in, game seconds out
      const R = this.ramp;
      if (this.state !== 'play' || (R.dir < 0 && R.e && R.e.dead)) { this.ramp = null; return dt; }
      R.t += dt;
      const u = Math.min(1, R.t / R.dur);
      if (u >= 1) { this.ramp = null; if (R.dir < 0) { this.freezeFrame(R.key, R.e); return 0; } }
      return dt * (R.dir < 0 ? (1 - u) * (1 - u) : u * u);
    }
    freezeFrame(key, e) {
      SL.Cine.mark(key);
      this.cine = { key, e, live: true, ph: 'spot', t: 0, pt: 0, hold: false };
      this.state = 'cine'; SL.Input.flush(); this.sfx('focus');
    }
    // How loud the music should be: it fades with time itself
    musicLevel() {
      const R = this.ramp;
      if (this.state === 'cine') return 0.16;
      return R ? 0.16 + 0.84 * (R.dir < 0 ? Math.pow(Math.max(0, 1 - R.t / R.dur), 2) : Math.min(1, R.t / R.dur)) : 1;
    }
    updLive(dt) {
      const C = this.cine, T = SL.Cine.TIME, go = (ph) => { C.ph = ph; C.pt = 0; };
      C.t += dt; C.pt += dt;
      if (C.ph === 'spot') { if (C.pt >= T.spot) { go('in'); this.sfx('zoom'); } return; }
      if (C.ph === 'in') { if (C.pt >= T.zoom) go('say'); return; }
      if (C.ph === 'out') { if (C.pt >= T.out) this.resume(); return; }
      // Presses only count once it's all been said, so mashing a hop key can't skip it. Enter always moves on.
      if (!C.hold && C.pt >= SL.Cine.sayTime(C.key)) { C.hold = true; C.ht = C.t; SL.Input.flush(); }
      if ((C.hold && C.t > C.ht + 0.25 && (SL.Input.takeAnyPress() || SL.Input.takeTap())) || SL.Input.takePress('Enter', 'NumpadEnter')) { C.hold = false; go('out'); this.sfx('unzoom'); }
    }
    resume() {
      this.cine = null; this.state = 'play'; this.ramp = { dir: 1, t: 0, dur: 1.2 }; SL.Input.flush();
      this.p.inv = Math.max(this.p.inv, 0.5);
      for (const k in this.next) this.next[k] = Math.max(this.next[k], this.bt + 2);
    }
    updCine(dt) { // the staged version, for attract mode
      const C = this.cine, sc = SL.Cine.scenes[C.key];
      if (C.live) { this.updLive(dt); return; }
      C.t += dt;
      while (C.i < sc.cues.length && C.t >= sc.cues[C.i][0]) { const q = sc.cues[C.i++]; this.sfx(q[1], q[2]); }
      if (C.t < sc.dur) return;
      this.cine = null; this.bi = 0; this.setupBoard(); this.state = 'attract'; this.page = 3; this.pageT = 0;
    }
    // Attract mode shows the cinematics too, one per cycle. Number keys on the title screen play a specific one.
    attractCine(key) {
      const sc = SL.Cine.scenes[key];
      this.bi = sc.bi == null ? SL.Cine.ruleBoard[key] : sc.bi; this.setupBoard();
      if (key === 'rebrand') { this.rebranded = true; for (const row of this.cells) for (const c of row) if (c.r > 1) c.old = 1; }
      this.cine = { key, t: 0, i: 0 }; this.state = 'cine'; this.sfx('cine');
    }
    updAttract(dt) {
      const all = SL.Cine.all;
      for (let i = 0; i < all.length; i++) if (SL.Input.takePress('Digit' + (i + 1))) { this.attractCine(all[i]); return; }
      this.pageT += dt;
      if (SL.Input.takePress('Enter', 'Space', 'NumpadEnter') || SL.Input.takeTap()) { this.newGame(); return; }
      if (this.pageT >= ATTRACT_PAGES[this.page]) {
        this.page++; this.pageT = 0;
        if (this.page === 2) { this.show = ((this.show == null ? -1 : this.show) + 1) % SL.Cine.enemies.length; this.attractCine(SL.Cine.enemies[this.show]); return; }
        if (this.page >= ATTRACT_PAGES.length) this.startDemo();
      }
    }
    updPlay(dt) {
      const B = this.B;
      this.bt += dt;
      if (this.mode === 'demo' && this.bt > 18) { this.attractStart(0); return; }
      const ramp = B.mode === 'quota' ? 1 + 0.35 * U.clamp((this.bt - 20) / 50, 0, 1) : 1;
      this.speed = (1 + (this.round - 1) * 0.15) * ramp;
      if (B.mode === 'quota' && !this.quarterNoted && this.bt > 55) { this.quarterNoted = true; this.banner('QUARTER-END PUSH!'); this.sfx('gong'); this.shake = RM ? 0 : 3; }
      if (!this.complete && !(this.ramp && this.ramp.dir < 0)) this.spawnTick();
      this.updPlayer(dt);
      if (this.state !== 'play') return; // promoted, bounced or a cinematic started
      if (this.freeze > 0) this.freeze -= dt;
      for (const e of this.enemies) if (this.freeze <= 0 || e.state === 'fall') this.updEnemy(e, dt * this.speed);
      this.enemies = this.enemies.filter((e) => !e.dead);
      for (const k of this.coins) k.ttl -= dt;
      this.coins = this.coins.filter((k) => k.ttl > 0);
      if (this.lure && this.bt > this.lure.until && this.p.state !== 'ride') this.lure = null;
      this.collide();
    }

    // ------------------------------------------------------------ spawning
    spawnTick() {
      const S = this.B.spawn, div = 1 + (this.round - 1) * 0.15;
      for (const k in S) {
        if (this.bt < this.next[k]) continue;
        const s = S[k];
        const n = k === 'coin' ? this.coins.length
          : k === 'egg' ? this.enemies.filter((e) => e.type === 'egg' || e.type === 'mm').length
            : this.enemies.filter((e) => e.type === k).length;
        if (n < s[2]) { 
          this.next[k] = this.bt + (s[1] * (0.75 + Math.random() * 0.5)) / div;
          if (k === 'coin') { this.spawnCoin(); continue; }
          this.spawnEnemy(k);
          for (const o in S) if (o !== 'coin') this.next[o] = Math.max(this.next[o], this.bt + 1.3); // one arrival at a time
        }
        else this.next[k] = this.bt + 1;
      }
    }
    spawnEnemy(type) {
      const B = this.B;
      const busy = new Set(this.enemies.filter((e) => e.state === 'warn' || e.state === 'drop').map((e) => e.c));
      let c = Math.random() < 0.5 ? 0 : 1;
      if (busy.has(c)) c = 1 - c;
      if (busy.has(c)) { this.next[type] = this.bt + 0.6; return; }
      const step = type === 'credit' ? B.step.credit : B.step.ask;
      this.enemies.push({
        type, r: 1, c, fr: 1, fc: c, tr: 1, tc: c, t: 0, state: 'warn', wait: 0, step, hopDur: Math.min(0.3, step * 0.5),
        v: Math.random() < 0.5 ? 0 : 1, facing: 2, fx: 0, fy: 0, vx: 0, vy: 0,
      });
    }
    spawnCoin() {
      const free = [];
      for (const row of this.cells) for (const cell of row) {
        if (cell.r > 0 && !(cell.r === this.p.r && cell.c === this.p.c) && !this.coins.some((k) => k.r === cell.r && k.c === cell.c)) free.push(cell);
      }
      if (free.length) { const cell = U.pick(free); this.coins.push({ r: cell.r, c: cell.c, ttl: 6 }); }
    }

    // ------------------------------------------------------------ enemies
    updEnemy(e, dt) {
      switch (e.state) {
        case 'warn': e.t += dt; if (e.t >= 0.55) { e.state = 'drop'; e.t = 0; if (e.type !== 'egg') this.meet(e.type === 'ask' && !this.B.lethalAsks ? 'good' : e.type, e); } break;
        case 'drop': e.t += dt / 0.38; if (e.t >= 1) { e.t = 0; e.state = 'idle'; e.wait = e.step * 0.5; this.enemyLand(e); } break;
        case 'idle': e.wait -= dt; if (e.wait <= 0) this.enemyMove(e); break;
        case 'hop':
          e.t += dt / e.hopDur;
          if (e.t >= 1) {
            e.t = 0; e.r = e.tr; e.c = e.tc;
            if (!this.exists(e.r, e.c)) this.enemyFall(e);
            else { e.state = 'idle'; e.wait = Math.max(0.02, e.step - e.hopDur); this.enemyLand(e); }
          }
          break;
        case 'hatch':
          e.t += dt;
          if (e.t >= 0.3) this.meet('mm', e); // time runs out just as he's standing there
          if (e.t >= 0.8) {
            e.type = 'mm'; e.state = 'idle'; e.wait = 0.12; e.step = this.B.step.mm; e.hopDur = Math.min(0.3, e.step * 0.5);
            this.sfx('hatch'); this.bubble('GOT A MINUTE?', e, 1.3);
          }
          break;
        case 'fall': e.vy += 520 * dt; e.fx += e.vx * dt; e.fy += e.vy * dt; if (e.fy > 340) e.dead = true; break;
      }
    }
    enemyMove(e) {
      const d = e.type === 'mm' ? this.chase(e) : Math.random() < 0.5 ? 2 : 3;
      if (d < 0) { e.wait = 0.15; return; }
      e.fr = e.r; e.fc = e.c; e.tr = e.r + DR[d]; e.tc = e.c + DC[d]; e.t = 0; e.state = 'hop'; e.facing = d;
      if (e.type === 'mm') this.sfx('mmhop');
    }
    enemyLand(e) {
      if (e.type === 'ask' || e.type === 'egg') this.sfx('ask');
      if (e.type === 'egg' && e.r === this.B.rows - 1) { e.state = 'hatch'; e.t = 0; return; }
      if (e.type === 'credit') {
        const cell = this.cell(e.r, e.c);
        if (cell && cell.r > 0 && cell.e > 0 && !this.complete) { cell.e--; cell.flash = 0.35; this.sfx('undo'); this.updateComplete(); }
      }
    }
    enemyFall(e) {
      const q = this.pos(e.r, e.c);
      e.state = 'fall'; e.fx = q.x; e.fy = q.y; e.vx = e.facing === 0 || e.facing === 2 ? -30 : 30; e.vy = -50;
      if (e.type === 'mm') { this.addScore(500); this.float('REASSIGNED! +500', { x: U.clamp(q.x, 60, 324), y: q.y - 10 }, '#ffd23f'); this.sfx('lure'); }
    }
    // Micromanager: always hops toward you. While you ride the Fast Track he heads for the spot you left from,
    // and if he gets there in time he follows you off the edge. Micromanagers can't ride.
    chase(e) {
      let tr, tc;
      const L = this.lure;
      if (L && (this.p.state === 'ride' || this.bt < L.until)) {
        if (e.r === L.r && e.c === L.c) return L.d;
        tr = L.r; tc = L.c;
      } else {
        const pc = this.pcell(); if (!pc) return -1;
        tr = pc.r; tc = pc.c;
      }
      const tp = this.pos(tr, tc);
      let best = -1, bd = 1e9;
      for (let d = 0; d < 4; d++) {
        const r = e.r + DR[d], c = e.c + DC[d];
        if (!this.exists(r, c)) continue;
        const q = this.pos(r, c), dd = Math.hypot(q.x - tp.x, q.y - tp.y) + Math.random() * 0.5;
        if (dd < bd) { bd = dd; best = d; }
      }
      return best;
    }

    // ------------------------------------------------------------ player
    // Smart controls. Left/right only turn the hero; up/down hop toward the side they face. A press that would
    // leave the board uses the other side if there's a box there, and otherwise teeters. Nobody hops off by accident.
    canHop(r, c, d, ride) {
      const nr = r + DR[d], nc = c + DC[d];
      return this.exists(nr, nc) || (ride && this.els.some((x) => !x.used && x.cell.r === nr && x.cell.c === nc));
    }
    aimV(v, r, c) { // up (-1) or down (1) from box r,c → direction, or -1 if there's nowhere to go
      const p = this.p, held = SL.Input.heldSide(), h = held || p.side, dir = (s) => (v > 0 ? 2 : 0) + (s > 0 ? 1 : 0);
      if (this.canHop(r, c, dir(h), held || p.aim)) return dir(h); // the Fast Track needs a deliberate aim
      return !held && this.canHop(r, c, dir(-h), false) ? dir(-h) : -1;
    }
    aimAt(pt, r, c) { // mouse or finger → the valid hop that heads toward it. -1: nowhere, -2: resting on our own box
      const q = this.pos(r, c), dx = pt.x - q.x, dy = pt.y - (q.y + BD.CH / 2);
      if (Math.abs(dx) < 23 && dy > -26 && dy < 15) return -2;
      let best = -1, bs = 0;
      for (const d of [3, 2, 1, 0]) {
        const nr = r + DR[d], nc = c + DC[d], t = this.pos(nr, nc), near = Math.abs(pt.x - t.x) < 27 && Math.abs(pt.y - t.y - 8) < 22;
        if (!this.canHop(r, c, d, near)) continue;
        if (nr === 0 && !this.complete && !near) continue; // only ask the boss when really pointing at the boss
        const s = dx * (d & 1 ? 26 : -26) + dy * (d > 1 ? 36 : -36);
        if (s > bs) { bs = s; best = d; }
      }
      return best;
    }
    readDir() {
      if (this.demo || this.botOn) return SL.Bot.decide(this);
      const I = SL.Input, p = this.p;
      const tap = I.takeTap();
      if (tap) { const d = this.aimAt(tap, p.r, p.c); if (d === -1) this.teeter(); return d; }
      const m = I.takeMove();
      if (m) {
        const d = m.v ? this.aimV(m.v, p.r, p.c) : m.d;
        if (I.classic) return d;
        if (d < 0 || !this.canHop(p.r, p.c, d, true)) { this.teeter(); return -1; }
        p.byV = !!m.v; return d;
      }
      // Held: keep going, but never off the edge and never into the boss's office before the floor is done
      let d = -1;
      const k = I.heldMove();
      if (k && (I.classic || k.age > 0.45)) { d = k.v ? this.aimV(k.v, p.r, p.c) : k.d; if (I.classic) return d; }
      else if (I.ptrDown && I.ptr) d = this.aimAt(I.ptr, p.r, p.c);
      if (d < 0 || !this.canHop(p.r, p.c, d, true) || (p.r + DR[d] === 0 && !this.complete)) return -1;
      return d;
    }
    teeter() { const p = this.p; if (p.wob > 0) return; p.wob = 0.3; p.cool = 0.12; this.sfx('blip'); }
    readTurns() {
      let h; const p = this.p;
      while ((h = SL.Input.takeTurn())) {
        p.side = h; p.aim = true;
        const d = (p.facing & 2) + (h > 0 ? 1 : 0);
        if (p.state === 'idle') p.facing = d;
        // Two-key diagonals: if the side key lands a hair after the hop key, bend the hop instead of missing it
        else if (p.state === 'hop' && p.byV && !p.off && d !== p.facing && p.t * HOP < 0.07 && this.canHop(p.r, p.c, d, true)) { const t = p.t; this.playerHop(d); if (p.state === 'hop') p.t = t; }
      }
    }
    updPlayer(dt) {
      const p = this.p;
      if (p.inv > 0) p.inv -= dt;
      if (p.land > 0) p.land -= dt;
      if (p.wob > 0) p.wob -= dt;
      if (!this.demo && !this.botOn) this.readTurns();
      switch (p.state) {
        case 'idle': p.cool -= dt; if (p.cool <= 0) { const d = this.readDir(); if (d >= 0) this.playerHop(d); } break;
        case 'hop':
          p.t += dt / HOP;
          if (p.t >= 1) {
            p.t = 0; p.r = p.tr; p.c = p.tc;
            if (p.off) this.playerFall();
            else { p.state = 'idle'; p.cool = PAUSE; p.land = 0.1; this.playerLand(); }
          }
          break;
        case 'kick':
          p.t += dt / 0.9;
          if (p.t >= 1) { p.t = 0; p.r = p.tr; p.c = p.tc; p.state = 'idle'; p.cool = 0.2; p.land = 0.12; p.arc = 0; this.playerLand(); }
          break;
        case 'ride': this.updRide(dt); break;
        case 'fall': p.vy += 520 * dt; p.fx += p.vx * dt; p.fy += p.vy * dt; if (p.fy > 330) this.die('fall'); break;
      }
    }
    playerHop(d) {
      const p = this.p, tr = p.r + DR[d], tc = p.c + DC[d];
      p.facing = d; p.side = d & 1 ? 1 : -1; p.aim = false; p.fr = p.r; p.fc = p.c; p.tr = tr; p.tc = tc; p.t = 0; p.off = false; p.arc = 0;
      if (this.exists(tr, tc)) { p.state = 'hop'; this.sfx('hop', d < 2 ? 1 : 0); return; }
      const el = this.els.find((x) => !x.used && x.cell.r === tr && x.cell.c === tc);
      if (el) {
        el.used = true; el.ride = true; p.state = 'ride'; p.ride = { el, ph: 0, t: 0 };
        const q = this.pos(tr, tc); el.x = q.x; el.y = q.y;
        this.lure = { r: p.r, c: p.c, d, until: this.bt + 2.4 };
        this.sfx('elevator');
        return;
      }
      p.state = 'hop'; p.off = true; this.sfx('hop', d < 2 ? 1 : 0);
    }
    updRide(dt) {
      const p = this.p, R = p.ride, el = R.el;
      const c1 = el.side === 'L' ? 0 : 1, dst = this.pos(1, c1), src = this.pos(el.cell.r, el.cell.c);
      R.t += dt;
      if (R.ph === 0) { if (R.t >= 0.28) { R.ph = 1; R.t = 0; } }
      else if (R.ph === 1) {
        const u = U.clamp(R.t / 1.15, 0, 1);
        el.x = U.lerp(src.x, dst.x + (el.side === 'L' ? -30 : 30), U.ease(u));
        el.y = U.lerp(src.y, dst.y - 30, U.easeOut(u));
        if (u >= 1) { R.ph = 2; R.t = 0; }
      } else if (R.t >= 0.32) {
        p.state = 'idle'; p.r = 1; p.c = c1; p.fr = p.tr = 1; p.fc = p.tc = c1; p.cool = 0.1; p.land = 0.12; p.ride = null;
        el.ride = false; el.gone = 0.6; p.inv = Math.max(p.inv, 0.4);
        this.playerLand();
      }
    }
    playerFall() {
      const p = this.p, q = this.pos(p.r, p.c);
      p.state = 'fall'; p.fx = q.x; p.fy = q.y; p.vx = p.facing === 0 || p.facing === 2 ? -28 : 28; p.vy = -60;
      this.sfx('fall'); this.bubble('AAAAAH!', p, 0.9);
    }
    playerLand() {
      const p = this.p, B = this.B, cell = this.cell(p.r, p.c);
      if (!cell) return;
      if (p.r === 0) { this.headLand(); return; }
      let ch = 0;
      if (this.complete) ch = 0; // a finished floor is locked: the walk to the boss can't undo it
      else if (B.mode === 'toggle') { if (cell.e >= 1) { cell.e = 0; ch = -1; } else { cell.e = 1; ch = 1; } }
      else if (B.mode === 'revert') { if (cell.e >= B.need) { cell.e = B.need - 1; ch = -1; } else { cell.e++; ch = 1; } }
      else if (cell.e < B.need) { cell.e++; ch = 1; }
      const q = this.pos(p.r, p.c);
      if (ch > 0) {
        cell.old = 0; cell.flash = 0.22; this.addScore(25);
        this.sfx(cell.e >= B.need ? 'endorse' : 'half', Math.floor(this.progress() * 14));
        this.float('+25', { x: q.x, y: q.y - 16 }, '#ffffff');
        this.sparkle(q, cell.e >= B.need ? this.doneColor() : this.theme.half);
      } else if (ch < 0) { cell.flash = 0.35; this.sfx('undo'); }
      const ki = this.coins.findIndex((k) => k.r === p.r && k.c === p.c);
      if (ki >= 0) { this.coins.splice(ki, 1); this.addScore(100); this.float('COMMISSION +100', { x: q.x, y: q.y - 24 }, '#ffd23f'); this.sfx('coin'); }
      this.updateComplete();
      if (B.mode === 'rebrand' && !this.rebranded && this.progress() >= 0.5) this.rebrand();
    }
    doneColor() { const t = this.theme; return this.B.mode === 'rebrand' && this.rebranded ? t.done2 : t.done; }
    progress() {
      let n = 0, d = 0;
      for (const row of this.cells) for (const c of row) { if (c.r === 0) continue; d++; if (c.e >= this.B.need) n++; }
      return d ? n / d : 0;
    }
    updateComplete() {
      const was = this.complete;
      this.complete = this.progress() >= 1;
      if (this.complete && !was) { this.sfx('complete'); this.bubble("MY DOOR'S OPEN!", 'head', 2.4); }
    }
    // Hopping the department head: a promotion if everyone's endorsed you, otherwise "asking too early".
    // Interns are rewarded for asking; middle management bounces you; the exec floors cost you a Sick Day.
    headLand() {
      const B = this.B, q = this.pos(0, 0);
      if (this.complete) { this.promote(); return; }
      if (B.early === 'bonus') {
        if (this.bt - this.lastAsk > 2.5) { this.lastAsk = this.bt; this.addScore(50); this.bubble('GREAT QUESTION!', 'head', 1.6); this.float('+50', { x: q.x, y: q.y - 16 }, '#ffffff'); this.sfx('great'); }
        return;
      }
      if (B.early === 'bounce') {
        this.bubble('NOT READY YET.', 'head', 1.6); this.score = Math.max(0, this.score - 250);
        this.float('-250', { x: q.x, y: q.y - 16 }, '#ff6b6b'); this.sfx('buzz'); this.kick(); return;
      }
      this.bubble("LET'S TAKE THIS OFFLINE.", 'head', 1.9); this.sfx('buzz');
      if (!this.god) {
        this.lives--; this.float('-1 SICK DAY', { x: q.x, y: q.y - 16 }, '#ff6b6b');
        if (this.lives <= 0) { this.gameOver(); return; }
      }
      this.kick();
    }
    kick() {
      const p = this.p;
      p.state = 'kick'; p.fr = p.r; p.fc = p.c; p.tr = this.B.rows - 1; p.tc = 0; p.t = 0; p.arc = 70; p.inv = 2.2;
      this.shake = RM ? 0 : 3;
    }
    rebrand() {
      this.rebranded = true;
      for (const row of this.cells) for (const c of row) if (c.r > 0 && c.e > 0) { c.old = 1; c.e = 0; c.flash = 0.4; }
      this.complete = false; this.banner('REBRAND!'); this.sfx('rebrand'); this.glitter(); this.flash = RM ? 0 : 0.2;
    }

    // ------------------------------------------------------------ collisions, death, promotion
    pcell() {
      const p = this.p;
      if (p.state === 'hop' || p.state === 'kick') return p.t < 0.5 ? { r: p.fr, c: p.fc } : { r: p.tr, c: p.tc };
      if (p.state === 'idle') return { r: p.r, c: p.c };
      return null;
    }
    ecell(e) { return e.state === 'hop' ? (e.t < 0.5 ? { r: e.fr, c: e.fc } : { r: e.tr, c: e.tc }) : { r: e.r, c: e.c }; }
    collide() {
      const p = this.p;
      if (p.state !== 'idle' && p.state !== 'hop') return;
      const pc = this.pcell();
      for (const e of this.enemies) {
        if (e.dead || e.state === 'warn' || e.state === 'fall' || (e.state === 'drop' && e.t < 0.7)) continue;
        const ec = this.ecell(e);
        let hit = ec.r === pc.r && ec.c === pc.c;
        if (!hit && p.state === 'hop' && e.state === 'hop' && p.fr === e.tr && p.fc === e.tc && p.tr === e.fr && p.tc === e.fc) hit = true;
        if (!hit) continue;
        this.touch(e);
        if (this.state !== 'play') return;
      }
    }
    touch(e) {
      const q = this.entPos(e);
      if (e.type === 'credit') { e.dead = true; this.addScore(300); this.float('CAUGHT! +300', q, '#7ae582'); this.sfx('catch'); this.burst(q, '#7ae582', 10); return; }
      if (e.type === 'holiday') { e.dead = true; this.freeze = 3.2; this.addScore(100); this.banner('COMPANY HOLIDAY!'); this.sfx('freeze'); this.flash = RM ? 0 : 0.25; return; }
      if (e.type === 'ask' && !this.B.lethalAsks) { e.dead = true; this.addScore(100); this.float('ON IT! +100', q, '#7ae582'); this.sfx('collect'); this.burst(q, '#1fbf5b', 10); return; }
      if (this.freeze > 0 || this.p.inv > 0) return;
      this.die(e.type);
    }
    die(cause) {
      if (this.god) { // playtest mode: a death clears the board like a real one, but costs nothing
        this.godHits = (this.godHits || 0) + 1; this.enemies = []; this.lure = null;
        for (const k in this.next) this.next[k] = Math.max(this.next[k], this.bt + 2.5);
        if (cause === 'fall') this.p = this.mkPlayer(this.B.rows - 1, 0);
        this.p.inv = 1; return;
      }
      this.state = 'dying'; this.stateT = 0; this.cause = cause; this.shake = RM ? 0 : 7;
      if (cause !== 'fall') { this.bubble(this.deaths === 0 ? 'PER MY LAST EMAIL!' : U.pick(DEATH), this.p, 1.7); this.sfx('death'); }
      this.deaths++;
    }
    updDying(dt) {
      this.stateT += dt;
      if (this.stateT < 1.7) return;
      this.lives--; this.enemies = []; this.coins = []; this.lure = null; this.freeze = 0;
      for (const k in this.next) this.next[k] = Math.max(this.next[k], this.bt + 2.5);
      if (this.lives <= 0) { this.gameOver(); return; }
      if (this.cause === 'fall') this.p = this.mkPlayer(this.B.rows - 1, 0);
      else { const p = this.p; p.state = 'idle'; p.t = 0; p.tr = p.fr = p.r; p.tc = p.fc = p.c; p.off = false; p.cool = 0.3; }
      this.p.inv = 2; this.state = 'play'; SL.Input.flush();
    }
    promote() {
      const B = this.B;
      this.state = 'promoted'; this.stateT = 0; this.music = null;
      const fb = 1000 * B.floor * this.round, eb = 250 * this.els.filter((e) => !e.used).length;
      this.bonus = { floor: fb, ft: eb };
      this.addScore(fb + eb);
      this.ti = Math.min(this.ti + 1, 8);
      for (const e of this.enemies) if (e.state !== 'fall') this.burst(this.entPos(e), '#ffffff', 8);
      this.enemies = []; this.coins = []; this.bubbles = [];
      this.confetti(); this.flash = RM ? 0 : 0.35;
      if (B.mode === 'quota') this.sfx('gong');
      this.sfx('promote');
    }
    nextBoard() {
      if (this.bi >= SL.BOARDS.length - 1) { this.state = 'acquired'; this.stateT = 0; this.sfx('acquired'); return; }
      this.bi++; this.startBoard(false); this.doors = 0.6;
    }
    addScore(n) {
      this.score += n;
      if (!this.demo && this.score >= this.nextLife) {
        this.nextLife += 10000;
        if (this.lives < 6) { this.lives++; this.banner('+1 SICK DAY'); this.sfx('oneup'); }
      }
    }
    gameOver() { this.state = 'gameover'; this.stateT = 0; this.music = null; this.sfx('gameover'); }
    afterGameOver() {
      if (this.demo) { this.attractStart(0); return; }
      if (SL.Scores.qualifies(this.score)) this.startEntry(); else this.attractStart(3);
    }

    // ------------------------------------------------------------ initials
    startEntry() { this.state = 'entry'; this.mode = 'entry'; this.entry = { L: ['A', 'A', 'A'], pos: 0, t: 0 }; SL.Input.flush(); }
    updEntry(dt) {
      const E = this.entry, CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.-';
      E.t += dt;
      const cyc = (k) => { const i = Math.max(0, CH.indexOf(E.L[E.pos])); E.L[E.pos] = CH[(i + k + CH.length) % CH.length]; this.sfx('blip'); };
      let q;
      while ((q = SL.Input.takeNav())) {
        if (!q.pad && !(q.code || '').startsWith('Arrow')) continue; // letter keys type letters, they don't navigate
        const v = q.v || (q.d === 1 ? -1 : q.d === 2 ? 1 : 0), h = q.h || (q.d === 3 ? 1 : 0);
        if (v) cyc(-v); else if (h > 0) E.pos = Math.min(2, E.pos + 1); else E.pos = Math.max(0, E.pos - 1);
      }
      let pr;
      while ((pr = SL.Input.takeAnyPress())) {
        if (pr.code === 'Enter' || pr.code === 'NumpadEnter') { this.finishEntry(); return; }
        if (pr.code === 'Backspace') { E.pos = Math.max(0, E.pos - 1); continue; }
        const k = (pr.key || '').toUpperCase();
        if (k.length === 1 && CH.includes(k)) { E.L[E.pos] = k; this.sfx('blip'); if (E.pos < 2) E.pos++; }
      }
      const tap = SL.Input.takeTap();
      if (tap) {
        if (tap.y > 198 && tap.y < 222 && Math.abs(tap.x - 192) < 40) { this.finishEntry(); return; }
        for (let i = 0; i < 3; i++) {
          if (Math.abs(tap.x - (152 + i * 40)) < 18 && tap.y > 114 && tap.y < 182) { E.pos = i; cyc(tap.y < 148 ? 1 : -1); }
        }
      }
    }
    finishEntry() {
      this.highlight = SL.Scores.add({ i: this.entry.L.join(''), s: this.score, t: this.shortTitle() });
      this.sfx('select');
      this.attractStart(3);
    }

    // ------------------------------------------------------------ effects + positions
    float(txt, at, col) { this.floats.push({ txt, x: at.x, y: at.y, col: col || '#ffffff', t: 0 }); }
    bubble(txt, who, life) { this.bubbles = this.bubbles.filter((b) => b.who !== who); this.bubbles.push({ txt, who, t: 0, life: life || 1.5 }); }
    banner(txt) { this.banners.push({ txt, t: 0 }); }
    burst(q, col, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, v = 30 + Math.random() * 70;
        this.fx.push({ x: q.x, y: q.y - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0, life: 0.4 + Math.random() * 0.4, col, sz: Math.random() < 0.5 ? 1 : 2 });
      }
    }
    sparkle(q, col) {
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * (0.1 + Math.random() * 0.8), v = 40 + Math.random() * 50;
        this.fx.push({ x: q.x + (Math.random() - 0.5) * 30, y: q.y + 4, vx: Math.cos(a) * v * 0.5, vy: Math.sin(a) * v, t: 0, life: 0.45 + Math.random() * 0.3, col, sz: 2, g: 160 });
      }
    }
    confetti() {
      const cols = ['#ff5fa2', '#ffd23f', '#3a86ff', '#7ae582', '#ff9f1c', '#ffffff'], q = this.pos(0, 0);
      for (let i = 0; i < 90; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 90 + Math.random() * 160;
        this.fx.push({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.4 + Math.random() * 1.2, col: U.pick(cols), sz: 2, g: 160 });
      }
    }
    glitter() {
      const cols = ['#ffffff', '#ffd6f0', '#2ec4b6', '#ff5fa2', '#fff3b0'];
      for (let i = 0; i < 70; i++) {
        this.fx.push({ x: Math.random() * BD.W, y: 30 + Math.random() * 60, vx: (Math.random() - 0.5) * 30, vy: 20 + Math.random() * 60, t: 0, life: 1.2 + Math.random(), col: U.pick(cols), sz: Math.random() < 0.3 ? 2 : 1, g: 30 });
      }
    }
    arc(a, b, u, h) { const H = h || 10 + Math.abs(a.y - b.y) * 0.3; return { x: U.lerp(a.x, b.x, u), y: U.lerp(a.y, b.y, u) - H * 4 * u * (1 - u) }; }
    entPos(e) {
      if (e === this.p) {
        const p = this.p;
        if (p.state === 'fall') return { x: p.fx, y: p.fy };
        if (p.state === 'ride') {
          const R = p.ride, el = R.el;
          if (R.ph === 0) return this.arc(this.pos(p.r, p.c), this.pos(el.cell.r, el.cell.c), U.clamp(R.t / 0.28, 0, 1), 12);
          if (R.ph === 1) return { x: el.x, y: el.y };
          return this.arc({ x: el.x, y: el.y }, this.pos(1, el.side === 'L' ? 0 : 1), U.clamp(R.t / 0.32, 0, 1), 10);
        }
        if (p.state === 'hop' || p.state === 'kick') return this.arc(this.pos(p.fr, p.fc), this.pos(p.tr, p.tc), p.t, p.arc || 0);
        return this.pos(p.r, p.c);
      }
      if (e.state === 'fall') return { x: e.fx, y: e.fy };
      if (e.state === 'hop') return this.arc(this.pos(e.fr, e.fc), this.pos(e.tr, e.tc), e.t, 0);
      if (e.state === 'drop') { const q = this.pos(e.r, e.c); return { x: q.x, y: q.y - 90 * (1 - U.easeIn(e.t)) }; }
      return this.pos(e.r, e.c);
    }
  }

  SL.Game = Game;
  SL.RM = RM;
})();
