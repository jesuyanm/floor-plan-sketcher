/* Runs a rule pack over the building and says what kind of statement each result is. Only a verified rule can
   find a violation or a pass; missing information is never a pass; there is no overall score. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const L = need('./library.js', 'Library');
  const Checks = need('./checks.js', 'Checks');
  const Efficiency = need('./efficiency.js', 'Efficiency');
  const Analysis = need('./analysis.js', 'Analysis');
  const Pack = need('./rules-ab.js', 'RulesAB');
  const Codecheck = need('./codecheck.js', 'Codecheck');
  const Design = need('./design.js', 'Design');

  const RESULTS = { violation: 'Does not meet the code, as drawn', possible: 'Possible code issue (not verified)', recommendation: 'Design recommendation', professional: 'Needs professional review', conflict: 'Physical placement conflict',
    missing: 'Missing information', passed: 'Nothing found by a verified check', meets: 'Meets our own check (not verified code)', 'not-applicable': 'Not applicable', 'not-assessed': 'Not yet assessed' };
  const CATEGORIES = { verified: 'Verified requirement', unverified: 'Unverified code guidance', design: 'Design recommendation', preference: 'Personal preference', professional: 'Professional review' };
  const FACTS = { fuel: 'whether the house has fuel-burning equipment', garage: 'whether there is an attached garage' };
  const CATEGORY = { verified: 'verified', unverified: 'unverified', guideline: 'design', professional: 'professional' };
  const FAULT = { verified: 'violation', unverified: 'possible', guideline: 'recommendation', professional: 'professional' };
  const HOUSE = ['smoke-wiring', 'garage-separation', 'suite-separation', 'limiting-distance', 'foundation', 'energy-windows', 'energy-insulation', 'ventilation-fan'];
  const DEVICE = /^(outlet|outlet2|gfci|outlet240|switch|switch3|dimmer|smoke|codetector|datajack|tvjack)$/;

  const byId = new Map(Pack.RULES.map((r) => [r.id, r]));
  // a permit from before a rule's edition came in is judged by an older one, which is not held here
  const early = (rule, design) => !!(rule.effective && design.permitDate && design.permitDate < rule.effective);

  // a rule read in Alberta's code proves nothing for a house built somewhere else
  const standing = (rule, design) => (design.jurisdiction === 'other' && rule.status === 'verified' ? 'unverified' : rule.status);
  const stated = (result, rule, design) => (result === 'violation' && standing(rule, design) !== 'verified' ? 'possible' : result);

  const describe = (el) => ({ name: el.item || M.TYPE_NAMES[el.type] || el.type, group: (L.match(el) || {}).group || '' });
  const metres = (m) => `${m.toFixed(2)} m`;

  /* What tells one finding from another: not its words, which carry measurements that change. */
  const keyOf = (f) => `${f.rule}|${f.floor}|${f.ids.length ? [...f.ids].sort().join('+') : `${f.room || ''}@${Math.round(f.at.x * 2)},${Math.round(f.at.y * 2)}`}`;

  function duplicates(floor) {
    const devices = floor.elements.filter((e) => e.c && DEVICE.test(e.style || ''));
    return devices.flatMap((e, i) => {
      const first = devices.slice(0, i).find((o) => o.style === e.style && G.dist(o.c, e.c) <= 0.05 && Math.abs((o.lift || 0) - (e.lift || 0)) < 0.05);
      return first ? [{ rule: 'duplicate-device', text: `two ${describe(e).name.toLowerCase()} pieces are drawn in the same place.`, at: e.c, level: 'tip', ids: [e.id, first.id] }] : [];
    });
  }

  // the plan marks these too, but here the fuller check speaks for them
  const COVERED = ['stair-geometry', 'platform-guard'];

  /* Everything found on one floor, and for each rule with nothing found, why that is. */
  function onFloor(floors, floor, model, design, { describe: name = describe, len = metres } = {}) {
    const ground = Math.max(0, floors.findIndex((f) => f.id === Codecheck.GROUND));
    const found = [...Checks.warnings(floor.elements, {
      usual: model.usual, describe: name, len, below: floor.below, climb: floor.climb, drop: floor.drop, electric: true, facts: design.facts,
    }).filter((w) => !COVERED.includes(w.rule)), ...Codecheck.onFloor(floors, floor, model, design.facts, ground), ...duplicates(floor), ...Design.audit(floors, floor.index, model.usual)];
    const out = [], hit = new Set();
    for (const w of found) {
      const rule = byId.get(w.rule);
      if (!rule) continue;
      hit.add(rule.id);
      const room = w.room || (Analysis.roomAt(floor.rooms, w.at) || {}).id || null;
      const result = w.level === 'info' ? 'missing' : early(rule, design) ? 'professional' : w.as ? stated(w.as, rule, design) : w.level === 'tip' && rule.status !== 'guideline' ? 'recommendation' : FAULT[standing(rule, design)];
      const finding = { rule: rule.id, module: rule.module, category: result === 'recommendation' ? 'design' : CATEGORY[standing(rule, design)], result,
        text: w.text, at: w.at, floor: floor.id, room, ids: w.ids || [], ...(w.fix ? { fix: w.fix } : {}) };
      finding.key = keyOf(finding);
      out.push(finding);
    }
    for (const rule of Pack.RULES) {
      if (hit.has(rule.id) || HOUSE.includes(rule.id)) continue;
      const lacking = rule.inputs.filter((k) => design.facts[k] === 'unknown');
      let result, text;
      if (!rule.has(floor)) { result = 'not-applicable'; text = `${rule.title}: nothing of this kind is drawn on this floor.`; }
      else if (rule.partial) { result = 'not-assessed'; text = `${rule.title}: ${rule.partial}`; }
      else if (lacking.length) { result = 'missing'; text = `${rule.title}: say ${lacking.map((k) => FACTS[k]).join(' and ')}.`; }
      else if (early(rule, design)) { result = 'professional'; text = `${rule.title}: the permit date is before this edition.`; }
      else { result = standing(rule, design) === 'verified' ? 'passed' : 'meets';
        text = `${rule.title}: nothing found.${rule.caveat ? ` ${rule.caveat}` : ''}${result === 'passed' && rule.coverage === 'part' ? ' Only part of the requirement is checked.' : ''}`; }
      out.push({ rule: rule.id, module: rule.module, category: CATEGORY[standing(rule, design)], result, text, at: null, floor: floor.id, room: null, ids: [], key: `${rule.id}|${floor.id}|` });
    }
    return out;
  }

  /* Preferences about the whole building. */
  function wishes(floors, preset, usual, len) {
    return Efficiency.analyze(floors, { preset: preset || Efficiency.PRESETS.starter, usual, len }).wishes.filter((w) => w.state !== 'met')
      .map((w) => ({ rule: 'preference', module: 'space', category: 'preference', result: w.state === 'unknown' ? 'missing' : 'recommendation',
        text: `${w.label}: ${w.detail}`, at: null, floor: null, room: null, ids: [], key: `preference|${w.label}` }));
  }

  /* One floor at a time, so a screen can draw between them. The last value returned is the whole list. */
  function* steps(floors, design, opts = {}) {
    const model = Analysis.build(floors, { usual: opts.usual });
    const out = [];
    for (const floor of model.floors) {
      out.push(...onFloor(floors, floor, model, design, opts));
      yield floor.id;
    }
    out.push(...wishes(floors, opts.preset, model.usual, opts.len || metres));
    // said once for the whole house
    for (const w of Codecheck.building(model, design.facts, design.zone || (design.jurisdiction === 'edmonton' || !design.jurisdiction ? '7A' : ''))) {
      const rule = byId.get(w.rule), result = early(rule, design) ? 'professional' : stated(w.as, rule, design);
      out.push({ rule: w.rule, module: rule.module, category: CATEGORY[standing(rule, design)], result, text: w.text, at: null, floor: null, room: null, ids: [], key: `${w.rule}|house` });
    }
    for (const [module, text] of Pack.NOT_ASSESSED) out.push({ rule: 'not-assessed', module, category: 'professional', result: 'not-assessed', text, at: null, floor: null, room: null, ids: [], key: `not-assessed|${text}` });
    return out;
  }

  function evaluate(floors, design, opts) {
    const run = steps(floors, design, opts);
    let step = run.next();
    while (!step.done) step = run.next();
    return step.value;
  }

  /* The findings arranged for printing: verified, unverified, unknown and unchecked are never mixed. */
  function report(findings, floorName = () => '') {
    const rows = (result) => {
      const same = new Map();
      for (const f of findings.filter((x) => x.result === result)) {
        const rule = byId.get(f.rule), where = f.floor ? floorName(f.floor) : 'Whole house';
        const key = `${where}|${f.text}`, row = same.get(key);
        if (row) row.places += 1;
        else same.set(key, { where, text: f.text, article: rule && rule.status === 'verified' ? rule.article : '', places: 1 });
      }
      return [...same.values()];
    };
    const sections = [['violation', 'Does not meet a verified requirement, as drawn'], ['conflict', 'Physical placement conflicts'], ['possible', 'Possible issues from unverified guidance'],
      ['missing', 'Missing information'], ['professional', 'Needs a person to check'], ['recommendation', 'Design recommendations (not code)']]
      .map(([result, title]) => ({ result, title, rows: rows(result) }));
    // a verified rule is listed as clean only when it found nothing anywhere and applied somewhere
    const clean = Pack.RULES.filter((r) => {
      const mine = findings.filter((f) => f.rule === r.id && f.result !== 'not-applicable');
      return r.status === 'verified' && mine.length && mine.every((f) => f.result === 'passed');
    }).map((r) => ({ title: r.title, article: r.article, caveat: r.caveat || (r.coverage === 'part' ? 'Only part of the requirement is checked' : '') }));
    const unchecked = [...new Set(findings.filter((f) => f.result === 'not-assessed').map((f) => f.text))];
    return { sections, clean, unchecked, editions: Pack.editions };
  }

  /* Every rule with where it comes from and how far it has been checked, for reading rather than for testing. */
  const STANDING = { verified: 'Read in the code', unverified: 'Not verified against the code', guideline: 'Design practice, not code', professional: 'For a professional' };
  // reading an article is one thing; how much of it a drawing lets the app check is another
  const COVERAGE = { measured: 'Measured on the drawing', part: 'Only part is checked', note: 'A reminder: nothing is measured' };
  function register(jurisdiction) {
    return Pack.RULES.map((r) => {
      const status = standing(r, { jurisdiction });
      return { id: r.id, module: r.module, title: r.title, status, standing: STANDING[status], edition: r.edition, article: r.article,
        coverage: COVERAGE[r.coverage], applies: r.status === 'guideline' ? '' : r.applies, exceptions: r.status === 'guideline' ? '' : r.exceptions, method: r.method, caveat: r.caveat || '', verifiedOn: status === 'verified' ? r.verifiedOn : '' };
    });
  }

  const Rules = { register, STANDING, COVERAGE, report, RESULTS, CATEGORIES, get: (id) => byId.get(id), list: () => Pack.RULES, pack: Pack, steps, evaluate, keyOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
  else root.Rules = Rules;
})(this);
