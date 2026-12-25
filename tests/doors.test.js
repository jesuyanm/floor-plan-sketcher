const test = require('node:test');
const assert = require('node:assert');
const Library = require('../js/library.js');
const Doors = require('../js/doors.js');
const Mesh3D = require('../js/mesh3d.js');

const styled = Library.ITEMS.filter((i) => i.type === 'door' && i.leaf);

test('there is a wide choice of doors', () => {
  assert.ok(styled.length >= 35, `${styled.length}`);
  for (const i of styled) assert.ok(Doors.has(i.leaf) || /^shaker[15]$/.test(i.leaf), `${i.name}: ${i.leaf}`); // the shaker fronts are drawn with the walls
});

test('every door style builds in 3D, shut and open', () => {
  for (const entry of styled) {
    for (const open of [0, 90]) {
      const el = { id: 't', layer: 't', ...Library.make(entry, { x: 0, y: 0 }), open };
      assert.strictEqual(el.leaf, entry.leaf);
      const m = Mesh3D.build([el], { height: 2.74 });
      assert.ok(m.solid.length && m.lines.length, `${entry.name} drew nothing`);
      assert.ok([...m.solid].every(Number.isFinite), entry.name);
    }
  }
});
