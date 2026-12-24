'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Square = require('../js/square.js');

const level = (a, b) => Math.abs(a.y - b.y) < 1e-9;
const upright = (a, b) => Math.abs(a.x - b.x) < 1e-9;

test('a room leaning half a degree is stood square, and stays joined', () => {
  const room = { id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0.03 }, { x: 3.97, y: 5 }, { x: -0.03, y: 4.97 }] };
  const p = Square.floor([room]).elements[0].pts;
  assert.ok(level(p[0], p[1]) && upright(p[1], p[2]) && level(p[2], p[3]) && upright(p[3], p[0]));
});

test('a wall running into another stays against it, and its window goes with it', () => {
  const long = { id: 'l', type: 'wall', a: { x: 0, y: 0 }, b: { x: 0.04, y: 8 } };
  const short = { id: 's', type: 'wall', a: { x: 0.02, y: 4 }, b: { x: 1.2, y: 3.99 } };
  const window = { id: 'w', type: 'window', a: { x: 0.005, y: 1 }, b: { x: 0.015, y: 3 } };
  const out = Square.floor([long, short, window]);
  const [l, s, w] = out.elements;
  assert.ok(upright(l.a, l.b) && level(s.a, s.b) && upright(w.a, w.b));
  assert.ok(Math.abs(s.a.x - l.a.x) < 1e-9, 'still touching');
  assert.ok(Math.abs(w.a.x - l.a.x) < 1e-9);
  assert.strictEqual(out.walls, 2);
});

test('walls meant to run at an angle are left alone, and doing it twice changes nothing', () => {
  const slant = { id: 'a', type: 'wall', a: { x: 0, y: 0 }, b: { x: 3, y: 1 } };
  assert.strictEqual(Square.floor([slant]).elements[0], slant);
  const once = Square.floor([{ id: 'b', type: 'wall', a: { x: 0, y: 2 }, b: { x: 3, y: 2.02 } }]).elements;
  assert.strictEqual(Square.floor(once).walls, 0);
});
