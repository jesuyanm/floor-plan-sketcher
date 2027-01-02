/* The printed drawing set. */
const test = require('node:test');
const assert = require('node:assert');
const Sheets = require('../js/sheets.js');
const { room, thing, door, floor } = require('./scenes/build.js');

const house = () => [floor([room('Kitchen <b>&"', 0, 0, 4, 3), door(1, 3, 1.9, 3), thing('Recessed light', 2, 1.5), thing('Recessed light', 3, 1.5), thing('Switch', 0.6, 2.9), thing('Outlet', 0.1, 1),
  thing('Sink cabinet, single bowl', 2, 0.3)], { id: 'g', name: 'Ground floor' })];

test('each discipline gets its sheet, with a legend that counts what is drawn', () => {
  const got = Sheets.build(house());
  assert.deepStrictEqual(got.map((p) => p.set), ['architectural', 'electrical', 'lighting', 'plumbing']);
  const lighting = got.find((p) => p.set === 'lighting');
  assert.deepStrictEqual(lighting.legend.map(([code, , count]) => [code, count]), [['R', 2], ['S', 1]]);
  assert.strictEqual(lighting.tables[0].rows.reduce((n, r) => n + r[2], 0), 3);
  assert.deepStrictEqual(got.find((p) => p.set === 'electrical').legend.map((r) => r[0]), ['O']);
});

test('a set with nothing to show makes no sheet, and only ticked sets are drawn', () => {
  assert.deepStrictEqual(Sheets.build(house(), { sets: ['lowvoltage'] }), []);
  assert.deepStrictEqual(Sheets.build(house(), { sets: ['lighting'] }).map((p) => p.set), ['lighting']);
});

test('names typed into the plan cannot become markup', () => {
  const [page] = Sheets.build(house(), { sets: ['architectural'] });
  assert.ok(!page.svg.includes('<b>'));
  assert.ok(page.svg.includes('&lt;b&gt;&amp;&quot;'));
  assert.ok(!/NaN|undefined/.test(page.svg));
});

test('walls are drawn over every room floor, and symbols side by side do not stack', () => {
  const floors = [{ id: 'f', name: 'Ground floor', elements: [
    { id: 'big', type: 'room', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 5 }, { x: 0, y: 5 }] },
    { id: 'w1', type: 'wall', a: { x: 2, y: 0 }, b: { x: 2, y: 2 }, thick: 0.1 },
    { id: 's1', type: 'furniture', style: 'switch', c: { x: 1, y: 0.1 }, w: 0.1, h: 0.1 },
    { id: 's2', type: 'furniture', style: 'switch', c: { x: 1.05, y: 0.1 }, w: 0.1, h: 0.1 },
  ] }];
  const { svg } = Sheets.sheet(floors, 0, 'lighting');
  const wall = svg.indexOf('x1="2" y1="0" x2="2" y2="2"');
  assert.ok(wall > svg.lastIndexOf('<polygon'), 'wall drawn after the floors');
  const spots = [...svg.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.strictEqual(spots.length, 2);
  assert.ok(Math.hypot(spots[0][0] - spots[1][0], spots[0][1] - spots[1][1]) >= 0.25);
});

test('a light and its switch carry the same letter', () => {
  const page = Sheets.build(house()).find((p) => p.set === 'lighting');
  const letters = [...page.svg.matchAll(/paint-order="stroke">([^<]*)</g)].map((m) => m[1]);
  assert.deepStrictEqual(letters, ['a', 'a', 'a'], 'two lights and their one switch');
  assert.ok(!page.svg.includes('<path d="M') || !/stroke-dasharray/.test(page.svg));
});

test('the architectural sheet numbers doors and windows, dimensions the floor and lists revisions', () => {
  const floors = house();
  floors[0].elements.push({ id: 'win', layer: 't', type: 'window', a: { x: 1, y: 0 }, b: { x: 2.2, y: 0 }, lift: 0.9, tall: 1.2 });
  const page = Sheets.build(floors, { revisions: [{ date: '2026-12-31', note: 'First issue' }] })[0];
  assert.match(page.svg, />D1</);
  assert.match(page.svg, />W1</);
  assert.match(page.svg, />4\.1[45] m</, 'outside face to outside face');
  const rows = (first) => page.tables.find((t) => t.heads[0] === first).rows;
  assert.deepStrictEqual(rows('Window'), [['W1', '1.20 m', '1.20 m', '0.90 m']]);
  assert.strictEqual(rows('Door').length, 1);
  assert.deepStrictEqual(rows('Revision'), [[1, '2026-12-31', 'First issue']]);
});

test('revisions read from a file are kept only when well formed', () => {
  const Advice = require('../js/advice.js');
  const got = Advice.clean({ revisions: [{ date: '2026-12-31', note: 'x'.repeat(500) }, { date: 'soon', note: 'no' }, null, { date: '2026-01-02' }] });
  assert.strictEqual(got.revisions.length, 1);
  assert.strictEqual(got.revisions[0].note.length, 200);
});

test('the room schedule gives each size between the wall faces', () => {
  const [page] = Sheets.build(house(), { sets: ['architectural'], usual: 0.14 });
  assert.deepStrictEqual(page.tables[0].heads, ['Room', 'Size inside', 'Floor area inside']);
  assert.strictEqual(page.tables[0].rows[0][1], '3.86 m × 2.86 m');
});

test('a chain along an outside wall measures to each side of its openings', () => {
  const [page] = Sheets.build(house(), { sets: ['architectural'], usual: 0.14 });
  // the door is in the bottom wall, from 1 to 1.9 m along a wall from -0.07 to 4.07 outside
  for (const text of ['1.07 m', '2.17 m', '4.14 m']) assert.ok(page.svg.includes(`>${text}</text>`), text);
});
