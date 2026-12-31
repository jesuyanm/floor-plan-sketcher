/* How long the calculations take, without a browser. `node tools/perf/bench.js` prints; `--save` records the figures
   in baseline.json; `--check` compares with them. PERF_ROOT measures another checkout.
   A figure 15% over is flagged to be looked into, 35% over fails. Both are judged after allowing for how fast the
   machine is running just now, timed with a fixed piece of work, so a busy laptop does not cry wolf. */
const fs = require('fs'), path = require('path'), os = require('os');
const { SCENES, root } = require('./scenes.js');
const from = (name) => require(path.join(root, 'js', name));
const Rules = from('rules.js'), Advice = from('advice.js'), Design = from('design.js'), Analysis = from('analysis.js');

const facts = { fuel: 'yes', garage: 'no', suite: 'no' };
const time = (fn, runs = 9) => { // the best of a few runs, each on a fresh copy: interruptions only ever add time
  const got = [];
  for (let i = 0; i < runs; i++) got.push(fn());
  return Math.round(Math.min(...got));
};
const once = (make, work) => () => { const x = make(); const t = performance.now(); work(x); return performance.now() - t; };

// the same work every time, of the same sort as the app's: objects, maps and arithmetic
const yardstick = () => time(() => {
  const t = performance.now(), seen = new Map();
  for (let i = 0; i < 300000; i++) { const p = { x: (i * 7) % 113, y: (i * 13) % 127 }; seen.set(`${p.x},${p.y}`, Math.hypot(p.x, p.y)); }
  return performance.now() - t;
}, 7);
const before = yardstick();
const out = {};
for (const [name, make] of Object.entries(SCENES)) {
  const design = Advice.clean({ facts });
  const ready = () => { const floors = make(); return { floors, found: Rules.evaluate(floors, design) }; };
  out[name] = {
    pieces: make().reduce((n, f) => n + f.elements.length, 0),
    'survey every floor, ms': time(once(make, (f) => f.forEach((_, i) => Design.survey(f, i)))),
    'check the house, ms': time(once(make, (f) => Rules.evaluate(f, design))),
    'design the house, ms': time(once(ready, ({ floors, found }) => Advice.propose(floors, found, design))),
    'compare three levels, ms': time(once(make, (f) => Advice.compare(f, design)), 5),
    'check again after one move, ms': time(once(() => { const f = make(); Rules.evaluate(f, design); const g = f.slice(), el = g[0].elements.slice(); el[el.length - 1] = { ...el[el.length - 1], c: { x: 1, y: 1 } }; g[0] = { ...g[0], elements: el }; return g; }, (f) => Rules.evaluate(f, design))),
  };
}

const file = path.join(__dirname, 'baseline.json');
const speed = Math.round((before + yardstick()) / 2);
console.table(out);
console.log(`Yardstick: ${speed} ms.`);
if (process.argv.includes('--save')) fs.writeFileSync(file, `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), machine: `${os.cpus()[0].model.trim()}, ${Math.round(os.totalmem() / 2 ** 30)} GB, Node ${process.version}`, yardstick: speed, scenes: out }, null, 2)}\n`);
if (process.argv.includes('--check')) {
  const was = JSON.parse(fs.readFileSync(file, 'utf8'));
  const scale = was.yardstick ? speed / was.yardstick : 1;
  const flagged = [], failed = [];
  for (const [s, rows] of Object.entries(out)) {
    for (const [k, v] of Object.entries(rows)) {
      if (k === 'pieces' || !was.scenes[s]) continue;
      const expected = was.scenes[s][k] * scale, over = v - expected;
      const line = `${s}: ${k} ${was.scenes[s][k]} → ${v} (${Math.round(expected)} expected on this machine now)`;
      // a few milliseconds either way is noise whatever the percentage
      if (over > expected * 0.35 && over > 15) failed.push(line);
      else if (over > expected * 0.15 && over > 8) flagged.push(line);
    }
  }
  if (flagged.length) console.warn(`Look into these:\n${flagged.join('\n')}`);
  if (failed.length) { console.error(`Slower than recorded:\n${failed.join('\n')}`); process.exit(1); }
  if (!flagged.length) console.log('No slowdown.');
}
