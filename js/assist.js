/* The Design Assistant's panel: what to look at, what was found, and each suggestion shown on the plan before it is
   approved. It changes the plan only through `host`, so every approval is one step to undo. */
(function (root) {
  'use strict';

  function mount(host) {
    const { Advice, Rules, Analysis } = root;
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

    const panel = $('assist'), setup = $('assist-setup'), results = $('assist-results'), status = $('assist-status');
    const view = { tab: '', scope: 'floor', floors: new Set(), room: '', modules: new Set(Advice.MODULES.map(([id]) => id)), preview: true, focus: '' };
    let found = null, run = 0, timer;

    const design = () => Advice.clean(host.design());
    const setDesign = (change) => { host.setDesign({ ...design(), ...change }); refresh(); };
    const floorNow = () => host.floors().find((f) => f.id === host.floorId());
    const roomsNow = () => { const floors = host.floors(); return Analysis.floorModel(floors, floors.findIndex((f) => f.id === host.floorId()), host.options().usual).rooms; };

    /* ---------- settings ---------- */

    function renderSetup() {
      const d = design(), floors = host.floors(), rooms = roomsNow();
      const picked = host.selected().find((id) => rooms.some((r) => r.id === id));
      if (picked) view.room = picked;
      if (!rooms.some((r) => r.id === view.room)) view.room = rooms.length ? rooms[0].id : '';
      const room = rooms.find((r) => r.id === view.room);
      const parts = [
        field('Look at', select(view.scope, { room: 'One room', floor: 'This floor', floors: 'Chosen floors', building: 'The whole building' }, (v) => { view.scope = v; refresh(); })),
      ];
      if (view.scope === 'floors') {
        if (!view.floors.size) view.floors.add(host.floorId());
        parts.push(el('fieldset', {}, el('legend', { textContent: 'Floors' }), ...floors.map((f) => el('label', { className: 'row' },
          el('input', { type: 'checkbox', checked: view.floors.has(f.id), onchange: (e) => { view.floors[e.target.checked ? 'add' : 'delete'](f.id); refresh(); } }), f.name))));
      }
      if (view.scope === 'room') {
        parts.push(field('Room', select(view.room, Object.fromEntries(rooms.map((r, i) => [r.id, r.name || `Room ${i + 1}`])), (v) => { view.room = v; refresh(); })));
        if (room) parts.push(field('This room is used as', select(room.el.use || '', { '': room.from === 'unknown' ? 'Not known' : `Automatic (${Analysis.USES[room.use]})`, ...Analysis.USES },
          (v) => host.modify([room.id], (e) => { const { use, ...rest } = e; return v ? { ...rest, use: v } : rest; }))));
      }
      parts.push(
        field('Mode', select(d.mode, Advice.MODES, (mode) => setDesign({ mode }))),
        field('Design profile', select(d.profile, Advice.PROFILES, (profile) => setDesign({ profile }))),
        el('p', { className: 'note', textContent: 'For now the profile only hides comfort ideas under “Code minimum”. It never changes what a rule asks.' }),
        el('details', {}, el('summary', { textContent: 'Modules' }), ...Advice.MODULES.map(([id, name, built]) => el('label', { className: 'row' },
          el('input', { type: 'checkbox', checked: view.modules.has(id), onchange: (e) => { view.modules[e.target.checked ? 'add' : 'delete'](id); refresh(); } }),
          built ? name : `${name} (not yet assessed)`))),
      );
      const answers = { unknown: 'Not known', yes: 'Yes', no: 'No' };
      const fact = (key, label) => field(label, select(d.facts[key], answers, (v) => setDesign({ facts: { ...d.facts, [key]: v } })));
      parts.push(el('details', {}, el('summary', { textContent: 'About this house' }),
        fact('fuel', 'Fuel-burning equipment (gas or wood)'), fact('garage', 'Attached garage'), fact('suite', 'Separate suite'),
        field('Building permit date', el('input', { type: 'date', value: d.permitDate, onchange: (e) => setDesign({ permitDate: e.target.value }) }))));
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

    function analyse(done) {
      const mine = ++run, floors = host.floors(), d = design(), options = host.options();
      const work = Rules.steps(floors, d, options);
      status.textContent = 'Checking…';
      const slice = () => { // a floor at a time, so the plan stays quick to draw on
        if (mine !== run) return;
        const step = work.next();
        if (!step.done) { status.textContent = `Checked ${floors.find((f) => f.id === step.value).name}…`; setTimeout(slice, 0); return; }
        const model = Analysis.build(floors, { usual: options.usual });
        const scope = { kind: view.scope, floor: host.floorId(), floors: [...view.floors], room: view.room };
        const all = Advice.within(step.value, scope, model).filter((f) => view.modules.has(f.module));
        const made = Advice.propose(floors, step.value, d), keys = new Set(all.map((f) => f.key));
        found = { floors, model, findings: all, scope, ...made, list: made.list.filter((p) => keys.has(p.finding)) };
        status.textContent = '';
        done();
      };
      setTimeout(slice, 0);
    }

    function show(tab) {
      view.tab = tab;
      $('assist-fold').open = false; // the answers get the room
      for (const b of panel.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
      analyse(render);
    }

    /* ---------- what was found ---------- */

    const floorName = (id) => (found.floors.find((f) => f.id === id) || {}).name || '';
    const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);
    const go = (floor, at) => { if (at) host.show(floor, at); };

    function summary() {
      const d = design(), out = [];
      const floors = found.model.floors.filter((f) => (found.scope.kind === 'building' ? true : found.scope.kind === 'floors' ? view.floors.has(f.id) : f.id === host.floorId()));
      for (const f of floors) {
        const rooms = f.rooms.filter((r) => found.scope.kind !== 'room' || r.id === view.room);
        out.push(el('h3', { textContent: `${f.name}: ${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'}` }));
        out.push(el('ul', {}, ...rooms.map((r) => el('li', {}, button(`${r.name || 'Unnamed room'}: ${r.use ? `${Analysis.USES[r.use]} (from ${r.from === 'chosen' ? 'your choice' : r.from})` : 'use not known'}, ${host.area(r.area)}, ${r.items.length} items`,
          () => go(f.id, r.ring[0]))))));
        const unknown = [];
        if (rooms.some((r) => !r.use)) unknown.push('Some rooms have no known use. Choose one under “One room”.');
        if (f.unclear.length) unknown.push(`${f.unclear.length} items sit on a wall line, so which room they serve is not known.`);
        if (f.hidden) unknown.push(`${f.hidden} items are on hidden layers. They are checked like the rest.`);
        out.push(...unknown.map((text) => el('p', { className: 'note', textContent: text })));
      }
      const asked = Object.entries(d.facts).filter(([, v]) => v === 'unknown').map(([k]) => ({ fuel: 'fuel-burning equipment', garage: 'an attached garage', suite: 'a separate suite' }[k]));
      if (asked.length) out.push(el('p', { className: 'note', textContent: `Not yet answered under “About this house”: ${asked.join(', ')}.` }));
      return out;
    }

    function review() {
      const out = [];
      const old = Advice.outdated(found.floors, design());
      if (old.length) out.push(el('h3', { textContent: `Check again: ${old.length} accepted ${old.length === 1 ? 'item' : 'items'}` }),
        el('ul', {}, ...old.map((o) => el('li', {}, button(`${floorName(o.floor)}: something round this item changed after you accepted it.`, () => go(o.floor, o.at))))));
      for (const [result, title] of Object.entries(Rules.RESULTS)) {
        const list = found.findings.filter((f) => f.result === result);
        if (!list.length) continue;
        const items = el('ul', {}, ...list.map((f) => {
          return el('li', { className: `assist-${result}` }, f.at ? button('', () => go(f.floor, f.at)) : el('div', {}));
        }));
        [...items.children].forEach((li, i) => {
          const f = list[i], rule = Rules.get(f.rule);
          li.firstChild.append(el('span', { textContent: (f.floor && found.floors.length > 1 ? `${floorName(f.floor)}: ` : '') + sentence(f.text) }),
            el('small', { textContent: `${Rules.CATEGORIES[f.category]}${rule && rule.article ? `, article ${rule.article}` : ''}` }));
        });
        const head = `${title} (${list.length})`;
        if (['meets', 'passed', 'not-applicable', 'not-assessed'].includes(result)) out.push(el('details', {}, el('summary', { textContent: head }), items));
        else out.push(el('h3', { textContent: head }), items);
      }
      out.push(el('p', { className: 'note', textContent: `Checked against unverified summaries of the ${Rules.pack.editions.join(' and the ')}. No rule here has been verified against the code text. This is a planning aid, not a code review or a permit approval.` }));
      return out;
    }

    function accept(proposals, options) {
      const d = design();
      let got = Advice.apply(host.floors(), proposals, d, { ...options, evaluate: host.options() });
      if (!got.ok && got.added && !options.bulk && root.confirm(`This would add:\n\n${got.added.map((f) => `• ${sentence(f.text)}`).join('\n')}\n\nAccept it anyway?`)) {
        got = Advice.apply(host.floors(), proposals, d, { ...options, allowNew: true, evaluate: host.options() });
      }
      if (!got.ok) {
        host.say(got.added ? `Nothing was changed. This would cause: ${sentence(got.added[0].text)}` : got.skipped.length && !got.applied.length && proposals.length === got.skipped.length ? 'Those need approving one at a time.' : got.reason);
        return;
      }
      view.focus = '';
      host.apply(got.floors);
      const left = got.skipped.length ? ` ${got.skipped.length} left for you to approve one at a time.` : '';
      host.say(`${got.applied.length === 1 ? 'Accepted' : `Accepted ${got.applied.length} changes`}. Undo puts it back.${left}`);
    }

    function approve(p) {
      if (p.locked && !root.confirm('This item is locked. Change it anyway?')) return;
      if (p.arch && !p.locked && !root.confirm(`This changes the building itself: ${p.title.toLowerCase()}. Approve it?`)) return;
      accept([p], { allowLocked: p.locked });
    }

    function card(p) {
      const line = (label, text) => el('p', {}, el('b', { textContent: `${label}: ` }), text);
      const tags = [Advice.LEVELS[p.level], p.provisional && 'Provisional', p.arch && 'Changes the building', p.locked && 'Locked', p.conflicts && 'Pick one'].filter(Boolean);
      const actions = el('div', { className: 'assist-actions' },
        button('Show on plan', () => { view.focus = p.key; view.preview = true; $('assist-preview').checked = true; go(p.floor, p.at); host.draw(); }),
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
      return el('li', { className: 'assist-card' },
        el('h4', { textContent: p.title }),
        el('p', { className: 'assist-tags' }, ...tags.map((t) => el('span', { textContent: t }))),
        line('Now', sentence(p.exists)), line('Gap', p.gap), line('Change', p.change), line('Why', p.why),
        el('details', {}, el('summary', { textContent: 'Basis, trade-offs and cost' }),
          line('Based on', `${p.basis.rule} (${p.basis.status === 'guideline' ? 'design guideline' : p.basis.status})${p.basis.article ? `, article ${p.basis.article}` : ''}. ${p.basis.source}`),
          line('In favour', p.pros), line('Against', p.cons), line('Cost', p.cost), line('Energy', p.energy)),
        actions);
    }

    function recommend() {
      const out = [];
      if (found.note) out.push(el('p', { textContent: found.note }));
      const list = found.list;
      if (!list.length && !found.note) out.push(el('p', { textContent: 'Nothing to suggest from the checks built so far. Layout ideas arrive with each module.' }));
      if (found.withheld) out.push(el('p', { className: 'note', textContent: `${found.withheld} ideas would change what is already drawn, so “Complete missing components” leaves them out.` }));
      const bulk = (some) => some.filter((p) => !p.arch && !p.statement && !p.locked && !p.conflicts);
      if (bulk(list).length > 1) out.push(button(`Accept all ${bulk(list).length}`, () => accept(list, { bulk: true }), { className: 'primary' }));
      for (const [id, name] of Advice.MODULES) {
        const mine = list.filter((p) => p.module === id);
        if (!mine.length) continue;
        out.push(el('h3', { textContent: `${name} (${mine.length})` }));
        if (bulk(mine).length > 1) out.push(button(`Accept these ${bulk(mine).length}`, () => accept(mine, { bulk: true })));
        out.push(el('ul', {}, ...mine.map(card)));
      }
      const rejected = design().rejected.length;
      if (rejected) out.push(button(`Bring back ${rejected} rejected`, () => setDesign({ rejected: [] }), { className: 'quiet' }));
      return out;
    }

    function render() {
      if (!found) return;
      results.replaceChildren(...(view.tab === 'analyze' ? summary() : view.tab === 'recommend' ? recommend() : review()));
      host.draw();
    }

    /* ---------- on the plan ---------- */

    /* Suggested changes on the floor being drawn: what goes in red dashes, what comes in green. */
    function paint(ctx, px) {
      if (panel.hidden || view.tab !== 'recommend' || !view.preview || !found) return;
      const here = host.floorId();
      const floor = found.floors.find((f) => f.id === here);
      if (!floor) return;
      ctx.save();
      for (const p of found.list) {
        if (view.focus && p.key !== view.focus) continue;
        for (const o of p.ops) {
          if (o.floor !== here) continue;
          const old = o.id && floor.elements.find((e) => e.id === o.id);
          const next = o.op === 'add' || o.op === 'replace' ? o.element : o.op === 'move' ? { ...old, ...o.to } : o.op === 'modify' ? { ...old, ...o.set } : null;
          if (old && o.op !== 'modify') { ctx.setLineDash([6 * px, 4 * px]); host.stroke(ctx, old, '#c0392b', 2.5 * px); }
          if (next) { ctx.setLineDash([]); host.stroke(ctx, next, '#2e7d4f', 3 * px); }
        }
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(p.at.x, p.at.y, 13 * px, 0, Math.PI * 2);
        ctx.strokeStyle = '#2e7d4f';
        ctx.lineWidth = 2 * px;
        ctx.stroke();
      }
      ctx.restore();
    }

    /* ---------- opening, closing, keeping up ---------- */

    function refresh() {
      if (panel.hidden) return;
      renderSetup();
      if (view.tab) { clearTimeout(timer); timer = setTimeout(() => analyse(render), 150); }
    }
    function open() { panel.hidden = false; renderSetup(); if (view.tab) show(view.tab); host.draw(); }
    function close() { panel.hidden = true; run++; host.draw(); }

    for (const b of panel.querySelectorAll('[data-tab]')) b.addEventListener('click', () => show(b.dataset.tab));
    $('assist-close').addEventListener('click', close);
    $('assist-preview').addEventListener('change', (e) => { view.preview = e.target.checked; host.draw(); });

    let seen = '';
    return {
      open, close, paint,
      isOpen: () => !panel.hidden,
      changed: refresh,
      // a different selection changes what "this room" and "lock" mean
      picked(key) { if (key !== seen) { seen = key; if (!panel.hidden) renderSetup(); } },
    };
  }

  root.Assist = { mount };
})(this);
