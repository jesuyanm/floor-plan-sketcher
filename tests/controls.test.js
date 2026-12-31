const test = require('node:test');
const assert = require('node:assert');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const Design = require('../js/design.js');
const Controls = require('../js/controls.js');
const { HOUSES } = require('./scenes/houses.js');

const usual = 0.1397;
const cards = (floors, profile, prefs = {}) => {
  const design = Advice.clean({ profile, facts: { fuel: 'yes', garage: 'no' } }), opts = { usual, prefs };
  return Advice.propose(floors, Rules.evaluate(floors, design, opts), design, opts).list.filter((p) => p.module === 'controls');
};
const pieces = (list) => list.flatMap((p) => p.ops).filter((o) => o.op === 'add').map((o) => o.element);
const fancy = (e) => e.style === 'dimmer' || e.dim || e.smart || e.sensor;

test('standard switches are the default at every level: no dimmer is placed unasked', () => {
  for (const [, [name, make]] of Object.entries(HOUSES)) {
    for (const profile of ['budget', 'balanced', 'premium']) {
      const list = cards(make(), profile);
      assert.ok(pieces(list).length, name);
      assert.deepStrictEqual(pieces(list).filter(fancy), [], `${name} ${profile}`);
      if (profile !== 'premium') assert.ok(list.every((p) => !p.upgrade), `${name} ${profile}`);
    }
  }
});

test('Premium suggests a few dimmers, left off until ticked, and never calls them code', () => {
  const list = cards(HOUSES.family[1](), 'premium');
  const offered = list.filter((p) => p.upgrade);
  assert.ok(offered.length && offered.length < list.length);
  for (const p of offered) {
    assert.ok(!p.upgrade.chosen && p.level !== 'required' && !/dimm/i.test(p.required), p.title);
    assert.ok(p.upgrade.cost > 0);
  }
  const one = offered[0];
  Advice.withUpgrade(one.ops, one.upgrade, true);
  assert.ok(pieces([one]).some(fancy));
  Advice.withUpgrade(one.ops, one.upgrade, false);
  assert.ok(!pieces([one]).some(fancy));
});

test('a chosen preference is applied, and standard means standard even on Premium', () => {
  assert.ok(cards(HOUSES.family[1](), 'premium', { controls: 'standard' }).every((p) => !p.upgrade));
  const smart = cards(HOUSES.family[1](), 'balanced', { controls: 'smart' });
  assert.ok(pieces(smart).some((e) => e.smart));
  const count = (pref) => pieces(cards(HOUSES.family[1](), 'balanced', { controls: pref })).filter(fancy).length;
  assert.ok(count('wherever') > count('selective') && count('selective') > 0);
  assert.ok(pieces(cards(HOUSES.family[1](), 'balanced', { controls: 'custom', dimRooms: ['dining'] })).filter(fancy).every((e) => e.controls));
});

test('dimming where it helps: not bathrooms or closets', () => {
  const of = (use, primary) => Controls.upgradeFor({ tier: 'premium', use, layer: 'general', primary });
  assert.deepStrictEqual(['living', 'dining'].map((u) => of(u)), ['dimmer', 'dimmer']);
  assert.strictEqual(of('bedroom', true), 'dimmer');
  for (const use of ['bedroom', 'bathroom', 'closet', 'laundry', 'garage']) assert.strictEqual(of(use), '', use);
});

test('a dimmer accepted earlier is offered back as a standard switch', () => {
  const floors = HOUSES.starter[1]();
  floors[0].elements.push({ id: 'old', layer: floors[0].active, type: 'furniture', style: 'dimmer', item: 'Dimmer switch', c: { x: 0.2, y: 1 }, w: 0.1, h: 0.05, design: { key: 'x', room: null } });
  const back = cards(floors, 'balanced').find((p) => p.key === 'controls:plain:old');
  assert.ok(back && back.own);
  const got = Advice.apply(floors, [back], Advice.clean({ profile: 'balanced', facts: { fuel: 'yes', garage: 'no' } }), { evaluate: { usual } });
  assert.ok(got.ok, got.reason);
  assert.strictEqual(got.floors[0].elements.find((e) => e.id === 'old').style, 'switch');
});

test('fewer switches: bedrooms are switched from one place', () => {
  const floors = HOUSES.family[1]();
  const s = Design.survey(floors, 1, usual);
  const list = cards(floors, 'balanced');
  for (const space of s.spaces.filter((x) => x.use === 'bedroom' || x.use === 'bathroom')) {
    assert.ok(!pieces(list.filter((p) => p.room === space.id)).some((e) => e.style === 'switch3'), space.name);
  }
});
