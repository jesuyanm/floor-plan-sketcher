'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Terrain = require('../js/terrain.js');
const Mesh3D = require('../js/mesh3d.js');

const room = { id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 6 }, { x: 0, y: 6 }] };
const point = (id, x, y, level) => ({ id, type: 'furniture', style: 'levelpoint', c: { x, y }, w: 0.6, h: 0.6, level });
const flat = (id, x, y, w, h, level) => ({ id, type: 'furniture', style: 'terrace', c: { x, y }, w, h, angle: 0, level });
const plan = (...extra) => [{ id: 'g', height: 2.7, elements: [room, ...extra] }];

test('plans without points or level areas have no terrain, so they are drawn as before', () => {
  assert.equal(Terrain.make(plan(), null), null);
  assert.equal(Terrain.make(plan(), { tl: 0, tr: 0, br: -1, bl: -1 }), null);
});

test('a point and a level area are held, the house keeps its own levels, and nothing overshoots', () => {
  const T = Terrain.make(plan(point('p', 4, 14, 1.5), flat('t', 14, 3, 3, 3, -1)), { tl: 0, tr: 0, br: -0.5, bl: -0.5 });
  assert.ok(Math.abs(T.at({ x: 4, y: 14 }) - 1.5) < 0.2, 'the point');
  assert.equal(T.at({ x: 14, y: 3 }), -1);
  assert.equal(T.at({ x: 15, y: 4 }), -1, 'flat right across');
  assert.ok(Math.abs(T.at({ x: 4, y: 6.08 }) + 0.5) < 0.1, 'against the back wall');
  assert.equal(T.lowest, -1);
  assert.equal(T.highest, 1.5);
  for (const v of T.z) assert.ok(v >= -1 && v <= 1.5);
  assert.equal(T.at({ x: 900, y: 900 }), 0, 'the surroundings stay at the usual level');
  assert.ok(T.dug && T.dug.x0 < 12.5 && T.dug.x1 > 15.5, 'the low ground is opened');
  // a smooth way up: no cell differs sharply from the next
  for (let y = 7; y < 13.5; y += 0.5) assert.ok(Math.abs(T.at({ x: 4, y: y + 0.5 }) - T.at({ x: 4, y })) < 0.45);
});

test('a retaining wall makes a step in the ground', () => {
  const marks = [flat('a', 4, 10, 8, 2, 1), flat('b', 4, 14, 8, 2, 0)];
  const across = (T) => T.at({ x: 4, y: 11.8 }) - T.at({ x: 4, y: 12.2 });
  const smooth = across(Terrain.make(plan(...marks), null));
  const wall = { id: 'w', type: 'furniture', style: 'retainwall', c: { x: 4, y: 12 }, w: 12, h: 0.3, angle: 0 };
  const stepped = across(Terrain.make(plan(...marks, wall), null));
  assert.ok(smooth < 0.4, `without the wall it is a slope (${smooth})`);
  assert.ok(stepped > 0.85, `with it, a step (${stepped})`);
});

test('the 3D view and walking use the same ground', () => {
  const floors = plan(point('p', 4, 12, 2));
  const got = Mesh3D.stack(floors, { current: 'g', show: 'all' });
  assert.ok(got.max[1] >= 2 - 0.2 || got.solid.some((v, i) => i % 10 === 1 && v > 1.7), 'the lawn rises to the point');
  assert.ok(got.solid.every(Number.isFinite));
  assert.ok(Math.abs(got.walk.yard.at(4, 12) - got.walk.yard.y - 2) < 0.2);
});

const slope = (house) => ({ v: 1, pts: [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 36 }, { x: 0, y: 36 }], house,
  grades: [[0, 0, -2], [12, 0, -2], [0, 36, 0], [12, 36, 0]].map(([x, y, was], i) => ({ id: `s${i}`, x, y, was, to: null })) });

test('the property\u2019s spot levels make a steady slope that stays put when the house moves or turns', () => {
  const read = (house) => {
    const lot = slope(house), T = Terrain.make(plan(), Terrain.against(plan(), lot, null), 0.14, lot);
    return (x, y) => T.at(Terrain.toPlan(house, { x, y }));
  };
  const a = read({ x: 2, y: 20, turn: 0 }), b = read({ x: 3, y: 8, turn: 0 }), c = read({ x: 10, y: 14, turn: 90 });
  for (const at of [a, b, c]) {
    for (const [x, y] of [[1, 1], [6, 35], [11, 4], [1, 30]]) assert.ok(Math.abs(at(x, y) - (-2 + y / 18)) < 0.1, `${x},${y}: ${at(x, y)}`);
  }
  // against the house the ground is the land's, wherever the house now stands
  assert.ok(Math.abs(Terrain.against(plan(), slope({ x: 2, y: 20, turn: 0 }), null).tl - (-2 + 20 / 18)) < 0.01);
  assert.ok(Math.abs(Terrain.against(plan(), slope({ x: 2, y: 2, turn: 0 }), null).tl - (-2 + 2 / 18)) < 0.01);
});

test('levels set on the house win, a level lot stays as before, and survey heights read from their reference', () => {
  const set = { tl: -1, tr: -1, br: 0, bl: 0 };
  assert.equal(Terrain.against(plan(), slope({ x: 2, y: 2, turn: 0 }), set).tl, -1);
  const level = { ...slope({ x: 0, y: 0, turn: 0 }), grades: [{ x: 1, y: 1, was: 0, to: null }] };
  assert.equal(Terrain.make(plan(), null, 0.14, level), null);
  const survey = { ...slope({ x: 0, y: 0, turn: 0 }), datum: 668.3, grades: [{ x: 1, y: 1, was: 667.3, to: 667.8 }] };
  assert.deepEqual(Terrain.spots(survey).map((g) => [g.was, g.to]), [[-1, -0.5]]);
});

test('terrain pieces stay on the land when the house is set elsewhere, unless tied to the house', () => {
  const from = { x: 2, y: 5, turn: 0 }, to = { x: 8, y: 20, turn: 90 };
  const pieces = [point('p', 4, 14, 1), { ...point('q', 1, 1, 1), tied: 'house' }, { ...flat('t', 14, 3, 3, 3, -1), style: 'sofa' }];
  const moved = Terrain.keepOnLand(pieces, from, to);
  const was = Terrain.toLot(from, pieces[0].c), now = Terrain.toLot(to, moved[0].c);
  assert.ok(Math.hypot(was.x - now.x, was.y - now.y) < 0.001);
  assert.ok(Math.abs(moved[0].angle + Math.PI / 2) < 1e-6);
  assert.equal(moved[1], pieces[1]);
  assert.equal(moved[2], pieces[2]);
  assert.equal(Terrain.keepOnLand(pieces, from, { ...from }), pieces);
});

test('the fall of a driveway is measured along it, and said to run to the house when it does', () => {
  const T = { at: (p) => p.y * 0.1, rings: [[{ x: -2, y: -4 }, { x: 2, y: -4 }, { x: 2, y: -2 }, { x: -2, y: -2 }]] };
  const drive = { c: { x: 0, y: 3 }, w: 3, h: 6, angle: 0 };
  const got = Terrain.fall(T, drive);
  assert.ok(Math.abs(got.drop - 0.59) < 0.005, `${got.drop}`);
  assert.ok(Math.abs(got.steepest - 0.1) < 1e-6);
  assert.equal(got.toHouse, true);
  assert.equal(Terrain.fall({ at: (p) => -p.y * 0.1, rings: T.rings }, drive).toHouse, false);
});
