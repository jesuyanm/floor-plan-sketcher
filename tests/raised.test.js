const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');

const P = (x, y) => ({ x, y });
const plan = (elev) => [{ id: 'g', name: 'Ground floor', height: 2.7, elev, elements: [
  { id: 'r', type: 'room', pts: [P(0, 0), P(5, 0), P(5, 4), P(0, 4)] },
  { id: 'd', type: 'door', a: P(2, 4), b: P(2.9, 4) },
] }];
const lowest = (mesh) => mesh.min[1];

test('a ground floor raised above the yard gets a foundation, and steps down from its door', () => {
  const flat = Mesh3D.stack(plan(0), { current: 'g', site: 'none' }), up = Mesh3D.stack(plan(0.9), { current: 'g', site: 'none' });
  assert.ok(lowest(flat) > -0.4); // only its own floor structure
  assert.ok(Math.abs(lowest(up) + 0.9) < 0.01);
  assert.ok(up.walk.treads.some((t) => t.yard && t.ring && t.y < -0.5));
  assert.equal(up.walk.ground(2.4, 12), -0.9); // out in the yard
  assert.equal(up.walk.ground(2.4, 2), 0); // indoors
});

test('you can walk up the steps and in at the door', () => {
  const { walk } = Mesh3D.stack(plan(0.9), { current: 'g', site: 'none' });
  const [x, z, foot] = walk.move(2.45, 8, 2.45, 2, 0.12, walk.ground(2.45, 8));
  assert.ok(Math.abs(z - 2) < 0.05, `stopped at ${x}, ${z}`);
  assert.equal(foot, 0);
});
