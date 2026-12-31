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
  let make = timed(() => Advice.propose(floors, found, design));
  // the other test files run alongside: an interruption only ever adds time, so the best of three is the work itself
  for (let i = 0; i < 2 && make >= 3000; i++) {
    const again = SCENES.luxury(), said = Rules.evaluate(again, design);
    make = Math.min(make, timed(() => Advice.propose(again, said, design)));
  }
  assert.ok(make < 3000, `designing took ${Math.round(make)} ms; budget 3000`);
});
