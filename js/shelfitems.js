/* Things that can be chosen to stand on a shelf. Each has the room it takes (w across, d deep, h tall, metres)
   and draws itself centred on (x, y) with its foot at z. Real sizes: a board book is about 8 in high, a bath
   towel rolls to about 5 in, a teddy sits about 10 in. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const crafted = () => (node ? require('./crafted.js') : root.Crafted); // loaded after this file in the page

  const TAU = Math.PI * 2;
  const WOOD = '#c49c6c', WHITE = '#f2f0ea', CERAMIC = '#e9e3d6', TERRA = '#b4704e', LEAF = '#5f7d55', DARK = '#2b2a28', BRASS = '#b89a5e';

  /* A block with its edges eased, as books, boxes and folded cloth are. */
  function soft(T, x0, y0, z0, x1, y1, z1, c, { r = 0.006, mat = 'plain' } = {}) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, e = Math.min(r, hx / 2.5, hy / 2.5, (z1 - z0) / 2.5);
    const ring = (z, k) => {
      const out = [], q = Math.max(0.001, e - k);
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], n) => {
        for (let i = 0; i <= 3; i++) { const a = (n + i / 3) * (Math.PI / 2); out.push([cx + sx * (hx - e) + Math.cos(a) * q, cy + sy * (hy - e) + Math.sin(a) * q, z]); }
      });
      return out;
    };
    T.skin([ring(z0, e * 0.7), ring(z0 + e, 0), ring(z1 - e, 0), ring(z1, e * 0.7)], c, { mat, inkRows: [0, 3], inkCols: [1, 5, 9, 13] });
  }
  const turn = (T, x, y, z, rows, c, o = {}) => T.lathe(rows.map(([r, h]) => [r, z + h]), c, { cx: x, cy: y, sides: 28, mat: 'gloss', inkRows: [0, rows.length - 1], ...o });
  const ball = (T, x, y, z, r, c, o) => turn(T, x, y, z, Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI; return [Math.max(0.001, r * Math.cos(a)), r + r * Math.sin(a)]; }), c, { inkRows: [], sides: 20, ...o });
  const leaf = (T, x, y, z, dx, dy, dz, size, c) => T.cushion([x + dx, y + dy, z + dz], [size, size * 0.7, size * 0.14], c, { boxy: 1, edge: 1, seam: false, around: 10, rings: 4 });

  const books = (colours, high) => (T, x, y, z) => {
    let at = x - colours.length * 0.0175;
    colours.forEach((c, i) => {
      const h = high - ((i * 7) % 4) * 0.012, w = 0.028 + ((i * 3) % 3) * 0.004;
      soft(T, at, y - 0.075, z, at + w, y + 0.075, z + h, c, { r: 0.004 });
      for (const k of [0.78, 0.2]) soft(T, at + 0.003, y + 0.0755, z + h * k, at + w - 0.003, y + 0.077, z + h * k + 0.008, '#e8ddb8', { r: 0.001 });
      at += w + 0.002;
    });
  };
  const stack = (colours) => (T, x, y, z) => colours.forEach((c, i) => {
    const hx = 0.11 - i * 0.008, z0 = z + i * 0.03;
    soft(T, x - hx, y - 0.08, z0, x + hx, y + 0.08, z0 + 0.028, c, { r: 0.004 });
    soft(T, x - hx + 0.004, y + 0.08, z0 + 0.004, x + hx - 0.004, y + 0.083, z0 + 0.024, '#efeadb', { r: 0.001 });
  });
  const frame = (wide, tall, wood) => (T, x, y, z) => {
    soft(T, x - wide / 2, y - 0.012, z, x + wide / 2, y + 0.006, z + tall, wood);
    soft(T, x - wide / 2 + 0.016, y + 0.006, z + 0.016, x + wide / 2 - 0.016, y + 0.009, z + tall - 0.016, WHITE);
    soft(T, x - wide / 2 + 0.034, y + 0.009, z + 0.036, x + wide / 2 - 0.034, y + 0.011, z + tall - 0.036, '#8fa9b4');
    T.skin([[[x - wide * 0.24, y + 0.012, z + 0.036], [x, y + 0.012, z + tall * 0.52], [x + wide * 0.26, y + 0.012, z + 0.036]], [[x - wide * 0.24, y + 0.0135, z + 0.036], [x, y + 0.0135, z + tall * 0.52], [x + wide * 0.26, y + 0.0135, z + 0.036]]], '#6d8468', { mat: 'plain' });
  };
  function pothos(T, x, y, z) {
    turn(T, x, y, z, [[0.036, 0], [0.056, 0.09], [0.06, 0.095], [0.05, 0.09]], TERRA, { mat: 'stone' });
    for (let i = 0; i < 16; i++) { const a = i * 2.4; leaf(T, x, y, z, Math.cos(a) * 0.045, Math.sin(a) * 0.035, 0.1 + (i % 4) * 0.014, 0.026, i % 3 ? LEAF : '#7d9a63'); }
    for (const [dx, n] of [[-0.055, 5], [0.05, 7]]) {
      const trail = Array.from({ length: n }, (_, k) => [x + dx + Math.sin(k * 1.7) * 0.012, y + 0.065 + k * 0.004, z + 0.08 - k * 0.04]);
      T.tube([[x + dx * 0.5, y + 0.03, z + 0.1], ...trail], 0.0028, LEAF, { sides: 6, steps: n * 4 });
      trail.forEach((p, k) => leaf(T, p[0], p[1] + 0.006, p[2], k % 2 ? 0.018 : -0.018, 0, 0, 0.02, k % 2 ? LEAF : '#7d9a63'));
    }
  }
  function succulent(T, x, y, z) {
    turn(T, x, y, z, [[0.034, 0], [0.042, 0.052], [0.045, 0.058], [0.036, 0.052]], CERAMIC);
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 7 - ring; i++) {
      const a = (i / (7 - ring)) * TAU + ring * 0.6, out = 0.03 - ring * 0.009;
      T.tube([[x, y, z + 0.05], [x + Math.cos(a) * out, y + Math.sin(a) * out, z + 0.062 + ring * 0.014]], (k) => 0.008 * (1 - k * 0.85), ring === 2 ? '#8fae82' : '#5f8a6a', { sides: 8, steps: 4 });
    }
  }
  function stems(T, x, y, z) {
    turn(T, x, y, z, [[0.032, 0], [0.058, 0.05], [0.05, 0.12], [0.022, 0.17], [0.028, 0.19]], CERAMIC);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.9, out = 0.05 + (i % 3) * 0.018, tip = [x + Math.cos(a) * out, y + Math.sin(a) * out * 0.5, z + 0.29 + (i % 4) * 0.018];
      T.tube([[x, y, z + 0.17], [x + Math.cos(a) * out * 0.4, y, z + 0.25], tip], 0.002, '#8a7a55', { sides: 5, steps: 12 });
      ball(T, tip[0], tip[1], tip[2], 0.012, i % 2 ? '#efe6d2' : '#d9b9a2', { mat: 'weave' });
    }
  }
  function candle(T, x, y, z) {
    turn(T, x, y, z, [[0.04, 0], [0.042, 0.008], [0.042, 0.09], [0.036, 0.094], [0.035, 0.084]], '#b9a27c', { mat: 'gloss' });
    turn(T, x, y, z, [[0.034, 0.075], [0.001, 0.078]], '#f4ecd8');
    T.tube([[x, y, z + 0.078], [x + 0.002, y, z + 0.092]], 0.0012, DARK, { sides: 5, steps: 2 });
    ball(T, x + 0.002, y, z + 0.09, 0.006, '#f0a63a');
  }
  function basket(T, x, y, z) {
    soft(T, x - 0.12, y - 0.09, z, x + 0.12, y + 0.09, z + 0.15, '#b98f5c', { r: 0.035, mat: 'weave' });
    for (let a = 0.028; a < 0.14; a += 0.026) T.tube([[x - 0.09, y + 0.092, z + a], [x + 0.09, y + 0.092, z + a]], 0.0035, '#a57c4c', { sides: 6, steps: 2 });
    soft(T, x - 0.042, y + 0.09, z + 0.1, x + 0.042, y + 0.096, z + 0.122, '#5a4530', { r: 0.003 });
  }
  function clock(T, x, y, z) {
    turn(T, x, y, z, [[0.03, 0], [0.032, 0.012]], WOOD);
    const face = (r, out) => Array.from({ length: 24 }, (_, i) => [x + Math.cos((i / 24) * TAU) * r, y + out, z + 0.066 + Math.sin((i / 24) * TAU) * r]);
    T.skin([face(0.056, -0.02), face(0.056, 0.02)], WOOD, { mat: 'grain', inkRows: [0, 1] });
    T.skin([face(0.046, 0.02), face(0.046, 0.023)], WHITE, { inkRows: [1] });
    T.tube([[x, y + 0.025, z + 0.066], [x + 0.004, y + 0.025, z + 0.1]], 0.002, DARK, { sides: 5, steps: 2 });
    T.tube([[x, y + 0.025, z + 0.066], [x + 0.024, y + 0.025, z + 0.058]], 0.0025, DARK, { sides: 5, steps: 2 });
  }
  function lamp(T, x, y, z) {
    turn(T, x, y, z, [[0.052, 0], [0.056, 0.012], [0.016, 0.028], [0.012, 0.13], [0.008, 0.15]], BRASS, { mat: 'metal' });
    turn(T, x, y, z, [[0.084, 0.13], [0.058, 0.24], [0.052, 0.238], [0.078, 0.132]], '#eee6d4', { mat: 'weave' });
  }
  function box(T, x, y, z) {
    soft(T, x - 0.08, y - 0.06, z, x + 0.08, y + 0.06, z + 0.052, '#7a5238', { mat: 'grain' });
    soft(T, x - 0.084, y - 0.064, z + 0.054, x + 0.084, y + 0.064, z + 0.07, '#8a6044', { mat: 'grain' });
    soft(T, x - 0.012, y + 0.064, z + 0.042, x + 0.012, y + 0.068, z + 0.064, BRASS, { r: 0.003 });
  }

  /* ---------- bathroom ---------- */
  function rolls(T, x, y, z) {
    const roll = (cx, cz, c) => {
      const end = (r, at) => Array.from({ length: 22 }, (_, i) => [cx + Math.cos((i / 22) * TAU) * r, at, cz + Math.sin((i / 22) * TAU) * r]);
      T.skin([end(0.04, y - 0.075), end(0.052, y - 0.065), end(0.052, y + 0.065), end(0.04, y + 0.075)], c, { mat: 'weave', inkRows: [0, 3] });
      T.line(...[[cx - 0.02, y + 0.076, cz], [cx + 0.02, y + 0.076, cz]]);
    };
    roll(x - 0.056, z + 0.052, WHITE); roll(x + 0.056, z + 0.052, '#b9c4bd'); roll(x, z + 0.142, WHITE);
  }
  const folded = (colours) => (T, x, y, z) => colours.forEach((c, i) => {
    soft(T, x - 0.12, y - 0.08, z + i * 0.043, x + 0.12, y + 0.08, z + i * 0.043 + 0.041, c, { r: 0.018, mat: 'weave' });
    T.line([x - 0.105, y + 0.0815, z + i * 0.043 + 0.02], [x + 0.105, y + 0.0815, z + i * 0.043 + 0.02]);
  });
  const pump = (T, x, y, z, c, h) => {
    turn(T, x, y, z, [[0.028, 0], [0.032, 0.012], [0.032, h - 0.02], [0.012, h], [0.012, h + 0.012]], c);
    T.tube([[x, y, z + h + 0.012], [x, y, z + h + 0.038], [x, y + 0.028, z + h + 0.04]], 0.0045, DARK, { sides: 6, steps: 8, mat: 'metal' });
  };
  const bottles = (T, x, y, z) => { pump(T, x - 0.042, y, z, '#c98f55', 0.14); pump(T, x + 0.042, y, z, WHITE, 0.12); };
  function cottonJar(T, x, y, z) {
    turn(T, x, y, z, [[0.048, 0], [0.05, 0.01], [0.05, 0.1], [0.044, 0.108]], '#dce8ea', { alpha: 0.4, sides: 28 });
    for (let i = 0; i < 14; i++) { const a = i * 2.4; ball(T, x + Math.cos(a) * 0.022, y + Math.sin(a) * 0.022, z + 0.008 + (i % 5) * 0.016, 0.014, WHITE, { mat: 'weave' }); }
    turn(T, x, y, z, [[0.052, 0.108], [0.052, 0.122], [0.012, 0.128], [0.012, 0.14]], WOOD, { mat: 'grain' });
  }
  function diffuser(T, x, y, z) {
    turn(T, x, y, z, [[0.03, 0], [0.034, 0.05], [0.012, 0.07], [0.012, 0.082]], '#b98a55');
    for (let i = 0; i < 5; i++) T.tube([[x, y, z + 0.075], [x + (i - 2) * 0.022, y + ((i * 3) % 5 - 2) * 0.008, z + 0.23]], 0.0018, '#8a6a45', { sides: 5, steps: 2 });
  }
  function perfume(T, x, y, z) {
    for (const [dx, c, h, r] of [[-0.04, '#e3c9b0', 0.075, 0.026], [0.012, '#b7c9d4', 0.11, 0.019], [0.052, '#d9b86a', 0.055, 0.022]]) {
      turn(T, x + dx, y, z, [[r, 0], [r, h - 0.012], [r * 0.5, h]], c, { alpha: 0.75 });
      turn(T, x + dx, y, z, [[r * 0.45, h], [r * 0.45, h + 0.022], [0.002, h + 0.026]], BRASS, { mat: 'metal' });
    }
  }

  /* ---------- kitchen ---------- */
  function plates(T, x, y, z) {
    for (let i = 0; i < 6; i++) turn(T, x, y, z + i * 0.012, [[0.06, 0], [0.1, 0.012], [0.094, 0.013], [0.055, 0.005]], i % 2 ? WHITE : CERAMIC);
  }
  function jars(T, x, y, z) {
    for (const [dx, h, c] of [[-0.058, 0.17, '#d9b26a'], [0.055, 0.13, '#a9684a']]) {
      turn(T, x + dx, y, z, [[0.046, 0], [0.048, 0.01], [0.048, h * 0.72]], c, { mat: 'stone' });
      turn(T, x + dx, y, z, [[0.048, h * 0.72], [0.048, h]], '#dce8ea', { alpha: 0.45 });
      turn(T, x + dx, y, z, [[0.05, h], [0.05, h + 0.02], [0.002, h + 0.022]], WOOD, { mat: 'grain' });
    }
  }
  function mugs(T, x, y, z) {
    for (const [dx, c] of [[-0.05, '#8a9a7a'], [0.05, CERAMIC]]) {
      turn(T, x + dx, y, z, [[0.032, 0], [0.038, 0.012], [0.039, 0.09], [0.034, 0.092], [0.033, 0.015]], c);
      T.tube([[x + dx + 0.037, y, z + 0.07], [x + dx + 0.064, y, z + 0.062], [x + dx + 0.064, y, z + 0.038], [x + dx + 0.037, y, z + 0.026]], 0.0055, c, { sides: 8, steps: 14 });
    }
  }
  function board(T, x, y, z) {
    soft(T, x - 0.09, y - 0.03, z, x + 0.09, y - 0.012, z + 0.28, '#b88a5c', { r: 0.009, mat: 'grain' });
    soft(T, x - 0.022, y - 0.028, z + 0.28, x + 0.022, y - 0.014, z + 0.35, '#b88a5c', { r: 0.007, mat: 'grain' });
  }

  /* ---------- for a child's room ---------- */
  function teddy(T, x, y, z) {
    const fur = '#b9855a', pale = '#dcbb94';
    ball(T, x, y, z + 0.02, 0.07, fur, { sy: 0.85, mat: 'weave' });
    ball(T, x, y + 0.005, z + 0.14, 0.055, fur, { mat: 'weave' });
    for (const s of [-1, 1]) {
      ball(T, x + s * 0.044, y, z + 0.222, 0.022, fur, { mat: 'weave' });
      ball(T, x + s * 0.02, y + 0.052, z + 0.198, 0.006, DARK);
      T.tube([[x + s * 0.052, y + 0.01, z + 0.12], [x + s * 0.092, y + 0.045, z + 0.072]], 0.024, fur, { sides: 12, steps: 6, mat: 'weave' });
      T.tube([[x + s * 0.044, y + 0.015, z + 0.04], [x + s * 0.062, y + 0.085, z + 0.028]], 0.028, fur, { sides: 12, steps: 6, mat: 'weave' });
      ball(T, x + s * 0.062, y + 0.09, z + 0.006, 0.022, pale, { mat: 'weave' });
    }
    ball(T, x, y + 0.048, z + 0.158, 0.024, pale, { mat: 'weave' });
    ball(T, x, y + 0.072, z + 0.182, 0.008, DARK);
    ball(T, x, y + 0.042, z + 0.045, 0.034, pale, { mat: 'weave' });
  }
  function rings(T, x, y, z) {
    turn(T, x, y, z, [[0.07, 0], [0.072, 0.016]], WOOD, { mat: 'grain' });
    turn(T, x, y, z, [[0.008, 0.016], [0.008, 0.19]], WOOD, { mat: 'grain', sides: 14 });
    ['#c8584a', '#d99a3d', '#d8c34f', '#6d9a5f', '#4f7fa8'].forEach((c, i) => {
      const r = 0.062 - i * 0.008, z0 = 0.016 + i * 0.03;
      turn(T, x, y, z, [[r * 0.6, z0], [r, z0 + 0.008], [r, z0 + 0.022], [r * 0.6, z0 + 0.03]], c);
    });
    ball(T, x, y, z + 0.182, 0.016, '#c8584a');
  }
  function blocks(T, x, y, z) {
    const cube = (cx, cz, c, mark) => {
      soft(T, cx - 0.032, y - 0.032, cz, cx + 0.032, y + 0.032, cz + 0.064, c, { r: 0.006 });
      soft(T, cx - 0.018, y + 0.032, cz + 0.014, cx + 0.018, y + 0.035, cz + 0.05, mark, { r: 0.003 });
    };
    cube(x - 0.038, z, '#c8584a', WHITE); cube(x + 0.038, z, '#4f7fa8', WHITE); cube(x, z + 0.065, '#d8c34f', '#6d9a5f');
  }
  function car(T, x, y, z) {
    soft(T, x - 0.09, y - 0.042, z + 0.022, x + 0.09, y + 0.042, z + 0.062, '#c8584a', { r: 0.018 });
    soft(T, x - 0.05, y - 0.038, z + 0.06, x + 0.035, y + 0.038, z + 0.102, '#c8584a', { r: 0.022 });
    soft(T, x - 0.038, y + 0.038, z + 0.068, x + 0.022, y + 0.04, z + 0.092, '#cfdde0', { r: 0.004 });
    for (const dx of [-0.052, 0.052]) for (const s of [-1, 1]) {
      const rim = (r, at) => Array.from({ length: 18 }, (_, i) => [x + dx + Math.cos((i / 18) * TAU) * r, y + s * at, z + 0.026 + Math.sin((i / 18) * TAU) * r]);
      T.skin([rim(0.026, 0.038), rim(0.026, 0.058)], DARK, { inkRows: [0, 1] });
      T.skin([rim(0.011, 0.058), rim(0.011, 0.062)], '#c9cccd', { inkRows: [1] });
    }
  }
  function rocket(T, x, y, z) {
    turn(T, x, y, z, [[0.028, 0.03], [0.048, 0.09], [0.042, 0.17]], WHITE);
    turn(T, x, y, z, [[0.042, 0.17], [0.022, 0.225], [0.002, 0.25]], '#c8584a');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) T.tube([[x + dx * 0.035, y + dy * 0.035, z + 0.08], [x + dx * 0.07, y + dy * 0.07, z + 0.008]], 0.011, '#c8584a', { sides: 8, steps: 4 });
    ball(T, x, y + 0.04, z + 0.11, 0.015, '#4f7fa8');
  }
  function toyBall(T, x, y, z) {
    ball(T, x, y, z, 0.062, '#d99a3d', { sides: 28 });
    for (const a of [0, Math.PI / 2]) T.path(Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * TAU; return [x + Math.cos(t) * Math.cos(a) * 0.0625, y + Math.cos(t) * Math.sin(a) * 0.0625, z + 0.062 + Math.sin(t) * 0.0625]; }));
  }
  function dinosaur(T, x, y, z) {
    const c = '#6d9a5f';
    ball(T, x, y, z + 0.035, 0.048, c, { sx: 1.35, sy: 0.8 });
    T.tube([[x + 0.04, y, z + 0.09], [x + 0.085, y, z + 0.14], [x + 0.09, y, z + 0.17]], (k) => 0.026 - k * 0.008, c, { sides: 12, steps: 10 });
    ball(T, x + 0.105, y, z + 0.152, 0.026, c, { sx: 1.3 });
    T.tube([[x - 0.04, y, z + 0.08], [x - 0.11, y, z + 0.05], [x - 0.15, y, z + 0.012]], (k) => 0.026 * (1 - k * 0.85), c, { sides: 10, steps: 12 });
    for (const dx of [-0.032, 0.038]) for (const s of [-1, 1]) T.tube([[x + dx, y + s * 0.022, z + 0.055], [x + dx, y + s * 0.028, z]], 0.014, c, { sides: 10, steps: 3 });
    for (const [dx, dz] of [[-0.04, 0.13], [0, 0.138], [0.038, 0.132]]) ball(T, x + dx, y, z + dz - 0.012, 0.012, '#d99a3d');
    ball(T, x + 0.112, y + 0.022, z + 0.182, 0.005, DARK);
  }
  function rainbow(T, x, y, z) {
    ['#c8584a', '#d99a3d', '#d8c34f', '#6d9a5f', '#4f7fa8'].forEach((c, i) => {
      const r = 0.105 - i * 0.018;
      T.tube(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }), 0.0085, c, { sides: 10, steps: 24 });
    });
  }
  function train(T, x, y, z) {
    const wheel = (cx, s) => { const rim = (at) => Array.from({ length: 14 }, (_, i) => [cx + Math.cos((i / 14) * TAU) * 0.018, y + s * at, z + 0.018 + Math.sin((i / 14) * TAU) * 0.018]); T.skin([rim(0.028), rim(0.042)], DARK, { inkRows: [0, 1] }); };
    for (const [cx, c, tall] of [[x + 0.07, '#4f7fa8', 0.058], [x - 0.012, '#d8c34f', 0.05], [x - 0.09, '#c8584a', 0.05]]) {
      soft(T, cx - 0.036, y - 0.03, z + 0.022, cx + 0.036, y + 0.03, z + 0.022 + tall, c, { r: 0.01 });
      for (const dx of [-0.02, 0.02]) for (const s of [-1, 1]) wheel(cx + dx, s);
    }
    turn(T, x + 0.092, y, z, [[0.012, 0.08], [0.012, 0.11], [0.018, 0.115], [0.018, 0.125]], DARK);
    soft(T, x + 0.04, y - 0.028, z + 0.08, x + 0.07, y + 0.028, z + 0.12, '#c8584a', { r: 0.008 });
  }
  function bunny(T, x, y, z) {
    const c = '#e6dfd3';
    ball(T, x, y, z, 0.055, c, { mat: 'weave' });
    ball(T, x, y + 0.008, z + 0.092, 0.042, c, { mat: 'weave' });
    for (const s of [-1, 1]) {
      T.tube([[x + s * 0.016, y, z + 0.165], [x + s * 0.03, y - 0.006, z + 0.21], [x + s * 0.038, y - 0.008, z + 0.245]], (k) => 0.015 - Math.abs(k - 0.4) * 0.008, c, { sides: 12, steps: 10, mat: 'weave' });
      ball(T, x + s * 0.015, y + 0.047, z + 0.138, 0.0045, DARK);
      ball(T, x + s * 0.03, y + 0.05, z, 0.019, c, { mat: 'weave' });
    }
    ball(T, x, y + 0.05, z + 0.12, 0.006, '#c98a86');
  }

  /* group, name shown in the panel, width, depth, height, how it is drawn */
  const LIST = [
    ['books', 'Books', 'Books, standing', 0.2, 0.16, 0.22, books(['#45606b', '#a5533a', '#d8cdb6', '#2f3b34', '#c9a85c', '#7d5a44'], 0.22)],
    ['bookstack', 'Books', 'Books, lying flat', 0.23, 0.17, 0.09, stack(['#2f3b34', '#d8cdb6', '#a5533a'])],
    ['kidbooks', 'Kids', 'Picture books', 0.2, 0.16, 0.21, books(['#c8584a', '#4f7fa8', '#d8c34f', '#6d9a5f', '#d99a3d', '#8a6aa8'], 0.21)],
    ['pothos', 'Plants', 'Trailing pothos', 0.17, 0.14, 0.17, pothos],
    ['succulent', 'Plants', 'Succulent', 0.1, 0.1, 0.11, succulent],
    ['stems', 'Plants', 'Vase of dried stems', 0.17, 0.13, 0.36, stems],
    ['photo', 'Decor', 'Framed photo', 0.15, 0.06, 0.2, frame(0.15, 0.2, WOOD)],
    ['art', 'Decor', 'Large frame', 0.24, 0.06, 0.3, frame(0.24, 0.3, DARK)],
    ['candle', 'Decor', 'Candle', 0.1, 0.1, 0.1, candle],
    ['basket', 'Decor', 'Woven basket', 0.25, 0.19, 0.15, basket],
    ['clock', 'Decor', 'Clock', 0.13, 0.08, 0.13, clock],
    ['lamp', 'Decor', 'Small lamp', 0.18, 0.17, 0.24, lamp],
    ['box', 'Decor', 'Keepsake box', 0.18, 0.13, 0.08, box],
    ['rolls', 'Bathroom', 'Rolled towels', 0.23, 0.15, 0.2, rolls],
    ['towels', 'Bathroom', 'Folded towels', 0.25, 0.17, 0.13, folded([WHITE, '#b9c4bd', WHITE])],
    ['soap', 'Bathroom', 'Soap and lotion', 0.16, 0.08, 0.18, bottles],
    ['cotton', 'Bathroom', 'Jar of cotton balls', 0.12, 0.12, 0.14, cottonJar],
    ['diffuser', 'Bathroom', 'Reed diffuser', 0.11, 0.08, 0.23, diffuser],
    ['perfume', 'Bathroom', 'Perfume bottles', 0.15, 0.07, 0.14, perfume],
    ['plates', 'Kitchen', 'Stack of plates', 0.22, 0.21, 0.09, plates],
    ['jars', 'Kitchen', 'Storage jars', 0.22, 0.11, 0.19, jars],
    ['mugs', 'Kitchen', 'Two mugs', 0.2, 0.09, 0.095, mugs],
    ['board', 'Kitchen', 'Cutting board', 0.19, 0.05, 0.35, board],
    ['teddy', 'Kids', 'Teddy bear', 0.24, 0.17, 0.25, teddy],
    ['bunny', 'Kids', 'Plush rabbit', 0.13, 0.13, 0.25, bunny],
    ['rings', 'Kids', 'Stacking rings', 0.15, 0.15, 0.22, rings],
    ['blocks', 'Kids', 'Building blocks', 0.15, 0.07, 0.13, blocks],
    ['car', 'Kids', 'Toy car', 0.2, 0.13, 0.11, car],
    ['train', 'Kids', 'Wooden train', 0.24, 0.09, 0.13, train],
    ['rocket', 'Kids', 'Toy rocket', 0.15, 0.13, 0.25, rocket],
    ['dino', 'Kids', 'Toy dinosaur', 0.29, 0.09, 0.19, dinosaur],
    ['rainbow', 'Kids', 'Rainbow arches', 0.23, 0.05, 0.12, rainbow],
    ['ball', 'Kids', 'Ball', 0.13, 0.13, 0.125, toyBall],
  ].map(([key, group, name, w, d, h, draw]) => ({ key, group, name, w, d, h, draw }));
  const BY = Object.fromEntries(LIST.map((i) => [i.key, i]));

  /* Which shelf each chosen thing goes on, and where along it. They are dealt round the shelves in turn so that
     none is crowded; one that will not fit there goes to the next with room. `boards` are { width, room }, with
     room the clear height above. Returns { placed: [{ item, board, x }], over: [keys that found no room] }. */
  function arrange(keys, boards, deep) {
    const GAP = 0.025, on = boards.map(() => []), used = boards.map(() => 0), over = [];
    let next = 0;
    for (const key of keys) {
      const item = BY[key];
      if (!item) continue;
      const fits = (i) => item.h <= boards[i].room + 1e-6 && item.d <= deep + 0.03 && used[i] + item.w + (on[i].length ? GAP : 0) <= boards[i].width + 1e-6;
      let at = -1;
      for (let k = 0; k < boards.length; k++) { const i = (next + k) % boards.length; if (fits(i)) { at = i; break; } }
      if (at < 0) { over.push(key); continue; }
      used[at] += item.w + (on[at].length ? GAP : 0);
      on[at].push(item);
      next = (at + 1) % boards.length;
    }
    const placed = [];
    on.forEach((list, i) => {
      if (!list.length) return;
      const spare = boards[i].width - list.reduce((t, item) => t + item.w, 0), gap = Math.min(0.1, spare / (list.length + 1));
      let x = -(list.reduce((t, item) => t + item.w, 0) + gap * (list.length - 1)) / 2;
      for (const item of list) { placed.push({ item, board: i, x: x + item.w / 2 }); x += item.w + gap; }
    });
    return { placed, over };
  }

  /* Draw them. `at` is one { z, width, room } per board; the back of the shelves is at y0 and the front at y1. */
  function dress(kit, keys, at, y0, y1) {
    const T = crafted().tools({ b3: kit.b3, world: kit.world, normal: kit.normal });
    const out = arrange(keys, at, y1 - y0);
    for (const { item, board: i, x } of out.placed) item.draw(T, x, (y0 + y1) / 2, at[i].z);
    return out;
  }

  const ShelfItems = { LIST, arrange, dress };
  if (node) module.exports = ShelfItems;
  else root.ShelfItems = ShelfItems;
})(typeof self !== 'undefined' ? self : this);
