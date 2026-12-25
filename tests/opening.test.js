const test = require('node:test');
const assert = require('node:assert');
const M = require('../js/model.js');
const L = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');

const piece = (name) => ({ ...L.make(L.ITEMS.find((i) => i.name === name), { x: 0, y: 0 }), id: 'a' });
const drawn = (el) => { const m = Mesh.build([el], {}); return m.solid.reduce((t, v, i) => t + v * ((i % 97) + 1), m.solid.length); };

test('cabinets, washers, ironing boards and drying racks can be opened and shut', () => {
  for (const name of ['Shaker base cabinet, 100 cm', 'Washing machine', 'Wall-mounted ironing cabinet', 'Ironing board', 'Drying rack', 'Wardrobe', 'Microwave', 'Range, six burners', 'Cooker', 'Wall oven and microwave cabinet']) {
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

test('the pulley airer and the ironing cabinet stand at the height set for them', () => {
  const top = (el) => Mesh.build([el], { height: 2.74 }).max[1];
  const cabinet = piece('Wall-mounted ironing cabinet'), airer = piece('Ceiling pulley airer');
  assert.ok(Math.abs(cabinet.lift - 0.72) < 0.02 && Math.abs(airer.lift - 1.9) < 0.02);
  assert.ok(Math.abs(top({ ...cabinet, lift: cabinet.lift + 0.2 }) - top(cabinet) - 0.2) < 0.001);
  // a plan drawn before heights were kept looks as it did
  assert.ok(Math.abs(top({ ...cabinet, lift: undefined }) - top(cabinet)) < 0.02);
  // the pulleys stay on the ceiling while the slats move
  assert.ok(top({ ...airer, lift: 2.2 }) < 2.8);
  assert.notStrictEqual(drawn(airer), drawn({ ...airer, lift: 2.2 }));
});

test('every piece can say where it starts and ends off the floor', () => {
  const at = (el) => Mesh.offFloor(el, 2.74);
  const airer = at(piece('Ceiling pulley airer')), cab = at(piece('Wall-mounted ironing cabinet')), base = at(piece('Shaker base cabinet, 100 cm'));
  assert.ok(airer.low > 1.2 && airer.high > 2.6, 'towels to pulleys');
  assert.ok(Math.abs(cab.low - 0.71) < 0.03);
  assert.ok(Math.abs(base.low) < 0.01 && Math.abs(base.high - 0.914) < 0.02);
});
