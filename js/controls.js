/* Switches: by the handle side of each way into a space, one for each layer of light, two places or more when
   there are two ways in. The link from a switch to its lights is by layer and room, not by wiring. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  const Lighting = need('./lighting.js', 'Lighting');

  const SWITCH = /^(switch|switch3|dimmer)$/;
  // a group is a layer of light, and in an open room the area it is in: "task-kitchen"
  const GROUPS = { general: 'main lights', task: 'work lights', accent: 'accent lights' };
  const AREAS = { kitchen: 'kitchen', dining: 'dining', living: 'living area', hall: 'walkway', office: 'desk area', bedroom: 'sleeping area' };
  const layerOf = (group) => group.split('-')[0];
  const nameOf = (group) => `${group.includes('-') ? `${AREAS[group.split('-')[1]] || 'other'} ` : ''}${GROUPS[layerOf(group)]}`;

  const served = (e, rooms) => (e.serves ? rooms.find((r) => r.id === e.serves) : S.roomOf(e.c, rooms));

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
    let fallback = null;
    for (const jamb of way.jambs) {
      for (let along = 0.18; along <= 0.7; along += 0.13) {
        const p = G.add(G.add(jamb.p, G.mul(jamb.out, along)), G.mul(way.n, usual / 2)), c = G.add(p, G.mul(way.n, 0.1));
        if (S.roomOf(c, rooms) !== room || taken.some((t) => G.dist(t, c) < 0.11) || hidden(c, ways, usual)) continue;
        if (baths.every((b) => S.away(c, b) >= 1)) return { p, n: way.n };
      }
    }
    if (!baths.length) return null;
    // no dry place inside: just outside the door
    const out = G.mul(way.n, -1);
    for (const jamb of way.jambs) {
      const p = G.add(G.add(jamb.p, G.mul(jamb.out, 0.2)), G.mul(out, usual / 2)), c = G.add(p, G.mul(out, 0.1)), other = S.roomOf(c, rooms);
      if (other && !taken.some((t) => G.dist(t, c) < 0.11) && !hidden(c, S.doorways(other, rooms, elements, usual), usual)) return { p, n: out, outside: true };
    }
    return fallback;
  }

  /* `ctx`: { room, rooms, elements, usual, use, tier, items, planned, runs, ways } → { add, why, notes } */
  function layout(ctx) {
    const { room, rooms, elements, usual, use, tier, items, planned, runs, ways } = ctx;
    const add = [], why = [], notes = [];
    const inRoom = (e) => e.c && S.roomOf(e.c, rooms) === room;
    const lights = [...elements, ...planned].filter((e) => inRoom(e) && Lighting.spec(e) && Lighting.spec(e).group !== 'lamp');
    if (!lights.length || use === 'outdoor') return { add, why, notes };
    const existing = elements.filter((e) => e.c && SWITCH.test(e.style || '') && served(e, rooms) === room);
    const rank = (g) => Object.keys(GROUPS).indexOf(layerOf(g));
    const layers = [...new Set(lights.map((e) => Lighting.spec(e).group))].filter((g) => GROUPS[layerOf(g)]).sort((a, b) => rank(a) - rank(b));
    const open = layers.some((g) => g.includes('-'));
    // economical: one switch for each area's lights, whatever their kind
    const groups = tier === 'budget' && !open ? ['general'] : layers;
    // the doors that swing, then plain openings; the widest way in first
    const entrances = ways.slice().sort((a, b) => (b.door.type === 'door') - (a.door.type === 'door')).slice(0, use === 'closet' ? 1 : tier === 'premium' || open ? 3 : 2);
    const taken = [...elements, ...planned].filter((e) => e.c && SWITCH.test(e.style || '')).map((e) => e.c);
    const stairsHere = items.some((e) => e.type === 'stairs');
    const places = [];
    for (const way of entrances) {
      const at = spot(way, room, rooms, items, usual, taken, elements);
      if (at && !places.some((q) => G.dist(q.p, at.p) < 1)) places.push({ ...at, way });
    }
    const dry = (c) => items.every((b) => (b.type !== 'bath' && b.type !== 'shower') || S.away(c, b) >= 1);
    if (!places.length) { // no doorway will do: the first dry stretch of wall
      const p = runs.flatMap((r) => r.pts.slice(4)).find((q) => dry(G.add(q, G.mul(q.n, 0.1))) && !hidden(G.add(q, G.mul(q.n, 0.1)), ways, usual) && !taken.some((t) => G.dist(t, q) < 0.2));
      if (p) { places.push({ p, n: p.n, way: null }); notes.push('No doorway here has a good place for a switch, so check it is where you would reach for it.'); }
    }
    if (!places.length) { notes.push('No wall was found for a switch. Place one by hand.'); return { add, why, notes }; }

    for (const group of groups) {
      // the walkway of an open room, or a room's main lights, from every way in; the rest from the nearest one
      const through = open ? group === 'general-hall' : layerOf(group) === 'general' || !layers.includes('general');
      const mine = lights.filter((e) => Lighting.spec(e).group === group);
      const mid = mine.length ? G.centroid(mine.map((e) => e.c).concat(mine.length < 3 ? mine.map((e) => e.c) : [])) : places[0].p;
      const near = places.map((q, i) => i).sort((a, b) => G.dist(places[a].p, mid) - G.dist(places[b].p, mid));
      const at = through ? places.map((q, i) => i) : [open ? near[0] : 0];
      // as many switches as ways in need them, counting those already there wherever they are
      const mineNow = existing.filter((e) => (e.controls ? e.controls === group : layerOf(group) === 'general'));
      const wanted = at.filter((i) => !mineNow.some((e) => G.dist(e.c, places[i].p) < 1.6)).slice(0, Math.max(0, at.length - mineNow.length));
      wanted.forEach((index, n) => { // switches end up side by side at each way in
        const place = places[index];
        // a stair is switched from both floors, so its switch is three-way even when it is the only one here
        const name = at.length > 1 || (stairsHere && (through || (n === 0 && group === (groups.includes('general-hall') ? 'general-hall' : groups[0])))) ? 'Three-way switch' : tier === 'premium' && layerOf(group) === 'general' && use !== 'bathroom' ? 'Dimmer switch' : 'Switch';
        const side = place.way ? place.way.jambs.find((j) => G.dist(j.p, place.p) < 0.9) : null;
        const step = side ? side.out : { x: -place.n.y, y: place.n.x };
        const home = S.roomOf(G.add(place.p, G.mul(place.n, 0.1)), rooms);
        const seen = place.outside ? S.doorways(home, rooms, elements, usual) : ways;
        // the next free place along: never on another switch, behind a door, by a bath or past the end of its wall
        const free = [0, 1, 2, 3, 4, 5, -1, -2, -3].map((i) => G.add(place.p, G.mul(step, i * 0.12))).find((q) => {
          const c = G.add(q, G.mul(place.n, 0.1));
          return S.roomOf(c, rooms) === home && !taken.some((t) => G.dist(t, c) < 0.11) && !hidden(c, seen, usual) && (place.outside || dry(c));
        });
        if (!free) { notes.push('Not every switch found a clear place by the door. Place the rest by hand.'); return; }
        const p = free;
        taken.push(G.add(p, G.mul(place.n, 0.1)));
        const d = S.onWall(name, p, place.n, { lift: 1.2 });
        add.push({ ...d, controls: group, ...(place.outside ? { serves: room.id } : {}) });
        if (place.outside) notes.push('No dry wall inside is 1 m from the bath or shower, so the switch is just outside the door.');
        if (n === 0) why.push(at.length > 1 ? `the ${nameOf(group)} switched from ${at.length} ways in` : `a switch for the ${nameOf(group)} by the ${open ? 'nearest ' : ''}way in`);
      });
    }
    if (tier === 'premium' && add.some((e) => e.style === 'dimmer')) why.push('a dimmer to change the mood');
    if (add.some((e) => S.away(e.c, { c: e.c, w: 0, h: 0 }) === 0 && items.some((b) => (b.type === 'bath' || b.type === 'shower') && S.away(e.c, b) < 1))) notes.push('A switch is within 1 m of a bath or shower, so it needs GFCI protection.');
    return { add, why, notes };
  }

  /* Switches already drawn that are awkward where they are: behind the swing of a door. Returns [{ el, to, why }]. */
  function moves({ room, rooms, elements, usual, items, ways }) {
    const out = [];
    for (const way of ways.filter((w) => w.swings)) {
      const [handle, hinge] = way.jambs, wide = G.dist(way.door.a, way.door.b);
      for (const e of elements) {
        if (!e.c || !SWITCH.test(e.style || '') || S.roomOf(e.c, rooms) !== room) continue;
        const past = G.dot(G.sub(e.c, hinge.p), hinge.out), off = Math.abs(G.dot(G.sub(e.c, hinge.p), way.n));
        if (past < 0 || past > wide || off > usual + 0.15) continue;
        const at = spot({ ...way, jambs: [handle] }, room, rooms, items, usual, [], elements);
        if (at) { const d = S.onWall('Switch', at.p, at.n); out.push({ el: e, to: { c: d.c, angle: d.angle }, why: 'it is behind the door when the door is open' }); }
      }
    }
    return out;
  }

  /* The lines from each switch to the lights it works, for the plan. */
  function links(elements, rooms) {
    const out = [];
    for (const e of elements) {
      if (!e.c || !SWITCH.test(e.style || '')) continue;
      const room = served(e, rooms), group = e.controls || 'general';
      for (const l of elements) {
        const spec = l.c && Lighting.spec(l);
        if (spec && spec.group === group && S.roomOf(l.c, rooms) === room) out.push([e.c, l.c]);
      }
    }
    return out;
  }

  const Controls = { layout, moves, links, served };
  if (typeof module !== 'undefined' && module.exports) module.exports = Controls;
  else root.Controls = Controls;
})(this);
