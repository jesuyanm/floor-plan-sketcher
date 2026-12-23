const test = require('node:test');
const assert = require('node:assert');
const Lib = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');

const make = (name, more) => ({ ...Lib.make(Lib.ITEMS.find((i) => i.name === name), { x: 0, y: 0 }), id: 'u', layer: 't', angle: 0, ...more });
const size = (el) => Mesh.build([el]).solid.length;
const reach = (el) => {
  const s = Mesh.build([el]).solid, box = { x: 0, y: 0 };
  for (let i = 0; i < s.length; i += 10) { box.x = Math.max(box.x, Math.abs(s[i])); box.y = Math.max(box.y, Math.abs(s[i + 2])); }
  return box;
};
const CABINET = 'Cabinet, drawers, any width', PANTRY = 'Pantry wall, drawers below, doors above', ISLAND = 'Island with seating overhang';

test('a cabinet builds at any width with every front, shut or open', () => {
  for (const [kind, fronts] of [['base', ['drawers', 'doors', 'wide', 'combo']], ['wall', ['doors', 'wide', 'glass', 'open']], ['tall', ['combo', 'doors', 'shelves']]]) {
    for (const front of fronts) for (const w of [0.3, 0.6, 1.2, 3]) for (const open of [false, true]) {
      const el = make(CABINET, { w, unit: { kind, front, open } });
      assert.ok(size(el) > 0 && Mesh.build([el]).solid.every(Number.isFinite), `${kind} ${front} ${w}`);
      assert.ok(reach(el).x <= w / 2 + 0.1, `${kind} ${front} ${w} keeps its width`);
    }
  }
});

test('drawers, sinks and ovens change what is built', () => {
  const base = make(CABINET);
  assert.ok(size({ ...base, unit: { kind: 'base', front: 'drawers', drawers: 5 } }) > size({ ...base, unit: { kind: 'base', front: 'drawers', drawers: 2 } }));
  assert.ok(size({ ...base, unit: { ...base.unit, sink: 'under' } }) !== size(base));
  const pantry = make(PANTRY);
  assert.ok(size({ ...pantry, unit: { ...pantry.unit, ovens: true } }) !== size(pantry));
});

test('an island can have each sort of end, a sink and a cooktop', () => {
  const el = make(ISLAND);
  const sizes = ['open', 'panels', 'fall', 'fallleft', 'fallright'].map((ends) => size({ ...el, isle: { ...el.isle, ends } }));
  assert.ok(sizes.every((n) => n > 0));
  assert.notStrictEqual(sizes[0], sizes[1]);
  assert.ok(size({ ...el, isle: { ...el.isle, sink: true, hob: true } }) > size(el));
  for (const seat of [0, 0.3, 0.6]) assert.ok(reach({ ...el, isle: { ...el.isle, seat } }).y <= el.h / 2 + 0.1);
});

test('a placed piece has its own copy of its choices', () => {
  const a = make(PANTRY), b = make(PANTRY);
  a.unit.front = 'doors';
  assert.strictEqual(b.unit.front, 'combo');
});
