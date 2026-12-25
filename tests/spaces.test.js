const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/spaces.js');
const M = require('../js/model.js');
const G = require('../js/geometry.js');

const room = { id: 'r', type: 'room', layer: 't', label: 'Bedroom', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 0, y: 4 }] };
const wall = (id, ax, ay, bx, by) => ({ id, type: 'wall', layer: 't', a: { x: ax, y: ay }, b: { x: bx, y: by } });
const bath = [wall('a', 4, 0, 4, 2), wall('b', 4, 2, 6, 2)];
const zones = (list) => list.filter((e) => e.zone);

test('walls in a corner make a space of their own, and the room keeps its name', () => {
  const out = S.sync([room, ...bath], 0.15);
  assert.strictEqual(zones(out).length, 1);
  const area = G.polygonArea(zones(out)[0].pts);
  assert.ok(area > 3 && area < 4, `${area}`);
  assert.strictEqual(out[0].label, 'Bedroom');
  assert.ok(out[0].namedAt.x < 3.5, 'its name moves clear of the new space');
  // naming the space names only the space, even with a word that is also a fixture
  const named = M.applyLabel(zones(out)[0], 'Bath');
  assert.strictEqual(named.type, 'room');
  assert.strictEqual(named.label, 'Bath');
});

test('a doorway left as a gap still closes the space, and a short stub does not', () => {
  assert.strictEqual(zones(S.sync([room, wall('a', 4, 0, 4, 2), wall('b', 4.9, 2, 6, 2)], 0.15)).length, 1);
  assert.strictEqual(zones(S.sync([room, wall('a', 3, 0, 3, 1)], 0.15)).length, 0);
});

test('a name stays with its space when the room is moved, and goes when the walls do', () => {
  const first = S.sync([room, ...bath], 0.15);
  zones(first)[0].label = 'Bathroom';
  const moved = first.map((e) => M.translate(e, { x: 10, y: 3 }));
  const after = S.sync(moved, 0.15);
  assert.strictEqual(zones(after)[0].label, 'Bathroom');
  assert.strictEqual(zones(after).length, 1);
  const gone = S.sync(after.filter((e) => e.type !== 'wall'), 0.15);
  assert.strictEqual(zones(gone).length, 0);
  assert.strictEqual(gone[0].namedAt, undefined);
  // deleting a space leaves it deleted until the walls change
  const deleted = first.filter((e) => !e.zone);
  assert.strictEqual(S.sync(deleted, 0.15), deleted);
});

test('a light hung over an island is picked first, and on its own', () => {
  const island = { id: 'i', type: 'furniture', layer: 't', c: { x: 0, y: 0 }, w: 1.8, h: 0.9, angle: 0 };
  const pendant = { id: 'p', type: 'furniture', layer: 't', c: { x: 0, y: 0 }, w: 0.4, h: 0.4, angle: 0, lift: 1.7, hung: true };
  for (const list of [[pendant, island], [island, pendant]]) assert.strictEqual(M.hitTest(list, { x: 0, y: 0 }, 0.05).id, 'p');
  assert.deepStrictEqual(M.groupOf([pendant, island], pendant).map((e) => e.id), ['p']);
  assert.deepStrictEqual(M.groupOf([pendant, island], island).map((e) => e.id), ['i']);
});
