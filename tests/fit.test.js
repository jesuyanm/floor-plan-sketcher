const test = require('node:test'), assert = require('node:assert');
const G = require('../js/geometry.js'), Mesh = require('../js/mesh3d.js');
const box = (x0, x1, y0, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('a piece between a wall and a cupboard fills up to both, whatever is behind or under it', () => {
  const shapes = [box(-1.1, -1, -2, 2), box(0.8, 1.4, -0.3, 0.3), box(-2, 2, -0.4, -0.3), box(-3, 3, -3, 3), box(0.2, 0.4, 2, 3)];
  const found = G.freeSpan({ x: 0, y: 0 }, 0, 0.6, shapes);
  near(found.left, -1); near(found.right, 0.8);
});

test('the space is measured along the turned piece, and an open side is left alone', () => {
  const found = G.freeSpan({ x: 1, y: 1 }, Math.PI / 2, 0.5, [[{ x: 0, y: 3 }, { x: 2, y: 3 }]]);
  near(found.right, 2);
  assert.strictEqual(found.left, null);
});

test('a piece marked to reach the ceiling does, even when its shape ignores its height', () => {
  const top = (el) => { const m = Mesh.build([el], { height: 2.7 }); let t = 0; for (let i = 1; i < m.solid.length; i += 10) t = Math.max(t, m.solid[i]); return t; };
  const sofa = { id: 's', layer: 't', type: 'sofa', c: { x: 0, y: 0 }, w: 2, h: 0.9, angle: 0 };
  assert.ok(top(sofa) < 1.2);
  assert.ok(Math.abs(top({ ...sofa, reach: true }) - 2.7) < 0.02);
});

test('a typed height is met, whether or not the shape was drawn to it', () => {
  const extent = (el) => { const m = Mesh.build([el], { height: 2.7432 }); let t = 0; for (let i = 1; i < m.solid.length; i += 10) t = Math.max(t, m.solid[i]); return t; };
  const at = (style, more) => extent({ id: 'x', layer: 't', type: 'furniture', style, c: { x: 0, y: 0 }, w: 1.2, h: 0.4, angle: 0, ...more });
  for (const style of ['latticescreen', 'reededscreen', 'halltree', 'archscreen']) assert.ok(Math.abs(at(style, { tall: 2.7432 }) - 2.7432) < 0.03, style);
  assert.ok(Math.abs(at('marblewall', { tall: 0.9, sized: true }) - 0.9) < 0.03);
});
