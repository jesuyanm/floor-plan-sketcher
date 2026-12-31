/* How long the calculations take, without a browser. `node tools/perf/bench.js` prints; `--save` records the figures
   in baseline.json; `--check` fails if any is far slower than recorded. PERF_ROOT measures another checkout. */
const fs = require('fs'), path = require('path'), os = require('os');
const { SCENES, root } = require('./scenes.js');
const from = (name) => require(path.join(root, 'js', name));
const Rules = from('rules.js'), Advice = from('advice.js'), Design = from('design.js'), Analysis = from('analysis.js');

const facts = { fuel: 'yes', garage: 'no', suite: 'no' };
const time = (fn, runs = 3) => { // the middle of a few runs, each on a fresh copy so nothing is remembered
  const got = [];
  for (let i = 0; i < runs; i++) got.push(fn());
  return Math.round(got.sort((a, b) => a - b)[Math.floor(got.length / 2)]);
};
const once = (make, work) => () => { const x = make(); const t = performance.now(); work(x); return performance.now() - t; };

const out = {};
for (const [name, make] of Object.entries(SCENES)) {
  const design = Advice.clean({ facts });
  const ready = () => { const floors = make(); return { floors, found: Rules.evaluate(floors, design) }; };
  out[name] = {
    pieces: make().reduce((n, f) => n + f.elements.length, 0),
    'survey every floor, ms': time(once(make, (f) => f.forEach((_, i) => Design.survey(f, i)))),
    'check the house, ms': time(once(make, (f) => Rules.evaluate(f, design))),
    'design the house, ms': time(once(ready, ({ floors, found }) => Advice.propose(floors, found, design))),
    'compare three levels, ms': time(once(make, (f) => Advice.compare(f, design)), 1),
    'check again after one move, ms': time(once(() => { const f = make(); Rules.evaluate(f, design); const g = f.slice(), el = g[0].elements.slice(); el[el.length - 1] = { ...el[el.length - 1], c: { x: 1, y: 1 } }; g[0] = { ...g[0], elements: el }; return g; }, (f) => Rules.evaluate(f, design))),
  };
}

const file = path.join(__dirname, 'baseline.json');
console.table(out);
if (process.argv.includes('--save')) fs.writeFileSync(file, `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), machine: `${os.cpus()[0].model.trim()}, ${Math.round(os.totalmem() / 2 ** 30)} GB, Node ${process.version}`, scenes: out }, null, 2)}\n`);
if (process.argv.includes('--check')) {
  const was = JSON.parse(fs.readFileSync(file, 'utf8')).scenes;
  // timings wander by half on a busy laptop: only twice as slow, and by more than a tenth of a second, fails
  const slow = Object.entries(out).flatMap(([s, rows]) => Object.entries(rows).filter(([k, v]) => k !== 'pieces' && was[s] && v > was[s][k] * 2 && v - was[s][k] > 100).map(([k, v]) => `${s}: ${k} ${was[s][k]} → ${v}`));
  if (slow.length) { console.error(`Slower than recorded:\n${slow.join('\n')}`); process.exit(1); }
}
