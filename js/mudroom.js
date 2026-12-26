/* Storage for mudrooms and entries: the built-in wall with a wardrobe and a slatted hook bench, lockers, shoe
   storage, broom cupboards and space savers. Axes: x across, y deep (the wall is at -y), heights in metres.
   Usual sizes: bench seat about 18 in, hooks 60 to 66 in, lockers 72 to 96 in, shoe shelves 12 to 15 in deep,
   broom cupboards 16 to 24 in wide, slim tip-out shoe cabinets under 10 in deep. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Interiors = node ? require('./interiors.js') : root.Interiors;
  const Household = node ? require('./household.js') : root.Household;
  const { tools, own, oblong, level } = Interiors.bits;

  const IN = 0.0254, TAU = Math.PI * 2;
  const OAK = '#cda67a', OAK_DARK = '#a98159', GREIGE = '#c3bbae', WHITE = '#efece5', SAGE = '#98a08a', BLACK = '#2b2a28';
  const CUSHION = '#a9a8a4', STEEL = '#b9bec2', WICKER = '#b98f5c', INSIDE = '#8a6a4a';

  const openness = (el) => (el.open > 0 ? Math.min(100, el.open) / 100 : 0);
  const paint = (el, usual) => ((el.unit || {}).paint ? el.unit.paint : usual);

  /* A board with its edges eased. */
  function board(t, x0, y0, z0, x1, y1, z1, c, { r = 0.004, mat = 'grain', ink = true } = {}) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2;
    if (hx < 0.002 || hy < 0.002 || z1 - z0 < 0.003) return;
    const e = Math.min(r * 0.6, (z1 - z0) / 4, hx / 3, hy / 3);
    const at = (z, k) => level(oblong(cx, cy, hx - k, hy - k, r, 3), z);
    t.T.skin([at(z0, e), at(z0 + e, 0), at(z1 - e, 0), at(z1, e)], c, { mat, inkRows: ink ? [0, 3] : [], inkCols: ink ? [1, 5, 9, 13] : [] });
  }
  /* A flat shape standing on a face that looks +y, at depth `y`. */
  const mark = (t, pts, y, c) => t.T.skin([pts.map(([x, z]) => [x, y, z]), pts.map(([x, z]) => [x, y + 0.0025, z])], c, { mat: 'plain' });
  /* The half-moon slot cut in the top of a drawer front, to pull it by. */
  const slot = (t, x, top, y, wide = 0.11) => mark(t, Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; return [x + Math.cos(a) * wide / 2, top + Math.sin(a) * 0.026]; }), y, BLACK);

  /* A drawer: its front, and when pulled the box behind it with what is in it. */
  function drawer(t, x0, x1, z0, z1, front, c, pull, inside) {
    const g = 0.003, out = pull * 0.3, y = front + out;
    if (out > 0.01) {
      board(t, x0 + 0.02, y - 0.34, z0 + 0.02, x1 - 0.02, y - 0.022, z0 + 0.032, OAK);
      for (const [a, b] of [[x0 + 0.02, x0 + 0.032], [x1 - 0.032, x1 - 0.02]]) board(t, a, y - 0.34, z0 + 0.032, b, y - 0.022, z1 - 0.04, OAK);
      if (inside) inside(y - 0.17, z0 + 0.032);
    }
    board(t, x0 + g, y - 0.02, z0 + g, x1 - g, y, z1 - g, c, { mat: 'plain' });
    slot(t, (x0 + x1) / 2, z1 - g, y, Math.min(0.11, (x1 - x0) * 0.4));
  }

  /* A door hung at `hinge`, lying toward `way`, swung `angle` out, with a slim black bar pull. */
  function door(t, hinge, way, wide, z0, z1, front, c, angle, { pullAt = (z0 + z1) / 2, shaker = false, vents = false } = {}) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const at = (u, o, z) => [hinge + way * (u * cos - o * sin), front - 0.02 + u * sin + o * cos, z];
    const slab = (u0, u1, o0, o1, a, b, col) => t.T.skin([[at(u0, o0, a), at(u1, o0, a), at(u1, o1, a), at(u0, o1, a)], [at(u0, o0, b), at(u1, o0, b), at(u1, o1, b), at(u0, o1, b)]], col, { mat: 'plain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
    const g = 0.003;
    slab(g, wide - g, 0, 0.02, z0 + g, z1 - g, c);
    if (shaker) { // a raised frame round a flat panel
      for (const [a, b] of [[g, 0.055], [wide - 0.055, wide - g]]) slab(a, b, 0.02, 0.026, z0 + g, z1 - g, c);
      for (const [a, b] of [[z0 + g, z0 + 0.058], [z1 - 0.058, z1 - g]]) slab(0.055, wide - 0.055, 0.02, 0.026, a, b, c);
    }
    if (vents) for (let i = 0; i < 4; i++) slab(wide * 0.25, wide * 0.75, 0.02, 0.022, z1 - 0.1 - i * 0.035, z1 - 0.088 - i * 0.035, '#5d5850');
    const over = shaker ? 0.026 : 0.02, u = wide - 0.03;
    t.T.tube([at(u, over, pullAt - 0.085), at(u, over + 0.026, pullAt - 0.08), at(u, over + 0.026, pullAt + 0.08), at(u, over, pullAt + 0.085)], 0.0065, BLACK, { sides: 8, steps: 16, mat: 'metal' });
  }

  /* A black double coat hook on a plate. */
  function hook(t, x, y, z) {
    board(t, x - 0.012, y, z - 0.07, x + 0.012, y + 0.008, z + 0.035, BLACK, { r: 0.005, mat: 'metal' });
    t.T.tube([[x, y + 0.008, z + 0.01], [x, y + 0.045, z + 0.012], [x, y + 0.065, z + 0.05]], 0.0065, BLACK, { sides: 8, steps: 10, mat: 'metal' });
    t.T.tube([[x, y + 0.008, z - 0.045], [x, y + 0.035, z - 0.062], [x, y + 0.05, z - 0.04]], 0.0055, BLACK, { sides: 8, steps: 10, mat: 'metal' });
  }
  /* A coat hanging from a hook: shoulders, body, sleeves and a collar. */
  function coat(t, x, y, z, c, long = 0.72) {
    const at = (h, hx, hy) => level(oblong(x, y + hy, hx, hy, Math.min(hx, hy), 3), h);
    t.T.skin([at(z - long, 0.15, 0.045), at(z - long * 0.55, 0.13, 0.042), at(z - 0.14, 0.155, 0.05), at(z - 0.06, 0.12, 0.04), at(z, 0.035, 0.022)], c, { mat: 'weave', inkRows: [0, 2], inkCols: [3, 11] });
    for (const s of [-1, 1]) t.T.tube([[x + s * 0.11, y + 0.05, z - 0.11], [x + s * 0.175, y + 0.06, z - 0.32], [x + s * 0.165, y + 0.07, z - long + 0.12]], (k) => 0.038 - k * 0.014, c, { sides: 10, steps: 14, mat: 'weave' });
    t.T.line([x, y + 0.097, z - 0.12], [x, y + 0.092, z - long + 0.01]);
  }
  function tote(t, x, y, z, c) {
    for (const s of [-1, 1]) t.T.tube([[x, y + 0.02, z], [x + s * 0.06, y + 0.035, z - 0.1], [x + s * 0.07, y + 0.05, z - 0.19]], 0.006, c, { sides: 6, steps: 10 });
    const at = (h, hx, hy) => level(oblong(x, y + 0.05, hx, hy, 0.03, 3), h);
    t.T.skin([at(z - 0.48, 0.12, 0.04), at(z - 0.44, 0.15, 0.052), at(z - 0.2, 0.13, 0.038), at(z - 0.18, 0.12, 0.03)], c, { mat: 'weave', inkRows: [0, 3], inkCols: [3, 11] });
  }
  /* A woven basket, with a dark slot to carry it by. */
  function basket(t, x, y, z, hx, hy, h, c = WICKER) {
    const ring = (k, a) => level(oblong(x, y, hx - k, hy - k, 0.045, 4), a);
    t.T.skin([ring(0.025, z + 0.002), ring(0.004, z + 0.025), ring(0, z + h - 0.012), ring(0.008, z + h)], c, { mat: 'weave', inkRows: [0, 2, 3] });
    for (let a = z + 0.04; a < z + h - 0.02; a += 0.032) { const r = ring(-0.001, a); t.T.path([...r, r[0]]); }
    mark(t, [[x - 0.05, z + h - 0.055], [x + 0.05, z + h - 0.055], [x + 0.042, z + h - 0.032], [x - 0.042, z + h - 0.032]], y + hy, '#5a4530');
  }
  /* Pairs of shoes standing on a shelf, toes out; scaled to the shelf's depth. */
  const shoes = (t, x0, x1, y, z, first, boots) => Household.pairs(t.T, x0, x1, y, z, first, boots);
  const cushion = (t, x0, x1, y0, y1, z, c) => t.T.cushion([(x0 + x1) / 2, (y0 + y1) / 2, z + 0.042], [(x1 - x0) / 2, (y1 - y0) / 2, 0.042], c, { boxy: 0.25, edge: 0.4, crease: 0.01, mat: 'weave', around: 36, rings: 8 });
  /* Upright boards with dark gaps between, over a shaded backing. */
  function slats(t, x0, x1, y, z0, z1, c) {
    board(t, x0, y, z0, x1, y + 0.032, z1, '#5b4632', { mat: 'plain', ink: false });
    const n = Math.max(2, Math.round((x1 - x0) / 0.115)), each = (x1 - x0) / n;
    for (let i = 0; i < n; i++) board(t, x0 + i * each + 0.01, y + 0.032, z0, x0 + (i + 1) * each - 0.01, y + 0.048, z1, c);
  }

  /* The wall in the picture: open end shelves, a two-door wardrobe over four drawers, and a bench bay with a
     slatted back, hooks, two drawers and shoe cubbies. It lays itself out to whatever width it is given. */
  function mudwall(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, OAK), fronts = paint(el, GREIGE), H = el.tall > 0 ? el.tall : 90 * IN;
    const pull = openness(el), y0 = -hd, y1 = hd, s = 0.022, plinth = 0.08, top = H - s;
    const side = w >= 1.9 ? 0.22 : 0, a = -hw + side, wide = w * (side ? 0.46 : 0.45), b = -hw + wide + side * 0.6;
    board(t, -hw, y0, 0, hw, y1 - 0.012, plinth, wood);
    board(t, -hw, y0, top, hw, y1, H, wood);
    for (const x of [-hw, hw - s, b, ...(side ? [a - s] : [])]) board(t, x, y0, plinth, x + s, y1 - (x === b ? 0 : 0.002), top, wood);
    board(t, -hw + s, y0, plinth, b, y0 + 0.026, top, wood, { ink: false });
    if (side) { // the open shelves at the end
      for (const z of [1.2, 1.78]) board(t, -hw + s, y0 + 0.012, z, a - s, y1 - 0.015, z + s, wood);
      basket(t, (-hw + a) / 2, -0.01, 1.222, side * 0.36, hd * 0.6, 0.2);
      basket(t, (-hw + a) / 2, -0.01, plinth, side * 0.36, hd * 0.6, 0.26);
    }
    /* the wardrobe: inside it a shelf, a rail of coats; the drawers below */
    const wx0 = a, wx1 = b, zd = 0.72, mid = (wx0 + wx1) / 2, two = wx1 - wx0 > 0.6;
    board(t, wx0, y0 + 0.012, zd - s, wx1, y1 - 0.025, zd, wood);
    board(t, wx0, y0 + 0.012, 1.86, wx1, y1 - 0.04, 1.86 + s, wood);
    t.T.tube([[wx0, -0.02, 1.78], [wx1, -0.02, 1.78]], 0.013, STEEL, { sides: 10, steps: 2, mat: 'metal' });
    if (pull > 0) {
      for (let x = wx0 + 0.16, i = 0; x < wx1 - 0.14; x += 0.2, i++) coat(t, x, -0.08, 1.75, ['#6f7f86', '#b9a88a', '#4a4f46', '#a5533a'][i % 4], 0.85);
      basket(t, mid - (wx1 - wx0) * 0.22, -0.01, 1.882, (wx1 - wx0) * 0.18, hd * 0.6, 0.22);
    }
    const cols = two ? [[wx0, mid], [mid, wx1]] : [[wx0, wx1]], half = plinth + (zd - plinth) / 2;
    cols.forEach(([x0, x1], i) => {
      drawer(t, x0, x1, plinth, half, y1, fronts, pull, (y, z) => shoes(t, x0 + 0.04, x1 - 0.04, y, z, i, false));
      drawer(t, x0, x1, half, zd, y1, fronts, pull);
      door(t, i === 0 && two ? x0 : x1, i === 0 && two ? 1 : -1, x1 - x0, zd, top, y1, fronts, pull * 1.75, { pullAt: 1.12 });
    });
    /* the bench bay */
    const bx0 = b + s, bx1 = hw - s, soffit = H - 0.23, seat = 0.45, dz = 0.31;
    board(t, bx0, y0, soffit, bx1, y1 - 0.02, soffit + s, wood);
    board(t, bx0, y1 - 0.04, soffit + s, bx1, y1 - 0.018, top, wood);
    slats(t, bx0, bx1, y0, seat, soffit, wood);
    for (let y = y0 + 0.09; y < y1 - 0.08; y += 0.085) t.T.line([bx1 - 0.001, y, seat], [bx1 - 0.001, y, soffit]); // the boarded end
    const n = Math.max(2, Math.floor((bx1 - bx0 - 0.08) / 0.11));
    for (let i = 0; i < n; i++) hook(t, bx0 + 0.04 + ((i + 0.5) * (bx1 - bx0 - 0.08)) / n, y0 + 0.048, 62 * IN);
    board(t, bx0, y0 + 0.012, seat - s, bx1, y1, seat, wood);
    board(t, bx0, y0 + 0.012, dz - s, bx1, y1 - 0.025, dz, wood);
    const centre = (bx0 + bx1) / 2;
    board(t, centre - s / 2, y0 + 0.012, plinth, centre + s / 2, y1 - 0.002, seat - s, wood);
    for (const [i, [x0, x1]] of [[bx0, centre - s / 2], [centre + s / 2, bx1]].entries()) {
      drawer(t, x0, x1, dz, seat - s, y1, wood, pull);
      shoes(t, x0 + 0.02, x1 - 0.02, y1 - 0.16, plinth, i * 3 + 2, true);
    }
    cushion(t, bx0 + 0.008, bx1 - 0.008, y0 + 0.035, y1 - 0.008, seat, CUSHION);
  }

  /* Lockers: a boot cubby, a bench, hooks, and a basket cubby above, one bay to about 17 in of width.
     `closed` puts doors on the upper part. */
  function lockers(kit, closed) {
    const t = tools(kit), { hw, hd, w, el } = kit, c = own(el, paint(el, closed ? WHITE : SAGE)), H = el.tall > 0 ? el.tall : 84 * IN;
    const y0 = -hd, y1 = hd, s = 0.019, n = Math.max(1, Math.round(w / 0.44)), each = (w - s) / n, seat = 0.455, shelf = 66 * IN, pull = openness(el);
    board(t, -hw, y0, 0, hw, y1 - 0.02, 0.07, c, { mat: 'plain' });
    board(t, -hw, y0, 0.07, hw, y1 - 0.004, 0.09, c, { mat: 'plain' });
    board(t, -hw, y0, 0.09, hw, y0 + 0.026, H - s, c, { mat: 'plain', ink: false });
    for (let i = 0; i <= n; i++) board(t, -hw + i * each, y0, 0.09, -hw + i * each + s, y1 - 0.03, H - s, c, { mat: 'plain' });
    board(t, -hw, y0, shelf, hw, y1 - 0.02, shelf + s, c, { mat: 'plain' });
    board(t, -hw, y0, H - s, hw, y1, H, c, { mat: 'plain' });
    board(t, -hw - 0.012, y0, H, hw + 0.012, y1 + 0.012, H + 0.03, c, { mat: 'plain' }); // the cap
    for (let z = 0.6; z < shelf - 0.05; z += 0.16) t.T.line([-hw + s, y0 + 0.027, z], [hw - s, y0 + 0.027, z]); // shiplap
    board(t, -hw, y0 + 0.01, seat - 0.035, hw, y1 + 0.01, seat, OAK, { r: 0.008 });
    for (let i = 0; i < n; i++) {
      const x0 = -hw + i * each + s, x1 = -hw + (i + 1) * each, mid = (x0 + x1) / 2;
      shoes(t, x0 + 0.01, x1 - 0.01, y1 - 0.19, 0.09, i * 2, true);
      basket(t, mid, y0 + hd * 0.95, shelf + s, (x1 - x0) * 0.42, hd * 0.66, Math.min(0.26, H - shelf - 0.09), i % 2 ? '#c9b391' : WICKER);
      for (const dx of [-0.09, 0.09]) if (x1 - x0 > 0.26) hook(t, mid + dx, y0 + 0.027, 61 * IN);
      if (x1 - x0 <= 0.26) hook(t, mid, y0 + 0.027, 61 * IN);
      if (closed) door(t, x0, 1, x1 - x0, seat, shelf, y1 - 0.01, c, pull * 1.7, { vents: true, pullAt: 1.05 });
      else if (i % 3 === 0) coat(t, mid - 0.04, y0 + 0.07, 1.5, ['#c0653f', '#40566b', '#c7b08a'][(i / 3) % 3], 0.68);
      else if (i % 3 === 1) tote(t, mid + 0.02, y0 + 0.06, 1.52, '#d8cdb6');
    }
  }
  const mudlockers = (kit) => lockers(kit, false);
  const closedlockers = (kit) => lockers(kit, true);

  /* A floor-to-top shoe tower: a tall boot space, shelves about 8 in apart, a bin of bits on top. */
  function shoes84(kit, doors) {
    const t = tools(kit), { hw, hd, w, el } = kit, c = own(el, paint(el, doors ? WHITE : OAK)), H = el.tall > 0 ? el.tall : 84 * IN;
    const y0 = -hd, y1 = hd - (doors ? 0.022 : 0), s = 0.019, pull = openness(el), mat = c === OAK ? 'grain' : 'plain';
    board(t, -hw, y0, 0, hw, y1 - 0.015, 0.07, c, { mat });
    for (const x of [-hw, hw - s]) board(t, x, y0, 0.07, x + s, y1, H - s, c, { mat });
    board(t, -hw + s, y0, 0.07, hw - s, y0 + 0.01, H - s, c, { mat, ink: false });
    board(t, -hw, y0, H - s, hw, y1, H, c, { mat });
    board(t, -hw + s, y0, 0.07, hw - s, y1, 0.09, c, { mat });
    if (!doors || pull > 0) {
      shoes(t, -hw + 0.03, hw - 0.03, 0, 0.09, 2, true);
      let i = 0;
      for (let z = 0.55; z < H - 0.34; z += 0.205, i++) {
        board(t, -hw + s, y0 + 0.01, z - s, hw - s, y1 - 0.008, z, c, { mat });
        shoes(t, -hw + 0.03, hw - 0.03, 0, z, i, false);
      }
      const last = 0.55 + i * 0.205;
      board(t, -hw + s, y0 + 0.01, last - s, hw - s, y1 - 0.008, last, c, { mat });
      basket(t, 0, -0.005, last, hw * 0.78, hd * 0.66, Math.min(0.24, H - last - 0.05));
    }
    if (doors) {
      const two = w > 0.62, low = 0.09;
      for (const [hinge, way] of two ? [[-hw, 1], [hw, -1]] : [[-hw, 1]]) door(t, hinge, way, two ? hw : w, low, H - s, hd, c, pull * 1.75, { shaker: true, pullAt: 1.05 });
    }
  }
  const shoewall = (kit) => shoes84(kit, false);
  const shoecupboard = (kit) => shoes84(kit, true);

  /* A bench at 18 in with two deep shoe drawers and a cushion. */
  function shoebench(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, c = own(el, paint(el, OAK)), pull = openness(el), y1 = hd, seat = 0.415, mat = c === OAK ? 'grain' : 'plain';
    board(t, -hw + 0.02, -hd, 0, hw - 0.02, y1 - 0.045, 0.06, c, { mat });
    for (const x of [-hw, hw - 0.022, -0.011]) board(t, x, -hd, 0.06, x + 0.022, y1 - 0.022, seat - 0.022, c, { mat });
    board(t, -hw, -hd, seat - 0.022, hw, y1, seat, c, { mat });
    board(t, -hw, -hd, 0.06, hw, -hd + 0.012, seat - 0.022, c, { mat, ink: false });
    for (const [i, [x0, x1]] of [[-hw + 0.022, -0.011], [0.011, hw - 0.022]].entries()) {
      drawer(t, x0, x1, 0.06, seat - 0.022, y1, c, pull, (y, z) => shoes(t, x0 + 0.04, x1 - 0.04, y, z, i * 3, false));
    }
    cushion(t, -hw + 0.015, hw - 0.015, -hd + 0.015, hd - 0.012, seat, '#d9d0c0');
    t.T.cushion([-hw + Math.min(0.28, w * 0.24), -hd + 0.11, seat + 0.21], [0.19, 0.07, 0.15], '#8f9a80', { boxy: 0.4, edge: 0.5, tilt: -0.15, mat: 'weave' });
  }

  /* A slim cabinet whose fronts tip out, each with a row of shoes standing toe down. */
  function tipout(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, c = own(el, paint(el, WHITE)), H = el.tall > 0 ? el.tall : 48 * IN;
    const y0 = -hd, y1 = hd - 0.02, s = 0.018, pull = openness(el), rows = H > 1.45 ? 4 : H > 0.95 ? 3 : 2;
    for (const x of [-hw, hw - s]) board(t, x, y0, 0.07, x + s, y1, H - 0.025, c, { mat: 'plain' });
    for (const x of [-hw + 0.01, hw - 0.045]) for (const y of [y0 + 0.01, y1 - 0.045]) board(t, x, y, 0, x + 0.035, y + 0.035, 0.07, OAK);
    board(t, -hw + s, y0, 0.07, hw - s, y0 + 0.008, H - 0.025, c, { mat: 'plain', ink: false });
    board(t, -hw - 0.01, y0, H - 0.025, hw + 0.01, hd + 0.005, H, OAK, { r: 0.006 });
    const rise = (H - 0.095) / rows;
    for (let i = 0; i < rows; i++) {
      const z = 0.07 + i * rise, angle = pull * 0.6, cos = Math.cos(angle), sin = Math.sin(angle);
      board(t, -hw + s, y0, z, hw - s, y1, z + 0.012, c, { mat: 'plain', ink: false });
      const at = (x, up, o) => [x, y1 + up * sin + o * cos, z + 0.004 + up * cos - o * sin];
      const slab = (u0, u1, o0, o1, x0, x1, col) => t.T.skin([[at(x0, u0, o0), at(x1, u0, o0), at(x1, u0, o1), at(x0, u0, o1)], [at(x0, u1, o0), at(x1, u1, o0), at(x1, u1, o1), at(x0, u1, o1)]], col, { mat: 'plain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
      slab(0.003, rise - 0.004, 0, 0.02, -hw + 0.003, hw - 0.003, c);
      t.T.tube([at(-0.09, rise - 0.05, 0.02), at(-0.085, rise - 0.05, 0.038), at(0.085, rise - 0.05, 0.038), at(0.09, rise - 0.05, 0.02)], 0.0065, BLACK, { sides: 8, steps: 14, mat: 'metal' });
      if (pull > 0) { // the trough behind the front, and soles showing over it
        slab(0.02, 0.032, -0.16, 0, -hw + 0.03, hw - 0.03, OAK_DARK);
        const pairs = Math.max(1, Math.floor((w - 0.08) / 0.24));
        for (let p = 0; p < pairs; p++) for (const dx of [-0.05, 0.05]) {
          const x = -hw + 0.04 + ((p + 0.5) * (w - 0.08)) / pairs + dx;
          t.T.tube([at(x, 0.06, -0.07), at(x, rise * 0.55, -0.075), at(x, rise * 0.78, -0.08)], (k) => 0.042 - k * 0.012, ['#e9e6df', '#6b4430', '#4a5a6a', '#2f2c29'][(p + i) % 4], { sides: 10, steps: 8, squash: 0.75, mat: 'leather' });
        }
      }
    }
    t.T.lathe([[0.07, H], [0.09, H + 0.025], [0.082, H + 0.028], [0.06, H + 0.008]], '#d8cdb6', { cx: hw * 0.55, sides: 24, mat: 'gloss', inkRows: [1] });
    t.T.tube([[hw * 0.5, -0.02, H + 0.015], [hw * 0.6, 0.02, H + 0.015]], 0.006, '#b89a62', { sides: 6, steps: 2, mat: 'metal' }); // the keys
  }

  /* ---------- brooms and mops ---------- */
  /* Each hangs by its handle, the head at the bottom. */
  function broom(t, x, y, top, low) {
    t.T.tube([[x, y, top], [x, y, low + 0.3]], 0.011, '#c49c6c', { sides: 10, steps: 2, mat: 'grain' });
    t.T.tube([[x, y, top], [x, y, top + 0.035]], 0.014, BLACK, { sides: 10, steps: 2 });
    const at = (z, hx, hy) => level(oblong(x, y, hx, hy, 0.012, 3), z);
    t.T.skin([at(low, 0.13, 0.022), at(low + 0.19, 0.09, 0.02), at(low + 0.22, 0.085, 0.02)], '#c9a85c', { mat: 'weave', inkRows: [0, 2], inkCols: [1, 5, 9, 13] });
    for (let i = -5; i <= 5; i++) t.T.line([x + i * 0.02, y + 0.022, low + 0.005], [x + i * 0.014, y + 0.021, low + 0.18]);
    t.T.skin([at(low + 0.22, 0.092, 0.026), at(low + 0.27, 0.075, 0.025), at(low + 0.31, 0.02, 0.016)], '#a5533a', { mat: 'gloss', inkRows: [0, 2] });
  }
  function mop(t, x, y, top, low) {
    t.T.tube([[x, y, top], [x, y, low + 0.07]], 0.01, STEEL, { sides: 10, steps: 2, mat: 'metal' });
    t.T.tube([[x, y, top - 0.12], [x, y, top + 0.02]], 0.014, '#4d8fb3', { sides: 10, steps: 2 });
    board(t, x - 0.12, y - 0.018, low + 0.045, x + 0.12, y + 0.018, low + 0.075, '#4d8fb3', { r: 0.012, mat: 'gloss' });
    board(t, x - 0.13, y - 0.028, low, x + 0.13, y + 0.028, low + 0.045, '#cfd3d4', { r: 0.02, mat: 'weave' });
  }
  function dustpan(t, x, y, top) {
    t.T.tube([[x, y, top], [x, y + 0.008, top - 0.16]], 0.012, BLACK, { sides: 8, steps: 4 });
    const at = (z, hx, o) => [[x - hx, y - 0.005, z], [x + hx, y - 0.005, z], [x + hx, y + o, z], [x - hx, y + o, z]];
    t.T.skin([at(top - 0.37, 0.125, 0.012), at(top - 0.21, 0.1, 0.055), at(top - 0.16, 0.035, 0.03)], '#55606a', { mat: 'gloss', inkRows: [0, 2], inkCols: [0, 1, 2, 3] });
  }
  const clip = (t, x, y, z) => { for (const s of [-1, 1]) t.T.tube([[x + s * 0.02, y - 0.035, z], [x + s * 0.02, y + 0.004, z], [x + s * 0.008, y + 0.016, z]], 0.006, BLACK, { sides: 6, steps: 8 }); };
  function spray(t, x, y, z, c) {
    t.T.lathe([[0.034, z], [0.038, z + 0.02], [0.038, z + 0.15], [0.016, z + 0.19], [0.014, z + 0.21]], c, { cx: x, cy: y, sides: 18, mat: 'gloss', inkRows: [0, 4] });
    t.T.tube([[x, y, z + 0.21], [x, y, z + 0.235], [x, y + 0.035, z + 0.238]], 0.008, WHITE, { sides: 6, steps: 8 });
    t.T.tube([[x, y + 0.014, z + 0.225], [x, y + 0.02, z + 0.195]], 0.004, WHITE, { sides: 5, steps: 3 });
  }
  function bucket(t, x, y, z) {
    t.T.lathe([[0.09, z], [0.095, z + 0.012], [0.118, z + 0.26], [0.126, z + 0.268], [0.112, z + 0.262], [0.092, z + 0.03]], '#8f9aa0', { cx: x, cy: y, sides: 28, mat: 'metal', inkRows: [0, 3] });
    t.T.tube([[x - 0.12, y, z + 0.25], [x - 0.08, y + 0.11, z + 0.21], [x, y + 0.13, z + 0.2], [x + 0.08, y + 0.11, z + 0.21], [x + 0.12, y, z + 0.25]], 0.004, STEEL, { sides: 6, steps: 20, mat: 'metal' });
  }

  /* A tall cupboard for brooms: tools clipped along one side, a bucket and vacuum below, shelves above. */
  function broomcab(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, c = own(el, paint(el, WHITE)), H = el.tall > 0 ? el.tall : 84 * IN;
    const y0 = -hd, y1 = hd - 0.022, s = 0.019, pull = openness(el), shelf = Math.min(H - 0.42, 1.6), wide = w > 0.68;
    board(t, -hw + 0.01, y0, 0, hw - 0.01, y1 - 0.02, 0.07, c, { mat: 'plain' });
    for (const x of [-hw, hw - s]) board(t, x, y0, 0.07, x + s, y1, H - s, c, { mat: 'plain' });
    board(t, -hw + s, y0, 0.07, hw - s, y0 + 0.01, H - s, c, { mat: 'plain', ink: false });
    board(t, -hw, y0, H - s, hw, y1, H, c, { mat: 'plain' });
    board(t, -hw + s, y0, 0.07, hw - s, y1, 0.09, c, { mat: 'plain' });
    board(t, -hw + s, y0 + 0.01, shelf, hw - s, y1 - 0.02, shelf + s, c, { mat: 'plain' });
    if (pull > 0) {
      const split = wide ? hw - 0.32 : hw - s; // the wide one has a column of shelves down the right
      if (wide) {
        board(t, split, y0 + 0.01, 0.09, split + s, y1 - 0.02, shelf, c, { mat: 'plain' });
        for (const [i, z] of [0.42, 0.78, 1.14].entries()) {
          board(t, split + s, y0 + 0.01, z, hw - s, y1 - 0.02, z + s, c, { mat: 'plain' });
          for (let x = split + 0.075, j = 0; x < hw - 0.06; x += 0.09, j++) spray(t, x, -0.02, z + s, ['#e8e2d4', '#a7b3a2', '#6f9ac0', '#d8c3a0'][(i + j) % 4]);
        }
        basket(t, (split + s + hw - s) / 2, -0.01, 0.09, 0.13, hd * 0.65, 0.24);
      }
      const x0 = -hw + s, x1 = split, room = x1 - x0, back = y0 + 0.055, top = Math.min(shelf - 0.11, 1.45);
      board(t, x0, y0 + 0.01, top - 0.085, x1, y0 + 0.022, top - 0.02, OAK);
      const vac = (el.unit || {}).vac; // a cordless vacuum on its dock takes the mop's and dustpan's place
      broom(t, x0 + (vac ? 0.13 : 0.14), back, top, 0.15); clip(t, x0 + (vac ? 0.13 : 0.14), back, top - 0.05);
      if (vac) Household.hungIn(kit, x1 - 0.16, y0 + 0.012, 0.09);
      else {
      mop(t, x0 + Math.min(0.29, room - 0.14), back + 0.07, top - 0.03, 0.11); clip(t, x0 + Math.min(0.29, room - 0.14), back + 0.07, top - 0.08);
      if (room > 0.5) { dustpan(t, x1 - 0.14, back, top); clip(t, x1 - 0.14, back, top - 0.04); }
      bucket(t, x1 - 0.14, y1 - 0.17, 0.09);
      }
      for (let x = x0 + 0.07, i = 0; x < hw - 0.08; x += 0.095, i++) spray(t, x, -0.04, shelf + s, ['#6f9ac0', '#e8e2d4', '#a7b3a2', '#d8956a'][i % 4]);
      const up = shelf + 0.3;
      if (H - up > 0.2) {
        board(t, -hw + s, y0 + 0.01, up, hw - s, y1 - 0.02, up + s, c, { mat: 'plain' });
        for (let x = -hw + 0.1; x < hw - 0.08; x += 0.125) t.T.lathe([[0.02, up + s], [0.055, up + s + 0.002], [0.055, up + s + 0.1], [0.02, up + s + 0.102]], '#f6f4ee', { cx: x, cy: -0.02, sides: 20, mat: 'weave', inkRows: [1, 2] }); // rolls
      }
    }
    door(t, -hw, 1, w, 0.075, H - 0.002, hd, c, pull * 1.85, { shaker: true, pullAt: 1.05 });
  }

  /* An oak rail on the wall with clips: broom, mop, dustpan and brush hung off the floor. */
  function toolrail(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, OAK), top = 56 * IN, y = -hd + 0.05;
    board(t, -hw, -hd, top - 0.12, hw, -hd + 0.02, top - 0.02, wood, { r: 0.006 });
    const at = (k) => -hw + w * k;
    broom(t, at(0.18), y, top, 0.16); clip(t, at(0.18), y, top - 0.06);
    mop(t, at(0.47), y + 0.02, top - 0.02, 0.14); clip(t, at(0.47), y + 0.02, top - 0.08);
    dustpan(t, at(0.73), y, top - 0.02); clip(t, at(0.73), y, top - 0.06);
    const x = at(0.91);
    t.T.tube([[x, y, top - 0.04], [x, y, top - 0.2]], 0.01, '#c49c6c', { sides: 8, steps: 2, mat: 'grain' });
    board(t, x - 0.03, y - 0.014, top - 0.25, x + 0.03, y + 0.014, top - 0.2, '#c49c6c', { r: 0.01 });
    board(t, x - 0.028, y - 0.012, top - 0.32, x + 0.028, y + 0.012, top - 0.25, '#3c3a36', { r: 0.006, mat: 'weave' });
  }

  /* A slatted seat on the wall that folds up out of the way, hooks over it. */
  function foldbench(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, OAK), y0 = -hd, seat = 0.45, share = el.open >= 0 ? Math.min(100, el.open) / 100 : 1;
    const up = (1 - share) * (Math.PI / 2), cos = Math.cos(up), sin = Math.sin(up), pivot = y0 + 0.055;
    const at = (x, r, o) => [x, pivot + r * cos - o * sin, seat - 0.02 + r * sin + o * cos];
    board(t, -hw, y0, seat - 0.09, hw, y0 + 0.022, seat + 0.01, wood);
    const n = 4, deep = 0.32;
    for (let i = 0; i < n; i++) {
      const r0 = (i * deep) / n + 0.004, r1 = ((i + 1) * deep) / n - 0.004;
      t.T.skin([[at(-hw, r0, 0), at(hw, r0, 0), at(hw, r0, 0.022), at(-hw, r0, 0.022)], [at(-hw, r1, 0), at(hw, r1, 0), at(hw, r1, 0.022), at(-hw, r1, 0.022)]], wood, { mat: 'grain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
    }
    for (const x of [-hw + 0.08, hw - 0.08]) { // the stays that hold it level
      t.T.tube([[x, y0 + 0.022, seat - 0.07], at(x, deep * 0.62, -0.004)], 0.007, BLACK, { sides: 8, steps: 2, mat: 'metal' });
      t.T.tube([[x, y0 + 0.03, seat - 0.02], [x, pivot, seat - 0.02]], 0.012, BLACK, { sides: 8, steps: 2, mat: 'metal' });
    }
    board(t, -hw, y0, 60 * IN - 0.06, hw, y0 + 0.02, 60 * IN + 0.05, wood);
    const hooks = Math.max(3, Math.round(w / 0.2));
    for (let i = 0; i < hooks; i++) hook(t, -hw + ((i + 0.5) * w) / hooks, y0 + 0.02, 60 * IN);
  }

  /* A corner bench with cubbies along two walls, slatted backs and hooks: the back wall and the left one. */
  function cornermud(kit) {
    const t = tools(kit), { hw, hd, w, h, el } = kit, wood = own(el, OAK), c = paint(el, WHITE), seat = 0.45, H = el.tall > 0 ? el.tall : 76 * IN;
    const d = Math.min(16 * IN, w * 0.45, h * 0.45), s = 0.019;
    board(t, -hw, -hd, 0, hw, -hd + d - 0.02, 0.07, c, { mat: 'plain' });
    board(t, -hw, -hd + d - 0.02, 0, -hw + d - 0.02, hd, 0.07, c, { mat: 'plain' });
    board(t, -hw, -hd, seat - 0.035, hw, -hd + d, seat, wood, { r: 0.008 });
    board(t, -hw, -hd + d, seat - 0.035, -hw + d, hd, seat, wood, { r: 0.008 });
    const bays = Math.max(2, Math.round((w - d) / 0.4)), each = (w - d) / bays;
    for (let i = 0; i <= bays; i++) board(t, Math.min(hw - s, -hw + d + i * each), -hd, 0.07, Math.min(hw, -hw + d + i * each + s), -hd + d - 0.01, seat - 0.035, c, { mat: 'plain' });
    for (let i = 0; i < bays; i++) shoes(t, -hw + d + i * each + 0.03, -hw + d + (i + 1) * each - 0.01, -hd + d - 0.17, 0.07, i * 2 + 1, false);
    const side = Math.max(1, Math.round((h - d) / 0.4)), tall = (h - d) / side;
    for (let i = 0; i <= side; i++) board(t, -hw, Math.min(hd - s, -hd + d + i * tall), 0.07, -hw + d - 0.01, Math.min(hd, -hd + d + i * tall + s), seat - 0.035, c, { mat: 'plain' });
    for (let i = 0; i < side; i++) basket(t, -hw + d * 0.52, -hd + d + (i + 0.5) * tall + s / 2, 0.07, d * 0.4, tall * 0.4, 0.26);
    slats(t, -hw + 0.044, hw, -hd, seat, H - 0.04, wood);
    // the slats down the side wall, turned
    board(t, -hw, -hd + 0.044, seat, -hw + 0.026, hd, H - 0.04, '#5b4632', { mat: 'plain', ink: false });
    const n = Math.max(2, Math.round((h - 0.045) / 0.115)), step = (h - 0.045) / n;
    for (let i = 0; i < n; i++) board(t, -hw + 0.026, -hd + 0.045 + i * step + 0.01, seat, -hw + 0.044, -hd + 0.045 + (i + 1) * step - 0.01, H - 0.04, wood);
    board(t, -hw, -hd, H - 0.04, hw, -hd + 0.14, H - 0.015, wood);
    board(t, -hw, -hd + 0.14, H - 0.04, -hw + 0.14, hd, H - 0.015, wood);
    for (let i = 0; i < bays + 1; i++) hook(t, -hw + d * 0.7 + (i * (w - d * 0.85)) / bays, -hd + 0.048, 62 * IN);
    for (let y = -hd + d + 0.1, i = 0; y < hd - 0.06; y += 0.24, i++) { // hooks on the side, facing across the corner
      board(t, -hw + 0.044, y - 0.012, 62 * IN - 0.06, -hw + 0.052, y + 0.012, 62 * IN + 0.035, BLACK, { mat: 'metal' });
      t.T.tube([[-hw + 0.052, y, 62 * IN], [-hw + 0.094, y, 62 * IN + 0.004], [-hw + 0.112, y, 62 * IN + 0.042]], 0.0065, BLACK, { sides: 8, steps: 10, mat: 'metal' });
    }
    cushion(t, -hw + d + 0.01, hw - 0.01, -hd + 0.035, -hd + d - 0.008, seat, '#8f9a80');
    cushion(t, -hw + 0.035, -hw + d - 0.008, -hd + 0.035, hd - 0.01, seat, '#8f9a80');
    basket(t, -hw + d * 0.5, -hd + d * 0.45, H - 0.015, 0.12, 0.09, 0.16);
  }

  /* A narrow hall tree: a tall mirror between hooks, a shelf, and a bench with a drawer. */
  function mirrorhall(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, wood = own(el, OAK), H = el.tall > 0 ? el.tall : 76 * IN, pull = openness(el), y0 = -hd, seat = 0.45;
    for (const x of [-hw, hw - 0.022]) board(t, x, y0, 0, x + 0.022, hd - 0.02, seat - 0.035, wood);
    board(t, -hw, y0, seat - 0.035, hw, hd, seat, wood, { r: 0.008 });
    drawer(t, -hw + 0.022, hw - 0.022, 0.25, seat - 0.035, hd - 0.004, wood, pull);
    board(t, -hw + 0.022, y0, 0.07, hw - 0.022, hd - 0.02, 0.095, wood);
    shoes(t, -hw + 0.04, hw - 0.04, hd - 0.19, 0.095, 0, true);
    for (const x of [-hw, hw - 0.04]) board(t, x, y0, seat, x + 0.04, y0 + 0.035, H - 0.03, wood);
    board(t, -hw + 0.04, y0, seat, hw - 0.04, y0 + 0.012, H - 0.03, wood, { ink: false });
    const m = Math.min(0.2, hw * 0.55), glass = y0 + 0.012;
    board(t, -m - 0.02, glass, 0.72, m + 0.02, glass + 0.018, 1.62, BLACK, { r: 0.006, mat: 'metal' });
    board(t, -m, glass + 0.018, 0.74, m, glass + 0.024, 1.6, '#cfdde0', { mat: 'gloss', ink: false });
    for (const [a, b] of [[-m * 0.6, 0.9], [-m * 0.35, 0.86]]) t.T.line([a, glass + 0.026, b], [a + m * 0.7, glass + 0.026, b + 0.45]);
    for (const s of [-1, 1]) for (const z of [62 * IN, 0.95]) hook(t, s * (hw - 0.07), y0 + 0.014, z);
    board(t, -hw, y0, H - 0.2, hw, hd - 0.1, H - 0.178, wood);
    basket(t, -hw * 0.4, y0 + hd * 0.7, H - 0.178, hw * 0.45, hd * 0.55, 0.16);
    board(t, -hw, y0, H - 0.03, hw, y0 + 0.08, H, wood);
    cushion(t, -hw + 0.025, hw - 0.025, y0 + 0.04, hd - 0.012, seat, '#d9d0c0');
    if (w > 0.6) tote(t, hw - 0.1, y0 + 0.03, 62 * IN, '#4a4f46');
  }

  /* A shelf over a shaker peg rail, hung at about 60 in: coats, a bag, a hat and a basket. */
  function pegrail(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, c = own(el, OAK), y0 = -hd;
    board(t, -hw, y0, 0, hw, y0 + 0.02, 0.1, c);
    board(t, -hw, y0, 0.19, hw, hd, 0.212, c, { r: 0.006 });
    for (const x of [-hw + 0.05, hw - 0.072]) t.T.skin([[[x, y0, 0.19], [x + 0.022, y0, 0.19], [x + 0.022, hd - 0.04, 0.19], [x, hd - 0.04, 0.19]], [[x, y0, 0.06], [x + 0.022, y0, 0.06], [x + 0.022, y0 + 0.02, 0.06], [x, y0 + 0.02, 0.06]]], c, { mat: 'grain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
    const n = Math.max(3, Math.round(w / 0.17)), at = (i) => -hw + ((i + 0.5) * w) / n;
    for (let i = 0; i < n; i++) t.T.tube([[at(i), y0 + 0.02, 0.05], [at(i), y0 + 0.085, 0.058], [at(i), y0 + 0.098, 0.059]], (k) => 0.011 + (k > 0.8 ? 0.006 : 0), '#c49c6c', { sides: 12, steps: 8, mat: 'grain' });
    coat(t, at(0), y0 + 0.05, 0.06, '#40566b', 0.75);
    tote(t, at(Math.floor(n / 2)), y0 + 0.04, 0.05, '#d8cdb6');
    t.T.tube([[at(n - 1), y0 + 0.06, 0.06], [at(n - 1) - 0.03, y0 + 0.08, -0.12], [at(n - 1) - 0.02, y0 + 0.085, -0.42]], 0.032, '#a5533a', { sides: 12, steps: 14, squash: 0.35, mat: 'weave' }); // a scarf
    basket(t, -hw + 0.19, 0, 0.212, 0.15, hd * 0.78, 0.17);
    t.T.lathe([[0.14, 0.212], [0.142, 0.22], [0.078, 0.228], [0.074, 0.29], [0.05, 0.312], [0.004, 0.318]], '#cdb184', { cx: hw * 0.45, sides: 32, mat: 'weave', inkRows: [0, 1, 2] });
    t.T.lathe([[0.076, 0.232], [0.075, 0.252]], '#4a4038', { cx: hw * 0.45, sides: 32, inkRows: [0, 1], caps: false });
  }

  /* A tray for wet boots: pebbles to drain on, rubber boots and a child's pair. */
  function boottray(kit) {
    const t = tools(kit), { hw, hd, w, el } = kit, c = own(el, '#3c3a37');
    board(t, -hw, -hd, 0, hw, hd, 0.012, c, { r: 0.04, mat: 'metal' });
    for (const [x0, y0, x1, y1] of [[-hw, -hd, hw, -hd + 0.018], [-hw, hd - 0.018, hw, hd], [-hw, -hd + 0.018, -hw + 0.018, hd - 0.018], [hw - 0.018, -hd + 0.018, hw, hd - 0.018]]) board(t, x0, y0, 0.012, x1, y1, 0.035, c, { r: 0.008, mat: 'metal' });
    for (let i = 0; i < 70; i++) {
      const x = -hw + 0.04 + ((i * 0.618) % 1) * (w - 0.08), y = -hd + 0.04 + ((i * 0.414) % 1) * (2 * hd - 0.08);
      t.T.cushion([x, y, 0.017], [0.017, 0.014, 0.007], ['#b9b3a8', '#8d8a83', '#d3cdc0'][i % 3], { boxy: 1, edge: 1, seam: false, around: 8, rings: 4 });
    }
    const boot = (x, y, s, col) => {
      const at = (z, hx, y1, y2) => level(oblong(x, y + (y1 + y2) / 2, hx * s, ((y2 - y1) / 2) * s, hx * s, 3), 0.024 + z * s);
      t.T.skin([at(0, 0.05, -0.085, 0.13), at(0.015, 0.052, -0.088, 0.134), at(0.06, 0.048, -0.082, 0.12), at(0.085, 0.045, -0.08, 0.045)], col, { mat: 'gloss', inkRows: [0, 1, 3] });
      t.T.skin([at(0.08, 0.045, -0.08, 0.042), at(0.2, 0.048, -0.082, 0.038), at(0.3, 0.056, -0.09, 0.045)], col, { mat: 'gloss', inkRows: [2], inkCols: [3, 11] });
      mark(t, Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 12) * TAU) * 0.03 * s, 0.024 + 0.3 * s + Math.sin((i / 12) * TAU) * 0.006]), y - 0.02, '#1f1e1c');
    };
    const spot = (k) => -hw + w * k;
    for (const dx of [-0.06, 0.06]) boot(spot(0.22) + dx, 0, 1.05, '#5d6b4a');
    for (const dx of [-0.045, 0.045]) boot(spot(0.52) + dx, 0.01, 0.72, '#d9a632');
    for (const dx of [-0.055, 0.055]) boot(spot(0.8) + dx, -0.01, 0.95, '#35465c');
  }

  const DRAW = { mudwall, mudlockers, closedlockers, shoewall, shoecupboard, shoebench, tipout, broomcab, toolrail, foldbench, cornermud, mirrorhall, pegrail, boottray };

  /* ---------- the plan ---------- */
  const PLANS = Object.keys(DRAW);
  function plan(k, style, el, pen) {
    const { x, y, w, h } = k, { line, dot } = pen, front = y + h;
    const bays = (n, from = y, to = front) => { for (let i = 1; i < n; i++) line(k, x + (w * i) / n, from, x + (w * i) / n, to); };
    if (style === 'mudwall') {
      const side = w >= 1.9 ? 0.22 : 0, b = x + w * (side ? 0.46 : 0.45) + side * 0.6;
      k.rect(x, y, w, h); line(k, b, y, b, front); if (side) line(k, x + side, y, x + side, front);
      line(k, x + side, front - 0.03, b, front - 0.03);
      k.rect(b + 0.04, y + 0.04, x + w - b - 0.07, h - 0.05, 0.04);
      for (let v = b + 0.1; v < x + w - 0.08; v += 0.13) dot(k, v, y + 0.06, 0.014);
    } else if (style === 'mudlockers' || style === 'closedlockers') {
      const n = Math.max(1, Math.round(w / 0.44));
      k.rect(x, y, w, h); bays(n);
      for (let i = 0; i < n; i++) dot(k, x + (w * (i + 0.5)) / n, y + 0.07, 0.016);
      if (style === 'closedlockers') line(k, x, front - 0.03, x + w, front - 0.03);
    } else if (style === 'shoewall' || style === 'shoecupboard') {
      k.rect(x, y, w, h); line(k, x, y, x + w, front); line(k, x, front, x + w, y);
    } else if (style === 'shoebench') { k.rect(x, y, w, h, 0.02); k.rect(x + 0.03, y + 0.03, w - 0.06, h - 0.06, 0.05); bays(2, front - 0.06, front); }
    else if (style === 'tipout') { k.rect(x, y, w, h); line(k, x, front - 0.04, x + w, front - 0.04); line(k, x + w / 2 - 0.09, front - 0.02, x + w / 2 + 0.09, front - 0.02); }
    else if (style === 'broomcab') { k.rect(x, y, w, h); line(k, x, y, x + w, front); k.mark('BR', Math.min(w, h) * 0.34); }
    else if (style === 'toolrail') { k.rect(x, y, w, Math.min(h, 0.04)); for (const at of [0.18, 0.47, 0.73, 0.91]) dot(k, x + w * at, y + h * 0.55, 0.025); }
    else if (style === 'foldbench') { k.rect(x, y, w, h); for (let v = y + 0.08; v < front - 0.03; v += 0.08) line(k, x, v, x + w, v); }
    else if (style === 'cornermud') {
      const d = Math.min(16 * IN, w * 0.45, h * 0.45);
      k.rect(x, y, w, d); k.rect(x, y + d, d, h - d);
      for (let v = x + d; v < x + w - 0.1; v += (w - d) / Math.max(2, Math.round((w - d) / 0.4))) line(k, v, y, v, y + d);
      for (let v = y + d; v < front - 0.1; v += (h - d) / Math.max(1, Math.round((h - d) / 0.4))) line(k, x, v, x + d, v);
    } else if (style === 'mirrorhall') { k.rect(x, y, w, h, 0.02); line(k, x + w * 0.2, y + 0.04, x + w * 0.8, y + 0.04); for (const at of [0.08, 0.92]) dot(k, x + w * at, y + 0.06, 0.016); }
    else if (style === 'pegrail') { k.rect(x, y, w, h); for (let v = x + 0.08; v < x + w - 0.04; v += 0.17) dot(k, v, y + 0.05, 0.014); }
    else if (style === 'boottray') { k.rect(x, y, w, h, 0.05); for (const at of [0.22, 0.52, 0.8]) for (const dx of [-0.055, 0.055]) k.oval(x + w * at + dx, y + h / 2, 0.042, Math.min(0.11, h * 0.34)); }
  }

  const Mudroom = { DRAW, PLANS, plan };
  if (node) module.exports = Mudroom;
  else root.Mudroom = Mudroom;
})(typeof self !== 'undefined' ? self : this);
