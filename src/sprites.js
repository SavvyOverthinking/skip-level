/* SKIP LEVEL — pixel-art sprites as text grids. '.' is transparent; every other character indexes the sprite's palette. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const U = SL.U;
  const K = '#1b1b26';

  const HERO_D = [
    '..KKKKKK..', '.KHHHHHHK.', 'KHHHHHHHHK', 'KHSSSSSSHK', 'KSSSESSESK', 'KSSSSSSSSK', '.KSSSmmSK.',
    '..KWTTWK..', '.KWLTTLWK.', '.KWWTTLWK.', '.KWWTTBBK.', '..KPPPPK..', '..KP..PK..', '.KOO..OOK.',
  ];
  const HERO_U = [
    '..KKKKKK..', '.KHHHHHHK.', 'KHHHHHHHHK', 'KHHHHHHHHK', 'KHHHHHHHHK', 'KSHHHHHHSK', '.KSSSSSSK.',
    '..KWLLWK..', '.KWWWWWWK.', '.KWWWWWWK.', '.KWWWWWWK.', '..KPPPPK..', '..KP..PK..', '.KOO..OOK.',
  ];
  const HERO_PAL = { K, H: '#6b3e26', S: '#f2c18d', E: K, m: '#c97b63', W: '#f5f5f5', T: '#e63946', L: '#2f6fdb', B: '#9fd3ff', P: '#2b2d42', O: '#111111' };
  const BADGE_TIERS = ['#9fd3ff', '#7ae582', '#ffd23f', '#2b2b2b'];

  const MM = [
    '...KKKKK...', '..KSSSSSK..', '.KSSSSSSSK.', '.KKKSSSKKK.', '.KGLGSGLGK.', '.KSSSSSSSK.', '.KSSKKKSSK.',
    '..KSSSSSK..', '.KUUWTWUUK.', 'KUUUWTWUUCK', 'KUUUUTUUCPK', 'KUUUUUUUCPK', '.KUUK.KUUK.', '.KOOK.KOOK.',
  ];
  const MM_PAL = { K, S: '#f0c39a', G: '#222222', L: '#9bd3ff', U: '#6a3fa0', W: '#ffffff', T: '#ffd166', C: '#b5835a', P: '#ffffff', O: '#111111' };

  const EGG = ['KKKKKKKKKK', 'KVVVVVVVVK', 'KVKVVVVKVK', 'KVVKVVKVVK', 'KVVVKKVVVK', 'KVVVVVVVVK', 'KVVVVVVVVK', 'KKKKKKKKKK'];
  const EGG_PAL = { K, V: '#8e5bd6' };

  const ASK = ['..KKKK..', '.KRRRRK.', 'KRrWWRRK', 'KRRWWRRK', 'KRRWWRRK', 'KRRRRRRK', '.KRWWRK.', '..KKKK..'];
  const ASK_PAL = { K, R: '#e5383b', r: '#ff8a8a', W: '#ffffff' };

  const HOLI = ['..KKKK..', '.KGGGGK.', 'KGgGGGGK', 'KWWWWWWK', 'KGGGGGGK', 'KYYYYYYK', '.KGGGGK.', '..KKKK..'];
  const HOLI_PAL = { K, G: '#2ec27e', g: '#9ff0c4', W: '#ffffff', Y: '#ffd23f' };

  const CRA = [
    '..KKKKKK..', '.KHHHHHHK.', '.KHHSSSSK.', '.KYYYYYYK.', '.KSSSSSSK.', '.KSSKKKSK.', '..KSSSSK..',
    '.KNNNNNNK.', 'KNNNWNNNNK', 'KSNNNNNNSK', '.KPPPPPPK.', '.KPPK.KPK.', '.KOOK.KOK.',
  ];
  const CRA_PAL = { K, H: '#222222', S: '#e8b58c', Y: '#111111', N: '#2a9d8f', W: '#ffffff', P: '#c2a878', O: '#111111' };
  const CRB = [
    '..KKKKKK..', '.KHHHHHHK.', '.KHSSSSHK.', '.KSESSESK.', '.KSSSSSSK.', '.KSKKKSSK.', '..KSSSSK..',
    '.KNNNNNNK.', 'KNNNNWNNNK', 'KSNNNNNNSK', '.KPPPPPPK.', '.KPK.KPPK.', '.KOK.KOOK.',
  ];
  const CRB_PAL = { K, H: '#f4d35e', S: '#f1c27d', E: K, N: '#80b918', W: '#ffffff', P: '#577590', O: '#111111' };

  const COIN0 = ['..KKK..', '.KYYYK.', 'KYyYYYK', 'KYYYYYK', 'KYYYYYK', '.KYYYK.', '..KKK..'];
  const COIN1 = ['...K...', '..KYK..', '..KyK..', '..KYK..', '..KYK..', '..KYK..', '...K...'];
  const COIN_PAL = { K, Y: '#ffd23f', y: '#fff3b0' };

  function make(rows, pal) {
    const h = rows.length, w = rows[0].length, c = U.canvas(w, h), x = c.getContext('2d');
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const col = pal[rows[j][i]];
      if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); }
    }
    return c;
  }
  function flip(c) {
    const f = U.canvas(c.width, c.height), x = f.getContext('2d');
    x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0);
    return f;
  }
  // Solid-color silhouette of a sprite (used for hit flashes and freeze tint)
  function tint(c, col) {
    const t = U.canvas(c.width, c.height), x = t.getContext('2d');
    x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return t;
  }

  const SP = (SL.Sprites = {});
  SP.init = function () {
    SP.hero = BADGE_TIERS.map((b) => {
      const pal = Object.assign({}, HERO_PAL, { B: b });
      const d = make(HERO_D, pal), u = make(HERO_U, pal);
      return { DR: d, DL: flip(d), UR: u, UL: flip(u), white: tint(d, '#ffffff') };
    });
    const mm = make(MM, MM_PAL);
    SP.mm = { R: mm, L: flip(mm), white: tint(mm, '#ffffff'), ice: tint(mm, '#9bd3ff') };
    SP.egg = make(EGG, EGG_PAL);
    SP.ask = make(ASK, ASK_PAL);
    SP.holiday = make(HOLI, HOLI_PAL);
    const a = make(CRA, CRA_PAL), b = make(CRB, CRB_PAL);
    SP.credit = [{ R: a, L: flip(a) }, { R: b, L: flip(b) }];
    SP.coin = [make(COIN0, COIN_PAL), make(COIN1, COIN_PAL)];
    SP.iceOf = new Map();
  };
  SP.ice = (c) => { let t = SP.iceOf.get(c); if (!t) { t = tint(c, '#bfe6ff'); SP.iceOf.set(c, t); } return t; };

  // Seeded 10x10 face for each org-chart box.
  const SKINS = ['#ffdbac', '#f5d0a9', '#e6b48a', '#c68642', '#a1665e', '#8d5524', '#5c3a21'];
  const HAIRS = ['#2b1b0f', '#5a3825', '#a0522d', '#d4a017', '#d9d4c7', '#111111', '#b03a2e', '#3d2b1f'];
  const acache = new Map();
  SP.avatar = function (seed, shirt) {
    const key = seed + shirt;
    let c = acache.get(key);
    if (c) return c;
    const r = U.rng(seed * 7919 + 13), skin = U.pick(SKINS, r), hair = U.pick(HAIRS, r), style = Math.floor(r() * 6), specs = r() < 0.24;
    c = U.canvas(10, 10);
    const x = c.getContext('2d');
    x.fillStyle = shirt; x.fillRect(1, 8, 8, 2);
    x.fillStyle = U.shade(shirt, -0.25); x.fillRect(4, 8, 2, 2);
    x.fillStyle = skin; x.fillRect(4, 7, 2, 1); x.fillRect(3, 2, 4, 1); x.fillRect(2, 3, 6, 3); x.fillRect(3, 6, 4, 1);
    x.fillStyle = K; x.fillRect(3, 4, 1, 1); x.fillRect(6, 4, 1, 1);
    x.fillStyle = U.shade(skin, -0.3); x.fillRect(4, 6, 2, 1);
    x.fillStyle = hair;
    switch (style) {
      case 0: x.fillRect(3, 1, 4, 1); x.fillRect(2, 2, 6, 1); x.fillRect(2, 3, 1, 1); x.fillRect(7, 3, 1, 1); break;
      case 1: x.fillRect(3, 1, 4, 1); x.fillRect(2, 2, 6, 1); x.fillRect(1, 3, 1, 4); x.fillRect(8, 3, 1, 4); x.fillRect(2, 3, 1, 2); x.fillRect(7, 3, 1, 2); break;
      case 2: x.fillRect(4, 0, 2, 1); x.fillRect(3, 1, 4, 1); x.fillRect(2, 2, 6, 1); break;
      case 3: x.fillRect(2, 3, 1, 2); x.fillRect(7, 3, 1, 2); break;
      case 4: x.fillRect(2, 0, 6, 1); x.fillRect(1, 1, 8, 2); x.fillRect(1, 3, 1, 2); x.fillRect(8, 3, 1, 2); break;
      default: x.fillRect(2, 1, 5, 1); x.fillRect(2, 2, 6, 1); x.fillRect(2, 3, 2, 1); break;
    }
    if (specs) { x.fillStyle = K; x.fillRect(2, 4, 6, 1); x.fillStyle = '#9bd3ff'; x.fillRect(3, 4, 1, 1); x.fillRect(6, 4, 1, 1); }
    acache.set(key, c);
    return c;
  };
})();
