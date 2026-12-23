const test = require('node:test');
const assert = require('node:assert');
const Stairs = require('../js/stairs.js');
const Lib = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');
const Parts = require('../js/parts.js');

const shapes = Lib.ITEMS.filter((i) => i.type === 'stairs');
const make = (entry, more) => ({ ...Lib.make(entry, { x: 0, y: 0 }), id: 's', layer: 't', angle: 0, ...more });
const named = (name, more) => make(shapes.find((i) => i.name === name), more);
const size = (el) => Mesh.build([el]).solid.length;

test('every staircase climbs to its height and stays inside its box', () => {
  assert.ok(shapes.length >= 12);
  for (const entry of shapes) {
    for (const more of [{}, { stair: { ...entry.stair, down: true } }, { w: entry.h, h: entry.w }]) {
      const el = make(entry, more), plan = Stairs.layout(el);
      assert.ok(Math.abs(plan.risers * plan.rise - 2.4) < 1e-9, entry.name);
      assert.strictEqual(Math.max(...plan.steps.map((s) => s.k)), plan.risers, entry.name);
      assert.ok(plan.rise <= 0.21, entry.name);
      for (const p of plan.steps.flatMap((s) => s.poly)) {
        assert.ok(Math.abs(p.x) <= el.w / 2 + 1e-6 && Math.abs(p.y) <= el.h / 2 + 1e-6, `${entry.name} stays in its box`);
      }
      const solid = Mesh.build([el]).solid;
      assert.ok(solid.length > 0 && solid.every(Number.isFinite), entry.name);
    }
  }
});

test('the number of steps and the height can be chosen', () => {
  const el = named('L-shaped stairs', { tall: 3, stair: { steps: 17 } });
  const plan = Stairs.layout(el);
  assert.strictEqual(plan.risers, 17);
  assert.ok(Math.abs(plan.rise - 3 / 17) < 1e-9);
});

test('railings can be taken off one side or both', () => {
  const el = named('Straight stairs');
  const rails = (rail) => Stairs.layout({ ...el, stair: { rail } }).rails.length;
  assert.deepStrictEqual([rails('both'), rails('left'), rails('right'), rails('none')], [2, 1, 1, 0]);
  assert.ok(size({ ...el, stair: { rail: 'none' } }) < size({ ...el, stair: { rail: 'left' } }));
});

test('each piece of a staircase can be removed', () => {
  const el = named('Straight stairs');
  assert.strictEqual(Parts.list(el).length, Stairs.PIECES.length);
  for (const [id] of Stairs.PIECES) assert.ok(size(Parts.patch(el, id, { off: true })) < size(el), id);
});

test('stairs drawn before there were more shapes still work', () => {
  for (const style of ['lstairs', 'winder']) {
    const el = { id: 'o', layer: 't', type: 'furniture', style, c: { x: 0, y: 0 }, w: 2.4, h: 2.4, angle: 0 };
    assert.ok(Stairs.is(el) && size(el) > 0);
    assert.ok(Lib.variants(el).every((i) => i.type === 'stairs'));
  }
});

test('changing the shape keeps the height, railings and pieces', () => {
  const el = named('Straight stairs', { tall: 3, stair: { rail: 'left' }, parts: { risers: { off: true } } });
  const next = Lib.restyle(el, shapes.find((i) => i.name === 'U-shaped stairs'));
  assert.strictEqual(next.tall, 3);
  assert.strictEqual(next.stair.rail, 'left');
  assert.ok(next.parts.risers.off);
});
