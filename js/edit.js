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
    if (el.type === 'room') next.pts = next.pts.map((q) => (q.arc ? { ...q, arc: -q.arc } : q));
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
    return arc && { id: wall.id, layer: wall.layer, label: wall.label, type: 'curve', ...arc,
      ...(wall.thick ? { thick: wall.thick } : {}) };
  }

  const MOST = 270;
  const extent = (degrees) => (Math.abs(degrees) < 1 ? 0 : Math.max(-MOST, Math.min(MOST, degrees)));

  const endsOf = (curve) => [onCircle(curve.c, curve.r, curve.start), onCircle(curve.c, curve.r, curve.start + curve.sweep)];

  /* Give a wall an arc extent, keeping both its ends. 0 makes it straight.
     `index` says which wall of a room. */
  function setExtent(el, degrees, index = 0) {
    const by = extent(degrees);
    if (el.type === 'room') {
      const pts = el.pts.map((p, i) => {
        if (i !== index) return p;
        const { arc, ...rest } = p;
        return by ? { ...rest, arc: by } : rest;
      });
      return { ...el, pts };
    }
    if (el.type !== 'wall' && el.type !== 'curve') return el;
    const [a, b] = el.type === 'wall' ? [el.a, el.b] : endsOf(el);
    const base = { id: el.id, layer: el.layer, label: el.label || '', ...(el.group ? { group: el.group } : {}),
      ...(el.thick ? { thick: el.thick } : {}) };
    return by ? { ...base, type: 'curve', ...M.arcOf(a, b, by) } : { ...base, type: 'wall', a, b };
  }

  /* The extent that takes a wall from a to b through p. */
  function extentThrough(a, p, b) {
    if (G.projectOnSegment(p, a, b).distance < 0.04) return 0;
    const arc = arcThrough(a, p, b);
    return arc ? extent(Math.round((arc.sweep * 180) / Math.PI)) : 0;
  }

  /* Drag a wall into a curve. */
  function bendEdge(elements, edge, p) {
    return elements.map((el) => {
      if (el.id !== edge.id) return el;
      if (el.type === 'room') {
        return setExtent(el, extentThrough(el.pts[edge.index], p, el.pts[(edge.index + 1) % el.pts.length]), edge.index);
      }
      const [a, b] = el.type === 'curve' ? endsOf(el) : [el.a, el.b];
      return setExtent(el, extentThrough(a, p, b));
    });
  }

  /* A box item stretched from its far corner so this corner reaches p. */
  function resizeBox(el, p, step = 0.05) {
    const corner = G.add(el.c, G.rotate({ x: -el.w / 2, y: -el.h / 2 }, el.angle));
    const to = G.rotate(G.sub(p, corner), -el.angle);
    const least = Math.min(0.1, el.w, el.h);
    let w = Math.max(least, G.roundTo(to.x, step)), h = Math.max(least, G.roundTo(to.y, step));
    if (el.round) w = h = Math.max(w, h);
    if (el.type === 'image') { // a picture keeps its proportions
      const grow = Math.max(w / el.w, h / el.h);
      [w, h] = [el.w * grow, el.h * grow];
    }
    return { ...el, w, h, c: G.add(corner, G.rotate({ x: w / 2, y: h / 2 }, el.angle)) };
  }

  /* Drag one edge or corner of a box (sx, sy each -1, 0 or 1: which side moves on that axis) while the opposite
     edge stays where it is. Round things and pictures keep their shape. */
  function resizeSides(el, p, sx, sy, step = 0.05) {
    const q = G.rotate(G.sub(p, el.c), -el.angle);
    const least = Math.min(0.1, el.w, el.h);
    let left = -el.w / 2, right = el.w / 2, top = -el.h / 2, bottom = el.h / 2;
    if (sx > 0) right = left + Math.max(least, G.roundTo(q.x - left, step));
    if (sx < 0) left = right - Math.max(least, G.roundTo(right - q.x, step));
    if (sy > 0) bottom = top + Math.max(least, G.roundTo(q.y - top, step));
    if (sy < 0) top = bottom - Math.max(least, G.roundTo(bottom - q.y, step));
    let w = right - left, h = bottom - top;
    if (el.round || el.type === 'image') {
      const k = el.round ? Math.max(w / el.w, h / el.h) : (sx && sy ? Math.max(w / el.w, h / el.h) : sx ? w / el.w : h / el.h);
      const nw = el.w * k, nh = el.h * k;
      // the moved side keeps its anchor; the other axis stays centred
      if (sx > 0) right = left + nw; else if (sx < 0) left = right - nw; else { left = -nw / 2; right = nw / 2; }
      if (sy > 0) bottom = top + nh; else if (sy < 0) top = bottom - nh; else { top = -nh / 2; bottom = nh / 2; }
      w = nw; h = nh;
    }
    const mid = { x: (left + right) / 2, y: (top + bottom) / 2 };
    return { ...el, w, h, c: G.add(el.c, G.rotate(mid, el.angle)) };
  }

  /* Things that move as one when lining up: a group, a written word, or one item. */
  function bundles(elements, ids) {
    const out = new Map();
    for (const el of elements) {
      if (!ids.includes(el.id)) continue;
      const key = el.group || el.note || el.id;
      if (!out.has(key)) out.set(key, []);
      out.get(key).push(el);
    }
    return [...out.values()].map((items) => ({ items, box: bounds(items) }));
  }

  const SIDES = {
    left: ['x', 'minX', 'min'], right: ['x', 'maxX', 'max'], middle: ['x', 'cx'],
    top: ['y', 'minY', 'min'], bottom: ['y', 'maxY', 'max'], centre: ['y', 'cy'],
  };

  /* Line items up by a side or middle, or space them evenly ('across', 'down'). */
  function align(elements, ids, how) {
    const list = bundles(elements, ids);
    const shift = new Map();
    const move = (bundle, d) => { for (const el of bundle.items) shift.set(el.id, d); };
    if (how === 'across' || how === 'down') {
      const [axis, from, size] = how === 'across' ? ['x', 'minX', 'w'] : ['y', 'minY', 'h'];
      if (list.length < 3) return elements;
      list.sort((a, b) => a.box[from] - b.box[from]);
      const first = list[0].box, last = list[list.length - 1].box;
      const used = list.reduce((sum, l) => sum + l.box[size], 0);
      const gap = (last[from] + last[size] - first[from] - used) / (list.length - 1);
      let at = first[from];
      for (const bundle of list) {
        move(bundle, { x: 0, y: 0, [axis]: at - bundle.box[from] });
        at += bundle.box[size] + gap;
      }
    } else {
      const [axis, key, pick] = SIDES[how];
      if (list.length < 2) return elements;
      const all = bounds(list.flatMap((l) => l.items));
      const target = pick ? Math[pick](...list.map((l) => l.box[key])) : all[key];
      for (const bundle of list) move(bundle, { x: 0, y: 0, [axis]: target - bundle.box[key] });
    }
    return elements.map((el) => (shift.has(el.id) ? M.translate(el, shift.get(el.id)) : el));
  }

  /* Copies of the chosen items, set a little down and to the right. */
  function duplicate(elements, ids, newId, offset = 0.3) {
    const fresh = new Map();
    const swap = (old) => {
      if (!fresh.has(old)) fresh.set(old, newId());
      return fresh.get(old);
    };
    const chosen = elements.filter((el) => ids.includes(el.id));
    for (const el of chosen) swap(el.id);
    return chosen.map((el) => {
      const copy = M.translate(el, { x: offset, y: offset });
      copy.id = swap(el.id);
      if (el.group) copy.group = swap(el.group);
      if (el.note) copy.note = swap(el.note);
      if (el.on && fresh.has(el.on)) copy.on = fresh.get(el.on);
      if (el.sits && fresh.has(el.sits)) copy.sits = fresh.get(el.sits); // stands on the copy, not the original
      return copy;
    });
  }

  /* Grab points. 'point' moves a corner, 'add' pulls a new corner out of a wall. */
  function handles(el) {
    const out = [];
    if (el.type === 'room') {
      el.pts.forEach((p, i) => {
        const line = M.wallLine(el, i);
        const middle = line.length > 2 ? onCircle(...(({ c, r, start, sweep }) => [c, r, start + sweep / 2])(M.arcOf(p, line[line.length - 1], p.arc)))
          : G.mid(p, line[1]);
        out.push({ id: el.id, kind: 'point', index: i, p });
        out.push({ id: el.id, kind: 'add', index: i, p: middle });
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
      // a corner keeps the thickness and curve of the wall that starts there; a new one
      // copies the thickness of the wall it split, and both halves come out straight
      const keep = (from) => {
        const { x, y, arc, ...made } = from; // thickness, what it is made of and how high it stands
        return Object.keys(made).length ? { x: p.x, y: p.y, ...made } : p;
      };
      if (handle.kind === 'add') {
        const { arc, ...straight } = pts[handle.index];
        pts[handle.index] = straight;
        pts.splice(handle.index + 1, 0, keep(straight));
      } else {
        const { arc } = pts[handle.index];
        pts[handle.index] = arc ? { ...keep(pts[handle.index]), arc } : keep(pts[handle.index]);
      }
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
    const before = (index + room.pts.length - 1) % room.pts.length;
    const pts = room.pts.map((p, i) => {
      if (i !== before || !p.arc) return p;
      const { arc, ...straight } = p; // the wall now runs somewhere else
      return straight;
    });
    return { ...room, pts: pts.filter((_, i) => i !== index) };
  }

  /* The angle between the two walls that meet at corner `index` of a room, in degrees. */
  function cornerAngle(room, index) {
    const n = room.pts.length, p = room.pts[index];
    const u = G.unit(G.sub(room.pts[(index + n - 1) % n], p)), v = G.unit(G.sub(room.pts[(index + 1) % n], p));
    return (Math.acos(Math.max(-1, Math.min(1, G.dot(u, v)))) * 180) / Math.PI;
  }

  /* That corner made `degrees`. The wall before it stays; the wall after it swings, and the wall
     beyond keeps its direction. Curved walls are left alone. */
  function setCorner(elements, id, index, degrees) {
    const room = elements.find((e) => e.id === id);
    if (!room || !(degrees > 5 && degrees < 175)) return elements;
    const n = room.pts.length, at = (k) => room.pts[(index + k + n) % n];
    const before = at(-1), p = at(0), b = at(1), c = at(2);
    if (before.arc || p.arc || b.arc) return elements;
    const u = G.unit(G.sub(before, p));
    const w = G.rotate(u, (G.cross(u, G.sub(b, p)) < 0 ? -1 : 1) * (degrees * Math.PI) / 180);
    let to = G.dist(b, c) > 0.01 ? meet(p, w, b, G.unit(G.sub(c, b))) : null;
    if (!to || G.dot(G.sub(to, p), w) < 0.05) to = G.add(p, G.mul(w, G.dist(p, b)));
    const move = (q) => (G.dist(q, b) < 0.02 ? { ...q, x: to.x, y: to.y } : q);
    // a door or window on either wall that meets the moved corner stays on it
    const carried = (q, from) => {
      const hit = G.projectOnSegment(q, from, b);
      return hit.distance < 0.1 ? G.add(from, G.mul(G.unit(G.sub(to, from)), G.dist(hit.point, from))) : null;
    };
    return elements.map((e) => {
      if (e.layer !== room.layer) return e;
      if (e.type === 'room') { const pts = e.pts.map(move); return pts.some((q, i) => q !== e.pts[i]) ? { ...e, pts } : e; }
      if (e.type === 'wall') { const a = move(e.a), z = move(e.b); return a === e.a && z === e.b ? e : { ...e, a, b: z }; }
      if (OPENINGS.includes(e.type)) {
        for (const from of [p, c]) {
          const a = carried(e.a, from), z = carried(e.b, from);
          if (a && z) return { ...e, a, b: z };
        }
      }
      return e;
    });
  }

  const same = (p, q) => G.dist(p, q) < 0.05;

  /* The wall under p: an edge of a room, or a wall that others join. */
  function edgeAt(elements, el, p, reach) {
    if (el.type === 'room') {
      let best = null;
      el.pts.forEach((a, index) => {
        const line = M.wallLine(el, index);
        const d = Math.min(...line.slice(1).map((q, i) => G.projectOnSegment(p, line[i], q).distance)) - Math.max(0, (a.t || 0) - 0.15) / 2;
        if (d <= reach && (!best || d < best.d)) best = { id: el.id, index, d };
      });
      return best && { id: best.id, index: best.index };
    }
    if (el.type !== 'wall') return null;
    const joined = elements.some((e) => e !== el && e.layer === el.layer
      && ((e.type === 'wall' ? [e.a, e.b] : e.type === 'room' ? e.pts : []).some((q) => same(q, el.a) || same(q, el.b))
        // or it lies along a side of a room, so pushing it pushes that side
        || (e.type === 'room' && e.pts.some((q, i) => !q.arc && [el.a, el.b].every((end) => G.projectOnSegment(end, q, e.pts[(i + 1) % e.pts.length]).distance < 0.1)))));
    return joined ? { id: el.id, index: 0 } : null;
  }

  /* Where the line through p along u meets the line through q along v. */
  function meet(p, u, q, v) {
    const turn = G.cross(u, v);
    if (Math.abs(turn) < 0.2) return null; // nearly parallel
    return G.add(p, G.mul(u, G.cross(G.sub(q, p), v) / turn));
  }

  /* How far a wall would have to travel along `n` for its face to lie against the
     nearest piece of furniture, if that is within reach of where the pen has it. */
  function catchOn(elements, el, edge, [a, b], n, wanted, { reach, thickness }) {
    const u = G.unit(G.sub(b, a)), span = G.dist(a, b);
    const half = ((el.type === 'room' ? el.pts[edge.index].t : el.thick) || thickness) / 2;
    const outline = el.type === 'room' ? M.outline(el) : null;
    let best = null;
    for (const item of elements) {
      if (!M.BOXED.includes(item.type) || item.layer !== el.layer) continue;
      if (outline && !G.pointInPolygon(item.c, outline)) continue; // a room's wall minds what is in the room
      const corners = G.rectCorners(item.c, item.w, item.h, item.angle);
      const along = corners.map((p) => G.dot(G.sub(p, a), u));
      if (Math.max(...along) <= 0.01 || Math.min(...along) >= span - 0.01) continue; // not beside this wall
      const out = corners.map((p) => G.dot(G.sub(p, a), n));
      // the face meets the item's near side, from whichever side the item is on
      const at = G.dot(G.sub(item.c, a), n) > 0 ? Math.min(...out) - half : Math.max(...out) + half;
      const miss = Math.abs(at - wanted);
      if (miss <= reach && (!best || miss < best.miss)) best = { at, miss };
    }
    return best && best.at;
  }

  /* Slide one whole wall in or out. The walls either side stretch or shrink to
     stay joined, and doors and windows in it go with it. */
  function pushEdge(elements, edge, by, step = 0.05, fine = step, reach = step * 0.25, hug = null) {
    // the wall lands on the grid rather than moving by whole grid steps
    const el = elements.find((e) => e.id === edge.id);
    if (!el) return elements;
    const [a, b] = el.type === 'room' ? [el.pts[edge.index], el.pts[(edge.index + 1) % el.pts.length]] : [el.a, el.b];
    const u = G.unit(G.sub(b, a)), n = { x: -u.y, y: u.x };
    const flat = Math.abs(u.x) < 1e-6 || Math.abs(u.y) < 1e-6;
    const here = flat ? G.dot(a, n) : 0;
    let travel = G.soft(here + G.dot(by, n), step, fine, reach) - here;
    if (hug && !(el.type === 'room' && el.pts[edge.index].arc)) {
      const caught = catchOn(elements, el, edge, [a, b], n, G.dot(by, n), hug);
      if (caught !== null) travel = caught;
    }
    const shift = G.mul(n, travel);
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

    // where a point sits against the wall being pushed: how far along it, and how far off its line
    const straight = !(el.type === 'room' && el.pts[edge.index].arc);
    const length = G.dist(a, b);
    const place = (q) => { const r = G.sub(q, a); return { s: G.dot(r, u), off: Math.abs(G.cross(u, r)) }; };
    const along = (q) => { const { s, off } = place(q); return off < 0.1 && s > -0.05 && s < length + 0.05; };
    const slide = (q) => (same(q, a) ? { ...q, ...na } : same(q, b) ? { ...q, ...nb } : { ...q, x: q.x + shift.x, y: q.y + shift.y });

    /* A room keeps square walls. Every corner along the pushed wall travels with it,
       and where the room's own wall carries on past an end, it takes a step there. */
    const reshape = (room) => {
      const n0 = room.pts.length;
      const pts = [];
      let now = null; // where the pushed side of this room ended up
      room.pts.forEach((p, i) => {
        const next = room.pts[(i + 1) % n0], before = room.pts[(i + n0 - 1) % n0];
        const here = place(p);
        // is the side to `other` on the pushed wall's line, and does it go past the end that p is at?
        const runs = (other, arc) => !arc && place(other).off < 0.1;
        const past = (other, arc) => runs(other, arc) && ((here.s < 0.05 && place(other).s < -0.05) || (here.s > length - 0.05 && place(other).s > length + 0.05));
        const into = (other, arc) => runs(other, arc) && !past(other, arc)
          && Math.min(length, Math.max(here.s, place(other).s)) - Math.max(0, Math.min(here.s, place(other).s)) > 0.05;
        const { arc, ...flat } = p;
        if (!along(p)) pts.push(p);
        else {
          const outBack = past(before, before.arc), outOn = past(next, p.arc);
          if (!outBack && !outOn) pts.push(slide(p));
          else if (outBack && into(next, p.arc)) pts.push({ ...flat }, slide(p));
          else if (outOn && into(before, before.arc)) pts.push(slide(flat), p);
          else pts.push(p); // the corner belongs to the wall that carries on, which stays
        }
        // a side that runs on past an end without a corner there gets one, and the step
        if (p.arc || place(p).off >= 0.1 || place(next).off >= 0.1) return;
        const from = place(p).s, to = place(next).s;
        if (Math.min(length, Math.max(from, to)) - Math.max(0, Math.min(from, to)) < 0.2) return;
        const ends = [0, length].filter((s) => s > Math.min(from, to) + 0.05 && s < Math.max(from, to) - 0.05);
        if (from > to) ends.reverse();
        for (const s of ends) {
          const stay = { ...flat, ...G.add(p, G.mul(G.sub(next, p), (s - from) / (to - from))) };
          const gone = { ...stay, x: stay.x + shift.x, y: stay.y + shift.y };
          const entering = (from < to) === (s === 0);
          pts.push(...(entering ? [stay, gone] : [gone, stay]));
        }
      });
      if (pts.length === n0 && pts.every((q, i) => q === room.pts[i])) return room;
      // a step pushed back flush leaves two corners in one place
      const tidy = pts.filter((q, i) => G.dist(q, pts[(i + 1) % pts.length]) > 0.01);
      const out = tidy.length >= 3 ? tidy : pts;
      if (room === el) {
        const on = (q) => Math.abs(G.cross(u, G.sub(q, na))) < 0.02;
        now = out.findIndex((q, i) => on(q) && on(out[(i + 1) % out.length]) && G.dist(q, na) < 0.05);
        if (now >= 0) edge.now = now;
      }
      return { ...room, pts: out };
    };

    edge.now = edge.index;
    if (Math.abs(travel) < 1e-9) return elements;
    return elements.map((e) => {
      if (e.layer !== el.layer) return e;
      if (e.type === 'room') {
        if (straight) return reshape(e);
        const pts = e.pts.map(follow);
        return pts.some((q, i) => q !== e.pts[i]) ? { ...e, pts } : e;
      }
      if (e.type === 'wall') {
        // a wall that ends partway along the pushed one stays joined to it
        const carry = (end) => (straight && along(end) ? slide(end) : follow(end));
        const p = carry(e.a), q = carry(e.b);
        return p === e.a && q === e.b ? e : { ...e, a: p, b: q };
      }
      if (OPENINGS.includes(e.type) && [e.a, e.b].every((q) => onLine(q, el.type === 'room' ? M.wallLine(el, edge.index) : [a, b]))) {
        return { ...e, a: G.add(e.a, shift), b: G.add(e.b, shift) };
      }
      return e;
    });
  }

  /* A free wall made `centre` long, its start staying put. Where its far end meets another wall,
     that wall slides along with it and the walls beside it stretch, so everything stays joined.
     With `carry` off only this wall changes, and it comes away from what it met. */
  function lengthenWall(elements, el, centre, carry = true) {
    const u = G.unit(G.sub(el.b, el.a)), end = G.add(el.a, G.mul(u, centre));
    const swap = (list) => list.map((e) => (e.id === el.id ? { ...e, b: end } : e));
    if (!carry) return swap(elements);
    const by = G.sub(end, el.b);
    const meets = (q) => G.dist(q, el.b) < 0.02;
    // walls and rooms with a corner right here simply follow it
    let out = elements.map((e) => {
      if (e.id === el.id || e.layer !== el.layer) return e;
      if (e.type === 'wall') {
        if (!meets(e.a) && !meets(e.b)) return e;
        // a wall square to this one slides along with it, so it stays square and its far end stays on the wall it met
        if (Math.abs(G.cross(u, G.unit(G.sub(e.b, e.a)))) > 0.97) return { ...e, a: G.add(e.a, by), b: G.add(e.b, by) };
        return { ...e, a: meets(e.a) ? end : e.a, b: meets(e.b) ? end : e.b };
      }
      if (e.type === 'room' && e.pts.some(meets)) return { ...e, pts: e.pts.map((q) => (meets(q) ? { ...q, x: end.x, y: end.y } : q)) };
      return e;
    });
    const touched = elements.some((e) => e.id !== el.id && e.layer === el.layer && ((e.type === 'wall' && (meets(e.a) || meets(e.b))) || (e.type === 'room' && e.pts.some(meets))));
    if (!touched) {
      // otherwise the end sits partway along another wall: slide that whole wall
      let hit = null, best = Infinity;
      for (const e of elements) {
        if (e.id === el.id || e.layer !== el.layer) continue;
        const lines = e.type === 'wall' ? [[e.a, e.b, { id: e.id, index: 0 }]]
          : e.type === 'room' ? e.pts.map((q, i) => [q, e.pts[(i + 1) % e.pts.length], { id: e.id, index: i }]) : [];
        for (const [a, b, edge] of lines) {
          const d = G.projectOnSegment(el.b, a, b).distance;
          const across = Math.abs(G.cross(u, G.unit(G.sub(b, a))));
          if (d < 0.1 && d < best && across > 0.2) { best = d; hit = edge; }
        }
      }
      if (hit) out = pushEdge(out, hit, by, 1e-4, 1e-4, 0);
    }
    return swap(out);
  }

  const cornersOf = (e) => (e.type === 'room' ? e.pts : e.type === 'wall' ? [e.a, e.b] : []);
  const extentOf = (e) => (e.type === 'room' ? M.ring(e) : cornersOf(e));
  /* Close enough to a wall to belong to it; a curved one is allowed a little more. */
  function onLine(q, line) {
    const slack = line.length > 2 ? 0.15 : 0.08;
    return line.slice(1).some((p, i) => G.projectOnSegment(q, line[i], p).distance < slack);
  }

  /* Overall width and depth of a room, or of walls taken together, measured
     along the way it is turned. */
  function sizeOf(shapes) {
    const { angle } = G.minAreaRect(shapes.flatMap(cornersOf));
    const box = G.bbox(shapes.flatMap(extentOf).map((p) => G.rotate(p, -angle)));
    return { w: box.w, h: box.h, angle };
  }

  /* Give a room (or a set of walls) a typed width or depth. The left and top
     sides stay put; doors and windows keep their own width and stay on the wall. */
  function resizeShape(elements, ids, size) {
    let out = resizeOnce(elements, ids, size);
    // curved walls do not stretch evenly, so close in on the typed size
    const curved = elements.some((e) => ids.includes(e.id) && e.type === 'room' && e.pts.some((p) => p.arc));
    for (let i = 0; curved && i < 6; i++) out = resizeOnce(out, ids, size);
    return out;
  }

  function resizeOnce(elements, ids, size) {
    const shapes = elements.filter((e) => ids.includes(e.id) && cornersOf(e).length);
    if (!shapes.length) return elements;
    const { w, h, angle } = sizeOf(shapes);
    const box = G.bbox(shapes.flatMap(extentOf).map((p) => G.rotate(p, -angle)));
    const sx = size.w && w > 0.01 ? size.w / w : 1, sy = size.h && h > 0.01 ? size.h / h : 1;
    const stretch = (p) => {
      const q = G.rotate(p, -angle);
      return G.rotate({ x: box.minX + (q.x - box.minX) * sx, y: box.minY + (q.y - box.minY) * sy }, angle);
    };
    const edges = shapes.flatMap((e) => (e.type === 'wall' ? [[e.a, e.b]] : e.pts.map((p, i) => [p, e.pts[(i + 1) % e.pts.length]])));
    return elements.map((e) => {
      if (shapes.includes(e)) return mapPoints(e, stretch);
      if (!OPENINGS.includes(e.type) || e.layer !== shapes[0].layer) return e;
      const lines = shapes.flatMap((s) => (s.type === 'room' ? s.pts.map((p, i) => M.wallLine(s, i)) : []));
      if (![...edges, ...lines].some((line) => [e.a, e.b].every((q) => onLine(q, line)))) return e;
      const middle = G.mid(e.a, e.b), half = G.mul(G.sub(e.b, e.a), 0.5), to = stretch(middle);
      return { ...e, a: G.sub(to, half), b: G.add(to, half) };
    });
  }

  /* Furniture brought near a wall turns to run along it and sits flush on its
     face; near a corner it settles into both walls. A room's wall takes it on the
     inside, even if it was dragged a little way through, unless it has been
     carried right out of the room. `back` also turns its back (the top of its
     drawing) to the wall. */
  function againstWalls(el, elements, reach, thickness, back) {
    const walls = M.wallSegments(elements);
    const quarter = Math.PI / 2;
    const rooms = new Map(elements.filter((e) => e.type === 'room' && !e.zone).map((r) => {
      const outline = M.outline(r);
      const turns = outline.reduce((sum, p, i) => sum + G.cross(p, outline[(i + 1) % outline.length]), 0) < 0 ? -1 : 1;
      return [r.id, { outline, turns }];
    }));
    // the smallest room the item started in
    const home = [...rooms].filter(([, r]) => G.pointInPolygon(el.c, r.outline))
      .sort((a, b) => G.polygonArea(a[1].outline) - G.polygonArea(b[1].outline))[0];
    const near = (item, along) => {
      let best = null;
      for (const wall of walls) {
        const span = G.dist(wall.a, wall.b);
        if (span < 1e-6) continue;
        const u = G.unit(G.sub(wall.b, wall.a));
        if (along && Math.abs(G.dot(u, along)) > 0.3) continue; // only a wall across the first one
        const room = rooms.get(wall.id);
        const theta = Math.atan2(u.y, u.x);
        let n = { x: -u.y, y: u.x };
        if (room) {
          n = G.mul(n, room.turns); // into the room
          const s = G.dot(G.sub(item.c, wall.a), n);
          if (s < 0) { // on the far side of this wall
            if (home && home[0] !== wall.id) continue;
            const turned = Math.round((item.angle - theta) / quarter) % 2 !== 0;
            if (s < -(turned ? item.w : item.h) / 2) { // right outside: use the outer face
              if (home) continue;
              n = G.mul(n, -1);
            }
          }
        } else if (G.dot(G.sub(item.c, wall.a), n) < 0) n = G.mul(n, -1); // toward the item
        let angle = theta + Math.round((item.angle - theta) / quarter) * quarter;
        if (back && !along) angle = Math.atan2(-n.x, n.y);
        const lengthwise = Math.round((angle - theta) / quarter) % 2 === 0;
        const half = (lengthwise ? item.h : item.w) / 2, side = (lengthwise ? item.w : item.h) / 2;
        const at = G.dot(G.sub(item.c, wall.a), u);
        if (at < -side * 0.5 || at > span + side * 0.5) continue;
        const gap = G.dot(G.sub(item.c, wall.a), n) - (wall.t || thickness) / 2 - half;
        if (gap > reach || gap < -2 * half - (wall.t || thickness) / 2) continue;
        if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { gap, n, u, angle };
      }
      return best;
    };
    const first = near(el);
    if (!first) return el;
    const turn = Math.atan2(Math.sin(first.angle), Math.cos(first.angle));
    let out = { ...el, angle: turn, c: G.sub(el.c, G.mul(first.n, first.gap)) };
    const second = near(out, first.u);
    if (second) out = { ...out, c: G.sub(out.c, G.mul(second.n, second.gap)) };
    return out;
  }

  /* Doors and windows slide along whichever wall they are brought close to. */
  function snapToWall(el, elements, reach = 0.4, thickness = 0.15, back = false) {
    if (M.BOXED.includes(el.type)) return againstWalls(el, elements, reach, thickness, back);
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

  /* Doors and windows set into the chosen rooms and walls. With `shared` false,
     ones that also sit in a wall that was not chosen are left with it. */
  function openingsOn(elements, ids, shared = true) {
    const walls = M.wallSegments(elements);
    const chosen = new Set(ids);
    return elements.filter((el) => {
      if (!OPENINGS.includes(el.type)) return false;
      const middle = G.mid(el.a, el.b);
      const hosts = walls.filter((w) => G.projectOnSegment(middle, w.a, w.b).distance < 0.2);
      return hosts.some((w) => chosen.has(w.id)) && (shared || hosts.every((w) => chosen.has(w.id)));
    });
  }

  /* What stands inside the chosen rooms: furniture, labels, drawings,
     measurements and any smaller rooms or walls. */
  function contentsOf(elements, ids) {
    const rooms = elements.filter((e) => e.type === 'room' && ids.includes(e.id))
      .map((r) => ({ outline: M.outline(r), area: G.polygonArea(M.outline(r)) }));
    return elements.filter((el) => {
      if (ids.includes(el.id) || OPENINGS.includes(el.type)) return false;
      const pts = spread(el);
      return pts.length > 0 && rooms.some((room) => {
        // a room beside this one shares a wall with it but is not in it
        if (el.type === 'room' && (G.polygonArea(M.outline(el)) >= room.area * 0.9
          || !G.pointInPolygon(M.center(el), room.outline))) return false;
        return pts.filter((p) => G.pointInPolygon(p, room.outline)).length >= pts.length * 0.6;
      });
    });
  }

  /* Points spread over a thing, to judge how much of it a loop takes in. */
  function spread(el) {
    if (M.BOXED.includes(el.type) || el.type === 'image') {
      const out = [];
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) {
          out.push(G.add(el.c, G.rotate({ x: (el.w * (i - 2)) / 5, y: (el.h * (j - 2)) / 5 }, el.angle)));
        }
      }
      return out;
    }
    const pts = M.LINEAR.includes(el.type) ? [el.a, el.b] : M.outline(el);
    if (pts.length < 2) return pts;
    const edges = pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
    if (el.type !== 'room') edges.pop(); // only rooms close up
    return edges.flatMap(([a, b]) => Array.from({ length: 9 }, (_, k) => G.add(a, G.mul(G.sub(b, a), (k + 0.5) / 9))));
  }

  /* Whether two straight pieces cross or meet. */
  function crosses(a, b, c, d) {
    const side = (p, q, r) => Math.sign(G.cross(G.sub(q, p), G.sub(r, p)));
    const one = side(a, b, c), two = side(a, b, d), three = side(c, d, a), four = side(c, d, b);
    if (one !== two && three !== four) return true;
    // lying along each other
    return (!one && G.projectOnSegment(c, a, b).distance < 1e-9) || (!two && G.projectOnSegment(d, a, b).distance < 1e-9);
  }

  /* Everything the loop encloses or touches. A room is touched at its walls, so
     a loop drawn inside a room, clear of them, leaves the room alone. */
  function lasso(elements, loop) {
    if (loop.length < 3) return [];
    const around = loop.map((p, i) => [p, loop[(i + 1) % loop.length]]);
    return elements.filter((el) => {
      const solid = M.BOXED.includes(el.type) || el.type === 'image';
      const pts = solid
        ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => G.add(el.c, G.rotate({ x: (el.w * i) / 2, y: (el.h * j) / 2 }, el.angle)))
        : M.LINEAR.includes(el.type) ? [el.a, el.b] : M.outline(el);
      if (!pts.length) return false;
      if (pts.some((p) => G.pointInPolygon(p, loop))) return true;
      const edges = pts.slice(1).map((p, i) => [pts[i], p]);
      if ((solid || el.type === 'room') && pts.length > 2) edges.push([pts[pts.length - 1], pts[0]]);
      if (edges.some(([a, b]) => around.some(([c, d]) => crosses(a, b, c, d)))) return true;
      // a loop drawn on the item itself; not for a deck or rug, where it is round what stands on it
      return solid && !M.isGround(el) && loop.some((p) => G.pointInPolygon(p, pts));
    });
  }

  const Edit = { rotate, mirror, bounds, arcThrough, bend, setExtent, extentThrough, bendEdge, endsOf, resizeBox, resizeSides, align, duplicate, handles, dragHandle, removePoint, snapToWall, lasso, edgeAt, pushEdge, cornerAngle, setCorner, lengthenWall, sizeOf, resizeShape, openingsOn, contentsOf };

  if (node && module.exports) module.exports = Edit;
  else root.Edit = Edit;
})(this);
