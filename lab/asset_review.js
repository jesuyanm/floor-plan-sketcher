/* The asset review: every library item pictured by the app's own 3D view under the same neutral light, on contact
   sheets by category, with what can be measured about each.   Run:  node lab/asset_review.js [--only Bathroom]
   Writes lab/out/review/<category>-<n>.jpg, assets.csv and summary.md. Judging realism is for a person; the
   table marks what a machine can see. Restricted downloads are listed but not pictured.
   With --clean 1 nothing drawn from a model without verified rights is pictured either, so the sheets can be shared;
   they go to lab/out/review-shareable. */
const fs = require('fs'), path = require('path');
const serve = require('./serve.js'), browser = require('./browser.js');
const ROOT = path.join(__dirname, '..');
const opt = { only: '', clean: '' };
for (let i = 2; i < process.argv.length; i += 2) opt[process.argv[i].slice(2)] = process.argv[i + 1];
const OUT = path.join(__dirname, 'out', opt.clean ? 'review-shareable' : 'review');
const manifest = require(path.join(ROOT, 'assets', 'manifest.json')).assets;
const licence = new Map();
for (const a of manifest) if (a.kind === 'model') for (const f of a.files) {
  const found = /^models\/([^/]+)\/(.+)\.bin$/.exec(f);
  if (found) licence.set(`${found[1] === 'furniture' ? 'furn' : found[1]}-${found[2]}`, a.status);
}
const HOOK = 'window.__make = { solid: solidThumb, first: thumbnail3d };\n  const thumbnail = (entry) =>';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(), chrome = await browser('nvidia');
  try {
    const page = await (await chrome.newContext({ viewport: { width: 1200, height: 900 }, serviceWorkers: 'block' })).newPage(), problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.route(/^https:/, (route) => route.abort());
    await page.route(/\/js\/app\.js$/, async (route) => {
      const source = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
      await route.fulfill({ contentType: 'text/javascript', body: source.replace('const thumbnail = (entry) =>', HOOK) });
    });
    await page.addInitScript(() => localStorage.setItem('floorplan.reset', '2026-12-02'));
    await page.goto(server.url);
    await page.waitForFunction(() => window.__make);
    await page.exposeFunction('__save', (name, data) => fs.writeFileSync(path.join(OUT, name), Buffer.from(data.split(',')[1], 'base64')));
    const groups = await page.evaluate(() => {
      document.querySelectorAll('dialog[open]').forEach((d) => d.close());
      window.__make.first(window.Library.ITEMS[0]); // makes the little canvas the pictures are painted on
      document.querySelector('canvas.thumb3d').style.cssText = 'position:fixed;left:-3000px;top:0;width:360px;height:360px';
      return [...new Set(window.Library.ITEMS.map((i) => i.group))];
    });
    const rows = [];
    for (const group of groups.filter((g) => g !== 'Plan symbols' && (!opt.only || g === opt.only))) {
      const got = await page.evaluate(async ({ group, may }) => {
        const L = window.Library, items = L.ITEMS.filter((i) => i.group === group), out = [], ACROSS = 6, DOWN = 5, W = 300, H = 340;
        const inches = (m) => (m > 0 ? Math.round(m / 0.0254) : '-');
        let sheet = null, pen = null, at = 0, page = 0;
        const flush = async () => {
          if (sheet) await window.__save(`${group.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${++page}.jpg`, sheet.toDataURL('image/jpeg', 0.86));
          sheet = null;
        };
        for (const entry of items) {
          const row = { group, name: entry.name, style: entry.style || entry.type, flags: [] };
          let picture = null;
          try {
            const shown = entry.real && entry.real.model, set = entry.type === 'set';
            const parts = set ? L.build(entry, { x: 0, y: 0 }).map((p, i) => ({ id: `t${i}`, layer: 't', ...p, label: '' }))
              : [{ id: 't', layer: 't', ...L.make(entry, { x: 0, y: 0 }), lift: 0 }];
            for (const p of parts) if (p.model) await window.Models.ensure(p.model).catch(() => null);
            row.model = shown || parts[0].model || '';
            row.own = !row.model || !!window.Redrawn.own(parts[0]) || window.Plants.has(row.model);
            const from = performance.now();
            const mesh = window.Mesh3D.build(parts, { height: 2.4, usual: 0.1 });
            row.ms = Math.round(performance.now() - from);
            const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], stuff = new Set(), colours = new Set();
            for (const b of [mesh.solid, mesh.clear]) for (let i = 0; i < b.length; i += 10) {
              for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b[i + k]); hi[k] = Math.max(hi[k], b[i + k]); }
              stuff.add(Math.floor(b[i + 9] - 0.5));
              colours.add(`${Math.round(b[i + 6] * 63)},${Math.round(b[i + 7] * 63)},${Math.round(b[i + 8] * 63)}`);
            }
            row.triangles = Math.round((mesh.solid.length + mesh.clear.length) / 30);
            if (row.triangles) {
              row.size = [hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1]].map(inches);
              const el = parts[0];
              if (!set && !['door', 'window', 'opening', 'sliding', 'wall', 'curve', 'stairs', 'lift', 'floorover'].includes(el.type)) {
                const off = [hi[0] - lo[0] - el.w, hi[2] - lo[2] - el.h, el.tall > 0 ? hi[1] - lo[1] - el.tall : 0];
                if (Math.max(...off.map(Math.abs)) > 0.1) row.flags.push('size');
              }
            } else row.flags.push('no 3D');
            row.materials = stuff.size;
            row.colours = colours.size;
            if (row.triangles > 45000) row.flags.push('heavy');
            if (row.triangles && stuff.size === 1 && colours.size === 1) row.flags.push('one surface');
            if (!row.own && row.model) row.flags.push('downloaded model');
            picture = document.createElement('canvas');
            picture.width = picture.height = 290;
            const unshared = may && parts.some((p) => p.model && !window.Redrawn.own(p) && !window.Plants.has(p.model) && !may.includes(p.model));
            if (unshared) row.flags.unshift('picture withheld');
            if (!row.triangles || unshared || !window.__make.solid(parts, picture, 0)) picture = null;
          } catch (error) {
            row.flags.push(`error: ${error.message}`.slice(0, 80));
          }
          if (!sheet) {
            sheet = document.createElement('canvas');
            sheet.width = ACROSS * W;
            sheet.height = DOWN * H;
            pen = sheet.getContext('2d');
            pen.fillStyle = '#e9e7e3';
            pen.fillRect(0, 0, sheet.width, sheet.height);
            at = 0;
          }
          const x = (at % ACROSS) * W, y = Math.floor(at / ACROSS) * H;
          pen.fillStyle = '#f7f6f3';
          pen.fillRect(x + 3, y + 3, W - 6, H - 6);
          if (picture) pen.drawImage(picture, x + 5, y + 4);
          pen.fillStyle = '#222';
          pen.font = '13px sans-serif';
          pen.fillText(entry.name.slice(0, 44), x + 8, y + 307);
          pen.fillStyle = '#666';
          pen.fillText(`${row.size ? `${row.size.join(' x ')} in` : ''}  ${row.triangles || 0} tris`, x + 8, y + 323);
          if (row.flags.length) { pen.fillStyle = '#a2401c'; pen.fillText(row.flags.join(', ').slice(0, 44), x + 8, y + 337); }
          out.push(row);
          if (++at === ACROSS * DOWN) await flush();
        }
        await flush();
        return out;
      }, { group, may: opt.clean ? [...licence].filter(([, status]) => status === 'verified').map(([key]) => key) : null });
      rows.push(...got);
      console.log(group, got.length, got.filter((r) => r.flags.length).length);
    }
    for (const r of rows) r.licence = r.model && !r.own ? licence.get(r.model) || 'unrecorded' : 'ours';
    if (!opt.only) for (const m of require(path.join(ROOT, 'models', 'furniture', 'index.json'))) {
      rows.push({ group: 'Downloaded furniture models (listed only)', name: m.name, style: 'model', model: `furn-${m.id}`, own: false,
        size: [m.w, m.d, m.h].map((v) => Math.round(v / 0.0254)), triangles: m.triangles, flags: ['restricted'], licence: licence.get(`furn-${m.id}`) || 'unrecorded' });
    }
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    fs.writeFileSync(path.join(OUT, 'assets.csv'), ['category,name,drawing,model,licence,width_in,depth_in,height_in,triangles,build_ms,material_kinds,colours,flags',
      ...rows.map((r) => [r.group, r.name, r.style, r.model, r.licence, ...(r.size || ['', '', '']), r.triangles, r.ms, r.materials, r.colours, r.flags.join('; ')].map(cell).join(','))].join('\n') + '\n');
    const by = new Map();
    for (const r of rows) {
      const g = by.get(r.group) || by.set(r.group, { n: 0, size: 0, heavy: 0, none: 0, one: 0, down: 0 }).get(r.group);
      g.n++;
      g.size += r.flags.includes('size');
      g.heavy += r.flags.includes('heavy');
      g.none += r.flags.includes('no 3D');
      g.one += r.flags.includes('one surface');
      g.down += r.flags.includes('downloaded model') || r.flags.includes('restricted');
    }
    fs.writeFileSync(path.join(OUT, 'summary.md'), ['| Category | Items | Size to check | Over 45k triangles | No 3D | One surface | Downloaded model |', '|---|---|---|---|---|---|---|',
      ...[...by].map(([name, g]) => `| ${name} | ${g.n} | ${g.size} | ${g.heavy} | ${g.none} | ${g.one} | ${g.down} |`)].join('\n') + '\n');
    console.log('items', rows.length, 'problems', JSON.stringify([...new Set(problems)].slice(0, 5)));
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
