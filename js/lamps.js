/* Light fittings, fans and the small devices fixed to walls and ceilings, drawn as the shapes they really are:
   shades with an inside and a rim, turned stems, glass, canopies and the little parts that give each one away. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const crafted = () => (node ? require('./crafted.js') : root.Crafted); // loaded after this file in the page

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
  const canopy = (T, x, y, top, c) => turn(T, x, y, [[0.012, top - 0.045], [0.04, top - 0.035], [0.062, top - 0.014], [0.062, top]], c);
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
    pdblack: dome(BLACK, BRASS), pdbrass: dome(BRASS, BRASS), pdsage: dome('#7f8d74', BRASS),
    pdopal: globe('opal'), pdglobe: globe('clear'), pdflute: globe('flute'), pdrattan: rattan, pdpleat: pleated, pdcyl: cylinder,
    lamp: floorLamp, tablelamp: tableLamp, sconce, jointlamp: jointLamp, streetlamp: lampPost, branchlight: branches,
    ceilinglight: flushLight, recessed: downlight, tube: tubeLight, panellight: panelLight, track: trackLight, underlight: underStrip,
    ceilingfan: fan, smoke, codetector: carbon, doorbell, camera, skylight, hatch: floorHatch, lift,
  };

  const Lamps = { DRAW, FANS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lamps;
  else root.Lamps = Lamps;
})(this);
