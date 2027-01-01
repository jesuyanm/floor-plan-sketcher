/* Facts about the material library for the audit (lab/MATERIAL_AUDIT.md). Run: node lab/material_audit.js */
const fs = require('fs'), path = require('path');
const Lib = require('../js/matlib.js'), Sets = require('../js/matsets.js');
const root = path.join(__dirname, '..');
const count = (rows, key) => rows.reduce((m, r) => m.set(key(r), (m.get(key(r)) || 0) + 1), new Map());
const by = count(Lib.list, (e) => e.category);
console.log('entries', Lib.list.length, 'picture sets', Object.keys(Sets).length);
for (const [category, n] of by) {
  const rows = Lib.list.filter((e) => e.category === category), sets = new Set(rows.map((e) => e.texture).filter(Boolean));
  console.log(`${category}: ${n} entries, ${sets.size} pictures, ${rows.filter((e) => !e.texture).length} plain`);
}
const look = count(Lib.list, (e) => `${e.texture}|${e.colour}|${e.rough}|${e.metal}`);
console.log('same picture, colour, roughness:', [...look].filter(([, n]) => n > 1).map(([k, n]) => `${k} x${n}: ${Lib.list.filter((e) => `${e.texture}|${e.colour}|${e.rough}|${e.metal}` === k).map((e) => e.id).join(' ')}`));
const dir = path.join(root, 'assets', 'pbr');
const used = new Set([...Lib.list.map((e) => e.texture), 'floor_planks', 'floor_herringbone', 'veneer', 'quartz', 'oakfloor', 'wood', 'marble', 'fabric', 'plaster', 'grass', 'concrete', 'siding', 'roof']);
console.log('picture folders nothing uses:', fs.readdirSync(dir).filter((d) => !used.has(d)));
console.log('tile sizes (m):', Object.entries(Sets).map(([n, s]) => [n, s.tile]).sort((a, b) => a[1] - b[1]).map(([n, t]) => `${n} ${t}`).join('; '));
const bytes = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, f) => s + (f.isDirectory() ? bytes(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size), 0);
console.log('assets/pbr MB', (bytes(dir) / 2 ** 20).toFixed(1), 'thumbnails:', fs.existsSync(path.join(root, 'assets', 'mat-thumbs')));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'manifest.json'), 'utf8'));
console.log('pbr by status', [...count(manifest.assets.filter((a) => /pbr/.test(a.id)), (a) => a.status)]);
