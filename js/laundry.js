/* The laundry: washers and dryers with round glass doors, deep tubs and sinks, the shelf units, counter and
   fold-down shelf of a laundry closet, and the baskets, jars and towels that live there. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Interiors = node ? require('./interiors.js') : root.Interiors;
  const crafted = () => (node ? require('./crafted.js') : root.Crafted); // loaded after this file in the page
  const { tools, own, shade, seeded, face, turned, ball, oblong, level, lip, bottle, basket, roll } = Interiors.bits;

  const TAU = Math.PI * 2;
  const WHITE = '#f2f1ee', CERAMIC = '#fbfaf7', OAK = '#c6a476', QUARTZ = '#eeeae3', STEEL = '#b9bec2', CHROME = '#c4c9cc',
    BLACK = '#2b2a29', GLOW = '#fff1cd', WICKER = '#b28d5f', LINEN = '#e8e1d2', GREY = '#8d8e8c', JAR = '#d6e3e3', BRASS = '#b28a4a';
  const unitOf = (el) => el.unit || {};
  const D = () => (node ? require('./detail3d.js') : root.Detail3D);
  const heightOf = (el, usual) => (el.tall > 0 ? el.tall : usual);
  /* The soft-shape tools again, working about the point `cx` along. */
  const about = (t, cx) => (cx ? crafted().tools({ b3: t.k.b3 || t.b3, world: (x, y, z) => t.world(cx + x, y, z), normal: t.normal }) : t.T);
  const kitted = (kit) => ({ ...tools(kit), world: kit.world, normal: kit.normal });

  /* A box with its edges rounded off, seen as a moulded or enamelled case. */
  function soft(t, cx, x, y0, y1, z0, z1, colour, { r = 0.022, mat = 'gloss', ink = true } = {}) {
    const e = Math.min(0.012, (z1 - z0) / 4);
    about(t, cx).stack([[z0, x - e * 0.6, y0, y1 - e * 0.6, r], [z0 + e, x, y0, y1, r], [z1 - e, x, y0, y1, r], [z1, x - e * 0.6, y0, y1 - e * 0.6, r]],
      colour, { mat, inkRows: ink ? [0, 3] : [], inkCols: ink ? [2, 7] : [] });
  }
  /* Rings facing out of the front, each [radius, y]: a door, a dial, a porthole. */
  const rings = (t, cx, z, rows, colour, { sides = 40, ink = [0], caps = false, mat = 'gloss', alpha = 1 } = {}) =>
    t.T.skin(rows.map(([r, y]) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * TAU; return [cx + Math.sin(a) * r, y, z + Math.cos(a) * r]; })), colour, { inkRows: ink, caps, mat, alpha });
  const circle = (t, cx, y, z, r, n = 24) => t.T.path(Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * TAU) * r, y, z + Math.sin((i / n) * TAU) * r]));

  /* ---------- washers and dryers ---------- */
  const enamel = (el) => {
    const body = own(el, WHITE);
    const sum = parseInt(body.slice(1, 3), 16) + parseInt(body.slice(3, 5), 16) + parseInt(body.slice(5), 16);
    const white = sum > 660, dark = sum < 420;
    return { body, white, panel: white ? '#f7f6f3' : shade(body, dark ? 0.8 : 0.93), ring: dark ? '#9aa0a6' : white ? '#e9eaea' : CHROME, trim: white ? '#c9ccce' : shade(body, 0.75) };
  };
  /* The control strip: soap drawer with its grip, the dial, the lit display and its buttons. */
  function controls(t, p, cx, wide, y, z0, z1, drawer) {
    const mid = (z0 + z1) / 2, x0 = cx - wide / 2;
    t.box(x0 + 0.012, y - 0.004, x0 + wide - 0.012, y + 0.007, z0, z1, p.panel);
    if (drawer) {
      soft(t, x0 + wide * 0.19, wide * 0.14, y, y + 0.02, z0 + 0.018, z1 - 0.018, p.panel, { r: 0.008 });
      t.box(x0 + wide * 0.09, y + 0.02, x0 + wide * 0.29, y + 0.026, mid - 0.012, mid + 0.006, p.trim);
    }
    const dx = x0 + wide * 0.49;
    rings(t, dx, mid, [[0.038, y + 0.007], [0.036, y + 0.02]], CHROME, { sides: 28, mat: 'metal' });
    rings(t, dx, mid, [[0.028, y + 0.018], [0.026, y + 0.038], [0.001, y + 0.042]], p.ring, { sides: 28, ink: [1] });
    t.T.path([[dx, y + 0.044, mid + 0.008], [dx, y + 0.044, mid + 0.024]]);
    t.box(x0 + wide * 0.61, y + 0.007, x0 + wide * 0.93, y + 0.012, mid - 0.032, mid + 0.032, '#1f2326');
    t.box(x0 + wide * 0.65, y + 0.012, x0 + wide * 0.75, y + 0.0135, mid + 0.002, mid + 0.02, '#bfe0ea', { bare: true });
    for (let i = 0; i < 5; i++) t.box(x0 + wide * (0.65 + i * 0.052), y + 0.012, x0 + wide * (0.675 + i * 0.052), y + 0.0135, mid - 0.02, mid - 0.012, '#9aa4a8', { bare: true });
  }
  /* A front loader between z0 and z1: a bulging glass door in a deep ring, the drum seen through it. */
  function frontload(t, p, cx, wide, z0, z1, { dryer = false, panel = true } = {}) {
    const { hd } = t, front = hd - 0.055, top = panel ? z1 - 0.165 : z1, hx = wide / 2;
    soft(t, cx, hx, -hd, front, z0, z1, p.body, { r: 0.028 });
    if (panel) controls(t, p, cx, wide, front, z1 - 0.15, z1 - 0.022, !dryer);
    const z = z0 + (top - z0) * 0.56, r = Math.min(wide * 0.385, (top - z0) * 0.41);
    const grip = dryer ? -1 : 1; // the handle is on this side, the hinge on the other
    const at = (u, uw, out, thick, lo, hi, c, o) => t.box(u, front + out, u + uw, front + out + thick, lo, hi, c, o);
    rings(t, cx, z, [[r * 0.7, front + 0.006], [0.001, front + 0.008]], !p.white ? '#363c43' : dryer ? '#8a9299' : '#434c55', { ink: [] }); // the drum
    for (const [q, n] of [[0.56, 26], [0.42, 20], [0.28, 14]]) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + q * 9, x = cx + Math.cos(a) * r * q, h = z + Math.sin(a) * r * q;
      t.T.path([[x - 0.004, front + 0.011, h], [x + 0.004, front + 0.011, h]]);
    }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; t.T.tube([[cx + Math.cos(a) * r * 0.3, front + 0.014, z + Math.sin(a) * r * 0.3], [cx + Math.cos(a) * r * 0.66, front + 0.014, z + Math.sin(a) * r * 0.66]], 0.009, '#8a9096', { steps: 2, sides: 8 }); }
    D().swung(at, cx - grip * r, cx + grip * r, 0.036, z - r, z + r, () => { // the door
    rings(t, cx, z, [[r * 1.02, front], [r, front + 0.022], [r * 0.93, front + 0.036], [r * 0.79, front + 0.036]], p.ring, { ink: [0, 2, 3] });
    rings(t, cx, z, [[r * 0.79, front + 0.036], [r * 0.7, front + 0.014]], '#2a2d31', { ink: [] }); // the seal
    rings(t, cx, z, [[r * 0.7, front + 0.036], [r * 0.55, front + 0.062], [r * 0.3, front + 0.076], [0.001, front + 0.08]], '#7d95a6', { ink: [0], alpha: 0.3 }); // the glass
    for (const [q, from, to] of [[0.55, 1.75, 2.75], [0.45, 1.9, 2.5]]) t.T.path(Array.from({ length: 9 }, (_, i) => { const a = from + ((to - from) * i) / 8; return [cx + Math.cos(a) * r * q, front + 0.082, z + Math.sin(a) * r * q]; })); // its shine
    // the handle, set into the ring
    t.T.tube([[cx + grip * r * 0.9, front + 0.04, z + r * 0.24], [cx + grip * r * 0.9, front + 0.052, z], [cx + grip * r * 0.9, front + 0.04, z - r * 0.24]], 0.013, p.trim, { steps: 12, sides: 10 });
    });
    const low = z0 + 0.085;
    t.T.path([[cx - hx + 0.025, front + 0.002, low + 0.02], [cx + hx - 0.025, front + 0.002, low + 0.02]]);
    if (!dryer) { // the flap over the pump filter
      const a = cx - hx + 0.05;
      t.T.path([[a, front + 0.002, z0 + 0.025], [a + 0.13, front + 0.002, z0 + 0.025], [a + 0.13, front + 0.002, low], [a, front + 0.002, low], [a, front + 0.002, z0 + 0.025]]);
    } else if (top - z0 > 0.66) { // the air grille
      const gx = cx + hx - 0.11, gz = z0 + 0.1, gr = 0.055;
      circle(t, gx, front + 0.002, gz, gr);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j <= 10) t.T.path([[gx + i * 0.014 - 0.003, front + 0.002, gz + j * 0.014], [gx + i * 0.014 + 0.003, front + 0.002, gz + j * 0.014]]);
    }
  }
  const feet = (t, cx, wide) => { for (const x of [cx - wide / 2 + 0.05, cx + wide / 2 - 0.05]) for (const y of [-t.hd + 0.05, t.hd - 0.11]) t.round(x, y, 0.022, 0.022, 0, 0.016, BLACK); };
  const single = (dryer) => (kit) => {
    const t = kitted(kit), p = enamel(t.el), tall = heightOf(t.el, 0.98);
    feet(t, 0, t.w);
    frontload(t, p, 0, t.w - 0.006, 0.015, tall, { dryer });
  };
  function washstack(kit) {
    const t = kitted(kit), p = enamel(t.el), tall = heightOf(t.el, 1.73), half = tall / 2;
    feet(t, 0, t.w);
    frontload(t, p, 0, t.w - 0.006, 0.015, half - 0.012);
    t.box(-t.hw + 0.03, -t.hd + 0.02, t.hw - 0.03, t.hd - 0.075, half - 0.012, half + 0.012, p.trim); // the stacking kit
    frontload(t, p, 0, t.w - 0.006, half + 0.012, tall, { dryer: true });
  }
  function washtower(kit) {
    const t = kitted(kit), p = enamel(t.el), tall = heightOf(t.el, 1.9), mid = tall / 2, { hw, hd } = t;
    feet(t, 0, t.w);
    frontload(t, p, 0, t.w - 0.006, 0.015, mid - 0.09, { panel: false });
    soft(t, 0, hw - 0.006, -hd, hd - 0.055, mid - 0.09, mid + 0.09, p.body, { r: 0.012 });
    controls(t, { ...p, panel: '#2a2d31', trim: '#55595e' }, 0, t.w - 0.02, hd - 0.055, mid - 0.065, mid + 0.065, false);
    frontload(t, p, 0, t.w - 0.006, mid + 0.09, tall, { dryer: true, panel: false });
  }
  function washpair(kit) {
    const t = kitted(kit), p = enamel(t.el), each = t.w / 2 - 0.008, tall = heightOf(t.el, 0.98);
    for (const s of [-1, 1]) { const cx = s * (each / 2 + 0.008); feet(t, cx, each); frontload(t, p, cx, each, 0.015, tall, { dryer: s > 0 }); }
  }
  function washpedestal(kit) {
    const t = kitted(kit), p = enamel(t.el), each = t.w / 2 - 0.008, tall = heightOf(t.el, 1.34), base = 0.36, { hd } = t;
    for (const s of [-1, 1]) {
      const cx = s * (each / 2 + 0.008);
      feet(t, cx, each);
      soft(t, cx, each / 2, -hd, hd - 0.055, 0.015, base, p.body);
      soft(t, cx, each / 2 - 0.025, hd - 0.07, hd - 0.04, 0.05, base - 0.03, p.panel, { r: 0.008 });
      t.T.tube([[cx - each * 0.24, hd - 0.022, base - 0.085], [cx + each * 0.24, hd - 0.022, base - 0.085]], 0.011, p.ring, { steps: 2, sides: 10 });
      frontload(t, p, cx, each, base + 0.006, tall, { dryer: s > 0 });
    }
  }
  /* A top loader's lid: a smoked window in a raised frame, with a grip at the front. */
  function lid(t, p, z) {
    const { hw, hd } = t;
    soft(t, 0, hw - 0.03, -hd + 0.14, hd - 0.045, z, z + 0.026, p.panel, { r: 0.05 });
    t.T.stack([[z + 0.026, hw - 0.1, -hd + 0.21, hd - 0.13, 0.05], [z + 0.033, hw - 0.115, -hd + 0.225, hd - 0.145, 0.045]], '#55636e', { inkRows: [0, 1] });
    soft(t, 0, 0.09, hd - 0.1, hd - 0.066, z + 0.026, z + 0.042, p.ring, { r: 0.008 });
  }
  /* The console standing along the back of a top-loading machine. */
  function console_(t, p, z) {
    const { hw, hd, w } = t, y = -hd + 0.12;
    soft(t, 0, hw - 0.008, -hd, y, z, z + 0.17, p.body);
    t.box(-hw + 0.04, y - 0.004, hw - 0.04, y + 0.004, z + 0.035, z + 0.14, p.panel);
    for (const [x, r] of [[-w * 0.3, 0.026], [-w * 0.17, 0.026], [w * 0.06, 0.042]]) rings(t, x, z + 0.087, [[r, y + 0.004], [r * 0.85, y + 0.03], [0.001, y + 0.033]], p.ring, { sides: 24, ink: [0, 1] });
    t.box(w * 0.2, y + 0.004, w * 0.37, y + 0.008, z + 0.06, z + 0.115, '#1f2326');
  }
  function washertop(kit) {
    const t = kitted(kit), p = enamel(t.el), top = heightOf(t.el, 1.1) - 0.17;
    feet(t, 0, t.w);
    soft(t, 0, t.hw - 0.004, -t.hd, t.hd - 0.02, 0.016, top, p.body, { r: 0.035 });
    console_(t, p, top);
    lid(t, p, top);
  }
  function hatch(t, p, y, z0, z1) {
    const x = t.w * 0.36;
    soft(t, 0, x, y - 0.01, y + 0.016, z0, z1, p.panel, { r: 0.012 });
    t.T.tube([[-x + 0.04, y + 0.03, (z0 + z1) / 2 + 0.06], [-x + 0.04, y + 0.03, (z0 + z1) / 2 - 0.06]], 0.01, p.ring, { steps: 2, sides: 10 });
  }
  function dryertop(kit) {
    const t = kitted(kit), p = enamel(t.el), top = heightOf(t.el, 1.1) - 0.17;
    feet(t, 0, t.w);
    soft(t, 0, t.hw - 0.004, -t.hd, t.hd - 0.03, 0.016, top, p.body, { r: 0.035 });
    hatch(t, p, t.hd - 0.03, top * 0.27, top * 0.83);
    console_(t, p, top);
  }
  function washcentre(kit) {
    const t = kitted(kit), p = enamel(t.el), tall = heightOf(t.el, 1.92), rim = tall * 0.47, up = tall * 0.65, { hw, hd } = t;
    feet(t, 0, t.w);
    soft(t, 0, hw - 0.004, -hd, hd - 0.02, 0.016, rim, p.body, { r: 0.035 });
    lid(t, p, rim);
    t.box(-hw + 0.01, -hd, hw - 0.01, -hd + 0.12, rim, up - 0.11, p.body);
    soft(t, 0, hw - 0.004, -hd, hd - 0.09, up - 0.11, up, p.panel, { r: 0.015 });
    for (const x of [-0.3, -0.14, 0.04, 0.32]) rings(t, x * t.w, up - 0.055, [[0.028, hd - 0.09], [0.024, hd - 0.064], [0.001, hd - 0.062]], p.ring, { sides: 20, ink: [0, 1] });
    soft(t, 0, hw - 0.004, -hd, hd - 0.09, up + 0.004, tall, p.body, { r: 0.035 });
    hatch(t, p, hd - 0.09, up + 0.07, tall - 0.08);
  }

  /* ---------- things kept in a laundry ---------- */
  function towels(t, x, y, z, wide, deep, n, colour) {
    for (let i = 0; i < n; i++) {
      const lo = z + i * 0.048, hx = wide / 2 - 0.006 * seeded(wide * 9 + i);
      t.T.stack([[lo, hx - 0.016, y - deep / 2 + 0.016, y + deep / 2 - 0.016, 0.025], [lo + 0.012, hx, y - deep / 2, y + deep / 2, 0.045], [lo + 0.035, hx, y - deep / 2, y + deep / 2, 0.045], [lo + 0.047, hx - 0.018, y - deep / 2 + 0.018, y + deep / 2 - 0.018, 0.025]], colour, { mat: 'weave', inkRows: [1, 3] });
      for (const rise of [0.019, 0.026]) t.T.path([[x - hx + 0.035, y + deep / 2 + 0.001, lo + rise], [x + hx - 0.035, y + deep / 2 + 0.001, lo + rise]]);
    }
  }
  /* Towels and the like sit about their own middle: draw them `x` along. */
  const stacked = (t, x, y, z, wide, deep, n, colour) => towels({ ...t, T: about(t, x) }, 0, y, z, wide, deep, n, colour);
  function jar(t, x, y, z, r, h, fill) {
    turned(t, x, y, z + 0.006, [[r * 0.8, 0], [r * 0.9, 0.01], [r * 0.9, h * 0.62], [0.001, h * 0.64]], fill, { mat: 'weave', inkRows: [2] });
    t.T.lathe([[r * 0.94, z], [r, z + 0.012], [r, z + h * 0.82], [r * 0.82, z + h * 0.88], [r * 0.82, z + h * 0.92]], JAR, { cx: x, cy: y, sides: 24, mat: 'gloss', inkRows: [0, 2, 4], caps: false, alpha: 0.34 });
    turned(t, x, y, z + h * 0.92, [[r * 0.9, 0], [r * 0.9, h * 0.1], [0.001, h * 0.11]], OAK, { mat: 'grain' });
    t.T.path([[x - r * 0.55, y + r * 1.01, z + h * 0.46], [x + r * 0.55, y + r * 1.01, z + h * 0.46], [x + r * 0.55, y + r * 1.01, z + h * 0.28], [x - r * 0.55, y + r * 1.01, z + h * 0.28], [x - r * 0.55, y + r * 1.01, z + h * 0.46]]); // its label
  }
  function detergent(t, x, y, z, high = 0.27, colour = '#f4f3ef') {
    const q = high / 0.27;
    const sec = (u, hx, hy) => level(oblong(x, y, hx * q, hy * q, 0.025 * q, 4), z + u * high);
    t.T.skin([sec(0, 0.055, 0.036), sec(0.03, 0.062, 0.042), sec(0.66, 0.062, 0.042), sec(0.78, 0.04, 0.03), sec(0.86, 0.022, 0.022), sec(0.9, 0.022, 0.022)], colour, { mat: 'gloss', inkRows: [1, 3, 5] });
    turned(t, x, y, z + high * 0.9, [[0.025 * q, 0], [0.025 * q, high * 0.09], [0.001, high * 0.095]], '#7d9fb8');
    const f = y + 0.043 * q;
    t.T.path([[x - 0.038 * q, f, z + high * 0.55], [x + 0.038 * q, f, z + high * 0.55], [x + 0.038 * q, f, z + high * 0.18], [x - 0.038 * q, f, z + high * 0.18], [x - 0.038 * q, f, z + high * 0.55]]);
    for (const u of [0.45, 0.36]) t.T.path([[x - 0.024 * q, f, z + high * u], [x + 0.024 * q, f, z + high * u]]);
  }
  /* A bowl of wooden clothes pegs. */
  function pegs(t, x, y, z) {
    t.T.lathe([[0.038, z], [0.066, z + 0.022], [0.072, z + 0.062], [0.064, z + 0.062], [0.055, z + 0.026], [0.001, z + 0.018]], '#e9e4da', { cx: x, cy: y, sides: 28, mat: 'gloss', inkRows: [0, 2, 3], caps: false });
    for (let i = 0; i < 11; i++) {
      const a = seeded(i + 3) * TAU, q = seeded(i + 11) * 0.04, lean = seeded(i + 23) * TAU;
      const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q;
      t.T.tube([[px, py, z + 0.03], [px + Math.cos(lean) * 0.025, py + Math.sin(lean) * 0.025, z + 0.066 + 0.014 * seeded(i)]], 0.006, i % 3 ? '#c99f68' : '#b98a52', { steps: 2, sides: 6 });
    }
  }
  function plant(t, x, y, z) {
    turned(t, x, y, z, [[0.032, 0], [0.046, 0.012], [0.05, 0.072], [0.043, 0.075]], CERAMIC);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, out = 0.025 + 0.045 * seeded(i + 2), h = z + 0.1 + 0.07 * seeded(i + 9);
      t.T.tube([[x, y, z + 0.07], [x + Math.cos(a) * out * 0.6, y + Math.sin(a) * out * 0.6, h], [x + Math.cos(a) * out, y + Math.sin(a) * out, h + 0.012]], (u) => 0.011 * (1 - u) + 0.002, i % 2 ? '#5f7f4e' : '#749461', { steps: 6, sides: 8, squash: 0.45 });
    }
  }
  /* A wooden coat hanger on a rail: seen from the front it is edge on, as hangers hang. */
  function hanger(t, x, y, rod) {
    t.T.tube([[x, y, rod + 0.012], [x, y + 0.016, rod], [x, y, rod - 0.022], [x, y, rod - 0.05]], 0.0028, CHROME, { steps: 10, sides: 6 });
    t.T.tube([[x, y - 0.2, rod - 0.13], [x, y - 0.1, rod - 0.075], [x, y, rod - 0.052], [x, y + 0.1, rod - 0.075], [x, y + 0.2, rod - 0.13]], 0.009, '#b9854f', { steps: 16, sides: 8 });
    t.T.tube([[x, y - 0.19, rod - 0.13], [x, y + 0.19, rod - 0.13]], 0.005, '#b9854f', { steps: 2, sides: 6 });
  }
  function hangrail(t, x0, x1, y, z, n) {
    t.T.tube([[x0, y, z], [x1, y, z]], 0.012, BLACK, { steps: 2, sides: 10 });
    for (let i = 0; i < n; i++) hanger(t, x0 + 0.06 + (i * (x1 - x0 - 0.12)) / Math.max(1, n - 1) + 0.012 * seeded(i), y, z);
  }
  const woven = (t, x, y, z, wide, deep, high, linen) => {
    basket(t, x, y, z, wide, deep, high, WICKER);
    for (let u = 0.14; u < 0.95; u += 0.16) t.T.path(level(oblong(x, y, (wide / 2) * (0.92 + 0.08 * u) + 0.001, (deep / 2) * (0.92 + 0.08 * u) + 0.001, 0.05, 4), z + high * u));
    if (linen) about(t, x).stack([[z + high - 0.02, wide * 0.4, y - deep * 0.38, y + deep * 0.38, 0.05], [z + high + 0.035, wide * 0.34, y - deep * 0.3, y + deep * 0.3, 0.07]], LINEN, { mat: 'weave', inkRows: [1] });
  };
  /* A shelf with a strip of light tucked under its front. */
  function shelf(t, x0, x1, z, colour, { deep = 0, lit = false, thick = 0.028, mat = 'grain' } = {}) {
    const y1 = deep ? -t.hd + deep : t.hd - 0.006;
    t.box(x0, -t.hd + 0.012, x1, y1, z - thick, z, colour, { mat });
    if (lit) t.box(x0 + 0.015, y1 - 0.035, x1 - 0.015, y1 - 0.012, z - thick - 0.007, z - thick, GLOW, { bare: true });
  }

  /* ---------- laundry closet units ---------- */
  /* The oak surround of a stacked pair: the two machines, and a lit cubby of baskets above. */
  function lniche(kit) {
    const t = kitted(kit), { el, hw, hd, box } = t, wood = own({ fill: el.cabColour }, OAK), s = unitOf(el);
    const tall = heightOf(el, 2.3368), side = 0.025, inner = hw - side, pair = 1.75;
    for (const x of [-hw, inner]) box(x, -hd, x + side, hd, 0, tall, wood, { mat: 'grain' });
    box(-inner, -hd, inner, -hd + 0.012, 0, tall, shade(wood, 1.05), { mat: 'grain' });
    shelf(t, -inner, inner, tall, wood, { lit: true });
    shelf(t, -inner, inner, pair + 0.055, wood, { lit: false });
    for (const k of [-0.5, 0.5]) woven(t, k * inner, 0.02, pair + 0.055, inner * 0.86, Math.min(0.4, hd * 1.4), Math.min(0.28, tall - pair - 0.13));
    box(-hw + side - 0.006, hd - 0.03, -hw + side + 0.006, hd - 0.012, 0.05, tall - 0.03, GLOW, { bare: true });
    if (s.machines === false) return;
    const wide = Math.min(inner * 2 - 0.012, 0.686), mt = { ...t, hd: hd - 0.01, el: { ...el, fill: el.fill || '#b4aea5' } }, p = enamel(mt.el);
    frontload(mt, p, 0, wide, 0.015, pair / 2 - 0.008);
    frontload(mt, p, 0, wide, pair / 2 + 0.008, pair, { dryer: true });
  }
  /* Open shelves beside the machines: lit oak ones as in a closet, or plain white boards on the wall. */
  function lshelves(kit) {
    const t = kitted(kit), { el, hw, hd, box } = t, s = unitOf(el), white = s.kind === 'white';
    const tall = heightOf(el, white ? 1.1 : 1.2), wood = own({ fill: el.cabColour }, white ? '#f4f3ef' : OAK), n = 3, gap = (tall - 0.03) / n;
    const x0 = -hw + (white ? 0 : 0.02), x1 = hw - (white ? 0 : 0.02), y = -hd + Math.min(0.17, hd);
    if (!white) {
      for (const x of [-hw, x1]) box(x, -hd, x + 0.02, hd, 0, tall, wood, { mat: 'grain' });
      box(x0, -hd, x1, -hd + 0.012, 0, tall, shade(wood, 1.12), { mat: 'grain' });
      shelf(t, x0, x1, tall, wood, { lit: true });
    }
    const levels = [0, 1, 2].map((i) => 0.03 + gap * i);
    for (const z of levels) shelf(t, x0, x1, z, wood, { lit: !white, mat: white ? 'plain' : 'grain' });
    const [low, mid, high] = levels, wide = x1 - x0, at = (f) => x0 + wide * f;
    if (white) {
      stacked(t, at(0.25), y, low, wide * 0.36, 0.24, 3, '#f4f2ec'); jar(t, at(0.58), y, low, 0.058, 0.17, '#5f8fae'); jar(t, at(0.77), y, low, 0.058, 0.17, '#f1efe8'); plant(t, at(0.92), y, low);
      stacked(t, at(0.25), y, mid, wide * 0.38, 0.24, 3, '#f4f2ec'); stacked(t, at(0.64), y, mid, wide * 0.26, 0.22, 2, '#f4f2ec'); jar(t, at(0.88), y, mid, 0.055, 0.15, '#7fa89a');
      stacked(t, at(0.27), y, high, wide * 0.42, 0.26, 3, GREY); stacked(t, at(0.72), y, high, wide * 0.36, 0.24, 2, '#f4f2ec');
    } else {
      jar(t, at(0.2), y, low, 0.062, 0.19, '#c9ab7a'); jar(t, at(0.43), y, low, 0.062, 0.19, '#f4f2ec'); plant(t, at(0.82), y, low);
      jar(t, at(0.17), y, mid, 0.07, 0.21, '#e6dcc4'); detergent(t, at(0.4), y, mid, 0.26); stacked(t, at(0.74), y, mid, wide * 0.34, 0.24, 3, '#e9e4da');
      for (const [f, linen] of [[0.27, true], [0.75, false]]) woven(t, at(f), y, high, wide * 0.42, Math.min(0.3, hd * 1.7), 0.17, linen);
    }
  }
  /* A tall narrow run of cubbies: baskets, a rail of hangers and the bottles. */
  function ltower(kit) {
    const t = kitted(kit), { el, hw, hd, box } = t, wood = own({ fill: el.cabColour }, OAK), tall = heightOf(el, 2.3368), x = hw - 0.022, y = 0.01;
    for (const a of [-hw, x]) box(a, -hd, a + 0.022, hd, 0, tall, wood, { mat: 'grain' });
    box(-x, -hd, x, -hd + 0.012, 0, tall, shade(wood, 1.05), { mat: 'grain' });
    for (const k of [0.028, 0.14, 0.29, 0.44, 0.59, 0.8, 1]) shelf(t, -x, x, tall * k, wood, {});
    const wide = x * 1.75, deep = Math.min(0.4, hd * 1.5);
    woven(t, 0, y, tall * 0.028, wide, deep, tall * 0.085, true);
    woven(t, 0, y, tall * 0.14, wide, deep, tall * 0.09, true);
    basket(t, -x * 0.35, y, tall * 0.29, wide * 0.55, deep * 0.7, 0.11, '#e4ddcf');
    for (let i = 0; i < 3; i++) bottle(t, -x * 0.7 + i * x * 0.45, y - 0.02, tall * 0.29 + 0.02, 4 + i * 3);
    detergent(t, x * 0.62, y, tall * 0.29, 0.22);
    woven(t, 0, y, tall * 0.44, wide, deep, tall * 0.09, true);
    hangrail(t, -x, x, y, tall * 0.76, 4);
    woven(t, 0, y, tall * 0.8, wide, deep, tall * 0.11);
  }
  /* A quartz counter with a cupboard at one end and room to sit or stand a basket beside it. */
  function lcounter(kit) {
    const t = kitted(kit), { el, w, hw, hd, box } = t, wood = own({ fill: el.cabColour }, OAK), top = heightOf(el, 0.914), cab = Math.min(0.42, w * 0.36);
    box(-hw, -hd, hw, hd, top - 0.035, top, own(el, QUARTZ), { mat: 'veined' });
    if (!D().hollow(box, t.round, hw - cab, -hd, hw, hd - 0.045, 0.09, top - 0.035, wood)) box(hw - cab, -hd, hw, hd - 0.045, 0.09, top - 0.035, wood, { mat: 'grain' });
    box(hw - cab + 0.02, -hd, hw - 0.02, hd - 0.085, 0, 0.09, shade(wood, 0.8));
    face(t, hw - cab + 0.004, cab - 0.008, top - 0.195, top - 0.045, hd - 0.045, wood, 'drawer', BLACK);
    face(t, hw - cab + 0.004, cab - 0.008, 0.095, top - 0.2, hd - 0.045, wood, 'left', BLACK);
    box(-hw, -hd, -hw + 0.02, hd - 0.05, 0, top - 0.035, wood, { mat: 'grain' });
    turned(t, -hw + 0.16, -0.05, top, [[0.05, 0], [0.055, 0.01], [0.055, 0.13], [0.047, 0.132]], CERAMIC);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1, tip = [-hw + 0.16 + Math.cos(a) * 0.06, -0.05 + Math.sin(a) * 0.04, top + 0.24 + 0.03 * seeded(i)];
      t.T.tube([[-hw + 0.16, -0.05, top + 0.02], tip], 0.005, '#b98a52', { steps: 2, sides: 6 });
      ball(t, tip[0], tip[1], tip[2] - 0.012, 0.016, '#c99f68', { mat: 'grain' });
    }
    jar(t, -hw + 0.34, -0.03, top, 0.055, 0.17, '#cdb184');
  }
  /* An oak shelf that folds down off the wall on two brackets, with towels on a tray. */
  function foldshelf(kit) {
    const t = kitted(kit), { el, w, hw, hd, box } = t, wood = own(el, OAK), z = 0;
    box(-hw, -hd, hw, hd, z, z + 0.032, wood, { mat: 'grain' });
    for (const x of [-hw + 0.08, hw - 0.08]) {
      box(x - 0.012, -hd, x + 0.012, -hd + 0.02, z - 0.24, z, BLACK);
      t.T.tube([[x, -hd + 0.02, z - 0.21], [x, hd - 0.16, z - 0.008]], 0.011, STEEL, { steps: 2, sides: 8 });
      box(x - 0.012, -hd + 0.02, x + 0.012, hd - 0.13, z - 0.012, z, STEEL);
    }
    const top = z + 0.032, a = -hw + Math.min(0.24, w * 0.28), y = -0.02;
    about(t, a).stack([[top, 0.19, y - 0.13, y + 0.13, 0.02], [top + 0.022, 0.2, y - 0.14, y + 0.14, 0.025]], '#b98a52', { mat: 'grain', inkRows: [0, 1] });
    stacked(t, a, y, top + 0.022, 0.32, 0.22, 2, '#f4f2ec');
    detergent(t, a + 0.3, -0.1, top, 0.28);
    pegs(t, Math.min(hw - 0.1, a + 0.46), 0, top);
  }
  /* A screen of upright oak slats on a dark back. */
  function slatpanel(kit) {
    const t = kitted(kit), { el, w, hw, hd, box } = t, wood = own(el, OAK), tall = heightOf(el, 2.3368);
    box(-hw, -hd, hw, -hd + 0.012, 0, tall, shade(wood, 0.55));
    const n = Math.max(2, Math.round(w / 0.045)), each = w / n;
    for (let i = 0; i < n; i++) box(-hw + i * each + each * 0.18, -hd + 0.012, -hw + (i + 1) * each - each * 0.18, hd, 0, tall, wood, { mat: 'grain' });
  }

  /* ---------- tubs and laundry sinks ---------- */
  /* A deep basin with sloping walls, rounded corners and a drain. */
  function tub(t, x, y0, y1, hx, rim, deep, colour, mat = 'gloss') {
    const cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
    const ring = (inset, z, r = 0.07) => level(oblong(x, cy, hx - inset, hy - inset, r, 5), z);
    t.T.skin([ring(0.07, rim - deep - 0.012), ring(0.035, rim - deep + 0.02), ring(0.006, rim - 0.04), ring(0, rim - 0.008)], colour, { mat, inkRows: [0, 3], caps: false });
    lip(t, oblong(x, cy, hx + 0.012, hy + 0.012, 0.08, 5), oblong(x, cy, hx - 0.022, hy - 0.022, 0.06, 5), rim - 0.012, rim, colour);
    t.T.skin([ring(0.022, rim, 0.06), ring(0.045, rim - deep + 0.05, 0.06), ring(0.08, rim - deep + 0.012)], shade(colour, 0.95), { mat, inkRows: [0, 2], caps: false });
    t.prism(oblong(x, cy, hx - 0.079, hy - 0.079, 0.06, 5), rim - deep, rim - deep + 0.012, shade(colour, 0.92), { bare: true });
    t.round(x, cy, 0.03, 0.03, rim - deep + 0.012, rim - deep + 0.016, CHROME);
    t.round(x, cy, 0.014, 0.014, rim - deep + 0.016, rim - deep + 0.019, BLACK);
  }
  const legs = (t, x0, x1, y0, y1, z, colour) => {
    for (const [x, ox] of [[x0, -0.03], [x1, 0.03]]) for (const [y, oy] of [[y0, -0.025], [y1, 0.025]]) {
      t.T.tube([[x, y, z], [x + ox, y + oy, 0.012]], 0.019, colour, { steps: 2, sides: 12 });
      t.round(x + ox, y + oy, 0.024, 0.024, 0, 0.016, BLACK);
    }
  };
  /* A cupboard under a counter, its top cut out for a basin. */
  function sinkbase(t, wood, top, hole, stone) {
    const { hw, hd, box } = t, yf = hd - 0.04;
    if (!D().hollow(box, t.round, -hw + 0.012, -hd, hw - 0.012, yf, 0.09, top - 0.3, wood)) box(-hw + 0.012, -hd, hw - 0.012, yf, 0.09, top - 0.3, wood);
    for (const x of [-hw, hw - 0.018]) box(x, -hd, x + 0.018, yf, 0.09, top - 0.035, wood);
    box(-hw + 0.03, -hd, hw - 0.03, yf - 0.05, 0, 0.09, shade(wood, 0.75));
    const [a, b, c, d] = hole;
    for (const [x0, y0, x1, y1] of [[-hw, -hd, a, hd], [b, -hd, hw, hd], [a, -hd, b, c], [a, d, b, hd]]) if (x1 - x0 > 0.001 && y1 - y0 > 0.001) box(x0, y0, x1, y1, top - 0.035, top, stone, { mat: 'veined' });
  }
  function laundrysink(kit) {
    const t = kitted(kit), { el, w, hw, hd, box, tap } = t, kind = unitOf(el).kind || 'tub';
    const rim = heightOf(el, 0.875), wood = own({ fill: el.cabColour }, '#e9e5dc');
    if (kind === 'cabinet' || kind === 'farmhouse') {
      const apron = kind === 'farmhouse', bx = Math.min(0.27, hw - 0.06), back = -hd + 0.12, frontY = apron ? hd + 0.012 : hd - 0.055;
      sinkbase(t, wood, rim, [-bx, bx, back, apron ? hd : frontY], QUARTZ);
      if (!apron) tub(t, 0, back, frontY, bx, rim - 0.02, 0.28, STEEL, 'metal');
      else { // the same fireclay sink as in the kitchen, with the cupboard closed up round it
        t.bowl(-bx, back, bx * 2, hd - 0.015 - back, rim - 0.008, 0.24, CERAMIC, { radius: 0.055, wall: 0.022, outer: 0.006 });
        t.apronFront(-bx, bx, hd + 0.008, rim - 0.27, rim - 0.002, CERAMIC);
        for (const [a, b] of [[-hw, -bx], [bx, hw]]) box(a, hd - 0.058, b, hd - 0.04, rim - 0.3, rim - 0.035, wood);
        box(-bx, hd - 0.058, bx, hd - 0.04, rim - 0.3, rim - 0.27, wood);
      }
      const doors = w > 0.7 ? 2 : 2, dw = (w - 0.012) / doors;
      for (let i = 0; i < doors; i++) face(t, -hw + 0.006 + i * dw + 0.002, dw - 0.004, 0.095, rim - (apron ? 0.27 : 0.045), hd - 0.04, wood, i ? 'left' : 'right', BLACK);
      tap(0, -hd + 0.065, rim, 'goose', apron ? BRASS : CHROME);
      detergent(t, -hw + 0.09, -hd + 0.09, rim, 0.19);
      return;
    }
    if (kind === 'wall') { // a china tub hung on the wall, the trap showing under it
      tub(t, 0, -hd + 0.1, hd - 0.015, hw - 0.015, rim, 0.3, CERAMIC);
      soft(t, 0, hw - 0.004, -hd, -hd + 0.11, rim - 0.05, rim, CERAMIC, { r: 0.015 });
      box(-hw + 0.02, -hd, hw - 0.02, -hd + 0.015, rim, rim + 0.16, CERAMIC, { mat: 'gloss' });
      t.T.tube([[0, 0.04, rim - 0.31], [0, 0.04, rim - 0.44], [0, -0.02, rim - 0.49], [0, -0.08, rim - 0.44], [0, -hd + 0.01, rim - 0.44]], 0.022, CHROME, { steps: 24, sides: 12 });
      for (const x of [-hw * 0.55, hw * 0.55]) t.T.tube([[x, -hd + 0.01, rim - 0.4], [x, -hd + 0.14, rim - 0.29]], 0.012, CHROME, { steps: 2, sides: 8 });
      tap(0, -hd + 0.06, rim + 0.01, 'bridge', CHROME);
      return;
    }
    const steel = kind === 'steel', colour = steel ? STEEL : own(el, '#eeede8'), mat = steel ? 'metal' : 'gloss', n = kind === 'twin' ? 2 : 1, each = w / n;
    for (let i = 0; i < n; i++) tub(t, -hw + each * (i + 0.5), -hd + 0.11, hd - 0.012, each / 2 - 0.014, rim, 0.33, colour, mat);
    soft(t, 0, hw - 0.002, -hd + 0.004, -hd + 0.12, rim - 0.045, rim, colour, { r: 0.02, mat });
    legs(t, -hw + 0.09, hw - 0.09, -hd + 0.15, hd - 0.1, rim - 0.33, steel ? STEEL : colour);
    for (const y of [-hd + 0.14, hd - 0.09]) t.T.tube([[-hw + 0.1, y, 0.24], [hw - 0.1, y, 0.24]], 0.01, steel ? STEEL : colour, { steps: 2, sides: 8 });
    t.T.tube([[n > 1 ? -each / 2 : 0, 0.05, rim - 0.34], [n > 1 ? -each / 2 : 0, 0.05, rim - 0.5], [0, -0.04, rim - 0.56], [0, -hd + 0.01, rim - 0.56]], 0.022, '#e4e2dc', { steps: 20, sides: 12 });
    tap(0, -hd + 0.06, rim, steel ? 'goose' : 'widespread', CHROME);
  }

  /* ---------- hampers, sorters and carts ---------- */
  function hamper(kit) {
    const t = kitted(kit), { el, w, h, hw, hd, box } = t, kind = unitOf(el).kind || 'wicker';
    if (kind === 'sorter') { // three canvas bags hung in a black frame on wheels
      const top = heightOf(el, 0.82), n = 3, each = (w - 0.03) / n;
      for (const x of [-hw + 0.012, hw - 0.012]) for (const y of [-hd + 0.02, hd - 0.02]) {
        t.T.tube([[x, y, 0.07], [x, y, top]], 0.012, BLACK, { steps: 2, sides: 10 });
        ball(t, x, y, 0.008, 0.032, '#1c1c1c');
      }
      for (const z of [0.14, top]) for (const y of [-hd + 0.02, hd - 0.02]) t.T.tube([[-hw + 0.012, y, z], [hw - 0.012, y, z]], 0.01, BLACK, { steps: 2, sides: 8 });
      ['#e8e2d4', '#b9ad98', '#77746e'].forEach((c, i) => {
        const cx = -hw + 0.015 + each * (i + 0.5);
        about(t, cx).stack([[0.2, each * 0.36, -hd + 0.07, hd - 0.07, 0.07], [0.34, each * 0.44, -hd + 0.04, hd - 0.04, 0.06], [top - 0.04, each * 0.47, -hd + 0.03, hd - 0.03, 0.04]], c, { mat: 'weave', inkRows: [0, 2] });
        about(t, cx).stack([[top - 0.05, each * 0.34, -hd + 0.09, hd - 0.09, 0.07], [top + 0.04 + 0.02 * seeded(i + 4), each * 0.24, -hd + 0.14, hd - 0.14, 0.09]], ['#f4f2ec', '#9fb0bd', '#5d5f63'][i], { mat: 'weave', inkRows: [1] });
        t.T.path([[cx - 0.04, hd - 0.028, top - 0.12], [cx + 0.04, hd - 0.028, top - 0.12], [cx + 0.04, hd - 0.028, top - 0.18], [cx - 0.04, hd - 0.028, top - 0.18], [cx - 0.04, hd - 0.028, top - 0.12]]);
      });
    } else if (kind === 'cart') { // a slim rolling cart to slide between two machines
      const top = heightOf(el, 0.84);
      for (const x of [-hw + 0.01, hw - 0.01]) for (const y of [-hd + 0.015, hd - 0.015]) { t.T.tube([[x, y, 0.05], [x, y, top]], 0.007, STEEL, { steps: 2, sides: 8 }); ball(t, x, y, 0.004, 0.024, BLACK); }
      for (const z of [0.1, 0.42, 0.74]) {
        box(-hw, -hd, hw, hd, z, z + 0.012, WHITE);
        for (const x of [-hw, hw - 0.008]) box(x, -hd, x + 0.008, hd, z + 0.012, z + 0.055, WHITE);
        for (let i = 0, y = -hd + 0.07; y < hd - 0.06; i++, y += 0.12) {
          if ((i + Math.round(z * 10)) % 3) detergent(t, 0, y, z + 0.012, 0.19, ['#f4f3ef', '#cfe0e8', '#e9d9c0'][i % 3]);
          else jar(t, 0, y, z + 0.012, Math.min(0.05, hw - 0.015), 0.15, '#f1efe8');
        }
      }
      t.T.tube([[-hw + 0.01, hd - 0.015, top], [hw - 0.01, hd - 0.015, top]], 0.012, OAK, { steps: 2, sides: 10, mat: 'grain' });
    } else if (kind === 'folded') { // an open basket of washing, folded
      const high = heightOf(el, 0.34) * 0.68;
      woven(t, 0, 0, 0, w - 0.02, h - 0.02, high);
      stacked(t, -hw * 0.46, 0, high - 0.05, w * 0.42, h * 0.7, 3, '#f4f2ec');
      stacked(t, hw * 0.46, 0, high - 0.05, w * 0.4, h * 0.7, 2, '#8ea3b3');
      for (const s of [-1, 1]) t.T.tube([[s * (hw - 0.012), -0.08, high - 0.02], [s * (hw + 0.012), 0, high + 0.012], [s * (hw - 0.012), 0.08, high - 0.02]], 0.012, shade(WICKER, 0.8), { steps: 12, sides: 8 });
    } else { // a tall wicker hamper with a lid
      const top = heightOf(el, 0.65), x = hw - 0.012, y = hd - 0.012;
      const row = (u, k) => [u * (top - 0.09), x * k, -y * k, y * k, 0.09];
      t.T.stack([row(0, 0.82), row(0.04, 0.86), row(0.55, 0.94), row(1, 1)], own(el, WICKER), { mat: 'weave', inkRows: [1, 3] });
      for (let u = 0.1; u < 0.97; u += 0.08) t.T.path(level(oblong(0, 0, x * (0.855 + 0.15 * u), y * (0.855 + 0.15 * u), 0.09, 5), u * (top - 0.09)));
      t.T.stack([[top - 0.09, x + 0.006, -y - 0.006, y + 0.006, 0.095], [top - 0.05, x + 0.008, -y - 0.008, y + 0.008, 0.095], [top - 0.012, x * 0.86, -y * 0.86, y * 0.86, 0.09], [top, x * 0.5, -y * 0.5, y * 0.5, 0.07]], shade(own(el, WICKER), 0.93), { mat: 'weave', inkRows: [0, 1, 2] });
      t.T.tube([[-0.06, 0, top - 0.004], [-0.04, 0, top + 0.03], [0.04, 0, top + 0.03], [0.06, 0, top - 0.004]], 0.011, '#8a6b45', { steps: 14, sides: 8 });
    }
  }
  /* ---------- the small things, set on a shelf or counter ---------- */
  function supplies(kit) {
    const t = kitted(kit), { el, w, h, hw } = t, kind = unitOf(el).kind || 'jars';
    if (kind === 'jars') { jar(t, -hw * 0.62, 0, 0, 0.062, 0.2, '#e6dcc4'); jar(t, 0.01, 0, 0, 0.058, 0.17, '#f4f2ec'); jar(t, hw * 0.66, 0, 0, 0.052, 0.14, '#5f8fae'); }
    else if (kind === 'detergent') { detergent(t, -hw * 0.45, 0, 0, 0.3); detergent(t, hw * 0.05, 0.01, 0, 0.23, '#cfe0e8'); detergent(t, hw * 0.6, 0, 0, 0.17, '#e9d9c0'); }
    else if (kind === 'pegs') pegs(t, 0, 0, 0);
    else if (kind === 'white' || kind === 'grey') stacked(t, 0, 0, 0, w - 0.02, h - 0.02, 3, own(el, kind === 'grey' ? GREY : '#f4f2ec'));
    else if (kind === 'basket') woven(t, 0, 0, 0, w - 0.02, h - 0.02, heightOf(el, 0.24), unitOf(el).linen !== false);
    else if (kind === 'over') { // a white board over a stacked pair, the big towels on it
      t.box(-hw, -t.hd, hw, t.hd, 0, 0.032, own(el, '#f4f3ef'));
      stacked(t, 0, 0.02, 0.032, w * 0.82, h * 0.7, 3, GREY);
    }
    else if (kind === 'hangers') { // a rail on two brackets, hung with wooden hangers
      for (const x of [-hw + 0.012, hw - 0.012]) t.box(x - 0.008, -t.hd, x + 0.008, 0.012, 0.125, 0.15, BLACK);
      hangrail(t, -hw, hw, 0, 0.138, 5);
    }
  }

  const DRAW = {
    washer: single(false), dryer: single(true), washstack, washtower, washpair, washpedestal, washertop, dryertop, washcentre,
    laundrysink, lniche, lshelves, ltower, lcounter, foldshelf, slatpanel, hamper, lsupplies: supplies,
  };
  /* The ones this file alone draws on the plan (the machines and the sink already have their symbols). */
  const PLANS = ['lniche', 'lshelves', 'ltower', 'lcounter', 'foldshelf', 'slatpanel', 'hamper', 'lsupplies'];
  function plan(k, style, el, pen) {
    const { x, y, w, h } = k, { line, dot } = pen, kind = unitOf(el).kind, cx = x + w / 2, cy = y + h / 2;
    if (style === 'lniche') { k.rect(x, y, w, h); k.rect(x + 0.03, y + 0.03, w - 0.06, h - 0.06, 0.03); dot(k, cx, y + h * 0.55, Math.min(w, h) * 0.3); }
    else if (style === 'lcounter') { k.rect(x, y, w, h); line(k, x + w - Math.min(0.42, w * 0.36), y, x + w - Math.min(0.42, w * 0.36), y + h); }
    else if (style === 'foldshelf') { k.rect(x, y, w, h); for (const px of [x + 0.08, x + w - 0.08]) line(k, px, y, px, y + h - 0.13); }
    else if (style === 'slatpanel') { k.rect(x, y, w, h); for (let px = x + 0.045; px < x + w - 0.02; px += 0.045) line(k, px, y, px, y + h); }
    else if (style === 'hamper' && kind === 'sorter') { k.rect(x, y, w, h); for (let i = 0; i < 3; i++) k.rect(x + (w * i) / 3 + 0.015, y + 0.03, w / 3 - 0.03, h - 0.06, 0.06); }
    else if (style === 'hamper') { k.rect(x, y, w, h, Math.min(0.09, h / 3)); k.rect(x + 0.035, y + 0.035, w - 0.07, h - 0.07, Math.min(0.07, h / 4)); }
    else if (style === 'lsupplies' && kind === 'jars') for (const f of [0.19, 0.5, 0.83]) dot(k, x + w * f, cy, Math.min(0.06, h / 2));
    else if (style === 'lsupplies' && kind === 'pegs') dot(k, cx, cy, w / 2);
    else if (style === 'lsupplies' && kind === 'hangers') { line(k, x, cy, x + w, cy); for (let px = x + 0.06; px < x + w - 0.04; px += 0.09) line(k, px, y, px, y + h); }
    else { k.rect(x, y, w, h, 0.01); if (style !== 'lsupplies') line(k, x, y + h - 0.035, x + w, y + h - 0.035); }
  }

  const Laundry = { DRAW, plan, PLANS };
  if (node) module.exports = Laundry;
  else root.Laundry = Laundry;
})(typeof window !== 'undefined' ? window : globalThis);
