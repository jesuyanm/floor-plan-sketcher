/* The whole house laid out together: lights first, then the switches that work them, then outlets, then alarms,
   each seeing what came before. What comes out is one suggestion for each room and system, and what is measured
   for comparing one design level with another. Nothing here changes the plan. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const W = need('./walls.js', 'Walls');
  const Analysis = need('./analysis.js', 'Analysis');
  const S = need('./spatial.js', 'Spatial');
  const Lighting = need('./lighting.js', 'Lighting');
  const Outlets = need('./outlets.js', 'Outlets');
  const Controls = need('./controls.js', 'Controls');
  const Stairs = need('./stairs.js', 'Stairs');
  const Alarms = need('./alarms.js', 'Alarms');
  const Network = need('./network.js', 'Network');
  const Electric = need('./electric.js', 'Electric');

  const TIERS = { budget: 'Economical', balanced: 'Balanced', premium: 'Premium' };
  // rough allowances for a fitting installed, in dollars: placeholders to replace with real quotes, never a price
  const COSTS = { recessed: 130, flush: 110, pendant: 220, island: 380, chandelier: 500, under: 150, vanity: 180, sconce: 170, panel: 160, track: 220, flood: 150, lamp: 90, tablelamp: 60,
    switch: 70, switch3: 110, dimmer: 110, smart: 190, sensor: 140, datajack: 120, tvjack: 120, accesspoint: 250, netcabinet: 300, doorbell: 220, camera: 300, outlet: 80, outlet2: 100, gfci: 120, outlet240: 300, flooroutlet: 250, smoke: 90, codetector: 130 };
  const SYSTEMS = { lighting: 'Lighting', controls: 'Switches', outlets: 'Outlets', alarms: 'Alarms', network: 'Network and low voltage' };
  const OF = { lighting: (e) => !!Lighting.spec(e) && !['lamp', 'tablelamp'].includes(Lighting.spec(e).kind), controls: (e) => /^(switch|switch3|dimmer)$/.test(e.style || ''),
    outlets: (e) => /^(outlet|outlet2|gfci|outlet240|flooroutlet)$/.test(e.style || ''), alarms: (e) => Alarms.isSmoke(e) || Alarms.isCo(e),
    network: (e) => Network.DEVICE.test(e.style || '') };
  const costOf = (e, costs) => { const spec = Lighting.spec(e), key = spec ? spec.kind : e.smart ? 'smart' : e.sensor ? 'sensor' : e.dim ? 'dimmer' : e.style; return costs[key] ?? COSTS[key] ?? 0; };

  /* How much each suggested piece matters, one by one: 'required' only where a requirement read in the code asks for
     it, 'likely' where an unverified summary of the code does, then 'recommended' and 'optional'. */
  const NEEDS = { required: 'Required', likely: 'Likely required, not verified', recommended: 'Recommended', optional: 'Optional' };
  const LIT = ['kitchen', 'bedroom', 'living', 'laundry', 'dining', 'bathroom', 'hall', 'mechanical', 'garage']; // NBC Alberta 9.34.2
  function needs(system, add, { space, lit = false, switched = false, convenience = false }) {
    const out = new Map(), is = (level, why) => ({ level, why });
    const rooms = space ? [space.use, ...space.zones.map((z) => z.use)] : [], asked = rooms.some((u) => LIT.includes(u));
    let first = false;
    // the fitting that carries a required room is a ceiling one where there is one
    const main = system === 'lighting' && space && asked && !lit ? add.find((e) => Lighting.spec(e).group === 'general') || add.find((e) => Lighting.spec(e).kind !== 'under') : null;
    for (const e of add) {
      let got = is('recommended', 'Good practice, not a code requirement.');
      if (convenience) got = is('optional', 'For convenience.');
      else if (system === 'alarms') got = is('required', 'NBC Alberta 9.10.19 (smoke) and 9.32.3.9 (carbon monoxide).');
      else if (system === 'lighting') {
        if (!space) got = is('required', 'A light at each entrance (NBC Alberta 9.34.2.1).');
        else if (e === main) got = is('required', 'This room needs a light (NBC Alberta 9.34.2).');
        else if (Lighting.spec(e).group.startsWith('accent')) got = is('optional', 'Extra light for atmosphere or reading.');
        else got = is('recommended', 'Brings the room up to a comfortable level. The code does not set one.');
      } else if (system === 'controls') {
        const general = (e.controls || 'general').split(',').some((g) => g.startsWith('general') || g.startsWith('task'));
        if (!space) got = is('required', 'The entrance light is switched from inside (NBC Alberta 9.34.2).');
        else if (asked && !switched && !first && general) { first = true; got = is('required', 'A wall switch for this room’s light (NBC Alberta 9.34.2).'); }
        else if (e.style === 'switch3' && space.kinds.includes('hall')) got = is('likely', 'Lights along a way through, switched from both ends (required for stairs: NBC Alberta 9.34.2.3).');
        else got = is('recommended', 'Saves walking across the room. Not a code requirement.');
      } else if (system === 'outlets') got = is('likely', 'Outlet spacing and protection come from an unverified summary of the electrical code.');
      else if (system === 'network') got = is('optional', 'For convenience.');
      out.set(e.id, got);
    }
    return out;
  }

  const nameOf = (room, i) => room.name || (room.use ? Analysis.USES[room.use] : room.open ? 'Open area' : `Room ${i + 1}`);

  const surveys = new WeakMap(); // one look at a floor serves the review and every suggestion for it
  /* Each room of a floor with the ground, walls and doorways a layout needs. */
  function survey(floors, index, usual = W.DEFAULT) {
    const key = floors[index].elements, known = surveys.get(key);
    if (known && known.usual === usual && known.name === floors[index].name) return known;
    const model = Analysis.floorModel(floors, index, usual), elements = model.elements, rooms = model.rooms;
    const stairs = elements.filter((e) => e.c && e.type === 'stairs');
    const spaces = rooms.map((room, i) => {
      const pts = S.ground(room, rooms, elements, usual);
      const zones = S.zones(room, pts);
      const kinds = [...new Set(zones.map((z) => z.use))];
      let use = room.use, from = room.from;
      if (!use && zones.length === 1 && zones[0].use) [use, from] = [zones[0].use, 'its size and contents'];
      if (!use && stairs.some((e) => S.roomOf(e.c, rooms) === room)) [use, from] = ['hall', 'its stairs'];
      const ways = S.doorways(room, rooms, elements, usual);
      if (!use && zones.length === 1 && ways.length >= 3) [use, from] = ['hall', 'its many doorways'];
      // a large space with several things done in it is open plan, whatever one of them it was taken for
      const open = zones.length > 1;
      if (open && room.from !== 'chosen' && room.from !== 'name') [use, from] = ['', 'open plan'];
      if (!open) zones[0].use = use;
      let runs = null; // walls are walked only when a layout needs them
      const info = { id: room.id, room, use, from, open, pts, zones, kinds, ways, get runs() { return (runs = runs || S.runs(room, rooms, elements, usual)); } };
      info.name = nameOf({ name: room.name, use, open }, i);
      return info;
    }).filter((x) => x.pts.length >= 5);
    // two rooms of one name are told apart
    const seen = new Map();
    for (const x of spaces) { const n = (seen.get(x.name) || 0) + 1; seen.set(x.name, n); if (n > 1) x.name = `${x.name} ${n}`; }
    let shade = null; // the tall pieces that cast shadows, found when light is first estimated
    const out = { model, elements, rooms, spaces, stairs, usual, name: floors[index].name, height: model.height || 2.7,
      get shade() { return (shade = shade || Lighting.blockers(elements, out.height)); } };
    surveys.set(key, out);
    return out;
  }

  const inSpace = (s, space) => (e) => e.c && S.roomOf(e.c, s.rooms) === space.room;

  const inSpaceOf = (s, el) => (space) => S.roomOf(el.c, s.rooms) === space.room;

  /* Is each space lit and switched? For the review. */
  function audit(floors, index, usual) {
    const s = survey(floors, index, usual), out = [];
    for (const space of s.spaces) {
      const here = s.elements.filter(inSpace(s, space)), lights = here.filter((e) => Lighting.spec(e)), at = space.pts[Math.floor(space.pts.length / 2)];
      if (space.use === 'outdoor' || space.pts.length < 25) continue;
      const say = (rule, text) => out.push({ rule, text: `${space.name}: ${text}`, at: { x: at.x, y: at.y }, level: 'tip', ids: [], room: space.id });
      if (!lights.length) { say('light-none', 'no light fitting is drawn.'); continue; }
      const low = space.zones.map((z) => ({ z, avg: Lighting.lux(z.pts, lights, s.height, space.pts.length * 0.04, s.shade).avg, want: Lighting.TARGET[z.use] ?? 120 }))
        .filter((x) => x.avg < x.want * 0.6);
      if (low.length) say('light-low', `about ${Math.round(low[0].avg)} lux${space.open ? ` in the ${(Analysis.USES[low[0].z.use] || 'open').toLowerCase()} part` : ''}, under the ${low[0].want} usually wanted.`);
      if (!s.elements.some((e) => e.c && OF.controls(e) && Controls.served(e, s.rooms) === space.room) && space.ways.length) say('switch-none', 'it has lights but no switch.');
    }
    switching(s, out);
    for (const v of Alarms.judge({ spaces: s.spaces, elements: s.elements, height: s.height })) out.push({ rule: 'alarm-place', text: `An alarm is badly placed: ${v.why}.`, at: { x: v.el.c.x, y: v.el.c.y }, level: 'tip', ids: [v.el.id], room: null });
    return out;
  }

  /* Do the switches reach every light, and can a stair be switched from both ends? */
  function switching(s, out) {
    const { uncovered, idle } = Controls.coverage(s.elements, s.rooms), say = (rule, text, at, ids, room) => out.push({ rule, text, at: { x: at.x, y: at.y }, level: 'tip', ids, room });
    const switches = s.elements.filter((e) => e.c && OF.controls(e));
    for (const space of s.spaces) {
      const here = inSpace(s, space);
      if (!switches.some((e) => Controls.served(e, s.rooms) === space.room)) continue; // a room with no switch at all is said once
      const dark = uncovered.filter(here);
      if (dark.length) say('switch-cover', `${space.name}: no switch is linked to ${dark.length === 1 ? 'one light' : `${dark.length} lights`} (${[...new Set(dark.map((l) => (l.item || l.style).split(',')[0].toLowerCase()))].join(', ')}).`, dark[0].c, dark.map((l) => l.id), space.room.id);
    }
    for (const sw of idle) {
      const space = s.spaces.find((x) => Controls.served(sw, s.rooms) === x.room);
      if (space) say('switch-idle', `${space.name}: a switch is not linked to any light on the plan.`, sw.c, [sw.id], space.room.id);
    }
    for (const sw of switches) if (sw.lift > 0 && (sw.lift < 0.9 || sw.lift > 1.4)) say('switch-reach', `A switch is ${sw.lift.toFixed(2)} m up; 1.0 to 1.2 m is easy to reach.`, sw.c, [sw.id], null);
  }

  const REACH = { switch: 1.05, outlet: 0.45 }; // metres from the floor to the middle

  /* What a set of floors has in it, for comparing one design with another. */
  function measure(floors, usual, prefs = {}) {
    const costs = { ...COSTS, ...(prefs.costs || {}) };
    const out = { lighting: 0, controls: 0, outlets: 0, alarms: 0, network: 0, cost: 0, watts: 0, kwh: 0, rooms: 0, lit: 0 };
    floors.forEach((floor, index) => {
      const s = survey(floors, index, usual);
      for (const e of s.elements) {
        const system = e.c && Object.keys(OF).find((k) => OF[k](e));
        if (!system) continue;
        out[system] += 1;
        out.cost += costOf(e, costs);
      }
      for (const space of s.spaces) {
        if (space.use === 'outdoor' || space.pts.length < 25) continue;
        const lights = s.elements.filter(inSpace(s, space)).filter((e) => Lighting.spec(e));
        const watts = lights.reduce((n, e) => n + Lighting.spec(e).watts, 0);
        out.watts += watts;
        out.kwh += (watts * (Lighting.HOURS[space.use] ?? 2) * 365) / 1000;
        // an open room counts once, and only if each part of it is lit
        const lit = space.zones.every((z) => Lighting.lux(z.pts, lights, s.height, space.pts.length * 0.04, s.shade).avg >= (Lighting.TARGET[z.use] ?? 120) * 0.7);
        out.rooms += 1;
        out.lit += lit ? 1 : 0;
      }
    });
    out.kwh = Math.round(out.kwh);
    return out;
  }

  /* Everything electrical on the plan, room by room, one line per kind of fitting: what a supplier or electrician is
     asked to price. `added` are the ids of pieces only suggested, so they are told apart from what is drawn. */
  function schedule(floors, usual, prefs = {}, added = new Set()) {
    const costs = { ...COSTS, ...(prefs.costs || {}) }, rows = [];
    floors.forEach((floor, index) => {
      const s = survey(floors, index, usual), done = new Set();
      const take = (name, pieces, light) => {
        const lines = new Map();
        for (const e of pieces) {
          const system = Object.keys(OF).find((k) => OF[k](e));
          if (!system) continue;
          done.add(e.id);
          const item = e.item || e.name || e.style, status = added.has(e.id) ? 'Suggested' : 'On the plan', key = `${system}|${item}|${status}`;
          const line = lines.get(key) || lines.set(key, { floor: floor.name, room: name, system: SYSTEMS[system], item, status, quantity: 0, each: costOf(e, costs), cost: 0, lux: '', wanted: '' }).get(key);
          line.quantity += 1;
          line.cost += line.each;
          if (system === 'lighting' && light) Object.assign(line, light);
        }
        rows.push(...[...lines.values()].sort((a, b) => a.system.localeCompare(b.system) || a.item.localeCompare(b.item)));
      };
      for (const space of s.spaces) {
        const here = s.elements.filter((e) => inSpace(s, space)(e) && !done.has(e.id)), lights = here.filter((e) => Lighting.spec(e));
        const light = space.pts.length >= 25 && space.use !== 'outdoor' ? {
          lux: Math.round(Lighting.lux(space.pts, lights, s.height, space.pts.length * 0.04, s.shade).avg),
          wanted: Math.max(...space.zones.map((z) => Lighting.TARGET[z.use] ?? 120)),
        } : null;
        take(space.name, here, light);
      }
      take('Outside or on a wall line', s.elements.filter((e) => e.c && !done.has(e.id)));
    });
    return rows;
  }

  /* Estimated light over one floor, for drawing: [{ x, y, lux, want }]. */
  function lightMap(floors, index, usual) {
    const s = survey(floors, index, usual);
    return s.spaces.filter((x) => x.use !== 'outdoor').flatMap((space) => {
      const lights = s.elements.filter(inSpace(s, space)).filter((e) => Lighting.spec(e));
      return space.zones.flatMap((z) => {
        const want = Lighting.TARGET[z.use] ?? 120, { values } = Lighting.lux(z.pts, lights, s.height, space.pts.length * 0.04, s.shade);
        return z.pts.map((p, i) => ({ x: p.x, y: p.y, lux: values[i], want }));
      });
    });
  }

  function describe(add) {
    const tally = new Map();
    for (const e of add) tally.set(e.item, (tally.get(e.item) || 0) + 1);
    return [...tally].map(([name, n]) => `${n} × ${name.split(',')[0].toLowerCase()}`).join(', ');
  }

  /* Suggestions for every room of the floors asked for. `opts`: { usual, tier, prefs, mode, facts, systems, floors } */
  function packages(floors, opts) {
    const { tier = 'balanced', mode = 'audit', facts = {}, prefs = {}, usual } = opts;
    const costs = { ...COSTS, ...(prefs.costs || {}) };
    const out = [];
    floors.forEach((floor, index) => {
      if (opts.floors && !opts.floors.includes(floor.id)) return;
      const s = survey(floors, index, usual), wanted = (k) => (opts.systems ? opts.systems.includes(k) : k !== 'network'); // networking is only offered when asked for
      // a redesign starts from the house without the system being redrawn
      const redo = mode === 'redesign';
      const base = redo ? s.elements.filter((e) => !Object.keys(OF).some((k) => wanted(k) && OF[k](e))) : s.elements;
      const planned = [];
      const push = (system, space, add, more = {}) => {
        const gone = redo && space ? s.elements.filter((e) => OF[system](e) && inSpace(s, space)(e)) : [];
        if (!add.length && !gone.length && !more.ops) return;
        const here = space ? s.elements.filter(inSpace(s, space)) : [];
        const need = needs(system, add, { space, convenience: !!(more.card && more.card.convenience),
          lit: here.some((e) => Lighting.spec(e) && !['lamp', 'tablelamp', 'under'].includes(Lighting.spec(e).kind) && !gone.includes(e)), switched: here.some((e) => OF.controls(e) && !gone.includes(e)) });
        // easier reach, if asked for: switches lower and the low outlets higher. A choice of ours, not a code figure
        if (prefs.reach === 'easy') add = add.map((e) => (/^(switch|switch3|dimmer)$/.test(e.style) ? { ...e, lift: REACH.switch }
          : /^(outlet|gfci)$/.test(e.style) && (e.lift ?? 0.3) < REACH.outlet ? { ...e, lift: REACH.outlet } : e));
        const ops = more.ops || [...gone.map((e) => ({ op: 'remove', floor: floor.id, id: e.id })),
          ...add.map((e) => ({ op: 'add', floor: floor.id, element: { ...e, layerName: system === 'lighting' ? 'Lighting' : 'Electrical' }, need: need.get(e.id) }))];
        const watts = add.reduce((n, e) => n + (Lighting.spec(e) ? Lighting.spec(e).watts : 0), 0);
        const hours = space ? Lighting.HOURS[space.use] ?? 2 : 4, cost = add.reduce((n, e) => n + costOf(e, costs), 0);
        const at = (add[0] && add[0].c) || more.at || (space && space.pts[Math.floor(space.pts.length / 2)]);
        const assumptions = [...(more.assumptions || [])];
        if (space && space.from !== 'chosen' && space.from !== 'name') assumptions.push(space.open ? 'Treated as open plan, divided by where the furniture stands.' : space.use ? `Taken to be a ${(Analysis.USES[space.use] || space.use).toLowerCase()} from ${space.from}. Change “This room is used as” if not.` : 'This room’s use is not known, so it is treated as a general room. Name it for a better layout.');
        out.push({
          key: more.key || `${system}:${floor.id}:${space ? space.id : 'outside'}`, module: system, floor: floor.id, floorName: floor.name, room: space ? space.id : null, roomName: space ? space.name : 'Outside',
          at: { x: at.x, y: at.y }, target: null, ops, count: add.length, cost, watts, kwh: Math.round((watts * hours * 365) / 100) / 10, redo: redo && gone.length > 0, assumptions, ...more.card,
          title: more.title || `${space ? space.name : 'Outside'}: ${SYSTEMS[system].toLowerCase()}`,
          change: more.change || `${gone.length ? `Take out ${gone.length} and place` : 'Add'} ${describe(add)}.`,
        });
      };

      if (wanted('lighting')) {
        for (const space of s.spaces) {
          if (space.use === 'outdoor') continue;
          const here = base.filter(inSpace(s, space)), drawn = here.filter((e) => Lighting.spec(e));
          // the lights already there are judged first: the layout counts them as they should end up
          const verdicts = redo ? [] : Lighting.judge({ lights: drawn, elements: s.elements, pts: space.pts, height: s.height, room: space.room });
          const fixed = new Map(verdicts.filter((v) => v.verdict === 'move' || v.verdict === 'remove').map((v) => [v.el, v]));
          const have = drawn.flatMap((e) => { const v = fixed.get(e); return !v ? [e] : v.verdict === 'move' ? [{ ...e, ...v.to }] : []; });
          for (const v of mode === 'complete' ? [] : fixed.values()) {
            const what = (v.el.item || v.el.style || 'light').split(',')[0].toLowerCase();
            push('lighting', space, [], { key: `lighting:fix:${floor.id}:${v.el.id}`, at: v.el.c, title: `${space.name}: ${v.verdict === 'move' ? 'move' : 'take out'} a ${what}`,
              change: v.verdict === 'move' ? `Move the ${what} to where it can do its work.` : `Take out the ${what}.`,
              ops: [v.verdict === 'move' ? { op: 'move', floor: floor.id, id: v.el.id, to: v.to } : { op: 'remove', floor: floor.id, id: v.el.id }],
              card: { why: [v.why], gap: `The ${what} on the plan cannot work well where it is: ${v.why}.`, own: true } });
          }
          const unsure = verdicts.filter((v) => v.verdict === 'confirm').map((v) => `Confirm the ${(v.el.item || v.el.style || 'light').split(',')[0].toLowerCase()} on the plan: ${v.why}.`);
          const add = [], why = [], before = [], after = [], wants = [];
          const area = space.pts.length * 0.04, blocked = [...s.stairs, ...here.filter((e) => e.type === 'column')];
          // the parts where work is done come first and walkways last, so light spilling from one is counted in the next
          const kept = verdicts.filter((v) => v.verdict === 'keep' || v.verdict === 'confirm').length;
          const zones = [...space.zones].sort((a, b) => (Lighting.TARGET[b.use] ?? 120) - (Lighting.TARGET[a.use] ?? 120));
          for (const zone of zones) {
            const got = Lighting.layout({ room: space.room, zone, area, open: space.open, height: s.height, tier, prefs, have: [...have, ...add], blocked, elements: s.elements, usual: s.usual });
            // an open room is switched area by area
            add.push(...(space.open ? got.add.map((e) => ({ ...e, light: { ...e.light, group: `${e.light.group}-${zone.use}` } })) : got.add));
            why.push(...got.why);
            unsure.push(...got.confirm || []);
            if (got.target) wants.push({ zone, want: got.target });
          }
          let clear = 0; // what tall pieces take away
          for (const { zone, want } of wants) {
            const got = Lighting.lux(zone.pts, [...have, ...add], s.height, area, s.shade).avg;
            before.push(Lighting.lux(zone.pts, have, s.height, area, s.shade).avg);
            after.push({ lux: got, want });
            clear += Lighting.lux(zone.pts, [...have, ...add], s.height, area).avg - got;
          }
          planned.push(...add);
          const avg = (list) => Math.round(list.reduce((a, b) => a + b, 0) / Math.max(1, list.length));
          push('lighting', space, add, { card: { luxBefore: avg(before), luxAfter: avg(after.map((a) => a.lux)), luxWanted: avg(after.map((a) => a.want)) },
            assumptions: [...new Set(unsure), ...(kept ? [`Keeps ${kept} light${kept > 1 ? 's' : ''} already drawn.`] : []), ...(wants.length && clear / wants.length > 12 ? [`Tall pieces shade the working height: about ${Math.round(clear / wants.length)} lux less than in an empty room.`] : []), `Light levels assume usual LED fittings and a ${s.height.toFixed(2)} m ceiling; they are estimates, not a photometric study.`] });
        }
      }

      if (wanted('controls')) {
        for (const space of s.spaces) {
          const items = base.filter(inSpace(s, space));
          // the primary bedroom is the one so named, or else the largest
          const beds = s.spaces.filter((x) => x.use === 'bedroom');
          const primary = space.use === 'bedroom' && (beds.some((x) => /primary|master/i.test(x.name)) ? /primary|master/i.test(space.name) : beds.every((x) => x.pts.length <= space.pts.length));
          const ctx = { room: space.room, rooms: s.rooms, elements: base, usual: s.usual, use: space.use, tier, items, planned, runs: space.runs, ways: space.ways, prefs, primary };
          const got = Controls.layout(ctx);
          // the card adds standard switches; an upgrade is offered beside them, on only if it was asked for
          const swaps = {}, kinds = new Set();
          let extra = 0;
          const plain = got.add.map(({ upgrade, ...piece }) => {
            if (!upgrade) return piece;
            const better = Controls.upgraded(piece, upgrade);
            swaps[piece.id] = { off: piece, on: better };
            kinds.add({ dimmer: 'a dimmer', smart: 'a smart switch', sensor: 'an occupancy sensor' }[upgrade]);
            extra += costOf(better, costs) - costOf(piece, costs);
            return piece;
          });
          planned.push(...plain);
          const upgrade = kinds.size ? { label: `${[...kinds].join(' and ')} in place of the standard switch`, cost: extra, chosen: (!!prefs.controls && prefs.controls !== 'standard') || kinds.has('an occupancy sensor'), swaps } : null;
          // the code asks for a wall switch in these rooms; dimming is never part of that
          const asked = ['kitchen', 'bedroom', 'living', 'dining', 'bathroom', 'hall', 'laundry', 'mechanical'].includes(space.use);
          push('controls', space, plain, { card: { why: got.why, upgrade, required: asked ? 'A wall switch for a light in this room (NBC Alberta 9.34.2.2). The rest is convenience.' : '' }, assumptions: got.notes });
          if (mode === 'audit') {
            for (const m of Controls.moves(ctx)) {
              push('controls', space, [], { key: `controls:move:${m.el.id}`, title: `${space.name}: move a switch`, change: 'Move the switch to the handle side of the door.', at: m.el.c,
                ops: [{ op: 'move', floor: floor.id, id: m.el.id, to: m.to }], card: { why: [m.why], gap: `A switch on the plan is awkward to use: ${m.why}.`, own: true } });
            }
          }
        }
      }

      if (wanted('outlets')) {
        for (const space of s.spaces) {
          const items = base.filter(inSpace(s, space));
          const got = Outlets.layout({ room: space.room, rooms: s.rooms, elements: base, usual: s.usual, use: space.use, tier, items, runs: space.runs, planned });
          planned.push(...got.add, ...got.extra);
          push('outlets', space, got.add, { card: { why: got.why }, assumptions: got.notes });
          push('outlets', space, got.extra, { key: `outlets:extra:${floor.id}:${space.id}`, title: `${space.name}: convenience outlets`, card: { why: got.extraWhy, convenience: true } });
        }
        for (const v of mode === 'audit' ? Outlets.judge({ rooms: s.rooms, elements: base, usual: s.usual, spaces: s.spaces }) : []) {
          const space = s.spaces.find(inSpaceOf(s, v.el));
          if (!v.to || !space) continue;
          push('outlets', space, [], { key: `outlets:fix:${floor.id}:${v.el.id}`, at: v.el.c, title: `${space.name}: move an outlet`, change: 'Move the outlet to open wall.',
            ops: [{ op: 'move', floor: floor.id, id: v.el.id, to: v.to }], card: { why: [v.why], gap: `An outlet on the plan cannot be used: ${v.why}.`, own: true, convenience: true } });
        }
      }

      if (wanted('alarms')) {
        const given = s.spaces.map((x) => ({ ...x, pts: x.pts }));
        // an alarm drawn where it cannot do its work is offered a better place, approved on its own
        for (const v of mode === 'audit' ? Alarms.judge({ spaces: given, elements: base, height: s.height }) : []) {
          if (!v.to) continue;
          const space = s.spaces.find(inSpaceOf(s, v.el));
          push('alarms', space, [], { key: `alarms:fix:${floor.id}:${v.el.id}`, at: v.el.c, title: `${space ? space.name : 'Alarm'}: move an alarm`, change: 'Move the alarm to a clear place on the ceiling.',
            ops: [{ op: 'move', floor: floor.id, id: v.el.id, to: { c: { x: v.to.x, y: v.to.y } } }], card: { why: [v.why], gap: `An alarm on the plan is badly placed: ${v.why}.`, own: true } });
        }
        for (const got of Alarms.layout({ spaces: given, rooms: s.rooms, elements: base, planned, facts, height: s.height, usual: s.usual })) {
          planned.push(...got.add);
          push('alarms', got.space, got.add, { card: { why: got.why }, assumptions: got.notes });
        }
      }

      if (wanted('network')) {
        // one cabinet for the house: on the lowest floor that has a room for it
        const home = floors.findIndex((f, i) => survey(floors, i, usual).spaces.some((x) => ['mechanical', 'laundry', 'closet', 'garage', 'office'].includes(x.use)));
        const has = floors.some((f) => f.elements.some((e) => e.style === 'netcabinet'));
        const outsideDoors = floor.id !== 'g' ? [] : S.openingsOf(s.elements).filter((d) => d.type === 'door' && d.style !== 'garage').flatMap((d) => {
          const u = G.unit(G.sub(d.b, d.a)), n = { x: -u.y, y: u.x }, mid = G.mid(d.a, d.b);
          const sides = [1, -1].map((k) => S.roomOf(G.add(mid, G.mul(n, k * (s.usual / 2 + 0.2))), s.rooms));
          const k = sides[0] && !sides[1] ? -1 : sides[1] && !sides[0] ? 1 : 0;
          return k ? [{ door: d, mid, n: G.mul(n, k), room: sides[k > 0 ? 1 : 0], usual: s.usual }] : [];
        });
        for (const got of Network.layout({ spaces: s.spaces, rooms: s.rooms, elements: base, planned, height: s.height, tier, cabinet: !has && index === home, outsideDoors })) {
          planned.push(...got.add);
          push('network', got.space, got.add, { card: { why: got.why, convenience: true }, assumptions: got.notes });
        }
      }

      // by the outside doors of the floor that is walked into, and a basement's own entrance
      const ground = floors.findIndex((f) => f.id === 'g'), over = index < ground ? survey(floors, ground, usual).rooms : null;
      if ((floor.id === 'g' || (over && over.length)) && (wanted('lighting') || wanted('outlets') || wanted('controls'))) {
        const outside = S.openingsOf(s.elements).filter((d) => d.type !== 'opening').flatMap((d) => {
          const u = G.unit(G.sub(d.b, d.a)), n = { x: -u.y, y: u.x }, mid = G.mid(d.a, d.b);
          const sides = [1, -1].map((k) => S.roomOf(G.add(mid, G.mul(n, k * (s.usual / 2 + 0.2))), s.rooms));
          const k = sides[0] && !sides[1] ? -1 : sides[1] && !sides[0] ? 1 : 0;
          // below ground, only a door that comes out past the floor above: others open to a space not drawn
          return k && !(over && S.roomOf(G.add(mid, G.mul(n, k * (s.usual / 2 + 0.3))), over)) ? [{ d, u, n: G.mul(n, k), room: sides[k > 0 ? 1 : 0] }] : [];
        });
        const lit = [], powered = [];
        for (const { d, u, n } of outside) {
          // beside the door on the side where the wall goes on: never past the end of the house
          const beside = (out) => {
            for (const [end, way] of [[d.b, 1], [d.a, -1]]) {
              const p = G.add(G.add(end, G.mul(n, s.usual / 2)), G.mul(u, way * out));
              if (S.roomOf(G.add(p, G.add(G.mul(n, -(s.usual + 0.2)), G.mul(u, way * 0.1))), s.rooms)) return p;
            }
            return null;
          };
          const lamp = beside(0.3), plug = beside(0.8) || beside(0.3);
          if (lamp && wanted('lighting') && !base.some((e) => e.c && Lighting.spec(e) && G.dist(e.c, G.projectOnSegment(e.c, d.a, d.b).point) < 1.2 && !S.roomOf(e.c, s.rooms))) lit.push({ ...S.onWall('Sconce, opal globe', lamp, n, { lift: 1.8 }), light: { group: 'accent' } });
          if (plug && wanted('outlets') && tier !== 'budget' && !base.some((e) => e.c && OF.outlets(e) && G.dist(e.c, d.b) < 2 && !S.roomOf(e.c, s.rooms))) powered.push(S.onWall('Outdoor outlet, weatherproof GFCI', plug, n, { lift: 0.45 }));
        }
        push('lighting', null, lit, { card: { why: ['a light by each outside door, to find the lock and be seen'] } });
        push('outlets', null, powered, { card: { why: ['a weatherproof outlet by the outside doors, for the yard and for decorations'] } });
        if (wanted('controls')) {
          planned.push(...lit);
          const got = Controls.outside({ doors: outside.map(({ d, n, room }) => ({ door: d, mid: G.mid(d.a, d.b), n, room })), rooms: s.rooms, elements: base, planned, usual: s.usual });
          push('controls', null, got.add, { card: { why: got.why }, assumptions: got.notes });
        }
      }
    });
    return out;
  }

  /* The same room lit the other way, to choose between: { kind, label, ops, count, cost, watts, lux } or null. */
  function alternative(floors, opts, proposal) {
    const name = (o) => (o.element || {}).item || '';
    const mine = proposal.ops.filter((o) => o.op === 'add' && /^(Recessed light|Flush mount)/.test(name(o)));
    if (!mine.length) return null;
    const kind = mine.some((o) => name(o) === 'Recessed light') ? 'flush' : 'recessed';
    const got = packages(floors, { ...opts, systems: ['lighting'], floors: [proposal.floor], prefs: { ...opts.prefs, ceilingLights: kind } }).find((p) => p.key === proposal.key);
    if (!got || !got.count) return null;
    return { kind, label: kind === 'flush' ? 'surface-mounted fittings' : 'recessed lights', ops: got.ops, count: got.count, cost: got.cost, watts: got.watts, lux: got.luxAfter };
  }

  const Design = { REACH, alternative, NEEDS, needs, TIERS, COSTS, SYSTEMS, OF, costOf, survey, audit, packages, measure, schedule, lightMap };
  if (typeof module !== 'undefined' && module.exports) module.exports = Design;
  else root.Design = Design;
})(this);
