/* Whether suggested fittings can really be built. Footprints and heights are worked out here again, from the
   sizes of the made-up pieces, so these do not take the app's own checks at their word. */
const test = require('node:test');
const assert = require('node:assert');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const Fit = require('../js/fit.js');
const Lighting = require('../js/lighting.js');
const { room, thing, door, floor } = require('./scenes/build.js');

const facts = { fuel: 'yes', garage: 'no', suite: 'no' };
const run = (floors, more = {}) => {
  const design = Advice.clean({ facts, ...more }), found = Rules.evaluate(floors, design);
  return { design, floors, list: Advice.propose(floors, found, design, { systems: ['lighting'] }).list };
};
const lightsAdded = (list) => list.filter((p) => p.module === 'lighting').flatMap((p) => p.ops.filter((o) => o.op === 'add').map((o) => o.element));
const fixes = (list) => list.filter((p) => p.key.startsWith('lighting:fix:'));
// how far a point is from a piece's rectangle on the plan
const gap = (p, e) => {
  const c = Math.cos(e.angle || 0), s = Math.sin(e.angle || 0), dx = p.x - e.c.x, dy = p.y - e.c.y;
  return Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - e.w / 2), Math.max(0, Math.abs(dy * c - dx * s) - e.h / 2));
};
const CEILING = /^(Recessed|Flush|Pendant|Chandelier|Island|Fluorescent)/;
const ceilingAdds = (list) => lightsAdded(list).filter((e) => CEILING.test(e.item));
const strips = (list) => lightsAdded(list).filter((e) => /under-cabinet/i.test(e.item));
const kitchen = (...items) => [floor([room('Kitchen', 0, 0, 4.2, 3.6), door(1.6, 3.6, 2.5, 3.6), ...items])];

test('no ceiling fitting is put in or over full-height cabinets drawn without a height', () => {
  const tall = [thing('Pantry cabinet', 0.7, 0.35), thing('Shaker tall cabinet, 60 cm', 1.4, 0.35), thing('Tall pantry cabinet, four doors', 3.2, 0.4), thing('Larder wall, full-height pantry cabinets', 3.8, 2.0, { angle: Math.PI / 2 })];
  assert.ok(tall.every((e) => !e.tall), 'the point is that no height is typed');
  for (const profile of ['budget', 'balanced', 'premium']) {
    const got = ceilingAdds(run(kitchen(...tall), { profile }).list);
    assert.ok(got.length > 0, profile);
    for (const light of got) for (const unit of tall) assert.ok(gap(light.c, unit) >= 0.15, `${profile}: ${light.item} over ${unit.item}`);
  }
});

test('under-cabinet strips go where there is a cabinet and a worktop, at that cabinet\'s own height', () => {
  const low = thing('Shaker wall cabinet, 110 cm', 0.7, 0.18), high = thing('Shaker wall cabinet, 110 cm', 2.2, 0.18, { lift: 1.52 });
  const bare = thing('Shaker wall cabinet, 70 cm', 3.9, 1.8, { angle: Math.PI / 2 }), overFridge = thing('Shaker wall cabinet, 70 cm', 0.4, 3.2, { lift: 1.85 });
  const floors = kitchen(thing('Shaker base cabinet, 100 cm', 0.7, 0.31), thing('Shaker base cabinet, 100 cm', 2.2, 0.31), low, high, bare, overFridge, thing('Fridge', 0.4, 3.2));
  const got = strips(run(floors).list);
  assert.strictEqual(got.length, 2, got.map((e) => `${e.c.x},${e.c.y}`).join(' '));
  const at = (cab) => got.find((e) => gap(e.c, cab) < 0.05);
  assert.ok(at(low) && at(high));
  assert.ok(Math.abs(at(low).lift - (1.3716 - 0.03)) < 0.02, `${at(low).lift}`);
  assert.ok(Math.abs(at(high).lift - (1.52 - 0.03)) < 0.02, `${at(high).lift}`);
  assert.strictEqual(strips(run(floors, { profile: 'budget' }).list).length, 0, 'none on the economical level');
});

test('an upper cabinet with nothing under it gets no strip', () => {
  assert.strictEqual(strips(run(kitchen(thing('Shaker wall cabinet, 110 cm', 2.1, 0.18))).list).length, 0);
});

test('pendants over an island do not count as the kitchen\'s general light', () => {
  const island = thing('Island', 2.1, 1.9, { w: 2.0, h: 0.9 });
  const hung = [1.4, 2.1, 2.8].map((x) => thing('Pendant, opal globe', x, 1.9, { lift: 1.65, light: { lumens: 3000, group: 'general' } }));
  const got = ceilingAdds(run(kitchen(island, ...hung)).list);
  assert.ok(got.filter((e) => /Recessed|Flush/.test(e.item)).length >= 2, `bright pendants, yet ${got.length} added`);
});

test('a light drawn inside a pantry is moved out, a doubled one removed, and a good one left alone', () => {
  const pantry = thing('Pantry cabinet', 0.5, 0.35), good = thing('Recessed light', 2.6, 1.8, { lift: 2.68 });
  const inside = thing('Recessed light', 0.5, 0.35, { lift: 2.68 }), twice = thing('Recessed light', 2.62, 1.82, { lift: 2.68 });
  const { list, floors, design } = run(kitchen(pantry, good, inside, twice));
  const got = fixes(list);
  assert.deepStrictEqual(got.map((p) => p.ops[0].id).sort(), [inside.id, twice.id].sort());
  const move = got.find((p) => p.ops[0].id === inside.id).ops[0];
  assert.strictEqual(move.op, 'move');
  assert.ok(gap(move.to.c, pantry) >= 0.15);
  assert.strictEqual(got.find((p) => p.ops[0].id === twice.id).ops[0].op, 'remove');
  // changing what was drawn is never part of accepting everything
  const done = Advice.apply(floors, list, design, { bulk: true });
  assert.ok(done.ok, done.reason);
  for (const e of [inside, twice, good]) assert.deepStrictEqual(done.floors[0].elements.find((x) => x.id === e.id).c, e.c);
  // and approving one carries only that one out
  const one = Advice.apply(floors, [got.find((p) => p.ops[0].id === inside.id)], design);
  assert.ok(one.ok, one.reason);
  assert.strictEqual(one.floors[0].elements.length, floors[0].elements.length);
});

test('a strip light with no cabinet above it is not left in the plan unremarked', () => {
  const got = fixes(run(kitchen(thing('Under-cabinet light', 2, 2, { lift: 1.35 }))).list);
  assert.strictEqual(got.length, 1);
  assert.strictEqual(got[0].ops[0].op, 'remove');
});

test('a piece of unknown height is reported, not taken to be out of the way', () => {
  const unit = thing('Pantry cabinet', 1, 1, { style: 'appliance', item: 'Some imported unit' });
  const spot = Fit.ceilingSpot({ x: 1, y: 1 }, { elements: [unit], ceiling: 2.7 });
  assert.strictEqual(spot.unsure.length, 1);
  assert.match(spot.unsure[0].why, /not known/);
});

test('a pitched ceiling is flagged for checking on site', () => {
  const floors = kitchen();
  floors[0].elements[0].ceiling = 'gable';
  const p = run(floors).list.find((x) => x.module === 'lighting');
  assert.ok(p.assumptions.some((a) => /pitched/.test(a)), p.assumptions.join(' '));
});

test('every outside door gets a light, however many there are', () => {
  const floors = [floor([room('Living room', 0, 0, 6, 5), door(1, 0, 1.9, 0), door(4, 0, 4.9, 0), door(6, 2, 6, 2.9), door(2, 5, 2.9, 5)], { id: 'g' })];
  assert.strictEqual(lightsAdded(run(floors).list).filter((e) => /Sconce/.test(e.item)).length, 4);
});

test('asking again after accepting adds no second set of lights', () => {
  const floors = kitchen(thing('Shaker base cabinet, 100 cm', 0.7, 0.31), thing('Shaker wall cabinet, 110 cm', 0.7, 0.18), thing('Island', 2.1, 1.9, { w: 1.6, h: 0.9 }), thing('Pantry cabinet', 3.6, 0.35));
  const first = run(floors), done = Advice.apply(floors, first.list, first.design, { bulk: true });
  assert.ok(done.ok, done.reason);
  assert.deepStrictEqual(lightsAdded(run(done.floors).list).map((e) => e.item), []);
  assert.deepStrictEqual(fixes(run(done.floors).list).map((p) => p.title), []);
});

test('the pieces that light a room are told apart from the ones that only light a worktop', () => {
  const island = thing('Island', 2, 2), over = thing('Pendant, opal globe', 2, 2), away = thing('Pendant, opal globe', 0.5, 0.5);
  assert.deepStrictEqual(Lighting.ambient([over, away], [island, over, away]).map((e) => e.id), [away.id]);
});

test('new fittings stand well off full-height units where the room allows', () => {
  const unit = thing('Larder wall, full-height pantry cabinets', 4.0, 1.8, { angle: Math.PI / 2 });
  const got = ceilingAdds(run(kitchen(unit)).list);
  assert.ok(got.length > 0);
  for (const light of got) assert.ok(gap(light.c, unit) >= 0.35, `${gap(light.c, unit)}`);
});
