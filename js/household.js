/* The things that get used round the house: printers, ironing, drying, shoes and vacuums, each with the parts
   that make it that thing and not a box of its size. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const crafted = () => (node ? require('./crafted.js') : root.Crafted); // loaded after this file in the page

  const TAU = Math.PI * 2;
  const SHELL = '#eceae4', DARK = '#3a3a39', GREY = '#9aa0a4', CHROME = '#b4babf', PAPER = '#fbfaf6', OAK = '#c3a276', BLACK = '#2b2a29', SCREEN = '#4f6a80';

  const tools = (k) => crafted().tools({ b3: k.b3, world: k.world, normal: k.normal });
  const kind = (k, usual) => (k.el.unit || {}).kind || usual;
  /* A moulded case: rounded in plan, its top and foot eased over. */
  const moulded = (T, cx, y0, y1, hx, z0, z1, c, r = 0.03, e = Math.min(0.012, (z1 - z0) / 3)) => {
    const rows = [[z0, hx - e, y0 + e, y1 - e], [z0 + e, hx, y0, y1], [z1 - e, hx, y0, y1], [z1, hx - e, y0 + e, y1 - e]];
    T.skin(rows.map(([z, x, a, b]) => {
      const q = Math.max(0.002, Math.min(r, x - 0.002, (b - a) / 2 - 0.002)), out = [];
      [[1, b, 0], [-1, b, 1], [-1, a, 2], [1, a, 3]].forEach(([s, y, n]) => { for (let i = 0; i < 5; i++) { const t = (n + i / 4) * (Math.PI / 2); out.push([cx + s * (x - q) + Math.cos(t) * q, (n < 2 ? y - q : y + q) + Math.sin(t) * q, z]); } });
      return out;
    }), c, { mat: 'gloss', inkRows: [1, 2] });
  };
  const disc = (T, x, y, z0, z1, r, c, sides = 24) => T.lathe([[r, z0], [r, z1]], c, { cx: x, cy: y, sides, mat: 'gloss', inkRows: [0, 1] });
  const wheel = (T, x, y, z, r, wide, c = BLACK) => { T.tube([[x - wide / 2, y, z], [x + wide / 2, y, z]], r, c, { steps: 2, sides: 20, dome: false }); T.tube([[x - wide / 2 - 0.004, y, z], [x + wide / 2 + 0.004, y, z]], r * 0.45, CHROME, { steps: 2, sides: 14, dome: false }); };

  /* ---------- office ---------- */
  function printer(k) {
    const { hw, hd, w, h, box } = k, T = tools(k), laser = kind(k, 'inkjet') === 'laser', top = laser ? 0.24 : 0.15;
    const back = -hd + h * 0.12, front = hd - h * 0.2;
    moulded(T, 0, back, front, hw, 0, top, SHELL, 0.045);
    box(-hw * 0.68, front - 0.002, w * 0.68, 0.004, 0.02, 0.07, DARK); // the paper slot
    moulded(T, 0, front - 0.02, hd, hw * 0.62, 0.028, 0.037, '#d9d7d0', 0.02);
    box(-hw * 0.52, front - 0.03, w * 0.52, h * 0.19, 0.037, 0.041, PAPER); // a printed sheet coming out
    for (let i = 0; i < 4; i++) T.path([[-hw * 0.4, front + 0.01 + i * 0.022, 0.042], [hw * (0.4 - (i % 2) * 0.2), front + 0.01 + i * 0.022, 0.042]]);
    if (laser) { // the output well in its top
      moulded(T, 0, back + 0.02, front - h * 0.16, hw * 0.78, top, top + 0.012, '#d9d7d0', 0.03);
      box(-hw * 0.6, back + 0.05, w * 0.6, (front - back) * 0.5, top + 0.012, top + 0.02, PAPER);
      box(-hw * 0.66, back + 0.03, w * 0.66, 0.02, top + 0.012, top + 0.035, DARK);
    } else { // the scanner lid and the feeder standing up behind
      moulded(T, 0, back + 0.005, front - 0.075, hw * 0.98, top + 0.004, top + 0.05, '#d4d2cb', 0.04);
      T.path([[-hw * 0.3, front - 0.076, top + 0.028], [hw * 0.3, front - 0.076, top + 0.028]]);
      T.skin([0, 1].map((t) => [[-hw * 0.6, back + 0.01 - t * 0.07, top + 0.05 + t * 0.17], [hw * 0.6, back + 0.01 - t * 0.07, top + 0.05 + t * 0.17], [hw * 0.6, back - 0.004 - t * 0.07, top + 0.05 + t * 0.17], [-hw * 0.6, back - 0.004 - t * 0.07, top + 0.05 + t * 0.17]]), '#c9c7c0', { inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
      box(-hw * 0.5, back - 0.04, w * 0.5, 0.008, top + 0.08, top + 0.25, PAPER);
    }
    const y = laser ? front - h * 0.12 : front - 0.06, z = top + (laser ? 0.002 : 0.004);
    box(hw * 0.2, y, hw * 0.68, 0.05, z, z + 0.012, DARK); // the control panel
    box(hw * 0.26, y + 0.008, hw * 0.3, 0.034, z + 0.012, z + 0.013, SCREEN);
    for (const u of [0.66, 0.76]) disc(T, hw * u, y + 0.025, z + 0.012, z + 0.017, 0.008, GREY, 12);
    disc(T, -hw * 0.75, front - 0.035, top, top + 0.006, 0.01, '#5c9a6a', 12);
  }
  function copier(k) {
    const { hw, hd, w, h, box } = k, T = tools(k);
    const x1 = hw - w * 0.16; // the finisher tray takes the right-hand end
    for (const x of [-hw + 0.07, x1 - 0.07]) for (const y of [-hd + 0.08, hd - 0.1]) { disc(T, x, y, 0.06, 0.075, 0.022, GREY, 14); wheel(T, x, y, 0.035, 0.035, 0.028); }
    const cx = (-hw + x1) / 2, half = (x1 + hw) / 2, f = hd - 0.04;
    moulded(T, cx, -hd, f, half, 0.075, 0.6, SHELL, 0.025);
    for (const [z0, z1] of [[0.11, 0.25], [0.26, 0.4], [0.41, 0.55]]) { // paper drawers, each with a recessed grip and size label
      box(-hw + 0.02, f, 2 * half - 0.04, 0.012, z0, z1, '#e2e0d9');
      box(cx - 0.09, f + 0.012, 0.18, 0.006, z1 - 0.045, z1 - 0.02, DARK);
      box(x1 - 0.14, f + 0.012, 0.07, 0.004, z0 + 0.03, z0 + 0.075, PAPER);
    }
    moulded(T, cx, -hd, -hd + h * 0.34, half, 0.6, 0.86, SHELL, 0.025); // the back of the output bay
    moulded(T, -hw + 0.09, -hd + h * 0.3, f, 0.09, 0.6, 0.86, SHELL, 0.025);
    box(-hw + 0.19, -hd + h * 0.34, 2 * half - 0.21, h * 0.5, 0.6, 0.62, '#d9d7d0');
    box(-hw + 0.24, -hd + h * 0.38, half * 1.1, h * 0.42, 0.62, 0.635, PAPER);
    moulded(T, cx, -hd, f, half, 0.86, 1.0, SHELL, 0.03); // the scanner
    moulded(T, cx - 0.01, -hd + 0.01, f - 0.1, half * 0.92, 1.004, 1.05, '#d4d2cb', 0.04);
    moulded(T, cx - 0.05, -hd + 0.03, -hd + h * 0.6, half * 0.66, 1.05, 1.11, SHELL, 0.03); // the document feeder
    T.skin([[-hd + h * 0.6, 1.075], [-hd + h * 0.78, 1.055]].map(([y, z]) => [[cx - half * 0.5, y, z], [cx + half * 0.4, y, z], [cx + half * 0.4, y, z - 0.008], [cx - half * 0.5, y, z - 0.008]]), '#c9c7c0', { inkRows: [0, 1], inkCols: [0, 1] });
    T.skin([[f - 0.02, 0.9, 0.91], [f + 0.035, 0.99, 1.0]].map(([y, a, b]) => [[cx + 0.02, y, a], [x1 - 0.04, y, a], [x1 - 0.04, y - 0.03, b], [cx + 0.02, y - 0.03, b]]), DARK, { inkRows: [0, 1], inkCols: [0, 1, 2, 3] }); // the tilted touch panel
    T.path([[cx + 0.05, f + 0.02, 0.935], [x1 - 0.11, f + 0.02, 0.935], [x1 - 0.11, f, 0.975], [cx + 0.05, f, 0.975], [cx + 0.05, f + 0.02, 0.935]]);
    for (const z of [0.66, 0.78]) { box(x1, -hd + 0.08, w * 0.15, h - 0.22, z, z + 0.014, '#d9d7d0'); box(x1 + 0.02, -hd + 0.12, w * 0.11, h - 0.3, z + 0.014, z + 0.02, PAPER); }
  }

  /* ---------- ironing ---------- */
  /* An iron: a pointed polished soleplate, the body riding on it and a handle arched over the top. */
  function ironAt(T, x, y, z, len = 0.26, c = '#4d8fb3') {
    const half = (t) => Math.max(0.004, 0.062 * Math.sin(Math.min(1, t * 0.62 + 0.38) * Math.PI) ** 0.6 * (t < 0.04 ? 0.8 : 1)) * (t > 0.97 ? 0.3 : 1);
    const loop = (t, hi, lo, in_) => { const u = x - len / 2 + len * t, b = half(t) * in_; return [[u, y - b, z + lo], [u, y - b * 0.95, z + hi * 0.7], [u, y - b * 0.55, z + hi], [u, y + b * 0.55, z + hi], [u, y + b * 0.95, z + hi * 0.7], [u, y + b, z + lo], [u, y, z + lo - 0.001]]; };
    const ts = [0, 0.04, 0.15, 0.32, 0.5, 0.68, 0.82, 0.92, 0.97, 1];
    T.skin(ts.map((t) => loop(t, 0.014, 0, 1.04)), CHROME, { mat: 'gloss', inkRows: [0, ts.length - 1], inkCols: [0, 5] });
    T.skin(ts.map((t) => loop(t, 0.015 + 0.055 * (t < 0.75 ? 1 : Math.max(0, (1 - t) * 4)), 0.015, 0.94)), c, { mat: 'gloss', inkRows: [0] });
    T.tube([[x - len * 0.42, y, z + 0.06], [x - len * 0.4, y, z + 0.14], [x - len * 0.1, y, z + 0.158], [x + len * 0.18, y, z + 0.145], [x + len * 0.3, y, z + 0.065]], 0.017, DARK, { steps: 24, sides: 12, squash: 1.2 });
    disc(T, x + len * 0.02, y, z + 0.068, z + 0.082, 0.026, SHELL, 18); // the heat dial
    disc(T, x + len * 0.26, y, z + 0.07, z + 0.086, 0.012, SHELL, 12);
    T.tube([[x - len * 0.44, y, z + 0.11], [x - len * 0.68, y + 0.04, z + 0.14], [x - len * 0.8, y + 0.11, z + 0.02], [x - len * 0.55, y + 0.16, z + 0.008]], 0.006, BLACK, { steps: 26 });
  }
  /* The padded top: square at the heel, drawn in to a round nose. */
  function boardTop(T, hw, hd, z, c) {
    const half = (t) => hd * (t < 0.55 ? 1 : 1 - 0.78 * ((t - 0.55) / 0.45) ** 1.6) * (t > 0.985 ? 0.6 : 1);
    const at = (t) => -hw + 2 * hw * t, ts = [0, 0.015, 0.1, 0.3, 0.5, 0.62, 0.72, 0.82, 0.9, 0.96, 0.985, 1];
    T.skin(ts.map((t) => { const b = half(t) * (t === 0 ? 0.9 : 1), x = at(t); return [[x, -b, z], [x, -b * 1.01, z + 0.016], [x, -b * 0.8, z + 0.03], [x, b * 0.8, z + 0.03], [x, b * 1.01, z + 0.016], [x, b, z], [x, 0, z - 0.004]]; }), c, { mat: 'weave', inkRows: [0, ts.length - 1], inkCols: [0, 1, 4, 5] });
  }
  function ironing(k) {
    const { hw, hd, w, h, box } = k, T = tools(k), k2 = kind(k, 'board');
    const share = (k.el.open >= 0 ? k.el.open : 100) / 100;
    if (k2 === 'wall') { // a shallow cabinet on the wall with the board let down out of it
      // drawn up from its own bottom, which is the height off the floor set for it (72 cm unless changed)
      const up0 = k.el.lift > 0 ? -0.72 : 0, back = -hd, z = 0.82 + up0, lo = 0.72 + up0, hi = 1.62 + up0;
      const SHADE = '#a98d66', TRIM = '#b4915f';
      box(-0.22, back, 0.44, 0.012, lo, hi, SHADE); // the back board
      for (const x of [-0.235, 0.215]) box(x, back, 0.02, 0.125, lo, hi, OAK);
      for (const zz of [lo, hi - 0.02]) box(-0.215, back, 0.43, 0.125, zz, zz + 0.02, OAK);
      box(-0.25, back, 0.5, 0.14, hi, hi + 0.018, TRIM); box(-0.242, back, 0.484, 0.133, hi + 0.018, hi + 0.032, OAK); // the cap moulding
      box(-0.243, back, 0.486, 0.133, lo - 0.016, lo, TRIM);
      /* The door, `thick` through: a frame round a raised panel on each face. */
      const panelled = (x, y, wide, thick, across) => {
        const at = (u, v, lay, deep, z0, z1, c) => (across ? box(x + v, y + u, deep, lay, z0, z1, c) : box(x + u, y + v, lay, deep, z0, z1, c));
        at(0, 0, wide, thick, lo, hi, OAK);
        for (const v of [-0.005, thick]) {
          for (const u of [0.05, wide - 0.058]) at(u, v, 0.008, 0.005, lo + 0.06, hi - 0.06, TRIM);
          for (const zz of [lo + 0.06, hi - 0.068]) at(0.058, v, wide - 0.116, 0.005, zz, zz + 0.008, TRIM);
          at(0.085, v, wide - 0.17, 0.005, lo + 0.095, hi - 0.095, OAK);
        }
      };
      const hinges = (x, y) => { for (const zz of [lo + 0.1, (lo + hi) / 2, hi - 0.14]) T.tube([[x, y, zz], [x, y, zz + 0.055]], 0.008, CHROME, { steps: 2, sides: 10 }); };
      if (share <= 0) { // shut: the board is up inside, behind its door
        panelled(-0.232, back + 0.127, 0.464, 0.022, false);
        hinges(-0.232, back + 0.152);
        T.tube([[0.17, back + 0.152, 1.14 + up0], [0.17, back + 0.176, 1.14 + up0]], 0.011, CHROME, { steps: 2, sides: 14 }); // the knob
        disc(T, 0.17, back + 0.182, 1.128 + up0, 1.152 + up0, 0.008, CHROME, 14);
        return;
      }
      panelled(-0.258, back + 0.125, 0.464, 0.022, true); // swung right out on the left
      hinges(-0.236, back + 0.128);
      // two shelves with rails to keep things on them
      for (const zz of [1.3 + up0, 1.47 + up0]) {
        box(-0.215, back + 0.012, 0.43, 0.108, zz, zz + 0.012, OAK);
        T.tube([[-0.212, back + 0.116, zz + 0.045], [0.212, back + 0.116, zz + 0.045]], 0.004, CHROME, { steps: 2, sides: 8 });
      }
      ironAt(T, -0.05, back + 0.066, 1.312 + up0, 0.2);
      for (const dx of [-0.04, 0, 0.04]) T.tube([[-0.15, back + 0.066 + dx, 1.314 + up0], [0.06, back + 0.066 + dx, 1.314 + up0]], 0.003, CHROME, { steps: 2, sides: 6 }); // the heat rest
      T.tube([[-0.14, back + 0.07, 1.4 + up0], [-0.18, back + 0.09, 1.36 + up0], [-0.17, back + 0.09, 1.2 + up0], [-0.12, back + 0.05, 1.15 + up0], [-0.17, back + 0.03, 1.24 + up0]], 0.005, BLACK, { steps: 30 }); // the cord
      // a spray bottle, a tin of starch and a folded cloth on the top shelf
      disc(T, -0.13, back + 0.065, 1.482 + up0, 1.562 + up0, 0.03, '#cfe0e2', 18); disc(T, -0.13, back + 0.065, 1.562 + up0, 1.58 + up0, 0.012, SHELL, 12);
      box(-0.145, back + 0.055, 0.045, 0.02, 1.578 + up0, 1.592 + up0, '#4d8fb3');
      disc(T, -0.04, back + 0.065, 1.482 + up0, 1.57 + up0, 0.027, '#e7b9a4', 18);
      for (let i = 0; i < 3; i++) box(0.04, back + 0.03, 0.15, 0.075, 1.482 + up0 + i * 0.022, 1.501 + up0 + i * 0.022, i % 2 ? '#8f9b80' : '#e8e1d2');
      // the power point and its pilot light
      box(0.09, back + 0.012, 0.085, 0.008, 1.08 + up0, 1.2 + up0, SHELL);
      for (const zz of [1.11, 1.155]) for (const dx of [0.115, 0.14]) box(dx, back + 0.02, 0.006, 0.002, zz + up0, zz + up0 + 0.016, DARK);
      box(0.128, back + 0.02, 0.012, 0.004, 1.185 + up0, 1.193 + up0, '#c8553d');
      // the board turns on a pin at its foot, from upright in the cabinet to level
      const tip = share * (Math.PI / 2), up = Math.cos(tip), out = Math.sin(tip), y0 = back + 0.08;
      const full = k.el.reach || h, long = Math.min(full - 0.08, 0.78 + out * (full - 0.86));
      const on = (x, r, t) => [x, y0 + r * out + t * up, z + r * up - t * out];
      const half = (t) => 0.165 * (t < 0.5 ? 1 : 1 - 0.8 * ((t - 0.5) / 0.5) ** 1.7) * (t > 0.985 ? 0.55 : 1);
      const ts = [0, 0.015, 0.1, 0.3, 0.5, 0.62, 0.72, 0.82, 0.9, 0.96, 0.985, 1];
      T.skin(ts.map((t) => { const e = half(t) * (t === 0 ? 0.9 : 1), r = t * long; return [on(-e, r, 0), on(-e * 1.02, r, -0.014), on(-e * 0.82, r, -0.027), on(e * 0.82, r, -0.027), on(e * 1.02, r, -0.014), on(e, r, 0), on(0, r, 0.004)]; }), '#d8cfbc', { mat: 'weave', inkRows: [0, ts.length - 1], inkCols: [0, 1, 4, 5] });
      for (let i = 1; i < 12; i++) for (const sx of [-0.4, 0, 0.4]) { const t = i / 12, x = sx * half(t); T.path([on(x, t * long, -0.028), on(x + 0.014, t * long + 0.018, -0.028)]); } // the quilting
      for (const sx of [-1, 1]) T.tube([0.06, 0.35, 0.6, 0.82].map((t) => on(sx * half(t) * 0.72, t * long, 0.016)), 0.007, CHROME, { steps: 12, sides: 8 }); // the frame under it
      for (const t of [0.1, 0.45, 0.72]) T.tube([on(-half(t) * 0.72, t * long, 0.016), on(half(t) * 0.72, t * long, 0.016)], 0.006, CHROME, { steps: 2, sides: 8 });
      T.tube([on(-0.19, 0.012, 0.012), on(0.19, 0.012, 0.012)], 0.009, DARK, { steps: 2, sides: 10 }); // the pin
      for (const sx of [-0.07, 0.07]) T.tube([[sx, back + 0.02, 0.74 + up0], on(sx, long * 0.52, 0.02)], 0.009, CHROME, { steps: 2 }); // the legs that hold it up
      T.tube([[-0.07, back + 0.02, 0.74 + up0], [0.07, back + 0.02, 0.74 + up0]], 0.008, DARK, { steps: 2 });
      return;
    }
    if (share < 0.5) { // folded: on the table its legs lie flat, a full one stands up against the wall
      if (k2 === 'table') { boardTop(T, hw, hd, 0.02, '#d8cfbc'); for (const s of [-1, 1]) T.tube([[-hw * 0.65, s * hd * 0.6, 0.01], [hw * 0.45, s * hd * 0.6, 0.01]], 0.008, CHROME, { steps: 2 }); return; }
      const stood = ([x, y, t]) => [-y, -hd + 0.04 + t * 1, x + hw + 0.02]; // length up, its underside to the wall
      const U = { skin: (rows, c, o) => T.skin(rows.map((r) => r.map(stood)), c, o), tube: (pts, r, c, o) => T.tube(pts.map(stood), r, c, o) };
      boardTop(U, hw - 0.02, hd, 0.05, k2 === 'iron' ? '#b9c6cc' : '#d8cfbc');
      for (const s of [-1, 1]) U.tube([[-hw * 0.7, s * hd * 0.55, 0.03], [hw * 0.45, s * hd * 0.55, 0.03]], 0.012, CHROME, { steps: 2 });
      for (const x of [-hw * 0.7, hw * 0.45]) U.tube([[x, -hd * 0.7, 0.028], [x, hd * 0.7, 0.028]], 0.014, CHROME, { steps: 2 });
      if (k2 === 'iron') ironAt(T, hw * 0.35, hd * 0.2, 0, 0.25);
      return;
    }
    const z = k2 === 'table' ? 0.14 : 0.88;
    boardTop(T, k2 === 'table' ? hw : hw - 0.02, hd, z, k2 === 'iron' ? '#b9c6cc' : '#d8cfbc');
    for (let i = 1; i < 9; i++) for (const s of [-0.45, 0.45]) { const x = -hw + (i * w) / 11; T.path([[x, s * hd, z + 0.031], [x + 0.02, s * hd + 0.02, z + 0.031]]); } // stitching on the cover
    box(-hw * 0.65, -hd * 0.45, w * 0.55, h * 0.45, z - 0.012, z - 0.004, GREY);
    if (k2 === 'table') {
      for (const x of [-hw * 0.65, hw * 0.3]) for (const s of [-1, 1]) T.tube([[x, s * hd * 0.3, z - 0.01], [x + 0.02, s * hd * 0.85, 0.005]], 0.008, CHROME, { steps: 2 });
    } else {
      for (const [x0, x1, y] of [[-hw * 0.62, hw * 0.3, hd * 0.55], [hw * 0.18, -hw * 0.55, hd * 0.38]]) {
        for (const s of [-1, 1]) T.tube([[x0, s * y, 0.03], [x1, s * y * 0.7, z - 0.02]], 0.012, CHROME, { steps: 2 });
        T.tube([[x0, -y * 1.2, 0.022], [x0, y * 1.2, 0.022]], 0.014, CHROME, { steps: 2 });
        for (const s of [-1, 1]) T.tube([[x0, s * y * 1.2, 0.02], [x0, s * y * 1.32, 0.02]], 0.02, DARK, { steps: 2 });
      }
      T.tube([[-hw * 0.14, -hd * 0.5, z * 0.52], [-hw * 0.14, hd * 0.5, z * 0.52]], 0.01, DARK, { steps: 2 });
    }
    // the wire rest at the heel
    for (const s of [-1, 1]) T.tube([[-hw + 0.02, s * hd * 0.7, z], [-hw - 0.12, s * hd * 0.7, z + 0.004]], 0.006, CHROME, { steps: 2 });
    for (const u of [-0.04, -0.08, -0.12]) T.tube([[-hw + u, -hd * 0.7, z + 0.006], [-hw + u, hd * 0.7, z + 0.006]], 0.005, CHROME, { steps: 2 });
    if (k2 === 'iron') ironAt(T, -hw * 0.4, 0, z + 0.031);
  }
  function iron(k) {
    const T = tools(k);
    moulded(T, 0, -0.085, 0.085, 0.145, 0, 0.022, '#d5d2ca', 0.05);
    ironAt(T, 0, 0, 0.024, 0.25);
  }

  /* ---------- drying ---------- */
  function cloth(T, x0, x1, y, z, drop, c) { // a towel folded over a rail
    const n = 9;
    for (const s of [-1, 1]) T.skin([0, 0.06, 0.35, 0.7, 1].map((t) => Array.from({ length: n * 2 }, (_, i) => {
      const j = i < n ? i : 2 * n - 1 - i, u = x0 + ((x1 - x0) * j) / (n - 1), fold = Math.sin(j * 2.1) * 0.007 * t;
      return [u, y + s * (0.012 + 0.012 * Math.min(1, t * 6)) + fold + (i < n ? 0.003 : -0.003), z + 0.012 - drop * (s > 0 ? 1 : 0.8) * t];
    })), c, { mat: 'weave', inkRows: [4], inkCols: [0, n - 1] });
  }
  function dryrack(k) {
    const { hw, hd, w, h } = k, T = tools(k), k2 = kind(k, 'wings');
    const bar = (a, b, r = 0.008, c = SHELL) => T.tube([a, b], r, c, { steps: 2, sides: 10 });
    const share = (k.el.open >= 0 ? k.el.open : k2 === 'wall' ? 50 : 100) / 100;
    if (share < 0.5 && k2 === 'wings') { // folded flat and leant against the wall
      const y = -hd + 0.06;
      for (const x of [-hw * 0.62, hw * 0.62]) bar([x, y + 0.05, 0.014], [x, y, 1.12], 0.012, CHROME);
      for (const x of [-hw * 0.4, hw * 0.4]) bar([x, y + 0.1, 0.014], [x, y + 0.02, 0.86], 0.012, CHROME);
      for (let i = 0; i < 8; i++) bar([-hw * 0.62, y + 0.012, 0.2 + i * 0.13], [hw * 0.62, y + 0.012, 0.2 + i * 0.13], 0.005);
      return;
    }
    if (share < 0.5 && k2 === 'tower') { // closed up like a book, on its wheels
      const H = 1.45;
      for (const y of [-hd + 0.03, -hd + 0.11]) {
        for (const x of [-hw + 0.02, hw - 0.02]) { bar([x, y, 0.05], [x, y, H], 0.013, CHROME); wheel(T, x, y, 0.028, 0.026, 0.02); }
        for (let z = 0.3; z < H; z += 0.14) bar([-hw + 0.02, y, z], [hw - 0.02, y, z], 0.006);
        bar([-hw + 0.02, y, H], [hw - 0.02, y, H], 0.011, CHROME);
      }
      return;
    }
    if (k2 === 'tower') {
      const H = 1.45;
      for (const x of [-hw + 0.02, hw - 0.02]) { for (const s of [-1, 1]) { bar([x, s * (hd - 0.03), 0.05], [x, s * (hd - 0.03), H], 0.013, CHROME); wheel(T, x, s * (hd - 0.03), 0.028, 0.026, 0.02); } bar([x, -hd + 0.03, H], [x, hd - 0.03, H], 0.011, CHROME); }
      for (const z of [0.42, 0.9, 1.38]) { for (let i = 0; i < 6; i++) { const y = -hd + 0.04 + (i * (h - 0.08)) / 5; bar([-hw + 0.02, y, z], [hw - 0.02, y, z], 0.006); } for (const x of [-hw + 0.02, hw - 0.02]) bar([x, -hd + 0.04, z], [x, hd - 0.04, z], 0.01, CHROME); }
      cloth(T, -hw * 0.75, -hw * 0.1, hd - 0.04, 1.38, 0.34, '#7f9aa8');
      cloth(T, hw * 0.05, hw * 0.7, -hd * 0.15, 1.38, 0.3, '#e3d7c3');
      cloth(T, -hw * 0.4, hw * 0.45, hd - 0.04, 0.9, 0.36, '#f4f1ea');
      return;
    }
    if (k2 === 'wall') { // a pulley airer: slats hung on two iron ends from the ceiling
      // the height off the floor is where the slats hang; letting it down or pulling it up moves 30 cm either way
      const hang = k.el.lift > 0 ? 0 : 1.9, z = hang + (0.5 - share) * 0.6, ceiling = (k.tall || 2.44) - (k.el.lift > 0 ? k.el.lift : 0);
      const top = Math.max(z + 0.16, ceiling - 0.03);
      for (let i = 0; i < 5; i++) { const y = -hd + 0.05 + (i * (h - 0.1)) / 4, zz = z + (i === 2 ? 0.09 : i % 2 ? 0.045 : 0); T.skin([-hw, hw].map((x) => [[x, y - 0.02, zz], [x, y + 0.02, zz], [x, y + 0.02, zz + 0.016], [x, y - 0.02, zz + 0.016]]), OAK, { mat: 'grain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] }); }
      for (const x of [-hw + 0.1, hw - 0.1]) {
        T.tube([[x, -hd + 0.03, z - 0.005], [x, -hd * 0.5, z + 0.05], [x, 0, z + 0.12], [x, hd * 0.5, z + 0.05], [x, hd - 0.03, z - 0.005]], 0.008, BLACK, { steps: 20 });
        T.path([[x, 0, z + 0.12], [x, 0, top - 0.03]]);
        wheel(T, x, 0, top, 0.03, 0.016, BLACK); // the pulley stays on the ceiling
      }
      cloth(T, -hw * 0.7, -hw * 0.05, -hd + 0.05, z, 0.45, '#e3d7c3');
      cloth(T, hw * 0.1, hw * 0.75, hd - 0.05, z, 0.4, '#8f9b80');
      return;
    }
    // the winged airer: a flat deck with a wing raised at each end, on crossed legs
    const z = 0.86, mid = hw * 0.55;
    for (let i = 0; i < 7; i++) { const y = -hd + 0.03 + (i * (h - 0.06)) / 6; bar([-mid, y, z], [mid, y, z], 0.005); }
    for (const s of [-1, 1]) {
      bar([s * mid, -hd + 0.03, z], [s * mid, hd - 0.03, z], 0.011);
      bar([s * hw, -hd + 0.03, z + 0.13], [s * hw, hd - 0.03, z + 0.13], 0.011);
      for (const y of [-hd + 0.03, hd - 0.03]) bar([s * mid, y, z], [s * hw, y, z + 0.13], 0.009);
      for (let i = 1; i < 6; i++) { const y = -hd + 0.03 + (i * (h - 0.06)) / 6; bar([s * mid, y, z], [s * hw, y, z + 0.13], 0.005); }
    }
    for (const s of [-1, 1]) {
      const y = s * (hd - 0.035);
      bar([-hw * 0.6, y, 0.015], [mid, y * 0.96, z], 0.012, CHROME);
      bar([hw * 0.6, y * 0.92, 0.015], [-mid, y * 0.9, z], 0.012, CHROME);
    }
    for (const x of [-hw * 0.6, hw * 0.6]) bar([x, -hd + 0.035, 0.014], [x, hd - 0.035, 0.014], 0.012, CHROME);
    cloth(T, -mid * 0.8, -mid * 0.05, hd - 0.03, z, 0.5, '#7f9aa8');
    cloth(T, mid * 0.1, mid * 0.85, -hd * 0.3, z, 0.42, '#e3d7c3');
  }

  /* ---------- shoes ---------- */
  /* One shoe, toe toward +y: a sole and an upper that rises from the toe to an open ankle. */
  function shoe(T, x, y, z, style, c) {
    const len = 0.26, sole = style === 'sneaker' ? PAPER : style === 'boot' ? DARK : '#8a6a4a';
    const tall = { sneaker: [0.075, 0.095, 0.07, 0.05, 0.032], boot: [0.19, 0.2, 0.095, 0.065, 0.045], loafer: [0.055, 0.06, 0.05, 0.04, 0.025] }[style];
    const half = [0.032, 0.044, 0.042, 0.049, 0.036], at = [0, 0.18, 0.5, 0.76, 1];
    const ring = (t, b, lo, hi) => { const yy = y - len / 2 + len * t; return [[x, yy, z + hi], [x + b * 0.75, yy, z + hi * 0.88 + lo * 0.12], [x + b, yy, z + (hi + lo) / 2], [x + b, yy, z + lo], [x, yy, z + lo], [x - b, yy, z + lo], [x - b, yy, z + (hi + lo) / 2], [x - b * 0.75, yy, z + hi * 0.88 + lo * 0.12]]; };
    const ts = [-0.02, ...at, 1.02];
    T.skin(ts.map((t, i) => { const j = Math.max(0, Math.min(4, i - 1)), end = i === 0 || i === ts.length - 1 ? 0.6 : 1; return ring(t, half[j] * end * 1.07, 0, 0.022); }), sole, { inkRows: [], inkCols: [2, 6] });
    T.skin(ts.map((t, i) => { const j = Math.max(0, Math.min(4, i - 1)), end = i === 0 || i === ts.length - 1 ? 0.55 : 1; return ring(Math.max(0.005, Math.min(0.995, t)), half[j] * end, 0.021, 0.021 + (tall[j] - 0.012) * end); }), c, { mat: style === 'sneaker' ? 'weave' : 'leather', inkRows: [] });
    const open = style === 'boot' ? 0.19 : style === 'loafer' ? 0.05 : 0.082;
    T.path(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [x + Math.sin(a) * 0.028, y - len * 0.33 + Math.cos(a) * 0.045, z + open + 0.012]; }));
    if (style === 'sneaker') for (let i = 0; i < 3; i++) T.path([[x - 0.022, y - len * 0.08 + i * 0.028, z + 0.082 - i * 0.007], [x + 0.022, y - len * 0.06 + i * 0.028, z + 0.082 - i * 0.007]]);
    else T.path([[x - 0.03, y + len * 0.02, z + tall[2] + 0.008], [x, y + len * 0.05, z + tall[2] + 0.012], [x + 0.03, y + len * 0.02, z + tall[2] + 0.008]]);
  }
  const PAIRS = [['sneaker', '#e9e6df'], ['loafer', '#6b4430'], ['boot', '#8a5a3a'], ['sneaker', '#4a5a6a'], ['loafer', '#2b2a29'], ['boot', '#2f2c29'], ['sneaker', '#a5533a']];
  function pairs(T, x0, x1, y, z, first, boots = true) {
    const n = Math.max(1, Math.floor((x1 - x0) / 0.25)), each = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      let [style, c] = PAIRS[(i + first) % PAIRS.length];
      if (!boots && style === 'boot') style = 'sneaker';
      for (const dx of [-0.052, 0.052]) shoe(T, x0 + each * (i + 0.5) + dx, y, z, style, c);
    }
  }
  function shoerack(k) {
    const { hw, hd, w, h, box } = k, T = tools(k), k2 = kind(k, 'wood');
    if (k2 === 'metal') { // tubes and end frames, three tiers
      for (const x of [-hw + 0.012, hw - 0.012]) {
        for (const y of [-hd + 0.03, hd - 0.03]) T.tube([[x, y, 0], [x, y, 0.62]], 0.011, BLACK, { steps: 2 });
        T.tube([[x, -hd + 0.03, 0.62], [x, hd - 0.03, 0.62]], 0.011, BLACK, { steps: 2 });
      }
      for (const [i, z] of [0.05, 0.3, 0.55].entries()) {
        for (const y of [-hd + 0.04, -h * 0.12, h * 0.12, hd - 0.04]) T.tube([[-hw + 0.012, y, z], [hw - 0.012, y, z]], 0.007, BLACK, { steps: 2 });
        pairs(T, -hw + 0.03, hw - 0.03, 0, z + 0.008, i * 2, i === 2);
      }
      return;
    }
    if (k2 === 'cabinet') { // a slim cabinet with two tip-out fronts, one open
      box(-hw, -hd, w, h - 0.03, 0.08, 0.98, SHELL);
      box(-hw - 0.012, -hd, w + 0.024, h - 0.005, 0.98, 1.01, OAK);
      for (const x of [-hw + 0.03, hw - 0.07]) for (const y of [-hd + 0.02, hd - 0.08]) box(x, y, 0.04, 0.04, 0, 0.08, OAK);
      box(-hw + 0.012, hd - 0.03, w - 0.024, 0.018, 0.55, 0.96, SHELL);
      T.tube([[-0.09, hd - 0.004, 0.91], [0.09, hd - 0.004, 0.91]], 0.008, '#b89a62', { steps: 2 });
      T.skin([[hd - 0.03, 0.1], [hd + 0.13, 0.47]].map(([y, z]) => [[-hw + 0.012, y, z], [hw - 0.012, y, z], [hw - 0.012, y - 0.018, z + 0.008], [-hw + 0.012, y - 0.018, z + 0.008]]), SHELL, { inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
      T.tube([[-0.09, hd + 0.13, 0.44], [0.09, hd + 0.13, 0.44]], 0.008, '#b89a62', { steps: 2 });
      pairs(T, -hw + 0.04, hw - 0.04, hd - 0.005, 0.22, 1, false);
      T.lathe([[0.05, 1.01], [0.07, 1.035], [0.062, 1.045]], '#cdbda0', { cx: hw * 0.55, cy: -0.02, sides: 24, mat: 'gloss', inkRows: [2] });
      return;
    }
    const bench = k2 === 'bench';
    for (const x of [-hw, hw - 0.028]) box(x, -hd, 0.028, h, 0, bench ? 0.44 : 0.56, OAK);
    for (const [row, z] of (bench ? [0.07, 0.24] : [0.06, 0.29, 0.52]).entries()) {
      for (let i = 0; i < 4; i++) box(-hw + 0.028, -hd + 0.02 + (i * (h - 0.075)) / 3, w - 0.056, 0.035, z, z + 0.018, OAK);
      if (bench || row < 2) pairs(T, -hw + 0.04, hw - 0.04, 0, z + 0.018, row * 3, false);
      else pairs(T, -hw + 0.04, hw - 0.04, 0, z + 0.018, row * 3, true);
    }
    if (bench) {
      box(-hw, -hd, w, h, 0.44, 0.47, OAK);
      T.cushion([0, 0, 0.505], [hw - 0.02, hd - 0.012, 0.04], '#d8cebd', { boxy: 0.3, edge: 0.5, crease: 0.02, around: 32, rings: 8, mat: 'weave' });
    }
  }

  /* ---------- vacuums ---------- */
  /* Usual sizes: a cordless stick about 50 in tall and 10 in wide, a ball upright about 42 in tall, 13 wide. */
  const FINISHES = { gold: ['#c9a23f', '#8f9296'], purple: ['#7a4f96', '#8f9296'], red: ['#b23a4e', '#77797c'], blue: ['#3f6f9e', '#8f9296'], nickel: ['#b9bdc1', '#6f7276'] };
  const finish = (el, usual) => FINISHES[(el.unit || {}).colour] || FINISHES[usual];
  const CLEAR = '#cfe4ea';
  /* A frame along which the hand unit is built: from `P`, `s` runs along `a`, `v` toward `b` (where the grip is). */
  const frame = (P, a, b) => (u, v, s) => [P[0] + u, P[1] + a[1] * s + b[1] * v, P[2] + a[2] * s + b[2] * v];
  const circle = (at, r, s, n = 28, v = 0) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return at(Math.cos(t) * r, v + Math.sin(t) * r, s); });
  const turn = (T, at, rows, c, o = {}) => T.skin(rows.map(([s, r]) => circle(at, r, s)), c, { mat: 'gloss', inkRows: [0, rows.length - 1], ...o });

  /* The hand unit: wand socket, clear bin, ring of cyclones, motor, filter, pistol grip, battery and screen. */
  function handUnit(T, at, [accent, body]) {
    turn(T, at, [[0, 0.028], [0.005, 0.038], [0.06, 0.04]], body);
    turn(T, at, [[0.02, 0.0415], [0.038, 0.0415]], '#b23a4e'); // the release
    turn(T, at, [[0.075, 0.015], [0.09, 0.03], [0.2, 0.033], [0.215, 0.018]], '#8d9094'); // the shroud seen through the bin
    for (let s = 0.1; s < 0.2; s += 0.018) T.path([...circle(at, 0.0345, s, 20), circle(at, 0.0345, s, 20)[0]]);
    turn(T, at, [[0.058, 0.05], [0.066, 0.055], [0.22, 0.055]], CLEAR, { alpha: 0.32, caps: false });
    turn(T, at, [[0.058, 0.056], [0.07, 0.056]], DARK);
    turn(T, at, [[0.218, 0.06], [0.228, 0.063], [0.245, 0.06]], body);
    for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU, cone = (r, s) => [Math.cos(t) * r, Math.sin(t) * r, s]; const [a, b] = [cone(0.043, 0.245), cone(0.038, 0.292)]; T.tube([at(...a), at(...b)], (k) => 0.017 - k * 0.008, accent, { sides: 10, steps: 3 }); }
    turn(T, at, [[0.29, 0.05], [0.3, 0.056], [0.35, 0.056], [0.36, 0.048]], body);
    for (let i = 0; i < 14; i++) { const t = (i / 14) * TAU; T.path([at(Math.cos(t) * 0.0565, Math.sin(t) * 0.0565, 0.308), at(Math.cos(t) * 0.0565, Math.sin(t) * 0.0565, 0.342)]); }
    turn(T, at, [[0.36, 0.048], [0.405, 0.046], [0.415, 0.035]], accent);
    for (const s of [0.374, 0.388]) T.path([...circle(at, 0.0478, s), circle(at, 0.0478, s)[0]]);
    // the screen, on the back above the grip
    turn(T, (u, v, s) => at(u, 0.052 + s, 0.33 + v), [[0, 0.03], [0.01, 0.028]], DARK);
    turn(T, (u, v, s) => at(u, 0.063 + s, 0.33 + v), [[0, 0.022], [0.002, 0.021]], '#3d7f96', { inkRows: [] });
    // the grip and its trigger, and the battery under it
    T.tube([at(0, 0.05, 0.3), at(0, 0.11, 0.292), at(0, 0.132, 0.25), at(0, 0.122, 0.19), at(0, 0.112, 0.14)], 0.019, DARK, { sides: 14, steps: 24 });
    T.tube([at(0, 0.088, 0.268), at(0, 0.096, 0.23), at(0, 0.082, 0.212)], 0.008, '#b23a4e', { sides: 8, steps: 10 });
    const pack = (s, hx, v0, v1) => [at(-hx, v0, s), at(hx, v0, s), at(hx, v1, s), at(-hx, v1, s)];
    T.skin([pack(0.062, 0.028, 0.08, 0.128), pack(0.072, 0.036, 0.072, 0.14), pack(0.14, 0.036, 0.072, 0.14), pack(0.152, 0.028, 0.08, 0.128)], body, { mat: 'gloss', inkRows: [1, 2], inkCols: [0, 1, 2, 3] });
    T.tube([at(0, 0.035, 0.09), at(0, 0.078, 0.1)], 0.018, DARK, { sides: 10, steps: 2 });
  }
  /* The motorised floor head, facing +y: a soft roller under a clear hood, and two small wheels. */
  function head(T, x, y, wide, [accent, body]) {
    const hx = wide / 2;
    moulded(T, x, y - 0.055, y + 0.005, hx * 0.92, 0.012, 0.05, body, 0.02);
    for (let i = 0; i < 12; i++) { const a = x - hx * 0.86 + (i * hx * 1.72) / 12, b = a + (hx * 1.72) / 12; T.tube([[a, y + 0.022, 0.03], [b, y + 0.022, 0.03]], 0.024, ['#d9772f', '#e8b23c', '#b23a4e', '#e8b23c'][i % 4], { sides: 18, steps: 2, dome: false, mat: 'weave' }); }
    T.skin([0.05, 0.3, 0.5, 0.7, 0.95].map((k) => { const t = k * Math.PI, yy = y + 0.022 - Math.cos(t) * 0.03, zz = 0.03 + Math.sin(t) * 0.03; return [[x - hx * 0.9, yy, zz], [x + hx * 0.9, yy, zz], [x + hx * 0.9, yy, zz + 0.002], [x - hx * 0.9, yy, zz + 0.002]]; }), CLEAR, { alpha: 0.35, inkRows: [0, 4], inkCols: [0, 1], mat: 'gloss' });
    for (const s of [-1, 1]) {
      moulded(T, x + s * (hx - 0.01), y - 0.04, y + 0.052, 0.01, 0.006, 0.06, accent, 0.008);
      wheel(T, x + s * hx * 0.62, y - 0.052, 0.018, 0.018, 0.022);
    }
    T.tube([[x, y - 0.035, 0.05], [x, y - 0.05, 0.085], [x, y - 0.045, 0.12]], 0.022, body, { sides: 14, steps: 10 }); // the swivel neck
  }
  /* A cordless stick standing upright on its head, the grip toward -y. `y` is where the unit's axis stands. */
  function stick(T, x, y, colours) {
    const [accent] = colours;
    head(T, x, y + 0.075, 0.25, colours);
    T.tube([[x, y + 0.028, 0.115], [x, y, 0.79]], 0.0165, accent, { sides: 18, steps: 2, dome: false });
    for (const [z, k] of [[0.12, 0.028 - 0.0002], [0.76, 0.002]]) T.tube([[x, y + k, z], [x, y + k - 0.001, z + 0.05]], 0.022, DARK, { sides: 14, steps: 2, dome: false });
    handUnit(T, frame([x, y, 0.8], [0, 0, 1], [0, -1, 0]), colours);
  }
  /* The extra tools: a crevice nozzle, a brush and a small motorised head, hanging nozzle down. */
  function crevice(T, x, y, z) {
    T.tube([[x, y, z], [x, y, z - 0.06]], 0.019, DARK, { sides: 12, steps: 2 });
    T.tube([[x, y, z - 0.06], [x, y, z - 0.2]], (k) => 0.018 - k * 0.008, '#77797c', { sides: 12, steps: 6, squash: 0.55 });
  }
  function brush(T, x, y, z) {
    T.tube([[x, y, z], [x, y, z - 0.08]], 0.019, DARK, { sides: 12, steps: 2 });
    moulded(T, x, y - 0.022, y + 0.022, 0.03, z - 0.11, z - 0.078, '#77797c', 0.016);
    for (let i = -3; i <= 3; i++) for (const dy of [-0.012, 0, 0.012]) T.tube([[x + i * 0.008, y + dy, z - 0.11], [x + i * 0.011, y + dy * 1.4, z - 0.14]], 0.0022, DARK, { sides: 5, steps: 2 });
  }
  function miniHead(T, x, y, z, [accent, body]) {
    T.tube([[x, y, z], [x, y, z - 0.05]], 0.019, body, { sides: 12, steps: 2 });
    moulded(T, x, y - 0.028, y + 0.028, 0.055, z - 0.095, z - 0.05, body, 0.024);
    T.tube([[x - 0.045, y + 0.022, z - 0.085], [x + 0.045, y + 0.022, z - 0.085]], 0.016, accent, { sides: 12, steps: 2, mat: 'weave' });
  }
  /* Hung on a dock fixed to the wall at `back`: the plate, its cradle, the charging lead and two tools. */
  function hung(T, x, back, colours, tools = true) {
    const y = back + 0.15;
    moulded(T, x, back, back + 0.016, 0.055, 0.8, 1.17, '#77797c', 0.006);
    for (const z of [0.83, 1.14]) T.tube([[x, back + 0.016, z], [x, back + 0.019, z]], 0.007, CHROME, { sides: 10, steps: 2 }); // its screws
    moulded(T, x, back + 0.012, back + 0.055, 0.036, 0.842, 0.858, DARK, 0.01); // the shelf under the battery
    stick(T, x, y, colours);
    T.tube([[x, back + 0.03, 0.84], [x + 0.01, back + 0.012, 0.66], [x + 0.06, back + 0.012, 0.48], [x + 0.07, back + 0.01, 0.34]], 0.004, DARK, { sides: 6, steps: 24 });
    moulded(T, x + 0.07, back, back + 0.03, 0.022, 0.28, 0.34, SHELL, 0.006); // the plug
    if (tools) {
      for (const s of [-1, 1]) moulded(T, x + s * 0.085, back, back + 0.05, 0.028, 1.0, 1.018, '#77797c', 0.008);
      T.tube([[x - 0.06, back + 0.006, 1.01], [x + 0.06, back + 0.006, 1.01]], 0.006, '#77797c', { sides: 8, steps: 2 });
      crevice(T, x - 0.095, back + 0.045, 1.05); brush(T, x + 0.095, back + 0.045, 1.05);
    }
  }

  function upright(k) {
    const { hw, hd, el } = k, T = tools(k), [accent, body] = finish(el, 'purple');
    const hx = Math.min(hw, 0.165);
    // the wide head in front
    moulded(T, 0, hd - 0.15, hd - 0.01, hx, 0.012, 0.072, body, 0.045);
    moulded(T, 0, hd - 0.085, hd - 0.02, hx * 0.82, 0.062, 0.084, accent, 0.03);
    moulded(T, 0, hd - 0.07, hd - 0.035, hx * 0.62, 0.084, 0.09, CLEAR, 0.014);
    for (let x = -hx * 0.55; x <= hx * 0.56; x += hx * 0.11) T.path([[x, hd - 0.064, 0.091], [x + 0.012, hd - 0.042, 0.091]]);
    // the ball it turns on
    const R = 0.115, by = -hd + 0.14, ball = (x, r) => Array.from({ length: 30 }, (_, i) => { const t = (i / 30) * TAU; return [x, by + Math.cos(t) * r, R + 0.008 + Math.sin(t) * r]; });
    T.skin([-0.105, -0.09, -0.055, 0, 0.055, 0.09, 0.105].map((x) => ball(x, Math.sqrt(R * R - x * x * 0.72))), body, { mat: 'gloss', inkRows: [0, 6] });
    for (const s of [-1, 1]) {
      T.tube([[s * 0.104, by, R + 0.008], [s * 0.118, by, R + 0.008]], 0.062, accent, { sides: 28, steps: 2, dome: false });
      T.tube([[s * 0.118, by, R + 0.008], [s * 0.126, by, R + 0.008]], 0.028, DARK, { sides: 20, steps: 2 });
      T.tube([[s * 0.09, by + 0.02, 0.09], [s * 0.1, hd - 0.13, 0.045]], 0.017, DARK, { sides: 10, steps: 3 }); // the yoke to the head
    }
    // the clear bin, the cyclones over it, and the spine behind
    const cy = by + 0.045, at = (u, v, s) => [u, cy + v, s];
    turn(T, at, [[0.23, 0.062], [0.25, 0.074], [0.275, 0.06]], DARK);
    turn(T, at, [[0.29, 0.022], [0.32, 0.045], [0.52, 0.048], [0.545, 0.028]], '#8d9094');
    for (let z = 0.34; z < 0.52; z += 0.022) T.path([...circle(at, 0.0495, z, 22), circle(at, 0.0495, z, 22)[0]]);
    turn(T, at, [[0.275, 0.078], [0.29, 0.083], [0.56, 0.083]], CLEAR, { alpha: 0.3, caps: false });
    turn(T, at, [[0.555, 0.086], [0.578, 0.088], [0.59, 0.08]], body);
    for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU; T.tube([[Math.cos(t) * 0.062, cy + Math.sin(t) * 0.062, 0.59], [Math.cos(t) * 0.05, cy + Math.sin(t) * 0.05, 0.665]], (q) => 0.022 - q * 0.011, accent, { sides: 12, steps: 4 }); }
    turn(T, at, [[0.59, 0.042], [0.66, 0.042], [0.685, 0.03]], body);
    turn(T, at, [[0.685, 0.02], [0.7, 0.018]], '#b23a4e');
    moulded(T, 0, by - 0.085, by - 0.035, 0.05, 0.17, 0.74, body, 0.02, 0.02);
    // the wand and its handle
    T.tube([[0, by - 0.06, 0.74], [0, by - 0.065, 0.95]], 0.019, accent, { sides: 16, steps: 2, dome: false });
    T.tube([[0, by - 0.065, 0.94], [0, by - 0.07, 0.99], [0, by - 0.03, 1.05], [0, by + 0.02, 1.045], [0, by + 0.03, 1.01]], 0.019, DARK, { sides: 14, steps: 26 });
    T.tube([[0, by - 0.064, 0.93], [0, by - 0.066, 0.955]], 0.027, body, { sides: 16, steps: 2 });
    T.tube([[0.02, by + 0.01, 0.09], [0.12, by - 0.06, 0.24], [0.11, by - 0.075, 0.55], [0.035, by - 0.075, 0.76]], 0.022, DARK, { sides: 12, steps: 44 }); // the hose
    for (let i = 1; i < 16; i++) { const z = 0.24 + i * 0.02; T.path(Array.from({ length: 13 }, (_, a) => [0.115 - Math.max(0, z - 0.45) * 0.1 + Math.cos((a / 12) * TAU) * 0.024, by - 0.067 + Math.sin((a / 12) * TAU) * 0.024, z])); }
    for (const z of [0.45, 0.68]) T.tube([[-0.02, by - 0.085, z], [-0.09, by - 0.095, z], [-0.09, by - 0.095, z + (z > 0.5 ? -0.03 : 0.03)]], 0.008, DARK, { sides: 8, steps: 10 }); // the cord hooks
    for (let i = 0; i < 4; i++) T.tube([[-0.035 - i * 0.012, by - 0.098, 0.45], [-0.055 - i * 0.012, by - 0.104, 0.565], [-0.035 - i * 0.012, by - 0.098, 0.68]], 0.0042, '#5b5d60', { sides: 6, steps: 16 });
  }

  function canister(k) {
    const { hw, hd, el } = k, T = tools(k), [accent, body] = finish(el, 'red');
    const cx = -hw * 0.35, cy = -0.04;
    for (const s of [-1, 1]) { // two big wheels the body sits between
      T.tube([[cx + s * 0.11, cy - 0.05, 0.13], [cx + s * 0.15, cy - 0.05, 0.13]], 0.13, DARK, { sides: 36, steps: 2, dome: false });
      T.tube([[cx + s * 0.15, cy - 0.05, 0.13], [cx + s * 0.162, cy - 0.05, 0.13]], 0.08, accent, { sides: 30, steps: 2, dome: false });
      T.tube([[cx + s * 0.162, cy - 0.05, 0.13], [cx + s * 0.168, cy - 0.05, 0.13]], 0.03, CHROME, { sides: 18, steps: 2 });
    }
    moulded(T, cx, cy - 0.16, cy + 0.14, 0.105, 0.05, 0.17, body, 0.08, 0.035);
    wheel(T, cx, cy + 0.12, 0.03, 0.028, 0.024);
    const at = (u, v, s) => [cx + u, cy + 0.01 + v, s];
    turn(T, at, [[0.17, 0.07], [0.19, 0.078]], DARK);
    turn(T, at, [[0.19, 0.03], [0.21, 0.042], [0.3, 0.042]], '#8d9094');
    turn(T, at, [[0.19, 0.078], [0.31, 0.078]], CLEAR, { alpha: 0.3, caps: false });
    turn(T, at, [[0.31, 0.082], [0.33, 0.08]], body);
    for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU; T.tube([at(Math.cos(t) * 0.056, Math.sin(t) * 0.056, 0.33), at(Math.cos(t) * 0.044, Math.sin(t) * 0.044, 0.39)], (q) => 0.02 - q * 0.01, accent, { sides: 10, steps: 3 }); }
    turn(T, at, [[0.33, 0.036], [0.39, 0.036], [0.41, 0.022]], body);
    T.tube([[cx - 0.06, cy - 0.11, 0.2], [cx, cy - 0.15, 0.3], [cx + 0.06, cy - 0.11, 0.2]], 0.013, DARK, { sides: 10, steps: 16 }); // carrying handle
    const hose = [[cx, cy + 0.15, 0.13], [cx + hw * 0.25, cy + 0.34, 0.07], [hw * 0.3, hd - 0.05, 0.3], [hw * 0.55, 0.04, 0.66], [hw * 0.5, -0.05, 0.86]];
    T.tube(hose, 0.022, DARK, { steps: 60, sides: 12 });
    for (let i = 1; i < 44; i++) { const t = i / 44, j = Math.min(3, Math.floor(t * 4)), u = t * 4 - j, p = hose[j].map((v, n) => v + (hose[j + 1][n] - v) * u); T.path(Array.from({ length: 9 }, (_, a) => [p[0] + Math.cos((a / 8) * TAU) * 0.0245, p[1], p[2] + Math.sin((a / 8) * TAU) * 0.0245])); }
    T.tube([[hw * 0.5, -0.05, 0.86], [hw * 0.53, -0.02, 0.93], [hw * 0.55, 0.05, 0.9], [hw * 0.55, 0.06, 0.82]], 0.02, DARK, { steps: 20, sides: 12 });
    T.tube([[hw * 0.55, 0.06, 0.82], [hw * 0.55, hd - 0.11, 0.09]], 0.0165, accent, { steps: 2, sides: 16 });
    head(T, hw * 0.55, hd - 0.07, 0.27, [accent, body]);
  }

  function shopvac(k) {
    const { hw, hd } = k, T = tools(k), r = Math.min(hw, hd) * 0.82;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; wheel(T, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, 0.032, 0.03, 0.024); }
    T.lathe([[r * 0.8, 0.06], [r * 0.95, 0.08], [r, 0.12], [r, 0.42], [r * 0.96, 0.45]], '#c9c5bb', { sides: 40, mat: 'metal', inkRows: [1, 3] });
    for (const z of [0.16, 0.38]) T.lathe([[r * 1.012, z], [r * 1.012, z + 0.014]], '#b4b0a6', { sides: 40, mat: 'metal', inkRows: [0, 1], caps: false });
    T.lathe([[r * 1.03, 0.45], [r * 1.04, 0.5], [r * 0.8, 0.53], [r * 0.6, 0.56], [r * 0.55, 0.66], [r * 0.3, 0.7]], '#d2a13c', { sides: 40, mat: 'gloss', inkRows: [0, 1, 3, 4] });
    T.tube([[-r * 0.5, 0, 0.67], [-r * 0.4, 0, 0.77], [r * 0.4, 0, 0.77], [r * 0.5, 0, 0.67]], 0.016, BLACK, { steps: 22 });
    for (const s of [-1, 1]) moulded(T, s * r * 0.98, -0.03, 0.03, 0.025, 0.4, 0.49, BLACK, 0.01); // the clamps
    moulded(T, 0, r * 0.5, r * 0.62, 0.03, 0.56, 0.6, BLACK, 0.008); // the switch
    moulded(T, -r * 0.1, r * 0.97, r * 1.012, r * 0.35, 0.22, 0.31, BLACK, 0.004); // its label
    T.tube([[r * 0.3, r * 0.95, 0.14], [r * 0.85, r * 0.85, 0.1], [r * 1.1, r * 0.4, 0.3], [r * 0.95, r * 0.05, 0.62]], 0.03, DARK, { steps: 44 });
    for (let i = 1; i < 20; i++) { const t = i / 20; const z = 0.3 + 0.32 * t, x = r * (1.1 - 0.15 * t), y = r * (0.4 - 0.35 * t); T.path(Array.from({ length: 11 }, (_, a) => [x + Math.cos((a / 10) * TAU) * 0.033, y + Math.sin((a / 10) * TAU) * 0.033, z])); }
    T.tube([[r * 0.95, r * 0.05, 0.62], [r * 0.85, -r * 0.1, 0.74]], 0.034, BLACK, { steps: 2 });
    T.tube([[-r * 1.04, 0, 0.5], [-r * 1.08, 0, 0.14]], 0.02, BLACK, { steps: 2 });
    moulded(T, -r * 1.08, -0.07, 0.07, 0.018, 0.1, 0.14, BLACK, 0.008); // the floor tool clipped on
  }

  function vacuum(k) {
    const { hw, hd, el } = k, T = tools(k), k2 = kind(k, 'upright');
    if (k2 === 'stick') return stick(T, 0, -hd + 0.14, finish(el, 'gold'));
    if (k2 === 'walldock') return hung(T, 0, -hd, finish(el, 'gold'));
    if (k2 === 'stand') { // a weighted base and pole, with arms for the tools
      const colours = finish(el, 'purple'), back = -hd + 0.035;
      moulded(T, 0, -hd, hd, hw, 0, 0.012, '#77797c', 0.05);
      T.tube([[0, back, 0.012], [0, back, 1.1]], 0.016, CHROME, { steps: 2, sides: 16 });
      moulded(T, 0, back, back + 0.06, 0.03, 0.842, 0.858, DARK, 0.01);
      moulded(T, 0, back - 0.015, back + 0.02, 0.035, 0.85, 1.12, '#77797c', 0.012);
      stick(T, 0, back + 0.14, colours);
      T.tube([[-0.11, back, 0.72], [0.11, back, 0.72]], 0.009, CHROME, { steps: 2, sides: 10 });
      T.tube([[-0.11, back, 0.45], [0.11, back, 0.45]], 0.009, CHROME, { steps: 2, sides: 10 });
      crevice(T, -0.105, back + 0.01, 0.76); brush(T, 0.105, back + 0.01, 0.76); miniHead(T, -0.085, back + 0.02, 0.49, colours);
      return;
    }
    if (k2 === 'handheld') { // the hand unit alone on a wall bracket, the battery to the floor
      const colours = finish(el, 'red'), back = -hd;
      moulded(T, 0, back, back + 0.015, 0.05, 0, 0.22, '#77797c', 0.006);
      moulded(T, 0, back + 0.012, back + 0.12, 0.028, 0.1, 0.122, DARK, 0.008);
      const front = back + 0.45, at = frame([0, front, 0.19], [0, -1, 0], [0, 0, -1]);
      handUnit(T, at, colours);
      T.tube([[0, front - 0.005, 0.19], [0, front + 0.06, 0.19]], (q) => 0.022 - q * 0.01, '#77797c', { sides: 12, steps: 4, squash: 0.55 });
      return;
    }
    if (k2 === 'canister') return canister(k);
    if (k2 === 'shop') return shopvac(k);
    return upright(k);
  }
  function robovac(k) {
    const { hd, el } = k, T = tools(k), docked = (el.unit || {}).dock;
    const r = Math.min(k.hw, docked ? k.hw : k.hd) * 0.96, cy = docked ? hd - r - 0.005 : 0;
    if (docked) { // the tower it empties into, and the ramp it drives up
      const back = -hd, front = back + 0.17;
      moulded(T, 0, back, front, k.hw * 0.86, 0.012, 0.3, '#e9e7e1', 0.04);
      moulded(T, 0, back + 0.008, front - 0.008, k.hw * 0.8, 0.3, 0.41, CLEAR, 0.035);
      moulded(T, 0, back + 0.03, front - 0.03, k.hw * 0.45, 0.31, 0.38, '#8d8a84', 0.02); // what it has collected
      moulded(T, 0, back, front, k.hw * 0.86, 0.41, 0.44, DARK, 0.04);
      moulded(T, 0, front - 0.004, front + 0.004, k.hw * 0.62, 0.03, 0.11, DARK, 0.002);
      moulded(T, 0, front, front + 0.14, k.hw * 0.86, 0, 0.012, '#d9d7d0', 0.03);
      for (const x of [-0.04, 0.04]) moulded(T, x, front + 0.004, front + 0.03, 0.01, 0.014, 0.024, CHROME, 0.003);
    }
    const c = docked ? '#e9e7e1' : '#3f4142', top = docked ? DARK : '#55585a';
    T.lathe([[r * 0.9, 0.014], [r, 0.024], [r, 0.075], [r * 0.95, 0.088], [r * 0.82, 0.092]], c, { cy, sides: 48, mat: 'gloss', inkRows: [1, 2, 3] });
    T.lathe([[r * 0.78, 0.091], [r * 0.5, 0.094], [0.002, 0.094]], top, { cy, sides: 48, mat: 'gloss', inkRows: [0], caps: false });
    disc(T, 0, cy - r * 0.35, 0.093, 0.114, r * 0.2, DARK, 28); // the laser turret
    disc(T, 0, cy - r * 0.35, 0.114, 0.119, r * 0.16, CHROME, 28);
    for (const x of [-0.035, 0, 0.035]) disc(T, x, cy + r * 0.42, 0.093, 0.099, r * 0.075, SHELL, 16);
    T.path(Array.from({ length: 33 }, (_, i) => { const a = Math.PI * (0.05 + (0.9 * i) / 32); return [Math.cos(a) * r * 1.012, cy + Math.sin(a) * r * 1.012, 0.052]; })); // the bumper
    T.tube([[-0.03, cy + r * 0.985, 0.06], [0.03, cy + r * 0.985, 0.06]], 0.011, DARK, { steps: 2, sides: 10 }); // the camera
    for (const s of docked ? [-1] : [1]) { // the side brush
      const x = s * r * 0.72, y = cy + r * 0.62;
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; T.tube([[x, y, 0.014], [x + Math.cos(a) * 0.055, y + Math.sin(a) * 0.055, 0.006]], 0.0028, DARK, { sides: 5, steps: 2 }); }
    }
  }

  /* ---------- the step ladder, the high chair and the things to exercise on ---------- */
  const bar = (T, a, b, r, c, sides = 10) => T.tube([a, b], r, c, { steps: 2, sides });
  const slab = (T, cx, y0, y1, hx, z0, z1, c, r = 0.02) => moulded(T, cx, y0, y1, hx, z0, z1, c, r, Math.min(0.008, (z1 - z0) / 3));
  function stepladder(k) {
    const { hw, hd, h } = k, T = tools(k), wood = kind(k, 'aluminium') === 'wood', c = wood ? OAK : CHROME, tread = wood ? OAK : '#8c9296';
    const steps = wood ? 4 : 3, step = 0.23, top = steps * step + 0.02, front = hd - 0.04, back = -hd + 0.04, crest = -h * 0.16;
    for (const s of [-1, 1]) {
      bar(T, [s * hw * 0.92, front, 0.02], [s * hw * 0.66, crest + 0.03, top], wood ? 0.024 : 0.016, c);
      bar(T, [s * hw * 0.88, back, 0.02], [s * hw * 0.62, crest - 0.03, top], wood ? 0.02 : 0.014, c);
      for (const [y, x] of [[front, 0.92], [back, 0.88]]) bar(T, [s * hw * x, y, 0], [s * hw * x, y, 0.035], 0.024, DARK);
      bar(T, [s * hw * 0.82, front + (crest + 0.03 - front) * 0.42, top * 0.42], [s * hw * 0.78, back + (crest - 0.03 - back) * 0.42, top * 0.42], 0.006, GREY); // the spreader
      if (!wood) T.tube([[s * hw * 0.66, crest + 0.03, top], [s * hw * 0.64, crest - 0.01, top + 0.3], [s * hw * 0.6, crest - 0.02, top + 0.36]], 0.015, c, { steps: 10 });
    }
    if (!wood) bar(T, [-hw * 0.6, crest - 0.02, top + 0.36], [hw * 0.6, crest - 0.02, top + 0.36], 0.022, DARK);
    for (let i = 1; i < steps; i++) {
      const t = (i * step) / top, y = front + (crest + 0.03 - front) * t, x = hw * (0.92 - 0.26 * t);
      slab(T, 0, y - 0.07, y + 0.045, x, i * step - 0.022, i * step, tread, 0.01);
      for (let g = -0.04; g <= 0.02; g += 0.03) T.path([[-x + 0.02, y + g, i * step + 0.001], [x - 0.02, y + g, i * step + 0.001]]); // the grip ridges
    }
    slab(T, 0, crest - 0.1, crest + 0.1, hw * 0.72, top - 0.02, top + 0.018, wood ? OAK : DARK, 0.03);
  }
  function highchair(k) {
    const { hw, hd } = k, T = tools(k), seat = 0.52, white = '#efece5';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) bar(T, [sx * hw * 0.82, sy * hd * 0.8, 0], [sx * 0.15, sy * 0.13 - 0.02, seat], 0.02, OAK);
    for (const sx of [-1, 1]) bar(T, [sx * hw * 0.6, -hd * 0.55, 0.19], [sx * hw * 0.6, hd * 0.55, 0.19], 0.012, OAK);
    slab(T, 0, hd * 0.3, hd * 0.55, hw * 0.55, 0.22, 0.245, OAK, 0.02); // the footrest
    slab(T, 0, -0.18, 0.15, 0.17, seat, seat + 0.035, white, 0.07);
    T.cushion([0, 0, seat + 0.052], [0.14, 0.135, 0.022], '#c9d2c3', { boxy: 0.35, edge: 0.5, around: 28, rings: 10, mat: 'weave' });
    // a moulded back that wraps round into the arms
    const wrap = (z, r, y) => Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (1.02 - (1.04 * i) / 16); return [Math.cos(a) * r, y - Math.sin(a) * r * 0.62, z]; });
    T.skin([[...wrap(seat + 0.03, 0.17, -0.07), ...wrap(seat + 0.03, 0.148, -0.06).reverse()], [...wrap(seat + 0.2, 0.175, -0.08), ...wrap(seat + 0.2, 0.152, -0.072).reverse()]], white, { mat: 'gloss', inkRows: [0, 1], inkCols: [0, 16, 17, 33] });
    T.tube([...wrap(seat + 0.3, 0.14, -0.14).slice(3, 14)], 0.045, white, { steps: 22, sides: 12, squash: 0.45 });
    for (const s of [-0.07, 0.07]) bar(T, [s, -0.2, seat + 0.18], [s, -0.22, seat + 0.29], 0.016, white);
    slab(T, 0, 0.05, hd * 0.82, hw * 0.7, seat + 0.2, seat + 0.225, white, 0.09); // the tray
    T.path([[-hw * 0.56, 0.09, seat + 0.227], [hw * 0.56, 0.09, seat + 0.227], [hw * 0.56, hd * 0.74, seat + 0.227], [-hw * 0.56, hd * 0.74, seat + 0.227], [-hw * 0.56, 0.09, seat + 0.227]]);
    for (const s of [-1, 1]) bar(T, [s * 0.16, 0.06, seat + 0.03], [s * 0.17, 0.09, seat + 0.2], 0.012, white);
    bar(T, [0, 0.12, seat + 0.03], [0, 0.13, seat + 0.2], 0.018, white);
    T.lathe([[0.03, seat + 0.226], [0.055, seat + 0.25], [0.058, seat + 0.262]], '#d9914f', { cx: 0.08, cy: 0.17, sides: 20, mat: 'gloss', inkRows: [2] });
  }
  function treadmill(k) {
    const { hw, hd, w, h, box } = k, T = tools(k), dark = '#2c2c2d';
    for (const s of [-1, 1]) slab(T, s * (hw - 0.055), -hd + 0.14, hd, 0.055, 0.04, 0.16, '#55585b', 0.03); // the side rails
    box(-hw + 0.1, -hd + 0.2, w - 0.2, h - 0.28, 0.07, 0.145, dark);
    for (let y = -hd + 0.3; y < hd - 0.14; y += 0.11) T.path([[-hw + 0.11, y, 0.147], [hw - 0.11, y, 0.147]]);
    bar(T, [-hw + 0.1, hd - 0.08, 0.108], [hw - 0.1, hd - 0.08, 0.108], 0.036, GREY, 16);
    slab(T, 0, -hd, -hd + 0.26, hw, 0.02, 0.24, '#3b3d40', 0.08); // the motor hood
    for (const s of [-1, 1]) {
      for (const y of [-hd + 0.05, hd - 0.05]) slab(T, s * (hw - 0.06), y - 0.04, y + 0.04, 0.035, 0, 0.04, dark, 0.015);
      T.tube([[s * (hw - 0.05), -hd + 0.2, 0.14], [s * (hw - 0.05), -hd + 0.1, 1.05], [s * (hw - 0.05), -hd + 0.12, 1.22]], 0.035, '#8c9195', { steps: 22, squash: 1.4 });
      T.tube([[s * (hw - 0.05), -hd + 0.12, 1.03], [s * (hw - 0.06), -hd + 0.42, 0.99], [s * (hw - 0.07), -hd + 0.52, 0.93]], 0.026, dark, { steps: 16 });
    }
    bar(T, [-hw + 0.05, -hd + 0.12, 1.08], [hw - 0.05, -hd + 0.12, 1.08], 0.022, dark);
    T.skin([[-hd + 0.17, 1.14], [-hd + 0.05, 1.36]].map(([y, z]) => [[-hw + 0.08, y, z], [hw - 0.08, y, z], [hw - 0.08, y - 0.05, z - 0.02], [-hw + 0.08, y - 0.05, z - 0.02]]), '#3b3d40', { inkRows: [0, 1], inkCols: [0, 1, 2, 3] }); // the console
    T.skin([[-hd + 0.156, 1.172], [-hd + 0.072, 1.326]].map(([y, z]) => [[-hw * 0.42, y, z], [hw * 0.42, y, z], [hw * 0.42, y - 0.004, z - 0.002], [-hw * 0.42, y - 0.004, z - 0.002]]), '#6f9cc0', { inkRows: [0, 1], inkCols: [0, 1] });
    for (const u of [-0.66, 0.66]) disc(T, hw * u, -hd + 0.14, 1.17, 1.19, 0.016, u < 0 ? '#5c9a6a' : '#b04a40', 14);
  }
  /* A spoked wheel standing along y. */
  function spoked(T, y, z, r, tyre = 0.022, spokes = 16) {
    const ringAt = (rr) => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * TAU; return [0, y + Math.cos(a) * rr, z + Math.sin(a) * rr]; });
    T.tube(ringAt(r - tyre), tyre, BLACK, { steps: 40, sides: 8, dome: false });
    T.tube(ringAt(r - tyre * 2.1), 0.008, CHROME, { steps: 40, sides: 6, dome: false });
    for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU; T.path([[i % 2 ? 0.02 : -0.02, y, z], [0, y + Math.cos(a) * (r - tyre * 2.3), z + Math.sin(a) * (r - tyre * 2.3)]]); }
    bar(T, [-0.035, y, z], [0.035, y, z], 0.022, CHROME, 12);
  }
  /* The chainring, cranks and pedals at the bottom bracket. */
  function cranks(T, y, z, r = 0.09) {
    const teeth = Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU, rr = r * (i % 2 ? 1 : 0.92); return [0.035, y + Math.cos(a) * rr, z + Math.sin(a) * rr]; });
    T.path(teeth);
    T.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * TAU; return [0.035, y + Math.cos(a) * r * 0.7, z + Math.sin(a) * r * 0.7]; }), 0.006, DARK, { steps: 24, sides: 6, dome: false });
    bar(T, [-0.05, y, z], [0.05, y, z], 0.025, DARK, 12);
    for (const s of [-1, 1]) {
      const py = y + s * 0.13, pz = z - s * 0.09;
      bar(T, [s * 0.055, y, z], [s * 0.065, py, pz], 0.012, CHROME);
      slab(T, s * 0.115, py - 0.035, py + 0.035, 0.045, pz - 0.012, pz + 0.012, DARK, 0.008);
    }
  }
  function saddle(T, y, z) {
    T.skin([[-0.14, 0.075, 0.035], [-0.07, 0.07, 0.04], [0.01, 0.035, 0.032], [0.08, 0.018, 0.026], [0.13, 0.014, 0.018]].map(([dy, hx, hz]) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return [Math.sin(a) * hx, y + dy, z + Math.cos(a) * hz * 0.7]; })), '#33302d', { mat: 'leather', inkRows: [0, 4] });
  }
  function bike(k) {
    const { hd, h } = k, T = tools(k), city = kind(k, 'road') === 'city', r = Math.min(0.34, h * 0.19), rear = -hd + r, fore = hd - r;
    const bb = [0, rear + (fore - rear) * 0.42, r - 0.05], seat = [0, rear + (fore - rear) * 0.3, r + 0.48], head = [0, fore - 0.2, r + 0.46], crown = [0, fore - 0.14, r + 0.26];
    const c = city ? '#5f8a86' : '#a23b33', tube = (a, b, rr = 0.019) => bar(T, a, b, rr, c);
    spoked(T, rear, r, r); spoked(T, fore, r, r);
    tube(bb, seat); tube(bb, crown, 0.022); tube(head, crown, 0.026);
    if (city) T.tube([head, [0, bb[1] + 0.1, bb[2] + 0.17], [0, seat[1] + 0.03, bb[2] + 0.22]], 0.018, c, { steps: 24 }); else tube(seat, head);
    for (const x of [-0.04, 0.04]) { tube([x, rear, r], [x * 0.5, bb[1], bb[2]], 0.011); tube([x, rear, r], [x * 0.4, seat[1], seat[2] - 0.05], 0.01); T.tube([crown, [x, fore - 0.07, r + 0.16], [x, fore, r]], 0.013, c, { steps: 14 }); }
    bar(T, seat, [0, seat[1] - 0.03, seat[2] + 0.11], 0.012, CHROME);
    saddle(T, seat[1] - 0.02, seat[2] + 0.13);
    bar(T, head, [0, head[1] - 0.02, head[2] + 0.12], 0.013, CHROME);
    for (const s of [-1, 1]) {
      const bend = city ? [[0, head[1], head[2] + 0.12], [s * 0.12, head[1] - 0.02, head[2] + 0.16], [s * 0.25, head[1] - 0.12, head[2] + 0.15]] : [[0, head[1], head[2] + 0.12], [s * 0.2, head[1] + 0.04, head[2] + 0.12], [s * 0.21, head[1] + 0.13, head[2] + 0.08], [s * 0.21, head[1] + 0.09, head[2] - 0.01], [s * 0.21, head[1] + 0.01, head[2] - 0.02]];
      T.tube(bend, 0.012, city ? CHROME : DARK, { steps: 24 });
      if (city) T.tube([bend[2], [s * 0.26, head[1] - 0.2, head[2] + 0.15]], 0.018, '#7a5a3d', { steps: 2 });
    }
    cranks(T, bb[1], bb[2]);
    T.path([[0.035, bb[1], bb[2] + 0.09], [0.035, rear, r + 0.035]]); T.path([[0.035, bb[1], bb[2] - 0.09], [0.035, rear, r - 0.035]]); // the chain
    if (!city) return;
    for (const [y, a0, a1] of [[rear, 0.15, 0.92], [fore, 0.22, 0.75]]) T.skin(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (a0 + ((a1 - a0) * i) / 8), y2 = y + Math.cos(a) * (r + 0.028), z2 = r + Math.sin(a) * (r + 0.028); return [[-0.033, y2, z2], [0.033, y2, z2], [0.033, y2, z2 + 0.008], [-0.033, y2, z2 + 0.008]]; }), c, { mat: 'gloss', inkRows: [0, 8], inkCols: [0, 1] }); // mudguards
    const bx = head[1] + 0.2, bz = head[2] - 0.04; // a wicker basket on the front
    T.skin([[0.1, 0.085, 0], [0.135, 0.11, 0.18]].map(([hx, hy, z]) => [[-hx, bx - hy, bz + z], [-hx, bx - hy, bz + z], [hx, bx - hy, bz + z], [hx, bx - hy, bz + z], [hx, bx + hy, bz + z], [hx, bx + hy, bz + z], [-hx, bx + hy, bz + z], [-hx, bx + hy, bz + z]]), '#c2995f', { mat: 'weave', caps: false, inkRows: [0, 1], inkCols: [0, 2, 4, 6] });
    for (const z of [0.05, 0.1, 0.14]) { const g = 0.1 + (0.035 * z) / 0.18, gy = 0.085 + (0.025 * z) / 0.18; T.path([[-g, bx - gy, bz + z], [g, bx - gy, bz + z], [g, bx + gy, bz + z], [-g, bx + gy, bz + z], [-g, bx - gy, bz + z]]); }
  }
  function exbike(k) {
    const { hw, hd } = k, T = tools(k), c = '#3b3d40', fw = hd - 0.3, bb = [0, 0.02, 0.33];
    for (const y of [-hd + 0.07, hd - 0.07]) { bar(T, [-hw * 0.85, y, 0.035], [hw * 0.85, y, 0.035], 0.032, c, 14); for (const s of [-1, 1]) bar(T, [s * hw * 0.85, y, 0.035], [s * hw * 0.97, y, 0.035], 0.038, DARK, 14); }
    T.tube([[0, -hd + 0.07, 0.05], [0, -0.1, 0.2], bb, [0, fw, 0.38], [0, hd - 0.07, 0.05]], 0.038, c, { steps: 34 });
    bar(T, bb, [0, -0.24, 0.78], 0.032, c); bar(T, [0, -0.24, 0.78], [0, -0.27, 0.87], 0.018, CHROME);
    saddle(T, -0.27, 0.9);
    T.tube([[0, fw - 0.06, 0.4], [0, fw - 0.14, 0.75], [0, fw - 0.1, 1.04]], 0.028, c, { steps: 20 });
    for (const s of [-1, 1]) T.tube([[0, fw - 0.1, 1.04], [s * 0.16, fw - 0.12, 1.06], [s * 0.2, fw + 0.02, 1.1], [s * 0.2, fw + 0.12, 1.17]], 0.017, DARK, { steps: 24 });
    slab(T, 0, fw - 0.13, fw - 0.07, 0.08, 1.11, 1.22, DARK, 0.02);
    T.path([[-0.055, fw - 0.068, 1.135], [0.055, fw - 0.068, 1.135], [0.055, fw - 0.068, 1.195], [-0.055, fw - 0.068, 1.195], [-0.055, fw - 0.068, 1.135]]);
    bar(T, [-0.045, fw, 0.38], [0.045, fw, 0.38], 0.235, '#b4453a', 36); // the flywheel
    for (const s of [-1, 1]) { bar(T, [s * 0.045, fw, 0.38], [s * 0.052, fw, 0.38], 0.19, c, 36); bar(T, [s * 0.052, fw, 0.38], [s * 0.065, fw, 0.38], 0.04, CHROME, 16); }
    cranks(T, bb[1], bb[2], 0.085);
    disc(T, 0, -0.02, 0.6, 0.63, 0.022, '#b4453a', 12); // the resistance knob
  }

  const DRAW = { stepladder, highchair, treadmill, bike, exbike, printer, copier, ironing, iron, dryrack, shoerack, vacuum, robovac };
  /* The docked vacuum for standing inside something else, raised `up` onto its floor. */
  const hungIn = (kit, x, back, up, colour = 'purple') => hung(tools({ ...kit, world: (a, b, c) => kit.world(a, b, c + up) }), x, back, FINISHES[colour], false);
  const Household = { DRAW, pairs, hungIn };
  if (node) module.exports = Household;
  else root.Household = Household;
})(this);
