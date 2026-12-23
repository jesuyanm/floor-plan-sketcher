'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');
const R = require('../js/redrawn.js');

const styleOf = (i) => (i.type === 'sofa' ? (i.style === 'l' ? 'l' : 'sofa') : i.style || i.type);
const mine = L.ITEMS.filter((i) => !L.retired(i) && R.styles.includes(styleOf(i)) && !['counter', 'stairs'].includes(i.type));
const build = (entry, more = {}) => Mesh.build([{ ...L.make(entry, { x: 0, y: 0 }), id: 'a', layer: 't', ...more }], { height: 2.4 });

test('every redrawn piece builds a solid with inked edges and no broken numbers', () => {
  assert.ok(mine.length > 50);
  for (const entry of mine) {
    const m = build(entry);
    assert.ok(m.solid.length && m.lines.length, `${entry.name} drew nothing`);
    for (const v of [...m.solid, ...m.lines]) assert.ok(Number.isFinite(v), `${entry.name} has a broken number`);
  }
});

test('upholstery recolours a sofa', () => {
  const sofa = L.ITEMS.find((i) => i.name === 'Low modern sofa, three seats');
  const colours = (m) => new Set(Array.from({ length: m.solid.length / 10 }, (_, i) => Array.from(m.solid.slice(i * 10 + 6, i * 10 + 9), (v) => Math.round(v * 255)).join()));
  assert.ok(colours(build(sofa, { upholstery: '#46566e' })).has([0x46, 0x56, 0x6e].join()));
});
