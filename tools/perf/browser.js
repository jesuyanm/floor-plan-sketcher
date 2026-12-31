/* The app as a person meets it, timed in real browser engines: starting, editing, changing floor, the assistant, 3D.
   `node tools/perf/browser.js [--save]`. Needs Playwright (PLAYWRIGHT=path/to/package if it is not installed here).
   PERF_ROOT measures another checkout. Desktop figures and emulated screen sizes: not a stand-in for a real iPad. */
const fs = require('fs'), path = require('path'), os = require('os');
const { SCENES, root } = require('./scenes.js');
const { plan } = require('../../tests/scenes/houses.js');
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

async function measure(type, options, scene) {
  const browser = await type.launch({ args: type === chromium ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] : [] });
  const context = await browser.newContext(options), page = await context.newPage(), errors = [];
  let bytes = 0, files = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url()), file = path.join(root, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    if (u.host !== 'app.test' || !fs.existsSync(file)) return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' });
    const body = fs.readFileSync(file);
    bytes += body.length;
    files += 1;
    return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || 'application/octet-stream', body });
  });
  await page.addInitScript((p) => { if (!sessionStorage.seeded) { localStorage.clear(); localStorage.setItem('floorplan.reset', '2026-12-02'); localStorage.setItem('floorplan.v1', p); sessionStorage.seeded = 1; } }, JSON.stringify(plan(SCENES[scene]())));
  const out = {};
  let t = Date.now();
  await page.goto('http://app.test/');
  await page.waitForFunction(() => document.readyState === 'complete');
  out['start, ms'] = Date.now() - t;
  out['loaded at start, MB'] = +(bytes / 2 ** 20).toFixed(1);
  out['files at start'] = files;
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  // the longest the screen went without answering while something was done
  const stall = (act) => page.evaluate(async (code) => {
    let worst = 0, last = performance.now(), on = true;
    const tick = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; if (on) setTimeout(tick, 0); };
    tick();
    await new Function(`return (async () => { ${code} })()`)();
    on = false;
    return Math.round(worst);
  }, act);
  const frames = `await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));`;
  // drag the view about
  t = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas'), box = canvas.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
    const send = (type, dx) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', button: 1, buttons: 4, clientX: x + dx, clientY: y + dx / 2, bubbles: true }));
    send('pointerdown', 0);
    const start = performance.now();
    for (let i = 1; i <= 60; i++) { send('pointermove', i * 3); await new Promise((done) => requestAnimationFrame(done)); }
    send('pointerup', 180);
    return Math.round(60000 / (performance.now() - start));
  });
  out['panning, frames a second'] = t;
  const open = `document.getElementById('assist-open').click(); document.getElementById('assist-make').click(); const bar = () => document.getElementById('assist-results').querySelector('.assist-card, p'); for (let i = 0; i < 600 && !bar(); i++) await new Promise((d) => setTimeout(d, 50)); ${frames}`;
  t = Date.now();
  out['assistant, longest freeze, ms'] = await stall(open);
  out['assistant, to suggestions, ms'] = Date.now() - t;
  // accepting everything that can be accepted together, until it is on the plan
  out['accept all, longest freeze, ms'] = await stall(`const all = document.querySelector('#assist-results > button.primary'); if (all) { const busy = document.getElementById('assist-progress'); all.click(); await new Promise((d) => setTimeout(d, 30)); for (let i = 0; i < 900 && !busy.hidden; i++) await new Promise((d) => setTimeout(d, 20)); window.acceptedAll = true; } ${frames}`);
  if (!(await page.evaluate(() => window.acceptedAll && !document.getElementById('undo').disabled))) out['accept all, longest freeze, ms'] = 'did not happen';
  await page.click('#assist-close');
  // one change to what is on the screen: the large change just made, taken back and put back
  out['undo to screen, ms'] = await page.evaluate(async () => {
    const got = [];
    for (const id of ['undo', 'redo', 'undo', 'redo']) {
      const t = performance.now();
      document.getElementById(id).click();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      got.push(performance.now() - t);
    }
    return Math.round(got.sort((a, b) => a - b)[1]);
  });
  const floor = await page.evaluate(async () => {
    const menu = document.getElementById('floors-menu');
    menu.open = true;
    await new Promise((done) => setTimeout(done, 100));
    const got = [];
    for (let i = 0; i < 6; i++) {
      const next = document.querySelector('#floor-list button.floor:not(.active)');
      if (!next) break;
      const t = performance.now();
      next.click();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      got.push(performance.now() - t);
      menu.open = true;
      await new Promise((done) => setTimeout(done, 50));
    }
    menu.open = false;
    return got.length ? Math.round(got.sort((a, b) => a - b)[Math.floor(got.length / 2)]) : null;
  });
  if (floor !== null) out['floor switch, ms'] = floor;
  if (type === chromium) out['memory, MB'] = await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 2 ** 20));
  t = Date.now();
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '3D view'); b.click(); });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  out['3D view open, ms'] = Date.now() - t;
  if (type === chromium) out['memory with 3D, MB'] = await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 2 ** 20));
  if (errors.length) out.errors = errors.filter((e) => !/Content Security|access control/.test(e)).length;
  await browser.close();
  return out;
}

(async () => {
  const out = {};
  for (const scene of Object.keys(SCENES)) {
    out[`${scene}, desktop Chromium`] = await measure(chromium, { viewport: { width: 1440, height: 900 } }, scene);
    out[`${scene}, iPad-size WebKit`] = await measure(webkit, devices['iPad (gen 7) landscape'], scene);
  }
  console.table(out);
  if (process.argv.includes('--save')) fs.writeFileSync(path.join(__dirname, 'baseline-browser.json'), `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), machine: `${os.cpus()[0].model.trim()}, ${Math.round(os.totalmem() / 2 ** 30)} GB; software graphics`, scenes: out }, null, 2)}\n`);
})();
