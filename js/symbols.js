/* Recognises fittings drawn the way they look from above with a few strokes:
   a toilet as a tank and a bowl, a stove as a box with rings, and so on. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const G = node ? require('./geometry.js') : root.Geo;
  const L = node ? require('./library.js') : root.Library;
  const M = node ? require('./model.js') : root.Model;

  function describe(raw) {
    const pts = G.resample(raw, 48);
    const box = G.bbox(pts);
    const size = Math.hypot(box.w, box.h);
    const length = G.pathLength(raw);
    const gap = G.dist(pts[0], pts[pts.length - 1]);
    const closed = gap < size * 0.35 && length > size * 1.8;
    const rect = G.minAreaRect(pts);
    const fill = closed ? G.polygonArea(pts) / (rect.area || 1) : 0;
    return {
      box, size, length, closed,
      straight: gap > length * 0.88,
      round: closed && fill > 0.55 && fill < 0.86,
      c: { x: box.cx, y: box.cy },
    };
  }

  const inside = (small, big) => small.c.x > big.box.minX && small.c.x < big.box.maxX
    && small.c.y > big.box.minY && small.c.y < big.box.maxY && small.size < big.size * 0.8;

  const apart = (a, b) => Math.max(0,
    Math.max(a.box.minX - b.box.maxX, b.box.minX - a.box.maxX),
    Math.max(a.box.minY - b.box.maxY, b.box.minY - a.box.maxY));

  /* A library element at the sketch's centre, turned to face the way it was drawn. */
  function fitting(name, centre, angle, size) {
    const entry = L.ITEMS.find((i) => i.name === name);
    const element = { id: M.uid(), ...L.make(entry, G.snapPoint(centre, 0.05)), angle };
    if (size) Object.assign(element, size);
    return element;
  }

  /* Keep a drawn size, but within what the thing can really be. */
  const near = (drawn, normal) => G.roundTo(Math.min(normal * 1.3, Math.max(normal * 0.75, drawn)), 0.05);

  /* A tank across the back and a bowl in front of it. */
  function toilet(parts) {
    if (parts.length < 2 || parts.length > 3) return null;
    const [a, b] = parts.slice().sort((x, y) => y.size - x.size);
    if (inside(b, a) || apart(a, b) > Math.min(a.size, b.size) * 0.4) return null;
    for (const [tank, bowl] of [[a, b], [b, a]]) {
      const dx = tank.c.x - bowl.c.x, dy = tank.c.y - bowl.c.y;
      const upright = Math.abs(dy) >= Math.abs(dx);
      const across = upright ? tank.box.w : tank.box.h, deep = upright ? tank.box.h : tank.box.w;
      const bowlDeep = upright ? bowl.box.h : bowl.box.w, bowlAcross = upright ? bowl.box.w : bowl.box.h;
      const curved = bowl.round || (!bowl.closed && !bowl.straight && bowl.length > bowl.size * 1.3);
      if (!curved || tank.straight || across < deep * 1.3 || bowlDeep < deep * 0.9) continue;
      if (across < bowlAcross * 0.7 || across > bowlAcross * 2.5) continue;
      // the symbol is drawn with its tank at the top
      const angle = upright ? (dy < 0 ? 0 : Math.PI) : (dx > 0 ? Math.PI / 2 : -Math.PI / 2);
      return angle;
    }
    return null;
  }

  /* strokes are in metres. Returns { key, name, elements, others } or null. */
  function recognise(strokes) {
    if (strokes.length < 2 || strokes.length > 8) return null;
    const parts = strokes.map(describe);
    const all = G.bbox(strokes.flat());
    const centre = { x: all.cx, y: all.cy };
    if (all.w > 3.5 || all.h > 3.5) return null; // that big is walls, not a fitting

    const result = (key, name, element, others = []) => ({
      key, name, element,
      others: others.map(([otherKey, otherName, entry]) => ({ key: otherKey, name: otherName, element: fitting(entry, centre, 0) })),
    });

    const angle = toilet(parts);
    if (angle !== null) {
      return result('toilet', 'toilet', fitting('Toilet', centre, angle), [['sink', 'Basin', 'Basin']]);
    }

    const outer = parts.slice().sort((x, y) => y.size - x.size)[0];
    const held = parts.filter((p) => p !== outer && inside(p, outer));
    if (!outer.closed || held.length !== parts.length - 1) return null;
    const long = Math.max(outer.box.w, outer.box.h), short = Math.min(outer.box.w, outer.box.h);
    const sideways = outer.box.w > outer.box.h;
    const rings = held.filter((p) => p.round);
    const lines = held.filter((p) => p.straight);

    if (rings.length >= 3) return result('stove', 'cooker', fitting('Cooker', centre, 0));
    if (lines.length === 2 && long < short * 1.35) return result('shower', 'shower', fitting('Shower', centre, 0));
    if (held.length === 1 && held[0].round) {
      if (long > short * 1.7) {
        const size = { w: near(long, 1.7), h: near(short, 0.75) };
        return result('bath', 'bathtub', fitting('Bathtub', centre, sideways ? 0 : Math.PI / 2, size));
      }
      return result('sink', 'basin', fitting('Basin', centre, 0), [['table', 'Table', 'Table']]);
    }
    // pillows: one or two small boxes, or a fold line, towards one end of a long box
    const pillows = held.filter((p) => !p.straight && p.size < outer.size * 0.6);
    if (long > short * 1.15 && (pillows.length >= 1 || lines.length === 1)) {
      const mark = (pillows[0] || lines[0]).c;
      const turned = sideways ? (mark.x < outer.c.x ? -Math.PI / 2 : Math.PI / 2) : (mark.y < outer.c.y ? 0 : Math.PI);
      return result('bed', 'bed', fitting('Double bed', centre, turned, { w: near(short, 1.4), h: near(long, 1.9) }));
    }
    return null;
  }

  const Symbols = { recognise };

  if (node) module.exports = Symbols;
  else root.Symbols = Symbols;
})(this);
