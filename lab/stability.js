/* The photo renderer kept working, in one page: the same picture again and again, closed part way several times,
   and then the graphics device taken away in the middle of one. A generated house, no private plan.
     node lab/stability.js [--gpu nvidia|intel] [--times 10] [--quality draft|classic] [--house starter] [--only memory]
   The classic renderer paints for a very long time on a weak chip, so each of its pictures is closed once it is
   `--until` percent clear (everything it holds is set aside at the start).
   Extra browser switches, to tell what memory is held by: CHROME_ARGS="--enable-dawn-features=disable_blob_cache" */
const { execFileSync } = require('child_process');
const serve = require('./serve.js'), browser = require('./browser.js'), { house } = require('./perf.js');
const opt = { gpu: 'nvidia', times: '10', quality: 'draft', house: 'starter', until: '5' };
for (let i = 2; i < process.argv.length; i += 2) opt[process.argv[i].slice(2)] = process.argv[i + 1];
const SIZES = { small: { floors: 1, rooms: 5, repeat: 1 }, starter: { floors: 3, rooms: 6, repeat: 2 }, large: { floors: 4, rooms: 12, repeat: 2 } };
/* The graphics memory of this test's own browser, from Windows' counters, so that other programs do not count.
   Elsewhere, or if the counters are missing, null. */
const QUERY = `$ids = (Get-CimInstance Win32_Process -Filter "name='chrome.exe' or name='headless_shell.exe'" | Where-Object { $_.CommandLine -match 'type=gpu-process' -and $_.CommandLine -match 'playwright' }).ProcessId
$sum = 0; foreach ($i in $ids) { (Get-Counter "\\GPU Process Memory(pid_$($i)_*)\\Dedicated Usage", "\\GPU Process Memory(pid_$($i)_*)\\Shared Usage" -ErrorAction SilentlyContinue).CounterSamples | ForEach-Object { $sum += $_.CookedValue } }
[int]($sum / 1MB)`;
const graphicsMB = () => { try { return Number(execFileSync('powershell', ['-NoProfile', '-EncodedCommand', Buffer.from(QUERY, 'utf16le').toString('base64')], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()) || null; } catch { return null; } };
const DONE = /Finished|could not|classic|no WebGPU|stopped|lost/i;

(async () => {
  const { plan, items } = house(SIZES[opt.house]);
  plan.person = { x: 2.2, y: 3.5, yaw: 0 };
  const server = await serve(), chrome = await browser(opt.gpu);
  try {
    const page = await (await chrome.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })).newPage(), problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.route(/^https:/, (r) => r.abort());
    // the worker's graphics device is kept hold of, so that it can be taken away
    await page.route(/\/js\/photo-worker\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: `self.__devices = [];
      const ask = self.GPUAdapter && GPUAdapter.prototype.requestDevice;
      if (ask) GPUAdapter.prototype.requestDevice = async function (...a) { const d = await ask.apply(this, a); self.__devices = [d]; return d; };
      ${require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'photo-worker.js'), 'utf8')}` }));
    await page.addInitScript((s) => {
      localStorage.setItem('floorplan.reset', '2026-12-02');
      localStorage.setItem('floorplan.v1', s);
    }, JSON.stringify(plan));
    await page.goto(server.url);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.click('#three-open');
    await page.waitForTimeout(2000);
    await page.click('[data-view="eye"]');
    await page.waitForTimeout(1500);
    await page.evaluate((q) => { document.querySelector('#render-quality').value = q; }, opt.quality);
    console.log(`browser ${chrome.version()}, chip ${await browser.chip(page, opt.quality === 'classic' ? 'webgl' : 'webgpu')}`);
    const status = () => page.textContent('#three-render-status');
    const one = async () => {
      const from = Date.now();
      await page.click('#three-render');
      await page.waitForTimeout(800);
      const enough = (said) => opt.quality === 'classic' ? Number(/Clearing up: (\d+)%/.exec(said)?.[1]) >= Number(opt.until) || /Finished|stopped|could not/.test(said)
        : DONE.test(said) && !/Clearing up/.test(said);
      while (!enough(await status()) && Date.now() - from < 300000) await page.waitForTimeout(500);
      return { seconds: Math.round((Date.now() - from) / 100) / 10, said: (await status()).slice(0, 110) };
    };
    const close = async () => { await page.click('#three-render-close'); await page.waitForTimeout(800); };
    const cdp = await page.context().newCDPSession(page);
    const heap = async () => { // before and after the browser is made to clear up, so a leak is told from litter
      const read = () => page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)), littered = await read();
      await cdp.send('HeapProfiler.collectGarbage');
      await page.waitForTimeout(300);
      return `${littered} (${await read()} after clearing up)`;
    };
    console.log(`${opt.house} house, ${items} objects, ${opt.quality} quality, ${opt.gpu}; graphics memory before: ${graphicsMB()} MB`);
    for (let i = 1; i <= Number(opt.times); i++) {
      const r = await one();
      await close();
      console.log(`render ${i}: ${r.seconds} s, script memory ${await heap()} MB, graphics memory ${graphicsMB()} MB | ${r.said}`);
    }
    if (opt.only === 'memory') { // what gives the memory back: waiting, reloading the page, or leaving it
      const after = async (what, ms) => { await new Promise((done) => setTimeout(done, ms)); console.log(`${what}: graphics memory ${graphicsMB()} MB`); };
      await after('after 90 s idle', 90000);
      await page.reload(); await after('after reloading the page', 15000);
      await page.goto('about:blank'); await after('after leaving the page', 15000);
      const other = await (await chrome.newContext()).newPage(); await page.close(); await other.goto('about:blank'); await after('after closing the tab', 15000);
      console.log('problems', JSON.stringify([...new Set(problems)].slice(0, 5))); return; }
    for (let i = 0; i < 5; i++) { // closed while still working
      await page.click('#three-render');
      await page.waitForTimeout(1500 + i * 900);
      await close();
    }
    console.log(`photo workers left after five cancels: ${page.workers().filter((w) => /photo-worker/.test(w.url())).length}`);
    const after = await one();
    await close();
    console.log(`after five cancels: ${after.seconds} s, script memory ${await heap()} MB, graphics memory ${graphicsMB()} MB | ${after.said}`);
    await page.click('#three-render');
    await page.waitForFunction(() => /Painting/.test(document.querySelector('#three-render-status').textContent), null, { timeout: 180000 }).catch(() => problems.push('never started painting'));
    const worker = page.workers().filter((w) => /photo-worker/.test(w.url())).pop();
    const taken = worker ? await worker.evaluate(() => { self.__devices.forEach((d) => d.destroy()); return self.__devices.length; }) : 0;
    const from = Date.now();
    await page.waitForTimeout(3000);
    while (!DONE.test(await status()) && Date.now() - from < 120000) await page.waitForTimeout(1000);
    console.log(`device taken away (${taken} in the worker): after ${Math.round((Date.now() - from) / 1000)} s it says | ${(await status()).slice(0, 200)}`);
    await close();
    const recovered = await one();
    console.log(`next render: ${recovered.seconds} s | ${recovered.said}`);
    console.log('problems', JSON.stringify([...new Set(problems)].slice(0, 5)));
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
