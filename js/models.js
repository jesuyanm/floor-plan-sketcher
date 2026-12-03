/* Imported 3D models (OBJ, glTF, GLB). A model is read into flat-coloured triangles, set upright and on the floor,
   and kept on this device. The plan shows it from above; the 3D view shows the solid.
   A model: { id, name, dims: { w, h, d } in metres, pos: Float32Array (9 per triangle), col: Uint8Array (3 per
   triangle), edges: Float32Array (6 per line) }. Its x is across, y is up and z is toward the front. */
(function (root) {
  'use strict';

  const MAX_TRIANGLES = 120000;
  const GREY = [204, 204, 204];

  /* ---------- OBJ ---------- */

  function parseMtl(text) {
    const out = {};
    let name = null;
    for (const raw of String(text || '').split(/\r?\n/)) {
      const part = raw.trim().split(/\s+/);
      if (part[0] === 'newmtl') name = part.slice(1).join(' ');
      else if (part[0] === 'Kd' && name) out[name] = [0, 1, 2].map((i) => Math.round(Math.min(1, Math.max(0, Number(part[i + 1]) || 0)) * 255));
    }
    return out;
  }

  function parseObj(text, mtl = {}) {
    const verts = [], pos = [], col = [];
    let colour = GREY;
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line[0] === '#') continue;
      const part = line.split(/\s+/);
      if (part[0] === 'v') verts.push([Number(part[1]), Number(part[2]), Number(part[3])]);
      else if (part[0] === 'usemtl') colour = mtl[part.slice(1).join(' ')] || GREY;
      else if (part[0] === 'f') {
        const ids = part.slice(1).map((p) => { const i = parseInt(p.split('/')[0], 10); return i < 0 ? verts.length + i : i - 1; });
        for (let k = 1; k + 1 < ids.length; k++) {
          const tri = [ids[0], ids[k], ids[k + 1]].map((i) => verts[i]);
          if (tri.some((p) => !p)) continue;
          for (const p of tri) pos.push(p[0], p[1], p[2]);
          col.push(colour[0], colour[1], colour[2]);
        }
      }
      if (pos.length / 9 > MAX_TRIANGLES) throw new Error(tooBig(pos.length / 9));
    }
    return { pos: Float32Array.from(pos), col: Uint8Array.from(col) };
  }
  const tooBig = (n) => `This model has ${Math.round(n).toLocaleString()} triangles; the most this can hold is ${MAX_TRIANGLES.toLocaleString()}. Simplify it first, or pick a lighter one.`;

  /* ---------- glTF and GLB ---------- */

  const COMPONENT = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const mul = (a, b) => { // 4x4 column-major
    const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  };
  const local = (node) => {
    if (node.matrix) return node.matrix;
    const [x, y, z, w] = node.rotation || [0, 0, 0, 1], [sx, sy, sz] = node.scale || [1, 1, 1], [tx, ty, tz] = node.translation || [0, 0, 0];
    return [
      (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
      2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
      2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
      tx, ty, tz, 1,
    ];
  };

  function parseGltf(json, binaries) {
    if ((json.extensionsRequired || []).some((e) => /draco|meshopt/i.test(e))) throw new Error('This model is compressed in a way that cannot be read here. Export it again without compression.');
    const buffers = (json.buffers || []).map((b, i) => {
      if (binaries[i]) return binaries[i];
      if (b.uri && b.uri.startsWith('data:')) {
        const text = atob(b.uri.slice(b.uri.indexOf(',') + 1));
        return Uint8Array.from(text, (c) => c.charCodeAt(0)).buffer;
      }
      const wanted = String(b.uri || '').split('/').pop().toLowerCase();
      if (binaries[wanted]) return binaries[wanted];
      throw new Error(`The model's data file ${wanted || '(missing)'} was not chosen. Select it along with the model.`);
    });
    const read = (index) => {
      const acc = json.accessors[index], view = json.bufferViews[acc.bufferView || 0];
      const [Type, bytes] = COMPONENT[acc.componentType], n = SIZE[acc.type], stride = view.byteStride || bytes * n;
      const start = (view.byteOffset || 0) + (acc.byteOffset || 0), data = new DataView(buffers[view.buffer]);
      const out = new Float64Array(acc.count * n), getter = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[acc.componentType];
      for (let i = 0; i < acc.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = data[getter](start + i * stride + k * bytes, true);
      void Type;
      return out;
    };
    const colourOf = (m) => {
      const material = json.materials && json.materials[m];
      const pbr = material && material.pbrMetallicRoughness;
      const f = (pbr && pbr.baseColorFactor) || [1, 1, 1, 1];
      const plain = f[0] > 0.97 && f[1] > 0.97 && f[2] > 0.97 && pbr && pbr.baseColorTexture;
      return plain ? GREY : [0, 1, 2].map((i) => Math.round(Math.min(1, Math.max(0, f[i])) * 255));
    };
    const pos = [], col = [];
    const walk = (index, parent) => {
      const node = json.nodes[index], world = mul(parent, local(node));
      if (node.mesh != null) {
        for (const prim of json.meshes[node.mesh].primitives) {
          if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION == null) continue;
          const p = read(prim.attributes.POSITION), ids = prim.indices != null ? read(prim.indices) : Array.from({ length: p.length / 3 }, (_, i) => i);
          const colour = colourOf(prim.material);
          const at = (i) => {
            const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
            return [world[0] * x + world[4] * y + world[8] * z + world[12], world[1] * x + world[5] * y + world[9] * z + world[13], world[2] * x + world[6] * y + world[10] * z + world[14]];
          };
          for (let t = 0; t + 2 < ids.length; t += 3) {
            for (const i of [ids[t], ids[t + 1], ids[t + 2]]) pos.push(...at(i));
            col.push(colour[0], colour[1], colour[2]);
          }
          if (pos.length / 9 > MAX_TRIANGLES) throw new Error(tooBig(pos.length / 9));
        }
      }
      for (const child of node.children || []) walk(child, world);
    };
    const scene = json.scenes && json.scenes[json.scene || 0];
    const roots = scene ? scene.nodes : (json.nodes || []).map((_, i) => i);
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (const index of roots) walk(index, identity);
    return { pos: Float32Array.from(pos), col: Uint8Array.from(col) };
  }

  function parseGlb(buffer) {
    const head = new DataView(buffer);
    if (head.getUint32(0, true) !== 0x46546c67) throw new Error('That is not a GLB file.');
    let at = 12, json = null, bin = null;
    while (at + 8 <= buffer.byteLength) {
      const length = head.getUint32(at, true), kind = head.getUint32(at + 4, true);
      const chunk = buffer.slice(at + 8, at + 8 + length);
      if (kind === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk));
      else if (kind === 0x004e4942 && !bin) bin = chunk;
      at += 8 + length + ((4 - (length % 4)) % 4);
    }
    if (!json) throw new Error('That GLB file has no model in it.');
    return parseGltf(json, bin ? { 0: bin } : {});
  }

  /* ---------- reading chosen files ---------- */

  const ext = (name) => String(name).toLowerCase().split('.').pop();
  const stem = (name) => String(name).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const text = (file) => file.text();
  const bytes = (file) => file.arrayBuffer();

  /* Files chosen together: a model and, when it needs them, its .mtl or .bin. Returns { name, pos, col }. */
  async function readFiles(files) {
    const list = Array.from(files);
    const main = list.find((f) => ['obj', 'glb', 'gltf'].includes(ext(f.name)));
    if (!main) throw new Error('Choose an OBJ, glTF or GLB file.');
    const kind = ext(main.name);
    let raw;
    if (kind === 'obj') {
      const source = await text(main), mtls = {};
      for (const file of list.filter((f) => ext(f.name) === 'mtl')) Object.assign(mtls, parseMtl(await text(file)));
      raw = parseObj(source, mtls);
    } else if (kind === 'glb') {
      raw = parseGlb(await bytes(main));
    } else {
      const binaries = {};
      for (const file of list.filter((f) => ext(f.name) === 'bin')) binaries[file.name.toLowerCase()] = await bytes(file);
      raw = parseGltf(JSON.parse(await text(main)), binaries);
    }
    if (!raw.pos.length) throw new Error('There is nothing solid in that file.');
    return { name: stem(main.name), ...raw };
  }

  /* ---------- setting a model upright, on the floor and in metres ---------- */

  const FRONTS = { '+z': (x, z) => [x, z], '-z': (x, z) => [-x, -z], '+x': (x, z) => [-z, x], '-x': (x, z) => [z, -x] };

  /* `zUp` for models drawn with z as up; `front` is the way the model faces, as + or - x or z. */
  function normalise(raw, { zUp = false, front = '+z', name = 'Model', id } = {}) {
    const pos = new Float32Array(raw.pos), turn = FRONTS[front] || FRONTS['+z'];
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) {
      let x = pos[i], y = pos[i + 1], z = pos[i + 2];
      if (zUp) { const t = y; y = z; z = -t; }
      [x, z] = turn(x, z);
      pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
      for (const [k, v] of [[0, x], [1, y], [2, z]]) { if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    }
    const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
    const unit = extent > 30 ? 0.01 : 1; // most files are in metres; very large numbers are centimetres
    const mid = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = (pos[i] - mid[0]) * unit; pos[i + 1] = (pos[i + 1] - mid[1]) * unit; pos[i + 2] = (pos[i + 2] - mid[2]) * unit;
    }
    const dims = { w: Math.max(0.01, (max[0] - min[0]) * unit), h: Math.max(0.01, (max[1] - min[1]) * unit), d: Math.max(0.01, (max[2] - min[2]) * unit) };
    return { id: id || `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, dims, pos, col: new Uint8Array(raw.col), edges: featureEdges(pos, dims) };
  }

  /* The lines worth drawing: where two faces meet at a sharp angle, and open borders. */
  function featureEdges(pos, dims) {
    const q = Math.max(dims.w, dims.h, dims.d) * 1e-4 || 1e-4;
    const key = (i) => `${Math.round(pos[i] / q)},${Math.round(pos[i + 1] / q)},${Math.round(pos[i + 2] / q)}`;
    const edges = new Map();
    const tris = pos.length / 9;
    for (let t = 0; t < tris; t++) {
      const o = t * 9, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
      const bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-12) continue;
      nx /= l; ny /= l; nz /= l;
      for (let k = 0; k < 3; k++) {
        const i = o + k * 3, j = o + ((k + 1) % 3) * 3, a = key(i), b = key(j);
        if (a === b) continue;
        const id = a < b ? `${a}|${b}` : `${b}|${a}`;
        const hit = edges.get(id);
        if (hit) hit.n.push([nx, ny, nz]);
        else edges.set(id, { from: i, to: j, n: [[nx, ny, nz]] });
      }
    }
    const out = [];
    for (const { from, to, n } of edges.values()) {
      // two faces with nearly opposite normals are a flipped copy of the same face; one face is an open border
      const sharp = n.length === 1 || n.length > 2 || Math.abs(n[0][0] * n[1][0] + n[0][1] * n[1][1] + n[0][2] * n[1][2]) < 0.8;
      if (sharp) out.push(pos[from], pos[from + 1], pos[from + 2], pos[to], pos[to + 1], pos[to + 2]);
    }
    return Float32Array.from(out);
  }

  /* ---------- the picture from above, for the plan ---------- */

  const pictures = new Map();
  function topView(model, colour) {
    if (!root.document) return null;
    const key = `${model.id}:${colour ? 'c' : 'b'}`;
    if (pictures.has(key)) return pictures.get(key);
    const { w, d } = model.dims, long = 256, scale = long / Math.max(w, d);
    const canvas = root.document.createElement('canvas');
    canvas.width = Math.max(8, Math.ceil(w * scale)); canvas.height = Math.max(8, Math.ceil(d * scale));
    const c = canvas.getContext('2d'), { pos, col } = model, tris = pos.length / 9;
    const order = Array.from({ length: tris }, (_, i) => i).sort((a, b) => (pos[a * 9 + 1] + pos[a * 9 + 4] + pos[a * 9 + 7]) - (pos[b * 9 + 1] + pos[b * 9 + 4] + pos[b * 9 + 7]));
    c.lineJoin = 'round';
    for (const t of order) {
      const o = t * 9;
      const ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
      const bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1;
      const light = 0.62 + 0.38 * Math.abs(ny / l) - 0.08 * Math.abs(nx / l);
      let [r, g, b] = [col[t * 3], col[t * 3 + 1], col[t * 3 + 2]];
      if (!colour) { const grey = 0.3 * r + 0.59 * g + 0.11 * b; r = g = b = 130 + grey * 0.5; }
      const shade = (v) => Math.max(0, Math.min(255, Math.round(v * light)));
      c.fillStyle = c.strokeStyle = `rgb(${shade(r)}, ${shade(g)}, ${shade(b)})`;
      c.lineWidth = 0.6;
      c.beginPath();
      for (let k = 0; k < 3; k++) {
        const x = (pos[o + k * 3] + w / 2) * scale, y = (pos[o + k * 3 + 2] + d / 2) * scale;
        if (k) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.closePath(); c.fill(); c.stroke();
    }
    pictures.set(key, canvas);
    return canvas;
  }

  /* ---------- keeping them on this device ---------- */

  const models = new Map(), listeners = [];
  let database = null;
  const open = () => new Promise((resolve, reject) => {
    if (database) { resolve(database); return; }
    if (!root.indexedDB) { reject(new Error('This browser cannot keep models.')); return; }
    const request = root.indexedDB.open('floorplan-models', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('models', { keyPath: 'id' });
    request.onsuccess = () => { database = request.result; resolve(database); };
    request.onerror = () => reject(request.error);
  });
  const store = async (mode) => (await open()).transaction('models', mode).objectStore('models');
  const done = (request) => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const changed = () => listeners.forEach((fn) => fn());

  async function load() {
    try {
      for (const m of await done((await store('readonly')).getAll())) models.set(m.id, m);
    } catch { /* no saved models, or none can be kept */ }
    changed();
  }
  async function add(model) {
    models.set(model.id, model);
    changed();
    try { await done((await store('readwrite')).put(model)); } catch { /* it stays for this visit */ }
    return model;
  }
  /* Held for a preview only: not kept, and not announced. */
  const stage = (model) => { for (const key of [...pictures.keys()]) if (key.startsWith(`${model.id}:`)) pictures.delete(key); models.set(model.id, model); };
  async function remove(id) {
    models.delete(id);
    for (const key of [...pictures.keys()]) if (key.startsWith(`${id}:`)) pictures.delete(key);
    changed();
    try { await done((await store('readwrite')).delete(id)); } catch { /* already gone */ }
  }

  /* ---------- the models that come with the app ---------- */
  /* The models that ship with the app, packed by tools/pack_scopia.py (Scopia, Creative Commons Attribution) and
     tools/pack_real.py (Poly Haven, public domain), and fetched the first time they are wanted. */
  const PACKS = [{ prefix: 'scopia-', base: 'models/scopia/' }, { prefix: 'real-', base: 'models/real/' }, { prefix: 'built-', base: 'models/built/' }];
  const packed = new Map(), pending = new Map(), arrivals = [], listings = new Map();
  const packOf = (id) => PACKS.find((p) => String(id).startsWith(p.prefix)) || null;
  const shipped = (id) => !!packOf(id);

  function unpack(buffer, entry, prefix = 'scopia-') {
    const view = new DataView(buffer), n = view.getUint32(0, true);
    const dims = { w: view.getFloat32(4, true), h: view.getFloat32(8, true), d: view.getFloat32(12, true) };
    const mins = [0, 1, 2].map((i) => view.getFloat32(16 + i * 4, true)), range = [dims.w, dims.h, dims.d];
    const pos = new Float32Array(n * 9), col = new Uint8Array(n * 3);
    for (let i = 0; i < n * 9; i++) pos[i] = ((view.getInt16(40 + i * 2, true) + 32768) / 65535) * range[i % 3] + mins[i % 3];
    col.set(new Uint8Array(buffer, 40 + n * 18, n * 3));
    return { id: `${prefix}${entry.id}`, name: entry.name, dims, pos, col, edges: featureEdges(pos, dims), toon: !!entry.toon };
  }
  /* what ships in one pack: [{ id, name, w, d, h, words, ... }] */
  function packList(pack) {
    if (!listings.has(pack.prefix)) listings.set(pack.prefix, (typeof fetch === 'function' ? fetch(`${pack.base}index.json`).then((r) => (r.ok ? r.json() : [])) : Promise.resolve([])).catch(() => []));
    return listings.get(pack.prefix);
  }
  const shippedList = () => packList(PACKS[0]);
  function ensure(id) {
    if (packed.has(id)) return Promise.resolve(packed.get(id));
    const pack = packOf(id);
    if (!pack || typeof fetch !== 'function') return Promise.resolve(null);
    if (!pending.has(id)) {
      const key = id.slice(pack.prefix.length);
      pending.set(id, packList(pack).then(async (all) => {
        const entry = all.find((e) => e.id === key);
        if (!entry) return null;
        const reply = await fetch(`${pack.base}${key}.bin`);
        if (!reply.ok) return null;
        const model = unpack(await reply.arrayBuffer(), entry, pack.prefix);
        packed.set(id, model);
        arrivals.forEach((fn) => fn(model));
        return model;
      }).catch(() => null));
    }
    return pending.get(id);
  }
  const lookup = (id) => {
    const found = models.get(id) || packed.get(id);
    if (!found && shipped(id)) ensure(id);
    return found || null;
  };

  const Models = {
    readFiles, normalise, topView, load, add, remove, stage, parseObj, parseMtl, parseGltf, parseGlb,
    unpack, get: lookup, ensure, shippedList, shipped, onArrival: (fn) => arrivals.push(fn), isLoaded: (id) => models.has(id) || packed.has(id),
    all: () => [...models.values()],
    onChange: (fn) => listeners.push(fn),
    MAX_TRIANGLES,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Models;
  else root.Models = Models;
})(this);
