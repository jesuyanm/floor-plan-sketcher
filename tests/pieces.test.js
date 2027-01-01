const test = require('node:test');
const assert = require('node:assert');
const Mesh = require('../js/mesh3d.js'), Redrawn = require('../js/redrawn.js');
Redrawn.swap(true); // these drawings are held back in the app; here they are tried as if in place

// our drawings standing in for downloads that may not be passed on: at the placed size, in the colours chosen
const PIECES = [['furn-kit_islA_stool', 0.465, 0.428, 0.848], ['furn-rm_barrel_chair_cream_dark_wood', 0.743, 0.732, 0.699], ['furn-rm_clothes_rail_hangers', 1.5, 0.438, 0.801]];
const piece = (model, w, h, tall, parts) => ({ id: 'p', layer: 'l', type: 'furniture', style: 'model', model, c: { x: 0, y: 0 }, angle: 0, w, h, tall, ...(parts ? { parts } : {}) });

test('each fills the space the model it replaces was given', () => {
  for (const [model, w, h, tall] of PIECES) {
    const { solid } = Mesh.build([piece(model, w, h, tall)], {});
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < solid.length; i += 10) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], solid[i + k]); hi[k] = Math.max(hi[k], solid[i + k]); }
    const size = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
    [w, tall, h].forEach((want, k) => assert.ok(Math.abs(size[k] - want) < 0.05, `${model} axis ${k}: ${size[k].toFixed(3)} for ${want}`));
    assert.ok(lo[1] > -0.005, model);
  }
});

test('a colour chosen for the old model carries over, and a part taken away keeps the old one', () => {
  const [model, w, h, tall] = PIECES[1];
  const sage = piece(model, w, h, tall, { g0: { fill: '#8f9a79' } });
  assert.strictEqual(Redrawn.own(sage), 'woodbarrel');
  const { solid } = Mesh.build([sage], {});
  let found = false;
  for (let i = 0; i < solid.length; i += 10) if (Math.abs(solid[i + 6] - 0x8f / 255) < 0.02 && Math.abs(solid[i + 7] - 0x9a / 255) < 0.02) found = true;
  assert.ok(found);
  assert.strictEqual(Redrawn.own(piece(model, w, h, tall, { g1: { off: true } })), null);
});

test('downloaded furniture already in plans keeps its look: the four waiting drawings are not put in its place', () => {
  Redrawn.swap(false);
  for (const model of Object.keys(Redrawn.WAITING)) assert.strictEqual(Redrawn.own({ style: 'model', model }), null, model);
  Redrawn.swap(true);
});
