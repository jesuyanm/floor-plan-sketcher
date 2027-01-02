/* The plan as solid shapes: walls with their openings, floors, doors, windows
   and simple furniture. In 3D, x is the plan's x, y is up and z is the plan's y. */
(function (root) {
  'use strict';
  const node = typeof require === 'function' && typeof module !== 'undefined';
  const G = node ? require('./geometry.js') : root.Geo;
  const M = node ? require('./model.js') : root.Model;
  const W = node ? require('./walls.js') : root.Walls;
  const D = node ? require('./detail3d.js') : root.Detail3D;
  const R = node ? require('./redrawn.js') : root.Redrawn;
  const Glass = node ? require('./glass.js') : root.Glass;
  const F = node ? require('./fixtures3d.js') : root.Fixtures3D;
  const P = node ? require('./parts.js') : root.Parts;
  const Lib = node ? require('./matlib.js') : root.MatLib;
  const Flooring = node ? require('./flooring.js') : root.Flooring;
  const St = node ? require('./stairs.js') : root.Stairs;
  const Roof = node ? require('./roof.js') : root.Roof;
  const Grade = node ? require('./grade.js') : root.Grade;
  const Terrain = node ? require('./terrain.js') : root.Terrain;
  const Porch = node ? require('./porch.js') : root.Porch;
  const Kitchen = typeof module !== 'undefined' && module.exports ? require('./kitchen.js') : root.Kitchen;
  const Walk = typeof module !== 'undefined' && module.exports ? require('./walk.js') : root.Walk;
  const Site = typeof module !== 'undefined' && module.exports ? require('./site.js') : root.Site;
  const Doors = node ? require('./doors.js') : root.Doors;
  const Windows = node ? require('./windows.js') : root.Windows;
  const Curtains = node ? require('./curtains.js') : root.Curtains;
  const Fl = node ? require('./floors.js') : root.Floors;

  const OPENINGS = ['door', 'sliding', 'opening', 'window'];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  /* A warm neutral home: ivory walls, pale white oak, cream cloth, marble, brass and black iron. */
  const C = {
    wall: '#efe9df', top: '#b3aa9d', floor: '#c9ab84', ground: '#d8d2c6', door: '#e9e3d8', frame: '#f6f2ea',
    glass: '#b9d0da', wood: '#c6a57c', darkwood: '#98775a', white: '#f4f1ea', fabric: '#d8cebd', pillow: '#f2ede4',
    metal: '#aeb0ad', black: '#2e2c2a', leaf: '#6f8260', pot: '#bfa78d', water: '#8cc3cd', lawn: '#99ae78',
    paving: '#c6bfb2', deck: '#b9986f', rug: '#cdbfa8', grey: '#d5cec2', ceiling: '#f7f4ee',
    marble: '#ebe7df', brass: '#b3945c', leather: '#b0805a', charcoal: '#454440', moss: '#77825f', frameblack: '#33322f',
  };


  /* What each surface is made of, told apart by colour. A solid face carries it in its alpha as 1 + id, so the
     viewer can paint boards, tile, grain, weave and gloss on it; see the fragment shader in view3d.js. */
  const MATERIAL = { herringbone: 15, limestone: 16, marble: 17, planks: 18, veined: 19, leather: 20, motif: 21, wave: 22, plain: 0, boards: 1, tile: 2, carpet: 3, grain: 4, weave: 5, metal: 6, gloss: 7, grass: 8, slab: 9, deck: 10, leaves: 11, rug: 12, stone: 13, soft: 23 };
  const MAT_OF = {
    [C.floor]: 'boards', [C.wood]: 'grain', [C.darkwood]: 'grain', [C.door]: 'grain', [C.deck]: 'deck', [C.fabric]: 'weave',
    [C.pillow]: 'weave', [C.metal]: 'metal', [C.white]: 'gloss', [C.lawn]: 'grass', [C.paving]: 'stone', [C.leaf]: 'leaves',
    [C.rug]: 'rug', '#7a5a43': 'grain', [C.grey]: 'stone', [C.ground]: 'slab', [C.marble]: 'veined', [C.brass]: 'metal', '#ae916d': 'grain', [C.leather]: 'leather', [C.charcoal]: 'motif', [C.moss]: 'wave',
  };
  const matName = (hex) => MAT_OF[String(hex).toLowerCase()];
  // a darker or lighter cut of a wood colour is still wood: the sunk panel of a door, the underside of a rail
  const WOODS = [C.wood, C.darkwood, '#7a5a43', '#ae916d'];
  const cutOfWood = (hex) => (/^#[0-9a-f]{6}$/i.test(hex) && WOODS.some((w) => shadeOf(String(hex).toLowerCase(), w)) ? 'grain' : undefined);
  /* A timber piece given another stain is still timber. A stain is a brown or tan, light to nearly black; white,
     grey, black and clear colours are paint. */
  const NO_SHELVES = ['dishwasher', 'walloven', 'chest', 'dog', 'lectern', 'windowseat', 'bayseat'];
  const STAINABLE = ['latticescreen', 'reededscreen', 'slatbench', 'halltree', 'slatwall', 'chairs'];
  function stainOf(el) {
    const chosen = el.cabColour || (STAINABLE.includes(el.style) ? el.fill : '');
    if (!/^#[0-9a-f]{6}$/i.test(chosen || '')) return '';
    const [r, g, b] = rgb(chosen), depth = (r - b) / (r || 1);
    return r > g && g > b && depth >= 0.28 && depth <= 0.66 && (g - b) / (r - b) >= 0.2 ? chosen.toLowerCase() : '';
  }
  // the ground, roofs and walls outdoors, each with a texture of its own
  Object.assign(MATERIAL, { lawn: 32, asphalt: 33, paving: 34, shingle: 35, siding: 36, dirt: 37, gravel: 38, snow: 39, field: 40, bark: 41, card: 42, window: 43, plaster: 44, flame: 45 });
  // what a wall is faced with: each has its own relief and shine in the renderers that know them (Materials)
  Object.assign(MATERIAL, { brick: 46, mortar: 47, glaze: 48, handmade: 49, porcelain: 50, cleft: 51 });
  /* A material chosen from the library travels as 'lib:<id>': the number holds how to draw it, and above that
     (in 128s, leaving room for the outdoor mark) which entry it is, for renderers that know more about it. */
  /* A board or tile of a laid floor travels as 'board:<wood or mineral>:<finish>:<library id>': 24 to 26 are wood,
     matte to polished, 27 to 29 tile and stone, and 30 a veined stone. */
  const SHEENS = { matte: 0, satin: 1, polished: 2 };
  const boardId = (name) => {
    const [, family, finish, id] = name.split(':'), entry = id && Lib.get(id);
    const number = entry && entry.kind === 'veined' ? 30 : (family === 'wood' ? 24 : 27) + (SHEENS[finish] ?? 1);
    return number + (entry ? 128 * Lib.code(id) : 0);
  };
  const matId = (hex, name) => {
    if (name && name.startsWith('board:')) return boardId(name);
    if (name && name.startsWith('lib:')) {
      const id = name.slice(4), entry = Lib.get(id);
      return entry ? (MATERIAL[entry.kind] || 0) + 128 * Lib.code(id) : matId(hex);
    }
    return MATERIAL[name || matName(hex) || cutOfWood(hex) || 'plain'] || 0;
  };

  /* ---------- the colour areas of a piece ---------- */
  /* Every colour a piece is drawn in is one of its areas: its frame, its cushions, its legs, its handles. A drawing
     may name an area (`b3.role`); otherwise shades of one colour count as one. Each can be given a colour and a
     material of its own, kept in `parts` under 'r:Duvet' or 'k:#75533a', and lighter and darker shades follow. */
  const light = (hex) => rgb(hex).reduce((a, v) => a + v, 0);
  const shadeOf = (a, b) => {
    const la = light(a) || 0.01, lb = light(b) || 0.01, x = rgb(a), y = rgb(b);
    return la / lb > 0.82 && la / lb < 1.22 && x.every((v, i) => Math.abs(v / la - y[i] / lb) < 0.022);
  };
  const tint = (to, by) => `#${rgb(to).map((v) => Math.round(Math.min(1, v * by) * 255).toString(16).padStart(2, '0')).join('')}`;
  function areaOf(areas, hex, role) {
    const found = areas.find((a) => (role ? a.role === role : !a.role && shadeOf(hex, a.base)));
    if (found) return found;
    const made = { key: role ? `r:${role}` : `k:${hex}`, role, base: hex, mat: matName(hex) || '' };
    areas.push(made);
    return made;
  }
  /* What a colour is called: 'Brown wood', 'Cream fabric'. */
  const NAMED = [['White', '#f6f4ee'], ['Cream', '#e6dfd0'], ['Beige', '#cbbca2'], ['Light oak', '#d9bd93'], ['Oak', '#c6a57c'], ['Honey', '#b8894f'], ['Tan', '#a9805a'], ['Walnut', '#98775a'], ['Rich walnut', '#75533a'], ['Dark walnut', '#5e4431'], ['Dark brown', '#4a3326'], ['Black', '#262524'], ['Charcoal', '#474644'],
    ['Grey', '#9b9a96'], ['Taupe', '#8c7f6c'], ['Pale grey', '#d0cfca'], ['Sage', '#8f9b80'], ['Green', '#46694f'], ['Pale blue', '#a9bfca'], ['Blue', '#3f5c7a'], ['Red', '#8d3428'], ['Terracotta', '#b0603f'], ['Brass', '#b3945c'], ['Yellow', '#d9a441'], ['Pink', '#d9a9a4'], ['Purple', '#75598e']];
  // hue counts for more than lightness, so a shaded beige is not called purple
  const apart = (a, b) => {
    const x = rgb(a), y = rgb(b), la = light(a) || 0.01, lb = light(b) || 0.01;
    return x.reduce((s, v, i) => s + (v / la - y[i] / lb) ** 2, 0) * 12 + ((la - lb) / 3) ** 2;
  };
  const colourName = (hex) => NAMED.map(([name, at]) => [name, apart(at, hex)]).sort((a, b) => a[1] - b[1])[0][0];
  const STUFF = { grain: ' wood', boards: ' wood', deck: ' wood', weave: ' fabric', metal: ' metal', leather: ' leather', veined: ' marble', stone: ' stone', leaves: ' leaves', rug: ' weave' };

  /* ---------- triangles ---------- */

  const area = (pts) => pts.reduce((sum, p, i) => sum + G.cross(p, pts[(i + 1) % pts.length]), 0) / 2;

  /* Ear clipping. Returns triples of points covering a simple polygon. */
  function triangulate(polygon) {
    const pts = polygon.filter((p, i) => G.dist(p, polygon[(i + 1) % polygon.length]) > 1e-6);
    if (pts.length < 3) return [];
    const turn = area(pts) < 0 ? -1 : 1;
    const left = pts.map((_, i) => i), out = [];
    const side = (a, b, p) => G.cross(G.sub(b, a), G.sub(p, a)) * turn;
    let guard = pts.length * pts.length;
    while (left.length > 3 && guard-- > 0) {
      let clipped = false;
      for (let i = 0; i < left.length; i++) {
        const a = pts[left[(i + left.length - 1) % left.length]], b = pts[left[i]], c = pts[left[(i + 1) % left.length]];
        if (side(a, b, c) <= 1e-9) continue;
        const inside = left.some((j) => {
          const p = pts[j];
          return p !== a && p !== b && p !== c && side(a, b, p) >= 0 && side(b, c, p) >= 0 && side(c, a, p) >= 0;
        });
        if (inside) continue;
        out.push([a, b, c]);
        left.splice(i, 1);
        clipped = true;
        break;
      }
      if (!clipped) left.splice(0, 1); // a doubled-back outline: drop a corner and carry on
    }
    if (left.length === 3) out.push(left.map((i) => pts[i]));
    return out;
  }

  /* A model's faces with smoothed corner normals and finishes, kept with the model. Faces that meet at a gentle angle
     share their normals, so curved parts look round instead of faceted; sharp creases stay sharp. Very dark parts are
     glossy and plain grey ones metallic. */
  const shapes = new WeakMap();
  function shapeOf(model) {
    let shape = shapes.get(model);
    if (shape) return shape;
    const { pos, col, dims } = model, count = pos.length / 9;
    const faces = [], at = new Map(), mid = [0, dims.h / 2, 0];
    const key = (i) => `${Math.round(pos[i] * 2000)},${Math.round(pos[i + 1] * 2000)},${Math.round(pos[i + 2] * 2000)}`;
    for (let t = 0; t < count; t++) {
      const o = t * 9;
      const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2];
      const vx = pos[o + 6] - pos[o], vy = pos[o + 7] - pos[o + 1], vz = pos[o + 8] - pos[o + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-12) continue;
      nx /= l; ny /= l; nz /= l;
      // point the face away from the middle of the model, whichever way the file wound it
      if (nx * ((pos[o] + pos[o + 3] + pos[o + 6]) / 3 - mid[0]) + ny * ((pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3 - mid[1])
        + nz * ((pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3 - mid[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const face = { t, nx, ny, nz, area: l, keys: [key(o), key(o + 3), key(o + 6)] };
      faces.push(face);
      for (const k of face.keys) { const list = at.get(k); if (list) list.push(face); else at.set(k, [face]); }
    }
    const crease = Math.cos(0.7); // about 40 degrees
    let green = 0;
    for (let t = 0; t < count; t++) { const r = col[t * 3], g = col[t * 3 + 1], b = col[t * 3 + 2]; if (g > r * 1.1 && g > b * 1.1) green++; }
    const foliage = count > 0 && green / count > 0.5; // a tree or plant: its leaves get the leaf finish and a lighter outline
    const verts = new Float32Array(faces.length * 9), normals = new Float32Array(faces.length * 9), paint = new Float32Array(faces.length * 12);
    faces.forEach((f, n) => {
      const c = [col[f.t * 3] / 255, col[f.t * 3 + 1] / 255, col[f.t * 3 + 2] / 255];
      const lum = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], sat = Math.max(...c) - Math.min(...c);
      const leaf = foliage && c[1] > c[0] * 1.1 && c[1] > c[2] * 1.1;
      const mat = model.mats && model.mats[f.t] ? matId(null, model.mats[f.t]) : model.soft ? MATERIAL.soft : model.toon ? 14 : leaf ? 11 : lum < 0.16 ? 7 : sat < 0.07 && lum > 0.55 ? 7 : sat < 0.07 && lum > 0.3 ? 6 : 0; // porcelain and gloss paint shine; mid greys read as metal
      for (let k = 0; k < 3; k++) {
        let x = 0, y = 0, z = 0;
        for (const g of at.get(f.keys[k])) {
          if (g.nx * f.nx + g.ny * f.ny + g.nz * f.nz < crease) continue;
          x += g.nx * g.area; y += g.ny * g.area; z += g.nz * g.area;
        }
        const m = Math.hypot(x, y, z) || 1, v = n * 9 + k * 3;
        normals[v] = x / m; normals[v + 1] = y / m; normals[v + 2] = z / m;
        for (let j = 0; j < 3; j++) verts[v + j] = pos[f.t * 9 + k * 3 + j];
        paint.set([c[0], c[1], c[2], model.alpha || 1 + mat], n * 12 + k * 4);
      }
    });
    shapes.set(model, (shape = { verts, normals, paint }));
    return shape;
  }

  /* A list of vertices, ten numbers each, kept packed as it grows: a big plan has millions of them. */
  class Verts {
    constructor() { this.data = new Float32Array(1280); this.length = 0; }
    /* Room for `more` numbers on the end; returns the store to write them into. */
    room(more) {
      if (this.length + more > this.data.length) {
        const bigger = new Float32Array(Math.max(this.data.length * 2, this.length + more));
        bigger.set(this.data);
        this.data = bigger;
      }
      return this.data;
    }
    push(a, b, c, d, e, f, g, h, i, j) {
      const to = this.room(10), n = this.length;
      to[n] = a; to[n + 1] = b; to[n + 2] = c; to[n + 3] = d; to[n + 4] = e; to[n + 5] = f; to[n + 6] = g; to[n + 7] = h; to[n + 8] = i; to[n + 9] = j;
      this.length = n + 10;
    }
    packed() { return this.data.slice(0, this.length); }
    append(values) { this.room(values.length).set(values, this.length); this.length += values.length; }
  }

  /* Furniture already drawn, so that changing one thing does not draw the others again. A piece is found by all that
     shapes it. The store is capped, for memory's sake, and drops what the last build did not use. */
  const drawnPieces = new Map();
  const PIECE_CAP = 14e6; // numbers, about 56 MB
  let held = 0, turn = 0;
  const pieces = {
    next() { // a new scene: forget what the one before last needed
      turn++;
      for (const [key, got] of drawnPieces) if (got.turn < turn - 1) { held -= got.size; drawnPieces.delete(key); }
    },
    clear() { drawnPieces.clear(); held = 0; },
    stats: () => ({ count: drawnPieces.size, held }),
    draw(b3, key, draw) {
      const lists = [b3.solid, b3.clear, b3.lines, b3.clearLines, b3.trimLines];
      let got = drawnPieces.get(key);
      if (got) {
        got.turn = turn;
        got.lists.forEach((values, i) => lists[i].append(values));
        b3.panes += got.panes;
        b3.handles += got.handles;
        b3.plates += got.plates;
        if (got.shelves) b3.shelves = got.shelves;
        return;
      }
      const from = lists.map((v) => v.length), panes = b3.panes, handles = b3.handles, plates = b3.plates, shelves = b3.shelves, posts = (b3.posts || []).length;
      draw();
      if ((b3.posts || []).length !== posts) return; // it shares posts with its neighbours, so it is not its own
      const size = lists.reduce((n, v, i) => n + v.length - from[i], 0);
      if (held + size > PIECE_CAP) return;
      drawnPieces.set(key, { turn, size, lists: lists.map((v, i) => v.data.slice(from[i], v.length)), panes: b3.panes - panes, handles: b3.handles - handles, plates: b3.plates - plates, shelves: b3.shelves === shelves ? null : b3.shelves });
      held += size;
    },
  };

  function builder() {
    const solid = new Verts(), clear = new Verts(), lines = new Verts(), clearLines = new Verts(), trimLines = new Verts();
    const edge = (to, a, b) => {
      for (const p of [a, b]) to.push(p[0], p[1], p[2], 0, 1, 0, 0, 0, 0, 1);
    };
    // each vertex: position, normal, colour with alpha
    const tri = (to, a, b, c, normal, colour, alpha) => {
      for (const p of [a, b, c]) to.push(p[0], p[1], p[2], normal[0], normal[1], normal[2], colour[0], colour[1], colour[2], alpha);
    };
    /* Glass, and what it can be changed to. Every pane passes through here, so one choice on a piece reaches all
       its glass. `api.pane` is that choice; `api.panes` counts the glass seen, so the app knows there is some. */
    const STAINS = ['#a8474a', '#2f6f9e', '#d9a441', '#4f8a5b', '#7c5aa6', '#cfe2e4'];
    const glassy = (colour) => {
      const [r, g, b] = rgb(colour);
      return r >= 0.6 && g > r && b > r;
    };
    /* The colour and material something is really drawn in, when its area has been given others. */
    function dye(colour, mat) {
      // the piece's own stain, and the darker and lighter cuts of it, keep the grain
      if (!mat && api.stain && /^#[0-9a-f]{6}$/i.test(colour) && shadeOf(colour.toLowerCase(), api.stain)) mat = 'grain';
      if (!api.areas || !/^#[0-9a-f]{6}$/i.test(colour)) return [colour, mat];
      const hex = colour.toLowerCase(), area = areaOf(api.areas, hex, api.role);
      let own = api.paint && api.paint[area.key];
      // a part that has since been given a name keeps the colour chosen for it when it was only known by its shade
      if (!own && api.paint && area.role) own = api.paint[Object.keys(api.paint).find((k) => k.startsWith('k:') && shadeOf(hex, k.slice(2)))];
      if (!own) return [colour, mat];
      const fill = /^#[0-9a-f]{6}$/i.test(own.fill) ? tint(own.fill, light(hex) / (light(area.base) || 1)) : null;
      // a new colour keeps what the surface was made of
      return [fill || colour, own.lib && Lib.get(own.lib) ? `lib:${own.lib}` : own.mat || mat || matName(hex)];
    }
    /* The part of a flat shape on one side of a level or upright line: `at` reads the measure off a point. */
    const cut = (points, at, limit, keep) => {
      const out = [];
      points.forEach((p, i) => {
        const q = points[(i + 1) % points.length], a = (at(p) - limit) * keep, b = (at(q) - limit) * keep;
        if (a >= -1e-9) out.push(p);
        if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) out.push(p.map((v, k) => v + ((q[k] - v) * a) / (a - b)));
      });
      return out;
    };
    /* One triangle of a pane, made over as the chosen glass. */
    function pane(a, b, c, n, colour, alpha) {
      const style = api.pane;
      if (style === 'mirror') return tri(clear, a, b, c, n, rgb('#cfd6da'), 0.95);
      const finish = Glass.FINISHES[style];
      if (finish && !finish.ripple && !finish.ribs) return tri(clear, a, b, c, n, rgb(finish.hex), finish.alpha);
      const uneven = !!(finish && finish.ripple);
      const ribbed = !!(finish && finish.ribs);
      if ((!uneven && !ribbed && style !== 'stained') || Math.abs(n[1]) > 0.5) return tri(clear, a, b, c, n, rgb(colour), alpha);
      const flat = Math.hypot(n[0], n[2]) || 1, ux = -n[2] / flat, uz = n[0] / flat;
      const sign = ux + uz * 0.001 < 0 ? -1 : 1; // the same way along for both faces, so their flutes agree
      const along = (p) => (p[0] * ux + p[2] * uz) * sign, up = (p) => p[1];
      const wide = ribbed ? 0.03 : uneven ? 0.045 : 0.15, tall = ribbed ? 1e3 : uneven ? 0.045 : 0.19;
      const range = (at, step) => {
        const v = [at(a), at(b), at(c)];
        return [Math.floor(Math.min(...v) / step), Math.floor((Math.max(...v) - 1e-6) / step)];
      };
      const [i0, i1] = range(along, wide), [j0, j1] = ribbed ? [0, 0] : range(up, tall);
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          let part = cut(cut([a, b, c], along, i * wide, 1), along, (i + 1) * wide, -1);
          if (!ribbed) part = cut(cut(part, up, j * tall, 1), up, (j + 1) * tall, -1);
          if (part.length < 3) continue;
          if (uneven) { // each dimple faces its own way
            const middle = [0, 1, 2].map((k) => part.reduce((s, p) => s + p[k], 0) / part.length);
            const lean = Glass.textured(style, n, middle);
            for (let k = 2; k < part.length; k++) tri(clear, part[0], part[k - 1], part[k], lean, rgb(finish.hex), finish.alpha);
            continue;
          }
          // plain ribbed glass alternates thick and thin flutes; tinted ribbed keeps its own colour and shows them by their ridges
          const shade = style === 'fluted' ? rgb('#d3e6e7') : ribbed ? rgb(finish.hex) : rgb(STAINS[Math.abs(i * 7 + j * 11 + i * j * 3) % STAINS.length]);
          const solidness = style === 'fluted' ? (i & 1 ? 0.62 : 0.3) : ribbed ? finish.alpha : 0.74;
          for (let k = 2; k < part.length; k++) tri(clear, part[0], part[k - 1], part[k], n, shade, solidness);
          // the flutes' ridges, and the lead between coloured pieces
          part.forEach((p, k) => {
            const q = part[(k + 1) % part.length];
            const upright = Math.abs(along(p) - i * wide) < 1e-6 && Math.abs(along(q) - i * wide) < 1e-6;
            const level = style === 'stained' && Math.abs(p[1] - j * tall) < 1e-6 && Math.abs(q[1] - j * tall) < 1e-6;
            if (upright || level) edge(style === 'stained' ? lines : clearLines, p, q);
          });
        }
      }
    }
    /* An upright prism over a plan polygon, from height y0 to y1. */
    function prism(polygon, y0, y1, colour, { alpha = 1, top = colour, mat, bare = false, quiet = false, flat = false, under = false } = {}) {
      if (api.probe) { api.probe.push(polygon); api.probeY = y0; return; } // only being asked where something would go
      // a countertop made thicker or thinner: the marble slab and whatever reaches up to it
      const set = api.worktop;
      if (set) {
        const low = y0 - set.base, high = y1 - set.base;
        if (String(colour).toLowerCase() === C.marble && Math.abs(high - 0.9144) < 0.012 && high - low > 0.015 && high - low < 0.085) {
          api.sawTop = true;
          if (set.th) y0 = y1 - set.th;
          if (set.colour) { colour = set.colour; top = set.colour; mat = set.mat; } // the chosen countertop, however it was drawn
        } else if (set.th && high > 0.85 && high < 0.883) y1 = set.base + 0.9144 - set.th;
      }
      if (!(y1 - y0 > 1e-4) || polygon.length < 3) return;
      if (api.face && !mat && api.face.colours.has(colour)) mat = api.face.mat; // the texture chosen for the cabinet
      const isPane = alpha < 0.75 && polygon.length === 4 && y1 - y0 > 0.12 && Math.min(G.dist(polygon[0], polygon[1]), G.dist(polygon[1], polygon[2])) < 0.06 && glassy(colour);
      if (isPane) api.panes++;
      const [dyed, sideMat] = dye(colour, mat), [dyedTop, capMat] = top === colour ? [dyed, sideMat] : dye(top, mat);
      const to = alpha < 1 ? clear : solid, side = rgb(dyed), cap = rgb(dyedTop);
      const sideA = alpha < 1 ? alpha : 1 + matId(dyed, sideMat), capA = alpha < 1 ? alpha : 1 + matId(dyedTop, capMat);
      const turn = area(polygon) < 0 ? -1 : 1;
      const xs = polygon.map((q) => q.x), zs = polygon.map((q) => q.y), reach = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
      const round = !flat && alpha >= 1 && y1 - y0 > 0.05 && y1 - y0 < 2.2 && reach < 3.5 ? Math.min(0.014, (y1 - y0) * 0.3) : 0; // furniture-sized things get softened edges, walls do not
      // the outline: top, bottom (not on the ground) and an upright line wherever the side turns a corner
      const pen = bare ? [] : alpha < 1 ? clearLines : quiet ? trimLines : lines, count = polygon.length;
      polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % count], o = polygon[(i + count - 1) % count];
        if (G.dist(p, q) < 1e-6) return;
        edge(pen, [p.x, y1, p.y], [q.x, y1, q.y]);
        if (y0 > 0.01) edge(pen, [p.x, y0, p.y], [q.x, y0, q.y]);
        const before = G.unit(G.sub(p, o)), after = G.unit(G.sub(q, p));
        if (G.dist(p, o) < 1e-6 || G.dot(before, after) < 0.87) edge(pen, [p.x, y0, p.y], [p.x, y1, p.y]);
        else if (count >= 12 && i % Math.round(count / 4) === 0) edge(pen, [p.x, y0, p.y], [p.x, y1, p.y]); // a rounded side gets four upright lines so it reads as round
      });
      polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % polygon.length];
        const d = G.sub(q, p), length = G.len(d);
        if (length < 1e-6) return;
        const n = [(d.y / length) * turn, 0, (-d.x / length) * turn];
        if (round > 0) { // a rounded top edge: a thin band whose normals roll from the side up toward the top
          const yb = y1 - round, roll = [n[0] * 0.7071, 0.7071, n[2] * 0.7071];
          tri(to, [p.x, y0, p.y], [q.x, y0, q.y], [q.x, yb, q.y], n, side, sideA);
          tri(to, [p.x, y0, p.y], [q.x, yb, q.y], [p.x, yb, p.y], n, side, sideA);
          const put = (x, y, z, nn) => to.push(x, y, z, nn[0], nn[1], nn[2], side[0], side[1], side[2], sideA);
          for (const [x, z, h, nn] of [[p.x, p.y, yb, n], [q.x, q.y, yb, n], [q.x, q.y, y1, roll], [p.x, p.y, yb, n], [q.x, q.y, y1, roll], [p.x, p.y, y1, roll]]) put(x, h, z, nn);
          return;
        }
        if (isPane && api.pane) {
          if (length < 0.06) return; // the thin edge of the sheet
          pane([p.x, y0, p.y], [q.x, y0, q.y], [q.x, y1, q.y], n, dyed, alpha);
          pane([p.x, y0, p.y], [q.x, y1, q.y], [p.x, y1, p.y], n, dyed, alpha);
          return;
        }
        tri(to, [p.x, y0, p.y], [q.x, y0, q.y], [q.x, y1, q.y], n, side, sideA);
        tri(to, [p.x, y0, p.y], [q.x, y1, q.y], [p.x, y1, p.y], n, side, sideA);
      });
      for (const [a, b, c] of triangulate(polygon)) {
        tri(to, [a.x, y1, a.y], [b.x, y1, b.y], [c.x, y1, c.y], [0, 1, 0], cap, capA);
        if (y0 > 0.01 || under) tri(to, [a.x, y0, a.y], [b.x, y0, b.y], [c.x, y0, c.y], [0, -1, 0], cap, capA);
      }
    }
    /* A wall of some thickness around a hole, such as a bath or basin: `outer` and `inner` are matching
       outlines. Smooth sides, with outlines along the rim and a few upright lines. */
    function shell(outer, inner, y0, y1, colour, { alpha = 1, top = colour, closed = true, mat } = {}) {
      if (!(y1 - y0 > 1e-4) || outer.length < 3 || outer.length !== inner.length) return;
      const [dyed, sideMat] = dye(colour, mat), [dyedTop, capMat] = top === colour ? [dyed, sideMat] : dye(top, mat);
      const to = alpha < 1 ? clear : solid, pen = alpha < 1 ? clearLines : lines, side = rgb(dyed), cap = rgb(dyedTop);
      const sideA = alpha < 1 ? alpha : 1 + matId(dyed, sideMat), capA = alpha < 1 ? alpha : 1 + matId(dyedTop, capMat);
      const n = outer.length, turn = area(outer) < 0 ? -1 : 1, last = closed ? n : n - 1;
      for (let i = 0; i < last; i++) {
        const j = (i + 1) % n, a = outer[i], b = outer[j], c = inner[i], d = inner[j];
        const e = G.sub(b, a), l = G.len(e) || 1, nn = [(e.y / l) * turn, 0, (-e.x / l) * turn];
        tri(to, [a.x, y0, a.y], [b.x, y0, b.y], [b.x, y1, b.y], nn, side, sideA);
        tri(to, [a.x, y0, a.y], [b.x, y1, b.y], [a.x, y1, a.y], nn, side, sideA);
        const inward = [-nn[0], 0, -nn[2]];
        tri(to, [c.x, y0, c.y], [d.x, y0, d.y], [d.x, y1, d.y], inward, side, sideA);
        tri(to, [c.x, y0, c.y], [d.x, y1, d.y], [c.x, y1, c.y], inward, side, sideA);
        tri(to, [a.x, y1, a.y], [b.x, y1, b.y], [d.x, y1, d.y], [0, 1, 0], cap, capA);
        tri(to, [a.x, y1, a.y], [d.x, y1, d.y], [c.x, y1, c.y], [0, 1, 0], cap, capA);
        edge(pen, [a.x, y1, a.y], [b.x, y1, b.y]);
        edge(pen, [c.x, y1, c.y], [d.x, y1, d.y]);
        if (y0 > 0.01) edge(pen, [a.x, y0, a.y], [b.x, y0, b.y]);
        if (i % Math.max(1, Math.round(n / 4)) === 0) edge(pen, [a.x, y0, a.y], [a.x, y1, a.y]);
      }
      if (!closed) for (const i of [0, n - 1]) edge(pen, [outer[i].x, y1, outer[i].y], [inner[i].x, y1, inner[i].y]);
    }
    /* An imported model: its triangles, placed by `place` (model x, y, z to world), in its own colours. Its normals,
       finishes and edges are worked out once for each model (see shapeOf), so placing it again is only arithmetic.
       `place` must be a scale, turn, mirror and shift. */
    const verts = (model) => shapeOf(model).verts;
    /* `raise(x, y, z)`, when given, is how much higher to set a point: it may differ from point to point. */
    function mesh(model, place, raise) {
      const shape = shapeOf(model), { verts, normals, paint } = shape;
      const o = place(0, 0, 0), axis = [place(1, 0, 0), place(0, 1, 0), place(0, 0, 1)].map((p) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
      const [a, b, c] = axis;
      // normals follow the inverse of the stretch: each axis divided by its own length squared
      const by = axis.map((v) => 1 / (v[0] * v[0] + v[1] * v[1] + v[2] * v[2] || 1));
      const sheet = model.alpha && paint.length > 2 && paint[1] > paint[0] && paint[2] > paint[0] && paint[0] >= 0.6;
      if (sheet) api.panes++;
      if (sheet && api.pane) {
        for (let i = 0; i + 8 < verts.length; i += 9) {
          const p = [0, 3, 6].map((j) => place(verts[i + j], verts[i + j + 1], verts[i + j + 2]));
          const nx = normals[i] * by[0], ny = normals[i + 1] * by[1], nz = normals[i + 2] * by[2];
          const w = [a[0] * nx + b[0] * ny + c[0] * nz, a[1] * nx + b[1] * ny + c[1] * nz, a[2] * nx + b[2] * ny + c[2] * nz], l = Math.hypot(...w) || 1;
          pane(p[0], p[1], p[2], w.map((v) => v / l), '#a9c6cf', paint[3]);
        }
        return;
      }
      const to = model.alpha ? clear : solid, data = to.room((verts.length / 3) * 10);
      let n = to.length;
      for (let i = 0, k = 0; i < verts.length; i += 3, k += 4, n += 10) {
        const x = verts[i], y = verts[i + 1], z = verts[i + 2];
        const nx = normals[i] * by[0], ny = normals[i + 1] * by[1], nz = normals[i + 2] * by[2];
        const wx = a[0] * nx + b[0] * ny + c[0] * nz, wy = a[1] * nx + b[1] * ny + c[1] * nz, wz = a[2] * nx + b[2] * ny + c[2] * nz;
        const l = Math.hypot(wx, wy, wz) || 1;
        data[n] = o[0] + a[0] * x + b[0] * y + c[0] * z;
        data[n + 1] = o[1] + a[1] * x + b[1] * y + c[1] * z;
        data[n + 2] = o[2] + a[2] * x + b[2] * y + c[2] * z;
        if (raise) data[n + 1] += raise(data[n], data[n + 1], data[n + 2]);
        data[n + 3] = wx / l; data[n + 4] = wy / l; data[n + 5] = wz / l;
        data[n + 6] = paint[k]; data[n + 7] = paint[k + 1]; data[n + 8] = paint[k + 2]; data[n + 9] = paint[k + 3];
      }
      // a shape made to order carries its colours with it: they are areas too
      if (api.areas) {
        const seen = new Map();
        for (let i = to.length; i < n; i += 10) {
          const key = `${data[i + 6]},${data[i + 7]},${data[i + 8]}`;
          if (!seen.has(key)) {
            const hex = `#${[6, 7, 8].map((k) => Math.round(data[i + k] * 255).toString(16).padStart(2, '0')).join('')}`;
            const [dyed, mat] = dye(hex);
            seen.set(key, dyed === hex && !mat ? null : { colour: rgb(dyed), shade: mat ? 1 + matId(dyed, mat) : null });
          }
          const own = seen.get(key);
          if (!own) continue;
          [data[i + 6], data[i + 7], data[i + 8]] = own.colour;
          if (own.shade !== null && !model.alpha) data[i + 9] = own.shade;
        }
      }
      to.length = n;
      const { edges } = model;
      const put = (x, y, z) => { const p = place(x, y, z); return raise ? [p[0], p[1] + raise(...p), p[2]] : p; };
      if (!model.alpha) for (let i = 0; i + 5 < edges.length; i += 6) edge(lines, put(edges[i], edges[i + 1], edges[i + 2]), put(edges[i + 3], edges[i + 4], edges[i + 5]));
    }
    /* A straight member between two points that may be at different heights, `wide` across, with upright ends:
       a handrail, a stair's side board, a sloped glass panel. Each end is { x, y (plan), lo, hi (heights) }. */
    function beam(a, b, wide, colour, { alpha = 1, mat, bare = false } = {}) {
      const d = G.sub(b, a), l = G.len(d);
      if (l < 1e-4) return;
      const n = { x: (-d.y / l) * (wide / 2), y: (d.x / l) * (wide / 2) };
      const [dyed, dyedMat] = dye(colour, mat);
      const to = alpha < 1 ? clear : solid, pen = bare ? [] : alpha < 1 ? clearLines : lines, c = rgb(dyed);
      const shade = alpha < 1 ? alpha : 1 + matId(dyed, dyedMat);
      const corner = (p, side, y) => [p.x + n.x * side, y, p.y + n.y * side];
      const face = (p, q, r, s) => {
        const u = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], v = [s[0] - q[0], s[1] - q[1], s[2] - q[2]];
        const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const m = Math.hypot(...nn) || 1, unit = nn.map((x) => x / m);
        tri(to, p, q, r, unit, c, shade);
        tri(to, p, r, s, unit, c, shade);
      };
      for (const side of [1, -1]) {
        const [p, q] = side > 0 ? [a, b] : [b, a]; // wound so that each face looks outward, and is lit that way
        face(corner(p, side, p.lo), corner(q, side, q.lo), corner(q, side, q.hi), corner(p, side, p.hi));
        edge(pen, corner(a, side, a.hi), corner(b, side, b.hi));
        edge(pen, corner(a, side, a.lo), corner(b, side, b.lo));
      }
      face(corner(a, -1, a.hi), corner(a, 1, a.hi), corner(b, 1, b.hi), corner(b, -1, b.hi));
      face(corner(a, 1, a.lo), corner(a, -1, a.lo), corner(b, -1, b.lo), corner(b, 1, b.lo));
      for (const [p, y0, y1] of [[a, a.lo, a.hi], [b, b.lo, b.hi]]) face(corner(p, -1, y0), corner(p, 1, y0), corner(p, 1, y1), corner(p, -1, y1));
    }
    /* A skin over a stack of closed rings, all of one length, each point with its own normal: cushions, rods
       and other rounded things. `inked` names the rings to outline, `ribs` the points to run a line up through. */
    function loft(rings, colour, { alpha = 1, mat, inked = [], ribs = [], caps = true } = {}) {
      // a curved piece of glass, such as a globe, can be made another kind; it has no paint colour of its own
      const glassware = alpha < 1 && (glassy(colour) || !!Glass.finishOf(...rgb(colour), alpha));
      if (glassware) api.panes++;
      const chosen = glassware ? api.pane : '', finish = Glass.FINISHES[chosen];
      const [dyed, dyedMat] = glassware ? [colour, mat] : dye(colour, mat);
      const to = alpha < 1 ? clear : solid, pen = alpha < 1 ? clearLines : lines;
      const c = rgb(finish ? finish.hex : chosen === 'mirror' ? '#cfd6da' : dyed);
      const solidness = finish ? finish.alpha : chosen === 'mirror' ? 0.95 : chosen === 'stained' ? 0.74 : alpha;
      const shade = alpha < 1 ? solidness : 1 + matId(dyed, dyedMat), n = rings[0].length;
      // relief is measured from the upright axis through the middle of the piece
      const axis = finish && finish.ribs ? [0, 2].map((k) => rings.reduce((s, ring) => s + ring.reduce((t, v) => t + v.p[k], 0) / ring.length, 0) / rings.length) : null;
      const put = (v, normal, paint = c, solidly = shade) => {
        const m = normal || (finish ? Glass.textured(chosen, v.n, v.p) : v.n), p = finish ? Glass.raised(chosen, v.p, v.n, axis) : v.p;
        to.push(p[0], p[1], p[2], m[0], m[1], m[2], paint[0], paint[1], paint[2], solidly);
      };
      const face = (a, b, d, normal) => { put(a, normal); put(b, normal); put(d, normal); };
      const groove = axis && chosen === 'fluted' && Glass.FINISHES.groove, deep = groove && rgb(groove.hex); // tinted ribbed glass keeps its colour in the grooves
      for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = rings[r][i], b = rings[r][j], d = rings[r + 1][j], e = rings[r + 1][i];
        if (chosen === 'stained') { // pieces of coloured glass, three round by three up
          const paint = rgb(STAINS[(Math.floor((i * 12) / n) * 7 + Math.floor(r / 3) * 11) % STAINS.length]);
          for (const v of [a, b, d, a, d, e]) put(v, null, paint);
        } else if (groove && Glass.inGroove([0, 1, 2].map((k) => (a.p[k] + b.p[k]) / 2), axis)) {
          for (const v of [a, b, d, a, d, e]) put(v, null, deep, groove.alpha);
        } else { face(a, b, d); face(a, d, e); }
      }
      // upright ribs are inked as well, or the live view would hardly show them
      if (finish && finish.ribs) for (let i = 0; i < n; i += Math.max(1, Math.round(n / 12))) for (let r = 0; r + 1 < rings.length; r++) edge(pen, Glass.raised(chosen, rings[r][i].p, rings[r][i].n, axis), Glass.raised(chosen, rings[r + 1][i].p, rings[r + 1][i].n, axis));
      const middle = (ring) => [0, 1, 2].map((k) => ring.reduce((s, v) => s + v.p[k], 0) / ring.length);
      if (caps) for (const [end, next] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
        const ring = rings[end], o = middle(ring), inner = middle(rings[next]), d = [0, 1, 2].map((k) => o[k] - inner[k]), l = Math.hypot(...d) || 1;
        const normal = d.map((v) => v / l), centre = { p: o };
        for (let i = 0; i < n; i++) face(centre, ring[i], ring[(i + 1) % n], normal);
      }
      for (const r of inked) for (let i = 0; i < n; i++) edge(pen, rings[r][i].p, rings[r][(i + 1) % n].p);
      for (const i of ribs) for (let r = 0; r + 1 < rings.length; r++) edge(pen, rings[r][i].p, rings[r + 1][i].p);
    }
    /* A flat leaf, its outline inked; seen from both sides. */
    function leaf(points, colour, inked = true) {
      const [dyed, dyedMat] = dye(colour, 'leaves');
      const c = rgb(dyed), shade = 1 + matId(dyed, dyedMat);
      const centre = [0, 1, 2].map((k) => points.reduce((s, v) => s + v.p[k], 0) / points.length);
      points.forEach((v, i) => {
        const w = points[(i + 1) % points.length];
        for (const p of [centre, v.p, w.p]) solid.push(p[0], p[1], p[2], 0, 1, 0, c[0], c[1], c[2], shade);
        if (inked) edge(lines, v.p, w.p);
      });
    }
    const stroke = (a, b) => edge(lines, a, b); // one outline on its own, between two points in space
    /* A four-cornered card showing part of the foliage picture, cut out round its leaves. In place of a normal,
       each corner carries where it falls on the picture. */
    function card(points, uvs, colour, z = 2, mat = MATERIAL.card) {
      const c = rgb(colour), shade = 1 + mat;
      for (const i of [0, 1, 2, 0, 2, 3]) solid.push(points[i][0], points[i][1], points[i][2], uvs[i][0], uvs[i][1], z, c[0], c[1], c[2], shade);
    }
    const api = { stain: '', pane: '', areas: null, paint: null, role: '', panes: 0, handles: 0, plates: 0, shelves: null, face: null, prism, shell, mesh, verts, beam, loft, leaf, card, stroke, solid, clear, lines, clearLines, trimLines };
    /* Doors and drawers: note how much is drawn, draw the front, then swing or slide what was added. `h` is the
       hinge on the floor plan, `a` the way along the closed front and `n` the way out of it. */
    const all = [solid, clear, lines, clearLines, trimLines];
    api.mark = () => all.map((v) => v.length);
    /* `drop` lets a door down on a hinge along its foot, at height h[2], as an oven's does. */
    api.move = (mark, { h, a, n, angle = 0, slide = 0, drop = false }) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      const turned = (x, z) => {
        const u = x * a[0] + z * a[1], v = x * n[0] + z * n[1], u2 = u * c - v * s, v2 = u * s + v * c;
        return [a[0] * u2 + n[0] * v2, a[1] * u2 + n[1] * v2];
      };
      all.forEach((store, k) => {
        const d = store.data;
        for (let i = mark[k]; i < store.length; i += 10) {
          if (drop) {
            for (const [at, ox, oy, oz] of [[i, h[0], h[2], h[1]], [i + 3, 0, 0, 0]]) {
              const x = d[at] - ox, up = d[at + 1] - oy, z = d[at + 2] - oz, u = x * a[0] + z * a[1], v = x * n[0] + z * n[1];
              const v2 = v * c + up * s;
              d[at] = ox + a[0] * u + n[0] * v2; d[at + 1] = oy + up * c - v * s; d[at + 2] = oz + a[1] * u + n[1] * v2;
            }
            continue;
          }
          const [x, z] = turned(d[i] - h[0], d[i + 2] - h[1]);
          d[i] = h[0] + x + n[0] * slide; d[i + 2] = h[1] + z + n[1] * slide;
          [d[i + 3], d[i + 5]] = turned(d[i + 3], d[i + 5]);
        }
      });
    };
    /* A flat face with corners anywhere in space, such as a pitched ceiling; its edges are drawn. */
    api.quad = (pts, colour, alpha = 1, up = false, inked = true, mat) => {
      const [a, b, c] = pts, p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...n) || 1;
      const nn = n.map((x) => (x / l) * ((up ? n[1] < 0 : n[1] > 0) ? -1 : 1)); // ceilings face down, roofs up
      for (let i = 1; i + 1 < pts.length; i++) tri(alpha < 1 ? clear : solid, pts[0], pts[i], pts[i + 1], nn, rgb(colour), alpha < 1 ? alpha : 1 + matId(colour, mat));
      if (inked) pts.forEach((x, i) => edge(alpha < 1 ? clearLines : lines, x, pts[(i + 1) % pts.length]));
    };
    /* One board or tile, flat, facing up. Its normal leans by a hair toward the way its grain runs, which is how the
       renderers know it (and by how much, how large the grain is to be drawn); the light does not notice. */
    api.board = (pts, y, colour, mat, dir, lean) => {
      const l = Math.hypot(1, lean), n = [(dir.x * lean) / l, 1 / l, (dir.y * lean) / l], dyed = rgb(colour), id = 1 + matId(colour, mat);
      for (let i = 1; i + 1 < pts.length; i++) tri(solid, [pts[0].x, y, pts[0].y], [pts[i].x, y, pts[i].y], [pts[i + 1].x, y, pts[i + 1].y], n, dyed, id);
    };
    /* One flat face standing any way, such as a tile on a wall: its corners in space and the way it looks. */
    api.facet = (pts, n, colour, mat) => {
      const dyed = rgb(colour), id = 1 + matId(colour, mat);
      for (let i = 1; i + 1 < pts.length; i++) tri(solid, pts[0], pts[i], pts[i + 1], n, dyed, id);
    };
    api.line3 = (a, b) => edge(lines, a, b);
    const corners = [], walls = [];
    /* A long side of a wall on the plan; `body` points from it into the wall. */
    api.wallSide = (a, b, body, top) => walls.push({ a, b, body, top });
    api.corner = (p, top, into) => corners.push({ p, top, into });
    /* Draws the upright wall corners, leaving out those where one wall simply runs on into the next. */
    api.inkCorners = () => {
      for (const c of corners) {
        // the other wall may meet this end exactly, or overlap it, as two rooms side by side do
        const runsOn = corners.some((d) => {
          if (Math.abs(c.top - d.top) >= 0.01 || G.dot(c.into, d.into) > -0.999) return false;
          const gap = G.sub(c.p, d.p), along = G.dot(gap, d.into);
          return along > -0.004 && along < 0.6 && Math.abs(gap.x * d.into.y - gap.y * d.into.x) < 0.004;
        });
        // nor where it sits part way along another wall's side, with its own wall going off into that one
        const flush = !runsOn && walls.some((w) => {
          const u = G.unit(G.sub(w.b, w.a)), gap = G.sub(c.p, w.a), along = G.dot(gap, u);
          return w.top > c.top - 0.01 && along > 0.004 && along < G.dist(w.a, w.b) - 0.004
            && Math.abs(gap.x * u.y - gap.y * u.x) < 0.004 && G.dot(c.into, w.body) > -0.1;
        });
        if (!runsOn && !flush) edge(lines, [c.p.x, 0, c.p.y], [c.p.x, c.top, c.p.y]);
      }
      corners.length = 0;
      walls.length = 0;
    };
    api.line = (a, b, y) => edge(lines, [a.x, y, a.y], [b.x, y, b.y]);
    /* Takes out the lines where two pieces meet. `ranges` says which stretches of each line list an element drew,
       and only between the heights both pieces reach: a tall cupboard keeps its outline above the counter. */
    api.unseam = (seams, ranges) => {
      [lines, trimLines].forEach((list, which) => {
        const cuts = new Map(); // where a segment starts -> what is left of it
        const span = (id) => {
          let foot = Infinity, top = -Infinity;
          for (const all of ranges.get(id) || []) for (let i = all[0]; i < all[1]; i += 10) { foot = Math.min(foot, all.lines.data[i + 1]); top = Math.max(top, all.lines.data[i + 1]); }
          return [foot, top];
        };
        for (const { a, b, p, q } of seams) {
          if (!ranges.has(a) || !ranges.has(b)) continue;
          const one = span(a), two = span(b), lo = Math.max(one[0], two[0]) - 0.004, hi = Math.min(one[1], two[1]) + 0.004;
          const long = G.dist(p, q), u = G.unit(G.sub(q, p)), d = list.data;
          const on = (i) => { const x = d[i] - p.x, z = d[i + 2] - p.y, along = x * u.x + z * u.y; return Math.abs(x * u.y - z * u.x) <= 0.004 && along >= -0.045 && along <= long + 0.045; };
          for (const id of [a, b]) {
            const [from, to] = ranges.get(id)[which];
            for (let i = from; i + 19 < to; i += 20) {
              if (!on(i) || !on(i + 10)) continue;
              let left = cuts.has(i) ? cuts.get(i) : [[d[i + 1], d[i + 11]]];
              left = left.flatMap(([y0, y1]) => {
                const low = Math.min(y0, y1), high = Math.max(y0, y1);
                if (low >= lo && high <= hi) return [];
                if (high - low < 1e-4) return [[y0, y1]];
                return [[low, Math.min(high, lo)], [Math.max(low, hi), high]].filter(([m, n]) => n - m > 0.012);
              });
              cuts.set(i, left);
            }
          }
        }
        if (!cuts.size) return;
        const old = list.data.slice(0, list.length);
        list.length = 0;
        for (let i = 0; i + 19 < old.length; i += 20) {
          const part = cuts.get(i);
          if (!part) { list.room(20).set(old.subarray(i, i + 20), list.length); list.length += 20; continue; }
          for (const [y0, y1] of part) edge(list, [old[i], y0, old[i + 2]], [old[i + 10], y1, old[i + 12]]);
        }
      });
    };
    return api;
  }

  /* ---------- walls ---------- */

  /* The openings lying in a wall from a to b, as stretches measured along it. */
  function gapsIn(a, b, thickness, openings) {
    const span = G.dist(a, b), u = G.unit(G.sub(b, a));
    return openings.flatMap((o) => {
      const middle = G.mid(o.a, o.b), hit = G.projectOnSegment(middle, a, b);
      if (hit.distance > thickness / 2 + 0.08 || Math.abs(G.dot(u, G.unit(G.sub(o.b, o.a)))) < 0.95) return [];
      const [from, to] = [o.a, o.b].map((q) => G.dot(G.sub(q, a), u)).sort((x, y) => x - y);
      return to > 0 && from < span ? [{ from: Math.max(0, from), to: Math.min(span, to), o }] : [];
    }).sort((x, y) => x.from - y.from);
  }

  /* How high off the floor an opening starts and ends. */
  function heights(el, wall) {
    if (el.style === 'gablewall') return [0, wall];
    if (el.type === 'window') {
      const sill = el.lift >= 0 && el.lift < wall ? el.lift : el.style === 'high' ? wall - 0.7 : el.style === 'picture' ? 0.5 : 0.9;
      // taken to the ceiling: right up to it, casing and all, or stopping under a moulding that finishes it off
      const casing = casingOf(el);
      if (el.winTop === 'full') return [sill, wall - casing.w - 0.0025];
      if (el.winTop === 'crown') return [sill, wall - casing.w - 0.1365];
      return [sill, Math.min(wall, sill + (el.tall > 0 ? el.tall : el.style === 'high' ? 0.5 : el.style === 'picture' ? 1.6 : 1.2))];
    }
    const garage = el.style === 'garage';
    return [0, Math.min(wall, el.tall > 0 ? el.tall : garage ? 2.15 : el.style === 'arched' ? 2.3 : 2.05)];
  }

  /* The curve over an arched opening: its height at `t`, 0 to 1 across, and where it springs from. A wide
     opening gets a flatter curve, so the arch still leaves room to walk through. */
  function arch(width, high) {
    const rise = Math.min(width / 2, high * 0.32), spring = high - rise;
    return { spring, at: (t) => spring + rise * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) };
  }
  const ARCH = 24; // pieces the curve is made of

  /* Trim profiles: [bottom, top, how far proud] for baseboards, and [below the top, to below the top, proud] for crowns. */
  const BASEBOARDS = {
    '': [[0, 0.02, 0.024], [0.02, 0.115, 0.014], [0.115, 0.13, 0.022], [0.13, 0.142, 0.01]],
    tall: [[0, 0.025, 0.03], [0.025, 0.17, 0.016], [0.17, 0.195, 0.028], [0.195, 0.215, 0.012]],
    square: [[0, 0.09, 0.012]],
    none: [],
  };
  const CROWNS = {
    '': [[0.11, 0.085, 0.012], [0.085, 0.045, 0.032], [0.045, 0.004, 0.056]],
    deep: [[0.21, 0.18, 0.016], [0.18, 0.135, 0.028], [0.135, 0.09, 0.055], [0.09, 0.048, 0.085], [0.048, 0.004, 0.115]],
    square: [[0.075, 0.004, 0.03]],
    none: [],
  };
  /* What trim a room asks for; an older plan's unticked mouldings box means no crown and no wall panels. */
  function trimOf(el) {
    const bare = el.mouldings === false;
    return { base: el.baseboard || '', crown: el.crown || (bare ? 'none' : ''), wall: el.wallTrim || (bare ? 'none' : ''), colour: el.trimColour };
  }

  /* The finish chosen for a room's walls or for a wall of its own: a library material, a colour, or nothing (the usual). */
  function wallFinish(el) {
    const entry = el.wallLib && Lib.get(el.wallLib);
    if (entry) return { colour: entry.colour, mat: `lib:${entry.id}` };
    return /^#[0-9a-f]{6}$/i.test(el.wallFill || '') ? { colour: el.wallFill, mat: 'plain' } : null;
  }

  /* The tiles or brick chosen for the same walls, laid over whatever is beneath. */
  const wallTiles = (el) => Flooring.wallSpec(el.wallLay);

  const HALF_WALL = 1.0668; // 42 inches

  /* One straight run of wall. `faces` are its two long sides, each [start, end]; `build` is what it is made as. */
  function wallRun(b3, a, b, faces, thickness, tall, openings, moulded, trim = {}, build = '', bothSides = false, set = 0) {
    const paint = /^#[0-9a-f]{6}$/i.test(trim.colour) ? trim.colour : C.frame;
    const span = G.dist(a, b);
    if (span < 1e-4) return;
    const u = G.unit(G.sub(b, a));
    // the point on a face level with `s` metres along the wall; the ends keep their mitres
    const on = ([start, end], s) => {
      if (s <= 1e-4) return start;
      if (s >= span - 1e-4) return end;
      return G.add(start, G.mul(u, s - G.dot(G.sub(start, a), u)));
    };
    // a point `s` along the wall and `k` of the way through it, from the first face to the second
    const through = (s, k) => { const p = on(faces[0], s); return G.add(p, G.mul(G.sub(on(faces[1], s), p), k)); };
    const block = (s0, s1, lo, hi, k0, k1, colour, options) => {
      if (s1 - s0 > 0.002 && hi - lo > 0.002) b3.prism([through(s0, k0), through(s1, k0), through(s1, k1), through(s0, k1)], lo, hi, colour, options);
    };
    const glazing = (from, to, y0, y1) => {
      if (y1 - y0 < 0.1) return;
      block(from, to, y0, y0 + 0.06, 0.2, 0.8, C.black);
      block(from, to, y1 - 0.05, y1, 0.2, 0.8, C.black);
      const count = Math.max(1, Math.round((to - from) / 0.9)), each = (to - from) / count;
      for (let i = 0; i <= count; i++) { // a post at an end covers the whole of a corner
        const corner = (i === 0 && from <= 1e-4) || (i === count && to >= span - 1e-4);
        const wide = corner ? Math.min(thickness + 0.02, (to - from) / 2) : 0.035;
        const s = i === 0 ? from : i === count ? to - wide : from + i * each - wide / 2;
        block(s, s + wide, y0 + 0.06, y1 - 0.05, 0.2, 0.8, C.black);
      }
      block(from, to, y0 + 0.06, y1 - 0.05, 0.47, 0.53, '#cfe3ea', { alpha: 0.26 });
    };
    const slats = (from, to, y0, y1) => {
      block(from, to, y0, y0 + 0.045, 0.05, 0.95, C.wood);
      block(from, to, y1 - 0.045, y1, 0.05, 0.95, C.wood);
      const count = Math.max(1, Math.round((to - from) / 0.1)), each = (to - from) / count;
      for (let i = 0; i < count; i++) { const s = from + i * each + (each - 0.04) / 2; block(s, s + 0.04, y0 + 0.045, y1 - 0.045, 0.08, 0.92, C.wood); }
    };
    /* Slats or half-round flutes standing on a face of a solid wall. */
    const cladding = (from, to, y0, y1) => {
      const side = { x: -u.y, y: u.x }, across = G.dot(G.sub(faces[1][0], faces[0][0]), side) >= 0 ? 1 : -1;
      (bothSides ? [0, 1] : [0]).forEach((k) => {
        const f = faces[k], out = G.mul(side, k === 0 ? -across : across);
        const lo = Math.max(from, G.dot(G.sub(f[0], a), u)), hi = Math.min(to, G.dot(G.sub(f[1], a), u));
        if (hi - lo < 0.06) return;
        const stand = (points, colour, options) => b3.prism(points.map(([s, proud]) => G.add(on(f, s), G.mul(out, proud))), y0, y1, colour, options);
        const slat = build === 'slatwall', pitch = slat ? 0.058 : 0.064;
        const count = Math.max(1, Math.round((hi - lo) / pitch)), each = (hi - lo) / count;
        if (slat) stand([[lo, 0], [hi, 0], [hi, 0.004], [lo, 0.004]], '#57483a', { quiet: true });
        for (let i = 0; i < count; i++) {
          const s = lo + i * each;
          if (slat) stand([[s + each * 0.2, 0.004], [s + each * 0.8, 0.004], [s + each * 0.8, 0.028], [s + each * 0.2, 0.028]], C.wood, { quiet: true });
          else stand([[s, 0], [s + each * 0.12, 0.014], [s + each * 0.5, 0.023], [s + each * 0.88, 0.014], [s + each, 0]],
            build === 'marble' ? C.marble : paint, build === 'marble' ? { mat: 'marble', quiet: true } : { quiet: true });
        }
      });
    };
    const clad = build === 'slatwall' || build === 'fluted' || build === 'marble';
    const open = build === 'glass' || build === 'slatscreen'; // no solid wall, baseboard or crown
    const low = build === 'half' || build === 'halfglass' || build === 'halfslats';
    // a wall given its own height stops there; on a half wall that is the height of the solid part
    const stop = set > 0 && set < tall - 0.01 ? set : 0, half = stop || HALF_WALL;
    const piece = (from, to, y0, y1) => {
      if (to - from < 0.005) return;
      if (stop && !low) { y1 = Math.min(y1, stop); if (y1 - y0 < 0.005) return; }
      if (build === 'glass') return glazing(from, to, y0, y1);
      if (build === 'slatscreen') return slats(from, to, y0, y1);
      if (low) {
        const full = y1;
        y1 = Math.min(y1, half);
        if (full > half && y0 < half) { // the cap along the top
          const k = 0.025 / thickness;
          block(from, to, half, Math.min(tall, half + 0.035), -k, 1 + k, C.wood);
        }
        if (build === 'halfglass') glazing(from, to, Math.max(y0, half + 0.035), full);
        if (build === 'halfslats' && full - Math.max(y0, half + 0.035) > 0.12) slats(from, to, Math.max(y0, half + 0.035), full); // timber fins standing on the cap
        if (y1 - y0 < 0.005) return;
      }
      if (clad) cladding(from, to, y0, y1);
      b3.prism([on(faces[0], from), on(faces[0], to), on(faces[1], to), on(faces[1], from)], y0, y1, C.wall,
        { top: y1 >= tall - 1e-3 ? C.top : C.wall, bare: true });
      // a chosen finish is a skin over the face looking into the room, or over both faces of a wall of its own
      if ((trim.face || trim.tiles) && !clad) faces.forEach((f, k) => (k === 0 || bothSides ? skin(from, to, y0, y1, f, k) : null));
      if (y0 <= 1e-3 && y1 > 0.3 && to - from > 0.04) faces.forEach((f, k) => clad && (bothSides || k === 0) ? null : along(from, to, f, k, BASEBOARDS[trim.base] || BASEBOARDS[''], k ? C.frame : paint)); // a baseboard along the foot of each face; the chosen colour is the room side
      if (y1 >= tall - 1e-3 && y1 - y0 > 0.15) crown(from, to);
    };
    function skin(from, to, y0, y1, f, k) {
      const side = { x: -u.y, y: u.x }, across = G.dot(G.sub(faces[1][0], faces[0][0]), side) >= 0 ? 1 : -1;
      const way = G.mul(side, k === 0 ? -across : across);
      const flat = (lo, hi, colour, mat) => {
        const out = G.mul(way, 0.002), A = on(f, from), B = on(f, to);
        b3.prism([A, B, G.add(B, out), G.add(A, out)], lo, hi, colour, { mat, bare: true, flat: true });
      };
      // tiles go up to the height asked for, and the wall's own paint or material carries on above them
      const tiles = trim.tiles, top = tiles ? Math.min(y1, tiles.height || Infinity) : y0;
      if (tiles && top - y0 > 0.002) { flat(y0, top, tiles.grout, 'mortar'); tile(from, to, y0, top, f, way, tiles); }
      if (trim.face && y1 - Math.max(y0, top) > 0.002) flat(Math.max(y0, top), y1, trim.face.colour, trim.face.mat);
    }
    /* The tiles on one stretch of a face. `s` runs along the wall and `y` up it, so courses line up round openings. */
    function tile(from, to, y0, y1, f, way, spec) {
      const lo = Math.max(from, G.dot(G.sub(f[0], a), u)), hi = Math.min(to, G.dot(G.sub(f[1], a), u));
      if (hi - lo < 0.005) return;
      const box = [{ x: lo, y: y0 }, { x: hi, y: y0 }, { x: hi, y: y1 }, { x: lo, y: y1 }], turn = area(box) < 0 ? -1 : 1;
      const mat = spec.face, n = [way.x, 0, way.y];
      for (const piece of Flooring.lay(spec, box, 0, 5000)) {
        let left = piece.pts;
        box.forEach((p, i) => { if (left.length) left = clip(left, p, box[(i + 1) % 4], turn); });
        if (!big(left)) continue;
        b3.facet(left.map((q) => { const at = G.add(on(f, q.x), G.mul(way, 0.0032)); return [at.x, q.y, at.y]; }), n, Flooring.toneColour(spec, piece), mat);
      }
    }
    /* A trim profile run along one face of the wall. */
    function along(from, to, f, k, profile, colour) {
      const side = { x: -u.y, y: u.x }, across = G.dot(G.sub(faces[1][0], faces[0][0]), side) >= 0 ? 1 : -1;
      const out = G.mul(side, k === 0 ? -across : across);
      for (const [lo, hi, proud] of profile) {
        const A = on(f, from), B = on(f, to);
        b3.prism([A, B, G.add(B, G.mul(out, proud)), G.add(A, G.mul(out, proud))], lo, hi, colour, { bare: true });
      }
      const low = Math.min(...profile.map((p) => p[0])), high = Math.max(...profile.map((p) => p[1]));
      for (const [lo, hi, proud] of profile) { // one inked line where it meets the wall's face, above and below
        const A = G.add(on(f, from), G.mul(out, proud)), B = G.add(on(f, to), G.mul(out, proud));
        if (lo === low && lo > 0.01) b3.line(A, B, lo);
        if (hi === high) b3.line(A, B, hi);
      }
    }
    /* The crown, running on over doors, windows and arches. */
    function crown(from, to) {
      if (moulded && tall >= 2 && to - from > 0.02) along(from, to, faces[0], 0, (CROWNS[trim.crown] || CROWNS['']).map(([under, over, proud]) => [tall - under, tall - over, proud]), paint);
    }
    /* Wall trim on the face that looks into the room; `limit` keeps it under a window sill. */
    const mouldings = (from, to, limit) => {
      if (!moulded || build || stop || trim.tiles || trim.wall === 'none' || to - from < 0.3 || tall < 2) return;
      const inner = faces[0], outer = faces[1], n = G.unit(G.sub(inner[0], outer[0])), side = { x: -u.y, y: u.x };
      const into = G.dot(n, side) >= 0 ? side : G.mul(side, -1);
      const strip = (s0, s1, y0, y1, proud, quiet) => {
        if (y1 - y0 < 0.005 || s1 - s0 < 0.005) return;
        const A = on(inner, s0), B = on(inner, s1);
        b3.prism([A, B, G.add(B, G.mul(into, proud)), G.add(A, G.mul(into, proud))], y0, y1, paint, { quiet });
      };
      // a single inked rectangle on the wall, for trim too fine to outline piece by piece
      const ring = (s0, s1, lo, hi, proud) => {
        const A = G.add(on(inner, s0), G.mul(into, proud)), B = G.add(on(inner, s1), G.mul(into, proud));
        b3.line(A, B, lo); b3.line(A, B, hi);
        b3.line3([A.x, lo, A.y], [A.x, hi, A.y]); b3.line3([B.x, lo, B.y], [B.x, hi, B.y]);
      };
      const frame = (s0, s1, lo, hi) => {
        if (s1 - s0 < 0.2 || hi - lo < 0.15) return;
        for (const [w2, proud, inset] of [[0.03, 0.016, 0], [0.012, 0.026, 0.009]]) {
          const a0 = s0 + inset, a1 = s1 - inset, l = lo + inset, h2 = hi - inset;
          strip(a0, a1, l, l + w2, proud, true); strip(a0, a1, h2 - w2, h2, proud, true);
          strip(a0, a0 + w2, l + w2, h2 - w2, proud, true); strip(a1 - w2, a1, l + w2, h2 - w2, proud, true);
        }
        ring(s0, s1, lo, hi, 0.017);
      };
      const panels = (lo, hi, every) => {
        const count = Math.max(1, Math.round((to - from) / every)), each = (to - from) / count;
        for (let i = 0; i < count; i++) frame(from + i * each + 0.11, from + (i + 1) * each - 0.11, lo, hi);
      };
      const rail = (y) => {
        strip(from, to, y, y + 0.03, 0.022, true); strip(from, to, y + 0.03, y + 0.052, 0.034, true);
        for (const [at, proud] of [[y, 0.023], [y + 0.052, 0.035]]) b3.line(G.add(on(inner, from), G.mul(into, proud)), G.add(on(inner, to), G.mul(into, proud)), at);
      };
      const kind = trim.wall || '', ceil = limit || tall - 0.11;
      if (kind === 'chair') { if (!limit || limit > 0.98) rail(0.9); return; }
      if (kind === 'wainscot') {
        const cap = Math.min(0.95, ceil - 0.05);
        strip(from, to, 0.14, cap, 0.008); rail(cap);
        panels(0.24, cap - 0.11, 0.75);
        return;
      }
      if (kind === 'batten' || kind === 'fullbatten') {
        const cap = Math.min(kind === 'batten' ? 1.5 : ceil, ceil - 0.05);
        strip(from, to, 0.14, cap, 0.006); strip(from, to, cap - 0.08, cap, 0.022);
        if (kind === 'batten') strip(from, to, cap, cap + 0.028, 0.055);
        const count = Math.max(1, Math.round((to - from) / 0.42)), each = (to - from) / count;
        for (let i = 0; i <= count; i++) strip(Math.max(from, from + i * each - 0.03), Math.min(to, from + i * each + 0.03), 0.14, cap - 0.08, 0.022);
        return;
      }
      if (kind === 'shiplap') { for (let y = 0.14; y < ceil - 0.02; y += 0.165) strip(from, to, y, Math.min(ceil, y + 0.158), 0.012); return; }
      if (limit || to - from < 0.55) return;
      if (kind === 'picture') { rail(tall - 0.5); return; }
      panels(0.24, 0.84, 1.3);
      panels(1.04, tall - 0.24, 1.3);
    };
    /* The inked edges of the solid part: along the top, up each end, and round each opening. */
    function outlineWall() {
      const top = low ? Math.min(half, tall) : stop || tall;
      const gaps = gapsIn(a, b, thickness, openings).map((g) => { const [lo, hi] = heights(g.o, tall); return { from: g.from, to: g.to, lo: Math.min(lo, top), hi: Math.min(hi, top), spring: g.o.style === 'arched' && !low && !stop && !lo ? arch(g.to - g.from, hi).spring : 0, curved: Windows.shaped(g.o) && !low && !stop }; });
      const point = (f, s, y) => { const p = on(f, s); return [p.x, y, p.y]; };
      const draw = (f, s0, y0, s1, y1) => b3.line3(point(f, s0, y0), point(f, s1, y1));
      const across = (s, y) => b3.line3(point(faces[0], s, y), point(faces[1], s, y));
      // where an opening reaches the top there is no wall to run a line along
      let from = 0;
      const runs = [];
      for (const g of gaps.filter((g) => g.hi >= top - 0.01 && g.lo < top - 0.01).sort((p, q) => p.from - q.from)) { runs.push([from, g.from]); from = Math.max(from, g.to); }
      runs.push([from, span]);
      faces.forEach((f, k) => b3.wallSide(on(f, 0), on(f, span), G.unit(G.sub(on(faces[1 - k], span / 2), on(f, span / 2))), top));
      for (const f of faces) {
        for (const [s0, s1] of runs) if (s1 - s0 > 0.005) draw(f, s0, top, s1, top);
        for (const g of gaps) {
          if (g.hi - g.lo < 0.01 || g.curved) continue; // a shaped window is inked round its own outline
          // an arched head is inked with the curve itself, so its sides stop where the curve starts
          for (const s of [g.from, g.to]) if (s > 0.005 && s < span - 0.005) draw(f, s, g.lo, s, g.spring || g.hi);
          if (g.lo > 0.01) draw(f, g.from, g.lo, g.to, g.lo);
          if (!g.spring && g.hi < top - 0.01) draw(f, g.from, g.hi, g.to, g.hi);
        }
      }
      for (const g of gaps.filter((g) => !g.curved)) for (const s of [g.from, g.to]) for (const y of [g.lo, g.spring || g.hi]) if (y > 0.01 && y < top - 0.01) across(s, y);
      for (const [s, way] of [[0, 1], [span, -1]]) {
        across(s, top);
        // the upright corners are kept back until it is known whether another wall carries straight on from here
        for (const f of faces) if (!gaps.some((g) => s >= g.from - 0.005 && s <= g.to + 0.005 && g.lo <= 0.01 && g.hi >= top - 0.01)) b3.corner(on(f, s), top, G.mul(u, way));
      }
    }
    let at = 0;
    for (const gap of gapsIn(a, b, thickness, openings)) {
      mouldings(at, gap.from);
      piece(at, gap.from, 0, tall);
      const [low, high] = heights(gap.o, tall);
      const from = Math.max(at, gap.from);
      piece(from, gap.to, 0, low);
      if (low > 0.5) mouldings(from, gap.to, low - 0.1);
      if (gap.o.style === 'arched' && !open && !low && !stop && gap.to - from > 0.1) {
        // the wall above follows the curve
        const curve = arch(gap.to - gap.from, high), middle = (s) => G.mid(on(faces[0], s), on(faces[1], s));
        for (let i = 0; i < ARCH; i++) {
          const s0 = from + ((gap.to - from) * i) / ARCH, s1 = from + ((gap.to - from) * (i + 1)) / ARCH;
          const end = (s) => ({ ...middle(s), lo: curve.at((s - gap.from) / (gap.to - gap.from)), hi: tall });
          b3.beam(end(s0), end(s1), thickness, C.wall, { bare: true });
          if (trim.face) faces.forEach((f, k) => (k === 0 || bothSides ? skin(s0, s1, Math.max(end(s0).lo, end(s1).lo), tall, f, k) : null));
          for (const f of faces) { const p = on(f, s0), q = on(f, s1); b3.line3([p.x, end(s0).lo, p.y], [q.x, end(s1).lo, q.y]); }
        }
        crown(from, gap.to);
      } else piece(from, gap.to, high, tall);
      if (Windows.shaped(gap.o) && !open && !low && !stop && gap.to - from > 0.1) { // the wall fills in round the shape
        const wide = gap.to - gap.from, middle = (s) => G.mid(on(faces[0], s), on(faces[1], s)), ts = Windows.cuts(gap.o);
        const at_ = (t) => ({ s: gap.from + wide * t, y: Windows.edge(gap.o, t, wide, low, high) });
        for (let i = 0; i + 1 < ts.length; i++) {
          const a = at_(ts[i]), b = at_(ts[i + 1]), end = (p, lo, hi) => ({ ...middle(p.s), lo, hi });
          b3.beam(end(a, a.y[1], high), end(b, b.y[1], high), thickness, C.wall, { bare: true });
          b3.beam(end(a, low, a.y[0]), end(b, low, b.y[0]), thickness, C.wall, { bare: true });
          for (const f of faces) for (const k of [0, 1]) { const p = on(f, a.s), q = on(f, b.s); b3.line3([p.x, a.y[k], p.y], [q.x, b.y[k], q.y]); }
        }
        for (const t of [0, 1]) { const p = at_(t); if (p.y[1] - p.y[0] > 0.05) for (const f of faces) { const q = on(f, p.s); b3.line3([q.x, p.y[0], q.y], [q.x, p.y[1], q.y]); } }
      }
      at = Math.max(at, gap.to);
    }
    piece(at, span, 0, tall);
    mouldings(at, span);
    if (!open) outlineWall();
  }

  /* A thin upright slab between two plan points. */
  function slab(b3, a, b, thickness, y0, y1, colour, options) {
    if (G.dist(a, b) < 1e-4) return;
    const u = G.unit(G.sub(b, a)), n = G.mul({ x: -u.y, y: u.x }, thickness / 2);
    b3.prism([G.add(a, n), G.add(b, n), G.sub(b, n), G.sub(a, n)], y0, y1, colour, options);
  }

  const FRAMES = { white: C.frame, wood: C.wood, black: C.black, metal: C.metal, walnut: '#6e4d36', navy: '#2f4059', sage: '#8f9d85', red: '#8d3428', bronze: '#5d4a39' };
  /* A door leaf: solid, with raised panels, half glazed or all glass. */
  function leaf(b3, a, b, thickness, y0, y1, el, colour) {
    const kind = el.leaf || 'shaker', span = G.dist(a, b);
    if (Doors.has(kind)) { Doors.place(b3, a, b, thickness, y0, y1, kind, colour); return; }
    if (kind === 'mirror' || kind === 'shoji') { // a slim frame round a mirror, or a paper screen on a wooden grid
      const u = G.unit(G.sub(b, a)), at = (s) => G.add(a, G.mul(u, s)), side = kind === 'shoji' ? 0.05 : 0.025;
      const part = (s0, s1, lo, hi, t = thickness, c = colour, o) => slab(b3, at(s0), at(s1), t, lo, hi, c, o);
      part(0, side, y0, y1); part(span - side, span, y0, y1);
      part(side, span - side, y0, y0 + side * 1.6); part(side, span - side, y1 - side, y1);
      if (kind === 'mirror') {
        part(side, span - side, y0 + side * 1.6, y1 - side, thickness * 0.5, '#cfdade');
        for (const s of [0.28, 0.4]) part(span * s, span * s + 0.006, y0 + 0.5, y1 - 0.35, thickness * 0.56, '#eef4f5', { bare: true }); // the light on it
        return;
      }
      const foot = y0 + 0.36, inside = span - 2 * side;
      part(side, span - side, y0 + side * 1.6, foot, thickness * 0.5); // the wooden skirt
      part(side, span - side, foot, foot + 0.03);
      part(side, span - side, foot + 0.03, y1 - side, thickness * 0.3, '#f3efe4', { bare: true });
      const columns = Math.max(2, Math.round(inside / 0.2)), rows = Math.max(3, Math.round((y1 - foot) / 0.3));
      for (let i = 1; i < columns; i++) part(side + (inside * i) / columns - 0.007, side + (inside * i) / columns + 0.007, foot, y1 - side, thickness * 0.62);
      for (let j = 1; j < rows; j++) part(side, span - side, foot + ((y1 - side - foot) * j) / rows - 0.007, foot + ((y1 - side - foot) * j) / rows + 0.007, thickness * 0.62);
      return;
    }
    const framed = kind === 'shaker' || kind === 'shaker1' || kind === 'shaker5' || kind === 'half';
    if (framed && span > 0.25 && y1 - y0 > 0.8) {
      // stiles and rails standing proud of sunk panels, with a slim bead round each panel
      const u = G.unit(G.sub(b, a)), along = (s) => G.add(a, G.mul(u, s)), rise = y1 - y0;
      const shade = (k) => (/^#[0-9a-f]{6}$/i.test(colour) ? `#${[1, 3, 5].map((i) => Math.round(parseInt(colour.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}` : colour);
      const stile = Math.min(0.11, span / 6), top = 0.12, bottom = 0.22, rail = 0.1;
      const piece = (s0, s1, lo, hi, t = thickness, c = colour, o) => slab(b3, along(s0), along(s1), t, lo, hi, c, o);
      piece(0, stile, y0, y1); piece(span - stile, span, y0, y1);
      piece(stile, span - stile, y0, y0 + bottom); piece(stile, span - stile, y1 - top, y1);
      const breaks = kind === 'shaker1' ? [] : kind === 'shaker5' ? [0.2, 0.4, 0.6, 0.8].map((q) => y0 + bottom + (rise - bottom - top) * q) : [y0 + 0.98];
      for (const z of breaks) piece(stile, span - stile, z - rail / 2, z + rail / 2);
      const edges = [y0 + bottom, ...breaks.flatMap((z) => [z - rail / 2, z + rail / 2]), y1 - top];
      for (let i = 0; i < edges.length; i += 2) {
        const lo = edges[i], hi = edges[i + 1], glazed = kind === 'half' && i === edges.length - 2;
        if (glazed) {
          piece(stile, span - stile, lo, hi, 0.01, C.glass, { alpha: 0.35 });
          piece(span / 2 - 0.012, span / 2 + 0.012, lo, hi, thickness * 0.7);
          piece(stile, span - stile, (lo + hi) / 2 - 0.012, (lo + hi) / 2 + 0.012, thickness * 0.7);
        } else piece(stile, span - stile, lo, hi, thickness * 0.35, shade(0.9));
        for (const [s0, s1, z0, z1] of [[stile, span - stile, lo, lo + 0.014], [stile, span - stile, hi - 0.014, hi], [stile, stile + 0.014, lo, hi], [span - stile - 0.014, span - stile, lo, hi]]) piece(s0, s1, z0, z1, thickness * 0.7, shade(0.82));
      }
      return;
    }
    if (kind === 'glass' && span > 0.2) {
      const u = G.unit(G.sub(b, a)), edge = Math.min(0.07, span / 5);
      slab(b3, a, G.add(a, G.mul(u, edge)), thickness, y0, y1, colour);
      slab(b3, G.sub(b, G.mul(u, edge)), b, thickness, y0, y1, colour);
      slab(b3, a, b, thickness, y0, y0 + edge, colour);
      slab(b3, a, b, thickness, y1 - edge, y1, colour);
      slab(b3, a, b, 0.012, y0 + edge, y1 - edge, C.glass, { alpha: 0.4 });
      return;
    }
    slab(b3, a, b, thickness, y0, y1, colour);
    if (kind === 'panel' && span > 0.3) { // two raised panels on each face
      const u = G.unit(G.sub(b, a)), inset = Math.min(0.1, span / 6), rise = y1 - y0;
      for (const [lo, hi] of [[0.08, 0.46], [0.54, 0.94]]) {
        const from = G.add(a, G.mul(u, inset)), to = G.sub(b, G.mul(u, inset));
        slab(b3, from, to, thickness + 0.016, y0 + rise * lo, y0 + rise * hi, colour);
      }
    }
  }

  /* ---------- trim ---------- */
  const CASINGS = [['', 'Standard, with a small cap'], ['flat', 'Flat modern'], ['craftsman', 'Craftsman, deep header'], ['colonial', 'Colonial, stepped'], ['rosette', 'Corner blocks and plinths'], ['none', 'No trim, drywall edge']];
  /* The trim round one door or window: its design and how wide it is (2 1/2 in unless chosen). */
  const casingOf = (el) => ({ style: el.casing || '', w: el.casing === 'none' ? 0 : el.casingW >= 0.02 && el.casingW <= 0.2 ? el.casingW : 0.0635 });
  /* The casing laid on both faces of the wall round the opening from a to b, outside it, so the opening keeps its
     width. `head` is the top of the opening, `foot` where the legs start, `t` the wall's thickness. */
  function trimAround(b3, el, { a, b, u, n, foot, head, t, colour }) {
    const { style, w: cw } = casingOf(el);
    if (style === 'none') return;
    for (const way of [-1, 1]) {
      // a board on this face, from `from` to `to` metres beyond each end of the opening, standing `proud` of it
      const board = (p, q, proud, y0, y1) => {
        const off = G.mul(n, way * (t / 2 + proud / 2));
        slab(b3, G.add(p, off), G.add(q, off), proud, y0, y1, colour);
      };
      const at = (end, out) => (end ? G.add(b, G.mul(u, out)) : G.sub(a, G.mul(u, out)));
      const leg = (from, to, proud, top) => { for (const end of [0, 1]) board(at(end, end ? from : to), at(end, end ? to : from), proud, foot, top); };
      const across = (out, proud, y0, y1) => board(at(0, out), at(1, out), proud, y0, y1);
      if (style === 'colonial') {
        leg(0, cw * 0.62, 0.012, head + cw * 0.62); leg(cw * 0.62, cw, 0.028, head + cw);
        across(0, 0.012, head, head + cw * 0.62); across(cw * 0.62, 0.028, head + cw * 0.62, head + cw);
      } else if (style === 'craftsman') {
        leg(0, cw, 0.019, head);
        across(cw + 0.012, 0.03, head, head + 0.02);
        across(cw, 0.022, head + 0.02, head + 0.02 + cw * 1.5);
        across(cw + 0.03, 0.045, head + 0.02 + cw * 1.5, head + 0.05 + cw * 1.5);
      } else if (style === 'rosette') {
        leg(0, cw, 0.019, head);
        across(0, 0.019, head, head + cw);
        for (const end of [0, 1]) {
          board(at(end, end ? -0.006 : cw + 0.006), at(end, end ? cw + 0.006 : -0.006), 0.03, head - 0.006, head + cw + 0.006);
          if (foot < 0.01) board(at(end, end ? -0.004 : cw + 0.004), at(end, end ? cw + 0.004 : -0.004), 0.028, 0, 0.16);
        }
      } else {
        const proud = style === 'flat' ? 0.019 : 0.022;
        leg(0, cw, proud, head + cw);
        across(0, proud, head, head + cw);
        if (!style) across(cw + 0.02, proud + 0.014, head + cw, head + cw + 0.02);
      }
    }
  }
  /* How thick the wall holding an opening is, and which way indoors is (null when both or neither side is a room). */
  function hostOf(el, elements, usual) {
    const mid = G.mid(el.a, el.b), u = G.unit(G.sub(el.b, el.a)), n = { x: -u.y, y: u.x };
    let best = null;
    for (const wall of M.wallSegments(elements)) {
      const d = G.projectOnSegment(mid, wall.a, wall.b).distance;
      if (d < 0.25 && (!best || d < best.d)) best = { d, t: wall.t || usual };
    }
    const rooms = elements.filter((e) => e.type === 'room' && !e.zone).map((r) => M.ring(r));
    const [one, two] = [1, -1].map((k) => rooms.some((r) => G.pointInPolygon(G.add(mid, G.mul(n, k * 0.3)), r)));
    return { t: best ? best.t : usual, inward: one === two ? null : G.mul(n, one ? 1 : -1), u, mid };
  }
  /* A window is set toward the outside of its wall, which leaves the ledge indoors that blinds sit in. */
  const LINER = 0.019, GLASS = 0.035;
  const setBack = (t) => Math.max(0, t / 2 - 0.045);
  /* A blind fitted inside the nearest window: { el } as it then lies, or { why } it cannot. */
  function insideMount(curtain, elements, usual = W.DEFAULT, tall = 2.4) {
    const windows = elements.filter((e) => e.type === 'window' && e.style !== 'gablewall' && !Windows.shaped(e));
    const near = windows.map((w) => ({ w, d: G.dist(curtain.c, G.mid(w.a, w.b)) })).sort((p, q) => p.d - q.d)[0];
    if (!near || near.d > 0.8) return { why: 'Put the blind on or beside a window first.' };
    const host = hostOf(near.w, elements, usual), kind = Curtains.optionsOf(curtain).kind || 'drapes';
    const need = Curtains.DEPTH[kind];
    const inch = (v) => `${Math.round((v / 0.0254) * 10) / 10} in`;
    if (!need) return { why: 'Curtains and this kind of blind hang outside the window.' };
    if (!host.inward) return { why: 'This window is not in the wall of a room, so it has no inside.' };
    const ledge = host.t / 2 + setBack(host.t) - GLASS;
    if (ledge < need - 0.001) return { why: `The ledge inside this window is ${inch(ledge)} deep and this blind needs ${inch(need)}. Keep it outside, or make the wall thicker.` };
    const [low, high] = heights(near.w, tall), wide = G.dist(near.w.a, near.w.b) - 2 * LINER - 0.03;
    const c = G.add(host.mid, G.mul(host.inward, -setBack(host.t) + GLASS + ledge / 2));
    return { window: near.w, ledge, el: { ...curtain, c, w: wide, h: ledge, angle: Math.atan2(host.inward.y, host.inward.x) - Math.PI / 2,
      lift: low + 0.015, tall: high - low - LINER - 0.018, unit: { ...curtain.unit, curtain: { ...Curtains.optionsOf(curtain), mount: 'inside' } } } };
  }

  /* The leaf of a door or the pane of a window, standing in its opening. */
  function filling(b3, el, tall, host = { t: W.DEFAULT, inward: null }) {
    let d = G.sub(el.b, el.a), width = G.len(d);
    const u = G.unit(d), n = { x: -u.y, y: u.x };
    const [low, high] = heights(el, tall);
    const at = (t, k = 0) => G.add(G.add(el.a, G.mul(u, width * t)), G.mul(n, k));
    if (el.style === 'gablewall') { // floor-to-ceiling glass in slim black frames
      const post = (t, half) => slab(b3, at(Math.max(0, t - half / width)), at(Math.min(1, t + half / width)), 0.09, 0, high, C.frameblack);
      slab(b3, el.a, el.b, 0.025, 0, high, C.glass, { alpha: 0.28 });
      const panes = Math.max(2, Math.round(width / 1.05));
      for (let i = 0; i <= panes; i++) post(i / panes, i % panes ? 0.028 : 0.05);
      for (const [y, half] of [[0.04, 0.04], ...(high > 2.3 ? [[2.15, 0.028]] : []), [high - 0.04, 0.04]]) slab(b3, el.a, el.b, 0.085, y - half, y + half, C.frameblack);
      return;
    }
    // the lining around the opening: a jamb each side and a head, with a sill under a window
    const jamb = Math.min(0.07, width / 6);
    const frameColour = FRAMES[el.frame] || C.frame, doorColour = el.leafColour || (el.frame === 'wood' || !FRAMES[el.frame] ? C.door : FRAMES[el.frame]);
    const hardware = Doors.HARDWARE[el.hardware] || C.metal;
    if (el.style === 'arched' && width > 0.2) {
      archway(b3, el, at, n, width, arch(width, high), el.frame === 'plaster' ? null : frameColour);
    } else if (M.sizedDoor(el) && width > 0.2) {
      // a slim jamb lines the opening, and the casing is laid on the wall face round it, clear of the door
      const jamb = M.JAMB, deep = host.t + 0.004;
      for (const [a, b] of [[el.a, G.add(el.a, G.mul(u, jamb))], [G.sub(el.b, G.mul(u, jamb)), el.b]]) slab(b3, a, b, deep, low, high + 0.0254, frameColour);
      slab(b3, el.a, el.b, deep, high, high + 0.0254, frameColour);
      trimAround(b3, el, { a: el.a, b: el.b, u, n, foot: low, head: high + 0.0254, t: host.t, colour: frameColour });
    } else if (el.style !== 'garage' && width > 0.2 && !Windows.shaped(el)) {
      const deep = host.t + 0.004, window_ = el.type === 'window';
      // boards lining the opening right through the wall
      slab(b3, el.a, G.add(el.a, G.mul(u, LINER)), deep, low, high, frameColour);
      slab(b3, G.sub(el.b, G.mul(u, LINER)), el.b, deep, low, high, frameColour);
      slab(b3, el.a, el.b, deep, high - LINER, high, frameColour);
      trimAround(b3, el, { a: el.a, b: el.b, u, n, foot: low, head: high, t: host.t, colour: frameColour });
      if (window_) { // the stool under it, proud of the casing on both sides
        const out = casingOf(el).w + 0.015;
        slab(b3, G.sub(el.a, G.mul(u, out)), G.add(el.b, G.mul(u, out)), host.t + (casingOf(el).w ? 0.08 : 0.012), low - 0.025, low + 0.012, frameColour);
      }
    }
    if (el.type === 'window' && el.winTop === 'crown' && el.style !== 'gablewall') { // a frieze and a stepped cornice up to the ceiling
      const cw = casingOf(el).w, lift = cw - 0.065, more = host.t - 0.15;
      for (const [from, to, depth, out] of [[0.065, 0.13, 0.18, 0.04], [0.13, 0.155, 0.21, 0.055], [0.155, 0.18, 0.235, 0.07], [0.18, 0.2, 0.26, 0.085]]) {
        slab(b3, G.sub(el.a, G.mul(u, out + lift)), G.add(el.b, G.mul(u, out + lift)), depth + Math.max(0, more), high + from + lift, Math.min(tall, high + to + lift), frameColour);
      }
    }
    if (el.type === 'opening') return;
    if (el.type === 'window') { // the sash and glass stand back toward the outside, inside the lining
      const back = host.inward ? G.mul(host.inward, -setBack(host.t)) : { x: 0, y: 0 };
      const inset = Windows.shaped(el) ? { x: 0, y: 0 } : G.mul(u, LINER);
      el = { ...el, a: G.add(G.add(el.a, back), inset), b: G.sub(G.add(el.b, back), inset) };
      d = G.sub(el.b, el.a);
      width = G.len(d);
    }
    if (Windows.has(el)) { Windows.place(b3, el, el.a, el.b, low, high, FRAMES[el.frame] || C.frame); return; }
    if (el.type === 'window' && shapedWindow(b3, el, { low, high, width, u, n, at })) return;
    if (el.type === 'window') {
      const frame = FRAMES[el.frame] || C.frame, glazed = { double: 0.48, triple: 0.56 }[el.glaze] || 0.4;
      const panes = el.panes >= 1 ? Math.min(6, Math.round(el.panes)) : width > 0.9 ? 2 : 1;
      slab(b3, el.a, el.b, el.glaze === 'triple' ? 0.05 : el.glaze === 'double' ? 0.035 : 0.02, low, high, C.glass, { alpha: glazed });
      slab(b3, el.a, el.b, 0.07, low, low + 0.05, frame);
      slab(b3, el.a, el.b, 0.07, high - 0.05, high, frame);
      for (let i = 0; i <= panes; i++) {
        const t = i / panes, half = 0.02 / width;
        slab(b3, at(Math.max(0, t - half)), at(Math.min(1, t + half)), 0.07, low, high, frame);
      }
      // bars across the glass: one cross, or a grid of small panes
      const rows = el.bars === 'grid' ? 3 : el.bars === 'cross' ? 2 : 1, columns = el.bars === 'grid' ? 3 : 1;
      for (let r = 1; r < rows; r++) slab(b3, el.a, el.b, 0.05, low + ((high - low) * r) / rows - 0.012, low + ((high - low) * r) / rows + 0.012, frame);
      for (let p = 0; p < panes; p++) for (let c = 1; c < columns; c++) {
        const t = (p + c / columns) / panes, half = 0.012 / width;
        slab(b3, at(t - half), at(t + half), 0.05, low, high, frame);
      }
      return;
    }
    if (el.type === 'sliding') {
      const share = M.doorOpen(el) / 100, count = el.style === 'triple' ? 3 : 2, lap = 0.05 / width, each = (1 + (count - 1) * lap) / count;
      const offsets = count === 3 ? [-0.036, 0, 0.036] : [-0.025, 0.025];
      const face = el.leafColour || '#efede7', track = el.leaf === 'steelgrid' ? '#2f2e2c' : Doors.HARDWARE[el.hardware] || '#b9bbb8';
      if (el.leaf) { // the head track the panels hang from and the guide along the floor
        slab(b3, el.a, el.b, 0.11, high - 0.055, high, track);
        slab(b3, el.a, el.b, 0.1, 0, 0.012, track);
      }
      offsets.forEach((k, i) => {
        const x = i * (each - lap) * (1 - share);
        if (!el.leaf) { slab(b3, at(x, k), at(x + each, k), 0.03, 0, high, C.glass, { alpha: 0.45 }); return; }
        leaf(b3, at(x, k), at(x + each, k), 0.032, 0.014, high - 0.057, el, face);
        // a finger pull sunk near the outer edge, seen from both sides
        const pull = x + (i < count - 1 ? 0.045 / width : each - 0.045 / width);
        slab(b3, at(pull - 0.011 / width, k), at(pull + 0.011 / width, k), 0.042, 0.92, 1.12, Doors.HARDWARE[el.hardware] || '#4a4845');
      });
      return;
    }
    el = M.doorLeaf(el); // from here on, only the door itself: what was typed as its width
    d = G.sub(el.b, el.a); width = G.len(d);
    const side = el.side || 1, open = M.doorOpen(el), turned = (open * Math.PI) / 180, share = open / 100;
    // hinged at `hinge`, closed along the wall (`along` 1 or -1), swung to `side`
    const swung = (hinge, radius, along) => {
      const tip = G.add(hinge, G.add(G.mul(u, along * radius * Math.cos(turned)), G.mul(n, side * radius * Math.sin(turned))));
      leaf(b3, hinge, tip, 0.045, 0.01, high, el, doorColour);
      if (el.pull === 'bar' && radius > 0.4) { // the long pull of a front door
        const run = G.unit(G.sub(tip, hinge)), grip = G.sub(tip, G.mul(run, 0.11)), nx = { x: -run.y, y: run.x };
        for (const k of [-0.065, 0.065]) {
          const c = G.add(grip, G.mul(nx, k));
          slab(b3, G.sub(c, G.mul(run, 0.012)), G.add(c, G.mul(run, 0.012)), 0.024, 0.65, 1.55, hardware);
          for (const hy of [0.72, 1.46]) slab(b3, G.sub(c, G.mul(run, 0.008)), G.add(c, G.mul(run, 0.008)), Math.abs(k), hy, hy + 0.02, hardware);
        }
      } else if (radius > 0.4) { // a lever handle near the free edge, and two hinges
        const run = G.unit(G.sub(tip, hinge)), grip = G.sub(tip, G.mul(run, 0.07)), nx = { x: -run.y, y: run.x };
        slab(b3, G.sub(grip, G.mul(run, 0.07)), G.add(grip, G.mul(run, 0.07)), 0.085, 1.0, 1.03, hardware);
        slab(b3, G.sub(grip, G.mul(nx, 0.01)), G.add(grip, G.mul(nx, 0.01)), 0.075, 0.99, 1.04, hardware);
        for (const hy of [0.25, high - 0.25]) slab(b3, hinge, G.add(hinge, G.mul(run, 0.03)), 0.055, hy, hy + 0.1, hardware);
      }
    };
    if (el.style === 'double' || el.style === 'french') { swung(el.a, width / 2, 1); swung(el.b, width / 2, -1); return; }
    if (el.style === 'pocket') { leaf(b3, at(Math.min(share, 0.95)), at(1), 0.045, 0.01, high, el, doorColour); return; }
    if (el.style === 'barn') { // hung by two wheels from a rail along the wall
      leaf(b3, at(share, 0.16), at(1 + share, 0.16), 0.045, 0.01, high + 0.05, el, doorColour);
      const rail = Doors.HARDWARE[el.hardware] || C.black;
      slab(b3, at(-0.05, 0.19), at(2.02, 0.19), 0.012, high + 0.13, high + 0.17, rail);
      for (const t of [share + 0.16, share + 0.84]) {
        slab(b3, at(t - 0.018 / width, 0.19), at(t + 0.018 / width, 0.19), 0.02, high - 0.08, high + 0.15, rail);
        slab(b3, at(t - 0.05 / width, 0.19), at(t + 0.05 / width, 0.19), 0.03, high + 0.14, high + 0.23, rail);
      }
      return;
    }
    if (el.style === 'garage') { // four hinged sections of raised panels, windows along the top one
      const colour = FRAMES[el.frame] || C.frame, rows = 4, each = high / rows, count = Math.max(2, Math.round(width / 0.62));
      for (let r = 0; r < rows; r++) {
        const z = r * each;
        if (r < rows - 1) slab(b3, el.a, el.b, 0.05, z + 0.004, z + each - 0.004, colour);
        else { // the top section is a frame round its panes
          slab(b3, el.a, el.b, 0.05, z + 0.004, z + 0.1, colour);
          slab(b3, el.a, el.b, 0.05, high - 0.1, high, colour);
          for (let i = 0; i <= count; i++) slab(b3, at(Math.max(0, i / count - 0.05 / width)), at(Math.min(1, i / count + 0.05 / width)), 0.05, z + 0.1, high - 0.1, colour);
          slab(b3, el.a, el.b, 0.012, z + 0.1, high - 0.1, C.glass, { alpha: 0.5 });
          continue;
        }
        for (let i = 0; i < count; i++) slab(b3, at(i / count + 0.06 / width), at((i + 1) / count - 0.06 / width), 0.068, z + 0.09, z + each - 0.09, colour);
      }
      slab(b3, at(0.5 - 0.08 / width), at(0.5 + 0.08 / width), 0.11, each * 0.9, each * 0.96, C.black); // the handle
      return;
    }
    if (el.style === 'bifold') {
      const fold = share * 1.45, reach = 0.25 * Math.cos(fold), deep = width * 0.25 * Math.sin(fold) * side;
      for (const [x, y] of [[el.a, at(reach, deep)], [at(reach, deep), at(2 * reach)], [el.b, at(1 - reach, deep)], [at(1 - reach, deep), at(1 - 2 * reach)]]) {
        leaf(b3, x, y, 0.035, 0.01, high, el, doorColour);
      }
      return;
    }
    if (el.style === 'accordion') {
      const long = 1 - share * 0.8, fold = Math.min(0.2, width / 8) * (1 + share) * side;
      for (let i = 0; i < 8; i++) slab(b3, at((i / 8) * long, i % 2 ? fold : 0), at(((i + 1) / 8) * long, i % 2 ? 0 : fold), 0.025, 0.01, high, C.door);
      return;
    }
    if (el.style === 'revolving') { // a drum of framed glass, four framed wings on a post, a canopy over it
      const mid = at(0.5), R = width / 2, spot = (turn, r) => G.add(mid, G.mul(G.rotate(u, turn), r));
      const metal = '#6f6252', glazed = (a, b, y0, y1) => slab(b3, a, b, 0.012, y0, y1, C.glass, { alpha: 0.28 });
      const post = (p, r, y0, y1, colour = metal) => b3.prism(Array.from({ length: 10 }, (_, i) => G.add(p, { x: Math.cos((i / 10) * Math.PI * 2) * r, y: Math.sin((i / 10) * Math.PI * 2) * r })), y0, y1, colour);
      for (const side of [0, Math.PI]) {
        for (let i = 0; i < 10; i++) { // the curved side walls
          const a = side - 0.82 + (i * 1.64) / 10, c = side - 0.82 + ((i + 1) * 1.64) / 10;
          glazed(spot(a, R), spot(c, R), 0.14, high - 0.07);
          for (const [y0, y1] of [[0, 0.14], [high - 0.07, high]]) slab(b3, spot(a, R), spot(c, R), 0.045, y0, y1, metal);
        }
        for (const t of [-0.82, 0, 0.82]) post(spot(side + t, R), 0.028, 0, high);
      }
      for (let i = 0; i < 4; i++) { // each wing: stiles, deep bottom rail, top rail, glass and a push bar
        const turn = Math.PI / 4 + (i * Math.PI) / 2, from = spot(turn, 0.05), to = spot(turn, R - 0.06);
        glazed(from, to, 0.2, high - 0.13);
        slab(b3, from, to, 0.04, 0.035, 0.2, metal);
        slab(b3, from, to, 0.04, high - 0.13, high - 0.04, metal);
        for (const r of [0.07, R - 0.075]) post(spot(turn, r), 0.022, 0.035, high - 0.04);
        const face = G.mul(G.rotate(u, turn + Math.PI / 2), 0.05), h0 = G.add(spot(turn, R * 0.28), face), h1 = G.add(spot(turn, R * 0.82), face);
        slab(b3, h0, h1, 0.028, 1.0, 1.035, C.metal);
        for (const h of [h0, h1]) slab(b3, h, G.sub(h, face), 0.022, 1.005, 1.03, C.metal);
      }
      post(mid, 0.055, 0, high);
      const disc = (r, y0, y1, colour) => b3.prism(Array.from({ length: 36 }, (_, i) => spot((i / 36) * Math.PI * 2, r)), y0, y1, colour);
      disc(R + 0.06, high, high + 0.04, metal);
      disc(R + 0.03, high + 0.04, high + 0.2, '#efebe2');
      disc(R + 0.075, high + 0.2, high + 0.245, metal);
      disc(R * 0.96, 0, 0.012, '#5c564e'); // the mat it turns over
      return;
    }
    if (el.style === 'pivot') {
      const hinge = at(0.25);
      swung(hinge, width * 0.75, 1);
      leaf(b3, hinge, G.add(hinge, G.mul({ x: u.x * Math.cos(turned) + n.x * side * Math.sin(turned),
        y: u.y * Math.cos(turned) + n.y * side * Math.sin(turned) }, -width * 0.25)), 0.045, 0.01, high, el, doorColour);
      return;
    }
    if (el.sidelights > 0 && width > 1.1) { // glass beside the leaf, in the same frame
      const each = Math.min(0.36, (width - 0.8) / el.sidelights), left = el.sidelights > 1 ? each : 0;
      const spans = [...(left ? [[0, left]] : []), [width - each, width]];
      for (const [x0, x1] of spans) {
        const a = at(x0 / width), b = at(x1 / width), post = 0.04 / width;
        for (const t of [x0 / width, x1 / width - post]) slab(b3, at(t), at(t + post), 0.09, 0, high, frameColour);
        slab(b3, a, b, 0.09, 0, 0.28, frameColour); slab(b3, a, b, 0.09, high - 0.05, high, frameColour);
        slab(b3, a, b, 0.012, 0.28, high - 0.05, C.glass, { alpha: 0.4 });
      }
      swung(at(left / width), width - left - each, 1);
      return;
    }
    swung(el.a, width, 1);
  }

  /* Windows that are not one flat pane: bay, bow, louvre, glass block, awning and double-hung. */
  function shapedWindow(b3, el, { low, high, width, u, n, at }) {
    const style = el.style, frame = FRAMES[el.frame] || C.frame;
    const glass = (a, b, y0, y1) => slab(b3, a, b, 0.018, y0, y1, C.glass, { alpha: 0.4 });
    /* one framed light standing between two plan points */
    const light = (a, b, y0, y1, t = 0.05) => {
      const run = G.unit(G.sub(b, a)), side = 0.035;
      if (G.dist(a, b) < 0.09) return;
      slab(b3, a, G.add(a, G.mul(run, side)), t, y0, y1, frame);
      slab(b3, G.sub(b, G.mul(run, side)), b, t, y0, y1, frame);
      slab(b3, a, b, t, y0, y0 + 0.045, frame);
      slab(b3, a, b, t, y1 - 0.045, y1, frame);
      glass(a, b, y0 + 0.045, y1 - 0.045);
    };
    if (style === 'bay' || style === 'bow') { // lights standing out from the wall, on a seat board and under a little roof
      const depth = (style === 'bay' ? Math.min(0.55, width * 0.3) : Math.min(0.5, width * 0.22)) * -(el.side || -1); // Flip side turns it round
      const points = style === 'bay' ? [at(0), at(0.22, depth), at(0.78, depth), at(1)]
        : Array.from({ length: 6 }, (_, i) => at(i / 5, depth * Math.sin((Math.PI * i) / 5)));
      const outline = points.map((p, i) => (i && i < points.length - 1 ? G.add(p, G.mul(n, 0.06 * -(el.side || -1))) : p));
      b3.prism(outline, Math.max(0, low - 0.07), low, frame);
      b3.prism(outline, high, high + 0.09, frame);
      for (let i = 0; i + 1 < points.length; i++) light(points[i], points[i + 1], low, high);
      return true;
    }
    if (style === 'louvre') { // glass slats tipped open
      light(el.a, el.b, low, high, 0.09);
      const count = Math.max(3, Math.round((high - low - 0.1) / 0.13)), gap = (high - low - 0.09) / count;
      for (let i = 0; i < count; i++) {
        const z = low + 0.045 + gap * i;
        b3.beam({ ...at(0.5, -0.05), lo: z + gap * 0.62, hi: z + gap * 0.66 }, { ...at(0.5, 0.05), lo: z + gap * 0.12, hi: z + gap * 0.16 }, width - 0.09, C.glass, { alpha: 0.55 });
      }
      return true;
    }
    if (style === 'block') { // a wall of glass bricks
      const columns = Math.max(2, Math.round(width / 0.2)), rows = Math.max(2, Math.round((high - low) / 0.2));
      for (let r = 0; r < rows; r++) for (let i = 0; i < columns; i++) {
        slab(b3, at(i / columns + 0.006 / width), at((i + 1) / columns - 0.006 / width), 0.08, low + ((high - low) * r) / rows + 0.006, low + ((high - low) * (r + 1)) / rows - 0.006, C.glass, { alpha: 0.6 });
      }
      for (let i = 0; i <= columns; i++) slab(b3, at(Math.max(0, i / columns - 0.006 / width)), at(Math.min(1, i / columns + 0.006 / width)), 0.06, low, high, frame);
      for (let r = 0; r <= rows; r++) { const z = low + ((high - low) * r) / rows; slab(b3, el.a, el.b, 0.06, Math.max(low, z - 0.006), Math.min(high, z + 0.006), frame); }
      return true;
    }
    if (style === 'awning') { // hinged along the top and pushed out at the bottom
      light(el.a, el.b, low, high, 0.08);
      const out = Math.min(0.3, (high - low) * 0.3) * -(el.side || -1), wide = width - 0.12;
      const sash = (t, w, colour, thick, options) => b3.beam({ ...at(t, 0), lo: high - 0.08, hi: high - 0.08 + thick }, { ...at(t, out), lo: low + 0.16, hi: low + 0.16 + thick }, w, colour, options);
      sash(0.5, wide - 0.08, C.glass, 0.015, { alpha: 0.45 });
      for (const t of [0.06 / width + 0.02 / width, 1 - 0.08 / width]) sash(t, 0.045, frame, 0.04);
      slab(b3, at(0.06 / width, out), at(1 - 0.06 / width, out), 0.045, low + 0.12, low + 0.18, frame);
      return true;
    }
    if (style === 'hung') { // two sashes, one in front of the other, with a meeting rail
      const mid = (low + high) / 2;
      light(G.add(el.a, G.mul(n, -0.028)), G.add(el.b, G.mul(n, -0.028)), mid - 0.025, high, 0.04);
      light(G.add(el.a, G.mul(n, 0.022)), G.add(el.b, G.mul(n, 0.022)), low, mid + 0.025, 0.04);
      slab(b3, at(0.5 - 0.05 / width, 0.05), at(0.5 + 0.05 / width, 0.05), 0.02, mid - 0.01, mid + 0.015, C.metal);
      return true;
    }
    return false;
  }

  /* ---------- furniture and other things ---------- */

  const GROUNDS = { lawn: C.lawn, deck: C.deck, porch: C.deck, balcony: C.deck, gardensteps: C.paving, paving: C.paving, pavers: C.paving, gravel: C.paving, driveway: C.grey, parking: C.grey };
  // surfaces with a texture of their own
  const SURFACES = { concreteslab: ['#bdbab3', 'slab'], asphalt: ['#63656a', 'asphalt'], mulch: ['#6d4f3b', 'dirt'], soil: ['#7d604a', 'dirt'], turf: ['#6f9d50', 'grass'] };
  const POOLS = /pool$/;
  const FLAT = ['north', 'arrow', 'turning', 'section', 'elevmark', 'drain', 'levelpoint', 'terrace'];
  const OVERHEAD = ['ceilingfan', 'ceilinglight', 'recessed', 'pendant', 'chandelier', 'track', 'tube', 'panellight', 'skylight', 'hatch', 'smoke', 'codetector', 'accesspoint', 'beam', 'exit'];
  /* Usual heights in metres for things drawn by style. */
  const TALL = {
    bookshelf: 1.9, cabinet: 1.8, closetshelf: 2, dresser: 0.85, sideboard: 0.6, nightstand: 0.55, vanity: 0.75,
    wallcab: 0.7, cornercab: 0.9, basecab: 0.9, ucounter: 0.9, barcounter: 1.1, bar: 1.05, stool: 0.7,
    lockers: 1.8, filing: 1.3, server: 2, copier: 1.1, reception: 1.1, frenchfridge: 1.8, freezer: 0.9,
    washer: 0.98, dryer: 0.98, washstack: 1.93, washertop: 1.1, dryertop: 1.1, washtower: 1.9, washcentre: 1.92, washpair: 0.98, washpedestal: 1.34, dishwasher: 0.85, range: 0.92, walloven: 2, winerack: 1.2,
    piano: 1.2, grand: 1, fireplace: 1.1, cornerfire: 1.1, woodstove: 0.8, radiator: 0.6, furnace: 1.6, heater: 1.5,
    shed: 2.3, greenhouse: 2.2, playhouse: 1.6, gazebo: 0.15, pergola: 0.1, fence: 1.4, retainwall: 0.9, retainbed: 0.9, gate: 1.4, railing: 1,
    hedge: 1, car: 1.4, pickup: 1.8, golfcart: 1.7, boat: 1, screen: 1.4, walltv: 0.8, divider: 1.7,
    grill: 1, outdoorkitchen: 0.95, pizzaoven: 1.4, vending: 1.9, atm: 1.5, gondola: 1.5, palletrack: 2.2,
    aquarium: 1.2, coatrack: 1.7, mirror: 1.7, dryrack: 1, ironing: 0.9, workbench: 0.9, checkout: 0.95,
    hottub: 0.9, sauna: 2.1, ladder: 2, chimney: 2.6, steelcolumn: 2.6,
  };
  const TABLES = ['side', 'console', 'nesting', 'roundset', 'ovaltable', 'drafting', 'conference', 'cart', 'kidstable', 'picnic',
    'bistro', 'standdesk', 'ldesk', 'execdesk', 'builtindesk', 'changing', 'patioset', 'poker', 'pingpong', 'airhockey', 'foosball', 'pool', 'umbrellatable'];
  const SEATS = ['usofa', 'curvedsofa', 'sofabed', 'recliner', 'chaise', 'swivel', 'rocker', 'patiosofa', 'booth'];
  const BEDS = ['fourposter', 'roundbed', 'daybed', 'toddler', 'crib', 'hospitalbed', 'murphy', 'trundle'];
  const TREES = ['tree', 'leafytree', 'baretree', 'flowertree', 'fruittree', 'willow', 'pine', 'palm', 'treegroup'];
  const BUSHES = ['shrub', 'boxwood', 'flowershrub', 'grasses', 'flowerbed', 'planter', 'veggiebed'];

  const listsOf = (b3) => [b3.solid, b3.clear, b3.lines, b3.clearLines, b3.trimLines];
  /* The lowest and highest points of the faces added since `from`. */
  function extent(lists, from) {
    let foot = Infinity, top = -Infinity;
    for (const i of [0, 1]) for (let n = from[i] + 1; n < lists[i].length; n += 10) { foot = Math.min(foot, lists[i].data[n]); top = Math.max(top, lists[i].data[n]); }
    return { foot, top };
  }
  const BUILT_HIGH = ['bunk', 'highsleeper', 'widebunk', 'towerbunk'];
  const OWNTALL = ['kunit', 'wallcab', 'glasscab', 'kcorner', 'kpantry', 'pantry', 'ktower'];
  const lampsLib = () => (typeof module !== 'undefined' && module.exports ? require('./lamps.js') : root.Lamps);
  const HUNG = ['ceilinglight', 'pendant', 'chandelier', 'track', 'tube', 'panellight', 'ceilingfan', 'brasspendant', 'fmcage'];
  /* Stretch what was added since `from`, from its own foot, until its top is at `target`. */
  function stretchTo(lists, from, target) {
    const { foot, top } = extent(lists, from);
    if (!(top - foot > 0.004) || !(target - foot > 0.004) || Math.abs(top - target) < 0.004) return;
    const k = (target - foot) / (top - foot);
    lists.forEach((list, i) => { for (let n = from[i] + 1; n < list.length; n += 10) if (list.data[n] >= foot) list.data[n] = foot + (list.data[n] - foot) * k; });
  }

  /* One piece, at the height it was given. Many shapes are drawn to a fixed height, so one that takes no notice of a
     typed height (or of "up to the ceiling") is stretched to it. A shape that does answer to it is left as drawn. */
  function sized(b3, el, ceiling) {
    const lists = listsOf(b3), from = lists.map((v) => v.length), plates = b3.plates;
    fitHeight(b3, el, ceiling);
    // a fitting hung from the ceiling never passes through it: drawn taller than the drop it has, it is drawn up
    // into that drop, its foot staying where it was hung
    if (el.lift > 0 && el.lift < ceiling && (b3.plates > plates || HUNG.includes(el.style)) && extent(lists, from).top > ceiling + 0.004) stretchTo(lists, from, ceiling);
  }
  function fitHeight(b3, el, ceiling) {
    const lists = listsOf(b3), from = lists.map((v) => v.length);
    const outer = [b3.areas, b3.paint, b3.role];
    [b3.areas, b3.paint, b3.role] = [b3.collect || (el.parts ? [] : null), el.parts || null, ''];
    thing(b3, el, ceiling);
    [b3.areas, b3.paint, b3.role] = outer;
    if (el.cab === 'stacked' && /^(mud|closedlockers|shoewall|shoecupboard|broomcab)/.test(el.style || '')) return; // its top cupboard already reaches up
    if (el.reach) { stretchTo(lists, from, ceiling); return; }
    // the bunks drawn in place of a model are built to their own heights, so the plan's height is applied to them
    if (el.tall > 0 && BUILT_HIGH.includes(R.own(el))) { stretchTo(lists, from, (el.lift > 0 ? el.lift : 0) + el.tall); return; }
    if (el.style === 'kshelf') return; // its height is the span of the boards; what stands on them rises above that
    if (String(el.style || '').startsWith('splash')) return; // a backsplash works out its own height
    // cupboards keep the height of their body, with the moulding above it, so neighbours of one height line up;
    // one finished to the ceiling must not be squashed back down to that height
    if (OWNTALL.includes(el.style) && (!el.sized || el.cab === 'ceiling' || el.cab === 'stacked')) return;
    if (['kfridge', 'fridgesurround'].includes(el.style) && (el.cab === 'ceiling' || el.cab === 'stacked')) return; // already drawn up to the ceiling
    if (!(el.tall > 0) || el.model || (root.Stairs && root.Stairs.is(el))) return;
    const mine = extent(lists, from), base = el.lift > 0 ? el.lift : 0;
    const target = (mine.foot > base + 0.02 ? mine.foot : base) + el.tall;
    if (!Number.isFinite(mine.top) || Math.abs(mine.top - target) < 0.02) return;
    // a height typed by hand is the piece's whole height, even where the shape only partly follows it
    if (el.sized && !(mine.foot > base + 0.02)) { stretchTo(lists, from, target); return; }
    const probe = builder(), bare = listsOf(probe), plain = { ...el };
    delete plain.tall;
    thing(probe, plain, ceiling);
    if (Math.abs(extent(bare, bare.map(() => 0)).top - mine.top) < 0.005) stretchTo(lists, from, target);
  }

  function thing(b3, el, tall) {
    const style = el.style || '', w = el.w, h = el.h;
    if (!(w > 0 && h > 0) || FLAT.includes(style)) return;
    const Lamps = lampsLib(), platesBefore = Lamps.count(); // loaded after this file in the page
    Lamps.setCanopy(el);
    b3.stain = stainOf(el);
    const drawn = R.own(el);
    if (drawn) { thing(b3, { ...el, type: 'furniture', style: drawn }, tall); return; }
    const flip = el.flip ? -1 : 1, cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
    const at = (x, y) => ({ x: el.c.x + x * flip * cos - y * sin, y: el.c.y + x * flip * sin + y * cos });
    const base = el.lift > 0 ? el.lift : 0;
    const colour = (usual) => (/^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : usual);
    // a box in the item's own axes, from its top left
    // inside group(id, draw) a piece can be left out, recoloured or given another material
    let piece = null;
    const group = (id, draw) => { const before = piece; piece = id; try { draw(); } finally { piece = before; } };
    // cabinets painted or stained another colour: it replaces the oak and nothing else
    const stain = /^#[0-9a-f]{6}$/i.test(el.cabColour) ? el.cabColour : '';
    const dressed = (c, o) => {
      if (stain && c === C.wood) return [stain, o];
      if (!piece) return [St.is(el) ? c : colour(c), o];
      const mine = P.colour(el, piece) || (St.is(el) && piece !== 'treads' ? c : colour(c)), mat = P.get(el, piece).mat;
      return [mine, mat ? { ...o, mat } : o];
    };
    const solid = (x, y, bw, bh, y0, y1, c, o) => {
      if (piece && !P.on(el, piece)) return;
      const [col, opt] = dressed(c, o);
      return b3.prism([at(x, y), at(x + bw, y), at(x + bw, y + bh), at(x, y + bh)], base + y0, base + y1, col, opt);
    };
    // cabinet wood the size of a body is a cupboard: opened, it is a case with shelves in it
    const box = (x, y, bw, bh, y0, y1, c, o) => {
      if (!o && c === (stain || C.wood) && D.hollow((a, b, p, q, lo, hi, col, opt) => solid(a, b, p - a, q - b, lo, hi, col, opt), (...args) => round(...args), x, y, x + bw, y + bh, y0, y1, c)) return undefined;
      return solid(x, y, bw, bh, y0, y1, c, o);
    };
    const round = (x, y, rx, ry, y0, y1, c, o) => {
      if (piece && !P.on(el, piece)) return;
      const [col, opt] = dressed(c, o);
      return b3.prism(Array.from({ length: 20 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2;
        return at(x + Math.cos(a) * rx, y + Math.sin(a) * ry);
      }), base + y0, base + y1, col, opt);
    };
    const whole = (y0, y1, c, o) => (el.round ? round(0, 0, w / 2, h / 2, y0, y1, c, o) : box(-w / 2, -h / 2, w, h, y0, y1, c, o));
    const legs = (top, c) => {
      const t = Math.min(0.06, w / 8, h / 8);
      for (const x of [-w / 2 + t, w / 2 - 2 * t]) for (const y of [-h / 2 + t, h / 2 - 2 * t]) box(x, y, t, t, 0, top, c);
    };
    const high = (usual) => (el.tall > 0 ? el.tall : usual);
    const long = w >= h; // which way a sofa or stair runs
    if (style === 'model') {
      const raw = root.Models && root.Models.get(el.model), model = raw && root.Models.dressed ? root.Models.dressed(raw, el.parts) : raw;
      if (!model) return box(-w / 2, -h / 2, w, h, 0, high(0.5), C.grey);
      const sx = w / model.dims.w, sz = h / model.dims.d, sy = el.tall > 0 ? el.tall / model.dims.h : Math.sqrt(sx * sz);
      if (base > 0 && /pendant|chandelier/i.test(el.item || '')) { // fixed to the ceiling by a plate at each cord, not hanging from nothing
        const top = model.dims.h * sy, ends = [], slack = /set of/i.test(el.item) ? 0.3 : 0.02; // cords of a set need not be one length
        const verts = b3.verts(model); // looked at only, to find where its cords end
        for (let i = 0; i < verts.length; i += 3) {
          const x = verts[i], y = verts[i + 1], z = verts[i + 2];
          if (y * sy > top - slack) {
            const q = at(x * sx, z * sz), near = ends.find((e) => Math.hypot(e.x - q.x, e.y - q.y) < 0.14);
            if (!near) ends.push({ x: q.x, y: q.y, wide: 0, hi: y * sy });
            else { near.wide = Math.max(near.wide, Math.hypot(near.x - q.x, near.y - q.y)); near.hi = Math.max(near.hi, y * sy); }
          }
        }
        const ceiling = Math.max(tall - base, top), own = [];
        for (const e of ends.slice(0, 8)) {
          if (e.wide > 0.035) { own.push(e); continue; } // it has a plate of its own: that goes up to the ceiling
          const world = (x, y, z) => [e.x + x, base + z, e.y + y];
          Lamps.fixing({ b3, world, normal: (x, y, z) => [x, z, y] }, 0, 0, e.hi, ceiling, '#c2a46a');
        }
        // one proper cover plate on the ceiling over each cord, or one wide one over cords that hang close together
        const groups = [];
        for (const e of own) {
          const near = groups.find((g) => g.some((o) => Math.hypot(o.x - e.x, o.y - e.y) < 0.3));
          if (near) near.push(e); else groups.push([e]);
        }
        for (const g of groups) {
          const cx = g.reduce((t, e) => t + e.x, 0) / g.length, cy = g.reduce((t, e) => t + e.y, 0) / g.length;
          const world = (x, y, z) => [cx + x, base + z, cy + y];
          Lamps.cover({ b3, world, normal: (x, y, z) => [x, z, y] }, ceiling, /black/i.test(el.item) ? '#2b2a29' : '#c2a46a', Math.max(0.075, ...g.map((e) => Math.hypot(e.x - cx, e.y - cy) + 0.05)));
        }
        b3.plates += Lamps.count() - platesBefore;
        // lifting only the top of the cord or rod draws it out to reach, and the fitting stays at the height it was hung
        return b3.mesh(model, (x, y, z) => { const q = at(x * sx, z * sz); return [q.x, base + y * sy, q.y]; }, (x, up, y) => {
          const e = own.find((o) => up - base > o.hi - (/cones/i.test(el.item) ? 0.17 : 0.06) && Math.hypot(o.x - x, o.y - y) < 0.16);
          return e ? ceiling - e.hi : 0;
        });
      }
      return b3.mesh(model, (x, y, z) => { const q = at(x * sx, z * sz); return [q.x, base + y * sy, q.y]; });
    }

    {
      const kind = style || el.type, usual = high(TALL[kind] || 0.6);
      D.setFronts(el.front);
      D.setHardware(el, base);
      D.setOpening(b3, Number.isFinite(el.open) ? M.doorOpen(el) / 100 : 0); // untouched pieces draw as they were made
      const k = { style: kind, el, w, h, box, round, C: stain ? { ...C, wood: stain } : C, high, top: usual, at, b3, base, tall, group };
      const drawn = R.detail(k) || F.detail(k) || D.detail(k), has = D.used();
      b3.plates += Lamps.count() - platesBefore;
      if (has.handles) b3.handles++;
      // an appliance, a lidded box or a seat has wooden faces but no shelves anyone would move
      if (has.shelves && !NO_SHELVES.includes(style) && !['dishwasher', 'dish'].includes((el.unit || {}).type)) b3.shelves = has.shelves;
      if (drawn) {
        if (['chimneyhood', 'flathood'].includes(style)) { // steel: the liner flush underneath, buttons on the front edge
          const z = base > 0 ? 0 : 1.6;
          Kitchen.insert((x0, y0, x1, y1, lo, hi, c, o) => box(x0, y0, x1 - x0, y1 - y0, lo, hi, c, o), round, -w / 2 + 0.025, -h / 2 + 0.025, w / 2 - 0.025, h / 2 - 0.004, z, z + 0.014);
        }
        return;
      }
    }
    if (M.isGround(el)) {
      const rug = style.endsWith('rug') || style === 'yogamat';
      const lift = rug ? 0.02 : 0.012;
      if (style === 'roundrug') return round(0, 0, w / 2, h / 2, 0, lift, C.rug);
      const [surface, mat] = SURFACES[style] || [];
      return box(-w / 2, -h / 2, w, h, 0, lift, surface || (rug ? C.rug : GROUNDS[style] || C.paving), surface ? { mat } : undefined);
    }
    // a light fitted to the ceiling: a shallow white bowl on a metal plate, seen from below when walking through
    if (style === 'ceilinglight') { round(0, 0, w * 0.4, h * 0.4, 0, 0.06, C.white); round(0, 0, w / 2, h / 2, 0.06, 0.08, C.metal); return; }
    if (OVERHEAD.includes(style)) { // the things fixed up at the ceiling that nothing above has drawn
      const up = (deep) => (base > 0 ? 0 : tall - deep), rx = w / 2, ry = h / 2;
      if (style === 'ceilingfan') {
        const z = up(0.3);
        round(0, 0, 0.07, 0.07, z + 0.26, z + 0.3, C.metal); round(0, 0, 0.018, 0.018, z + 0.1, z + 0.26, C.metal);
        round(0, 0, 0.12, 0.12, z, z + 0.1, C.metal); round(0, 0, 0.08, 0.08, z - 0.04, z, C.white);
        box(-rx, -0.065, rx - 0.11, 0.13, z + 0.04, z + 0.058, C.darkwood); box(0.11, -0.065, rx - 0.11, 0.13, z + 0.04, z + 0.058, C.darkwood);
        box(-0.065, -ry, 0.13, ry - 0.11, z + 0.04, z + 0.058, C.darkwood); box(-0.065, 0.11, 0.13, ry - 0.11, z + 0.04, z + 0.058, C.darkwood);
      } else if (style === 'skylight') {
        const z = up(0.1);
        for (const [x, y, bw, bd] of [[-rx, -ry, w, 0.07], [-rx, ry - 0.07, w, 0.07], [-rx, -ry + 0.07, 0.07, h - 0.14], [rx - 0.07, -ry + 0.07, 0.07, h - 0.14]]) box(x, y, bw, bd, z, z + 0.1, C.white);
        box(-rx + 0.07, -ry + 0.07, w - 0.14, h - 0.14, z + 0.08, z + 0.09, C.glass, { alpha: 0.35 });
      } else if (style === 'hatch') {
        const z = up(0.04);
        box(-rx, -ry, w, h, z + 0.02, z + 0.04, C.white); box(-rx + 0.06, -ry + 0.06, w - 0.12, h - 0.12, z, z + 0.02, C.white);
        box(-0.03, ry - 0.12, 0.06, 0.03, z - 0.01, z, C.metal);
      } else if (style === 'beam') box(-rx, -ry, w, h, up(0.24), up(0.24) + 0.24, C.wood);
      else if (style === 'accesspoint') { // a flat white puck on the ceiling with a ring of light
        const z = up(0.04), r = Math.min(0.1, rx, ry);
        round(0, 0, r, r, z + 0.02, z + 0.04, C.white); round(0, 0, r * 0.92, r * 0.92, z + 0.004, z + 0.02, C.white); round(0, 0, r * 0.34, r * 0.34, z, z + 0.004, '#8fb8d6');
      } else if (style === 'smoke' || style === 'codetector') {
        const z = up(0.05), r = Math.min(0.08, rx, ry);
        round(0, 0, r, r, z + 0.025, z + 0.05, C.white); round(0, 0, r * 0.75, r * 0.75, z, z + 0.025, C.white); round(r * 0.35, 0, 0.008, 0.008, z - 0.004, z, style === 'smoke' ? '#c9473a' : C.leaf);
      } else if (style === 'exit') { // a lit green box on the wall, with a white bar for its lettering
        const z = base > 0 ? 0 : 2.3; // a lifted piece is raised afterwards
        box(-rx, -ry, w, 0.05, z, z + 0.2, '#2f8a57'); box(-rx + 0.07, -ry + 0.05, w - 0.14, 0.004, z + 0.065, z + 0.135, C.white);
      } else if (style === 'recessed') {
        const z = up(0.02), r = Math.min(0.09, rx, ry);
        round(0, 0, r, r, z, z + 0.02, C.metal); round(0, 0, r * 0.7, r * 0.7, z - 0.006, z, C.pillow);
      } else if (style === 'track') {
        const z = up(0.04), n = Math.max(2, Math.round(w / 0.4));
        box(-rx, -0.02, w, 0.04, z, z + 0.04, C.black);
        for (let i = 0; i < n; i++) { const x = -rx + (w * (i + 0.5)) / n; round(x, 0, 0.012, 0.012, z - 0.05, z, C.black); round(x, 0.02, 0.045, 0.045, z - 0.13, z - 0.05, C.black); round(x, 0.02, 0.032, 0.032, z - 0.136, z - 0.13, C.pillow); }
      } else if (style === 'tube' || style === 'panellight') {
        const z = up(0.06);
        box(-rx, -ry, w, h, z + 0.02, z + 0.06, C.white); box(-rx + 0.02, -ry + 0.02, w - 0.04, h - 0.04, z, z + 0.02, C.pillow);
      }
      return;
    }
    if (POOLS.test(style) || style === 'pond') {
      const o = { alpha: 0.75 };
      if (['roundpool', 'ovalpool', 'kidneypool', 'freepool', 'plungepool', 'pond', 'spapool'].includes(style) && el.round !== false) return round(0, 0, w / 2, h / 2, 0, 0.04, C.water, o);
      if (style !== 'pool') return box(-w / 2, -h / 2, w, h, 0, 0.04, C.water, o);
    }
    if (el.type === 'bed' || BEDS.includes(style)) {
      const lengthways = w > h, bw = lengthways ? h : w, bh = lengthways ? w : h;
      const part = (x, y, pw, ph, y0, y1, c) => (lengthways ? box(-y - ph, x, ph, pw, y0, y1, c) : box(x, y, pw, ph, y0, y1, c));
      if (style === 'roundbed') {
        const rx = w / 2, ry = h / 2;
        round(0, 0, rx * 0.92, ry * 0.92, 0, 0.12, C.darkwood);
        round(0, 0, rx, ry, 0.12, 0.3, C.fabric);
        round(0, 0, rx * 0.95, ry * 0.95, 0.3, 0.5, C.white);
        round(0, ry * 0.16, rx * 0.8, ry * 0.74, 0.5, 0.53, C.pillow);
        for (let i = 0; i < 9; i++) { // the curved headboard
          const q = Math.PI * (1.2 + 0.6 * (i / 8));
          box(Math.cos(q) * rx * 0.93 - rx * 0.11, Math.sin(q) * ry * 0.93 - 0.04, rx * 0.22, 0.09, 0.2, high(0.95), C.fabric);
        }
        for (const x of [-rx * 0.34, rx * 0.34]) box(x - rx * 0.26, -ry * 0.7, rx * 0.52, ry * 0.24, 0.5, 0.64, C.pillow);
        return;
      }
      for (const x of [-bw / 2, bw / 2 - 0.06]) for (const y of [-bh / 2, bh / 2 - 0.06]) part(x, y, 0.06, 0.06, 0, 0.2, C.darkwood); // legs
      part(-bw / 2, -bh / 2, bw, bh, 0.2, 0.3, C.darkwood); // the frame
      part(-bw / 2 + 0.03, -bh / 2 + 0.06, bw - 0.06, bh - 0.09, 0.3, 0.5, C.white); // the mattress
      part(-bw / 2, -bh / 2, bw, 0.07, 0, high(0.95), C.darkwood); // the headboard
      part(-bw / 2, bh / 2 - 0.05, bw, 0.05, 0.2, 0.45, C.darkwood); // the footboard
      part(-bw / 2 + 0.01, -bh / 2 + bh * 0.38, bw - 0.02, bh * 0.6, 0.5, 0.54, C.fabric); // the cover, hanging a little over the sides
      part(-bw / 2 + 0.01, -bh / 2 + bh * 0.38, bw - 0.02, 0.08, 0.54, 0.56, C.fabric); // its folded top
      const pillows = bw > 1.1 ? 2 : 1, pw = (bw - 0.16) / pillows - 0.08;
      for (let i = 0; i < pillows; i++) part(-bw / 2 + 0.12 + i * (pw + 0.08), -bh / 2 + 0.14, pw, 0.34, 0.5, 0.62, C.pillow);
      if (style === 'bunk') { part(-bw / 2, -bh / 2, bw, bh, 1.35, 1.55, C.white); legs(1.75, C.darkwood); }
      return;
    }
    if (el.type === 'sofa' || SEATS.includes(style)) {
      const sw = long ? w : h, sh = long ? h : w;
      const part = (x, y, pw, ph, y0, y1, c) => (long ? box(x, y, pw, ph, y0, y1, c) : box(-y - ph, x, ph, pw, y0, y1, c));
      const back = Math.min(0.22, sh * 0.28), arm = Math.min(0.18, sw * 0.14), top = high(0.85);
      for (const x of [-sw / 2 + 0.03, sw / 2 - 0.07]) for (const y of [-sh / 2 + 0.03, sh / 2 - 0.07]) part(x, y, 0.04, 0.04, 0, 0.1, C.darkwood);
      part(-sw / 2, -sh / 2, sw, sh, 0.1, 0.28, C.fabric);
      const seats = Math.max(1, Math.round((sw - 2 * arm) / 0.7)), cw = (sw - 2 * arm) / seats;
      for (let i = 0; i < seats; i++) {
        part(-sw / 2 + arm + i * cw + 0.006, -sh / 2 + back, cw - 0.012, sh - back, 0.28, 0.42, C.fabric); // seat cushion
        part(-sw / 2 + arm + i * cw + 0.006, -sh / 2, cw - 0.012, back, 0.28, top, C.fabric); // back cushion
      }
      for (const x of [-sw / 2, sw / 2 - arm]) part(x, -sh / 2, arm, sh, 0.28, 0.62, C.fabric);
      return;
    }
    if (el.type === 'chair' || style === 'office' || style === 'deckchair' || style === 'highchair') {
      legs(0.42, C.darkwood);
      box(-w / 2, -h / 2, w, h, 0.42, 0.47, C.wood);
      // its back is at the lower edge of the symbol: two posts, a top rail and slats between
      const top = high(0.9144), post = Math.min(0.05, w / 6);
      for (const x of [-w / 2, w / 2 - post]) box(x, h / 2 - 0.05, post, 0.05, 0.47, top, C.wood);
      box(-w / 2, h / 2 - 0.05, w, 0.05, top - 0.07, top, C.wood);
      const slats = w > 0.35 ? 3 : 2, gap = (w - 2 * post) / (slats + 1);
      for (let i = 1; i <= slats; i++) box(-w / 2 + post + gap * i - 0.015, h / 2 - 0.04, 0.03, 0.03, 0.5, top - 0.07, C.wood);
      return;
    }
    if (el.type === 'table' || TABLES.includes(style)) {
      const top = high(style === 'side' ? 0.55 : /coffee/i.test(el.item || '') ? 0.45 : 0.75);
      whole(top - 0.04, top, C.wood);
      if (el.round) {
        round(0, 0, Math.min(0.07, w / 4), Math.min(0.07, h / 4), 0.03, top - 0.04, C.darkwood);
        round(0, 0, Math.min(0.3, w / 3), Math.min(0.3, h / 3), 0, 0.03, C.darkwood);
      } else {
        legs(top - 0.04, C.darkwood);
        if (w > 0.5 && h > 0.5) box(-w / 2 + 0.07, -h / 2 + 0.07, w - 0.14, h - 0.14, top - 0.12, top - 0.04, C.darkwood); // the apron under the top
      }
      return;
    }
    if (el.type === 'toilet' || style === 'adatoilet') {
      const deep = h * 0.27, cy = -h / 2 + deep + (h - deep) / 2;
      box(-w * 0.45, -h / 2, w * 0.9, deep, 0.38, 0.78, C.white); // the cistern
      box(-w * 0.47, -h / 2 - 0.0, w * 0.94, deep * 1.02, 0.78, 0.81, C.white); // its lid
      box(-0.025, -h / 2 + deep * 0.4, 0.05, 0.02, 0.81, 0.83, C.metal); // the flush button
      box(-w * 0.2, -h / 2, w * 0.4, deep, 0, 0.38, C.white); // the pedestal
      round(0, cy, w * 0.2, (h - deep) * 0.3, 0, 0.38, C.white);
      round(0, cy, w * 0.42, (h - deep) / 2, 0.38, 0.42, C.white); // the bowl
      round(0, cy, w * 0.38, (h - deep) * 0.46, 0.42, 0.44, C.pillow); // the seat
      round(0, cy, w * 0.34, (h - deep) * 0.42, 0.44, 0.46, C.white); // the lid, down
      return;
    }
    if (el.type === 'bath' || style === 'cornerbath' || style === 'whirlpool') {
      const rim = Math.min(0.08, w / 6, h / 6), top = high(0.55);
      whole(0, 0.12, C.white);
      box(-w / 2, -h / 2, w, rim, 0.12, top, C.white);
      box(-w / 2, h / 2 - rim, w, rim, 0.12, top, C.white);
      box(-w / 2, -h / 2 + rim, rim, h - 2 * rim, 0.12, top, C.white);
      box(w / 2 - rim, -h / 2 + rim, rim, h - 2 * rim, 0.12, top, C.white);
      box(-w / 2 + rim, -h / 2 + rim, w - 2 * rim, h - 2 * rim, 0.13, top - 0.12, C.water, { alpha: 0.5 });
      box(-0.03, -h / 2, 0.06, 0.1, top, top + 0.12, C.metal); // the tap at one end
      return;
    }
    if (el.type === 'shower' || style === 'walkin' || style === 'roundshower') {
      // each kind takes the shape its plan symbol shows: walls stand where there is no glass
      const top = high(2), x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
      let tray = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], glass = [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
      let head = [0, y0 + 0.2], door = [[x0, y1], [x1, y1]], posts = null;
      if (style === 'corner') { // a curved front between two walls
        const curve = Array.from({ length: 13 }, (_, n) => {
          const t = n / 12, u = 1 - t, p = [[1, 0.42], [1, 0.76], [0.76, 1], [0.42, 1]], f = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
          return [x0 + w * p.reduce((s, q, m) => s + q[0] * f[m], 0), y0 + h * p.reduce((s, q, m) => s + q[1] * f[m], 0)];
        });
        tray = [[x0, y0], [x1, y0], ...curve, [x0, y1]];
        glass = [[x1, y0], ...curve, [x0, y1]];
        door = [curve[3], curve[9]]; posts = [glass[0], curve[0], curve[6], curve[12], glass[glass.length - 1]];
        head = [x0 + w * 0.2, y0 + h * 0.2];
      } else if (style === 'neo') { // two walls and a glass door across the corner
        glass = [[x1, y0], [x1, y0 + h * 0.55], [x0 + w * 0.55, y1], [x0, y1]];
        tray = [[x0, y0], ...glass];
        door = [glass[1], glass[2]];
        head = [-w * 0.08, y0 + 0.2];
      } else if (style === 'roundshower') {
        const ring = (from, to, n) => Array.from({ length: n + 1 }, (_, m) => {
          const a = from + ((to - from) * m) / n;
          return [(w / 2) * Math.cos(a), (h / 2) * Math.sin(a)];
        });
        tray = ring(0, Math.PI * 2, 40).slice(0, -1);
        glass = ring(-Math.PI * 0.2, Math.PI * 1.2, 28); // open at the back, to walk in beside the riser
        door = null; posts = [glass[0], glass[glass.length - 1]];
        head = [0, -h * 0.2];
      } else if (style === 'walkin') { // one fixed screen, open at the end
        glass = [[x0, y1], [x0 + w * 0.62, y1]];
        door = null;
      }
      const spot = ([x, y]) => at(x, y);
      b3.prism(tray.map(spot), base, base + 0.07, C.white);
      /* A thin upright piece along a to b, between two heights. */
      const along = (a, b, from, to, thick, colour, options) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 0.005) return;
        const nx = ((b[1] - a[1]) / l) * (thick / 2), ny = ((a[0] - b[0]) / l) * (thick / 2);
        b3.prism([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].map(spot), base + from, base + to, colour, options);
      };
      for (let n = 0; n + 1 < glass.length; n++) {
        along(glass[n], glass[n + 1], 0.085, top - 0.03, 0.01, C.glass, { alpha: 0.2, quiet: true });
        along(glass[n], glass[n + 1], 0.07, 0.085, 0.028, C.metal, { quiet: true });
        along(glass[n], glass[n + 1], top - 0.03, top, 0.028, C.metal, { quiet: true });
      }
      for (const [x, y] of posts || glass) box(x - 0.014, y - 0.014, 0.028, 0.028, 0.07, top, C.metal);
      if (door) { // a bar handle on the outside of the door
        const [a, b] = door, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
        const ox = -dy * 0.025, oy = dx * 0.025, side = Math.sign((a[0] + ox) * ox + (a[1] + oy) * oy) || 1;
        const t = l * 0.7, px = a[0] + dx * t + ox * side, py = a[1] + dy * t + oy * side;
        box(px - 0.011, py - 0.011, 0.022, 0.022, 0.92, 1.22, C.metal);
      }
      if (style === 'bench') { // a slatted teak seat across one end
        for (let n = 0; n < 5; n++) box(x1 - 0.42 + n * 0.078, y0 + 0.04, 0.066, h - 0.08, 0.44, 0.475, C.wood);
        for (const y of [y0 + 0.07, y1 - 0.12]) box(x1 - 0.4, y, 0.36, 0.05, 0.07, 0.44, C.darkwood);
      }
      // the drain, then the rain head on its arm and riser
      if (style === 'walkin') box(-w * 0.28, y0 + 0.06, w * 0.56, 0.07, 0.07, 0.074, C.metal);
      else round(0, h * 0.08, 0.05, 0.05, 0.07, 0.074, C.metal);
      const back = style === 'roundshower' ? y0 + 0.04 : y0 + 0.01;
      box(head[0] - 0.012, back, 0.024, 0.024, 1.1, 2.02, C.metal);
      box(head[0] - 0.012, back, 0.024, head[1] - back, 1.996, 2.02, C.metal);
      round(head[0], head[1], 0.11, 0.11, 1.975, 1.996, C.metal);
      box(head[0] - 0.045, back, 0.09, 0.035, 1.05, 1.11, C.metal);
      return;
    }
    if (el.type === 'sink' || /^basin|^pedestal|^cornersink/.test(style)) {
      const top = high(0.87), rim = Math.min(0.05, w / 6, h / 6);
      box(-w * 0.15, -h * 0.35, w * 0.3, h * 0.3, 0, 0.72, C.white); // the pedestal
      whole(0.72, 0.78, C.white);
      box(-w / 2, -h / 2, w, rim, 0.78, top, C.white);
      box(-w / 2, h / 2 - rim, w, rim, 0.78, top, C.white);
      box(-w / 2, -h / 2 + rim, rim, h - 2 * rim, 0.78, top, C.white);
      box(w / 2 - rim, -h / 2 + rim, rim, h - 2 * rim, 0.78, top, C.white);
      box(-0.02, -h / 2 + rim, 0.04, 0.05, top, top + 0.1, C.metal); // the tap
      box(-0.02, -h / 2 + rim, 0.04, 0.012, top + 0.08, top + 0.1, C.metal);
      return;
    }
    if (el.type === 'column') return whole(0, high(tall), C.wall, { top: C.top });
    if (el.type === 'wardrobe') {
      const top = high(2.1), doors = P.doorCount(el), dw = w / doors, deep = h - 0.02;
      group('carcass', () => {
        box(-w / 2, -h / 2, 0.02, deep, 0.06, top, C.wood); box(w / 2 - 0.02, -h / 2, 0.02, deep, 0.06, top, C.wood); // the sides
        box(-w / 2, -h / 2, w, deep, top - 0.02, top, C.wood); box(-w / 2, -h / 2, w, 0.02, 0.06, top, C.wood); // the top and back
        box(-w / 2, -h / 2, w, deep, 0.06, 0.08, C.wood);
      });
      group('plinth', () => box(-w / 2 + 0.02, -h / 2, w - 0.04, h, 0, 0.06, C.wood));
      // the fitted inside is only worth drawing when it can be seen: a door open, or one taken away
      const share = D.opening(), seen = share > 0 || Array.from({ length: doors }, (_, i) => `d${i + 1}`).some((id) => !P.on(el, id));
      if (seen) {
        const node = typeof module !== 'undefined' && module.exports, Crafted = node ? require('./crafted.js') : root.Crafted;
        const world = (x, y, z) => { const p = at(x, y); return [p.x, base + z, p.y]; };
        const o = at(0, 0), normal = (nx, ny, nz) => { const p = at(nx, ny), x = p.x - o.x, z = p.y - o.y, l = Math.hypot(x, nz, z) || 1; return [x / l, nz / l, z / l]; };
        const soft = Crafted.tools({ b3, world, normal });
        const only = (id, draw) => { if (P.on(el, id)) group(id, draw); };
        (node ? require('./interiors.js') : root.Interiors).fit({ T: soft, box: (x0, y0, x1, y1, z0, z1, c, opt) => solid(x0, y0, x1 - x0, y1 - y0, z0, z1, c, opt), rod: (a, b, r0, r1, c) => soft.tube([a, b], r0, c, { steps: 2, sides: 10, mat: 'metal' }) },
          el, -w / 2 + 0.02, w / 2 - 0.02, -h / 2 + 0.02, h / 2 - 0.026, 0.08, top - 0.02, { wood: C.wood, group: only });
        D.cased(-w / 2, w / 2, 0, top);
      }
      const sliding = style === 'sliding';
      for (let i = 0; i < doors; i++) group(`d${i + 1}`, () => {
        const slid = sliding && i % 2 ? share * (dw - 0.04) : 0, out = sliding && i % 2 ? 0.022 : 0;
        D.shaker((u, uw, o2, thick, y0, y1, c, o) => box(u, h / 2 - 0.022 + o2 + out, uw, thick, y0, y1, c, o),
          -w / 2 + i * dw + 0.004 - slid, dw - 0.008, 0.07, top - 0.01, C.wood, C.brass, 'none', sliding ? undefined : i % 2 ? 'left' : 'right');
      });
      if (!(M.doorOpen(el) > 0)) group('handles', () => {
        for (let i = 0; i < doors; i++) {
          const edge = i % 2 ? -w / 2 + i * dw + 0.05 : -w / 2 + (i + 1) * dw - 0.06;
          box(edge, h / 2, 0.012, 0.012, 0.95, 1.2, C.brass);
        }
      });
      return;
    }
    if (el.type === 'counter') {
      const top = high(0.9144);
      if (style === 'l') {
        const d = Math.min(0.6, w * 0.5, h * 0.5);
        group('top', () => { box(-w / 2, -h / 2, w, d, top - 0.04, top, C.marble); box(w / 2 - d, -h / 2 + d, d, h - d, top - 0.04, top, C.marble); });
        // shaker doors along the inside face of each arm
        group('run', () => {
          box(-w / 2, -h / 2, w, d - 0.025, 0, top - 0.04, C.wood);
          const long = w - d, n = Math.max(1, Math.round(long / 0.5)), each = long / n;
          for (let i = 0; i < n; i++) D.shaker((u, uw, out, thick, y0, y1, c, o) => box(u, -h / 2 + d - 0.025 + out, uw, thick, y0, y1, c, o),
            -w / 2 + i * each + 0.004, each - 0.008, 0.11, top - 0.045, C.wood, C.brass, i % 2 ? 'left' : 'right');
        });
        group('return', () => {
          box(w / 2 - d + 0.025, -h / 2 + d, d - 0.025, h - d, 0, top - 0.04, C.wood);
          const long = h - d, n = Math.max(1, Math.round(long / 0.5)), each = long / n;
          for (let i = 0; i < n; i++) D.shaker((u, uw, out, thick, y0, y1, c, o) => box(w / 2 - d + 0.025 - out - thick, u, thick, uw, y0, y1, c, o),
            -h / 2 + d + i * each + 0.004, each - 0.008, 0.11, top - 0.045, C.wood, C.brass, i % 2 ? 'left' : 'right');
        });
        return;
      }
      const units = P.runUnits(el), alongX = w >= h, len = alongX ? w : h, gap = 0.003;
      group('toe', () => box(-w / 2 + 0.02, -h / 2, w - 0.04, h - 0.05, 0, 0.1, C.wood));
      for (let i = 0; i < units; i++) {
        const from = -len / 2 + (i * len) / units + gap, size = len / units - 2 * gap;
        group(`u${i + 1}`, () => {
          if (!alongX) return box(-w / 2, from, w, size, 0.1, top - 0.04, C.wood);
          box(from, -h / 2, size, h - 0.025, 0.1, top - 0.04, C.wood);
          // a drawer over a shaker door, each with its brass pull
          const face = (u, uw, out, thick, y0, y1, c, o) => box(u, h / 2 - 0.025 + out, uw, thick, y0, y1, c, o);
          const drawerTop = top - 0.045, mid = drawerTop - 0.17;
          if (size > 0.45) {
            D.shaker(face, from + 0.003, size - 0.006, 0.11, mid - 0.004, C.wood, C.brass, i % 2 ? 'left' : 'right');
            D.shaker(face, from + 0.003, size - 0.006, mid + 0.004, drawerTop, C.wood, C.brass, 'drawer');
          } else D.shaker(face, from + 0.003, size - 0.006, 0.11, drawerTop, C.wood, C.brass, i % 2 ? 'left' : 'right');
        });
      }
      const cut = el.join && el.join.hole;
      return group('top', () => { // the worktop, with room left for a sink set into it
        if (!cut) return whole(top - 0.04, top, C.marble);
        box(-w / 2, -h / 2, cut.x + w / 2, h, top - 0.04, top, C.marble);
        box(cut.x + cut.w, -h / 2, w / 2 - cut.x - cut.w, h, top - 0.04, top, C.marble);
        box(cut.x, -h / 2, cut.w, cut.y + h / 2, top - 0.04, top, C.marble);
        box(cut.x, cut.y + cut.d, cut.w, h / 2 - cut.y - cut.d, top - 0.04, top, C.marble);
      });
    }
    if (el.type === 'stove') {
      const top = high(0.9144);
      whole(0, top, C.metal, { top: C.black });
      const rx = Math.min(w, h) * 0.17;
      for (const [x, y] of [[-w / 4, -h / 4 - 0.03], [w / 4, -h / 4 - 0.03], [-w / 4, h / 4 - 0.06], [w / 4, h / 4 - 0.06]]) {
        round(x, y, rx, rx, top, top + 0.015, C.metal); // a burner
        round(x, y, rx * 0.5, rx * 0.5, top + 0.015, top + 0.025, C.black);
      }
      for (let i = 0; i < 4; i++) round(-w * 0.3 + i * w * 0.2, h / 2 - 0.015, 0.02, 0.012, top - 0.12, top - 0.08, C.black); // the knobs
      box(-w * 0.4, h / 2 - 0.03, w * 0.8, 0.03, top * 0.55, top * 0.55 + 0.025, C.metal); // the oven door handle
      return;
    }
    if (el.type === 'fridge') {
      const top = high(1.8), split = top * 0.68;
      box(-w / 2, -h / 2, w, h - 0.03, 0, top, '#c9cdd0'); // the body, a little darker so the door edges read
      box(-w / 2 + 0.004, h / 2 - 0.03, w - 0.008, 0.03, 0.02, split - 0.006, C.white); // the fridge door
      box(-w / 2 + 0.004, h / 2 - 0.03, w - 0.008, 0.03, split + 0.006, top, C.white); // the freezer door
      box(w / 2 - 0.07, h / 2 - 0.045, 0.02, 0.015, split - 0.5, split - 0.1, C.black);
      box(w / 2 - 0.07, h / 2 - 0.045, 0.02, 0.015, split + 0.1, split + 0.4, C.black);
      return;
    }
    if (el.type === 'lift') { // a shaft open at the top, with a car floor, sliding doors and a call button
      const t = 0.08, door = Math.min(1.1, w - 0.4), up = Math.min(2.15, tall - 0.1);
      box(-w / 2, -h / 2, w, t, 0, tall, C.wall);
      for (const x of [-w / 2, w / 2 - t]) box(x, -h / 2 + t, t, h - 2 * t, 0, tall, C.wall);
      for (const x of [-w / 2, door / 2]) box(x, h / 2 - t, w / 2 - door / 2, t, 0, tall, C.wall);
      box(-door / 2, h / 2 - t, door, t, up, tall, C.wall);
      for (const x of [-door / 2, 0.004]) box(x, h / 2 - t / 2, door / 2 - 0.004, 0.025, 0.02, up, C.metal);
      box(-w / 2 + t, -h / 2 + t, w - 2 * t, h - 2 * t, 0, 0.03, C.darkwood);
      box(-w / 2 + t, -h / 2 + t, w - 2 * t, 0.04, 0.9, 0.95, C.metal); // the handrail at the back
      box(door / 2 + 0.06, h / 2, 0.07, 0.015, 1.05, 1.22, C.metal);
      return;
    }
    if (el.type === 'tv') {
      box(-w / 2, -h / 2, w, h, 0, 0.5, C.darkwood);
      box(-w * 0.1, -0.05, w * 0.2, 0.1, 0.5, 0.56, C.black); // the foot
      box(-w * 0.4, -0.03, w * 0.8, 0.04, 0.56, 1.2, C.black); // the screen
      box(-w * 0.38, 0.01, w * 0.76, 0.005, 0.6, 1.16, C.grey);
      return;
    }
    if (St.is(el)) {
      // one that goes down starts a storey lower and finishes level with this floor
      const plan = St.layout(el), foot = base - (plan.o.down ? plan.height : 0);
      const lifted = (p, y) => ({ ...at(p.x, p.y), lo: foot + p.lo, hi: foot + p.hi });
      return St.solid(el, {
        C, piece: (id, draw) => { if (P.on(el, id)) group(id, draw); },
        prism: (pts, y0, y1, c, o) => {
          const [col, opt] = dressed(c, o);
          b3.prism(pts.map((p) => at(p.x, p.y)), foot + y0, foot + y1, col, opt);
        },
        beam: (a, b, wide, c, o) => {
          const [col, opt] = dressed(c, o);
          b3.beam(lifted(a), lifted(b), wide, col, opt);
        },
        // a flat face with corners {x, y, z}, such as the drywall sloping under a flight
        quad: (pts, c) => b3.quad(pts.map((p) => { const q = at(p.x, p.y); return [q.x, foot + p.z, q.y]; }), dressed(c)[0], 1, false, false),
        stroke: (p, y0, q, y1) => {
          const a = at(p.x, p.y), b = at(q.x, q.y);
          b3.stroke([a.x, foot + y0, a.y], [b.x, foot + y1, b.y]);
        },
        // the walls under and beside it are painted and trimmed as the room's own walls are
        paint: b3.room && /^#[0-9a-f]{6}$/i.test(b3.room.colour) ? b3.room.colour : C.frame,
        post: (p, lo, hi) => {
          const q = at(p.x, p.y), mine = { x: q.x, y: q.y, lo: foot + lo, hi: foot + hi };
          b3.posts = b3.posts || [];
          if (b3.posts.some((o) => G.dist(o, mine) < 0.17 && o.lo <= mine.lo + 0.4 && o.hi >= mine.hi - 0.4)) return false;
          b3.posts.push(mine);
          return true;
        },
        clear: plan.o.down || !b3.below ? undefined : (poly) => b3.below(poly.map((p) => at(p.x, p.y))),
        skirt: plan.o.down ? undefined : (p, q, out) => {
          const profile = BASEBOARDS[(b3.room && b3.room.base) || ''] || BASEBOARDS[''];
          const paint = b3.room && /^#[0-9a-f]{6}$/i.test(b3.room.colour) ? b3.room.colour : C.frame;
          const a = at(p.x, p.y), b = at(q.x, q.y), away = G.unit(G.sub(at(p.x + out.x, p.y + out.y), a));
          for (const [lo, hi, proud] of profile) {
            const A = G.add(a, G.mul(away, proud)), B = G.add(b, G.mul(away, proud));
            b3.prism([a, b, B, A], foot + lo, foot + hi, paint, { bare: true });
            b3.line(A, B, foot + hi);
          }
        },
      });
    }
    if (el.type === 'plant') {
      const r = Math.min(w, h) / 2;
      round(0, 0, r * 0.5, r * 0.5, 0, 0.32, C.pot);
      round(0, 0, r * 0.56, r * 0.56, 0.32, 0.37, C.pot); // the rim
      const top = high(0.35 + r * 1.4);
      round(0, 0, r * 0.12, r * 0.12, 0.37, top * 0.6, C.darkwood);
      round(0, 0, r, r, 0.35 + (top - 0.35) * 0.3, top, C.leaf, { alpha: 0.85 });
      for (const [x, y] of [[0.5, 0.2], [-0.45, 0.3], [0.1, -0.5]]) round(x * r, y * r, r * 0.55, r * 0.55, top * 0.5, top * 0.85, C.leaf, { alpha: 0.85 });
      return;
    }
    if (TREES.includes(style)) {
      const r = Math.min(w, h) / 2, top = high(Math.max(2.5, r * 2.8));
      round(0, 0, r * 0.12, r * 0.12, 0, top * 0.45, C.darkwood);
      round(0, 0, r * 0.7, r * 0.7, top * 0.4, top * 0.55, C.leaf, { alpha: 0.8 });
      round(0, 0, r, r, top * 0.55, top * 0.85, C.leaf, { alpha: 0.8 });
      round(0, 0, r * 0.6, r * 0.6, top * 0.85, top, C.leaf, { alpha: 0.8 });
      return;
    }
    if (BUSHES.includes(style)) return round(0, 0, w / 2, h / 2, 0, high(0.5), C.leaf, { alpha: 0.9 });
    // everything else: a block of its usual height
    const top = high(TALL[style] || 0.6);
    const lifted = el.lift > 0 || !['wallcab', 'hood'].includes(style);
    if (!lifted) return box(-w / 2, -h / 2, w, h, 1.4, 1.4 + top, C.wood);
    whole(0, top, ['dishwasher', 'radiator'].includes(style) ? C.white
      : ['frenchfridge', 'appliance', 'freezer', 'winecooler', 'server', 'vending', 'atm'].includes(style) ? C.metal
      : ['car', 'pickup', 'golfcart', 'boat'].includes(style) ? C.fabric : style === 'hedge' ? C.leaf : C.wood);
  }

  /* ---------- ceilings ---------- */

  const CEILINGS = ['flat', 'tray', 'coffered', 'diamond', 'beams', 'panelled', 'boards', 'rose', 'gable', 'none'];
  const OUTSIDE = ['grass', 'deck', 'water'];
  /* How a room is roofed inside: its own choice, else flat indoors and open to the sky outdoors. */
  const ceilingOf = (el) => (CEILINGS.includes(el.ceiling) ? el.ceiling : 'flat'); // every room has one until None is picked
  const without = (pts) => pts.filter((p, i) => G.dist(p, pts[(i + 1) % pts.length]) > 1e-6);

  /* The parts of a line from `a` along `u` that lie inside a polygon, as [from, to] distances. */
  function inside(poly, a, u, length) {
    const hits = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], e = G.sub(q, p), turn = G.cross(u, e);
      if (Math.abs(turn) < 1e-9) return;
      const w = G.sub(p, a), t = G.cross(w, e) / turn, s = G.cross(w, u) / turn;
      if (s >= 0 && s < 1) hits.push(t);
    });
    hits.sort((x, y) => x - y);
    const out = [];
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const from = Math.max(0, hits[i]), to = Math.min(length, hits[i + 1]);
      if (to - from > 0.05) out.push([from, to]);
    }
    return out;
  }

  /* A room's ceiling at `height`, over the inside faces of its walls: flat, a tray with a lowered border, coffers
     (square or diamond), beams, panel mouldings, boards, a ceiling rose or a gable. `ceilingFill` paints it,
     `ceilingTrim` paints what is applied to it, `ceilingSize` sets the spacing and `ceilingDepth` how far it
     stands down (or, for a gable, how high it rises). Anything in `holes` is left open. Built apart from the rest
     so the viewer can show or hide it. */
  const hex = (v, usual) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : usual);
  const within = (p, ring) => ring.reduce((inside_, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return (a.y > p.y) !== (b.y > p.y) && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !inside_ : inside_;
  }, false);
  function ceiling(b3, el, f, height, holes = [], glazing = [], walls = b3) {
    const kind = !(/^#[0-9a-f]{6}$/i.test(el.fill)) && root.Render && root.Render.floorKind ? root.Render.floorKind(el.label) : null;
    let style = ceilingOf(el, kind);
    if (style === 'none') return;
    const ring = without(W.ring(f.inner));
    if (ring.length < 3) return;
    const laid = el.ceilingLib && Lib.get(el.ceilingLib); // a ceiling finish from the material library
    const paint = laid ? laid.colour : hex(el.ceilingFill, C.ceiling);
    const trim = hex(el.ceilingTrim, style === 'beams' || style === 'gable' ? C.wood : paint);
    const size = (usual) => (el.ceilingSize >= 0.3 && el.ceilingSize <= 4 ? el.ceilingSize : usual);
    const depth = (usual) => (el.ceilingDepth >= 0.005 && el.ceilingDepth <= 3 ? el.ceilingDepth : usual);
    const put = (poly, y0, y1, colour) => {
      const pieces = holes.length ? cut(poly, holes) : null, mat = laid && colour === paint ? `lib:${laid.id}` : undefined;
      if (!pieces) b3.prism(poly, y0, y1, colour, { flat: true, under: true, mat });
      else for (const piece of pieces) b3.prism(piece, y0, y1, colour, { flat: true, under: true, bare: true, mat });
    };
    // the room's longest wall sets which way a grid runs
    let u = { x: 1, y: 0 }, best = 0;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = G.dist(p, q); if (l > best) { best = l; u = G.unit(G.sub(q, p)); } });
    // glass on an end wall turns the ridge to run into it
    const onEdge = (o) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]])
      .find(([p, q]) => G.dist(G.mid(o.a, o.b), G.projectOnSegment(G.mid(o.a, o.b), p, q).point) < 0.4);
    const glassEdge = style === 'gable' ? glazing.map(onEdge).find(Boolean) : null;
    if (glassEdge) { const along = G.unit(G.sub(glassEdge[1], glassEdge[0])); u = { x: -along.y, y: along.x }; }
    const v = { x: -u.y, y: u.x };
    const span_ = (axis) => { const t = ring.map((p) => G.dot(p, axis)); return [Math.min(...t), Math.max(...t)]; };
    const point = (s, t) => G.add(G.mul(u, s), G.mul(v, t));
    if (style === 'gable' && ring.length !== 4) style = 'flat'; // a pitched roof needs four walls
    if (style === 'gable') {
      const [s0, s1] = span_(u), [t0, t1] = span_(v), middle = (t0 + t1) / 2;
      const rise = depth(Math.min(1.8, (t1 - t0) * 0.3)), top = height + rise;
      const at = (s, t, y) => { const p = point(s, t); return [p.x, y, p.y]; };
      for (const t of [t0, t1]) b3.quad([at(s0, t, height), at(s1, t, height), at(s1, middle, top), at(s0, middle, top)], paint);
      for (const s of [s0, s1]) {
        const glazed = glazing.some((o) => Math.abs(G.dot(G.mid(o.a, o.b), u) - s) < 0.4);
        if (!glazed) { b3.quad([at(s, t0, height), at(s, t1, height), at(s, middle, top)], C.wall); continue; }
        walls.quad([at(s, t0, height), at(s, t1, height), at(s, middle, top)], C.glass, 0.28);
        const roofAt = (t) => height + rise * (1 - Math.abs(t - middle) / ((t1 - t0) / 2));
        const panes = Math.max(2, Math.round((t1 - t0) / 1.05));
        for (let i = 1; i < panes; i++) {
          const t = t0 + ((t1 - t0) * i) / panes;
          walls.prism([point(s - 0.04, t - 0.028), point(s + 0.04, t - 0.028), point(s + 0.04, t + 0.028), point(s - 0.04, t + 0.028)], height, roofAt(t), C.frameblack, { flat: true });
        }
        for (const t of [t0, t1]) walls.beam({ ...point(s, t), lo: height - 0.04, hi: height + 0.05 }, { ...point(s, middle), lo: top - 0.09, hi: top }, 0.09, C.frameblack);
      }
      // tie beams across at the eaves, and one along the ridge
      const count = Math.max(1, Math.round((s1 - s0) / size(1.6)));
      for (let i = 1; i < count; i++) {
        const s = s0 + ((s1 - s0) * i) / count;
        put([point(s - 0.09, t0), point(s + 0.09, t0), point(s + 0.09, t1), point(s - 0.09, t1)], height - 0.02, height + 0.1, trim);
      }
      put([point(s0, middle - 0.07), point(s1, middle - 0.07), point(s1, middle + 0.07), point(s0, middle + 0.07)], top - 0.16, top - 0.02, trim);
      for (const s of [s0, s1]) for (const t of [t0, t1]) b3.line3(at(s, t, height), at(s, middle, top));
      return;
    }
    layer(b3, ring, height - 0.006, height + 0.03, paint, { under: true, mat: laid ? `lib:${laid.id}` : undefined }, holes, []);
    // a border band below the ceiling, `wide` in from the walls and `drop` deep
    const band = (wide, drop, colour) => {
      const g = W.faces(ring.map((p) => ({ x: p.x, y: p.y })), wide * 2).inner;
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], [c, d] = g[i];
        put([a, b, d, c], height - drop, height, colour);
      });
    };
    // straight members across the room, `gap` apart, along the direction `along`
    const members = (along, gap, wide, drop, colour) => {
      const n = { x: -along.y, y: along.x };
      const [lo, hi] = span_(along), [a0, a1] = span_(n);
      const count = Math.max(1, Math.round((a1 - a0) / gap));
      for (let k = 1; k < count; k++) {
        const off = a0 + ((a1 - a0) * k) / count;
        const start = G.add(G.mul(along, lo - 1), G.mul(n, off));
        for (const [s, t] of inside(ring, start, along, hi - lo + 2)) {
          const p = G.add(start, G.mul(along, s)), q = G.add(start, G.mul(along, t)), h = G.mul(n, wide / 2);
          put([G.add(p, h), G.add(q, h), G.sub(q, h), G.sub(p, h)], height - drop, height, colour);
        }
      }
    };
    if (style === 'tray') { band(Math.min(0.5, best * 0.12), depth(0.22), paint); if (trim !== paint) band(Math.min(0.5, best * 0.12) + 0.06, 0.03, trim); }
    if (style === 'coffered' || style === 'diamond') {
      const lean = style === 'diamond';
      const one = lean ? G.unit(G.add(u, v)) : u, two = lean ? G.unit(G.sub(v, u)) : v;
      band(0.14, depth(0.16), trim);
      members(one, size(1.1), 0.12, depth(0.16), trim);
      members(two, size(1.1), 0.12, depth(0.16), trim);
    }
    if (style === 'beams') members(v, size(0.9), 0.12, depth(0.2), trim);
    if (style === 'boards') members(u, size(0.3) / 2, 0.008, 0.006, trim === paint ? (paint === C.wood ? C.darkwood : C.top) : trim);
    if (style === 'panelled') {
      const [s0, s1] = span_(u), [t0, t1] = span_(v), cell = size(1.1);
      const nx = Math.max(1, Math.round((s1 - s0) / cell)), ny = Math.max(1, Math.round((t1 - t0) / cell));
      const w = (s1 - s0) / nx, h = (t1 - t0) / ny, gap = Math.min(w, h) * 0.12, bar = 0.045, drop = depth(0.025);
      band(0.1, drop, trim);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const a = s0 + i * w + gap, b = s0 + (i + 1) * w - gap, c = t0 + j * h + gap, d = t0 + (j + 1) * h - gap;
        if (![point(a, c), point(b, c), point(b, d), point(a, d)].every((p) => within(p, ring))) continue;
        for (const [x0, x1, y0, y1] of [[a, b, c, c + bar], [a, b, d - bar, d], [a, a + bar, c + bar, d - bar], [b - bar, b, c + bar, d - bar]]) {
          put([point(x0, y0), point(x1, y0), point(x1, y1), point(x0, y1)], height - drop, height, trim);
        }
      }
    }
    if (style === 'rose') {
      const [s0, s1] = span_(u), [t0, t1] = span_(v), mid = point((s0 + s1) / 2, (t0 + t1) / 2);
      const r = size(1) / 2, drop = depth(0.04);
      const disc = (radius, y0, colour) => put(Array.from({ length: 28 }, (_, i) => ({ x: mid.x + Math.cos((i / 28) * Math.PI * 2) * radius, y: mid.y + Math.sin((i / 28) * Math.PI * 2) * radius })), y0, height, colour);
      band(0.12, drop, trim);
      disc(r, height - drop * 0.4, trim);
      disc(r * 0.68, height - drop * 0.75, trim);
      disc(r * 0.22, height - drop * 1.3, trim);
    }
  }

  /* ---------- floors and stair openings ---------- */

  /* The part of a convex polygon on one side of the line through a and b; `side` 1 keeps the left. */
  function clip(poly, a, b, side) {
    const at = (p) => G.cross(G.sub(b, a), G.sub(p, a)) * side, out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], u = at(p), v = at(q);
      if (u >= 0) out.push(p);
      if ((u >= 0) !== (v >= 0)) out.push({ x: p.x + (q.x - p.x) * (u / (u - v)), y: p.y + (q.y - p.y) * (u / (u - v)) });
    });
    return out;
  }
  const big = (poly) => poly.length > 2 && Math.abs(area(poly)) > 1e-5;
  /* `polygon` as convex pieces with every hole (each convex) taken out, or null when no hole touches it. */
  function cut(polygon, holes) {
    let pieces = triangulate(polygon), touched = false;
    for (const hole of holes) {
      const turn = area(hole) < 0 ? -1 : 1, next = [];
      for (const piece of pieces) {
        let rest = piece;
        const outside = [];
        hole.forEach((a, i) => {
          const b = hole[(i + 1) % hole.length];
          if (G.dist(a, b) < 1e-6) return;
          const part = clip(rest, a, b, -turn);
          if (big(part)) outside.push(part);
          rest = clip(rest, a, b, turn);
        });
        if (big(rest)) { touched = true; next.push(...outside); } else next.push(piece);
      }
      pieces = next;
    }
    return touched ? pieces : null;
  }
  /* A flat layer over `polygon`, with holes cut out of it. */
  function layer(b3, polygon, y0, y1, colour, options, holes, rims = holes) {
    const pieces = holes.length ? cut(polygon, holes) : null;
    if (!pieces) { b3.prism(polygon, y0, y1, colour, { ...options, flat: true }); return; }
    for (const piece of pieces) b3.prism(piece, y0, y1, colour, { ...options, flat: true, bare: true });
    polygon.forEach((p, i) => b3.line(p, polygon[(i + 1) % polygon.length], y1));
    for (const [p, q] of outlineOf(rims)) b3.line(p, q, y1);
  }
  /* The boards or tiles of a floor, laid flat at height `y` inside `ring` and round the holes. A piece wholly on the
     floor is drawn whole; one that crosses an edge is cut to it. */
  const laidBefore = new Map(); // floors already cut, since moving a chair should not cut them all again
  function boards(b3, ring, y, laid, holes = []) {
    const mat = `board:${Flooring.TYPES[laid.type].family}:${laid.finish}:${laid.mat}`, T = 0.002 * laid.scale;
    const key = JSON.stringify([ring, laid, b3.floorAngle || 0, holes]);
    let cutOut = laidBefore.get(key);
    if (!cutOut) {
      laidBefore.set(key, (cutOut = cutBoards(ring, laid, b3.floorAngle || 0, holes)));
      if (laidBefore.size > 60) laidBefore.delete(laidBefore.keys().next().value);
    }
    for (const [pts, colour, dir, proud] of cutOut) b3.board(pts, proud ? y + 0.0002 : y, colour, mat, dir, T);
  }
  function cutBoards(ring, laid, angle, holes) {
    const made = [];
    const box = (pts) => [Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y))];
    const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    const voids = holes.filter((h) => meet(box(h), box(ring)));
    const edges = [ring, ...voids].flatMap((loop) => loop.map((a, i) => { const b = loop[(i + 1) % loop.length]; return { a, b, box: box([a, b]) }; }));
    const crosses = (p, q, e) => G.cross(G.sub(q, p), G.sub(e.a, p)) * G.cross(G.sub(q, p), G.sub(e.b, p)) < -1e-12
      && G.cross(G.sub(e.b, e.a), G.sub(p, e.a)) * G.cross(G.sub(e.b, e.a), G.sub(q, e.a)) < -1e-12;
    let parts = null;
    for (const piece of Flooring.lay(laid, ring, angle)) {
      const here = box(piece.pts), near = edges.filter((e) => e.box[0] <= here[2] && here[0] <= e.box[2] && e.box[1] <= here[3] && here[1] <= e.box[3]);
      const colour = Flooring.toneColour(laid, piece);
      const whole = piece.pts.every((p) => G.pointInPolygon(p, ring) && !voids.some((h) => G.pointInPolygon(p, h)))
        && !near.some((e) => piece.pts.some((p, i) => crosses(p, piece.pts[(i + 1) % piece.pts.length], e)) || G.pointInPolygon(e.a, piece.pts));
      if (whole) { made.push([piece.pts, colour, piece.dir, piece.inset]); continue; }
      if (!near.length) continue; // wholly off the floor
      parts ||= ((voids.length && cut(ring, voids)) || triangulate(ring)).map((p) => ({ pts: p, box: box(p), turn: area(p) < 0 ? -1 : 1 }));
      for (const part of parts) {
        if (!meet(here, part.box)) continue;
        let left = piece.pts;
        part.pts.forEach((a, i) => { const b = part.pts[(i + 1) % part.pts.length]; if (left.length && G.dist(a, b) > 1e-6) left = clip(left, a, b, part.turn); });
        if (big(left)) made.push([left, colour, piece.dir, piece.inset]);
      }
    }
    return made;
  }
  /* The edges round the outside of several holes taken together: where two of them touch or overlap,
     as the steps of a staircase do, nothing is drawn between them. */
  const inAny = (p, rings) => rings.some((ring) => ring.reduce((odd, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return (a.y > p.y) !== (b.y > p.y) && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !odd : odd;
  }, false));
  function outlineOf(rings) {
    const out = [];
    rings.forEach((ring) => ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], l = G.dist(a, b);
      if (l < 0.004) return;
      const u = G.unit(G.sub(b, a)), n = { x: -u.y * 0.003, y: u.x * 0.003 };
      // cut where any other ring has a corner on this edge
      const cuts = [0, l];
      for (const other of rings) for (const p of other) {
        const gap = G.sub(p, a), s = G.dot(gap, u);
        if (s > 0.004 && s < l - 0.004 && Math.abs(gap.x * u.y - gap.y * u.x) < 0.003) cuts.push(s);
      }
      cuts.sort((x, y) => x - y);
      for (let k = 1; k < cuts.length; k++) {
        if (cuts[k] - cuts[k - 1] < 0.004) continue;
        const from = G.add(a, G.mul(u, cuts[k - 1])), to = G.add(a, G.mul(u, cuts[k])), mid = G.mid(from, to);
        if (inAny(G.add(mid, n), rings) !== inAny(G.sub(mid, n), rings)) out.push([from, to]);
      }
    }));
    return out;
  }
  /* The lining of an arched opening: one moulded casing up a jamb, round the curve and down the other on each
     face, the reveal between them, and a block at each foot. Without a frame colour it is plain plaster. */
  function archway(b3, el, at, n, width, curve, frame) {
    const rise = curve.at(0.5) - curve.spring, half = width / 2, deep = 0.085;
    // the path: points on the inner edge, each with the direction that leads out over the wall
    const path = [{ s: 0, y: 0, out: [-1, 0] }, { s: 0, y: curve.spring, out: [-1, 0] }];
    for (let i = 1; i < ARCH; i++) {
      const t = Math.PI - (i / ARCH) * Math.PI, ox = Math.cos(t) / half, oy = Math.sin(t) / Math.max(rise, 0.01), l = Math.hypot(ox, oy) || 1;
      path.push({ s: half + half * Math.cos(t), y: curve.spring + rise * Math.sin(t), out: [ox / l, oy / l] });
    }
    path.push({ s: width, y: curve.spring, out: [1, 0] }, { s: width, y: 0, out: [1, 0] });
    const pt = (q, off, z) => { const p = at((q.s + q.out[0] * off) / width); return [p.x + n.x * z, q.y + q.out[1] * off, p.y + n.y * z]; };
    const strip = (o0, z0, o1, z1, colour) => { for (let i = 0; i + 1 < path.length; i++) b3.quad([pt(path[i], o0, z0), pt(path[i + 1], o0, z0), pt(path[i + 1], o1, z1), pt(path[i], o1, z1)], colour, 1, false, false); };
    const ink = (off, z) => { for (let i = 0; i + 1 < path.length; i++) b3.line3(pt(path[i], off, z), pt(path[i + 1], off, z)); };
    const reveal = frame || C.wall;
    strip(0, -deep, 0, deep, reveal);
    for (const face of [-1, 1]) {
      if (!frame) { ink(0, face * deep); continue; }
      const z = (proud) => face * (deep + proud);
      strip(0, z(0.012), 0.058, z(0.012), frame);
      strip(0.058, z(0.012), 0.062, z(0.024), frame);
      strip(0.062, z(0.024), 0.082, z(0.024), frame);
      strip(0.082, z(0.024), 0.082, face * 0.05, frame);
      strip(0, face * deep, 0, z(0.012), frame);
      for (const [off, proud] of [[0, 0.012], [0.022, 0.012], [0.062, 0.024], [0.082, 0.024]]) ink(off, z(proud));
      for (const [s0, s1] of [[-0.092, 0.006], [width - 0.006, width + 0.092]]) { // plinth blocks
        const a = at(s0 / width), b = at(s1 / width), lift = G.mul(n, face * (deep + 0.014));
        slab(b3, G.add(a, lift), G.add(b, lift), 0.028, 0, 0.17, frame);
      }
    }
  }
  /* A guard rail from a to b, standing on the floor at `y`, in the style of the stairs it goes with. */
  function newel(b3, p, y, style) {
    const post = (half, top, colour) => b3.prism([{ x: p.x - half, y: p.y - half }, { x: p.x + half, y: p.y - half }, { x: p.x + half, y: p.y + half }, { x: p.x - half, y: p.y + half }], y, y + top, colour);
    if (style === 'bars' || style === 'cable') { post(0.03, 1.03, C.black); return; }
    post(0.058, 0.2, C.wood); // boxed, with a flat stepped cap, as on the stairs
    post(0.048, 1.08, C.wood);
    for (const [half, lo, hi] of [[0.065, 1.08, 1.105], [0.048, 1.105, 1.122]]) b3.prism([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: p.x + i * half, y: p.y + j * half })), y + lo, y + hi, C.wood);
  }
  /* Guard runs share their posts: two that meet have one post at the corner, and one that meets a stair runs into
     the stair's own newel. Returns the runs with their ends drawn together, and where posts of their own are due. */
  function joinRuns(runs, standing) {
    const near = 0.3, fixed = standing.filter((p) => p.lo <= 0.1 && p.hi >= 0.9), own = [];
    const out = runs.map((r) => ({ ...r, a: { x: r.a.x, y: r.a.y }, b: { x: r.b.x, y: r.b.y } }));
    const ends = out.flatMap((r) => [{ r, k: 'a' }, { r, k: 'b' }]), done = new Set();
    for (const end of ends) {
      if (done.has(end)) continue;
      const group = [end];
      done.add(end);
      for (const other of ends) if (!done.has(other) && other.r !== end.r && G.dist(end.r[end.k], other.r[other.k]) < near) { group.push(other); done.add(other); }
      // a stair's newel a little way on in the line of the run takes it too, so no gap or second post is left beside it
      const here = end.r[end.k], back = end.r[end.k === 'a' ? 'b' : 'a'], on = G.unit(G.sub(here, back));
      const ahead = (p) => { const v = G.sub(p, here), far = G.dot(v, on); return far > 0 && far < 0.65 && Math.abs(G.cross(on, v)) < 0.1; };
      const stair = fixed.filter((p) => G.dist(p, here) < near || ahead(p)).sort((p, q) => G.dist(p, here) - G.dist(q, here))[0];
      let at = stair ? { x: stair.x, y: stair.y } : here;
      if (!stair && group.length > 1) { // where the two lines cross, so neither run is skewed
        const [m, n] = group, d = G.sub(m.r.b, m.r.a), e = G.sub(n.r.b, n.r.a), across = G.cross(d, e);
        const meet = Math.abs(across) > 1e-6 ? G.add(m.r.a, G.mul(d, G.cross(G.sub(n.r.a, m.r.a), e) / across)) : null;
        at = meet && G.dist(meet, here) < near ? meet : G.mid(here, n.r[n.k]);
      }
      for (const g of group) g.r[g.k] = { x: at.x, y: at.y };
      if (!stair) own.push({ p: at, style: end.r.style });
    }
    return { runs: out.filter((r) => G.dist(r.a, r.b) >= 0.1), posts: own };
  }
  function railing(b3, a, b, y, style = 'spindles', posts = true) {
    const l = G.dist(a, b);
    if (l < 0.1) return;
    const u = G.unit(G.sub(b, a));
    const post = (p, half, top, colour) => b3.prism([{ x: p.x - half, y: p.y - half }, { x: p.x + half, y: p.y - half }, { x: p.x + half, y: p.y + half }, { x: p.x - half, y: p.y + half }], y, y + top, colour);
    const level = (lo, hi, wide, colour, options) => b3.beam({ ...a, lo: y + lo, hi: y + hi }, { ...b, lo: y + lo, hi: y + hi }, wide, colour, options);
    const along = (gap, draw) => { const n = Math.max(1, Math.ceil(l / gap)); for (let i = 1; i < n; i++) draw(G.add(a, G.mul(u, (l * i) / n))); };
    if (style === 'glass') level(0.07, 0.86, 0.012, C.glass, { alpha: 0.35 });
    else if (style === 'cable') for (const h of [0.09, 0.195, 0.3, 0.405, 0.51, 0.615, 0.72, 0.8]) level(h, h + 0.009, 0.009, C.metal);
    else if (style === 'bars') for (const h of [0.12, 0.27, 0.42, 0.57, 0.72]) level(h, h + 0.035, 0.012, C.black);
    else if (style === 'solid') level(0, 0.95, 0.09, C.wall);
    else if (style === 'wood' || style === 'slats') along(0.11, (p) => post(p, 0.016, 0.95, C.wood));
    else if (style === 'spindles') along(0.11, (p) => post(p, 0.008, 0.95, C.black)); // gaps under 100 mm, as code asks of a guard
    if (posts) for (const p of [a, b]) newel(b3, p, y, style);
    level(0.945, 1.005, 0.065, C.wood);
  }
  /* Floor openings drawn as items, as rectangles in plan coordinates. */
  const VOIDS = ['floorvoid', 'floorhole'];
  function voidHoles(elements) {
    return elements.filter((el) => VOIDS.includes(el.style) && el.c).map((el) => {
      const cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
        const x = (i * el.w) / 2, y = (j * el.h) / 2;
        return { x: el.c.x + x * cos - y * sin, y: el.c.y + x * sin + y * cos };
      });
    });
  }
  /* Extensions level with the floor: not things of their own, just places where an opening is floored over. */
  const flatExtensions = (elements, holes = []) => {
    const floors = elements.filter((e) => e.style === 'floorfill' && e.c && !(e.lift > 0) && M.BOXED.includes(e.type)).map((e) => St.floorShape(e));
    return floors.map((floor) => closeSlots(floor, floors, holes)).flatMap((f) => (f.length > 4 ? triangulate(f) : [f]));
  };
  /* A floor that stops short of the far side of an opening would leave a slot nobody meant, to be seen down
     through, so that side of it is carried on across. Nothing under a foot wide is ever meant to be left open. */
  const SLOT = 0.32;
  function closeSlots(floor, floors, holes) {
    const out = floor.map((p) => ({ ...p })), turn = area(floor) < 0 ? -1 : 1;
    const open = (p) => holes.some((h) => within(p, h)) && !floors.some((f) => f !== floor && within(p, f));
    floor.forEach((a, i) => {
      const j = (i + 1) % floor.length, b = floor[j], d = G.sub(b, a), l = G.len(d);
      if (l < 1e-6) return;
      const n = { x: (d.y / l) * turn, y: (-d.x / l) * turn };
      // how wide the slot is beyond each of a few places along this side; none where it is open floor or a real well
      const gaps = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => {
        const at = (k) => G.add(G.add(a, G.mul(d, t)), G.mul(n, k));
        if (!open(at(0.012))) return 0;
        for (let k = 0.03; k <= SLOT; k += 0.01) if (!open(at(k))) return k;
        return 0;
      }).filter((g) => g > 0);
      if (gaps.length < 3) return;
      const move = G.mul(n, Math.max(...gaps) + 0.01);
      for (const k of [i, j]) out[k] = G.add(out[k], move);
    });
    return out;
  }
  const closeUp = (holes, fills) => (fills.length ? holes.flatMap((hole) => cut(hole, fills) || [hole]) : holes);

  /* Floor carried out over a stair opening. `lift` raises it into a platform, which wins headroom underneath;
     `slab` is how thick the floor framing is. */
  function floorExtension(b3, el, rooms, slab) {
    const rect = St.floorShape(el);
    // an open-plan area's flooring lies over the room's
    const room = rooms.filter((r) => within(el.c, M.ring(r))).sort((a, b) => !!a.zone - !!b.zone).pop();
    const finish = room && floorOf(room).finish;
    if (room && !(el.lift > 0)) {
      // level with a room's floor, that floor carries on across. Where the extension reaches past the room there is
      // no floor to carry on, so the same covering is laid there, a hair lower, and nothing shows between the two
      const ring = M.ring(room), inside = rect.every((p) => within(G.add(p, G.mul(G.sub(el.c, p), 0.02)), ring));
      if (inside) return;
      const mat = finish ? finish[1] : 'boards';
      const { laid } = floorOf(room);
      b3.prism(rect, -Math.max(0.012, finishOf(room, mat)), laid ? -0.004 : -0.0025, finish ? finish[0] : C.floor, { mat, flat: true, bare: true });
      if (laid) boards(b3, rect, -0.0025, laid);
      return;
    }
    const lift = el.lift > 0 ? el.lift : 0, top = lift || 0.006, under = lift - slab;
    b3.prism(rect, under, top - 0.006, '#f4f2ee', { under: true });
    const laid = room && floorOf(room).laid;
    b3.prism(rect, top - 0.006, laid ? top - 0.0015 : top, finish ? finish[0] : C.floor, { mat: finish ? finish[1] : 'boards', flat: true });
    if (laid) boards(b3, rect, top, laid);
    if (under > 0.01) rect.forEach((a, i) => { // the framed sides of a tall platform, down to the floor
      const b = rect[(i + 1) % rect.length], u = G.unit(G.sub(b, a)), n = { x: -u.y * 0.03, y: u.x * 0.03 };
      b3.prism([a, b, G.add(b, n), G.add(a, n)], 0, under, '#f4f2ee');
    });
  }
  /* The thickness of each kind of floor covering, unless the room is given its own. */
  const FINISH = { planks: 0.019, boards: 0.019, herringbone: 0.019, tile: 0.012, limestone: 0.02, marble: 0.02, deck: 0.025 };
  const finishOf = (el, mat) => (el.finish >= 0.003 && el.finish <= 0.15 ? el.finish
    : el.lay && Flooring.TYPES[el.lay.type] ? Flooring.TYPES[el.lay.type].thick : FINISH[mat && mat.startsWith('lib:') ? Lib.get(mat.slice(4))?.kind : mat] || 0);
  /* Where the steps of a staircase come through the floor, in plan coordinates. */
  function stairHoles(elements, down) {
    return elements.filter((el) => el.type !== 'room' && el.c && St.is(el) && !!(el.stair && el.stair.down) === down).flatMap((el) => {
      const flip = el.flip ? -1 : 1, cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
      return St.layout(el).steps.map((s) => s.poly.map((p) => ({ x: el.c.x + p.x * flip * cos - p.y * sin, y: el.c.y + p.x * flip * sin + p.y * cos }))).filter(big);
    });
  }

  /* The flooring of a room or area: [colour, material]. */
  function floorOf(el) {
    const kind = !(/^#[0-9a-f]{6}$/i.test(el.fill)) && root.Render && root.Render.floorKind ? root.Render.floorKind(el.label) : null;
    const picked = el.floorLib && Lib.get(el.floorLib); // a floor from the material library
    const laid = Flooring.spec(picked ? el : { ...el, floorLib: '' }, kind); // real boards or tiles
    if (laid) return { kind, laid, finish: [Flooring.shade(laid.colour, Flooring.TYPES[laid.type].joint), 'plain'] }; // what shows in its joints
    if (picked) return { kind, finish: [picked.colour, `lib:${picked.id}`] };
    const chosen = { chevron: [C.floor, 'boards'], herringbone: [C.floor, 'herringbone'], limestone: ['#d9d0bf', 'limestone'], tile: ['#ded5c6', 'tile'], marble: [C.marble, 'marble'], paleoak: ['#cbb293', 'planks'] }[el.floor];
    const finish = chosen || { wood: [C.floor, 'boards'], tile: ['#ded5c6', 'tile'], slab: ['#b9bbb8', 'slab'], grass: [C.lawn, 'grass'], deck: [C.deck, 'deck'], water: ['#bfe0ee', 'plain'] }[kind];
    return { kind, finish };
  }
  /* The strips that can lie where one floor meets another. */
  const TRANSITIONS = { brass: C.brass, oak: C.darkwood, black: C.frameblack, marble: C.marble };
  function area_(b3, up, zone, elements, height, usual, holes, rims, above) {
    const ring = without(M.ring(zone));
    if (ring.length < 3) return;
    const { kind, finish, laid } = floorOf(zone);
    const colour = finish ? finish[0] : /^#[0-9a-f]{6}$/i.test(zone.fill) ? zone.fill : null;
    if (colour) layer(b3, ring, -0.006, laid ? 0.0025 : 0.004, colour, { mat: finish && finish[1] }, holes, rims);
    if (laid) boards(b3, ring, 0.004, laid, holes);
    const strip = TRANSITIONS[zone.transition];
    if (strip) {
      // only where the area meets open floor, not where it runs along a wall
      const walls = elements.flatMap((e) => (e.type === 'room' && !e.zone ? M.ring(e).map((p, i, r) => [p, r[(i + 1) % r.length], p.t]).filter(([p]) => p.build !== 'open')
        : e.type === 'wall' ? [[e.a, e.b, e.thick]] : []));
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], mid = G.mid(a, b);
        if (walls.some(([p, q, t]) => G.dist(mid, G.projectOnSegment(mid, p, q).point) < (t || usual) / 2 + 0.08)) return;
        const u = G.unit(G.sub(b, a)), n = { x: -u.y * 0.025, y: u.x * 0.025 };
        b3.prism([G.add(a, n), G.add(b, n), G.sub(b, n), G.sub(a, n)], 0, 0.009, strip, { flat: true });
      });
    }
    if (zone.ceiling) ceiling(up, { ...zone, fill: '' }, { inner: W.faces(ring, 0.001).inner }, height, above);
  }

  /* ---------- the whole plan ---------- */

  /* `elements` are those to show, `usual` the project's wall thickness. */
  function build(elements, { height = 2.4, usual = W.DEFAULT, slab = 0.08, holes = [], rims = holes, above = [], under = false, upper = null, open = [], shaft = 0, flights = [], lids = [], lidTop = 0 } = {}) {
    const b3 = builder(), up = builder();
    elements = Kitchen.flush(elements); // cabinets nearly in line are drawn flush
    const met = Kitchen.joins(elements, height); // which cabinets share a countertop, and where a sink is set in one
    b3.floorAngle = Flooring.houseAngle(elements);
    const fills = flatExtensions(elements, holes);
    holes = closeUp(holes, fills);
    rims = closeUp(rims, fills);
    const openings = elements.filter((e) => OPENINGS.includes(e.type));
    // stairs going down from this floor, or coming up to it, which nothing built here may close off
    const ways = St ? [...flights, ...elements.filter((e) => e.c && St.is(e) && e.stair && e.stair.down).map((el) => ({ el }))]
      .map(({ el, climb }) => { const plan = St.layout(climb ? { ...el, tall: el.tall > 0 ? el.tall : climb } : el); return { el, plan, climb: climb || plan.height }; }) : [];
    // the height off this floor that must stay open over an outline: 1.95 m above the nosings under it
    const walked = ways.map((w) => ({ ...w, plan: St.narrowed(w.plan) }));
    b3.below = ways.length ? (poly) => walked.reduce((most, w) => {
      const hit = St.under(w.el, w.plan, poly);
      return hit ? Math.max(most, hit.high - w.climb + 1.95) : most;
    }, 0) : null;
    const below = ways.length ? JSON.stringify(walked.map((w) => [w.el, w.climb])) : ''; // what must be kept clear over stairs
    const roomAt = (p) => elements.find((e) => e.type === 'room' && !e.zone && G.pointInPolygon(p, M.ring(e)));

    // open-plan areas: their own flooring laid over the room's, their own ceiling cut into it
    const zones = elements.filter((e) => e.type === 'room' && e.zone);
    const zoneRoofs = zones.filter((z) => z.ceiling).flatMap((z) => triangulate(without(M.ring(z))));
    const seams = Kitchen.seams(elements), touching = new Set(seams.flatMap((s) => [s.a, s.b])), ranges = new Map();
    for (let el of elements) {
      b3.pane = el.type === 'room' ? '' : el.glass || '';
      const wood = /^#[0-9a-f]{6}$/i.test(el.cabColour) ? el.cabColour : C.wood; // a sunk panel and fluting are shades of it
      const laid = el.cabLib && Lib.get(el.cabLib) ? `lib:${el.cabLib}` : el.cabMat; // a library material wins
      b3.face = laid ? { mat: laid, colours: new Set([1, 0.94, 0.95].map((q) => (q === 1 ? wood : `#${[1, 3, 5].map((i) => Math.round(parseInt(wood.slice(i, i + 2), 16) * q).toString(16).padStart(2, '0')).join('')}`))) } : null;
      if (el.type === 'room' && !el.zone) {
        const corners = M.ring(el);
        const f = W.faces(corners, usual);
        // a floor chosen for the room wins over the one its name suggests
        const { kind, finish, laid } = floorOf(el);
        const top = finish ? finish[0] : /^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : C.floor;
        const mat = finish ? finish[1] : undefined, outer = without(W.ring(f.outer));
        const thick = Math.min(finishOf(el, mat || matName(top)), slab - 0.005);
        if (thick > 0) { // the covering has its own thickness, on the floor's structure
          layer(b3, outer, -slab, -thick, under ? C.wall : C.ground, { under }, holes, rims);
          layer(b3, outer, -thick, laid ? -0.0015 : 0, top, { mat }, holes, rims);
        } else layer(b3, outer, -slab, laid ? -0.0015 : 0, under ? C.wall : C.ground, { top, mat, under }, holes, rims);
        if (laid) boards(b3, outer, 0, laid, holes);
        // a double-height room runs up through the floor above; where that floor has a room over it, its walls carry on
        const up2 = upper || { slab: Fl.SLAB.upper, height, covered: () => false };
        const roof = el.double ? height + up2.slab + up2.height : height;
        const walls = el.double && up2.covered(el) ? height + up2.slab : roof;
        corners.forEach((p, i) => {
          const q = corners[(i + 1) % corners.length];
          if (p.build === 'open') return;
          wallRun(b3, p, q, [f.inner[i], f.outer[i]], f.walls[i].t, walls, openings,
            !OUTSIDE.includes(kind), OUTSIDE.includes(kind) ? {} : { ...trimOf(el), face: wallFinish(el), tiles: wallTiles(el) }, p.build, false, p.high);
        });
        ceiling(up, el, f, roof, el.double ? [] : [...above, ...zoneRoofs], openings.filter((o) => o.style === 'gablewall'), b3);
      } else if (el.type === 'wall') {
        wallRun(b3, el.a, el.b, W.freeFaces(el, elements, usual), el.thick || usual, height, openings, false, { face: wallFinish(el), tiles: wallTiles(el) }, el.build, true, el.high);
      } else if (el.type === 'curve') {
        const line = M.outline(el), t = el.thick || usual;
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1], b = line[i];
          const u = G.unit(G.sub(b, a)), n = { x: (-u.y * t) / 2, y: (u.x * t) / 2 };
          wallRun(b3, a, b, [[G.add(a, n), G.add(b, n)], [G.sub(a, n), G.sub(b, n)]], t, height, openings, false, { face: wallFinish(el), tiles: wallTiles(el) }, el.build, true, el.high);
        }
      } else if (M.BOXED.includes(el.type) && el.style === 'floorfill') {
        floorExtension(b3, el, elements.filter((e) => e.type === 'room'), slab);
      } else if (M.BOXED.includes(el.type)) {
        // a blind hung inside a window follows that window wherever it goes
        if (el.style === 'curtain' && el.unit && el.unit.curtain && el.unit.curtain.mount === 'inside') el = insideMount(el, elements, usual, height).el || el;
        const run = met.get(el.id);
        if (run && run.top) el = { ...run.top, ...el }; // a cabinet added to a run takes that run's countertop
        const thick = el.topThick >= 0.01 && el.topThick <= 0.15 ? el.topThick : 0, stone = D.TOPS[el.counter];
        if (thick || stone) b3.worktop = { base: el.lift > 0 ? el.lift : 0, th: thick, colour: stone && stone[0], mat: stone && stone[1] };
        const from = [b3.lines.length, b3.trimLines.length];
        const room = St && St.is(el) && roomAt(el.c);
        b3.room = room ? trimOf(room) : null;
        const piece = met.has(el.id) ? { ...el, join: met.get(el.id) } : el;
        // stairs and railings depend on what is round them, and loaded models may not have arrived yet
        if (el.model || (St && St.is(el)) || /rail|fence|guard|post/.test(el.style || '')) sized(b3, piece, height);
        else pieces.draw(b3, `${below}|${height}|${JSON.stringify(piece)}`, () => sized(b3, piece, height));
        if (touching.has(el.id)) ranges.set(el.id, [b3.lines, b3.trimLines].map((v, i) => Object.assign([from[i], v.length], { lines: v })));
        b3.worktop = null;
      }
    }
    b3.unseam(seams, ranges);
    b3.inkCorners();
    // with the floor below out of sight, a stair going down is given the sides and bottom of its well
    const wells = shaft > 0 ? stairHoles(elements, true) : [];
    for (const [p, q] of outlineOf(wells)) {
      const u = G.unit(G.sub(q, p)), n = { x: -u.y * 0.02, y: u.x * 0.02 };
      const out = inAny(G.add(G.mid(p, q), n), wells) ? G.mul(n, -1) : n;
      b3.prism([p, q, G.add(q, out), G.add(p, out)], -shaft, -0.02, C.wall, { bare: true });
      b3.line(p, q, -shaft);
    }
    for (const step of wells) b3.prism(step, -shaft - 0.04, -shaft - 0.02, C.ground, { flat: true, bare: true });
    // over stairs that climb to nothing drawn, the well is walled and closed, so no sky shows; part of the ceiling
    for (const [p, q] of outlineOf(lids)) {
      const u = G.unit(G.sub(q, p)), n = { x: -u.y * 0.02, y: u.x * 0.02 };
      const out = inAny(G.add(G.mid(p, q), n), lids) ? G.mul(n, -1) : n;
      up.prism([p, q, G.add(q, out), G.add(p, out)], height, lidTop, C.wall, { bare: true });
      up.line(p, q, height);
      up.line(p, q, lidTop);
    }
    for (const step of lids) up.prism(step, lidTop, lidTop + 0.02, C.ceiling, { flat: true, bare: true });
    b3.face = null;
    for (const el of openings) { b3.pane = el.glass || ''; filling(b3, el, height, hostOf(el, elements, usual)); }
    b3.pane = '';
    for (const zone of zones) area_(b3, up, zone, elements, height, usual, holes, rims, above);
    /* A flight going up from this floor may sit right over the opening: the guard stops where its lower steps are,
       so it never runs across them, and carries on where they are high enough to fall in under. */
    const rising = St ? elements.filter((e) => e.c && St.is(e) && !(e.stair && e.stair.down)).map((el) => ({ el, plan: St.layout(el) })) : [];
    const taken = (p) => {
      const square = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: p.x + i * 0.07, y: p.y + j * 0.07 }));
      return rising.some((w) => { const hit = St.under(w.el, w.plan, square); return hit && hit.high < 1.15; });
    };
    const clearOfStairs = (a, b) => {
      if (!rising.length) return [[a, b]];
      const n = Math.max(1, Math.ceil(G.dist(a, b) / 0.05)), at = (i) => G.add(a, G.mul(G.sub(b, a), i / n)), out = [];
      for (let i = 0, from = -1; i <= n + 1; i++) {
        const free = i <= n && !taken(at(i));
        if (free && from < 0) from = i;
        else if (!free && from >= 0) { if (G.dist(at(from), at(i - 1)) >= 0.2) out.push([at(from), at(i - 1)]); from = -1; }
      }
      return out;
    };
    // the guard round a stair opening, to match the stairs: every side but where you step off, and where a wall is
    const guards = [], standing = [...(b3.posts || [])];
    for (const way of ways) if (!way.el.stair || !way.el.stair.down) { // the head of a flight from below stands up through this floor
      for (const p of St.newels(way.plan || St.layout(way.el))) if (p.z >= (way.plan || St.layout(way.el)).height - 0.05) {
        const q = St.place(way.el, p);
        standing.push({ x: q.x, y: q.y, lo: -0.2, hi: 1.03 });
      }
    }
    for (const way of ways) {
      const { el, plan } = way;
      if (!el.stair || !el.stair.guard) continue;
      const flip = el.flip ? -1 : 1, cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
      const onPlan = (p) => ({ x: el.c.x + p.x * flip * cos - p.y * sin, y: el.c.y + p.x * flip * sin + p.y * cos });
      const last = plan.steps.filter((q) => q.k === Math.max(...plan.steps.map((o) => o.k)));
      const heads = last.map((q) => (q.left ? [q.left[q.left.length - 1], q.right[q.right.length - 1]].map(onPlan) : null)).filter(Boolean);
      const near = elements.flatMap((e) => (e.type === 'room' && !e.zone ? M.ring(e).map((p, i, r) => [p, r[(i + 1) % r.length]]).filter(([p]) => p.build !== 'open')
        : e.type === 'wall' ? [[e.a, e.b]] : []));
      const off = (m, p, q) => G.dist(m, G.projectOnSegment(m, p, q).point);
      const runs = outlineOf(plan.steps.map((o) => o.poly.map(onPlan)).filter(big)).filter(([p, q]) => {
        const middle = G.mid(p, q);
        return !(heads.some(([a, b]) => off(middle, a, b) < 0.08) || near.some(([a, b]) => off(middle, a, b) < 0.25) || inAny(middle, fills));
      });
      // the short lengths beside each step are joined up, so posts stand only at the ends and corners
      const joins = (a, b) => G.dist(a[1], b[0]) < 0.01 && G.dot(G.unit(G.sub(a[1], a[0])), G.unit(G.sub(b[1], b[0]))) > 0.999;
      for (let again = true; again;) {
        again = false;
        for (let i = 0; i < runs.length && !again; i++) for (let j = 0; j < runs.length && !again; j++) {
          const a = runs[i];
          let b = i === j ? null : runs[j];
          if (b && G.dist(a[1], b[1]) < 0.01) b = [b[1], b[0]]; // drawn the other way round
          if (b && joins(a, b)) { runs[i] = [a[0], b[1]]; runs.splice(j, 1); again = true; }
          else if (b && G.dist(a[0], runs[j][0]) < 0.01 && joins([a[1], a[0]], runs[j])) { runs[i] = [a[1], runs[j][1]]; runs.splice(j, 1); again = true; }
        }
      }
      // a rail that stops just short of a wall leaves a slot to fall through, so it is carried on to the wall
      const walls = elements.flatMap((e) => (e.type === 'room' && !e.zone ? M.ring(e).map((p, i, r) => [p, r[(i + 1) % r.length], p.t || usual]).filter(([p]) => p.build !== 'open')
        : e.type === 'wall' ? [[e.a, e.b, e.thick || usual]] : []));
      const toWall = (from, u) => walls.reduce((best, [a, b, t]) => {
        const d = G.sub(b, a), across = G.cross(u, d);
        if (Math.abs(across) < 1e-6) return best;
        const s = G.cross(G.sub(a, from), d) / across, k = G.cross(G.sub(a, from), u) / across;
        const gap = s - t / 2 / Math.max(0.3, Math.abs(across) / G.len(d));
        return k >= -0.02 && k <= 1.02 && gap > -0.02 && gap < best ? gap : best;
      }, Infinity);
      const meets = (p, i) => runs.some((r, j) => j !== i && r.some((q) => G.dist(p, q) < 0.02));
      runs.forEach((run, i) => [0, 1].forEach((end) => {
        const from = run[end], u = G.unit(G.sub(from, run[1 - end])), gap = toWall(from, u);
        if (gap > 0.02 && gap <= 0.6 && !meets(from, i)) runs[i][end] = G.add(from, G.mul(u, gap));
      }));
      for (const run of runs) for (const [p, q] of clearOfStairs(...run)) guards.push({ a: p, b: q, style: plan.o.style });
    }
    // a rail round a double-height opening, wherever this floor has no wall to stop you
    if (open.length) {
      const near = elements.flatMap((e) => (e.type === 'room' && !e.zone ? M.ring(e).map((p, i, r) => [p, r[(i + 1) % r.length]]).filter(([p]) => p.build !== 'open')
        : e.type === 'wall' ? [[e.a, e.b]] : []));
      for (const ring of open) ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], middle = G.mid(a, b);
        if (!near.some(([p, q]) => G.dist(middle, G.projectOnSegment(middle, p, q).point) < 0.3)) for (const [p, q] of clearOfStairs(a, b)) guards.push({ a: p, b: q, style: 'spindles' });
      });
    }
    const joined = joinRuns(guards, standing);
    for (const run of joined.runs) railing(b3, run.a, run.b, 0, run.style, false);
    for (const post of joined.posts) newel(b3, post.p, 0, post.style);

    let min = [Infinity, 0, Infinity], max = [-Infinity, 0, -Infinity];
    for (const { data, length } of [b3.solid, b3.clear]) {
      for (let i = 0; i < length; i += 10) {
        for (let k = 0; k < 3; k++) { const v = data[i + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
      }
    }
    if (!Number.isFinite(min[0])) { min = [-3, 0, -3]; max = [3, 0, 3]; }
    // the middle of each room, nearest first, for standing in and walking through
    const spots = [];
    for (const el of elements) {
      if (el.type !== 'room') continue;
      const ring = M.ring(el);
      if (ring.length) spots.push([ring.reduce((t, p) => t + p.x, 0) / ring.length, ring.reduce((t, p) => t + p.y, 0) / ring.length]);
    }
    const route = spots.length ? [spots.shift()] : [];
    while (spots.length) {
      const from = route[route.length - 1];
      let best = 0;
      spots.forEach((p, i) => { if (Math.hypot(p[0] - from[0], p[1] - from[1]) < Math.hypot(spots[best][0] - from[0], spots[best][1] - from[1])) best = i; });
      route.push(spots.splice(best, 1)[0]);
    }
    return { panes: b3.panes, handles: b3.handles, plates: b3.plates, shelves: b3.shelves, walk: Walk.make(elements, usual), spots: route, solid: b3.solid.packed(), clear: b3.clear.packed(), lines: b3.lines.packed(),
      clearLines: b3.clearLines.packed(), trimLines: b3.trimLines.packed(), ceiling: up.solid.packed(), ceilingLines: up.lines.packed(), ceilingAt: height, min, max };
  }

  /* Where a piece really starts and ends, off the floor, as it is drawn; null when nothing of it stands up. */
  function offFloor(el, ceiling = 2.4) {
    const b3 = builder();
    sized(b3, el, ceiling);
    let low = Infinity, high = -Infinity;
    for (const v of [b3.solid, b3.clear]) for (let i = 1; i < v.length; i += 10) { const y = v.data[i]; if (y < low) low = y; if (y > high) high = y; }
    return high >= low ? { low, high } : null;
  }

  /* Whether an item has a countertop whose thickness can be chosen. */
  function hasTop(el) {
    if (!M.BOXED.includes(el.type) || St.is(el)) return false;
    const b3 = builder();
    b3.worktop = { base: el.lift > 0 ? el.lift : 0, th: el.topThick || 0.04 };
    thing(b3, el, 2.4);
    // a top of another material is not seen by its colour, so these two are named
    return !!b3.sawTop || el.style === 'kisland' || (el.style === 'kunit' && ((el.unit || {}).kind || 'base') === 'base' && (el.unit || {}).front !== 'garage');
  }

  /* The steps of these flights as places to stand: each one's outline on the plan and its height off the floor
     being walked. `from` is the height of the floor they stand on; `climb` what a flight going up there rises. */
  function treadsOf(elements, from, climb) {
    return elements.filter((el) => el.type !== 'room' && el.c && St && St.is(el)).flatMap((el) => {
      const plan = St.layout(climb > 0 && !(el.tall > 0) && !(el.stair && el.stair.down) ? { ...el, tall: climb } : el);
      const flip = el.flip ? -1 : 1, cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
      const foot = from - (el.stair && el.stair.down ? plan.height : 0);
      return plan.steps.map((s) => ({ y: foot + s.k * plan.rise, ring: s.poly.map((p) => ({ x: el.c.x + p.x * flip * cos - p.y * sin, y: el.c.y + p.x * flip * sin + p.y * cos })) }));
    });
  }

  /* Several floors, one above another. The floor being drawn sits at height 0, so walking works on it.
     `show` is 'this' floor, 'up' to this floor, or 'all'. `seen(floor)` gives a floor's visible elements.
     `peek` adds the floor above, to be looked up into from inside. */
  /* Where the lights are, for the realistic look: every lamp, pendant and chandelier on the plan, and a spread of
     pot lights in each ceiling. Each is [x, height, z, strength]; a strength under 1 marks a pot light. */
  // each lamp remembers the plan item it came from, for renderers that describe it as a fixture
  const fixture = (lamp, from) => Object.assign(lamp, { from });
  const LIT = /pendant|chandelier|lamp|sconce|light bar|vanity light|flush|ceiling light/i;
  // `mode`: 'hybrid' gives a room with fittings of its own only those; 'auto' adds pot lights everywhere;
  // 'actual' never adds any
  function lampsOf(elements, height, rise, mode = 'hybrid') {
    const out = [];
    const Lighting = root.Lighting || (typeof require === 'function' ? require('./lighting.js') : null);
    const fitting = (e) => !!(e.c && ((Lighting && Lighting.spec(e)) || LIT.test(`${e.item || ''} ${e.style === 'model' ? '' : e.style || ''}`)));
    const overhead = elements.filter((e) => fitting(e) && !/lamp/i.test(`${e.item || ''} ${e.style || ''}`));
    for (const e of elements) {
      if (fitting(e)) {
        const tall = e.tall > 0 ? e.tall : 0.4;
        const y = e.lift > 0 ? e.lift + tall * 0.35 : /floor/i.test(e.item || '') ? 1.45 : /table|desk|bedside/i.test(e.item || '') ? 0.95 : height - 0.45;
        out.push(fixture([e.c.x, rise + Math.min(y, height - 0.15), e.c.y, 1.25], e));
      }
      if (e.type !== 'room' || ceilingOf(e) === 'none' || mode === 'actual') continue;
      const ring = M.ring(e);
      if (mode === 'hybrid' && overhead.some((l) => within(l.c, ring))) continue;
      const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
      const wide = Math.max(...xs) - x0, deep = Math.max(...ys) - y0;
      if (wide * deep < 1.5) continue;
      const nx = Math.max(1, Math.round(wide / 1.7)), ny = Math.max(1, Math.round(deep / 1.7));
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          const p = { x: x0 + (wide * (i + 0.5)) / nx, y: y0 + (deep * (j + 0.5)) / ny };
          if (within(p, ring)) out.push(fixture([p.x, rise + height - 0.03, p.y, 0.6], e));
        }
      }
    }
    return out;
  }

  /* A ground floor set above the yard: the foundation that shows under it, and steps down from each outside door.
     `floor` is the height of its floor, `grade` that of the yard, `under` the windows of the storey below (left
     clear). Returns what to draw, the steps to walk on and the outline of the house. */
  function raisedUp(elements, floor, grade, usual, under = [], levelAt = () => grade, covered = []) {
    const b3 = builder();
    const rings = outline(elements, usual);
    const inHouse = (p) => rings.some((r) => within(p, r));
    const slabAt = (a, b, out, from, to, top, colour, foot = grade) => b3.prism(
      [G.add(a, G.mul(out, from)), G.add(b, G.mul(out, from)), G.add(b, G.mul(out, to)), G.add(a, G.mul(out, to))], foot, top, colour, { mat: 'slab' });
    for (const ring of rings) {
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], long = G.dist(a, b);
        if (long < 0.05) return;
        const u = G.unit(G.sub(b, a));
        let out = { x: -u.y, y: u.x };
        if (inHouse(G.add(G.mul(G.add(a, b), 0.5), G.mul(out, 0.08)))) out = G.mul(out, -1);
        // worked along in short pieces, so that where another room carries on there is no wall between them
        const gaps = under.map((w) => ({ ...w, at: [w.a, w.b].map((p) => ({ s: G.dot(G.sub(p, a), u), d: Math.abs(G.cross(u, G.sub(p, a))) })) }))
          .filter(({ at: [p, q], high }) => p.d < 0.5 && q.d < 0.5 && high > grade + 0.05).map(({ at: [p, q], low, high }) => ({ from: Math.max(0, Math.min(p.s, q.s)), to: Math.min(long, Math.max(p.s, q.s)), low, high }));
        const open = (s) => !inHouse(G.add(G.add(a, G.mul(u, s)), G.mul(out, 0.08))) && !gaps.some((g) => s > g.from && s < g.to);
        for (const g of gaps) { // concrete under the window, and over it
          if (g.to - g.from < 0.05) continue;
          const p = G.add(a, G.mul(u, g.from)), q = G.add(a, G.mul(u, g.to));
          if (g.low > grade + 0.01) slabAt(p, q, out, 0.004, 0.03, Math.min(g.low, floor - 0.004), C.paving);
          if (g.high < floor - 0.02) slabAt(p, q, out, 0.004, 0.03, floor - 0.004, C.paving, g.high);
        }
        const n = Math.max(1, Math.ceil(long / 0.05));
        let start = -1;
        for (let k = 0; k <= n; k++) {
          const on = k < n && open((long * (k + 0.5)) / n);
          if (on && start < 0) start = k;
          if (!on && start >= 0) {
            slabAt(G.add(a, G.mul(u, (long * start) / n)), G.add(a, G.mul(u, (long * k) / n)), out, 0.004, 0.03, floor - 0.004, C.paving);
            start = -1;
          }
        }
      });
    }
    const treads = [];
    for (const d of elements) {
      if (!['door', 'sliding'].includes(d.type) || d.style === 'garage' || !d.a || !d.b) continue;
      const u = G.unit(G.sub(d.b, d.a)), mid = G.mul(G.add(d.a, d.b), 0.5);
      let out = { x: -u.y, y: u.x };
      const one = inHouse(G.add(mid, G.mul(out, 0.45))), two = inHouse(G.sub(mid, G.mul(out, 0.45)));
      if (one === two) continue; // a door between two rooms, or nowhere near one
      if (one) out = G.mul(out, -1);
      let face = 0;
      while (face < 0.45 && inHouse(G.add(mid, G.mul(out, face)))) face += 0.01;
      if (covered.some((r) => within(G.add(mid, G.mul(out, face + 0.3)), r))) continue; // a porch is the landing here
      const half = G.dist(d.a, d.b) / 2 + 0.15, a = G.sub(mid, G.mul(u, half)), b = G.add(mid, G.mul(u, half));
      // the steps reach the ground in front of this door
      const foot = levelAt(mid), high = floor - foot, count = Math.max(1, Math.ceil(high / 0.19)), rise = high / count;
      if (high <= 0.03) continue;
      let from = face + 0.03;
      for (let i = 0; i < count; i++) { // the landing by the door, then each step down
        const to = from + (i ? 0.28 : 0.95), top = floor - 0.02 - i * rise;
        if (top - foot < 0.03) break;
        slabAt(a, b, out, from, to, top, C.paving, foot);
        const back = i ? from : -0.05; // the landing is walked on right from the doorway
        treads.push({ y: top, ring: [G.add(a, G.mul(out, back)), G.add(b, G.mul(out, back)), G.add(b, G.mul(out, to)), G.add(a, G.mul(out, to))] });
        from = to;
      }
    }
    return { built: { solid: b3.solid.packed(), clear: b3.clear.packed(), lines: b3.lines.packed() }, treads, rings };
  }

  /* A porch or balcony at floor level (porch.js): boards, posts down to the ground, steps and a guard whose
     pickets are close enough that the gap between them stays under 100 mm. */
  function porched(plan) {
    const b3 = builder(), TIMBER = C.darkwood;
    const along = (a, b, y0, y1, wide, colour) => {
      const u = G.unit(G.sub(b, a)), n = G.mul({ x: -u.y, y: u.x }, wide / 2);
      b3.prism([G.add(a, n), G.add(b, n), G.sub(b, n), G.sub(a, n)], y0, y1, colour, { flat: true });
    };
    // garden steps have no platform, and are of paving rather than boards
    const colour = plan.ring ? C.deck : C.paving, mat = plan.ring ? 'deck' : 'slab';
    if (plan.ring) b3.prism(plan.ring, plan.under, plan.top, colour, { mat });
    for (const s of plan.steps) b3.prism(s.ring, Math.min(s.foot, s.top - 0.04), s.top, colour, { mat });
    for (const p of plan.posts) {
      const h = p.size / 2;
      along({ x: p.c.x - h, y: p.c.y }, { x: p.c.x + h, y: p.c.y }, p.foot, p.top, p.size, TIMBER);
    }
    for (const r of plan.rails) {
      const long = G.dist(r.a, r.b), u = G.unit(G.sub(r.b, r.a)), top = plan.top + plan.guard;
      const at = (s) => G.add(r.a, G.mul(u, s));
      along(r.a, r.b, top - 0.05, top, 0.07, TIMBER);
      along(r.a, r.b, plan.top + 0.07, plan.top + 0.11, 0.04, TIMBER);
      const bays = Math.max(1, Math.ceil(long / 1.8));
      for (let k = 0; k <= bays; k++) {
        const s = Math.min(long - 0.045, Math.max(0.045, (long * k) / bays));
        along(at(s - 0.045), at(s + 0.045), plan.top, top - 0.05, 0.09, TIMBER);
      }
      const pickets = Math.floor(long / 0.125);
      for (let k = 1; k <= pickets; k++) {
        const s = (long * k) / (pickets + 1);
        along(at(s - 0.016), at(s + 0.016), plan.top + 0.11, top - 0.05, 0.032, TIMBER);
      }
    }
    const solid = b3.solid.packed();
    for (let i = 9; i < solid.length; i += 10) if (solid[i] >= 1) solid[i] += Site ? Site.OUTDOORS : 0; // lit by the sky
    const none = new Float32Array(0); // a porch adds nothing to the ceilings
    return { solid, clear: b3.clear.packed(), lines: b3.lines.packed(), clearLines: none, trimLines: none, ceiling: none, ceilingLines: none };
  }

  /* Where the ground rises above the yard's lowest level, it is banked up against the house: at each place on the
     wall it reaches the level given for the ground there, and falls away at one in two. The foundation, and any
     window below that level, is covered just as far as the ground would cover it. */
  /* An outside stairwell: landing, steps, walls holding the soil back and, over a 600 mm drop, a rail. */
  function stairPit(b3, w, here) {
    const colour = Grade.MATERIALS[w.stair.material], foot = w.floorY - here, ground = w.ground - here, top = ground + 0.1;
    const ring = w.ring, centre = { x: ring.reduce((t, p) => t + p.x, 0) / ring.length, y: ring.reduce((t, p) => t + p.y, 0) / ring.length };
    b3.prism(ring, foot - 0.1, foot, '#b9b6ae', { flat: true });
    for (const step of w.steps) b3.prism(step.ring, foot, foot + step.top, '#b9b6ae', { flat: true });
    for (let i = 1; i < ring.length; i++) { // every edge but the one against the house
      if (i === w.open) continue; // the steps come out here
      const a = ring[i], b = ring[(i + 1) % ring.length], dir = G.unit(G.sub(b, a));
      let n = { x: -dir.y, y: dir.x };
      if (G.dot(n, G.sub(G.mid(a, b), centre)) < 0) n = G.mul(n, -1);
      b3.prism([a, b, G.add(b, G.mul(n, 0.2)), G.add(a, G.mul(n, 0.2))], foot - 0.1, top, colour, { flat: true });
      if (ground - foot <= 0.6) continue;
      const mid = (p) => G.add(p, G.mul(n, 0.1)), long = G.dist(a, b), posts = Math.max(1, Math.ceil(long / 1.2));
      const bar = (p, q, y0, y1, wide) => b3.prism([G.add(p, G.mul(n, -wide)), G.add(q, G.mul(n, -wide)), G.add(q, G.mul(n, wide)), G.add(p, G.mul(n, wide))], y0, y1, '#2f3234', { flat: true });
      for (let k = 0; k <= posts; k++) { const p = mid(G.add(a, G.mul(dir, (long * k) / posts))); bar(p, G.add(p, G.mul(dir, 0.04)), top, ground + 1.07, 0.02); }
      bar(mid(a), mid(b), ground + 1.03, ground + 1.07, 0.025);
    }
  }

  /* The window wells dug beside this house: walls in the chosen material from a gravel floor to just above the
     ground, and a cover where one is chosen. `here` is the level the scene stands at. */
  function welled(found, here) {
    const b3 = builder();
    for (const w of found) {
      if (!w.dug) continue;
      if (w.stair) { stairPit(b3, w, here); continue; }
      const colour = Grade.MATERIALS[w.well.material], foot = w.floorY - here, top = w.ground - here + 0.1;
      const ring = w.ring, centre = { x: ring.reduce((t, p) => t + p.x, 0) / ring.length, y: ring.reduce((t, p) => t + p.y, 0) / ring.length };
      b3.prism(ring, foot - 0.06, foot, '#8f8a80', { flat: true });
      for (let i = 1; i < ring.length; i++) { // every edge but the one against the house
        const a = ring[i], b = ring[(i + 1) % ring.length], dir = G.unit(G.sub(b, a));
        let n = { x: -dir.y, y: dir.x };
        if (G.dot(n, G.sub(G.mid(a, b), centre)) < 0) n = G.mul(n, -1);
        b3.prism([a, b, G.add(b, G.mul(n, 0.06)), G.add(a, G.mul(n, 0.06))], foot - 0.06, top, colour, { flat: true });
      }
      if (w.well.cover) {
        const u = { x: w.way.y, y: -w.way.x };
        for (let s = -w.half - w.well.side + 0.06; s < w.half + w.well.side; s += 0.12) { // bars from the house to the rim
          const from = G.add(G.add(w.mid, G.mul(u, s)), G.mul(w.way, w.face));
          const reach = w.well.shape === 'round' ? w.well.out * Math.sqrt(Math.max(0, 1 - (s / (w.half + w.well.side)) ** 2)) : w.well.out;
          b3.prism([from, G.add(from, G.mul(u, 0.015)), G.add(G.add(from, G.mul(u, 0.015)), G.mul(w.way, reach)), G.add(from, G.mul(w.way, reach))], top, top + (w.well.cover === 'dome' ? 0.06 : 0.015), w.well.cover === 'dome' ? '#c9d6da' : '#3f4245', { flat: true });
        }
      }
    }
    const solid = b3.solid.packed();
    for (let i = 9; i < solid.length; i += 10) if (solid[i] >= 1) solid[i] += Site ? Site.OUTDOORS : 0; // lit by the sky, not as a room
    return { solid, clear: b3.clear.packed(), lines: b3.lines.packed() };
  }

  /* A flat surface laid over uneven ground: cut into pieces no more than `most` across, and each corner of them set
     down on the ground under it. An edge is always halved the same way, so neighbouring pieces do not come apart.
     A deck is not one of these: it is built level. */
  const DRAPED = ['lawn', 'paving', 'pavers', 'gravel', 'driveway', 'parking', ...Object.keys(SURFACES)];
  function drape(built, heightAt, most = 0.5) {
    const over = (list, corners) => {
      const out = [], size = 10;
      const between = (a, b) => a.map((v, k) => (v + b[k]) / 2);
      const far = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
      const lay = (shape) => {
        let worst = -1, long = most;
        for (let i = 0; i < (corners === 3 ? 3 : 1); i++) {
          const d = far(shape[i], shape[(i + 1) % corners]);
          if (d > long) { long = d; worst = i; }
        }
        if (worst < 0) {
          for (const v of shape) { out.push(...v); out[out.length - size + 1] += heightAt({ x: v[0], y: v[2] }); }
          return;
        }
        const a = shape[worst], b = shape[(worst + 1) % corners], mid = between(a, b);
        if (corners === 2) { lay([a, mid]); lay([mid, b]); return; }
        const c = shape[(worst + 2) % 3];
        lay([a, mid, c]); lay([mid, b, c]);
      };
      for (let i = 0; i < list.length; i += size * corners) lay(Array.from({ length: corners }, (_, k) => Array.from(list.slice(i + k * size, i + (k + 1) * size))));
      return new Float32Array(out);
    };
    const laid = { ...built };
    for (const key of ['solid', 'clear', 'ceiling']) if (built[key]) laid[key] = over(built[key], 3);
    for (const key of ['lines', 'clearLines', 'trimLines', 'ceilingLines']) if (built[key]) laid[key] = over(built[key], 2);
    return laid;
  }

  /* The outer faces of the house's rooms: where the yard begins. */
  const outline = (elements, usual) => elements.filter((e) => e.type === 'room' && !e.zone).map((e) => without(W.ring(W.faces(M.ring(e), usual || W.DEFAULT).outer))).filter((r) => r.length > 2);

  function banks(elements, usual, levelAt, low, colour, gaps = []) {
    const b3 = builder();
    const rings = elements.filter((e) => e.type === 'room' && !e.zone).map((e) => without(W.ring(W.faces(M.ring(e), usual || W.DEFAULT).outer))).filter((r) => r.length > 2);
    const inHouse = (p) => rings.some((r) => within(p, r));
    const at = (p, y) => [p.x, y, p.y];
    const down = (p, out) => { const h = levelAt(p); return [at(p, h), at(G.add(p, G.mul(out, Math.max(0.05, (h - low) * 2))), low)]; };
    const face = (pts) => b3.quad(pts, colour, 1, true, false, 'lawn');
    for (const ring of rings) {
      const outs = ring.map((a, i) => {
        const b = ring[(i + 1) % ring.length], u = G.unit(G.sub(b, a)), n = { x: -u.y, y: u.x };
        return inHouse(G.add(G.mid(a, b), G.mul(n, 0.08))) ? G.mul(n, -1) : n;
      });
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], long = G.dist(a, b), out = outs[i];
        if (long < 0.05) return;
        const pieces = Math.max(1, Math.ceil(long / 0.8));
        for (let k = 0; k < pieces; k++) {
          const p = G.add(a, G.mul(G.sub(b, a), k / pieces)), q = G.add(a, G.mul(G.sub(b, a), (k + 1) / pieces));
          if (inHouse(G.add(G.mid(p, q), G.mul(out, 0.08)))) continue; // another room carries on here
          if (Math.max(levelAt(p), levelAt(q)) - low < 0.03) continue;
          if (gaps.some((g) => within(G.add(G.mid(p, q), G.mul(out, 0.12)), g))) continue; // a window well stands here
          const [pTop, pFoot] = down(p, out), [qTop, qFoot] = down(q, out);
          face([pTop, qTop, qFoot, pFoot]);
        }
        // the ground carried round an outside corner
        const before = outs[(i + ring.length - 1) % ring.length];
        if (levelAt(a) - low >= 0.03 && !inHouse(G.add(a, G.mul(G.add(before, out), 0.08)))) {
          const [top, one] = down(a, before), [, two] = down(a, out);
          face([top, one, two, top]);
        }
      });
    }
    return { solid: underSky(b3.solid.packed()), clear: b3.clear.packed(), lines: b3.lines.packed() };
  }

  /* The outline of the house, taken generously (round every wall and room), and whether a piece stands clear of
     it on the yard's own ground. */
  function yardTest(elements) {
    const points = elements.flatMap((e) => (e.type === 'room' && !e.zone ? M.ring(e) : e.type === 'wall' && e.a ? [e.a, e.b] : []));
    if (!elements.some((e) => e.type === 'room' && !e.zone)) return null;
    const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
    const half = (list) => list.reduce((out, p) => {
      while (out.length > 1 && G.cross(G.sub(out[out.length - 1], out[out.length - 2]), G.sub(p, out[out.length - 2])) <= 0) out.pop();
      out.push(p);
      return out;
    }, []).slice(0, -1);
    const hull = [...half(sorted), ...half([...sorted].reverse())];
    const fixed = ['room', 'wall', 'curve', 'door', 'sliding', 'opening', 'window', 'stairs', 'label', 'text', 'measure', 'image'];
    return (e) => !!e.c && !fixed.includes(e.type) && !(St && St.is(e)) && !(e.lift > 0.2) && !within(e.c, hull);
  }

  /* The floors other than the one being worked on, as last built: an edit to one floor leaves the others exactly as
     they were, so they are not built again. A floor is known by everything that went into building it; anything that
     changes from outside (a model arriving) is told to `forgetFloors`. */
  const floorBuilds = new Map();
  const forgetFloors = () => floorBuilds.clear();
  function otherFloor(id, elements, options) {
    const rooms = elements.filter((e) => e.type === 'room');
    const key = JSON.stringify([elements, St ? [options.climb, options.drop] : 0, { ...options, upper: options.upper && { ...options.upper, covered: rooms.map(options.upper.covered) } }],
      (name, value) => (name === 'src' && typeof value === 'string' ? value.length : value)); // a traced picture is not drawn in 3D
    const kept = floorBuilds.get(id);
    if (kept && kept.key === key) return kept.built;
    const built = build(elements, options);
    floorBuilds.set(id, { key, built });
    return built;
  }

  /* Where something in an uneven yard stands. A retaining wall reaches down to the lowest ground under it, its top
     staying where its height puts it, so that neither end is left hanging over a slope. */
  function footed(el, levelAt) {
    const rise = levelAt(el.c);
    if (!/^retain/.test(el.style || '')) return { el, rise };
    const cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
    let low = rise;
    for (const x of [-el.w / 2, 0, el.w / 2]) for (const y of [-el.h / 2, el.h / 2]) low = Math.min(low, levelAt({ x: el.c.x + x * cos - y * sin, y: el.c.y + x * sin + y * cos }));
    if (rise - low < 0.01) return { el, rise };
    return { el: { ...el, tall: (el.tall > 0 ? el.tall : 0.9) + rise - low, sized: true }, rise: low };
  }

  /* The height of the yard as it is drawn: the lawn lies at the lowest level and is banked against the house at one in
     two, so a thing out in the yard stands on that, not at the level the ground has against the nearest wall. */
  function yardSurface(rings, levelAt, low) {
    return (p) => {
      let near = Infinity, foot = p;
      for (const ring of rings) ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length], dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        const q = { x: a.x + dx * t, y: a.y + dy * t }, d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < near) { near = d; foot = q; }
      });
      return near < Infinity ? Math.max(low, levelAt(foot) - near / 2) : levelAt(p);
    };
  }

  /* Ground drawn here is lit by the sky, as the ground around it is, not as the inside of a room. */
  const underSky = (solid) => { for (let i = 9; i < solid.length; i += 10) if (solid[i] >= 1) solid[i] += Site ? Site.OUTDOORS : 0; return solid; };

  /* The lawn over a terrain: its grid, drawn where it stands above the usual level, and all over the rectangle cut
     out of the flat surroundings for ground that lies below it. Where it meets the house its corners are drawn back to the outer face of the wall. */
  function turfed(terrain, floor, low, colour, gaps = [], all = false, levels = false) {
    const b3 = builder(), { nx, ny, cell, x0, y0, rings, z, dug } = terrain;
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        const heights = at.map(([a, b]) => z[b * nx + a]);
        const cx = x0 + (i + 0.5) * cell, cy = y0 + (j + 0.5) * cell;
        const open = dug && cx > dug.x0 && cx < dug.x1 && cy > dug.y0 && cy < dug.y1;
        if (!open && !all && Math.max(...heights) < 0.005) continue; // plain ground has nothing else to meet, so all of it is drawn there
        let inside = 0;
        const points = at.map(([a, b], k) => {
          const p = { x: x0 + a * cell, y: y0 + b * cell };
          const within = rings.some((r) => Terrain.within(p, r));
          if (within) inside++;
          const q = within ? Terrain.nearest(p, rings).q : p;
          return [q.x, heights[k] - floor, q.y];
        });
        const mid = { x: cx, y: cy };
        if (inside === 4 || gaps.some((g) => within(mid, g))) continue; // under the house, or dug out for a well
        // a few millimetres up, so that level ground does not share a plane with the flat ground beneath or around it
        b3.quad(points.map((p) => [p[0], Math.max(low, p[1]) + 0.008, p[2]]), colour, 1, true, false, 'lawn');
      }
    }
    // level lines every 0.25 m, laid on the lawn, where they are asked for
    for (const c of levels ? Terrain.contours(terrain, 0.25) : []) {
      const mid = { x: (c.line[0].x + c.line[1].x) / 2, y: (c.line[0].y + c.line[1].y) / 2 };
      if (rings.some((r) => Terrain.within(mid, r)) || gaps.some((g) => within(mid, g))) continue;
      const [a, b] = c.line.map((p) => [p.x, c.z - floor + 0.03, p.y]);
      b3.line3(a, b);
    }
    return { solid: underSky(b3.solid.packed()), clear: b3.clear.packed(), lines: b3.lines.packed() };
  }

  function stack(floors, { current, show = 'up', usual, peek = false, site = 'none', seen = (f) => f.elements, lights = 'hybrid', roof = null, grade: terrain = null, lot = floors.lot, levels = false } = {}) {
    pieces.next();
    const at = Fl.levels(floors), here = Math.max(0, floors.findIndex((f) => f.id === current));
    const shown = floors.map((_, i) => i).filter((i) => show === 'all' || i === here || (show === 'up' && i < here) || (peek && Math.abs(i - here) === 1));
    const many = floors.length > 1, parts = [];
    let mine = null;
    // the ground's own levels, when some have been given: world height at a place on the plan
    const land = Grade && Grade.clean(terrain), around0 = land ? Grade.box(floors) : null;
    const levelAt = (p) => Grade.at(land, around0, p) - at[here];
    // heights out over the whole lot, where points or level areas have been placed
    const T = Terrain && Terrain.make(floors, terrain, usual, lot);
    const onLot = T && ((p) => T.at(p) - at[here]);
    const ground0 = Math.max(0, floors.findIndex((f) => f.id === 'g')), porchFloors = [];
    for (const i of shown) {
      const floor = floors[i];
      let elements = seen(floor);
      // on a raised ground floor, what stands out in the yard stays down on the yard
      const outside = floor.id === 'g' && (land || T || at[i] > Fl.slabOf(floor) + 0.05) ? yardTest(elements) : null;
      // porches and balconies are built to the floor they belong to, not laid on the yard
      const porches = i >= ground0 ? elements.filter(Porch.is) : [];
      if (porches.length) elements = elements.filter((e) => !Porch.is(e));
      const yard = outside ? elements.filter(outside) : [];
      if (porches.length || yard.length) {
        elements = elements.filter((e) => !(outside && outside(e)));
        St.setCeiling(Fl.climbIn(floors, floor.id), Fl.dropIn(floors, floor.id));
        // on uneven ground each thing stands at the level where it is
        // the same house outline the banks are laid against
        const lawn = onLot || (land && yardSurface(outline(seen(floor), usual), levelAt, Grade.lowest(land) - at[here]));
        const house = porches.length ? outline(seen(floor), usual) : [];
        for (const el of porches) {
          const level = lawn || (() => -at[here]), upstairs = i > ground0, deck = at[i] - at[here] - 0.02;
          if (upstairs && el.style === 'gardensteps') continue;
          const plan = Porch.plan(el, { top: upstairs ? deck : Math.max(deck, level(el.c) + 0.025), ground: level,
            wall: (p) => house.some((r) => within(p, r)), posts: !upstairs });
          parts.push({ built: porched(plan), rise: 0, i });
          if (!upstairs) porchFloors.push(plan);
        }
        if (lawn) for (const e of yard) {
          if (DRAPED.includes(e.style)) {
            parts.push({ built: drape(build([e], { height: floor.height, usual }), (p) => lawn(p) + 0.01), rise: 0, i });
            continue;
          }
          const { el, rise } = footed(e, lawn);
          parts.push({ built: build([el], { height: floor.height, usual }), rise, i });
        }
        else if (yard.length) parts.push({ built: build(yard, { height: floor.height, usual }), rise: -at[here], i });
      }
      St.setCeiling(Fl.climbIn(floors, floor.id), Fl.dropIn(floors, floor.id));
      // double-height rooms below open this floor; stairs and floor openings cut floors and the ceilings under them
      const voids = i > 0 ? seen(floors[i - 1]).filter((e) => e.type === 'room' && e.double)
        .map((e) => without(W.ring(W.faces(M.ring(e), usual || W.DEFAULT).inner))).filter((r) => r.length > 2) : [];
      const cuts = [...(i > 0 ? stairHoles(seen(floors[i - 1]), false) : []), ...stairHoles(elements, true), ...voidHoles(elements)];
      const next = floors[i + 1], over = next ? seen(next) : [];
      const below = i > 0 ? seen(floors[i - 1]).filter((e) => e.c && St.is(e) && !(e.stair && e.stair.down))
        .map((el) => ({ el, climb: Fl.climbIn(floors, floors[i - 1].id) })) : [];
      // stair openings in this ceiling with no room shown over them
      const rooms = next && shown.includes(i + 1) ? over.filter((e) => e.type === 'room').map((e) => M.ring(e)) : [];
      const lids = i < here ? [] : closeUp([...stairHoles(elements, false), ...stairHoles(over, true)], flatExtensions(over))
        .filter((ring) => { const mid = { x: ring.reduce((t, p) => t + p.x, 0) / ring.length, y: ring.reduce((t, p) => t + p.y, 0) / ring.length }; return !rooms.some((r) => within(mid, r)); });
      const lidTop = floor.height + (next ? Fl.slabOf(next) + next.height : Fl.SLAB.upper + floor.height);
      const options = { height: floor.height, usual, flights: below, lids, lidTop,
        holes: [...cuts, ...voids.flatMap((r) => triangulate(r))], rims: [...cuts, ...voids], open: voids,
        above: ((below) => closeUp(below, flatExtensions(over, below)))([...stairHoles(elements, false), ...voidHoles(over), ...stairHoles(over, true)]),
        upper: next ? { slab: Fl.slabOf(next), height: next.height, covered: (room) => {
          const ring = M.ring(room), mid = { x: ring.reduce((t, p) => t + p.x, 0) / ring.length, y: ring.reduce((t, p) => t + p.y, 0) / ring.length };
          return shown.includes(i + 1) && over.some((e) => e.type === 'room' && within(mid, M.ring(e)));
        } } : null,
        slab: many ? Fl.slabOf(floor) : floor.slab || 0.08, under: i > 0,
        shaft: shown.includes(i - 1) ? 0 : Fl.dropIn(floors, floor.id) || floor.height };
      // the floor being worked on is always built anew; it is not kept, so a house of one floor keeps nothing
      if (i === here) floorBuilds.delete(floor.id);
      const built = i === here ? build(elements, options) : otherFloor(floor.id, elements, { ...options, climb: Fl.climbIn(floors, floor.id), drop: Fl.dropIn(floors, floor.id) });
      parts.push({ built, rise: at[i] - at[here], i });
      if (i === here) mine = built;
      // a stair coming down from a floor that is out of sight still lands on this one
      const coming = next && !shown.includes(i + 1) ? over.filter((e) => St.is(e) && e.stair && e.stair.down) : [];
      if (coming.length) {
        St.setCeiling(Fl.climbIn(floors, next.id), Fl.dropIn(floors, next.id));
        parts.push({ built: build(coming, { height: next.height, usual }), rise: at[i + 1] - at[here], i: i + 1 });
      }
    }
    St.setCeiling(Fl.climbIn(floors, floors[here].id), Fl.dropIn(floors, floors[here].id));
    // the stairs to be walked from this floor: its own, the ones arriving from below and any coming down from above
    const rise = (i) => at[i] - at[here], steps = mine.walk.treads;
    steps.length = 0;
    steps.push(...treadsOf(seen(floors[here]), 0, Fl.climbIn(floors, floors[here].id)));
    if (here > 0) {
      St.setCeiling(Fl.climbIn(floors, floors[here - 1].id), Fl.dropIn(floors, floors[here - 1].id));
      steps.push(...treadsOf(seen(floors[here - 1]).filter((e) => !(e.stair && e.stair.down)), rise(here - 1), Fl.climbIn(floors, floors[here - 1].id)));
    }
    if (floors[here + 1]) {
      St.setCeiling(Fl.climbIn(floors, floors[here + 1].id), Fl.dropIn(floors, floors[here + 1].id));
      steps.push(...treadsOf(seen(floors[here + 1]).filter((e) => e.stair && e.stair.down), rise(here + 1)));
    }
    St.setCeiling(Fl.climbIn(floors, floors[here].id), Fl.dropIn(floors, floors[here].id));
    // the floors that can be walked to, and how far up or down each is
    mine.walk.up = floors[here + 1] ? rise(here + 1) : 0;
    mine.walk.down = here > 0 ? -rise(here - 1) : 0;
    for (const id of floorBuilds.keys()) if (!shown.some((i) => floors[i].id === id)) floorBuilds.delete(id);
    // a roof would hide what is being looked at, unless the whole house is being looked at
    if (roof && Roof && (show === 'all' || !many)) parts.push({ built: roofed(Roof.build(floors, roof, usual), (Roof.COLOURS[roof.colour] || Roof.COLOURS.weathered)[0]), rise: -at[here], i: floors.length });
    const join = (key, list = parts) => {
      const out = new Float32Array(list.reduce((n, p) => n + p.built[key].length, 0));
      let from = 0;
      for (const { built, rise } of list) {
        out.set(built[key], from);
        if (rise) for (let i = from + 1; i < from + built[key].length; i += 10) out[i] += rise;
        from += built[key].length;
      }
      return out;
    };
    const solid = join('solid'), clear = join('clear');
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const list of [solid, clear]) {
      for (let k = 0; k < 3; k++) {
        let lo = min[k], hi = max[k];
        for (let i = k; i < list.length; i += 10) { const v = list[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
        min[k] = lo; max[k] = hi;
      }
    }
    if (!Number.isFinite(min[0])) { min = [-3, 0, -3]; max = [3, 0, 3]; }
    const overhead = parts.filter((p) => p.i >= here); // looking up through an opening, you see the ceilings above
    // the street and the neighbours, at the level of the ground floor; not seen from a basement, nor under a lone
    // upper floor. It is left out of the bounds, so the view still frames the house
    const base = Math.max(0, floors.findIndex((f) => f.id === 'g'));
    const slabDown = many ? Fl.slabOf(floors[base]) : floors[base].slab || 0.08;
    const rooms0 = seen(floors[base]).some((e) => e.type === 'room' && !e.zone);
    const lifted = at[base] > slabDown + 0.05 && shown.includes(base) && rooms0 ? at[base] : 0; // how far the ground floor stands above the yard
    // with levels given, the yard is laid at the lowest of them and banked up where it is higher
    const uneven = !!(land || T) && here >= base && shown.includes(base) && rooms0;
    const grade = uneven ? (T ? T.lowest : Grade.lowest(land)) - at[here] : rise(base) - (lifted || slabDown);
    // the wells of the floors in view; the lawn and banks are opened where they are
    const dug = Grade ? Grade.wells(floors.map((f) => ({ ...f, elements: seen(f) })), land, usual || W.DEFAULT).filter((w) => w.dug && shown.includes(floors.findIndex((f) => f.id === w.floor.id))) : [];
    const around = here >= base && shown.includes(base) && Site
      // with a terrain the streets and lots around stay at the usual level, opened where the ground goes below it
      ? Site.make(seen(floors[base]), site, T && uneven ? -at[here] : grade, { builder, cut, holes: [...dug.map((w) => w.ring), ...(T && uneven && T.dug ? [[{ x: T.dug.x0, y: T.dug.y0 }, { x: T.dug.x1, y: T.dug.y0 }, { x: T.dug.x1, y: T.dug.y1 }, { x: T.dug.x0, y: T.dug.y1 }]] : [])] })
      : null;
    let found = null;
    if (uneven) min[1] = Math.min(min[1], grade);
    // plain ground is laid just under the lowest thing; over a terrain it goes further down, or it shows through
    if (uneven && T && !around) min[1] = Math.min(min[1], grade - 0.3);
    if (uneven ? rise(base) - grade > slabDown + 0.05 : lifted) {
      min[1] = Math.min(min[1], grade); // so that plain ground is laid at the yard's height
      const below = base > 0 ? seen(floors[base - 1]).filter((e) => e.type === 'window' && e.a).map((e) => {
        const off = offFloor(e, floors[base - 1].height) || { low: 0.9, high: 2.1 };
        return { a: e.a, b: e.b, low: rise(base - 1) + off.low, high: rise(base - 1) + off.high };
      }) : [];
      found = raisedUp(seen(floors[base]), rise(base), grade, usual, below, uneven ? levelAt : undefined, porchFloors.map((plan) => plan.ring).filter(Boolean));
      if (here === base) {
        // the yard is walked at its own height, with the steps up to the doors
        steps.push(...found.treads.map((t) => ({ ...t, yard: true })));
        for (const plan of porchFloors) steps.push(...(plan.ring ? [{ ring: plan.ring, y: plan.top, yard: true }] : []), ...plan.steps.map((s) => ({ ring: s.ring, y: s.top, yard: true })));
        const slope = uneven && (onLot || yardSurface(outline(seen(floors[base]), usual), levelAt, grade));
        mine.walk.yard = { y: grade, outside: found.rings, ...(slope ? { at: (x, y) => slope({ x, y }) } : null) };
      }
    }
    /* Walking an outside stairwell. Its steps are walked from the ground floor, out in the yard; at the bottom,
       going up to the door takes you inside, and coming out of it brings you back. */
    for (const w of dug) {
      if (!w.stair || floors.findIndex((f) => f.id === w.floor.id) !== base - 1) continue;
      const low = w.floorY - at[here];
      if (here === base && found) {
        steps.push({ ring: w.landing, y: low, yard: true }, ...w.steps.map((s) => ({ ring: s.ring, y: low + s.top, yard: true })));
        (mine.walk.portals = mine.walk.portals || []).push({ ring: w.entry, way: -1, y: low });
      } else if (here === base - 1) (mine.walk.portals = mine.walk.portals || []).push({ ring: w.exit, way: 1, y: low });
    }
    const green = /winter/.test(site) ? '#e6eaf0' : '#8ea965';
    const banked = !uneven ? null : T ? turfed(T, at[here], grade, green, dug.map((w) => w.ring), !around, levels) : banks(seen(floors[base]), usual, levelAt, grade, green, dug.map((w) => w.ring));
    const pits = dug.length ? welled(dug, at[here]) : null;
    const add = (key, mine2) => {
      const more = [around && around[key], found && found.built[key], banked && banked[key], pits && pits[key]].filter((list) => list && list.length);
      if (!more.length) return mine2;
      const out = new Float32Array(more.reduce((n, list) => n + list.length, mine2.length));
      out.set(mine2, 0);
      more.reduce((from, list) => { out.set(list, from); return from + list.length; }, mine2.length);
      return out;
    };
    const lamps = shown.flatMap((i) => lampsOf(seen(floors[i]), floors[i].height, at[i] - at[here], lights));
    return { ...mine, lamps, ceiling: join('ceiling', overhead), ceilingLines: join('ceilingLines', overhead), solid: add('solid', solid), clear: add('clear', clear), lines: add('lines', join('lines')), clearLines: add('clearLines', join('clearLines')), trimLines: add('trimLines', join('trimLines')), min, max, land: around ? around.land : null, landStuff: around ? around.landStuff : 0 };
  }

  /* The colour areas of one piece, as [{ key, name, hex, mat }], found by drawing it on its own. */
  function colourAreas(el) {
    const b3 = builder(), bare = { ...el, c: { x: 0, y: 0 } };
    delete bare.parts;
    b3.collect = [];
    sized(b3, bare, 2.74);
    const taken = new Map();
    return b3.collect.map((a) => {
      let name = a.role || `${colourName(a.base)}${STUFF[a.mat] || ''}`;
      const n = (taken.get(name) || 0) + 1;
      taken.set(name, n);
      if (n > 1) name = `${name} ${n}`;
      return { key: a.key, name, hex: a.base, mat: a.mat };
    });
  }

  /* The roof's faces, turned so that each is lit from its outer side; heights are above grade. */
  function roofed({ faces }, colour = '#5b5650') {
    const b3 = builder();
    for (const f of faces) {
      const pts = f.pts.map((p) => [p.x, p.z, p.y]), [a, b, c] = pts;
      const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (f.kind === 'gable' && nx * f.facing.x + nz * f.facing.y < 0) pts.reverse();
      const gable = f.kind === 'gable';
      b3.quad(pts, gable ? C.wall : colour, 1, true, false, gable ? 'siding' : 'shingle');
      for (const [from, to] of f.edges) b3.line3([from.x, from.z, from.y], [to.x, to.z, to.y]);
    }
    const none = new Float32Array(0);
    return { solid: b3.solid.packed(), clear: none, lines: b3.lines.packed(), clearLines: none, trimLines: none, ceiling: none, ceilingLines: none };
  }

  const Mesh3D = { pieces, forgetFloors, floorBuilds, builder, colourAreas, CASINGS, casingOf, insideMount, stack, footed, yardSurface, drape, hasTop, offFloor, cut, build, triangulate, heights, gapsIn, CEILINGS, ceilingOf };

  if (node && module.exports) module.exports = Mesh3D;
  else root.Mesh3D = Mesh3D;
})(this);
