/* The pieces that make a finished bathroom, dressing room or kitchen: vanities with their basins, a deep alcove
   tub and its screen, tiled walls and niches, lit closet units with their things in them, mirrored doors, turned
   stools and islands, and what gets set out on a counter. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Kitchen = node ? require('./kitchen.js') : root.Kitchen;
  const D = () => (node ? require('./detail3d.js') : root.Detail3D);
  const crafted = () => (node ? require('./crafted.js') : root.Crafted); // loaded after this file in the page

  const TAU = Math.PI * 2;
  const WHITE = '#f4f3ef', CERAMIC = '#fbfaf7', OAK = '#c6a476', PALE = '#d8bf98', WALNUT = '#76543a', DARK = '#4b3527',
    BRASS = '#b28a4a', BRONZE = '#8b6c46', BLACK = '#2b2a29', CHROME = '#b4babf', GLOW = '#fff1cd', PANE = '#cfd6da', GLASSY = '#cfe0e2', MARBLE = '#f1eee8';

  const own = (el, usual) => (/^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : usual);
  const shade = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;
  const seeded = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const unitOf = (el) => el.unit || {};

  /* The kitchen's tools (fronts, bowls, taps, boxes) and the soft-shape tools, together. */
  const tools = (kit) => ({ ...Kitchen.tools(kit), T: crafted().tools({ b3: kit.b3, world: kit.world, normal: kit.normal }) });
  /* A front on a face looking +y at `yf`, in any colour, with its handle. */
  const face = (t, u, wide, z0, z1, yf, colour, pull, metal = BRASS) =>
    D().shaker((a, aw, out, thick, lo, hi, c, o) => t.box(a, yf + out, a + aw, yf + out + thick, lo, hi, c, o), u, wide, z0, z1, colour, metal, pull);
  /* A turned solid: [radius, height] from the bottom, standing at (x, y, z). */
  const turned = (t, x, y, z, rows, c, o = {}) => t.T.lathe(rows.map(([r, h]) => [r, z + h]), c, { cx: x, cy: y, sides: 24, mat: 'gloss', inkRows: [0, rows.length - 1], ...o });
  const ball = (t, x, y, z, r, c, o) => turned(t, x, y, z, Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI; return [Math.max(0.002, r * Math.cos(a)), r + r * Math.sin(a)]; }), c, { inkRows: [], sides: 16, ...o });
  /* A rounded rectangle in plan, as points [x, y]; the same count whatever its size, so two can be joined. */
  const oblong = (cx, cy, hx, hy, r, n = 6) => {
    const q = Math.max(0.002, Math.min(r, hx - 0.001, hy - 0.001)), out = [];
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], k) => {
      for (let i = 0; i <= n; i++) { const a = (k + i / n) * (Math.PI / 2); out.push([cx + sx * (hx - q) + Math.cos(a) * q, cy + sy * (hy - q) + Math.sin(a) * q]); }
    });
    return out;
  };
  const level = (pts, z) => pts.map(([x, y]) => [x, y, z]);
  const lip = (t, outer, inner, z0, z1, c) => t.b3.shell(outer.map((p) => t.at(...p)), inner.map((p) => t.at(...p)), t.k.base + z0, t.k.base + z1, c);

  /* ---------- little things that sit on shelves and counters ---------- */
  const BOTTLES = ['#e8e2d4', '#8a5a34', '#f3f1ec', '#a7b3a2', '#d8c3a0', '#43423f'];
  function bottle(t, x, y, z, n) {
    const c = BOTTLES[Math.floor(seeded(n) * BOTTLES.length)], kind = n % 3, r = 0.028 + 0.008 * seeded(n + 3), h = 0.13 + 0.07 * seeded(n + 7);
    if (kind === 0) { // a pump bottle
      turned(t, x, y, z, [[r * 0.9, 0], [r, 0.012], [r, h * 0.82], [r * 0.5, h * 0.94], [0.012, h]], c);
      t.T.tube([[x, y, z + h], [x, y, z + h + 0.035], [x, y + 0.03, z + h + 0.035]], 0.0045, BLACK, { steps: 8, sides: 8 });
    } else if (kind === 1) turned(t, x, y, z, [[r, 0], [r, h * 0.7], [0.012, h * 0.86], [0.012, h], [0.015, h + 0.02], [0.004, h + 0.022]], c);
    else { turned(t, x, y, z, [[r * 1.25, 0], [r * 1.3, 0.015], [r * 1.3, 0.06], [r * 1.05, 0.072]], c); turned(t, x, y, z + 0.072, [[r * 1.1, 0], [r * 1.1, 0.016], [0.004, 0.018]], OAK); }
  }
  const bottles = (t, x0, x1, y, z, seed) => { for (let x = x0 + 0.05, i = 0; x < x1 - 0.04; x += 0.085 + 0.03 * seeded(seed + i), i++) if (seeded(seed + i * 3) > 0.14) bottle(t, x, y, z, seed + i); };
  /* A towel rolled up, lying along x, the turns of the roll showing at its end. */
  function roll(t, x, y, z, long, r, c) {
    t.T.tube([[x - long / 2, y, z + r], [x + long / 2, y, z + r]], r, c, { steps: 3, sides: 18, dome: false, mat: 'weave' });
    for (const s of [-1, 1]) {
      const at = x + s * (long / 2 + 0.001);
      t.T.path(Array.from({ length: 40 }, (_, i) => { const a = i * 0.42, q = r * (1 - i / 44); return [at, y + Math.cos(a) * q, z + r + Math.sin(a) * q]; }));
    }
  }
  /* Folded things in a neat pile. */
  const CLOTHES = ['#efece4', '#d9ccb4', '#b7a78d', '#8d8f8a', '#6e7b8b', '#c9b8a6', '#4a4a48', '#e4d9c6'];
  function folded(t, x, y, z, wide, deep, n, seed) {
    for (let i = 0; i < n; i++) {
      const c = CLOTHES[Math.floor(seeded(seed + i * 5) * CLOTHES.length)], lo = z + i * 0.042, hx = wide / 2 - 0.008 * seeded(seed + i);
      t.T.stack([[lo, hx - 0.012, y - deep / 2 + 0.012, y + deep / 2 - 0.012, 0.02], [lo + 0.008, hx, y - deep / 2, y + deep / 2, 0.03], [lo + 0.032, hx, y - deep / 2, y + deep / 2, 0.03], [lo + 0.041, hx - 0.014, y - deep / 2 + 0.014, y + deep / 2 - 0.014, 0.02]], c, { mat: 'weave', inkRows: [3] });
      t.T.path([[x - hx, y + deep / 2 + 0.001, lo + 0.02], [x + hx, y + deep / 2 + 0.001, lo + 0.02]].map(([a, b, h]) => [a, b, h]));
    }
  }
  function piles(t, x0, x1, y, z, deep, seed) {
    const n = Math.max(1, Math.floor((x1 - x0) / 0.3)), each = (x1 - x0) / n;
    for (let i = 0; i < n; i++) folded(shifted(t, x0 + each * (i + 0.5)), 0, y, z, Math.min(0.28, each - 0.04), deep, 2 + Math.floor(seeded(seed + i) * 3), seed + i * 11);
  }
  /* The same tools, drawing `dx` along: for things made about their own middle. */
  const shifted = (t, dx) => {
    const T = t.T, move = (p) => [p[0] + dx, p[1], p[2]];
    return { ...t, T: { ...T, stack: (rows, c, o) => T.skin(rows.map(([z, hx, y0, y1, r]) => level(oblong(dx, (y0 + y1) / 2, hx, (y1 - y0) / 2, r, 4), z)), c, { mat: 'gloss', ...o }), path: (pts) => T.path(pts.map(move)) } };
  };
  /* A pair of shoes, toes toward the front: soles, rounded uppers, and the opening you step into. */
  const LEATHERS = ['#2f2b28', '#7a4f33', '#e8e3d8', '#b08a62', '#8a8d91', '#5b3a35'];
  function shoes(t, x, y, z, seed) {
    const c = LEATHERS[Math.floor(seeded(seed) * LEATHERS.length)], heel = seeded(seed + 2) > 0.65 ? 0.055 : 0.014;
    for (const s of [-1, 1]) {
      const cx = x + s * 0.052, fat = (u) => 0.022 + 0.02 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.1));
      t.T.tube([[cx, y - 0.115, z + heel + 0.03], [cx, y - 0.04, z + heel * 0.6 + 0.028], [cx, y + 0.04, z + 0.035], [cx, y + 0.115, z + 0.028]], fat, c, { steps: 10, sides: 12, squash: 0.95 });
      t.box(cx - 0.036, y - 0.12, cx + 0.036, y - 0.075, z, z + heel, shade(c, 0.6));
      t.box(cx - 0.036, y - 0.012, cx + 0.036, y + 0.135, z, z + 0.01, shade(c, 0.6));
      t.T.path(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [cx + Math.cos(a) * 0.022, y - 0.052 + Math.sin(a) * 0.045, z + heel * 0.7 + 0.068]; }));
    }
  }
  const pairs = (t, x0, x1, y, z, seed) => { const n = Math.max(1, Math.floor((x1 - x0) / 0.25)), each = (x1 - x0) / n; for (let i = 0; i < n; i++) shoes(t, x0 + each * (i + 0.5), y, z, seed + i * 13); };
  /* A handbag: a soft body narrowing to its frame, a flap or clasp, and a handle arching over. */
  function bag(t, x, y, z, c, size = 1) {
    const w = 0.15 * size, d = 0.065 * size, h = 0.2 * size;
    t.T.skin([[0, 0.9, 0.85], [0.08, 1, 1], [0.6, 0.93, 0.8], [1, 0.78, 0.35]].map(([u, a, b]) => level(oblong(x, y, w * a, d * b, 0.03, 4), z + u * h)), c, { mat: 'leather', inkRows: [0, 3] });
    t.T.tube([[x - w * 0.45, y, z + h], [x - w * 0.35, y, z + h + 0.07 * size], [x, y, z + h + 0.1 * size], [x + w * 0.35, y, z + h + 0.07 * size], [x + w * 0.45, y, z + h]], 0.008 * size, shade(c, 0.8), { steps: 14, sides: 8 });
    t.T.path([[x - w * 0.86, y + d * 0.87, z + h * 0.6], [x - w * 0.3, y + d * 1.02, z + h * 0.45], [x, y + d * 1.05, z + h * 0.42], [x + w * 0.3, y + d * 1.02, z + h * 0.45], [x + w * 0.86, y + d * 0.87, z + h * 0.6]]);
    ball(t, x, y + d * 1.04, z + h * 0.41, 0.009, BRASS);
  }
  function hat(t, x, y, z, c) {
    turned(t, x, y, z, [[0.155, 0], [0.15, 0.008], [0.092, 0.012], [0.088, 0.085], [0.07, 0.105], [0.004, 0.11]], c, { mat: 'weave', sides: 26 });
    turned(t, x, y, z + 0.018, [[0.0935, 0], [0.0925, 0.022]], shade(c, 0.55), { caps: false, sides: 26 });
  }
  /* A woven basket with a rolled rim and a hand hole. */
  function basket(t, x, y, z, wide, deep, high, c = '#b99a6b') {
    t.T.skin([[0, 0.9], [0.1, 0.95], [1, 1]].map(([u, k]) => level(oblong(x, y, (wide / 2) * k, (deep / 2) * k, 0.05, 4), z + u * high)), c, { mat: 'weave' });
    t.T.tube([...oblong(x, y, wide / 2, deep / 2, 0.05, 3), [x + wide / 2, y + deep / 2 - 0.05]].map(([a, b]) => [a, b, z + high]), 0.009, shade(c, 0.85), { steps: 40, sides: 8, dome: false });
    t.T.path([[x - wide * 0.14, y + deep / 2 + 0.001, z + high * 0.7], [x + wide * 0.14, y + deep / 2 + 0.001, z + high * 0.7]]);
    for (const u of [0.25, 0.5]) t.T.path(level(oblong(x, y, (wide / 2) * (0.95 + 0.05 * u), (deep / 2) * (0.95 + 0.05 * u), 0.05, 4), z + high * u));
  }
  /* A hard rolling case standing on its wheels. */
  function case_(t, x, y, z, wide, deep, high, c) {
    const foot = z + 0.05;
    t.T.skin([[0, 0.9], [0.03, 1], [0.97, 1], [1, 0.9]].map(([u, k]) => level(oblong(x, y, (wide / 2) * k, (deep / 2) * k, 0.055, 5), foot + u * (high - 0.05))), c, { mat: 'gloss', inkRows: [1, 2] });
    for (let i = -2; i <= 2; i++) if (i) t.T.tube([[x + i * wide * 0.14, y + deep / 2, foot + 0.05], [x + i * wide * 0.14, y + deep / 2, z + high - 0.05]], 0.006, shade(c, 0.93), { steps: 2, sides: 8 });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) ball(t, x + sx * (wide / 2 - 0.045), y + sy * (deep / 2 - 0.035), z, 0.024, BLACK);
    t.T.tube([[x - 0.07, y, z + high], [x - 0.07, y, z + high + 0.035], [x + 0.07, y, z + high + 0.035], [x + 0.07, y, z + high]], 0.011, BLACK, { steps: 14, sides: 8 });
  }
  /* One thing on a hanger, seen edge on as it hangs: shoulders, body and the near sleeve. */
  function garment(t, x, y, rod, long, seed) {
    const c = CLOTHES[Math.floor(seeded(seed) * CLOTHES.length)], w = 0.21 + 0.02 * seeded(seed + 1), top = rod - 0.075;
    t.T.path([[x, y, rod + 0.012], [x, y + 0.012, rod - 0.005], [x, y, rod - 0.04], [x, y - w * 0.85, top - 0.035], [x, y + w * 0.85, top - 0.035], [x, y, rod - 0.04]]);
    const sec = (u, half, thick) => level(oblong(x, y + 0.006 * Math.sin(seed + u * 5), thick, half, thick * 0.9, 3), top - u * long);
    t.T.skin([sec(0, 0.055, 0.012), sec(0.055, w, 0.022), sec(0.22, w * 0.9, 0.024), sec(0.55, w * 0.86, 0.02), sec(1, w * (1 + 0.14 * seeded(seed + 2)), 0.022)].reverse(), c, { mat: 'weave', inkRows: [0, 4], inkCols: [3, 11] });
    if (seeded(seed + 4) > 0.3) t.T.tube([[x + 0.016, y + w * 0.82, top - 0.07], [x + 0.02, y + w * 1.02, top - long * 0.35], [x + 0.018, y + w * 0.96, top - Math.min(0.62, long * 0.85)]], (u) => 0.036 - 0.012 * u, shade(c, 0.93), { steps: 8, sides: 10, squash: 0.55 });
  }
  function rail(t, x0, x1, y, z, long, seed) {
    t.rod([x0, y, z], [x1, y, z], 0.011, 0.011, BRASS);
    for (let x = x0 + 0.06, i = 0; x < x1 - 0.04; x += 0.062 + 0.02 * seeded(seed + i), i++) garment(t, x, y, z, long * (0.86 + 0.14 * seeded(seed + i * 7)), seed + i * 3);
  }

  /* Where a closet rod runs, front to back: the usual place, moved by what was asked, never so far that a hanger
     would poke through the back or the door. */
  const rodAt = (el, usual, back, front) => {
    const lo = back + 0.2, hi = front - 0.2, want = usual + (el.rodOut || 0);
    return lo > hi ? (back + front) / 2 : Math.max(lo, Math.min(hi, want));
  };

  /* The inside of a wardrobe, from x0 to x1, its back at y0 and its doors at y1, floor z0 to ceiling z1: bays for
     long things, for two rows of short ones and for folded things, each with its shelf over, shoes below.
     `t` draws with box(x0, y0, x1, y1, z0, z1, colour), rod(a, b, r, r, colour) and the soft tools T.
     `group(id, draw)` lets the shelf and the rail be taken out like any other piece. */
  function fit(t, el, x0, x1, y0, y1, z0, z1, { wood = PALE, group = (id, draw) => draw() } = {}) {
    const wide = x1 - x0, tall = z1 - z0, full = el.bare !== true, P = 0.018;
    const kinds = wide < 1.25 ? ['hang'] : wide < 2.05 ? ['hang', 'double'] : ['hang', 'shelves', 'double'];
    const each = wide / kinds.length, deep = y1 - y0, mid = (y0 + y1) / 2, y = rodAt(el, mid, y0, y1);
    const usual = Math.min(z1 - 0.34, z0 + 1.7), z = Math.max(z0 + Math.min(0.6, tall * 0.6), Math.min(z1 - 0.08, el.rod > 0 ? el.rod : usual));
    const over = Math.min(z1 - 0.04, z + 0.09), board = (a, b, at) => t.box(a, y0, b, y1 - 0.02, at - P, at, wood, { mat: 'grain' });
    const small = (a, b) => Math.min(0.3, (b - a) * 0.7);
    kinds.forEach((kind, i) => {
      const a = x0 + each * i + (i ? P / 2 : 0), b = x0 + each * (i + 1) - (i + 1 < kinds.length ? P / 2 : 0), cx = (a + b) / 2;
      if (i) t.box(a - P, y0, a, y1 - 0.02, z0, z1, wood, { mat: 'grain' }); // the upright between bays
      group('shelf', () => board(a, b, over));
      if (full && z1 - over > 0.14) basket(t, cx, mid, over, small(a, b), Math.min(0.34, deep - 0.08), Math.min(0.22, z1 - over - 0.04), i % 2 ? '#d8cfbd' : '#b99a6b');
      const row = (at, long, seed) => group('rail', () => {
        if (full && long > 0.2) rail(t, a, b, y, at, long, seed);
        else t.rod([a, y, at], [b, y, at], 0.011, 0.011, BRASS);
      });
      if (kind === 'hang') {
        row(z, Math.min(1.15, z - z0 - 0.32), 3 + i);
        if (full) pairs(t, a + 0.02, b - 0.02, mid + 0.02, z0, 41 + i);
      } else if (kind === 'double') {
        const low = z0 + (z - z0) / 2 - 0.02;
        row(z, Math.min(0.82, z - low - 0.22), 17 + i);
        group('shelf', () => board(a, b, low + 0.09));
        row(low, Math.min(0.74, low - z0 - 0.18), 29 + i);
      } else {
        const n = Math.max(2, Math.floor((over - z0) / 0.36)), gap = (over - z0) / n;
        for (let k = 1; k < n; k++) group('shelf', () => board(a, b, z0 + gap * k));
        if (full) {
          pairs(t, a + 0.01, b - 0.01, mid + 0.02, z0, 61);
          for (let k = 1; k < n; k++) piles(t, a + 0.02, b - 0.02, mid, z0 + gap * k, Math.min(0.34, deep - 0.08), 51 + k * 7);
        }
      }
    });
  }

  /* ---------- lit closet units ---------- */
  function closet(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, s = unitOf(el), wood = own(el, PALE), kind = s.kind || 'shelves';
    const tall = el.tall > 0 ? el.tall : 2.4384, P = 0.02, x0 = -hw + P, x1 = hw - P, mid = (x0 + x1) / 2, yb = -hd + 0.012, y = (yb + hd) / 2 - 0.02;
    if (kind === 'corner') return cornerCloset(t, el, wood, tall);
    box(-hw, -hd, hw, yb, 0, tall, shade(wood, 1.04), { mat: 'grain' });
    for (const x of [-hw, x1]) box(x, yb, x + P, hd, 0, tall, wood, { mat: 'grain' });
    const lit = (x, z0, z1) => box(x, hd - 0.028, x + 0.012, hd - 0.016, z0, z1, GLOW, { bare: true });
    lit(x0, 0.1, tall - 0.04); lit(x1 - 0.012, 0.1, tall - 0.04); // a strip of light up each side
    const shelf = (z) => {
      box(x0, yb, x1, hd - 0.004, z - 0.022, z, wood, { mat: 'grain' });
      box(x0 + 0.02, hd - 0.035, x1 - 0.02, hd - 0.012, z - 0.028, z - 0.022, GLOW, { bare: true }); // and under every shelf
    };
    shelf(0.1); shelf(tall);
    if (s.doors) { // closed in front: the chosen fronts, a pair once the unit is wide enough
      const n = hw * 2 > 0.55 ? 2 : 1, each = (hw * 2) / n;
      D().cased(-hw, hw, 0, tall); // the inside is drawn here, so opened doors paint no shadow over it
      for (let i = 0; i < n; i++) face(t, -hw + i * each + 0.002, each - 0.004, 0.02, tall - 0.002, hd, wood, i ? 'left' : 'right', BLACK);
    }
    const deep = Math.min(0.32, hd * 2 - 0.1), wide = x1 - x0, full = el.bare !== true;
    const ry = rodAt(el, y, yb, hd), high = (usual, low) => (el.rod > 0 ? Math.max(low, Math.min(tall - 0.12, el.rod)) : usual);
    const clothes = (z, long, seed) => (full ? rail(t, x0, x1, ry, z, long, seed) : t.rod([x0, ry, z], [x1, ry, z], 0.011, 0.011, BRASS));
    const top = (z) => { // what lives on the highest shelf
      if (!full) return;
      basket(t, x0 + wide * 0.27, y, z, wide * 0.4, deep, 0.2);
      if (s.case !== false && seeded(wide * 7) > 0.5) hat(t, x0 + wide * 0.73, y, z, '#c9ad7d');
      else basket(t, x0 + wide * 0.73, y, z, wide * 0.4, deep, 0.2, '#d8cfbd');
    };
    if (kind === 'hang') { // one long rail, a shelf over it and a case on the floor
      const z = high(tall - 0.5, 0.9), over = Math.min(tall - 0.1, z + 0.1);
      shelf(over); top(over);
      clothes(z, Math.min(1.15, z - 0.45), 3);
      if (full) { case_(t, x0 + 0.2, y, 0.1, 0.34, Math.min(0.22, deep), 0.56, '#cfc6b4'); pairs(t, x0 + 0.42, x1, y + 0.02, 0.1, 41); }
    } else if (kind === 'double') { // shirts above, trousers below
      const z = high(tall - 0.45, 1.5), over = Math.min(tall - 0.08, z + 0.09), low = (z - 0.1) / 2 + 0.01;
      shelf(over); top(over);
      clothes(z, Math.min(0.82, z - low - 0.25), 17);
      shelf(low + 0.09);
      clothes(low, Math.min(0.74, low - 0.2), 29);
    } else if (kind === 'drawers') { // three drawers, and open shelves over them
      const n = 3, hgt = 0.24, yf = hd - 0.026;
      for (let i = 0; i < n; i++) {
        box(x0, yb, x1, yf, 0.1 + i * hgt, 0.1 + (i + 1) * hgt, shade(wood, 0.92));
        face(t, x0 + 0.003, wide - 0.006, 0.103 + i * hgt, 0.097 + (i + 1) * hgt, yf, wood, 'drawer', BLACK);
      }
      const deck = 0.1 + n * hgt + 0.022;
      shelf(deck);
      const gap = (tall - 0.022 - deck) / 4;
      for (let i = 1; i < 4; i++) shelf(deck + gap * i);
      if (!full) return;
      bag(t, x0 + wide * 0.26, y, deck, '#8a5a3a'); basket(t, x0 + wide * 0.72, y, deck, wide * 0.4, deep, 0.14);
      piles(t, x0 + 0.03, x1 - 0.03, y, deck + gap, deep, 51);
      pairs(t, x0 + 0.02, x1 - 0.02, y, deck + gap * 2, 61);
      top(deck + gap * 3);
    } else if (kind === 'shoes') {
      for (let z = 0.34; z < tall - 0.42; z += 0.24) shelf(z);
      for (let z = 0.1, i = 0; full && z < tall - 0.42; z += 0.24, i++) pairs(t, x0 + 0.02, x1 - 0.02, y + 0.02, z, 71 + i * 17);
      shelf(tall - 0.36); top(tall - 0.36);
    } else { // open shelves: shoes low, then bags, folded things and hats
      for (const z of [0.36, 0.66, 1.04, 1.42, 1.8, tall - 0.34]) shelf(z);
      if (!full) return;
      pairs(t, x0 + 0.02, x1 - 0.02, y + 0.02, 0.1, 81); pairs(t, x0 + 0.02, x1 - 0.02, y + 0.02, 0.36, 97);
      bag(t, x0 + wide * 0.27, y, 0.66, '#b7956b', 1.15); bag(t, x0 + wide * 0.72, y, 0.66, '#3b3431');
      piles(t, x0 + 0.03, x1 - 0.03, y, 1.04, deep, 101); piles(t, x0 + 0.03, x1 - 0.03, y, 1.42, deep, 131);
      hat(t, x0 + wide * 0.27, y, 1.8, '#b98f5f'); bag(t, x0 + wide * 0.72, y, 1.8, '#d9cdb8', 0.9);
      top(tall - 0.34);
    }
  }

  /* The unit that turns a walk-in's corner: hanging along the back wall (-y), shelves down the left one (-x). */
  function cornerCloset(t, el, wood, tall) {
    const { hw, hd, box } = t, P = 0.02, deep = Math.max(0.3, Math.min(0.6, Math.min(hw, hd) * 2 - 0.3)), full = el.bare !== true, grain = { mat: 'grain' };
    const x0 = -hw + 0.012, y0 = -hd + 0.012, ax = -hw + deep, ay = -hd + deep; // the inner faces of the two arms
    box(-hw, -hd, hw, y0, 0, tall, shade(wood, 1.04), grain); // the two backs
    box(-hw, y0, x0, hd, 0, tall, shade(wood, 1.04), grain);
    box(hw - P, y0, hw, ay, 0, tall, wood, grain); // and an end to each arm
    box(x0, hd - P, ax, hd, 0, tall, wood, grain);
    box(x0, ay - P, ax, ay, 0, tall, wood, grain); // between the hanging and the shelves, which open to the room (+x)
    const shelf = (z, sideOnly) => {
      if (!sideOnly) {
        box(x0, y0, hw - P, ay - 0.004, z - 0.022, z, wood, grain);
        box(ax, ay - 0.035, hw - P - 0.02, ay - 0.012, z - 0.028, z - 0.022, GLOW, { bare: true });
      }
      box(x0, ay, ax, hd - P, z - 0.022, z, wood, grain);
      box(ax - 0.055, ay + 0.02, ax - 0.032, hd - P - 0.02, z - 0.028, z - 0.022, GLOW, { bare: true });
    };
    const over = Math.min(tall - 0.4, 1.9);
    shelf(0.1); shelf(tall);
    shelf(over);
    const ry = y0 + deep / 2, z = over - 0.1;
    if (full) rail(t, ax, hw - P, ry, z, Math.min(1.15, z - 0.45), 13);
    else t.rod([x0, ry, z], [hw - P, ry, z], 0.011, 0.011, BRASS);
    for (const level of [0.5, 0.9, 1.3]) shelf(level, true);
    if (!full) return;
    const my = (ay + hd - P) / 2, wide = ax - x0, mx = x0 + wide / 2;
    for (const [level, seed] of [[0.5, 23], [0.9, 47], [1.3, 59]]) piles(t, x0 + 0.04, ax - 0.04, my, level, Math.min(0.32, deep - 0.1), seed);
    basket(t, mx, my, over, wide * 0.75, Math.min(0.32, deep - 0.1), 0.2);
    basket(t, (ax + hw) / 2, ry, over, (hw - ax) * 0.8, Math.min(0.32, deep - 0.1), 0.2, '#d8cfbd');
  }

  /* Full-height mirrored doors in oak frames. */
  function oakmirrors(kit) {
    const t = tools(kit), { el, w, hw, hd, box } = t, wood = own(el, OAK), tall = el.tall > 0 ? el.tall : 2.4384;
    const n = Math.max(1, Math.round(w / 0.5)), each = w / n, f = 0.05, grain = { mat: 'grain' };
    for (let i = 0; i < n; i++) {
      const a = -hw + i * each + 0.003, b = a + each - 0.006, y0 = hd - 0.035;
      box(a, y0, a + f, hd, 0.02, tall, wood, grain); box(b - f, y0, b, hd, 0.02, tall, wood, grain);
      box(a + f, y0, b - f, hd, 0.02, 0.02 + f * 1.6, wood, grain); box(a + f, y0, b - f, hd, tall - f, tall, wood, grain);
      box(a + f, hd - 0.022, b - f, hd - 0.012, 0.02 + f * 1.6, tall - f, PANE, { alpha: 0.95 });
      const x = i % 2 ? a + f / 2 : b - f / 2;
      t.rod([x, hd + 0.022, 0.95], [x, hd + 0.022, 1.15], 0.007, 0.007, BLACK);
      for (const z of [0.97, 1.13]) t.rod([x, hd - 0.002, z], [x, hd + 0.022, z], 0.005, 0.005, BLACK);
    }
  }

  /* A plain arched mirror with no frame: polished edge to edge, standing a little off the wall. */
  function archmirrorbare(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, tall = el.tall > 0 ? el.tall : 1.1, spring = tall - hw, m = 32;
    const top = (x) => spring + Math.sqrt(Math.max(0, hw * hw - x * x));
    for (let i = 0; i < m; i++) {
      const a = -hw + (i / m) * hw * 2, b = -hw + ((i + 1) / m) * hw * 2;
      box(a, -hd + 0.012, b, hd - 0.004, 0, (top(a) + top(b)) / 2, PANE, { alpha: 0.95, bare: true });
    }
    const edge = [[-hw, 0], [-hw, spring], ...Array.from({ length: 33 }, (_, i) => { const a = Math.PI - (i / 32) * Math.PI; return [Math.cos(a) * hw, spring + Math.sin(a) * hw]; }), [hw, spring], [hw, 0], [-hw, 0]];
    t.T.tube(edge.map(([x, z]) => [x, hd - 0.007, z]), 0.004, CHROME, { steps: 96, sides: 6, dome: false, mat: 'metal' }); // the polished edge
    t.T.path(edge.map(([x, z]) => [x, hd - 0.003, z]));
  }

  /* ---------- vanities ---------- */
  const stone = (t, x0, x1, y0, y1, z0, z1, c = MARBLE) => t.box(x0, y0, x1, y1, z0, z1, c, { mat: 'veined' });
  const trap = (t, x, y, z) => t.T.tube([[x, y, z], [x, y, z - 0.1], [x, y - 0.03, z - 0.13], [x, -t.hd, z - 0.13]], 0.018, CHROME, { steps: 12, sides: 10, dome: false });
  /* A thin square-cornered vessel basin standing on a counter. */
  function vessel(t, cx, cy, hx, hy, z, high = 0.13) {
    const outer = oblong(cx, cy, hx, hy, 0.05), inner = oblong(cx, cy, hx - 0.012, hy - 0.012, 0.042);
    t.T.skin([level(oblong(cx, cy, hx - 0.03, hy - 0.03, 0.04), z), level(oblong(cx, cy, hx - 0.006, hy - 0.006, 0.048), z + 0.02), level(outer, z + high)], CERAMIC, { mat: 'gloss', caps: false, inkRows: [0, 2] });
    lip(t, outer, inner, z + high - 0.008, z + high, CERAMIC);
    t.T.skin([level(oblong(cx, cy, hx - 0.06, hy - 0.05, 0.03), z + 0.028), level(oblong(cx, cy, hx - 0.025, hy - 0.025, 0.04), z + 0.05), level(inner, z + high)], '#f1f0ec', { mat: 'gloss', caps: false, inkRows: [0] });
    t.prism(oblong(cx, cy, hx - 0.059, hy - 0.049, 0.03), z + 0.018, z + 0.029, '#f1f0ec', { bare: true });
    t.round(cx, cy, 0.022, 0.022, z + 0.029, z + 0.033, BRASS);
  }
  /* Oak on slim legs: a door at one end, two stacks of three drawers, a stone top and a square vessel basin. */
  function legvanity(kit) {
    const t = tools(kit), { el, w, hw, hd, box, tap } = t, wood = own(el, OAK), TOPZ = 0.8, FOOT = 0.2, yf = hd - 0.028;
    if (!D().hollow(box, t.round, -hw + 0.01, -hd, hw - 0.01, yf, FOOT, TOPZ - 0.03, wood)) box(-hw + 0.01, -hd, hw - 0.01, yf, FOOT, TOPZ - 0.03, wood, { mat: 'grain' });
    for (const x of [-hw + 0.035, hw - 0.035]) for (const y of [-hd + 0.04, hd - 0.05]) turned(t, x, y, 0, [[0.012, 0], [0.014, 0.012], [0.022, FOOT]], wood, { mat: 'grain', sides: 12 });
    const door = Math.min(0.4, w * 0.34), rest = (w - 0.04 - door) / 2, hgt = (TOPZ - 0.03 - FOOT - 0.02) / 3;
    face(t, -hw + 0.02, door - 0.004, FOOT + 0.01, TOPZ - 0.04, yf, wood, 'right');
    for (let c = 0; c < 2; c++) for (let i = 0; i < 3; i++) face(t, -hw + 0.02 + door + c * rest + 0.002, rest - 0.004, FOOT + 0.012 + i * hgt, FOOT + 0.008 + (i + 1) * hgt, yf, wood, 'drawer');
    stone(t, -hw, hw, -hd, hd, TOPZ - 0.03, TOPZ);
    const cx = w > 1 ? hw * 0.22 : 0, hx = Math.min(0.27, w * 0.3);
    vessel(t, cx, 0.02, hx, Math.min(0.185, hd - 0.06), TOPZ);
    tap(cx, -0.16, TOPZ + 0.02, 'wall', BRASS);
    bottle(t, -hw + 0.13, -0.05, TOPZ, 4); bottle(t, -hw + 0.22, 0.03, TOPZ, 8);
  }
  /* Walnut hung on the wall, with a round vessel basin. */
  function roundvanity(kit) {
    const t = tools(kit), { el, w, hw, hd, box, tap } = t, wood = own(el, WALNUT), TOPZ = 0.5, yf = hd - 0.028;
    box(-hw, -hd, hw, yf, 0.06, TOPZ - 0.035, wood, { mat: 'grain' });
    face(t, -hw + 0.004, w - 0.008, 0.064, 0.262, yf, wood, 'drawer');
    face(t, -hw + 0.004, w - 0.008, 0.266, TOPZ - 0.04, yf, wood, 'drawer');
    box(-hw, -hd, hw, hd + 0.005, TOPZ - 0.035, TOPZ, shade(wood, 1.08), { mat: 'grain' });
    const r = Math.min(0.2, hd - 0.055, hw - 0.08);
    turned(t, 0, 0.02, TOPZ, [[r * 0.34, 0], [r * 0.7, 0.012], [r * 0.93, 0.055], [r, 0.135], [r - 0.012, 0.137], [r * 0.87, 0.07], [r * 0.6, 0.032], [0.022, 0.022]], CERAMIC, { sides: 40, caps: false, inkRows: [0, 3, 4] });
    t.round(0, 0.02, 0.022, 0.022, TOPZ + 0.019, TOPZ + 0.025, BRASS);
    tap(0, -0.16, TOPZ + 0.02, 'wall', BRASS);
    bottle(t, -hw + 0.11, -0.06, TOPZ, 3); roll(t, hw - 0.16, -0.02, TOPZ, 0.22, 0.045, '#eee7da');
  }
  /* Oak hung on the wall: two wide drawers under a white top with the basin moulded into it. */
  function slabvanity(kit) {
    const t = tools(kit), { el, w, hw, hd, box, tap } = t, wood = own(el, PALE), TOPZ = 0.56, yf = hd - 0.028;
    box(-hw, -hd, hw, yf, 0.05, TOPZ - 0.15, wood, { mat: 'grain' });
    for (const [a, b] of [[-hw, -hw + 0.02], [hw - 0.02, hw]]) box(a, -hd, b, yf, TOPZ - 0.15, TOPZ - 0.035, wood, { mat: 'grain' });
    face(t, -hw + 0.004, w - 0.008, 0.054, 0.284, yf, wood, 'drawer');
    face(t, -hw + 0.004, w - 0.008, 0.288, TOPZ - 0.04, yf, wood, 'drawer');
    const bx = Math.min(0.28, hw - 0.1), by = Math.min(0.155, hd - 0.085), cy = 0.035;
    const outer = oblong(0, 0, hw, hd, 0.006), inner = oblong(0, cy, bx, by, 0.09);
    lip(t, outer, inner, TOPZ - 0.045, TOPZ, CERAMIC);
    t.T.skin([level(oblong(0, cy, bx - 0.08, by - 0.06, 0.05), TOPZ - 0.11), level(oblong(0, cy, bx - 0.025, by - 0.02, 0.08), TOPZ - 0.095), level(inner, TOPZ - 0.004)], '#f1f0ec', { mat: 'gloss', caps: false, inkRows: [0, 2] });
    t.prism(oblong(0, cy, bx - 0.079, by - 0.059, 0.05), TOPZ - 0.122, TOPZ - 0.109, '#f1f0ec', { bare: true });
    t.round(0, cy, 0.022, 0.022, TOPZ - 0.109, TOPZ - 0.105, CHROME);
    tap(0, -hd + 0.055, TOPZ, 'basin', BRASS);
    bottle(t, -hw + 0.1, -0.05, TOPZ, 9); bottle(t, hw - 0.11, -0.04, TOPZ, 5);
  }

  /* ---------- the bath ---------- */
  /* A deep soaking tub set in an alcove: a wide rim, a basin that slopes at the back, and a flat or tiled front. */
  function alcovetub(kit) {
    const t = tools(kit), { el, hw, hd, w, box, round } = t, s = unitOf(el), RIM = el.tall > 0 ? el.tall : 0.56, white = own(el, CERAMIC);
    const outer = oblong(0, 0, hw, hd, 0.015), inner = oblong(0, 0.01, hw - 0.075, hd - 0.085, 0.2);
    lip(t, outer, inner, RIM - 0.045, RIM, white);
    const ring = (dx0, dx1, dy, r, z) => level(oblong((dx0 - dx1) / 2, 0.01, hw - 0.075 - (dx0 + dx1) / 2, hd - 0.085 - dy, r), z);
    t.T.skin([ring(0.26, 0.09, 0.09, 0.12, 0.1), ring(0.19, 0.05, 0.05, 0.14, 0.13), ring(0.1, 0.025, 0.02, 0.18, RIM - 0.2), ring(0, 0, 0, 0.2, RIM - 0.005)], '#f4f4f1', { mat: 'gloss', caps: false, inkRows: [0, 3] });
    t.prism(oblong(0.085, 0.01, hw - 0.25, hd - 0.174, 0.12), 0.085, 0.101, '#f4f4f1', { bare: true });
    // the front, down to the floor
    if (s.apron === 'tiled') {
      box(-hw, hd - 0.04, hw, hd - 0.012, 0, RIM - 0.045, '#cfc6b6');
      const n = Math.max(2, Math.round(w / 0.3)), each = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
        const h = (RIM - 0.045) / 2;
        box(-hw + i * each + 0.002, hd - 0.012, -hw + (i + 1) * each - 0.002, hd, j * h + 0.002, (j + 1) * h - 0.002, shade('#ddd2c0', 0.97 + 0.06 * seeded(i * 7 + j)), { mat: 'veined' });
      }
    } else {
      box(-hw, hd - 0.03, hw, hd - 0.006, 0, RIM - 0.045, white);
      box(-hw + 0.05, hd - 0.006, hw - 0.05, hd, 0.05, RIM - 0.09, white); // a raised panel
    }
    for (const x of [-hw, hw - 0.025]) box(x, -hd, x + 0.025, hd - 0.03, 0, RIM - 0.045, white);
    round(hw - 0.3, 0.01, 0.03, 0.03, 0.101, 0.105, BRASS); // the waste
    t.rod([hw - 0.082, 0.01, RIM - 0.13], [hw - 0.098, 0.01, RIM - 0.13], 0.032, 0.032, BRASS); // and the overflow
    if (s.tap === 'none') return;
    // taps on the deck at the back: a spout, two turning handles, and a hand shower lying in its cradle
    const y = -hd + 0.042, x = hw - 0.42;
    t.T.tube([[x, y, RIM], [x, y, RIM + 0.1], [x, y + 0.05, RIM + 0.135], [x, y + 0.14, RIM + 0.11], [x, y + 0.15, RIM + 0.075]], 0.016, BRASS, { steps: 16, sides: 14, mat: 'metal' });
    for (const dx of [-0.11, 0.11]) { turned(t, x + dx, y, RIM, [[0.028, 0], [0.028, 0.008], [0.016, 0.018], [0.016, 0.045], [0.022, 0.055], [0.008, 0.062]], BRASS); t.rod([x + dx - 0.035, y, RIM + 0.052], [x + dx + 0.035, y, RIM + 0.052], 0.0055, 0.0055, BRASS); }
    turned(t, x + 0.21, y, RIM, [[0.022, 0], [0.022, 0.02], [0.016, 0.03]], BRASS);
    t.T.tube([[x + 0.21, y, RIM + 0.03], [x + 0.21, y + 0.005, RIM + 0.13], [x + 0.21, y + 0.035, RIM + 0.19]], 0.012, BRASS, { steps: 10, sides: 12 });
    t.T.tube([[x + 0.21, y + 0.03, RIM + 0.185], [x + 0.21, y + 0.055, RIM + 0.215]], 0.028, BRASS, { steps: 2, sides: 16, dome: false });
  }
  /* A fixed pane on the rim of the bath, held by a brass channel at the wall end. */
  function bathscreen(kit) {
    const t = tools(kit), { el, hw, box } = t, tall = el.tall > 0 ? el.tall : 1.4;
    box(-hw, -0.005, hw, 0.005, 0.01, tall, GLASSY, { alpha: 0.2 });
    box(-hw, -0.014, -hw + 0.022, 0.014, 0, tall, BRASS, { mat: 'metal' });
    box(-hw + 0.022, -0.008, hw, 0.008, 0, 0.012, BRASS, { mat: 'metal' });
    t.rod([hw - 0.01, 0, tall], [-hw, 0, tall], 0.004, 0.004, BRASS);
    t.line([hw, 0, 0.012], [hw, 0, tall]); t.line([hw * 0.1, 0.006, tall * 0.55], [hw * 0.55, 0.006, tall * 0.8]); t.line([hw * 0.25, 0.006, tall * 0.5], [hw * 0.5, 0.006, tall * 0.64]);
  }
  /* A rose seen from below: a thin disc with its rings of jets. */
  function rose(t, x, y, z, r, c) {
    turned(t, x, y, z, [[r * 0.96, 0], [r, 0.006], [r, 0.016], [r * 0.5, 0.026], [0.02, 0.04]], c, { sides: 32, mat: 'metal', inkRows: [0, 2] });
    for (const q of [0.3, 0.55, 0.8]) t.T.path(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [x + Math.cos(a) * r * q, y + Math.sin(a) * r * q, z - 0.001]; }));
  }
  const flange = (t, x, z, c, r = 0.035) => t.rod([x, -t.hd, z], [x, -t.hd + 0.014, z], r, r, c);
  /* A rain head out from the wall on its arm. */
  function rainarm(kit) {
    const t = tools(kit), { el, hw, hd } = t, c = own(el, BRONZE), y = hd - hw;
    flange(t, 0, 0.12, c);
    t.T.tube([[0, -hd, 0.12], [0, y - 0.05, 0.12], [0, y, 0.1], [0, y, 0.045]], 0.012, c, { steps: 20, sides: 14, dome: false, mat: 'metal' });
    rose(t, 0, y, 0, hw, c);
  }
  /* A slide rail with a hand shower and its hose; with a rain head over it, a shower column. */
  const showerrail = (column) => (kit) => {
    const t = tools(kit), { el, hd } = t, c = own(el, BRASS), y = -hd + 0.06, top = column ? 1.25 : 0.62;
    t.rod([0, y, 0.12], [0, y, top], 0.011, 0.011, c);
    for (const z of [0.14, top - 0.02]) t.rod([0, -hd, z], [0, y, z], 0.014, 0.014, c);
    const hold = column ? 0.55 : 0.46;
    t.rod([-0.025, y, hold], [0.025, y, hold], 0.018, 0.018, c);
    t.T.tube([[0.028, y + 0.02, hold - 0.07], [0.03, y + 0.035, hold + 0.04], [0.032, y + 0.07, hold + 0.1]], 0.012, c, { steps: 10, sides: 12, mat: 'metal' });
    t.T.tube([[0.032, y + 0.062, hold + 0.092], [0.033, y + 0.088, hold + 0.12]], 0.038, c, { steps: 2, sides: 20, dome: false, mat: 'metal' });
    t.T.tube([[0.028, y + 0.02, hold - 0.075], [0.06, y + 0.08, hold - 0.34], [0.03, y + 0.07, -0.02], [-0.04, y + 0.02, 0.04], [-0.02, -hd + 0.03, 0.14]], 0.0075, c, { steps: 36, sides: 8 });
    t.box(-0.07, -hd, 0.07, -hd + 0.028, 0.11, 0.17, c, { mat: 'metal' });
    for (const x of [-0.095, 0.095]) t.rod([x - 0.022, -hd + 0.03, 0.14], [x + 0.022, -hd + 0.03, 0.14], 0.024, 0.024, c);
    if (!column) return;
    const out = 0.36;
    t.T.tube([[0, y, top], [0, y + 0.03, top + 0.06], [0, y + 0.12, top + 0.08], [0, y + out, top + 0.07], [0, y + out, top + 0.02]], 0.011, c, { steps: 24, sides: 12, dome: false, mat: 'metal' });
    rose(t, 0, y + out, top - 0.02, 0.12, c);
  };

  /* ---------- walls and what is fixed to them ---------- */
  /* A wall faced in tile from end to end, cut round any window in it. */
  const TILES = { beige: '#dccfba', reed: '#e3d9c6', flute: '#ded3bf', square: '#f0ede4' };
  function walltile(kit) {
    const t = tools(kit), { el, hw, hd, w, box } = t, kind = unitOf(el).tile || 'beige', c = own(el, TILES[kind] || TILES.beige);
    const tall = el.tall > 0 ? el.tall : 2.4384, base = t.k.base;
    let parts = [[-hw, hw, 0, tall]];
    for (const cut of (el.join && el.join.cuts) || []) {
      const lo = cut.z0 - base, hi = cut.z1 - base;
      parts = parts.flatMap(([a, b, p, q]) => (cut.x1 <= a || cut.x0 >= b || hi <= p || lo >= q ? [[a, b, p, q]]
        : [[a, cut.x0, p, q], [cut.x1, b, p, q], [Math.max(a, cut.x0), Math.min(b, cut.x1), p, lo], [Math.max(a, cut.x0), Math.min(b, cut.x1), hi, q]]));
    }
    parts = parts.filter(([a, b, p, q]) => b - a > 0.004 && q - p > 0.004);
    const y0 = -hd, y1 = -hd + 0.006;
    for (const [a, b, p, q] of parts) box(a, y0, b, y1, p, q, shade(c, kind === 'reed' ? 0.72 : kind === 'flute' ? 0.8 : 0.76), { bare: true });
    const clip = (x0, x1, z0, z1, draw) => { for (const [a, b, p, q] of parts) { const u = Math.max(a, x0), v = Math.min(b, x1), r = Math.max(p, z0), s = Math.min(q, z1); if (v - u > 0.005 && s - r > 0.005) draw(u, v, r, s); } };
    if (kind === 'reed' || kind === 'flute') { // upright half-rounds, side by side
      const each = w / Math.max(2, Math.round(w / (kind === 'reed' ? 0.038 : 0.022)));
      for (let x = -hw, i = 0; x < hw - 0.001; x += each, i++) {
        clip(x + (kind === 'reed' ? 0.0028 : 0.0016), x + each - (kind === 'reed' ? 0.0028 : 0.0016), 0, tall, (u, v, r, s) => {
          const half = (v - u) / 2, cx = (u + v) / 2;
          t.prism([[u, y1], ...[0.2, 0.5, 0.8].map((a) => [cx - Math.cos(a * Math.PI) * half, y1 + Math.sin(a * Math.PI) * each * 0.3]), [v, y1]], r, s, shade(c, 0.985 + 0.03 * seeded(i)), { bare: true });
        });
      }
      for (const [a, b, p, q] of parts) for (const z of [p, q]) t.line([a, y1 + each * 0.3, z], [b, y1 + each * 0.3, z]);
      return;
    }
    if (kind === 'square') for (const [a, b, p, q] of parts) for (const z of [p, q]) t.line([a, y1 + 0.006, z], [b, y1 + 0.006, z]); // ruled only round its edge
    const tw = kind === 'square' ? 0.1016 : 0.6096, th = kind === 'square' ? 0.1016 : 1.2192, gap = kind === 'square' ? 0.0025 : 0.001;
    for (let z = 0, j = 0; z < tall - 0.001; z += th, j++) for (let x = -hw, i = 0; x < hw - 0.001; x += tw, i++) {
      clip(x + gap, x + tw - gap, z + gap, z + th - gap, (u, v, r, s) => box(u, y1, v, y1 + 0.006, r, s, shade(c, 0.975 + 0.05 * seeded(i * 31 + j)), kind === 'square' ? { mat: 'gloss', bare: true } : { mat: 'veined' }));
    }
  }
  /* A long niche framed in stone, deep enough for the bottles. */
  function tileniche(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, tall = el.tall > 0 ? el.tall : 0.35, c = own(el, '#d6c8b0'), m = { mat: 'veined' }, f = 0.035;
    box(-hw, -hd, hw, -hd + 0.008, 0, tall, shade(c, 0.82), m);
    box(-hw, -hd, hw, hd, 0, f, c, m); box(-hw, -hd, hw, hd, tall - f, tall, c, m);
    box(-hw, -hd, -hw + f, hd, f, tall - f, c, m); box(hw - f, -hd, hw, hd, f, tall - f, c, m);
    box(-hw + f, hd - 0.02, hw - f, hd - 0.008, tall - f - 0.008, tall - f, GLOW, { bare: true });
    bottles(t, -hw + f, hw * 0.5, -0.005, f, 23);
    roll(t, hw - f - 0.13, 0, f, 0.2, Math.min(0.045, hd - 0.008), '#f0ebe0');
  }
  /* A floating board with bottles, a rolled towel and a sprig in a jar. */
  function bottleshelf(kit) {
    const t = tools(kit), { el, hw, hd, w, box } = t, c = own(el, WHITE);
    box(-hw, -hd, hw, hd, 0, 0.035, c, c === WHITE ? undefined : { mat: 'grain' });
    bottles(t, -hw, -hw + w * 0.5, 0, 0.035, 5);
    roll(t, hw - w * 0.3, 0, 0.035, Math.min(0.24, w * 0.28), 0.048, '#efe8da');
    sprig(t, hw - 0.075, 0, 0.035, 0.14, 7);
  }
  const leaf = (t, a, dir, long, c) => {
    const l = Math.hypot(...dir) || 1, d = dir.map((v) => v / l), side = [-d[1], d[0], 0.25], s = Math.hypot(...side) || 1;
    const tip = a.map((v, i) => v + d[i] * long), mid = a.map((v, i) => v + d[i] * long * 0.45);
    const edge = (k) => mid.map((v, i) => v + (side[i] / s) * long * 0.22 * k);
    t.T.skin([[a, a, a, a], [edge(1), mid.map((v, i) => v + (i === 2 ? 0.003 : 0)), edge(-1), mid], [tip, tip, tip, tip]], c, { mat: 'leaves', caps: false });
    t.T.path([a, mid, tip]); t.T.path([a, edge(1), tip]); t.T.path([a, edge(-1), tip]);
  };
  /* Stems of leaves rising from the mouth of a pot. */
  function stems(t, x, y, z, high, spread, n, seed, leafy = true) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + seeded(seed + i), out = spread * (0.45 + 0.55 * seeded(seed + i * 3)), top = high * (0.6 + 0.4 * seeded(seed + i * 5));
      const pts = [[x, y, z - 0.03], [x + Math.cos(a) * out * 0.3, y + Math.sin(a) * out * 0.3, z + top * 0.55], [x + Math.cos(a) * out, y + Math.sin(a) * out, z + top]];
      t.T.tube(pts, 0.0028, '#7a6a48', { steps: 8, sides: 6 });
      if (!leafy) { // dried seed heads
        t.T.tube([pts[2], [pts[2][0] + Math.cos(a) * 0.015, pts[2][1] + Math.sin(a) * 0.015, pts[2][2] + 0.07]], (u) => 0.004 + 0.016 * Math.sin(Math.PI * Math.min(0.92, u)), ['#d9c29a', '#c9a97c', '#e7d9bb'][i % 3], { steps: 6, sides: 8, mat: 'weave' });
        continue;
      }
      for (let j = 1; j <= 4; j++) {
        const u = j / 4.4, p = pts[1].map((v, k) => v + (pts[2][k] - v) * u), turn = a + (j % 2 ? 1.5 : -1.5);
        leaf(t, p, [Math.cos(turn), Math.sin(turn), 0.55], high * 0.17 + 0.012, j % 2 ? '#6f8a55' : '#819c63');
      }
      leaf(t, pts[2], [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 1], high * 0.17 + 0.012, '#819c63');
    }
  }
  const sprig = (t, x, y, z, high, seed) => { turned(t, x, y, z, [[0.022, 0], [0.033, 0.02], [0.03, 0.055], [0.018, 0.07], [0.022, 0.08]], '#e6ded0'); stems(t, x, y, z + 0.08, high, 0.05, 5, seed); };
  /* A hand towel over a brass hook, falling in folds. */
  function hooktowel(kit) {
    const t = tools(kit), { el, hw, hd } = t, tall = el.tall > 0 ? el.tall : 0.66, c = own(el, '#ded6c6');
    flange(t, 0, tall, BRASS, 0.022);
    t.T.tube([[0, -hd, tall], [0, -hd + 0.05, tall - 0.006], [0, -hd + 0.062, tall + 0.022]], 0.006, BRASS, { steps: 10, sides: 8 });
    const sec = (u, half, deep, fold) => {
      const y = -hd + 0.012 + deep, z = tall - 0.012 - u * (tall - 0.02), n = 16;
      return Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU, x = Math.cos(a) * half, face = Math.sin(a);
        return [x, y + face * deep + (face > 0 ? fold * Math.sin((x / hw) * 7 + 1) : 0), z + (u === 1 ? 0.01 * Math.sin(x * 40) : 0)];
      });
    };
    t.T.skin([sec(1, hw, 0.014, 0.014), sec(0.7, hw * 0.92, 0.018, 0.018), sec(0.3, hw * 0.62, 0.02, 0.016), sec(0.08, hw * 0.3, 0.022, 0.008), sec(0, hw * 0.16, 0.012, 0)], c, { mat: 'weave', inkRows: [0, 4], inkCols: [0, 8] });
    for (const u of [0.84, 0.88]) t.T.path(sec(u, hw * 0.97, 0.018, 0.015).slice(0, 9).map(([x, y, z]) => [x, y + 0.001, z]));
  }
  /* Three rolled towels stacked. */
  function towelstack(kit) {
    const t = tools(kit), { el, w, hd } = t, c = own(el, '#eee7d9'), r = Math.min(0.065, hd);
    roll(t, 0, -r * 0.98, 0, w, r, c); roll(t, 0, r * 0.98, 0, w, r, shade(c, 0.95)); roll(t, 0, 0, r * 1.74, w, r, c);
  }
  /* A board with a light under its front edge, set with plates, jars, glasses and bowls. */
  function dressed(t, x0, x1, y0, y1, z, c, row) {
    t.box(x0, y0, x1, y1, z, z + 0.04, c, { mat: 'grain' });
    t.box(x0 + 0.02, y1 - 0.05, x1 - 0.02, y1 - 0.03, z - 0.006, z, GLOW, { bare: true });
    const top = z + 0.04, y = (y0 + y1) / 2, m = Math.max(2, Math.floor((x1 - x0) / 0.2)), each = (x1 - x0 - 0.04) / m;
    for (let j = 0; j < m; j++) {
      const x = x0 + 0.02 + each * (j + 0.5), kind = Math.floor(seeded(row * 9 + j * 4 + 1) * 4);
      if (kind === 0) for (let q = 0; q < 4; q++) turned(t, x, y, top + q * 0.011, [[0.045, 0], [0.078, 0.008], [0.08, 0.011]], CERAMIC, { sides: 20 });
      else if (kind === 1) turned(t, x, y, top, [[0.035, 0], [0.055, 0.03], [0.052, 0.09], [0.028, 0.115], [0.03, 0.13]], j % 2 ? '#c9b59a' : '#e9e4d8', { sides: 20 });
      else if (kind === 2) for (const dx of [-0.035, 0.035]) turned(t, x + dx, y + 0.01, top, [[0.022, 0], [0.028, 0.085], [0.03, 0.1]], GLASSY, { sides: 14, alpha: 0.35, caps: false });
      else turned(t, x, y, top, [[0.035, 0], [0.07, 0.035], [0.082, 0.065], [0.076, 0.066], [0.03, 0.02]], '#a9785a', { sides: 22 });
    }
  }
  /* Floating oak boards with a light under each. */
  function litshelves(kit) {
    const t = tools(kit), { el, hw, hd } = t, c = own(el, OAK), n = unitOf(el).count || 3, tall = el.tall > 0 ? el.tall : 0.8;
    const gap = (tall - 0.04) / Math.max(1, n - 1);
    for (let i = 0; i < n; i++) dressed(t, -hw, hw, -hd, hd, i * gap, c, i);
  }
  /* A butler's pantry behind an oak-cased arch: small glazed tiles, lit shelves and a little counter. */
  function archpantry(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, wood = own(el, OAK), tall = el.tall > 0 ? el.tall : 2.4384, PLASTER = '#f1ede5';
    const r = hw - 0.09, spring = Math.min(tall - 0.12, 2.28) - r, yf = hd - 0.02, inner = hw - 0.03;
    box(-hw, -hd, hw, -hd + 0.01, 0, tall, '#d9d3c4', { bare: true });
    const s = 0.1016, n = Math.round((inner * 2) / s), each = (inner * 2) / n;
    for (let z = 0.914, j = 0; z < tall - 0.2; z += s, j++) for (let i = 0; i < n; i++) box(-inner + i * each + 0.002, -hd + 0.01, -inner + (i + 1) * each - 0.002, -hd + 0.017, z + 0.002, z + s - 0.002, shade('#efebe0', 0.95 + 0.08 * seeded(i * 17 + j * 5)), { mat: 'gloss', bare: true });
    for (const x of [-hw, inner]) box(x, -hd + 0.01, x + 0.03, yf, 0, tall, PLASTER);
    // the counter and the cupboard under it
    box(-inner, -hd + 0.017, inner, yf - 0.05, 0.1, 0.874, shade(wood, 0.9));
    box(-inner, -hd + 0.017, inner, yf - 0.1, 0, 0.1, shade(wood, 0.6));
    const doors = 2, dw = (inner * 2) / doors;
    for (let i = 0; i < doors; i++) { face(t, -inner + i * dw + 0.003, dw - 0.006, 0.68, 0.87, yf - 0.05, wood, 'drawer'); face(t, -inner + i * dw + 0.003, dw - 0.006, 0.104, 0.672, yf - 0.05, wood, i ? 'left' : 'right'); }
    stone(t, -inner, inner, -hd + 0.017, yf - 0.02, 0.874, 0.914);
    for (const [z, row] of [[1.36, 1], [1.74, 2]]) dressed(t, -inner, inner, -hd + 0.017, -hd + 0.28, z, wood, row);
    turned(t, -inner + 0.18, -0.02, 0.914, [[0.06, 0], [0.09, 0.05], [0.085, 0.17], [0.045, 0.2], [0.05, 0.22]], '#d9cdb8');
    stems(t, -inner + 0.18, -0.02, 1.12, 0.22, 0.11, 6, 12);
    box(inner - 0.34, -0.14, inner - 0.08, 0.08, 0.914, 0.934, wood, { mat: 'grain' });
    ball(t, inner - 0.27, -0.03, 0.934, 0.035, '#e2862b'); ball(t, inner - 0.18, 0, 0.934, 0.035, '#ea9a36');
    // the plaster front with its arched mouth, and the oak casing round it
    const arc = (x) => spring + Math.sqrt(Math.max(0, r * r - x * x));
    for (const x of [-hw, r]) box(x, yf, x + hw - r, hd, 0, tall, PLASTER, { bare: true });
    const m = 48;
    for (let i = 0; i < m; i++) {
      const a = -r + (i / m) * r * 2, b = -r + ((i + 1) / m) * r * 2, z = Math.min(arc(a), arc(b));
      box(a, yf, b, hd, z, tall, PLASTER, { bare: true });
    }
    t.line([-hw, hd, 0], [-hw, hd, tall]); t.line([hw, hd, 0], [hw, hd, tall]); t.line([-hw, hd, tall], [hw, hd, tall]);
    const path = (q) => [[-q, hd, 0], [-q, hd, spring], ...Array.from({ length: 25 }, (_, i) => { const a = Math.PI - (i / 24) * Math.PI; return [Math.cos(a) * q, hd, spring + Math.sin(a) * q]; }), [q, hd, spring], [q, hd, 0]];
    t.T.tube(path(r + 0.025), 0.034, wood, { steps: 96, sides: 10, squash: 0.55, dome: false, mat: 'grain' });
    for (const q of [r - 0.012, r + 0.062]) t.T.path(path(q).map(([x, y, z]) => [x, y + 0.012, z]));
  }

  /* ---------- a stool, an island and what goes on them ---------- */
  /* A counter stool in dark wood: a dished seat, splayed turned legs, stretchers, and a low spindle back. */
  function spindlestool(kit) {
    const t = tools(kit), { el, hw, hd } = t, wood = own(el, DARK), g = { mat: 'grain' }, SEAT = 0.65, rx = hw - 0.02, ry = hd - 0.03;
    const feet = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const leg = (sx, sy, u) => [sx * (rx - 0.055 + 0.045 * (1 - u)), sy * (ry - 0.06 + 0.045 * (1 - u)), u * (SEAT - 0.03)];
    for (const [sx, sy] of feet) t.T.tube([leg(sx, sy, 0), leg(sx, sy, 0.45), leg(sx, sy, 1)], (u) => 0.016 + 0.008 * Math.sin(Math.PI * u) - 0.002 * u, wood, { ...g, steps: 10, sides: 12 });
    for (let i = 0; i < 4; i++) { const [a, b] = feet[i], [c, d] = feet[(i + 1) % 4], u = i % 2 ? 0.42 : (i === 2 ? 0.24 : 0.34); t.T.tube([leg(a, b, u), leg(c, d, u)], 0.01, wood, { ...g, steps: 2, sides: 10 }); }
    t.T.skin([[SEAT - 0.04, 0.86], [SEAT - 0.028, 0.98], [SEAT - 0.006, 1], [SEAT, 0.95], [SEAT - 0.012, 0.6]].map(([z, k]) => level(oblong(0, 0.01, rx * k, ry * k, Math.min(rx, ry) * k * 0.75, 7), z)), wood, { ...g, inkRows: [1, 2] });
    t.prism(oblong(0, 0.01, rx * 0.6, ry * 0.6, rx * 0.45, 7), SEAT - 0.02, SEAT - 0.012, wood, { bare: true });
    const rail = (u) => { const a = Math.PI * (1 + u); return [Math.cos(a) * rx * 0.98, -ry * 0.2 + Math.sin(a) * ry * 0.85]; };
    for (let i = 0; i <= 6; i++) {
      const [x, y] = rail(0.08 + (i / 6) * 0.84), thick = i === 0 || i === 6 ? 0.014 : 0.0085;
      t.T.tube([[x * 0.9, y * 0.9, SEAT - 0.01], [x, y - 0.03, SEAT + 0.27]], thick, wood, { ...g, steps: 4, sides: 10 });
    }
    t.T.tube(Array.from({ length: 13 }, (_, i) => { const [x, y] = rail(0.04 + (i / 12) * 0.92); return [x, y - 0.03, SEAT + 0.27]; }), 0.024, wood, { ...g, steps: 30, sides: 12, squash: 0.62 });
  }
  /* A baluster-turned leg. */
  const turnedleg = (t, x, y, high, c) => {
    turned(t, x, y, 0, [[0.028, 0], [0.04, 0.03], [0.028, 0.065], [0.036, 0.09], [0.05, 0.2], [0.052, 0.27], [0.034, 0.4], [0.028, 0.5], [0.04, 0.56], [0.03, 0.6], [0.042, 0.64]], c, { mat: 'grain', sides: 20, inkRows: [0, 2, 3, 8, 10] });
    t.box(x - 0.046, y - 0.046, x + 0.046, y + 0.046, 0.64, high, c, { mat: 'grain' });
  };
  /* A walnut island like a work table: turned legs, drawers and doors on the working side, marble over all. */
  function turnisland(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, wood = own(el, DARK), TOPZ = 0.9144, high = TOPZ - 0.04;
    D().setHardware({ ...el, pullStyle: el.pullStyle || 'cup' }, t.k.base);
    for (const x of [-hw + 0.085, hw - 0.085]) for (const y of [-hd + 0.085, hd - 0.085]) turnedleg(t, x, y, high, wood);
    const x0 = -hw + 0.135, x1 = hw - 0.135, yb = -hd + 0.34, yf = hd - 0.1;
    box(x0, yb, x1, yf, 0.16, high, wood, { mat: 'grain' });
    box(x0, yb, x1, yf + 0.03, 0.13, 0.16, shade(wood, 1.1), { mat: 'grain' });
    for (const y of [-hd + 0.07, hd - 0.1]) box(-hw + 0.13, y, hw - 0.13, y + 0.03, high - 0.09, high, wood, { mat: 'grain' }); // aprons
    for (const x of [-hw + 0.07, hw - 0.1]) box(x, -hd + 0.13, x + 0.03, hd - 0.13, high - 0.09, high, wood, { mat: 'grain' });
    const n = Math.max(2, Math.round((x1 - x0) / 0.45)), each = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      face(t, x0 + i * each + 0.004, each - 0.008, high - 0.19, high - 0.008, yf, wood, 'drawer');
      face(t, x0 + i * each + 0.004, each - 0.008, 0.166, high - 0.198, yf, wood, i % 2 ? 'left' : 'right');
    }
    stone(t, -hw, hw, -hd, hd, high, TOPZ);
  }
  /* A black footed bowl of oranges. */
  function fruitbowl(kit) {
    const t = tools(kit), { el, hw } = t, r = hw, c = own(el, '#2c2b2a');
    turned(t, 0, 0, 0, [[r * 0.45, 0], [r * 0.4, 0.015], [r * 0.6, 0.03], [r * 0.92, 0.065], [r, 0.095], [r * 0.95, 0.096], [r * 0.82, 0.06], [r * 0.35, 0.035]], c, { sides: 36, caps: false, inkRows: [0, 4, 5] });
    t.round(0, 0, r * 0.42, r * 0.42, 0.028, 0.038, c);
    const q = r * 0.28, spots = [[-1.7, -0.5, 0], [0, -1.6, 0], [1.7, -0.4, 0], [1, 1.35, 0], [-0.95, 1.3, 0], [0, 0, 0.45], [-0.8, -0.2, 1.4], [0.85, 0.1, 1.45]];
    spots.forEach(([a, b, z], i) => { ball(t, a * q, b * q, 0.042 + z * q, q, i % 3 ? '#e2862b' : '#ea9a36', { mat: 'leather' }); ball(t, a * q, b * q, 0.042 + z * q + q * 1.93, 0.006, '#5d6b33'); });
  }
  /* A jug with long leafy branches. */
  function branchjug(kit) {
    const t = tools(kit), { el, hw } = t, c = own(el, BRASS), r = Math.min(0.09, hw * 0.4), tall = el.tall > 0 ? el.tall : 0.75, neck = Math.min(0.27, tall * 0.4);
    turned(t, 0, 0, 0, [[r * 0.7, 0], [r * 0.95, neck * 0.18], [r, neck * 0.42], [r * 0.6, neck * 0.72], [r * 0.48, neck * 0.86], [r * 0.66, neck]], c, { sides: 30, mat: c === BRASS ? 'metal' : 'gloss', inkRows: [0, 3, 5] });
    t.T.tube([[r * 0.55, 0, neck * 0.92], [r * 1.35, 0, neck * 0.86], [r * 1.38, 0, neck * 0.5], [r * 0.92, 0, neck * 0.32]], 0.009, c, { steps: 16, sides: 8 });
    stems(t, 0, 0, neck, tall - neck, hw * 0.92, 7, 3);
  }
  /* A ceramic vase of dried flowers. */
  function dryvase(kit) {
    const t = tools(kit), { el, hw } = t, c = own(el, '#d8cdbb'), r = Math.min(0.075, hw * 0.55), tall = el.tall > 0 ? el.tall : 0.55, neck = tall * 0.38;
    turned(t, 0, 0, 0, [[r * 0.6, 0], [r, neck * 0.3], [r * 0.95, neck * 0.55], [r * 0.45, neck * 0.82], [r * 0.4, neck * 0.94], [r * 0.52, neck]], c, { sides: 28, mat: 'stone' });
    stems(t, 0, 0, neck, tall - neck - 0.06, hw * 0.9, 9, 19, false);
  }
  /* A case on wheels and a handbag, to leave about. */
  const suitcase = (kit) => { const t = tools(kit), { el, w, h } = t; case_(t, 0, 0, 0, w, h - 0.015, el.tall > 0 ? el.tall : 0.66, own(el, '#cfc6b4')); };
  const handbag = (kit) => { const t = tools(kit), { el, w } = t; bag(t, 0, 0, 0, own(el, '#8a5a3a'), w / 0.32); };

  /* A kettle on its base: a rounded steel body, a lidded top, a spout in front and a handle behind. */
  function kettle(kit) {
    const t = tools(kit), { el, w } = t, c = own(el, '#c9ccce'), r = Math.min(0.085, w * 0.4);
    turned(t, 0, 0, 0, [[r * 1.05, 0], [r * 1.05, 0.022]], BLACK);
    turned(t, 0, 0, 0.022, [[r * 0.96, 0], [r, 0.02], [r * 0.93, 0.1], [r * 0.72, 0.17], [r * 0.5, 0.188]], c, { mat: own(el, '') ? 'gloss' : 'metal' });
    turned(t, 0, 0, 0.21, [[r * 0.46, 0], [r * 0.32, 0.012], [0.012, 0.018], [0.016, 0.032], [0.002, 0.038]], BLACK);
    t.T.tube([[0, r * 0.8, 0.09], [0, r * 1.25, 0.15], [0, r * 1.5, 0.2]], 0.011, c, { steps: 10, sides: 10, mat: 'metal' });
    t.T.tube([[0, -r * 0.55, 0.205], [0, -r * 1.35, 0.225], [0, -r * 1.45, 0.12], [0, -r * 0.92, 0.06]], 0.012, BLACK, { steps: 20, sides: 10 });
  }
  /* A drip coffee maker: a tank at the back, a head over a glass pot on its plate. */
  function coffeemaker(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, c = own(el, '#2f3032'), r = Math.min(hw - 0.025, 0.065);
    box(-hw, -hd, hw, -hd + 0.09, 0, 0.34, c);
    box(-hw, -hd + 0.09, hw, hd, 0, 0.035, c);
    box(-hw, -hd + 0.09, hw, hd - 0.02, 0.24, 0.34, c);
    box(-hw + 0.03, hd - 0.02, hw - 0.03, hd - 0.017, 0.265, 0.315, CHROME);
    const y = hd - r - 0.018;
    turned(t, 0, y, 0.035, [[r * 0.8, 0], [r, 0.02], [r * 0.92, 0.09], [r * 0.62, 0.13]], '#5a3a26'); // the pot, with coffee in it
    turned(t, 0, y, 0.165, [[r * 0.66, 0], [r * 0.6, 0.016], [0.004, 0.02]], c);
    t.T.tube([[r * 0.7, y, 0.15], [r * 1.35, y, 0.135], [r * 1.3, y, 0.07], [r * 0.95, y, 0.055]], 0.008, c, { steps: 14, sides: 8 });
  }
  /* A round wall clock, its back on the wall, showing ten past ten. */
  function wallclock(kit) {
    const t = tools(kit), { el, hw, hd } = t, rim = own(el, BRASS), r = hw, mid = r;
    const ring = (radius) => Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU; return [Math.cos(a) * radius, hd - 0.006, mid + Math.sin(a) * radius]; });
    t.rod([0, -hd, mid], [0, hd - 0.012, mid], r * 0.94, r * 0.94, rim, { sides: 40 });
    t.rod([0, hd - 0.012, mid], [0, hd - 0.009, mid], r * 0.86, r * 0.86, CERAMIC, { sides: 40 });
    t.T.tube(ring(r * 0.93), r * 0.065, rim, { steps: 48, sides: 10, dome: false, mat: 'metal' });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = i % 3 ? 0.72 : 0.66; t.rod([Math.sin(a) * r * q, hd - 0.008, mid + Math.cos(a) * r * q], [Math.sin(a) * r * 0.78, hd - 0.008, mid + Math.cos(a) * r * 0.78], 0.003, 0.003, BLACK, { sides: 6, ink: false }); }
    for (const [turn, long, thick] of [[-TAU / 6, 0.46, 0.006], [TAU / 6, 0.68, 0.004]]) t.rod([0, hd - 0.005, mid], [Math.sin(turn) * r * long, hd - 0.005, mid + Math.cos(turn) * r * long], thick, thick * 0.6, BLACK, { sides: 8 });
    t.rod([0, hd - 0.009, mid], [0, hd, mid], 0.01, 0.008, rim, { sides: 12 });
  }
  /* A toilet roll on its holder. */
  function paperholder(kit) {
    const t = tools(kit), { el, hw, hd } = t, metal = own(el, CHROME), z = 0.065, y = hd - 0.062;
    t.rod([-hw + 0.012, -hd, z + 0.035], [-hw + 0.012, -hd + 0.012, z + 0.035], 0.024, 0.024, metal, { sides: 20 });
    t.T.tube([[-hw + 0.012, -hd + 0.01, z + 0.035], [-hw + 0.012, y, z], [hw - 0.01, y, z]], 0.007, metal, { steps: 24, sides: 10, mat: 'metal' });
    t.rod([-hw + 0.03, y, z], [hw - 0.018, y, z], 0.056, 0.056, CERAMIC, { sides: 28 });
    t.rod([hw - 0.019, y, z], [hw - 0.016, y, z], 0.021, 0.021, '#b59a74', { sides: 16 });
    t.box(-hw + 0.034, y + 0.052, hw - 0.022, y + 0.056, z - 0.1, z, CERAMIC); // the sheet hanging off the front
  }

  /* ---------- small things for the counter and the shelf ---------- */
  /* A see-through turned solid: the same rows of [radius, height] as turned(). */
  const glassy = (t, x, y, z, rows, c, alpha = 0.35) => t.T.skin(rows.map(([r, h]) => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + h]; })), c, { mat: 'gloss', alpha, caps: false, inkRows: [0, rows.length - 1] });
  function casserole(kit) {
    const t = tools(kit), { el, hw } = t, c = own(el, '#c8642d'), r = hw * 0.8;
    turned(t, 0, 0, 0, [[r * 0.86, 0], [r, 0.02], [r, 0.1], [r * 1.04, 0.11]], c);
    turned(t, 0, 0, 0.11, [[r * 1.04, 0], [r * 0.9, 0.025], [r * 0.4, 0.045], [0.004, 0.048]], c);
    turned(t, 0, 0, 0.156, [[0.012, 0], [0.012, 0.014], [0.026, 0.022], [0.02, 0.03], [0.002, 0.032]], BRASS, { mat: 'metal' });
    for (const s of [-1, 1]) t.T.tube([[s * r, -0.05, 0.088], [s * (r + 0.035), -0.035, 0.092], [s * (r + 0.035), 0.035, 0.092], [s * r, 0.05, 0.088]], 0.011, c, { steps: 14, sides: 8 });
  }
  function saucepan(kit) {
    const t = tools(kit), { el, hw, hd } = t, c = own(el, '#b9bcbf'), r = hw * 0.62, y = -hd + r + 0.005;
    turned(t, 0, y, 0, [[r * 0.94, 0], [r, 0.012], [r, 0.105], [r * 1.05, 0.11]], c, { mat: 'metal' });
    turned(t, 0, y, 0.11, [[r * 1.02, 0], [r * 0.7, 0.022], [0.004, 0.03]], c, { mat: 'metal' });
    turned(t, 0, y, 0.138, [[0.01, 0], [0.022, 0.018], [0.002, 0.026]], BLACK);
    t.T.tube([[0, y + r, 0.092], [0, y + r + 0.05, 0.1], [0, hd - 0.012, 0.104]], 0.012, BLACK, { steps: 12, sides: 10 });
  }
  const beer = (t, x, y, z, c) => {
    turned(t, x, y, z, [[0.03, 0], [0.032, 0.012], [0.032, 0.125], [0.024, 0.15], [0.0125, 0.172], [0.012, 0.205], [0.015, 0.208]], c);
    turned(t, x, y, z + 0.208, [[0.0155, 0], [0.0155, 0.009], [0.004, 0.011]], BRASS, { mat: 'metal' });
    turned(t, x, y, z + 0.05, [[0.0327, 0], [0.0327, 0.055]], '#e9e1c9', { inkRows: [0, 1] });
  };
  const beerbottle = (kit) => { const t = tools(kit); beer(t, 0, 0, 0, own(t.el, '#3f6b3a')); };
  function pintglass(kit) {
    const t = tools(kit), { el } = t;
    turned(t, 0, 0, 0.004, [[0.03, 0], [0.034, 0.08], [0.037, 0.13]], own(el, '#d29a2e'));
    turned(t, 0, 0, 0.134, [[0.037, 0], [0.038, 0.022], [0.012, 0.03]], '#f3ecd9');
    glassy(t, 0, 0, 0, [[0.033, 0], [0.04, 0.12], [0.043, 0.182]], GLASSY);
  }
  function winebottles(kit) {
    const t = tools(kit), { hw, hd } = t;
    for (const [x, y, glass, foil] of [[-hw + 0.055, -hd + 0.06, '#243a22', '#7a2a2a'], [-hw + 0.145, -hd + 0.1, '#b9b46a', BRASS]]) {
      turned(t, x, y, 0, [[0.036, 0], [0.038, 0.012], [0.038, 0.2], [0.028, 0.235], [0.0135, 0.27], [0.013, 0.33], [0.016, 0.335]], glass);
      turned(t, x, y, 0.292, [[0.0145, 0], [0.0165, 0.043], [0.004, 0.046]], foil, { mat: 'metal' });
      turned(t, x, y, 0.07, [[0.0386, 0], [0.0386, 0.085]], '#ece5d2', { inkRows: [0, 1] });
    }
    const gx = hw - 0.08, gy = hd - 0.09;
    turned(t, gx, gy, 0.103, [[0.012, 0], [0.032, 0.022], [0.035, 0.05]], '#6d1f2c');
    glassy(t, gx, gy, 0, [[0.034, 0], [0.005, 0.006], [0.004, 0.09], [0.014, 0.105], [0.035, 0.125], [0.038, 0.155], [0.031, 0.195]], GLASSY);
  }
  function choppingboard(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, wood = own(el, '#b98d5c'), top = 0.032;
    box(-hw, -hd * 0.2, hw, hd, 0, top, wood, { mat: 'grain' });
    ball(t, -hw * 0.35, hd * 0.55, top, 0.036, '#c0392b'); turned(t, -hw * 0.35, hd * 0.55, top + 0.07, [[0.012, 0], [0.002, 0.006]], '#4f7a36');
    box(-0.02, hd * 0.25, hw * 0.75, hd * 0.25 + 0.032, top, top + 0.002, '#c9cdd1', { mat: 'metal' });
    box(hw * 0.75, hd * 0.25 + 0.004, hw * 0.96, hd * 0.25 + 0.026, top, top + 0.016, BLACK);
    const y = -hd * 0.62, r = Math.min(hw * 0.62, hd * 0.34);
    turned(t, 0, y, 0, [[r * 0.45, 0], [r, 0.07], [r * 0.93, 0.072], [r * 0.4, 0.014]], CERAMIC);
    for (const [a, b] of [[-0.25, 0], [0.25, -0.15], [0.05, 0.3]]) ball(t, a * r, y + b * r, 0.02, r * 0.28, '#6f8f3d');
  }
  function oilherbs(kit) {
    const t = tools(kit), { el } = t;
    turned(t, 0, 0, 0.004, [[0.03, 0], [0.032, 0.14], [0.024, 0.18]], own(el, '#b7a83c'));
    stems(t, 0, 0, 0.08, 0.13, 0.014, 3, 11);
    glassy(t, 0, 0, 0, [[0.033, 0], [0.036, 0.16], [0.012, 0.22], [0.012, 0.25]], GLASSY);
    turned(t, 0, 0, 0.25, [[0.015, 0], [0.013, 0.028], [0.002, 0.034]], '#a9825a', { mat: 'grain' });
  }
  function cruet(kit) {
    const t = tools(kit);
    for (const [x, fill] of [[-0.024, '#b7a83c'], [0.024, '#5d2a1e']]) {
      turned(t, x, 0, 0.004, [[0.018, 0], [0.022, 0.07], [0.016, 0.09]], fill);
      glassy(t, x, 0, 0, [[0.021, 0], [0.025, 0.08], [0.008, 0.13], [0.009, 0.165]], GLASSY);
      turned(t, x, 0, 0.165, [[0.011, 0], [0.008, 0.02], [0.002, 0.03]], CHROME, { mat: 'metal' });
    }
  }
  function rosemarypot(kit) {
    const t = tools(kit), { el, hw } = t, r = hw * 0.75;
    turned(t, 0, 0, 0, [[r * 0.75, 0], [r, 0.12], [r * 1.08, 0.122], [r * 1.08, 0.145], [r * 0.9, 0.145]], own(el, '#b8704a'), { mat: 'stone' });
    turned(t, 0, 0, 0.13, [[r * 0.9, 0], [0.002, 0.008]], '#4d3b2c', { mat: 'stone' });
    stems(t, 0, 0, 0.16, 0.19, r * 0.9, 11, 5);
  }
  function canisters(kit) {
    const t = tools(kit), { el, hw } = t, c = own(el, CERAMIC);
    [[0.046, 0.17], [0.038, 0.13], [0.031, 0.1]].reduce((x, [r, h]) => {
      turned(t, x + r, 0, 0, [[r * 0.94, 0], [r, 0.012], [r, h]], c);
      turned(t, x + r, 0, h, [[r * 1.03, 0], [r * 1.03, 0.018], [0.012, 0.022], [0.012, 0.03], [0.002, 0.033]], '#a9825a', { mat: 'grain' });
      return x + r * 2 + 0.006;
    }, -hw + 0.004);
  }
  function woodjar(kit) {
    const t = tools(kit), { el, hw } = t, r = hw * 0.9;
    turned(t, 0, 0, 0, [[r * 0.9, 0], [r, 0.02], [r, 0.115], [r * 0.82, 0.135]], own(el, CERAMIC));
    turned(t, 0, 0, 0.135, [[r * 0.9, 0], [r * 0.9, 0.022], [r * 0.25, 0.028], [r * 0.25, 0.038], [0.002, 0.04]], '#a9825a', { mat: 'grain' });
  }
  function mugtray(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, wood = own(el, '#a9825a');
    box(-hw, -hd, hw, hd, 0, 0.012, wood, { mat: 'grain' });
    for (const [x0, y0, x1, y1] of [[-hw, -hd, hw, -hd + 0.014], [-hw, hd - 0.014, hw, hd], [-hw, -hd, -hw + 0.014, hd], [hw - 0.014, -hd, hw, hd]]) box(x0, y0, x1, y1, 0.012, 0.035, wood, { mat: 'grain' });
    for (const [x, y] of [[-hw * 0.34, -hd * 0.28], [hw * 0.34, hd * 0.28]]) {
      turned(t, x, y, 0.012, [[0.036, 0], [0.042, 0.01], [0.042, 0.095], [0.037, 0.095], [0.035, 0.02]], '#6e4a34');
      turned(t, x, y, 0.08, [[0.036, 0], [0.002, 0.002]], '#3a2216');
      t.T.tube([[x + 0.041, y, 0.09], [x + 0.068, y, 0.08], [x + 0.068, y, 0.045], [x + 0.041, y, 0.032]], 0.007, '#6e4a34', { steps: 14, sides: 8 });
    }
  }
  function whitevases(kit) {
    const t = tools(kit), { el, hw } = t, c = own(el, WHITE), r = hw * 0.48;
    turned(t, -hw + r, -r * 0.4, 0, [[r * 0.6, 0], [r, 0.07], [r * 0.85, 0.16], [r * 0.34, 0.23], [r * 0.46, 0.273]], c);
    turned(t, hw - r * 0.85, r * 0.6, 0, [[r * 0.55, 0], [r * 0.85, 0.05], [r * 0.7, 0.11], [r * 0.3, 0.16], [r * 0.38, 0.19]], c);
  }
  function lidbox(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, tall = el.tall > 0 ? el.tall : 0.24, c = own(el, '#3f7f7c');
    box(-hw + 0.008, -hd + 0.008, hw - 0.008, hd - 0.008, 0, tall - 0.045, c, { mat: 'weave' });
    box(-hw, -hd, hw, hd, tall - 0.045, tall, c, { mat: 'weave' });
    box(-0.055, hd - 0.008, 0.055, hd - 0.005, tall * 0.45, tall * 0.62, '#efe8da');
  }
  /* A square cushion standing on its edge, plump in the middle, leaning a little back. */
  function scattercushion(kit) {
    const t = tools(kit), { el, w, hd } = t, tall = el.tall > 0 ? el.tall : 0.4;
    const c = own(el, el.item && /teal/i.test(el.item) ? '#3f7f7c' : '#d9cbb2'), wide = Math.max(w, 0.3);
    const ring = (k, y) => oblong(0, 0, (wide / 2) * k, (tall / 2) * k, 0.06, 5).map(([x, z]) => [x, y - (z / tall) * 0.05, tall / 2 + z]);
    const deep = Math.min(0.075, hd);
    t.T.skin([ring(0.86, -deep), ring(0.98, -deep * 0.6), ring(1, 0), ring(0.98, deep * 0.6), ring(0.86, deep)], c, { mat: 'weave', inkRows: [2] });
  }
  function wickerbasket(kit) { const t = tools(kit), { el, w, h } = t; basket(t, 0, 0, 0, w, h, el.tall > 0 ? el.tall : 0.26, own(el, '#b99a6b')); }
  function reeddiffuser(kit) {
    const t = tools(kit), { el } = t;
    turned(t, 0, 0, 0, [[0.03, 0], [0.034, 0.01], [0.034, 0.08], [0.014, 0.1], [0.014, 0.115]], own(el, '#2b2a29'));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, o = 0.028 + 0.016 * seeded(i + 2); t.T.tube([[0, 0, 0.1], [Math.cos(a) * o, Math.sin(a) * o, 0.24 + 0.022 * seeded(i)]], 0.0017, '#b99a6b', { steps: 2, sides: 5 }); }
  }

  /* ---------- small tables, bathroom fittings and desk things ---------- */
  const high = (el, usual) => (el.tall > 0 ? el.tall : usual);
  function marblecolumn(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, top = high(el, 0.57), black = own(el, '#2f2f30');
    box(-hw * 0.72, -hd * 0.72, hw * 0.72, hd * 0.72, 0, 0.03, BLACK);
    turned(t, 0, 0, 0.03, [[hw * 0.3, 0], [hw * 0.27, top - 0.06]], MARBLE);
    box(-hw, -hd, hw, hd, top - 0.03, top, black, { mat: 'stone' });
  }
  /* A square black steel frame with a top on it: a side table, a coffee table or, taller, a plant stand. */
  const framed = (top, usualTall) => (kit) => {
    const t = tools(kit), { el, hw, hd, box } = t, z = high(el, usualTall), iron = '#242425', s = 0.022;
    for (const x of [-hw, hw - s]) for (const y of [-hd, hd - s]) box(x, y, x + s, y + s, 0, z - 0.025, iron, { mat: 'metal' });
    for (const lo of [0.05, z - 0.05]) { for (const y of [-hd, hd - s]) box(-hw + s, y, hw - s, y + s, lo, lo + s, iron, { mat: 'metal' }); for (const x of [-hw, hw - s]) box(x, -hd + s, x + s, hd - s, lo, lo + s, iron, { mat: 'metal' }); }
    box(-hw, -hd, hw, hd, z - 0.025, z, own(el, top), { mat: 'stone' });
  };
  function ovaltable(kit) {
    const t = tools(kit), { el, hw, hd } = t, top = high(el, 0.55), iron = '#242425';
    const ring = (kx, ky, z) => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU; return [Math.cos(a) * hw * kx, Math.sin(a) * hd * ky, z]; });
    t.T.skin([ring(0.97, 0.97, top - 0.035), ring(1, 1, top - 0.025), ring(1, 1, top - 0.006), ring(0.985, 0.985, top)], own(el, CERAMIC), { mat: 'gloss', inkRows: [1, 2] });
    for (const a of [0.8, TAU / 2 - 0.8, TAU / 2 + 0.8, -0.8]) t.T.tube([[Math.cos(a) * hw * 0.62, Math.sin(a) * hd * 0.62, top - 0.035], [Math.cos(a) * hw * 0.78, Math.sin(a) * hd * 0.78, 0.01]], 0.014, iron, { steps: 4, sides: 10, mat: 'metal' });
    t.T.tube([...ring(0.69, 0.69, top * 0.34), [hw * 0.69, 0, top * 0.34]], 0.008, iron, { steps: 80, sides: 8, dome: false, mat: 'metal' });
  }
  function drumpouf(kit) {
    const t = tools(kit), { el, hw } = t, z = high(el, 0.48);
    turned(t, 0, 0, 0, [[hw * 0.88, 0], [hw * 0.9, 0.025]], BRASS, { mat: 'metal' });
    turned(t, 0, 0, 0.025, [[hw * 0.92, 0], [hw, 0.04], [hw, z - 0.09], [hw * 0.95, z - 0.045], [hw * 0.75, z - 0.028], [0.004, z - 0.022]], own(el, '#46604a'), { mat: 'weave' });
  }
  function belljar(kit) {
    const t = tools(kit), { el, hw } = t, z = high(el, 0.42), r = hw * 0.86;
    turned(t, 0, 0, 0, [[r * 0.7, 0], [r * 0.74, 0.02], [hw, 0.032], [hw, 0.046]], own(el, BRASS), { mat: 'metal' });
    stems(t, 0, 0, 0.075, z * 0.52, r * 0.55, 5, 23, false);
    glassy(t, 0, 0, 0.046, [[r, 0], [r, z * 0.62], [r * 0.82, z * 0.76], [r * 0.42, z * 0.84], [0.006, z * 0.86]], GLASSY, 0.22);
    turned(t, 0, 0, z * 0.86 + 0.044, [[0.012, 0], [0.018, 0.018], [0.002, 0.03]], BRASS, { mat: 'metal' });
  }
  function magrack(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, iron = own(el, '#2f3032'), z = high(el, 0.55);
    for (const x of [-hw + 0.012, hw - 0.012]) for (const s of [-1, 1]) t.T.tube([[x, s * (hd - 0.012), z - 0.012], [x, -s * hd * 0.25, 0.012]], 0.007, iron, { steps: 4, sides: 8, mat: 'metal' });
    for (const [y, zz] of [[-hd + 0.012, z - 0.012], [hd - 0.012, z - 0.012], [0, z * 0.4]]) t.T.tube([[-hw + 0.012, y, zz], [hw - 0.012, y, zz]], 0.007, iron, { steps: 2, sides: 8 });
    ['#b9503c', '#e9e1cf', '#3f6270', '#d9b45a'].forEach((c, i) => box(-hw * (0.78 - i * 0.05), -0.04 + i * 0.022, hw * (0.74 - i * 0.04), -0.028 + i * 0.022, z * 0.4 + 0.01, z * (0.92 - i * 0.05), c));
  }
  function soappump(kit) {
    const t = tools(kit), { el, hw } = t, r = Math.min(0.036, hw);
    turned(t, 0, 0, 0, [[r * 0.92, 0], [r, 0.012], [r, 0.105], [r * 0.55, 0.124], [0.011, 0.128], [0.011, 0.14]], own(el, '#d9cbb2'));
    t.T.tube([[0, 0, 0.14], [0, 0, 0.168], [0, 0.034, 0.168]], 0.0045, BRASS, { steps: 8, sides: 8 });
  }
  /* A towel folded over a rail on two posts. */
  const toweled = (towel) => (kit) => {
    const t = tools(kit), { el, hw, hd } = t, top = high(el, 0.5), metal = towel === BLACK ? BLACK : CHROME, y = -hd + 0.065;
    for (const x of [-hw + 0.02, hw - 0.02]) { t.rod([x, -hd, top - 0.02], [x, -hd + 0.012, top - 0.02], 0.022, 0.022, metal, { sides: 18 }); t.rod([x, -hd + 0.01, top - 0.02], [x, y, top - 0.02], 0.007, 0.007, metal, { sides: 10 }); }
    t.T.tube([[-hw + 0.012, y, top - 0.02], [hw - 0.012, y, top - 0.02]], 0.008, metal, { steps: 2, sides: 10, mat: 'metal' });
    const wide = hw * 0.68, c = own(el, towel), sheet = (yy, z0) => { const row = (z, k) => [[-wide * k, yy - 0.007, z], [wide * k, yy - 0.007, z], [wide * k, yy + 0.007, z], [-wide * k, yy + 0.007, z]]; t.T.skin([row(z0, 1.02), row(z0 + 0.05, 1), row(top - 0.014, 0.96)], c, { mat: 'weave', inkRows: [0, 1], inkCols: [0, 1] }); };
    sheet(y + 0.017, 0.02); sheet(y - 0.017, top * 0.36);
    t.T.tube([[-wide * 0.96, y, top - 0.004], [wide * 0.96, y, top - 0.004]], 0.016, c, { steps: 2, sides: 12, dome: false, mat: 'weave' });
  };
  /* A basin tap out of the wall: a spout and a lever on their round plates. */
  const walltap = (metal) => (kit) => {
    const t = tools(kit), { el, hw, hd } = t, c = own(el, metal);
    for (const x of [-hw + 0.028, hw - 0.028]) t.rod([x, -hd, 0.06], [x, -hd + 0.01, 0.06], 0.028, 0.028, c, { sides: 22 });
    t.T.tube([[-hw + 0.028, -hd + 0.008, 0.06], [-hw + 0.028, hd - 0.03, 0.06], [-hw + 0.028, hd - 0.012, 0.035]], 0.011, c, { steps: 16, sides: 12, mat: 'metal' });
    t.rod([hw - 0.028, -hd + 0.01, 0.06], [hw - 0.028, -hd + 0.045, 0.06], 0.017, 0.017, c, { sides: 16 });
    t.T.tube([[hw - 0.028, -hd + 0.035, 0.064], [hw - 0.028, -hd + 0.04, 0.115]], 0.006, c, { steps: 3, sides: 8, mat: 'metal' });
  };
  function slatbasket(kit) {
    const t = tools(kit), { el, hw } = t, z = high(el, 0.5), wood = own(el, '#b98d5c'), n = 22, r = hw - 0.012;
    turned(t, 0, 0, 0.012, [[r * 0.9, 0], [r * 0.9, z - 0.07]], '#d9cbb2', { mat: 'weave' });
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; t.T.tube([[Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94, 0], [Math.cos(a) * r, Math.sin(a) * r, z - 0.03]], 0.012, wood, { steps: 2, sides: 8, mat: 'grain' }); }
    for (const zz of [0.07, z - 0.05]) t.T.tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [Math.cos(a) * (r + 0.006), Math.sin(a) * (r + 0.006), zz]; }), 0.007, BLACK, { steps: 80, sides: 8, dome: false, mat: 'metal' });
  }
  function laptop(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, c = own(el, '#a9adb2'), back = -hd + 0.09, up = high(el, 0.24);
    box(-hw, back, hw, hd, 0, 0.016, c, { mat: 'metal' });
    box(-hw + 0.025, back + 0.02, hw - 0.025, back + (hd - back) * 0.58, 0.016, 0.019, '#33353a');
    box(-hw * 0.3, hd - (hd - back) * 0.33, hw * 0.3, hd - 0.02, 0.016, 0.018, '#c4c7cb');
    const sheet = (a, lift) => [[-a, back - lift, 0.016], [a, back - lift, 0.016], [a, back - lift - 0.085, up], [-a, back - lift - 0.085, up]];
    t.T.skin([sheet(hw, 0), sheet(hw, -0.007)], c, { mat: 'metal', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
    t.T.skin([sheet(hw - 0.014, -0.0075), sheet(hw - 0.014, -0.009)], '#27323f', { mat: 'gloss', inkRows: [], inkCols: [] });
  }
  function desktop(kit) {
    const t = tools(kit), { el, hw, hd, box } = t, c = own(el, '#b8bbc0'), z = high(el, 0.4), y = -hd + 0.07;
    box(-0.09, -hd, 0.09, -hd + 0.15, 0, 0.012, c, { mat: 'metal' });
    box(-0.03, y - 0.035, 0.03, y - 0.015, 0.012, z - 0.16, c, { mat: 'metal' });
    box(-hw, y - 0.015, hw, y + 0.01, z - 0.32, z, '#2a2c30');
    box(-hw + 0.012, y + 0.01, hw - 0.012, y + 0.012, z - 0.308, z - 0.012, '#31465c', { mat: 'gloss' });
    box(-hw * 0.72, hd - 0.15, hw * 0.4, hd - 0.02, 0, 0.018, c);
    box(-hw * 0.69, hd - 0.138, hw * 0.37, hd - 0.032, 0.018, 0.022, '#33353a');
    box(hw * 0.6, hd - 0.12, hw * 0.6 + 0.062, hd - 0.025, 0, 0.026, c);
  }

  const DRAW = { marblecolumn, marblecoffee: framed(MARBLE, 0.43), blackcube: framed('#2f2f30', 0.6), wireplantstand: framed('#3a3b3d', 0.64), ovaltable, drumpouf, belljar, magrack, soappump,
    toweledrail: toweled('#f4f3ef'), toweledrailblack: toweled(BLACK), walltapbrass: walltap(BRASS), walltapblack: walltap(BLACK), slatbasket, laptop, desktop,
    casserole, saucepan, beerbottle, pintglass, winebottles, choppingboard, oilherbs, cruet, rosemarypot, canisters, woodjar, mugtray, whitevases, lidbox, scattercushion, wickerbasket, reeddiffuser, kettle, coffeemaker, wallclock, paperholder, closetlit: closet, oakmirrors, legvanity, roundvanity, slabvanity, alcovetub, bathscreen, rainarm,
    showerslide: showerrail(false), showercolumn: showerrail(true), splashwall: walltile, tileniche, bottleshelf, hooktowel, towelstack, litshelves, archpantry, archmirrorbare,
    spindlestool, turnisland, fruitbowl, branchjug, dryvase, suitcase, handbag };

  /* ---------- on the plan ---------- */
  function plan(k, style, el, pen) {
    const { x, y, w, h } = k, { line, dot } = pen, s = unitOf(el);
    const cx = x + w / 2, cy = y + h / 2;
    if (style === 'closetlit') {
      k.rect(x, y, w, h);
      if (s.kind === 'hang' || s.kind === 'double') { line(k, x + 0.03, cy, x + w - 0.03, cy); for (let px = x + 0.08; px < x + w - 0.05; px += 0.07) line(k, px - 0.015, y + 0.07, px + 0.015, y + h - 0.07); }
      else if (s.kind === 'drawers') { line(k, x, y + h - 0.04, x + w, y + h - 0.04); line(k, cx - 0.08, y + h - 0.015, cx + 0.08, y + h - 0.015); }
      else for (let i = 1; i < 3; i++) line(k, x, y + (h * i) / 3, x + w, y + (h * i) / 3);
    } else if (['belljar', 'drumpouf', 'slatbasket'].includes(style)) { dot(k, cx, cy, Math.min(w, h) * 0.5); if (style === 'drumpouf') dot(k, cx, cy, Math.min(w, h) * 0.36); }
    else if (style === 'soappump') { dot(k, cx, cy, Math.min(w, h) * 0.5); line(k, cx, cy, cx, y + h); }
    else if (style === 'ovaltable') { const at = (i) => [cx + Math.cos((i / 28) * TAU) * w / 2, cy + Math.sin((i / 28) * TAU) * h / 2]; for (let i = 0; i < 28; i++) line(k, ...at(i), ...at(i + 1)); }
    else if (style === 'marblecolumn' || style === 'marblecoffee' || style === 'blackcube' || style === 'wireplantstand') { k.rect(x, y, w, h); k.rect(x + 0.03, y + 0.03, w - 0.06, h - 0.06); if (style === 'marblecolumn') dot(k, cx, cy, w * 0.15); }
    else if (style === 'magrack') { k.rect(x, y, w, h); line(k, x, cy, x + w, cy); }
    else if (style === 'toweledrail' || style === 'toweledrailblack') { k.rect(x + w * 0.16, y + 0.03, w * 0.68, h - 0.035, 0.01); line(k, x, y + 0.065, x + w, y + 0.065); }
    else if (style === 'walltapbrass' || style === 'walltapblack') { line(k, x + 0.028, y, x + 0.028, y + h - 0.012); line(k, x + w - 0.028, y, x + w - 0.028, y + 0.045); dot(k, x + w - 0.028, y + 0.03, 0.018); }
    else if (style === 'laptop') { k.rect(x, y + 0.09, w, h - 0.09, 0.01); k.rect(x, y, w, 0.09); }
    else if (style === 'desktop') { k.rect(x, y + 0.055, w, 0.025); k.rect(x + w * 0.14, y + h - 0.15, w * 0.56, 0.13, 0.01); dot(k, x + w * 0.86, y + h - 0.075, 0.03); }
    else if (['casserole', 'beerbottle', 'pintglass', 'rosemarypot', 'woodjar', 'reeddiffuser', 'oilherbs'].includes(style)) { dot(k, cx, cy, Math.min(w, h) * 0.45); if (style === 'casserole') { line(k, x, cy, x + w * 0.05, cy); line(k, x + w * 0.95, cy, x + w, cy); } }
    else if (style === 'saucepan') { dot(k, cx, y + w * 0.31, w * 0.31); line(k, cx, y + w * 0.62, cx, y + h); }
    else if (style === 'cruet') { dot(k, cx - 0.024, cy, 0.022); dot(k, cx + 0.024, cy, 0.022); }
    else if (style === 'canisters') { dot(k, x + 0.05, cy, 0.046); dot(k, x + 0.14, cy, 0.038); dot(k, x + 0.215, cy, 0.031); }
    else if (style === 'winebottles') { dot(k, x + 0.055, y + 0.06, 0.038); dot(k, x + 0.145, y + 0.1, 0.038); dot(k, x + w - 0.08, y + h - 0.09, 0.035); }
    else if (style === 'whitevases') { dot(k, x + w * 0.24, cy, w * 0.24); dot(k, x + w * 0.8, cy, w * 0.2); }
    else if (style === 'mugtray') { k.rect(x, y, w, h, 0.01); dot(k, x + w * 0.33, y + h * 0.36, 0.042); dot(k, x + w * 0.67, y + h * 0.64, 0.042); }
    else if (style === 'choppingboard') { k.rect(x, y + h * 0.4, w, h * 0.6, 0.02); dot(k, cx, y + h * 0.19, Math.min(w * 0.31, h * 0.17)); }
    else if (style === 'kettle') { dot(k, cx, cy, w * 0.4); line(k, cx, cy + w * 0.4, cx, y + h); line(k, cx, y, cx, cy - w * 0.4); }
    else if (style === 'coffeemaker') { k.rect(x, y, w, h, 0.02); line(k, x, y + 0.09, x + w, y + 0.09); dot(k, cx, y + h - 0.075, Math.min(0.06, w * 0.3)); }
    else if (style === 'wallclock') { k.rect(x, y, w, h); dot(k, cx, cy, Math.min(0.015, h / 3)); }
    else if (style === 'paperholder') { k.rect(x + 0.02, y + h - 0.115, w - 0.04, 0.1, 0.02); line(k, x + 0.012, y, x + 0.012, y + h - 0.06); }
    else if (style === 'oakmirrors') {
      k.rect(x, y, w, h);
      const n = Math.max(1, Math.round(w / 0.5));
      for (let i = 1; i < n; i++) line(k, x + (w * i) / n, y, x + (w * i) / n, y + h);
    } else if (style === 'legvanity' || style === 'slabvanity') {
      k.rect(x, y, w, h);
      const bx = style === 'legvanity' && w > 1 ? cx + w * 0.11 : cx, bw = Math.min(0.54, w * 0.6);
      k.rect(bx - bw / 2, y + h * 0.2, bw, h * 0.66, 0.08); dot(k, bx, cy + 0.02, 0.02); dot(k, bx, y + h * 0.1, 0.025);
    } else if (style === 'roundvanity') {
      k.rect(x, y, w, h); dot(k, cx, cy + 0.02, Math.min(0.2, h / 2 - 0.05)); dot(k, cx, cy + 0.02, 0.022); dot(k, cx, y + h * 0.08, 0.025);
    } else if (style === 'alcovetub') {
      k.rect(x, y, w, h); k.rect(x + 0.075, y + 0.095, w - 0.15, h - 0.17, 0.2); dot(k, x + w - 0.3, cy, 0.03);
      if (s.tap !== 'none') dot(k, x + w - 0.42, y + 0.045, 0.02);
    } else if (style === 'bathscreen') { k.rect(x, cy - 0.015, w, 0.03); }
    else if (style === 'rainarm') { line(k, cx, y, cx, y + h - w / 2); dot(k, cx, y + h - w / 2, w / 2); }
    else if (style === 'showerslide' || style === 'showercolumn') { line(k, cx, y, cx, y + h * 0.8); dot(k, cx, y + h * 0.8, style === 'showercolumn' ? 0.11 : 0.04); }
    else if (style === 'spindlestool') { dot(k, cx, cy, w / 2 - 0.02); line(k, x + w * 0.12, y + h * 0.2, x + w * 0.5, y + h * 0.04); line(k, x + w * 0.5, y + h * 0.04, x + w * 0.88, y + h * 0.2); }
    else if (style === 'turnisland') { k.rect(x, y, w, h); for (const px of [x + 0.085, x + w - 0.085]) for (const py of [y + 0.085, y + h - 0.085]) dot(k, px, py, 0.045); line(k, x + 0.135, y + 0.34, x + w - 0.135, y + 0.34); }
    else if (style === 'fruitbowl') { dot(k, cx, cy, w / 2); for (const [a, b] of [[-0.2, -0.1], [0.2, -0.05], [0, 0.22]]) dot(k, cx + a * w, cy + b * w, w * 0.14); }
    else if (style === 'branchjug' || style === 'dryvase') { dot(k, cx, cy, w * 0.18); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; line(k, cx + Math.cos(a) * w * 0.18, cy + Math.sin(a) * w * 0.18, cx + Math.cos(a + 0.2) * w * 0.48, cy + Math.sin(a + 0.2) * w * 0.48); } }
    else k.rect(x, y, w, h, Math.min(0.03, h / 4));
  }

  const Interiors = { DRAW, plan, PLANS: Object.keys(DRAW), fit, rodAt, bits: { tools, own, shade, seeded, face, turned, ball, oblong, level, lip, bottle, basket, roll } };
  if (node) module.exports = Interiors;
  else root.Interiors = Interiors;
})(typeof window !== 'undefined' ? window : globalThis);
