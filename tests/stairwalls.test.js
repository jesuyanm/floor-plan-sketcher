const test = require('node:test');
const assert = require('node:assert');
const St = require('../js/stairs.js');

const up = { id: 'u', type: 'stairs', c: { x: 2, y: 1 }, w: 3.6, h: 1, angle: 0, stair: { under: 'sides', below: 'both', doorway: { left: 'door' } } };
const layout = (el) => { St.setCeiling(2.7, 2.7); return St.layout(el); };

test('a wall that only shares the railing strip of the stair below is not held up off the floor', () => {
  const down = { ...up, id: 'd', c: { x: 2, y: 1.08 }, stair: { down: true } };
  const plan = layout(down), strip = [{ x: 0.3, y: 0.55 }, { x: 3.7, y: 0.55 }, { x: 3.7, y: 0.65 }, { x: 0.3, y: 0.65 }];
  assert.ok(St.under(down, plan, strip), 'it does touch the edge');
  assert.strictEqual(St.under(down, St.narrowed(plan), strip), null);
});

test('a doorway in an under-stair wall goes at the tall end, and fits under the steps', () => {
  const plan = layout(up), door = St.doorway(plan, 'left');
  assert.ok(Math.abs(Math.hypot(door.b.x - door.a.x, door.b.y - door.a.y) - 32 * 0.0254) < 1e-6);
  assert.ok(door.h >= 1.2 && door.h <= 2.05);
  assert.strictEqual(St.doorway(plan, 'right'), null);
});

test('a stair too low for any doorway says so', () => {
  const low = { ...up, tall: 1.2 };
  assert.deepStrictEqual(St.doorway(layout(low), 'left'), { short: true });
});
