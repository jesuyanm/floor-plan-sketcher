const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const Lib = require('../js/matlib.js'), Materials = require('../js/materials.js'), Mesh = require('../js/mesh3d.js'), Scene = require('../js/renderscene.js');
const L = require('../js/library.js'), Parts = require('../js/parts.js');

const IDS = path.join(__dirname, 'matlib-ids.txt'); // every id ever offered: saved designs hold them

test('an id once offered is never taken away', () => {
  const ever = fs.readFileSync(IDS, 'utf8').split(/\r?\n/).filter(Boolean);
  assert.deepStrictEqual(ever.filter((id) => !Lib.get(id)), [], 'a saved design may use it');
  assert.deepStrictEqual(Lib.list.map((e) => e.id).filter((id) => !ever.includes(id)), [], 'add new ids to tests/matlib-ids.txt');
});

test('every material is sound, named once, and unlike every other', () => {
  const ids = new Set(), names = new Set(), looks = new Map();
  for (const e of Lib.list) {
    assert.match(e.id, /^[a-z]+(\.[a-z-]+)+$/, e.id);
    assert.ok(!ids.has(e.id) && !names.has(e.name), e.id);
    ids.add(e.id); names.add(e.name);
    assert.match(e.colour, /^#[0-9a-f]{6}$/, e.id);
    assert.ok(e.rough >= 0 && e.rough <= 1 && (e.metal === 0 || e.metal === 1), e.id);
    if (e.texture) {
      assert.ok(Materials.TEXTURES[e.texture], `${e.id}: ${e.texture}`);
      for (const map of e.photo ? ['color', 'normal'] : ['tint', 'normal', 'rough']) assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'pbr', e.texture, `${map}.jpg`)), `${e.texture}/${map}`);
    }
    const look = [e.colour, e.texture, e.rough, e.metal, e.kind].join();
    assert.ok(!looks.has(look), `${e.id} is the same as ${looks.get(look)}`);
    looks.set(look, e.id);
    assert.strictEqual(Lib.byCode(Lib.code(e.id)), e);
  }
});

const bed = () => ({ id: 'b', layer: 'l', ...L.make(L.ITEMS.find((i) => i.name === 'Queen bed, walnut and cane headboard'), { x: 0, y: 0 }) });
const choose = (el, key, id) => { const e = Lib.get(id); return Parts.patch(el, key, { lib: e.id, fill: e.colour, mat: e.kind }); };
const names = (el) => {
  const mesh = Mesh.stack([{ id: 'g', name: 'G', elements: [el] }], { current: 'g', show: 'all', site: 'none' });
  return Scene.from({ lists: [mesh.solid], clear: mesh.clear, lamps: [], eye: [0, 1.4, 3], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 0.5 }, { width: 160, height: 90 }).materials;
};

test('a part given a library material keeps it through saving, and every renderer takes it by id', () => {
  const chosen = choose(bed(), 'r:Duvet', 'leather.cognac');
  const saved = JSON.parse(JSON.stringify(chosen));
  assert.strictEqual(saved.parts['r:Duvet'].lib, 'leather.cognac');
  const found = names(saved).find((m) => m.name === 'leather.cognac');
  assert.ok(found, names(saved).map((m) => m.name).join());
  assert.strictEqual(found.roughness, Lib.get('leather.cognac').rough);
  assert.ok(!names(bed()).some((m) => m.name === 'leather.cognac'));
});

test('a metal chosen from the library is metal because the library says so', () => {
  const metal = names(choose(bed(), 'r:Duvet', 'metal.black.matte')).find((m) => m.name === 'metal.black.matte');
  assert.strictEqual(metal.metalness, 1); // black, which no guess from the colour would call metal
});

test('the live view still draws it as its kind, whatever rides above 128', () => {
  const mesh = Mesh.build([choose(bed(), 'r:Duvet', 'fabric.weave.navy')], {});
  let seen = 0;
  for (let i = 9; i < mesh.solid.length; i += 10) {
    const whole = Math.floor(mesh.solid[i] - 0.5);
    assert.ok(whole % 128 < 64 + 46, `kind ${whole}`);
    if (whole >= 128) { seen++; assert.strictEqual(Lib.byCode(Math.floor(whole / 128)).id, 'fabric.weave.navy'); assert.strictEqual(whole % 64, 5); }
  }
  assert.ok(seen > 0);
});

const glbOf = (materials) => {
  const scene = { materials, meshes: [] };
  const bytes = Scene.glb(scene, (set, map) => `${set}/${map}.jpg`);
  return JSON.parse(Buffer.from(bytes.buffer, 20, new DataView(bytes.buffer).getUint32(12, true)).toString('utf8'));
};

test('matte and satin reach the renderer as matte and satin, and a photograph brings its own colour', () => {
  const by = (id) => names(choose(bed(), 'r:Duvet', id)).find((m) => m.name === id);
  const json = glbOf(['wood.oak.natural.matte', 'wood.oak.natural.satin', 'veneer.cherry.satin'].map(by));
  assert.deepStrictEqual(json.materials.map((m) => m.pbrMetallicRoughness.roughnessFactor), [0.55, 0.32, 0.32]);
  assert.ok(json.materials.every((m) => !m.pbrMetallicRoughness.metallicRoughnessTexture));
  assert.ok(json.images.some((i) => i.uri === 'cherry/color.jpg') && json.images.some((i) => i.uri === 'veneer/tint.jpg'));
  // in its own colour the photograph is left as it is
  const cherry = names(choose(bed(), 'r:Duvet', 'veneer.cherry.satin')).find((m) => m.name === 'veneer.cherry.satin');
  assert.ok(cherry.tile === 1 && cherry.grain);
  for (const v of Materials.describe(4, 0, [1, 3, 5].map((i) => parseInt(Lib.get('veneer.cherry.satin').colour.slice(i, i + 2), 16) / 255), Lib.code('veneer.cherry.satin')).factor) assert.ok(Math.abs(v - 1) < 0.02, v);
});

test('a colour of one\'s own keeps the chosen surface, and an id no longer known falls back to it', () => {
  const own = Parts.patch(choose(bed(), 'r:Duvet', 'wood.oak.natural.satin'), 'r:Duvet', { fill: '#336699' });
  assert.ok(names(own).some((m) => m.name === 'wood.oak.natural.satin'));
  const gone = Parts.patch(own, 'r:Duvet', { lib: 'wood.from.a.newer.copy' });
  const drawn = names(gone);
  assert.ok(drawn.some((m) => m.name === 'wood') && !drawn.some((m) => m.name.startsWith('wood.oak')));
});

test('a room given a library floor is laid with it in the renders, and keeps a built-in floor to fall back on', () => {
  const room = { id: 'r', layer: 'l', type: 'room', label: '', pts: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }], floor: 'herringbone' };
  const laid = names({ ...room, floorLib: 'floor.parquet.herringbone.matte' });
  const found = laid.find((m) => m.name === 'floor.parquet.herringbone.matte');
  assert.ok(found, laid.map((m) => m.name).join());
  assert.strictEqual(found.tile, 3.4);
  assert.ok(names(room).some((m) => m.name === 'floor.board.wood.satin'), 'without the library it is laid board by board');
  assert.ok(names({ ...room, floorLib: 'floor.gone' }).some((m) => m.name === 'floor.board.wood.satin'));
  for (const e of Lib.list.filter((e) => e.category === 'Flooring')) assert.ok(e.plan && e.shows, e.id);
});

test('a cabinet given a library material has it on its fronts, through saving', () => {
  const cab = { id: 'c', layer: 'l', ...L.make(L.ITEMS.find((i) => i.style === 'kbase'), { x: 0, y: 0 }) };
  const e = Lib.get('veneer.teak.satin');
  const found = names(JSON.parse(JSON.stringify({ ...cab, cabColour: e.colour, cabMat: e.kind, cabLib: e.id })));
  assert.ok(found.some((m) => m.name === e.id), found.map((m) => m.name).join());
  assert.ok(!names({ ...cab, cabLib: 'veneer.gone' }).some((m) => m.name === e.id));
});
