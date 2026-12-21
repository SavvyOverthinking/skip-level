/* SKIP LEVEL — boot, fixed-step game loop, cabinet buttons, audio unlock. */
(function () {
  'use strict';
  const SL = window.SL;
  const STEP = 1 / 120;
  const $ = (s) => document.querySelector(s);
  let game, last = 0, acc = 0, power = 0, crtOn = true, muted = false, musicKey = null;

  const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  function boot() {
    SL.Sprites.init();
    SL.Render.init();
    SL.CRT.init($('#crt'));
    SL.Input.init($('#screen'));
    crtOn = read('skiplevel.crt') !== '0';
    muted = read('skiplevel.mute') === '1';
    SL.Input.classic = read('skiplevel.classic') === '1';
    game = new SL.Game();
    wire();
    SL.CRT.fit();
    new ResizeObserver(() => SL.CRT.fit()).observe($('#screen'));
    syncButtons();
    requestAnimationFrame(frame);
  }
  // Browsers only allow sound after a click or key press, so the first gesture wakes the synth.
  function unlock() { SL.Audio.init(); SL.Audio.setMuted(muted); SL.Audio.resume(); }
  function wire() {
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    $('#btn-start').addEventListener('click', startButton);
    $('#btn-sound').addEventListener('click', toggleMute);
    $('#btn-crt').addEventListener('click', toggleCrt);
    $('#btn-full').addEventListener('click', fullscreen);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game.mode === 'game' && (game.state === 'play' || game.state === 'intro')) game.paused = true;
    });
  }
  function startButton() {
    if (game.mode === 'game' && game.state === 'play') { game.paused = !game.paused; return; }
    SL.Input.pressed.push({ code: 'Enter', key: 'Enter' });
  }
  function toggleMute() { muted = !muted; SL.Audio.setMuted(muted); store('skiplevel.mute', muted ? '1' : '0'); syncButtons(); }
  function toggleCrt() { crtOn = !crtOn; store('skiplevel.crt', crtOn ? '1' : '0'); syncButtons(); }
  function fullscreen() {
    const el = $('#screen');
    try {
      const p = document.fullscreenElement ? document.exitFullscreen() : (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* fullscreen not allowed here */ }
  }
  function syncButtons() {
    const s = $('#btn-sound');
    s.setAttribute('aria-pressed', String(!muted));
    s.querySelector('span').textContent = muted ? 'Sound off' : 'Sound on';
    $('#btn-crt').setAttribute('aria-pressed', String(crtOn));
  }
  function globalKeys() {
    if (game.state === 'entry') return; // letters are initials there
    if (SL.Input.takePress('KeyM')) toggleMute();
    if (SL.Input.takePress('KeyV')) toggleCrt();
    if (SL.Input.takePress('KeyK')) {
      SL.Input.classic = !SL.Input.classic; SL.Input.stack = []; SL.Input.flush(); store('skiplevel.classic', SL.Input.classic ? '1' : '0');
      game.banner(SL.Input.classic ? 'CLASSIC KEYS' : 'SMART KEYS');
    }
    if (SL.Input.takePress('KeyF')) fullscreen();
    if (SL.Input.takePress('KeyP', 'Escape') && game.mode === 'game' && (game.state === 'play' || game.state === 'intro' || game.paused)) game.paused = !game.paused;
    if (game.paused && SL.Input.takePress('Enter', 'Space')) game.paused = false;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    try { tick(now); } catch (e) { if (!frame.err) { frame.err = true; console.error(e); } } // one bad frame shouldn't freeze the cabinet
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    power = Math.min(1, power + dt / 0.5);
    SL.Input.pollPad();
    globalKeys();
    if (!game.paused) {
      acc += dt * (game.timeScale || 1);
      let n = 0;
      while (acc >= STEP && n < 40) { game.update(STEP); acc -= STEP; n++; }
      if (n >= 40) acc = 0;
    }
    for (const [type, a] of game.events) if (type === 'sfx') SL.Audio.sfx(a[0], a[1]);
    game.events.length = 0;
    const mk = game.paused ? null : game.music;
    if (mk !== musicKey) { musicKey = mk; SL.Audio.music(mk ? SL.BOARDS.find((b) => b.key === mk).music : null); }
    SL.Audio.duck(game.musicLevel());
    SL.Render.draw(game, now / 1000);
    SL.CRT.present(SL.Render.canvas, {
      tm: now / 1000, pw: power, fl: game.flash * 0.6,
      cu: crtOn ? 0.085 : 0, sc: crtOn ? 0.5 : 0, bl: crtOn ? 0.32 : 0, no: crtOn ? 0.012 : 0, vg: crtOn ? 0.5 : 0,
      ab: crtOn ? 0.0007 + game.shake * 0.0003 : 0,
    });
    SL.Input.endFrame();
    const led = $('#led'), on = String(game.mode === 'game');
    if (led.dataset.on !== on) led.dataset.on = on;
  }

  // Console helpers for playtesting: SL.debug.skip(4), SL.debug.god(), SL.debug.bot()
  SL.debug = {
    get game() { return game; },
    god(v = true) { game.god = v; },
    bot(v = true) { game.botOn = v; },
    speed(x) { game.timeScale = x; },
    cine(key) { if (game.mode === 'attract') game.attractCine(key); else { SL.Cine.forget(); game.freezeFrame(key, game.enemies.find((e) => (e.type === 'egg' ? 'mm' : e.type) === key)); } },
    skip(i) { game.mode = 'game'; game.demo = false; game.bi = i; game.ti = Math.max(game.ti, i); game.nextLife = game.nextLife || 10000; game.startBoard(true); },
    sim(sec) { const n = Math.round(sec / STEP); for (let i = 0; i < n; i++) game.update(STEP); game.events.length = 0; },
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
