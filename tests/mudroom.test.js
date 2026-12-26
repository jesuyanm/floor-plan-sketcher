const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');
const M = require('../js/model.js');
const Mudroom = require('../js/mudroom.js');
const Mesh3D = require('../js/mesh3d.js');

const mine = L.ITEMS.filter((i) => Mudroom.PLANS.includes(i.style));

test('every mudroom piece is filed together and builds in 3D, shut and open', () => {
  assert.ok(mine.length >= 20);
  const bare = Mesh3D.build([], { height: 2.74 }).solid.length;
  for (const entry of mine) {
    assert.strictEqual(entry.group, 'Mudroom and entry', entry.name);
    for (const open of [0, 100]) {
      const el = { id: 't', layer: 't', ...L.make(entry, { x: 0, y: 0 }), open };
      const solid = Mesh3D.build([el], { height: 2.74 }).solid;
      assert.ok(solid.length > bare, entry.name);
      assert.ok(solid.every(Number.isFinite), entry.name);
    }
  }
});

test('the fold-down bench takes up almost no room when folded up', () => {
  const entry = mine.find((i) => i.style === 'foldbench');
  const down = M.folded({ id: 'b', ...L.make(entry, { x: 0, y: 0 }), open: 100 });
  const up = M.folded({ ...down, open: 0 });
  assert.ok(up.h <= 0.1 && down.h > 0.35, `${up.h} ${down.h}`);
  assert.ok(Math.abs((up.c.y - up.h / 2) - (down.c.y - down.h / 2)) < 1e-9);
});

test('the ready-made entries hold their pieces', () => {
  for (const name of ['Mudroom, built-in wall and broom cupboard', 'Small entry, lockers and slim shoe cabinet']) {
    const set = L.SETS.find((s) => s.name === name);
    assert.ok(L.build(set, { x: 0, y: 0 }).filter((e) => Mudroom.PLANS.includes(e.style)).length >= 2, name);
  }
});

test('every vacuum builds in 3D and can be found by "dyson" where it is that sort', () => {
  const bare = Mesh3D.build([], { height: 2.74 }).solid.length;
  const vacuums = L.ITEMS.filter((i) => ['vacuum', 'robovac'].includes(i.style));
  assert.ok(vacuums.length >= 11);
  for (const entry of vacuums) {
    const solid = Mesh3D.build([{ id: 't', layer: 't', ...L.make(entry, { x: 0, y: 0 }) }], { height: 2.74 }).solid;
    assert.ok(solid.length > bare && solid.every(Number.isFinite), entry.name);
  }
  assert.ok(vacuums.filter((i) => (i.words || []).includes('dyson')).length >= 7);
});

test('a wall dock dragged in side-on turns its back to the wall', () => {
  const E = require('../js/edit.js');
  const room = { id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] };
  const entry = L.ITEMS.find((i) => i.name === 'Cordless vacuum hanging on its wall dock');
  const dock = { id: 'v', ...L.make(entry, { x: 0.25, y: 1.5 }), angle: 0 }; // its side to the left wall
  assert.ok(M.wallBacked(dock));
  const on = E.snapToWall(dock, [room, dock], 0.2, 0.15, true);
  assert.ok(Math.abs(on.angle + Math.PI / 2) < 1e-6, `${on.angle}`);
  assert.ok(Math.abs(on.c.x - (0.075 + on.h / 2)) < 1e-6, `${on.c.x}`);
  const again = E.snapToWall(on, [room, on], 0.2, 0.15, true);
  assert.ok(Math.abs(again.c.x - on.c.x) < 1e-9 && Math.abs(again.angle - on.angle) < 1e-9);
});

test('a mudroom wall in pieces goes down as separate pieces that fill its width', () => {
  const sets = L.SETS.filter((s) => s.split);
  assert.ok(sets.length >= 5);
  for (const set of sets) {
    const parts = L.build(set, { x: 0, y: 0 });
    assert.ok(parts.length >= 3, set.name);
    assert.ok(Math.abs(parts.reduce((t, p) => t + p.w, 0) - set.w) < 1e-6, set.name);
  }
});
