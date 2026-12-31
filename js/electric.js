/* Outlets, switches, the breaker panel and alarms checked against what a house in Alberta needs.
   Distances are from the City of Calgary's Homeowners electrical wiring guide (with the 2024 Canadian Electrical
   Code amendments) and, for alarms, the National Building Code, Alberta Edition. A guide is not the code itself:
   an electrician and the inspector have the last word. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');

  const RECEPTACLE = /^(outlet|outlet2|gfci|flooroutlet)$/, GFCI = /^gfci$/, SWITCH = /^(switch|switch3|dimmer)$/;
  const ALL = /^(outlet|outlet2|gfci|flooroutlet|outlet240|switch|switch3|dimmer|datajack|tvjack|smoke|codetector|panel|router|netcabinet|accesspoint)$/;
  const HEIGHT = { outlet: 0.3, outlet2: 0.3, gfci: 1.1, flooroutlet: 0, outlet240: 0.3 };
  const BASE = /^(kbase|ksink|kcorner|basecab|drawerbase|sinkbase|doublesink|hobbase)$/;
  const SINK = /^(ksink|sinkbase|doublesink|drainsink|laundrysink|lsink|builtinvanity|builtinvanityl|floatvanity|cornervanity|vanitytower|legvanity|roundvanity|slabvanity|vanity|drawervanity)$|^(basin|pedestal|cornersink)/;
  const ISLAND = /^(kisland|shakerisland|island|turnisland)$/;
  const BUILT_IN = /^(kbase|ksink|kcorner|krange|ktower|kpantry|kfridge|kunit|basecab|cornercab|drawerbase|sinkbase|hobbase|doublesink|pantry|larder4|openlarder|larderwall|pantrywall|ovenwall|oventower|fridgesurround|builtinshelves|closetlit|mirrorrobe)$/;
  const DRYER = /^(dryer|washstack|washtower|washpair|washpedestal|washcentre|dryertop)$/;

  const is = (el) => !!el && !!el.c && ALL.test(el.style || '');
  const style = (el) => el.style || '';
  const height = (el) => (el.lift > 0 ? el.lift : HEIGHT[style(el)] || 0);
  const corners = (el) => G.rectCorners(el.c, el.w, el.h, el.angle || 0);
  const local = (el, x, y) => G.add(el.c, G.rotate({ x, y }, el.angle || 0));
  /* How far a point is from a piece's footprint; nothing when it is on it. */
  function away(p, el) {
    const q = G.rotate(G.sub(p, el.c), -(el.angle || 0));
    return Math.hypot(Math.max(0, Math.abs(q.x) - el.w / 2), Math.max(0, Math.abs(q.y) - el.h / 2));
  }
  function onEdge(p, a, b) {
    const u = G.sub(b, a), l2 = G.dot(u, u) || 1, t = Math.max(0, Math.min(1, G.dot(G.sub(p, a), u) / l2));
    return { t, d: G.dist(p, G.add(a, G.mul(u, t))) };
  }

  /* The walls of a room walked round as one line: `where(p)` says how far along a point near them is, `at(s)` the
     point that far along, and `free` the stretches not taken by a doorway or by cabinets built against them. */
  function walk(ring, openings, built) {
    const edges = ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length] }));
    let total = 0;
    for (const e of edges) { e.from = total; e.long = G.dist(e.a, e.b); total += e.long; }
    const where = (p, reach = 0.3) => {
      let best = null;
      for (const e of edges) { const q = onEdge(p, e.a, e.b); if (q.d <= reach && (!best || q.d < best.d)) best = { d: q.d, s: e.from + q.t * e.long }; }
      return best && best.s;
    };
    const at = (s) => {
      const u = ((s % total) + total) % total, e = edges.find((x) => u <= x.from + x.long) || edges[edges.length - 1];
      return G.add(e.a, G.mul(G.sub(e.b, e.a), e.long ? (u - e.from) / e.long : 0));
    };
    const taken = edges.filter((e, i) => ring[i].build === 'open').map((e) => [e.from, e.from + e.long]); // no wall, no outlet wanted
    for (const o of openings) for (const e of edges) {
      const p = onEdge(o.a, e.a, e.b), q = onEdge(o.b, e.a, e.b);
      if (p.d <= 0.25 && q.d <= 0.25 && Math.abs(p.t - q.t) * e.long > 0.2) taken.push([e.from + Math.min(p.t, q.t) * e.long, e.from + Math.max(p.t, q.t) * e.long]);
    }
    for (const el of built) for (const e of edges) { // a cabinet standing against this wall takes its own width of it
      const c = corners(el), near = c.filter((p) => onEdge(p, e.a, e.b).d <= 0.12);
      if (near.length < 2) continue;
      const ts = near.map((p) => onEdge(p, e.a, e.b).t);
      taken.push([e.from + Math.min(...ts) * e.long, e.from + Math.max(...ts) * e.long]);
    }
    taken.sort((a, b) => a[0] - b[0]);
    const joined = [];
    for (const [a, b] of taken) { const last = joined[joined.length - 1]; if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b); else joined.push([a, b]); }
    // a stretch runs from the end of one gap to the start of the next, round corners and past the starting point
    const free = joined.length ? joined.map(([, b], i) => [b, i + 1 < joined.length ? joined[i + 1][0] : joined[0][0] + total]) : null;
    return { total, where, at, free };
  }

  /* The point of a stretch of wall furthest from any outlet: how far, and where. `limit` is what is allowed. */
  function furthest(from, to, marks, round) {
    const m = marks.slice().sort((a, b) => a - b);
    if (!m.length) return { d: Infinity, s: (from + to) / 2 };
    const gaps = round ? m.map((s, i) => { const next = i + 1 < m.length ? m[i + 1] : m[0] + (to - from); return { d: (next - s) / 2, s: (s + next) / 2 }; })
      : [{ d: m[0] - from, s: from }, { d: to - m[m.length - 1], s: to }, ...m.slice(1).map((s, i) => ({ d: (s - m[i]) / 2, s: (s + m[i]) / 2 }))];
    return gaps.reduce((a, b) => (b.d > a.d ? b : a));
  }

  /* Whether an outlet is GFCI protected: 'yes', 'no' or 'unknown'. A plain symbol does not say, since a breaker
     or an outlet upstream can give the protection. */
  const protection = (el) => (GFCI.test(style(el)) ? 'yes' : el.gfci === 'yes' || el.gfci === 'no' ? el.gfci : 'unknown');

  /* `rooms` are { ring, name, use }; `warn(text, at, room, level, fix, rule, ids)`; `len(m)` writes a length;
     `stairs(el)` tells a staircase; `facts` is what is known of the house: fuel and garage, each yes, no or unknown.
     A piece only counts for the room it is in: nothing through a wall does. */
  function check(elements, { rooms, wet, len, warn, roomOf, stairs, facts = {} }) {
    const things = elements.filter((e) => e.c);
    const openings = elements.filter((e) => ['door', 'sliding', 'opening'].includes(e.type) && e.a && e.b);
    const inRoom = (r, list) => list.filter((e) => roomOf(e.c, rooms) === r);
    const outlets = things.filter((e) => RECEPTACLE.test(style(e)));
    const power = things.filter((e) => style(e) === 'outlet240');
    const switches = things.filter((e) => SWITCH.test(style(e)));
    const isSink = (e) => e.type === 'sink' || SINK.test(style(e));
    const isBath = (e) => e.type === 'bath' || e.type === 'shower';
    const sinks = things.filter(isSink), baths = things.filter(isBath);
    const named = (r, words) => words.test(r.use || r.name); // a chosen use answers before the name
    const holds = (r, test) => inRoom(r, things).some(test);
    const bathroom = (r) => (r.use ? r.use === 'bathroom' : wet.includes(r) || named(r, /bath|powder|ensuite|washroom|\bwc\b/i));
    const closet = (r) => named(r, /closet|pantry|w\.?i\.?c\b|storage/i);
    const hall = (r) => named(r, /hall|corridor/i);
    const garage = (r) => named(r, /garage/i);
    const laundry = (r) => named(r, /laundry/i) && !named(r, /closet/i);
    const outdoors = (r) => named(r, /deck|patio|porch|yard|balcony|garden|drive/i);
    const bedroom = (r) => (r.use ? r.use === 'bedroom' : !bathroom(r) && !closet(r) && (named(r, /bed(?!ding)|nursery|primary|master|guest/i) || holds(r, (e) => e.type === 'bed')));
    const same = (a, b) => roomOf(a.c, rooms) === roomOf(b.c, rooms);
    const inwards = (r, p) => G.add(p, G.mul(G.unit(G.sub(G.centroid(r.ring), p)), 0.2));
    const say = (rule, text, at, level = 'code', ids = []) => warn(text, at, roomOf(at, rooms), level, null, rule, ids);

    for (const r of rooms) {
      const own = outlets.filter((o) => height(o) <= 1.7);
      if (hall(r)) { // no point of a hallway more than 4.5 m from an outlet
        const xs = r.ring.map((p) => p.x), ys = r.ring.map((p) => p.y), along = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys) ? 'x' : 'y';
        const vals = r.ring.map((p) => p[along]), a = Math.min(...vals), b = Math.max(...vals), marks = inRoom(r, own).map((o) => o.c[along]).sort((p, q) => p - q);
        const gap = marks.length ? Math.max(marks[0] - a, b - marks[marks.length - 1], ...marks.slice(1).map((s, i) => s - marks[i])) : b - a;
        if (!marks.length || gap > 4.52) say('outlet-hall', `this hallway needs outlets no more than 15′ (4.5 m) apart.`, G.centroid(r.ring));
      } else if (garage(r)) {
        const cars = Math.max(1, inRoom(r, things).filter((e) => /^(car|truck|suv|van|golfcart)$/.test(style(e))).length);
        if (inRoom(r, outlets).length < cars) say('outlet-garage', `a garage needs an outlet for each car space (${cars}).`, G.centroid(r.ring));
      } else if (!bathroom(r) && !closet(r) && !outdoors(r) && !named(r, /stair|mechanical|furnace/i) && !laundry(r)) {
        const built = inRoom(r, things).filter((e) => BUILT_IN.test(style(e)) || ['counter', 'wardrobe', 'fridge', 'stove'].includes(e.type));
        const w = walk(r.ring, openings, built), marks = own.map((o) => w.where(o.c)).filter((s) => s !== null && s !== false);
        const stretches = w.free || [[0, w.total]];
        for (const [a, b] of stretches) {
          if (b - a < 0.9) continue;
          const mine = marks.map((s) => (s < a ? s + w.total : s)).filter((s) => s >= a - 0.05 && s <= b + 0.05);
          const far = furthest(a, b, mine, !w.free);
          if (far.d <= 1.82) continue;
          say('outlet-wall', mine.length ? `part of this wall is more than 6′ (1.8 m) from an outlet. Add one near here.` : `this stretch of wall (${len(b - a)}) has no outlet. Walls 3′ (900 mm) or wider need one.`, inwards(r, w.at(far.s)));
        }
      }
      if (laundry(r) && inRoom(r, outlets).length < 2) say('outlet-laundry', 'a laundry room needs an outlet for the washer and at least one more.', G.centroid(r.ring));
      if (bathroom(r)) {
        for (const s of inRoom(r, sinks)) {
          const near = inRoom(r, outlets).filter((o) => away(o.c, s) <= 1.02);
          if (near.some((o) => protection(o) === 'yes')) continue;
          const unsure = near.filter((o) => protection(o) === 'unknown');
          if (unsure.length) say('outlet-basin', `confirm that the outlet by this basin is GFCI protected.`, s.c, 'info', [s.id, ...unsure.map((o) => o.id)]);
          else say('outlet-basin', `add a GFCI outlet within 3′ 3″ (1 m) of this basin.`, s.c, 'code', [s.id]);
        }
      }
      // counters: nowhere along one more than 900 mm from an outlet above it
      const counters = inRoom(r, things).filter((e) => (BASE.test(style(e)) || e.type === 'counter') && !ISLAND.test(style(e)) && !bathroom(r) && !laundry(r));
      const above = inRoom(r, outlets).filter((o) => height(o) >= 0.9 && height(o) <= 1.5);
      for (const c of counters.filter((e) => !isSink(e))) {
        const n = Math.max(1, Math.round(c.w / 0.2)), bare = Array.from({ length: n }, (_, i) => local(c, -c.w / 2 + (c.w * (i + 0.5)) / n, -c.h / 2))
          .find((p) => !above.some((o) => G.dist(o.c, p) <= 0.95));
        if (bare) { say('outlet-counter', `part of this counter is more than 3′ (900 mm) from an outlet above it.`, bare, 'code', [c.id]); break; }
      }
    }

    for (const island of things.filter((e) => ISLAND.test(style(e)) && e.w >= 0.6 && e.h >= 0.3)) {
      if (!outlets.some((o) => same(o, island) && away(o.c, island) <= 0.08)) say('outlet-island', 'a kitchen island needs an outlet on it.', island.c, 'code', [island.id]);
    }

    for (const o of outlets) {
      if (protection(o) === 'yes') continue;
      const near = [...sinks, ...baths].map((s) => ({ s, d: away(o.c, s) })).filter(({ s, d }) => d <= 1.5 && same(s, o)).sort((a, b) => a.d - b.d)[0];
      if (!near) continue;
      const from = `this outlet is ${len(near.d)} from ${isBath(near.s) ? 'the bath or shower' : 'a sink'}. Within 5′ (1.5 m) it must be GFCI protected.`;
      if (protection(o) === 'no') say('outlet-gfci', from, o.c, 'code', [o.id]);
      else say('outlet-gfci', `${from} The plan does not say whether it is: please confirm.`, o.c, 'info', [o.id]);
    }

    for (const e of things) { // the big appliances need their own 240 volt outlets
      const what = e.type === 'stove' || /^(range|krange|stove)$/.test(style(e)) ? ['range', 1] : DRYER.test(style(e)) ? ['dryer', 1.5] : null;
      if (what && !power.some((o) => same(o, e) && away(o.c, e) <= what[1])) say('outlet-240', `an electric ${what[0]} needs a 240 V outlet behind it.`, e.c, 'block', [e.id]);
    }

    for (const s of switches) {
      const d = Math.min(Infinity, ...baths.filter((b) => roomOf(b.c, rooms) === roomOf(s.c, rooms)).map((b) => away(s.c, b)));
      if (d < 0.5) say('switch-bath', `this switch is ${len(d)} from the bath or shower. Switches must be at least 20″ (500 mm) away, and more than 3′ 3″ (1 m) where possible.`, s.c, 'code', [s.id]);
      else if (d < 1) say('switch-bath', `this switch is within 3′ 3″ (1 m) of the bath or shower, so it must be GFCI protected.`, s.c, 'tip', [s.id]);
    }

    const flight = things.find((e) => stairs(e));
    if (flight && switches.filter((s) => style(s) === 'switch3').length === 0) say('switch-stair', 'stairs of four or more steps need a three-way switch at the top and the bottom.', flight.c, 'code', [flight.id]);

    const panels = things.filter((e) => style(e) === 'panel');
    for (const p of panels) {
      const r = roomOf(p.c, rooms);
      if (r && (bathroom(r) || closet(r) || named(r, /stair/i))) say('panel-place', 'a breaker panel cannot go in a bathroom, clothes closet or stairway.', p.c, 'code', [p.id]);
      if (height(p) + (p.tall > 0 ? p.tall : 0.6) > 1.72 && p.lift > 1.12) say('panel-height', `no breaker may be more than 5′ 7″ (1.7 m) above the floor. Lower this panel.`, p.c, 'code', [p.id]);
      const front = [-0.3, 0, 0.3].flatMap((x) => [0.3, 0.6, 0.9].map((d) => local(p, x, p.h / 2 + d)));
      const block = things.find((e) => e !== p && !ALL.test(style(e)) && !(e.lift > 0.3) && !/^(rug|roundrug|drain)$/.test(style(e)) && front.some((q) => away(q, e) === 0));
      if (block) say('panel-clearance', `a breaker panel needs 3′ 3″ (1 m) of clear floor in front of it.`, p.c, 'block', [p.id, block.id]);
    }

    // alarms
    const combo = (e) => style(e) === 'codetector' && !!(e.unit && e.unit.combo);
    const smoke = things.filter((e) => style(e) === 'smoke' || combo(e)), co = things.filter((e) => style(e) === 'codetector');
    const beds = rooms.filter(bedroom);
    if (rooms.length && !smoke.length) warn('This storey needs a smoke alarm.', G.centroid((rooms.find((r) => hall(r)) || rooms[0]).ring), null, 'code', null, 'smoke-storey');
    // fuel-burning equipment or an attached garage is what calls for a carbon monoxide alarm
    const garaged = facts.garage === 'yes' || rooms.some(garage), needsCo = facts.fuel === 'yes' || garaged;
    const noCo = facts.fuel === 'no' && facts.garage === 'no' && !garaged;
    for (const r of beds) {
      const mid = G.centroid(r.ring), inside = (e) => roomOf(e.c, rooms) === r;
      if (!smoke.some(inside)) say('smoke-bedroom', 'every bedroom needs a smoke alarm.', mid);
      const doors = openings.filter((o) => r.ring.some((a, i) => onEdge(G.mid(o.a, o.b), a, r.ring[(i + 1) % r.ring.length]).d <= 0.25)).map((o) => G.mid(o.a, o.b));
      if (noCo || co.some((e) => inside(e) || doors.some((d) => G.dist(e.c, d) <= 5))) continue;
      const at = G.add(mid, { x: 0.25, y: 0 }), none = `no carbon monoxide alarm in this bedroom or within 16′ (5 m) of its door.`;
      if (needsCo) say('co-bedroom', none, at);
      else say('co-bedroom', `${none} Whether one is needed is not known: say whether the house burns fuel or has an attached garage.`, at, 'info');
    }
  }

  const Electric = { check, is, walk, height, protection, RECEPTACLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = Electric;
  else root.Electric = Electric;
})(this);
