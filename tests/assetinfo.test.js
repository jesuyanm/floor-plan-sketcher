const test = require('node:test'), assert = require('node:assert');
const A = require('../js/assetinfo.js');
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} is not ${b}`);
const cab = (unit, more) => ({ type: 'furniture', style: 'kunit', w: 0.9, h: 0.6, unit, ...more });

test('a cabinet holds less than its outline and its two doors swing half its width', () => {
  const got = A.of(cab({ kind: 'base', front: 'doors' }));
  near(got.usable.w, 0.9 - 0.036);
  assert.ok(got.usable.h > 0.7 && got.usable.h < 0.75 && got.usable.d < 0.6);
  assert.deepStrictEqual(got.moves.map((m) => [m.kind, m.depth, m.hinge]), [['door', 0.45, 'left'], ['door', 0.45, 'right']]);
});

test('the front chosen decides what moves', () => {
  assert.strictEqual(A.of(cab({ kind: 'base', front: 'drawers' })).moves[0].kind, 'drawer');
  assert.strictEqual(A.of(cab({ kind: 'base', front: 'open' })).moves.length, 0);
  assert.strictEqual(A.of(cab({ kind: 'wall', front: 'doors' }, { tall: 0.76 })).clear.length, 0);
});

test('a bed says its mattress and the room to get in; a plain piece says only its outline', () => {
  const bed = A.of({ type: 'bed', w: 1.524, h: 2.032 });
  assert.deepStrictEqual(bed.sleep, { w: 1.524, d: 2.032 });
  assert.strictEqual(bed.clear.length, 3);
  assert.deepStrictEqual(A.of({ type: 'furniture', style: 'vase', w: 0.2, h: 0.2 }), { footprint: { w: 0.2, d: 0.2 }, usable: null, sleep: null, moves: [], clear: [] });
});

test('a closet unit swings doors only where they were asked for', () => {
  const unit = (more) => ({ type: 'furniture', style: 'closetlit', w: 0.9144, h: 0.6, unit: { kind: 'hang', ...more } });
  assert.strictEqual(A.of(unit()).moves.length, 0);
  assert.strictEqual(A.of(unit({ doors: 'yes' })).moves.length, 2);
  assert.ok(A.of(unit()).usable.h > 2.3);
});
