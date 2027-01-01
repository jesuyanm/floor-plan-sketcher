/* The limits the photo renderer keeps to on a smaller machine. */
const test = require('node:test');
const assert = require('node:assert');
const { limits, sides, QUALITY } = require('../js/photorender.js');

const laptop = { memory: 8, touch: 0, agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', buffer: 2 ** 30 };

test('a laptop gets the full sizes, touch screen or not', () => {
  for (const device of [laptop, { ...laptop, touch: 10 }, { ...laptop, memory: 0, agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)' }]) {
    assert.strictEqual(limits(device).small, false);
    assert.deepStrictEqual(sides('photo', 'auto', limits(device)), QUALITY.photo.sides);
  }
});

test('an iPad, little memory or a narrow chip keeps pictures smaller', () => {
  const ipad = { memory: 0, touch: 5, agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', buffer: 2 ** 30 };
  for (const device of [ipad, { ...laptop, memory: 4 }, { ...laptop, buffer: 128 * 2 ** 20 }]) {
    const fit = limits(device);
    assert.strictEqual(fit.small, true);
    assert.deepStrictEqual(sides('photo', 'auto', fit), [1280, 960]);
    assert.deepStrictEqual(sides('draft', 'auto', fit), [960, 640]);
    assert.deepStrictEqual(sides('best', '2560', fit), [1920]);
  }
});

test('a size chosen by the person is kept where the machine can take it', () => {
  assert.deepStrictEqual(sides('draft', '2560', limits(laptop)), [2560]);
});
