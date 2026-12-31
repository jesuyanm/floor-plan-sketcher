/* One whole look at a plan: checks, then suggestions, a floor at a time. The background worker runs it straight
   through; where there is no worker the page runs the same steps with pauses between them. A job is plain data. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const Rules = need('./rules.js', 'Rules');
  const Analysis = need('./analysis.js', 'Analysis');
  const Advice = need('./advice.js', 'Advice');
  const Units = need('./units.js', 'Units');

  /* The options the modules take, from what the job says in data. */
  function options(job) {
    const { units, precision, names = {}, rest } = job;
    return { ...rest,
      len: (m) => (m > 0 ? Units.formatLength(m, units, precision) : '0'),
      area: (m2) => Units.formatArea(m2, units),
      describe: (el) => names[el.id] || { name: el.item || el.type, group: '' } };
  }

  /* Yields { text, part } between pieces of work; returns { findings, list, withheld }. */
  function* steps(job) {
    const { floors, design, scope } = job, opts = options(job);
    // the other two long jobs: they answer in one piece
    if (job.type === 'apply') return Advice.apply(floors, job.proposals, design, { ...job.how, evaluate: opts });
    if (job.type === 'compare') return Advice.compare(floors, design, opts);
    const nameOf = (id) => (floors.find((f) => f.id === id) || {}).name;
    const work = Rules.steps(floors, design, opts);
    let step = work.next(), n = 0;
    while (!step.done) {
      yield { text: `Checked ${nameOf(step.value)}…`, part: (n += 1) / (floors.length + 1) };
      step = work.next();
    }
    const findings = Advice.within(step.value, scope, Analysis.build(floors, { usual: opts.usual }));
    // each floor's suggestions, gathered
    const ids = floors.map((f) => f.id).filter((id) => !opts.floors || opts.floors.includes(id)), gathered = new Map();
    let withheld = 0;
    for (let i = 0; i < ids.length; i++) {
      yield { text: `Designing ${nameOf(ids[i])}…`, part: i / ids.length };
      const got = Advice.propose(floors, step.value, design, { ...opts, floors: [ids[i]] });
      for (const p of got.list) if (!gathered.has(p.key)) gathered.set(p.key, p);
      withheld = Math.max(withheld, got.withheld);
    }
    return { findings, list: [...gathered.values()], withheld };
  }

  function run(job, progress = () => {}) {
    const work = steps(job);
    let step = work.next();
    while (!step.done) { progress(step.value); step = work.next(); }
    return step.value;
  }

  const Pipeline = { options, steps, run };
  if (typeof module !== 'undefined' && module.exports) module.exports = Pipeline;
  else root.Pipeline = Pipeline;
})(this);
