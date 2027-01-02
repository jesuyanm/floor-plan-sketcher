'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Terrain = require('../js/terrain.js');
const Mesh3D = require('../js/mesh3d.js');
const Floors = require('../js/floors.js');
const Lot = require('../js/lot.js');
const Elevation = require('../js/elevation.js');
const { SITES } = require('./scenes/sites.js');

const open = (scene) => {
  const data = scene.data(), lot = Lot.clean(data.lot);
  const floors = Object.assign(Floors.all(data, data.wallHeight), { lot });
  floors.grade = Terrain.against(floors, lot, data.grade);
  return { data, lot, floors };
};
const heightsAt = ({ floors, lot }) => Terrain.make(floors, floors.grade, 0.15, lot);

for (const [id, scene] of Object.entries(SITES)) {
  test(`${scene.title}: one ground for 3D, elevations, sections and the site plan`, () => {
    const got = open(scene), T = heightsAt(got);
    assert.ok(T, 'the property shapes the ground');
    for (const v of T.z) assert.ok(Number.isFinite(v) && Math.abs(v) <= 8);
    const mesh = Mesh3D.stack(got.floors, { current: 'g', show: 'all', usual: 0.15, grade: got.floors.grade, lot: got.lot });
    assert.ok(mesh.min.every(Number.isFinite) && mesh.max.every(Number.isFinite), `${id} 3D`);
    assert.ok(Elevation.build(got.floors, { sets: ['elevations', 'sections'], grade: got.floors.grade }).length >= 4);
    assert.ok(Lot.measure(got.lot, got.floors).house.length);
    const soil = Terrain.volumes(T, got.lot);
    assert.ok(soil.cut >= 0 && soil.fill >= 0 && Number.isFinite(soil.cut + soil.fill));
    assert.ok(Terrain.falls(T, got.lot).length > 5);
  });

  test(`${scene.title}: setting the house elsewhere leaves the land where it was`, () => {
    const before = open(scene), after = open(scene);
    const to = { ...after.lot.house, y: after.lot.house.y - 3 };
    after.floors[after.floors.length - 1].elements = Terrain.keepOnLand(after.floors[after.floors.length - 1].elements, after.lot.house, to);
    after.lot = after.floors.lot = { ...after.lot, house: to };
    after.floors.grade = Terrain.against(after.floors, after.lot, after.data.grade);
    const [a, b] = [heightsAt(before), heightsAt(after)];
    const read = (got, T, spot) => T.at(Terrain.toPlan(got.lot.house, spot));
    for (const spot of Terrain.spots(before.lot)) {
      // a spot under either house is the house's to say
      if ([before, after].some((g) => (g === before ? a : b).rings.some((r) => Terrain.within(Terrain.toPlan(g.lot.house, spot), r)))) continue;
      const x = Math.max(0.3, Math.min(Math.max(...before.lot.pts.map((p) => p.x)) - 0.3, spot.x));
      const y = Math.max(0.3, Math.min(Math.max(...before.lot.pts.map((p) => p.y)) - 0.3, spot.y));
      assert.ok(Math.abs(read(before, a, { x, y }) - read(after, b, { x, y })) < 0.25, `${id} at ${x},${y}: ${read(before, a, { x, y })} then ${read(after, b, { x, y })}`);
    }
  });
}
