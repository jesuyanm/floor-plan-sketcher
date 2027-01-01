/* A long design session in one page, on a generated house: edits and undos, floor changes, the library, the 3D view,
   walking, and now and then a Draft photo. Records all the browser's memory as it goes, to show whether it settles.
     node lab/session.js [--minutes 10] [--house starter] [--gpu nvidia|intel] */
const serve = require('./serve.js'), browser = require('./browser.js'), { house } = require('./perf.js'), memory = require('./memory.js');
const opt = { minutes: '10', house: 'starter', gpu: 'nvidia' };
for (let i = 2; i < process.argv.length; i += 2) opt[process.argv[i].slice(2)] = process.argv[i + 1];
const SIZES = { small: { floors: 1, rooms: 5, repeat: 1 }, starter: { floors: 3, rooms: 6, repeat: 2 }, large: { floors: 4, rooms: 12, repeat: 2 } };

(async () => {
  const { plan, items } = house(SIZES[opt.house]);
  plan.person = { x: 2.2, y: 3.5, yaw: 0 };
  const server = await serve(), chrome = await browser(opt.gpu);
  try {
    const page = await (await chrome.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })).newPage(), problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.route(/^https:/, (r) => r.abort());
    await page.addInitScript((s) => { localStorage.setItem('floorplan.reset', '2026-12-02'); localStorage.setItem('floorplan.v1', s); }, JSON.stringify(plan));
    await page.goto(server.url);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    const report = async (what) => { const m = await memory(); console.log(`${what}: all processes ${m && m.ram} MB, graphics ${m && m.gpu} MB`); };
    console.log(`${opt.house} house, ${items} objects, ${opt.gpu}`);
    await report('opened');
    const end = Date.now() + Number(opt.minutes) * 60000;
    let round = 0;
    const frames = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const click = (selector) => page.evaluate((s) => document.querySelector(s)?.click(), selector);
    while (Date.now() < end) {
      round++;
      for (let i = 0; i < 10; i++) { await page.keyboard.press('Control+z'); await page.keyboard.press('Control+y'); await frames(); }
      // move a piece: select everything on the floor and nudge it there and back
      await page.keyboard.press('Control+a');
      for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await page.keyboard.press(key); await frames(); }
      await page.keyboard.press('Escape');
      await click('#library-toggle');
      await page.waitForTimeout(400);
      await click('#library-close');
      await click('#three-open');
      await page.waitForTimeout(1500);
      await click('[data-view="eye"]');
      await page.waitForTimeout(600);
      for (const key of ['ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowRight']) { await page.keyboard.down(key); await page.waitForTimeout(350); await page.keyboard.up(key); }
      if (round % 4 === 1) {
        await page.evaluate(() => { document.querySelector('#render-quality').value = 'draft'; });
        await click('#three-render');
        await page.waitForFunction(() => /Finished|could not|classic/.test(document.querySelector('#three-render-status').textContent), null, { timeout: 300000 }).catch(() => problems.push('a photo never ended'));
        await click('#three-render-close');
      }
      await click('#three-close');
      await page.waitForTimeout(300);
      if (round % 4 === 0 || round === 1) await report(`round ${round}`);
    }
    await report(`end, ${round} rounds`);
    const kept = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('floorplan.v1')).elements.length; } catch { return 'unreadable'; } });
    console.log('pieces on the open floor still saved:', kept, '| page errors', JSON.stringify([...new Set(problems)].slice(0, 5)));
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
