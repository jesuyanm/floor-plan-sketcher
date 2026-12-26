/* Children's rooms: bunk and loft beds built like real ones (rounded posts, slatted ends, guard boards,
   ladders, stair drawers, a slide), study desks with chairs that tuck under, and the things that go with them. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Interiors = node ? require('./interiors.js') : root.Interiors;
  const D = () => (node ? require('./detail3d.js') : root.Detail3D);
  const R = () => (node ? require('./redrawn.js') : root.Redrawn); // loaded after this file in the page
  const { tools, own, oblong, level } = Interiors.bits;

  const TAU = Math.PI * 2;
  const OAK = '#c6a476', PALE = '#dcc39a', WHITE = '#f2f0ea', DARK = '#6b4a35', SAGE = '#a9b39d', BLUE = '#9fb0b8',
    SAND = '#d9c3a5', ROSE = '#d3a79e', RUST = '#b0694a', NAVY = '#46566e', MUSTARD = '#c9a227', PAPER = '#f7f4ec',
    BRASS = '#b28a4a', STEEL = '#b9bec2', BLACK = '#2b2a29', SLIDE = '#c9d2c3', PINK = '#d99a9a';
  const BOOKS = [RUST, NAVY, SAGE, MUSTARD, ROSE, '#5b7f86', '#e4dccd', '#8a5a7a'];
  const unitOf = (el) => el.unit || {};
  /* How far the chairs are pulled out from the table, 0 (pushed in) to 1. */
  const pulled = (el) => (Number.isFinite(el.open) ? Math.min(100, Math.max(0, el.open)) / 100 : 0);
  const mix = (a, b, t) => a + (b - a) * t;

  /* ---------- soft-edged joinery ---------- */
  /* A board or post with its edges eased, from (x0, y0, z0) to (x1, y1, z1). */
  function bar(t, x0, y0, z0, x1, y1, z1, c, { r = 0.012, mat = 'grain', ink = true } = {}) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2;
    if (hx < 0.003 || hy < 0.003 || z1 - z0 < 0.004) return;
    const e = Math.min(r * 0.6, (z1 - z0) / 4, hx / 3, hy / 3);
    const at = (z, k) => level(oblong(cx, cy, hx - k, hy - k, r, 3), z);
    t.T.skin([at(z0, e), at(z0 + e, 0), at(z1 - e, 0), at(z1, e)], c, { mat, inkRows: ink ? [0, 3] : [], inkCols: ink ? [1, 5, 9, 13] : [] });
  }
  /* A flat slab with its four corners anywhere, `thick` upward: roofs, sloped tops, tilted boards. */
  function sheet(t, corners, thick, c, { mat = 'grain', ink = true } = {}) {
    const top = corners.map(([x, y, z]) => [x, y, z + thick]);
    t.T.skin([corners, top], c, { mat, inkRows: ink ? [0, 1] : [], inkCols: ink ? [0, 1, 2, 3] : [] });
  }
  const knob = (t, x, y, z, r, c) => t.T.lathe([[r * 0.7, z], [r, z + r * 0.5], [r * 0.75, z + r * 1.2], [0.002, z + r * 1.45]], c, { cx: x, cy: y, sides: 14, mat: 'grain', inkRows: [1] });
  const post = (t, x, y, top, c, s = 0.038) => { bar(t, x - s, y - s, 0, x + s, y + s, top, c, { r: 0.016 }); knob(t, x, y, top, s * 0.9, c); };

  /* Drawer and door fronts on a face looking +y, +x or -x; they open with the How far open control. */
  const toward = {
    front: (t, at) => (a, aw, out, thick, lo, hi, c, o) => t.box(a, at + out, a + aw, at + out + thick, lo, hi, c, o),
    right: (t, at) => (a, aw, out, thick, lo, hi, c, o) => t.box(at + out, a, at + out + thick, a + aw, lo, hi, c, o),
    left: (t, at) => (a, aw, out, thick, lo, hi, c, o) => t.box(at - out - thick, a, at - out, a + aw, lo, hi, c, o),
  };
  const drawer = (t, way, at, u, wide, z0, z1, c) => D().shaker(toward[way](t, at), u, wide, z0, z1, c, BRASS, 'drawer');

  /* ---------- bedding, guards, ladders ---------- */
  /* A bed tier between posts: deep side boards, slatted ends and a made-up mattress. Head at y0. */
  function tier(t, kit, x0, x1, y0, y1, z, wood, { cover, throwC, seed = 3, head = true, foot = true } = {}) {
    for (const x of [x0 + 0.012, x1 - 0.042]) bar(t, x, y0 + 0.05, z, x + 0.03, y1 - 0.05, z + 0.15, wood);
    t.box(x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.04, z + 0.08, z + 0.1, wood, { mat: 'grain' });
    for (const [y, tall, wanted] of [[y0 + 0.022, 0.5, head], [y1 - 0.052, 0.42, foot]]) {
      bar(t, x0 + 0.06, y, z, x1 - 0.06, y + 0.03, z + 0.15, wood);
      if (!wanted) continue;
      bar(t, x0 + 0.06, y - 0.002, z + tall - 0.07, x1 - 0.06, y + 0.032, z + tall, wood, { r: 0.015 });
      const n = Math.max(3, Math.round((x1 - x0 - 0.16) / 0.14)), gap = (x1 - x0 - 0.16) / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + 0.08 + gap * (i + 0.5);
        bar(t, x - 0.028, y + 0.006, z + 0.15, x + 0.028, y + 0.024, z + tall - 0.07, wood, { r: 0.008 });
      }
    }
    R().made(kit, (x0 + x1) / 2, y0 + 0.07, y1 - 0.07, x1 - x0 - 0.13, z + 0.095, { cover, throwC, drop: 0.075, seed });
  }
  /* A guard: two boards with short uprights, along y (at x) or along x (at y). */
  function guard(t, along, at, a, b, z, wood) {
    const piece = (u0, u1, w0, w1, z0, z1) => (along === 'y' ? bar(t, at + w0, u0, z0, at + w1, u1, z1, wood) : bar(t, u0, at + w0, z0, u1, at + w1, z1, wood));
    piece(a, b, -0.012, 0.012, z + 0.11, z + 0.19);
    piece(a, b, -0.014, 0.014, z + 0.25, z + 0.32);
    const n = Math.max(2, Math.round((b - a) / 0.6) + 1);
    for (let i = 0; i < n; i++) {
      const u = mix(a + 0.025, b - 0.025, i / (n - 1));
      piece(u - 0.02, u + 0.02, -0.01, 0.01, z - 0.04, z + 0.29);
    }
  }
  /* A ladder: two rounded side rails from `foot` up to `head`, and flat treads wide enough to stand on. */
  function ladder(t, foot, head, wide, across, wood, to) {
    const [ax, ay] = across; // the way the treads run
    const rail = (s, p, z) => [p[0] + ax * s * wide / 2, p[1] + ay * s * wide / 2, z];
    for (const s of [-1, 1]) t.T.tube([rail(s, foot, 0.005), rail(s, head, to)], 0.026, wood, { sides: 10, steps: 8, mat: 'grain', squash: 1.3 });
    for (let z = 0.27; z < to - 0.22; z += 0.27) {
      const k = z / to, x = mix(foot[0], head[0], k), y = mix(foot[1], head[1], k), hx = Math.abs(ax) * wide / 2 + Math.abs(ay) * 0.045, hy = Math.abs(ay) * wide / 2 + Math.abs(ax) * 0.045;
      bar(t, x - hx, y - hy, z, x + hx, y + hy, z + 0.032, wood);
    }
  }

  /* ---------- chairs and the things on a desk ---------- */
  /* A child's chair at (cx, cy) with its back on the +y side when turn is 0. */
  function chair(t, cx, cy, size, turn, colour, seat = 0.4, wood = PALE) {
    const c = Math.cos(turn), s = Math.sin(turn), q = size / 2 - 0.035;
    const to = (x, y, z) => [cx + x * c - y * s, cy + x * s + y * c, z];
    for (const sx of [-1, 1]) {
      t.T.tube([to(sx * (q + 0.012), -q - 0.012, 0.004), to(sx * q * 0.86, -q * 0.86, seat - 0.02)], 0.018, wood, { sides: 9, steps: 4, mat: 'grain' });
      t.T.tube([to(sx * (q + 0.012), q + 0.012, 0.004), to(sx * q * 0.86, q * 0.88, seat), to(sx * q * 0.84, q * 0.98, seat + 0.3)], 0.019, wood, { sides: 9, steps: 12, mat: 'grain' });
    }
    const half = size / 2 - 0.012;
    const pts = (k, z) => level(oblong(0, 0, half - k, half - k, size * 0.2, 4), z).map(([x, y]) => to(x, y, z));
    t.T.skin([pts(0.012, seat - 0.022), pts(0, seat - 0.012), pts(0, seat), pts(0.012, seat + 0.012)], wood, { mat: 'grain', inkRows: [1, 2] });
    t.T.skin([pts(0.04, seat + 0.012), pts(0.028, seat + 0.028), pts(0.07, seat + 0.038)], colour, { mat: 'weave', inkRows: [0] });
    t.T.tube([to(-q * 0.9, q * 0.93, seat + 0.23), to(0, q * 1.1, seat + 0.24), to(q * 0.9, q * 0.93, seat + 0.23)], 0.052, colour, { sides: 12, steps: 16, squash: 0.3 });
  }
  /* A desk lamp, a pencil pot and an open book, set out on a top at height z. */
  function lamp(t, x, y, z, c) {
    t.T.lathe([[0.06, z], [0.062, z + 0.012], [0.02, z + 0.022]], c, { cx: x, cy: y, sides: 24, mat: 'gloss', inkRows: [0, 1] });
    t.T.tube([[x, y, z + 0.02], [x - 0.01, y - 0.02, z + 0.2], [x + 0.06, y + 0.04, z + 0.33]], 0.008, c, { sides: 8, steps: 14, mat: 'gloss' });
    t.T.tube([[x + 0.05, y + 0.035, z + 0.335], [x + 0.13, y + 0.1, z + 0.29]], (k) => 0.018 + k * 0.042, c, { sides: 18, steps: 8, mat: 'gloss', dome: false });
  }
  function pencils(t, x, y, z, c) {
    t.T.lathe([[0.032, z], [0.036, z + 0.09], [0.031, z + 0.092]], c, { cx: x, cy: y, sides: 18, mat: 'gloss', inkRows: [0, 1] });
    [RUST, NAVY, MUSTARD, SAGE, PINK].forEach((col, i) => {
      const a = i * 1.3;
      t.T.tube([[x + Math.cos(a) * 0.008, y + Math.sin(a) * 0.008, z + 0.05], [x + Math.cos(a) * 0.03, y + Math.sin(a) * 0.03, z + 0.15 + (i % 3) * 0.012]], 0.0045, col, { steps: 1, sides: 6 });
    });
  }
  function openbook(t, x, y, z) {
    for (const s of [-1, 1]) sheet(t, [[x, y - 0.09, z + 0.012], [x + s * 0.13, y - 0.09, z + 0.004], [x + s * 0.13, y + 0.09, z + 0.004], [x, y + 0.09, z + 0.012]], 0.004, PAPER, { mat: 'plain' });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) t.T.path([[x + s * 0.02, y - 0.06 + i * 0.035, z + 0.018], [x + s * 0.11, y - 0.06 + i * 0.035, z + 0.012]]);
  }
  /* A row of books standing on a shelf from x0 to x1, their backs at y. */
  function books(t, x0, x1, y, z, seed, tall = 0.22, deep = 0.14) {
    let x = x0 + 0.01;
    for (let i = 0; x < x1 - 0.035; i++) {
      const n = Math.abs(Math.sin((seed + i) * 91.7)), wide = 0.022 + 0.022 * n, high = tall * (0.72 + 0.28 * Math.abs(Math.sin((seed + i) * 37.1)));
      if (n > 0.14) bar(t, x, y, z, x + wide - 0.003, y + deep, z + high, BOOKS[(seed + i) % BOOKS.length], { r: 0.004, mat: 'plain' });
      x += wide;
    }
  }
  /* A slim-legged desk top from (x0, y0) to (x1, y1), its top surface at z. */
  function desktop(t, x0, x1, y0, y1, z, wood, { legs = true } = {}) {
    bar(t, x0, y0, z - 0.032, x1, y1, z, wood, { r: 0.03 });
    if (legs) for (const [x, sx] of [[x0 + 0.055, -1], [x1 - 0.055, 1]]) for (const [y, sy] of [[y0 + 0.055, -1], [y1 - 0.055, 1]])
      t.T.tube([[x + sx * 0.015, y + sy * 0.015, 0.004], [x, y, z - 0.03]], (k) => 0.018 + k * 0.01, wood, { sides: 10, steps: 6, mat: 'grain' });
  }
  /* A shallow box under a desk top with its drawer front. */
  function underdrawer(t, x0, x1, y0, y1, z, wood) {
    bar(t, x0, y0 + 0.02, z - 0.155, x1, y1 - 0.035, z - 0.032, wood, { r: 0.008 });
    bar(t, x0 + 0.012, y1 - 0.038, z - 0.143, x1 - 0.012, y1 - 0.022, z - 0.042, wood, { r: 0.006 });
    t.T.tube([[(x0 + x1) / 2 - 0.04, y1 - 0.012, z - 0.088], [(x0 + x1) / 2 + 0.04, y1 - 0.012, z - 0.088]], 0.008, BRASS, { steps: 2, sides: 8, mat: 'metal' });
  }

  /* ---------- the beds ---------- */
  /* Beds are drawn head at -y. One that is wider than it is deep lies across, its ladder side to the front. */
  function lengthwise(kit) {
    if (!(kit.w > kit.h)) return { kit, t: tools(kit) };
    const { k, world, normal } = kit, at = (x, y) => k.at(-y, x);
    const turned = {
      ...kit, k: { ...k, at }, w: kit.h, h: kit.w, hw: kit.hd, hd: kit.hw,
      world: (x, y, z) => world(-y, x, z), normal: (x, y, z) => normal(-y, x, z),
    };
    return { kit: turned, t: tools(turned) };
  }
  const bedWood = (el) => own(el, OAK);

  function bunk(given) {
    const { kit, t } = lengthwise(given), { hw, hd, el } = kit, wood = bedWood(el);
    const x0 = -hw, x1 = hw - 0.11, y0 = -hd, y1 = hd, low = 0.24, high = 1.22;
    for (const x of [x0 + 0.04, x1 - 0.04]) for (const y of [y0 + 0.04, y1 - 0.04]) post(t, x, y, 1.72, wood);
    tier(t, kit, x0, x1, y0, y1, low, wood, { cover: SAGE, throwC: SAND, seed: 3 });
    tier(t, kit, x0, x1, y0, y1, high, wood, { cover: BLUE, seed: 7 });
    guard(t, 'y', x0 + 0.027, y0 + 0.08, y1 - 0.08, high + 0.15, wood);
    guard(t, 'y', x1 - 0.027, y0 + 0.08, y1 - 0.72, high + 0.15, wood);
    // two drawers that roll out from under the bottom bunk
    const each = (y1 - y0 - 0.2) / 2;
    t.box(x0 + 0.06, y0 + 0.08, x1 - 0.07, y1 - 0.08, 0.035, low - 0.02, wood, { mat: 'grain' });
    for (let i = 0; i < 2; i++) drawer(t, 'right', x1 - 0.07, y0 + 0.1 + i * each + 0.006, each - 0.012, 0.03, low - 0.01, wood);
    ladder(t, [hw - 0.03, y1 - 0.43], [x1 - 0.005, y1 - 0.43], 0.4, [0, 1], wood, high + 0.5);
  }

  function highsleeper(given) {
    const { kit, t } = lengthwise(given), { hw, hd, el } = kit, wood = bedWood(el);
    const x0 = -hw, x1 = hw - 0.26, y0 = -hd, y1 = hd, high = 1.18;
    for (const x of [x0 + 0.04, x1 - 0.04]) for (const y of [y0 + 0.04, y1 - 0.04]) post(t, x, y, 1.68, wood);
    tier(t, kit, x0, x1, y0, y1, high, wood, { cover: SAND, throwC: SAGE, seed: 4 });
    guard(t, 'y', x0 + 0.027, y0 + 0.08, y1 - 0.08, high + 0.15, wood);
    guard(t, 'y', x1 - 0.027, y0 + 0.08, y1 - 0.72, high + 0.15, wood);
    for (const y of [y0 + 0.04, y1 - 0.04]) bar(t, x0 + 0.06, y - 0.014, 0.34, x1 - 0.06, y + 0.014, 0.44, wood);
    bar(t, x0 + 0.026, y0 + 0.06, 0.34, x0 + 0.056, y1 - 0.06, 0.44, wood);
    ladder(t, [hw - 0.04, y1 - 0.43], [x1 + 0.01, y1 - 0.43], 0.42, [0, 1], wood, high + 0.5);
  }

  function loft(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = bedWood(el);
    const x0 = -hw, x1 = hw - 0.09, y0 = -hd, y1 = hd, high = 1.34;
    for (const x of [x0 + 0.04, x1 - 0.04]) for (const y of [y0 + 0.04, y1 - 0.04]) post(t, x, y, 1.84, wood);
    tier(t, kit, x0, x1, y0, y1, high, wood, { cover: BLUE, seed: 5 });
    guard(t, 'y', x0 + 0.027, y0 + 0.08, y1 - 0.08, high + 0.15, wood);
    guard(t, 'y', x1 - 0.027, y0 + 0.08, y1 - 0.72, high + 0.15, wood);
    ladder(t, [hw - 0.03, y1 - 0.43], [x1 - 0.005, y1 - 0.43], 0.4, [0, 1], wood, high + 0.5);
    // shelves at the head end, with books and a box
    const s0 = y0 + 0.09, s1 = y0 + 0.36;
    for (const z of [0.12, 0.46, 0.8]) bar(t, x0 + 0.06, s0, z, x1 - 0.06, s1, z + 0.025, wood);
    books(t, x0 + 0.08, x1 - 0.28, s0 + 0.06, 0.485, 3);
    books(t, x0 + 0.2, x1 - 0.1, s0 + 0.06, 0.145, 9, 0.28);
    bar(t, x1 - 0.3, s0 + 0.03, 0.825, x1 - 0.09, s1 - 0.03, 0.96, ROSE, { r: 0.03, mat: 'weave' });
    // the study desk under the foot end, its chair tucked in
    const top = 0.74, d0 = y1 - 0.64, d1 = y1 - 0.09;
    if (!el.noChairs) chair(t, -0.04, mix(d1 + 0.04, d1 + 0.3, pulled(el)), el.chairW > 0 ? el.chairW : Math.min(0.42, w * 0.44), 0, SAGE, 0.43, wood);
    desktop(t, x0 + 0.07, x1 - 0.07, d0, d1, top, wood, { legs: false });
    for (const x of [x0 + 0.075, x1 - 0.105]) bar(t, x, d0 + 0.02, 0, x + 0.03, d1 - 0.02, top - 0.03, wood);
    underdrawer(t, x1 - 0.42, x1 - 0.11, d0, d1, top, wood);
    lamp(t, x0 + 0.19, d0 + 0.13, top, RUST);
    pencils(t, x1 - 0.2, d0 + 0.1, top, NAVY);
    openbook(t, -0.05, d1 - 0.18, top);
  }

  /* Stair treads that are each a drawer, climbing from y1 side or along x. */
  function stairbunk(kit) {
    const t = tools(kit), { hw, hd, el } = kit, wood = bedWood(el);
    const stair = Math.min(0.62, kit.w * 0.25), x1 = hw - stair, y0 = -hd, y1 = hd - 0.03, low = 0.22, high = 1.22;
    for (const x of [-hw + 0.04, x1 - 0.04]) for (const y of [y0 + 0.04, y1 - 0.04]) post(t, x, y, 1.74, wood);
    // the beds lie along the wall: drawn in a turned frame, heads to the left
    const across = { ...kit, world: (x, y, z) => kit.world(y, -x, z), normal: (x, y, z) => kit.normal(y, -x, z), k: { ...kit.k, at: (x, y) => kit.k.at(y, -x) } };
    const ta = tools(across);
    tier(ta, across, -y1, -y0, -hw, x1, low, wood, { cover: SAGE, throwC: SAND, seed: 3 });
    tier(ta, across, -y1, -y0, -hw, x1, high, wood, { cover: BLUE, seed: 7 });
    guard(t, 'x', y0 + 0.027, -hw + 0.08, x1 - 0.08, high + 0.15, wood);
    guard(t, 'x', y1 - 0.027, -hw + 0.08, x1 - 0.08, high + 0.15, wood);
    bar(t, -hw + 0.06, y0 + 0.08, 0.035, x1 - 0.06, y1 - 0.08, low - 0.02, wood);
    const half = (x1 + hw - 0.16) / 2;
    for (let i = 0; i < 2; i++) drawer(t, 'front', y1 - 0.08, -hw + 0.08 + i * half + 0.006, half - 0.012, 0.03, low - 0.01, wood);
    const n = 4, step = stair / n;
    for (let i = 0; i < n; i++) {
      const x = x1 + i * step, up = (high * (n - i)) / n;
      t.box(x + 0.004, y0 + 0.02, x + step - 0.004, y1 - 0.04, 0, up - 0.03, wood, { mat: 'grain' });
      bar(t, x, y0 + 0.02, up - 0.03, x + step + 0.012, y1 - 0.01, up, PALE, { r: 0.01 });
      for (let z = 0.04; z < up - 0.12; z += 0.3) drawer(t, 'front', y1 - 0.04, x + 0.012, step - 0.024, z, Math.min(up - 0.045, z + 0.29), wood);
    }
    t.T.tube([[hw - 0.02, y1 - 0.02, high / n], [x1 + step / 2, y1 - 0.02, high + 0.34], [x1 - 0.02, y1 - 0.02, high + 0.42]], 0.02, wood, { sides: 10, steps: 20, mat: 'grain' });
    for (const [x, z] of [[hw - 0.03, high / n], [x1 + stair / 2, high / 2]]) bar(t, x - 0.014, y1 - 0.034, z, x + 0.014, y1 - 0.006, z + 0.6, wood);
  }

  /* A wide bunk below, a single above running the other way, and stair drawers at the far end. */
  function widebunk(kit) {
    const t = tools(kit), { hw, hd, el } = kit, wood = own(el, DARK), high = 1.3;
    const wide = Math.min(1.5, kit.w * 0.62), deep = Math.min(1.05, kit.h * 0.48), stair = 0.5, x1 = hw - stair;
    tier(t, kit, -hw, -hw + wide, -hd, hd, 0.2, wood, { cover: SAND, throwC: NAVY, seed: 2 });
    for (const x of [-hw + 0.04, -hw + wide - 0.04]) for (const y of [hd - 0.04]) post(t, x, y, 0.7, wood);
    for (const x of [-hw + 0.04, x1 - 0.04]) for (const y of [-hd + 0.04, -hd + deep - 0.04]) post(t, x, y, 1.8, wood);
    const across = { ...kit, world: (x, y, z) => kit.world(y, -x, z), normal: (x, y, z) => kit.normal(y, -x, z), k: { ...kit.k, at: (x, y) => kit.k.at(y, -x) } };
    tier(tools(across), across, hd - deep, hd, -hw, x1, high, wood, { cover: BLUE, seed: 6 });
    guard(t, 'x', -hd + 0.027, -hw + 0.08, x1 - 0.08, high + 0.15, wood);
    guard(t, 'x', -hd + deep - 0.027, -hw + 0.08, x1 - 0.08, high + 0.15, wood);
    const n = 5, step = 0.26;
    for (let i = 0; i < n; i++) { // highest at the back, against the top bunk
      const y = -hd + i * step, up = (high * (n - i)) / n;
      t.box(x1 + 0.02, y + 0.004, hw - 0.03, y + step - 0.004, 0, up - 0.03, wood, { mat: 'grain' });
      bar(t, x1, y, up - 0.03, hw, y + step + 0.012, up, OAK, { r: 0.01 });
      for (let z = 0.04; z < up - 0.12; z += 0.34) drawer(t, 'right', hw - 0.03, y + 0.012, step - 0.024, z, Math.min(up - 0.045, z + 0.33), wood);
    }
  }

  function towerbunk(kit) {
    const t = tools(kit), { hw, hd, el } = kit, wood = bedWood(el);
    const bw = kit.w * 0.6, deep = Math.min(1.05, kit.h * 0.5), x1 = -hw + bw, y0 = -hd, y1 = -hd + deep, low = 0.2, high = 1.2;
    for (const x of [-hw + 0.04, x1 - 0.04]) for (const y of [y0 + 0.04, y1 - 0.04]) post(t, x, y, 1.72, wood);
    const across = { ...kit, world: (x, y, z) => kit.world(y, -x, z), normal: (x, y, z) => kit.normal(y, -x, z), k: { ...kit.k, at: (x, y) => kit.k.at(y, -x) } };
    const ta = tools(across);
    tier(ta, across, -y1, -y0, -hw, x1, low, wood, { cover: BLUE, throwC: SAND, seed: 2 });
    tier(ta, across, -y1, -y0, -hw, x1, high, wood, { cover: SAND, seed: 5 });
    guard(t, 'x', y0 + 0.027, -hw + 0.08, x1 - 0.08, high + 0.15, wood);
    guard(t, 'x', y1 - 0.027, -hw + 0.08, x1 - 0.66, high + 0.15, wood);
    ladder(t, [x1 - 0.36, y1 + 0.16], [x1 - 0.36, y1 - 0.02], 0.4, [1, 0], wood, high + 0.5);
    // the play tower: a deck, railings and a pitched plank roof
    const eave = 2.0, ridge = 2.34, mid = (x1 + hw) / 2;
    for (const x of [x1 + 0.04, hw - 0.04]) for (const y of [y0 + 0.04, y1 - 0.04]) bar(t, x - 0.038, y - 0.038, 0, x + 0.038, y + 0.038, eave, wood, { r: 0.016 });
    bar(t, x1, y0, high, hw, y1, high + 0.11, wood);
    guard(t, 'x', y0 + 0.027, x1 + 0.08, hw - 0.08, high + 0.15, wood);
    guard(t, 'y', hw - 0.027, y0 + 0.08, y1 - 0.08, high + 0.15, wood);
    for (const s of [-1, 1]) {
      const edge = mid + s * ((hw - x1) / 2 + 0.06);
      for (let i = 0; i < 4; i++) { // overlapping roof boards, eave to ridge
        const a = i / 4, b = (i + 1.06) / 4;
        const p = (k) => [mix(edge, mid, k), mix(eave - 0.04, ridge, k) + i * 0.002];
        const [xa, za] = p(a), [xb, zb] = p(Math.min(1, b));
        sheet(t, [[xa, y0 - 0.03, za], [xb, y0 - 0.03, zb], [xb, y1 + 0.03, zb], [xa, y1 + 0.03, za]], 0.022, SAGE);
      }
    }
    for (const y of [y0 + 0.04, y1 - 0.04]) {
      sheet(t, [[x1 + 0.03, y, eave - 0.06], [hw - 0.03, y, eave - 0.06], [hw - 0.03, y, eave], [x1 + 0.03, y, eave]], 0.012, wood);
      t.T.tube([[x1 + 0.04, y, eave], [mid, y, ridge - 0.02], [mid, y, ridge - 0.02]], 0.02, wood, { sides: 8, steps: 4 });
      t.T.tube([[mid, y, ridge - 0.02], [hw - 0.04, y, eave]], 0.02, wood, { sides: 8, steps: 4 });
    }
    // the slide: a smooth trough with raised sides, curving out to a flat run at the bottom
    const run = hd - y1 - 0.04, cx = mid, wideS = Math.min(0.46, (hw - x1) * 0.6);
    const heights = [[0, high + 0.1], [0.08, high + 0.07], [0.24, high - 0.14], [0.48, 0.66], [0.72, 0.3], [0.86, 0.2], [1, 0.2]];
    const lip = wideS / 2;
    const loop = [[-lip - 0.02, 0.13], [-lip, -0.03], [lip, -0.03], [lip + 0.02, 0.13], [lip - 0.02, 0.135], [lip - 0.045, 0.015], [-lip + 0.045, 0.015], [-lip + 0.02, 0.135]];
    t.T.skin(heights.map(([k, z]) => loop.map(([dx, dz]) => [cx + dx, y1 - 0.02 + run * k, z + dz])), SLIDE, { mat: 'gloss', inkRows: [0, heights.length - 1], inkCols: [0, 3, 4, 7] });
    for (const s of [-1, 1]) bar(t, cx + s * (lip - 0.05) - 0.02, y1 + run * 0.86, 0, cx + s * (lip - 0.05) + 0.02, y1 + run * 0.86 + 0.04, 0.17, wood);
    // curtains for a den under the deck
    for (const s of [0, 1]) {
      const x = s ? hw - 0.12 : x1 + 0.12, way = s ? -1 : 1;
      t.T.tube([[x, y1 - 0.02, high - 0.01], [x + way * 0.05, y1 - 0.02, 0.62], [x - way * 0.01, y1 - 0.02, 0.1]], (k) => 0.15 - 0.07 * Math.sin(Math.PI * k), ROSE, { sides: 18, steps: 20, mat: 'weave', squash: 0.3 });
    }
    t.T.tube([[x1 + 0.05, y1 - 0.02, high - 0.015], [hw - 0.05, y1 - 0.02, high - 0.015]], 0.012, BRASS, { steps: 2, mat: 'metal' });
  }

  /* ---------- study desks ---------- */
  /* With room for a chair the desk takes the back of the footprint; a shallow one is all desk. */
  const deskDeep = (h) => (h >= 0.8 ? h * 0.6 : h);
  function kdesk(kit) {
    const t = tools(kit), { hw, hd, w, h, el } = kit, kind = unitOf(el).kind || 'drawer', wood = own(el, PALE);
    const deep = el.deskD > 0 ? Math.min(el.deskD, h) : deskDeep(h), y0 = -hd, y1 = -hd + deep, p = pulled(el), seated = h >= 0.8 && !el.noChairs;
    const size = el.chairW > 0 ? el.chairW : Math.min(0.42, h * 0.45);
    const at = (cx, edge, colour, turn = 0) => seated && chair(t, cx, mix(edge - size / 2 + 0.09, hd - size / 2, p), size, turn, colour, 0.4, wood);
    if (kind === 'corner') {
      const d = Math.min(0.55, w * 0.44, h * 0.44), top = 0.68;
      if (!el.noChairs) {
        const k = 0.45 + 0.55 * p;
        chair(t, hw - d - 0.28 * k, -hd + d + 0.28 * k, size, Math.PI / 4, SAGE, 0.4, wood);
      }
      desktop(t, -hw, hw, y0, y0 + d, top, wood, { legs: false });
      desktop(t, hw - d, hw, y0 + d - 0.02, hd, top, wood, { legs: false });
      for (const [x, y] of [[-hw + 0.05, y0 + 0.05], [-hw + 0.05, y0 + d - 0.05], [hw - 0.05, y0 + 0.05], [hw - d + 0.05, hd - 0.05], [hw - 0.05, hd - 0.05]])
        t.T.tube([[x, y, 0.004], [x, y, top - 0.03]], 0.024, wood, { sides: 10, steps: 3, mat: 'grain' });
      underdrawer(t, -hw + 0.08, -hw + 0.46, y0, y0 + d, top, wood);
      bar(t, -hw, y0, top + 0.3, -hw + w * 0.55, y0 + 0.17, top + 0.322, wood);
      books(t, -hw + 0.04, -hw + w * 0.45, y0 + 0.02, top + 0.322, 5);
      lamp(t, hw - 0.19, y0 + 0.14, top, SAGE);
      pencils(t, hw - 0.14, hd - 0.16, top, RUST);
      openbook(t, -hw + (w - d) * 0.55, y0 + d * 0.62, top);
      return;
    }
    if (kind === 'two') {
      const top = 0.68;
      at(-w * 0.27, y1, SAGE); at(w * 0.27, y1, BLUE);
      desktop(t, -hw, hw, y0, y1, top, wood);
      for (const x of [-0.2, -0.008]) bar(t, x, y0 + 0.03, 0.02, x + 0.208, y1 - 0.08, top - 0.032, wood);
      for (let i = 0; i < 3; i++) drawer(t, 'front', y1 - 0.08, -0.19, 0.38, 0.06 + i * 0.19, 0.24 + i * 0.19, wood);
      for (const [s, c] of [[-1, RUST], [1, NAVY]]) { lamp(t, s * hw - s * 0.2, y0 + 0.14, top, c); pencils(t, s * 0.1, y0 + 0.13, top, c); openbook(t, s * w * 0.27, y1 - 0.18, top); }
      return;
    }
    if (kind === 'tilt') { // a height-adjustable desk: two columns, a tilted top and a pencil ledge
      const top = 0.66;
      at(0, y1, BLUE);
      for (const x of [-hw + 0.14, hw - 0.14]) {
        bar(t, x - 0.035, y0 + 0.06, 0, x + 0.035, y1 - 0.04, 0.045, WHITE, { r: 0.02, mat: 'gloss' });
        bar(t, x - 0.032, y0 + 0.13, 0.045, x + 0.032, y0 + 0.19, 0.4, WHITE, { r: 0.012, mat: 'gloss' });
        bar(t, x - 0.022, y0 + 0.14, 0.4, x + 0.022, y0 + 0.18, top - 0.04, STEEL, { r: 0.008, mat: 'metal' });
      }
      bar(t, -hw + 0.14, y0 + 0.145, 0.3, hw - 0.14, y0 + 0.175, 0.36, WHITE, { mat: 'gloss' });
      bar(t, -hw, y0, top - 0.04, hw, y0 + 0.19, top, WHITE, { r: 0.025, mat: 'gloss' });
      sheet(t, [[-hw, y0 + 0.2, top - 0.032], [hw, y0 + 0.2, top - 0.032], [hw, y1, top + 0.055], [-hw, y1, top + 0.055]].map(([x, y, z]) => [x, y, y > y0 + 0.3 ? top - 0.032 : z]), 0.03, wood);
      bar(t, -hw + 0.03, y1 - 0.025, top - 0.002, hw - 0.03, y1, top + 0.016, wood);
      knob(t, hw - 0.14, y1 - 0.06, top - 0.09, 0.022, STEEL);
      lamp(t, -hw + 0.16, y0 + 0.09, top, BLUE); pencils(t, hw - 0.13, y0 + 0.1, top, MUSTARD); openbook(t, 0.02, y0 + 0.36, top);
      return;
    }
    const top = 0.68;
    at(kind === 'hutch' ? -w * 0.08 : 0, y1, kind === 'hutch' ? ROSE : SAGE);
    desktop(t, -hw, hw, y0, y1, top, wood);
    underdrawer(t, hw - 0.44, hw - 0.09, y0, y1, top, wood);
    if (kind === 'hutch') {
      for (const x of [-hw, hw - 0.022]) bar(t, x, y0, top, x + 0.022, y0 + 0.2, top + 0.68, wood);
      for (const z of [0.36, 0.66]) bar(t, -hw + 0.02, y0, top + z, hw - 0.02, y0 + 0.2, top + z + 0.022, wood);
      bar(t, -hw + 0.02, y0, top, hw - 0.02, y0 + 0.012, top + 0.36, '#c3a074', { r: 0.004 }); // the pin board
      for (const [x, z, c, a] of [[-0.26, 0.19, PAPER, 0.16], [-0.04, 0.14, SAND, 0.11], [0.17, 0.2, BLUE, 0.13]])
        t.box(x, y0 + 0.012, x + a, y0 + 0.015, top + z, top + z + a, c, { mat: 'plain' });
      books(t, -hw + 0.04, hw * 0.35, y0 + 0.03, top + 0.382, 2);
      bar(t, hw - 0.3, y0 + 0.03, top + 0.382, hw - 0.07, y0 + 0.17, top + 0.52, ROSE, { r: 0.03, mat: 'weave' });
      books(t, -hw * 0.2, hw - 0.04, y0 + 0.03, top + 0.682, 12, 0.19);
      t.T.lathe([[0.045, top + 0.682], [0.06, top + 0.74], [0.052, top + 0.745]], WHITE, { cx: -hw + 0.16, cy: y0 + 0.1, sides: 18, mat: 'gloss', inkRows: [1] });
      for (let i = 0; i < 6; i++) t.T.tube([[-hw + 0.16, y0 + 0.1, top + 0.73], [-hw + 0.16 + Math.cos(i) * 0.08, y0 + 0.1 + Math.sin(i) * 0.05, top + 0.82 + (i % 3) * 0.02]], (k) => 0.016 * (1 - k * 0.8), '#7f9468', { steps: 6, mat: 'leaves' });
    }
    if (kind === 'books') { // a bookcase built into one end
      for (const x of [-hw, -hw + 0.34]) bar(t, x, y0 + 0.02, top, x + 0.022, y0 + 0.24, top + 0.56, wood);
      for (const z of [0.27, 0.54]) bar(t, -hw, y0 + 0.02, top + z, -hw + 0.362, y0 + 0.24, top + z + 0.022, wood);
      books(t, -hw + 0.03, -hw + 0.34, y0 + 0.05, top, 7);
      books(t, -hw + 0.03, -hw + 0.34, y0 + 0.05, top + 0.292, 15);
    }
    lamp(t, kind === 'books' ? hw - 0.2 : -hw + 0.17, y0 + (kind === 'hutch' ? 0.28 : 0.14), top, kind === 'hutch' ? WHITE : RUST);
    pencils(t, kind === 'hutch' ? hw * 0.4 : hw - 0.16, y0 + 0.26, top, NAVY);
    openbook(t, kind === 'hutch' ? -w * 0.08 : 0.02, y1 - 0.17, top);
  }

  /* A desk that folds down from a shallow wall cabinet: shut it is a flat front, open it rests on two stays. */
  function folddesk(kit) {
    const t = tools(kit), { hw, hd, w, h, el } = kit, wood = own(el, PALE), base = el.lift > 0 ? 0 : 0.68;
    const share = Number.isFinite(el.open) ? Math.min(100, Math.max(0, el.open)) / 100 : 1, back = -hd, face = -hd + 0.17;
    bar(t, -hw, back, base, hw, back + 0.015, base + 0.66, wood);
    for (const x of [-hw, hw - 0.025]) bar(t, x, back, base, x + 0.025, face, base + 0.66, wood);
    for (const z of [0, 0.31, 0.635]) bar(t, -hw + 0.02, back, base + z, hw - 0.02, face, base + z + 0.025, wood);
    books(t, -hw + 0.04, hw * 0.3, back + 0.02, base + 0.335, 4);
    pencils(t, hw * 0.55, back + 0.08, base + 0.335, RUST);
    pencils(t, -hw * 0.5, back + 0.08, base + 0.025, NAVY);
    // the flap turns about its lower edge
    const long = Math.min(0.56, h - 0.17 + 0.03), a = (share * Math.PI) / 2, z0 = base + 0.02;
    const at = (x, d, out) => [x, face + 0.012 + d * Math.sin(a) - out * Math.cos(a), z0 + d * Math.cos(a) + out * Math.sin(a)];
    const flap = [at(-hw, 0, 0), at(hw, 0, 0), at(hw, long, 0), at(-hw, long, 0)];
    const faceB = [at(-hw, 0, 0.022), at(hw, 0, 0.022), at(hw, long, 0.022), at(-hw, long, 0.022)];
    t.T.skin([flap, faceB], wood, { mat: 'grain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
    if (share > 0.05) for (const x of [-hw + 0.04, hw - 0.04]) t.T.path([[x, face, base + 0.34], at(x, long * 0.72, 0.022)]);
    if (share < 0.95) knob(t, 0, face + 0.03 + long * Math.sin(a) * 0.9, z0 + long * Math.cos(a) * 0.86, 0.016, BRASS);
    else openbook(t, 0, face + long * 0.55, z0 + 0.012);
    void w;
  }

  /* ---------- the other things in a child's room ---------- */
  function kidchair(kit) {
    const t = tools(kit);
    chair(t, 0, 0, Math.min(kit.w, kit.h), 0, own(kit.el, SAGE), 0.34);
  }
  /* Picture books standing face out on three little ledges. */
  function bookdisplay(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, WHITE);
    for (const x of [-hw, hw - 0.028]) bar(t, x, -hd, 0, x + 0.028, -hd * 0.1, 0.86, wood, { r: 0.008 });
    bar(t, -hw, -hd, 0.05, hw, -hd + 0.015, 0.86, wood);
    [[0.08, hd - 0.02], [0.36, hd - 0.1], [0.62, hd - 0.18]].forEach(([z, out], row) => {
      bar(t, -hw + 0.02, -hd, z, hw - 0.02, out, z + 0.022, wood);
      bar(t, -hw + 0.02, out - 0.022, z + 0.022, hw - 0.02, out, z + 0.085, wood);
      const n = Math.max(2, Math.floor(w / 0.24)), each = (w - 0.08) / n;
      for (let i = 0; i < n; i++) {
        const x = -hw + 0.04 + each * i + 0.012, c = BOOKS[(row * 3 + i) % BOOKS.length], tall = 0.19 + ((row + i) % 3) * 0.022;
        const y = out - 0.05, lean = 0.05;
        t.T.skin([[[x, y, z + 0.025], [x + each - 0.03, y, z + 0.025], [x + each - 0.03, y + 0.014, z + 0.025], [x, y + 0.014, z + 0.025]],
          [[x, y - lean, z + 0.025 + tall], [x + each - 0.03, y - lean, z + 0.025 + tall], [x + each - 0.03, y - lean + 0.014, z + 0.025 + tall], [x, y - lean + 0.014, z + 0.025 + tall]]], c, { mat: 'plain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
        const mx = x + (each - 0.03) / 2;
        t.T.path(Array.from({ length: 13 }, (_, j) => { const q = (j / 12) * TAU, k = 0.55 + Math.sin(q) * 0.16; return [mx + Math.cos(q) * each * 0.2, y + 0.016 - lean * k, z + 0.025 + tall * k]; }));
      }
    });
  }
  /* A cube unit with woven bins that pull out. */
  function toybins(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, WHITE);
    const cols = Math.max(2, Math.round(w / 0.36)), rows = 2, top = el.tall > 0 ? el.tall : 0.74, cw = (w - 0.025) / cols, ch = (top - 0.06) / rows;
    bar(t, -hw, -hd, top - 0.028, hw, hd, top, wood);
    bar(t, -hw, -hd, 0.035, hw, hd, 0.06, wood);
    t.box(-hw + 0.02, -hd, hw - 0.02, -hd + 0.012, 0.06, top - 0.028, wood, { mat: 'grain' });
    for (let i = 0; i <= cols; i++) bar(t, -hw + i * cw, -hd, 0, -hw + i * cw + 0.025, hd, top - 0.028, wood, { r: 0.006 });
    bar(t, -hw + 0.02, -hd, 0.06 + ch - 0.012, hw - 0.02, hd - 0.004, 0.06 + ch + 0.012, wood, { r: 0.004 });
    const colours = [SAGE, SAND, BLUE, ROSE, MUSTARD, '#e4dccd'];
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      if (r === 1 && i === cols - 1) { books(t, -hw + i * cw + 0.03, -hw + (i + 1) * cw - 0.01, -hd + 0.1, 0.06 + ch + 0.012, 6, ch * 0.75); continue; }
      const x = -hw + i * cw + 0.033, bwide = cw - 0.041, z0 = 0.064 + r * ch + (r ? 0.008 : 0), z1 = z0 + ch - 0.07, c = colours[(r * cols + i) % colours.length];
      D().swung(toward.front(t, hd - 0.03), x, x + bwide, 0, z0, z1, () => {
        // the bin: a soft tub with a hand hole
        bar(t, x, -hd + 0.05, z0, x + bwide, hd - 0.012, z1, c, { r: 0.028, mat: 'weave' });
        t.T.tube([[x + bwide * 0.3, hd - 0.008, z1 - 0.05], [x + bwide * 0.7, hd - 0.008, z1 - 0.05]], 0.014, '#5b4a39', { steps: 2, sides: 10, squash: 0.3 });
      }, (hd * 2 - 0.08) * 0.8);
    }
  }
  function kidwardrobe(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, WHITE), top = el.tall > 0 ? el.tall : 1.35;
    for (const x of [-hw + 0.04, hw - 0.04]) for (const y of [-hd + 0.04, hd - 0.05]) t.T.tube([[x, y, 0], [x, y, 0.1]], (k) => 0.016 + k * 0.012, PALE, { sides: 10, steps: 4, mat: 'grain', dome: false });
    if (!D().opening()) bar(t, -hw, -hd, 0.1, hw, hd - 0.022, top, wood, { r: 0.04 });
    else { // a case: a small rail of small clothes, a shelf over it and the drawer's own space under
      for (const x of [-hw, hw - 0.022]) bar(t, x, -hd, 0.1, x + 0.022, hd - 0.022, top, wood, { r: 0.006 });
      for (const [a, b] of [[0.1, 0.13], [0.36, 0.38], [top - 0.022, top]]) bar(t, -hw + 0.022, -hd, a, hw - 0.022, hd - 0.022, b, wood, { r: 0.004 });
      bar(t, -hw + 0.022, -hd, 0.13, hw - 0.022, -hd + 0.012, top - 0.022, wood, { r: 0.003 });
      const I = typeof module !== 'undefined' && module.exports ? require('./interiors.js') : root.Interiors;
      const soft = { T: t.T, box: t.box, rod: (a, b, r0, r1, c) => t.T.tube([a, b], r0, c, { steps: 2, sides: 10, mat: 'metal' }) };
      I.fit(soft, el, -hw + 0.022, hw - 0.022, -hd + 0.012, hd - 0.03, 0.38, top - 0.022, { wood: PALE });
      D().cased(-hw, hw, 0.37, top);
    }
    drawer(t, 'front', hd - 0.022, -hw + 0.02, w - 0.04, 0.13, 0.36, wood);
    for (let i = 0; i < 2; i++) D().shaker(toward.front(t, hd - 0.022), -hw + 0.02 + i * (hw - 0.02), hw - 0.024, 0.37, top - 0.05, wood, BRASS, i ? 'left' : 'right');
    bar(t, -hw - 0.008, -hd, top, hw + 0.008, hd, top + 0.025, PALE, { r: 0.012 });
  }
  function artdesk(kit) { // a two-sided easel: a board each side, a paper roll on top and a tray of paints
    const t = tools(kit), { hw, hd, el } = kit, wood = own(el, PALE), top = 1.12;
    for (const x of [-hw + 0.025, hw - 0.025]) for (const s of [-1, 1]) t.T.tube([[x, s * (hd - 0.025), 0.004], [x, s * 0.02, top]], 0.02, wood, { sides: 10, steps: 4, mat: 'grain' });
    for (const s of [-1, 1]) {
      const y = (z) => s * mix(hd - 0.025, 0.02, z / top);
      const q = (x, z, out) => [x, y(z) + s * out, z];
      t.T.skin([[q(-hw + 0.05, 0.56, 0), q(hw - 0.05, 0.56, 0), q(hw - 0.05, 1.04, 0), q(-hw + 0.05, 1.04, 0)], [q(-hw + 0.05, 0.56, 0.016), q(hw - 0.05, 0.56, 0.016), q(hw - 0.05, 1.04, 0.016), q(-hw + 0.05, 1.04, 0.016)]], s > 0 ? PAPER : '#3d4a42', { mat: 'plain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
      bar(t, -hw + 0.03, y(0.54) - 0.045 + s * 0.04, 0.5, hw - 0.03, y(0.54) + 0.045 + s * 0.04, 0.53, wood);
    }
    // a painted sun and hill on the paper
    const face = (x, z) => [x, mix(hd - 0.025, 0.02, z / top) + 0.019, z];
    t.T.path(Array.from({ length: 21 }, (_, i) => face(0.11 + Math.cos((i / 20) * TAU) * 0.06, 0.9 + Math.sin((i / 20) * TAU) * 0.06)));
    t.T.path(Array.from({ length: 17 }, (_, i) => face(-hw + 0.08 + (2 * hw - 0.16) * (i / 16), 0.64 + 0.12 * Math.sin((i / 16) * Math.PI))));
    t.T.tube([[-hw + 0.04, 0, top + 0.035], [hw - 0.04, 0, top + 0.035]], 0.035, PAPER, { sides: 16, steps: 3, dome: false });
    [RUST, NAVY, MUSTARD, SAGE].forEach((c, i) => t.T.lathe([[0.022, 0.531], [0.025, 0.6], [0.019, 0.608]], c, { cx: -0.15 + i * 0.1, cy: mix(hd - 0.025, 0.02, 0.54 / top) + 0.052, sides: 14, mat: 'gloss', inkRows: [0, 1] }));
  }
  function playkitchen(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, '#e9e3d7'), counter = 0.56, front = hd - 0.03;
    bar(t, -hw, -hd, 0.04, hw, front, counter, wood, { r: 0.02 });
    for (const x of [-hw + 0.03, hw - 0.07]) t.box(x, -hd + 0.03, x + 0.04, front - 0.03, 0, 0.04, PALE);
    bar(t, -hw - 0.01, -hd, counter, hw + 0.01, hd, counter + 0.035, PALE, { r: 0.015 });
    // oven, cupboard
    D().swung(toward.front(t, front), -hw + 0.03, -0.015, 0.02, 0.1, 0.44, () => {
      bar(t, -hw + 0.03, front, 0.1, -0.015, front + 0.02, 0.44, wood, { r: 0.01 });
      t.box(-hw + 0.07, front + 0.02, -0.055, front + 0.023, 0.15, 0.33, '#3c4348', { mat: 'gloss' });
      t.T.tube([[-hw + 0.08, front + 0.04, 0.38], [-0.065, front + 0.04, 0.38]], 0.009, STEEL, { steps: 2, mat: 'metal' });
    }, 0, true);
    D().shaker(toward.front(t, front), 0.015, hw - 0.045, 0.1, 0.44, wood, BRASS, 'left');
    for (let i = 0; i < 4; i++) t.T.tube([[-hw + 0.08 + i * ((w - 0.16) / 3), front, 0.5], [-hw + 0.08 + i * ((w - 0.16) / 3), front + 0.03, 0.5]], 0.022, i % 2 ? RUST : NAVY, { steps: 2, sides: 14, dome: false, mat: 'gloss' });
    const top = counter + 0.035;
    for (const [x, y] of [[-hw + 0.13, -0.03], [-hw + 0.29, 0.06]]) {
      t.T.lathe([[0.062, top], [0.064, top + 0.006], [0.05, top + 0.008]], BLACK, { cx: x, cy: y, sides: 24, inkRows: [0, 1] });
      t.T.path(Array.from({ length: 21 }, (_, i) => [x + Math.cos((i / 20) * TAU) * 0.03, y + Math.sin((i / 20) * TAU) * 0.03, top + 0.01]));
    }
    t.T.lathe([[0.045, top + 0.008], [0.055, top + 0.07], [0.058, top + 0.074]], STEEL, { cx: -hw + 0.13, cy: -0.03, sides: 20, mat: 'metal', inkRows: [0, 2], caps: false });
    t.T.lathe([[0.1, top], [0.102, top + 0.008], [0.085, top + 0.004], [0.075, top - 0.02]], STEEL, { cx: hw * 0.5, cy: 0.02, sides: 28, mat: 'metal', inkRows: [1, 2] });
    t.T.tube([[hw * 0.5, -hd + 0.07, top], [hw * 0.5, -hd + 0.08, top + 0.16], [hw * 0.5, -0.03, top + 0.13]], 0.014, BRASS, { steps: 14, mat: 'metal' });
    // the back, its shelf and a rail of utensils
    bar(t, -hw, -hd, top, hw, -hd + 0.025, top + 0.42, wood);
    bar(t, -hw, -hd, top + 0.42, hw, -hd + 0.15, top + 0.445, PALE);
    for (const [x, c] of [[-hw + 0.14, SAGE], [-hw + 0.28, SAND], [hw - 0.16, ROSE]]) t.T.lathe([[0.038, top + 0.445], [0.042, top + 0.54], [0.03, top + 0.548], [0.02, top + 0.57]], c, { cx: x, cy: -hd + 0.075, sides: 18, mat: 'gloss', inkRows: [0, 1] });
    t.T.tube([[-hw + 0.1, -hd + 0.045, top + 0.27], [0.02, -hd + 0.045, top + 0.27]], 0.007, BRASS, { steps: 2, mat: 'metal' });
    for (const x of [-hw + 0.16, -hw + 0.24, -hw + 0.32]) { t.T.tube([[x, -hd + 0.05, top + 0.265], [x, -hd + 0.05, top + 0.14]], 0.006, PALE, { steps: 2 }); t.T.lathe([[0.004, top + 0.09], [0.026, top + 0.11], [0.018, top + 0.14]], PALE, { cx: x, cy: -hd + 0.05, sy: 0.3, sides: 14, inkRows: [1] }); }
  }
  function rockhorse(kit) {
    const t = tools(kit), { hw, hd, el } = kit, coat = own(el, '#d9c3a5'), mane = '#8a5a34', long = hw;
    for (const s of [-1, 1]) t.T.tube(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return [u * long, s * (hd - 0.035), 0.022 + 0.11 * u * u]; }), 0.022, PALE, { sides: 10, steps: 28, mat: 'grain', squash: 1.6 });
    for (const x of [-long * 0.45, long * 0.45]) bar(t, x - 0.035, -hd + 0.04, 0.05, x + 0.035, hd - 0.04, 0.075, PALE);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) t.T.tube([[sx * long * 0.48, sy * (hd - 0.06), 0.06], [sx * long * 0.28, sy * 0.07, 0.34]], (k) => 0.022 + k * 0.016, coat, { sides: 12, steps: 8 });
    t.T.tube([[-long * 0.42, 0, 0.4], [-long * 0.1, 0, 0.375], [long * 0.34, 0, 0.41]], (k) => 0.1 + 0.022 * Math.abs(k - 0.5), coat, { sides: 20, steps: 18, squash: 0.95 });
    t.T.tube([[long * 0.28, 0, 0.43], [long * 0.44, 0, 0.56], [long * 0.5, 0, 0.66]], (k) => 0.08 - k * 0.028, coat, { sides: 16, steps: 12, squash: 0.75 });
    t.T.tube([[long * 0.44, 0, 0.67], [long * 0.62, 0, 0.64], [long * 0.74, 0, 0.58]], (k) => 0.064 - k * 0.026, coat, { sides: 16, steps: 12, squash: 0.85 });
    for (const s of [-1, 1]) {
      t.T.tube([[long * 0.48, s * 0.035, 0.7], [long * 0.46, s * 0.05, 0.78]], (k) => 0.022 * (1 - k * 0.8), coat, { sides: 8, steps: 4 });
      t.T.tube([[long * 0.56, s * 0.056, 0.66], [long * 0.57, s * 0.057, 0.66]], 0.009, BLACK, { steps: 1, sides: 10 });
    }
    for (let i = 0; i < 7; i++) t.T.tube([[long * (0.45 - i * 0.032), 0, 0.72 - i * 0.042], [long * (0.33 - i * 0.032), 0.03, 0.69 - i * 0.052]], (k) => 0.026 * (1 - k * 0.85), mane, { sides: 8, steps: 6, squash: 0.5 });
    t.T.tube([[-long * 0.45, 0, 0.44], [-long * 0.66, 0, 0.4], [-long * 0.7, 0, 0.22]], (k) => 0.028 + 0.025 * Math.sin(k * Math.PI), mane, { sides: 12, steps: 14, squash: 0.6 });
    bar(t, -long * 0.2, -0.108, 0.47, long * 0.14, 0.108, 0.5, RUST, { r: 0.05, mat: 'weave' });
    t.T.tube([[long * 0.52, -hd + 0.02, 0.62], [long * 0.52, hd - 0.02, 0.62]], 0.016, PALE, { steps: 2, mat: 'grain' });
  }
  function dollhouse(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wall = own(el, '#ecd9cf'), floor = 0.3, eave = 0.66, ridge = 0.98, back = -hd, front = hd;
    bar(t, -hw, back, 0, hw, front, 0.045, PALE);
    bar(t, -hw, back, 0.045, hw, back + 0.02, eave, wall);
    for (const x of [-hw, -0.01, hw - 0.02]) bar(t, x, back, 0.045, x + 0.02, front - 0.02, eave, wall);
    for (const z of [floor + 0.045, eave - 0.02]) bar(t, -hw, back, z, hw, front - 0.015, z + 0.025, PALE);
    for (const s of [-1, 1]) sheet(t, [[s * (hw + 0.04), back - 0.02, eave - 0.02], [0, back - 0.02, ridge], [0, front, ridge], [s * (hw + 0.04), front, eave - 0.02]], 0.025, RUST);
    t.T.skin([[[-hw, back, eave], [hw, back, eave], [hw, back + 0.02, eave], [-hw, back + 0.02, eave]], [[-0.01, back, ridge - 0.01], [0.01, back, ridge - 0.01], [0.01, back + 0.02, ridge - 0.01], [-0.01, back + 0.02, ridge - 0.01]]], wall, { mat: 'plain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
    t.T.path(Array.from({ length: 21 }, (_, i) => [Math.cos((i / 20) * TAU) * 0.07, back + 0.024, eave + 0.12 + Math.sin((i / 20) * TAU) * 0.07]));
    // little furniture in the four rooms
    const bx = -hw + 0.05;
    bar(t, bx, back + 0.03, floor + 0.07, bx + 0.2, back + 0.14, floor + 0.11, BLUE, { r: 0.02, mat: 'weave' });
    bar(t, bx, back + 0.03, floor + 0.07, bx + 0.04, back + 0.14, floor + 0.17, PALE);
    bar(t, 0.06, back + 0.05, 0.045, 0.24, back + 0.13, 0.11, SAGE, { r: 0.025, mat: 'weave' });
    bar(t, 0.06, back + 0.03, 0.08, 0.24, back + 0.06, 0.17, SAGE, { r: 0.012, mat: 'weave' });
    bar(t, -hw + 0.08, back + 0.04, 0.12, -hw + 0.24, back + 0.15, 0.135, PALE);
    for (const x of [-hw + 0.1, -hw + 0.21]) t.box(x, back + 0.08, x + 0.012, back + 0.1, 0.045, 0.12, PALE);
    bar(t, 0.08, back + 0.025, floor + 0.07, 0.2, back + 0.1, floor + 0.17, MUSTARD, { r: 0.01, mat: 'plain' });
    void w;
  }
  /* A pegboard with a shelf, pots and a basket, hung above a desk. */
  function kpegboard(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, PALE), base = el.lift > 0 ? 0 : 1.0;
    bar(t, -hw, -hd, base, hw, -hd + 0.022, base + 0.6, wood, { r: 0.008 });
    for (let x = -hw + 0.06; x < hw - 0.03; x += 0.09) for (let z = 0.07; z < 0.56; z += 0.09) t.T.path([[x - 0.006, -hd + 0.024, base + z], [x + 0.006, -hd + 0.024, base + z]]);
    bar(t, -hw + 0.06, -hd + 0.022, base + 0.32, -hw + w * 0.55, hd, base + 0.34, wood);
    books(t, -hw + 0.08, -hw + w * 0.34, -hd + 0.03, base + 0.34, 8, 0.17, hd * 2 - 0.05);
    for (const [x, c] of [[-hw + w * 0.42, SAGE], [-hw + w * 0.5, ROSE]]) pencils(t, x, -hd + 0.07, base + 0.34, c);
    bar(t, hw - w * 0.34, -hd + 0.022, base + 0.06, hw - 0.06, hd, base + 0.2, SAND, { r: 0.04, mat: 'weave' });
    for (const [x, z, c] of [[hw - 0.12, 0.45, RUST], [hw - 0.26, 0.45, NAVY]]) {
      t.T.tube([[x, -hd + 0.02, base + z + 0.05], [x, -hd + 0.06, base + z + 0.05]], 0.009, wood, { steps: 2 });
      t.T.path(Array.from({ length: 17 }, (_, i) => [x + Math.cos((i / 16) * TAU) * 0.035, -hd + 0.05, base + z + Math.sin((i / 16) * TAU) * 0.05]));
      t.T.tube([[x, -hd + 0.05, base + z - 0.05], [x, -hd + 0.05, base + z - 0.14]], 0.011, c, { steps: 2 });
    }
  }

  const DRAW = {
    bunk, highsleeper, loft, stairbunk, widebunk, towerbunk,
    kdesk, folddesk, kidchair, bookdisplay, toybins, kidwardrobe, artdesk, playkitchen, rockhorse, dollhouse, kpegboard,
  };

  /* ---------- the plan ---------- */
  const PLANS = ['highsleeper', 'widebunk', 'kdesk', 'folddesk', 'kidchair', 'bookdisplay', 'toybins', 'kidwardrobe', 'artdesk', 'playkitchen', 'rockhorse', 'dollhouse', 'kpegboard'];
  function plan(k, style, el, pen) {
    const { x, y, w, h } = k, { line, dot } = pen, cx = x + w / 2, cy = y + h / 2;
    if (style === 'highsleeper') {
      k.rect(x, y, w, h);
      if (w > h) { k.rect(x + w - 0.45, y + 0.1, 0.36, h - 0.4, 0.05); for (const px of [x + 0.2, x + 0.64]) line(k, px, y + h - 0.2, px, y + h); }
      else k.rect(x + 0.1, y + 0.1, w - 0.4, 0.34, 0.05);
    } else if (style === 'widebunk') {
      const wide = Math.min(1.5, w * 0.62), deep = Math.min(1.05, h * 0.48);
      k.rect(x, y, wide, h); k.rect(x, y, w - 0.5, deep);
      k.rect(x + 0.12, y + h - 0.45, wide - 0.24, 0.32, 0.05);
      for (let i = 0; i < 5; i++) k.rect(x + w - 0.5, y + i * 0.26, 0.5, 0.26);
    } else if (style === 'kdesk') {
      const deep = el.deskD > 0 ? Math.min(el.deskD, h) : deskDeep(h), size = el.chairW > 0 ? el.chairW : Math.min(0.42, h * 0.45), kind = unitOf(el).kind, p = pulled(el);
      if (kind === 'corner') {
        const d = Math.min(0.55, w * 0.44, h * 0.44), q = 0.45 + 0.55 * p;
        if (!el.noChairs) k.chair(x + w - d - 0.28 * q, y + d + 0.28 * q, size, Math.PI / 4);
        k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x, y + d]);
        return;
      }
      if (h >= 0.8 && !el.noChairs) for (const px of kind === 'two' ? [-w * 0.27, w * 0.27] : [kind === 'hutch' ? -w * 0.08 : 0]) k.chair(cx + px, mix(y + deep - size / 2 + 0.09, y + h - size / 2, p), size, 0);
      k.rect(x, y, w, deep, 0.03);
      if (kind === 'hutch') line(k, x, y + 0.2, x + w, y + 0.2);
      if (kind === 'two') for (const px of [cx - 0.2, cx + 0.2]) line(k, px, y, px, y + deep);
      dot(k, x + 0.17, y + 0.14, 0.055);
    } else if (style === 'folddesk') {
      k.rect(x, y, w, 0.17);
      if (!(el.open < 50)) k.rect(x, y + 0.17, w, h - 0.17, 0.02);
    } else if (style === 'kidchair') k.chair(0, 0, k.s, 0);
    else if (style === 'bookdisplay') { k.rect(x, y, w, h, 0.01); line(k, x, y + h * 0.45, x + w, y + h * 0.45); line(k, x, y + h * 0.72, x + w, y + h * 0.72); }
    else if (style === 'toybins') { k.rect(x, y, w, h, 0.02); const n = Math.max(2, Math.round(w / 0.36)); for (let i = 0; i < n; i++) k.rect(x + (w * i) / n + 0.035, y + 0.04, w / n - 0.07, h - 0.08, 0.04); }
    else if (style === 'kidwardrobe') { k.rect(x, y, w, h, 0.03); line(k, cx, y + h - 0.05, cx, y + h); line(k, x, y + h - 0.05, x + w, y + h - 0.05); }
    else if (style === 'artdesk') { k.rect(x, y, w, h, 0.01); line(k, x, cy, x + w, cy); for (const s of [-1, 1]) line(k, x + 0.05, cy + s * h * 0.16, x + w - 0.05, cy + s * h * 0.16); }
    else if (style === 'playkitchen') { k.rect(x, y, w, h, 0.02); dot(k, x + 0.13, cy - 0.03, 0.062); dot(k, x + 0.29, cy + 0.06, 0.062); dot(k, cx + w * 0.25, cy + 0.02, 0.1); line(k, x, y + 0.03, x + w, y + 0.03); }
    else if (style === 'rockhorse') { for (const s of [-1, 1]) line(k, x, cy + s * (h / 2 - 0.035), x + w, cy + s * (h / 2 - 0.035)); k.rect(cx - w * 0.22, cy - 0.11, w * 0.42, 0.22, 0.1); k.rect(cx + w * 0.2, cy - 0.06, w * 0.19, 0.12, 0.05); }
    else if (style === 'dollhouse') { k.rect(x, y, w, h); line(k, cx, y, cx, y + h); }
    else if (style === 'kpegboard') k.rect(x, y, w, h, 0.005);
  }

  const Kids = { DRAW, plan, PLANS, pulled };
  if (node) module.exports = Kids;
  else root.Kids = Kids;
})(typeof window !== 'undefined' ? window : globalThis);
