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

const DAE = `<?xml version="1.0"?><COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema"><asset><unit name="inch" meter="0.0254"/><up_axis>Z_UP</up_axis></asset>
<library_effects><effect id="e1"><profile_COMMON><technique><phong><diffuse><color>1 0 0 1</color></diffuse></phong></technique></profile_COMMON></effect></library_effects>
<library_materials><material id="m1"><instance_effect url="#e1"/></material></library_materials>
<library_geometries><geometry id="g"><mesh>
<source id="p"><float_array id="pa" count="12">0 0 0 100 0 0 100 100 0 0 100 0</float_array><technique_common><accessor source="#pa" count="4" stride="3"/></technique_common></source>
<vertices id="v"><input semantic="POSITION" source="#p"/></vertices>
<polylist material="sym" count="1"><input semantic="VERTEX" source="#v" offset="0"/><vcount>4</vcount><p>0 1 2 3</p></polylist>
</mesh></geometry></library_geometries>
<library_visual_scenes><visual_scene id="s"><node><translate>0 0 50</translate><instance_geometry url="#g"><bind_material><technique_common><instance_material symbol="sym" target="#m1"/></technique_common></bind_material></instance_geometry></node></visual_scene></library_visual_scenes>
<scene><instance_visual_scene url="#s"/></scene></COLLADA>`;

test('Collada: a quad is split into triangles, coloured, set upright and brought to metres', () => {
  const raw = Models.parseDae(DAE);
  assert.strictEqual(raw.pos.length / 9, 2);
  assert.deepStrictEqual(Array.from(raw.col.slice(0, 3)), [255, 0, 0]);
  const ys = Array.from(raw.pos).filter((_, i) => i % 3 === 1);
  assert.ok(Math.abs(Math.max(...ys) - 50 * 0.0254) < 1e-6); // z-up: the 50 unit lift is height
});

test('a zip with a Collada file in it is opened, stored or compressed', async () => {
  const zlib = require('zlib');
  const zip = (name, data, method) => {
    const raw = Buffer.from(data), body = method === 8 ? zlib.deflateRawSync(raw) : raw, n = Buffer.from(name);
    const local = Buffer.alloc(30 + n.length); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(method, 8); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(n.length, 26); n.copy(local, 30);
    const cen = Buffer.alloc(46 + n.length); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(method, 10); cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(raw.length, 24); cen.writeUInt16LE(n.length, 28); cen.writeUInt32LE(0, 42); n.copy(cen, 46);
    const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(cen.length, 12); end.writeUInt32LE(local.length + body.length, 16);
    return Buffer.concat([local, body, cen, end]);
  };
  for (const method of [0, 8]) {
    const buf = zip('models/chair.dae', DAE, method);
    const file = { name: 'chair.zip', arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) };
    const out = await Models.readFiles([file]);
    assert.strictEqual(out.name, 'chair');
    assert.strictEqual(out.pos.length / 9, 2);
  }
});

test('a SketchUp file is refused with a pointer to Collada', async () => {
  await assert.rejects(Models.readFiles([{ name: 'chair.skp' }]), /Collada/);
});

test('Collada: a texture picture gives each triangle the colour it has at its coordinates (v counts up from the bottom)', () => {
  const dae = `<COLLADA><asset><up_axis>Y_UP</up_axis></asset>
<library_images><image id="im"><init_from>pics/Tex.PNG</init_from></image></library_images>
<library_effects><effect id="e"><profile_COMMON><newparam sid="surf"><surface type="2D"><init_from>im</init_from></surface></newparam><newparam sid="samp"><sampler2D><source>surf</source></sampler2D></newparam>
<technique><phong><diffuse><texture texture="samp" texcoord="UVSET0"/></diffuse></phong></technique></profile_COMMON></effect></library_effects>
<library_materials><material id="m"><instance_effect url="#e"/></material></library_materials>
<library_geometries><geometry id="g"><mesh>
<source id="p"><float_array id="pa" count="9">0 0 0 1 0 0 0 1 0</float_array><technique_common><accessor source="#pa" count="3" stride="3"/></technique_common></source>
<source id="t"><float_array id="ta" count="6">0.1 0.9 0.3 0.9 0.1 0.7</float_array><technique_common><accessor source="#ta" count="3" stride="2"/></technique_common></source>
<vertices id="v"><input semantic="POSITION" source="#p"/></vertices>
<triangles material="sym" count="1"><input semantic="VERTEX" source="#v" offset="0"/><input semantic="TEXCOORD" source="#t" offset="0" set="0"/><p>0 1 2</p></triangles>
</mesh></geometry></library_geometries>
<library_visual_scenes><visual_scene id="s"><node><instance_geometry url="#g"><bind_material><technique_common><instance_material symbol="sym" target="#m"><bind_vertex_input semantic="UVSET0" input_semantic="TEXCOORD" input_set="0"/></instance_material></technique_common></bind_material></instance_geometry></node></visual_scene></library_visual_scenes>
<scene><instance_visual_scene url="#s"/></scene></COLLADA>`;
  // a 2 x 2 picture: top row red, green; bottom row blue, white. The triangle's centre is at u 0.17, v 0.83: near the top left.
  const data = Uint8ClampedArray.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
  const raw = Models.parseDae(dae, (name) => (name === 'tex.png' ? { w: 2, h: 2, data } : null));
  assert.deepStrictEqual(Array.from(raw.col), [255, 0, 0]);
  const bottom = Models.parseDae(dae.replace('0.1 0.9 0.3 0.9 0.1 0.7', '0.1 0.1 0.3 0.1 0.1 0.3'), (name) => ({ w: 2, h: 2, data }));
  assert.deepStrictEqual(Array.from(bottom.col), [0, 0, 255]);
});

test('a model splits into its colour groups, and an item can hide or recolour one', () => {
  // two triangles of wood, one of dark metal
  const tri = (x) => [x, 0, 0, x + 1, 0, 0, x, 1, 0];
  const model = { id: 'furn-test', dims: { w: 3, h: 1, d: 1 }, pos: Float32Array.from([...tri(0), ...tri(1), ...tri(2)]), col: Uint8Array.from([150, 100, 60, 152, 102, 62, 30, 30, 32]), edges: new Float32Array(0) };
  const { list, of } = Models.groups(model);
  assert.equal(list.length, 2);
  assert.equal(of[0], of[1]);
  assert.notEqual(of[0], of[2]);
  assert.equal(Models.dressed(model, undefined), model);
  const metal = `g${of[2]}`;
  const without = Models.dressed(model, { [metal]: { off: true } });
  assert.equal(without.pos.length, 18);
  const red = Models.dressed(model, { [`g${of[0]}`]: { fill: '#ff0000', mat: 'metal' } });
  assert.ok(red.col[0] > 200 && red.col[1] < 20);
  assert.equal(red.mats[0], 'metal');
  assert.equal(Models.dressed(model, { [`g${of[0]}`]: { fill: '#ff0000', mat: 'metal' } }), red);
});

test('a double-sided flat panel has lines round its border only, not across its triangles', () => {
  const { featureEdges } = require('../js/models.js');
  const A = [0, 0, 0], B = [1, 0, 0], C = [1, 1, 0], D = [0, 1, 0];
  const pos = Float32Array.from([A, B, C, A, C, D, /* the back */ A, C, B, A, D, C].flat());
  const edges = featureEdges(pos, { w: 1, h: 1, d: 0.01 });
  for (let i = 0; i < edges.length; i += 6) {
    const dx = edges[i + 3] - edges[i], dy = edges[i + 4] - edges[i + 1];
    assert.ok(!dx || !dy, 'no line along the diagonal');
  }
});

test('a finely meshed model keeps its long edges and drops loose little dashes', () => {
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  // a flat 1 m sheet in 2 cm squares (5000 triangles, border all round), and one 1 cm scrap floating above it
  for (let x = 0; x < 50; x++) for (let z = 0; z < 50; z++) {
    const p = (i, j) => [i * 0.02, 0, j * 0.02];
    tri(p(x, z), p(x + 1, z), p(x + 1, z + 1));
    tri(p(x, z), p(x + 1, z + 1), p(x, z + 1));
  }
  tri([0.5, 0.2, 0.5], [0.51, 0.2, 0.5], [0.5, 0.2, 0.51]);
  const edges = Models.featureEdges(Float32Array.from(pos), { w: 1, h: 0.2, d: 1 });
  assert.equal(edges.length / 6, 200);
});

test('glTF: material colours are read as linear light, and a texture gives each triangle its colour', () => {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), coords = new Float32Array([0.6, 0.1, 0.9, 0.1, 0.6, 0.4]);
  const buffer = new ArrayBuffer(60);
  new Float32Array(buffer, 0, 9).set(positions);
  new Float32Array(buffer, 36, 6).set(coords);
  const make = (pbr) => ({
    nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, material: 0 }] }], materials: [{ pbrMetallicRoughness: pbr }],
    textures: [{ source: 0 }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 24 }], buffers: [{ byteLength: 60 }],
  });
  const two = { w: 2, h: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 150, 110, 60, 255]) }; // red half, wood half
  const colour = (pbr, pictures) => [...Models.parseGltf(make(pbr), { 0: buffer }, pictures).col];
  assert.deepEqual(colour({ baseColorFactor: [0.2158605, 0.2158605, 0.2158605, 1] }, []), [128, 128, 128]);
  assert.deepEqual(colour({ baseColorTexture: { index: 0 } }, [two]), [150, 110, 60]);
  assert.deepEqual(colour({ baseColorTexture: { index: 0 } }, []), [204, 204, 204], 'a picture that cannot be opened');
});
