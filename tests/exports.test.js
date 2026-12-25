const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

/* app.js reaches into the other modules by short names; a name they do not hand out fails only when pressed. */
test('everything the app takes from the model is something the model hands out', () => {
  const M = require('../js/model.js');
  const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  const missing = [...new Set([...app.matchAll(/(?<![\w.])M\.([A-Za-z_]\w*)/g)].map((m) => m[1]))].filter((name) => M[name] === undefined);
  assert.deepStrictEqual(missing, []);
});
