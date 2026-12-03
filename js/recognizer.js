/* Turns a freehand stroke into clean plan elements.
   Returns { candidates, confident, question, features }.
   When confident is false the app asks the user to pick a candidate. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const G = node ? require('./geometry.js') : root.Geo;
  const M = node ? require('./model.js') : root.Model;

  // where drawn walls land (the project's grid) and how finely fittings are sized
  let GRID = 0.1, FINE = 0.1;
  // PULL: how close to a grid line (as part of a square) a length must be to jump to it.
  // EASE: how far off level or square a line may be and still be straightened.
  let PULL = 0.5, EASE = 1;
  const onGrid = (v) => G.soft(v, GRID, FINE, GRID * PULL);
  const gridPoint = (p) => ({ x: onGrid(p.x), y: onGrid(p.y) });

  /* ---------- snapping ---------- */

  function snapToWalls(p, walls, tol) {
    let best = null;
    for (const w of walls) {
      for (const end of [w.a, w.b]) {
        const d = G.dist(p, end);
        if (d < tol && (!best || d < best.d)) best = { point: { ...end }, d };
      }
    }
    if (best) return best.point; // corners win over mid-wall
    for (const w of walls) {
      const pr = G.projectOnSegment(p, w.a, w.b);
      if (pr.distance < tol && (!best || pr.distance < best.d)) best = { point: pr.point, d: pr.distance };
    }
    return best ? best.point : null;
  }

  /* A line that leans a little from an existing wall's direction, or from square to it, takes that
     direction, so walls drawn one at a time stay parallel and square to each other. */
  function alignToWalls(from, to, walls, degrees) {
    const d = G.sub(to, from), length = G.len(d);
    if (length < 1e-9) return to;
    const ang = Math.atan2(d.y, d.x);
    let best = null;
    for (const w of walls) {
      const base = Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);
      if (G.dist(w.a, w.b) < 0.3) continue;
      for (let k = 0; k < 4; k++) {
        const target = base + (k * Math.PI) / 2;
        let off = Math.atan2(Math.sin(ang - target), Math.cos(ang - target));
        off = Math.abs(off);
        if (off < (degrees * Math.PI) / 180 && (!best || off < best.off)) best = { off, target };
      }
    }
    if (!best || best.off < 1e-9) return to;
    return { x: from.x + Math.cos(best.target) * length, y: from.y + Math.sin(best.target) * length };
  }

  /* A level or upright line that finishes just short of lining up with the end of another wall
     is nudged so that it lines up. */
  function lineUp(from, to, walls, tol) {
    const level = Math.abs(to.y - from.y) < 1e-6, upright = Math.abs(to.x - from.x) < 1e-6;
    if (!level && !upright) return to;
    let best = null;
    for (const w of walls) {
      for (const end of [w.a, w.b]) {
        const d = Math.abs(level ? end.x - to.x : end.y - to.y);
        if (d < tol * 0.9 && (!best || d < best.d)) best = { d, end };
      }
    }
    if (!best) return to;
    const next = level ? { x: best.end.x, y: to.y } : { x: to.x, y: best.end.y };
    return G.dot(G.sub(next, from), G.sub(to, from)) > 0 ? next : to; // never turn the wall back on itself
  }

  /* A line that ends on a wall should still run level, upright or square to the line before it. The end
     slides along the wall it meets to where such a line would land. */
  function trueHit(prev, hit, walls, degrees, before) {
    const d = G.sub(hit, prev), length = G.len(d);
    if (length < 1e-9) return hit;
    const dirs = [{ x: 1, y: 0 }, { x: 0, y: 1 }];
    if (before) dirs.push(before, { x: -before.y, y: before.x });
    let best = null;
    for (const dir of dirs) {
      const cos = G.dot(G.unit(d), dir);
      if (Math.abs(cos) < Math.cos((degrees * Math.PI) / 180)) continue;
      const u = cos < 0 ? G.mul(dir, -1) : dir;
      for (const w of walls) {
        const v = G.sub(w.b, w.a), turn = G.cross(u, v);
        if (Math.abs(turn) < 1e-9) continue;
        const along = G.cross(G.sub(w.a, prev), v) / turn, across = G.cross(G.sub(w.a, prev), u) / turn;
        if (along <= 0 || across < -1e-6 || across > 1 + 1e-6) continue;
        const point = G.add(prev, G.mul(u, along)), miss = G.dist(point, hit);
        if (miss < Math.max(0.25, length * 0.1) && (!best || miss < best.miss)) best = { point, miss };
      }
    }
    return best ? best.point : hit;
  }

  function cleanChain(vertices, walls, tol) {
    const reach = tol * 1.5; // a wall's end is easy to miss by a finger's width, so ends catch from further off
    const out = [snapToWalls(vertices[0], walls, reach) || gridPoint(vertices[0])];
    for (let i = 1; i < vertices.length; i++) {
      const prev = out[i - 1];
      let hit = snapToWalls(vertices[i], walls, i === vertices.length - 1 ? reach : tol);
      if (hit && !(hit.x === prev.x && hit.y === prev.y)) hit = trueHit(prev, hit, walls, 18 * Math.max(EASE, 1), i > 1 ? G.unit(G.sub(prev, out[i - 2])) : null);
      const lean = 18 * Math.max(EASE, 1);
      let next = hit;
      if (!hit && i === 1) {
        const like = alignToWalls(prev, vertices[i], walls, lean);
        if (like !== vertices[i]) next = like;
      }
      if (!next) next = G.snapAngle(prev, vertices[i], lean);
      // a corner that is nearly square becomes square, whichever way the walls lean
      if (!hit && i > 1) {
        const before = G.unit(G.sub(prev, out[i - 2])), now = G.sub(next, prev);
        if (Math.abs(G.dot(before, G.unit(now))) < Math.sin((25 * Math.max(EASE, 1) * Math.PI) / 180)) {
          const across = { x: -before.y, y: before.x };
          next = G.add(prev, G.mul(across, G.dot(now, across)));
        }
      }
      if (!hit) {
        // round the length, not the point, so the angle survives
        const l = G.dist(prev, next);
        const rounded = Math.max(FINE, onGrid(l));
        next = G.add(prev, G.mul(G.unit(G.sub(next, prev)), rounded));
        next = lineUp(prev, next, walls, tol);
      }
      out.push(next);
    }
    return out;
  }

  /* Make near-horizontal and near-vertical edges of a closed polygon exact. */
  function squareUp(vertices, { limit = 20, grid = true } = {}) {
    const n = vertices.length;
    const solve = (axis) => {
      const parent = vertices.map((_, i) => i);
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const d = G.sub(vertices[j], vertices[i]);
        const along = Math.abs(axis === 'x' ? d.x : d.y);
        const across = Math.abs(axis === 'x' ? d.y : d.x);
        if (along < across * Math.tan((limit * Math.max(0.7, EASE) * Math.PI) / 180)) parent[find(i)] = find(j);
      }
      const groups = {};
      vertices.forEach((v, i) => (groups[find(i)] = groups[find(i)] || []).push(v[axis]));
      return vertices.map((_, i) => {
        const g = groups[find(i)];
        const mean = g.reduce((s, v) => s + v, 0) / g.length;
        return grid ? onGrid(mean) : mean;
      });
    };
    const xs = solve('x'), ys = solve('y');
    return vertices.map((_, i) => ({ x: xs[i], y: ys[i] }));
  }

  /* Every corner of a hand-drawn outline made square. The outline is turned until its longest
     edges are level (or left as drawn if it leans a lot), squared, then turned back. */
  function rectify(vertices) {
    const n = vertices.length;
    let sx = 0, sy = 0;
    for (let i = 0; i < n; i++) {
      const d = G.sub(vertices[(i + 1) % n], vertices[i]);
      const len = Math.hypot(d.x, d.y);
      sx += len * Math.cos(4 * Math.atan2(d.y, d.x));
      sy += len * Math.sin(4 * Math.atan2(d.y, d.x));
    }
    let theta = Math.atan2(sy, sx) / 4; // how far the outline leans from level, within a quarter turn
    if (Math.abs(theta) < (20 * Math.max(0.7, EASE) * Math.PI) / 180) theta = 0;
    const centre = vertices.reduce((c, v) => ({ x: c.x + v.x / n, y: c.y + v.y / n }), { x: 0, y: 0 });
    const turn = (p, a) => ({
      x: centre.x + (p.x - centre.x) * Math.cos(a) - (p.y - centre.y) * Math.sin(a),
      y: centre.y + (p.x - centre.x) * Math.sin(a) + (p.y - centre.y) * Math.cos(a),
    });
    const level = vertices.map((p) => turn(p, -theta));
    const flat = squareUp(level, { limit: 30, grid: theta === 0 });
    const back = theta === 0 ? flat : flat.map((p) => turn(p, theta));
    // corners that landed on each other leave no edge between them
    return back.filter((p, i) => G.dist(p, back[(i + 1) % back.length]) > 1e-6);
  }

  function cleanBox(points) {
    const r = G.minAreaRect(points);
    let angle = r.angle, w = r.w, h = r.h;
    if (Math.abs(angle) < (20 * EASE * Math.PI) / 180) angle = 0;
    else if (Math.abs(Math.abs(angle) - Math.PI / 4) < (8 * EASE * Math.PI) / 180) {
      angle = Math.sign(angle) * (Math.PI / 4);
    }
    w = Math.max(FINE, G.roundTo(w, FINE));
    h = Math.max(FINE, G.roundTo(h, FINE));
    let c = r.c;
    if (angle === 0) {
      // put the left and top edges on the grid
      c = { x: G.roundTo(c.x - w / 2, FINE) + w / 2, y: G.roundTo(c.y - h / 2, FINE) + h / 2 };
    }
    return { c, w, h, angle };
  }

  /* ---------- candidate builders ---------- */

  const el = (type, props) => ({ id: M.uid(), type, label: '', ...props });
  const cand = (key, label, elements) => ({ key, label, elements: [].concat(elements) });

  const sketchCand = (pts) =>
    cand('sketch', 'Keep as I drew it', el('sketch', { pts: G.simplify(pts, 0.02) }));

  const wallsFrom = (v) => v.slice(1).map((p, i) => el('wall', { a: v[i], b: p }));
  const roomFrom = (pts) => el('room', { pts });
  const boxEl = (type, box, round = false) => el(type, { ...box, round });
  /* A room's corners sit on the project's grid. */
  function roomFromBox(box) {
    const corners = G.rectCorners(box.c, box.w, box.h, box.angle);
    if (box.angle !== 0) return roomFrom(corners);
    const snapped = corners.map(gridPoint);
    return roomFrom(G.polygonArea(snapped) > 0 ? snapped : corners);
  }

  /* ---------- what fits where ---------- */

  /* Typical plan footprint in metres: [short side, long side]. */
  const SIZES = {
    toilet: [0.4, 0.7], sink: [0.45, 0.55], bath: [0.75, 1.7], shower: [0.9, 0.9],
    bed: [1.5, 2], wardrobe: [0.6, 1.6], table: [0.85, 1.4], sofa: [0.9, 2],
    counter: [0.6, 2.2], stove: [0.6, 0.6], fridge: [0.7, 0.75], stairs: [1, 2.8],
    column: [0.3, 0.3], lift: [1.6, 1.8],
  };
  const ROOMS = [
    ['bathroom', /bath|toilet|\bwc\b|washroom|ensuite|powder|shower/i, ['toilet', 'sink', 'bath', 'shower']],
    ['kitchen', /kitchen|pantry/i, ['counter', 'stove', 'fridge', 'sink', 'table']],
    ['bedroom', /bed|master|nursery/i, ['bed', 'wardrobe', 'table']],
    ['living', /living|lounge|family|sitting/i, ['sofa', 'table', 'stairs']],
    ['dining', /dining/i, ['table', 'counter']],
    ['office', /office|study|den\b/i, ['table', 'wardrobe', 'sofa']],
  ];
  const IN_ROOM = ['bed', 'table', 'sofa', 'wardrobe', 'counter', 'column', 'stairs'];
  const OUTSIDE = ['column', 'stairs', 'lift', 'wardrobe'];

  /* The smallest room holding p, and what that room's name suggests. */
  function surroundings(elements, p) {
    const holding = elements.filter((e) => e.type === 'room' && G.pointInPolygon(p, M.outline(e)))
      .sort((a, b) => G.polygonArea(M.outline(a)) - G.polygonArea(M.outline(b)))[0];
    if (!holding) return { inside: false, kind: '', name: '', fits: OUTSIDE };
    const name = holding.label || '';
    const match = ROOMS.find(([, pattern]) => pattern.test(name));
    return { inside: true, kind: match ? match[0] : 'room', name, fits: match ? match[2] : IN_ROOM };
  }

  /* Things that belong here, closest in size first. */
  function suggest(place, box, count = 4) {
    const short = Math.min(box.w, box.h), long = Math.max(box.w, box.h);
    const misfit = (k) => Math.abs(Math.log(short / SIZES[k][0])) + Math.abs(Math.log(long / SIZES[k][1]));
    return place.fits.slice().sort((a, b) => misfit(a) - misfit(b)).slice(0, count)
      .map((k) => cand(k, M.TYPE_NAMES[k], boxEl(k, box)));
  }

  const whereText = (place) => (place.name ? ` in ${place.name}` : place.inside ? ' inside a room' : '');

  /* ---------- classification ---------- */

  function classifyLine(raw, ctx) {
    const a = raw[0], b = raw[raw.length - 1];
    const { walls, tol } = ctx;

    // A short line drawn along a wall is probably an opening in it.
    for (const w of walls) {
      const pa = G.projectOnSegment(a, w.a, w.b), pb = G.projectOnSegment(b, w.a, w.b);
      const wallLen = G.dist(w.a, w.b), span = G.dist(pa.point, pb.point);
      if (pa.distance < tol && pb.distance < tol && span > 0.3 && span < Math.min(3, wallLen * 0.9)) {
        const seg = { a: pa.point, b: pb.point };
        return {
          confident: false,
          question: 'That line sits on a wall. What is it?',
          features: { shape: 'on-wall', size: span },
          candidates: [
            cand('window', 'Window', el('window', seg)),
            cand('door', 'Swing door', el('door', { ...seg, side: 1 })),
            cand('sliding', 'Sliding door', el('sliding', seg)),
            cand('opening', 'Open doorway', el('opening', seg)),
            sketchCand(raw),
          ],
        };
      }
    }

    const v = cleanChain([a, b], walls, tol);
    const length = G.dist(v[0], v[1]);
    const wall = cand('wall', 'Wall', wallsFrom(v));
    if (length < 0.5) {
      return {
        confident: false,
        question: 'That is a very short line. What did you mean?',
        features: { shape: 'short-line', size: length },
        candidates: [wall, cand('window', 'Window', el('window', { a: v[0], b: v[1] })), sketchCand(raw)],
      };
    }
    return {
      confident: true,
      features: { shape: 'line', size: length },
      candidates: [wall, cand('window', 'Window', el('window', { a: v[0], b: v[1] })),
        cand('door', 'Door', el('door', { a: v[0], b: v[1], side: 1 })), sketchCand(raw)],
    };
  }

  function doorFromArc(pts, circle, sweep, ctx) {
    const { walls, tol } = ctx;
    const first = pts[0], last = pts[pts.length - 1];
    const wallDist = (p) => walls.reduce((m, w) => Math.min(m, G.projectOnSegment(p, w.a, w.b).distance), Infinity);
    // The end resting on a wall is the closed position; the other is the open leaf.
    const jambIsLast = wallDist(last) <= wallDist(first);
    let jamb = jambIsLast ? last : first;
    const tip = jambIsLast ? first : last;
    const reach = tol * 2;
    let hinge = snapToWalls(circle.c, walls, reach);
    const width = Math.max(0.5, G.roundTo(circle.r, FINE));
    const onWall = wallDist(jamb) < reach || !!hinge;

    if (!hinge) hinge = gridPoint(circle.c);
    let dir = G.unit(G.sub(jamb, hinge));
    const host = walls.find((w) => G.projectOnSegment(hinge, w.a, w.b).distance < 0.01
      && Math.abs(G.dot(G.unit(G.sub(w.b, w.a)), dir)) > 0.8);
    if (host) {
      const along = G.unit(G.sub(host.b, host.a));
      dir = G.mul(along, Math.sign(G.dot(along, dir)) || 1);
    } else {
      dir = G.unit(G.sub(G.snapAngle({ x: 0, y: 0 }, dir, 15), { x: 0, y: 0 }));
    }
    jamb = G.add(hinge, G.mul(dir, width));
    const side = Math.sign(G.cross(dir, G.sub(tip, hinge))) || (sweep > 0 ? 1 : -1);
    return { door: el('door', { a: hinge, b: jamb, side }), onWall };
  }

  function classifyArc(pts, raw, circle, sweep, ctx) {
    const { door, onWall } = doorFromArc(pts, circle, sweep, ctx);
    const start = Math.atan2(pts[0].y - circle.c.y, pts[0].x - circle.c.x);
    const curve = el('curve', { c: circle.c, r: circle.r, start, sweep });
    const quarter = Math.abs(sweep) > 1.1 && Math.abs(sweep) < 2.1;
    const doorSized = circle.r > 0.5 && circle.r < 1.6;
    const candidates = [
      cand('door', 'Door swing', door),
      cand('curve', 'Curved wall', curve),
      sketchCand(raw),
    ];
    const features = { shape: 'arc', size: circle.r };
    if (onWall && quarter && doorSized) return { confident: true, features, candidates };
    if (!doorSized && circle.r >= 1.6) candidates.splice(0, 2, candidates[1], candidates[0]);
    return { confident: false, question: 'A curve. Door swing or curved wall?', features, candidates };
  }

  function classifyClosed(pts, raw, size, ctx) {
    const v = G.corners(pts, true, size);
    const box = cleanBox(pts);
    const hullRect = G.minAreaRect(pts);
    const rectness = G.polygonArea(pts) / (hullRect.area || 1);
    const mean = pts.reduce((s, p) => G.add(s, p), { x: 0, y: 0 });
    mean.x /= pts.length; mean.y /= pts.length;
    const radii = pts.map((p) => G.dist(p, mean));
    const r = radii.reduce((s, d) => s + d, 0) / radii.length;
    const wobble = Math.sqrt(radii.reduce((s, d) => s + (d - r) ** 2, 0) / radii.length) / r;
    const longSide = Math.max(box.w, box.h), shortSide = Math.min(box.w, box.h);
    const aspect = longSide / shortSide;
    const place = surroundings(ctx.elements, box.c);
    const features = { shape: 'box', size: longSide, room: place.kind };

    const round = wobble < 0.07 && rectness < 0.84 && aspect < 1.3;
    const maybeRound = !round && wobble < 0.095 && rectness < 0.855 && aspect < 1.3;

    if (round || maybeRound) {
      const d = Math.max(FINE, G.roundTo(r * 2, FINE));
      const circle = { c: G.snapPoint(mean, FINE / 2), w: d, h: d, angle: 0 };
      const column = cand('column', 'Round column', boxEl('column', circle, true));
      const table = cand('table', 'Round table', boxEl('table', circle, true));
      features.shape = 'circle';
      features.size = d;
      if (maybeRound) {
        return {
          confident: false, question: 'Circle or square?', features,
          candidates: [column, table, cand('room', 'Square room', roomFromBox(box)), sketchCand(raw)],
        };
      }
      const wet = ['bathroom', 'kitchen'].includes(place.kind)
        ? [cand('sink', 'Round sink', boxEl('sink', { ...circle, style: 'round' }, true))] : [];
      if (d <= 0.6 && !wet.length) return { confident: true, features, candidates: [column, table, sketchCand(raw)] };
      return {
        confident: false, question: `A circle${whereText(place)}. What is it?`, features,
        candidates: [...wet, table, column, sketchCand(raw)],
      };
    }

    // an oval about as long again as it is wide is how most people draw a toilet
    if (rectness > 0.68 && rectness < 0.84 && aspect >= 1.3 && aspect <= 2.4 && longSide <= 2 && wobble > 0.08) {
      const fixture = (type, w, h) => boxEl(type, { c: box.c, w, h, angle: box.w > box.h ? box.angle + Math.PI / 2 : box.angle });
      return {
        confident: false, question: 'Is this a toilet?', features: { shape: 'oval', size: longSide, room: place.kind },
        candidates: [cand('toilet', 'Yes, a toilet', fixture('toilet', 0.4, 0.7)), cand('sink', 'Basin', fixture('sink', 0.45, 0.55)),
          ...(aspect > 1.7 ? [cand('bath', 'Bathtub', fixture('bath', 0.75, 1.7))] : []),
          cand('table', 'Oval table', boxEl('table', box, true)), sketchCand(raw)],
      };
    }

    const rectangular = rectness > 0.8 && v.length <= 6;

    if (rectangular) {
      // a sink picked for a square outline has a square bowl
      const squared = (list) => list.map((c) => (c.key === 'sink'
        ? { ...c, label: 'Square sink', elements: c.elements.map((e) => ({ ...e, style: 'square' })) } : c));
      const room = cand('room', 'Room', roomFromBox(box));
      const column = cand('column', 'Column', boxEl('column', box));
      // Inside a room, anything up to bed size is more likely a fixture than another room.
      if (shortSide >= (place.inside ? 2.2 : 1.8)) {
        return { confident: true, features, candidates: [room, ...squared(suggest(place, box, 3)), sketchCand(raw)] };
      }
      if (longSide <= 0.5 && !['bathroom', 'kitchen'].includes(place.kind)) {
        return { confident: true, features, candidates: [column, ...squared(suggest(place, box, 2)), sketchCand(raw)] };
      }
      const fixtures = squared(suggest(place, box));
      return {
        confident: false,
        question: `What is this${whereText(place)}?`,
        features,
        candidates: place.inside ? [...fixtures, room, sketchCand(raw)] : [room, ...fixtures, sketchCand(raw)],
      };
    }

    if (v.length >= 3 && v.length <= 12) {
      const poly = rectify(v);
      // every corner a right angle
      const square = poly.length >= 4 && poly.every((p, i) => {
        const a = G.sub(p, poly[(i + poly.length - 1) % poly.length]), b = G.sub(poly[(i + 1) % poly.length], p);
        return Math.abs(G.dot(G.unit(a), G.unit(b))) < 1e-6;
      });
      const room = cand('room', 'Room with this outline', roomFrom(poly));
      const candidates = [room, cand('rect', 'Plain rectangle room', roomFromBox(box)), sketchCand(raw)];
      features.shape = 'polygon';
      if (square && v.length >= 5 && shortSide >= 1.8) return { confident: true, features, candidates };
      return { confident: false, question: 'Is this the room outline you meant?', features, candidates };
    }

    return {
      confident: false,
      question: `Rough shape${whereText(place)}. Which is closest?`,
      features: { shape: 'blob', size: longSide, room: place.kind },
      candidates: [
        ...(aspect < 1.4 ? [cand('column', 'Round column', boxEl('column', box, true)),
          cand('table', 'Round table', boxEl('table', box, true))] : []),
        ...suggest(place, box, 3),
        ...(longSide <= 2 && !suggest(place, box, 3).some((c) => c.key === 'toilet')
          ? [cand('toilet', 'Toilet', boxEl('toilet', { c: box.c, w: 0.4, h: 0.7, angle: 0 }))] : []),
        cand('room', 'Rectangle room', roomFromBox(box)), sketchCand(raw)],
    };
  }

  function classify(raw, ctx) {
    const pts = G.resample(raw, 64);
    const length = G.pathLength(raw);
    const b = G.bbox(pts);
    const size = Math.hypot(b.w, b.h);
    const a = pts[0], z = pts[pts.length - 1];
    const gap = G.dist(a, z);
    const closed = gap < Math.max(ctx.tol, size * 0.22) && length > size * 2.1;

    if (closed) return classifyClosed(pts, raw, size, ctx);

    const maxOff = pts.reduce((m, p) => Math.max(m, G.projectOnSegment(p, a, z).distance), 0);
    if (gap / length > 0.9 && maxOff < gap * 0.1) return classifyLine(raw, ctx);

    const v = G.corners(pts, false, size);
    const circle = G.fitCircle(pts);
    if (circle && circle.error < 0.06) {
      const sweep = G.sweepAround(pts, circle.c);
      // A true arc turns steadily; an L-shape has one sharp corner far from the fit.
      if (Math.abs(sweep) > 0.8 && Math.abs(sweep) < 4.2) return classifyArc(pts, raw, circle, sweep, ctx);
    }

    if (v.length > 9) {
      const box = cleanBox(pts);
      return {
        confident: false,
        question: 'Lots of zig-zags here. What is it?',
        features: { shape: 'zigzag', size: Math.max(box.w, box.h) },
        candidates: [cand('stairs', 'Stairs', boxEl('stairs', box)), sketchCand(raw),
          cand('room', 'Rectangle room', roomFromBox(box))],
      };
    }

    const chain = cleanChain(v, ctx.walls, ctx.tol);
    const walls = cand('wall', v.length > 2 ? 'Separate walls' : 'Wall', wallsFrom(chain));

    // Almost closed: ask instead of guessing.
    if (v.length >= 4 && gap < size * 0.45 && length > size * 1.8) {
      const box = cleanBox(pts);
      return {
        confident: false,
        question: 'This shape is almost closed. Did you mean a room?',
        features: { shape: 'open-room', size: Math.max(box.w, box.h) },
        candidates: [cand('room', 'Yes, close it', roomFromBox(box)),
          cand('wall', 'No, leave it open', walls.elements), sketchCand(raw)],
      };
    }

    return { confident: true, features: { shape: 'chain', size }, candidates: [walls, sketchCand(raw)] };
  }

  /* ---------- memory of past answers ---------- */

  const similar = (a, b) => a.shape === b.shape && (a.room || '') === (b.room || '') && Math.abs(a.size - b.size) <= Math.max(0.3, a.size * 0.35);

  /* One matching past answer moves it to the top of the question;
     two in a row for similar strokes means it stops asking. */
  function recall(result, memory) {
    if (result.confident && result.features.shape !== 'line') return result;
    const past = memory.filter((m) => similar(result.features, m)).slice(-2);
    if (!past.length) return result;
    const key = past[past.length - 1].key;
    const index = result.candidates.findIndex((c) => c.key === key);
    if (index < 0) return result;
    const sure = past.length === 2 && past[0].key === key && key !== 'sketch';
    // A plain line stays a wall unless the user has clearly said otherwise.
    if (result.confident && !sure) return result;
    const candidates = result.candidates.slice();
    candidates.unshift(...candidates.splice(index, 1));
    return { ...result, candidates, confident: result.confident || sure, remembered: sure };
  }

  function recognize(raw, options = {}) {
    const scale = options.scale || 60; // screen pixels per metre
    GRID = options.step || 0.1;
    FINE = Math.min(GRID, options.fine || 0.1);
    PULL = options.pull === undefined ? 0.5 : options.pull;
    EASE = options.ease === undefined ? 1 : options.ease;
    const ctx = {
      elements: options.elements || [],
      walls: M.wallSegments(options.elements || []),
      tol: Math.min(0.5, 16 / scale) * Math.max(0.5, EASE),
    };
    if (raw.length < 2 || G.pathLength(raw) * scale < 12) return null;
    return recall(classify(raw, ctx), options.memory || []);
  }

  const Recognizer = { recognize };
  if (node) module.exports = Recognizer;
  else root.Recognizer = Recognizer;
})(this);
