'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');
const { CEILINGS } = require('../js/mesh3d.js');

test('every ready-made room and set is made of library items, inside its walls', () => {
  assert.ok(L.SETS.length > 20);
  for (const set of L.SETS) {
    for (const part of set.parts) assert.ok(L.ITEMS.some((i) => i.name === part.name), `${set.name}: no item called ${part.name}`);
    const out = L.build(set, { x: 0, y: 0 }, 0.12);
    for (const el of out) if (el.c) {
      assert.ok(Math.abs(el.c.x) <= set.w / 2 + 0.01 && Math.abs(el.c.y) <= set.h / 2 + 0.01, `${set.name}: ${el.item} stands outside it`);
    }
  }
});

test('ready-made rooms can bring their own ceiling', () => {
  const rooms = L.SETS.filter((s) => s.walls);
  assert.ok(rooms.some((s) => s.ceiling));
  for (const set of rooms) {
    const room = L.build(set, { x: 0, y: 0 }, 0.12)[0];
    assert.equal(room.type, 'room');
    if (set.ceiling) { assert.ok(CEILINGS.includes(set.ceiling), set.name); assert.equal(room.ceiling, set.ceiling); }
    else assert.equal(room.ceiling, undefined);
  }
});

test('a height a set gives a part is kept, so cushions stay on the seat and not on the shelf above it', () => {
  const nook = L.SETS.find((s) => s.name === 'Window seat room');
  const cushions = L.build(nook, { x: 0, y: 0 }, 0.12).filter((el) => /^Cushion/.test(el.item || ''));
  assert.equal(cushions.length, 2);
  for (const c of cushions) { assert.equal(c.lift, 0.48); assert.equal(c.liftSet, true); }
  const bed = L.build(L.SETS.find((s) => s.name === 'Bedroom'), { x: 0, y: 0 }, 0.12).find((el) => el.item === 'Table lamp');
  assert.ok(!bed.liftSet, 'a part with no height of its own still rests on what is under it');
});
