const test = require('node:test');
const assert = require('node:assert');
const Library = require('../js/library.js');
const Windows = require('../js/windows.js');
const Mesh3D = require('../js/mesh3d.js');

const fancy = Library.ITEMS.filter((i) => i.type === 'window' && (i.winShape || i.winBars || i.winTrim));

test('there is a wide choice of windows', () => {
  assert.ok(fancy.length >= 30, `${fancy.length}`);
  for (const i of fancy) {
    if (i.winShape) assert.ok(Windows.SHAPES[i.winShape], i.name);
    if (i.winBars) assert.ok(Windows.BARS.includes(i.winBars), i.name);
  }
});

test('every window builds, on its own and set in a wall', () => {
  const wall = { id: 'w', layer: 't', type: 'wall', a: { x: -3, y: 0 }, b: { x: 3, y: 0 } };
  for (const entry of fancy) {
    const el = { id: 't', layer: 't', ...Library.make(entry, { x: 0, y: 0 }) };
    assert.strictEqual(el.tall, entry.tall, entry.name);
    for (const list of [[el], [wall, el]]) {
      const m = Mesh3D.build(list, { height: 2.74 });
      assert.ok(m.clear.length && m.lines.length, `${entry.name} drew nothing`);
      assert.ok([...m.solid].every(Number.isFinite) && [...m.lines].every(Number.isFinite), entry.name);
    }
  }
});
