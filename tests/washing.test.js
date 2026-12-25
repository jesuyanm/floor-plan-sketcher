const test = require('node:test');
const assert = require('node:assert');
const Library = require('../js/library.js');
const Mesh3D = require('../js/mesh3d.js');

const sinks = Library.ITEMS.filter((i) => i.style === 'ksink');
const washers = Library.ITEMS.filter((i) => i.style === 'kdishtop' || (i.unit && ['dishwasher', 'dish'].includes(i.unit.type)));

test('there is a wide choice of sinks and dishwashers', () => {
  assert.ok(sinks.length >= 30, `${sinks.length}`);
  assert.ok(washers.length >= 18, `${washers.length}`);
});

test('every sink and dishwasher builds with sound numbers, no wider than itself', () => {
  for (const entry of [...sinks, ...washers]) {
    const el = { id: 't', layer: 't', ...Library.make(entry, { x: 0, y: 0 }) };
    const m = Mesh3D.build([el], { height: 2.74 });
    assert.ok(m.solid.length && m.lines.length, `${entry.name} drew nothing`);
    assert.ok([...m.solid].every(Number.isFinite) && [...m.lines].every(Number.isFinite), entry.name);
    assert.ok(m.max[0] - m.min[0] <= el.w + 0.15, `${entry.name} is ${m.max[0] - m.min[0]} wide`);
  }
});
