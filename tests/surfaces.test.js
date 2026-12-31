'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Mesh = require('../js/mesh3d.js'), Lib = require('../js/matlib.js');

const room = (extra) => ({ id: 'r', layer: 'l', type: 'room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }], ...extra });
const build = (els) => Mesh.build(els, { height: 2.4, usual: 0.1, ceiling: true });
/* How many vertices are drawn with this library material. */
const painted = (list, id) => { let n = 0; for (let i = 0; i < list.length; i += 10) if (Math.floor(list[i + 9] - 0.5) >= 128 && Math.floor((list[i + 9] - 0.5) / 128) === Lib.code(id)) n++; return n; };

test('a wall material covers the faces looking into the room, and a ceiling material the ceiling', () => {
  const [wall, ceiling] = [Lib.list.find((e) => e.category === 'Paint').id, Lib.list.find((e) => e.category === 'Wood').id];
  const plain = build([room()]), done = build([room({ wallLib: wall, ceilingLib: ceiling })]);
  assert.strictEqual(painted(plain.solid, wall), 0);
  assert.ok(painted(done.solid, wall) > 0, 'no wall was painted');
  assert.ok(painted(done.ceiling, ceiling) > 0, 'the ceiling was not finished');
  // every painted point lies inside the room: nothing is painted on the outside of the house
  for (let i = 0; i < done.solid.length; i += 10) {
    if (Math.floor((done.solid[i + 9] - 0.5) / 128) !== Lib.code(wall)) continue;
    assert.ok(done.solid[i] > -0.06 && done.solid[i] < 4.06 && done.solid[i + 2] > -0.06 && done.solid[i + 2] < 3.06);
  }
});

test('a wall of its own takes the material on both faces, and a plan without one is unchanged', () => {
  const id = Lib.list.find((e) => e.category === 'Paint').id;
  const wall = (extra) => ({ id: 'w', layer: 'l', type: 'wall', a: { x: 0, y: 0 }, b: { x: 3, y: 0 }, ...extra });
  const done = build([wall({ wallLib: id })]), sides = new Set();
  for (let i = 0; i < done.solid.length; i += 10) if (Math.floor((done.solid[i + 9] - 0.5) / 128) === Lib.code(id)) sides.add(Math.sign(done.solid[i + 2]));
  assert.deepStrictEqual([...sides].sort(), [-1, 1]);
  assert.strictEqual(build([wall({ wallLib: 'no-such-material' })]).solid.length, build([wall()]).solid.length);
});
