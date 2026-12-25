const test = require('node:test');
const assert = require('node:assert');
const Checks = require('../js/checks.js');
const Mesh = require('../js/mesh3d.js');
const St = require('../js/stairs.js');

const stairs = { id: 's', type: 'stairs', c: { x: 0, y: 0 }, w: 3.6, h: 0.99, angle: 0, stair: { width: 0.99 } };
const below = { elements: [stairs], climb: 2.7, slab: 0.25 };
const floor = (x, w, lift) => ({ id: 'f', type: 'furniture', style: 'floorfill', c: { x, y: 0 }, w, h: 1, angle: 0, ...(lift ? { lift } : {}) });
const warned = (el) => Checks.warnings([el], { below, describe: () => ({ name: 'floor', group: '' }), len: (m) => `${m.toFixed(2)} m` }).map((w) => w.text);
const lay = St.layout({ ...stairs, tall: 2.7 });
const upFirst = lay.steps[0].poly.reduce((t, p) => t + p.x, 0) / lay.steps[0].poly.length < 0 ? -1 : 1; // which end the foot is at

test('floor over the foot of the stairs is fine, over the head it is not', () => {
  assert.deepStrictEqual(warned(floor(upFirst * 1.6, 0.4)), []);
  assert.match(warned(floor(-upFirst * 1.6, 0.4))[0], /closes off/);
  assert.match(warned(floor(0, 0.6))[0], /headroom.*1\.95 m.*Shorten/);
});

test('raising it into a platform wins headroom, and a tall one asks for a guard', () => {
  const said = warned(floor(0, 0.6, 1.4));
  assert.strictEqual(said.length, 1);
  assert.match(said[0], /guard/);
});

test('the extension is built as floor at its height', () => {
  const flat = Mesh.build([floor(0, 1)], { height: 2.44, slab: 0.25 });
  assert.ok(Math.abs(flat.min[1] + 0.25) < 1e-6 && flat.max[1] < 0.02, `${flat.min[1]} ${flat.max[1]}`);
  const raised = Mesh.build([floor(0, 1, 0.5)], { height: 2.44, slab: 0.25 });
  assert.ok(Math.abs(raised.max[1] - 0.5) < 1e-6);
});

test('the floor built over stairs stops where the headroom runs out', () => {
  const St = require('../js/stairs.js');
  const stair = { id: 's', type: 'furniture', style: 'stairs', c: { x: 3, y: 2 }, w: 3.6, h: 1, angle: 0.5, tall: 2.74 };
  const plan = St.layout(stair);
  const flat = St.cover(stair, 2.74 - 0.3 - 1.95), raised = St.cover(stair, 2.74 - 0.3 + 0.6 - 1.95);
  assert.strictEqual(Math.round(flat.w / (3.6 / plan.steps.length)), Math.floor(0.49 / plan.rise));
  assert.ok(raised.w > flat.w * 2);
  assert.strictEqual(flat.angle, 0.5);
  assert.strictEqual(St.cover(stair, 0.1), null);
});

test('level floor over the stairs is the room floor carried across, with nothing drawn on top', () => {
  const room = { id: 'r', type: 'room', layer: 'l', floor: 'tile', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 0, y: 4 }] };
  const hole = [[{ x: 2, y: 1.5 }, { x: 4, y: 1.5 }, { x: 4, y: 2.5 }, { x: 2, y: 2.5 }]];
  const over = { id: 'f', type: 'furniture', style: 'floorfill', c: { x: 3, y: 2 }, w: 2, h: 1, angle: 0 };
  const whole = Mesh.build([room], {}), open = Mesh.build([room], { holes: hole }), closed = Mesh.build([room, over], { holes: hole });
  assert.notStrictEqual(open.solid.length, whole.solid.length, 'the open well changes what is drawn');
  assert.deepStrictEqual([closed.solid.length, closed.lines.length], [whole.solid.length, whole.lines.length], 'no seam once it is floored over');
});

test('a floor that stops just short of the far side of the opening leaves no slot', () => {
  const room = { id: 'r', type: 'room', layer: 'l', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }, { x: 0, y: 4 }] };
  const hole = [[{ x: 2, y: 1.5 }, { x: 4, y: 1.5 }, { x: 4, y: 2.5 }, { x: 2, y: 2.5 }]];
  const over = (w) => ({ id: 'f', type: 'furniture', style: 'floorfill', c: { x: 2 + w / 2, y: 2 }, w, h: 1, angle: 0 });
  const whole = Mesh.build([room], {}), short = Mesh.build([room, over(1.95)], { holes: hole }), half = Mesh.build([room, over(1)], { holes: hole });
  const wider = Mesh.build([room, over(1.72)], { holes: hole }); // 28 cm short: still a slot, not an opening
  assert.deepStrictEqual([wider.solid.length, wider.lines.length], [whole.solid.length, whole.lines.length]);
  assert.deepStrictEqual([short.solid.length, short.lines.length], [whole.solid.length, whole.lines.length]);
  assert.notStrictEqual(half.solid.length, whole.solid.length, 'a real opening stays open');
});

test('furniture left over the open part of the stairs is pointed out, and not once it is floored', () => {
  const C = require('../js/checks.js');
  const stair = { id: 's', layer: 't', type: 'stairs', style: 'stairs', c: { x: 2, y: 3 }, w: 1, h: 4, angle: 0 };
  const sofa = { id: 'f', layer: 't', type: 'sofa', c: { x: 2, y: 3 }, w: 0.8, h: 1.2, angle: 0 };
  const floor = { id: 'o', layer: 't', type: 'floorover', style: 'floorfill', c: { x: 2, y: 3 }, w: 1.2, h: 4.2, angle: 0 };
  const run = (elements) => C.warnings(elements, { describe: () => ({ name: 'Sofa', group: '' }), len: (m) => `${m.toFixed(2)} m`, below: { elements: [stair], climb: 2.9, slab: 0.3 } })
    .filter((w) => /stairwell/.test(w.text));
  assert.strictEqual(run([sofa]).length, 1);
  assert.strictEqual(run([sofa, floor]).length, 0);
});
