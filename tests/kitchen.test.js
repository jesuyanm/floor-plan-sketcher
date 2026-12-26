'use strict';
const test = require('node:test');
const assert = require('node:assert');
const K = require('../js/kitchen.js');
const L = require('../js/library.js');
const M = require('../js/model.js');
const E = require('../js/edit.js');
const Mesh = require('../js/mesh3d.js');

const cab = (id, x, y, more = {}) => ({ id, layer: 't', type: 'furniture', style: 'kbase', c: { x, y }, w: 0.6, h: 0.6, angle: 0, ...more });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('a cabinet brought nearly to another clicks flush with it, backs in line', () => {
  const out = K.run(cab('b', 0.66, 0.05), [cab('a', 0, 0)]);
  near(out.c.x, 0.6);
  near(out.c.y, 0);
});

test('snapping follows a run that is turned', () => {
  const a = cab('a', 0, 0, { angle: Math.PI / 2 });
  const out = K.run(cab('b', 0.04, 0.65, { angle: Math.PI / 2 + 0.1 }), [a]);
  near(out.c.x, 0);
  near(out.c.y, 0.6);
  near(out.angle, Math.PI / 2);
});

test('a cabinet far from the others is left where it is', () => {
  const b = cab('b', 1.5, 0);
  assert.strictEqual(K.run(b, [cab('a', 0, 0)]), b);
});

test('neighbours know which of their sides meet, so the top runs through', () => {
  const met = K.joins([cab('a', 0, 0), cab('b', 0.6, 0), cab('c', 2, 0)]);
  assert.deepStrictEqual(met.get('a'), { r: true });
  assert.deepStrictEqual(met.get('b'), { l: true });
  assert.strictEqual(met.get('c'), undefined);
});

test('a run going round a corner cabinet joins both of its arms', () => {
  const corner = cab('k', 0, 0, { style: 'kcorner', w: 0.9, h: 0.9, unit: { type: 'susan' } });
  const along = cab('r', 0.75, -0.15);
  const down = K.run(cab('d', -0.1, 0.8, { angle: -Math.PI / 2 }), [corner]);
  near(down.c.x, -0.15);
  near(down.c.y, 0.75);
  const met = K.joins([corner, along, down]);
  assert.ok(met.get('k').r && met.get('k').f && met.get('r').l && met.get('d').r);
});

test('a corner cabinet turns to put both walls behind it', () => {
  const walls = [{ id: 'n', type: 'wall', a: { x: 0, y: 0 }, b: { x: 4, y: 0 } }, { id: 'e', type: 'wall', a: { x: 4, y: 0 }, b: { x: 4, y: 3 } }];
  const corner = cab('k', 3.4, 0.55, { style: 'kcorner', w: 0.9, h: 0.9, unit: { type: 'susan' } });
  const out = K.nook(corner, walls, M.wallSegments, 0.1);
  near(out.c.x, 3.5);
  near(out.c.y, 0.5);
  near(out.angle, Math.PI / 2);
  assert.ok(E.snapToWall);
});

test('a sink set on a cabinet cuts its hole in the top', () => {
  const sink = { id: 's', layer: 't', type: 'sink', c: { x: 0, y: 0 }, w: 0.5, h: 0.45, angle: 0 };
  const met = K.joins([cab('a', 0, 0, { w: 0.8 }), sink]);
  assert.ok(met.get('a').hole && met.get('s').set);
});

test('every kitchen item builds, and its sinks go down below the counter', () => {
  const items = L.ITEMS.filter((i) => ['kbase', 'ksink', 'kcorner', 'krange', 'kcooktop', 'ktower', 'khood'].includes(i.style));
  assert.ok(items.length > 60);
  for (const item of items) {
    const mesh = Mesh.build([{ id: 't', layer: 't', ...L.make(item, { x: 0, y: 0 }) }], { height: 2.7 });
    assert.ok(mesh.solid.length > 100, item.name);
  }
  const sink = L.ITEMS.find((i) => i.name === 'Sink cabinet, single bowl');
  const solid = Mesh.build([{ id: 't', layer: 't', ...L.make(sink, { x: 0, y: 0 }) }], { height: 2.7 }).solid;
  let floor = false;
  for (let i = 0; i < solid.length; i += 10) if (Math.abs(solid[i]) < 0.2 && Math.abs(solid[i + 2]) < 0.1 && solid[i + 4] > 0.9 && solid[i + 1] < 0.72 && solid[i + 1] > 0.6) floor = true;
  assert.ok(floor, 'there is a bowl floor well under the counter');
});

test('an opened cabinet has a real inside, and its shelves can be added or taken out', () => {
  const Lib = require('../js/library.js'), Mesh = require('../js/mesh3d.js');
  const entry = Lib.ITEMS.find((i) => i.name === 'Shaker wall cabinet, 70 cm');
  const build = (more) => Mesh.build([{ id: 'c', layer: 't', ...Lib.make(entry, { x: 0, y: 0 }), ...more }], { height: 2.74 });
  const shut = build({}), open = build({ open: 100 });
  assert.ok(open.solid.length > shut.solid.length * 1.5);
  assert.ok(build({ open: 100, shelfCount: 5 }).solid.length > build({ open: 100, shelfCount: 1 }).solid.length);
  assert.ok(build({ open: 100, bare: true }).solid.length < open.solid.length);
  assert.ok(shut.shelves, 'the panel offers its shelves even while it is shut');
});
