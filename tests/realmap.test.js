'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const L = require('../js/library.js');

const source = fs.readFileSync(path.join(root, 'js', 'realmap.js'), 'utf8');
const map = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1));

test('every item with a real model names a library item and a model that ships', () => {
  assert.ok(Object.keys(map).length > 40);
  for (const [name, r] of Object.entries(map)) {
    assert.ok(L.ITEMS.some((i) => i.name === name || i.was === name), `${name} is not in the library`);
    const folder = r.model.startsWith('real-') ? 'real' : r.model.startsWith('built-') ? 'built' : r.model.startsWith('crowd-') ? 'crowd' : r.model.startsWith('furn-') ? 'furniture' : 'scopia';
    const id = r.model.replace(/^(real|scopia|built|crowd|furn)-/, '');
    assert.ok(fs.existsSync(path.join(root, 'models', folder, `${id}.bin`)), `${r.model} has no file`);
    assert.ok(fs.existsSync(path.join(root, r.picture)), `${r.picture} is missing`);
    assert.ok(r.w > 0.02 && r.d > 0.02 && r.h > 0.02 && Math.max(r.w, r.d, r.h) < 8, `${name} has an odd size`);
  }
});

test('items with parts to edit keep their built-in shape', () => {
  const keep = ['Executive desk', 'Built-in desk', 'Built-in makeup vanity', 'Counter', 'Island', 'U-shaped counter', 'Wardrobe', 'Sliding wardrobe'];
  for (const name of keep) assert.ok(!map[name], `${name} should stay editable`);
});
