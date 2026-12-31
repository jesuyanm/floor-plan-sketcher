const test = require('node:test');
const assert = require('node:assert');
const Rules = require('../js/rules.js');
const Advice = require('../js/advice.js');
const Analysis = require('../js/analysis.js');
const { room, thing, door, floor } = require('./scenes/build.js');

const design = Advice.clean();
const suggest = (floors, d = design) => Advice.propose(floors, Rules.evaluate(floors, d), d);
const freeze = (x) => JSON.stringify(x);
const bathroom = (more = []) => [floor([room('Bathroom', 0, 0, 2.4, 2), thing('Basin', 0.4, 0.25), thing('Outlet', 1.1, 0.06), ...more])];
const narrow = () => [floor([room('Bedroom', 0, 0, 3, 3), room('Living', 3, 0, 4, 3), door(3, 1, 3, 1.6)])];
const pick = (list, kind) => list.find((p) => p.kind === kind);
const fixes = (list) => list.filter((p) => p.kind !== 'layout'); // Phase 1 corrections, without the room layouts

test('proposals say what, why and how sure, and change nothing by being made', () => {
  const floors = bathroom(), before = freeze(floors);
  const { list } = suggest(floors);
  const swap = pick(list, 'gfci');
  for (const key of ['exists', 'gap', 'change', 'why', 'pros', 'cons', 'cost', 'energy', 'level', 'basis']) assert.ok(swap[key], key);
  assert.strictEqual(swap.level, 'optional');
  assert.ok(swap.provisional);
  assert.strictEqual(freeze(floors), before);
});

test('replacing keeps the piece, its place and its height, and running again suggests nothing more', () => {
  const floors = bathroom(), old = floors[0].elements[2];
  const got = Advice.apply(floors, [pick(suggest(floors).list, 'gfci')], design);
  assert.ok(got.ok, got.reason);
  const now = got.floors[0].elements.find((e) => e.id === old.id);
  assert.strictEqual(now.style, 'gfci');
  assert.deepStrictEqual(now.c, old.c);
  assert.strictEqual(now.lift || 0.3, 0.3);
  assert.ok(!suggest(got.floors).list.some((p) => p.target === old.id));
  assert.deepStrictEqual(Advice.outdated(got.floors, design), []);
});

test('two answers to one question clash, and are refused together', () => {
  const floors = bathroom(), { list } = suggest(floors);
  const both = [pick(list, 'gfci'), pick(list, 'protected')];
  assert.ok(both[0].conflicts.includes(both[1].key));
  const got = Advice.apply(floors, both, design, { allowLocked: true });
  assert.ok(!got.ok);
  assert.strictEqual(got.floors, floors);
});

test('accept all never chooses between two answers', () => {
  const floors = bathroom();
  const got = Advice.apply(floors, fixes(suggest(floors).list), design, { bulk: true });
  assert.ok(!got.ok);
  assert.strictEqual(got.floors[0].elements[2].style, 'outlet');
});

test('accept all leaves out building changes, statements and locked pieces', () => {
  const floors = narrow();
  const widen = pick(suggest(floors).list, 'widen');
  assert.ok(widen.arch);
  const bulk = Advice.apply(floors, [widen], design, { bulk: true });
  assert.ok(!bulk.ok);
  assert.match(bulk.skipped[0].why, /building/);
  const alone = Advice.apply(floors, [widen], design);
  assert.ok(alone.ok, alone.reason);
  assert.ok(Math.abs(require('../js/model.js').doorSize(alone.floors[0].elements[2]) - 30 * 0.0254) < 1e-6);
  const wet = bathroom();
  assert.ok(!Advice.apply(wet, [pick(suggest(wet).list, 'protected')], design, { bulk: true }).ok);
  wet[0].elements[2].locked = true;
  const locked = pick(suggest(wet).list, 'gfci');
  assert.ok(locked.locked);
  assert.ok(!Advice.apply(wet, [locked], design, { bulk: true }).ok);
  assert.ok(!Advice.apply(wet, [locked], design).ok);
  assert.ok(Advice.apply(wet, [locked], design, { allowLocked: true }).ok);
});

test('moving a wall, moving furniture, new facts, a permit date or another floor make advice stale', () => {
  const floors = bathroom();
  const swap = pick(suggest(floors).list, 'gfci');
  const refused = (changed, d = design) => {
    const got = Advice.apply(changed, [swap], d);
    assert.ok(!got.ok && /changed/.test(got.reason), got.reason);
  };
  const edit = (change) => [floor(floors[0].elements.map(change))];
  refused(edit((e) => (e.type === 'room' ? { ...e, pts: e.pts.map((p) => ({ x: p.x * 1.1, y: p.y })) } : e)));
  refused(edit((e) => (e.type === 'sink' || e.label === 'Basin' || e.id === floors[0].elements[1].id ? { ...e, c: { x: 0.6, y: 0.3 } } : e)));
  refused(floors, Advice.clean({ facts: { fuel: 'yes' } }));
  refused(floors, Advice.clean({ permitDate: '2026-09-01' }));
  refused([...floors, floor([room('Loft', 0, 0, 3, 3)], { id: 'u', name: 'First floor' })]);
});

test('accepted pieces are marked for another look when their room changes', () => {
  const floors = bathroom();
  const got = Advice.apply(floors, [pick(suggest(floors).list, 'gfci')], design);
  const moved = [floor([...got.floors[0].elements, thing('Bathtub', 1.6, 1.5)])];
  assert.strictEqual(Advice.outdated(moved, design).length, 1);
});

/* A hand-made proposal, for the operations no module generates yet. */
const made = (floors, ops, key, more) => ({ key, floor: 'g', room: floors[0].elements[0].id, ops, arch: false, fp: Advice.context(floors, 'g', floors[0].elements[0].id, design), ...more });

test('adding, moving, removing, replacing and modifying together, leaving the original untouched', () => {
  const a = thing('Outlet', 0.06, 1), b = thing('Outlet', 0.06, 2), c = thing('Switch', 2.94, 1);
  const floors = [floor([room('Office', 0, 0, 3, 3), a, b, c])], before = freeze(floors);
  const proposals = [
    made(floors, [{ op: 'add', floor: 'g', element: thing('Data jack', 1.5, 0.06) }], 'add'),
    made(floors, [{ op: 'move', floor: 'g', id: a.id, to: { c: { x: 0.06, y: 1.2 } } }], 'move'),
    made(floors, [{ op: 'modify', floor: 'g', id: b.id, set: { label: 'Desk' } }], 'modify'),
    made(floors, [{ op: 'replace', floor: 'g', id: c.id, element: thing('Dimmer switch', 2.94, 1) }], 'replace'),
  ];
  const got = Advice.apply(floors, proposals, design, { bulk: true });
  assert.ok(got.ok, got.reason);
  assert.strictEqual(got.floors[0].elements.length, 5);
  assert.strictEqual(got.floors[0].elements.find((e) => e.id === c.id).style, 'dimmer');
  assert.strictEqual(freeze(floors), before); // what undo puts back
  const gone = Advice.apply(floors, [made(floors, [{ op: 'remove', floor: 'g', id: c.id }], 'remove')], design);
  assert.strictEqual(gone.floors[0].elements.length, 3);
});

test('changes that together make a new problem are all refused', () => {
  const floors = [floor([room('Office', 0, 0, 3, 3)])];
  const one = (x, key) => made(floors, [{ op: 'add', floor: 'g', element: thing('Outlet', x, 0.06) }], key);
  const got = Advice.apply(floors, [one(1, 'a'), one(1.001, 'b')], design, { bulk: true });
  assert.ok(!got.ok);
  assert.strictEqual(got.floors, floors);
  // far enough apart to pass the clash test, close enough for the check of the result
  const two = Advice.apply(floors, [made(floors, [{ op: 'add', floor: 'g', element: thing('Outlet', 1, 0.06) }, { op: 'add', floor: 'g', element: thing('Outlet', 1.02, 0.06) }], 'c')], design, { bulk: true });
  assert.ok(!two.ok && two.added.some((f) => f.rule === 'duplicate-device'));
});

test('a rejected idea stays away, and filling gaps only leaves what is drawn', () => {
  const floors = bathroom(), { list } = suggest(floors);
  const d = Advice.clean({ rejected: [list[0].key] });
  assert.ok(!suggest(floors, d).list.some((p) => p.key === list[0].key));
  const only = suggest(floors, Advice.clean({ mode: 'complete' }));
  assert.ok(only.list.every((p) => p.ops.every((o) => o.op === 'add')));
  assert.ok(only.withheld > 0);
});

test('a second copy of a device is offered for removal', () => {
  const floors = [floor([room('Office', 0, 0, 3, 3), thing('Outlet', 0.06, 1), thing('Outlet', 0.06, 1)])];
  const remove = pick(suggest(floors).list, 'remove');
  assert.strictEqual(remove.ops[0].op, 'remove');
});

test('settings from any file are made safe, and old files need none', () => {
  assert.deepStrictEqual(Advice.clean(undefined), Advice.clean({ profile: 'x', mode: 3, facts: null, rejected: 'no' }));
});

test('a room, a floor and the building are different amounts', () => {
  const floors = [floor([room('Bedroom', 0, 0, 3, 3), room('Office', 3, 0, 3, 3)]), floor([room('Loft', 0, 0, 3, 3)], { id: 'u' })];
  const found = Rules.evaluate(floors, design), model = Analysis.build(floors);
  const count = (scope) => Advice.within(found, scope, model).filter((f) => f.rule === 'outlet-wall').length;
  assert.strictEqual(count({ kind: 'building' }), 3);
  assert.strictEqual(count({ kind: 'floor', floor: 'g' }), 2);
  assert.strictEqual(count({ kind: 'floors', floors: ['u'] }), 1);
  assert.strictEqual(count({ kind: 'room', floor: 'g', room: floors[0].elements[0].id }), 1);
});

test('a large four-floor building is analysed a floor at a time, each quickly', () => {
  const big = (id) => {
    const els = [];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
      els.push(room(j % 2 ? 'Bedroom' : 'Living', i * 4, j * 4, 4, 4), thing('Outlet', i * 4 + 0.06, j * 4 + 1), thing('Outlet', i * 4 + 2, j * 4 + 0.06), thing('Switch', i * 4 + 0.06, j * 4 + 3));
    }
    return floor(els, { id, name: id });
  };
  const run = Rules.steps(['g', 'b', 'c', 'd'].map(big), design);
  let slowest = 0, seen = 0, step;
  do {
    const start = performance.now();
    step = run.next();
    slowest = Math.max(slowest, performance.now() - start);
    seen++;
  } while (!step.done);
  assert.strictEqual(seen, 5);
  console.log(`slowest slice ${slowest.toFixed(0)} ms`);
  assert.ok(slowest < 1500);
});
