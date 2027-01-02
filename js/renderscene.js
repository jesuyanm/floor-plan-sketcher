/* The 3D view's geometry as a scene any renderer can read: meshes with UVs in metres, named materials, lights
   described as fixtures, a camera and a sky. It only reads; the plan stays the one record of the design.
   `from` makes the scene, `glb` writes its geometry and materials as a binary glTF. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Ray = node ? require('./raytrace.js') : root.Raytrace;
  const Mat = node ? require('./materials.js') : root.Materials;
  const Glass = node ? require('./glass.js') : root.Glass;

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

  /* Boxes that make up a house often share a face, or lie face on face. A path tracer that skips only the face a
     ray starts from then finds its twin in the way, and the spot renders black. Where faces overlap in one plane,
     each later one is stood a fraction of a millimetre further out, along the way it faces. Returns how many
     triangles moved. `groups` are { positions, normals }, nine numbers a triangle. */
  const APART = 0.0003, SAME = 0.00012;
  function separate(groups) {
    const planes = new Map();
    for (const g of groups) {
      const p = g.positions;
      for (let i = 0; i < p.length; i += 9) {
        const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], long = Math.hypot(...n);
        if (long < 1e-12) continue;
        const face = n.map((x) => x / long), lead = face.find((x) => Math.abs(x) > 1e-3), sign = lead < 0 ? -1 : 1;
        const same = face.map((x) => Math.round(x * sign * 500) || 0), a = face.map(Math.abs);
        const drop = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2, one = drop === 0 ? 1 : 0, two = drop === 2 ? 1 : 2;
        const flat = [p[i + one], p[i + two], p[i + 3 + one], p[i + 3 + two], p[i + 6 + one], p[i + 6 + two]];
        const t = {
          g, i, face, flat, layer: 0, d: (face[0] * p[i] + face[1] * p[i + 1] + face[2] * p[i + 2]) * sign,
          lo: Math.min(flat[0], flat[2], flat[4]), hi: Math.max(flat[0], flat[2], flat[4]), low: Math.min(flat[1], flat[3], flat[5]), high: Math.max(flat[1], flat[3], flat[5]),
        };
        const key = same.join();
        if (!planes.has(key)) planes.set(key, []);
        planes.get(key).push(t);
      }
    }
    // two triangles cover common ground if no side of either has the other wholly beyond it
    const apart = (s, t) => [0, 2, 4].some((k) => {
      const x = s[(k + 3) % 6] - s[k + 1], y = s[k] - s[(k + 2) % 6], long = Math.hypot(x, y);
      if (!long) return false;
      const own = s[(k + 4) % 6] * x + s[(k + 5) % 6] * y - (s[k] * x + s[k + 1] * y), way = own < 0 ? -1 : 1;
      return [0, 2, 4].every((m) => way * (t[m] * x + t[m + 1] * y - (s[k] * x + s[k + 1] * y)) / long < 1e-4);
    });
    let moved = 0;
    const layer = (list) => {
      list.sort((s, t) => s.lo - t.lo);
      let open = [];
      for (const t of list) {
        open = open.filter((s) => s.hi > t.lo + 1e-4);
        const taken = new Set();
        for (const s of open) if (s.high > t.low + 1e-4 && t.high > s.low + 1e-4 && !apart(s.flat, t.flat) && !apart(t.flat, s.flat)) taken.add(s.layer);
        while (taken.has(t.layer)) t.layer++;
        open.push(t);
      }
      for (const t of list) {
        if (!t.layer) continue;
        for (let c = 0; c < 9; c++) t.g.positions[t.i + c] += t.face[c % 3] * APART * t.layer;
        moved++;
      }
    };
    for (const list of planes.values()) {
      list.sort((s, t) => s.d - t.d);
      let from = 0;
      for (let k = 1; k <= list.length; k++) {
        if (k < list.length && list[k].d - list[k - 1].d < SAME) continue;
        if (k - from > 1) layer(list.slice(from, k));
        from = k;
      }
    }
    return moved;
  }

  /* Grain and boards. Triangles that share a whole edge and face the same way are one flat face of one part; the
     grain runs along that face's longest edge, so a door's stile is grained upright and its rail across, a sloping
     handrail along its slope, and each part takes its own place on the veneer. Rewrites the uvs. */
  /* A quarter turn of every corner's place on the picture. */
  function quarter(uvs) {
    for (let i = 0; i < uvs.length; i += 2) [uvs[i], uvs[i + 1]] = [-uvs[i + 1], uvs[i]];
  }

  function grain(g, tile, board = false) {
    const p = g.positions, count = p.length / 9, parent = Int32Array.from({ length: count }, (_, i) => i), edges = new Map(), faces = [];
    const root_ = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const key = (i) => `${Math.round(p[i] * 5000)},${Math.round(p[i + 1] * 5000)},${Math.round(p[i + 2] * 5000)}`;
    for (let t = 0; t < count; t++) {
      const i = t * 9, ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], long = Math.hypot(...n) || 1;
      faces.push(n.map((x) => x / long));
      const corners = [key(i), key(i + 3), key(i + 6)];
      for (let k = 0; k < 3; k++) {
        const a = corners[k], b = corners[(k + 1) % 3], edge = a < b ? `${a}|${b}` : `${b}|${a}`, other = edges.get(edge);
        if (other === undefined) edges.set(edge, t);
        else if (faces[t][0] * faces[other][0] + faces[t][1] * faces[other][1] + faces[t][2] * faces[other][2] > 0.999) parent[root_(t)] = root_(other);
      }
    }
    // a board says which way its grain runs by leaning its normal that way, and how large by how far
    const lean = (t) => [g.normals[t * 9], g.normals[t * 9 + 2]];
    // the longest edge of each face gives its direction
    const along = new Map();
    for (let t = 0; t < count; t++) {
      const face = root_(t), i = t * 9;
      for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
        const d = [p[i + b] - p[i + a], p[i + b + 1] - p[i + a + 1], p[i + b + 2] - p[i + a + 2]], long = Math.hypot(...d);
        // a two-triangle face's longest edge is its diagonal: take the longer of the sides instead
        const side = d.filter((x) => Math.abs(x) > long * 0.02).length === 1;
        const score = long * (side ? 4 : 1);
        if (long > 1e-6 && (!along.has(face) || score > along.get(face).score)) along.set(face, { score, d: d.map((x) => x / long) });
      }
    }
    for (let t = 0; t < count; t++) {
      const face = root_(t), n = faces[face];
      let { d } = along.get(face) || { d: [1, 0, 0] };
      let size = tile, own = face;
      if (board && n[1] > 0.99) {
        const [x, z] = lean(t), far = Math.hypot(x, z);
        if (far > 2e-4) { d = [x / far, 0, z / far]; size = tile * (far / 0.002); }
        // each piece takes its own place on the veneer, the same for every triangle it was cut into
        own = Math.round(g.colours[t * 9] * 997) + Math.round(g.positions[t * 9] * 3) * 0;
      }
      if (d[1] < -1e-6 || (Math.abs(d[1]) <= 1e-6 && d[0] + d[2] * 0.001 < 0)) d = d.map((x) => -x);
      const c = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]];
      const s = Math.abs(Math.sin(own * 12.9898) * 43758.5453), shift = [s % 1, (s * 37) % 1];
      for (let k = 0; k < 3; k++) {
        const i = t * 9 + k * 3, at = [p[i], p[i + 1], p[i + 2]];
        g.uvs[t * 6 + k * 2] = (at[0] * d[0] + at[1] * d[1] + at[2] * d[2]) / size + shift[0];
        g.uvs[t * 6 + k * 2 + 1] = (at[0] * c[0] + at[1] * c[1] + at[2] * c[2]) / size + shift[1];
      }
    }
  }

  /* Where a lamp's shade or globes can be: about the fitting it came from, if it came from one. The view has no
     word for "this part glows", so small, pale, finely made parts close to a fitting's bulb are taken to be it. */
  function shadeSpots(lamps) {
    return lamps.filter((l) => l[3] >= 0.99 && l.from && l.from.type !== 'room').map((l) => ({
      at: l, reach: Math.max(l.from.w || 0.4, l.from.h || 0.4) / 2 + 0.08, tall: 0.45,
      kelvin: ((l.from.light || {}).kelvin) || FIXTURES[typeOf(l.from)].kelvin,
    }));
  }
  const PALE = [0, 5, 7, 23]; // the view's numbers for paint, fabric, glaze and soft fabric
  const SHADE_CDM2 = 190; // how bright an opal globe or a lit fabric shade is

  /* A material that gives out light of its own. `cdm2` is its brightness. */
  function glowing(materials, groups, known, name, kelvin, cdm2, roughness) {
    let at = known.get(name);
    if (at === undefined) {
      at = materials.length;
      known.set(name, at);
      const colour = colourOf(kelvin), most = Math.max(...colour);
      materials.push({ name, texture: null, tile: 1, turn: 0, roughness, metalness: 0, ior: 1.45, transmission: 0, thin: false, cutout: false, bevel: 0, bump: 0, grain: false, sheen: 0,
        emission: (cdm2 / 683) * most, emissive: colour.map((v) => v / most) });
      groups.push({ material: at, positions: [], normals: [], uvs: [], colours: [] });
    }
    return groups[at];
  }

  /* The trim and lens of each recessed light, so that the ceiling shows where its light comes from. */
  function fittings(lamps, materials, groups, known) {
    for (const l of lamps) {
      if (l.type !== 'downlight') continue;
      const lens = glowing(materials, groups, known, `lamp.lens.${l.kelvin}`, l.kelvin, 2500, 0.3), [x, y, z] = l.position, n = 20;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, r = 0.047;
        lens.positions.push(x, y + 0.006, z, x + r * Math.cos(a), y + 0.006, z + r * Math.sin(a), x + r * Math.cos(b), y + 0.006, z + r * Math.sin(b));
        for (let k = 0; k < 3; k++) { lens.normals.push(0, -1, 0); lens.colours.push(1, 1, 1); lens.uvs.push(0, 0); }
      }
    }
  }

  /* The view's see-through list holds panes of glass, which are bluish, and thin cloth such as a sheer curtain. How
     solid the view drew a pane says which glass it is: clear, frosted or mirrored. */
  function seeThrough(list) {
    const glass = [], frosted = [], mirror = [], cloth = [], finished = [];
    for (let i = 0; i + 29 < list.length; i += 30) {
      const [r, g, b, a] = [list[i + 6], list[i + 7], list[i + 8], list[i + 9]];
      const bluish = r >= 0.6 && g > r && b > r;
      const kind = Glass.finishOf(r, g, b, a); // a named kind of glass; clear and smooth frosted go the old way
      const to = kind && kind !== 'clear' && kind !== 'frosted' ? finished : bluish ? (a > 0.92 ? mirror : a > 0.7 ? frosted : glass) : a < 0.9 ? cloth : null;
      if (to) for (let k = 0; k < 30; k++) to.push(list[i + k]);
    }
    return { glass, frosted, mirror, cloth, finished };
  }

  /* Flat surfaces out of the see-through list, as a material of their own. `own` says what it is, given a corner. */
  function sheets(list, materials, groups, known, own) {
    for (let i = 0; i < list.length; i += 30) {
      const { name, factor, ...props } = own(list, i);
      let at = known.get(name);
      if (at === undefined) {
        const { colour: _, factor: __, ...plain } = Mat.describe(0, 0, [0.9, 0.9, 0.9]);
        at = materials.length;
        known.set(name, at);
        materials.push({ ...plain, name, texture: null, bevel: 0, ...props });
        groups.push({ material: at, positions: [], normals: [], uvs: [], colours: [] });
      }
      const g = groups[at];
      for (let c = 0; c < 30; c += 10) {
        g.positions.push(list[i + c], list[i + c + 1], list[i + c + 2]);
        g.normals.push(list[i + c + 3], list[i + c + 4], list[i + c + 5]);
        g.colours.push(...factor);
        g.uvs.push(0, 0);
      }
    }
  }
  const GLASS_TINT = [0.95, 0.97, 0.96]; // what one sheet of glass lets through
  const sheer = (list, i) => { // thin cloth: what is behind shows through as much as its opacity leaves
    const opacity = Math.round(list[i + 9] * 20) / 20;
    return { name: `sheer.${Math.round(opacity * 100)}`, factor: Mat.describe(0, 0, [list[i + 6], list[i + 7], list[i + 8]]).factor, roughness: 0.9, opacity };
  };
  const frosted = () => ({ name: 'glass.frosted', factor: GLASS_TINT, roughness: 0.45, transmission: 1, thin: true, ior: 1.5 });
  const ofKind = (list, i) => {
    const id = Glass.finishOf(list[i + 6], list[i + 7], list[i + 8], list[i + 9]), f = Glass.FINISHES[id];
    return { name: `glass.${id}`, factor: f.tint, tint: f.tint, roughness: f.rough, transmission: f.passes || 1, thin: !(f.ripple || f.ribs), ior: 1.5 };
  };
  const mirrored = () => ({ name: 'mirror.pane', factor: [0.93, 0.93, 0.93], roughness: 0, metalness: 1 });

  /* `shot` is what the view hands the tracer: { lists, lamps, eye, right, up, back, fov }.
     `under` are the under-cabinet strips, which the view does not draw; `shot.clear` is its glass. */
  function from(shot, { under = [], width = 1920, height = 1080, exposure = 1, hdri = null, reach = 200, ground = null } = {}) {
    const see = seeThrough(shot.clear || []);
    const { tri, rest, lib, count } = Ray.gather([...shot.lists, see.glass], shot.eye, reach, true);
    const materials = [], known = new Map(), shades = new Map(), groups = [];
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    const lit = shadeSpots(shot.lamps || []);
    for (let n = 0; n < count; n++) {
      const t = n * 9, r = n * 13, packed = rest[r + 12], stuff = packed % 64, metal = Math.floor(packed / 128); // 64 marks what stands outdoors
      // one material for each kind of surface; its colour is a tint carried by the corners
      const colour = `${rest[r + 9]}|${rest[r + 10]}|${rest[r + 11]}`, look = `${packed}|${lib[n]}|${colour}`;
      let shade = shades.get(look);
      if (!shade) shades.set(look, (shade = Mat.describe(stuff, metal, [rest[r + 9], rest[r + 10], rest[r + 11]], lib[n])));
      let at = known.get(shade.name);
      if (at === undefined) {
        at = materials.length;
        known.set(shade.name, at);
        const { colour: _, factor: __, ...material } = shade;
        materials.push(material);
        groups.push({ material: at, positions: [], normals: [], uvs: [], colours: [] });
      }
      let g = groups[at];
      const p = [0, 1, 2].map((c) => [tri[t + c * 3], tri[t + c * 3 + 1], tri[t + c * 3 + 2]]);
      const u = [0, 1, 2].map((k) => p[1][k] - p[0][k]), v = [0, 1, 2].map((k) => p[2][k] - p[0][k]);
      let flat = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const long = Math.hypot(...flat);
      if (long < 1e-12) continue; // no area
      flat = flat.map((x) => x / long);
      // a sheet of glass lets light through almost untinted, whatever pale colour the view draws it in
      let painted = shade.name.startsWith('glass') ? GLASS_TINT : shade.factor;
      if (lit.length && long < 0.01 && PALE.includes(stuff) && !metal && (rest[r + 9] + rest[r + 10] + rest[r + 11]) / 3 > (stuff === 7 ? 0.62 : 0.8)) {
        const mid = [0, 1, 2].map((c) => (p[0][c] + p[1][c] + p[2][c]) / 3);
        const near = lit.find((s) => Math.hypot(mid[0] - s.at[0], mid[2] - s.at[2]) < s.reach && Math.abs(mid[1] - s.at[1]) < s.tall);
        if (near) { g = glowing(materials, groups, known, `lamp.shade.${near.kelvin}`, near.kelvin, SHADE_CDM2, 0.35); at = g.material; painted = [0.85, 0.83, 0.8]; }
      }
      // curved glass, such as a globe, is made of small pieces; it is kept apart from flat panes, which a renderer
      // may treat as simply see-through
      if (shade.name === 'glass' && long < 0.01) {
        let small = known.get('glass.curved');
        if (small === undefined) {
          small = materials.length;
          known.set('glass.curved', small);
          materials.push({ ...materials[at], name: 'glass.curved' });
          groups.push({ material: small, positions: [], normals: [], uvs: [], colours: [] });
        }
        g = groups[small];
        at = small;
      }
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
        g.colours.push(...painted);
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
    const lights = [...(shot.lamps || []).map((l) => light(l, false)), ...under.map((l) => light(l, true))];
    fittings(lights, materials, groups, known);
    sheets(see.cloth, materials, groups, known, sheer);
    sheets(see.frosted, materials, groups, known, frosted);
    sheets(see.mirror, materials, groups, known, mirrored);
    sheets(see.finished, materials, groups, known, ofKind);
    separate(groups.filter((g) => !materials[g.material].cutout));
    // boards run the long way of the house; some patterns are laid at an angle to it
    const lengthways = max[2] - min[2] > max[0] - min[0] ? 90 : 0;
    for (const g of groups) {
      const m = materials[g.material];
      if (m.grain) grain(g, m.tile, m.board);
      else if (m.name.startsWith('floor.')) {
        const a = ((m.turn + lengthways) * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
        for (let i = 0; i < g.uvs.length; i += 2) {
          const u = g.uvs[i], v = g.uvs[i + 1];
          g.uvs[i] = u * cos - v * sin; g.uvs[i + 1] = u * sin + v * cos;
        }
      }
      if (m.spin) quarter(g.uvs); // a material of the person's own, with its pattern turned
    }
    /* The land beyond what is modelled: one wide sheet, just under it. `ground` is { colour, stuff, y, sink };
       `sink` puts it below whatever goes lower, such as a stair to a level that is not shown. */
    if (ground) {
      const shade = Mat.describe(ground.stuff % 64, 0, ground.colour), { colour: _, factor, ...material } = shade;
      let at = materials.findIndex((m) => m.name === material.name);
      if (at < 0) { at = materials.length; materials.push(material); groups.push({ material: at, positions: [], normals: [], uvs: [], colours: [] }); }
      const g = groups[at], far = 400, x = shot.eye[0], z = shot.eye[2];
      for (const [i, k] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) {
        const px = x + i * far, pz = z + k * far;
        g.positions.push(px, ground.sink ? Math.min(ground.y, min[1] - 0.02) : ground.y, pz); g.normals.push(0, 1, 0); g.colours.push(...factor); g.uvs.push(px / material.tile, pz / material.tile);
      }
    }
    const meshes = groups.filter((g) => g.positions.length).map((g) => ({ material: g.material, positions: new Float32Array(g.positions), normals: new Float32Array(g.normals), uvs: new Float32Array(g.uvs), colours: new Float32Array(g.colours) }));
    return {
      materials, meshes, bounds: { min, max },
      lights,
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
      const colour = set && textures(set, m.cutout || m.photo ? 'color' : 'tint'), normal = set && textures(set, 'normal');
      const rough = set && !m.library && textures(set, 'rough'); // the library says how glossy, so no map overrides it
      if (colour) out.pbrMetallicRoughness.baseColorTexture = picture(colour);
      if (normal) out.normalTexture = { ...picture(normal), scale: m.bump };
      if (rough) { out.pbrMetallicRoughness.metallicRoughnessTexture = picture(rough); out.pbrMetallicRoughness.roughnessFactor = 1; }
      if (m.cutout) { out.alphaMode = 'MASK'; out.alphaCutoff = 0.5; }
      // thin cloth, seen through as much as Cycles sees through it
      if (m.opacity) { out.alphaMode = 'BLEND'; out.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, m.opacity * 0.45]; }
      if (m.sheen) { out.extensions = { KHR_materials_sheen: { sheenColorFactor: [m.sheen, m.sheen, m.sheen], sheenRoughnessFactor: 0.4 } }; uses('KHR_materials_sheen'); }
      if (m.transmission) {
        out.extensions = { KHR_materials_transmission: { transmissionFactor: m.transmission }, KHR_materials_ior: { ior: m.ior } };
        uses('KHR_materials_transmission'); uses('KHR_materials_ior');
      }
      if (m.emission) { out.emissiveFactor = m.emissive || [1, 0.62, 0.28]; out.extensions = { KHR_materials_emissive_strength: { emissiveStrength: m.emission } }; uses('KHR_materials_emissive_strength'); }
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

  /* with no surroundings shown there is still ground: without it the lower half of the sky shows, like a lake */
  const BARE = { colour: [0.42, 0.41, 0.38], stuff: 37, y: -0.05, sink: true };
  /* With the site's own daylight (`day` is { env, north }), the photo is lit by a sky worked out for that hour, with
     its one sun, in place of the photographed sky. The camera makes up only part of the darkness and of a low sun's
     colour, so that the hours look different. Nothing changes without a `day`. */
  function siteSky(day, rest) {
    const Sky = day && (node ? require('./sky.js') : root.Sky);
    if (!Sky) return {};
    const panorama = Sky.panorama(day.env, day.north, 2048), up = day.env.altitude;
    const held = up < -6 ? 0.45 : up < 1 ? 0.65 : up < 6 ? 0.82 : 1;
    return { panorama, skyLux: panorama.lux, bright: (rest.bright || 1) * held, adapt: up < 15 ? 0.35 : 0.8 };
  }

  /* What the photo engine is given, made from the view. `spec` holds plain data only, so it can be handed to a worker:
     { shot, under, aspect, base (the app's address), rest (everything else the engine wants) }. */
  function photoJob({ shot, under = [], aspect, base, rest }) {
    const addr = (file) => new URL(file, base).href;
    const scene = from(shot, { under, width: 1920, height: Math.round(1920 / aspect), ground: shot.ground || BARE });
    const file = glb(scene, (set, map) => (set === 'foliage' ? (map === 'color' ? addr('assets/pbr/foliage/color.png') : null) : addr(`assets/pbr/${set}/${map}.jpg`)));
    return { ...rest, ...siteSky(shot.day, rest), glb: file, side: sidecar(scene), aspect };
  }

  const RenderScene = { from, glb, sidecar, separate, grain, quarter, colourOf, photoJob, FIXTURES, BARE };
  if (node) module.exports = RenderScene;
  else root.RenderScene = RenderScene;
})(this);
