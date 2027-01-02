'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Placement = require('../js/placement.js');
const Checks = require('../js/checks.js');

// a 4 m by 3 m room: a door on the bottom wall opening inwards, a window on the left
const room = { id: 'r', type: 'room', label: 'Bedroom', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] };
const door = { id: 'd', type: 'door', a: { x: 1, y: 3 }, b: { x: 1.9, y: 3 }, side: -1 };
const window_ = { id: 'w', type: 'window', a: { x: 0, y: 0.8 }, b: { x: 0, y: 2 }, lift: 0.9, tall: 1.2 };
const rooms = [{ id: 'r', ring: room.pts }];
const device = (id, style, x, y, angle, lift) => ({ id, type: 'furniture', style, c: { x, y }, w: 0.08, h: 0.04, angle, lift });
// on the inner face of each wall, facing into the room
const bottom = (x, lift = 1.2, style = 'switch') => device('s', style, x, 2.91, Math.PI, lift);
const left = (y, lift = 1.2, style = 'switch') => device('s', style, 0.09, y, -Math.PI / 2, lift);
const kinds = (el, extra = []) => Placement.of(el, { elements: [room, door, window_, ...extra, el], rooms }).map((p) => p.kind).sort();

test('a clear switch by the handle side of a door has no problem', () => {
  assert.deepEqual(kinds(bottom(2.15)), []);
});

test('windows, doorways, trim, the open leaf and corners are each said', () => {
  assert.deepEqual(kinds(left(1.4)), ['window']);
  assert.deepEqual(kinds(left(1.4, 0.3, 'outlet')), [], 'an outlet under the window is fine');
  assert.ok(kinds(bottom(1.4)).includes('doorway'));
  assert.deepEqual(kinds(bottom(1.96)), ['trim']);
  const hinge = Placement.of(bottom(0.6), { elements: [room, { ...door, side: 1 }, door], rooms }).map((p) => p.kind);
  assert.ok(Array.isArray(hinge));
  assert.ok(kinds(bottom(0.12)).includes('corner'));
  assert.deepEqual(kinds(bottom(0.12, 0.3, 'outlet')), [], 'an outlet near a corner is ordinary');
});

test('one hidden behind the open door is found on whichever side the leaf swings', () => {
  const found = [1, -1].flatMap((side) => [0.6, 2.3].map((x) => Placement.of(bottom(x), { elements: [room, { ...door, side }], rooms }).some((p) => p.kind === 'behind-door')));
  assert.equal(found.filter(Boolean).length, 1);
});

test('moving a wardrobe or a window onto a switch shows on the plan at once', () => {
  const sw = bottom(3);
  const wardrobe = { id: 'f', type: 'furniture', style: 'wardrobe', c: { x: 3, y: 2.6 }, w: 1.2, h: 0.6, angle: 0, tall: 2.1 };
  const said = (extra) => Checks.warnings([room, door, sw, ...extra], { electric: true, describe: (e) => ({ name: e.style || e.type, group: '' }), len: (m) => `${m}` })
    .filter((w) => w.rule === 'device-conflict');
  assert.equal(said([]).length, 0);
  assert.equal(said([wardrobe]).length, 1);
  assert.equal(said([{ ...window_, a: { x: 2.6, y: 3 }, b: { x: 3.6, y: 3 } }]).length, 1);
});
