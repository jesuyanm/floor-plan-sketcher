const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');

const cab = (id, x, extra = {}) => ({ id, layer: 'l1', type: 'furniture', style: 'kunit', c: { x, y: 2 }, w: 0.6, h: 0.6, angle: 0, unit: { kind: 'base' }, ...extra });

test('a saved set keeps the pieces, their finishes and how they stand to each other', () => {
  const set = L.ownSet('Sink run', [cab('a', 1, { counter: 'quartz', group: 'g' }), cab('b', 1.6), { id: 'w', type: 'wall', a: { x: 0, y: 0 }, b: { x: 3, y: 0 } }]);
  assert.strictEqual(set.own.length, 2);
  assert.ok(Math.abs(set.w - 1.2) < 1e-9 && Math.abs(set.h - 0.6) < 1e-9);
  assert.ok(!('id' in set.own[0]) && !('group' in set.own[0]) && !('layer' in set.own[0]));
  const placed = L.build(set, { x: 10, y: 10 });
  assert.strictEqual(placed[0].counter, 'quartz');
  assert.ok(Math.abs(placed[1].c.x - placed[0].c.x - 0.6) < 1e-9);
  assert.ok(Math.abs((placed[0].c.x + placed[1].c.x) / 2 - 10) < 1e-9);
});

test('nothing but walls cannot be saved as a set', () => {
  assert.strictEqual(L.ownSet('x', [{ type: 'wall', a: { x: 0, y: 0 }, b: { x: 1, y: 0 } }]), null);
});

test('a saved set survives being stored as text', () => {
  const set = JSON.parse(JSON.stringify(L.ownSet('s', [cab('a', 1)])));
  assert.strictEqual(L.build(set, { x: 0, y: 0 })[0].style, 'kunit');
});

test('a backup file carries your own sets, and an older one without any still opens', () => {
  const Backup = require('../js/backup.js');
  const set = L.ownSet('s', [cab('a', 1)]);
  const plan = { name: 'P', data: JSON.stringify({ elements: [], layers: [] }) };
  assert.strictEqual(Backup.setsIn(JSON.parse(Backup.pack([plan], 0, [set])))[0].name, 's');
  assert.deepStrictEqual(Backup.setsIn(JSON.parse(Backup.pack([plan], 0))), []);
  assert.strictEqual(Backup.unpack(JSON.parse(Backup.pack([plan], 0, [set]))).length, 1);
});
