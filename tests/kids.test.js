const test = require('node:test');
const assert = require('node:assert');
const M = require('../js/model.js');
const L = require('../js/library.js');

const make = (name) => L.make(L.ITEMS.find((i) => i.name === name), { x: 0, y: 0 });

test('desks and dining tables come with their chairs pushed in', () => {
  for (const name of ['Desk and chair', 'Kids study desk with chair', 'Dining set for 4', 'Dining set, oak table, six grey chairs', 'Bistro set, round table, two rattan chairs']) {
    const el = make(name);
    assert.ok(M.chaired(el), name);
    assert.strictEqual(M.doorOpen(el), 0, name);
    assert.strictEqual(M.doorOpen({ ...el, open: 100 }), 100, name);
  }
});

test('the versions without chairs have nothing to pull out', () => {
  for (const name of ['Desk, no chair', 'Kids study desk, no chair', 'L-shaped desk, no chair', 'Executive desk, no chairs']) {
    const el = make(name);
    assert.ok(!M.chaired(el), name);
    assert.strictEqual(M.doorSwing(el), null, name);
  }
});

test('chairs can take up part of a round table, or chosen sides of a long one', () => {
  const half = M.roundSeats({ seating: { spread: 180, at: 0 } }, 4).angles;
  assert.strictEqual(half.length, 4);
  assert.ok(half.every((a) => Math.abs(a) < Math.PI / 2), 'all on the top half');
  const moved = M.roundSeats({ seating: { spread: 180, at: 180 } }, 4).angles;
  assert.ok(moved.every((a) => Math.abs(a - Math.PI) < Math.PI / 2), 'moved to the bottom half');
  const table = make('Dining set for 6');
  assert.strictEqual(M.tableSeats({ ...table, seating: { top: 0 } }).count.top, 0);
  assert.strictEqual(M.tableSeats({ ...table, seating: { top: 0 } }).count.bottom, M.tableSeats(table).count.bottom);
});

test('a table and its chairs are sized separately, the overall size following', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  for (const name of ['Dining set for 6', 'Desk and chair', 'Kids study desk with chair', 'Fluted oak table, four curved chairs', 'Kids table and chairs']) {
    const el = make(name), top = M.topSize(el), chair = M.chairSize(el);
    const wider = M.sizeSeating(el, { w: top.w + 0.2 });
    near(M.topSize(wider).w, top.w + 0.2);
    near(M.chairSize(wider), chair);
    const bigger = M.sizeSeating(el, { chair: chair + 0.05 });
    near(M.chairSize(bigger), chair + 0.05);
    near(M.topSize(bigger).w, top.w);
    if (top.d) near(M.topSize(bigger).d, top.d);
  }
});
