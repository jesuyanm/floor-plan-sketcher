/* What each surface of the 3D view is called and how it behaves in light, for renderers outside the live view.
   The live view knows a surface by a number (Mesh3D.MATERIAL) and its colour; here those become named materials
   with physical values. The colour is kept as a tint (`factor`) on each corner, so colours the person chose stay:
   a photographed texture is only tinted toward them. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Lib = node ? require('./matlib.js') : root.MatLib;
  const Sets = node ? require('./matsets.js') : root.MatSets;

  /* texture sets (assets/pbr). `tint.jpg` in each is the photograph made neutral, `mean` how bright it is on average
     (linear light; tools/make_surfaces.py): a chosen colour divided by it comes out as that colour. `tile` is the
     metres one copy covers; `turn` lays the pattern at an angle to the house. */
  const TEXTURES = {
    floor_planks: { tile: 4.0, mean: 0.818 }, floor_herringbone: { tile: 2.16, mean: 0.819, turn: 45 },
    veneer: { tile: 1.0, mean: 0.823 }, quartz: { tile: 1.8, mean: 0.817 },
    oakfloor: { tile: 2.0, mean: 0.82 }, wood: { tile: 1.2, mean: 0.82 }, marble: { tile: 1.6, mean: 0.82 },
    fabric: { tile: 0.5, mean: 0.82 }, plaster: { tile: 2.5, mean: 0.819 }, grass: { tile: 2.0, mean: 0.82 },
    concrete: { tile: 2.2, mean: 0.82 }, siding: { tile: 2.4, mean: 0.82 }, roof: { tile: 2.0, mean: 0.819 },
    // computed surfaces for wall facings (tools/make_facings.py)
    facing_brick: { tile: 0.5, mean: 0.82 }, facing_mortar: { tile: 0.25, mean: 0.82 }, facing_glaze: { tile: 0.6, mean: 0.82 },
    facing_handmade: { tile: 0.4, mean: 0.82 }, facing_porcelain: { tile: 0.8, mean: 0.82 }, facing_cleft: { tile: 0.8, mean: 0.82 },
  };

  // the library's photographs keep their own colour (`color.jpg`), and are scaled to whatever colour is asked for
  for (const [name, set] of Object.entries(Sets)) TEXTURES[name] = { tile: set.tile, photo: true, light: set.light };

  /* view number -> [name, texture, roughness, metalness, extras]. Extras: `bevel` is the radius in metres an edge is
     eased by, `bump` the strength of the normal map, `grain` makes the pattern follow each part's longest edge,
     `sheen` is for cloth. A chosen colour is taken as it is: what comes out is what was picked. */
  const WOOD = { bevel: 0.0022 }, CLOTH = { sheen: 0.12, bevel: 0.006 };
  const KINDS = {
    0: ['paint', null, 0.62, 0, { bevel: 0.0025 }], 1: ['floor.oak', 'floor_planks', 0.34, 0, {}],
    2: ['tile', null, 0.2, 0, { bevel: 0.002 }], 3: ['carpet', 'fabric', 0.95, 0, CLOTH],
    4: ['wood', 'veneer', 0.42, 0, { ...WOOD, grain: true, bump: 0.6 }], 5: ['fabric', 'fabric', 0.9, 0, CLOTH],
    6: ['metal.steel', null, 0.3, 1, { bevel: 0.002 }], 7: ['ceramic', null, 0.08, 0, { bevel: 0.003 }],
    8: ['grass', 'grass', 0.9], 9: ['concrete', 'concrete', 0.85, 0, { bump: 0.5 }], 10: ['wood.deck', 'wood', 0.7, 0, WOOD],
    11: ['leaves', null, 0.6, 0, { thin: true }], 12: ['rug', 'fabric', 0.95, 0, CLOTH], 13: ['stone', 'concrete', 0.8, 0, { bump: 0.5 }],
    15: ['floor.herringbone', 'floor_herringbone', 0.34, 0, {}], 16: ['stone.limestone', 'concrete', 0.55, 0, { bump: 0.3 }],
    17: ['stone.marble', 'quartz', 0.1, 0, { bevel: 0.003 }], 18: ['floor.planks', 'floor_planks', 0.34, 0, {}],
    19: ['stone.veined', 'quartz', 0.12, 0, { bevel: 0.003 }], 20: ['leather', null, 0.45, 0, { bevel: 0.006 }],
    21: ['rug.motif', 'fabric', 0.95, 0, CLOTH], 22: ['rug.wave', 'fabric', 0.95, 0, CLOTH], 23: ['fabric.soft', 'fabric', 0.95, 0, CLOTH],
    32: ['ground.lawn', 'grass', 0.95], 33: ['ground.asphalt', 'concrete', 0.9], 34: ['ground.paving', 'concrete', 0.85],
    35: ['roof.shingle', 'roof', 0.85], 36: ['wall.siding', 'siding', 0.6], 37: ['ground.soil', null, 0.95],
    38: ['ground.gravel', 'concrete', 0.95], 39: ['ground.snow', null, 0.6], 40: ['ground.field', 'grass', 0.95], 41: ['bark', null, 0.9],
    42: ['foliage', null, 0.7, 0, { thin: true, cutout: true }], 43: ['glass.window', null, 0.02, 0, { glass: true }],
    44: ['plaster', 'plaster', 0.85, 0, { bump: 0.35 }], 45: ['flame', null, 1, 0, { emit: 6 }],
    // wall facings: each piece takes its own cut of the picture, which is what `grain` does
    46: ['facing.brick', 'facing_brick', 0.86, 0, { grain: true }], 47: ['facing.mortar', 'facing_mortar', 0.93, 0, { grain: true }],
    48: ['facing.glaze', 'facing_glaze', 0.08, 0, { grain: true }], 49: ['facing.handmade', 'facing_handmade', 0.09, 0, { grain: true }],
    50: ['facing.porcelain', 'facing_porcelain', 0.38, 0, { grain: true }], 51: ['facing.cleft', 'facing_cleft', 0.78, 0, { grain: true }],
  };
  /* the tracer's kinds of metal, told apart by colour (see Raytrace.gather) */
  const METALS = { 1: ['metal.stainless', 0.3, 1], 2: ['metal.chrome', 0.06, 1], 3: ['metal.brass', 0.24, 1], 4: ['metal.iron', 0.42, 0.6] };
  const GLASS = 5;
  const MIRROR = '#cfd6da';

  const hex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const parts = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  /* One surface: `stuff` is the view's material number, `metal` the tracer's kind, `colour` its 0..1 red, green, blue,
     `picked` the number of the library material chosen for it, if one was. */
  /* The boards and tiles of a laid floor: 24 to 26 wood, matte to polished; 27 to 29 tile and stone; 30 veined. */
  const BOARDS = {
    24: ['wood', 'matte', 'veneer', 0.5], 25: ['wood', 'satin', 'veneer', 0.34], 26: ['wood', 'polished', 'veneer', 0.15],
    27: ['stone', 'matte', 'concrete', 0.55], 28: ['stone', 'satin', null, 0.22], 29: ['stone', 'polished', null, 0.1], 30: ['stone', 'veined', 'quartz', 0.1],
  };
  function board(stuff, colour, entry) {
    const [family, finish, texture, roughness] = BOARDS[stuff];
    const name = entry ? entry.texture : texture, set = name && TEXTURES[name];
    let factor = colour.map(linear);
    if (set) factor = factor.map((v, k) => (set.photo ? v / set.light[k] : Math.min(1, v / set.mean)));
    return {
      board: true, library: !!entry, photo: !!(set && set.photo), name: `floor.board.${entry ? entry.id : family}.${finish}`, colour: hex(colour), factor, texture: name || null,
      tile: set ? set.tile * ((entry && entry.scale) || 1) : 1, turn: 0, spin: (entry && entry.spin) || 0, roughness, metalness: 0, bevel: 0, bump: family === 'wood' ? 0.5 : 0.3, grain: true, sheen: 0, ior: 1.5,
      transmission: 0, thin: false, cutout: false, emission: 0,
    };
  }

  function describe(stuff, metal, colour, picked = 0) {
    const chosen = hex(colour), entry = picked && Lib.byCode(picked);
    if (BOARDS[stuff]) return board(stuff, colour, entry);
    if (entry) { // everything is as the library says; only the colour is the design's
      const set = entry.texture && TEXTURES[entry.texture];
      let factor = colour.map(linear);
      if (set) factor = factor.map((v, k) => (set.photo ? v / set.light[k] : Math.min(1, v / set.mean)));
      return {
        library: true, photo: !!(set && set.photo), name: entry.id, colour: chosen, factor, texture: entry.texture, tile: set ? set.tile * (entry.scale || 1) : 1, turn: 0, spin: entry.spin || 0, roughness: entry.rough, metalness: entry.metal,
        bevel: entry.bevel, bump: entry.bump, grain: entry.grain, sheen: entry.sheen, ior: 1.5, transmission: 0, thin: false, cutout: false, emission: 0,
      };
    }
    let [name, texture, roughness, metalness = 0, extra = {}] = KINDS[stuff] || ['unknown', null, 0.7];
    if (metal === GLASS) [name, texture, roughness, metalness, extra] = ['glass', null, 0.02, 0, { glass: true }];
    else if (METALS[metal]) { [name, roughness, metalness] = METALS[metal]; texture = null; }
    else if (chosen === MIRROR) [name, texture, roughness, metalness] = ['mirror', null, 0, 1];
    const set = texture && TEXTURES[texture];
    let factor = colour.map(linear);
    // the factor multiplies the neutral texture, so that on average the surface comes out the colour it was given
    if (set) factor = factor.map((v) => Math.min(1, v / set.mean));
    if (extra.cutout) factor = colour.map((v) => Math.min(1, linear(v) * 2.2)); // the leaf picture is darker than the colour given
    if (name === 'mirror') factor = [0.93, 0.93, 0.93];
    return {
      name, colour: chosen, factor, texture: texture || null, tile: set ? set.tile : 1, turn: (set && set.turn) || 0, roughness, metalness,
      bevel: extra.bevel ?? (metalness ? 0.002 : 0), bump: extra.bump ?? 1, grain: !!extra.grain, sheen: extra.sheen || 0,
      ior: extra.glass ? 1.5 : 1.45, transmission: extra.glass ? 1 : 0, thin: !!extra.thin || !!extra.glass, cutout: !!extra.cutout, emission: extra.emit || 0,
    };
  }

  /* Grain and boards. Triangles that share a whole edge and face the same way are one flat face of one part; the
     grain runs along that face's longest edge, so a door's stile is grained upright and its rail across, a sloping
     handrail along its slope, and each part takes its own place on the veneer. Rewrites the uvs. */
  /* A quarter turn of every corner's place on the picture. */
  function quarter(uvs) {
    for (let i = 0; i < uvs.length; i += 2) [uvs[i], uvs[i + 1]] = [-uvs[i + 1], uvs[i]];
  }

  function grain(g, tile, board = false) {
    const p = g.positions, count = p.length / 9, parent = Int32Array.from({ length: count }, (_, i) => i), edges = new Map(), faces = [];
    const root_ = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const key = (i) => `${Math.round(p[i] * 5000)},${Math.round(p[i + 1] * 5000)},${Math.round(p[i + 2] * 5000)}`;
    for (let t = 0; t < count; t++) {
      const i = t * 9, ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], long = Math.hypot(...n) || 1;
      faces.push(n.map((x) => x / long));
      const corners = [key(i), key(i + 3), key(i + 6)];
      for (let k = 0; k < 3; k++) {
        const a = corners[k], b = corners[(k + 1) % 3], edge = a < b ? `${a}|${b}` : `${b}|${a}`, other = edges.get(edge);
        if (other === undefined) edges.set(edge, t);
        else if (faces[t][0] * faces[other][0] + faces[t][1] * faces[other][1] + faces[t][2] * faces[other][2] > 0.999) parent[root_(t)] = root_(other);
      }
    }
    // a board says which way its grain runs by leaning its normal that way, and how large by how far
    const lean = (t) => [g.normals[t * 9], g.normals[t * 9 + 2]];
    // the longest edge of each face gives its direction
    const along = new Map();
    for (let t = 0; t < count; t++) {
      const face = root_(t), i = t * 9;
      for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
        const d = [p[i + b] - p[i + a], p[i + b + 1] - p[i + a + 1], p[i + b + 2] - p[i + a + 2]], long = Math.hypot(...d);
        // a two-triangle face's longest edge is its diagonal: take the longer of the sides instead
        const side = d.filter((x) => Math.abs(x) > long * 0.02).length === 1;
        const score = long * (side ? 4 : 1);
        if (long > 1e-6 && (!along.has(face) || score > along.get(face).score)) along.set(face, { score, d: d.map((x) => x / long) });
      }
    }
    for (let t = 0; t < count; t++) {
      const face = root_(t), n = faces[face];
      let { d } = along.get(face) || { d: [1, 0, 0] };
      let size = tile, own = face;
      if (board && n[1] > 0.99) {
        const [x, z] = lean(t), far = Math.hypot(x, z);
        if (far > 2e-4) { d = [x / far, 0, z / far]; size = tile * (far / 0.002); }
        // each piece takes its own place on the veneer, the same for every triangle it was cut into
        own = Math.round(g.colours[t * 9] * 997) + Math.round(g.positions[t * 9] * 3) * 0;
      }
      if (d[1] < -1e-6 || (Math.abs(d[1]) <= 1e-6 && d[0] + d[2] * 0.001 < 0)) d = d.map((x) => -x);
      const c = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]];
      const s = Math.abs(Math.sin(own * 12.9898) * 43758.5453), shift = [s % 1, (s * 37) % 1];
      for (let k = 0; k < 3; k++) {
        const i = t * 9 + k * 3, at = [p[i], p[i + 1], p[i + 2]];
        g.uvs[t * 6 + k * 2] = (at[0] * d[0] + at[1] * d[1] + at[2] * d[2]) / size + shift[0];
        g.uvs[t * 6 + k * 2 + 1] = (at[0] * c[0] + at[1] * c[1] + at[2] * c[2]) / size + shift[1];
      }
    }
  }

  const Materials = { grain, quarter, describe, TEXTURES, KINDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Materials;
  else root.Materials = Materials;
})(this);
