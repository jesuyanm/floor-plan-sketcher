const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');
const L = require('../js/library.js');

const make = (name, extra) => ({ id: 'x', layer: 'l', ...L.make(L.ITEMS.find((i) => i.name === name), { x: 0, y: 0 }), ...extra });
const shade = (mesh) => { const out = new Set(); for (let i = 0; i + 9 < mesh.solid.length; i += 10) out.add([6, 7, 8].map((k) => mesh.solid[i + k].toFixed(2)).join()); return out; };

test('a bed offers each layer of its bedding and each colour of its frame', () => {
  const names = Mesh3D.colourAreas(make('Queen bed, walnut and cane headboard')).map((a) => a.name);
  for (const name of ['Mattress', 'Duvet', 'Turned-back sheet', 'Throw', 'Pillows', 'Large pillows', 'Small cushion']) assert.ok(names.includes(name), name);
  assert.ok(names.includes('Rich walnut'), names.join()); // the chart's name for this colour
});

test('colouring one area changes that area only', () => {
  const bed = make('Queen bed, walnut and cane headboard');
  const before = shade(Mesh3D.build([bed], {}));
  const after = shade(Mesh3D.build([{ ...bed, parts: { 'r:Duvet': { fill: '#ff0000' } } }], {}));
  assert.ok(after.has('1.00,0.00,0.00'));
  assert.ok(!before.has('1.00,0.00,0.00'));
  assert.ok(before.size - [...before].filter((c) => after.has(c)).length <= 2);
});

test('other furniture has colour areas too', () => {
  for (const item of L.ITEMS.filter((i) => ['furniture', 'sofa', 'bed', 'table', 'chair'].includes(i.type))) {
    assert.doesNotThrow(() => Mesh3D.colourAreas({ id: 'x', layer: 'l', ...L.make(item, { x: 0, y: 0 }) }), item.name);
  }
  assert.ok(Mesh3D.colourAreas(make('Day bed')).length > 2);
});
