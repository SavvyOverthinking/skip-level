/* SKIP LEVEL — keyboard, gamepad and touch. Arrow keys are rotated 45°: ↑=↗ →=↘ ↓=↙ ←=↖. Q W A S and numpad 7 9 1 3 work too. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const DIRKEYS = { ArrowUp: 1, ArrowRight: 3, ArrowDown: 2, ArrowLeft: 0, KeyQ: 0, KeyW: 1, KeyA: 2, KeyS: 3, Numpad7: 0, Numpad9: 1, Numpad1: 2, Numpad3: 3, Home: 0, PageUp: 1, End: 2, PageDown: 3 };
  const I = (SL.Input = { queue: [], pressed: [], taps: [], stack: [], pad: { dir: -1, st: false, b: false, sel: false } });

  I.init = function (target) {
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t && t.closest && t.closest('input,textarea,select')) return;
      const code = e.code;
      if (code in DIRKEYS || code === 'Space') e.preventDefault();
      if (e.repeat) return;
      I.pressed.push({ code, key: e.key });
      if (code in DIRKEYS) {
        const d = DIRKEYS[code];
        I.stack = I.stack.filter((x) => x.code !== code);
        I.stack.push({ code, d });
        I.queue.push({ d, code });
        if (I.queue.length > 2) I.queue.shift();
      }
    });
    window.addEventListener('keyup', (e) => { I.stack = I.stack.filter((x) => x.code !== e.code); });
    window.addEventListener('blur', () => { I.stack = []; });
    target.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      const p = I.toLogical(e);
      if (p) { I.taps.push(p); if (I.taps.length > 3) I.taps.shift(); }
    });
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
  I.heldDir = () => (I.stack.length ? I.stack[I.stack.length - 1].d : I.pad.dir);
  I.takeDir = () => { const q = I.queue.shift(); return q ? q.d : -1; };
  I.takeDirEvent = () => I.queue.shift() || null;
  I.takePress = (...codes) => { const i = I.pressed.findIndex((p) => codes.includes(p.code)); return i < 0 ? null : I.pressed.splice(i, 1)[0]; };
  I.takeAnyPress = () => I.pressed.shift() || null;
  I.takeTap = () => I.taps.shift() || null;
  I.flush = () => { I.queue.length = 0; I.taps.length = 0; I.pressed = I.pressed.filter((p) => p.code === 'KeyM' || p.code === 'KeyC'); };
  I.endFrame = () => { if (I.pressed.length > 6) I.pressed.splice(0, I.pressed.length - 6); };

  I.pollPad = function () {
    if (I.noPads) return;
    let pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() || [] : []; }
    catch (e) { I.noPads = true; return; } // a sandboxed frame may forbid gamepads; carry on without them
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) { I.pad.dir = -1; return; }
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const up = b(12) || ay < -0.5, dn = b(13) || ay > 0.5, lf = b(14) || ax < -0.5, rt = b(15) || ax > 0.5;
    let d = -1;
    if (up && lf) d = 0; else if (up && rt) d = 1; else if (dn && lf) d = 2; else if (dn && rt) d = 3;
    else if (up) d = 1; else if (rt) d = 3; else if (dn) d = 2; else if (lf) d = 0;
    if (d >= 0 && d !== I.pad.dir) { I.queue.push({ d, pad: true }); if (I.queue.length > 2) I.queue.shift(); }
    I.pad.dir = d;
    const st = b(9) || b(0);
    if (st && !I.pad.st) I.pressed.push({ code: 'Enter', key: 'Enter', pad: true });
    I.pad.st = st;
    const sel = b(8);
    if (sel && !I.pad.sel) I.pressed.push({ code: 'KeyP', key: 'p', pad: true });
    I.pad.sel = sel;
  };
})();
