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
  const Design = need('./design.js', 'Design');
  const S = need('./spatial.js', 'Spatial');
  const Controls = need('./controls.js', 'Controls');
  const Lighting = need('./lighting.js', 'Lighting');
  const Space = need('./space.js', 'Space');
  const Services = need('./services.js', 'Services');
  const Fit = need('./fit.js', 'Fit');
  const Mechroom = need('./mechroom.js', 'Mechroom');

  const MODULES = [['alarms', 'Smoke and CO alarms', true], ['outlets', 'Electrical outlets', true], ['lighting', 'Lighting', true], ['controls', 'Switches', true],
    ['code', 'Building code review', true], ['space', 'Space', true], ['network', 'Networking and low voltage', true], ['services', 'Plumbing and mechanical', true]];
  const MODES = { audit: 'Improve what I have', complete: 'Only add what is missing', redesign: 'Redesign the chosen systems' };
  const PROFILES = Design.TIERS;
  const LEVELS = { required: 'Required by code', code: 'Likely required by code (not verified)', recommended: 'Recommended', optional: 'Optional', verify: 'Needs confirming' };
  const RANK = { code: 0, alarms: 0, outlets: 1, lighting: 2, controls: 3, network: 4, services: 5, space: 6 };
  // what holds the house up or shapes it: never changed along with other things
  const BUILDING = ['wall', 'room', 'curve', 'door', 'sliding', 'opening', 'window', 'column', 'stairs', 'lift', 'floorover'];
  const STAIR = /^(lstairs|winder)$/;
  const isBuilding = (el) => !!el && (BUILDING.includes(el.type) || STAIR.test(el.style || ''));

  const ZONES = { '': 'Not known', 4: 'Zone 4', 5: 'Zone 5', 6: 'Zone 6', '7A': 'Zone 7A', '7B': 'Zone 7B', 8: 'Zone 8' };
  const zoneOf = (design) => design.zone || (design.jurisdiction === 'edmonton' ? '7A' : '');

  /* Gas and other fuels are asked apart; the checks that matter only ask whether anything burns fuel. A plan that
     answered the one older question keeps its answer until the new ones are given. */
  function fuels(gas, solid, fuel, garage, suite) {
    const burns = gas === 'yes' || solid === 'yes' ? 'yes' : gas === 'no' && solid === 'no' ? 'no' : gas === 'unknown' && solid === 'unknown' ? fuel : 'unknown';
    return { gas, solid, fuel: burns, garage, suite };
  }

  /* The project's own settings for the assistant, safe to read from any file. */
  function clean(data) {
    const d = data && typeof data === 'object' ? data : {}, facts = d.facts || {};
    const answer = (v) => (v === 'yes' || v === 'no' ? v : 'unknown');
    return {
      profile: PROFILES[d.profile] ? d.profile : { code: 'budget', luxury: 'premium' }[d.profile] || 'balanced', mode: MODES[d.mode] ? d.mode : 'audit',
      facts: fuels(answer(facts.gas), answer(facts.solid), answer(facts.fuel), answer(facts.garage), answer(facts.suite)),
      zone: ZONES[d.zone] ? d.zone : '', // the climate zone, when it is not the usual one for the place
      permitDate: /^\d{4}-\d{2}-\d{2}$/.test(d.permitDate) ? d.permitDate : '',
      jurisdiction: Rules.pack.JURISDICTIONS[d.jurisdiction] ? d.jurisdiction : 'edmonton',
      lights: ['auto', 'actual'].includes(d.lights) ? d.lights : 'hybrid', // which lights the 3D view shows
      // what changed at each issue of the drawings
      revisions: (Array.isArray(d.revisions) ? d.revisions : []).filter((r) => r && typeof r.note === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date)).slice(-20).map((r) => ({ date: r.date, note: r.note.slice(0, 200) })),
      mech: Mechroom.clean(d.mech), mechRoom: typeof d.mechRoom === 'string' ? d.mechRoom : '',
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

  const marks = new WeakMap();
  const written = (elements) => marks.get(elements) || marks.set(elements, hash(JSON.stringify(elements.map(plain)))).get(elements);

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
    // a whole floor is written out once, however many suggestions rest on it
    const beside = [floors[i - 1], floors[i + 1]].map((f) => (f ? [f.height, f.slab || 0, written(f.elements)] : null));
    const own = here === floor.elements ? written(here) : hash(JSON.stringify(here.map(plain)));
    return hash(JSON.stringify([floor.height, floor.slab || 0, own, beside, { fuel: design.facts.fuel, garage: design.facts.garage, suite: design.facts.suite }, design.permitDate, Rules.pack.editions,
      // added only when not the usual place, so what was accepted before is not called stale
      ...(design.jurisdiction === 'other' ? ['other'] : []), ...(design.zone ? [design.zone] : [])]));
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

  const WORDS = {
    lighting: { gap: 'This room needs more light, or light in the right place.', why: 'So you can see what you are doing, without dark corners.', pros: 'Comfortable, even light where it is used.', cons: 'More fittings to buy, wire and keep clean. Recessed lights need room above the ceiling and careful air sealing under an attic.' },
    controls: { gap: 'Its lights have no switch where you would reach for one.', why: 'You should never cross a dark room to turn a light on.', pros: 'Lights are worked from the way in.', cons: 'Every extra switch adds wire and labour.' },
    outlets: { gap: 'Outlets are missing for the walls, counters or appliances here.', why: 'Avoids extension cords and keeps water and power apart.', pros: 'Power where furniture and appliances go.', cons: 'Every outlet adds cost, and each one in an outside wall has to be sealed.' },
    alarms: { gap: 'An alarm is missing where people sleep or on this storey.', why: 'An alarm is what wakes you in a fire or a gas leak.', pros: 'Early warning.', cons: 'Needs power, testing and replacement about every ten years.' },
    network: { gap: 'No cable or device is drawn for this.', why: 'Cable is cheap to run while the walls are open and dear afterwards.', pros: 'A dependable connection where it is used.', cons: 'More to buy and terminate. Wireless alone may be enough for you.' },
  };
  const joined = (list) => (list && list.length ? `${list.join('; ')}.` : '');

  /* Puts the optional upgrade into a suggestion's pieces, or takes it out. */
  function withUpgrade(ops, upgrade, chosen = upgrade.chosen) {
    upgrade.chosen = chosen;
    for (const o of ops) if (o.op === 'add' && upgrade.swaps[o.element.id]) o.element = { ...(chosen ? upgrade.swaps[o.element.id].on : upgrade.swaps[o.element.id].off), layerName: o.element.layerName };
    return upgrade;
  }

  // fittings that can stand in for one another, offered when a person wants a different one
  const SWAPS = [['Recessed light', 'Flush mount, frosted dome, builder basic'], ['Pendant, opal globe', 'Chandelier, two lit halo rings']];
  const swapsFor = (item) => SWAPS.find((list) => list.includes(item)) || null;

  /* The pieces of one suggestion chosen one by one: `skip` leaves an added piece out, `use` puts another fitting in
     its place. What was first suggested is kept, so either can be taken back. */
  function choose(proposal, id, { skip, use }) {
    proposal.all = proposal.all || proposal.ops;
    proposal.skip = proposal.skip || new Set();
    if (skip !== undefined) proposal.skip[skip ? 'add' : 'delete'](id);
    if (use) {
      proposal.all = proposal.all.map((o) => {
        if (o.op !== 'add' || o.element.id !== id) return o;
        const old = o.element, piece = S.make(use, old.c, { angle: old.angle || 0 });
        const height = use === 'Recessed light' ? (old.lift || 0) + (old.item === 'Recessed light' ? 0 : 0.11) : old.item === 'Recessed light' ? old.lift - 0.11 : old.lift;
        return { ...o, element: { ...piece, id, lift: height, ...(old.light ? { light: old.light } : {}), layerName: old.layerName } };
      });
    }
    proposal.ops = proposal.all.filter((o) => !(o.op === 'add' && proposal.skip.has(o.element.id)));
    return proposal;
  }

  // pieces that are fixed to the face of a wall, and so slide along walls when moved
  const WALLED = (e) => /^(outlet|outlet2|gfci|outlet240|switch|switch3|dimmer|datajack|tvjack|panel|doorbell)$/.test(e.style || '') || /^(sconce|vanity)$/.test((Lighting.spec(e) || {}).kind);
  /* Where a suggested piece would stand if put down at `point`: on the nearest wall face when it belongs on one. */
  function snapped(floors, floorId, element, point, usual) {
    if (!WALLED(element)) return { c: { x: point.x, y: point.y }, angle: element.angle || 0 };
    const s = Design.survey(floors, floors.findIndex((f) => f.id === floorId), usual);
    let best = null;
    for (const room of s.rooms) {
      for (const face of S.facesNear(room, s.elements, s.usual)) {
        const on = G.projectOnSegment(point, face.a, face.b).point, d = G.dist(point, on);
        if (!best || d < best.d) best = { d, c: G.add(on, G.mul(face.n, element.h / 2)), angle: Math.atan2(-face.n.x, face.n.y) };
      }
    }
    return best ? { c: best.c, angle: best.angle } : { c: element.c, angle: element.angle || 0 };
  }
  /* Puts a suggested piece somewhere else before it is accepted, with either choice of upgrade going with it. */
  function place(proposal, id, at) {
    for (const o of [...(proposal.all || []), ...proposal.ops]) if (o.op === 'add' && o.element.id === id) o.element = { ...o.element, ...at };
    const swap = proposal.upgrade && proposal.upgrade.swaps[id];
    if (swap) { swap.on = { ...swap.on, ...at }; swap.off = { ...swap.off, ...at }; }
    return proposal;
  }
  /* What is wrong with where a suggested piece now stands, in a sentence, or ''. */
  function illPlaced(floors, floorId, element, usual) {
    const s = Design.survey(floors, floors.findIndex((f) => f.id === floorId), usual), height = s.height;
    const room = S.roomOf(element.c, s.rooms), kind = (Lighting.spec(element) || {}).kind;
    if (kind === 'under') return s.elements.some((e) => e.c && S.isWallCab(e) && S.away(element.c, e) < 0.3) ? '' : 'There is no upper cabinet above it there.';
    if (WALLED(element)) {
      const n = { x: -Math.sin(element.angle || 0), y: Math.cos(element.angle || 0) }, lift = element.lift > 0 ? element.lift : 0.4;
      const got = Fit.wallSpot(G.sub(element.c, G.mul(n, element.h / 2)), n, { elements: s.elements, ceiling: height, low: lift - 0.05, high: lift + 0.05 });
      return got.ok ? '' : `It is shut behind something there: ${got.by[0].why}.`;
    }
    if (!room) return 'It is outside every room there.';
    if (Lighting.CEILING_KINDS.includes(kind) || /^(smoke|codetector|accesspoint)$/.test(element.style || '')) {
      const got = Fit.ceilingSpot(element.c, { elements: s.elements, ceiling: height, room });
      if (!got.ok) return `That spot is taken: ${got.by[0].why}.`;
    }
    return '';
  }

  /* Copies of the suggestions holding only what a requirement, verified or likely, asks for: piece by piece, and
     without any optional upgrade. A change that is not an added piece follows its card. */
  function essentials(list) {
    const asked = (o, p) => (o.need ? o.need.level === 'required' || o.need.level === 'likely' : p.level === 'required' || p.level === 'code');
    return list.flatMap((p) => {
      const ops = p.ops.filter((o) => asked(o, p)).map((o) => (p.upgrade && o.op === 'add' && p.upgrade.swaps[o.element.id] ? { ...o, element: { ...p.upgrade.swaps[o.element.id].off, layerName: o.element.layerName } } : o));
      return ops.length ? [{ ...p, ops }] : [];
    });
  }

  /* Dimmers the assistant placed earlier that today's choice would not: offered back as standard switches. */
  function plainer(floors, design, opts) {
    const prefs = opts.prefs || {}, want = prefs.controls || (design.profile === 'premium' ? 'selective' : 'standard');
    if (want !== 'standard') return [];
    return floors.filter((f) => !opts.floors || opts.floors.includes(f.id)).flatMap((floor) => floor.elements
      .filter((e) => e.c && e.design && !e.locked && (e.style === 'dimmer' || e.dim || e.smart || (e.sensor && !(prefs.sensorRooms || []).length)))
      .map((e) => {
        const { dim, smart, sensor, design: mark, ...rest } = e;
        const style = e.style === 'dimmer' ? 'switch' : e.style, item = style === 'switch3' ? 'Three-way switch' : 'Switch';
        return {
          key: `controls:plain:${e.id}`, kind: 'plain', module: 'controls', floor: floor.id, floorName: floor.name, room: (mark && mark.room) || null, roomName: '', at: e.c, target: e.id, finding: '',
          level: 'optional', title: 'A standard switch would do here', gap: 'An upgrade was accepted here before.', change: `Replace the ${(e.item || 'dimmer switch').toLowerCase()} with a standard one.`,
          why: 'Your lighting controls are set to standard switches.', pros: 'Costs less and is simpler.', cons: 'The light can no longer be dimmed or controlled that way.', exists: `${e.item || 'Dimmer switch'} on the plan.`,
          basis: { rule: 'Your preference', status: 'guideline', article: '', source: 'Dimming is not a code requirement.' }, assumptions: [], provisional: false, arch: false, locked: false, statement: false, redo: false, own: true,
          cost: 'Saves about $40 at the usual allowances.', costValue: 0, energy: 'No change.', watts: 0, kwh: 0, count: 0,
          ops: [{ op: 'replace', floor: floor.id, id: e.id, element: { ...rest, style, item } }], fp: context(floors, floor.id, (mark && mark.room) || null, design, e.id),
        };
      }));
  }

  /* The layouts drawn by the design modules, worded as suggestions. */
  function layouts(floors, findings, design, opts) {
    const got = Design.packages(floors, { usual: opts.usual, prefs: opts.prefs, tier: design.profile, mode: design.mode, facts: design.facts, systems: opts.systems, floors: opts.floors });
    // outside Alberta nothing read here is known to be required
    if (design.jurisdiction === 'other') for (const p of got) for (const o of p.ops) if (o.need && o.need.level === 'required') o.need = { ...o.need, level: 'likely' };
    return got.map((p) => {
      const words = WORDS[p.module];
      const faults = findings.filter((f) => f.module === p.module && f.floor === p.floor && f.room === p.room && ['violation', 'conflict', 'possible'].includes(f.result));
      const moving = p.ops.every((o) => o.op === 'move');
      // a fault found by a verified rule carries its article; anything else coded stays provisional
      const proven = moving || p.convenience ? null : faults.find((f) => f.result === 'violation'), rule = proven && Rules.get(proven.rule);
      const coded = !moving && !p.convenience && (faults.length > 0 || p.module === 'alarms');
      const level = proven ? 'required' : coded ? 'code' : p.room && !p.convenience ? 'recommended' : 'optional';
      const why = joined(p.why);
      return {
        key: p.key, kind: 'layout', module: p.module, floor: p.floor, room: p.room, roomName: p.roomName, floorName: p.floorName, at: p.at, target: null, finding: faults.length ? faults[0].key : '',
        level, title: p.title, own: !!p.own, gap: p.gap || (moving ? 'A switch is awkward to reach where it is.' : words.gap), change: p.change,
        why: why ? `${why.charAt(0).toUpperCase()}${why.slice(1)} ${words.why}` : words.why, pros: words.pros, cons: words.cons,
        exists: faults.length ? faults.slice(0, 2).map((f) => f.text).join(' ') : p.luxWanted ? `About ${p.luxBefore} lux now; ${p.luxWanted} is usually wanted; about ${p.luxAfter} after.` : p.gap ? p.gap : moving ? 'The switch is behind the door.' : 'None drawn yet.',
        basis: rule ? { rule: rule.title, status: rule.status, article: rule.article, source: rule.edition }
          : { rule: coded ? (p.module === 'alarms' ? 'Alarm placement' : 'Outlet and switch checks') : 'Design practice', status: coded ? 'unverified' : 'guideline', article: '',
            source: coded ? 'Unverified summary of the code; confirm with your electrician or inspector.' : 'Common residential design practice.' },
        assumptions: p.assumptions, provisional: coded && !proven, required: p.required || '', upgrade: p.upgrade ? withUpgrade(p.ops, p.upgrade) : null, arch: false, locked: p.ops.some((o) => o.id && (find(floors, o.floor, o.id) || {}).locked), statement: false, redo: !!p.redo,
        cost: p.cost ? `About $${p.cost.toLocaleString('en-CA')} installed, from rough allowances you can change. Not a quote.` : 'No new fittings.', costValue: p.cost,
        energy: p.watts ? `${p.watts} W of LED light, about ${p.kwh} kWh a year at usual hours.` : 'No change worth counting.', watts: p.watts, kwh: p.kwh, ops: p.ops, count: p.count,
        fp: context(floors, p.floor, p.room, design, null),
      };
    });
  }

  /* Better use of the space: furniture, storage, door swings and inside walls. */
  function arrangements(floors, design, opts, keep) {
    return Space.proposals(floors, { usual: opts.usual, only: opts.floors, len: opts.len, area: opts.area, keep }).map((p) => ({
      ...p, kind: 'space', module: 'space', target: null, finding: '', statement: false, redo: false, provisional: false,
      exists: p.gap, locked: p.ops.some((o) => o.id && (find(floors, o.floor, o.id) || {}).locked),
      basis: { rule: 'Design practice', status: 'guideline', article: '', source: 'Common residential design practice. Comfortable sizes are preferences, not code.' },
      cost: p.cost ? `About $${p.cost.toLocaleString('en-CA')} installed, a rough placeholder. Not a quote.` : p.arch ? 'Not known: get a price for the change.' : 'No cost.', costValue: p.cost,
      energy: 'No change.', watts: 0, kwh: 0, fp: context(floors, p.floor, p.room, design, null),
    }));
  }

  /* A mechanical room rearranged so its equipment can be worked on. */
  function equipment(floors, design, opts) {
    // a layout is only offered once something has been said about the equipment
    const asked = design.mechRoom || Object.values(design.mech || {}).some((v) => v !== 'unknown');
    const laid = asked ? Mechroom.proposals(floors, { usual: opts.usual, mech: design.mech, room: design.mechRoom, variant: opts.variant, only: opts.floors }) : [];
    return [...laid, ...Services.proposals(floors, { usual: opts.usual, only: opts.floors })].map((p) => ({
      ...p, kind: 'service', target: null, finding: '', statement: false, redo: false, provisional: false, exists: p.gap,
      locked: p.ops.some((o) => o.id && (find(floors, o.floor, o.id) || {}).locked),
      basis: { rule: 'Design practice', status: 'guideline', article: '', source: 'Planning clearances. The maker’s instructions and the codes decide.' },
      cost: p.alone ? 'Not known: equipment and installation need quotes.' : 'Not known: get a price for moving the connections.', costValue: 0, energy: 'No change.', watts: 0, kwh: 0, count: 0,
      fp: context(floors, p.floor, p.room, design, null),
    }));
  }

  function propose(floors, findings, design, opts = {}) {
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
        if (next) push(f, 'widen', door.id, { level: f.result === 'violation' ? 'required' : 'recommended', title: `Make this door ${f.fix.inches} in wide`, gap: 'The door is narrower than the width we check for.',
          change: `Widen the opening so the door is ${f.fix.inches} in.`, why: 'An easier way through, at the minimum width the code asks for.', pros: 'Room for furniture and people.',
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
    for (const p of layouts(floors, findings, design, opts)) all.set(p.key, p); // beside the fixes, the layouts
    if (!opts.systems || opts.systems.includes('controls')) for (const p of plainer(floors, design, opts)) all.set(p.key, p);
    if (!opts.systems || opts.systems.includes('space')) {
      // storage is not suggested in front of an outlet or switch that is being suggested
      const keep = [...all.values()].flatMap((p) => p.ops.filter((o) => o.op === 'add' && o.element.c && /^(outlet|gfci|outlet240|switch|switch3|dimmer)$/.test(o.element.style || '')).map((o) => ({ floor: o.floor, c: o.element.c })));
      for (const p of arrangements(floors, design, opts, keep)) all.set(p.key, p);
    }
    if (!opts.systems || opts.systems.includes('services')) for (const p of equipment(floors, design, opts)) all.set(p.key, p);
    const rejected = new Set(design.rejected);
    let list = [...all.values()].filter((p) => !rejected.has(p.key));
    let withheld = 0;
    if (design.mode === 'complete') { // what is drawn stays as it is: only gaps are filled
      const keep = list.filter((p) => p.ops.every((o) => o.op === 'add'));
      withheld = list.length - keep.length;
      list = keep;
    }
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
      if (o.op === 'add') {
        // lights and electrical pieces go on layers of their own, made when first needed
        const { layerName, ...element } = clone(o.element);
        let layer = element.layer;
        if (layerName) {
          let named = (floor.layers || []).find((l) => l.name === layerName);
          if (!named) { named = { id: `layer-${layerName.toLowerCase()}-${floor.id}`, name: layerName, visible: true, locked: false, opacity: 1 }; floor.layers = [...(floor.layers || []), named]; }
          layer = named.id;
        }
        list.push({ ...element, layer: layer || floor.active || ((floor.layers || [])[0] || {}).id });
      }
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
  // what a change must not bring about; comfort ideas do not stop it
  const FAULTS = ['violation', 'conflict', 'possible', 'recommendation', 'professional'];
  const COMFORT = ['light-none', 'light-low', 'switch-none', 'device-access'];

  /* Lights and switches can be accepted in either order. A light added after its switch joins it: a switch the
     assistant placed, in the same room and for the same layer of light, when no switch names the light yet. */
  function join(next, ops) {
    const fresh = new Set(ops.filter((o) => o.op === 'add').map((o) => o.element.id));
    if (!fresh.size) return next;
    return next.map((floor, index) => {
      if (!ops.some((o) => o.floor === floor.id && o.op === 'add')) return floor;
      const s = Design.survey(next, index);
      const switches = s.elements.filter((e) => e.c && /^(switch|switch3|dimmer)$/.test(e.style || ''));
      const named = new Set(switches.flatMap((e) => e.lights || []));
      const lights = s.elements.filter((e) => fresh.has(e.id) && Controls.wired(e) && !named.has(e.id));
      if (!lights.length) return floor;
      return { ...floor, elements: floor.elements.map((sw) => {
        if (!switches.some((x) => x.id === sw.id) || !sw.lights || !(sw.design || fresh.has(sw.id))) return sw;
        const room = Controls.served(sw, s.rooms), set = (sw.controls || 'general').split(',');
        const mine = room ? lights.filter((l) => S.roomOf(l.c, s.rooms) === room && set.includes(Lighting.spec(l).group)) : [];
        return mine.length ? { ...sw, lights: [...sw.lights, ...mine.map((l) => l.id)] } : sw;
      }) };
    });
  }

  /* Carries out proposals together. `bulk` is for "accept all": building changes, locked pieces, statements
     about the house and either-or choices are left out, to be approved one at a time. Nothing is applied if any proposal is out of date,
     two clash, or the result has a problem the plan did not have; `allowNew` lets one approval through anyway. */
  function apply(floors, proposals, design, { bulk = false, allowLocked = false, allowNew = false, evaluate = {} } = {}) {
    const skipped = [];
    const chosen = proposals.filter((p) => {
      const why = bulk && p.arch ? 'changes the building: approve it on its own'
        : bulk && p.alone ? 'a layout to look at first: approve it on its own'
        : bulk && p.statement ? 'a statement about your house: confirm it on its own'
          : bulk && p.conflicts ? 'one of two answers: choose it on its own'
          : bulk && p.redo ? 'it takes out what you drew: approve it on its own'
          : bulk && p.own ? 'it changes something you placed: approve it on its own'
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
    try { next = join(carry(floors, ops), ops); } catch (error) { return no(`Could not apply: ${error.message}.`); }
    // the same problem in the same room is not new because a wall moved it a little: counted, not placed
    const sign = (f) => `${f.rule}|${f.floor}|${f.ids.length ? [...f.ids].sort().join('+') : f.room || ''}`;
    const before = new Map();
    for (const f of Rules.evaluate(floors, design, evaluate)) if (FAULTS.includes(f.result)) before.set(sign(f), (before.get(sign(f)) || 0) + 1);
    // outlets are planned after furniture, so their unverified spacing does not hold a rearrangement back
    const later = chosen.every((p) => p.module === 'space') ? ['outlet-wall', 'outlet-hall', 'outlet-counter'] : [];
    // a room or door with no light is only checked once the floor has one: adding pieces cannot cause it
    const onlyAdds = ops.every((o) => o.op === 'add'), ABSENT = ['stair-switches', 'light-required', 'light-garage', 'light-entrance', 'switch-idle', 'switch-cover']; // or its light or switch is still to come
    const added = Rules.evaluate(next, design, evaluate).filter((f) => FAULTS.includes(f.result) && !COMFORT.includes(f.rule) && !(onlyAdds && ABSENT.includes(f.rule)) && !later.includes(f.rule) && !(before.get(sign(f)) > 0 && before.set(sign(f), before.get(sign(f)) - 1)));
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

  /* The plan as it is beside each design level carried out in full, measured the same way. */
  function compare(floors, design, opts = {}) {
    const faultsIn = (found) => found.filter((f) => ['violation', 'conflict', 'possible'].includes(f.result) && f.module !== 'space').length;
    const out = [{ id: 'now', name: 'Your plan now', ...Design.measure(floors, opts.usual, opts.prefs), faults: faultsIn(Rules.evaluate(floors, design, opts)), added: 0 }];
    for (const [id, name] of Object.entries(PROFILES)) {
      const d = { ...design, profile: id, rejected: [] };
      const list = propose(floors, Rules.evaluate(floors, d, opts), d, { ...opts, systems: ['lighting', 'controls', 'outlets', 'alarms'] }).list.filter((p) => !p.arch && !p.statement && !p.conflicts);
      const next = carry(floors, list.flatMap((p) => p.ops));
      out.push({ id, name, ...Design.measure(next, opts.usual, opts.prefs), faults: faultsIn(Rules.evaluate(next, d, opts)), added: list.reduce((n, p) => n + (p.costValue || 0), 0) });
    }
    return out;
  }

  const Advice = { ZONES, zoneOf, snapped, place, illPlaced, essentials, choose, swapsFor, withUpgrade, compare, MODULES, MODES, PROFILES, LEVELS, clean, context, propose, clashes, carry, apply, outdated, within, widened, isBuilding };
  if (typeof module !== 'undefined' && module.exports) module.exports = Advice;
  else root.Advice = Advice;
})(this);
