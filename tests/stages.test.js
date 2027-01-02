'use strict';
/* Runs the scripts in a bare window, only as far as a given stage, the way the browser has them. Node's require would
   quietly fetch any module, which is how a 3D view that needed the photo renderer once got past every test. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { GROUPS } = require('../js/loader.js');
const ROOT = path.join(__dirname, '..'), page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const atStart = [...page.matchAll(/<script[^>]*\ssrc="js\/([^"?]+)\.js/g)].map((m) => m[1]).filter((n) => n !== 'app' && n !== 'loader');

function windowWith(scripts) {
  const store = new Map(), world = { console, setTimeout, clearTimeout, performance, TextEncoder, TextDecoder, URL,
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  world.window = world.self = world;
  vm.createContext(world);
  for (const name of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', `${name}.js`), 'utf8'), world, { filename: `js/${name}.js` });
  return world;
}

test('the 3D view builds and wears its pictures with only the 3D engine loaded', () => {
  const world = windowWith([...atStart, ...GROUPS.engine]);
  const out = vm.runInContext(`(() => {
    const cab = (id, x, more) => ({ id, type: 'furniture', style: 'kunit', c: { x, y: 0.4 }, w: 0.6, h: 0.6, angle: 0, unit: { kind: 'base', front: 'doors' }, ...more });
    const room = { id: 'r', type: 'room', label: 'Kitchen', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] };
    const built = Mesh3D.build([room, cab('a', 1, { counter: 'butcher', splash: 'tile' }), cab('b', 1.6, { counter: 'butcher', splash: 'tile' })], { height: 2.44 });
    const worn = MatPics.split(new Float32Array(built.solid));
    return { corners: built.solid.length, groups: worn.groups.length };
  })()`, world);
  assert.ok(out.corners > 0 && out.groups > 0, 'nothing wore a picture, so the test proves nothing');
});
