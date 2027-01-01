/* Run with: node --test tests/workspace.test.js */
const test = require('node:test');
const assert = require('node:assert');
const Workspace = require('../js/workspace.js');

test('a kept layout is read safely', () => {
  assert.equal(Workspace.clean('junk').mode, 'full');
  assert.equal(Workspace.clean({ mode: 'side', share: 9 }).share, 0.75);
  assert.equal(Workspace.clean({ float: { x: -3 } }).float.x, 0);
});

test('side by side becomes stacked on a narrow screen', () => {
  assert.equal(Workspace.fits('side', 390), 'stack');
  assert.equal(Workspace.fits('side', 1024), 'side');
  assert.equal(Workspace.fits('float', 390), 'float');
});

test('the panel takes the room beside or under the drawing, and a floating one stays on screen', () => {
  const screen = { width: 1000, height: 800 }, kept = Workspace.clean({ float: { x: 1, y: 1, w: 0.5, h: 0.5 } });
  assert.deepEqual(Workspace.place(kept, 'side', screen, { left: 80, top: 60, right: 600, bottom: 800, width: 520, height: 740 }), { left: 600, top: 60, width: 400, height: 740 });
  assert.deepEqual(Workspace.place(kept, 'stack', screen, { left: 80, top: 60, right: 1000, bottom: 500, width: 920, height: 440 }), { left: 80, top: 500, width: 920, height: 300 });
  assert.deepEqual(Workspace.place(kept, 'float', screen, {}), { left: 500, top: 400, width: 500, height: 400 });
});
