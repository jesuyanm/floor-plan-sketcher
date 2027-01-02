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
