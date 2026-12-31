/* A saved design opened in the app keeps every piece, its place, size, turn and chosen materials, and draws in 3D.
   Run:  node lab/compat_check.js <plan.json> [more.json]     Only counts are printed, never the plan. */
const fs = require('fs');
const serve = require('./serve.js'), browser = require('./browser.js');
const KEPT = ['type', 'style', 'item', 'c', 'a', 'b', 'w', 'h', 'angle', 'tall', 'lift', 'model', 'parts', 'fill', 'cabColour', 'cabLib', 'floorLib', 'wallLib', 'ceilingLib'];
const pieces = (plan) => new Map([...(plan.floors || []).flatMap((f) => f.elements || []), ...(plan.elements || [])].map((e) => [e.id, JSON.stringify(KEPT.map((k) => e[k]))]));

(async () => {
  const server = await serve(), chrome = await browser('nvidia');
  let failed = 0;
  try {
    for (const [at, file] of process.argv.slice(2).entries()) {
      const record = JSON.parse(fs.readFileSync(file, 'utf8')), saved = typeof record.data === 'string' ? JSON.parse(record.data) : record; // a backed-up project wraps the plan
      const context = await chrome.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }), page = await context.newPage(), problems = [];
      page.on('pageerror', (e) => problems.push(e.message));
      await page.route(/^https:/, (route) => route.abort());
      await page.addInitScript((text) => { if (!sessionStorage.seeded) { localStorage.clear(); localStorage.setItem('floorplan.reset', '2026-12-02'); localStorage.setItem('floorplan.v1', text); sessionStorage.seeded = 1; } }, JSON.stringify(saved));
      await page.goto(server.url);
      await page.waitForFunction(() => window.Library && document.readyState === 'complete');
      await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); window.dispatchEvent(new Event('pagehide')); });
      await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '3D view').click());
      await page.waitForTimeout(4000);
      const after = JSON.parse(await page.evaluate(() => localStorage.getItem('floorplan.v1')));
      const was = pieces(saved), now = pieces(after);
      const lost = [...was.keys()].filter((id) => !now.has(id)).length, changed = [...was].filter(([id, v]) => now.has(id) && now.get(id) !== v).length;
      failed += lost + changed + problems.length;
      for (const [id, v] of was) if (now.has(id) && now.get(id) !== v) { const a = JSON.parse(v), b = JSON.parse(now.get(id)); console.log('  ', a[0], a[1], KEPT.filter((k, i) => JSON.stringify(a[i]) !== JSON.stringify(b[i])).map((k) => { const i = KEPT.indexOf(k); return `${k}: ${JSON.stringify(a[i])} -> ${JSON.stringify(b[i])}`; }).join('; ').slice(0, 300)); }
      console.log(`plan ${at + 1}: ${was.size} pieces, ${lost} lost, ${changed} changed, ${now.size - was.size} added, page errors ${JSON.stringify(problems.slice(0, 3))}`);
      await context.close();
    }
  } finally { await chrome.close(); server.close(); }
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error.message); process.exit(1); });
