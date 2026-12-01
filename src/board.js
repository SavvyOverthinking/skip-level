/* SKIP LEVEL — org-chart lattice geometry. It draws like a top-down org chart, but every box has two bosses above
   and two reports below (a matrix org), which is what gives the board its loops. Directions: 0 ↖  1 ↗  2 ↙  3 ↘ */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});

  const BD = (SL.Board = {
    W: 384, H: 288,          // logical screen
    CW: 46, CH: 24,          // card size
    DX: 52, DY: 36,          // spacing between neighbouring boxes
    DR: [-1, -1, 1, 1],
    DC: [-1, 0, 0, 1],
  });

  BD.layout = (rows) => {
    const total = (rows - 1) * BD.DY + BD.CH;
    return { rows, top: 42 + Math.floor((242 - total) / 2), cx: BD.W / 2 };
  };
  // Top-centre of a box (where feet land). Works for off-board "virtual" cells too.
  BD.pos = (L, r, c) => ({ x: L.cx + (c - r / 2) * BD.DX, y: L.top + r * BD.DY });
  BD.exists = (L, r, c) => r >= 0 && r < L.rows && c >= 0 && c <= r;
  // Fast Track elevators float where an off-board neighbour would be:
  // side L, row k → you board by hopping ↖ from (k,0); side R → by hopping ↗ from (k,k).
  BD.elevatorCell = (side, k) => (side === 'L' ? { r: k - 1, c: -1 } : { r: k - 1, c: k });
  BD.elevatorFrom = (side, k) => (side === 'L' ? { r: k, c: 0, d: 0 } : { r: k, c: k, d: 1 });
})();
