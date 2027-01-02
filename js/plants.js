/* Plants and pots drawn here, in place of the downloaded ones that came through badly (white fringes, speckled
   or shattered leaves). Each is built as a small model of coloured triangles with its own ink lines, so the 3D view,
   the library pictures and the plan all treat it like any other model. Sizes are metres; y is up. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2, GOLDEN = 2.399963;
  const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const seedOf = (text) => [...String(text)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 2147483000, 7) + 1;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /* The direction at compass angle `turn`, raised by `up` radians. */
  const toward = (turn, up) => [Math.cos(turn) * Math.cos(up), Math.sin(up), Math.sin(turn) * Math.cos(up)];

  const GREEN = { deep: '#3e5c36', mid: '#557a43', light: '#6f9450', olive: '#8b9b74', sage: '#8fa38a', lime: '#85a63f', blue: '#8aa6a4', dark: '#33502f' };
  const BARK = '#7b6148', SOIL = '#4e3d2e';
  const POTS = { white: '#ebe7de', black: '#35332f', clay: '#b8714f', stone: '#8f8a82', concrete: '#b5b0a6', gold: '#b9964f', silver: '#b9bab8', cream: '#dfd5c2', glass: '#cfdcd8', basket: '#b99562' };

  /* The triangles and lines of one plant as they are made. */
  function sheet(seed) {
    const pos = [], col = [], edges = [], random = dice(seed);
    const tri = (a, b, c, colour) => { pos.push(...a, ...b, ...c); col.push(...rgb(colour)); };
    const quad = (a, b, c, d, colour) => { tri(a, b, c, colour); tri(a, c, d, colour); };
    const line = (a, b) => edges.push(...a, ...b);
    const between = (lo, hi) => lo + random() * (hi - lo);

    /* A round stem through some points, thinner toward its end. */
    const tube = (points, r0, r1, colour, sides = 5) => {
      const rings = points.map((p, i) => {
        const along = unit(add(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)], -1));
        const u = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(along, u);
        const r = r0 + ((r1 - r0) * i) / Math.max(1, points.length - 1);
        return Array.from({ length: sides }, (_, k) => add(add(p, u, Math.cos((k / sides) * TAU) * r), v, Math.sin((k / sides) * TAU) * r));
      });
      for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) quad(rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k], colour);
    };

    /* A shape turned about an upright axis: `profile` is [radius, height] from the bottom up. */
    const turned = (cx, cz, profile, colour, { sides = 16, square = false, ink = [], weave = '' } = {}) => {
      const n = square ? 4 : sides, start = square ? Math.PI / 4 : 0, wide = square ? Math.SQRT2 : 1;
      const ring = ([r, y]) => Array.from({ length: n }, (_, k) => { const a = start + (k / n) * TAU; return [cx + Math.cos(a) * r * wide, y, cz + Math.sin(a) * r * wide]; });
      const rings = profile.map(ring);
      for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) {
        const c = weave && (i + k) % 2 ? weave : colour;
        quad(rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k], c);
      }
      for (const i of ink) for (let k = 0; k < n; k++) line(rings[i][k], rings[i][(k + 1) % n]);
      if (square) for (let k = 0; k < n; k++) line(rings[0][k], rings[rings.length - 1][k]);
      return rings;
    };

    const SHAPES = {
      spear: (t) => Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.05)) ** 0.8,
      oval: (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
      heart: (t) => Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.18)) * (1 - t * 0.35),
      fiddle: (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * (0.62 + 0.45 * t),
      blade: (t) => (1 - t) ** 0.55 * (0.75 + 0.25 * Math.min(1, t * 4)),
    };
    /* One leaf, from `from` in the direction `dir`: folded a little along its midrib, bending down as it goes. */
    const leaf = (from, dir, length, width, colour, { shape = 'spear', droop = 0.25, fold = 0.18, steps = 6, ink = true, under, slits = false, rib, edge } = {}) => {
      const d = unit(dir);
      const side = unit(cross(d, Math.abs(d[1]) > 0.96 ? [1, 0, 0] : [0, 1, 0])), lift = unit(cross(side, d));
      const rows = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const mid = add(add(from, d, length * t), [0, -1, 0], droop * length * t * t);
        let half = (width / 2) * SHAPES[shape](t);
        if (slits && i > 2 && i < steps - 1 && i % 3 === 0) half *= 0.3; // the cuts in a monstera leaf
        rows.push([add(add(mid, side, -half), lift, half * fold), mid, add(add(mid, side, half), lift, half * fold)]);
      }
      const second = under || colour;
      for (let i = 0; i < steps; i++) {
        const [a, m, b] = rows[i], [c, n, e] = rows[i + 1];
        quad(a, m, n, c, colour); quad(m, b, e, n, second);
        if (edge) { quad(a, c, add(c, add(n, c, -1), 0.3), add(a, add(m, a, -1), 0.3), edge); quad(b, e, add(e, add(n, e, -1), 0.3), add(b, add(m, b, -1), 0.3), edge); }
        if (rib) quad(add(m, lift, 0.002), add(add(m, side, width * 0.035), lift, 0.002), add(add(n, side, width * 0.025), lift, 0.002), add(n, lift, 0.002), rib);
        if (ink) { line(a, c); line(b, e); }
      }
      if (ink) { line(rows[0][0], rows[0][2]); if (SHAPES[shape](1) > 0.05) line(rows[steps][0], rows[steps][2]); }
    };

    /* A frond: a curving rib with narrow leaflets down both sides. */
    const frond = (from, dir, length, colour, { droop = 0.5, pairs = 14, wide = 0.22, ink = false, second } = {}) => {
      const d = unit(dir), side = unit(cross(d, Math.abs(d[1]) > 0.96 ? [1, 0, 0] : [0, 1, 0]));
      const at = (t) => add(add(from, d, length * t), [0, -1, 0], droop * length * t * t);
      tube([0, 0.25, 0.5, 0.75, 1].map(at), length * 0.012, length * 0.003, '#6d7f42', 3);
      for (let i = 1; i <= pairs; i++) {
        const t = 0.12 + (0.86 * i) / pairs, p = at(t), along = unit(add(at(Math.min(1, t + 0.04)), at(t - 0.04), -1));
        const long = length * wide * Math.sin(Math.PI * Math.min(0.95, t * 0.9 + 0.08));
        for (const s of [-1, 1]) {
          const out = unit(add(add([side[0] * s, side[1] * s, side[2] * s], along, 0.75), [0, -1, 0], 0.25));
          const tip = add(p, out, long), waist = add(p, out, long * 0.4);
          const a = add(waist, along, long * 0.075), b = add(waist, along, -long * 0.075);
          const c = i % 2 && second ? second : colour;
          quad(p, a, tip, b, c);
          if (ink) { line(p, a); line(a, tip); line(tip, b); }
        }
      }
    };

    /* A flower: petals about a centre, facing up and a little outward. */
    const bloom = (at, r, colour) => {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU, p = [at[0] + Math.cos(a) * r, at[1] + r * 0.25, at[2] + Math.sin(a) * r];
        const q = [at[0] + Math.cos(a - 0.5) * r * 0.62, at[1] + r * 0.12, at[2] + Math.sin(a - 0.5) * r * 0.62];
        const s = [at[0] + Math.cos(a + 0.5) * r * 0.62, at[1] + r * 0.12, at[2] + Math.sin(a + 0.5) * r * 0.62];
        quad(at, q, p, s, colour); line(q, p); line(p, s);
      }
      turned(at[0], at[2], [[r * 0.28, at[1]], [r * 0.18, at[1] + r * 0.3], [0.001, at[1] + r * 0.36]], '#d9a92f', { sides: 8 });
    };
    return { pos, col, edges, random, between, tri, quad, line, tube, turned, leaf, frond, bloom };
  }

  /* ---------- pots and stands ---------- */
  /* A pot with its soil; returns the height of the soil. `y` is where it stands. */
  function pot(s, style, colour, r, h, y = 0, cx = 0, cz = 0) {
    const C = POTS[colour] || colour;
    if (style === 'none') return y + 0.01;
    const profiles = {
      round: [[r * 0.7, y], [r * 0.82, y + h * 0.3], [r, y + h]],
      belly: [[r * 0.6, y], [r * 0.95, y + h * 0.18], [r * 1.08, y + h * 0.5], [r, y + h * 0.82], [r * 0.86, y + h]],
      tall: [[r * 0.62, y], [r * 0.78, y + h * 0.45], [r, y + h]],
      drum: [[r * 0.94, y], [r, y + h * 0.06], [r, y + h]],
      bowl: [[r * 0.45, y], [r * 0.85, y + h * 0.35], [r, y + h]],
      square: [[r * 0.72, y], [r, y + h]],
      basket: [[r * 0.7, y], [r * 0.9, y + h * 0.17], [r * 1.02, y + h * 0.34], [r * 1.06, y + h * 0.5], [r * 1.04, y + h * 0.67], [r, y + h * 0.84], [r * 0.94, y + h]],
    };
    const profile = profiles[style] || profiles.round, top = profile[profile.length - 1][0];
    const square = style === 'square';
    s.turned(cx, cz, profile, C, { square, ink: [0, profile.length - 1], weave: style === 'basket' ? '#a27f4f' : '' });
    s.turned(cx, cz, [[top, y + h], [top * 0.9, y + h + 0.004]], C, { square }); // the lip
    s.turned(cx, cz, [[top * 0.9, y + h + 0.004], [top * 0.88, y + h - h * 0.08]], C, { square, ink: [0] });
    s.turned(cx, cz, [[top * 0.89, y + h - h * 0.07], [0.001, y + h - h * 0.05]], SOIL, { square });
    return y + h - h * 0.06;
  }
  /* What a pot is raised on; returns the height its pot stands at. */
  function stand(s, kind, r, h) {
    if (!kind) return 0;
    const colour = { wood: '#a9825a', metal: '#2f2d2a', gold: '#b9964f' }[kind], legs = kind === 'wood' ? 4 : 3, thick = kind === 'wood' ? Math.max(0.012, r * 0.1) : Math.max(0.006, r * 0.04);
    for (let k = 0; k < legs; k++) {
      const a = (k / legs) * TAU + 0.6, at = (q, y) => [Math.cos(a) * r * q, y, Math.sin(a) * r * q];
      s.tube([at(1.18, 0), at(1.02, h), at(1.03, h * 1.5)], thick, thick, colour, 4);
      s.line(at(1.18, 0), at(1.02, h));
    }
    for (let k = 0; k < 16; k++) s.tube([[Math.cos((k / 16) * TAU) * r, h, Math.sin((k / 16) * TAU) * r], [Math.cos(((k + 1) / 16) * TAU) * r, h, Math.sin(((k + 1) / 16) * TAU) * r]], thick * 0.8, thick * 0.8, colour, 4);
    return h;
  }

  /* ---------- the plants ---------- */
  /* Each takes the sheet, where its soil is (y), how far out (R) and how high (H, above the soil) it may reach. */
  const KINDS = {
    /* Big leaves each on its own stalk, out of the soil. */
    broad(s, { y, R, H }, { n = 14, shape = 'spear', long = 0.62, wide = 0.42, colour = GREEN.mid, under = GREEN.deep, up = 0.55, droop = 0.35, slits = false, rib, stalk = '#6f8a47', edge }) {
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, turn = i * GOLDEN + s.between(-0.25, 0.25);
        const rise = H * (0.12 + 0.62 * f), out = R * (0.45 - 0.3 * f);
        const tip = [Math.cos(turn) * out, y + rise, Math.sin(turn) * out];
        s.tube([[Math.cos(turn) * R * 0.04, y, Math.sin(turn) * R * 0.04], [tip[0] * 0.45, y + rise * 0.65, tip[2] * 0.45], tip], R * 0.018, R * 0.01, stalk, 4);
        const long_ = Math.max(R, H * 0.55) * long * s.between(0.82, 1.08);
        s.leaf(tip, toward(turn, up * (0.3 + f * 1.4) + s.between(-0.15, 0.15)), long_, long_ * wide * s.between(0.9, 1.1), colour, { shape, under, droop: droop * (1.3 - f), slits, rib, edge, steps: slits ? 11 : 6 });
      }
    },
    /* A trunk or three with a crown of separate leaves. */
    tree(s, { y, R, H }, { n = 110, shape = 'oval', long = 0.16, wide = 0.66, colour = GREEN.mid, under = GREEN.deep, low = 0.32, trunks = 1, ink = true, droop = 0.2, bark = BARK }) {
      const crown = y + H * (low + (1 - low) / 2), tall = (H * (1 - low)) / 2;
      for (let t = 0; t < trunks; t++) {
        const a = (t / trunks) * TAU + 0.7, lean = trunks > 1 ? R * 0.22 : R * 0.05;
        const top = [Math.cos(a) * lean, crown, Math.sin(a) * lean];
        s.tube([[Math.cos(a) * R * 0.05 * (trunks - 1), y, Math.sin(a) * R * 0.05 * (trunks - 1)], [top[0] * 0.3, y + (crown - y) * 0.5, top[2] * 0.3], top], Math.max(0.008, H * 0.022), Math.max(0.004, H * 0.009), bark, 6);
        for (let b = 0; b < 4; b++) {
          const turn = b * GOLDEN + t, from = [top[0] * 0.7, y + H * (low + 0.06 * b), top[2] * 0.7];
          s.tube([from, add(from, toward(turn, 0.85), Math.min(R, H * 0.3) * 0.8)], Math.max(0.004, H * 0.009), 0.003, bark, 4);
        }
      }
      for (let i = 0; i < n; i++) { // leaves through an egg-shaped crown, more of them toward its outside
        const v = 1 - (2 * (i + 0.5)) / n, turn = i * GOLDEN, ring = Math.sqrt(1 - v * v), deep = s.between(0.35, 0.92);
        const from = [Math.cos(turn) * ring * R * deep, crown + v * tall * deep, Math.sin(turn) * ring * R * deep];
        const size = Math.max(R, tall) * long * s.between(0.8, 1.2);
        s.leaf(from, toward(turn + s.between(-0.9, 0.9), v * 0.7 + s.between(-0.4, 0.5)), size, size * wide, i % 3 ? colour : under, { shape, droop, under: i % 3 ? under : colour, ink, steps: 3 });
      }
    },
    /* Stiff leaves out of one point: agave, aloe, yucca. */
    rosette(s, { y, R, H }, { n = 34, colour = GREEN.blue, under, wide = 0.17, edge, heads = 1, trunk = 0, droop = 0.05 }) {
      for (let h = 0; h < heads; h++) {
        const a = h * GOLDEN, off = heads > 1 ? R * 0.34 : 0;
        const c = [Math.cos(a) * off, y + H * trunk * (heads > 1 ? 1 - h * 0.28 : 1), Math.sin(a) * off];
        if (trunk) s.tube([[c[0] * 0.3, y, c[2] * 0.3], [c[0] * 0.8, (y + c[1]) / 2, c[2] * 0.8], c], Math.max(0.012, R * 0.07), Math.max(0.01, R * 0.05), BARK, 6);
        const reach = heads > 1 ? R * 0.68 : R, rise = H * (1 - trunk);
        for (let i = 0; i < n; i++) {
          const f = (i + 0.5) / n, turn = i * GOLDEN, up = 0.15 + f * 1.3;
          const long = Math.min(reach / Math.max(0.35, Math.cos(up)), Math.max(0.05, rise) / Math.max(0.35, Math.sin(up))) * s.between(0.85, 1.02);
          s.leaf(c, toward(turn, up), long, Math.max(0.012, long * wide), i % 2 ? colour : under || colour, { shape: 'blade', droop: droop * (1 - f), fold: 0.45, steps: 4, edge, under: under || colour });
        }
      }
    },
    /* Tall upright swords: a snake plant. */
    swords(s, { y, R, H }, { n = 13 }) {
      for (let i = 0; i < n; i++) {
        const turn = i * GOLDEN, out = R * 0.5 * Math.sqrt((i + 0.5) / n);
        const long = H * (1 - (out / R) * 0.55) * s.between(0.78, 1);
        s.leaf([Math.cos(turn) * out * 0.7, y, Math.sin(turn) * out * 0.7], toward(turn, 1.42 - (out / R) * 0.5), long, Math.min(R * 0.7, long * 0.16), '#46653c', { shape: 'blade', droop: 0.02, fold: 0.3, edge: '#b8b45e', under: '#567a48', steps: 5 });
      }
    },
    ferns(s, { y, R, H }, { n = 22, colour = GREEN.light, second = GREEN.mid, pairs = 13 }) {
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, turn = i * GOLDEN, up = 0.25 + f * 1.15;
        const long = Math.min(R * 1.25 / Math.max(0.45, Math.cos(up)), H * 1.25) * s.between(0.85, 1.08);
        s.frond([Math.cos(turn) * R * 0.05, y, Math.sin(turn) * R * 0.05], toward(turn, up), long, i % 2 ? colour : second, { droop: 0.7 * (1 - f) + 0.12, pairs, wide: 0.2 });
      }
    },
    /* Canes carrying fronds: indoor palms. */
    palm(s, { y, R, H }, { canes = 3, fronds = 8, colour = GREEN.mid, second = GREEN.light, trunk = 0.45 }) {
      for (let c = 0; c < canes; c++) {
        const a = c * GOLDEN, off = canes > 1 ? R * 0.14 : 0;
        const top = [Math.cos(a) * off * 1.7, y + H * trunk * (1 - (c / canes) * 0.5), Math.sin(a) * off * 1.7];
        s.tube([[Math.cos(a) * off * 0.4, y, Math.sin(a) * off * 0.4], top], Math.max(0.008, R * 0.035), Math.max(0.006, R * 0.024), '#8c8250', 5);
        for (let i = 0; i < fronds; i++) {
          const f = (i + 0.5) / fronds, turn = i * GOLDEN + c * 1.3, up = 0.2 + f * 1.1;
          const long = Math.min((R * 1.1) / Math.max(0.45, Math.cos(up)), (y + H - top[1]) * 1.25) * s.between(0.88, 1.08);
          s.frond(top, toward(turn, up), long, colour, { droop: 0.55 * (1 - f) + 0.1, pairs: 12, wide: 0.24, second });
        }
      }
    },
    bamboo(s, { y, R, H }) {
      for (let c = 0; c < 9; c++) {
        const a = c * GOLDEN, out = R * 0.55 * Math.sqrt((c + 0.5) / 9), tall = H * s.between(0.72, 0.97);
        const x = Math.cos(a) * out, z = Math.sin(a) * out;
        for (let k = 0; k < 7; k++) {
          const y0 = y + (tall * k) / 7, y1 = y + (tall * (k + 1)) / 7 - 0.008;
          s.tube([[x, y0, z], [x, y1, z]], Math.max(0.009, H * 0.006), Math.max(0.008, H * 0.0055), k % 2 ? '#a9a35c' : '#b5ae66', 6);
          if (k > 2) for (let l = 0; l < 3; l++) {
            const turn = (k * 3 + l) * GOLDEN + c;
            s.leaf([x, y1, z], toward(turn, s.between(-0.1, 0.6)), Math.max(0.1, H * 0.075), Math.max(0.018, H * 0.012), l % 2 ? GREEN.light : GREEN.mid, { droop: 0.45, steps: 3, ink: l === 0 });
          }
        }
      }
    },
    cactus(s, { y, R, H }, { arms = 2 }) {
      const column = (x, z, y0, y1, r) => {
        const rise = y1 - y0 - r, ribs = 10;
        const profile = [[r * 0.9, y0], [r, y0 + rise * 0.3], [r, y0 + rise], [r * 0.82, y0 + rise + r * 0.6], [r * 0.45, y0 + rise + r * 0.92], [0.001, y1]];
        const rings = profile.map(([rr, yy]) => Array.from({ length: ribs * 2 }, (_, k) => { const a = (k / (ribs * 2)) * TAU, q = rr * (k % 2 ? 0.82 : 1); return [x + Math.cos(a) * q, yy, z + Math.sin(a) * q]; }));
        for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < ribs * 2; k++) {
          s.quad(rings[i][k], rings[i][(k + 1) % (ribs * 2)], rings[i + 1][(k + 1) % (ribs * 2)], rings[i + 1][k], (k >> 1) % 2 ? '#5d7f4c' : '#537246');
          if (k % 2 === 0) s.line(rings[i][k], rings[i + 1][k]);
        }
      };
      column(0, 0, y, y + H, R * 0.34);
      for (let i = 0; i < arms; i++) {
        const a = 0.75 + i * Math.PI, x = Math.cos(a) * R * 0.72, z = Math.sin(a) * R * 0.72, from = y + H * (0.28 + i * 0.18);
        s.tube([[x * 0.35, from, z * 0.35], [x * 0.85, from, z * 0.85], [x, from + H * 0.07, z]], R * 0.17, R * 0.17, '#537246', 8);
        column(x, z, from + H * 0.03, from + H * 0.38, R * 0.19);
      }
    },
    /* Stems that spill over the edge of the pot and hang. */
    trailing(s, { y, R, H, drop }, { n = 13, colour = GREEN.light, under = GREEN.mid, size = 0.16 }) {
      const leafSize = Math.max(0.045, Math.min(0.11, R * size * 1.6));
      for (let i = 0; i < 26; i++) { // a mound over the pot
        const turn = i * GOLDEN, f = (i + 0.5) / 26;
        const from = [Math.cos(turn) * R * 0.3 * (1 - f * 0.7), y + H * 0.45 * f, Math.sin(turn) * R * 0.3 * (1 - f * 0.7)];
        s.leaf(from, toward(turn, 0.2 + f), leafSize, leafSize * 0.8, i % 2 ? colour : under, { shape: 'heart', droop: 0.35, steps: 4 });
      }
      for (let i = 0; i < n; i++) {
        const turn = (i / n) * TAU + s.between(-0.2, 0.2), reach = R * s.between(0.62, 0.95), fall = Math.max(0.05, drop) * s.between(0.4, 1);
        const at = (t) => [Math.cos(turn) * reach * Math.min(1, t * 1.6) , y + H * 0.22 * Math.sin(Math.min(1, t * 2) * Math.PI) - fall * Math.max(0, t - 0.3) / 0.7, Math.sin(turn) * reach * Math.min(1, t * 1.6)];
        const points = Array.from({ length: 9 }, (_, k) => at(k / 8));
        s.tube(points, 0.004, 0.003, '#5f7a3c', 3);
        for (let k = 1; k <= 8; k++) s.leaf(points[k], toward(turn + (k % 2 ? 1.1 : -1.1), s.between(-0.7, 0.1)), leafSize * (1 - k * 0.04), leafSize * 0.75 * (1 - k * 0.04), k % 2 ? colour : under, { shape: 'heart', droop: 0.3, steps: 3 });
      }
    },
    /* Stems of small leaves with flower heads among them. */
    flowers(s, { y, R, H }, { colours = ['#d8778c', '#f1ece0', '#e4a23f'], n = 9, leaves = 70 }) {
      KINDS.tree(s, { y: y - H * 0.02, R: R * 0.9, H: H * 0.7 }, { n: leaves, long: 0.34, wide: 0.55, low: 0.05, trunks: 1, colour: GREEN.mid });
      for (let i = 0; i < n; i++) {
        const turn = i * GOLDEN, out = R * 0.82 * Math.sqrt((i + 0.5) / n);
        const at = [Math.cos(turn) * out, y + H * (0.92 - 0.3 * (out / R)) * s.between(0.9, 1), Math.sin(turn) * out];
        s.tube([[at[0] * 0.2, y, at[2] * 0.2], at], 0.004, 0.003, '#5f7a3c', 3);
        s.bloom(at, Math.max(0.022, R * 0.14), colours[i % colours.length]);
      }
    },
    herbs(s, { y, R, H, D }) {
      for (let c = 0; c < 5; c++) {
        const x = -R * 0.8 + (R * 1.6 * c) / 4, tone = [GREEN.mid, GREEN.light, GREEN.sage, GREEN.deep, GREEN.lime][c];
        for (let i = 0; i < 30; i++) {
          const turn = i * GOLDEN, f = (i + 0.5) / 30, out = Math.min(R * 0.2, D * 0.4);
          s.leaf([x + Math.cos(turn) * out * 0.5 * (1 - f), y + H * 0.8 * f, Math.sin(turn) * out * 0.5 * (1 - f)], toward(turn, 0.2 + f), Math.max(0.03, H * 0.28), Math.max(0.018, H * 0.16) * (c % 2 ? 1 : 0.6), tone, { shape: 'oval', steps: 3, droop: 0.2, ink: i % 3 === 0 });
        }
      }
    },
    eucalyptus(s, { y, R, H }, { n = 7, colour = GREEN.sage }) {
      for (let i = 0; i < n; i++) {
        const turn = i * GOLDEN, out = R * s.between(0.35, 0.9), tall = H * s.between(0.65, 1);
        const at = (t) => [Math.cos(turn) * out * t * t, y + tall * t, Math.sin(turn) * out * t * t];
        s.tube([0, 0.33, 0.66, 1].map(at), 0.004, 0.002, '#8a7a5c', 3);
        for (let k = 3; k <= 10; k++) for (const side of [-1, 1]) {
          const size = Math.max(0.025, H * 0.085) * (1.15 - k * 0.05);
          s.leaf(at(k / 10), toward(turn + side * 1.55, 0.25), size, size * 0.9, k % 2 ? colour : '#7d937b', { shape: 'oval', steps: 3, droop: 0.15 });
        }
      }
    },
    grasses(s, { y, R, H }) {
      for (let i = 0; i < 26; i++) {
        const turn = i * GOLDEN, out = R * s.between(0.3, 1), tall = H * s.between(0.65, 1);
        const top = [Math.cos(turn) * out, y + tall, Math.sin(turn) * out];
        s.tube([[0, y, 0], [top[0] * 0.3, y + tall * 0.6, top[2] * 0.3], top], 0.0025, 0.0015, '#b3955f', 3);
        if (i % 2) for (let k = 0; k < 7; k++) s.leaf(add(top, [0, -1, 0], k * H * 0.025), toward(turn + k * GOLDEN, 0.9), H * 0.09, H * 0.014, '#d8c39a', { steps: 2, ink: false, droop: 0.3 });
        else s.leaf([0, y, 0], toward(turn, 1.1), tall * 0.85, 0.012, '#a98d55', { steps: 5, droop: 0.35, ink: false });
      }
    },
  };

  /* ---------- which plant each model becomes ---------- */
  /* [kind, what it takes, pot: [shape, colour], stand] */
  const P = (kind, opts = {}, potted = ['round', 'white'], on = '') => ({ kind, opts, pot: potted, stand: on });
  const fig = { n: 70, shape: 'fiddle', long: 0.33, wide: 0.72, colour: '#4a6b38', under: '#39562f', low: 0.3 };
  const monstera = { n: 15, shape: 'heart', long: 0.58, wide: 0.82, slits: true, colour: '#4c7a3c', under: '#3c6432', up: 0.45 };
  const paradise = { n: 12, shape: 'spear', long: 0.7, wide: 0.34, up: 0.85, droop: 0.2, rib: '#9fb36a', colour: '#4f7440', under: '#45683a' };
  const calathea = { n: 20, shape: 'oval', long: 0.46, wide: 0.6, rib: '#b9c79a', colour: '#54723f', under: '#3f5a33', edge: '#2f4a2b' };
  const dumb = { n: 18, shape: 'spear', long: 0.52, wide: 0.48, colour: '#b7c98b', under: '#a9bd7c', edge: '#3f6134', rib: '#e1e6c6' };
  const lily = { n: 20, shape: 'spear', long: 0.55, wide: 0.34, up: 0.6, droop: 0.5 };
  const bushy = { n: 24, shape: 'oval', long: 0.42, wide: 0.55 };
  const agave = { n: 30, colour: '#8ea9a8', under: '#7b9899', wide: 0.2 };
  const DESIGNS = {
    'real-potted_plant_01': P('tree', { n: 130, long: 0.2, low: 0.4 }, ['round', 'clay']),
    'real-potted_plant_02': P('broad', bushy, ['round', 'clay']),
    'built-snake_plant': P('swords', {}, ['round', 'clay']),
    'real-q_cactus': P('cactus', { arms: 2 }, ['round', 'black']),
    'real-potted_plant_04': P('rosette', { n: 30, colour: '#5f8a55', under: '#77a064', wide: 0.2, edge: '#cfd6b8' }, ['bowl', 'white']),
    'built-bamboo': P('bamboo', {}, ['square', 'black']),
    'built-olive_pot': P('tree', { n: 420, shape: 'spear', long: 0.15, wide: 0.28, colour: GREEN.olive, under: '#73855f', low: 0.45, trunks: 3, ink: false, bark: '#8a7862' }, ['round', 'clay']),
    'built-palm_pot': P('palm', { canes: 3, fronds: 7 }, ['round', 'clay']),
    'built-trailing': P('trailing', {}, ['round', 'clay']),
    'built-herb_box': P('herbs', {}, ['box', '#a9764a']),
    'furn-rm_palm_white_pot': P('palm', { canes: 3, fronds: 7, colour: '#40622f' }, ['belly', 'white']),
    'furn-rm_plant_wood_stand': P('swords', { n: 10 }, ['drum', 'white'], 'wood'),
    'furn-rm_plant_concrete_pot': P('broad', { ...calathea, n: 14 }, ['drum', 'concrete'], 'metal'),
    'furn-rm_plant_white_pot': P('broad', { ...dumb, n: 16 }, ['belly', 'white']),
    'furn-rm_plant_gold_stand': P('rosette', { n: 60, colour: '#557f2e', under: '#6a9539', wide: 0.07, droop: 0.35 }, ['drum', 'gold'], 'gold'),
    'furn-rm_plant_broad_leaf_glass_pot': P('broad', { n: 16, long: 0.66, wide: 0.4, colour: '#2f5a32', under: '#284d2b', rib: '#9ab77a' }, ['round', 'glass']),
    'furn-rm_potted_tree_orange_flowers': P('flowers', { colours: ['#d9822f', '#e59a3c'], n: 14, leaves: 110 }, ['drum', 'white'], 'metal'),
    'furn-rm_plant_small_black_pot': P('broad', { ...bushy, n: 16 }, ['drum', 'black']),
    'furn-rm_ferns_two_grey_pots': P('ferns', { n: 18, pairs: 10, colour: '#83a86a', second: '#6d9457', pair: true }, ['tall', 'stone']),
    'furn-rm_plant_spiky_white_pot': P('rosette', { n: 34, colour: '#9aab3c', under: '#b4bf55', wide: 0.16, droop: 0.2 }, ['round', 'white']),
    'furn-rm_tree_slim_white_pot': P('tree', { n: 300, shape: 'spear', long: 0.19, wide: 0.24, colour: '#5d7d48', under: '#46633a', low: 0.42, trunks: 3, ink: false }, ['belly', 'white']),
    'furn-rm_palm_square_grey_pot': P('rosette', { n: 46, colour: '#6f9447', under: '#5d8040', wide: 0.075, heads: 3, trunk: 0.5, droop: 0.45 }, ['square', 'stone']),
    'furn-rm_monstera_black_pot': P('broad', monstera, ['round', 'black']),
    'furn-rm_areca_palm_black_pot': P('palm', { canes: 4, fronds: 7 }, ['round', 'black']),
    'furn-rm_ficus_black_pot': P('tree', { n: 150, long: 0.2, wide: 0.58, colour: '#3b5c33', under: '#2f4b2b', low: 0.28 }, ['round', 'black']),
    'furn-rm_hanging_plant_rope': P('trailing', { n: 9 }, ['bowl', 'stone'], 'rope'),
    'furn-rm_pot_woven_basket': P('empty', {}, ['basket', 'basket']),
    'furn-rm_pot_tall_black': P('empty', {}, ['tall', 'black']),
    'furn-rm_trailing_pothos': P('trailing', { n: 11 }, ['drum', 'black']),
    'furn-rm_agave_stone_pot_large': P('rosette', agave, ['belly', 'stone']),
    'furn-rm_agave_stone_pot_small': P('rosette', { ...agave, n: 24 }, ['belly', 'stone']),
    'furn-rm_peace_lily_stone_pot': P('broad', lily, ['belly', 'stone']),
    'furn-rm_plant_bushy_stone_pot': P('broad', bushy, ['belly', 'stone']),
    'furn-rm_birds_nest_fern_pot': P('rosette', { n: 20, colour: '#9bb84e', under: '#86a843', wide: 0.24, droop: 0.3 }, ['belly', 'stone']),
    'furn-rm_dieffenbachia_pot': P('broad', dumb, ['belly', 'cream']),
    'furn-rm_snake_plant_pot': P('swords', { n: 9 }, ['belly', 'stone']),
    'furn-rm_red_leaf_plant_pot': P('broad', { n: 18, shape: 'heart', long: 0.46, wide: 0.66, colour: '#a94a5f', under: '#86374c', rib: '#d88f9c' }, ['belly', 'stone']),
    'furn-rm_cactus_stone_pot': P('cactus', { arms: 2 }, ['belly', 'stone']),
    'furn-rm_calathea_black_pot': P('broad', calathea, ['round', 'black']),
    'furn-rm_yucca_tree': P('rosette', { n: 40, colour: '#587540', under: '#4a6536', wide: 0.08, heads: 2, trunk: 0.55, droop: 0.3 }, ['round', 'cream']),
    'furn-rm_tall_palm_stone_planter': P('palm', { canes: 3, fronds: 6, trunk: 0.66 }, ['square', 'stone']),
    'furn-rm_dracaena_silver_pot': P('rosette', { n: 32, colour: '#5f8450', under: '#4d7043', wide: 0.1, heads: 3, trunk: 0.6, droop: 0.3 }, ['drum', 'silver']),
    'furn-rm_eucalyptus_white_jars': P('eucalyptus', { jars: true }, ['belly', 'white']),
    'furn-rm_bird_of_paradise': P('broad', paradise, ['round', 'white']),
    'furn-rm_hanging_pothos_long': P('trailing', { n: 12 }, ['bowl', 'black'], 'rope'),
    'furn-rm_pothos_black_bowl': P('trailing', { n: 12 }, ['bowl', 'black']),
    'furn-rm_fiddle_leaf_fig_tree': P('tree', fig, ['round', 'white']),
    'furn-rm_aloe_concrete_pot': P('rosette', { n: 18, colour: '#7b9a6a', under: '#8dab7a', wide: 0.17, edge: '#c9d3ae' }, ['drum', 'concrete']),
    'furn-rm_plant_white_pot_wood_stand': P('broad', { ...calathea, n: 22, colour: '#8aaa62', under: '#749551' }, ['drum', 'white'], 'wood'),
    'furn-rm_banana_plant_young': P('broad', { ...paradise, n: 9, wide: 0.44, up: 0.55, droop: 0.4 }, ['basket', 'basket']),
    'furn-rm_rubber_plant_no_pot': P('tree', { n: 46, long: 0.4, wide: 0.62, colour: '#4c7340', under: '#3a5a33', low: 0.1 }, ['round', 'black']),
    'furn-rm_palm_small_no_pot': P('palm', { canes: 2, fronds: 7, trunk: 0.2 }, ['drum', 'white']),
    'furn-rm_palm_kentia_no_pot': P('palm', { canes: 2, fronds: 8, trunk: 0.3 }, ['basket', 'basket']),
    'furn-rm_plant_white_bowl_wire_stand': P('broad', { ...bushy, n: 18, long: 0.55 }, ['bowl', 'white'], 'metal'),
    'furn-rm_fern_white_pot_wide': P('ferns', { n: 26 }, ['round', 'white']),
    'furn-rm_fern_small_woven_basket': P('ferns', { n: 16, pairs: 8 }, ['basket', 'basket']),
    'furn-rm_pothos_small_black_pot': P('trailing', { n: 9, size: 0.2 }, ['drum', 'black']),
    'furn-rm_plant_small_bushy_white_pot': P('tree', { n: 90, long: 0.28, low: 0.05, ink: false, colour: '#6e9155' }, ['round', 'white']),
    'furn-rm_plant_small_tall_white_planter': P('rosette', { n: 20, colour: '#527c3c', under: '#669148', wide: 0.2, droop: 0.2 }, ['tall', 'white']),
    'furn-rm_areca_palm_no_pot': P('palm', { canes: 4, fronds: 7, trunk: 0.35 }, ['round', 'cream']),
    'furn-rm_flowering_plants_bowl_wire_stand': P('flowers', { n: 9 }, ['bowl', 'white'], 'metal'),
    'furn-rm_plant_leafy_white_pot_black_stand': P('broad', { n: 18, shape: 'heart', long: 0.44, wide: 0.8, colour: '#79a648', under: '#658f3c' }, ['drum', 'white'], 'metal'),
    'furn-rm_plant_tall_grey_stone_pot': P('tree', { ...fig, n: 55, low: 0.2 }, ['belly', 'stone']),
    'furn-rm_dieffenbachia_grey_pot': P('broad', { ...dumb, n: 14, up: 0.8 }, ['belly', 'stone']),
    'furn-rm_bird_of_paradise_no_pot': P('broad', paradise, ['belly', 'stone']),
    'furn-rm_snake_plant_tall_grey_pot': P('swords', { n: 11 }, ['belly', 'stone']),
    'furn-rm_plant_feathery_grey_pot': P('ferns', { n: 14, pairs: 16, colour: '#97a843', second: '#7f9438' }, ['belly', 'stone']),
    'furn-rm_hanging_plant_macrame_basket': P('trailing', { n: 7, size: 0.22 }, ['bowl', 'cream'], 'macrame'),
    'furn-rm_plant_small_grey_stone_pot': P('broad', { ...calathea, n: 11, colour: '#8cae58', under: '#749549' }, ['belly', 'stone']),
    'furn-rm_dried_grass_fern_black_bottle': P('grasses', {}, ['bottle', 'black']),
    'furn-rm_flower_bed_mixed': P('bed', {}, ['bed']),
    // vases of flowers and dried grass
    'furn-rm_vases_white_flowers': P('flowers', { colours: ['#f6f2ea', '#efe9dd'], n: 11, leaves: 50 }, ['belly', 'white']),
    'furn-rm_vase_blossom_branch': P('flowers', { colours: ['#e8a9b8', '#f3cdd6'], n: 14, leaves: 26 }, ['tall', 'white']),
    'furn-rm_blossom_vase_candles': P('flowers', { colours: ['#f6f2ea', '#f0dde2'], n: 18, leaves: 60 }, ['belly', 'white']),
    'furn-rm_vase_wild_flowers': P('flowers', { colours: ['#d8778c', '#f1ece0', '#e4a23f', '#8f86c4'], n: 16, leaves: 80 }, ['tall', 'glass']),
    'furn-rm_dried_flowers_vase': P('flowers', { colours: ['#d9c29a', '#c9a97c', '#e7d9bb'], n: 16, leaves: 24 }, ['belly', 'stone']),
    'furn-rm_dried_grass_black_stand': P('grasses', {}, ['tall', 'black']),
    'real-planter_box_01': P('herbs', {}, ['box', '#8a6a4c']),
    'built-tree': P('tree', { n: 620, long: 0.13, wide: 0.66, low: 0.34, ink: false, colour: '#5c8448', under: '#466a3a' }, ['none']),
    'built-tree_small': P('tree', { n: 380, long: 0.15, wide: 0.66, low: 0.3, ink: false, colour: '#6a9150', under: '#507540' }, ['none']),
    'built-tree_palm': P('palm', { canes: 1, fronds: 13, trunk: 0.74 }, ['none']),
    // drawn styles that are not downloaded models
    'style-monstera': P('broad', monstera, ['round', 'cream']),
    'style-fern': P('ferns', {}, ['round', 'white']),
    'style-flowering': P('flowers', {}, ['round', 'cream']),
    'style-fig': P('tree', fig, ['round', 'white']),
  };

  const made = new Map();
  const has = (id) => Object.prototype.hasOwnProperty.call(DESIGNS, id);

  /* The model for `id` at the given size: the same shape every time, filling exactly that box. */
  function make(id, dims, name = '') {
    const key = `${id}|${dims.w.toFixed(3)}|${dims.h.toFixed(3)}|${dims.d.toFixed(3)}`;
    if (made.has(key)) return made.get(key);
    const spec = DESIGNS[id];
    if (!spec) return null;
    const s = sheet(seedOf(id)), { w, h, d } = dims;
    const R = Math.min(w, d) / 2, [shape, colour] = spec.pot;
    const hanging = spec.stand === 'rope' || spec.stand === 'macrame';
    let potR = Math.min(R * 0.55, Math.max(R * 0.3, h * 0.13)), potH = Math.min(h * 0.3, potR * 1.7);
    if (shape === 'tall') potH = Math.min(h * 0.4, potR * 2.6);
    if (shape === 'none') { potR = 0; potH = 0; }

    if (spec.kind === 'empty') pot(s, shape, colour, R * 0.92, h, 0);
    else if (shape === 'bed') { // a low bed of mixed planting
      s.turned(0, 0, [[0.5, 0], [0.5, 0.05]], '#8a6a4c', { square: true, ink: [1] });
      for (let i = 0; i < 32; i++) {
        const x = s.between(-0.46, 0.46) * (w / d), z = s.between(-0.46, 0.46);
        const part = sheet(seedOf(`${id}${i}`));
        if (i % 3 === 0) KINDS.flowers(part, { y: 0.03, R: 0.1, H: 0.22 }, { n: 4, leaves: 12, colours: ['#d8778c', '#f1ece0', '#9a86b8', '#e4a23f'].slice(i % 4) });
        else KINDS.tree(part, { y: 0.02, R: 0.11, H: 0.17 }, { n: 20, long: 0.5, low: 0, ink: false, colour: [GREEN.mid, GREEN.light, GREEN.sage][i % 3] });
        for (let k = 0; k < part.pos.length; k += 3) s.pos.push(part.pos[k] + x, part.pos[k + 1], part.pos[k + 2] + z);
        for (const c of part.col) s.col.push(c);
      }
    } else if (shape === 'box') { // a long trough
      const tall = h * 0.5, hw = w / 2, hd = d / 2, C = colour;
      const face = (a, b, c, e, tone) => { s.quad(a, b, c, e, tone); s.line(a, b); s.line(b, c); s.line(c, e); s.line(e, a); };
      face([-hw, 0, hd], [hw, 0, hd], [hw, tall, hd], [-hw, tall, hd], C);
      face([hw, 0, -hd], [-hw, 0, -hd], [-hw, tall, -hd], [hw, tall, -hd], C);
      face([hw, 0, hd], [hw, 0, -hd], [hw, tall, -hd], [hw, tall, hd], C);
      face([-hw, 0, -hd], [-hw, 0, hd], [-hw, tall, hd], [-hw, tall, -hd], C);
      s.quad([-hw + 0.02, tall * 0.9, -hd + 0.02], [hw - 0.02, tall * 0.9, -hd + 0.02], [hw - 0.02, tall * 0.9, hd - 0.02], [-hw + 0.02, tall * 0.9, hd - 0.02], SOIL);
      KINDS.herbs(s, { y: tall * 0.9, R: hw, H: h - tall * 0.9, D: d });
    } else if (shape === 'bottle') {
      const r = R * 0.34, tall = h * 0.4;
      s.turned(0, 0, [[r * 0.8, 0], [r, tall * 0.1], [r, tall * 0.62], [r * 0.35, tall * 0.82], [r * 0.35, tall]], POTS[colour], { ink: [0, 2, 4] });
      KINDS.grasses(s, { y: tall * 0.9, R, H: h - tall * 0.9 });
    } else if (spec.opts.jars) { // three jars, the stems in the tallest
      pot(s, 'belly', colour, R * 0.34, h * 0.34, 0, 0, -R * 0.1);
      pot(s, 'drum', colour, R * 0.22, h * 0.22, 0, -R * 0.62, R * 0.45);
      pot(s, 'drum', colour, R * 0.24, h * 0.16, 0, R * 0.55, R * 0.55);
      KINDS.eucalyptus(s, { y: h * 0.3, R, H: h * 0.7 }, {});
    } else if (spec.opts.pair) { // a large pot and a small one side by side
      for (const [cx, k] of [[-w * 0.2, 1], [w * 0.26, 0.68]]) {
        const part = sheet(seedOf(`${id}${k}`)), r = d * 0.26 * k, tall = h * 0.5 * k;
        const soil = pot(part, shape, colour, r, tall);
        KINDS.ferns(part, { y: soil, R: d * 0.5 * k, H: h * 0.5 * k }, spec.opts);
        for (let i = 0; i < part.pos.length; i += 3) s.pos.push(part.pos[i] + cx, part.pos[i + 1], part.pos[i + 2]);
        for (let i = 0; i < part.edges.length; i += 3) s.edges.push(part.edges[i] + cx, part.edges[i + 1], part.edges[i + 2]);
        for (const c of part.col) s.col.push(c);
      }
    } else if (hanging) {
      const tall = Math.min(h * 0.16, R * 0.8), base = h * 0.3, r = R * 0.5;
      const soil = pot(s, shape, colour, r, tall, base);
      const cord = spec.stand === 'macrame' ? '#c9b490' : '#a98c62';
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5, rim = [Math.cos(a) * r * 1.04, base + tall, Math.sin(a) * r * 1.04];
        s.tube([rim, [0, h, 0]], 0.006, 0.006, cord, 4); s.line(rim, [0, h, 0]);
        s.tube([rim, [Math.cos(a) * r * 0.4, base - 0.01, Math.sin(a) * r * 0.4], [0, base - tall * 0.5, 0]], 0.006, 0.006, cord, 4);
      }
      KINDS.trailing(s, { y: soil, R, H: Math.min(h * 0.25, R * 0.9), drop: base }, spec.opts);
    } else {
      const off = spec.stand ? Math.min(h * 0.28, 0.42) : 0;
      if (spec.stand) potH = Math.min(potH, h * 0.24);
      const base = stand(s, spec.stand, potR * 1.04, off);
      const soil = pot(s, shape, colour, potR, potH, base);
      const trails = spec.kind === 'trailing';
      KINDS[spec.kind](s, { y: soil, R, H: trails ? Math.min((h - soil) , R * 0.9) : h - soil, drop: soil, D: d }, spec.opts);
    }

    // fill the box exactly: the foot on the floor, the sides and top at the size asked for
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < s.pos.length; i++) { const k = i % 3; if (s.pos[i] < lo[k]) lo[k] = s.pos[i]; if (s.pos[i] > hi[k]) hi[k] = s.pos[i]; }
    const scale = [w / Math.max(1e-6, hi[0] - lo[0]), h / Math.max(1e-6, hi[1] - lo[1]), d / Math.max(1e-6, hi[2] - lo[2])];
    const mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
    const fit = (list) => Float32Array.from(list, (v, i) => (v - mid[i % 3]) * scale[i % 3]);
    const model = { id, name, dims: { w, h, d }, pos: fit(s.pos), col: Uint8Array.from(s.col), edges: fit(s.edges), soft: true };
    made.set(key, model);
    return model;
  }

  const Plants = { has, make, ids: () => Object.keys(DESIGNS) };
  if (typeof module !== 'undefined' && module.exports) module.exports = Plants;
  else root.Plants = Plants;
})(this);
