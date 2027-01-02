'use strict';
/* Every piece and ready-made set in the library, placed and built in 3D with only what the browser has by then.
   A piece that crashes the view, draws nothing or gives a broken number fails here rather than on someone's plan. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { GROUPS } = require('../js/loader.js');
const ROOT = path.join(__dirname, '..'), page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const atStart = [...page.matchAll(/<script[^>]*\ssrc="js\/([^"?]+)\.js/g)].map((m) => m[1]).filter((n) => n !== 'app' && n !== 'loader');

test('every library piece and set builds in 3D', () => {
  const store = new Map(), world = { console, setTimeout, clearTimeout, performance, TextEncoder, TextDecoder, URL,
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  world.window = world.self = world;
  vm.createContext(world);
  for (const name of [...atStart, ...GROUPS.engine]) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', `${name}.js`), 'utf8'), world, { filename: `js/${name}.js` });
  const faults = vm.runInContext(`(() => {
    const L = window.Library, room = { id: 'r', type: 'room', label: 'Room', pts: [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 12 }, { x: 0, y: 12 }] };
    const bare = Mesh3D.build([room], { height: 2.74 });
    // plan marks and survey points: drawn on the plan only
    const marks = /^(Floor drain|Ground height point|Level ground area|North arrow|Direction arrow|Wheelchair turning circle|Section marker|Elevation marker|Floor extension over stairs)$/;
    const faults = [];
    let n = 0;
    const check = (name, made) => {
      try {
        const built = Mesh3D.build([room, ...[made].flat().map((e) => ({ ...e, id: 'e' + ++n }))], { height: 2.74 });
        if (built.solid.some((x) => !Number.isFinite(x))) faults.push(name + ': a number that is not a number');
        const drew = built.solid.length > bare.solid.length || built.clear.length > bare.clear.length;
        if (!drew && !marks.test(name)) faults.push(name + ': nothing is drawn');
        MatPics.split(new Float32Array(built.solid));
      } catch (error) { faults.push(name + ': ' + error.message); }
    };
    for (const item of L.ITEMS) check(item.name, L.make(item, { x: 6, y: 6 }));
    for (const set of L.SETS) { const made = L.build(set, { x: 6, y: 6 }); check('Set ' + set.name, made.elements || made); }
    return faults.slice(0, 20);
  })()`, world);
  assert.deepStrictEqual([...faults], []);
});
