const test = require('node:test');
const assert = require('node:assert');
const Parts = require('../js/parts.js');
const Lib = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');

test('a piece can be removed, recoloured and put back without leaving a trace', () => {
  let el = { id: 'a', type: 'furniture', style: 'execdesk' };
  el = Parts.patch(el, 'right', { off: true });
  assert.strictEqual(Parts.on(el, 'right'), false);
  assert.strictEqual(Parts.on(el, 'left'), true);
  el = Parts.patch(el, 'left', { fill: '#2f5d8a', mat: 'stone' });
  assert.strictEqual(Parts.colour(el, 'left'), '#2f5d8a');
  el = Parts.patch(Parts.patch(el, 'right', { off: false }), 'left', { fill: '', mat: '' });
  assert.strictEqual(Parts.changed(el), false);
  assert.ok(!('parts' in el));
});

test('only items with named pieces offer them, and a new style forgets the old pieces', () => {
  assert.ok(Parts.list({ type: 'furniture', style: 'execdesk' }).length >= 4);
  assert.strictEqual(Parts.has({ type: 'furniture', style: 'sofa' }), false);
  const entry = Lib.ITEMS.find((i) => i.style === 'builtindesk');
  const el = Parts.patch({ type: 'furniture', style: 'execdesk', c: { x: 0, y: 0 }, w: 2, h: 1.7 }, 'left', { off: true });
  assert.ok(!('parts' in Lib.restyle(el, entry)));
});

test('a removed cabinet leaves fewer solids in 3D', () => {
  const count = (parts) => {
    const el = { id: 'd', layer: 't', type: 'furniture', style: 'execdesk', c: { x: 0, y: 0 }, w: 2, h: 1.7, angle: 0, ...(parts ? { parts } : {}) };
    return Mesh.build([el]).solid.length;
  };
  assert.ok(count({ right: { off: true } }) < count(null));
});
