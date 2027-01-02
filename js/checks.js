/* Two things worked out from the drawn plan: clearance warnings, and how much flooring, paint and trim
   each room takes. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const W = need('./walls.js', 'Walls');
  // looked up when asked: assetinfo.js may load after this
  let assetInfo;
  const assets = () => assetInfo || (assetInfo = need('./assetinfo.js', 'AssetInfo'));

  const OPENINGS = ['door', 'sliding', 'opening', 'window'];
  const HINGED = ['', 'double', 'french', 'swing', 'pivot'];

  /* ---------- what stands on the floor ---------- */

  // lies flat, hangs overhead or is fixed to a wall, so nobody walks into it
  const FLAT = /^(rug|roundrug|charcoalrug|waverug|floorvoid|floorhole|floorfill|gablewall|yogamat|walltv|screen|curtain|skylight|ceilingfan|splashtile|splashslab|splashzellige|splashvert|splashwall|potfiller|bathscreen|rainarm|showerslide|showercolumn|tileniche|bottleshelf|hooktowel|fruitbowl|branchjug|dryvase|handbag|oakmirrors|worktopslab|kitchentap|blacktap|underlight|soffit|outlet|grabbar|towelrail|drain|hatch|beam|ramp|railing|chimney|niche|landing)$/;
  const OFF_FLOOR = ['Lighting', 'Electrical', 'Plan symbols', 'Decks and ground', 'Pools', 'Mirrors', 'People and pets'];
  const NAMED_FLAT = /\b(rug|mat|runner|painting|artwork|wall art|mirror|pendant|chandelier|ceiling light|shelf, wall)\b/i;

  const SEAT = /chair|stool|ottoman|pouf|bench/i;
  const OPENS = /^(kunit|closetlit|kfridge|frenchfridge|steelfridge|wardrobe|kidwardrobe)$/;
  const reaches = new WeakMap(); // a piece is not changed in place, so its doors are worked out once
  const ISLAND = /island/i;
  const KITCHEN = /^(kbase|ksink|kcorner|krange|ktower|kunit|kisland|basecab|cornercab|drawerbase|sinkbase|hobbase|doublesink|pantry|larder4|openlarder|larderwall|pantrywall|ovenwall|oventower|fridgesurround|steelfridge|frenchfridge|freezer|range|walloven|dishwasher|l|ucounter|island|bar|shakerisland|waterfall)$/;
  const BIG_TYPES = ['bed', 'sofa', 'wardrobe', 'counter', 'stove', 'fridge', 'bath', 'shower', 'column'];
  const BIG_STYLES = /^(dine|roundset|ovaltable|diningtall|diningcurve|pedtable|leathersofa|leathersectional|lowsofa2|lowsofa3|highsofa|highsofa2|lowsectional|usofa|curvedsofa|sofabed|sideboard|bookshelf|dresser|piano|grand|desk|ldesk|execdesk|washer|dryer|washstack|washertop|dryertop|washtower|washcentre|washpair|washpedestal)$/;
  const DINING = /^(dine|roundset|ovaltable|diningtall|diningcurve|pedtable)$/;
  const BESIDE_BED = /nightstand|bedside|night table/i;

  function solid(el, name, group) {
    if (!M.BOXED.includes(el.type) || !el.c || el.lift > 0.15) return false;
    if (M.isGround(el)) return false; // a deck, porch or drive is underfoot, not in the way
    if (FLAT.test(el.style || '') || OFF_FLOOR.includes(group)) return false;
    return !NAMED_FLAT.test(name);
  }

  /* ---------- geometry ---------- */

  const corners = (el) => G.rectCorners(el.c, el.w, el.h, el.angle || 0);
  const local = (el, x, y) => G.add(el.c, G.rotate({ x, y }, el.angle || 0));
  const inside = (p, ring) => G.pointInPolygon(p, ring);

  /* The clear distance between two four-cornered shapes that face each other along at least `share`
     metres, or null when they only meet corner to corner. Below zero, they overlap. */
  function gapBetween(a, b, share = 0.3) {
    let best = null;
    for (const shape of [a, b]) {
      for (let i = 0; i < 2; i++) {
        const u = G.unit(G.sub(shape[i + 1], shape[i])), n = { x: -u.y, y: u.x };
        const span = (pts, axis) => { const d = pts.map((p) => G.dot(p, axis)); return [Math.min(...d), Math.max(...d)]; };
        const [a0, a1] = span(a, u), [b0, b1] = span(b, u), [c0, c1] = span(a, n), [d0, d1] = span(b, n);
        if (Math.min(c1, d1) - Math.max(c0, d0) < share) continue;
        const gap = Math.max(b0 - a1, a0 - b1);
        if (best === null || gap > best) best = gap;
      }
    }
    return best;
  }

  /* The stretch of clear floor between two shapes: the point to mark it at. */
  const between = (a, b) => G.mid(G.centroid(a), G.centroid(b));

  /* Every wall of the plan as a four-cornered shape. */
  function wallShapes(elements, usual) {
    const out = [];
    for (const el of elements) {
      if (el.type === 'room' && !el.zone) {
        const f = W.faces(M.ring(el), usual);
        // each side of a wall comes as its [start, end]
        f.inner.forEach(([from, to], i) => {
          if (f.walls[i].t > 0.005 && G.dist(from, to) > 0.02) out.push([from, to, f.outer[i][1], f.outer[i][0]]);
        });
      } else if (el.type === 'wall') {
        const [one, two] = W.freeFaces(el, elements, usual);
        out.push([one[0], one[1], two[1], two[0]]);
      }
    }
    return out;
  }

  const boxOf = (pts) => {
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  // a quick test that rules out most pairs before any of the close work
  const near_ = (a, b, reach) => a[0] <= b[2] + reach && b[0] <= a[2] + reach && a[1] <= b[3] + reach && b[1] <= a[3] + reach;

  const roomOf = (p, rooms) => rooms.find((r) => inside(p, r.ring)) || null;

  /* ---------- clearance ---------- */

  /* Headroom over stairs, as the Alberta edition of the National Building Code asks inside a home (9.8.2.2),
     and the guard it asks where a drop is more than 600 mm (9.8.8). */
  const HEADROOM = 1.95, GUARD_DROP = 0.6;
  function headroom(elements, below, len, warn, climb) {
    // beams and bulkheads hung over this floor's own stairs
    const Opt = need('./stairopt.js', 'StairOpt'), beams = Opt.overhead(elements);
    if (beams.length) {
      const St2 = need('./stairs.js', 'Stairs');
      for (const el of elements.filter((e) => e.c && St2.is(e) && !(e.stair && e.stair.down))) {
        const plan = St2.layout({ ...el, tall: el.tall > 0 ? el.tall : climb });
        for (const b of beams) {
          const room = Opt.under(el, plan, [b]);
          if (room < HEADROOM - 0.005) warn(`Only ${len(Math.max(0, room))} of headroom on the stairs under this beam; Alberta asks for ${len(HEADROOM)}.`, b.el.c, 'code', 'stair-headroom', [el.id, b.el.id]);
        }
      }
    }
    if (!below) return;
    const St = need('./stairs.js', 'Stairs');
    const flights = [...below.elements.filter((e) => e.c && St.is(e) && !(e.stair && e.stair.down)), ...elements.filter((e) => e.c && St.is(e) && e.stair && e.stair.down)]
      .map((el) => ({ el, plan: St.layout({ ...el, tall: el.tall > 0 ? el.tall : below.climb }) }));
    for (const el of elements) {
      if (el.style !== 'floorfill' || !el.c) continue;
      // a floor a centimetre or so past the line is near enough
      const lift = el.lift > 0 ? el.lift : 0, floor = St.floorShape(el);
      const worst = flights.map((f) => St.under(f.el, f.plan, floor)).filter(Boolean).sort((a, b) => b.high - a.high)[0];
      if (worst) {
        const room = below.climb + lift - below.slab - worst.high, at = worst.at; // the mark goes where the head would hit
        if (room < 0.3) warn('This floor closes off the stairs where they come up. Shorten it.', at, 'block', 'stair-closed-off', [el.id]);
        else if (room < HEADROOM - 0.005) warn(`Only ${len(room)} of headroom on the stairs under this floor, ${len(HEADROOM - room)} short of the ${len(HEADROOM)} Alberta asks for. Shorten it.`, at, 'code', 'stair-headroom', [el.id]);
      }
      // a raised storage deck is a cupboard base, not floor to walk on
      if (lift > GUARD_DROP && !el.storage) warn(`This platform is ${len(lift)} up. Over ${len(GUARD_DROP)} it needs a guard 900 mm high on its open sides.`, el.c, 'code', 'platform-guard', [el.id]);
    }
  }
  /* What stands, or swings, out over the open part of the stairs coming up from below. */
  function stairwell(elements, below, things, warn) {
    if (!below) return;
    const St = need('./stairs.js', 'Stairs');
    const open = below.elements.filter((e) => e.c && St.is(e) && !(e.stair && e.stair.down)).flatMap((el) => {
      const plan = St.layout({ ...el, tall: el.tall > 0 ? el.tall : below.climb });
      return plan.steps.filter((s) => s.k < plan.risers).map((s) => s.poly.map((p) => St.place(el, p)));
    });
    if (!open.length) return;
    const floors = elements.filter((e) => e.style === 'floorfill' && e.c && !(e.lift > 0)).map((e) => St.floorShape(e));
    const over = (p) => open.some((w) => inside(p, w)) && !floors.some((f) => inside(p, f));
    for (const t of things) {
      if (St.is(t.el) || t.el.style === 'floorfill') continue;
      const [x0, y0, x1, y1] = t.box, hits = [];
      for (let i = 1; i < 8; i++) for (let k = 1; k < 8; k++) {
        const p = { x: x0 + ((x1 - x0) * i) / 8, y: y0 + ((y1 - y0) * k) / 8 };
        if (inside(p, t.shape) && over(p)) hits.push(p);
      }
      if (hits.length > 2) warn(`${t.name} stands over the open stairwell. Move it off, or select the stairs downstairs and build floor over that part.`, G.centroid(hits), 'stairwell-obstruction', [t.el.id]);
    }
    for (const door of elements) {
      if (door.type !== 'door' || !HINGED.includes(door.style || '')) continue;
      const width = G.dist(door.a, door.b), u = G.unit(G.sub(door.b, door.a)), n = { x: -u.y, y: u.x }, side = door.side || 1;
      const hits = [];
      for (let turn = 15; turn <= 90; turn += 7.5) for (const r of [0.5, 0.75, 0.95]) {
        const a = (turn * Math.PI) / 180, p = G.add(G.add(door.a, G.mul(u, width * r * Math.cos(a))), G.mul(n, side * width * r * Math.sin(a)));
        if (over(p)) hits.push(p);
      }
      if (hits.length > 1) warn('a door swings out over the open stairwell. Swing it the other way, move the door, or build floor under the swing.', G.centroid(hits), 'stairwell-door', [door.id]);
    }
  }

  /* Walls under or beside a stair must not close off a stair going down, or one coming up from below: the 3D view
     leaves them open there, and the person is told what has to move. */
  function understairs(elements, below, len, warn, climb) {
    const St = need('./stairs.js', 'Stairs');
    const stairs = (list) => list.filter((e) => e.c && St.is(e));
    const down = (e) => !!(e.stair && e.stair.down);
    const ways = [...stairs(elements).filter(down).map((el) => ({ el, climb: 0 })), ...(below ? stairs(below.elements).filter((e) => !down(e)).map((el) => ({ el, climb: below.climb })) : [])]
      .map((w) => { const plan = St.layout(w.climb && !(w.el.tall > 0) ? { ...w.el, tall: w.climb } : w.el); return { ...w, plan, climb: w.climb || plan.height }; });
    if (!ways.length) return;
    for (const w of ways) w.plan = St.narrowed(w.plan); // an edge shared with a railing is not in anyone's way
    for (const el of stairs(elements).filter((e) => !down(e))) {
      const o = St.options(el);
      const plan = St.layout({ ...el, tall: el.tall > 0 ? el.tall : climb });
      let walled = null, blocked = null;
      for (const s of plan.steps) {
        const poly = s.poly.map((p) => St.place(el, p));
        for (const w of ways) {
          const hit = St.under(w.el, w.plan, poly);
          const clear = hit ? hit.high - w.climb + HEADROOM : 0;
          if (clear <= 0.02) continue;
          const room = s.k * plan.rise - (hit.high - w.climb);
          if (clear > s.k * plan.rise - 0.045 && (!blocked || room < blocked.room)) blocked = { room, at: hit.at };
          else if (!walled) walled = { at: hit.at };
        }
      }
      if (blocked) warn(`These stairs are in the way of the stairs under them: only ${len(Math.max(0, blocked.room))} of headroom. Move one of the two.`, blocked.at, 'code', 'stair-headroom', [el.id]);
      else if (walled && (o.under === 'closed' || o.walls !== 'none')) warn('Part of the wall here is over the stairs below, so that part stops above head height.', walled.at, 'tip', 'stair-under-wall', [el.id]);
    }
  }

  /* Whether two convex shapes share any ground: no side of either separates them. */
  function overlaps(a, b) {
    return [a, b].every((poly) => poly.every((p, i) => {
      const q = poly[(i + 1) % poly.length], axis = { x: p.y - q.y, y: q.x - p.x };
      if (Math.hypot(axis.x, axis.y) < 1e-9) return true;
      const span = (pts) => { const d = pts.map((v) => G.dot(v, axis)); return [Math.min(...d), Math.max(...d)]; };
      const [a0, a1] = span(a), [b0, b1] = span(b);
      return a1 > b0 + 1e-9 && b1 > a0 + 1e-9;
    }));
  }

  /* `describe(el)` gives { name, group }; `len(m)` writes a length; `swings(el)` whether a door leaf turns.
     `below` is the floor underneath, { elements, climb, slab }, for headroom over its stairs. Returns [{ text, at }]. */
  function warnings(elements, { usual = W.DEFAULT, describe, len, below, climb, drop, electric, facts }) {
    // a walled-off space answers for its own ground before the room around it does
    // the smallest first, so a closet drawn inside a floor's outline is the closet
    const rooms = elements.filter((e) => e.type === 'room' && (!e.zone || e.space)).sort((a, b) => !!b.space - !!a.space || G.polygonArea(M.ring(a)) - G.polygonArea(M.ring(b)))
      .map((r) => ({ ring: M.ring(r), name: r.label || '', use: r.use || '', id: r.id }));
    const things = elements.flatMap((el) => {
      if (OPENINGS.includes(el.type) || !el.c) return [];
      const { name, group } = describe(el);
      if (!solid(el, name, group)) return [];
      const shape = corners(el);
      return [{ el, name, shape, box: boxOf(shape), room: roomOf(el.c, rooms) }];
    });
    const walls = wallShapes(elements, usual), wallBoxes = new Map(walls.map((w) => [w, boxOf(w)]));
    const out = [];
    /* `level` says how much it matters: 'code' breaks the building code, 'block' stops something working,
       'tip' is only comfort. `fix` is a door width that would settle it. */
    const warn = (text, at, room, level = 'tip', fix = null, rule = '', ids = []) => out.push({ text: room && room.name ? `${room.name}: ${text}` : text, at, level, rule, ids, room: (room && room.id) || null, ...(fix ? { fix } : {}) });
    // a room with a toilet, tub or shower in it is a bathroom, whether or not it has been named one
    const wet = elements.filter((e) => e.c && ['toilet', 'bath', 'shower'].includes(e.type)).map((e) => roomOf(e.c, rooms)).filter(Boolean);
    // the first thing covering any of these points
    const covering = (points, list) => {
      const box = boxOf(points);
      return list.find((t) => near_(t.box, box, 0) && points.some((p) => inside(p, t.shape)));
    };

    for (const door of elements) {
      if (!['door', 'sliding', 'opening'].includes(door.type)) continue;
      const width = G.dist(door.a, door.b);
      if (door.type === 'door' && M.sizedDoor(door)) { // the smallest door the building code takes, by what it leads to
        const u0 = G.unit(G.sub(door.b, door.a)), mid = G.mid(door.a, door.b);
        const sides = [0.25, -0.25].map((k) => roomOf({ x: mid.x - u0.y * k, y: mid.y + u0.x * k }, rooms)).filter(Boolean).map((r) => (wet.includes(r) ? `bathroom ${r.use || r.name}` : r.use || r.name));
        const size = M.doorSize(door), has = (words) => sides.some((name) => words.test(name));
        const [least, what] = door.style === 'bifold' || has(/bath|wash|powder|ensuite|shower|toilet|\bwc\b|walk.?in|closet|pantry/i) ? [0.61, 'a bathroom or closet door'] // folding doors front closets
          : has(/utility|mechanical|furnace|laundry/i) || door.sidelights > 0 || door.pull === 'bar' ? [0.81, 'an entrance or utility room door'] : [0.76, 'a room door'];
        const inches = least === 0.61 ? 24 : least === 0.76 ? 30 : 32; // the standard door that passes
        if (size < least - 0.004) warn(`this door is ${len(size)} wide. Code asks at least ${len(least)} for ${what}.`, mid, roomOf(mid, rooms), 'code', { id: door.id, inches }, 'door-width', [door.id]);
        if (door.tall > 0 && door.tall < 1.975) warn(`this door is ${len(door.tall)} high. Code asks at least ${len(1.98)}.`, mid, roomOf(mid, rooms), 'code', null, 'door-height', [door.id]);
      }
      if (width < 0.2) continue;
      const u = G.unit(G.sub(door.b, door.a)), n = { x: -u.y, y: u.x }, side = door.side || 1;
      const at = (s, k) => G.add(G.add(door.a, G.mul(u, s)), G.mul(n, k));
      let blocker = null;
      if (door.type === 'door' && HINGED.includes(door.style || '')) {
        const leaves = door.style === 'double' || door.style === 'french' ? [[0, 1, width / 2], [width, -1, width / 2]]
          : door.style === 'pivot' ? [[width / 4, 1, width * 0.75]] : [[0, 1, width]];
        const sweep = [];
        for (const [hinge, way, radius] of leaves) {
          for (let turn = 10; turn <= 85; turn += 7.5) {
            for (const r of [0.35, 0.55, 0.75, 0.97]) {
              const a = (turn * Math.PI) / 180;
              sweep.push(at(hinge + way * radius * r * Math.cos(a), side * radius * r * Math.sin(a)));
            }
          }
        }
        blocker = covering(sweep, things);
        if (blocker) warn(`the door swings into ${blocker.name}. Move it, or swing the door the other way.`, G.centroid(blocker.shape), blocker.room, 'block', null, 'door-swing', [door.id, blocker.el.id]);
      }
      for (const way of [1, -1]) {
        // in the way only when no lane wide enough to walk through is left clear of it
        let found = null, run = 0, widest = 0, lanes = 0;
        for (let s = 0.05; s <= width - 0.04; s += 0.05) {
          const lane = [];
          for (let k = 0.15; k <= 0.6; k += 0.09) lane.push(at(s, way * k));
          const hit = covering(lane, things);
          found = found || hit;
          run = hit ? 0 : run + 1;
          widest = Math.max(widest, run);
          lanes++;
        }
        if (widest >= Math.min(lanes - 2, 12)) found = null; // 60 cm, or all but the edges of a narrow door
        // a reach-in closet is used from its doorway: what is kept in one does not block it
        const shallow = (r) => r && (() => { const box = boxOf(r.ring); return Math.min(box[2] - box[0], box[3] - box[1]) <= 1.05; })();
        if (found && found !== blocker && !shallow(found.room)) warn(`${found.name} is in front of a doorway. Move it to leave 24 in (60 cm) clear.`, G.centroid(found.shape), found.room, 'block', null, 'doorway-blocked', [door.id, found.el.id]);
      }
    }

    headroom(elements, below, len, (text, at, level, rule, ids) => warn(text, at, roomOf(at, rooms), level, null, rule, ids), climb);
    stairwell(elements, below, things, (text, at, rule, ids) => warn(text, at, roomOf(at, rooms), 'block', null, rule, ids));
    understairs(elements, below, len, (text, at, level, rule, ids) => warn(text, at, roomOf(at, rooms), level, null, rule, ids), climb);

    // a staircase that breaks code is marked on the plan, not only in its own panel
    const St = need('./stairs.js', 'Stairs');
    for (const el of elements) {
      if (!el.c || !St.is(el)) continue;
      const height = el.tall > 0 ? el.tall : el.stair && el.stair.down ? drop : climb;
      const faults = St.faults(St.layout(height ? { ...el, tall: height } : el));
      if (faults.length) warn(`Stairs: ${faults.join(' ')}`, el.c, roomOf(el.c, rooms), 'code', null, 'stair-geometry', [el.id]);
      const off = reachFault(el, el.stair && el.stair.down ? drop : climb, len);
      if (off) warn(`Stairs: ${off}`, el.c, roomOf(el.c, rooms), 'block', null, 'stair-reach', [el.id]);
    }

    // doors and drawers that cannot come out: something stands where they have to go
    for (const t of things) {
      if (!(t.el.type === 'wardrobe' || OPENS.test(t.el.style || ''))) continue; // asked only of what has doors or drawers
      let out = reaches.get(t.el);
      if (!out) reaches.set(t.el, out = (assets() ? assets().of(t.el).moves : []).filter((m) => m.side === 'front' && m.kind !== 'lid' && m.kind !== 'extend'));
      if (!out.length) continue;
      const depth = Math.max(...out.map((m) => m.depth)) * 0.6, x0 = Math.min(...out.map((m) => m.x0)) + 0.05, x1 = Math.max(...out.map((m) => m.x1)) - 0.05;
      const front = t.el.h / 2, zone = [[x0, front + 0.02], [x1, front + 0.02], [x1, front + depth], [x0, front + depth]].map(([x, y]) => local(t.el, x, y));
      const blocker = things.find((o) => o !== t && o.room === t.room && !SEAT.test(o.name) && overlaps(o.shape, zone));
      if (blocker) warn(`${t.name} cannot be opened properly: ${blocker.name} stands in front of it.`, G.centroid(zone), t.room, 'block', null, 'front-blocked', [t.el.id, blocker.el.id]);
    }

    const isIsland = (t) => t.el.style === 'kisland' || ISLAND.test(t.name);
    const isKitchen = (t) => KITCHEN.test(t.el.style || '') || ['counter', 'stove', 'fridge'].includes(t.el.type) || isIsland(t);
    const isDining = (t) => DINING.test(t.el.style || '');
    const isBig = (t) => !SEAT.test(t.name) && !/coffee|side table|end table/i.test(t.name)
      && (BIG_TYPES.includes(t.el.type) || BIG_STYLES.test(t.el.style || '') || isKitchen(t) || isDining(t));

    for (let i = 0; i < things.length; i++) {
      const a = things[i];
      for (let j = i + 1; j < things.length; j++) {
        const b = things[j];
        if (a.room !== b.room || !near_(a.box, b.box, 1.1)) continue;
        const island = (isIsland(a) && isKitchen(b)) || (isIsland(b) && isKitchen(a));
        if (!island && !(isBig(a) && isBig(b))) continue;
        // only shapes that run past each other for a fair way make a passage between them
        const gap = gapBetween(a.shape, b.shape, island ? 0.3 : 0.5);
        if (gap === null) continue;
        // two pieces of one run of cabinets, side by side: the space between them is in the run, not an aisle
        if (!island && isKitchen(a) && isKitchen(b) && Math.abs(Math.sin(((a.el.angle || 0) - (b.el.angle || 0)) / 2)) < 0.05) {
          const d = G.rotate(G.sub(b.el.c, a.el.c), -(a.el.angle || 0));
          if (Math.abs(d.y) < Math.max(a.el.h, b.el.h) / 2) continue;
        }
        // with something else standing in that space, nobody walks there: a cabinet between two others, a stool at an island
        const from = G.centroid(a.shape), way = G.unit(G.sub(G.centroid(b.shape), from)), reach = Math.max(...a.shape.map((p) => G.dot(G.sub(p, from), way)));
        const middle = { x: from.x + way.x * (reach + gap / 2), y: from.y + way.y * (reach + gap / 2) };
        if (!island && gap > 0.15 && covering([middle], things.filter((t) => t !== a && t !== b))) continue;
        if (island && gap > 0.15 && gap < 1.06) warn(`${len(gap)} between ${a.name} and ${b.name}. A kitchen aisle wants 42 in (107 cm).`, between(a.shape, b.shape), a.room, 'tip', null, 'kitchen-aisle', [a.el.id, b.el.id]);
        else if (!island && gap > 0.3 && gap < 0.6) warn(`only ${len(gap)} to walk between ${a.name} and ${b.name}.`, between(a.shape, b.shape), a.room, 'tip', null, 'passage-width', [a.el.id, b.el.id]);
      }
    }

    for (const t of things) {
      const { el } = t;
      const near = (limit, floor) => walls.filter((w) => near_(t.box, wallBoxes.get(w), limit)).map((w) => ({ w, gap: gapBetween(t.shape, w) }))
        .filter(({ w, gap }) => gap !== null && gap > floor && gap < limit && roomOf(G.mid(el.c, G.centroid(w)), rooms) === t.room)
        .sort((p, q) => p.gap - q.gap)[0];
      if (isIsland(t)) {
        const tight = near(0.9, 0.15);
        if (tight) warn(`${len(tight.gap)} between ${t.name} and the wall. Leave at least 36 in (90 cm).`, between(t.shape, tight.w), t.room, 'tip', null, 'island-wall', [t.el.id]);
      } else if (isDining(t)) {
        const tight = near(0.6, -0.05);
        if (tight) warn(`no room to pull out the chairs of ${t.name}: ${len(Math.max(0, tight.gap))} to the wall.`, between(t.shape, tight.w), t.room, 'tip', null, 'dining-chairs', [t.el.id]);
      }
      if (el.type !== 'toilet' && el.type !== 'bed') continue;
      const others = things.filter((o) => o !== t && near_(t.box, o.box, 0.8));
      const beside = walls.filter((w) => near_(t.box, wallBoxes.get(w), 0.8));
      const taken = (points) => points.some((p) => beside.some((w) => inside(p, w)) || others.some((o) => inside(p, o.shape)));
      if (el.type === 'toilet' && !/bidet|urinal/i.test(t.name)) {
        const front = [];
        for (let x = -el.w / 2 + 0.05; x <= el.w / 2 - 0.04; x += 0.08) for (let d = 0.06; d <= 0.52; d += 0.09) front.push(local(el, x, el.h / 2 + d));
        if (taken(front)) warn('less than 21 in (53 cm) clear in front of the toilet.', el.c, t.room, 'tip', null, 'toilet-front', [el.id]);
        const sides = [-0.36, 0.36].flatMap((x) => [-0.1, 0.05, 0.2].map((y) => local(el, x, y)));
        if (taken(sides)) warn('the middle of the toilet is under 15 in (38 cm) from a wall or fixture.', el.c, t.room, 'tip', null, 'toilet-side', [el.id]);
      }
      if (el.type === 'bed') {
        // a side will do if any 60 cm stretch of it is clear: you need somewhere to get in, not the whole length
        const solids = others.filter((o) => !BESIDE_BED.test(o.name));
        const side = (way) => {
          let run = 0;
          for (let y = -el.h / 2 + 0.05; y <= el.h / 2 - 0.04; y += 0.1) {
            const full = [0.15, 0.35, 0.55].map((d) => local(el, way * (el.w / 2 + d), y))
              .some((p) => beside.some((w) => inside(p, w)) || solids.some((o) => inside(p, o.shape)));
            run = full ? 0 : run + 1;
            if (run >= 6) return false;
          }
          return true;
        };
        if (side(-1) && side(1)) warn(`less than 24 in (60 cm) to get in on either side of ${t.name}.`, el.c, t.room, 'tip', null, 'bed-access', [el.id]);
      }
    }
    // outlets and alarms are checked once any are drawn, or when asked for
    const E = need('./electric.js', 'Electric');
    if (electric === true || (electric !== false && elements.some(E.is))) {
      E.check(elements, { rooms, wet, len, warn, roomOf, stairs: St.is, usual, facts });
      // whether each fitting can be where it is drawn: moving a door or a wardrobe shows what it spoiled
      for (const p of need('./placement.js', 'Placement').all({ elements, rooms, usual })) {
        warn(p.text, p.el.c, roomOf(p.el.c, rooms), p.grade === 'conflict' ? 'block' : 'tip', null, p.grade === 'conflict' ? 'device-conflict' : 'device-access', [p.el.id]);
        if (p.grade === 'conflict') out[out.length - 1].as = 'conflict';
      }
    }
    return out.filter((w, i) => out.findIndex((o) => o.text === w.text && G.dist(o.at, w.at) < 0.3) === i);
  }

  /* ---------- materials ---------- */

  const COATS = 2, COVER = 10; // square metres a litre, a coat

  /* What one room takes. `height(o)` gives [bottom, top] of an opening. All lengths in metres. */
  function roomMaterials(room, openings, { usual = W.DEFAULT, tall, gaps, height, outdoor = false }) {
    const ring = M.ring(room), f = W.faces(ring, usual);
    const floor = W.insideArea(ring, usual);
    if (outdoor) return { floor, ceiling: 0, paint: 0, baseboard: 0, crown: 0 };
    const high = room.double ? tall * 2 : tall;
    let around = 0, holes = 0, doorways = 0;
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length, inner = G.dist(f.inner[i][0], f.inner[i][1]);
      around += inner;
      for (const g of gaps(p, ring[j], f.walls[i].t, openings)) {
        const [lo, hi] = height(g.o, high), wide = Math.min(g.to - g.from, inner);
        holes += wide * Math.max(0, hi - lo);
        if (lo <= 0.01) doorways += wide;
      }
    });
    const bare = room.mouldings === false;
    return {
      floor,
      ceiling: floor,
      paint: Math.max(0, around * high - holes),
      baseboard: room.baseboard === 'none' ? 0 : Math.max(0, around - doorways),
      crown: (room.crown || (bare ? 'none' : '')) === 'none' ? 0 : around,
    };
  }

  const litres = (m2) => (m2 > 0 ? Math.ceil((m2 * COATS) / COVER) : 0);

  /* A stair given its own climbing height stays that tall when the floors change, and stops short of the next floor
     or runs past it. A much lower one is a few steps to a porch or a sunken room, and meant. */
  function reachFault(el, floor, len) {
    if (!(el.tall > 0) || !(floor > 0) || el.tall < floor * 0.6 || Math.abs(el.tall - floor) < 0.012) return '';
    const down = el.stair && el.stair.down, short = el.tall < floor;
    return `set to climb ${len(el.tall)}, but the floor ${down ? 'below' : 'above'} is ${len(floor)} ${down ? 'down' : 'up'}, so they ${short ? 'stop' : 'go'} ${len(Math.abs(floor - el.tall))} ${short ? 'short' : 'too far'}. Clear "Height it climbs" to make them meet it.`;
  }

  const Checks = { reachFault, warnings, roomMaterials, litres, gapBetween, solid, stands: solid, COATS, COVER };
  if (typeof module !== 'undefined' && module.exports) module.exports = Checks;
  else root.Checks = Checks;
})(this);
