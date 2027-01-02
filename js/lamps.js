/* Light fittings, fans and the small devices fixed to walls and ceilings, drawn as the shapes they really are:
   shades with an inside and a rim, turned stems, glass, canopies and the little parts that give each one away. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const crafted = () => (node ? require('./crafted.js') : root.Crafted); // loaded after this file in the page
  const Glass = node ? require('./glass.js') : root.Glass;

  const TAU = Math.PI * 2;
  const WHITE = '#f4f2ec', GLOW = '#fff1cd', LINEN = '#f1ead9', BRASS = '#c2a46a', BLACK = '#2b2a29', CHROME = '#b4babf', OAK = '#c3a276', STONE = '#d9d4ca';

  const tools = (k) => crafted().tools({ b3: k.b3, world: k.world, normal: k.normal });
  /* A ring of `n` points round (cx, cy). */
  const ring = (cx, cy, rx, ry, z, n = 28) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * TAU) * rx, cy + Math.sin((i / n) * TAU) * ry, z]);
  const circle = (T, x, y, r, z) => T.path([...ring(x, y, r, r, z), [x + r, y, z]]);
  /* A turned solid at (x, y). */
  const turn = (T, x, y, profile, c, o = {}) => T.lathe(profile, c, { cx: x, cy: y, sides: 30, mat: 'gloss', inkRows: [0, profile.length - 1], ...o });
  const ball = (T, x, y, z, r, c, o) => turn(T, x, y, Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * Math.PI; return [Math.max(0.003, r * Math.cos(a)), z + r * Math.sin(a)]; }), c, { inkRows: [], ...o });
  /* Glass: the same turned shape, seen through. `prof` is [radius, height] from the bottom. */
  const glass = (T, x, y, prof, c, alpha, { sides = 40, flute = 0, ribs = 22 } = {}) =>
    T.skin(prof.map(([r, z]) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * TAU, f = 1 + flute * Math.cos(a * ribs); return [x + Math.cos(a) * r * f, y + Math.sin(a) * r * f, z]; })), c, { mat: 'gloss', alpha, caps: false });
  /* A shade with an outside, a lit inside and a turned rim. `outer` runs from the rim up. */
  const shade = (T, x, y, outer, c, { wall = 0.006, lining = GLOW, flute = 0, ribs = 18, trim } = {}) => {
    T.lathe([...outer].reverse().map(([r, z]) => [Math.max(0.004, r - wall), z - (z === outer[0][1] ? 0 : wall)]), lining, { cx: x, cy: y, sides: 40, mat: 'plain', caps: false, flute, ribs });
    T.lathe(outer, c, { cx: x, cy: y, sides: 40, mat: 'gloss', caps: false, flute, ribs, inkRows: [0, outer.length - 1] });
    const [r, z] = outer[0];
    if (trim) turn(T, x, y, [[r - wall, z - 0.004], [r + 0.006, z - 0.004], [r + 0.006, z + 0.008], [r - wall, z + 0.008]], trim, { inkRows: [1, 2], caps: false, sides: 40 });
  };

  /* How high the ceiling is over the foot of a fitting, and where a flush one starts. */
  const reach = (k, usual) => (k.base > 0 ? Math.max(0.3, k.tall - k.base) : k.high(usual));
  const flush = (k, deep) => (k.base > 0 ? 0 : k.tall - deep);
  /* ---------- ceiling plates ----------
     What hides the wiring and carries the weight. Its shape, size and finish can be chosen on the piece; left
     alone it is a slim disc in the fitting's own metal. */
  const PLATE_FINISHES = { brass: BRASS, black: BLACK, chrome: '#d3d6d8', nickel: '#b9b5ac', bronze: '#5d4a38', white: WHITE };
  const PLATE_SIZES = { small: 0.8, large: 1.35 };
  let asked = {}, plates = 0;
  const setCanopy = (el) => { asked = el || {}; };
  const count = () => plates;
  const finished = (usual) => PLATE_FINISHES[asked.canopyFinish] || usual;
  const canopy = (T, x, y, top, usual, across = 0.075) => {
    const c = finished(usual), r = across * (PLATE_SIZES[asked.canopySize] || 1), shape = asked.canopy || '';
    plates += 1;
    // the collar the rod or cord screws into
    turn(T, x, y, [[0.01, top - 0.042], [0.015, top - 0.037], [0.015, top - 0.016]], c, { inkRows: [1], sides: 20 });
    if (shape === 'square') {
      const ring = (half, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => [x + sx * half, y + sy * half, z]);
      T.skin([ring(0.004, top - 0.019), ring(r - 0.005, top - 0.018), ring(r, top - 0.013), ring(r, top)], c, { mat: 'gloss', inkRows: [1, 2, 3] });
    } else if (shape === 'dome') turn(T, x, y, [[0.012, top - r * 0.5], [r * 0.48, top - r * 0.43], [r * 0.82, top - r * 0.25], [r * 0.98, top - r * 0.07], [r, top]], c, { inkRows: [4], sides: 36 });
    else if (shape === 'stepped') turn(T, x, y, [[0.014, top - 0.03], [r * 0.62, top - 0.027], [r * 0.66, top - 0.016], [r * 0.95, top - 0.014], [r, top - 0.009], [r, top]], c, { inkRows: [1, 2, 3, 5], sides: 36 });
    else turn(T, x, y, [[0.014, top - 0.019], [r - 0.005, top - 0.018], [r, top - 0.013], [r, top]], c, { inkRows: [3], sides: 36 });
  };
  /* The long plate under which a bar of lights hangs from two or more stems. */
  const plate = (T, half, deep, top, usual) => { plates += 1; T.stack([[top - 0.022, half - 0.006, -deep + 0.004, deep - 0.004, 0.02], [top - 0.017, half, -deep, deep, 0.025], [top, half, -deep, deep, 0.025]], finished(usual), { inkRows: [0, 1, 2] }); };
  const stem = (T, x, y, from, c, top) => {
    T.tube([[x, y, from], [x, y, top - 0.03]], 0.005, c, { steps: 2, sides: 8 });
    ball(T, x, y, from + 0.012, 0.011, c);
    canopy(T, x, y, top, c);
  };
  /* One fitting, or a row when it is long: stretching it over an island adds more. */
  const row = (k, draw) => {
    const { w, h, hw } = k, many = w > h * 2, n = many ? Math.max(2, Math.min(6, Math.round(w / 0.5))) : 1;
    const r = Math.min(many ? h / 2 : Math.min(w, h) / 2, w / (2 * n));
    for (let i = 0; i < n; i++) draw(many ? -hw + r + (i * (w - 2 * r)) / (n - 1) : 0, 0, r);
  };

  /* ---------- hanging lights ---------- */
  const dome = (c, trim) => (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      const z = 0.05;
      shade(T, x, y, [[r, z], [r * 0.985, z + r * 0.16], [r * 0.9, z + r * 0.42], [r * 0.72, z + r * 0.66], [r * 0.48, z + r * 0.82], [r * 0.22, z + r * 0.9], [0.03, z + r * 0.93]], c, { trim });
      const neck = z + r * 0.92;
      turn(T, x, y, [[0.036, neck], [0.032, neck + 0.018], [0.02, neck + 0.022], [0.02, neck + 0.07], [0.026, neck + 0.074], [0.026, neck + 0.086], [0.008, neck + 0.092]], trim, { inkRows: [1, 3, 5] });
      ball(T, x, y, z + r * 0.16, r * 0.24, GLOW);
      turn(T, x, y, [[r * 0.12, z + r * 0.35], [r * 0.1, z + r * 0.55]], trim);
      stem(T, x, y, neck + 0.085, trim === BRASS ? BRASS : c, reach(k, 0.75));
    });
  };
  /* A white enamel dome, brass inside, hung on a chain. */
  const chaindome = (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      const z = 0.05, neck = z + r * 0.8, top = reach(k, 0.75);
      shade(T, x, y, [[r, z], [r * 0.99, z + r * 0.12], [r * 0.93, z + r * 0.36], [r * 0.76, z + r * 0.58], [r * 0.5, z + r * 0.73], [r * 0.24, z + r * 0.8], [0.035, z + r * 0.82]], WHITE, { lining: '#e2bd74', trim: BRASS, wall: 0.008 });
      turn(T, x, y, [[0.042, neck], [0.038, neck + 0.02], [0.018, neck + 0.028], [0.018, neck + 0.055], [0.006, neck + 0.064]], BRASS);
      ball(T, x, y, z + r * 0.22, r * 0.2, GLOW);
      for (let a = neck + 0.06, i = 0; a < top - 0.05; a += 0.03, i++) // the chain, link through link
        T.tube(Array.from({ length: 11 }, (_, j) => { const q = (j / 10) * TAU, s = Math.sin(q) * 0.009, c = Math.cos(q) * 0.02; return i % 2 ? [x + s, y, a + 0.014 + c] : [x, y + s, a + 0.014 + c]; }), 0.0028, BRASS, { steps: 12, sides: 6, dome: false });
      canopy(T, x, y, top, BRASS);
    });
  };
  /* Opal glass in the schoolhouse shape: full at the shoulder, drawn in below, held by a brass fitter on a rod. */
  const opalschool = (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      const z = 0.05, high = r * 1.55;
      turn(T, x, y, [[0.004, z], [r * 0.4, z + high * 0.03], [r * 0.62, z + high * 0.14], [r * 0.72, z + high * 0.3], [r * 0.96, z + high * 0.45], [r, z + high * 0.58], [r * 0.9, z + high * 0.73], [r * 0.62, z + high * 0.84], [r * 0.5, z + high * 0.9], [r * 0.5, z + high]], '#f6f1e4', { inkRows: [5, 9], sides: 40 });
      const neck = z + high;
      turn(T, x, y, [[r * 0.54, neck - 0.008], [r * 0.56, neck + 0.022], [r * 0.3, neck + 0.04], [0.02, neck + 0.05], [0.014, neck + 0.085], [0.024, neck + 0.09], [0.024, neck + 0.104], [0.006, neck + 0.11]], BRASS, { inkRows: [0, 1, 6] });
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 1.6; ball(T, x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, neck + 0.008, 0.007, BRASS); }
      stem(T, x, y, neck + 0.1, BRASS, reach(k, 0.75));
    });
  };
  const globe = (kind) => (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      const ribbed = kind === 'flute', clear = kind !== 'opal';
      const curve = ribbed
        ? [[r * 0.78, 0], [r * 0.95, r * 0.2], [r, r * 0.55], [r * 0.93, r * 0.95], [r * 0.74, r * 1.3], [r * 0.46, r * 1.55], [r * 0.28, r * 1.64]]
        : Array.from({ length: 15 }, (_, i) => { const a = -Math.PI / 2 + (i / 14) * (Math.PI - 0.3); return [Math.max(0.01, r * Math.cos(a)), r + r * Math.sin(a)]; });
      const top = curve[curve.length - 1][1];
      if (clear) { // a filament bulb seen through the glass
        turn(T, x, y, [[0.008, top - r * 0.92], [r * 0.2, top - r * 0.8], [r * 0.22, top - r * 0.62], [r * 0.13, top - r * 0.4], [r * 0.09, top - r * 0.28]], GLOW, { inkRows: [] });
        turn(T, x, y, [[r * 0.11, top - r * 0.3], [r * 0.11, top - 0.004]], BRASS);
      }
      if (!clear) T.lathe(curve, '#f8f4ea', { cx: x, cy: y, sides: 44, mat: 'gloss', inkRows: [] });
      else {
        glass(T, x, y, curve, '#cfe2e4', 0.24, { flute: ribbed ? 0.035 : 0, sides: 44 });
        for (const [cr, cz] of [curve[0], curve[curve.length - 1]]) circle(T, x, y, cr + 0.001, cz);
        const side = (a) => T.path(curve.map(([cr, cz]) => [x + Math.cos(a) * cr * 1.004, y + Math.sin(a) * cr * 1.004, cz]));
        if (ribbed) for (let j = 0; j < 14; j++) side((j / 14) * TAU); else for (const a of [0.15, Math.PI - 0.15]) side(a); // where the glass catches the eye
      }
      turn(T, x, y, [[r * 0.34, top - 0.006], [r * 0.34, top + 0.014], [r * 0.24, top + 0.022], [r * 0.2, top + 0.06], [0.01, top + 0.07]], BRASS, { inkRows: [0, 1, 3] });
      stem(T, x, y, top + 0.065, BRASS, reach(k, 0.75));
    });
  };
  const rattan = (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      const prof = [[r, 0], [r * 0.99, r * 0.18], [r * 0.9, r * 0.46], [r * 0.7, r * 0.74], [r * 0.42, r * 0.96], [r * 0.18, r * 1.06], [r * 0.12, r * 1.14]];
      shade(T, x, y, prof, '#c8a069', { lining: '#e7cd9d', trim: '#a98350' });
      // cane woven both ways round the bell
      for (let j = 0; j < 16; j++) for (const way of [1, -1]) T.path(prof.map(([pr, z], i) => { const a = (j / 16) * TAU + way * i * 0.2; return [x + Math.cos(a) * (pr + 0.002), y + Math.sin(a) * (pr + 0.002), z]; }));
      for (const i of [1, 3]) circle(T, x, y, prof[i][0] + 0.002, prof[i][1]);
      ball(T, x, y, r * 0.3, r * 0.2, GLOW);
      turn(T, x, y, [[r * 0.13, r * 1.13], [r * 0.09, r * 1.22]], BLACK);
      stem(T, x, y, r * 1.2, BLACK, reach(k, 0.75));
    });
  };
  const pleated = (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      shade(T, x, y, [[r, 0], [r * 0.86, r * 0.26], [r * 0.7, r * 0.52], [r * 0.52, r * 0.82]], LINEN, { flute: 0.045, ribs: 24 });
      ball(T, x, y, r * 0.2, r * 0.2, GLOW);
      turn(T, x, y, [[r * 0.54, r * 0.8], [r * 0.54, r * 0.84], [0.012, r * 0.87]], BRASS);
      stem(T, x, y, r * 0.87, BRASS, reach(k, 0.75));
    });
  };
  const cylinder = (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      const R = r * 0.75, H = R * 3.4;
      shade(T, x, y, [[R, 0], [R, H - 0.02], [R * 0.9, H - 0.004], [R * 0.4, H]], BLACK, { trim: BRASS });
      turn(T, x, y, [[R * 0.6, 0.012], [R * 0.6, 0.016]], GLOW);
      turn(T, x, y, [[0.022, H], [0.022, H + 0.03], [0.012, H + 0.045]], BRASS);
      stem(T, x, y, H + 0.04, BLACK, reach(k, 0.75));
    });
  };

  /* ---------- more hanging lights ---------- */
  const rod = (T, a, b, c, r = 0.006) => T.tube([a, b], r, c, { steps: 2, sides: 8, dome: false });
  const bulbAt = (T, x, y, z, r) => ball(T, x, y, z, r, GLOW);
  /* Arms from a middle out to candle bulbs. */
  const chandelier = (k) => {
    const T = tools(k), r = Math.min(k.w, k.h) / 2 * 0.9, top = reach(k, 0.9);
    turn(T, 0, 0, [[0.012, 0.04], [0.05, 0.08], [0.028, 0.14], [0.018, 0.34], [0.04, 0.38], [0.012, 0.42]], BRASS);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r;
      T.tube([[x * 0.06, y * 0.06, 0.13], [x * 0.55, y * 0.55, 0.05], [x * 0.88, y * 0.88, 0.07], [x, y, 0.15]], 0.008, BRASS, { steps: 16 });
      turn(T, x, y, [[0.012, 0.14], [0.034, 0.165], [0.03, 0.17]], BRASS);
      rod(T, [x, y, 0.165], [x, y, 0.27], WHITE, 0.011);
      bulbAt(T, x, y, 0.29, 0.02);
    }
    stem(T, 0, 0, 0.42, BRASS, top);
  };
  /* A black cage with a row of bulbs, on two stems under one long plate. */
  const cage = (k) => {
    const T = tools(k), { hw, w, box } = k, top = reach(k, 0.9), d = 0.075, e = 0.014, H = 0.22;
    for (const z of [0, H]) { for (const y of [-d, d - e]) box(-hw, y, w, e, z, z + e, BLACK); for (const x of [-hw, hw - e]) box(x, -d, e, 2 * d, z, z + e, BLACK); }
    for (const x of [-hw, hw - e]) for (const y of [-d, d - e]) box(x, y, e, e, 0, H, BLACK);
    box(-hw, -0.012, w, 0.024, H, H + e, BLACK);
    const n = Math.max(3, Math.round(w / 0.2));
    for (let i = 0; i < n; i++) { const x = -hw + (w / n) * (i + 0.5); rod(T, [x, 0, 0.17], [x, 0, H], BRASS, 0.012); turn(T, x, 0, [[0.008, 0.06], [0.03, 0.085], [0.028, 0.12], [0.012, 0.17]], GLOW, { inkRows: [] }); }
    for (let i = 1; i < n; i++) { const x = -hw + (w / n) * i; for (const y of [-d + e / 2, d - e / 2]) T.path([[x - w / n / 2, y, e], [x + w / n / 2, y, H]]); }
    for (const x of [-w * 0.28, w * 0.28]) rod(T, [x, 0, H], [x, 0, top - 0.03], BLACK);
    plate(T, w * 0.34, 0.055, top, BLACK);
  };
  const lantern = (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      const q = r * 0.82, t = q * 2.5, e = 0.012, { box } = k;
      for (const z of [0, t - e]) for (const s of [-q, q - e]) { box(x - q, y + s, 2 * q, e, z, z + e, BLACK); box(x + s, y - q, e, 2 * q, z, z + e, BLACK); }
      for (const sx of [-q, q - e]) for (const sy of [-q, q - e]) box(x + sx, y + sy, e, e, 0, t, BLACK);
      for (const s of [-q + e / 2, q - e / 2 - 0.002]) { box(x - q + e, y + s, 2 * (q - e), 0.002, e, t - e, '#cfe2e4', { alpha: 0.2 }); box(x + s, y - q + e, 0.002, 2 * (q - e), e, t - e, '#cfe2e4', { alpha: 0.2 }); }
      rod(T, [x, y, e], [x, y, t * 0.4], BRASS, 0.008);
      for (const s of [-0.035, 0.035]) { rod(T, [x, y, t * 0.39], [x + s, y, t * 0.39], BRASS, 0.005); rod(T, [x + s, y, t * 0.39], [x + s, y, t * 0.52], WHITE, 0.008); bulbAt(T, x + s, y, t * 0.57, 0.017); }
      for (const [sx, sy] of [[-q, -q], [q, -q], [q, q], [-q, q]]) rod(T, [x + sx * 0.96, y + sy * 0.96, t - e], [x, y, t + q * 0.7], BLACK, 0.006);
      stem(T, x, y, t + q * 0.68, BLACK, reach(k, 0.75));
    });
  };
  const slimBar = (k) => {
    const T = tools(k), { hw, w, box } = k, top = reach(k, 0.75);
    box(-hw, -0.03, w, 0.06, 0.012, 0.055, BLACK);
    box(-hw + 0.012, -0.022, w - 0.024, 0.044, 0, 0.012, GLOW);
    for (const x of [-w * 0.3, w * 0.3]) rod(T, [x, 0, 0.055], [x, 0, top - 0.03], BLACK, 0.004);
    plate(T, w * 0.36, 0.045, top, BLACK);
  };
  const globeBar = (k) => {
    const T = tools(k), { hw, w, box } = k, top = reach(k, 0.75), n = Math.max(3, Math.round(w / 0.3)), r = Math.min(0.08, w / n / 2.4);
    box(-hw, -0.012, w, 0.024, r * 2 + 0.07, r * 2 + 0.094, BRASS);
    for (let i = 0; i < n; i++) {
      const x = -hw + (w / n) * (i + 0.5);
      ball(T, x, 0, r, r, '#f8f4ea', { inkRows: [6] });
      turn(T, x, 0, [[r * 0.36, r * 1.9], [r * 0.3, r * 2.14], [0.012, r * 2.2]], BRASS);
      rod(T, [x, 0, r * 2.1], [x, 0, r * 2 + 0.07], BRASS);
    }
    for (const x of [-w * 0.28, w * 0.28]) rod(T, [x, 0, r * 2 + 0.09], [x, 0, top - 0.03], BRASS);
    plate(T, w * 0.34, 0.05, top, BRASS);
  };
  const longShade = (k) => {
    const T = tools(k), { hw, hd, w, h, box } = k, top = reach(k, 0.75), t = 0.24;
    box(-hw, -hd, w, h, 0.008, t, '#e9e0cd');
    for (const z of [0, t]) box(-hw - 0.004, -hd - 0.004, w + 0.008, h + 0.008, z, z + 0.012, BRASS);
    box(-hw + 0.02, -hd + 0.02, w - 0.04, h - 0.04, 0.002, 0.008, GLOW);
    for (const x of [-w * 0.3, w * 0.3]) rod(T, [x, 0, t + 0.012], [x, 0, top - 0.03], BRASS);
    plate(T, w * 0.36, 0.055, top, BRASS);
  };
  /* A wide shallow ribbed dome in milk glass, on a brass rod. */
  const ribDome = (k) => {
    const T = tools(k);
    row(k, (x, y, r) => {
      shade(T, x, y, [[r * 0.82, 0], [r, r * 0.16], [r * 0.98, r * 0.36], [r * 0.6, r * 0.52], [r * 0.56, r * 0.66], [r * 0.3, r * 0.74]], '#f6f2e8', { flute: 0.022, ribs: 30 });
      ball(T, x, y, r * 0.1, r * 0.24, GLOW);
      turn(T, x, y, [[r * 0.32, r * 0.72], [r * 0.24, r * 0.8], [0.016, r * 0.84], [0.016, r * 0.96]], BRASS, { inkRows: [0, 1, 2] });
      stem(T, x, y, r * 0.94, BRASS, reach(k, 0.75));
    });
  };
  /* A paper lantern: a soft round shade on fine wire hoops. */
  const paper = (k) => {
    const T = tools(k), r = Math.min(k.w, k.h) / 2;
    const prof = Array.from({ length: 17 }, (_, i) => { const a = -1.35 + (i / 16) * 2.7; return [r * Math.cos(a), r * 0.82 + r * 0.82 * Math.sin(a)]; });
    T.lathe(prof, '#f7f1e2', { sides: 40, mat: 'plain', caps: false });
    for (let i = 0; i < prof.length; i += 1) circle(T, 0, 0, prof[i][0] + 0.002, prof[i][1]);
    const top = prof[16][1];
    turn(T, 0, 0, [[prof[16][0], top], [prof[16][0] * 0.7, top + 0.012], [0.01, top + 0.02]], BLACK);
    stem(T, 0, 0, top + 0.015, BLACK, reach(k, 0.75));
  };
  /* Curved white leaves in three rings round the bulb. */
  const petals = (k) => {
    const T = tools(k), r = Math.min(k.w, k.h) / 2;
    for (const [ring3, n, out, z, tall] of [[0, 7, 1, 0, 0.5], [1, 6, 0.82, 0.34, 0.5], [2, 5, 0.56, 0.66, 0.46]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring3 * 0.45, rows = [];
        for (let j = 0; j <= 8; j++) {
          const t = j / 8, rr = r * out * (1.02 - 0.62 * t * t), half = 0.5 * Math.sin(Math.PI * Math.min(0.97, 0.08 + t * 0.84)) * (TAU / n), zz = r * (z + tall * t);
          rows.push([-1, 0, 1].map((e) => [Math.cos(a + e * half) * rr * (e ? 0.96 : 1.04), Math.sin(a + e * half) * rr * (e ? 0.96 : 1.04), zz]));
        }
        T.skin(rows, '#f6f3ea', { mat: 'gloss', inkCols: [0, 2], inkRows: [0, 8] });
      }
    }
    ball(T, 0, 0, r * 0.5, r * 0.26, GLOW);
    turn(T, 0, 0, [[r * 0.2, r * 1.1], [r * 0.14, r * 1.2], [0.012, r * 1.26]], BRASS);
    stem(T, 0, 0, r * 1.24, BRASS, reach(k, 0.75));
  };
  /* Two lit rings at a tilt to each other, hung on fine wires. */
  const halo = (k) => {
    const T = tools(k), R = Math.min(k.w, k.h) / 2, top = reach(k, 0.9);
    for (const [r, z, tx, ty] of [[R, 0.12, 0.12, 0.04], [R * 0.66, 0.3, -0.16, -0.06]]) {
      const at = (i, dr, dz) => { const a = (i / 48) * TAU, x = Math.cos(a) * (r + dr), y = Math.sin(a) * (r + dr); return [x, y, z + dz + x * tx + y * ty]; };
      T.tube(Array.from({ length: 49 }, (_, i) => at(i, 0, 0)), 0.016, BRASS, { steps: 96, sides: 8, dome: false });
      T.tube(Array.from({ length: 49 }, (_, i) => at(i, -0.004, -0.014)), 0.007, GLOW, { steps: 96, sides: 6, dome: false });
      for (let j = 0; j < 3; j++) rod(T, at(j * 16, 0, 0.012), [0, 0, top - 0.03], CHROME, 0.0018);
    }
    canopy(T, 0, 0, top, BRASS, 0.11);
  };
  /* A balanced mobile: thin black arms at different heights, each ending in an opal globe or a brass disc. */
  const mobile = (k) => {
    const T = tools(k), { hw, hd } = k, top = reach(k, 1.0);
    const arm = (z, ax, ay, bx, by) => {
      const a = [ax * hw, ay * hd, z], b = [bx * hw, by * hd, z], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z];
      T.tube([a, [m[0], m[1], z + 0.05], b], 0.006, BLACK, { steps: 24, sides: 8 });
      return [a, [m[0], m[1], z + 0.035], b];
    };
    const [a, m, b] = arm(0.52, -0.72, -0.2, 0.62, 0.16);
    stem(T, m[0], m[1], m[2], BLACK, top);
    const [c, n, d] = arm(0.34, a[0] / hw - 0.2, a[1] / hd - 0.55, a[0] / hw + 0.2, a[1] / hd + 0.55);
    rod(T, a, n, BLACK, 0.003);
    for (const [p, r] of [[c, 0.075], [d, 0.055]]) { rod(T, p, [p[0], p[1], p[2] - 0.1], BLACK, 0.003); ball(T, p[0], p[1], p[2] - 0.1 - r, r, '#f8f4ea', { inkRows: [6] }); }
    const [e, o, f] = arm(0.2, b[0] / hw - 0.3, b[1] / hd - 0.5, b[0] / hw + 0.3, b[1] / hd + 0.5);
    rod(T, b, o, BLACK, 0.003);
    rod(T, e, [e[0], e[1], 0.12], BLACK, 0.003); ball(T, e[0], e[1], 0.07, 0.062, '#f8f4ea', { inkRows: [6] });
    turn(T, f[0], f[1], [[0.004, 0.06], [0.1, 0.066], [0.1, 0.078], [0.004, 0.082]], BRASS);
    rod(T, f, [f[0], f[1], 0.08], BLACK, 0.003);
  };
  /* A cloud of clear glass globes at different drops from one round plate. */
  const bubbles = (k) => {
    const T = tools(k), R = Math.min(k.w, k.h) / 2, top = reach(k, 1.0);
    canopy(T, 0, 0, top, BRASS, R * 0.55);
    for (const [u, v, z, s] of [[0, 0, 0.04, 0.3], [-0.62, 0.15, 0.3, 0.24], [0.55, -0.35, 0.22, 0.27], [0.3, 0.6, 0.42, 0.22], [-0.25, -0.62, 0.48, 0.2], [0.66, 0.3, 0.6, 0.17], [-0.55, -0.2, 0.68, 0.16]]) {
      const x = u * R, y = v * R, r = s * R;
      glass(T, x, y, Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * (Math.PI - 0.3); return [Math.max(0.008, r * Math.cos(a)), z + r + r * Math.sin(a)]; }), '#cfe2e4', 0.24, { sides: 32 });
      circle(T, x, y, r, z + r);
      bulbAt(T, x, y, z + r, r * 0.22);
      turn(T, x, y, [[r * 0.3, z + r * 1.95], [r * 0.24, z + r * 2.2], [0.008, z + r * 2.3]], BRASS);
      rod(T, [x, y, z + r * 2.25], [x * 0.5, y * 0.5, top - 0.03], BLACK, 0.0025);
    }
  };
  /* A wide brass chandelier of straight arms at many heights, each ending in a frosted globe round its bulb.
     Which kind of glass can be chosen on the piece (see js/glass.js).
     Our own drawing: it stands in 3D where a downloaded model of this kind was placed. */
  const branchglobes = (k) => {
    const T = tools(k), { hw, hd } = k, top = reach(k, 1.25);
    const r = Math.min(0.085, hw * 0.16, hd * 0.16);
    // the globes are spread over the height it has, leaving room for the stem and the ceiling plate: they are never
    // squashed, and nothing passes through the ceiling
    const body = Math.max(2 * r + 0.25, Math.min(top - 0.13, k.el.tall > 0 ? k.el.tall : 1.1));
    const up = (z) => r + 0.005 + ((z - 0.11) / 0.88) * (body - 2 * r - 0.005), hub = up(0.64);
    // degrees round, how far out, height of the globe's middle, whether it sits on its arm or hangs under it
    const ARMS = [[8, 1, 0.66, 1], [57, 0.66, 0.34, -1], [88, 0.97, 0.82, 1], [128, 0.6, 0.93, 1], [160, 0.95, 0.5, -1],
      [198, 0.7, 0.2, -1], [224, 1, 0.74, 1], [268, 0.56, 0.99, 1], [292, 0.93, 0.36, -1], [332, 0.68, 0.14, -1], [350, 0.5, 0.87, 1], [112, 0.34, 0.11, -1]];
    turn(T, 0, 0, [[0.008, hub - 0.15], [0.018, hub - 0.13], [0.012, hub - 0.1], [0.026, hub - 0.06], [0.05, hub - 0.02], [0.052, hub + 0.05], [0.024, hub + 0.1], [0.016, hub + 0.2], [0.022, hub + 0.215], [0.008, hub + 0.24]], BRASS, { inkRows: [3, 6] });
    ARMS.forEach(([deg, out, level, way], i) => {
      const z = up(level), a = (deg * Math.PI) / 180, x = Math.cos(a) * (hw - r) * out, y = Math.sin(a) * (hd - r) * out;
      const seat = z - way * (r + 0.016), from = hub + ((i % 3) - 1) * 0.035; // where the arm meets the socket
      T.tube([[0, 0, from], [x * 0.45, y * 0.45, from + (seat - from) * 0.55], [x, y, seat]], 0.0065, BRASS, { steps: 14, sides: 8, dome: false });
      ball(T, x, y, seat, 0.011, BRASS);
      // the cup the glass sits in, and the bulb's neck
      const lip = z - way * r * 0.93;
      turn(T, x, y, way > 0 ? [[0.012, seat], [r * 0.36, lip - 0.006], [r * 0.38, lip + 0.008]] : [[r * 0.38, lip - 0.008], [r * 0.36, lip + 0.006], [0.012, seat]], BRASS, { inkRows: [1] });
      turn(T, x, y, way > 0 ? [[r * 0.11, lip], [r * 0.11, z - r * 0.26]] : [[r * 0.11, z + r * 0.26], [r * 0.11, lip]], BRASS, { inkRows: [] });
      ball(T, x, y, z - way * r * 0.04, r * 0.24, GLOW);
      // the globe, open where it meets the cup
      const curve = Array.from({ length: 14 }, (_, j) => { const q = -Math.PI / 2 + 0.34 + (j / 13) * (Math.PI - 0.35), c = way > 0 ? q : -q; return [Math.max(0.006, r * Math.cos(c)), z + r * Math.sin(c)]; });
      glass(T, x, y, way > 0 ? curve : [...curve].reverse(), Glass.FINISHES.frosted.hex, Glass.FINISHES.frosted.alpha, { sides: 48 });
      circle(T, x, y, curve[0][0] + 0.001, curve[0][1]);
    });
    T.tube([[0, 0, hub + 0.23], [0, 0, top - 0.04]], 0.008, BRASS, { steps: 2, sides: 10, dome: false });
    canopy(T, 0, 0, top, BRASS, 0.075);
  };
  /* One lit band looping through the air. */
  const ribbon = (k) => {
    const T = tools(k), { hw, hd } = k, top = reach(k, 0.9);
    const at = (t, dz) => { const a = t * TAU; return [Math.cos(a) * hw * 0.95, Math.sin(2 * a) * hd * 0.8, 0.16 + Math.sin(3 * a) * 0.11 + dz]; };
    const pts = (dz) => Array.from({ length: 65 }, (_, i) => at(i / 64, dz));
    T.tube(pts(0), 0.018, BRASS, { steps: 128, sides: 8, dome: false, squash: 1.8 });
    T.tube(pts(-0.02), 0.008, GLOW, { steps: 128, sides: 6, dome: false });
    for (const t of [0.08, 0.42, 0.75]) rod(T, at(t, 0.02), [0, 0, top - 0.03], CHROME, 0.0018);
    canopy(T, 0, 0, top, BRASS, 0.11);
  };

  /* ---------- close to the ceiling ---------- */
  /* Where the plate goes: up against the ceiling whatever height the fitting was given. */
  const under = (k, deep) => (k.base > 0 ? k.tall - k.base : k.high(deep));
  const dish = (T, top, r, c) => turn(T, 0, 0, [[r * 0.55, top - 0.026], [r * 0.95, top - 0.022], [r, top - 0.014], [r, top]], c, { sides: 40, inkRows: [1, 2, 3] });
  const builder = (k) => { // the plain frosted bowl every new house comes with
    const T = tools(k), r = Math.min(k.w, k.h) / 2, top = under(k, 0.12);
    dish(T, top, r, CHROME);
    T.lathe([[0.012, top - 0.11], [r * 0.45, top - 0.098], [r * 0.78, top - 0.068], [r * 0.9, top - 0.026]], '#f9f7f0', { sides: 40, mat: 'gloss', caps: false, inkRows: [3] });
    turn(T, 0, 0, [[0.004, top - 0.128], [0.014, top - 0.12], [0.01, top - 0.108]], CHROME);
  };
  const drum = (k) => { // a brass drum with a lit diffuser
    const T = tools(k), r = Math.min(k.w, k.h) / 2, top = under(k, 0.13);
    dish(T, top, r * 0.7, BRASS);
    turn(T, 0, 0, [[r * 0.95, top - 0.07], [r, top - 0.064], [r, top - 0.022], [r * 0.95, top - 0.018]], BRASS, { sides: 44, inkRows: [0, 1, 2, 3], caps: false });
    T.lathe([[0.012, top - 0.132], [r * 0.6, top - 0.128], [r * 0.9, top - 0.11], [r * 0.93, top - 0.068]], '#fbf4e2', { sides: 44, mat: 'gloss', caps: false, inkRows: [3] });
  };
  const schoolhouse = (k) => { // an opal schoolhouse glass on a brass fitter
    const T = tools(k), r = Math.min(k.w, k.h) / 2, top = under(k, 0.28);
    dish(T, top, r * 0.62, BRASS);
    turn(T, 0, 0, [[r * 0.45, top - 0.075], [r * 0.5, top - 0.065], [r * 0.34, top - 0.026]], BRASS, { inkRows: [0, 1] });
    T.lathe([[0.012, top - 0.27], [r * 0.45, top - 0.26], [r * 0.78, top - 0.232], [r * 0.99, top - 0.185], [r, top - 0.15], [r * 0.82, top - 0.11], [r * 0.48, top - 0.092], [r * 0.45, top - 0.074]], '#f9f5ea', { sides: 44, mat: 'gloss', caps: false, inkRows: [4] });
  };
  const linenDrum = (k) => { // a linen drum held just under the ceiling
    const T = tools(k), r = Math.min(k.w, k.h) / 2, top = under(k, 0.26);
    canopy(T, 0, 0, top, BRASS, 0.08);
    rod(T, [0, 0, top - 0.1], [0, 0, top - 0.03], BRASS, 0.012);
    T.lathe([[r, top - 0.25], [r, top - 0.09]], LINEN, { sides: 48, mat: 'plain', caps: false, inkRows: [0, 1] });
    T.lathe([[0.01, top - 0.248], [r * 0.99, top - 0.246]], GLOW, { sides: 48, mat: 'plain', caps: false });
    for (const z of [top - 0.25, top - 0.09]) circle(T, 0, 0, r * 1.005, z);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; rod(T, [0, 0, top - 0.095], [Math.cos(a) * r, Math.sin(a) * r, top - 0.095], BRASS, 0.004); }
    turn(T, 0, 0, [[0.004, top - 0.272], [0.016, top - 0.262], [0.008, top - 0.248]], BRASS);
  };
  const sputnik = (k) => { // a brass hub with bulbs on spokes in every direction
    const T = tools(k), R = Math.min(k.w, k.h) / 2, top = under(k, 0.36), z = top - 0.2;
    canopy(T, 0, 0, top, BRASS, 0.08);
    rod(T, [0, 0, z], [0, 0, top - 0.03], BRASS, 0.011);
    ball(T, 0, 0, z, 0.05, BRASS);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, dz = [0.1, -0.13, 0.02, -0.06, 0.13][i % 5], s = i % 2 ? 1 : 0.74, p = [Math.cos(a) * R * s, Math.sin(a) * R * s, z + dz];
      rod(T, [0, 0, z], p, BRASS, 0.0055);
      turn(T, p[0], p[1], [[0.006, p[2] - 0.016], [0.017, p[2] - 0.008], [0.017, p[2] + 0.008], [0.006, p[2] + 0.016]], BRASS);
      bulbAt(T, p[0] + Math.cos(a) * 0.028, p[1] + Math.sin(a) * 0.028, p[2], 0.024);
    }
  };
  const alabaster = (k) => { // a thick veined stone disc, lit from within
    const T = tools(k), r = Math.min(k.w, k.h) / 2, top = under(k, 0.1);
    dish(T, top, r * 0.5, BRASS);
    turn(T, 0, 0, [[r * 0.9, top - 0.09], [r, top - 0.08], [r, top - 0.036], [r * 0.94, top - 0.026]], '#efe6d4', { sides: 48, inkRows: [0, 3] });
    T.lathe([[0.012, top - 0.093], [r * 0.9, top - 0.09]], '#f4ead6', { sides: 48, mat: 'gloss', caps: false });
    for (const [a0, a1] of [[0.3, 1.9], [2.6, 3.8], [4.5, 5.9]]) T.path(Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = a0 + (a1 - a0) * t, rr = r * (0.3 + 0.55 * t + 0.08 * Math.sin(t * 9)); return [Math.cos(a) * rr, Math.sin(a) * rr, top - 0.0945]; }));
    turn(T, 0, 0, [[0.004, top - 0.112], [0.018, top - 0.102], [0.008, top - 0.092]], BRASS);
  };
  const crystal = (k) => { // two tiers of faceted drops
    const T = tools(k), R = Math.min(k.w, k.h) / 2, top = under(k, 0.24);
    dish(T, top, R, CHROME);
    for (const [r, drop, n] of [[R * 0.92, 0.12, 22], [R * 0.56, 0.18, 14], [R * 0.22, 0.23, 7]]) {
      circle(T, 0, 0, r, top - 0.032);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r;
        rod(T, [x, y, top - 0.026], [x, y, top - drop + 0.03], CHROME, 0.0016);
        T.lathe([[0.002, top - drop - 0.012], [0.013, top - drop + 0.012], [0.002, top - drop + 0.036]], '#e4f0f4', { cx: x, cy: y, sides: 6, mat: 'gloss', alpha: 0.6, caps: false, inkRows: [1] });
      }
    }
    bulbAt(T, 0, 0, top - 0.08, 0.04);
  };
  const cageFlush = (k) => {
    const T = tools(k), r = Math.min(k.w, k.h) / 2, top = under(k, 0.22);
    dish(T, top, r * 0.8, BLACK);
    bulbAt(T, 0, 0, top - 0.11, 0.045);
    for (const [s, z] of [[1, 0.03], [0.94, 0.1], [0.62, 0.18]]) T.tube(Array.from({ length: 33 }, (_, i) => [Math.cos((i / 32) * TAU) * r * s * 0.8, Math.sin((i / 32) * TAU) * r * s * 0.8, top - z]), 0.006, BLACK, { steps: 64, sides: 6, dome: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, at = (s, z) => [Math.cos(a) * r * s * 0.8, Math.sin(a) * r * s * 0.8, top - z]; T.tube([at(1, 0.026), at(0.98, 0.1), at(0.62, 0.18), [0, 0, top - 0.2]], 0.005, BLACK, { steps: 18, sides: 6 }); }
  };

  /* ---------- on the wall ---------- */
  /* A wall fitting hangs from the back of its box, at its own height off the floor. */
  const onWall = (k, usual) => (k.el.lift > 0 ? 0 : usual);
  const back = (T, k, z, c, r = 0.055) => T.tube([[0, -k.hd, z], [0, -k.hd + 0.022, z]], r, c, { steps: 2, sides: 24, dome: false });
  const bellSconce = (k) => { // a fluted glass bell on a curved brass arm
    const T = tools(k), z = onWall(k, 1.7), out = -k.hd + 0.13;
    back(T, k, z + 0.14, BRASS);
    T.tube([[0, -k.hd + 0.02, z + 0.14], [0, -k.hd + 0.07, z + 0.24], [0, out, z + 0.25], [0, out, z + 0.2]], 0.01, BRASS, { steps: 18 });
    turn(T, 0, out, [[0.03, z + 0.17], [0.034, z + 0.19], [0.016, z + 0.205]], BRASS);
    bulbAt(T, 0, out, z + 0.1, 0.028);
    shade(T, 0, out, [[0.085, z + 0.02], [0.072, z + 0.07], [0.05, z + 0.135], [0.03, z + 0.17]], '#f6f1e4', { flute: 0.03, ribs: 16 });
  };
  const globeSconce = (k) => {
    const T = tools(k), z = onWall(k, 1.7), r = Math.min(0.09, k.w * 0.4), out = -k.hd + r + 0.03;
    back(T, k, z + r, BRASS, 0.062);
    rod(T, [0, -k.hd + 0.02, z + r], [0, out - r * 0.9, z + r], BRASS, 0.014);
    ball(T, 0, out, z + r, r, '#f8f4ea', { inkRows: [6] });
    T.tube([[0, out - r * 0.94, z + r], [0, out - r * 0.72, z + r]], r * 0.45, BRASS, { steps: 2, sides: 20, dome: false });
  };
  const updown = (k) => { // a cylinder that washes light up and down the wall
    const T = tools(k), z = onWall(k, 1.6), out = -k.hd + 0.075;
    back(T, k, z + 0.14, BLACK, 0.045);
    rod(T, [0, -k.hd + 0.02, z + 0.14], [0, out, z + 0.14], BLACK, 0.012);
    turn(T, 0, out, [[0.04, z], [0.044, z + 0.008], [0.044, z + 0.272], [0.04, z + 0.28]], BLACK, { inkRows: [0, 1, 2, 3] });
    for (const zz of [z - 0.001, z + 0.281]) turn(T, 0, out, [[0.004, zz], [0.032, zz]], GLOW, { caps: false });
  };
  const plasterSconce = (k) => { // a plaster half bowl that throws light up the wall
    const T = tools(k), z = onWall(k, 1.7), r = Math.min(k.hw, 0.16), deep = Math.min(k.h, 0.12);
    const rows = Array.from({ length: 9 }, (_, j) => { const t = j / 8, s = Math.sin((t * Math.PI) / 2); return Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return [Math.cos(a) * r * Math.max(0.06, s), -k.hd + Math.sin(a) * deep * Math.max(0.06, s), z + t * 0.14]; }); });
    T.skin(rows, '#efeae0', { mat: 'plain', inkRows: [8], inkCols: [0, 16] });
    T.path(rows[8]);
    bulbAt(T, 0, -k.hd + deep * 0.4, z + 0.11, 0.025);
  };
  const vanityBar = (k) => { // the bar of glass shades over a bathroom mirror
    const T = tools(k), { hw, w } = k, z = onWall(k, 2.0), n = Math.max(2, Math.min(5, Math.round(w / 0.2))), out = -k.hd + 0.1;
    k.box(-hw * 0.9, -k.hd, w * 0.9, 0.022, z + 0.16, z + 0.22, CHROME);
    for (let i = 0; i < n; i++) {
      const x = -hw + (w / n) * (i + 0.5);
      T.tube([[x, -k.hd + 0.02, z + 0.19], [x, out - 0.02, z + 0.21], [x, out, z + 0.165]], 0.009, CHROME, { steps: 12 });
      turn(T, x, out, [[0.028, z + 0.13], [0.03, z + 0.15], [0.012, z + 0.17]], CHROME);
      bulbAt(T, x, out, z + 0.08, 0.026);
      shade(T, x, out, [[0.062, z + 0.02], [0.055, z + 0.07], [0.032, z + 0.13]], '#f7f4ea');
    }
  };
  /* A plate and stem for a hung light that comes as a model of its own, so it is fixed to something. */
  const fixing = (b3kit, x, y, from, top, c, along) => {
    const T = tools(b3kit);
    if (along) { plate(T, along, 0.045, top, c); return; }
    if (top - from > 0.06) rod(T, [x, y, from - 0.02], [x, y, top - 0.03], BLACK, 0.004);
    canopy(T, x, y, top, c);
  };

  /* ---------- lamps that stand ---------- */
  const floorLamp = (k) => {
    const T = tools(k), r = Math.min(k.w, k.h) / 2, H = k.el.tall > 0 ? k.el.tall : 1.6;
    turn(T, 0, 0, [[r * 0.68, 0], [r * 0.68, 0.022], [r * 0.6, 0.034], [0.03, 0.04], [0.022, 0.075], [0.012, 0.1]], STONE, { inkRows: [1, 2] });
    T.tube([[0, 0, 0.09], [0, 0, H - 0.14]], 0.011, BRASS, { steps: 2, sides: 10 });
    for (const z of [0.55, H - 0.4]) turn(T, 0, 0, [[0.012, z - 0.02], [0.019, z - 0.012], [0.019, z + 0.012], [0.012, z + 0.02]], BRASS);
    ball(T, 0, 0, H - 0.16, 0.05, GLOW);
    shade(T, 0, 0, [[r, H - 0.3], [r * 0.9, H - 0.14], [r * 0.72, H + 0.02]], LINEN, { wall: 0.008 });
    for (const z of [H - 0.286, H + 0.006]) circle(T, 0, 0, z < H - 0.2 ? r * 0.99 : r * 0.735, z); // the bound edges
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; T.path([[0, 0, H - 0.02], [Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, H - 0.005]]); }
    turn(T, 0, 0, [[0.006, H - 0.13], [0.006, H + 0.035], [0.015, H + 0.045], [0.004, H + 0.07]], BRASS);
    T.path([[0.02, 0.01, H - 0.3], [0.03, 0.012, H - 0.4]]); ball(T, 0.03, 0.012, H - 0.41, 0.009, BRASS); // the pull chain
  };
  const tableLamp = (k) => {
    const T = tools(k), r = Math.min(k.w, k.h) / 2;
    turn(T, 0, 0, [[r * 0.34, 0], [r * 0.34, 0.012], [r * 0.3, 0.016], [r * 0.5, 0.05], [r * 0.58, 0.11], [r * 0.48, 0.17], [r * 0.22, 0.22], [r * 0.14, 0.25], [r * 0.17, 0.265]], '#cfd3c6', { inkRows: [1, 8] });
    T.tube([[0, 0, 0.26], [0, 0, 0.36]], 0.008, BRASS, { steps: 2 });
    ball(T, 0, 0, 0.34, 0.035, GLOW);
    shade(T, 0, 0, [[r, 0.27], [r * 0.88, 0.37], [r * 0.7, 0.49]], LINEN);
    turn(T, 0, 0, [[0.004, 0.36], [0.004, 0.5], [0.012, 0.51], [0.003, 0.53]], BRASS);
  };
  const sconce = (k) => {
    const T = tools(k), { hd, w } = k, z = k.el.lift > 0 ? 0 : 1.6, r = Math.min(0.11, w * 0.38), out = -hd + 0.14;
    T.stack([[z, 0.045, -hd, -hd + 0.018, 0.04], [z + 0.14, 0.045, -hd, -hd + 0.018, 0.04]], BRASS, { inkRows: [0, 1] });
    T.tube([[0, -hd + 0.02, z + 0.05], [0, -hd + 0.09, z + 0.04], [0, out, z + 0.07], [0, out, z + 0.13]], 0.009, BRASS, { steps: 18 });
    turn(T, 0, out, [[0.012, z + 0.125], [0.032, z + 0.145], [0.012, z + 0.15]], BRASS);
    T.tube([[0, out, z + 0.145], [0, out, z + 0.2]], 0.009, WHITE, { steps: 2 });
    ball(T, 0, out, z + 0.215, 0.022, GLOW);
    shade(T, 0, out, [[r, z + 0.16], [r * 0.82, z + 0.24], [r * 0.6, z + 0.31]], LINEN, { trim: BRASS });
  };
  const jointLamp = (k) => {
    const T = tools(k), { hd } = k, pts = [[-hd + 0.15, 0.04], [-hd + 0.05, 0.92], [-hd + 0.46, 1.52], [hd - 0.14, 1.42]];
    turn(T, 0, -hd + 0.15, [[0.14, 0], [0.14, 0.02], [0.12, 0.035], [0.03, 0.045], [0.018, 0.08]], BLACK, { inkRows: [1, 2] });
    for (let i = 0; i < 3; i++) {
      const [y0, z0] = pts[i], [y1, z1] = pts[i + 1];
      for (const x of [-0.016, 0.016]) T.tube([[x, y0, z0], [x, y1, z1]], 0.0065, BLACK, { steps: 2 });
      if (i) { T.tube([[-0.032, y0, z0], [0.032, y0, z0]], 0.018, BRASS, { steps: 2, dome: false }); for (const x of [-0.04, 0.04]) ball(T, x, y0, z0, 0.012, BLACK); }
    }
    const [y, z] = pts[3];
    ball(T, 0, y, z, 0.022, BRASS);
    T.tube([[0, y, z], [0, y + 0.02, z - 0.04], [0, y + 0.05, z - 0.09]], (t) => 0.02 + 0.018 * t, BLACK, { steps: 8, sides: 16, dome: false });
    shade(T, 0, y + 0.06, [[0.11, z - 0.2], [0.1, z - 0.16], [0.07, z - 0.12], [0.038, z - 0.095]], BLACK, { trim: BRASS });
    ball(T, 0, y + 0.06, z - 0.17, 0.035, GLOW);
  };
  const lampPost = (k) => {
    const T = tools(k);
    turn(T, 0, 0, [[0.13, 0], [0.13, 0.05], [0.09, 0.09], [0.075, 0.34], [0.09, 0.37], [0.05, 0.42], [0.042, 0.9], [0.055, 0.93], [0.038, 0.96], [0.03, 2.72], [0.05, 2.76], [0.028, 2.8], [0.028, 2.9]], BLACK, { inkRows: [1, 4, 7, 10] });
    for (const s of [-1, 1]) T.tube([[s * 0.03, 0, 2.68], [s * 0.14, 0, 2.78], [s * 0.11, 0, 2.94]], 0.008, BLACK, { steps: 14 });
    glass(T, 0, 0, [[0.075, 2.9], [0.135, 3.22]], '#cfe0e2', 0.35, { sides: 6 });
    turn(T, 0, 0, [[0.02, 2.9], [0.085, 2.9], [0.085, 2.92]], BLACK, { sides: 6 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; T.tube([[Math.cos(a) * 0.077, Math.sin(a) * 0.077, 2.91], [Math.cos(a) * 0.137, Math.sin(a) * 0.137, 3.22]], 0.007, BLACK, { steps: 2, sides: 6 }); }
    turn(T, 0, 0, [[0.175, 3.215], [0.17, 3.235], [0.07, 3.33], [0.04, 3.34], [0.04, 3.37], [0.012, 3.39], [0.022, 3.42], [0.003, 3.45]], BLACK, { sides: 6, inkRows: [0, 1, 2, 4] });
    ball(T, 0, 0, 3.04, 0.05, GLOW);
  };
  const branches = (k) => {
    const T = tools(k), { hw, hd } = k, top = reach(k, 1.2), mid = 0.36;
    canopy(T, 0, 0, top, BLACK);
    T.tube([[0, 0, mid], [0, 0, top - 0.03]], 0.011, BLACK, { steps: 2 });
    ball(T, 0, 0, mid, 0.04, BLACK);
    for (const [ux, uy, z] of [[-0.9, -0.35, 0.56], [-0.55, 0.62, 0.2], [0.9, 0.28, 0.5], [0.5, -0.68, 0.24], [0.06, 0.82, 0.08], [-0.12, -0.8, 0.44]]) {
      const x = ux * hw * 0.85, y = uy * hd * 0.85;
      T.tube([[0, 0, mid], [x * 0.55, y * 0.55, mid + (z - mid) * 0.2 - 0.06], [x, y, z - 0.07], [x, y, z]], 0.008, BLACK, { steps: 22 });
      turn(T, x, y, [[0.012, z - 0.01], [0.03, z + 0.006], [0.02, z + 0.02]], BRASS);
      ball(T, x, y, z + 0.06, 0.026, GLOW);
      glass(T, x, y, [[0.032, z + 0.012], [0.07, z + 0.04], [0.082, z + 0.09], [0.07, z + 0.14]], '#8a8078', 0.3, { sides: 28 });
      circle(T, x, y, 0.07, z + 0.14);
    }
  };

  /* ---------- fixed to the ceiling ---------- */
  const flushLight = (k) => {
    const T = tools(k), r = Math.min(k.w, k.h) / 2, z = flush(k, 0.11);
    T.lathe([[0.02, z], [r * 0.5, z + 0.008], [r * 0.76, z + 0.028], [r * 0.87, z + 0.06]], '#f9f5ea', { sides: 40, mat: 'gloss', caps: false });
    turn(T, 0, 0, [[r * 0.86, z + 0.055], [r * 0.98, z + 0.062], [r, z + 0.085], [r * 0.9, z + 0.09], [r * 0.82, z + 0.11]], BRASS, { inkRows: [0, 1, 2], sides: 40 });
    turn(T, 0, 0, [[0.004, z - 0.018], [0.016, z - 0.008], [0.012, z + 0.004]], BRASS);
  };
  const downlight = (k) => {
    const T = tools(k), r = Math.min(0.09, k.hw, k.hd), z = flush(k, 0.03);
    turn(T, 0, 0, [[r * 0.72, z + 0.004], [r * 0.95, z], [r, z + 0.008], [r, z + 0.022]], WHITE, { inkRows: [0, 2] });
    for (const [m, up] of [[0.68, 0.008], [0.56, 0.016]]) circle(T, 0, 0, r * m, z - 0.001 + up * 0.1);
    turn(T, 0, 0, [[0.004, z - 0.003], [r * 0.5, z + 0.002]], GLOW);
  };
  const tubeLight = (k) => {
    const T = tools(k), { hw, hd, w, h, box } = k, z = flush(k, 0.09);
    box(-hw, -hd, w, h, z + 0.05, z + 0.09, WHITE);
    for (const s of [-1, 1]) box(s > 0 ? hw - 0.03 : -hw, -hd, 0.03, h, z, z + 0.05, '#d8d6d0');
    const r = Math.min(0.024, h / 5);
    for (const y of h > 0.12 ? [-h * 0.22, h * 0.22] : [0]) T.tube([[-hw + 0.035, y, z + 0.024], [hw - 0.035, y, z + 0.024]], r, '#fdfaf0', { steps: 2, sides: 14, dome: false });
  };
  const panelLight = (k) => {
    const { hw, hd, w, h, box } = k, T = tools(k), z = flush(k, 0.05), m = 0.035;
    box(-hw, -hd, w, h, z + 0.025, z + 0.05, '#dcdad4');
    for (const [x, y, bw, bd] of [[-hw, -hd, w, m], [-hw, hd - m, w, m], [-hw, -hd + m, m, h - 2 * m], [hw - m, -hd + m, m, h - 2 * m]]) box(x, y, bw, bd, z, z + 0.025, CHROME);
    box(-hw + m, -hd + m, w - 2 * m, h - 2 * m, z + 0.012, z + 0.025, '#fffaea');
    for (const t of [-0.17, 0.17]) { T.path([[t * w, -hd + m, z + 0.01], [t * w, hd - m, z + 0.01]]); T.path([[-hw + m, t * h, z + 0.01], [hw - m, t * h, z + 0.01]]); }
  };
  const trackLight = (k) => {
    const T = tools(k), { hw, w, box } = k, z = flush(k, 0.2) + (k.base > 0 ? 0.16 : 0), n = Math.max(2, Math.round(w / 0.4));
    box(-hw, -0.018, w, 0.036, z, z + 0.03, BLACK);
    T.stack([[z + 0.03, 0.09, -0.04, 0.04, 0.03], [z + 0.045, 0.09, -0.04, 0.04, 0.03]], BLACK, { inkRows: [0, 1] });
    for (let i = 0; i < n; i++) {
      const x = -hw + (w * (i + 0.5)) / n, lean = i % 2 ? -0.05 : 0.05;
      box(x - 0.02, -0.02, 0.04, 0.04, z - 0.018, z, BLACK);
      T.tube([[x, 0, z - 0.015], [x, 0, z - 0.06]], 0.008, BLACK, { steps: 2 });
      ball(T, x, 0, z - 0.062, 0.016, CHROME);
      T.tube([[x, -lean * 0.4, z - 0.055], [x, lean, z - 0.16]], (t) => 0.028 + 0.018 * t, BLACK, { steps: 8, sides: 18, dome: false });
      T.tube([[x, lean, z - 0.16], [x, lean * 1.05, z - 0.164]], 0.034, GLOW, { steps: 2, sides: 18, dome: false });
    }
  };
  const underStrip = (k) => {
    const T = tools(k), { hw, hd, w, h, box } = k, H = 0.028;
    box(-hw, -hd, w, h, H * 0.45, H, CHROME);
    T.tube([[-hw + 0.02, 0, H * 0.4], [hw - 0.02, 0, H * 0.4]], Math.min(h * 0.3, 0.016), '#fff7e2', { steps: 2, sides: 12, dome: false });
    for (const s of [-1, 1]) box(s > 0 ? hw - 0.02 : -hw, -hd, 0.02, h, 0, H * 0.45, '#8f959a');
    for (let x = -hw + 0.08; x < hw - 0.06; x += 0.1) T.path([[x, hd + 0.001, H * 0.55], [x, hd + 0.001, H * 0.9]]);
  };

  /* ---------- fans ---------- */
  const FANS = {
    classic: { blades: 5, motor: BRASS, blade: '#8a6a4a', light: true, drop: 0.16, tip: 1, iron: true },
    black: { blades: 5, motor: BLACK, blade: '#38342f', light: true, drop: 0.16, tip: 1, iron: true },
    modern: { blades: 3, motor: BLACK, blade: OAK, light: false, drop: 0.24, tip: 0.55, iron: false },
    white: { blades: 3, motor: WHITE, blade: WHITE, light: false, drop: 0.18, tip: 0.45, iron: false },
    hugger: { blades: 4, motor: WHITE, blade: '#d9d3c6', light: true, drop: 0, tip: 1, iron: true },
    palm: { blades: 5, motor: '#6b543c', blade: '#b99262', light: true, drop: 0.2, tip: 1.3, iron: true, leaf: true },
    paddle: { blades: 6, motor: CHROME, blade: OAK, light: false, drop: 0.28, tip: 0.85, iron: true },
  };
  const fan = (k) => {
    const T = tools(k), o = FANS[(k.el.unit || {}).fan] || FANS.classic, R = Math.min(k.hw, k.hd), top = k.base > 0 ? Math.max(0.34, k.tall - k.base) : k.tall;
    const z = top - 0.13 - o.drop;
    canopy(T, 0, 0, top, o.motor);
    if (o.drop > 0.01) { T.tube([[0, 0, z + 0.08], [0, 0, top - 0.04]], 0.013, o.motor, { steps: 2 }); ball(T, 0, 0, top - 0.05, 0.024, o.motor); }
    turn(T, 0, 0, [[0.05, z - 0.02], [0.105, z], [0.125, z + 0.025], [0.125, z + 0.06], [0.1, z + 0.085], [0.04, z + 0.1], [0.026, z + 0.125]], o.motor, { inkRows: [1, 2, 3, 4], sides: 36 });
    for (let i = 0; i < o.blades; i++) {
      const a = (i / o.blades) * TAU + 0.35, c = Math.cos(a), s = Math.sin(a), from = o.iron ? 0.2 : 0.09;
      const at = (r, side, up) => [c * r - s * side, s * r + c * side, z + 0.028 + up];
      if (o.iron) { // the bracket that carries the blade
        for (const e of [-1, 1]) T.tube([at(0.11, e * 0.018, 0.004), at(0.17, e * 0.03, 0), at(0.24, e * 0.036, -0.002)], 0.006, o.motor, { steps: 8, sides: 6 });
      }
      const n = 14, span = R - from, edge = (t) => (o.leaf ? Math.sin(Math.PI * Math.min(0.97, 0.06 + t * 0.9)) * 0.1 : (0.05 + 0.025 * Math.sin(t * Math.PI * 0.75)) * (1 + (o.tip - 1) * t)) * (t > 0.93 ? Math.sqrt(Math.max(0.05, 1 - ((t - 0.93) / 0.07) ** 2)) : 1) * Math.min(1, R / 0.6);
      const ringAt = (t) => {
        const r = from + span * t, half = Math.max(0.008, edge(t)), tilt = 0.18;
        return [at(r, -half, half * tilt + 0.004), at(r, 0, 0.007), at(r, half, -half * tilt + 0.004), at(r, half, -half * tilt - 0.004), at(r, 0, -0.005), at(r, -half, half * tilt - 0.004)];
      };
      const rows = Array.from({ length: n + 1 }, (_, j) => ringAt(j / n));
      T.skin(rows, o.blade, { mat: o.leaf ? 'weave' : 'grain', inkCols: [0, 2], inkRows: [0, n] });
      if (o.leaf) { T.path(rows.map((r) => [r[4][0], r[4][1], r[4][2] - 0.001])); for (let j = 2; j < n; j += 2) for (const e of [3, 5]) T.path([[rows[j - 1][4][0], rows[j - 1][4][1], rows[j - 1][4][2] - 0.001], rows[j + 1][e]]); }
    }
    if (o.light) {
      turn(T, 0, 0, [[0.085, z - 0.035], [0.095, z - 0.02], [0.05, z - 0.018]], o.motor, { inkRows: [0, 1] });
      T.lathe([[0.01, z - 0.1], [0.055, z - 0.092], [0.085, z - 0.066], [0.09, z - 0.032]], '#f9f5ea', { sides: 32, mat: 'gloss', caps: false });
      T.path([[0.05, 0.04, z - 0.05], [0.055, 0.045, z - 0.2]]); ball(T, 0.055, 0.045, z - 0.21, 0.009, o.motor);
    } else turn(T, 0, 0, [[0.01, z - 0.045], [0.04, z - 0.035], [0.052, z - 0.018]], o.motor);
  };

  /* ---------- the small devices ---------- */
  const smoke = (k) => {
    const T = tools(k), r = Math.min(0.075, k.hw, k.hd), z = flush(k, 0.045);
    turn(T, 0, 0, [[r * 0.3, z], [r * 0.66, z + 0.003], [r * 0.74, z + 0.012], [r * 0.7, z + 0.018], [r * 0.96, z + 0.022], [r, z + 0.03], [r, z + 0.045]], '#f3f1ea', { inkRows: [1, 3, 4, 6], sides: 36 });
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; T.path([[Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, z + 0.017], [Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93, z + 0.0205]]); } // the slots the air gets in by
    turn(T, -r * 0.2, 0, [[r * 0.14, z - 0.004], [r * 0.19, z + 0.001]], '#dedbd2');
    ball(T, r * 0.36, r * 0.12, z + 0.001, 0.005, '#c9473a');
  };
  const carbon = (k) => {
    const { box } = k, T = tools(k), a = Math.min(0.065, k.hw, k.hd), z = flush(k, 0.04);
    T.stack([[z, a * 0.86, -a * 0.86, a * 0.86, 0.025], [z + 0.008, a, -a, a, 0.03], [z + 0.04, a, -a, a, 0.03]], '#f3f1ea', { inkRows: [0, 1, 2] });
    for (let i = 0; i < 5; i++) { const y = -a * 0.66 + i * a * 0.14; T.path([[-a * 0.55, y, z - 0.001], [a * 0.55, y, z - 0.001]]); }
    box(-a * 0.42, a * 0.16, a * 0.84, a * 0.34, z - 0.002, z, '#8fa79a');
    turn(T, -a * 0.5, a * 0.68, [[0.009, z - 0.003], [0.009, z]], '#cfccc3');
    ball(T, a * 0.5, a * 0.68, z, 0.005, '#4f9a5f');
  };
  const doorbell = (k) => {
    const T = tools(k), { hd } = k, z = k.el.lift > 0 ? 0 : 1.15, f = -hd + 0.028;
    const slab = (hx, y0, y1, lo, hi, c) => T.stack([[lo, hx * 0.7, y0, y1, hx], [lo + 0.008, hx * 0.93, y0, y1, hx], [lo + 0.022, hx, y0, y1, hx], [hi - 0.022, hx, y0, y1, hx], [hi - 0.008, hx * 0.93, y0, y1, hx], [hi, hx * 0.7, y0, y1, hx]], c, { inkRows: [0, 5] });
    slab(0.033, -hd, -hd + 0.01, z - 0.006, z + 0.166, CHROME);
    slab(0.027, -hd + 0.01, f, z, z + 0.16, BLACK);
    const disc = (cz, r, deep, c) => T.tube([[0, f - 0.002, cz], [0, f + deep, cz]], r, c, { steps: 2, sides: 22, dome: false });
    disc(z + 0.122, 0.017, 0.003, CHROME); disc(z + 0.122, 0.012, 0.005, '#4b5a68'); disc(z + 0.122, 0.005, 0.0065, BLACK);
    disc(z + 0.092, 0.004, 0.002, '#7a2f2f');
    disc(z + 0.042, 0.02, 0.003, '#7fc4f0'); disc(z + 0.042, 0.016, 0.005, CHROME);
  };
  const camera = (k) => {
    const T = tools(k), { hd } = k, z = k.el.lift > 0 ? 0 : 2.4;
    T.tube([[0, -hd, z + 0.06], [0, -hd + 0.016, z + 0.06]], 0.045, WHITE, { steps: 2, sides: 24, dome: false });
    T.tube([[0, -hd + 0.015, z + 0.06], [0, -hd + 0.055, z + 0.062], [0, -hd + 0.085, z + 0.048]], 0.012, WHITE, { steps: 10 });
    ball(T, 0, -hd + 0.09, z + 0.046, 0.022, CHROME);
    const a = [0, -hd + 0.055, z + 0.02], b = [0, -hd + 0.2, z - 0.015], at = (t) => a.map((v, i) => v + (b[i] - v) * t);
    T.tube([a, b], 0.04, WHITE, { steps: 4, sides: 24 });
    T.tube([at(0.95), at(1.1)], 0.043, WHITE, { steps: 2, sides: 24, dome: false });
    T.tube([at(1.07), at(1.105)], 0.033, BLACK, { steps: 2, sides: 24, dome: false });
    T.tube([at(1.1), at(1.13)], 0.015, '#4b5a68', { steps: 2, sides: 18 });
    T.tube([[0, at(0.25)[1], at(0.25)[2] + 0.043], [0, at(1.22)[1], at(1.22)[2] + 0.046]], 0.007, WHITE, { squash: 3, steps: 2 }); // the sun visor
    for (const [t, r] of [[0.06, 0.041], [0.95, 0.044], [1.108, 0.033]]) { const p = at(t); T.path(Array.from({ length: 25 }, (_, i) => [Math.cos((i / 24) * TAU) * r, p[1], p[2] + Math.sin((i / 24) * TAU) * r])); } // the seams and the lens ring
    for (let i = 0; i < 6; i++) { const n = (i / 6) * TAU, p = at(1.11); ball(T, Math.cos(n) * 0.024, p[1], p[2] + Math.sin(n) * 0.024, 0.0035, '#8a3b3b'); }
  };
  const skylight = (k) => {
    const T = tools(k), { hw, hd, w, h, box } = k, z = flush(k, 0.16), m = 0.075;
    const sides = (inner, lo, hi, c, wide) => { for (const [x, y, bw, bd] of [[-hw + inner, -hd + inner, w - 2 * inner, wide], [-hw + inner, hd - inner - wide, w - 2 * inner, wide], [-hw + inner, -hd + inner + wide, wide, h - 2 * inner - 2 * wide], [hw - inner - wide, -hd + inner + wide, wide, h - 2 * inner - 2 * wide]]) box(x, y, bw, bd, lo, hi, c); };
    sides(0, z, z + 0.035, WHITE, 0.045); // the trim at the ceiling
    sides(0.045, z + 0.02, z + 0.11, '#e9e6de', 0.02); // the shaft lining
    sides(0.01, z + 0.11, z + 0.15, '#7d8489', m); // the metal flashing and sash
    box(-hw + m, -hd + m, w - 2 * m, h - 2 * m, z + 0.125, z + 0.132, '#cfe4ec', { alpha: 0.4 });
    for (const s of [0, 0.1]) T.path([[-hw * 0.5 + s, -hd * 0.45, z + 0.134], [-hw * 0.1 + s, -hd * 0.75, z + 0.134]]); // light on the glass
    T.tube([[0, hd - m - 0.01, z + 0.105], [0, hd - m - 0.01, z + 0.07]], 0.009, CHROME, { steps: 2 });
    T.tube([[0, hd - m - 0.01, z + 0.072], [0.07, hd - m - 0.03, z + 0.062]], 0.006, CHROME, { steps: 4 });
    ball(T, 0.075, hd - m - 0.032, z + 0.06, 0.012, BLACK);
  };
  const floorHatch = (k) => {
    const T = tools(k), { hw, hd, w, h, box } = k, m = 0.055;
    for (const [x, y, bw, bd] of [[-hw, -hd, w, m], [-hw, hd - m, w, m], [-hw, -hd + m, m, h - 2 * m], [hw - m, -hd + m, m, h - 2 * m]]) box(x, y, bw, bd, 0, 0.022, '#a8835a');
    const n = Math.max(3, Math.round((w - 2 * m) / 0.13)), bw = (w - 2 * m - 0.01) / n;
    for (let i = 0; i < n; i++) box(-hw + m + 0.005 + i * bw + 0.0015, -hd + m + 0.005, bw - 0.003, h - 2 * m - 0.01, 0, 0.018, OAK);
    for (const x of [-hw * 0.45, hw * 0.45]) { // strap hinges
      box(x - 0.022, -hd + 0.01, 0.044, 0.19, 0.022, 0.026, BLACK);
      T.tube([[x - 0.035, -hd + m, 0.028], [x + 0.035, -hd + m, 0.028]], 0.009, BLACK, { steps: 2 });
    }
    turn(T, 0, hd * 0.52, [[0.058, 0.018], [0.058, 0.023], [0.044, 0.024]], BRASS, { inkRows: [0, 1] });
    T.path([...ring(0, hd * 0.52, 0.036, 0.036, 0.026), [0.036, hd * 0.52, 0.026]]);
    T.tube([...ring(0, hd * 0.52 + 0.004, 0.032, 0.026, 0.029, 14), [0.032, hd * 0.52 + 0.004, 0.029]], 0.005, BRASS, { steps: 30, sides: 8, dome: false });
  };
  const lift = (k) => {
    const T = tools(k), { hw, hd, w, h, box } = k, H = k.el.tall > 0 ? k.el.tall : Math.max(2.4, k.tall), door = Math.min(w - 0.34, 1.0), dh = Math.min(2.1, H - 0.28);
    const post = 0.07, steel = '#9aa0a5';
    box(-hw, -hd, w, h, 0, 0.04, '#6f7478'); // the pit plate
    for (const x of [-hw, hw - post]) for (const y of [-hd, hd - post]) box(x, y, post, post, 0.04, H, BLACK); // the steel frame
    for (const z of [dh + 0.04, H - 0.05]) { box(-hw, -hd, w, 0.05, z, z + 0.05, BLACK); box(-hw, hd - 0.05, w, 0.05, z, z + 0.05, BLACK); for (const x of [-hw, hw - 0.05]) box(x, -hd, 0.05, h, z, z + 0.05, BLACK); }
    for (const x of [-hw + 0.02, hw - 0.03]) box(x, -hd + post, 0.01, h - 2 * post, 0.06, H - 0.06, '#cfe2e6', { alpha: 0.25 });
    box(-hw + post, -hd + 0.02, w - 2 * post, 0.01, 0.06, H - 0.06, '#cfe2e6', { alpha: 0.25 });
    box(-hw + 0.09, -hd + 0.09, w - 0.18, h - 0.2, 0.04, 0.09, STONE); // the car floor
    T.tube([[-hw + 0.14, -hd + 0.12, 0.95], [hw - 0.14, -hd + 0.12, 0.95]], 0.018, CHROME, { steps: 2 }); // the rail inside
    for (const x of [-hw + 0.1, hw - 0.14]) box(x, -hd + 0.05, 0.04, 0.03, 0.05, H - 0.1, steel); // the guides
    const f = hd - 0.035;
    for (const x of [-hw + post, door / 2 + 0.03]) box(x, f - 0.015, (w - door) / 2 - post - 0.03, 0.03, 0.04, dh, '#d9d6ce'); // the returns beside the doors
    for (const x of [-door / 2 - 0.03, door / 2]) box(x, f - 0.02, 0.03, 0.045, 0.04, dh, steel); // the jambs
    for (const x of [-door / 2, 0.003]) {
      box(x, f - 0.012, door / 2 - 0.003, 0.022, 0.05, dh - 0.02, '#c3c7ca');
      for (const u of [0.04, door / 2 - 0.043]) T.path([[x + u, f + 0.011, 0.12], [x + u, f + 0.011, dh - 0.09]]);
    }
    box(-door / 2 - 0.03, f - 0.02, door + 0.06, 0.045, dh - 0.02, dh + 0.04, steel);
    box(-0.11, f + 0.026, 0.22, 0.004, dh + 0.07, dh + 0.15, BLACK); // the floor indicator
    T.path([[-0.012, f + 0.031, dh + 0.095], [0, f + 0.031, dh + 0.13], [0.012, f + 0.031, dh + 0.095], [-0.012, f + 0.031, dh + 0.095]]);
    const cx = hw - (w - door) / 4 - 0.02;
    box(cx - 0.04, f + 0.015, 0.08, 0.008, 0.95, 1.2, CHROME); // the call buttons
    for (const z of [1.03, 1.12]) T.tube([[cx, f + 0.022, z], [cx, f + 0.03, z]], 0.018, WHITE, { steps: 2, sides: 18, dome: false });
  };

  const DRAW = {
    domependant: dome(BLACK, BRASS), brasspendant: dome(BRASS, BRASS), pendant: dome('#e9e6df', BRASS),
    pdblack: dome(BLACK, BRASS), pdbrass: dome(BRASS, BRASS), pdsage: dome('#7f8d74', BRASS), pdbrassdome: chaindome, pdschool: opalschool,
    pdopal: globe('opal'), pdglobe: globe('clear'), pdflute: globe('flute'), pdrattan: rattan, pdpleat: pleated, pdcyl: cylinder,
    chandelier, branchglobes, linearpendant: cage, pdlantern: lantern, pdbar: slimBar, pdglobebar: globeBar, pdshade: longShade,
    pdribdome: ribDome, pdpaper: paper, pdpetal: petals, chhalo: halo, chmobile: mobile, chbubbles: bubbles, chribbon: ribbon,
    fmbuilder: builder, fmdrum: drum, fmschool: schoolhouse, fmlinen: linenDrum, fmsputnik: sputnik, fmalabaster: alabaster, fmcrystal: crystal, fmcage: cageFlush,
    scbell: bellSconce, scglobe: globeSconce, scupdown: updown, scplaster: plasterSconce, vanitybar: vanityBar,
    lamp: floorLamp, tablelamp: tableLamp, sconce, jointlamp: jointLamp, streetlamp: lampPost, branchlight: branches,
    ceilinglight: flushLight, recessed: downlight, tube: tubeLight, panellight: panelLight, track: trackLight, underlight: underStrip,
    ceilingfan: fan, smoke, codetector: carbon, doorbell, camera, skylight, hatch: floorHatch, lift,
  };

  /* Just the cover plate on the ceiling, `r` across its half. */
  const cover = (b3kit, top, c, r) => canopy(tools(b3kit), 0, 0, top, c, r);

  const Lamps = { DRAW, FANS, fixing, cover, setCanopy, count };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lamps;
  else root.Lamps = Lamps;
})(this);
