/* Plumbing, mechanical and network planning. */
const test = require('node:test');
const assert = require('node:assert');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const Services = require('../js/services.js');
const Design = require('../js/design.js');
const { room, thing, door, floor } = require('./scenes/build.js');

const design = () => Advice.clean({ facts: { fuel: 'yes', garage: 'no', suite: 'no' } });
const run = (floors, systems) => Advice.propose(floors, Rules.evaluate(floors, design()), design(), { systems }).list;
const notes = (floors, kind) => Services.report(floors).floors.flatMap((f) => f.notes.filter((n) => n.kind === kind).map((n) => ({ ...n, floor: f.id })));
// how far a point is from a piece's rectangle
const gap = (p, e) => {
  const c = Math.cos(e.angle || 0), s = Math.sin(e.angle || 0), dx = p.x - e.c.x, dy = p.y - e.c.y;
  return Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - e.w / 2), Math.max(0, Math.abs(dy * c - dx * s) - e.h / 2));
};
const cramped = () => {
  const furnace = thing('Furnace', 1, 0.4), shelf = thing('Storage shelving', 1, 1.1);
  return { furnace, shelf, floors: [floor([room('Mechanical room', 0, 0, 3.5, 3), door(2.2, 3, 3.1, 3), furnace, shelf])] };
};

test('equipment with something in front of it is said, and offered a clear place', () => {
  const { floors, furnace, shelf } = cramped();
  assert.strictEqual(notes(floors, 'access').length, 1);
  const got = run(floors, ['services']);
  assert.ok(got.length >= 1);
  for (const p of got) {
    assert.ok(p.own, 'moving equipment is approved on its own');
    const to = { ...furnace, ...p.ops[0].to };
    // the strip in front is clear of the shelving, worked out here
    for (let d = 0.1; d < 0.7; d += 0.1) {
      const q = { x: to.c.x - Math.sin(to.angle) * (to.h / 2 + d), y: to.c.y + Math.cos(to.angle) * (to.h / 2 + d) };
      assert.ok(gap(q, shelf) > 0, `shelving in front at ${q.x}, ${q.y}`);
      assert.ok(q.x >= 0 && q.x <= 3.5 && q.y >= 0 && q.y <= 3, 'a wall in front');
    }
  }
  const bulk = Advice.apply(floors, got, design(), { bulk: true });
  assert.ok(!bulk.ok || bulk.floors[0].elements.find((e) => e.id === furnace.id).c.x === furnace.c.x, 'never moved along with others');
});

test('a fixture with nothing under it is said, and one stacked over another is not', () => {
  const down = [room('Bathroom', 0, 0, 3, 3), thing('Toilet', 0.5, 0.5)];
  const up = [room('Bathroom', 0, 0, 8, 3), thing('Toilet', 0.6, 0.5), thing('Basin', 7, 0.5)];
  const got = notes([floor(down, { id: 'g' }), floor(up, { id: 'u' })], 'stack');
  assert.strictEqual(got.length, 1);
  assert.match(got[0].text, /sink/);
});

test('nothing is sized and missing equipment is said', () => {
  const report = Services.report([floor([room('Bathroom', 0, 0, 3, 3), thing('Toilet', 0.5, 0.5)])]);
  assert.ok(report.house.some((t) => /water heater/i.test(t)));
  assert.ok(report.house.some((t) => /not assessed/i.test(t)));
});

test('networking is offered only when asked for, as optional, and once', () => {
  const floors = [floor([room('Living room', 0, 0, 5, 4), room('Laundry', 5, 0, 2, 2), door(1, 4, 1.9, 4), door(5, 0.5, 5, 1.4), thing('Wall-mounted TV', 2.5, 0.1), thing('Kids study desk with chair', 4.3, 3.2)], { id: 'g' })];
  assert.deepStrictEqual(run(floors, undefined).filter((p) => p.module === 'network'), []);
  const got = run(floors, ['network']);
  const items = got.flatMap((p) => p.ops.map((o) => o.element.style)).sort();
  for (const kind of ['accesspoint', 'datajack', 'doorbell', 'netcabinet', 'tvjack']) assert.ok(items.includes(kind), `${kind} in ${items}`);
  assert.ok(got.every((p) => p.level === 'optional'));
  const done = Advice.apply(floors, got, design(), { bulk: true });
  assert.ok(done.ok, done.reason);
  assert.deepStrictEqual(run(done.floors, ['network']).map((p) => p.title), []);
  assert.ok(Design.schedule(done.floors).some((r) => /Network/.test(r.system)));
});
