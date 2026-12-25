/* Library pictures for the items drawn from a downloaded model.
   Without these an item shows a flat stand-in until its model has been fetched.

     node tools/make_thumbs.js            make any that are missing
     node tools/make_thumbs.js --all      remake every one
     node tools/make_thumbs.js --only=x   remake those whose model id matches x

   Needs Playwright and Chromium. PLAYWRIGHT and CHROME may name where they are. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const repo = path.join(__dirname, '..'), out = path.join(repo, 'models', 'thumbs');
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const HOOK = 'window.__make = { three: thumbnail3d, top: overheadPicture, shown: shownModel, name: pictureName };\n  const thumbnail = (entry) =>';

(async () => {
  const server = http.createServer((q, r) => {
    const url = decodeURIComponent(q.url.split('?')[0]), file = path.join(repo, url.replace(/\/$/, '/index.html'));
    fs.readFile(file, (error, data) => {
      if (!error && url.endsWith('/js/app.js')) data = data.toString().replace('const thumbnail = (entry) =>', HOOK);
      r.writeHead(error ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      r.end(error ? '' : data);
    });
  });
  await new Promise((done) => server.listen(0, done));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.route(/^https:/, (route) => route.abort());
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.__make);

  const names = await page.evaluate(() => {
    window.__list = window.Library.ITEMS.filter((e) => window.__make.shown(e));
    return window.__list.map((e) => window.__make.name(e));
  });
  const clash = names.filter((n, i) => names.indexOf(n) !== i);
  if (clash.length) console.log('same picture name:', clash.join(' '));
  fs.mkdirSync(out, { recursive: true });
  const all = process.argv.includes('--all');
  const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7); // remake those whose model matches
  let made = 0;
  for (let i = 0; i < names.length; i++) {
    const redo = all || (only && await page.evaluate(([index, pattern]) => new RegExp(pattern, 'i').test(window.__list[index].model || window.__list[index].real.model), [i, only]));
    const wanted = ['3d', 'top'].filter((view) => redo || !fs.existsSync(path.join(out, `${names[i]}-${view}.webp`)));
    if (!wanted.length) continue;
    const pictures = await page.evaluate(async ([index, views]) => {
      const entry = window.__list[index], element = { id: 't', layer: 't', ...window.Library.make(entry, { x: 0, y: 0 }), lift: 0 };
      if (element.model && !await window.Models.ensure(element.model)) return null;
      const square = (source, margin) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 224;
        const k = (224 - margin * 2) / Math.max(source.width, source.height), w = source.width * k, h = source.height * k;
        canvas.getContext('2d').drawImage(source, (224 - w) / 2, (224 - h) / 2, w, h);
        return canvas.toDataURL('image/webp', 0.86);
      };
      const result = {};
      for (const view of views) {
        await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
        const picture = view === '3d' ? window.__make.three(entry) : window.__make.top(element, 2000);
        if (picture) result[view] = square(picture, view === '3d' ? 0 : 8);
      }
      return result;
    }, [i, wanted]);
    if (!pictures) { console.log('model missing:', names[i]); continue; }
    for (const [view, url] of Object.entries(pictures)) {
      fs.writeFileSync(path.join(out, `${names[i]}-${view}.webp`), Buffer.from(url.split(',')[1], 'base64'));
      made++;
    }
  }
  console.log(`${names.length} items, ${made} pictures written`);
  await browser.close();
  server.close();
})();
