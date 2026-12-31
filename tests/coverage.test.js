/* Which switch works which light. */
const test = require('node:test');
const assert = require('node:assert');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const Controls = require('../js/controls.js');
const Design = require('../js/design.js');
const { room, thing, door, floor } = require('./scenes/build.js');

const facts = { fuel: 'no', garage: 'no', suite: 'no' };
const run = (floors, more = {}, prefs = {}) => {
  const design = Advice.clean({ facts, ...more }), opts = { prefs };
  return { design, floors, list: Advice.propose(floors, Rules.evaluate(floors, design, opts), design, { ...opts, systems: ['lighting', 'controls'] }).list };
};
const found = (floors, rule) => Rules.evaluate(floors, Advice.clean({ facts })).filter((f) => f.rule === rule && f.result !== 'passed' && f.result !== 'not-applicable');
const added = (list, module) => list.filter((p) => p.module === module).flatMap((p) => p.ops.filter((o) => o.op === 'add').map((o) => o.element));
const wired = (e) => /light|lamp|pendant|sconce|strip|chandelier/i.test(e.item || '') && !/floor lamp|table lamp/i.test(e.item || '') && !/switch/i.test(e.item || '');
const kitchen = (...more) => [floor([room('Kitchen', 0, 0, 4.2, 3.6), door(1.6, 3.6, 2.5, 3.6), thing('Shaker base cabinet, 100 cm', 0.7, 0.31), thing('Shaker wall cabinet, 110 cm', 0.7, 0.18), thing('Island', 2.1, 1.9, { w: 1.6, h: 0.9 }), ...more], { id: 'g' })];

test('every suggested fixed light is named by a suggested switch, on the economical level too', () => {
  for (const profile of ['budget', 'balanced', 'premium']) {
    const { list } = run(kitchen(), { profile });
    const lights = added(list, 'lighting').filter(wired), named = new Set(added(list, 'controls').flatMap((e) => e.lights || []));
    assert.ok(lights.length >= (profile === 'budget' ? 1 : 3), `${profile}: ${lights.length}`);
    assert.deepStrictEqual(lights.filter((l) => !named.has(l.id)).map((l) => l.item), [], profile);
  }
});

test('a switch that names a light in another room works that one and no other', () => {
  const near = thing('Recessed light', 1, 1), far = thing('Recessed light', 5, 1);
  const sw = thing('Switch', 0.1, 2, { lights: [far.id] });
  const elements = [room('Office', 0, 0, 4, 3), room('Den', 4, 0, 3, 3), near, far, sw];
  const s = Design.survey([floor(elements)], 0);
  const got = Controls.coverage(s.elements, s.rooms);
  assert.deepStrictEqual(got.uncovered.map((e) => e.id), [near.id]);
  assert.deepStrictEqual(got.idle, []);
});

test('a light left off its switch, and a switch with nothing to work, are both said', () => {
  const lit = thing('Recessed light', 1, 1), left = thing('Under-cabinet light', 2, 0.2, { lift: 1.34 });
  const floors = [floor([room('Office', 0, 0, 4, 3), door(1, 3, 2, 3), lit, left, thing('Switch', 0.6, 2.9, { lights: [lit.id] }), room('Den', 4, 0, 3, 3), door(5, 3, 6, 3), thing('Switch', 4.6, 2.9)])];
  assert.strictEqual(found(floors, 'switch-cover').length, 1);
  assert.strictEqual(found(floors, 'switch-idle').length, 1);
});

test('a plug-in lamp needs no wall switch', () => {
  const floors = [floor([room('Office', 0, 0, 4, 3), door(1, 3, 2, 3), thing('Floor lamp', 1, 1), thing('Recessed light', 2, 1), thing('Switch', 0.6, 2.9)])];
  assert.strictEqual(found(floors, 'switch-cover').length, 0);
});

test('outside lights get a switch inside the door beside them', () => {
  const floors = [floor([room('Living room', 0, 0, 6, 5), door(1, 0, 1.9, 0), door(4, 0, 4.9, 0), door(6, 2, 6, 2.9)], { id: 'g' })];
  const { list } = run(floors);
  const outside = added(list, 'lighting').filter((e) => /Sconce/.test(e.item));
  const named = new Set(added(list, 'controls').flatMap((e) => e.lights || []));
  assert.strictEqual(outside.length, 3);
  assert.ok(outside.every((l) => named.has(l.id)));
});

test('standard switches unless something else is chosen, and no dimmer is ever called required', () => {
  for (const profile of ['budget', 'balanced', 'premium']) {
    const { list } = run(kitchen(), { profile });
    assert.ok(added(list, 'controls').every((e) => !/dimmer|smart|sensor/i.test(e.item)), profile);
    for (const p of list.filter((x) => x.module === 'controls')) {
      assert.ok(!p.upgrade || !p.upgrade.chosen, profile);
      assert.doesNotMatch(p.required || '', /dimmer|smart|sensor/i);
    }
  }
});

test('a sensor chosen for a room comes without choosing anything about dimmers', () => {
  const floors = [floor([room('Laundry', 0, 0, 3, 2.4), door(1, 2.4, 1.9, 2.4), thing('Washing machine', 0.5, 0.4)])];
  const { list } = run(floors, {}, { sensorRooms: ['laundry'] });
  assert.ok(added(list, 'controls').some((e) => /occupancy sensor/i.test(e.item)), added(list, 'controls').map((e) => e.item).join());
});

test('a stair with a switch at one end only is reported on the other floor', () => {
  const stairs = () => thing('Straight stairs', 0.6, 2);
  const three = thing('Three-way switch', 0.1, 4.4);
  const two = [floor([room('Hall', 0, 0, 3, 5), door(1, 5, 2, 5), stairs(), three], { id: 'g' }), floor([room('Hall', 0, 0, 3, 5), door(1, 5, 2, 5)], { id: 'u' })];
  const got = found(two, 'switch-landing');
  assert.deepStrictEqual(got.map((f) => f.floor), ['u']);
});
