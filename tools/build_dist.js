/* A copy of the app holding only the assets that may be passed on (status "verified" in assets/manifest.json).
   Run:  node tools/build_dist.js [folder] [--preview]      (default .dist/verified)
   --preview makes a test build to put beside the live app: its own browser storage (tools/preview-guard.js), no
   connections outside itself (so no accounts and no AI), and a "Test build" mark.
   Nothing in the repository is changed. A model that is left out keeps its name and measurements in the list, marked `missing`,
   and shows as a plain box of that size, so a saved plan keeps every piece where and how big it was. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const Plants = require('../js/plants.js'); // draws the house plants itself, from the listed name and size only
const Redrawn = require('../js/redrawn.js');
const SITE = ['index.html', 'privacy.html', 'styles.css', '.nojekyll', 'CREDITS.md', 'icon-180.png', 'js', 'textures', 'vendor', 'models', 'assets'];

function files(dir) {
  const at = path.join(ROOT, dir);
  if (!fs.existsSync(at)) return [];
  if (!fs.statSync(at).isDirectory()) return [dir];
  return fs.readdirSync(at).flatMap((f) => files(`${dir}/${f}`));
}

/* a piece the app draws itself needs no downloaded file */
const drawnByUs = (id) => Plants.has(id) || !!Redrawn.own({ style: 'model', model: id });

/* what the build holds: { copy: [files], lists: { 'models/x/index.json': [entries] }, left: [ids] } */
function plan(manifest = require(path.join(ROOT, 'assets', 'manifest.json'))) {
  const owner = new Map();
  for (const a of manifest.assets) for (const f of a.files) owner.set(f, a);
  const copy = [], lists = {};
  for (const f of SITE.flatMap(files)) {
    const list = /^models\/([^/]+)\/index\.json$/.exec(f);
    if (list) {
      lists[f] = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).map((e) => (owner.get(`models/${list[1]}/${e.id}.bin`)?.status === 'verified' || drawnByUs(`furn-${e.id}`) ? e : { id: e.id, name: e.name, w: e.w, d: e.d, h: e.h, missing: true }));
    } else if (/^(models|textures|vendor|assets\/hdri)\/|^assets\/pbr\/[^/]+\/|^icon/.test(f)) {
      if (owner.get(f)?.status === 'verified') copy.push(f); // unlisted files are left out too
    } else copy.push(f);
  }
  return { copy, lists, left: manifest.assets.filter((a) => a.status !== 'verified').map((a) => a.id) };
}

/* the page of a test build */
function previewPage(html) {
  const change = (from, to) => { if (!from.test(html)) throw new Error(`index.html has changed: ${from} not found`); html = html.replace(from, to); };
  change(/connect-src [^;]*;/, "connect-src 'self';");
  change(/<meta charset="utf-8">/, '<meta charset="utf-8">\n  <meta name="robots" content="noindex">\n  <script src="js/preview-guard.js"></script>');
  change(/<title>[^<]*<\/title>/, '<title>Floor Plan Sketcher (test build)</title>');
  return html;
}

function write(out, preview = false) {
  const target = path.resolve(ROOT, out);
  if (fs.existsSync(target) && fs.readdirSync(target).length) {
    if (!fs.existsSync(path.join(target, '.built'))) throw new Error(`${target} is not empty and was not made by this script`);
    fs.rmSync(target, { recursive: true });
  }
  const { copy, lists, left } = plan();
  const put = (f, body) => { const to = path.join(target, f); fs.mkdirSync(path.dirname(to), { recursive: true }); if (body === undefined) fs.copyFileSync(path.join(ROOT, f), to); else fs.writeFileSync(to, body); };
  for (const f of copy) put(f);
  if (preview) {
    put('index.html', previewPage(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')));
    put('js/preview-guard.js', fs.readFileSync(path.join(__dirname, 'preview-guard.js')));
  }
  for (const [f, entries] of Object.entries(lists)) put(f, `${JSON.stringify(entries, null, 1)}\n`);
  put('.built', 'made by tools/build_dist.js\n');
  console.log(`${copy.length} files copied to ${target}; ${left.length} assets left out`);
}

module.exports = { plan, drawnByUs, previewPage };
if (require.main === module) {
  const args = process.argv.slice(2), folder = args.find((a) => !a.startsWith('--'));
  write(folder || '.dist/verified', args.includes('--preview'));
}
