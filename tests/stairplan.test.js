const test = require('node:test');
const assert = require('node:assert');
const St = require('../js/stairs.js');
const Opt = require('../js/stairopt.js');
const Plan = require('../js/stairplan.js');
const Eff = require('../js/efficiency.js');
const Checks = require('../js/checks.js');
const Fl = require('../js/floors.js');

const stair = (id, more = {}) => ({ id, type: 'stairs', style: '', c: { x: 0, y: 0 }, w: 4.2, h: 0.99, angle: 0, stair: { width: 0.99 }, ...more });
const floors = (lower, upper = [], more = []) => [
  { id: 'g', name: 'Ground floor', height: 2.74, elements: lower },
  { id: 'u', name: 'First floor', height: 2.74, slab: 0.3, elements: upper },
  ...more,
];
const make = (rect) => ({ id: 'fill', type: 'furniture', style: 'floorfill', c: rect.c, w: rect.w, h: rect.h, angle: rect.angle });
const built = (s) => {
  const all = floors([s]);
  return Plan.floorOver(s, Plan.flatFloor(s, Plan.span(all, 0, s)), [], make).elements[0];
};

test('a floor the program built follows its stair and the heights', () => {
  const s = stair('s'), fill = built(s);
  assert.strictEqual(Plan.refit(floors([s], [fill])), null, 'nothing to do while nothing changes');
  const moved = Plan.refit(floors([{ ...s, c: { x: 1, y: 0 } }], [fill]));
  assert.ok(Math.abs(moved[1][0].c.x - fill.c.x - 1) < 1e-6);
  const thinner = floors([s], [fill]);
  thinner[1].slab = 0.2;
  assert.ok(Plan.refit(thinner)[1][0].w > fill.w, 'less floor structure, more floor');
  assert.deepStrictEqual(Plan.refit(floors([], [fill]))[1], [], 'no stair, no floor over it');
  const byHand = { ...fill, w: fill.w + 0.3 };
  assert.strictEqual(Plan.refit(floors([{ ...s, c: { x: 1, y: 0 } }], [byHand])), null, 'a reshaped one is left alone');
});

test('extra headroom asked for leaves less floor', () => {
  const s = stair('s');
  assert.ok(built({ ...s, stair: { ...s.stair, margin: 0.1 } }).w < built(s).w);
});

test('the side section finds the lowest headroom and how far the floor can reach', () => {
  const s = stair('s'), ctx = Plan.span(floors([s]), 0, s), fill = built(s);
  const cut = Plan.section(s, ctx, [fill]);
  assert.strictEqual(cut.steps.length, St.layout({ ...s, tall: ctx.climb }).risers);
  assert.ok(cut.lowest.clear >= 1.95 - 0.03, `${cut.lowest.clear}`);
  assert.ok(Math.abs(cut.reach - fill.w) < 0.03, `${cut.reach} ${fill.w}`);
  const too = Plan.section(s, ctx, [{ ...fill, c: { x: fill.c.x + 0.6, y: 0 } }]);
  assert.ok(too.lowest.clear < 1.9);
  assert.ok(Plan.zones(s, ctx, 'headroom', [{ ...fill, c: { x: fill.c.x + 0.6, y: 0 } }]).some((z) => z.band === 'bad'));
  for (const what of ['floor', 'storage', 'walk']) assert.ok(Plan.zones(s, ctx, what).length, what);
});

test('a beam over the stairs is marked and keeps layouts from going under it', () => {
  const s = stair('s'), beam = { id: 'b', type: 'furniture', style: 'beam', c: { x: 1.5, y: 0 }, w: 0.2, h: 2, angle: 0, lift: 2.4 };
  const said = Checks.warnings([s, beam], { climb: 3.04, describe: () => ({ name: 'x', group: '' }), len: (m) => m.toFixed(2) });
  assert.ok(said.some((w) => /under this beam/.test(w.text)));
});

test('storage is measured, and a raised deck keeps the headroom', () => {
  const s = stair('s'), all = floors([s]), ctx = Plan.span(all, 0, s);
  const held = Plan.storage(s, ctx, ctx.upper);
  assert.ok(held.classes.full.area > 1 && held.classes.full.volume > 1.5);
  assert.ok(held.ideas.some((i) => /closet/.test(i.name)));
  assert.ok(held.decks.length);
  for (const d of held.decks) {
    const deck = { ...make(d.rect), ...d.rect, lift: d.lift, storage: true, over: 's' };
    const said = Checks.warnings([built(s), deck], { below: { elements: [s], climb: ctx.climb, slab: ctx.slab }, describe: () => ({ name: 'deck', group: '' }), len: (m) => m.toFixed(3) });
    assert.deepStrictEqual(said, [], `lift ${d.lift}`);
  }
});

test('stairs over stairs are found and judged together, keeping every top where it is', () => {
  const s1 = stair('a', { style: 'winder', w: 2.4, h: 4 }), s2 = stair('b', { style: 'winder', w: 2.4, h: 4 });
  const all = floors([s1], [s2], [{ id: 't', name: 'Second floor', height: 2.74, slab: 0.3, elements: [] }]);
  assert.strictEqual(Plan.chain(all).length, 2);
  const out = Plan.stack(all);
  for (const o of out.options) {
    assert.ok(o.opening + 0.5 * o.ground < out.now.opening + 0.5 * out.now.ground);
    o.parts.forEach((p, i) => assert.ok(Math.hypot(p.top.x - out.now.parts[i].top.x, p.top.y - out.now.parts[i].top.y) < 1e-6));
  }
  assert.ok(out.options.length || out.why);
  assert.match(Plan.stack(floors([s1])).why, /no stairs/);
});

test('locked choices are kept', () => {
  const s = stair('s', { style: 'winder', w: 2.4, h: 4 }), ctx = { climb: 3.04, slab: 0.3 };
  const now = Opt.measure(s, ctx);
  for (const o of Opt.optimize(s, { ...ctx, keep: { kind: true, hand: true } }).options) {
    assert.strictEqual(o.plan.kind, 'winder');
    assert.strictEqual(Opt.hand(o), Opt.hand(now));
  }
  for (const o of Opt.optimize(s, { ...ctx, keep: { size: true } }).options) assert.ok(o.footprint <= now.footprint + 0.05);
});

test('the floor plan check adds up areas and judges the starter home wishes', () => {
  const room = (id, label, x, w, h) => ({ id, type: 'room', label, pts: [{ x, y: 0 }, { x: x + w, y: 0 }, { x: x + w, y: h }, { x, y: h }] });
  const out = Eff.analyze(floors([room('h', 'Hall', 0, 0.8, 4), room('b', 'Bedroom', 2, 4, 4)]), { usual: 0.1 });
  assert.ok(out.totals.gross > out.totals.net && out.totals.net > out.totals.usable);
  const by = Object.fromEntries(out.wishes.map((w) => [w.label, w.state]));
  assert.strictEqual(by['Hallway clear width'], 'missed');
  assert.strictEqual(by['Other bedrooms, each way'], 'met');
  assert.strictEqual(by['Primary bedroom, one wall'], 'unknown');
  assert.strictEqual(by.Pantry, 'missed');
  assert.strictEqual(Fl.slabOf(floors([])[1]), 0.3);
});

test('a smaller floor can be asked for, and stays that size', () => {
  const s = stair('s'), all = floors([s]), ctx = Plan.span(all, 0, s);
  const size = (r) => r.w * r.h, full = Plan.flatFloor(s, ctx), half = Plan.flatFloor(s, ctx, size(full) / 2);
  assert.ok(Math.abs(size(half) - size(full) / 2) < 0.03);
  const fill = Plan.floorOver(s, half, [], make, { mode: 'area', area: size(full) / 2 }).elements[0];
  const moved = Plan.refit(floors([{ ...s, c: { x: 1, y: 0 } }], [fill]));
  assert.ok(Math.abs(size(moved[1][0]) - size(half)) < 0.03);
});

test('layouts can be asked to give at least so much floor, and say the most there is', () => {
  const s = stair('s', { style: 'winder', w: 2.4, h: 4 }), ctx = { climb: 3.04, slab: 0.3 };
  const out = Opt.optimize(s, { ...ctx, minFloor: 1.5 });
  assert.ok(out.options.length);
  for (const o of out.options) assert.ok(o.floor >= 1.48, `${o.floor}`);
  const none = Opt.optimize(s, { ...ctx, minFloor: 50 });
  assert.strictEqual(none.options.length, 0);
  assert.ok(none.most > 1.5);
});
