/* Door leaves in more styles than the plain shaker: panelled, glazed, steel, louvred, slatted and plank doors.
   Each is a small model of coloured triangles with ink lines, the same on both faces. x runs from the hinge side
   across the leaf, y is up, z is through the thickness. */
(function (root) {
  'use strict';

  const Curtains = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./curtains.js') : root.Curtains;
  const TAU = Math.PI * 2;
  const hexes = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const shade = (c, k) => `#${hexes(c).map((v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0')).join('')}`;
  const HARDWARE = { black: '#34322f', brass: '#b08f4f', chrome: '#c4c6c4', bronze: '#6d553c' };
  const GLASS = '#a9c6cf', FROST = '#e7eded', STEEL = '#2f2e2c';

  /* The pieces a design is made of. `solid` is the leaf, `glass` the see-through part, kept as a second model. */
  function kit(L, H, T, colour) {
    const solid = Curtains.sheet(), glass = Curtains.sheet();
    const left = -L / 2, right = L / 2;
    const block = (x0, y0, x1, y1, t = T, c = colour, ink = true) => solid.box(x0, y0, -t / 2, x1, y1, t / 2, c, ink);
    /* A frame of stiles and rails round one opening. */
    const frame = (stile, top, bottom, c = colour, t = T) => {
      block(left, 0, left + stile, H, t, c); block(right - stile, 0, right, H, t, c);
      block(left + stile, 0, right - stile, bottom, t, c); block(left + stile, H - top, right - stile, H, t, c);
    };
    /* A panel sunk in the frame with a raised field. */
    const panel = (x0, y0, x1, y1) => {
      block(x0, y0, x1, y1, T * 0.4, shade(colour, 0.9));
      const inset = Math.min(0.045, (x1 - x0) / 5);
      if (x1 - x0 > 0.12 && y1 - y0 > 0.12) block(x0 + inset, y0 + inset, x1 - inset, y1 - inset, T * 0.75, shade(colour, 0.97));
    };
    const pane = (x0, y0, x1, y1, c = GLASS) => glass.box(x0, y0, -0.006, x1, y1, 0.006, c, false);
    /* A flat shape outlined by points in the plane of the leaf, extruded to thickness t. */
    const shape = (points, c, t = T, into = solid, ink = true) => {
      const n = points.length, cx = points.reduce((s, p) => s + p[0], 0) / n, cy = points.reduce((s, p) => s + p[1], 0) / n;
      for (const z of [-t / 2, t / 2]) for (let i = 0; i < n; i++) into.tri([cx, cy, z], [...points[i], z], [...points[(i + 1) % n], z], c);
      for (let i = 0; i < n; i++) {
        const a = points[i], b = points[(i + 1) % n];
        into.quad([...a, -t / 2], [...b, -t / 2], [...b, t / 2], [...a, t / 2], c);
        if (into === solid && ink) for (const z of [-t / 2, t / 2]) into.line([...a, z], [...b, z]);
      }
    };
    /* A line along a curve, on both faces. */
    const trace = (points, closed, t = T) => { for (let i = 0; i + (closed ? 0 : 1) < points.length; i++) for (const z of [-t / 2, t / 2]) solid.line([...points[i], z], [...points[(i + 1) % points.length], z]); };
    return { solid, glass, left, right, block, frame, panel, pane, shape, trace };
  }

  /* An arch of points from the right springing to the left one. */
  const crown = (x0, x1, spring, rise, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI;
    return [(x0 + x1) / 2 + Math.cos(a) * ((x1 - x0) / 2), spring + Math.sin(a) * rise];
  });

  /* Glass divided into columns and rows by slim bars, inside the given opening. */
  function lites(k, x0, y0, x1, y1, columns, rows, T, colour, bar = 0.022) {
    k.pane(x0, y0, x1, y1);
    for (let i = 1; i < columns; i++) { const x = x0 + ((x1 - x0) * i) / columns; k.block(x - bar / 2, y0, x + bar / 2, y1, T * 0.7, colour); }
    for (let j = 1; j < rows; j++) { const y = y0 + ((y1 - y0) * j) / rows; k.block(x0, y - bar / 2, x1, y + bar / 2, T * 0.7, colour); }
  }

  const DESIGNS = {
    sixpanel(k, L, H, T) {
      const s = Math.min(0.11, L / 7), mid = 0.09;
      k.frame(s, 0.11, 0.2);
      k.block(-mid / 2, 0.2, mid / 2, H - 0.11);
      const breaks = [0.78, H - 0.55];
      for (const y of breaks) { k.block(k.left + s, y, -mid / 2, y + 0.11); k.block(mid / 2, y, k.right - s, y + 0.11); }
      const rows = [[0.2, breaks[0]], [breaks[0] + 0.11, breaks[1]], [breaks[1] + 0.11, H - 0.11]];
      for (const [lo, hi] of rows) { k.panel(k.left + s, lo, -mid / 2, hi); k.panel(mid / 2, lo, k.right - s, hi); }
    },
    archpanel(k, L, H, T, c) {
      const s = Math.min(0.12, L / 6), x0 = k.left + s, x1 = k.right - s, spring = H - 0.34, rise = Math.min(0.2, (x1 - x0) / 3);
      k.block(k.left, 0, x0, H); k.block(x1, 0, k.right, H); k.block(x0, 0, x1, 0.22); k.block(x0, 0.9, x1, 1.02);
      k.shape([[x0, H], [x0, spring], ...crown(x0, x1, spring, rise).reverse(), [x1, H]], c);
      k.panel(x0, 0.22, x1, 0.9);
      k.shape([[x0, 1.02], [x1, 1.02], ...crown(x0, x1, spring, rise)], shade(c, 0.9), T * 0.4);
      const i = 0.05;
      k.shape([[x0 + i, 1.02 + i], [x1 - i, 1.02 + i], ...crown(x0 + i, x1 - i, spring, rise - i)], shade(c, 0.97), T * 0.75);
    },
    craftsman(k, L, H, T, c) {
      const s = Math.min(0.12, L / 6), x0 = k.left + s, x1 = k.right - s, shelf = H - 0.5;
      k.frame(s, 0.13, 0.22);
      k.block(x0, shelf - 0.1, x1, shelf);
      lites(k, x0, shelf, x1, H - 0.13, 3, 1, T, c, 0.045);
      k.block(-0.045, 0.22, 0.045, shelf - 0.1);
      k.panel(x0, 0.22, -0.045, shelf - 0.1); k.panel(0.045, 0.22, x1, shelf - 0.1);
      k.solid.box(x0 - 0.02, shelf - 0.02, -T / 2 - 0.02, x1 + 0.02, shelf + 0.015, T / 2 + 0.02, c); // the little shelf
    },
    french10(k, L, H, T, c) { const s = Math.min(0.1, L / 7); k.frame(s, 0.1, 0.24); lites(k, k.left + s, 0.24, k.right - s, H - 0.1, 2, 5, T, c); },
    french15(k, L, H, T, c) { const s = Math.min(0.09, L / 8); k.frame(s, 0.09, 0.22); lites(k, k.left + s, 0.22, k.right - s, H - 0.09, 3, 5, T, c); },
    frosted(k, L, H) { const s = Math.min(0.1, L / 7); k.frame(s, 0.1, 0.22); k.pane(k.left + s, 0.22, k.right - s, H - 0.1, FROST); },
    reededglass(k, L, H, T) {
      const s = Math.min(0.1, L / 7), x0 = k.left + s, x1 = k.right - s, n = Math.max(6, Math.round((x1 - x0) / 0.035)), each = (x1 - x0) / n;
      k.frame(s, 0.1, 0.22);
      for (let i = 0; i < n; i++) { k.pane(x0 + each * i, 0.22, x0 + each * (i + 1), H - 0.1, i % 2 ? GLASS : FROST); k.glass.line([x0 + each * i, 0.22, T / 6], [x0 + each * i, H - 0.1, T / 6]); }
    },
    steelgrid(k, L, H, T) {
      const s = 0.035;
      k.frame(s, 0.035, 0.06, STEEL, T * 0.8);
      lites(k, k.left + s, 0.06, k.right - s, H - 0.035, L > 0.6 ? 2 : 1, 4, T * 0.8, STEEL, 0.02);
    },
    steelarch(k, L, H, T) {
      const s = 0.035, x0 = k.left + s, x1 = k.right - s, rise = (x1 - x0) / 2, spring = H - rise - 0.04;
      k.block(k.left, 0, x0, H, T * 0.8, STEEL); k.block(x1, 0, k.right, H, T * 0.8, STEEL); k.block(x0, 0, x1, 0.07, T * 0.8, STEEL);
      k.block(x0, H - 0.03, x1, H, T * 0.8, STEEL);
      lites(k, x0, 0.07, x1, spring, 2, 3, T * 0.8, STEEL, 0.02);
      k.shape([[x0, spring], ...crown(x0, x1, spring, rise).reverse(), [x1, spring]], GLASS, 0.012, k.glass);
      const arc = crown(x0, x1, spring, rise);
      for (let i = 0; i + 1 < arc.length; i++) k.shape([arc[i], arc[i + 1], [arc[i + 1][0], H - 0.03], [arc[i][0], H - 0.03]], STEEL, T * 0.8, k.solid, false);
      k.trace(arc, false, T * 0.8);
      k.block(-0.01, spring, 0.01, H - 0.04, T * 0.6, STEEL);
      k.block(x0, spring - 0.012, x1, spring + 0.012, T * 0.6, STEEL);
    },
    lites3(k, L, H, T, c) { // a modern slab with three level slots of glass
      const x0 = k.left + L * 0.18, x1 = k.right - L * 0.18, tops = [H - 0.32, H - 0.82, H - 1.32];
      let y = 0;
      for (const top of [...tops].reverse()) { k.block(k.left, y, k.right, top - 0.16); k.block(k.left, top - 0.16, x0, top); k.block(x1, top - 0.16, k.right, top); k.pane(x0, top - 0.16, x1, top, FROST); y = top; }
      k.block(k.left, y, k.right, H);
    },
    slimlite(k, L, H) { // one tall narrow window beside the handle
      const x0 = k.right - L * 0.36, x1 = k.right - L * 0.22;
      k.block(k.left, 0, x0, H); k.block(x1, 0, k.right, H); k.block(x0, 0, x1, 0.25); k.block(x0, H - 0.18, x1, H);
      k.pane(x0, 0.25, x1, H - 0.18, FROST);
    },
    oval(k, L, H, T, c) {
      const rx = L * 0.24, ry = 0.46, cy = H - 0.72, x0 = -rx, x1 = rx;
      const ring = (grow, n = 24) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * (rx + grow), cy + Math.sin((i / n) * TAU) * (ry + grow)]);
      k.block(k.left, 0, x0, H); k.block(x1, 0, k.right, H); k.block(x0, 0, x1, cy - ry); k.block(x0, cy + ry, x1, H);
      const inner = ring(0), box = (p) => { const s = Math.max(Math.abs(p[0]) / rx, Math.abs(p[1] - cy) / ry) || 1; return [p[0] / s, cy + (p[1] - cy) / s]; };
      for (let i = 0; i < inner.length; i++) { const j = (i + 1) % inner.length; k.shape([inner[i], box(inner[i]), box(inner[j]), inner[j]], c, T * 0.98, k.solid, false); }
      const outer = ring(0.03);
      for (let i = 0; i < inner.length; i++) { const j = (i + 1) % inner.length; k.shape([inner[i], outer[i], outer[j], inner[j]], shade(c, 0.85), T + 0.012, k.solid, false); }
      k.trace(inner, true, T + 0.012); k.trace(outer, true, T + 0.012);
      k.shape(inner, FROST, 0.012, k.glass);
      k.panel(k.left + 0.13, 0.18, k.right - 0.13, cy - ry - 0.14);
    },
    fanlite(k, L, H, T, c) { // a half-round window over four panels
      const s = Math.min(0.11, L / 7), x0 = k.left + s, x1 = k.right - s, r = (x1 - x0) / 2, spring = H - 0.13 - Math.min(r, 0.3), rise = Math.min(r, 0.3);
      k.frame(s, 0.13, 0.2);
      k.shape([[x0, H - 0.13], [x0, spring], ...crown(x0, x1, spring, rise).reverse(), [x1, H - 0.13]], c, T * 0.98);
      k.shape(crown(x0, x1, spring, rise), GLASS, 0.012, k.glass);
      for (const a of [45, 90, 135]) { const t = (a / 180) * Math.PI, ex = Math.cos(t) * r, ey = spring + Math.sin(t) * rise; k.shape([[-0.008, spring], [0.008, spring], [ex + 0.008, ey], [ex - 0.008, ey]], c, T * 0.7); }
      k.block(x0, spring - 0.09, x1, spring);
      k.block(-0.045, 0.2, 0.045, spring - 0.09); k.block(x0, 0.82, -0.045, 0.94); k.block(0.045, 0.82, x1, 0.94);
      for (const [lo, hi] of [[0.2, 0.82], [0.94, spring - 0.09]]) { k.panel(x0, lo, -0.045, hi); k.panel(0.045, lo, x1, hi); }
    },
    louvre(k, L, H, T, c) {
      const s = Math.min(0.08, L / 7), x0 = k.left + s, x1 = k.right - s, mid = 0.92;
      k.frame(s, 0.09, 0.15);
      k.block(x0, mid, x1, mid + 0.1);
      for (const [lo, hi] of [[0.15, mid], [mid + 0.1, H - 0.09]]) {
        const n = Math.floor((hi - lo) / 0.055), each = (hi - lo) / n;
        for (let i = 0; i < n; i++) {
          const y = lo + each * i;
          for (const side of [-1, 1]) k.solid.quad([x0, y + each, 0], [x1, y + each, 0], [x1, y + 0.012, side * T * 0.45], [x0, y + 0.012, side * T * 0.45], shade(c, 0.93));
          for (const side of [-1, 1]) k.solid.line([x0, y + 0.012, side * T * 0.45], [x1, y + 0.012, side * T * 0.45]);
        }
      }
    },
    slats(k, L, H, T, c) {
      k.block(k.left, 0, k.right, H, T * 0.7, shade(c, 0.6));
      const n = Math.max(6, Math.round(L / 0.06)), each = L / n;
      for (let i = 0; i < n; i++) k.block(k.left + each * i + each * 0.16, 0.001, k.left + each * (i + 1) - each * 0.16, H - 0.001, T + 0.014, i % 3 ? c : shade(c, 0.94));
    },
    planks(k, L, H, T, c) {
      const n = Math.max(4, Math.round(L / 0.14)), each = L / n;
      for (let i = 0; i < n; i++) k.block(k.left + each * i, 0, k.left + each * (i + 1), H, T, shade(c, [1, 0.94, 1.04, 0.9][i % 4]));
    },
    zbrace(k, L, H, T, c) { brace(k, L, H, T, c, [[0.2, H / 2 - 0.06], [H / 2 + 0.06, H - 0.2]], false); },
    xbrace(k, L, H, T, c) { brace(k, L, H, T, c, [[0.2, H / 2 - 0.06], [H / 2 + 0.06, H - 0.2]], true); },
    grooves(k, L, H, T, c) {
      k.block(k.left, 0, k.right, H);
      for (let i = 1; i < 6; i++) for (const z of [-T / 2 - 0.001, T / 2 + 0.001]) {
        const y = (H * i) / 6;
        k.solid.quad([k.left, y - 0.004, z], [k.right, y - 0.004, z], [k.right, y + 0.004, z], [k.left, y + 0.004, z], shade(c, 0.6));
      }
    },
    inlay(k, L, H, T) { // a flat slab with a slim brass line down and across it
      k.block(k.left, 0, k.right, H);
      const x = k.right - L * 0.28;
      for (const side of [-1, 1]) {
        k.solid.box(x, 0.02, side * T / 2 - 0.002, x + 0.012, H - 0.02, side * T / 2 + 0.003, HARDWARE.brass, false);
        k.solid.box(k.left + 0.02, H - 0.42, side * T / 2 - 0.002, x, H - 0.408, side * T / 2 + 0.003, HARDWARE.brass, false);
      }
    },
  };

  /* Planks with rails and diagonals across them, as on a barn door. */
  function brace(k, L, H, T, c, fields, cross) {
    DESIGNS.planks(k, L, H, T * 0.8, c);
    const dark = shade(c, 0.88), t = T + 0.016, w = 0.09;
    for (const y of [0.11, H / 2 - 0.05, H - 0.2]) k.block(k.left, y, k.right, y + w, t, dark);
    k.block(k.left, 0.11 + w, k.left + w, H / 2 - 0.05, t, dark); k.block(k.right - w, 0.11 + w, k.right, H / 2 - 0.05, t, dark);
    k.block(k.left, H / 2 + 0.04, k.left + w, H - 0.2, t, dark); k.block(k.right - w, H / 2 + 0.04, k.right, H - 0.2, t, dark);
    const x0 = k.left + w, x1 = k.right - w;
    for (const [i, [lo, hi]] of fields.entries()) {
      const strut = (a, b) => k.shape([[a[0], a[1] - 0.05], [a[0], a[1] + 0.05], [b[0], b[1] + 0.05], [b[0], b[1] - 0.05]], dark, t - 0.004);
      if (cross || i === 0) strut([x0, lo + 0.05], [x1, hi - 0.05]);
      if (cross || i === 1) strut([x0, hi - 0.05], [x1, lo + 0.05]);
    }
  }

  const made = new Map();
  /* The two models of a leaf: what is solid and what is glass. */
  function make(kind, L, H, T, colour) {
    const key = `${kind}|${L.toFixed(3)}|${H.toFixed(3)}|${T.toFixed(3)}|${colour}`;
    if (made.has(key)) return made.get(key);
    const k = kit(L, H, T, colour);
    DESIGNS[kind](k, L, H, T, colour);
    const model = (s, extra) => (s.col.length ? { id: `door-${made.size}-${extra.alpha || 1}`, name: 'door', dims: { w: L, h: H, d: T }, pos: Float32Array.from(s.pos), col: Uint8Array.from(s.col), edges: Float32Array.from(s.edges), ...extra } : null);
    const out = [model(k.solid, {}), model(k.glass, { alpha: 0.45 })].filter(Boolean);
    if (made.size > 80) made.delete(made.keys().next().value);
    made.set(key, out);
    return out;
  }

  const has = (kind) => Object.prototype.hasOwnProperty.call(DESIGNS, kind);
  /* Stand a leaf in the 3D scene between the plan points a and b. */
  function place(b3, a, b, thickness, y0, y1, kind, colour) {
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L < 0.12 || y1 - y0 < 0.3) return;
    const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, hex = /^#[0-9a-f]{6}$/i.test(colour) ? colour : '#e8e4da';
    for (const model of make(kind, L, y1 - y0, thickness, hex)) {
      b3.mesh(model, (x, y, z) => [a.x + ux * (x + L / 2) - uy * z, y0 + y, a.y + uy * (x + L / 2) + ux * z]);
    }
  }

  const KINDS = [['sixpanel', 'Six panel'], ['archpanel', 'Arched panels'], ['craftsman', 'Craftsman'], ['french10', 'French, 10 panes'], ['french15', 'French, 15 panes'], ['frosted', 'Frosted glass'],
    ['reededglass', 'Reeded glass'], ['steelgrid', 'Black steel and glass'], ['steelarch', 'Black steel, arched'], ['lites3', 'Modern, three windows'], ['slimlite', 'Modern, slim window'], ['oval', 'Oval window'],
    ['fanlite', 'Fan window'], ['louvre', 'Louvred'], ['slats', 'Slatted wood'], ['planks', 'Plank'], ['zbrace', 'Barn, Z brace'], ['xbrace', 'Barn, X brace'], ['grooves', 'Grooved'], ['inlay', 'Brass inlay']];

  const Doors = { has, make, place, KINDS, HARDWARE };
  if (typeof module !== 'undefined' && module.exports) module.exports = Doors;
  else root.Doors = Doors;
})(this);
