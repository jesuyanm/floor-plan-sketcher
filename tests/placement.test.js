/* Where alarms may go, and what counts as covering a bedroom. */
const test = require('node:test');
const assert = require('node:assert');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const Alarms = require('../js/alarms.js');
const Spatial = require('../js/spatial.js');
const Design = require('../js/design.js');
const { room, thing, door, floor } = require('./scenes/build.js');

const run = (floors, facts) => {
  const design = Advice.clean({ facts: { suite: 'no', ...facts } });
  return { design, floors, list: Advice.propose(floors, Rules.evaluate(floors, design), design, { systems: ['alarms'] }).list };
};
const added = (list) => list.flatMap((p) => p.ops.filter((o) => o.op === 'add').map((o) => o.element));
const found = (floors, rule, facts) => Rules.evaluate(floors, Advice.clean({ facts })).filter((f) => f.rule === rule && ['violation', 'possible', 'recommendation', 'missing'].includes(f.result));

test('no alarm is put anywhere when every place is taken up', () => {
  // the whole ceiling of this bedroom is over full-height cupboards
  const floors = [floor([room('Bedroom', 0, 0, 2, 1.2), door(0.5, 1.2, 1.3, 1.2), thing('Pantry cabinet', 1, 0.6, { w: 2, h: 1.2 })])];
  const { list } = run(floors, { fuel: 'no', garage: 'no' });
  assert.deepStrictEqual(added(list), []);
});

test('an alarm drawn over a pantry is offered a clear place, approved on its own', () => {
  const alarm = thing('Smoke detector', 0.5, 0.35, { lift: 2.65 }), unit = thing('Pantry cabinet', 0.5, 0.35);
  const floors = [floor([room('Bedroom', 0, 0, 4, 3), door(1, 3, 1.9, 3), unit, alarm])];
  const { list, design } = run(floors, { fuel: 'no', garage: 'no' });
  const fix = list.find((p) => p.key.startsWith('alarms:fix:'));
  assert.ok(fix && fix.own);
  const to = fix.ops[0].to.c;
  assert.ok(Math.abs(to.x - unit.c.x) > unit.w / 2 + 0.1 || Math.abs(to.y - unit.c.y) > unit.h / 2 + 0.1);
  assert.strictEqual(found(floors, 'alarm-place', { fuel: 'no', garage: 'no' }).length, 1);
  assert.ok(Advice.apply(floors, [fix], design).ok);
});

test('a garage joined to the house calls for CO alarms, and one standing apart does not', () => {
  const house = [room('Bedroom', 0, 0, 4, 3), door(1, 3, 1.9, 3), room('Hall', 0, 3, 4, 1.5)];
  const attached = [floor([...house, room('Garage', 4, 0, 4, 6)])], apart = [floor([...house, room('Garage', 12, 0, 4, 6)])];
  const co = (floors) => added(run(floors, { fuel: 'no', garage: 'unknown' }).list).filter((e) => e.style === 'codetector');
  assert.ok(co(attached).length > 0);
  assert.strictEqual(co(apart).length, 0);
  const s = Design.survey(apart, 0), garage = s.rooms.find((r) => /garage/i.test(r.name));
  assert.strictEqual(Spatial.attachedGarage(garage, s.rooms), false);
});

test('a CO alarm on the other side of a wall does not count, however near it is', () => {
  // the office shares a wall with the bedroom; the bedroom's door is on the far side, into the hall
  const elements = [room('Bedroom', 0, 0, 3, 3), door(0.3, 3, 1.1, 3), room('Hall', 0, 3, 3, 1.4), room('Office', 3, 0, 3, 3)];
  const through = thing('Smoke and CO alarm, combination', 3.3, 2.9, { lift: 2.65 });
  const facts = { fuel: 'yes', garage: 'no' };
  assert.strictEqual(found([floor([...elements, through])], 'co-bedroom', facts).length, 1);
  assert.ok(added(run([floor([...elements, through])], facts).list).some((e) => Alarms.isCo(e)));
  const outside = thing('Smoke and CO alarm, combination', 0.8, 3.6, { lift: 2.65 });
  assert.strictEqual(found([floor([...elements, outside])], 'co-bedroom', facts).length, 0);
});

test('an outlet drawn behind a wardrobe is offered open wall, and none is suggested behind one', () => {
  const wardrobe = thing('Wardrobe', 2, 0.3), hidden = thing('Outlet', 2, 0.1);
  const floors = [floor([room('Bedroom', 0, 0, 4, 3), door(1, 3, 1.9, 3), wardrobe, hidden])];
  const design = Advice.clean({ facts: { fuel: 'no', garage: 'no', suite: 'no' } });
  const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design, { systems: ['outlets'] });
  const behind = (p) => Math.abs(p.x - wardrobe.c.x) < wardrobe.w / 2 && p.y < wardrobe.h;
  for (const e of added(list)) assert.ok(!behind(e.c), `${e.item} at ${e.c.x}, ${e.c.y}`);
  const fix = list.find((p) => p.key.startsWith('outlets:fix:'));
  assert.ok(fix && fix.own);
  assert.ok(!behind(fix.ops[0].to.c));
});

test('convenience outlets are offered apart, as optional, never as a code item', () => {
  const floors = [floor([room('Bedroom', 0, 0, 4.5, 4), door(1, 4, 1.9, 4), thing('Queen bed', 2.25, 1.1), thing('Kids study desk with chair', 4, 3.2)])];
  const design = Advice.clean({ facts: { fuel: 'no', garage: 'no', suite: 'no' } });
  const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design, { systems: ['outlets'] });
  const extra = list.find((p) => p.key.startsWith('outlets:extra:'));
  assert.ok(extra, list.map((p) => p.key).join());
  assert.strictEqual(extra.level, 'optional');
});

test('one piece of a suggestion can be left out or swapped, and taken back', () => {
  const floors = [floor([room('Living room', 0, 0, 5, 4), door(1, 4, 1.9, 4)])];
  const design = Advice.clean({ profile: 'premium', facts: { fuel: 'no', garage: 'no', suite: 'no' } });
  const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design, { systems: ['lighting'] });
  const p = list.find((x) => x.module === 'lighting' && x.room), first = p.ops[0].element, total = p.ops.length;
  assert.ok(total > 1);
  Advice.choose(p, first.id, { skip: true });
  assert.strictEqual(p.ops.length, total - 1);
  Advice.choose(p, first.id, { skip: false });
  assert.strictEqual(p.ops.length, total);
  const other = Advice.swapsFor(first.item).find((n) => n !== first.item);
  Advice.choose(p, first.id, { use: other });
  assert.strictEqual(p.ops[0].element.item, other);
  assert.strictEqual(p.ops[0].element.id, first.id);
  const done = Advice.apply(floors, [p], design);
  assert.ok(done.ok, `${done.reason} ${(done.added || []).map((f) => f.text).join(" ")}`);
});

test('a mirror hung over a vanity does not cost the basin its outlet', () => {
  const floors = [floor([room('Bathroom', 0, 0, 2.6, 2), door(1.6, 2, 2.4, 2), thing('Basin', 1, 0.3), thing('Wall mirror', 1, 0.03, { w: 1.4, lift: 1 })])];
  const design = Advice.clean({ facts: { fuel: 'no', garage: 'no', suite: 'no' } });
  const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design, { systems: ['outlets'] });
  assert.ok(added(list).some((e) => /GFCI/.test(e.item)), added(list).map((e) => e.item).join());
});

test('a rule with anything it rests on unanswered never reads as passed', () => {
  const floors = [floor([room('Bedroom', 0, 0, 4, 3), door(1, 3, 1.9, 3), thing('Smoke and CO alarm, combination', 2, 1.5, { lift: 2.65 })])];
  for (const facts of [{ fuel: 'yes' }, { garage: 'no' }, {}]) {
    const got = Rules.evaluate(floors, Advice.clean({ facts }));
    for (const rule of Rules.pack.RULES.filter((r) => r.inputs.some((k) => !facts[k] && ['fuel', 'garage', 'suite'].includes(k)))) {
      assert.deepStrictEqual(got.filter((f) => f.rule === rule.id && ['passed', 'meets'].includes(f.result)).map((f) => f.rule), [], JSON.stringify(facts));
    }
  }
});

test('an open-plan, L-shaped room gets every fitting inside it', () => {
  const l = { ...room('Kitchen and living', 0, 0, 1, 1), pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 6 }, { x: 0, y: 6 }] };
  const floors = [floor([l, door(0.5, 6, 1.4, 6), thing('Shaker base cabinet, 100 cm', 1, 0.31), thing('Three-seat sofa', 1.5, 4.5)])];
  const design = Advice.clean({ facts: { fuel: 'no', garage: 'no', suite: 'no' } });
  const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design, { systems: ['lighting'] });
  const got = list.filter((p) => p.room).flatMap((p) => p.ops.filter((o) => o.op === 'add').map((o) => o.element));
  assert.ok(got.length > 0);
  for (const e of got) assert.ok(!(e.c.x > 3 && e.c.y > 3), `${e.item} outside at ${e.c.x}, ${e.c.y}`);
});
