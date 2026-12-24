'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');
const R = require('../js/redrawn.js');

const styleOf = (i) => (i.type === 'sofa' ? (i.style === 'l' ? 'l' : 'sofa') : i.style || i.type);
const mine = L.ITEMS.filter((i) => !L.retired(i) && R.styles.includes(styleOf(i)) && !['counter', 'stairs'].includes(i.type));
const build = (entry, more = {}) => Mesh.build([{ ...L.make(entry, { x: 0, y: 0 }), id: 'a', layer: 't', ...more }], { height: 2.4 });

test('every redrawn piece builds a solid with inked edges and no broken numbers', () => {
  assert.ok(mine.length > 50);
  for (const entry of mine) {
    const m = build(entry);
    assert.ok(m.solid.length && m.lines.length, `${entry.name} drew nothing`);
    for (const v of [...m.solid, ...m.lines]) assert.ok(Number.isFinite(v), `${entry.name} has a broken number`);
  }
});

test('upholstery recolours a sofa', () => {
  const sofa = L.ITEMS.find((i) => i.name === 'Low modern sofa, three seats');
  const colours = (m) => new Set(Array.from({ length: m.solid.length / 10 }, (_, i) => Array.from(m.solid.slice(i * 10 + 6, i * 10 + 9), (v) => Math.round(v * 255)).join()));
  assert.ok(colours(build(sofa, { upholstery: '#46566e' })).has([0x46, 0x56, 0x6e].join()));
});

test('the bed and sofa drawn in place of their heavy models', () => {
  const Mesh3D = require('../js/mesh3d.js'), Redrawn = require('../js/redrawn.js');
  for (const [model, w, h, tall] of [['furn-rm_std_king_bed', 1.9, 2, 1.26], ['scopia-beige_sofa', 2.23, 0.74, 0.88]]) {
    const el = { id: 'a', type: model.startsWith('furn') ? 'bed' : 'sofa', style: 'model', model, c: { x: 0, y: 0 }, w, h, tall, angle: 0 };
    const built = Mesh3D.build([el]);
    assert.ok(built.solid.every(Number.isFinite));
    assert.ok(built.solid.length / 30 > 1000 && built.solid.length / 30 < 6000, `${model}: ${built.solid.length / 30} triangles`);
    assert.ok(Math.abs(built.max[1] - tall) < 0.05, `${model} stands ${built.max[1]}`);
    assert.strictEqual(Redrawn.own({ ...el, parts: { g0: { off: true } } }), null);
  }
});

test('the toilet and plants drawn in place of their heavy models stay light', () => {
  const Mesh = require('../js/mesh3d.js');
  for (const [model, style, w, h, tall] of [['furn-rm_toilet_square', 'boxtoilet', 0.28, 0.54, 0.58], ['furn-rm_fiddle_leaf_fig_tree', 'figtree', 1.09, 1.07, 2.2],
    ['furn-rm_monstera_black_pot', 'bigmonstera', 1.14, 0.87, 1.56], ['furn-rm_snake_plant_pot', 'blades', 0.39, 0.4, 0.5]]) {
    const el = { id: 'a', type: 'furniture', style: 'model', model, c: { x: 0, y: 0 }, w, h, tall, angle: 0 };
    assert.strictEqual(R.own(el), style);
    const mesh = Mesh.build([el], { height: 2.44 });
    const triangles = mesh.solid.length / 30;
    assert.ok(triangles > 500 && triangles < 8000, `${style}: ${triangles}`);
    assert.ok(mesh.solid.every(Number.isFinite), style);
  }
});

test('the queen, California king and single beds are drawn in place of their heavy models', () => {
  const Mesh = require('../js/mesh3d.js');
  for (const [name, style, w, h] of [['queen', 'ironbed', 1.5, 2], ['cal_king', 'plumpking', 1.83, 2.13], ['twin_xl', 'kidbed', 0.97, 2.03], ['single', 'kidbed', 0.9, 2]]) {
    const el = { id: 'a', type: 'furniture', style: 'model', model: `furn-rm_std_${name}_bed`, c: { x: 0, y: 0 }, w, h, angle: 0 };
    assert.strictEqual(require('../js/redrawn.js').own(el), style);
    const mesh = Mesh.build([el], { height: 2.44 });
    const triangles = mesh.solid.length / 30;
    assert.ok(triangles > 1500 && triangles < 16000, `${name}: ${triangles}`);
    assert.ok(mesh.solid.every(Number.isFinite), name);
  }
});
