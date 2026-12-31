/* Holds every piece we draw ourselves in place of a downloaded model to lab/ASSET_STANDARD.md. */
const test = require('node:test');
const assert = require('node:assert');
const Mesh = require('../js/mesh3d.js'), Redrawn = require('../js/redrawn.js');

const INDEX = { furn: require('../models/furniture/index.json'), scopia: require('../models/scopia/index.json'), real: require('../models/real/index.json') };
const listed = (model) => {
  const [from, ...rest] = model.split('-'), list = INDEX[from];
  return (Array.isArray(list) ? list : list.models || Object.values(list)).find((m) => m.id === rest.join('-') || m.id === model);
};
/* Known departures, each written up in the standard: [axis, drawing] with axes width, height, depth. */
const EXCEPT = new Set(['0 curtain', '2 branchglobes', '0 branchglobes', '0 towerbunk', '2 stove']);
const MOST = 45000; // triangles in one piece

test('each own drawing fills its catalogue size, stands on the floor and keeps to the triangle budget', () => {
  let seen = 0;
  for (const [model, name] of Object.entries(Redrawn.OWN)) {
    const m = listed(model);
    assert.ok(m, `${model} is not in an index`);
    const { solid, clear } = Mesh.build([{ id: 'p', layer: 'l', type: 'furniture', style: 'model', model, c: { x: 0, y: 0 }, angle: 0, w: m.w, h: m.d, tall: m.h }], {});
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const b of [solid, clear]) for (let i = 0; i < b.length; i += 10) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b[i + k]); hi[k] = Math.max(hi[k], b[i + k]); }
    [m.w, m.h, m.d].forEach((want, k) => { if (!EXCEPT.has(`${k} ${name}`)) assert.ok(Math.abs(hi[k] - lo[k] - want) < 0.05, `${name} axis ${k}: ${(hi[k] - lo[k]).toFixed(3)} for ${want}`); });
    assert.ok(Math.abs(lo[1]) < 0.04, `${name} stands at ${lo[1]}`);
    assert.ok((solid.length + clear.length) / 30 <= MOST, `${name}: ${(solid.length + clear.length) / 30} triangles`);
    seen++;
  }
  assert.ok(seen >= 15);
});

test('the beds we draw over downloaded models take usual frame sizes', () => {
  global.window = global.window || {};
  const Library = require('../js/library.js');
  for (const [name, wide, long] of [['Double bed', 54, 75], ['Queen bed', 60, 80], ['King bed', 76, 80], ['California king bed', 72, 84]]) {
    const bed = Library.make(Library.ITEMS.find((i) => i.name === name), { x: 0, y: 0 });
    assert.ok(bed.w / 0.0254 >= wide - 1 && bed.w / 0.0254 <= wide + 4, `${name}: ${Math.round(bed.w / 0.0254)} in wide`);
    assert.ok(bed.h / 0.0254 >= long - 1 && bed.h / 0.0254 <= long + 4, `${name}: ${Math.round(bed.h / 0.0254)} in long`);
  }
});

test('a bunk bed is drawn to the height the plan gives it, typed or from the catalogue', () => {
  for (const [model, name] of Object.entries(Redrawn.OWN).filter(([, n]) => /bunk|sleeper/.test(n))) {
    const m = listed(model);
    for (const tall of [m.h, 1.7]) {
      const { solid } = Mesh.build([{ id: 'p', layer: 'l', type: 'furniture', style: 'model', model, c: { x: 0, y: 0 }, angle: 0, w: m.w, h: m.d, tall }], {});
      let top = -9;
      for (let i = 1; i < solid.length; i += 10) top = Math.max(top, solid[i]);
      assert.ok(Math.abs(top - tall) < 0.03, `${name}: ${top.toFixed(3)} for ${tall}`);
    }
  }
});
