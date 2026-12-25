const test = require('node:test');
const assert = require('node:assert');
const M = require('../js/model.js');
const Walk = require('../js/walk.js');
const Mesh3D = require('../js/mesh3d.js');

const cabinet = (open) => ({ id: 'i', type: 'furniture', style: 'ironing', unit: { kind: 'wall' }, lift: 0.72, c: { x: 2, y: 1 }, w: 0.4572, h: 1.0414, angle: 0, open });
const back = (el) => el.c.y - el.h / 2;

test('a shut ironing cabinet takes up only its own depth, with its back where it was', () => {
  const shut = M.folded(cabinet(0));
  assert.ok(shut.h < 0.2, `${shut.h}`);
  assert.ok(Math.abs(back(shut) - back(cabinet(0))) < 1e-9);
  const open = M.folded({ ...shut, open: 100 });
  assert.ok(Math.abs(open.h - 1.0414) < 1e-9);
  assert.ok(Math.abs(back(open) - back(shut)) < 1e-9);
  assert.strictEqual(M.folded(open), open); // nothing left to change
});

test('a turned cabinet keeps its back to the wall', () => {
  const el = { ...cabinet(0), angle: Math.PI / 2 }; // its front faces left, its back right
  const shut = M.folded(el);
  assert.ok(Math.abs((shut.c.x + shut.h / 2) - (el.c.x + el.h / 2)) < 1e-9);
  assert.ok(Math.abs(shut.c.y - el.c.y) < 1e-9);
});

test('a shut cabinet is not walked into', () => {
  const shut = M.folded(cabinet(0)), open = M.folded(cabinet(100));
  const past = { x: 2, y: shut.c.y + 0.5 };
  assert.ok(!Walk.make([shut]).thing(past.x, past.y, 0.1));
  assert.ok(Walk.make([open]).thing(past.x, past.y, 0.1));
  assert.ok(open.h > shut.h);
});

test('casing can be restyled and resized, and a blind goes inside only where the wall is deep enough', () => {
  assert.strictEqual(Mesh3D.casingOf({}).w, 0.0635);
  assert.strictEqual(Mesh3D.casingOf({ casing: 'craftsman', casingW: 0.09 }).style, 'craftsman');
  const window = { id: 'w', type: 'window', a: { x: 0, y: 0 }, b: { x: 1.2, y: 0 }, side: -1, tall: 1.1, lift: 0.9 };
  const blind = { id: 'b', type: 'furniture', style: 'curtain', unit: { curtain: { kind: 'venetian' } }, c: { x: 0.6, y: 0.1 }, w: 1.3, h: 0.1, angle: 0, tall: 1.3 };
  const room = [{ id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }] }];
  const deep = Mesh3D.insideMount(blind, [...room, window, blind], 0.165, 2.4);
  assert.ok(deep.el, deep.why);
  assert.ok(deep.el.w < 1.2);
  const thin = Mesh3D.insideMount(blind, [...room, window, blind], 0.08, 2.4);
  assert.ok(thin.why);
});
