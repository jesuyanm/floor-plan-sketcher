const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');
const L = require('../js/library.js');

const build = (name, more) => {
  const entry = L.ITEMS.find((i) => i.name === name);
  return JSON.stringify(Mesh3D.build([{ id: 'c', layer: 't', ...L.make(entry, { x: 0, y: 0 }), ...more }], { height: 2.74 }));
};
const CLOSETS = ['Wardrobe', 'Sliding wardrobe', 'Narrow wardrobe', 'Mirrored wardrobe', 'Kids wardrobe', 'White closet, one door open', 'Closet unit, lit, long hanging, 36 in', 'Closet unit, lit, double hanging, 36 in'];

test('every closet opens on a fitted inside that can be emptied and have its rod moved', () => {
  for (const name of CLOSETS) {
    const full = build(name, { open: 100 });
    assert.ok(build(name, { open: 100, bare: true }).length < full.length, `${name}: the clothes come off`);
    assert.notStrictEqual(build(name, { open: 100, rod: 1.2 }), full, `${name}: the rod moves up and down`);
    assert.ok(!full.includes('null,null'), name);
  }
});

test('a shut wardrobe costs nothing for what is inside it', () => {
  assert.strictEqual(build('Wardrobe', {}), build('Wardrobe', { bare: true }));
});
