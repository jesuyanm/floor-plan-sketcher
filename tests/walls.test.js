const test = require('node:test');
const assert = require('node:assert');

test('erasing a wall two rooms share opens it in both and adds nothing', () => {
  const W = require('../js/walls.js');
  const room = (id, x0, y0, x1, y1) => ({ id, layer: 't', type: 'room', label: id, pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });
  // a long room beside a short one, with a loose copy of their wall on top and a door in it
  const plan = [room('a', 0, 0, 3, 5), room('b', 3, 1, 5, 3),
    { id: 'w', layer: 't', type: 'wall', a: { x: 3, y: 1 }, b: { x: 3, y: 3 } },
    { id: 'd', layer: 't', type: 'door', a: { x: 3, y: 1.5 }, b: { x: 3, y: 2.4 } }];
  const next = W.removeWall(plan, [{ x: 3, y: 1 }, { x: 3, y: 3 }], 't', undefined, 0.11);
  assert.deepStrictEqual(next.map((e) => e.id), ['a', 'b']);
  const open = (r) => r.pts.flatMap((p, i) => (p.build === 'open' ? [[p, r.pts[(i + 1) % r.pts.length]].map((q) => `${q.x},${q.y}`).join(' ')] : []));
  assert.deepStrictEqual(open(next[0]), ['3,1 3,3']); // only the shared stretch of the long side
  assert.deepStrictEqual(open(next[1]), ['3,3 3,1']);
});

test('a longer loose wall is cut back to what is outside the stretch, and a deleted room takes its own walls', () => {
  const W = require('../js/walls.js');
  const wall = { id: 'w', layer: 't', type: 'wall', a: { x: 0, y: 0 }, b: { x: 6, y: 0 } };
  const cut = W.removeWall([wall], [{ x: 2, y: 0 }, { x: 3, y: 0 }], 't', undefined, 0.11);
  assert.deepStrictEqual(cut.map((e) => [e.a.x, e.b.x]), [[0, 2], [3, 6]]);
  assert.strictEqual(new Set(cut.map((e) => e.id)).size, 2);
  const room = { id: 'r', layer: 't', type: 'room', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 0, y: 4 }] };
  assert.deepStrictEqual(W.withoutRoomWalls([wall], room, 0.11), []);
});
