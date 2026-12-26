/* Putting nearly level and nearly upright walls exactly so, so that a right angle is a right angle. Corners stay
   joined, walls that run into the side of another stay against it, and doors and windows go with their wall. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined';
  const G = node ? require('./geometry.js') : root.Geo;
  const M = node ? require('./model.js') : root.Model;

  const LEAN = (3 * Math.PI) / 180; // more than this off level and a wall is meant to run at an angle
  const FAR = 0.25; // no end is moved further than this to square a wall
  const OPENINGS = ['door', 'sliding', 'window', 'opening'];

  /* Returns { elements, walls, items }: the floor squared up, and how many walls and pieces changed. */
  /* With `only`, one room is squared however far off it is (a wall leaning over `lean` is left as a
     diagonal), taking along whatever shares its corners. */
  function floor(elements, { only, lean: most = LEAN, far = FAR } = {}) {
    // every corner once, however many walls meet at it
    const nodes = [], at = (p) => {
      let i = nodes.findIndex((n) => Math.hypot(n.x - p.x, n.y - p.y) < 0.01);
      if (i < 0) i = nodes.push({ x: p.x, y: p.y }) - 1;
      return i;
    };
    const segments = [], uses = new Map();
    for (const el of elements) {
      if (el.type === 'wall') {
        const i = at(el.a), j = at(el.b);
        uses.set(el.id, [i, j]);
        segments.push({ i, j });
      } else if (el.type === 'room') {
        const ids = el.pts.map(at);
        uses.set(el.id, ids);
        ids.forEach((i, k) => { if (!el.pts[k].arc) segments.push({ i, j: ids[(k + 1) % ids.length] }); });
      }
    }
    const before = nodes.map((n) => ({ ...n }));
    const mine = only && new Set(uses.get(only));
    // corners that must share an x (upright walls) or a y (level walls)
    const chains = { x: nodes.map((_, i) => i), y: nodes.map((_, i) => i) };
    const top = (chain, i) => { while (chain[i] !== i) i = chain[i] = chain[chain[i]]; return i; };
    const weight = { x: nodes.map(() => 0), y: nodes.map(() => 0) };
    for (const s of segments) {
      const a = before[s.i], b = before[s.j], dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy);
      if (long < 0.05 || (mine && !(mine.has(s.i) && mine.has(s.j)))) continue;
      for (const [axis, across, along] of [['y', dy, dx], ['x', dx, dy]]) {
        if (Math.abs(Math.atan2(Math.abs(across), Math.abs(along))) >= most || Math.abs(across) >= far) continue;
        s.axis = axis;
        chains[axis][top(chains[axis], s.i)] = top(chains[axis], s.j);
        weight[axis][s.i] += long;
        weight[axis][s.j] += long;
      }
    }
    // the longer walls have more say in where a line of corners settles
    for (const axis of ['x', 'y']) {
      const sum = new Map(), all = new Map();
      before.forEach((n, i) => {
        const key = top(chains[axis], i), w = weight[axis][i];
        if (!w) return;
        sum.set(key, (sum.get(key) || 0) + n[axis] * w);
        all.set(key, (all.get(key) || 0) + w);
      });
      nodes.forEach((n, i) => { const key = top(chains[axis], i); if (all.has(key)) n[axis] = sum.get(key) / all.get(key); });
    }
    // a wall ending against the side of another goes where that side went
    before.forEach((p, i) => {
      let best = null;
      for (const s of segments) {
        if (!s.axis || s.i === i || s.j === i) continue;
        const hit = G.projectOnSegment(p, before[s.i], before[s.j]);
        const long = G.dist(before[s.i], before[s.j]);
        if (hit.distance < 0.16 && G.dist(hit.point, before[s.i]) > 0.02 && G.dist(hit.point, before[s.j]) > 0.02 && long > 0.1
          && (!best || hit.distance < best.distance)) best = { distance: hit.distance, s, point: hit.point };
      }
      if (best) nodes[i][best.s.axis] = p[best.s.axis] + (nodes[best.s.i][best.s.axis] - best.point[best.s.axis]);
    });

    const same = (p, q) => Math.abs(p.x - q.x) < 1e-7 && Math.abs(p.y - q.y) < 1e-7;
    const turned = (s) => {
      const a = G.sub(before[s.j], before[s.i]), b = G.sub(nodes[s.j], nodes[s.i]);
      return Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y)) > 1e-4;
    };
    const walls = new Set(segments.filter(turned).map((s) => [s.i, s.j].sort().join(':'))).size;
    let items = 0;
    const next = elements.map((el) => {
      if (el.type === 'wall') {
        const [i, j] = uses.get(el.id);
        if (same(nodes[i], before[i]) && same(nodes[j], before[j])) return el;
        return { ...el, a: { ...el.a, x: nodes[i].x, y: nodes[i].y }, b: { ...el.b, x: nodes[j].x, y: nodes[j].y } };
      }
      if (el.type === 'room') {
        const ids = uses.get(el.id);
        if (ids.every((i) => same(nodes[i], before[i]))) return el;
        return { ...el, pts: el.pts.map((p, k) => ({ ...p, x: nodes[ids[k]].x, y: nodes[ids[k]].y })) };
      }
      if (OPENINGS.includes(el.type) && el.a && el.b) {
        const mid = G.mid(el.a, el.b);
        let host = null;
        for (const s of segments) {
          const hit = G.projectOnSegment(mid, before[s.i], before[s.j]);
          if (hit.distance < 0.25 && (!host || hit.distance < host.distance)) host = { ...hit, s };
        }
        if (!host) return el;
        const a0 = before[host.s.i], a1 = nodes[host.s.i];
        const u0 = G.unit(G.sub(before[host.s.j], a0)), u1 = G.unit(G.sub(nodes[host.s.j], a1));
        const move = (p) => {
          const along = G.dot(G.sub(p, a0), u0), off = G.cross(u0, G.sub(p, a0));
          return G.add(G.add(a1, G.mul(u1, along)), G.mul({ x: -u1.y, y: u1.x }, off));
        };
        const a = move(el.a), b = move(el.b);
        return same(a, el.a) && same(b, el.b) ? el : { ...el, a, b };
      }
      if (!only && el.c && M.BOXED.includes(el.type) && el.angle) {
        const quarter = Math.PI / 2, square = Math.round(el.angle / quarter) * quarter, off = Math.abs(el.angle - square);
        if (off > 1e-6 && off < LEAN) { items++; return { ...el, angle: square }; }
      }
      return el;
    });
    return { elements: next, walls, items };
  }

  const Square = { floor, LEAN, FAR };
  if (node && module.exports) module.exports = Square;
  else root.Square = Square;
})(this);
