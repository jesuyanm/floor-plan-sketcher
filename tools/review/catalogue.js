/* The asset catalogue: one entry for each drawing family, photographed from the corner, the front and above, with its
   sizes, choices and ids. Judgments made by eye are read from judgments.json.

     node tools/review/catalogue.js [--group=Kitchen]      writes review/Asset catalogue.pdf */
const fs = require('fs'), path = require('path');
const { execSync } = require('child_process');
const S = require('./studio.js');

const only = (process.argv.find((a) => a.startsWith('--group=')) || '').slice(8);
const notes = JSON.parse(fs.readFileSync(path.join(__dirname, 'judgments.json'), 'utf8'));
const judged = notes.styles;
const WORD = { good: 'Looks right (appearance only)', refine: 'Needs refinement', weak: 'Weak: redraw', replace: 'Downloaded: to replace', unreviewed: 'Not yet judged by eye' };
// what a house is furnished with first; anything not listed follows in the library's order
const FIRST = ['Base cabinets', 'Wall cabinets', 'Corner cabinets', 'Pantry and tall', 'Islands and counters', 'Sinks and taps', 'Ranges and cooktops', 'Ovens and microwaves', 'Fridges and dishwashers', 'Range hoods', 'Backsplashes and shelves', 'Living', 'Dining', 'Bedroom', 'Seats and built-ins', 'Mudroom and entry', 'Laundry and utility', 'Bathroom', 'Office', 'Lighting'];
const inches = (m) => `${Math.round(m / 0.0254)}″`;

(async () => {
  const studio = await S.open(S.repo);
  const families = await studio.page.evaluate((only) => {
    const seen = new Map();
    window.Library.ITEMS.forEach((e, i) => {
      if (e.type === 'set' || !window.Library.listed(e) || (only && e.group !== only)) return;
      const key = window.__studio.downloaded(e) ? `model ${e.model || (e.real && e.real.model) || e.name}` : `${e.type} ${e.style || ''}`;
      if (!seen.has(key)) seen.set(key, { key, style: e.style || e.type, group: e.group, first: i, members: [] });
      seen.get(key).members.push({ name: e.title || e.name, w: e.w, h: e.h, tall: e.tall, lift: e.lift });
    });
    return [...seen.values()];
  }, only);
  console.log(`${families.length} families`);

  // each family's pictures are kept as they are taken, so a stopped run carries on; --fresh takes them all again
  const cache = path.join(S.repo, 'review/cache');
  if (process.argv.includes('--fresh')) fs.rmSync(cache, { recursive: true, force: true });
  fs.mkdirSync(cache, { recursive: true });
  const kept = (f) => path.join(cache, `${f.key.replace(/[^a-z0-9]+/gi, '_')}.json`);
  let taken = 0;
  const began = Date.now();
  for (const [n, f] of families.entries()) {
    if (fs.existsSync(kept(f))) { Object.assign(f, JSON.parse(fs.readFileSync(kept(f), 'utf8'))); continue; }
    const got = await studio.page.evaluate(([i, views]) => {
      const entry = window.Library.ITEMS[i], s = window.__studio;
      if (s.downloaded(entry)) return { downloaded: true, picture: s.picture(entry) };
      try {
        const part = s.part(entry);
        return { shots: Object.entries(views).map(([name, view]) => [name, s.shot([part], view, 2.4)]), facts: s.facts(entry) };
      } catch (e) { return { failed: e.message }; }
    }, [f.first, S.VIEWS]);
    Object.assign(f, got);
    fs.writeFileSync(kept(f), JSON.stringify(got));
    if (++taken % 25 === 0) console.log(`${n + 1} of ${families.length}, ${Math.round((Date.now() - began) / taken)} ms each`);
  }
  await studio.close();

  const blank = [];
  const rank = (g) => (FIRST.indexOf(g) + 1 || 99);
  const groups = [...new Set(families.map((f) => f.group))].sort((a, b) => rank(a) - rank(b));
  const card = (f) => {
    const judgment = judged[f.key] || judged[f.style] || {}, status = f.downloaded ? 'replace' : judgment.status || 'unreviewed';
    let shots = '';
    if (f.downloaded) {
      const file = f.picture && path.join(S.repo, f.picture);
      if (file && fs.existsSync(file)) shots = `<figure><img src="data:image/webp;base64,${fs.readFileSync(file).toString('base64')}"><figcaption>Library picture of the downloaded model</figcaption></figure><figure></figure><figure></figure>`;
    } else if (f.shots) {
      if (f.shots.every(([, shot]) => !shot || shot.ink < 0.004)) blank.push(f.members[0].name);
      shots = f.shots.map(([name, shot]) => `<figure>${shot ? `<img src="${shot.url}">` : ''}<figcaption>${name === 'corner' ? 'Three-quarter' : name === 'front' ? 'Front' : 'Above'}</figcaption></figure>`).join('');
    }
    const m = f.members[0];
    const choices = f.facts ? [f.facts.handles && 'handles', f.facts.shelves && 'shelf spacing', f.facts.glass && 'glass kind', f.facts.plate && 'ceiling plate'].filter(Boolean).join(', ') : '';
    const sizes = [...new Set(f.members.map((x) => `${inches(x.w)} × ${inches(x.h)}${x.tall ? ` × ${inches(x.tall)} high` : ''}`))];
    return `<div class="card"><h3>${S.escape(m.name)}</h3><div class="meta">${WORD[status]}${judgment.note ? `: ${S.escape(judgment.note)}` : ''}. ID <code>${S.escape(f.downloaded ? f.key.slice(6) : f.style)}</code>. ${f.members.length > 1 ? `${f.members.length} presets. ` : ''}Width × depth: ${sizes.slice(0, 6).join('; ')}${sizes.length > 6 ? '; …' : ''}.${choices ? ` Own choices: ${choices}.` : ''}${f.failed ? ` <b>Failed to draw: ${S.escape(f.failed)}</b>` : ''}</div>
      <div class="shots">${shots}</div>${f.members.length > 1 ? `<div class="meta">${S.escape(f.members.slice(1, 12).map((x) => x.name).join(' · '))}${f.members.length > 12 ? ' …' : ''}</div>` : ''}</div>`;
  };
  const tile = (f) => {
    const file = f.picture && path.join(S.repo, f.picture);
    return `<figure>${file && fs.existsSync(file) ? `<img src="data:image/webp;base64,${fs.readFileSync(file).toString('base64')}">` : ''}<figcaption>${S.escape(f.members[0].name)}</figcaption></figure>`;
  };
  const sections = groups.map((g) => {
    const ours = families.filter((f) => f.group === g && !f.downloaded), theirs = families.filter((f) => f.group === g && f.downloaded);
    return `<section><h2>${S.escape(g)}</h2>${ours.map(card).join('')}${theirs.length ? `<h3>Downloaded models still to replace (${theirs.length})</h3><div class="grid">${theirs.map(tile).join('')}</div>` : ''}</section>`;
  }).join('');
  const list = (title, items) => `<h2>${title}</h2><ul>${items.map((x) => `<li>${S.escape(x)}</li>`).join('')}</ul>`;
  const marked = (status) => families.filter((f) => !f.downloaded && (judged[f.key] || judged[f.style] || {}).status === status).map((f) => `${f.members[0].name}: ${(judged[f.key] || judged[f.style]).note}.`);
  const summary = `<section><p class="meta">Judged ${S.escape(notes.judged)}.</p>${list('Missing', notes.missing)}${list('Weak: to redraw', marked('weak'))}${list('Needs refinement', marked('refine'))}${list('Unnecessary duplicates', notes.duplicates)}${list('Proposed next', notes.proposals)}</section>`;
  const count = (test) => families.filter(test).length;
  const commit = execSync('git rev-parse --short HEAD', { cwd: S.repo }).toString().trim();
  const html = `<!doctype html><meta charset="utf-8"><title>Floor Plan Sketcher: asset catalogue</title><style>${S.CSS}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}.grid figure{margin:0;break-inside:avoid}.grid img{width:100%;display:block;border:1px solid #e4e1da}</style>
    <h1>Asset catalogue</h1><p class="meta">Floor Plan Sketcher, commit ${commit}, ${new Date().toISOString().slice(0, 10)}. Pictures are drawn by the app's live 3D engine, not the photo renderer.</p>
    <p>${families.length} families. ${count((f) => f.downloaded)} are downloaded models still to replace. Sizes are the library's plan sizes; door swings and clearances are not recorded yet.</p>
    <table><tr><th>Section</th><th>Families</th><th>Downloaded</th></tr>${groups.map((g) => `<tr><td>${S.escape(g)}</td><td>${count((f) => f.group === g)}</td><td>${count((f) => f.group === g && f.downloaded)}</td></tr>`).join('')}</table>${summary}${sections}`;
  const out = path.join(S.repo, 'review', only ? `Asset catalogue - ${only}.pdf` : 'Asset catalogue.pdf');
  await S.pdf(html, out);
  fs.writeFileSync(out.replace(/\.pdf$/, '.json'), JSON.stringify({ families: families.length, downloaded: count((f) => f.downloaded), blank, failed: families.filter((f) => f.failed).map((f) => f.members[0].name), errors: studio.errors }, null, 1));
  console.log({ out, blank: blank.length, failed: count((f) => f.failed), errors: studio.errors.length });
})();
