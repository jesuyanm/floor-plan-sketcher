const test = require('node:test');
const assert = require('node:assert');
const Stairs = require('../js/stairs.js');
const Lib = require('../js/library.js');

const named = (name, more) => ({ ...Lib.make(Lib.ITEMS.find((i) => i.name === name), { x: 0, y: 0 }), id: 's', layer: 't', angle: 0, ...more });
const held = (el) => ({ ...el, ...Stairs.hold(el) });
const mid = (s, i) => ({ x: (s.left.at(i).x + s.right.at(i).x) / 2, y: (s.left.at(i).y + s.right.at(i).y) / 2 });
const TURNING = ['Straight stairs', 'Stairs with a landing', 'L-shaped stairs', 'Winder stairs', 'U-shaped stairs', 'U-shaped winder stairs', 'Three-flight stairs', 'Split T stairs'];

test('new stairs meet the Alberta limits, with every tread alike', () => {
  for (const tall of [2.4, 2.7, 3, 3.3]) for (const name of TURNING) {
    const plan = Stairs.layout(held(named(name, { tall })));
    assert.ok(plan.rise >= Stairs.CODE.riseMin && plan.rise <= Stairs.CODE.rise, `${name} ${tall} rise ${plan.rise}`);
    const deep = plan.steps.filter((s) => s.flight).map((s) => Math.hypot(mid(s, -1).x - mid(s, 0).x, mid(s, -1).y - mid(s, 0).y));
    assert.ok(Math.max(...deep) - Math.min(...deep) < 0.005, `${name} ${tall} treads differ`);
    assert.ok(Math.min(...deep) >= Stairs.CODE.tread && Math.max(...deep) <= Stairs.CODE.treadMax, `${name} ${tall}`);
  }
});

test('a winder stair turns three wedges, no more than 90 degrees', () => {
  for (const name of ['Winder stairs', 'U-shaped winder stairs']) {
    const wedges = Stairs.layout(held(named(name))).steps.filter((s) => !s.flight && !s.landing);
    assert.strictEqual(wedges.length, 3, name);
  }
});

test('a stair outside the code says why', () => {
  assert.deepStrictEqual(Stairs.faults(Stairs.layout(held(named('L-shaped stairs')))), []);
  assert.ok(Stairs.faults(Stairs.layout(named('Straight stairs', { stair: { steps: 9 } }))).length);
  assert.ok(Stairs.faults(Stairs.layout(held(named('Straight stairs', { tall: 4 })))).some((f) => /3\.7 m/.test(f)));
  assert.ok(Stairs.faults(Stairs.layout(held(named('Straight stairs', { stair: { width: 0.8 } })))).some((f) => /860/.test(f)));
});
