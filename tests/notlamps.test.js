'use strict';
const test = require('node:test'), assert = require('node:assert');
const L = require('../js/library.js'), Lighting = require('../js/lighting.js');

// a chair, a chest freezer or a cushion must never be counted, or drawn, as a light
test('only lights, and pieces that say they have lights, give off light', () => {
  const says = /light|lamp|sconce|chandelier|pendant|flush|lantern|vanity bar|recessed|track|panel|tube|globe|bulb|sputnik|drum|crystal|linen|alabaster|cage|bubbles|ribbon|mobile|halo|range hood/i; // a hood has its own lamp
  const odd = L.ITEMS.filter((i) => i.type === 'furniture' && !says.test(i.name)
    && Lighting.spec({ type: 'furniture', item: i.name, style: i.style, c: { x: 0, y: 0 } })).map((i) => `${i.name} (${i.style})`);
  assert.deepStrictEqual(odd, []);
});
