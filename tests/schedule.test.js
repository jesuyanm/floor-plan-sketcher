const test = require('node:test');
const assert = require('node:assert');
const Schedule = require('../js/schedule.js');
const Lib = require('../js/library.js');
const Mesh = require('../js/mesh3d.js');

const make = (name, x, more) => ({ ...Lib.make(Lib.ITEMS.find((i) => i.name === name), { x, y: 0 }), id: `e${x}`, layer: 't', angle: 0, ...more });
const help = { name: (el) => el.item, room: () => 'Kitchen', len: (m) => `${Math.round(m * 1000)}`, measure: () => 0.9 };

test('cabinets and islands are listed left to right with their sizes and fronts', () => {
  const rows = Schedule.rows([
    make('Island, waterfall edges', 3, { cabColour: '#9aa58c' }),
    make('Sink cabinet with drawers', 1),
    make('Pantry wall, drawers below, doors above', 2),
    make('Leather sofa, cognac', 0),
  ], help);
  assert.deepStrictEqual(rows.map((r) => r[1]), ['Sink cabinet with drawers', 'Pantry wall, drawers below, doors above', 'Island, waterfall edges']);
  assert.deepStrictEqual(rows[0].slice(3, 6), ['914', '610', '900']);
  assert.match(rows[0][8], /2 drawers a stack; under-mounted sink/);
  assert.match(rows[1][8], /drawers below, doors above; 3 drawers a stack; lower section to 900/);
  assert.strictEqual(rows[2][7], 'Sage green');
  assert.match(rows[2][8], /300 seating overhang; waterfall both ends/);
});

test('a cabinet colour replaces the oak in 3D and leaves the marble', () => {
  const el = make('Sink cabinet with drawers', 0);
  const colours = (e) => {
    const s = Mesh.build([e]).solid, out = new Set();
    for (let i = 0; i < s.length; i += 10) out.add([s[i + 6], s[i + 7], s[i + 8]].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''));
    return out;
  };
  const oak = colours(el), green = colours({ ...el, cabColour: '#56634f' });
  assert.ok(oak.has('c6a57c') && !oak.has('56634f'));
  assert.ok(green.has('56634f') && !green.has('c6a57c'));
  assert.ok(green.has('ebe7df'));
});
