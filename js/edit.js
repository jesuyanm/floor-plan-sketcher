/* Editing what is already drawn: turning, mirroring, reshaping, lasso and snapping to walls. */
(function (root) {
  'use strict';
  const node = typeof require === 'function' && typeof module !== 'undefined';
  const G = node ? require('./geometry.js') : root.Geo;
  const M = node ? require('./model.js') : root.Model;

  const TAU = Math.PI * 2;
  const OPENINGS = ['door', 'sliding', 'opening', 'window'];
  const angleOf = (c, p) => Math.atan2(p.y - c.y, p.x - c.x);
  const onCircle = (c, r, a) => ({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
  const wrap = (a) => ((a % TAU) + TAU) % TAU;

  /* Apply fn to every stored point, keeping extras such as pen pressure. */
  function mapPoints(el, fn) {
    const next = { ...el };
    for (const key of ['a', 'b', 'c', 'p']) if (el[key] && typeof el[key] === 'object') next[key] = fn(el[key]);
    if (el.pts) next.pts = el.pts.map((q) => ({ ...q, ...fn(q) }));
    return next;
  }

  function rotate(el, angle, pivot) {
    const next = mapPoints(el, (p) => G.add(pivot, G.rotate(G.sub(p, pivot), angle)));
    if (Number.isFinite(el.angle)) next.angle = el.angle + angle;
    if (el.type === 'curve') next.start = el.start + angle;
    return next;
  }

  /* axis 'x' swaps left and right, 'y' swaps top and bottom. */
  function mirror(el, axis, pivot) {
    const next = mapPoints(el, (p) => (axis === 'x' ? { x: 2 * pivot.x - p.x, y: p.y } : { x: p.x, y: 2 * pivot.y - p.y }));
    if (Number.isFinite(el.angle)) {
      next.angle = axis === 'x' ? -el.angle : Math.PI - el.angle;
      next.flip = !el.flip;
    }
    if (el.type === 'curve') {
      next.start = axis === 'x' ? Math.PI - el.start : -el.start;
      next.sweep = -el.sweep;
    }
    if (OPENINGS.includes(el.type)) next.side = -(el.side || 1);
    return next;
  }

  const bounds = (elements) => G.bbox(elements.flatMap(M.outline));

  /* The arc that starts at a, passes through m and ends at b. */
  function arcThrough(a, m, b) {
    const d = 2 * (a.x * (m.y - b.y) + m.x * (b.y - a.y) + b.x * (a.y - m.y));
    if (Math.abs(d) < 1e-6) return null;
    const sq = (p) => p.x * p.x + p.y * p.y;
    const c = {
      x: (sq(a) * (m.y - b.y) + sq(m) * (b.y - a.y) + sq(b) * (a.y - m.y)) / d,
      y: (sq(a) * (b.x - m.x) + sq(m) * (a.x - b.x) + sq(b) * (m.x - a.x)) / d,
    };
    const r = G.dist(c, a);
    if (r > 200) return null; // as good as straight
    const start = angleOf(c, a);
    const toM = wrap(angleOf(c, m) - start), toB = wrap(angleOf(c, b) - start);
    return { c, r, start, sweep: toM < toB ? toB : toB - TAU };
  }

  function bend(wall, degrees = 60) {
    const d = G.sub(wall.b, wall.a), length = G.len(d), u = G.unit(d);
    const sag = (length / 2) * Math.tan((degrees * Math.PI) / 180 / 4);
    const m = G.add(G.mid(wall.a, wall.b), G.mul({ x: u.y, y: -u.x }, sag));
    const arc = arcThrough(wall.a, m, wall.b);
    return arc && { id: wall.id, layer: wall.layer, label: wall.label, type: 'curve', ...arc };
  }

  /* Change how far round a curved wall goes, keeping where it starts. */
  const setSweep = (curve, degrees) => ({
    ...curve, sweep: Math.sign(curve.sweep || 1) * Math.min(350, Math.max(5, degrees)) * (Math.PI / 180),
  });

  /* Grab points. 'point' moves a corner, 'add' pulls a new corner out of a wall. */
  function handles(el) {
    const out = [];
    if (el.type === 'room') {
      el.pts.forEach((p, i) => {
        out.push({ id: el.id, kind: 'point', index: i, p });
        out.push({ id: el.id, kind: 'add', index: i, p: G.mid(p, el.pts[(i + 1) % el.pts.length]) });
      });
    } else if (el.type === 'curve') {
      out.push({ id: el.id, kind: 'point', index: 0, p: onCircle(el.c, el.r, el.start) });
      out.push({ id: el.id, kind: 'point', index: 1, p: onCircle(el.c, el.r, el.start + el.sweep) });
      out.push({ id: el.id, kind: 'bulge', index: 0, p: onCircle(el.c, el.r, el.start + el.sweep / 2) });
    } else if (M.LINEAR.includes(el.type)) {
      out.push({ id: el.id, kind: 'point', index: 0, p: el.a });
      out.push({ id: el.id, kind: 'point', index: 1, p: el.b });
      if (el.type === 'wall') out.push({ id: el.id, kind: 'add', index: 0, p: G.mid(el.a, el.b) });
    }
    return out;
  }

  const near = (p, q) => G.dist(p, q) < 0.02;

  /* The elements after dragging one handle to p. Works from the elements as they
     were when the drag began. `newId` names the second half of a split wall. */
  function dragHandle(elements, handle, p, newId) {
    const el = elements.find((e) => e.id === handle.id);
    if (!el) return elements;
    const swap = (next) => elements.map((e) => (e === el ? next : e));

    if (el.type === 'room') {
      const pts = el.pts.slice();
      // a corner keeps the thickness of the wall that starts there; a new one copies the wall it split
      const keep = (from) => (from.t ? { ...p, t: from.t } : p);
      if (handle.kind === 'add') pts.splice(handle.index + 1, 0, keep(pts[handle.index]));
      else pts[handle.index] = keep(pts[handle.index]);
      return swap({ ...el, pts });
    }
    if (el.type === 'curve') {
      const [a, b, m] = handles(el).map((h) => h.p);
      const arc = handle.kind === 'bulge' ? arcThrough(a, p, b)
        : arcThrough(handle.index ? a : p, m, handle.index ? p : b);
      return arc ? swap({ ...el, ...arc }) : elements;
    }
    if (handle.kind === 'add') {
      return elements.flatMap((e) => (e === el ? [{ ...el, b: p }, { ...el, id: newId, label: '', a: p, b: el.b }] : [e]));
    }
    const from = handle.index ? el.b : el.a;
    if (el.type !== 'wall') return swap({ ...el, [handle.index ? 'b' : 'a']: p });
    // walls that meet at this corner stay joined
    return elements.map((e) => {
      if (e.type !== 'wall' || e.layer !== el.layer) return e;
      const a = near(e.a, from) ? p : e.a, b = near(e.b, from) ? p : e.b;
      return a === e.a && b === e.b ? e : { ...e, a, b };
    });
  }

  function removePoint(room, index) {
    if (room.pts.length <= 3) return null;
    return { ...room, pts: room.pts.filter((_, i) => i !== index) };
  }

  const same = (p, q) => G.dist(p, q) < 0.05;

  /* The wall under p: an edge of a room, or a wall that others join. */
  function edgeAt(elements, el, p, reach) {
    if (el.type === 'room') {
      let best = null;
      el.pts.forEach((a, index) => {
        const d = G.projectOnSegment(p, a, el.pts[(index + 1) % el.pts.length]).distance - Math.max(0, (a.t || 0) - 0.15) / 2;
        if (d <= reach && (!best || d < best.d)) best = { id: el.id, index, d };
      });
      return best && { id: best.id, index: best.index };
    }
    if (el.type !== 'wall') return null;
    const joined = elements.some((e) => e !== el && e.layer === el.layer
      && (e.type === 'wall' ? [e.a, e.b] : e.type === 'room' ? e.pts : []).some((q) => same(q, el.a) || same(q, el.b)));
    return joined ? { id: el.id, index: 0 } : null;
  }

  /* Where the line through p along u meets the line through q along v. */
  function meet(p, u, q, v) {
    const turn = G.cross(u, v);
    if (Math.abs(turn) < 0.2) return null; // nearly parallel
    return G.add(p, G.mul(u, G.cross(G.sub(q, p), v) / turn));
  }

  /* Slide one whole wall in or out. The walls either side stretch or shrink to
     stay joined, and doors and windows in it go with it. */
  function pushEdge(elements, edge, by, step = 0.05) {
    // the wall lands on the grid rather than moving by whole grid steps
    const el = elements.find((e) => e.id === edge.id);
    if (!el) return elements;
    const [a, b] = el.type === 'room' ? [el.pts[edge.index], el.pts[(edge.index + 1) % el.pts.length]] : [el.a, el.b];
    const u = G.unit(G.sub(b, a)), n = { x: -u.y, y: u.x };
    const flat = Math.abs(u.x) < 1e-6 || Math.abs(u.y) < 1e-6;
    const here = flat ? G.dot(a, n) : 0;
    const shift = G.mul(n, G.roundTo(here + G.dot(by, n), step) - here);
    const moved = (end, other) => {
      let side = null; // the direction of the wall that leaves this corner
      if (el.type === 'room') {
        const i = el.pts.findIndex((q) => q === end);
        const next = el.pts[(i + 1) % el.pts.length], before = el.pts[(i + el.pts.length - 1) % el.pts.length];
        side = next === other ? before : next;
      } else {
        for (const e of elements) {
          if (e === el || e.type !== 'wall' || e.layer !== el.layer) continue;
          const q = same(e.a, end) ? e.b : same(e.b, end) ? e.a : null;
          if (q && Math.abs(G.cross(u, G.unit(G.sub(q, end)))) > 0.2) { side = q; break; }
        }
      }
      const to = G.add(end, shift);
      return (side && meet(to, u, end, G.unit(G.sub(side, end)))) || to;
    };
    const na = moved(a, b), nb = moved(b, a);
    const follow = (q) => (same(q, a) ? { ...q, ...na } : same(q, b) ? { ...q, ...nb } : q);
    return elements.map((e) => {
      if (e.layer !== el.layer) return e;
      if (e.type === 'room') {
        const pts = e.pts.map(follow);
        return pts.some((q, i) => q !== e.pts[i]) ? { ...e, pts } : e;
      }
      if (e.type === 'wall') {
        const p = follow(e.a), q = follow(e.b);
        return p === e.a && q === e.b ? e : { ...e, a: p, b: q };
      }
      if (OPENINGS.includes(e.type) && [e.a, e.b].every((q) => G.projectOnSegment(q, a, b).distance < 0.08)) {
        return { ...e, a: G.add(e.a, shift), b: G.add(e.b, shift) };
      }
      return e;
    });
  }

  const cornersOf = (e) => (e.type === 'room' ? e.pts : e.type === 'wall' ? [e.a, e.b] : []);

  /* Overall width and depth of a room, or of walls taken together, measured
     along the way it is turned. */
  function sizeOf(shapes) {
    const rect = G.minAreaRect(shapes.flatMap(cornersOf));
    return { w: rect.w, h: rect.h, angle: rect.angle };
  }

  /* Give a room (or a set of walls) a typed width or depth. The left and top
     sides stay put; doors and windows keep their own width and stay on the wall. */
  function resizeShape(elements, ids, size) {
    const shapes = elements.filter((e) => ids.includes(e.id) && cornersOf(e).length);
    if (!shapes.length) return elements;
    const { w, h, angle } = sizeOf(shapes);
    const box = G.bbox(shapes.flatMap(cornersOf).map((p) => G.rotate(p, -angle)));
    const sx = size.w && w > 0.01 ? size.w / w : 1, sy = size.h && h > 0.01 ? size.h / h : 1;
    const stretch = (p) => {
      const q = G.rotate(p, -angle);
      return G.rotate({ x: box.minX + (q.x - box.minX) * sx, y: box.minY + (q.y - box.minY) * sy }, angle);
    };
    const edges = shapes.flatMap((e) => (e.type === 'wall' ? [[e.a, e.b]] : e.pts.map((p, i) => [p, e.pts[(i + 1) % e.pts.length]])));
    return elements.map((e) => {
      if (shapes.includes(e)) return mapPoints(e, stretch);
      if (!OPENINGS.includes(e.type) || e.layer !== shapes[0].layer) return e;
      if (!edges.some(([a, b]) => [e.a, e.b].every((q) => G.projectOnSegment(q, a, b).distance < 0.08))) return e;
      const middle = G.mid(e.a, e.b), half = G.mul(G.sub(e.b, e.a), 0.5), to = stretch(middle);
      return { ...e, a: G.sub(to, half), b: G.add(to, half) };
    });
  }

  /* Doors and windows slide along whichever wall they are brought close to. */
  function snapToWall(el, elements, reach = 0.4) {
    if (!OPENINGS.includes(el.type)) return el;
    const middle = G.mid(el.a, el.b), width = G.dist(el.a, el.b);
    let best = null;
    for (const wall of M.wallSegments(elements)) {
      const hit = G.projectOnSegment(middle, wall.a, wall.b);
      if (hit.distance <= reach && (!best || hit.distance < best.distance)) best = { ...hit, wall };
    }
    if (!best) return el;
    const span = G.dist(best.wall.a, best.wall.b);
    let u = G.unit(G.sub(best.wall.b, best.wall.a));
    if (G.dot(u, G.sub(el.b, el.a)) < 0) u = G.mul(u, -1); // keep the hinge on the same end
    const along = G.dist(best.wall.a, G.projectOnSegment(middle, best.wall.a, best.wall.b).point);
    const at = span <= width ? span / 2 : Math.min(span - width / 2, Math.max(width / 2, along));
    const c = G.add(best.wall.a, G.mul(G.unit(G.sub(best.wall.b, best.wall.a)), at));
    return { ...el, a: G.sub(c, G.mul(u, width / 2)), b: G.add(c, G.mul(u, width / 2)) };
  }

  /* Everything lying wholly inside a hand-drawn loop. */
  function lasso(elements, loop) {
    if (loop.length < 3) return [];
    return elements.filter((el) => {
      let pts = M.outline(el);
      if (M.LINEAR.includes(el.type)) pts = [el.a, G.mid(el.a, el.b), el.b];
      return pts.every((p) => G.pointInPolygon(p, loop));
    });
  }

  const Edit = { rotate, mirror, bounds, arcThrough, bend, setSweep, handles, dragHandle, removePoint, snapToWall, lasso, edgeAt, pushEdge, sizeOf, resizeShape };

  if (node && module.exports) module.exports = Edit;
  else root.Edit = Edit;
})(this);
