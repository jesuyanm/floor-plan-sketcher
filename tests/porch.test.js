'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Porch = require('../js/porch.js');

const piece = (over = {}) => ({ type: 'furniture', style: 'porch', c: { x: 0, y: 1 }, w: 3.6, h: 2, angle: 0, ...over });
const house = (p) => p.y < 0; // the house fills everything behind the porch
const flat = () => -0.9;

test('a porch against the house has posts, steps down to the ground and guards on the open sides only', () => {
  const got = Porch.plan(piece(), { top: -0.02, ground: flat, wall: house });
  assert.strictEqual(got.steps.length, 4); // 880 mm in five risers
  const rises = [-0.02, ...got.steps.map((s) => s.top), -0.9].slice(0, -1).map((y, i, all) => y - (all[i + 1] ?? -0.9));
  for (const r of rises) assert.ok(r <= Porch.RISE + 1e-9 && r > 0.1, `rise ${r}`);
  assert.ok(got.posts.length >= 4 && got.posts.every((p) => p.foot === -0.9 && p.top < -0.2));
  assert.ok(got.rails.length >= 4, 'two sides and the front either side of the steps');
  assert.ok(got.rails.every((r) => Math.max(r.a.y, r.b.y) > 0.01), 'no guard along the wall');
  assert.ok(got.rails.every((r) => !(r.a.y > 1.8 && r.b.y > 1.8 && Math.min(r.a.x, r.b.x) < -0.55 && Math.max(r.a.x, r.b.x) > 0.55)), 'the steps are left open');
  assert.strictEqual(got.guard, 0.9);
});

test('a low porch has no guard, and a high one a taller one', () => {
  assert.strictEqual(Porch.plan(piece(), { top: 0, ground: () => -0.45, wall: house }).rails.length, 0);
  assert.strictEqual(Porch.plan(piece(), { top: 0, ground: () => -2.4, wall: house }).guard, 1.07);
});

test('ground that falls away to one side is guarded there only', () => {
  const got = Porch.plan(piece(), { top: 0, ground: (p) => (p.x > 1.5 ? -1 : -0.3), wall: house });
  assert.ok(got.rails.length && got.rails.every((r) => Math.max(r.a.x, r.b.x) > 0.5));
});

test('a balcony has no steps, and upstairs no posts', () => {
  const got = Porch.plan(piece({ style: 'balcony', h: 1.2, c: { x: 0, y: 0.6 } }), { top: 0, ground: () => -3, wall: house, posts: false });
  assert.strictEqual(got.steps.length, 0);
  assert.strictEqual(got.posts.length, 0);
  assert.strictEqual(got.rails.length, 3);
  assert.strictEqual(got.guard, 1.07);
});

test('a turned porch turns with its steps', () => {
  const got = Porch.plan(piece({ angle: Math.PI / 2, c: { x: -1, y: 0 } }), { top: 0, ground: flat, wall: (p) => p.x > 0 });
  assert.ok(got.steps.length && got.steps.every((s) => s.ring.every((p) => p.x < -1.9)), 'steps come off the far side');
});
