/* SKIP LEVEL — a small software 3D renderer: textured quads, boxes and ellipsoids with a depth buffer, banded cartoon
   shading, dithered 15-bit colour and black outlines. It draws the cinematics (cine.js) and pre-renders the in-game sprites.
   World units are game pixels; x right, y up, z toward the player. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const U = SL.U;
  const R = (SL.S3 = {});
  let W, H, px, zb, ib, img, C, CX, CY;
  const bufs = {};
  const LT = (() => { const v = [-0.42, 0.68, 0.6], l = Math.hypot(...v); return v.map((a) => a / l); })();
  const cols = {};
  const rgb = (h) => cols[h] || (cols[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  R.begin = function (w, h) {
    const b = bufs[w + 'x' + h] || (bufs[w + 'x' + h] = { i: new ImageData(w, h), z: new Float32Array(w * h), d: new Uint8Array(w * h) });
    W = w; H = h; img = b.i; px = img.data; zb = b.z; ib = b.d;
    px.fill(0); zb.fill(0); ib.fill(0);
  };
  // tgt: point looked at; span: world height visible at that point; fov in radians. A tiny fov is the flat 2D view.
  R.camera = function (tgt, yaw, pitch, span, fov, cy = 0.5) {
    const D = span / 2 / Math.tan(fov / 2), sy = Math.sin(yaw), cyw = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const back = [sy * cp, sp, cyw * cp];
    C = { p: tgt.map((v, i) => v + back[i] * D), r: [cyw, 0, -sy], u: [-sy * sp, cp, -cyw * sp], f: back.map((v) => -v), k: H / 2 / Math.tan(fov / 2) };
    CX = W / 2; CY = H * cy;
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const NEAR = 4;
  // o: { col | tex, uv, wrap, shade, id, blend }
  R.quad = function (pts, o) {
    let vs = pts.map((p, i) => {
      const d = [p[0] - C.p[0], p[1] - C.p[1], p[2] - C.p[2]];
      return [dot(d, C.r), dot(d, C.u), dot(d, C.f), o.uv ? o.uv[i][0] : 0, o.uv ? o.uv[i][1] : 0];
    });
    if (vs.some((v) => v[2] < NEAR)) {
      const out = [];
      vs.forEach((a, i) => {
        const b = vs[(i + 1) % vs.length], ia = a[2] >= NEAR, ibb = b[2] >= NEAR;
        if (ia) out.push(a);
        if (ia !== ibb) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push(a.map((v, j) => v + (b[j] - v) * t)); }
      });
      vs = out;
    }
    if (vs.length < 3) return;
    const s = vs.map((v) => { const iz = 1 / v[2]; return [CX + C.k * v[0] * iz, CY - C.k * v[1] * iz, iz, v[3] * iz, v[4] * iz]; });
    for (let i = 1; i < s.length - 1; i++) tri(s[0], s[i], s[i + 1], o);
  };
  function tri(a, b, c, o) {
    const ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(ar) < 1e-6) return;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const sh = o.shade == null ? 1 : o.shade, T = o.tex, cl = o.col ? rgb(o.col) : null, id = o.id || 0, bl = o.blend || 0;
    const r = cl && cl[0] * sh, g = cl && cl[1] * sh, bb = cl && cl[2] * sh;
    const e0x = (b[1] - c[1]) / ar, e0y = (c[0] - b[0]) / ar, e1x = (c[1] - a[1]) / ar, e1y = (a[0] - c[0]) / ar;
    for (let y = y0; y <= y1; y++) {
      let w0 = ((c[0] - b[0]) * (y + 0.5 - b[1]) - (c[1] - b[1]) * (x0 + 0.5 - b[0])) / ar;
      let w1 = ((a[0] - c[0]) * (y + 0.5 - c[1]) - (a[1] - c[1]) * (x0 + 0.5 - c[0])) / ar;
      for (let x = x0, i = y * W + x0; x <= x1; x++, i++, w0 += e0x, w1 += e1x) {
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
        const iz = w0 * a[2] + w1 * b[2] + w2 * c[2];
        if (iz <= zb[i]) continue;
        const j = i * 4;
        if (bl) { px[j] *= 1 - bl; px[j + 1] *= 1 - bl; px[j + 2] *= 1 - bl; continue; }
        if (T) {
          let u = Math.floor((w0 * a[3] + w1 * b[3] + w2 * c[3]) / iz), v = Math.floor((w0 * a[4] + w1 * b[4] + w2 * c[4]) / iz);
          if (o.wrap === 'mirror') { u = ((u % (2 * T.width)) + 2 * T.width) % (2 * T.width); if (u >= T.width) u = 2 * T.width - 1 - u; v = v < 0 ? 0 : v >= T.height ? T.height - 1 : v; }
          else if (o.wrap) { u = ((u % T.width) + T.width) % T.width; v = ((v % T.height) + T.height) % T.height; }
          else { u = u < 0 ? 0 : u >= T.width ? T.width - 1 : u; v = v < 0 ? 0 : v >= T.height ? T.height - 1 : v; }
          const k = (v * T.width + u) * 4;
          if (T.data[k + 3] < 128) continue;
          px[j] = T.data[k] * sh; px[j + 1] = T.data[k + 1] * sh; px[j + 2] = T.data[k + 2] * sh;
        } else { px[j] = r; px[j + 1] = g; px[j + 2] = bb; }
        px[j + 3] = 255; zb[i] = iz; ib[i] = id;
      }
    }
  }

  // ---- 3×3 matrices (row major) for models
  const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]); return o; };
  const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const inv = (m) => {
    const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, D = d * h - e * g, k = 1 / (a * A + b * B + c * D);
    return [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, D * k, (b * g - a * h) * k, (a * e - b * d) * k];
  };
  const rot = (x, y, z) => {
    let m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    if (z) { const s = Math.sin(z), c = Math.cos(z); m = [c, -s, 0, s, c, 0, 0, 0, 1]; }
    if (x) { const s = Math.sin(x), c = Math.cos(x); m = mul([1, 0, 0, 0, c, -s, 0, s, c], m); }
    if (y) { const s = Math.sin(y), c = Math.cos(y); m = mul([c, 0, s, 0, 1, 0, -s, 0, c], m); }
    return m;
  };
  const band = (d) => (d < 0.02 ? 0.55 : d < 0.36 ? 0.78 : d < 0.86 ? 1 : 1.2);

  // Draw a model (a list of parts, see models.js). o: { x,y,z, yaw,pitch,roll, s, sx,sy, id, ice, flash }
  R.model = function (parts, o) {
    const s = o.s == null ? 1 : o.s, sx = s * (o.sx || 1), sy = s * (o.sy || 1);
    if (s <= 0.01) return;
    const pv = o.pivot || 0; // spin around a point this far above the feet
    const M = mul(rot(o.pitch || 0, o.yaw || 0, o.roll || 0), [sx, 0, 0, 0, sy, 0, 0, 0, sx]);
    for (const p of parts) {
      const q = app(M, [p.x, p.y - pv, p.z]), ctr = [o.x + q[0], o.y + q[1] + pv * s, o.z + q[2]];
      const m = p.rx || p.ry || p.rz ? mul(M, rot(p.rx || 0, p.ry || 0, p.rz || 0)) : M;
      const col = o.flash ? '#ffffff' : o.ice ? U.shade('#8fd4ff', p.ell ? 0.15 : 0) : p.c;
      if (p.ell) ell(ctr, mul(m, [p.w, 0, 0, 0, p.h, 0, 0, 0, p.d]), col, o.ice || o.flash ? null : p.decal, o.id || 1);
      else box(ctr, mul(m, [p.w / 2, 0, 0, 0, p.h / 2, 0, 0, 0, p.d / 2]), col, o.ice || o.flash ? null : p.tex, o.id || 1);
    }
  };
  const FACES = [[[0, 0, 1], [-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]], [[0, 0, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, -1], [1, -1, -1]],
    [[1, 0, 0], [1, 1, 1], [1, 1, -1], [1, -1, -1], [1, -1, 1]], [[-1, 0, 0], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1], [-1, -1, -1]],
    [[0, 1, 0], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[0, -1, 0], [-1, -1, 1], [1, -1, 1], [1, -1, -1], [-1, -1, -1]]];
  function box(ctr, m, col, tex, id) {
    const I = inv(m);
    for (const f of FACES) {
      const n0 = f[0], n = [n0[0] * I[0] + n0[1] * I[3] + n0[2] * I[6], n0[0] * I[1] + n0[1] * I[4] + n0[2] * I[7], n0[0] * I[2] + n0[1] * I[5] + n0[2] * I[8]];
      const pts = f.slice(1).map((v) => { const q = app(m, v); return [ctr[0] + q[0], ctr[1] + q[1], ctr[2] + q[2]]; });
      if (dot(n, [C.p[0] - pts[0][0], C.p[1] - pts[0][1], C.p[2] - pts[0][2]]) <= 0) continue;
      const sh = band(dot(n, LT) / Math.hypot(...n));
      if (tex && n0[2] === 1) R.quad(pts, { tex, uv: [[0, 0], [tex.width, 0], [tex.width, tex.height], [0, tex.height]], shade: Math.max(0.9, sh), id });
      else R.quad(pts, { col, shade: sh, id });
    }
  }
  function ell(ctr, m, col, decal, id) {
    const d = [ctr[0] - C.p[0], ctr[1] - C.p[1], ctr[2] - C.p[2]], zc = dot(d, C.f), rad = Math.max(Math.hypot(m[0], m[3], m[6]), Math.hypot(m[1], m[4], m[7]), Math.hypot(m[2], m[5], m[8]));
    if (zc < rad + NEAR) return;
    const sx = CX + (C.k * dot(d, C.r)) / zc, sy = CY - (C.k * dot(d, C.u)) / zc, pr = (C.k * rad) / (zc - rad) + 1;
    const x0 = Math.max(0, Math.floor(sx - pr)), x1 = Math.min(W - 1, Math.ceil(sx + pr)), y0 = Math.max(0, Math.floor(sy - pr)), y1 = Math.min(H - 1, Math.ceil(sy + pr));
    if (x1 < x0 || y1 < y0) return;
    const A = inv(m), O = app(A, [-d[0], -d[1], -d[2]]), F = app(A, C.f), Rx = app(A, C.r), Ux = app(A, C.u), c0 = dot(O, O) - 1, base = rgb(col);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const a = (x + 0.5 - CX) / C.k, b = (CY - y - 0.5) / C.k;
      const dx = F[0] + a * Rx[0] + b * Ux[0], dy = F[1] + a * Rx[1] + b * Ux[1], dz = F[2] + a * Rx[2] + b * Ux[2];
      const qa = dx * dx + dy * dy + dz * dz, qb = O[0] * dx + O[1] * dy + O[2] * dz, disc = qb * qb - qa * c0;
      if (disc < 0) continue;
      const t = (-qb - Math.sqrt(disc)) / qa, i = y * W + x, iz = 1 / t;
      if (t < NEAR || iz <= zb[i]) continue;
      const ux = O[0] + t * dx, uy = O[1] + t * dy, uz = O[2] + t * dz;
      const nx = ux * A[0] + uy * A[3] + uz * A[6], ny = ux * A[1] + uy * A[4] + uz * A[7], nz = ux * A[2] + uy * A[5] + uz * A[8], nl = Math.hypot(nx, ny, nz);
      const df = (nx * LT[0] + ny * LT[1] + nz * LT[2]) / nl;
      let c = base, sh = band(df);
      if (decal) { const k = decal(ux, uy, uz); if (k) { c = rgb(k); sh = Math.max(sh, 0.9); } }
      const j = i * 4, hi = df > 0.975 && c === base ? 70 : 0;
      px[j] = c[0] * sh + hi; px[j + 1] = c[1] * sh + hi; px[j + 2] = c[2] * sh + hi; px[j + 3] = 255; zb[i] = iz; ib[i] = id;
    }
  }
  R.shadow = function (x, y, z, r, a = 0.4) { // soft-edged blob on top of a box
    const n = 10, pts = [];
    for (let i = 0; i < n; i++) { const t = (i / n) * 6.283; pts.push([x + Math.cos(t) * r, y + 0.4, z - Math.sin(t) * r * 0.8]); }
    R.quad(pts, { col: '#000000', blend: a });
  };
  // World point → screen, for pinning 2D text to the scene
  R.project = (p) => { const d = [p[0] - C.p[0], p[1] - C.p[1], p[2] - C.p[2]], z = dot(d, C.f); return z < NEAR ? null : { x: CX + (C.k * dot(d, C.r)) / z, y: CY - (C.k * dot(d, C.u)) / z }; };

  // Outlines (where one actor's silhouette ends) + dithered 15-bit colour, then onto a canvas
  R.finish = function (ctx, dither) {
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
      const a = ib[i], z = zb[i];
      if ((ib[i - 1] && ib[i - 1] !== a && zb[i - 1] > z) || (ib[i + 1] && ib[i + 1] !== a && zb[i + 1] > z) || (ib[i - W] && ib[i - W] !== a && zb[i - W] > z) || (ib[i + W] && ib[i + W] !== a && zb[i + W] > z)) {
        const j = i * 4; px[j] = px[j + 1] = px[j + 2] = 12; px[j + 3] = 255;
      }
    }
    if (dither) for (let y = 0, j = 0; y < H; y++) for (let x = 0; x < W; x++, j += 4) {
      const t = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 8;
      for (let k = j; k < j + 3; k++) { const v = px[k] + t; px[k] = v <= 0 ? 0 : v >= 248 ? 255 : v & 0xf8; }
    }
    ctx.putImageData(img, 0, 0);
  };

  // Pre-render a model as a small sprite: 4× supersampled, hard-edged, black outline. Feet land on the second-to-last row.
  R.sprite = function (parts, w, h, o) {
    const K = 4, W0 = w * K, H0 = h * K;
    R.begin(W0, H0);
    R.camera([0, h / 2 - 1.5, 0], 0, 0.16, h, 0.2);
    R.model(parts, Object.assign({ x: 0, y: 0, z: 0 }, o));
    const out = U.canvas(w, h), x = out.getContext('2d'), im = x.createImageData(w, h), on = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let v = 0; v < K; v++) for (let u = 0; u < K; u++) { const k = ((j * K + v) * W0 + i * K + u) * 4; if (px[k + 3]) { r += px[k]; g += px[k + 1]; b += px[k + 2]; n++; } }
      if (n * 2 >= K * K) { const k = (j * w + i) * 4; im.data[k] = r / n; im.data[k + 1] = g / n; im.data[k + 2] = b / n; im.data[k + 3] = 255; on[j * w + i] = 1; }
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (on[j * w + i]) continue;
      if ((i && on[j * w + i - 1]) || (i < w - 1 && on[j * w + i + 1]) || (j && on[(j - 1) * w + i]) || (j < h - 1 && on[(j + 1) * w + i])) { const k = (j * w + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 10; im.data[k + 3] = 255; }
    }
    x.putImageData(im, 0, 0);
    return out;
  };
  R.image = (cv) => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
})();
