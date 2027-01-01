/* Live 3D and the classic renderer wear the same pictures as the photo renderer. */
const test = require('node:test');
const assert = require('node:assert');
const Mesh = require('../js/mesh3d.js');
const Pics = require('../js/matpics.js');

const room = (more) => ({ id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }], ...more });
const build = (el) => Mesh.build([el], { height: 2.4 }).solid;

test('only chosen library surfaces and laid floors are pictured', () => {
  assert.strictEqual(Pics.split(build(room({}))).groups.length, 0, 'a plain room keeps the drawn look, and nothing is copied');
  const laid = Pics.split(build(room({ floor: 'wood' })));
  assert.deepStrictEqual(laid.groups.map((g) => g.texture), ['veneer']);
  const walnut = Pics.split(build(room({ wallLib: 'veneer.black-walnut.satin' })));
  assert.ok(walnut.groups.some((g) => g.texture === 'black_walnut'));
});

test('rearranging keeps every triangle, with coordinates for each pictured corner', () => {
  const solid = build(room({ floor: 'herringbone' })), made = Pics.split(solid);
  assert.strictEqual(made.data.length, solid.length);
  assert.strictEqual(made.plain + made.groups.reduce((n, g) => n + g.count, 0), solid.length / 10);
  for (const g of made.groups) assert.ok(g.uv.length === g.count * 2 && g.uv.every(Number.isFinite));
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(sum(made.data) - sum(solid)) < 0.5, 'the same numbers, in another order');
});

test('the tracer is told which picture each triangle wears', () => {
  const solid = build(room({ floor: 'wood' })), looks = Pics.looksIn([solid]), { slot, uv } = Pics.assign(solid, looks);
  assert.strictEqual(looks.length, 1);
  assert.strictEqual(slot.length, solid.length / 30);
  assert.ok(slot.some((s) => s === 1) && slot.some((s) => s === 0));
  assert.ok(uv.every(Number.isFinite));
});

test('a board\'s picture lies on it as the photo renderer lays it', () => {
  const Scene = require('../js/renderscene.js');
  const mesh = Mesh.build([room({ floor: 'herringbone' })], { height: 2.4 }), solid = mesh.solid;
  const scene = Scene.from({ lists: [solid], lamps: [], eye: [2, 1.5, 2], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 0.5 });
  const index = scene.materials.findIndex((m) => m.board), theirs = scene.meshes.find((g) => g.material === index);
  const at = (x, z) => `${x.toFixed(3)},${z.toFixed(3)}`, want = new Map();
  for (let t = 0; t < theirs.uvs.length / 6; t++) {
    const mid = [0, 1, 2].reduce((a, k) => [a[0] + theirs.positions[t * 9 + k * 3] / 3, a[1] + theirs.positions[t * 9 + k * 3 + 2] / 3], [0, 0]);
    for (let k = 0; k < 3; k++) want.set(`${at(...mid)}|${at(theirs.positions[t * 9 + k * 3], theirs.positions[t * 9 + k * 3 + 2])}`, [theirs.uvs[t * 6 + k * 2], theirs.uvs[t * 6 + k * 2 + 1]]);
  }
  const look = Pics.looksIn([solid])[0], { slot, uv } = Pics.assign(solid, [look]);
  let checked = 0;
  for (let t = 0; t < slot.length; t++) {
    if (!slot[t]) continue;
    const mid = [0, 1, 2].reduce((a, k) => [a[0] + solid[t * 30 + k * 10] / 3, a[1] + solid[t * 30 + k * 10 + 2] / 3], [0, 0]);
    for (let k = 0; k < 3; k++) {
      const w = want.get(`${at(...mid)}|${at(solid[t * 30 + k * 10], solid[t * 30 + k * 10 + 2])}`);
      if (!w) continue;
      assert.ok(Math.abs(w[0] - uv[t * 6 + k * 2]) < 0.01 && Math.abs(w[1] - uv[t * 6 + k * 2 + 1]) < 0.01, `${w} against ${uv[t * 6 + k * 2]},${uv[t * 6 + k * 2 + 1]}`);
      checked++;
    }
  }
  assert.ok(checked > 100, `${checked} corners compared`);
});
