/* The ground over the whole lot, as one height field that 3D, walking, elevations, sections and the site plan all
   read. See TERRAIN.md. Two things shape it: the property's spot levels (`lot.grades`, kept in lot coordinates, so
   they stay where they are when the house moves) and the pieces drawn with the house. A plan with neither keeps the
   ground described by `grade` alone. Nothing here is stored: it is worked out from the plan. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const M = need('./model.js', 'Model');
  const W = need('./walls.js', 'Walls');
  const Fl = need('./floors.js', 'Floors');
  const Grade = need('./grade.js', 'Grade');

  const LIMIT = 8, CELLS = 12000, FINEST = 0.35;
  const level = (v) => (Number.isFinite(v) ? Math.max(-LIMIT, Math.min(LIMIT, v)) : 0);

  const turn = (el, x, y) => {
    const c = Math.cos(el.angle || 0), s = Math.sin(el.angle || 0);
    return { x: el.c.x + x * c - y * s, y: el.c.y + x * s + y * c };
  };
  const rect = (el) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => turn(el, (x * el.w) / 2, (y * el.h) / 2));
  const within = (p, ring) => ring.reduce((odd, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return (a.y > p.y) !== (b.y > p.y) && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !odd : odd;
  }, false);
  const nearest = (p, rings) => {
    let d = Infinity, q = p;
    for (const ring of rings) ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], dx = b.x - a.x, dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const at = { x: a.x + dx * t, y: a.y + dy * t }, far = Math.hypot(p.x - at.x, p.y - at.y);
      if (far < d) { d = far; q = at; }
    });
    return { d, q };
  };
  const side = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  const crosses = (p, q, walls) => walls.some(([a, b]) => side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0);

  /* ---------- the property ---------- */

  const TILE = 0.005; // a level this near the usual one leaves the ground flat
  const rad = (deg) => ((deg || 0) * Math.PI) / 180;
  const about = (p, deg) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }; };
  const toLot = (house, p) => { const q = about(p, house.turn); return { x: q.x + (house.x || 0), y: q.y + (house.y || 0) }; };
  const toPlan = (house, p) => about({ x: p.x - (house.x || 0), y: p.y - (house.y || 0) }, -(house.turn || 0));

  /* The property's spot levels, measured from its reference: lot coordinates, `was` existing and `to` proposed
     (existing where none is proposed). Levels more than the limit from the reference are left out. */
  function spots(lot) {
    const datum = lot && Number.isFinite(lot.datum) ? lot.datum : 0;
    const from = (v) => (Number.isFinite(v) && Math.abs(v - datum) <= LIMIT ? Math.round((v - datum) * 1000) / 1000 : null);
    return ((lot && Array.isArray(lot.grades) && lot.grades) || []).filter((g) => g && Number.isFinite(g.x) && Number.isFinite(g.y)).slice(0, 200)
      .map((g) => ({ x: g.x, y: g.y, was: from(g.was), to: from(g.to) ?? from(g.was) }));
  }

  /* A smooth surface through points {x, y, z}, which carries a steady slope on past them (a thin plate spline).
     It never goes above the highest or below the lowest level given. */
  function surface(points) {
    const pts = [];
    for (const p of points) {
      const near = pts.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.1);
      if (near) near.z = (near.z + p.z) / 2; else pts.push({ ...p });
    }
    if (!pts.length) return null;
    const low = Math.min(...pts.map((p) => p.z)), high = Math.max(...pts.map((p) => p.z));
    if (high - low < 1e-6) return () => low;
    const mx = pts.reduce((t, p) => t + p.x, 0) / pts.length, my = pts.reduce((t, p) => t + p.y, 0) / pts.length;
    let xx = 0, xy = 0, yy = 0;
    for (const p of pts) { xx += (p.x - mx) ** 2; xy += (p.x - mx) * (p.y - my); yy += (p.y - my) ** 2; }
    const lean = Math.atan2(2 * xy, xx - yy) / 2, c = Math.cos(lean), s = Math.sin(lean);
    const across = pts.reduce((t, p) => t + (-(p.x - mx) * s + (p.y - my) * c) ** 2, 0);
    const flat = across < (xx + yy) * 1e-4; // all in one line: nothing is said about the ground either side of it
    const basis = (x, y) => (flat ? [1, (x - mx) * c + (y - my) * s] : [1, x - mx, y - my]);
    const bend = (d2) => (d2 > 1e-12 ? 0.5 * d2 * Math.log(d2) : 0);
    const n = pts.length, k = basis(0, 0).length, size = n + k;
    const A = Array.from({ length: size }, () => new Float64Array(size + 1));
    pts.forEach((p, i) => {
      pts.forEach((q, j) => { A[i][j] = bend((p.x - q.x) ** 2 + (p.y - q.y) ** 2); });
      basis(p.x, p.y).forEach((v, j) => { A[i][n + j] = v; A[n + j][i] = v; });
      A[i][size] = p.z;
    });
    for (let col = 0; col < size; col++) {
      let best = col;
      for (let r = col + 1; r < size; r++) if (Math.abs(A[r][col]) > Math.abs(A[best][col])) best = r;
      [A[col], A[best]] = [A[best], A[col]];
      if (Math.abs(A[col][col]) < 1e-12) continue;
      for (let r = col + 1; r < size; r++) {
        const f = A[r][col] / A[col][col];
        if (f) for (let j = col; j <= size; j++) A[r][j] -= f * A[col][j];
      }
    }
    const w = new Float64Array(size);
    for (let r = size - 1; r >= 0; r--) {
      let sum = A[r][size];
      for (let j = r + 1; j < size; j++) sum -= A[r][j] * w[j];
      w[r] = Math.abs(A[r][r]) < 1e-12 ? 0 : sum / A[r][r];
    }
    return (x, y) => {
      let z = 0;
      for (let i = 0; i < n; i++) z += w[i] * bend((x - pts[i].x) ** 2 + (y - pts[i].y) ** 2);
      basis(x, y).forEach((v, j) => { z += w[n + j] * v; });
      return Math.max(low, Math.min(high, z));
    };
  }

  const surfaces = new Map();
  /* The property's own ground as a function of a place on the plan, existing ('was') or proposed ('to'); null where
     no level differs from the reference, so that such plans are drawn as before. */
  function land(lot, which = 'to') {
    const all = spots(lot);
    if (!lot || !lot.house || !all.some((g) => Math.abs(g.was || 0) >= TILE || Math.abs(g.to || 0) >= TILE)) return null;
    const pts = all.filter((g) => g[which] !== null).map((g) => ({ x: g.x, y: g.y, z: g[which] }));
    const key = JSON.stringify(pts);
    if (!surfaces.has(key)) { if (surfaces.size > 4) surfaces.clear(); surfaces.set(key, surface(pts)); }
    const f = surfaces.get(key);
    if (!f) return null;
    const at = (p) => { const q = toLot(lot.house, p); return f(q.x, q.y); };
    at.key = `${key}${JSON.stringify(lot.house)}`;
    return at;
  }

  /* The ground against the house: as set on the house where it has been, and otherwise read from the property, so
     that a house moved across a slope meets the ground where it now stands. */
  function against(floors, lot, grade) {
    const own = Grade.clean(grade);
    if (own) return own;
    const f = land(lot), around = f && Grade.box(floors);
    if (!around) return null;
    const { x0, y0, x1, y1 } = around, mix = (a, b, t) => a + (b - a) * t;
    const ends = { top: [[x0, y0], [x1, y0]], right: [[x1, y0], [x1, y1]], bottom: [[x0, y1], [x1, y1]], left: [[x0, y0], [x0, y1]] };
    const read = (x, y) => f({ x, y });
    return Grade.clean({ tl: read(x0, y0), tr: read(x1, y0), br: read(x1, y1), bl: read(x0, y1),
      points: Object.entries(ends).flatMap(([name, [a, b]]) => [0.25, 0.5, 0.75].map((t) => ({ side: name, t, z: read(mix(a[0], b[0], t), mix(a[1], b[1], t)) }))) });
  }

  /* When the house is set somewhere else on the lot, the pieces that belong to the land stay where they are on it:
     their places on the plan are carried the other way. */
  const OF_LAND = ['levelpoint', 'terrace', 'retainwall', 'retainbed'];
  const onLand = (el) => el.type === 'furniture' && OF_LAND.includes(el.style) && el.tied !== 'house';
  function keepOnLand(elements, from, to) {
    const spin = rad((from.turn || 0) - (to.turn || 0));
    if (Math.abs(spin) < 1e-9 && Math.abs((from.x || 0) - (to.x || 0)) < 1e-9 && Math.abs((from.y || 0) - (to.y || 0)) < 1e-9) return elements;
    if (!elements.some(onLand)) return elements;
    const round = (v) => Math.round(v * 10000) / 10000;
    return elements.map((el) => {
      if (!onLand(el)) return el;
      const c = toPlan(to, toLot(from, el.c));
      return { ...el, c: { x: round(c.x), y: round(c.y) }, angle: Math.round(((el.angle || 0) + spin) * 1e6) / 1e6 };
    });
  }

  function solve({ rings, marks, walls, grade, around, usual, base, spotted, edge }) {
    const points = marks.points, flats = marks.terraces.map((t) => ({ ring: rect(t), z: level(t.level) }));
    const given = [...points.map((p) => level(p.level)), ...flats.map((f) => f.z)];
    const lowest = Math.min(Grade.lowest(grade), ...given), highest = Math.max(Grade.highest(grade), ...given);
    const all = [...rings.flat(), ...points.map((p) => p.c), ...flats.flatMap((f) => f.ring), ...walls.flat(), ...edge];
    // wide enough that the way back to the usual level at the edge is no steeper than one in two
    const margin = base ? 2 : Math.max(4, Math.max(highest, -lowest) * 2);
    const x0 = Math.min(...all.map((p) => p.x)) - margin, y0 = Math.min(...all.map((p) => p.y)) - margin;
    const wide = Math.max(...all.map((p) => p.x)) + margin - x0, deep = Math.max(...all.map((p) => p.y)) + margin - y0;
    const cell = Math.max(FINEST, Math.sqrt((wide * deep) / CELLS));
    const nx = Math.ceil(wide / cell) + 1, ny = Math.ceil(deep / cell) + 1;
    const z = new Float64Array(nx * ny), held = new Uint8Array(nx * ny);
    const place = (i) => ({ x: x0 + (i % nx) * cell, y: y0 + Math.floor(i / nx) * cell });
    // over the property's own ground, what is solved for is how far the house and its pieces change it
    const ground = (p) => (base ? base(p) : 0);
    const hold = (i, v) => { z[i] = v - ground(place(i)); held[i] = 1; };
    for (let i = 0; i < z.length; i++) {
      const p = place(i), inside = rings.some((r) => within(p, r)), near = rings.length ? nearest(p, rings) : null;
      if (grade && near && (inside || near.d < cell)) { hold(i, Grade.at(grade, around, near.q)); continue; }
      const flat = flats.find((f) => within(p, f.ring));
      if (flat) hold(i, flat.z);
      else if (i % nx === 0 || i % nx === nx - 1 || i < nx || i >= nx * (ny - 1)) hold(i, ground(p)); // the streets and lots around
    }
    // a point holds the small patch under its marker, so that reading the height there gives what was typed
    for (const p of points) {
      if (rings.some((r) => within(p.c, r))) continue;
      const reach = Math.max(cell * 1.5, (p.w || 0) / 2), at = level(p.level);
      for (let j = Math.floor((p.c.y - reach - y0) / cell); j <= Math.ceil((p.c.y + reach - y0) / cell); j++) {
        for (let i = Math.floor((p.c.x - reach - x0) / cell); i <= Math.ceil((p.c.x + reach - x0) / cell); i++) {
          const k = j * nx + i, q = place(k);
          if (i >= 0 && j >= 0 && i < nx && j < ny && Math.hypot(q.x - p.c.x, q.y - p.c.y) <= reach && !rings.some((r) => within(q, r))) hold(k, at);
        }
      }
    }
    // the property's spot levels stand, whatever is graded around them
    for (const s of spotted) {
      const reach = cell * 1.5;
      for (let j = Math.floor((s.y - reach - y0) / cell); j <= Math.ceil((s.y + reach - y0) / cell); j++) {
        for (let i = Math.floor((s.x - reach - x0) / cell); i <= Math.ceil((s.x + reach - x0) / cell); i++) {
          const k = j * nx + i;
          if (i >= 0 && j >= 0 && i < nx && j < ny && !held[k] && Math.hypot(place(k).x - s.x, place(k).y - s.y) <= reach) hold(k, ground(place(k)));
        }
      }
    }
    // which neighbours each free place is averaged with: none across a retaining wall
    const links = [];
    for (let i = 0; i < z.length; i++) {
      if (held[i]) continue;
      const p = place(i);
      links.push([i, [i - 1, i + 1, i - nx, i + nx].filter((j) => !crosses(p, place(j), walls))]);
    }
    // over-relaxation, which settles in far fewer passes than plain averaging
    for (let pass = 0; pass < 500; pass++) {
      let moved = 0;
      for (const [i, near] of links) {
        if (!near.length) continue;
        let sum = 0;
        for (const j of near) sum += z[j];
        const step = (sum / near.length - z[i]) * 1.9;
        z[i] += step;
        moved = Math.max(moved, Math.abs(step));
      }
      if (moved < 0.002) break;
    }
    // over-relaxing can overshoot by a hair
    let down = 0, up = 0;
    for (let i = 0; i < z.length; i++) if (held[i]) { down = Math.min(down, z[i]); up = Math.max(up, z[i]); }
    for (let i = 0; i < z.length; i++) z[i] = Math.max(down, Math.min(up, z[i])) + ground(place(i));
    let bottom = lowest, top = highest;
    if (base) { bottom = Infinity; top = -Infinity; for (const v of z) { bottom = Math.min(bottom, v); top = Math.max(top, v); } }

    function at(p) {
      const u = (p.x - x0) / cell, v = (p.y - y0) / cell, i = Math.floor(u), j = Math.floor(v);
      if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return ground(p);
      const fx = u - i, fy = v - j;
      const corners = [[j * nx + i, (1 - fx) * (1 - fy)], [j * nx + i + 1, fx * (1 - fy)], [(j + 1) * nx + i, (1 - fx) * fy], [(j + 1) * nx + i + 1, fx * fy]];
      // beside a wall, only the corners on this side of it are read
      const mine = walls.length ? corners.filter(([k]) => !crosses(p, place(k), walls)) : corners;
      const from = mine.length ? mine : corners, total = from.reduce((t, [, w]) => t + w, 0);
      return total > 1e-9 ? from.reduce((t, [k, w]) => t + z[k] * w, 0) / total : z[from[0][0]];
    }
    // the part of the lot that lies below the usual level, as one rectangle, for cutting the flat surroundings open
    let dug = null;
    for (let i = 0; i < z.length; i++) {
      if (z[i] > -0.005) continue;
      const p = place(i);
      dug = dug ? { x0: Math.min(dug.x0, p.x), y0: Math.min(dug.y0, p.y), x1: Math.max(dug.x1, p.x), y1: Math.max(dug.y1, p.y) } : { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    }
    // widened to whole cells, so the lawn drawn over the opening meets its edges exactly
    if (dug) dug = { x0: dug.x0 - cell, y0: dug.y0 - cell, x1: dug.x1 + cell, y1: dug.y1 + cell };
    return { at, place, z, nx, ny, x0, y0, cell, lowest: bottom, highest: top, rings, dug };
  }

  const kept = new Map();
  /* The terrain of a plan, or null when neither the property nor the drawing gives the ground a shape. Every layer
     counts, hidden or not: hiding a layer does not reshape the land. */
  function make(floors, grade, usual = W.DEFAULT || 0.15, lot = floors && floors.lot) {
    const ground = floors && floors.find((f) => f.id === Fl.GROUND);
    if (!ground) return null;
    const of = (style) => ground.elements.filter((e) => e.type === 'furniture' && e.style === style && e.c);
    const marks = { points: of('levelpoint'), terraces: of('terrace') };
    const base = land(lot);
    if (!base && !marks.points.length && !marks.terraces.length) return null;
    const rooms = ground.elements.filter((e) => e.type === 'room' && !e.zone && e.pts);
    const walls = of('retainwall').map((e) => [turn(e, -e.w / 2, 0), turn(e, e.w / 2, 0)]);
    const levels = Grade.clean(grade) || (base ? null : { tl: 0, tr: 0, br: 0, bl: 0 });
    const edge = base && Array.isArray(lot.pts) ? lot.pts.map((p) => toPlan(lot.house, p)) : [];
    const spotted = base ? spots(lot).filter((g) => g.to !== null).map((g) => toPlan(lot.house, g)) : [];
    const key = JSON.stringify([rooms.map((r) => r.pts), marks, walls, levels, usual, base && base.key, edge]);
    let found = kept.get(key);
    if (!found) {
      const rings = rooms.map((e) => W.ring(W.faces(M.ring(e), usual).outer).filter((p) => p && Number.isFinite(p.x))).filter((r) => r.length > 2);
      found = solve({ rings, marks, walls, grade: levels, around: Grade.box(floors), usual, base, spotted, edge });
      if (kept.size > 2) kept.clear();
      kept.set(key, found);
    }
    return found;
  }

  /* ---------- reading it ---------- */

  /* Where the ground is at each whole multiple of `step`, as short lines across the cells of the terrain. */
  function contours(T, step) {
    const out = [], named = new Set();
    for (let j = 0; j < T.ny - 1; j++) {
      for (let i = 0; i < T.nx - 1; i++) {
        const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => ({ x: T.x0 + a * T.cell, y: T.y0 + b * T.cell, z: T.z[b * T.nx + a] }));
        const low = Math.min(...at.map((p) => p.z)), high = Math.max(...at.map((p) => p.z));
        for (let k = Math.floor(low / step) + 1; k * step <= high; k++) {
          const z = k * step, cut = [];
          at.forEach((a, s) => {
            const b = at[(s + 1) % 4];
            if ((a.z < z) !== (b.z < z)) { const t = (z - a.z) / (b.z - a.z); cut.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
          });
          if (cut.length < 2) continue;
          out.push({ z, line: [cut[0], cut[1]], named: !named.has(k) });
          named.add(k);
        }
      }
    }
    return out;
  }

  /* The existing ground on the same grid: the property's own levels only, flat where none are given. */
  function existing(T, lot) {
    const had = spots(lot).filter((g) => g.was !== null).map((g) => ({ x: g.x, y: g.y, z: g.was }));
    const f = lot && lot.house && surface(had);
    const z = new Float64Array(T.z.length);
    if (f) for (let i = 0; i < z.length; i++) { const q = toLot(lot.house, T.place(i)); z[i] = f(q.x, q.y); }
    return { ...T, z };
  }

  /* How much soil the proposed ground takes away and brings in, m³, inside the boundary and outside the house. An
     outline figure: no house excavation, topsoil, slab bases or swell of the soil. */
  function volumes(T, lot) {
    const before = existing(T, lot), edge = lot.pts.map((p) => toPlan(lot.house, p));
    let cut = 0, fill = 0;
    for (let i = 0; i < T.z.length; i++) {
      const p = T.place(i);
      if (!within(p, edge) || T.rings.some((r) => within(p, r))) continue;
      const d = (T.z[i] - before.z[i]) * T.cell * T.cell;
      if (d > 0) fill += d; else cut -= d;
    }
    return { cut, fill };
  }

  /* Which way the proposed ground falls, every `step` metres: a place on the plan, the direction water would run,
     the slope as a fraction, and whether that is toward the house. Level ground (under 0.5%) is marked flat. */
  function falls(T, lot, step = 2.5) {
    const edge = lot.pts.map((p) => toPlan(lot.house, p)), out = [];
    const xs = lot.pts.map((p) => p.x), ys = lot.pts.map((p) => p.y);
    const house = (p) => T.rings.some((r) => within(p, r));
    for (let y = Math.min(...ys) + step / 2; y < Math.max(...ys); y += step) {
      for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) {
        const p = toPlan(lot.house, { x, y });
        if (!within(p, edge) || house(p) || (T.rings.length && nearest(p, T.rings).d < 0.6)) continue;
        const h = 0.4, dx = (T.at({ x: p.x + h, y: p.y }) - T.at({ x: p.x - h, y: p.y })) / (2 * h);
        const dy = (T.at({ x: p.x, y: p.y + h }) - T.at({ x: p.x, y: p.y - h })) / (2 * h);
        const slope = Math.hypot(dx, dy);
        if (slope < 0.005) { out.push({ p, slope, flat: true }); continue; }
        const way = { x: -dx / slope, y: -dy / slope };
        const toward = [0.75, 1.5, 2.25, 3].some((d) => house({ x: p.x + way.x * d, y: p.y + way.y * d }));
        out.push({ p, way, slope, toward });
      }
    }
    return out;
  }

  /* How the ground falls along a driveway, path or paved area: { drop, length, steepest, toHouse }. Its length runs
     the longer way of the piece; `steepest` is the sharpest metre or so, as rise over run. */
  function fall(T, el) {
    const along = el.w > el.h, length = along ? el.w : el.h;
    const steps = Math.max(2, Math.ceil(length)), pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps - 0.5) * (length - 0.1);
      pts.push(turn(el, along ? t : 0, along ? 0 : t));
    }
    const z = pts.map(T.at), run = (length - 0.1) / steps;
    const steepest = Math.max(...z.slice(1).map((v, i) => Math.abs(v - z[i]) / run));
    const low = z[0] < z[z.length - 1] ? pts[0] : pts[pts.length - 1], high = low === pts[0] ? pts[pts.length - 1] : pts[0];
    const from = (p) => (T.rings.length ? nearest(p, T.rings).d : Infinity);
    return { drop: Math.abs(z[z.length - 1] - z[0]), length, steepest, toHouse: from(low) < from(high) - 0.5 };
  }

  const Terrain = { fall, make, contours, existing, volumes, falls, OF_LAND, within, nearest, land, against, spots, surface, keepOnLand, onLand, toLot, toPlan };
  if (typeof module !== 'undefined' && module.exports) module.exports = Terrain;
  else root.Terrain = Terrain;
})(this);
