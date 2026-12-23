/* Putting shapes together: edges and corners that nearly line up click onto each other, two or more rooms
   become one room, and walls that meet or run on from each other become one wall. */
(function (root) {
  'use strict';
  const node = typeof require === 'function' && typeof module !== 'undefined';
  const G = node ? require('./geometry.js') : root.Geo;

  const TINY = 1e-4;
  const OPENINGS = ['door', 'sliding', 'opening', 'window'];
  const q = (v) => Math.round(v * 1e4) / 1e4;
  const fix = (p) => ({ x: q(p.x), y: q(p.y) });
  const same = (a, b) => Math.abs(a.x - b.x) < TINY && Math.abs(a.y - b.y) < TINY;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const bowed = (p) => Number.isFinite(p.arc) && Math.abs(p.arc) >= 1;

  /* the points that other shapes can line up with */
  function cornersOf(el) {
    if (el.type === 'room' && el.pts) return el.pts;
    if (el.type === 'wall' && el.a && el.b) return [el.a, el.b];
    return [];
  }

  /* How far, along each axis, a set of corners must travel to land on a corner of a nearby shape; null where nothing is near. */
  function snapShift(moving, others, reach) {
    if (!moving.length) return { dx: null, dy: null };
    const box = (pts) => ({ x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) });
    const mine = box(moving);
    let dx = null, dy = null;
    for (const pts of others) {
      if (!pts.length) continue;
      const b = box(pts);
      if (b.x0 > mine.x1 + reach || b.x1 < mine.x0 - reach || b.y0 > mine.y1 + reach || b.y1 < mine.y0 - reach) continue;
      for (const p of moving) for (const o of pts) {
        const sx = o.x - p.x, sy = o.y - p.y;
        if (Math.abs(sx) <= reach && (dx === null || Math.abs(sx) < Math.abs(dx))) dx = sx;
        if (Math.abs(sy) <= reach && (dy === null || Math.abs(sy) < Math.abs(dy))) dy = sy;
      }
    }
    return { dx, dy };
  }

  /* ---------- joining outlines ---------- */
  const turned = (pts) => pts.reduce((t, p, i) => { const n = pts[(i + 1) % pts.length]; return t + p.x * n.y - n.x * p.y; }, 0) / 2;
  const facing = (pts) => (turned(pts) >= 0 ? pts.slice() : pts.slice().reverse());

  function edgeUnder(p, poly) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (G.projectOnSegment(p, a, b).distance < TINY * 5) return { a, b };
    }
    return null;
  }
  const strictlyIn = (p, poly) => !edgeUnder(p, poly) && G.pointInPolygon(p, poly);

  function crossing(a, b, c, d) {
    const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y }, den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const ca = { x: c.x - a.x, y: c.y - a.y };
    const t = cross(ca, s) / den, u = cross(ca, r) / den;
    return t > 1e-6 && t < 1 - 1e-6 && u > -1e-6 && u < 1 + 1e-6 ? t : null;
  }

  /* The outline of what two or more outlines cover together, with the pieces of edge they share left out.
     Returns null when they do not touch. */
  function union(polys) {
    const all = polys.map((p) => facing(p.map(fix)));
    const shared = [], kept = [];
    all.forEach((poly, i) => {
      for (let e = 0; e < poly.length; e++) {
        const a = poly[e], b = poly[(e + 1) % poly.length], len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
        if (len2 < 1e-10) continue;
        const ts = [0, 1];
        all.forEach((other, j) => {
          if (j === i) return;
          for (const v of other) if (G.projectOnSegment(v, a, b).distance < TINY * 5) ts.push(((v.x - a.x) * (b.x - a.x) + (v.y - a.y) * (b.y - a.y)) / len2);
          for (let k = 0; k < other.length; k++) {
            const t = crossing(a, b, other[k], other[(k + 1) % other.length]);
            if (t !== null) ts.push(t);
          }
        });
        ts.sort((m, n) => m - n);
        for (let k = 0; k + 1 < ts.length; k++) {
          if (ts[k + 1] - ts[k] < 1e-6) continue;
          const p = fix({ x: a.x + (b.x - a.x) * ts[k], y: a.y + (b.y - a.y) * ts[k] });
          const r = fix({ x: a.x + (b.x - a.x) * ts[k + 1], y: a.y + (b.y - a.y) * ts[k + 1] });
          const m = { x: (p.x + r.x) / 2, y: (p.y + r.y) / 2 };
          let keep = true;
          all.forEach((other, j) => {
            if (j === i || !keep) return;
            const on = edgeUnder(m, other);
            if (on) {
              const along = (on.b.x - on.a.x) * (r.x - p.x) + (on.b.y - on.a.y) * (r.y - p.y);
              if (along < 0) { keep = false; shared.push({ a: p, b: r }); } // a wall both rooms share
              else if (j < i) keep = false; // the same edge twice: keep one
            } else if (G.pointInPolygon(m, other)) keep = false; // inside another room
          });
          if (keep) kept.push({ a: p, b: r });
        }
      }
    });
    const from = new Map();
    for (const s of kept) { const key = `${s.a.x},${s.a.y}`; if (!from.has(key)) from.set(key, []); from.get(key).push(s); }
    const loops = [];
    for (const start of kept) {
      if (start.used) continue;
      const loop = [start.a];
      let s = start;
      for (let guard = 0; guard <= kept.length; guard++) {
        s.used = true;
        const next = (from.get(`${s.b.x},${s.b.y}`) || []).find((n) => !n.used);
        if (!next) break;
        loop.push(next.a);
        s = next;
      }
      if (same(s.b, start.a) && loop.length >= 3) loops.push(loop);
    }
    if (!loops.length) return null;
    loops.sort((m, n) => Math.abs(turned(n)) - Math.abs(turned(m)));
    const outer = loops[0], sign = Math.sign(turned(outer));
    if (loops.slice(1).some((l) => Math.sign(turned(l)) === sign)) return null; // two separate pieces
    return { pts: tidy(outer), shared };
  }

  /* no repeated corners, and no corner in the middle of a straight run */
  function tidy(pts) {
    let out = pts.filter((p, i) => !same(p, pts[(i + 1) % pts.length]));
    for (let again = true; again && out.length > 3;) {
      again = false;
      for (let i = 0; i < out.length; i++) {
        const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length];
        if (Math.abs(cross({ x: b.x - a.x, y: b.y - a.y }, { x: c.x - b.x, y: c.y - b.y })) < 1e-7) { out = out.filter((_, k) => k !== i); again = true; break; }
      }
    }
    return out;
  }

  const shift = (el, d) => ({ ...el, pts: el.pts.map((p) => ({ ...p, x: p.x + d.x, y: p.y + d.y })) });

  /* Two or more picked rooms become one room. Rooms that only nearly touch are nudged together first. */
  function rooms(elements, ids, reach = 0.35) {
    const picked = elements.filter((e) => ids.has(e.id) && e.type === 'room' && !e.zone && e.pts && e.pts.length >= 3);
    if (picked.length < 2) return { error: 'Pick two or more rooms to merge.' };
    if (picked.some((e) => e.pts.some(bowed))) return { error: 'Rooms with curved walls cannot be merged yet.' };
    const first = picked.reduce((best, e) => (Math.abs(turned(e.pts)) > Math.abs(turned(best.pts)) ? e : best), picked[0]);
    const placed = [first], waiting = picked.filter((e) => e !== first), moved = new Map();
    while (waiting.length) {
      let bestRoom = null, bestShift = null, bestCost = Infinity;
      for (const r of waiting) {
        const s = snapShift(r.pts, placed.map((e) => e.pts), reach), d = { x: s.dx || 0, y: s.dy || 0 }, cost = Math.hypot(d.x, d.y);
        if ((s.dx !== null || s.dy !== null) && cost < bestCost) { bestRoom = r; bestShift = d; bestCost = cost; }
      }
      if (!bestRoom) { bestRoom = waiting[0]; bestShift = { x: 0, y: 0 }; }
      waiting.splice(waiting.indexOf(bestRoom), 1);
      const nudged = shift(bestRoom, bestShift);
      moved.set(bestRoom.id, nudged);
      placed.push(nudged);
    }
    const joined = union(placed.map((e) => e.pts));
    if (!joined) return { error: 'These rooms do not touch. Drag them together first.' };
    const gone = new Set(picked.map((e) => e.id));
    const note = (e) => ({ ...e });
    const room = { ...note(first), pts: joined.pts.map((p) => ({ x: p.x, y: p.y })) };
    delete room.arc;
    const within = (p) => joined.shared.some((s) => G.projectOnSegment(p, s.a, s.b).distance < 0.2);
    const out = [];
    let doors = 0;
    for (const e of elements) {
      if (e.id === first.id) { out.push(room); continue; }
      if (gone.has(e.id)) continue;
      if (OPENINGS.includes(e.type) && e.a && e.b && within(e.a) && within(e.b)) { doors++; continue; } // it stood in a wall that is gone
      out.push(e);
    }
    return { elements: out, id: first.id, removedOpenings: doors, shared: joined.shared };
  }

  /* Walls that run on from each other become one wall; walls that nearly meet at an end are joined there. */
  function walls(elements, ids, reach = 0.35) {
    const picked = elements.filter((e) => ids.has(e.id) && e.type === 'wall' && e.a && e.b);
    if (picked.length < 2) return { error: 'Pick two or more walls to join.' };
    const first = picked[0], dir = G.unit(G.sub(first.b, first.a));
    const online = picked.every((w) => [w.a, w.b].every((p) => Math.abs(cross(dir, G.sub(p, first.a))) < 0.06));
    if (online) {
      const along = (p) => G.dot(G.sub(p, first.a), dir);
      const ends = picked.flatMap((w) => [w.a, w.b]).sort((m, n) => along(m) - along(n));
      const lo = ends[0], hi = ends[ends.length - 1];
      const spans = picked.map((w) => [Math.min(along(w.a), along(w.b)), Math.max(along(w.a), along(w.b))]).sort((m, n) => m[0] - n[0]);
      if (spans.some((s, i) => i && s[0] > spans[i - 1][1] + reach)) return { error: 'These walls are too far apart to join. Drag them together first.' };
      const thick = Math.max(...picked.map((w) => w.thick || 0));
      const wall = { ...first, a: { x: lo.x, y: lo.y }, b: { x: hi.x, y: hi.y }, ...(thick ? { thick } : {}) };
      const gone = new Set(picked.map((w) => w.id));
      return { elements: elements.filter((e) => e.id === first.id || !gone.has(e.id)).map((e) => (e.id === first.id ? wall : e)) };
    }
    // otherwise bring their nearly touching ends together
    let changed = false;
    const next = new Map(picked.map((w) => [w.id, { ...w, a: { ...w.a }, b: { ...w.b } }]));
    const ends = [];
    for (const w of next.values()) { ends.push({ w, k: 'a' }, { w, k: 'b' }); }
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
      if (ends[i].w === ends[j].w) continue;
      const p = ends[i].w[ends[i].k], r = ends[j].w[ends[j].k], gap = G.dist(p, r);
      if (gap > TINY && gap <= reach) { ends[j].w[ends[j].k] = { ...r, x: p.x, y: p.y }; changed = true; }
    }
    if (!changed) return { error: 'These walls are not near each other. Drag them together first.' };
    return { elements: elements.map((e) => next.get(e.id) || e) };
  }

  const Merge = { cornersOf, snapShift, union, rooms, walls };
  if (node && module.exports) module.exports = Merge;
  else root.Merge = Merge;
})(this);
