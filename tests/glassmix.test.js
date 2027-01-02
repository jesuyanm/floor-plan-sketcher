'use strict';
const test = require('node:test'), assert = require('node:assert');
const Glass = require('../js/glass.js');

test('colour, frosting and surface make a kind, and the named kinds keep their names', () => {
  assert.strictEqual(Glass.compose('clear', false, 'smooth'), 'clear');
  assert.strictEqual(Glass.compose('clear', true, 'textured'), 'textfrost');
  assert.deepStrictEqual(Glass.parts('fluted'), { tint: 'clear', frosted: false, surface: 'ribbed' });
  assert.strictEqual(Glass.parts('opal'), null);
  for (const tint of Object.keys(Glass.TINTS)) {
    for (const frosted of [false, true]) {
      for (const surface of Object.keys(Glass.SURFACES)) {
        const id = Glass.compose(tint, frosted, surface);
        assert.deepStrictEqual(Glass.parts(id), { tint, frosted, surface }, id);
        assert.ok(Glass.FINISHES[id], id);
      }
    }
  }
});

test('the renderers can tell every kind apart from its colour and solidness', () => {
  for (const [id, f] of Object.entries(Glass.FINISHES)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(f.hex.slice(i, i + 2), 16) / 255);
    assert.strictEqual(Glass.finishOf(r, g, b, f.alpha), id, id);
  }
});
