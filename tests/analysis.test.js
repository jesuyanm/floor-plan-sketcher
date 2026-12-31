const test = require('node:test');
const assert = require('node:assert');
const Analysis = require('../js/analysis.js');
const Rules = require('../js/rules.js');
const Advice = require('../js/advice.js');
const { layer, poly, room, thing, floor } = require('./scenes/build.js');

test('a piece belongs to the room on its side of a shared wall, and to neither on the line', () => {
  const left = thing('Outlet', 2.95, 1), right = thing('Outlet', 3.05, 1), on = thing('Outlet', 3, 2);
  const [f] = Analysis.build([floor([room('A', 0, 0, 3, 3), room('B', 3, 0, 3, 3), left, right, on])]).floors;
  const named = (name) => f.rooms.find((r) => r.name === name);
  assert.deepStrictEqual(named('A').items.map((e) => e.id), [left.id]);
  assert.deepStrictEqual(named('B').items.map((e) => e.id), [right.id]);
  assert.deepStrictEqual(f.unclear.map((e) => e.id), [on.id]);
});

test('rooms are measured inside their walls, concave ones too', () => {
  const l = poly('Living', [[0, 0], [5, 0], [5, 2], [2, 2], [2, 5], [0, 5]]);
  const [f] = Analysis.build([floor([l])]).floors;
  assert.ok(f.rooms[0].area < 16 && f.rooms[0].area > 14, String(f.rooms[0].area));
});

test('what a room is for comes from the choice, then fixtures and name, and can be unknown', () => {
  const uses = (els) => Analysis.build([floor(els)]).floors[0].rooms[0].use;
  assert.strictEqual(uses([room('Bedroom', 0, 0, 3, 3, { use: 'office' })]), 'office');
  assert.strictEqual(uses([room('Bedroom closet', 0, 0, 3, 3)]), 'closet');
  assert.strictEqual(uses([room('Spare', 0, 0, 3, 3), thing('Toilet', 0.5, 0.5)]), 'bathroom');
  assert.strictEqual(uses([room('', 0, 0, 3, 3)]), '');
});

test('hiding a layer changes no finding', () => {
  const els = [room('Bathroom', 0, 0, 2.4, 2), thing('Basin', 0.4, 0.25), thing('Outlet', 1.1, 0.06, { layer: 'x' })];
  const design = Advice.clean();
  const layers = (visible) => [layer, { id: 'x', name: 'Electrical', visible }];
  const shown = Rules.evaluate([floor(els, { layers: layers(true) })], design);
  const hidden = Rules.evaluate([floor(els, { layers: layers(false) })], design);
  assert.deepStrictEqual(hidden, shown);
  assert.strictEqual(Analysis.build([floor(els, { layers: layers(false) })]).floors[0].hidden, 1);
});
