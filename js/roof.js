/* A roof over the floors as drawn: hip, gable, shed or flat. Nothing is kept in the plan but the choice of roof; the
   faces are worked out from the rooms each time. It is a shape for looking at and for drawings. It says nothing
   about framing, snow load, drainage or attic ventilation.

   Each storey is roofed where no storey stands on it. That area is split into the largest rectangles that fit in
   it, each gets its own hip or gable roof, and whatever lies inside a neighbour's roof is cut away, which is how
   the valleys and cross gables come out. A rectangle's side that meets an upper storey gets no slope, so a garage
   roof falls away from the house. Only square-cornered outlines (at any angle on the page) can be roofed.

   Faces are { kind: 'slope' | 'gable' | 'flat', level, facing, pts: [{ x, y, z }], edges: [[a, b]] }, with x and y
   as on the plan and z the height above grade, all in metres. `facing` is the way on the plan the face looks out
   (nought for a flat roof) and `edges` are the lines worth drawing. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const Fl = need('./floors.js', 'Floors');

  const TYPES = ['hip', 'gable', 'shed', 'flat'];
  const FALLS = ['bottom', 'top', 'left', 'right']; // the side of the plan a shed roof runs down to
  const RIDGES = ['auto', 'across', 'down'];
  /* Roofing colours: as built in 3D, and as filled on an elevation. The first is the usual one. */
  const COLOURS = {
    weathered: ['#5b5650', '#8b857c'], charcoal: ['#3f4043', '#6f7074'], black: ['#2b2b2d', '#55565a'],
    brown: ['#6e4f3a', '#98755a'], red: ['#8a4436', '#b0685a'], green: ['#4d5a47', '#76856d'], blue: ['#46566a', '#6c7f96'],
  };
  const PITCHES = [3, 4, 5, 6, 8, 10, 12]; // rise in twelve
  const EPS = 1e-6, TIE = 1e-5, SNAP = 0.05;

  /* The saved choice, or null for no roof. */
  function clean(data) {
    if (!data || typeof data !== 'object' || !TYPES.includes(data.type)) return null;
    const within = (v, lo, hi, usual) => (Number.isFinite(v) && v >= lo && v <= hi ? v : usual);
    const out = { type: data.type, pitch: within(data.pitch, 1, 18, 6), overhang: within(data.overhang, 0, 1.2, 0.4) };
    // the other choices are kept only where they differ from the usual, and only where they mean something
    if (data.type === 'shed') out.falls = FALLS.includes(data.falls) ? data.falls : 'bottom';
    if (data.type === 'gable' && data.ridge !== 'auto' && RIDGES.includes(data.ridge)) out.ridge = data.ridge;
    if (data.colour !== 'weathered' && Object.prototype.hasOwnProperty.call(COLOURS, data.colour)) out.colour = data.colour;
    return out;
  }

  /* ---------- the flat geometry: cutting convex polygons by straight lines ---------- */

  // keep the side of [a, b, c] where a·x + b·y + c >= 0
  function clip(poly, [a, b, c]) {
    const out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], dp = a * p.x + b * p.y + c, dq = a * q.x + b * q.y + c;
      if (dp >= -EPS) out.push(p);
      if ((dp > EPS && dq < -EPS) || (dp < -EPS && dq > EPS)) {
        const t = dp / (dp - dq);
        out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      }
    });
    return out;
  }
  const size = (poly) => Math.abs(poly.reduce((s, p, i) => s + G.cross(p, poly[(i + 1) % poly.length]), 0) / 2);
  const real = (poly) => poly.length > 2 && size(poly) > 1e-5;

  /* The pieces of a convex polygon left outside the region where every line of `halves` is satisfied. */
  function subtract(poly, halves) {
    const out = [];
    let rest = poly;
    for (const h of halves) {
      const outside = clip(rest, [-h[0], -h[1], -h[2]]);
      if (real(outside)) out.push(outside);
      rest = clip(rest, h);
      if (!real(rest)) return [poly]; // they never met: keep it whole, not in slivers
    }
    return out;
  }

  /* ---------- the area to be roofed, as rectangles ---------- */

  const roomsOf = (floor) => floor.elements.filter((e) => e.type === 'room' && !e.zone && e.pts);
  const turned = (p, c, s) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c });

  /* The turn that squares the longest walls to the page. */
  function squareTurn(rings) {
    let best = null;
    for (const r of rings) {
      r.forEach((a, i) => {
        const b = r[(i + 1) % r.length], length = G.dist(a, b);
        if (!best || length > best.length + 0.001) best = { length, angle: Math.atan2(b.y - a.y, b.x - a.x) };
      });
    }
    const quarter = Math.PI / 2;
    return best ? best.angle - Math.round(best.angle / quarter) * quarter : 0;
  }

  const square = (ring) => ring.every((a, i) => {
    const b = ring[(i + 1) % ring.length];
    return Math.abs(a.x - b.x) < SNAP || Math.abs(a.y - b.y) < SNAP;
  });

  // grid lines, those closer than a wall's thickness counted as one
  function marks(values, within) {
    const out = [];
    for (const v of [...values].sort((a, b) => a - b)) if (!out.length || v - out[out.length - 1] > within) out.push(v);
    return out;
  }

  /* The maximal rectangles of the cells that are wanted. */
  function rectangles(wanted, wide, deep) {
    const found = [];
    for (let j0 = 0; j0 < deep; j0++) {
      const open = new Array(wide).fill(true);
      for (let j1 = j0; j1 < deep; j1++) {
        for (let i = 0; i < wide; i++) open[i] = open[i] && wanted[j1][i];
        for (let i = 0; i < wide;) {
          if (!open[i]) { i++; continue; }
          let k = i;
          while (k + 1 < wide && open[k + 1]) k++;
          found.push([i, j0, k + 1, j1 + 1]);
          i = k + 1;
        }
      }
    }
    return found.filter((r, a) => !found.some((o, b) => a !== b && o[0] <= r[0] && o[1] <= r[1] && o[2] >= r[2] && o[3] >= r[3]));
  }

  /* A space shut in by rooms (a stairwell, a shaft, a sliver nobody named) is part of the house, not a hole in its
     roof: whatever cannot be reached from outside counts as inside. */
  function filled(cells) {
    const deep = cells.length, wide = cells[0].length, out = cells.map((row) => row.map(() => false)), next = [];
    const reach = (i, j) => { if (i >= 0 && j >= 0 && i < wide && j < deep && !cells[j][i] && !out[j][i]) { out[j][i] = true; next.push([i, j]); } };
    for (let i = 0; i < wide; i++) { reach(i, 0); reach(i, deep - 1); }
    for (let j = 0; j < deep; j++) { reach(0, j); reach(wide - 1, j); }
    while (next.length) {
      const [i, j] = next.pop();
      reach(i - 1, j); reach(i + 1, j); reach(i, j - 1); reach(i, j + 1);
    }
    return cells.map((row, j) => row.map((v, i) => !out[j][i]));
  }

  /* The rectangles of one storey that nothing stands on, each with the sides that meet an upper storey. */
  function uncovered(rings, over, wall) {
    const all = [...rings, ...over];
    const xs = marks(all.flatMap((r) => r.map((p) => p.x)), wall), ys = marks(all.flatMap((r) => r.map((p) => p.y)), wall);
    if (xs.length < 2 || ys.length < 2) return [];
    const middle = (list, i) => (list[i] + list[i + 1]) / 2;
    const inside = (list) => ys.slice(1).map((_, j) => xs.slice(1).map((__, i) => list.some((r) => G.pointInPolygon({ x: middle(xs, i), y: middle(ys, j) }, r))));
    const mine = filled(inside(rings)), upper = filled(inside(over));
    const wanted = mine.map((row, j) => row.map((v, i) => v && !upper[j][i]));
    const covered = (i, j) => !!(upper[j] && upper[j][i]);
    return rectangles(wanted, xs.length - 1, ys.length - 1).map(([i0, j0, i1, j1]) => {
      const range = (from, to) => Array.from({ length: to - from }, (_, k) => from + k);
      return {
        x0: xs[i0], y0: ys[j0], x1: xs[i1], y1: ys[j1],
        house: {
          left: range(j0, j1).some((j) => covered(i0 - 1, j)), right: range(j0, j1).some((j) => covered(i1, j)),
          top: range(i0, i1).some((i) => covered(i, j0 - 1)), bottom: range(i0, i1).some((i) => covered(i, j1)),
        },
      };
    });
  }

  /* ---------- an outline with angled walls ---------- */

  /* The smallest outline without dents round every corner of the rooms. */
  function hull(points) {
    const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
    const half = (list) => list.reduce((out, p) => {
      while (out.length > 1 && G.cross(G.sub(out[out.length - 1], out[out.length - 2]), G.sub(p, out[out.length - 2])) <= 1e-9) out.pop();
      out.push(p);
      return out;
    }, []).slice(0, -1);
    return [...half(sorted), ...half([...sorted].reverse())];
  }

  // whether the rooms fill that outline: an L or a notched plan with an angled wall does not
  function fills(outline, rings) {
    const xs = outline.map((p) => p.x), ys = outline.map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
    let within = 0, covered = 0;
    for (let i = 0; i < 40; i++) {
      for (let j = 0; j < 40; j++) {
        const p = { x: x0 + ((Math.max(...xs) - x0) * (i + 0.5)) / 40, y: y0 + ((Math.max(...ys) - y0) * (j + 0.5)) / 40 };
        if (!G.pointInPolygon(p, outline)) continue;
        within++;
        if (rings.some((r) => G.pointInPolygon(p, r))) covered++;
      }
    }
    return within > 0 && covered / within > 0.97;
  }

  /* A hip roof over an outline without dents: one plane rising from each wall, the lowest of them showing. */
  function overPolygon(wall, { type, rise, overhang }, z0) {
    const way = wall.reduce((t, p, i) => t + G.cross(p, wall[(i + 1) % wall.length]), 0) > 0 ? 1 : -1;
    const halves = (ring) => ring.map((a, i) => {
      const u = G.unit(G.sub(ring[(i + 1) % ring.length], a)), n = { x: -u.y * way, y: u.x * way }; // inward
      return [n.x, n.y, -(n.x * a.x + n.y * a.y)];
    });
    const eave = overhang ? grown(wall, overhang) : wall;
    const planes = type === 'flat' ? [[0, 0, z0 + 0.12]] : halves(wall).map(([a, b, c]) => [a * rise, b * rise, c * rise + z0]);
    return { poly: eave, halves: halves(eave), z0, planes, gables: [] };
  }

  /* ---------- one rectangle's roof ---------- */

  /* The solid under the roof of one rectangle: its footprint with the eaves, the sloping planes z = a·x + b·y + c
     over it, and the upright gable ends. `out` is how far the walls are beyond the room lines. */
  function solid(rect, { type, rise, overhang, falls, ridge }, z0, out) {
    const h = rect.house;
    // the wall face, and the eave beyond it; neither where the house carries on upward
    const x0 = rect.x0 - (h.left ? 0 : out), x1 = rect.x1 + (h.right ? 0 : out);
    const y0 = rect.y0 - (h.top ? 0 : out), y1 = rect.y1 + (h.bottom ? 0 : out);
    const box = { x0: h.left ? x0 : x0 - overhang, x1: h.right ? x1 : x1 + overhang, y0: h.top ? y0 : y0 - overhang, y1: h.bottom ? y1 : y1 + overhang };
    const sides = { left: [rise, 0, z0 - rise * x0], right: [-rise, 0, z0 + rise * x1], top: [0, rise, z0 - rise * y0], bottom: [0, -rise, z0 + rise * y1] };
    if (type === 'flat') return { box, z0, planes: [[0, 0, z0 + 0.12]], gables: [] };
    // the ridge runs the long way, unless one long side is against the house and the roof leans on it
    let alongX = x1 - x0 >= y1 - y0;
    if (h.top !== h.bottom && !h.left && !h.right) alongX = false;
    if (h.left !== h.right && !h.top && !h.bottom) alongX = true;
    if (ridge) alongX = ridge === 'across';
    if (type === 'shed') {
      const opposite = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };
      // down to the side chosen; away from the house instead where that side is against it
      const down = [falls, opposite[falls], 'bottom', 'top', 'left', 'right'].find((s) => !h[s]);
      if (!down) return { box, z0, planes: [[0, 0, z0 + 0.12]], gables: [] };
      const every = { left: ['x', x0, y0, y1, -1], right: ['x', x1, y0, y1, 1], top: ['y', y0, x0, x1, -1], bottom: ['y', y1, x0, x1, 1] };
      // the two sides that slope, and the tall wall at the high side
      const gables = Object.keys(every).filter((name) => name !== down && !h[name]).map((name) => {
        const [axis, at, from, to, way] = every[name];
        return { axis, at, from, to, out: way };
      });
      return { box, z0, planes: [sides[down]], gables };
    }
    const slopes = type === 'hip' ? ['left', 'right', 'top', 'bottom'] : alongX ? ['top', 'bottom'] : ['left', 'right'];
    let used = slopes.filter((s) => !h[s]);
    if (!used.length) used = ['left', 'right', 'top', 'bottom'].filter((s) => !h[s]);
    if (!used.length) return { box, z0, planes: [[0, 0, z0 + 0.12]], gables: [] };
    const gables = [];
    if (type === 'gable') {
      // ends square to the ridge, standing on the wall faces
      const ends = used.every((s) => s === 'top' || s === 'bottom') ? [['left', 'x', x0, y0, y1], ['right', 'x', x1, y0, y1]]
        : used.every((s) => s === 'left' || s === 'right') ? [['top', 'y', y0, x0, x1], ['bottom', 'y', y1, x0, x1]] : [];
      for (const [name, axis, at, from, to] of ends) if (!h[name]) gables.push({ axis, at, from, to, out: name === 'left' || name === 'top' ? -1 : 1 });
    }
    return { box, z0, planes: used.map((s) => sides[s]), gables };
  }

  const bounds = (b) => [[1, 0, -b.x0], [-1, 0, b.x1], [0, 1, -b.y0], [0, -1, b.y1]];
  const corners = (b) => [{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }];
  const zOn = (plane, p) => plane[0] * p.x + plane[1] * p.y + plane[2];

  const unit = (x, y) => { const l = Math.hypot(x, y); return l ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
  // without the points that lie on a straight side
  const tidy = (poly) => poly.filter((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length];
    return G.dist(a, p) > 0.001 && Math.abs(G.cross(G.sub(p, a), G.sub(b, a))) > 1e-6;
  });

  /* The faces of all the solids of one storey, with what is inside a neighbour taken off. */
  function shell(solids, level) {
    const faces = [];
    solids.forEach((one, i) => {
      // sloping faces: where this plane is the lowest of its own solid
      for (const plane of one.planes) {
        let poly = one.poly || corners(one.box);
        for (const other of one.planes) {
          if (other !== plane) poly = clip(poly, [other[0] - plane[0], other[1] - plane[1], other[2] - plane[2]]);
        }
        let pieces = real(poly) ? [poly] : [];
        solids.forEach((by, j) => {
          if (i === j) return;
          // hidden where it is under every plane of the other; where they lie flush, the earlier one is kept
          const slack = j < i ? TIE : -TIE;
          const under = [...(by.halves || bounds(by.box)), ...by.planes.map((q) => [q[0] - plane[0], q[1] - plane[1], q[2] - plane[2] + slack])];
          pieces = pieces.flatMap((p) => subtract(p, under));
        });
        for (const p of pieces) faces.push({ kind: plane[0] || plane[1] ? 'slope' : 'flat', level, facing: unit(-plane[0], -plane[1]), key: plane.map((v) => v.toFixed(3)).join(), flat: p, to3: (q) => ({ x: q.x, y: q.y, z: zOn(plane, q) }) });
      }
      // gable ends: in (distance along the wall, height)
      for (const g of one.gables) {
        const at = (s) => (g.axis === 'x' ? { x: g.at, y: s } : { x: s, y: g.at });
        const line = (q) => (g.axis === 'x' ? [q[1], q[0] * g.at + q[2]] : [q[0], q[1] * g.at + q[2]]); // z = m·s + k
        let poly = [{ x: g.from, y: one.z0 }, { x: g.to, y: one.z0 }, { x: g.to, y: one.z0 + 50 }, { x: g.from, y: one.z0 + 50 }];
        for (const q of one.planes) { const [m, k] = line(q); poly = clip(poly, [m, -1, k]); }
        let pieces = real(poly) ? [poly] : [];
        solids.forEach((by, j) => {
          if (i === j) return;
          if (by.poly) return; // an angled roof is a storey's only one
          const b = by.box, fixed = g.at, lo = g.axis === 'x' ? b.x0 : b.y0, hi = g.axis === 'x' ? b.x1 : b.y1;
          const slack = j < i ? TIE : -TIE;
          if (fixed < lo - slack || fixed > hi + slack) return;
          const [s0, s1] = g.axis === 'x' ? [b.y0, b.y1] : [b.x0, b.x1];
          const under = [[1, 0, -s0], [-1, 0, s1], ...by.planes.map((q) => { const [m, k] = line(q); return [m, -1, k + slack]; })];
          pieces = pieces.flatMap((p) => subtract(p, under));
        });
        for (const p of pieces) faces.push({ kind: 'gable', level, facing: g.axis === 'x' ? unit(g.out, 0) : unit(0, g.out), key: `${g.axis}${g.at.toFixed(3)}`, flat: p, to3: (q) => ({ ...at(q.x), z: q.y }) });
      }
    });
    return faces;
  }

  /* The edges to draw: not those where a face was merely cut in two and carries straight on. */
  function inked(face, faces) {
    const same = faces.filter((f) => f !== face && f.key === face.key);
    const out = [];
    const way = face.flat.reduce((s, p, i) => s + G.cross(p, face.flat[(i + 1) % face.flat.length]), 0) > 0 ? 1 : -1;
    face.flat.forEach((a, i) => {
      const b = face.flat[(i + 1) % face.flat.length], length = G.dist(a, b);
      if (length < 0.01) return;
      const n = { x: (way * (b.y - a.y)) / length, y: (-way * (b.x - a.x)) / length };
      // inked unless another face of the same plane lies just outside it, all the way along
      const carriesOn = [0.2, 0.5, 0.8].every((t) => {
        const p = { x: a.x + (b.x - a.x) * t + n.x * 0.004, y: a.y + (b.y - a.y) * t + n.y * 0.004 };
        return same.some((f) => G.pointInPolygon(p, f.flat));
      });
      if (!carriesOn) out.push([face.to3(a), face.to3(b)]);
    });
    return out;
  }

  /* ---------- the whole roof ---------- */

  const seen = new WeakMap();
  function build(floors, settings, usual = 0.14) {
    const roof = clean(settings), none = { faces: [], top: 0, notes: [] };
    if (!roof || !floors.length) return none;
    const ground = Math.max(0, floors.findIndex((f) => f.id === Fl.GROUND));
    const above = floors.slice(ground);
    const at = Fl.levels(floors);
    const stamp = JSON.stringify([roof, usual, above.map((f, i) => [f.height, at[ground + i]])]);
    const had = seen.get(above[0].elements);
    if (had && had.stamp === stamp && had.key.length === above.length && had.key.every((e, i) => e === above[i].elements)) return had.value;
    const rings = above.map((f) => roomsOf(f).map((r) => M.ring(r)).filter((r) => r.length > 2));
    const turn = squareTurn(rings.flat());
    const c = Math.cos(turn), s = Math.sin(turn);
    const level = rings.map((list) => list.map((r) => r.map((p) => turned(p, c, -s))));
    const set = { type: roof.type, rise: roof.pitch / 12, overhang: roof.overhang, falls: roof.falls, ridge: roof.ridge };
    const faces = [], notes = [];
    level.forEach((list, i) => {
      const k = ground + i, floor = floors[k];
      const good = list.filter(square);
      if (good.length < list.length) {
        // angled walls: where nothing stands on this storey and the rooms make an outline without dents, it is roofed
        // from every wall
        const wall = Math.max(usual, 0.05), fat = list.map((r) => grown(r, wall / 2 + 0.01));
        const outline = hull(fat.flat());
        if (!(level[i + 1] || []).length && outline.length > 2 && fills(outline, fat)) {
          if (roof.type === 'gable' || roof.type === 'shed') notes.push(`${floor.name}: with angled walls the roof is drawn as a hip.`);
          faces.push(...shell([overPolygon(outline, set, at[k] + floor.height + 0.02)], k));
          return;
        }
        notes.push(`${floor.name}: rooms with angled walls are left without a roof.`);
      }
      if (!good.length) return;
      const wall = Math.max(usual, 0.05);
      const over = (level[i + 1] || []).filter(square);
      const z0 = at[k] + floor.height + 0.02;
      // walls stand half their thickness outside the room lines; rooms side by side leave a wall-wide gap
      const fat = (r) => grown(r, wall / 2 + 0.01);
      const rects = uncovered(good.map(fat), over.map(fat), wall / 2);
      faces.push(...shell(rects.map((r) => solid(r, set, z0, 0)), k));
    });
    for (const f of faces) f.flat = tidy(f.flat);
    const back = (p) => ({ ...turned(p, c, s), z: p.z });
    const done = faces.filter((f) => real(f.flat)).map((f) => ({
      kind: f.kind, level: f.level, facing: turned(f.facing, c, s),
      pts: f.flat.map((p) => back(f.to3(p))),
      edges: inked(f, faces).map((edge) => edge.map(back)),
    }));
    const value = { faces: done, top: done.reduce((t, f) => Math.max(t, ...f.pts.map((p) => p.z)), 0), notes };
    seen.set(above[0].elements, { stamp, key: above.map((f) => f.elements), value });
    return value;
  }

  /* A square-cornered ring moved outward by `by`, so that rooms either side of a wall touch. */
  function grown(ring, by) {
    const way = ring.reduce((t, p, i) => t + G.cross(p, ring[(i + 1) % ring.length]), 0) > 0 ? 1 : -1;
    const lines = ring.map((a, i) => {
      const u = G.unit(G.sub(ring[(i + 1) % ring.length], a)), n = { x: u.y * way, y: -u.x * way };
      return { p: { x: a.x + n.x * by, y: a.y + n.y * by }, u };
    });
    return lines.map((line, i) => {
      const before = lines[(i + lines.length - 1) % lines.length], den = G.cross(before.u, line.u);
      if (Math.abs(den) < 1e-6) return line.p;
      const t = G.cross(G.sub(line.p, before.p), line.u) / den;
      return { x: before.p.x + before.u.x * t, y: before.p.y + before.u.y * t };
    });
  }

  const Roof = { TYPES, PITCHES, clean, build, rectangles, subtract, COLOURS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Roof;
  else root.Roof = Roof;
})(this);
