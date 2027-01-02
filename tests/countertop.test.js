const test = require('node:test');
const assert = require('node:assert');
const Kitchen = require('../js/kitchen.js');
const Mesh3D = require('../js/mesh3d.js');

const base = (id, x, extra = {}) => ({ id, type: 'furniture', style: 'kunit', c: { x, y: 0 }, w: 0.6, h: 0.6, angle: 0, unit: { kind: 'base' }, ...extra });
const corner = { id: 'k', type: 'furniture', style: 'kcorner', c: { x: 0, y: 0 }, w: 0.9, h: 0.9, angle: 0, unit: {} };

test('a run of joined cabinets is found from any one of them', () => {
  const els = [base('a', 0), base('b', 0.6), base('c', 1.2), base('far', 4)];
  assert.deepStrictEqual([...Kitchen.runOf(Kitchen.joins(els), ['c'])].sort(), ['a', 'b', 'c']);
});

test('a cabinet with no choice of its own takes the countertop of its run', () => {
  const met = Kitchen.joins([base('a', 0, { counter: 'granite', edge: 'round' }), base('b', 0.6), base('far', 4)]);
  assert.deepStrictEqual(met.get('b').top, { counter: 'granite', edge: 'round' });
  assert.ok(!(met.get('far') || {}).top || !met.get('far').top.counter);
});

test('a sink set over an island gets a hole in its top', () => {
  const island = { id: 'i', type: 'furniture', style: 'kisland', c: { x: 0, y: 0 }, w: 2.1, h: 1, angle: 0 };
  const sink = { id: 's', type: 'sink', c: { x: 0, y: 0 }, w: 0.6, h: 0.45, angle: 0 };
  assert.ok(Kitchen.joins([island, sink]).get('i').hole);
});

const colours = (els) => {
  const built = Mesh3D.build(els, {});
  return JSON.stringify(built).toLowerCase();
};

test('the chosen countertop reaches a corner cabinet, which is drawn by another module', () => {
  const beside = base('b', 0.75, { counter: 'granite', c: { x: 0.75, y: -0.15 } });
  const plain = Mesh3D.build([corner, { ...beside, counter: undefined }], {});
  const stone = Mesh3D.build([corner, beside], {});
  assert.notDeepStrictEqual(stone, plain);
});

test('a corner cabinet carries the shaped countertop edge round the turn', () => {
  const Mesh3D = require('../js/mesh3d.js');
  const room = { id: 'r', type: 'room', label: 'K', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }] };
  const corner = (more) => ({ id: 'c', type: 'furniture', style: 'cornercab', c: { x: 0.53, y: 0.53 }, w: 0.9144, h: 0.9144, angle: 0, ...more });
  const size = (more) => Mesh3D.build([room, corner(more)], { height: 2.44 }).solid.length;
  assert.ok(size({ edge: 'bevel', counter: 'butcher' }) > size({ counter: 'butcher' }));
  assert.ok(size({ edge: 'round' }) > size({ edge: 'bevel' }));
});
