const test = require('node:test');
const assert = require('node:assert');
const St = require('../js/stairs.js');
const Opt = require('../js/stairopt.js');
const Checks = require('../js/checks.js');

const IN = 0.0254;
// the worked example: 9 ft ceiling, 11 13/16" of floor structure, 16 risers, 39" wide, 10.5" treads
const climb = (108 + 11.8125) * IN, slab = 11.8125 * IN, limit = climb - slab - 1.95;
const example = (split) => ({
  id: 's', type: 'stairs', style: 'winder', c: { x: 0, y: 0 }, angle: 0,
  w: split * 10.5 * IN + 39 * IN, h: (13 - split) * 10.5 * IN + 39 * IN,
  stair: { width: 39 * IN, steps: 16, tread: 10.5 * IN, split, free: true },
});
const ctx = { climb, slab };
const inches = (m) => m / IN;

test('the example stair has the drawn step count, runs and size', () => {
  const el = example(2), plan = St.layout({ ...el, tall: climb });
  assert.strictEqual(plan.risers, 16);
  assert.ok(Math.abs(inches(plan.rise) - 7.49) < 0.005);
  assert.ok(Math.abs(inches(St.depthOf(plan)) - 10.5) < 1e-6);
  assert.strictEqual(plan.steps.filter((s) => s.flight).length, 13);
  assert.ok(Math.abs(inches(el.w) - 60) < 1e-6 && Math.abs(inches(el.h) - 154.5) < 1e-6);
  const dims = St.dims(el);
  assert.ok(Math.abs(inches(dims.runs[0].length) - 21) < 1e-6 && Math.abs(inches(dims.runs[1].length) - 115.5) < 1e-6);
});

test('headroom is measured from the sloped line over the nosings, not from the top of each step', () => {
  const plan = St.layout({ ...example(1), tall: climb });
  // the third winder starts at four risers, within the limit, but the line above it rises to five
  const third = St.slices(plan).filter((s) => s.k === 4);
  assert.ok(third[0].high < limit + plan.rise / 8 && Math.max(...third.map((s) => s.high)) > limit);
  const measured = Opt.measure(example(1), ctx);
  assert.ok(measured.headroom >= 1.95 - 1e-6, `${measured.headroom}`);
});

test('the built floor never has less than the code headroom under it', () => {
  for (const split of [0, 1, 2, 5]) {
    const stair = { ...example(split), tall: climb }, rect = St.cover(stair, limit);
    const floor = { id: 'f', type: 'furniture', style: 'floorfill', angle: 0, ...rect };
    const said = Checks.warnings([floor], { below: { elements: [stair], climb, slab }, describe: () => ({ name: 'floor', group: '' }), len: (m) => m.toFixed(3) });
    assert.deepStrictEqual(said, [], `split ${split}`);
  }
});

test('floor over the whole winder section of the 1-tread layout is short of headroom, and says by how much', () => {
  const stair = { ...example(1), tall: climb };
  const plan = St.layout(stair), turnEnd = St.place(stair, plan.steps[3].left.at(-1));
  const foot = St.place(stair, plan.steps[0].left[0]);
  const floor = { id: 'f', type: 'furniture', style: 'floorfill', angle: 0, c: { x: (turnEnd.x + foot.x) / 2, y: 0 }, w: 0, h: 0 };
  const pts = plan.steps.slice(0, 4).flatMap((s) => s.poly.map((p) => St.place(stair, p)));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  Object.assign(floor, { c: { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
  const said = Checks.warnings([floor], { below: { elements: [stair], climb, slab }, describe: () => ({ name: 'floor', group: '' }), len: (m) => m.toFixed(2) });
  assert.match(said[0].text, /Only 1\.(79|80) of headroom.*0\.1[56] short of the 1\.95/);
});

test('winders right at the foot give more floor than either drawn layout', () => {
  const [drawn, improved, best] = [2, 1, 0].map((split) => Opt.measure(example(split), ctx));
  assert.ok(improved.opening < drawn.opening);
  assert.ok(best.opening < improved.opening);
  assert.strictEqual(St.layout({ ...example(0), tall: climb }).steps.filter((s) => s.flight).length, 13);
});

test('the optimizer keeps the top where it is, meets code and finds less opening', () => {
  const stair = example(2);
  const out = Opt.optimize(stair, { climb, slab, mode: 'upper', every: true });
  assert.ok(out.options.length >= 3);
  for (const o of out.options) {
    assert.ok(Math.hypot(o.top.x - out.now.top.x, o.top.y - out.now.top.y) < 1e-6);
    assert.ok(o.topWay.x * out.now.topWay.x + o.topWay.y * out.now.topWay.y > 0.9999);
    assert.deepStrictEqual(St.faults(o.plan), []);
    assert.strictEqual(o.plan.risers, 16);
    assert.ok(Math.abs(o.plan.o.width - 39 * IN) < 1e-9);
    assert.ok(o.headroom >= 1.95 - 1e-6);
  }
  assert.ok(out.options[0].gain > 0.1, `${out.options[0].gain}`);
});

test('a locked tread depth is kept', () => {
  const out = Opt.optimize(example(2), { climb, slab, keep: { tread: true } });
  for (const o of out.options) assert.ok(Math.abs(o.going - 10.5 * IN) < 1e-3);
});

test('layouts that would leave the room or hit a wall are not offered', () => {
  const stair = example(2), pts = Opt.measure(stair, ctx).polys.flat();
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  // a room that only just holds the stair, with space to get on at its foot
  const [x0, x1, y0, y1] = [Math.min(...xs) - 1.1, Math.max(...xs) + 0.15, Math.min(...ys) - 0.15, Math.max(...ys) + 0.15];
  const room = { id: 'r', type: 'room', pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] };
  const out = Opt.optimize(stair, { elements: [room, stair], climb, slab });
  for (const o of out.options) for (const p of o.polys.flat()) assert.ok(p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1);
  assert.ok(out.blocked.outside + (out.blocked.walls || 0) > 0);
});

test('straight, L and U stairs can all be started from', () => {
  for (const [style, w, h] of [['', 4, 1], ['l', 2.8, 2.8], ['u', 2.8, 2]]) {
    const out = Opt.optimize({ id: 's', type: 'stairs', style, c: { x: 0, y: 0 }, w, h, angle: 0.7, stair: {} }, { climb: 2.7, slab: 0.3, every: true });
    assert.ok(out.options.length, style);
  }
});

test('what cannot be worked out says why', () => {
  assert.match(Opt.optimize({ ...example(2), stair: { down: true } }, ctx).why, /go up/);
  assert.match(Opt.optimize({ ...example(2), stair: { width: 0.7, split: 2 } }, ctx).why, /narrower/);
});

test('floor carried round the turn is cut to its shape, and built that way in 3D', () => {
  const Mesh = require('../js/mesh3d.js');
  const stair = { ...example(2), tall: climb }, rect = St.cover(stair, 1.3);
  assert.ok(rect.shape.length >= 6, 'an L, not a box');
  const floor = { id: 'f', type: 'furniture', style: 'floorfill', angle: 0, ...rect };
  const pts = St.floorShape(floor);
  const size = Math.abs(pts.reduce((t, p, i) => t + p.x * pts[(i + 1) % pts.length].y - pts[(i + 1) % pts.length].x * p.y, 0)) / 2;
  assert.ok(size < rect.w * rect.h - 0.1);
  const room = { id: 'r', type: 'room', layer: 'l', pts: [{ x: -4, y: -4 }, { x: 4, y: -4 }, { x: 4, y: 4 }, { x: -4, y: 4 }] };
  const hole = St.layout(stair).steps.map((s) => s.poly.map((p) => St.place(stair, p)));
  const open = Mesh.build([room], { holes: hole }), built = Mesh.build([room, floor], { holes: hole });
  assert.notStrictEqual(built.solid.length, open.solid.length);
  const said = Checks.warnings([floor], { below: { elements: [stair], climb: climb + 0.7, slab }, describe: () => ({ name: 'floor', group: '' }), len: (m) => m.toFixed(2) });
  assert.deepStrictEqual(said.filter((w) => /closes off/.test(w.text)), []);
});

const SQFT = 0.0929;

test('small gains and long moves are not put forward, and the present stair can be the answer', () => {
  const stair = example(2);
  const out = Opt.optimize(stair, { climb, slab, maxMove: 12 * IN, prefs: { tread: 10.5 * IN, rise: 0.191 } });
  for (const o of out.options) {
    assert.ok(o.benefits.length, 'a benefit it can name');
    assert.ok(o.moved <= 12.3 * IN, `${o.moved}`);
    assert.ok(o.going >= 10.5 * IN - 1e-3, 'no shaving the tread down');
    assert.ok(o.net > 0.05 || o.comfortChange >= 0.15);
  }
  for (const o of out.others) assert.ok(o.going >= 10.5 * IN - 1e-3);
  if (!out.options.length) assert.match(out.why, /already the best practical layout/);
  const one = Opt.compare({ ...out.now, opening: out.now.opening - SQFT, moved: 0, strips: 0 }, out.now);
  assert.deepStrictEqual(one.benefits, [], 'one square foot is not a benefit');
});

test('climbing is called easy only when it is', () => {
  const now = Opt.measure(example(2), ctx);
  assert.notStrictEqual(Opt.comfortOf(now).label, 'Easy', 'winders and 7.49 in risers');
  assert.strictEqual(Opt.comfortOf({ plan: { rise: 0.178 }, going: 0.279, winders: 0 }).label, 'Easy');
  assert.strictEqual(Opt.comfortOf({ plan: { rise: 0.199 }, going: 0.255, winders: 0 }).label, 'Steep or tight');
});

test('a layout that would open the floor under furniture upstairs is refused', () => {
  const stair = example(2);
  const free = Opt.optimize(stair, { climb, slab, every: true });
  const top = free.options[0];
  const spot = top.polys[0].reduce((t, p) => ({ x: t.x + p.x / 4, y: t.y + p.y / 4 }), { x: 0, y: 0 });
  const chest = { id: 'c', type: 'wardrobe', c: spot, w: 0.4, h: 0.4, angle: 0 };
  const out = Opt.optimize(stair, { climb, slab, every: true, above: [chest], blocks: () => true });
  const now = Opt.measure(stair, ctx);
  const inNow = now.polys.reduce((t, p) => t + St.shared([{ x: spot.x - 0.2, y: spot.y - 0.2 }, { x: spot.x + 0.2, y: spot.y - 0.2 }, { x: spot.x + 0.2, y: spot.y + 0.2 }, { x: spot.x - 0.2, y: spot.y + 0.2 }], p), 0);
  if (inNow < 0.01) assert.ok(!out.options.some((o) => Math.hypot(o.foot.x - top.foot.x, o.foot.y - top.foot.y) < 0.01 && o.el.style === top.el.style && o.el.stair.split === top.el.stair.split && !o.cover));
  assert.ok(out.tried > 0);
});

test('with the top unlocked the foot can be the thing that stays', () => {
  const stair = example(2);
  const out = Opt.optimize(stair, { climb, slab, keep: { top: false, foot: true }, every: true });
  for (const o of out.options) assert.ok(Math.hypot(o.foot.x - out.now.foot.x, o.foot.y - out.now.foot.y) <= 0.081);
});

test('extension shapes: rectangle inside orthogonal inside the most that fits', () => {
  const Shape = require('../js/floorshape.js');
  const stair = example(2), c = { climb: climb + 0.45, slab };
  const size = (mode, more) => Shape.extend(stair, c, { mode, ...more });
  const full = size('polygon'), rect = size('rect'), ortho = size('ortho');
  assert.ok(rect.area <= ortho.area + 0.01 && ortho.area <= full.area + 0.01, `${rect.area} ${ortho.area} ${full.area}`);
  assert.ok(!rect.rect.shape, 'a plain rectangle');
  const auto = size('auto');
  assert.ok(full.area - auto.area < Shape.NEAR + 0.01);
  const fits = size('size', { w: 0.6, d: 0.5 }), over = size('size', { w: 3, d: 3 });
  assert.ok(fits.fits && Math.abs(fits.rect.w - 0.6) < 0.01 && Math.abs(fits.rect.h - 0.5) < 0.01);
  assert.ok(!over.fits && over.short > 1);
  const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  const pts = St.floorShape(rect.rect), x = Math.min(...pts.map((p) => p.x)), y = Math.min(...pts.map((p) => p.y));
  assert.ok(size('drawn', { target: box(x + 0.02, y + 0.02, 0.4, 0.4) }).fits);
  assert.ok(!size('drawn', { target: box(x - 2, y - 2, 6, 8) }).fits);
});
