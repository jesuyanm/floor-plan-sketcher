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
