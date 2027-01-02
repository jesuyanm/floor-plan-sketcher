/* The kinds of glass a globe or a pane can be, and how each behaves to light. The 3D views are handed only a
   colour and a solidness for each corner, so each kind has its own pair, and the renderers look it up here.
   hex and alpha: how the live view draws it. rough: how far light is spread going through (0 clear, 1 milk).
   tint: what it lets through. passes: the share that goes straight on rather than scattering. ripple: how uneven
   the surface is. ribs: upright flutes. */
(function (root) {
  'use strict';
  const PALE = [0.95, 0.97, 0.96];
  const FINISHES = {
    clear: { name: 'Clear', hex: '#cfe2e6', alpha: 0.2, rough: 0, tint: PALE },
    seeded: { name: 'Textured clear', hex: '#cde3e5', alpha: 0.27, rough: 0.07, tint: PALE, ripple: 0.24 },
    frosted: { name: 'Frosted', hex: '#e6eceb', alpha: 0.86, rough: 0.45, tint: PALE },
    textfrost: { name: 'Textured frosted', hex: '#e3eae8', alpha: 0.88, rough: 0.55, tint: PALE, ripple: 0.32 },
    fluted: { name: 'Ribbed', hex: '#d3e6e7', alpha: 0.4, rough: 0.05, tint: PALE, ribs: true },
    // the grooves between ribs: thicker glass, which is what shows the stripes; not chosen on its own
    groove: { name: 'Ribbed, in the grooves', hex: '#b9d0d2', alpha: 0.62, rough: 0.2, tint: [0.76, 0.81, 0.8], ribs: true },
    opal: { name: 'Opal white', hex: '#f4f2ec', alpha: 0.89, rough: 0.85, tint: [0.9, 0.89, 0.85], passes: 0.85 },
    smoked: { name: 'Smoked', hex: '#596064', alpha: 0.58, rough: 0.02, tint: [0.22, 0.23, 0.24] },
    amber: { name: 'Amber', hex: '#c9822c', alpha: 0.52, rough: 0.02, tint: [0.78, 0.42, 0.09] },
  };
  const RIBS = 12; // flutes round a globe
  const key = (r, g, b, a) => `${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${Math.round(a * 100)}`;
  const known = new Map(Object.entries(FINISHES).map(([id, f]) => [key(...[1, 3, 5].map((i) => parseInt(f.hex.slice(i, i + 2), 16) / 255), f.alpha), id]));

  /* Which kind a corner drawn in this colour and solidness is, or null for glass drawn as its maker left it. */
  const finishOf = (r, g, b, a) => known.get(key(r, g, b, a)) || null;

  /* Which way a corner of textured or ribbed glass faces: the smooth direction `n` leant a little, so that
     highlights and what is seen through it break up. `p` is where the corner is. */
  function textured(finish, n, p) {
    const f = FINISHES[finish];
    if (!f || (!f.ripple && !f.ribs)) return n;
    const out = [n[0], n[1], n[2]];
    if (f.ribs) {
      if (Math.abs(n[1]) > 0.92) return n;
      const round = Math.atan2(n[2], n[0]), lean = 0.46 * Math.sin(round * RIBS);
      out[0] += -Math.sin(round) * lean;
      out[2] += Math.cos(round) * lean;
    } else {
      // dimples about two centimetres across, the same wherever two triangles share a corner
      for (let k = 0; k < 3; k++) out[k] += f.ripple * Math.sin(p[(k + 1) % 3] * 310 + k * 2.1) * Math.sin(p[(k + 2) % 3] * 270 + 1.3);
    }
    const long = Math.hypot(...out) || 1;
    return out.map((v) => v / long);
  }

  /* Where a corner of a curved piece really is once its relief is cut: flutes stand out from the upright axis
     through `centre`, dimples in and out by a couple of millimetres. Light only shows relief that is there. */
  function raised(finish, p, n, centre) {
    const f = FINISHES[finish];
    if (!f || (!f.ripple && !f.ribs)) return p;
    if (f.ribs) {
      const x = p[0] - centre[0], z = p[2] - centre[1], more = 1 + 0.045 * Math.cos(Math.atan2(z, x) * RIBS);
      return [centre[0] + x * more, p[1], centre[1] + z * more];
    }
    const by = 0.007 * f.ripple * Math.sin(p[0] * 310) * Math.sin(p[1] * 270 + 1.3) + 0.007 * f.ripple * Math.sin(p[2] * 290 + 2.1);
    return [p[0] + n[0] * by, p[1] + n[1] * by, p[2] + n[2] * by];
  }

  /* Whether the corner `p` of a ribbed piece about the axis `centre` lies in a groove between two flutes. */
  const inGroove = (p, centre) => Math.cos(Math.atan2(p[2] - centre[1], p[0] - centre[0]) * RIBS) < -0.35;

  const Glass = { FINISHES, finishOf, textured, raised, inGroove };
  if (typeof module !== 'undefined' && module.exports) module.exports = Glass;
  else root.Glass = Glass;
})(this);
