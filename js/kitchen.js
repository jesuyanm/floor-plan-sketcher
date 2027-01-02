/* The kitchen: base and corner cabinets, sinks with real bowls, ranges, cooktops, wall ovens and hoods, drawn to
   shop sizes. Same kit and axes as redrawn.js: x across the width, y from the back (-hd) to the front (+hd),
   heights in metres. A corner cabinet stands with a wall behind it and a wall on its left.

   Also the two things that make a run look fitted: `run` clicks cabinets together as they are moved, and `joins`
   tells each cabinet which of its sides meets a neighbour, so one countertop carries across without a seam. */
(function (root) {
  'use strict';

  const Appliances = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./appliances.js') : root.Appliances;

  const D = () => (typeof module !== 'undefined' && module.exports ? require('./detail3d.js') : root.Detail3D);

  const DEEP = 0.6096, TOP = 0.9144, SLAB = 0.04, TOE = 0.1, PROUD = 0.025;
  const STEEL = '#c3c5c3', DARKSTEEL = '#55575a', GLASS = '#17181b', RACK = '#6d6f73', IRON = '#2b2b2c',
    ENAMEL = '#f0efeb', CAST = '#3a3a3c', CHROME = '#d3d6d8', BLACKPAINT = '#232325', RED = '#a02c28', INSIDE = '#d9d2c4';

  /* ---------- which pieces belong to a run ---------- */
  const PLAIN_BASE = ['basecab', 'drawerbase', 'sinkbase', 'hobbase', 'doublesink', 'dishwasher', 'cornercab', 'kbase', 'ksink', 'kcorner'];
  const unitOf = (el) => el.unit || {};
  const isCorner = (el) => el.style === 'cornercab' || (el.style === 'kcorner' && !['blind', 'lemans'].includes(unitOf(el).type));
  /* A piece that carries the countertop on. */
  const topped = (el) => el.type === 'furniture' && !(el.lift > 0) && (
    (el.style === 'kunit' && (unitOf(el).kind || 'base') === 'base')
    || (PLAIN_BASE.includes(el.style) && !(el.style === 'kcorner' && unitOf(el).wall)));
  /* Anything that stands in a line of cabinets and should click against its neighbours. */
  const inRun = (el) => el.type === 'stove' || (el.type === 'furniture' && (topped(el)
    || ['kunit', 'wallcab', 'glasscab', 'reededcab', 'kcorner', 'krange', 'range', 'ktower', 'walloven', 'oventower', 'pantry', 'larder4',
      'openlarder', 'larderwall', 'pantrywall', 'ovenwall', 'fridgesurround', 'steelfridge', 'frenchfridge', 'winecooler', 'trashpull', 'kfridge', 'kpantry'].includes(el.style)))
    || el.type === 'fridge';
  /* Things up on the wall only line up with other things up on the wall. */
  const high = (el) => (el.lift > 0 && el.lift >= 1) || ['wallcab', 'glasscab', 'reededcab', 'kshelf'].includes(el.style) || !!unitOf(el).wall || unitOf(el).kind === 'wall';

  const turned = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
  const local = (of, p) => turned({ x: p.x - of.c.x, y: p.y - of.c.y }, -(of.angle || 0));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /* Move a cabinet the last little way so that it sits flush against a neighbour: side by side with the backs in
     line, or round a corner with its side against the other's front. */
  function run(el, elements, reach = 0.15) {
    if (!inRun(el)) return el;
    let best = null;
    for (const o of elements) {
      if (o.id === el.id || !o.c || !inRun(o) || high(o) !== high(el)) continue;
      const rel = wrap((el.angle || 0) - (o.angle || 0)), quarter = Math.round(rel / (Math.PI / 2));
      if (Math.abs(rel - quarter * (Math.PI / 2)) > 0.21) continue;
      const p = local(o, el.c), spots = [];
      if (quarter === 0) {
        for (const s of [-1, 1]) spots.push({ x: s * (o.w + el.w) / 2, y: (el.h - o.h) / 2 });
      } else if (Math.abs(quarter) === 1) {
        // the two backs run along the two walls of the corner; this one's end butts the other's face
        spots.push({ x: quarter * (o.w / 2 - el.h / 2), y: (o.h + el.w) / 2 }); // turned left, it runs on past the left end
      }
      for (const spot of spots) {
        const miss = Math.hypot(p.x - spot.x, p.y - spot.y);
        if (miss <= reach && (!best || miss < best.miss)) {
          const back = turned(spot, o.angle || 0);
          best = { miss, c: { x: o.c.x + back.x, y: o.c.y + back.y }, angle: wrap((o.angle || 0) + quarter * (Math.PI / 2)) };
        }
      }
    }
    return best ? { ...el, c: best.c, angle: best.angle } : el;
  }

  /* Cabinets set down nearly in line are drawn exactly in line: backs level, fronts in one plane and no sliver of
     a gap between them, so a plan laid out by hand still looks fitted. Only the copies returned are changed. */
  function flush(elements) {
    const out = elements.slice(), fits = (e) => e.c && topped(e) && !isCorner(e);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < out.length; i++) {
        if (!fits(out[i])) continue;
        for (let j = i + 1; j < out.length; j++) {
          const a = out[i], b = out[j];
          if (!fits(b) || Math.abs(wrap((b.angle || 0) - (a.angle || 0))) > 0.06) continue;
          const p = local(a, b.c), side = Math.sign(p.x), gap = Math.abs(p.x) - (a.w + b.w) / 2;
          const off = p.y - b.h / 2 + a.h / 2; // how far b's back stands from a's
          if (gap < -0.05 || gap > 0.06 || Math.abs(off) > 0.08) continue;
          const back = Math.min(-a.h / 2, -a.h / 2 + off), level = Math.abs(a.h - b.h) <= 0.045;
          const deepA = level ? Math.max(a.h, b.h) : a.h, deepB = level ? deepA : b.h;
          if (Math.abs(gap) < 0.001 && Math.abs(off) < 0.001 && deepA === a.h && deepB === b.h && b.angle === a.angle) continue;
          const at = (x, y) => { const q = turned({ x, y }, a.angle || 0); return { x: a.c.x + q.x, y: a.c.y + q.y }; };
          // each takes up half of the gap, so the far ends stay where they were put
          out[j] = { ...b, angle: a.angle, h: deepB, w: b.w + gap / 2, c: at(side * (Math.abs(p.x) - gap / 4), back + deepB / 2) };
          out[i] = { ...a, h: deepA, w: a.w + gap / 2, c: at(side * gap / 4, back + deepA / 2) };
        }
      }
    }
    return out;
  }

  /* Base cabinets drawn 60 or 62 cm deep left little steps in the counter wherever two met. They are all one
     depth, 61 cm (24 in), with their backs staying where they are. Returns null when nothing needs it. */
  const BASE_DEEP = 0.6096;
  function standard(elements) {
    let changed = 0;
    const out = elements.map((el) => {
      if (!(el.c && topped(el) && !['cornercab', 'kcorner'].includes(el.style) && el.h > 0.589 && el.h < 0.631 && Math.abs(el.h - BASE_DEEP) > 0.0005)) return el;
      const shift = turned({ x: 0, y: (BASE_DEEP - el.h) / 2 }, el.angle || 0);
      changed++;
      return { ...el, h: BASE_DEEP, c: { x: el.c.x + shift.x, y: el.c.y + shift.y } };
    });
    return changed ? out : null;
  }

  /* A corner cabinet brought into the corner of a room turns itself so that both walls are behind it. */
  function nook(el, elements, segments, thickness = 0.15, reach = 0.35) {
    if (!(el.type === 'furniture' && isCorner(el))) return el;
    const walls = segments(elements);
    let best = null;
    for (let turn = 0; turn < 4; turn++) {
      const angle = wrap((el.angle || 0) + turn * (Math.PI / 2));
      let c = el.c, miss = 0, found = 0;
      for (const side of [{ n: { x: 0, y: -1 }, half: el.h / 2 }, { n: { x: -1, y: 0 }, half: el.w / 2 }]) {
        const out = turned(side.n, angle);
        let near = null;
        for (const wall of walls) {
          const dx = wall.b.x - wall.a.x, dy = wall.b.y - wall.a.y, l = Math.hypot(dx, dy);
          if (l < 0.2 || Math.abs((dx * out.x + dy * out.y) / l) > 0.1) continue;
          const t = ((c.x - wall.a.x) * dx + (c.y - wall.a.y) * dy) / (l * l);
          if (t < -0.05 || t > 1.05) continue;
          const away = (wall.a.x + dx * t - c.x) * out.x + (wall.a.y + dy * t - c.y) * out.y;
          if (away < 0) continue;
          const gap = away - (wall.t || thickness) / 2 - side.half;
          if (Math.abs(gap) <= reach && (!near || Math.abs(gap) < Math.abs(near.gap))) near = { gap, out };
        }
        if (near) { found++; miss += Math.abs(near.gap); c = { x: c.x + near.out.x * near.gap, y: c.y + near.out.y * near.gap }; }
      }
      if (found === 2 && (!best || miss < best.miss)) best = { miss, c, angle };
    }
    return best ? { ...el, c: best.c, angle: best.angle } : el;
  }

  /* How far off the floor a hung cabinet or hood starts, or null for anything a backsplash does not stop under. */
  const underside = (o) => {
    const style = o.style || '', s = unitOf(o);
    const hung = ['wallcab', 'glasscab', 'reededcab', 'underlight'].includes(style) || (style === 'kunit' && s.kind === 'wall') || (style === 'kcorner' && s.wall);
    if (hung) return o.lift > 0 ? o.lift : 1.4;
    return /hood$/.test(style) && o.lift > 1 ? o.lift : null;
  };

  /* A backsplash covers wall and nothing else: it is cut round windows, doors and openings, trim and all, stops
     where its wall ends, and climbs to meet the underside of a cabinet or hood hung a little above it.
     { cuts: [{ x0, x1 } along its face, { z0, z1 } off the floor], rise: how much taller it is drawn }. */
  function splashes(elements, height, of) {
    const tiles = elements.filter((e) => e.c && String(e.style || '').startsWith('splash'));
    if (!tiles.length) return;
    const holes = elements.filter((e) => e.a && e.b && ['window', 'door', 'opening', 'sliding'].includes(e.type));
    const walls = elements.filter((e) => e.type === 'wall' && e.a && e.b);
    for (const a of tiles) {
      const hw = a.w / 2, back = -a.h / 2, sill0 = a.lift > 0 ? a.lift : 0, own = sill0 + (a.tall > 0 ? a.tall : 0.4572);
      // on the same wall: running the same way, within the thickness of a wall of the tile's back
      const behind = (from, to) => {
        const p = local(a, from), q = local(a, to);
        return Math.abs(p.y - q.y) <= 0.05 && p.y <= back + 0.15 && p.y >= back - 0.35 ? [Math.min(p.x, q.x), Math.max(p.x, q.x)] : null;
      };
      const cuts = [], cut = (x0, x1, z0, z1) => { x0 = Math.max(-hw, x0); x1 = Math.min(hw, x1); if (x1 - x0 > 0.02 && z1 - z0 > 0.01) cuts.push({ x0, x1, z0, z1 }); };

      // hung cabinets and hoods just above: the tile runs up to meet them
      const meets = elements.flatMap((o) => {
        const low = o.c ? underside(o) : null;
        if (low === null || low <= own + 0.005 || low - own > 1 || Math.abs(wrap((o.angle || 0) - (a.angle || 0))) > 0.04) return [];
        const p = local(a, o.c);
        if (Math.abs(p.y - o.h / 2 - back) > 0.25 || p.x + o.w / 2 <= -hw || p.x - o.w / 2 >= hw) return [];
        return [{ x0: Math.max(-hw, p.x - o.w / 2), x1: Math.min(hw, p.x + o.w / 2), z: low }];
      });
      // it climbs by itself only while its height has not been typed by hand: a typed height is the height
      const top = a.sized ? own : meets.reduce((z, m) => Math.max(z, m.z), own), rise = top - own;
      if (rise > 0) { // above its own height it shows only where something is there to meet
        const xs = [...new Set([-hw, hw, ...meets.flatMap((m) => [m.x0, m.x1])])].sort((x, y) => x - y);
        for (let i = 0; i + 1 < xs.length; i++) {
          const mid = (xs[i] + xs[i + 1]) / 2, reach = meets.reduce((z, m) => (mid > m.x0 && mid < m.x1 ? Math.max(z, m.z) : z), own);
          cut(xs[i], xs[i + 1], reach, top);
        }
      }

      for (const o of holes) {
        const span = behind(o.a, o.b);
        if (!span) continue;
        const window_ = o.type === 'window';
        const sill = !window_ ? 0 : o.lift >= 0 ? o.lift : o.style === 'high' ? height - 0.7 : o.style === 'picture' ? 0.5 : 0.9;
        let head = sill + (o.tall > 0 ? o.tall : !window_ ? 2.05 : o.style === 'high' ? 0.5 : o.style === 'picture' ? 1.6 : 1.2);
        if (window_ && o.winTop) head = height; // to the ceiling, or with its moulding filling the rest
        cut(span[0], span[1], window_ ? sill - 0.03 : 0, head + 0.065);
      }

      const runs = walls.map((w) => behind(w.a, w.b)).filter(Boolean).filter(([x0, x1]) => x1 > -hw && x0 < hw);
      if (runs.length) {
        const from = Math.min(...runs.map((r) => r[0])), to = Math.max(...runs.map((r) => r[1]));
        cut(-hw, from - 0.08, 0, Math.max(top, height));
        cut(to + 0.08, hw, 0, Math.max(top, height));
      }
      if (cuts.length) of(a).cuts = cuts;
      if (rise > 0) of(a).rise = rise;
    }
  }

  /* Two cupboards side by side share one run of moulding: it does not stick out into the neighbour. */
  const CROWNED = ['kunit', 'wallcab', 'glasscab', 'reededcab', 'kcorner', 'kpantry', 'pantry', 'ktower', 'kfridge', 'pantrywall', 'ovenwall', 'larder4', 'openlarder', 'larderwall', 'bookshelf', 'builtinshelves'];
  const crowned = (e) => e.c && CROWNED.includes(e.style) && !(e.style === 'kunit' && (unitOf(e).kind || 'base') === 'base') && !(e.style === 'kcorner' && !unitOf(e).wall);
  const crownTop = (e, height) => {
    if (e.cab === 'ceiling' || e.cab === 'stacked' || e.reach) return height;
    const hung = underside(e), kind = unitOf(e).kind;
    return (e.lift > 0 ? e.lift : hung || 0) + (e.tall > 0 ? e.tall : hung !== null ? 0.75 : e.style === 'pantry' ? 2.1 : kind === 'tall' ? 2.4 : 2.2);
  };
  function crowns(elements, of) {
    const all = elements.filter(crowned);
    for (const a of all) {
      for (const b of all) {
        if (a === b || Math.abs(wrap((b.angle || 0) - (a.angle || 0))) > 0.04) continue;
        const p = local(a, b.c);
        if (Math.abs((p.y - b.h / 2) + a.h / 2) > 0.08 || Math.abs(Math.abs(p.x) - (a.w + b.w) / 2) > 0.035) continue;
        // a shorter neighbour leaves this crown free to turn the corner above it
        if (crownTop(b, 9) < crownTop(a, 9) - 0.03) continue;
        of(a)[p.x > 0 ? 'cr' : 'cl'] = true;
      }
    }
  }

  const TOP_KEYS = ['counter', 'edge', 'over', 'splash', 'topThick'];
  /* Every cabinet sharing a countertop with any of `ids`, through the joins found by `joins`. */
  function runOf(met, ids) {
    const all = new Set(ids);
    for (const id of all) for (const next of (met.get(id) || {}).next || []) all.add(next);
    return all;
  }

  /* For each cabinet, the sides that meet a neighbour ({ l, r, f }) and the hole a sink set over it needs. */
  function joins(elements, height = 2.74) {
    const out = new Map();
    const of = (el) => { if (!out.has(el.id)) out.set(el.id, {}); return out.get(el.id); };
    const bases = elements.filter((e) => e.c && topped(e));
    const link = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { const o = of(p); if (!o.next) Object.defineProperty(o, 'next', { value: [] }); o.next.includes(q.id) || o.next.push(q.id); } };
    for (const a of bases) {
      for (const b of bases) {
        if (a === b) continue;
        const rel = wrap((b.angle || 0) - (a.angle || 0)), p = local(a, b.c);
        if (Math.abs(rel) < 0.04) {
          if (Math.abs((p.y - b.h / 2) + a.h / 2) > 0.06) continue;
          if (Math.abs(p.x - (a.w + b.w) / 2) < 0.03) { of(a).r = true; of(b).l = true; link(a, b); }
        } else if (isCorner(a) && Math.abs(rel + Math.PI / 2) < 0.04) { // the run going off along the corner's left wall
          if (Math.abs(p.x - b.h / 2 + a.w / 2) < 0.06 && Math.abs(p.y - (a.h + b.w) / 2) < 0.03) { of(a).f = true; of(b).r = true; link(a, b); }
        }
      }
    }
    splashes(elements, height, of);
    crowns(elements, of);
    // a run shares one countertop: whoever has no choice of their own takes the first one made in it
    const byId = new Map(bases.map((e) => [e.id, e]));
    for (const a of bases) {
      if (!out.has(a.id) || out.get(a.id).top) continue;
      const ids = runOf(out, [a.id]), top = {};
      for (const key of TOP_KEYS) {
        const from = [...ids].map((id) => byId.get(id)).find((e) => e && e[key]);
        if (from) top[key] = from[key];
      }
      if (Object.keys(top).length) for (const id of ids) of({ id }).top = top;
    }
    const holed = elements.filter((e) => e.c && (topped(e) || e.style === 'kisland'));
    for (const s of elements) {
      if (s.type !== 'sink' || !s.c) continue;
      for (const a of holed) {
        const p = local(a, s.c), rel = Math.abs(wrap((s.angle || 0) - (a.angle || 0)));
        const w = Math.min(s.w - 0.04, a.w - 0.08), d = Math.min(s.h - 0.04, a.h - 0.08);
        if (rel > 0.04 || w < 0.2 || d < 0.2 || Math.abs(p.x) + w / 2 > a.w / 2 || Math.abs(p.y) + d / 2 > a.h / 2 + 0.03) continue;
        of(a).hole = { x: p.x - w / 2, y: p.y - d / 2, w, d };
        of(s).set = true;
        break;
      }
    }
    return out;
  }

  /* Where cabinets and counters stand against each other. Each seam is the stretch of side they share, as
     { a, b, p, q }: the two ids and the ends on the plan. No line is drawn there, so a run reads as one piece. */
  const APPLIANCE = ['krange', 'range', 'steelfridge', 'frenchfridge', 'kfridge', 'winecooler'];
  const joined = (el) => !!el.c && (el.type === 'counter' || (el.type === 'furniture' && (String(el.style || '').startsWith('splash') || (inRun(el) && !APPLIANCE.includes(el.style)))));
  function seams(elements) {
    const sides = (el) => {
      const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const p = turned({ x: (x * el.w) / 2, y: (y * el.h) / 2 }, el.angle || 0); return { x: el.c.x + p.x, y: el.c.y + p.y }; });
      return ring.map((p, i) => [p, ring[(i + 1) % 4]]);
    };
    const all = elements.filter(joined), out = [];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if (Math.hypot(a.c.x - b.c.x, a.c.y - b.c.y) > (Math.hypot(a.w, a.h) + Math.hypot(b.w, b.h)) / 2 + 0.05) continue;
        for (const [p, q] of sides(a)) {
          const long = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / long, uy = (q.y - p.y) / long;
          for (const [r, s] of sides(b)) {
            if (Math.abs(ux * (s.y - r.y) - uy * (s.x - r.x)) > 0.03 * Math.hypot(s.x - r.x, s.y - r.y)) continue;
            if (Math.abs((r.x + s.x) / 2 * -uy + (r.y + s.y) / 2 * ux - (p.x * -uy + p.y * ux)) > 0.02) continue;
            const t0 = (r.x - p.x) * ux + (r.y - p.y) * uy, t1 = (s.x - p.x) * ux + (s.y - p.y) * uy;
            const from = Math.max(0, Math.min(t0, t1)), to = Math.min(long, Math.max(t0, t1));
            if (to - from > 0.05) out.push({ a: a.id, b: b.id, p: { x: p.x + ux * from, y: p.y + uy * from }, q: { x: p.x + ux * to, y: p.y + uy * to } });
          }
        }
      }
    }
    return out;
  }

  /* ---------- the drawing kit ---------- */
  function tools(kit) {
    const { k, el, w, h, hw, hd, b3, C, rod, world, normal } = kit;
    const asked = el.open > 0 ? true : el.open === 0 ? false : null; // opened or shut from the panel
    const s = asked === null ? unitOf(el) : { ...unitOf(el), open: asked }, join = el.join || {};
    const at = (x, y) => k.at(x, y);
    const prism = (pts, z0, z1, c, o) => b3.prism(pts.map(([x, y]) => at(x, y)), k.base + z0, k.base + z1, c, o);
    const solid = (x0, y0, x1, y1, z0, z1, c, o) => {
      if (x1 - x0 > 0.001 && y1 - y0 > 0.001 && z1 - z0 > 0.001) prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, c, o);
    };
    // cabinet wood the size of a body is a cupboard: opened, it is a case with shelves in it
    const box = (x0, y0, x1, y1, z0, z1, c, o) => {
      if (c === C.wood && !o && D().hollow(solid, (cx, cy, rx, ry, a, b, col, opt) => prism(Array.from({ length: 14 }, (_, i) => [cx + Math.cos((i / 14) * Math.PI * 2) * rx, cy + Math.sin((i / 14) * Math.PI * 2) * ry]), a, b, col, opt), x0, y0, x1, y1, z0, z1, c)) return;
      solid(x0, y0, x1, y1, z0, z1, c, o);
    };
    const line = (a, b) => b3.stroke(world(...a), world(...b));
    const round = (cx, cy, rx, ry, z0, z1, c, o) => prism(Array.from({ length: 20 }, (_, i) => [cx + Math.cos((i / 20) * Math.PI * 2) * rx, cy + Math.sin((i / 20) * Math.PI * 2) * ry]), z0, z1, c, o);
    const knobColour = D().hwColour(C.brass);
    /* A shaker front (or whatever fronts were chosen) facing +y, on a face at `yf`. */
    const front = (u, wide, z0, z1, pull, yf = hd - PROUD) => D().shaker(
      (a, aw, out, thick, lo, hi, c, o) => box(a, yf + out, a + aw, yf + out + thick, lo, hi, c, o),
      u, wide, z0, z1, C.wood, knobColour, pull);
    /* A front on a face running from (x0, y0) to (x1, y1), looking out of the cabinet: for angled doors. */
    const facing = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, nx = uy, ny = -ux;
      const p = (a, o) => [x0 + ux * a + nx * o, y0 + uy * a + ny * o];
      return { len, place: (a, aw, out, thick, lo, hi, c, o) => prism([p(a, out), p(a + aw, out), p(a + aw, out + thick), p(a, out + thick)], lo, hi, c, o) };
    };
    const faceOn = (x0, y0, x1, y1, z0, z1, pull) => {
      const f = facing(x0, y0, x1, y1);
      D().shaker(f.place, 0.004, f.len - 0.008, z0, z1, C.wood, knobColour, pull);
    };

    /* A countertop over `pts`, ruled only where it really ends: an edge named in `open` carries on into a
       neighbour and gets no line, so the run reads as one slab. */
    const counter = (pts, open = [], z1 = TOP, shaped = null, edge = '') => {
      let z0 = z1 - SLAB;
      if (!shaped) prism(pts, z0, z1, C.marble, { bare: true, flat: true });
      else { // built up in slices, each reaching as far as the edge's profile does at that height
        const set = b3.worktop, thick = (set && set.th) || SLAB, colour = (set && set.colour) || C.marble;
        z0 = z1 - thick;
        b3.worktop = null; // the chosen thickness and stone are already applied here, slice by slice
        for (const [from, to, out] of D().EDGES[edge]) prism(shaped(out), z0 + thick * from, z0 + thick * to, colour, { bare: true, flat: true, mat: set && set.mat });
        b3.worktop = set;
        if (set) b3.sawTop = true;
      }
      pts.forEach((p, i) => {
        if (open.includes(i)) return;
        const q = pts[(i + 1) % pts.length];
        line([p[0], p[1], z1], [q[0], q[1], z1]);
        line([p[0], p[1], z0], [q[0], q[1], z0]);
        if (!open.includes((i + pts.length - 1) % pts.length)) line([p[0], p[1], z0], [p[0], p[1], z1]);
        if (!open.includes((i + 1) % pts.length)) line([q[0], q[1], z0], [q[0], q[1], z1]);
      });
    };
    /* A straight top with room left for each hole. */
    const top = (hole, z1 = TOP, y1 = hd + PROUD) => {
      const z0 = z1 - SLAB, y0 = -hd;
      const strips = hole ? [[-hw, y0, hole.x, y1], [hole.x + hole.w, y0, hw, y1], [hole.x, y0, hole.x + hole.w, hole.y], [hole.x, hole.y + hole.d, hole.x + hole.w, y1]] : [[-hw, y0, hw, y1]];
      for (const [a, b, c, d] of strips) box(a, b, c, d, z0, z1, C.marble, { bare: true, flat: true });
      const edge = (a, b) => { for (const z of [z0, z1]) line([a[0], a[1], z], [b[0], b[1], z]); };
      const through = !!hole && hole.y + hole.d >= y1 - 0.001; // an apron sink breaks the front edge
      if (!through) edge([-hw, y1], [hw, y1]);
      else {
        for (const [a, b] of [[-hw, hole.x], [hole.x + hole.w, hw]]) edge([a, y1], [b, y1]);
        for (const x of [hole.x, hole.x + hole.w]) line([x, y1, z0], [x, y1, z1]);
      }
      edge([-hw, y0], [hw, y0]);
      for (const [x, shut] of [[-hw, !join.l], [hw, !join.r]]) if (shut) {
        edge([x, y0], [x, y1]);
        for (const y of [y0, y1]) line([x, y, z0], [x, y, z1]);
      }
      if (hole) for (const [a, b] of [[[hole.x, hole.y], [hole.x + hole.w, hole.y]], [[hole.x + hole.w, hole.y], [hole.x + hole.w, hole.y + hole.d]],
        ...(through ? [] : [[[hole.x + hole.w, hole.y + hole.d], [hole.x, hole.y + hole.d]]]), [[hole.x, hole.y + hole.d], [hole.x, hole.y]]]) edge(a, b);
    };
    /* The recessed base, run through to a neighbour so there is no notch between them. */
    const toe = (x0 = -hw + (join.l ? 0 : 0.02), x1 = hw - (join.r ? 0 : 0.02), y1 = hd - 0.08) => {
      // finished end panels run to the floor beside the cabinet, as chosen
      for (const [side, x] of [['left', -hw], ['right', hw - 0.019]]) {
        if (el.ends === side || el.ends === 'both') box(x, -hd, x + 0.019, hd - 0.0005, 0, el.tall > 1.5 ? el.tall : TOP - SLAB, C.wood);
      }
      if (el.toe === 'legs') { // turned feet under a free-standing piece, the floor showing between them
        for (const x of [x0 + 0.04, x1 - 0.04]) for (const y of [-hd + 0.07, hd - 0.09]) {
          round(x, y, 0.022, 0.022, 0.018, TOE, C.wood);
          round(x, y, 0.016, 0.016, 0, 0.018, DARKSTEEL);
        }
        return;
      }
      box(x0, -hd + 0.02, x1, el.toe === 'flush' ? hd - PROUD : y1, 0, TOE, C.wood, { quiet: true }); // the same wood or paint as the cabinet
    };

    /* An open-topped cabinet: two sides, back and floor, so what is inside can be seen. */
    const shell = (z0 = TOE, z1 = TOP - SLAB) => {
      box(-hw, -hd, -hw + 0.018, hd - PROUD, z0, z1, C.wood);
      box(hw - 0.018, -hd, hw, hd - PROUD, z0, z1, C.wood);
      box(-hw + 0.018, -hd, hw - 0.018, -hd + 0.015, z0, z1, C.wood);
      box(-hw + 0.018, -hd + 0.015, hw - 0.018, hd - PROUD, z0, z0 + 0.018, INSIDE);
    };
    /* A wire basket or drawer pulled forward by `out`, with its things in it. */
    const basket = (x0, x1, z, out, goods = true) => {
      const y0 = -hd + 0.06 + out, y1 = hd - 0.06 + out;
      box(x0, y0, x1, y1, z, z + 0.012, INSIDE);
      for (const rise of [0.06, 0.1]) {
        for (const x of [x0, x1 - 0.008]) box(x, y0, x + 0.008, y1, z + rise, z + rise + 0.008, CHROME);
        for (const y of [y0, y1 - 0.008]) box(x0, y, x1, y + 0.008, z + rise, z + rise + 0.008, CHROME);
      }
      for (const x of [x0, x1 - 0.008]) for (const y of [y0, (y0 + y1) / 2, y1 - 0.008]) box(x, y, x + 0.008, y + 0.008, z, z + 0.1, CHROME);
      if (!goods) return;
      const n = Math.max(1, Math.floor((x1 - x0) / 0.17));
      for (let i = 0; i < n; i++) {
        const cx = x0 + ((x1 - x0) / n) * (i + 0.5), cy = (y0 + y1) / 2 + (i % 2 ? 0.07 : -0.05);
        if (i % 2) round(cx, cy, 0.045, 0.045, z + 0.012, z + 0.19, C.pillow);
        else { round(cx, cy, 0.07, 0.07, z + 0.012, z + 0.11, STEEL); round(cx, cy, 0.074, 0.074, z + 0.11, z + 0.122, DARKSTEEL); }
      }
    };

    /* A real bowl: a floor well below the rim, walls all round, a drain. */
    const bowl = (x, y, bw, bd, rim, deep, colour, { radius = 0.05, wall = 0.012, outer = radius } = {}) => {
      const ring = (inset) => {
        const r = Math.max(0.006, Math.min((inset ? radius : outer) - inset * 0.5, (bw - 2 * inset) / 2, (bd - 2 * inset) / 2)), pts = [];
        const cx = x + bw / 2, cy = y + bd / 2, ax = bw / 2 - inset - r, ay = bd / 2 - inset - r;
        [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], n) => {
          for (let i = 0; i <= 6; i++) {
            const a = (n + i / 6) * (Math.PI / 2);
            pts.push([cx + sx * ax + Math.cos(a) * r, cy + sy * ay + Math.sin(a) * r]);
          }
        });
        return pts;
      };
      const foot = rim - deep;
      b3.shell(ring(0).map((p) => at(...p)), ring(wall).map((p) => at(...p)), k.base + foot, k.base + rim, colour);
      prism(ring(wall * 0.5), foot - 0.012, foot, colour);
      // the strainer: a bright flange, the basket sunk in it with its slots, and the knob in the middle
      const dx = x + bw / 2, dy = y + bd * 0.42;
      round(dx, dy, 0.057, 0.057, foot, foot + 0.003, CHROME);
      round(dx, dy, 0.04, 0.04, foot + 0.003, foot + 0.004, DARKSTEEL);
      for (let i = 0; i < 6; i++) round(dx + Math.cos((i / 6) * Math.PI * 2) * 0.025, dy + Math.sin((i / 6) * Math.PI * 2) * 0.025, 0.006, 0.006, foot + 0.004, foot + 0.0045, C.black, { bare: true });
      round(dx, dy, 0.011, 0.011, foot + 0.004, foot + 0.01, CHROME);
    };

    /* The front of a fireclay or metal apron sink: one thick slab, its two front corners and its top and
       bottom edges rounded over, as they come out of the mould. */
    const apronFront = (x0, x1, yFront, z0, z1, colour) => {
      const T = (typeof module !== 'undefined' && module.exports ? require('./crafted.js') : root.Crafted).tools({ b3, world, normal });
      const e = 0.012, r = 0.02, back = yFront - 0.035;
      const ring = (inset, z) => {
        const a = x0 + inset, b = x1 - inset, f = yFront - inset, q = Math.max(0.008, r - inset), pts = [[a, back, z], [b, back, z]];
        for (const [cx, from] of [[b - q, 0], [a + q, 1]]) for (let i = 0; i <= 5; i++) {
          const turn = (from + i / 5) * (Math.PI / 2);
          pts.push([cx + Math.cos(turn) * q, f - q + Math.sin(turn) * q, z]);
        }
        return pts;
      };
      T.skin([ring(e, z0), ring(e * 0.3, z0 + e * 0.3), ring(0, z0 + e), ring(0, z1 - e), ring(e * 0.3, z1 - e * 0.3), ring(e, z1)], colour, { mat: 'gloss', inkRows: [0, 5] });
      for (const x of [x0, x1]) line([x, yFront - r, z0 + e], [x, yFront - r, z1 - e]);
    };
    /* The dimples beaten into a hammered sink: little shallow discs, no two in quite the same place. */
    const dimples = (x0, x1, y, z0, z1, colour) => {
      const T = (typeof module !== 'undefined' && module.exports ? require('./crafted.js') : root.Crafted).tools({ b3, world, normal });
      const lit = `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(colour.slice(i, i + 2), 16) * 1.09 + 6)).toString(16).padStart(2, '0')).join('')}`;
      const step = 0.038;
      for (let row = 0, z = z0; z <= z1; z += step * 0.8, row++) for (let i = 0, x = x0 + (row % 2) * step * 0.5; x <= x1; x += step, i++) {
        const jx = Math.sin(row * 12.9 + i * 78.2) * 0.006, jz = Math.sin(row * 39.3 + i * 11.1) * 0.005, r = 0.012 + Math.sin(row * 7.7 + i * 3.3) * 0.0025;
        const disc = (size, out) => Array.from({ length: 8 }, (_, n) => [x + jx + Math.cos((n / 8) * Math.PI * 2) * size, y + out, z + jz + Math.sin((n / 8) * Math.PI * 2) * size]);
        T.skin([disc(r, 0.0004), disc(r * 0.55, 0.0022)], lit, { mat: 'metal' });
      }
    };

    /* A tap standing at (x, y), reaching toward +y. Its pipes are swept smooth, as a bent tube is. */
    const tap = (x, y, z, kind = 'goose', metal = C.brass) => {
      const T = (typeof module !== 'undefined' && module.exports ? require('./crafted.js') : root.Crafted).tools({ b3, world, normal });
      const pipe = (pts, r = 0.012, c = metal, more) => {
        T.tube(pts, r, c, { sides: 16, steps: Math.max(4, pts.length * 3), ...more });
        if (r >= 0.009 && !(more && more.dome === false)) for (const side of [-r, r]) for (let i = 0; i + 1 < pts.length; i++) line([pts[i][0] + side, pts[i][1], pts[i][2]], [pts[i + 1][0] + side, pts[i + 1][1], pts[i + 1][2]]);
      };
      /* A turned part standing on the counter: [radius, height] pairs. */
      const turned = (rows, cx = x, cy = y, c = metal) => T.lathe(rows.map(([r, h]) => [r, z + h]), c, { cx, cy, sides: 24, inkRows: [0, rows.length - 1] });
      const foot = (cx = x, r = 0.028) => turned([[r, 0], [r, 0.008], [r * 0.8, 0.016]], cx);
      // the high arc from the top of an upright, over and down toward the bowl
      const arc = (reach, rise, up = 0.04) => [[x, y, z + 0.02], [x, y, z + rise * 0.5], ...Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI;
        return [x, y + (reach / 2) * (1 - Math.cos(a)), z + rise + (up + reach / 2) * Math.sin(a)];
      })];
      const lever = (h, side = 1) => { // a single lever on a boss at the side of the body
        pipe([[x + side * 0.012, y, z + h], [x + side * 0.042, y, z + h]], 0.014);
        pipe([[x + side * 0.038, y, z + h], [x + side * 0.05, y + 0.012, z + h + 0.035], [x + side * 0.062, y + 0.03, z + h + 0.072]], 0.0062);
      };
      if (kind === 'wall') { // out of the backsplash, a handle each side
        const Y = -hd + 0.006;
        for (const dx of [-0.11, 0.11]) { pipe([[x + dx, Y, z + 0.2], [x + dx, Y + 0.045, z + 0.2]], 0.022); pipe([[x + dx - 0.035, Y + 0.052, z + 0.2], [x + dx + 0.035, Y + 0.052, z + 0.2]], 0.0065); }
        pipe([[x, Y, z + 0.2], [x, Y + 0.04, z + 0.2], [x, y + 0.13, z + 0.235], [x, y + 0.175, z + 0.215], [x, y + 0.18, z + 0.165]], 0.013);
        return;
      }
      if (kind === 'pillar') { // a separate hot and cold, each with a cross head
        for (const dx of [-0.09, 0.09]) {
          turned([[0.024, 0], [0.024, 0.012], [0.014, 0.022], [0.014, 0.1], [0.02, 0.108], [0.02, 0.128], [0.006, 0.142]], x + dx);
          pipe([[x + dx, y, z + 0.082], [x + dx * 0.8, y + 0.05, z + 0.108], [x + dx * 0.6, y + 0.11, z + 0.092]], 0.0095);
          pipe([[x + dx - 0.032, y, z + 0.142], [x + dx + 0.032, y, z + 0.142]], 0.0048);
          pipe([[x + dx, y - 0.032, z + 0.142], [x + dx, y + 0.032, z + 0.142]], 0.0048);
        }
        return;
      }
      if (kind === 'widespread') { // a low spout with a lever each side, set apart, for a basin
        for (const s of [-1, 1]) {
          turned([[0.022, 0], [0.022, 0.008], [0.013, 0.018], [0.013, 0.055], [0.017, 0.062]], x + s * 0.1);
          pipe([[x + s * 0.1, y, z + 0.066], [x + s * 0.155, y + 0.005, z + 0.072]], 0.0058);
        }
        foot();
        pipe([[x, y, z + 0.01], [x, y, z + 0.11], [x, y + 0.035, z + 0.165], [x, y + 0.095, z + 0.15], [x, y + 0.12, z + 0.1]], 0.012);
        return;
      }
      if (kind === 'basin' || kind === 'vessel' || kind === 'waterfall') { // one hole, one lever on top
        const h = kind === 'vessel' ? 0.26 : 0.11;
        turned([[0.027, 0], [0.027, 0.01], [0.022, 0.02], [0.022, h], [0.018, h + 0.012]]);
        if (kind === 'waterfall') { // a flat open lip the water slides off
          {
          box(x - 0.028, y, x + 0.028, y + 0.115, z + h - 0.034, z + h - 0.024, metal);
          for (const side of [-0.028, 0.02]) box(x + side, y + 0.02, x + side + 0.008, y + 0.115, z + h - 0.024, z + h - 0.012, metal);
        }
        } else pipe([[x, y + 0.012, z + h - 0.035], [x, y + 0.08, z + h - 0.026], [x, y + 0.115, z + h - 0.05]], 0.011);
        pipe([[x, y, z + h + 0.008], [x, y - 0.004, z + h + 0.028], [x, y + 0.062, z + h + 0.048]], 0.0068);
        return;
      }
      if (kind === 'square') { // flat-sided: an upright, a level arm and a short drop
        box(x - 0.028, y - 0.028, x + 0.028, y + 0.028, z, z + 0.008, metal);
        box(x - 0.017, y - 0.017, x + 0.017, y + 0.017, z + 0.008, z + 0.34, metal);
        box(x - 0.013, y + 0.017, x + 0.013, y + 0.215, z + 0.312, z + 0.338, metal);
        box(x - 0.011, y + 0.188, x + 0.011, y + 0.212, z + 0.27, z + 0.312, metal);
        box(x + 0.017, y - 0.008, x + 0.09, y + 0.008, z + 0.09, z + 0.104, metal);
        return;
      }
      if (kind === 'lever') { // a low swivel spout with its lever on top
        turned([[0.031, 0], [0.031, 0.01], [0.025, 0.02], [0.024, 0.13], [0.019, 0.155]]);
        pipe([[x, y + 0.012, z + 0.11], [x, y + 0.09, z + 0.165], [x, y + 0.17, z + 0.172], [x, y + 0.195, z + 0.142]], 0.0125);
        pipe([[x, y, z + 0.15], [x + 0.03, y - 0.004, z + 0.176], [x + 0.095, y, z + 0.196]], 0.007);
        return;
      }
      if (kind === 'bridge') { // two valves joined by a bar, the spout rising from its middle
        for (const s of [-1, 1]) {
          turned([[0.024, 0], [0.024, 0.01], [0.012, 0.022], [0.012, 0.085], [0.019, 0.095], [0.014, 0.115]], x + s * 0.1);
          pipe([[x + s * 0.1, y, z + 0.12], [x + s * 0.152, y + 0.008, z + 0.13]], 0.0055);
          turned([[0.009, 0.118], [0.009, 0.132], [0.002, 0.136]], x + s * 0.1, y, '#f2efe6'); // the porcelain button
        }
        pipe([[x - 0.1, y, z + 0.078], [x + 0.1, y, z + 0.078]], 0.0085);
        turned([[0.017, 0.07], [0.017, 0.1], [0.012, 0.11]]);
        const path = arc(0.19, 0.25); path[0] = [x, y, z + 0.09];
        pipe(path, 0.011);
        turned([[0.014, 0.205], [0.014, 0.225]], x, y + 0.19);
        return;
      }
      foot();
      turned([[0.022, 0.012], [0.02, 0.1], [0.0145, 0.115]]); // the body the lever sits on
      if (kind === 'spring') { // a hose over a high arc, wound in an open spring, held by a docking arm
        const path = arc(0.2, 0.36, 0.02);
        pipe(path, 0.008, '#3a3b3d');
        for (let i = 2; i < path.length - 1; i++) for (const t of [0, 0.34, 0.67]) {
          const p = path[i].map((v, k) => v + (path[i + 1][k] - v) * t), q = path[i].map((v, k) => v + (path[i + 1][k] - v) * (t + 0.09));
          pipe([p, q], 0.016, metal, { dome: false, steps: 2 });
        }
        pipe([[x, y, z + 0.1], [x, y, z + 0.34]], 0.011);
        pipe([[x, y + 0.2, z + 0.36], [x, y + 0.2, z + 0.24]], 0.019);
        pipe([[x, y + 0.2, z + 0.25], [x, y + 0.2, z + 0.2]], 0.023);
        pipe([[x, y, z + 0.255], [x, y + 0.2, z + 0.27]], 0.0065);
        lever(0.075);
        return;
      }
      const end = arc(0.19, 0.28);
      end.push([x, y + 0.19, z + (kind === 'pulldown' ? 0.245 : 0.215)]);
      pipe(end, 0.0125);
      if (kind === 'pulldown') { // the spray head that draws out, a ring where it parts from the spout
        pipe([[x, y + 0.19, z + 0.25], [x, y + 0.19, z + 0.165]], 0.017);
        pipe([[x, y + 0.19, z + 0.172], [x, y + 0.19, z + 0.14]], 0.0205);
        pipe([[x, y + 0.19, z + 0.252], [x, y + 0.19, z + 0.244]], 0.0155, '#55575a', { dome: false, steps: 2 });
      } else pipe([[x, y + 0.19, z + 0.222], [x, y + 0.19, z + 0.203]], 0.0145);
      lever(0.07);
    };

    return { k, el, s, w, h, hw, hd, b3, C, rod, world, normal, at, prism, box, line, front, faceOn, counter, top, toe, shell, basket, bowl, tap, join, knobColour, round, apronFront, dimples };
  }

  /* ---------- dishwashers: the door you see, and what is behind it ---------- */
  const DISH = { steel: STEEL, black: DARKSTEEL, blacksteel: '#45474a', white: ENAMEL, cream: '#e9dfc4', mint: '#a9cbb8', red: RED, blue: '#8aa7c2', silver: '#b4b8bb', slate: '#74767a', bright: '#d8dad9' };
  function dishwasher(t, z0, z1) {
    const { s, w, hw, hd, box, front, shell, rod, round, C } = t;
    const yf = hd - PROUD, finish = s.finish || 'steel', look = s.look || 'front', panel = finish === 'panel';
    const face = panel ? C.wood : /^#/.test(finish) ? finish : DISH[finish] || STEEL, metal = panel ? C.brass : finish === 'white' || finish === 'cream' ? DARKSTEEL : CHROME;
    const slab = (lo, hi, y = yf) => (panel ? front(-hw + 0.004, w - 0.008, lo, hi, 'drawer', y) : box(-hw + 0.006, y, hw - 0.006, y + 0.022, lo, hi, face));
    const pull = (z, y = yf + 0.022) => {
      rod([-hw + 0.06, y + 0.038, z], [hw - 0.06, y + 0.038, z], 0.011, 0.011, metal);
      for (const x of [-hw + 0.07, hw - 0.07]) rod([x, y, z], [x, y + 0.038, z], 0.008, 0.008, metal);
    };
    const racks = (levels, out) => {
      for (const z of levels) {
        const y0 = -hd + 0.08 + out, y1 = hd - 0.1 + out;
        for (const x of [-hw + 0.04, hw - 0.048]) for (const rise of [0, 0.09]) box(x, y0, x + 0.008, y1, z + rise, z + rise + 0.008, CHROME);
        for (const y of [y0, y1 - 0.008]) for (const rise of [0, 0.09]) box(-hw + 0.04, y, hw - 0.04, y + 0.008, z + rise, z + rise + 0.008, CHROME);
        for (let x = -hw + 0.08; x < hw - 0.07; x += 0.05) box(x, y0, x + 0.006, y1, z, z + 0.006, CHROME);
        for (let i = 0, x = -hw + 0.09; x < 0.02; x += 0.05, i++) round(x, (y0 + y1) / 2, 0.006, 0.1, z + 0.01, z + 0.15 + (i % 2) * 0.02, '#f4f2ec'); // plates on edge
        for (let i = 0; i < 4; i++) round(0.08 + (i % 2) * 0.1, y0 + 0.12 + Math.floor(i / 2) * 0.13, 0.038, 0.038, z + 0.008, z + 0.09, i % 2 ? '#f4f2ec' : C.glass);
      }
    };
    if (look === 'drawers' || look === 'onedrawer') {
      // drawers on runners; with one, a shallow cupboard drawer sits under it
      const split = look === 'drawers' ? (z0 + z1) / 2 : z1 - 0.36, out = s.open ? 0.4 : 0;
      shell();
      if (out) { box(-hw + 0.04, -hd + 0.06 + out, hw - 0.04, yf + out, split + 0.03, split + 0.042, INSIDE); racks([split + 0.05], out); }
      slab(split + 0.004, z1, yf + out);
      pull(z1 - 0.06, yf + out + 0.022);
      if (look === 'drawers') { slab(z0, split - 0.004); pull(split - 0.064); }
      else front(-hw + 0.004, w - 0.008, z0, split - 0.008, 'drawer');
      return;
    }
    if (s.open) { // the door let down flat, the two racks showing
      shell();
      box(-hw + 0.02, -hd + 0.015, hw - 0.02, -hd + 0.03, TOE, TOP - SLAB, STEEL);
      box(-hw + 0.006, yf, hw - 0.006, yf + 0.66, TOE - 0.02, TOE + 0.035, face);
      box(-hw + 0.03, yf + 0.02, hw - 0.03, yf + 0.62, TOE + 0.035, TOE + 0.042, STEEL);
      racks([TOE + 0.09], 0.34);
      racks([0.52], 0.12);
      return;
    }
    box(-hw, -hd, hw, yf, TOE, TOP - SLAB, C.wood);
    if (look === 'hidden' || panel) { // a plain door, its buttons hidden along the top edge
      slab(z0, z1);
      pull(z1 - 0.07);
    } else {
      slab(z0, z1 - 0.11);
      const strip = finish === 'black' || s.strip === 'black' ? BLACKPAINT : face;
      box(-hw + 0.006, yf, hw - 0.006, yf + 0.022, z1 - 0.1, z1, strip);
      if (look === 'pocket') { box(-hw + 0.09, yf + 0.022, hw - 0.09, yf + 0.024, z1 - 0.165, z1 - 0.12, BLACKPAINT); box(-hw + 0.09, yf + 0.022, hw - 0.09, yf + 0.034, z1 - 0.122, z1 - 0.11, metal); }
      else pull(z1 - 0.14);
      for (let i = 0; i < 5; i++) round(-0.08 + i * 0.04, yf + 0.022, 0.006, 0.003, z1 - 0.064, z1 - 0.05, strip === BLACKPAINT ? CHROME : BLACKPAINT);
      box(hw - 0.14, yf + 0.022, hw - 0.06, yf + 0.024, z1 - 0.072, z1 - 0.038, '#8fe0c4', { quiet: true });
    }
  }
  /* A small dishwasher that stands on the counter. */
  function dishtop(t) {
    const { el, s, w, hw, hd, box, rod, round, C } = t;
    const tall = el.tall > 0 ? el.tall : 0.46, face = DISH[s.finish] || ENAMEL, yf = hd - 0.02;
    for (const x of [-hw + 0.03, hw - 0.06]) for (const y of [-hd + 0.03, yf - 0.07]) box(x, y, x + 0.03, y + 0.03, 0, 0.015, BLACKPAINT);
    box(-hw, -hd, hw, yf, 0.015, tall, face);
    box(-hw + 0.04, yf, hw - 0.04, yf + 0.008, 0.05, tall - 0.14, GLASS, { mat: 'gloss' });
    for (let i = 0; i < Math.floor((w - 0.14) / 0.045); i++) round(-hw + 0.09 + i * 0.045, yf + 0.009, 0.004, 0.002, 0.08, 0.19, '#d9dcde');
    rod([-hw + 0.06, yf + 0.035, tall - 0.11], [hw - 0.06, yf + 0.035, tall - 0.11], 0.009, 0.009, CHROME);
    box(-hw + 0.02, yf, hw - 0.02, yf + 0.006, tall - 0.075, tall - 0.015, C.glass, { alpha: 0.5 });
    for (let i = 0; i < 4; i++) round(-0.06 + i * 0.04, yf + 0.007, 0.007, 0.003, tall - 0.052, tall - 0.038, BLACKPAINT);
  }

  /* ---------- base cabinets ---------- */
  function base(t) {
    const { el, s, w, hw, hd, box, front, top, toe, shell, basket, join, C, rod, round, line, b3, world } = t;
    const type = s.type || 'doors', yf = hd - PROUD, z0 = TOE + 0.012, z1 = TOP - SLAB - 0.008;
    const cols = Math.max(1, Math.round(w / (type === 'drawers' ? 0.9 : 0.5))), each = (w - 0.008) / cols;
    const hinge = (i) => (i % 2 ? 'left' : 'right');
    toe();
    const carcass = () => box(-hw, -hd, hw, yf, TOE, TOP - SLAB, C.wood);
    if (type === 'dishwasher') {
      dishwasher(t, z0, z1);
    } else if (Appliances.BAYS[type] !== undefined) { // an appliance at the top, a drawer under it
      const finish = s.finish || (type === 'micro' || type === 'microshelf' ? 'steel' : type === 'winecooler' ? 'black' : 'steel');
      const tall = Appliances.BAYS[type] ? Math.min(Appliances.BAYS[type], z1 - z0) : z1 - z0, low = z1 - tall;
      if (type === 'microshelf') { // open above, so the carcass is only the foot, the back and the sides
        box(-hw, -hd, hw, yf, TOE, low, C.wood);
        box(-hw, -hd, hw, -hd + 0.02, low, TOP - SLAB, C.wood);
        for (const x of [-hw, hw - 0.018]) box(x, -hd + 0.02, x + 0.018, yf, low, TOP - SLAB, C.wood);
      } else carcass();
      Appliances.fit(b3, world, { kind: type, cx: 0, wide: w - 0.008, yf: yf + 0.012, dir: 1, z0, z1, finish });
      if (low - z0 > 0.12) front(-hw + 0.007, w - 0.014, z0, low - 0.008, 'drawer');
    } else if (type === 'microsideboard') { // a microwave niche and drawer, and two reeded glass doors over stacked plates
      const niche = Math.max(0.5, w * 0.4), split = -hw + niche, low = z1 - 0.44;
      box(-hw, -hd, split, yf, TOE, low, C.wood);
      box(-hw, -hd, hw, -hd + 0.02, TOE, TOP - SLAB, C.wood);
      for (const x of [-hw, split - 0.018, hw - 0.018]) box(x, -hd + 0.02, x + 0.018, yf, TOE, TOP - SLAB, C.wood);
      box(split, -hd + 0.02, hw - 0.018, yf, TOE, TOE + 0.02, C.wood);
      for (const z of [0.36, 0.6]) box(split, -hd + 0.02, hw - 0.018, yf - 0.03, z, z + 0.018, C.wood);
      for (const [x, z] of [[split + (hw - split) * 0.28, TOE + 0.02], [split + (hw - split) * 0.7, 0.378], [split + (hw - split) * 0.28, 0.618]]) for (let i = 0; i < 6; i++) round(x, -0.02, 0.1, 0.1, z + i * 0.018, z + i * 0.018 + 0.01, '#f4f2ec');
      Appliances.fit(b3, world, { kind: 'microshelf', cx: -hw + niche / 2, wide: niche - 0.02, yf: yf + 0.012, dir: 1, z0, z1, finish: s.finish || 'white' });
      front(-hw + 0.007, niche - 0.016, z0, low - 0.008, 'drawer');
      const wide = (hw - split) / 2;
      for (let i = 0; i < 2; i++) {
        const x0 = split + i * wide + 0.004, x1 = x0 + wide - 0.008;
        for (const [a, b, lo, hi] of [[x0, x0 + 0.035, z0, z1], [x1 - 0.035, x1, z0, z1], [x0 + 0.035, x1 - 0.035, z0, z0 + 0.035], [x0 + 0.035, x1 - 0.035, z1 - 0.035, z1]]) box(a, yf, b, yf + 0.02, lo, hi, C.wood);
        box(x0 + 0.035, yf + 0.005, x1 - 0.035, yf + 0.009, z0 + 0.035, z1 - 0.035, C.glass, { alpha: 0.28 });
        for (let x = x0 + 0.06; x < x1 - 0.05; x += 0.026) box(x, yf + 0.009, x + 0.005, yf + 0.014, z0 + 0.035, z1 - 0.035, C.glass, { alpha: 0.5 });
        box(i ? x0 + 0.008 : x1 - 0.022, yf + 0.02, i ? x0 + 0.022 : x1 - 0.008, yf + 0.034, z1 - 0.3, z1 - 0.14, C.brass);
      }
    } else if (type === 'open') {
      shell();
      const [, low, high] = D().spread(el, TOE, TOP - SLAB, 3, true);
      for (const z of [low, high]) box(-hw + 0.018, -hd + 0.015, hw - 0.018, yf, z, z + 0.022, C.wood);
      for (let i = 0; i < 3; i++) round(-hw + w * (0.25 + i * 0.25), 0, Math.min(0.08, w / 8), 0.08, low + 0.022, low + 0.11 + (i % 2) * 0.05, i % 2 ? C.pillow : C.darkwood);
      box(-hw + 0.06, -0.14, hw - 0.06, 0.14, TOE + 0.012, 0.28, C.darkwood);
    } else if (type === 'wine') {
      shell();
      const n = Math.max(2, Math.round((w - 0.04) / 0.11)), wide = (w - 0.036) / n;
      for (let row = 0; row <= 6; row++) box(-hw + 0.018, -hd + 0.05, hw - 0.018, yf, TOE + 0.012 + row * 0.12, TOE + 0.026 + row * 0.12, C.wood);
      for (let i = 1; i < n; i++) box(-hw + 0.018 + i * wide - 0.007, -hd + 0.05, -hw + 0.018 + i * wide + 0.007, yf, TOE, TOP - SLAB, C.wood);
      for (let row = 0; row < 6; row++) for (let i = 0; i < n; i++) if ((row + i * 2) % 3) {
        const x = -hw + 0.018 + wide * (i + 0.5), z = TOE + 0.026 + row * 0.12 + 0.04;
        rod([x, -hd + 0.08, z], [x, hd - 0.14, z], 0.037, 0.037, '#33402f');
        rod([x, hd - 0.14, z], [x, hd - 0.05, z], 0.015, 0.014, '#7a2e30');
      }
    } else if (type === 'pullout') { // doors swung wide, two baskets drawn forward
      shell();
      for (const [x, dir] of [[-hw, -1], [hw, 1]]) box(dir < 0 ? x : x - 0.022, yf, dir < 0 ? x + 0.022 : x, yf + Math.min(w / 2, 0.45), z0, z1, C.wood);
      basket(-hw + 0.045, hw - 0.045, TOE + 0.05, 0.3);
      basket(-hw + 0.045, hw - 0.045, 0.45, 0.2);
    } else if (type === 'spice') { // a narrow larder drawn right out
      shell();
      const out = 0.4;
      box(-hw + 0.004, yf + out, hw - 0.004, yf + out + 0.012, z0, z1, C.wood);
      front(-hw + 0.004, w - 0.008, z0, z1, 'drawer', yf + out);
      for (const z of [TOE + 0.04, 0.4, 0.66]) {
        box(-hw + 0.025, yf - 0.12, hw - 0.025, yf + out, z, z + 0.012, INSIDE);
        for (const x of [-hw + 0.025, hw - 0.033]) box(x, yf - 0.12, x + 0.008, yf + out, z + 0.07, z + 0.078, CHROME);
        for (let y = yf - 0.07; y < yf + out - 0.03; y += 0.085) round(0, y, Math.min(0.035, w / 2 - 0.035), 0.035, z + 0.012, z + 0.14, ['#a8572f', '#c8a24a', '#6d7a52', '#e6dfd0'][Math.round((y + 1) * 37 + z * 11) % 4]);
      }
    } else if (type === 'bins') { // the front drawn out with two bins behind it
      shell();
      const out = 0.36;
      front(-hw + 0.004, w - 0.008, z0, z1, 'drawer', yf + out);
      box(-hw + 0.03, -hd + 0.2, hw - 0.03, yf + out, TOE + 0.03, TOE + 0.042, INSIDE);
      const n = w > 0.42 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const x0 = -hw + 0.04 + (i * (w - 0.08)) / n, x1 = x0 + (w - 0.08) / n - 0.012;
        box(x0, -hd + 0.24, x1, yf + out - 0.04, TOE + 0.042, 0.62, i ? '#4d5a4a' : '#6e7276');
        box(x0 - 0.004, -hd + 0.236, x1 + 0.004, yf + out - 0.036, 0.62, 0.635, BLACKPAINT);
      }
    } else {
      carcass();
      if (type === 'drawers') {
        const rows = s.drawers || 3;
        // the top drawer of a bank is the shallow one
        const heights = rows === 3 ? [0.4, 0.38, 0.22] : rows === 2 ? [0.55, 0.45] : Array(rows).fill(1 / rows);
        for (let i = 0; i < cols; i++) {
          let z = z0;
          for (const part of heights) { const tall = (z1 - z0) * part; front(-hw + 0.004 + i * each + 0.003, each - 0.006, z + 0.003, z + tall - 0.003, 'drawer'); z += tall; }
        }
      } else if (type === 'combo') {
        for (let i = 0; i < cols; i++) {
          front(-hw + 0.004 + i * each + 0.003, each - 0.006, z1 - 0.17, z1, 'drawer');
          front(-hw + 0.004 + i * each + 0.003, each - 0.006, z0, z1 - 0.176, cols === 1 ? 'right' : hinge(i));
        }
      } else for (let i = 0; i < cols; i++) front(-hw + 0.004 + i * each + 0.003, each - 0.006, z0, z1, cols === 1 ? 'right' : hinge(i));
    }
    top(join.hole);
    if (!join.r) line([hw, hd - PROUD, TOE], [hw, hd - PROUD, TOP - SLAB]);
  }

  /* ---------- sinks in their cabinets ---------- */
  const BOWLS = { steel: STEEL, white: ENAMEL, black: CAST, copper: '#b2704a', brass: '#b89455', grey: '#77797c', biscuit: '#e4d9c3', sage: '#97a28c', navy: '#3c4a60' };
  const METALS = { black: BLACKPAINT, chrome: CHROME, nickel: '#aeb0ab', copper: '#b2704a', white: ENAMEL };
  function sink(t) {
    const { s, w, h, hw, hd, box, front, top, toe, shell, bowl, tap, join, C, rod, apronFront, dimples } = t;
    const type = s.type || 'under', yf = hd - PROUD, metal = METALS[s.tap] || C.brass;
    const apron = ['farm', 'farmdouble', 'farmlow', 'farmdrainer'].includes(type), round_ = type === 'bar' || type === 'round';
    const material = type === 'integrated' ? C.marble : /^#/.test(s.bowl) ? s.bowl : BOWLS[s.bowl] || (apron ? ENAMEL : STEEL);
    toe();
    // shut, a shell that leaves room for the bowl; opened, the case with its trap, pipes, bin and bottles
    if (D().opening()) box(-hw, -hd, hw, hd - PROUD, TOE, TOP - SLAB - (apron ? 0.3 : 0.24), C.wood);
    else shell(TOE, TOP - SLAB);
    const doorTop = apron ? TOP - 0.31 : TOP - SLAB - 0.008;
    const n = w > 0.55 ? 2 : 1;
    for (let i = 0; i < n; i++) front(-hw + 0.007 + (i * (w - 0.008)) / n, (w - 0.008) / n - 0.006, TOE + 0.012, doorTop, i ? 'left' : 'right');
    const deck = 0.11, lip = 0.06, board = type === 'drainer' || type === 'doubledrainer' || type === 'farmdrainer';
    let hole;
    // a size typed for the bowl wins, as far as the cabinet has room for it
    const sized = (typed, usual, most) => (typed >= 0.2 ? Math.min(typed, most) : usual);
    if (type === 'square') { const d = sized(s.sinkW, Math.min(0.46, w - 0.09, h - deck - lip), Math.min(w - 0.07, h - deck - 0.02)); hole = { x: -d / 2, y: -hd + deck, w: d, d }; }
    else if (round_) { const r = type === 'bar' ? Math.min(0.19, hw - 0.05, (h - 0.2) / 2) : Math.min(0.24, hw - 0.06, (h - 0.15) / 2); hole = { x: -r, y: -hd + (type === 'bar' ? 0.15 : 0.12), w: 2 * r, d: 2 * r }; }
    else if (board) { const bw = type === 'drainer' ? Math.min(0.5, w * 0.52) : Math.min(type === 'doubledrainer' ? 0.82 : 0.6, w * 0.62); hole = { x: -hw + 0.06, y: -hd + deck, w: bw, d: apron ? h - deck + PROUD : h - deck - lip }; }
    else { const widest = type === 'trough' ? w - 0.1 : type === 'triple' ? 1.05 : ['double', 'farmdouble', 'lowdivide', 'farmlow', 'offset'].includes(type) ? 0.84 : 0.76, bw = sized(s.sinkW, Math.min(w - 0.09, widest), w - 0.07); hole = { x: -bw / 2, y: -hd + deck, w: bw, d: apron ? h - deck + PROUD : sized(s.sinkD, type === 'trough' ? h - deck - 0.1 : h - deck - lip, h - deck - 0.02) }; }
    top(hole);
    const parts = { double: [0.5, 0.5], farmdouble: [0.5, 0.5], doubledrainer: [0.5, 0.5], work: [0.68, 0.32], offset: [0.63, 0.37], triple: [0.4, 0.2, 0.4] }[type] || [1];
    const split = parts.length > 1;
    if (apron) {
      // the fireclay sink: its front stands proud of the doors and is the front of the bowl
      for (const [a, b] of [[-hw, hole.x], [hole.x + hole.w, hw]]) box(a, yf - 0.018, b, yf, TOP - 0.31, TOP - SLAB, C.wood, { bare: true });
      box(hole.x, yf - 0.018, hole.x + hole.w, yf, TOP - 0.31, TOP - 0.29, C.wood, { bare: true }); // the rail it sits on
      if (board) { // under the drainboard, a shallow drawer rather than a blank panel
        const u = hole.x + hole.w + 0.008;
        if (hw - u > 0.25) front(u, hw - u - 0.007, TOP - 0.29, TOP - SLAB - 0.01, 'drawer');
      }
      if (material === STEEL) { // a stainless apron bows gently out toward you
        const a = hole.x, b = hole.x + hole.w;
        const bow = Array.from({ length: 9 }, (_, i) => [b - ((b - a) * i) / 8, hd + 0.02 + Math.sin((i / 8) * Math.PI) * 0.022]);
        t.prism([[a, yf], [b, yf], ...bow], TOP - 0.3, TOP - 0.02, material, { flat: true });
      } else apronFront(hole.x, hole.x + hole.w, hd + 0.03, TOP - 0.29, TOP - 0.006, material);
      if (s.fluted) for (let x = hole.x + 0.038; x < hole.x + hole.w - 0.05; x += 0.045) rod([x + 0.011, hd + 0.028, TOP - 0.262], [x + 0.011, hd + 0.028, TOP - 0.038], 0.012, 0.012, material, { sides: 10, ink: false });
      if (s.hammered) dimples(hole.x + 0.045, hole.x + hole.w - 0.045, hd + 0.03, TOP - 0.262, TOP - 0.035, material);
    }
    const rim = apron ? TOP - 0.012 : type === 'topmount' ? TOP + 0.012 : TOP - 0.006;
    let x = hole.x;
    parts.forEach((part, i) => {
      const wide = hole.w * part, deep = type === 'bar' ? 0.16 : type === 'trough' ? 0.18 : type === 'triple' && i === 1 ? 0.11 : type === 'offset' && i === 1 ? 0.15 : apron ? 0.24 : 0.22;
      // an apron sink's bowls fill its whole width and run into its front, so nothing shows through
      const gap = split && !apron ? 0.006 : 0;
      const radius = round_ ? hole.w / 2 : s.corner === 'sharp' ? 0.004 : s.corner === 'round' ? 0.095 : apron ? 0.055 : type === 'integrated' || type === 'trough' ? 0.025 : 0.045;
      bowl(x + gap, hole.y, wide - gap * 2, apron ? hole.d - 0.016 : hole.d, rim, deep, material, { radius, wall: apron ? 0.022 : 0.012, outer: apron ? 0.006 : radius });
      x += wide;
    });
    // what sits in and round a working sink
    const floorZ = rim - (apron ? 0.24 : type === 'bar' ? 0.16 : type === 'trough' ? 0.18 : 0.22), metallic = material === STEEL;
    if (metallic && !round_) { // the creases that lead the water to the drain
      let gx = hole.x;
      for (const part of parts) {
        const a = gx + 0.045, b = gx + hole.w * part - 0.045, dx = (a + b) / 2, dy = hole.y + hole.d * 0.42;
        for (const [cx, cy] of [[a, hole.y + 0.045], [b, hole.y + 0.045], [b, hole.y + hole.d - 0.07], [a, hole.y + hole.d - 0.07]]) t.line([cx, cy, floorZ + 0.002], [dx + (cx - dx) * 0.28, dy + (cy - dy) * 0.28, floorZ + 0.002]);
        gx += hole.w * part;
      }
    }
    if ((s.grid !== undefined ? s.grid : (apron && metallic) || type === 'work') && !round_) { // a wire grid lifted off the floor of the bowl
      let gx = hole.x;
      for (const part of parts) {
        const a = gx + 0.05, b = gx + hole.w * part - 0.05, c = hole.y + 0.045, d = hole.y + hole.d - 0.08, z = floorZ + 0.022;
        for (let y = c; y <= d + 0.001; y += (d - c) / 8) rod([a, y, z], [b, y, z], 0.0028, 0.0028, CHROME, { sides: 5, ink: false });
        for (const x of [a, (a + b) / 2, b]) rod([x, c, z - 0.004], [x, d, z - 0.004], 0.004, 0.004, CHROME, { sides: 5, ink: false });
        gx += hole.w * part;
      }
    }
    // one wide opening with a low wall between the two halves
    if (type === 'lowdivide' || type === 'farmlow') box(-0.012, hole.y + 0.015, 0.012, hole.y + hole.d - 0.03, rim - (apron ? 0.24 : 0.22), rim - 0.1, material);
    if (type === 'topmount') { // the lip that rests on the counter, with a ledge behind for the tap
      const [a, b, c, d] = [hole.x - 0.03, hole.y - 0.085, hole.x + hole.w + 0.03, hole.y + hole.d + 0.025];
      for (const [p, q, r, u] of [[a, b, c, hole.y], [a, hole.y + hole.d, c, d], [a, hole.y, hole.x, hole.y + hole.d], [hole.x + hole.w, hole.y, c, hole.y + hole.d]]) box(p, q, r, u, TOP, TOP + 0.012, material);
    }
    if (round_) { // the counter is brought in round the round bowl
      const r = hole.w / 2, cx = hole.x + r, cy = hole.y + r;
      for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const arc = Array.from({ length: 7 }, (_, i) => [cx + sx * Math.sin((i / 6) * (Math.PI / 2)) * r, cy + sy * Math.cos((i / 6) * (Math.PI / 2)) * r]);
        t.prism([[cx + sx * r, cy + sy * r], ...arc], TOP - SLAB, TOP, C.marble, { bare: true, flat: true });
      }
    }
    if (board) {
      const x0 = hole.x + hole.w + 0.04, x1 = hw - 0.05, y1 = -hd + h - lip;
      box(x0, hole.y, x1, y1, TOP, TOP + 0.004, type === 'farmdrainer' ? material : STEEL);
      for (let gx = x0 + 0.03; gx < x1 - 0.02; gx += 0.05) box(gx, hole.y + 0.03, gx + 0.012, y1 - 0.03, TOP + 0.004, TOP + 0.01, type === 'farmdrainer' ? material : CHROME);
    }
    if (type === 'work' || s.work) { // a board and a drying rack riding on a ledge in the bowl
      for (const y of [hole.y + 0.014, hole.y + (apron ? hole.d - 0.05 : hole.d - 0.026)]) box(hole.x + 0.012, y, hole.x + hole.w - 0.012, y + 0.012, rim - 0.045, rim - 0.034, material);
      box(hole.x + hole.w * 0.72, hole.y + 0.01, hole.x + hole.w - 0.03, hole.y + hole.d - 0.01, TOP - 0.03, TOP - 0.008, C.wood);
      for (let gy = hole.y + 0.04; gy < hole.y + hole.d - 0.03; gy += 0.034) rod([hole.x + 0.014, gy, TOP - 0.012], [hole.x + 0.23, gy, TOP - 0.012], 0.0065, 0.0065, CHROME, { sides: 8 });
      for (const x of [hole.x + 0.014, hole.x + 0.224]) box(x, hole.y + 0.028, x + 0.012, hole.y + hole.d - 0.028, TOP - 0.022, TOP - 0.012, BLACKPAINT);
      // the finger groove and the end grain of the board
      const bx0 = hole.x + hole.w * 0.72, bx1 = hole.x + hole.w - 0.03;
      t.line([bx0 + 0.025, hole.y + 0.035, TOP - 0.007], [bx1 - 0.025, hole.y + 0.035, TOP - 0.007]);
      for (let i = 1; i < 4; i++) t.line([bx0 + ((bx1 - bx0) * i) / 4, hole.y + 0.05, TOP - 0.007], [bx0 + ((bx1 - bx0) * i) / 4, hole.y + hole.d - 0.03, TOP - 0.007]);
    }
    const middle = ['double', 'farmdouble', 'doubledrainer'].includes(type) ? hole.x + hole.w / 2 : hole.x + hole.w * (split ? parts[0] / 2 : 0.5);
    const taps = type === 'trough' ? [-hole.w * 0.27, hole.w * 0.27] : [middle];
    for (const at of taps) tap(at, -hd + (type === 'bar' || type === 'round' ? 0.07 : 0.055), type === 'topmount' ? TOP + 0.012 : TOP, s.faucet || 'goose', metal);
    // a soap pump beside a working tap
    if (['pulldown', 'spring', 'square'].includes(s.faucet) && type !== 'trough' && middle + 0.17 < hw - 0.04) {
      const x = middle + 0.17, y = -hd + 0.055, z = type === 'topmount' ? TOP + 0.012 : TOP;
      rod([x, y, z], [x, y, z + 0.012], 0.022, 0.022, metal, { sides: 14 });
      rod([x, y, z + 0.012], [x, y, z + 0.085], 0.009, 0.009, metal, { sides: 10 });
      rod([x, y, z + 0.082], [x, y + 0.06, z + 0.08], 0.0075, 0.006, metal, { sides: 10 });
    }
    if (!join.r) t.line([hw, yf, TOE], [hw, yf, TOP - SLAB]);
  }

  /* A tap on its own, to stand on any counter or basin. */
  const tapset = (finish, faucet) => (t) => {
    const { s, hd, tap, C } = t, chosen = s.tap || finish;
    tap(0, -hd + 0.045, 0, s.faucet || faucet, METALS[chosen] || C.brass);
  };

  /* ---------- corner cabinets ---------- */
  function corner(t) {
    const { el, s, w, h, hw, hd, box, prism, faceOn, counter, front, toe, shell, basket, join, C, rod, line, top, round } = t;
    const type = el.style === 'cornercab' ? 'susan' : s.type || 'susan', open = !!s.open, wall = !!s.wall;
    const z0 = wall ? 0 : TOE, z1 = wall ? (el.tall > 0 ? el.tall : 0.75) : TOP - SLAB;

    if (type === 'blind' || type === 'lemans') { // a long cabinet, half of it hidden behind the other run
      toe();
      const side = Math.min(w * 0.45, 0.5), yf = hd - PROUD;
      shell(TOE, TOP - SLAB);
      box(-hw, yf, -hw + side - 0.0, yf + 0.008, TOE, TOP - SLAB, C.wood); // the blind panel, covered by the other run
      const x0 = -hw + side, dw = hw - x0;
      if (!open) front(x0 + 0.004, dw - 0.008, TOE + 0.012, TOP - SLAB - 0.008, 'left');
      else {
        box(hw - 0.022, yf, hw, yf + Math.min(dw, 0.45), TOE + 0.012, TOP - SLAB - 0.008, C.wood);
        if (type === 'lemans') for (const [z, out] of [[TOE + 0.1, 0.34], [0.52, 0.22]]) { // two bean-shaped trays swung out on their post
          const cx = x0 + 0.02, cy = -0.02 + out;
          const tray = Array.from({ length: 25 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2, dent = 1 - 0.28 * Math.max(0, Math.sin(a - 2.2)) ** 4;
            return [cx + 0.1 + Math.cos(a) * 0.29 * dent, cy + Math.sin(a) * 0.2 * dent];
          }).slice(0, 24);
          prism(tray, z, z + 0.022, INSIDE);
          tray.forEach((p, i) => { const q = tray[(i + 1) % tray.length]; rod([p[0], p[1], z + 0.06], [q[0], q[1], z + 0.06], 0.006, 0.006, CHROME, { ink: false }); });
          round(cx + 0.14, cy, 0.07, 0.07, z + 0.022, z + 0.12, STEEL);
          rod([x0 + 0.03, 0, TOE], [x0 + 0.03, 0, TOP - SLAB], 0.016, 0.016, CHROME);
        } else { // magic corner: the front shelves come out, the hidden ones slide across behind them
          for (const z of [TOE + 0.08, 0.48]) {
            basket(x0 + 0.03, hw - 0.04, z, 0.34);
            basket(-hw + side - 0.2, -hw + side + 0.2, z, 0.0);
          }
          box(x0 + 0.02, hd - 0.1, x0 + 0.03, hd + 0.3, TOE + 0.02, 0.62, CHROME);
        }
      }
      top(join.hole);
      return;
    }

    const arm = wall ? Math.min(0.34, w - 0.1) : Math.min(DEEP, w - 0.15), deep = wall ? Math.min(0.34, h - 0.1) : Math.min(DEEP, h - 0.15);
    const L = -hw, B = -hd, iy = B + deep - PROUD, ix = L + arm - PROUD; // the two faces
    const diagonal = type === 'diagonal' || type === 'diagdrawers';
    const body = diagonal
      ? [[L, B], [hw, B], [hw, iy], [ix, hd], [L, hd]]
      : [[L, B], [hw, B], [hw, iy], [ix, iy], [ix, hd], [L, hd]];
    if (!wall) prism([[L + 0.02, B + 0.02], [hw - 0.02, B + 0.02], [hw - 0.02, iy - 0.06], [ix - 0.06, hd - 0.02], [L + 0.02, hd - 0.02]].map((p) => p), 0, TOE, C.wood, { quiet: true });

    if (!open) {
      prism(body, z0, z1, C.wood);
      if (type === 'diagonal') faceOn(hw, iy, ix, hd, z0 + 0.012, z1 - 0.008, 'right');
      else if (type === 'diagdrawers') {
        const tall = (z1 - z0 - 0.02) / 3;
        for (let i = 0; i < 3; i++) faceOn(hw, iy, ix, hd, z0 + 0.012 + i * tall + 0.003, z0 + 0.012 + (i + 1) * tall - 0.003, 'drawer');
      } else { // two doors hinged together, folding into the inside corner
        faceOn(hw, iy, ix + PROUD, iy, z0 + 0.012, z1 - 0.008, 'none');
        faceOn(ix, iy + PROUD, ix, hd, z0 + 0.012, z1 - 0.008, 'right');
      }
    } else {
      // cut open: the two sides on the walls, the two ends, the floor, and what turns inside
      box(L, B, hw, B + 0.015, z0, z1, C.wood);
      box(L, B + 0.015, L + 0.015, hd, z0, z1, C.wood);
      box(hw - 0.018, B + 0.015, hw, iy, z0, z1, C.wood);
      box(L + 0.015, hd - 0.018, ix, hd, z0, z1, C.wood);
      prism(body, z0, z0 + 0.018, INSIDE);
      if (type === 'diagdrawers') {
        const tall = (z1 - z0) / 3;
        for (let i = 0; i < 3; i++) {
          const out = 0.08 + (2 - i) * 0.1, z = z0 + i * tall + 0.02, nx = 0.707 * out;
          const tray = [[L + 0.1, B + 0.1], [hw - 0.12 + nx * 0.3, B + 0.1], [hw - 0.06 + nx, iy - 0.04 + nx], [ix - 0.04 + nx, hd - 0.06 + nx], [L + 0.1, hd - 0.12 + nx * 0.3]];
          prism(tray, z, z + 0.014, INSIDE);
          faceOn(hw + nx, iy + nx, ix + nx, hd + nx, z, z + tall - 0.03, 'drawer');
        }
      } else {
        const post = diagonal ? [L + w * 0.44, B + h * 0.44] : [ix - 0.03, iy - 0.03], r = Math.min(diagonal ? 0.36 : 0.4, w * 0.42, h * 0.42, hw - post[0] - 0.035, hd - post[1] - 0.035); // the trays stay inside the two end panels
        const levels = wall ? [0.02, z1 * 0.36, z1 * 0.68] : [TOE + 0.06, 0.48];
        rod([post[0], post[1], z0], [post[0], post[1], z1], 0.017, 0.017, CHROME);
        for (const z of levels) {
          // a full round, or with a quarter cut away where the L turns in
          const pie = diagonal
            ? Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return [post[0] + Math.cos(a) * r, post[1] + Math.sin(a) * r]; })
            : [[post[0], post[1]], ...Array.from({ length: 25 }, (_, i) => { const a = Math.PI / 2 + (i / 24) * Math.PI * 1.5; return [post[0] + Math.cos(a) * r, post[1] + Math.sin(a) * r]; })];
          prism(pie, z, z + 0.02, INSIDE);
          const rim = diagonal ? pie : pie.slice(1);
          for (let i = 0; i + 1 < rim.length + (diagonal ? 1 : 0); i++) {
            const p = rim[i], q = rim[(i + 1) % rim.length];
            rod([p[0], p[1], z + 0.055], [q[0], q[1], z + 0.055], 0.006, 0.006, CHROME, { ink: false });
          }
          for (const [a, kind] of [[3.4, 0], [4.3, 1], [5.2, 2], [6.0, 0]]) {
            const cx = post[0] + Math.cos(a) * r * 0.66, cy = post[1] + Math.sin(a) * r * 0.66;
            if (kind === 1) round(cx, cy, 0.04, 0.04, z + 0.02, z + 0.19, C.pillow);
            else { round(cx, cy, 0.075, 0.075, z + 0.02, z + 0.1 + kind * 0.02, kind ? C.darkwood : STEEL); }
          }
        }
      }
    }
    if (wall) {
      // moulding along the faces only
      const lip = diagonal ? [[L, B], [hw, B], [hw, iy + 0.03], [ix + 0.03, hd], [L, hd]] : [[L, B], [hw, B], [hw, iy + 0.03], [ix + 0.03, iy + 0.03], [ix + 0.03, hd], [L, hd]];
      let up = z1;
      const reach = (t.k.tall || 2.4) - t.k.base - 0.07;
      if (toCeiling(el) && reach > z1 + 0.02) { // on up to the ceiling: a plain panel, or more cupboard with its own doors
        prism(body, z1, reach, C.wood);
        if (el.cab === 'stacked' && reach - z1 >= 0.18) {
          if (diagonal) faceOn(hw, iy, ix, hd, z1 + 0.012, reach - 0.012, 'right');
          else { faceOn(hw, iy, ix + PROUD, iy, z1 + 0.012, reach - 0.012, 'none'); faceOn(ix, iy + PROUD, ix, hd, z1 + 0.012, reach - 0.012, 'right'); }
        }
        up = reach;
      }
      if (el.cab !== 'none') prism(lip, up, up + 0.035, C.wood);
      return;
    }
    const over = PROUD * 2;
    const outline = (o) => diagonal
      ? [[L, B], [hw, B], [hw, iy + o], [ix + o, hd], [L, hd]]
      : [[L, B], [hw, B], [hw, iy + o], [ix + o, iy + o], [ix + o, hd], [L, hd]];
    const slab = outline(over);
    // the run's backsplash carries round the corner, along both walls
    if (el.splash) {
      const [colour, mat] = D().TOPS[el.counter] || [C.marble];
      for (const p of D().splashParts(el.splash, w, TOP, colour, mat)) box(-hw + p.u, B + p.v, -hw + p.u + p.len, B + p.v + p.thick, p.z0, p.z1, p.colour, p.o);
      for (const p of D().splashParts(el.splash, h - 0.04, TOP, colour, mat)) box(L + p.v, -hd + 0.04 + p.u, L + p.v + p.thick, -hd + 0.04 + p.u + p.len, p.z0, p.z1, p.colour, p.o);
    }
    // edges that carry on into a neighbour: the end of the back arm and the end of the left arm
    // a rounded or bevelled front turns the corner as it does on the straight cabinets beside it
    counter(slab, [join.r ? 1 : -1, join.f ? slab.length - 2 : -1], TOP, D().EDGES[el.edge] && ((out) => outline(over - 0.012 + out)), el.edge);
  }

  /* ---------- ranges ---------- */
  const finishOf = (el, s) => {
    const chosen = /^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : '';
    const body = chosen || { black: BLACKPAINT, blacksteel: DARKSTEEL, white: ENAMEL }[s.finish] || STEEL;
    const dark = [1, 3, 5].reduce((n, i) => n + parseInt(body.slice(i, i + 2), 16), 0) < 380;
    return { body, dark, bar: s.bar === 'brass' ? '#b28a4a' : dark ? STEEL : CHROME, knob: s.knobs === 'red' ? RED : s.knobs === 'brass' ? '#b28a4a' : dark ? STEEL : DARKSTEEL };
  };
  /* A disc standing out of a front face, such as a knob. */
  const dial = (t, x, y, z, r, c, depth = 0.028) => {
    t.rod([x, y, z], [x, y + 0.006, z], r * 1.2, r * 1.2, CHROME, { sides: 12 });
    t.rod([x, y + 0.006, z], [x, y + depth, z], r, r * 0.86, c, { sides: 12 });
  };
  /* A bar handle on two posts. */
  const barHandle = (t, x0, x1, y, z, c, r = 0.012) => {
    t.rod([x0, y + 0.045, z], [x1, y + 0.045, z], r, r, c, { sides: 10 });
    for (const x of [x0 + 0.03, x1 - 0.03]) t.rod([x, y, z], [x, y + 0.045, z], r * 0.8, r * 0.8, c, { sides: 8 });
  };
  /* An oven door: its frame, the dark window with the racks behind, and a bar. */
  const ovenDoor = (t, x0, x1, z0, z1, f, { win = 0.62, y = t.hd - 0.03, french = 0, face = y } = {}) => {
    const leaf = (a, b, hand) => {
      t.box(a, y, b, y + 0.028, z0, z1, f.body);
      const tall = z1 - z0, wide = b - a, m = Math.min(0.06, wide * 0.1), top = z0 + tall * (0.12 + win), foot = z0 + tall * 0.12;
      t.box(a + m, y + 0.028, b - m, y + 0.032, foot, top, GLASS, { mat: 'gloss' });
      for (const q of [0.38, 0.66]) {
        t.box(a + m + 0.02, y + 0.032, b - m - 0.02, y + 0.033, foot + (top - foot) * q, foot + (top - foot) * q + 0.005, RACK, { quiet: true });
        t.box(a + m + 0.02, y + 0.032, b - m - 0.02, y + 0.033, foot + (top - foot) * q - 0.022, foot + (top - foot) * q - 0.019, RACK, { bare: true });
      }
      if (hand) { const hx = hand > 0 ? b - 0.045 : a + 0.045; t.rod([hx, y + 0.075, z0 + tall * 0.18], [hx, y + 0.075, z1 - tall * 0.12], 0.012, 0.012, f.bar); for (const z of [z0 + tall * 0.24, z1 - tall * 0.18]) t.rod([hx, y + 0.028, z], [hx, y + 0.075, z], 0.009, 0.009, f.bar); }
    };
    const open = D().opening() > 0, at = (u, uw, out, thick, lo, hi, c, o) => t.box(u, y + out, u + uw, y + out + thick, lo, hi, c, o);
    if (open) { // the dark oven behind, with its two racks
      t.box(x0 + 0.025, face + 0.0004, x1 - 0.025, face + 0.0016, z0 + 0.04, z1 - 0.04, '#2b2d30');
      for (const q of [0.38, 0.66]) for (let i = 0; i < 2; i++) t.box(x0 + 0.04, face + 0.002, x1 - 0.04, face + 0.0032, z0 + (z1 - z0) * q + i * 0.014, z0 + (z1 - z0) * q + i * 0.014 + 0.004, RACK);
    }
    if (french) {
      const mid = (x0 + x1) / 2;
      D().swung(at, x0, mid - 0.003, 0.028, z0, z1, () => leaf(x0, mid - 0.003, 1));
      D().swung(at, x1, mid + 0.003, 0.028, z0, z1, () => leaf(mid + 0.003, x1, -1));
    } else {
      D().swung(at, x0, x1, 0, z0, z1, () => { leaf(x0, x1, 0); barHandle(t, x0 + 0.035, x1 - 0.035, y + 0.028, z1 - (z1 - z0) * 0.11, f.bar); }, 0, true);
    }
  };

  /* The cooking surface at height `z`, over the rectangle given. */
  const hobTop = (t, kind, x0, y0, x1, y1, z, f) => {
    const w = x1 - x0, d = y1 - y0;
    if (kind === 'gas') {
      t.box(x0, y0, x1, y1, z, z + 0.008, f.dark ? f.body : STEEL);
      const cols = w > 1 ? 4 : w > 0.82 ? 3 : 2, cw = w / cols;
      for (let i = 0; i < cols; i++) {
        const a = x0 + i * cw + 0.012, b = x0 + (i + 1) * cw - 0.012, c = y0 + 0.035, e = y1 - 0.02, mx = (a + b) / 2;
        for (const cy of [c + (e - c) * 0.27, c + (e - c) * 0.76]) { // burner: a steel bowl, the head and its cap
          t.round(mx, cy, 0.072, 0.072, z + 0.008, z + 0.012, DARKSTEEL);
          t.round(mx, cy, 0.048, 0.048, z + 0.012, z + 0.022, STEEL);
          t.round(mx, cy, 0.036, 0.036, z + 0.022, z + 0.03, IRON);
          for (let n = 0; n < 4; n++) { const q = Math.PI / 4 + (n * Math.PI) / 2; t.rod([mx + Math.cos(q) * 0.045, cy + Math.sin(q) * 0.045, z + 0.046], [mx + Math.cos(q) * 0.13, cy + Math.sin(q) * 0.12, z + 0.046], 0.007, 0.007, IRON, { ink: false, sides: 4 }); }
        }
        // the cast-iron grate over the pair
        for (const x of [a, b - 0.016]) t.box(x, c, x + 0.016, e, z + 0.036, z + 0.054, IRON);
        for (const y of [c, (c + e) / 2 - 0.008, e - 0.016]) t.box(a, y, b, y + 0.016, z + 0.036, z + 0.054, IRON);
        t.box(mx - 0.006, c, mx + 0.006, c + (e - c) * 0.14, z + 0.04, z + 0.054, IRON);
        t.box(mx - 0.006, e - (e - c) * 0.1, mx + 0.006, e, z + 0.04, z + 0.054, IRON);
        for (const x of [a, b - 0.016]) for (const y of [c, e - 0.016]) t.box(x, y, x + 0.016, y + 0.016, z + 0.008, z + 0.036, IRON);
      }
      return;
    }
    if (kind === 'coil') {
      t.box(x0, y0, x1, y1, z, z + 0.012, f.body);
      for (const [px, py, r] of [[0.27, 0.3, 0.085], [0.73, 0.3, 0.105], [0.27, 0.74, 0.105], [0.73, 0.74, 0.085]]) {
        const cx = x0 + w * px, cy = y0 + d * py;
        t.round(cx, cy, r + 0.022, r + 0.022, z + 0.012, z + 0.016, CHROME);
        t.round(cx, cy, r + 0.004, r + 0.004, z + 0.016, z + 0.018, DARKSTEEL);
        for (let q = r; q > 0.02; q -= 0.024) for (let n = 0; n < 16; n++) {
          const a = (n / 16) * Math.PI * 2, b = ((n + 1) / 16) * Math.PI * 2;
          t.rod([cx + Math.cos(a) * q, cy + Math.sin(a) * q, z + 0.026], [cx + Math.cos(b) * q, cy + Math.sin(b) * q, z + 0.026], 0.0075, 0.0075, IRON, { ink: false, sides: 5 });
        }
      }
      return;
    }
    // glass: induction or radiant, with its zones printed on
    t.box(x0, y0, x1, y1, z, z + 0.012, GLASS, { mat: 'gloss' });
    const zones = w > 0.82 ? [[0.17, 0.3, 0.09], [0.17, 0.72, 0.075], [0.5, 0.5, 0.135], [0.83, 0.3, 0.075], [0.83, 0.72, 0.09]] : [[0.27, 0.3, 0.085], [0.73, 0.3, 0.105], [0.27, 0.72, 0.105], [0.73, 0.72, 0.075]];
    for (const [px, py, r] of zones) {
      const cx = x0 + w * px, cy = y0 + d * py, q = Math.min(r, d * 0.22, w * 0.2);
      for (const rr of [q, q * 0.55]) for (let n = 0; n < 24; n++) {
        const a = (n / 24) * Math.PI * 2, b = ((n + 0.82) / 24) * Math.PI * 2;
        t.rod([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z + 0.0125], [cx + Math.cos(b) * rr, cy + Math.sin(b) * rr, z + 0.0125], 0.0022, 0.0022, '#9a9da2', { ink: false, sides: 4 });
      }
    }
    for (let i = -3; i <= 3; i++) t.round((x0 + x1) / 2 + i * 0.038, y1 - 0.04, 0.008, 0.008, z + 0.012, z + 0.013, '#c9ccd0');
  };

  function range(t) {
    const { el, w, hw, hd, box, rod, b3, line } = t;
    const s = el.style === 'range' ? { hob: 'gas', look: 'pro', knobs: 'red' } : el.type === 'stove' ? {} : t.s;
    const hob = s.hob || 'induction', look = s.look || 'slidein', f = finishOf(el, s);
    const H = 0.915, yb = -hd, yf = hd - 0.03;
    if (look === 'retro') {
      // on short legs, a rounded painted body, chrome rail and a back shelf
      for (const x of [-hw + 0.05, hw - 0.05]) for (const y of [yb + 0.05, yf - 0.06]) rod([x, y, 0], [x, y, 0.1], 0.018, 0.028, CHROME);
      box(-hw, yb, hw, yf, 0.1, H, f.body);
      ovenDoor(t, -hw + 0.03, w > 0.85 ? hw * 0.36 : hw - 0.03, 0.26, 0.72, f, { win: 0.42 });
      if (w > 0.85) { box(hw * 0.4, yf, hw - 0.03, yf + 0.028, 0.26, 0.72, f.body); barHandle(t, hw * 0.44, hw - 0.07, yf + 0.028, 0.66, f.bar); }
      box(-hw + 0.03, yf, hw - 0.03, yf + 0.02, 0.13, 0.23, f.body);
      box(-hw, yf, hw, yf + 0.035, 0.75, 0.86, f.body);
      const n = w > 0.85 ? 7 : 5;
      for (let i = 0; i < n; i++) dial(t, -hw + (w / n) * (i + 0.5), yf + 0.035, 0.8, 0.032, BLACKPAINT, 0.05);
      barHandle(t, -hw + 0.01, hw - 0.01, yf + 0.03, 0.885, CHROME, 0.011);
      hobTop(t, hob, -hw + 0.01, yb + 0.05, hw - 0.01, yf - 0.01, H, f);
      box(-hw, yb, hw, yb + 0.05, H, H + 0.14, f.body);
      box(-hw + 0.01, yb, hw - 0.01, yb + 0.1, H + 0.14, H + 0.16, f.body);
      return;
    }
    if (look === 'pro') {
      // thick legs or a plinth, one or two big ovens, a sloped knob rail and a low steel backguard
      for (const x of [-hw + 0.05, hw - 0.05]) for (const y of [yb + 0.06, yf - 0.07]) rod([x, y, 0], [x, y, 0.11], 0.022, 0.028, f.bar);
      box(-hw + 0.02, yb + 0.02, hw - 0.02, yf - 0.09, 0.02, 0.11, BLACKPAINT, { quiet: true });
      box(-hw, yb, hw, yf, 0.11, H - 0.012, f.body);
      const two = w > 1.05, cut = two ? -hw + w * 0.62 : hw;
      ovenDoor(t, -hw + 0.02, cut - 0.02, 0.16, 0.72, f, { win: 0.55, french: s.french ? 1 : 0 });
      if (two) ovenDoor(t, cut, hw - 0.02, 0.16, 0.72, f, { win: 0.55 });
      box(-hw, yf, hw, yf + 0.045, 0.755, H - 0.012, f.body);
      rod([-hw, yf + 0.052, H - 0.018], [hw, yf + 0.052, H - 0.018], 0.018, 0.018, f.bar);
      const n = Math.max(5, Math.round(w / 0.13));
      for (let i = 0; i < n; i++) dial(t, -hw + 0.05 + ((w - 0.1) / (n - 1)) * i, yf + 0.045, 0.822, 0.027, f.knob, 0.042);
      hobTop(t, hob, -hw + 0.008, yb + 0.05, hw - 0.008, yf + 0.02, H - 0.012, f);
      box(-hw, yb, hw, yb + 0.05, H - 0.012, H + 0.1, f.body);
      for (let x = -hw + 0.06; x < hw - 0.06; x += 0.045) box(x, yb + 0.012, x + 0.024, yb + 0.04, H + 0.1, H + 0.103, BLACKPAINT, { quiet: true });
      return;
    }
    // the everyday 30 inch range: storage drawer, oven door, and controls in front (slide-in) or at the back
    const freestanding = look === 'back';
    box(-hw + 0.02, yb + 0.02, hw - 0.02, yf - 0.08, 0, 0.06, BLACKPAINT, { quiet: true });
    box(-hw, yb, hw, yf, 0.06, H - 0.012, f.body);
    box(-hw + 0.004, yf, hw - 0.004, yf + 0.022, 0.065, 0.215, f.body);
    line([-hw + 0.1, yf + 0.023, 0.2], [hw - 0.1, yf + 0.023, 0.2]);
    const faceTop = freestanding ? H - 0.05 : H - 0.125;
    if (look === 'double') {
      ovenDoor(t, -hw + 0.004, hw - 0.004, 0.225, 0.56, f, { win: 0.5 });
      ovenDoor(t, -hw + 0.004, hw - 0.004, 0.57, faceTop, f, { win: 0.45 });
    } else ovenDoor(t, -hw + 0.004, hw - 0.004, 0.225, faceTop, f, { win: 0.62, french: s.french ? 1 : 0 });
    if (freestanding) {
      box(-hw, yf, hw, yf + 0.026, H - 0.045, H - 0.012, f.body);
      hobTop(t, hob, -hw, yb + 0.07, hw, yf + 0.02, H - 0.012, f);
      box(-hw, yb, hw, yb + 0.07, H - 0.012, H + 0.25, f.body);
      box(-hw + 0.02, yb + 0.07, hw - 0.02, yb + 0.076, H + 0.09, H + 0.22, GLASS, { mat: 'gloss' });
      box(-0.07, yb + 0.076, 0.07, yb + 0.078, H + 0.14, H + 0.18, '#9fd4e6', { quiet: true });
      for (const x of [-hw + 0.07, -hw + 0.16, hw - 0.16, hw - 0.07]) dial(t, x, yb + 0.076, H + 0.155, 0.023, f.knob);
    } else {
      // the angled control panel over the door
      const lo = H - 0.115;
      for (let i = 0; i < 3; i++) box(-hw, yf - 0.01, hw, yf + 0.052 - i * 0.012, lo + (i * 0.103) / 3, lo + ((i + 1) * 0.103) / 3, f.body, { bare: i > 0 });
      const small = w < 0.66;
      if (!small) box(-0.13, yf + 0.03, 0.13, yf + 0.042, lo + 0.03, lo + 0.085, GLASS, { mat: 'gloss' });
      for (const x of small ? [-2, -1, 0, 1, 2].map((i) => i * (w - 0.13) / 4) : [-hw + 0.065, -hw + 0.14, -hw + 0.215, hw - 0.14, hw - 0.065]) dial(t, x, yf + 0.04, lo + 0.052, 0.024, f.knob);
      hobTop(t, hob, -hw, yb, hw, yf + 0.04, H - 0.012, f);
      if (hob !== 'gas') for (let x = -hw + 0.12; x < hw - 0.12; x += 0.03) box(x, yb + 0.012, x + 0.018, yb + 0.03, H, H + 0.001, BLACKPAINT, { bare: true });
    }
  }

  /* ---------- cooktops, set into a counter ---------- */
  function cooktop(t) {
    const { el, s, hw, hd, box, rod, round } = t;
    const hob = s.hob || 'induction', f = finishOf(el, s), z = el.lift > 0 ? 0 : TOP;
    if (hob === 'gas') {
      box(-hw, -hd, hw, hd, z, z + 0.012, f.dark ? f.body : STEEL);
      hobTop(t, 'gas', -hw + 0.01, -hd, hw - 0.01, hd - 0.085, z + 0.004, f);
      const n = t.w > 0.82 ? 6 : 4;
      for (let i = 0; i < n; i++) { const x = -0.16 + (0.32 / (n - 1)) * i; round(x, hd - 0.045, 0.02, 0.02, z + 0.012, z + 0.04, f.knob); }
      return;
    }
    hobTop(t, hob === 'coil' ? 'coil' : 'glass', -hw, -hd, hw, hd, z, f);
    if (hob === 'coil') for (let i = 0; i < 4; i++) round(hw - 0.05, -hd + 0.06 + i * 0.075, 0.018, 0.018, z + 0.012, z + 0.035, BLACKPAINT);
  }
  /* A cooktop with its own cabinet under it. */
  function hobbase(t) {
    const { hw, hd } = t;
    base({ ...t, s: { type: 'drawers' } });
    const bw = Math.min(t.w - 0.08, 0.76), d = t.h - 0.1;
    cooktop({ ...t, w: bw, h: d, hw: bw / 2, hd: d / 2, s: { hob: 'gas' }, el: { ...t.el, lift: 0 } });
  }

  /* ---------- wall ovens in tall cabinets ---------- */
  function tower(t) {
    const { el, w, hw, hd, box, front, C, k } = t;
    const s = el.style === 'walloven' ? { type: 'single' } : t.s, type = s.type || 'single', f = finishOf(el, s);
    const tall = el.tall > 0 ? el.tall : 2.3, yf = hd - PROUD;
    box(-hw + 0.02, -hd + 0.02, hw - 0.02, yf - 0.06, 0, TOE, C.wood, { quiet: true });
    box(-hw, -hd, hw, yf, TOE, tall, C.wood);
    const fitted = Math.min(w - 0.04, 0.72), a = -fitted / 2, b = fitted / 2;
    const appliance = (z0, z1, kind) => {
      box(a, yf, b, yf + 0.02, z0, z1, f.body);
      const panel = kind === 'micro' ? 0 : 0.09;
      if (panel) {
        box(a + 0.015, yf + 0.02, b - 0.015, yf + 0.024, z1 - panel, z1 - 0.015, GLASS, { mat: 'gloss' });
        box(-0.05, yf + 0.024, 0.05, yf + 0.025, z1 - 0.065, z1 - 0.04, '#9fd4e6', { quiet: true });
        for (const x of [a + 0.09, b - 0.09]) dial(t, x, yf + 0.024, z1 - 0.052, 0.022, f.knob);
      }
      if (kind === 'micro') {
        const door = () => {
          box(a + 0.04, yf + 0.02, b - 0.17, yf + 0.028, z0 + 0.05, z1 - 0.05, GLASS, { mat: 'gloss' });
          t.rod([b - 0.16, yf + 0.05, z0 + 0.06], [b - 0.16, yf + 0.05, z1 - 0.06], 0.01, 0.01, f.bar);
        };
        if (D().opening() > 0) box(a + 0.05, yf + 0.0204, b - 0.18, yf + 0.0216, z0 + 0.06, z1 - 0.06, '#4a4d50');
        const drawn = type === 'microdrawer'; // a drawer slides out, a door swings
        D().swung((u, uw, out, thick, lo, hi, c, o) => box(u, yf + out, u + uw, yf + out + thick, lo, hi, c, o), a + 0.04, b - 0.17, 0.028, z0 + 0.05, z1 - 0.05, door, drawn ? 0.34 : 0);
        box(b - 0.14, yf + 0.02, b - 0.03, yf + 0.026, z0 + 0.04, z1 - 0.04, GLASS, { mat: 'gloss' });
        for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) box(b - 0.128 + i * 0.033, yf + 0.026, b - 0.108 + i * 0.033, yf + 0.028, z0 + 0.07 + r * 0.04, z0 + 0.09 + r * 0.04, '#b9bcc0', { quiet: true });
      } else ovenDoor(t, a + 0.006, b - 0.006, z0 + 0.012, z1 - panel - 0.012, f, { win: 0.6, y: yf + 0.012, face: yf + 0.02, french: s.french ? 1 : 0 });
    };
    let lo, hi;
    if (type === 'double') { appliance(0.52, 1.18, 'oven'); appliance(1.2, 1.86, 'oven'); lo = 0.52; hi = 1.86; }
    else if (type === 'combo') { appliance(0.62, 1.34, 'oven'); appliance(1.36, 1.8, 'micro'); lo = 0.62; hi = 1.8; }
    else if (type === 'microdrawer') { appliance(0.62, 1.34, 'oven'); appliance(0.2, 0.58, 'micro'); lo = 0.2; hi = 1.34; }
    else if (type === 'dish') { // a dishwasher lifted to where nobody has to bend
      lo = 0.45; hi = 1.21;
      dishwasher({ ...t, s: { finish: s.finish || 'steel', look: s.look || 'front' }, w: fitted, hw: fitted / 2, shell: () => {}, box: (x0, y0, x1, y1, z0, z1, c, o) => { if (z1 - z0 < 0.7 || y1 > yf + 0.01) box(x0, y0, x1, y1, z0, z1, c, o); } }, lo + 0.012, hi - 0.012);
    }
    else { appliance(0.82, 1.54, 'oven'); lo = 0.82; hi = 1.54; }
    // drawers under and doors over, with whatever filler is left
    if (lo - TOE > 0.12) {
      const n = lo - TOE > 0.55 ? 2 : 1, each = (lo - TOE - 0.02) / n;
      for (let i = 0; i < n; i++) front(-hw + 0.004, w - 0.008, TOE + 0.012 + i * each, TOE + 0.008 + (i + 1) * each, 'drawer');
    }
    if (tall - hi > 0.2) {
      const n = w > 0.55 ? 2 : 1;
      for (let i = 0; i < n; i++) front(-hw + 0.007 + (i * (w - 0.008)) / n, (w - 0.008) / n - 0.006, hi + 0.012, tall - 0.012, i ? 'left' : 'right');
    }
    if (el.cab !== 'none') {
      let up = tall;
      if (toCeiling(el)) { const reach = (k.tall || 2.4) - 0.07; if (reach > up) { above(t, -hw, hw, yf, up, reach); up = reach; } }
      moulding(t, up);
    }
  }

  /* The space between a cupboard and the ceiling: a plain panel, or a second cupboard with doors of its own. */
  function above(t, x0, x1, yf, from, to) {
    const { el, box, front } = t;
    box(x0, -t.hd, x1, yf, from, to, t.C.wood);
    if (el.cab !== 'stacked' || to - from < 0.18) return;
    const w = x1 - x0, n = Math.max(1, Math.round(w / 0.5)), each = (w - 0.008) / n, rows = to - from > 1 ? 2 : 1, rise = (to - from - 0.012) / rows;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      front(x0 + 0.004 + i * each + 0.002, each - 0.006, from + 0.01 + r * rise, from + 0.006 + (r + 1) * rise, i % 2 ? 'left' : 'right', yf);
    }
  }
  const toCeiling = (el) => el.cab === 'ceiling' || el.cab === 'stacked';
  /* The stepped moulding along the top, `from` upwards, stopping flush on a side that has a neighbour. */
  function moulding(t, from, x0 = -t.hw, x1 = t.hw, y1 = t.hd - PROUD) {
    const join = t.el.join || {};
    let up = from;
    for (const [out, rise] of [[0.008, 0.018], [0.02, 0.022], [0.034, 0.022]]) { t.box(x0 - (join.cl ? 0 : out), -t.hd, x1 + (join.cr ? 0 : out), y1 + out, up, up + rise, t.C.wood); up += rise; }
  }

  /* ---------- hoods built as a feature ---------- */
  const HOODWOOD = { oak: '#b8915f', walnut: '#6d4c34', dark: '#4a3829', white: '#eeeae0', sage: '#8d9a80', navy: '#33425a', black: '#34322f', cream: '#e9e1cf' };
  const BRASSBAND = '#b28a4a';
  const own = (el, usual) => (/^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : usual);
  /* Small raised rivets along the front, level at `zz`. */
  const rivets = (t, x0, x1, y, zz, c) => { for (let x = x0; x <= x1 + 1e-6; x += 0.09) t.round(x, y, 0.008, 0.005, zz - 0.008, zz + 0.008, c); };

  const veins = new Map();
  const otr = ({ t, z }) => { // a microwave hung over the range, with the fan under it
    const { el, s, w, hd, box } = t, tall = el.tall > 0 ? el.tall : 0.43, deep = Math.min(t.h, 0.42);
    Appliances.stand(t.b3, Appliances.make('otr', w, tall, deep - 0.02, s.finish || 'steel', { open: D().opening() }), t.world, 0, -t.hd + deep, 1, z);
    for (const x of [-w * 0.42, 0.01]) box(x, -hd + 0.06, x + w * 0.4, -hd + deep - 0.06, z - 0.006, z, '#8a8c8a', { quiet: true });
  };
  const MADE = {
    otr,
    /* A plaster hood with a deep upright apron, then drawn in to the ceiling. */
    apron({ t, z, up, taper, lights }) {
      const { el, w, h, hw, hd, box } = t, c = own(el, '#ece6da'), top = Math.min(up - 0.08, z + 0.62);
      box(-hw, -hd, hw, hd, z, z + 0.3, c); box(-hw - 0.006, -hd, hw + 0.006, hd + 0.006, z, z + 0.035, c);
      taper([-hw, -hd, hw, hd], z + 0.3, [-w * 0.3, -hd, w * 0.3, -hd + h * 0.6], top, c, 1);
      box(-w * 0.3, -hd, w * 0.3, -hd + h * 0.6, top, up, c);
      lights(z);
    },
    /* A painted or wooden cabinet round the fan, with a lip, a framed face and a crown. */
    cabinet({ t, z, up, lights }) {
      const { el, s, w, h, hw, hd, box } = t, c = own(el, HOODWOOD[s.wood] || HOODWOOD.white), top = Math.max(z + 0.6, up);
      box(-hw, -hd, hw, hd, z, z + 0.12, c); box(-hw - 0.02, -hd, hw + 0.02, hd + 0.02, z + 0.12, z + 0.16, c);
      const inset = 0.07, deep = -hd + h * 0.78;
      box(-hw + 0.04, -hd, hw - 0.04, deep, z + 0.16, top - 0.09, c);
      for (const [x0, x1, z0, z1] of [[-hw + 0.04 + inset, hw - 0.04 - inset, z + 0.22, z + 0.28], [-hw + 0.04 + inset, hw - 0.04 - inset, top - 0.21, top - 0.15], [-hw + 0.04 + inset, -hw + 0.1 + inset, z + 0.28, top - 0.21], [hw - 0.1 - inset, hw - 0.04 - inset, z + 0.28, top - 0.21]]) box(x0, deep, x1, deep + 0.016, z0, z1, c);
      for (const [out, a, b] of [[0.0, 0.09, 0.06], [0.02, 0.06, 0.03], [0.045, 0.03, 0]]) box(-hw + 0.04 - out, -hd, hw - 0.04 + out, deep + out, top - a, top - b, c);
      lights(z);
    },
    /* A timber mantel beam with a plaster or shiplap chimney above, on two corbels. */
    mantel({ t, z, up, lights }) {
      const { el, s, w, h, hw, hd, box } = t, beam = HOODWOOD[s.wood] || HOODWOOD.dark, skin = own(el, '#ece6da');
      box(-hw, -hd, hw, hd, z, z + 0.2, beam);
      for (const x of [-hw + 0.02, hw - 0.09]) { box(x, -hd, x + 0.07, -hd + h * 0.55, z - 0.14, z, beam); box(x, -hd, x + 0.07, -hd + h * 0.3, z - 0.24, z - 0.14, beam); }
      const front = -hd + h * 0.7;
      box(-hw + 0.09, -hd, hw - 0.09, front, z + 0.2, up, skin);
      if (s.boards) for (let x = -hw + 0.21; x < hw - 0.12; x += 0.12) box(x, front, x + 0.006, front + 0.004, z + 0.2, up, '#cfc9bd', { quiet: true });
      lights(z);
    },
    /* Sheet metal, drawn in as it rises, bound with straps and rivets. */
    strapped({ t, z, up, taper, lights, filters }) {
      const { el, s, w, h, hw, hd, box } = t, c = own(el, { copper: '#a96a43', zinc: '#8d9092', black: '#35332f', pewter: '#6c6a66', white: '#eceae4' }[s.metal] || '#35332f');
      const strap = s.strap === 'brass' ? BRASSBAND : s.strap === 'steel' ? '#b9bbb9' : s.strap || '#2f2d2b';
      const neck = [-w * 0.3, -hd, w * 0.3, -hd + h * 0.56], shoulder = Math.min(up - 0.1, z + 0.6);
      box(-hw, -hd, hw, hd, z, z + 0.09, strap); rivets(t, -hw + 0.05, hw - 0.05, hd + 0.001, z + 0.045, c);
      taper([-hw + 0.012, -hd, hw - 0.012, hd - 0.012], z + 0.09, neck, shoulder, c, 1);
      box(neck[0] - 0.012, neck[1], neck[2] + 0.012, neck[3] + 0.012, shoulder, shoulder + 0.05, strap);
      box(neck[0], neck[1], neck[2], neck[3], shoulder + 0.05, up, c);
      if (up - shoulder > 0.4) box(neck[0] - 0.012, neck[1], neck[2] + 0.012, neck[3] + 0.012, up - 0.06, up + 0.004, strap); // just proud of the top, so they don't flicker
      filters(); lights(z);
    },
    /* A bell of beaten metal or plaster, sweeping up in a long curve. */
    bell({ t, z, up, taper, lights }) {
      const { el, s, w, h, hw, hd, box } = t, c = own(el, { copper: '#a96a43', brass: '#b9954f', plaster: '#ece6da', zinc: '#8d9092' }[s.metal] || '#a96a43');
      const neck = [-w * 0.17, -hd, w * 0.17, -hd + h * 0.42], shoulder = Math.min(up - 0.08, z + 0.7);
      box(-hw, -hd, hw, hd, z, z + 0.07, c);
      taper([-hw + 0.015, -hd, hw - 0.015, hd - 0.015], z + 0.07, neck, shoulder, c, 10, 3.2);
      box(neck[0], neck[1], neck[2], neck[3], shoulder, up, c);
      box(neck[0] - 0.015, neck[1], neck[2] + 0.015, neck[3] + 0.015, shoulder, shoulder + 0.03, c);
      lights(z);
    },
    /* A box fluted all round with half-round reeds. */
    reeded({ t, z, up, lights }) {
      const { el, s, w, h, hw, hd, box } = t, c = own(el, HOODWOOD[s.wood] || (s.wood === 'plaster' ? '#ece6da' : HOODWOOD.oak));
      const front = -hd + h * 0.9, n = Math.round(w / 0.055), each = (w - 0.02) / n;
      box(-hw, -hd, hw, front + 0.025, z, z + 0.07, c);
      box(-hw + 0.01, -hd, hw - 0.01, front, z + 0.07, up, c);
      for (let i = 0; i < n; i++) t.round(-hw + 0.01 + each * (i + 0.5), front, each * 0.42, 0.018, z + 0.07, up - 0.05, c);
      box(-hw, -hd, hw, front + 0.025, up - 0.05, up, c);
      lights(z);
    },
    /* Stone slabs to the ceiling with a shallow shelf at the foot. */
    stone({ t, z, up, lights }) {
      const { el, s, w, h, hw, hd, box, C } = t, c = own(el, { black: '#3d3b39', travertine: '#d8c7a8', green: '#56685a' }[s.stone] || C.marble);
      const vein = s.stone === 'black' ? '#77736e' : s.stone === 'green' ? '#8c9c8e' : '#b9b1a4', front = -hd + h * 0.72;
      box(-hw, -hd, hw, hd, z, z + 0.08, c);
      box(-hw + 0.03, -hd, hw - 0.03, front, z + 0.08, up, c);
      const rise = up - z - 0.08;
      // wandering veins with branches: flat bands on the face, thinning to nothing, with no ink round them
      const pos = [], col = [], paint = [1, 3, 5].map((i) => parseInt(vein.slice(i, i + 2), 16));
      for (const [line, wide] of [[[[-0.44, 0.12], [-0.33, 0.21], [-0.22, 0.32], [-0.08, 0.39], [0.01, 0.53], [0.17, 0.61], [0.26, 0.77], [0.4, 0.9]], 0.014],
        [[[-0.08, 0.39], [0.08, 0.43], [0.2, 0.37], [0.44, 0.41]], 0.008], [[[-0.44, 0.66], [-0.33, 0.73], [-0.28, 0.83], [-0.24, 0.95]], 0.007]]) {
        const at = (i) => [line[i][0] * w, z + 0.08 + rise * line[i][1], wide * (1 - (0.75 * i) / (line.length - 1))];
        for (let i = 0; i + 1 < line.length; i++) {
          const [px, py, pw] = at(i), [qx, qy, qw] = at(i + 1), d = front + 0.002;
          for (const v of [[px, py + pw, d], [px, py - pw, d], [qx, qy - qw, d], [px, py + pw, d], [qx, qy - qw, d], [qx, qy + qw, d]]) { pos.push(...v); col.push(...paint); }
        }
      }
      const id = `vein-${s.stone || 'white'}-${w.toFixed(2)}-${rise.toFixed(2)}-${front.toFixed(3)}`;
      if (!veins.has(id)) veins.set(id, { id, name: 'vein', dims: { w, h: up, d: h }, pos: Float32Array.from(pos), col: Uint8Array.from(col), edges: new Float32Array(0) });
      t.b3.mesh(veins.get(id), (x, y, depth) => t.world(x, depth, y));
      lights(z);
    },
    /* A brick chimney breast on an oak lintel. */
    brick({ t, z, up, lights }) {
      const { el, s, w, h, hw, hd, box } = t, c = own(el, s.white ? '#e8e3da' : '#a4604a'), mortar = s.white ? '#cbc5ba' : '#d9cfc0', front = -hd + h * 0.72;
      box(-hw, -hd, hw, hd, z, z + 0.16, HOODWOOD[s.wood] || HOODWOOD.oak);
      box(-hw + 0.04, -hd, hw - 0.04, front - 0.006, z + 0.16, up, mortar);
      const bw = 0.215, bh = 0.075, left = -hw + 0.04, right = hw - 0.04;
      for (let row = 0, y = z + 0.165; y + 0.03 < up; row++, y += bh) {
        for (let x = left - (row % 2 ? bw / 2 : 0); x < right; x += bw) {
          const a = Math.max(left, x + 0.005), b = Math.min(right, x + bw - 0.005);
          if (b - a > 0.02) box(a, front - 0.006, b, front + 0.006, y, Math.min(up, y + bh - 0.01), c);
        }
      }
      lights(z);
    },
    /* A plaster breast to the ceiling with an arch cut in its foot. */
    arch({ t, z, up, lights }) {
      const { el, s, w, h, hw, hd, box } = t, c = own(el, '#ece6da'), leg = 0.11, inner = hw - leg, spring = z, rise = Math.min(0.28, inner * 0.6);
      const n = 16;
      for (let i = 0; i < n; i++) {
        const x0 = -inner + (2 * inner * i) / n, x1 = -inner + (2 * inner * (i + 1)) / n, at = (x) => spring + rise * Math.sqrt(Math.max(0, 1 - (x / inner) ** 2));
        box(x0, hd - 0.07, x1, hd, at((x0 + x1) / 2), spring + rise + 0.14, c, { quiet: true });
        t.rod([x0, hd, at(x0)], [x1, hd, at(x1)], 0.004, 0.004, '#8f897d', { sides: 4 });
      }
      for (const x of [-hw, inner]) box(x, -hd, x + leg, hd, z - 0.1, spring + rise + 0.14, c);
      box(-inner, -hd, inner, hd - 0.07, z + rise, spring + rise + 0.14, '#b9bcbe');
      insert(box, t.round, -inner + 0.01, -hd + 0.02, inner - 0.01, hd - 0.08, z + rise);
      box(-hw - 0.015, -hd, hw + 0.015, hd + 0.015, spring + rise + 0.14, spring + rise + 0.19, s.band === 'oak' ? HOODWOOD.oak : c);
      box(-hw + 0.06, -hd, hw - 0.06, hd - 0.05, spring + rise + 0.19, up, c);
      lights(z + rise * 0.6);
    },
    /* A round drum, hung from a slim stem over an island or against a wall. */
    drum({ t, z, up }) {
      const { el, s, w, h, hw, hd } = t, c = own(el, { black: '#35332f', brass: '#b9954f', plaster: '#ece6da', steel: '#b9bbb9', white: '#eceae4' }[s.metal] || '#35332f');
      const r = Math.min(hw, hd), rise = s.tall ? 0.62 : 0.32;
      t.round(0, 0, r, r, z, z + rise, c);
      t.round(0, 0, r + 0.008, r + 0.008, z, z + 0.03, s.trim ? BRASSBAND : c);
      t.round(0, 0, r * 0.86, r * 0.86, z - 0.006, z, '#4c4f52');
      for (let x = -r * 0.62; x < r * 0.6; x += 0.032) { const half = Math.sqrt(Math.max(0, (r * 0.8) ** 2 - (x + 0.01) ** 2)); t.box(x, -half, x + 0.019, half, z - 0.014, z - 0.006, STEEL); }
      for (const x of [-r * 0.72, r * 0.72]) t.round(x, 0, 0.022, 0.022, z - 0.018, z - 0.014, '#fff3c8');
      t.round(0, 0, 0.06, 0.06, z + rise, up, c);
      t.round(0, 0, 0.11, 0.11, up - 0.03, up, c);
    },
    /* A canopy seen from all sides, on a square duct, for an island. */
    island({ t, z, up, taper, lights }) {
      const { el, s, w, h, hw, hd, box } = t, c = own(el, s.finish === 'black' ? '#35332f' : '#b9bbb9'), side = Math.min(0.16, w * 0.14);
      box(-hw, -hd, hw, hd, z, z + 0.05, c);
      if (s.shape === 'box') box(-hw, -hd, hw, hd, z + 0.05, z + 0.3, c);
      else taper([-hw, -hd, hw, hd], z + 0.05, [-side, -side, side, side], Math.min(z + 0.3, up - 0.1), c);
      box(-side, -side, side, side, z + (s.shape === 'box' ? 0.3 : Math.min(0.3, up - z - 0.1)), up, c);
      lights(z);
    },
    /* A dark glass face leaning out toward the cook. */
    angled({ t, z, up, taper }) {
      const { el, s, w, h, hw, hd, box } = t, c = own(el, s.finish === 'white' ? '#eceae4' : '#26282b');
      box(-hw, -hd, hw, -hd + h * 0.34, z, z + 0.14, '#b9bbb9');
      taper([-hw, -hd, hw, hd], z + 0.14, [-hw, -hd, hw, -hd + h * 0.34], Math.min(z + 0.52, up - 0.1), c);
      box(-w * 0.14, -hd, w * 0.14, -hd + h * 0.3, Math.min(z + 0.52, up - 0.1), up, '#b9bbb9');
      for (let i = -1; i <= 1; i++) t.round(i * 0.04, hd + 0.001, 0.008, 0.003, z + 0.155, z + 0.17, '#cfe0e4');
    },
    /* A flat panel set up in the ceiling. */
    ceiling({ t, up }) {
      const { el, w, hw, hd, box } = t, c = own(el, '#eceae4');
      box(-hw, -hd, hw, hd, up - 0.09, up, c);
      insert(box, t.round, -hw + 0.07, -hd + 0.07, hw - 0.07, hd - 0.07, up - 0.09);
      for (const x of [-hw + 0.05, hw - 0.05]) for (const y of [-hd + 0.05, hd - 0.05]) t.round(x, y, 0.028, 0.028, up - 0.096, up - 0.09, '#fff1c4');
    },
  };

  /* ---------- range hoods ---------- */
  /* The working underside: a steel liner with slatted grease filters and two lamps, at height `z` across the
     opening x0..x1, y0..y1. Its buttons are on the front edge of a steel hood (`front` is how high to set them);
     inside a built hood they are on the underside of the liner, along its front. */
  function insert(box, round, x0, y0, x1, y1, z, front) {
    const n = x1 - x0 > 1.05 ? 3 : 2, far = y1 - 0.09, each = (x1 - x0 - 0.02) / n;
    box(x0, y0, x1, y1, z - 0.006, z, '#b9bcbe');
    for (let i = 0; i < n; i++) {
      const a = x0 + 0.018 + i * each, b = a + each - 0.016;
      box(a, y0 + 0.02, b, far, z - 0.01, z - 0.006, '#4c4f52'); // the dark gaps the fumes go up through
      for (let x = a + 0.006; x < b - 0.02; x += 0.03) box(x, y0 + 0.026, x + 0.018, far - 0.006, z - 0.018, z - 0.01, STEEL);
      box((a + b) / 2 - 0.04, far - 0.045, (a + b) / 2 + 0.04, far - 0.03, z - 0.024, z - 0.018, DARKSTEEL); // the catch to lift it out
    }
    for (const x of [x0 + 0.09, x1 - 0.09]) { round(x, y1 - 0.045, 0.032, 0.032, z - 0.01, z - 0.006, DARKSTEEL); round(x, y1 - 0.045, 0.024, 0.024, z - 0.013, z - 0.01, '#fff3c8'); }
    if (front === undefined) {
      for (let i = 0; i < 4; i++) box(-0.075 + i * 0.034, y1 - 0.055, -0.057 + i * 0.034, y1 - 0.033, z - 0.012, z - 0.006, BLACKPAINT);
      box(0.07, y1 - 0.056, 0.13, y1 - 0.032, z - 0.011, z - 0.006, '#7fd4ee');
    } else {
      for (let i = 0; i < 4; i++) box(-0.075 + i * 0.034, y1, -0.057 + i * 0.034, y1 + 0.004, front, front + 0.018, BLACKPAINT);
      box(0.07, y1, 0.13, y1 + 0.003, front - 0.001, front + 0.019, '#7fd4ee');
    }
  }
  /* A hood built of plaster, wood, metal or stone is a shell round that liner: whatever would close it off from
     below is left open, a rim round the edge, with the liner recessed up inside. */
  function shelled(t, z) {
    const solid = t.box;
    const box = (x0, y0, x1, y1, z0, z1, c, o) => {
      if (Math.abs(z0 - z) > 0.001 || x1 - x0 < t.w * 0.8 || y1 - y0 < t.h * 0.4) return solid(x0, y0, x1, y1, z0, z1, c, o);
      const rim = 0.06, up = z0 + Math.min(0.075, (z1 - z0) * 0.7);
      solid(x0, y0, x0 + rim, y1, z0, z1, c, o); solid(x1 - rim, y0, x1, y1, z0, z1, c, o);
      solid(x0 + rim, y1 - rim, x1 - rim, y1, z0, z1, c, o); solid(x0 + rim, y0, x1 - rim, y0 + 0.02, z0, z1, c, o);
      solid(x0 + rim, y0 + 0.02, x1 - rim, y1 - rim, up, z1, '#b9bcbe'); // the sides of the liner and the lid over it
      insert(solid, t.round, x0 + rim, y0 + 0.02, x1 - rim, y1 - rim, up);
    };
    return { ...t, box };
  }
  const BUILT = ['plaster', 'curved', 'cabinet', 'mantel', 'strapped', 'bell', 'reeded', 'stone', 'brick', 'apron'];

  function hood(t) {
    const { el, s, w, h, hw, hd, box, rod, b3, C, k, world, normal } = t;
    const type = el.style === 'hood' ? 'chimney' : s.type || 'chimney', f = finishOf(el, s);
    const z = el.lift > 0 ? 0 : 1.6, ceiling = (k.tall || 2.4) - k.base, up = el.tall > 0 ? z + el.tall : Math.max(z + 0.5, ceiling);
    /* A solid that draws in as it rises: rectangles [x0, y0, x1, y1] at the foot and the head. */
    const taper = (lo, z0, hi, z1, c, steps = 1, curve = 1) => {
      const ring = (q, at, lift) => [[q[0], q[1], 0, -1], [q[2], q[1], 0, -1], [q[2], q[1], 1, 0], [q[2], q[3], 1, 0], [q[2], q[3], 0, 1], [q[0], q[3], 0, 1], [q[0], q[3], -1, 0], [q[0], q[1], -1, 0]]
        .map(([x, y, ox, oy]) => ({ p: world(x, y, at), n: normal(ox, oy, lift) }));
      const rings = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, inset = 1 - Math.pow(1 - u, curve);
        rings.push(ring(lo.map((v, n) => v + (hi[n] - v) * inset), z0 + (z1 - z0) * u, 0.45));
      }
      b3.loft(rings, c, { inked: [0, steps], ribs: [0, 3, 4, 7] });
    };
    const lights = () => {}, filters = () => {}; // the liner below has its own
    // steel hoods have the liner flush underneath; built ones are hollowed round it as they are drawn
    if (BUILT.includes(type)) return built(shelled(t, z));
    const flush = (front) => insert(box, t.round, -hw + 0.025, -hd + 0.025, hw - 0.025, hd - 0.004, z, front);
    if (['under', 'box', 'glass', 'island', 'chimney'].includes(type)) flush(type === 'under' ? undefined : z + 0.014);
    else if (type === 'angled') insert(box, t.round, -hw + 0.025, -hd + 0.025, hw - 0.025, -hd + h * 0.34 - 0.004, z);
    return built(t);
    function built(t) {
    const { box } = t;
    if (type === 'under') { // the slim hood under a cupboard
      box(-hw, -hd, hw, hd, z, z + 0.14, f.body);
      box(-hw, hd - 0.008, hw, hd + 0.004, z + 0.02, z + 0.06, BLACKPAINT);
      filters(); lights(z);
      return;
    }
    if (type === 'box') { // a flat black canopy with a brass trim
      box(-hw, -hd, hw, hd, z, z + 0.32, f.body);
      box(-hw - 0.004, -hd, hw + 0.004, hd + 0.006, z, z + 0.035, s.bar === 'brass' ? '#b28a4a' : f.bar);
      box(-hw * 0.5, -hd, hw * 0.5, -hd + h * 0.55, z + 0.32, up, f.body);
      filters(); lights(z);
      return;
    }
    if (type === 'glass') {
      box(-hw, -hd, hw, hd * 0.3, z, z + 0.06, STEEL);
      box(-hw, hd * 0.3, hw, hd, z + 0.035, z + 0.045, C.glass, { alpha: 0.35 });
      box(-w * 0.14, -hd, w * 0.14, -hd + h * 0.5, z + 0.06, up, STEEL);
      lights(z);
      return;
    }
    if (type === 'plaster' || type === 'curved') { // a built plaster hood over an oak or plaster band
      const band = s.band === 'oak' ? C.wood : s.band === 'brass' ? '#b28a4a' : '#ece6da';
      const skin = /^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : '#ece6da';
      box(-hw, -hd, hw, hd, z, z + 0.14, band);
      if (s.band === 'brass') for (let x = -hw + 0.08; x < hw; x += 0.16) t.round(x, hd + 0.001, 0.008, 0.004, z + 0.06, z + 0.076, '#8f6d36');
      const neck = [-w * 0.28, -hd, w * 0.28, -hd + h * 0.55], mouth = [-hw + 0.02, -hd, hw - 0.02, hd - 0.02];
      const shoulder = Math.min(up - 0.1, z + 0.62);
      taper(mouth, z + 0.14, neck, shoulder, skin, 8, type === 'curved' ? 2.4 : 1);
      box(neck[0], neck[1], neck[2], neck[3], shoulder, up, skin);
      lights(z);
      return;
    }
    if (MADE[type]) { MADE[type]({ t, z, up, taper, lights, filters, f }); return; }
    // the stainless chimney hood
    box(-hw, -hd, hw, hd, z, z + 0.055, f.body);
    taper([-hw, -hd, hw, hd], z + 0.055, [-w * 0.16, -hd, w * 0.16, -hd + h * 0.52], Math.min(z + 0.3, up - 0.1), f.body);
    box(-w * 0.16, -hd, w * 0.16, -hd + h * 0.52, Math.min(z + 0.3, up - 0.1), up, f.body);
    filters(); lights(z);
    }
  }

  /* ---------- fridges, every usual arrangement of doors ---------- */
  const FRIDGE = { steel: STEEL, black: BLACKPAINT, blacksteel: DARKSTEEL, white: ENAMEL, cream: '#e9dfc4', mint: '#a9cbb8', red: RED, blue: '#8aa7c2', silver: '#b4b8bb', slate: '#74767a', bright: '#d8dad9' };
  const FRIDGE_TALL = { mini: 0.85, drawers: 0.86, column: 2.13, twin: 2.13, retro: 1.55, glass: 1.95, top: 1.7 };
  const CRATE = '#b08a5a';
  /* Jars, baskets and boxes standing along one shelf, a different run of them for each `seed`. */
  const stock = (t, x0, x1, y0, y1, z, room, seed) => {
    const { box, round, C } = t, deep = Math.min(0.2, y1 - y0), cy = y1 - deep / 2 - 0.03;
    for (let x = x0 + 0.012, i = seed; ; i++) {
      const kind = ((i * 7) % 5 + 5) % 5, wide = [0.09, 0.2, 0.12, 0.08, 0.11][kind], tall = Math.min(room, [0.17, 0.15, 0.24, 0.12, 0.21][kind]);
      if (x + wide > x1 - 0.008) return;
      const mid = x + wide / 2;
      if (kind === 1) { box(x, cy - deep / 2, x + wide, cy + deep / 2, z, z + tall, CRATE); box(mid - 0.035, cy + deep / 2, mid + 0.035, cy + deep / 2 + 0.003, z + tall * 0.62, z + tall * 0.78, C.darkwood); }
      else if (kind === 2) box(x, cy - deep / 3, x + wide, cy + deep / 3, z, z + tall, ['#a8572f', '#5d7a8c', '#d9b25c', '#7b8a62'][((i % 4) + 4) % 4]);
      else {
        round(mid, cy, wide / 2, wide / 2, z, z + tall * 0.82, ['#d9c49a', '#f2eee4', '#c98a4b', '#8a9a6a', '#b5654a'][((i % 5) + 5) % 5]);
        round(mid, cy, wide / 2.3, wide / 2.3, z + tall * 0.82, z + tall, kind ? C.darkwood : STEEL);
      }
      x += wide + 0.022;
    }
  };

  /* What a fridge holds: bottles, cartons, fruit and lidded tubs. */
  const chilled = (t, x0, x1, y0, y1, z, room, seed) => {
    const { box, round } = t, cy = y1 - 0.1;
    for (let x = x0 + 0.012, i = seed; ; i++) {
      const kind = ((i % 4) + 4) % 4, wide = [0.075, 0.09, 0.17, 0.16][kind];
      if (x + wide > x1 - 0.008) return;
      const mid = x + wide / 2;
      if (kind === 0) { // a bottle
        const tall = Math.min(room, 0.26), c = ['#4f7a4a', '#c46a2e', '#8fb6cc', '#a33a34'][((Math.round(i / 4) % 4) + 4) % 4];
        round(mid, cy, 0.036, 0.036, z, z + tall * 0.7, c); round(mid, cy, 0.015, 0.015, z + tall * 0.7, z + tall * 0.94, c); round(mid, cy, 0.018, 0.018, z + tall * 0.94, z + tall, '#e8e6e0');
      } else if (kind === 1) { // a carton
        const tall = Math.min(room, 0.2);
        box(mid - 0.04, cy - 0.04, mid + 0.04, cy + 0.04, z, z + tall * 0.86, '#f4f3ee'); box(mid - 0.04, cy - 0.008, mid + 0.04, cy + 0.008, z + tall * 0.86, z + tall, '#f4f3ee'); box(mid - 0.03, cy + 0.04, mid + 0.03, cy + 0.043, z + tall * 0.25, z + tall * 0.55, '#5d86b8');
      } else if (kind === 2) { // fruit
        for (const [dx, dy, up] of [[-0.045, 0, 0], [0.045, 0.01, 0], [0, -0.05, 0], [0, 0, 0.055]]) round(mid + dx, cy + dy, 0.035, 0.035, z + up, z + up + Math.min(0.065, room), ['#d9762b', '#b8362f', '#8fae45'][((seed + Math.round(i / 4)) % 3 + 3) % 3]);
      } else { // a tub with its lid
        const tall = Math.min(room, 0.09);
        box(x, cy - 0.07, x + wide, cy + 0.07, z, z + tall, '#dfe8e6'); box(x - 0.004, cy - 0.074, x + wide + 0.004, cy + 0.074, z + tall, z + tall + 0.015, '#7f9d8a');
      }
      x += wide + 0.022;
    }
  };

  function fridge(t) {
    const { el, s, w, h, hw, hd, box, rod, round, line, C } = t;
    const type = s.type || 'french', finish = s.finish || (type === 'retro' ? 'cream' : type === 'panel' ? 'panel' : 'steel');
    const colour = finish === 'panel' ? C.wood : /^#/.test(finish) ? finish : FRIDGE[finish] || STEEL, metal = finish === 'panel' ? C.brass : ['steel', 'white', 'silver', 'bright'].includes(finish) ? DARKSTEEL : CHROME;
    // bar handles down the doors, finger grooves, one bar across the freezer, or nothing to see
    const grip = s.grip || 'bar';
    const usual = FRIDGE_TALL[type] || 1.78, H = s.surround ? Math.min(usual, el.tall > 0 ? el.tall - 0.35 : usual) : el.tall > 0 ? el.tall : usual;
    const side = s.surround ? 0.04 : 0, x0 = -hw + side + (side ? 0.006 : 0), x1 = -x0, mid = (x0 + x1) / 2;
    const face = hd - 0.012, yf = face - 0.055; // doors stand in front of the cabinet box
    const open = !!s.open;

    /* A handle: a bar down one edge of a door, or across the top of a drawer. */
    const pull = (x, z0, z1, y = face) => { rod([x, y + 0.04, z0], [x, y + 0.04, z1], 0.012, 0.012, metal, { sides: 8 }); for (const z of [z0 + 0.04, z1 - 0.04]) rod([x, y, z], [x, y + 0.04, z], 0.008, 0.008, metal, { sides: 6 }); };
    const across = (a, b, z, y = face) => { rod([a, y + 0.04, z], [b, y + 0.04, z], 0.012, 0.012, metal, { sides: 8 }); for (const x of [a + 0.04, b - 0.04]) rod([x, y, z], [x, y + 0.04, z], 0.008, 0.008, metal, { sides: 6 }); };
    /* The lit inside behind a door that is open: white liner, glass shelves and what is on them. */
    const insides = (a, b, z0, z1, cold) => {
      box(a, -hd + 0.03, b, -hd + 0.045, z0, z1, '#f3f5f4');
      for (const x of [a, b - 0.015]) box(x, -hd + 0.045, x + 0.015, yf, z0, z1, '#eef0ef');
      box(a, -hd + 0.045, b, yf, z0, z0 + 0.015, '#eef0ef'); box(a, -hd + 0.045, b, yf, z1 - 0.015, z1, '#eef0ef');
      const n = Math.max(1, Math.round((z1 - z0) / 0.34)), each = (z1 - z0) / n;
      for (let i = 0; i < n; i++) {
        const z = z0 + i * each;
        if (i) box(a + 0.015, -hd + 0.05, b - 0.015, yf - 0.02, z, z + 0.008, C.glass, { alpha: 0.45 });
        chilled(t, a + 0.02, b - 0.02, -hd + 0.06, yf - 0.03, z + (i ? 0.008 : 0.015), each - 0.06, i * 3 + (cold ? 2 : 0));
      }
    };
    /* A door from a to b, hinged on its left or right; swung out square when it is open. */
    const door = (a, b, z0, z1, hinge, withPull = true) => {
      if (open) {
        const x = hinge === 'left' ? a : b - 0.05, reach = Math.min(b - a, 0.55);
        box(x, face, x + 0.05, face + reach, z0, z1, colour);
        const inner = hinge === 'left' ? x + 0.05 : x - 0.1;
        for (let z = z0 + 0.12; z < z1 - 0.25; z += 0.32) { box(inner, face + 0.05, inner + 0.1, face + reach - 0.04, z, z + 0.012, ENAMEL); box(hinge === 'left' ? inner + 0.094 : inner, face + 0.05, hinge === 'left' ? inner + 0.1 : inner + 0.006, face + reach - 0.04, z + 0.012, z + 0.08, C.glass, { alpha: 0.4 }); }
        return;
      }
      leafOf(a + 0.003, b - 0.003, z0 + 0.003, z1 - 0.003, yf, face);
      if (withPull && grip === 'bar') { const x = hinge === 'left' ? b - 0.035 : a + 0.035, tall = Math.min(0.75, (z1 - z0) * 0.62), from = z1 - z0 > 1.3 ? 0.75 : (z0 + z1 - tall) / 2; pull(x, Math.max(z0 + 0.05, from), Math.max(z0 + 0.05, from) + tall); }
    };
    /* A finger groove: a dark slot let into the edge of a door, with a thin lip under it. */
    const groove = (a, b, z, y = face) => { box(a, y, b, y + 0.003, z, z + 0.028, BLACKPAINT); box(a, y, b, y + 0.009, z - 0.007, z, colour); };
    /* A door front, bowed a little where the fridge has soft rounded doors. */
    const leafOf = (a, b, z0, z1, y0, y1) => {
      if (!s.curve) { box(a, y0, b, y1, z0, z1, colour); return; }
      const bow = (x) => y1 + 0.02 * (1 - ((x - mid) / ((x1 - x0) / 2)) ** 2), ring = [];
      for (let i = 0; i <= 8; i++) { const x = b - ((b - a) * i) / 8; ring.push([x, bow(x)]); }
      ring.push([a, y0], [b, y0]);
      t.prism(ring, z0, z1, colour);
    };
    const drawer = (a, b, z0, z1) => {
      const out = open ? 0.3 : 0;
      if (open) { box(a + 0.03, yf, b - 0.03, face + out, z0 + 0.03, z0 + 0.04, ENAMEL); for (const x of [a + 0.03, b - 0.042]) box(x, yf, x + 0.012, face + out, z0 + 0.04, z1 - 0.06, ENAMEL); chilled(t, a + 0.06, b - 0.06, yf, face + out, z0 + 0.04, z1 - z0 - 0.1, 2); }
      leafOf(a + 0.003, b - 0.003, z0 + 0.003, z1 - 0.003, yf + out, face + out);
      if (grip === 'groove') groove(a + (b - a) * 0.14, b - (b - a) * 0.14, z1 - 0.045, face + out);
      else if (grip !== 'none') across(a + (b - a) * 0.12, b - (b - a) * 0.12, z1 - 0.07, face + out);
    };
    /* The box itself: hollow where a door is open over it. */
    const cabinet = (z0, z1) => {
      if (!open) { box(x0, -hd + 0.02, x1, yf - 0.004, z0, z1, colour); return; }
      box(x0, -hd + 0.02, x1, -hd + 0.03, z0, z1, colour);
      for (const x of [x0, x1 - 0.012]) box(x, -hd + 0.03, x + 0.012, yf, z0, z1, colour);
      box(x0, -hd + 0.03, x1, yf, z1 - 0.012, z1, colour); box(x0, -hd + 0.03, x1, yf, z0, z0 + 0.012, colour);
    };
    const inner = (a, b, z0, z1, cold) => { if (open) insides(a + 0.012, b - 0.012, z0, z1 - 0.012, cold); };

    if (type === 'retro') {
      // a rounded enamelled body on short feet, one chrome latch for each door
      const r = 0.11, ring = [];
      for (const [cx, cy, from] of [[x1 - r, face - r, 0], [x0 + r, face - r, 1]]) for (let i = 0; i <= 6; i++) { const a = from * (Math.PI / 2) + (i / 6) * (Math.PI / 2); ring.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      ring.push([x0, -hd + 0.02], [x1, -hd + 0.02]);
      for (const x of [x0 + 0.07, x1 - 0.07]) for (const y of [-hd + 0.08, face - 0.09]) rod([x, y, 0], [x, y, 0.09], 0.016, 0.026, CHROME);
      t.prism(ring, 0.08, H - 0.07, colour);
      for (const [inset, a, b] of [[0.012, H - 0.07, H - 0.035], [0.035, H - 0.035, H - 0.012], [0.07, H - 0.012, H]]) t.prism(ring.map(([x, y]) => [x * (1 - inset / hw), y * (1 - inset / hd)]), a, b, colour);
      const split = H * 0.68;
      line([x0 + r, face + 0.001, split], [x1 - r, face + 0.001, split]);
      for (const z of [split + 0.07, split - 0.22]) { box(x1 - r - 0.1, face, x1 - r - 0.02, face + 0.016, z, z + 0.035, CHROME); box(x1 - r - 0.052, face + 0.016, x1 - r - 0.022, face + 0.04, z - 0.09, z + 0.025, CHROME); }
      box(-0.09, face, 0.09, face + 0.006, H - 0.19, H - 0.165, CHROME);
    } else if (type === 'glass') {
      box(x0, -hd + 0.02, x1, yf, 0, 0.14, colour);
      for (let i = 0; i < 4; i++) box(x0 + 0.08, yf, x1 - 0.08, yf + 0.004, 0.035 + i * 0.022, 0.044 + i * 0.022, BLACKPAINT);
      insides(x0 + 0.03, x1 - 0.03, 0.14, H - 0.08, true);
      for (const x of [x0, x1 - 0.03]) box(x, -hd + 0.02, x + 0.03, yf, 0.14, H, colour);
      box(x0 + 0.03, -hd + 0.02, x1 - 0.03, yf, H - 0.08, H, colour);
      const n = w > 0.95 ? 2 : 1, each = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const a = x0 + i * each, b = a + each, out = open ? face + 0.02 : yf;
        if (!open) {
          for (const [p, q, lo, hi] of [[a, a + 0.05, 0.14, H], [b - 0.05, b, 0.14, H], [a + 0.05, b - 0.05, 0.14, 0.19], [a + 0.05, b - 0.05, H - 0.05, H]]) box(p, yf, q, face, lo, hi, colour);
          box(a + 0.05, yf + 0.02, b - 0.05, yf + 0.025, 0.19, H - 0.05, C.glass, { alpha: 0.2 });
          pull(n > 1 && i === 0 ? b - 0.03 : a + 0.03, H * 0.35, H * 0.7);
        } else box(i ? b - 0.05 : a, out, i ? b : a + 0.05, out + Math.min(each, 0.55), 0.14, H, colour);
      }
    } else if (type === 'drawers') {
      box(x0, -hd + 0.02, x1, yf - 0.004, 0.02, H, colour);
      for (let i = 0; i < 2; i++) drawer(x0, x1, 0.08 + i * ((H - 0.08) / 2), 0.08 + (i + 1) * ((H - 0.08) / 2));
      box(x0 + 0.02, -hd + 0.04, x1 - 0.02, yf - 0.03, 0, 0.02, BLACKPAINT, { quiet: true });
    } else {
      if (s.feet) for (const x of [x0 + 0.05, x1 - 0.05]) for (const y of [-hd + 0.07, yf - 0.05]) rod([x, y, 0], [x, y, 0.05], 0.022, 0.016, BLACKPAINT, { sides: 8 });
      else box(x0 + 0.02, -hd + 0.04, x1 - 0.02, yf - 0.03, 0, 0.05, BLACKPAINT, { quiet: true });
      cabinet(0.05, H);
      const two = (cut, z0, z1) => { door(x0, cut, z0, z1, 'left'); door(cut, x1, z0, z1, 'right'); inner(x0, cut, z0, z1, true); inner(cut, x1, z0, z1, false); if (open) box(cut - 0.006, -hd + 0.04, cut + 0.006, yf, z0, z1, ENAMEL); };
      if (type === 'top') { const cut = H * (s.cut || 0.7); door(x0, x1, 0.05, cut, 'left'); door(x0, x1, cut, H, 'left'); if (grip === 'groove' && !open) groove(x0 + 0.05, x1 - 0.12, cut + 0.012); inner(x0, x1, 0.05, cut, false); inner(x0, x1, cut, H, true); }
      else if (type === 'bottom') { const cut = H * (s.cut || 0.34); drawer(x0, x1, 0.05, cut); door(x0, x1, cut, H, 'left'); inner(x0, x1, cut, H, false); }
      else if (type === 'french') { const cut = H * 0.36; drawer(x0, x1, 0.05, cut); two(mid, cut, H); }
      else if (type === 'french4') { const low = H * (s.low || 0.24), cut = H * (s.cut || 0.44); drawer(x0, x1, 0.05, low); drawer(x0, x1, low, cut); two(mid, cut, H); }
      else if (type === 'side') two(x0 + (x1 - x0) * 0.42, 0.05, H);
      else if (type === 'twin') { two(mid, 0.05, H - 0.1); for (let i = 0; i < 9; i++) box(x0 + 0.03, yf, x1 - 0.03, yf + 0.012 + (i % 2) * 0.006, H - 0.09 + i * 0.009, H - 0.085 + i * 0.009, metal); }
      else { door(x0, x1, 0.05, H, 'left'); inner(x0, x1, 0.05, H, false); } // a single door: a column, or a small one
      // the hinge covers on top, and the grille across the toe
      for (const x of [x0 + 0.02, x1 - 0.11]) box(x, yf - 0.06, x + 0.09, face - 0.006, H, H + 0.022, DARKSTEEL);
      if (!s.feet) for (let i = 0; i < 3; i++) box(x0 + 0.07, yf - 0.03, x1 - 0.07, yf - 0.026, 0.01 + i * 0.012, 0.015 + i * 0.012, DARKSTEEL, { quiet: true });
      // on the right hand door: a touch screen, or a dark glass panel that lights to show what is inside
      if ((s.screen || s.window) && !open) {
        const a = mid + 0.05, b = x1 - 0.085, z0 = s.window ? H * 0.5 : H * 0.55, z1 = s.window ? H - 0.1 : H * 0.55 + 0.52;
        box(a, face, b, face + 0.005, z0, z1, BLACKPAINT);
        if (s.screen) {
          box(a + 0.015, face + 0.005, b - 0.015, face + 0.007, z0 + 0.03, z1 - 0.02, '#eef3f4');
          box(a + 0.03, face + 0.007, b - 0.03, face + 0.009, z1 - 0.19, z1 - 0.045, '#7fb0c9', { quiet: true });
          for (let i = 0; i < 3; i++) box(a + 0.03 + i * 0.09, face + 0.007, a + 0.095 + i * 0.09, face + 0.009, z0 + 0.06, z0 + 0.13, ['#e6a04c', '#8fae45', '#b8617a'][i], { quiet: true });
          box(a + 0.03, face + 0.007, b - 0.03, face + 0.009, z0 + 0.17, z0 + 0.25, '#cfd8da', { quiet: true });
        } else {
          box(a + 0.015, face + 0.005, b - 0.015, face + 0.007, z0 + 0.02, z1 - 0.02, GLASS);
          const each = (z1 - z0 - 0.06) / 3;
          for (let i = 0; i < 3; i++) {
            const z = z0 + 0.03 + i * each;
            box(a + 0.02, face + 0.007, b - 0.02, face + 0.008, z, z + 0.006, '#6b7880', { quiet: true });
            for (let n = 0, x = a + 0.035; x < b - 0.06; n++, x += 0.062) box(x, face + 0.007, x + 0.04, face + 0.008, z + 0.006, z + 0.006 + each * (0.4 + ((n + i) % 3) * 0.16), ['#5d7f96', '#8a6a4c', '#6f8a5f', '#9a5d55'][(n + i) % 4], { quiet: true });
          }
        }
      }
      if (s.panel && !open) { // a narrow black control panel near the top of the right hand door
        const a = mid + 0.022, y = face + (s.curve ? 0.02 : 0);
        box(a, y, a + 0.042, y + 0.004, H - 0.4, H - 0.13, BLACKPAINT);
        for (let i = 0; i < 6; i++) box(a + 0.012, y + 0.004, a + 0.03, y + 0.006, H - 0.37 + i * 0.038, H - 0.358 + i * 0.038, i === 5 ? '#8fe0c4' : '#e8ecee', { quiet: true });
      }
      if (s.water && !open) { // the dispenser set into the left hand door
        const cx = type === 'side' ? x0 + (x1 - x0) * 0.21 : type === 'french' || type === 'french4' || type === 'twin' ? x0 + (mid - x0) * 0.52 : mid;
        const z = Math.min(H - 0.55, 0.98);
        box(cx - 0.1, face, cx + 0.1, face + 0.004, z, z + 0.36, BLACKPAINT);
        box(cx - 0.085, face + 0.004, cx + 0.085, face + 0.007, z + 0.27, z + 0.34, GLASS);
        for (let i = 0; i < 3; i++) box(cx - 0.04 + i * 0.03, face + 0.007, cx - 0.022 + i * 0.03, face + 0.009, z + 0.295, z + 0.315, '#8fe0c4', { quiet: true });
        for (const x of [cx - 0.035, cx + 0.035]) box(x - 0.012, face + 0.004, x + 0.012, face + 0.03, z + 0.2, z + 0.25, metal);
        box(cx - 0.075, face, cx + 0.075, face + 0.035, z + 0.015, z + 0.03, metal);
      }
    }
    if (!s.surround) return;
    // tall panels each side and a deep cupboard across the top
    const top = toCeiling(el) ? Math.max(H + 0.34, (t.k.tall || 2.4) - t.k.base - 0.07) : Math.max(H + 0.34, el.tall > 0 ? el.tall : 2.3);
    for (const x of [-hw, hw - 0.038]) box(x, -hd, x + 0.038, hd, 0, top, C.wood);
    box(-hw + 0.038, -hd, hw - 0.038, hd - PROUD, H + 0.03, top, C.wood);
    const n = w > 0.75 ? 2 : 1, each = (w - 0.076) / n;
    const cut = el.cab === 'stacked' && top - H > 0.75 ? (H + 0.045 + top - 0.015) / 2 : 0; // two rows where there is height for them
    for (const [lo, hi] of cut ? [[H + 0.045, cut - 0.003], [cut + 0.003, top - 0.015]] : [[H + 0.045, top - 0.015]]) {
      for (let i = 0; i < n; i++) t.front(-hw + 0.041 + i * each, each - 0.006, lo, hi, i ? 'left' : 'right');
    }
    if (el.cab !== 'none') moulding(t, top, -hw, hw, hd);
  }

  /* ---------- pantries ---------- */
  function pantry(t) {
    const { el, s, w, h, hw, hd, box, rod, front, basket, C, line, b3, world, k } = t;
    const type = s.type || 'shaker', H = el.tall > 0 ? el.tall : 2.2, yf = hd - PROUD, open = !!s.open;
    const n = Math.max(1, Math.round(w / 0.5)), each = (w - 0.008) / n, hinge = (i) => (n === 1 ? 'right' : i % 2 ? 'left' : 'right');
    const fronts = (z0, z1, kind) => { for (let i = 0; i < n; i++) front(-hw + 0.007 + i * each, each - 0.006, z0, z1, kind || hinge(i)); };
    /* Doors swung out square to the front. */
    const swung = (z0, z1) => { const reach = Math.min(each, 0.5); box(-hw, yf, -hw + 0.022, yf + reach, z0, z1, C.wood); if (w > 0.55) box(hw - 0.022, yf, hw, yf + reach, z0, z1, C.wood); };
    const sides = (z0, z1) => {
      box(-hw, -hd, -hw + 0.022, yf, z0, z1, C.wood); box(hw - 0.022, -hd, hw, yf, z0, z1, C.wood);
      box(-hw + 0.022, -hd, hw - 0.022, -hd + 0.015, z0, z1, C.wood);
    };
    /* Open shelves from z0 to z1, stocked. */
    const shelves = (z0, z1, seed, gap = 0.36) => {
      const at = D().spread(t.el, z0, z1 - 0.022, Math.max(1, Math.round((z1 - z0) / gap))), rows = at.length - 1;
      for (let i = 0; i <= rows; i++) box(-hw + 0.022, -hd + 0.015, hw - 0.022, yf - 0.01, at[i], at[i] + 0.022, INSIDE);
      for (let i = 0; i < rows; i++) stock(t, -hw + 0.03, hw - 0.03, -hd + 0.03, yf - 0.02, at[i] + 0.022, at[i + 1] - at[i] - 0.06, seed + i * 2);
    };
    /* A framed glass door, plain or reeded, with what is behind it showing. */
    const glazed = (z0, z1, reeded) => {
      for (let i = 0; i < n; i++) {
        const a = -hw + 0.006 + i * each, b = a + each - 0.008, y = hd - PROUD;
        for (const [p, q, lo, hi] of [[a, a + 0.055, z0, z1], [b - 0.055, b, z0, z1], [a + 0.055, b - 0.055, z0, z0 + 0.055], [a + 0.055, b - 0.055, z1 - 0.055, z1]]) box(p, y, q, y + 0.022, lo, hi, C.wood);
        box(a + 0.055, y + 0.006, b - 0.055, y + 0.01, z0 + 0.055, z1 - 0.055, C.glass, { alpha: reeded ? 0.4 : 0.2 });
        if (reeded) for (let x = a + 0.07; x < b - 0.065; x += 0.028) box(x, y + 0.01, x + 0.008, y + 0.016, z0 + 0.055, z1 - 0.055, C.glass, { alpha: 0.55 });
        const x = hinge(i) === 'right' ? b - 0.035 : a + 0.02;
        box(x, y + 0.022, x + 0.014, y + 0.04, z0 + (z1 - z0) * 0.35, z0 + (z1 - z0) * 0.35 + 0.14, C.brass);
      }
    };
    const crown = () => {
      if (el.cab === 'none') return;
      let up = H;
      if (toCeiling(el)) { const reach = (k.tall || 2.4) - k.base - 0.07; if (reach > up) { above(t, -hw, hw, yf, up, reach); up = reach; } }
      moulding(t, up);
    };

    if (type === 'walkin' || type === 'walkinl') {
      // shelving on two or three sides of a little room, with a counter-height run and baskets on the floor
      const deep = Math.min(0.38, h * 0.3, w * 0.28), drawn = [0.45, 0.85, 1.25, 1.62, 1.98].filter((z) => z < H - 0.15);
      const levels = drawn.length > 1 ? D().spread(t.el, 0.45, drawn[drawn.length - 1], drawn.length - 1) : drawn;
      const runs = [{ x0: -hw, x1: hw, y0: -hd, y1: -hd + deep }, { x0: -hw, x1: -hw + deep, y0: -hd + deep, y1: hd }];
      if (type === 'walkin') runs.push({ x0: hw - deep, x1: hw, y0: -hd + deep, y1: hd });
      for (const r of runs) {
        const acrossX = r.x1 - r.x0 > r.y1 - r.y0;
        for (const z of levels) {
          box(r.x0, r.y0, r.x1, r.y1, z, z + 0.028, C.wood);
          if (acrossX) stock(t, r.x0 + 0.02, r.x1 - 0.02, r.y0, r.y1, z + 0.028, 0.25, Math.round(z * 7));
          else for (let y = r.y0 + 0.05, i = 0; y + 0.14 < r.y1; y += 0.17, i++) {
            const cx = (r.x0 + r.x1) / 2, kind = (i + Math.round(z * 5)) % 3;
            if (kind === 0) box(cx - 0.11, y, cx + 0.11, y + 0.14, z + 0.028, z + 0.19, CRATE);
            else { t.round(cx, y + 0.07, 0.06, 0.06, z + 0.028, z + 0.2, kind === 1 ? '#f2eee4' : '#d9c49a'); t.round(cx, y + 0.07, 0.05, 0.05, z + 0.2, z + 0.23, C.darkwood); }
          }
        }
        for (const x of acrossX ? [r.x0, r.x1 - 0.025, (r.x0 + r.x1) / 2] : [r.x0 < 0 ? r.x0 : r.x1 - 0.025]) box(x, acrossX ? r.y0 : r.y1 - 0.025, x + 0.025, acrossX ? r.y0 + 0.025 : r.y1, 0, H, C.wood);
      }
      for (let x = -hw + 0.04; x + 0.3 < hw - 0.02; x += 0.36) { box(x, -hd + 0.04, x + 0.3, -hd + deep - 0.02, 0.02, 0.28, CRATE); box(x + 0.1, -hd + deep - 0.02, x + 0.2, -hd + deep - 0.016, 0.2, 0.23, C.darkwood); }
      return;
    }

    box(-hw + 0.02, -hd + 0.02, hw - 0.02, yf - 0.06, 0, TOE, C.wood, { quiet: true });
    if (type === 'open') {
      sides(TOE, H); box(-hw + 0.022, -hd, hw - 0.022, yf, H - 0.025, H, C.wood);
      shelves(TOE, H - 0.025, 1);
    } else if (type === 'shaker') {
      const cut = Math.min(1.45, H * 0.66);
      if (open) { sides(TOE, H); box(-hw, -hd, hw, yf, H - 0.025, H, C.wood); shelves(TOE, H - 0.025, 3); swung(TOE, cut); swung(cut + 0.01, H); }
      else { box(-hw, -hd, hw, yf, TOE, H, C.wood); fronts(TOE + 0.012, cut - 0.004); fronts(cut + 0.004, H - 0.012); }
    } else if (type === 'glass' || type === 'reeded') {
      const cut = 0.86;
      box(-hw, -hd, hw, yf, TOE, cut, C.wood); fronts(TOE + 0.012, cut - 0.008);
      sides(cut, H); box(-hw + 0.022, -hd, hw - 0.022, yf, H - 0.025, H, C.wood);
      shelves(cut, H - 0.025, 2);
      if (open) swung(cut, H); else glazed(cut + 0.004, H - 0.008, type === 'reeded');
    } else if (type === 'pullout') {
      sides(TOE, H); box(-hw, -hd, hw, yf, H - 0.025, H, C.wood);
      if (open) {
        swung(TOE, H);
        [0.14, 0.52, 0.9, 1.28].forEach((z, i) => basket(-hw + 0.045, hw - 0.045, z, 0.34 - i * 0.05));
        shelves(1.62, H - 0.025, 4);
      } else { shelves(TOE, H - 0.025, 4); fronts(TOE + 0.012, H - 0.012); }
    } else if (type === 'drawers') {
      const cut = 1.05;
      box(-hw, -hd, hw, yf, TOE, cut, C.wood);
      const rows = [0.3, 0.28, 0.22, 0.2], tall = cut - TOE - 0.02;
      let z = TOE + 0.012;
      for (const part of rows) { fronts(z + 0.003, z + tall * part - 0.003, 'drawer'); z += tall * part; }
      if (open) { sides(cut, H); box(-hw, -hd, hw, yf, H - 0.025, H, C.wood); shelves(cut, H - 0.025, 0); swung(cut, H); }
      else { box(-hw, -hd, hw, yf, cut, H, C.wood); fronts(cut + 0.008, H - 0.012); }
    } else if (type === 'coffee' || type === 'appliance') {
      // drawers below, a worktop in an open niche with the machines on it, and cupboards above
      const low = TOP, high = 1.55, wide = w - 0.05;
      box(-hw, -hd, hw, yf, TOE, low - 0.04, C.wood);
      fronts(TOE + 0.012, 0.48, 'drawer'); fronts(0.486, low - 0.05, 'drawer');
      sides(low - 0.04, high);
      box(-hw, -hd, hw, hd, low - 0.04, low, C.marble);
      box(-hw + 0.022, -hd + 0.015, hw - 0.022, -hd + 0.02, low, high, C.tile || C.marble);
      const make = Appliances.make, place = (model, cx) => Appliances.stand(b3, model, world, cx, yf - 0.02, 1, low);
      if (type === 'coffee') {
        place(make('coffee', Math.min(0.4, wide * 0.55), 0.42, 0.34, 'steel'), -wide * 0.18);
        for (let i = 0; i < 4; i++) t.round(wide * 0.16 + (i % 2) * 0.09, -0.02 + (i > 1 ? 0.1 : 0), 0.035, 0.035, low, low + 0.085, '#f4f1ea');
        box(wide * 0.08, -hd + 0.05, wide * 0.42, -hd + 0.24, low + 0.34, low + 0.362, C.wood);
        stock(t, wide * 0.09, wide * 0.41, -hd + 0.05, -hd + 0.24, low + 0.362, 0.18, 2);
      } else {
        const mw = Math.min(0.5, wide * 0.55);
        place(make('counter', mw, 0.3, 0.36, 'steel'), -wide / 2 + mw / 2 + 0.02);
        const x = wide / 2 - 0.12;
        box(x - 0.09, -0.08, x + 0.09, 0.1, low, low + 0.19, STEEL); box(x - 0.06, -0.05, x + 0.06, 0.07, low + 0.19, low + 0.2, BLACKPAINT); // the toaster
      }
      box(-hw, -hd, hw, yf, high, H, C.wood);
      fronts(high + 0.008, H - 0.012);
      if (open) swung(low, high); // the niche's own doors, folded back
    } else if (type === 'barn') {
      sides(TOE, H); box(-hw + 0.022, -hd, hw - 0.022, yf, H - 0.025, H, C.wood);
      shelves(TOE, H - 0.025, 5);
      const cover = open ? [-hw - w * 0.06, -hw + w * 0.46] : [-w * 0.27, w * 0.27]; // slid aside, or across the middle
      for (let x = cover[0]; x < cover[1] - 0.02; x += 0.09) box(x, hd + 0.004, Math.min(cover[1], x + 0.086), hd + 0.028, 0.03, H - 0.05, C.wood);
      for (const z of [0.2, H - 0.3]) box(cover[0], hd + 0.028, cover[1], hd + 0.04, z, z + 0.1, C.wood);
      rod([-hw - 0.05, hd + 0.05, H + 0.02], [hw + 0.05, hd + 0.05, H + 0.02], 0.012, 0.012, BLACKPAINT, { sides: 6 });
      for (const x of [cover[0] + 0.08, cover[1] - 0.08]) { box(x - 0.012, hd + 0.028, x + 0.012, hd + 0.046, H - 0.12, H + 0.02, BLACKPAINT); rod([x, hd + 0.03, H + 0.045], [x, hd + 0.062, H + 0.045], 0.032, 0.032, BLACKPAINT, { sides: 10 }); }
      box(cover[1] - 0.05, hd + 0.04, cover[1] - 0.028, hd + 0.062, 0.95, 1.25, BLACKPAINT);
    }
    crown();
  }

  /* ---------- open shelves on the wall ---------- */
  const SHELFWOOD = { oak: '#c6a57c', light: '#d9bd93', walnut: '#7a5a43', white: '#f1eee7', black: '#34322f' };
  /* Everyday things set out along a shelf, a different group for each `seed`, none taller than `room`. */
  const dressed = (t, x0, x1, y, deep, z, room, seed) => {
    const { box, round, C } = t, cy = y + deep * 0.5;
    for (let x = x0 + 0.03, i = seed; ; i++) {
      const kind = ((i * 3 + seed) % 6 + 6) % 6, wide = [0.17, 0.1, 0.15, 0.13, 0.19, 0.09][kind];
      if (x + wide > x1 - 0.02) return;
      const mid = x + wide / 2, up = (v) => Math.min(v, room);
      if (kind === 0) for (let n = 0; n < 5; n++) round(mid, cy, 0.08 - (n % 2) * 0.004, 0.08 - (n % 2) * 0.004, z + n * 0.014, z + n * 0.014 + 0.01, '#f4f2ec'); // plates
      else if (kind === 1) { round(mid, cy, 0.045, 0.045, z, z + up(0.17), C.glass, { alpha: 0.45 }); round(mid, cy, 0.04, 0.04, z + 0.002, z + up(0.11), '#c9a66b'); round(mid, cy, 0.048, 0.048, z + up(0.17), z + up(0.19), C.wood); } // a jar
      else if (kind === 2) for (let n = 0; n < 3; n++) round(mid, cy, 0.045 + n * 0.012, 0.045 + n * 0.012, z + n * 0.028, z + n * 0.028 + 0.026, n % 2 ? '#d8cebd' : '#f4f2ec'); // bowls
      else if (kind === 3) { round(mid, cy, 0.045, 0.045, z, z + up(0.09), '#e8e2d6'); for (const [dx, dy, r, lo] of [[0, 0, 0.05, 0.09], [-0.035, 0.01, 0.035, 0.12], [0.038, -0.01, 0.038, 0.11], [0.005, 0.008, 0.03, 0.16]]) round(mid + dx, cy + dy, r, r, z + up(lo), z + up(lo + 0.05), C.leaf); } // a plant
      else if (kind === 4) { const h = up(0.22); box(x + 0.02, y + 0.012, x + wide - 0.02, y + 0.03, z, z + h * 0.82, '#a9794c'); box(mid - 0.018, y + 0.012, mid + 0.018, y + 0.03, z + h * 0.82, z + h, '#a9794c'); } // a board leaning
      else for (const dx of [-0.022, 0.022]) round(mid + dx, cy + dx, 0.02, 0.02, z, z + up(0.11), C.glass, { alpha: 0.4 }); // glasses
      x += wide + 0.035;
    }
  };
  function shelves(t) {
    const { el, s, w, h, hw, hd, box, rod } = t;
    const n = Math.max(1, Math.min(6, s.count || 3)), total = el.tall > 0 ? el.tall : 0.76, z0 = el.lift > 0 ? 0 : 1.4;
    const thick = s.bracket === 'hidden' || !s.bracket ? 0.05 : 0.032, gap = n > 1 ? (total - thick) / (n - 1) : 0;
    const wood = own(el, SHELFWOOD[s.wood] || SHELFWOOD.oak), IRONWORK = '#2b2b2c', GOLD = '#b28a4a';
    const levels = n > 1 ? D().spread(el, z0, z0 + total - thick, n - 1, true) : [z0];
    for (let i = 0; i < n; i++) {
      const z = levels[i], top = z + thick;
      box(-hw, -hd, hw, hd, z, top, wood);
      const at = [-hw + Math.min(0.08, w * 0.15), hw - Math.min(0.08, w * 0.15) - 0.022];
      if (s.bracket === 'corbel') for (const x of at) { box(x, -hd, x + 0.035, -hd + h * 0.75, z - 0.035, z, wood); box(x, -hd, x + 0.035, -hd + h * 0.45, z - 0.075, z - 0.035, wood); box(x, -hd, x + 0.035, -hd + h * 0.2, z - 0.13, z - 0.075, wood); }
      else if (s.bracket === 'brass' || s.bracket === 'iron') for (const x of at) {
        const c = s.bracket === 'brass' ? GOLD : IRONWORK;
        box(x, -hd, x + 0.022, -hd + 0.012, z - 0.14, z, c); box(x, -hd, x + 0.022, -hd + h * 0.8, z - 0.012, z, c);
        rod([x + 0.011, -hd + 0.012, z - 0.13], [x + 0.011, -hd + h * 0.72, z - 0.012], 0.006, 0.006, c, { sides: 6 });
      } else if (s.bracket === 'rail') { // brass posts and a rail that keeps things from sliding off
        for (const x of [-hw + 0.012, hw - 0.012]) for (const y of [-hd + 0.012, hd - 0.012]) rod([x, y, top], [x, y, top + 0.055], 0.006, 0.006, GOLD, { sides: 6 });
        rod([-hw + 0.012, hd - 0.012, top + 0.055], [hw - 0.012, hd - 0.012, top + 0.055], 0.006, 0.006, GOLD, { sides: 6 });
        for (const x of [-hw + 0.012, hw - 0.012]) rod([x, -hd + 0.012, top + 0.055], [x, hd - 0.012, top + 0.055], 0.006, 0.006, GOLD, { sides: 6 });
      }
      // what stands on a shelf you have chosen things for is drawn below, once all the boards are placed
      if (!el.items && el.styled !== false) dressed(t, -hw, hw, -hd, h, top, (i < n - 1 ? levels[i + 1] - z - thick : 0.34) - 0.03, i * 2 + Math.round(w * 7) + (s.seed || 0));
    }
    if (el.items) items().dress(t, el.items, boardsOf(levels, thick, w, s.bracket), -hd, hd);
  }
  const items = () => (typeof module !== 'undefined' && module.exports ? require('./shelfitems.js') : root.ShelfItems);
  /* Each board's top, how much of it things can stand on, and the clear height above; the top one is open. */
  const boardsOf = (levels, thick, w, bracket) => levels.map((z, i) => ({ z: z + thick, width: w - (bracket === 'rail' ? 0.06 : 0.02), room: i < levels.length - 1 ? levels[i + 1] - z - thick - 0.01 : 0.5 }));
  /* What has no room on a shelf piece, so the panel can say so. */
  function shelfSpace(el) {
    const s = unitOf(el), n = Math.max(1, Math.min(6, s.count || 3)), total = el.tall > 0 ? el.tall : 0.76, z0 = el.lift > 0 ? 0 : 1.4;
    const thick = s.bracket === 'hidden' || !s.bracket ? 0.05 : 0.032;
    const levels = n > 1 ? D().spread(el, z0, z0 + total - thick, n - 1, true) : [z0];
    return items().arrange(el.items || [], boardsOf(levels, thick, el.w, s.bracket), el.h);
  }

  const draws = { tapset: tapset('chrome', 'pulldown'), kitchentap: tapset('brass', 'goose'), blacktap: tapset('black', 'goose'), kshelf: shelves, kdishtop: dishtop, kfridge: fridge, kpantry: pantry, kbase: base, basecab: (t) => base({ ...t, s: { type: 'doors' } }), drawerbase: (t) => base({ ...t, s: { type: 'drawers' } }),
    dishwasher: (t) => base({ ...t, s: { type: 'dishwasher', open: t.s.open } }), ksink: sink, sinkbase: (t) => sink({ ...t, s: { type: 'farm' } }),
    doublesink: (t) => sink({ ...t, s: { type: 'double', faucet: 'spring', tap: 'black' } }), drainsink: (t) => sink({ ...t, s: { type: 'drainer', tap: 'chrome' } }),
    kcorner: corner, cornercab: corner, krange: range, range, stove: range, kcooktop: cooktop, cooktop, hobbase,
    ktower: tower, walloven: tower, khood: hood, hood };
  const DRAW = {};
  for (const [style, draw] of Object.entries(draws)) DRAW[style] = (kit) => draw(tools(kit));

  /* ---------- on the plan ---------- */
  /* Plan drawings for the new pieces. `k` is the pen from fittings.js: the box is (k.x, k.y, k.w, k.h). */
  function plan(k, style, el, pen) {
    const s = unitOf(el), { x, y, w, h } = k, { line, dot } = pen;
    if (style === 'kbase') {
      k.rect(x, y, w, h);
      line(k, x, y + h - 0.04, x + w, y + h - 0.04);
      if (s.type === 'dishwasher') k.mark('DW', k.s * 0.3);
      if (s.type === 'wine') for (let i = 1; i < 4; i++) dot(k, x + (w * i) / 4, 0, 0.04);
      if (s.type === 'pullout') k.rect(x + 0.05, y + h - 0.04, w - 0.1, 0.28);
      if (s.type === 'spice' || s.type === 'bins') { k.rect(x + 0.03, y + h - 0.04, w - 0.06, 0.36); if (s.type === 'bins') { dot(k, 0, y + h + 0.06, Math.min(0.09, w / 4)); dot(k, 0, y + h + 0.22, Math.min(0.07, w / 5)); } }
    } else if (style === 'ksink') {
      k.rect(x, y, w, h);
      const apron = s.type === 'farm' || s.type === 'farmdouble';
      const bw = s.type === 'bar' ? Math.min(0.4, w - 0.1) : s.type === 'drainer' ? w * 0.5 : Math.min(w - 0.09, 0.8);
      const x0 = s.type === 'drainer' ? x + 0.06 : -bw / 2, d = apron ? h - 0.1 : h - 0.17;
      if (s.type === 'double' || s.type === 'farmdouble') { k.rect(x0, y + 0.11, bw / 2 - 0.01, d, 0.05); k.rect(0.01, y + 0.11, bw / 2 - 0.01, d, 0.05); }
      else k.rect(x0, y + 0.11, bw, s.type === 'bar' ? Math.min(0.38, d) : d, s.type === 'bar' ? 0.18 : 0.05);
      if (s.type === 'drainer') for (let gx = x0 + bw + 0.07; gx < x + w - 0.06; gx += 0.07) line(k, gx, y + 0.14, gx, y + h - 0.09);
      dot(k, x0 + bw / 2, y + 0.06, 0.022); line(k, x0 + bw / 2, y + 0.06, x0 + bw / 2, y + 0.2);
    } else if (style === 'kcorner') {
      const type = s.type || 'susan';
      if (type === 'blind' || type === 'lemans') {
        k.rect(x, y, w, h); line(k, x + w * 0.45, y, x + w * 0.45, y + h);
        if (type === 'lemans') k.oval(x + w * 0.62, y + h * 0.5, w * 0.14, h * 0.3); else { k.rect(x + w * 0.5, y + h * 0.2, w * 0.2, h * 0.6); k.rect(x + w * 0.74, y + h * 0.2, w * 0.2, h * 0.6); }
        return;
      }
      const arm = Math.min(s.wall ? 0.34 : 0.6, w - 0.1), deep = Math.min(s.wall ? 0.34 : 0.6, h - 0.1);
      if (type === 'diagonal' || type === 'diagdrawers') k.shape([x, y], [x + w, y], [x + w, y + deep], [x + arm, y + h], [x, y + h]);
      else k.shape([x, y], [x + w, y], [x + w, y + deep], [x + arm, y + deep], [x + arm, y + h], [x, y + h]);
      if (type === 'diagdrawers') line(k, x + w - 0.07, y + deep - 0.07, x + arm - 0.07, y + h - 0.07);
      else dot(k, x + w * 0.42, y + h * 0.42, Math.min(w, h) * 0.3);
      dot(k, x + w * 0.42, y + h * 0.42, 0.03);
    } else if (style === 'krange' || style === 'kcooktop') {
      k.rect(x, y, w, h, 0.02);
      const hob = s.hob || 'induction', n = w > 1.05 ? 4 : w > 0.82 ? 3 : 2;
      for (let i = 0; i < n; i++) for (const q of [0.28, 0.66]) {
        const cx = x + (w * (i + 0.5)) / n, cy = y + h * q, r = Math.min((w / n) * 0.36, h * 0.15);
        dot(k, cx, cy, r);
        if (hob === 'gas') { line(k, cx - r * 1.3, cy, cx + r * 1.3, cy); line(k, cx, cy - r * 1.3, cx, cy + r * 1.3); } else dot(k, cx, cy, r * 0.55);
      }
      if (style === 'krange') { line(k, x, y + h * 0.87, x + w, y + h * 0.87); for (let i = 0; i < 4; i++) dot(k, x + (w * (i + 1)) / 5, y + h * 0.935, 0.018); }
    } else if (style === 'ktower') {
      k.rect(x, y, w, h); k.rect(x + 0.06, y + h * 0.18, w - 0.12, h * 0.68); line(k, x + 0.12, y + h - 0.05, x + w - 0.12, y + h - 0.05);
      k.mark(s.type === 'double' ? '2 OV' : s.type === 'combo' ? 'OV+MW' : 'OV', k.s * 0.22);
    } else if (style === 'kshelf') {
      k.rect(x, y, w, h); line(k, x, y + h * 0.3, x + w, y + h * 0.3);
    } else if (style === 'kdishtop') {
      k.rect(x, y, w, h, 0.03); line(k, x, y + h - 0.05, x + w, y + h - 0.05); k.mark('DW', k.s * 0.3);
    } else if (style === 'kfridge') {
      k.rect(x, y, w, h, 0.02);
      line(k, x, y + h - 0.07, x + w, y + h - 0.07);
      if (['french', 'french4', 'side', 'twin'].includes(s.type || 'french')) line(k, s.type === 'side' ? x + w * 0.42 : 0, y + h - 0.07, s.type === 'side' ? x + w * 0.42 : 0, y + h);
      if (s.surround) for (const sx of [x + 0.038, x + w - 0.038]) line(k, sx, y, sx, y + h);
      k.mark('REF', k.s * 0.22);
    } else if (style === 'kpantry') {
      k.rect(x, y, w, h);
      if (s.type === 'walkin' || s.type === 'walkinl') {
        const deep = Math.min(0.38, h * 0.3, w * 0.28);
        line(k, x, y + deep, x + w, y + deep); line(k, x + deep, y + deep, x + deep, y + h);
        if (s.type === 'walkin') line(k, x + w - deep, y + deep, x + w - deep, y + h);
      } else { line(k, x, y, x + w, y + h - 0.04); line(k, x + w, y, x, y + h - 0.04); line(k, x, y + h - 0.04, x + w, y + h - 0.04); }
    } else if (style === 'khood') {
      k.ctx.setLineDash([k.line * 5, k.line * 4]);
      k.rect(x, y, w, h); line(k, x, y, -w * 0.16, y + h * 0.5); line(k, x + w, y, w * 0.16, y + h * 0.5); line(k, -w * 0.16, y + h * 0.5, w * 0.16, y + h * 0.5);
      k.ctx.setLineDash([]);
    }
  }

  const Kitchen = { shelfSpace, standard, insert, tools, DRAW, plan, PLANS: ['kbase', 'ksink', 'kcorner', 'krange', 'kcooktop', 'ktower', 'khood', 'kfridge', 'kpantry', 'kdishtop', 'kshelf'], run, nook, joins, runOf, TOP_KEYS, topped, inRun, isCorner, seams, flush };
  if (typeof module !== 'undefined' && module.exports) module.exports = Kitchen;
  else root.Kitchen = Kitchen;
})(typeof window !== 'undefined' ? window : globalThis);
