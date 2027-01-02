'use strict';
const test = require('node:test'), assert = require('node:assert');
const L = require('../js/library.js');

test('cabinets and appliances in a ready-made kitchen meet, with no slivers, holes or overlaps', () => {
  for (const set of L.SETS.filter((s) => s.group === 'Kitchen sets' && /appliances|wall|kitchenette/i.test(s.name))) {
    let n = 0;
    const built = L.build(set, { x: 0, y: 0 }, () => `e${++n}`);
    // what stands on the floor along the wall, left to right
    const run = (Array.isArray(built) ? built : built.elements)
      .filter((e) => e.c && !(e.lift > 0) && e.w >= 0.45 && e.c.y - e.h / 2 < set.parts[0].y - set.h / 2 + 0.2 && !/stool|island|waterfall/.test(e.style))
      .sort((a, b) => a.c.x - b.c.x);
    assert.ok(run.length >= 2, `${set.name}: found no run of cabinets`);
    for (let i = 1; i < run.length; i++) {
      const gap = (run[i].c.x - run[i].w / 2) - (run[i - 1].c.x + run[i - 1].w / 2);
      assert.ok(gap < 0.006 && gap > -0.02, `${set.name}: ${run[i - 1].style} to ${run[i].style} is ${(gap * 100).toFixed(1)} cm apart`);
    }
  }
});
