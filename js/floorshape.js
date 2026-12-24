/* The shape of a floor carried over a stair. The most that fits is whatever keeps the headroom; from it come the
   simpler shapes a builder would rather frame: one rectangle, or square-cornered steps. A size or an outline asked
   for is placed inside it, or cut back to it. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const St = need('./stairs.js', 'Stairs');

  const HEADROOM = 1.95, FINE = 0.0254, NEAR = 0.19; // about 2 sq ft: too little to be worth a harder shape
  const area = (p) => Math.abs(p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a.x * b.y - b.x * a.y; }, 0)) / 2;
  const inPoly = (x, y, poly) => poly.reduce((odd, a, i) => {
    const b = poly[(i + 1) % poly.length];
    return (a.y > y) !== (b.y > y) && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !odd : odd;
  }, false);
  const turn = (p, angle) => ({ x: p.x * Math.cos(angle) - p.y * Math.sin(angle), y: p.x * Math.sin(angle) + p.y * Math.cos(angle) });

  /* Grid lines through every corner, filled in no further apart than FINE. */
  function lines(values) {
    const marks = [...new Set(values.map((v) => Math.round(v * 2000) / 2000))].sort((a, b) => a - b), out = [];
    marks.forEach((v, i) => {
      if (!i) { out.push(v); return; }
      const n = Math.max(1, Math.ceil((v - marks[i - 1]) / FINE - 1e-6));
      for (let k = 1; k <= n; k++) out.push(marks[i - 1] + ((v - marks[i - 1]) * k) / n);
    });
    return out;
  }

  /* The cells of a grid, in the stair's own directions, for which every test holds. */
  function raster(polys, holds) {
    const xs = lines(polys.flatMap((p) => p.map((q) => q.x))), ys = lines(polys.flatMap((p) => p.map((q) => q.y)));
    const cells = [];
    for (let j = 0; j + 1 < ys.length; j++) {
      const row = [];
      for (let i = 0; i + 1 < xs.length; i++) {
        const dx = (xs[i + 1] - xs[i]) * 0.35, dy = (ys[j + 1] - ys[j]) * 0.35, mx = (xs[i] + xs[i + 1]) / 2, my = (ys[j] + ys[j + 1]) / 2;
        row.push([[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => holds(mx + a * dx, my + b * dy)));
      }
      cells.push(row);
    }
    return { xs, ys, cells };
  }
  const size = ({ xs, ys, cells }) => cells.reduce((t, row, j) => t + row.reduce((q, on, i) => q + (on ? (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]) : 0), 0), 0);

  /* The biggest rectangle of filled cells. */
  function largest({ xs, ys, cells }) {
    let best = null;
    const top = xs.slice(1).map(() => -1); // the row each column has been filled since
    for (let j = 0; j < cells.length; j++) {
      cells[j].forEach((on, i) => { if (!on) top[i] = -1; else if (top[i] < 0) top[i] = j; });
      const stack = [];
      for (let i = 0; i <= top.length; i++) {
        const h = i < top.length && top[i] >= 0 ? ys[j + 1] - ys[top[i]] : 0;
        let from = i;
        while (stack.length && stack[stack.length - 1].h >= h) {
          const s = stack.pop(), a = s.h * (xs[i] - xs[s.i]);
          if (a > 1e-4 && (!best || a > best.area)) best = { area: a, x0: xs[s.i], x1: xs[i], y0: ys[j + 1] - s.h, y1: ys[j + 1] };
          from = s.i;
        }
        if (h > 0) stack.push({ i: from, h });
      }
    }
    return best && [{ x: best.x0, y: best.y0 }, { x: best.x1, y: best.y0 }, { x: best.x1, y: best.y1 }, { x: best.x0, y: best.y1 }];
  }

  /* The outline round the biggest connected group of filled cells: square corners only. */
  function outline({ xs, ys, cells }) {
    const on = (i, j) => !!(cells[j] && cells[j][i]);
    const next = new Map(), key = (i, j) => `${i},${j}`;
    const edge = (a, b, c, d) => { const k = key(a, b); if (!next.has(k)) next.set(k, []); next.get(k).push([c, d]); };
    cells.forEach((row, j) => row.forEach((filled, i) => {
      if (!filled) return;
      if (!on(i, j - 1)) edge(i, j, i + 1, j);
      if (!on(i + 1, j)) edge(i + 1, j, i + 1, j + 1);
      if (!on(i, j + 1)) edge(i + 1, j + 1, i, j + 1);
      if (!on(i - 1, j)) edge(i, j + 1, i, j);
    }));
    let best = null;
    while (next.size) {
      const start = next.keys().next().value, loop = [];
      let at = start;
      while (next.has(at)) {
        const list = next.get(at), [i, j] = list.pop();
        if (!list.length) next.delete(at);
        loop.push({ x: xs[i], y: ys[j] });
        at = key(i, j);
        if (at === start) break;
      }
      if (loop.length > 3 && (!best || area(loop) > area(best))) best = loop;
    }
    return best && best.filter((p, i) => {
      const a = best[(i + best.length - 1) % best.length], b = best[(i + 1) % best.length];
      return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 1e-7;
    });
  }

  /* An outline in the stair's own directions (about the world's origin) as a floor { c, w, h, angle, shape? }. */
  function element(local, angle) {
    const xs = local.map((p) => p.x), ys = local.map((p) => p.y);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    const c = turn({ x: x0 + w / 2, y: y0 + h / 2 }, angle);
    const out = { c, w, h, angle };
    if (area(local) < w * h - 0.005) out.shape = local.map((p) => [(p.x - x0 - w / 2) / w, (p.y - y0 - h / 2) / h]);
    return out;
  }

  const margin = (el) => (el.stair && el.stair.margin > 0 ? el.stair.margin : 0);

  /* Floor over stair `el`, which climbs `ctx.climb` under a floor `ctx.slab` thick. `spec.mode` is auto, polygon,
     rect, ortho, size ({ w, d, turned }), area ({ area }) or drawn ({ target }: points kept from the stair's
     middle, in its own directions). Returns { rect, area, fits, short, kind } — `rect` null when nothing fits,
     `fits` false when less than was asked for, `short` how much less. */
  function extend(el, ctx, spec = {}) {
    const stair = { ...el, tall: ctx.climb }, limit = ctx.climb - ctx.slab - HEADROOM - margin(el);
    const all = St.cover(stair, limit), mode = spec.mode || 'polygon', angle = el.angle || 0;
    const none = { rect: null, area: 0, most: 0, fits: false, short: spec.area || 0, kind: mode };
    if (!all) return none;
    const most = area(St.floorShape(all));
    const done = (rect, kind, fits = true, short = 0) => ({ rect, area: rect ? area(St.floorShape(rect)) : 0, most, fits, short, kind });
    if (mode === 'polygon') return done(all, 'polygon');
    if (mode === 'area') {
      const want = spec.area;
      if (!(want > 0) || most <= want + 0.02) return done(all, 'polygon', most >= want - 0.02, Math.max(0, want - most));
      let lo = limit - ctx.climb, hi = limit;
      for (let i = 0; i < 30; i++) {
        const t = (lo + hi) / 2, r = St.cover(stair, t);
        if ((r ? area(St.floorShape(r)) : 0) < want) lo = t; else hi = t;
      }
      return done(St.cover(stair, hi), 'area');
    }
    const poly = St.floorShape(all).map((p) => turn(p, -angle));
    const grid = raster([poly], (x, y) => inPoly(x, y, poly));
    const rect = () => { const r = largest(grid); return r ? element(r, angle) : null; };
    const ortho = () => { const o = outline(grid); return o ? element(o, angle) : null; };
    if (mode === 'rect') return done(rect(), 'rect');
    if (mode === 'ortho') return done(ortho() , 'ortho');
    if (mode === 'auto') {
      // the plainest shape that gives up next to nothing
      for (const [kind, make] of [['rect', rect], ['ortho', ortho]]) {
        const r = make();
        if (r && most - area(St.floorShape(r)) < NEAR) return done(r, kind);
      }
      return done(all, 'polygon');
    }
    if (mode === 'size') {
      const w = spec.turned ? spec.d : spec.w, d = spec.turned ? spec.w : spec.d;
      if (!(w > 0 && d > 0)) return none;
      // the place for it nearest the foot of the stair
      const first = St.layout(stair).steps.find((s) => s.k === 1), foot = turn(St.place(el, first.left[0]), -angle);
      let best = null;
      const { xs, ys } = grid;
      const inside = (x, y) => [0, 0.25, 0.5, 0.75, 1].every((a) => [0, 0.25, 0.5, 0.75, 1].every((b) => inPoly(x + Math.min(w - 0.008, Math.max(0.008, a * w)), y + Math.min(d - 0.008, Math.max(0.008, b * d)), poly)));
      for (const x of new Set(xs.flatMap((v) => [v, v - w]))) for (const y of new Set(ys.flatMap((v) => [v, v - d]))) {
        const far = Math.hypot(x + w / 2 - foot.x, y + d / 2 - foot.y);
        if ((!best || far < best.far) && inside(x, y)) best = { x, y, far };
      }
      if (best) return done(element([{ x: best.x, y: best.y }, { x: best.x + w, y: best.y }, { x: best.x + w, y: best.y + d }, { x: best.x, y: best.y + d }], angle), 'size');
      const r = rect(), got = r ? Math.min(w, r.w) * Math.min(d, r.h) : 0;
      return done(r, 'rect', false, Math.max(0.001, w * d - got));
    }
    if (mode === 'drawn') {
      if (!spec.target || spec.target.length < 3) return none;
      const mine = spec.target.map((p) => turn({ x: el.c.x + turn(p, angle).x, y: el.c.y + turn(p, angle).y }, -angle));
      // only what lies over the stair's opening needs building; the rest is floor already
      const lay = St.layout(stair);
      const wells = lay.steps.filter((s) => s.k < lay.risers).map((s) => s.poly.map((p) => turn(St.place(el, p), -angle)));
      const open = (x, y) => wells.some((w) => inPoly(x, y, w));
      const all2 = [mine, poly];
      const asked = raster(all2, (x, y) => inPoly(x, y, mine) && open(x, y));
      const got = raster(all2, (x, y) => inPoly(x, y, mine) && inPoly(x, y, poly));
      const short = Math.max(0, size(asked) - size(got));
      const o = outline(got);
      return done(o ? element(o, angle) : null, 'drawn', short < 0.03, short);
    }
    return none;
  }

  const Shape = { extend, raster, largest, outline, element, size, HEADROOM, NEAR };
  if (typeof module !== 'undefined' && module.exports) module.exports = Shape;
  else root.FloorShape = Shape;
})(this);
