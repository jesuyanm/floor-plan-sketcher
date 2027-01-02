'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const Placement = require('../js/placement.js');
const M = require('../js/model.js');
const SCENES = require('./scenes/awkward.js');

for (const [name, make] of Object.entries(SCENES)) {
  test(`${name}: nothing suggested is shut in, in a window or off the wall`, () => {
    const floors = make(), design = Advice.clean({ facts: { gas: 'yes', garage: /garage/.test(name) ? 'yes' : 'no', suite: /suite/.test(name) ? 'yes' : 'no' } });
    const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design);
    const next = Advice.carry(floors, list.filter((p) => !p.arch && !p.statement && !p.conflicts).flatMap((p) => p.ops));
    for (const floor of next) {
      const rooms = floor.elements.filter((e) => e.type === 'room').map((e) => ({ id: e.id, ring: M.ring(e) }));
      const bad = Placement.all({ elements: floor.elements, rooms }).filter((p) => p.grade === 'conflict');
      assert.deepEqual(bad.map((p) => `${p.el.style} ${p.kind} at ${p.el.c.x.toFixed(2)}, ${p.el.c.y.toFixed(2)}`), []);
    }
  });
}

test('a basement suite entrance that comes out past the floor above needs a light, and is given one', () => {
  const [down] = SCENES['secondary suite']();
  const { room, floor } = require('./scenes/build.js');
  // the house above stops at the suite's entry wall, so the entry door comes out into the open
  const up = floor([room('Living room', 0, 0, 7.2, 5.8)]);
  down.elements.push(require('./scenes/build.js').thing('Recessed light', 2, 2));
  const floors = [{ ...down, id: 'b' }, up], design = Advice.clean({ facts: { suite: 'yes' } });
  const missing = (fs) => Rules.evaluate(fs, design).filter((f) => f.rule === 'light-entrance' && f.floor === 'b' && f.result === 'violation');
  assert.equal(missing(floors).length, 1);
  const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design);
  assert.equal(missing(Advice.carry(floors, list.filter((p) => !p.arch && !p.statement && !p.conflicts).flatMap((p) => p.ops))).length, 0);
  // under a floor that reaches further, the same door opens to somewhere not drawn
  assert.equal(missing([floors[0], floor([room('Living room', 0, 0, 7.2, 8)])]).length, 0);
});

test('easier reach lowers the suggested switches and raises the low outlets, and nothing else changes', () => {
  const floors = SCENES['bedroom, closet and ensuite'](), design = Advice.clean({});
  const added = (prefs) => Advice.propose(floors, Rules.evaluate(floors, design), design, { prefs }).list.flatMap((p) => p.ops).filter((o) => o.op === 'add').map((o) => o.element);
  const usual = added({}), easy = added({ reach: 'easy' });
  assert.equal(easy.length, usual.length);
  assert.ok(usual.some((e) => e.style === 'switch' && e.lift === 1.2));
  assert.ok(easy.filter((e) => /^(switch|switch3|dimmer)$/.test(e.style)).every((e) => e.lift === 1.05));
  assert.ok(easy.filter((e) => e.style === 'outlet').every((e) => e.lift >= 0.45));
});

test('a wardrobe with something standing where its doors go is said, and one with room is not', () => {
  const Checks = require('../js/checks.js');
  const room = { id: 'r', type: 'room', label: 'Bedroom', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }] };
  const wardrobe = { id: 'w', type: 'wardrobe', c: { x: 2, y: 0.4 }, w: 1.2, h: 0.6, angle: 0 };
  const chest = (y) => ({ id: 'c', type: 'furniture', style: 'dresser', c: { x: 2, y }, w: 1, h: 0.5, angle: Math.PI });
  const said = (y) => Checks.warnings([room, wardrobe, chest(y)], { describe: (e) => ({ name: e.style || e.type, group: '' }), len: (m) => `${m}` }).filter((w) => w.rule === 'front-blocked');
  assert.ok(said(1.05).some((w) => w.ids[0] === 'w'), 'the chest is against the wardrobe doors');
  assert.deepEqual(said(3.5), []);
});
