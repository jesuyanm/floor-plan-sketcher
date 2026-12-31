const test = require('node:test');
const assert = require('node:assert');
const Spaces = require('../js/spaces.js');

const outer = (ceiling) => ({ id: 'r', type: 'room', label: 'Floor', ceiling, pts: [] });
const area = (label, more) => ({ id: label, type: 'room', zone: true, space: 'r', label, pts: [], ...more });

test('walled-off areas left open to the sky are named, and only those', () => {
  assert.deepStrictEqual(Spaces.openOverhead([outer('none'), area('Ensuite'), area('Closet', { ceiling: 'flat' }), area('')]), ['Ensuite']);
  assert.deepStrictEqual(Spaces.openOverhead([outer(undefined), area('Ensuite')]), [], 'the room has a ceiling it shares');
  assert.deepStrictEqual(Spaces.openOverhead([outer('none'), area('Deck', { space: undefined })]), [], 'not walled off');
});
