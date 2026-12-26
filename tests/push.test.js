const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/edit.js');

const room = (id, x0, y0, x1, y1) => ({ id, layer: 'l', type: 'room', pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });
const area = (r) => Math.abs(r.pts.reduce((s, p, i) => { const q = r.pts[(i + 1) % r.pts.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
const square = (r) => r.pts.every((p, i) => { const q = r.pts[(i + 1) % r.pts.length]; return Math.abs(p.x - q.x) < 1e-6 || Math.abs(p.y - q.y) < 1e-6; });
const push = (els, id, index, dy) => E.pushEdge(els, { id, index }, { x: 0, y: dy }, 1e-4, 1e-4, 0);
const areas = (els) => els.map((r) => Math.round(area(r) * 100) / 100);

test('a long wall takes the smaller rooms along it', () => {
  const out = push([room('hall', 0, 0, 6, 2), room('a', 1, 2, 3, 5), room('b', 3, 2, 5, 5)], 'hall', 2, 1);
  assert.deepStrictEqual(areas(out), [18, 4, 4]);
  assert.ok(out.every(square));
});

test('a short wall pushes a step into the longer room beside it', () => {
  const out = push([room('hall', 0, 0, 6, 2), room('a', 1, 2, 3, 5)], 'a', 0, -0.5);
  assert.deepStrictEqual(areas(out), [11, 7]);
  assert.ok(out.every(square));
});

test('the room next along keeps square walls', () => {
  const edge = { id: 'a', index: 2 };
  const out = E.pushEdge([room('a', 0, 0, 3, 2), room('c', 3, 0, 6, 2)], edge, { x: 0, y: 1 }, 1e-4, 1e-4, 0);
  assert.deepStrictEqual(areas(out), [9, 6]);
  assert.ok(out.every(square));
});

test('a straight wall with a point in it steps rather than slants, and steps back clean', () => {
  const r = room('a', 0, 0, 4, 2);
  r.pts.splice(3, 0, { x: 2, y: 2 });
  const edge = { id: 'a', index: 2 };
  const out = E.pushEdge([r], edge, { x: 0, y: 1 }, 1e-4, 1e-4, 0);
  assert.deepStrictEqual(areas(out), [10]);
  assert.ok(square(out[0]));
  const moved = out[0].pts[edge.now];
  assert.ok(Math.abs(moved.y - 3) < 1e-6 && Math.abs(out[0].pts[(edge.now + 1) % out[0].pts.length].y - 3) < 1e-6);
  const back = push(out, 'a', edge.now, -1);
  assert.deepStrictEqual(areas(back), [8]);
  assert.ok(back[0].pts.every((p, i) => Math.hypot(p.x - back[0].pts[(i + 1) % back[0].pts.length].x, p.y - back[0].pts[(i + 1) % back[0].pts.length].y) > 0.01));
});

test('a corner can be set to 90 degrees', () => {
  const r = room('a', 0, 0, 4, 3);
  r.pts[2] = { x: 4.5, y: 3 };
  const out = E.setCorner([r], 'a', 1, 90);
  assert.ok(Math.abs(E.cornerAngle(out[0], 1) - 90) < 1e-6);
  assert.ok(square(out[0]));
});

test('a crooked room squares up and takes its neighbour with it', () => {
  const Square = require('../js/square.js');
  const a = room('a', 0, 0, 3, 3), b = room('b', 3, 0, 6, 3);
  a.pts[1] = { x: 3.4, y: 0.3 };
  b.pts[0] = { x: 3.4, y: 0.3 };
  const out = Square.floor([a, b], { only: 'a', lean: Math.PI / 6, far: 3 }).elements;
  assert.ok(square(out[0]));
  assert.deepStrictEqual(out[0].pts[1], out[1].pts[0]);
});
