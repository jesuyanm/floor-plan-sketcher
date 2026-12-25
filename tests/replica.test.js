const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');
const R = require('../js/replica.js');
const M = require('../js/model.js');

const sets = L.ITEMS.filter((i) => i.look);
const made = (entry) => L.make(entry, { x: 0, y: 0 });

test('each copied dining set keeps its places when its chairs are pulled right out', () => {
  assert.strictEqual(sets.length, Object.keys(R.LOOKS).length);
  for (const entry of sets) {
    const el = made(entry), look = R.LOOKS[el.look];
    for (const p of R.places({ ...el, open: 100 })) {
      const across = p.side === 'left' || p.side === 'right';
      assert.ok(Math.abs(Math.abs(across ? p.x : p.y) - look.out[across ? 0 : 1]) < 0.02, `${entry.name} ${p.side}`);
    }
  }
});

test('its chairs start pushed in, can be left off or rearranged, and sized apart from the table', () => {
  for (const entry of sets) {
    const el = made(entry), pushed = R.places(el), pulled = R.places({ ...el, open: 100 });
    pushed.forEach((p, i) => assert.ok(Math.hypot(p.x, p.y) < Math.hypot(pulled[i].x, pulled[i].y), entry.name));
    assert.strictEqual(R.places({ ...el, noChairs: true }).length, 0);
    const top = M.topSize(el), wider = M.sizeSeating(el, { chair: M.chairSize(el) * 1.1 });
    const after = M.topSize(wider);
    assert.ok(Math.abs(after.w - top.w) < 0.01, `${entry.name} keeps its tabletop`);
    assert.ok(wider.w > el.w, `${entry.name} grows`);
  }
  const oak = made(sets.find((i) => i.look === 'oak6'));
  assert.strictEqual(R.places({ ...oak, seating: { top: 1, left: 0 } }).length, 4);
});
