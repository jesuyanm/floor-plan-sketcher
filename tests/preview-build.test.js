/* A test build sits beside the live app, so it must not share its storage or call outside itself. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const { previewPage, plan } = require('../tools/build_dist.js');

const page = previewPage(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));

test('the storage guard runs before every other script', () => {
  assert.strictEqual(page.indexOf('<script'), page.indexOf('<script src="js/preview-guard.js">'));
});

test('a test build calls nothing outside itself and asks not to be indexed', () => {
  assert.match(page, /connect-src 'self';/);
  assert.doesNotMatch(page, /deepseek\.com|workers\.dev/);
  assert.match(page, /name="robots" content="noindex"/);
});

test('it carries no asset that may not be passed on, and no lab, test or private files', () => {
  const { copy } = plan();
  assert.ok(!copy.some((f) => /^(lab|tests|tools|audit|worker|private)\//.test(f)));
  assert.ok(copy.includes('js/photorender.js') && copy.includes('vendor/photo/photo.js'));
});
