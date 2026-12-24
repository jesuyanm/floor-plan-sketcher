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

  /* `el` turned and moved so that it is got on at `from`, heading `way`. */
  function starting(el, from, way) {
    const at = { ...el, c: { x: 0, y: 0 }, angle: 0 }, mine = ends(at, St.layout(at));
    const angle = Math.atan2(way.y, way.x) - Math.atan2(mine.footWay.y, mine.footWay.x);
    const foot = G.rotate(mine.foot, angle);
    return { ...at, angle, c: { x: from.x - foot.x, y: from.y - foot.y } };
  }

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

  /* Walls, doorways and things on one floor, and the room the stair is in. */
  function surroundings(elements, self, usual, blocks) {
    const walls = [], doors = [], things = [];
    let room = null, name = '';
    const rooms = elements.filter((e) => e.type === 'room' && !e.zone);
    for (const r of rooms) {
      const f = W.faces(M.ring(r), usual);
      f.inner.forEach(([from, to], i) => { if (G.dist(from, to) > 0.02) walls.push([from, to, f.outer[i][1], f.outer[i][0]]); });
      if (G.pointInPolygon(self.c, M.ring(r))) { room = f.inner.map(([from]) => from); name = r.label || ''; }
    }
    for (const el of elements) {
      if (el.id === self.id || el.over === self.id) continue;
      if (el.type === 'wall') {
        const [one, two] = W.freeFaces(el, elements, usual);
        walls.push([one[0], one[1], two[1], two[0]]);
      } else if (['door', 'sliding', 'opening'].includes(el.type) && el.a) {
        // room to walk up to it from both sides, and on the side a leaf swings, the whole leaf
        const u = G.unit(G.sub(el.b, el.a)), width = G.dist(el.a, el.b), side = el.side || 1;
        for (const way of [1, -1]) {
          const reach = el.type === 'door' && way === side ? Math.max(DOORWAY, width) : DOORWAY;
          const n = { x: -u.y * reach * way, y: u.x * reach * way };
          doors.push([el.a, el.b, G.add(el.b, n), G.add(el.a, n)]);
        }
      } else if (el.c && (St.is(el) || (blocks && blocks(el)))) things.push(G.rectCorners(el.c, el.w, el.h, el.angle || 0));
    }
    return { walls, doors, things, room, name };
  }

  /* A strip left between the stair and a wall that is too narrow to walk or put anything in. */
  const STRIP = [0.08, 0.6];
  function strips(m, near) {
    if (!near.room) return 0;
    let count = 0;
    near.room.forEach((a, i) => {
      const b = near.room[(i + 1) % near.room.length], l = G.dist(a, b);
      if (l < 0.1) return;
      const u = G.unit(G.sub(b, a)), off = [];
      for (const p of m.polys.flat()) {
        const along = G.dot(G.sub(p, a), u), far = Math.abs(u.x * (p.y - a.y) - u.y * (p.x - a.x));
        if (along > -0.05 && along < l + 0.05) off.push({ along, far });
      }
      if (!off.length) return;
      const least = Math.min(...off.map((o) => o.far));
      const beside = off.filter((o) => o.far < least + 0.02).map((o) => o.along);
      if (least > STRIP[0] && least < STRIP[1] && Math.max(...beside) - Math.min(...beside) > 0.5) count++;
    });
    return count;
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

  function* candidates(el, now, ctx, keep, width, prefs) {
    const d = width || now.plan.o.width || St.STANDARD;
    const n0 = now.plan.risers, height = now.plan.height;
    // never steeper than the steeper of what is there and what is preferred: code limits are not the aim
    const steepest = Math.min(St.CODE.rise, Math.max(now.plan.rise, prefs.rise));
    const counts = (keep.steps === false ? [n0 - 1, n0, n0 + 1] : [n0])
      .filter((n) => height / n <= steepest + 1e-4 && height / n >= St.CODE.riseMin - 1e-4);
    const clamp = (g) => Math.max(St.CODE.tread, Math.min(St.CODE.treadMax, g));
    const shallowest = Math.min(now.going || prefs.tread, prefs.tread);
    const goings = [...new Set((keep.tread ? [now.going] : [now.going, prefs.tread])
      .filter((g) => g >= shallowest - 1e-4).map((g) => Math.round(clamp(g) * 10000) / 10000))];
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

  /* Usable storage under it: the steps with 0.9 m or more beneath. */
  const stored = (m) => m.plan.steps.reduce((t, p) => t + (p.k * m.plan.rise - 0.25 >= 0.9 ? area(p.poly) : 0), 0);

  /* How it climbs, from its real rise, run, slope and turn. */
  function comfortOf(m) {
    const rise = m.plan.rise, going = m.going, slope = Math.round((Math.atan(rise / going) * 180) / Math.PI);
    const label = rise > 0.194 || going < 0.26 || (m.winders && going < 0.27) ? 'Steep or tight'
      : rise <= 0.185 && going >= 0.265 && !m.winders ? 'Easy' : 'Moderate';
    return { label, slope };
  }

  /* What a layout does better and worse than the present one. A benefit has to be big enough to notice. */
  function compare(m, now) {
    const gain = now.opening - m.opening, ground = now.footprint - m.footprint, comfort = m.comfort - now.comfort, storage = stored(m) - stored(now);
    const sq = (v) => `${Math.abs(v / 0.0929).toFixed(1)} sq ft`;
    const benefits = [], costs = [];
    if (gain >= 0.28) benefits.push(`${sq(gain)} smaller opening upstairs`); else if (gain <= -0.1) costs.push(`opening upstairs ${sq(gain)} bigger`);
    if (ground >= 0.37) benefits.push(`${sq(ground)} less floor taken downstairs`); else if (ground <= -0.1) costs.push(`takes ${sq(ground)} more floor downstairs`);
    if (comfort >= 0.15) benefits.push('easier to climb'); else if (comfort <= -0.1) costs.push('harder to climb');
    if (storage >= 0.75) benefits.push(`${sq(storage)} more storage underneath`); else if (storage <= -0.75) costs.push('less storage underneath');
    if (St.faults(now.plan).length) benefits.push('meets code where the present stair does not');
    if (m.moved > 0.03 || m.turned) costs.push(`bottom step moves ${Math.round(m.moved / 0.0254)}"${m.turned ? ' and faces another way' : ''}`);
    if (m.strips > now.strips) costs.push('leaves a narrow unusable strip beside a wall');
    return { gain, ground, net: gain + ground, comfortChange: comfort, storage, benefits, costs };
  }

  /* Worth putting forward: a real benefit, not paid for by losing as much elsewhere. */
  function worthIt(c, m, mode) {
    if (!c.benefits.length) return false;
    if (c.benefits.some((b) => /meets code/.test(b))) return true;
    const big = c.net >= 0.9;
    if (m.moved > 0.62 && !big) return false;
    if (c.comfortChange < -0.15) return false;
    if (mode === 'upper') return c.gain >= 0.28;
    if (mode === 'ground') return c.ground >= 0.37;
    if (mode === 'comfort') return c.comfortChange >= 0.15;
    return c.net > 0.05 || (c.comfortChange >= 0.15 && c.net > -0.25);
  }

  const SCORE = {
    balanced: (m, c) => c.net * 3 + c.gain + c.comfortChange * 1.5 + c.storage * 0.2 - m.moved * 0.8 - (m.turned ? 0.6 : 0) - m.complexity * 0.2 - m.strips * 0.3,
    upper: (m, c) => c.gain * 20 + c.comfortChange - m.moved * 0.5 - m.strips * 0.3,
    ground: (m, c) => c.ground * 20 + c.gain * 4 + c.comfortChange - m.moved * 0.5,
    comfort: (m, c) => c.comfortChange * 20 + c.net - m.moved * 0.5,
    simple: (m, c) => -m.complexity * 20 + c.net * 3 + c.comfortChange - m.moved * 0.5,
  };

  /* Up to `count` layouts for stair `el` worth having instead of the present one. `elements` are its floor's,
     `above` the floor's over it, `climb` the height to that floor and `slab` its thickness. `keep` holds what must
     not change; `maxMove` how far the bottom step may go; `prefs` { tread, rise } the preferred step. `accepts(m)`
     asks for more (a floor of some size or shape) and then every layout that gives it counts. `also(m)` returns a
     reason to refuse one. Returns { now, options, others, refused, optimized, tried, blocked, why, most }. */
  function optimize(el, { elements = [], above = [], climb, slab, usual = W.DEFAULT, mode = 'balanced', keep = {}, blocks, count = 4,
    minFloor = 0, width = 0, maxMove = Infinity, prefs = {}, accepts, also, every = false }) {
    const want = accepts || (minFloor ? (m) => m.floor >= minFloor - 0.02 : null);
    const beams = overhead(elements);
    if (el.stair && el.stair.down) return { options: [], others: [], refused: [], why: 'Layouts can only be worked out for stairs that go up. Draw these on the floor they start from.' };
    const ctx = { climb, slab };
    const now = measure(el, ctx), near = surroundings(elements, el, usual, blocks);
    if (now.plan.o.width && now.plan.o.width < St.CODE.width - 1e-4) return { now, options: [], others: [], refused: [], why: 'These stairs are narrower than the 34" code minimum. Widen them first.' };
    const upper = surroundings(above, el, usual, blocks);
    // how much of the opening a layout leaves lies under walls, doorways and things upstairs
    const upstairs = (m) => [...upper.walls, ...upper.doors, ...upper.things].reduce((t, o) => {
      const whole = m.polys.reduce((q, p, i) => q + (m.plan.steps[i].k < m.plan.risers ? St.shared(o, p) : 0), 0);
      return t + Math.max(0, whole - (m.cover && whole ? St.shared(St.floorShape(m.cover), o) : 0));
    }, 0);
    now.strips = strips(now, near);
    now.label = comfortOf(now);
    const had = clashes(now, near), hadUp = upstairs(now), blocked = {}, refused = [], barred = [];
    const found = [];
    let tried = 0, most = 0;
    const preferred = { tread: prefs.tread || St.TREAD, rise: prefs.rise || 0.19 };
    for (const raw of candidates(el, now, ctx, keep, width, preferred)) {
      const tall = { ...raw, tall: el.tall > 0 ? el.tall : climb };
      // the top stays where it is; with that unlocked, also try leaving the bottom where it is instead
      const places = [arriving(tall, now.top, now.topWay)];
      if (keep.top === false) places.push(starting(tall, now.foot, now.footWay));
      for (const placed of places) {
        tried++;
        const m = measure(placed, ctx);
        if (St.faults(m.plan).length) continue;
        if (keep.kind && m.plan.kind !== now.plan.kind) continue;
        if (keep.hand && hand(m) !== hand(now)) continue;
        const moved = G.dist(m.foot, now.foot);
        const turned = m.footWay.x * now.footWay.x + m.footWay.y * now.footWay.y < 0.98;
        if (moved > (keep.foot ? 0.08 : maxMove + 0.005)) continue;
        if ((keep.foot || keep.footWay) && turned) continue;
        if (keep.topWay && m.topWay.x * now.topWay.x + m.topWay.y * now.topWay.y < 0.98) continue;
        if (keep.size && m.footprint > now.footprint + 0.05) continue;
        const hit = clashes(m, near);
        let bad = BLOCKED.find(([key]) => hit[key] > had[key] + 0.03);
        if (!bad && upstairs(m) > hadUp + 0.03) bad = ['upstairs', 'would open the floor upstairs under a wall, doorway or furniture'];
        if (!bad && under(placed, m.plan, beams) < HEADROOM - 0.005) bad = ['beams', 'would pass too close under a beam'];
        const other = !bad && also ? also({ ...m, el: placed }) : '';
        if (other) bad = ['stacked', other];
        Object.assign(m, { moved, turned, strips: strips(m, near) });
        if (bad) {
          // what would give what was asked for, but for something in the way
          if (accepts && accepts({ ...m, el: placed })) barred.push({ el: placed, ...m, ...compare(m, now), label: comfortOf(m), reason: bad[1] });
          blocked[bad[0]] = (blocked[bad[0]] || 0) + 1;
          if (bad[0] !== 'outside' && now.opening - m.opening > 0.2) refused.push({ el: placed, ...m, reason: bad[1] });
          continue;
        }
        most = Math.max(most, m.floor);
        if (el.tall > 0) placed.tall = el.tall; else delete placed.tall;
        if (want && !want({ ...m, el: placed })) continue;
        const change = compare(m, now);
        found.push({ el: placed, ...m, ...change, label: comfortOf(m), recommended: worthIt(change, m, mode), score: (SCORE[mode] || SCORE.balanced)(m, change) });
      }
    }
    found.sort((a, b) => b.score - a.score);
    // a few that are really different: no two alike, and no more than two of a shape and hand
    const same = (a, b) => a.plan.kind === b.plan.kind && G.dist(a.foot, b.foot) < 0.05 && Math.abs(a.footprint - b.footprint) < 0.02 && Math.abs(a.floor - b.floor) < 0.02;
    const distinct = (list, limit, taken = []) => {
      const out = [], shapes = {};
      for (const c of list) {
        const key = `${c.el.style}${!!c.el.flip}`;
        if ((shapes[key] || 0) >= 2 || same(c, now) || [...taken, ...out].some((o) => same(o, c))) continue;
        shapes[key] = (shapes[key] || 0) + 1;
        out.push(c);
        if (out.length === limit) break;
      }
      return out;
    };
    const options = distinct(found.filter((c) => every || want || c.recommended), count);
    const others = distinct(found.filter((c) => !options.includes(c)), 6, options);
    refused.sort((a, b) => a.opening - b.opening);
    const reasons = () => [...new Set(Object.keys(blocked).map((k) => (BLOCKED.find(([key]) => key === k) || [k, k === 'upstairs' ? 'would open the floor upstairs under a wall, doorway or furniture' : k === 'beams' ? 'would pass too close under a beam' : 'would clash with the stair below'])[1]))].join(', or ');
    const why = options.length ? '' : want ? 'No layout that fits gives that.'
      : found.length || tried ? `Your stairs are already the best practical layout here.${Object.keys(blocked).length ? ` Some layouts were ruled out: they ${reasons()}.` : ''}` : 'No other layout meets code for this height.';
    return { barred, now, options, others, refused: refused.slice(0, 2), optimized: !options.length && !want, tried, blocked, why, most };
  }

  const StairOpt = { optimize, measure, comfortOf, compare, ends, arriving, hand, overhead, under, approach, MODES, HEADROOM };
  if (typeof module !== 'undefined' && module.exports) module.exports = StairOpt;
  else root.StairOpt = StairOpt;
})(this);
