const test = require('node:test');
const assert = require('node:assert');
const Floors = require('../js/floors.js');
const Mesh = require('../js/mesh3d.js');
const Lib = require('../js/library.js');
const Model = require('../js/model.js');

const room = { id: 'r', type: 'room', layer: 't', pts: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 4 }, { x: 0, y: 4 }] };
const start = () => ({ floors: [], floor: 'g', elements: [room], layers: [Model.newLayer('Plan')], active: '', wallHeight: 2.7 });
const more = (state, options) => ({ ...state, ...Floors.add(state, { uid: Model.uid, newLayer: Model.newLayer, ...options }) });

test('a plan without floors is one ground floor, 36 inches above the yard', () => {
  const floors = Floors.all(start());
  assert.deepStrictEqual([floors.length, floors[0].id, floors[0].height], [1, 'g', 2.7]);
  assert.deepStrictEqual(Floors.levels(floors), [0.9144]);
  assert.ok(Math.abs(Floors.climb(start()) - 3.0651) < 1e-9); // to the next level, not just the ceiling
});

test('floors stack by ceiling height and floor thickness, and each keeps its own drawing', () => {
  let state = more(start(), { copy: true });
  assert.strictEqual(state.elements.length, 1);
  assert.notStrictEqual(state.elements[0].id, 'r');
  state = more(state, { below: true });
  const floors = Floors.all(state), at = Floors.levels(floors);
  assert.deepStrictEqual(floors.map((f) => f.name), ['Basement', 'Ground floor', 'First floor']);
  assert.deepStrictEqual(at.map((y) => +y.toFixed(4)), [-2.1507, 0.9144, 3.9795]); // ceiling height and a 14 3/8 in floor apart
  assert.ok(Math.abs(Floors.climbIn(floors, 'g') - 3.0651) < 1e-9);
  assert.strictEqual(Floors.everything(state).length, 2);
  const ground = { ...state, ...Floors.switchTo(state, 'g') };
  assert.strictEqual(ground.elements[0].id, 'r');
  assert.strictEqual(Floors.everything(ground).length, 2);
});

test('an elevation can be set by hand, and a floor other than the ground can go', () => {
  let state = more(start(), {});
  const upper = state.floor;
  state = { ...state, ...Floors.set(state, upper, { elev: 3.5 }) };
  assert.deepStrictEqual(Floors.levels(Floors.all(state)), [0.9144, 3.5]);
  state = { ...state, ...Floors.set(state, upper, { elev: undefined }) };
  assert.deepStrictEqual(Floors.levels(Floors.all(state)).map((y) => +y.toFixed(4)), [0.9144, 3.9795]);
  state = { ...state, ...Floors.remove(state, upper) };
  assert.deepStrictEqual([state.floor, state.floors.length, state.elements.length], ['g', 1, 1]);
  assert.strictEqual(Floors.remove(state, 'g').floors.length, 1);
});

test('floors are stacked in 3D with the one being drawn at height nought', () => {
  const state = more(start(), { copy: true }), floors = Floors.all(state);
  const all = Mesh.stack(floors, { current: state.floor, show: 'all' });
  assert.ok(Math.abs(all.min[1] + 3.9795) < 0.01); // the yard lies 3.07 m down to the ground floor and 0.91 m more
  assert.ok(all.solid.every(Number.isFinite));
  assert.ok(Mesh.stack(floors, { current: state.floor, show: 'this' }).min[1] > -0.38);
});

test('a stair that goes down is built below its floor, open to it and to the floor below', () => {
  const flight = { id: 's', type: 'stairs', layer: 'a', c: { x: 0, y: 0 }, w: 3.6, h: 1, angle: 0, stair: { down: true } };
  const floors = [
    { id: 'b', height: 2.4, elements: [], layers: [] },
    { id: 'g', height: 2.4, elements: [flight], layers: [] },
  ];
  const mesh = Mesh.stack(floors, { current: 'g', show: 'all' });
  assert.ok(mesh.min[1] < -2.5, `it reaches the basement, not ${mesh.min[1]}`);
  assert.ok(mesh.max[1] < 1.2, `only its rail stands above the floor, not ${mesh.max[1]}`);
  // seen from the basement alone, the flight from above is still there
  const below = Mesh.stack(floors, { current: 'b', show: 'this' });
  assert.ok(below.max[1] > 2.4 && below.solid.length > 0);
});

test('stairs cut an opening in the floor above', () => {
  const square = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }];
  const size = (pieces) => pieces.reduce((sum, p) => sum + Math.abs(p.reduce((t, a, i) => t + a.x * p[(i + 1) % p.length].y - a.y * p[(i + 1) % p.length].x, 0)) / 2, 0);
  const hole = [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 3 }, { x: 1, y: 3 }];
  assert.ok(Math.abs(size(Mesh.cut(square, [hole])) - 14) < 1e-9);
  assert.ok(Math.abs(size(Mesh.cut(square, [hole.slice().reverse()])) - 14) < 1e-9);
  assert.strictEqual(Mesh.cut(square, [hole.map((p) => ({ x: p.x + 10, y: p.y }))]), null);
});

test('a countertop can be made thicker or thinner', () => {
  const island = { ...Lib.make(Lib.ITEMS.find((i) => i.name === 'Island'), { x: 0, y: 0 }), id: 'i', layer: 't', angle: 0 };
  assert.ok(Mesh.hasTop(island));
  assert.ok(!Mesh.hasTop({ ...Lib.make(Lib.ITEMS.find((i) => i.name === 'Armchair'), { x: 0, y: 0 }), angle: 0 }));
  const lowest = (th) => {
    const solid = Mesh.build([{ ...island, topThick: th }]).solid;
    const marble = [0xeb / 255];
    let y = Infinity;
    for (let i = 0; i < solid.length; i += 10) if (Math.abs(solid[i + 6] - marble[0]) < 1e-3 && solid[i + 1] > 0.5) y = Math.min(y, solid[i + 1]);
    return y;
  };
  assert.ok(lowest(0.08) < lowest(0.02) - 0.05);
});

test('matching stairs stack under and over, adding the floors they need', () => {
  let n = 0;
  const opts = { usual: 2.7, uid: () => `n${++n}`, newLayer: Model.newLayer };
  const stair = { id: 's', layer: 't', ...Lib.make(Lib.ITEMS.find((i) => i.type === 'stairs'), { x: 0, y: 0 }) };
  const state = { ...start(), elements: [room, stair] };

  const under = Floors.stack(state, 's', 'under', opts);
  assert.deepStrictEqual(under.added, ['Basement']);
  assert.strictEqual(under.patch.floor, 'g'); // still drawing the same floor
  const basement = under.patch.floors[0];
  assert.deepStrictEqual(basement.elements.filter((e) => e.type === 'stairs').map((e) => e.c), [stair.c]);
  assert.ok(Floors.stack({ ...state, ...under.patch }, 's', 'under', opts).already);

  const over = Floors.stack(state, 's', 'over', opts);
  assert.strictEqual(over.added.length, 2);
  assert.strictEqual(over.patch.floors[1].elements.filter((e) => e.type === 'stairs').length, 1);
});

test('stairs going down get a flight going up over them, climbing the same way', () => {
  let n = 0;
  const opts = { usual: 2.7, uid: () => `n${++n}`, newLayer: Model.newLayer };
  const made = Lib.make(Lib.ITEMS.find((i) => i.type === 'stairs'), { x: 0, y: 0 });
  const stair = { id: 's', layer: 't', ...made, stair: { ...made.stair, down: true } };
  const got = Floors.stack({ ...start(), elements: [room, stair] }, 's', 'over', opts);
  assert.strictEqual(got.added.length, 0);
  assert.strictEqual(got.made.stair.down, undefined);
  const Stairs = require('../js/stairs.js');
  Stairs.setCeiling(2.7, 2.7);
  assert.deepStrictEqual(Stairs.layout(got.made).steps[0].poly, Stairs.layout(stair).steps[0].poly);
  assert.strictEqual(Floors.stack({ ...start(), elements: [room, stair] }, 's', 'under', opts), null);
});
