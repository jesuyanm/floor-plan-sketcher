/* Wall thickness: where the two faces of each wall lie, inside and outside sizes,
   and what a measurement can catch hold of. A drawn wall line is its middle. */
(function (root) {
  'use strict';
  const node = typeof require === 'function' && typeof module !== 'undefined';
  const G = node ? require('./geometry.js') : root.Geo;
  const M = node ? require('./model.js') : root.Model;

  const DEFAULT = 0.15;
  const at = (t, fallback) => (t > 0 ? t : fallback || DEFAULT);

  /* Where the line through p along u meets the line through q along v. */
  function meet(p, u, q, v) {
    const turn = G.cross(u, v);
    if (Math.abs(turn) < 0.05) return null;
    return G.add(p, G.mul(u, G.cross(G.sub(q, p), v) / turn));
  }

  /* The inner and outer face of every wall of a room. Entry i of `inner` and
     `outer` is the [start, end] of the face belonging to the wall from corner i. */
  function faces(pts, fallback) {
    const n = pts.length;
    const turns = pts.reduce((sum, p, i) => sum + G.cross(p, pts[(i + 1) % n]), 0) < 0 ? -1 : 1;
    const walls = pts.map((p, i) => {
      const u = G.unit(G.sub(pts[(i + 1) % n], p));
      return { u, inward: { x: -u.y * turns, y: u.x * turns }, t: p.build === 'open' ? 0.001 : at(p.t, fallback) }; // an erased side has no body
    });
    const side = (sign) => {
      const out = walls.map(() => [null, null]);
      pts.forEach((p, i) => {
        const before = (i + n - 1) % n, a = walls[before], b = walls[i];
        const onA = G.add(p, G.mul(a.inward, (sign * a.t) / 2));
        const onB = G.add(p, G.mul(b.inward, (sign * b.t) / 2));
        const joint = meet(onA, a.u, onB, b.u);
        const sharp = joint && G.dist(joint, p) <= 4 * Math.max(a.t, b.t);
        out[before][1] = sharp ? joint : onA;
        out[i][0] = sharp ? joint : onB;
      });
      return out;
    };
    return { inner: side(1), outer: side(-1), walls };
  }

  const ring = (segments) => segments.flat();

  /* Overall width and depth of a room three ways, all measured the way it is turned. */
  function roomSizes(pts, fallback, corners = pts) {
    const { angle } = G.minAreaRect(corners);
    const f = faces(pts, fallback);
    const size = (points) => {
      const box = G.bbox(points.map((p) => G.rotate(p, -angle)));
      return { w: box.w, h: box.h };
    };
    return { centre: size(pts), inside: size(ring(f.inner)), outside: size(ring(f.outer)) };
  }

  const insideArea = (pts, fallback) => G.polygonArea(ring(faces(pts, fallback).inner));

  /* How thick the wall is where a door or window sits. */
  function thicknessAt(elements, p, fallback) {
    let found = 0;
    for (const wall of M.wallSegments(elements)) {
      if (G.projectOnSegment(p, wall.a, wall.b).distance < 0.1) found = Math.max(found, at(wall.t, fallback));
    }
    return found || at(0, fallback);
  }

  const lies = (p, a, b) => G.projectOnSegment(p, a, b).distance < 0.05;
  const along = (a, b, c, d) => (lies(a, c, d) && lies(b, c, d)) || (lies(c, a, b) && lies(d, a, b));

  /* Give walls a thickness (0 goes back to the project's own). `edge` limits a
     room to one wall; a wall shared with a neighbour changes there too. */
  function setThickness(elements, ids, thickness, edge) {
    return setOnWalls(elements, ids, edge, 't', 'thick', thickness > 0 ? thickness : null);
  }

  /* What walls are made as: glass, half height, slats and so on ('' is an ordinary solid wall). */
  function setBuild(elements, ids, build, edge) {
    return setOnWalls(elements, ids, edge, 'build', 'build', build || null);
  }

  /* How high walls stand; 0 goes back to the ceiling (or a half wall's usual height). */
  function setHigh(elements, ids, high, edge) {
    return setOnWalls(elements, ids, edge, 'high', 'high', high > 0 ? high : null);
  }

  function setOnWalls(elements, ids, edge, pointKey, wallKey, value) {
    const chosen = edge ? elements.find((e) => e.id === edge.id) : null;
    let line = null;
    if (chosen && chosen.type === 'room') line = [chosen.pts[edge.index], chosen.pts[(edge.index + 1) % chosen.pts.length]];
    if (chosen && chosen.type === 'wall') line = [chosen.a, chosen.b];
    const given = (from, key) => {
      const { [key]: old, ...rest } = from;
      return value === null ? rest : { ...rest, [key]: value };
    };
    const point = (p) => given(p, pointKey);
    const whole = (el) => given(el, wallKey);
    return elements.map((el) => {
      if (line) {
        if (el.layer !== chosen.layer) return el;
        if (el.type === 'wall') return along(el.a, el.b, ...line) ? whole(el) : el;
        if (el.type !== 'room') return el;
        let touched = false;
        const pts = el.pts.map((p, i) => {
          if (!along(p, el.pts[(i + 1) % el.pts.length], ...line)) return p;
          touched = true;
          return point(p);
        });
        return touched ? { ...el, pts } : el;
      }
      if (!ids.includes(el.id)) return el;
      if (el.type === 'room') return { ...el, pts: el.pts.map(point) };
      return el.type === 'wall' || el.type === 'curve' ? whole(el) : el;
    });
  }

  /* Corners and faces a measurement can start or finish on. */
  function targets(elements, fallback) {
    const corners = [], lines = [];
    const shape = (points) => {
      corners.push(...points);
      points.forEach((p, i) => lines.push([p, points[(i + 1) % points.length]]));
    };
    for (const el of elements) {
      if (el.type === 'room') {
        const f = faces(M.ring(el), fallback);
        shape(ring(f.inner)); shape(ring(f.outer));
        corners.push(...el.pts);
      } else if (el.type === 'wall') {
        const u = G.unit(G.sub(el.b, el.a)), half = G.mul({ x: -u.y, y: u.x }, at(el.thick, fallback) / 2);
        shape([G.add(el.a, half), G.add(el.b, half), G.sub(el.b, half), G.sub(el.a, half)]);
        corners.push(el.a, el.b);
      } else if (el.type === 'sketch' && el.imported) {
        corners.push(...el.pts);
        for (let i = 1; i < el.pts.length; i++) lines.push([el.pts[i - 1], el.pts[i]]);
      } else if (M.BOXED.includes(el.type)) {
        shape(M.outline(el));
      } else if (['door', 'sliding', 'opening', 'window'].includes(el.type)) {
        corners.push(el.a, el.b);
      }
    }
    return { corners, lines };
  }

  /* The nearest corner within reach, else the nearest face, else p to the nearest `step`.
     With `from`, a measurement that is nearly level or upright is made exactly so. */
  function snapMeasure(found, p, reach, step, from) {
    let best = null;
    const consider = (q, d) => { if (d <= reach && (!best || d < best.d)) best = { q, d }; };
    for (const q of found.corners) consider(q, G.dist(p, q));
    if (!best) { // a face only when no corner is in reach
      for (const [a, b] of found.lines) {
        const hit = G.projectOnSegment(p, a, b);
        consider(hit.point, hit.distance);
      }
    }
    const out = best ? { x: best.q.x, y: best.q.y } : G.snapPoint(p, step);
    if (from) {
      const dx = Math.abs(out.x - from.x), dy = Math.abs(out.y - from.y);
      const lean = Math.tan((4 * Math.PI) / 180);
      if (dy <= dx * lean) out.y = from.y;
      else if (dx <= dy * lean) out.x = from.x;
    }
    return out;
  }

  /* The length of one straight wall of a room along its inside face, outside face or middle. */
  function wallLength(room, index, side, fallback) {
    const pts = room.pts, n = pts.length;
    if (side === 'centre') return G.dist(pts[index], pts[(index + 1) % n]);
    const f = faces(pts, fallback), [a, b] = (side === 'inside' ? f.inner : f.outer)[index];
    return G.dist(a, b);
  }

  /* The room with one straight wall made `target` long on the chosen face. The wall's far end
     moves along the wall; when both corners there are square, so does the next corner, which
     keeps a rectangle a rectangle. Null when it cannot be done. */
  function setWallLength(room, index, side, target, fallback) {
    const n = room.pts.length;
    if (!(target > 0.005) || index >= n || room.pts.some((p) => Number.isFinite(p.arc) && Math.abs(p.arc) >= 1)) return null;
    let pts = room.pts.map((p) => ({ ...p }));
    for (let pass = 0; pass < 3; pass++) {
      const now = wallLength({ pts }, index, side, fallback);
      const delta = target - now;
      if (Math.abs(delta) < 1e-6) break;
      const j = (index + 1) % n, k = (index + 2) % n;
      const u = G.unit(G.sub(pts[j], pts[index]));
      if (!(G.dist(pts[j], pts[index]) > 1e-9)) return null;
      const v = G.unit(G.sub(pts[k], pts[j]));
      const moved = new Set([j]);
      if (n >= 4) {
        const w = G.unit(G.sub(pts[(index + 3) % n], pts[k]));
        if (Math.abs(G.dot(u, v)) < 0.02 && Math.abs(G.dot(v, w)) < 0.02) moved.add(k);
      }
      pts = pts.map((p, i) => (moved.has(i) ? { ...p, x: p.x + u.x * delta, y: p.y + u.y * delta } : p));
    }
    return Math.abs(wallLength({ pts }, index, side, fallback) - target) < 1e-4 ? pts : null;
  }

  /* ---------- a single wall standing between other walls ---------- */

  /* The thickness of the wall that this end of a free wall runs into, or null when the end is free.
     Another wall counts when the end lies on its middle line, or on its end, whichever wall was made first. */
  function adjoining(el, elements, p, fallback) {
    let best = null;
    for (const e of elements) {
      if (e === el || e.id === el.id || e.layer !== el.layer) continue;
      let lines = [], t = 0;
      if (e.type === 'wall') { lines = [[e.a, e.b]]; t = at(e.thick, fallback); }
      else if (e.type === 'room') {
        e.pts.forEach((q, i) => { const line = M.wallLine(e, i); for (let k = 1; k < line.length; k++) lines.push([line[k - 1], line[k], at(q.t, fallback)]); });
      } else continue;
      for (const [a, b, own] of lines) {
        const thick = own || t;
        if (G.projectOnSegment(p, a, b).distance <= thick / 2 + 0.03) best = Math.max(best || 0, thick);
      }
    }
    return best;
  }

  /* Centre, inside and outside length of a free wall. Inside is between the faces of the walls it
     meets; outside reaches their far faces. A free end counts its own square tip on the outside. */
  function freeLengths(el, elements, fallback) {
    const centre = G.dist(el.a, el.b), own = at(el.thick, fallback);
    let inside = centre, outside = centre;
    for (const end of [el.a, el.b]) {
      const t = adjoining(el, elements, end, fallback);
      if (t) { inside -= t / 2; outside += t / 2; } else outside += own / 2;
    }
    return { centre, inside: Math.max(0, inside), outside };
  }

  /* ---------- free walls meeting one another ---------- */

  /* Every straight run that a free wall can join: other free walls and the sides of rooms. */
  function runs(el, elements, fallback) {
    const out = [];
    for (const e of elements) {
      if (e === el || e.id === el.id || e.layer !== el.layer) continue;
      if (e.type === 'wall') out.push({ a: e.a, b: e.b, t: at(e.thick, fallback) });
      else if (e.type === 'room' && !e.zone) e.pts.forEach((q, i) => {
        if (q.build === 'open') return;
        const line = M.wallLine(e, i);
        for (let k = 1; k < line.length; k++) out.push({ a: line[k - 1], b: line[k], t: at(q.t, fallback) });
      });
    }
    return out;
  }

  /* The two faces of a free wall, shaped where it meets others: two walls turning a corner are mitred so both
     faces come to a point, a wall ending among several reaches across them, and a free end is squared off half
     the thickness past its end, as the plan draws it. Each face is [at a, at b]; the first is on the +normal side. */
  function freeFaces(el, elements, fallback) {
    const t = at(el.thick, fallback), u = G.unit(G.sub(el.b, el.a)), n = { x: -u.y, y: u.x };
    const others = runs(el, elements, fallback);
    const end = (p, away) => { // `away` points from the far end of this wall past p
      const square = (reach) => [1, -1].map((s) => G.add(G.add(p, G.mul(n, (s * t) / 2)), G.mul(away, reach)));
      const tol = (o) => Math.max(t, o.t) / 2 + 0.03;
      const joined = others.flatMap((o) => {
        const first = G.dist(p, o.a) <= tol(o), last = G.dist(p, o.b) <= tol(o);
        return first || last ? [{ t: o.t, q: first ? o.a : o.b, v: G.unit(G.sub(first ? o.b : o.a, first ? o.a : o.b)) }] : [];
      });
      const turning = joined.filter((o) => Math.abs(G.cross(away, o.v)) > 0.25);
      if (joined.length === 1 && turning.length === 1) {
        const o = turning[0], back = G.mul(away, -1), on = { x: -o.v.y, y: o.v.x };
        // the face of each wall that looks into the angle between them, and the one that looks out of it
        const mine = G.dot(n, o.v) >= 0 ? 1 : -1, theirs = G.dot(on, back) >= 0 ? 1 : -1;
        const points = [1, -1].map((s) => meet(G.add(p, G.mul(n, (s * t) / 2)), u, G.add(o.q, G.mul(on, (s * mine * theirs * o.t) / 2)), o.v));
        if (points.every((q) => q && G.dist(q, p) <= 4 * Math.max(t, o.t))) return points;
      }
      if (joined.length) return square(turning.length ? Math.max(...turning.map((o) => o.t)) / 2 : 0);
      const inside = others.some((o) => G.projectOnSegment(p, o.a, o.b).distance <= o.t / 2 + 0.03);
      return square(inside ? 0 : t / 2);
    };
    const start = end(el.a, G.mul(u, -1)), finish = end(el.b, u);
    return [[start[0], finish[0]], [start[1], finish[1]]];
  }

  /* ---------- clear lengths: each face of a wall, cut where other walls stand against it ---------- */

  /* Every wall as the four-cornered body the plan draws. */
  function bodies(elements, fallback) {
    const out = [];
    for (const e of elements) {
      if (e.type === 'wall') {
        const [one, two] = freeFaces(e, elements, fallback);
        out.push({ id: e.id, layer: e.layer, pts: [one[0], one[1], two[1], two[0]] });
      } else if (e.type === 'room' && !e.zone) {
        const f = faces(M.ring(e), fallback);
        f.inner.forEach(([a, b], i) => out.push({ id: e.id, layer: e.layer, pts: [a, b, f.outer[i][1], f.outer[i][0]] }));
      }
    }
    return out;
  }

  /* The stretch of a to b (as fractions) that lies inside a convex shape, or null. */
  function covered(a, b, pts) {
    const d = G.sub(b, a);
    const turn = pts.reduce((sum, p, i) => sum + G.cross(p, pts[(i + 1) % pts.length]), 0) < 0 ? -1 : 1;
    let from = 0, to = 1;
    for (let i = 0; i < pts.length; i++) {
      const edge = G.sub(pts[(i + 1) % pts.length], pts[i]);
      const here = turn * G.cross(edge, G.sub(a, pts[i])), rate = turn * G.cross(edge, d);
      if (Math.abs(rate) < 1e-12) { if (here < 0) return null; continue; }
      const t = -here / rate;
      if (rate > 0) from = Math.max(from, t); else to = Math.min(to, t);
      if (from >= to) return null;
    }
    return [from, to];
  }

  /* The open stretches of a face from a to b. `out` points away from its wall. */
  function clearSpans(a, b, out, blockers) {
    // looked at a hair off the face, so a wall that only shares a corner or carries straight on does not count
    const nudge = G.mul(out, 0.002), p = G.add(a, nudge), q = G.add(b, nudge);
    const cuts = blockers.map((body) => covered(p, q, body.pts)).filter(Boolean).sort((x, y) => x[0] - y[0]);
    const spans = [], long = G.dist(a, b), point = (t) => G.add(a, G.mul(G.sub(b, a), t));
    let done = 0;
    for (const [from, to] of [...cuts, [1, 1]]) {
      if ((from - done) * long > 0.02) spans.push([point(done), point(from)]);
      done = Math.max(done, to);
    }
    return spans;
  }

  /* The clear stretches along both faces of a free wall, or null for a wall that nothing touches. */
  function freeSpans(el, elements, fallback, all = bodies(elements, fallback)) {
    const u = G.unit(G.sub(el.b, el.a)), n = { x: -u.y, y: u.x };
    const others = all.filter((body) => body.id !== el.id && body.layer === el.layer);
    let touched = !!(adjoining(el, elements, el.a, fallback) || adjoining(el, elements, el.b, fallback));
    const spans = freeFaces(el, elements, fallback).flatMap(([a, b], side) => {
      const out = side ? G.mul(n, -1) : n, found = clearSpans(a, b, out, others);
      if (found.length !== 1 || Math.abs(G.dist(...found[0]) - G.dist(a, b)) > 1e-6) touched = true;
      return found.map(([from, to]) => ({ a: from, b: to, out }));
    });
    return touched ? spans : null;
  }

  /* Whether a spot is indoors: in a room, or with walls on every side of it. */
  function indoors(p, rooms, all) {
    if (rooms.some((room) => G.pointInPolygon(p, M.outline(room)))) return true;
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4 + 0.01;
      const far = { x: p.x + Math.cos(angle) * 200, y: p.y + Math.sin(angle) * 200 };
      if (!all.some((body) => covered(p, far, body.pts))) return false;
    }
    return true;
  }

  /* ---------- taking a wall away ----------
     Two rooms side by side each have the wall between them, and walls can lie on top of one another. Erasing a
     stretch of wall takes it out of all of them at once: a room keeps its floor and size and that side is left
     open, and a separate wall is cut back to what is outside the stretch. Nothing new is ever added. */
  const bare = ({ x, y }) => ({ x, y });
  /* The part of c-d that lies along a-b, as distances from c, or null. */
  function shared(a, b, c, d, reach) {
    const u = G.unit(G.sub(b, a)), v = G.sub(d, c), long = G.len(v), far = G.dist(a, b);
    if (long < 0.05 || far < 0.05 || Math.abs(G.cross(u, G.unit(v))) > 0.03) return null;
    if ([c, d].some((p) => Math.abs(G.cross(u, G.sub(p, a))) > reach)) return null;
    const s = G.dot(G.sub(c, a), u), e = G.dot(G.sub(d, a), u), lo = Math.max(0, Math.min(s, e)), hi = Math.min(far, Math.max(s, e));
    if (hi - lo < 0.1) return null;
    const from = e > s ? lo - s : s - hi, to = e > s ? hi - s : s - lo;
    return { from: from < 0.08 ? 0 : from, to: to > long - 0.08 ? long : to, long };
  }
  const reachOf = (one, two, fallback) => Math.min(0.16, Math.max(0.06, (at(one, fallback) + at(two, fallback)) / 2));

  /* `line` is [a, b]; `thick` its thickness. Returns the elements without that wall. */
  function removeWall(elements, line, layer, thick, fallback) {
    const [a, b] = line;
    const next = elements.flatMap((el) => {
      if (el.layer !== layer) return [el];
      if (el.type === 'wall') {
        const hit = shared(a, b, el.a, el.b, reachOf(thick, el.thick, fallback));
        if (!hit) return [el];
        const on = (d) => G.add(el.a, G.mul(G.unit(G.sub(el.b, el.a)), d));
        return [[0, hit.from], [hit.to, hit.long]].filter(([p, q]) => q - p > 0.1)
          .map(([p, q], i) => ({ ...el, ...(i ? { id: `${el.id}-b` } : {}), a: bare(on(p)), b: bare(on(q)) }));
      }
      if (el.type !== 'room' || el.zone) return [el];
      let touched = false;
      const pts = el.pts.flatMap((p, i) => {
        const q = el.pts[(i + 1) % el.pts.length];
        if (p.build === 'open') return [p];
        if (p.arc) { // a curved side goes only when it is the very one
          const same = (G.dist(p, a) < 0.05 && G.dist(q, b) < 0.05) || (G.dist(p, b) < 0.05 && G.dist(q, a) < 0.05);
          touched = touched || same;
          return [same ? { ...p, build: 'open' } : p];
        }
        const hit = shared(a, b, p, q, reachOf(thick, p.t, fallback));
        if (!hit) return [p];
        touched = true;
        const on = (d) => ({ ...p, ...G.add(p, G.mul(G.unit(G.sub(q, p)), d)) });
        const out = hit.from > 0 ? [p] : [];
        out.push({ ...on(hit.from), build: 'open' });
        if (hit.to < hit.long) out.push(on(hit.to));
        return out;
      });
      return touched ? [{ ...el, pts }] : [el];
    });
    // doors and windows that were in it go too
    return next.filter((e) => !(['door', 'sliding', 'opening', 'window'].includes(e.type) && e.layer === layer
      && shared(a, b, e.a, e.b, reachOf(thick, undefined, fallback) + 0.05)));
  }

  /* A room has gone: separate walls lying wholly along its sides, with no other room there, go with it. */
  function withoutRoomWalls(elements, room, fallback) {
    if (room.zone) return elements;
    const along = (wall, pts) => pts.some((p, i) => {
      const hit = p.build !== 'open' && shared(p, pts[(i + 1) % pts.length], wall.a, wall.b, reachOf(p.t, wall.thick, fallback));
      return hit && hit.from === 0 && hit.to === hit.long;
    });
    const others = elements.filter((e) => e.type === 'room' && !e.zone && e.id !== room.id && e.layer === room.layer);
    return elements.filter((e) => !(e.type === 'wall' && e.layer === room.layer && along(e, room.pts) && !others.some((r) => along(e, r.pts))));
  }

  const Walls = { removeWall, withoutRoomWalls, bodies, clearSpans, freeSpans, indoors, freeFaces, adjoining, freeLengths, DEFAULT, wallLength, setWallLength, faces, ring, roomSizes, insideArea, thicknessAt, setThickness, setBuild, setHigh, targets, snapMeasure };

  if (node && module.exports) module.exports = Walls;
  else root.Walls = Walls;
})(this);
