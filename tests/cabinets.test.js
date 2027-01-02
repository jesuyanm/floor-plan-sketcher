const test = require('node:test'), assert = require('node:assert');
const Mesh = require('../js/mesh3d.js'), Library = require('../js/library.js');

const cabinet = (more = {}) => ({ id: 'a', ...Library.make(Library.find('cabinet, doors, any width'), { x: 0, y: 0 }), ...more });
const drawn = (el) => JSON.stringify(Array.from(Mesh.build([el], { height: 2.74 }).solid));

test('every door style draws differently, and an unknown or empty one is shaker', () => {
  const seen = new Set(['', 'slim', 'raised', 'beaded', 'slat', 'flat', 'fluted'].map((front) => drawn(cabinet(front ? { front } : {}))));
  assert.strictEqual(seen.size, 7);
});

test('inset doors, toe kicks and end panels each change the cabinet and stay within its footprint', () => {
  const plain = cabinet(), w = plain.w / 2, d = plain.h / 2;
  for (const more of [{ doorFit: 'inset' }, { toe: 'flush' }, { toe: 'legs' }, { ends: 'left' }, { ends: 'both' }]) {
    const el = cabinet(more), mesh = Mesh.build([el], { height: 2.74 });
    assert.notStrictEqual(drawn(el), drawn(plain), JSON.stringify(more));
    for (let i = 0; i < mesh.solid.length; i += 10) {
      assert.ok(Math.abs(mesh.solid[i]) <= w + 0.04 && Math.abs(mesh.solid[i + 2]) <= d + 0.06, `${JSON.stringify(more)} keeps to its footprint`);
      assert.ok(mesh.solid[i + 1] >= -0.001);
    }
  }
});

const piece = (name, more = {}) => ({ id: 'a', ...Library.make(Library.find(name), { x: 0, y: 0 }), ...more });
const bounds = (el) => {
  const mesh = Mesh.build([el], { height: 2.74 });
  assert.ok(mesh.solid.length && Array.from(mesh.solid).every(Number.isFinite), el.name);
  let x = 0, top = 0;
  for (let i = 0; i < mesh.solid.length; i += 10) { x = Math.max(x, Math.abs(mesh.solid[i])); top = Math.max(top, mesh.solid[i + 1]); }
  return { x, top };
};

test('countertop material, edge, overhang and backsplash each change the cabinet', () => {
  const plain = drawn(cabinet());
  for (const more of [{ counter: 'quartz' }, { counter: 'butcher' }, { edge: 'bevel' }, { edge: 'round' }, { over: 'flush' }, { over: 'deep' }, { splash: 'upstand' }, { splash: 'full' }, { splash: 'tile' }]) {
    assert.notStrictEqual(drawn(cabinet(more)), plain, JSON.stringify(more));
  }
});

test('what is fitted inside shows when the doors stand open, and not when shut', () => {
  const unit = (more) => cabinet({ unit: { kind: 'base', front: 'doors', ...more } });
  const open = new Set(['', 'pullouts', 'bins', 'spice', 'trays'].map((inside) => drawn(unit({ open: true, inside }))));
  assert.strictEqual(open.size, 5);
  assert.strictEqual(drawn(unit({ inside: 'bins' })), drawn(unit({})));
});

test('fillers, appliance garages, hidden fridges and pull-out pantries build to their own sizes', () => {
  const filler = piece('Filler panel, closes a gap');
  assert.ok(Math.abs(filler.w - 3 * 0.0254) < 1e-9, 'a filler is 3 in wide, not a cabinet width');
  assert.ok(bounds(filler).x <= filler.w / 2 + 0.001);
  const garage = piece('Appliance garage on the countertop');
  assert.ok(Math.abs(garage.lift - 0.9144) < 1e-9 && Math.abs(garage.h - 16 * 0.0254) < 1e-9);
  assert.ok(Math.abs(bounds(garage).top - (garage.lift + garage.tall)) < 0.03);
  for (const name of ['Integrated fridge cabinet, matching doors', 'Pull-out pantry cabinet']) {
    const el = piece(name);
    assert.ok(Math.abs(bounds(el).top - el.tall) < 0.12, name);
  }
});

test('a peninsula has nothing at the end that joins the other cabinets', () => {
  const island = piece('Island, waterfall edges'), joined = { ...island, isle: { ...island.isle, join: 'left' } };
  assert.notStrictEqual(drawn(joined), drawn(island));
  assert.ok(Library.listed(Library.find('peninsula with seating')));
});

test('one width of each cabinet is listed; the others still open in saved plans', () => {
  for (const name of ['Shaker base cabinet, 40 cm', 'Shaker wall cabinet, 110 cm', 'Pantry, shaker doors, 120 cm', 'Corner drawers, open']) {
    const entry = Library.ITEMS.find((i) => i.name === name);
    assert.ok(entry && !Library.listed(entry), name);
    assert.strictEqual(Library.find(name).name, name);
  }
  assert.strictEqual(Library.titled('Pantry, shaker doors, 90 cm'), 'Pantry, shaker doors');
});

test('shelf spacing is offered only where there are shelves to space', () => {
  const offers = (name) => !!Mesh.build([piece(name)], { height: 2.74 }).shelves;
  assert.ok(offers('Cabinet, doors, any width'));
  for (const name of ['Dishwasher, hidden controls, stainless', 'Dishwasher', 'Chest freezer', 'Toy box', 'Large dog', 'Window seat']) assert.strictEqual(offers(name), false, name);
});

test('every script of the app can be read', () => {
  // the panel code has no tests of its own, so a slip there would otherwise only show in a browser
  const fs = require('fs'), path = require('path'), vm = require('vm'), dir = path.join(__dirname, '../js');
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) new vm.Script(fs.readFileSync(path.join(dir, file), 'utf8'), { filename: file });
});
