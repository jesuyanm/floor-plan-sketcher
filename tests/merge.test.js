const test = require('node:test');
const assert = require('node:assert');
const Merge = require('../js/merge.js');

const room = (id, x0, y0, x1, y1) => ({ id, type: 'room', pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });

test('corners and edges that nearly line up click onto each other, along each axis on its own', () => {
  const fit = Merge.snapShift(room('b', 5.12, 0.05, 9, 3).pts, [room('a', 0, 0, 5, 4).pts], 0.3);
  assert.ok(Math.abs(fit.dx + 0.12) < 1e-9 && Math.abs(fit.dy + 0.05) < 1e-9);
  assert.deepStrictEqual(Merge.snapShift(room('c', 20, 0, 22, 2).pts, [room('a', 0, 0, 5, 4).pts], 0.3), { dx: null, dy: null });
});

test('two rooms side by side become one room without the wall between them', () => {
  const door = { id: 'd', type: 'door', a: { x: 5, y: 1 }, b: { x: 5, y: 2 } };
  const out = Merge.rooms([room('a', 0, 0, 5, 4), room('b', 5.12, 0.05, 9, 3), door], new Set(['a', 'b']));
  assert.strictEqual(out.elements.length, 1);
  assert.strictEqual(out.removedOpenings, 1);
  assert.strictEqual(out.elements[0].pts.length, 6); // an L shape
  const xs = out.elements[0].pts.map((p) => p.x);
  assert.ok(Math.abs(Math.max(...xs) - 8.88) < 1e-9);
});

test('rooms that do not touch are left alone and the reason is given', () => {
  assert.ok(Merge.rooms([room('a', 0, 0, 5, 4), room('c', 20, 0, 22, 2)], new Set(['a', 'c'])).error);
});

test('walls that run on from each other become one wall', () => {
  const wall = (id, ax, bx) => ({ id, type: 'wall', a: { x: ax, y: 0 }, b: { x: bx, y: 0 } });
  const out = Merge.walls([wall('a', 0, 3), wall('b', 3.1, 6)], new Set(['a', 'b']));
  assert.strictEqual(out.elements.length, 1);
  assert.strictEqual(out.elements[0].b.x, 6);
});
