const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');
const { SCENES } = require('../tools/perf/scenes.js');

// a house of several floors from the performance scenes
const house = () => Object.values(SCENES).map((make) => make()).find((floors) => floors.length > 1);
const fresh = (floors, options) => { Mesh3D.forgetFloors(); return Mesh3D.stack(floors, options); };
const same = (a, b) => {
  for (const key of ['solid', 'clear', 'lines', 'ceiling', 'trimLines']) {
    assert.strictEqual(a[key].length, b[key].length, key);
    assert.ok(Buffer.from(a[key].buffer).equals(Buffer.from(b[key].buffer)), `${key} is the same to the byte`);
  }
};

test('a rebuild that reuses the other floors is the same as building them all again', () => {
  const floors = house(), options = { current: floors[floors.length - 1].id, show: 'all' };
  fresh(floors, options);
  assert.strictEqual(Mesh3D.floorBuilds.size, floors.length - 1, 'every floor but the one worked on is kept');
  same(Mesh3D.stack(floors, options), fresh(floors, options));
});

test('an edit on any floor shows, the floor being worked on or not', () => {
  const floors = house(), options = { current: floors[floors.length - 1].id, show: 'all' };
  const before = fresh(floors, options);
  // move a piece of furniture on a floor that is kept
  const piece = floors[0].elements.find((e) => e.c && e.w > 0 && e.type !== 'room');
  piece.c = { x: piece.c.x + 0.7, y: piece.c.y };
  const reused = Mesh3D.stack(floors, options);
  assert.ok(!Buffer.from(reused.solid.buffer).equals(Buffer.from(before.solid.buffer)), 'the change is drawn');
  same(reused, fresh(floors, options));
});

test('looking at one floor alone keeps nothing', () => {
  const floors = house();
  fresh(floors, { current: floors[0].id, show: 'all' });
  Mesh3D.stack(floors, { current: floors[0].id, show: 'this' });
  assert.strictEqual(Mesh3D.floorBuilds.size, 0);
});
