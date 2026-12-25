const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Plants = require('../js/plants.js');

test('every drawn plant fills its box with finite triangles, few enough to stay quick', () => {
  for (const id of Plants.ids()) for (const dims of [{ w: 0.2, h: 0.3, d: 0.2 }, { w: 1.1, h: 1.9, d: 0.9 }]) {
    const model = Plants.make(id, dims);
    const triangles = model.pos.length / 9;
    assert.ok(triangles > 30 && triangles < 14000, `${id}: ${triangles} triangles`);
    assert.strictEqual(model.col.length, triangles * 3, id);
    assert.ok(model.pos.every(Number.isFinite) && model.edges.every(Number.isFinite), id);
    const xs = model.pos.filter((v, i) => i % 3 === 0), ys = model.pos.filter((v, i) => i % 3 === 1);
    assert.ok(Math.abs(Math.max(...ys) - dims.h) < 1e-3 && Math.abs(Math.min(...ys)) < 1e-3, id);
    assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - dims.w) < 1e-3, id);
  }
});

test('the plants that stand in for downloaded models name ones that ship with the app', () => {
  const folders = { 'real-': 'real', 'built-': 'built', 'furn-': 'furniture' };
  const lists = Object.fromEntries(Object.entries(folders).map(([prefix, f]) => [prefix, JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'models', f, 'index.json'), 'utf8'))]));
  for (const id of Plants.ids().filter((i) => !i.startsWith('style-'))) {
    const prefix = Object.keys(folders).find((p) => id.startsWith(p));
    assert.ok(lists[prefix].some((e) => e.id === id.slice(prefix.length)), id);
  }
});
