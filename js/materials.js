/* What each surface of the 3D view is called and how it behaves in light, for renderers outside the live view.
   The live view knows a surface by a number (Mesh3D.MATERIAL) and its colour; here those become named materials
   with physical values. The colour is kept as a tint (`factor`) on each corner, so colours the person chose stay:
   a photographed texture is only tinted toward them. */
(function (root) {
  'use strict';

  /* texture sets (assets/pbr): the average colour of each picture (sRGB) and the metres one copy covers;
     `turn` lays the pattern at an angle to the house. The boards, veneer and quartz come from tools/make_surfaces.py. */
  const TEXTURES = {
    floor_planks: { tile: 4.0, average: '#a5886f' }, floor_herringbone: { tile: 2.16, average: '#a78970', turn: 45 },
    veneer: { tile: 1.0, average: '#a98a71' }, quartz: { tile: 1.8, average: '#e0ddd7' },
    oakfloor: { tile: 2.0, average: '#9b7b5e' }, wood: { tile: 1.2, average: '#7b634e' }, marble: { tile: 1.6, average: '#adadb6' },
    fabric: { tile: 0.5, average: '#5b5b5b' }, plaster: { tile: 2.5, average: '#d7d3d0' }, grass: { tile: 2.0, average: '#445c28' },
    concrete: { tile: 2.2, average: '#b8b8b8' }, siding: { tile: 2.4, average: '#cac19d' }, roof: { tile: 2.0, average: '#313035' },
  };

  /* view number -> [name, texture, roughness, metalness, extras]. Extras: `bevel` is the radius in metres an edge is
     eased by, `bump` the strength of the normal map, `grain` makes the pattern follow each part's longest edge,
     `wood` tempers the flat colour the view draws toward the colour of real timber, `sheen` is for cloth. */
  const WOOD = { wood: true, bevel: 0.0022 }, CLOTH = { sheen: 0.35, bevel: 0.006 };
  const KINDS = {
    0: ['paint', null, 0.62, 0, { bevel: 0.0025 }], 1: ['floor.oak', 'floor_planks', 0.34, 0, { wood: true }],
    2: ['tile', null, 0.2, 0, { bevel: 0.002 }], 3: ['carpet', 'fabric', 0.95, 0, CLOTH],
    4: ['wood', 'veneer', 0.42, 0, { ...WOOD, grain: true, bump: 0.6 }], 5: ['fabric', 'fabric', 0.9, 0, CLOTH],
    6: ['metal.steel', null, 0.3, 1, { bevel: 0.002 }], 7: ['ceramic', null, 0.08, 0, { bevel: 0.003 }],
    8: ['grass', 'grass', 0.9], 9: ['concrete', 'concrete', 0.85, 0, { bump: 0.5 }], 10: ['wood.deck', 'wood', 0.7, 0, WOOD],
    11: ['leaves', null, 0.6, 0, { thin: true }], 12: ['rug', 'fabric', 0.95, 0, CLOTH], 13: ['stone', 'concrete', 0.8, 0, { bump: 0.5 }],
    15: ['floor.herringbone', 'floor_herringbone', 0.34, 0, { wood: true }], 16: ['stone.limestone', 'concrete', 0.55, 0, { bump: 0.3 }],
    17: ['stone.marble', 'quartz', 0.1, 0, { bevel: 0.003 }], 18: ['floor.planks', 'floor_planks', 0.34, 0, { wood: true }],
    19: ['stone.veined', 'quartz', 0.12, 0, { bevel: 0.003 }], 20: ['leather', null, 0.45, 0, { bevel: 0.006 }],
    21: ['rug.motif', 'fabric', 0.95, 0, CLOTH], 22: ['rug.wave', 'fabric', 0.95, 0, CLOTH], 23: ['fabric.soft', 'fabric', 0.95, 0, CLOTH],
    32: ['ground.lawn', 'grass', 0.95], 33: ['ground.asphalt', 'concrete', 0.9], 34: ['ground.paving', 'concrete', 0.85],
    35: ['roof.shingle', 'roof', 0.85], 36: ['wall.siding', 'siding', 0.6], 37: ['ground.soil', null, 0.95],
    38: ['ground.gravel', 'concrete', 0.95], 39: ['ground.snow', null, 0.6], 40: ['ground.field', 'grass', 0.95], 41: ['bark', null, 0.9],
    42: ['foliage', null, 0.7, 0, { thin: true, cutout: true }], 43: ['glass.window', null, 0.02, 0, { glass: true }],
    44: ['plaster', 'plaster', 0.85, 0, { bump: 0.35 }], 45: ['flame', null, 1, 0, { emit: 6 }],
  };
  /* the tracer's kinds of metal, told apart by colour (see Raytrace.gather) */
  const METALS = { 1: ['metal.stainless', 0.3, 1], 2: ['metal.chrome', 0.06, 1], 3: ['metal.brass', 0.24, 1], 4: ['metal.iron', 0.42, 0.6] };
  const GLASS = 5;
  const MIRROR = '#cfd6da';

  const hex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const parts = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  /* One surface: `stuff` is the view's material number, `metal` the tracer's kind, `colour` its 0..1 red, green, blue. */
  function describe(stuff, metal, colour) {
    const chosen = hex(colour);
    let [name, texture, roughness, metalness = 0, extra = {}] = KINDS[stuff] || ['unknown', null, 0.7];
    if (metal === GLASS) [name, texture, roughness, metalness, extra] = ['glass', null, 0.02, 0, { glass: true }];
    else if (METALS[metal]) { [name, roughness, metalness] = METALS[metal]; texture = null; }
    else if (chosen === MIRROR) [name, texture, roughness, metalness] = ['mirror', null, 0, 1];
    const set = texture && TEXTURES[texture];
    let factor = colour.map(linear);
    if (extra.wood) { // a little less saturated and less bright than the screen colour: timber is never that pure
      const grey = 0.2126 * factor[0] + 0.7152 * factor[1] + 0.0722 * factor[2];
      factor = factor.map((v) => (grey + (v - grey) * 0.86) * 0.86);
    }
    // the factor multiplies the texture, so that on average the surface comes out the colour it was given
    if (set) factor = factor.map((v, i) => Math.min(1, v / Math.max(0.02, linear(parts(set.average)[i]))));
    if (extra.cutout) factor = colour.map((v) => Math.min(1, linear(v) * 2.2)); // the leaf picture is darker than the colour given
    if (name === 'mirror') factor = [0.93, 0.93, 0.93];
    return {
      name, colour: chosen, factor, texture: texture || null, tile: set ? set.tile : 1, turn: (set && set.turn) || 0, roughness, metalness,
      bevel: extra.bevel ?? (metalness ? 0.002 : 0), bump: extra.bump ?? 1, grain: !!extra.grain, sheen: extra.sheen || 0,
      ior: extra.glass ? 1.5 : 1.45, transmission: extra.glass ? 1 : 0, thin: !!extra.thin || !!extra.glass, cutout: !!extra.cutout, emission: extra.emit || 0,
    };
  }

  const Materials = { describe, TEXTURES, KINDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Materials;
  else root.Materials = Materials;
})(this);
