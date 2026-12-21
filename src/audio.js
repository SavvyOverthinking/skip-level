/* SKIP LEVEL — every sound is synthesized live with Web Audio: arcade SFX plus a small per-floor chiptune sequencer. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const A = (SL.Audio = { ctx: null, muted: false, ready: false });
  let master, sfxBus, musBus, noiseBuf, timer = null, M = null, wanted = null;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const SCALES = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10] };
  const STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];

  A.init = function () {
    if (A.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { A.ctx = new AC(); } catch (e) { return; }
    const c = A.ctx;
    master = c.createGain(); master.gain.value = A.muted ? 0 : 0.85; master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(master);
    sfxBus = c.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(comp);
    musBus = c.createGain(); musBus.gain.value = 0.15; musBus.connect(comp);
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.6), c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.ready = true;
    if (wanted) { const w = wanted; wanted = null; A.music(w); }
  };
  A.resume = () => { if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => {}); };
  A.setMuted = (m) => { A.muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, A.ctx.currentTime, 0.02); };

  A.duck = (k) => { if (!A.ready || Math.abs(k - (A.level == null ? 1 : A.level)) < 0.01) return; A.level = k; musBus.gain.setTargetAtTime(0.15 * k, A.ctx.currentTime, 0.05); };

  function tone(type, f0, f1, dur, vol, when = 0, dest = sfxBus, att = 0.004) {
    const c = A.ctx, t = c.currentTime + Math.max(0, when), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(dur, vol, when = 0, freq = 2000, q = 1, dest = sfxBus, type = 'bandpass') {
    const c = A.ctx, t = c.currentTime + Math.max(0, when), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.02);
  }
  const arp = (notes, gap, type, dur, vol, base = 0) => notes.forEach((n, i) => tone(type, mtof(n), mtof(n), dur, vol, base + i * gap));

  A.sfx = function (name, arg) {
    if (!A.ready || A.muted) return;
    switch (name) {
      case 'hop': tone('square', arg ? 560 : 420, arg ? 840 : 300, 0.07, 0.11); break;
      case 'endorse': { const n = 60 + STEPS[Math.min(14, arg | 0)]; tone('square', mtof(n), mtof(n), 0.09, 0.13); tone('triangle', mtof(n + 12), mtof(n + 12), 0.15, 0.1, 0.03); break; }
      case 'half': tone('triangle', mtof(67), mtof(72), 0.1, 0.14); break;
      case 'undo': tone('square', 520, 240, 0.15, 0.1); break;
      case 'ask': tone('sine', 190, 90, 0.09, 0.22); break;
      case 'mmhop': tone('square', 170, 120, 0.08, 0.1); noise(0.05, 0.05, 0, 800, 1); break;
      case 'hatch': tone('sawtooth', 320, 140, 0.35, 0.12); noise(0.2, 0.07, 0.05, 1200, 2); break;
      case 'collect': arp([83, 88], 0.06, 'square', 0.1, 0.11); break;
      case 'coin': tone('square', 988, 988, 0.05, 0.11); tone('square', 1319, 1319, 0.18, 0.11, 0.05); break;
      case 'catch': tone('square', 700, 1600, 0.12, 0.11); tone('square', 1600, 1600, 0.08, 0.08, 0.12); break;
      case 'freeze': arp([84, 88, 91, 96, 100], 0.05, 'triangle', 0.14, 0.08); break;
      case 'elevator': arp([60, 64, 67, 72, 76, 79, 84], 0.07, 'square', 0.09, 0.07); tone('sine', mtof(96), mtof(96), 0.7, 0.1, 0.55); break;
      case 'lure': tone('sawtooth', 620, 60, 0.9, 0.11); arp([72, 79], 0.1, 'square', 0.15, 0.1, 0.9); break;
      case 'death': tone('sawtooth', 700, 60, 0.9, 0.15); noise(0.5, 0.11, 0, 900, 0.8); break;
      case 'fall': tone('sine', 1400, 110, 1.0, 0.15); break;
      case 'great': arp([76, 81], 0.1, 'triangle', 0.18, 0.14); break;
      case 'buzz': tone('square', 150, 150, 0.16, 0.13); tone('square', 118, 118, 0.26, 0.13, 0.2); break;
      case 'complete': arp([72, 76, 79, 84], 0.08, 'square', 0.12, 0.1); break;
      case 'promote': arp([67, 71, 74, 79, 74, 79, 83], 0.11, 'square', 0.13, 0.1); [55, 59, 62].forEach((n) => tone('triangle', mtof(n), mtof(n), 0.9, 0.09, 0.77)); break;
      case 'gong': tone('sine', 72, 66, 2.4, 0.3); tone('sine', 181, 175, 1.6, 0.12); tone('sine', 267, 260, 1.2, 0.08); noise(0.6, 0.06, 0, 3000, 0.5); break;
      case 'rebrand': for (let i = 0; i < 10; i++) tone('triangle', mtof(72 + i * 2), mtof(72 + i * 2), 0.08, 0.07, i * 0.04); noise(0.4, 0.05, 0, 6000, 0.7); break;
      case 'oneup': arp([76, 80, 83, 88, 92], 0.07, 'square', 0.08, 0.1); break;
      case 'gameover': arp([71, 67, 64, 59], 0.32, 'triangle', 0.3, 0.13); break;
      case 'start': arp([60, 67, 72, 76, 79, 84], 0.06, 'square', 0.08, 0.1); break;
      case 'acquired': arp([60, 64, 67, 72, 67, 72, 76, 79], 0.12, 'square', 0.12, 0.1); [48, 55, 60, 64].forEach((n) => tone('sawtooth', mtof(n), mtof(n), 1.6, 0.05, 0.96)); break;
      case 'slow': tone('sine', 330, 82, 1.7, 0.16, 0, sfxBus, 0.2); tone('triangle', 165, 55, 1.7, 0.1, 0, sfxBus, 0.2); break;
      case 'focus': tone('sine', mtof(76), mtof(76), 0.7, 0.09, 0, sfxBus, 0.03); tone('sine', mtof(83), mtof(83), 1.0, 0.08, 0.16, sfxBus, 0.03); break;
      case 'zoom': [52, 59, 64].forEach((n) => tone('triangle', mtof(n), mtof(n), 2.4, 0.07, 0, sfxBus, 0.9)); noise(1.6, 0.025, 0, 700, 0.6); break;
      case 'unzoom': tone('sine', mtof(71), mtof(76), 0.25, 0.09); [52, 57, 64].forEach((n) => tone('triangle', mtof(n), mtof(n), 1.2, 0.05, 0.1, sfxBus, 0.3)); break;
      case 'cine': noise(1.1, 0.16, 0, 500, 0.6); tone('sawtooth', 55, 220, 1.1, 0.12); [48, 55, 60, 67].forEach((n) => tone('sawtooth', mtof(n), mtof(n), 1.3, 0.05, 1.1)); tone('sine', 90, 40, 0.9, 0.3, 1.1); break;
      case 'blip': tone('square', 880, 880, 0.04, 0.08); break;
      case 'select': tone('square', 660, 990, 0.09, 0.1); break;
    }
  };

  // ---- music: bass + arpeggio + drums, transposed per floor
  A.music = function (def) {
    if (!A.ready) { wanted = def; return; }
    if (M && def && M.def === def) return;
    if (timer) { clearInterval(timer); timer = null; }
    M = null;
    if (!def) return;
    M = { def, step: 0, next: A.ctx.currentTime + 0.1 };
    timer = setInterval(schedule, 25);
  };
  function chord(bar) {
    const d = M.def, sc = SCALES[d.scale], deg = d.prog[bar % d.prog.length];
    const n = (i) => d.root + sc[(deg + i) % 7] + 12 * Math.floor((deg + i) / 7);
    return [n(0), n(2), n(4)];
  }
  function schedule() {
    if (!M || !A.ctx) return;
    const spb = 60 / M.def.bpm / 4;
    while (M.next < A.ctx.currentTime + 0.12) { step(M.step, M.next - A.ctx.currentTime); M.next += spb; M.step++; }
  }
  function step(i, w) {
    if (A.muted) return;
    const s = i % 16, bar = Math.floor(i / 16), ch = chord(bar), d = M.def;
    if (s === 0 || s === 8 || s === 10) kick(w);
    if (s === 4 || s === 12) { noise(0.12, 0.22, w, 1800, 0.7, musBus); tone('triangle', 200, 120, 0.08, 0.1, w, musBus); }
    if (s % 2 === 0) noise(0.03, s % 4 === 0 ? 0.09 : 0.05, w, 8000, 1, musBus, 'highpass');
    if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) tone('triangle', mtof(ch[0] - 12 + (s === 6 || s === 14 ? 7 : 0)), 0, 0.16, 0.22, w, musBus);
    if (s % 2 === 0) { const n = ch[(s / 2) % 3] + 12 + (bar % 2 && s >= 8 ? 12 : 0); tone(d.lead || 'square', mtof(n), 0, 0.11, 0.06, w, musBus); }
  }
  function kick(w) {
    const c = A.ctx, t = c.currentTime + Math.max(0, w), o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.16);
  }
})();
