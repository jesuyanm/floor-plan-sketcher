const test = require('node:test');
const assert = require('node:assert');
const Library = require('../js/library.js');
const Mesh3D = require('../js/mesh3d.js');
const Kitchen = require('../js/kitchen.js');

const named = (name) => [...Library.SETS, ...Library.ITEMS].find((i) => i.name === name);
const place = (name, x, y, extra) => ({ id: name, layer: 't', ...Library.make(named(name), { x, y }), ...extra });

test('every shelf and full-height backsplash builds', () => {
  const made = Library.ITEMS.filter((i) => i.style === 'kshelf' || /^Full-height backsplash/.test(i.name));
  assert.ok(made.length >= 20, `${made.length}`);
  for (const entry of made) {
    const m = Mesh3D.build([{ id: 't', layer: 't', ...Library.make(entry, { x: 0, y: 0 }) }], { height: 2.74 });
    assert.ok(m.solid.length && m.lines.length, `${entry.name} drew nothing`);
    assert.ok([...m.solid].every(Number.isFinite), entry.name);
  }
});

test('a backsplash is cut round a window in the wall behind it, and not round one elsewhere', () => {
  const splash = place('Full-height backsplash, marble slab, 2.7 m', 2, 0.085, { angle: 0 });
  const window_ = (y) => ({ id: 'w', type: 'window', a: { x: 1.4, y }, b: { x: 2.6, y } });
  const cuts = Kitchen.joins([splash, window_(0)]).get(splash.id).cuts;
  assert.strictEqual(cuts.length, 1);
  assert.ok(Math.abs(cuts[0].x1 - cuts[0].x0 - 1.2) < 1e-6);
  assert.ok(!(Kitchen.joins([splash, window_(3)]).get(splash.id) || {}).cuts);
});

test('the sink wall set places everything it names', () => {
  const set = named('Sink wall with open shelves each side');
  assert.strictEqual(Library.build(set, { x: 0, y: 0 }).length, set.parts.length);
});

test('the backsplash climbs to meet a cabinet hung a little above it', () => {
  const splash = place('Backsplash, subway tile', 2, 0.085);
  const upper = place('Wall cabinet, any width', 2, 0.25, { lift: 1.55 });
  const join = Kitchen.joins([splash, upper]).get(splash.id);
  assert.ok(Math.abs(join.rise - (1.55 - (splash.lift + splash.tall))) < 1e-6);
  assert.ok(join.cuts.every((c) => c.x1 <= -0.44 || c.x0 >= 0.44), 'nothing is cut away under the cabinet');
});

test('a second cabinet on top reaches the ceiling and no higher, and crowns stop at a neighbour', () => {
  const one = place('Wall cabinet, any width', 1, 0.25);
  const plain = Mesh3D.build([one], { height: 2.74 });
  for (const cab of ['stacked', 'ceiling']) {
    const up = Mesh3D.build([{ ...one, cab }], { height: 2.74 });
    assert.ok(Math.abs(up.max[1] - 2.732) < 0.02, `${cab} ${up.max[1]}`);
    assert.ok(up.max[1] > plain.max[1] + 0.3, cab);
  }
  const two = { ...place('Wall cabinet, any width', 1.9, 0.25), id: 'b' };
  const joins = Kitchen.joins([one, two]);
  assert.ok(joins.get(one.id).cr && joins.get('b').cl);
});

test('a window taken to the ceiling gets there, with its moulding or without', () => {
  const win = { id: 'w', type: 'window', a: { x: 1, y: 0 }, b: { x: 2, y: 0 } };
  assert.ok(Math.abs(Mesh3D.heights({ ...win, winTop: 'full' }, 2.74)[1] - 2.674) < 1e-6);
  assert.ok(Math.abs(Mesh3D.heights({ ...win, winTop: 'crown' }, 2.74)[1] - 2.54) < 1e-6);
});
