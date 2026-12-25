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

test('moving ink keeps its pen pressure', () => {
  const ink = { id: 'i', type: 'ink', pts: [{ x: 0, y: 0, p: 0.9 }, { x: 1, y: 0, p: 0.2 }] };
  const moved = M.translate(ink, { x: 1, y: 1 });
  assert.deepStrictEqual(moved.pts[0], { x: 1, y: 1, p: 0.9 });
});

test('an underlay image is picked only when nothing is drawn on top', () => {
  const image = { id: 'u', type: 'image', c: { x: 0, y: 0 }, w: 10, h: 8, angle: 0 };
  const wall = { id: 'w', type: 'wall', a: { x: -1, y: 0 }, b: { x: 1, y: 0 } };
  assert.strictEqual(M.hitTest([image, wall], { x: 0, y: 0 }, 0.1, true).id, 'w');
  assert.strictEqual(M.hitTest([image, wall], { x: 3, y: 3 }, 0.1, true).id, 'u');
  assert.strictEqual(M.hitTest([image, wall], { x: 3, y: 3 }, 0.1, false), null);
});

test('hidden and locked layers cannot be edited', () => {
  const state = {
    layers: [{ id: 'a', visible: true, locked: true }, { id: 'b', visible: false, locked: false }, { id: 'c', visible: true, locked: false }],
    elements: ['a', 'b', 'c'].map((layer) => ({ id: layer, layer })),
  };
  assert.deepStrictEqual(M.visibleElements(state).map((e) => e.id), ['a', 'c']);
  assert.deepStrictEqual(M.editableElements(state).map((e) => e.id), ['c']);
});

const E = require('../js/edit.js');
const L = require('../js/library.js');
const close = (a, b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6, `${JSON.stringify(a)} != ${JSON.stringify(b)}`);

test('mirroring twice gives back the same door, and once flips its swing', () => {
  const door = { id: 'd', type: 'door', a: { x: 1, y: 1 }, b: { x: 2, y: 1 }, side: 1 };
  const once = E.mirror(door, 'x', { x: 0, y: 0 });
  close(once.a, { x: -1, y: 1 });
  assert.strictEqual(once.side, -1);
  assert.deepStrictEqual(E.mirror(once, 'x', { x: 0, y: 0 }), door);
});

test('a mirrored curve covers the mirrored points', () => {
  const curve = { id: 'c', type: 'curve', c: { x: 0, y: 0 }, r: 2, start: 0.2, sweep: 1.3 };
  for (const axis of ['x', 'y']) {
    const want = M.outline(curve).map((p) => (axis === 'x' ? { x: -p.x, y: p.y } : { x: p.x, y: -p.y }));
    M.outline(E.mirror(curve, axis, { x: 0, y: 0 })).forEach((p, i) => close(p, want[i]));
  }
});

test('pulling a plus dot adds a corner to a wall or a room', () => {
  const wall = { id: 'w', type: 'wall', layer: 'l', a: { x: 0, y: 0 }, b: { x: 4, y: 0 } };
  const split = E.dragHandle([wall], E.handles(wall)[2], { x: 2, y: 1 }, 'w2');
  assert.deepStrictEqual(split.map((e) => e.id), ['w', 'w2']);
  close(split[0].b, split[1].a);
  const moved = E.dragHandle(split, { id: 'w', kind: 'point', index: 1 }, { x: 2, y: 2 });
  close(moved[1].a, { x: 2, y: 2 }); // the joined wall follows

  const room = { id: 'r', type: 'room', pts: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }] };
  const [bigger] = E.dragHandle([room], E.handles(room)[1], { x: 1.5, y: -1 });
  assert.strictEqual(bigger.pts.length, 5);
  assert.strictEqual(E.removePoint(bigger, 1).pts.length, 4);
});

test('a wall can be bent and its curve angle changed', () => {
  const curve = E.bend({ id: 'w', type: 'wall', a: { x: 0, y: 0 }, b: { x: 4, y: 0 } }, 60);
  const ends = E.handles(curve).map((h) => h.p);
  close(ends[0], { x: 0, y: 0 });
  close(ends[1], { x: 4, y: 0 });
  assert.ok(Math.abs(Math.abs(curve.sweep) - Math.PI / 3) < 1e-6);
  assert.ok(Math.abs(Math.abs(E.setExtent(curve, 90).sweep) - Math.PI / 2) < 1e-6);
});

test('a door brought near a wall lines up with it', () => {
  const wall = { id: 'w', type: 'wall', a: { x: 0, y: 0 }, b: { x: 0, y: 5 } };
  const door = L.make(L.find('door'), { x: 0.2, y: 2 });
  const snapped = E.snapToWall(door, [wall]);
  assert.ok(Math.abs(snapped.a.x) < 1e-6 && Math.abs(snapped.b.x) < 1e-6);
  assert.ok(Math.abs(Math.abs(snapped.b.y - snapped.a.y) - 38 * 0.0254) < 1e-6); // a 36 in door in its frame opening
  assert.ok(Math.abs(require('../js/model.js').doorSize(snapped) - 36 * 0.0254) < 1e-6);
});

test('the lasso takes what is inside the loop and what the loop touches', () => {
  const inside = { id: 'a', type: 'wall', a: { x: 1, y: 1 }, b: { x: 2, y: 1 } };
  const across = { id: 'b', type: 'wall', a: { x: 1, y: 2 }, b: { x: 9, y: 2 } };
  const loop = [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }];
  const away = { id: 'c', type: 'wall', a: { x: 5, y: 1 }, b: { x: 6, y: 1 } };
  assert.deepStrictEqual(E.lasso([inside, across, away], loop).map((e) => e.id), ['a', 'b']);
  // a loop inside a room, clear of its walls, does not take the room
  assert.strictEqual(E.lasso([bigRoom], loop.map((p) => ({ x: p.x + 1, y: p.y + 0.5 }))).length, 0);
  assert.strictEqual(E.lasso([bigRoom], loop).length, 1);
});

test('changed lines follow the item and can be picked, moved and drawn', () => {
  const Lines = require('../js/lineedit.js');
  const square = { d: [['M', -0.5, -0.5], ['L', 0.5, -0.5], ['L', 0.5, 0.5], ['L', -0.5, 0.5], ['L', -0.5, -0.5], ['Z']], fill: null, pen: 1 };
  // both anchors sitting on one corner move together
  const moved = Lines.movePoint(square, -0.5, -0.5, 0.1, 0);
  assert.deepStrictEqual(moved.d[0], ['M', -0.4, -0.5]);
  assert.deepStrictEqual(moved.d[4], ['L', -0.4, -0.5]);
  assert.deepStrictEqual(square.d[0], ['M', -0.5, -0.5]);
  assert.strictEqual(Lines.hit([square], { x: 1, y: 0 }, 2, 1, 0.05), 0);
  assert.strictEqual(Lines.hit([square], { x: 0, y: 0 }, 2, 1, 0.05), -1);
  const stroke = Array.from({ length: 20 }, (_, i) => ({ x: i * 0.05, y: i % 2 ? 0.002 : 0 }));
  assert.deepStrictEqual(Lines.drawn(stroke, 2, 1, 0.005).d, [['M', 0, 0], ['L', 0.475, 0]]);
  const bed = { ...L.make(L.find('queen bed'), { x: 0, y: 0 }), lines: [square] };
  assert.ok(!('lines' in L.restyle(bed, L.find('king bed'))));
});

test('typed words find library items', () => {
  assert.strictEqual(L.find('door').name, 'Single door');
  assert.strictEqual(L.find('Add a king bed').name, 'King bed');
  assert.strictEqual(L.find('Kitchen'), null);
  for (const entry of L.ITEMS) assert.ok(entry.type in M.TYPE_NAMES, entry.name);
});

const H = require('../js/handwriting.js');

// slanted, stretched and shifted, so the ink never equals the built-in shapes
const scrawl = (word) => H.wordStrokes(word).map((s, i) => s.map((p) => ({
  x: p.x * 1.3 + (10 - p.y) * 0.15 + Math.sin(i * 7) * 0.3, y: p.y * 0.9 + Math.cos(i * 5) * 0.3,
})));

test('every word is read back from untidy writing', () => {
  for (const word of H.WORDS) {
    assert.strictEqual(H.read(scrawl(word)).ranked[0].word, word, word);
    assert.strictEqual(H.read(scrawl(word.toUpperCase())).ranked[0].word, word, word.toUpperCase());
  }
});

test('a straight line is not taken for a word', () => {
  assert.strictEqual(H.read([[{ x: 0, y: 0 }, { x: 40, y: 0 }]]), null);
});

test('every item word exists in the library', () => {
  for (const word of H.ITEM_WORDS) assert.ok(L.find(word), word);
});

test('letters that follow on are one piece of writing, distant strokes are not', () => {
  const d = [[{ x: 100, y: 100 }, { x: 120, y: 160 }]];
  assert.ok(H.continues(d, { x: 135, y: 130 }, 1));
  assert.ok(!H.continues(d, { x: 400, y: 130 }, 1));
  assert.ok(!H.continues(d, { x: 130, y: 320 }, 1));
});

test('two strokes or a tall stack are not writing', () => {
  assert.ok(H.looksWritten(H.wordStrokes('door')));
  assert.ok(!H.looksWritten(H.wordStrokes('door').slice(0, 2)));
  assert.ok(!H.looksWritten([0, 1, 2].map((i) => [{ x: 0, y: i * 50 }, { x: 10, y: i * 50 + 40 }])));
});

const S = require('../js/symbols.js');
const loop = (cx, cy, rx, ry) => Array.from({ length: 33 }, (_, i) => {
  const a = (i / 32) * Math.PI * 2;
  return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry };
});
const quad = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + 0.01]].map(([a, b]) => ({ x: a, y: b }));

test('a tank and a bowl is a toilet, facing the way it was drawn', () => {
  const up = S.recognise([quad(1, 1, 0.8, 0.3), loop(1.4, 1.8, 0.3, 0.45)]);
  assert.strictEqual(up.key, 'toilet');
  assert.strictEqual(up.element.angle, 0);
  const left = S.recognise([quad(0.6, 1, 0.3, 0.8), loop(1.4, 1.4, 0.45, 0.3)]);
  assert.strictEqual(left.key, 'toilet');
  assert.strictEqual(left.element.angle, -Math.PI / 2);
  const u = [[1.1, 1.35], [1.1, 1.9], [1.25, 2.2], [1.55, 2.2], [1.7, 1.9], [1.7, 1.35]].map(([x, y]) => ({ x, y }));
  assert.strictEqual(S.recognise([quad(1, 1, 0.8, 0.3), u]).key, 'toilet');
});

test('rings, pillows and crosses name other fittings', () => {
  const ring = (x, y) => loop(x, y, 0.12, 0.12);
  assert.strictEqual(S.recognise([quad(0, 0, 1, 1), ring(0.3, 0.3), ring(0.7, 0.3), ring(0.3, 0.7), ring(0.7, 0.7)]).key, 'stove');
  assert.strictEqual(S.recognise([quad(0, 0, 0.9, 0.7), loop(0.45, 0.35, 0.25, 0.18)]).key, 'sink');
  assert.strictEqual(S.recognise([quad(0, 0, 2.4, 1), loop(1.2, 0.5, 0.9, 0.3)]).key, 'bath');
  assert.strictEqual(S.recognise([quad(0, 0, 1.4, 2), quad(0.15, 0.15, 0.45, 0.3), quad(0.8, 0.15, 0.45, 0.3)]).key, 'bed');
  assert.strictEqual(S.recognise([quad(0, 0, 4, 3), quad(6, 0, 4, 3)]), null);
});

test('a single oval asks about a toilet', () => {
  const r = recognize(loop(2, 2, 0.3, 0.5), { scale: 100 });
  assert.strictEqual(r.confident, false);
  assert.strictEqual(r.candidates[0].key, 'toilet');
});

test('joined-up words are noticed and read', () => {
  const messy = (word) => H.cursiveStrokes(word).map((s) => s.map((p, i) => ({
    x: p.x * 1.2 + (10 - p.y) * 0.3 + Math.sin(i * 0.4) * 0.3, y: p.y + Math.cos(i * 0.3) * 0.3,
  })));
  for (const word of ['door', 'bed', 'toilet', 'window', 'sink', 'kitchen']) {
    assert.ok(H.looksWritten(messy(word)), word);
    assert.strictEqual(H.read(messy(word)).ranked[0].word, word, word);
  }
  assert.ok(!H.isScrawl(quad(0, 0, 4, 3)));
  assert.ok(!H.isScrawl([{ x: 0, y: 0 }, { x: 5, y: 0.1 }]));
});

const Ed = require('../js/edit.js');
const Lib = require('../js/library.js');

test('every word the app reads stands for something', () => {
  for (const word of H.ITEM_WORDS) assert.ok(Lib.find(word), word);
  assert.strictEqual(Lib.find('vanity').name, 'Vanity dresser');
  assert.strictEqual(Lib.find('Stove').name, 'Cooker');
});

test('pushing a room wall resizes the room and carries its door', () => {
  const room = { id: 'r', type: 'room', layer: 'l', pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] };
  const door = { id: 'd', type: 'door', layer: 'l', a: { x: 4, y: 1 }, b: { x: 4, y: 1.9 } };
  const [r2, d2] = Ed.pushEdge([room, door], { id: 'r', index: 1 }, { x: 1.02, y: 0.4 });
  assert.deepStrictEqual(r2.pts.map((p) => [p.x, p.y]), [[0, 0], [5, 0], [5, 3], [0, 3]]);
  assert.strictEqual(d2.a.x, 5);
});

test('pushing one of four joined walls stretches its neighbours', () => {
  const wall = (id, a, b) => ({ id, type: 'wall', layer: 'l', a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] } });
  const walls = [wall('n', [0, 0], [4, 0]), wall('e', [4, 0], [4, 3]), wall('s', [4, 3], [0, 3]), wall('w', [0, 3], [0, 0])];
  const next = Ed.pushEdge(walls, { id: 's', index: 0 }, { x: 0.5, y: -1 });
  assert.strictEqual(next[1].b.y, 2);
  assert.strictEqual(next[3].a.y, 2);
  assert.strictEqual(next[2].a.x, 4);
});

test('a wall drawn 12 degrees off is made level, and one 18 degrees off is left alone', () => {
  const steep = recognize([{ x: 0, y: 0 }, { x: 1.5, y: 0.49 }, { x: 3, y: 0.98 }], { scale: 60 });
  assert.notStrictEqual(steep.candidates[0].elements[0].a.y, steep.candidates[0].elements[0].b.y);
  const r = recognize([{ x: 0, y: 0 }, { x: 1.5, y: 0.32 }, { x: 3, y: 0.64 }], { scale: 60 });
  assert.strictEqual(r.candidates[0].elements[0].a.y, r.candidates[0].elements[0].b.y);
});

test('a lone D or R is a letter, a box or a ring is not', () => {
  for (const letter of ['D', 'R', 'B', 'd']) {
    const found = H.readLetter(H.wordStrokes(letter));
    assert.ok(found && found.letter.toUpperCase() === letter.toUpperCase(), letter);
  }
  assert.strictEqual(H.readLetter([quad(0, 0, 4, 3)]), null);
  assert.strictEqual(H.readLetter([loop(2, 2, 1, 1)]), null);
});

test('typing a room size resizes it and keeps its door on the wall', () => {
  const room = { id: 'r', type: 'room', layer: 'l', pts: [{ x: 1, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 4 }, { x: 1, y: 4 }] };
  const door = { id: 'd', type: 'door', layer: 'l', a: { x: 5, y: 2 }, b: { x: 5, y: 2.9 } };
  const [r2, d2] = Ed.resizeShape([room, door], ['r'], { w: 6 });
  assert.strictEqual(Math.round(r2.pts[1].x * 100) / 100, 7);
  assert.strictEqual(r2.pts[0].x, 1);
  assert.strictEqual(Math.round(d2.a.x * 100) / 100, 7);
  assert.strictEqual(Math.round((d2.b.y - d2.a.y) * 100) / 100, 0.9);
});

const U = require('../js/units.js');
const P = require('../js/projects.js');

test('feet and inches show and read fractions', () => {
  const m = 12 * U.FOOT + 6.5625 * U.INCH;
  assert.strictEqual(U.formatLength(m, 'ft', 16), '12′ 6 9/16″');
  assert.strictEqual(U.formatLength(m, 'ft', 4), '12′ 6 1/2″');
  assert.strictEqual(U.formatLength(11.9999 * U.INCH, 'ft', 16), '1′ 0″');
  for (const text of ['12\' 6 9/16"', '12’ 6-9/16”', '12 ft 6 9/16 in', '12-6 9/16', '150 9/16"']) {
    assert.ok(Math.abs(U.parseLength(text, 'ft') - m) < 1e-9, text);
  }
  assert.ok(Math.abs(U.parseLength('3/4', 'ft') - 0.75 * U.INCH) < 1e-9);
  assert.ok(Math.abs(U.parseLength('12.5', 'ft') - 12.5 * U.FOOT) < 1e-9);
  assert.strictEqual(U.parseLength('325 cm', 'm'), 3.25);
  assert.strictEqual(U.parseLength('3,25', 'm'), 3.25);
  assert.ok(Number.isNaN(U.parseLength('wide', 'ft')));
  assert.ok(Number.isNaN(U.parseLength('1/0', 'ft')));
});

test('walls snap to the project grid', () => {
  const r = recognize([{ x: 0.1, y: 0.05 }, { x: 1.5, y: 0.1 }, { x: 3, y: 0.02 }], { scale: 100, step: U.FOOT });
  const wall = r.candidates[0].elements[0];
  assert.ok(Math.abs(wall.b.x / U.FOOT - Math.round(wall.b.x / U.FOOT)) < 1e-6);
});

test('projects are kept apart', () => {
  const data = new Map([['floorplan.v1', 'first']]);
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
  const projects = P.create(storage);
  const first = projects.current().id;
  projects.open(null, 'Cabin', 'second');
  assert.strictEqual(data.get('floorplan.v1'), 'second');
  assert.strictEqual(projects.current().name, 'Cabin');
  projects.open(first);
  assert.strictEqual(data.get('floorplan.v1'), 'first');
  assert.strictEqual(projects.list().items.length, 2);
  // clearing a project that is not open keeps it but empties it
  const second = projects.list().items.find((q) => q.id !== first).id;
  assert.strictEqual(projects.clear(first), false);
  assert.strictEqual(projects.clear(second), true);
  assert.strictEqual(projects.list().items.length, 2);
  // deleting the open one opens the other; deleting the only one leaves a blank plan
  data.removeItem = undefined;
  storage.removeItem = (k) => data.delete(k);
  assert.strictEqual(projects.remove(first), 'switched');
  assert.strictEqual(projects.current().id, second);
  assert.strictEqual(projects.list().items.length, 1);
  assert.strictEqual(projects.remove(second), 'reset');
  assert.strictEqual(projects.list().items.length, 1);
  assert.strictEqual(data.get('floorplan.v1'), undefined);
});

const Walls = require('../js/walls.js');
const Edit = require('../js/edit.js');
const Units = require('../js/units.js');
const square = (extra = {}) => ({ id: 'r', layer: 'p', type: 'room', label: '', ...extra,
  pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] });
const same = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('inside and outside sizes allow for wall thickness, whichever way round the room was drawn', () => {
  for (const pts of [square().pts, square().pts.slice().reverse()]) {
    const sizes = Walls.roomSizes(pts, 0.2);
    const long = Math.max(sizes.inside.w, sizes.inside.h), short = Math.min(sizes.inside.w, sizes.inside.h);
    same(long, 3.8); same(short, 2.8);
    same(Math.max(sizes.outside.w, sizes.outside.h), 4.2);
  }
});

test('one thicker wall only moves its own faces, and follows the wall through edits', () => {
  const thick = Walls.setThickness([square()], ['r'], 0.4, { id: 'r', index: 1 })[0];
  assert.deepStrictEqual(thick.pts.map((p) => p.t), [undefined, 0.4, undefined, undefined]);
  const sizes = Walls.roomSizes(thick.pts, 0.2);
  same(sizes.inside.w, 4 - 0.1 - 0.2);
  same(sizes.outside.w, 4 + 0.1 + 0.2);
  const pushed = Edit.pushEdge([thick], { id: 'r', index: 1 }, { x: 1, y: 0 })[0];
  assert.strictEqual(pushed.pts[1].t, 0.4);
  const pulled = Edit.dragHandle([thick], { id: 'r', kind: 'add', index: 1 }, { x: 5, y: 1.5 })[0];
  assert.deepStrictEqual(pulled.pts.map((p) => p.t), [undefined, 0.4, 0.4, undefined, undefined]);
  assert.deepStrictEqual(pulled.pts[0], { x: 0, y: 0 });
  assert.deepStrictEqual(pulled.pts[3], { x: 4, y: 3 });
});

test('a shared wall changes in both rooms, and 0 goes back to the project thickness', () => {
  const other = { ...square(), id: 's', pts: square().pts.map((p) => ({ x: p.x + 4, y: p.y })) };
  const both = Walls.setThickness([square(), other], ['r'], 0.3, { id: 'r', index: 1 });
  assert.strictEqual(both[1].pts[3].t, 0.3);
  const back = Walls.setThickness(both, ['r'], 0, { id: 'r', index: 1 });
  assert.ok(back.every((r) => r.pts.every((p) => !('t' in p))));
});

test('a measurement catches inner and outer corners and faces', () => {
  const found = Walls.targets([square()], 0.2);
  const inner = Walls.snapMeasure(found, { x: 0.13, y: 0.12 }, 0.1, 0.01);
  same(inner.x, 0.1); same(inner.y, 0.1);
  const face = Walls.snapMeasure(found, { x: 3.87, y: 1.5 }, 0.1, 0.01, inner);
  same(face.x, 3.9);
  const across = Walls.snapMeasure(found, { x: 3.87, y: 0.14 }, 0.1, 0.01, inner);
  same(across.y, inner.y);
});

test('wall thickness is read in inches or centimetres', () => {
  same(Units.parseThickness('4 1/2', 'ft'), 4.5 * 0.0254);
  same(Units.parseThickness('20', 'm'), 0.2);
  same(Units.parseThickness('1\'', 'ft'), 0.3048);
  assert.strictEqual(Units.formatThickness(4.5 * 0.0254, 'ft'), '4 1/2"');
  assert.strictEqual(Units.formatThickness(0.1524, 'ft'), '6"');
  assert.strictEqual(Units.formatThickness(0.15, 'm'), '15 cm');
});

/* ---------- library, arcs and arranging ---------- */

const Fit = require('../js/fittings.js');
const G2 = require('../js/geometry.js');
const wallOf = () => ({ id: 'w', type: 'wall', label: 'North', thick: 0.2, a: { x: 0, y: 0 }, b: { x: 4, y: 0 } });
const boxAt = (id, x, y, w = 1, h = 1) => ({ id, type: 'furniture', style: 'table', label: '', c: { x, y }, w, h, angle: 0 });

test('every word that found something before still finds it', () => {
  const words = require('./library-words.json');
  const lost = Object.entries(words).filter(([word, name]) => (Lib.find(word) || {}).name !== name);
  assert.deepStrictEqual(lost, []);
});

test('library names are unique and every furniture style has a drawing', () => {
  const names = Lib.ITEMS.map((i) => i.name.toLowerCase());
  assert.strictEqual(new Set(names).size, names.length);
  assert.ok(names.length >= 340);
  const blank = Lib.ITEMS.filter((i) => i.type === 'furniture' && !Fit.has(i.style)).map((i) => i.name);
  assert.deepStrictEqual(blank, []);
});

test('ready-made rooms and yards are built from real items', () => {
  assert.ok(Lib.SETS.length >= 20);
  const names = Lib.SETS.map((s) => s.name);
  assert.strictEqual(new Set(names).size, names.length);
  for (const set of Lib.SETS) {
    const parts = Lib.build(set, { x: 0, y: 0 });
    assert.strictEqual(parts.some((p) => p.type === 'room'), set.walls, set.name);
    // everything stays within the set, give or take a hedge or a wall's thickness
    for (const part of parts) {
      for (const q of M.outline(part)) {
        assert.ok(Math.abs(q.x) <= set.w / 2 + 0.1 && Math.abs(q.y) <= set.h / 2 + 0.1, `${set.name}: ${part.item || part.type}`);
      }
    }
  }
});

test('doors stand open by degrees or by share, within their limits', () => {
  assert.strictEqual(M.doorOpen({ type: 'door' }), 90);
  assert.strictEqual(M.doorOpen({ type: 'door', open: 0 }), 0);
  assert.strictEqual(M.doorOpen({ type: 'door', open: 400 }), 180);
  assert.strictEqual(M.doorSwing({ type: 'door', style: 'pocket' }).unit, '%');
  assert.strictEqual(M.doorOpen({ type: 'sliding' }), 0);
  assert.strictEqual(M.doorSwing({ type: 'door', style: 'revolving' }), null);
  assert.strictEqual(M.doorSwing({ type: 'window' }), null);
  assert.ok(!('open' in Lib.restyle({ type: 'door', open: 30, a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, side: 1 }, Lib.find('pocket door') || Lib.ITEMS.find((i) => i.name === 'Pocket door'))));
});

test('room names hide for one room or for all, with their handwriting', () => {
  const room = { id: 'r', type: 'room' }, other = { id: 's', type: 'room', nameShown: true };
  const ink = [{ id: 'i', type: 'ink', on: 'r' }, { id: 'j', type: 'ink', on: 's' }, { id: 'k', type: 'ink' }];
  const all = [room, other, ...ink];
  assert.deepStrictEqual([...M.hiddenNotes(all, { names: true })], []);
  assert.deepStrictEqual([...M.hiddenNotes(all, {})], []);
  assert.deepStrictEqual([...M.hiddenNotes(all, { names: false })], ['i']);
  assert.deepStrictEqual([...M.hiddenNotes([{ ...room, nameShown: false }, other, ...ink], { names: true })], ['i']);
});

test('what stands on a deck or rug is picked before it, and an eraser crossing it leaves it', () => {
  const at = { x: 0, y: 0 };
  const chair = { id: 'c', ...Lib.make(Lib.find('chair'), at) };
  const deck = { id: 'd', ...Lib.make(Lib.find('deck'), at) };
  assert.strictEqual(M.hitTest([chair, deck], at, 0.05).id, 'c');
  assert.strictEqual(M.hitTest([deck], { x: 1, y: 0.5 }, 0.05).id, 'd');
  assert.strictEqual(M.hitTest([deck], { x: 1, y: 0.5 }, 0.05, false), null);
  assert.strictEqual(M.hitTest([deck], { x: 2, y: 0 }, 0.05, false).id, 'd');
  const loop = [{ x: -0.5, y: -0.5 }, { x: 0.5, y: -0.5 }, { x: 0.5, y: 0.5 }, { x: -0.5, y: 0.5 }];
  assert.deepStrictEqual(E.lasso([chair, deck], loop).map((e) => e.id), ['c']);
});

const Dxf = require('../js/dxfread.js');
const CadOut = require('../js/export.js');
const Backup = require('../js/backup.js');
const Mesh = require('../js/mesh3d.js');

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('a DXF this app writes reads back the same way up and the same size', () => {
  const text = CadOut.dxf({ unit: 1000, layers: [['A-WALL', 7]],
    blocks: [{ name: 'B1', entities: [{ layer: '0', line: [[0, 0], [1, 0]] }] }],
    entities: [{ layer: 'A-WALL', line: [[1, 2], [4, 2]] }, { layer: 'A-WALL', line: [[4, 2], [4, 5]] },
      { layer: 'A-FURN', insert: 'B1', at: [2, 3], angle: -90, mirrored: false },
      { layer: 'A-ANNO', text: 'Kitchen', at: [2, 4], height: 0.2, angle: 0 }] });
  const read = Dxf.parse(text);
  const unit = Dxf.unitOf(read, false);
  assert.deepStrictEqual(unit, { metres: 0.001, guessed: false });
  const walls = read.paths.filter((p) => p.layer === 'A-WALL');
  assert.strictEqual(walls.length, 1, 'lines that meet are joined');
  assert.strictEqual(walls[0].pts.length, 3);
  const xs = walls[0].pts.map((p) => p[0] / 1000), ys = walls[0].pts.map((p) => p[1] / 1000);
  near(Math.min(...xs), 1); near(Math.max(...xs), 4); near(Math.min(...ys), 2); near(Math.max(...ys), 5);
  const item = read.paths.find((p) => p.layer === 'A-FURN'); // takes the layer it is placed on
  near(item.pts[1][0] / 1000, 2); near(item.pts[1][1] / 1000, 4); // turned a quarter clockwise on screen
  assert.deepStrictEqual(read.texts.map((t) => [t.text, t.at[0] / 1000, t.at[1] / 1000]), [['Kitchen', 2, 4]]);
});

test('DXF curves, bulges and circles are followed', () => {
  const file = (...rows) => ['0', 'SECTION', '2', 'ENTITIES', ...rows.map(String), '0', 'ENDSEC', '0', 'EOF'].join('\n');
  const half = Dxf.parse(file(0, 'LWPOLYLINE', 70, 0, 10, 0, 20, 0, 42, 1, 10, 2, 20, 0)).paths[0].pts;
  for (const [x, y] of half) near(Math.hypot(x - 1, y), 1);
  assert.ok(Math.max(...half.map((p) => p[1])) > 0.99, 'a positive bulge runs anticlockwise, below the chord when y is up');
  const circle = Dxf.parse(file(0, 'CIRCLE', 10, 5, 20, 5, 40, 2)).paths[0].pts;
  for (const [x, y] of circle) near(Math.hypot(x - 5, y + 5), 2);
  const spline = Dxf.parse(file(0, 'SPLINE', 71, 2, 40, 0, 40, 0, 40, 0, 40, 1, 40, 1, 40, 1, 10, 0, 20, 0, 10, 1, 20, 2, 10, 2, 20, 0)).paths[0].pts;
  near(spline[0][0], 0); near(spline[spline.length - 1][0], 2);
  assert.ok(Math.abs(spline[spline.length >> 1][1] + 1) < 0.1);
  assert.throws(() => Dxf.parse('AutoCAD Binary DXF'), /binary/);
  assert.throws(() => Dxf.parse('hello'), /not a DXF/);
});

test('a DXF block that places itself does not run away', () => {
  const text = ['0', 'SECTION', '2', 'BLOCKS', '0', 'BLOCK', '2', 'A', '0', 'LINE', '10', '0', '20', '0', '11', '1', '21', '0',
    '0', 'INSERT', '2', 'A', '10', '1', '20', '1', '0', 'ENDBLK', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES',
    '0', 'INSERT', '2', 'A', '10', '0', '20', '0', '0', 'ENDSEC', '0', 'EOF'].join('\n');
  assert.ok(Dxf.parse(text).paths.length <= 8);
});

test('automatic copies keep the newest and one for each recent day', () => {
  const now = Date.UTC(2026, 11, 1, 12), hour = 3600000;
  const versions = Array.from({ length: 200 }, (_, i) => ({ id: i, time: now - i * hour * 12 }));
  const gone = new Set(Backup.surplus(versions, now));
  const kept = versions.filter((v) => !gone.has(v.id));
  for (let i = 0; i < 30; i++) assert.ok(!gone.has(i));
  assert.ok(kept.length >= 40 && kept.length <= 50, String(kept.length));
  assert.ok(gone.has(199));
  assert.deepStrictEqual(Backup.surplus(versions.slice(0, 5), now), []);
});

test('one backup file holds every project', () => {
  const text = Backup.pack([{ name: 'House', data: JSON.stringify({ elements: [], units: 'ft' }) }, { name: 'Empty', data: '' }], 5);
  const back = Backup.unpack(JSON.parse(text));
  assert.deepStrictEqual(back, [{ name: 'House', plan: { elements: [], units: 'ft' } }]);
  assert.strictEqual(Backup.unpack({ elements: [] }), null);
});

test('3D walls leave doors and windows open', () => {
  assert.strictEqual(Mesh.triangulate([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 2 }]).length, 4);
  const wall = { id: 'w', type: 'wall', a: { x: 0, y: 0 }, b: { x: 4, y: 0 } };
  const window = { id: 'n', type: 'window', a: { x: 1, y: 0 }, b: { x: 2, y: 0 } };
  const plain = Mesh.build([wall], { height: 2.4 });
  assert.deepStrictEqual([plain.min[1], plain.max[1]].map((n) => Math.round(n * 100) / 100), [0, 2.4]);
  const holed = Mesh.build([wall, window], { height: 2.4 });
  assert.ok(holed.solid.length > plain.solid.length);
  assert.ok(holed.clear.length > 0, 'glass');
  assert.deepStrictEqual(Mesh.heights(window, 2.4).map((n) => Math.round(n * 100) / 100), [0.9, 2.1]);
  assert.deepStrictEqual(Mesh.gapsIn(wall.a, wall.b, 0.15, [window]).map((g) => [g.from, g.to]), [[1, 2]]);
});

test('every library item and ready-made set can be built in 3D', () => {
  const list = Lib.ITEMS.map((item) => [{ id: 'x', ...Lib.make(item, { x: 0, y: 0 }) }])
    .concat(Lib.SETS.map((set) => Lib.build(set, { x: 0, y: 0 }).map((e, i) => ({ id: `s${i}`, ...e }))));
  for (const elements of list) {
    const mesh = Mesh.build(elements, { height: 2.4 });
    for (const part of [mesh.solid, mesh.clear]) assert.ok(part.every(Number.isFinite), elements[0].item || elements[0].type);
  }
});

test('imported lines are picked one at a time', () => {
  const line = (id) => ({ id, type: 'sketch', imported: true, pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }] });
  assert.deepStrictEqual(M.groupOf([line('a'), line('b')], line('a')).map((e) => e.id), ['a']);
});

test('a placed item remembers which one it was', () => {
  const entry = Lib.ITEMS.find((i) => i.type === 'furniture');
  const el = Lib.make(entry, { x: 0, y: 0 });
  assert.strictEqual(el.item, entry.name);
  assert.strictEqual(Lib.match(el).name, entry.name);
});

test('a room wall bows out by its arc extent and the floor grows with it', () => {
  const flat = square();
  const turns = flat.pts.reduce((s, p, i) => {
    const q = flat.pts[(i + 1) % flat.pts.length];
    return s + p.x * q.y - p.y * q.x;
  }, 0) < 0 ? -1 : 1;
  const bowed = E.setExtent(flat, 90 * turns, 0);
  const area = (el) => Math.abs(M.outline(el).reduce((s, p, i, a) => s + p.x * a[(i + 1) % a.length].y - p.y * a[(i + 1) % a.length].x, 0)) / 2;
  assert.ok(area(bowed) > area(flat) + 0.5);
  assert.ok(area(E.setExtent(flat, -90 * turns, 0)) < area(flat) - 0.5);
  assert.strictEqual(E.setExtent(bowed, 0, 0).pts[0].arc, undefined);
});

test('a wall becomes a curve and back without moving its ends or losing its details', () => {
  const curve = E.setExtent(wallOf(), 180);
  assert.strictEqual(curve.type, 'curve');
  assert.strictEqual(curve.thick, 0.2);
  assert.strictEqual(curve.label, 'North');
  same(curve.r, 2);
  const [a, b] = E.endsOf(curve);
  same(a.x, 0); same(a.y, 0); same(b.x, 4); same(b.y, 0);
  const back = E.setExtent(curve, 0);
  assert.strictEqual(back.type, 'wall');
  same(back.b.x, 4);
});

test('mirroring a room with a curved wall keeps it bowing the same way', () => {
  const bowed = E.setExtent(square(), 90, 0);
  const area = (el) => G2.polygonArea(M.outline(el));
  const flipped = E.mirror(bowed, 'x', { x: 0, y: 0 });
  assert.ok(Math.abs(area(flipped) - area(bowed)) < 1e-6);
});

test('items line up, space out and duplicate', () => {
  const things = [boxAt('a', 0, 0), boxAt('b', 3, 1), boxAt('c', 10, 2)];
  const ids = ['a', 'b', 'c'];
  assert.ok(E.align(things, ids, 'left').every((e) => Math.abs(e.c.x) < 1e-6));
  same(E.align(things, ids, 'across')[1].c.x, 5);
  let n = 0;
  const copies = E.duplicate([{ ...things[0], group: 'g' }, { ...things[1], group: 'g' }], ['a', 'b'], () => `n${++n}`);
  assert.strictEqual(copies.length, 2);
  assert.ok(copies[0].group && copies[0].group !== 'g' && copies[0].group === copies[1].group);
  assert.notStrictEqual(copies[0].id, 'a');
});

test('dragging the size knob keeps the opposite corner where it was', () => {
  const bigger = E.resizeBox(boxAt('a', 0, 0), { x: 1.5, y: 0.5 }, 0.05);
  same(bigger.w, 2); same(bigger.h, 1);
  same(bigger.c.x - bigger.w / 2, -0.5); same(bigger.c.y - bigger.h / 2, -0.5);
});

test('a curved room can still be resized by typing its size', () => {
  const bowed = E.setExtent(square(), 60, 0);
  const [next] = E.resizeShape([bowed], ['r'], { w: M.outline(bowed).reduce((m, p) => Math.max(m, p.x), -Infinity) - M.outline(bowed).reduce((m, p) => Math.min(m, p.x), Infinity) + 1 });
  const width = (el) => Math.max(...M.outline(el).map((p) => p.x)) - Math.min(...M.outline(el).map((p) => p.x));
  assert.ok(Math.abs(width(next) - width(bowed) - 1) < 0.01, `${width(next)} from ${width(bowed)}`);
});

test('furniture settles flush on a wall face, turned to match it', () => {
  const wall = { id: 'w', type: 'wall', thick: 0.2, a: { x: 0, y: 0 }, b: { x: 4, y: 0 } };
  const loose = { ...boxAt('a', 2, 0.62, 1.4, 0.8), angle: 0.12 };
  const set = E.snapToWall(loose, [wall], 0.25, 0.15);
  same(set.angle, 0); same(set.c.x, 2); same(set.c.y, 0.5);
  assert.deepStrictEqual(E.snapToWall(boxAt('b', 2, 2), [wall], 0.25, 0.15), boxAt('b', 2, 2));
  // placed below the wall it turns its back to it; above the wall it spins round
  same(Math.abs(E.snapToWall(boxAt('c', 2, 0.6), [wall], 0.25, 0.15, true).angle), 0);
  same(Math.abs(E.snapToWall(boxAt('d', 2, -0.6), [wall], 0.25, 0.15, true).angle), Math.PI);
});

test('furniture tucks into a corner and follows a slanted wall', () => {
  const walls = [{ id: 'a', type: 'wall', a: { x: 0, y: 0 }, b: { x: 4, y: 0 } },
    { id: 'b', type: 'wall', a: { x: 0, y: 0 }, b: { x: 0, y: 4 } }];
  const set = E.snapToWall(boxAt('x', 0.7, 0.65), walls, 0.25, 0.2);
  same(set.c.x, 0.6); same(set.c.y, 0.6);
  const slant = { id: 's', type: 'wall', a: { x: 0, y: 0 }, b: { x: 3, y: 3 } };
  const tilted = E.snapToWall(boxAt('y', 2, 1), [slant], 0.3, 0.2);
  same(tilted.angle, Math.PI / 4);
});

test('the grid only pulls when already close to a line', () => {
  same(G2.soft(1.05, 0.5, 0.01), 1);
  same(G2.soft(1.22, 0.5, 0.01), 1.22);
  same(G2.soft(1.4, 0.5, 0.01), 1.5);
});

test('a loop that only touches a table takes it, but not one that misses', () => {
  const table = boxAt('t', 2, 2);
  const around = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  assert.strictEqual(E.lasso([table], around(1.7, 1.3, 2.7, 2.7)).length, 1);
  assert.strictEqual(E.lasso([table], around(2.3, 1.3, 3.5, 2.7)).length, 1);
  assert.strictEqual(E.lasso([table], around(3.2, 1.3, 4, 2.7)).length, 0);
});

test('sinks come square and rectangular, and can be switched in the panel', () => {
  assert.strictEqual(Lib.find('square sink').name, 'Square sink');
  assert.strictEqual(Lib.find('rectangular basin').name, 'Rectangular basin');
  const basin = Lib.make(Lib.find('basin'), { x: 0, y: 0 });
  const names = Lib.variants(basin).map((i) => i.name);
  for (const name of ['Square basin', 'Rectangular basin', 'Square sink', 'Double square sink']) assert.ok(names.includes(name), name);
});

const quadOf = (cx, cy, w, h) => {
  const c = [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2], [cx - w / 2, cy - h / 2]];
  return c.slice(1).flatMap(([x, y], i) => Array.from({ length: 15 }, (_, k) => ({ x: c[i][0] + ((x - c[i][0]) * k) / 14, y: c[i][1] + ((y - c[i][1]) * k) / 14 })));
};
const ringOf = (cx, cy, r) => Array.from({ length: 41 }, (_, i) => ({ x: cx + r * Math.cos((i * Math.PI) / 20), y: cy + r * Math.sin((i * Math.PI) / 20) }));

test('a drawn sink keeps the shape and size it was drawn with', () => {
  const Sym = require('../js/symbols.js');
  const made = (strokes) => Sym.recognise(strokes);
  const square = made([quadOf(0, 0, 0.6, 0.6), quadOf(0, 0.03, 0.44, 0.4)]);
  assert.strictEqual(square.element.style, 'square');
  same(square.element.w, 0.6); same(square.element.h, 0.6);
  const long = made([quadOf(0, 0, 1, 0.5), quadOf(0, 0.02, 0.8, 0.34)]);
  assert.strictEqual(long.element.item, 'Rectangular sink');
  same(long.element.w, 1); same(long.element.h, 0.5);
  const pair = made([quadOf(0, 0, 1.2, 0.5), quadOf(-0.28, 0, 0.45, 0.34), quadOf(0.28, 0, 0.45, 0.34)]);
  assert.strictEqual(pair.element.style, 'doublesquare');
  assert.strictEqual(made([ringOf(0, 0, 0.3), ringOf(0, 0, 0.18)]).element.style, 'round');
  assert.strictEqual(made([quadOf(0, 0, 1.4, 2), quadOf(0, -0.7, 0.8, 0.35)]).key, 'bed');
});

test('with light snapping a drawn wall keeps its length unless it is close to a grid line', () => {
  const draw = (to, extra) => recognize([{ x: 0, y: 0 }, { x: to / 2, y: 0 }, { x: to, y: 0 }], { scale: 60, step: 0.5, fine: 0.01, ...extra }).candidates[0].elements[0];
  same(draw(3.2).b.x, 3);
  same(draw(3.2, { pull: 0.1 }).b.x, 3.2);
  same(draw(3.04, { pull: 0.1 }).b.x, 3);
});

const roomOf = (id, x0, y0, x1, y1) => ({ id, type: 'room', label: '', pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });

test('furniture settles on the inside of a room, even if dragged part way through the wall', () => {
  for (const room of [roomOf('r', 0, 0, 4, 3), { ...roomOf('r', 0, 0, 4, 3), pts: roomOf('r', 0, 0, 4, 3).pts.reverse() }]) {
    const place = (x, y) => E.snapToWall(boxAt('a', x, y), [room], 0.2, 0.2);
    same(place(2, 0.7).c.y, 0.6);   // just inside
    same(place(2, -0.2).c.y, 0.6);  // pushed through: comes back in
    same(place(2, -0.65).c.y, -0.6); // carried right out: sits on the outer face
    same(place(2, 1.5).c.y, 1.5);   // nowhere near
  }
});

test('beside a shared wall furniture stays in the room it is in', () => {
  const rooms = [roomOf('a', 0, 0, 4, 3), roomOf('b', 4, 0, 8, 3)];
  same(E.snapToWall(boxAt('x', 3.4, 1.5), rooms, 0.2, 0.2).c.x, 3.4);
  same(E.snapToWall(boxAt('x', 3.55, 1.5), rooms, 0.2, 0.2).c.x, 3.4);
  same(E.snapToWall(boxAt('y', 4.45, 1.5), rooms, 0.2, 0.2).c.x, 4.6);
});

test('a pushed wall catches its inside face on furniture, but only when close', () => {
  const things = [roomOf('r', 0, 0, 4, 3), boxAt('a', 2.5, 1.5)]; // right side of the table is at 3
  const push = (dx) => E.pushEdge(things, { id: 'r', index: 1 }, { x: dx, y: 0 }, 0.5, 0.01, 0.05, { reach: 0.1, thickness: 0.2 })[0].pts[1].x;
  same(push(-0.84), 3.1);  // face lies against the table
  same(push(-0.62), 3.38); // too far off to catch
});

test('a room can be taken with or without what is in it', () => {
  const door = (id, x, y) => ({ id, type: 'door', a: { x, y }, b: { x: x + 0.9, y } });
  const things = [roomOf('a', 0, 0, 4, 3), roomOf('b', 4, 0, 8, 3), roomOf('closet', 0.2, 0.2, 1.2, 1.2),
    boxAt('bed', 2.5, 1.5), boxAt('other', 6, 1.5), door('front', 1, 3),
    { id: 'shared', type: 'door', a: { x: 4, y: 1 }, b: { x: 4, y: 1.9 } }];
  const ids = (list) => list.map((e) => e.id).sort();
  assert.deepStrictEqual(ids(E.contentsOf(things, ['a'])), ['bed', 'closet']);
  assert.deepStrictEqual(ids(E.openingsOn(things, ['a'])), ['front', 'shared']);
  assert.deepStrictEqual(ids(E.openingsOn(things, ['a'], false)), ['front']);
  assert.deepStrictEqual(ids(E.openingsOn(things, ['a', 'b'], false)), ['front', 'shared']);
});

const Out = require('../js/export.js');

const sample = () => {
  const c = Out.recorder(100, 80);
  c.beginGroup('Round table');
  c.save(); c.translate(10, 20); c.scale(2, 2);
  c.fillStyle = '#ff0000'; c.strokeStyle = 'rgba(0, 0, 255, 0.5)'; c.lineWidth = 1;
  c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fill(); c.stroke();
  c.restore();
  c.endGroup();
  c.font = '600 12px sans-serif'; c.textAlign = 'center'; c.fillText('12′ 6″ <hall>', 50, 40);
  return c;
};

test('an export records what the renderer draws', () => {
  const [group, fill, stroke] = sample().shapes;
  assert.strictEqual(group.name, 'Round table');
  assert.deepStrictEqual(fill.color, [1, 0, 0]);
  assert.strictEqual(stroke.alpha, 0.5);
  assert.strictEqual(stroke.width, 2);
  same(fill.segments[0][1], 20); same(fill.segments[0][2], 20);
});

test('SVG keeps each item as a group and escapes lettering', () => {
  const text = Out.svg(sample().shapes, 100, 80);
  assert.match(text, /<g id="Round-table">/);
  assert.match(text, /&lt;hall&gt;/);
  assert.match(text, /viewBox="0 0 100 80"/);
});

test('PDF is well formed: every object is where the table says', () => {
  const bytes = Out.pdf(sample().shapes, { width: 612, height: 792, notes: [{ text: 'My plan (1)', x: 36, y: 750 }] });
  const text = Buffer.from(bytes).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.match(text, /My plan \\\(1\\\)/);
  const start = Number(/startxref\n(\d+)/.exec(text)[1]);
  assert.ok(text.slice(start).startsWith('xref'));
  const offsets = [...text.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  offsets.forEach((at, i) => assert.ok(text.slice(at).startsWith(`${i + 1} 0 obj`)));
});

test('DXF writes blocks that are placed by name, with y upwards', () => {
  const text = CadOut.dxf({ unit: 1000, layers: [['A-FURN', 8]],
    blocks: [{ name: 'BED_1', entities: [{ layer: '0', line: [[0, 0], [1, 0]] }] }],
    entities: [{ layer: 'A-FURN', insert: 'BED_1', at: [2, 3], angle: 90 }] });
  const lines = text.split('\r\n');
  const at = lines.indexOf('INSERT');
  assert.deepStrictEqual(lines.slice(at + 3, at + 11), ['2', 'BED_1', '10', '2000', '20', '-3000', '30', '0']);
  assert.ok(text.endsWith('EOF\r\n'));
  assert.strictEqual(Out.dxfName('Bed, king (US)'), 'BED_KING_US');
});

/* ---------- every corner of a room or box is a right angle ---------- */

const rightAngles = (pts) => pts.every((p, i) => {
  const a = { x: p.x - pts[(i + pts.length - 1) % pts.length].x, y: p.y - pts[(i + pts.length - 1) % pts.length].y };
  const b = { x: pts[(i + 1) % pts.length].x - p.x, y: pts[(i + 1) % pts.length].y - p.y };
  return Math.abs(a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y)) < 1e-6;
});

for (const seed of [3, 11, 58]) {
  const draw = sketcher(seed);
  const asRoom = (r) => top(r).find((e) => e.type === 'room');

  test(`a leaning four-sided room gets right-angle corners (seed ${seed})`, () => {
    // 80 and 100 degree corners, like a quick sketch
    const r = recognize(draw([[1, 1], [5, 1], [5.7, 4], [1.7, 4], [1, 1]], 0.05));
    const found = asRoom(r);
    assert.ok(found, 'a room is offered');
    assert.equal(found.pts.length, 4);
    assert.ok(rightAngles(found.pts), JSON.stringify(found.pts));
  });

  test(`a room drawn about 30 degrees off level keeps its tilt but has right angles (seed ${seed})`, () => {
    const c = Math.cos(0.52), s = Math.sin(0.52);
    const turn = ([x, y]) => [3 + x * c - y * s, 3 + x * s + y * c];
    const r = recognize(draw([[0, 0], [5, 0], [5, 3], [0, 3], [0, 0]].map(turn), 0.05));
    const found = asRoom(r);
    assert.ok(found && rightAngles(found.pts), 'right angles');
  });

  test(`a lopsided L-shaped outline has only right angles (seed ${seed})`, () => {
    const r = recognize(draw([[0, 0], [6, 0.5], [5.6, 2.2], [3, 2.0], [3.4, 5], [0.3, 5.4], [0, 0.1]], 0.04));
    const found = asRoom(r);
    assert.ok(found && found.pts.length === 6 && rightAngles(found.pts), found && JSON.stringify(found.pts));
  });

  test(`a box drawn slightly tilted is levelled (seed ${seed})`, () => {
    const r = recognize(draw([[1, 1], [3.5, 1.7], [3.1, 3.2], [0.6, 2.5], [1, 1]], 0.03));
    const found = asRoom(r);
    assert.ok(found && rightAngles(found.pts));
  });
}

test('a change of style is only ever to the same sort of thing, and really changes it', () => {
  const offered = (name) => Lib.variants(Lib.make(Lib.find(name), { x: 0, y: 0 })).map((i) => i.name);
  const all = (name, pattern) => { const got = offered(name); assert.ok(got.length > 1, name); for (const other of got) assert.match(other, pattern, `${name} offered ${other}`); };
  all('Sink cabinet, white farmhouse', /sink/i);
  all('Double bed', /bed/i);
  all('Dishwasher', /dishwasher/i);
  all('Coffee table', /coffee table/i);
  const plain = Lib.make(Lib.find('Dishwasher'), { x: 1, y: 2 });
  const other = Lib.restyle(plain, Lib.find('Dishwasher, two drawers'));
  assert.deepStrictEqual(other.unit, Lib.find('Dishwasher, two drawers').unit);
  assert.strictEqual(other.c.x, 1);
  const door = Lib.make(Lib.find('Six panel door, white'), { x: 0, y: 0 });
  const slab = Lib.restyle(door, Lib.find('Louvred door, white'));
  assert.strictEqual(slab.leaf, Lib.find('Louvred door, white').leaf);
});

test('glass can be changed on whatever has it', () => {
  const Mesh = require('../js/mesh3d.js');
  const made = (name, extra) => Mesh.build([{ id: 'x', layer: 't', ...Lib.make(Lib.find(name), { x: 0, y: 0 }), ...extra }], { height: 2.6 });
  for (const name of ['Window', 'Black steel glass door', 'Shaker glass wall cabinet']) {
    assert.ok(made(name).panes > 0, `${name} has glass`);
    const plain = made(name, { glass: 'clear' });
    for (const glass of ['fluted', 'stained', 'mirror', 'frosted']) assert.notDeepStrictEqual(made(name, { glass }).clear, plain.clear, `${name} ${glass}`);
  }
  assert.strictEqual(made('Dining set for 4').panes, 0);
});
