const test = require('node:test'), assert = require('node:assert');
const Mesh = require('../js/mesh3d.js'), Library = require('../js/library.js'), Lamps = require('../js/lamps.js');

const heights = (mesh) => { const out = []; for (let i = 0; i < mesh.solid.length; i += 10) out.push(mesh.solid[i + 1]); return out; };
const piece = (entry, more = {}) => ({ id: 'a', type: 'furniture', item: entry.name, style: entry.style, c: { x: 0, y: 0 }, angle: 0, w: entry.w, h: entry.h, lift: entry.lift, tall: entry.tall, ...more });

test('no hanging light or fan passes through an 8 ft ceiling', () => {
  const ceiling = 2.44;
  const hung = Library.ITEMS.filter((e) => Lamps.DRAW[e.style] && e.lift > 0 && !['streetlamp', 'camera', 'skylight'].includes(e.style));
  assert.ok(hung.length > 20);
  for (const entry of hung) {
    const top = Math.max(...heights(Mesh.build([piece(entry)], { height: ceiling })));
    assert.ok(top <= ceiling + 0.005, `${entry.name} reaches ${top.toFixed(3)}`);
  }
});

test('the branching chandelier fits a short drop and is fixed to the ceiling by a plate', () => {
  const el = { id: 'a', type: 'furniture', style: 'branchglobes', c: { x: 0, y: 0 }, angle: 0, w: 1.3, h: 1.48, lift: 1.79, tall: 1.23 };
  const mesh = Mesh.build([el], { height: 2.74 }), ys = heights(mesh);
  assert.ok(mesh.plates > 0);
  assert.ok(Math.abs(Math.max(...ys) - 2.74) < 0.003, 'the plate meets the ceiling');
  assert.ok(Math.min(...ys) > 1.78, 'its foot stays where it was hung');
});

test('a ceiling plate takes the shape, size and finish asked for', () => {
  const el = { id: 'a', type: 'furniture', style: 'pdsage', c: { x: 0, y: 0 }, angle: 0, w: 0.4, h: 0.4, lift: 1.6, tall: 0.75 };
  const drawn = (more) => JSON.stringify(Array.from(Mesh.build([{ ...el, ...more }], { height: 2.74 }).solid));
  const plain = drawn({});
  for (const more of [{ canopy: 'dome' }, { canopy: 'square' }, { canopy: 'stepped' }, { canopySize: 'large' }, { canopyFinish: 'black' }])
    assert.notStrictEqual(drawn(more), plain, JSON.stringify(more));
  assert.strictEqual(drawn({}), plain, 'and the choice does not carry to the next piece');
});

test('a renamed item keeps its first name as its key, and answers to both', () => {
  const entry = Library.find('geometric lattice partition');
  assert.strictEqual(entry.name, 'Carved lattice screen, oak');
  assert.strictEqual(entry.title, 'Geometric lattice partition');
  assert.strictEqual(Library.find('carved lattice screen, oak'), entry);
  assert.strictEqual(Library.find('lattice screen'), entry);
  assert.strictEqual(Library.make(entry, { x: 0, y: 0 }).item, entry.name);
  assert.strictEqual(Library.titled('Chandelier, brass branches, clear globes'), 'Branching globe chandelier');
});
