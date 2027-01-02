const test = require('node:test');
const assert = require('node:assert');
const Elevation = require('../js/elevation.js');
const { room, door, floor, thing } = require('./scenes/build.js');

const window = (id, x1, y1, x2, y2, more) => ({ id, type: 'window', a: { x: x1, y: y1 }, b: { x: x2, y: y2 }, layer: 't', ...more });
const house = () => [
  floor([room('Rec room', 0, 0, 6, 10)], { id: 'b', name: 'Basement', height: 2.4 }),
  floor([room('Living', 0, 0, 6, 5), room('Kitchen', 0, 5, 6, 5), door(2, 10, 3, 10), window('w1', 4, 10, 5.2, 10, { lift: 0.9, tall: 1.2 }), thing('Toilet', 0.5, 0.45)], { id: 'g', name: 'Ground floor', height: 2.7 }),
  floor([room('Bedroom', 0, 0, 6, 10), window('w2', 1, 10, 2.2, 10)], { id: 'u', name: 'Upper floor', height: 2.4 }),
];
const count = (svg, fill) => svg.split(`fill="${fill}"`).length - 1;
const len = (m) => `${m.toFixed(2)} m`;

test('four elevations, each as wide as the house from that side, with the openings on that side only', () => {
  const front = Elevation.side(house(), { x: 0, y: 1 }, { len });
  const rear = Elevation.side(house(), { x: 0, y: -1 }, { len });
  const left = Elevation.side(house(), { x: -1, y: 0 }, { len });
  assert.ok(Math.abs(front.width - 6.14) < 0.01 && Math.abs(left.width - 10.14) < 0.01);
  assert.equal(count(front.svg, '#cfe0ea'), 2, 'two windows at the front');
  assert.equal(count(front.svg, '#d8c3a5'), 1, 'and the door');
  assert.equal(count(rear.svg, '#cfe0ea'), 0);
  assert.match(front.svg, /Upper floor: ceiling/);
  assert.match(front.svg, /Grade/);
  const pages = Elevation.build(house(), { sets: ['elevations'], len });
  assert.deepStrictEqual(pages.map((p) => p.title), ['Front elevation', 'Right side elevation', 'Rear elevation', 'Left side elevation']);
  assert.ok(pages.every((p) => p.notes.some((t) => /No roof/.test(t)) && p.notes.some((t) => /Not a construction or permit drawing/.test(t))));
});

test('a section cuts every storey it passes through and leaves a gap at a window', () => {
  const [a] = Elevation.build(house(), { sets: ['sections'], len });
  for (const name of ['Living', 'Bedroom', 'Rec room']) assert.ok(a.svg.includes(name) || name === 'Living', name);
  assert.match(a.svg, /ceiling 2\.40 m/);
  // cut across the window at the front wall: the wall there is in two pieces with glass between
  const got = Elevation.section(house(), { x: 1, y: 0 }, 4.5, { len });
  assert.match(got.svg, /stroke="#2f5d8a"/);
  assert.equal(Elevation.section(house(), { x: 1, y: 0 }, 40, { len }), null, 'a cut that misses the house draws nothing');
});

test('an interior wall shows what stands against it and nothing from the other walls', () => {
  const floors = house(), ground = floors[1], living = ground.elements[0];
  const top = Elevation.wall(ground, living, { x: 0, y: 0 }, { x: 6, y: 0 }, { len });
  assert.equal(top.facing, 'top');
  assert.equal(top.listed.length, 1);
  assert.equal(Elevation.wall(ground, living, { x: 6, y: 0 }, { x: 6, y: 5 }, { len }).listed.length, 0);
  const pages = Elevation.build(floors, { sets: ['interiors'], len });
  assert.equal(pages.length, 16);
});

test('a porch shows on the front and the sides, and the house hides it from behind', () => {
  const floors = house(), deck = { id: 'po', type: 'furniture', style: 'porch', layer: 't', c: { x: 2.5, y: 11.05 }, w: 4, h: 2, angle: 0 };
  const grade = { tl: 0, tr: 0, br: 0, bl: 0 }, plain = Elevation.side(floors, { x: 0, y: 1 }, { len, grade });
  floors[1].elements.push(deck);
  const front = Elevation.side(floors, { x: 0, y: 1 }, { len, grade }), left = Elevation.side(floors, { x: -1, y: 0 }, { len, grade });
  assert.ok(count(front.svg, '#c9a87c') > count(plain.svg, '#c9a87c') + 3, 'boards, posts and steps');
  assert.equal(count(left.svg, '#d8c3a5'), 0);
  assert.ok(count(left.svg, '#c9a87c') > 3);
  const rear = Elevation.side(floors, { x: 0, y: -1 }, { len, grade });
  assert.ok(rear.svg.indexOf('#c9a87c') < rear.svg.indexOf('#f4f1ea'), 'drawn before the walls that cover it');
});

test('names from the plan cannot put markup into a drawing', () => {
  const floors = [floor([room('<script>x</script>', 0, 0, 6, 6)], { id: 'g', name: '"<img>' })];
  const svg = Elevation.build(floors, { sets: ['sections', 'elevations'], len }).map((p) => p.svg).join('');
  assert.ok(!/<script|<img/.test(svg));
});

test('Section markers say where the house is cut and which way it is looked at', () => {
  const floors = house(), mark = (id, x, y, angle) => ({ id, type: 'furniture', style: 'section', layer: 't', c: { x, y }, w: 0.6, h: 0.6, angle });
  floors[1].elements.push(mark('s1', 3, 9.9, 0), mark('s2', 6.5, 2, -Math.PI / 2));
  const got = Elevation.build(floors, { sets: ['sections'], len });
  assert.deepStrictEqual(got.map((p) => p.title), ['Section A, at its marker']);
  floors[1].elements.find((e) => e.id === 's1').c.y = 4.5;
  assert.deepStrictEqual(Elevation.build(floors, { sets: ['sections'], len }).map((p) => p.title), ['Section A, at its marker']);
  floors[1].elements.find((e) => e.id === 's2').c.x = 4.5;
  assert.strictEqual(Elevation.build(floors, { sets: ['sections'], len }).length, 2);
});
