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
      if (handle.kind === 'add') pts.splice(handle.index + 1, 0, p);
      else pts[handle.index] = p;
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

  const Edit = { rotate, mirror, bounds, arcThrough, bend, setSweep, handles, dragHandle, removePoint, snapToWall, lasso };

  if (node && module.exports) module.exports = Edit;
  else root.Edit = Edit;
})(this);
