const test = require('node:test');
const assert = require('node:assert');
const Checks = require('../js/checks.js');
const Stairs = require('../js/stairs.js');

const up = { id: 'u', type: 'stairs', c: { x: 2.5, y: 1.2 }, w: 3.8, h: 1.0, angle: 0, stair: { under: 'closed' } };
const ask = (elements) => { Stairs.setCeiling(2.7, 2.7); return Checks.warnings(elements, { describe: () => ({ name: 'stairs', group: '' }), len: (m) => m.toFixed(2), climb: 2.7, drop: 2.7 }).map((w) => w.text); };

test('a stair walled in underneath that crosses the basement stairs is flagged', () => {
  const down = { ...up, id: 'd', angle: Math.PI / 2, w: 3, stair: { down: true } };
  assert.ok(ask([up, down]).some((t) => /stairs (under|going down)/.test(t)));
});

test('with no other stair nearby nothing is said', () => {
  const far = { ...up, id: 'd', c: { x: 20, y: 20 }, stair: { down: true } };
  assert.ok(!ask([up, far]).some((t) => /stairs (under|going down)/.test(t)));
});
