const test = require('node:test');
const assert = require('node:assert');
const Stairs = require('../js/stairs.js');
const Lib = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');
const Parts = require('../js/parts.js');

const shapes = Lib.ITEMS.filter((i) => i.type === 'stairs');
const make = (entry, more) => ({ ...Lib.make(entry, { x: 0, y: 0 }), id: 's', layer: 't', angle: 0, ...more });
const named = (name, more) => make(shapes.find((i) => i.name === name), more);
const size = (el) => Mesh.build([el]).solid.length;

test('every staircase climbs to its height and stays inside its box', () => {
  assert.ok(shapes.length >= 12);
  for (const entry of shapes) {
    for (const more of [{}, { stair: { ...entry.stair, down: true } }, { w: entry.h, h: entry.w }]) {
      const el = make(entry, more), plan = Stairs.layout(el);
      assert.ok(Math.abs(plan.risers * plan.rise - 2.4) < 1e-9, entry.name);
      assert.strictEqual(Math.max(...plan.steps.map((s) => s.k)), plan.risers, entry.name);
      assert.ok(plan.rise <= 0.21, entry.name);
      for (const p of plan.steps.flatMap((s) => s.poly)) {
        assert.ok(Math.abs(p.x) <= el.w / 2 + 1e-6 && Math.abs(p.y) <= el.h / 2 + 1e-6, `${entry.name} stays in its box`);
      }
      const solid = Mesh.build([el]).solid;
      assert.ok(solid.length > 0 && solid.every(Number.isFinite), entry.name);
    }
  }
});

test('the number of steps and the height can be chosen', () => {
  const el = named('L-shaped stairs', { tall: 3, stair: { steps: 17 } });
  const plan = Stairs.layout(el);
  assert.strictEqual(plan.risers, 17);
  assert.ok(Math.abs(plan.rise - 3 / 17) < 1e-9);
});

test('railings can be taken off one side or both', () => {
  const el = named('Straight stairs');
  const rails = (rail) => Stairs.layout({ ...el, stair: { rail } }).rails.length;
  assert.deepStrictEqual([rails('both'), rails('left'), rails('right'), rails('none')], [2, 1, 1, 0]);
  assert.ok(size({ ...el, stair: { rail: 'none' } }) < size({ ...el, stair: { rail: 'left' } }));
});

test('each piece of a staircase can be removed', () => {
  const el = named('Straight stairs');
  assert.strictEqual(Parts.list(el).length, Stairs.PIECES.length);
  for (const [id] of Stairs.PIECES) assert.ok(size(Parts.patch(el, id, { off: true })) < size(el), id);
});

test('stairs drawn before there were more shapes still work', () => {
  for (const style of ['lstairs', 'winder']) {
    const el = { id: 'o', layer: 't', type: 'furniture', style, c: { x: 0, y: 0 }, w: 2.4, h: 2.4, angle: 0 };
    assert.ok(Stairs.is(el) && size(el) > 0);
    assert.ok(Lib.variants(el).every((i) => i.type === 'stairs'));
  }
});

test('changing the shape keeps the height, railings and pieces', () => {
  const el = named('Straight stairs', { tall: 3, stair: { rail: 'left' }, parts: { risers: { off: true } } });
  const next = Lib.restyle(el, shapes.find((i) => i.name === 'U-shaped stairs'));
  assert.strictEqual(next.tall, 3);
  assert.strictEqual(next.stair.rail, 'left');
  assert.ok(next.parts.risers.off);
});

test('the width of the run is 39 inches as standard, whatever the footprint', () => {
  for (const name of ['Straight stairs', 'L-shaped stairs', 'U-shaped stairs', 'Split T stairs']) {
    assert.ok(Math.abs(Stairs.dims(named(name)).width - 39 * 0.0254) < 1e-9, name);
  }
});

test('each leg of an L can be set on its own, without changing the width', () => {
  const el = named('L-shaped stairs');
  const shallow = { ...el, ...Stairs.resize(el, { runs: [2.5, 0.3] }) };
  const d = Stairs.dims(shallow);
  assert.ok(Math.abs(d.width - 39 * 0.0254) < 1e-9);
  assert.ok(Math.abs(d.runs[0].length - 2.5) < 1e-9 && Math.abs(d.runs[1].length - 0.3) < 1e-9);
  assert.ok(Math.abs(shallow.w - 2.5 - d.width) < 1e-9 && Math.abs(shallow.h - 0.3 - d.width) < 1e-9);
  for (const p of Stairs.layout(shallow).steps.flatMap((s) => s.poly)) {
    assert.ok(Math.abs(p.x) <= shallow.w / 2 + 1e-6 && Math.abs(p.y) <= shallow.h / 2 + 1e-6);
  }
});

test('a new width keeps the legs, and a new shape keeps the width', () => {
  for (const entry of shapes) {
    const el = make(entry), before = Stairs.dims(el);
    if (!before.runs.length) continue;
    const next = { ...el, ...Stairs.resize(el, { width: 1.2 }) }, after = Stairs.dims(next);
    assert.ok(Math.abs(after.width - 1.2) < 1e-9, entry.name);
    after.runs.forEach((r, i) => assert.ok(Math.abs(r.length - before.runs[i].length) < 1e-9, entry.name));
  }
  const wide = named('Straight stairs');
  const set = { ...wide, ...Stairs.resize(wide, { width: 1.2 }) };
  const turned = Lib.restyle(set, shapes.find((i) => i.name === 'L-shaped stairs'));
  assert.ok(Math.abs(Stairs.dims(turned).width - 1.2) < 1e-9);
});

test('a tread depth can be chosen, and a runner laid', () => {
  for (const name of ['Straight stairs', 'Stairs with a landing', 'L-shaped stairs', 'U-shaped stairs', 'Split T stairs']) {
    const el = named(name);
    const next = { ...el, ...Stairs.deepen(el, 0.28) };
    for (const s of Stairs.layout(next).steps.filter((q) => q.flight)) {
      const mid = (i) => ({ x: (s.left.at(i).x + s.right.at(i).x) / 2, y: (s.left.at(i).y + s.right.at(i).y) / 2 });
      const deep = Math.hypot(mid(-1).x - mid(0).x, mid(-1).y - mid(0).y);
      // a U's two runs share one length and a split stair's arms are alike, so a step over may differ slightly
      assert.ok(Math.abs(deep - 0.28) < (/U-shaped|Split/.test(name) ? 0.06 : 0.005), `${name} ${deep}`);
    }
  }
  for (const entry of shapes) {
    const el = make(entry), laid = { ...el, stair: { ...el.stair, runner: '#d8cebd' } };
    for (const s of Stairs.layout(laid).steps) for (const p of Stairs.strip(s)) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), entry.name);
    assert.ok(size(laid) > size({ ...el, stair: { ...el.stair, runner: '' } }), entry.name);
  }
});

test('a stair pulled by hand takes exactly the size it is pulled to, and keeps it', () => {
  for (const name of ['Straight stairs', 'L-shaped stairs', 'U-shaped stairs', 'Split T stairs']) {
    const was = named(name);
    for (const [dw, dh] of [[0.37, 0], [0, 0.21], [0.53, 0.29]]) {
      const got = Stairs.handSize(was, { ...was, w: was.w + dw, h: was.h + dh });
      assert.ok(Math.abs(got.w - was.w - dw) < 0.011 && Math.abs(got.h - was.h - dh) < 0.011, name);
      const held = Stairs.hold(got, got);
      assert.deepStrictEqual([held.w, held.h], [got.w, got.h], name);
      assert.ok(Stairs.layout(got).steps.length > 3, name);
    }
  }
  const straight = named('Straight stairs'), long = straight.w >= straight.h ? 'h' : 'w';
  assert.ok(Math.abs(Stairs.dims(Stairs.handSize(straight, { ...straight, [long]: 1.2 })).width - 1.2) < 1e-6, 'wider steps');
});

test('stairs that break code are marked on the plan', () => {
  const Checks = require('../js/checks.js');
  const marks = (el) => Checks.warnings([el], { climb: 2.7, drop: 2.7, len: (m) => `${m}`, describe: () => ({ name: 'Stairs', group: '' }) }).map((w) => w.text);
  const good = named('Straight stairs'), fit = { ...good, ...Stairs.hold({ ...good, tall: 2.7 }) };
  assert.deepStrictEqual(marks(fit), []);
  const long = fit.w >= fit.h ? 'w' : 'h';
  assert.match(marks(Stairs.handSize(fit, { ...fit, [long]: fit[long] * 1.6 }))[0], /^Stairs: .*deeper/);
});

test('each side of a stair can be a railing, a wall or open', () => {
  const el = named('Enclosed stairs, walls both sides', { tall: 2.7 });
  const plan = Stairs.layout(el);
  assert.strictEqual(plan.walls.length, 2);
  assert.ok(plan.rails.length === 2 && plan.rails.every((r) => r.wall), 'a handrail on each wall');
  const open = Stairs.layout({ ...el, stair: { ...el.stair, rail: 'none', walls: 'none' } });
  assert.deepStrictEqual([open.walls.length, open.rails.length], [0, 0]);
  assert.strictEqual(Stairs.layout(named('Straight stairs', { tall: 2.7 })).walls.length, 0);
  const Mesh = require('../js/mesh3d.js'), size = (stair) => Mesh.build([{ ...el, stair }], {}).solid.length;
  assert.notStrictEqual(size({ style: 'wood' }), size({ style: 'slats' }));
  assert.notStrictEqual(size({ walls: 'both' }), size({ walls: 'none' }));
});

test('moving the turn of an L stair keeps every tread the same depth and the top where it was', () => {
  const S = require('../js/stairs.js'), IN = 0.0254;
  const el = { type: 'stairs', style: 'l', c: { x: 1, y: 2 }, w: 60 * IN, h: 154.5 * IN, angle: 0, tall: 3, stair: { width: 39 * IN, steps: 16, tread: 10.5 * IN, split: 2, free: true } };
  const top = (e) => S.place(e, { x: e.w / 2 - 39 * IN / 2, y: e.h / 2 });
  const next = S.turnAfter(el, 3), turn = S.turning(next);
  assert.strictEqual(turn.before, 3);
  assert.strictEqual(turn.after, 12);
  assert.ok(Math.abs(turn.going - 10.5 * IN) < 1e-6);
  assert.ok(Math.abs(next.w - 70.5 * IN) < 1e-6);
  assert.ok(Math.abs(top(next).x - top(el).x) < 1e-6 && Math.abs(top(next).y - top(el).y) < 1e-6);
});

test('nosed treads still cover every part of every staircase, so no gap shows beside or behind one', () => {
  const inside = (p, poly) => poly.reduce((c, a, i) => {
    const b = poly[(i + poly.length - 1) % poly.length];
    return (a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x ? !c : c;
  }, false);
  for (const entry of shapes) for (const turned of [{}, { down: true }, { reverse: true }]) for (const grown of [1, 1.6]) {
    const base = make(entry), el = { ...base, w: base.w * grown, h: base.h * grown, stair: { ...base.stair, ...turned, nosing: true } };
    const treads = [];
    let wanted = false;
    const kit = { C: {}, prism: (pts) => { if (wanted) treads.push(pts); }, beam() {}, stroke() {},
      piece: (id, fn) => { wanted = id === 'treads'; if (wanted) fn(); wanted = false; } };
    for (const s of Stairs.solid(el, kit).steps) {
      const xs = s.poly.map((p) => p.x), ys = s.poly.map((p) => p.y);
      for (let x = Math.min(...xs) + 0.0031; x < Math.max(...xs); x += 0.012) for (let y = Math.min(...ys) + 0.0037; y < Math.max(...ys); y += 0.012) {
        const p = { x, y };
        if (inside(p, s.poly)) assert.ok(treads.some((q) => inside(p, q)), `${entry.name} has a gap at step ${s.k}`);
      }
    }
  }
});

test('a wall handrail drops the jogs of the steps and keeps its real corners', () => {
  const S = require('../js/stairs.js');
  const line = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0.04, z: 0.7 }, { x: 2, y: 0, z: 1.4 }, { x: 2, y: 1, z: 2.1 }];
  assert.deepStrictEqual(S.straightened(line), [line[0], line[2], line[3]]);
});
