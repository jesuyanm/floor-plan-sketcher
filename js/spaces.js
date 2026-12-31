/* Walls drawn inside a room divide it. Each part that they close off becomes a space of its own, with its own
   name, floor and size; the biggest part stays the room itself. A doorway left as a gap still counts as closed. */
(function (root) {
  'use strict';
  const node = typeof require === 'function' && typeof module !== 'undefined';
  const G = node ? require('./geometry.js') : root.Geo;
  const M = node ? require('./model.js') : root.Model;
  const W = node ? require('./walls.js') : root.Walls;

  const TOUCH = 0.15;   // an end this close to a wall meets it
  const DOORWAY = 1.1;  // and one that would, carried on this far, is a doorway left open
  const SMALLEST = 0.8; // square metres: anything less is a chase or a cupboard, not a space

  /* Where the segment a-b crosses c-d, as the distance along a-b from a (0 to 1), or null. */
  function cross(a, b, c, d, slack = 1e-6) {
    const r = G.sub(b, a), s = G.sub(d, c), den = G.cross(r, s);
    if (Math.abs(den) < 1e-9) return null;
    const t = G.cross(G.sub(c, a), s) / den, u = G.cross(G.sub(c, a), r) / den;
    const et = slack / Math.hypot(r.x, r.y), eu = slack / Math.hypot(s.x, s.y);
    return t >= -et && t <= 1 + et && u >= -eu && u <= 1 + eu ? t : null;
  }

  /* The closed areas that these segments make: each a list of corners with the thickness of the wall after it. */
  function areas(segments) {
    const lines = segments.map((s) => ({ a: { x: s.a.x, y: s.a.y }, b: { x: s.b.x, y: s.b.y }, t: s.t, own: s.own }));
    // pull loose ends onto the wall they were meant to meet
    for (const line of lines) {
      if (line.own) continue;
      for (const [end, other] of [['a', 'b'], ['b', 'a']]) {
        const p = line[end];
        let best = null;
        for (const o of lines) {
          if (o === line) continue;
          const hit = G.projectOnSegment(p, o.a, o.b);
          if (hit.distance <= TOUCH && (!best || hit.distance < best.d)) best = { d: hit.distance, p: hit.point };
        }
        if (!best) { // nothing there: carry it on across a doorway
          const way = G.unit(G.sub(p, line[other])), far = { x: p.x + way.x * DOORWAY, y: p.y + way.y * DOORWAY };
          for (const o of lines) {
            if (o === line) continue;
            const t = cross(p, far, o.a, o.b);
            if (t !== null && (!best || t * DOORWAY < best.d)) best = { d: t * DOORWAY, p: { x: p.x + way.x * t * DOORWAY, y: p.y + way.y * t * DOORWAY } };
          }
        }
        if (best) line[end] = { x: best.p.x, y: best.p.y };
      }
    }
    // cut every line where another meets it
    const nodes = [], at = (p) => {
      let i = nodes.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.03);
      if (i < 0) i = nodes.push({ x: p.x, y: p.y }) - 1;
      return i;
    };
    const links = new Map(); // node -> Map(node -> thickness)
    const link = (i, j, t) => { if (i === j) return; if (!links.has(i)) links.set(i, new Map()); links.get(i).set(j, t); };
    for (const line of lines) {
      const long = G.dist(line.a, line.b);
      if (long < 0.05) continue;
      const cuts = [0, 1];
      for (const o of lines) {
        if (o === line) continue;
        const t = cross(line.a, line.b, o.a, o.b, 0.02);
        if (t !== null) cuts.push(Math.max(0, Math.min(1, t)));
        for (const p of [o.a, o.b]) { // a wall lying along this one
          const hit = G.projectOnSegment(p, line.a, line.b);
          if (hit.distance < 0.03) cuts.push(G.dist(line.a, hit.point) / long);
        }
      }
      cuts.sort((x, y) => x - y);
      const ids = cuts.map((t) => at({ x: line.a.x + (line.b.x - line.a.x) * t, y: line.a.y + (line.b.y - line.a.y) * t }));
      for (let i = 1; i < ids.length; i++) { link(ids[i - 1], ids[i], line.t); link(ids[i], ids[i - 1], line.t); }
    }
    // a wall that ends in mid air divides nothing
    for (let again = true; again;) {
      again = false;
      for (const [i, next] of links) {
        if (next.size !== 1) continue;
        const [j] = next.keys();
        links.get(j).delete(i); links.delete(i); again = true;
      }
    }
    // walk round each area, always taking the sharpest turn the same way
    const angle = (i, j) => Math.atan2(nodes[j].y - nodes[i].y, nodes[j].x - nodes[i].x);
    const walked = new Set(), loops = [];
    for (const [i, next] of links) {
      for (const j of next.keys()) {
        if (walked.has(`${i} ${j}`)) continue;
        const loop = [];
        let a = i, b = j;
        while (!walked.has(`${a} ${b}`)) {
          walked.add(`${a} ${b}`);
          loop.push({ ...nodes[a], t: links.get(a).get(b) });
          const back = angle(b, a);
          let pick = a, least = Infinity;
          for (const c of links.get(b).keys()) {
            const turn = (back - angle(b, c) + Math.PI * 4) % (Math.PI * 2) || Math.PI * 2;
            if (turn < least) { least = turn; pick = c; }
          }
          [a, b] = [b, pick];
        }
        if (loop.length > 2) loops.push(loop);
      }
    }
    if (!loops.length) return [];
    const signed = (loop) => loop.reduce((sum, p, i) => sum + G.cross(p, loop[(i + 1) % loop.length]), 0) / 2;
    // the biggest loop is the way round the outside; areas run the other way
    const outside = Math.sign(signed(loops.reduce((big, l) => (Math.abs(signed(l)) > Math.abs(signed(big)) ? l : big))));
    return loops.filter((l) => Math.sign(signed(l)) === -outside && Math.abs(signed(l)) >= SMALLEST);
  }

  /* The floor inside an area's walls. */
  function floorOf(loop, usual) {
    // corners part way along a straight wall are dropped, or the two faces cannot be met there
    const pts = loop.filter((p, i) => {
      const a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length];
      return Math.abs(G.cross(G.unit(G.sub(p, a)), G.unit(G.sub(b, p)))) > 0.01;
    });
    if (pts.length < 3) return null;
    const inner = W.ring(W.faces(pts, usual).inner), out = [];
    for (const p of inner) if (!out.length || Math.hypot(p.x - out[out.length - 1].x, p.y - out[out.length - 1].y) > 0.005) out.push({ x: +p.x.toFixed(4), y: +p.y.toFixed(4) });
    if (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) < 0.005) out.pop();
    return out.length > 2 ? out : null;
  }

  const at2 = (p) => ({ x: +p.x.toFixed(3), y: +p.y.toFixed(3) });
  const middleOf = (pts) => { const b = G.bbox(pts); return { x: b.cx, y: b.cy }; };

  /* Brings the spaces up to date with the walls. Each room remembers what its spaces were worked out from, so only
     a room whose walls or outline have changed is looked at again, and a space deleted by hand stays deleted.
     Each space remembers where it sits in its room, so its name follows when the room is moved or reshaped.
     Returns the same list when nothing changes. */
  function sync(elements, usual) {
    const walls = elements.filter((e) => e.type === 'wall' && e.a && e.b);
    const redo = new Map(), dropped = new Set(), added = [], reshaped = new Map();
    for (const room of elements) {
      if (room.type !== 'room' || room.zone || !room.pts) continue;
      const ring = M.ring(room);
      const inside = walls.filter((w) => [0.25, 0.5, 0.75].some((t) => G.pointInPolygon({ x: w.a.x + (w.b.x - w.a.x) * t, y: w.a.y + (w.b.y - w.a.y) * t }, ring)));
      const from = inside.length ? JSON.stringify([usual, room.pts.map((p) => [p.x, p.y, p.t, p.arc]), inside.map((w) => [w.a.x, w.a.y, w.b.x, w.b.y, w.thick])]) : '';
      if (from === (room.walledAs || '')) continue;
      const edges = ring.map((p, i) => ({ a: p, b: ring[(i + 1) % ring.length], t: p.t || usual, own: true }));
      const found = !inside.length ? [] : areas([...edges, ...inside.map((w) => ({ a: w.a, b: w.b, t: w.thick || usual }))])
        .filter((loop) => G.pointInPolygon(G.centroid(loop), ring) || loop.some((p) => G.pointInPolygon(p, ring)))
        .sort((a, b) => G.polygonArea(b) - G.polygonArea(a));
      const now = middleOf(room.pts);
      const free = elements.filter((z) => z.type === 'room' && z.zone && z.space === room.id);
      const wanted = (found.length > 1 ? found.slice(1) : []).map((loop) => floorOf(loop, usual)).filter(Boolean)
        // an area drawn by hand over the same ground is left to speak for it
        .filter((pts) => !elements.some((e) => e.type === 'room' && e.zone && !e.space && G.pointInPolygon(middleOf(pts), e.pts)))
        .map((pts) => ({ pts, at: at2(G.sub(middleOf(pts), now)) }));
      // old and new are paired off nearest first
      const pairs = [];
      for (const w of wanted) for (const z of free) pairs.push({ w, z, d: G.dist(w.at, z.at || G.sub(middleOf(z.pts), now)) });
      pairs.sort((a, b) => a.d - b.d);
      const used = new Set();
      for (const { w, z, d } of pairs) {
        if (d > 2.5 || w.kept || used.has(z.id)) continue;
        w.kept = z; used.add(z.id);
        reshaped.set(z.id, { ...z, pts: w.pts, at: w.at });
      }
      for (const z of free) if (!used.has(z.id)) dropped.add(z.id);
      for (const w of wanted) if (!w.kept) added.push({ id: M.uid(), type: 'room', zone: true, space: room.id, label: '', pts: w.pts, at: w.at, layer: room.layer });
      const { namedAt, walledAs, ...rest } = room;
      redo.set(room.id, { ...rest, ...(from ? { walledAs: from } : {}), ...(wanted.length ? { namedAt: at2(G.centroid(found[0])) } : {}) });
    }
    // a space goes with its room
    const rooms = new Set(elements.filter((e) => e.type === 'room' && !e.zone).map((e) => e.id));
    for (const e of elements) if (e.space && !rooms.has(e.space)) dropped.add(e.id);
    if (!redo.size && !dropped.size) return elements;
    return [...elements.filter((e) => !dropped.has(e.id)).map((e) => redo.get(e.id) || reshaped.get(e.id) || e), ...added];
  }

  /* Named areas walled off inside a room that has no ceiling, and have been given none of their own: they stand
     open to the sky, which is seldom meant for a bathroom or a closet. */
  function openOverhead(elements) {
    const rooms = new Map(elements.filter((e) => e.type === 'room').map((e) => [e.id, e]));
    return elements.filter((e) => e.type === 'room' && e.zone && e.space && e.label && !e.ceiling && rooms.get(e.space)?.ceiling === 'none').map((e) => e.label);
  }

  const Spaces = { sync, areas, openOverhead };
  if (node && module.exports) module.exports = Spaces;
  else root.Spaces = Spaces;
})(this);
