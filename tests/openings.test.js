const test = require('node:test');
const assert = require('node:assert');
const O = require('../js/openings.js');

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
// a 5 by 4 room drawn from walls 0.2 thick, with a window 1.2 wide in the top one
const wall = (id, ax, ay, bx, by) => ({ id, type: 'wall', thick: 0.2, a: { x: ax, y: ay }, b: { x: bx, y: by } });
const walls = [wall('top', 0, 0, 5, 0), wall('left', 0, 0, 0, 4), wall('right', 5, 0, 5, 4), wall('low', 0, 4, 5, 4)];
const room = { id: 'r', type: 'room', zone: true, pts: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 4 }, { x: 0, y: 4 }] };
const win = { id: 'w', type: 'window', a: { x: 1, y: 0 }, b: { x: 2.2, y: 0 } };
const all = [...walls, room, win];

test('a window is measured from inside, to the faces of the walls beside it', () => {
  const h = O.host(all, win, { height: 2.7 }), m = O.measure(win, h);
  near(m.width, 1.2); near(m.sill, 0.9); near(m.tall, 1.2); near(m.head, 2.1);
  near(m.left, 0.9); near(m.right, 2.7);
});

test('typed measurements move and size the window, and keep it on its wall', () => {
  const h = O.host(all, win, { height: 2.7 });
  const after = (key, value) => O.measure(O.set(win, h, key, value), h);
  near(after('left', 0.5).left, 0.5); near(after('left', 0.5).width, 1.2);
  near(after('right', 0.5).right, 0.5);
  near(after('left', 99).right, 0);
  near(after('width', 2).width, 2); near(after('width', 99).width, 4.8);
  near(after('sill', 1.1).sill, 1.1); near(after('sill', 1.1).tall, 1.2);
  near(after('head', 2.4).tall, 1.5); near(after('head', 2.4).sill, 0.9);
  near(after('tall', 99).head, 2.7);
  near(after('sill', 0).sill, 0);
});

test('a wall drawn in two pieces is measured as one, and a lone window has no wall', () => {
  const split = [wall('a', 0, 0, 1.5, 0), wall('b', 1.5, 0, 5, 0), win];
  const h = O.host(split, win, { height: 2.7 });
  near(O.measure(win, h).left + O.measure(win, h).right, 3.8);
  assert.strictEqual(O.host([win], win), null);
});

test('a door keeps its foot on the floor', () => {
  const door = { id: 'd', type: 'door', a: { x: 1, y: 0 }, b: { x: 1.9, y: 0 } };
  const h = O.host([...walls, door], door, { height: 2.7 });
  near(O.measure(O.set(door, h, 'head', 2.4), h).tall, 2.4);
  assert.strictEqual(O.set(door, h, 'sill', 0.5), door);
});
