/* Windows of other shapes and with other patterns of bars, and the things that go on a window: shutters, a
   flower box, an awning or a window seat. x runs across the opening, y is up from the floor, z is through the
   wall, outward positive. */
(function (root) {
  'use strict';

  const Curtains = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./curtains.js') : root.Curtains;
  const TAU = Math.PI * 2;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const arc = (x) => Math.sqrt(Math.max(0, 1 - x * x));

  /* Each shape as the height of its top and its foot at `t`, 0 to 1 across. */
  const SHAPES = {
    rect: (t, w, lo, hi) => [lo, hi],
    arch: (t, w, lo, hi) => { const rise = Math.min(w / 2, (hi - lo) * 0.45); return [lo, hi - rise + rise * arc(2 * t - 1)]; },
    gothic: (t, w, lo, hi) => { const rise = Math.min(w * 0.75, (hi - lo) * 0.55), far = t <= 0.5 ? 1 - t : t; return [lo, hi - rise + (rise * arc(far)) / arc(0.5)]; },
    half: (t, w, lo, hi) => [lo, lo + (hi - lo) * Math.max(0.02, arc(2 * t - 1))],
    round: (t, w, lo, hi) => { const mid = (lo + hi) / 2, r = ((hi - lo) / 2) * Math.max(0.02, arc(2 * t - 1)); return [mid - r, mid + r]; },
    triangle: (t, w, lo, hi) => [lo, lo + (hi - lo) * Math.max(0.02, 1 - Math.abs(2 * t - 1))],
    slope: (t, w, lo, hi) => [lo, lo + (hi - lo) * (0.4 + 0.6 * t)],
    octagon: (t, w, lo, hi) => { const cut = (hi - lo) * 0.29 * (1 - clamp(Math.min(t, 1 - t) / 0.29)); return [lo + cut, hi - cut]; },
    hexagon: (t, w, lo, hi) => { const mid = (lo + hi) / 2, r = ((hi - lo) / 2) * Math.max(0.02, clamp(Math.min(t, 1 - t) / 0.25)); return [mid - r, mid + r]; },
  };
  const BARS = ['cross', 'grid', 'colonial', 'prairie', 'diamond', 'craftsman', 'radial', 'sunburst', 'steel', 'double', 'triple', 'transom', 'stained', 'plain'];
  const TRIMS = ['shutters', 'box', 'awning', 'seat'];

  const has = (el) => el.type === 'window' && !!(el.winShape || el.winBars || el.winTrim);
  const shaped = (el) => el.type === 'window' && !!SHAPES[el.winShape] && el.winShape !== 'rect';
  /* [foot, top] of the opening's outline at t. */
  const edge = (el, t, width, lo, hi) => (SHAPES[el.winShape] || SHAPES.rect)(t, width, lo, hi);
  /* How many pieces to cut a shape into, chosen so that its corners fall on a cut. */
  const STEPS = 28;
  const cuts = (el) => {
    const s = new Set(Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS));
    for (const t of { octagon: [0.29, 0.71], hexagon: [0.25, 0.75], triangle: [0.5], gothic: [0.5] }[el.winShape] || []) s.add(t);
    return [...s].sort((a, b) => a - b);
  };

  function build(el, W, lo, hi, frame) {
    const solid = Curtains.sheet(), glass = Curtains.sheet();
    const H = hi - lo, fw = Math.min(0.055, W / 10, H / 10), deep = 0.04;
    const ts = cuts(el);
    // the outline, anticlockwise: along the foot and back over the top
    const outer = [...ts.map((t) => [-W / 2 + W * t, edge(el, t, W, lo, hi)[0]]), ...[...ts].reverse().map((t) => [-W / 2 + W * t, edge(el, t, W, lo, hi)[1]])]
      .filter((p, i, all) => { const q = all[(i + 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
    const cx = outer.reduce((s, p) => s + p[0], 0) / outer.length, cy = (lo + hi) / 2;
    const inner = outer.map(([x, y]) => [cx + (x - cx) * (1 - (2 * fw) / W), cy + (y - cy) * (1 - (2 * fw) / H)]);
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length, a = outer[i], b = outer[j], c = inner[j], d = inner[i];
      for (const z of [-deep, deep]) { solid.quad([...a, z], [...b, z], [...c, z], [...d, z], frame); solid.line([...a, z], [...b, z]); solid.line([...d, z], [...c, z]); }
      solid.quad([...d, -deep], [...c, -deep], [...c, deep], [...d, deep], frame);
      solid.quad([...a, -deep], [...b, -deep], [...b, deep], [...a, deep], frame);
      glass.tri([cx, cy, 0], [...d, 0], [...c, 0], '#a9c6cf');
    }

    /* Whether a point is within the glass. */
    const inside = (x, y) => {
      const t = (x - cx) / (1 - (2 * fw) / W) / W + 0.5 + cx / W;
      if (t < 0 || t > 1) return false;
      const [a, b] = edge(el, t, W, lo, hi), shrink = 1 - (2 * fw) / H;
      return y >= cy + (a - cy) * shrink - 1e-6 && y <= cy + (b - cy) * shrink + 1e-6;
    };
    /* A bar from p to q, cut off where it leaves the glass. */
    const bar = (p, q, wide = 0.022, colour = frame) => {
      const at = (s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
      let from = null, to = null;
      for (let i = 0; i <= 160; i++) { const [x, y] = at(i / 160); if (inside(x, y)) { if (from === null) from = i / 160; to = i / 160; } }
      if (from === null || to - from < 0.02) return;
      const a = at(from), b = at(to), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n = [(-(b[1] - a[1]) / len) * (wide / 2), ((b[0] - a[0]) / len) * (wide / 2)];
      const corner = [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]];
      for (const z of [-0.018, 0.018]) { solid.quad(...corner.map((v) => [...v, z]), colour); solid.line([...corner[0], z], [...corner[1], z]); solid.line([...corner[3], z], [...corner[2], z]); }
      for (const [i, j] of [[0, 1], [3, 2]]) solid.quad([...corner[i], -0.018], [...corner[j], -0.018], [...corner[j], 0.018], [...corner[i], 0.018], colour);
    };
    const up = (x, wide, colour) => bar([x, lo], [x, hi], wide, colour), level = (y, wide, colour) => bar([-W / 2, y], [W / 2, y], wide, colour);
    const even = (n, wide, colour) => { for (let i = 1; i < n; i++) up(-W / 2 + (W * i) / n, wide, colour); };
    const rows = (n, wide, colour) => { for (let i = 1; i < n; i++) level(lo + (H * i) / n, wide, colour); };

    const pattern = el.winBars || (['round', 'half'].includes(el.winShape) ? '' : el.panes > 1 ? 'panes' : '');
    if (pattern === 'panes') even(Math.min(6, Math.round(el.panes)), 0.04);
    else if (pattern === 'cross') { up(0, 0.03); level((lo + hi) / 2, 0.03); }
    else if (pattern === 'grid') { even(Math.max(2, Math.round(W / 0.35))); rows(Math.max(2, Math.round(H / 0.35))); }
    else if (pattern === 'colonial') { level((lo + hi) / 2, 0.06); even(3, 0.016); for (const q of [0.25, 0.75]) level(lo + H * q, 0.016); }
    else if (pattern === 'prairie') { const m = Math.min(0.16, W / 5, H / 5); up(-W / 2 + m); up(W / 2 - m); level(lo + m); level(hi - m); }
    else if (pattern === 'diamond') {
      const gap = 0.24, reach = W + H;
      for (let c = -reach; c <= reach; c += gap) { bar([-W / 2, lo + c], [W / 2, lo + c + W], 0.012, '#4c4a46'); bar([-W / 2, lo + c + W], [W / 2, lo + c], 0.012, '#4c4a46'); }
    } else if (pattern === 'craftsman') { const y = hi - H * 0.3; level(y, 0.04); for (const q of [-1 / 6, 1 / 6]) bar([W * q, y], [W * q, hi], 0.022); }
    else if (pattern === 'radial' || pattern === 'sunburst') {
      const half = pattern === 'sunburst', oy = half ? lo + fw : (lo + hi) / 2, spokes = half ? 5 : 8, r = half ? Math.min(W / 2, H) * 0.42 : Math.min(W, H) * 0.2;
      for (let i = half ? 1 : 0; i < (half ? spokes : spokes); i++) { const a = half ? (Math.PI * i) / spokes : (TAU * i) / spokes; bar([Math.cos(a) * r, oy + Math.sin(a) * r], [Math.cos(a) * (W + H), oy + Math.sin(a) * (W + H)], 0.018); }
      const n = half ? 12 : 24;
      for (let i = 0; i < n; i++) { const a = ((half ? Math.PI : TAU) * i) / n, b = ((half ? Math.PI : TAU) * (i + 1)) / n; bar([Math.cos(a) * r, oy + Math.sin(a) * r], [Math.cos(b) * r, oy + Math.sin(b) * r], 0.018); }
    } else if (pattern === 'steel') { even(Math.max(2, Math.round(W / 0.38)), 0.018); rows(Math.max(2, Math.round(H / 0.4)), 0.018); }
    else if (pattern === 'double') even(2, 0.05);
    else if (pattern === 'triple') even(3, 0.05);
    else if (pattern === 'transom') { const y = hi - Math.min(0.4, H * 0.28); level(y, 0.06); even(Math.max(2, Math.round(W / 0.6)), 0.04); }
    else if (pattern === 'stained') {
      const cols = 4, down = 6, hues = ['#b4443c', '#d9a53c', '#3f7a68', '#3d5a8c', '#e7ddc0'];
      for (let i = 0; i < cols; i++) for (let j = 0; j < down; j++) {
        const x0 = -W / 2 + fw + ((W - 2 * fw) * i) / cols, x1 = x0 + (W - 2 * fw) / cols, y0 = lo + fw + ((H - 2 * fw) * j) / down, y1 = y0 + (H - 2 * fw) / down;
        if ([x0, x1].every((x) => inside(x * 0.98, (y0 + y1) / 2))) solid.quad([x0, y0, 0.004], [x1, y0, 0.004], [x1, y1, 0.004], [x0, y1, 0.004], hues[(i * 3 + j * 2) % hues.length]);
      }
      even(cols, 0.014, '#34322f'); rows(down, 0.014, '#34322f');
    }
    trim(el, solid, W, lo, hi, frame);
    return { solid, glass };
  }

  /* The things hung on or under a window. */
  function trim(el, s, W, lo, hi, frame) {
    const H = hi - lo, colour = /^#[0-9a-f]{6}$/i.test(el.shutterColour) ? el.shutterColour : '#3d4a44';
    const kinds = String(el.winTrim || '').split(' ');
    if (kinds.includes('shutters')) {
      const wide = Math.min(W / 2, 0.55);
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? -W / 2 - 0.1 - wide : W / 2 + 0.1, x1 = x0 + wide;
        for (const x of [x0, x1 - 0.06]) s.box(x, lo, 0.09, x + 0.06, hi, 0.13, colour);
        for (const y of [lo, lo + H / 2 - 0.03, hi - 0.08]) s.box(x0 + 0.06, y, 0.09, x1 - 0.06, y + 0.08, 0.13, colour);
        for (let y = lo + 0.12; y < hi - 0.12; y += 0.07) {
          if (Math.abs(y - lo - H / 2) < 0.07) continue;
          s.quad([x0 + 0.06, y + 0.025, 0.095], [x1 - 0.06, y + 0.025, 0.095], [x1 - 0.06, y - 0.025, 0.128], [x0 + 0.06, y - 0.025, 0.128], colour);
          s.line([x0 + 0.06, y - 0.025, 0.128], [x1 - 0.06, y - 0.025, 0.128]);
        }
      }
    }
    if (kinds.includes('box')) {
      const half = W / 2 + 0.04;
      s.box(-half, lo - 0.3, 0.1, half, lo - 0.12, 0.34, '#6d5138');
      s.box(-half - 0.015, lo - 0.14, 0.085, half + 0.015, lo - 0.115, 0.355, '#8a6a48');
      const random = ((seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646)(7);
      const tuft = (x, y, z, r, c) => { const top = [x, y + r, z], ring = [[x + r, y, z], [x, y, z + r], [x - r, y, z], [x, y, z - r]]; for (let i = 0; i < 4; i++) { s.tri(ring[i], ring[(i + 1) % 4], top, c); s.tri(ring[i], ring[(i + 1) % 4], [x, y - r * 0.6, z], c); } };
      for (let x = -half + 0.05; x < half - 0.03; x += 0.055) tuft(x, lo - 0.09 + random() * 0.04, 0.16 + random() * 0.12, 0.05, ['#5f7d46', '#6f8f52', '#4f6b3a'][Math.floor(random() * 3)]);
      for (let x = -half + 0.07; x < half - 0.04; x += 0.085) tuft(x, lo - 0.03 + random() * 0.06, 0.18 + random() * 0.14, 0.028, ['#c4483f', '#e6a0ae', '#f1ece0', '#8d6fb0'][Math.floor(random() * 4)]);
    }
    if (kinds.includes('awning')) {
      const n = Math.max(5, Math.round((W + 0.3) / 0.16)), each = (W + 0.3) / n;
      for (let i = 0; i < n; i++) {
        const x0 = -W / 2 - 0.15 + each * i, x1 = x0 + each, c = i % 2 ? '#f2eee3' : colour, a = hi + 0.28, b = hi - 0.12;
        s.quad([x0, a, 0.1], [x1, a, 0.1], [x1, b, 0.7], [x0, b, 0.7], c);
        s.quad([x0, b, 0.7], [x1, b, 0.7], [(x0 + x1) / 2, b - 0.1, 0.7], [x0, b - 0.06, 0.7], c);
        s.line([x0, a, 0.1], [x0, b, 0.7]); s.line([x0, b, 0.7], [x1, b, 0.7]);
      }
      s.line([W / 2 + 0.15, hi + 0.28, 0.1], [W / 2 + 0.15, hi - 0.12, 0.7]); s.line([-W / 2 - 0.15, hi + 0.28, 0.1], [W / 2 + 0.15, hi + 0.28, 0.1]);
    }
    if (kinds.includes('seat') && lo > 0.35) { // a bench built in under the sill, indoors
      const half = W / 2 + 0.05, top = Math.min(0.46, lo - 0.02);
      s.box(-half, 0, -0.55, half, top - 0.08, -0.08, frame);
      const n = Math.max(2, Math.round(W / 0.55)), each = (2 * half) / n;
      for (let i = 0; i < n; i++) s.box(-half + each * i + 0.04, 0.07, -0.556, -half + each * (i + 1) - 0.04, top - 0.14, -0.55, frame);
      s.box(-half + 0.01, top - 0.08, -0.56, half - 0.01, top, -0.09, '#cbbda2');
      for (const [x, c] of [[-half + 0.22, '#8f9d7e'], [half - 0.22, '#a5533a']]) s.box(x - 0.17, top, -0.22, x + 0.17, top + 0.3, -0.11, c);
    }
  }

  const made = new Map();
  /* Stand the window in the 3D scene: along a to b, from height lo to hi. */
  function place(b3, el, a, b, lo, hi, frame) {
    const W = Math.hypot(b.x - a.x, b.y - a.y);
    if (W < 0.15 || hi - lo < 0.15) return;
    const key = JSON.stringify([el.winShape, el.winBars, el.winTrim, el.shutterColour, el.panes, W.toFixed(3), lo.toFixed(3), hi.toFixed(3), frame]);
    if (!made.has(key)) {
      const { solid, glass } = build(el, W, lo, hi, frame);
      const model = (s, extra) => ({ id: `window-${made.size}-${extra.alpha || 1}`, name: 'window', dims: { w: W, h: hi + lo, d: 0.1 }, pos: Float32Array.from(s.pos), col: Uint8Array.from(s.col), edges: Float32Array.from(s.edges), ...extra });
      if (made.size > 80) made.delete(made.keys().next().value);
      made.set(key, [model(solid, {}), model({ ...glass, edges: [] }, { alpha: 0.4 })]);
    }
    const ux = (b.x - a.x) / W, uy = (b.y - a.y) / W, out = -(el.side || -1);
    for (const model of made.get(key)) b3.mesh(model, (x, y, z) => [a.x + ux * (x + W / 2) - uy * z * out, y, a.y + uy * (x + W / 2) + ux * z * out]);
  }

  const Windows = { has, shaped, edge, cuts, place, SHAPES, BARS, TRIMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Windows;
  else root.Windows = Windows;
})(this);
