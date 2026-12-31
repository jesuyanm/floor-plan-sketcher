const test = require('node:test');
const assert = require('node:assert');
const Rules = require('../js/rules.js');
const Advice = require('../js/advice.js');

const room = { id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }], name: 'Bedroom', use: 'bedroom' };
const floors = [{ id: 'f', name: 'Ground', height: 2.4, elements: [room] }];
const run = (jurisdiction) => Rules.evaluate(floors, Advice.clean({ jurisdiction }));

test('old projects and nonsense values are taken to be in Edmonton', () => {
  assert.equal(Advice.clean({}).jurisdiction, 'edmonton');
  assert.equal(Advice.clean({ jurisdiction: 'mars' }).jurisdiction, 'edmonton');
  assert.equal(Advice.clean({ jurisdiction: 'other' }).jurisdiction, 'other');
});

test('outside Alberta nothing is called a violation or a verified pass', () => {
  const home = run('edmonton'), away = run('other');
  assert.ok(home.some((f) => f.result === 'violation'), 'a bedroom with no alarm breaks a verified rule here');
  assert.ok(!away.some((f) => ['violation', 'passed'].includes(f.result) || f.category === 'verified'));
  assert.ok(home.filter((f) => f.result === 'passed').every((f) => f.category === 'verified'), 'only a verified rule is called a verified pass');
  assert.equal(away.length, home.length, 'the same things are still looked at');
  assert.equal(Rules.report(away).clean.length, 0);
  assert.equal(run('alberta').filter((f) => f.result === 'violation').length, home.filter((f) => f.result === 'violation').length);
});

test('the register says of every rule where it is from and how far it was checked', () => {
  const rows = Rules.register('edmonton');
  assert.equal(rows.length, Rules.list().length);
  for (const r of rows) {
    if (r.status === 'verified') assert.ok(r.article && r.edition && r.verifiedOn && r.applies && r.exceptions, r.id);
    else assert.equal(r.verifiedOn, '', r.id);
  }
  assert.ok(Rules.register('other').every((r) => r.status !== 'verified'));
  assert.ok(Rules.pack.SOURCES.some((s) => s.standing === 'not-read' && /STANDATA/.test(s.name)));
});
