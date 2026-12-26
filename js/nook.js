/* A child's small bedroom, drawn after particular pictures: a pale oak bunk bed with dinosaur bedding, a little
   desk with a sage chair and a cream lamp, a plant shelf, a cork board with drawings, a closet standing open and
   a woven runner. Axes: x across, y deep (the wall is at -y), heights in metres. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Interiors = node ? require('./interiors.js') : root.Interiors;
  const Model = () => (node ? require('./model.js') : root.Model);
  const { tools, own, oblong, level } = Interiors.bits;

  const TAU = Math.PI * 2;
  const OAK = '#d4b48a', CREAM = '#ece5d6', QUILT = '#e9e2d3', SAGE = '#8f9a80', SHELL = '#96a088', WHITE = '#f1efe9', LINEN = '#efe9dc';
  const DINOS = ['#8e9c79', '#b59b6f', '#96a2a0'];

  /* A board or post with its edges eased. */
  function bar(t, x0, y0, z0, x1, y1, z1, c, { r = 0.01, mat = 'grain', ink = true } = {}) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2;
    if (hx < 0.002 || hy < 0.002 || z1 - z0 < 0.003) return;
    const e = Math.min(r * 0.6, (z1 - z0) / 4, hx / 3, hy / 3);
    const at = (z, k) => level(oblong(cx, cy, hx - k, hy - k, r, 3), z);
    t.T.skin([at(z0, e), at(z0 + e, 0), at(z1 - e, 0), at(z1, e)], c, { mat, inkRows: ink ? [0, 3] : [], inkCols: ink ? [1, 5, 9, 13] : [] });
  }
  /* A flat shape lying level: a print on a cover, a drawing on a board. */
  const flat = (t, pts, z, c) => t.T.skin([pts.map(([x, y]) => [x, y, z]), pts.map(([x, y]) => [x, y, z + 0.0025])], c, { mat: 'plain' });
  /* The same standing up, facing along x or y. */
  const upright = (t, pts, at, c, axis = 'y') => {
    const to = (d) => pts.map(([u, v]) => (axis === 'y' ? [u, at + d, v] : [at + d, u, v]));
    t.T.skin([to(0), to(0.0025)], c, { mat: 'plain' });
  };

  /* Little dinosaurs as outlines about (0, 0), nose toward +u, about 1 long. */
  const SHAPES = [
    // long neck
    [[-0.5, -0.02], [-0.28, 0.06], [-0.1, 0.16], [0.12, 0.15], [0.24, 0.24], [0.3, 0.38], [0.42, 0.42], [0.5, 0.36], [0.4, 0.32], [0.34, 0.2], [0.28, 0.02], [0.24, -0.04], [0.23, -0.18], [0.15, -0.18], [0.14, -0.06], [-0.04, -0.07], [-0.06, -0.18], [-0.14, -0.18], [-0.16, -0.05], [-0.3, -0.04]],
    // plates down its back
    [[-0.5, 0.06], [-0.36, 0.04], [-0.3, 0.16], [-0.22, 0.07], [-0.14, 0.26], [-0.04, 0.13], [0.05, 0.3], [0.13, 0.13], [0.22, 0.22], [0.27, 0.07], [0.42, 0.02], [0.5, -0.06], [0.38, -0.08], [0.24, -0.08], [0.22, -0.2], [0.14, -0.2], [0.12, -0.1], [-0.1, -0.1], [-0.12, -0.2], [-0.2, -0.2], [-0.22, -0.08], [-0.36, -0.02]],
    // horns and a frill
    [[-0.48, -0.04], [-0.3, 0.1], [-0.05, 0.17], [0.14, 0.12], [0.18, 0.3], [0.28, 0.2], [0.3, 0.1], [0.42, 0.22], [0.4, 0.07], [0.52, 0.04], [0.42, -0.06], [0.26, -0.07], [0.24, -0.2], [0.15, -0.2], [0.13, -0.09], [-0.1, -0.09], [-0.12, -0.2], [-0.21, -0.2], [-0.23, -0.07]],
  ];
  const dino = (i, size, cu, cv, turn = 0, flip = 1) => SHAPES[i].map(([u, v]) => [cu + (u * flip * Math.cos(turn) - v * Math.sin(turn)) * size, cv + (u * flip * Math.sin(turn) + v * Math.cos(turn)) * size]);

  /* The stuffed stegosaurus on the pillow. */
  function plush(t, x, y, z) {
    const g = '#7f8f66', light = '#97a67c', tan = '#a8865a';
    t.T.cushion([x, y, z + 0.07], [0.11, 0.065, 0.062], g, { boxy: 0.9, edge: 0.9, mat: 'weave', around: 24, rings: 10 });
    t.T.cushion([x + 0.13, y + 0.005, z + 0.065], [0.052, 0.042, 0.042], g, { boxy: 0.9, edge: 0.9, mat: 'weave', around: 18, rings: 8 });
    t.T.tube([[x - 0.08, y, z + 0.06], [x - 0.15, y + 0.02, z + 0.035], [x - 0.2, y + 0.05, z + 0.025]], (k) => 0.036 - k * 0.026, g, { sides: 10, steps: 10 });
    for (const [dx, dy] of [[0.06, 0.055], [-0.06, 0.055], [0.06, -0.05], [-0.06, -0.05]]) t.T.cushion([x + dx, y + dy, z + 0.022], [0.027, 0.03, 0.022], light, { boxy: 0.8, edge: 0.8, around: 12, rings: 6 });
    [[-0.075, 0.115, 0.026], [-0.025, 0.138, 0.034], [0.035, 0.14, 0.034], [0.09, 0.118, 0.025]].forEach(([dx, up, r]) => {
      t.T.cushion([x + dx, y, z + up], [r, 0.012, r * 0.95], tan, { boxy: 1, edge: 1, around: 14, rings: 6 });
    });
    for (const s of [-1, 1]) t.T.cushion([x + 0.158, y + s * 0.026, z + 0.082], [0.006, 0.006, 0.006], '#33312c', { boxy: 1, edge: 1, seam: false, around: 8, rings: 4 });
  }

  /* One made bed of the bunk, its frame boards running at height z. */
  function bed(t, x0, x1, y0, y1, z) {
    bar(t, x0 + 0.05, y0 + 0.05, z - 0.03, x1 - 0.05, y1 - 0.05, z + 0.01, OAK);
    bar(t, x0 + 0.04, y0 + 0.055, z + 0.01, x1 - 0.04, y1 - 0.055, z + 0.17, CREAM, { r: 0.05, mat: 'weave' });
    // the side boards the mattress sits in, and the screws through the posts
    for (const [a, b] of [[x0, x0 + 0.03], [x1 - 0.03, x1]]) bar(t, a, y0 + 0.06, z - 0.07, b, y1 - 0.06, z + 0.075, OAK);
  }

  function dinobunk(kit) {
    const t = tools(kit), { hw, hd, el } = kit, wood = own(el, OAK);
    const x0 = -hw, x1 = hw, y0 = -hd, y1 = hd, post = 0.075, tall = 1.72, low = 0.27, high = 1.18;
    for (const x of [x0, x1 - post]) for (const y of [y0, y1 - post]) bar(t, x, y, 0, x + post, y + post, tall, wood, { r: 0.012 });
    bed(t, x0, x1, y0, y1, low);
    bed(t, x0, x1, y0, y1, high);
    // end boards: three flat rails at head and foot, above each bed
    for (const y of [y0 + 0.018, y1 - 0.052]) {
      for (const [a, b] of [[low - 0.07, low + 0.075], [low + 0.19, low + 0.29], [high - 0.07, high + 0.075], [high + 0.14, high + 0.26], [high + 0.34, high + 0.47]]) bar(t, x0 + post, y, a, x1 - post, y + 0.034, b, wood);
    }
    // the guard round the top bed: two broad boards down each long side, the room side left open for the ladder
    const gate = y1 - post - 0.5;
    for (const [x, end] of [[x0 + 0.006, gate], [x1 - 0.036, y1 - post]]) {
      for (const [a, b] of [[high + 0.16, high + 0.27], [high + 0.35, high + 0.46]]) bar(t, x, y0 + post, a, x + 0.03, end, b, wood);
    }
    bar(t, x0 + 0.01, gate - 0.035, high + 0.075, x0 + 0.045, gate, high + 0.46, wood);
    // the ladder, on the room side near the foot
    const lx = x0 - 0.035, a = y1 - post - 0.45, b = y1 - post - 0.04;
    for (const y of [a, b - 0.038]) bar(t, lx, y, 0, lx + 0.035, y + 0.038, high + 0.47, wood);
    for (let i = 0; i < 4; i++) bar(t, lx - 0.012, a + 0.03, 0.24 + i * 0.25, lx + 0.052, b - 0.03, 0.272 + i * 0.25, wood);
    for (const x of [x0 - 0.001, x1 + 0.001]) for (const y of [y0 + post / 2, y1 - post / 2]) for (const z of [low, high, high - 0.05 + 0.25]) {
      upright(t, Array.from({ length: 10 }, (_, i) => [y + Math.cos((i / 10) * TAU) * 0.012, z + Math.sin((i / 10) * TAU) * 0.012]), x - (x < 0 ? 0.0025 : 0), '#8d8a84', 'x');
    }

    /* The top bed: a pillow, a stegosaurus, a quilted cream cover and a sage knit throw folded at the foot. */
    const ix0 = x0 + 0.045, ix1 = x1 - 0.045, wide = ix1 - ix0;
    const cover = (z, from, to, c, seed) => t.T.skin(Array.from({ length: 13 }, (_, j) => {
      const y = from + ((to - from) * j) / 12, puff = 0.006 * Math.sin(j * 2.1 + seed);
      return [[ix0, y, z - 0.09], [ix0 + 0.008, y, z - 0.01], [ix0 + 0.06, y, z + 0.018 + puff], [0, y, z + 0.024 - puff], [ix1 - 0.06, y, z + 0.018 + puff], [ix1 - 0.008, y, z - 0.01], [ix1, y, z - 0.09], [0, y, z - 0.095]];
    }), c, { mat: 'weave', inkRows: [0, 12] });
    const top = high + 0.175;
    t.T.cushion([0, y0 + post + 0.2, top + 0.055], [wide * 0.36, 0.17, 0.055], LINEN, { boxy: 0.35, edge: 0.6, crease: 0.05, mat: 'weave', around: 36 });
    cover(top, y0 + 0.5, y1 - post - 0.02, QUILT, 1);
    for (let i = 1; i < 7; i++) { const x = ix0 + (wide * i) / 7; t.T.line([x, y0 + 0.5, top + 0.027], [x, y1 - 0.62, top + 0.027]); }
    for (let y = y0 + 0.62; y < y1 - 0.62; y += 0.13) t.T.line([ix0 + 0.07, y, top + 0.027], [ix1 - 0.07, y, top + 0.027]);
    cover(top + 0.022, y1 - 0.64, y1 - post - 0.015, SAGE, 2);
    for (let y = y1 - 0.61; y < y1 - post - 0.03; y += 0.042) t.T.path(Array.from({ length: 21 }, (_, i) => [ix0 + 0.05 + ((wide - 0.1) * i) / 20, y + (i % 2 ? 0.006 : -0.006), top + 0.05]));
    plush(t, -0.04, y0 + post + 0.36, top + 0.08);

    /* The bottom bed: a pillow and a cover printed with dinosaurs. */
    const under = low + 0.175;
    t.T.cushion([0, y0 + post + 0.2, under + 0.055], [wide * 0.36, 0.17, 0.055], LINEN, { boxy: 0.35, edge: 0.6, crease: 0.05, mat: 'weave', around: 36 });
    cover(under, y0 + 0.5, y1 - post - 0.02, '#eee8da', 3);
    const rows = Math.max(3, Math.floor((y1 - y0 - 0.6) / 0.21));
    for (let j = 0; j < rows; j++) for (let i = 0; i < 3; i++) {
      const n = j * 3 + i, u = ix0 + 0.15 + (i * (wide - 0.3)) / 2 + (j % 2 ? 0.055 : -0.055), v = y0 + 0.62 + (j * (y1 - y0 - 0.76)) / rows;
      flat(t, dino(n % 3, 0.14, u, v, Math.sin(n * 2.3) * 0.25, n % 2 ? 1 : -1), under + 0.031, DINOS[(n * 2) % 3]);
    }
    for (let j = 0; j < rows + 1; j++) for (const x of [ix0 - 0.003, ix1 + 0.0005]) { // and down the sides
      upright(t, dino((j + 1) % 3, 0.11, y0 + 0.62 + j * 0.2, under - 0.055, 0, j % 2 ? 1 : -1), x, DINOS[j % 3], 'x');
    }
  }

  /* A sage moulded chair on splayed wooden legs; its back is toward +y when it is drawn at a desk. */
  function shellchair(t, cx, cy, size) {
    const s = size / 0.44, wood = '#c49c6c';
    const to = (x, y, z) => [cx + x * s, cy + y * s, z * s];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) t.T.tube([to(sx * 0.2, sy * 0.19, 0), to(sx * 0.12, sy * 0.11, 0.42)], (k) => (0.012 + 0.008 * k) * s, wood, { sides: 10, steps: 4, mat: 'grain' });
    const seat = (k, z) => level(oblong(cx, cy, (0.215 - k) * s, (0.205 - k) * s, 0.09 * s, 5), z * s);
    t.T.skin([seat(0.05, 0.415), seat(0.008, 0.435), seat(0, 0.455), seat(0.012, 0.466), seat(0.04, 0.458)], SHELL, { mat: 'gloss', inkRows: [2] });
    // the back curves round and up out of the seat
    const rows = [[0.45, 0.19, 0.15], [0.52, 0.175, 0.2], [0.62, 0.185, 0.215], [0.72, 0.2, 0.225], [0.8, 0.19, 0.232], [0.835, 0.13, 0.235]];
    const skin = (off) => rows.map(([z, hx, y]) => Array.from({ length: 11 }, (_, i) => { const u = (i / 10) * 2 - 1; return to(u * hx, y - 0.075 * u * u + off, z - (z > 0.75 ? 0.035 * u ** 4 : 0)); }));
    const front = skin(-0.012), back = skin(0.012);
    t.T.skin(front.map((row, j) => [...row, ...back[j].slice().reverse()]), SHELL, { mat: 'gloss', inkRows: [rows.length - 1], inkCols: [0, 10, 11, 21] });
  }

  /* A small oak desk on square legs, with a drawer if asked, and its chair. */
  function oakdesk(kit) {
    const t = tools(kit), { hw, hd, w, h, el } = kit, wood = own(el, OAK);
    const deep = Model().deskDepth(el), y0 = -hd, y1 = -hd + deep, top = 0.75, out = el.open > 0 ? Math.min(100, el.open) / 100 : 0;
    bar(t, -hw, y0, top - 0.032, hw, y1, top, wood, { r: 0.006 });
    for (const x of [-hw + 0.012, hw - 0.057]) for (const y of [y0 + 0.012, y1 - 0.057]) bar(t, x, y, 0, x + 0.045, y + 0.045, top - 0.032, wood, { r: 0.006 });
    const drawer = (el.unit || {}).drawer, apron = drawer ? 0.13 : 0.055;
    for (const x of [-hw + 0.02, hw - 0.042]) bar(t, x, y0 + 0.057, top - 0.032 - apron, x + 0.022, y1 - 0.057, top - 0.032, wood);
    bar(t, -hw + 0.057, y0 + 0.02, top - 0.032 - apron, hw - 0.057, y0 + 0.042, top - 0.032, wood);
    if (drawer) { // a drawer front with a slot cut in its top edge to pull it by
      bar(t, -hw + 0.06, y1 - 0.038, top - 0.158, hw - 0.06, y1 - 0.016, top - 0.04, wood, { r: 0.003 });
      upright(t, [[-0.055, top - 0.066], [0.055, top - 0.066], [0.045, top - 0.052], [-0.045, top - 0.052]].reverse(), y1 - 0.016, '#3b2f22');
    }
    if (!el.noChairs && h > deep + 0.1) {
      const size = el.chairW > 0 ? el.chairW : Math.min(0.44, w * 0.6), pushed = y1 + size * 0.14;
      shellchair(t, 0, pushed + Math.max(0, hd - size / 2 - pushed) * out, size);
    }
  }

  /* A cream desk lamp with a domed shade, lit. */
  function domelamp(kit) {
    const t = tools(kit), c = own(kit.el, '#ece3d0');
    t.T.lathe([[0.07, 0], [0.075, 0.008], [0.075, 0.03], [0.066, 0.038], [0.012, 0.04]], c, { sides: 32, mat: 'gloss', inkRows: [0, 2] });
    t.T.tube([[0.02, 0, 0.038], [0.022, 0, 0.3], [0.012, 0.012, 0.39], [-0.025, 0.028, 0.415]], 0.008, c, { sides: 10, steps: 20, mat: 'gloss' });
    const cx = -0.05, cy = 0.04;
    t.T.lathe([[0.082, 0.34], [0.084, 0.36], [0.078, 0.4], [0.06, 0.432], [0.035, 0.45], [0.004, 0.456]], c, { cx, cy, sides: 32, mat: 'gloss', inkRows: [0], caps: false });
    t.T.lathe([[0.078, 0.343], [0.05, 0.352], [0.004, 0.356]], '#fff1c9', { cx, cy, sides: 32, mat: 'gloss', inkRows: [], caps: false });
  }

  /* An oak shelf with a trailing pothos in a white pot, and two books lying flat. */
  function plantshelf(kit) {
    const t = tools(kit), { hw, hd, el } = kit, wood = own(el, OAK);
    bar(t, -hw, -hd, 0, hw, hd, 0.035, wood, { r: 0.006 });
    const px = -hw + 0.13, z = 0.035;
    t.T.lathe([[0.055, z], [0.064, z + 0.006], [0.068, z + 0.125], [0.062, z + 0.128], [0.05, z + 0.11]], WHITE, { cx: px, sides: 28, mat: 'gloss', inkRows: [0, 2] });
    // heart-shaped leaves; `rise` tips the point up or down, `roll` turns one edge higher than the other
    const heart = [[0, 0], [-0.08, 0.3], [0.18, 0.5], [0.5, 0.44], [0.8, 0.2], [1, 0], [0.8, -0.2], [0.5, -0.44], [0.18, -0.5], [-0.08, -0.3]];
    const leaf = (x, y, lz, turn, size, c, rise, roll) => {
      const cos = Math.cos(turn), sin = Math.sin(turn);
      t.T.leaf(heart, c, (u, v) => [x + (u * cos - v * sin) * size, y + (u * sin + v * cos) * size, lz + (u * rise + v * roll - Math.abs(v) * 0.15) * size]);
    };
    const greens = ['#6b8a4e', '#7d9c5a', '#5d7a46', '#90a968'];
    t.T.lathe([[0.062, z + 0.114], [0.002, z + 0.122]], '#5a4532', { cx: px, sides: 20, inkRows: [] });
    for (let i = 0; i < 26; i++) { // loose leaves on their own stalks: the low ones hang over the rim, the top ones stand
      const a = i * 2.39, k = i / 25, far = 0.062 - 0.042 * k + ((i * 7) % 5) * 0.004, up = z + 0.13 + k * 0.095 + ((i * 3) % 4) * 0.007;
      const x = px + Math.cos(a) * far, y = Math.sin(a) * far * 0.8;
      t.T.tube([[px, 0, z + 0.11], [px + Math.cos(a) * far * 0.5, Math.sin(a) * far * 0.4, up + 0.012], [x, y, up]], 0.0018, '#7d9c5a', { sides: 4, steps: 6, dome: false });
      leaf(x, y, up, a + (((i * 11) % 7) - 3) * 0.16, 0.046 + ((i * 5) % 4) * 0.007, greens[i % 4], k * 1.1 - 0.55, (((i * 13) % 5) - 2) * 0.18);
    }
    for (const [dx, drop] of [[-0.085, 0.16], [0.05, 0.09]]) { // vines hanging over the edge
      t.T.tube([[px + dx * 0.5, 0.02, z + 0.15], [px + dx, hd + 0.012, z + 0.085], [px + dx * 1.1, hd + 0.02, z - 0.01], [px + dx * 1.3, hd + 0.018, z - drop]], 0.0022, '#7d9c5a', { sides: 5, steps: 16, dome: false });
      for (let i = 0; i < 5; i++) {
        const k = i / 4, x = px + dx * (1.02 + 0.28 * k), lz = z + 0.07 - k * (drop + 0.06), side = i % 2 ? 1 : -1;
        const at = (u, v) => [x + (u * side * 0.75 - v * 0.65) * 0.042, hd + 0.022 + u * 0.008, lz - (u * 0.65 + v * side * 0.75) * 0.042];
        t.T.leaf(heart, greens[(i + 1) % 4], at);
      }
    }
    for (const [zz, c, short] of [[z, '#d9d0bd', 0], [z + 0.038, '#c9c3b4', 0.012]]) {
      bar(t, hw - 0.25 + short, -hd + 0.015, zz, hw - 0.045, hd - 0.02, zz + 0.036, c, { r: 0.004, mat: 'plain' });
      t.box(hw - 0.242 + short, hd - 0.02, hw - 0.052, hd - 0.018, zz + 0.008, zz + 0.028, '#efebe0', { bare: true });
    }
  }

  /* A cork board in an oak frame with a dinosaur drawing and a house drawing held by wooden pins. */
  function corkboard(kit) {
    const t = tools(kit), { hw, hd, el } = kit, wood = own(el, '#c9a675'), tall = 0.46, face = -hd + 0.018;
    bar(t, -hw, -hd, 0, hw, face - 0.006, tall, '#a9784a', { r: 0.002, mat: 'plain' });
    for (const [a, b] of [[0, 0.028], [tall - 0.028, tall]]) bar(t, -hw, -hd, a, hw, hd, b, wood, { r: 0.004 });
    for (const [a, b] of [[-hw, -hw + 0.028], [hw - 0.028, hw]]) bar(t, a, -hd, 0.028, b, hd, tall - 0.028, wood, { r: 0.004 });
    for (let i = 0; i < 90; i++) { // the fleck of the cork
      const x = -hw + 0.04 + ((i * 0.618) % 1) * (2 * hw - 0.08), z = 0.04 + ((i * 0.381) % 1) * (tall - 0.08);
      upright(t, [[x, z], [x + 0.007, z + 0.002], [x + 0.004, z + 0.007]], face - 0.006, i % 2 ? '#8c5f37' : '#c29465');
    }
    const paper = (x0, x1, z0, z1) => {
      upright(t, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], face, '#f4f1e8');
      for (const [p, q] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) t.T.line([p[0], face + 0.003, p[1]], [q[0], face + 0.003, q[1]]);
    };
    const pin = (x, z) => t.T.tube([[x, face, z], [x, face + 0.018, z]], 0.012, '#c49c6c', { sides: 12, steps: 2 });
    paper(-hw * 0.72, hw * 0.12, tall * 0.36, tall * 0.84);
    upright(t, dino(0, 0.17, -hw * 0.3, tall * 0.54), face + 0.003, '#7f9a5e');
    pin(-hw * 0.3, tall * 0.81);
    const cx = hw * 0.48, base = tall * 0.17;
    paper(hw * 0.2, hw * 0.8, tall * 0.12, tall * 0.46);
    upright(t, [[cx - 0.07, base], [cx - 0.01, base], [cx - 0.01, base + 0.055], [cx - 0.07, base + 0.055]], face + 0.003, '#e9c873');
    upright(t, [[cx - 0.08, base + 0.055], [cx, base + 0.055], [cx - 0.04, base + 0.095]], face + 0.003, '#c2654a');
    upright(t, [[cx - 0.048, base], [cx - 0.032, base], [cx - 0.032, base + 0.028], [cx - 0.048, base + 0.028]], face + 0.0058, '#8a5a3a');
    upright(t, [[cx + 0.042, base], [cx + 0.05, base], [cx + 0.05, base + 0.05], [cx + 0.042, base + 0.05]], face + 0.003, '#8a6440');
    upright(t, Array.from({ length: 12 }, (_, i) => [cx + 0.046 + Math.cos((i / 12) * TAU) * 0.028, base + 0.072 + Math.sin((i / 12) * TAU) * 0.033]), face + 0.0058, '#7fa062');
    pin(cx, tall * 0.43);
  }

  /* A white closet with one door shut and one standing open on hanging clothes and a woven basket. */
  function opencloset(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, body = own(el, WHITE), tall = 2.2, front = hd - 0.022;
    for (const x of [-hw, hw - 0.022]) bar(t, x, -hd, 0, x + 0.022, front, tall, body, { r: 0.003, mat: 'plain' });
    bar(t, -hw, -hd, tall - 0.022, hw, front, tall, body, { r: 0.003, mat: 'plain' });
    bar(t, -hw + 0.022, -hd, 0, hw - 0.022, -hd + 0.015, tall - 0.022, '#dedbd3', { r: 0.002, mat: 'plain' });
    bar(t, -hw + 0.022, -hd, 0.05, hw - 0.022, front, 0.075, body, { r: 0.002, mat: 'plain' });
    bar(t, -0.011, -hd + 0.015, 0.075, 0.011, front, tall - 0.022, body, { r: 0.002, mat: 'plain' });
    bar(t, -hw + 0.022, -hd + 0.015, 1.8, hw - 0.022, front - 0.03, 1.825, body, { r: 0.002, mat: 'plain' });
    // the clothes, hung across the depth of the open side
    const RH = el.rod > 0 ? Math.max(0.95, Math.min(1.75, el.rod)) : 1.73, RY = Math.max(-hd + 0.22, Math.min(hd - 0.24, -0.03 + (el.rodOut || 0))), full = el.bare !== true;
    t.T.tube([[0.02, RY, RH], [hw - 0.03, RY, RH]], 0.013, '#b9bec2', { sides: 10, steps: 2, mat: 'metal' });
    const clothes = ['#f1ece0', '#8b9880', '#6f7f86', '#e6dcc6', '#b9a88a', '#efece6', '#5f6a5a'];
    const count = full ? Math.max(4, Math.floor((hw - 0.1) / 0.085)) : 0;
    for (let i = 0; i < count; i++) {
      const x = 0.075 + (i * (hw - 0.14)) / count, long = 0.55 + 0.17 * ((i * 3) % 4) / 3, c = clothes[i % clothes.length];
      t.T.tube([[x, RY, RH], [x, RY, RH - 0.04]], 0.004, '#8d8a84', { sides: 5, steps: 2 });
      t.T.tube([[x, RY - 0.17, RH - 0.11], [x, RY, RH - 0.045], [x, RY + 0.17, RH - 0.11]], 0.007, '#c49c6c', { sides: 6, steps: 10 });
      const at = (z, half, thick) => [[x - thick, RY - half, z], [x + thick, RY - half, z], [x + thick, RY + half, z], [x - thick, RY + half, z]];
      t.T.skin([at(RH - 0.07, 0.06, 0.012), at(RH - 0.13, 0.19, 0.024), at(RH - 0.28, 0.16, 0.03), at(RH - 0.07 - long, 0.185, 0.026)], c, { mat: 'weave', inkRows: [1, 3], inkCols: [0, 1, 2, 3] });
      if (i % 3 === 2) for (let z = RH - 0.07 - long + 0.06; z < RH - 0.18; z += 0.07) t.T.line([x + 0.033, RY - 0.16, z], [x + 0.033, RY + 0.16, z]);
    }
    // a woven basket with a folded blanket in it
    const bx = hw / 2, ring = (k, z) => level(oblong(bx, 0.02, hw * 0.36 - k, hd * 0.62 - k, 0.05, 5), z);
    if (full) {
      t.T.skin([ring(0.03, 0.076), ring(0.005, 0.1), ring(0, 0.36), ring(0.015, 0.37)], '#b98f5c', { mat: 'weave', inkRows: [0, 2, 3] });
      for (let z = 0.13; z < 0.34; z += 0.045) t.T.path([...ring(-0.002, z), ring(-0.002, z)[0]]);
      bar(t, bx - hw * 0.29, -hd * 0.45, 0.33, bx + hw * 0.29, hd * 0.45, 0.41, '#cfc6b2', { r: 0.04, mat: 'weave' });
    }
    // shelves on the shut side
    for (const z of [0.5, 0.95, 1.4]) bar(t, -hw + 0.022, -hd + 0.015, z, -0.011, front - 0.02, z + 0.02, body, { r: 0.002, mat: 'plain' });
    /* The doors, louvred and framed in white. `hinge` is the edge it turns on, `way` which side of it the door lies. */
    const door = (hinge, way, angle) => {
      const wide = hw - 0.004, cos = Math.cos(angle), sin = Math.sin(angle);
      const at = (u, o, z) => [hinge + way * (u * cos - o * sin), hd - 0.02 + u * sin + o * cos, z];
      const slab = (u0, u1, o0, o1, z0, z1, c) => t.T.skin([[at(u0, o0, z0), at(u1, o0, z0), at(u1, o1, z0), at(u0, o1, z0)], [at(u0, o0, z1), at(u1, o0, z1), at(u1, o1, z1), at(u0, o1, z1)]], c, { mat: 'plain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
      slab(0, 0.055, 0, 0.022, 0.02, tall - 0.004, body);
      slab(wide - 0.055, wide, 0, 0.022, 0.02, tall - 0.004, body);
      for (const [a, b] of [[0.02, 0.12], [1.08, 1.15], [tall - 0.09, tall - 0.004]]) slab(0.055, wide - 0.055, 0, 0.022, a, b, body);
      slab(0.055, wide - 0.055, 0.003, 0.008, 0.12, tall - 0.09, '#e2dfd8');
      for (let z = 0.16; z < tall - 0.12; z += 0.085) if (z < 1.05 || z > 1.17) slab(0.055, wide - 0.055, 0.008, 0.018, z, z + 0.055, body);
      slab(wide - 0.04, wide - 0.028, 0.022, 0.04, 0.98, 1.08, '#4a4845');
    };
    const open = Number.isFinite(el.open) ? Math.min(100, Math.max(0, el.open)) / 100 : 1;
    door(-hw, 1, 0);
    door(hw, -1, open * 1.75);
  }

  /* A woven runner in stripes of cream and oatmeal. */
  function wovenrunner(kit) {
    const t = tools(kit), { hw, hd, h, el } = kit, base = own(el, '#dcd3c2');
    bar(t, -hw, -hd, 0, hw, hd, 0.012, base, { r: 0.015, mat: 'weave' });
    const bands = ['#cabda6', '#ece6d8', '#d2c6b0'];
    for (let y = -hd + 0.05, i = 0; y < hd - 0.06; y += 0.055, i++) {
      t.box(-hw + 0.008, y, hw - 0.008, y + 0.026, 0.012, 0.0145, bands[i % 3], { mat: 'weave', bare: true });
      const n = Math.max(6, Math.round((hw * 2) / 0.045));
      for (let j = i % 2; j < n; j += 2) t.T.line([-hw + 0.02 + (j * (2 * hw - 0.04)) / n, y + 0.038, 0.0135], [-hw + 0.02 + ((j + 0.8) * (2 * hw - 0.04)) / n, y + 0.038, 0.0135]);
    }
    for (const y of [-hd, hd]) for (let x = -hw + 0.015; x < hw - 0.01; x += 0.022) t.T.line([x, y, 0.006], [x, y + Math.sign(y) * Math.min(0.035, h * 0.02), 0.003]);
  }

  const DRAW = { dinobunk, oakdesk, domelamp, plantshelf, corkboard, opencloset, wovenrunner };

  /* ---------- the plan ---------- */
  const PLANS = Object.keys(DRAW);
  function plan(k, style, el, pen) {
    const { x, y, w, h } = k, { line, dot } = pen, cx = x + w / 2, cy = y + h / 2;
    if (style === 'dinobunk') {
      k.rect(x, y, w, h, 0.02); k.rect(x + 0.12, y + 0.12, w - 0.24, 0.34, 0.08); line(k, x + 0.04, y + h - 0.62, x + w - 0.04, y + h - 0.62);
      for (const d of [0.12, 0.5]) line(k, x, y + h - d, x + 0.1, y + h - d);
    } else if (style === 'oakdesk') {
      const deep = Model().deskDepth({ ...el, h }), size = el.chairW > 0 ? el.chairW : Math.min(0.44, w * 0.6), pushed = y + deep + size * 0.14;
      const out = el.open > 0 ? Math.min(100, el.open) / 100 : 0;
      if (!el.noChairs && h > deep + 0.1) k.chair(cx, pushed + Math.max(0, y + h - size / 2 - pushed) * out, size, 0);
      k.rect(x, y, w, deep, 0.02);
    } else if (style === 'domelamp') { dot(k, cx + 0.02, cy, 0.075); dot(k, cx - 0.05, cy + 0.04, 0.084); }
    else if (style === 'plantshelf') { k.rect(x, y, w, h); dot(k, x + 0.13, cy, 0.07); k.rect(x + w - 0.25, y + 0.02, 0.2, h - 0.04); }
    else if (style === 'corkboard') k.rect(x, y, w, h);
    else if (style === 'opencloset') { k.rect(x, y, w, h); line(k, cx, y, cx, y + h); line(k, cx + 0.05, cy, x + w - 0.05, cy); }
    else if (style === 'wovenrunner') { k.rect(x, y, w, h, 0.03); for (let v = y + 0.12; v < y + h - 0.08; v += 0.16) line(k, x + 0.05, v, x + w - 0.05, v); }
  }

  const Nook = { DRAW, PLANS, plan };
  if (node) module.exports = Nook;
  else root.Nook = Nook;
})(typeof self !== 'undefined' ? self : this);
