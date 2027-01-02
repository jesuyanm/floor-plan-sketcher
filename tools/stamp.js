/* Writes into sw.js the list of files the app is made of and a version taken from their contents, so that each
   release replaces the copy kept on devices. Run before publishing:  node tools/stamp.js */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const text = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');

function stamp() {
  const files = ['index.html', 'privacy.html', 'styles.css', ...fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f.endsWith('.js')).sort().map((f) => `js/${f}`)]
    .filter((f) => fs.existsSync(path.join(ROOT, f)));
  const hash = crypto.createHash('sha256');
  for (const f of files) hash.update(f).update(text(f));
  const block = `// stamp:start\nconst VERSION = '${hash.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(['./', ...files])};\n// stamp:end`;
  const now = text('sw.js');
  return { now, next: now.replace(/\/\/ stamp:start[\s\S]*?\/\/ stamp:end/, () => block) };
}

if (require.main === module) {
  const { now, next } = stamp();
  if (next !== now) fs.writeFileSync(path.join(ROOT, 'sw.js'), next);
  console.log(next !== now ? 'sw.js updated' : 'sw.js already current');
}
module.exports = { stamp };
