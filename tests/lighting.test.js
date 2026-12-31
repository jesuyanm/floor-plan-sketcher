const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/lighting.js');
const S = require('../js/spatial.js');
const D = require('../js/design.js');
const A = require('../js/advice.js');
const R = require('../js/rules.js');
const { room, thing, floor } = require('./scenes/build.js');
const { HOUSES } = require('./scenes/houses.js');

const usual = 0.1397;
function designed(floors, tier) {
  const d = A.clean({ profile: tier, facts: { fuel: 'yes', garage: 'no', suite: 'no' } }), opts = { usual };
  const list = A.propose(floors, R.evaluate(floors, d, opts), d, opts).list.filter((p) => !p.arch && !p.statement && !p.conflicts);
  return A.carry(floors, list.flatMap((p) => p.ops));
}
const lightsIn = (s, space) => s.elements.filter((e) => e.c && L.spec(e) && S.roomOf(e.c, s.rooms) === space.room);

test('every room of the sample houses is lit at every level, without blazing', () => {
  for (const [id, [, make]] of Object.entries(HOUSES)) {
    for (const tier of ['budget', 'balanced', 'premium']) {
      const s = D.survey(designed(make(), tier), 0, usual);
      for (const space of s.spaces.filter((x) => x.use !== 'outdoor' && x.pts.length >= 25)) {
        const area = space.pts.length * 0.04, lights = lightsIn(s, space);
        for (const z of space.zones) assert.ok(L.lux(z.pts, lights, s.height, area).avg >= (L.TARGET[z.use] ?? 120) * 0.7, `${id} ${tier} ${space.name}: ${z.use} is dim`);
        const most = Math.max(...space.zones.map((z) => L.TARGET[z.use] ?? 120));
        assert.ok(L.lux(space.pts, lights, s.height, area).avg <= most * 2.2, `${id} ${tier} ${space.name}: far more light than wanted`);
      }
    }
  }
});

test('a mirror light goes on the bathroom’s own wall, even when the basin sits against it', () => {
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const floors = [floor([room('Bathroom', 0, 0, 2.4, 2), thing('Basin', 2.1, 1, { angle }), room('Hall', 2.4, 0, 2, 2)])];
    const s = D.survey(designed(floors, 'balanced'), 0, usual);
    const bath = s.spaces.find((x) => x.use === 'bathroom');
    assert.strictEqual(lightsIn(s, bath).filter((e) => L.spec(e).kind === 'vanity').length, 1, `basin turned ${angle}`);
    for (const other of s.spaces.filter((x) => x !== bath)) assert.strictEqual(lightsIn(s, other).filter((e) => L.spec(e).kind === 'vanity').length, 0);
  }
});

test('a room already close to its level gets nothing more', () => {
  const have = S.make('Flush mount, frosted dome, builder basic', { x: 1.5, y: 1.5 }, { lift: 2.57 });
  const floors = [floor([room('Bedroom', 0, 0, 3.1, 3.1), have])];
  const s = D.survey(floors, 0, usual), before = L.lux(s.spaces[0].pts, [have], s.height, s.spaces[0].pts.length * 0.04).avg;
  assert.ok(before >= 110 * L.NEAR && before < 110, `the case tests the margin: ${Math.round(before)} lux`);
  const after = D.survey(designed(floors, 'balanced'), 0, usual);
  assert.strictEqual(lightsIn(after, after.spaces[0]).length, 1);
});
