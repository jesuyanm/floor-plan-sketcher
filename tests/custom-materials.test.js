/* A person's own materials: a library one with changes, kept with the project and read the same by every renderer. */
const test = require('node:test');
const assert = require('node:assert');
const Lib = require('../js/matlib.js'), Mat = require('../js/materials.js'), Pics = require('../js/matpics.js'), Scene = require('../js/renderscene.js');

const def = { id: 'my.testoak1', slot: 3, name: 'Hall oak', base: 'veneer.white-oak.satin', colour: '#A07850', rough: 0.75, scale: 2, turn: 90, relief: 0.5 };

test('a file’s materials are held to what is understood', () => {
  const out = Lib.clean([def, { ...def }, { ...def, id: 'my.other111' }, { id: '<img>', base: def.base }, { id: 'my.nobase11', base: 'no.such' }, null,
    { id: 'my.wild1111', base: def.base, colour: 'red', rough: 9, scale: -1, turn: 45, name: 'x'.repeat(200) }]);
  assert.deepStrictEqual(out.map((d) => d.id), ['my.testoak1', 'my.other111', 'my.wild1111']);
  assert.strictEqual(new Set(out.map((d) => d.slot)).size, 3, 'no two share a number');
  const wild = out[2];
  assert.deepStrictEqual([wild.colour, wild.rough, wild.scale, wild.turn, wild.name.length], [Lib.get(def.base).colour, 1, 0.25, 0, 60]);
  assert.deepStrictEqual(Lib.clean('nonsense'), []);
});

test('one of them reaches every renderer with its own colour, shine, size and direction', () => {
  assert.strictEqual(Lib.get(def.id), null);
  assert.ok(Lib.setCustom([def]));
  assert.ok(!Lib.setCustom([def]), 'the same again changes nothing');
  const entry = Lib.get(def.id), base = Lib.get(def.base);
  assert.strictEqual(entry.colour, '#a07850');
  assert.strictEqual(entry.kind, base.kind);
  assert.strictEqual(Lib.byCode(Lib.code(def.id)), entry);
  assert.strictEqual(Lib.byCode(Lib.code(def.base)), base, 'the library’s numbers are untouched');
  const rgb = [0xa0 / 255, 0x78 / 255, 0x50 / 255], mine = Mat.describe(4, 0, rgb, Lib.code(def.id)), plain = Mat.describe(4, 0, rgb, Lib.code(def.base));
  assert.strictEqual(mine.tile, plain.tile * 2);
  assert.strictEqual(mine.spin, 90);
  assert.strictEqual(mine.roughness, 0.75);
  assert.strictEqual(mine.bump, base.bump * 0.5);
  const look = Pics.lookOf(0.5 + 4 + 128 * Lib.code(def.id) + 0.5);
  assert.strictEqual(look.tile, mine.tile);
  assert.strictEqual(look.spin, 90);
  // changing it is seen at once, though its number is the same
  Lib.setCustom([{ ...def, scale: 1 }]);
  assert.strictEqual(Pics.lookOf(0.5 + 4 + 128 * Lib.code(def.id) + 0.5).tile, plain.tile);
  Lib.setCustom([]);
  assert.strictEqual(Lib.get(def.id), null);
});

test('a quarter turn of the picture', () => {
  const uvs = new Float32Array([1, 0, 0, 1]);
  Scene.quarter(uvs);
  assert.deepStrictEqual([...uvs].map((v) => v + 0), [0, 1, -1, 0]);
});
