const test = require('node:test');
const assert = require('node:assert');
const Kitchen = require('../js/kitchen.js');

const unit = (id, x, w, h, y = h / 2) => ({ id, type: 'furniture', style: 'kunit', unit: { kind: 'base' }, c: { x, y }, w, h, angle: 0 });
const back = (e) => e.c.y - e.h / 2, front = (e) => e.c.y + e.h / 2;

test('cabinets nearly in line are drawn flush, with no gap between them', () => {
  const placed = [unit('a', 0.3, 0.6, 0.6), unit('b', 1.08, 0.9, 0.62, 0.33)];
  const [a, b] = Kitchen.flush(placed);
  assert.ok(Math.abs(back(a) - back(b)) < 1e-9);
  assert.ok(Math.abs(front(a) - front(b)) < 1e-9);
  assert.ok(Math.abs((a.c.x + a.w / 2) - (b.c.x - b.w / 2)) < 1e-9);
  assert.ok(Math.abs(a.c.x - a.w / 2) < 1e-9, 'the far end stays put');
  assert.strictEqual(placed[1].h, 0.62, 'the plan itself is not changed');
});

test('cabinets that are really apart, or really deeper, are left alone', () => {
  const apart = [unit('a', 0.3, 0.6, 0.6), unit('b', 1.5, 0.6, 0.6)];
  assert.deepStrictEqual(Kitchen.flush(apart), apart);
  const [, deep] = Kitchen.flush([unit('a', 0.3, 0.6, 0.6), unit('b', 0.9, 0.6, 0.75)]);
  assert.strictEqual(deep.h, 0.75);
});
