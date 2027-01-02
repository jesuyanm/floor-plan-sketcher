const test = require('node:test');
const assert = require('node:assert');
const Roof = require('../js/roof.js');
const G = require('../js/geometry.js');

const room = (x, y, w, h, more = {}) => ({ id: `${x},${y}`, type: 'room', pts: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], ...more });
const floor = (elements, id = 'g', more = {}) => ({ id, name: id === 'g' ? 'Ground floor' : 'Upper floor', height: 2.4, elements, ...more });
// eave at the ceiling: 0.9144 raised + 2.4 + 0.02; walls 0.08 outside the room lines with 0.14 walls
const EAVE = 3.3344, OUT = 0.08;
const roof = (floors, type, more = {}) => Roof.build(floors, { type, pitch: 6, overhang: 0, ...more });

/* Seen from above, the faces must cover the footprint exactly once: nothing missing, nothing doubled. */
function cover(faces, probe) {
  return faces.filter((f) => f.kind !== 'gable' && G.pointInPolygon(probe, f.pts)).length;
}
function once(faces, inside, x1, y1) {
  for (let x = 0.0371234; x < x1; x += 0.2900017) {
    for (let y = 0.0538761; y < y1; y += 0.3117003) assert.strictEqual(cover(faces, { x, y }), inside(x, y) ? 1 : 0, `at ${x.toFixed(2)}, ${y.toFixed(2)}`);
  }
}

test('no roof unless one is chosen, and odd saved values are dropped', () => {
  assert.strictEqual(Roof.clean(null), null);
  assert.strictEqual(Roof.clean({ type: 'dome' }), null);
  assert.deepStrictEqual(Roof.clean({ type: 'hip', pitch: 99, overhang: -1 }), { type: 'hip', pitch: 6, overhang: 0.4 });
  assert.strictEqual(roof([floor([room(0, 0, 8, 6)])], 'none').faces.length, 0);
});

test('a hip roof over a rectangle: four faces, a ridge at half the short side times the pitch', () => {
  const got = roof([floor([room(0, 0, 10, 6)])], 'hip');
  assert.strictEqual(got.faces.length, 4);
  assert.ok(Math.abs(got.top - (EAVE + (3 + OUT) * 0.5)) < 0.001, got.top);
  once(got.faces, (x, y) => x < 10 && y < 6, 10, 6);
});

test('the overhang carries the eaves out and down', () => {
  const got = roof([floor([room(0, 0, 10, 6)])], 'hip', { overhang: 0.4 });
  const zs = got.faces.flatMap((f) => f.pts.map((p) => p.z)), xs = got.faces.flatMap((f) => f.pts.map((p) => p.x));
  assert.ok(Math.abs(Math.min(...xs) - (-OUT - 0.4)) < 0.001);
  assert.ok(Math.abs(Math.min(...zs) - (EAVE - 0.2)) < 0.001);
});

test('a gable roof has two slopes and two upright ends on the short walls', () => {
  const got = roof([floor([room(0, 0, 10, 6)])], 'gable');
  assert.strictEqual(got.faces.filter((f) => f.kind === 'slope').length, 2);
  const ends = got.faces.filter((f) => f.kind === 'gable');
  assert.strictEqual(ends.length, 2);
  for (const e of ends) assert.ok(e.pts.every((p) => Math.abs(p.x - e.pts[0].x) < 1e-6));
});

test('an L-shaped house gets one surface with a valley, hip and gable alike', () => {
  const rooms = [room(0, 0, 10, 4), room(0, 4.14, 4, 4)];
  const inside = (x, y) => (y <= 4.08 && x < 10) || (x < 4.08 && y < 8.14); // walls included

  for (const type of ['hip', 'gable', 'flat']) once(roof([floor(rooms)], type).faces, inside, 10, 8.1);
});

test('a lower wing is roofed on its own, falling away from the upper storey', () => {
  const floors = [floor([room(0, 0, 8, 6), room(8.14, 0, 4, 6, { use: 'garage' })]), floor([room(0, 0, 8, 6)], 'u')];
  const got = roof(floors, 'hip');
  const low = got.faces.filter((f) => f.level === 0), high = got.faces.filter((f) => f.level === 1);
  assert.ok(low.length && high.length);
  once(low, (x) => x > 8.1 && x < 12.14, 12.1, 6);
  once(high, (x) => x < 8, 12, 6);
  // highest where it meets the house
  const peak = Math.max(...low.flatMap((f) => f.pts.map((p) => p.z)));
  assert.ok(low.some((f) => f.pts.some((p) => Math.abs(p.z - peak) < 1e-6 && p.x < 8.3)));
});

test('a house drawn at an angle on the page is roofed squarely to itself', () => {
  const a = 0.4, spin = (p) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });
  const r = room(0, 0, 10, 6);
  const got = roof([floor([{ ...r, pts: r.pts.map(spin) }])], 'hip');
  assert.strictEqual(got.faces.length, 4);
  assert.ok(Math.abs(got.top - (EAVE + (3 + OUT) * 0.5)) < 0.001);
});

test('a triangular house is roofed from its three walls', () => {
  const tri = { id: 't', type: 'room', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 4 }] };
  const got = roof([floor([tri])], 'hip');
  assert.strictEqual(got.faces.length, 3);
  assert.deepStrictEqual(got.notes, []);
});

test('every edge drawn belongs to a real line: none across the middle of a slope', () => {
  const got = roof([floor([room(0, 0, 10, 4), room(0, 4.14, 4, 4)])], 'gable');
  const lines = got.faces.flatMap((f) => f.edges);
  assert.ok(lines.length > 6 && lines.every(([a, b]) => Number.isFinite(a.z) && Number.isFinite(b.z)));
});

test('the 3D model takes the roof when the whole house is in view, and not when looking into one floor', () => {
  const Mesh3D = require('../js/mesh3d.js');
  const floors = [floor([room(0, 0, 8, 6)]), floor([room(0, 0, 8, 6)], 'u')];
  const set = { type: 'gable', pitch: 6, overhang: 0.4 };
  const build = (more) => Mesh3D.stack(floors, { current: 'g', usual: 0.14, ...more });
  const bare = build({ show: 'all' }), roofed = build({ show: 'all', roof: set }), inside = build({ show: 'this', roof: set });
  assert.ok(roofed.solid.length > bare.solid.length);
  assert.ok(roofed.max[1] > bare.max[1] + 1);
  assert.strictEqual(inside.solid.length, build({ show: 'this' }).solid.length);
});

test('elevations and sections show the roof once one is chosen, and the height counts it', () => {
  const Elevation = require('../js/elevation.js'), Lot = require('../js/lot.js');
  const floors = [floor([room(0, 0, 8, 6)])];
  const set = { type: 'hip', pitch: 6, overhang: 0.4 };
  const draw = (roofed) => Elevation.build(floors, { sets: ['elevations', 'sections'], roof: roofed });
  const bare = draw(null), pages = draw(set);
  assert.match(bare[0].notes[0], /No roof/);
  assert.doesNotMatch(pages[0].notes[0], /No roof/);
  for (const i of [0, 4]) assert.ok(pages[i].svg.length > bare[i].svg.length, pages[i].title);
  assert.ok(Lot.heightOf(Object.assign([...floors], { roof: set })) > Lot.heightOf(floors) + 1);
});

test('a stairwell or unnamed gap shut in by rooms does not break up the roof', () => {
  // a ring of rooms round a hole in the middle
  const rooms = [room(0, 0, 9, 3), room(0, 5, 9, 3), room(0, 3.14, 4, 1.72), room(6, 3.14, 3, 1.72)];
  const got = roof([floor(rooms)], 'gable');
  assert.strictEqual(got.faces.filter((f) => f.kind === 'slope').length, 2);
  assert.strictEqual(got.faces.filter((f) => f.kind === 'gable').length, 2);
});

test('the sample family house, a plain rectangle, gets a plain roof', () => {
  const { HOUSES } = require('./scenes/houses.js');
  const got = Roof.build(HOUSES.family[1](), { type: 'gable', pitch: 6, overhang: 0.4 }, 0.15);
  assert.strictEqual(got.faces.length, 4, JSON.stringify(got.faces.map((f) => f.kind)));
});

test('a shed roof is one slope, down to the side chosen, with walls made up under it', () => {
  for (const [falls, axis, low] of [['bottom', 'y', 6.08], ['top', 'y', -0.08], ['left', 'x', -0.08], ['right', 'x', 10.08]]) {
    const got = roof([floor([room(0, 0, 10, 6)])], 'shed', { falls });
    const slopes = got.faces.filter((f) => f.kind === 'slope');
    assert.strictEqual(slopes.length, 1, falls);
    const lowest = slopes[0].pts.reduce((a, b) => (b.z < a.z ? b : a));
    assert.ok(Math.abs(lowest[axis] - low) < 0.001 && Math.abs(lowest.z - EAVE) < 0.001, `${falls}: ${JSON.stringify(lowest)}`);
    assert.strictEqual(got.faces.filter((f) => f.kind === 'gable').length, 3, 'two sloping sides and the tall wall');
    once(got.faces, (x, y) => x < 10 && y < 6, 10, 6);
  }
});

test('a shed roof over an L-shaped house covers it once', () => {
  const inside = (x, y) => (y <= 4.08 && x < 10) || (x < 4.08 && y < 8.14);
  once(roof([floor([room(0, 0, 10, 4), room(0, 4.14, 4, 4)])], 'shed', { falls: 'bottom' }).faces, inside, 10, 8.1);
});

test('the ridge of a gable can be turned', () => {
  const ends = (ridge) => roof([floor([room(0, 0, 10, 6)])], 'gable', { ridge }).faces.filter((f) => f.kind === 'gable');
  assert.ok(ends('across').every((e) => e.pts.every((p) => Math.abs(p.x - e.pts[0].x) < 1e-6)));
  assert.ok(ends('down').every((e) => e.pts.every((p) => Math.abs(p.y - e.pts[0].y) < 1e-6)));
});

test('only choices that differ from the usual are kept with the plan', () => {
  assert.deepStrictEqual(Roof.clean({ type: 'gable', ridge: 'auto', colour: 'weathered', falls: 'left' }), { type: 'gable', pitch: 6, overhang: 0.4 });
  assert.deepStrictEqual(Roof.clean({ type: 'hip', colour: 'red', ridge: 'down' }), { type: 'hip', pitch: 6, overhang: 0.4, colour: 'red' });
  assert.strictEqual(Roof.clean({ type: 'shed', falls: 'up', colour: 'constructor' }).falls, 'bottom');
  assert.strictEqual(Roof.clean({ type: 'shed', colour: 'constructor' }).colour, undefined);
});

test('a house with a clipped corner is roofed from every wall, and covered once', () => {
  const clipped = { id: 'c', type: 'room', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 4 }, { x: 8, y: 6 }, { x: 0, y: 6 }] };
  for (const type of ['hip', 'gable', 'shed', 'flat']) {
    const got = roof([floor([clipped])], type);
    assert.ok(got.faces.length >= (type === 'flat' ? 1 : 4), type);
    assert.ok(got.faces.every((f) => f.kind !== 'gable'));
    once(got.faces, (x, y) => x + y < 14 + OUT * Math.SQRT2, 10, 6); // the walls, out to their faces
    if (type === 'gable') assert.match(got.notes.join(' '), /drawn as a hip/);
  }
});

test('angled walls on a dented outline are still left unroofed, and said so', () => {
  const dented = { id: 'd', type: 'room', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 3 }, { x: 4, y: 4 }, { x: 4, y: 9 }, { x: 0, y: 9 }] };
  const got = roof([floor([dented])], 'hip');
  assert.strictEqual(got.faces.length, 0);
  assert.match(got.notes.join(' '), /left without a roof/);
});
