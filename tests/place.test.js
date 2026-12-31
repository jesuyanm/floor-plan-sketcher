/* A suggestion moved by hand before it is accepted. */
const test = require('node:test');
const assert = require('node:assert');
const Advice = require('../js/advice.js');
const { room, thing, floor } = require('./scenes/build.js');

const house = () => [floor([room('Bedroom', 0, 0, 4, 4), thing('Wardrobe', 0.6, 3.6)])];
const piece = (item, x, y, more = {}) => ({ id: 'p1', type: 'furniture', item, c: { x, y }, w: 0.1, h: 0.1, angle: 0, ...more });
const proposal = (element) => ({ ops: [{ op: 'add', floor: 'g', element }] });
const floorId = house()[0].id;

test('a wall piece slides onto the nearest wall, facing into the room; a ceiling piece goes where put', () => {
  const outlet = piece('Outlet', 2, 0.1, { style: 'outlet' }), at = Advice.snapped(house(), floorId, outlet, { x: 3.7, y: 2 });
  assert.ok(at.c.x > 3.8 && Math.abs(at.c.y - 2) < 0.1, JSON.stringify(at.c));
  assert.ok(Math.abs(Math.abs(at.angle) - Math.PI / 2) < 0.01);
  const light = piece('Recessed light', 1, 1, { style: 'model' });
  assert.deepStrictEqual(Advice.snapped(house(), floorId, light, { x: 2.5, y: 1.5 }).c, { x: 2.5, y: 1.5 });
});

test('moving keeps either choice of upgrade in the new place, and says when the spot is taken', () => {
  const p = proposal(piece('Switch', 0.1, 1, { style: 'switch' }));
  p.upgrade = { chosen: false, swaps: { p1: { off: p.ops[0].element, on: { ...p.ops[0].element, style: 'dimmer' } } } };
  Advice.place(p, 'p1', { c: { x: 2, y: 0.1 } });
  Advice.withUpgrade(p.ops, p.upgrade, true);
  assert.deepStrictEqual([p.ops[0].element.style, p.ops[0].element.c.x], ['dimmer', 2]);
  const light = piece('Recessed light', 0.6, 3.6, { style: 'model' });
  assert.match(Advice.illPlaced(house(), floorId, light), /taken/);
  assert.strictEqual(Advice.illPlaced(house(), floorId, piece('Recessed light', 2, 1.5, { style: 'model' })), '');
});
