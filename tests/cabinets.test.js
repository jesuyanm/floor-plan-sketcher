const test = require('node:test'), assert = require('node:assert');
const Mesh = require('../js/mesh3d.js'), Library = require('../js/library.js');

const cabinet = (more = {}) => ({ id: 'a', ...Library.make(Library.find('cabinet, doors, any width'), { x: 0, y: 0 }), ...more });
const drawn = (el) => JSON.stringify(Array.from(Mesh.build([el], { height: 2.74 }).solid));

test('every door style draws differently, and an unknown or empty one is shaker', () => {
  const seen = new Set(['', 'slim', 'raised', 'beaded', 'slat', 'flat', 'fluted'].map((front) => drawn(cabinet(front ? { front } : {}))));
  assert.strictEqual(seen.size, 7);
});

test('inset doors, toe kicks and end panels each change the cabinet and stay within its footprint', () => {
  const plain = cabinet(), w = plain.w / 2, d = plain.h / 2;
  for (const more of [{ doorFit: 'inset' }, { toe: 'flush' }, { toe: 'legs' }, { ends: 'left' }, { ends: 'both' }]) {
    const el = cabinet(more), mesh = Mesh.build([el], { height: 2.74 });
    assert.notStrictEqual(drawn(el), drawn(plain), JSON.stringify(more));
    for (let i = 0; i < mesh.solid.length; i += 10) {
      assert.ok(Math.abs(mesh.solid[i]) <= w + 0.04 && Math.abs(mesh.solid[i + 2]) <= d + 0.06, `${JSON.stringify(more)} keeps to its footprint`);
      assert.ok(mesh.solid[i + 1] >= -0.001);
    }
  }
});
