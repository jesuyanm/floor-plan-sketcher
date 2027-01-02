'use strict';
/* Budgets that can be held without a browser. The measured ones are in lab/perf.js; see lab/PERFORMANCE.md. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test('what loads at start stays within its budget, and no model or texture is among it', () => {
  const scripts = [...page.matchAll(/<script[^>]*\ssrc="([^"?]+)/g)].map((m) => m[1]).filter((s) => !/^https:/.test(s));
  // as the site serves them: a Windows working copy ends its lines with two characters, the repository with one
  const bytes = scripts.reduce((t, s) => t + Buffer.byteLength(fs.readFileSync(path.join(ROOT, s), 'utf8').replace(/\r\n/g, '\n')), 0);
  assert.ok(bytes < 3.9e6, `the scripts loaded at start are ${(bytes / 1e6).toFixed(2)} MB; the budget is 3.9 MB`);
  assert.ok(!scripts.some((s) => /^(models|assets|vendor\/photo)\//.test(s)), 'a model, texture or the photo renderer is loaded at start');
});

test('asking for the other styles of a piece stays quick as the library grows', () => {
  const Library = require('../js/library.js');
  const piece = Library.make(Library.ITEMS.find((i) => i.name === 'Queen bed'), { x: 0, y: 0 });
  Library.variants(piece); // the first asking works out each item's kind
  const began = process.hrtime.bigint();
  for (let i = 0; i < 100; i++) Library.variants(piece);
  const each = Number(process.hrtime.bigint() - began) / 1e8;
  assert.ok(each < 8, `${each.toFixed(1)} ms each time`);
});
