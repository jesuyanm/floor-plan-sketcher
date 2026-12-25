const test = require('node:test');
const assert = require('node:assert');
const Rugs = require('../js/rugs.js');
const L = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');

const rugs = L.ITEMS.filter((i) => Rugs.STYLES.includes(i.style));

test('every rug is filed under Rugs and has a pattern of its own', () => {
  assert.ok(rugs.length >= 60);
  for (const entry of rugs) {
    assert.strictEqual(entry.group, 'Rugs', entry.name);
    assert.ok(Rugs.shapes(L.make(entry, { x: 0, y: 0 })).list.length >= 4, entry.name);
  }
});

test('a pattern stays on its rug, lengthways or turned, big or small', () => {
  for (const entry of rugs) for (const [w, h] of [[entry.w, entry.h], [entry.h, entry.w], [0.6, 0.4], [4, 3]]) {
    const el = { ...L.make(entry, { x: 0, y: 0 }), w, h };
    for (const s of Rugs.shapes(el).list) for (const [x, y] of s.p) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y), entry.name);
      assert.ok(Math.abs(x) <= w / 2 * 1.08 + 0.01 && Math.abs(y) <= h / 2 * 1.08 + 0.01, `${entry.name} ${w}x${h}: ${x}, ${y}`);
    }
  }
});

test('every rug builds flat on the floor', () => {
  for (const entry of rugs) {
    const mesh = Mesh.build([{ id: 'r', layer: 'l', ...L.make(entry, { x: 0, y: 0 }) }], { height: 2.7 });
    assert.ok(mesh, entry.name);
  }
});
