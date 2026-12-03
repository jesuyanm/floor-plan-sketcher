const test = require('node:test'), assert = require('node:assert');
const T = require('../js/texture.js');
test('items are given the material they are made of', () => {
  const kind = (type, style, item) => T.materialOf({ type, style, item });
  assert.equal(kind('bed', '', 'Queen bed'), 'quilt');
  assert.equal(kind('sofa', '', 'Three-seat sofa'), 'fabric');
  assert.equal(kind('furniture', 'rug', 'Rug'), 'carpet');
  assert.equal(kind('furniture', 'range', 'Range, six burners'), 'brushed');
  assert.equal(kind('counter', '', 'Counter'), 'stone');
  assert.equal(kind('table', '', 'Coffee table'), 'wood');
  assert.equal(kind('shower', '', 'Shower'), 'tile');
  assert.equal(kind('plant', '', 'Plant'), null);
});
