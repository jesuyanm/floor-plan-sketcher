/* A door or window measured the way a builder reads an elevation: how wide and tall it is, how far its foot and
   head are off the floor, and how much wall is left to each side, seen from inside the room. */
(function (root) {
  'use strict';

  const G = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./geometry.js') : root.Geo;
  const mesh = () => (typeof module !== 'undefined' && module.exports ? require('./mesh3d.js') : root.Mesh3D);

  /* Every straight wall in the plan, whether drawn on its own or as a side of a room. */
  function walls(elements, usual) {
    const out = [];
    for (const el of elements) {
      if (el.type === 'wall' && el.a) out.push({ a: el.a, b: el.b, t: el.thick || usual, high: el.high });
      if (el.type !== 'room' || el.zone || !el.pts) continue;
      el.pts.forEach((p, i) => {
        const q = el.pts[(i + 1) % el.pts.length];
        if (!(Math.abs(p.arc) >= 1)) out.push({ a: p, b: q, t: p.t || usual, high: p.high, room: el });
      });
    }
    return out.filter((w) => G.dist(w.a, w.b) > 0.05);
  }

  function inside(p, pts) {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x)) hit = !hit;
    }
    return hit;
  }

  /* The wall an opening sits in: which way is "right" to someone facing it, where the clear wall starts and ends
     on each side of the opening, and how high it stands. Null when the opening is not in a straight wall. */
  function host(elements, o, { thickness = 0.15, height = 2.4 } = {}) {
    if (!o || !o.a || !o.b) return null;
    const all = walls(elements, thickness), middle = G.mid(o.a, o.b), along = G.unit(G.sub(o.b, o.a));
    let own = null;
    for (const w of all) {
      const d = G.unit(G.sub(w.b, w.a)), hit = G.projectOnSegment(middle, w.a, w.b);
      if (hit.distance > w.t / 2 + 0.08 || Math.abs(G.dot(d, along)) < 0.95) continue;
      if (!own || hit.distance < own.distance) own = { ...w, d, distance: hit.distance };
    }
    if (!own) return null;

    // stand inside: on the side of the wall that has a room, if only one side does
    const n = { x: -own.d.y, y: own.d.x };
    const rooms = elements.filter((e) => e.type === 'room' && e.pts);
    const on = (s) => rooms.some((r) => inside(G.add(middle, G.mul(n, s * (own.t / 2 + 0.2))), r.pts));
    const front = on(1), back = on(-1);
    let u;
    if (front !== back) {
      const viewer = front ? n : G.mul(n, -1);
      u = { x: viewer.y, y: -viewer.x };
    } else u = own.d.x > 0.01 || (Math.abs(own.d.x) <= 0.01 && own.d.y > 0) ? own.d : G.mul(own.d, -1);

    const at = (p) => G.dot(G.sub(p, own.a), u), off = (p) => Math.abs(G.cross(G.sub(p, own.a), u));
    // one straight run of wall may be drawn as several pieces
    const runs = all.filter((w) => off(w.a) < 0.05 && off(w.b) < 0.05).map((w) => [at(w.a), at(w.b)].sort((x, y) => x - y));
    let [from, to] = [at(o.a), at(o.b)].sort((x, y) => x - y);
    let lo = Math.min(from, ...[at(own.a), at(own.b)]), hi = Math.max(to, ...[at(own.a), at(own.b)]);
    for (let grew = true; grew;) {
      grew = false;
      for (const [x, y] of runs) if (x <= hi + 0.02 && y >= lo - 0.02 && (x < lo - 1e-6 || y > hi + 1e-6)) { lo = Math.min(lo, x); hi = Math.max(hi, y); grew = true; }
    }
    // the clear wall stops at the face of whatever wall meets it
    let left = lo, right = hi;
    for (const w of all) {
      const d = G.sub(w.b, w.a), across = G.cross(u, G.unit(d));
      if (Math.abs(across) < 0.3) continue;
      const s = G.cross(G.sub(own.a, w.a), u) / G.cross(d, u); // where it meets this wall's line, along itself
      const slack = (own.t / 2 + 0.05) / G.len(d);
      if (!(s > -slack && s < 1 + slack)) continue;
      const x = at(G.add(w.a, G.mul(d, s))), half = w.t / 2;
      if (x <= from + 0.02) left = Math.max(left, x + half);
      if (x >= to - 0.02) right = Math.min(right, x - half);
    }
    return { u, origin: own.a, left: Math.min(left, from), right: Math.max(right, to), height: own.high > 0 ? own.high : height };
  }

  const span = (o, h) => [o.a, o.b].map((p) => G.dot(G.sub(p, h.origin), h.u)).sort((x, y) => x - y);

  function measure(o, h) {
    const [from, to] = span(o, h), [sill, head] = mesh().heights(o, h.height);
    return { width: to - from, tall: head - sill, sill, head, left: from - h.left, right: h.right - to };
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* The opening with one of those measurements changed to `value` metres. It stays inside its wall. */
  function set(o, h, key, value) {
    if (!(value >= 0)) return o;
    const m = measure(o, h), [from, to] = span(o, h), room = h.right - h.left;
    const moved = (start, width) => {
      const centre = start + width / 2 - (from + to) / 2, shift = G.mul(h.u, centre);
      const dir = G.unit(G.sub(o.b, o.a)), mid = G.add(G.mid(o.a, o.b), shift);
      return { ...o, a: G.sub(mid, G.mul(dir, width / 2)), b: G.add(mid, G.mul(dir, width / 2)) };
    };
    if (key === 'width') {
      const width = clamp(value, 0.2, Math.max(0.2, room));
      return moved(clamp((from + to - width) / 2, h.left, h.right - width), width);
    }
    if (key === 'left') return moved(clamp(h.left + value, h.left, h.right - m.width), m.width);
    if (key === 'right') return moved(clamp(h.right - value - m.width, h.left, h.right - m.width), m.width);
    const window_ = o.type === 'window';
    if (key === 'tall' || key === 'head') { const { winTop, ...typed } = o; o = typed; } // a typed height ends "to the ceiling"
    if (key === 'sill') {
      if (!window_) return o;
      const sill = clamp(value, 0, h.height - 0.15);
      return { ...o, lift: sill, tall: clamp(m.tall, 0.15, h.height - sill) };
    }
    if (key === 'tall' || key === 'head') {
      const tall = clamp(key === 'head' ? value - m.sill : value, 0.15, h.height - m.sill);
      return window_ ? { ...o, lift: m.sill, tall } : { ...o, tall };
    }
    return o;
  }

  const Openings = { host, measure, set, walls };
  if (typeof module !== 'undefined' && module.exports) module.exports = Openings;
  else root.Openings = Openings;
})(typeof window !== 'undefined' ? window : globalThis);
