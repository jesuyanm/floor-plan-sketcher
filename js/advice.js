/* Recommendations: made from findings, shown before anything changes, and applied all at once or not at all.
   An operation is add, move, remove, replace or modify on one element of one floor. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const Analysis = need('./analysis.js', 'Analysis');
  const Rules = need('./rules.js', 'Rules');
  const Electric = need('./electric.js', 'Electric');

  const MODULES = [['lighting', 'Lighting layout', false], ['outlets', 'Electrical outlets', true], ['controls', 'Switches and controls', true], ['alarms', 'Smoke and CO alarms', true],
    ['network', 'Networking and low voltage', false], ['services', 'Plumbing and mechanical', false], ['code', 'Building code review', true], ['space', 'Space efficiency', true]];
  const MODES = { audit: 'Audit and optimize', complete: 'Complete missing components', redesign: 'Redesign the chosen system' };
  const PROFILES = { code: 'Code minimum', budget: 'Budget residential', balanced: 'Balanced residential', premium: 'Premium or show home', luxury: 'Luxury residential', custom: 'My own preferences' };
  const LEVELS = { required: 'Required', recommended: 'Recommended', optional: 'Optional', verify: 'Needs confirming' };
  const RANK = { code: 0, alarms: 0, outlets: 1, controls: 1, space: 5 };
  // what holds the house up or shapes it: never changed along with other things
  const BUILDING = ['wall', 'room', 'curve', 'door', 'sliding', 'opening', 'window', 'column', 'stairs', 'lift', 'floorover'];
  const STAIR = /^(lstairs|winder)$/;
  const isBuilding = (el) => !!el && (BUILDING.includes(el.type) || STAIR.test(el.style || ''));

  /* The project's own settings for the assistant, safe to read from any file. */
  function clean(data) {
    const d = data && typeof data === 'object' ? data : {}, facts = d.facts || {};
    const answer = (v) => (v === 'yes' || v === 'no' ? v : 'unknown');
    return {
      profile: PROFILES[d.profile] ? d.profile : 'balanced', mode: MODES[d.mode] ? d.mode : 'audit',
      facts: { fuel: answer(facts.fuel), garage: answer(facts.garage), suite: answer(facts.suite) },
      permitDate: /^\d{4}-\d{2}-\d{2}$/.test(d.permitDate) ? d.permitDate : '',
      rejected: Array.isArray(d.rejected) ? d.rejected.filter((k) => typeof k === 'string').slice(0, 500) : [],
    };
  }

  /* ---------- has anything changed since? ---------- */

  function hash(text) {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  // the assistant's own stamps are not changes to the plan
  const plain = (el) => { const { design, ...rest } = el; return rest; };
  const touches = (a, ring) => [a.a, a.b].some((p) => p && M.distanceToEdges(p, ring, true) < 0.25);

  /* Everything that advice about a room rests on: the room, what is in it and on its walls, the floors above and
     below, what is known of the house and which code applies. With no room, or for the building itself, the floor. */
  function context(floors, floorId, roomId, design, target) {
    const i = floors.findIndex((f) => f.id === floorId);
    if (i < 0) return '';
    const floor = floors[i], room = roomId && floor.elements.find((e) => e.id === roomId);
    let here = floor.elements;
    if (room && !isBuilding(target && floor.elements.find((e) => e.id === target))) {
      const ring = M.ring(room);
      here = floor.elements.filter((e) => e === room || e.id === target || (e.c && e.type !== 'room' && G.pointInPolygon(e.c, ring)) || (e.a && touches(e, ring)));
    }
    const beside = [floors[i - 1], floors[i + 1]].map((f) => (f ? [f.height, f.slab || 0, f.elements.map(plain)] : null));
    return hash(JSON.stringify([floor.height, floor.slab || 0, here.map(plain), beside, design.facts, design.permitDate, Rules.pack.editions]));
  }

  /* ---------- what to suggest ---------- */

  const find = (floors, floorId, id) => ((floors.find((f) => f.id === floorId) || {}).elements || []).find((e) => e.id === id);
  const clone = (x) => JSON.parse(JSON.stringify(x));

  /* A door made `inches` wide: grown where its wall has room, from one end, the other or both. */
  function widened(elements, door, inches) {
    const u = G.unit(G.sub(door.b, door.a)), more = inches * 0.0254 - M.doorSize(door);
    const walls = M.wallSegments(elements);
    const others = elements.filter((e) => e !== door && M.OPENINGS.includes(e.type) && e.a && e.b);
    const fits = (a, b) => walls.some((w) => [a, b].every((p) => G.projectOnSegment(p, w.a, w.b).distance < 0.05)
      && !others.some((o) => [o.a, o.b].every((p) => G.projectOnSegment(p, w.a, w.b).distance < 0.05) && [0.1, 0.3, 0.5, 0.7, 0.9].some((t) => G.projectOnSegment(G.add(a, G.mul(G.sub(b, a), t)), o.a, o.b).distance < 0.02)));
    for (const [back, forth] of [[0, 1], [1, 0], [0.5, 0.5]]) {
      const a = G.sub(door.a, G.mul(u, more * back)), b = G.add(door.b, G.mul(u, more * forth));
      if (fits(a, b)) return { ...door, a, b };
    }
    return null;
  }

  const outletPiece = (el) => ({ ...el, style: 'gfci', gfci: 'yes', lift: Electric.height(el), ...(el.item ? { item: 'GFCI outlet' } : {}) });

  /* Proposals for what the findings can be put right with today. Returns { list, withheld, note }. */
  function propose(floors, findings, design) {
    if (design.mode === 'redesign') return { list: [], withheld: 0, note: 'No module can draw a complete alternative layout yet. Each gains it in its own phase.' };
    const all = new Map();
    const push = (finding, kind, target, more) => {
      const el = find(floors, finding.floor, target), key = `${finding.module}:${kind}:${target}`;
      if (!el || all.has(key)) return;
      const rule = Rules.get(finding.rule);
      all.set(key, {
        key, kind, module: finding.module, floor: finding.floor, room: finding.room, at: finding.at, target, finding: finding.key,
        basis: { rule: rule.title, status: rule.status, article: rule.article, source: rule.source }, provisional: rule.status !== 'verified',
        arch: isBuilding(el), locked: !!el.locked, statement: false, cost: 'Not known: no unit costs are set.', energy: 'No change expected.',
        exists: finding.text, fp: context(floors, finding.floor, finding.room, design, target), ...more,
      });
    };
    for (const f of findings) {
      if (f.rule === 'door-width' && f.fix) {
        const door = find(floors, f.floor, f.fix.id), floor = floors.find((x) => x.id === f.floor);
        const next = door && widened(floor.elements, door, f.fix.inches);
        if (next) push(f, 'widen', door.id, { level: 'recommended', title: `Make this door ${f.fix.inches} in wide`, gap: 'The door is narrower than the width we check for.',
          change: `Widen the opening so the door is ${f.fix.inches} in.`, why: 'An easier way through, and it passes our unverified width check.', pros: 'Room for furniture and people.',
          cons: 'Takes more wall; framing and the door order change.', adjust: { inches: f.fix.inches },
          ops: [{ op: 'modify', floor: f.floor, id: door.id, set: { a: next.a, b: next.b } }] });
      }
      if (f.rule === 'outlet-gfci' || f.rule === 'outlet-basin') {
        for (const id of f.ids) {
          const el = find(floors, f.floor, id);
          if (!el || !Electric.RECEPTACLE.test(el.style || '') || Electric.protection(el) === 'yes') continue;
          const unsure = Electric.protection(el) === 'unknown';
          if (unsure) push(f, 'protected', id, { level: 'verify', statement: true, title: 'It is already GFCI protected', gap: 'The plan does not say whether this outlet is protected.',
            change: 'Record that a breaker or an outlet upstream protects it.', why: 'A plain outlet symbol does not show how it is protected.', pros: 'Nothing to buy or move.',
            cons: 'Only confirm it if your electrician or the drawings say so.', ops: [{ op: 'modify', floor: f.floor, id, set: { gfci: 'yes' } }] });
          push(f, 'gfci', id, { level: unsure ? 'optional' : 'recommended', title: 'Use a GFCI outlet here', gap: unsure ? 'Protection near water is not shown.' : 'This outlet is marked as not protected.',
            change: 'Replace the outlet with a GFCI outlet in the same place.', why: 'Protects against shock near water.', pros: 'Protection is visible on the plan.',
            cons: 'Costs more than a plain outlet, and is not needed if a breaker already protects it.', ops: [{ op: 'replace', floor: f.floor, id, element: outletPiece(el) }] });
        }
      }
      if (f.rule === 'duplicate-device') {
        push(f, 'remove', f.ids[0], { level: 'recommended', title: 'Remove the second copy', gap: 'The same device is drawn twice.', change: 'Delete one of the two.',
          why: 'It would be counted and bought twice.', pros: 'Correct quantities.', cons: 'None, unless two were meant side by side.', ops: [{ op: 'remove', floor: f.floor, id: f.ids[0] }] });
      }
    }
    const rejected = new Set(design.rejected);
    let list = [...all.values()].filter((p) => !rejected.has(p.key));
    let withheld = 0;
    if (design.mode === 'complete') { // what is drawn stays as it is: only gaps are filled
      const keep = list.filter((p) => p.ops.every((o) => o.op === 'add'));
      withheld = list.length - keep.length;
      list = keep;
    }
    if (design.profile === 'code') list = list.filter((p) => p.basis.status !== 'guideline');
    list.sort((a, b) => (RANK[a.module] ?? 3) - (RANK[b.module] ?? 3));
    for (const [a, b] of clashes(list)) {
      a.conflicts = [...(a.conflicts || []), b.key];
      b.conflicts = [...(b.conflicts || []), a.key];
    }
    return { list, withheld, note: '' };
  }

  /* Pairs that cannot both be done: they change the same piece, or add two in one place. */
  function clashes(list) {
    const out = [];
    list.forEach((a, i) => {
      for (const b of list.slice(i + 1)) {
        const same = a.ops.some((x) => b.ops.some((y) => x.floor === y.floor && (x.op === 'add' || y.op === 'add'
          ? x.element && y.element && x.element.c && y.element.c && G.dist(x.element.c, y.element.c) < 0.1 && Math.abs((x.element.lift || 0) - (y.element.lift || 0)) < 0.1
          : x.id === y.id)));
        if (same) out.push([a, b]);
      }
    });
    return out;
  }

  /* ---------- doing it ---------- */

  /* The floors with these operations carried out. The floors given are left as they were. */
  function carry(floors, ops) {
    const next = floors.map((f) => ({ ...f }));
    for (const o of ops) {
      const floor = next.find((f) => f.id === o.floor);
      if (!floor) throw new Error('that floor is gone');
      const at = floor.elements.findIndex((e) => e.id === o.id);
      if (o.op !== 'add' && at < 0) throw new Error('that piece is gone');
      const list = floor.elements.slice();
      if (o.op === 'add') list.push({ ...clone(o.element), layer: o.element.layer || floor.active || (floor.layers[0] || {}).id });
      else if (o.op === 'remove') list.splice(at, 1);
      else if (o.op === 'replace') list[at] = { ...clone(o.element), id: o.id, layer: list[at].layer };
      else if (o.op === 'move') list[at] = { ...list[at], ...clone(o.to) };
      else if (o.op === 'modify') list[at] = { ...list[at], ...clone(o.set) };
      else throw new Error(`unknown operation ${o.op}`);
      floor.elements = list;
    }
    return next;
  }

  const lockedBy = (floors, p) => p.ops.some((o) => o.id && (find(floors, o.floor, o.id) || {}).locked);
  const FAULTS = ['violation', 'possible', 'recommendation', 'professional'];

  /* Carries out proposals together. `bulk` is for "accept all": building changes, locked pieces, statements
     about the house and either-or choices are left out, to be approved one at a time. Nothing is applied if any proposal is out of date,
     two clash, or the result has a problem the plan did not have; `allowNew` lets one approval through anyway. */
  function apply(floors, proposals, design, { bulk = false, allowLocked = false, allowNew = false, evaluate = {} } = {}) {
    const skipped = [];
    const chosen = proposals.filter((p) => {
      const why = bulk && p.arch ? 'changes the building: approve it on its own'
        : bulk && p.statement ? 'a statement about your house: confirm it on its own'
          : bulk && p.conflicts ? 'one of two answers: choose it on its own'
          : lockedBy(floors, p) && (bulk || !allowLocked) ? 'the piece is locked: approve it on its own' : '';
      if (why) skipped.push({ key: p.key, why });
      return !why;
    });
    const no = (reason, more = {}) => ({ ok: false, floors, applied: [], skipped, reason, ...more });
    if (!chosen.length) return no('Nothing to apply.');
    const stale = chosen.filter((p) => context(floors, p.floor, p.room, design, p.target) !== p.fp);
    if (stale.length) return no('The plan has changed since this was worked out. Run the analysis again.', { stale: stale.map((p) => p.key) });
    const clash = clashes(chosen);
    if (clash.length) return no('Two of these change the same thing. Choose one.', { clashes: clash.map(([a, b]) => [a.key, b.key]) });
    const ops = chosen.flatMap((p) => p.ops);
    let next;
    try { next = carry(floors, ops); } catch (error) { return no(`Could not apply: ${error.message}.`); }
    const before = new Set(Rules.evaluate(floors, design, evaluate).filter((f) => FAULTS.includes(f.result)).map((f) => f.key));
    const added = Rules.evaluate(next, design, evaluate).filter((f) => FAULTS.includes(f.result) && !before.has(f.key));
    if (added.length && !(allowNew && !bulk)) return no('This would cause a new problem.', { added });
    return { ok: true, floors: stamp(floors, next, chosen, design), applied: chosen.map((p) => p.key), skipped, added };
  }

  /* Each changed piece remembers what it was accepted against, so it can be marked for another look. */
  function stamp(before, after, chosen, design) {
    const marks = new Map();
    for (const p of chosen) for (const o of p.ops) if (o.op !== 'remove') marks.set(o.id || o.element.id, { key: p.key, room: p.room, level: p.level });
    // what was up to date before these changes has just been checked again with them
    const fine = new Set(before.flatMap((f) => f.elements.filter((e) => e.design && e.design.fp === context(before, f.id, e.design.room, design, e.id)).map((e) => e.id)));
    for (const [id, mark] of marks) fine.add(id);
    const marked = after.map((f) => ({ ...f, elements: f.elements.map((e) => (marks.has(e.id) ? { ...e, design: marks.get(e.id) } : e)) }));
    return marked.map((f) => ({ ...f, elements: f.elements.map((e) => (e.design && fine.has(e.id) ? { ...e, design: { ...e.design, fp: context(marked, f.id, e.design.room, design, e.id) } } : e)) }));
  }

  /* Accepted pieces whose surroundings have changed since. */
  const outdated = (floors, design) => floors.flatMap((f) => f.elements
    .filter((e) => e.design && e.design.fp !== context(floors, f.id, e.design.room, design, e.id)).map((e) => ({ floor: f.id, id: e.id, key: e.design.key, at: e.c || G.mid(e.a, e.b) })));

  /* Findings inside what was asked for: { kind: 'room'|'floor'|'floors'|'building', room, floor, floors }. */
  function within(findings, scope, model) {
    if (scope.kind === 'building') return findings;
    const floors = scope.kind === 'floors' ? scope.floors : [scope.floor];
    const here = findings.filter((f) => !f.floor || floors.includes(f.floor));
    if (scope.kind !== 'room') return here;
    const floor = model.floors.find((f) => f.id === scope.floor), room = floor && floor.rooms.find((r) => r.id === scope.room);
    if (!room) return [];
    const mine = new Set([room.id, ...room.items.map((e) => e.id), ...floor.elements.filter((e) => e.a && touches(e, room.ring)).map((e) => e.id)]);
    return findings.filter((f) => f.floor === scope.floor && (f.room === room.id || f.ids.some((id) => mine.has(id))));
  }

  const Advice = { MODULES, MODES, PROFILES, LEVELS, clean, context, propose, clashes, carry, apply, outdated, within, widened, isBuilding };
  if (typeof module !== 'undefined' && module.exports) module.exports = Advice;
  else root.Advice = Advice;
})(this);
