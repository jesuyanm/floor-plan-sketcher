const test = require('node:test');
const assert = require('node:assert');
const Mesh3D = require('../js/mesh3d.js');
const Ray = require('../js/raytrace.js');
const RenderScene = require('../js/renderscene.js');

const P = (x, y) => ({ x, y });
const house = () => [
  { id: 'g', name: 'Ground floor', height: 2.7, elev: 0.9144, elements: [
    { id: 'r', type: 'room', name: 'Kitchen', pts: [P(0, 0), P(5, 0), P(5, 4), P(0, 4)] },
    { id: 'w', type: 'window', a: P(1.5, 0), b: P(3.5, 0) },
    { id: 'd', type: 'door', a: P(2, 4), b: P(2.9, 4) },
    { id: 'p', type: 'furniture', style: 'pendant', item: 'Pendant light', c: P(2.5, 2), w: 0.4, h: 0.4, lift: 1.8, light: { lumens: 975, kelvin: 2400, group: 'island' } },
  ] },
  { id: 'f', name: 'First floor', height: 2.4, elements: [{ id: 'r2', type: 'room', pts: [P(0, 0), P(5, 0), P(5, 4), P(0, 4)] }] },
];
const shotOf = (mesh) => ({ lists: [mesh.solid, mesh.clear], lamps: mesh.lamps, eye: [2.5, 1.5, 3], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 0.5 });
const make = (floors = house()) => {
  const mesh = Mesh3D.stack(floors, { current: 'g', show: 'all', site: 'none' });
  return { mesh, scene: RenderScene.from(shotOf(mesh), { width: 800, height: 450 }) };
};
/* distances along +x, +y or -z at which surfaces of a given kind are crossed */
function hits(scene, origin, dir, keep = () => true) {
  const out = [];
  for (const g of scene.meshes) {
    const m = scene.materials[g.material];
    if (!keep(m)) continue;
    const p = g.positions;
    for (let i = 0; i < p.length; i += 9) {
      const e1 = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], e2 = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
      const c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const h = c(dir, e2), det = d(e1, h);
      if (Math.abs(det) < 1e-9) continue;
      const s = [origin[0] - p[i], origin[1] - p[i + 1], origin[2] - p[i + 2]], u = d(s, h) / det, q = c(s, e1), v = d(dir, q) / det, t = d(e2, q) / det;
      if (u >= 0 && v >= 0 && u + v <= 1 && t > 1e-6) out.push(t);
    }
  }
  return out.sort((a, b) => a - b);
}

test('the exported scene has the plan\'s size and floor heights', () => {
  const { mesh, scene } = make();
  // every corner the view draws, entry steps included (the view's own min and max leave those out, to frame the house)
  for (const k of [0, 1, 2]) {
    let lo = Infinity, hi = -Infinity;
    for (const list of [mesh.solid, mesh.clear]) for (let i = k; i < list.length; i += 10) { lo = Math.min(lo, list[i]); hi = Math.max(hi, list[i]); }
    assert.ok(Math.abs(scene.bounds.min[k] - lo) < 0.02, `min ${k}: ${scene.bounds.min[k]} ${lo}`);
    assert.ok(Math.abs(scene.bounds.max[k] - hi) < 0.02, `max ${k}: ${scene.bounds.max[k]} ${hi}`);
  }
  assert.ok(Math.abs(scene.bounds.min[0] + 0.1) < 0.2 && Math.abs(scene.bounds.max[0] - 5.1) < 0.2, 'the 5 m room, with its walls');
  assert.ok(Math.abs(scene.bounds.min[1] + 0.9144) < 0.02, 'the yard is 36 inches below the ground floor');
  const floor = hits(scene, [1, 1, 1], [0, -1, 0])[0];
  assert.ok(Math.abs(floor - 1) < 0.02, `floor surface at ${1 - floor}`);
});

test('windows stay open: only glass stands in the middle of one', () => {
  const { scene } = make();
  const through = (m) => !m.transmission;
  assert.strictEqual(hits(scene, [2.2, 1.45, 1], [0, 0, -1], through).filter((t) => t < 1.4).length, 0);
  assert.ok(hits(scene, [0.6, 1.45, 1], [0, 0, -1], through).some((t) => t < 1.4), 'the wall beside it is solid');
});

test('every surface has a named material, and UVs measured in metres', () => {
  const { scene } = make();
  for (const g of scene.meshes) {
    const m = scene.materials[g.material];
    assert.ok(m.name && !m.name.startsWith('unknown'), m.name);
    assert.strictEqual(g.uvs.length / 2, g.positions.length / 3);
    assert.strictEqual(g.normals.length, g.positions.length);
    assert.strictEqual(g.colours.length, g.positions.length);
  }
  const oak = scene.meshes.find((g) => scene.materials[g.material].name === 'floor.oak');
  const tile = scene.materials[oak.material].tile;
  // boards may be turned to run the long way of the house, but a metre of floor stays a metre of boards
  for (let i = 0; i < oak.positions.length / 3; i += 3) {
    if (Math.abs(oak.normals[i * 3 + 1]) < 0.9) continue;
    const p = (k) => [oak.positions[(i + k) * 3], oak.positions[(i + k) * 3 + 2]], t = (k) => [oak.uvs[(i + k) * 2] * tile, oak.uvs[(i + k) * 2 + 1] * tile];
    const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    assert.ok(Math.abs(far(p(0), p(1)) - far(t(0), t(1))) < 1e-3 && Math.abs(far(p(1), p(2)) - far(t(1), t(2))) < 1e-3);
  }
});

test('grain runs along the longer edge of each face, upright on a stile and across on a rail', () => {
  // two faces of one wall plane: a tall narrow one and a wide low one
  const face = (x, y, w, h) => [x, y, 0, x + w, y, 0, x + w, y + h, 0, x, y, 0, x + w, y + h, 0, x, y + h, 0];
  const g = { positions: [...face(0, 0, 0.06, 1), ...face(1, 0, 1, 0.06)], uvs: new Array(24).fill(0) };
  RenderScene.grain(g, 1);
  const spread = (from, axis) => Math.max(...[0, 1, 2, 3, 4, 5].map((k) => g.uvs[from + k * 2 + axis])) - Math.min(...[0, 1, 2, 3, 4, 5].map((k) => g.uvs[from + k * 2 + axis]));
  assert.ok(Math.abs(spread(0, 0) - 1) < 1e-9 && Math.abs(spread(12, 0) - 1) < 1e-9); // u, the grain, is the long side
});

test('every triangle is wound to agree with its normals', () => {
  const { scene } = make();
  for (const g of scene.meshes) {
    if (scene.materials[g.material].cutout) continue;
    const p = g.positions;
    for (let i = 0; i < p.length; i += 9) {
      const u = [0, 1, 2].map((k) => p[i + 3 + k] - p[i + k]), v = [0, 1, 2].map((k) => p[i + 6 + k] - p[i + k]);
      const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const n = [0, 1, 2].map((k) => g.normals[i + k] + g.normals[i + 3 + k] + g.normals[i + 6 + k]);
      assert.ok(f[0] * n[0] + f[1] * n[1] + f[2] * n[2] > 0, scene.materials[g.material].name);
    }
  }
});

test('lights are fixtures, taken from the plan item where it says', () => {
  const { scene } = make();
  const pendant = scene.lights.find((l) => l.type === 'pendant');
  assert.deepStrictEqual([pendant.lumens, pendant.kelvin, pendant.group, pendant.source, pendant.assumed], [975, 2400, 'island', 'p', false]);
  const pots = scene.lights.filter((l) => l.type === 'downlight');
  assert.ok(pots.length > 3 && pots.every((l) => l.lumens === 600 && l.beam === 100 && l.assumed));
  // a room with a fitting of its own overhead gets no spread of recessed lights added to it
  assert.ok(!pots.some((l) => l.group === 'Kitchen'));
});

test('exporting changes nothing in the plan, and an old plan without the new fields exports', () => {
  const floors = house(), before = JSON.stringify(floors);
  make(floors);
  assert.strictEqual(JSON.stringify(floors), before);
  const old = [{ id: 'g', name: 'Ground floor', elements: [{ id: 'r', type: 'room', pts: [P(0, 0), P(3, 0), P(3, 3), P(0, 3)] }] }];
  const { mesh, scene } = make(old);
  const count = scene.meshes.reduce((n, g) => n + g.positions.length / 9, 0);
  const discs = scene.lights.filter((l) => l.type === 'downlight').length * 20; // each recessed light is drawn
  assert.strictEqual(count - discs, Ray.gather([mesh.solid, mesh.clear], [2.5, 1.5, 3], 200, true).count);
});

test('the glTF holds every triangle, with standard headers', () => {
  const { scene } = make();
  const bytes = RenderScene.glb(scene), view = new DataView(bytes.buffer);
  assert.strictEqual(view.getUint32(0, true), 0x46546c67);
  assert.strictEqual(view.getUint32(8, true), bytes.length);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + view.getUint32(12, true))));
  const corners = json.meshes.reduce((n, m) => n + json.accessors[m.primitives[0].attributes.POSITION].count, 0);
  assert.strictEqual(corners, scene.meshes.reduce((n, g) => n + g.positions.length / 3, 0));
  assert.strictEqual(json.materials.length, scene.materials.length);
  assert.strictEqual(new Set(scene.materials.map((m) => m.name)).size, scene.materials.length);
});

test('faces lying on one another are stood apart, faces side by side are left alone', () => {
  const square = [0, 0, 0, 0, 0, 1, 1, 0, 1], other = [0, 0, 0, 1, 0, 1, 1, 0, 0]; // two halves of one square
  const tidy = { positions: [...square, ...other] };
  assert.strictEqual(RenderScene.separate([tidy]), 0);
  const stacked = { positions: [...square] }, twin = { positions: [...square] }, turned = { positions: [0, 0, 0, 1, 0, 1, 0, 0, 1] };
  assert.strictEqual(RenderScene.separate([stacked, twin, turned]), 2);
  assert.strictEqual(new Set([stacked, twin, turned].map((g) => g.positions[1].toFixed(5))).size, 3, 'three heights');
  assert.ok([stacked, twin, turned].every((g) => Math.abs(g.positions[1]) < 0.001), 'by under a millimetre');
  const { scene } = make();
  const copy = scene.meshes.filter((g) => !scene.materials[g.material].cutout).map((g) => ({ positions: Array.from(g.positions) }));
  assert.ok(RenderScene.separate(copy) < 5, 'the exported house has none left');
});

test('glass and sheer cloth in the see-through list are both exported, each as what it is', () => {
  const tri = (colour, alpha) => [[0, 0, 0], [1, 0, 0], [0, 1, 0]].flatMap((p) => [...p, 0, 0, 1, ...colour, alpha]);
  const scene = RenderScene.from({ lists: [new Float32Array(0)], clear: new Float32Array([...tri([0.81, 0.89, 0.9], 0.2), ...tri([0.93, 0.9, 0.84], 0.6), ...tri([0.9, 0.93, 0.92], 0.86), ...tri([0.81, 0.84, 0.85], 0.95)]),
    lamps: [], eye: [0, 1, 2], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 0.5 }, { width: 800, height: 450 });
  const named = new Map(scene.materials.map((m) => [m.name, m]));
  assert.ok(named.get('glass').transmission === 1);
  assert.strictEqual(named.get('sheer.60').opacity, 0.6);
  assert.ok(named.get('glass.frosted').roughness > 0.3 && named.get('mirror.pane').metalness === 1);
  assert.strictEqual(scene.meshes.length, 4);
});
