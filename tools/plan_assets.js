/* Which model files a saved plan needs, and which of them the distributable copy leaves out.
   Run:  node tools/plan_assets.js plan.json      (a saved plan, an exported one or a shared-plan reply)
   The plan is only read. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const Plants = require('../js/plants.js');
const manifest = require('../assets/manifest.json');

function floorsOf(saved) {
  let data = saved;
  while (typeof data === 'string' || (data && data.data && !data.floors && !data.layers)) data = typeof data === 'string' ? JSON.parse(data) : data.data;
  return data.floors || [data];
}

/* every model placed in the plan, by the rule mesh3d uses: pieces our own code draws never ask for a file */
const Redrawn = require('../js/redrawn.js');
function placed(floors) {
  const out = [];
  for (const f of floors) for (const el of f.elements || []) if (el.model) out.push({ id: el.model, drawn: !!Redrawn.own(el) || Plants.has(el.model) });
  return out;
}

const PACK = { furn: 'furniture', crowd: 'crowd', real: 'real', scopia: 'scopia', built: 'built' };
function report(saved) {
  const floors = floorsOf(saved), out = { floors: floors.length, lost: [], kept: 0, drawnByCode: 0, own: 0 };
  for (const { id, drawn } of placed(floors)) {
    const at = id.indexOf('-'), pack = PACK[id.slice(0, at)];
    if (drawn) { out.drawnByCode++; continue; }
    if (!pack) { out.own++; continue; } // a model the person imported themselves
    const entry = manifest.assets.find((a) => a.id === `${pack}/${id.slice(at + 1)}`);
    if (entry && entry.status === 'verified') { out.kept++; continue; }
    const before = out.lost.find((l) => l.id === id);
    if (before) { before.times++; continue; }
    const listed = JSON.parse(fs.readFileSync(path.join(ROOT, 'models', pack, 'index.json'), 'utf8')).find((e) => e.id === id.slice(at + 1));
    out.lost.push({ id, name: listed ? listed.name : '?', times: 1, status: entry ? entry.status : 'unlisted' });
  }
  return out;
}

module.exports = { report };
if (require.main === module) console.log(JSON.stringify(report(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))), null, 1));
