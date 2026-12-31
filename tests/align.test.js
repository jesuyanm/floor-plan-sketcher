/* Lights in straight, balanced rows; irregular rooms by their arms; and shade from tall pieces. */
const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/lighting.js');

const grid = (x0, y0, x1, y1) => {
  const out = [];
  for (let y = y0 + 0.1; y < y1; y += 0.2) for (let x = x0 + 0.1; x < x1; x += 0.2) out.push({ x: +x.toFixed(2), y: +y.toFixed(2) });
  return out;
};
const unique = (list) => [...new Set(list.map((v) => v.toFixed(2)))];

test('a plain room gets straight rows, the same distance from both sides', () => {
  const [r] = L.rectangles(grid(0, 0, 4, 6)), got = L.aligned([r], 2, () => true);
  assert.strictEqual(got.length, unique(got.map((p) => p.x)).length * unique(got.map((p) => p.y)).length);
  for (const p of got) assert.ok(got.some((q) => Math.abs(q.x - (4 - p.x)) < 0.02 && Math.abs(q.y - (6 - p.y)) < 0.02), 'mirrored');
});

test('where something stands under a row, the whole row moves and stays straight', () => {
  const [r] = L.rectangles(grid(0, 0, 4, 6));
  const got = L.aligned([r], 2, (p) => !(p.x < 1.15 && p.y < 2));
  assert.strictEqual(unique(got.map((p) => p.x)).length, 2, 'two straight columns, not a ragged one');
});

test('an L-shaped room is taken as its two arms', () => {
  const pts = [...grid(0, 0, 6, 2), ...grid(0, 2, 2, 6)];
  const rects = L.rectangles(pts);
  assert.strictEqual(rects.length, 2);
  for (const p of L.aligned(rects, 2, () => true)) assert.ok(pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.2), 'every fitting is over the floor of the room');
});

test('a tall piece between a fitting and the worktop height takes its direct light', () => {
  const light = { type: 'furniture', item: 'Recessed light', c: { x: 3, y: 0 }, w: 0.2, h: 0.2 };
  const wall = { c: { x: 1.5, y: 0 }, w: 0.4, h: 2, cos: 1, sin: 0, low: 0, high: 2.2, reach: Math.hypot(0.4, 2) / 2 };
  const at = [{ x: 0, y: 0 }];
  assert.ok(L.lux(at, [light], 2.4, 12, [wall]).avg < L.lux(at, [light], 2.4, 12).avg * 0.95);
  // a cupboard hung above the line of sight takes nothing
  assert.strictEqual(L.lux(at, [light], 2.4, 12, [{ ...wall, low: 2.35, high: 2.4 }]).avg, L.lux(at, [light], 2.4, 12).avg);
});
