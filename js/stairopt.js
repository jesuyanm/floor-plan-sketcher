/* Better layouts for a staircase. Tries straight, L and U shapes, both ways round, with the treads shared out every
   way, keeps the top of the stair exactly where it is and climbing the same way, throws out what does not meet code
   or does not fit, and ranks the rest by the floor they leave. All of it is geometry from the drawn plan: it knows
   nothing of joists, beams or ducts. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const W = need('./walls.js', 'Walls');
  const St = need('./stairs.js', 'Stairs');

  const HEADROOM = 1.95, LANDING = 0.86, DOORWAY = 0.6;
  const MODES = [['balanced', 'Balanced'], ['upper', 'Most floor upstairs'], ['ground', 'Smallest on this floor'],
    ['comfort', 'Easiest to climb'], ['simple', 'Simplest to build']];

  const area = (poly) => Math.abs(poly.reduce((t, p, i) => { const q = poly[(i + 1) % poly.length]; return t + p.x * q.y - q.x * p.y; }, 0)) / 2;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const front = (s) => mid(s.left[0], s.right[0]);
  const back = (s) => mid(s.left[s.left.length - 1], s.right[s.right.length - 1]);
  const unit = (v) => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
  const direction = (el, v) => {
    const x = v.x * (el.flip ? -1 : 1), cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
    return { x: x * cos - v.y * sin, y: x * sin + v.y * cos };
  };

  /* Where a stair is got on and got off, on the plan, and which way the climber is heading at each. */
  function ends(el, plan) {
    const by = [...plan.steps].sort((a, b) => a.k - b.k), first = by[0], last = by[by.length - 1];
    const heading = (s) => {
      // over a winder the walker leaves across its back edge, not towards its middle
      const e = s.left[s.left.length - 1], f = s.right[s.right.length - 1];
      const across = unit({ x: f.x - e.x, y: f.y - e.y }), a = front(s), b = back(s);
      const n = { x: across.y, y: -across.x }, ahead = n.x * (b.x - a.x) + n.y * (b.y - a.y) >= 0 ? 1 : -1;
      return { x: n.x * ahead, y: n.y * ahead };
    };
    const up = (s) => {
      const e = s.left[0], f = s.right[0], across = unit({ x: f.x - e.x, y: f.y - e.y }), a = front(s), b = back(s);
      const n = { x: across.y, y: -across.x }, ahead = n.x * (b.x - a.x) + n.y * (b.y - a.y) >= 0 ? 1 : -1;
      return { x: n.x * ahead, y: n.y * ahead };
    };
    return {
      top: St.place(el, back(last)), topWay: direction(el, heading(last)),
      foot: St.place(el, front(first)), footWay: direction(el, up(first)),
      footWidth: Math.hypot(first.left[0].x - first.right[0].x, first.left[0].y - first.right[0].y),
    };
  }

  /* `el` turned and moved so that it arrives at `to`, heading `way`. */
  function arriving(el, to, way) {
    const at = { ...el, c: { x: 0, y: 0 }, angle: 0 }, mine = ends(at, St.layout(at));
    const angle = Math.atan2(way.y, way.x) - Math.atan2(mine.topWay.y, mine.topWay.x);
    const top = G.rotate(mine.top, angle);
    return { ...at, angle, c: { x: to.x - top.x, y: to.y - top.y } };
  }

  /* Which way a stair turns between its foot and its top: 1 right, -1 left, 0 neither. */
  const hand = (m) => { const c = m.footWay.x * m.topWay.y - m.footWay.y * m.topWay.x; return Math.abs(c) < 0.5 ? 0 : Math.sign(c); };

  /* Everything worked out about one layout. */
  function measure(el, { climb, slab }) {
    const margin = el.stair && el.stair.margin > 0 ? el.stair.margin : 0;
    const plan = St.layout({ ...el, tall: el.tall > 0 ? el.tall : climb });
    const polys = plan.steps.map((s) => s.poly.map((p) => St.place(el, p)));
    // the top step is the floor arrived at, so it takes nothing from either storey
    const footprint = plan.steps.reduce((t, s, i) => t + (s.k < plan.risers ? area(polys[i]) : 0), 0);
    const cover = St.cover({ ...el, tall: el.tall > 0 ? el.tall : climb }, climb - slab - HEADROOM - margin);
    const floor = cover ? area(St.floorShape(cover)) : 0;
    const winders = ['winder', 'uwinder'].includes(plan.kind) ? 3 : 0;
    const landings = plan.steps.filter((s) => s.landing).length;
    const going = St.depthOf(plan) || plan.going;
    // the old builders' rule: two risers and a tread make an easy stride of about 63 cm
    const comfort = Math.max(0, 1 - Math.abs(2 * plan.rise + going - 0.63) / 0.12 - winders * 0.08 - Math.max(0, plan.rise - 0.19) * 8);
    const complexity = winders ? 2 : landings ? 1 : 0;
    const lowest = cover && St.under(el, plan, St.floorShape(cover));
    const headroom = climb - slab - (lowest ? lowest.high : 0);
    return { plan, polys, footprint, cover, floor, opening: footprint - floor, headroom, comfort, complexity, winders, going, ...ends(el, plan) };
  }

  /* ---------- does it fit ---------- */

  /* Beams and bulkheads hung over this floor, each with the height of its underside. */
  const OVERHEAD = /^(beam|soffit)$/;
  const overhead = (elements) => elements.filter((e) => e.c && OVERHEAD.test(e.style || '') && e.lift > 1)
    .map((e) => ({ el: e, under: e.lift, poly: G.rectCorners(e.c, e.w, e.h, e.angle || 0) }));
  /* The least room between the climbing line and anything hung over it, or Infinity. */
  function under(el, plan, beams) {
    let least = Infinity;
    for (const b of beams) {
      const hit = St.under(el, plan, b.poly);
      if (hit) least = Math.min(least, b.under - hit.high);
    }
    return least;
  }

  function surroundings(elements, self, usual, blocks) {
    const walls = [], doors = [], things = [];
    let room = null;
    const rooms = elements.filter((e) => e.type === 'room' && !e.zone);
    for (const r of rooms) {
      const f = W.faces(M.ring(r), usual);
      f.inner.forEach(([from, to], i) => { if (G.dist(from, to) > 0.02) walls.push([from, to, f.outer[i][1], f.outer[i][0]]); });
      if (G.pointInPolygon(self.c, M.ring(r))) room = f.inner.map(([from]) => from);
    }
    for (const el of elements) {
      if (el.id === self.id) continue;
      if (el.type === 'wall') {
        const [one, two] = W.freeFaces(el, elements, usual);
        walls.push([one[0], one[1], two[1], two[0]]);
      } else if (['door', 'sliding', 'opening'].includes(el.type) && el.a) {
        const u = G.unit(G.sub(el.b, el.a)), n = { x: -u.y * DOORWAY, y: u.x * DOORWAY };
        doors.push([G.add(el.a, n), G.add(el.b, n), G.sub(el.b, n), G.sub(el.a, n)]);
      } else if (el.c && (St.is(el) || (blocks && blocks(el)))) things.push(G.rectCorners(el.c, el.w, el.h, el.angle || 0));
    }
    return { walls, doors, things, room };
  }

  /* The clear floor a climber steps off to get on. */
  function approach(m) {
    const u = m.footWay, side = { x: -u.y * (m.footWidth / 2 - 0.02), y: (u.x * m.footWidth) / 2 - u.x * 0.02 };
    const a = { x: m.foot.x - u.x * 0.02, y: m.foot.y - u.y * 0.02 }, b = { x: m.foot.x - u.x * LANDING, y: m.foot.y - u.y * LANDING };
    return [G.add(a, side), G.sub(a, side), G.sub(b, side), G.add(b, side)];
  }

  /* How much a layout runs into each sort of thing, in square metres of overlap. */
  function clashes(m, near) {
    const shapes = [...m.polys, approach(m)];
    const sum = (list) => shapes.reduce((t, s) => t + list.reduce((q, o) => q + St.shared(o, s), 0), 0);
    let outside = 0;
    if (near.room) for (const s of shapes) outside += Math.max(0, area(s) - St.shared(near.room, s));
    return { walls: sum(near.walls), doors: sum(near.doors), things: sum(near.things), outside };
  }
  const BLOCKED = [['outside', 'would not fit inside the room'], ['walls', 'would run into a wall'],
    ['doors', 'would block a door or doorway'], ['things', 'would run into something already there'], ['beams', 'would pass too close under a beam']];

  /* ---------- the candidates ---------- */

  function* candidates(el, now, ctx, keep, width) {
    const d = width || now.plan.o.width || St.STANDARD;
    const n0 = now.plan.risers, height = now.plan.height;
    const counts = (keep.steps === false ? [n0 - 1, n0, n0 + 1] : [n0])
      .filter((n) => height / n <= St.CODE.rise + 1e-4 && height / n >= St.CODE.riseMin - 1e-4);
    const clamp = (g) => Math.max(St.CODE.tread, Math.min(St.CODE.treadMax, g));
    const goings = [...new Set((keep.tread ? [now.going] : [now.going, St.TREAD, St.CODE.tread]).map((g) => Math.round(clamp(g) * 10000) / 10000))];
    const { split, tread, free, steps, reverse, ...settings } = el.stair || {};
    const base = { id: el.id, type: 'stairs', c: { x: 0, y: 0 }, angle: 0, ...(el.tall > 0 ? { tall: el.tall } : {}), ...(el.layer ? { layer: el.layer } : {}), ...(el.parts ? { parts: el.parts } : {}), ...(el.label ? { label: el.label } : {}) };
    for (const n of counts) {
      for (const g of goings) {
        const stair = (more) => ({ ...settings, width: d, steps: n, tread: g, free: true, ...more });
        yield { ...base, style: '', w: n * g, h: d, stair: stair() };
        for (const style of ['l', 'winder']) {
          const treads = n - (style === 'l' ? 1 : 3);
          for (let a = 0; a < treads; a++) {
            for (const flip of [false, true]) yield { ...base, style, flip, w: a * g + d, h: (treads - a) * g + d, stair: stair({ split: a }) };
          }
        }
        for (const style of ['u', 'uwinder']) {
          const sized = St.hold({ ...base, style, w: 5, h: 2 * d, stair: stair({ free: false }) });
          for (const flip of [false, true]) yield { ...base, style, flip, w: sized.w, h: sized.h, stair: stair() };
        }
      }
    }
  }

  const SCORE = {
    balanced: (m, move) => -m.opening * 3 - m.footprint + m.comfort * 1.5 - m.complexity * 0.4 - (move.turned ? 0.6 : 0) - move.moved * 0.2,
    upper: (m, move) => -m.opening * 20 + m.comfort - move.moved * 0.05,
    ground: (m, move) => -m.footprint * 20 - m.opening * 4 + m.comfort - move.moved * 0.05,
    comfort: (m, move) => m.comfort * 20 - m.opening - move.moved * 0.05,
    simple: (m, move) => -m.complexity * 20 - m.opening * 3 + m.comfort - move.moved * 0.05,
  };

  /* Up to `count` of the best layouts for stair `el`. `elements` are its floor's, `climb` the height to the floor
     above and `slab` that floor's thickness. `keep` holds { steps, tread }. Returns { now, options, tried, blocked,
     why } where `why` is set when nothing can be offered. */
  function optimize(el, { elements = [], climb, slab, usual = W.DEFAULT, mode = 'balanced', keep = {}, blocks, count = 4, minFloor = 0, width = 0 }) {
    const beams = overhead(elements);
    if (el.stair && el.stair.down) return { options: [], why: 'Layouts can only be worked out for stairs that go up. Draw these on the floor they start from.' };
    const ctx = { climb, slab };
    const now = measure(el, ctx), near = surroundings(elements, el, usual, blocks);
    if (now.plan.o.width && now.plan.o.width < St.CODE.width - 1e-4) return { now, options: [], why: 'These stairs are narrower than the 34" code minimum. Widen them first.' };
    const had = clashes(now, near), blocked = {};
    const found = [];
    let tried = 0, most = 0; // the most floor any layout that fits would give
    for (const raw of candidates(el, now, ctx, keep, width)) {
      tried++;
      const placed = arriving({ ...raw, tall: el.tall > 0 ? el.tall : climb }, now.top, now.topWay);
      const m = measure(placed, ctx);
      if (St.faults(m.plan).length) continue;
      // whatever the user has asked to be left as it is
      if (keep.kind && m.plan.kind !== now.plan.kind) continue;
      if (keep.hand && hand(m) !== hand(now)) continue;
      if (keep.foot && (G.dist(m.foot, now.foot) > 0.08 || m.footWay.x * now.footWay.x + m.footWay.y * now.footWay.y < 0.98)) continue;
      if (keep.size && m.footprint > now.footprint + 0.05) continue;
      if (under(placed, m.plan, beams) < HEADROOM - 0.005) { blocked.beams = (blocked.beams || 0) + 1; continue; }
      const hit = clashes(m, near), bad = BLOCKED.find(([key]) => hit[key] > had[key] + 0.03);
      if (bad) { blocked[bad[0]] = (blocked[bad[0]] || 0) + 1; continue; }
      most = Math.max(most, m.floor);
      if (minFloor && m.floor < minFloor - 0.02) continue;
      if (el.tall > 0) placed.tall = el.tall; else delete placed.tall;
      const cos = m.footWay.x * now.footWay.x + m.footWay.y * now.footWay.y;
      const move = { moved: G.dist(m.foot, now.foot), turned: cos < 0.98 };
      found.push({ el: placed, ...m, ...move, gain: now.opening - m.opening, score: (SCORE[mode] || SCORE.balanced)(m, move) });
    }
    found.sort((a, b) => b.score - a.score);
    // a few that are really different: no two alike, and no more than two of a shape and hand
    const options = [], shapes = {};
    const same = (a, b) => a.plan.kind === b.plan.kind && G.dist(a.foot, b.foot) < 0.05 && Math.abs(a.footprint - b.footprint) < 0.02 && Math.abs(a.floor - b.floor) < 0.02;
    for (const c of found) {
      const key = `${c.el.style}${!!c.el.flip}`;
      if ((shapes[key] || 0) >= 2 || same(c, now) || options.some((o) => same(o, c))) continue;
      shapes[key] = (shapes[key] || 0) + 1;
      options.push(c);
      if (options.length === count) break;
    }
    const why = options.length ? '' : BLOCKED.filter(([key]) => blocked[key]).length
      ? `Nothing else fits: the other layouts ${BLOCKED.filter(([key]) => blocked[key]).map(([, text]) => text).join(', or ')}.`
      : 'No other layout meets code for this height.';
    return { now, options, tried, blocked, why, most };
  }

  const StairOpt = { optimize, measure, ends, arriving, hand, overhead, under, approach, MODES, HEADROOM };
  if (typeof module !== 'undefined' && module.exports) module.exports = StairOpt;
  else root.StairOpt = StairOpt;
})(this);
