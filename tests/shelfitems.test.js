const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/shelfitems.js');
const Kitchen = require('../js/kitchen.js');
const L = require('../js/library.js');

const boards = [{ width: 0.88, room: 0.3 }, { width: 0.88, room: 0.3 }];

test('chosen things are dealt round the shelves and stay on the board', () => {
  const { placed, over } = S.arrange(['teddy', 'car', 'rings', 'blocks'], boards, 0.28);
  assert.deepStrictEqual(over, []);
  assert.deepStrictEqual(placed.map((p) => p.board).sort(), [0, 0, 1, 1]);
  for (const p of placed) assert.ok(Math.abs(p.x) + p.item.w / 2 <= boards[p.board].width / 2 + 1e-9);
});

test('things do not overlap, and what has no room is named', () => {
  const { placed, over } = S.arrange(Array(8).fill('basket'), boards, 0.28);
  assert.strictEqual(placed.length + over.length, 8);
  assert.ok(over.length > 0);
  for (const b of [0, 1]) {
    const row = placed.filter((p) => p.board === b).sort((a, c) => a.x - c.x);
    for (let i = 1; i < row.length; i++) assert.ok(row[i].x - row[i - 1].x >= (row[i].item.w + row[i - 1].item.w) / 2);
  }
  assert.deepStrictEqual(S.arrange(['board'], [{ width: 1, room: 0.2 }], 0.28).over, ['board']);
});

test('ready-filled shelves hold everything they come with', () => {
  const sets = L.ITEMS.filter((i) => i.style === 'kshelf' && i.items);
  assert.strictEqual(sets.length, 3);
  for (const entry of sets) {
    const el = { ...L.make(entry, { x: 0, y: 0 }), w: entry.w, h: entry.h, tall: entry.tall, lift: entry.lift };
    assert.deepStrictEqual(el.items, entry.items);
    assert.deepStrictEqual(Kitchen.shelfSpace(el).over, [], entry.name);
  }
});

test('every thing draws, with sound numbers', () => {
  const Mesh3D = require('../js/mesh3d.js');
  const bare = Mesh3D.build([{ id: 's', layer: 't', type: 'furniture', style: 'kshelf', c: { x: 0, y: 0 }, w: 1, h: 0.28, angle: 0, label: '', lift: 1.4, tall: 0.05, unit: { count: 1 }, items: [] }], { height: 2.74 });
  const size = (mesh) => JSON.stringify(mesh).length;
  for (const item of S.LIST) {
    const mesh = Mesh3D.build([{ id: 's', layer: 't', type: 'furniture', style: 'kshelf', c: { x: 0, y: 0 }, w: 1, h: 0.28, angle: 0, label: '', lift: 1.4, tall: 0.05, unit: { count: 1 }, items: [item.key] }], { height: 2.74 });
    assert.ok(size(mesh) > size(bare), item.key);
    assert.ok(!JSON.stringify(mesh).includes('null,null'), item.key);
  }
});
