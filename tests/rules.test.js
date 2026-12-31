const test = require('node:test');
const assert = require('node:assert');
const Rules = require('../js/rules.js');
const Advice = require('../js/advice.js');
const { poly, room, thing, door, floor } = require('./scenes/build.js');

const run = (elements, design) => Rules.evaluate([floor(elements)], Advice.clean(design));
const of = (findings, rule) => findings.filter((f) => f.rule === rule);

test('nothing unverified is called a violation or a pass', () => {
  const found = run([room('Bathroom', 0, 0, 2.4, 2), thing('Basin', 0.4, 0.25), door(2.4, 0.5, 2.4, 1.0)]);
  assert.ok(found.some((f) => f.result === 'possible'));
  for (const f of found.filter((x) => x.category === 'unverified')) assert.ok(!['violation', 'passed'].includes(f.result), `${f.rule} ${f.result}`);
  // a verified rule says which article and when it was read; an electrical rule from a guide is never one
  for (const rule of Rules.list()) {
    if (rule.status === 'verified') assert.ok(/^9\.\d+/.test(rule.article) && rule.verifiedOn && /2023 Alberta/.test(rule.edition), rule.id);
    if (/Electrical Code/.test(rule.edition)) assert.strictEqual(rule.status, 'unverified', rule.id);
  }
});

test('every rule carries its record', () => {
  for (const rule of Rules.list()) {
    for (const key of ['id', 'jurisdiction', 'edition', 'article', 'source', 'effective', 'applies', 'exceptions', 'inputs', 'method', 'explanation', 'severity', 'fix', 'status', 'verifiedOn', 'module']) assert.ok(key in rule, `${rule.id} lacks ${key}`);
    assert.strictEqual(typeof rule.has, 'function', rule.id);
  }
});

test('an outlet or a 240 V outlet in the next room does not count', () => {
  const bath = run([room('Bathroom', 0, 0, 2.4, 2), room('Living', 2.4, 0, 4, 4), thing('Basin', 2.1, 1), thing('GFCI outlet', 2.5, 1)]);
  assert.ok(of(bath, 'outlet-basin').some((f) => f.result === 'possible'));
  const cook = run([room('Kitchen', 0, 0, 3, 3), room('Bedroom', 3, 0, 3, 3), thing('Electric range, glass top with back panel', 2.6, 1.5), thing('240V outlet', 3.3, 1.5)]);
  assert.ok(of(cook, 'outlet-240').some((f) => f.result === 'possible'));
  const counter = { id: 'k', layer: 't', type: 'counter', c: { x: 2.65, y: 1.5 }, w: 1.2, h: 0.6, angle: Math.PI / 2 };
  const over = run([room('Kitchen', 0, 0, 3, 3), room('Living', 3, 0, 3, 3), counter, thing('Outlet', 3.1, 1.5, { lift: 1.1 })]);
  assert.ok(of(over, 'outlet-counter').some((f) => f.result === 'possible'));
});

test('a plain outlet near water is a question, not a fault, until it is said to be unprotected', () => {
  const plan = (more) => [room('Bathroom', 0, 0, 2.4, 2), thing('Basin', 0.4, 0.25), thing('Outlet', 1.1, 0.06, more)];
  assert.deepStrictEqual(of(run(plan()), 'outlet-gfci').map((f) => f.result), ['missing']);
  assert.deepStrictEqual(of(run(plan({ gfci: 'no' })), 'outlet-gfci').map((f) => f.result), ['possible']);
  assert.deepStrictEqual(of(run(plan({ gfci: 'yes' })), 'outlet-gfci').map((f) => f.result), ['meets']);
});

test('carbon monoxide: unknown is missing, none is not a fault, fuel makes it an issue', () => {
  const plan = [room('Bedroom', 0, 0, 3, 3)];
  const co = (facts) => of(run(plan, { facts }), 'co-bedroom').map((f) => f.result);
  assert.deepStrictEqual(co(), ['missing']);
  assert.deepStrictEqual(co({ fuel: 'no', garage: 'no' }), ['passed']);
  assert.deepStrictEqual(co({ fuel: 'yes', garage: 'no' }), ['violation']);
  assert.ok(!of(run(plan, { facts: { fuel: 'no' } }), 'co-bedroom').some((f) => ['passed', 'meets'].includes(f.result)));
});

test('each bedroom is named when there is no smoke alarm at all', () => {
  const found = run([room('Bedroom 1', 0, 0, 3, 3), room('Bedroom 2', 3, 0, 3, 3)]);
  assert.strictEqual(of(found, 'smoke-bedroom').length, 2);
});

test('an empty plan says what is not assessed and passes nothing it cannot see', () => {
  const found = run([]);
  assert.ok(found.filter((f) => f.result === 'not-assessed').length >= 8);
  assert.ok(!found.some((f) => ['passed', 'meets'].includes(f.result)));
});

test('a permit from before an edition is left to a professional', () => {
  const found = run([room('Bedroom', 0, 0, 3, 3)], { permitDate: '2023-01-10' });
  assert.ok(of(found, 'outlet-wall').every((f) => f.result === 'professional'));
});

test('a hallway check that is only partial never says it is met', () => {
  const found = run([room('Hall', 0, 0, 4, 1.1), thing('Outlet', 2, 0.06)]);
  assert.deepStrictEqual(of(found, 'outlet-hall').map((f) => f.result), ['not-assessed']);
});

test('open, narrow, concave, basement and island plans run through', () => {
  const floors = [
    floor([room('Rec room', 0, 0, 4, 6)], { id: 'b', name: 'Basement' }),
    floor([room('Great room', 0, 0, 4, 12), room('Dining', 0, 6, 4, 3, { zone: true }), thing('Outlet', 0.06, 1),
      { id: 'i', layer: 't', type: 'furniture', style: 'kisland', c: { x: 2, y: 3 }, w: 1.8, h: 0.9, angle: 0 }]),
    floor([poly('Bedroom', [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]])], { id: 'u', name: 'First floor' }),
  ];
  const found = Rules.evaluate(floors, Advice.clean());
  assert.ok(of(found, 'outlet-island').some((f) => f.floor === 'g' && f.result === 'possible'));
  assert.ok(found.every((f) => !f.text.includes('undefined') && !f.text.includes('NaN')));
});
