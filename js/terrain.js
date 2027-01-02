/* The ground over the whole lot, as one height field that 3D, walking, elevations, sections and the site plan all
   read. See TERRAIN.md. It exists only for plans with ground height points or level areas; others keep the ground
   described by `grade` alone. Nothing here is stored: it is worked out from the plan. */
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

  function solve({ rings, marks, walls, grade, around, usual }) {
    const points = marks.points, flats = marks.terraces.map((t) => ({ ring: rect(t), z: level(t.level) }));
    const given = [...points.map((p) => level(p.level)), ...flats.map((f) => f.z)];
    const lowest = Math.min(Grade.lowest(grade), ...given), highest = Math.max(Grade.highest(grade), ...given);
    const all = [...rings.flat(), ...points.map((p) => p.c), ...flats.flatMap((f) => f.ring), ...walls.flat()];
    // wide enough that the way back to the usual level at the edge is no steeper than one in two
    const margin = Math.max(4, Math.max(highest, -lowest) * 2);
    const x0 = Math.min(...all.map((p) => p.x)) - margin, y0 = Math.min(...all.map((p) => p.y)) - margin;
    const wide = Math.max(...all.map((p) => p.x)) + margin - x0, deep = Math.max(...all.map((p) => p.y)) + margin - y0;
    const cell = Math.max(FINEST, Math.sqrt((wide * deep) / CELLS));
    const nx = Math.ceil(wide / cell) + 1, ny = Math.ceil(deep / cell) + 1;
    const z = new Float64Array(nx * ny), held = new Uint8Array(nx * ny);
    const place = (i) => ({ x: x0 + (i % nx) * cell, y: y0 + Math.floor(i / nx) * cell });
    const hold = (i, v) => { z[i] = v; held[i] = 1; };
    for (let i = 0; i < z.length; i++) {
      const p = place(i), inside = rings.some((r) => within(p, r)), near = rings.length ? nearest(p, rings) : null;
      if (near && (inside || near.d < cell)) { hold(i, Grade.at(grade, around, near.q)); continue; }
      const flat = flats.find((f) => within(p, f.ring));
      if (flat) hold(i, flat.z);
      else if (i % nx === 0 || i % nx === nx - 1 || i < nx || i >= nx * (ny - 1)) hold(i, 0); // the streets and lots around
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
    for (let i = 0; i < z.length; i++) z[i] = Math.max(Math.min(0, lowest), Math.min(Math.max(0, highest), z[i]));

    function at(p) {
      const u = (p.x - x0) / cell, v = (p.y - y0) / cell, i = Math.floor(u), j = Math.floor(v);
      if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return 0;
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
    return { at, place, z, nx, ny, x0, y0, cell, lowest, highest, rings, dug };
  }

  const kept = new Map();
  /* The terrain of a plan, or null when it has no points or level areas. Every layer counts, hidden or not: hiding
     a layer does not reshape the land. */
  function make(floors, grade, usual = W.DEFAULT || 0.15) {
    const ground = floors && floors.find((f) => f.id === Fl.GROUND);
    if (!ground) return null;
    const of = (style) => ground.elements.filter((e) => e.type === 'furniture' && e.style === style && e.c);
    const marks = { points: of('levelpoint'), terraces: of('terrace') };
    if (!marks.points.length && !marks.terraces.length) return null;
    const rooms = ground.elements.filter((e) => e.type === 'room' && !e.zone && e.pts);
    const walls = of('retainwall').map((e) => [turn(e, -e.w / 2, 0), turn(e, e.w / 2, 0)]);
    const levels = Grade.clean(grade) || { tl: 0, tr: 0, br: 0, bl: 0 };
    const key = JSON.stringify([rooms.map((r) => r.pts), marks, walls, levels, usual]);
    let found = kept.get(key);
    if (!found) {
      const rings = rooms.map((e) => W.ring(W.faces(M.ring(e), usual).outer).filter((p) => p && Number.isFinite(p.x))).filter((r) => r.length > 2);
      found = solve({ rings, marks, walls, grade: levels, around: Grade.box(floors), usual });
      if (kept.size > 2) kept.clear();
      kept.set(key, found);
    }
    return found;
  }

  const Terrain = { make, within, nearest };
  if (typeof module !== 'undefined' && module.exports) module.exports = Terrain;
  else root.Terrain = Terrain;
})(this);
