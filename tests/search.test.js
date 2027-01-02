'use strict';
const test = require('node:test'), assert = require('node:assert');
const L = require('../js/library.js');
const found = (words) => [...L.SETS, ...L.ITEMS.filter((i) => L.listed(i))].filter((e) => L.matches(e, words));
const names = (words) => found(words).map((e) => e.name).join('\n');

test('everyday words find the piece, whatever the library calls it', () => {
  for (const [words, expected] of [['cooker', /range|stove/i], ['couch', /sofa/i], ['tv stand', /TV unit/], ['mud room', /Mudroom/],
    ['king size bed', /King bed/], ['loo', /Toilet/], ['side board', /Sideboard/], ['arm chair', /Armchair/], ['shelf', /shelf/i], ['add a queen bed', /Queen bed/]]) {
    assert.match(names(words), expected, words);
  }
});

test('short words do not turn up inside unrelated ones', () => {
  assert.ok(found('ac').length <= 3, names('ac'));
  assert.doesNotMatch(names('oven'), /woven/i);
  assert.doesNotMatch(names('car'), /carved|carpet/i);
});

test('words are matched in any order, and half-typed words still match', () => {
  assert.match(names('black fridge'), /black/i);
  assert.match(names('bed twin'), /Twin bed/);
  assert.match(names('sof'), /sofa/i);
});
