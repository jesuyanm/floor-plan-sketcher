/* Dining sets drawn to match particular ones piece for piece: the same tables, chairs, colours, table settings
   and places. An item carries one as el.look. Sizes are metres, measured from the sets they copy; with the
   chairs pulled out every chair stands where it did there. Axes: x across, y deep, the top of the plan is -y. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const node = typeof module !== 'undefined' && module.exports;

  /* size: the whole set with its chairs pulled out. table: the top. chair: width and depth.
     sides: where each chair's middle is along its side. out: how far its middle is from the middle of the table.
     under: how far a pushed-in chair goes beneath the edge. */
  const LOOKS = {
    oak6: { size: [3.241, 2.447], table: [2.07, 1.11], chair: [0.63, 0.57], sides: { top: [-0.48, 0.39], bottom: [-0.48, 0.39], left: [0], right: [0] }, out: [1.34, 0.945], under: 0.52 },
    oval6: { size: [1.71, 2.666], table: [0.94, 1.86], chair: [0.6, 0.6], sides: { top: [-0.02], bottom: [-0.02], left: [-0.375, 0.435], right: [-0.375, 0.435] }, out: [0.545, 1.03], under: 0.52 },
    white6: { size: [1.844, 2.795], table: [0.96, 1.92], chair: [0.49, 0.64], sides: { top: [0], bottom: [0], left: [-0.45, 0.41], right: [-0.45, 0.41] }, out: [0.585, 1.065], under: 0.52 },
    slab6: { size: [1.975, 1.525], table: [1.97, 0.93], chair: [0.55, 0.53], sides: { top: [-0.55, 0.03, 0.61], bottom: [-0.55, 0.03, 0.61], left: [], right: [] }, out: [0.9, 0.5], under: 0.48 },
    glass6: { size: [2.39, 1.7], table: [1.64, 1.12], chair: [0.45, 0.51], sides: { top: [-0.32, 0.31], bottom: [-0.32, 0.31], left: [0.03], right: [0.03] }, out: [0.94, 0.59], under: 0.55 },
    bistro2: { size: [2.381, 0.898], table: [0.89, 0.89], chair: [0.6, 0.67], sides: { top: [], bottom: [], left: [0.03], right: [0.03] }, out: [0.855, 0.6], under: 0.38, round: true },
  };

  /* How big the chairs are beside the ones copied. */
  const scale = (el) => (el.chairW > 0 ? el.chairW / LOOKS[el.look].chair[0] : 1);
  const topOf = (el) => {
    const L = LOOKS[el.look], k = scale(el);
    const w = Math.max(0.4, el.w - (L.size[0] - L.table[0]) * k), d = Math.max(0.4, el.h - (L.size[1] - L.table[1]) * k);
    return L.round ? { w: Math.min(w, d), d: Math.min(w, d) } : { w, d };
  };

  /* Where each chair goes: { x, y, turn }. A side asked for another number of chairs has them spread along it. */
  function places(el) {
    const L = LOOKS[el.look], k = scale(el), top = topOf(el), asked = el.seating || {};
    const out = el.open > 0 ? Math.min(100, el.open) / 100 : 0, list = [];
    if (el.noChairs) return list;
    for (const [side, turn] of [['top', 0], ['bottom', Math.PI], ['left', -Math.PI / 2], ['right', Math.PI / 2]]) {
      const along = side === 'top' || side === 'bottom', len = along ? top.w : top.d, usual = L.sides[side];
      const long = along ? 0 : 1, wide = L.chair[0] * k, deep = L.chair[1] * k;
      const count = Number.isInteger(asked[side]) && asked[side] >= 0 ? Math.min(asked[side], Math.max(usual.length, Math.floor(len / (wide * 0.9)))) : usual.length;
      const stretch = len / L.table[along ? 0 : 1];
      const at = count === usual.length ? usual.map((v) => v * stretch) : Array.from({ length: count }, (_, i) => -len / 2 + (len / count) * (i + 0.5));
      const half = (along ? top.d : top.w) / 2;
      const pulled = half + (L.out[long === 0 ? 1 : 0] - L.table[long === 0 ? 1 : 0] / 2) * k, tucked = Math.min(pulled, half + deep * (0.5 - L.under) - (L.round ? 0 : 0.02));
      const r = tucked + (pulled - tucked) * out;
      for (const a of at) list.push({ x: side === 'left' ? -r : side === 'right' ? r : a, y: side === 'top' ? -r : side === 'bottom' ? r : a, turn, side });
    }
    return list;
  }

  /* ---------- 3D ---------- */
  function draw3d(kit) {
    const { el, world, normal, b3 } = kit;
    const Crafted = node ? require('./crafted.js') : root.Crafted;
    const L = LOOKS[el.look], k = scale(el), top = topOf(el), hx = top.w / 2, hy = top.d / 2;
    const T = Crafted.tools({ b3, world, normal });
    const arc = (cx, cy, rx, ry, from, to, z, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z]; });
    /* A rounded rectangle at height z. */
    const rounded = (cx, cy, w, d, r, z, n = 6) => {
      const out = [], q = Math.max(0.002, Math.min(r, w / 2 - 0.001, d / 2 - 0.001));
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], c) => {
        for (let i = 0; i <= n; i++) { const a = (c + i / n) * (Math.PI / 2); out.push([cx + sx * (w / 2 - q) + Math.cos(a) * q, cy + sy * (d / 2 - q) + Math.sin(a) * q, z]); }
      });
      return out;
    };
    /* A slab with eased edges. */
    const slab = (t, cx, cy, w, d, r, z0, z1, c, { mat = 'grain', ease = 0.008, ink = true } = {}) => {
      const e = Math.min(ease, (z1 - z0) / 3);
      t.skin([rounded(cx, cy, w - 2 * e, d - 2 * e, r, z0), rounded(cx, cy, w, d, r, z0 + e), rounded(cx, cy, w, d, r, z1 - e), rounded(cx, cy, w - 2 * e, d - 2 * e, r, z1)],
        c, { mat, inkRows: ink ? [1, 2] : [] });
    };
    const WHITE = '#efece5', GLASS = '#dfe6e4';

    /* A plate, a wine glass, a vase with a sprig, a bowl of fruit. */
    const plate = (x, y, z, r, c = WHITE) => T.lathe([[r * 0.55, z], [r * 0.7, z + 0.006], [r, z + 0.014], [r * 0.96, z + 0.016], [r * 0.66, z + 0.009], [0.002, z + 0.008]], c, { cx: x, cy: y, mat: 'gloss', sides: 32, inkRows: [2] });
    const glass = (x, y, z) => T.lathe([[0.032, z], [0.03, z + 0.004], [0.005, z + 0.01], [0.004, z + 0.075], [0.022, z + 0.092], [0.034, z + 0.125], [0.03, z + 0.165]], GLASS, { cx: x, cy: y, mat: 'gloss', sides: 16, inkRows: [6], caps: false });
    const vase = (x, y, z) => {
      T.lathe([[0.022, z], [0.04, z + 0.03], [0.042, z + 0.06], [0.014, z + 0.115], [0.013, z + 0.14], [0.02, z + 0.15]], WHITE, { cx: x, cy: y, mat: 'gloss', sides: 20, inkRows: [0, 5] });
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + x * 9, end = [x + Math.cos(a) * 0.05, y + Math.sin(a) * 0.05, z + 0.25 + (i % 2) * 0.04];
        T.tube([[x, y, z + 0.14], [(x + end[0]) / 2, (y + end[1]) / 2, z + 0.21], end], 0.0025, '#5d6b45', { sides: 5, steps: 6, dome: false });
        for (let j = 0; j < 3; j++) T.cushion([end[0] + Math.cos(a + j * 2.1) * 0.016, end[1] + Math.sin(a + j * 2.1) * 0.016, end[2] - j * 0.012], [0.018, 0.009, 0.006], '#7d8f5c', { turn: a + j * 2.1, seam: false, around: 8, rings: 4 });
      }
    };
    const fruit = (x, y, z) => {
      T.lathe([[0.05, z], [0.052, z + 0.012], [0.015, z + 0.02], [0.015, z + 0.045], [0.12, z + 0.075], [0.145, z + 0.1], [0.138, z + 0.102], [0.11, z + 0.082], [0.002, z + 0.07]], '#d9d2c4', { cx: x, cy: y, mat: 'gloss', sides: 28, inkRows: [0, 5] });
      for (const [dx, dy, dz, r, c] of [[0.045, 0.02, 0.115, 0.045, '#9ccb3b'], [-0.05, -0.02, 0.11, 0.042, '#e0b089'], [0.0, -0.055, 0.108, 0.038, '#d99a6c'], [-0.01, 0.055, 0.108, 0.04, '#e6c9a0'], [0.0, 0.0, 0.145, 0.036, '#c98b5e']]) {
        T.cushion([x + dx, y + dy, z + dz], [r, r, r * 0.92], c, { boxy: 1, edge: 1, seam: false, around: 14, rings: 8 });
        T.tube([[x + dx, y + dy, z + dz + r * 0.85], [x + dx + 0.006, y + dy, z + dz + r + 0.018]], 0.0022, '#6b4a30', { sides: 5, steps: 2 });
      }
    };
    /* A setting at each usual place round a long top running along y. */
    const setting = (z, plateR) => {
      const dx = hx - plateR - 0.04, spots = [[-dx, -hy * 0.42], [-dx, hy * 0.42], [dx, -hy * 0.42], [dx, hy * 0.42], [0, -hy + plateR + 0.04], [0, hy - plateR - 0.04]];
      spots.forEach(([x, y]) => {
        plate(x, y, z, plateR);
        const inX = Math.abs(x) > 0.05 ? -Math.sign(x) : 1, inY = Math.abs(x) > 0.05 ? 0 : -Math.sign(y);
        glass(x + inX * (inY ? plateR + 0.03 : plateR * 0.6), y + (inY ? inY * plateR * 0.6 : -Math.sign(y || 1) * (plateR + 0.02)), z);
      });
      fruit(0, 0, z);
      vase(-0.03, -hy * 0.4, z);
      vase(-0.03, hy * 0.42, z);
    };

    /* ----- the tables ----- */
    const TABLES = {
      oak6() {
        const c = '#ae906d', z = 0.775;
        slab(T, 0, 0, top.w, top.d, 0.1, z - 0.03, z, c);
        T.path(rounded(0, 0, top.w - 0.07, top.d - 0.07, 0.07, z + 0.001).concat([rounded(0, 0, top.w - 0.07, top.d - 0.07, 0.07, z + 0.001)[0]]));
        for (const s of [-1, 1]) {
          slab(T, 0, s * (hy - 0.09), top.w - 0.24, 0.025, 0.004, z - 0.1, z - 0.03, '#a68866');
          slab(T, s * (hx - 0.09), 0, 0.025, top.d - 0.24, 0.004, z - 0.1, z - 0.03, '#a68866');
          for (const t of [-1, 1]) {
            const x = s * (hx - 0.1), y = t * (hy - 0.1);
            T.skin([rounded(x, y, 0.062, 0.062, 0.012, 0), rounded(x, y, 0.085, 0.085, 0.014, 0.45), rounded(x, y, 0.09, 0.09, 0.014, z - 0.03)], '#a98a66', { mat: 'grain', inkRows: [0, 2], inkCols: [3, 10, 17, 24] });
          }
        }
      },
      oval6() {
        const c = '#a98251', deep = '#94703f', z = 0.775;
        slab(T, 0, 0, top.w, top.d, 0.09, z - 0.035, z, c);
        slab(T, 0, 0, top.w - 0.05, top.d - 0.05, 0.075, z - 0.055, z - 0.035, deep);
        slab(T, 0, 0, top.w - 0.13, top.d - 0.13, 0.04, z - 0.125, z - 0.055, c);
        for (const s of [-1, 1]) for (const t of [-1, 1]) {
          const x = s * (hx - 0.11), y = t * (hy - 0.11);
          slab(T, x, y, 0.095, 0.095, 0.012, z - 0.14, z - 0.055, c);
          // a turned and fluted leg: collar, long fluted shaft, ankle and foot
          T.lathe([[0.02, 0], [0.032, 0.025], [0.022, 0.06], [0.03, 0.085], [0.024, 0.11], [0.033, 0.3], [0.045, z - 0.24], [0.052, z - 0.2], [0.036, z - 0.175], [0.048, z - 0.14]],
            c, { cx: x, cy: y, mat: 'grain', sides: 24, inkRows: [0, 3, 7, 9] });
          for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; T.path([[x + Math.cos(a) * 0.027, y + Math.sin(a) * 0.027, 0.13], [x + Math.cos(a) * 0.044, y + Math.sin(a) * 0.044, z - 0.25]]); }
        }
        setting(z, 0.135);
      },
      white6() {
        const c = '#a57f4f', deep = '#97744a', z = 0.79;
        slab(T, 0, 0, top.w, top.d, 0.06, z - 0.03, z, c);
        slab(T, 0, 0, top.w - 0.04, top.d - 0.04, 0.045, z - 0.05, z - 0.03, deep);
        slab(T, 0, 0, top.w - 0.12, top.d - 0.12, 0.02, z - 0.13, z - 0.05, c);
        for (const s of [-1, 1]) { // the lines where the end leaves fold in, and the inlay along the sides
          T.line([-hx + 0.012, s * (hy - 0.34), z + 0.001], [hx - 0.012, s * (hy - 0.34), z + 0.001]);
          T.line([s * (hx - 0.07), -hy + 0.36, z + 0.001], [s * (hx - 0.07), hy - 0.36, z + 0.001]);
          for (const t of [-1, 1]) {
            const x = s * (hx - 0.09), y = t * (hy - 0.3);
            T.skin([rounded(x, y, 0.06, 0.06, 0.008, 0), rounded(x, y, 0.072, 0.072, 0.008, 0.5), rounded(x, y, 0.085, 0.085, 0.01, z - 0.13)], '#ab8c65', { mat: 'grain', inkRows: [0, 2], inkCols: [3, 10, 17, 24] });
          }
        }
        setting(z, 0.14);
      },
      slab6() {
        const z = 0.77, wave = (t, seed) => Math.sin(t * 3.1 + seed) * 0.016 + Math.sin(t * 8.3 + seed * 2) * 0.009 + Math.sin(t * 17 + seed) * 0.004;
        // a slab with the tree's own edge down both long sides
        const edge = (inset, at) => {
          const n = 26, pts = [];
          for (let i = 0; i <= n; i++) { const t = i / n; pts.push([-hx + inset + (top.w - 2 * inset) * t, -hy + inset - wave(t * 4, 1) * 1.6, at]); }
          for (let i = 0; i <= n; i++) { const t = 1 - i / n; pts.push([-hx + inset + (top.w - 2 * inset) * t, hy - inset + wave(t * 4, 4) * 1.6, at]); }
          return pts;
        };
        T.skin([edge(0.045, z - 0.065), edge(0.012, z - 0.045), edge(0, z - 0.012), edge(0.012, z)], '#ac957a', { mat: 'grain', inkRows: [1, 2, 3] });
        for (let i = 0; i < 13; i++) { // the grain and the knots
          const y0 = -hy + 0.09 + (i * (top.d - 0.18)) / 12, from = -hx + 0.1 + ((i * 37) % 11) * 0.06, long = 0.35 + ((i * 53) % 7) * 0.13;
          if (i % 3 === 0) continue;
          T.path(Array.from({ length: 9 }, (_, j) => [Math.min(hx - 0.08, from + (long * j) / 8), y0 + wave(j / 3, i) * 0.8, z + 0.001]));
        }
        for (const [x, y, r] of [[-0.55, 0.14, 0.045], [0.45, -0.2, 0.035], [0.68, 0.17, 0.05], [-0.2, -0.27, 0.025]]) {
          T.lathe([[r, z], [r * 0.9, z + 0.0015], [0.002, z + 0.002]], '#8c735a', { cx: (x * top.w) / 1.97, cy: y, sx: 1.7, sy: 0.8, sides: 14, inkRows: [] });
        }
        // the long block it stands on
        slab(T, 0, 0, top.w * 0.6, 0.42, 0.02, 0, z - 0.065, '#a8917a', { ease: 0.012 });
        for (const x of [-0.3, 0.02, 0.33]) for (const s of [-1, 1]) T.line([(x * top.w) / 1.97, s * 0.211, 0.03], [((x + 0.015) * top.w) / 1.97, s * 0.211, z - 0.09]);
        // a tray, two little cups and a round vase of dried twigs
        slab(T, -0.12, 0.02, 0.5, 0.24, 0.11, z, z + 0.018, '#cfc7ba', { mat: 'stone' });
        for (const [x, y] of [[-0.27, 0.0], [-0.13, 0.04]]) T.lathe([[0.022, z + 0.018], [0.008, z + 0.035], [0.008, z + 0.06], [0.038, z + 0.105], [0.034, z + 0.108], [0.004, z + 0.075]], WHITE, { cx: x, cy: y, mat: 'gloss', sides: 18, inkRows: [3] });
        T.lathe([[0.04, z + 0.018], [0.075, z + 0.06], [0.078, z + 0.1], [0.055, z + 0.15], [0.022, z + 0.17], [0.026, z + 0.19]], '#d8d1c5', { cx: 0.1, cy: -0.02, mat: 'stone', sides: 24, inkRows: [0, 5] });
        for (let i = 0; i < 26; i++) {
          const a = i * 2.39, far = 0.05 + ((i * 29) % 13) * 0.011, high = 0.3 + ((i * 17) % 11) * 0.022;
          const mid = [0.1 + Math.cos(a) * far * 0.35, -0.02 + Math.sin(a) * far * 0.35, z + high * 0.75];
          const end = [0.1 + Math.cos(a) * far, -0.02 + Math.sin(a) * far, z + high];
          T.tube([[0.1, -0.02, z + 0.18], mid, end], 0.0022, i % 3 ? '#4a3b2a' : '#7a6344', { sides: 4, steps: 6, dome: false });
          for (let j = 0; j < 3; j++) T.cushion([end[0] + Math.cos(a + j * 2) * 0.018, end[1] + Math.sin(a + j * 2) * 0.018, end[2] - j * 0.028], [0.011, 0.007, 0.009], j % 2 ? '#8a7150' : '#564430', { turn: a + j, seam: false, around: 6, rings: 4 });
        }
      },
      glass6() {
        const z = 0.79, c = '#c2b9ab', sx = top.w / 1.64;
        // the foot, and the two curved blades that rise out of it and fan to the ends of the top
        slab(T, 0, 0, 0.88 * sx, 0.42, 0.03, 0, 0.045, c, { mat: 'stone' });
        for (const s of [-1, 1]) {
          const n = 14, ring = (i) => {
            const t = i / n, x = s * (0.3 - 0.36 * Math.sin(t * Math.PI * 0.55) + 0.66 * t * t * t) * sx, zz = 0.045 + (z - 0.075) * t, half = 0.17 - 0.05 * Math.sin(t * Math.PI), thick = 0.05 - 0.02 * t;
            return [[x - thick, -half, zz], [x + thick, -half, zz], [x + thick, half, zz], [x - thick, half, zz]];
          };
          T.skin(Array.from({ length: n + 1 }, (_, i) => ring(i)), c, { mat: 'stone', inkRows: [0, n], inkCols: [0, 1, 2, 3] });
          slab(T, s * 0.6 * sx, 0, 0.24 * sx, 0.3, 0.02, z - 0.03, z - 0.014, '#b9bcb9', { mat: 'metal' });
        }
        slab(T, 0, 0, top.w, top.d, 0.012, z - 0.014, z, '#cac2b6', { mat: 'gloss', ease: 0.004 });
        for (const s of [-1, 1]) { // the two clear panes let into the top
          const x = s * 0.5 * sx, w = 0.19, d = 0.34;
          slab(T, x, 0, w, d, 0.004, z, z + 0.0015, '#e9ecea', { mat: 'gloss', ease: 0.0004 });
          for (let i = 0; i < 5; i++) T.line([x - w / 2 + 0.02, -d / 2 + 0.05 + i * 0.05, z + 0.002], [x + w / 2 - 0.02, -d / 2 + 0.085 + i * 0.05, z + 0.002]);
        }
      },
      bistro2() {
        const z = 0.745, r = hx;
        T.lathe([[r - 0.02, z - 0.04], [r, z - 0.028], [r, z - 0.01], [r - 0.012, z], [0.002, z]], '#d9cfc1', { mat: 'veined', sides: 56, inkRows: [0, 1, 3] });
        for (const [cx, cy, a, long] of [[-0.14, -0.1, 0.5, 0.26], [0.1, 0.12, 0.35, 0.3], [0.02, -0.24, 0.9, 0.16]]) { // veins in the marble
          T.path(Array.from({ length: 10 }, (_, i) => [cx + Math.cos(a) * long * (i / 9 - 0.5) + Math.sin(i * 0.7) * 0.01, cy + Math.sin(a) * long * (i / 9 - 0.5) + Math.cos(i * 0.8) * 0.01, z + 0.001]));
        }
        T.lathe([[0.2, 0], [0.215, 0.012], [0.21, 0.022], [0.17, 0.032], [0.05, 0.038]], '#c9b291', { mat: 'metal', sides: 44, inkRows: [1, 3] });
        for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; T.path([[Math.cos(a) * 0.172, Math.sin(a) * 0.172, 0.033], [Math.cos(a) * 0.207, Math.sin(a) * 0.207, 0.024]]); }
        for (const x of [-0.038, 0.038]) T.lathe([[0.024, 0.035], [0.022, 0.06], [0.022, z - 0.07], [0.03, z - 0.04]], '#b89a74', { cx: x, mat: 'metal', sides: 20, inkRows: [0, 3] });
        T.lathe([[0.07, z - 0.055], [0.1, z - 0.04]], '#b89a74', { mat: 'metal', sides: 28, inkRows: [0] });
      },
    };

    /* ----- the chairs, about their own middle, the back toward -y ----- */
    const CHAIRS = {
      oak6(t) { // a low open armchair: one rail sweeping round from arm to arm
        const c = '#ccc4b9', pale = '#d9d3c8';
        for (const s of [-1, 1]) {
          t.tube([[s * 0.305, 0.265, 0], [s * 0.272, 0.215, 0.42], [s * 0.268, 0.19, 0.655]], (u) => 0.011 + 0.011 * Math.sin(Math.min(1, u * 1.5) * Math.PI / 2), c, { sides: 12 });
          t.tube([[s * 0.28, -0.275, 0], [s * 0.245, -0.22, 0.42], [s * 0.232, -0.225, 0.7]], (u) => 0.011 + 0.011 * Math.sin(Math.min(1, u * 1.5) * Math.PI / 2), c, { sides: 12 });
          // the deep side rail, drawn down to a point beside each leg
          const x = s * 0.262;
          t.skin([[[x - 0.011, -0.23, 0.335], [x + 0.011, -0.23, 0.335], [x + 0.011, 0.215, 0.345], [x - 0.011, 0.215, 0.345]], [[x - 0.011, -0.23, 0.39], [x + 0.011, -0.23, 0.39], [x + 0.011, 0.215, 0.4], [x - 0.011, 0.215, 0.4]]], c, { inkRows: [0, 1], inkCols: [0, 1, 2, 3], mat: 'grain' });
          for (const [y0, y1] of [[0.215, 0.08], [-0.23, -0.1]]) t.skin([[[x, y0, 0.2], [x + 0.008 * s, y0, 0.2], [x + 0.008 * s, y0, 0.2], [x, y0, 0.2]], [[x, y0, 0.342], [x + 0.008 * s, y0, 0.342], [x + 0.008 * s, y1, 0.342], [x, y1, 0.342]]], c, { inkRows: [0, 1], inkCols: [0, 3], mat: 'grain' });
          // the flat armrest
          t.wall([[s * 0.272, 0.245, 0], [s * 0.285, 0.06, 0], [s * 0.28, -0.12, 0]], (u) => ({ z0: 0.648 + 0.04 * u * u, z1: 0.674 + 0.045 * u * u, thick: 0.048 }), c, { mat: 'grain', steps: 16, soft: 0.4 });
        }
        const back = [[0.28, -0.12, 0], [0.245, -0.21, 0], [0.15, -0.258, 0], [0, -0.275, 0], [-0.15, -0.258, 0], [-0.245, -0.21, 0], [-0.28, -0.12, 0]];
        t.wall(back, (u) => ({ z0: 0.688 - 0.012 * Math.sin(u * Math.PI), z1: 0.718 + 0.042 * Math.sin(u * Math.PI), thick: 0.026 }), c, { mat: 'grain', steps: 30, soft: 0.45, ends: false });
        for (const [y, z] of [[0.215, 0.375], [-0.22, 0.365]]) t.tube([[-0.262, y, z], [0.262, y, z]], 0.016, c, { sides: 10, steps: 2 });
        t.cushion([0, 0.005, 0.435], [0.252, 0.235, 0.038], pale, { boxy: 0.22, edge: 0.45, mat: 'plain', around: 40 });
        t.cushion([0, 0.01, 0.405], [0.245, 0.228, 0.016], '#c6bfb3', { boxy: 0.2, edge: 0.4, mat: 'plain', around: 32, rings: 8 });
      },
      oval6(t) { // a carved side chair with an oval padded back
        const wood = '#a98251', deep = '#92703f', cream = '#ebe6dc';
        const front = arc(0, 0.04, 0.27, 0.235, 0, Math.PI, 0, 18), seat = [[-0.215, -0.22, 0], ...front.slice().reverse(), [0.215, -0.22, 0]];
        t.wall([...seat, seat[0]], () => ({ z0: 0.39, z1: 0.455, thick: 0.035 }), wood, { mat: 'grain', steps: 56, soft: 0.45, ends: false });
        t.cushion([0, 0.012, 0.47], [0.255, 0.243, 0.042], cream, { boxy: 0.55, edge: 0.55, mat: 'plain', around: 44, shape: (x, y, z) => [x * (1 + 0.06 * (y / 0.25)), y, z] });
        for (let i = 0; i <= 10; i++) { const a = 0.15 + (i / 10) * (Math.PI - 0.3); t.cushion([Math.cos(a) * 0.285, 0.04 + Math.sin(a) * 0.25, 0.422], [0.011, 0.011, 0.011], deep, { boxy: 1, edge: 1, seam: false, around: 8, rings: 4 }); }
        // turned front legs with a block at the top, a knee, rings and a little foot
        for (const s of [-1, 1]) {
          const x = s * 0.228, y = 0.205;
          t.lathe([[0.012, 0], [0.019, 0.018], [0.012, 0.038], [0.02, 0.052], [0.011, 0.07], [0.017, 0.2], [0.028, 0.315], [0.033, 0.335], [0.018, 0.352], [0.027, 0.368], [0.02, 0.384]], wood, { cx: x, cy: y, mat: 'grain', sides: 18, inkRows: [0, 2, 4, 8] });
          t.cushion([x, y, 0.42], [0.031, 0.031, 0.037], wood, { boxy: 0.25, edge: 0.3, mat: 'grain', seam: false, around: 16, rings: 6 });
        }
        // back legs sweeping out behind and up into the frame of the oval
        for (const s of [-1, 1]) {
          t.tube([[s * 0.2, -0.285, 0], [s * 0.19, -0.215, 0.2], [s * 0.19, -0.21, 0.45]], (u) => 0.013 + 0.012 * u, wood, { sides: 12 });
          t.tube([[s * 0.19, -0.21, 0.45], [s * 0.13, -0.225, 0.56], [s * 0.14, -0.245, 0.65]], 0.018, wood, { sides: 10 });
        }
        const cz = 0.855, rx = 0.195, rz = 0.245, yAt = (z) => -0.228 - 0.16 * (z - 0.6);
        const oval = (grow, off, n = 36) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, z = cz + Math.sin(a) * rz * grow; return [Math.cos(a) * rx * grow, yAt(z) + off, z]; });
        const loop = oval(1, 0, 40);
        t.tube([...loop, loop[0], loop[1]], 0.026, wood, { sides: 14, steps: 72, dome: false });
        for (const off of [0.027, -0.027]) { const bead = oval(0.97, off); t.path([...bead, bead[0]]); }
        t.skin([oval(0.3, -0.026), oval(0.68, -0.021), oval(0.9, -0.01), oval(0.9, 0.01), oval(0.68, 0.028), oval(0.3, 0.037)], cream, { mat: 'plain', inkRows: [2, 3] });
        // carving: a crest at the crown, leaves at the shoulders, a knot under the oval
        const y = yAt(cz + rz);
        t.cushion([0, y, cz + rz + 0.022], [0.04, 0.022, 0.028], wood, { boxy: 0.8, edge: 0.8, mat: 'grain', around: 14, rings: 6 });
        for (const s of [-1, 1]) {
          t.cushion([s * 0.052, y, cz + rz + 0.008], [0.032, 0.014, 0.014], deep, { turn: s * 0.2, tilt: 0, mat: 'grain', seam: false, around: 10, rings: 6 });
          t.cushion([s * rx, yAt(cz), cz], [0.018, 0.02, 0.034], deep, { boxy: 1, edge: 1, mat: 'grain', around: 10, rings: 6 });
        }
        t.cushion([0, yAt(cz - rz), cz - rz - 0.012], [0.04, 0.02, 0.022], deep, { boxy: 0.8, edge: 0.8, mat: 'grain', around: 12, rings: 6 });
      },
      white6(t) { // a tall white back, pinched at the waist and flaring at the top, on curved wooden legs
        const c = '#dad2c8', seatC = '#e8e3da', wood = '#9c774a';
        const rows = [[0.3, 0.15, -0.2], [0.45, 0.13, -0.235], [0.6, 0.105, -0.245], [0.74, 0.115, -0.245], [0.9, 0.15, -0.255], [1.02, 0.19, -0.285], [1.085, 0.205, -0.315], [1.1, 0.19, -0.325]];
        t.skin(rows.map(([z, hw, y]) => [[-hw, y - 0.022, z], [-hw * 0.45, y - 0.034, z], [hw * 0.45, y - 0.034, z], [hw, y - 0.022, z], [hw, y + 0.016, z], [hw * 0.45, y + 0.004, z], [-hw * 0.45, y + 0.004, z], [-hw, y + 0.016, z]]),
          c, { mat: 'leather', inkRows: [0, 7], inkCols: [0, 3, 4, 7] });
        for (const s of [-1, 1]) t.path(rows.slice(1, -1).map(([z, hw, y]) => [s * (hw - 0.022), y + 0.019, z]));
        t.cushion([0, 0.025, 0.455], [0.245, 0.235, 0.035], seatC, { boxy: 0.3, edge: 0.45, mat: 'leather', around: 40 });
        for (const s of [-1, 1]) t.path([[s * 0.23, -0.19, 0.452], [s * 0.232, 0.23, 0.452]]);
        for (const y of [-0.195, 0.225]) t.tube([[-0.215, y, 0.405], [0.215, y, 0.405]], 0.022, wood, { sides: 8, steps: 2, squash: 0.6 });
        for (const x of [-0.215, 0.215]) t.tube([[x, -0.195, 0.405], [x, 0.225, 0.405]], 0.022, wood, { sides: 8, steps: 2, squash: 0.6 });
        for (const s of [-1, 1]) {
          t.tube([[s * 0.228, 0.29, 0], [s * 0.208, 0.235, 0.12], [s * 0.215, 0.225, 0.28], [s * 0.212, 0.225, 0.42]], (u) => 0.014 + 0.012 * u, wood, { sides: 12 });
          t.tube([[s * 0.2, -0.33, 0], [s * 0.19, -0.23, 0.18], [s * 0.185, -0.195, 0.42]], (u) => 0.015 + 0.012 * u, wood, { sides: 12 });
          t.tube([[s * 0.212, 0.22, 0.25], [s * 0.19, -0.215, 0.2]], 0.01, wood, { sides: 8, steps: 2 });
        }
      },
      slab6(t) { // a round-backed tub seat held in a slim metal frame
        const c = '#cbc3b8', seatC = '#d8d1c7', frame = '#bcb3a6';
        const round = [[0.235, 0.17, 0], [0.245, 0.02, 0], [0.23, -0.12, 0], [0.165, -0.2, 0], [0.06, -0.232, 0], [-0.06, -0.232, 0], [-0.165, -0.2, 0], [-0.23, -0.12, 0], [-0.245, 0.02, 0], [-0.235, 0.17, 0]];
        t.wall(round, (u) => ({ z0: 0.385, z1: 0.555 + 0.14 * Math.sin(u * Math.PI) ** 1.4, thick: 0.058, lean: 0.012 }), c, { mat: 'plain', steps: 44, soft: 0.5 });
        t.cushion([0, 0.01, 0.415], [0.245, 0.23, 0.055], c, { boxy: 0.6, edge: 0.55, mat: 'plain', around: 40 });
        t.cushion([0, 0.035, 0.47], [0.2, 0.19, 0.035], seatC, { boxy: 0.55, edge: 0.55, mat: 'plain', around: 36 });
        // the frame: four legs running up outside the shell to the rim, and a hoop round it
        for (const s of [-1, 1]) {
          t.tube([[s * 0.265, 0.235, 0], [s * 0.262, 0.17, 0.4], [s * 0.262, 0.155, 0.56]], (u) => 0.0075 + 0.005 * u, frame, { mat: 'metal', sides: 10 });
          t.tube([[s * 0.215, -0.265, 0], [s * 0.19, -0.232, 0.4], [s * 0.18, -0.228, 0.64]], (u) => 0.0075 + 0.005 * u, frame, { mat: 'metal', sides: 10 });
        }
        const hoop = round.map(([x, y], i) => [x * 1.09, y * 1.09, 0.56 + 0.13 * Math.sin((i / (round.length - 1)) * Math.PI) ** 1.4]);
        t.tube(hoop, 0.008, frame, { mat: 'metal', sides: 8, steps: 40 });
        t.tube([[-0.255, 0.165, 0.375], [0.255, 0.165, 0.375]], 0.008, frame, { mat: 'metal', sides: 8, steps: 2 });
      },
      glass6(t) { // a tall upholstered chair with two seams across the top, on shaped legs
        const c = '#cfc8bd', seatC = '#ddd8cf', leg = '#b9ae9f';
        const rows = [[0.43, 0.205, -0.185], [0.62, 0.195, -0.2], [0.85, 0.2, -0.225], [1.0, 0.205, -0.245], [1.055, 0.205, -0.255], [1.075, 0.19, -0.258]];
        t.skin(rows.map(([z, hw, y]) => [[-hw, y - 0.035, z], [-hw * 0.6, y - 0.042, z], [hw * 0.6, y - 0.042, z], [hw, y - 0.035, z], [hw, y + 0.025, z], [hw * 0.6, y + 0.036, z], [-hw * 0.6, y + 0.036, z], [-hw, y + 0.025, z]]),
          c, { mat: 'plain', inkRows: [0, 4, 5], inkCols: [0, 3, 4, 7] });
        for (const z of [0.985, 1.01]) for (const [off, q] of [[-0.044, 0.245], [0.038, 0.245]]) t.line([-0.15, -q + off, z], [0.15, -q + off, z]);
        t.cushion([0, 0.015, 0.455], [0.215, 0.232, 0.052], seatC, { boxy: 0.22, edge: 0.45, mat: 'plain', around: 40 });
        const edge = rounded(0, 0.015, 0.405, 0.44, 0.04, 0.49);
        t.path([...edge, edge[0]]);
        for (const y of [-0.195, 0.22]) t.tube([[-0.19, y, 0.385], [0.19, y, 0.385]], 0.022, leg, { sides: 4, steps: 2 });
        for (const x of [-0.19, 0.19]) t.tube([[x, -0.195, 0.385], [x, 0.22, 0.385]], 0.022, leg, { sides: 4, steps: 2 });
        for (const s of [-1, 1]) {
          const x = s * 0.185;
          // the front leg: square, stepped in below the seat and out again at the foot
          t.skin([[0, 0.246, 0.02], [0.022, 0.246, 0.02], [0.04, 0.228, 0.012], [0.2, 0.226, 0.015], [0.22, 0.236, 0.019], [0.27, 0.222, 0.017], [0.37, 0.218, 0.022]].map(([z, y, q]) => [[x - q, y - q, z], [x + q, y - q, z], [x + q, y + q, z], [x - q, y + q, z]]), leg, { mat: 'grain', inkRows: [0, 3, 6], inkCols: [0, 1, 2, 3] });
          t.skin([[0, -0.27, 0.015], [0.37, -0.2, 0.022]].map(([z, y, q]) => [[x - q, y - q, z], [x + q, y - q, z], [x + q, y + q, z], [x - q, y + q, z]]), leg, { mat: 'grain', inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
        }
      },
      bistro2(t) { // a shell-backed seat in flecked mustard on black pins
        const c = '#a9804d', black = '#1f1d1c';
        t.cushion([0, 0.035, 0.44], [0.27, 0.27, 0.058], c, { boxy: 0.38, edge: 0.55, mat: 'plain', around: 44 });
        const edge = arc(0, 0.035, 0.262, 0.262, 0, TAU, 0.445, 40);
        t.path(edge.map(([x, y, z]) => [Math.sign(x) * Math.abs(x / 0.262) ** 0.45 * 0.262, 0.035 + Math.sign(y - 0.035) * Math.abs((y - 0.035) / 0.262) ** 0.45 * 0.262, z]));
        // the back: narrow where it meets the seat, broad and round-shouldered at the top
        const n = 18, shell = (side) => Array.from({ length: 9 }, (_, j) => {
          const v = j / 8, z = 0.43 + 0.43 * v, hw = 0.2 + 0.1 * Math.sin(v * Math.PI * 0.62), dip = v > 0.82 ? (v - 0.82) / 0.18 : 0;
          return Array.from({ length: n + 1 }, (_, i) => {
            const u = (i / n) * 2 - 1;
            return [u * hw * (1 - dip * dip * 0.12), -0.2 - 0.085 * v + 0.12 * u * u + side * 0.03 * (1 - dip * 0.6) * (1 - u ** 6 * 0.7), z - dip * u ** 4 * 0.07];
          });
        });
        const front = shell(1), rear = shell(-1);
        t.skin(front.map((row, j) => [...row, ...rear[j].slice().reverse()]), c, { mat: 'plain', inkRows: [0, 8], inkCols: [0, n] });
        const fleck = (x, y, z) => t.cushion([x, y, z], [0.007, 0.0045, 0.0035], '#e2d3b8', { boxy: 1, edge: 1, seam: false, around: 6, rings: 4 });
        for (let i = 0; i < 46; i++) { // the pale flecks in the cloth
          const u = ((i * 0.618) % 1) * 1.7 - 0.85, v = (i * 0.381) % 1, z = 0.5 + v * 0.3, hw = 0.2 + 0.1 * Math.sin(((z - 0.43) / 0.43) * Math.PI * 0.62), y = -0.2 - 0.085 * ((z - 0.43) / 0.43) + 0.12 * u * u + 0.031 * (1 - u ** 6 * 0.7);
          fleck(u * hw, y, z);
          fleck(((i * 0.73) % 1) * 0.4 - 0.2, ((i * 0.29) % 1) * 0.38 - 0.13, 0.497);
        }
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          t.tube([[sx * 0.235, 0.035 + sy * 0.245, 0], [sx * 0.19, 0.035 + sy * 0.185, 0.39]], (u) => 0.006 + 0.014 * u, black, { sides: 10 });
          t.tube([[sx * 0.237, 0.035 + sy * 0.247, 0], [sx * 0.228, 0.035 + sy * 0.235, 0.07]], 0.0075, '#b89a74', { mat: 'metal', sides: 8, steps: 2 });
        }
      },
    };

    TABLES[el.look]();
    for (const place of places(el)) {
      const cos = Math.cos(place.turn), sin = Math.sin(place.turn);
      const t = Crafted.tools({
        b3,
        world: (x, y, z) => world(place.x + (x * cos - y * sin) * k, place.y + (x * sin + y * cos) * k, z * k),
        normal: (x, y, z) => normal(x * cos - y * sin, x * sin + y * cos, z),
      });
      CHAIRS[el.look](t);
    }
    return true;
  }

  const Replica = { LOOKS, places, topOf, scale, draw3d };
  if (node) module.exports = Replica;
  else root.Replica = Replica;
})(typeof self !== 'undefined' ? self : this);
