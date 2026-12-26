const test = require('node:test');
const assert = require('node:assert');
const Checks = require('../js/checks.js');
const Mesh3D = require('../js/mesh3d.js');
const L = require('../js/library.js');

const len = (m) => `${m.toFixed(2)} m`;
const describe = (el) => ({ name: el.item || el.type, group: (L.match(el) || {}).group || '' });
const warnings = (elements, electric) => Checks.warnings(elements, { len, describe, electric }).map((w) => w.text);

let n = 0;
const room = (label, w, h) => ({ id: `r${n += 1}`, layer: 't', type: 'room', label, a: { x: 0, y: 0 }, b: { x: w, y: h }, pts: [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }] });
const thing = (name, x, y, more) => ({ id: `e${n += 1}`, layer: 't', ...L.make(L.ITEMS.find((i) => i.name === name), { x, y }), c: { x, y }, ...more });
const has = (list, words) => list.some((t) => words.test(t));

test('nothing electrical is checked until there is something electrical, or it is asked for', () => {
  const plan = [room('Bedroom', 3, 3)];
  assert.ok(!has(warnings(plan), /outlet|alarm/));
  assert.ok(has(warnings(plan, true), /smoke alarm/i));
  assert.ok(!has(warnings([...plan, thing('Outlet', 0.1, 1.5)], false), /outlet|alarm/));
});

test('a long wall with no outlet near it is found, and outlets all round settle it', () => {
  const plan = [room('Living', 6, 4)];
  assert.ok(has(warnings([...plan, thing('Outlet', 0.05, 2)]), /from an outlet|no outlet/));
  const round = [[1.5, 0.05], [4.5, 0.05], [5.95, 2], [4.5, 3.95], [1.5, 3.95], [0.05, 2]].map(([x, y]) => thing('Outlet', x, y));
  assert.ok(!has(warnings([...plan, ...round]), /from an outlet|no outlet/));
});

test('an ordinary outlet near a sink is flagged and a GFCI one is not', () => {
  const plan = [room('Bathroom', 2.4, 2), thing('Basin', 0.4, 0.25)];
  assert.ok(has(warnings([...plan, thing('Outlet', 1.1, 0.05)]), /GFCI protected/));
  const good = warnings([...plan, thing('GFCI outlet', 1.1, 0.05)]);
  assert.ok(!has(good, /GFCI/), good.join('\n'));
});

test('a bedroom wants its alarms, and a combination one answers both', () => {
  const plan = [room('Bedroom', 3, 3)];
  const bare = warnings(plan, true);
  assert.ok(has(bare, /smoke alarm/) && has(bare, /carbon monoxide/));
  const done = warnings([...plan, thing('Smoke and CO alarm, combination', 1.5, 1.5)]);
  assert.ok(!has(done, /smoke alarm|carbon monoxide/));
});

test('a breaker panel may not go in a bathroom', () => {
  assert.ok(has(warnings([room('Bathroom', 2.4, 2), thing('Electrical panel', 1, 0.06)]), /breaker panel cannot/));
});

test('the new pieces build, and the panel opens on its breakers', () => {
  const build = (name, more) => JSON.stringify(Mesh3D.build([thing(name, 0, 0, more)], { height: 2.74 }));
  for (const name of ['Electrical panel', 'Wi-Fi router', 'Network cabinet, internet hub', 'Wi-Fi access point, ceiling', 'Smoke and CO alarm, combination']) {
    assert.ok(!build(name).includes('null,null'), name);
  }
  assert.ok(build('Electrical panel', { open: 100 }).length > build('Electrical panel').length * 2);
});
