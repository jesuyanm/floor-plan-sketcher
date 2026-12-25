/* Rugs with their patterns. Each design is a list of flat shapes, so the plan and the 3D view show the same rug.
   `shapes(el)` returns { base, list }: the outline of the rug and the shapes woven into it, lowest first, in the
   rug's own coordinates (x across el.w, y across el.h). */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const hex = (c) => /^#[0-9a-f]{6}$/i.test(c);
  /* The same "hand-made" unevenness every time a rug is drawn. */
  const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const ring = (cx, cy, rx, ry, n = 40) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * TAU) * rx, cy + Math.sin((i / n) * TAU) * ry]);
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const diamond = (x, y, a, b) => [[x - a, y], [x, y - b], [x + a, y], [x, y + b]];
  const star = (x, y, a, b, points = 8, inner = 0.55) => Array.from({ length: points * 2 }, (_, i) => {
    const t = (i / (points * 2)) * TAU, r = i % 2 ? inner : 1;
    return [x + Math.cos(t) * a * r, y + Math.sin(t) * b * r];
  });
  /* A diamond with stepped edges, as woven by counting knots. */
  const stepped = (x, y, a, b, steps = 4) => {
    const quarter = [];
    for (let i = 0; i < steps; i++) quarter.push([a * (1 - i / steps), b * (i / steps)], [a * (1 - i / steps), b * ((i + 1) / steps)]);
    quarter.push([0, b]);
    const out = [];
    for (const [sx, sy, back] of [[1, 1, false], [-1, 1, true], [-1, -1, false], [1, -1, true]]) {
      const part = back ? quarter.slice().reverse() : quarter;
      for (const [u, v] of part) out.push([x + sx * u, y + sy * v]);
    }
    return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
  };
  /* A medallion with a scalloped, pointed edge. */
  const medallion = (x, y, a, b, scallop = 0.07, lobes = 16) => Array.from({ length: 80 }, (_, i) => {
    const t = (i / 80) * TAU, c = Math.cos(t), s = Math.sin(t), r = 1 + scallop * Math.cos(t * lobes);
    return [x + Math.sign(c) * Math.abs(c) ** 1.4 * a * r, y + Math.sign(s) * Math.abs(s) ** 1.4 * b * r];
  });
  /* A line of some width from p to q, kept inside the box. */
  const bar = (p, q, wide, box) => {
    let t0 = 0, t1 = 1;
    const d = [q[0] - p[0], q[1] - p[1]];
    for (let i = 0; i < 2; i++) {
      const lo = box[i] - p[i], hi = box[i + 2] - p[i];
      if (Math.abs(d[i]) < 1e-9) { if (lo > 0 || hi < 0) return null; continue; }
      const a = lo / d[i], b = hi / d[i];
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    if (t1 - t0 < 1e-4) return null;
    const a = [p[0] + d[0] * t0, p[1] + d[1] * t0], b = [p[0] + d[0] * t1, p[1] + d[1] * t1];
    const len = Math.hypot(...d) || 1, nx = (-d[1] / len) * (wide / 2), ny = (d[0] / len) * (wide / 2);
    return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
  };

  const RED = { edge: '#2f3a52', guard: '#e4d8c0', border: '#33415e', field: '#94402f', deep: '#2f3a52', light: '#e8dcc3', gold: '#c29a58', rose: '#b7674f' };
  const FADED = { edge: '#8d8478', guard: '#e3dbcc', border: '#8f9a9f', field: '#c9b8a4', deep: '#7d8a92', light: '#e9e1d2', gold: '#bda47c', rose: '#b98a76' };

  /* Other colourways: the knotted rugs take a full set, the plainer weaves a ground, an ink and an accent. */
  const KNOTTED = {
    blue: { edge: '#1f2a44', guard: '#e4d8c0', border: '#8f3b2d', field: '#31476e', deep: '#8f3b2d', light: '#e8dcc3', gold: '#c29a58', rose: '#7f9bb3' },
    green: { edge: '#27362b', guard: '#e6dcc2', border: '#6d3a2e', field: '#4f6650', deep: '#27362b', light: '#eadfc5', gold: '#c6a15c', rose: '#b98265' },
    blush: { edge: '#9c7268', guard: '#f2e8dd', border: '#c99a91', field: '#ecd8cc', deep: '#a97f7a', light: '#f7efe6', gold: '#c3a172', rose: '#d5a69a' },
    black: { edge: '#232326', guard: '#ddd4c3', border: '#2f2f33', field: '#dcd2bf', deep: '#3a3a3f', light: '#efe8da', gold: '#a8926a', rose: '#8a8478' },
    terracotta: { edge: '#5d2f23', guard: '#ecdfc6', border: '#a9543a', field: '#c98363', deep: '#6d3b2c', light: '#f0e2c8', gold: '#d0a154', rose: '#e0ab8b' },
  };
  const TONES = {
    ivory: { ground: '#ece5d6', ink: '#3b332c', accent: '#bca98a' },
    natural: { ground: '#d9c9a6', ink: '#8a6a4c', accent: '#f0e9da' },
    charcoal: { ground: '#45454a', ink: '#ddd6c7', accent: '#8f8a80' },
    navy: { ground: '#2e3f5c', ink: '#e7dfcd', accent: '#c29a58' },
    sage: { ground: '#a3ae93', ink: '#f0ebdd', accent: '#66755a' },
    terracotta: { ground: '#b4694c', ink: '#f0e4d1', accent: '#7d3f2c' },
    blush: { ground: '#e0beb3', ink: '#a5665f', accent: '#f5ebe4' },
    mustard: { ground: '#c4973c', ink: '#f3ead3', accent: '#6b5326' },
    ocean: { ground: '#4f7c86', ink: '#e6eee9', accent: '#2d4f58' },
  };

  /* ---------- designs, drawn lengthways: u runs along the rug (length L), v across it (width W) ---------- */
  const DESIGNS = {
    persian(k, P = KNOTTED[k.colours] || RED) {
      const { L, W, add, box, frame, fringe } = k;
      const f = fringe(P.light), B = Math.min(0.26, Math.max(0.07, W * 0.13));
      let x = L / 2 - f, y = W / 2;
      add(P.edge, box(x, y), 0);
      add(P.guard, box(x - 0.02, y - 0.02), 1);
      add(P.field, box(x - 0.038, y - 0.038), 2);
      add(P.border, box(x - 0.05, y - 0.05), 3);
      // the main border: stars and diamonds turn about, all the way round
      const bx = x - 0.05 - B / 2, by = y - 0.05 - B / 2;
      frame(bx, by, B * 0.95, (u, v, i) => {
        if (i % 2) { add(P.gold, diamond(u, v, B * 0.2, B * 0.2), 4); add(P.field, diamond(u, v, B * 0.09, B * 0.09), 5); }
        else { add(P.light, star(u, v, B * 0.36, B * 0.36), 4); add(P.field, diamond(u, v, B * 0.14, B * 0.14), 5); }
      });
      x -= 0.05 + B; y -= 0.05 + B;
      add(P.guard, box(x, y), 4);
      add(P.field, box(x - 0.022, y - 0.022), 5);
      x -= 0.022; y -= 0.022;
      // corners of the field
      const cx = Math.min(x, y) * 0.62, cy = Math.min(x, y) * 0.62;
      for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const steps = [[sx * x, sy * y], [sx * (x - cx), sy * y]];
        for (let i = 1; i <= 4; i++) steps.push([sx * (x - cx * (1 - i / 4)), sy * (y - cy * ((i - 1) / 4))], [sx * (x - cx * (1 - i / 4)), sy * (y - cy * (i / 4))]);
        add(P.deep, steps, 6);
        add(P.light, diamond(sx * (x - cx * 0.3), sy * (y - cy * 0.3), cx * 0.13, cy * 0.13), 7);
      }
      // medallions down the middle: one on a rug, a row on a runner
      const n = Math.max(1, Math.round(x / y / 1.6)), each = (2 * x) / n;
      const a = Math.min(each * 0.34, y * 0.95), b = y * (n > 1 ? 0.66 : 0.6);
      for (let i = 0; i < n; i++) {
        const u = -x + each * (i + 0.5);
        add(P.deep, medallion(u, 0, a, b), 6);
        add(P.light, medallion(u, 0, a * 0.74, b * 0.74, 0.09, 12), 7);
        add(P.rose, medallion(u, 0, a * 0.55, b * 0.55, 0.11, 8), 8);
        add(P.deep, star(u, 0, a * 0.34, b * 0.34), 9);
        add(P.gold, diamond(u, 0, a * 0.16, b * 0.16), 10);
        for (const s of [-1, 1]) if (n === 1) { // the drops at either end of the medallion
          add(P.deep, diamond(u + s * a * 1.22, 0, a * 0.17, b * 0.2), 6);
          add(P.gold, diamond(u + s * a * 1.22, 0, a * 0.07, b * 0.08), 7);
        }
      }
      // little flowers over the rest of the field
      const gap = Math.max(0.13, y * 0.24);
      for (let u = -x + gap * 0.8, i = 0; u < x - gap * 0.5; u += gap, i++) {
        for (let v = -y + gap * 0.7 + (i % 2) * gap * 0.5; v < y - gap * 0.4; v += gap) {
          const um = ((((u + x) % each) + each) % each) - each / 2;
          if ((um / (a * 1.45)) ** 2 + (v / (b * 1.2)) ** 2 < 1 || (x - Math.abs(u)) / cx + (y - Math.abs(v)) / cy < 1.15) continue;
          add((i + Math.round(v / gap)) % 2 ? P.gold : P.light, star(u, v, gap * 0.17, gap * 0.17, 4, 0.4), 6);
          add(P.deep, diamond(u, v, gap * 0.04, gap * 0.04), 7);
        }
      }
    },
    vintage(k) {
      DESIGNS.persian(k, FADED);
      // worn: the pile rubbed through to the pale warp in small flecks
      const { L, W, add, random } = k;
      for (let i = 0; i < Math.min(260, L * W * 70); i++) {
        const u = (random() - 0.5) * (L - 0.2), v = (random() - 0.5) * (W - 0.1), s = 0.008 + random() * 0.018;
        add('#ded5c5', [[u - s, v], [u - s * 0.2, v - s * 0.35], [u + s * 1.3, v + s * 0.1], [u + s * 0.1, v + s * 0.45]], 11);
      }
    },
    beni(k) { // Moroccan Beni Ourain: cream wool with a loose, hand-drawn dark lattice
      const { L, W, add, box, fringe, random } = k;
      const T = k.tone || { ground: '#ece4d3', ink: '#3b332c' };
      const f = fringe('#efe8da'), x = L / 2 - f, y = W / 2;
      add(T.ground, box(x, y), 0);
      const inside = [-x + 0.02, -y + 0.04, x - 0.02, y - 0.04], s = Math.min(0.85, Math.max(0.3, W / 2.4));
      for (const dir of [1, -1]) {
        for (let c = -(x + y) - s; c < x + y + s; c += s) {
          let last = [c - dir * -y * 0.8, -y];
          for (let i = 1; i <= 10; i++) {
            const v = -y + (2 * y * i) / 10, next = [c + dir * v * 0.8 + (random() - 0.5) * 0.035, v];
            if (i === 1) last = [c - dir * y * 0.8, -y];
            const q = bar(last, next, 0.022 + random() * 0.012, inside);
            if (q) add(T.ink, q, 1);
            last = next;
          }
        }
      }
      // short tufts of undyed wool give the deep pile
      for (let i = 0; i < Math.min(500, L * W * 110); i++) {
        const u = (random() - 0.5) * 2 * (x - 0.03), v = (random() - 0.5) * 2 * (y - 0.03);
        add(k.tone ? T.ground : random() < 0.5 ? '#f6f0e3' : '#d9cfbc', diamond(u, v, 0.012, 0.005), 2);
      }
    },
    trellis(k) { // a navy rug with a pale Moroccan lattice
      const { L, W, add, box, fringe } = k;
      const T = k.tone || TONES.navy;
      const f = fringe('#e9e2d2'), x = L / 2 - f, y = W / 2;
      add(T.ink, box(x, y), 0);
      add(T.ground, box(x - 0.04, y - 0.04), 1);
      add(T.ink, box(x - 0.09, y - 0.09), 2);
      add(T.ground, box(x - 0.105, y - 0.105), 3);
      const fx = x - 0.105, fy = y - 0.105, inside = [-fx, -fy, fx, fy];
      const s = Math.min(0.34, Math.max(0.16, fy / 2.6)), n = Math.ceil(fy / s) + 1;
      for (let row = -n; row <= n; row++) {
        const wave = (u) => [u, row * s + (row % 2 ? -1 : 1) * s * 0.46 * Math.cos((u / s) * Math.PI)];
        for (let u = -fx; u < fx; u += s / 6) {
          const q = bar(wave(u), wave(u + s / 6 + 0.004), 0.018, inside);
          if (q) add(T.ink, q, 4);
        }
      }
    },
    kilim(k) { // flat-woven bands with stepped diamonds and teeth
      const { L, W, add, box, fringe } = k;
      const f = fringe('#e8dcc4'), x = L / 2 - f, y = W / 2;
      add('#a9503a', box(x, y), 0);
      const T = k.tone;
      const C = T ? { rust: T.ground, cream: T.ink, ink: T.ground, gold: T.accent, sage: T.accent } : { rust: '#a9503a', cream: '#e8dcc4', ink: '#35323a', gold: '#c5963f', sage: '#7f8768' };
      const bands = [['teeth', 0.07], ['cream', 0.035], ['ink', 0.025], ['diamonds', 0.28], ['ink', 0.025], ['cream', 0.035], ['gold', 0.06], ['sage', 0.09], ['cream', 0.02]];
      const half = []; let used = 0;
      const unit = Math.min(1.6, Math.max(0.6, W / 1.2));
      for (let i = 0; used < x * 2 - 1e-6; i++) { const [kind, size] = bands[i % bands.length]; const wide = Math.min(size * unit, x * 2 - used); half.push([kind, used - x, used - x + wide]); used += wide; }
      for (const [kind, u0, u1] of half) {
        const strip = [[u0, -y], [u1, -y], [u1, y], [u0, y]], wide = u1 - u0, mid = (u0 + u1) / 2;
        if (C[kind]) add(C[kind], strip, 1);
        else if (kind === 'teeth') {
          add(C.cream, strip, 1);
          const n = Math.max(3, Math.round((2 * y) / 0.09)), step = (2 * y) / n;
          for (let i = 0; i < n; i++) { const v = -y + i * step; add(C.ink, [[u0, v], [u1, v + step / 2], [u0, v + step]], 2); }
        } else {
          add(C.ink, strip, 1);
          const n = Math.max(2, Math.round((2 * y) / Math.max(0.12, wide * 1.15))), step = (2 * y) / n;
          for (let i = 0; i < n; i++) {
            const v = -y + (i + 0.5) * step, a = wide * 0.47, b = step * 0.47;
            add(C.gold, stepped(mid, v, a, b), 2);
            add(C.cream, stepped(mid, v, a * 0.66, b * 0.66, 3), 3);
            add(C.rust, stepped(mid, v, a * 0.34, b * 0.34, 2), 4);
          }
        }
      }
    },
    jute(k) { // braided natural fibre, woven in little blocks
      const { L, W, add, box, random } = k;
      const x = L / 2, y = W / 2;
      add('#b99a6b', box(x, y), 0);
      const n = Math.max(4, Math.round((2 * x) / 0.12)), m = Math.max(3, Math.round((2 * y) / 0.12)), a = (2 * x) / n, b = (2 * y) / m;
      const tones = ['#cbae7e', '#c2a474', '#d3b889', '#bd9d6c'];
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const u = -x + i * a, v = -y + j * b;
        for (const s of [0, 1]) {
          const q = (i + j) % 2 ? rect(u + 0.004, v + (s * b) / 2 + 0.004, u + a - 0.004, v + ((s + 1) * b) / 2 - 0.004)
            : rect(u + (s * a) / 2 + 0.004, v + 0.004, u + ((s + 1) * a) / 2 - 0.004, v + b - 0.004);
          add(tones[Math.floor(random() * 4)], q, 1);
        }
      }
    },
    stripe(k) { // a ticking stripe, running the length of the rug
      const { L, W, add, box, fringe } = k;
      const T = k.tone || { ground: '#e9e2d3', ink: '#39465a', accent: '#b08c63' };
      const f = fringe('#ebe5d8'), x = L / 2 - f, y = W / 2;
      add(T.ground, box(x, y), 0);
      const unit = Math.min(0.42, Math.max(0.2, W / 4.5));
      for (let v = -y + unit * 0.2; v < y - unit * 0.1; v += unit) {
        for (const [at, wide, c] of [[0, 0.34, T.ink], [0.44, 0.05, T.ink], [0.56, 0.05, T.ink], [0.74, 0.08, T.accent]]) {
          const v0 = v + at * unit, v1 = Math.min(y - 0.015, v0 + wide * unit);
          if (v1 > v0) add(c, rect(-x, v0, x, v1), 1);
        }
      }
    },
    check(k) {
      const { L, W, add, box } = k;
      const x = L / 2, y = W / 2;
      const T = k.tone || { ground: '#e9e0cf', ink: '#8a6a4c' };
      add(T.ground, box(x, y), 0);
      const m = Math.max(3, Math.round(W / 0.28)), s = W / m, n = Math.max(3, Math.round(L / s)), a = L / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((i + j) % 2) add(T.ink, rect(-x + i * a, -y + j * s, -x + (i + 1) * a, -y + (j + 1) * s), 1);
    },
    border(k) { // plain ribbed wool with a band set in from the edge
      const { L, W, add, box, field } = k;
      const T = k.tone || { ground: '#d8cdb9', ink: '#7c6a55', accent: '#cdc0a9' };
      const x = L / 2, y = W / 2, inset = Math.min(0.14, W * 0.08), ground = field || T.ground;
      add(ground, box(x, y), 0);
      add(T.ink, box(x - inset, y - inset), 1);
      add(ground, box(x - inset - 0.045, y - inset - 0.045), 2);
      add(T.ink, box(x - inset - 0.075, y - inset - 0.075), 3);
      add(ground, box(x - inset - 0.087, y - inset - 0.087), 4);
      const rx = x - inset - 0.087;
      for (let v = -(y - inset - 0.087) + 0.04; v < y - inset - 0.1; v += 0.05) add(T.accent, rect(-rx + 0.01, v, rx - 0.01, v + 0.012), 5);
    },
    shapes(k) { // a modern rug of soft, overlapping forms
      const { L, W, add, box, random } = k;
      const x = L / 2, y = W / 2;
      add('#e8e0d0', box(x, y), 0);
      const blob = (cx, cy, rx, ry) => {
        const a = random() * TAU, b = random() * TAU;
        return ring(0, 0, 1, 1, 36).map(([c, s]) => {
          const t = Math.atan2(s, c), r = 1 + 0.16 * Math.sin(2 * t + a) + 0.08 * Math.sin(3 * t + b);
          return [Math.max(-x + 0.03, Math.min(x - 0.03, cx + c * rx * r)), Math.max(-y + 0.03, Math.min(y - 0.03, cy + s * ry * r))];
        });
      };
      add('#b4694c', blob(-x * 0.52, -y * 0.4, x * 0.36, y * 0.46), 1);
      add('#c9ab80', blob(x * 0.12, -y * 0.05, x * 0.34, y * 0.62), 2);
      add('#7d876b', blob(x * 0.55, y * 0.42, x * 0.33, y * 0.4), 3);
      add('#3b3a38', blob(-x * 0.34, y * 0.55, x * 0.17, y * 0.22), 4);
      add('#d8a36a', blob(x * 0.6, -y * 0.55, x * 0.12, y * 0.2), 4);
      const bound = [-x + 0.05, -y + 0.05, x - 0.05, y - 0.05];
      for (const r of [0.5, 0.62]) for (let i = 0; i < 24; i++) {
        const at = (t) => [-x * 0.1 + Math.cos(t) * x * r * 0.8, y * 0.15 + Math.sin(t) * y * r];
        const q = bar(at(3.3 + (i / 24) * 2.4), at(3.3 + ((i + 1.15) / 24) * 2.4), 0.012, bound);
        if (q) add('#3b3a38', q, 5);
      }
    },
    shag(k) { // deep loose pile, tuft by tuft
      const { L, W, add, box, random } = k, T = k.tone || TONES.ivory;
      const x = L / 2, y = W / 2;
      add(T.ground, box(x, y), 0);
      const tones = [shade(T.ground, 1.22), shade(T.ground, 0.74), shade(T.ground, 1.1)];
      for (let i = 0; i < Math.min(1100, L * W * 300); i++) {
        const u = (random() - 0.5) * (L - 0.05), v = (random() - 0.5) * (W - 0.05), a = random() * TAU, s = 0.022 + random() * 0.022, c = Math.cos(a) * s, d = Math.sin(a) * s;
        add(tones[i % 3], [[u - c, v - d], [u - d * 0.3, v + c * 0.3], [u + c, v + d], [u + d * 0.3, v - c * 0.3]], 1 + (i % 3));
      }
    },
    sisal(k) { // herringbone fibre in a bound edge
      const { L, W, add, box } = k, T = k.tone || TONES.natural;
      const x = L / 2, y = W / 2, edge = Math.min(0.09, W * 0.06);
      add(T.ink, box(x, y), 0);
      add(T.ground, box(x - edge, y - edge), 1);
      const inside = [-x + edge, -y + edge, x - edge, y - edge], col = 0.13;
      for (let u = -x + edge, i = 0; u < x - edge; u += col, i++) for (let v = -y; v < y + col; v += 0.055) {
        const q = bar([u, v + (i % 2 ? col : 0)], [u + col, v + (i % 2 ? 0 : col)], 0.022, [Math.max(u, inside[0]), inside[1], Math.min(u + col, inside[2]), inside[3]]);
        if (q) add(shade(T.ground, 0.86), q, 2);
      }
    },
    gingham(k) { // a woven plaid: where two stripes cross the colour is at its deepest
      const { L, W, add, box, fringe } = k, T = k.tone || TONES.sage;
      const f = fringe(T.ink), x = L / 2 - f, y = W / 2, step = Math.min(0.42, Math.max(0.2, W / 5)), band = step * 0.45;
      add(T.ink, box(x, y), 0);
      const mid = mix(T.ink, T.ground, 0.5), us = [], vs = [];
      for (let u = -x + step * 0.3; u < x - band; u += step) us.push(u);
      for (let v = -y + step * 0.3; v < y - band; v += step) vs.push(v);
      for (const u of us) add(mid, rect(u, -y, u + band, y), 1);
      for (const v of vs) add(mid, rect(-x, v, x, v + band), 2);
      for (const u of us) for (const v of vs) add(T.ground, rect(u, v, u + band, v + band), 3);
      for (const u of us) add(T.accent, rect(u + band + step * 0.12, -y, u + band + step * 0.17, y), 4);
      for (const v of vs) add(T.accent, rect(-x, v + band + step * 0.12, x, v + band + step * 0.17), 5);
    },
    chevron(k) {
      const { L, W, add, box, fringe } = k, T = k.tone || TONES.mustard;
      const f = fringe(T.ink), x = L / 2 - f, y = W / 2;
      add(T.ground, box(x, y), 0);
      const teeth = Math.max(3, Math.round(W / 0.32)), each = W / teeth, deep = each * 0.55, gap = Math.max(0.16, each * 0.75);
      for (let u = -x + gap * 0.25, i = 0; u + deep + gap * 0.42 < x; u += gap, i++) {
        const c = i % 3 === 2 ? T.accent : T.ink, wide = i % 3 === 2 ? gap * 0.18 : gap * 0.42;
        for (let t = 0; t < teeth; t++) {
          const v = -y + t * each, m = v + each / 2;
          add(c, [[u, v], [u + deep, m], [u + deep + wide, m], [u + wide, v]], 1);
          add(c, [[u + deep, m], [u, v + each], [u + wide, v + each], [u + deep + wide, m]], 1);
        }
      }
    },
    lattice(k) { // rows of nested diamonds
      const { L, W, add, box, fringe } = k, T = k.tone || TONES.charcoal;
      const f = fringe(T.ink), x = L / 2 - f, y = W / 2;
      add(T.ground, box(x, y), 0);
      const m = Math.max(2, Math.round(W / 0.45)), b = W / m, n = Math.max(2, Math.round((2 * x) / (b * 1.25))), a = (2 * x) / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const u = -x + a * (i + 0.5), v = -y + b * (j + 0.5);
        add(T.ink, diamond(u, v, a * 0.48, b * 0.48), 1);
        add(T.ground, diamond(u, v, a * 0.4, b * 0.4), 2);
        add(T.accent, diamond(u, v, a * 0.24, b * 0.24), 3);
        add(T.ground, diamond(u, v, a * 0.1, b * 0.1), 4);
      }
    },
    greek(k) { // a plain field inside a Greek key border
      const { L, W, add, box } = k, T = k.tone || TONES.ivory;
      const x = L / 2, y = W / 2, band = Math.min(0.2, Math.max(0.07, W * 0.11)), t = band * 0.16, pad = band * 0.35;
      add(T.ground, box(x, y), 0);
      // one hook of the key, in units of the band
      const hook = [[0, 0, 1, 0.16], [0, 0, 0.16, 1], [0, 0.84, 0.82, 1], [0.66, 0.42, 0.82, 1], [0.36, 0.42, 0.82, 0.58]];
      const sides = [[x - pad - band, (u, v) => [u, -y + pad + v]], [x - pad - band, (u, v) => [-u, y - pad - v]], [y - pad - band, (u, v) => [x - pad - v, u]], [y - pad - band, (u, v) => [-x + pad + v, -u]]];
      for (const [half, place] of sides) {
        const n = Math.max(2, Math.floor((2 * half) / (band * 1.12))), each = (2 * half) / n;
        for (let i = 0; i < n; i++) for (const [u0, v0, u1, v1] of hook) {
          const from = -half + i * each;
          add(T.ink, [place(from + u0 * band, v0 * band), place(from + u1 * band, v0 * band), place(from + u1 * band, v1 * band), place(from + u0 * band, v1 * band)], 1);
        }
      }
      const rx = x - pad * 2 - band, ry = y - pad * 2 - band;
      add(T.ink, box(rx + t, ry + t), 2);
      add(T.ground, box(rx, ry), 3);
    },
    dots(k) {
      const { L, W, add, box, random } = k, T = k.tone || TONES.blush;
      const x = L / 2, y = W / 2, gap = Math.max(0.15, Math.min(0.26, W / 7));
      add(T.ground, box(x, y), 0);
      for (let u = -x + gap * 0.6, i = 0; u < x - gap * 0.4; u += gap, i++) for (let v = -y + gap * 0.6 + (i % 2) * gap * 0.5; v < y - gap * 0.4; v += gap) {
        const r = gap * (0.15 + random() * 0.07);
        add(T.ink, ring(u + (random() - 0.5) * gap * 0.2, v + (random() - 0.5) * gap * 0.2, r, r, 12), 1);
      }
    },
    charcoal(k) { // dark, with rows of pale hand-knotted motifs
      const { L, W, add, box, fringe, random } = k;
      const f = fringe('#c9c2b4'), x = L / 2 - f, y = W / 2;
      add('#45454a', box(x, y), 0);
      const pale = '#b9b3a6';
      for (let u = -x + 0.12, row = 0; u < x - 0.07; u += 0.21, row++) {
        const kind = row % 3, step = kind ? 0.13 : 0.2;
        for (let v = -y + 0.08 + random() * 0.04; v < y - 0.06; v += step) {
          if (kind === 0) { add(pale, diamond(u, v, 0.065, 0.065), 1); add('#45454a', diamond(u, v, 0.038, 0.038), 2); add(pale, diamond(u, v, 0.012, 0.012), 3); }
          else if (kind === 1) for (const s of [1, -1]) add(pale, [[u - 0.035, v - s * 0.028], [u - 0.025, v - s * 0.04], [u + 0.035, v + s * 0.028], [u + 0.025, v + s * 0.04]], 1);
          else add(pale, rect(u - 0.012, v - 0.04, u + 0.012, v + 0.04), 1);
        }
      }
    },
    wave(k) { // moss green with flowing contour lines
      const { L, W, add, box } = k;
      const x = L / 2, y = W / 2, inside = [-x + 0.02, -y + 0.02, x - 0.02, y - 0.02];
      add('#6f7a54', box(x, y), 0);
      const tones = ['#a9ad85', '#4f5c3d', '#c9c6a2', '#57653f'];
      for (let c = -y - 0.1, i = 0; c < y + 0.1; c += 0.085, i++) {
        const wave = (u) => [u, c + Math.sin(u * 3.1 + c * 4) * 0.09 + Math.sin(u * 7.3 - c * 2) * 0.025];
        for (let u = -x; u < x; u += 0.07) { const q = bar(wave(u), wave(u + 0.075), 0.022 + (i % 3) * 0.008, inside); if (q) add(tones[i % 4], q, 1 + (i % 2)); }
      }
    },
  };

  /* ---------- round rugs and the hide, drawn about their centre ---------- */
  const ROUND = {
    jute(k) { // a braid coiled from the middle out
      const { rx, ry, add, random } = k, T = k.tone;
      const r = Math.min(rx, ry), rings = Math.max(5, Math.round(r / 0.065));
      for (let i = rings; i >= 1; i--) {
        const s = i / rings, level = rings - i;
        add(T ? (i % 4 === 0 ? T.ink : i % 4 === 2 ? T.accent : T.ground) : level % 2 ? '#c2a474' : '#d0b485', ring(0, 0, rx * s, ry * s, 48), level);
      }
      for (let i = 1; i <= rings; i++) { // the twist of the braid
        const s = (i - 0.5) / rings, n = Math.max(6, Math.round((TAU * r * s) / 0.11));
        for (let j = 0; j < n; j++) {
          const t = ((j + random() * 0.3) / n) * TAU, t2 = t + (TAU / n) * 0.55;
          const at = (a, d) => [Math.cos(a) * rx * (s + d / rings), Math.sin(a) * ry * (s + d / rings)];
          add(T ? shade(T.ground, 0.8) : '#a98a5c', [at(t, -0.22), at(t + 0.02 / Math.max(0.2, s), -0.28), at(t2, 0.24), at(t2 - 0.02 / Math.max(0.2, s), 0.3)], rings + 1);
        }
      }
    },
    persian(k) {
      const { rx, ry, add } = k, P = KNOTTED[k.colours] || RED, r = Math.min(rx, ry);
      const disc = (c, s, z) => add(c, ring(0, 0, rx * s, ry * s, 56), z);
      disc(P.edge, 1, 0); disc(P.guard, 0.95, 1); disc(P.border, 0.91, 2);
      const n = Math.max(12, Math.round((TAU * r * 0.82) / 0.15));
      for (let i = 0; i < n; i++) {
        const t = (i / n) * TAU, u = Math.cos(t) * rx * 0.82, v = Math.sin(t) * ry * 0.82, s = r * (i % 2 ? 0.035 : 0.06);
        add(i % 2 ? P.gold : P.light, star(u, v, s, s, i % 2 ? 4 : 8), 3);
        add(P.field, diamond(u, v, s * 0.35, s * 0.35), 4);
      }
      disc(P.guard, 0.73, 3); disc(P.field, 0.7, 4);
      add(P.deep, star(0, 0, rx * 0.5, ry * 0.5, 16, 0.82), 5);
      add(P.light, star(0, 0, rx * 0.38, ry * 0.38, 12, 0.74), 6);
      add(P.rose, star(0, 0, rx * 0.27, ry * 0.27, 8, 0.7), 7);
      add(P.deep, star(0, 0, rx * 0.16, ry * 0.16), 8);
      add(P.gold, ring(0, 0, rx * 0.055, ry * 0.055, 16), 9);
      for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU; add(P.gold, diamond(Math.cos(t) * rx * 0.6, Math.sin(t) * ry * 0.6, r * 0.03, r * 0.03), 5); }
    },
    border(k) {
      const { rx, ry, add, field } = k, T = k.tone || { ground: '#d8cdb9', ink: '#7c6a55' }, ground = field || T.ground;
      [[ground, 1], [T.ink, 0.9], [ground, 0.84], [T.ink, 0.8], [ground, 0.78]].forEach(([c, s], z) => add(c, ring(0, 0, rx * s, ry * s, 56), z));
    },
    shag(k) {
      const { rx, ry, add, random } = k, T = k.tone || TONES.ivory;
      add(T.ground, ring(0, 0, rx * 0.97, ry * 0.97, 56), 0);
      const tones = [shade(T.ground, 1.22), shade(T.ground, 0.74), shade(T.ground, 1.1)];
      for (let i = 0; i < Math.min(1100, rx * ry * 1000); i++) {
        const q = Math.sqrt(random()) * 0.98, t = random() * TAU, u = Math.cos(t) * q * rx, v = Math.sin(t) * q * ry;
        const a = random() * TAU, s = 0.022 + random() * 0.022, c = Math.cos(a) * s, d = Math.sin(a) * s;
        add(tones[i % 3], [[u - c, v - d], [u - d * 0.3, v + c * 0.3], [u + c, v + d], [u + d * 0.3, v - c * 0.3]], 1 + (i % 3));
      }
    },
    sunburst(k) {
      const { rx, ry, add } = k, T = k.tone || TONES.mustard;
      add(T.ground, ring(0, 0, rx, ry, 64), 0);
      const at = (t, s) => [Math.cos(t) * rx * s, Math.sin(t) * ry * s];
      for (let i = 0; i < 24; i++) {
        const t = (i / 24) * TAU, w = TAU / 80;
        add(T.ink, [at(t, 0.2), at(t - w, 0.9), at(t, 0.93), at(t + w, 0.9)], 1);
        add(T.accent, [at(t + TAU / 48, 0.34), at(t + TAU / 48 - w * 0.5, 0.7), at(t + TAU / 48 + w * 0.5, 0.7)], 2);
      }
      add(T.accent, ring(0, 0, rx * 0.24, ry * 0.24, 32), 3);
      add(T.ground, ring(0, 0, rx * 0.17, ry * 0.17, 32), 4);
      add(T.ink, ring(0, 0, rx * 0.08, ry * 0.08, 20), 5);
    },
    bands(k) { // broad rings of colour
      const { rx, ry, add } = k, T = k.tone || TONES.terracotta;
      [[T.accent, 1], [T.ink, 0.92], [T.ground, 0.84], [T.ink, 0.6], [T.accent, 0.54], [T.ink, 0.36], [T.ground, 0.22], [T.accent, 0.09]]
        .forEach(([c, s], z) => add(c, ring(0, 0, rx * s, ry * s, 56), z));
    },
    petals(k) { // a large flower
      const { rx, ry, add } = k, T = k.tone || TONES.blush;
      add(T.ground, ring(0, 0, rx, ry, 64), 0);
      const petal = (n, far, wide, turn, c, z) => {
        for (let i = 0; i < n; i++) {
          const t = (i / n) * TAU + turn, along = [Math.cos(t), Math.sin(t)], side = [-along[1], along[0]];
          add(c, Array.from({ length: 16 }, (_, j) => { const a = (j / 16) * TAU, u = (1 + Math.cos(a)) * 0.5 * far, v = Math.sin(a) * wide; return [(along[0] * u + side[0] * v) * rx, (along[1] * u + side[1] * v) * ry]; }), z);
        }
      };
      petal(12, 0.92, 0.13, 0, T.ink, 1);
      petal(12, 0.74, 0.1, TAU / 24, T.accent, 2);
      petal(8, 0.46, 0.11, 0, T.ground, 3);
      add(T.ink, ring(0, 0, rx * 0.12, ry * 0.12, 24), 4);
    },
    cowhide(k) {
      const { rx, ry, add, random, field } = k;
      // the shape of a hide: neck and tail along x, a leg at each corner
      const shape = [[0, 1], [0.18, 0.74], [0.45, 0.7], [0.7, 0.88], [0.86, 0.98], [0.9, 0.74], [0.76, 0.56], [0.74, 0.3], [0.88, 0.2], [1, 0.1], [0.99, -0.12], [0.84, -0.2],
        [0.75, -0.42], [0.8, -0.62], [0.95, -0.82], [0.8, -0.96], [0.62, -0.78], [0.36, -0.68], [0.05, -0.78], [-0.3, -0.7], [-0.56, -0.76], [-0.74, -1], [-0.93, -0.88],
        [-0.8, -0.62], [-0.74, -0.35], [-0.86, -0.18], [-0.99, -0.08], [-0.97, 0.14], [-0.82, 0.22], [-0.72, 0.42], [-0.82, 0.68], [-0.94, 0.86], [-0.76, 0.99], [-0.58, 0.8], [-0.3, 0.72]];
      // the corners of the hide are rounded off along a smooth curve through those points
      const outline = shape.flatMap((p1, i) => {
        const p0 = shape[(i + shape.length - 1) % shape.length], p2 = shape[(i + 1) % shape.length], p3 = shape[(i + 2) % shape.length];
        return [0, 0.25, 0.5, 0.75].map((t) => [0, 1].map((n) => 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * t + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t ** 3) * (n ? ry : rx) * 0.96));
      });
      add(field || '#e7dccb', outline, 0);
      const patch = (cx, cy, a, b, c, z) => add(c, ring(0, 0, 1, 1, 22).map(([u, v]) => { const j = 0.72 + random() * 0.55; return [(cx + u * a * j) * rx, (cy + v * b * j) * ry]; }), z);
      patch(-0.34, 0.22, 0.28, 0.3, '#6d4a32', 1);
      patch(0.3, -0.16, 0.34, 0.32, '#6d4a32', 1);
      patch(0.42, 0.34, 0.16, 0.18, '#6d4a32', 1);
      patch(-0.3, 0.2, 0.15, 0.17, '#4b3123', 2);
      patch(0.34, -0.18, 0.17, 0.16, '#4b3123', 2);
      patch(-0.5, -0.28, 0.13, 0.17, '#8a6244', 1);
      return outline;
    },
  };

  const TONES_BASED = ['shag', 'sisal', 'gingham', 'chevron', 'lattice', 'greek', 'dots', 'sunburst', 'bands', 'petals', 'stripe', 'check', 'trellis'];
  /* Which design a rug is: the one chosen in the library, or the usual one for its shape. */
  function designOf(el) {
    const named = el.unit && el.unit.rug;
    if (named) return named;
    return { roundrug: 'jute', charcoalrug: 'charcoal', waverug: 'wave' }[el.style] || 'persian';
  }

  const hexes = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const toHex = (v) => `#${v.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`;
  const shade = (c, k) => toHex(hexes(c).map((v) => v * k));
  const mix = (a, b, t) => { const q = hexes(b); return toHex(hexes(a).map((v, i) => v + (q[i] - v) * t)); };

  function shapes(el) {
    const design = designOf(el), w = el.w, h = el.h, list = [];
    const field = hex(el.fill) ? el.fill : '';
    const colours = (el.unit && el.unit.colours) || '';
    const tone = TONES[colours] ? { ...TONES[colours], ...(field ? { ground: field } : {}) } : field && TONES_BASED.includes(design) ? { ...TONES.ivory, ground: field } : null;
    const random = dice(7 + design.length * 131);
    if (el.style === 'roundrug' || design === 'cowhide') {
      const rx = w / 2, ry = h / 2;
      const add = (c, p, z) => list.push({ c, p, z });
      const outline = (ROUND[design] || ROUND.jute)({ rx, ry, add, random, field, tone, colours });
      list.sort((a, b) => a.z - b.z);
      return { base: outline || ring(0, 0, rx, ry, 56), list };
    }
    const along = w >= h, L = along ? w : h, W = along ? h : w;
    const turn = (p) => (along ? p : p.map(([u, v]) => [v, u]));
    const add = (c, p, z) => list.push({ c, p: turn(p), z });
    const box = (x, y) => rect(-x, -y, x, y);
    /* Visits places all round a rectangle, evenly spaced, the corners included. */
    const frame = (x, y, gap, visit) => {
      const nx = Math.max(2, Math.round((2 * x) / gap)), ny = Math.max(2, Math.round((2 * y) / gap));
      let i = 0;
      for (let j = 0; j < nx; j++) visit(-x + (2 * x * j) / nx, -y, i++);
      for (let j = 0; j < ny; j++) visit(x, -y + (2 * y * j) / ny, i++);
      for (let j = 0; j < nx; j++) visit(x - (2 * x * j) / nx, y, i++);
      for (let j = 0; j < ny; j++) visit(-x, y - (2 * y * j) / ny, i++);
    };
    /* Tassels at the two ends; returns how much of the length they take. */
    let fringed = 0;
    const fringe = (colour) => {
      const deep = Math.min(0.065, L * 0.035), n = Math.max(8, Math.round(W / 0.035)), step = W / n;
      fringed = deep;
      for (let i = 0; i < n; i++) {
        const v = -W / 2 + (i + 0.5) * step;
        for (const s of [-1, 1]) {
          const lean = (random() - 0.5) * 0.012, long = deep * (0.82 + random() * 0.18);
          add(colour, [[s * (L / 2 - deep), v - step * 0.28], [s * (L / 2 - deep + long), v - step * 0.16 + lean], [s * (L / 2 - deep + long), v + step * 0.16 + lean], [s * (L / 2 - deep), v + step * 0.28]], -1);
        }
      }
      return deep;
    };
    (DESIGNS[design] || DESIGNS.persian)({ L, W, add, box, frame, fringe, random, field, tone, colours });
    list.sort((a, b) => a.z - b.z);
    const x = L / 2 - fringed;
    return { base: turn(rect(-x, -W / 2, x, W / 2)), list };
  }

  /* 3D: a thin slab with the pattern laid on top, one hair's height per layer. */
  function draw3d(k) {
    const { el, w, h, at, base, b3 } = k;
    const rug = shapes({ ...el, w, h });
    const world = (p) => p.map(([x, y]) => at(x, y));
    const mat = ['kilim', 'stripe', 'check', 'sisal', 'gingham'].includes(designOf(el)) ? 'weave' : 'carpet';
    const under = rug.list.length && rug.list[0].z >= 0 ? rug.list[0].c : '#d8cdb9';
    b3.prism(world(rug.base), base, base + 0.011, under, { flat: true, mat });
    let level = 0, last = null;
    for (const s of rug.list) {
      if (s.z !== last) { last = s.z; level++; }
      const top = base + 0.011 + Math.min(level, 24) * 0.00035;
      b3.prism(world(s.p), top - 0.0003, top, s.c, { flat: true, bare: true, mat });
    }
  }

  /* Plan: the same shapes, filled. In black and white only the main lines are kept. */
  function plan(ctx, el, w, h, colour) {
    const rug = shapes({ ...el, w, h });
    const path = (p) => { ctx.beginPath(); p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
    ctx.save();
    if (colour) {
      const paint = (s) => { ctx.fillStyle = s.c; path(s.p); ctx.fill(); };
      rug.list.filter((s) => s.z < 0).forEach(paint);
      rug.list.filter((s) => s.z >= 0).forEach(paint);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    path(rug.base); ctx.stroke();
    if (!colour) {
      ctx.lineWidth *= 0.6;
      rug.list.filter((s) => s.z >= 0 && Math.max(...s.p.map((p) => p[0])) - Math.min(...s.p.map((p) => p[0])) > Math.min(w, h) * 0.3).forEach((s) => { path(s.p); ctx.stroke(); });
    }
    ctx.restore();
  }

  const STYLES = ['rug', 'roundrug', 'charcoalrug', 'waverug'];
  const DRAW = Object.fromEntries(STYLES.map((s) => [s, ({ k }) => draw3d(k)])); // handed the builder's own kit
  const Rugs = { DRAW, STYLES, shapes, plan, designOf };

  if (typeof module !== 'undefined' && module.exports) module.exports = Rugs;
  else root.Rugs = Rugs;
})(this);
