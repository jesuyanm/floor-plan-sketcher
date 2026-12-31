const test = require('node:test');
const assert = require('node:assert');
const Space = require('../js/space.js');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const G = require('../js/geometry.js');
const { room, thing, door, floor } = require('./scenes/build.js');

const usual = 0.1397;
const space = (floors) => Advice.propose(floors, Rules.evaluate(floors, Advice.clean(), { usual }), Advice.clean(), { usual }).list.filter((p) => p.module === 'space');
const approve = (floors, p) => Advice.apply(floors, [p], Advice.clean(), { evaluate: { usual } });

test('a bedroom with nowhere for clothes is offered a wardrobe that fits and passes', () => {
  const floors = [floor([room('Bedroom', 0, 0, 3.6, 3.4), door(2.6, 3.4, 3.4, 3.4)])];
  const add = space(floors).find((p) => p.key.startsWith('space:wardrobe'));
  assert.ok(add);
  const got = approve(floors, add);
  assert.ok(got.ok, `${got.reason} ${JSON.stringify((got.added || []).map((f) => `${f.rule}: ${f.text}`))}`);
  assert.strictEqual(got.floors[0].elements.length, floors[0].elements.length + 1);
  // and once it is there, none is offered
  assert.ok(!space(got.floors).some((p) => p.key.startsWith('space:wardrobe')));
});

test('furniture in the way of a door is offered another spot, moved only when asked', () => {
  const dresser = thing('Wardrobe', 2.6, 0.55);
  const elements = [room('Bedroom', 0, 0, 3.6, 3.4), door(2.2, 0, 3.0, 0), dresser];
  const floors = [floor(elements)];
  const moves = space(floors).filter((p) => p.key.startsWith('space:move'));
  assert.ok(moves.length >= 1 && moves.every((p) => p.own));
  const bulk = Advice.apply(floors, moves.slice(0, 1), Advice.clean(), { bulk: true, evaluate: { usual } });
  assert.ok(!bulk.ok); // never with “accept all”
  const got = approve(floors, moves[0]);
  assert.ok(got.ok, `${got.reason} ${JSON.stringify((got.added || []).map((f) => `${f.rule}: ${f.text}`))}`);
  const moved = got.floors[0].elements.find((e) => e.id === dresser.id);
  assert.ok(G.dist(moved.c, dresser.c) > 0.1);
  assert.deepStrictEqual(floors[0].elements.find((e) => e.id === dresser.id).c, dresser.c);
  if (moves.length > 1) assert.ok(moves[0].conflicts.includes(moves[1].key)); // one or the other
});

test('a pinched room next to a roomy one is offered a wall move, which changes the building', () => {
  const floors = [floor([room('Bathroom', 0, 0, 1.35, 3), room('Living room', 1.35, 0, 6.5, 3)])];
  const wall = space(floors).find((p) => p.key.startsWith('space:wall'));
  assert.ok(wall && wall.arch);
  const got = approve(floors, wall);
  assert.ok(got.ok, `${got.reason} ${JSON.stringify((got.added || []).map((f) => `${f.rule}: ${f.text}`))}`);
  const [bath, living] = got.floors[0].elements;
  assert.ok(bath.pts[1].x > 1.55 && Math.abs(living.pts[0].x - bath.pts[1].x) < 1e-9); // one wall, moved whole
  assert.strictEqual(living.pts[1].x, 7.85); // the outside wall stays put
});

test('the report says where the area goes and what is pinched', () => {
  const [first] = Space.report([floor([room('Hall', 0, 0, 1.2, 4), room('Bedroom', 1.2, 0, 2.4, 4)])], usual);
  assert.ok(first.share > 0.2);
  assert.ok(first.notes.some((n) => /Halls and stairs/.test(n)));
  assert.ok(first.notes.some((n) => /comfortable/.test(n)));
});
