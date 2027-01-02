/* Switches: by the handle side of the way into a space. The base layout is standard switches, as few as work
   well; dimmers, smart switches and sensors are upgrades a person chooses, never part of the base. A second
   switching place is kept for halls, stairs and large rooms walked through. The link from a switch to its lights
   is by layer and room, not by wiring. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  const Lighting = need('./lighting.js', 'Lighting');
  const Placement = need('./placement.js', 'Placement');

  const SWITCH = /^(switch|switch3|dimmer)$/;
  // a group is a layer of light, and in an open room the area it is in: "task-kitchen"
  const GROUPS = { general: 'main lights', task: 'work lights', accent: 'accent lights' };
  const AREAS = { kitchen: 'kitchen', dining: 'dining', living: 'living area', hall: 'walkway', office: 'desk area', bedroom: 'sleeping area' };
  const layerOf = (group) => group.split('-')[0];
  const oneName = (group) => `${group.includes('-') ? `${AREAS[group.split('-')[1]] || 'other'} ` : ''}${GROUPS[layerOf(group)]}`;
  const nameOf = (groups) => [...new Set(groups.split(',').map(oneName))].join(' and ');

  /* Which lighting controls a person wants. Left unset, only Premium suggests any upgrade, and only a few. */
  const PREFS = { '': 'Default: standard switches (Premium adds selective dimmers)', standard: 'Standard switches only', selective: 'Selective dimmers', wherever: 'Dimmers wherever appropriate', smart: 'Smart lighting controls', custom: 'Custom' };
  const ROOMS = { living: 'Living room', dining: 'Dining room', primary: 'Primary bedroom', bedroom: 'Other bedrooms', kitchen: 'Kitchen', office: 'Office', hall: 'Halls', bathroom: 'Bathrooms' };
  const SENSORS = { closet: 'Closets', laundry: 'Laundry', garage: 'Garage', mechanical: 'Mechanical room', bathroom: 'Bathrooms' };

  /* The upgrade suggested for a room's switch, or ''. `layer` is the layer of light the switch works. */
  function upgradeFor({ prefs = {}, tier, use, layer, primary }) {
    // sensors are a choice of their own, whatever is chosen about dimming
    if ((prefs.sensorRooms || []).includes(use)) return 'sensor';
    const want = prefs.controls || (tier === 'premium' ? 'selective' : 'standard');
    const room = use === 'bedroom' && primary ? 'primary' : use;
    const lived = ['living', 'dining', 'primary', 'bedroom', 'kitchen', 'office', 'hall'].includes(room);
    const few = ['living', 'dining', 'primary'].includes(room) || (layer === 'accent' && lived);
    if (want === 'selective') return few ? 'dimmer' : '';
    if (want === 'wherever') return lived && layer !== 'task' ? 'dimmer' : '';
    if (want === 'smart') return lived && layer !== 'task' ? 'smart' : '';
    if (want === 'custom') return (prefs.dimRooms || []).includes(room) && layer !== 'task' ? 'dimmer' : '';
    return '';
  }
  // what the switch becomes with its upgrade; a three-way stays three-way
  const upgraded = (piece, kind) => {
    const three = piece.style === 'switch3';
    const name = { dimmer: 'dimmer switch', smart: 'smart switch', sensor: 'occupancy sensor switch' }[kind];
    return { ...piece, item: three ? `Three-way ${name}` : name.charAt(0).toUpperCase() + name.slice(1), ...(three ? {} : kind === 'dimmer' ? { style: 'dimmer' } : {}), [kind === 'dimmer' ? 'dim' : kind]: true };
  };
  const controlled = (e) => (e.controls || 'general').split(',');

  const served = (e, rooms) => (e.serves ? rooms.find((r) => r.id === e.serves) : S.roomOf(e.c, rooms));
  // a light that plugs in has its own switch; everything fixed needs one on the wall
  const wired = (l) => !!(l.c && Lighting.spec(l) && Lighting.spec(l).group !== 'lamp');

  /* Whether a switch works a light. The fixtures it names decide; a switch that names none still here goes by
     the layer of light and the room it serves. `here` are the ids of every light on the floor. */
  function works(sw, light, rooms, here) {
    if ((sw.lights || []).some((id) => here.has(id))) return sw.lights.includes(light.id);
    const room = served(sw, rooms);
    return !!room && controlled(sw).includes(Lighting.spec(light).group) && S.roomOf(light.c, rooms) === room;
  }

  /* Every fixed light and the switches that work it, the lights with none, and the switches that work nothing. */
  function coverage(elements, rooms) {
    const lights = elements.filter(wired), switches = elements.filter((e) => e.c && SWITCH.test(e.style || ''));
    const here = new Set(lights.map((l) => l.id));
    const by = new Map(lights.map((l) => [l.id, switches.filter((sw) => works(sw, l, rooms, here))]));
    return { by, uncovered: lights.filter((l) => !by.get(l.id).length), idle: switches.filter((sw) => !lights.some((l) => by.get(l.id).includes(sw))) };
  }

  /* Switches just inside the outside doors for the lights beyond the walls that have none.
     `doors` are { door, mid, n (out of the house), room }. */
  function outside({ doors, rooms, elements, planned, usual, prefs, tier }) {
    const all = [...elements, ...planned], add = [], why = [], notes = [];
    const dark = coverage(all, rooms).uncovered.filter((l) => !S.roomOf(l.c, rooms));
    const taken = all.filter((e) => e.c && SWITCH.test(e.style || '')).map((e) => e.c);
    const byDoor = new Map();
    for (const l of dark) {
      const near = doors.slice().sort((a, b) => G.dist(a.mid, l.c) - G.dist(b.mid, l.c))[0];
      if (near && G.dist(near.mid, l.c) < 4) byDoor.set(near, [...(byDoor.get(near) || []), l]);
      else notes.push('An outside light is far from every door, so no switch is placed for it. Add one where you want it.');
    }
    for (const [way, lights] of byDoor) {
      const room = way.room, into = G.mul(way.n, -1);
      const found = S.doorways(room, rooms, elements, usual).find((w) => w.door === way.door);
      const items = all.filter((e) => e.c && S.roomOf(e.c, rooms) === room);
      const at = found && spot({ ...found, n: found.n || into }, room, rooms, items, usual, taken, elements);
      if (!at) { notes.push('No clear place for a switch was found by an outside door. Place one by hand.'); continue; }
      const d = S.onWall('Switch', at.p, at.n, { lift: 1.2 });
      taken.push(d.c);
      add.push({ ...d, controls: 'accent', serves: room.id, lights: lights.map((l) => l.id) });
      why.push('a switch just inside the door for the light outside it');
    }
    return { add, why, notes };
  }

  /* Whether a place on a wall is hidden when one of the room's doors stands open. */
  const hidden = (c, ways, usual) => ways.some((w) => {
    if (!w.swings) return false;
    const hinge = w.jambs[1], past = G.dot(G.sub(c, hinge.p), hinge.out), off = Math.abs(G.dot(G.sub(c, hinge.p), w.n));
    return past > 0 && past < G.dist(w.door.a, w.door.b) && off < usual + 0.15;
  });

  /* Where a switch can stand by one doorway: at the handle side, clear of the frame and of any bath. */
  function spot(way, room, rooms, items, usual, taken, elements) {
    const ways = S.doorways(room, rooms, elements, usual);
    const baths = items.filter((e) => e.type === 'bath' || e.type === 'shower');
    let fallback = null; // on the trim or near a corner: only when nowhere better will do
    for (const jamb of way.jambs) {
      // the usual places first; last, a narrow strip right beside the frame, as between a door and a window
      for (const along of [0.18, 0.31, 0.44, 0.57, 0.7, 0.83, 0.96, 0.08, 0.1, 0.12, 0.05]) {
        const p = G.add(G.add(jamb.p, G.mul(jamb.out, along)), G.mul(way.n, usual / 2)), c = G.add(p, G.mul(way.n, 0.1));
        if (S.roomOf(c, rooms) !== room || taken.some((t) => G.dist(t, c) < 0.11) || hidden(c, ways, usual)) continue;
        if (!baths.every((b) => S.away(c, b) >= 1)) continue;
        if (S.roomOf(G.add(c, G.mul(jamb.out, usual / 2 + 0.02)), rooms) !== room) continue; // the wall ends before it
        const wrong = troubles(p, way.n, rooms, elements, usual);
        if (!wrong.length) return { p, n: way.n };
        if (!fallback && wrong.every((w) => w.kind === 'trim' || w.kind === 'corner')) fallback = { p, n: way.n };
      }
    }
    if (fallback || !baths.length) return fallback;
    // no dry place inside: just outside the door
    const out = G.mul(way.n, -1);
    for (const jamb of way.jambs) {
      const p = G.add(G.add(jamb.p, G.mul(jamb.out, 0.2)), G.mul(out, usual / 2)), c = G.add(p, G.mul(out, 0.1)), other = S.roomOf(c, rooms);
      if (other && !taken.some((t) => G.dist(t, c) < 0.11) && !hidden(c, S.doorways(other, rooms, elements, usual), usual) && !troubles(p, out, rooms, elements, usual).some((w) => w.grade === 'conflict')) return { p, n: out, outside: true };
    }
    return fallback;
  }

  const troubles = (p, n, rooms, elements, usual) => Placement.at(p, n, { kind: 'switch', lift: 1.2, elements, rooms, usual });

  /* `ctx`: { room, rooms, elements, usual, use, tier, items, planned, runs, ways } → { add, why, notes } */
  function layout(ctx) {
    const { room, rooms, elements, usual, use, tier, items, planned, runs, ways, prefs, primary } = ctx;
    const add = [], why = [], notes = [];
    const inRoom = (e) => e.c && S.roomOf(e.c, rooms) === room;
    const lights = [...elements, ...planned].filter((e) => inRoom(e) && Lighting.spec(e) && Lighting.spec(e).group !== 'lamp');
    if (!lights.length || use === 'outdoor') return { add, why, notes };
    const existing = elements.filter((e) => e.c && SWITCH.test(e.style || '') && served(e, rooms) === room);
    const rank = (g) => Object.keys(GROUPS).indexOf(layerOf(g));
    const layers = [...new Set(lights.map((e) => Lighting.spec(e).group))].filter((g) => GROUPS[layerOf(g)]).sort((a, b) => rank(a) - rank(b));
    const open = layers.some((g) => g.includes('-'));
    /* Every switch is wire and labour, so as few as still work well. Economical: one for a room, or one for each area
       of an open room. Balanced: work lights apart, and in an open room one switch for all of them, with each area's
       main lights on its own. Premium: every layer apart. */
    const join = (list) => list.filter(Boolean).join(',');
    const of = (layer) => join(layers.filter((g) => layerOf(g) === layer));
    const areas = [...new Set(layers.map((g) => g.split('-')[1] || ''))];
    const groups = (tier === 'premium' ? layers
      : tier === 'budget' ? (open ? areas.map((a) => join(layers.filter((g) => (g.split('-')[1] || '') === a))) : [join(layers)])
        : open ? [...layers.filter((g) => layerOf(g) === 'general'), of('task'), of('accent')]
          : [join(layers.filter((g) => layerOf(g) !== 'task')), of('task')]).filter(Boolean);
    // the doors that swing, then plain openings; the widest way in first
    const sorted = ways.slice().sort((a, b) => (b.door.type === 'door') - (a.door.type === 'door'));
    const stairsHere = items.some((e) => e.type === 'stairs');
    // another place to switch from only where people walk through, and far enough from the first to matter
    const through_ = open || stairsHere || ['hall', 'living', 'kitchen', 'dining'].includes(use);
    const entrances = sorted.slice(0, 1).concat(through_ ? sorted.slice(1).filter((w) => G.dist(w.mid, sorted[0].mid) >= (use === 'hall' || stairsHere ? 2 : 3)).slice(0, open && tier === 'premium' ? 2 : 1) : []);
    const taken = [...elements, ...planned].filter((e) => e.c && SWITCH.test(e.style || '')).map((e) => e.c);
    const places = [];
    for (const way of entrances) {
      const at = spot(way, room, rooms, items, usual, taken, elements);
      if (at && !places.some((q) => G.dist(q.p, at.p) < 1)) places.push({ ...at, way });
    }
    const dry = (c) => items.every((b) => (b.type !== 'bath' && b.type !== 'shower') || S.away(c, b) >= 1);
    if (!places.length) { // no doorway will do: the first dry stretch of wall
      const p = runs.flatMap((r) => r.pts.slice(4)).find((q) => dry(G.add(q, G.mul(q.n, 0.1))) && !troubles(q, q.n, rooms, elements, usual).length && !hidden(G.add(q, G.mul(q.n, 0.1)), ways, usual) && !taken.some((t) => G.dist(t, q) < 0.2));
      if (p) { places.push({ p, n: p.n, way: null }); notes.push('No doorway here has a good place for a switch, so check it is where you would reach for it.'); }
    }
    if (!places.length) { notes.push('No wall was found for a switch. A motion sensor, or a wireless switch on a cabinet side or a door frame, can serve: place one by hand.'); return { add, why, notes }; }

    for (const group of groups) {
      // the walkway of an open room, or a room's main lights, from every way in; the rest from the nearest one
      const set = group.split(',');
      const through = open ? set.includes('general-hall') : set.includes('general') || !layers.includes('general');
      const mine = lights.filter((e) => set.includes(Lighting.spec(e).group));
      const mid = mine.length ? G.centroid(mine.map((e) => e.c).concat(mine.length < 3 ? mine.map((e) => e.c) : [])) : places[0].p;
      const near = places.map((q, i) => i).sort((a, b) => G.dist(places[a].p, mid) - G.dist(places[b].p, mid));
      const at = through ? places.map((q, i) => i) : [open ? near[0] : 0];
      // as many switches as ways in need them, counting those already there wherever they are
      const here = new Set([...elements, ...planned].filter(wired).map((l) => l.id));
      const mineNow = existing.filter((e) => mine.some((l) => works(e, l, rooms, here)));
      const wanted = at.filter((i) => !mineNow.some((e) => G.dist(e.c, places[i].p) < 1.6)).slice(0, Math.max(0, at.length - mineNow.length));
      wanted.forEach((index, n) => { // switches end up side by side at each way in
        const place = places[index];
        // a stair is switched from both floors, so its switch is three-way even when it is the only one here
        const name = at.length > 1 || (stairsHere && (through || (n === 0 && group === (groups.find((g) => g.split(',').includes('general-hall')) || groups[0])))) ? 'Three-way switch' : 'Switch';
        const side = place.way ? place.way.jambs.find((j) => G.dist(j.p, place.p) < 0.9) : null;
        const step = side ? side.out : { x: -place.n.y, y: place.n.x };
        const home = S.roomOf(G.add(place.p, G.mul(place.n, 0.1)), rooms);
        const seen = place.outside ? S.doorways(home, rooms, elements, usual) : ways;
        // the next free place along: never on another switch, behind a door, by a bath or past the end of its wall
        const free = [0, 1, 2, 3, 4, 5, -1, -2, -3].map((i) => G.add(place.p, G.mul(step, i * 0.12))).find((q) => {
          const c = G.add(q, G.mul(place.n, 0.1));
          return S.roomOf(c, rooms) === home && !taken.some((t) => G.dist(t, c) < 0.11) && !hidden(c, seen, usual) && (place.outside || dry(c))
            && !troubles(q, place.n, rooms, elements, usual).some((w) => w.grade === 'conflict');
        });
        if (!free) { notes.push('Not every switch found a clear place by the door. Place the rest by hand.'); return; }
        const p = free;
        taken.push(G.add(p, G.mul(place.n, 0.1)));
        const d = S.onWall(name, p, place.n, { lift: 1.2 });
        const layer = set.includes('general') ? 'general' : layerOf(group);
        const kind = n === 0 ? upgradeFor({ prefs, tier, use: open ? set[0].split('-')[1] || use : use, layer, primary }) : '';
        add.push({ ...d, controls: group, lights: mine.map((l) => l.id), ...(place.outside ? { serves: room.id } : {}), ...(kind ? { upgrade: kind } : {}) });
        if (place.outside) notes.push('No dry wall inside is 1 m from the bath or shower, so the switch is just outside the door.');
        if (n === 0) why.push(at.length > 1 ? `the ${nameOf(group)} switched from ${at.length} ways in` : `a switch for the ${nameOf(group)} by the ${open ? 'nearest ' : ''}way in`);
      });
    }
    if (add.some((e) => S.away(e.c, { c: e.c, w: 0, h: 0 }) === 0 && items.some((b) => (b.type === 'bath' || b.type === 'shower') && S.away(e.c, b) < 1))) notes.push('A switch is within 1 m of a bath or shower, so it needs GFCI protection.');
    return { add, why, notes };
  }

  /* Switches already drawn that are awkward where they are: behind the swing of a door, shut behind a tall piece, or
     nowhere near a way in. A switch by a bed, a stair or a worktop is there on purpose. Returns [{ el, to, why }]. */
  function moves({ room, rooms, elements, usual, items, ways }) {
    const out = [];
    for (const way of ways.filter((w) => w.swings)) {
      const [handle, hinge] = way.jambs, wide = G.dist(way.door.a, way.door.b);
      for (const e of elements) {
        if (!e.c || !SWITCH.test(e.style || '') || S.roomOf(e.c, rooms) !== room) continue;
        if (out.some((m) => m.el === e)) continue;
        const past = G.dot(G.sub(e.c, hinge.p), hinge.out), off = Math.abs(G.dot(G.sub(e.c, hinge.p), way.n));
        if (past < 0 || past > wide || off > usual + 0.15) continue;
        const at = spot({ ...way, jambs: [handle] }, room, rooms, items, usual, [], elements);
        if (at) { const d = S.onWall('Switch', at.p, at.n); out.push({ el: e, to: { c: d.c, angle: d.angle }, why: 'it is behind the door when the door is open' }); }
      }
    }
    const Fit = typeof require === 'function' && typeof module !== 'undefined' ? require('./fit.js') : root.Fit;
    const meant = (e) => items.some((x) => x.c && (x.type === 'bed' || x.type === 'stairs' || S.isCounter(x)) && S.away(e.c, x) < 1.2);
    for (const e of elements) {
      if (!e.c || !SWITCH.test(e.style || '') || S.roomOf(e.c, rooms) !== room || out.some((m) => m.el === e) || !ways.length) continue;
      const n = { x: -Math.sin(e.angle || 0), y: Math.cos(e.angle || 0) }, lift = e.lift > 0 ? e.lift : 1.2;
      const wrong = Placement.of(e, { elements, rooms, usual }).find((w) => w.grade === 'conflict' || w.kind === 'curtain');
      const shut = !Fit.wallSpot(G.sub(e.c, G.mul(n, (e.h || 0.1) / 2)), n, { elements: elements.filter((x) => x !== e), low: lift - 0.05, high: lift + 0.05 }).ok;
      const far = ways.every((w) => w.jambs.every((j) => G.dist(j.p, e.c) > 1.5)) && !meant(e);
      if (!shut && !far && !wrong) continue;
      const way = ways.slice().sort((a, b) => (b.door.type === 'door') - (a.door.type === 'door') || G.dist(a.mid, e.c) - G.dist(b.mid, e.c))[0];
      const at = spot(way, room, rooms, items, usual, [], elements);
      if (!at) continue;
      const d = S.onWall('Switch', at.p, at.n);
      out.push({ el: e, to: { c: d.c, angle: d.angle }, why: wrong ? wrong.text.replace(/^this switch /, 'it ').replace(/\.$/, '') : shut ? 'it is shut behind a tall piece' : 'it is not by any way into the room' });
    }
    return out;
  }

  /* The lines from each switch to the lights it works, for the plan. */
  function links(elements, rooms) {
    const { by } = coverage(elements, rooms);
    return elements.filter(wired).flatMap((l) => by.get(l.id).map((sw) => [sw.c, l.c]));
  }

  const Controls = { layout, moves, links, served, coverage, outside, wired, upgradeFor, upgraded, PREFS, ROOMS, SENSORS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Controls;
  else root.Controls = Controls;
})(this);
