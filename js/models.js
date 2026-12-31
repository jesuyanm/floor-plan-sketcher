/* Imported 3D models (OBJ, glTF, GLB, Collada, and zips of them). A model is read into flat-coloured triangles, set upright and on the floor,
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

  // glTF keeps a material's colour in linear light; a model's colours here are the ones seen on a screen
  const toScreen = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

  /* `pictures` are the file's images already opened, by their number: { w, h, data }, where this device can open them. */
  function parseGltf(json, binaries, pictures = []) {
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
    const lookOf = (m) => {
      const material = json.materials && json.materials[m];
      const pbr = material && material.pbrMetallicRoughness;
      const factor = (pbr && pbr.baseColorFactor) || [1, 1, 1, 1], texture = pbr && pbr.baseColorTexture;
      const picture = texture && pictures[json.textures?.[texture.index]?.source];
      const flat = (rgb) => rgb.map((v) => Math.round(toScreen(Math.min(1, Math.max(0, v))) * 255));
      // a textured surface whose picture cannot be opened is left grey rather than guessed white
      const unread = texture && !picture && factor[0] > 0.97 && factor[1] > 0.97 && factor[2] > 0.97;
      return { factor, picture, set: texture?.texCoord || 0, colour: unread ? GREY : flat(factor.slice(0, 3)), flat };
    };
    const pos = [], col = [];
    const walk = (index, parent) => {
      const node = json.nodes[index], world = mul(parent, local(node));
      if (node.mesh != null) {
        for (const prim of json.meshes[node.mesh].primitives) {
          if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION == null) continue;
          const p = read(prim.attributes.POSITION), ids = prim.indices != null ? read(prim.indices) : Array.from({ length: p.length / 3 }, (_, i) => i);
          const look = lookOf(prim.material);
          const coords = look.picture && prim.attributes[`TEXCOORD_${look.set}`] != null ? read(prim.attributes[`TEXCOORD_${look.set}`]) : null;
          const bits = coords ? { 5121: 255, 5123: 65535 }[json.accessors[prim.attributes[`TEXCOORD_${look.set}`]].componentType] || 1 : 1;
          /* the picture's colour in the middle of a triangle, tinted as the material says */
          const painted = (corners) => {
            const mean = (k) => corners.reduce((sum, i) => sum + coords[i * 2 + k] / bits, 0) / 3, { w, h, data } = look.picture;
            const wrap = (v) => ((v % 1) + 1) % 1;
            const px = (Math.min(h - 1, Math.floor(wrap(mean(1)) * h)) * w + Math.min(w - 1, Math.floor(wrap(mean(0)) * w))) * 4;
            return look.flat([0, 1, 2].map((k) => toLinear(data[px + k] / 255) * look.factor[k]));
          };
          const at = (i) => {
            const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
            return [world[0] * x + world[4] * y + world[8] * z + world[12], world[1] * x + world[5] * y + world[9] * z + world[13], world[2] * x + world[6] * y + world[10] * z + world[14]];
          };
          for (let t = 0; t + 2 < ids.length; t += 3) {
            const corners = [ids[t], ids[t + 1], ids[t + 2]];
            for (const i of corners) pos.push(...at(i));
            const colour = coords ? painted(corners) : look.colour;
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

  /* A GLB file's two halves: the description and the numbers. */
  function openGlb(buffer) {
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
    return { json, binaries: bin ? { 0: bin } : {} };
  }
  function parseGlb(buffer, pictures) {
    const { json, binaries } = openGlb(buffer);
    return parseGltf(json, binaries, pictures);
  }


  /* ---------- Collada (.dae), the download most 3D Warehouse and SketchUp models offer ---------- */

  /* A small XML reader: { tag, attrs, kids, text }. Enough for Collada; no browser parser needed. */
  function parseXml(src) {
    const top = { tag: '#', attrs: {}, kids: [], text: '' }, stack = [top];
    const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
    let m;
    while ((m = re.exec(src))) {
      const at = stack[stack.length - 1];
      if (m[1] !== undefined) at.text += m[1];
      else if (m[3]) {
        if (m[2]) { if (stack.length > 1) stack.pop(); continue; }
        const attrs = {};
        String(m[4] || '').replace(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (_, k, __, a, b) => { attrs[k] = a !== undefined ? a : b; return ''; });
        const node = { tag: m[3].replace(/^.*:/, ''), attrs, kids: [], text: '' };
        at.kids.push(node);
        if (!m[5]) stack.push(node);
      } else if (m[6]) at.text += m[6];
    }
    return top;
  }
  const numbers = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).map(Number);

  /* `pixels(name)` may return { w, h, data } (RGBA) for a texture picture, so each triangle can take the colour its picture has there. */
  function parseDae(source, pixels) {
    const doc = parseXml(source), ids = new Map();
    const index = (n) => { if (n.attrs.id) ids.set(n.attrs.id, n); n.kids.forEach(index); };
    index(doc);
    const kid = (n, tag) => n.kids.find((k) => k.tag === tag), kids = (n, tag) => n.kids.filter((k) => k.tag === tag);
    const deep = (n, tag) => { if (n.tag === tag) return n; for (const k of n.kids) { const f = deep(k, tag); if (f) return f; } return null; };
    const ref = (url) => ids.get(String(url || '').replace(/^#/, ''));
    const collada = kid(doc, 'COLLADA');
    if (!collada) throw new Error('That is not a Collada (.dae) file.');
    const asset = kid(collada, 'asset'), unitNode = asset && kid(asset, 'unit'), upNode = asset && kid(asset, 'up_axis');
    const unit = unitNode && Number(unitNode.attrs.meter) > 0 ? Number(unitNode.attrs.meter) : 1, up = upNode ? upNode.text.trim() : 'Y_UP';
    const base = (path) => String(path || '').split(/[\\/]/).pop().toLowerCase();
    const rgb = (t) => { const c = numbers(t); return c.length >= 3 ? [0, 1, 2].map((i) => Math.round(Math.min(1, Math.max(0, c[i])) * 255)) : null; };

    /* A material's look: a flat colour and, when it has one, the picture its diffuse takes. */
    const looks = new Map();
    const look = (materialId) => {
      if (looks.has(materialId)) return looks.get(materialId);
      let out = { colour: GREY, image: null, uv: null };
      const material = ids.get(materialId), inst = material && kid(material, 'instance_effect'), effect = inst && ref(inst.attrs.url);
      const shader = effect && ['phong', 'lambert', 'blinn', 'constant'].map((t) => deep(effect, t)).find(Boolean);
      const diffuse = shader && (kid(shader, 'diffuse') || kid(shader, 'emission'));
      if (diffuse) {
        const color = kid(diffuse, 'color'), texture = kid(diffuse, 'texture'), param = kid(diffuse, 'param');
        if (color) out.colour = rgb(color.text) || GREY;
        else if (param) { const np = effect.kids.concat(...effect.kids.map((k) => k.kids), ...effect.kids.map((k) => k.kids.flatMap((j) => j.kids))).find((n) => n.tag === 'newparam' && n.attrs.sid === param.attrs.ref); const c = np && kid(np, 'float4'); if (c) out.colour = rgb(c.text) || GREY; }
        if (texture) {
          // the texture names a sampler, which names a surface, which names an image; Collada 1.5 names the image directly
          const find = (sid) => { let hit = null; const walk = (n) => { if (n.tag === 'newparam' && n.attrs.sid === sid) hit = n; n.kids.forEach(walk); }; walk(effect); return hit; };
          let imageId = texture.attrs.texture;
          const sampler = find(texture.attrs.texture), sam = sampler && kid(sampler, 'sampler2D');
          if (sam) { const src = kid(sam, 'source'), surf = src && find(src.text.trim()), surface = surf && kid(surf, 'surface'), init = surface && kid(surface, 'init_from'); if (init) imageId = init.text.trim(); else if (src) imageId = src.text.trim(); }
          const image = ids.get(imageId), file = image && (kid(image, 'init_from') || deep(image, 'init_from'));
          out.image = file ? base(file.text) : null;
          out.uv = texture.attrs.texcoord || null;
          if (out.image && !(pixels && pixels(out.image))) out.image = null;
        }
      }
      looks.set(materialId, out);
      return out;
    };

    const pos = [], col = [];
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const mul = (a, b) => { const o = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) o[r * 4 + c] += a[r * 4 + k] * b[k * 4 + c]; return o; };
    const local = (node) => {
      let m = identity;
      for (const k of node.kids) {
        const v = numbers(k.text);
        if (k.tag === 'matrix' && v.length === 16) m = mul(m, v);
        else if (k.tag === 'translate' && v.length >= 3) m = mul(m, [1, 0, 0, v[0], 0, 1, 0, v[1], 0, 0, 1, v[2], 0, 0, 0, 1]);
        else if (k.tag === 'scale' && v.length >= 3) m = mul(m, [v[0], 0, 0, 0, 0, v[1], 0, 0, 0, 0, v[2], 0, 0, 0, 0, 1]);
        else if (k.tag === 'rotate' && v.length >= 4) {
          const l = Math.hypot(v[0], v[1], v[2]) || 1, x = v[0] / l, y = v[1] / l, z = v[2] / l, a = (v[3] * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
          m = mul(m, [t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0, t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0, t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0, 0, 0, 0, 1]);
        }
      }
      return m;
    };

    const addGeometry = (geometry, matrix, binding) => {
      const mesh = kid(geometry, 'mesh');
      if (!mesh) return;
      const source = (url) => { const n = ref(url), arr = n && kid(n, 'float_array'), acc = n && deep(n, 'accessor'); return arr ? { data: numbers(arr.text), stride: acc && Number(acc.attrs.stride) > 0 ? Number(acc.attrs.stride) : 3 } : null; };
      const vertexSource = (id) => { const v = ids.get(id), input = v && kids(v, 'input').find((i) => i.attrs.semantic === 'POSITION'); return input && source(input.attrs.source); };
      for (const prim of mesh.kids.filter((k) => ['triangles', 'polylist', 'polygons', 'trifans', 'tristrips'].includes(k.tag))) {
        const inputs = kids(prim, 'input'), stride = Math.max(...inputs.map((i) => Number(i.attrs.offset) || 0)) + 1;
        const vin = inputs.find((i) => i.attrs.semantic === 'VERTEX');
        if (!vin) continue;
        const positions = vertexSource(String(vin.attrs.source).replace(/^#/, ''));
        if (!positions) continue;
        const offset = Number(vin.attrs.offset) || 0, bound = binding[prim.attrs.material], target = bound && bound.target, mat = target ? look(target) : { colour: GREY, image: null };
        // the picture's coordinates: the set this material's texture asks for, else the first
        let uvs = null, uvOffset = 0, picture = null;
        if (mat.image) {
          const wanted = bound.uv && mat.uv && bound.uv[mat.uv] !== undefined ? String(bound.uv[mat.uv]) : null;
          const sets = inputs.filter((i) => i.attrs.semantic === 'TEXCOORD'), pick = (wanted !== null && sets.find((i) => String(i.attrs.set || 0) === wanted)) || sets[0];
          if (pick) { uvs = source(pick.attrs.source); uvOffset = Number(pick.attrs.offset) || 0; picture = pixels(mat.image); }
        }
        const faces = []; // each: the index tuples of one polygon (or strip/fan, already split into triangles)
        const tuple = (p, at) => { const o = at * stride; return [p[o + offset], uvs ? p[o + uvOffset] : 0]; };
        const polygons = [];
        if (prim.tag === 'triangles') { const p = numbers(kid(prim, 'p') && kid(prim, 'p').text), n = Math.floor(p.length / stride / 3); for (let t = 0; t < n; t++) polygons.push([0, 1, 2].map((k) => tuple(p, t * 3 + k))); }
        else if (prim.tag === 'polylist') { const vc = numbers(kid(prim, 'vcount') && kid(prim, 'vcount').text), p = numbers(kid(prim, 'p') && kid(prim, 'p').text); let at = 0; for (const c of vc) { const f = []; for (let k = 0; k < c; k++) f.push(tuple(p, at + k)); polygons.push(f); at += c; } }
        else if (prim.tag === 'polygons') for (const pn of kids(prim, 'p')) { const p = numbers(pn.text), f = []; for (let k = 0; k < Math.floor(p.length / stride); k++) f.push(tuple(p, k)); polygons.push(f); }
        else for (const pn of kids(prim, 'p')) {
          const p = numbers(pn.text), n = Math.floor(p.length / stride);
          for (let k = 2; k < n; k++) polygons.push(prim.tag === 'trifans' ? [tuple(p, 0), tuple(p, k - 1), tuple(p, k)] : (k % 2 ? [tuple(p, k - 1), tuple(p, k - 2), tuple(p, k)] : [tuple(p, k - 2), tuple(p, k - 1), tuple(p, k)]));
        }
        for (const f of polygons) for (let k = 1; k + 1 < f.length; k++) {
          const tri = [f[0], f[k], f[k + 1]];
          for (const [vi] of tri) {
            const o = vi * positions.stride, x = positions.data[o], y = positions.data[o + 1], z = positions.data[o + 2];
            pos.push(matrix[0] * x + matrix[1] * y + matrix[2] * z + matrix[3], matrix[4] * x + matrix[5] * y + matrix[6] * z + matrix[7], matrix[8] * x + matrix[9] * y + matrix[10] * z + matrix[11]);
          }
          let colour = mat.colour;
          if (picture && uvs) {
            let u = 0, v = 0;
            for (const [, ti] of tri) { u += uvs.data[ti * uvs.stride]; v += uvs.data[ti * uvs.stride + 1]; }
            u = ((u / 3) % 1 + 1) % 1; v = ((v / 3) % 1 + 1) % 1; // the picture repeats; Collada's v counts up from the bottom
            const px = (Math.min(picture.h - 1, Math.floor((1 - v) * picture.h)) * picture.w + Math.min(picture.w - 1, Math.floor(u * picture.w))) * 4;
            colour = [picture.data[px], picture.data[px + 1], picture.data[px + 2]];
          }
          col.push(colour[0], colour[1], colour[2]);
          if (col.length / 3 > MAX_TRIANGLES) throw new Error(tooBig(col.length / 3));
        }
      }
    };
    const instances = (node, matrix, depth) => {
      if (depth > 24) return;
      const m = mul(matrix, local(node));
      for (const k of node.kids) {
        if (k.tag === 'instance_geometry') {
          const binding = {}, common = deep(k, 'technique_common');
          for (const im of common ? kids(common, 'instance_material') : []) {
            const uv = {};
            for (const bv of kids(im, 'bind_vertex_input')) if (bv.attrs.input_semantic === 'TEXCOORD') uv[bv.attrs.semantic] = bv.attrs.input_set;
            binding[im.attrs.symbol] = { target: String(im.attrs.target || '').replace(/^#/, ''), uv };
          }
          const g = ref(k.attrs.url); if (g) addGeometry(g, m, binding);
        } else if (k.tag === 'instance_node') { const n = ref(k.attrs.url); if (n) instances(n, m, depth + 1); }
        else if (k.tag === 'node') instances(k, m, depth + 1);
      }
    };
    const scene = kid(collada, 'scene'), vs = scene && kid(scene, 'instance_visual_scene'), visual = vs && ref(vs.attrs.url);
    if (visual) for (const n of kids(visual, 'node')) instances(n, identity, 0);
    else for (const g of kids(kid(collada, 'library_geometries') || { kids: [] }, 'geometry')) addGeometry(g, identity, {});
    // set upright (Y up) and in metres
    for (let i = 0; i < pos.length; i += 3) {
      let x = pos[i], y = pos[i + 1], z = pos[i + 2];
      if (up === 'Z_UP') [y, z] = [z, -y]; else if (up === 'X_UP') [x, y] = [-y, x];
      pos[i] = x * unit; pos[i + 1] = y * unit; pos[i + 2] = z * unit;
    }
    return { pos: Float32Array.from(pos), col: Uint8Array.from(col) };
  }

  /* ---------- zip, kmz: the Collada download comes zipped with its pictures ---------- */

  async function unzip(buffer) {
    const view = new DataView(buffer), u8 = new Uint8Array(buffer);
    let end = -1;
    for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65600); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('That zip file could not be read.');
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    const out = [], decoder = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (view.getUint32(at, true) !== 0x02014b50) break;
      const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true), nameLen = view.getUint16(at + 28, true), extraLen = view.getUint16(at + 30, true), noteLen = view.getUint16(at + 32, true), head = view.getUint32(at + 42, true);
      const name = decoder.decode(u8.subarray(at + 46, at + 46 + nameLen));
      at += 46 + nameLen + extraLen + noteLen;
      if (name.endsWith('/') || !/\.(dae|obj|mtl|glb|gltf|bin|jpe?g|png)$/i.test(name)) continue;
      const start = head + 30 + view.getUint16(head + 26, true) + view.getUint16(head + 28, true);
      let data = u8.slice(start, start + size);
      if (method === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open zip files. Unzip it first, then choose the model file inside.');
        data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      } else if (method !== 0) continue;
      const base = name.split('/').pop();
      out.push({ name: base, text: async () => decoder.decode(data), arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) });
    }
    return out;
  }

  /* ---------- reading chosen files ---------- */

  const ext = (name) => String(name).toLowerCase().split('.').pop();
  const stem = (name) => String(name).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const text = (file) => file.text();
  const bytes = (file) => file.arrayBuffer();

  /* A picture opened for reading its colours, at most 1024 across; nothing where this device cannot. */
  async function picture(data, type) {
    if (!(root.document && root.createImageBitmap)) return undefined;
    try {
      const bmp = await root.createImageBitmap(new Blob([data], type ? { type } : {})), size = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
      const cv = root.document.createElement('canvas');
      cv.width = Math.max(1, Math.round(bmp.width * size));
      cv.height = Math.max(1, Math.round(bmp.height * size));
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(bmp, 0, 0, cv.width, cv.height);
      return { w: cv.width, h: cv.height, data: cx.getImageData(0, 0, cv.width, cv.height).data };
    } catch (_) { return undefined; } // a picture that will not open leaves its flat colour
  }
  /* The images of a glTF file, wherever it keeps them: inside its numbers, in the text, or in files chosen with it. */
  async function gltfPictures(json, binaries, list) {
    const out = [];
    for (const image of json.images || []) {
      let data = null;
      if (image.bufferView != null) {
        const view = json.bufferViews[image.bufferView], buffer = binaries[view.buffer];
        if (buffer) data = buffer.slice(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
      } else if (String(image.uri || '').startsWith('data:')) {
        data = Uint8Array.from(atob(image.uri.slice(image.uri.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;
      } else {
        const wanted = String(image.uri || '').split('/').pop().toLowerCase(), file = list.find((f) => f.name.toLowerCase() === wanted);
        if (file) data = await bytes(file);
      }
      out.push(data ? await picture(data, image.mimeType) : undefined);
    }
    return out;
  }

  /* Files chosen together: a model and, when it needs them, its .mtl or .bin. Returns { name, pos, col }. */
  async function readFiles(files) {
    let list = Array.from(files);
    if (list.some((f) => ext(f.name) === 'skp')) throw new Error('SketchUp (.skp) files cannot be read here. On 3D Warehouse choose the Collada (.dae) or glTF download instead, or in SketchUp use File > Export > 3D Model and pick COLLADA.');
    // a zip is known by its first bytes too, so a download renamed to .dae that is really a zip still opens
    const zips = [];
    for (const f of list) {
      if (['zip', 'kmz'].includes(ext(f.name))) { zips.push(f); continue; }
      if (['obj', 'glb', 'gltf', 'dae'].includes(ext(f.name))) { const head = new Uint8Array(await bytes(f)).subarray(0, 4); if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 3 && head[3] === 4) zips.push(f); }
    }
    for (const zipped of zips) list = list.filter((f) => f !== zipped).concat(await unzip(await bytes(zipped)));
    const main = list.find((f) => ['obj', 'glb', 'gltf', 'dae'].includes(ext(f.name)));
    if (!main) throw new Error('Choose an OBJ, glTF, GLB or Collada (.dae) file, or a zip that holds one.');
    const kind = ext(main.name);
    let raw;
    if (kind === 'dae') {
      const pictures = new Map();
      for (const f of list.filter((f) => ['jpg', 'jpeg', 'png'].includes(ext(f.name)))) pictures.set(f.name.toLowerCase(), await picture(await bytes(f)));
      raw = parseDae(await text(main), (name) => pictures.get(name));
    } else if (kind === 'obj') {
      const source = await text(main), mtls = {};
      for (const file of list.filter((f) => ext(f.name) === 'mtl')) Object.assign(mtls, parseMtl(await text(file)));
      raw = parseObj(source, mtls);
    } else if (kind === 'glb') {
      const whole = await bytes(main), { json, binaries } = openGlb(whole);
      raw = parseGltf(json, binaries, await gltfPictures(json, binaries, list));
    } else {
      const binaries = {};
      for (const file of list.filter((f) => ext(f.name) === 'bin')) binaries[file.name.toLowerCase()] = await bytes(file);
      const json = JSON.parse(await text(main));
      raw = parseGltf(json, binaries, await gltfPictures(json, binaries, list));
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
      // one face is an open border; otherwise a corner is where any two faces turn by more than about 45 degrees. Faces with
      // opposite normals are a flipped copy of the same face (double-sided models share each edge four times), not a corner.
      const sharp = n.length === 1 || n.some((m) => Math.abs(n[0][0] * m[0] + n[0][1] * m[1] + n[0][2] * m[2]) < 0.7);
      if (sharp) out.push(pos[from], pos[from + 1], pos[from + 2], pos[to], pos[to + 1], pos[to + 2]);
    }
    return Float32Array.from(tris > 5000 ? joined(out, q, Math.min(0.15, Math.max(dims.w, dims.h, dims.d) * 0.08)) : out);
  }
  /* On a finely meshed model, bumps in cloth and carving leave thousands of loose little dashes. Real edges run on, one segment
     into the next, so only runs at least `least` metres across are kept. */
  function joined(lines, q, least) {
    const parent = new Map(), box = new Map();
    const find = (k) => { while (parent.has(k)) { const up = parent.get(k); if (parent.has(up)) parent.set(k, parent.get(up)); k = up; } return k; };
    const key = (i) => `${Math.round(lines[i] / q)},${Math.round(lines[i + 1] / q)},${Math.round(lines[i + 2] / q)}`;
    for (let i = 0; i < lines.length; i += 6) {
      const a = find(key(i)), b = find(key(i + 3));
      if (a !== b) parent.set(a, b);
    }
    const run = [];
    for (let i = 0; i < lines.length; i += 6) {
      const root = find(key(i));
      let b = box.get(root);
      if (!b) box.set(root, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
      for (let k = 0; k < 6; k++) { const axis = k % 3; b[axis] = Math.min(b[axis], lines[i + k]); b[axis + 3] = Math.max(b[axis + 3], lines[i + k]); }
      run.push(b);
    }
    const out = [];
    run.forEach((b, n) => { if (Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) >= least) for (let k = 0; k < 6; k++) out.push(lines[n * 6 + k]); });
    return out;
  }

  /* Ink that would drown a model. Bedding is a mass of little wrinkles that come out as speckles, so only its
     longer lines are kept. A plant made of blades and needles has more outline than surface and turns black, so
     where its faces are narrower than about 2 cm they are left un-inked and show their own colour. */
  function calm(name, pos, dims, edges) {
    const q = Math.max(dims.w, dims.h, dims.d) * 1e-4 || 1e-4;
    if (/\b(beds?|bedding|mattress|cot)\b/i.test(name) && !/bedside|flower bed/i.test(name)) return Float32Array.from(joined(Array.from(edges), q, 0.45));
    if (!/plant|palm|grass|fern|flower|rosemary/i.test(name)) return edges;
    const key = (a, i) => `${Math.round(a[i] / q)},${Math.round(a[i + 1] / q)},${Math.round(a[i + 2] / q)}`;
    const pair = (a, i, j) => { const x = key(a, i), y = key(a, j); return x < y ? `${x}|${y}` : `${y}|${x}`; };
    const broad = new Map(); // for each edge, the widest face beside it
    let area = 0, ink = 0;
    for (let o = 0; o + 8 < pos.length; o += 9) {
      const ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
      const bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
      const twice = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
      area += twice / 2;
      for (let k = 0; k < 3; k++) {
        const i = o + k * 3, j = o + ((k + 1) % 3) * 3, long = Math.hypot(pos[j] - pos[i], pos[j + 1] - pos[i + 1], pos[j + 2] - pos[i + 2]);
        const id = pair(pos, i, j), wide = long > 0 ? twice / long : 0;
        if (wide > (broad.get(id) || 0)) broad.set(id, wide);
      }
    }
    for (let i = 0; i + 5 < edges.length; i += 6) ink += Math.hypot(edges[i + 3] - edges[i], edges[i + 4] - edges[i + 1], edges[i + 5] - edges[i + 2]);
    if (!(ink > area * 28)) return edges;
    const out = [];
    for (let i = 0; i + 5 < edges.length; i += 6) if ((broad.get(pair(edges, i, i + 3)) || 0) >= 0.022) for (let k = 0; k < 6; k++) out.push(edges[i + k]);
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
    c.lineWidth = 0.6;
    // faces of one shade that follow one another are painted as one path: thousands of separate strokes stall the page
    let last = '', held = 0;
    const flush = () => { if (held) { c.fill(); c.stroke(); } c.beginPath(); held = 0; };
    c.beginPath();
    for (const t of order) {
      const o = t * 9;
      const ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
      const bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1;
      const light = 0.62 + 0.38 * Math.abs(ny / l) - 0.08 * Math.abs(nx / l);
      let [r, g, b] = [col[t * 3], col[t * 3 + 1], col[t * 3 + 2]];
      if (!colour) { const grey = 0.3 * r + 0.59 * g + 0.11 * b; r = g = b = 130 + grey * 0.5; }
      const shade = (v) => Math.max(0, Math.min(252, Math.round((v * light) / 6) * 6));
      const style = `rgb(${shade(r)}, ${shade(g)}, ${shade(b)})`;
      if (style !== last || held >= 400) { flush(); last = style; c.fillStyle = c.strokeStyle = style; }
      // every triangle wound the same way, so overlapping ones in a path never cancel
      const turn = ax * bz - az * bx < 0 ? [0, 2, 1] : [0, 1, 2];
      turn.forEach((k, i) => {
        const x = (pos[o + k * 3] + w / 2) * scale, y = (pos[o + k * 3 + 2] + d / 2) * scale;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      });
      c.closePath();
      held++;
    }
    flush();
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
  const PACKS = [{ prefix: 'scopia-', base: 'models/scopia/' }, { prefix: 'real-', base: 'models/real/' }, { prefix: 'built-', base: 'models/built/' }, { prefix: 'crowd-', base: 'models/crowd/' }, { prefix: 'furn-', base: 'models/furniture/' }];
  const packed = new Map(), pending = new Map(), arrivals = [], listings = new Map();
  const packOf = (id) => PACKS.find((p) => String(id).startsWith(p.prefix)) || null;
  const shipped = (id) => !!packOf(id);

  /* Downloaded pieces are toned to the home's warm neutrals: strong colours soften to greige, woods lighten to oak,
     cool greys warm up. Plants, people, pets, vehicles, food, art and anything named for its colour keep their own. */
  const KEEPS = /fridge|sink|\btap\b|hob|cooktop|hood|radiator|plant|flower|blossom|tree|palm|fern|grass|vase|lil|herb|pothos|cactus|\bman\b|woman|child|boy|girl|person|people|baby|dog|\bcat\b|bird|fish|car\b|truck|bicycle|motor|book|\bart\b|painting|picture|food|fruit|meat|bottle|\btoy|blue|green|teal|\bred\b|pink|orange|yellow|purple|navy|rose|gold|brass/i;
  function neutral(r, g, b) {
    const hi = Math.max(r, g, b) / 255, lo = Math.min(r, g, b) / 255, d = hi - lo;
    let light = (hi + lo) / 2, sat = d ? d / (1 - Math.abs(2 * light - 1)) : 0, hue = 0;
    if (d) {
      const [x, y, z] = [r / 255, g / 255, b / 255];
      hue = 60 * (hi === x ? ((y - z) / d + 6) % 6 : hi === y ? (z - x) / d + 2 : (x - y) / d + 4);
    }
    const wood = (hue <= 48 || hue >= 345) && sat > 0.22 && light > 0.06 && light < 0.68;
    if ((light < 0.16 && !wood) || (hue > 75 && hue < 165 && sat > 0.25)) return [r, g, b]; // black iron and leaves
    if (wood) { hue = 33; sat = Math.min(sat, 0.4); light = light * 0.55 + 0.3; } // wood to oak
    else if (sat > 0.22) { hue = 34; sat = 0.18; light = light * 0.5 + 0.4; } // strong colour to greige
    else { hue = 36; sat = Math.max(sat * 0.5, 0.16); if (light > 0.22 && light < 0.8) light = light * 0.5 + 0.43; } // cool greys become cream and greige
    const c = (1 - Math.abs(2 * light - 1)) * sat, x = c * (1 - Math.abs(((hue / 60) % 2) - 1)), m = light - c / 2;
    return [c + m, x + m, m].map((v) => Math.round(v * 255)); // every hue used here lies between red and yellow
  }

  /* The same toning for a model's ready-made picture, so the library shows what will be placed. */
  function tone(name, pixels) {
    if (KEEPS.test(name || '')) return false;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3]) pixels.set(neutral(pixels[i], pixels[i + 1], pixels[i + 2]), i);
    return true;
  }

  /* Bedding and thin foliage: a mass of folds or blades, which the viewer's edge-finding would ink solid. */
  const SOFT = (name) => (/\b(beds?|bedding|mattress|cot)\b/i.test(name) && !/bedside/i.test(name)) || /grass|dried|wild flower/i.test(name);
  /* Grasses and dried stems arrive nearly black; this brings their own colour up enough to see. */
  function lift(name, col) {
    if (!/grass|dried|fern|palm|wild flower/i.test(name)) return;
    for (let i = 0; i + 2 < col.length; i += 3) {
      const hi = Math.max(col[i], col[i + 1], col[i + 2]), lo = Math.min(col[i], col[i + 1], col[i + 2]);
      if (/dried flowers/i.test(name) && hi < 40) col.set([128, 104, 72], i);
      else if (hi > 34 && hi < 140 && hi - lo > 15) for (let k = 0; k < 3; k++) col[i + k] = Math.min(255, Math.round(col[i + k] * 1.6));
    }
  }

  function unpack(buffer, entry, prefix = 'scopia-') {
    const view = new DataView(buffer), n = view.getUint32(0, true);
    const dims = { w: view.getFloat32(4, true), h: view.getFloat32(8, true), d: view.getFloat32(12, true) };
    const mins = [0, 1, 2].map((i) => view.getFloat32(16 + i * 4, true)), range = [dims.w, dims.h, dims.d];
    const pos = new Float32Array(n * 9), col = new Uint8Array(n * 3);
    for (let i = 0; i < n * 9; i++) pos[i] = ((view.getInt16(40 + i * 2, true) + 32768) / 65535) * range[i % 3] + mins[i % 3];
    col.set(new Uint8Array(buffer, 40 + n * 18, n * 3));
    if (!entry.toon && !KEEPS.test(entry.name || '')) for (let i = 0; i + 2 < col.length; i += 3) col.set(neutral(col[i], col[i + 1], col[i + 2]), i);
    lift(entry.name || '', col);
    return { id: `${prefix}${entry.id}`, name: entry.name, dims, pos, col, soft: SOFT(entry.name || ''), edges: calm(entry.name || '', pos, dims, featureEdges(pos, dims)), toon: !!entry.toon };
  }
  /* A piece this copy of the app may not carry: a plain box of the size the real one has, under the same id, so the
     plan keeps its place and size and a replacement can take the id over later. */
  function standIn(entry, id) {
    const w = entry.w / 2, h = entry.h, d = entry.d / 2, c = [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d], [-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d]];
    const faces = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
    const pos = Float32Array.from(faces.flatMap(([a, b, e, f]) => [a, b, e, a, e, f].flatMap((i) => c[i])));
    const dims = { w: entry.w, h, d: entry.d };
    return { id, name: entry.name, dims, pos, col: new Uint8Array(36).fill(GREY[0]), edges: featureEdges(pos, dims), missing: true };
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
        // the plants are drawn by plants.js, to the size the downloaded one had
        if (root.Plants && root.Plants.has(id)) {
          const drawn = root.Plants.make(id, { w: entry.w, h: entry.h, d: entry.d }, entry.name);
          packed.set(id, drawn);
          arrivals.forEach((fn) => fn(drawn));
          return drawn;
        }
        if (entry.missing) {
          const box = standIn(entry, id);
          packed.set(id, box);
          arrivals.forEach((fn) => fn(box));
          return box;
        }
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

  /* ---------- a model's pieces, by colour ---------- */
  /* A model comes as one heap of coloured triangles, so its pieces are found by colour: the wood, the cushions,
     the metal legs. Up to six groups, each a real share of the surface; close colours count as one. */
  const NAMES = [
    [[245, 245, 240], 'White'], [[232, 220, 196], 'Cream'], [[205, 186, 150], 'Beige'], [[190, 190, 190], 'Light grey'], [[128, 128, 128], 'Grey'],
    [[70, 70, 72], 'Dark grey'], [[25, 25, 25], 'Black'], [[150, 100, 60], 'Brown'], [[85, 55, 35], 'Dark brown'], [[190, 140, 90], 'Tan'],
    [[200, 165, 80], 'Gold'], [[180, 40, 40], 'Red'], [[225, 130, 50], 'Orange'], [[230, 205, 70], 'Yellow'], [[70, 130, 60], 'Green'],
    [[120, 125, 70], 'Olive'], [[40, 125, 130], 'Teal'], [[60, 100, 170], 'Blue'], [[35, 45, 85], 'Navy'], [[120, 70, 140], 'Purple'], [[225, 160, 170], 'Pink'],
  ];
  const nameOf = (rgb) => NAMES.reduce((best, n) => {
    const d = (n[0][0] - rgb[0]) ** 2 * 0.3 + (n[0][1] - rgb[1]) ** 2 * 0.59 + (n[0][2] - rgb[2]) ** 2 * 0.11;
    return d < best[0] ? [d, n[1]] : best;
  }, [Infinity, ''])[1];
  const hexOf = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  const groupCache = new WeakMap();
  function groups(model) {
    if (groupCache.has(model)) return groupCache.get(model);
    const { pos, col } = model, n = col.length / 3, area = new Float32Array(n);
    for (let t = 0; t < n; t++) {
      const o = t * 9, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
      const bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
      area[t] = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) + 1e-9;
    }
    const dist = (t, c) => (col[t * 3] - c[0]) ** 2 + (col[t * 3 + 1] - c[1]) ** 2 + (col[t * 3 + 2] - c[2]) ** 2;
    // start from the colour with the most surface, then each time the colour furthest from those chosen
    const centres = [];
    let first = 0;
    for (let t = 1; t < n; t++) if (area[t] > area[first]) first = t;
    if (n) centres.push([col[first * 3], col[first * 3 + 1], col[first * 3 + 2]]);
    const near = new Float32Array(n).fill(Infinity);
    while (n && centres.length < 6) {
      let far = -1, at = 0;
      for (let t = 0; t < n; t++) { near[t] = Math.min(near[t], dist(t, centres[centres.length - 1])); const s = near[t] * Math.sqrt(area[t]); if (s > far) { far = s; at = t; } }
      if (near[at] < 30 * 30) break;
      centres.push([col[at * 3], col[at * 3 + 1], col[at * 3 + 2]]);
    }
    const of = new Uint8Array(n);
    for (let round = 0; round < 8; round++) {
      const sum = centres.map(() => [0, 0, 0, 0]);
      for (let t = 0; t < n; t++) {
        let best = 0, bd = Infinity;
        centres.forEach((c, i) => { const d = dist(t, c); if (d < bd) { bd = d; best = i; } });
        of[t] = best; const s = sum[best], a = area[t];
        s[0] += col[t * 3] * a; s[1] += col[t * 3 + 1] * a; s[2] += col[t * 3 + 2] * a; s[3] += a;
      }
      sum.forEach((s, i) => { if (s[3]) centres[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
    }
    // fold away slivers (under 2% of the surface) and near twins into their closest group
    const total = area.reduce((a, b) => a + b, 0) || 1, share = centres.map(() => 0);
    for (let t = 0; t < n; t++) share[of[t]] += area[t] / total;
    const into = centres.map((_, i) => i);
    const gap = (a, b) => Math.hypot(centres[a][0] - centres[b][0], centres[a][1] - centres[b][1], centres[a][2] - centres[b][2]);
    const order = centres.map((_, i) => i).sort((a, b) => share[b] - share[a]);
    for (const i of order.slice().reverse()) {
      const others = order.filter((j) => j !== i && into[j] === j && share[j] > share[i]);
      if (!others.length) continue;
      const j = others.reduce((b, k) => (gap(i, k) < gap(i, b) ? k : b));
      if (share[i] < 0.02 || gap(i, j) < 34) { into[i] = j; share[j] += share[i]; share[i] = 0; }
    }
    const root2 = (i) => (into[i] === i ? i : root2(into[i]));
    const kept = order.filter((i) => into[i] === i), number = new Map(kept.map((i, k) => [i, k]));
    for (let t = 0; t < n; t++) of[t] = number.get(root2(of[t]));
    const mean = kept.map(() => [0, 0, 0, 0]);
    for (let t = 0; t < n; t++) { const m = mean[of[t]], a = area[t]; m[0] += col[t * 3] * a; m[1] += col[t * 3 + 1] * a; m[2] += col[t * 3 + 2] * a; m[3] += a; }
    const seen = new Map();
    const list = kept.map((i, k) => {
      const rgb = [mean[k][0] / mean[k][3], mean[k][1] / mean[k][3], mean[k][2] / mean[k][3]], base = nameOf(rgb);
      const count = (seen.get(base) || 0) + 1; seen.set(base, count);
      return { id: `g${k}`, rgb, hex: hexOf(rgb), share: share[i], name: `${base}${count > 1 ? ` ${count}` : ''} parts, ${Math.max(1, Math.round(share[i] * 100))}%` };
    });
    const found = { of, list };
    groupCache.set(model, found);
    return found;
  }

  /* The model with an item's piece changes made: pieces taken away, recoloured (keeping the picture's light and dark),
     or given another finish. The same changes give back the same copy. */
  const dressedCache = new Map();
  let dressedCount = 0;
  function dressed(model, parts) {
    if (!model || !parts || !Object.keys(parts).some((k) => /^g\d$/.test(k))) return model;
    const key = `${model.id}|${JSON.stringify(parts)}`;
    if (dressedCache.has(key)) return dressedCache.get(key);
    const { of, list } = groups(model), n = of.length;
    const want = list.map((g) => parts[g.id] || {});
    const fill = want.map((w) => (/^#[0-9a-f]{6}$/i.test(w.fill || '') ? [1, 3, 5].map((i) => parseInt(w.fill.slice(i, i + 2), 16)) : null));
    const lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b + 1;
    const keep = [];
    for (let t = 0; t < n; t++) if (!want[of[t]].off) keep.push(t);
    const pos = new Float32Array(keep.length * 9), col = new Uint8Array(keep.length * 3), mats = keep.length && want.some((w) => w.mat || w.lib) ? new Array(keep.length) : null;
    keep.forEach((t, i) => {
      pos.set(model.pos.subarray(t * 9, t * 9 + 9), i * 9);
      const g = of[t], f = fill[g], r = model.col[t * 3], gr = model.col[t * 3 + 1], b = model.col[t * 3 + 2];
      if (f) {
        const k = Math.max(0.55, Math.min(1.5, lumOf(r, gr, b) / lumOf(...list[g].rgb)));
        col[i * 3] = Math.min(255, f[0] * k); col[i * 3 + 1] = Math.min(255, f[1] * k); col[i * 3 + 2] = Math.min(255, f[2] * k);
      } else { col[i * 3] = r; col[i * 3 + 1] = gr; col[i * 3 + 2] = b; }
      if (mats) mats[i] = want[g].lib ? `lib:${want[g].lib}` : want[g].mat || '';
    });
    const anyOff = keep.length < n;
    const copy = { ...model, id: `${model.id}~${(++dressedCount).toString(36)}`, pos, col, mats, edges: anyOff ? featureEdges(pos, model.dims) : model.edges };
    if (dressedCache.size > 40) dressedCache.delete(dressedCache.keys().next().value);
    dressedCache.set(key, copy);
    return copy;
  }

  const Models = {
    groups, dressed, tone,
    readFiles, parseDae, unzip, normalise, topView, load, add, remove, stage, parseObj, parseMtl, parseGltf, parseGlb,
    unpack, featureEdges, get: lookup, ensure, shippedList, shipped, onArrival: (fn) => arrivals.push(fn), isLoaded: (id) => models.has(id) || packed.has(id),
    all: () => [...models.values()],
    onChange: (fn) => listeners.push(fn),
    MAX_TRIANGLES,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Models;
  else root.Models = Models;
})(this);
