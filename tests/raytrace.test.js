const test = require('node:test');
const assert = require('node:assert');
const R = require('../js/raytrace.js');

test('the search tree holds every triangle once, inside its box', () => {
  let n = 7;
  const next = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  const tri = new Float32Array(3000 * 9);
  for (let i = 0; i < 3000; i++) {
    const at = [next() * 10, next() * 3, next() * 8];
    for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) tri[i * 9 + c * 3 + k] = at[k] + next() * 0.2;
  }
  const t = R.tree(tri), found = new Array(3000).fill(0);
  const walk = (node) => {
    const [ax, ay, az, first, bx, by, bz, count] = t.nodes.subarray(node * 8, node * 8 + 8);
    if (!count) { walk(first); walk(first + 1); return; }
    for (let i = first; i < first + count; i++) {
      const from = t.order[i] * 9;
      found[t.order[i]]++;
      for (let c = 0; c < 3; c++) {
        const [x, y, z] = tri.subarray(from + c * 3, from + c * 3 + 3);
        assert.ok(x >= ax && x <= bx && y >= ay && y <= by && z >= az && z <= bz);
      }
    }
  };
  walk(0);
  assert.ok(found.every((f) => f === 1));
  assert.ok(t.depth <= 30);
});

test('a long strip that passes close by is traced, though its corners are far off', () => {
  const corner = (x, z) => [x, 0, z, 0, 1, 0, 0.5, 0.5, 0.5, 1];
  const list = new Float32Array([...corner(-300, -1), ...corner(300, -1), ...corner(300, 1)]);
  assert.equal(R.gather([list], [0, 1, 0]).count, 1);
});

test('glass is marked; leaf cards and far things are not traced', () => {
  const corner = (x, alpha) => [x, 0, 0, 0, 1, 0, 0.5, 0.5, 0.5, alpha];
  const triangle = (x, alpha) => [...corner(x, alpha), ...corner(x + 1, alpha), ...corner(x, alpha)];
  const list = new Float32Array([...triangle(0, 1), ...triangle(0, 0.3), ...triangle(0, 43), ...triangle(500, 1), ...triangle(2, 5)]);
  const picked = R.gather([list], [0, 1, 0]);
  assert.equal(picked.count, 3);
  assert.equal(picked.rest[12], 0);
  assert.equal(picked.rest[13 + 12], 640); // glass
  assert.equal(picked.rest[2 * 13 + 12], 4);
  assert.equal(R.gather([list], [0, 1, 0], 45, true).count, 4); // with a picture to cut them out, leaves too
});
