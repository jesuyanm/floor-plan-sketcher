const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');
const M = require('../js/model.js');
const C = require('../js/checks.js');

const inches = (m) => m / 0.0254;
const ask = (parts) => C.warnings(parts.map((p, i) => ({ id: `p${i}`, layer: 'l', ...p })), {
  describe: (el) => ({ name: el.item || el.type, group: (L.match(el) || {}).group || '' }), len: (m) => `${Math.round(inches(m))} in`, climb: 2.4, drop: 2.4,
});

test('no ready-made room or kitchen raises a warning of its own', () => {
  for (const set of L.SETS) assert.deepStrictEqual(ask(L.build(set, { x: 0, y: 0 })).map((w) => w.text), [], set.name);
});

test('every piece of a ready-made set can be had on its own', () => {
  for (const set of L.SETS) for (const part of set.parts) {
    const entry = L.ITEMS.find((i) => i.name === part.name);
    assert.ok(entry && L.listed(entry), `${part.name}, in ${set.name}`);
  }
});

test('a door named for a width is that wide, and passes code', () => {
  for (const n of [24, 28, 30, 32, 34, 36]) {
    const door = L.make(L.find(`door ${n}`), { x: 0, y: 0 });
    assert.ok(Math.abs(inches(M.doorSize(door)) - n) < 1e-6, `${n}`);
  }
});

test('an unnamed room with a toilet in it is judged as a bathroom, and a narrow door offers the standard one', () => {
  const room = { type: 'room', label: '', pts: [{ x: 0, y: 0 }, { x: 1.3, y: 0 }, { x: 1.3, y: 2 }, { x: 0, y: 2 }] };
  const toilet = { type: 'toilet', c: { x: 0.45, y: 0.45 }, w: 0.4, h: 0.7, angle: 0, item: 'Toilet' };
  const door = { type: 'door', a: { x: 0.4, y: 2 }, b: { x: 1.01, y: 2 }, side: -1 };
  const [found] = ask([room, toilet, door]).filter((w) => /wide/.test(w.text));
  assert.strictEqual(found.level, 'code');
  assert.match(found.text, /bathroom or closet door/);
  assert.strictEqual(found.fix.inches, 24);
});

test('a bed with one clear stretch beside it is not called blocked', () => {
  const bed = { type: 'bed', c: { x: 2, y: 1 }, w: 1.5, h: 2, angle: -Math.PI / 2, item: 'Double bed' };
  const desk = { type: 'furniture', style: 'desk', c: { x: 2.8, y: 2.3 }, w: 0.6, h: 0.6, angle: 0, item: 'Desk' };
  const room = { type: 'room', label: 'Bedroom', pts: [{ x: 0.8, y: 0 }, { x: 3.2, y: 0 }, { x: 3.2, y: 3 }, { x: 0.8, y: 3 }] };
  assert.ok(!ask([room, bed, desk]).some((w) => /either side/.test(w.text)));
});

test('a 24 in folding closet door passes, and a door too low does not', () => {
  const room = { type: 'room', label: 'Bedroom', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] };
  const door = (more) => ({ id: 'd', type: 'door', a: { x: 1, y: 3 }, b: { x: 1 + 26 * 0.0254, y: 3 }, side: -1, ...more });
  const says = (d) => ask([room, d]).map((w) => w.text).filter((t) => /this door is/i.test(t));
  assert.strictEqual(says(door({ style: 'bifold' })).length, 0);
  assert.strictEqual(says(door({})).length, 1);
  assert.ok(says(door({ style: 'bifold', tall: 1.9 })).some((t) => /high/.test(t)));
});
