/* Tiles and brick on walls: laid on the face looking into the room, no higher than asked, round the openings. */
const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');

const room = (extra) => ({ id: 'r', type: 'room', name: 'Bath', layer: 'l', pts: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 2.5 }, { x: 0, y: 2.5 }], ...extra });
const build = (extra) => Mesh3D.build([room(extra)], { wallHeight: 2.44, usual: 0.1143 });
const triangles = (mesh) => mesh.solid.length / 30;
// the highest corner of anything in the tile's colour
const reaches = (mesh, [r, g, b]) => {
  let most = 0;
  const d = mesh.solid;
  for (let i = 0; i < d.length; i += 10) if (Math.abs(d[i + 6] - r) < 0.06 && Math.abs(d[i + 7] - g) < 0.06 && Math.abs(d[i + 8] - b) < 0.06) most = Math.max(most, d[i + 1]);
  return most;
};

test('a tiled room has its tiles, up to the height set, and a plain one is as it was', () => {
  const plain = build({}), whole = build({ wallLay: { preset: 'subway', colour: '#3060c0', vary: 0 } });
  const part = build({ wallLay: { preset: 'subway', colour: '#3060c0', height: 1.2192 } });
  const blue = [0x30 / 255, 0x60 / 255, 0xc0 / 255];
  assert.strictEqual(reaches(plain, blue), 0);
  assert.ok(reaches(whole, blue) > 2.3);
  assert.ok(Math.abs(reaches(part, blue) - 1.2192) < 0.01, `${reaches(part, blue)}`);
  assert.ok(triangles(whole) > triangles(plain) + 500 && triangles(part) < triangles(whole));
});

test('small tiles on a long wall are held to a sensible number of triangles', () => {
  const wall = { id: 'w', type: 'wall', layer: 'l', a: { x: 0, y: 0 }, b: { x: 30, y: 0 }, wallLay: { preset: 'penny' } };
  const mesh = Mesh3D.build([wall], { wallHeight: 3, usual: 0.1143 });
  assert.ok(triangles(mesh) < 130000, `${triangles(mesh)}`);
});

test('tiles, brick and mortar carry their own surfaces into every renderer', () => {
  const Mat = require('../js/materials.js'), Pics = require('../js/matpics.js'), Flooring = require('../js/flooring.js');
  const fs = require('node:fs'), path = require('node:path');
  for (const [name, preset] of Object.entries(Flooring.WALLS)) {
    const spec = Flooring.wallSpec({ preset: name }), number = { brick: 46, glaze: 48, handmade: 49, porcelain: 50, cleft: 51 }[spec.face];
    assert.ok(number, `${preset.name} has a surface`);
    const m = Mat.describe(number, 0, [0.6, 0.4, 0.3]);
    assert.ok(m.grain && m.texture, `${preset.name} is pictured, each piece with its own cut`);
    for (const map of ['tint', 'normal', 'rough']) assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'pbr', m.texture, `${map}.jpg`)), `${m.texture} ${map}`);
    assert.strictEqual(Pics.lookOf(0.5 + number + 0.5).texture, m.texture);
  }
});
