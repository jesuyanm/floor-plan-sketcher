'use strict';
const test = require('node:test');
const assert = require('node:assert');
const W = require('../js/walls.js');

const wall = (id, a, b) => ({ id, layer: 'l', type: 'wall', a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, thick: 0.2 });
const near = (p, x, y) => assert.ok(Math.hypot(p.x - x, p.y - y) < 1e-6, `${p.x}, ${p.y} is not ${x}, ${y}`);

test('two walls turning a corner come to a point inside and out', () => {
  const a = wall('a', [0, 0], [3, 0]), b = wall('b', [3, 0], [3, 2]);
  const [one, two] = W.freeFaces(a, [a, b]);
  near(one[1], 2.9, 0.1); // the inner face stops where it meets the other's
  near(two[1], 3.1, -0.1); // the outer face runs on to the outer corner
  const [three, four] = W.freeFaces(b, [a, b]);
  near(three[0], 2.9, 0.1);
  near(four[0], 3.1, -0.1);
});

test('a free end is squared off past its end, and one against another wall is not', () => {
  const a = wall('a', [0, 0], [3, 0]), across = wall('b', [3, -1], [3, 1]);
  near(W.freeFaces(a, [a])[0][1], 3.1, 0.1);
  near(W.freeFaces(a, [a, across])[0][1], 3, 0.1);
});
