/* The mechanical room, laid out from what you say the house will have: each piece on a wall with room to work in
   front, the panel kept from water, a way out for the largest piece, and possible routes. Footprints are typical
   sizes, not a choice of equipment: nothing here sets a capacity, sizes a pipe or duct, or is a mechanical design. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  const Fit = need('./fit.js', 'Fit');
  const Design = need('./design.js', 'Design');

  /* What has to be known before equipment is placed. An unanswered question places nothing and is asked. */
  const QUESTIONS = {
    heat: { label: 'Heating', answers: { unknown: 'Not decided', furnace: 'Gas furnace', heatpump: 'Heat pump with an indoor air handler' }, ask: 'how the house is heated' },
    water: { label: 'Hot water', answers: { unknown: 'Not decided', tank: 'Storage tank', tankless: 'Tankless' }, ask: 'what heats the water' },
    vent: { label: 'Ventilation', answers: { unknown: 'Not decided', hrv: 'HRV (recovers heat)', erv: 'ERV (recovers heat and moisture)', none: 'Neither' }, ask: 'whether there is an HRV or ERV' },
    softener: { label: 'Water softener', answers: { unknown: 'Not decided', yes: 'Yes', no: 'No' }, ask: 'whether there is a water softener' },
    sink: { label: 'Utility sink', answers: { unknown: 'Not decided', yes: 'Yes', no: 'No' }, ask: 'whether there is a utility sink' },
    sump: { label: 'Sump pump', answers: { unknown: 'Not decided', yes: 'Yes', no: 'No' }, ask: 'whether there is a sump pump (the lot’s drainage decides)' },
  };
  const clean = (mech) => Object.fromEntries(Object.entries(QUESTIONS).map(([k, q]) => [k, mech && q.answers[mech[k]] ? mech[k] : 'unknown']));

  // the width kept in front to work, metres; the panel's is the usual 1 m
  const FRONT = 0.75, PANEL_FRONT = 1.0, DRY = 1.0;
  const style = (e) => e.style || '';
  const WET = /^(heater|tankless|softener|laundrysink|shutoff|sump)$/;

  /* The pieces wanted, in the order they are placed: [library name, the style that shows it is there, rules]. */
  function wanted(mech) {
    const list = [['Electrical panel', /^panel$/, { front: PANEL_FRONT, dry: true, lift: 1.0, wall: true }]];
    if (mech.water !== 'unknown') list.push(['Main water shutoff', /^shutoff$/, { outside: true, lift: 0.5, wall: true }]);
    if (mech.heat === 'furnace') list.push(['Furnace', /^furnace$/, {}]);
    if (mech.heat === 'heatpump') list.push(['Air handler', /^furnace$/, {}]);
    if (mech.water === 'tank') list.push(['Water heater', /^(heater|tankless)$/, { near: 'shutoff' }]);
    if (mech.water === 'tankless') list.push(['Tankless water heater', /^(heater|tankless)$/, { near: 'shutoff', lift: 1.2, wall: true, outside: true }]);
    if (mech.vent === 'hrv' || mech.vent === 'erv') list.push([mech.vent === 'hrv' ? 'Heat recovery ventilator (HRV)' : 'Energy recovery ventilator (ERV)', /^hrv$/, { outside: true, lift: 1.3, wall: true }]);
    if (mech.softener === 'yes') list.push(['Water softener', /^softener$/, { near: 'shutoff' }]);
    if (mech.sink === 'yes') list.push(['Laundry sink', /^(laundrysink)$/, { near: 'heater' }]);
    if (mech.sump === 'yes') list.push(['Sump pit', /^sump$/, { outside: true, front: 0.6 }]);
    return list;
  }

  /* The room meant: the one chosen, else one named or used as mechanical, else one that already holds the plant. */
  function find(floors, chosen, usual) {
    const all = floors.flatMap((floor, index) => Design.survey(floors, index, usual).spaces.map((space) => ({ floor, index, space })));
    return all.find((x) => x.space.id === chosen)
      || all.find((x) => x.space.use === 'mechanical')
      || all.find((x) => Design.survey(floors, x.index, usual).elements.some((e) => e.c && /^(furnace|heater)$/.test(style(e)) && S.roomOf(e.c, Design.survey(floors, x.index, usual).rooms) === x.space.room))
      || null;
  }

  // points over a w × h rectangle set against a wall at `p`, from `from` out to `to`
  const sample = (p, n, w, from, to) => {
    const t = { x: -n.y, y: n.x }, out = [];
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) out.push(G.add(G.add(p, G.mul(t, (i / 4 - 0.5) * w * 0.96)), G.mul(n, from + ((to - from) * j) / 4)));
    return out;
  };

  /* → { floor, room, roomName, add, notes, routes: [{ a, b, what }], missing, ask } or null when no room is known.
     `variant` 1 and 2 give other arrangements of the same pieces. */
  function layout(floors, { usual, mech, room: chosen, variant = 0 } = {}) {
    const answers = clean(mech), at = find(floors, chosen, usual);
    if (!at) return null;
    const s = Design.survey(floors, at.index, usual), { space, floor } = at, room = space.room;
    const inRoom = (p) => S.roomOf(p, s.rooms) === room;
    const here = s.elements.filter((e) => e.c && inRoom(e.c));
    const solids = here.filter((e) => Fit.solid(e) && !/^(rug|floorfill|drain|vent|returnvent)/.test(style(e)));
    const ways = space.ways, runs = space.runs;
    const spots = runs.flatMap((r) => r.pts.filter((q, i) => i % 2 === 0));
    // a wall with nothing inside beyond it is an outside wall
    const isOutside = (q) => !S.roomOf(G.add(q, G.mul(q.n, -(s.usual + 0.25))), s.rooms);
    const placed = [], notes = [], missing = [], routes = [];
    const ask = Object.entries(QUESTIONS).filter(([k]) => answers[k] === 'unknown').map(([, q]) => q.ask);
    const stands = (kind) => placed.find((e) => style(e) === kind) || here.find((e) => style(e) === kind);
    const wetThings = () => [...placed, ...here].filter((e) => WET.test(style(e)));

    for (const [name, is, how] of wanted(answers)) {
      if (here.some((e) => is.test(style(e)))) { notes.push(`The ${name.toLowerCase()} already in the room is kept where it is.`); continue; }
      const piece = S.make(name, { x: 0, y: 0 });
      const front = how.front || FRONT, options = [];
      for (const q of spots) {
        const n = q.n, c = G.add(q, G.mul(n, piece.h / 2 + 0.01));
        const body = sample(q, n, piece.w, 0.02, piece.h), clear = sample(q, n, Math.max(piece.w, how.dry ? 0.76 : piece.w), piece.h + 0.03, piece.h + front);
        const others = [...solids, ...placed];
        if (!body.every(inRoom) || !clear.every(inRoom)) continue;
        // nothing may stand where the piece goes; nothing solid may stand where a person works on it
        if (body.some((p) => others.some((e) => S.away(p, e) < 0.04))) continue;
        if (clear.some((p) => others.some((e) => !(e.lift > 1.9) && S.away(p, e) < 0.01))) continue;
        if (ways.some((w) => G.dist(c, w.mid) < 0.55 + piece.w / 2 || body.some((p) => G.dist(p, w.mid) < 0.6))) continue;
        if (how.dry && wetThings().some((e) => S.away(c, e) < DRY)) continue;
        if (!how.dry && WET.test(piece.style) && placed.some((e) => e.style === 'panel' && S.away(e.c, { ...piece, c }) === 0)) continue;
        if (WET.test(piece.style) && placed.some((e) => e.style === 'panel' && G.dist(e.c, c) < DRY + piece.w / 2)) continue;
        let score = 0;
        if (how.outside) score += isOutside(q) ? 0 : 4;
        if (how.near) { const other = stands(how.near); if (other) score += G.dist(c, other.c); }
        // back into corners first, leaving the middle of a wall for what comes later
        const corner = Math.min(...runs.flatMap((r) => (r.round ? [] : [r.pts[0], r.pts[r.pts.length - 1]])).map((p) => G.dist(p, q)), 3);
        score += corner * (variant === 1 ? -0.5 : 0.5);
        if (variant === 2) score += (c.x + c.y) * 0.4;
        options.push({ c, angle: Math.atan2(-n.x, n.y), score, q });
      }
      options.sort((a, b) => a.score - b.score || a.c.y - b.c.y || a.c.x - b.c.x);
      const best = options[0];
      if (!best) { missing.push(name); continue; }
      const made = { ...piece, c: best.c, angle: best.angle, ...(how.lift ? { lift: how.lift } : {}) };
      placed.push(made);
      if (how.outside && !isOutside(best.q)) notes.push(`The ${name.toLowerCase()} could not go on an outside wall, so its connection to outdoors or the service is longer.`);
    }
    // the drain goes in front of what can leak, on open floor
    if (!here.some((e) => style(e) === 'drain') && (stands('heater') || stands('softener') || stands('tankless'))) {
      const leaker = stands('heater') || stands('softener') || stands('tankless');
      const open = space.pts.filter((p) => [...solids, ...placed].every((e) => e.lift > 0.3 || S.away(p, e) > 0.15));
      const p = open.sort((a, b) => G.dist(a, leaker.c) - G.dist(b, leaker.c))[0];
      if (p) placed.push({ ...S.make('Floor drain', { x: p.x, y: p.y }), c: { x: p.x, y: p.y } });
    }

    // the way out: the widest piece against the narrowest door between this room and outside
    const big = [...placed, ...here].filter((e) => /^(furnace|heater|softener|hrv)$/.test(style(e))).sort((a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h))[0];
    if (big) {
      const need2 = Math.min(big.w, big.h) + 0.05, out = wayOut(s, room);
      const what = (big.item || big.style).toLowerCase();
      if (!out) notes.push('No door leads from this room to outside on this floor, so the way to replace equipment goes up a stair. Check the stair and its turns by hand.');
      else if (out.width < need2) notes.push(`The narrowest door on the way out is ${out.width.toFixed(2)} m and the ${what} needs about ${need2.toFixed(2)} m: it could not be replaced through it.`);
      else notes.push(`The ${what} fits through the doors on the way out; the narrowest is ${out.width.toFixed(2)} m.`);
    }

    // possible routes: straight lines to show what has to be connected, not where a pipe or duct will run
    const outdoors = (from, what) => {
      const q = spots.filter(isOutside).sort((a, b) => G.dist(a, from) - G.dist(b, from))[0];
      if (q) routes.push({ a: from, b: G.add(q, G.mul(q.n, -(s.usual + 0.2))), what });
      else notes.push(`This room has no outside wall: the ${what} has to run through other spaces or a chase.`);
    };
    const furnace = stands('furnace'), hrv = stands('hrv'), valve = stands('shutoff'), heater = stands('heater') || stands('tankless'), softener = stands('softener');
    if (furnace && furnace.item !== 'Air handler' && answers.heat === 'furnace') outdoors(furnace.c, 'combustion air and exhaust');
    if (hrv) outdoors(hrv.c, 'fresh air in and stale air out');
    if (valve && softener) routes.push({ a: valve.c, b: softener.c, what: 'cold water' });
    if (valve && heater) routes.push({ a: (softener || valve).c, b: heater.c, what: 'cold water' });
    if (heater) {
      const wet = s.elements.filter((e) => e.c && !inRoom(e.c) && (e.type === 'bath' || e.type === 'shower' || S.isSink(e)));
      if (wet.length) routes.push({ a: heater.c, b: G.centroid(wet.map((e) => e.c).concat(wet.length < 3 ? wet.map((e) => e.c) : [])), what: 'hot water to the fixtures' });
    }
    if (missing.length) notes.push(`No clear wall was left for: ${missing.join(', ').toLowerCase()}. The room is too small for everything with working space in front, or it needs a different door position.`);
    if (ask.length) notes.push(`Not yet placed until you say ${ask.join('; ')}.`);
    notes.push('Footprints are typical, not a selection. The installer and a mechanical designer set capacities, clearances, venting and routes.');
    return { floor: floor.id, floorName: floor.name, room: room.id, roomName: space.name, add: placed, notes: [...new Set(notes)], routes, missing, ask };
  }

  /* The narrowest door on the widest way from a room to outside, on this floor: { width } or null. */
  function wayOut(s, room) {
    const doors = S.openingsOf(s.elements).filter((d) => d.a && d.type !== 'window').map((d) => {
      const u = G.unit(G.sub(d.b, d.a)), n = { x: -u.y, y: u.x }, mid = G.mid(d.a, d.b);
      return { width: G.dist(d.a, d.b), rooms: [1, -1].map((k) => S.roomOf(G.add(mid, G.mul(n, k * (s.usual / 2 + 0.2))), s.rooms) || null) };
    });
    const best = new Map([[room, Infinity]]), queue = [room];
    let out = 0;
    while (queue.length) {
      const here = queue.shift();
      for (const d of doors) {
        const i = d.rooms.indexOf(here);
        if (i < 0) continue;
        const next = d.rooms[1 - i], width = Math.min(best.get(here), d.width);
        if (!next) out = Math.max(out, width);
        else if (width > (best.get(next) || 0)) { best.set(next, width); queue.push(next); }
      }
    }
    return out ? { width: out } : null;
  }

  /* The layout as one suggestion, or nothing when there is no room for it or nothing to add. */
  function proposals(floors, { usual, mech, room, variant, only } = {}) {
    const got = layout(floors, { usual, mech, room, variant });
    if (!got || !got.add.length || (only && !only.includes(got.floor))) return [];
    const need2 = { level: 'recommended', why: 'A layout to work from. It is not an engineered mechanical design.' };
    const names = got.add.map((e) => (e.item || e.style).split(',')[0].toLowerCase());
    return [{
      key: `services:layout:${got.floor}:${got.room}`, module: 'services', floor: got.floor, floorName: got.floorName, room: got.room, roomName: got.roomName,
      at: got.add[0].c, level: 'recommended', title: `${got.roomName}: equipment layout`, gap: 'The equipment for this house is not all placed.',
      change: `Add ${names.join(', ')}.`, why: 'Planned together so each piece can be reached and replaced, with the panel away from water.',
      pros: 'Shows early whether the room is big enough.', cons: 'Positions depend on the equipment chosen and the site services.',
      ops: got.add.map((e) => ({ op: 'add', floor: got.floor, element: { ...e, layerName: 'Mechanical' }, need: need2 })),
      assumptions: got.notes, routes: got.routes, alone: true, arch: false,
    }];
  }

  const Mechroom = { QUESTIONS, clean, wanted, find, layout, proposals };
  if (typeof module !== 'undefined' && module.exports) module.exports = Mechroom;
  else root.Mechroom = Mechroom;
})(this);
