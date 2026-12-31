/* The ground a layout is drawn on: which faces of which walls look into a room, the stretches of them a device can
   go on, the doors into it, and the kinds of use inside one open room. Everything is measured on finished faces. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const W = need('./walls.js', 'Walls');
  const L = need('./library.js', 'Library');

  const STEP = 0.05;
  const style = (e) => e.style || '';
  const local = (e, x, y) => G.add(e.c, G.rotate({ x, y }, e.angle || 0));
  /* How far a point is from a piece's footprint; nothing when it is on it. */
  function away(p, e) {
    const q = G.rotate(G.sub(p, e.c), -(e.angle || 0));
    return Math.hypot(Math.max(0, Math.abs(q.x) - e.w / 2), Math.max(0, Math.abs(q.y) - e.h / 2));
  }
  const BUILT_IN = /^(kbase|ksink|kcorner|krange|ktower|kpantry|kfridge|kunit|basecab|cornercab|drawerbase|sinkbase|hobbase|doublesink|pantry|larder4|openlarder|larderwall|pantrywall|ovenwall|oventower|fridgesurround|builtinshelves|closetlit|walkin|mirrorrobe|builtinmedia|mudwall)$/;
  const builtIn = (e) => e.c && (BUILT_IN.test(style(e)) || ['counter', 'wardrobe', 'fridge', 'stove'].includes(e.type));
  const isSwing = (e) => e.type === 'door' && !['sliding', 'pocket', 'barn', 'garage', 'bifold', 'accordion', 'revolving'].includes(style(e));
  // cabinets drawn as single pieces say in `unit` whether they stand on the floor or hang on the wall
  const unit = (e) => e.unit || {};
  const COUNTER = /^(kbase|ksink|kcorner|basecab|drawerbase|sinkbase|doublesink|hobbase)$/;
  const isCounter = (e) => e.type === 'counter' || (COUNTER.test(style(e)) && !unit(e).wall) || (style(e) === 'kunit' && unit(e).kind === 'base');
  const isWallCab = (e) => /^(wallcab|glasscab|reededcab)$/.test(style(e)) || (style(e) === 'kunit' && unit(e).kind === 'wall');
  const SINK = /^(ksink|sinkbase|doublesink|drainsink|laundrysink|lsink|builtinvanity|builtinvanityl|floatvanity|cornervanity|vanitytower|legvanity|roundvanity|slabvanity|vanity|drawervanity)$|^(basin|pedestal|cornersink)/;
  const isSink = (e) => e.type === 'sink' || SINK.test(style(e)) || !!unit(e).sink;
  const openingsOf = (elements) => elements.filter((e) => ['door', 'sliding', 'opening'].includes(e.type) && e.a && e.b);
  const windowsOf = (elements) => elements.filter((e) => e.type === 'window' && e.a && e.b);

  /* The room a point is in: the smallest that holds it, so a closet drawn inside a floor's outline is the closet. */
  function roomOf(p, rooms) {
    let best = null, size = Infinity;
    for (const r of rooms) {
      if (!G.pointInPolygon(p, r.ring)) continue;
      const area = r.gross ?? (r.gross = G.polygonArea(r.ring));
      if (area < size - 0.01 || (area < size + 0.01 && r.el && r.el.space)) { best = r; size = area; }
    }
    return best;
  }

  /* Every face of every wall: { a, b, n } where n points out of the wall into the space the face looks at. */
  const known = new WeakMap();
  function faces(elements, usual = W.DEFAULT) {
    const cached = known.get(elements);
    if (cached && cached.usual === usual) return cached.out;
    const out = [];
    known.set(elements, { usual, out });
    const add = (a, b, n) => { if (G.dist(a, b) > 0.05) out.push({ a, b, n }); };
    for (const e of elements) {
      if (e.type === 'room' && !e.zone) {
        const ring = M.ring(e), f = W.faces(ring, usual);
        f.inner.forEach(([a, b], i) => {
          if (ring[i].build === 'open') return;
          add(a, b, f.walls[i].inward);
          const n = G.mul(f.walls[i].inward, -1);
          add(f.outer[i][0], f.outer[i][1], n); // the far side counts only where another room looks at it
        });
      } else if (e.type === 'wall' && e.a) {
        const u = G.unit(G.sub(e.b, e.a)), n = { x: -u.y, y: u.x }, half = (e.thick || usual) / 2;
        for (const s of [1, -1]) add(G.add(e.a, G.mul(n, half * s)), G.add(e.b, G.mul(n, half * s)), G.mul(n, s));
      }
    }
    return out;
  }

  const facesNear = (room, elements, usual, reach = 1) => {
    const xs = room.ring.map((p) => p.x), ys = room.ring.map((p) => p.y);
    const x0 = Math.min(...xs) - reach, x1 = Math.max(...xs) + reach, y0 = Math.min(...ys) - reach, y1 = Math.max(...ys) + reach;
    return faces(elements, usual).filter((f) => Math.max(f.a.x, f.b.x) >= x0 && Math.min(f.a.x, f.b.x) <= x1 && Math.max(f.a.y, f.b.y) >= y0 && Math.min(f.a.y, f.b.y) <= y1);
  };

  /* The stretches of wall in a room that a device could go on: clear of doorways, cabinets and wardrobes. Each is
     { pts: [{ x, y, n, s }], length, round }, with s the distance walked along it. */
  function runs(room, rooms, elements, usual) {
    // nor behind a flight of stairs
    const openings = openingsOf(elements), built = elements.filter((e) => e.c && ((builtIn(e) && roomOf(e.c, rooms) === room) || e.type === 'stairs'));
    const pieces = [];
    for (const f of facesNear(room, elements, usual)) {
      const long = G.dist(f.a, f.b), count = Math.max(1, Math.round(long / STEP));
      let piece = null;
      for (let i = 0; i <= count; i++) {
        const p = G.add(f.a, G.mul(G.sub(f.b, f.a), i / count));
        const front = G.add(p, G.mul(f.n, 0.1));
        const open = roomOf(front, rooms) === room
          && !openings.some((o) => G.projectOnSegment(p, o.a, o.b).distance < 0.17)
          && !built.some((b) => away(front, b) === 0);
        if (!open) { piece = null; continue; }
        if (!piece) pieces.push((piece = []));
        piece.push({ x: p.x, y: p.y, n: f.n });
      }
    }
    // two walls drawn over one another are one face to stand at
    const kept = [], seen = new Map();
    const cell = (p, dx = 0, dy = 0) => `${Math.floor(p.x / STEP) + dx},${Math.floor(p.y / STEP) + dy}`;
    const taken = (p) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => (seen.get(cell(p, dx, dy)) || []).some((o) => G.dist(o, p) < 0.04 && G.dot(o.n, p.n) > 0.9)));
    for (const piece of pieces.sort((a, b) => b.length - a.length)) {
      if (piece.filter((p) => !taken(p)).length <= piece.length / 2) continue;
      kept.push(piece);
      for (const p of piece) { const k = cell(p); if (seen.has(k)) seen.get(k).push(p); else seen.set(k, [p]); }
    }
    // joined end to end round the corners
    const chains = [];
    while (kept.length) {
      let chain = kept.shift();
      for (let grew = true; grew;) {
        grew = false;
        for (let i = 0; i < kept.length; i++) {
          const k = kept[i], head = chain[0], tail = chain[chain.length - 1], a = k[0], b = k[k.length - 1];
          const near = (p, q) => G.dist(p, q) < 0.22;
          if (near(tail, a)) chain = chain.concat(k);
          else if (near(tail, b)) chain = chain.concat(k.slice().reverse());
          else if (near(head, b)) chain = k.concat(chain);
          else if (near(head, a)) chain = k.slice().reverse().concat(chain);
          else continue;
          kept.splice(i, 1);
          grew = true;
          break;
        }
      }
      chains.push(chain);
    }
    return chains.map((chain) => {
      let s = 0;
      const pts = chain.map((p, i) => ({ ...p, s: (s += i ? G.dist(p, chain[i - 1]) : 0) }));
      return { pts, length: s, round: s > 1 && G.dist(chain[0], chain[chain.length - 1]) < 0.22 };
    });
  }

  /* How far along a run a point is, when it is on that wall at all. */
  function along(run, p, reach = 0.35) {
    let best = null;
    for (const q of run.pts) { const d = G.dist(p, q); if (d <= reach && (!best || d < best.d)) best = { d, s: q.s }; }
    return best ? best.s : null;
  }
  /* The point of a run furthest from any mark: { d, p }. */
  function furthest(run, marks) {
    let worst = { d: -1, p: run.pts[0] };
    for (const p of run.pts) {
      let d = Infinity;
      for (const m of marks) d = Math.min(d, run.round ? Math.min(Math.abs(p.s - m), run.length - Math.abs(p.s - m)) : Math.abs(p.s - m));
      if (d > worst.d) worst = { d, p };
    }
    return worst;
  }

  /* Points over a room's own ground: { x, y, clear } with `clear` how far the nearest wall face is. */
  function ground(room, rooms, elements, usual, step = 0.2) {
    const xs = room.ring.map((p) => p.x), ys = room.ring.map((p) => p.y), walls = facesNear(room, elements, usual), out = [];
    for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) {
      for (let y = Math.min(...ys) + step / 2; y < Math.max(...ys); y += step) {
        const p = { x, y };
        if (roomOf(p, rooms) !== room) continue;
        let clear = Infinity;
        for (const f of walls) {
          if (Math.min(f.a.x, f.b.x) - x > 0.6 || x - Math.max(f.a.x, f.b.x) > 0.6 || Math.min(f.a.y, f.b.y) - y > 0.6 || y - Math.max(f.a.y, f.b.y) > 0.6) continue;
          clear = Math.min(clear, G.projectOnSegment(p, f.a, f.b).distance);
        }
        if (clear > 0.05) out.push({ x, y, clear });
      }
    }
    return out;
  }

  /* A point in the middle of a room's own ground. An L-shaped room, or a floor's outline with rooms drawn inside
     it, has a centre that belongs to some other room. */
  function heart(room, rooms) {
    const centre = G.centroid(room.ring);
    if (roomOf(centre, rooms) === room) return centre;
    const xs = room.ring.map((p) => p.x), ys = room.ring.map((p) => p.y);
    let best = centre, d = Infinity;
    for (let x = Math.min(...xs) + 0.3; x < Math.max(...xs); x += 0.3) {
      for (let y = Math.min(...ys) + 0.3; y < Math.max(...ys); y += 0.3) {
        const p = { x, y }, k = G.dist(p, centre);
        if (k < d && roomOf(p, rooms) === room) [best, d] = [p, k];
      }
    }
    return best;
  }

  /* The doorways into a room: { door, mid, jambs: [{ p, out }] } with the handle side first. `out` points along the
     wall away from the doorway. */
  function doorways(room, rooms, elements, usual = W.DEFAULT) {
    return openingsOf(elements).flatMap((door) => {
      const u = G.unit(G.sub(door.b, door.a)), n = { x: -u.y, y: u.x }, mid = G.mid(door.a, door.b);
      const side = [1, -1].find((s) => roomOf(G.add(mid, G.mul(n, s * (usual / 2 + 0.15))), rooms) === room);
      if (!side) return [];
      // the leaf hangs at a, so the handle is at b
      return [{ door, mid, n: G.mul(n, side), swings: isSwing(door) && (door.side || 1) === side, jambs: [{ p: door.b, out: u }, { p: door.a, out: G.mul(u, -1) }] }];
    });
  }

  /* What a piece says is done around it. */
  function kindOf(e) {
    const s = style(e);
    if (/^(kdesk|desk)/.test(s) || e.type === 'desk') return 'office';
    if (/^(dine|diningset|nook)/.test(s)) return 'dining';
    if (/^(sofa|sectional|walltv|builtinmedia|tvstand|mediaunit)/.test(s) || e.type === 'sofa' || /sofa|tv unit|media/i.test(e.item || '')) return 'living';
    if (/^(krange|kisland|ksink|kfridge|fridgesurround|khood|shakerisland|kcorner)/.test(s) || (s === 'kunit' && unit(e).kind === 'base') || e.type === 'stove' || e.type === 'fridge') return 'kitchen';
    if (e.type === 'bed' || /bunk/.test(s)) return 'bedroom';
    return '';
  }

  /* One room, or the parts of an open one: { use, pts, items, box }. */
  function zones(room, pts) {
    const kinds = new Map();
    for (const e of room.items) { const k = e.c && kindOf(e); if (k) kinds.set(k, [...(kinds.get(k) || []), e]); }
    // a bedroom with a sofa in it is still a bedroom, unless it is far too big to be one
    const open = kinds.size > 1 && pts.length > (kinds.has('bedroom') ? 625 : 250); // over 25 or 10 m²
    if (!open) {
      const use = room.use || (kinds.has('bedroom') ? 'bedroom' : kinds.size ? [...kinds.keys()][0] : pts.length < 40 ? 'closet' : '');
      return [{ use, pts, items: room.items }];
    }
    let rest = pts;
    const out = [...kinds].map(([use, items]) => {
      const c = items.flatMap((e) => G.rectCorners(e.c, e.w, e.h, e.angle || 0)), grow = use === 'kitchen' ? 0.9 : 0.6;
      const x0 = Math.min(...c.map((p) => p.x)) - grow, x1 = Math.max(...c.map((p) => p.x)) + grow;
      const y0 = Math.min(...c.map((p) => p.y)) - grow, y1 = Math.max(...c.map((p) => p.y)) + grow;
      const mine = rest.filter((p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1);
      rest = rest.filter((p) => !mine.includes(p));
      return { use, pts: mine, items };
    });
    if (rest.length > 30) out.push({ use: 'hall', pts: rest, items: [] });
    return out.filter((z) => z.pts.length);
  }

  /* A new element from the library by name, centred on c. */
  const entries = new Map();
  function make(name, c, more = {}) {
    if (!entries.has(name)) entries.set(name, L.ITEMS.find((i) => i.name === name));
    const entry = entries.get(name);
    if (!entry) throw new Error(`no library item called ${name}`);
    return { id: M.uid(), ...L.make(entry, c), c, w: entry.w, h: entry.h, angle: 0, item: name, ...more };
  }
  /* A device on a wall face: its back to the wall, facing along n. */
  const onWall = (name, p, n, more = {}) => {
    const d = make(name, p, more);
    return { ...d, c: G.add(p, G.mul(n, d.h / 2)), angle: Math.atan2(-n.x, n.y) };
  };

  /* Whether a garage is part of the house: one of its sides runs along a room that is lived in. */
  function attachedGarage(garage, rooms) {
    const inside = rooms.filter((r) => r !== garage && !/garage/i.test(r.use || r.name || '') && !/deck|patio|porch|yard|balcony|garden|drive|outdoor/i.test(r.use || r.name || ''));
    return garage.ring.some((a, i) => {
      const b = garage.ring[(i + 1) % garage.ring.length];
      return [0.1, 0.3, 0.5, 0.7, 0.9].some((k) => {
        const p = G.add(a, G.mul(G.sub(b, a), k));
        return inside.some((r) => r.ring.some((c, j) => G.dist(p, G.projectOnSegment(p, c, r.ring[(j + 1) % r.ring.length]).point) <= 0.45));
      });
    });
  }

  /* Whether a detector serves a bedroom: in it, or within `reach` of a doorway of it, on the far side of that doorway.
     A straight line through a wall does not count. */
  function servesDoor(at, way, rooms, usual, reach) {
    if (G.dist(at, way.mid) > reach) return false;
    const beyond = roomOf(G.add(way.mid, G.mul(way.n, -(usual / 2 + 0.2))), rooms);
    return !!beyond && roomOf(at, rooms) === beyond;
  }

  const Spatial = { attachedGarage, servesDoor, STEP, local, away, builtIn, isCounter, isWallCab, isSink, roomOf, faces, facesNear, runs, along, furthest, ground, heart, doorways, kindOf, zones, make, onWall, openingsOf, windowsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = Spatial;
  else root.Spatial = Spatial;
})(this);
