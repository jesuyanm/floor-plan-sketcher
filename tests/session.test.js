const test = require('node:test');
const assert = require('node:assert');
const Session = require('../js/session.js');

const store = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const camera = { mode: 'orbit', orbit: { target: [1, 2, 3], turn: 0.5, tilt: 1, far: 12 }, eye: { x: 1, z: 2, yaw: 0, pitch: 0 } };

test('each project is left where it was', () => {
  const s = Session.create(store());
  s.write('p1', { view: { cx: 3, cy: 4, scale: 80 }, tool: 'select', library: true, three: { open: true, view: 'top', camera } });
  s.write('p2', { view: { cx: 0, cy: 0, scale: 60 } });
  assert.deepStrictEqual(s.read('p1').view, { cx: 3, cy: 4, scale: 80 });
  assert.deepStrictEqual(s.read('p1').three, { open: true, view: 'top', camera });
  assert.strictEqual(s.read('p2').library, false);
  assert.strictEqual(s.read('p3'), null);
});

test('damaged or impossible values are left out rather than used', () => {
  const s = Session.create(store());
  s.write('p1', { view: { cx: 'x', cy: 1, scale: 60 }, three: { open: 'yes', view: 'moon', camera: { ...camera, orbit: { ...camera.orbit, far: NaN } } } });
  assert.deepStrictEqual([s.read('p1').view, s.read('p1').three], [null, { open: false, view: 'house', camera: null }]);
  const bad = store(); bad.setItem('floorplan.session.v1', '{oops');
  assert.strictEqual(Session.create(bad).read('p1'), null);
});

test('only the most recently used projects are remembered', () => {
  const s = Session.create(store());
  for (let i = 0; i < 45; i++) s.write(`p${i}`, { tool: 'draw' }, i);
  assert.strictEqual(s.read('p0'), null);
  assert.ok(s.read('p44') && s.read('p5'));
});
