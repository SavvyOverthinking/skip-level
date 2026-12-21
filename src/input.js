/* SKIP LEVEL — keyboard, mouse, gamepad and touch.
   Arrows / WASD: left and right AIM, up and down HOP (see Game.aimV). Q E Z C and numpad 7 9 1 3 are direct diagonals.
   Classic mode (K) restores the rotated arrows: up=↗ right=↘ down=↙ left=↖. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const AX = { ArrowUp: { v: -1 }, ArrowDown: { v: 1 }, ArrowLeft: { h: -1 }, ArrowRight: { h: 1 }, KeyW: { v: -1 }, KeyS: { v: 1 }, KeyA: { h: -1 }, KeyD: { h: 1 } };
  const DIAG = { KeyQ: 0, KeyE: 1, KeyZ: 2, KeyC: 3, Numpad7: 0, Numpad9: 1, Numpad1: 2, Numpad3: 3, Home: 0, PageUp: 1, End: 2, PageDown: 3 };
  const rotated = (a) => (a.v ? (a.v < 0 ? 1 : 2) : a.h < 0 ? 0 : 3);
  const I = (SL.Input = { queue: [], turns: [], pressed: [], taps: [], stack: [], ptr: null, ptrDown: false, dev: 'key', classic: false, pad: { v: 0, h: 0, t: 0, st: false, sel: false } });
  const push = (q) => { I.queue.push(q); if (I.queue.length > 2) I.queue.shift(); };

  I.init = function (target) {
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t && t.closest && t.closest('input,textarea,select')) return;
      const code = e.code, ax = AX[code], move = ax || code in DIAG;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (move || code === 'Space') e.preventDefault();
      if (e.repeat) return;
      I.pressed.push({ code, key: e.key });
      if (!move) return;
      I.dev = 'key';
      const m = !ax ? { d: DIAG[code] } : I.classic ? { d: rotated(ax) } : ax;
      I.stack = I.stack.filter((x) => x.code !== code);
      I.stack.push({ code, ...m, t: performance.now() });
      if (m.h) I.turns.push(m.h); else push({ code, ...m });
      if (m.h) I.nav = (I.nav || []).concat({ code, h: m.h }).slice(-2);
    });
    window.addEventListener('keyup', (e) => { I.stack = I.stack.filter((x) => x.code !== e.code); });
    window.addEventListener('blur', () => { I.stack = []; I.ptrDown = false; });
    target.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      if (e.button > 0) return;
      const p = I.toLogical(e);
      if (p) { I.dev = 'ptr'; I.ptr = p; I.ptrDown = true; I.taps.push(p); if (I.taps.length > 3) I.taps.shift(); }
    });
    target.addEventListener('pointermove', (e) => { I.ptr = I.toLogical(e); if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) I.dev = 'ptr'; });
    target.addEventListener('pointerleave', () => { I.ptr = null; });
    const up = (e) => { I.ptrDown = false; if (e.pointerType === 'touch') I.ptr = null; };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  // Screen coordinates → 384×288 game coordinates (accounts for the letterboxed 4:3 canvas)
  I.toLogical = function (e) {
    const cv = SL.CRT && SL.CRT.canvas;
    if (!cv) return null;
    const r = cv.getBoundingClientRect();
    let dw = r.width, dh = r.height;
    if (dw / dh > 4 / 3) dw = dh * 4 / 3; else dh = dw * 3 / 4;
    return { x: ((e.clientX - r.left - (r.width - dw) / 2) / dw) * 384, y: ((e.clientY - r.top - (r.height - dh) / 2) / dh) * 288 };
  };
  // The hop key being held: { v } or { d }, plus how long it's been down (seconds). Null if none.
  I.heldMove = () => {
    const k = I.stack.filter((x) => !x.h).pop();
    const m = k || (I.pad.v && !I.classic ? { v: I.pad.v, t: I.pad.t } : null);
    return m ? { v: m.v, d: m.d, age: (performance.now() - m.t) / 1000 } : null;
  };
  I.heldSide = () => { const k = I.stack.filter((x) => x.h).pop(); return k ? k.h : I.pad.h; };
  I.takeMove = () => I.queue.shift() || null;
  I.takeTurn = () => I.turns.shift() || 0;
  // Menu navigation (initials screen): every arrow or d-pad press, whatever the control scheme
  I.takeNav = () => (I.nav && I.nav.shift()) || I.queue.shift() || null;
  I.takePress = (...codes) => { const i = I.pressed.findIndex((p) => codes.includes(p.code)); return i < 0 ? null : I.pressed.splice(i, 1)[0]; };
  I.takeAnyPress = () => I.pressed.shift() || null;
  I.takeTap = () => I.taps.shift() || null;
  I.flush = () => { I.queue.length = 0; I.turns.length = 0; I.nav = []; I.ptrDown = false; I.taps.length = 0; I.pressed = I.pressed.filter((p) => p.code === 'KeyM' || p.code === 'KeyV'); };
  I.endFrame = () => { if (I.pressed.length > 6) I.pressed.splice(0, I.pressed.length - 6); };

  I.pollPad = function () {
    if (I.noPads) return;
    let pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() || [] : []; }
    catch (e) { I.noPads = true; return; } // a sandboxed frame may forbid gamepads; carry on without them
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) { I.pad.v = I.pad.h = 0; return; }
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const up = b(12) || ay < -0.5, dn = b(13) || ay > 0.5, lf = b(14) || ax < -0.5, rt = b(15) || ax > 0.5;
    const v = up ? -1 : dn ? 1 : 0, h = lf ? -1 : rt ? 1 : 0, P = I.pad;
    if (v !== P.v || h !== P.h) {
      if (v || h) I.dev = 'pad';
      if (I.classic) { const d = v && h ? (v > 0 ? 2 : 0) + (h > 0 ? 1 : 0) : v || h ? rotated(v ? { v } : { h }) : -1; if (d >= 0) push({ d, pad: true }); }
      else {
        if (h && h !== P.h) { I.turns.push(h); I.nav = (I.nav || []).concat({ h, pad: true }).slice(-2); }
        if (v && v !== P.v) { push({ v, pad: true }); P.t = performance.now(); }
      }
      P.v = v; P.h = h;
    }
    const st = b(9) || b(0);
    if (st && !I.pad.st) I.pressed.push({ code: 'Enter', key: 'Enter', pad: true });
    I.pad.st = st;
    const sel = b(8);
    if (sel && !I.pad.sel) I.pressed.push({ code: 'KeyP', key: 'p', pad: true });
    I.pad.sel = sel;
  };
})();
