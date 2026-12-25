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
    assert.ok((m.solid.length && m.lines.length) || (m.clear.length && entry.style === 'curtain'), `${entry.name} drew nothing`); // a sheer is all see-through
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

test('the toilet drawn in place of its heavy model stays light, and the plants are no longer redrawn here', () => {
  const Mesh = require('../js/mesh3d.js');
  const el = { id: 'a', type: 'furniture', style: 'model', model: 'furn-rm_toilet_square', c: { x: 0, y: 0 }, w: 0.28, h: 0.54, tall: 0.58, angle: 0 };
  assert.strictEqual(R.own(el), 'boxtoilet');
  const mesh = Mesh.build([el], { height: 2.44 });
  assert.ok(mesh.solid.length / 30 > 500 && mesh.solid.length / 30 < 8000);
  for (const model of ['furn-rm_fiddle_leaf_fig_tree', 'furn-rm_monstera_black_pot', 'furn-rm_snake_plant_pot']) assert.strictEqual(R.own({ ...el, model }), null, model);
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
