/* Photographs the application for the interface and site planning sections of the visual review, then builds it.

   node tools/review/capture.js ["Milestone name"]

   The house is made up here: no saved project is opened. A "before" picture is the same scene, camera and size in the
   version kept under a rollback tag, unpacked outside the repository and served from this script. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const { build, SOURCE, playwright } = require('./build.js');
const { SITES } = require('../../tests/scenes/sites.js');
const SWITCHING = require('../../tests/scenes/switching.js');

const HERE = path.resolve(__dirname, '../..');
const { chromium, webkit, devices } = playwright();

/* ---------- serving a version of the app ---------- */

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };
const servers = [];
function serve(root) {
  const server = http.createServer((request, response) => {
    const file = path.join(root, decodeURIComponent(request.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(response);
  });
  servers.push(server);
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}/index.html`)));
}
function version(tag) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-'));
  const tar = path.join(dir, 'v.tar');
  execFileSync('git', ['archive', '-o', tar, tag], { cwd: HERE });
  execFileSync('tar', ['-xf', 'v.tar'], { cwd: dir });
  fs.rmSync(tar);
  return { dir, url: serve(dir) };
}

/* ---------- the made-up house ---------- */

const wall = (id, ax, ay, bx, by) => ({ id, type: 'wall', layer: 'l1', a: { x: ax, y: ay }, b: { x: bx, y: by }, thick: 0.15 });
const opening = (id, type, ax, ay, bx, by, more) => ({ id, type, layer: 'l1', a: { x: ax, y: ay }, b: { x: bx, y: by }, ...more });
const piece = (id, style, x, y, w, h, more) => ({ id, type: 'furniture', layer: 'l1', style, c: { x, y }, w, h, angle: 0, ...more });
const HOUSE = [
  { id: 'r1', type: 'room', layer: 'l1', label: 'Living room', pts: [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 8 }, { x: 0, y: 8 }] },
  { id: 'r2', type: 'room', layer: 'l1', label: 'Bedroom', pts: [{ x: 6, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 4 }, { x: 6, y: 4 }] },
  { id: 'r3', type: 'room', layer: 'l1', label: 'Kitchen', pts: [{ x: 6, y: 4 }, { x: 10, y: 4 }, { x: 10, y: 8 }, { x: 6, y: 8 }] },
  wall('w1', 0, 0, 10, 0), wall('w2', 10, 0, 10, 8), wall('w3', 10, 8, 0, 8), wall('w4', 0, 8, 0, 0), wall('w5', 6, 0, 6, 8), wall('w6', 6, 4, 10, 4),
  opening('d1', 'door', 2, 8, 2.95, 8), opening('d2', 'door', 6, 2, 6, 2.9), opening('d3', 'door', 6, 5, 6, 5.9),
  opening('n1', 'window', 3.5, 8, 5.3, 8, { lift: 0.9, tall: 1.2 }), opening('n2', 'window', 10, 1, 10, 2.8, { lift: 0.9, tall: 1.2 }),
  piece('f1', 'sofa', 3, 2, 2.2, 0.9), piece('f2', 'bed', 8.4, 1.6, 1.6, 2.1),
];
const SLOPE = { tl: 0, tr: 1, br: 1, bl: -0.6 };
const WALLS = [piece('g1', 'retainwall', 3, 11.5, 4, 0.3, { tall: 1.2 }), piece('g2', 'retainbed', 8.5, 11.5, 3.6, 1.8)];
const YARD = [piece('g3', 'planter', 3, 13, 2.4, 0.6), piece('g4', 'planter', 8, 12, 2.4, 0.6), piece('g5', 'shed', 12.5, 13, 2.4, 2)];
const LOT = [piece('t1', 'terrace', 5, -3, 9, 3, { level: -1.2, label: "-4'", showName: true }), piece('t2', 'terrace', 5, -8, 9, 3, { level: -2.2 }),
  piece('w1', 'retainwall', 5, -5.5, 10, 0.3, { tall: 1 }), piece('p1', 'levelpoint', 14, 11, 0.6, 0.6, { level: 0.9, label: "3'", showName: true }), piece('sh', 'shed', 5, -8.2, 2.4, 2)];
const SURFACES = [['driveway', 12, 8, 3, 8], ['concreteslab', 2.5, 11, 1, 5], ['mulch', 5, 10.5, 2, 1.2], ['turf', 7, 13.5, 4, 2.5], ['asphalt', 12, 14, 3, 3]]
  .map(([style, x, y, w, h], i) => piece(`s${i}`, style, x, y, w, h));
const plan = (extra = [], grade = null) => ({ elements: [...HOUSE, ...extra], layers: [{ id: 'l1', name: 'Plan', visible: true, locked: false }], active: 'l1', wallHeight: 2.7, units: 'ft', ...(grade ? { grade } : null) });

/* ---------- taking pictures ---------- */

const SCREENS = {
  desktop: [chromium, { viewport: { width: 1280, height: 800 } }],
  ipad: [webkit, devices['iPad (gen 7) landscape']],
  phone: [webkit, { viewport: { width: 390, height: 760 }, hasTouch: true }],
};
const problems = [];
async function shoot(url, data, screen, file, steps = async () => {}, early = null) {
  const [engine, options] = SCREENS[screen];
  const browser = await engine.launch(engine === chromium ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  try {
    const context = await browser.newContext({ ...options, deviceScaleFactor: 1 }), page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${path.basename(file)}: ${e.message}`));
    await context.route(/workers\.dev/, (route) => route.abort()); // never the real accounts
    await page.addInitScript((d) => { if (!sessionStorage.s) { localStorage.clear(); localStorage.setItem('floorplan.reset', '2026-12-02'); localStorage.setItem('floorplan.v1', d); sessionStorage.s = 1; } }, JSON.stringify(data));
    if (early) await page.addInitScript(early);
    await page.goto(url);
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.click('#zoom-level').catch(() => {}); // fit the whole plan
    await steps(page);
    await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
  } catch (error) {
    problems.push(`${path.basename(file)}: ${error.message.split('\n').slice(0, 8).join(' | ')}`);
  } finally {
    await browser.close();
  }
}
const inThree = async (page) => { await page.click('#three-open'); await page.waitForTimeout(3500); await page.click('[data-view="house"]:visible', { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(3000); };
// the same drag each time, which brings the camera down so that what stands on the ground is seen from the side
const low = async (page) => {
  await inThree(page);
  await page.mouse.move(760, 600); await page.mouse.down(); await page.mouse.move(760, 460, { steps: 10 }); await page.mouse.up();
  for (let i = 0; i < 2; i++) await page.mouse.wheel(0, -160);
  await page.waitForTimeout(1500);
};
// from behind the house, so that the faces of walls holding the back yard up are seen
const behind = async (page) => {
  await inThree(page);
  await page.selectOption('#three-site', 'none'); // plain ground, so that no neighbour stands in the way
  await page.waitForTimeout(1200);
  const drag = async (dx, dy) => { await page.mouse.move(640, 500); await page.mouse.down(); await page.mouse.move(640 + dx, 500 + dy, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(900); };
  await drag(0, -60); await drag(420, 0);
  await page.mouse.wheel(0, -160);
  await page.waitForTimeout(1500);
};
const atEye = async (page) => { await page.click('#three-open'); await page.waitForTimeout(3000); await page.click('[data-view="eye"]'); await page.waitForTimeout(3000); };
const grading = async (page) => { await page.evaluate(() => document.querySelector('#grade-open').click()); await page.waitForTimeout(600); };
const assistant = async (page) => { await page.click('#assist-open'); await page.waitForTimeout(800); await page.click('#assist-check'); await page.waitForTimeout(3500); };
const sitePlan = async (page) => { await page.evaluate(() => document.querySelector('#site-open').click()); await page.waitForTimeout(2500); await page.click('text=Start the site plan'); await page.waitForTimeout(2000); };
const library = async (page) => { await page.click('#library-toggle'); await page.waitForTimeout(1500); };

function section(id, body) {
  fs.mkdirSync(path.join(SOURCE, id), { recursive: true });
  fs.writeFileSync(path.join(SOURCE, id, 'section.json'), JSON.stringify(body, null, 2));
}
const dirOf = (id) => { fs.mkdirSync(path.join(SOURCE, id), { recursive: true }); return path.join(SOURCE, id); };

async function site(now) {
  const dir = dirOf('site');
  const pairs = [
    ['walls', 'live-2026-12-31-before-retaining', 'Retaining wall and raised terrace', WALLS, SLOPE, 'New pieces. The older version does not know them and draws plain blocks in their place.'],
    ['yard', 'live-2026-12-31-before-yard-surface', 'Planters and a shed on a sloped yard', YARD, SLOPE, 'Found in testing: pieces away from the house were placed at the height of the nearest wall and floated above the lawn. They now stand on it.'],
    ['surfaces', 'live-2027-01-01-before-surfaces', 'Driveway, path and other ground surfaces on a slope', SURFACES, SLOPE, 'Surfaces now follow the slope. Asphalt, mulch, turf and concrete are new kinds. Decks are left level on purpose.'],
  ];
  const entries = [];
  for (const [id, tag, title, extra, grade, note] of pairs) {
    const old = version(tag), data = plan(extra, grade);
    await shoot(await old.url, data, 'desktop', path.join(dir, `${id}-before.jpg`), id === 'yard' ? low : inThree);
    await shoot(now, data, 'desktop', path.join(dir, `${id}-after.jpg`), id === 'yard' ? low : inThree);
    fs.rmSync(old.dir, { recursive: true, force: true });
    entries.push({ title, status: 'working', note: `${note} Same house, camera and picture size.`, images: [{ file: `${id}-before.jpg`, label: 'Before' }, { file: `${id}-after.jpg`, label: 'After' }] });
  }
  const lot = plan(LOT, { tl: -1.2, tr: -1.2, br: 0, bl: 0 });
  const before = version('live-2027-01-01-before-terrain');
  await shoot(await before.url, lot, 'desktop', path.join(dir, 'terrain-before.jpg'), behind);
  fs.rmSync(before.dir, { recursive: true, force: true });
  await shoot(now, lot, 'desktop', path.join(dir, 'terrain-after.jpg'), behind);
  await shoot(now, lot, 'desktop', path.join(dir, 'terrain-contours.jpg'), sitePlan);
  await shoot(now, lot, 'desktop', path.join(dir, 'terrain-plan.jpg'));
  entries.unshift({ title: 'One terrain for the whole lot', status: 'working', note: 'Level areas behind the house, a retaining wall making a step between them, and a high point at the side. The older version does not know these pieces and draws them as plain blocks. Same house and camera.',
    images: [{ file: 'terrain-before.jpg', label: 'Before' }, { file: 'terrain-after.jpg', label: 'After' }] },
  { title: 'The same ground on the plan and the site plan', status: 'working', images: [{ file: 'terrain-plan.jpg', label: 'Plan' }, { file: 'terrain-contours.jpg', label: 'Site plan contours, every 0.25 m' }] },
  { title: 'Terrain: limits', status: 'limitation', list: ['Steps are hard to read in the whole-house view: no shading or lines mark a change of level.',
    'Streets and neighbours stay at the usual level; where the ground falls they are cleared from one rectangle.', 'Moving the house on the site plan moves the terrain points with it.', 'Drainage notes do not yet look at the lot, only at the house sides.'] });
  const all = plan([...WALLS, ...SURFACES], { ...SLOPE, points: [{ side: 'top', t: 0.5, z: -0.5 }] });
  await shoot(now, all, 'desktop', path.join(dir, 'plan.jpg'));
  await shoot(now, all, 'desktop', path.join(dir, 'levels.jpg'), grading);
  await shoot(now, all, 'desktop', path.join(dir, 'site-plan.jpg'), sitePlan);
  await shoot(now, all, 'desktop', path.join(dir, 'eye.jpg'), atEye);
  entries.push(
    { title: 'Workflow: set the ground, check it, look at it', status: 'working', note: 'Draw the yard pieces on the plan, give the ground heights under Floors, Ground levels, read what is listed there, then open 3D. The note about a dip is a first look, not a drainage design.',
      images: [{ file: 'plan.jpg', label: '1. Plan' }, { file: 'levels.jpg', label: '2. Ground levels' }] },
    { title: 'Site plan and eye level', status: 'working', images: [{ file: 'site-plan.jpg', label: 'Site plan' }, { file: 'eye.jpg', label: 'Eye level' }] },
    { title: 'Visual defects and limits seen', status: 'limitation', list: [
      'Retaining walls have one block pattern and one cap; they cannot step or take a library material.',
      'Elevations and sections do not show yard surfaces.'] },
    { title: 'Proposed next', status: 'proposed', list: [
      'Contours and point heights on the floor plan; drainage arrows.', 'Wall materials, caps and stepped runs.', 'Porches, balconies and ramps that follow floor levels.'] });
  section('site', { title: 'Terrain and site planning', order: 30, intro: 'A made-up house on sloped ground.', entries });
}

/* The roof choices. */
async function roofs(now) {
  const dir = dirOf('roofs'), roofed = (roof) => ({ ...plan(), roof: { pitch: 6, overhang: 0.4, ...roof } });
  await shoot(now, roofed({ type: 'shed', falls: 'bottom', pitch: 3, colour: 'charcoal' }), 'desktop', path.join(dir, 'shed.jpg'), low);
  await shoot(now, roofed({ type: 'gable', ridge: 'down', colour: 'red' }), 'desktop', path.join(dir, 'gable.jpg'), low);
  const cut = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }, { x: 7, y: 8 }, { x: 0, y: 8 }];
  const angled = { ...roofed({ type: 'hip', colour: 'charcoal' }), elements: [{ id: 'r', type: 'room', layer: 'l1', label: 'Living room', pts: cut },
    ...cut.map((a, i) => ({ id: `a${i}`, type: 'wall', layer: 'l1', a, b: cut[(i + 1) % cut.length], thick: 0.15 }))] };
  await shoot(now, angled, 'desktop', path.join(dir, 'angled.jpg'), low);
  const dialog = async (page) => { await page.evaluate(() => document.querySelector('#roof-open').click()); await page.waitForTimeout(800); };
  await shoot(now, roofed({ type: 'shed' }), 'phone', path.join(dir, 'dialog-phone.jpg'), dialog);
  await shoot(now, roofed({ type: 'gable' }), 'ipad', path.join(dir, 'dialog-ipad.jpg'), dialog);
  section('roofs', { title: 'Roofs', order: 27, intro: 'A made-up one-storey house.', entries: [
    { title: 'Shed roof, ridge direction and roofing colour', status: 'working', note: 'A single slope down to any side, a gable turned either way, and seven roofing colours.', images: [{ file: 'shed.jpg', label: 'Shed, 3 in 12, charcoal' }, { file: 'gable.jpg', label: 'Gable turned, red' }] },
    { title: 'A house with an angled wall', status: 'working', note: 'An outline without dents is roofed from every wall. It used to be left without a roof.', images: [{ file: 'angled.jpg', label: 'Clipped corner, hip' }] },
    { title: 'Choosing', status: 'working', images: [{ file: 'dialog-phone.jpg', label: 'Phone (simulated)' }, { file: 'dialog-ipad.jpg', label: 'iPad (simulated)' }] },
    { title: 'Limits', status: 'limitation', list: ['One roof choice for the whole house; wings cannot differ yet.', 'Angled walls on an L-shaped or notched outline are still left without a roof.', 'A shape to look at: no framing, snow load, drainage or venting.'] }] });
}

/* A porch at the front door and a balcony over it. */
async function porch(now) {
  const dir = dirOf('porch');
  const deep = piece('po', 'porch', 2.5, 9.15, 4, 2.1), upper = HOUSE.filter((e) => e.type === 'room' || e.type === 'wall')
    .concat(opening('ud', 'door', 2, 8, 2.95, 8), piece('ba', 'balcony', 2.5, 8.7, 3, 1.2));
  const data = { ...plan([deep]), floor: 'g', floors: [{ id: 'g', name: 'Ground floor' }, { id: 'u', name: 'Upper floor', height: 2.5, elements: upper, layers: plan().layers, active: 'l1' }] };
  await shoot(now, data, 'desktop', path.join(dir, 'front.jpg'), low);
  await shoot(now, data, 'desktop', path.join(dir, 'side.jpg'), async (page) => { await inThree(page); await page.mouse.move(640, 500); await page.mouse.down(); await page.mouse.move(900, 450, { steps: 12 }); await page.mouse.up(); await page.mouse.wheel(0, -160); await page.mouse.wheel(0, -160); await page.waitForTimeout(2000); });
  await shoot(now, data, 'desktop', path.join(dir, 'plan.jpg'));
  await shoot(now, plan([piece('t1', 'terrace', 3, 13.2, 8, 3, { level: -1.2 }), piece('gs', 'gardensteps', 3, 10.4, 1.6, 2.4)]), 'desktop', path.join(dir, 'steps.jpg'), low);
  await shoot(now, data, 'ipad', path.join(dir, 'ipad.jpg'), async (page) => { await inThree(page); await page.click('#three-levels button:has-text("All levels")'); await page.waitForTimeout(3000); });
  section('porch', { title: 'Porches and balconies', order: 25, intro: 'A made-up two-storey house.', entries: [
    { title: 'A porch at floor level', status: 'working', note: 'Place "Porch" against a door: it is built level with the ground floor, on posts, with steps down to the ground and a guard where the drop is over 600 mm. The door needs no landing of its own.', images: [{ file: 'front.jpg', label: 'From the front' }, { file: 'side.jpg', label: 'From the side' }, { file: 'plan.jpg', label: 'Plan' }] },
    { title: 'Outdoor steps between two levels', status: 'working', note: 'Place "Outdoor steps" across a change of level: the treads follow the ground at each end.', images: [{ file: 'steps.jpg', label: 'Steps down to a lower level area' }] },
    { title: 'A balcony upstairs', status: 'working', note: 'Place "Balcony" on an upper floor against the wall. It has a 1,070 mm guard on its open sides and no posts.', images: [{ file: 'ipad.jpg', label: 'iPad size (simulated)' }] },
    { title: 'Limits', status: 'limitation', list: ['A planning picture only: no structure, footings or ledger are designed.', 'Steps come off the front only.'] }] });
}

/* The kinds of property the terrain is tested on, each before this milestone, after it, and on the site plan. */
const openSitePlan = async (page) => { await page.evaluate(() => document.querySelector('#site-open').click()); await page.waitForTimeout(3000); };
// level lines switched on in Ground levels, as a person would
const linesOn = async (page) => {
  await grading(page);
  await page.check('#grade-lines');
  await page.evaluate(() => document.querySelector('#grade-dialog').close());
};
async function properties(now) {
  const dir = dirOf('properties'), entries = [];
  const before = version('live-2027-01-02-before-property');
  for (const [id, scene] of Object.entries(SITES)) {
    const data = scene.data();
    await shoot(await before.url, data, 'desktop', path.join(dir, `${id}-before.jpg`), behind);
    await shoot(now, data, 'desktop', path.join(dir, `${id}-after.jpg`), async (page) => { await linesOn(page); await behind(page); });
    await shoot(now, data, 'desktop', path.join(dir, `${id}-plan.jpg`), linesOn);
    await shoot(now, data, 'desktop', path.join(dir, `${id}-site.jpg`), openSitePlan);
    entries.push({ title: scene.title, status: 'working', note: scene.about,
      images: [{ file: `${id}-before.jpg`, label: 'Before' }, { file: `${id}-after.jpg`, label: 'After' }, { file: `${id}-plan.jpg`, label: 'Floor plan with level lines' }, { file: `${id}-site.jpg`, label: 'Site plan: existing dashed, proposed solid, arrows downhill' }] });
  }
  fs.rmSync(before.dir, { recursive: true, force: true });
  entries.push({ title: 'Property terrain: limits', status: 'limitation', list: [
    'Conceptual only: not a survey, a grading plan, a drainage design or an engineering check of any wall.',
    'Between spot levels the ground is a smooth estimate; it is only as good as the levels typed in.',
    'Changes of level are still hard to see in the whole-house 3D view.', 'Streets and neighbouring buildings stay flat at level 0.',
    'Cut and fill leave out the house excavation, topsoil and slab bases.'] });
  section('properties', { title: 'Property types', order: 31, intro: 'Made-up houses on made-up lots.', entries });
}

/* Switches in awkward rooms: what is suggested, what is flagged, and what a switch works. */
// where a place on the plan is on the screen, from the transform the app last drew with
const watchBoard = () => { const was = CanvasRenderingContext2D.prototype.setTransform; CanvasRenderingContext2D.prototype.setTransform = function (...a) { if (this.canvas.id === 'board' && a.length === 6 && a[0] > 20) window.__t = a; return was.apply(this, a); }; };
const tapPlan = async (page, x, y) => {
  const at = await page.evaluate(([px, py]) => { const [a, , , d, e, f] = window.__t, box = document.getElementById('board').getBoundingClientRect(), ratio = document.getElementById('board').width / box.width; return { x: box.left + (a * px + e) / ratio, y: box.top + (d * py + f) / ratio }; }, [x, y]);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(700);
};
const chosenSwitch = async (page) => { await page.keyboard.press('v'); await page.waitForTimeout(800); await tapPlan(page, 0.09, 2.4); await page.waitForTimeout(1500); };
const joining = async (page) => { await chosenSwitch(page); await page.click('#sel-link'); await tapPlan(page, 1.1, 2.2); };
const warnings = async (page) => { await page.evaluate(() => document.querySelector('#opt-warnings').click()); await page.waitForTimeout(900); };
async function electrical(now) {
  const dir = dirOf('electrical'), entries = [];
  const before = version('live-2027-01-02-before-placement');
  await shoot(await before.url, SWITCHING.tight(), 'desktop', path.join(dir, 'suggest-before.jpg'), assistant);
  await shoot(now, SWITCHING.tight(), 'desktop', path.join(dir, 'suggest-after.jpg'), assistant);
  await shoot(await before.url, SWITCHING.wrong(), 'desktop', path.join(dir, 'flag-before.jpg'), warnings);
  await shoot(now, SWITCHING.wrong(), 'desktop', path.join(dir, 'flag-after.jpg'), warnings);
  fs.rmSync(before.dir, { recursive: true, force: true });
  await shoot(now, SWITCHING.fine(), 'desktop', path.join(dir, 'links.jpg'), chosenSwitch, watchBoard);
  await shoot(now, SWITCHING.fine(), 'ipad', path.join(dir, 'joining.jpg'), joining, watchBoard);
  entries.push(
    { title: 'Switches are no longer suggested where they cannot go', status: 'working', note: 'A wardrobe stands beside the bedroom door and a window beside the front door. The same two rooms, before and after.',
      images: [{ file: 'suggest-before.jpg', label: 'Before' }, { file: 'suggest-after.jpg', label: 'After' }] },
    { title: 'A switch moved or covered later is flagged', status: 'working', note: 'One switch behind the wardrobe and one in the window. These are physical conflicts, not code rules.',
      images: [{ file: 'flag-before.jpg', label: 'Before' }, { file: 'flag-after.jpg', label: 'After' }] },
    { title: 'Select a switch to see what it works', status: 'working', note: 'Choose lights, then tap fittings to join or unjoin them.',
      images: [{ file: 'links.jpg', label: 'Selected' }, { file: 'joining.jpg', label: 'iPad size (WebKit, not a real iPad), choosing lights' }] },
    { title: 'What is verified, and what is not', status: 'limitation', list: [
      'Verified against the National Building Code, 2023 Alberta Edition: a wall switch for lights in the named rooms (9.34.2.2), an exterior light at each entrance switched from inside (9.34.2.1), three-way switches at the head and foot of stairs of four or more risers (9.34.2.3), garage lighting (9.34.2.6).',
      'Not verified: every receptacle spacing and protection rule, and switch distances from baths. The Canadian Electrical Code text has not been read.',
      'Design practice, not code: the side of the door, mounting height, clear of trim, doors, curtains and corners.',
      'Not yet checked: wiring, circuits, panel load, or anything on a wall drawn only as a surface finish.'] });
  section('electrical', { title: 'Switches and placement', order: 32, intro: 'Made-up rooms built to be awkward.', entries });
}

async function screens(now) {
  const dir = dirOf('interface'), data = plan(), entries = [];
  const views = [['editor', 'Drawing the plan', async () => {}], ['library', 'Library', library], ['three', '3D view', inThree], ['assistant', 'Design Assistant', assistant]];
  for (const [id, title, steps] of views) {
    const images = [];
    for (const screen of Object.keys(SCREENS)) {
      await shoot(now, data, screen, path.join(dir, `${id}-${screen}.jpg`), steps);
      images.push({ file: `${id}-${screen}.jpg`, label: { desktop: 'Desktop, 1280 wide', ipad: 'iPad size (WebKit, not a real iPad)', phone: 'Phone, 390 wide' }[screen] });
    }
    entries.push({ title, status: 'working', images });
  }
  const earlier = version('live-2027-01-01-before-overview');
  await shoot(await earlier.url, data, 'desktop', path.join(dir, 'overview-before.jpg'), assistant);
  fs.rmSync(earlier.dir, { recursive: true, force: true });
  entries.unshift({ title: 'Found by looking at these pictures: two rows listed twice', status: 'working', note: 'Under By system, Plumbing and mechanical and networking also appeared as "not built yet", beside their real results. The two old rows are gone. No automated test had noticed.',
    images: [{ file: 'overview-before.jpg', label: 'Before' }, { file: 'assistant-desktop.jpg', label: 'After' }] });
  entries.push({ title: 'Known usability issues', status: 'limitation', list: [
    'Apple Pencil, palm resting and touch gestures have only been tested with simulated input.',
    'On a phone the library and the assistant cover most of the drawing.',
    'Ground levels are under Floors, which a new user may not think to open.'] });
  section('interface', { title: 'Interface and workflows', order: 40, intro: 'The same made-up house at three screen sizes.', entries });
}

function status() {
  const releases = fs.readFileSync(path.join(HERE, 'RELEASES.md'), 'utf8').split(/\r?\n(?=## )/).slice(1, 9);
  const bench = spawnSync(process.execPath, ['tools/perf/bench.js', '--check'], { cwd: HERE, encoding: 'utf8', timeout: 600000 }).stdout || 'The performance check did not run.';
  const tests = spawnSync(process.execPath, ['--test', ...['tests'].flatMap((d) => fs.readdirSync(path.join(HERE, d)).filter((f) => /\.test\.m?js$/.test(f)).map((f) => `${d}/${f}`))], { cwd: HERE, encoding: 'utf8', timeout: 600000 }).stdout || '';
  const counted = (tests.match(/^ℹ (pass|fail) \d+$/gm) || ['Tests did not run.']).join(', ').replace(/ℹ /g, '');
  section('status', { title: 'Performance and release status', order: 10, entries: [
    { title: 'Automated tests', status: 'working', note: `${counted}. Tests check behaviour, not how things look. Timing tests can fail on a busy machine.` },
    { title: 'Performance check', status: 'working', note: 'Calculation times on this laptop, compared with the recorded baseline.', text: bench.trim() },
    ...releases.map((block) => { const [head, ...rest] = block.split(/\r?\n/); return { title: head.replace(/^## /, ''), text: rest.join('\n').trim() }; }),
  ] });
}

(async () => {
  const only = process.argv[3]; // one section alone, when only it has changed
  if (!only) status(); // first, so that the pictures being taken do not slow its timings
  const now = await serve(HERE);
  if (!only) { await site(now); await screens(now); }
  if (!only || only === 'properties') await properties(now);
  if (!only || only === 'electrical') await electrical(now);
  if (!only || only === 'porch') await porch(now);
  if (!only || only === 'roofs') await roofs(now);
  servers.forEach((s) => s.close());
  // the dated copy holds only what this milestone changed
  const built = await build(process.argv[2], (all) => all.filter((s) => s.id === (only || 'electrical')));
  console.log(`${built.master}: ${built.sections} sections`);
  if (problems.length) console.log(`Look into these:\n${problems.join('\n')}`);
})().catch((error) => { console.error(error); process.exit(1); });
