const test = require('node:test');
const assert = require('node:assert');
const A = require('../js/advice.js');
const D = require('../js/design.js');
const Mesh3D = require('../js/mesh3d.js');
const S = require('../js/spatial.js');
const { HOUSES } = require('./scenes/houses.js');

const facts = { fuel: 'yes', garage: 'no', suite: 'no' };

test('the three levels are compared against the plan as drawn', () => {
  for (const [id, [, make]] of Object.entries(HOUSES)) {
    const floors = make();
    const before = JSON.stringify(floors);
    const [now, budget, balanced, premium] = A.compare(floors, A.clean({ facts }), { usual: 0.114 });
    assert.strictEqual(JSON.stringify(floors), before, `${id}: comparing changes nothing`);
    assert.strictEqual(now.added, 0);
    assert.ok(budget.lighting <= balanced.lighting && balanced.lighting <= premium.lighting, `${id}: more fittings at each level`);
    assert.ok(budget.added <= balanced.added && balanced.added <= premium.added, `${id}: costs more at each level`);
    // safety is the same at every level
    assert.strictEqual(budget.alarms, balanced.alarms, id);
    assert.strictEqual(premium.alarms, balanced.alarms, id);
    assert.strictEqual(budget.faults, premium.faults, id);
    assert.ok(balanced.faults < now.faults, `${id}: fewer likely code problems`);
    assert.strictEqual(balanced.lit, balanced.rooms, `${id}: every room lit at Balanced`);
  }
});

test('measures use your own cost allowances', () => {
  const floors = HOUSES.starter[1]();
  const [, , balanced] = A.compare(floors, A.clean({ facts }), { usual: 0.114 });
  const dear = A.compare(floors, A.clean({ facts }), { usual: 0.114, prefs: { costs: Object.fromEntries(Object.keys(D.COSTS).map((k) => [k, D.COSTS[k] * 2])) } });
  assert.ok(balanced.cost > 0);
  assert.strictEqual(dear[2].cost, balanced.cost * 2);
});

test('the light map says how much light each spot gets and wants', () => {
  const floors = HOUSES.starter[1]();
  const map = D.lightMap(floors, 0, 0.114);
  assert.ok(map.length > 100);
  assert.ok(map.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.lux === 0 && p.want > 0));
});

test('3D lamps follow the lighting setting', () => {
  const room = { id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] };
  const pot = S.make('Recessed light', { x: 2, y: 1.5 });
  const bare = Mesh3D.stack([{ id: 'g', elements: [room] }], { current: 'g', show: 'g', lights: 'hybrid' }).lamps.length;
  const hybrid = Mesh3D.stack([{ id: 'g', elements: [room, pot] }], { current: 'g', show: 'g', lights: 'hybrid' }).lamps.length;
  const actual = Mesh3D.stack([{ id: 'g', elements: [room] }], { current: 'g', show: 'g', lights: 'actual' }).lamps.length;
  const auto = Mesh3D.stack([{ id: 'g', elements: [room, pot] }], { current: 'g', show: 'g', lights: 'auto' }).lamps.length;
  assert.ok(bare > 1, 'an empty room still has light to see by');
  assert.strictEqual(hybrid, 1, 'only the fitting that was drawn');
  assert.strictEqual(actual, 0);
  assert.strictEqual(auto, bare + 1);
});
