'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/checks.js');
const Mesh3D = require('../js/mesh3d.js');

const room = { id: 'r', type: 'room', label: 'Room', pts: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 4 }, { x: 0, y: 4 }] };
const item = (type, x, y, w, h, more = {}) => ({ id: `${type}${x}${y}`, type, c: { x, y }, w, h, angle: 0, item: more.name || type, ...more });
const describe = (el) => ({ name: el.item || el.type, group: '' });
const check = (...things) => C.warnings([room, ...things], { usual: 0.15, describe, len: (m) => `${Math.round(m * 100)} cm` }).map((w) => w.text);

test('a clear room has no warnings', () => {
  assert.deepStrictEqual(check(item('sofa', 2.5, 0.6, 2, 0.9), item('table', 2.5, 2, 1, 0.6, { name: 'Coffee table' })), []);
});

test('something where a door swings is reported once', () => {
  const door = { id: 'd', type: 'door', a: { x: 1, y: 0 }, b: { x: 1.9, y: 0 }, side: 1 };
  const found = check(door, item('wardrobe', 1.45, 0.5, 0.9, 0.6));
  assert.strictEqual(found.length, 1);
  assert.match(found[0], /door swings into/);
});

test('a tight way between two large pieces, and none through a rug', () => {
  assert.match(check(item('sofa', 2.5, 1, 2, 0.9), item('wardrobe', 2.5, 2.1, 2, 0.6)).join(), /only 35 cm to walk between/);
  assert.deepStrictEqual(check(item('sofa', 2.5, 1, 2, 0.9), item('furniture', 2.5, 1.6, 3, 2, { name: 'Rug', style: 'rug' })), []);
});

test('toilet clearance, and a bed walled in on both sides', () => {
  assert.match(check(item('toilet', 0.4, 2, 0.4, 0.7)).join(), /15 in/);
  assert.match(check(item('bed', 2.5, 1.2, 4.6, 2)).join(), /either side/);
  assert.deepStrictEqual(check(item('bed', 2.5, 1.2, 1.5, 2)), []);
});

test('materials take the openings out of the walls', () => {
  const openings = [{ id: 'd', type: 'door', a: { x: 1, y: 0 }, b: { x: 2, y: 0 } }];
  const m = C.roomMaterials(room, openings, { usual: 0.2, tall: 2.5, gaps: Mesh3D.gapsIn, height: Mesh3D.heights });
  assert.ok(Math.abs(m.floor - 4.8 * 3.8) < 1e-6);
  assert.ok(Math.abs(m.baseboard - (17.2 - 1)) < 1e-6);
  assert.ok(Math.abs(m.paint - (17.2 * 2.5 - 2.05)) < 1e-6);
  assert.strictEqual(C.litres(m.paint), 9);
});

test('a stair whose own climbing height misses the floor above is flagged', () => {
  const C = require('../js/checks.js'), len = (m) => `${m.toFixed(3)} m`;
  const stair = (tall, down) => ({ id: 's', type: 'stairs', c: { x: 0, y: 0 }, w: 1, h: 4, angle: 0, tall, stair: { down } });
  assert.match(C.reachFault(stair(2.74), 2.89, len), /stop 0\.150 m short/);
  assert.match(C.reachFault(stair(3.04), 2.89, len), /go 0\.150 m too far/);
  assert.match(C.reachFault(stair(2.74, true), 2.89, len), /floor below/);
  assert.strictEqual(C.reachFault(stair(2.89), 2.89, len), '');
  assert.strictEqual(C.reachFault(stair(undefined), 2.89, len), '');
  assert.strictEqual(C.reachFault(stair(0.6), 2.89, len), '');
});
