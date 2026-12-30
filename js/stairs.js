/* Staircases. One layout, worked out in the item's own axes (centred on 0,0, y down the plan), is what both the plan
   drawing and the 3D view are made from. A step is its two sides, each a line from where the foot lands to where it
   leaves; "left" and "right" are those of a person climbing. A landing is simply a long, level step. */
(function (root) {
  'use strict';

  const KINDS = { '': 'straight', landing: 'landing', l: 'l', lstairs: 'l', winder: 'winder', u: 'u', uwinder: 'uwinder',
    three: 'three', t: 't', curved: 'curved', spiral: 'spiral' };
  const RAILS = [['both', 'Both sides'], ['left', 'Left side'], ['right', 'Right side'], ['none', 'No railings']];
  const RAIL_STYLES = [['spindles', 'Black square spindles'], ['wood', 'Wood spindles'], ['glass', 'Glass panels'], ['cable', 'Cables'], ['bars', 'Black flat rails'], ['slats', 'Tall wood slats'],
    ['solid', 'Half wall'], ['handrail', 'Posts, no bars']];
  const WALLS = [['none', 'No walls'], ['left', 'Left side'], ['right', 'Right side'], ['both', 'Both sides']];
  const UNDER = [['sides', 'Stairs showing'], ['drywall', 'Drywalled, flat slope'], ['closed', 'Filled in to the floor'], ['spine', 'One centre beam'], ['float', 'Floating treads']];
  const PIECES = [['treads', 'Treads', '#c6a57c'], ['risers', 'Risers', '#f4f2ee'], ['sides', 'Side boards or beam', '#f4f2ee'],
    ['handrail', 'Handrail', '#c6a57c'], ['balusters', 'Railing infill', '#2e2c2a'], ['posts', 'Newel posts', '#c6a57c']];
  const DOORWAYS = ['opening', 'door'], DOOR_FRAME = 32 * 0.0254, DOOR_HIGH = 2.05; // a 30 in door in its frame
  const RAIL = 0.9, THICK = 0.045, NOSE = 0.025, WALL_THICK = 0.1;
  const SOFFIT = 0.1; // how far a drywalled underside hangs below the inside corners of the steps
  /* The usual house stair: a 7" riser and an 11" tread. CODE is what the National Building Code, Alberta Edition
     (Part 9, stairs inside a home, as applied in Edmonton) allows: risers 125 to 200 mm, treads 255 to 355 mm, at
     least 860 mm wide, no flight climbing more than 3.7 m, and winders turning at most 90 degrees a set, each
     tread 30 to 45 degrees. */
  const RISE = 7 * 0.0254, TREAD = 11 * 0.0254;
  const CODE = { rise: 0.2, riseMin: 0.125, tread: 0.255, treadMax: 0.355, width: 0.86, flight: 3.7 };
  const STANDARD = 39 * 0.0254; // the usual width of a house stair

  let ceiling = 2.4; // a stair with no height of its own climbs to the top of the walls
  let well = 2.4; // how far a stair that goes down drops to the floor below
  const setCeiling = (h, down = h) => { if (h >= 1.5 && h <= 8) ceiling = h; if (down >= 1.5 && down <= 8) well = down; };

  const is = (el) => !!el && (el.type === 'stairs' || (el.type === 'furniture' && (el.style === 'lstairs' || el.style === 'winder')));
  const kindOf = (el) => KINDS[el.style || ''] || 'straight';
  const pick = (value, list) => (list.some(([id]) => id === value) ? value : list[0][0]);

  function options(el) {
    const s = el.stair || {};
    return {
      steps: s.steps >= 3 && s.steps <= 40 ? Math.round(s.steps) : 0,
      width: s.width >= 0.4 && s.width <= 4 ? s.width : 0,
      riser: s.riser >= 0.1 && s.riser <= 0.3 ? s.riser : RISE,
      tread: s.tread >= 0.15 && s.tread <= 0.6 ? s.tread : TREAD,
      rail: pick(s.rail, RAILS), walls: pick(s.walls, WALLS), below: pick(s.below, WALLS), guard: !!s.guard, style: pick(s.style, RAIL_STYLES), under: pick(s.under, UNDER),
      nosing: s.nosing !== false, down: !!s.down, reverse: !!s.reverse, // foot and top swapped over
      // treads below the turn of an L, when chosen; none at all puts the turn right at the foot
      split: Number.isFinite(s.split) && s.split >= 0 ? Math.round(s.split) : null,
      // a doorway or a door in the wall on a side, and how far along from the foot it starts
      doorway: { left: DOORWAYS.includes((s.doorway || {}).left) ? s.doorway.left : '', right: DOORWAYS.includes((s.doorway || {}).right) ? s.doorway.right : '' },
      doorAt: { left: (s.doorAt || {}).left > 0 ? s.doorAt.left : 0, right: (s.doorAt || {}).right > 0 ? s.doorAt.right : 0 },
      runner: /^#[0-9a-f]{6}$/i.test(s.runner) ? s.runner : '',
    };
  }

  /* ---------- points ---------- */

  const P = (x, y) => ({ x, y });
  const add = (a, b) => P(a.x + b.x, a.y + b.y);
  const sub = (a, b) => P(a.x - b.x, a.y - b.y);
  const mul = (a, s) => P(a.x * s, a.y * s);
  const len = (a) => Math.hypot(a.x, a.y);
  const unit = (a) => mul(a, 1 / (len(a) || 1));
  const lerp = (a, b, t) => add(a, mul(sub(b, a), t));
  const mid = (a, b) => lerp(a, b, 0.5);

  /* ---------- building blocks ---------- */

  /* `count` even treads from the middle of the foot to the middle of the head, `width` wide. */
  function flight(from, to, width, count) {
    const u = unit(sub(to, from)), side = mul(P(u.y, -u.x), width / 2);
    return Array.from({ length: count }, (_, i) => {
      const a = lerp(from, to, i / count), b = lerp(from, to, (i + 1) / count);
      return { left: [add(a, side), add(b, side)], right: [sub(a, side), sub(b, side)], flight: true };
    });
  }

  /* The part of a line between two fractions of its length, keeping the corners in between. */
  function stretch(path, t0, t1) {
    const at = [0];
    for (let i = 1; i < path.length; i++) at.push(at[i - 1] + len(sub(path[i], path[i - 1])));
    const total = at[at.length - 1];
    if (total < 1e-9) return [path[0], path[0]];
    const point = (d) => {
      let i = 1;
      while (i < path.length - 1 && at[i] < d) i++;
      return lerp(path[i - 1], path[i], (d - at[i - 1]) / ((at[i] - at[i - 1]) || 1));
    };
    const inner = path.filter((_, i) => at[i] > t0 * total + 1e-6 && at[i] < t1 * total - 1e-6);
    return [point(t0 * total), ...inner, point(t1 * total)];
  }
  /* Tapered treads turning a corner: both sides are cut into the same number of parts. */
  const winders = (left, right, count) => Array.from({ length: count }, (_, i) =>
    ({ left: stretch(left, i / count, (i + 1) / count), right: stretch(right, i / count, (i + 1) / count) }));
  const landing = (left, right) => ({ left, right, landing: true });

  /* Treads shared out between flights by their length, at least one each. */
  function share(lengths, total) {
    const sum = lengths.reduce((a, b) => a + b, 0) || 1;
    const out = lengths.map((l) => Math.max(1, Math.floor((total * l) / sum)));
    let spare = total - out.reduce((a, b) => a + b, 0);
    const order = lengths.map((l, i) => [(total * l) / sum - out[i], i]).sort((a, b) => (Math.abs(b[0] - a[0]) > 1e-6 ? b[0] - a[0] : a[1] - b[1]));
    for (let k = 0; spare > 0; k++, spare--) out[order[k % order.length][1]]++;
    return out;
  }

  /* ---------- the shapes ---------- */

  /* How wide the run itself is. A width that has been chosen is kept whatever the shape of the box, so that one leg
     of a turning stair can be long and the other short; with none chosen it is fitted to the box. */
  function widthOf(kind, w, h, given, split) {
    // with the treads shared out by hand, one leg may be nothing but the turn, so the width is taken as given
    if (split != null && (kind === 'l' || kind === 'winder')) return Math.max(0.2, Math.min(given || STANDARD, w, h));
    const short = Math.min(w, h), fit = (most) => Math.max(0.2, Math.min(given, most));
    if (kind === 'straight' || kind === 'landing') return short;
    if (kind === 'l' || kind === 'winder') return given ? fit(short - 0.2) : Math.min(1.1, short * 0.45);
    if (kind === 'u' || kind === 'uwinder') return given ? fit(h / 2) : h * 0.47;
    if (kind === 'three') return given ? fit(Math.min(w - 0.2, h / 2 - 0.1)) : Math.min(1, w * 0.45, h * 0.4);
    if (kind === 't') return given ? fit(w - 0.4) : Math.min(1.2, w * 0.4);
    if (kind === 'curved') return Math.min(given || 1, w * 0.75, h * 0.75);
    return 0;
  }
  /* How far back a U stair's landing goes, and how deep a split stair's arms are. */
  const flatOf = (d, w, o) => Math.min(d, o.width ? w - 0.2 : w * 0.45);
  const armOf = (s, h, o) => Math.min(s, o.width ? h - 0.2 : h * 0.45);

  /* The width of the run and the length of each straight leg, not counting the corner or landing it turns on. */
  function dims(el) {
    const o = options(el), kind = kindOf(el), w = el.w, h = el.h, d = widthOf(kind, w, h, o.width, o.split);
    const out = (...runs) => ({ kind, width: d, runs: runs.map(([name, length]) => ({ name, length })) });
    if (kind === 'straight' || kind === 'landing') return out(['Length', Math.max(w, h)]);
    if (kind === 'l' || kind === 'winder') return out(['First run', w - d], ['Second run', h - d]);
    if (kind === 'u' || kind === 'uwinder') return out(['Each run', w - flatOf(d, w, o)]);
    if (kind === 'three') return out(['First and last run', w - d], ['Middle run', h - 2 * d]);
    if (kind === 't') return out(['Lower run', h - armOf(d, h, o)], ['Each side run', (w - d) / 2]);
    return out();
  }

  /* How an L or winder stair's treads are shared about its turn, or null for any other stair. `before` counts the
     treads below the turn; `most` is as many as can go there. */
  function turning(el) {
    const kind = kindOf(el), o = options(el);
    if ((kind !== 'l' && kind !== 'winder') || o.down || o.reverse) return null;
    const plan = layout(el), before = Math.max(0, plan.steps.findIndex((s) => !s.flight));
    const all = plan.risers - (kind === 'l' ? 1 : 3), d = widthOf(kind, el.w, el.h, o.width, o.split);
    const deep = all > before ? (el.h - d) / (all - before) : 0;
    const going = deep >= CODE.tread - 1e-4 && deep <= CODE.treadMax + 1e-4 ? deep : o.tread;
    return { before, after: all - before, all, most: all - 1, width: d, going, steps: plan.risers };
  }
  /* The stair with `before` treads below its turn and every tread the same depth as now: it grows one way and
     shrinks the other, and the top stays where it is. */
  function turnAfter(el, before) {
    const t = turning(el);
    if (!t) return el;
    const n = Math.max(0, Math.min(t.most, Math.round(before)));
    const w = n * t.going + t.width, h = (t.all - n) * t.going + t.width;
    const next = { ...el, w, h, stair: { ...el.stair, width: t.width, steps: t.steps, tread: t.going, split: n, free: true } };
    const top = (e) => place(e, P(e.w / 2 - t.width / 2, e.h / 2)), was = top(el), now = top(next);
    next.c = { x: el.c.x + was.x - now.x, y: el.c.y + was.y - now.y };
    return next;
  }

  /* How deep the treads of the first straight flight are. */
  function depthOf(plan) {
    const s = plan.steps.find((q) => q.flight) || plan.steps.find((q) => !q.landing);
    if (!s) return 0;
    const at = (i) => mid(s.left[i < 0 ? s.left.length - 1 : i], s.right[i < 0 ? s.right.length - 1 : i]);
    return len(sub(at(-1), at(0)));
  }

  /* How many treads each straight flight has, in the order of climbing from the foot of the stair as laid out. */
  function flights(plan) {
    const out = [];
    let last = null;
    for (const s of plan.steps) {
      // the two arms of a split stair follow one another in the list but do not join
      const joins = s.flight && last && len(sub(mid(last.left.at(-1), last.right.at(-1)), mid(s.left[0], s.right[0]))) < 1e-6;
      if (s.flight) { if (joins) out[out.length - 1]++; else out.push(1); }
      last = s.flight ? s : null;
    }
    return plan.o.down !== plan.o.reverse ? out.reverse() : out;
  }

  /* The footprint that gives every tread of the straight flights this depth: each leg is as long as its own treads. */
  function deepen(el, depth) {
    const now = dims(el), plan = layout(el), n = flights(plan);
    if (!now.runs.length || !n.length || !(depth > 0)) return { w: el.w, h: el.h, stair: { ...el.stair } };
    let runs;
    if (now.kind === 'straight') runs = [n[0] * depth];
    else if (now.kind === 'landing') runs = [(n[0] + n[n.length - 1]) * depth + Math.min(Math.max(now.width, 0.9), now.runs[0].length * 0.4)];
    else runs = now.runs.map((_, i) => n[i] * depth); // the stair's runs are listed in the same order as its flights
    return resize(el, { runs });
  }

  /* The middle part of a tread, which a runner covers. */
  function strip(s, share = 0.19) {
    const size = (path) => path.slice(1).reduce((t, p, i) => t + len(sub(p, path[i])), 0);
    const by = len(sub(s.left[0], s.right[0])) * share;
    const inner = (side) => {
      const mine = s[side], other = s[side === 'left' ? 'right' : 'left'];
      if (size(mine) > 1e-6) return inset(mine, side, by);
      // on the pivot side of a turn: in from the corner, towards where the other side starts and ends
      return [lerp(mine[0], other[0], share), lerp(mine[mine.length - 1], other[other.length - 1], share)];
    };
    return [...inner('left'), ...inner('right').reverse()];
  }

  /* The footprint and settings that give a stair this run width and these leg lengths. */
  function resize(el, { width, runs } = {}) {
    const now = dims(el), kind = now.kind, d = width || now.width;
    const [a, b] = now.runs.map((r, i) => (runs && runs[i] > 0 ? runs[i] : r.length));
    let w = el.w, h = el.h;
    if (kind === 'straight' || kind === 'landing') {
      const long = Math.max(a, d);
      [w, h] = el.w >= el.h ? [long, d] : [d, long];
    } else if (kind === 'l' || kind === 'winder') { w = a + d; h = b + d; }
    else if (kind === 'u' || kind === 'uwinder') {
      const gap = Math.max(0, el.h - 2 * now.width); // the space between the two runs
      w = a + d; h = 2 * d + gap;
    } else if (kind === 'three') { w = a + d; h = b + 2 * d; }
    else if (kind === 't') { w = 2 * b + d; h = a + d; }
    const stair = d ? { ...el.stair, width: d } : { ...el.stair };
    return { w, h, stair };
  }

  /* The footprint that keeps a stair comfortable after it has been stretched or its settings changed: the run stays
     its own width (39" unless another was typed) and every tread keeps its depth, so dragging a side only moves treads
     from one leg of a turning stair to another. `was` is the stair before the drag, to tell which side moved. */
  function hold(el, was) {
    const now = dims(el), kind = now.kind, o = options(el);
    // a stair sized by hand stays the size it was made
    if (!now.runs.length || (el.stair && el.stair.free)) return { w: el.w, h: el.h, stair: { ...el.stair } };
    const d = o.width || STANDARD, t = o.tread;
    const gap = Math.max(0, el.h - 2 * d);
    // the stair at this width with room to spare, to count the treads in its straight runs
    const roomy = kind === 'straight' || kind === 'landing' ? { ...el, w: 6, h: d }
      : { ...el, w: kind === 't' ? 9 : 5, h: kind === 'u' || kind === 'uwinder' ? 2 * d + gap : 5 };
    const plan = layout({ ...roomy, stair: { ...el.stair, width: d } }), n = flights(plan);
    const total = n.reduce((a, b) => a + b, 0);
    const movedW = was && Math.abs(el.w - was.w) > 1e-6, movedH = was && Math.abs(el.h - was.h) > 1e-6;
    const clamp = (v, least, most) => Math.max(least, Math.min(most, Math.round(v)));
    const before = dims(was || el).runs.map((r) => r.length);
    let runs;
    if (kind === 'straight') runs = [total * t];
    else if (kind === 'landing') runs = [total * t + Math.max(d, 0.9)];
    else if (kind === 'l' || kind === 'winder') {
      const share = before[0] / (before[0] + before[1] || 1);
      const a = movedW ? clamp((el.w - d) / t, 1, total - 1)
        : movedH ? total - clamp((el.h - d) / t, 1, total - 1) : clamp(total * share, 1, total - 1);
      runs = [a * t, (total - a) * t];
    } else if (kind === 'u' || kind === 'uwinder') runs = [Math.ceil(total / 2) * t];
    else if (kind === 'three') {
      const share = before[0] / (2 * before[0] + before[1] || 1);
      const ends = movedH ? clamp((total - clamp((el.h - 2 * d) / t, 1, total - 2)) / 2, 1, (total - 1) / 2)
        : clamp(movedW ? (el.w - d) / t : total * share, 1, (total - 1) / 2);
      runs = [ends * t, (total - 2 * ends) * t];
    } else { // a split stair: one stem and two arms alike
      const climb = n[0] + n[1];
      const share = before[1] / (before[0] + before[1] || 1);
      const arm = clamp(movedW ? (el.w - d) / 2 / t : movedH ? climb - (el.h - d) / t : climb * share, 1, climb - 1);
      runs = [(climb - arm) * t, arm * t];
    }
    const base = kind === 'straight' || kind === 'landing' ? { ...el, w: el.w >= el.h ? 6 : d, h: el.w >= el.h ? d : 6 } : roomy;
    return resize({ ...base, stair: { ...el.stair, width: d } }, { width: d, runs });
  }

  /* `was` pulled out to the size of `next` by hand: it takes exactly that size, with no steps jumping about. A
     straight stair's steps get as wide as it is; a U's get wider with its depth; other turning stairs keep their
     run width and lengthen their legs. The stair is then left at that size. */
  function handSize(was, next) {
    const kind = kindOf(was), d = dims(was).width || STANDARD;
    let { w, h } = next, width = d;
    if (kind === 'straight' || kind === 'landing') {
      const long = was.w >= was.h ? 'w' : 'h', cross = long === 'w' ? 'h' : 'w';
      const size = { w, h };
      size[long] = Math.max(size[long], size[cross] + 0.01); // never so short that it turns sideways
      ({ w, h } = size);
      width = size[cross];
    } else if (kind === 'u' || kind === 'uwinder') width = d + (h - was.h) / 2;
    width = Math.max(0.4, Math.min(4, width));
    return { ...next, w, h, stair: { ...was.stair, width, free: true } };
  }

  /* A footprint for this turning (or straight) stair that fits a space `across` by `deep`, trying every way of
     sharing the treads between its legs, the most even first. `turned` means it fits a quarter turn round. */
  function fitting(el, across, deep) {
    const { free, ...settings } = el.stair || {};
    const now = hold({ ...el, stair: settings }), size = { ...el, ...now }, kind = kindOf(size), o = options(size);
    const tries = [now];
    if (kind === 'l' || kind === 'winder') {
      const total = flights(layout(size)).reduce((a, b) => a + b, 0);
      const order = Array.from({ length: total - 1 }, (_, i) => i + 1).sort((a, b) => Math.abs(a - total / 2) - Math.abs(b - total / 2));
      for (const a of order) tries.push(resize(size, { runs: [a * o.tread, (total - a) * o.tread] }));
    }
    for (const t of tries) {
      if (t.w <= across && t.h <= deep) return { ...t, turned: false };
      if (t.h <= across && t.w <= deep) return { ...t, turned: true };
    }
    return null;
  }

  /* What building code would say about this stair, in words; empty when it passes. */
  function faults(plan) {
    const out = [], d = depthOf(plan) || plan.going, treads = plan.kind !== 'spiral' && plan.kind !== 'curved';
    if (plan.rise > CODE.rise + 1e-4) out.push('The risers are taller than the 200 mm (7 7/8") code limit: add steps.');
    if (plan.rise < CODE.riseMin - 1e-4) out.push('The risers are shorter than the 125 mm (4 7/8") code minimum: use fewer steps.');
    if (treads && d < CODE.tread - 1e-4) out.push('The treads are shallower than the 255 mm (10") code minimum.');
    if (treads && d > CODE.treadMax + 1e-4) out.push('The treads are deeper than the 355 mm (14") code maximum.');
    if (plan.o.width && plan.o.width < CODE.width - 1e-4) out.push('Narrower than the 860 mm (34") code minimum.');
    if (['straight', 'winder', 'curved'].includes(plan.kind) && plan.height > CODE.flight + 1e-4) out.push('A flight may climb at most 3.7 m (12\' 1") without a landing.');
    return out;
  }

  /* Returns the steps in order of climbing. `fixed` counts the landings and winders, `want` the risers asked for. */
  function shape(kind, w, h, o, want) {
    const X = -w / 2, Y = -h / 2;
    const even = (lengths, fixed) => share(lengths, Math.max(lengths.length, want - fixed));
    if (kind === 'spiral' || kind === 'curved') {
      const n = want, spiral = kind === 'spiral';
      const sweep = spiral ? Math.min(Math.PI * 1.9, (n * Math.PI) / 7) : Math.PI / 2;
      const start = spiral ? Math.PI / 2 : Math.PI;
      const centre = spiral ? P(0, 0) : P(w / 2, h / 2);
      const out = spiral ? P(w / 2, h / 2) : P(w, h);
      const wide = widthOf('curved', w, h, o.width);
      const inner = spiral ? mul(out, 0.14) : P(out.x - wide, out.y - wide);
      const arc = (r, a, b) => [0, 0.5, 1].map((t) => { const q = a + (b - a) * t; return add(centre, P(Math.cos(q) * r.x, Math.sin(q) * r.y)); });
      return Array.from({ length: n }, (_, i) => {
        const a = start + (sweep * i) / n, b = start + (sweep * (i + 1)) / n;
        return { left: arc(out, a, b), right: arc(inner, a, b) };
      });
    }
    if (kind === 'straight' || kind === 'landing') {
      // drawn climbing along its longer side
      const along = w >= h, long = along ? w : h, wide = along ? h : w;
      const to = (t) => (along ? P(-long / 2 + t, 0) : P(0, -long / 2 + t));
      if (kind === 'straight') return flight(to(0), to(long), wide, want);
      const flat = Math.min(Math.max(wide, 0.9), long * 0.4), run = (long - flat) / 2;
      const [a, b] = even([run, run], 1), mine = flight(to(run), to(run + flat), wide, 1)[0];
      const deep = run / Math.max(a, b); // code wants every tread alike, so a flight with a step fewer is that much shorter
      return [...flight(to(0), to(run), wide, a), landing(mine.left, mine.right), ...flight(to(run + flat), to(run + flat + b * deep), wide, b)];
    }
    if (kind === 'l' || kind === 'winder') {
      const d = widthOf(kind, w, h, o.width, o.split);
      const cx = w / 2 - d, cy = Y + d;
      const left = [P(cx, Y), P(w / 2, Y), P(w / 2, cy)], right = [P(cx, cy), P(cx, cy)];
      const turn = kind === 'l' ? [landing(left, right)] : winders(left, right, 3); // three wedges of 30 degrees
      const treads = Math.max(2, want - turn.length);
      const [a, b] = o.split != null ? [Math.min(o.split, treads - 1), treads - Math.min(o.split, treads - 1)] : even([w - d, h - d], turn.length);
      return [...flight(P(X, Y + d / 2), P(cx, Y + d / 2), d, a), ...turn, ...flight(P(w / 2 - d / 2, cy), P(w / 2 - d / 2, h / 2), d, b)];
    }
    if (kind === 'u' || kind === 'uwinder') {
      const d = widthOf(kind, w, h, o.width);
      const flat = flatOf(d, w, o), cx = w / 2 - flat;
      let turn;
      if (kind === 'u') turn = [landing([P(cx, h / 2 - d), P(cx, Y + d)], [P(cx, h / 2), P(w / 2, h / 2), P(w / 2, Y), P(cx, Y)])];
      else { // a set of winders may only turn 90 degrees: three wedges for the first quarter, a landing for the second
        const pivot = P(cx, h / 2 - d);
        turn = [...winders([pivot, pivot], [P(cx, h / 2), P(w / 2, h / 2), P(w / 2, h / 2 - d)], 3),
          landing([pivot, P(cx, Y + d)], [P(w / 2, h / 2 - d), P(w / 2, Y), P(cx, Y)])];
      }
      const [a, b] = even([w - flat, w - flat], turn.length);
      const deep = (w - flat) / Math.max(a, b); // every tread alike: the run with a step fewer stops short
      return [...flight(P(X, h / 2 - d / 2), P(cx, h / 2 - d / 2), d, a), ...turn, ...flight(P(cx, Y + d / 2), P(cx - b * deep, Y + d / 2), d, b)];
    }
    if (kind === 'three') {
      const d = widthOf(kind, w, h, o.width);
      const cx = w / 2 - d;
      const first = landing([P(cx, h / 2 - d), P(cx, h / 2 - d)], [P(cx, h / 2), P(w / 2, h / 2), P(w / 2, h / 2 - d)]);
      const second = landing([P(cx, Y + d), P(cx, Y + d)], [P(w / 2, Y + d), P(w / 2, Y), P(cx, Y)]);
      const [a, b, c] = even([w - d, h - 2 * d, w - d], 2);
      return [...flight(P(X, h / 2 - d / 2), P(cx, h / 2 - d / 2), d, a), first,
        ...flight(P(w / 2 - d / 2, h / 2 - d), P(w / 2 - d / 2, Y + d), d, b), second,
        ...flight(P(cx, Y + d / 2), P(X, Y + d / 2), d, c)];
    }
    return null;
  }

  /* A wide flight up to a landing that splits left and right. */
  function split(w, h, o, want) {
    const s = widthOf('t', w, h, o.width), d = armOf(s, h, o);
    const Y = -h / 2, head = Y + d;
    const [a, b] = share([h - d, (w - s) / 2], Math.max(2, want - 1));
    const stem = flight(P(0, h / 2), P(0, head), s, a);
    const flat = { left: [P(-s / 2, head), P(-s / 2, Y)], right: [P(s / 2, head), P(s / 2, Y)], landing: true,
      poly: [P(-s / 2, head), P(-s / 2, Y), P(s / 2, Y), P(s / 2, head)] };
    const west = flight(P(-s / 2, Y + d / 2), P(-w / 2, Y + d / 2), d, b);
    const east = flight(P(s / 2, Y + d / 2), P(w / 2, Y + d / 2), d, b);
    return { stem, flat, west, east };
  }

  /* A line of rail points {x, y, k} along one side of some steps; k is the tread the point stands on. */
  function chain(steps, side) {
    const out = [];
    const push = (p, k, level) => {
      const last = out[out.length - 1];
      if (last && len(sub(last, p)) < 1e-6) { if (k > last.k) last.k = k; last.level = level; } else out.push({ x: p.x, y: p.y, k, level });
    };
    steps.forEach((s, i) => {
      const path = s[side];
      for (let j = 0; j < path.length - 1; j++) {
        push(path[j], s.k, !!s.landing);
        if (j && !s.landing) out[out.length - 1].inner = true;
      }
      if (s.landing || i === steps.length - 1) push(path[path.length - 1], s.k, !!s.landing);
    });
    // points within a curved tread climb evenly from its front to the next, so the handrail does not step
    for (let i = 1; i < out.length - 1; i++) {
      if (!out[i].inner) continue;
      let j = i;
      while (out[j].inner && j < out.length - 1) j++;
      const a = out[i - 1], run = out.slice(i - 1, j + 1), lengths = run.slice(1).map((p, n) => len(sub(p, run[n])));
      const total = lengths.reduce((t, l) => t + l, 0) || 1;
      let gone = 0;
      for (let n = i; n < j; n++) { gone += lengths[n - i]; out[n].k = a.k + (out[j].k - a.k) * (gone / total); }
      i = j;
    }
    return out;
  }

  function layout(el) {
    const o = options(el), kind = kindOf(el), w = el.w, h = el.h;
    const height = el.tall > 0 ? el.tall : o.down ? well : ceiling;
    // as near the wanted riser as a whole number of steps comes, and never over the code maximum for a usual one
    let want = o.steps || Math.max(3, Math.round(height / o.riser));
    if (!o.steps && o.riser <= CODE.rise && height / want > CODE.rise + 1e-9) want++;
    let steps, rails, going, risers;
    const reach = (s) => len(sub(mid(s.left[s.left.length - 1], s.right[s.right.length - 1]), mid(s.left[0], s.right[0])));
    if (kind === 't') {
      const t = split(w, h, o, want), n = t.stem.length;
      t.stem.forEach((s, i) => { s.k = i + 1; });
      t.flat.k = n + 1;
      for (const arm of [t.west, t.east]) arm.forEach((s, i) => { s.k = n + 2 + i; });
      steps = [...t.stem, t.flat, ...t.west, ...t.east];
      risers = n + 1 + t.west.length;
      const back = [...t.west].reverse().map((s) => ({ left: [...s.right].reverse(), k: s.k }));
      const flatBack = { left: [t.flat.poly[1], t.flat.poly[2]], k: t.flat.k, landing: true };
      rails = [
        { side: 'left', pts: chain([...t.stem, ...t.west], 'left') },
        { side: 'right', pts: chain([...t.stem, ...t.east], 'right') },
        { side: 'left', pts: chain([...back, flatBack, ...t.east], 'left') },
      ];
      going = reach(t.stem[0]);
    } else {
      steps = shape(kind, w, h, o, want);
      if (o.down !== o.reverse) steps = steps.reverse().map((s) => ({ ...s, left: [...s.right].reverse(), right: [...s.left].reverse() }));
      steps.forEach((s, i) => { s.k = i + 1; });
      risers = steps.length;
      rails = [{ side: 'left', pts: chain(steps, 'left') }, { side: 'right', pts: chain(steps, 'right') }];
      if (kind === 'spiral') rails = rails.filter((r) => r.side === (o.down ? 'right' : 'left')); // the pole is the other side
      const plain = steps.filter((s) => !s.landing);
      // on a turning stair the going is measured halfway across
      going = plain.length ? plain.reduce((sum, s) => sum + reach(s), 0) / plain.length : 0;
    }
    const onSide = (choice) => (r) => choice === 'both' || r.side === choice;
    const wanted = onSide(o.rail), walls = rails.filter(onSide(o.walls));
    rails = rails.map((r) => (walls.includes(r) ? { ...r, wall: true } : r));
    for (const s of steps) if (!s.poly) s.poly = [...s.left, ...[...s.right].reverse()];
    // walls that stop at the underside of the steps, on the sides that have no wall running right up
    const below = o.under === 'closed' ? [] : ['left', 'right'].filter((side) => (o.below === 'both' || o.below === side) && !walls.some((w) => w.side === side));
    return { kind, o, height, steps, walls, below, rails: rails.filter(wanted), risers, rise: height / risers, going };
  }

  /* The middle line a climber follows, for the arrow on the plan. */
  function walk(plan) {
    const run = plan.kind === 't' ? plan.steps.filter((s, i, all) => i <= all.findIndex((q) => q.landing)) : plan.steps;
    const front = (s) => mid(s.left[0], s.right[0]), back = (s) => mid(s.left[s.left.length - 1], s.right[s.right.length - 1]);
    const line = run.flatMap((s, i) => {
      const a = front(s), before = run[i - 1], after = run[i + 1];
      if (!s.landing || !before || !after) return [a];
      // across a landing the line turns where a walker would, well clear of the treads either side
      const u = unit(sub(a, front(before))), b = back(s), v = unit(sub(back(after), b));
      const along = u.x * v.x + u.y * v.y;
      if (along > 0.5) return [a];
      if (along > -0.5) return [a, add(a, mul(u, (b.x - a.x) * u.x + (b.y - a.y) * u.y))];
      const deep = Math.max(...s.poly.map((p) => (p.x - a.x) * u.x + (p.y - a.y) * u.y)) / 2;
      return [a, add(a, mul(u, deep)), add(b, mul(u, deep))];
    });
    const last = run[run.length - 1];
    line.push(mid(last.left[last.left.length - 1], last.right[last.right.length - 1]));
    if (plan.kind !== 't') return [line];
    const arm = (to) => { const flat = run[run.length - 1], c = P(0, (flat.poly[0].y + flat.poly[1].y) / 2);
      return [...line.slice(0, -1), c, P(to, c.y)]; };
    const xs = plan.steps.flatMap((s) => s.poly.map((p) => p.x));
    return [arm(Math.min(...xs)), arm(Math.max(...xs))];
  }

  /* A rail line pushed in from the edge of the stair. A left rail has the stair on its right, and the other way round. */
  function inset(pts, side, by) {
    const sign = side === 'left' ? 1 : -1;
    const normal = (a, b) => { const u = unit(sub(b, a)); return P(-u.y * sign, u.x * sign); };
    return pts.map((p, i) => {
      const before = i > 0 ? normal(pts[i - 1], p) : null, after = i < pts.length - 1 ? normal(p, pts[i + 1]) : null;
      const n = unit(add(before || after, after || before));
      const k = before && after ? Math.min(2, 1 / Math.max(0.3, n.x * before.x + n.y * before.y)) : 1;
      return { ...p, ...add(p, mul(n, by * k)) };
    });
  }

  /* The stair with its sides drawn in by `by`: what somebody actually walks up and down. A wall that only shares
     the railing's strip along an edge is beside the stair, not in its way. */
  function narrowed(plan, by = 0.13) {
    const steps = plan.steps.map((s) => {
      if (s.left) {
        const left = inset(s.left, 'left', by), right = inset(s.right, 'right', by);
        return { ...s, left, right, poly: [...left, ...[...right].reverse()] };
      }
      const c = mul(s.poly.reduce(add, P(0, 0)), 1 / s.poly.length);
      return { ...s, poly: s.poly.map((p) => (len(sub(p, c)) > by ? add(p, mul(unit(sub(c, p)), by)) : p)) };
    });
    return { ...plan, steps };
  }

  /* Where the doorway in the wall on one side goes: { a, b, h, kind } along a straight stretch of it, `h` its
     height; { short: true } when no stretch is tall and long enough; null when none was asked for. */
  function doorway(plan, name) {
    const kind = plan.o.doorway[name];
    if (!kind) return null;
    const full = plan.walls.find((w) => w.side === name), under = !full && plan.below.includes(name);
    if (!full && !under) return null;
    // the wall's line with its height at each point
    const line = [];
    const put = (p, top) => { const last = line[line.length - 1]; if (!last || len(sub(last, p)) > 1e-4) line.push({ x: p.x, y: p.y, top }); else last.top = Math.min(last.top, top); };
    if (full) for (const p of inset(full.pts, full.side, -WALL_THICK / 2)) put(p, plan.height);
    else {
      for (const s of plan.steps) {
        if (!s.left) continue;
        const path = inset(s[name], name, WALL_THICK / 2);
        const at = [0];
        for (let i = 1; i < path.length; i++) at.push(at[i - 1] + len(sub(path[i], path[i - 1])));
        path.forEach((p, i) => {
          const t = at[i] / (at[at.length - 1] || 1);
          put(p, Math.max(0, plan.o.under === 'drywall' ? s.k * plan.rise - SOFFIT - (s.landing ? plan.rise / 2 : plan.rise * (1 - t)) : s.k * plan.rise - THICK));
        });
      }
    }
    // straight stretches
    const runs = [];
    let gone = 0;
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1], d = len(sub(b, a)), u = unit(sub(b, a)), last = runs[runs.length - 1];
      if (last && u.x * last.u.x + u.y * last.u.y > 0.999) { last.pts.push(b); last.length += d; }
      else runs.push({ u, from: gone, length: d, pts: [a, b] });
      gone += d;
    }
    const wide = DOOR_FRAME, fits = runs.filter((r) => r.length >= wide + 0.06);
    if (!fits.length) return { short: true };
    const asked = plan.o.doorAt[name];
    // as asked; else at the tall end of an under-stair wall, or the middle of a full one
    const run = asked ? fits.find((r) => r.from + r.length > asked + wide / 2) || fits[fits.length - 1]
      : fits.slice().sort((p, q) => (under ? Math.max(...q.pts.map((x) => x.top)) - Math.max(...p.pts.map((x) => x.top)) : q.length - p.length))[0];
    const start = Math.max(0.03, Math.min(run.length - wide - 0.03, asked ? asked - run.from : under ? run.length - wide - 0.03 : (run.length - wide) / 2));
    const a = add(run.pts[0], mul(run.u, start)), b = add(a, mul(run.u, wide));
    // the lowest the wall gets over the doorway, which for a sloping wall is at its low end
    let top = Infinity, along = 0;
    for (let i = 0; i + 1 < run.pts.length; i++) {
      const p = run.pts[i], q = run.pts[i + 1], d = len(sub(q, p));
      if (along + d > start + 0.01 && along < start + wide - 0.01) {
        const k = Math.max(0, Math.min(1, (start - along) / (d || 1)));
        top = Math.min(top, p.top + (q.top - p.top) * k);
      }
      along += d;
    }
    const h = Math.min(DOOR_HIGH, top - 0.05);
    return h >= 1.2 ? { a, b, h, kind } : { short: true };
  }

  /* A piece of wall from p to q cut where a doorway starts and ends, as [p, q, throughIt]. */
  function cutForDoor(p, q, door) {
    if (!door) return [[p, q, false]];
    const u = unit(sub(door.b, door.a)), wide = len(sub(door.b, door.a));
    const along = (x) => (x.x - door.a.x) * u.x + (x.y - door.a.y) * u.y, off = (x) => Math.abs((x.x - door.a.x) * -u.y + (x.y - door.a.y) * u.x);
    const s0 = along(p), s1 = along(q);
    if (off(p) > 0.09 || off(q) > 0.09 || Math.abs(s1 - s0) < 1e-6) return [[p, q, false]];
    const ts = [0, ...[0, wide].map((s) => (s - s0) / (s1 - s0)).filter((t) => t > 1e-4 && t < 1 - 1e-4).sort((x, y) => x - y), 1];
    return ts.slice(1).map((t, i) => {
      const from = lerp(p, q, ts[i]), to = lerp(p, q, t), m = along(mid(from, to));
      return [from, to, m > 0 && m < wide];
    });
  }

  /* A line with the points that lie on a straight run taken out. */
  const bends = (pts) => pts.filter((p, i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const a = unit(sub(p, pts[i - 1])), b = unit(sub(pts[i + 1], p));
    return a.x * b.x + a.y * b.y < 0.999;
  });

  /* Where newel posts stand: both ends and every sharp turn. */
  const posts = (pts) => pts.filter((p, i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const a = unit(sub(p, pts[i - 1])), b = unit(sub(pts[i + 1], p));
    return a.x * b.x + a.y * b.y < 0.75;
  });

  /* Where a stair's newel posts stand, in its own axes, with the height of the walking line there. */
  const newels = (plan) => (plan.o.style === 'slats' ? [] : plan.rails.filter((r) => !r.wall)
    .flatMap((r) => posts(inset(r.pts, r.side, 0.05)).map((p) => ({ x: p.x, y: p.y, z: p.k * plan.rise }))));

  /* A wall handrail runs straight along each flight and turns only at a real corner, so the little jogs that
     follow every step round a turn are taken out: a point stays only if the rail would be out by more than `by`. */
  function straightened(pts, by = 0.09) {
    if (pts.length < 3) return pts;
    const a = pts[0], b = pts[pts.length - 1], d = [b.x - a.x, b.y - a.y, b.z - a.z], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
    let worst = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const v = [pts[i].x - a.x, pts[i].y - a.y, pts[i].z - a.z], t = Math.max(0, Math.min(1, (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l2));
      const off = Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t);
      if (off > worst) { worst = off; at = i; }
    }
    return worst <= by ? [a, b] : [...straightened(pts.slice(0, at + 1), by).slice(0, -1), ...straightened(pts.slice(at), by)];
  }

  /* ---------- on the plan ---------- */

  function draw(el, kit) {
    const { ctx, line, shape: face, stroke, oval, mark } = kit;
    const plan = layout(el), on = (id) => !(el.parts && el.parts[id] && el.parts[id].off);
    const pair = (p) => [p.x, p.y];
    ctx.save();
    if (!on('treads')) { ctx.setLineDash([line * 4, line * 3]); ctx.fillStyle = 'rgba(0, 0, 0, 0)'; }
    for (const s of plan.steps) face(...s.poly.map(pair));
    ctx.restore();
    if (plan.o.runner) {
      ctx.save();
      ctx.fillStyle = plan.o.runner;
      for (const s of plan.steps) face(...strip(s).map(pair));
      ctx.restore();
    }
    if (plan.kind === 'spiral') oval(0, 0, el.w * 0.07, el.h * 0.07);

    ctx.save();
    ctx.lineWidth = WALL_THICK;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    for (const side of plan.walls) { // a solid wall just outside the stair's own width
      ctx.beginPath();
      inset(side.pts, side.side, -WALL_THICK / 2).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
    ctx.restore();
    for (const name of plan.below) { // under the steps, so drawn dashed
      ctx.save();
      ctx.setLineDash([line * 6, line * 4]);
      for (const s of plan.steps) if (s.left) stroke(...inset(s[name], name, WALL_THICK).map(pair));
      ctx.restore();
    }
    for (const name of ['left', 'right']) { // a gap in the wall, with its two jambs
      const door = doorway(plan, name);
      if (!door || door.short) continue;
      ctx.save();
      ctx.lineWidth = WALL_THICK * 1.15;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(door.a.x, door.a.y);
      ctx.lineTo(door.b.x, door.b.y);
      ctx.stroke();
      ctx.restore();
      const u = unit(sub(door.b, door.a)), n = mul(P(-u.y, u.x), WALL_THICK / 2);
      for (const p of [door.a, door.b]) stroke(pair(add(p, n)), pair(sub(p, n)));
      if (door.kind === 'door') stroke(pair(door.a), pair(door.b));
    }
    for (const rail of plan.rails) {
      if (on('handrail')) for (const by of [0.025, 0.075]) stroke(...inset(rail.pts, rail.side, by).map(pair));
      if (on('posts') && !rail.wall && plan.o.style !== 'slats') for (const p of posts(inset(rail.pts, rail.side, 0.05))) face([p.x - 0.045, p.y - 0.045], [p.x + 0.045, p.y - 0.045], [p.x + 0.045, p.y + 0.045], [p.x - 0.045, p.y + 0.045]);
    }

    const size = Math.min(0.16, Math.min(el.w, el.h) * 0.14);
    for (const way of walk(plan)) {
      const end = way[way.length - 1], u = unit(sub(end, way[way.length - 2])), n = P(-u.y, u.x);
      stroke(...way.map(pair));
      const back = sub(end, mul(u, size));
      stroke(pair(add(back, mul(n, size * 0.7))), pair(end), pair(sub(back, mul(n, size * 0.7))));
      oval(way[0].x, way[0].y, size * 0.25, size * 0.25);
    }
    const first = plan.steps[0], start = mid(first.left[0], first.right[0]);
    const next = mid(first.left[first.left.length - 1], first.right[first.right.length - 1]);
    const at = add(start, add(mul(unit(sub(next, start)), size * 1.6), mul(P(-unit(sub(next, start)).y, unit(sub(next, start)).x), size * 1.1)));
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(-(el.angle || 0)); // the word stays upright
    mark(plan.o.down ? 'DN' : 'UP', size * 1.1);
    ctx.restore();
  }

  /* A tread's outline with its nosing added past the front edge. Nothing is taken from the tread itself, so no gap
     can open behind it or beside it, whatever the angle of its front. */
  function nosed(poly, front, ahead) {
    const along = unit(sub(front[1], front[0]));
    let out = P(-along.y * NOSE, along.x * NOSE);
    if (out.x * ahead.x + out.y * ahead.y > 0) out = mul(out, -1);
    const all = [...poly, add(front[1], out), add(front[0], out)]; // the outline runs ... front[1], then round to front[0]
    const apart = all.filter((p, i) => len(sub(p, all[(i + 1) % all.length])) > 1e-6);
    // a corner left in the middle of a straight side is dropped
    return apart.filter((p, i) => {
      const a = unit(sub(p, apart[(i + apart.length - 1) % apart.length])), b = unit(sub(apart[(i + 1) % apart.length], p));
      return a.x * b.x + a.y * b.y < 0.99999;
    });
  }

  /* ---------- in 3D ---------- */

  /* `kit` draws in the item's axes: prism(points, y0, y1, colour, options) and beam(a, b, wide, colour, options),
     where a and b are {x, y, lo, hi}; kit.piece(id, fn) draws fn only while that piece is wanted. */
  function solid(el, kit) {
    const plan = layout(el), { o, rise, steps } = plan, { C, prism, beam, quad, piece, stroke } = kit;
    const open = o.under === 'spine' || o.under === 'float';
    const round = (p, r, y0, y1, colour, sides = 6, options) => prism(Array.from({ length: sides }, (_, i) =>
      P(p.x + Math.cos((i / sides) * Math.PI * 2) * r, p.y + Math.sin((i / sides) * Math.PI * 2) * r)), y0, y1, colour, options);
    const floor = (y) => Math.max(0, y);
    // walls under and beside a stair are the room's own walls: its paint, its baseboard
    const wall = kit.paint || C.wall;
    // how far off the floor they must start over a stretch of plan, so a stair going down stays clear
    const clear = kit.clear || (() => 0);
    const lift = new Map(steps.map((s) => [s, o.under === 'closed' ? Math.min(clear(s.poly), Math.max(0, s.k * rise - THICK)) : 0]));

    for (const s of steps) {
      const z = s.k * rise;
      const front = [s.left[0], s.right[0]], back = [s.left[s.left.length - 1], s.right[s.right.length - 1]];
      const ahead = unit(sub(mid(...back), mid(...front)));
      const nose = o.nosing && !s.landing ? mul(ahead, -NOSE) : P(0, 0);
      piece('treads', () => prism(o.nosing && !s.landing ? nosed(s.poly, front, ahead) : s.poly, z - THICK, z, C.wood, { mat: 'grain' }));
      if (!open) piece('risers', () => {
        const a = front[0], b = front[1], deep = mul(ahead, 0.02), proud = mul(ahead, -0.003);
        prism([add(a, proud), add(b, proud), add(b, deep), add(a, deep)], floor(z - rise - THICK), z - THICK, C.frame);
      });
      if (o.runner) {
        const cloth = strip(s), moved = cloth.map((p) => (front.some((f) => Math.abs((p.x - f.x) * ahead.x + (p.y - f.y) * ahead.y) < 1e-6) ? add(p, nose) : p));
        prism(moved, z, z + 0.009, o.runner, { mat: 'weave' });
        // and down the face of the step
        const a = lerp(front[0], front[1], 0.19), b = lerp(front[0], front[1], 0.81), out = add(nose, mul(ahead, -0.009));
        prism([add(a, out), add(b, out), add(b, nose), add(a, nose)], floor(z - rise), z + 0.009, o.runner, { mat: 'weave' });
      }
      // drawn without outlines of its own, or each step would rule a line down the wall under the stairs
      if (o.under === 'closed') prism(s.poly, lift.get(s), z - THICK, wall, { bare: !!s.left, under: true, flat: true }); // closed underneath too, over a well
      else if (s.landing && o.under !== 'float') piece('sides', () => prism(s.poly, floor(z - 0.22), z - THICK, C.frame));

      if (s.landing) continue;
      if (o.under === 'sides') piece('sides', () => {
        for (const [path, other] of [[s.left, s.right], [s.right, s.left]]) {
          const total = path.slice(1).reduce((t, p, i) => t + len(sub(p, path[i])), 0);
          if (total < 0.02) continue;
          const inward = mul(unit(sub(mid(other[0], other[other.length - 1]), mid(path[0], path[path.length - 1]))), 0.014);
          let done = 0;
          for (let i = 0; i + 1 < path.length; i++) {
            const d = len(sub(path[i + 1], path[i]));
            // a closed stringer: it stands a little above the line of the nosings, and the treads are housed in it
            const end = (p, t) => ({ ...add(p, inward), lo: floor(z + rise * t - 0.28), hi: z + rise * t + 0.055 });
            const a = end(path[i], done / total), b = end(path[i + 1], (done + d) / total);
            beam(a, b, 0.048, C.frame, { bare: true });
            stroke(a, a.lo, b, b.lo);
            stroke(a, a.hi, b, b.hi);
            done += d;
          }
        }
      });
      if (o.under === 'spine') piece('sides', () => {
        const a = mid(...front), b = mid(...back);
        beam({ ...a, lo: floor(z - rise - 0.24), hi: floor(z - rise - THICK) + 0.001 }, { ...b, lo: floor(z - 0.24), hi: z - THICK }, 0.14, C.darkwood);
      });
    }

    /* The line the flat underside follows: at the front of a step a riser and the framing below it, at the back a
       riser higher. A landing is level. `path` points come with how far along the step they are. */
    const along = (path) => {
      const at = [0];
      for (let i = 1; i < path.length; i++) at.push(at[i - 1] + len(sub(path[i], path[i - 1])));
      return path.map((p, i) => ({ p, t: at[i] / (at[at.length - 1] || 1) }));
    };
    const soffit = (s, t) => floor(s.k * rise - SOFFIT - (s.landing ? rise / 2 : rise * (1 - t)));
    const up = (p, z) => ({ x: p.x, y: p.y, z });

    if (o.under === 'drywall') piece('sides', () => {
      for (const s of steps) {
        const sides = s.left ? [along(s.left), along(s.right)] : null;
        if (!sides) { prism(s.poly, soffit({ ...s, landing: true }, 0), s.k * rise - THICK, wall, { bare: true, under: true, flat: true }); continue; }
        const [left, right] = sides;
        quad([...left.map((q) => up(q.p, soffit(s, q.t))), ...[...right].reverse().map((q) => up(q.p, soffit(s, q.t)))], wall);
        for (const path of sides) { // the boxed side, from the underside up to the tread
          for (let i = 0; i + 1 < path.length; i++) {
            const a = path[i], b = path[i + 1];
            if (len(sub(b.p, a.p)) < 1e-4) continue;
            quad([up(a.p, soffit(s, a.t)), up(b.p, soffit(s, b.t)), up(b.p, s.k * rise - THICK), up(a.p, s.k * rise - THICK)], wall);
            stroke(a.p, soffit(s, a.t), b.p, soffit(s, b.t));
          }
        }
      }
    });

    // a wall on one side only, from the floor up to the underside of the steps
    const doors = { left: doorway(plan, 'left'), right: doorway(plan, 'right') };
    const usable = (name) => (doors[name] && !doors[name].short ? doors[name] : null);
    for (const name of plan.below) {
      const sided = steps.filter((s) => s.left), door = usable(name);
      sided.forEach((s, n) => {
        const path = along(s[name]), inner = along(inset(s[name], name, WALL_THICK));
        const top = (t) => (o.under === 'drywall' ? soffit(s, t) : floor(s.k * rise - THICK));
        for (let i = 0; i + 1 < path.length; i++) {
          const a = path[i], b = path[i + 1], c = inner[i], d = inner[i + 1];
          if (len(sub(b.p, a.p)) < 1e-4) continue;
          const foot = Math.min(clear([a.p, b.p, d.p, c.p]), top(a.t), top(b.t));
          if (Math.max(top(a.t), top(b.t)) - foot < 0.02) continue;
          for (const [from, to, through] of cutForDoor(lerp(a.p, c.p, 0.5), lerp(b.p, d.p, 0.5), door)) {
            const whole = len(sub(lerp(b.p, d.p, 0.5), lerp(a.p, c.p, 0.5))) || 1;
            const k = (x) => Math.min(1, len(sub(x, lerp(a.p, c.p, 0.5))) / whole), t0 = k(from), t1 = k(to);
            const z0 = top(a.t + (b.t - a.t) * t0), z1 = top(a.t + (b.t - a.t) * t1), low = through ? Math.max(foot, door.h) : foot;
            for (const [p, q] of [[a.p, b.p], [c.p, d.p]]) {
              const s = lerp(p, q, t0), e = lerp(p, q, t1);
              if (Math.max(z0, z1) > low + 0.005) quad([up(s, low), up(e, low), up(e, Math.max(low, z1)), up(s, Math.max(low, z0))], wall);
            }
          }
          if (o.under !== 'drywall') stroke(a.p, top(a.t), b.p, top(b.t));
          for (const [from, to, through] of cutForDoor(a.p, b.p, door && { ...door, a: add(door.a, sub(a.p, lerp(a.p, c.p, 0.5))), b: add(door.b, sub(a.p, lerp(a.p, c.p, 0.5))) })) if (!through) stroke(from, foot, to, foot);
          if (n === 0 && i === 0) { quad([up(a.p, foot), up(c.p, foot), up(c.p, top(c.t)), up(a.p, top(a.t))], wall); stroke(a.p, foot, a.p, top(a.t)); }
          if (n === sided.length - 1 && i === path.length - 2) { quad([up(b.p, foot), up(d.p, foot), up(d.p, top(d.t)), up(b.p, top(b.t))], wall); stroke(b.p, foot, b.p, top(b.t)); }
          if (kit.skirt && foot < 0.01 && Math.min(top(a.t), top(b.t)) > 0.2) {
            const u = unit(sub(b.p, a.p)), side = P(-u.y, u.x);
            kit.skirt(a.p, b.p, side.x * (a.p.x - c.p.x) + side.y * (a.p.y - c.p.y) < 0 ? mul(side, -1) : side);
          }
        }
      });
    }

    if (o.under === 'closed') {
      boxed(plan, stroke, lift);
      if (kit.skirt) {
        const outward = (p, q, away) => { const u = unit(sub(q, p)), n = P(-u.y, u.x); return (n.x * away.x + n.y * away.y < 0 ? mul(n, -1) : n); };
        const run = (path, other, top) => {
          for (let i = 0; i + 1 < path.length; i++) {
            if (len(sub(path[i + 1], path[i])) < 1e-3 || top < 0.25) continue;
            kit.skirt(path[i], path[i + 1], outward(path[i], path[i + 1], sub(mid(path[i], path[i + 1]), mid(other[0], other[other.length - 1]))));
          }
        };
        const sided = steps.filter((s) => s.left);
        for (const s of sided) if (!lift.get(s)) { run(s.left, s.right, s.k * rise - THICK); run(s.right, s.left, s.k * rise - THICK); }
        const last = sided[sided.length - 1]; // and across the back, under the top step
        if (last && !lift.get(last)) {
          const back = [last.left[last.left.length - 1], last.right[last.right.length - 1]];
          run(back, [last.left[0], last.right[0]], last.k * rise - THICK);
        }
      }
    }

    if (plan.kind === 'spiral') round(P(0, 0), Math.min(el.w, el.h) * 0.07, 0, plan.height + RAIL, C.metal, 14);

    // walls beside the stair, floor to the level above, just outside its width
    for (const side of plan.walls) {
      const pts = bends(inset(side.pts, side.side, -WALL_THICK / 2));
      for (let i = 0; i + 1 < pts.length; i++) {
        const u = mul(unit(sub(pts[i + 1], pts[i])), WALL_THICK / 2); // carried on a little, to fill the corners
        const a = i ? sub(pts[i], u) : pts[i], b = i + 2 < pts.length ? add(pts[i + 1], u) : pts[i + 1];
        const off = mul(P(-unit(u).y, unit(u).x), WALL_THICK / 2), over = (p, q) => clear([add(p, off), add(q, off), sub(q, off), sub(p, off)]);
        const door = usable(side.side);
        for (const [from, to, through] of cutForDoor(a, b, door)) {
          const sill = through ? door.h : 0;
          if (!over(from, to)) {
            beam({ ...from, lo: sill, hi: plan.height }, { ...to, lo: sill, hi: plan.height }, WALL_THICK, wall);
            if (kit.skirt && !through) { // on the face away from the stair
              let out = unit(off);
              const nearest = plan.steps.map((s) => mid(s.poly[0], s.poly[Math.floor(s.poly.length / 2)])).sort((p, q) => len(sub(p, mid(a, b))) - len(sub(q, mid(a, b))))[0];
              if (out.x * (nearest.x - a.x) + out.y * (nearest.y - a.y) > 0) out = mul(out, -1);
              kit.skirt(add(from, mul(out, WALL_THICK / 2)), add(to, mul(out, WALL_THICK / 2)), out);
            }
          } else { // a stair passes underneath: the wall comes down as far as headroom lets it, following the slope
            const n = Math.max(1, Math.ceil(len(sub(to, from)) / 0.2)), short = mul(u, 0.4);
            const low = (x) => over(sub(x, short), add(x, short));
            for (let k = 0; k < n; k++) {
              const p = lerp(from, to, k / n), q = lerp(from, to, (k + 1) / n);
              let lp = low(p), lq = low(q);
              if (Math.min(lp, lq) < 0.001) lp = lq = over(p, q); // at the edge of the stair below it steps, not slopes
              lp = Math.max(sill, Math.min(lp, plan.height - 0.01)); lq = Math.max(sill, Math.min(lq, plan.height - 0.01));
              beam({ ...p, lo: lp, hi: plan.height }, { ...q, lo: lq, hi: plan.height }, WALL_THICK, wall, { bare: true });
              stroke(p, lp, q, lq);
              stroke(p, plan.height, q, plan.height);
            }
          }
        }
        // near the head of the stairs the wall rises on past the floor above, so the handrail stays against it
        const top = (p) => p.k * rise + RAIL + 0.1, from = top(pts[i]), to = top(pts[i + 1]);
        if (Math.max(from, to) <= plan.height) continue;
        const t = from === to ? 0 : Math.max(0, Math.min(1, (plan.height - from) / (to - from)));
        const start = from < plan.height ? lerp(a, b, t) : a, end = to < plan.height ? lerp(a, b, t) : b;
        beam({ ...start, lo: plan.height, hi: Math.max(plan.height + 0.001, from) }, { ...end, lo: plan.height, hi: Math.max(plan.height + 0.001, to) }, WALL_THICK, wall);
      }
    }

    for (const name of ['left', 'right']) { // the frame round each doorway, and the door hung in it
      const door = usable(name);
      if (!door) continue;
      const u = unit(sub(door.b, door.a)), flat = (p, q, y0, y1, wide, colour) => beam({ ...p, lo: y0, hi: y1 }, { ...q, lo: y0, hi: y1 }, wide, colour);
      for (const [p, q] of [[door.a, add(door.a, mul(u, 0.025))], [sub(door.b, mul(u, 0.025)), door.b]]) flat(p, q, 0, door.h, WALL_THICK + 0.02, C.frame);
      flat(door.a, door.b, door.h - 0.025, door.h, WALL_THICK + 0.02, C.frame);
      for (const way of [-1, 1]) { // inked on both faces, or a white door in a white wall is lost
        const off = mul(P(-u.y, u.x), way * (WALL_THICK / 2 + 0.012)), from = add(door.a, off), to = add(door.b, off);
        stroke(from, 0, from, door.h); stroke(to, 0, to, door.h); stroke(from, door.h, to, door.h);
      }
      if (door.kind !== 'door') continue;
      const a = add(door.a, mul(u, 0.028)), b = sub(door.b, mul(u, 0.028));
      flat(a, b, 0.008, door.h - 0.028, 0.035, C.frame);
      const knob = sub(b, mul(u, 0.07));
      flat(sub(knob, mul(u, 0.022)), add(knob, mul(u, 0.022)), 0.92, 0.965, 0.085, C.black);
    }

    for (const rail of plan.rails) {
      const pts = inset(rail.pts, rail.side, rail.wall ? 0.055 : 0.05).map((p) => ({ ...p, z: p.k * rise }));
      const span = (i, lo, hi, wide, colour, options) => {
        const a = pts[i], b = pts[i + 1];
        beam({ x: a.x, y: a.y, lo: floor(a.z + lo), hi: a.z + hi }, { x: b.x, y: b.y, lo: floor(b.z + lo), hi: b.z + hi }, wide, colour, options);
      };
      if (rail.wall) { // only a handrail, held off the wall on brackets
        const run = straightened(pts), out = straightened(inset(rail.pts, rail.side, 0).map((p) => ({ ...p, z: p.k * rise })));
        piece('handrail', () => {
          let next = 0.25, gone = 0;
          for (let i = 0; i + 1 < run.length; i++) {
            const a = run[i], b = run[i + 1], d = len(sub(b, a)), on = d > 1e-6 ? mul(unit(sub(b, a)), 0.018) : P(0, 0);
            // each length laps a little into the next, so a corner has no notch in it
            const from = i ? { ...sub(a, on), z: a.z } : a, to = i + 2 < run.length ? { ...add(b, on), z: b.z } : b;
            beam({ x: from.x, y: from.y, lo: floor(from.z + RAIL - 0.02), hi: from.z + RAIL + 0.025 }, { x: to.x, y: to.y, lo: floor(to.z + RAIL - 0.02), hi: to.z + RAIL + 0.025 }, 0.045, C.darkwood, { mat: 'grain' });
            const k = Math.min(i, out.length - 2);
            for (; d > 1e-6 && next < gone + d; next += 1) {
              const t = (next - gone) / d, y = a.z + (b.z - a.z) * t + RAIL - 0.04, at = { lo: y - 0.012, hi: y + 0.012 };
              beam({ ...lerp(a, b, t), ...at }, { ...lerp(out[k], out[k + 1], t), ...at }, 0.022, C.black, { bare: true });
            }
            gone += d;
          }
        });
        continue;
      }
      for (let i = 0; i + 1 < pts.length; i++) {
        piece('handrail', () => span(i, RAIL - 0.025, RAIL + 0.035, 0.062, C.wood, { mat: 'grain' }));
        piece('balusters', () => {
          if (o.style === 'glass') span(i, 0.07, RAIL - 0.09, 0.012, C.glass, { alpha: 0.35 });
          if (o.style === 'cable') for (const y of [0.09, 0.195, 0.3, 0.405, 0.51, 0.615, 0.72, 0.8]) span(i, y, y + 0.009, 0.009, C.metal);
          if (o.style === 'bars') for (const y of [0.12, 0.27, 0.42, 0.57, 0.72]) span(i, y, y + 0.035, 0.012, C.black);
          if (o.style === 'solid') span(i, -0.29, RAIL - 0.025, 0.09, C.wall);
        });
      }
      // upright spindles, evenly spaced along the whole rail and each standing on its own tread
      if (o.style === 'spindles') piece('balusters', () => {
        let next = 0.1, gone = 0;
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i], b = pts[i + 1], d = len(sub(b, a));
          for (; d > 1e-6 && next < gone + d; next += 0.115) {
            const t = (next - gone) / d, p = lerp(a, b, t), top = a.z + (b.z - a.z) * t + RAIL - 0.02;
            const u = mul(unit(sub(b, a)), 0.0085), n = P(-u.y, u.x); // square iron spindles in a small shoe
            const foot = floor(a.z + Math.floor((b.z - a.z) * t / rise + 1e-6) * rise);
            const bar = (s, y0, y1) => prism([add(sub(p, mul(u, s)), mul(n, s)), add(add(p, mul(u, s)), mul(n, s)), sub(add(p, mul(u, s)), mul(n, s)), sub(sub(p, mul(u, s)), mul(n, s))], y0, y1, C.black, { bare: true });
            bar(1, foot, top);
            bar(1.9, foot, foot + 0.022);
          }
          gone += d;
        }
      });
      // square wood spindles, or slats running right up to the floor above
      if (o.style === 'wood' || o.style === 'slats') piece('balusters', () => {
        const slat = o.style === 'slats';
        let next = 0.07, gone = 0;
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i], b = pts[i + 1], d = len(sub(b, a));
          for (; d > 1e-6 && next < gone + d; next += slat ? 0.12 : 0.115) {
            const t = (next - gone) / d, p = lerp(a, b, t), tread = a.z + (b.z - a.z) * t;
            const u = mul(unit(sub(b, a)), slat ? 0.018 : 0.016), n = slat ? P(-u.y * 2.5, u.x * 2.5) : P(-u.y, u.x);
            prism([add(sub(p, u), n), add(add(p, u), n), sub(add(p, u), n), sub(sub(p, u), n)], floor(tread - (slat ? rise : 0)),
              slat ? Math.max(plan.height, tread + RAIL) : tread + RAIL - 0.02, C.wood, { mat: 'grain' });
          }
          gone += d;
        }
      });
      if (o.style !== 'slats') piece('posts', () => {
        for (const p of posts(pts)) {
          // a boxed newel: a wider base block, the shaft, a collar and a flat stepped cap
          const i = pts.indexOf(p), turning = i > 0 && i < pts.length - 1;
          // low on a flight a newel runs down to the floor, as a real one does, so it never hangs beside the steps
          // and the guard rail can join into it; higher up it drops just below what it holds
          const foot = floor(p.z < 1.9 ? 0 : p.z - rise - (turning ? 0.3 : 0)), top = p.z + RAIL + 0.13, black = o.style === 'bars' || o.style === 'cable';
          if (kit.post && !kit.post(p, foot, top)) continue; // another post already stands there
          const square = (r) => [P(p.x - r, p.y - r), P(p.x + r, p.y - r), P(p.x + r, p.y + r), P(p.x - r, p.y + r)];
          const wood = (r, y0, y1) => prism(square(r), y0, y1, black ? C.black : C.wood, black ? {} : { mat: 'grain' });
          if (black) { wood(0.03, foot, top - 0.06); wood(0.037, top - 0.06, top - 0.045); continue; }
          const base = Math.max(foot + rise, p.z) + 0.2; // the boxed base comes up past the step it serves
          wood(0.062, foot, base);
          wood(0.05, base, top);
          wood(0.06, top - 0.09, top - 0.07);
          wood(0.068, top, top + 0.022);
          wood(0.052, top + 0.022, top + 0.04);
        }
      });
    }
    return plan;
  }

  /* ---------- headroom ----------
     Code measures headroom straight up from the sloped line over the nosings, not from the top of each step: over a
     step that line climbs from the step's own height at its front to the next step's at its back. A landing is
     level, and so is the last step, which is the floor arrived at. */
  const level = (plan, s) => !!s.landing || !s.left || s.k >= plan.risers;
  const part = (s, from, to) => [...stretch(s.left, from, to), ...stretch(s.right, from, to).reverse()];

  /* Each step cut across into `n` slices, each with the height of that line at its back edge. */
  function slices(plan, n = 8) {
    return plan.steps.flatMap((s) => (level(plan, s) ? [{ poly: s.poly, high: s.k * plan.rise, k: s.k }]
      : Array.from({ length: n }, (_, i) => ({ poly: part(s, i / n, (i + 1) / n), high: (s.k + (i + 1) / n) * plan.rise, k: s.k }))));
  }

  const areaOf = (poly) => Math.abs(poly.reduce((t, p, i) => { const q = poly[(i + 1) % poly.length]; return t + p.x * q.y - q.x * p.y; }, 0)) / 2;
  /* How much ground a shape of any outline shares with a convex one. */
  function shared(shape, convex) {
    const turn = convex.reduce((t, p, i) => { const q = convex[(i + 1) % convex.length]; return t + p.x * q.y - q.x * p.y; }, 0) < 0 ? -1 : 1;
    let out = shape;
    for (let i = 0; i < convex.length && out.length; i++) {
      const a = convex[i], b = convex[(i + 1) % convex.length];
      if (len(sub(b, a)) < 1e-9) continue;
      const side = (p) => turn * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)), next = [];
      out.forEach((p, j) => {
        const q = out[(j + 1) % out.length], sp = side(p), sq = side(q);
        if (sp >= 0) next.push(p);
        if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) next.push(lerp(p, q, sp / (sp - sq)));
      });
      out = next;
    }
    return out.length > 2 ? areaOf(out) : 0;
  }

  /* The highest the line over the nosings gets under a floor of this outline (on the plan), as { high, at }, or null
     when the floor is not over the stair at all. A sliver of a few millimetres past a line is not counted. */
  function under(el, plan, floor) {
    const sliver = 0.002, on = (poly) => poly.map((p) => place(el, p));
    let best = null;
    for (const s of plan.steps) {
      if (shared(floor, on(s.poly)) <= sliver) continue;
      let from = 0, to = 1;
      if (!level(plan, s)) {
        for (let i = 0; i < 10; i++) {
          const t = (from + to) / 2;
          if (shared(floor, on(part(s, t, 1))) > sliver) from = t; else to = t;
        }
      }
      const high = (s.k + (level(plan, s) ? 0 : from)) * plan.rise;
      if (!best || high > best.high) {
        const worst = on(level(plan, s) ? s.poly : part(s, from, 1));
        best = { high, at: P(worst.reduce((t, p) => t + p.x, 0) / worst.length, worst.reduce((t, p) => t + p.y, 0) / worst.length) };
      }
    }
    return best;
  }

  /* A point of the stair's own drawing, out on the plan. */
  function place(el, p) {
    const x = p.x * (el.flip ? -1 : 1), cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
    return { x: el.c.x + x * cos - p.y * sin, y: el.c.y + x * sin + p.y * cos };
  }

  /* The outline on the plan of a floor extension: its box, or the shape it was cut to inside that box. */
  function floorShape(el) {
    const pts = el.shape && el.shape.length > 2 ? el.shape : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    return pts.map(([u, v]) => place(el, P(u * el.w, v * el.h)));
  }

  /* An outline without repeated points or points in the middle of a straight side. */
  function tidy(pts) {
    let out = pts.filter((p, i) => len(sub(p, pts[(i + 1) % pts.length])) > 1e-6);
    out = out.filter((p, i) => {
      const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length];
      return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 1e-7;
    });
    return out;
  }

  /* The outlines of the boxing under a stair: its stepped top along each side, the floor, and the corners. */
  function boxed(plan, stroke, lift = new Map()) {
    for (const name of ['left', 'right']) {
      let end = null, height = 0, way = null;
      const up = (p, from, to) => { if (Math.abs(to - from) > 1e-4) stroke(p, from, p, to); };
      for (const s of plan.steps) {
        if (!s.left) continue;
        const path = s[name], top = s.k * plan.rise - THICK, foot = lift.get(s) || 0;
        const joins = end && len(sub(end, path[0])) < 1e-6;
        if (!joins) { if (end) up(end, 0, height); up(path[0], foot, top); way = null; } else up(path[0], height, top);
        for (let i = 0; i + 1 < path.length; i++) {
          const d = sub(path[i + 1], path[i]);
          if (len(d) < 1e-6) continue;
          const u = unit(d);
          if (way && u.x * way.x + u.y * way.y < 0.87) up(path[i], foot, top); // the wall turns a corner here
          way = u;
          stroke(path[i], top, path[i + 1], top);
          if (top - foot > 1e-3) stroke(path[i], foot, path[i + 1], foot);
        }
        end = path[path.length - 1];
        height = top;
      }
      if (end) up(end, 0, height);
    }
  }

  /* The floor that can be built over a flight with the line over the nosings no higher than `limit` under it,
     as { c, w, h, angle, shape? } on the plan: `shape` when it is not a plain rectangle, in halves of the box
     either way of its middle. It runs from the foot, and part way into a step where the limit falls there.
     Null when there is no room for any. */
  /* With `after`, only the part beyond where a floor limited to `after` would already reach. */
  function cover(el, limit, after) {
    const plan = layout(el);
    const order = (plan.kind === 't' ? plan.steps.filter((s) => s.k <= plan.steps.find((q) => q.landing).k) : plan.steps)
      .slice().sort((a, b) => a.k - b.k);
    const taken = [];
    for (const s of order) {
      const front = s.k * plan.rise, back = level(plan, s) ? front : front + plan.rise;
      const from = after === undefined ? 0 : level(plan, s) ? (front <= after + 1e-9 ? 1 : 0) : Math.max(0, Math.min(1, (after - front) / plan.rise));
      if (back <= limit + 1e-9) { if (from < 0.98) taken.push({ s, from, t: 1 }); continue; }
      const t = (limit - front) / plan.rise;
      if (t > from + 0.02 && !level(plan, s)) taken.push({ s, from, t });
      break;
    }
    const high = slices(plan).filter((q) => q.high > limit + plan.rise / 8 + 1e-9);
    const pieces = ({ s, from, t }) => (t >= 1 && !from ? s.poly : part(s, from, t));
    // where a stair winds back over itself, floor over its foot must not close in the steps above
    while (taken.length && taken.some((q) => high.some((o) => shared(pieces(q), o.poly) > 0.01))) taken.pop();
    if (!taken.length) return null;
    let outline;
    if (taken[0].s.left) {
      const side = (name) => taken.flatMap(({ s, from, t }) => (t >= 1 && !from ? s[name] : stretch(s[name], from, t)));
      outline = tidy([...side('left'), ...side('right').reverse()]);
    } else outline = tidy(pieces(taken[0]));
    if (outline.length < 3 || areaOf(outline) < 0.05) return null;
    const xs = outline.map((p) => p.x), ys = outline.map((p) => p.y);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    const mirror = el.flip ? -1 : 1;
    const out = { c: place(el, P(x0 + w / 2, y0 + h / 2)), w, h, angle: el.angle || 0 };
    if (areaOf(outline) < w * h - 0.005) out.shape = outline.map((p) => [(mirror * (p.x - x0 - w / 2)) / w, (p.y - y0 - h / 2) / h]);
    return out;
  }

  const Stairs = { newels, straightened, narrowed, doorway, turning, turnAfter, WALLS, handSize, cover, slices, shared, under, place, floorShape, is, kindOf, options, dims, resize, depthOf, deepen, hold, fitting, faults, strip, STANDARD, RISE, TREAD, CODE, layout, draw, solid, setCeiling, RAILS, RAIL_STYLES, UNDER, PIECES };
  if (typeof module !== 'undefined' && module.exports) module.exports = Stairs;
  else root.Stairs = Stairs;
})(this);
