/* Pools, garden buildings, gym equipment, vehicles, games and small wall fittings, shaped to match their plan drawings.
   Same kit and axes as redrawn.js: x across the width, y from the back (-hd) to the front (+hd), heights in metres. */
(function (root) {
  'use strict';

  const WATER = '#9fd0d8', DEEP = '#86bdc9', COPE = '#d8d0c0', OAK = '#c6a57c', DARKOAK = '#8a6a4c', ROOF = '#8d5f45',
    IRON = '#34322f', STEEL = '#b9bcbe', TYRE = '#2b2a29', PAINT = '#9fb1bd', GLASS = '#8fa6b4', CANVAS = '#e7dcc6', PAD = '#3d3b39';
  const COPING = 0.2;
  const KIDNEY = [[-0.36, -0.52], [0, -0.28], [0.34, -0.52], [0.54, -0.2], [0.52, 0.34], [0.24, 0.54], [-0.28, 0.54], [-0.54, 0.3], [-0.54, -0.26]];
  const FREEFORM = [[-0.2, -0.54], [0.16, -0.4], [0.46, -0.48], [0.56, -0.05], [0.3, 0.2], [0.42, 0.52], [-0.02, 0.5], [-0.3, 0.36], [-0.56, 0.4], [-0.5, -0.08], [-0.5, -0.46]];
  const chosen = (el, usual) => (/^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : usual);

  /* ---------- outlines, as [x, y] points ---------- */
  const oval = (cx, cy, rx, ry, n = 28) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  const rounded = (w, d, r) => {
    const q = Math.max(0.01, Math.min(r, w / 2 - 0.01, d / 2 - 0.01)), out = [];
    [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, n]) => {
      for (let i = 0; i <= 4; i++) { const a = (n + i / 4) * (Math.PI / 2); out.push([sx * (w / 2 - q) + Math.cos(a) * q, sy * (d / 2 - q) + Math.sin(a) * q]); }
    });
    return out;
  };
  /* The same smooth shape the plan draws through fractions of the box. */
  const curved = (fractions, w, d, inset) => {
    const p = fractions.map(([x, y]) => [x * (w - 2 * inset), y * (d - 2 * inset)]), out = [];
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let from = mid(p[p.length - 1], p[0]);
    p.forEach((q, i) => {
      const to = mid(q, p[(i + 1) % p.length]);
      for (let s = 1; s <= 5; s++) { const t = s / 5; out.push([0, 1].map((j) => (1 - t) * (1 - t) * from[j] + 2 * (1 - t) * t * q[j] + t * t * to[j])); }
      from = to;
    });
    return out;
  };
  const roman = (w, d, inset) => {
    const hh = d / 2 - inset, hw = w / 2 - inset, r = hh * 0.62, out = [[-hw + r, -hh], [hw - r, -hh]];
    for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 10; out.push([hw - r + Math.cos(a) * r, Math.sin(a) * r]); }
    out.push([hw - r, hh], [-hw + r, hh]);
    for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + (Math.PI * i) / 10; out.push([-hw + r + Math.cos(a) * r, Math.sin(a) * r]); }
    return out;
  };

  function tools(kit) {
    const { k, el, w, h, hw, hd, b3, world, normal, rod } = kit;
    const prism = (pts, z0, z1, c, o) => b3.prism(pts.map(([x, y]) => k.at(x, y)), k.base + z0, k.base + z1, c, o);
    const box = (x0, x1, y0, y1, z0, z1, c, o) => prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, c, o);
    const face = (pts, n, c, o) => {
      const to = normal(...n), v = pts.map((p) => ({ p: world(...p), n: to }));
      b3.loft([[v[0], v[1]], [v[3], v[2]]], c, { caps: false, ...o });
    };
    const line = (a, b) => b3.stroke(world(...a), world(...b));
    const edges = (pts) => pts.forEach((p, i) => line(p, pts[(i + 1) % pts.length]));
    /* A side view, as [y, z] points going round a convex shape, given width from x0 to x1. */
    const slab = (side, x0, x1, c, o) => {
      const mid = side.reduce((m, [y, z]) => [m[0] + y / side.length, m[1] + z / side.length], [0, 0]);
      side.forEach(([y, z], i) => {
        const [y2, z2] = side[(i + 1) % side.length], l = Math.hypot(y2 - y, z2 - z) || 1;
        let n = [0, (z2 - z) / l, -(y2 - y) / l];
        if (n[1] * ((y + y2) / 2 - mid[0]) + n[2] * ((z + z2) / 2 - mid[1]) < 0) n = [0, -n[1], -n[2]];
        face([[x0, y, z], [x1, y, z], [x1, y2, z2], [x0, y2, z2]], n, c, o);
        line([x0, y, z], [x1, y, z]); line([x0, y2, z2], [x0, y, z]); line([x1, y2, z2], [x1, y, z]);
      });
      for (const [x, s] of [[x0, -1], [x1, 1]]) for (let i = 1; i + 1 < side.length; i += 1) {
        const tri = [side[0], side[i], side[i + 1], side[i + 1]];
        face(tri.map(([y, z]) => [x, y, z]), [s, 0, 0], c, o);
      }
    };
    const post = (x, y, z0, z1, r, c, sides = 8) => rod([x, y, z0], [x, y, z1], r, r, c, { sides });
    const bar = (a, b, r, c, sides = 8) => rod(a, b, r, r, c, { sides });
    /* A wheel on an axle running across the width. */
    const wheel = (x, y, r, wide, hub = STEEL) => {
      bar([x - wide / 2, y, r], [x + wide / 2, y, r], r, TYRE, 18);
      bar([x - wide / 2 - 0.006, y, r], [x + wide / 2 + 0.006, y, r], r * 0.55, hub, 14);
    };
    return { k, el, w, h, hw, hd, b3, rod, prism, box, face, line, edges, slab, post, bar, wheel };
  }

  /* ---------- retaining walls ---------- */
  const BLOCK = '#a89c8c', RETAIN = 0.9; // drawn at this height, then stretched to the height set
  function courses(t, x0, x1, y0, y1, colour) {
    const high = 0.15, count = Math.round(RETAIN / high) - 1, along = x1 - x0 >= y1 - y0, long = along ? x1 - x0 : y1 - y0;
    for (let i = 0; i < count; i++) {
      // each course in blocks, with the joints staggered
      for (let from = i % 2 ? -0.2 : 0; from < long - 0.01; from += 0.4) {
        const a = Math.max(0, from), b = Math.min(long, from + 0.392);
        if (b - a < 0.03) continue;
        if (along) t.box(x0 + a, x0 + b, y0 + 0.006, y1 - 0.006, i * high, (i + 1) * high - 0.006, colour, { mat: 'plain' });
        else t.box(x0 + 0.006, x1 - 0.006, y0 + a, y0 + b, i * high, (i + 1) * high - 0.006, colour, { mat: 'plain' });
      }
    }
    t.box(x0, x1, y0, y1, count * high, RETAIN, '#c3bcae', { mat: 'plain' });
  }

  /* ---------- pools ---------- */
  const basin = (t, outer, inner) => {
    t.prism(outer, 0, 0.07, COPE, { mat: 'plain' });
    t.prism(inner, 0.07, 0.075, chosen(t.el, WATER), { mat: 'plain' });
  };
  const steps = (t, x, y0, y1) => { for (let i = 0; i < 3; i++) t.box(x + i * 0.25, x + (i + 1) * 0.25, y0, y1, 0.075, 0.078 + (2 - i) * 0.001, i % 2 ? '#aedae0' : '#bde2e6', { bare: false }); };
  const rect = (t, r) => [rounded(t.w, t.h, r + COPING * 0.5), rounded(t.w - 2 * COPING, t.h - 2 * COPING, r)];
  const shaped = (fractions) => (kit) => { const t = tools(kit); basin(t, curved(fractions, t.w, t.h, 0), curved(fractions, t.w, t.h, COPING)); };

  const DRAW = {
    swimpool: (kit) => { const t = tools(kit); basin(t, ...rect(t, 0.05)); steps(t, -t.hw + COPING, -t.hd + COPING, t.hd - COPING); },
    lappool: (kit) => {
      const t = tools(kit);
      basin(t, ...rect(t, 0.05));
      const n = Math.max(1, Math.round(t.h / 1.25));
      for (let i = 0; i < n; i++) { const y = -t.hd + (t.h * (i + 0.5)) / n; t.box(-t.hw + 0.9, t.hw - 0.9, y - 0.08, y + 0.08, 0.075, 0.077, DEEP, { bare: true }); }
    },
    plungepool: (kit) => { const t = tools(kit); basin(t, ...rect(t, 0.12)); t.box(-t.hw + COPING, t.hw - COPING, -t.hd + COPING, -t.hd + COPING + 0.5, 0.075, 0.078, '#b7dfe4'); },
    kidneypool: shaped(KIDNEY),
    freepool: shaped(FREEFORM),
    ovalpool: (kit) => { const t = tools(kit); basin(t, oval(0, 0, t.hw, t.hd), oval(0, 0, t.hw - COPING, t.hd - COPING)); },
    roundpool: (kit) => { const t = tools(kit); basin(t, oval(0, 0, t.hw, t.hd), oval(0, 0, t.hw - COPING, t.hd - COPING)); },
    romanpool: (kit) => { const t = tools(kit); basin(t, roman(t.w, t.h, 0), roman(t.w, t.h, COPING)); },
    lpool: (kit) => {
      const t = tools(kit), { hw, hd } = t, c = COPING, cx = t.w * 0.1, cy = t.h * 0.05;
      basin(t, [[-hw, -hd], [hw, -hd], [hw, hd], [cx, hd], [cx, cy], [-hw, cy]],
        [[-hw + c, -hd + c], [hw - c, -hd + c], [hw - c, hd - c], [cx + c, hd - c], [cx + c, cy - c], [-hw + c, cy - c]]);
      steps(t, -hw + c, -hd + c, cy - c);
    },
    spapool: (kit) => {
      const t = tools(kit), r = Math.min(1.1, Math.min(t.w, t.h) * 0.32);
      basin(t, ...rect(t, 0.05));
      steps(t, -t.hw + COPING, -t.hd + COPING, t.hd - COPING);
      const x = t.hw - r * 0.7, y = t.hd - r * 0.7;
      t.prism(oval(x, y, r, r), 0, 0.3, COPE, { mat: 'plain' });
      t.prism(oval(x, y, r - COPING, r - COPING), 0.3, 0.305, '#b7e0e2', { mat: 'plain' });
    },
    // a wall of blocks in courses, with a cap: as long and as high as it is set
    retainwall: (kit) => { const t = tools(kit); courses(t, -t.hw, t.hw, -t.hd, t.hd, chosen(t.el, BLOCK)); },
    // soil held up: a wall along the front, returned down both ends, with grass on top
    retainbed: (kit) => {
      const t = tools(kit), c = chosen(t.el, BLOCK), wide = Math.min(0.25, t.h / 3, t.w / 6);
      courses(t, -t.hw, t.hw, t.hd - wide, t.hd, c);
      courses(t, -t.hw, -t.hw + wide, -t.hd, t.hd - wide, c);
      courses(t, t.hw - wide, t.hw, -t.hd, t.hd - wide, c);
      t.box(-t.hw + wide, t.hw - wide, -t.hd, t.hd - wide, 0, RETAIN - 0.05, '#8ea965', { mat: 'plain' });
    },
    pond: (kit) => {
      const t = tools(kit), rim = (i) => 1 + 0.05 * Math.sin(i * 2.3);
      const edge = oval(0, 0, t.hw * 0.9, t.hd * 0.9, 22).map(([x, y], i) => [x * rim(i), y * rim(i)]);
      t.prism(edge, 0, 0.03, WATER, { mat: 'plain' });
      edge.forEach(([x, y], i) => t.prism(oval(x, y, 0.11 + 0.04 * (i % 3) * 0.5, 0.09, 7), 0, 0.07 + 0.02 * (i % 2), i % 2 ? '#b5ab99' : '#9d9484', { mat: 'plain' }));
      for (const [px, py] of [[-0.3, -0.1], [0.24, 0.16], [0.05, -0.3]]) t.prism(oval(px * t.w * 0.8, py * t.h * 0.8, 0.12, 0.11, 10), 0.03, 0.04, '#5f8a4a', { mat: 'plain' });
    },
    hottub: (kit) => {
      const t = tools(kit);
      t.prism(rounded(t.w, t.h, 0.25), 0, 0.82, chosen(t.el, DARKOAK), { mat: 'grain' });
      t.prism(rounded(t.w, t.h, 0.25), 0.82, 0.9, '#e8e6e1', { mat: 'plain' });
      t.prism(rounded(t.w - 0.3, t.h - 0.3, 0.35), 0.9, 0.905, WATER, { mat: 'plain' });
    },

    /* ---------- garden ---------- */
    gazebo: (kit) => {
      const t = tools(kit), { k, hw, hd } = t, up = k.base > 0 ? 0 : 2.4, foot = -k.base;
      const ring = (m) => Array.from({ length: 8 }, (_, i) => [Math.cos((Math.PI * 2 * (i + 0.5)) / 8) * hw * m, Math.sin((Math.PI * 2 * (i + 0.5)) / 8) * hd * m]);
      t.prism(ring(0.96), foot, foot + 0.14, OAK, { mat: 'grain' });
      for (const [x, y] of ring(0.9)) t.post(x, y, foot + 0.14, up, 0.055, OAK);
      const eave = ring(1), tip = [0, 0, up + 0.9];
      eave.forEach((p, i) => {
        const q = eave[(i + 1) % 8], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, l = Math.hypot(mx, my) || 1;
        t.face([[p[0], p[1], up], [q[0], q[1], up], tip, tip], [mx / l * 0.6, my / l * 0.6, 0.8], chosen(t.el, ROOF), { mat: 'plain' });
        t.line([p[0], p[1], up], [q[0], q[1], up]); t.line([p[0], p[1], up], tip);
      });
      t.post(0, 0, up + 0.86, up + 1.05, 0.03, IRON);
    },
    playhouse: (kit) => cottage(tools(kit), 1.1, 1.65, '#e9dcc2', true),
    doghouse: (kit) => cottage(tools(kit), 0.55, 0.85, OAK, false),
    greenhouse: (kit) => {
      const t = tools(kit), { hw, hd } = t, eave = 1.8, ridge = 2.4, glass = { alpha: 0.22, mat: 'plain' }, frame = chosen(t.el, '#4a5147');
      t.box(-hw, hw, -hd, hd, 0, 0.12, COPE);
      for (const y of [-hd + 0.03, hd - 0.03]) {
        t.face([[-hw, y, 0.12], [hw, y, 0.12], [hw, y, eave], [-hw, y, eave]], [0, Math.sign(y), 0], GLASS, glass);
        t.face([[-hw, y, eave], [hw, y, eave], [0, y, ridge], [0, y, ridge]], [0, Math.sign(y), 0], GLASS, glass);
        t.bar([-hw, y, eave], [0, y, ridge], 0.022, frame); t.bar([0, y, ridge], [hw, y, eave], 0.022, frame);
      }
      for (const x of [-hw + 0.03, hw - 0.03]) {
        t.face([[x, -hd, 0.12], [x, hd, 0.12], [x, hd, eave], [x, -hd, eave]], [Math.sign(x), 0, 0], GLASS, glass);
        t.face([[x, -hd, eave], [x, hd, eave], [0, hd, ridge], [0, -hd, ridge]], [Math.sign(x) * 0.5, 0, 0.86], GLASS, glass);
        for (let i = 0, n = Math.max(2, Math.round(t.h / 0.6)); i <= n; i++) {
          const y = -hd + 0.03 + ((t.h - 0.06) * i) / n;
          t.post(x, y, 0.12, eave, 0.022, frame); t.bar([x, y, eave], [0, y, ridge], 0.018, frame);
        }
        t.bar([x, -hd, eave], [x, hd, eave], 0.025, frame);
      }
      t.bar([0, -hd, ridge], [0, hd, ridge], 0.03, frame);
      for (const x of [-0.45, 0.45]) t.post(x, hd - 0.02, 0.12, 1.95, 0.025, frame);
      t.bar([-0.45, hd - 0.02, 1.95], [0.45, hd - 0.02, 1.95], 0.025, frame);
      t.box(-hw + 0.08, -hw + 0.55, -hd + 0.1, hd - 0.1, 0.75, 0.8, OAK, { mat: 'grain' });
      for (let i = 0; i < 4; i++) { const y = -hd + 0.3 + (i * (t.h - 0.6)) / 3; t.prism(oval(-hw + 0.3, y, 0.11, 0.11, 10), 0.8, 0.98, '#a9664a'); t.prism(oval(-hw + 0.3, y, 0.15, 0.15, 7), 0.98, 1.12, '#6f8f55'); }
    },
    outdoorshower: (kit) => {
      const t = tools(kit), { hw, hd } = t;
      for (let i = 0, n = Math.max(5, Math.round(t.h / 0.12)); i < n; i++) t.box(-hw, hw, -hd + (t.h * i) / n + 0.006, -hd + (t.h * (i + 1)) / n - 0.006, 0, 0.06, OAK, { mat: 'grain' });
      for (let i = 0, n = Math.max(6, Math.round(t.w / 0.11)); i < n; i++) t.box(-hw + (t.w * i) / n + 0.008, -hw + (t.w * (i + 1)) / n - 0.008, -hd, -hd + 0.04, 0.06, 2.0, chosen(t.el, DARKOAK), { mat: 'grain' });
      t.post(0, -hd + 0.08, 0.06, 2.2, 0.018, STEEL);
      t.bar([0, -hd + 0.08, 2.2], [0, -hd + 0.38, 2.2], 0.016, STEEL);
      t.post(0, -hd + 0.38, 2.15, 2.2, 0.11, STEEL, 16);
      t.bar([-0.12, -hd + 0.09, 1.05], [0.12, -hd + 0.09, 1.05], 0.025, STEEL);
    },
    umbrellatable: (kit) => {
      const t = tools(kit), { hw, hd } = t, r = Math.min(hw, hd), top = r * 0.52;
      t.prism(oval(0, 0, top, top), 0.71, 0.75, OAK, { mat: 'grain' });
      t.post(0, 0, 0, 2.3, 0.022, IRON);
      for (const [x, y, bx, by] of [[1, 0, 1, 0], [-1, 0, -1, 0], [0, 1, 0, 1], [0, -1, 0, -1]]) {
        const cx = x * (r - 0.24), cy = y * (r - 0.24);
        t.box(cx - 0.2, cx + 0.2, cy - 0.2, cy + 0.2, 0.43, 0.47, OAK, { mat: 'grain' });
        for (const [lx, ly] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) t.post(cx + lx * 0.17, cy + ly * 0.17, 0, 0.43, 0.018, IRON);
        t.box(cx + bx * 0.17 - (bx ? 0.02 : 0.2), cx + bx * 0.17 + (bx ? 0.02 : 0.2), cy + by * 0.17 - (by ? 0.02 : 0.2), cy + by * 0.17 + (by ? 0.02 : 0.2), 0.47, 0.88, OAK, { mat: 'grain' });
      }
      const eave = oval(0, 0, hw, hd, 8), tip = [0, 0, 2.55];
      eave.forEach((p, i) => {
        const q = eave[(i + 1) % 8], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, l = Math.hypot(mx, my) || 1;
        t.face([[p[0], p[1], 2.14], [q[0], q[1], 2.14], tip, tip], [mx / l * 0.4, my / l * 0.4, 0.9], chosen(t.el, CANVAS), { mat: 'weave', alpha: 0.82 });
        t.line([p[0], p[1], 2.14], [q[0], q[1], 2.14]); t.line([p[0], p[1], 2.14], tip);
      });
    },
    mailbox: (kit) => {
      const t = tools(kit), { hw, hd } = t;
      t.box(-0.045, 0.045, -0.045, 0.045, 0, 1.0, DARKOAK, { mat: 'grain' });
      const side = [[-hw, 1.0], [hw, 1.0], [hw, 1.14]];
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; side.push([Math.cos(a) * hw, 1.14 + Math.sin(a) * hw * 0.8]); }
      t.slab(side.map(([y, z]) => [y * (hd / hw), z]), -hw, hw, chosen(t.el, '#4c5a66'), { mat: 'plain' });
      t.box(hw, hw + 0.015, -0.02, 0.02, 1.1, 1.34, '#b0473a');
    },

    /* ---------- gym ---------- */
    treadmill: (kit) => {
      const t = tools(kit), { hw, hd, w, h } = t;
      t.box(-hw + 0.02, hw - 0.02, -hd + h * 0.18, hd, 0, 0.14, IRON);
      t.box(-hw + w * 0.16, hw - w * 0.16, -hd + h * 0.2, hd - 0.04, 0.14, 0.16, PAD, { mat: 'weave' });
      for (const x of [-hw + 0.06, hw - 0.06]) { t.bar([x, -hd + h * 0.2, 0.12], [x, -hd + 0.14, 1.2], 0.03, IRON); t.bar([x, -hd + 0.14, 1.08], [x, -hd + h * 0.42, 1.0], 0.024, IRON); }
      t.slab([[-hd + 0.02, 1.14], [-hd + 0.24, 1.16], [-hd + 0.1, 1.42], [-hd + 0.04, 1.42]], -hw + 0.08, hw - 0.08, IRON);
      t.slab([[-hd + 0.11, 1.385], [-hd + 0.215, 1.19], [-hd + 0.235, 1.2], [-hd + 0.13, 1.395]], -w * 0.24, w * 0.24, GLASS);
      t.box(-hw + 0.02, hw - 0.02, -hd + h * 0.1, -hd + h * 0.24, 0, 0.24, '#55524e');
    },
    exbike: (kit) => {
      const t = tools(kit), { hw, hd, h } = t, red = chosen(t.el, '#a4453a');
      for (const y of [-hd + 0.08, hd - 0.08]) t.bar([-hw + 0.05, y, 0.035], [hw - 0.05, y, 0.035], 0.035, IRON);
      t.wheel(0, -hd + h * 0.27, 0.24, 0.07, red);
      t.bar([0, -hd + 0.08, 0.05], [0, -hd + h * 0.27, 0.26], 0.03, IRON);
      t.bar([0, -hd + h * 0.3, 0.28], [0, hd - h * 0.3, 0.42], 0.045, red);
      t.bar([0, hd - 0.08, 0.05], [0, hd - h * 0.28, 0.8], 0.032, IRON);
      t.bar([0, -hd + h * 0.34, 0.3], [0, -hd + h * 0.18, 1.04], 0.035, IRON);
      t.bar([-hw, -hd + h * 0.17, 1.05], [hw, -hd + h * 0.17, 1.05], 0.022, IRON);
      t.box(-0.09, 0.09, -hd + h * 0.2, -hd + h * 0.24, 1.06, 1.18, PAD);
      t.box(-0.09, 0.09, hd - h * 0.36, hd - h * 0.2, 0.8, 0.86, PAD, { mat: 'leather' });
      for (const s of [-1, 1]) t.box(s * 0.16 - 0.06, s * 0.16 + 0.06, -0.04, 0.04, 0.28 + s * 0.1, 0.31 + s * 0.1, IRON);
    },
    elliptical: (kit) => {
      const t = tools(kit), { hw, hd, w, h } = t, body = chosen(t.el, '#55524e');
      t.box(-hw * 0.5, hw * 0.5, -hd, -hd + h * 0.1, 0, 0.08, IRON);
      t.prism(oval(0, hd - h * 0.2, w * 0.26, h * 0.16), 0, 0.34, body);
      t.wheel(0, hd - h * 0.2, 0.25, 0.1, body);
      t.bar([0, -hd + h * 0.08, 0.08], [0, hd - h * 0.2, 0.2], 0.04, IRON);
      t.bar([0, -hd + h * 0.08, 0.08], [0, -hd + h * 0.24, 1.35], 0.045, body);
      t.box(-0.13, 0.13, -hd + h * 0.21, -hd + h * 0.25, 1.32, 1.52, IRON);
      for (const s of [-1, 1]) {
        const x = s * w * 0.26, lift = 0.2 + s * 0.07;
        t.box(x - 0.09, x + 0.09, -hd + h * 0.36, -hd + h * 0.6, lift, lift + 0.05, PAD);
        t.bar([x, -hd + h * 0.55, lift], [x * 0.5, hd - h * 0.2, 0.34], 0.022, STEEL);
        t.bar([x, -hd + h * 0.4, lift], [s * hw * 0.9, -hd + h * 0.24, 1.0], 0.022, STEEL);
        t.bar([s * hw * 0.9, -hd + h * 0.24, 1.0], [s * hw * 0.9, -hd + h * 0.3, 1.55], 0.024, IRON);
      }
    },
    rower: (kit) => {
      const t = tools(kit), { hw, hd, h } = t, wood = chosen(t.el, OAK);
      t.wheel(0, -hd + h * 0.13, 0.28, 0.14, wood);
      for (const x of [-0.08, 0.08]) t.box(x - 0.025, x + 0.025, -hd + h * 0.18, hd, 0.2, 0.3, wood, { mat: 'grain' });
      t.box(-hw * 0.8, hw * 0.8, hd - 0.1, hd - 0.03, 0, 0.2, wood, { mat: 'grain' });
      t.box(-hw * 0.8, hw * 0.8, -hd + h * 0.2, -hd + h * 0.24, 0, 0.22, wood, { mat: 'grain' });
      for (const s of [-1, 1]) t.slab([[-hd + h * 0.25, 0.24], [-hd + h * 0.33, 0.24], [-hd + h * 0.28, 0.46], [-hd + h * 0.25, 0.46]], s * hw * 0.55 - 0.07, s * hw * 0.55 + 0.07, IRON);
      t.box(-0.15, 0.15, hd - h * 0.36, hd - h * 0.24, 0.34, 0.4, PAD, { mat: 'leather' });
      t.bar([-hw * 0.6, -hd + h * 0.4, 0.55], [hw * 0.6, -hd + h * 0.4, 0.55], 0.018, IRON);
      t.bar([0, -hd + h * 0.18, 0.4], [0, -hd + h * 0.4, 0.55], 0.008, IRON);
    },
    weightbench: (kit) => {
      const t = tools(kit), { hw, hd, h } = t;
      t.box(-0.16, 0.16, -hd + h * 0.12, hd, 0.4, 0.5, chosen(t.el, PAD), { mat: 'leather' });
      for (const y of [-hd + h * 0.2, hd - 0.12]) { t.box(-0.04, 0.04, y - 0.04, y + 0.04, 0.05, 0.4, STEEL); t.box(-0.3, 0.3, y - 0.035, y + 0.035, 0, 0.05, IRON); }
      for (const x of [-0.42, 0.42]) { t.box(x - 0.035, x + 0.035, -hd + h * 0.14, -hd + h * 0.2, 0, 1.0, IRON); t.box(x - 0.04, x + 0.04, -hd + h * 0.06, -hd + h * 0.3, 0, 0.05, IRON); }
      const y = -hd + h * 0.17;
      t.bar([-hw, y, 1.04], [hw, y, 1.04], 0.016, STEEL);
      for (const s of [-1, 1]) { t.bar([s * (hw - 0.2), y, 1.04], [s * (hw - 0.14), y, 1.04], 0.2, IRON, 20); t.bar([s * (hw - 0.13), y, 1.04], [s * (hw - 0.08), y, 1.04], 0.15, IRON, 20); }
    },
    squatrack: (kit) => {
      const t = tools(kit), { hw, hd } = t, frame = chosen(t.el, IRON);
      for (const x of [-hw + 0.04, hw - 0.04]) {
        for (const y of [-hd + 0.04, hd - 0.04]) t.box(x - 0.035, x + 0.035, y - 0.035, y + 0.035, 0, 2.2, frame);
        t.box(x - 0.03, x + 0.03, -hd + 0.04, hd - 0.04, 2.13, 2.19, frame);
        t.box(x - 0.03, x + 0.03, -hd + 0.04, hd - 0.04, 0, 0.06, frame);
        t.box(x - 0.025, x + 0.025, -0.02, hd - 0.04, 0.7, 0.75, STEEL);
      }
      for (const y of [-hd + 0.04, hd - 0.04]) t.bar([-hw, y, 2.16], [hw, y, 2.16], 0.03, frame);
      const y = hd + 0.02;
      t.bar([-hw - 0.28, y, 1.42], [hw + 0.28, y, 1.42], 0.016, STEEL);
      for (const s of [-1, 1]) { t.bar([s * (hw + 0.1), y, 1.42], [s * (hw + 0.17), y, 1.42], 0.22, IRON, 20); t.bar([s * (hw + 0.18), y, 1.42], [s * (hw + 0.23), y, 1.42], 0.17, IRON, 20); }
    },
    dumbbells: (kit) => {
      const t = tools(kit), { hw, hd, w } = t;
      for (const x of [-hw + 0.04, hw - 0.04]) t.slab([[-hd, 0], [hd, 0], [0.04, 0.8], [-hd * 0.6, 0.8]], x - 0.03, x + 0.03, IRON);
      for (const [y, z] of [[hd * 0.35, 0.34], [-hd * 0.3, 0.66]]) {
        t.box(-hw + 0.06, hw - 0.06, y - 0.15, y + 0.15, z, z + 0.035, '#55524e');
        const n = Math.max(3, Math.floor((w - 0.2) / 0.22));
        for (let i = 0; i < n; i++) {
          const x = -hw + 0.1 + ((w - 0.2) * (i + 0.5)) / n, r = 0.055 + (i / n) * 0.02;
          t.bar([x, y - 0.1, z + 0.035 + r], [x, y + 0.1, z + 0.035 + r], 0.015, STEEL);
          for (const s of [-1, 1]) t.bar([x, y + s * 0.07, z + 0.035 + r], [x, y + s * 0.13, z + 0.035 + r], r, IRON, 6);
        }
      }
    },

    /* ---------- vehicles: the front is the back edge of the box, as on the plan ---------- */
    car: (kit) => automobile(tools(kit), false),
    pickup: (kit) => automobile(tools(kit), true),
    golfcart: (kit) => {
      const t = tools(kit), { hw, hd, h } = t, paint = chosen(t.el, '#e9e6de');
      t.box(-hw + 0.08, hw - 0.08, -hd + 0.05, hd - 0.05, 0.24, 0.45, paint, { mat: 'plain' });
      t.slab([[-hd, 0.3], [-hd + h * 0.26, 0.3], [-hd + h * 0.22, 0.78], [-hd + 0.08, 0.68]], -hw + 0.12, hw - 0.12, paint, { mat: 'plain' });
      for (const x of [-hw + 0.08, hw - 0.08]) for (const y of [-hd + h * 0.17, hd - h * 0.17]) t.wheel(x, y, 0.22, 0.16);
      for (const x of [-hw * 0.46, hw * 0.46]) {
        t.box(x - 0.2, x + 0.2, 0.02, h * 0.16, 0.6, 0.72, DARKOAK, { mat: 'leather' });
        t.box(x - 0.2, x + 0.2, h * 0.16 - 0.04, h * 0.16 + 0.06, 0.72, 1.14, DARKOAK, { mat: 'leather' });
        t.box(x - 0.18, x + 0.18, 0.04, h * 0.16, 0.45, 0.6, paint);
      }
      t.bar([-hw * 0.46, -hd + h * 0.24, 0.6], [-hw * 0.46, -hd + h * 0.34, 0.95], 0.018, IRON);
      t.bar([-hw * 0.62, -hd + h * 0.34, 0.95], [-hw * 0.3, -hd + h * 0.34, 0.95], 0.016, IRON);
      for (const x of [-hw + 0.14, hw - 0.14]) { t.bar([x, -hd + h * 0.24, 0.7], [x, -hd + h * 0.34, 1.85], 0.022, IRON); t.post(x, hd - h * 0.24, 0.45, 1.85, 0.022, IRON); }
      t.box(-hw + 0.04, hw - 0.04, -hd + h * 0.24, hd - h * 0.12, 1.85, 1.91, paint, { mat: 'plain' });
      t.box(-hw * 0.7, hw * 0.7, hd - h * 0.2, hd - 0.02, 0.45, 0.6, IRON);
    },
    motorcycle: (kit) => {
      const t = tools(kit), { hw, hd, h } = t, paint = chosen(t.el, '#8c3b33'), front = -hd + 0.32, back = hd - 0.34;
      t.wheel(0, front, 0.31, 0.11); t.wheel(0, back, 0.31, 0.17);
      for (const s of [-1, 1]) { t.bar([s * 0.09, front, 0.31], [s * 0.09, front + h * 0.13, 0.98], 0.022, STEEL); t.bar([s * 0.08, back, 0.31], [s * 0.08, 0.1, 0.42], 0.028, IRON); }
      t.box(-0.12, 0.12, -h * 0.13, h * 0.08, 0.25, 0.55, IRON);
      t.slab([[-h * 0.2, 0.62], [-h * 0.13, 0.9], [-h * 0.01, 0.92], [h * 0.07, 0.74], [h * 0.03, 0.56], [-h * 0.14, 0.54]], -0.15, 0.15, paint, { mat: 'plain' });
      t.slab([[h * 0.04, 0.68], [h * 0.04, 0.8], [h * 0.2, 0.78], [h * 0.2, 0.7]], -0.12, 0.12, PAD, { mat: 'leather' });
      t.slab([[h * 0.2, 0.62], [h * 0.19, 0.8], [h * 0.36, 0.82], [h * 0.3, 0.66]], -0.1, 0.1, paint, { mat: 'plain' });
      t.bar([-hw, front + h * 0.15, 1.04], [hw, front + h * 0.15, 1.04], 0.018, IRON);
      t.bar([0, front + h * 0.1, 0.88], [0, front + h * 0.03, 0.88], 0.09, STEEL, 14);
      t.bar([0.15, -h * 0.05, 0.3], [0.17, hd - 0.14, 0.38], 0.045, STEEL, 10);
    },
    boat: (kit) => {
      const t = tools(kit), { hw, hd, h, w } = t, hull = chosen(t.el, '#ecebe6'), beam = w * 0.44;
      const deck = [[0, -hd], [beam * 0.6, -hd + h * 0.14], [beam, -hd + h * 0.34], [beam, hd - 0.3], [-beam, hd - 0.3], [-beam, -hd + h * 0.34], [-beam * 0.6, -hd + h * 0.14]];
      const keel = deck.map(([x, y]) => [x * 0.55, y * 0.94]);
      t.prism(keel, 0.5, 0.72, '#3f566b', { mat: 'plain' });
      t.prism(deck, 0.72, 1.15, hull, { mat: 'plain' });
      t.prism(deck.map(([x, y]) => [x * 0.8, y * 0.9 + 0.05]), 1.15, 1.17, OAK, { mat: 'grain' });
      t.slab([[-h * 0.1, 1.17], [h * 0.05, 1.17], [h * 0.05, 1.55], [-h * 0.04, 1.55]], -beam * 0.55, beam * 0.55, hull, { mat: 'plain' });
      t.slab([[-h * 0.085, 1.28], [-h * 0.045, 1.53], [-h * 0.035, 1.53], [-h * 0.075, 1.28]], -beam * 0.5, beam * 0.5, GLASS);
      for (const x of [-beam * 0.5, beam * 0.5]) t.box(x - 0.22, x + 0.22, h * 0.14, h * 0.24, 1.17, 1.45, CANVAS, { mat: 'leather' });
      t.box(-0.18, 0.18, hd - 0.3, hd - 0.02, 0.8, 1.3, IRON);
      for (const x of [-hw * 0.55, hw * 0.55]) t.bar([x, -h * 0.1, 0.45], [x, hd - 0.4, 0.45], 0.05, STEEL);
      t.bar([-hw * 0.55, -h * 0.1, 0.45], [0, -hd + 0.05, 0.45], 0.05, STEEL); t.bar([hw * 0.55, -h * 0.1, 0.45], [0, -hd + 0.05, 0.45], 0.05, STEEL);
      for (const x of [-hw + 0.1, hw - 0.1]) t.wheel(x, h * 0.16, 0.32, 0.18);
    },
    mower: (kit) => {
      const t = tools(kit), { hw, hd, h } = t, paint = chosen(t.el, '#5d7c46');
      t.slab([[-hd + 0.05, 0.1], [-hd + h * 0.5, 0.1], [-hd + h * 0.46, 0.3], [-hd + h * 0.12, 0.3]], -hw + 0.07, hw - 0.07, paint, { mat: 'plain' });
      t.prism(oval(0, -hd + h * 0.26, 0.15, 0.15, 16), 0.3, 0.44, IRON);
      for (const x of [-hw + 0.05, hw - 0.05]) for (const y of [-hd + h * 0.1, -hd + h * 0.46]) t.wheel(x, y, 0.1, 0.06);
      for (const x of [-hw + 0.1, hw - 0.1]) t.bar([x, -hd + h * 0.46, 0.24], [x, hd - 0.04, 1.02], 0.016, IRON);
      t.bar([-hw + 0.1, hd - 0.04, 1.02], [hw - 0.1, hd - 0.04, 1.02], 0.022, IRON);
    },

    /* ---------- games ---------- */
    dartboard: (kit) => {
      const t = tools(kit), r = t.hw, y = -t.hd;
      const disc = (radius, deep, c) => t.bar([0, y, r], [0, y + deep, r], radius, c, 24);
      disc(r, 0.03, '#2d2b29'); disc(r * 0.76, 0.034, '#e4d6b4'); disc(r * 0.68, 0.036, '#3a3734'); disc(r * 0.5, 0.038, '#b4473c');
      disc(r * 0.44, 0.04, '#e4d6b4'); disc(r * 0.12, 0.042, '#4c7a4a'); disc(r * 0.05, 0.044, '#b4473c');
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; t.line([Math.cos(a) * r * 0.12, y + 0.046, r + Math.sin(a) * r * 0.12], [Math.cos(a) * r * 0.76, y + 0.046, r + Math.sin(a) * r * 0.76]); }
    },
    drums: (kit) => {
      const t = tools(kit), { hw, hd } = t, shell = chosen(t.el, '#8d3c34'), brass = '#c3a259';
      const skin = (x, y, z, r) => { t.prism(oval(x, y, r, r, 18), z, z + 0.012, '#efeadd', { mat: 'plain' }); };
      // the bass drum lies on its side, facing out
      t.bar([0, -hd * 0.45, 0.3], [0, hd * 0.05, 0.3], 0.3, shell, 22);
      t.bar([0, hd * 0.05, 0.3], [0, hd * 0.05 + 0.01, 0.3], 0.27, '#efeadd', 22);
      for (const [x, y, z, r, deep] of [[-0.2, -0.22, 0.66, 0.15, 0.16], [0.2, -0.22, 0.66, 0.16, 0.18], [hw * 0.6, 0.2, 0.34, 0.21, 0.3], [-hw * 0.52, 0.16, 0.52, 0.18, 0.13]]) {
        t.prism(oval(x, y, r, r, 18), z, z + deep, shell); skin(x, y, z + deep, r * 0.93);
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; t.bar([x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.05], [x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25, 0], 0.01, STEEL); }
      }
      for (const [x, y, z, r] of [[-hw * 0.72, -0.2, 1.15, 0.23], [hw * 0.72, -0.18, 1.2, 0.25], [-hw * 0.8, 0.34, 0.85, 0.17]]) {
        t.post(x, y, 0, z, 0.011, STEEL); t.prism(oval(x, y, r, r, 20), z, z + 0.012, brass, { mat: 'plain' });
      }
      t.prism(oval(0, hd - 0.17, 0.16, 0.16, 16), 0.45, 0.53, PAD, { mat: 'leather' }); t.post(0, hd - 0.17, 0, 0.45, 0.025, STEEL);
    },
  };

  /* ---------- outlets, switches and grilles: true size, against the back of their symbol ---------- */
  const PLATE = '#f1efe9', SLOT = '#4a4744';
  /* A cover plate `wide` by `high`, its foot `usual` above the floor unless the item has its own height. */
  const plate = (kit, usual, wide, high, holes) => {
    const t = tools(kit), y = -t.hd, z = t.k.base > 0 ? 0 : usual, c = chosen(t.el, PLATE);
    t.box(-wide / 2, wide / 2, y, y + 0.012, z, z + high, c, { mat: 'plain' });
    /* a mark on the face: centre x, height up the plate, size, colour and how far it stands out */
    holes((x, up, w, h, colour = SLOT, proud = 0.002) => t.box(x - w / 2, x + w / 2, y + 0.012, y + 0.012 + proud, z + up - h / 2, z + up + h / 2, colour, { mat: 'plain' }));
  };
  const socket = (mark, x, up) => { mark(x - 0.012, up, 0.004, 0.016); mark(x + 0.012, up, 0.004, 0.014); mark(x, up - 0.017, 0.007, 0.007); };
  const outlets = (n) => (kit) => plate(kit, 0.3, 0.07 * n, 0.115, (mark) => {
    for (let i = 0; i < n; i++) { const x = 0.07 * (i - (n - 1) / 2); socket(mark, x, 0.087); socket(mark, x, 0.038); }
  });
  const toggle = (extra) => (kit) => plate(kit, 0, 0.07, 0.115, (mark) => { mark(0, 0.0575, 0.034, 0.066, '#dedbd3', 0.004); extra(mark); });
  Object.assign(DRAW, {
    outlet: outlets(1),
    outlet2: outlets(2),
    gfci: (kit) => plate(kit, 0.3, 0.07, 0.115, (mark) => { socket(mark, 0, 0.09); socket(mark, 0, 0.034); mark(-0.009, 0.059, 0.014, 0.008, '#b0473a'); mark(0.009, 0.059, 0.014, 0.008); }),
    outlet240: (kit) => plate(kit, 0.3, 0.115, 0.115, (mark) => { mark(0, 0.058, 0.07, 0.07, '#d8d5cd'); mark(-0.02, 0.068, 0.006, 0.022, SLOT, 0.004); mark(0.02, 0.068, 0.006, 0.022, SLOT, 0.004); mark(0, 0.035, 0.018, 0.006, SLOT, 0.004); }),
    switch: toggle((mark) => mark(0, 0.075, 0.026, 0.028, PLATE, 0.008)),
    switch3: (kit) => plate(kit, 0, 0.115, 0.115, (mark) => { for (const x of [-0.028, 0.028]) { mark(x, 0.0575, 0.034, 0.066, '#dedbd3', 0.004); mark(x, 0.075, 0.026, 0.028, PLATE, 0.008); } }),
    dimmer: toggle((mark) => { mark(-0.006, 0.0575, 0.006, 0.05, SLOT, 0.005); mark(-0.006, 0.07, 0.016, 0.008, PLATE, 0.01); }),
    datajack: (kit) => plate(kit, 0.3, 0.07, 0.115, (mark) => mark(0, 0.058, 0.02, 0.018)),
    tvjack: (kit) => plate(kit, 0.3, 0.07, 0.115, (mark) => { mark(0, 0.058, 0.02, 0.02, '#b9a36a', 0.008); mark(0, 0.058, 0.007, 0.007, SLOT, 0.01); }),
    thermostat: (kit) => plate(kit, 1.5, 0.13, 0.095, (mark) => { mark(0, 0.052, 0.085, 0.05, '#2f3b42', 0.004); mark(-0.012, 0.056, 0.03, 0.016, '#cfe6ea', 0.006); mark(0.05, 0.048, 0.008, 0.02, SLOT); }),
    returnvent: (kit) => {
      const t = tools(kit);
      plate(kit, 0.2, t.w, t.h, (mark) => { for (let i = 0, n = Math.max(4, Math.round((t.h - 0.04) / 0.035)); i < n; i++) mark(0, 0.02 + ((t.h - 0.04) * (i + 0.5)) / n, t.w - 0.05, 0.012); });
    },
    flooroutlet: (kit) => { // a round brass cover set in the floor
      const t = tools(kit);
      t.prism(oval(0, 0, 0.075, 0.075, 20), 0, 0.008, chosen(t.el, '#b3945c'), { mat: 'plain' });
      t.prism(oval(0, 0, 0.052, 0.052, 20), 0.008, 0.01, '#d2bd8b', { mat: 'plain' });
      for (const x of [-0.022, 0.022]) t.box(x - 0.004, x + 0.004, -0.012, 0.012, 0.01, 0.012, SLOT, { mat: 'plain' });
    },
    vent: (kit) => { // a floor register
      const t = tools(kit);
      t.box(-t.hw, t.hw, -t.hd, t.hd, 0, 0.012, chosen(t.el, '#b9b4aa'), { mat: 'plain' });
      for (let i = 0, n = Math.max(5, Math.round(t.w / 0.035)); i < n; i++) { const x = -t.hw + 0.025 + ((t.w - 0.05) * (i + 0.5)) / n; t.box(x - 0.006, x + 0.006, -t.hd + 0.025, t.hd - 0.025, 0.012, 0.014, SLOT, { mat: 'plain' }); }
    },
    exhaust: (kit) => { // a square grille in the ceiling, its slats facing down
      const t = tools(kit);
      t.box(-t.hw, t.hw, -t.hd, t.hd, 0.02, 0.05, chosen(t.el, PLATE), { mat: 'plain' });
      for (let i = 0; i < 6; i++) { const y = -t.hd + 0.035 + ((t.h - 0.07) * i) / 5; t.box(-t.hw + 0.025, t.hw - 0.025, y - 0.008, y + 0.008, 0, 0.02, '#d5d1c8', { mat: 'plain' }); t.box(-t.hw + 0.025, t.hw - 0.025, y - 0.008, y + 0.008, 0.05, 0.052, SLOT, { mat: 'plain' }); }
    },
    sconce: (kit) => {
      const t = tools(kit), z = t.k.base > 0 ? 0 : 1.7;
      t.box(-0.045, 0.045, -t.hd, -t.hd + 0.018, z, z + 0.14, chosen(t.el, '#b3945c'), { mat: 'plain' });
      t.bar([0, -t.hd, z + 0.07], [0, -t.hd + 0.09, z + 0.09], 0.01, '#b3945c');
      t.prism(oval(0, -t.hd + 0.1, 0.052, 0.052, 16), z + 0.07, z + 0.18, '#f3e9d2', { mat: 'weave' });
    },
    flood: (kit) => {
      const t = tools(kit), z = t.k.base > 0 ? 0 : 2.5;
      t.box(-0.06, 0.06, -t.hd, -t.hd + 0.025, z, z + 0.1, IRON);
      for (const x of [-0.08, 0.08]) {
        t.bar([x * 0.4, -t.hd + 0.02, z + 0.05], [x, -t.hd + 0.08, z + 0.04], 0.012, IRON);
        t.bar([x, -t.hd + 0.07, z + 0.04], [x * 1.3, -t.hd + 0.16, z], 0.045, IRON, 14);
        t.bar([x * 1.3, -t.hd + 0.16, z], [x * 1.33, -t.hd + 0.168, z - 0.004], 0.036, '#f5efd8', 14);
      }
    },
  });

  /* A little house with a gable roof: play houses and kennels. */
  function cottage(t, eave, ridge, wall, windows) {
    const { hw, hd } = t, side = hw - 0.05, front = hd - 0.05, c = chosen(t.el, wall);
    const door = Math.min(hw * 0.4, 0.3), head = eave * 0.82;
    t.box(-side, side, -front, front, 0, eave, c, { mat: 'grain' });
    for (const y of [-front, front]) {
      t.face([[-side, y, eave], [side, y, eave], [0, y, ridge - 0.05], [0, y, ridge - 0.05]], [0, Math.sign(y), 0], c, { mat: 'grain' });
    }
    for (const s of [-1, 1]) {
      const low = [s * hw, eave - 0.03], high = [0, ridge];
      t.face([[low[0], -hd, low[1]], [low[0], hd, low[1]], [high[0], hd, high[1]], [high[0], -hd, high[1]]], [s * 0.6, 0, 0.8], ROOF, { mat: 'plain' });
      for (const y of [-hd, hd]) t.line([low[0], y, low[1]], [high[0], y, high[1]]);
      t.line([low[0], -hd, low[1]], [low[0], hd, low[1]]);
    }
    t.line([0, -hd, ridge], [0, hd, ridge]);
    t.box(-door, door, front, front + 0.012, 0.02, head, '#4a3b30');
    if (windows) for (const s of [-1, 1]) t.box(s * hw * 0.68 - 0.14, s * hw * 0.68 + 0.14, front, front + 0.014, eave * 0.42, eave * 0.72, GLASS);
  }

  /* A car or pickup from its side view: lower body, glass cabin, roof and four wheels. */
  function automobile(t, truck) {
    const { hw, hd, h } = t, paint = chosen(t.el, PAINT), at = (f) => -hd + h * f, r = truck ? 0.4 : 0.34, skin = { mat: 'plain' };
    t.slab([[at(0), 0.42], [at(0.03), 0.3], [at(0.97), 0.3], [at(1), 0.46], [at(1), truck ? 0.78 : 0.95], [at(0.02), 0.72]], -hw + 0.06, hw - 0.06, paint, skin);
    t.slab([[at(0.02), 0.72], [at(0.27), 0.92], [at(0.27), 0.72]], -hw + 0.08, hw - 0.08, paint, skin);
    const back = truck ? 0.57 : 0.8, roof = truck ? 1.82 : 1.45;
    t.slab([[at(0.27), 0.9], [at(0.4), roof - 0.07], [at(back - 0.06), roof - 0.07], [at(back), 0.9]], -hw + 0.14, hw - 0.14, '#6f8694', skin);
    t.slab([[at(0.39), roof - 0.08], [at(0.42), roof], [at(back - 0.08), roof], [at(back - 0.055), roof - 0.08]], -hw + 0.13, hw - 0.13, paint, skin);
    for (const x of [-hw + 0.135, hw - 0.135]) t.bar([x, at(0.53), 0.92], [x, at(0.53), roof - 0.07], 0.028, paint);
    if (truck) {
      for (const x of [-hw + 0.06, hw - 0.14]) t.box(x, x + 0.08, at(0.59), at(0.995), 0.78, 1.08, paint, skin);
      t.box(-hw + 0.14, hw - 0.14, at(0.96), at(0.995), 0.78, 1.08, paint, skin);
      t.box(-hw + 0.14, hw - 0.14, at(0.59), at(0.96), 0.78, 0.8, IRON);
    }
    for (const x of [-hw + 0.11, hw - 0.11]) for (const f of [0.19, 0.81]) t.wheel(x, at(f), r, 0.22);
    for (const s of [-1, 1]) {
      t.box(s * hw * 0.58 - 0.16, s * hw * 0.58 + 0.16, at(0) - 0.012, at(0), 0.56, 0.68, '#f3efe0');
      t.box(s * hw * 0.62 - 0.14, s * hw * 0.62 + 0.14, at(1), at(1) + 0.012, truck ? 0.6 : 0.72, truck ? 0.72 : 0.84, '#a8433a');
      t.box(s * (hw - 0.05) - 0.07, s * (hw - 0.05) + 0.07, at(0.3), at(0.33), 0.92, 1.04, paint, skin);
    }
    t.box(-hw * 0.4, hw * 0.4, at(0) - 0.01, at(0), 0.42, 0.56, IRON);
  }

  const Outdoors = { DRAW };
  if (typeof module !== 'undefined' && module.exports) module.exports = Outdoors;
  else root.Outdoors = Outdoors;
})(typeof window !== 'undefined' ? window : globalThis);
