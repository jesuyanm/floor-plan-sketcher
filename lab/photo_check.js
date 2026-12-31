/* Presses the real "Render photo" button in the app, served as plain files the way the live site serves it: no
   studio program, no Blender.   Run:  node lab/photo_check.js <saved plan.json> [--gpu nvidia|intel]
   [--quality draft|photo|best|classic] [--time day|evening|night] [--wide 1280] [--tall 800]
   [--blur 0.05] [--nogpu 1] hides WebGPU from the page   [--cancel 1] closes a picture part way, then takes another
   Writes lab/out/photo-<quality>-<gpu>.png (the picture) and prints what the page said. The plan is only read. */
const fs = require('fs'), path = require('path');
const serve = require('./serve.js'), browser = require('./browser.js');
const OUT = path.join(__dirname, 'out');
const [planFile, ...rest] = process.argv.slice(2);
const opt = { gpu: 'nvidia', quality: 'photo', time: 'day', wide: '1280', tall: '800', blur: '0', nogpu: '', cancel: '', name: '' };
for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];

(async () => {
  let plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  while (typeof plan === 'string' || (plan.data && !plan.floors)) plan = typeof plan === 'string' ? JSON.parse(plan) : plan.data;
  const server = await serve(), chrome = await browser(opt.gpu);
  try {
    const context = await chrome.newContext({ viewport: { width: Number(opt.wide), height: Number(opt.tall) }, serviceWorkers: 'block' });
    const page = await context.newPage(), problems = [], outside = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url().slice(-60)}`); });
    page.on('console', (m) => { if (m.type() === 'error' || /photo renderer/.test(m.text())) problems.push(m.text().slice(0, 300)); });
    await page.route(/^https:/, (route) => { outside.push(route.request().url().slice(0, 80)); return route.abort(); });
    await page.addInitScript((s) => {
      if (localStorage.getItem('floorplan.v1')) return;
      localStorage.setItem('floorplan.reset', '2026-12-02');
      localStorage.setItem('floorplan.v1', JSON.stringify(s));
    }, plan);
    if (opt.nogpu) await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }));
    await page.goto(server.url);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.click('#three-open');
    await page.waitForTimeout(3000);
    await page.click('#three-levels button:has-text("Ground")');
    await page.waitForTimeout(1500);
    await page.click('[data-view="eye"]');
    await page.waitForTimeout(3000);
    await page.evaluate(({ quality, time, blur }) => { for (const [id, value] of [['quality', quality], ['time', time], ['blur', blur]]) document.querySelector(`#render-${id}`).value = value; }, opt);
    const started = Date.now();
    let longest = 0;
    await page.evaluate(() => { window.__gap = 0; let last = performance.now(); const beat = () => { const now = performance.now(); window.__gap = Math.max(window.__gap, now - last); last = now; setTimeout(beat, 100); }; beat(); });
    await page.click('#three-render');
    if (opt.cancel) { // close it while it is painting, then ask again: the second must finish as usual
      await page.waitForFunction(() => /Painting/.test(document.querySelector('#three-render-status').textContent), null, { timeout: 180000 });
      await page.click('#three-render-close');
      await page.waitForTimeout(2000);
      if (!(await page.isHidden('#three-render-view')) || (await page.$('#three-render-stage canvas'))) problems.push('closing did not clear the picture');
      await page.click('#three-render');
    }
    let said = '';
    for (;;) {
      await page.waitForTimeout(1000);
      said = await page.textContent('#three-render-status');
      if (/Finished|could not|classic one|no WebGPU/.test(said) && !/Clearing up/.test(said)) break;
      if ((Date.now() - started) > 900000) break;
    }
    longest = await page.evaluate(() => window.__gap);
    const got = await page.evaluate(() => { const c = document.querySelector('#three-render-stage canvas'); return c ? { picture: c.toDataURL('image/png'), made: c.dataset.made ? JSON.parse(c.dataset.made) : null } : null; });
    if (got) fs.writeFileSync(path.join(OUT, `photo-${opt.name || `${opt.quality}-${opt.gpu}`}.png`), Buffer.from(got.picture.split(',')[1], 'base64'));
    console.log(JSON.stringify({ quality: opt.quality, gpu: opt.gpu, seconds: Math.round((Date.now() - started) / 1000), said, longestPauseMs: Math.round(longest), made: got && got.made, problems: [...new Set(problems)].slice(0, 5), blocked: outside.length }));
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
