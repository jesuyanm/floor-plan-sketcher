/* What follows from a staircase's geometry: the floor over it kept in step with it, a side section, coloured zones
   for the plan, the storage under and over it, and stairs stacked storey on storey taken together. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const St = need('./stairs.js', 'Stairs');
  const Fl = need('./floors.js', 'Floors');
  const Opt = need('./stairopt.js', 'StairOpt');
  const Shape = need('./floorshape.js', 'FloorShape');

  const HEADROOM = Opt.HEADROOM;
  const STRUCTURE = 0.25; // tread, stringer and lining under a step
  const area = (poly) => Math.abs(poly.reduce((t, p, i) => { const q = poly[(i + 1) % poly.length]; return t + p.x * q.y - q.x * p.y; }, 0)) / 2;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const on = (el, poly) => poly.map((p) => St.place(el, p));
  const upStair = (e) => e.c && St.is(e) && !(e.stair && e.stair.down);
  const margin = (el) => (el.stair && el.stair.margin > 0 ? el.stair.margin : 0);

  /* The heights that matter to stairs on floor `i` of `floors` (bottom to top). */
  function span(floors, i, el) {
    const above = floors[i + 1];
    return {
      climb: el && el.tall > 0 ? el.tall : Fl.climbIn(floors, floors[i].id),
      slab: above ? Fl.slabOf(above) : Fl.SLAB.upper,
      upper: above ? above.height : floors[i].height,
    };
  }
  const plan = (el, climb) => St.layout({ ...el, tall: el.tall > 0 ? el.tall : climb });
  /* The most level floor that fits over a stair, or with `want`, only about that many square metres of it,
     measured from the foot. */
  function flatFloor(el, ctx, want) {
    const stair = { ...el, tall: ctx.climb }, limit = ctx.climb - ctx.slab - HEADROOM - margin(el);
    const all = St.cover(stair, limit);
    const size = (rect) => (rect ? area(St.floorShape(rect)) : 0);
    if (!all || !(want > 0) || size(all) <= want + 0.02) return all;
    let lo = limit - ctx.climb, hi = limit;
    for (let i = 0; i < 30; i++) {
      const t = (lo + hi) / 2;
      if (size(St.cover(stair, t)) < want) lo = t; else hi = t;
    }
    return St.cover(stair, hi);
  }

  /* ---------- the floor over a stair ---------- */

  const shaped = (e) => JSON.stringify([e.c.x, e.c.y, e.w, e.h].map((v) => v.toFixed(3)));

  /* Floor over `stair` among the elements of the floor above, replacing what the program put there before. One
     the user has since reshaped by hand is left alone. `make(rect)` builds a new floor extension element. */
  function floorOver(stair, rect, elements, make, spec) {
    const mine = (e) => e.over === stair.id && !e.storage;
    const old = elements.find(mine);
    if (old && old.made && old.made !== shaped(old)) return { elements, kept: true };
    const rest = elements.filter((e) => !mine(e));
    if (!rect) return { elements: rest };
    const made = { ...make(rect), ...rect, over: stair.id };
    if (!rect.shape) delete made.shape;
    made.made = shaped(made);
    if (spec) made.spec = spec; else delete made.spec; // the shape and size asked for, kept when the stair changes
    return { elements: [...rest, made], made };
  }

  /* After any change: floors the program built over stairs follow their stairs, heights and floor thickness.
     Returns { index: elements } for the floors that changed, or null. */
  function refit(floors) {
    let changed = null;
    for (let i = 1; i < floors.length; i++) {
      let elements = floors[i].elements;
      for (const fill of floors[i].elements) {
        if (!fill.over || !fill.made || fill.storage || fill.lift > 0 || fill.made !== shaped(fill)) continue;
        const stair = floors[i - 1].elements.find((e) => e.id === fill.over);
        if (!stair || !upStair(stair)) { elements = elements.filter((e) => e !== fill); continue; }
        const rect = Shape.extend(stair, span(floors, i - 1, stair), fill.spec || (fill.want ? { mode: 'area', area: fill.want } : {})).rect;
        if (rect && shaped({ ...fill, ...rect }) === fill.made && JSON.stringify(rect.shape) === JSON.stringify(fill.shape)) continue;
        if (!rect) { elements = elements.filter((e) => e !== fill); continue; }
        const next = { ...fill, ...rect };
        if (!rect.shape) delete next.shape;
        next.made = shaped(next);
        elements = elements.map((e) => (e === fill ? next : e));
      }
      if (elements !== floors[i].elements) (changed = changed || {})[i] = elements;
    }
    return changed;
  }

  /* ---------- headroom along the stair ---------- */

  /* Each step cut into slices, with what is over each: `ceiling` above the foot of the stair (null where the
     well is open) and `line`, the climbing line there. `floors` are the floor shapes over the well. */
  function slicesUnder(el, ctx, floors = [], beams = []) {
    const lay = plan(el, ctx.climb), out = [];
    const ceilings = [
      ...floors.map((f) => ({ poly: St.floorShape(f), at: ctx.climb + (f.lift || 0) - ctx.slab })),
      ...beams.map((b) => ({ poly: b.poly, at: b.under })),
    ];
    const cut = St.slices(lay, 32); // fine enough that a floor's edge falls within a few millimetres
    for (const q of cut) {
      const poly = on(el, q.poly);
      const size = area(poly);
      if (size < 1e-4) continue;
      let ceiling = null;
      for (const c of ceilings) if (St.shared(c.poly, poly) > size * 0.5) ceiling = ceiling === null ? c.at : Math.min(ceiling, c.at);
      out.push({ k: q.k, poly, line: q.high, ceiling, clear: ceiling === null ? null : ceiling - q.high });
    }
    return { plan: lay, slices: out };
  }

  /* The stair seen from the side, unrolled along the line a climber follows. */
  function section(el, ctx, floors = [], beams = []) {
    const lay = plan(el, ctx.climb);
    const order = [...lay.steps].filter((s) => s.left).sort((a, b) => a.k - b.k);
    let x = 0;
    const steps = order.map((s) => {
      const a = mid(s.left[0], s.right[0]), b = mid(s.left[s.left.length - 1], s.right[s.right.length - 1]);
      const run = Math.max(G.dist(a, b), s.landing ? lay.o.width || St.STANDARD : 0.05);
      const flat = !!s.landing || s.k >= lay.risers;
      const out = { k: s.k, x0: x, x1: x + run, z: s.k * lay.rise, top: (s.k + (flat ? 0 : 1)) * lay.rise, landing: !!s.landing };
      x = out.x1;
      return out;
    });
    const { slices } = slicesUnder(el, ctx, floors, beams);
    const ceilings = [];
    let lowest = null;
    for (const s of steps) {
      const mine = slices.filter((q) => q.k === s.k);
      mine.forEach((q, i) => {
        if (q.ceiling === null) return;
        const w = (s.x1 - s.x0) / mine.length, at = { x0: s.x0 + i * w, x1: s.x0 + (i + 1) * w, y: q.ceiling };
        ceilings.push(at);
        if (!lowest || q.clear < lowest.clear) lowest = { x: at.x1, clear: q.clear, line: q.line };
      });
    }
    // how far along the stair a floor level with the rest can reach
    const limit = ctx.climb - ctx.slab - HEADROOM - margin(el);
    let reach = 0;
    for (const s of steps) {
      if (s.top <= limit + 1e-9) { reach = s.x1; continue; }
      if (s.z < limit && s.top > s.z) reach = s.x0 + ((limit - s.z) / (s.top - s.z)) * (s.x1 - s.x0);
      break;
    }
    return { steps, length: x, height: ctx.climb, slab: ctx.slab, rise: lay.rise, ceilings, lowest, reach };
  }

  /* ---------- coloured zones for the plan ---------- */

  const roomUnder = (s, lay) => s.k * lay.rise - STRUCTURE;
  const storageClass = (clear) => (clear >= 1.5 ? 'full' : clear >= 0.9 ? 'partial' : clear >= 0.45 ? 'low' : 'none');
  const BANDS = {
    headroom: { good: '#4f8a5b', close: '#d9a520', bad: '#b3402f' },
    floor: { floored: '#4f8a5b', open: '#b3402f' },
    storage: { full: '#3f6f8f', partial: '#6f9fba', low: '#a9c6d6', none: '#9a948a' },
    walk: { stair: '#8a6d4b', clear: '#d9a520' },
  };

  /* [{ poly, band }] to tint over the plan. `what` is headroom, floor, storage or walk. */
  function zones(el, ctx, what, floors = [], beams = []) {
    const { plan: lay, slices } = slicesUnder(el, ctx, floors, beams);
    if (what === 'headroom') {
      return slices.map((q) => ({ poly: q.poly, band: q.clear === null || q.clear >= HEADROOM + 0.05 ? 'good' : q.clear >= HEADROOM - 0.012 ? 'close' : 'bad' }));
    }
    if (what === 'floor') {
      const cover = flatFloor(el, ctx);
      const opening = lay.steps.filter((s) => s.k < lay.risers).map((s) => ({ poly: on(el, s.poly), band: 'open' }));
      return cover ? [...opening, { poly: St.floorShape(cover), band: 'floored' }] : opening;
    }
    if (what === 'storage') return lay.steps.map((s) => ({ poly: on(el, s.poly), band: storageClass(roomUnder(s, lay)) }));
    const m = Opt.measure({ ...el, tall: ctx.climb }, ctx);
    return [...m.polys.map((poly) => ({ poly, band: 'stair' })), { poly: Opt.approach(m), band: 'clear' }];
  }

  /* ---------- storage ---------- */

  /* What the space under the stair holds, what could go there, and the raised storage decks that would fit over
     the part of the well too low to floor level. */
  function storage(el, ctx, upperHeight) {
    const lay = plan(el, ctx.climb), width = lay.o.width || St.STANDARD;
    const classes = { full: { area: 0, volume: 0 }, partial: { area: 0, volume: 0 }, low: { area: 0, volume: 0 }, none: { area: 0, volume: 0 } };
    for (const s of lay.steps) {
      const size = area(s.poly), clear = Math.max(0, roomUnder(s, lay)), c = classes[storageClass(clear)];
      c.area += size;
      c.volume += size * clear;
    }
    // along the top flight, counting down from the head, how far the space stays at least this tall
    const byTop = [...lay.steps].filter((s) => s.left).sort((a, b) => b.k - a.k);
    const reach = (tall) => {
      let run = 0;
      for (const s of byTop) {
        if (roomUnder(s, lay) < tall || !s.flight) break;
        run += G.dist(mid(s.left[0], s.right[0]), mid(s.left.at(-1), s.right.at(-1)));
      }
      return run;
    };
    const deep = width - 0.1, ideas = [];
    const idea = (name, tall, least, note) => {
      const long = reach(tall);
      if (long >= least) ideas.push({ name, long, deep, tall, note });
    };
    if (deep >= 0.85) idea('Powder room', 2.0, 1.5, 'Needs a door, a drain and a fan. Check the headroom at the toilet on site.');
    idea('Coat closet or pantry', 1.5, 0.6, 'A full-height door and shelves or a rail.');
    idea('Mudroom lockers or cleaning cupboard', 1.2, 0.6, 'Doors on the side of the stair.');
    idea('Pull-out shoe drawers or shelves', 0.55, 0.6, 'Fits where the space slopes down.');

    const flat = flatFloor(el, ctx), limit = ctx.climb - ctx.slab - HEADROOM - margin(el), decks = [];
    for (const more of [1, 2, 3]) {
      const lift = Math.round(more * lay.rise * 1000) / 1000, tall = upperHeight - lift;
      if (tall < 0.4) break;
      const rect = St.cover({ ...el, tall: ctx.climb }, limit + lift, limit);
      if (!rect) continue;
      const size = area(St.floorShape(rect));
      if (size < 0.15 || decks.some((d) => Math.abs(d.area - size) < 0.05)) continue;
      decks.push({ lift, tall, area: size, volume: size * tall, rect, headroom: ctx.climb + lift - ctx.slab - (limit + lift) });
    }
    return { classes, ideas, decks, flatArea: flat ? area(St.floorShape(flat)) : 0 };
  }

  /* ---------- stairs over stairs ---------- */

  const footprint = (lay, el) => lay.steps.filter((s) => s.k < lay.risers).map((s) => on(el, s.poly));
  const overlap = (a, b) => a.reduce((t, p) => t + b.reduce((q, o) => q + St.shared(p, o), 0), 0);

  /* The up-going stairs that stand over one another on following floors, bottom first: [{ floor, el }]. */
  function chain(floors) {
    let best = [];
    for (let i = 0; i < floors.length; i++) {
      for (const el of floors[i].elements.filter(upStair)) {
        const run = [{ floor: i, el }];
        for (let j = i + 1; j < floors.length; j++) {
          const last = run[run.length - 1];
          const a = footprint(plan(last.el, span(floors, last.floor, last.el).climb), last.el);
          const next = floors[j].elements.filter(upStair)
            .map((e) => ({ e, shared: overlap(a, footprint(plan(e, span(floors, j, e).climb), e)) }))
            .sort((x, y) => y.shared - x.shared)[0];
          if (!next || next.shared < 0.2) break;
          run.push({ floor: j, el: next.e });
        }
        if (run.length > best.length) best = run;
      }
    }
    return best.length > 1 ? best : [];
  }

  /* Whether stair layout `b`, one floor over `a`, still works: its foot and the space to get on it stand on
     floor rather than over `a`'s well, and it leaves `a` its headroom. */
  function stacks(a, b, ctx) {
    const floor = a.cover ? St.floorShape(a.cover) : null;
    const getOn = Opt.approach(b);
    const open = a.polys.filter((_, i) => a.plan.steps[i].k < a.plan.risers)
      .reduce((t, p) => t + St.shared(p, getOn), 0) - (floor ? St.shared(floor, getOn) : 0);
    if (open > 0.05) return false;
    for (let i = 0; i < b.plan.steps.length; i++) {
      const s = b.plan.steps[i], over = ctx.climb + Math.max(-ctx.slab, s.k * b.plan.rise - b.plan.rise - STRUCTURE);
      const hit = St.under(a.el, a.plan, b.polys[i]);
      if (hit && over - hit.high < HEADROOM - 0.005) return false;
    }
    return true;
  }

  /* Better ways of laying out a whole stack of stairs together, judged by the openings they leave and the ground
     they take between them. Returns { now, options: [{ parts, opening, ground, gain }], why }. */
  function stack(floors, { usual, mode = 'balanced', keep = {}, blocks, count = 3 } = {}) {
    const run = chain(floors);
    if (!run.length) return { options: [], why: 'There are no stairs standing over one another on following floors.' };
    const each = run.map(({ floor, el }) => {
      const ctx = span(floors, floor, el);
      const out = Opt.optimize(el, { elements: floors[floor].elements, usual, mode, keep, blocks, climb: ctx.climb, slab: ctx.slab, count: 12, every: true });
      const now = { ...Opt.measure(el, ctx), el };
      return { floor, id: el.id, ctx, list: [now, ...out.options] };
    });
    const judge = (parts) => {
      const opening = parts.reduce((t, p) => t + p.opening, 0);
      let ground = parts.reduce((t, p) => t + p.footprint, 0);
      for (let i = 1; i < parts.length; i++) ground -= overlap(parts[i - 1].polys, parts[i].polys);
      return { parts, opening, ground };
    };
    const value = (c) => -c.opening - 0.5 * c.ground;
    let beam = each[0].list.map((m) => [m]);
    for (let i = 1; i < each.length; i++) {
      const next = [];
      for (const parts of beam) for (const m of each[i].list) if (stacks(parts[i - 1], m, each[i - 1].ctx)) next.push([...parts, m]);
      next.sort((a, b) => value(judge(b)) - value(judge(a)));
      beam = next.slice(0, 40);
    }
    const now = judge(each.map((e) => e.list[0]));
    const options = beam.map(judge).filter((c) => value(c) > value(now) + 0.05).sort((a, b) => value(b) - value(a)).slice(0, count)
      .map((c) => ({ ...c, gain: now.opening - c.opening, parts: c.parts.map((m, i) => ({ ...m, floor: each[i].floor, id: each[i].id })) }));
    return { now, options, why: options.length ? '' : 'No stacked arrangement does better than the one drawn while keeping each stair’s top where it is.' };
  }

  /* What a floor extension comes to: its area, the least headroom under it, what is left open over its stair. */
  function figures(fill, stair, ctx) {
    const lay = plan(stair, ctx.climb), shape = St.floorShape(fill);
    const wells = lay.steps.filter((s) => s.k < lay.risers).map((s) => on(stair, s.poly));
    const covered = wells.reduce((t, p) => t + St.shared(shape, p), 0);
    const worst = St.under(stair, lay, shape);
    return {
      area: area(shape), covered, open: Math.max(0, wells.reduce((t, p) => t + area(p), 0) - covered),
      headroom: worst ? ctx.climb + (fill.lift || 0) - ctx.slab - worst.high : null, at: worst && worst.at, margin: margin(stair),
    };
  }

  const StairPlan = { figures, span, floorOver, shaped, refit, flatFloor, section, zones, BANDS, storage, chain, stack, stacks };
  if (typeof module !== 'undefined' && module.exports) module.exports = StairPlan;
  else root.StairPlan = StairPlan;
})(this);
