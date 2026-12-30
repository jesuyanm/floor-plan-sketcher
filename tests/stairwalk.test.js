const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');

const room = (id) => ({ id, type: 'room', label: 'Hall', pts: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 7 }, { x: 0, y: 7 }] });
const stair = { id: 's', type: 'stairs', c: { x: 2.5, y: 3.5 }, w: 1, h: 4, angle: 0 };
const floors = [
  { id: 'g', name: 'Ground floor', height: 2.44, elements: [room('a'), stair] },
  { id: 'f', name: 'First floor', height: 2.44, elements: [room('b')] },
];
const middle = (ring) => [ring.reduce((t, p) => t + p.x, 0) / ring.length, ring.reduce((t, p) => t + p.y, 0) / ring.length];

/* Walks from just off the bottom step through the middle of each step, as far as it will go. */
function climb(walk) {
  const treads = [...walk.treads].sort((a, b) => a.y - b.y), way = treads.map((t) => middle(t.ring));
  const [a, b] = way;
  let x = a[0] * 2 - b[0], y = a[1] * 2 - b[1], foot = 0;
  for (const [tx, ty] of way) [x, y, foot] = walk.move(x, y, tx, ty, 0.12, foot);
  return { x, y, foot };
}

test('the stairs can be walked from one floor to the next', () => {
  const { walk } = Mesh3D.stack(floors, { current: 'g', show: 'up', peek: true });
  assert.ok(walk.up > 2.5);
  assert.ok(Math.abs(climb(walk).foot - walk.up) < 0.01);
});

test('from the floor above, the same flight leads down to the bottom step', () => {
  const { walk } = Mesh3D.stack(floors, { current: 'f', show: 'up', peek: true });
  const treads = [...walk.treads].sort((a, b) => b.y - a.y);
  let [x, y] = middle(treads[0].ring), foot = 0;
  for (const t of treads) [x, y, foot] = walk.move(x, y, ...middle(t.ring), 0.12, foot);
  assert.ok(foot <= -walk.down + 0.25, `only got down to ${foot}`);
});

test('a high step cannot be got on to from the side, and the floor is not left by it', () => {
  const { walk } = Mesh3D.stack(floors, { current: 'g', show: 'up' });
  const high = walk.treads.find((t) => t.y > 1 && t.y < 1.6), [sx, sy] = middle(high.ring);
  const [x, , foot] = walk.move(sx + 1.5, sy, sx, sy, 0.12, 0);
  assert.strictEqual(foot, 0);
  assert.ok(x > sx + 0.4, `walked into the flight at ${x}`);
});
