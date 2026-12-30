const test = require('node:test');
const assert = require('node:assert');
const Photo = require('../js/photo.js');
const L = require('../js/library.js');

test('only short plain words, believable sizes and real colours are taken from the reply', () => {
  const said = Photo.tidy({ name: '<b>Sofa</b>', words: ['couch', 'x'.repeat(90)], width: 900, depth: -1, height: 0.85, colour: 'red' });
  assert.equal(said.name, 'b sofa b');
  assert.equal(said.words[1].length, 40);
  assert.deepEqual([said.width, said.depth, said.height, said.colour], [0, 0, 0.85, '']);
  assert.deepEqual(Photo.tidy(null).words, []);
});

test('everyday names find the matching kind of piece in the library', () => {
  const offered = L.ITEMS.filter(L.listed);
  for (const [phrase, fits] of [['sofa', /sofa|couch|sectional/i], ['toilet', /toilet/i], ['fireplace', /fireplace/i], ['bed', /bed/i],
    ['fridge', /fridge|refrigerator/i], ['dining table', /table|dining/i], ['bathtub', /tub|bath/i], ['window', /window/i]]) {
    const found = Photo.suggest(offered, [phrase]);
    assert.ok(found.length, `${phrase} finds something`);
    assert.match(found[0].name, fits, `${phrase}: ${found[0].name}`);
  }
  assert.deepEqual(Photo.suggest(offered, ['zzzqqq']), []);
  assert.deepEqual(Photo.suggest(offered, []), []);
});

test('a size far from the piece\'s own is not borrowed', () => {
  assert.deepEqual(Photo.sizeFor({ w: 2, h: 1 }, { width: 2.2, depth: 6, height: 0.8 }), { w: 2.2, h: 0, tall: 0.8 });
});
