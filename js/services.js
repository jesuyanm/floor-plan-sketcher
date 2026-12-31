/* Plumbing and mechanical coordination: room to work on equipment and to get it out, fixtures stacked floor on
   floor, long runs, and a better arrangement of a crowded mechanical room. Planning guidance only: nothing here
   sizes a pipe or a duct, and makers' clearances and the plumbing code still decide. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  const Fit = need('./fit.js', 'Fit');
  const Design = need('./design.js', 'Design');

  // comfortable working room in front of equipment; the maker's figure wins
  const FRONT = 0.75, STACK = 1.8, VENT = 4, HOTRUN = 12;
  const style = (e) => e.style || '';
  const EQUIPMENT = { furnace: 'furnace', heater: 'water heater', softener: 'water softener', panel: 'electrical panel' };
  const isEquipment = (e) => !!(e.c && EQUIPMENT[style(e)]);
  const isToilet = (e) => e.type === 'toilet' || /toilet$|^(wall|back|corner)toilet/.test(style(e)) || /toilet/i.test(e.item || '');
  const isDryer = (e) => /^(dryer|dryertop|washstack|washtower|washpair|washpedestal)$/.test(style(e));
  const kindOf = (e) => (isToilet(e) ? 'toilet' : e.type === 'bath' || e.type === 'shower' || /^(walkin|roundshower)$|shower|tub/.test(style(e)) ? 'bath or shower'
    : S.isSink(e) || style(e) === 'laundrysink' ? 'sink' : /^(washer|washertop|washstack|washtower|washpair|washpedestal|washcentre)$/.test(style(e)) ? 'washer' : '');
  const name = (e) => EQUIPMENT[style(e)] || kindOf(e) || (e.item || style(e)).split(',')[0].toLowerCase();
  const metres = (v) => `${v.toFixed(1)} m`;

  /* Where a person stands to work on a piece: a strip in front of it. The pieces that take it up, or 'wall'. */
  function blocked(e, items, room, rooms) {
    const others = items.filter((x) => x !== e && Fit.solid(x) && !/^(floorfill|rug)/.test(style(x)));
    let wall = false;
    const inWay = new Set();
    for (let i = 0; i < 5; i++) {
      for (const d of [0.1, FRONT / 2, FRONT - 0.1]) {
        const p = S.local(e, (i / 4 - 0.5) * e.w * 0.8, e.h / 2 + d);
        if (S.roomOf(p, rooms) !== room) wall = true;
        for (const x of others) if (S.away(p, x) < 0.01) inWay.add(x);
      }
    }
    return [...[...inWay].map(name), ...(wall ? ['a wall'] : [])];
  }

  /* Arrangements of one piece with its back to a wall and clear working room in front, nearest first. */
  function places(e, space, items, rooms, usual) {
    const out = [];
    for (const run of space.runs) {
      for (const p of run.pts) {
        const c = G.add(p, G.mul(p.n, e.h / 2 + 0.03)), piece = { ...e, c, angle: Math.atan2(-p.n.x, p.n.y) };
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => S.local(piece, (i * e.w) / 2.05, (j * e.h) / 2.05));
        if (!corners.every((q) => S.roomOf(q, rooms) === space.room)) continue;
        if (items.some((x) => x !== e && Fit.solid(x) && (corners.some((q) => S.away(q, x) < 0.03) || S.away(piece.c, x) < e.w / 2))) continue;
        if (space.ways.some((w) => G.dist(w.mid, c) < 0.9)) continue;
        if (blocked(piece, items, space.room, rooms).length) continue;
        out.push(piece);
      }
    }
    return out.sort((a, b) => G.dist(a.c, e.c) - G.dist(b.c, e.c)).filter((x, i, list) => list.findIndex((y) => G.dist(x.c, y.c) < 0.6) === i);
  }

  const inside = (s, space) => s.elements.filter((e) => e.c && S.roomOf(e.c, s.rooms) === space.room);
  // points along the outside of the house
  function outline(s) {
    const out = [];
    for (const r of s.rooms) {
      r.ring.forEach((a, i) => {
        const b = r.ring[(i + 1) % r.ring.length], u = G.unit(G.sub(b, a)), n = { x: -u.y, y: u.x };
        for (let d = 0.2; d < G.dist(a, b); d += 0.3) {
          const p = G.add(a, G.mul(u, d));
          if ([1, -1].some((k) => !S.roomOf(G.add(p, G.mul(n, k * (s.usual + 0.2))), s.rooms))) out.push(p);
        }
      });
    }
    return out;
  }

  /* → { floors: [{ id, name, notes: [{ text, at, ids, kind }], wet }], house: [] } */
  function report(floors, usual) {
    const surveys = floors.map((f, i) => Design.survey(floors, i, usual));
    const fixtures = surveys.map((s) => s.elements.filter((e) => e.c && kindOf(e)));
    const heaters = surveys.flatMap((s, i) => s.elements.filter((e) => e.c && style(e) === 'heater').map((e) => ({ e, i })));
    const out = floors.map((floor, i) => {
      const s = surveys[i], notes = [];
      const say = (kind, text, e) => notes.push({ kind, text, at: e ? e.c : null, ids: e ? [e.id] : [] });
      for (const space of s.spaces) {
        const items = inside(s, space);
        for (const e of items.filter(isEquipment)) {
          const inWay = blocked(e, items, space.room, s.rooms);
          if (inWay.length) say('access', `${space.name}: the ${name(e)} has less than ${metres(FRONT)} clear in front of it (${[...new Set(inWay)].join(', ')}). Check the maker’s service clearance.`, e);
          const doors = space.ways.filter((w) => w.door.type !== 'opening');
          const widest = Math.max(0, ...doors.map((w) => G.dist(w.door.a, w.door.b)));
          if (style(e) !== 'panel' && doors.length && widest < Math.min(e.w, e.h) + 0.1) say('replace', `${space.name}: the ${name(e)} is ${metres(Math.min(e.w, e.h))} at its narrowest and the widest door is ${metres(widest)}. It may not come out whole when it is replaced.`, e);
          if (style(e) !== 'panel' && !['mechanical', 'laundry', 'garage', 'closet', ''].includes(space.use)) say('place', `${space.name}: a ${name(e)} stands in a room used as a ${space.use}. Equipment is usually kept in a mechanical or laundry room, for noise and service.`, e);
        }
      }
      const out_ = outline(s);
      for (const e of s.elements.filter((x) => x.c && isDryer(x))) {
        const d = Math.min(...out_.map((p) => G.dist(p, e.c)));
        if (out_.length && d > VENT) say('vent', `The dryer is ${metres(d)} from the nearest outside wall. A long vent run dries slowly and collects lint: plan its route.`, e);
      }
      // stacking: a fixture above wants a drain line that can get down
      if (i > 0 && fixtures.slice(0, i).some((f) => f.length)) {
        for (const e of fixtures[i]) {
          const below = Math.min(...fixtures.slice(0, i).flat().map((x) => G.dist(x.c, e.c)));
          if (below > STACK) say('stack', `No fixture is drawn within ${metres(STACK)} under this ${name(e)} (nearest ${metres(below)}). Its drain needs a wall or a boxed chase to get down.`, e);
        }
      }
      if (/basement/i.test(floor.name)) {
        for (const e of fixtures[i].filter((x) => ['toilet', 'bath or shower'].includes(kindOf(x)))) {
          say('depth', `This basement ${name(e)} drains below ground: confirm the sewer is deep enough, or allow for a pump.`, e);
          break;
        }
      }
      for (const e of fixtures[i]) {
        if (!heaters.length || !['sink', 'bath or shower'].includes(kindOf(e))) continue;
        const run = Math.min(...heaters.map((h) => G.dist(h.e.c, e.c) + Math.abs(h.i - i) * 3));
        if (run > HOTRUN) say('hot', `Hot water travels about ${metres(run)} to this ${name(e)}, so it is slow to arrive. A recirculation line or a second heater is the usual answer.`, e);
      }
      // the walls the plumbing runs in, one for each side of the house a fixture backs onto
      const walls = new Set(fixtures[i].map((e) => {
        const room = S.roomOf(e.c, s.rooms), faces = room ? S.facesNear(room, s.elements, s.usual) : [];
        const best = faces.map((f) => ({ f, d: G.dist(e.c, G.projectOnSegment(e.c, f.a, f.b).point) })).sort((a, b) => a.d - b.d)[0];
        if (!best) return '';
        const across = Math.abs(best.f.n.x) > Math.abs(best.f.n.y);
        return `${across ? 'x' : 'y'}${Math.round((across ? best.f.a.x : best.f.a.y) * 2)}`;
      }).filter(Boolean));
      return { id: floor.id, name: floor.name, notes, wet: { fixtures: fixtures[i].length, walls: walls.size } };
    });
    const house = [];
    if (fixtures.some((f) => f.length) && !heaters.length) house.push('No water heater is drawn. Place it to check the hot water runs and its service room.');
    if (!surveys.some((s) => s.elements.some((e) => style(e) === 'furnace'))) house.push('No furnace is drawn. Place it, and its duct routes need planning with the mechanical contractor.');
    house.push('Pipe, duct and equipment sizes, venting and gas are not assessed: a plumber and a mechanical contractor design those.');
    return { floors: out, house };
  }

  /* A clear arrangement for each piece of equipment that cannot be worked on where it stands. Moving equipment moves
     its connections, so each is approved on its own, never with others. */
  function proposals(floors, { usual, only } = {}) {
    const out = [];
    floors.forEach((floor, index) => {
      if (only && !only.includes(floor.id)) return;
      const s = Design.survey(floors, index, usual);
      for (const space of s.spaces) {
        const items = inside(s, space);
        for (const e of items.filter((x) => isEquipment(x) && style(x) !== 'panel')) {
          const inWay = blocked(e, items, space.room, s.rooms);
          if (!inWay.length) continue;
          places(e, space, items, s.rooms, s.usual).slice(0, 2).forEach((to, k) => {
            out.push({
              key: `services:move:${floor.id}:${e.id}:${k}`, module: 'services', floor: floor.id, floorName: floor.name, room: space.room.id, roomName: space.name, at: to.c, level: 'recommended',
              title: `${space.name}: move the ${name(e)}${k ? ' (another way)' : ''}`, change: `Turn or move the ${name(e)} ${metres(G.dist(e.c, to.c))} so it has ${metres(FRONT)} clear in front.`,
              why: 'Equipment that cannot be reached is slow and costly to service.', gap: `Less than ${metres(FRONT)} clear in front of it: ${[...new Set(inWay)].join(', ')}.`,
              pros: 'Room to service and replace it.', cons: 'Water, gas, vent and duct connections move with it; get the plumber or mechanical contractor to confirm before building.',
              assumptions: ['Clearances are a planning figure, not the maker’s.'], own: true, arch: false, locked: !!e.locked,
              ops: [{ op: 'move', floor: floor.id, id: e.id, to: { c: to.c, angle: to.angle } }],
            });
          });
        }
      }
    });
    return out;
  }

  const Services = { FRONT, report, proposals, blocked, isEquipment };
  if (typeof module !== 'undefined' && module.exports) module.exports = Services;
  else root.Services = Services;
})(this);
