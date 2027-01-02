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
  /* Colour, frosting and surface chosen separately. The named kinds above are the usual pairings; every other
     pairing is a kind made here, with its own colour and solidness so that the renderers can tell it apart. */
  const TINTS = {
    clear: { name: 'No colour', hex: '#cfe2e6', tint: PALE }, smoked: { name: 'Smoked grey', hex: '#596064', tint: [0.22, 0.23, 0.24] },
    bronze: { name: 'Bronze', hex: '#8d6a4c', tint: [0.5, 0.36, 0.24] }, amber: { name: 'Amber', hex: '#c9822c', tint: [0.78, 0.42, 0.09] },
    green: { name: 'Green', hex: '#7fae93', tint: [0.5, 0.78, 0.62] }, blue: { name: 'Blue', hex: '#7fa6c9', tint: [0.45, 0.66, 0.86] },
  };
  const SURFACES = { smooth: 'Smooth', textured: 'Textured', ribbed: 'Ribbed' };
  const NAMED = { 'clear.no.smooth': 'clear', 'clear.no.textured': 'seeded', 'clear.frost.smooth': 'frosted',
    'clear.frost.textured': 'textfrost', 'clear.no.ribbed': 'fluted', 'smoked.no.smooth': 'smoked', 'amber.no.smooth': 'amber' };
  const compose = (tint, frosted, surface) => {
    const slot = `${tint}.${frosted ? 'frost' : 'no'}.${surface}`;
    return NAMED[slot] || slot;
  };
  /* The three choices a kind is made of, or null for one that is not (opal, stained, mirror). */
  function parts(id) {
    const slot = Object.keys(NAMED).find((k) => NAMED[k] === id) || id;
    const [tint, frost, surface] = String(slot).split('.');
    return TINTS[tint] && SURFACES[surface] ? { tint, frosted: frost === 'frost', surface } : null;
  }
  for (const [tint, t] of Object.entries(TINTS)) {
    for (const frosted of [false, true]) {
      for (const [surface, surfaceName] of Object.entries(SURFACES)) {
        const slot = `${tint}.${frosted ? 'frost' : 'no'}.${surface}`;
        if (NAMED[slot]) continue;
        // frosting whitens the colour and closes it up; a textured or ribbed surface is a shade darker than a smooth one
        const darker = { smooth: 0, textured: 4, ribbed: 8 }[surface];
        const hex = '#' + [1, 3, 5].map((i) => parseInt(t.hex.slice(i, i + 2), 16))
          .map((v) => Math.max(0, Math.round(frosted ? v + (255 - v) * 0.45 : v) - darker).toString(16).padStart(2, '0')).join('');
        const alpha = frosted ? 0.87 : tint === 'clear' ? 0.3 : 0.55;
        FINISHES[slot] = { name: [t.name, frosted ? 'frosted' : '', surface === 'smooth' ? '' : surfaceName.toLowerCase()].filter(Boolean).join(', '),
          hex, alpha, rough: frosted ? 0.5 : 0.05, tint: t.tint, ...(surface === 'textured' ? { ripple: frosted ? 0.32 : 0.24 } : {}), ...(surface === 'ribbed' ? { ribs: true } : {}) };
      }
    }
  }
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

  const Glass = { FINISHES, TINTS, SURFACES, compose, parts, finishOf, textured, raised, inGroove };
  if (typeof module !== 'undefined' && module.exports) module.exports = Glass;
  else root.Glass = Glass;
})(this);
