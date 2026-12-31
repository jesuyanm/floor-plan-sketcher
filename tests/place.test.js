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

test('a drawn switch far from any way in is offered a place by the door; one by the bed is left', () => {
  const Controls = require('../js/controls.js'), S = require('../js/spatial.js');
  const { door } = require('./scenes/build.js');
  const judge = (extra) => {
    const Design = require('../js/design.js');
    const floors = [floor([room('Bedroom', 0, 0, 5, 5), door(1, 0, 2, 0), ...extra])];
    const s = Design.survey(floors, 0), space = s.spaces[0];
    return Controls.moves({ room: space.room, rooms: s.rooms, elements: s.elements, usual: s.usual, items: s.elements.filter((e) => e.c), ways: space.ways });
  };
  const far = judge([thing('Switch', 4.9, 4.5)]);
  assert.strictEqual(far.length, 1);
  assert.match(far[0].why, /not by any way/);
  assert.ok(Math.hypot(far[0].to.c.x - 1.5, far[0].to.c.y) < 1.6);
  assert.strictEqual(judge([thing('Switch', 4.9, 4.5), thing('Queen bed', 3.9, 4)]).length, 0);
});

test('a room can be priced with the other kind of ceiling fitting', () => {
  const Design = require('../js/design.js'), Rules = require('../js/rules.js');
  const { HOUSES } = require('./scenes/houses.js');
  const floors = HOUSES.family[1](), design = Advice.clean({ facts: { fuel: 'yes', garage: 'no', suite: 'no' } });
  const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design);
  const kitchen = list.find((p) => p.module === 'lighting' && p.roomName === 'Kitchen');
  const other = Design.alternative(floors, { tier: 'balanced', mode: 'audit', facts: design.facts, prefs: {} }, kitchen);
  assert.strictEqual(other.kind, 'flush');
  assert.ok(other.count > 0 && other.cost > 0 && other.cost !== kitchen.costValue);
  assert.ok(!other.ops.some((o) => o.element && o.element.item === 'Recessed light'));
});
