const test = require('node:test');
const assert = require('node:assert');
const Materials = require('../js/materials.js');
const Mesh3D = require('../js/mesh3d.js');
const sets = require('../assets/pbr/sets.json');

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

test('each texture set is as bright as its picture was measured to be', () => {
  for (const [name, set] of Object.entries(Materials.TEXTURES)) assert.strictEqual(set.mean, sets[name].mean, name);
});

test('a chosen colour survives the texture it is laid into: cream cloth stays cream, not the photograph’s charcoal', () => {
  for (const [stuff, hex] of [[23, '#e6ded0'], [5, '#8f9b80'], [5, '#3f5c7a'], [0, '#efe9df'], [19, '#ebe7df']]) {
    const m = Materials.describe(stuff, 0, rgb(hex)), set = Materials.TEXTURES[m.texture];
    rgb(hex).map(linear).forEach((want, i) => {
      const comes = m.factor[i] * (set ? set.mean : 1); // on average over the texture
      assert.ok(Math.abs(comes - Math.min(want, set ? set.mean : 1)) < 0.01, `${m.name} ${hex} channel ${i}: ${comes.toFixed(3)} for ${want.toFixed(3)}`);
    });
  }
});

test('each component of a piece keeps the colour chosen for it, through to the renderer’s materials', () => {
  const piece = { id: 't', type: 'furniture', style: 'dine', dine: { base: 'fluted', top: 'oak', chair: 'curved', seats: 4 }, c: { x: 0, y: 0 }, w: 1.82, h: 1.82, angle: 0 };
  const areas = Mesh3D.colourAreas(piece), cream = areas.find((a) => a.hex === '#e6ded0');
  assert.ok(cream, areas.map((a) => `${a.name} ${a.hex}`).join());
  const red = { ...piece, parts: { [cream.key]: { fill: '#b03020' } } }, built = Mesh3D.build([red], {});
  const seen = new Set();
  for (let i = 0; i < built.solid.length; i += 10) seen.add([6, 7, 8].map((k) => built.solid[i + k].toFixed(2)).join());
  assert.ok(seen.has(rgb('#b03020').map((v) => v.toFixed(2)).join()), 'the new upholstery colour is in the geometry');
  const top = areas.find((a) => a.hex === '#c6a57c');
  assert.ok(top && seen.has(rgb('#c6a57c').map((v) => v.toFixed(2)).join()), 'the table top is untouched');
});

test('a dining set’s parts are chosen one by one, and a colour saved before the parts were named still applies', () => {
  const piece = { id: 't', type: 'furniture', style: 'dine', dine: { base: 'fluted', top: 'oak', chair: 'curved', seats: 4 }, c: { x: 0, y: 0 }, w: 1.82, h: 1.82, angle: 0 };
  const names = Mesh3D.colourAreas(piece).map((a) => a.name);
  for (const name of ['Table top', 'Table base', 'Seat', 'Backrest', 'Chair frame']) assert.ok(names.includes(name), `${name} in ${names.join()}`);
  const colours = (parts) => {
    const built = Mesh3D.build([{ ...piece, parts }], {}), seen = new Set();
    for (let i = 0; i < built.solid.length; i += 10) seen.add([6, 7, 8].map((k) => built.solid[i + k].toFixed(2)).join());
    return seen;
  };
  const red = rgb('#b03020').map((v) => v.toFixed(2)).join(), cream = rgb('#e6ded0').map((v) => v.toFixed(2)).join();
  const seat = colours({ 'r:Seat': { fill: '#b03020' } });
  assert.ok(seat.has(red) && seat.has(cream), 'only the seat changed: the backrest is still cream');
  const old = colours({ 'k:#e6ded0': { fill: '#b03020' } });
  assert.ok(old.has(red) && !old.has(cream), 'the old choice still covers seat and back');
});
