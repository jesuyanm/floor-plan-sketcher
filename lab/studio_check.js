/* Presses the real buttons: a saved plan is loaded into the app served by the studio, the 3D view is opened,
   someone stands inside, and "Studio photo" is pressed.   Run:  node lab/studio_check.js <saved plan.json>
   Writes lab/out/studio-check.png (the whole window) and reports what the page said. The plan is only read. */
const fs = require('fs'), path = require('path');
const Studio = require('../tools/studio.js'), browser = require('./browser.js');

(async () => {
  let plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  while (typeof plan === 'string' || (plan.data && !plan.floors)) plan = typeof plan === 'string' ? JSON.parse(plan) : plan.data;
  const studio = await Studio.start({ port: 0 }), chrome = await browser('nvidia');
  try {
    const page = await (await chrome.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })).newPage();
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
    await page.route(/^https:/, (route) => route.abort()); // nothing is sent anywhere
    // as a browser already in use: without the reset flag the app gives a newcomer a clean start
    await page.addInitScript((s) => {
      if (localStorage.getItem('floorplan.v1')) return;
      localStorage.setItem('floorplan.reset', '2026-12-02');
      localStorage.setItem('floorplan.v1', JSON.stringify(s));
    }, plan);
    await page.goto(studio.url);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.click('#three-open');
    await page.waitForTimeout(4000);
    await page.click('#three-levels button:has-text("Ground")');
    await page.waitForTimeout(2000);
    await page.click('[data-view="eye"]'); // stand inside
    await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(__dirname, 'out', 'studio-check.png') });
    await page.click('#three-render');
    await page.waitForSelector('#three-render-studio:not([hidden])', { timeout: 30000 });
    await page.waitForTimeout(3000);
    await page.selectOption('#render-time', 'day'); // takes the quick photo again
    await page.waitForTimeout(3000);
    await page.click('#three-render-studio');
    const started = Date.now();
    await page.waitForFunction(() => /finished|stopped|not |could|error/i.test(document.getElementById('three-render-status').textContent) && !/^Clearing|^Preparing/.test(document.getElementById('three-render-status').textContent), null, { timeout: 900000, polling: 1000 });
    const said = await page.textContent('#three-render-status');
    await page.screenshot({ path: path.join(__dirname, 'out', 'studio-check.png') });
    console.log(JSON.stringify({ said, seconds: Math.round((Date.now() - started) / 1000), problems: problems.slice(0, 6) }));
  } finally {
    await chrome.close();
    studio.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
