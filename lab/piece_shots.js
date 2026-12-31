/* Screenshots the live 3D view of chosen library pieces or models standing in a row.
   Run:  node lab/piece_shots.js --name three "furn-kit_islA_stool:0.465,0.428,0.848" ...
   Writes lab/out/pieces-<name>.png. */
const path = require('path');
const serve = require('./serve.js'), browser = require('./browser.js');
const OUT = path.join(__dirname, 'out');
const args = process.argv.slice(2), name = args[0] === '--name' ? args.splice(0, 2)[1] : 'shot';

(async () => {
  let x = 0;
  const elements = args.map((spec, i) => {
    const [model, size] = spec.split(':'), [w, h, tall] = size.split(',').map(Number);
    x += w / 2;
    const el = { id: `p${i}`, layer: 'furniture', type: 'furniture', label: '', style: 'model', model, item: '', c: { x, y: 0 }, w, h, tall, angle: 0 };
    x += w / 2 + 0.35;
    return el;
  });
  const plan = { elements, layers: [{ id: 'furniture', name: 'Furniture', visible: true, locked: false, opacity: 1 }], units: 'ft' };
  const server = await serve(), chrome = await browser('nvidia');
  try {
    const page = await (await chrome.newContext({ viewport: { width: 1200, height: 700 }, serviceWorkers: 'block' })).newPage(), problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.route(/^https:/, (route) => route.abort());
    await page.addInitScript((s) => { localStorage.setItem('floorplan.reset', '2026-12-02'); localStorage.setItem('floorplan.v1', JSON.stringify(s)); }, plan);
    await page.goto(server.url);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.click('#three-open');
    await page.waitForTimeout(3000);
    await page.click('button:has-text("Whole house")');
    await page.waitForTimeout(6000);
    await page.screenshot({ path: path.join(OUT, `pieces-${name}.png`) });
    console.log(JSON.stringify({ problems: problems.slice(0, 5) }));
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
