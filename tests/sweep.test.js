'use strict';
/* Every piece and ready-made set in the library, placed and built in 3D with only what the browser has by then.
   A piece that crashes the view, draws nothing or gives a broken number fails here rather than on someone's plan.
   An ordinary run takes one of each way of drawing; FULL_SWEEP=1 takes every one of them. Run that before publishing
   a change to the library or to how things are drawn. */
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
  world.FULL = !!process.env.FULL_SWEEP;
  const faults = vm.runInContext(`(() => {
    // a small room, and only for what needs one: building its mouldings round every piece took minutes
    const L = window.Library, room = { id: 'r', type: 'room', label: 'Room', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }] };
    const bare = Mesh3D.build([room], { height: 2.74 });
    // plan marks and survey points: drawn on the plan only
    const marks = /^(Floor drain|Ground height point|Level ground area|North arrow|Direction arrow|Wheelchair turning circle|Section marker|Elevation marker|Floor extension over stairs)$/;
    const faults = [];
    let n = 0;
    const check = (name, made) => {
      try {
        const pieces = [made].flat().map((e) => ({ ...e, id: 'e' + ++n }));
        const alone = pieces.every((e) => e.type === 'furniture');
        const built = Mesh3D.build(alone ? pieces : [room, ...pieces], { height: 2.74 });
        if (built.solid.some((x) => !Number.isFinite(x))) faults.push(name + ': a number that is not a number');
        const drew = built.solid.length > (alone ? 0 : bare.solid.length) || built.clear.length > (alone ? 0 : bare.clear.length);
        if (!drew && !marks.test(name)) faults.push(name + ': nothing is drawn');
        MatPics.split(new Float32Array(built.solid));
      } catch (error) { faults.push(name + ': ' + error.message); }
    };
    // one of each way a thing is drawn; colours and sizes of the same thing are only in the full sweep
    const seen = new Set();
    for (const item of L.ITEMS) {
      const way = [item.type, item.style, JSON.stringify(item.unit || item.isle || null)].join('|');
      if (!FULL && seen.has(way)) continue;
      seen.add(way);
      check(item.name, L.make(item, { x: 2, y: 2 }));
    }
    for (const set of L.SETS) { const made = L.build(set, { x: 2, y: 2 }); check('Set ' + set.name, made.elements || made); }
    return faults.slice(0, 20);
  })()`, world);
  assert.deepStrictEqual([...faults], []);
});
