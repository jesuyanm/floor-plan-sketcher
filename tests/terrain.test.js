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
