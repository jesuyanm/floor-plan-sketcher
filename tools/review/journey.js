/* A newcomer's journey from an empty canvas, on three screen sizes, with a picture at each step, for the usability
   audit (PRODUCT.md, section 3). It does what a person would: draws with the pointer and presses visible controls.
   Pictures go to review/src/journey/ in the main folder (never committed). WebKit stands in for iPad and phone; it is
   not a real device. Use: node tools/review/journey.js [desktop|ipad|phone] */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { playwright, SOURCE } = require('./build.js');
const { chromium, webkit, devices } = playwright();

const HERE = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' };
const SCREENS = {
  desktop: [chromium, { viewport: { width: 1280, height: 800 } }],
  ipad: [webkit, devices['iPad (gen 7) landscape']],
  phone: [webkit, { viewport: { width: 390, height: 760 }, hasTouch: true }],
};

const serve = () => new Promise((done) => {
  const server = http.createServer((q, r) => {
    const file = path.join(HERE, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!file.startsWith(HERE + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(r);
  });
  server.listen(0, '127.0.0.1', () => done(server));
});

/* a hand-drawn outline: corners as fractions of the board, with points along each side */
async function stroke(page, corners) {
  const box = await page.locator('#board').boundingBox();
  const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
  const [sx, sy] = at(corners[0]);
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (const c of corners.slice(1)) { const [x, y] = at(c); await page.mouse.move(x, y, { steps: 14 }); }
  await page.mouse.up();
  await page.waitForTimeout(1200);
}

async function walk(name, url, dir) {
  const [engine, options] = SCREENS[name];
  const browser = await engine.launch(engine === chromium ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  const context = await browser.newContext({ ...options, deviceScaleFactor: 1 }), page = await context.newPage();
  const notes = [];
  page.on('pageerror', (e) => notes.push(`error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Refused to apply a stylesheet/.test(m.text())) notes.push(`console: ${m.text().slice(0, 160)}`); });
  await context.route(/workers\.dev/, (route) => route.abort()); // never the real accounts
  await page.goto(url);
  await page.waitForTimeout(2000);
  let n = 0;
  const shot = async (label) => { n += 1; await page.screenshot({ path: path.join(dir, `${name}-${String(n).padStart(2, '0')}-${label}.jpg`), type: 'jpeg', quality: 78 }); };
  const step = async (label, act) => {
    try { await act(); await page.waitForTimeout(900); await shot(label); } catch (error) { notes.push(`${label}: ${error.message.split('\n')[0]}`); await shot(`${label}-stuck`); }
  };
  const press = (selector) => page.locator(selector).first().click({ timeout: 4000 });
  const close = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

  await step('start', async () => {});
  await step('draw-room', async () => { await close(); await stroke(page, [[0.3, 0.25], [0.7, 0.25], [0.7, 0.65], [0.3, 0.65], [0.3, 0.26]]); });
  await step('draw-door', async () => { await stroke(page, [[0.38, 0.65], [0.46, 0.65]]); });
  await step('library', async () => { await press('#library-toggle'); });
  await step('search', async () => { await page.locator('#library input[type="search"], #library-search').first().fill('queen bed'); });
  await step('add-bed', async () => { await page.locator('.library-grid button:visible').first().click({ timeout: 4000 }); await page.waitForTimeout(1500); });
  await step('three', async () => { await press('#three-open'); await page.waitForTimeout(4000); });
  await step('three-close', async () => { await press('#three-close'); });
  await step('assistant', async () => { await press('#assist-open'); await page.waitForTimeout(800); await press('#assist-check'); await page.waitForTimeout(3500); });
  await step('assistant-close', async () => { await press('#assist-close'); });
  await step('menu', async () => { await press('#menu > summary'); });
  await step('export', async () => { await press('#tab-files'); await press('#opt-export'); });
  await step('projects', async () => { await close(); await press('#project-button'); });
  await browser.close();
  return notes;
}

(async () => {
  const dir = path.join(SOURCE, 'journey');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f)); // only this run's pictures
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(SCREENS)) {
    const notes = await walk(name, url, dir);
    console.log(name, notes.length ? `\n  ${notes.join('\n  ')}` : 'no problems reported');
  }
  console.log(dir);
  server.close();
})();
