const test = require('node:test');
const assert = require('node:assert');
const Library = require('../js/library.js');
const Mesh3D = require('../js/mesh3d.js');

const built = Library.ITEMS.filter((i) => Library.listed(i) && (i.style === 'microwave'
  || (['kbase', 'kisland', 'khood'].includes(i.style) && /built-in|microwave|under-counter|beverage|coffee machine|wine cooler|apron/i.test(i.name))));

const shape = (entry, extra) => {
  const m = Mesh3D.build([{ id: 't', layer: 't', ...Library.make(entry, { x: 0, y: 0 }), ...extra }], { height: 2.74 });
  assert.ok(m.solid.length && m.lines.length, `${entry.name} drew nothing`);
  assert.ok([...m.solid].every(Number.isFinite) && [...m.lines].every(Number.isFinite), entry.name);
  return m;
};

test('there are microwaves alone, in cabinets and in islands', () => {
  for (const style of ['microwave', 'kbase', 'kisland']) assert.ok(built.filter((i) => i.style === style).length >= 5, style);
});

test('every microwave and built-in appliance builds', () => {
  for (const entry of built) shape(entry);
});

test('an island appliance can move and change finish', () => {
  const island = built.find((i) => i.name === 'Island with built-in microwave and drawers');
  const isle = Library.make(island, { x: 0, y: 0 }).isle;
  const seen = ['', 'middle', 'right'].map((applianceAt) => String(shape(island, { isle: { ...isle, applianceAt } }).solid));
  assert.strictEqual(new Set(seen).size, 3);
  assert.notStrictEqual(String(shape(island, { isle: { ...isle, finish: 'black' } }).solid), seen[0]);
});
