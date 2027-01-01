/* Floors as they are really laid: where every board and tile lies, which way its grain runs and how its colour
   varies. One definition for the 2D plan, the 3D view and every renderer, so a chevron is a chevron everywhere.
   Sizes in metres. `u` runs the way the floor is laid, `v` across it; `angle` turns that on the plan. */
(function (root) {
  'use strict';
  const PATTERNS = {
    straight: 'Straight planks, joints at random', third: 'Planks staggered in thirds', brick: 'Half offset (brick bond)',
    stacked: 'Stacked, joints in line', herringbone: 'Herringbone', chevron: 'Chevron', basketweave: 'Basketweave',
    insets: 'Square flags with corner insets', hex: 'Hexagons', penny: 'Penny rounds', check: 'Checkerboard',
  };
  /* What the covering is: how thick, how wide the joint, and which family of surfaces it can be made in. */
  const TYPES = {
    wood: { name: 'Wood', thick: 0.019, gap: 0.0008, joint: 0.72, family: 'wood' },
    laminate: { name: 'Laminate', thick: 0.012, gap: 0.0006, joint: 0.76, family: 'wood' },
    vinyl: { name: 'Vinyl plank or tile', thick: 0.005, gap: 0.0006, joint: 0.78, family: 'wood' },
    tile: { name: 'Tile', thick: 0.012, gap: 0.003, joint: 0.74, family: 'mineral' },
    stone: { name: 'Stone', thick: 0.02, gap: 0.002, joint: 0.78, family: 'mineral' },
  };
  const FINISHES = { matte: 'Matte', satin: 'Satin', polished: 'Polished' };
  const OAK = '#c9ab84'; // the app's wood floor colour (Mesh3D's C.floor)
  /* What a wall can be faced with. `w` is a piece's height and `l` its width; `turn` 90 stands them upright; `gap`
     is the grout's width and `grout` its colour, and `face` what the pieces are made of (glaze unless said). */
  const WALLS = {
    subway: { name: 'Subway tile, 3 × 6 in', pattern: 'brick', w: 0.0762, l: 0.1524, colour: '#f2f0ea', grout: '#b9b5ac', gap: 0.002, finish: 'polished', vary: 0.15 },
    square: { name: 'Square tile, 6 in', pattern: 'stacked', w: 0.1524, l: 0.1524, colour: '#eee9df', grout: '#b9b5ac', gap: 0.002, finish: 'polished', vary: 0.15 },
    upright: { name: 'Narrow tiles stood upright', pattern: 'stacked', w: 0.065, l: 0.2, turn: 90, colour: '#d9d3c4', grout: '#c6c0b3', gap: 0.002, finish: 'polished', vary: 0.6 },
    zellige: { name: 'Handmade glazed squares, 4 in', pattern: 'stacked', w: 0.1016, l: 0.1016, colour: '#9fb0a6', grout: '#d6d1c6', gap: 0.0015, finish: 'polished', vary: 1, face: 'handmade' },
    large: { name: 'Large format, 12 × 24 in', pattern: 'third', w: 0.3048, l: 0.6096, colour: '#d6d1c8', grout: '#b5b0a6', gap: 0.002, finish: 'satin', vary: 0.2, face: 'porcelain' },
    hex: { name: 'Hexagons, 4 in', pattern: 'hex', w: 0.1016, l: 0.1016, colour: '#eeece6', grout: '#a9a59c', gap: 0.002, finish: 'satin', vary: 0.2, face: 'porcelain' },
    penny: { name: 'Penny rounds, 1 in', pattern: 'penny', w: 0.025, l: 0.025, colour: '#eeece6', grout: '#8f8b82', gap: 0.002, finish: 'polished', vary: 0.25 },
    check: { name: 'Checkerboard, 6 in', pattern: 'check', w: 0.1524, l: 0.1524, colour: '#f1eee7', grout: '#9d998f', gap: 0.002, finish: 'polished', vary: 0.1 },
    brick: { name: 'Brick, running bond', pattern: 'brick', w: 0.065, l: 0.2, colour: '#9c5a45', grout: '#cfc8ba', gap: 0.01, finish: 'matte', vary: 0.9, face: 'brick' },
    whitebrick: { name: 'Brick, painted white', pattern: 'brick', w: 0.065, l: 0.2, colour: '#ece9e2', grout: '#dcd8cf', gap: 0.01, finish: 'matte', vary: 0.15, face: 'brick' },
    limestone: { name: 'Limestone blocks, 12 × 24 in', pattern: 'brick', w: 0.3048, l: 0.6096, colour: '#d8ceb8', grout: '#c9c2b2', gap: 0.003, finish: 'matte', vary: 0.45, face: 'porcelain' },
    ashlar: { name: 'Coursed split stone', pattern: 'straight', w: 0.15, l: 0.42, colour: '#b3a793', grout: '#c9c2b4', gap: 0.008, finish: 'matte', vary: 1, face: 'cleft' },
  };
  /* A wall's tiles or brick from what is saved (`el.wallLay`), or null for a wall with none. */
  function wallSpec(own) {
    const base = own && WALLS[own.preset];
    if (!base) return null;
    const hex = (v, usual) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : usual);
    const out = {
      type: 'tile', pattern: base.pattern, w: limit(own.w, 0.02, 1.2, base.w), l: limit(own.l, 0.02, 2.4, base.l), turn: base.turn || 0,
      colour: hex(own.colour, base.colour), grout: hex(own.grout, base.grout), gap: limit(own.gap, 0.0005, 0.03, base.gap),
      finish: base.finish, vary: base.vary, face: base.face || 'glaze', across: false, scale: 1, height: limit(own.height, 0.2, 6, 0),
    };
    out.l = Math.max(out.l, out.w);
    return out;
  }

  /* The floors the app has always offered, as real layouts. A room with no choice of its own is laid from its name. */
  const PRESETS = {
    wood: { type: 'wood', pattern: 'straight', w: 0.19, l: 1.8, colour: OAK, finish: 'satin' },
    paleoak: { type: 'wood', pattern: 'straight', w: 0.19, l: 1.8, colour: '#cbb293', finish: 'satin' },
    chevron: { type: 'wood', pattern: 'chevron', w: 0.13, l: 0.636, colour: OAK, finish: 'satin' },
    herringbone: { type: 'wood', pattern: 'herringbone', w: 0.09, l: 0.36, colour: OAK, finish: 'satin' },
    tile: { type: 'tile', pattern: 'stacked', w: 0.3, l: 0.3, colour: '#ded5c6', finish: 'satin' },
    limestone: { type: 'stone', pattern: 'insets', w: 0.6, l: 0.6, colour: '#d9d0bf', finish: 'matte' },
    marble: { type: 'stone', pattern: 'stacked', w: 0.8, l: 0.8, colour: '#ebe7df', finish: 'polished', mat: 'stone.marble-effect.warm.polished' },
  };

  const limit = (v, low, high, usual) => (Number.isFinite(+v) && +v > 0 ? Math.min(high, Math.max(low, +v)) : usual);
  /* The floor of a room or area: `el.lay` where the person has set one out, else the preset for `el.floor`, else the
     preset for the kind of room. Null where the floor is not made of boards or tiles (concrete, grass, decking,
     a photographed floor from the library, or a plain colour). */
  function spec(el, kind) {
    if (!el.lay && el.floorLib) return null;
    const base = PRESETS[el.floor] || PRESETS[kind] || (el.lay ? PRESETS.wood : null);
    if (!base) return null;
    const own = el.lay || {}, type = TYPES[own.type] ? own.type : base.type;
    const swapped = TYPES[type].family !== TYPES[base.type].family;
    const out = {
      type, pattern: PATTERNS[own.pattern] ? own.pattern : base.pattern,
      w: limit(own.w, 0.04, 1.5, base.w), l: limit(own.l, 0.04, 3, base.l),
      colour: /^#[0-9a-f]{6}$/i.test(own.colour) ? own.colour.toLowerCase() : swapped ? PRESETS.tile.colour : base.colour,
      mat: typeof own.mat === 'string' ? own.mat : swapped ? '' : base.mat || '',
      finish: FINISHES[own.finish] ? own.finish : base.finish,
      turn: Number.isFinite(+own.turn) ? ((+own.turn % 180) + 180) % 180 : 0,
      vary: Number.isFinite(+own.vary) ? Math.min(1, Math.max(0, +own.vary)) : 0.5,
      across: own.grain === 'across', scale: limit(own.scale, 0.5, 2, 1),
    };
    out.l = Math.max(out.l, out.w);
    return out;
  }

  /* The way the floor is laid when nothing is said: the long way of the house, in radians on the plan. */
  function houseAngle(elements) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const el of elements) {
      if (el.type !== 'room' || !el.pts) continue;
      for (const p of el.pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    }
    return y1 - y0 > x1 - x0 ? Math.PI / 2 : 0;
  }

  const hash = (a, b, c = 0) => {
    const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const rect = (u, v, du, dv) => [[u, v], [u + du, v], [u + du, v + dv], [u, v + dv]];

  /* Every piece that touches the box [u0, v0, u1, v1], in the floor's own directions. */
  function pieces(s, [u0, v0, u1, v1]) {
    const out = [], { w: W, l: L } = s;
    const add = (pts, du, dv, a, b, c = 0, inset = false, dark = false) => out.push({ pts, dir: [du, dv], tone: hash(a, b, c), inset, dark });
    const range = (lo, hi, step) => [Math.floor(lo / step), Math.floor(hi / step)];
    if (s.pattern === 'herringbone') {
      // turned half a right angle, so that the zigzags run the way of the floor
      const k = Math.SQRT1_2, to = (p, q) => [(p - q) * k, (p + q) * k];
      const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [(u + v) * k, (v - u) * k]);
      const p0 = Math.min(...corners.map((c) => c[0])) - L - W, p1 = Math.max(...corners.map((c) => c[0]));
      const q0 = Math.min(...corners.map((c) => c[1])) - L - W, q1 = Math.max(...corners.map((c) => c[1]));
      // boards sit at a(W, W) + b(L, -L): one lying each way
      const [a0, a1] = range(p0 + q0, p1 + q1, 2 * W), [b0, b1] = range(p0 - q1, p1 - q0, 2 * L);
      for (let a = a0 - 1; a <= a1 + 1; a++) for (let b = b0 - 1; b <= b1 + 1; b++) {
        const p = a * W + b * L, q = a * W - b * L;
        if (p + L + W < p0 || p > p1 + L + W || q + L + W < q0 || q > q1 + L + W) continue;
        add(rect(p, q, L, W).map(([x, y]) => to(x, y)), k, k, a, b, 1);
        add(rect(p, q + W, W, L).map(([x, y]) => to(x, y)), -k, k, a, b, 2);
      }
    } else if (s.pattern === 'chevron') {
      // columns running the way of the floor, boards at 45 degrees with their ends cut to meet on the column lines
      const C = L * Math.SQRT1_2, H = W * Math.SQRT2;
      const [i0, i1] = range(v0, v1, C);
      for (let i = i0; i <= i1; i++) {
        const even = ((i % 2) + 2) % 2 === 0, low = even ? 0 : C, high = even ? C : 0;
        const [k0, k1] = range(u0 - C - H, u1, H);
        for (let j = k0; j <= k1; j++) {
          const u = j * H;
          add([[u + low, i * C], [u + low + H, i * C], [u + high + H, (i + 1) * C], [u + high, (i + 1) * C]], Math.SQRT1_2, even ? Math.SQRT1_2 : -Math.SQRT1_2, i, j, 3);
        }
      }
    } else if (s.pattern === 'basketweave') {
      const n = Math.max(2, Math.round(L / W)), S = n * W;
      const [i0, i1] = range(u0, u1, S), [j0, j1] = range(v0, v1, S);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const flat = (((i + j) % 2) + 2) % 2 === 0;
        for (let k = 0; k < n; k++) {
          if (flat) add(rect(i * S, j * S + k * W, S, W), 1, 0, i, j, k);
          else add(rect(i * S + k * W, j * S, W, S), 0, 1, i, j, k);
        }
      }
    } else if (s.pattern === 'hex' || s.pattern === 'penny') {
      // rows half a piece apart, as close as six neighbours sit
      const down = (W * Math.sqrt(3)) / 2, sides = s.pattern === 'hex' ? 6 : 10, r = s.pattern === 'hex' ? W / Math.sqrt(3) : W / 2;
      const [j0, j1] = range(v0, v1, down), [i0, i1] = range(u0, u1, W);
      for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) {
        const u = i * W + (((j % 2) + 2) % 2) * (W / 2), v = j * down;
        add(Array.from({ length: sides }, (_, k) => { const a = ((k + 0.5) * 2 * Math.PI) / sides; return [u + r * Math.cos(a), v + r * Math.sin(a)]; }), 1, 0, i, j, 8);
      }
    } else if (s.pattern === 'check') {
      const [i0, i1] = range(u0, u1, W), [j0, j1] = range(v0, v1, W);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) add(rect(i * W, j * W, W, W), 1, 0, i, j, 9, false, (((i + j) % 2) + 2) % 2 === 1);
    } else if (s.pattern === 'insets') {
      const r = W * 0.108; // half a corner inset's diagonal
      const [i0, i1] = range(u0, u1, W), [j0, j1] = range(v0, v1, W);
      for (let i = i0; i <= i1 + 1; i++) for (let j = j0; j <= j1 + 1; j++) {
        const u = i * W, v = j * W;
        add([[u + r, v], [u + W - r, v], [u + W, v + r], [u + W, v + W - r], [u + W - r, v + W], [u + r, v + W], [u, v + W - r], [u, v + r]], 1, 0, i, j, 4);
        add([[u - r, v], [u, v - r], [u + r, v], [u, v + r]], 1, 0, i, j, 5, true);
      }
    } else { // rows of planks or tiles
      const [j0, j1] = range(v0, v1, W);
      for (let j = j0; j <= j1; j++) {
        const shift = s.pattern === 'straight' ? hash(j, 7) * L : s.pattern === 'third' ? ((((j % 3) + 3) % 3) * L) / 3 : s.pattern === 'brick' ? (((j % 2) + 2) % 2) * (L / 2) : 0;
        const [i0, i1] = range(u0 - shift, u1 - shift, L);
        for (let i = i0; i <= i1; i++) add(rect(i * L + shift, j * W, L, W), 1, 0, i, j, 6);
      }
    }
    return out;
  }

  /* A convex outline drawn in by `gap` on every side, which is what leaves the joint between two pieces. */
  function inset(pts, gap) {
    let area = 0;
    pts.forEach(([x, y], i) => { const [p, q] = pts[(i + 1) % pts.length]; area += x * q - p * y; });
    const turn = area < 0 ? -1 : 1;
    const edges = pts.map(([x, y], i) => {
      const [p, q] = pts[(i + 1) % pts.length], len = Math.hypot(p - x, q - y) || 1, dx = (p - x) / len, dy = (q - y) / len;
      return { x: x - dy * gap * turn, y: y + dx * gap * turn, dx, dy };
    });
    return edges.map((e, i) => {
      const f = edges[(i + edges.length - 1) % edges.length], cross = f.dx * e.dy - f.dy * e.dx;
      if (Math.abs(cross) < 1e-9) return [e.x, e.y];
      const t = ((e.x - f.x) * e.dy - (e.y - f.y) * e.dx) / cross;
      return [f.x + f.dx * t, f.y + f.dy * t];
    });
  }

  /* The floor of one outline on the plan: pieces in plan coordinates ({x, y}), drawn in by their joint, each with
     the direction of its grain and its own tone from 0 to 1. Pieces reach past the outline; the caller trims them. */
  function lay(s, outline, angle = 0, most = 12000) {
    const a = angle + (s.turn * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
    const uv = outline.map((p) => [p.x * cos + p.y * sin, -p.x * sin + p.y * cos]);
    const box = [Math.min(...uv.map((p) => p[0])), Math.min(...uv.map((p) => p[1])), Math.max(...uv.map((p) => p[0])), Math.max(...uv.map((p) => p[1]))];
    // a huge floor of tiny pieces is laid in bigger ones rather than in hundreds of thousands
    const count = ((box[2] - box[0]) * (box[3] - box[1])) / (s.w * s.l), grow = count > most ? Math.sqrt(count / most) : 1;
    const sized = grow > 1 ? { ...s, w: s.w * grow, l: s.l * grow } : s;
    const back = ([u, v]) => ({ x: u * cos - v * sin, y: u * sin + v * cos });
    const joint = (s.gap ?? TYPES[s.type].gap) / 2;
    return pieces(sized, box).map((p) => {
      const [du, dv] = s.across ? [-p.dir[1], p.dir[0]] : p.dir;
      return { pts: inset(p.pts, joint).map(back), dir: { x: du * cos - dv * sin, y: du * sin + dv * cos }, tone: p.tone, inset: p.inset, dark: p.dark };
    });
  }

  /* A colour made lighter or darker. */
  const shade = (hex, by) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by))).toString(16).padStart(2, '0')).join('')}`;
  /* A piece's own colour: a dozen tones either side of the floor's, as far apart as `vary` asks. */
  const toneColour = (s, piece) => (piece.inset ? shade(s.colour, 0.38)
    : shade(s.colour, (piece.dark ? 0.24 : 1) * (1 + (Math.floor(piece.tone * 12) / 11 - 0.5) * 0.24 * s.vary)));

  const Flooring = { PATTERNS, TYPES, FINISHES, PRESETS, WALLS, wallSpec, spec, houseAngle, pieces, inset, lay, shade, toneColour };
  if (typeof module !== 'undefined' && module.exports) module.exports = Flooring;
  else root.Flooring = Flooring;
})(typeof window === 'undefined' ? globalThis : window);
