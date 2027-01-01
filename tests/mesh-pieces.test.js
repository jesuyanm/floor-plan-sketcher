/* Run with: node --test tests/mesh-pieces.test.js */
const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');
const { SCENES } = require('../tools/perf/scenes.js');

const parts = (m) => ['solid', 'clear', 'lines', 'clearLines', 'trimLines'].map((k) => Buffer.from(m[k].buffer, m[k].byteOffset, m[k].byteLength));
const draw = (floors) => Mesh3D.stack(floors, { current: 'g', show: 'all' });
const same = (a, b, what) => parts(a).forEach((list, i) => assert.ok(list.equals(parts(b)[i]), `${what}: list ${i} differs`));

test('a scene built from remembered pieces is the same, to the last number, as one drawn afresh', () => {
  for (const [name, make] of Object.entries(SCENES)) {
    const floors = make();
    Mesh3D.pieces.clear();
    const fresh = draw(floors);
    assert.ok(Mesh3D.pieces.stats().count > 0, name);
    same(draw(floors), fresh, `${name} again`);
    // change one piece of furniture: only it may differ from a clean drawing
    const edited = make();
    const moved = edited.flatMap((f) => f.elements).find((e) => e.c && e.w > 0 && e.type !== 'room');
    moved.c = { x: moved.c.x + 0.3, y: moved.c.y };
    moved.w += 0.1;
    const reused = draw(edited);
    Mesh3D.pieces.clear();
    same(reused, draw(edited), `${name} edited`);
  }
});

test('the store of pieces stays within its limit and forgets what is no longer drawn', () => {
  Mesh3D.pieces.clear();
  draw(SCENES.luxury());
  assert.ok(Mesh3D.pieces.stats().held <= 14e6);
  draw([{ id: 'g', height: 2.7, elements: [] }]);
  draw([{ id: 'g', height: 2.7, elements: [] }]);
  assert.deepEqual(Mesh3D.pieces.stats(), { count: 0, held: 0 });
});
