/* The calculations stay quick enough that editing is never held up. The limits are several times today's figures
   (tools/perf/baseline.json), so a busy machine passes and a change that multiplies the work does not. */
const test = require('node:test');
const assert = require('node:assert');
const Advice = require('../js/advice.js');
const Rules = require('../js/rules.js');
const { SCENES } = require('../tools/perf/scenes.js');

const timed = (work) => { const t = performance.now(); work(); return performance.now() - t; };

test('the large furnished house is checked and designed within its budget', () => {
  const floors = SCENES.luxury(), design = Advice.clean({ facts: { fuel: 'yes', garage: 'no', suite: 'no' } });
  let found;
  const check = timed(() => { found = Rules.evaluate(floors, design); });
  assert.ok(check < 500, `checking took ${Math.round(check)} ms; budget 500`);
  const make = timed(() => Advice.propose(floors, found, design));
  assert.ok(make < 3000, `designing took ${Math.round(make)} ms; budget 3000`);
});
