/* The application benchmark: three generated houses (no private plans), measured in a real browser.
     node lab/perf.js [--gpu nvidia|intel] [--cpu 4] [--only small|starter|large] [--save 1] [--check 1]
   --cpu slows the processor by that factor, as a rough stand-in for a weaker machine; it is not a device test.
   --check 1 compares with the last saved run and fails on a clear loss. Prints a table, writes lab/out/perf/last.json and, with --save 1, adds the run to lab/perf-history.json. */
const fs = require('fs'), path = require('path'), os = require('os'), { execSync } = require('child_process');
const serve = require('./serve.js'), browser = require('./browser.js');
const L = require('../js/library.js');
const opt = { gpu: 'nvidia', cpu: '1', only: '', save: '', check: '' };
for (let i = 2; i < process.argv.length; i += 2) opt[process.argv[i].slice(2)] = process.argv[i + 1];

/* What each kind of room holds. */
const ROOMS = [
  ['Living room', ['Three-seat sofa', 'Armchair', 'Coffee table', 'Bookshelf', 'Rug', 'Floor lamp, jointed, black and brass']],
  ['Kitchen', ['Shaker base cabinet, 80 cm', 'Shaker base cabinet, 60 cm', 'Three-drawer base, 90 cm', 'Island with stools', 'Fridge']],
  ['Dining room', ['Dining set for 6', 'Sideboard', 'Brass dome pendant']],
  ['Bedroom', ['Queen bed', 'Dresser', 'Curtain', 'Rug']],
  ['Bathroom', ['Toilet', 'Bathroom vanity', 'Bathtub', 'Shower']],
  ['Study', ['Desk and chair', 'Chair', 'Bookshelf', 'Potted palm, white pot']],
];
const HOUSES = { small: { floors: 1, rooms: 5, repeat: 1 }, starter: { floors: 3, rooms: 6, repeat: 2 }, large: { floors: 4, rooms: 12, repeat: 2 } };

function house({ floors, rooms, repeat }) {
  let n = 0;
  const missing = new Set(), layer = (f) => ({ id: `layer${f}`, name: 'Plan', visible: true, locked: false, opacity: 1 });
  const floor = (f) => {
    const elements = [];
    for (let r = 0; r < rooms; r++) {
      const [label, items] = ROOMS[(r + f) % ROOMS.length], x = (r % 4) * 4.6, y = Math.floor(r / 4) * 4.2;
      elements.push({ id: `e${n++}`, layer: `layer${f}`, type: 'room', label, pts: [{ x, y }, { x: x + 4.5, y }, { x: x + 4.5, y: y + 4.1 }, { x, y: y + 4.1 }] });
      for (let k = 0; k < repeat; k++) items.forEach((name, i) => {
        const entry = L.ITEMS.find((e) => e.name === name);
        if (!entry) { missing.add(name); return; }
        elements.push({ id: `e${n++}`, layer: `layer${f}`, ...L.make(entry, { x: x + 0.7 + (i % 3) * 1.4 + k * 0.3, y: y + 0.8 + Math.floor(i / 3) * 1.3 + k * 0.3 }) });
      });
    }
    return elements;
  };
  const ids = floors === 1 ? ['ground'] : ['ground', ...Array.from({ length: floors - 1 }, (_, i) => (i === 0 && floors > 2 ? 'basement' : `upper${i}`))];
  const built = ids.map((id, f) => ({ id, name: id, height: 2.4, elements: floor(f), layers: [layer(f)], active: `layer${f}` }));
  const order = [...built.filter((b) => b.id === 'basement'), ...built.filter((b) => b.id !== 'basement')];
  const plan = { elements: built[0].elements, layers: built[0].layers, active: 'layer0', units: 'ft', floor: 'ground',
    floors: floors === 1 ? [] : order.map((b) => (b.id === 'ground' ? { id: b.id, name: b.name, height: b.height } : b)) };
  if (missing.size) console.log('not in the library:', [...missing].join(', '));
  return { plan, items: built.reduce((t, b) => t + b.elements.length, 0), other: order.find((b) => b.id !== 'ground')?.id || '' };
}

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const HOOK = 'window.__perf = { state, commit, select, view, goFloor, switchTo: (id) => Fl.switchTo(state, id, wallHeight()) };\n  function changed() {';

async function measure(name, chrome, url) {
  const { plan, items, other } = house(HOUSES[name]);
  const context = await chrome.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const page = await context.newPage(), problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  let bytes = 0;
  page.on('response', async (r) => { try { bytes += (await r.body()).length; } catch { /* gone */ } });
  await page.route(/^https:/, (r) => r.abort());
  await page.route(/\/js\/app\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8').replace('function changed() {', HOOK) }));
  await page.addInitScript((s) => { localStorage.setItem('floorplan.reset', '2026-12-02'); localStorage.setItem('floorplan.v1', s); }, JSON.stringify(plan));
  const cdp = await context.newCDPSession(page);
  if (Number(opt.cpu) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(opt.cpu) });
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const out = { house: name, items };
  const began = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.__perf);
  await frames();
  out.startMs = Date.now() - began;
  await page.waitForTimeout(2500); // plan pictures of furniture are made a few at a time
  out.startKB = Math.round(bytes / 1024);
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  const heap = () => page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6));
  out.heapMB = await heap();

  // one object moved, again and again: the time until the screen has caught up
  const edit = () => page.evaluate(async () => {
    const { state, commit } = window.__perf, at = state.elements.findIndex((e) => e.type === 'furniture');
    const spent = { rooms: 0, saving: 0 }, sync = window.Spaces.sync, set = Storage.prototype.setItem;
    window.Spaces.sync = (...a) => { const t = performance.now(); const r = sync(...a); spent.rooms += performance.now() - t; return r; };
    Storage.prototype.setItem = function (...a) { const t = performance.now(); set.apply(this, a); spent.saving += performance.now() - t; };
    const from = performance.now();
    commit(state.elements.map((e, i) => (i === at ? { ...e, c: { x: e.c.x + 0.01, y: e.c.y } } : e)));
    const work = performance.now() - from;
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
    window.Spaces.sync = sync;
    Storage.prototype.setItem = set;
    return { work, shown: performance.now() - from, ...spent };
  });
  await page.evaluate(() => window.__perf.select([window.__perf.state.elements.find((e) => e.type === 'furniture')]));
  await frames();
  const edits = [];
  for (let i = 0; i < 15; i++) edits.push(await edit());
  for (const [key, from] of [['editMs', 'shown'], ['editWorkMs', 'work'], ['roomsMs', 'rooms'], ['savingMs', 'saving']]) out[key] = Math.round(median(edits.map((e) => e[from])));
  for (let i = 0; i < 100; i++) await edit();
  out.heapAfter115EditsMB = await heap();

  // dragging that object with the mouse: the time between frames
  const spot = await page.evaluate(() => {
    const { state, view } = window.__perf, el = state.elements.find((e) => e.type === 'furniture'), box = document.querySelector('canvas').getBoundingClientRect();
    return { x: box.left + view.x + el.c.x * view.scale, y: box.top + view.y + el.c.y * view.scale };
  });
  await page.evaluate(() => { window.__gaps = []; let last = performance.now(); const tick = (t) => { window.__gaps.push(t - last); last = t; window.__tick = requestAnimationFrame(tick); }; window.__tick = requestAnimationFrame(tick); });
  await page.mouse.move(spot.x, spot.y);
  await page.mouse.down();
  for (let i = 1; i <= 40; i++) { await page.mouse.move(spot.x + i * 2, spot.y + i); await page.waitForTimeout(16); }
  await page.mouse.up();
  const gaps = await page.evaluate(() => { cancelAnimationFrame(window.__tick); return window.__gaps.slice(2); });
  out.dragFps = Math.round(1000 / median(gaps));
  out.dragWorstMs = Math.round(Math.max(...gaps));

  if (other) out.floorMs = Math.round(await page.evaluate(async (id) => {
    const from = performance.now();
    window.__perf.goFloor(window.__perf.switchTo(id));
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
    return performance.now() - from;
  }, other));

  let from = Date.now();
  await page.click('#library-toggle');
  await page.waitForFunction(() => document.querySelectorAll('#library canvas, #library img').length >= 6, null, { timeout: 30000 }).catch(() => problems.push('library showed no pictures'));
  out.libraryMs = Date.now() - from;
  await page.click('#library-toggle');

  from = Date.now();
  await page.click('#three-open');
  await frames();
  out.threeMs = Date.now() - from;
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__gaps = []; let last = performance.now(); const tick = (t) => { window.__gaps.push(t - last); last = t; window.__tick = requestAnimationFrame(tick); }; window.__tick = requestAnimationFrame(tick); });
  await page.mouse.move(640, 500);
  await page.mouse.down();
  for (let i = 1; i <= 40; i++) { await page.mouse.move(640 + i * 6, 500); await page.waitForTimeout(16); }
  await page.mouse.up();
  const turns = await page.evaluate(() => { cancelAnimationFrame(window.__tick); return window.__gaps.slice(2); });
  out.turnFps = Math.round(1000 / median(turns));
  out.heap3dMB = await heap();
  out.chip = await browser.chip(page, 'webgl');
  out.problems = [...new Set(problems)].slice(0, 4);
  await context.close();
  return out;
}

module.exports = { house };
if (require.main === module) (async () => {
  const server = await serve(), chrome = await browser(opt.gpu);
  try {
    const results = [];
    const warm = await (await chrome.newContext()).newPage(); // the browser's own first start is not the app's
    await warm.goto(server.url);
    await warm.context().close();
    for (const name of Object.keys(HOUSES).filter((n) => !opt.only || n === opt.only)) results.push(await measure(name, chrome, server.url));
    const run = { date: new Date().toISOString().slice(0, 10), commit: execSync('git rev-parse --short HEAD').toString().trim(), gpu: opt.gpu, cpuSlowedBy: Number(opt.cpu),
      machine: `${os.cpus()[0].model.trim()}, ${Math.round(os.totalmem() / 1e9)} GB`, results };
    fs.mkdirSync(path.join(__dirname, 'out', 'perf'), { recursive: true });
    fs.writeFileSync(path.join(__dirname, 'out', 'perf', 'last.json'), JSON.stringify(run, null, 1));
    const keys = [...new Set(results.flatMap((r) => Object.keys(r)))].filter((k) => k !== 'house' && k !== 'chip' && k !== 'problems');
    console.log(['measure'.padEnd(22), ...results.map((r) => r.house.padStart(9))].join(''));
    for (const k of keys) console.log([k.padEnd(22), ...results.map((r) => String(r[k] ?? '-').padStart(9))].join(''));
    console.log(results[0].chip, JSON.stringify(results.flatMap((r) => r.problems)));
    if (opt.check) { // against the last run saved for the same chip and processor speed
      const before = JSON.parse(fs.readFileSync(path.join(__dirname, 'perf-history.json'), 'utf8')).filter((h) => h.gpu === run.gpu && h.cpuSlowedBy === run.cpuSlowedBy).pop();
      const worse = [];
      for (const now of run.results) {
        const then = before && before.results.find((r) => r.house === now.house);
        // times may vary by a third from run to run, so only a clear loss is called one
        for (const k of ['startMs', 'startKB', 'heapMB', 'editMs', 'editWorkMs', 'floorMs', 'libraryMs', 'threeMs']) if (then && now[k] > then[k] * 1.4 + 20) worse.push(`${now.house} ${k}: ${then[k]} to ${now[k]}`);
        for (const k of ['dragFps', 'turnFps']) if (then && now[k] < then[k] * 0.75) worse.push(`${now.house} ${k}: ${then[k]} to ${now[k]}`);
      }
      console.log(!before ? 'nothing saved to compare with' : worse.length ? `WORSE than ${before.commit}:\n  ${worse.join('\n  ')}` : `no regression against ${before.commit}`);
      if (worse.length) process.exitCode = 1;
    }
    if (opt.save) {
      const file = path.join(__dirname, 'perf-history.json');
      const history = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
      fs.writeFileSync(file, `${JSON.stringify([...history, run], null, 1)}\n`);
    }
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.stack || error.message); process.exit(1); });
