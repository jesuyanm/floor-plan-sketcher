/* The Design Assistant's panel: check the house, design it, look at each suggestion on the plan, compare the three
   levels and approve. It changes the plan only through `host`, so every approval is one step to undo. */
(function (root) {
  'use strict';

  const SYSTEMS = ['lighting', 'controls', 'outlets', 'alarms', 'space', 'services', 'network'];
  const SHORT = { lighting: 'Lighting', controls: 'Switches', outlets: 'Outlets', alarms: 'Alarms', code: 'Other checks', space: 'Space', services: 'Plumbing and mechanical', network: 'Network and low voltage' };
  // the worst first
  const ORDER = ['violation', 'conflict', 'possible', 'missing', 'professional', 'recommendation', 'meets', 'passed', 'not-applicable', 'not-assessed'];
  const QUIET = ['meets', 'passed', 'not-applicable', 'not-assessed'];

  const VIEWS = { elevations: 'Exterior elevations (four sides)', sections: 'Building sections (two cuts)', interiors: 'Interior wall elevations (every room, many pages)' };

  function mount(host) {
    const { Advice, Rules, Analysis, Design, Lighting, Controls, Mechroom } = root;
    const $ = (id) => document.getElementById(id);
    const el = (tag, props = {}, ...kids) => {
      const node = Object.assign(document.createElement(tag), props);
      node.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
      return node;
    };
    const button = (text, onclick, props = {}) => el('button', { type: 'button', textContent: text, onclick, ...props });
    const select = (value, options, onchange) => {
      const node = el('select', { onchange: () => onchange(node.value) }, ...Object.entries(options).map(([v, text]) => el('option', { value: v, textContent: text })));
      node.value = value;
      return node;
    };
    const field = (label, control) => el('label', { className: 'assist-field' }, el('span', { textContent: label }), control);
    const note = (text) => el('p', { className: 'note', textContent: text });
    const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
    const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);
    const money = (n) => `$${Math.round(n).toLocaleString('en-CA')}`;

    const panel = $('assist'), setup = $('assist-setup'), results = $('assist-results'), status = $('assist-status');
    const view = { tab: '', scope: 'building', room: '', only: '', systems: new Set(SYSTEMS.filter((id) => id !== 'network')), sheets: new Set(['architectural', 'electrical', 'lighting', 'plumbing', 'lowvoltage']), after: true, light: false, focus: '', open: new Set() };
    let found = null, compared = null, run = 0, timer, drawn = null;
    const moved = new Map(); // where suggested pieces were dragged to, kept while the plan is worked out again
    // a suggestion's added pieces get new ids each time it is worked out, so they are known by their order
    const movedKey = (p, id) => { const adds = (p.all || p.ops).filter((o) => o.op === 'add'), o = adds.find((x) => x.element.id === id); return `${p.key}#${o.element.item}#${adds.filter((x) => x.element.item === o.element.item).indexOf(o)}`; };

    const design = () => Advice.clean(host.design());
    const setDesign = (change) => { host.setDesign({ ...design(), ...change }); refresh(); };
    const prefs = () => host.prefs();
    const setPrefs = (change) => { host.savePrefs({ ...prefs(), ...change }); refresh(); };
    const floorNow = () => host.floors().find((f) => f.id === host.floorId());
    const roomsNow = () => { const floors = host.floors(); return Design.survey(floors, floors.findIndex((f) => f.id === host.floorId()), host.options().usual).spaces; };
    const options = () => ({ ...host.options(), area: host.area, prefs: prefs(), variant: view.variant || 0, systems: [...view.systems], floors: view.scope === 'building' ? undefined : [host.floorId()] });

    /* ---------- settings ---------- */

    function renderSetup() {
      const d = design(), p = prefs(), rooms = roomsNow();
      const picked = host.selected().find((id) => rooms.some((r) => r.id === id));
      if (picked) view.room = picked;
      if (!rooms.some((r) => r.id === view.room)) view.room = rooms.length ? rooms[0].id : '';
      const room = rooms.find((r) => r.id === view.room);
      const parts = [
        field('Design level', select(d.profile, Advice.PROFILES, (profile) => setDesign({ profile }))),
        note('Alarms are the same at every level. Levels change fittings, switching and convenience.'),
        field('What may change', select(d.mode, Advice.MODES, (mode) => setDesign({ mode }))),
        field('Look at', select(view.scope, { building: 'The whole house', floor: 'This floor', room: 'One room' }, (v) => { view.scope = v; view.only = ''; refresh(); })),
      ];
      if (view.scope === 'room') {
        parts.push(field('Room', select(view.room, Object.fromEntries(rooms.map((r) => [r.id, r.name])), (v) => { view.room = v; refresh(); })));
      }
      if (room) {
        parts.push(el('details', { open: view.open.has('use'), ontoggle: (e) => view.open[e.target.open ? 'add' : 'delete']('use') },
          el('summary', { textContent: 'What is each room used as?' }),
          ...rooms.map((r) => field(`${r.name}${r.use ? '' : ' (use not known)'}`, select(r.room.el.use || '', { '': r.use ? `Automatic (${Analysis.USES[r.use]})` : r.open ? 'Automatic (open plan)' : 'Not known', ...Analysis.USES },
            (v) => host.modify([r.id], (e) => { const { use, ...rest } = e; return v ? { ...rest, use: v } : rest; }))))));
      }
      const answers = { unknown: 'Not known', yes: 'Yes', no: 'No' };
      const fact = (key, label) => field(label, select(d.facts[key], answers, (v) => setDesign({ facts: { ...d.facts, [key]: v } })));
      const unanswered = d.facts.fuel === 'unknown' || d.facts.garage === 'unknown';
      const zoned = d.zone || d.jurisdiction !== 'edmonton';
      parts.push(el('details', { open: unanswered }, el('summary', { textContent: 'About this house' }),
        field('Where the house is', select(d.jurisdiction, Rules.pack.JURISDICTIONS, (jurisdiction) => setDesign({ jurisdiction }))),
        d.jurisdiction === 'other' ? note('The code rules here are Alberta’s. Elsewhere they are shown as guidance only.') : null,
        field('Climate zone', select(d.zone, zoned ? Advice.ZONES : { ...Advice.ZONES, '': 'Zone 7A (usual for Edmonton)' }, (zone) => setDesign({ zone }))),
        fact('gas', 'Gas appliances'), fact('solid', 'Other fuel-burning appliances (wood, oil, pellet)'), fact('garage', 'Attached garage'), fact('suite', 'Separate suite'),
        field('Building permit date', el('input', { type: 'date', value: d.permitDate, onchange: (e) => setDesign({ permitDate: e.target.value }) })),
        unanswered ? note('Carbon monoxide alarms cannot be planned until the first two are answered.') : null));
      parts.push(el('details', { open: view.open.has('systems'), ontoggle: (e) => view.open[e.target.open ? 'add' : 'delete']('systems') },
        el('summary', { textContent: 'Systems to design' }),
        ...SYSTEMS.map((id) => el('label', { className: 'row' }, el('input', { type: 'checkbox', checked: view.systems.has(id), onchange: (e) => { view.systems[e.target.checked ? 'add' : 'delete'](id); refresh(); } }), SHORT[id])),
        note('Network and low voltage is off until you tick it.')));
      const costs = p.costs || {};
      parts.push(el('details', { open: view.open.has('mech'), ontoggle: (e) => view.open[e.target.open ? 'add' : 'delete']('mech') },
        el('summary', { textContent: 'Mechanical room' }),
        note('Answer what you know and the equipment is laid out for you to look at. No sizes or capacities are chosen.'),
        field('Room', select(d.mechRoom, Object.fromEntries([['', 'The mechanical room, if one is named'], ...host.floors().flatMap((f, i) => Design.survey(host.floors(), i, host.options().usual).spaces.map((x) => [x.id, `${f.name}: ${x.name}`]))]), (mechRoom) => setDesign({ mechRoom }))),
        ...Object.entries(Mechroom.QUESTIONS).map(([key, q]) => field(q.label, select(d.mech[key], q.answers, (v) => setDesign({ mech: { ...d.mech, [key]: v } }))))));
      parts.push(el('details', { open: view.open.has('prefs'), ontoggle: (e) => view.open[e.target.open ? 'add' : 'delete']('prefs') },
        el('summary', { textContent: 'My preferences (kept for every plan)' }),
        field('Lighting controls', select(p.controls || '', Controls.PREFS, (v) => setPrefs({ controls: v }))),
        el('div', {},
          ...[['dimRooms', 'Dimmers in', Controls.ROOMS], ['sensorRooms', 'Occupancy sensors in', Controls.SENSORS]].filter(([key]) => key === 'sensorRooms' || p.controls === 'custom').flatMap(([key, title, names]) => [el('p', { textContent: title }),
            ...Object.entries(names).map(([id, label]) => el('label', { className: 'row' }, el('input', { type: 'checkbox', checked: (p[key] || []).includes(id),
              onchange: (e) => setPrefs({ [key]: e.target.checked ? [...(p[key] || []), id] : (p[key] || []).filter((x) => x !== id) }) }), label))])),
        field('Ceiling lights', select(p.ceilingLights || '', { '': 'Choose for me', recessed: 'Recessed where it suits', flush: 'Surface mounted' }, (v) => setPrefs({ ceilingLights: v }))),
        field('Reach of switches and outlets', select(p.reach || '', { '': 'Usual (switches 1.2 m)', easy: 'Easier (switches 1.05 m, outlets 0.45 m)' }, (v) => setPrefs({ reach: v }))),
        note('A design choice for comfort, also from a chair. The code we check sets no height for a house.'),
        field('Budget for lighting and electrical ($)', el('input', { type: 'number', min: 0, step: 500, value: p.budget || '', onchange: (e) => setPrefs({ budget: +e.target.value || 0 }) })),
        field('3D view shows', select(d.lights, { hybrid: 'My fittings; temporary lights elsewhere', actual: 'Only fittings on the plan', auto: 'Temporary lights everywhere' }, (lights) => setDesign({ lights }))),
        el('details', {}, el('summary', { textContent: 'Cost allowances, installed' }),
          note('Rough placeholders, not prices. Change them to your supplier’s.'),
          ...[['recessed', 'Recessed light'], ['flush', 'Ceiling fitting'], ['pendant', 'Pendant'], ['under', 'Under-cabinet strip'], ['vanity', 'Vanity light'], ['switch', 'Switch'], ['dimmer', 'Dimmer switch'], ['smart', 'Smart switch'], ['sensor', 'Occupancy sensor'], ['outlet', 'Outlet'], ['gfci', 'GFCI outlet'], ['smoke', 'Smoke alarm'], ['codetector', 'Combination or CO alarm']]
            .map(([key, label]) => field(label, el('input', { type: 'number', min: 0, value: costs[key] ?? Design.COSTS[key], onchange: (e) => setPrefs({ costs: { ...costs, [key]: +e.target.value || 0 } }) }))))));
      const chosen = host.selected();
      if (chosen.length) {
        const pieces = floorNow().elements.filter((e) => chosen.includes(e.id)), locked = pieces.every((e) => e.locked);
        parts.push(button(`${locked ? 'Unlock' : 'Lock'} ${pieces.length === 1 ? 'the selected item' : `${pieces.length} selected items`}`,
          () => host.modify(chosen, (e) => { const { locked: was, ...rest } = e; return locked ? rest : { ...rest, locked: true }; }),
          { title: 'Locked items are still checked, but only change when you approve that change on its own' }));
      }
      setup.replaceChildren(...parts);
    }

    /* ---------- working it out ---------- */

    /* A job is plain data, so that it can be worked out away from the page. */
    function jobFor(floors, d, opts, more) {
      const { len, area, describe, ...rest } = opts, name = host.options().describe;
      return { floors, design: d, ...host.formats(), rest,
        names: Object.fromEntries(floors.flatMap((f) => f.elements.map((e) => { const said = name(e); return [e.id, { name: said.name, group: said.group }]; }))), ...more };
    }
    const bar = (text, part) => {
      status.textContent = text;
      $('assist-progress').hidden = part === null;
      if (part === undefined) $('assist-progress').removeAttribute('value'); else if (part !== null) $('assist-progress').value = part;
    };

    let accepting = false, comparing = null;
    function analyse(done) {
      const mine = ++run, floors = host.floors(), d = design(), opts = options();
      accepting = false;
      bar('Checking…', 0);
      const job = jobFor(floors, d, opts, { scope: { kind: view.scope, floor: host.floorId(), room: view.room } });
      root.Thinker.think(job, {
        progress: (p) => { if (mine === run) bar(p.text, p.part); },
        failed: (error) => { if (mine === run) bar('', null); console.error(error); host.say('The check could not be finished for this plan.'); },
        done: (made) => {
          if (mine !== run) return;
          const inScope = (p) => (view.scope === 'building' ? true : p.floor === host.floorId() && (view.scope !== 'room' || p.room === view.room));
          found = { floors, ...made, note: '', list: made.list.filter((p) => inScope(p) && (p.module === 'code' || view.systems.has(p.module))), design: d };
          for (const p of found.list) for (const o of p.ops.filter((x) => x.op === 'add')) { const at = moved.get(movedKey(p, o.element.id)); if (at) Advice.place(p, o.element.id, at); }
          drawn = null;
          compared = null;
          bar('', null);
          done();
        },
      });
    }

    function show(tab) {
      view.tab = tab;
      view.focus = '';
      $('assist-fold').open = false; // the answers get the room
      for (const b of panel.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
      if (found) render();
      else analyse(render);
    }
    // the two big buttons always look afresh
    const start = (tab) => { found = null; view.only = ''; show(tab); };

    /* ---------- what was found ---------- */

    const floorName = (id) => (found.floors.find((f) => f.id === id) || {}).name || '';
    const go = (floor, at) => { if (at) host.show(floor, at); };
    const shortRoom = (floor, room) => {
      const i = found.floors.findIndex((f) => f.id === floor);
      const space = i >= 0 && Design.survey(found.floors, i, host.options().usual).spaces.find((x) => x.id === room);
      return space ? space.name : '';
    };

    function overview() {
      const out = [], d = found.design;
      const problems = found.findings.filter((f) => ['violation', 'conflict', 'possible'].includes(f.result) && f.module !== 'space');
      out.push(el('h3', { textContent: problems.length ? `${plural(problems.length, 'thing')} to sort out first` : 'No likely code problem found in what is checked' }));
      // alike problems are said once, with where
      const groups = new Map();
      for (const f of problems) {
        const rule = Rules.get(f.rule), g = groups.get(f.rule) || groups.set(f.rule, { title: rule.title, list: [] }).get(f.rule);
        g.list.push(f);
      }
      const rank = (id) => ['egress-window', 'smoke-bedroom', 'co-bedroom', 'smoke-storey', 'stair-headroom', 'stair-handrail', 'garage-door-bedroom', 'outlet-basin', 'outlet-gfci', 'switch-bath', 'outlet-240'].indexOf(id);
      const sorted = [...groups].sort(([a], [b]) => (rank(a) < 0 ? 99 : rank(a)) - (rank(b) < 0 ? 99 : rank(b)));
      out.push(el('ul', {}, ...sorted.slice(0, 6).map(([, g]) => el('li', { className: 'assist-possible' },
        button(`${g.title} (${g.list.length})`, () => go(g.list[0].floor, g.list[0].at))))));
      if (sorted.length > 6) out.push(note(`And ${plural(sorted.length - 6, 'more kind')}, listed under Review.`));

      out.push(el('h3', { textContent: 'By system' }));
      const rows = SYSTEMS.map((id) => {
        const open = found.list.filter((p) => p.module === id).length;
        return el('tr', {}, el('th', { textContent: SHORT[id] }), el('td', { textContent: !view.systems.has(id) ? 'Not included' : open ? `${plural(open, 'suggestion')} waiting` : 'Nothing to add' }));
      });
      out.push(el('table', {}, el('tbody', {}, ...rows)));

      out.push(el('h3', { textContent: 'Room by room' }));
      for (const floor of found.floors) {
        const spaces = Design.survey(found.floors, found.floors.indexOf(floor), host.options().usual).spaces
          .filter((x) => view.scope === 'building' || (floor.id === host.floorId() && (view.scope !== 'room' || x.id === view.room)));
        if (!spaces.length) continue;
        out.push(el('h4', { textContent: floor.name }));
        out.push(el('ul', {}, ...spaces.map((x) => {
          const waiting = found.list.filter((p) => p.floor === floor.id && p.room === x.id).length;
          const use = x.use ? Analysis.USES[x.use] : x.open ? 'Open plan' : 'Use not known';
          return el('li', {}, button(`${x.name}: ${waiting ? plural(waiting, 'suggestion') : 'nothing waiting'} · ${use}, ${host.area(x.room.area)}`,
            () => { view.only = `${floor.id}/${x.id}`; go(floor.id, x.pts[Math.floor(x.pts.length / 2)]); show('recommend'); }));
        })));
      }
      if (d.facts.fuel === 'unknown' || d.facts.garage === 'unknown') out.push(note('Say under “About this house” whether it burns fuel and has an attached garage. Until then carbon monoxide alarms are not planned.'));
      out.push(note(d.jurisdiction === 'other' ? 'This is a planning aid. The rules are Alberta’s and are guidance only where the house is. It is not a code review or a permit approval.'
        : 'This is a planning aid. Building rules were checked against the Alberta code; electrical rules were not. It is not a code review or a permit approval, and finding nothing does not mean the house complies.'));
      return out;
    }

    /* Sources and status, filled only when opened: eighty rules need not be drawn on every edit. */
    function register(jurisdiction) {
      const words = { read: 'Read', guide: 'From a guide, not the code', 'not-read': 'Not read' };
      const body = el('div', {});
      const link = (url) => (url ? el('a', { href: url, target: '_blank', rel: 'noopener', textContent: 'Source' }) : null);
      const fill = () => {
        if (body.childElementCount) return;
        const rows = Rules.register(jurisdiction);
        body.append(el('h4', { textContent: 'Codes that bear on a new house' }),
          el('ul', {}, ...Rules.pack.SOURCES.map((x) => el('li', {}, el('div', {}, el('span', { textContent: `${x.name}: ${words[x.standing]}` }),
            el('small', { textContent: `${x.inForce ? `In force: ${x.inForce}. ` : ''}${x.note}` }), link(x.url))))),
          note(`Looked up ${Rules.pack.CHECKED}. Codes change: confirm the current edition with the permit office.`),
          ...Object.entries(Rules.STANDING).map(([status, title]) => {
            const mine = rows.filter((r) => r.status === status);
            if (!mine.length) return null;
            return el('details', {}, el('summary', { textContent: `${title} (${mine.length})` }),
              el('ul', {}, ...mine.map((r) => el('li', {}, el('div', {}, el('span', { textContent: r.title }),
                el('small', { textContent: [r.article && `Article ${r.article}`, r.edition, r.verifiedOn && `read ${r.verifiedOn}`].filter(Boolean).join(', ') || 'No code article' }),
                el('small', { textContent: `How it is checked: ${r.method}` }),
                el('small', { textContent: `Automated check: ${r.coverage.toLowerCase()}` }),
                r.applies ? el('small', { textContent: `Applies to: ${r.applies}. Exceptions: ${r.exceptions}` }) : null,
                r.caveat ? el('small', { textContent: `Not covered: ${r.caveat}` }) : null)))));
          }).filter(Boolean));
      };
      return el('details', { className: 'assist-register', ontoggle: (e) => { if (e.target.open) fill(); } }, el('summary', { textContent: 'Rules, sources and what has been checked' }), body);
    }

    function review() {
      const out = [button('Print report (or save as PDF)', printReport), drawingSet(), register(found.design.jurisdiction)];
      const old = Advice.outdated(found.floors, found.design);
      if (old.length) out.push(el('h3', { textContent: `Check again: ${plural(old.length, 'accepted item')}` }),
        el('ul', {}, ...old.slice(0, 8).map((o) => el('li', {}, button(`${floorName(o.floor)}: something round this item changed after you accepted it.`, () => go(o.floor, o.at))))));
      const standing = new Map(Rules.register(found.design.jurisdiction).map((r) => [r.id, r]));
      for (const result of ORDER) {
        const list = found.findings.filter((f) => f.result === result);
        if (!list.length) continue;
        // the same words about several places are one line
        const same = new Map();
        for (const f of list) { const key = QUIET.includes(result) ? f.rule : f.text; (same.get(key) || same.set(key, []).get(key)).push(f); }
        const items = el('ul', {}, ...[...same.values()].map((group) => {
          const f = group[0], rule = standing.get(f.rule), one = !QUIET.includes(result);
          const words = [el('span', { textContent: `${f.floor && one && found.floors.length > 1 ? `${floorName(f.floor)}: ` : ''}${sentence(f.text)}${one && group.length > 1 ? ` (${group.length} places)` : ''}` }),
            // every line says what it rests on: the article and edition where one was read, and plainly where none was
            el('small', { textContent: [Rules.CATEGORIES[f.category], rule && rule.article && `${rule.status === 'verified' ? 'NBC Alberta ' : ''}article ${rule.article}`, rule && rule.status === 'verified' && rule.edition, rule && rule.standing].filter(Boolean).join(', ') })];
          return el('li', { className: `assist-${result}` }, f.at ? el('button', { type: 'button', onclick: () => go(f.floor, f.at) }, ...words) : el('div', {}, ...words));
        }));
        const head = `${Rules.RESULTS[result]} (${same.size})`;
        if (QUIET.includes(result)) out.push(el('details', {}, el('summary', { textContent: head }), items));
        else out.push(el('h3', { textContent: head }), items);
      }
      out.push(note(`Verified requirements were read in the ${Rules.pack.editions[0]} (second printing, April 2026 amendments). Electrical guidance for the ${Rules.pack.editions[1]} has not been checked against that code. STANDATA bulletins, the plumbing code and city bylaws are not covered. Only what is drawn is measured: this is not a code review or a permit approval.`));
      return out;
    }

    /* ---------- suggestions ---------- */

    function accept(proposals, how) {
      if (accepting) return;
      const floors = host.floors(), d = design(), was = floors.map((f) => f.elements);
      const unchanged = () => host.floors().every((f, i) => f.elements === was[i]);
      const attempt = (more) => {
        accepting = true;
        bar('Adding…');
        root.Thinker.think(jobFor(floors, d, { ...host.options(), area: host.area }, { type: 'apply', proposals, how: { ...how, ...more } }), {
          progress: () => {},
          failed: (error) => { accepting = false; bar('', null); console.error(error); host.say('Nothing was changed: that could not be worked out.'); },
          done: (got) => {
            accepting = false;
            bar('', null);
            if (!unchanged()) { host.say('The plan changed while that was being added, so nothing was applied.'); return; }
            if (!got.ok && got.added && !how.bulk && !more.allowNew) {
              if (root.confirm(`This would add:\n\n${got.added.map((f) => `• ${sentence(f.text)}`).join('\n')}\n\nAccept it anyway?`)) attempt({ allowNew: true });
              return;
            }
            if (!got.ok) {
              host.say(got.added ? `Nothing was changed. This would cause: ${sentence(got.added[0].text)}` : got.skipped.length && proposals.length === got.skipped.length ? 'Those need approving one at a time.' : got.reason);
              return;
            }
            view.focus = '';
            host.apply(got.floors);
            const left = got.skipped.length ? ` ${got.skipped.length} left for you to approve one at a time.` : '';
            host.say(`${got.applied.length === 1 ? 'Accepted' : `Accepted ${got.applied.length} suggestions`}. Undo puts it back.${left}`);
          },
        });
      };
      attempt({});
    }

    function approve(p) {
      if (p.locked && !root.confirm('This item is locked. Change it anyway?')) return;
      if (p.arch && !p.locked && !root.confirm(`This changes the building itself: ${p.title.toLowerCase()}. Approve it?`)) return;
      if (p.redo && !root.confirm(`This takes out what is drawn there and places a new layout. Approve it?`)) return;
      accept([p], { allowLocked: p.locked });
    }

    /* Each piece of a suggestion, to be left out or swapped before accepting. */
    function items(p) {
      const adds = (p.all || p.ops).filter((o) => o.op === 'add');
      if (!adds.length) return null;
      const again = () => { view.focus = p.key; view.after = true; render(); };
      return el('details', { open: view.items === p.key, ontoggle: (e) => { if (e.target.open) view.items = p.key; else if (view.items === p.key) view.items = ''; } },
        el('summary', { textContent: `Choose items (${p.ops.length} of ${(p.all || p.ops).length})` }),
        adds.some((o) => o.need && o.need.level !== 'required') && adds.some((o) => o.need && o.need.level === 'required')
          ? button('Keep only what is required', () => { for (const o of adds) Advice.choose(p, o.element.id, { skip: o.need.level !== 'required' }); again(); }) : null,
        ...adds.map((o, i) => {
          const piece = o.element, others = Advice.swapsFor(piece.item), short = (name) => name.split(',')[0];
          return el('label', { className: 'row assist-item' },
            el('input', { type: 'checkbox', checked: !(p.skip && p.skip.has(piece.id)), onchange: (e) => { Advice.choose(p, piece.id, { skip: !e.target.checked }); again(); } }),
            others ? select(piece.item, Object.fromEntries(others.map((name) => [name, `${i + 1}. ${short(name)}`])), (use) => { Advice.choose(p, piece.id, { use }); again(); })
              : el('span', { textContent: `${i + 1}. ${short(piece.item || piece.style)}` }),
            o.need ? el('small', { className: `assist-need assist-need-${o.need.level}`, textContent: Design.NEEDS[o.need.level], title: o.need.why }) : null);
        }),
        ...[...new Map(adds.filter((o) => o.need).map((o) => [o.need.why, o.need.level]))].map(([why, level]) => note(`${Design.NEEDS[level]}: ${why}`)),
        note('Show marks them on the plan. Drag a marked piece there to move it before accepting.'),
        adds.some((o) => moved.has(movedKey(p, o.element.id))) ? button('Put moved pieces back', () => { for (const o of adds) moved.delete(movedKey(p, o.element.id)); found = null; view.focus = ''; show('recommend'); }) : null);
    }

    /* The same room with the other kind of ceiling fitting, priced beside the one suggested. */
    function other(p) {
      if (p.module !== 'lighting' || p.statement || !p.ops.some((o) => o.op === 'add' && /^(Recessed light|Flush mount)/.test(o.element.item || ''))) return null;
      const show = () => {
        const d = design();
        p.alt = Design.alternative(found.floors, { usual: host.options().usual, tier: d.profile, mode: d.mode, facts: d.facts, prefs: prefs() }, p) || false;
        render();
      };
      if (p.alt === undefined) return button('Price it with another fitting', show, { className: 'quiet' });
      if (!p.alt) return note('No other ceiling fitting lights this room sensibly.');
      const more = p.alt.cost - p.costValue;
      return el('div', { className: 'assist-other' },
        el('p', {}, el('b', { textContent: `With ${p.alt.label}: ` }), `${plural(p.alt.count, 'piece')}, about ${money(p.alt.cost)} (${more === 0 ? 'the same' : `${money(Math.abs(more))} ${more > 0 ? 'more' : 'less'}`}), ${p.alt.watts} W${p.alt.lux ? `, about ${p.alt.lux} lux` : ''}.`),
        button(`Use ${p.alt.label}`, () => {
          const was = { ops: p.ops, costValue: p.costValue };
          p.ops = p.alt.ops;
          delete p.all;
          delete p.skip;
          p.costValue = p.alt.cost;
          p.cost = `About ${money(p.alt.cost)} installed, from rough allowances you can change. Not a quote.`;
          p.watts = p.alt.watts;
          p.change = `Add ${p.alt.count} fittings with ${p.alt.label}.`;
          p.alt = { ...p.alt, ...was, cost: was.costValue, count: was.ops.filter((o) => o.op === 'add').length, label: p.alt.kind === 'flush' ? 'recessed lights' : 'surface-mounted fittings', kind: p.alt.kind === 'flush' ? 'recessed' : 'flush', lux: 0, watts: was.ops.reduce((n, o) => n + ((o.element && Lighting.spec(o.element) || {}).watts || 0), 0) };
          view.focus = p.key;
          view.after = true;
          drawn = null;
          render();
        }));
    }

    function card(p) {
      const line = (label, text) => (text ? el('p', {}, el('b', { textContent: `${label}: ` }), text) : null);
      const tags = [Advice.LEVELS[p.level], p.arch && 'Changes the building', p.locked && 'Locked', p.conflicts && 'Pick one', p.redo && 'Replaces what is drawn', p.own && !p.arch && 'Changes what you placed'].filter(Boolean);
      const actions = el('div', { className: 'assist-actions' },
        button('Show', () => { view.focus = view.focus === p.key ? '' : p.key; view.after = true; marks(); go(p.floor, p.at); }),
        button(p.statement ? 'Yes, it is protected' : p.arch ? 'Approve' : 'Accept', () => approve(p), { className: 'primary' }),
        button('Reject', () => setDesign({ rejected: [...design().rejected, p.key] })));
      if (p.adjust) {
        const widths = Object.fromEntries([24, 30, 32, 34, 36].filter((n) => n >= p.adjust.inches).map((n) => [n, `${n} in`]));
        actions.prepend(field('Width', select(String(p.adjust.inches), widths, (v) => {
          const floor = found.floors.find((f) => f.id === p.floor), door = floor.elements.find((e) => e.id === p.target), next = Advice.widened(floor.elements, door, +v);
          if (!next) { host.say('The wall has no room for that width.'); return; }
          p.ops = [{ op: 'modify', floor: p.floor, id: door.id, set: { a: next.a, b: next.b } }];
          p.title = `Make this door ${v} in wide`;
          p.adjust.inches = +v;
          view.focus = p.key;
          host.draw();
        })));
      }
      const where = p.roomName ? `${p.floorName}, ${p.roomName}` : `${floorName(p.floor)}${p.room ? `, ${shortRoom(p.floor, p.room)}` : ''}`;
      return el('li', { className: 'assist-card' },
        el('h4', { textContent: p.title }),
        el('p', { className: 'assist-tags' }, ...tags.map((t) => el('span', { textContent: t }))),
        line('Change', p.change), line('Why', p.why), line('Required by code', p.required), items(p), other(p),
        p.routes ? button('Show another arrangement', () => { view.variant = ((view.variant || 0) + 1) % 3; view.focus = p.key; moved.clear(); found = null; show('recommend'); }) : null,
        p.routes && p.routes.length ? el('p', { className: 'note', textContent: `Dotted lines on the plan are possible routes, not designed ones: ${[...new Set(p.routes.map((r) => r.what))].join(', ')}.` }) : null,
        p.upgrade ? el('label', { className: 'row assist-upgrade' }, el('input', { type: 'checkbox', checked: p.upgrade.chosen, onchange: (e) => { Advice.withUpgrade(p.ops, p.upgrade, e.target.checked); view.focus = p.key; render(); } }),
          `Optional upgrade${!p.upgrade.chosen && design().profile === 'premium' ? ' (suggested)' : ''}: ${p.upgrade.label}, about ${money(p.upgrade.cost)} more. Not a code requirement.`) : null,
        el('details', {}, el('summary', { textContent: 'Details' }),
          line('Where', where), line('Now', sentence(p.exists)), line('Problem', p.gap),
          line('Assumed', (p.assumptions || []).join(' ')), line('Drawbacks', p.cons), line('In favour', p.pros), line('Cost', p.cost), line('Energy', p.energy),
          line('Based on', `${p.basis.rule} (${p.basis.status === 'guideline' ? 'design guideline' : p.basis.status})${p.basis.article ? `, article ${p.basis.article}` : ''}. ${p.basis.source}`)),
        actions);
    }

    const bulk = (some) => some.filter((p) => !p.alone && !p.arch && !p.statement && !p.locked && !p.conflicts && !p.redo && !p.own);

    function recommend() {
      const out = [];
      if (found.note) out.push(el('p', { textContent: found.note }));
      let list = found.list;
      if (view.only) {
        const [floor, room] = view.only.split('/');
        list = list.filter((p) => p.floor === floor && p.room === room);
        out.push(el('p', {}, el('b', { textContent: `Showing ${shortRoom(floor, room)}. ` }), button('Show every room', () => { view.only = ''; render(); })));
      }
      if (!list.length) out.push(el('p', { textContent: 'Nothing to suggest here. What is checked is already covered.' }));
      if (found.withheld) out.push(note(`${plural(found.withheld, 'idea')} would change what is already drawn, so “Only add what is missing” leaves them out.`));
      if (bulk(list).length > 1) {
        const total = bulk(list).reduce((n, p) => n + (p.costValue || 0), 0);
        out.push(button(`Accept all ${bulk(list).length}`, () => accept(list, { bulk: true }), { className: 'primary' }));
        // only what a code or safety check asks for, without any optional upgrade
        const essential = Advice.essentials(bulk(list));
        const count = (some) => some.reduce((n, p) => n + p.ops.length, 0);
        if (essential.length && count(essential) < count(bulk(list))) out.push(button(`Essentials only (${count(essential)} of ${count(bulk(list))} pieces)`, () => accept(essential, { bulk: true })));
        out.push(note(`About ${money(total)} of fittings at your allowances.`));
        const by = SYSTEMS.map((id) => [id, bulk(list.filter((p) => p.module === id))]).filter(([, some]) => some.length);
        if (by.length > 1) out.push(el('div', { className: 'assist-actions' }, ...by.map(([id, some]) => button(`${SHORT[id]} only (${some.length})`, () => accept(some, { bulk: true })))));
      }
      // room by room, so a room is judged as a whole
      const rooms = new Map();
      for (const p of list) { const key = `${p.floor}/${p.room || ''}`; (rooms.get(key) || rooms.set(key, []).get(key)).push(p); }
      const order = (key) => found.floors.findIndex((f) => f.id === key.split('/')[0]);
      for (const [key, mine] of [...rooms].sort(([a], [b]) => order(a) - order(b))) {
        const p = mine[0], name = p.roomName || shortRoom(p.floor, p.room) || 'Elsewhere';
        const urgent = mine.some((x) => x.level === 'code' || x.level === 'required'), proven = mine.some((x) => x.level === 'required');
        const box = el('details', { open: view.open.has(key) || rooms.size <= 2, ontoggle: (e) => view.open[e.target.open ? 'add' : 'delete'](key) },
          el('summary', {}, el('b', { textContent: `${floorName(p.floor)}: ${name}` }), ` · ${mine.map((x) => SHORT[x.module].toLowerCase()).filter((v, i, all) => all.indexOf(v) === i).join(', ')}${proven ? ' · required by code' : urgent ? ' · likely required' : ''}`));
        if (bulk(mine).length > 1) box.append(button('Accept this room', () => accept(mine, { bulk: true })));
        box.append(el('ul', {}, ...mine.map(card)));
        out.push(box);
      }
      const rejected = design().rejected.length;
      if (rejected) out.push(button(`Bring back ${rejected} rejected`, () => setDesign({ rejected: [] }), { className: 'quiet' }));
      return out;
    }

    /* ---------- the review, on paper ---------- */

    function printReport() {
      const r = Rules.report(found.findings, floorName), sheet = document.getElementById('print-sheet');
      const table = (heads, rows) => el('table', {}, el('thead', {}, el('tr', {}, ...heads.map((h) => el('th', { textContent: h })))),
        el('tbody', {}, ...rows.map((row) => el('tr', {}, ...row.map((v) => el('td', { textContent: v }))))));
      const out = [el('h1', { textContent: 'Design review: planning report' }),
        el('p', { textContent: `Printed ${new Date().toLocaleDateString('en-CA')}. A planning aid for a new house. Location: ${Rules.pack.JURISDICTIONS[found.design.jurisdiction]}. It is not a code review or a permit approval, and finding nothing does not mean the house complies.` }),
        el('p', { textContent: `Verified requirements were read in the ${r.editions[0]} (second printing, April 2026 amendments); their article numbers are shown. Electrical guidance has not been verified against the ${r.editions[1]}. STANDATA bulletins, the plumbing code and city bylaws are not covered. Only what is drawn is measured.` })];
      for (const s of r.sections) {
        if (!s.rows.length) continue;
        out.push(el('h2', { textContent: s.title }), table(['Floor', 'Finding', 'Article'], s.rows.map((x) => [x.where, `${sentence(x.text)}${x.places > 1 ? ` (${x.places} places)` : ''}`, x.article])));
      }
      if (r.clean.length) out.push(el('h2', { textContent: 'Verified checks that found nothing' }), table(['Check', 'Article', 'What it does not cover'], r.clean.map((x) => [x.title, x.article, x.caveat])));
      out.push(el('h2', { textContent: 'Not assessed' }), el('ul', {}, ...r.unchecked.map((text) => el('li', { textContent: text }))));
      out.push(el('h2', { textContent: 'Codes and how far each was checked' }), table(['Code', 'In force', 'Checked'],
        Rules.pack.SOURCES.map((x) => [x.name, x.inForce, `${{ read: 'Read', guide: 'From a guide only', 'not-read': 'Not read' }[x.standing]}. ${x.note}`])));
      if (found.design.jurisdiction === 'other') out.splice(2, 0, el('p', { textContent: 'This house is outside Alberta: every rule below is guidance only.' }));
      sheet.replaceChildren(...out);
      document.body.classList.add('printing-sheet');
      window.print();
    }

    /* ---------- the drawing set ---------- */

    async function printDrawings() {
      const d = root.Sheets.build(found.floors, { sets: [...view.sheets], usual: host.options().usual, len: host.options().len, area: host.area, prefs: prefs(), revisions: design().revisions });
      // elevations and sections are worked out from the floors, by a module fetched only when they are asked for
      const views = Object.keys(VIEWS).filter((id) => view.sheets.has(id));
      if (views.length) {
        try { d.push(...await host.elevations(found.floors, views)); } catch { host.say('The elevations could not be loaded. Check your connection and try again.'); return; }
      }
      if (!d.length) { host.say('There is nothing to draw for the sets ticked.'); return; }
      const sheet = document.getElementById('print-sheet'), day = new Date().toLocaleDateString('en-CA');
      const table = (heads, rows) => el('table', {}, el('thead', {}, el('tr', {}, ...heads.map((h) => el('th', { textContent: h })))),
        el('tbody', {}, ...rows.map((row) => el('tr', {}, ...row.map((v) => el('td', { textContent: v }))))));
      sheet.replaceChildren(...d.map((page) => {
        // the drawing is built by this app, with every name from the plan escaped
        const picture = el('div', { className: 'sheet-drawing' });
        picture.innerHTML = page.svg;
        return el('section', { className: 'drawing-page' },
          el('h1', { textContent: page.title }),
          el('p', { textContent: `Printed ${day}. A planning drawing, not a construction document or a code approval.` }), picture,
          page.legend.length ? table(['Mark', 'Means', 'Count'], page.legend) : null,
          ...page.tables.map((t) => table(t.heads, t.rows)),
          page.notes.length ? el('ul', {}, ...page.notes.map((t) => el('li', { textContent: t }))) : null);
      }));
      document.body.classList.add('printing-sheet');
      window.print();
    }

    const drawingSet = () => (root.Sheets ? sheetChoices() : (host.sheets().then(() => refresh()).catch(() => {}), el('div', {}, el('h3', { textContent: 'Drawing set' }), note('Fetching the drawing tools. This needs a connection the first time.'))));
    const sheetChoices = () => el('div', {},
      el('h3', { textContent: 'Drawing set' }),
      note('One sheet for each ticked set on each floor, with a legend and schedule. It draws what is on the plan now, so accept suggestions first. To keep a copy, choose “Save as PDF” in the print window.'),
      ...Object.entries({ ...root.Sheets.SETS, ...VIEWS }).map(([id, label]) => el('label', { className: 'row' }, el('input', { type: 'checkbox', checked: view.sheets.has(id), onchange: (e) => { view.sheets[e.target.checked ? 'add' : 'delete'](id); } }), label)),
      revisionList(),
      el('div', { className: 'assist-actions' }, button('Print drawings', printDrawings, { className: 'primary' })));
    function revisionList() {
      const list = design().revisions, words = el('input', { type: 'text', maxLength: 200, placeholder: 'What changed in this issue' });
      return el('details', { open: view.open.has('revisions'), ontoggle: (e) => view.open[e.target.open ? 'add' : 'delete']('revisions') },
        el('summary', { textContent: `Revisions (${list.length})` }),
        ...list.map((r, i) => el('p', { textContent: `${i + 1}. ${r.date}: ${r.note}` })),
        field('New revision', words),
        el('div', { className: 'assist-actions' },
          button('Add revision', () => { const note = words.value.trim(); if (!note) return; const now = new Date(), two = (v) => String(v).padStart(2, '0'); setDesign({ revisions: [...design().revisions, { date: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`, note }] }); }),
          list.length ? button('Remove the last', () => setDesign({ revisions: list.slice(0, -1) })) : null));
    }

    /* ---------- the schedule, as a spreadsheet ---------- */

    function saveSchedule() {
      const ops = found.list.filter((x) => !x.conflicts && !x.arch && !x.statement && !x.own).flatMap((x) => x.ops);
      const floors = view.after && ops.length ? Advice.carry(found.floors, ops) : found.floors;
      const added = new Set(view.after ? ops.filter((o) => o.op === 'add').map((o) => o.element.id) : []);
      const rows = Design.schedule(floors, host.options().usual, prefs(), added);
      if (!rows.length) { host.say('There is nothing electrical to list yet.'); return; }
      const columns = [['Floor', 'floor'], ['Room', 'room'], ['System', 'system'], ['Item', 'item'], ['Status', 'status'], ['Quantity', 'quantity'], ['Allowance each ($)', 'each'], ['Allowance total ($)', 'cost'], ['Estimated light in room (lux)', 'lux'], ['Light wanted (lux)', 'wanted']];
      // a name that starts like a formula must not run in a spreadsheet
      const cell = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const text = [columns.map(([label]) => cell(label)).join(','), ...rows.map((r) => columns.map(([, key]) => cell(r[key])).join(',')),
        cell('Allowances are placeholders, not quotes. Light levels are estimates. Not a code review.')].join('\r\n');
      const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv' }));
      Object.assign(document.createElement('a'), { download: 'electrical-schedule.csv', href: url }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    /* ---------- the three levels side by side ---------- */

    function comparison() {
      if (!compared) {
        if (comparing !== found && !accepting) {
          const mine = run, of = (comparing = found);
          root.Thinker.think(jobFor(found.floors, found.design, { ...options(), floors: undefined }, { type: 'compare' }), {
            progress: () => {},
            failed: (error) => { comparing = null; console.error(error); host.say('The three levels could not be compared for this plan.'); },
            done: (got) => { if (mine !== run || of !== found) return; compared = got; if (view.tab === 'compare') render(); },
          });
        }
        return [note('Working out all three levels…')];
      }
      const rows = [['Light fittings', 'lighting'], ['Switches', 'controls'], ['Outlets', 'outlets'], ['Alarms', 'alarms'], ['Rooms well lit', 'lit'], ['Likely code problems', 'faults'], ['Lighting load (W)', 'watts'], ['Energy (kWh a year)', 'kwh'], ['Added cost, about', 'added']];
      const shown = (c, key) => (key === 'lit' ? `${c.lit} of ${c.rooms}` : key === 'added' ? money(c.added) : String(c[key]));
      const budget = prefs().budget;
      const table = el('table', { className: 'assist-compare' },
        el('thead', {}, el('tr', {}, el('th', {}), ...compared.map((c) => el('th', { textContent: c.id === 'now' ? 'Now' : c.name })))),
        el('tbody', {}, ...rows.map(([label, key]) => el('tr', {}, el('th', { textContent: label }), ...compared.map((c) => el('td', { textContent: shown(c, key) }))))));
      const uses = el('div', { className: 'assist-actions' }, ...compared.slice(1).map((c) => button(`Use ${c.name.toLowerCase()}`, () => { setDesign({ profile: c.id }); view.tab = 'recommend'; start('recommend'); }, { className: found.design.profile === c.id ? 'primary' : '' })));
      const out = [el('h3', { textContent: 'The whole house' }), table, uses,
        el('div', { className: 'assist-actions' }, button('Download schedule (spreadsheet)', saveSchedule)),
        note('Economical: the fewest fittings that cover safety and the work you do. Balanced: task light where you need it and outlets where you will want them. Premium: layered light, bedside lights, and dimmers offered where they help.')];
      if (budget) {
        const over = compared.slice(1).map((c) => `${c.name} ${c.added <= budget ? 'fits' : `is ${money(c.added - budget)} over`}`);
        out.push(el('p', { textContent: `Against your budget of ${money(budget)}: ${over.join('; ')}.` }));
      }
      out.push(note('What is left after a level needs doors or walls changed, which you approve one at a time. Costs use your allowances and are not quotes. Energy assumes usual daily hours for each room.'));
      return out;
    }

    function render() {
      if (!found) return;
      // an empty plan must not read as a house with nothing wrong
      if (!found.floors.some((f) => f.elements.some((e) => e.type === 'room'))) {
        results.replaceChildren(el('p', { textContent: 'Draw at least one room first, or open your saved plan. Nothing has been checked.' }));
        marks();
        return;
      }
      const top = results.parentElement.scrollTop;
      results.replaceChildren(...(view.tab === 'analyze' ? overview() : view.tab === 'recommend' ? recommend() : view.tab === 'compare' ? comparison() : view.tab === 'space' ? spaceUse() : review()));
      results.parentElement.scrollTop = top;
      marks();
    }

    /* ---------- how the floor area is used ---------- */

    function spaceUse() {
      const len = host.options().len, rows = root.Space.report(found.floors, host.options().usual, { len, area: host.area }).filter((f) => f.rooms.length);
      const line = (label, value) => el('tr', {}, el('th', { textContent: label }), el('td', { textContent: value }));
      const out = [el('p', { textContent: 'Where the floor area goes, and what would use it better. Comfortable sizes are preferences, not code.' })];
      for (const f of rows) {
        out.push(el('h3', { textContent: f.name }), el('table', {}, el('tbody', {},
          line('Inside rooms', host.area(f.total)), line('Halls and stairs', `${host.area(f.circulation)} (${Math.round(f.share * 100)}%)`),
          line('Storage fronts drawn', len(f.storageRun)), f.underStair > 0.8 ? line('Usable under the stairs', host.area(f.underStair)) : null)));
        if (f.notes.length) out.push(el('ul', {}, ...f.notes.map((n) => el('li', { textContent: n }))));
        out.push(el('details', {}, el('summary', { textContent: 'Room areas' }), el('table', {}, el('tbody', {}, ...f.rooms.map((r) => line(r.name, host.area(r.area)))))));
      }
      const ideas = found.list.filter((p) => p.module === 'space');
      if (ideas.length) out.push(button(`See ${plural(ideas.length, 'alternative')} on the plan`, () => show('recommend'), { className: 'primary' }));
      else out.push(note('No rearrangement found that improves on what is drawn and passes the checks.'));
      out.push(el('h3', { textContent: 'Plumbing and mechanical' }));
      const services = root.Services.report(found.floors, host.options().usual);
      for (const f of services.floors.filter((x) => x.notes.length || x.wet.fixtures)) {
        out.push(el('p', {}, el('b', { textContent: f.name }), ` ${plural(f.wet.fixtures, 'plumbing fixture')}${f.wet.fixtures ? ` backing onto ${plural(f.wet.walls, 'wall line')}` : ''}.`));
        if (f.notes.length) out.push(el('ul', {}, ...f.notes.map((n) => el('li', {}, n.text, n.at ? button('Show', () => { view.focus = ''; go(f.id, n.at); }) : null))));
      }
      out.push(el('ul', {}, ...services.house.map((t) => el('li', { textContent: t }))));
      return out;
    }

    /* ---------- on the plan ---------- */

    function marks() {
      for (const b of panel.querySelectorAll('[data-after]')) b.setAttribute('aria-pressed', String((b.dataset.after === 'yes') === view.after));
      host.draw();
    }

    const MARK = (e) => {
      const s = e.style || '';
      if (Lighting.spec(e)) return ['#c98500', 'L'];
      if (s === 'gfci') return ['#c0392b', 'G'];
      if (s === 'outlet240') return ['#c0392b', '240'];
      if (/outlet/.test(s)) return ['#1f6fd1', 'O'];
      if (/switch|dimmer/.test(s)) return ['#7b3fb5', s === 'switch3' ? 'S3' : s === 'dimmer' ? 'D' : 'S'];
      if (/^(datajack|tvjack|accesspoint|netcabinet|router|doorbell|camera)$/.test(s)) return ['#555', { datajack: 'DJ', tvjack: 'TV', accesspoint: 'AP', netcabinet: 'NC', router: 'R', doorbell: 'DB', camera: 'CAM' }[s]];
      const plant = { panel: 'EP', shutoff: 'MS', furnace: 'F', heater: 'WH', tankless: 'TWH', hrv: 'HRV', softener: 'WS', laundrysink: 'US', sump: 'SP', drain: 'FD' };
      if (s !== 'smoke' && s !== 'codetector') return ['#8a6d3b', s === 'furnace' && e.item === 'Air handler' ? 'AH' : plant[s] || 'EQ'];
      return ['#178a4a', s === 'smoke' ? 'SA' : 'CO'];
    };

    /* What is on this floor once the suggestions shown are carried out, worked out once. */
    function preview() {
      const here = host.floorId(), key = `${here}|${view.focus}|${view.only}|${view.after}`;
      if (drawn && drawn.key === key) return drawn;
      const list = !view.after || view.tab === 'review' ? [] : found.list.filter((p) => (view.focus ? p.key === view.focus : !view.only || `${p.floor}/${p.room}` === view.only));
      const ops = list.filter((p) => !p.conflicts).flatMap((p) => p.ops).filter((o) => o.floor === here);
      const floors = ops.length ? Advice.carry(found.floors, ops) : found.floors;
      const index = floors.findIndex((f) => f.id === here);
      if (index < 0) return null;
      const survey = Design.survey(floors, index, host.options().usual);
      drawn = { key, ops, floors, index, links: Controls.links(survey.elements, survey.rooms), heat: null, routes: list.filter((p) => p.floor === here).flatMap((p) => p.routes || []) };
      return drawn;
    }

    function paint(ctx, px) {
      if (panel.hidden || !view.tab || !found) return;
      const got = preview();
      if (!got) return;
      const floor = found.floors.find((f) => f.id === host.floorId());
      ctx.save();
      if (view.light) { // red is short of light, green about right, yellow more than needed
        got.heat = got.heat || Design.lightMap(got.floors, got.index, host.options().usual);
        for (const p of got.heat) {
          const k = p.want ? p.lux / p.want : 1;
          ctx.fillStyle = k < 0.35 ? 'rgba(192,57,43,0.34)' : k < 0.7 ? 'rgba(230,126,34,0.3)' : k < 1.8 ? 'rgba(46,125,79,0.26)' : 'rgba(241,196,15,0.34)';
          ctx.fillRect(p.x - 0.1, p.y - 0.1, 0.2, 0.2);
        }
      }
      ctx.lineWidth = 1.2 * px;
      ctx.strokeStyle = '#7b3fb5';
      ctx.setLineDash([5 * px, 4 * px]);
      for (const [a, b] of got.links) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      ctx.setLineDash([2 * px, 5 * px]);
      ctx.strokeStyle = '#0b7285';
      ctx.lineWidth = 2 * px;
      for (const r of got.routes) { ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.lineTo(r.b.x, r.b.y); ctx.stroke(); }
      ctx.setLineDash([]);
      for (const o of got.ops) {
        const old = o.id && floor.elements.find((e) => e.id === o.id);
        const next = o.op === 'add' || o.op === 'replace' ? o.element : o.op === 'move' ? { ...old, ...o.to } : o.op === 'modify' ? { ...old, ...o.set } : null;
        if (old && o.op !== 'modify') { ctx.setLineDash([6 * px, 4 * px]); host.stroke(ctx, old, '#c0392b', 2.5 * px); ctx.setLineDash([]); }
        if (!next) continue;
        if (!next.c) { host.stroke(ctx, next, '#2e7d4f', 3 * px); continue; }
        const [colour, letters] = MARK(next), r = Math.max(8 * px, 0.09);
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(next.c.x, next.c.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${r * (letters.length > 1 ? 0.95 : 1.2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(letters, next.c.x, next.c.y);
      }
      ctx.restore();
    }

    /* A suggested piece under the finger can be dragged before it is accepted. → { move, drop } or null */
    function grab(world, reach) {
      if (panel.hidden || view.tab !== 'recommend' || !view.after || !found) return null;
      const got = preview();
      if (!got) return null;
      let best = null;
      for (const o of got.ops) if (o.op === 'add' && o.element.c) { const d = Math.hypot(o.element.c.x - world.x, o.element.c.y - world.y); if (d < reach && (!best || d < best.d)) best = { d, o }; }
      if (!best) return null;
      const id = best.o.element.id, p = found.list.find((x) => x.ops.some((o) => o.op === 'add' && o.element.id === id));
      if (!p) return null;
      const usual = host.options().usual, from = { c: best.o.element.c, angle: best.o.element.angle || 0 };
      const element = () => p.ops.find((o) => o.op === 'add' && o.element.id === id).element;
      let went = false;
      return {
        move(to) {
          went = true;
          Advice.place(p, id, Advice.snapped(found.floors, p.floor, element(), to, usual));
          host.draw();
        },
        drop(cancelled) {
          if (!went) return;
          if (cancelled) Advice.place(p, id, from);
          else {
            moved.set(movedKey(p, id), { c: element().c, angle: element().angle });
            const wrong = Advice.illPlaced(found.floors, p.floor, element(), usual);
            host.say(wrong ? `Moved. ${wrong}` : 'Moved. Accept it when you are happy with where it is.');
          }
          drawn = null;
          host.draw();
        },
      };
    }

    /* The whole plan with everything suggested, in 3D, with nothing accepted. */
    function see3d() {
      const go3d = () => {
        const ops = found.list.filter((x) => !x.conflicts && !x.arch && !x.statement && (!view.only || `${x.floor}/${x.room}` === view.only)).flatMap((x) => x.ops);
        host.look3d(ops.length ? Advice.carry(found.floors, ops) : found.floors);
      };
      if (found) go3d();
      else analyse(go3d);
    }

    /* ---------- opening, closing, keeping up ---------- */

    function refresh() {
      if (panel.hidden) return;
      renderSetup();
      if (view.tab) { clearTimeout(timer); timer = setTimeout(() => analyse(render), 150); }
    }
    function open() { panel.hidden = false; root.Thinker.warm(); renderSetup(); if (view.tab) { found = null; show(view.tab); } host.draw(); }
    function close() { panel.hidden = true; run++; root.Thinker.cancel(); host.draw(); }

    for (const b of panel.querySelectorAll('[data-tab]')) b.addEventListener('click', () => show(b.dataset.tab));
    for (const b of panel.querySelectorAll('[data-after]')) b.addEventListener('click', () => { view.after = b.dataset.after === 'yes'; view.focus = ''; marks(); });
    $('assist-check').addEventListener('click', () => { view.scope = 'building'; renderSetup(); start('analyze'); });
    $('assist-make').addEventListener('click', () => { view.scope = 'building'; renderSetup(); start('recommend'); });
    $('assist-close').addEventListener('click', close);
    $('assist-3d').addEventListener('click', see3d);
    $('assist-light').addEventListener('change', (e) => { view.light = e.target.checked; $('assist-key').hidden = !view.light; host.draw(); });

    let seen = '';
    return {
      open, close, paint, grab,
      isOpen: () => !panel.hidden,
      changed: refresh,
      // a different selection changes what "this room" and "lock" mean
      picked(key) { if (key !== seen) { seen = key; if (!panel.hidden) renderSetup(); } },
    };
  }

  root.Assist = { mount };
})(this);
