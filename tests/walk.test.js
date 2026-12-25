const test = require('node:test');
const assert = require('node:assert');
const Walk = require('../js/walk.js');

const wall = (id, ax, ay, bx, by) => ({ id, type: 'wall', a: { x: ax, y: ay }, b: { x: bx, y: by }, thick: 0.1 });
// two rooms side by side, with a doorway low down in the wall between them
const house = [
  wall('n', 0, 0, 6, 0), wall('s', 0, 4, 6, 4), wall('w', 0, 0, 0, 4), wall('e', 6, 0, 6, 4), wall('m', 3, 0, 3, 4),
  { id: 'd', type: 'door', a: { x: 3, y: 2.6 }, b: { x: 3, y: 3.5 }, side: 1 },
];
const legs = (from, path) => path.map((p, i) => [i ? path[i - 1] : from, p]);
const clear = (walk, from, path) => legs(from, path).every(([a, b]) => {
  for (let i = 0; i <= 100; i++) if (walk.wall(a[0] + ((b[0] - a[0]) * i) / 100, a[1] + ((b[1] - a[1]) * i) / 100, 0.1)) return false;
  return true;
});

test('the way into the next room goes through its doorway, not through the wall', () => {
  const walk = Walk.make(house);
  const path = walk.path([1.5, 1], [4.5, 1]);
  assert.ok(path, 'a way is found');
  assert.ok(path.length >= 2, 'it turns for the door');
  assert.ok(clear(walk, [1.5, 1], path));
});

test('furniture is walked round, and a sealed room has no way in', () => {
  const sofa = { id: 's', type: 'sofa', c: { x: 1.5, y: 2 }, w: 2, h: 0.9, angle: 0 };
  const walk = Walk.make([...house, sofa]);
  const path = walk.path([1.5, 0.6], [1.5, 3.4]);
  assert.ok(legs([1.5, 0.6], path).every(([a, b]) => {
    for (let i = 0; i <= 100; i++) if (walk.thing(a[0] + ((b[0] - a[0]) * i) / 100, a[1] + ((b[1] - a[1]) * i) / 100, 0)) return false;
    return true;
  }));
  assert.strictEqual(Walk.make(house.filter((e) => e.id !== 'd')).path([1.5, 1], [4.5, 1]), null);
});

test('a big step cannot jump a wall, and it goes through the doorway', () => {
  const walk = Walk.make(house);
  const [x] = walk.move(1.5, 1, 4.5, 1, 0.12);
  assert.ok(x < 2.85 && x > 2.7, 'stops at the wall');
  assert.ok(walk.move(1.5, 3.05, 4.5, 3.05, 0.12)[0] > 4.4, 'through the door');
  assert.ok(Math.abs(walk.reach(1.5, 1, 4.5, 1, 0.18) - 1.27) < 0.06);
});

test('someone too close to a wall can walk away from it but not through it', () => {
  const walk = Walk.make(house);
  assert.ok(walk.move(2.9, 1, 4.5, 1, 0.12)[0] < 2.91);
  assert.ok(walk.move(2.9, 1, 2, 1, 0.12)[0] < 2.01);
});
