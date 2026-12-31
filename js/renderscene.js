/* The 3D view's geometry as a scene any renderer can read: meshes with UVs in metres, named materials, lights
   described as fixtures, a camera and a sky. It only reads; the plan stays the one record of the design.
   `from` makes the scene, `glb` writes its geometry and materials as a binary glTF. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Ray = node ? require('./raytrace.js') : root.Raytrace;
  const Mat = node ? require('./materials.js') : root.Materials;

  /* What a fixture gives out when the plan does not say. A plan item may carry `light` with any of these. */
  const FIXTURES = {
    downlight: { lumens: 600, beam: 100, kelvin: 3000 },
    pendant: { lumens: 800, beam: 360, kelvin: 2700 },
    chandelier: { lumens: 1600, beam: 360, kelvin: 2700 },
    'floor lamp': { lumens: 800, beam: 360, kelvin: 2700 },
    'table lamp': { lumens: 450, beam: 360, kelvin: 2700 },
    sconce: { lumens: 450, beam: 360, kelvin: 2700 },
    'ceiling light': { lumens: 1200, beam: 150, kelvin: 3000 },
    'under-cabinet': { lumens: 150, beam: 120, kelvin: 3000 },
  };
  const typeOf = (item) => {
    const words = `${item.item || ''} ${item.style || ''}`;
    for (const [re, type] of [[/chandelier/i, 'chandelier'], [/pendant/i, 'pendant'], [/floor/i, 'floor lamp'], [/table|desk|bedside/i, 'table lamp'], [/sconce|vanity|wall/i, 'sconce']]) if (re.test(words)) return type;
    return 'ceiling light';
  };

  /* The colour of light at a temperature, as linear red, green, blue whose brightness (luminance) is 1, so that
     lumens alone say how bright a fixture is. A fit to the black-body curve. */
  function colourOf(kelvin) {
    const t = Math.max(10, Math.min(400, kelvin / 100)), clamp = (v) => Math.max(0, Math.min(255, v)) / 255;
    const rgb = [t <= 66 ? 1 : clamp(329.7 * (t - 60) ** -0.1332),
      t <= 66 ? clamp(99.47 * Math.log(t) - 161.12) : clamp(288.12 * (t - 60) ** -0.0755),
      t >= 66 ? 1 : t <= 19 ? 0 : clamp(138.52 * Math.log(t - 10) - 305.04)].map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const bright = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    return rgb.map((v) => v / bright);
  }

  /* A lamp of the view, [x, height, z, strength], with the plan item it came from. */
  function light(lamp, under) {
    const from = lamp.from, own = (from && from.light) || {};
    const type = own.type || (under ? 'under-cabinet' : lamp[3] < 1 || !from || from.type === 'room' ? 'downlight' : typeOf(from));
    const usual = FIXTURES[type] || FIXTURES.downlight;
    return {
      type, position: [lamp[0], lamp[1], lamp[2]], direction: [0, -1, 0],
      lumens: own.lumens ?? usual.lumens, beam: own.beam ?? usual.beam, kelvin: own.kelvin ?? usual.kelvin,
      colour: colourOf(own.kelvin ?? usual.kelvin), ies: own.ies || null, group: own.group || (from && from.type === 'room' ? from.name || 'room' : type),
      source: (from && from.id) || null, assumed: !from || !from.light,
    };
  }

  /* `shot` is what the view hands the tracer: { lists, lamps, eye, right, up, back, fov }.
     `under` are the under-cabinet strips, which the view does not draw. */
  function from(shot, { under = [], width = 1920, height = 1080, exposure = 1, hdri = null, reach = 200, ground = null } = {}) {
    const { tri, rest, count } = Ray.gather(shot.lists, shot.eye, reach, true);
    const materials = [], known = new Map(), shades = new Map(), groups = [];
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let n = 0; n < count; n++) {
      const t = n * 9, r = n * 13, packed = rest[r + 12], stuff = packed % 64, metal = Math.floor(packed / 128); // 64 marks what stands outdoors
      // one material for each kind of surface; its colour is a tint carried by the corners
      const colour = `${rest[r + 9]}|${rest[r + 10]}|${rest[r + 11]}`, look = `${packed}|${colour}`;
      let shade = shades.get(look);
      if (!shade) shades.set(look, (shade = Mat.describe(stuff, metal, [rest[r + 9], rest[r + 10], rest[r + 11]])));
      let at = known.get(shade.name);
      if (at === undefined) {
        at = materials.length;
        known.set(shade.name, at);
        const { colour: _, factor: __, ...material } = shade;
        materials.push(material);
        groups.push({ material: at, positions: [], normals: [], uvs: [], colours: [] });
      }
      const g = groups[at], p = [0, 1, 2].map((c) => [tri[t + c * 3], tri[t + c * 3 + 1], tri[t + c * 3 + 2]]);
      const u = [0, 1, 2].map((k) => p[1][k] - p[0][k]), v = [0, 1, 2].map((k) => p[2][k] - p[0][k]);
      let flat = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const long = Math.hypot(...flat);
      if (long < 1e-12) continue; // no area
      flat = flat.map((x) => x / long);
      const card = materials[at].cutout; // its "normals" are where it falls on the foliage picture
      const a = flat.map(Math.abs), axis = a[1] >= a[0] && a[1] >= a[2] ? 1 : a[0] >= a[2] ? 0 : 2;
      // The view draws both sides of everything, so a corner's winding may disagree with its normal. Renderers
      // that tell front from back would shade such a face black: turn the triangle to agree.
      const mean = [0, 1, 2].map((k) => rest[r + k] + rest[r + 3 + k] + rest[r + 6 + k]);
      const agree = card ? 0 : (flat[0] * mean[0] + flat[1] * mean[1] + flat[2] * mean[2]) / (Math.hypot(...mean) || 1);
      const smooth = Math.abs(agree) > 0.3; // else the normals say nothing about this face
      for (const c of agree < -0.3 ? [0, 2, 1] : [0, 1, 2]) {
        let normal = [rest[r + c * 3], rest[r + c * 3 + 1], rest[r + c * 3 + 2]];
        if (card || !smooth || Math.hypot(...normal) < 0.5) normal = flat;
        g.positions.push(...p[c]);
        g.colours.push(...shade.factor);
        g.normals.push(...normal.map((x) => x / (Math.hypot(...normal) || 1)));
        // metres along the face, seen square on, with up staying up on walls
        if (card) g.uvs.push(rest[r + c * 3], rest[r + c * 3 + 1] * 2); // the cut-out picture is the atlas's top half
        else {
          const size = materials[at].tile;
          g.uvs.push((axis === 0 ? p[c][2] : p[c][0]) / size, (axis === 1 ? p[c][2] : -p[c][1]) / size);
        }
        for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[c][k]); max[k] = Math.max(max[k], p[c][k]); }
      }
    }
    /* The land beyond what is modelled: one wide sheet, just under it. `ground` is { colour, stuff, y }. */
    if (ground) {
      const shade = Mat.describe(ground.stuff % 64, 0, ground.colour), { colour: _, factor, ...material } = shade;
      let at = materials.findIndex((m) => m.name === material.name);
      if (at < 0) { at = materials.length; materials.push(material); groups.push({ material: at, positions: [], normals: [], uvs: [], colours: [] }); }
      const g = groups[at], far = 400, x = shot.eye[0], z = shot.eye[2];
      for (const [i, k] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) {
        const px = x + i * far, pz = z + k * far;
        g.positions.push(px, ground.y, pz); g.normals.push(0, 1, 0); g.colours.push(...factor); g.uvs.push(px / material.tile, pz / material.tile);
      }
    }
    const meshes = groups.filter((g) => g.positions.length).map((g) => ({ material: g.material, positions: new Float32Array(g.positions), normals: new Float32Array(g.normals), uvs: new Float32Array(g.uvs), colours: new Float32Array(g.colours) }));
    return {
      materials, meshes, bounds: { min, max },
      lights: [...(shot.lamps || []).map((l) => light(l, false)), ...under.map((l) => light(l, true))],
      camera: { position: [...shot.eye], right: [...shot.right], up: [...shot.up], back: [...shot.back], fovY: 2 * (shot.fov || 0.35), width, height, exposure },
      environment: { hdri, intensity: 1, rotation: 0 },
    };
  }

  /* The scene as one binary glTF. Textures are referred to beside the file, so they are not stored twice.
     `textures(name, map)` gives the address of a texture's 'color', 'normal' or 'rough' picture, or null. */
  function glb(scene, textures = () => null) {
    const json = {
      asset: { version: '2.0', generator: 'floor plan sketcher' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [],
      accessors: [], bufferViews: [], buffers: [], images: [], textures: [], samplers: [{ wrapS: 10497, wrapT: 10497 }], extensionsUsed: [],
    };
    const chunks = [];
    let length = 0;
    const accessor = (data, width, bounds) => {
      json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: data.byteLength, target: 34962 });
      chunks.push(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      length += data.byteLength;
      const a = { bufferView: json.bufferViews.length - 1, componentType: 5126, count: data.length / width, type: `VEC${width}` };
      if (bounds) {
        a.min = [Infinity, Infinity, Infinity]; a.max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < data.length; i += 3) for (let k = 0; k < 3; k++) { a.min[k] = Math.min(a.min[k], data[i + k]); a.max[k] = Math.max(a.max[k], data[i + k]); }
      }
      json.accessors.push(a);
      return json.accessors.length - 1;
    };
    const pictures = new Map();
    const picture = (uri) => {
      if (!pictures.has(uri)) {
        json.images.push({ uri });
        json.textures.push({ source: json.images.length - 1, sampler: 0 });
        pictures.set(uri, json.textures.length - 1);
      }
      return { index: pictures.get(uri) };
    };
    const uses = (name) => { if (!json.extensionsUsed.includes(name)) json.extensionsUsed.push(name); };
    for (const m of scene.materials) {
      const set = m.cutout ? 'foliage' : m.texture;
      const out = { name: m.name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: m.metalness, roughnessFactor: m.roughness }, doubleSided: true };
      const colour = set && textures(set, 'color'), normal = set && textures(set, 'normal'), rough = set && textures(set, 'rough');
      if (colour) out.pbrMetallicRoughness.baseColorTexture = picture(colour);
      if (normal) out.normalTexture = picture(normal);
      if (rough) { out.pbrMetallicRoughness.metallicRoughnessTexture = picture(rough); out.pbrMetallicRoughness.roughnessFactor = 1; }
      if (m.cutout) { out.alphaMode = 'MASK'; out.alphaCutoff = 0.5; }
      if (m.transmission) {
        out.extensions = { KHR_materials_transmission: { transmissionFactor: m.transmission }, KHR_materials_ior: { ior: m.ior } };
        uses('KHR_materials_transmission'); uses('KHR_materials_ior');
      }
      if (m.emission) { out.emissiveFactor = [1, 0.62, 0.28]; out.extensions = { KHR_materials_emissive_strength: { emissiveStrength: m.emission } }; uses('KHR_materials_emissive_strength'); }
      json.materials.push(out);
    }
    for (const g of scene.meshes) {
      json.meshes.push({ primitives: [{ attributes: { POSITION: accessor(g.positions, 3, true), NORMAL: accessor(g.normals, 3), TEXCOORD_0: accessor(g.uvs, 2), COLOR_0: accessor(g.colours, 3) }, material: g.material }] });
      json.nodes.push({ mesh: json.meshes.length - 1, name: scene.materials[g.material].name });
      json.scenes[0].nodes.push(json.nodes.length - 1);
    }
    for (const key of ['images', 'textures', 'extensionsUsed']) if (!json[key].length) delete json[key];
    json.buffers.push({ byteLength: length });
    let text = new TextEncoder().encode(JSON.stringify(json));
    const pad = (4 - (text.length % 4)) % 4, total = 12 + 8 + text.length + pad + 8 + length;
    const out = new Uint8Array(total), view = new DataView(out.buffer);
    [0x46546c67, 2, total, text.length + pad, 0x4e4f534a].forEach((v, i) => view.setUint32(i * 4, v, true));
    out.set(text, 20);
    out.fill(32, 20 + text.length, 20 + text.length + pad);
    let at = 20 + text.length + pad;
    view.setUint32(at, length, true); view.setUint32(at + 4, 0x004e4942, true);
    at += 8;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out;
  }

  /* everything but the geometry, which the glTF holds */
  const sidecar = (scene) => ({ camera: scene.camera, lights: scene.lights, environment: scene.environment, bounds: scene.bounds, materials: scene.materials });

  const RenderScene = { from, glb, sidecar, colourOf, FIXTURES };
  if (node) module.exports = RenderScene;
  else root.RenderScene = RenderScene;
})(this);
