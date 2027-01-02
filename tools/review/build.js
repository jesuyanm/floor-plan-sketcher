/* The visual review reports: one master PDF with contents, and a dated copy for each milestone.

   node tools/review/build.js ["Milestone name"]

   Everything is read from review/src/<section>/section.json with its pictures beside it, and written to review/ in the
   main working folder. review/ is ignored by git: the reports are for the owner and are never published.

   section.json:
     { "title": "Interface", "order": 30, "intro": "one paragraph",
       "entries": [ { "title": "", "status": "working" | "limitation" | "proposed",
                      "note": "what it shows", "images": [ { "file": "a.jpg", "label": "Before" } ],
                      "list": ["..."], "text": "preformatted figures", "private": false } ] } */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const git = (...args) => execFileSync('git', args, { cwd: __dirname, encoding: 'utf8' }).trim();
// the main folder, whichever worktree this is run from
const ROOT = path.dirname(path.resolve(__dirname, git('rev-parse', '--git-common-dir')));
const REVIEW = path.join(ROOT, 'review'), SOURCE = path.join(REVIEW, 'src');

const playwright = () => {
  for (const from of [process.env.PLAYWRIGHT, 'playwright', path.join(process.env.APPDATA || '', 'Python/Python314/site-packages/playwright/driver/package')]) {
    if (from) try { return require(from); } catch { /* the next place */ }
  }
  throw new Error('Playwright was not found: set PLAYWRIGHT to its folder.');
};

const escape = (text) => String(text ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { working: 'Working', limitation: 'Known limitation', proposed: 'Proposed, not built' };

function sections() {
  if (!fs.existsSync(SOURCE)) return [];
  return fs.readdirSync(SOURCE).flatMap((name) => {
    const dir = path.join(SOURCE, name), file = path.join(dir, 'section.json');
    if (!fs.existsSync(file)) return [];
    return [{ ...JSON.parse(fs.readFileSync(file, 'utf8')), dir, id: name.replace(/[^\w-]/g, '-') }];
  }).sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
}

/* Where this version stands: its commit, whether it is what the website serves, and what was last released. */
function facts() {
  const head = git('rev-parse', '--short', 'HEAD');
  let live = 'unknown';
  try { live = git('rev-parse', '--short', 'origin/main'); } catch { /* no remote here */ }
  const dirty = git('status', '--porcelain', '--untracked-files=no') !== '';
  const releases = fs.readFileSync(path.join(__dirname, '../../RELEASES.md'), 'utf8');
  return {
    date: new Date().toLocaleDateString('en-CA'), // the day here, as YYYY-MM-DD
    commit: `${head}${dirty ? ' with uncommitted changes' : ''}`,
    status: head === live && !dirty ? 'Published: this is what the website serves' : `Not all published: the website serves ${live}`,
    version: (releases.match(/^## (.+?)(?: \(rollback|$)/m) || [])[1] || 'unnamed',
  };
}

function figure(section, image) {
  const file = path.join(section.dir, image.file);
  if (!fs.existsSync(file)) return `<figure class="missing">Picture missing: ${escape(image.file)}</figure>`;
  return `<figure><img src="${pathToFileURL(file).href}"><figcaption>${escape(image.label || '')}</figcaption></figure>`;
}

function entry(section, e) {
  const images = e.images || [];
  return `<article>
    <h3>${escape(e.title)}</h3>
    <p class="tags">${e.status ? `<span class="tag ${escape(e.status)}">${escape(STATUS[e.status] || e.status)}</span>` : ''}${e.private ? '<span class="tag private">Private: do not share</span>' : ''}</p>
    ${e.note ? `<p>${escape(e.note)}</p>` : ''}
    ${e.list ? `<ul>${e.list.map((t) => `<li>${escape(t)}</li>`).join('')}</ul>` : ''}
    ${e.text ? `<pre>${escape(e.text)}</pre>` : ''}
    ${images.length ? `<div class="shots n${Math.min(3, images.length)}">${images.map((i) => figure(section, i)).join('')}</div>` : ''}
  </article>`;
}

function page(all, about, title) {
  return `<!doctype html><meta charset="utf-8"><title>${escape(title)}</title><style>
  body { font: 10.5pt/1.45 system-ui, sans-serif; color: #23201c; margin: 0; }
  h1 { font-size: 26pt; margin: 0 0 4pt; } h2 { font-size: 17pt; border-bottom: 1.5pt solid #7a5c3e; padding-bottom: 4pt; }
  h3 { font-size: 12.5pt; margin: 0 0 2pt; } p { margin: 3pt 0 6pt; }
  section { break-before: page; } article { break-inside: avoid; margin: 0 0 16pt; }
  dl { display: grid; grid-template-columns: 110pt 1fr; gap: 3pt 10pt; } dt { color: #6b645b; } dd { margin: 0; }
  ol a { color: inherit; }
  .shots { display: grid; gap: 8pt; grid-template-columns: 1fr; } .shots.n2 { grid-template-columns: 1fr 1fr; } .shots.n3 { grid-template-columns: 1fr 1fr 1fr; }
  figure { margin: 0; } img { max-width: 100%; max-height: 190mm; border: 0.5pt solid #cfc8bd; display: block; }
  figcaption { font-size: 9pt; color: #6b645b; margin-top: 2pt; }
  pre { font: 8pt/1.3 Consolas, monospace; background: #f4f1ec; padding: 6pt; white-space: pre-wrap; }
  .tags { margin: 0 0 3pt; } .tag { font-size: 8.5pt; padding: 1pt 5pt; border-radius: 3pt; margin-right: 5pt; background: #e4eedd; }
  .tag.limitation { background: #f6e3c8; } .tag.proposed { background: #dfe6f2; } .tag.private { background: #f3d4d1; }
  .missing { color: #9b2d20; }
  </style>
  <h1>${escape(title)}</h1>
  <p>Floor Plan Sketcher. Every picture is the application's own output. For the owner; not for publication.</p>
  <dl><dt>Date</dt><dd>${about.date}</dd><dt>Latest release</dt><dd>${escape(about.version)}</dd><dt>Git commit</dt><dd>${escape(about.commit)}</dd>
  <dt>Publication</dt><dd>${escape(about.status)}</dd>
  <dt>Testing limits</dt><dd>Pictures are taken in desktop Chromium and WebKit with software graphics, at tablet and phone sizes. Nothing here has been checked on a real iPad, Apple Pencil, phone or Mac. A passing test does not mean a picture looks right.</dd></dl>
  <h2>Contents</h2><ol>${all.map((s) => `<li><a href="#${s.id}">${escape(s.title)}</a> (${(s.entries || []).length})</li>`).join('')}</ol>
  ${all.map((s) => `<section id="${s.id}"><h2>${escape(s.title)}</h2>${s.intro ? `<p>${escape(s.intro)}</p>` : ''}${(s.entries || []).map((e) => entry(s, e)).join('')}</section>`).join('')}`;
}

async function pdf(html, out) {
  const work = path.join(REVIEW, '.build.html');
  fs.writeFileSync(work, html);
  const browser = await playwright().chromium.launch();
  try {
    const tab = await browser.newPage();
    await tab.goto(pathToFileURL(work).href, { waitUntil: 'load' });
    await tab.pdf({ path: out, format: 'A4', printBackground: true, outline: true, tagged: true,
      margin: { top: '14mm', bottom: '16mm', left: '13mm', right: '13mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#888"><span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
  } finally {
    await browser.close();
    fs.rmSync(work, { force: true });
  }
}

/* The milestone copy is short: `pick` chooses the sections and entries that go in it; without one it is the master. */
async function build(milestone, pick) {
  const all = sections();
  if (!all.length) throw new Error(`Nothing to report: no section.json under ${SOURCE}`);
  const about = facts();
  fs.mkdirSync(path.join(REVIEW, 'milestones'), { recursive: true });
  const master = path.join(REVIEW, 'Visual review.pdf');
  await pdf(page(all, about, 'Visual review'), master);
  if (milestone) {
    const dated = path.join(REVIEW, 'milestones', `${about.date} ${milestone.replace(/[\\/:*?"<>|]/g, '')}.pdf`);
    if (pick) await pdf(page(pick(all), about, milestone), dated); else fs.copyFileSync(master, dated);
  }
  return { master, sections: all.length, missing: all.flatMap((s) => (s.entries || []).flatMap((e) => e.images || []).filter((i) => !fs.existsSync(path.join(s.dir, i.file))).map((i) => i.file)) };
}

module.exports = { build, REVIEW, SOURCE, playwright };
if (require.main === module) build(process.argv[2]).then((r) => console.log(`${r.master}: ${r.sections} sections${r.missing.length ? `, missing pictures: ${r.missing.join(', ')}` : ''}`)).catch((e) => { console.error(e.message); process.exit(1); });
