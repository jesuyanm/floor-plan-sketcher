/* Run with: node --test tests/grade.test.js */
const test = require('node:test');
const assert = require('node:assert');
const Grade = require('../js/grade.js');
const Lot = require('../js/lot.js');
const Elevation = require('../js/elevation.js');
const Mesh3D = require('../js/mesh3d.js');

const room = (id) => ({ id, type: 'room', layer: 'l1', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 0, y: 8 }] });
const window_ = (id, y, lift) => ({ id, type: 'window', layer: 'l1', a: { x: 3, y }, b: { x: 4.5, y }, lift, tall: 0.6 });
// a basement whose floor is 2.2 m below the usual ground, with a high window in the front and one in the back
const house = () => [
  { id: 'b', name: 'Basement', height: 2.4, elev: -2.2, elements: [room('rb'), window_('front', 8, 1.6), window_('back', 0, 1.6)], layers: [] },
  { id: 'g', name: 'Ground floor', height: 2.7, elev: 0.5, elements: [room('rg')], layers: [] },
];
const slope = { tl: -2, tr: -2, br: 0, bl: 0 };

test('levels are read safely, and level ground is the same as none', () => {
  assert.equal(Grade.clean(null), null);
  assert.equal(Grade.clean({ tl: 0 }), null);
  assert.deepEqual(Grade.clean({ tl: -99, tr: 'x', br: 1 }), { tl: -8, tr: 0, br: 1, bl: 0 });
});

test('the ground runs straight between the corners and holds beyond the house', () => {
  const around = Grade.box(house());
  assert.deepEqual(around, { x0: 0, x1: 10, y0: 0, y1: 8 });
  assert.equal(Grade.at(slope, around, { x: 5, y: 4 }), -1);
  assert.equal(Grade.at(slope, around, { x: 5, y: -20 }), -2);
  assert.equal(Grade.at(slope, around, { x: 5, y: 30 }), 0);
  assert.equal(Grade.at(null, around, { x: 5, y: 0 }), 0);
});

test('a window below the ground is flagged, and no longer once the ground on that side is lower', () => {
  const level = Grade.check(house(), null);
  assert.deepEqual(level.map((f) => f.id).sort(), ['back', 'front']);
  assert.deepEqual(Grade.check(house(), slope).map((f) => f.id), ['front']);
  assert.ok(Grade.check(house(), { tl: 1, tr: 1, br: 1, bl: 1 }).some((f) => f.kind === 'soil'));
});

test('wells are only asked for where the ground actually covers the window', () => {
  const floors = house();
  assert.deepEqual(Lot.wells(floors).map((w) => w.id).sort(), ['back', 'front']);
  floors.grade = slope;
  assert.deepEqual(Lot.wells(floors).map((w) => w.id), ['front']);
});

test('elevations draw the ground that faces the viewer, and the drawing is not changed by it', () => {
  const floors = house(), before = JSON.stringify(floors);
  const pages = (grade) => Elevation.build(floors, { sets: ['elevations', 'sections'], grade });
  const flat = pages(null), sloped = pages(slope);
  assert.equal(flat.length, sloped.length);
  assert.equal(flat[0].svg, sloped[0].svg, 'the front, where the ground is still level');
  assert.notEqual(flat[2].svg, sloped[2].svg, 'the back, which was lowered');
  assert.ok(sloped[0].notes.some((n) => /window/.test(n)));
  assert.equal(JSON.stringify(floors), before);
});

test('3D banks the ground against the house only when levels are given', () => {
  const floors = house();
  const draw = (grade) => Mesh3D.stack(floors, { current: 'g', show: 'this floor only', usual: 0.14, grade });
  const flat = draw(null), sloped = draw(slope);
  assert.ok(sloped.solid.length > flat.solid.length);
  assert.ok(sloped.min[1] < flat.min[1] - 1, 'the yard is laid at the lowest level');
});

test('a window well follows its window, is only drawn when asked for, and clears the ground flag', () => {
  const room = { id: 1, type: 'room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] };
  const win = { id: 2, type: 'window', a: { x: 1, y: 0 }, b: { x: 2.2, y: 0 }, lift: 1.5, tall: 0.6 };
  const floors = (extra) => [{ id: 'b', height: 2.4, elements: [room, { ...win, ...extra }] }, { id: 'g', height: 2.7, elements: [room] }];
  assert.deepEqual(Grade.wells(floors({}), null), []);
  assert.ok(Grade.check(floors({}), null).some((f) => f.id === 2));
  const [well] = Grade.wells(floors({ well: { shape: 'rect', out: 1, side: 0.2, drop: 0.2 } }), null);
  assert.ok(well.dug);
  assert.deepEqual([Math.min(...well.ring.map((p) => p.x)), Math.max(...well.ring.map((p) => p.x))].map((v) => +v.toFixed(2)), [0.8, 2.4]);
  assert.equal(+Math.min(...well.ring.map((p) => p.y)).toFixed(2), -1.07); // outward, beyond the wall's face
  assert.ok(!Grade.check(floors({ well: {} }), null).some((f) => f.id === 2));
  assert.equal(Grade.wellOf({ type: 'window', well: { out: 99, shape: '<x>', material: '__proto__' } }).material, 'steel');
  assert.equal(Grade.wellOf({ type: 'door', well: {} }), null);
  for (const shape of Grade.SHAPES) assert.ok(Grade.wells(floors({ well: { shape } }), null)[0].ring.length >= 4);
});

test('a well reaches the site plan, the elevation and the 3D view', () => {
  const plain = house(), dug = house();
  for (const e of dug[0].elements) if (e.type === 'window') e.well = { shape: 'round' };
  assert.equal(Lot.wells(dug).filter((w) => w.drawn).length, 2);
  assert.equal(Lot.wells(dug).length, Lot.wells(plain).length);
  assert.ok(Elevation.build(dug, {})[0].svg.length > Elevation.build(plain, {})[0].svg.length);
  const count = (floors) => Mesh3D.stack(floors, { current: 'g', show: 'all' }).solid.length;
  assert.ok(count(dug) > count(plain));
  assert.ok(Mesh3D.stack(dug, { current: 'g', show: 'all' }).solid.every(Number.isFinite), 'every corner has a real place and colour');
});

test('an outside stairwell climbs from its door to the ground and shows in every view', () => {
  const room = { id: 1, type: 'room', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 0, y: 8 }] };
  const door = { id: 2, type: 'door', a: { x: 4, y: 0 }, b: { x: 4.9, y: 0 } };
  const floors = (stairwell) => [{ id: 'b', height: 2.4, elev: -2.1, elements: [room, stairwell ? { ...door, stairwell } : door] }, { id: 'g', height: 2.7, elev: 0.6, elements: [{ ...room, id: 3 }] }];
  assert.deepEqual(Grade.wells(floors(), null), []);
  assert.ok(Grade.check(floors(), null).some((f) => f.kind === 'low-door'));
  assert.ok(!Grade.check(floors({}), null).some((f) => f.kind === 'low-door'));
  for (const turn of Grade.TURNS) {
    const [w] = Grade.wells(floors({ turn }), null);
    assert.ok(w.rise <= 0.19 + 1e-9);
    assert.equal(+(w.rise * w.count).toFixed(3), 2.1);
    assert.equal(w.steps.length, w.count - 1);
    assert.ok(w.ring.every((p) => p.y < 0), `${turn} stays outside the house`);
    const built = Mesh3D.stack(floors({ turn }), { current: 'g', show: 'all' }).solid;
    assert.ok(built.every(Number.isFinite) && built.length > Mesh3D.stack(floors(), { current: 'g', show: 'all' }).solid.length);
    assert.ok(Lot.wells(floors({ turn })).some((o) => o.drawn && o.steps.length));
  }
  const left = Grade.wells(floors({ turn: 'left' }), null)[0], right = Grade.wells(floors({ turn: 'right' }), null)[0];
  assert.ok(Math.max(...left.ring.map((p) => p.x)) !== Math.max(...right.ring.map((p) => p.x)));
});

test('an outside stairwell can be walked down from the yard to the basement door, and back', () => {
  const Walk = require('../js/walk.js');
  const room = { id: 1, type: 'room', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 0, y: 8 }] };
  const door = { id: 2, type: 'door', a: { x: 4, y: 0 }, b: { x: 4.9, y: 0 }, stairwell: { turn: 'out' } };
  const floors = [{ id: 'b', height: 2.4, elev: -2.1, elements: [room, door] }, { id: 'g', height: 2.7, elev: 0.6, elements: [{ ...room, id: 3 }] }];
  const up = Mesh3D.stack(floors, { current: 'g', show: 'all' }).walk;
  // from the yard beyond the top step, straight towards the house
  const [x, y, foot] = up.move(4.45, -6, 4.45, -0.12, 0.12, up.yard.y);
  assert.ok(Math.abs(foot + 2.7) < 1e-6, `ends at the basement floor, not ${foot}`);
  const [entry] = up.portals;
  assert.ok(entry.way === -1 && Walk.onRing(entry.ring, x, y), 'standing by the door');
  const down = Mesh3D.stack(floors, { current: 'b', show: 'all' }).walk;
  assert.equal(down.portals[0].way, 1);
  assert.ok(!Walk.onRing(down.portals[0].ring, x, y), 'arriving does not send you straight back');
  assert.ok(Walk.onRing(down.portals[0].ring, 4.45, -0.8));
  // nobody steps off the top of the retaining wall into the pit
  const [sx] = up.move(2.5, -0.6, 4.45, -0.6, 0.12, up.yard.y);
  assert.ok(sx < 4);
});

test('extra points bend one side of the ground and leave the others as they were', () => {
  const box = { x0: 0, x1: 10, y0: 0, y1: 8 };
  const plain = { tl: 0, tr: 0, br: -1, bl: -1 };
  const grade = Grade.clean({ ...plain, points: [{ side: 'top', t: 0.5, z: -2 }] });
  assert.strictEqual(Grade.at(grade, box, { x: 5, y: 0 }), -2, 'the point itself');
  assert.strictEqual(Grade.at(grade, box, { x: 2.5, y: 0 }), -1, 'straight from the corner to it');
  assert.strictEqual(Grade.at(grade, box, { x: 5, y: 8 }), -1, 'the other side is not touched');
  assert.strictEqual(Grade.at(grade, box, { x: 0, y: 4 }), -0.5, 'nor the end sides');
  assert.strictEqual(Grade.lowest(grade), -2);
  assert.strictEqual(Grade.at(Grade.clean(plain), box, { x: 5, y: 0 }), 0, 'without points it is as before');
  assert.deepStrictEqual(Grade.clean(plain), plain, 'and is saved as before');
});

test('the ground never goes past the levels given, and bad points are dropped', () => {
  const box = { x0: 0, x1: 10, y0: 0, y1: 8 };
  const grade = Grade.clean({ points: ['top', 'bottom', 'left', 'right'].map((side) => ({ side, t: 0.5, z: -2 })).concat([{ side: 'roof', t: 0.5, z: 1 }, { side: 'top', t: 'x', z: 1 }]) });
  assert.strictEqual(grade.points.length, 4);
  assert.strictEqual(Grade.at(grade, box, { x: 5, y: 4 }), -2, 'the middle, where all four meet');
  assert.strictEqual(Grade.clean({ tl: 0, points: [] }), null);
});

test('a tall retaining wall piece is flagged for engineering, a low one is not', () => {
  const wall = (tall) => ({ id: `w${tall}`, type: 'item', style: 'retainwall', c: { x: 12, y: 3 }, w: 3, h: 0.3, tall });
  const floors = [{ id: 'g', name: 'Ground floor', height: 2.4, elements: [wall(0.9), wall(1.5)] }];
  const said = Grade.check(floors, null).filter((f) => f.kind === 'retaining');
  assert.deepStrictEqual(said.map((f) => f.id), ['w1.5']);
});

test('a retaining wall across a slope reaches the lowest ground under it and keeps its top', () => {
  const { footed } = require('../js/mesh3d.js');
  const wall = { type: 'furniture', style: 'retainwall', c: { x: 0, y: 0 }, w: 4, h: 0.3, tall: 1, angle: 0 };
  const slope = (p) => p.x * 0.1; // 0.4 m of fall along its length
  const { el, rise } = footed(wall, slope);
  assert.ok(Math.abs(rise + 0.2) < 1e-9);
  assert.ok(Math.abs(rise + el.tall - (slope(wall.c) + 1)) < 1e-9);
  assert.equal(wall.tall, 1, 'the plan is not changed');
  assert.equal(footed({ ...wall, style: 'planter' }, slope).rise, 0);
  assert.equal(footed(wall, () => 0.3).el, wall);
});

test('things in an uneven yard stand on the lawn as it is drawn: banked at the house, flat beyond', () => {
  const { yardSurface } = require('../js/mesh3d.js');
  const house = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 0, y: 8 }];
  const at = yardSurface([house], () => 1, 0); // a metre up against every wall, lowest level 0
  assert.equal(at({ x: 5, y: 8 }), 1);
  assert.equal(at({ x: 5, y: 9 }), 0.5);
  assert.equal(at({ x: 5, y: 14 }), 0);
  assert.equal(at({ x: 14, y: 4 }), 0);
});

test('walking a sloped yard follows the banked lawn', () => {
  const Walk = require('../js/walk.js');
  const walk = Walk.make([]);
  walk.yard = { y: -1, outside: [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 0, y: 8 }]], at: (x, y) => Math.max(-1, -0.2 - Math.max(0, y - 8) / 2) };
  assert.equal(walk.ground(5, 12), -1);
  assert.ok(Math.abs(walk.ground(5, 8.4) + 0.4) < 1e-9);
  const [, y, foot] = walk.move(5, 12, 5, 8.4, 0.12, -1); // up the bank to the wall
  assert.ok(Math.abs(y - 8.4) < 0.05 && Math.abs(foot + 0.4) < 0.05);
});

test('a flat surface out in a sloped yard is cut up and laid on the ground, with no gaps', () => {
  const { drape } = require('../js/mesh3d.js');
  const v = (x, z) => [x, 0.01, z, 0, 1, 0, 0.5, 0.5, 0.5, 1];
  const built = { solid: new Float32Array([...v(0, 0), ...v(3, 0), ...v(3, 6), ...v(0, 0), ...v(3, 6), ...v(0, 6)]), lines: new Float32Array([...v(0, 0), ...v(0, 6)]) };
  const slope = (p) => Math.max(0, 1 - p.y / 2);
  const laid = drape(built, slope);
  const area = (list) => { let sum = 0; for (let i = 0; i < list.length; i += 30) { const [ax, az, bx, bz, cx, cz] = [0, 2, 10, 12, 20, 22].map((k) => list[i + k]); sum += Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2; } return sum; };
  assert.ok(Math.abs(area(laid.solid) - 18) < 1e-5);
  for (const list of [laid.solid, laid.lines]) for (let i = 0; i < list.length; i += 10) assert.ok(Math.abs(list[i + 1] - 0.01 - slope({ x: list[i], y: list[i + 2] })) < 1e-5);
  assert.ok(laid.lines.length > built.lines.length);
  assert.equal(built.solid.length, 60, 'what was built is not changed');
});

test('a dip along one side is noted as a place water would collect, and an even slope is not', () => {
  const floors = [{ id: 'g', name: 'Ground floor', elements: [{ id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 0, y: 8 }] }] }];
  const notes = (grade) => Grade.check(floors, grade).filter((f) => f.kind === 'drainage');
  assert.equal(notes({ tl: 0, tr: 0, br: -1, bl: -1 }).length, 0);
  const [note] = notes({ tl: 0, tr: 0, br: 0, bl: 0, points: [{ side: 'top', t: 0.5, z: -0.6 }] });
  assert.ok(/top side/.test(note.text) && /not a drainage design/.test(note.text));
  assert.equal(notes({ tl: 0, tr: -1, br: -1, bl: 0, points: [{ side: 'top', t: 0.5, z: -0.5 }] }).length, 0);
});
