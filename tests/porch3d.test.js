'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');
const Floors = require('../js/floors.js');

const room = { id: 'r1', type: 'room', layer: 'l1', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 8 }, { x: 0, y: 8 }] };
const door = { id: 'd1', type: 'door', layer: 'l1', a: { x: 2, y: 8 }, b: { x: 2.95, y: 8 } };
const porch = { id: 'po', type: 'furniture', layer: 'l1', style: 'porch', c: { x: 2.5, y: 9.05 }, w: 4, h: 2.1, angle: 0 };
const stack = (ground, upper) => Mesh3D.stack(Floors.all({ elements: ground, layers: [], floors: upper ? [{ id: 'g' }, { id: 'u', name: 'Upper', height: 2.5, elements: upper }] : [] }, 2.7),
  { current: 'g', show: upper ? 'all' : 'up', seen: (f) => f.elements, site: 'none:summer' });
// the highest point of anything within a box of the plan
const highest = (mesh, x0, x1, y0, y1) => {
  let top = -Infinity;
  for (let i = 0; i < mesh.solid.length; i += 10) {
    const [x, y, z] = [mesh.solid[i], mesh.solid[i + 1], mesh.solid[i + 2]];
    if (x > x0 && x < x1 && z > y0 && z < y1 && y > top) top = y;
  }
  return top;
};

test('a porch at the front door is built to the floor, with its guard, and walked on', () => {
  const plain = stack([room, door]), with_ = stack([room, door, porch]);
  assert.ok(Math.abs(highest(plain, 1, 4, 9.2, 10) + 0.5) < 0.6, 'without a porch the door steps are below the floor');
  const guard = highest(with_, 0.4, 0.7, 9.9, 10.15); // a front corner of the porch
  assert.ok(guard > 0.85 && guard < 0.95, `guard ${guard}`);
  assert.ok(with_.walk.yard && with_.walk.treads.some((t) => Math.abs(t.y + 0.02) < 1e-6), 'the deck can be stood on');
});

test('a balcony upstairs is drawn at its floor', () => {
  const balcony = { id: 'ba', type: 'furniture', layer: 'l1', style: 'balcony', c: { x: 2.5, y: 8.65 }, w: 3, h: 1.2, angle: 0 };
  const mesh = stack([room, door], [{ ...room, id: 'r2' }, balcony]);
  const top = highest(mesh, 1, 4, 9.1, 9.3);
  assert.ok(top > 3.6, `the guard stands above the upper floor: ${top}`);
});

test('a door that opens over a porch or deck is not warned about', () => {
  const Checks = require('../js/checks.js');
  for (const style of ['porch', 'deck', 'gardensteps']) {
    const got = Checks.warnings([room, door, { ...porch, style }], { describe: (e) => ({ name: e.style || e.type, group: '' }), len: (m) => m.toFixed(2) });
    assert.deepStrictEqual(got.filter((w) => w.rule === 'door-swing'), [], style);
  }
});
