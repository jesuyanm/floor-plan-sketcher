const test = require('node:test'), assert = require('node:assert');
const Mesh = require('../js/mesh3d.js');
const room = { id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] };
const sofa = { id: 's', type: 'sofa', c: { x: 2, y: 1.5 }, w: 2, h: 0.9, angle: 0 };
test('the mesh carries drawn lines as well as faces', () => {
  const m = Mesh.build([room, sofa], { height: 2.4, usual: 0.15 });
  assert.ok(m.lines.length > 0 && m.lines.length % 20 === 0);
  assert.ok(m.solid.length > 0);
});
test('a sofa is made of cushions, so it has more lines than a plain block', () => {
  const plain = Mesh.build([{ ...sofa, type: 'bench', style: 'bench' }], { height: 2.4 });
  const made = Mesh.build([sofa], { height: 2.4 });
  assert.ok(made.lines.length > plain.lines.length);
});

test('an arched opening curves at the top, and a room can be given its own floor', () => {
  const M = require('../js/mesh3d.js');
  const wall = { id: 'w', layer: 't', type: 'wall', a: { x: 0, y: 0 }, b: { x: 4, y: 0 } };
  const open = { id: 'o', layer: 't', type: 'opening', a: { x: 1, y: 0 }, b: { x: 3, y: 0 }, side: -1 };
  assert.ok(M.build([wall, { ...open, style: 'arched' }]).solid.length > M.build([wall, open]).solid.length);
  assert.ok(M.build([wall, { ...open, style: 'arched' }]).solid.every(Number.isFinite));
  const room = { id: 'r', layer: 't', type: 'room', label: 'Kitchen', pts: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }] };
  for (const floor of ['chevron', 'herringbone', 'limestone', 'tile']) assert.notDeepStrictEqual(M.build([{ ...room, floor }]).solid, M.build([{ ...room, floor: floor === 'tile' ? 'chevron' : 'tile' }]).solid, floor);
});
