/* The mechanical room laid out from what the house will have. */
const test = require('node:test');
const assert = require('node:assert');
const Mech = require('../js/mechroom.js');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const S = require('../js/spatial.js');
const { room, thing, door, floor } = require('./scenes/build.js');

const all = { heat: 'furnace', water: 'tank', vent: 'hrv', softener: 'yes', sink: 'yes', sump: 'yes' };
const house = (w = 3.5, h = 3) => [floor([room('Mechanical room', 0, 0, w, h), room('Hall', w, 0, 2, h), door(w, 1, w, 1.91), door(w + 2, 1, w + 2, 1.91)])];
const usual = 0.1397;
const id = (floors) => Mech.find(floors, '', usual).space.room.id;

test('everything asked for stands inside the room, apart, with the panel away from water', () => {
  const floors = house(), got = Mech.layout(floors, { usual, mech: all });
  assert.deepStrictEqual(got.missing, []);
  assert.deepStrictEqual(got.add.map((e) => e.style).sort(), ['drain', 'furnace', 'heater', 'hrv', 'laundrysink', 'panel', 'shutoff', 'softener', 'sump']);
  for (const e of got.add) assert.ok(e.c.x > 0 && e.c.x < 3.5 && e.c.y > 0 && e.c.y < 3, e.item);
  const solid = got.add.filter((e) => e.style !== 'drain');
  for (const a of solid) for (const b of solid) if (a !== b) assert.ok(S.away(a.c, b) > 0.05, `${a.item} is inside ${b.item}`);
  const panel = got.add.find((e) => e.style === 'panel');
  for (const wet of got.add.filter((e) => /^(heater|softener|laundrysink|shutoff|sump)$/.test(e.style))) assert.ok(S.away(panel.c, wet) >= 0.9, wet.item);
  assert.ok(got.routes.some((r) => /exhaust/.test(r.what)) && got.notes.some((n) => /fits through the doors/.test(n)));
});

test('nothing is placed for a question not answered, and it is asked', () => {
  const got = Mech.layout(house(), { usual, mech: { heat: 'unknown' } });
  assert.deepStrictEqual(got.add.map((e) => e.style), ['panel']);
  assert.ok(got.notes.some((n) => /how the house is heated/.test(n)));
});

test('a room too small says what did not fit, and nothing overlaps', () => {
  const got = Mech.layout(house(1.5, 1.5), { usual, mech: all });
  assert.ok(got.missing.length > 0);
  assert.ok(got.notes.some((n) => /No clear wall was left/.test(n)));
});

test('the layout is approved on its own and adds no fault', () => {
  const floors = house(), design = Advice.clean({ mech: all, mechRoom: id(floors) });
  const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design, { usual, systems: ['services'] });
  const card = list.find((p) => p.routes);
  assert.ok(card && card.alone);
  assert.strictEqual(card.module, 'services', 'the panel lists it under its system');
  assert.strictEqual(Advice.apply(floors, [card], design, { bulk: true, evaluate: { usual } }).ok, false);
  const got = Advice.apply(floors, [card], design, { evaluate: { usual } });
  assert.ok(got.ok, `${got.reason} ${JSON.stringify((got.added || []).map((f) => f.text))}`);
  // done once, it is not offered again
  assert.ok(!Advice.propose(got.floors, [], design, { usual, systems: ['services'] }).list.some((p) => p.routes));
});

test('a project that says nothing about equipment is offered no layout', () => {
  const floors = house();
  assert.ok(!Advice.propose(floors, [], Advice.clean({}), { usual }).list.some((p) => p.routes));
});
