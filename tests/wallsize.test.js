const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis;
require('../js/geometry.js'); require('../js/model.js');
const W = require('../js/walls.js');
const room = { type: 'room', pts: [{ x: 0, y: 0, t: 0.2 }, { x: 4, y: 0, t: 0.2 }, { x: 4, y: 3, t: 0.2 }, { x: 0, y: 3, t: 0.2 }] };
test('inside, outside and centre lengths differ by the thickness', () => {
  assert.ok(Math.abs(W.wallLength(room, 0, 'centre', 0.2) - 4) < 1e-9);
  assert.ok(Math.abs(W.wallLength(room, 0, 'inside', 0.2) - 3.8) < 1e-9);
  assert.ok(Math.abs(W.wallLength(room, 0, 'outside', 0.2) - 4.2) < 1e-9);
});
for (const side of ['inside', 'outside', 'centre']) {
  test(`typing the ${side} length keeps a rectangle`, () => {
    const pts = W.setWallLength(room, 0, side, 5, 0.2);
    assert.ok(pts);
    assert.ok(Math.abs(W.wallLength({ pts }, 0, side, 0.2) - 5) < 1e-4);
    assert.ok(Math.abs(pts[2].y - 3) < 1e-9 && Math.abs(pts[3].x) < 1e-9 && Math.abs(pts[2].x - pts[1].x) < 1e-9);
    assert.ok(Math.abs(W.wallLength({ pts }, 1, 'centre', 0.2) - 3) < 1e-9);
  });
}
test('a line drawn near an existing wall takes its direction or its square', () => {
  const { recognize } = require('../js/recognizer.js');
  const wall = { id: 'w', type: 'wall', a: { x: 0, y: 0 }, b: { x: 4, y: 1 }, thick: 0.15 };
  const line = (a, b) => Array.from({ length: 30 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / 29, y: a.y + ((b.y - a.y) * i) / 29 }));
  const angle = (r) => { const e = r.candidates[0].elements[0]; return Math.atan2(e.b.y - e.a.y, e.b.x - e.a.x); };
  const same = recognize(line({ x: 0, y: 3 }, { x: 4, y: 3.9 }), { elements: [wall], scale: 60 });
  assert.ok(Math.abs(angle(same) - Math.atan2(1, 4)) < 1e-6);
  const square = recognize(line({ x: 0, y: 3 }, { x: -1, y: 7.2 }), { elements: [wall], scale: 60 });
  assert.ok(Math.abs(Math.abs(angle(square) - Math.atan2(1, 4)) - Math.PI / 2) < 1e-6);
});
test('a shaky freehand line becomes level or upright, and a clear diagonal stays', () => {
  const { recognize } = require('../js/recognizer.js');
  const line = (a, b) => Array.from({ length: 30 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / 29, y: a.y + ((b.y - a.y) * i) / 29 }));
  const el = (a, b) => recognize(line(a, b), { elements: [], scale: 60 }).candidates[0].elements[0];
  const level = el({ x: 0, y: 0 }, { x: 4, y: 0.7 });
  assert.ok(Math.abs(level.a.y - level.b.y) < 1e-9);
  const upright = el({ x: 0, y: 0 }, { x: -0.6, y: 4 });
  assert.ok(Math.abs(upright.a.x - upright.b.x) < 1e-9);
  const diag = el({ x: 0, y: 0 }, { x: 3, y: 3 });
  assert.ok(Math.abs(diag.b.x - diag.a.x) > 0.5 && Math.abs(diag.b.y - diag.a.y) > 0.5);
});
test('a line that ends just beside the end of another wall lines up with it', () => {
  const { recognize } = require('../js/recognizer.js');
  const wall = { id: 'w', type: 'wall', a: { x: 4.2, y: 2 }, b: { x: 4.2, y: 6 }, thick: 0.15 };
  const pts = Array.from({ length: 30 }, (_, i) => ({ x: (3.9 * i) / 29, y: 0 }));
  const e = recognize(pts, { elements: [wall], scale: 60 }).candidates[0].elements[0];
  assert.ok(Math.abs(e.b.y - e.a.y) < 1e-9);
});
test('a free wall between two walls shows inside, outside and centre lengths, whichever was drawn first', () => {
  const E = require('../js/edit.js');
  const wall = (id, a, b) => ({ id, type: 'wall', a, b, thick: 0.15, layer: 'L' });
  const els = [wall('v', { x: 3, y: 0 }, { x: 3, y: 4 }), wall('h1', { x: 0, y: 0 }, { x: 10, y: 0 }), wall('h2', { x: 0, y: 4 }, { x: 10, y: 4 })];
  const l = W.freeLengths(els[0], els, 0.15);
  assert.ok(Math.abs(l.centre - 4) < 1e-9 && Math.abs(l.inside - 3.85) < 1e-9 && Math.abs(l.outside - 4.15) < 1e-9);
  const same = W.freeLengths(els[0], [els[1], els[2], els[0]], 0.15);
  assert.ok(Math.abs(same.inside - 3.85) < 1e-9);
  // a wall with a free end counts its own tip on the outside
  const lone = wall('x', { x: 0, y: 0 }, { x: 2, y: 0 });
  const k = W.freeLengths(lone, [lone], 0.15);
  assert.ok(Math.abs(k.inside - 2) < 1e-9 && Math.abs(k.outside - 2.15) < 1e-9);
  // typing a longer length slides the far wall along
  const longer = E.lengthenWall(els, els[0], 5, true);
  assert.ok(Math.abs(longer.find((e) => e.id === 'h2').a.y - 5) < 1e-6);
  assert.ok(Math.abs(longer.find((e) => e.id === 'v').b.y - 5) < 1e-6);
  // with auto-correct off only that wall changes
  const alone = E.lengthenWall(els, els[0], 5, false);
  assert.equal(alone.find((e) => e.id === 'h2').a.y, 4);
});
