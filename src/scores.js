/* SKIP LEVEL — top-ten table saved in this browser. Ships pre-seeded with the usual suspects. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const KEY = 'skiplevel.scores.v1';
  const SEED = [['KPI', 25000, 'CEO'], ['ROI', 20000, 'VP'], ['OKR', 15000, 'DIRECTOR'], ['QBR', 12000, 'SR MANAGER'], ['SVP', 10000, 'MANAGER'],
    ['MBA', 8000, 'MANAGER'], ['PIP', 6000, 'SR ASSOC'], ['TPS', 4000, 'ASSOCIATE'], ['FYI', 2000, 'ASSOCIATE'], ['OOO', 1000, 'INTERN']];
  let table = null;
  function load() {
    try {
      const s = localStorage.getItem(KEY);
      if (s) { const t = JSON.parse(s); if (Array.isArray(t) && t.length && t.every((e) => e && typeof e.s === 'number')) return t.slice(0, 10); }
    } catch (e) { /* storage unavailable: play on with the seeded table */ }
    return SEED.map(([i, s, t]) => ({ i, s, t }));
  }
  SL.Scores = {
    list() { if (!table) table = load(); return table; },
    hi() { return SL.Scores.list()[0].s; },
    qualifies(s) { const l = SL.Scores.list(); return s > 0 && (l.length < 10 || s > l[l.length - 1].s); },
    add(entry) {
      const l = SL.Scores.list().slice();
      l.push(entry);
      l.sort((a, b) => b.s - a.s);
      table = l.slice(0, 10);
      try { localStorage.setItem(KEY, JSON.stringify(table)); } catch (e) { /* keep it in memory */ }
      return table.indexOf(entry);
    },
  };
})();
