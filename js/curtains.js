/* Curtains and blinds: folded fabric with its heading, hem, rod and tie-backs. Each is built as a small model of
   coloured triangles with its own ink lines. x is across the window, y is up, z comes out from the wall. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const hexes = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const toHex = (v) => `#${v.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`;
  const shade = (c, k) => toHex(hexes(c).map((v) => v * k));
  const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const METAL = { brass: '#b08f4f', black: '#2f2d2b', chrome: '#c4c6c4', wood: '#8a6a48', bronze: '#6d553c', nickel: '#a9a69e', white: '#ecebe6' };

  function sheet() {
    const pos = [], col = [], edges = [];
    const tri = (a, b, c, colour) => { pos.push(...a, ...b, ...c); const v = hexes(colour); col.push(...v); };
    const quad = (a, b, c, d, colour) => { tri(a, b, c, colour); tri(a, c, d, colour); };
    const line = (a, b) => edges.push(...a, ...b);
    /* A block, inked along its twelve edges unless told not to. */
    const box = (x0, y0, z0, x1, y1, z1, colour, ink = true) => {
      const p = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
      for (const [a, b, c, d] of [[0, 1, 2, 3], [4, 7, 6, 5], [3, 2, 6, 7], [1, 0, 4, 5], [0, 3, 7, 4], [2, 1, 5, 6]]) quad(p[a], p[b], p[c], p[d], colour);
      if (ink) for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) line(p[a], p[b]);
    };
    /* A round bar from a to b. */
    const rod = (a, b, r, colour, sides = 8) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || 1;
      const up = Math.abs(d[1] / len) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
      const ul = Math.hypot(...u) || 1; u = u.map((v) => (v / ul) * r);
      let v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      v = v.map((n) => n / len);
      const ring = (p) => Array.from({ length: sides }, (_, i) => { const t = (i / sides) * TAU; return [0, 1, 2].map((k) => p[k] + Math.cos(t) * u[k] + Math.sin(t) * v[k]); });
      const from = ring(a), to = ring(b);
      for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; quad(from[i], from[j], to[j], to[i], colour); }
      line(from[0], to[0]); line(from[sides >> 1], to[sides >> 1]);
    };
    return { pos, col, edges, tri, quad, line, box, rod };
  }

  /* How the cloth stands out at a point `u` of the way across a panel of `n` folds, `v` of the way down. */
  const FOLDS = {
    ripple: { pitch: 0.16, wave: (p) => Math.sin(p * TAU) },
    pinch: { pitch: 0.17, wave: (p, v) => { const s = Math.sin(p * TAU); return v < 0.1 ? Math.sign(s) * Math.abs(s) ** 3 * 1.1 : s; } },
    grommet: { pitch: 0.2, wave: (p) => Math.sin(p * TAU) * 1.25 },
    gathered: { pitch: 0.085, wave: (p, v) => Math.sin(p * TAU) * 0.65 + Math.sin(p * TAU * 2.3 + v * 2) * 0.22 },
    tab: { pitch: 0.2, wave: (p, v) => Math.sin(p * TAU) * (0.45 + 0.55 * v) },
  };

  /* One hanging panel between x0 and x1, from `top` to `bottom`. */
  function panel(s, { x0, x1, top, bottom, deep, head = 'pinch', fabric, trim, style = 'plain', tie = 0, outer = -1, puddle = false, random, sheer = false }) {
    const fold = FOLDS[head] || FOLDS.pinch, wide = x1 - x0;
    const n = Math.max(2, Math.round((wide / fold.pitch) * (tie ? 1.5 : 1)));
    const cols = n * 7, rows = tie ? 16 : 8;
    const phase = random() * 0.2, lean = Array.from({ length: n + 2 }, () => random());
    const at = (i, j) => {
      const u = i / cols, v = j / rows;
      let lo = x0, hi = x1;
      if (tie) { // drawn in to the outer side by the tie-back, spreading again below it
        const pinch = v < tie ? Math.sin((v / tie) * (Math.PI / 2)) ** 2 : 1 - 0.55 * Math.sin((Math.min(1, (v - tie) / (1 - tie))) * (Math.PI / 2));
        const keep = wide * (1 - 0.74 * pinch);
        if (outer < 0) hi = x0 + keep; else lo = x1 - keep;
      }
      const k = Math.floor(u * n), soft = 1 + (lean[k] - 0.5) * 0.45 * v;
      const z = fold.wave(u * n + phase * v, v) * deep * soft * (tie ? 1 - 0.35 * Math.sin(Math.PI * Math.min(1, v / tie / 2)) : 1);
      let y = top + (bottom - top) * v;
      if (tie && v < tie) y -= (outer < 0 ? u : 1 - u) * (top - bottom) * 0.05 * Math.sin((v / tie) * Math.PI); // the swag
      let out = z;
      if (puddle && j === rows) { y = 0.012; out = z * 1.6 + 0.07; }
      return [lo + (hi - lo) * u, y, out];
    };
    for (let i = 0; i < cols; i++) {
      const u = (i + 0.5) / cols;
      for (let j = 0; j < rows; j++) {
        const v = (j + 0.5) / rows, a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
        let colour = fabric;
        if (style === 'stripe' && Math.floor(u * n * 1.75) % 2) colour = trim;
        if (style === 'edge' && (outer < 0 ? u > 1 - 0.09 / wide : u < 0.09 / wide)) colour = trim;
        if (style === 'band' && v > 0.68) colour = trim;
        if (style === 'twotone' && v < 0.12) colour = trim;
        // folds that turn away from the light are a touch darker
        s.quad(a, b, c, d, shade(colour, 0.93 + 0.09 * Math.max(-1, Math.min(1, (a[2] + b[2]) / 2 / Math.max(0.01, deep)))));
      }
    }
    if (sheer) return at;
    for (let i = 0; i < cols; i++) { s.line(at(i, 0), at(i + 1, 0)); s.line(at(i, rows), at(i + 1, rows)); }
    for (let j = 0; j < rows; j++) { s.line(at(0, j), at(0, j + 1)); s.line(at(cols, j), at(cols, j + 1)); }
    for (let k = 0; k < n; k++) { // a line down the deep of each fold
      const i = k * 7 + 5;
      for (let j = head === 'pinch' ? 1 : 0; j < rows; j++) s.line(at(i, j), at(i, j + 1));
    }
    return at;
  }

  /* The end of a rod at `x`, pointing `side` (-1 or 1). */
  function finial(s, kind, x, side, up, z, r, C) {
    const step = (from, to, radius, colour = C) => s.rod([x + side * from, up, z], [x + side * to, up, z], radius, colour, 10);
    if (kind === 'cap') { step(0, 0.022, r * 1.5); return; }
    if (kind === 'crystal') { step(0, 0.014, r * 1.4); for (const [a, b, k] of [[0.014, 0.03, 2.4], [0.03, 0.05, 3.1], [0.05, 0.066, 2.2], [0.066, 0.076, 1]]) step(a, b, r * k, '#cfe0e4'); return; }
    if (kind === 'spear') { step(0, 0.015, r * 1.8); for (let i = 0; i < 6; i++) step(0.015 + i * 0.016, 0.031 + i * 0.016, r * (2.3 - i * 0.38)); return; }
    if (kind === 'scroll') { // the rod curls down and round on itself
      let p = [x, up, z];
      for (let i = 1; i <= 16; i++) {
        const a = (i / 16) * TAU * 1.25, R = 0.045 * (1 - i / 26);
        const q = [x + side * Math.sin(a) * R, up - 0.045 + Math.cos(a) * R, z];
        s.rod(p, q, r * 0.6, C, 6); p = q;
      }
      return;
    }
    step(0, 0.02, r * 2.2); step(0.02, 0.045, r * 1.5);
  }

  /* The pole across the top, its ends, brackets and whatever the heading hangs by. */
  function pole(s, { w, y, deep, metal, head, panels, style = 'ball' }) {
    const C = METAL[metal];
    if (!C) { s.box(-w / 2, y + 0.005, -0.03, w / 2, y + 0.035, 0.03, '#eceae4'); return; } // a ceiling track
    const z = head === 'grommet' || head === 'gathered' ? 0 : -0.01, up = y + (head === 'tab' ? 0.055 : head === 'grommet' ? -0.035 : head === 'gathered' ? -0.02 : 0.03);
    const r = style === 'pipe' ? 0.019 : style === 'wood' ? 0.024 : 0.014;
    s.rod([-w / 2 - 0.02, up, z], [w / 2 + 0.02, up, z], r, C);
    for (const side of [-1, 1]) {
      const x = side * (w / 2 + 0.02), foot = side * (w / 2 - 0.04), wall = z - deep - 0.02;
      if (style === 'return') { // the rod turns a corner back into the wall, so no light gets round the end
        s.rod([x, up, z], [x + side * 0.015, up, z - 0.025], r, C); s.rod([x + side * 0.015, up, z - 0.025], [x + side * 0.015, up, wall], r, C);
        s.rod([x + side * 0.015, up, wall], [x + side * 0.015, up, wall + 0.008], r * 2.4, C, 10);
        continue;
      }
      if (style === 'pipe') { // plumbing pipe: collars, an elbow and a round flange on the wall
        s.rod([x - side * 0.01, up, z], [x + side * 0.03, up, z], r * 1.45, C, 10);
        s.rod([foot, up, wall], [foot, up, z], r, C, 8);
        s.rod([foot, up, z - 0.035], [foot, up, z + 0.012], r * 1.45, C, 10);
        s.rod([foot, up, wall], [foot, up, wall + 0.012], r * 2.8, C, 12);
        continue;
      }
      finial(s, style, x, side, up, z, r, C);
      s.rod([foot, up, wall], [foot, up, z], 0.007, C, 6);
      s.box(foot - 0.014, up - 0.04, wall - 0.004, foot + 0.014, up + 0.02, wall + 0.006, C); // the bracket's plate
    }
    for (const [x0, x1] of panels) {
      const n = Math.max(3, Math.round((x1 - x0) / 0.16));
      for (let i = 0; i < n; i++) {
        const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
        if (head === 'tab') s.box(x - 0.022, y - 0.02, z - 0.02, x + 0.022, up + r + 0.004, z + 0.022, s.fabric);
        else if (head === 'grommet') s.rod([x, up, deep * 0.55], [x, up, deep * 0.55 + 0.006], 0.032, '#55534f', 12);
        else if (head !== 'gathered' && head !== 'ripple') s.rod([x - 0.004, up, z], [x + 0.004, up, z], r * 1.7, C, 10);
      }
    }
  }

  /* A rod on its own, with a few rings, to hang over a window. */
  function bare(s, o, w, h) {
    const { metal = 'brass', finial: style = 'ball' } = o, spread = (x0, x1) => [x0, x1];
    pole(s, { w, y: h - 0.07, deep: 0.05, metal, head: 'pinch', style, panels: [spread(-w / 2, -w / 2 + 0.34), spread(w / 2 - 0.34, w / 2)] });
    if (o.double) s.rod([-w / 2, h - 0.04, -0.06], [w / 2, h - 0.04, -0.06], 0.009, METAL[metal] || METAL.chrome);
  }

  /* ---------- hanging curtains ---------- */
  function drapes(s, o, w, h, deep, random) {
    const { head = 'pinch', open = 'split', fabric = '#e9e3d5', trim = '#2f2d2b', style = 'plain', metal = 'brass', hem = 'floor', tied = false } = o;
    const top = h - 0.07, bottom = hem === 'puddle' ? 0.012 : hem === 'sill' ? h * 0.42 : 0.015;
    const amp = Math.max(0.025, Math.min(deep * 0.36, 0.065));
    s.fabric = fabric;
    const spans = open === 'closed' ? [[-w / 2, w / 2, -1]] : open === 'pairclosed' ? [[-w / 2, -0.004, -1], [0.004, w / 2, 1]]
      : open === 'left' ? [[-w / 2, -w / 2 + w * 0.36, -1]] : [[-w / 2, -w / 2 + Math.max(0.2, w * (tied ? 0.42 : 0.23)), -1], [w / 2 - Math.max(0.2, w * (tied ? 0.42 : 0.23)), w / 2, 1]];
    for (const [x0, x1, outer] of spans) {
      panel(s, { x0, x1, top, bottom, deep: amp, head, fabric, trim, style, outer, tie: tied ? 0.6 : 0, puddle: hem === 'puddle', random });
      if (tied) { // the band that holds it back, with its hook
        const y = top + (bottom - top) * 0.6, keep = (x1 - x0) * 0.27;
        const a = outer < 0 ? x0 : x1 - keep, b = outer < 0 ? x0 + keep : x1;
        s.box(a, y - 0.03, -amp - 0.01, b, y + 0.03, amp + 0.012, o.trim ? trim : shade(fabric, 0.8));
        s.rod([outer < 0 ? a : b, y, -amp - 0.05], [outer < 0 ? a : b, y, 0], 0.012, METAL[metal] || METAL.chrome, 8);
      }
    }
    pole(s, { w, y: top, deep: amp, metal, head, panels: spans, style: o.finial });
    if (o.double && METAL[metal]) s.rod([-w / 2, top + 0.03, -amp - 0.008], [w / 2, top + 0.03, -amp - 0.008], 0.009, METAL[metal]); // a second rod for the sheer
  }

  function valance(s, o, w, h, deep, random) {
    const { fabric = '#e9e3d5', trim = '#8a6a48', shape = 'gathered' } = o;
    s.fabric = fabric;
    if (shape === 'box') { // a padded pelmet
      s.box(-w / 2, h - 0.3, -deep / 2, w / 2, h, deep / 2, fabric);
      s.box(-w / 2 - 0.004, h - 0.3, deep / 2 - 0.004, w / 2 + 0.004, h - 0.275, deep / 2 + 0.006, trim, false);
      s.box(-w / 2 - 0.004, h - 0.025, deep / 2 - 0.004, w / 2 + 0.004, h, deep / 2 + 0.006, trim, false);
    } else {
      panel(s, { x0: -w / 2, x1: w / 2, top: h - 0.03, bottom: h - 0.34, deep: Math.min(0.045, deep * 0.3), head: 'gathered', fabric, trim, style: 'band', random });
      pole(s, { w, y: h - 0.03, deep: 0.04, metal: 'brass', head: 'gathered', panels: [] });
    }
  }

  function cafe(s, o, w, h, deep, random) {
    const { fabric = '#f0ece2', trim = '#6f7d5e', style = 'plain', metal = 'brass' } = o;
    s.fabric = fabric;
    panel(s, { x0: -w / 2 + 0.01, x1: -0.006, top: h - 0.03, bottom: 0.01, deep: 0.022, head: 'gathered', fabric, trim, style, outer: -1, random });
    panel(s, { x0: 0.006, x1: w / 2 - 0.01, top: h - 0.03, bottom: 0.01, deep: 0.022, head: 'gathered', fabric, trim, style, outer: 1, random });
    const C = METAL[metal];
    s.rod([-w / 2, h - 0.02, 0], [w / 2, h - 0.02, 0], 0.009, C);
    for (const side of [-1, 1]) s.rod([side * w / 2, h - 0.02, 0], [side * (w / 2 + 0.02), h - 0.02, 0], 0.018, C);
  }

  /* ---------- blinds, drawn part way down ---------- */
  const headrail = (s, w, h, colour) => s.box(-w / 2, h - 0.055, -0.02, w / 2, h, 0.045, colour);

  function roman(s, o, w, h) {
    const { fabric = '#e4dccb', trim = '#8a6a48', style = 'plain' } = o, folds = 4, down = h * 0.3;
    const strip = (x0, x1, colour) => {
      s.quad([x0, h - 0.055, 0.02], [x1, h - 0.055, 0.02], [x1, down + 0.2, 0.02], [x0, down + 0.2, 0.02], colour);
    };
    if (style === 'stripe') { const n = Math.max(5, Math.round(w / 0.11)); for (let i = 0; i < n; i++) strip(-w / 2 + (w * i) / n, -w / 2 + (w * (i + 1)) / n, i % 2 ? trim : fabric); }
    else strip(-w / 2, w / 2, fabric);
    s.line([-w / 2, h - 0.055, 0.02], [-w / 2, down + 0.2, 0.02]); s.line([w / 2, h - 0.055, 0.02], [w / 2, down + 0.2, 0.02]);
    // the gathered folds at the foot, each a soft roll proud of the one above
    for (let i = 0; i < folds; i++) {
      const y1 = down + 0.2 - i * 0.05, out = 0.035 + i * 0.012;
      const profile = [[y1, 0.02], [y1 - 0.035, out], [y1 - 0.07, out * 0.9], [y1 - 0.075, 0.015]];
      for (let k = 0; k + 1 < profile.length; k++) {
        const [a, za] = profile[k], [b, zb] = profile[k + 1];
        s.quad([-w / 2, a, za], [w / 2, a, za], [w / 2, b, zb], [-w / 2, b, zb], shade(fabric, k ? 0.92 : 1.02));
        s.line([-w / 2, a, za], [-w / 2, b, zb]); s.line([w / 2, a, za], [w / 2, b, zb]);
      }
      s.line([-w / 2, profile[2][0], profile[2][1]], [w / 2, profile[2][0], profile[2][1]]);
    }
    if (style === 'edge') for (const x of [-w / 2 + 0.05, w / 2 - 0.09]) s.box(x, down + 0.2, 0.021, x + 0.04, h - 0.055, 0.024, trim, false);
    headrail(s, w, h, fabric);
  }

  function roller(s, o, w, h) {
    const { fabric = '#efece4', weave = false } = o, down = h * (o.down ?? 0.28);
    s.quad([-w / 2 + 0.01, h - 0.05, 0.02], [w / 2 - 0.01, h - 0.05, 0.02], [w / 2 - 0.01, down, 0.02], [-w / 2 + 0.01, down, 0.02], fabric);
    if (weave) for (let y = down + 0.025, i = 0; y < h - 0.07; y += 0.028, i++) s.box(-w / 2 + 0.01, y, 0.019, w / 2 - 0.01, y + 0.012, 0.024, shade(fabric, i % 3 ? 0.86 : 0.76), false);
    for (const x of [-w / 2 + 0.01, w / 2 - 0.01]) s.line([x, down, 0.02], [x, h - 0.05, 0.02]);
    s.box(-w / 2 + 0.01, down - 0.025, 0.012, w / 2 - 0.01, down, 0.032, shade(fabric, 0.82));
    s.rod([-w / 2 + 0.01, h - 0.035, 0.018], [w / 2 - 0.01, h - 0.035, 0.018], 0.032, fabric, 12);
    for (const side of [-1, 1]) s.box(side * w / 2 - 0.012, h - 0.075, -0.02, side * w / 2 + 0.012, h, 0.055, '#c9c6bf');
    s.rod([w / 2 - 0.04, h - 0.04, 0.055], [w / 2 - 0.04, h * 0.45, 0.055], 0.003, '#b9b6ae', 4);
  }

  function venetian(s, o, w, h) {
    const { fabric = '#b28a5c', pitch = 0.05, tape } = o, down = 0.02, far = pitch * 0.76;
    const n = Math.min(64, Math.floor((h - 0.1 - down) / pitch));
    for (let i = 0; i < n; i++) {
      const y = h - 0.085 - i * pitch, lip = pitch * 0.32;
      s.quad([-w / 2, y + lip, -0.004], [w / 2, y + lip, -0.004], [w / 2, y - 0.2 * pitch, far], [-w / 2, y - 0.2 * pitch, far], i % 2 ? fabric : shade(fabric, 0.95));
      s.line([-w / 2, y - 0.2 * pitch, far], [w / 2, y - 0.2 * pitch, far]);
      s.line([-w / 2, y + lip, -0.004], [-w / 2, y - 0.2 * pitch, far]); s.line([w / 2, y + lip, -0.004], [w / 2, y - 0.2 * pitch, far]);
    }
    for (const x of [-w * 0.34, w * 0.34]) s.box(x - (tape ? 0.028 : 0.006), h - 0.085 - n * pitch, far + 0.001, x + (tape ? 0.028 : 0.006), h - 0.05, far + 0.003, tape || shade(fabric, 0.72), !!tape);
    s.box(-w / 2, h - 0.1 - n * pitch, -0.004, w / 2, h - 0.07 - n * pitch, far, shade(fabric, 0.9));
    headrail(s, w, h, shade(fabric, 0.92));
  }

  function vertical(s, o, w, h) {
    const { fabric = '#e9e5da' } = o, n = Math.max(4, Math.round(w / 0.09)), each = w / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + each * i, a = [x, h - 0.05, 0], b = [x + each * 0.86, h - 0.05, 0.045], c = [x + each * 0.86, 0.02, 0.045], d = [x, 0.02, 0];
      s.quad(a, b, c, d, i % 2 ? fabric : shade(fabric, 0.93));
      s.line(a, d); s.line(b, c); s.line(c, d);
    }
    headrail(s, w, h, '#d9d6cd');
  }

  function shutters(s, o, w, h) {
    const { fabric = '#f4f2ec' } = o, n = Math.max(2, Math.round(w / 0.45)), each = w / n, rail = 0.055;
    for (let k = 0; k < n; k++) {
      const x0 = -w / 2 + each * k + 0.004, x1 = -w / 2 + each * (k + 1) - 0.004;
      for (const x of [x0, x1 - rail]) s.box(x, 0, -0.005, x + rail, h, 0.03, fabric);
      for (const y of [0, h * 0.5 - rail / 2, h - rail * 1.4]) s.box(x0 + rail, y, -0.005, x1 - rail, y + rail * 1.4, 0.03, fabric);
      for (const [lo, hi] of [[rail * 1.4, h * 0.5 - rail / 2], [h * 0.5 + rail * 0.9, h - rail * 1.4]]) {
        for (let y = lo + 0.035; y < hi - 0.02; y += 0.065) {
          s.quad([x0 + rail, y + 0.022, -0.004], [x1 - rail, y + 0.022, -0.004], [x1 - rail, y - 0.022, 0.034], [x0 + rail, y - 0.022, 0.034], shade(fabric, 0.96));
          s.line([x0 + rail, y - 0.022, 0.034], [x1 - rail, y - 0.022, 0.034]);
        }
        s.box((x0 + x1) / 2 - 0.006, lo + 0.03, 0.036, (x0 + x1) / 2 + 0.006, hi - 0.03, 0.046, fabric);
      }
    }
  }

  /* A cloth folded back and forth along a line of [height, depth] points, the full width. */
  function folded(s, w, points, colour, x0 = -w / 2, x1 = w / 2) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, za] = points[i], [b, zb] = points[i + 1];
      s.quad([x0, a, za], [x1, a, za], [x1, b, zb], [x0, b, zb], shade(colour, zb > za ? 1.03 : 0.9));
      s.line([x0, b, zb], [x1, b, zb]); s.line([x0, a, za], [x0, b, zb]); s.line([x1, a, za], [x1, b, zb]);
    }
  }

  /* Honeycomb and pleated blinds: small sharp folds, then a bottom bar. */
  function pleats(s, o, w, h, pitch, out) {
    const { fabric = '#e8e3d6' } = o, down = h * (o.down ?? 0.3), n = Math.floor((h - 0.055 - down) / pitch);
    const points = Array.from({ length: n * 2 + 1 }, (_, i) => [h - 0.055 - (i * pitch) / 2, i % 2 ? 0.02 + out : 0.02]);
    folded(s, w, points, fabric);
    const y = points[points.length - 1][0];
    s.box(-w / 2, y - 0.028, 0.008, w / 2, y, 0.02 + out + 0.006, shade(fabric, 0.85));
    headrail(s, w, h, shade(fabric, 0.95));
  }
  const cellular = (s, o, w, h) => pleats(s, o, w, h, 0.048, 0.03);
  const pleated = (s, o, w, h) => pleats(s, o, w, h, 0.028, 0.016);

  function zebra(s, o, w, h) { // bands of cloth with clear gauze between them
    const { fabric = '#ded8cb' } = o, down = h * 0.24, band = 0.085;
    for (let y = h - 0.075, i = 0; y - band > down; y -= band, i++) {
      const colour = i % 2 ? '#f4f4f1' : fabric, z = 0.022;
      if (i % 2) for (const k of [0.25, 0.5, 0.75]) s.box(-w / 2 + 0.01, y - band * k, z - 0.001, w / 2 - 0.01, y - band * k + 0.004, z, colour, false);
      else { s.quad([-w / 2 + 0.01, y, z], [w / 2 - 0.01, y, z], [w / 2 - 0.01, y - band, z], [-w / 2 + 0.01, y - band, z], colour); s.line([-w / 2 + 0.01, y, z], [w / 2 - 0.01, y, z]); s.line([-w / 2 + 0.01, y - band, z], [w / 2 - 0.01, y - band, z]); }
    }
    for (const x of [-w / 2 + 0.01, w / 2 - 0.01]) s.line([x, down, 0.022], [x, h - 0.06, 0.022]);
    s.box(-w / 2 + 0.01, down - 0.03, 0.01, w / 2 - 0.01, down, 0.034, shade(fabric, 0.82));
    s.box(-w / 2, h - 0.085, -0.02, w / 2, h, 0.06, '#efeee9');
  }

  function panels(s, o, w, h) { // wide flat panels sliding past one another on a track
    const { fabric = '#e6e0d2', trim = '#cfc6b2' } = o, n = Math.max(3, Math.round(w / 0.55)), each = w / n;
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + each * i - (i ? 0.035 : 0), x1 = -w / 2 + each * (i + 1), z = 0.008 + (i % 2) * 0.026, c = i % 2 ? trim : fabric;
      s.box(x0, 0.03, z, x1, h - 0.035, z + 0.006, c);
      s.box(x0, 0.012, z - 0.004, x1, 0.04, z + 0.012, shade(c, 0.7));
    }
    s.box(-w / 2, h - 0.035, -0.01, w / 2, h, 0.055, '#dcdad3');
  }

  /* Cloth drawn up in swags: austrian all the way down, balloon only at the foot. */
  function swags(s, o, w, h, rows) {
    const { fabric = '#e9dfc9' } = o, n = Math.max(2, Math.round(w / 0.38)), cols = n * 10, down = h * 0.28, top = h - 0.055;
    const at = (i, j) => {
      const u = i / cols, v = j / 24, bulge = Math.abs(Math.sin(u * n * Math.PI));
      const low = rows > 1 ? 1 : Math.max(0, (v - 0.62) / 0.38);
      const puff = rows > 1 ? Math.abs(Math.sin(v * rows * Math.PI)) : Math.sin(Math.min(1, low) * Math.PI * 0.85);
      const y = top + (down - top) * v - (rows > 1 ? bulge * puff * 0.04 + (j === 24 ? bulge * 0.09 : 0) : bulge * low * 0.11);
      return [-w / 2 + w * u, y, 0.02 + bulge * puff * 0.075];
    };
    for (let i = 0; i < cols; i++) for (let j = 0; j < 24; j++) {
      const a = at(i, j), c = at(i + 1, j + 1);
      s.quad(a, at(i + 1, j), c, at(i, j + 1), shade(fabric, 0.9 + (a[2] + c[2]) * 0.9));
    }
    for (let i = 0; i < cols; i++) { s.line(at(i, 0), at(i + 1, 0)); s.line(at(i, 24), at(i + 1, 24)); }
    for (let k = 0; k <= n; k++) for (let j = 0; j < 24; j++) s.line(at(k * 10, j), at(k * 10, j + 1));
    headrail(s, w, h, fabric);
  }
  const austrian = (s, o, w, h) => swags(s, o, w, h, 5);
  const balloon = (s, o, w, h) => swags(s, o, w, h, 1);

  function matchstick(s, o, w, h) { // thin reeds, with a rolled valance of the same
    const { fabric = '#b9925e' } = o, down = h * 0.3;
    for (let y = h - 0.07, i = 0; y > down; y -= 0.022, i++) s.box(-w / 2, y - 0.014, 0.018 + (i % 2) * 0.002, w / 2, y, 0.024 + (i % 2) * 0.002, shade(fabric, [1, 0.86, 1.08, 0.78, 0.94][i % 5]), false);
    for (const x of [-w / 2, -w * 0.28, w * 0.28, w / 2 - 0.008]) s.box(x, down, 0.027, x + 0.008, h - 0.055, 0.029, shade(fabric, 0.6), false);
    for (const x of [-w / 2, w / 2]) s.line([x, down, 0.022], [x, h - 0.055, 0.022]);
    s.rod([-w / 2, down, 0.03], [w / 2, down, 0.03], 0.026, shade(fabric, 0.9), 10);
    s.box(-w / 2 - 0.005, h - 0.2, 0.03, w / 2 + 0.005, h - 0.055, 0.038, shade(fabric, 0.93));
    headrail(s, w, h, shade(fabric, 0.85));
  }

  function cassette(s, o, w, h) { // a blackout blind shut in a box, running in side channels
    const { fabric = '#5d5f63', trim = '#e6e5e0' } = o, down = o.down != null ? h * o.down : 0.05;
    s.quad([-w / 2 + 0.035, h - 0.1, 0.012], [w / 2 - 0.035, h - 0.1, 0.012], [w / 2 - 0.035, down, 0.012], [-w / 2 + 0.035, down, 0.012], fabric);
    for (const x of [-w / 2, w / 2 - 0.035]) s.box(x, 0, -0.005, x + 0.035, h - 0.1, 0.035, trim);
    s.box(-w / 2 + 0.035, down - 0.03, 0.006, w / 2 - 0.035, down, 0.028, shade(fabric, 0.8));
    s.box(-w / 2, h - 0.11, -0.01, w / 2, h, 0.07, trim);
  }

  const KINDS = { drapes, valance, cafe, roman, roller, venetian, vertical, shutters, cellular, pleated, zebra, panels, austrian, balloon, matchstick, cassette, rod: bare };

  const made = new Map();
  /* The model for a curtain's options at a size. */
  function make(o, w, h, d) {
    const key = `${JSON.stringify(o)}|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
    if (made.has(key)) return made.get(key);
    const s = sheet(), random = dice(9 + Math.round(w * 100));
    (KINDS[o.kind] || drapes)(s, o, w, h, d, random);
    if (o.sheer && o.lined !== false && o.under) drapes(s, o.under, w, h, d, random);
    const model = {
      id: `curtain-${made.size}`, name: 'curtain', dims: { w, h, d }, pos: Float32Array.from(s.pos), col: Uint8Array.from(s.col),
      edges: Float32Array.from(o.sheer ? [] : s.edges), soft: true, ...(o.sheer ? { alpha: 0.55 } : {}),
    };
    if (made.size > 60) made.delete(made.keys().next().value);
    made.set(key, model);
    return model;
  }
  /* A layered window is two models: the sheer behind, the curtains in front. */
  function parts(o, w, h, d) {
    if (!o.layered) return [make(o, w, h, d)];
    const back = { kind: 'drapes', head: 'ripple', open: 'closed', fabric: o.layered, sheer: true, metal: 'none' };
    return [{ model: make(back, w - 0.06, h - 0.03, d * 0.4), z: -0.07 }, /* shallow folds, well clear of the curtains */ { model: make({ ...o, layered: undefined }, w, h, d), z: 0.035 }];
  }

  const optionsOf = (el) => (el.unit && el.unit.curtain) || (el.style === 'model' ? { kind: 'drapes', head: 'ripple', open: 'closed', fabric: '#f2eee4', sheer: true } : { kind: 'drapes' });
  const withFill = (el, o) => (/^#[0-9a-f]{6}$/i.test(el.fill) ? { ...o, fabric: el.fill } : o);
  const USUAL = 2.4;

  function draw3d(k) {
    const { el, w, h, at, base, b3 } = k, o = withFill(el, optionsOf(el));
    const tall = el.tall > 0 ? el.tall : USUAL;
    for (const part of parts(o, w, tall, h)) {
      const model = part.model || part, shift = part.z || 0;
      // inside a window it is packed into the depth of the ledge, its back to the glass
      let back = 0, squeeze = 1;
      if (o.mount === 'inside') {
        let lo = Infinity, hi = -Infinity;
        for (let i = 2; i < model.pos.length; i += 3) { lo = Math.min(lo, model.pos[i]); hi = Math.max(hi, model.pos[i]); }
        squeeze = Math.min(1, h / (hi - lo || 1));
        back = -h / 2 - lo * squeeze;
      }
      b3.mesh(model, (x, y, z) => { const p = at(x, z * squeeze + shift + back); return [p.x, base + y, p.y]; });
    }
  }

  /* Plan: the fold line of each panel, a plain double line for a blind. */
  function plan(ctx, el, w, h) {
    const o = optionsOf(el), deep = Math.min(h * 0.4, 0.07);
    const wave = (x0, x1, folds, amp) => {
      ctx.beginPath();
      const steps = Math.max(8, Math.round(folds * 8));
      for (let i = 0; i <= steps; i++) { const x = x0 + ((x1 - x0) * i) / steps, y = Math.sin((i / steps) * folds * TAU) * amp; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    };
    const straight = (y) => { ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.lineTo(w / 2, y); ctx.stroke(); };
    if (['roman', 'roller', 'venetian', 'shutters', 'cellular', 'pleated', 'zebra', 'austrian', 'balloon', 'matchstick', 'cassette'].includes(o.kind)) { straight(-0.02); straight(0.025); return; }
    if (o.kind === 'panels') { const n = Math.max(3, Math.round(w / 0.55)); for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.moveTo(-w / 2 + (w * i) / n - (i ? 0.035 : 0), i % 2 ? 0.02 : -0.02); ctx.lineTo(-w / 2 + (w * (i + 1)) / n, i % 2 ? 0.02 : -0.02); ctx.stroke(); } return; }
    if (o.kind === 'rod') { straight(0); for (const x of [-w / 2, w / 2]) { ctx.beginPath(); ctx.arc(x, 0, 0.03, 0, TAU); ctx.stroke(); } return; }
    if (o.kind === 'vertical') { for (let x = -w / 2; x < w / 2 - 0.05; x += 0.09) { ctx.beginPath(); ctx.moveTo(x, -0.02); ctx.lineTo(x + 0.075, 0.03); ctx.stroke(); } return; }
    if (o.shape === 'box') { ctx.strokeRect(-w / 2, -h / 2, w, h); return; } // a pelmet is a box, not folds
    if (o.layered) straight(-deep);
    else if (!o.sheer && (o.kind || 'drapes') === 'drapes') straight(-deep - 0.015);
    const open = o.kind === 'valance' || o.kind === 'cafe' ? 'closed' : o.open || 'split';
    if (open === 'split') for (const s of [-1, 1]) { const far = (s * w) / 2, near = s * (w / 2 - Math.max(0.2, w * (o.tied ? 0.42 : 0.23))); wave(Math.min(far, near), Math.max(far, near), Math.max(2, Math.abs(far - near) / 0.14), deep); }
    else if (open === 'left') wave(-w / 2, -w / 2 + w * 0.36, Math.max(2, (w * 0.36) / 0.14), deep);
    else wave(-w / 2, w / 2, w / 0.17, deep);
  }

  /* How deep a ledge each kind of blind needs to hang inside a window, in metres. Others hang outside. */
  const DEPTH = { roller: 0.038, venetian: 0.05, shutters: 0.064, cellular: 0.025, pleated: 0.022, roman: 0.04, zebra: 0.05, cassette: 0.06, matchstick: 0.035, austrian: 0.05, balloon: 0.06, cafe: 0.022 };

  const DRAW = { curtain: ({ k }) => draw3d(k) };
  const Curtains = { DRAW, DEPTH, plan, make, parts, optionsOf, sheet };
  if (typeof module !== 'undefined' && module.exports) module.exports = Curtains;
  else root.Curtains = Curtains;
})(this);
