const test = require('node:test');
const assert = require('node:assert');
const Pipeline = require('../js/pipeline.js');
const Advice = require('../js/advice.js');
const { SCENES } = require('../tools/perf/scenes.js');

const job = (floors) => ({ floors, design: Advice.clean({}), scope: { kind: 'building' }, units: 'm', precision: 1, rest: { systems: ['outlets', 'lighting', 'controls', 'alarms'] } });

test('a job is plain data and so is its answer, so both can cross to a worker', () => {
  const floors = SCENES.starter();
  const sent = job(floors);
  const got = Pipeline.run(structuredClone(sent));
  assert.ok(got.list.length && got.findings.length);
  assert.deepStrictEqual(structuredClone(got), got);
});

test('it says how far it has got', () => {
  const seen = [];
  Pipeline.run(job(SCENES.starter()), (p) => seen.push(p));
  assert.ok(seen.some((p) => /Checked/.test(p.text)) && seen.some((p) => /Designing/.test(p.text)));
  assert.ok(seen.every((p) => p.part >= 0 && p.part <= 1));
});
