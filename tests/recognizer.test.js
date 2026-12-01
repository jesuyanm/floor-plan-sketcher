/* Run with: node --test tests/ */
const test = require('node:test');
const assert = require('node:assert');
const { recognize } = require('../js/recognizer.js');
const M = require('../js/model.js');

/* Deterministic hand wobble so failures reproduce. */
function sketcher(seed) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  return (corners, jitter = 0.05) => {
    const out = [];
    for (let i = 1; i < corners.length; i++) {
      const [ax, ay] = corners[i - 1], [bx, by] = corners[i];
      for (let k = 0; k < 20; k++) {
        const t = k / 20;
        out.push({ x: ax + (bx - ax) * t + rand() * jitter, y: ay + (by - ay) * t + rand() * jitter });
      }
    }
    const [x, y] = corners[corners.length - 1];
    out.push({ x, y });
    return out;
  };
}
const arcPoints = (cx, cy, r, from, to) => Array.from({ length: 30 }, (_, i) => {
  const a = from + ((to - from) * i) / 29;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
});
const top = (r) => r.candidates[0].elements;
const room = (pts) => ({ id: 'r', type: 'room', label: '', pts: pts.map(([x, y]) => ({ x, y })) });
const bigRoom = room([[0, 0], [5, 0], [5, 4], [0, 4]]);

for (const seed of [1, 7, 42, 99, 123]) {
  const draw = sketcher(seed);

  test(`crooked line becomes one straight wall (seed ${seed})`, () => {
    const r = recognize(draw([[0, 0], [4, 0.3]]));
    assert.ok(r.confident);
    assert.equal(top(r).length, 1);
    assert.equal(top(r)[0].type, 'wall');
    assert.ok(Math.abs(top(r)[0].a.y - top(r)[0].b.y) < 1e-6, 'levelled');
  });

  test(`wobbly rectangle becomes a square-cornered room (seed ${seed})`, () => {
    const r = recognize(draw([[1, 1], [5.1, 1.15], [4.95, 4], [1.1, 3.9], [1.05, 1.1]], 0.08));
    assert.ok(r.confident);
    assert.equal(top(r)[0].type, 'room');
    const pts = top(r)[0].pts;
    assert.equal(pts.length, 4);
    assert.ok(Math.abs(pts[0].y - pts[1].y) < 1e-6);
    assert.ok(Math.abs(pts[1].x - pts[2].x) < 1e-6);
  });

  test(`L-shaped outline keeps six corners (seed ${seed})`, () => {
    const r = recognize(draw([[0, 0], [6, 0.1], [5.95, 2], [3, 2.05], [3.05, 5], [0.05, 4.95], [0, 0.05]]));
    assert.equal(top(r)[0].type, 'room');
    assert.equal(top(r)[0].pts.length, 6);
  });

  test(`small circle becomes a round column (seed ${seed})`, () => {
    const r = recognize(draw(arcPoints(2, 2, 0.22, 0, Math.PI * 2), 0.01));
    assert.equal(top(r)[0].type, 'column');
    assert.ok(top(r)[0].round);
  });

  test(`L stroke becomes two joined walls (seed ${seed})`, () => {
    const r = recognize(draw([[0, 0], [4, 0.1], [4.1, 3]]));
    assert.equal(top(r).length, 2);
    assert.deepStrictEqual(top(r)[0].b, top(r)[1].a);
  });

  test(`line along a wall asks window or door (seed ${seed})`, () => {
    const r = recognize(draw([[1.5, 0.05], [3, -0.04]], 0.03), { elements: [bigRoom] });
    assert.equal(r.confident, false);
    assert.deepStrictEqual(r.candidates.slice(0, 2).map((c) => c.key), ['window', 'door']);
  });

  test(`quarter arc against a wall becomes a door (seed ${seed})`, () => {
    const r = recognize(draw(arcPoints(1, 0, 0.9, Math.PI / 2, 0), 0.01), { elements: [bigRoom] });
    assert.ok(r.confident);
    assert.equal(top(r)[0].type, 'door');
    assert.ok(Math.abs(top(r)[0].a.y) < 1e-6 && Math.abs(top(r)[0].b.y) < 1e-6, 'sits on the wall');
    assert.equal(top(r)[0].side, 1, 'swings into the room');
  });

  test(`mid-sized rectangle asks what it is (seed ${seed})`, () => {
    const r = recognize(draw([[0, 0], [1.4, 0], [1.4, 0.9], [0, 0.9], [0, 0]], 0.02));
    assert.equal(r.confident, false);
  });
}

test('a shaky door curve keeps its width', () => {
  const stroke = arcPoints(1, 0, 0.9, Math.PI / 2, 0).map(([x, y], i) => {
    const w = Math.sin(i * 2.3) * 0.04;
    return { x: x + w, y: y - w };
  });
  const r = recognize(stroke, { elements: [bigRoom] });
  const door = r.candidates.find((c) => c.key === 'door').elements[0];
  assert.ok(Math.abs(Math.hypot(door.b.x - door.a.x, door.b.y - door.a.y) - 0.9) <= 0.1 + 1e-9);
});

const keys = (r) => r.candidates.map((c) => c.key);
const boxIn = (label, w, h) => {
  const host = { ...bigRoom, label };
  return recognize(sketcher(5)([[1, 1], [1 + w, 1], [1 + w, 1 + h], [1, 1 + h], [1, 1]], 0.02), { elements: [host] });
};

test('suggestions follow the room they are drawn in', () => {
  assert.equal(keys(boxIn('Bathroom', 1.7, 0.75))[0], 'bath');
  assert.equal(keys(boxIn('Bathroom', 0.4, 0.7))[0], 'toilet');
  assert.equal(keys(boxIn('Kitchen', 2.2, 0.6))[0], 'counter');
  assert.equal(keys(boxIn('Master bedroom', 1.5, 2))[0], 'bed');
  assert.ok(!keys(boxIn('Bathroom', 1.7, 0.75)).includes('sofa'));
});

test('touching things count as one object, but furniture stays apart from walls', () => {
  const box = (id, x, y) => ({ id, type: 'table', label: '', c: { x, y }, w: 1, h: 1, angle: 0 });
  const against = box('a', 0.55, 1), near = box('b', 1.65, 1), overlapping = box('c', 2.2, 1.3), far = box('d', 4, 3);
  const door = { id: 'o', type: 'door', label: '', a: { x: 1, y: 0 }, b: { x: 1.9, y: 0 }, side: 1 };
  const all = [bigRoom, door, against, near, overlapping, far];
  const ids = (el) => M.groupOf(all, el).map((e) => e.id).sort().join('');
  assert.equal(ids(against), 'abc');
  assert.equal(ids(far), 'd');
  assert.equal(ids(bigRoom), 'or');
  assert.equal(ids(door), 'o');
  assert.deepStrictEqual(M.within(all, { x: 3, y: 2 }, { x: 5, y: 4 }).map((e) => e.id), ['d']);
});

test('a tap is ignored', () => {
  assert.equal(recognize([{ x: 0, y: 0 }, { x: 0.02, y: 0 }]), null);
});

test('stops asking after the same answer twice', () => {
  const stroke = sketcher(3)([[1.5, 0], [3, 0]], 0.02);
  const first = recognize(stroke, { elements: [bigRoom] });
  const answer = { ...first.features, key: 'door' };
  const once = recognize(stroke, { elements: [bigRoom], memory: [answer] });
  assert.equal(once.confident, false);
  assert.equal(once.candidates[0].key, 'door');
  const twice = recognize(stroke, { elements: [bigRoom], memory: [answer, answer] });
  assert.ok(twice.confident && twice.remembered);
});

test('a keyword label changes the shape, an ordinary name does not', () => {
  assert.equal(M.applyLabel(bigRoom, 'Bedroom').type, 'room');
  assert.equal(M.applyLabel(bigRoom, 'Bath').type, 'room');
  assert.equal(M.applyLabel(room([[0, 0], [2, 0], [2, 1.5], [0, 1.5]]), 'Bed').type, 'bed');
  const wall = { id: 'w', type: 'wall', label: '', a: { x: 0, y: 0 }, b: { x: 1, y: 0 } };
  assert.equal(M.applyLabel(wall, 'window').type, 'window');
});
