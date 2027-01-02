'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { GROUPS } = require('../js/loader.js'), { stamp } = require('../tools/stamp.js');
const ROOT = path.join(__dirname, '..'), page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const atStart = [...page.matchAll(/<script[^>]*\ssrc="js\/([^"?]+)\.js/g)].map((m) => m[1]);
const later = Object.values(GROUPS).flat();

test('each script is loaded at start or in one later group, never both', () => {
  assert.strictEqual(new Set([...atStart, ...later]).size, atStart.length + later.length);
  for (const name of later) assert.ok(fs.existsSync(path.join(ROOT, 'js', `${name}.js`)), name);
});

test('nothing holds, while loading, a module that only arrives after it', () => {
  // `const Design = root.Design` at the top of a module would stay empty for good if Design came later
  const order = [...atStart, ...later], made = {};
  const source = (f) => fs.readFileSync(path.join(ROOT, 'js', `${f}.js`), 'utf8').replace(/\r/g, '');
  for (const f of order) for (const m of source(f).matchAll(/(?:root|window|self)\.([A-Z][A-Za-z0-9]+) ?=[^=]/g)) made[m[1]] = f;
  for (const f of order) {
    for (const line of source(f).split('\n').filter((l) => /^ {0,2}(const|let|var) /.test(l) && !l.includes('=>'))) {
      for (const m of line.matchAll(/(?:root|window)\.([A-Z]\w*)|need\('\.\/[\w-]+\.js', '([A-Z]\w*)'\)/g)) {
        const from = made[m[1] || m[2]];
        if (from && from !== f) assert.ok(order.indexOf(from) < order.indexOf(f), `${f} holds ${from}, which loads after it`);
      }
    }
  }
});

test('the offline copy lists every script and is stamped for this release', () => {
  const { now, next } = stamp();
  assert.strictEqual(now, next, 'run: node tools/stamp.js');
  for (const name of [...atStart, ...later]) assert.ok(next.includes(`"js/${name}.js"`), name);
});

test('the offline copy keeps only the app\'s own files', () => {
  const OURS = new RegExp(/const OURS = \/(.*)\/;/.exec(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'))[1]);
  for (const file of ['', 'index.html', 'js/app.js', 'textures/oak.webp']) assert.ok(OURS.test(file), file);
  for (const file of ['auth/me', 'projects', 'studio/status', 'api/share/abc']) assert.ok(!OURS.test(file), file);
});
