/* A short report for one milestone: what changed, what is better and what still needs attention, with pictures drawn
   by the app. The full catalogue (catalogue.js) is the reference and is not rebuilt each time.

   node tools/review/milestone.js <spec.js>

   The spec is a module kept with the reports (review/src/milestones/, never published) that exports:
     { title, changed: [], improved: [], attention: [],
       families: [{ name, note, shots: [{ label, name, more, view }] }],   name: a library item; view.zoom for close-ups
       rooms:    [{ label, parts: [{ name, x, y, more } or a plain element], views: [] }],
       screens:  [{ label, file }]                                         screenshots of the app, saved beside the spec
       renders:  [{ label, file }] }                                        photo renders already saved, beside the spec */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const S = require('./studio.js');

const git = (...args) => execFileSync('git', args, { cwd: S.repo, encoding: 'utf8' }).trim();
const ROOT = path.dirname(path.resolve(S.repo, git('rev-parse', '--git-common-dir')));

(async () => {
  const file = path.resolve(process.argv[2]), spec = require(file), studio = await S.open(S.repo);
  const picture = async (parts, view) => {
    const got = await studio.page.evaluate(([list, angle]) => {
      const made = list.map((p, i) => (p.name ? { ...window.__studio.part(window.Library.find(p.name), p.more), id: `p${i}`, ...(p.x === undefined ? {} : { c: { x: p.x, y: p.y } }), ...(p.more && p.more.lift ? { lift: p.more.lift } : p.x === undefined ? {} : { lift: window.Library.find(p.name).lift || 0 }) } : { id: `p${i}`, layer: 't', ...p }));
      return window.__studio.shot(made, angle, 2.74);
    }, [parts, view]);
    if (!got) throw new Error(`nothing was drawn for ${parts.map((p) => p.name || p.type).join(', ')}`);
    return got.url;
  };
  const figure = (src, label) => `<figure><img src="${src}"><figcaption>${S.escape(label)}</figcaption></figure>`;
  const list = (title, items) => (items && items.length ? `<h2>${title}</h2><ul>${items.map((x) => `<li>${S.escape(x)}</li>`).join('')}</ul>` : '');
  let families = '';
  for (const f of spec.families || []) {
    let shots = '';
    for (const s of f.shots) shots += figure(await picture([{ name: s.name, more: s.more }], s.view || S.VIEWS.corner), s.label);
    families += `<div class="card"><h3>${S.escape(f.name)}</h3><div class="meta">${S.escape(f.note || '')}</div><div class="grid">${shots}</div></div>`;
  }
  let rooms = '';
  for (const r of spec.rooms || []) {
    let shots = '';
    for (const view of r.views) shots += figure(await picture(r.parts, view), r.label);
    rooms += `<div class="wide">${shots}</div>`;
  }
  const renders = (spec.renders || []).map((r) => figure(`data:image/png;base64,${fs.readFileSync(path.resolve(path.dirname(file), r.file)).toString('base64')}`, r.label)).join('');
  const saved = (list) => (list || []).map((r) => figure(`data:image/png;base64,${fs.readFileSync(path.resolve(path.dirname(file), r.file)).toString('base64')}`, r.label)).join('');
  const screens = saved(spec.screens); // screenshots of the app itself
  await studio.close();
  const date = new Date().toISOString().slice(0, 10);
  const html = `<!doctype html><meta charset="utf-8"><title>${S.escape(spec.title)}</title><style>${S.CSS}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}figure{margin:0 0 8px;break-inside:avoid}figure img{width:100%;display:block;border:1px solid #e4e1da}.wide{display:grid;grid-template-columns:1fr 1fr;gap:6px}</style>
    <h1>${S.escape(spec.title)}</h1><p class="meta">Floor Plan Sketcher, commit ${git('rev-parse', '--short', 'HEAD')}, ${date}. ${S.escape(spec.status || '')} Pictures are drawn by the app's live 3D engine unless marked as a photo render.</p>
    ${list('What changed', spec.changed)}${list('What is better', spec.improved)}${list('Still needs attention', spec.attention)}
    ${screens ? `<section><h2>In the app</h2><div class="wide">${screens}</div></section>` : ''}${rooms ? `<section><h2>Furnished room</h2>${rooms}</section>` : ''}${renders ? `<section><h2>Photo renders</h2>${renders}</section>` : ''}${families ? `<section><h2>Configurations and details</h2>${families}</section>` : ''}`;
  const out = path.join(ROOT, 'review', 'milestones', `${date} ${spec.title}.pdf`);
  await S.pdf(html, out);
  console.log({ out, errors: studio.errors });
})();
