const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Models = require('../js/models.js');

const dir = path.join(__dirname, '..', 'models', 'scopia');
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));

test('every shipped model has its data and its picture, and sits on the floor at real size', () => {
  assert.ok(index.length >= 30);
  for (const entry of index) {
    const file = fs.readFileSync(path.join(dir, `${entry.id}.bin`));
    const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
    const model = Models.unpack(buffer, entry);
    assert.strictEqual(model.pos.length, entry.triangles * 9, entry.id);
    assert.ok(Math.abs(model.dims.w - entry.w) < 0.01 && Math.abs(model.dims.h - entry.h) < 0.01, entry.id);
    let low = Infinity;
    for (let i = 1; i < model.pos.length; i += 3) low = Math.min(low, model.pos[i]);
    assert.ok(Math.abs(low) < 0.01, `${entry.id} stands on the floor`);
    assert.ok(Math.max(entry.w, entry.d, entry.h) < 4, `${entry.id} is not huge`);
    assert.ok(fs.existsSync(path.join(dir, `${entry.id}.png`)), entry.id);
  }
});

test('the credits name the maker and licence of every shipped model', () => {
  const credits = fs.readFileSync(path.join(__dirname, '..', 'CREDITS.md'), 'utf8');
  assert.match(credits, /Scopia Visual Interfaces Systems/);
  assert.match(credits, /Creative Commons Attribution/);
  for (const entry of index) assert.ok(credits.includes(`| ${entry.name} |`), entry.name);
});
