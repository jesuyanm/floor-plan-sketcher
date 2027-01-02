const test = require('node:test');
const assert = require('node:assert');
const Lot = require('../js/lot.js');
const { room, floor, thing } = require('./scenes/build.js');

const near = (a, b, within = 0.02, what = '') => assert.ok(Math.abs(a - b) <= within, `${what} ${a} is not ${b}`);
const window = (id, x1, y1, x2, y2, lift) => ({ id, type: 'window', a: { x: x1, y: y1 }, b: { x: x2, y: y2 }, lift, layer: 'a' });
const house = () => [
  floor([room('Rec room', 0, 0, 6, 10), window('w1', 0, 2, 0, 3.2, 1.6)], { id: 'b', name: 'Basement', height: 2.4 }),
  floor([room('Living', 0, 0, 6, 5), room('Kitchen', 0, 5, 6, 5)], { id: 'g', name: 'Ground floor', height: 2.7 }),
  floor([room('Bedroom', 0, 0, 6, 10)], { id: 'u', name: 'Upper floor', height: 2.4 }),
];
const lot = (more = {}) => Lot.clean({ ...Lot.rectangle(10, 30), ...more });
const set = (l, floors, usual) => ({ ...l, house: Lot.setOut(l, floors, undefined, usual) });

test('nothing, or nonsense, is no lot at all, and a lot survives being saved', () => {
  for (const bad of [undefined, null, {}, { pts: [] }, { pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }, { pts: [{ x: 0, y: 0 }, { x: 'a', y: 0 }, { x: 1, y: 1 }] }]) assert.equal(Lot.clean(bad), null);
  const one = lot({ items: [{ kind: 'garage', x: 5, y: 3 }, { kind: 'castle', x: 0, y: 0 }], north: -90, lon: -115.14, timeZone: 'America/Los_Angeles' });
  assert.deepStrictEqual([one.lon, one.timeZone], [-115.14, 'America/Los_Angeles']);
  assert.equal(lot({ timeZone: '<b>' }).timeZone, '');
  assert.equal(one.v, 1);
  assert.equal(one.items.length, 1);
  assert.equal(one.north, 270);
  assert.deepStrictEqual(Lot.clean(JSON.parse(JSON.stringify(one))), one);
});

test('the footprint is the outer face of the rooms above ground, as one outline', () => {
  const got = Lot.footprint(house(), 0.2);
  assert.equal(got.outlines.length, 1);
  near(Lot.area(got.outlines[0]), 6.2 * 10.2);
});

test('the house is set facing the street, centred, at the front setback, and follows the model when it grows', () => {
  const floors = house();
  const l = set(lot({ rules: { front: 6, rear: 7.5, side: 1.2 } }), floors, 0.2);
  const got = Lot.measure(l, floors, 0.2);
  near(got.clearances.front, 6);
  near(got.clearances.side, (10 - 6.2) / 2);
  near(got.clearances.rear, 30 - 6 - 10.2);
  assert.ok(got.findings.filter((f) => ['short', 'over'].includes(f.status)).length === 0, JSON.stringify(got.findings));
  // a wing added to the model moves nothing already there
  const grown = [floors[0], floor([...floors[1].elements, room('Office', 6, 0, 2, 5)], { id: 'g', height: 2.7 }), floors[2]];
  const after = Lot.measure(l, grown, 0.2);
  near(after.clearances.front, 6);
  assert.ok(after.clearances.side < got.clearances.side);
  assert.ok(after.houseArea > got.houseArea + 9);
});

test('setbacks, coverage and height are compared with the owner’s figures, and said to be missing without them', () => {
  const floors = house();
  const bare = Lot.measure(set(lot(), floors), floors);
  assert.ok(bare.findings.some((f) => f.status === 'missing' && /setback/.test(f.detail)));
  assert.ok(!bare.findings.some((f) => f.status === 'ok'), 'nothing passes against a figure nobody gave');
  const tight = Lot.measure(set(lot({ rules: { side: 2.5, coverage: 10, height: 4 } }), floors), floors);
  assert.ok(tight.findings.some((f) => f.status === 'short' && f.what === 'Side'));
  assert.ok(tight.findings.some((f) => f.status === 'over' && f.what === 'Lot coverage'));
  assert.ok(tight.findings.some((f) => f.status === 'over' && f.what === 'Height'));
  assert.match(tight.findings.find((f) => f.what === 'Height').detail, /no roof chosen/);
});

test('an irregular lot on a slant is measured to its own edges', () => {
  const floors = house();
  const slanted = Lot.clean({ pts: [{ x: 0, y: 0 }, { x: 20, y: 2 }, { x: 22, y: 30 }, { x: 8, y: 36 }, { x: -2, y: 28 }], sides: ['rear', 'side', 'front', 'front', 'side'] });
  const got = Lot.measure(set(slanted, floors), floors);
  assert.ok(Lot.area(slanted.pts) > 500);
  assert.ok(got.clearances.front > 0 && got.clearances.rear > 0 && got.clearances.side >= 0);
  assert.ok(!got.findings.some((f) => f.what === 'Boundary'));
});

test('easements, detached garages and window wells are watched', () => {
  const floors = house();
  const l = set(lot({ rules: { front: 6 } }), floors);
  const on = { ...l, items: Lot.clean({ ...l, items: [{ kind: 'easement', x: 5, y: 20, w: 10, d: 2 }, { kind: 'garage', x: 5, y: 3, w: 6, d: 5 }] }).items };
  const got = Lot.measure(on, floors);
  assert.ok(got.findings.some((f) => /The house stands on the easement/.test(f.detail)));
  assert.ok(got.otherArea === 30 && got.findings.some((f) => /from the house/.test(f.detail)));
  assert.equal(Lot.wells(floors).length, 1, 'the basement window below grade has a well');
});

test('the noon sun in Edmonton is due south, high in June and low in December', () => {
  const june = Lot.sun(53.5, 172, 12), december = Lot.sun(53.5, 355, 12);
  near(june.bearing, 180, 1, 'bearing');
  near(june.altitude, 59.9, 0.5, 'June');
  near(december.altitude, 13.1, 0.5, 'December');
  assert.ok(Lot.sun(53.5, 172, 6).bearing < 90, 'a June morning sun is north of east');
  // and south of the equator the noon sun is north
  near(Lot.sun(-33.9, 172, 12).bearing % 360, 0, 1.5, 'Sydney');
});

test('which way each side of the house looks follows north', () => {
  const sides = (north) => Object.fromEntries(Lot.facings(lot({ north })).map((f) => [f.side, f.points]));
  assert.equal(sides(0).front, 'south');
  assert.equal(sides(0).rear, 'north');
  assert.equal(sides(90).front, 'east'); // north lies to the right, so down the page is east
  const l = lot(), shade = Lot.shadow(l, Lot.rect({ x: 5, y: 15, w: 2, d: 2 }), 5, { bearing: 180, altitude: 45 });
  assert.ok(Math.min(...shade.map((p) => p.y)) < 10 && Math.max(...shade.map((p) => p.y)) <= 16.01, 'a southern sun throws the shade north');
});

test('items left on the plan do not make a house', () => {
  const floors = [floor([thing('Toilet', 0, 0)], { id: 'g' })];
  assert.ok(Lot.measure(lot(), floors).findings.some((f) => /No rooms/.test(f.detail)));
});

test('a porch is set on the lot with the house, and its distance to the street is said', () => {
  const floors = house();
  const l = set(lot({ rules: { front: 6 } }), floors, 0.2);
  floors[1] = { ...floors[1], elements: [...floors[1].elements, { id: 'po', type: 'furniture', style: 'porch', layer: 'a', c: { x: 3, y: 11.1 }, w: 4, h: 2, angle: 0 }] }; // a change to the plan makes a new list
  const got = Lot.measure(l, floors, 0.2);
  assert.equal(got.porches.length, 1);
  near(got.clearances.front, 6, 0.02, 'the house is where it was');
  const said = got.findings.find((f) => f.what === 'Porch');
  assert.match(said.detail, /^4\.00 m from the front boundary; your setback figure is 6\.00 m/);
});
