const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const Manifest = require('../tools/make_manifest.js');
const Dist = require('../tools/build_dist.js');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'manifest.json'), 'utf8'));

test('every asset file is listed in the manifest exactly once', () => {
  const listed = manifest.assets.flatMap((a) => a.files);
  assert.strictEqual(new Set(listed).size, listed.length, 'a file is listed twice');
  const missing = Manifest.assetFiles().filter((f) => !listed.includes(f));
  assert.deepStrictEqual(missing, [], 'run: node tools/make_manifest.js');
  assert.deepStrictEqual(listed.filter((f) => !fs.existsSync(path.join(root, f))), []);
});

test('the manifest matches what the rules give today', () => {
  assert.strictEqual(JSON.stringify(manifest), JSON.stringify(Manifest.build()), 'run: node tools/make_manifest.js');
});

test('every entry records source, author, licence, attribution, redistribution and status', () => {
  for (const a of manifest.assets) {
    for (const key of ['source', 'author', 'licence', 'redistribution', 'status', 'evidence']) assert.ok(a[key], `${a.id} has no ${key}`);
    assert.ok('attribution' in a, a.id);
    assert.ok(['verified', 'unverified', 'prohibited'].includes(a.status), a.id);
    if (a.status === 'verified') assert.ok(!/not recorded/.test(a.source + a.licence), a.id);
  }
});

test('the distributable copy holds only verified assets', () => {
  const { copy, lists } = Dist.plan(manifest);
  const bad = new Set(manifest.assets.filter((a) => a.status !== 'verified').flatMap((a) => a.files));
  assert.ok(bad.size > 0);
  assert.deepStrictEqual(copy.filter((f) => bad.has(f)), []);
  assert.deepStrictEqual(copy.filter((f) => /^(models\/(crowd|furniture)|tools|worker|tests|audit)\//.test(f)), []);
  assert.ok(lists['models/crowd/index.json'].length && lists['models/crowd/index.json'].every((e) => e.missing));
  // the entries still offered carry a name and a size for our own drawing, no downloaded file
  assert.deepStrictEqual(lists['models/furniture/index.json'].filter((e) => !Dist.drawnByUs(`furn-${e.id}`) && !e.missing), []);
  for (const id of ['rm_barrel_chair_cream_dark_wood', 'kit_islA_stool', 'rm_clothes_rail_hangers', 'rm_peace_lily_stone_pot']) assert.ok(Dist.drawnByUs(`furn-${id}`), id);
  assert.ok(copy.includes('index.html') && copy.some((f) => f.startsWith('models/scopia/')));
});

test('a model left out keeps its id and size, as a box', async () => {
  const { lists } = Dist.plan(manifest);
  const entry = lists['models/furniture/index.json'].find((e) => e.missing);
  const Models = require('../js/models.js'), real = global.fetch;
  global.fetch = async (url) => { assert.ok(!url.endsWith('.bin'), `asked for ${url}`); return { ok: true, json: async () => lists['models/furniture/index.json'] }; };
  try {
    const box = await Models.ensure(`furn-${entry.id}`);
    assert.strictEqual(box.id, `furn-${entry.id}`);
    assert.deepStrictEqual(box.dims, { w: entry.w, h: entry.h, d: entry.d });
    assert.strictEqual(box.pos.length / 9, 12);
  } finally { global.fetch = real; }
});

test('a saved plan is told which models the copy leaves out', () => {
  const { report } = require('../tools/plan_assets.js');
  const piece = (model) => ({ type: 'furniture', style: 'model', model, c: { x: 0, y: 0 }, w: 1, h: 1 });
  const got = report({ data: JSON.stringify({ floors: [{ elements: [piece('furn-kit_fridge_bosch'), piece('furn-kit_fridge_bosch'), piece('furn-rm_std_king_bed'), piece('scopia-bicycle'), { type: 'wall' }] }] }) });
  assert.deepStrictEqual(got.lost.map((l) => [l.id, l.times, l.status]), [['furn-kit_fridge_bosch', 2, 'prohibited']]);
  assert.strictEqual(got.kept, 1);
  assert.strictEqual(got.drawnByCode, 1);
});
