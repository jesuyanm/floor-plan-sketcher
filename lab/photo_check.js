/* Presses the real "Render photo" button in the app, served as plain files the way the live site serves it: no
   studio program, no Blender.   Run:  node lab/photo_check.js <saved plan.json> [--gpu nvidia|intel]
   [--quality draft|photo|best|classic] [--time day|evening|night] [--wide 1280] [--tall 800]
   [--blur 0.05] [--nogpu 1] hides WebGPU from the page
   [--floor First] the level shown (Ground unless given)   [--stand x,y,turn] where the person stands, in metres
   on the plan, facing (-sin turn, -cos turn)
   [--nofill 1] turns the soft light off   [--again 1] then takes the same picture a second time and times it (a warm start)
   [--probe 620,800] also says what surface is at that pixel of the picture   [--cancel 1] closes a picture part way, then takes another
   Writes lab/out/photo-<quality>-<gpu>.png (the picture) and prints what the page said. The plan is only read. */
const fs = require('fs'), path = require('path');
const serve = require('./serve.js'), browser = require('./browser.js');
const OUT = path.join(__dirname, 'out');
const [planFile, ...rest] = process.argv.slice(2);
const opt = { gpu: 'nvidia', quality: 'photo', time: 'day', wide: '1280', tall: '800', blur: '0', nogpu: '', cancel: '', name: '', probe: '', floor: 'Ground', stand: '', again: '', nofill: '' };
for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];

(async () => {
  let plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  while (typeof plan === 'string' || (plan.data && !plan.floors)) plan = typeof plan === 'string' ? JSON.parse(plan) : plan.data;
  if (opt.stand) { const [x, y, yaw] = opt.stand.split(',').map(Number); plan.person = { x, y, yaw }; } // the copy in the browser only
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
    if (opt.probe) await page.evaluate(() => { const from = window.RenderScene.from; window.RenderScene.from = (...args) => (window.__scene = from(...args)); });
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.click('#three-open');
    await page.waitForTimeout(3000);
    const level = `#three-levels button:has-text("${opt.floor}")`;
    if (await page.isVisible(level)) await page.click(level); // a plan of one floor has no level buttons
    await page.waitForTimeout(1500);
    await page.click('[data-view="eye"]');
    await page.waitForTimeout(3000);
    await page.evaluate(({ quality, time, blur }) => { for (const [id, value] of [['quality', quality], ['time', time], ['blur', blur]]) document.querySelector(`#render-${id}`).value = value; }, opt);
    if (opt.nofill) await page.evaluate(() => { document.querySelector('#render-fill').checked = false; });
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
    const took = Math.round((Date.now() - started) / 1000); // of the first picture alone
    let again = null;
    if (opt.again) { // nothing is fetched or compiled for the first time now
      await page.click('#three-render-close');
      await page.waitForTimeout(1000);
      const from = Date.now();
      await page.click('#three-render');
      await page.waitForTimeout(1000);
      while (!/Finished|could not|classic one/.test(await page.textContent('#three-render-status')) && Date.now() - from < 900000) await page.waitForTimeout(1000);
      again = { seconds: Math.round((Date.now() - from) / 1000), said: await page.textContent('#three-render-status') };
    }
    const got = await page.evaluate(() => { const c = document.querySelector('#three-render-stage canvas'); return c ? { picture: c.toDataURL('image/png'), made: c.dataset.made ? JSON.parse(c.dataset.made) : null } : null; });
    if (opt.probe && got) console.log(JSON.stringify(await page.evaluate(([px, py]) => { // the first surface a straight ray through that pixel meets
      const scene = window.__scene, c = window.RenderScene.sidecar(scene).camera, canvas = document.querySelector('#three-render-stage canvas');
      let right = c.right, up = c.up, back = c.back, slide = 0;
      const tan = Math.tan(c.fovY / 2), unit = (v) => v.map((x) => x / Math.hypot(...v));
      if (document.querySelector('#render-upright').checked && Math.abs(back[1]) < 0.7) {
        slide = Math.tan(Math.asin(-back[1])) / tan;
        back = unit([back[0], 0, back[2]]); up = [0, 1, 0];
        right = [up[1] * back[2] - up[2] * back[1], up[2] * back[0] - up[0] * back[2], up[0] * back[1] - up[1] * back[0]];
      }
      const x = ((px + 0.5) / canvas.width * 2 - 1) * tan * (canvas.width / canvas.height), y = (1 - (py + 0.5) / canvas.height * 2 + slide) * tan;
      const d = unit([0, 1, 2].map((k) => right[k] * x + up[k] * y - back[k])), o = c.position, hits = [];
      for (const m of scene.meshes) for (let i = 0; i + 8 < m.positions.length; i += 9) {
        const a = [0, 1, 2].map((k) => m.positions[i + k]), e1 = [0, 1, 2].map((k) => m.positions[i + 3 + k] - a[k]), e2 = [0, 1, 2].map((k) => m.positions[i + 6 + k] - a[k]);
        const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
        if (Math.abs(det) < 1e-12) continue;
        const t = [0, 1, 2].map((k) => o[k] - a[k]), u = (t[0] * p[0] + t[1] * p[1] + t[2] * p[2]) / det;
        const q = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
        const far = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
        if (u < 0 || v < 0 || u + v > 1 || far < 0.05) continue;
        hits.push({ far: +far.toFixed(2), material: scene.materials[m.material].name, colour: [0, 1, 2].map((k) => +m.colours[i + k].toFixed(2)), at: [0, 1, 2].map((k) => +(o[k] + d[k] * far).toFixed(2)) });
      }
      return hits.sort((a, b) => a.far - b.far).slice(0, 3);
    }, opt.probe.split(',').map(Number))));
    if (got) fs.writeFileSync(path.join(OUT, `photo-${opt.name || `${opt.quality}-${opt.gpu}`}.png`), Buffer.from(got.picture.split(',')[1], 'base64'));
    console.log(JSON.stringify({ quality: opt.quality, gpu: opt.gpu, seconds: took, said, longestPauseMs: Math.round(longest), again, chip: await page.evaluate(async () => { const a = navigator.gpu && await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); return a ? `${a.info.vendor} ${a.info.architecture}` : 'none'; }), made: got && got.made, problems: [...new Set(problems)].slice(0, 5), blocked: outside.length }));
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
