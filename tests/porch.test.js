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

test('dropped near any outside wall, a porch backs onto it with its steps facing away', () => {
  const rooms = [[{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 8 }, { x: 0, y: 8 }], [{ x: 6, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 8 }, { x: 6, y: 8 }]];
  const drop = (x, y) => Porch.snap(piece({ c: { x, y }, w: 3.6, h: 1.8 }), rooms, 0.14);
  for (const [x, y, cx, cy, turn] of [[3, 9.3, 3, 8.97, 0], [3, -1.2, 3, -0.97, 180], [-0.8, 4, -0.97, 4, 90], [10.8, 4, 10.97, 4, -90], [3, 8.3, 3, 8.97, 0]]) {
    const got = drop(x, y);
    assert.ok(Math.abs(got.c.x - cx) < 1e-6 && Math.abs(got.c.y - cy) < 1e-6, `${x},${y} to ${got.c.x},${got.c.y}`);
    assert.strictEqual(Math.abs(Math.round((got.angle * 180) / Math.PI)), Math.abs(turn), `${x},${y}`);
    assert.strictEqual(Porch.plan(got, { top: 0, ground: () => -0.9, wall: (p) => p.x > 0 && p.x < 10 && p.y > 0 && p.y < 8 }).steps.length > 0, true);
  }
  assert.deepStrictEqual(drop(3, 12).c, { x: 3, y: 12 }, 'away from the house it is left alone');
  assert.deepStrictEqual(drop(6, 4).c, { x: 6, y: 4 }, 'and a wall between rooms is not outside');
});

test('outdoor steps climb the difference in the ground between their ends, and lie flat where there is none', () => {
  const steps = { type: 'furniture', style: 'gardensteps', c: { x: 0, y: 0 }, w: 1.2, h: 2.4, angle: 0 };
  const slope = (p) => -0.5 * (p.y + 1.2); // falls 1.2 m from the back end to the front
  const got = Porch.plan(steps, { ground: slope });
  assert.strictEqual(got.steps.length, 7);
  assert.ok(got.steps.every((s, i) => i === 0 || s.top < got.steps[i - 1].top), 'each lower than the last');
  assert.ok(got.steps.every((s) => s.top >= slope({ y: (s.ring[0].y + s.ring[2].y) / 2 }) + 0.019), 'none buried');
  const up = Porch.plan(steps, { ground: (p) => -slope(p) });
  assert.ok(up.steps.every((s, i) => i === 0 || s.top > up.steps[i - 1].top), 'and climbing the other way');
  const flat = Porch.plan(steps, { ground: () => 0 });
  assert.strictEqual(flat.steps.length, 1);
});
