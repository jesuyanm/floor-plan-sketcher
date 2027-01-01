/* Floors are laid as real pieces: every pattern covers its floor once, and is the pattern it is named for. */
const test = require('node:test');
const assert = require('node:assert');
const F = require('../js/flooring.js');

const inside = (x, y, pts) => pts.reduce((odd, a, i) => {
  const b = pts[(i + 1) % pts.length];
  return (a[1] > y) !== (b[1] > y) && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) ? !odd : odd;
}, false);
const spec = (pattern, more = {}) => ({ ...F.spec({ floor: 'wood' }, 'wood'), pattern, ...more });

test('every pattern covers the floor exactly once, whatever the sizes', () => {
  for (const pattern of Object.keys(F.PATTERNS)) {
    if (pattern === 'penny') continue; // round, so the corners between are grout: checked below
    for (const [w, l] of [[0.19, 1.8], [0.09, 0.36], [0.12, 0.31], [0.6, 0.6]]) {
      const s = spec(pattern, { w, l: pattern === 'basketweave' ? w * 3 : l });
      const all = F.pieces(s, [-1, -1, 1, 1]);
      for (let i = 0; i < 400; i++) {
        const x = -0.99 + ((i * 0.7548776662) % 1) * 1.98, y = -0.99 + ((i * 0.5698402909) % 1) * 1.98;
        const on = all.filter((p) => inside(x, y, p.pts)).length;
        // flags with insets lay the dark diamond over the corner gap, so once there too
        assert.strictEqual(on, 1, `${pattern} ${w}×${l} at ${x.toFixed(3)},${y.toFixed(3)}: ${on} pieces`);
      }
    }
  }
});

test('chevron ends meet on straight lines; herringbone boards butt at right angles', () => {
  const chevron = F.pieces(spec('chevron', { w: 0.13, l: 0.636 }), [0, 0, 2, 2]);
  for (const p of chevron) {
    const across = [...new Set(p.pts.map((q) => q[1].toFixed(6)))];
    assert.strictEqual(across.length, 2, 'each end lies along a column line');
    assert.ok(Math.abs(Math.abs(p.dir[0]) - Math.SQRT1_2) < 1e-9);
  }
  assert.strictEqual(new Set(chevron.map((p) => Math.sign(p.dir[1]))).size, 2, 'the columns lean opposite ways');
  const herring = F.pieces(spec('herringbone', { w: 0.09, l: 0.36 }), [0, 0, 2, 2]);
  for (const p of herring) {
    const side = (i) => Math.hypot(p.pts[(i + 1) % 4][0] - p.pts[i][0], p.pts[(i + 1) % 4][1] - p.pts[i][1]);
    assert.deepStrictEqual([side(0), side(1)].map((v) => v.toFixed(3)).sort(), ['0.090', '0.360'], 'every board is a whole rectangle');
  }
  const ways = [...new Set(herring.map((p) => p.dir.map((v) => v.toFixed(2)).join()))];
  assert.strictEqual(ways.length, 2);
});

test('saved floors keep what they were, and ordinary wood boards are straight planks', () => {
  assert.strictEqual(F.spec({}, 'wood').pattern, 'straight');
  assert.strictEqual(F.spec({ floor: 'chevron' }, 'wood').pattern, 'chevron');
  assert.strictEqual(F.spec({ floor: 'herringbone' }, 'wood').pattern, 'herringbone');
  assert.strictEqual(F.spec({}, 'tile').pattern, 'stacked');
  assert.strictEqual(F.spec({ floor: 'paleoak' }, null).colour, '#cbb293');
  assert.strictEqual(F.spec({ floor: 'paleoak', floorLib: 'floor.parquet.herringbone.matte' }, null), null, 'a photographed floor is left as it is');
  for (const kind of ['slab', 'grass', 'deck', 'water', null]) assert.strictEqual(F.spec({}, kind), null);
});

test('choices are kept within sense', () => {
  const s = F.spec({ lay: { type: 'vinyl', pattern: 'nonsense', w: 99, l: 0.001, vary: 7, turn: -45, colour: 'red' } }, 'wood');
  assert.strictEqual(s.pattern, 'straight');
  assert.strictEqual(s.w, 1.5);
  assert.strictEqual(s.l, 1.5, 'no shorter than it is wide');
  assert.strictEqual(s.vary, 1);
  assert.strictEqual(s.turn, 135);
  assert.strictEqual(s.colour, F.PRESETS.wood.colour);
});

test('a joint is left between neighbours, and a very large floor of tiny pieces is held in bounds', () => {
  const square = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [x, y] of F.inset(square, 0.01)) assert.ok(x >= 0.0099 && x <= 0.9901 && y >= 0.0099 && y <= 0.9901);
  const huge = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 60 }, { x: 0, y: 60 }];
  assert.ok(F.lay(spec('straight', { w: 0.05, l: 0.1 }), huge).length < 16000);
});

test('the floor runs the long way of the house', () => {
  const room = (w, h) => ({ type: 'room', pts: [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }] });
  assert.strictEqual(F.houseAngle([room(5, 12)]), Math.PI / 2);
  assert.strictEqual(F.houseAngle([room(12, 5)]), 0);
});

test('penny rounds never overlap and fill most of the floor; a checkerboard alternates light and dark', () => {
  const pennies = F.pieces(spec('penny', { w: 0.1, l: 0.1 }), [-1, -1, 1, 1]);
  let covered = 0;
  for (let i = 0; i < 400; i++) {
    const x = -0.99 + ((i * 0.7548776662) % 1) * 1.98, y = -0.99 + ((i * 0.5698402909) % 1) * 1.98;
    const on = pennies.filter((p) => inside(x, y, p.pts)).length;
    assert.ok(on <= 1);
    covered += on;
  }
  assert.ok(covered > 320 && covered < 380, `${covered} of 400`);
  const board = F.pieces(spec('check', { w: 0.5, l: 0.5 }), [0, 0, 1, 1]);
  for (const p of board) assert.strictEqual(p.dark, (((Math.round(p.pts[0][0] * 2) + Math.round(p.pts[0][1] * 2)) % 2) + 2) % 2 === 1);
});

test('a wall\'s tiles come from its preset, with the sizes, colours and height that were set', () => {
  assert.strictEqual(F.wallSpec(undefined), null);
  assert.strictEqual(F.wallSpec({ preset: 'gone' }), null);
  const plain = F.wallSpec({ preset: 'subway' });
  assert.deepStrictEqual([plain.w, plain.l, plain.height], [0.0762, 0.1524, 0]);
  const own = F.wallSpec({ preset: 'brick', colour: '#112233', grout: 'nonsense', w: 0.1, height: 1.2192 });
  assert.deepStrictEqual([own.colour, own.grout, own.w, own.height], ['#112233', '#cfc8ba', 0.1, 1.2192]);
});
