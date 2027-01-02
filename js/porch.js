/* A porch or balcony: a platform at floor level, outside the house. This works out what it is made of (the platform,
   the posts under it, the steps down to the ground and the guards round it); the 3D view draws the result. Plan
   coordinates and heights in metres. A piece's front (+y in its own frame) is where its steps come down. */
(function (root) {
  'use strict';

  /* NBC 2023 Alberta Edition 9.8.8.1. and the sentences on the height of guards that follow it: a guard where the
     drop is more than 600 mm; 900 mm high serving one dwelling up to 1.8 m above the ground, 1070 mm above that. */
  const GUARD = { drop: 0.6, low: 0.9, high: 1.07, until: 1.8 };
  const RISE = 0.19, RUN = 0.28, DECK = 0.2, POST = 0.12, STAIR = 1.2;

  const is = (el) => !!el && el.type === 'furniture' && (el.style === 'porch' || el.style === 'balcony' || el.style === 'gardensteps') && !!el.c && el.w > 0 && el.h > 0;

  /* Outdoor steps between two levels of the ground: as many treads as the difference between its two ends asks,
     spread along its length, none of them buried. Level ground gets flat stepping. */
  function flight(el, ground) {
    const at = frame(el), w = el.w / 2, h = el.h / 2;
    const back = ground(at(0, -h)), front = ground(at(0, h)), drop = Math.abs(back - front);
    const count = drop > 0.03 ? Math.ceil(drop / RISE - 1e-6) : 1, run = el.h / count;
    const steps = [];
    for (let i = 0; i < count; i++) { // from the back end to the front
      const from = -h + i * run, to = from + run, middle = ground(at(0, from + run / 2));
      const even = back >= front ? back - (drop * i) / count : back + (drop * (i + 1)) / count;
      const top = Math.max(drop > 0.03 ? even : Math.max(back, front), middle) + 0.02;
      steps.push({ top, foot: Math.min(ground(at(-w, from)), ground(at(w, to)), back, front) - 0.02, ring: [at(-w, from), at(w, from), at(w, to), at(-w, to)] });
    }
    return { ring: null, top: Math.max(back, front), under: Math.min(back, front), steps, rails: [], posts: [], guard: 0, drop, run };
  }

  function frame(el) {
    const cos = Math.cos(el.angle || 0), sin = Math.sin(el.angle || 0);
    return (x, y) => ({ x: el.c.x + x * cos - y * sin, y: el.c.y + x * sin + y * cos });
  }

  const ring = (el) => {
    const at = frame(el), w = el.w / 2, h = el.h / 2;
    return [at(-w, -h), at(w, -h), at(w, h), at(-w, h)];
  };

  /* `top` is the height walked on, `ground(p)` the height of the ground at p, `wall(p)` whether the house stands at p.
     Heights returned are in the same terms. Steps come only off a porch; a balcony has neither steps nor, upstairs,
     posts (`posts: false`). */
  function plan(el, { top, ground, wall = () => false, posts = true }) {
    if (el.style === 'gardensteps') return flight(el, ground);
    const at = frame(el), w = el.w / 2, h = el.h / 2;
    const steps = [], rails = [], legs = [];
    const drop = (p) => top - ground(p);
    // steps down from the middle of the front, unless the house is there
    let gap = null;
    if (el.style === 'porch' && !wall(at(0, h + 0.1))) {
      const high = drop(at(0, h + RUN)), count = high > 0.03 ? Math.ceil(high / RISE - 1e-6) - 1 : 0;
      if (count > 0) {
        const half = Math.min(STAIR, el.w) / 2, rise = high / (count + 1);
        for (let i = 0; i < count; i++) {
          const from = h + i * RUN, to = from + RUN;
          steps.push({ top: top - (i + 1) * rise, foot: ground(at(0, to)), ring: [at(-half, from), at(half, from), at(half, to), at(-half, to)] });
        }
        gap = half;
      }
    }
    // each open side is walked along in short lengths; a guard stands where the drop needs one and no wall does
    const sides = [[-w, -h, w, -h, 0, -1], [w, -h, w, h, 1, 0], [w, h, -w, h, 0, 1], [-w, h, -w, -h, -1, 0]];
    for (const [x0, y0, x1, y1, ox, oy] of sides) {
      const long = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(long / 0.1));
      const point = (s, out = 0) => at(x0 + ((x1 - x0) * s) / long + ox * out, y0 + ((y1 - y0) * s) / long + oy * out);
      let start = -1;
      for (let k = 0; k <= n; k++) {
        const s = (long * (k + 0.5)) / n;
        const x = x0 + ((x1 - x0) * s) / long;
        const on = k < n && !wall(point(s, 0.1)) && !(oy === 1 && gap !== null && Math.abs(x) < gap)
          && Math.max(drop(point(s, 0.05)), drop(point(s, 1.2))) > GUARD.drop + 1e-6;
        if (on && start < 0) start = k;
        if (!on && start >= 0) {
          rails.push({ a: point((long * start) / n, -0.05), b: point((long * k) / n, -0.05) });
          start = -1;
        }
      }
    }
    if (posts) {
      const xs = [-w + POST, w - POST], across = Math.max(1, Math.ceil((el.w - 2 * POST) / 2.4));
      for (let i = 1; i < across; i++) xs.push(-w + POST + ((el.w - 2 * POST) * i) / across);
      for (const x of xs) {
        for (const y of [-h + POST, h - POST]) {
          const p = at(x, y), foot = ground(p);
          if (top - DECK - foot > 0.05 && !wall(at(x, y - Math.sign(y) * 0.001))) legs.push({ c: p, foot, top: top - DECK, size: POST });
        }
      }
    }
    const most = Math.max(0, ...ring(el).map(drop));
    return { ring: ring(el), top, under: top - Math.min(DECK, Math.max(0.02, most)), steps, rails, posts: legs, guard: most > GUARD.until ? GUARD.high : GUARD.low };
  }

  /* Set against the outside of the house: the back flat on the wall face and the front, with its steps, away from it.
     `rooms` are the rings of the rooms; a porch more than `reach` from every outside wall is left where it is. */
  function snap(el, rooms, thickness = 0.14, reach = 0.6) {
    if (!is(el)) return el;
    const inside = (p) => rooms.some((r) => r.reduce((odd, a, i) => {
      const b = r[(i + 1) % r.length];
      return (a.y > p.y) !== (b.y > p.y) && p.x < a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) ? !odd : odd;
    }, false));
    let best = null;
    for (const r of rooms) {
      r.forEach((a, i) => {
        const b = r[(i + 1) % r.length], long = Math.hypot(b.x - a.x, b.y - a.y);
        if (long < 0.3) return;
        const u = { x: (b.x - a.x) / long, y: (b.y - a.y) / long };
        let n = { x: -u.y, y: u.x };
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (inside({ x: mid.x + n.x * 0.05, y: mid.y + n.y * 0.05 })) n = { x: -n.x, y: -n.y };
        const along = (el.c.x - a.x) * u.x + (el.c.y - a.y) * u.y, out = (el.c.x - a.x) * n.x + (el.c.y - a.y) * n.y - thickness / 2;
        if (along < 0 || along > long || inside({ x: a.x + u.x * along + n.x * (thickness + 0.05), y: a.y + u.y * along + n.y * (thickness + 0.05) })) return; // a wall between rooms
        const gap = out - el.h / 2;
        if (gap > reach || out < -el.h) return; // too far off, or well inside the house
        if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { gap, n };
      });
    }
    if (!best) return el;
    const { n, gap } = best;
    const angle = Math.round(Math.atan2(-n.x, n.y) * 1e6) / 1e6;
    return { ...el, angle: Object.is(angle, -0) ? 0 : angle, c: { x: el.c.x - n.x * gap, y: el.c.y - n.y * gap } };
  }

  const Porch = { snap, is, ring, plan, GUARD, RISE, RUN };
  if (typeof module !== 'undefined' && module.exports) module.exports = Porch;
  else root.Porch = Porch;
})(this);
