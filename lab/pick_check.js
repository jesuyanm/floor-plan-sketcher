/* Uses the material browser as a person would: taps a bed, chooses a material for its duvet, reloads, and checks
   the choice stayed. Run:  node lab/pick_check.js [--wide 820] [--tall 1180]
   Writes lab/out/pick-list.png and pick-done.png. */
const path = require('path');
const serve = require('./serve.js'), browser = require('./browser.js');
const L = require('../js/library.js');
const OUT = path.join(__dirname, 'out');
const opt = { wide: '820', tall: '1180' };
for (let i = 2; i < process.argv.length; i += 2) opt[process.argv[i].slice(2)] = process.argv[i + 1];

(async () => {
  const bed = { id: 'bed1', layer: 'furniture', ...L.make(L.ITEMS.find((i) => i.name === 'Queen bed, walnut and cane headboard'), { x: 0, y: 0 }) };
  const plan = { elements: [bed], layers: [{ id: 'furniture', name: 'Furniture', visible: true, locked: false, opacity: 1 }], units: 'ft' };
  const server = await serve(), chrome = await browser('nvidia');
  try {
    const page = await (await chrome.newContext({ viewport: { width: Number(opt.wide), height: Number(opt.tall) }, serviceWorkers: 'block', hasTouch: true })).newPage(), problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 200)); });
    await page.route(/^https:/, (route) => route.abort());
    await page.addInitScript((s) => {
      if (localStorage.getItem('floorplan.v1')) return;
      localStorage.setItem('floorplan.reset', '2026-12-02');
      localStorage.setItem('floorplan.v1', JSON.stringify(s));
    }, plan);
    await page.goto(server.url);
    const closeAll = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    const tapBed = async () => { // the only thing in the plan, so selecting everything selects it
      await closeAll();
      await page.keyboard.press('Control+a');
      await page.waitForTimeout(600);
    };
    await tapBed();
    const duvet = page.locator('#sel-colours button.mat-open[aria-label^="Library material of Duvet"]');
    if (!(await duvet.count())) { await page.screenshot({ path: path.join(OUT, 'pick-done.png') }); throw new Error('the duvet has no material button (was the bed selected?)'); }
    await duvet.scrollIntoViewIfNeeded();
    await duvet.click();
    const count = await page.textContent('#matlib-count');
    await page.fill('#matlib-search', 'navy');
    const navy = await page.locator('#matlib-list .mat-use span').allTextContents();
    await page.fill('#matlib-search', '');
    await page.click('#matlib-kinds button:has-text("Fabric")');
    await page.waitForTimeout(800);
    await page.click('#matlib-list .mat-fav >> nth=0');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, 'pick-list.png') });
    await page.click('#matlib-list .mat-use:has-text("Navy")');
    await page.waitForTimeout(1500);
    const said = await duvet.textContent();
    await page.screenshot({ path: path.join(OUT, 'pick-done.png') });
    await page.reload();
    await page.waitForTimeout(1500);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('floorplan.v1')).elements[0].parts);
    await tapBed();
    const after = (await duvet.count()) ? await duvet.textContent() : '';
    await duvet.click();
    await page.click('#matlib-kinds button:has-text("Favourites")');
    const favourites = await page.locator('#matlib-list li').count();
    console.log(JSON.stringify({ count, navy, said, after, stored, favourites, problems: [...new Set(problems)].slice(0, 5) }));
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
