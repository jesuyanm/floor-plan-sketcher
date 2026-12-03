const test = require('node:test');
const assert = require('node:assert/strict');
const Models = require('../js/models.js');

// a unit cube as OBJ, drawn with z up and 200 units wide
const cube = (s = 1) => {
  const v = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]].map((p) => `v ${p.map((x) => x * s).join(' ')}`);
  return `${v.join('\n')}\nusemtl red\nf 1 2 3 4\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n`;
};

test('OBJ quads become triangles and take colour from the MTL', () => {
  const mtl = Models.parseMtl('newmtl red\nKd 1 0 0\n');
  const raw = Models.parseObj(cube(), mtl);
  assert.equal(raw.pos.length / 9, 12);
  assert.deepEqual([...raw.col.slice(0, 3)], [255, 0, 0]);
});

test('negative OBJ indices count back from the latest vertex', () => {
  const raw = Models.parseObj('v 0 0 0\nv 1 0 0\nv 0 1 0\nf -3 -2 -1\n');
  assert.equal(raw.pos.length / 9, 1);
});

test('a model is set on the floor, centred, and its size measured', () => {
  const m = Models.normalise(Models.parseObj(cube(2)), { name: 'Box' });
  assert.deepEqual([m.dims.w, m.dims.h, m.dims.d].map((x) => Math.round(x * 100) / 100), [2, 2, 2]);
  let low = Infinity;
  for (let i = 1; i < m.pos.length; i += 3) low = Math.min(low, m.pos[i]);
  assert.ok(Math.abs(low) < 1e-6);
  assert.equal(m.edges.length / 6, 12); // twelve edges of a cube
});

test('a model in centimetres is brought to metres', () => {
  const m = Models.normalise(Models.parseObj(cube(200)), {});
  assert.ok(Math.abs(m.dims.w - 2) < 1e-6);
});

test('z-up models stand upright', () => {
  const tall = 'v 0 0 0\nv 1 0 0\nv 0 0 3\nf 1 2 3\n';
  const m = Models.normalise(Models.parseObj(tall), { zUp: true });
  assert.ok(Math.abs(m.dims.h - 3) < 1e-6);
});

test('GLB: a triangle with a colour is read, with node transforms', () => {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const json = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation: [5, 0, 0] }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0, 1, 0, 1] } }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }], buffers: [{ byteLength: 36 }],
  };
  let text = JSON.stringify(json); while (text.length % 4) text += ' ';
  const body = new TextEncoder().encode(text);
  const total = 12 + 8 + body.length + 8 + 36, glb = new ArrayBuffer(total), view = new DataView(glb);
  view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, total, true);
  view.setUint32(12, body.length, true); view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(glb, 20, body.length).set(body);
  view.setUint32(20 + body.length, 36, true); view.setUint32(24 + body.length, 0x004e4942, true);
  new Uint8Array(glb, 28 + body.length, 36).set(new Uint8Array(positions.buffer));
  const raw = Models.parseGlb(glb);
  assert.equal(raw.pos.length / 9, 1);
  assert.equal(raw.pos[0], 5);
  assert.deepEqual([...raw.col], [0, 255, 0]);
});

test('too many triangles are refused with a plain message', () => {
  const lines = ['v 0 0 0', 'v 1 0 0', 'v 0 1 0'];
  for (let i = 0; i < 120100; i++) lines.push('f 1 2 3');
  assert.throws(() => Models.parseObj(lines.join('\n')), /triangles/);
});
