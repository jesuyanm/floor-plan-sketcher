const test = require('node:test');
const assert = require('node:assert');
const Mesh = require('../js/mesh3d.js');
const Lib = require('../js/library.js');

const room = (more) => ({ id: 'r', type: 'room', layer: 't', pts: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 6 }, { x: 0, y: 6 }], ...more });
const size = (elements) => Mesh.build(elements, { height: 2.7 }).solid.length;
const placed = (name, more) => ({ ...Lib.make(Lib.ITEMS.find((i) => i.name === name), { x: 2.5, y: 1 }), id: 'i', layer: 't', ...more });

test('each trim choice changes the walls, and an old unticked mouldings box still means none', () => {
  const usual = size([room()]);
  for (const wallTrim of ['wainscot', 'chair', 'picture', 'batten', 'fullbatten', 'shiplap', 'none']) assert.notStrictEqual(size([room({ wallTrim })]), usual, wallTrim);
  assert.ok(size([room({ baseboard: 'none' })]) < usual);
  assert.ok(size([room({ crown: 'deep' })]) > usual);
  assert.strictEqual(size([room({ mouldings: false })]), size([room({ crown: 'none', wallTrim: 'none' })]));
});

test('shelves are styled unless that is turned off, and cabinet moulding can be chosen', () => {
  for (const name of ['Built-in bookcase wall, books and art', 'Bookcase, brass frame, books and art', 'Bookshelf', 'Open oak shelves']) {
    assert.ok(size([placed(name)]) > size([placed(name, { styled: false })]), name);
  }
  const wall = 'Pantry wall, shaker doors to the ceiling';
  assert.strictEqual(placed(wall).cab, 'ceiling');
  assert.ok(size([placed(wall)]) !== size([placed(wall, { cab: 'none' })]));
});

test('the rebuilt pieces each draw something of their own', () => {
  const plain = size([]);
  for (const name of ['Pantry wall with double oven', 'Fridge freezer, steel, with freezer drawers', 'Chimney hood, flat steel canopy', 'Shower screen, glass and brass',
    'Double sink cabinet with spring tap', 'Vanity, black, brass handles', 'Bunk beds with drawer stairs', 'Bunk beds with play tower and slide',
    'Floor lamp, jointed, black and brass', 'Serving cart', 'Person sitting']) {
    assert.ok(size([placed(name)]) - plain > 500, name);
  }
});

test('a door is shaker unless another style is chosen', () => {
  const door = (leaf) => [{ id: 'd', type: 'door', layer: 't', a: { x: 0, y: 0 }, b: { x: 0.9, y: 0 }, side: 1, ...(leaf ? { leaf } : {}) }];
  assert.ok(size(door()) > size(door('flush')));
  assert.ok(size(door('shaker5')) > size(door()));
});
