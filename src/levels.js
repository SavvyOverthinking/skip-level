/* SKIP LEVEL — every floor is plain data, so ports (and Mark's 2600 down-port) can reuse the rules without the renderer.
   spawn: [firstAtSeconds, everySeconds, maxAtOnce]   step: seconds per enemy hop (smaller = faster)
   mode:  normal | quota (2 hops) | rebrand (target color changes at 50%) | toggle (hop flips a box) | revert (2 hops, 3rd undoes one)
   early: what happens if you hop the department head before every box is endorsed: bonus | bounce | life */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});

  SL.BOARDS = [
    {
      key: 'interns', name: 'INTERNS', floor: 1, rows: 4, need: 1, mode: 'normal', early: 'bonus', lethalAsks: false,
      head: 'DAVE', titles: ['MGR', 'LEAD', 'INTRN', 'INTRN'],
      spawn: { ask: [1.4, 2.0, 3] },
      step: { ask: 0.74, mm: 0.62, credit: 0.72 },
      elevators: [['L', 3]],
      tips: ['INTERNS LOVE ASKS: GRAB THE RED ONES', 'HOP EVERY BOX, THEN ASK THE BOSS'],
      music: { bpm: 112, root: 60, scale: 'maj', prog: [0, 5, 3, 4], lead: 'square' },
    },
    {
      key: 'sales', name: 'SALES', floor: 2, rows: 5, need: 2, mode: 'quota', early: 'bounce', lethalAsks: true,
      head: 'CHAD', titles: ['CRO', 'RVP', 'DIR', 'AE', 'SDR'],
      spawn: { ask: [2.4, 3.2, 2], egg: [5, 9, 1], holiday: [11, 20, 1], coin: [2.5, 5, 2] },
      step: { ask: 0.68, mm: 0.62, credit: 0.7 },
      elevators: [['L', 3], ['R', 4]],
      tips: ['ASKS ARE LETHAL FROM HERE ON UP', 'QUOTA: EVERY BOX TAKES TWO HOPS'],
      music: { bpm: 124, root: 67, scale: 'maj', prog: [0, 4, 5, 3], lead: 'square' },
    },
    {
      key: 'marketing', name: 'BRAND & MARKETING', floor: 3, rows: 5, need: 1, mode: 'rebrand', early: 'bounce', lethalAsks: true,
      head: 'SKYE', titles: ['CMO', 'VP', 'DIR', 'PMM', 'COORD'],
      spawn: { ask: [2.4, 3.0, 2], egg: [5, 10, 1], credit: [9, 13, 1], holiday: [15, 22, 1] },
      step: { ask: 0.66, mm: 0.6, credit: 0.7 },
      elevators: [['L', 4], ['R', 3]],
      tips: ['WATCH OUT FOR THE REBRAND', 'OFF-BRAND BOXES NEED RE-ENDORSING'],
      music: { bpm: 116, root: 65, scale: 'maj', prog: [0, 3, 1, 4], lead: 'triangle' },
    },
    {
      key: 'product', name: 'PRODUCT', floor: 4, rows: 6, need: 1, mode: 'toggle', early: 'bounce', lethalAsks: true,
      head: 'PRIYA', titles: ['CPO', 'VP', 'DIR', 'GPM', 'PM', 'APM'],
      spawn: { ask: [2.2, 2.9, 3], egg: [5, 9, 1], holiday: [13, 20, 1] },
      step: { ask: 0.64, mm: 0.58, credit: 0.68 },
      elevators: [['L', 4], ['R', 3]],
      tips: ['EVERY HOP TOGGLES A BOX', 'REVISITING A DECISION UNDOES IT'],
      music: { bpm: 128, root: 62, scale: 'min', prog: [0, 5, 6, 4], lead: 'square' },
    },
    {
      key: 'director', name: 'DIRECTOR FLOOR', floor: 5, rows: 6, need: 1, mode: 'normal', early: 'life', lethalAsks: true,
      head: 'GREG', titles: ['EVP', 'SVP', 'VP', 'SR DR', 'DIR', 'DIR'],
      spawn: { ask: [2.0, 2.7, 3], egg: [4.5, 8, 1], credit: [5, 8, 2], holiday: [12, 20, 1] },
      step: { ask: 0.62, mm: 0.56, credit: 0.66 },
      elevators: [['L', 3], ['R', 4]],
      tips: ['CREDIT TAKERS UNDO YOUR WORK: CATCH THEM', 'ASKING EARLY NOW COSTS A SICK DAY'],
      music: { bpm: 122, root: 57, scale: 'min', prog: [0, 5, 2, 6], lead: 'square' },
    },
    {
      key: 'vp', name: 'VP FLOOR', floor: 6, rows: 6, need: 2, mode: 'revert', early: 'life', lethalAsks: true,
      head: 'DIANE', titles: ['PRES', 'EVP', 'SVP', 'SVP', 'VP', 'VP'],
      spawn: { ask: [2.0, 2.6, 3], egg: [4, 8, 1], credit: [8, 12, 1], holiday: [12, 18, 1] },
      step: { ask: 0.6, mm: 0.55, credit: 0.64 },
      elevators: [['L', 4], ['R', 4]],
      tips: ['TWO HOPS PER BOX', 'A THIRD HOP UNDOES ONE'],
      music: { bpm: 118, root: 64, scale: 'min', prog: [0, 3, 5, 4], lead: 'triangle' },
    },
    {
      key: 'csuite', name: 'C-SUITE', floor: 7, rows: 7, need: 1, mode: 'toggle', early: 'life', lethalAsks: true,
      head: 'ROSS', titles: ['CEO'],
      ctitles: ['COO', 'CFO', 'CTO', 'CMO', 'CRO', 'CHRO', 'CIO', 'CDO', 'CSO', 'CAO', 'CCO', 'CPO', 'CISO', 'CXO'],
      spawn: { ask: [2.0, 2.6, 3], egg: [4, 7, 2], holiday: [12, 18, 1] },
      step: { ask: 0.58, mm: 0.56, credit: 0.62 },
      elevators: [['L', 3], ['R', 5]],
      tips: ['TWO MICROMANAGERS', 'THEY CAN\'T RIDE THE FAST TRACK. YOU CAN.'],
      music: { bpm: 132, root: 58, scale: 'maj', prog: [0, 5, 3, 4], lead: 'sawtooth' },
    },
    {
      key: 'board', name: 'THE BOARDROOM', floor: 8, rows: 7, need: 2, mode: 'revert', early: 'life', lethalAsks: true,
      head: 'MR. B', titles: ['CHAIR', 'VC', 'VC', 'DIR', 'DIR', 'LP', 'LP'],
      spawn: { ask: [2.2, 2.9, 3], egg: [5, 9, 2], credit: [8, 12, 1], holiday: [9, 14, 1] },
      step: { ask: 0.58, mm: 0.57, credit: 0.6 },
      elevators: [['L', 5], ['R', 3]],
      tips: ['EVERYTHING. ALL AT ONCE.', 'THE CHAIR IS WAITING'],
      music: { bpm: 138, root: 60, scale: 'min', prog: [0, 5, 6, 4], lead: 'sawtooth' },
    },
  ];

  SL.NAMES = ['DANA', 'RAJ', 'MEI', 'LUIS', 'KIM', 'TOM', 'ANA', 'OMAR', 'JEN', 'ZOE', 'SAM', 'LEO', 'AMY', 'KAI', 'NIA', 'BEN', 'EVA', 'IAN',
    'LIZ', 'MAX', 'PIA', 'RON', 'SUE', 'TED', 'UMA', 'VIC', 'WES', 'YAN', 'ABE', 'BEA', 'CAL', 'DEB', 'ELI', 'FAY', 'GUS', 'HAL', 'IVY', 'JON',
    'KAT', 'LOU', 'NED', 'OLA', 'PAT', 'ROY', 'SIA', 'TIA', 'VAL', 'ARJUN', 'SOFIA', 'MATEO', 'AISHA', 'HIRO', 'NOOR', 'ELENA', 'KOFI', 'LENA', 'DIEGO'];

  // Card + HUD palettes per floor. Every color is #rrggbb so it can be shaded.
  SL.THEMES = {
    interns: { card: '#efe9d9', edge: '#8f8670', stripe: '#9aa5ad', text: '#2b2b2b', sub: '#6d6a60', half: '#f8f0a8', done: '#f5e663', doneText: '#2b2b2b', doneEdge: '#b3a425', line: '#c8cdd1', accent: '#f5e663', shirt: '#7d8b96' },
    sales: { card: '#e3f5e8', edge: '#3f7a58', stripe: '#52b788', text: '#173d2a', sub: '#3f6e55', half: '#c3cbc6', done: '#f2c94c', doneText: '#3d2c00', doneEdge: '#a7801a', line: '#7dcf9f', accent: '#f2c94c', shirt: '#2d6a4f' },
    marketing: { card: '#ffffff', edge: '#d98bb3', stripe: '#ffb3d1', text: '#5a3e5d', sub: '#9b7a9e', half: '#ffe0ee', done: '#ff5fa2', doneText: '#ffffff', doneEdge: '#b83a73', done2: '#2ec4b6', done2Edge: '#1b8077', line: '#ffffff', accent: '#ff5fa2', shirt: '#c77dff' },
    product: { card: '#f4f8ff', edge: '#5b88c2', stripe: '#9cc3f0', text: '#163a63', sub: '#56739a', half: '#ffd7a8', done: '#ff9f1c', doneText: '#3a2200', doneEdge: '#b86600', line: '#a9cdf5', accent: '#ff9f1c', shirt: '#3a6ea5' },
    director: { card: '#f3f9ff', edge: '#7aa2c7', stripe: '#b8d8f2', text: '#1d3557', sub: '#5b7896', half: '#bcd7ff', done: '#3a86ff', doneText: '#ffffff', doneEdge: '#2152a8', line: '#ffffff', accent: '#3a86ff', shirt: '#457b9d' },
    vp: { card: '#f0dfb2', edge: '#7a5a22', stripe: '#c9a227', text: '#3b2a10', sub: '#6e5524', half: '#d9b47a', done: '#ffd166', doneText: '#3b2a10', doneEdge: '#a8790a', line: '#d8b46a', accent: '#ffd166', shirt: '#7f5539' },
    csuite: { card: '#1c1c1f', edge: '#5c4a17', stripe: '#c9a227', text: '#f1d78a', sub: '#a89055', half: '#5a4a22', done: '#ffd166', doneText: '#1c1c1f', doneEdge: '#a8790a', line: '#c9a227', accent: '#ffd166', shirt: '#2a2a2e' },
    board: { card: '#f1e3c6', edge: '#8a6a3b', stripe: '#7a1e1e', text: '#3a1f12', sub: '#7a5a3a', half: '#e9a06b', done: '#9b111e', doneText: '#ffe9b0', doneEdge: '#5e0a12', line: '#d4b483', accent: '#e0b04a', shirt: '#5e0a12' },
  };

  SL.TITLES = ['INTERN', 'ASSOCIATE', 'SENIOR ASSOCIATE', 'MANAGER', 'SENIOR MANAGER', 'DIRECTOR', 'VICE PRESIDENT', 'CHIEF SYNERGY OFFICER', 'CEO'];
  SL.SHORT_TITLES = ['INTERN', 'ASSOCIATE', 'SR ASSOC', 'MANAGER', 'SR MANAGER', 'DIRECTOR', 'VP', 'C-SUITE', 'CEO'];
})();
