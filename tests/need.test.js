/* Each suggested piece says for itself how much it matters. */
const test = require('node:test');
const assert = require('node:assert');
const Rules = require('../js/rules.js');
const Advice = require('../js/advice.js');
const Lighting = require('../js/lighting.js');
const { HOUSES } = require('./scenes/houses.js');

const facts = { fuel: 'yes', garage: 'no', suite: 'no' };
for (const [key, [name, make]] of Object.entries(HOUSES)) {
  test(`${name}: every added piece has its own level, and essentials leave no required fault`, () => {
    const floors = make(), design = Advice.clean({ facts });
    const { list } = Advice.propose(floors, Rules.evaluate(floors, design), design);
    const adds = list.flatMap((p) => p.ops.filter((o) => o.op === 'add').map((o) => ({ ...o, module: p.module })));
    for (const o of adds.filter((x) => !['space', 'services'].includes(x.module))) assert.ok(['required', 'likely', 'recommended', 'optional'].includes(o.need && o.need.level), `${o.module} ${o.element.item}`);
    // nothing unverified is ever called required, and an under-cabinet strip never is
    assert.ok(adds.every((o) => o.module !== 'outlets' || o.need.level !== 'required'));
    assert.ok(adds.every((o) => o.module !== 'lighting' || !Lighting.spec(o.element) || Lighting.spec(o.element).kind !== 'under' || o.need.level !== 'required'));
    const bulk = list.filter((p) => !p.arch && !p.statement && !p.conflicts && !p.redo && !p.own);
    const essential = Advice.essentials(bulk);
    const got = Advice.apply(floors, essential, design, { bulk: true });
    assert.ok(got.ok, `${got.reason} ${JSON.stringify((got.added || []).map((f) => f.text))}`);
    const left = Rules.evaluate(got.floors, design).filter((f) => f.result === 'violation' && ['lighting', 'alarms'].includes(f.module));
    assert.deepStrictEqual(left.map((f) => `${f.rule}: ${f.text}`), []);
  });
}
