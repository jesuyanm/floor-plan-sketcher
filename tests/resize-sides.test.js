const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/edit.js');

const box = (angle = 0) => ({ type: 'furniture', c: { x: 5, y: 5 }, w: 2, h: 1, angle, round: false });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test('dragging the right edge changes only the width and keeps the left edge', () => {
  const out = E.resizeSides(box(), { x: 7.5, y: 5 }, 1, 0, 0.05);
  close(out.w, 3.5); close(out.h, 1); close(out.c.x - out.w / 2, 4); close(out.c.y, 5);
});

test('dragging the top edge up keeps the bottom edge', () => {
  const out = E.resizeSides(box(), { x: 5, y: 3 }, 0, -1, 0.05);
  close(out.h, 2.5); close(out.c.y + out.h / 2, 5.5); close(out.w, 2);
});

test('a turned box is resized along its own sides', () => {
  const el = box(Math.PI / 2); // its width now runs down the page
  const out = E.resizeSides(el, { x: 5, y: 8 }, 1, 0, 0.05);
  close(out.w, 4); close(out.c.y - out.w / 2, 4);
});

test('a round item stays round when one side is dragged', () => {
  const el = { ...box(), w: 1, h: 1, round: true };
  const out = E.resizeSides(el, { x: 6.5, y: 5 }, 1, 0, 0.05);
  close(out.w, out.h);
});
