const test = require('node:test');
const assert = require('node:assert');
const M = require('../js/model.js');
const L = require('../js/library.js');

const make = (name) => L.make(L.ITEMS.find((i) => i.name === name), { x: 0, y: 0 });

test('desks and dining tables come with their chairs pushed in', () => {
  for (const name of ['Desk and chair', 'Kids study desk with chair', 'Dining set for 4', 'Dining set, oak table, six grey chairs', 'Bistro set, round table, two rattan chairs']) {
    const el = make(name);
    assert.ok(M.chaired(el), name);
    assert.strictEqual(M.doorOpen(el), 0, name);
    assert.strictEqual(M.doorOpen({ ...el, open: 100 }), 100, name);
  }
});

test('the versions without chairs have nothing to pull out', () => {
  for (const name of ['Desk, no chair', 'Kids study desk, no chair', 'L-shaped desk, no chair', 'Executive desk, no chairs']) {
    const el = make(name);
    assert.ok(!M.chaired(el), name);
    assert.strictEqual(M.doorSwing(el), null, name);
  }
});
