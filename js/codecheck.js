/* Building code checks for a new Part 9 house in Alberta. Each was written against the article named in the rule
   pack; the code's own text is not copied here. A check says "violation" only where what is drawn settles it.
   Where the drawing cannot settle it, the finding says what is missing or needs a person to confirm. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const St = need('./stairs.js', 'Stairs');
  const S = need('./spatial.js', 'Spatial');
  const Fl = need('./floors.js', 'Floors');
  const Lighting = need('./lighting.js', 'Lighting');

  const EPS = 0.004; // a few millimetres of drawing tolerance
  const STAIR = { rise: 0.2, riseMin: 0.125, spiralRise: 0.24, run: 0.255, runMax: 0.355, width: 0.86, spiralWidth: 0.66, flight: 3.7, landing: 1.1 };
  const HALL = { width: 0.86, narrow: 0.71 };
  const CEILING = { room: 2.1, basement: 2.0, garage: 2.0 };
  const DOOR = { bath: 0.76 };
  const EGRESS = { area: 0.35, side: 0.38 };
  const SILL = 0.9, BASEMENT = -1;
  const LIT = ['kitchen', 'bedroom', 'living', 'laundry', 'dining', 'bathroom', 'hall', 'mechanical'];
  const FIXED = ['picture', 'block'], OPENABLE = ['', 'casement', 'sliding', 'hung', 'awning', 'louvre'];
  const FAN_L = [16, 18, 22, 26, 30]; // least principal fan capacity, litres a second, for 1 to 5 bedrooms

  const mm = (m) => `${Math.round(m * 1000)} mm`;
  const mid = (pts) => pts.reduce((c, p) => ({ x: c.x + p.x / pts.length, y: c.y + p.y / pts.length }), { x: 0, y: 0 });
  const centre = (room) => mid(room.ring);
  const isSwitch = (e) => /^(switch|switch3|dimmer)$/.test(e.style || '');
  const isLight = (e) => { const s = Lighting.spec(e); return !!s && !['lamp', 'tablelamp', 'under'].includes(s.kind); };

  /* ---------- stairs ---------- */

  const stairsIn = (elements) => elements.filter((e) => e.c && St.is(e));
  const planOf = (el, climb, drop) => {
    const tall = el.tall > 0 ? el.tall : el.stair && el.stair.down ? drop : climb;
    return St.layout(tall ? { ...el, tall } : el);
  };
  const widthOf = (plan) => {
    const s = plan.steps.find((q) => !q.landing) || plan.steps[0];
    return G.dist(s.left[0], s.right[0]);
  };

  function stairs(floor, say) {
    const list = stairsIn(floor.elements).map((el) => ({ el, plan: planOf(el, floor.climb, floor.drop), down: !!(el.stair && el.stair.down) }));
    // only one stair between two floors has to be the full width
    const wide = (down) => list.some((x) => x.down === down && x.plan.kind !== 'spiral' && widthOf(x.plan) >= STAIR.width - EPS);
    for (const { el, plan, down } of list) {
      const spiral = plan.kind === 'spiral', curved = plan.kind === 'curved';
      const run = St.depthOf(plan) || plan.going, width = widthOf(plan), rise = plan.rise, o = plan.o;
      const top = spiral ? STAIR.spiralRise : STAIR.rise;
      const bad = (rule, text, as) => say(rule, text, el.c, [el.id], as);
      if (rise > top + EPS / 10) bad('stair-rise', `Stair risers are ${mm(rise)}; the most allowed is ${mm(top)}. Add steps.`);
      if (!spiral && rise < STAIR.riseMin - EPS / 10) bad('stair-rise', `Stair risers are ${mm(rise)}; the least allowed is ${mm(STAIR.riseMin)}. Use fewer steps.`);
      if (!spiral && !curved && run < STAIR.run - EPS) bad('stair-run', `Stair treads run ${mm(run)}; at least ${mm(STAIR.run)} is needed.`);
      if (!spiral && !curved && run > STAIR.runMax + EPS) bad('stair-run', `Stair treads run ${mm(run)}; no more than ${mm(STAIR.runMax)} is allowed.`);
      if (spiral && width < STAIR.spiralWidth - EPS) bad('stair-width', `This spiral stair is ${mm(width)} wide; at least ${mm(STAIR.spiralWidth)} is needed.`);
      if (!spiral && width < STAIR.width - EPS && !wide(down)) bad('stair-width', `These stairs are ${mm(width)} wide. At least one stair between these floors must be ${mm(STAIR.width)}.`);
      if (['straight', 'winder', 'curved'].includes(plan.kind) && plan.height > STAIR.flight + EPS) bad('stair-flight', `One flight climbs ${plan.height.toFixed(2)} m; the most without a landing is ${STAIR.flight} m.`);
      if (spiral) bad('stair-spiral', 'A spiral stair has its own limits (handrails both sides, not an exit). Have them checked.', 'professional');
      if (curved) bad('stair-tapered', 'Curved treads need at least 150 mm at the narrow end and a set run beside the handrail. These are not measured: have them checked.', 'professional');
      if (plan.risers > 2 && o.rail === 'none') {
        if (o.walls === 'none') bad('stair-handrail', 'These stairs have no handrail or railing. A handrail is needed on at least one side.');
        else bad('stair-handrail', 'No handrail is set on these stairs. Show one on at least one side.', 'missing');
      }
      if (o.style === 'handrail' && o.rail !== 'none' && plan.height > 0.6) bad('stair-guard-openings', 'This railing has posts and a handrail only. Where a side is open, its openings must stop a 100 mm ball (150 mm at the steps).', 'professional');
    }
  }

  /* A door right at the head or foot of a flight needs a landing in front of it. */
  function landings(floor, say) {
    const doors = floor.elements.filter((e) => e.type === 'door' && e.a && e.b && e.style !== 'garage');
    if (!doors.length) return;
    const ends = [];
    const add = (list, climb, drop, head) => {
      for (const el of list) {
        if (el.stair && el.stair.down) continue;
        const plan = planOf(el, climb, drop), step = plan.steps[head ? plan.steps.length - 1 : 0];
        if (!step) continue;
        const near = St.place(el, mid([step.left[0], step.right[0]])), far = St.place(el, mid([step.left[step.left.length - 1], step.right[step.right.length - 1]]));
        const edge = head ? far : near, out = G.unit(head ? G.sub(far, near) : G.sub(near, far));
        ends.push({ el, head, edge, out, width: widthOf(plan) });
      }
    };
    add(stairsIn(floor.elements), floor.climb, floor.drop, false);
    if (floor.below) add(stairsIn(floor.below.elements), floor.below.climb, 0, true);
    for (const e of ends) {
      const need_ = Math.min(e.width, STAIR.landing), across = { x: -e.out.y, y: e.out.x };
      for (const door of doors) {
        const centreOf = G.mid(door.a, door.b), u = G.unit(G.sub(door.b, door.a));
        const d = G.dot(G.sub(centreOf, e.edge), e.out), side = Math.abs(G.dot(G.sub(centreOf, e.edge), across));
        if (d < -0.1 || d >= need_ - 0.05 || side > e.width / 2 || Math.abs(G.dot(u, across)) < 0.95) continue;
        const swing = G.mul({ x: -u.y, y: u.x }, door.side || 1);
        if (e.head && G.dot(swing, e.out) > 0) continue; // at the top, a door that swings away from the stair needs no landing
        say('stair-landing', `A door is ${mm(Math.max(0, d))} from the ${e.head ? 'top' : 'foot'} of the stairs. A landing at least ${mm(need_)} deep is needed${e.head ? ', unless the door swings away from the stair' : ''}.`, centreOf, [door.id, e.el.id]);
      }
    }
  }

  /* A stair of four or more risers is switched with three-way switches at its foot and its head (9.34.2.3). The
     article gives no distance: within 3 m of the end is our measure of "at". */
  function stairSwitches(floor, say, ground) {
    const three = floor.elements.filter((e) => e.c && (e.style === 'switch3' || (isSwitch(e) && /three-way/i.test(e.item || ''))));
    const begun = floor.elements.some((e) => e.c && (isSwitch(e) || isLight(e)));
    // a basement with nothing finished in it and no door outside may be switched at the head alone
    const plain = floor.index < ground && floor.rooms.every((r) => ['mechanical', 'closet', 'other', '', undefined].includes(r.use))
      && !floor.elements.some((e) => e.type === 'door' && e.a && exterior(e, floor.rooms, 0.14));
    const ends = [];
    const add = (list, climb, drop, head) => {
      for (const el of list) {
        const plan = planOf(el, climb, drop), step = plan.steps[head ? plan.steps.length - 1 : 0];
        if (!step || plan.risers < 4 || (el.stair && el.stair.down)) continue;
        const i = head ? step.left.length - 1 : 0;
        ends.push({ el, head, at: St.place(el, mid([step.left[i], step.right[head ? step.right.length - 1 : 0]])) });
      }
    };
    add(stairsIn(floor.elements), floor.climb, floor.drop, false);
    if (floor.below) add(stairsIn(floor.below.elements), floor.below.climb, 0, true);
    for (const e of ends) {
      if (three.some((s) => G.dist(s.c, e.at) <= 3)) continue;
      const where = e.head ? 'head' : 'foot';
      if (!e.head && plain) say('stair-switches', 'No three-way switch is at the foot of these stairs. One switch at the head is enough only if this basement is unfinished and has no outside door.', e.at, [e.el.id], 'missing');
      else say('stair-switches', `No three-way switch is at the ${where} of these stairs. Stairs of four or more risers need one at the head and one at the foot.`, e.at, [e.el.id], begun ? undefined : 'missing');
    }
  }

  /* ---------- rooms ---------- */

  /* The narrowest way across a room: between walls that face each other. */
  function narrowest(pts) {
    let best = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], u = G.unit(G.sub(b, a));
      for (let j = i + 2; j < pts.length; j++) {
        const c = pts[j], d = pts[(j + 1) % pts.length], v = G.unit(G.sub(d, c));
        if (G.dot(u, v) > -0.98) continue;
        const along = (p) => G.dot(G.sub(p, a), u), [c0, c1] = [along(c), along(d)].sort((x, y) => x - y);
        const from = Math.max(0, c0), to = Math.min(G.dist(a, b), c1);
        if (to - from < 0.25) continue;
        const here = G.add(a, G.mul(u, (from + to) / 2)), there = G.projectOnSegment(here, c, d);
        if (there.distance > 0.05 && there.distance < best && G.pointInPolygon(G.mid(here, there.point), pts)) best = there.distance;
      }
    }
    return best;
  }

  function ceilings(floor, ground, facts, say) {
    const rooms = floor.rooms.filter((r) => r.use !== 'outdoor');
    if (!rooms.length) return;
    const high = floor.height, at = centre(rooms[0]), basement = floor.index - ground <= BASEMENT;
    const garage = rooms.find((r) => r.use === 'garage');
    if (garage && high < CEILING.garage - EPS) say('ceiling-height', `The garage has ${mm(high)} of height; ${mm(CEILING.garage)} is needed.`, centre(garage), [garage.id]);
    if (rooms.every((r) => r.use === 'garage') || high >= CEILING.room - EPS) return;
    if (basement && high >= CEILING.basement - EPS) say('ceiling-height', `This basement has ${mm(high)} of height. That passes only while it is unfinished (${mm(CEILING.basement)}); finished rooms need ${mm(CEILING.room)}.`, at, [], 'missing');
    else if (facts.suite === 'yes' && high >= 1.95 - EPS) say('ceiling-height', `The ceiling is ${mm(high)}. A secondary suite may be 1950 mm, the rest of the house needs ${mm(CEILING.room)}. Say which this floor is.`, at, [], 'missing');
    else say('ceiling-height', `The ceiling on this floor is ${mm(high)}; ${mm(basement ? CEILING.basement : CEILING.room)} is needed.`, at, []);
  }

  function halls(floor, usual, say) {
    for (const r of floor.rooms) {
      if (r.use !== 'hall' || r.inner.length < 4) continue;
      const w = narrowest(r.inner);
      if (w >= HALL.width - EPS || !Number.isFinite(w)) continue;
      if (w < HALL.narrow - EPS) say('hall-width', `This hallway narrows to ${mm(w)}; at least ${mm(HALL.width)} is needed.`, centre(r), [r.id]);
      else say('hall-width', `This hallway narrows to ${mm(w)}. ${mm(HALL.width)} is needed unless only bedrooms and bathrooms are at its far end and there is a second exit.`, centre(r), [r.id], 'professional');
    }
  }

  /* One door to each kind of bath fixture, off a full-width hallway, takes a 760 mm door. */
  function bathDoors(floor, usual, say) {
    const rooms = floor.rooms, wide = rooms.filter((r) => r.use === 'hall' && narrowest(r.inner) >= HALL.width - EPS);
    if (!wide.length) return;
    const onHall = new Set(wide.flatMap((h) => S.doorways(h, rooms, floor.elements, usual).map((w) => w.door)));
    const served = rooms.filter((r) => r.use === 'bathroom').flatMap((r) => S.doorways(r, rooms, floor.elements, usual).filter((w) => onHall.has(w.door)).map((w) => ({ r, door: w.door })));
    const size = (d) => (d.type === 'door' ? M.doorSize(d) : G.dist(d.a, d.b));
    for (const [type, name] of [['toilet', 'toilet'], ['bath', 'bathtub'], ['shower', 'shower']]) {
      const to = served.filter((x) => x.r.items.some((e) => e.type === type));
      if (to.length && !to.some((x) => size(x.door) >= DOOR.bath - EPS)) say('door-bath-hall', `No doorway from the hallway to a ${name} takes a ${mm(DOOR.bath)} door. At least one must.`, G.mid(to[0].door.a, to[0].door.b), [to[0].door.id]);
    }
  }

  /* The room on each side of a door or window; null is outside the house. */
  function sides(o, rooms, usual) {
    const m = G.mid(o.a, o.b), u = G.unit(G.sub(o.b, o.a)), n = { x: -u.y, y: u.x };
    return [1, -1].map((s) => {
      const r = S.roomOf(G.add(m, G.mul(n, s * (usual / 2 + 0.15))), rooms);
      return r && r.use !== 'outdoor' ? r : null;
    });
  }
  const exterior = (o, rooms, usual) => sides(o, rooms, usual).filter((r) => !r).length === 1;

  function garageDoors(floor, usual, say) {
    for (const d of floor.elements) {
      if (d.type !== 'door' || d.style === 'garage' || !d.a) continue;
      const [a, b] = sides(d, floor.rooms, usual);
      if (!a || !b || (a.use === 'garage') === (b.use === 'garage')) continue;
      const other = a.use === 'garage' ? b : a, at = G.mid(d.a, d.b);
      if (other.use === 'bedroom') say('garage-door-bedroom', 'A door from the garage opens into a bedroom. It must not.', at, [d.id]);
      else say('garage-door', 'The door from the garage must be tight fitting, weather-stripped and self-closing. Note it in the door schedule.', at, [d.id], 'missing');
    }
  }

  /* Sill and height of a window as the 3D view draws it. */
  function windowSize(el, wall) {
    const sill = el.lift >= 0 && el.lift < wall ? el.lift : el.style === 'high' ? wall - 0.7 : el.style === 'picture' ? 0.5 : 0.9;
    const tall = el.tall > 0 ? el.tall : el.style === 'high' ? 0.5 : el.style === 'picture' ? 1.6 : 1.2;
    return { sill, high: Math.max(0, Math.min(wall - sill, tall)), wide: G.dist(el.a, el.b) };
  }
  const openable = (w) => !FIXED.includes(w.style || '') && OPENABLE.includes(w.style || '') && !w.winShape && !['steel', 'stained'].includes(w.winBars);
  const clearOf = (w, s) => (w.style === 'sliding' ? [s.wide / 2 - 0.08, s.high - 0.1] : w.style === 'hung' ? [s.wide - 0.1, s.high / 2 - 0.08] : [s.wide - 0.1, s.high - 0.1]);
  const roomy = ([a, b]) => a >= EGRESS.side - EPS && b >= EGRESS.side - EPS && a * b >= EGRESS.area - EPS;

  const onRoom = (o, room, usual) => M.distanceToEdges(G.mid(o.a, o.b), room.ring, true) <= usual / 2 + 0.1;

  function bedroomExits(floor, ground, usual, say) {
    const windows = floor.elements.filter((e) => e.type === 'window' && e.a && e.b);
    const doors = floor.elements.filter((e) => (e.type === 'door' || e.type === 'sliding') && e.a && e.b);
    for (const r of floor.rooms) {
      if (r.use !== 'bedroom') continue;
      const at = centre(r), out = (o) => onRoom(o, r, usual) && exterior(o, floor.rooms, usual);
      if (floor.index < ground) {
        const dug = windows.filter(out).filter((w) => w.well);
        if (!dug.length) say('window-well', 'A basement bedroom window that opens into a well needs 760 mm clear in front of it, with nothing that stops someone getting out.', at, [r.id], 'professional');
        else if (dug.every((w) => w.well.out < 0.76)) say('window-well', `This bedroom’s window well reaches ${mm(Math.max(...dug.map((w) => w.well.out)))} from the wall. It needs 760 mm clear in front of the window, measured with the window open.`, at, [r.id, ...dug.map((w) => w.id)]);
        else if (dug.some((w) => w.well.cover)) say('window-well', 'This bedroom’s window well has a cover. It must open from inside without keys, tools or special knowledge.', at, [r.id, ...dug.map((w) => w.id)], 'professional');
      }
      if (doors.some(out)) continue;
      const mine = windows.filter(out);
      if (!mine.length) { say('egress-window', 'This bedroom has no outside window or door. It needs one to get out by, unless the house is sprinklered.', at, [r.id]); continue; }
      const sized = mine.map((w) => ({ w, s: windowSize(w, floor.height) }));
      const framed = sized.filter(({ s }) => roomy([s.wide, s.high]));
      if (!framed.length) say('egress-window', `This bedroom's windows are too small to get out by: the opening must be ${EGRESS.area} m² with no side under ${mm(EGRESS.side)}.`, at, [r.id, ...mine.map((w) => w.id)]);
      else if (framed.every(({ w }) => FIXED.includes(w.style || ''))) say('egress-window', 'This bedroom has only fixed windows. It needs one that opens.', at, [r.id, ...mine.map((w) => w.id)]);
      else if (!framed.some(({ w, s }) => openable(w) && roomy(clearOf(w, s)))) say('egress-window', `Check the clear opening of this bedroom's window: it must be ${EGRESS.area} m² with no side under ${mm(EGRESS.side)} when open.`, at, [r.id, ...mine.map((w) => w.id)], 'professional');
    }
  }

  function windowGuards(floor, ground, say) {
    if (floor.index <= ground) return;
    for (const w of floor.elements) {
      if (w.type !== 'window' || !w.a || FIXED.includes(w.style || '')) continue;
      if (windowSize(w, floor.height).sill < SILL - EPS) say('window-guard', `This upstairs window's sill is under ${mm(SILL)}. If it opens, it needs a guard or a limiter.`, G.mid(w.a, w.b), [w.id], 'missing');
    }
  }

  function platforms(floor, say) {
    for (const el of floor.elements) {
      if (el.style === 'floorfill' && el.c && el.lift > 0.6 + EPS && !el.storage) say('platform-guard', `This platform is ${mm(el.lift)} up. Over 600 mm its open sides need a guard 900 mm high.`, el.c, [el.id], 'missing');
    }
  }

  /* ---------- lighting and ventilation ---------- */

  function lighting(floor, floors, ground, usual, say) {
    const rooms = floor.rooms.filter((r) => r.use !== 'outdoor');
    if (!rooms.length) return;
    const lights = floor.elements.filter((e) => e.c && isLight(e)), switches = floor.elements.filter((e) => e.c && isSwitch(e));
    if (!lights.length && !switches.length) { say('light-required', 'No lights or switches are drawn on this floor yet.', centre(rooms[0]), [], 'missing'); return; }
    for (const r of rooms) {
      if (![...LIT, 'garage'].includes(r.use)) continue;
      const rule = r.use === 'garage' ? 'light-garage' : 'light-required', name = r.name || 'This room';
      const lit = lights.some((e) => S.roomOf(e.c, floor.rooms) === r);
      if (!lit) {
        if (r.use === 'bedroom' || r.use === 'living') say(rule, `${name} has no light fitting. It needs one on a wall switch, or a switched outlet.`, centre(r), [r.id], 'missing');
        else say(rule, `${name} has no light fitting. It needs one.`, centre(r), [r.id]);
        continue;
      }
      const ways = S.doorways(r, floor.rooms, floor.elements, usual);
      const worked = switches.some((e) => S.roomOf(e.c, floor.rooms) === r || ways.some((w) => G.dist(e.c, w.mid) < 1.2));
      if (!worked) say(rule, `${name} has a light and no wall switch in it or by its door.`, centre(r), [r.id], 'missing');
    }
    // entrances are at ground level, and also a basement's own door where it comes out past the floor above
    if (floor.index > ground) return;
    const over = floor.index < ground ? ((floors.find((f) => f.index === ground) || {}).rooms || []) : null; // the model's floors
    if (over && !over.length) return;
    const outFrom = (d) => { const u = G.unit(G.sub(d.b, d.a)), n = { x: -u.y, y: u.x }, k = sides(d, floor.rooms, usual)[0] ? -1 : 1; return G.add(G.mid(d.a, d.b), G.mul(n, k * (usual / 2 + 0.3))); };
    for (const d of floor.elements) {
      if ((d.type !== 'door' && d.type !== 'sliding') || !d.a || d.style === 'garage' || !exterior(d, floor.rooms, usual)) continue;
      if (over && S.roomOf(outFrom(d), over)) continue; // under the house: a door to a space not drawn
      const at = G.mid(d.a, d.b);
      if (!lights.some((e) => G.dist(e.c, at) < 1.8 && !S.roomOf(e.c, rooms))) say('light-entrance', 'This outside door has no exterior light. Every entrance needs one, switched from inside.', at, [d.id]);
    }
  }

  function exhaust(floor, say) {
    const fan = (r) => r.items.some((e) => e.style === 'exhaust');
    for (const r of floor.rooms) {
      if (r.use === 'bathroom' && r.items.some((e) => e.type === 'toilet' || e.type === 'bath' || e.type === 'shower') && !fan(r)) say('fan-bath', 'No exhaust fan is drawn here. One of 25 L/s is needed unless the main ventilation fan draws from this room.', centre(r), [r.id], 'missing');
      if (r.use === 'kitchen' && !fan(r) && !floor.elements.some((e) => e.c && /hood/.test(e.style || '') && S.roomOf(e.c, floor.rooms) === r)) say('fan-kitchen', 'No range hood or exhaust fan is drawn here. One of 50 L/s is needed unless the main ventilation fan draws from the kitchen.', centre(r), [r.id], 'missing');
    }
  }

  /* One floor: [{ rule, text, at, ids, as }]. `as` is left out where the drawing settles the matter. */
  function onFloor(floors, floor, model, facts, ground) {
    const out = [], say = (rule, text, at, ids = [], as) => out.push({ rule, text, at, ids, ...(as ? { as } : {}) });
    stairs(floor, say);
    landings(floor, say);
    stairSwitches(floor, say, ground);
    ceilings(floor, ground, facts, say);
    halls(floor, model.usual, say);
    bathDoors(floor, model.usual, say);
    garageDoors(floor, model.usual, say);
    bedroomExits(floor, ground, model.usual, say);
    windowGuards(floor, ground, say);
    platforms(floor, say);
    lighting(floor, model.floors, ground, model.usual, say);
    exhaust(floor, say);
    return out;
  }

  /* About the whole house: things a plan sketch cannot show, listed so they are not forgotten. */
  function building(model, facts, zone = '7A') {
    const rooms = model.floors.flatMap((f) => f.rooms), out = [];
    if (!rooms.length) return out;
    const say = (rule, text, as = 'professional') => out.push({ rule, text, as });
    const beds = rooms.filter((r) => r.use === 'bedroom').length;
    say('smoke-wiring', 'Smoke alarms must be hard-wired with battery backup and interconnected, so one sounding sounds them all.', 'missing');
    if (zone === '7A') {
      say('energy-windows', 'For climate zone 7A: Windows and doors need U 1.61 or better (or Energy Rating 25); skylights U 2.75. Put the ratings in the window schedule.', 'missing');
      say('energy-insulation', 'Zone 7A insulation, effective RSI, without and with a heat-recovery ventilator: attic 10.43 and 8.67; walls 3.08 and 2.97; foundation walls 3.46 and 2.98; floors over unheated space 5.02.', 'missing');
    } else {
      // the values for other zones are not held here: better said than borrowed from another climate
      const where = zone ? `This house is in climate zone ${zone}, whose values are not held here` : 'Say which climate zone the house is in';
      say('energy-windows', `${where}. Read the window and door ratings for the zone in article 9.36.2.7.`, 'missing');
      say('energy-insulation', `${where}. Read the insulation values for the zone in articles 9.36.2.6 and 9.36.2.8.`, 'missing');
    }
    if (beds) say('ventilation-fan', beds > 5 ? 'With more than five bedrooms the ventilation system needs a designer.' : `The house needs a main ventilation fan of at least ${FAN_L[beds - 1]} L/s (${beds} bedroom${beds === 1 ? '' : 's'}), with its own marked switch.`);
    if (facts.garage === 'yes' || rooms.some((r) => r.use === 'garage')) say('garage-separation', 'An attached garage needs an air barrier between it and the house, and 12.7 mm gypsum board or equal on its walls and ceiling.');
    if (facts.suite === 'yes') say('suite-separation', 'A secondary suite needs a fire separation from the rest of the house, its own exit and interconnected alarms throughout. Have this designed.');
    say('limiting-distance', 'Window area depends on the distance to the property line: under 1.2 m, no glazed openings. The property line is not drawn.', 'missing');
    say('foundation', 'Footing size and depth, drainage, damp-proofing and the soil-gas barrier with its rough-in depend on the soil and site. Have them designed.');
    return out;
  }

  const Codecheck = { onFloor, building, narrowest, windowSize, GROUND: Fl.GROUND };
  if (typeof module !== 'undefined' && module.exports) module.exports = Codecheck;
  else root.Codecheck = Codecheck;
})(this);
