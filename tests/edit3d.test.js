'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Edit3D = require('../js/edit3d.js');

const box = (over) => ({ c: { x: 0, y: 0 }, w: 2, h: 0.5, angle: 0, lo: 0, hi: 1, ...over });
const down = (x, z) => ({ origin: [x, 5, z], dir: [0, -1, 0] });

test('a ray hits a box from above and misses beside it', () => {
  assert.strictEqual(Edit3D.rayBox(down(0.9, 0), box()), 4);
  assert.strictEqual(Edit3D.rayBox(down(0, 0.9), box()), null);
});

test('a turned box is hit where it now stands', () => {
  const turned = box({ angle: Math.PI / 2 });
  assert.notStrictEqual(Edit3D.rayBox(down(0, 0.9), turned), null);
  assert.strictEqual(Edit3D.rayBox(down(0.9, 0), turned), null);
});

test('something standing on a rug is picked before the rug', () => {
  const rug = box({ hi: 0.01, el: 'rug' }), table = box({ hi: 0.7, w: 1, el: 'table' });
  assert.strictEqual(Edit3D.pick(down(0, 0), [rug, table]).el, 'table');
  assert.strictEqual(Edit3D.pick(down(0.9, 0), [rug, table]).el, 'rug');
  assert.strictEqual(Edit3D.pick(down(4, 4), [rug, table]), null);
});

test('a finger ray meets a level surface at a point on the plan', () => {
  assert.deepStrictEqual(Edit3D.onLevel({ origin: [0, 2, 0], dir: [0.5, -1, 1] }, 0), { x: 1, y: 2 });
  assert.strictEqual(Edit3D.onLevel({ origin: [0, 2, 0], dir: [0, 1, 0] }, 0), null);
});
