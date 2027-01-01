/* Run with: node --test tests/grade.test.js */
const test = require('node:test');
const assert = require('node:assert');
const Grade = require('../js/grade.js');
const Lot = require('../js/lot.js');
const Elevation = require('../js/elevation.js');
const Mesh3D = require('../js/mesh3d.js');

const room = (id) => ({ id, type: 'room', layer: 'l1', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 0, y: 8 }] });
const window_ = (id, y, lift) => ({ id, type: 'window', layer: 'l1', a: { x: 3, y }, b: { x: 4.5, y }, lift, tall: 0.6 });
// a basement whose floor is 2.2 m below the usual ground, with a high window in the front and one in the back
const house = () => [
  { id: 'b', name: 'Basement', height: 2.4, elev: -2.2, elements: [room('rb'), window_('front', 8, 1.6), window_('back', 0, 1.6)], layers: [] },
  { id: 'g', name: 'Ground floor', height: 2.7, elev: 0.5, elements: [room('rg')], layers: [] },
];
const slope = { tl: -2, tr: -2, br: 0, bl: 0 };

test('levels are read safely, and level ground is the same as none', () => {
  assert.equal(Grade.clean(null), null);
  assert.equal(Grade.clean({ tl: 0 }), null);
  assert.deepEqual(Grade.clean({ tl: -99, tr: 'x', br: 1 }), { tl: -8, tr: 0, br: 1, bl: 0 });
});

test('the ground runs straight between the corners and holds beyond the house', () => {
  const around = Grade.box(house());
  assert.deepEqual(around, { x0: 0, x1: 10, y0: 0, y1: 8 });
  assert.equal(Grade.at(slope, around, { x: 5, y: 4 }), -1);
  assert.equal(Grade.at(slope, around, { x: 5, y: -20 }), -2);
  assert.equal(Grade.at(slope, around, { x: 5, y: 30 }), 0);
  assert.equal(Grade.at(null, around, { x: 5, y: 0 }), 0);
});

test('a window below the ground is flagged, and no longer once the ground on that side is lower', () => {
  const level = Grade.check(house(), null);
  assert.deepEqual(level.map((f) => f.id).sort(), ['back', 'front']);
  assert.deepEqual(Grade.check(house(), slope).map((f) => f.id), ['front']);
  assert.ok(Grade.check(house(), { tl: 1, tr: 1, br: 1, bl: 1 }).some((f) => f.kind === 'soil'));
});

test('wells are only asked for where the ground actually covers the window', () => {
  const floors = house();
  assert.deepEqual(Lot.wells(floors).map((w) => w.id).sort(), ['back', 'front']);
  floors.grade = slope;
  assert.deepEqual(Lot.wells(floors).map((w) => w.id), ['front']);
});

test('elevations draw the ground that faces the viewer, and the drawing is not changed by it', () => {
  const floors = house(), before = JSON.stringify(floors);
  const pages = (grade) => Elevation.build(floors, { sets: ['elevations', 'sections'], grade });
  const flat = pages(null), sloped = pages(slope);
  assert.equal(flat.length, sloped.length);
  assert.equal(flat[0].svg, sloped[0].svg, 'the front, where the ground is still level');
  assert.notEqual(flat[2].svg, sloped[2].svg, 'the back, which was lowered');
  assert.ok(sloped[0].notes.some((n) => /window/.test(n)));
  assert.equal(JSON.stringify(floors), before);
});

test('3D banks the ground against the house only when levels are given', () => {
  const floors = house();
  const draw = (grade) => Mesh3D.stack(floors, { current: 'g', show: 'this floor only', usual: 0.14, grade });
  const flat = draw(null), sloped = draw(slope);
  assert.ok(sloped.solid.length > flat.solid.length);
  assert.ok(sloped.min[1] < flat.min[1] - 1, 'the yard is laid at the lowest level');
});
