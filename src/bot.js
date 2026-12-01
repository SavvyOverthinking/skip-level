/* SKIP LEVEL — the bot that plays the attract-mode demo and drives the automated playtests.
   Shortest safe path to an unfinished box. On toggle floors it avoids crossing finished boxes and clears
   dead ends first; when a Micromanager closes in, it heads for the Fast Track to lure him off the edge. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const BD = SL.Board, DR = BD.DR, DC = BD.DC;
  const key = (r, c) => (r + 2) * 32 + (c + 2);

  SL.Bot = {
    decide(g) {
      const B = g.B, p = g.p, pr = p.r, pc = p.c, start = key(pr, pc);
      const lethal = (e) => (e.type === 'ask' && B.lethalAsks) || e.type === 'egg' || e.type === 'mm';
      const danger = new Set(), occupied = new Set();
      let mmNear = false;
      if (g.freeze <= 0) {
        for (const e of g.enemies) {
          if (e.dead || e.state === 'fall' || !lethal(e)) continue;
          const cur = e.state === 'hop' ? { r: e.tr, c: e.tc } : { r: e.r, c: e.c };
          if (e.state !== 'warn') occupied.add(key(cur.r, cur.c));
          const cells = [cur];
          if (e.state === 'hop') cells.push({ r: e.fr, c: e.fc });
          if (e.type === 'mm') {
            for (let d = 0; d < 4; d++) cells.push({ r: cur.r + DR[d], c: cur.c + DC[d] });
            if (Math.abs(cur.r - pr) + Math.abs(cur.c - pc) <= 3) mmNear = true;
          } else cells.push({ r: cur.r + 1, c: cur.c }, { r: cur.r + 1, c: cur.c + 1 });
          for (const q of cells) danger.add(key(q.r, q.c));
        }
      }
      const ft = new Map(); // Fast Track boarding spot → direction to hop
      for (const el of g.els) if (!el.used && !el.ride) { const f = BD.elevatorFrom(el.side, el.k); ft.set(key(f.r, f.c), f.d); }
      if (mmNear && ft.has(start)) return ft.get(start);

      const tog = B.mode === 'toggle' || B.mode === 'revert';
      const undone = (r, c) => r > 0 && g.cell(r, c).e < B.need;
      const isTarget = (r, c) => (r === 0 ? g.complete : !g.complete && undone(r, c)) || (mmNear && ft.has(key(r, c)));
      const cost = (r, c) => {
        if (r === 0) return 1;
        if (tog && !g.complete && !undone(r, c)) return 30; // crossing a finished box un-finishes it
        return 1;
      };
      // Dijkstra over safe boxes, collecting every target at the best distance
      const dist = new Map([[start, 0]]), first = new Map(), open = [[0, pr, pc]], cands = [];
      let best = Infinity;
      while (open.length) {
        let bi = 0;
        for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
        const [dd, r, c] = open.splice(bi, 1)[0];
        if (dd > (dist.get(key(r, c)) ?? 1e9)) continue;
        if (dd > best) break;
        if (!(r === pr && c === pc) && isTarget(r, c)) { best = dd; cands.push({ r, c, d: first.get(key(r, c)) }); continue; }
        for (let d = 0; d < 4; d++) {
          const nr = r + DR[d], nc = c + DC[d], k = key(nr, nc);
          if (!g.exists(nr, nc) || danger.has(k) || (nr === 0 && !g.complete)) continue; // never ask the boss early
          const nd = dd + cost(nr, nc);
          if (nd < (dist.get(k) ?? 1e9)) { dist.set(k, nd); first.set(k, r === pr && c === pc ? d : first.get(key(r, c))); open.push([nd, nr, nc]); }
        }
      }
      if (cands.length) {
        // Warnsdorff's rule: finish the box with the fewest unfinished neighbours first, so none get stranded.
        const score = (q) => {
          if (mmNear && ft.has(key(q.r, q.c))) return -10;
          let n = 0;
          for (let d = 0; d < 4; d++) { const nr = q.r + DR[d], nc = q.c + DC[d]; if (g.exists(nr, nc) && !(nr === pr && nc === pc) && undone(nr, nc)) n++; }
          return n;
        };
        let bs = Infinity, pick = [];
        for (const q of cands) { const s = score(q); if (s < bs) { bs = s; pick = [q]; } else if (s === bs) pick.push(q); }
        return pick[Math.floor(Math.random() * pick.length)].d;
      }
      // Nothing reachable. Ride the Fast Track if we're on its spot; if we're in danger, move anyway.
      if (ft.has(start)) return ft.get(start);
      if (!danger.has(start)) return -1;
      const safe = [], slip = [];
      for (let d = 0; d < 4; d++) {
        const nr = pr + DR[d], nc = pc + DC[d];
        if (!g.exists(nr, nc) || (nr === 0 && !g.complete)) continue;
        if (!danger.has(key(nr, nc))) safe.push(d); else if (!occupied.has(key(nr, nc))) slip.push(d);
      }
      const pool = safe.length ? safe : slip;
      return pool.length ? pool[Math.floor(Math.random() * pool.length)] : -1;
    },
  };
})();
