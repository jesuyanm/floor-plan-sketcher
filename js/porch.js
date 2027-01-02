/* A porch or balcony: a platform at floor level, outside the house. This works out what it is made of (the platform,
   the posts under it, the steps down to the ground and the guards round it); the 3D view draws the result. Plan
   coordinates and heights in metres. A piece's front (+y in its own frame) is where its steps come down. */
(function (root) {
  'use strict';

  /* NBC 2023 Alberta Edition 9.8.8.1. and the sentences on the height of guards that follow it: a guard where the
     drop is more than 600 mm; 900 mm high serving one dwelling up to 1.8 m above the ground, 1070 mm above that. */
  const GUARD = { drop: 0.6, low: 0.9, high: 1.07, until: 1.8 };
  const RISE = 0.19, RUN = 0.28, DECK = 0.2, POST = 0.12, STAIR = 1.2;

  const is = (el) => !!el && el.type === 'furniture' && (el.style === 'porch' || el.style === 'balcony') && !!el.c && el.w > 0 && el.h > 0;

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

  const Porch = { is, ring, plan, GUARD, RISE, RUN };
  if (typeof module !== 'undefined' && module.exports) module.exports = Porch;
  else root.Porch = Porch;
})(this);
