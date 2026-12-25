const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');

const curtains = L.ITEMS.filter((i) => i.style === 'curtain');

test('there is a good range of curtains and blinds, filed together', () => {
  assert.ok(curtains.length >= 40);
  for (const entry of curtains) assert.strictEqual(entry.group, 'Curtains and blinds', entry.name);
});

test('every curtain and blind builds, with finite triangles and not too many', () => {
  for (const entry of curtains) {
    const mesh = Mesh.build([{ id: 'c', layer: 'l', ...L.make(entry, { x: 0, y: 0 }) }], { height: 2.74 });
    const triangles = (mesh.solid.length + mesh.clear.length) / 30;
    assert.ok(triangles > 20 && triangles < 16000, `${entry.name}: ${triangles}`);
    assert.ok(mesh.solid.every(Number.isFinite) && mesh.clear.every(Number.isFinite), entry.name);
  }
});
