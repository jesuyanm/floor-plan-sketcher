'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Takeoff = require('../js/takeoff.js');
const { room, door, floor } = require('./scenes/build.js');

const near = (got, want, slack, what) => assert.ok(Math.abs(got - want) < slack, `${what}: ${got} for ${want}`);
const house = () => [floor([room('Living', 0, 0, 10, 6), door(2, 6, 3, 6)], { id: 'g', name: 'Ground floor', height: 2.4 })];

test('the outside of a plain house: cladding less openings, and the foundation round it', () => {
  const got = Takeoff.outside(house(), null, 0.14);
  near(got.foundation, 2 * (10.14 + 6.14), 0.01, 'foundation');
  const slab = require('../js/floors.js').slabOf(house()[0]);
  near(got.cladding, 2 * (10.14 + 6.14) * (2.4 + slab) - 1 * 2.05, 0.01, 'cladding');
  assert.strictEqual(got.roofing, 0);
  assert.strictEqual(got.eaves, 0);
});

test('a roof adds its sloping area and eaves, and gable ends add cladding', () => {
  const plain = Takeoff.outside(house(), null, 0.14), got = Takeoff.outside(house(), { type: 'gable', pitch: 6, overhang: 0 }, 0.14);
  const slope = Math.hypot(1, 0.5); // 6 in 12
  near(got.roofing, 10.16 * 6.16 * slope, 0.4, 'roofing');
  near(got.eaves, 2 * 10.16, 0.1, 'eaves');
  near(got.cladding - plain.cladding, 6.16 * (6.16 / 2) * 0.5, 0.15, 'the two gable triangles');
});
