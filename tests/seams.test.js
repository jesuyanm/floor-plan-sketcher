const test = require('node:test');
const assert = require('node:assert');
const Kitchen = require('../js/kitchen.js');

const cab = (id, x, over) => ({ id, type: 'furniture', style: 'basecab', c: { x, y: 0.3 }, w: 0.6, h: 0.6, angle: 0, ...over });

test('cabinets standing side by side share one seam, along the side they meet', () => {
  const seams = Kitchen.seams([cab('a', 0.3), cab('b', 0.9)]);
  assert.strictEqual(seams.length, 1);
  assert.ok(Math.abs(seams[0].p.x - 0.6) < 1e-6 && Math.abs(seams[0].q.x - 0.6) < 1e-6);
});

test('a gap, a fridge or a chair keeps its outline', () => {
  assert.strictEqual(Kitchen.seams([cab('a', 0.3), cab('b', 1.0)]).length, 0);
  assert.strictEqual(Kitchen.seams([cab('a', 0.3), cab('b', 0.9, { style: 'steelfridge' })]).length, 0);
  assert.strictEqual(Kitchen.seams([cab('a', 0.3), cab('b', 0.9, { style: 'chair' })]).length, 0);
});
