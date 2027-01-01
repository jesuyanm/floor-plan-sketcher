/* What the rendering information panel says. */
const test = require('node:test');
const assert = require('node:assert');
const { tidy, gpuName, clock, tip } = require('../js/renderinfo.js');
const { sides, limits, QUALITY } = require('../js/photorender.js');

const intel = 'ANGLE (Intel, Intel(R) UHD Graphics (0x0000A7A8) Direct3D11 vs_5_0 ps_5_0, D3D11)';
const nvidia = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)';
const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

test('the graphics processor is called what a person would call it', () => {
  assert.strictEqual(tidy(intel), 'Intel(R) UHD Graphics');
  assert.strictEqual(gpuName({ vendor: 'nvidia', architecture: 'lovelace' }, nvidia), 'NVIDIA GeForce RTX 4060 Laptop GPU');
  assert.strictEqual(gpuName({ vendor: 'intel', architecture: 'gen-12lp' }, nvidia), 'Intel gen-12lp', 'the other chip\'s name is not borrowed');
  assert.strictEqual(gpuName({ vendor: 'apple' }, 'Apple GPU'), 'Apple GPU');
  assert.strictEqual(gpuName({}, ''), 'Not reported by this browser');
});

test('the tip about a second graphics card is only for Intel graphics on Windows', () => {
  assert.match(tip(tidy(intel), windows), /High performance/);
  assert.strictEqual(tip(tidy(nvidia), windows), '');
  assert.strictEqual(tip('Intel Iris Plus Graphics', 'Mozilla/5.0 (Macintosh)'), '');
});

test('times read as minutes and seconds', () => {
  assert.strictEqual(clock(9.4), '9 s');
  assert.strictEqual(clock(297), '4 min 57 s');
});

test('Auto keeps the Photo bar and may go larger, but not on a small machine', () => {
  assert.strictEqual(QUALITY.auto.least, QUALITY.photo.least);
  assert.strictEqual(QUALITY.auto.seconds, QUALITY.photo.seconds);
  const laptop = limits({ memory: 8, touch: 0, agent: windows, buffer: 2 ** 30 });
  assert.deepStrictEqual(sides('auto', 'auto', laptop), [2560, 1920, 1280, 960]);
  assert.deepStrictEqual(sides('auto', 'auto', limits({ memory: 4, touch: 0, agent: windows, buffer: 2 ** 30 })), [1280, 960]);
});

test('only Intel built-in graphics is held to a number of detailed photos, set by the computer’s memory', () => {
  const Photo = require('../js/photorender.js');
  const on = (vendor, memory) => Photo.allowance({ gpu: { vendor }, device: { memory } });
  assert.strictEqual(on('nvidia', 8), Infinity);
  assert.strictEqual(on('apple', 0), Infinity);
  assert.strictEqual(on('intel', 8), 43);
  assert.strictEqual(on('intel', 4), 21);
  assert.strictEqual(on('intel', 2), 10);
});
