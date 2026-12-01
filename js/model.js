/* Plan elements: creation, conversion between types, hit testing, moving. */
(function (root) {
  'use strict';
  const G = typeof require === 'function' && typeof module !== 'undefined' ? require('./geometry.js') : root.Geo;

  let counter = 0;
  const uid = () => `e${Date.now().toString(36)}${(counter++).toString(36)}`;

  const TYPE_NAMES = {
    wall: 'Wall', room: 'Room', door: 'Door', window: 'Window', column: 'Column',
    table: 'Table', bed: 'Bed', sofa: 'Sofa', toilet: 'Toilet', sink: 'Sink',
    bath: 'Bathtub', stairs: 'Stairs', box: 'Fixture', curve: 'Curved wall',
    sketch: 'Sketch', text: 'Text',
  };
  const LINEAR = ['wall', 'door', 'window'];
  const BOXED = ['column', 'table', 'bed', 'sofa', 'toilet', 'sink', 'bath', 'stairs', 'box'];

  /* Words that, typed as a label, tell the app what the shape is. Exact match only,
     so a room labelled "Bedroom" stays a room. */
  const KEYWORDS = {
    wall: 'wall', door: 'door', window: 'window', column: 'column', pillar: 'column', post: 'column',
    table: 'table', desk: 'table', bed: 'bed', sofa: 'sofa', couch: 'sofa', toilet: 'toilet', wc: 'toilet',
    sink: 'sink', basin: 'sink', bath: 'bath', bathtub: 'bath', tub: 'bath', stairs: 'stairs',
    staircase: 'stairs', steps: 'stairs', room: 'room',
  };

  function outline(el) {
    if (el.type === 'room') return el.pts;
    if (el.type === 'sketch') return el.pts;
    if (el.type === 'curve') {
      const out = [];
      for (let i = 0; i <= 32; i++) {
        const a = el.start + (el.sweep * i) / 32;
        out.push({ x: el.c.x + Math.cos(a) * el.r, y: el.c.y + Math.sin(a) * el.r });
      }
      return out;
    }
    if (LINEAR.includes(el.type)) return [el.a, el.b];
    if (el.type === 'text') return [el.p];
    return G.rectCorners(el.c, el.w, el.h, el.angle);
  }

  function center(el) {
    if (el.type === 'room') return G.centroid(el.pts);
    if (el.type === 'text') return el.p;
    if (el.c && el.type !== 'curve') return el.c;
    if (LINEAR.includes(el.type)) return G.mid(el.a, el.b);
    const b = G.bbox(outline(el));
    return { x: b.cx, y: b.cy };
  }

  /* Turn an element into another type, keeping its footprint and label.
     Returns null when the change makes no sense. */
  function convert(el, type) {
    if (el.type === type) return el;
    if (el.type === 'text') return null;
    const base = { id: el.id, type, label: el.label || '' };
    const linear = LINEAR.includes(el.type);

    if (LINEAR.includes(type)) {
      let a, b;
      if (linear) { a = el.a; b = el.b; }
      else {
        const r = G.minAreaRect(outline(el));
        const long = r.w >= r.h ? { x: r.w / 2, y: 0 } : { x: 0, y: r.h / 2 };
        const half = G.rotate(long, r.angle);
        a = G.sub(r.c, half); b = G.add(r.c, half);
      }
      return type === 'door' ? { ...base, a, b, side: el.side || 1 } : { ...base, a, b };
    }

    let box;
    if (linear) {
      const d = G.sub(el.b, el.a);
      const l = G.len(d);
      box = { c: G.mid(el.a, el.b), w: l, h: Math.max(0.3, l * 0.4), angle: Math.atan2(d.y, d.x) };
    } else if (BOXED.includes(el.type)) {
      box = { c: el.c, w: el.w, h: el.h, angle: el.angle };
    } else {
      const r = G.minAreaRect(outline(el));
      box = { c: r.c, w: Math.max(0.2, r.w), h: Math.max(0.2, r.h), angle: r.angle };
    }
    if (type === 'room') return { ...base, pts: G.rectCorners(box.c, box.w, box.h, box.angle) };
    if (!BOXED.includes(type)) return null;
    return { ...base, ...box, round: !!el.round };
  }

  /* Apply a typed label. A keyword also changes what the shape is. */
  function applyLabel(el, text) {
    const label = text.trim().slice(0, 60);
    if (el.type === 'text') return { ...el, text: label };
    const kind = KEYWORDS[label.toLowerCase()];
    if (kind && kind !== el.type) {
      const next = convert(el, kind);
      if (next) return { ...next, label };
    }
    return { ...el, label };
  }

  function distanceToEdges(p, pts, closed) {
    let best = Infinity;
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      best = Math.min(best, G.projectOnSegment(p, pts[i], pts[(i + 1) % pts.length]).distance);
    }
    return pts.length === 1 ? G.dist(p, pts[0]) : best;
  }

  /* Topmost element under p. Rooms are only hit by their inside when interior is true,
     so the eraser does not delete a room just by passing across it. */
  function hitTest(elements, p, tol, interior = true) {
    const rank = (el) => {
      if (el.type === 'text') return 0;
      if (el.type === 'door' || el.type === 'window') return 1;
      if (BOXED.includes(el.type) || el.type === 'sketch') return 2;
      if (el.type === 'room') return 4;
      return 3;
    };
    const ordered = elements.map((el, i) => ({ el, i })).sort((x, y) => rank(x.el) - rank(y.el) || y.i - x.i);
    for (const { el } of ordered) {
      const pts = outline(el);
      if (el.type === 'text') {
        if (Math.abs(p.x - el.p.x) < tol * 3 && Math.abs(p.y - el.p.y) < tol * 1.5) return el;
      } else if (BOXED.includes(el.type)) {
        if (G.pointInPolygon(p, pts) || distanceToEdges(p, pts, true) < tol) return el;
      } else if (el.type === 'room') {
        if (distanceToEdges(p, pts, true) < tol) return el;
      } else if (distanceToEdges(p, pts, false) < tol) {
        return el;
      }
    }
    if (!interior) return null;
    const rooms = elements.filter((el) => el.type === 'room' && G.pointInPolygon(p, el.pts));
    rooms.sort((a, b) => G.polygonArea(a.pts) - G.polygonArea(b.pts));
    return rooms[0] || null;
  }

  function translate(el, d) {
    const next = { ...el };
    for (const key of ['a', 'b', 'c', 'p']) if (next[key]) next[key] = G.add(next[key], d);
    if (next.pts) next.pts = next.pts.map((q) => G.add(q, d));
    return next;
  }

  /* Every wall-like segment a door, window or new wall can snap to. */
  function wallSegments(elements) {
    const out = [];
    for (const el of elements) {
      if (el.type === 'wall') out.push({ a: el.a, b: el.b, id: el.id });
      if (el.type === 'room') {
        el.pts.forEach((p, i) => out.push({ a: p, b: el.pts[(i + 1) % el.pts.length], id: el.id }));
      }
    }
    return out;
  }

  const Model = {
    uid, TYPE_NAMES, LINEAR, BOXED, KEYWORDS, outline, center, convert, applyLabel,
    hitTest, translate, wallSegments, distanceToEdges,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  else root.Model = Model;
})(this);
