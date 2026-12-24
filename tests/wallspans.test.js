const test = require('node:test');
const assert = require('node:assert');
const W = require('../js/walls.js');

const wall = (id, ax, ay, bx, by) => ({ id, type: 'wall', layer: 'l', a: { x: ax, y: ay }, b: { x: bx, y: by }, thick: 0.2 });
const room = { id: 'r', type: 'room', layer: 'l', pts: [{ x: 0, y: 0, t: 0.4 }, { x: 6, y: 0, t: 0.4 }, { x: 6, y: 8, t: 0.4 }, { x: 0, y: 8, t: 0.4 }] };
const lengths = (spans) => spans.map((s) => Math.round(Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) * 1000) / 1000).sort((a, b) => a - b);
const indoors = (spans, els) => spans.map((s) => W.indoors({ x: (s.a.x + s.b.x) / 2 + s.out.x * 0.05, y: (s.a.y + s.b.y) / 2 + s.out.y * 0.05 }, els.filter((e) => e.type === 'room'), W.bodies(els)));

test('a dividing wall reads the same clear size on both faces', () => {
  const els = [room, wall('w', 0, 3, 6, 3)];
  const spans = W.freeSpans(els[1], els);
  assert.deepStrictEqual(lengths(spans), [5.6, 5.6]);
  assert.deepStrictEqual(indoors(spans, els), [true, true]);
});

test('crossing walls are measured in the stretches between each other', () => {
  const els = [room, wall('w', 0, 3, 6, 3), wall('x', 2, 1, 2, 5)];
  assert.deepStrictEqual(lengths(W.freeSpans(els[1], els)), [1.7, 1.7, 3.7, 3.7]);
  assert.deepStrictEqual(lengths(W.freeSpans(els[2], els)), [2, 2, 2, 2]);
});

test('a room wall is split where another wall stands against it', () => {
  const els = [room, wall('w', 0, 3, 6, 3)];
  const blockers = W.bodies(els).filter((b) => b.id === 'w');
  const left = W.faces(room.pts).inner[3]; // from y = 7.8 up to y = 0.2
  const spans = W.clearSpans(left[0], left[1], { x: 1, y: 0 }, blockers).map(([a, b]) => ({ a, b }));
  assert.deepStrictEqual(lengths(spans), [2.7, 4.7]);
});

test('walls drawn either way round: the longer face is always the one outdoors', () => {
  const box = [wall('n', 0, 0, 4, 0), wall('e', 4, 0, 4, 3), wall('s', 0, 3, 4, 3), wall('w', 0, 0, 0, 3)];
  for (const el of box) {
    const spans = W.freeSpans(el, box), inside = indoors(spans, box);
    const [inner] = lengths(spans.filter((s, i) => inside[i])), [outer] = lengths(spans.filter((s, i) => !inside[i]));
    assert.strictEqual(inside.filter(Boolean).length, 1, el.id);
    assert.ok(Math.abs(outer - inner - 0.4) < 1e-6, `${el.id}: ${inner} inside, ${outer} outside`);
  }
});

test('a wall on its own is left to its own sizes', () => {
  const lone = wall('a', 0, 0, 3, 0);
  assert.strictEqual(W.freeSpans(lone, [lone]), null);
});
