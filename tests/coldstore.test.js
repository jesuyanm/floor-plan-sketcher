const test = require('node:test');
const assert = require('node:assert');
const Library = require('../js/library.js');
const Mesh3D = require('../js/mesh3d.js');

const made = Library.ITEMS.filter((i) => ['kfridge', 'kpantry'].includes(i.style));

test('there is a wide choice of fridges and pantries', () => {
  assert.ok(made.filter((i) => i.style === 'kfridge').length >= 30);
  assert.ok(made.filter((i) => i.style === 'kpantry').length >= 25);
});

test('every one builds, open and shut, within its own width', () => {
  for (const entry of made) {
    for (const open of [false, true]) {
      const el = { id: 't', layer: 't', ...Library.make(entry, { x: 0, y: 0 }) };
      el.unit = { ...el.unit, open };
      const m = Mesh3D.build([el], { height: 2.74 });
      assert.ok(m.solid.length && m.lines.length, `${entry.name} drew nothing`);
      assert.ok([...m.solid].every(Number.isFinite) && [...m.lines].every(Number.isFinite), entry.name);
      assert.ok(m.max[0] - m.min[0] <= el.w + 0.25, `${entry.name} is ${m.max[0] - m.min[0]} wide`);
    }
  }
});
