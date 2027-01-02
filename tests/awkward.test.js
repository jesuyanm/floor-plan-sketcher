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
