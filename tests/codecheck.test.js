const test = require('node:test');
const assert = require('node:assert');
const Rules = require('../js/rules.js');
const Advice = require('../js/advice.js');
const Code = require('../js/codecheck.js');
const { poly, room, thing, door, floor } = require('./scenes/build.js');

const run = (elements, facts, more) => Rules.evaluate([floor(elements, more)], Advice.clean({ facts }));
const two = (ground, upper) => Rules.evaluate([floor(ground), floor(upper, { id: 'u', name: 'Upstairs' })], Advice.clean());
const of = (findings, rule) => findings.filter((f) => f.rule === rule);
const results = (findings, rule) => of(findings, rule).map((f) => f.result);
const window = (ax, ay, bx, by, more) => ({ id: `w${ax}${ay}${bx}`, layer: 't', type: 'window', a: { x: ax, y: ay }, b: { x: bx, y: by }, ...more });
const stair = (more, w = 0.99, h = 4.2) => ({ id: 's', layer: 't', type: 'stairs', c: { x: 0.6, y: 2.2 }, w, h, angle: 0, tall: 2.9, ...more });

test('a bedroom needs a way out: an opening window large enough, or an outside door', () => {
  const bed = (...openings) => run([room('Bedroom', 0, 0, 3, 3), ...openings]);
  assert.deepStrictEqual(results(bed(), 'egress-window'), ['violation']);
  assert.deepStrictEqual(results(bed(window(1, 0, 2.2, 0, { style: 'casement' })), 'egress-window'), ['passed']);
  assert.deepStrictEqual(results(bed(window(1, 0, 2.2, 0, { style: 'picture' })), 'egress-window'), ['violation']);
  assert.deepStrictEqual(results(bed(window(1, 0, 1.35, 0, { style: 'casement' })), 'egress-window'), ['violation']);
  // half of a narrow slider is under 380 mm: to be checked, not condemned
  assert.deepStrictEqual(results(bed(window(1, 0, 1.6, 0, { style: 'sliding' })), 'egress-window'), ['professional']);
  assert.deepStrictEqual(results(bed(door(1, 0, 1.9, 0)), 'egress-window'), ['passed']);
  // a window into another room is not a way out
  const inner = run([room('Bedroom', 0, 0, 3, 3), room('Living', 3, 0, 3, 3), window(3, 1, 3, 2.2, { style: 'casement' })]);
  assert.deepStrictEqual(results(inner, 'egress-window'), ['violation']);
});

test('ceiling height: 2.1 m, with 2.0 m only for an unfinished basement', () => {
  const at = (height, id) => Rules.evaluate(id ? [floor([room('Rec room', 0, 0, 3, 3)], { id, height }), floor([], {})] : [floor([room('Office', 0, 0, 3, 3)], { height })], Advice.clean());
  assert.deepStrictEqual(results(at(2.1), 'ceiling-height'), ['passed']);
  assert.deepStrictEqual(results(at(2.0), 'ceiling-height'), ['violation']);
  assert.ok(results(at(2.05, 'b'), 'ceiling-height').includes('missing'));
  assert.ok(results(at(1.9, 'b'), 'ceiling-height').includes('violation'));
});

test('hallway width is measured between the walls, with the narrow case left to a person', () => {
  const hall = (w) => results(run([room('Hall', 0, 0, w, 4)]), 'hall-width');
  assert.deepStrictEqual(hall(1.1), ['passed']);
  assert.deepStrictEqual(hall(0.92), ['professional']); // about 780 mm between faces
  assert.deepStrictEqual(hall(0.8), ['violation']);
  // the narrow leg of an L counts
  const bent = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 0.7 }, { x: 1.2, y: 0.7 }, { x: 1.2, y: 4 }, { x: 0, y: 4 }];
  assert.ok(Math.abs(Code.narrowest(bent) - 0.7) < 1e-6);
});

test('stairs: rise, run, width, handrail', () => {
  const found = run([stair()]);
  for (const rule of ['stair-rise', 'stair-run', 'stair-width', 'stair-handrail']) assert.deepStrictEqual(results(found, rule), ['passed'], rule);
  assert.deepStrictEqual(results(run([stair({}, 0.99, 3.6)]), 'stair-run'), ['violation']);
  assert.deepStrictEqual(results(run([stair({}, 0.8)]), 'stair-width'), ['violation']);
  // a second, full-width stair between the same floors lets this one be narrow
  assert.deepStrictEqual(results(run([stair({}, 0.8), { ...stair(), id: 's2', c: { x: 3, y: 2.2 } }]), 'stair-width'), ['passed']);
  assert.deepStrictEqual(results(run([stair({ stair: { rail: 'none' } })]), 'stair-handrail'), ['violation']);
  assert.deepStrictEqual(results(run([stair({ stair: { rail: 'none', walls: 'both' } })]), 'stair-handrail'), ['missing']);
});

test('a door at the foot of a flight needs a landing; one swinging away at the top does not', () => {
  // the flight climbs along the longer side, from the low end of y to the high
  const foot = door(0.2, 0.15, 1.0, 0.15);
  assert.strictEqual(of(run([stair(), foot]), 'stair-landing')[0].result, 'violation');
  assert.deepStrictEqual(results(run([stair(), door(0.2, -1.2, 1.0, -1.2)]), 'stair-landing'), ['passed']);
  const top = (side) => of(two([stair()], [door(0.2, 4.4, 1.0, 4.4, { side })]), 'stair-landing').filter((f) => f.floor === 'u').map((f) => f.result);
  assert.deepStrictEqual(top(1), ['passed']); // swings on down the landing side
  assert.deepStrictEqual(top(-1), ['violation']); // swings back over the stair
});

test('an upstairs window with a low sill asks about a guard', () => {
  const low = window(1, 0, 2, 0, { style: 'casement', lift: 0.5 });
  assert.deepStrictEqual(of(two([], [room('Office', 0, 0, 3, 3), low]), 'window-guard').filter((f) => f.floor === 'u').map((f) => f.result), ['missing']);
  assert.ok(!results(run([room('Office', 0, 0, 3, 3), low]), 'window-guard').includes('missing'));
});

test('a garage door may not open into a bedroom', () => {
  const found = run([room('Garage', 0, 0, 3.5, 6), room('Bedroom', 3.5, 0, 3, 3), door(3.5, 1, 3.5, 1.9)]);
  assert.deepStrictEqual(results(found, 'garage-door-bedroom'), ['violation']);
});

test('rooms that need a light: found once any lighting is drawn', () => {
  const bare = run([room('Kitchen', 0, 0, 3, 3)]);
  assert.deepStrictEqual(results(bare, 'light-required'), ['missing']);
  const part = run([room('Kitchen', 0, 0, 3, 3), room('Laundry', 3, 0, 2, 3), thing('Flush mount, brass drum', 1.5, 1.5), thing('Switch', 0.1, 1)]);
  assert.deepStrictEqual(of(part, 'light-required').map((f) => [f.result, /Laundry/.test(f.text)]), [['violation', true]]);
});

test('house-wide notes carry an article, and none of them passes anything', () => {
  const found = run([room('Bedroom', 0, 0, 3, 3)], { fuel: 'yes' });
  for (const id of ['smoke-wiring', 'energy-windows', 'energy-insulation', 'ventilation-fan', 'limiting-distance', 'foundation']) {
    const [f] = of(found, id);
    assert.ok(f && ['missing', 'professional'].includes(f.result), id);
    assert.ok(Rules.get(id).article, id);
  }
  assert.strictEqual(of(found, 'garage-separation').length, 0);
});

test('the printed report keeps verified, unverified, unknown and unchecked apart', () => {
  const found = run([room('Bedroom', 0, 0, 3, 3), room('Bathroom', 3, 0, 2.4, 2), thing('Basin', 3.4, 0.25)]);
  const report = Rules.report(found, () => 'Ground floor');
  const section = (result) => report.sections.find((x) => x.result === result).rows;
  assert.ok(section('violation').length && section('violation').every((x) => x.article));
  assert.ok(section('possible').length && section('possible').every((x) => !x.article));
  assert.ok(report.clean.every((x) => x.article) && !report.clean.some((x) => x.title === 'A way out of each bedroom'));
  assert.ok(report.unchecked.length >= 8);
});
