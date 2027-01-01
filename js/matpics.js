/* The pictures of the library surfaces in a view, so that live 3D and the classic renderer show the same wood, stone
   and cloth as the photo renderer. Which picture, how large, which way round and how it is tinted all come from
   the photo renderer's own rules (Materials.describe, RenderScene.grain), so they cannot drift apart. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Mat = () => (node ? require('./materials.js') : root.Materials);
  const Scene = () => (node ? require('./renderscene.js') : root.RenderScene);

  const MOST = 16; // different pictures in one view; further surfaces keep their plain pattern
  const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const url = (texture, photo) => `assets/pbr/${texture}/${photo ? 'color' : 'tint'}.jpg`;

  /* What picture one triangle wears, from its packed fourth number, or null. Only surfaces the person chose from
     the library, the boards and tiles of a laid floor, and wall facings: everything else keeps the view's own drawn look. */
  const seen = new Map();
  const Lib = () => (node ? require('./matlib.js') : root.MatLib);
  let revision = 0; // the person's own materials may have changed since a number was last looked up
  function lookOf(alpha) {
    if (Lib().revision !== revision) { revision = Lib().revision; seen.clear(); }
    let found = seen.get(alpha);
    if (found !== undefined) return found;
    found = null;
    if (alpha >= 0.999) {
      const whole = Math.floor(alpha - 0.5), packed = whole % 128, stuff = packed % 64, picked = Math.floor(whole / 128);
      const facing = stuff >= 46 && stuff <= 51;
      if (picked || (stuff >= 24 && stuff <= 30) || facing) {
        const m = Mat().describe(stuff, 0, [1, 1, 1], picked);
        if (m.texture && (m.library || m.board || facing)) {
          const set = Mat().TEXTURES[m.texture];
          const light = set.photo ? set.light : [set.mean, set.mean, set.mean];
          found = { key: `${m.texture}|${m.tile}|${m.grain ? 1 : 0}|${m.board ? 1 : 0}|${m.spin || 0}`, spin: m.spin || 0, texture: m.texture, url: url(m.texture, set.photo), tile: m.tile,
            grain: !!m.grain, board: !!m.board, photo: !!set.photo, mean: light.map(srgb), gloss: Math.max(0, 1 - m.roughness) };
        }
      }
    }
    seen.set(alpha, found);
    return found;
  }

  /* Texture coordinates for triangles of one look: `v` is ten numbers a corner, `at` where its triangles start. */
  /* A laid board says which way it runs by the lean of its normal, so its coordinates follow at once, without the
     search for edges that joinery needs. This is RenderScene.grain's answer for a level face; a test holds the two together. */
  const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  function boardUvs(v, at, look) {
    const out = new Float32Array(at.length * 6), light = look.mean.map(linear);
    at.forEach((from, t) => {
      const far = Math.hypot(v[from + 3], v[from + 5]);
      let dx = far > 2e-4 ? v[from + 3] / far : 1, dz = far > 2e-4 ? v[from + 5] / far : 0;
      if (dx + dz * 0.001 < 0) { dx = -dx; dz = -dz; }
      const size = far > 2e-4 ? look.tile * (far / Math.hypot(1, far) / 0.002) : look.tile;
      const factor = look.photo ? linear(v[from + 6]) / light[0] : Math.min(1, linear(v[from + 6]) / light[0]);
      const s = Math.abs(Math.sin(Math.round(factor * 997) * 12.9898) * 43758.5453), u = s % 1, w = (s * 37) % 1;
      for (let k = 0; k < 3; k++) {
        const i = from + k * 10;
        out[t * 6 + k * 2] = (v[i] * dx + v[i + 2] * dz) / size + u;
        out[t * 6 + k * 2 + 1] = (v[i] * dz - v[i + 2] * dx) / size + w;
      }
    });
    return out;
  }

  function uvs(v, at, look) {
    const out = flatUvs(v, at, look);
    if (look.spin) Scene().quarter(out);
    return out;
  }
  function flatUvs(v, at, look) {
    if (look.board) return boardUvs(v, at, look);
    const count = at.length * 3, g = { positions: new Float32Array(count * 3), normals: new Float32Array(count * 3), colours: new Float32Array(count * 3), uvs: new Float32Array(count * 2) };
    let n = 0;
    for (const from of at) for (let c = 0; c < 3; c++, n++) {
      const i = from + c * 10;
      for (let k = 0; k < 3; k++) { g.positions[n * 3 + k] = v[i + k]; g.normals[n * 3 + k] = v[i + 3 + k]; g.colours[n * 3 + k] = v[i + 6 + k]; }
      const nx = Math.abs(v[i + 3]), ny = Math.abs(v[i + 4]), nz = Math.abs(v[i + 5]), axis = ny >= nx && ny >= nz ? 1 : nx >= nz ? 0 : 2;
      g.uvs[n * 2] = (axis === 0 ? v[i + 2] : v[i]) / look.tile;
      g.uvs[n * 2 + 1] = (axis === 1 ? v[i + 2] : -v[i + 1]) / look.tile;
    }
    if (look.grain) Scene().grain(g, look.tile, look.board);
    return g.uvs;
  }

  /* The view's solid triangles rearranged so that those sharing a picture lie together at the end: `data` is the
     whole list, its first `plain` corners drawn as ever, then each group's `count` corners from `first` with its
     own `uv`. Nothing is copied when no surface wears a picture. */
  function split(v) {
    const groups = new Map(), rest = [];
    for (let i = 0; i + 29 < v.length; i += 30) {
      const look = lookOf(v[i + 9]);
      let group = look && groups.get(look.key);
      if (look && !group && groups.size < MOST) groups.set(look.key, (group = { look, at: [] }));
      if (group) group.at.push(i); else rest.push(i);
    }
    if (!groups.size) return { data: v, plain: v.length / 10, groups: [] };
    const data = new Float32Array(v.length);
    let n = 0;
    const put = (i) => { for (let k = 0; k < 30; k++) data[n + k] = v[i + k]; n += 30; };
    rest.forEach(put);
    const plain = n / 10;
    const out = [...groups.values()].map(({ look, at }) => {
      const first = n / 10;
      at.forEach(put);
      return { ...look, first, count: at.length * 3, uv: uvs(v, at, look) };
    });
    return { data, plain, groups: out };
  }

  /* The different pictures worn anywhere in these lists, in the order first met. */
  function looksIn(lists) {
    const found = new Map();
    for (const v of lists) for (let i = 0; i + 29 < v.length && found.size < MOST; i += 30) {
      const look = lookOf(v[i + 9]);
      if (look && !found.has(look.key)) found.set(look.key, look);
    }
    return [...found.values()];
  }
  /* For a tracer: which of `looks` each triangle of `v` wears (1 onward, 0 for none) and its corners' coordinates. */
  function assign(v, looks) {
    const count = Math.floor(v.length / 30), slot = new Uint8Array(count), uv = new Float32Array(count * 6);
    const at = looks.map(() => []), number = new Map(looks.map((l, i) => [l.key, i]));
    for (let t = 0; t < count; t++) {
      const look = lookOf(v[t * 30 + 9]), i = look ? number.get(look.key) : undefined;
      if (i !== undefined) { slot[t] = i + 1; at[i].push(t * 30); }
    }
    looks.forEach((look, i) => {
      if (!at[i].length) return;
      const made = uvs(v, at[i], look);
      at[i].forEach((from, k) => uv.set(made.subarray(k * 6, k * 6 + 6), (from / 30) * 6));
    });
    return { slot, uv };
  }

  const MatPics = { split, lookOf, looksIn, assign, uvs, MOST };
  if (node) module.exports = MatPics;
  else root.MatPics = MatPics;
})(typeof window === 'undefined' ? globalThis : window);
