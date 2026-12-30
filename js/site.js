/* What stands around the house in the 3D view: the ground, the street and the neighbours. Everything is laid out
   in a frame where u runs across the front of the house and v runs out from it, so the front of the house faces
   the street whichever way the plan was drawn. Built once for a given house outline and kept. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && module.exports;
  const M = node ? require('./model.js') : root.Model;

  const KINDS = [['street', 'New neighbourhood'], ['winter', 'Neighbourhood in winter'], ['build', 'New build, still under way'],
    ['acreage', 'Acreage in the country'], ['industrial', 'Industrial land'], ['none', 'Plain ground']];
  const DEFAULT = 'street';
  // the colour the country carries on in, past what is drawn
  const LAND = { street: '#95ad6d', winter: '#e9edf1', build: '#a3896a', acreage: '#99a866', industrial: '#aea799' };

  /* Which way the front of the house faces, as a unit step on the plan: out through the garage door, else
     through a door that leads outside, else toward the bottom of the plan. */
  function frontOf(elements, rooms) {
    const inRoom = (p) => rooms.some((ring) => ring.reduce((odd, a, i) => {
      const b = ring[(i + 1) % ring.length];
      return (a.y > p.y) !== (b.y > p.y) && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !odd : odd;
    }, false));
    const doors = elements.filter((e) => e.type === 'door' && e.a && e.b);
    let front = null;
    for (const d of [...doors.filter((e) => e.style === 'garage'), ...doors.filter((e) => e.style !== 'garage')]) {
      const mid = { x: (d.a.x + d.b.x) / 2, y: (d.a.y + d.b.y) / 2 };
      const flat = Math.abs(d.b.x - d.a.x) >= Math.abs(d.b.y - d.a.y);
      const out = [1, -1].map((s) => (flat ? { x: 0, y: s } : { x: s, y: 0 })).filter((n) => !inRoom({ x: mid.x + n.x * 0.4, y: mid.y + n.y * 0.4 }));
      if (out.length === 1) { front = { dir: out[0], door: d, mid }; break; }
    }
    return front || { dir: { x: 0, y: 1 }, door: null, mid: null };
  }

  /* The house as the site needs it: its outline, which way it faces, and where its doors meet the yard. */
  function plotOf(elements) {
    const rooms = elements.filter((e) => e.type === 'room' && !e.zone).map((e) => M.ring(e)).filter((r) => r.length > 2);
    const walls = elements.filter((e) => e.type === 'wall' && e.a && e.b);
    const points = [...rooms.flat(), ...walls.flatMap((w) => [w.a, w.b])];
    if (!points.length) return null;
    const front = frontOf(elements, rooms), f = front.dir, r = { x: f.y, y: -f.x };
    const along = (p, d) => p.x * d.x + p.y * d.y;
    const us = points.map((p) => along(p, r)), vs = points.map((p) => along(p, f));
    const cu = (Math.min(...us) + Math.max(...us)) / 2, v0 = Math.max(...vs) + 0.12;
    const local = (p) => ({ u: along(p, r) - cu, v: along(p, f) - v0 });
    const spot = (d) => d && { u: local({ x: (d.a.x + d.b.x) / 2, y: (d.a.y + d.b.y) / 2 }).u, v: local(d.a).v, wide: Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y) };
    const garage = front.door && front.door.style === 'garage' ? spot(front.door) : null;
    const entry = front.door && front.door.style !== 'garage' ? spot(front.door) : null;
    return {
      rooms, f, r, cu, v0, garage, entry,
      w: Math.max(4, Math.max(...us) - Math.min(...us) + 0.24),
      d: Math.max(4, Math.max(...vs) - Math.min(...vs) + 0.24),
    };
  }

  /* ---------- drawing ---------- */

  function draw(b, plot, kind, G, cut) {
    let seed = 20261230;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const between = (a, z) => a + rand() * (z - a);
    const winter = kind === 'winter';

    /* A frame of its own: `a` across, `o` out from its front, `y` up. */
    const frame = (ox, oy, ax, ay, fx, fy) => {
      const P = (a, o) => ({ x: ox + ax * a + fx * o, y: oy + ay * a + fy * o });
      const V = (a, o, y) => { const p = P(a, o); return [p.x, G + y, p.y]; };
      const rect = (a0, o0, a1, o1) => [P(a0, o0), P(a1, o0), P(a1, o1), P(a0, o1)];
      const box = (a0, o0, a1, o1, y0, y1, colour, options = {}) => b.prism(rect(Math.min(a0, a1), Math.min(o0, o1), Math.max(a0, a1), Math.max(o0, o1)), G + y0, G + y1, colour, { flat: true, ...options });
      const face = (pts, colour, inked = true, mat) => b.quad(pts.map((p) => V(...p)), colour, 1, true, inked, mat);
      const line = (p, q) => b.line3(V(...p), V(...q));
      const sub = (a, o, na, no) => frame(P(a, o).x, P(a, o).y, ax * na + fx * no, ay * na + fy * no, -ax * no + fx * na, -ay * no + fy * na);
      return { P, V, rect, box, face, line, sub };
    };
    const { f, r, cu, v0 } = plot;
    const origin = { x: r.x * cu + f.x * v0, y: r.y * cu + f.y * v0 };
    const Y = frame(origin.x, origin.y, r.x, r.y, f.x, f.y);
    const hw = plot.w / 2, depth = plot.d;

    /* Ground laid flat, `y` above the yard, never covering the floors of the house itself. */
    const ground = (F, a0, o0, a1, o1, colour, y = 0.02, mat) => {
      const poly = F.rect(a0, o0, a1, o1);
      const finish = winter && (mat === 'lawn' || mat === 'dirt' || mat === 'field') ? 'snow' : mat;
      const pieces = plot.rooms.length ? cut(poly, plot.rooms) : null;
      for (const piece of pieces || [poly]) b.prism(piece, G + y - 0.012, G + y, colour, { flat: true, bare: true, mat: finish });
    };
    /* A round post or trunk, `sides` flats about. */
    const ring = (F, a, o, radius, sides = 8) => Array.from({ length: sides }, (_, i) => F.P(a + Math.cos((i / sides) * 6.2832) * radius, o + Math.sin((i / sides) * 6.2832) * radius));
    const post = (F, a, o, radius, y0, y1, colour, mat) => b.prism(ring(F, a, o, radius), G + y0, G + y1, colour, { flat: true, mat, quiet: true });
    /* A soft rounded mass: a bush, a tree's inner shade, a heap of earth or snow. */
    const blob = (F, a, o, y, rx, ry, colour, { mat, rough = 0.16, rows = 7, around = 14, inked = [] } = {}) => {
      const rings = Array.from({ length: rows }, (_, j) => {
        const t = -1 + (2 * j) / (rows - 1), wide = Math.sqrt(Math.max(0.02, 1 - t * t * 0.96));
        return Array.from({ length: around }, (_, i) => {
          const turn = (i / around) * 6.2832, bump = 1 + between(-rough, rough), x = Math.cos(turn) * rx * wide * bump, z = Math.sin(turn) * rx * wide * bump;
          return { p: F.V(a + x, o + z, y + t * ry * bump), n: [Math.cos(turn) * wide, t, Math.sin(turn) * wide] };
        });
      });
      b.loft(rings, colour, { mat, inked, caps: true });
    };
    const limb = (p, q, wide, colour) => b.beam({ x: p[0], y: p[2], lo: p[1], hi: p[1] + wide }, { x: q[0], y: q[2], lo: q[1], hi: q[1] + wide }, wide, colour, { bare: true });
    const mulch = (F, a, o, radius) => b.prism(ring(F, a, o, radius, 16), G + 0.02, G + 0.05, winter ? '#dfe3e8' : '#6d4f3b', { flat: true, mat: winter ? 'snow' : 'dirt' });

    /* A young boulevard tree: trunk, limbs, and a crown of separate leaves; bare limbs in winter. */
    const tree = (F, a, o, tall = 3.6, colour = '#718a4a') => {
      mulch(F, a, o, 0.55);
      post(F, a, o, 0.07, 0, tall * 0.55, '#7b6450', 'grain');
      const top = tall * 0.62, spread = tall * 0.27;
      for (let i = 0; i < 9; i++) {
        const turn = (i / 9) * 6.2832 + between(-0.3, 0.3), out = between(0.35, 1) * spread, y0 = between(tall * 0.34, tall * 0.55);
        const end = F.V(a + Math.cos(turn) * out, o + Math.sin(turn) * out, between(top, tall * 0.95));
        limb(F.V(a, o, y0), end, 0.035, '#6f5947');
        if (winter) for (let k = 0; k < 3; k++) limb(end, [end[0] + between(-0.35, 0.35), end[1] + between(0.05, 0.4), end[2] + between(-0.35, 0.35)], 0.012, '#6f5947');
      }
      if (winter) return;
      for (let i = 0; i < 230; i++) {
        const turn = rand() * 6.2832, lift = between(-1, 1), wide = Math.sqrt(1 - lift * lift) * spread * between(0.55, 1.05);
        const c = F.V(a + Math.cos(turn) * wide, o + Math.sin(turn) * wide, top + tall * 0.13 + lift * tall * 0.25);
        const s = between(0.09, 0.15), t = rand() * 6.2832, tip = between(-0.06, 0.06);
        b.leaf([[c[0] + Math.cos(t) * s, c[1] + tip, c[2] + Math.sin(t) * s], [c[0] - Math.sin(t) * s * 0.5, c[1] + s * 0.4, c[2] + Math.cos(t) * s * 0.5],
          [c[0] - Math.cos(t) * s, c[1] - tip, c[2] - Math.sin(t) * s], [c[0] + Math.sin(t) * s * 0.5, c[1] - s * 0.4, c[2] - Math.cos(t) * s * 0.5]].map((p) => ({ p })), [colour, '#86a058', '#9ab368', '#617c41'][Math.floor(rand() * 4)], false);
      }
    };
    /* A spruce: tiers of boughs, ragged at the edge, narrowing to the tip. */
    const spruce = (F, a, o, tall = 6) => {
      post(F, a, o, tall * 0.025, 0, tall * 0.2, '#6b5142', 'grain');
      const tiers = 7;
      for (let k = 0; k < tiers; k++) {
        const y = tall * (0.12 + k * 0.118), wide = tall * 0.22 * (1 - k / (tiers + 0.6)), high = tall * 0.19;
        const rim = (at, size) => Array.from({ length: 22 }, (_, i) => {
          const turn = (i / 22) * 6.2832 + k * 0.4, s = wide * size * (i % 2 ? 0.74 : 1) * between(0.9, 1.1);
          return { p: F.V(a + Math.cos(turn) * s, o + Math.sin(turn) * s, at + (i % 2 ? 0.05 : -0.05) * size), n: [Math.cos(turn) * 0.8, 0.6, Math.sin(turn) * 0.8] };
        });
        b.loft([rim(y, 1), rim(y + high * 0.55, 0.45), rim(y + high, 0.04)], k % 2 ? '#3f5c46' : '#486650', { mat: 'leaves', inked: [], caps: true });
        if (winter) b.loft([rim(y + high * 0.5, 0.52), rim(y + high + 0.02, 0.05)], '#eef2f5', { inked: [], caps: true });
      }
    };
    const shrub = (F, a, o, size = 0.4) => {
      blob(F, a, o, size * 0.75, size, size * 0.8, winter ? '#5d6650' : ['#6c8456', '#7d9460', '#5e7a52'][Math.floor(rand() * 3)], { mat: 'leaves', rough: 0.2 });
      if (winter) blob(F, a, o, size * 1.45, size * 0.75, size * 0.2, '#eef2f5', { rough: 0.1, rows: 5 });
    };

    /* A window in its casing, on the face `o` of a wall, looking out toward +o. */
    const pane = (F, a, y, wide, high, o, way = 1, trim = '#f3f1ea') => {
      const out = (d) => o + d * way;
      F.box(a - wide / 2 - 0.09, out(0), a + wide / 2 + 0.09, out(0.05), y - 0.09, y + high + 0.09, trim);
      F.box(a - wide / 2, out(0.05), a + wide / 2, out(0.062), y, y + high, '#566b7d', { mat: 'gloss' });
      F.box(a - 0.022, out(0.062), a + 0.022, out(0.08), y, y + high, trim);
      F.box(a - wide / 2, out(0.062), a + wide / 2, out(0.08), y + high * 0.66, y + high * 0.66 + 0.04, trim);
      F.box(a - wide / 2 - 0.12, out(0), a + wide / 2 + 0.12, out(0.11), y - 0.13, y - 0.085, trim);
      // the light lying across the glass
      F.line([a - wide * 0.38, out(0.066), y + high * 0.12], [a - wide * 0.1, out(0.066), y + high * 0.52]);
    };
    /* A pitched roof over a0..a1, o0..o1 from the eaves at `y`, its ridge running across (`across`) or front to back. */
    const roof = (F, a0, o0, a1, o1, y, rise, colour, wall, across) => {
      const G2 = across ? F : null, over = 0.35;
      const at = G2 ? (s, t, h) => [s, t, h] : (s, t, h) => [t, s, h];
      const [s0, s1, t0, t1] = across ? [a0, a1, o0, o1] : [o0, o1, a0, a1];
      const mid = (t0 + t1) / 2, drop = (over / ((t1 - t0) / 2)) * rise;
      const tone = winter ? '#eef2f5' : colour;
      for (const [edge, sign] of [[t0, -1], [t1, 1]]) {
        const e = edge + sign * over, low = y - drop;
        F.face([at(s0 - over, e, low), at(s1 + over, e, low), at(s1 + over, mid, y + rise), at(s0 - over, mid, y + rise)], tone, true, winter ? 'snow' : 'shingle');
        // fascia and gutter along the eave
        for (const s of [[s0 - over, s1 + over]]) b.beam(...s.map((v) => { const p = F.P(...at(v, e, 0).slice(0, 2)); return { x: p.x, y: p.y, lo: G + low - 0.16, hi: G + low + 0.02 }; }), 0.06, '#e9e7e0');
      }
      for (const s of [s0, s1]) {
        F.face([at(s, t0, y), at(s, t1, y), at(s, mid, y + rise)], wall, true, 'siding');
        for (const edge of [t0 - over, t1 + over]) {
          const end = s === s0 ? s0 - over : s1 + over, p = F.P(...at(end, edge, 0).slice(0, 2)), q = F.P(...at(end, mid, 0).slice(0, 2));
          b.beam({ x: p.x, y: p.y, lo: G + y - drop - 0.16, hi: G + y - drop + 0.03 }, { x: q.x, y: q.y, lo: G + y + rise - 0.16, hi: G + y + rise + 0.03 }, 0.07, '#f3f1ea');
        }
      }
    };

    /* A two-storey house of the kind going up on the edge of Edmonton: a front garage, a covered entry, lap siding
       with white trim, stone at the foot of the piers and a gable over the upstairs windows. `open` leaves it as a
       building site would have it: sheathing, wrap and bare window openings. */
    const COLOURS = ['#8b979e', '#d9d4c7', '#56616b', '#a9b0a2', '#c3b299', '#6f7a80', '#e4e1d8'];
    const ROOFS = ['#4a4846', '#5b5450', '#3f4247', '#625a52'];
    const house = (F, { wide = 9.6, deep = 11, mirrored = false, colour, roofing, stage = 'done', simple = false } = {}) => {
      const side = mirrored ? -1 : 1, hw2 = wide / 2, eave = 5.7;
      const wall = stage === 'wrap' ? '#9fc0d8' : stage === 'ply' ? '#c9a878' : colour || COLOURS[Math.floor(rand() * COLOURS.length)];
      const top = roofing || (stage === 'ply' ? '#c9a878' : ROOFS[Math.floor(rand() * ROOFS.length)]);
      const done = stage === 'done';
      F.box(-hw2, -deep, hw2, 0, 0, 0.45, '#b4b1aa', { mat: 'paving' });
      F.box(-hw2 + 0.02, -deep + 0.02, hw2 - 0.02, -0.02, 0.45, eave, wall, { mat: done ? 'siding' : undefined });
      if (done) {
        for (const a of [-hw2, hw2]) for (const o of [0, -deep]) F.box(a - 0.07, o - 0.07, a + 0.07, o + 0.07, 0.45, eave, '#f3f1ea');
        F.box(-hw2 - 0.04, -deep - 0.04, hw2 + 0.04, 0.04, 3.0, 3.18, '#f3f1ea');
      } else if (stage === 'wrap') { // the seams and lettering bands of the house wrap
        for (let y = 1.2; y < eave; y += 0.9) F.line([-hw2, 0.004, y], [hw2, 0.004, y]);
        for (let a = -hw2 + 0.7; a < hw2; a += 1.4) { F.line([a, 0.004, 0.45], [a + 0.25, 0.004, eave]); }
      } else {
        for (let a = -hw2 + 1.22; a < hw2; a += 1.22) F.line([a, 0.004, 0.45], [a, 0.004, eave]); // sheets of plywood
        F.line([-hw2, 0.004, 2.9], [hw2, 0.004, 2.9]);
      }
      // the roof, or the bare trusses waiting for it
      if (stage === 'ply' && rand() < 0.7) {
        for (let o = -deep; o <= 0.01; o += 0.61) {
          const at = (a, y) => { const p = F.P(a, o); return [p.x, G + y, p.y]; };
          limb(at(-hw2, eave), at(hw2, eave), 0.09, '#d9bb85');
          limb(at(-hw2, eave), at(0, eave + 1.9), 0.09, '#d9bb85');
          limb(at(hw2, eave), at(0, eave + 1.9), 0.09, '#d9bb85');
          for (const a of [-hw2 / 2, 0, hw2 / 2]) limb(at(a, eave), at(a, eave + 1.9 * (1 - Math.abs(a) / hw2)), 0.06, '#d9bb85');
        }
      } else roof(F, -hw2, -deep, hw2, 0, eave, 1.9, top, wall, true);
      // the garage, out in front on one side, under its own gable
      const gw = Math.min(5.8, wide - 3.4), ga = side * (hw2 - gw / 2), out = 1.5;
      F.box(ga - gw / 2, -0.02, ga + gw / 2, out, 0, 0.25, '#b4b1aa', { mat: 'paving' });
      F.box(ga - gw / 2 + 0.02, 0, ga + gw / 2 - 0.02, out - 0.02, 0.25, 3.05, wall, { mat: done ? 'siding' : undefined });
      roof(F, ga - gw / 2, -0.3, ga + gw / 2, out, 3.05, 1.15, top, wall, false);
      const dw = gw - 0.9;
      F.box(ga - dw / 2 - 0.12, out - 0.02, ga + dw / 2 + 0.12, out + 0.03, 0.02, 2.55, '#f3f1ea');
      const door = done ? ['#3d3f42', '#f0eee7', '#6a5545'][Math.floor(rand() * 3)] : '#3a3630';
      F.box(ga - dw / 2, out + 0.03, ga + dw / 2, out + 0.04, 0.04, 2.42, door);
      if (done) {
        for (let i = 0; i < 4; i++) {
          const y = 0.04 + i * 0.595;
          F.line([ga - dw / 2, out + 0.044, y], [ga + dw / 2, out + 0.044, y]);
          for (let k = 0; k < 4; k++) {
            const a = ga - dw / 2 + (k + 0.5) * (dw / 4);
            if (i === 3) F.box(a - dw / 10, out + 0.04, a + dw / 10, out + 0.052, y + 0.14, y + 0.44, '#7f95a6', { mat: 'gloss' });
            else F.box(a - dw / 10, out + 0.04, a + dw / 10, out + 0.05, y + 0.11, y + 0.47, door);
          }
        }
        for (const a of [ga - gw / 2 + 0.22, ga + gw / 2 - 0.22]) { // stone at the foot of each pier, and a lamp above it
          for (let y = 0.02, row = 0; y < 0.95; y += 0.155, row++) for (let s = -0.24; s < 0.2; s += 0.16) {
            F.box(a + s + (row % 2) * 0.03, out - 0.02, a + s + 0.15 + (row % 2) * 0.03, out + between(0.045, 0.075), y, y + 0.145, ['#a89f92', '#8f877c', '#bbb2a4', '#9a9085'][Math.floor(rand() * 4)], { mat: 'stone' });
          }
          F.box(a - 0.27, out, a + 0.25, out + 0.11, 0.95, 1.02, '#d8d3c8');
          F.box(a - 0.06, out, a + 0.06, out + 0.09, 1.95, 2.18, '#2e2c2a');
          F.box(a - 0.04, out + 0.02, a + 0.04, out + 0.1, 2.0, 2.13, '#f4e3b0', { mat: 'gloss' });
        }
      }
      // the front door under a little roof on posts
      const da = -side * (hw2 - 1.7);
      F.box(da - 1.3, 0, da + 1.3, 1.5, 0, 0.32, '#c4c1ba', { mat: 'paving' });
      F.box(da - 0.9, 1.5, da + 0.9, 1.82, 0, 0.17, '#c4c1ba', { mat: 'paving' });
      F.box(da - 0.62, 0, da + 0.62, 0.05, 0.32, 2.65, '#f3f1ea');
      F.box(da - 0.5, 0.05, da + 0.34, 0.07, 0.34, 2.45, done ? ['#a5533a', '#2f4a63', '#46694f', '#2e2c2a'][Math.floor(rand() * 4)] : '#3a3630', { mat: 'grain' });
      F.box(da + 0.38, 0.05, da + 0.56, 0.065, 0.55, 2.4, '#7f95a6', { mat: 'gloss' });
      if (done) {
        for (const [y0, y1] of [[0.55, 1.2], [1.35, 2.25]]) for (const [p0, p1] of [[-0.4, -0.12], [-0.04, 0.24]]) F.box(da + p0, 0.07, da + p1, 0.08, y0, y1, '#e9e7e0', { quiet: true });
        post(F, da + 0.24, 0.1, 0.028, 1.3, 1.38, '#c9b27a', 'metal');
        for (const a of [da - 1.16, da + 1.16]) { F.box(a - 0.13, 1.23, a + 0.13, 1.49, 0.32, 0.95, '#a89f92', { mat: 'stone' }); F.box(a - 0.075, 1.285, a + 0.075, 1.435, 0.95, 2.72, '#f3f1ea'); }
        F.box(da - 1.35, 0, da + 1.35, 1.55, 2.72, 2.92, '#f3f1ea');
        F.face([[da - 1.45, 1.7, 2.9], [da + 1.45, 1.7, 2.9], [da + 1.45, 0, 3.45], [da - 1.45, 0, 3.45]], winter ? '#eef2f5' : top);
      }
      // windows: upstairs across the front, one beside the door, and down both sides
      pane(F, da, 3.85, 1.1, 1.2, 0);
      pane(F, ga - side * 0.9, 3.85, 1.3, 1.2, 0);
      pane(F, ga + side * 1.0, 3.85, 1.0, 1.2, 0);
      // the gable over the upstairs windows, boarded and battened
      const g0 = ga - 2.0, g1 = ga + 2.0;
      roof(F, g0, -1.6, g1, 0.28, 5.55, 1.35, top, done ? '#f0eee7' : wall, false);
      if (done) for (let a = g0 + 0.3; a < g1; a += 0.3) F.line([a, 0.286, 5.6], [a, 0.286, 5.55 + 1.35 * (1 - Math.abs(a - ga) / 2) - 0.08]);
      if (simple) return;
      for (const s of [-1, 1]) {
        const W = F.sub(s * hw2, -deep / 2, 0, s); // the wall down that side, seen from outside
        for (const [a, y, w, h] of [[-3, 3.9, 0.9, 1.0], [2.2, 3.9, 1.2, 1.0], [-1.2, 1.5, 0.8, 0.9]]) pane(W, a, y, w, h, 0);
        W.box(deep / 2 - 0.34, 0.02, deep / 2 - 0.24, 0.12, 0.2, eave - 0.1, '#e9e7e0'); // downspout
      }
      const back = F.sub(0, -deep, -1, 0);
      for (const [a, y, w, h] of [[-2.4, 1.1, 1.8, 1.3], [2.3, 1.1, 1.0, 1.3], [-2.4, 3.9, 1.2, 1.1], [2.3, 3.9, 1.2, 1.1]]) pane(back, a, y, w, h, 0);
    };

    const fence = (F, a0, o0, a1, o1, colour = '#b08a61', tall = 1.8) => {
      const long = Math.hypot(a1 - a0, o1 - o0), n = Math.max(1, Math.round(long / 0.15)), du = (a1 - a0) / long, dv = (o1 - o0) / long;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) * (long / n), a = a0 + du * t, o = o0 + dv * t, half = long / n / 2 - 0.008;
        F.box(a - Math.abs(du) * half - Math.abs(dv) * 0.012, o - Math.abs(dv) * half - Math.abs(du) * 0.012, a + Math.abs(du) * half + Math.abs(dv) * 0.012, o + Math.abs(dv) * half + Math.abs(du) * 0.012, 0.06, tall - (i % 2) * 0.012, colour, { quiet: true, mat: 'grain' });
      }
      for (let t = 0; t <= long + 0.01; t += long / Math.max(1, Math.round(long / 2.4))) {
        const a = a0 + du * t, o = o0 + dv * t;
        F.box(a - 0.06, o - 0.06, a + 0.06, o + 0.06, 0, tall + 0.1, '#9a7650', { mat: 'grain' });
        F.box(a - 0.08, o - 0.08, a + 0.08, o + 0.08, tall + 0.1, tall + 0.14, '#8a6844');
      }
    };
    /* A car seen as its side profile drawn across its width, with glass, wheels and lamps. */
    const car = (F, a, o, colour) => {
      const wide = 1.84, side = (s, pts, c) => F.face(pts.map(([v, y]) => [a + s * wide / 2, o + v, y]), c);
      const skin = (pts, c, inked = true) => pts.forEach(([v, y], i) => {
        const [v2, y2] = pts[(i + 1) % pts.length];
        F.face([[a - wide / 2, o + v, y], [a + wide / 2, o + v, y], [a + wide / 2, o + v2, y2], [a - wide / 2, o + v2, y2]], c, inked);
      });
      const body = [[-2.25, 0.42], [-2.28, 0.95], [-1.95, 1.08], [-1.2, 1.12], [1.0, 1.05], [1.95, 0.92], [2.3, 0.72], [2.28, 0.42], [1.9, 0.3], [-1.9, 0.3]];
      const cabin = [[-1.75, 1.08], [-1.45, 1.66], [-0.2, 1.72], [0.35, 1.62], [1.05, 1.05]];
      skin(body, colour); skin(cabin, colour);
      for (const s of [-1, 1]) {
        side(s, body, colour); side(s, cabin, colour);
        side(s * 1.006, [[-1.55, 1.14], [-1.36, 1.56], [-0.55, 1.6], [-0.55, 1.14]], '#43535f');
        side(s * 1.006, [[-0.45, 1.14], [-0.45, 1.6], [0.25, 1.53], [0.82, 1.12]], '#43535f');
        for (const v of [-1.45, 1.5]) {
          for (const [radius, deep2, c] of [[0.36, 0.12, '#26262a'], [0.21, 0.14, '#b9bcbf'], [0.06, 0.155, '#6d7074']]) {
            const rim = (d) => Array.from({ length: 18 }, (_, i) => { const t = (i / 18) * 6.2832; return { p: F.V(a + s * (wide / 2 - 0.1 + d), o + v + Math.cos(t) * radius, 0.36 + Math.sin(t) * radius), n: [0, Math.sin(t), Math.cos(t)] }; });
            b.loft([rim(0), rim(deep2)], c, { inked: [1], caps: true });
          }
        }
      }
      F.face([[a - 0.82, o + 1.045, 1.09], [a + 0.82, o + 1.045, 1.09], [a + 0.78, o + 0.4, 1.6], [a - 0.78, o + 0.4, 1.6]], '#43535f');
      for (const s of [-1, 1]) {
        F.box(a + s * 0.62 - 0.2, o + 2.26, a + s * 0.62 + 0.2, o + 2.32, 0.66, 0.8, '#f2f0e4', { mat: 'gloss' });
        F.box(a + s * 0.66 - 0.16, o - 2.31, a + s * 0.66 + 0.16, o - 2.25, 0.78, 0.96, '#9b2f2a', { mat: 'gloss' });
        F.box(a + s * (wide / 2 + 0.02) - 0.08, o + 0.72, a + s * (wide / 2 + 0.02) + 0.08, o + 0.86, 1.1, 1.24, colour);
      }
    };
    const cart = (F, a, o, colour) => {
      F.box(a - 0.3, o - 0.34, a + 0.3, o + 0.34, 0.1, 1.05, colour);
      F.box(a - 0.33, o - 0.37, a + 0.33, o + 0.37, 1.05, 1.12, colour);
      F.box(a - 0.3, o - 0.45, a + 0.3, o - 0.37, 1.02, 1.08, '#2e2c2a');
      for (const s of [-1, 1]) post(F, a + s * 0.27, o - 0.34, 0.09, 0, 0.18, '#2e2c2a');
    };
    const lamp = (F, a, o) => {
      post(F, a, o, 0.13, 0, 0.3, '#8f9396', 'metal');
      post(F, a, o, 0.065, 0.3, 5.6, '#5c6064', 'metal');
      limb(F.V(a, o, 5.5), F.V(a, o + 1.1, 5.85), 0.06, '#5c6064');
      F.box(a - 0.17, o + 0.95, a + 0.17, o + 1.45, 5.78, 5.92, '#44474a');
      F.box(a - 0.12, o + 1.02, a + 0.12, o + 1.38, 5.75, 5.78, '#f4e3b0', { mat: 'gloss' });
    };
    const hydrant = (F, a, o) => {
      post(F, a, o, 0.17, 0, 0.08, '#c23b2c'); post(F, a, o, 0.12, 0.08, 0.62, '#c23b2c'); post(F, a, o, 0.15, 0.62, 0.68, '#c23b2c');
      blob(F, a, o, 0.72, 0.12, 0.09, '#d9d4c7', { rough: 0, rows: 5 });
      for (const s of [-1, 1]) F.box(a + s * 0.1, o - 0.05, a + s * 0.19, o + 0.05, 0.4, 0.5, '#d9d4c7');
    };
    /* A community mailbox on its pad, as on every new Canadian street. */
    const mailbox = (F, a, o) => {
      F.box(a - 0.75, o - 0.45, a + 0.75, o + 0.45, 0, 0.1, '#c4c1ba', { mat: 'paving' });
      for (const s of [-0.35, 0.35]) {
        for (const p of [-0.12, 0.12]) post(F, a + s + p, o, 0.025, 0.1, 0.55, '#8f9396', 'metal');
        F.box(a + s - 0.28, o - 0.2, a + s + 0.28, o + 0.2, 0.55, 1.62, '#7d8489', { mat: 'metal' });
        F.box(a + s - 0.3, o - 0.22, a + s + 0.3, o + 0.22, 1.62, 1.7, '#5c6064');
        for (let y = 0.68; y < 1.55; y += 0.17) F.line([a + s - 0.26, o + 0.205, y], [a + s + 0.26, o + 0.205, y]);
        F.line([a + s, o + 0.205, 0.68], [a + s, o + 0.205, 1.53]);
      }
    };

    /* ----- where this house's own walk and drive go ----- */
    const drive = plot.garage ? { a: plot.garage.u, from: plot.garage.v + 0.1, wide: Math.max(3.2, plot.garage.wide + 0.6) } : null;
    const walkAt = plot.entry ? { a: plot.entry.u, from: plot.entry.v + 0.1 } : { a: drive ? Math.min(hw - 0.8, Math.max(-hw + 0.8, -drive.a)) : 0, from: 0 };

    const stripes = (F, a0, o0, a1, o1, one, two, step = 0.7) => {
      for (let a = a0, i = 0; a < a1 - 0.01; a += step, i++) ground(F, a, o0, Math.min(a1, a + step), o1, i % 2 ? one : two, 0.02, 'lawn');
    };
    /* Loose tufts, so grass seen close is not a flat sheet. */
    const tufts = (F, a0, o0, a1, o1, n, colours, tall = 0.09, skip = null) => {
      for (let i = 0; i < n; i++) {
        const a = between(a0, a1), o = between(o0, o1);
        if (a > -hw - 0.1 && a < hw + 0.1 && o > -depth - 0.1 && o < 0.1) continue;
        if (skip && skip(a, o)) continue;
        const colour = colours[Math.floor(rand() * colours.length)];
        for (let k = 0; k < 3; k++) {
          const t = rand() * 6.2832, lean = between(0.02, 0.07), h = between(tall * 0.6, tall * 1.4);
          b.quad([F.V(a - 0.012, o, 0.02), F.V(a + 0.012, o, 0.02), F.V(a + Math.cos(t) * lean, o + Math.sin(t) * lean, h)], colour, 1, false, false, 'leaves'); // shaded as foliage, so no dark edge is drawn round each
        }
      }
    };

    /* ----- the neighbourhood, built or half built ----- */
    const WALK = 8.2, WALK_WIDE = 1.5, CURB = WALK + WALK_WIDE + 1.7, ROAD = 9.4, FAR = CURB + ROAD;
    const BACK = -depth - 9;
    const lotHalf = hw + 1.8, next = (s) => s * (lotHalf + 5.2);
    const REACH = lotHalf + 34;

    const streetBed = () => {
      const road = winter ? '#8d9096' : '#64666a', walk = winter ? '#dfe1e4' : '#cbc8c0';
      ground(Y, -REACH, CURB, REACH, FAR, road, 0.012, 'asphalt');
      for (const o of [CURB, FAR]) Y.box(-REACH, o - 0.12, REACH, o + 0.12, 0, 0.13, '#bbb8b0', { mat: 'paving' });
      for (let a = -REACH; a < REACH; a += 6) Y.box(a, CURB + ROAD / 2 - 0.06, a + 3, CURB + ROAD / 2 + 0.06, 0.012, 0.018, '#d9b343', { bare: true });
      for (const o of [WALK, FAR + 1.8]) {
        ground(Y, -REACH, o, REACH, o + WALK_WIDE, walk, 0.035, 'paving');
        for (let a = -REACH; a <= REACH; a += 1.5) Y.line([a, o, 0.037], [a, o + WALK_WIDE, 0.037]);
        for (const e of [o, o + WALK_WIDE]) Y.line([-REACH, e, 0.037], [REACH, e, 0.037]);
      }
      // a storm drain in the gutter and a manhole in the road
      for (const a of [-11, 13]) { Y.box(a, CURB + 0.14, a + 0.7, CURB + 0.56, 0.012, 0.018, '#3f4042'); for (let s = 0.09; s < 0.7; s += 0.11) Y.line([a + s, CURB + 0.16, 0.02], [a + s, CURB + 0.54, 0.02]); }
      b.prism(ring(Y, 4, CURB + 2.4, 0.42, 20), G + 0.012, G + 0.02, '#54565a', { flat: true, mat: 'metal' });
    };

    /* Concrete broom-finished, with its control joints. */
    const slab = (F, a0, o0, a1, o1, y = 0.03) => {
      ground(F, a0, o0, a1, o1, winter ? '#d5d7da' : '#c6c3bc', y, 'paving');
      const n = Math.max(1, Math.round((o1 - o0) / 2.6));
      for (let i = 0; i <= n; i++) F.line([a0, o0 + ((o1 - o0) * i) / n, y + 0.002], [a1, o0 + ((o1 - o0) * i) / n, y + 0.002]);
      for (const a of [a0, a1]) F.line([a, o0, y + 0.002], [a, o1, y + 0.002]);
      if (a1 - a0 > 4) F.line([(a0 + a1) / 2, o0, y + 0.002], [(a0 + a1) / 2, o1, y + 0.002]);
    };

    const neighbourhood = (stage) => {
      const built = stage === 'done';
      const grass = winter ? ['#eef1f4', '#e8ecf0'] : ['#8ea965', '#98b36f'];
      const earth = ['#a08869', '#97805f'];
      const yard = built ? grass : earth;
      streetBed();
      // lawns, or graded earth
      const lay = (a0, o0, a1, o1) => { if (built) stripes(Y, a0, o0, a1, o1, ...yard); else ground(Y, a0, o0, a1, o1, yard[0], 0.02, 'dirt'); };
      lay(-REACH, BACK - 24, REACH, WALK);
      ground(Y, -REACH, WALK + WALK_WIDE, REACH, CURB - 0.12, built ? grass[1] : earth[1], 0.022, built ? 'lawn' : 'dirt');
      ground(Y, -REACH, FAR + 0.12, REACH, FAR + 1.8, built ? grass[1] : earth[1], 0.022, built ? 'lawn' : 'dirt');
      ground(Y, -REACH, FAR + 3.3, REACH, FAR + 30, yard[0], 0.02, built ? 'lawn' : 'dirt');

      // blades standing up out of this lot's lawn, clear of the paving
      if (built && !winter) tufts(Y, -lotHalf, 0.1, lotHalf, WALK - 0.1, 1100, ['#93b062', '#a9c270', '#7f9d52', '#b7c27c'], 0.065,
        (a) => Math.abs(a - walkAt.a) < 0.75 || (drive && Math.abs(a - drive.a) < drive.wide / 2 + 0.08));

      // this house: its walk, its drive and the planting along the front
      const w = walkAt;
      slab(Y, w.a - 0.62, w.from, w.a + 0.62, WALK);
      if (drive) slab(Y, drive.a - drive.wide / 2, drive.from, drive.a + drive.wide / 2, CURB - 0.12, 0.036);
      if (built) {
        const clear = (a) => Math.abs(a - w.a) > 1.1 && !(drive && Math.abs(a - drive.a) < drive.wide / 2 + 0.5);
        for (let a = -hw + 0.5; a < hw - 0.3; a += 0.85) if (clear(a)) { ground(Y, a - 0.43, 0.02, a + 0.43, 0.95, winter ? '#e3e7eb' : '#7a5a46', 0.03, 'dirt'); shrub(Y, a, 0.5, between(0.24, 0.38)); }
        for (const a of [-lotHalf + 1.2, lotHalf - 1.2]) if (clear(a)) tree(Y, a, 4.4, between(3.4, 4.2));
        for (let a = -REACH + 5; a < REACH; a += 9.5) {
          if (!(drive && Math.abs(a - drive.a) < drive.wide / 2 + 0.8) && Math.abs(a - w.a) > 1.2) tree(Y, a, WALK + WALK_WIDE + 0.8, between(3.2, 3.9), '#6c8548');
          tree(Y, a + 4, FAR + 0.95, between(3.2, 3.9), '#6c8548');
        }
        tufts(Y, -lotHalf, BACK, lotHalf, WALK, 260, winter ? ['#b9ad8c'] : ['#7f9b57', '#a3bd78', '#6f8a4c'], winter ? 0.06 : 0.08);
        fence(Y, -lotHalf, BACK, lotHalf, BACK);
        for (const s of [-1, 1]) fence(Y, s * lotHalf, BACK, s * lotHalf, -depth * 0.35);
        lamp(Y, -lotHalf - 0.3, CURB - 0.8); lamp(Y, lotHalf + 19, CURB - 0.8);
        hydrant(Y, lotHalf + 0.9, CURB - 0.7);
        mailbox(Y, -lotHalf - 12, WALK + WALK_WIDE + 0.9);
        cart(Y, hw + 0.9, -1.2, '#3b4a3e'); cart(Y, hw + 0.9, -2.2, '#3f5c7a');
      }
      // the houses beside, across the road and over the back fence
      const stages = built ? ['done', 'done', 'done', 'done', 'done'] : ['wrap', 'ply', 'done', 'wrap', 'ply'];
      let n = 0;
      const lot = (F, mirrored, opts = {}) => {
        const state = opts.stage || stages[n++ % stages.length];
        house(F, { mirrored, stage: state, ...opts });
        const ga = (mirrored ? -1 : 1) * 1.9;
        if (!opts.simple) {
          slab(F, ga - 2.55, 1.52, ga + 2.55, WALK, 0.028);
          slab(F, (mirrored ? 1 : -1) * 3.1 - 0.55, 1.8, (mirrored ? 1 : -1) * 3.1 + 0.55, WALK, 0.03);
          if (built) {
            const s = mirrored ? 1 : -1;
            for (const a of [s * 1.5, s * 4.5]) shrub(F, a, 2.3, between(0.28, 0.42));
            tree(F, s * 1.6, 5.2, between(3.2, 4.4));
          }
        }
      };
      lot(Y.sub(next(1), -0.4, 1, 0), false, { stage: built ? 'done' : 'wrap' });
      lot(Y.sub(next(-1), -0.4, 1, 0), true, { stage: built ? 'done' : 'ply' });
      for (const s of [-1, 1]) lot(Y.sub(s * (lotHalf + 16.6), -0.4, 1, 0), s < 0);
      for (let i = -2; i <= 2; i++) lot(Y.sub(i * 11.4 + 1.5, FAR + 11, -1, 0), i % 2 === 0);
      for (let i = -2; i <= 2; i++) house(Y.sub(i * 11.4, BACK - 13, -1, 0), { mirrored: i % 2 !== 0, stage: built ? 'done' : 'ply', simple: true, deep: 10 });
      if (built) {
        if (!winter) car(Y, next(1) + 1.9, 4.4, '#8d2f2a');
        car(Y.sub(-lotHalf - 3, CURB + 1.4, 0, 1), 0, 0, '#40566b');
        car(Y.sub(lotHalf + 8, FAR - 1.4, 0, -1), 0, 0, '#d9d7d0');
      }
      if (winter) {
        // banks of ploughed snow along both gutters, and ruts down the road
        for (let a = -REACH; a < REACH; a += 1.5) {
          if (Math.abs(a - walkAt.a) > 1.4 && !(drive && Math.abs(a - drive.a) < drive.wide / 2 + 0.8)) blob(Y, a, CURB - 0.35, 0.14, 0.9, between(0.2, 0.34), '#f1f4f7', { rows: 5, around: 10 });
          blob(Y, a + 0.7, FAR + 0.4, 0.14, 0.9, between(0.2, 0.34), '#f1f4f7', { rows: 5, around: 10 });
        }
        for (const o of [CURB + 2, CURB + 3.6, CURB + 5.8, CURB + 7.4]) Y.line([-REACH, o, 0.016], [REACH, o, 0.016]);
      }
    };

    const building = () => {
      neighbourhood('wrap');
      // ruts left by machines, heaps of earth and gravel
      for (let i = 0; i < 26; i++) {
        const a = between(-REACH + 4, REACH - 4), o = rand() < 0.5 ? between(1.5, 7.5) : between(BACK - 2, -depth - 1.5), long = between(2, 6), turn = between(-0.5, 0.5);
        for (const s of [-0.55, 0.55]) for (let t = 0; t < long; t += 0.28) Y.line([a + t, o + s + t * turn, 0.024], [a + t + 0.12, o + s + (t + 0.12) * turn, 0.024]);
      }
      const heap = (a, o, size, colour) => {
        blob(Y, a, o, size * 0.18, size, size * 0.62, colour, { mat: winter ? 'snow' : 'dirt', rough: 0.22, rows: 8, around: 20 });
        for (let i = 0; i < 18; i++) blob(Y, a + between(-1, 1) * size * 1.2, o + between(-1, 1) * size * 1.2, 0.05, between(0.06, 0.16), 0.08, colour, { rows: 4, around: 7, rough: 0.3 });
      };
      heap(-hw - 3.2, BACK + 3, 2.1, '#8a7157'); heap(hw + 2.6, BACK + 2, 1.4, '#a8a39a'); heap(-lotHalf - 17, 5, 1.8, '#8a7157');
      // the orange safety fence along the front
      for (let a = -lotHalf; a <= lotHalf; a += 2) {
        if (Math.abs(a - walkAt.a) < 1.6 || (drive && Math.abs(a - drive.a) < drive.wide / 2 + 1)) continue;
        post(Y, a, WALK - 0.4, 0.03, 0, 1.15, '#7b6450');
        for (const y of [0.25, 0.45, 0.65, 0.85, 1.0]) Y.box(a, WALK - 0.415, a + 1.9, WALK - 0.385, y, y + 0.07, '#e8742c', { quiet: true });
      }
      // lumber on blocks, a pallet of concrete block, a skip and a portable toilet
      const L = Y.sub(hw + 3.4, 2.4, 1, 0);
      for (const s of [-1.1, 1.1]) L.box(s - 0.06, -0.55, s + 0.06, 0.55, 0, 0.12, '#8a6844');
      for (let y = 0.12, row = 0; y < 0.62; y += 0.09, row++) for (let o = -0.5; o < 0.45; o += 0.1) L.box(-1.6 + between(-0.08, 0.08), o, 1.6 + between(-0.08, 0.08), o + 0.092, y, y + 0.085, row % 2 ? '#d9bb85' : '#cfae74', { mat: 'grain', quiet: true });
      const K = Y.sub(-hw - 3, 3.4, 1, 0);
      K.box(-0.65, -0.55, 0.65, 0.55, 0, 0.14, '#9a7650');
      for (let y = 0.14; y < 1.1; y += 0.2) for (let a = -0.6; a < 0.5; a += 0.4) for (let o = -0.5; o < 0.4; o += 0.24) K.box(a, o, a + 0.38, o + 0.22, y, y + 0.19, '#a9a69f', { mat: 'slab' });
      const D = Y.sub(lotHalf + 17, 4.5, 1, 0);
      D.box(-2.2, -1.1, 2.2, 1.1, 0.25, 0.4, '#3f6b52');
      for (const o of [-1.1, 1.0]) D.box(-2.2, o, 2.2, o + 0.1, 0.4, 1.6, '#3f6b52');
      for (const a of [-2.2, 2.1]) D.box(a, -1.1, a + 0.1, 1.1, 0.4, 1.6, '#3f6b52');
      for (let a = -1.6; a < 2; a += 0.6) for (const o of [-1.13, 1.1]) D.box(a, o, a + 0.08, o + 0.03, 0.4, 1.6, '#356046');
      for (let i = 0; i < 22; i++) { const p = D.V(between(-1.8, 1.4), between(-0.8, 0.8), between(0.5, 1.4)); limb(p, [p[0] + between(-0.7, 0.7), p[1] + between(-0.15, 0.25), p[2] + between(-0.7, 0.7)], 0.06, '#c9a878'); }
      const T = Y.sub(-lotHalf - 2.4, 5.5, 1, 0);
      T.box(-0.6, -0.6, 0.6, 0.6, 0, 2.2, '#2f6f9f'); T.box(-0.64, -0.64, 0.64, 0.64, 2.2, 2.32, '#e9e7e0');
      T.box(-0.4, 0.6, 0.4, 0.63, 0.1, 2.0, '#3a7fb0'); T.box(0.24, 0.63, 0.3, 0.66, 1.0, 1.12, '#e9e7e0'); post(T, 0.4, -0.4, 0.06, 2.32, 2.7, '#2e2c2a');
      // a skid steer left where it stopped
      const S = Y.sub(hw + 3.6, BACK + 6.5, 0.8, 0.6);
      for (const s of [-0.75, 0.75]) {
        for (const o of [-0.65, 0.65]) post(S, s, o, 0.3, 0, 0.5, '#26262a');
        S.box(s - 0.17, -1.0, s + 0.17, 1.0, 0.18, 0.55, '#2e2c2a');
      }
      S.box(-0.58, -1.0, 0.58, 0.85, 0.42, 1.0, '#e6a623');
      for (const s of [-0.55, 0.49]) for (const o of [-0.45, 0.6]) S.box(s, o, s + 0.06, o + 0.06, 1.0, 2.0, '#2e2c2a');
      S.box(-0.6, -0.5, 0.6, 0.7, 2.0, 2.08, '#e6a623');
      for (const s of [-0.68, 0.62]) limb(S.V(s, -0.8, 1.35), S.V(s, 1.45, 0.4), 0.13, '#e6a623');
      S.box(-0.95, 1.35, 0.95, 1.9, 0.04, 0.12, '#3f4042'); S.box(-0.95, 1.33, 0.95, 1.42, 0.12, 0.55, '#3f4042');
    };

    const acreage = () => {
      const meadow = ['#93a862', '#9db06a'];
      for (let a = -70; a < 70; a += 5) ground(Y, a, -depth - 60, a + 5, 26, meadow[Math.abs(Math.round(a / 5)) % 2], 0.02, 'lawn');
      stripes(Y, -hw - 8, -depth - 8, hw + 8, 8, '#8ea965', '#98b36f');
      tufts(Y, -hw - 14, -depth - 14, hw + 14, 16, 900, ['#7f9b57', '#b9b672', '#6f8a4c', '#c6b97a'], 0.17, (a, o) => o > 0 && Math.abs(a - (drive ? drive.a : walkAt.a)) < (drive ? drive.wide : 3.2) / 2 + 0.1);
      // fields to the horizon: canola in flower and ripening wheat
      ground(Y, -110, 26, -14, 120, '#d8c04a', 0.015, 'field'); ground(Y, -12, 26, 110, 120, '#cdb06a', 0.015, 'field');
      ground(Y, -110, -depth - 130, 110, -depth - 60, '#b7a266', 0.015, 'field');
      // gravel drive out to the range road
      const a = drive ? drive.a : walkAt.a, from = drive ? drive.from : walkAt.from, wide = drive ? drive.wide : 3.2;
      ground(Y, a - wide / 2, from, a + wide / 2, 24, '#bdb3a0', 0.035, 'gravel');
      ground(Y, -70, 22, 70, 27, '#b3a892', 0.036, 'gravel');
      for (let i = 0; i < 700; i++) { const o = between(from, 26), x = o > 22 ? between(-30, 30) : a + between(-wide / 2, wide / 2); Y.box(x, o, x + between(0.03, 0.08), o + between(0.03, 0.08), 0.035, 0.05, rand() < 0.5 ? '#a89e8c' : '#d0c7b5', { bare: true }); }
      // a post and rail fence along the road, open at the drive
      for (let x = -44; x < 44; x += 2.6) {
        if (Math.abs(x + 1.3 - a) < wide / 2 + 2) continue;
        post(Y, x, 19.5, 0.08, 0, 1.25, '#8a6844', 'grain');
        for (const y of [0.45, 0.8, 1.1]) limb(Y.V(x, 19.5, y), Y.V(x + 2.6, 19.5, y + between(-0.02, 0.02)), 0.08, '#9a7650');
      }
      // the windbreak: two rows of spruce behind and one up the side, poplars out front
      for (let x = -30; x <= 30; x += 3.4) { spruce(Y, x + between(-0.6, 0.6), -depth - 19, between(6, 9)); spruce(Y, x + 1.7 + between(-0.6, 0.6), -depth - 23.5, between(6, 9)); }
      for (let o = -depth - 15; o < 8; o += 3.6) spruce(Y, -hw - 19 + between(-0.7, 0.7), o, between(5, 8.5));
      for (let x = -34; x < 40; x += 7) if (Math.abs(x - a) > wide + 2) tree(Y, x, 17, between(4.5, 6), '#7f9350');
      for (const [x, o] of [[-hw - 3, 2], [hw + 3.5, -2], [hw + 6, 7]]) tree(Y, x, o, between(3.8, 5));
      for (let x = -hw + 0.5; x < hw - 0.3; x += 0.9) if (Math.abs(x - walkAt.a) > 1.1 && !(drive && Math.abs(x - drive.a) < drive.wide / 2 + 0.5)) shrub(Y, x, 0.55, between(0.25, 0.4));
      // a red barn with its gambrel roof
      const B = Y.sub(hw + 22, -depth - 4, 0, -1);
      B.box(-5, -12, 5, 0, 0, 4, '#99443a');
      for (let x = -4.7; x < 5; x += 0.34) B.line([x, 0.004, 0], [x, 0.004, 4]);
      const profile = [[-5.4, 3.9], [-3.6, 6.3], [0, 7.4], [3.6, 6.3], [5.4, 3.9]];
      for (let i = 0; i + 1 < profile.length; i++) {
        const [p, y0] = profile[i], [q, y1] = profile[i + 1];
        B.face([[p, 0.4, y0], [q, 0.4, y1], [q, -12.4, y1], [p, -12.4, y0]], '#8b9096');
        for (let o = -12; o < 0.4; o += 0.6) B.line([p, o, y0 + 0.01], [q, o, y1 + 0.01]);
      }
      for (const o of [0, -12]) B.face([[-5, o, 4], [5, o, 4], [3.6, o, 6.2], [0, o, 7.3], [-3.6, o, 6.2]], '#99443a');
      for (const s of [-1.55, 0.05]) {
        B.box(s, 0, s + 1.5, 0.07, 0, 3.1, '#8a3b32');
        for (const [p, q] of [[[s, 0.1], [s + 1.5, 3.1]], [[s, 3.1], [s + 1.5, 0.1]]]) limb(B.V(p[0], 0.09, p[1]), B.V(q[0], 0.09, q[1]), 0.1, '#f3f1ea');
        for (const [x0, x1, y0, y1] of [[s, s + 0.12, 0, 3.1], [s + 1.38, s + 1.5, 0, 3.1], [s, s + 1.5, 0, 0.14], [s, s + 1.5, 2.96, 3.1]]) B.box(x0, 0.07, x1, 0.11, y0, y1, '#f3f1ea');
      }
      pane(B, 0, 4.7, 1.2, 1.0, 0);
      // round bales waiting in the field
      for (const [x, o] of [[-24, 9], [-27, 3], [-22, -3], [hw + 17, 11], [hw + 24, 6]]) {
        const rim = (d, radius) => Array.from({ length: 20 }, (_, i) => { const t = (i / 20) * 6.2832; return { p: Y.V(x + d, o + Math.cos(t) * radius, 0.7 + Math.sin(t) * radius), n: [0, Math.sin(t), Math.cos(t)] }; });
        b.loft([rim(0, 0.68), rim(0.1, 0.74), rim(1.2, 0.74), rim(1.3, 0.68)], '#cbb066', { inked: [0, 3], caps: true });
        for (const radius of [0.5, 0.32, 0.14]) for (const d of [-0.004, 1.304]) rim(d, radius).forEach((v, i, all) => b.stroke(v.p, all[(i + 1) % all.length].p));
      }
    };

    const industrial = () => {
      ground(Y, -80, -depth - 70, 80, 9, '#b4ada0', 0.02, 'gravel');
      ground(Y, -80, 9, 80, 19, '#66686c', 0.022, 'asphalt');
      ground(Y, -80, 19, 80, 70, '#aaa396', 0.02, 'gravel');
      for (let x = -70; x < 70; x += 6) Y.box(x, 13.94, x + 3, 14.06, 0.022, 0.028, '#d9b343', { bare: true });
      for (let i = 0; i < 900; i++) { const x = between(-30, 30), o = between(-depth - 25, 8.6); if (x > -hw - 0.2 && x < hw + 0.2 && o > -depth - 0.2 && o < 0.2) continue; Y.box(x, o, x + between(0.04, 0.11), o + between(0.04, 0.11), 0.02, 0.04, rand() < 0.5 ? '#948d81' : '#cac3b6', { bare: true }); }
      slab(Y, (drive ? drive.a : walkAt.a) - 2, drive ? drive.from : walkAt.from, (drive ? drive.a : walkAt.a) + 2, 9);
      // warehouses in ribbed steel, with roll-up doors and loading docks
      const shed = (F, wide, deep, high, colour, doors) => {
        F.box(-wide / 2, -deep, wide / 2, 0, 0, high, colour, { mat: 'metal' });
        for (let x = -wide / 2 + 0.4; x < wide / 2; x += 0.4) F.line([x, 0.004, 0.1], [x, 0.004, high - 0.5]);
        for (const s of [-wide / 2 - 0.004, wide / 2 + 0.004]) for (let o = -deep + 0.4; o < 0; o += 0.4) F.line([s, o, 0.1], [s, o, high - 0.5]);
        F.box(-wide / 2 - 0.1, -deep - 0.1, wide / 2 + 0.1, 0.1, high - 0.45, high, '#3f5c7a');
        for (let i = 0; i < doors; i++) {
          const x = -wide / 2 + 3 + i * ((wide - 6) / Math.max(1, doors - 1));
          F.box(x - 1.7, 0, x + 1.7, 0.08, 1.1, 4.3, '#e2dfd8');
          F.box(x - 1.5, 0.08, x + 1.5, 0.1, 1.1, 4.1, '#c8c6c0');
          for (let y = 1.3; y < 4.1; y += 0.22) F.line([x - 1.5, 0.104, y], [x + 1.5, 0.104, y]);
          F.box(x - 1.8, 0, x + 1.8, 0.5, 0, 1.1, '#9b978e', { mat: 'slab' });
          for (const s of [-1.2, 1.05]) F.box(x + s, 0.5, x + s + 0.15, 0.62, 0.7, 1.08, '#26262a');
        }
        for (let x = -wide / 2 + 3; x < wide / 2 - 2; x += 6) for (let o = -deep + 3; o < -2; o += 6) F.box(x, o, x + 1.6, o + 1.2, high, high + 0.6, '#b9bcbf', { mat: 'metal' });
      };
      shed(Y.sub(-hw - 24, -depth - 10, 1, 0), 26, 18, 7.5, '#c9ccce', 4);
      shed(Y.sub(hw + 26, -depth - 16, 1, 0), 30, 20, 8.5, '#b9b2a4', 5);
      shed(Y.sub(8, 38, -1, 0), 40, 22, 7, '#d3d0c8', 6);
      // shipping containers, corrugated, some stacked
      const container = (F, y, colour) => {
        F.box(-3.05, -1.22, 3.05, 1.22, y, y + 2.59, colour, { mat: 'metal' });
        for (let x = -2.9; x < 3; x += 0.24) for (const o of [-1.224, 1.224]) F.line([x, o, y + 0.15], [x, o, y + 2.44]);
        for (const x of [-3.05, 2.93]) for (const o of [-1.22, 1.1]) F.box(x, o, x + 0.12, o + 0.12, y - 0.005, y + 2.6, '#3f4042');
        for (const o of [-0.6, -0.2, 0.2, 0.6]) limb(F.V(3.07, o, y + 0.2), F.V(3.07, o, y + 2.4), 0.04, '#9a9da0');
      };
      const C1 = Y.sub(hw + 9, -6, 0, 1);
      container(C1, 0.02, '#9b4a34'); container(C1, 2.62, '#2f6f9f'); container(Y.sub(hw + 12.2, -5.4, 0, 1), 0.02, '#46694f');
      // chain link fence along the road
      for (let x = -34; x <= 34; x += 2.4) {
        if (Math.abs(x - (drive ? drive.a : walkAt.a)) < 3.6) continue;
        post(Y, x, 8, 0.035, 0, 2.1, '#8f9396', 'metal');
        for (const y of [0.1, 2.02]) limb(Y.V(x, 8, y), Y.V(x + 2.4, 8, y), 0.03, '#8f9396');
        for (let s = -1.8; s < 2.4; s += 0.8) {
          for (const way of [1, -1]) {
            const x0 = Math.max(0, way > 0 ? s : 2.4 - s - 1.9), x1 = Math.min(2.4, way > 0 ? s + 1.9 : 2.4 - s);
            if (x1 - x0 < 0.05) continue;
            const at = (p) => 0.1 + Math.max(0, Math.min(1.9, way > 0 ? p - s : 2.4 - s - p));
            Y.line([x + x0, 8, at(x0)], [x + x1, 8, at(x1)]);
          }
        }
      }
      // tall stacks far off, steel tanks and a row of pallets
      for (const [x, o, h] of [[-48, -depth - 48, 24], [-42, -depth - 52, 30]]) { post(Y, x, o, 1.3, 0, h, '#c9b49a'); for (const y of [h - 4, h - 2]) post(Y, x, o, 1.36, y, y + 0.8, '#9b4a34'); for (let i = 0; i < 5; i++) blob(Y, x + i * 1.6, o, h + 2 + i * 1.3, 1.4 + i * 0.5, 1.1 + i * 0.35, '#e8e8e6', { rough: 0.2 }); }
      for (const x of [34, 41]) { post(Y, x, -depth - 40, 2.8, 0, 6, '#dcdedf', 'metal'); blob(Y, x, -depth - 40, 6, 2.8, 0.7, '#dcdedf', { rough: 0, around: 24 }); }
      for (let x = -hw - 9; x < -hw - 3; x += 1.35) for (let y = 0.02; y < 0.02 + 0.16 * Math.floor(between(2, 6)); y += 0.16) {
        for (let s = 0; s < 1.1; s += 0.22) Y.box(x + s, -4, x + s + 0.15, -2.9, y + 0.11, y + 0.14, '#b9986f', { quiet: true });
        for (const o of [-4, -3.5, -3.0]) Y.box(x, o, x + 1.03, o + 0.1, y, y + 0.11, '#9a7650', { quiet: true });
      }
    };

    ({ street: () => neighbourhood('done'), winter: () => neighbourhood('done'), build: building, acreage, industrial }[kind] || (() => {}))();
  }

  const kept = new Map();
  /* The surroundings of the ground floor `elements`, the yard's surface at height `level`, as the lists a mesh is
     made of, or null for plain ground. */
  function make(elements, kind, level, { builder, cut }) {
    if (kind === 'none' || !KINDS.some(([k]) => k === kind)) return null;
    const plot = plotOf(elements);
    if (!plot) return null;
    const key = JSON.stringify([kind, level, plot]);
    if (!kept.has(key)) {
      const b = builder();
      draw(b, plot, kind, level, cut);
      if (kept.size > 3) kept.clear();
      kept.set(key, { land: [1, 3, 5].map((i) => parseInt(LAND[kind].slice(i, i + 2), 16) / 255), solid: b.solid.packed(), clear: b.clear.packed(), lines: b.lines.packed(), clearLines: b.clearLines.packed(), trimLines: b.trimLines.packed() });
    }
    return kept.get(key);
  }

  const Site = { make, plotOf, KINDS, DEFAULT };
  if (node) module.exports = Site;
  else root.Site = Site;
})(this);
