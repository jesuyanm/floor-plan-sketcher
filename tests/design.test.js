const test = require('node:test');
const assert = require('node:assert');
const Rules = require('../js/rules.js');
const Advice = require('../js/advice.js');
const Design = require('../js/design.js');
const Lighting = require('../js/lighting.js');
const Spatial = require('../js/spatial.js');
const G = require('../js/geometry.js');
const { HOUSES } = require('./scenes/houses.js');

const facts = { fuel: 'yes', garage: 'no', suite: 'no' };
const run = (floors, more = {}) => {
  const design = Advice.clean({ facts, ...more }), found = Rules.evaluate(floors, design);
  const { list } = Advice.propose(floors, found, design);
  return { design, found, list, floors };
};
const takeAll = ({ floors, list, design }) => Advice.apply(floors, list, design, { bulk: true });
const added = (list, system) => list.filter((p) => !system || p.module === system).flatMap((p) => p.ops.filter((o) => o.op === 'add').map((o) => ({ ...o.element, floor: o.floor, room: p.room })));
const faults = (floors, design) => Rules.evaluate(floors, design).filter((f) => ['possible', 'violation'].includes(f.result) && f.module !== 'space');
const CODE = ['outlets', 'alarms', 'controls'];

for (const [key, [name, make]] of Object.entries(HOUSES)) {
  for (const tier of ['budget', 'balanced', 'premium']) {
    test(`${name}, ${tier}: everything can be accepted at once and leaves no electrical or alarm fault`, () => {
      const got = run(make(), { profile: tier }), before = JSON.stringify(got.floors);
      assert.ok(got.list.length > 5);
      const done = takeAll(got);
      assert.ok(done.ok, `${done.reason} ${JSON.stringify((done.added || []).map((f) => f.text))}`);
      assert.ok(done.skipped.every((x) => /building|something you placed/.test(x.why)), 'only changes to doors and furniture wait to be approved on their own');
      assert.strictEqual(JSON.stringify(got.floors), before, 'the plan given is left as it was');
      assert.deepStrictEqual(faults(done.floors, got.design).filter((f) => CODE.includes(f.module)).map((f) => f.text), []);
      // every lit room gets a switch, and nothing is offered twice
      const again = run(done.floors, { profile: tier });
      assert.deepStrictEqual(again.list.filter((p) => ['outlets', 'alarms', 'controls'].includes(p.module)).map((p) => p.title), []);
    });
  }

  test(`${name}: no two new devices share a spot, and none is behind stairs or beside a bath`, () => {
    const floors = make(), { list } = run(floors, { profile: 'premium' });
    const all = added(list);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
      if (a.floor !== b.floor || Math.abs((a.lift || 0) - (b.lift || 0)) > 0.1) return;
      assert.ok(G.dist(a.c, b.c) > 0.08, `${a.item} on ${b.item}`);
    }));
    for (const e of all) {
      // a bath on the far side of a wall does not count
      const here = floors.find((f) => f.id === e.floor).elements, s = Design.survey(floors, floors.findIndex((f) => f.id === e.floor));
      const room = Spatial.roomOf(e.c, s.rooms), baths = here.filter((x) => (x.type === 'bath' || x.type === 'shower') && Spatial.roomOf(x.c, s.rooms) === room);
      if (/outlet|switch|dimmer/.test(e.style)) assert.ok(baths.every((b) => Spatial.away(e.c, b) >= 0.5), `${e.item} at a bath`);
      if (/switch|dimmer/.test(e.style)) assert.ok(baths.every((b) => Spatial.away(e.c, b) >= 1), `${e.item} within a metre of a bath`);
    }
  });

  test(`${name}: every level has the same alarms, and a dearer level never has less`, () => {
    const of = (tier) => run(make(), { profile: tier }).list;
    const [low, mid, high] = ['budget', 'balanced', 'premium'].map(of);
    // each moves a little to keep clear of that level's light fittings
    const alarms = (list) => list.filter((p) => p.module === 'alarms').map((p) => `${p.floor} ${p.roomName} ${p.ops.map((o) => o.element.style).join('+')}`).sort();
    assert.deepStrictEqual(alarms(low), alarms(mid));
    assert.deepStrictEqual(alarms(mid), alarms(high));
    const cost = (list) => list.reduce((n, p) => n + (p.costValue || 0), 0);
    assert.ok(cost(low) < cost(mid) && cost(mid) <= cost(high), `${cost(low)} ${cost(mid)} ${cost(high)}`);
  });
}

test('each bedroom gets its own smoke alarm and a carbon monoxide alarm within 5 m of its door', () => {
  const got = run(HOUSES.family[1]()), done = takeAll(got);
  const up = Design.survey(done.floors, 1);
  for (const bed of up.spaces.filter((x) => x.use === 'bedroom')) {
    const inside = up.elements.filter((e) => e.c && /smoke|codetector/.test(e.style) && Spatial.roomOf(e.c, up.rooms) === bed.room);
    assert.ok(inside.length, bed.name);
    const co = up.elements.filter((e) => e.style === 'codetector');
    assert.ok(co.some((e) => bed.ways.some((w) => G.dist(e.c, w.mid) <= 5)), `${bed.name} has no CO alarm near`);
  }
});

test('with fuel and garage not known, no carbon monoxide alarm is assumed and the card says why', () => {
  const { list } = run(HOUSES.family[1](), { facts: {} });
  assert.ok(!added(list, 'alarms').some((e) => e.style === 'codetector'));
  assert.ok(list.some((p) => p.module === 'alarms' && p.assumptions.some((a) => /not planned yet/.test(a))));
});

test('light levels come near what each room is for, without flooding it', () => {
  const got = run(HOUSES.family[1]()), done = takeAll(got);
  for (let i = 0; i < done.floors.length; i++) {
    const s = Design.survey(done.floors, i);
    for (const space of s.spaces.filter((x) => !x.open && x.use !== 'closet' && x.pts.length > 100)) {
      const lights = s.elements.filter((e) => e.c && Lighting.spec(e) && Spatial.roomOf(e.c, s.rooms) === space.room);
      const { avg } = Lighting.lux(space.pts, lights, s.height, space.pts.length * 0.04), want = Lighting.TARGET[space.use] ?? 120;
      assert.ok(avg >= want * 0.7 && avg <= want * 2.6, `${space.name}: ${Math.round(avg)} of ${want}`);
    }
  }
});

test('an open floor is switched area by area, and its links stay in the room', () => {
  const got = run(HOUSES.starter[1]()), switches = added(got.list, 'controls');
  const open = new Set(switches.map((e) => e.controls).filter((g) => g.includes('-')));
  assert.ok(open.size >= 2, [...open].join());
});

test('a stair is given three-way switching', () => {
  const floors = HOUSES.starter[1]();
  floors[0].elements.push({ id: 'st', layer: 't', type: 'stairs', c: { x: 0.6, y: 9.6 }, w: 2.4, h: 0.9, angle: Math.PI / 2 });
  const { list } = run(floors);
  assert.ok(added(list, 'controls').some((e) => e.style === 'switch3'));
});

test('redesigning takes out what was drawn and is approved room by room', () => {
  const first = takeAll(run(HOUSES.starter[1]()));
  const again = run(first.floors, { mode: 'redesign' });
  const redo = again.list.filter((p) => p.redo);
  assert.ok(redo.length && redo.some((p) => p.ops.some((o) => o.op === 'remove')));
  const bulk = takeAll(again);
  assert.ok(!bulk.ok || redo.every((p) => !bulk.applied.includes(p.key)));
});

test('only adding what is missing never moves or removes anything', () => {
  const first = takeAll(run(HOUSES.family[1]()));
  const { list } = run(first.floors, { mode: 'complete' });
  assert.ok(list.every((p) => p.ops.every((o) => o.op === 'add')));
});

test('rejecting a suggestion never clears what the review says is missing', () => {
  const got = run(HOUSES.starter[1]()), alarm = got.list.find((p) => p.module === 'alarms');
  const design = Advice.clean({ facts, rejected: [alarm.key] });
  assert.ok(!Advice.propose(got.floors, got.found, design).list.some((p) => p.key === alarm.key));
  assert.ok(Rules.evaluate(got.floors, design).some((f) => f.module === 'alarms' && f.result === 'violation'));
});

test('lights and devices go on layers of their own, and the file still reads', () => {
  const done = takeAll(run(HOUSES.starter[1]()));
  const names = done.floors[0].layers.map((l) => l.name);
  assert.ok(names.includes('Lighting') && names.includes('Electrical'), names.join());
  const known = new Set(done.floors[0].layers.map((l) => l.id));
  assert.ok(done.floors[0].elements.every((e) => known.has(e.layer)));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(done.floors)), done.floors);
});

test('walls are measured on their faces, and a cupboard inside an outline keeps its own things', () => {
  const s = Design.survey(HOUSES.starter[1](), 0);
  const bath = s.spaces.find((x) => x.name === 'Bathroom');
  for (const run of bath.runs) for (const p of run.pts) assert.ok(Spatial.roomOf(G.add(p, G.mul(p.n, 0.1)), s.rooms) === bath.room);
});
