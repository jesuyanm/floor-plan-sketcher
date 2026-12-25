const test = require('node:test');
const assert = require('node:assert');
const M = require('../js/model.js');
const L = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');

const piece = (name) => ({ ...L.make(L.ITEMS.find((i) => i.name === name), { x: 0, y: 0 }), id: 'a' });
const drawn = (el) => { const m = Mesh.build([el], {}); return m.solid.reduce((t, v, i) => t + v * ((i % 97) + 1), m.solid.length); };

test('cabinets, washers, ironing boards and drying racks can be opened and shut', () => {
  for (const name of ['Shaker base cabinet, 100 cm', 'Washing machine', 'Wall-mounted ironing cabinet', 'Ironing board', 'Drying rack', 'Wardrobe']) {
    const el = piece(name);
    assert.ok(M.doorSwing(el), name);
    assert.notStrictEqual(drawn({ ...el, open: 0 }), drawn({ ...el, open: 100 }), name);
  }
});

test('each starts as it was drawn before, and a sofa has nothing to open', () => {
  assert.strictEqual(M.doorOpen(piece('Shaker base cabinet, 100 cm')), 0);
  assert.strictEqual(M.doorOpen(piece('Ironing board')), 100);
  assert.strictEqual(M.doorSwing({ type: 'sofa', style: 'l' }), null);
});
