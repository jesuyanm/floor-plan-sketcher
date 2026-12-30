const test = require('node:test');
const assert = require('node:assert');
const Floors = require('../js/floors.js');
const Mesh = require('../js/mesh3d.js');
const Lib = require('../js/library.js');

const room = (more) => ({ id: 'r', type: 'room', layer: 't', pts: [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 6 }, { x: 0, y: 6 }], ...more });
const top = (list) => { let y = -Infinity; for (let i = 1; i < list.length; i += 10) y = Math.max(y, list[i]); return y; };

test('every ceiling design builds, and none leaves the room open', () => {
  for (const ceiling of Mesh.CEILINGS) {
    const built = Mesh.build([room({ ceiling, ceilingTrim: '#c6a57c', ceilingSize: 0.9 })]);
    assert.ok(built.ceiling.every(Number.isFinite), ceiling);
    assert.strictEqual(built.ceiling.length === 0, ceiling === 'none', ceiling);
  }
  assert.ok(top(Mesh.build([room({ ceiling: 'gable' })]).ceiling) > 2.4 + 1);
});

test('a double-height room reaches the ceiling of the floor above and opens its floor', () => {
  const floors = [{ id: 'g', name: 'G', height: 2.7, elements: [room({ double: true })] },
    { id: 'u', name: 'U', height: 2.6, elements: [room({ id: 'r2' })] }];
  const built = Mesh.stack(floors, { current: 'g', show: 'this' });
  const thick = Floors.slabOf(floors[1]);
  assert.ok(Math.abs(top(built.ceiling) - (2.7 + thick + 2.6 + 0.03)) < 0.01);
  assert.ok(Math.abs(Floors.levels(floors)[1] - (0.9144 + 2.7 + thick)) < 1e-9);
  const open = Mesh.stack(floors, { current: 'u', show: 'all' });
  const shut = Mesh.stack([{ ...floors[0], elements: [room({})] }, floors[1]], { current: 'u', show: 'all' });
  assert.notStrictEqual(open.solid.length, shut.solid.length);
});

test('a floor opening cuts the ceiling below it', () => {
  const hole = { ...Lib.make(Lib.ITEMS.find((i) => i.name === 'Floor opening with railing'), { x: 2.5, y: 3 }), id: 'v', layer: 't', angle: 0 };
  const floors = [{ id: 'g', name: 'G', height: 2.7, elements: [room({})] }, { id: 'u', name: 'U', height: 2.6, elements: [room({ id: 'r2' }), hole] }];
  const cut = Mesh.stack(floors, { current: 'g', show: 'this' }).ceiling.length;
  const whole = Mesh.stack([floors[0], { ...floors[1], elements: [room({ id: 'r2' })] }], { current: 'g', show: 'this' }).ceiling.length;
  assert.notStrictEqual(cut, whole);
});
