/* Space: how the floor area is used, and arrangements that use it better. Sizes called comfortable here are
   design guides, not code. Every alternative is re-checked before it is offered, and none is applied unasked. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const L = need('./library.js', 'Library');
  const S = need('./spatial.js', 'Spatial');
  const St = need('./stairs.js', 'Stairs');
  const Checks = need('./checks.js', 'Checks');
  const Analysis = need('./analysis.js', 'Analysis');

  const COMFORT = { bedroom: 2.7, living: 3.3, dining: 3.0, kitchen: 2.4, bathroom: 1.5, office: 2.4, laundry: 1.6, hall: 1.0, closet: 0.6, other: 2.4 };
  const SPARE = { bedroom: 11, living: 16, dining: 11, kitchen: 10, bathroom: 5, office: 8, laundry: 4, other: 8 }; // above this a room has floor to give, m²
  const WEIGHT = { 'door-swing': 5, 'doorway-blocked': 5, 'front-blocked': 0, 'bed-access': 4, 'passage-width': 2, 'dining-chairs': 2, 'kitchen-aisle': 2, 'island-wall': 2 };
  const PLUMBED = ['toilet', 'bath', 'shower', 'sink', 'stove', 'fridge', 'counter'];
  const FITTED = /^(kbase|ksink|kcorner|krange|ktower|kunit|basecab|cornercab|drawerbase|sinkbase|hobbase|doublesink|walloven|dishwasher|range|washer|dryer|washstack|washpair|washpedestal|washcentre|laundrysink|heater|furnace|softener|sump|hrv)/;
  const ISLAND = /^(kisland|shakerisland|island|turnisland)$/;
  const STORES = /wardrobe|closet|pantry|larder|shelving|shelf|shelves|dresser|sideboard|cupboard|storage/i;
  const ADDS = { wardrobe: ['Wardrobe', 'Narrow wardrobe'], pantry: ['Tall pantry cabinet, four doors', 'Pantry cabinet'] };
  const ALLOW = { wardrobe: 1500, pantry: 900 }; // installed, placeholders

  const describe = (el) => ({ name: el.item || M.TYPE_NAMES[el.type] || el.type, group: (L.match(el) || {}).group || '' });
  const nameOf = (el) => describe(el).name.split(',')[0].toLowerCase();
  const corners = (el) => G.rectCorners(el.c, el.w, el.h, el.angle || 0);
  // lengths and areas are written the way the plan writes them, when told how
  const metres = (v) => `${v.toFixed(2)} m`, square = (v) => `${v.toFixed(1)} m²`;
  let m = metres, sq = square;
  const written = ({ len, area } = {}) => { m = len || metres; sq = area || square; };
  const isSolid = (e) => !!e.c && Checks.stands(e, describe(e).name, describe(e).group);
  const movable = (e) => isSolid(e) && !e.locked && !St.is(e) && !PLUMBED.includes(e.type) && !FITTED.test(e.style || '') && e.type !== 'column';
  const storage = (e) => !!e.c && STORES.test(`${e.item || ''} ${e.style || ''} ${e.type}`);
  const boxOf = (ring) => { const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

  /* Two convex shapes share ground. */
  const overlap = (a, b) => [a, b].every((poly) => poly.every((p, i) => {
    const q = poly[(i + 1) % poly.length], axis = { x: p.y - q.y, y: q.x - p.x };
    const span = (pts) => { const d = pts.map((v) => G.dot(v, axis)); return [Math.min(...d), Math.max(...d)]; };
    const [a0, a1] = span(a), [b0, b1] = span(b);
    return a1 > b0 + 1e-6 && b1 > a0 + 1e-6;
  }));

  /* ---------- how the space is used ---------- */

  function underStair(el, climb) {
    const tall = el.tall > 0 ? el.tall : climb, plan = St.layout(tall ? { ...el, tall } : el);
    let area = 0;
    for (const s of plan.steps) {
      if (s.k * plan.rise - 0.3 < 1.2) continue; // the structure takes about 300 mm
      area += G.polygonArea(s.poly || [...s.left, ...[...s.right].reverse()]);
    }
    return area;
  }

  function kitchen(room) {
    const find = (re, type) => room.items.find((e) => e.c && (e.type === type || re.test(e.style || '')));
    const fridge = find(/fridge/, 'fridge'), range = find(/^(krange|range|hobbase|cooktop|kcooktop)/, 'stove'), sink = find(/^(ksink|sinkbase|doublesink)/, 'sink');
    const counter = room.items.filter((e) => e.c && (e.type === 'counter' || FITTED.test(e.style || '') || ISLAND.test(e.style || ''))).reduce((n, e) => n + e.w, 0);
    const out = { counter, missing: [['fridge', fridge], ['cooktop', range], ['sink', sink]].filter(([, e]) => !e).map(([n]) => n), legs: null, notes: [] };
    if (out.missing.length) return out;
    out.legs = [G.dist(fridge.c, sink.c), G.dist(sink.c, range.c), G.dist(range.c, fridge.c)];
    const total = out.legs.reduce((a, b) => a + b, 0);
    if (total > 7.9) out.notes.push(`The fridge, sink and cooktop are ${m(total)} apart in all; under ${m(7.9)} saves steps.`);
    if (Math.min(...out.legs) < 0.9) out.notes.push('Two of fridge, sink and cooktop are very close: leave some counter between them.');
    if (counter < 3) out.notes.push(`There is about ${m(counter)} of cabinet run; ${m(3)} or more makes a kitchen easier to work in.`);
    return out;
  }

  /* Per floor: where the area goes, what storage there is, and what a designer would notice. */
  function report(floors, usual, formats) {
    written(formats);
    const model = Analysis.build(floors, { usual });
    return model.floors.map((floor, i) => {
      const rooms = floor.rooms.filter((r) => r.use !== 'outdoor');
      const total = rooms.reduce((n, r) => n + r.area, 0);
      const flights = floor.elements.filter((e) => e.c && St.is(e) && !(e.stair && e.stair.down));
      const stairArea = flights.reduce((n, e) => n + e.w * e.h, 0);
      const hall = rooms.filter((r) => r.use === 'hall').reduce((n, r) => n + r.area, 0);
      const pieces = floor.elements.filter(storage);
      const closets = rooms.filter((r) => r.use === 'closet');
      const under = flights.reduce((n, e) => n + underStair(e, floor.climb), 0);
      const notes = [];
      const share = total ? (hall + stairArea) / total : 0;
      if (share > 0.18) notes.push(`Halls and stairs take ${Math.round(share * 100)}% of this floor. Under 15% is usual for a compact house: see whether a hall can be shortened or opened into a room.`);
      for (const r of rooms) {
        const [x0, y0, x1, y1] = boxOf(r.inner), narrow = Math.min(x1 - x0, y1 - y0), least = COMFORT[r.use];
        if (least && narrow < least - 0.05) notes.push(`${r.name || Analysis.USES[r.use]} is ${m(narrow)} across; ${m(least)} is more comfortable.`);
        if (r.use === 'kitchen') { const k = kitchen(r); notes.push(...k.notes); if (k.missing.length) notes.push(`${r.name || 'The kitchen'}: no ${k.missing.join(' or ')} is drawn, so the work triangle is not judged.`); }
        if (r.use === 'bedroom' && !r.items.some(storage) && !closetBeside(r, floor, usual)) notes.push(`${r.name || 'A bedroom'} has no closet or wardrobe.`);
      }
      if (under > 0.8) notes.push(`About ${sq(under)} under the stairs is ${m(1.2)} or higher: enough for a closet or pull-out storage if it is not already used.`);
      return {
        floor: floor.id, name: floor.name, index: i, total, circulation: hall + stairArea, share,
        storageRun: pieces.reduce((n, e) => n + Math.max(e.w, e.h), 0), closetArea: closets.reduce((n, r) => n + r.area, 0), underStair: under,
        rooms: rooms.map((r) => ({ id: r.id, name: r.name || Analysis.USES[r.use] || 'Room', use: r.use, area: r.area })), notes,
      };
    });
  }

  function closetBeside(room, floor, usual) {
    const ways = S.doorways(room, floor.rooms, floor.elements, usual).map((w) => w.door);
    return floor.rooms.some((r) => r.use === 'closet' && r !== room && S.doorways(r, floor.rooms, floor.elements, usual).some((w) => ways.includes(w.door)));
  }

  /* ---------- better arrangements ---------- */

  /* The comfort problems of one room, measured on that room alone so that many arrangements can be tried. */
  function measure(floor, room, elements, usual) {
    const mine = elements.filter((e) => e.type === 'room' || e.type === 'wall' || (e.a && M.distanceToEdges(G.mid(e.a, e.b), room.ring, true) < 0.3) || (e.c && G.pointInPolygon(e.c, room.ring)));
    const found = Checks.warnings(mine, { usual, describe, len: m, climb: floor.climb, drop: floor.drop, electric: false })
      .filter((w) => w.rule in WEIGHT && (w.room === room.id || w.ids.some((id) => { const e = mine.find((x) => x.id === id); return e && e.c && G.pointInPolygon(e.c, room.ring); })));
    return { score: found.reduce((n, w) => n + WEIGHT[w.rule], 0), found };
  }

  /* Places for a piece with its back to a wall of the room, clear of everything else. */
  function places(piece, room, floor, elements, usual) {
    const others = elements.filter((e) => e !== piece && e.id !== piece.id && isSolid(e) && G.pointInPolygon(e.c, room.ring)).map(corners);
    const windows = elements.filter((e) => e.type === 'window' && e.a);
    const out = [];
    for (const f of S.facesNear(room, elements, usual)) {
      const long = G.dist(f.a, f.b);
      if (long < piece.w) continue;
      const u = G.unit(G.sub(f.b, f.a)), angle = Math.atan2(-f.n.x, f.n.y);
      for (let at = piece.w / 2; at <= long - piece.w / 2 + 1e-6; at += 0.15) {
        const on = G.add(f.a, G.mul(u, at)), c = G.add(on, G.mul(f.n, piece.h / 2 + 0.01));
        if (S.roomOf(G.add(on, G.mul(f.n, 0.1)), floor.rooms) !== room) continue;
        const next = { ...piece, c, angle }, shape = corners({ ...next, w: piece.w - 0.02, h: piece.h - 0.02 });
        if (!shape.every((p) => G.pointInPolygon(p, room.ring)) || others.some((o) => overlap(shape, o))) continue;
        // a tall piece does not stand across a window
        if ((piece.tall || 2) > 1.2 && windows.some((w) => G.projectOnSegment(G.mid(w.a, w.b), f.a, f.b).distance < 0.3 && Math.abs(G.dot(G.sub(G.mid(w.a, w.b), on), u)) < (G.dist(w.a, w.b) + piece.w) / 2)) continue;
        out.push({ c, angle, face: f });
      }
    }
    return out;
  }

  const swap = (elements, id, next) => elements.map((e) => (e.id === id ? next : e));

  /* Up to two better places for a piece: the nearest one, and the nearest on another wall. */
  function better(piece, room, floor, elements, usual, now) {
    const tries = places(piece, room, floor, elements, usual).sort((a, b) => G.dist(a.c, piece.c) - G.dist(b.c, piece.c));
    const out = [];
    let spent = 0;
    for (const t of tries) {
      if (spent >= 80 || out.length >= 2) break;
      if (out.some((o) => o.face === t.face || G.dist(o.c, t.c) < 0.9)) continue;
      spent += 1;
      const got = measure(floor, room, swap(elements, piece.id, { ...piece, c: t.c, angle: t.angle }), usual);
      if (got.score < now.score && !got.found.some((w) => !now.found.some((x) => x.rule === w.rule) && w.ids.includes(piece.id))) out.push({ ...t, score: got.score, fixed: now.found.filter((w) => !got.found.some((x) => x.text === w.text)) });
    }
    return out;
  }

  const sentence = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const item = (floor, room, at, more) => ({
    floor: floor.id, floorName: floor.name, room: room.id, roomName: room.name || Analysis.USES[room.use] || 'Room', at: { x: at.x, y: at.y },
    level: 'optional', arch: false, own: true, cost: 0, count: 0, assumptions: [], ...more,
  });

  /* Alternatives for the floors asked for: [{ key, floor, room, title, change, why, pros, cons, ops, arch, ... }]. */
  function proposals(floors, { usual, only, len, area, keep = [] } = {}) {
    written({ len, area });
    const model = Analysis.build(floors, { usual }), out = [];
    for (const floor of model.floors) {
      if (only && !only.includes(floor.id)) continue;
      const elements = floor.elements;
      for (const room of floor.rooms) {
        if (room.use === 'outdoor') continue;
        const now = measure(floor, room, elements, model.usual);
        if (now.score) {
          const named = new Set(now.found.filter((w) => WEIGHT[w.rule]).flatMap((w) => w.ids));
          for (const piece of elements.filter((e) => named.has(e.id) && movable(e) && G.pointInPolygon(e.c, room.ring)).slice(0, 4)) {
            const island = ISLAND.test(piece.style || '');
            const spots = island ? [] : better(piece, room, floor, elements, model.usual, now);
            spots.forEach((t, k) => out.push(item(floor, room, t.c, {
              key: `space:move:${piece.id}:${k}`, title: `${room.name || 'Room'}: move the ${nameOf(piece)}${spots.length > 1 ? ` (option ${k + 1})` : ''}`,
              change: `Move the ${nameOf(piece)} ${m(G.dist(t.c, piece.c))} so its back is to ${k ? 'another' : 'a'} wall.`,
              gap: sentence(t.fixed.map((w) => w.text.replace(/^[^:]+: /, '')).join(' ')) || 'It crowds the room.', why: 'It clears that without adding floor area or buying anything.',
              pros: 'No cost and no building work.', cons: 'Check sight lines, windows and whether an outlet ends up behind it.',
              ops: [{ op: 'move', floor: floor.id, id: piece.id, to: { c: t.c, angle: t.angle } }],
            })));
          }
          for (const w of now.found.filter((x) => x.rule === 'door-swing')) {
            const door = elements.find((e) => w.ids.includes(e.id) && e.type === 'door');
            if (!door || door.locked) continue;
            const flip = [{ side: -(door.side || 1) }, { a: door.b, b: door.a, side: -(door.side || 1) }].find((set) => measure(floor, room, swap(elements, door.id, { ...door, ...set }), model.usual).score < now.score);
            if (flip) out.push(item(floor, room, G.mid(door.a, door.b), {
              key: `space:swing:${door.id}`, title: `${room.name || 'Room'}: change how a door swings`, change: 'Hang the door so it swings clear.', arch: true,
              gap: w.text.replace(/^[^:]+: /, ''), why: 'The door then opens fully without hitting anything.', pros: 'Costs nothing while still on paper.',
              cons: 'The swing changes on both sides of the wall, and the light switch may need to move.', ops: [{ op: 'modify', floor: floor.id, id: door.id, set: flip }],
            }));
          }
        }
        // storage a room is usually expected to have
        const want = room.use === 'bedroom' && !room.items.some(storage) && !closetBeside(room, floor, model.usual) ? 'wardrobe'
          : room.use === 'kitchen' && !room.items.some((e) => /pantry|larder/i.test(`${e.item || ''} ${e.style || ''}`)) && !floor.rooms.some((r) => /pantry/i.test(r.name)) ? 'pantry' : '';
        if (want) {
          const added = addStorage(want, room, floor, elements, model.usual, now, keep.filter((k) => k.floor === floor.id));
          if (added) out.push(added);
        }
      }
      out.push(...widen(floor, model.usual));
    }
    return out;
  }

  function addStorage(want, room, floor, elements, usual, now, keep) {
    for (const name of ADDS[want]) {
      const entry = L.ITEMS.find((i) => i.name === name);
      if (!entry) continue;
      const made = { ...L.make(entry, { x: 0, y: 0 }), id: `space-${want}-${room.id}` };
      const tries = places(made, room, floor, elements, usual);
      // in a corner reads as built in: furthest from the middle of its wall
      tries.sort((a, b) => G.dist(b.c, G.mid(b.face.a, b.face.b)) - G.dist(a.c, G.mid(a.face.a, a.face.b)));
      for (const t of tries.slice(0, 40)) {
        const piece = { ...made, c: t.c, angle: t.angle };
        if (keep.some((k) => S.away(k.c, piece) < 0.2)) continue;
        const got = measure(floor, room, [...elements, piece], usual);
        if (got.score > now.score || got.found.some((w) => w.rule === 'front-blocked' && w.ids.includes(piece.id))) continue;
        return item(floor, room, t.c, {
          key: `space:${want}:${room.id}`, title: `${room.name || Analysis.USES[room.use]}: add a ${want}`, cost: ALLOW[want], count: 1,
          change: `Add a ${made.w.toFixed(2)} m ${want} against a free stretch of wall.`, gap: want === 'wardrobe' ? 'This bedroom has nowhere to hang clothes.' : 'The kitchen has no tall food storage.',
          why: 'It adds storage inside the room as it is, without a bigger footprint.', pros: `About ${m(made.w)} more storage.`, cons: `Takes ${sq(made.w * made.h)} of floor. Outlets planned for that wall may need to move.`,
          ops: [{ op: 'add', floor: floor.id, element: piece }],
        });
      }
    }
    return null;
  }

  /* Where one room is pinched and the room next to it has floor to spare, the wall between them can move. */
  const rect = (room) => {
    if (room.ring.length !== 4) return null;
    const [x0, y0, x1, y1] = boxOf(room.ring);
    return room.ring.every((p) => (Math.abs(p.x - x0) < 0.02 || Math.abs(p.x - x1) < 0.02) && (Math.abs(p.y - y0) < 0.02 || Math.abs(p.y - y1) < 0.02)) ? [x0, y0, x1, y1] : null;
  };

  function widen(floor, usual) {
    const out = [];
    for (const a of floor.rooms) {
      const A = rect(a), least = COMFORT[a.use];
      if (!A || !least || a.el.locked || !Array.isArray(a.el.pts) || ['hall', 'closet'].includes(a.use)) continue;
      for (const axis of [0, 1]) {
        const size = A[axis + 2] - A[axis] - usual;
        if (size >= least - 0.05 || size < least - 0.9) continue;
        const move = Math.ceil((least - size) / 0.05) * 0.05;
        for (const b of floor.rooms) {
          const B = rect(b), other = 1 - axis;
          if (b === a || !B || b.el.locked || !Array.isArray(b.el.pts) || !SPARE[b.use]) continue;
          const way = Math.abs(A[axis + 2] - B[axis]) < 0.02 ? 1 : Math.abs(A[axis] - B[axis + 2]) < 0.02 ? -1 : 0;
          if (!way || Math.abs(A[other] - B[other]) > 0.02 || Math.abs(A[other + 2] - B[other + 2]) > 0.02) continue;
          const left = B[axis + 2] - B[axis] - usual - move, deep = B[other + 2] - B[other] - usual;
          if (left < (COMFORT[b.use] || 2.4) || left * deep < SPARE[b.use]) continue;
          const line = way > 0 ? A[axis + 2] : A[axis], key = axis ? 'y' : 'x';
          const shift = (p) => (Math.abs(p[key] - line) < 0.02 ? { ...p, [key]: p[key] + way * move } : p);
          const onWall = floor.elements.filter((e) => e.a && Math.abs(e.a[key] - line) < 0.1 && Math.abs(e.b[key] - line) < 0.1);
          // whatever stands where the wall is going, or against it, has to be moved first
          const inWay = floor.elements.some((e) => e.c && isSolid(e) && G.pointInPolygon(e.c, b.ring) && corners(e).some((p) => way * (p[key] - line) < move + usual / 2 - 0.01));
          if (inWay) continue;
          const beside = floor.elements.filter((e) => e.c && e.type !== 'room' && G.pointInPolygon(e.c, a.ring) && corners({ ...e, w: e.w || 0.1, h: e.h || 0.1 }).some((p) => Math.abs(p[key] - line) < usual / 2 + 0.06));
          const nameA = a.name || Analysis.USES[a.use], nameB = b.name || Analysis.USES[b.use];
          out.push(item(floor, a, { x: (a.ring[0].x + a.ring[2].x) / 2, y: (a.ring[0].y + a.ring[2].y) / 2 }, {
            key: `space:wall:${a.id}:${b.id}`, title: `${nameA}: take ${m(move)} from ${nameB}`, arch: true,
            change: `Move the wall between them ${m(move)}. ${nameA} grows to ${m(size + move)} across; ${nameB} is left at ${m(left)}.`,
            gap: `${nameA} is ${m(size)} across, and ${m(least)} is more comfortable.`, why: `${nameB} has floor to spare, so the house does not grow.`,
            pros: 'Same footprint and roof; only an inside wall moves.', cons: 'Framing, floor finishes, wiring and any plumbing in that wall change. Have someone confirm it carries no load.',
            assumptions: ['The wall between them is taken to carry no load.'],
            ops: [{ op: 'modify', floor: floor.id, id: a.id, set: { pts: a.el.pts.map(shift) } }, { op: 'modify', floor: floor.id, id: b.id, set: { pts: b.el.pts.map(shift) } },
              ...onWall.map((e) => ({ op: 'modify', floor: floor.id, id: e.id, set: { a: shift(e.a), b: shift(e.b) } })),
              ...beside.map((e) => ({ op: 'move', floor: floor.id, id: e.id, to: { c: { ...e.c, [key]: e.c[key] + way * move } } }))],
          }));
          break;
        }
      }
    }
    return out;
  }

  const Space = { COMFORT, report, proposals, kitchen, underStair };
  if (typeof module !== 'undefined' && module.exports) module.exports = Space;
  else root.Space = Space;
})(this);
