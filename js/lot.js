/* The land a house stands on. Only what belongs to the land is kept: its boundary, which way it faces, where the
   house is set on it, what stands around the house and the figures the owner gives for what is allowed. The house
   itself is never drawn twice: its outline, height and window wells are read from the floors each time.

   Kept in the plan as `lot`, version 1. Metres, y down, as on the plan. `house` carries a plan point p to the lot:
   turn(p) + (x, y), so adding a room grows the house where it was drawn and moves nothing else. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const Fl = need('./floors.js', 'Floors');
  const Porch = need('./porch.js', 'Porch');
  const Roof = need('./roof.js', 'Roof');
  const Grade = need('./grade.js', 'Grade');
  const Merge = need('./merge.js', 'Merge');

  const SIDES = { front: 'Front (street)', rear: 'Rear', side: 'Side', flank: 'Side on a street' };
  const KINDS = {
    garage: { name: 'Detached garage', w: 7.3, d: 6.7, height: 4, covers: true },
    accessory: { name: 'Shed or other building', w: 3, d: 2.4, height: 2.6, covers: true },
    driveway: { name: 'Driveway', w: 4.9, d: 6 },
    parking: { name: 'Parking stall', w: 2.6, d: 5.5 },
    walk: { name: 'Walkway', w: 1.1, d: 6 },
    deck: { name: 'Deck', w: 4, d: 3 },
    patio: { name: 'Patio', w: 4, d: 3 },
    planting: { name: 'Planting or lawn bed', w: 3, d: 1.5 },
    tree: { name: 'Tree', w: 3, d: 3 },
    easement: { name: 'Easement', w: 3, d: 10 },
  };
  const RULES = { front: 'Front setback, m', rear: 'Rear setback, m', side: 'Side setback, m', flank: 'Street side setback, m', coverage: 'Most lot coverage, %', height: 'Most building height, m' };
  const WELL = 0.76; // how far out a window well is drawn: the clearance asked of one serving a bedroom

  const num = (v, lo, hi, or = null) => (Number.isFinite(v) && v >= lo && v <= hi ? v : or);
  const point = (p) => p && num(p.x, -1000, 1000) !== null && num(p.y, -1000, 1000) !== null;
  const turnOf = (v) => ((num(v, -36000, 36000, 0) % 360) + 360) % 360;
  const text = (v, most = 80) => (typeof v === 'string' ? v.slice(0, most) : '');

  /* A lot read from any file, or null when there is none worth keeping. */
  function clean(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.pts)) return null;
    const pts = data.pts.filter(point).slice(0, 60).map((p) => ({ x: p.x, y: p.y }));
    if (pts.length < 3 || area(pts) < 1) return null;
    const house = data.house || {}, rules = data.rules || {};
    return {
      v: 1, pts,
      sides: pts.map((_, i) => (SIDES[(data.sides || [])[i]] ? data.sides[i] : '')),
      north: turnOf(data.north), lat: num(data.lat, -90, 90), lon: num(data.lon, -180, 180),
      // the property's own time zone, an IANA name such as America/Edmonton, not the viewer's
      timeZone: /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){1,2}$/.test(data.timeZone) ? data.timeZone : '',
      house: { x: num(house.x, -2000, 2000, 0), y: num(house.y, -2000, 2000, 0), turn: turnOf(house.turn) },
      rules: { ...Object.fromEntries(Object.keys(RULES).map((k) => [k, num(rules[k], 0, k === 'coverage' ? 100 : 200)])), source: text(rules.source, 200) },
      // what level 0 is on the survey, where the owner has said
      ...(num(data.datum, -500, 9000) === null ? {} : { datum: data.datum }),
      items: (Array.isArray(data.items) ? data.items : []).filter((e) => e && KINDS[e.kind] && point(e)).slice(0, 200)
        .map((e) => ({ id: text(e.id, 40) || M.uid(), kind: e.kind, name: text(e.name, 40), x: e.x, y: e.y, turn: turnOf(e.turn),
          w: num(e.w, 0.1, 200, KINDS[e.kind].w), d: num(e.d, 0.1, 200, KINDS[e.kind].d), height: num(e.height, 0, 30, KINDS[e.kind].height || 0) })),
      grades: (Array.isArray(data.grades) ? data.grades : []).filter((e) => e && point(e)).slice(0, 200)
        .map((e) => ({ id: text(e.id, 40) || M.uid(), x: e.x, y: e.y, was: num(e.was, -500, 9000), to: num(e.to, -500, 9000) })),
    };
  }

  /* ---------- shapes ---------- */

  const signed = (pts) => pts.reduce((sum, a, i) => { const b = pts[(i + 1) % pts.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2;
  const area = (pts) => Math.abs(signed(pts));
  const rad = (deg) => (deg * Math.PI) / 180;
  const turned = (p, deg) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }; };
  const place = (house, pts) => pts.map((p) => { const q = turned(p, house.turn); return { x: q.x + house.x, y: q.y + house.y }; });
  const boxOf = (pts) => ({ x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) });
  const rect = ({ x, y, w, d, turn = 0 }) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([px, py]) => { const q = turned({ x: px, y: py }, turn); return { x: x + q.x, y: y + q.y }; });

  /* A simple outline moved outward by `by`, corners kept sharp. */
  function outward(pts, by) {
    const way = signed(pts) > 0 ? 1 : -1;
    const lines = pts.map((a, i) => {
      const u = G.unit(G.sub(pts[(i + 1) % pts.length], a)), n = { x: u.y * way, y: -u.x * way };
      return { p: { x: a.x + n.x * by, y: a.y + n.y * by }, u };
    });
    return lines.map((line, i) => {
      const before = lines[(i + lines.length - 1) % lines.length], den = before.u.x * line.u.y - before.u.y * line.u.x;
      if (Math.abs(den) < 1e-6) return line.p;
      const t = ((line.p.x - before.p.x) * line.u.y - (line.p.y - before.p.y) * line.u.x) / den;
      return { x: before.p.x + before.u.x * t, y: before.p.y + before.u.y * t };
    });
  }

  /* What several rooms cover together: one outline for each separate piece. */
  function joined(rings) {
    let out = rings.map((r) => r.map((p) => ({ x: p.x, y: p.y })));
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < out.length && !again; i++) {
        for (let j = i + 1; j < out.length && !again; j++) {
          const got = Merge.union([out[i], out[j]]);
          if (got) { out = [...out.slice(0, i), got.pts, ...out.slice(i + 1, j), ...out.slice(j + 1)]; again = true; }
        }
      }
    }
    return out;
  }

  const roomsOf = (floor) => floor.elements.filter((e) => e.type === 'room' && !e.zone && e.pts);
  const wallOf = (floor, usual) => {
    const walls = floor.elements.filter((e) => e.type === 'wall' && e.thick > 0);
    return Math.max(usual, ...walls.map((w) => w.thick));
  };

  /* The house from above, in plan coordinates: outer faces of everything at or above the ground floor. */
  const seen = new WeakMap();
  function footprint(floors, usual = 0.14) {
    const ground = Math.max(0, floors.findIndex((f) => f.id === Fl.GROUND));
    const above = floors.slice(ground);
    const key = above.map((f) => f.elements);
    const had = seen.get(key[0]);
    if (had && had.usual === usual && had.key.length === key.length && had.key.every((e, i) => e === key[i])) return had.value;
    const rings = above.flatMap((f) => roomsOf(f).map((r) => M.ring(r)).filter((r) => r.length > 2));
    const garages = roomsOf(floors[ground] || { elements: [] }).filter((r) => r.use === 'garage' || /garage/i.test(r.name || r.label || ''));
    const value = {
      outlines: joined(rings).map((r) => outward(r, wallOf(floors[ground], usual) / 2)),
      garages: garages.map((r) => outward(M.ring(r), wallOf(floors[ground], usual) / 2)),
      // porches stand out from the house, and bylaws look at them: kept apart from the house itself
      porches: ((floors[ground] || {}).elements || []).filter((e) => Porch.is(e) && e.style !== 'gardensteps').map((e) => Porch.ring(e)),
    };
    if (key[0]) seen.set(key[0], { usual, key, value });
    return value;
  }

  /* From the grade outside to the top of the roof, or to the highest ceiling where no roof has been chosen. */
  function heightOf(floors, usual = 0.14) {
    if (!floors.length) return 0;
    const at = Fl.levels(floors), top = floors.length - 1;
    return Math.round(Math.max(at[top] + floors[top].height, Roof.build(floors, floors.roof, usual).top) * 1000) / 1000;
  }

  /* The wells drawn on windows (`drawn`), and the basement windows below the grade that still need one, each
     outline in plan coordinates. */
  function wells(floors, usual = 0.14) {
    const at = Fl.levels(floors), out = [];
    const prints = footprint(floors, usual).outlines, around = Grade.box(floors);
    floors.forEach((floor, i) => {
      if (at[i] >= 0 || !prints.length) return;
      for (const w of floor.elements.filter((e) => e.type === 'window' && e.a && e.b && !Grade.wellOf(e))) {
        const sill = at[i] + (w.lift >= 0 ? w.lift : 0.9), mid = G.mid(w.a, w.b);
        if (sill > Grade.at(floors.grade, around, mid) + 0.15) continue; // clear of the ground without one
        const u = G.unit(G.sub(w.b, w.a)), n = { x: -u.y, y: u.x };
        const inside = (p) => prints.some((r) => G.pointInPolygon(p, r));
        const dir = [1, -1].find((s) => !inside({ x: mid.x + n.x * s * 0.3, y: mid.y + n.y * s * 0.3 }));
        if (!dir) continue;
        const face = wallOf(floor, usual) / 2, half = G.dist(w.a, w.b) / 2 + 0.15;
        const corner = (along, out2) => ({ x: mid.x + u.x * along + n.x * dir * out2, y: mid.y + u.y * along + n.y * dir * out2 });
        out.push({ id: w.id, floor: floor.id, pts: [corner(-half, face), corner(half, face), corner(half, face + WELL), corner(-half, face + WELL)] });
      }
    });
    for (const w of Grade.wells(floors, floors.grade, usual)) if (w.dug) out.push({ id: w.el.id, floor: w.floor.id, pts: w.ring, drawn: true, steps: w.stair ? w.steps.map((s) => s.ring) : [] });
    return out;
  }

  /* ---------- making and setting out ---------- */

  /* A rectangular lot, street at the bottom. */
  function rectangle(width, depth) {
    return clean({ pts: [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: depth }, { x: 0, y: depth }], sides: ['rear', 'side', 'front', 'side'] });
  }

  const edges = (lot) => lot.pts.map((a, i) => {
    const b = lot.pts[(i + 1) % lot.pts.length];
    return { i, a, b, side: lot.sides[i], length: G.dist(a, b) };
  });

  /* The way out of the lot across an edge. */
  function outOf(lot, i) {
    const a = lot.pts[i], b = lot.pts[(i + 1) % lot.pts.length], u = G.unit(G.sub(b, a)), way = signed(lot.pts) > 0 ? 1 : -1;
    return { x: u.y * way, y: -u.x * way };
  }

  /* Where the house goes to begin with: turned to face the street, centred across, its front at the setback. */
  function setOut(lot, floors, facing = { x: 0, y: 1 }, usual = 0.14) {
    const prints = footprint(floors, usual).outlines.flat();
    if (!prints.length) return lot.house;
    const front = edges(lot).find((e) => e.side === 'front') || edges(lot)[0];
    const out = outOf(lot, front.i), inward = { x: -out.x, y: -out.y }, along = G.unit(G.sub(front.b, front.a));
    const turn = turnOf((Math.atan2(out.y, out.x) - Math.atan2(facing.y, facing.x)) * 180 / Math.PI);
    const shape = prints.map((p) => turned(p, turn));
    const deep = shape.map((p) => G.dot(p, inward)), wide = shape.map((p) => G.dot(p, along));
    const back = lot.rules.front ?? 6;
    const u = G.dot(G.mid(front.a, front.b), along) - (Math.min(...wide) + Math.max(...wide)) / 2;
    const v = G.dot(front.a, inward) + back - Math.min(...deep);
    return { turn, x: along.x * u + inward.x * v, y: along.y * u + inward.y * v };
  }

  /* ---------- measuring ---------- */

  const crosses = (a, b, c, d) => {
    const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  };
  const overlap = (p, q) => p.some((v) => G.pointInPolygon(v, q)) || q.some((v) => G.pointInPolygon(v, p))
    || p.some((a, i) => q.some((c, j) => crosses(a, p[(i + 1) % p.length], c, q[(j + 1) % q.length])));
  // on the line counts as inside
  const within = (shape, lot) => shape.every((v) => G.pointInPolygon(v, lot) || lot.some((a, i) => G.projectOnSegment(v, a, lot[(i + 1) % lot.length]).distance < 0.005))
    && !shape.some((a, i) => lot.some((c, j) => crosses(a, shape[(i + 1) % shape.length], c, lot[(j + 1) % lot.length])));
  // the nearest the shape comes to one boundary edge
  const gap = (shape, edge) => Math.min(...shape.flatMap((v, i) => {
    const next = shape[(i + 1) % shape.length];
    return [G.projectOnSegment(v, edge.a, edge.b).distance, G.projectOnSegment(edge.a, v, next).distance, G.projectOnSegment(edge.b, v, next).distance];
  }));

  const nameOf = (item) => item.name || KINDS[item.kind].name;

  /* Everything that can be measured, and how it stands against the figures the owner gave. Those figures are theirs:
     nothing here says what a bylaw allows. */
  function measure(lot, floors, usual = 0.14, len = (m) => `${m.toFixed(2)} m`, sq = (m2) => `${m2.toFixed(1)} m²`) {
    const print = footprint(floors, usual), house = print.outlines.map((r) => place(lot.house, r)), findings = [];
    const say = (status, what, detail) => findings.push({ status, what, detail });
    const lotArea = area(lot.pts);
    const houseArea = house.reduce((sum, r) => sum + area(r), 0);
    const buildings = lot.items.filter((e) => KINDS[e.kind].covers);
    const otherArea = buildings.reduce((sum, e) => sum + e.w * e.d, 0);
    const coverage = ((houseArea + otherArea) / lotArea) * 100;
    const height = heightOf(floors, usual);
    const sides = edges(lot);
    const clearances = {};
    for (const side of Object.keys(SIDES)) {
      const mine = sides.filter((e) => e.side === side);
      if (mine.length && house.length) clearances[side] = Math.min(...mine.flatMap((e) => house.map((r) => gap(r, e))));
    }
    if (!house.length) say('missing', 'House', 'No rooms are drawn, so there is no house to set on the lot.');
    else {
      if (house.some((r) => !within(r, lot.pts))) say('short', 'Boundary', 'Part of the house is outside the lot.');
      for (const [side, got] of Object.entries(clearances)) {
        const want = lot.rules[side];
        if (want === null) say('missing', SIDES[side], `${len(got)} from the boundary. Enter the setback that applies to compare.`);
        else say(got + 0.005 < want ? 'short' : 'ok', SIDES[side], `${len(got)} from the boundary; your figure is ${len(want)}.`);
      }
    }
    if (!sides.some((e) => e.side === 'front')) say('missing', 'Street', 'Say which side of the lot is the front.');
    say(lot.rules.coverage === null ? 'info' : coverage > lot.rules.coverage + 0.05 ? 'over' : 'ok', 'Lot coverage',
      `${coverage.toFixed(1)}%: house ${sq(houseArea)}, other buildings ${sq(otherArea)}, of ${sq(lotArea)}${lot.rules.coverage === null ? '' : `; your figure is ${lot.rules.coverage}%`}. Bylaws differ in what they count.`);
    if (house.length) {
      say(lot.rules.height === null ? 'info' : height > lot.rules.height + 0.005 ? 'over' : 'ok', 'Height',
        `${len(height)} from grade to ${floors.roof ? 'the top of the roof' : 'the highest ceiling, no roof chosen'}${lot.rules.height === null ? '' : `; your figure is ${len(lot.rules.height)}`}.`);
    }
    const porches = print.porches.map((r) => place(lot.house, r));
    for (const porch of porches) {
      if (!within(porch, lot.pts)) { say('short', 'Porch', 'Part of the porch is outside the lot.'); continue; }
      for (const side of Object.keys(clearances)) {
        const got = Math.min(...sides.filter((e) => e.side === side).map((e) => gap(porch, e))), want = lot.rules[side];
        // said for the street, and wherever a porch comes nearer than the figure given for the house
        if (side === 'front' || (want !== null && got + 0.005 < want)) {
          say('info', 'Porch', `${len(got)} from the ${side === 'flank' ? 'street side' : side} boundary${want === null ? '' : `; your setback figure is ${len(want)}`}. Bylaws often let an open porch reach into a setback by a set amount: confirm it.`);
        }
      }
    }
    for (const item of lot.items.filter((e) => e.kind !== 'easement')) {
      const shape = rect(item);
      if (!within(shape, lot.pts)) say('short', nameOf(item), 'Partly outside the lot.');
      if (KINDS[item.kind].covers && house.some((r) => overlap(shape, r))) say('short', nameOf(item), 'Overlaps the house.');
    }
    const solids = [...house.map((r) => ['The house', r]), ...buildings.map((e) => [nameOf(e), rect(e)])];
    for (const easement of lot.items.filter((e) => e.kind === 'easement')) {
      for (const [name, shape] of solids) if (overlap(shape, rect(easement))) say('short', nameOf(easement), `${name} stands on the easement. Building there is usually not allowed: check the easement’s terms.`);
    }
    for (const garage of lot.items.filter((e) => e.kind === 'garage')) {
      if (house.length) say('info', nameOf(garage), `${len(Math.min(...house.flatMap((r) => rect(garage).map((v) => Math.min(...r.map((a, i) => G.projectOnSegment(v, a, r[(i + 1) % r.length]).distance))))))} from the house. Fire rules for the distance between buildings are not checked.`);
    }
    for (const well of wells(floors, usual)) {
      const shape = place(lot.house, well.pts);
      if (!within(shape, lot.pts)) say('short', 'Window well', 'A basement window well or stairwell reaches past the boundary.');
      else if (buildings.some((e) => overlap(shape, rect(e)))) say('short', 'Window well', 'A basement window well or stairwell runs into another building.');
    }
    // grading should fall away from the house
    const graded = lot.grades.filter((g) => g.to !== null).map((g) => ({ ...g, out: house.length ? Math.min(...house.flatMap((r) => r.map((a, i) => G.projectOnSegment(g, a, r[(i + 1) % r.length]).distance))) : 0 }))
      .sort((a, b) => a.out - b.out);
    if (graded.length > 1 && graded[graded.length - 1].to > graded[0].to + 0.005) say('short', 'Grading', 'A proposed level far from the house is higher than one near it: water may run toward the house. Have the grading designed.');
    return { findings, lotArea, houseArea, otherArea, coverage, height, clearances, house, porches, garages: print.garages.map((r) => place(lot.house, r)) };
  }

  /* ---------- the sun ---------- */

  /* Where the sun stands: bearing from north and height above the horizon, in degrees, for a latitude, a day of the
     year and a solar hour. Good to about a degree, which is all a plan needs. */
  function sun(lat, day, hour) {
    const dec = rad(23.44) * Math.sin((2 * Math.PI * (284 + day)) / 365), h = rad(15 * (hour - 12)), f = rad(lat);
    const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h));
    const az = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(f) - Math.tan(dec) * Math.cos(f)) + Math.PI;
    return { bearing: ((az * 180) / Math.PI + 360) % 360, altitude: (alt * 180) / Math.PI };
  }

  // a compass bearing as a direction on the lot drawing, where north is `north` degrees clockwise from up
  const heading = (lot, bearing) => { const a = rad(lot.north + bearing); return { x: Math.sin(a), y: -Math.cos(a) }; };

  /* The ground a building of this height shades, taking it as flat on top, the slope and the neighbours. */
  function shadow(lot, outline, height, at) {
    if (at.altitude <= 2) return [];
    const dir = heading(lot, at.bearing), far = Math.min(height / Math.tan(rad(at.altitude)), 120);
    const pts = [...outline, ...outline.map((p) => ({ x: p.x - dir.x * far, y: p.y - dir.y * far }))].sort((a, b) => a.x - b.x || a.y - b.y);
    const half = (list) => list.reduce((out, p) => {
      while (out.length > 1 && G.cross(G.sub(out[out.length - 1], out[out.length - 2]), G.sub(p, out[out.length - 2])) <= 0) out.pop();
      out.push(p);
      return out;
    }, []).slice(0, -1);
    return [...half(pts), ...half([...pts].reverse())];
  }

  const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  /* Which way the front, back and sides of the house look. */
  function facings(lot) {
    return edges(lot).filter((e) => e.side).map((e) => {
      const out = outOf(lot, e.i);
      const bearing = (((Math.atan2(out.x, -out.y) * 180) / Math.PI - lot.north) % 360 + 360) % 360;
      return { side: e.side, bearing, points: POINTS[Math.round(bearing / 45) % 8] };
    });
  }

  const Lot = { SIDES, KINDS, RULES, WELL, clean, rectangle, area, edges, outward, joined, footprint, wells, heightOf, place, rect, setOut, measure, sun, heading, shadow, facings, boxOf, turned, nameOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lot;
  else root.Lot = Lot;
})(this);
