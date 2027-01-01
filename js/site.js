/* What stands around the house in the 3D view: the ground, the street and the neighbours. Everything is laid out
   in a frame where u runs across the front of the house and v runs out from it, so the front of the house faces
   the street whichever way the plan was drawn. Built once for a given house outline and kept. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && module.exports;
  const M = node ? require('./model.js') : root.Model;

  const KINDS = [['street', 'Homes with front garages'], ['lane', 'Homes with back lane garages'], ['duplex', 'Duplexes'], ['town', 'Townhouses'],
    ['acreage', 'Acreage in the country'], ['industrial', 'Industrial land'], ['none', 'Plain ground']];
  const SEASONS = [['summer', 'Summer'], ['winter', 'Winter'], ['build', 'Still being built']];
  const DEFAULT = 'street';
  const HOMES = ['street', 'lane', 'duplex', 'town']; // the kinds that can be seen half built
  // the colour the country carries on in, past what is drawn
  const LAND = { street: '#95ad6d', lane: '#95ad6d', duplex: '#95ad6d', town: '#95ad6d', acreage: '#99a866', industrial: '#aea799', winter: '#e3e8ef', build: '#a3896a' };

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

  function draw(b, plot, kind, season, G, cut) {
    let seed = 20261230;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const between = (a, z) => a + rand() * (z - a);
    const winter = season === 'winter';

    /* A frame of its own: `a` across, `o` out from its front, `y` up. */
    const frame = (ox, oy, ax, ay, fx, fy) => {
      const P = (a, o) => ({ x: ox + ax * a + fx * o, y: oy + ay * a + fy * o });
      const V = (a, o, y) => { const p = P(a, o); return [p.x, G + y, p.y]; };
      const rect = (a0, o0, a1, o1) => [P(a0, o0), P(a1, o0), P(a1, o1), P(a0, o1)];
      const box = (a0, o0, a1, o1, y0, y1, colour, options = {}) => b.prism(rect(Math.min(a0, a1), Math.min(o0, o1), Math.max(a0, a1), Math.max(o0, o1)), G + y0, G + y1, colour, { flat: true, ...options });
      const face = (pts, colour, inked = true, mat) => b.quad(pts.map((p) => V(...p)), colour, 1, true, inked, mat);
      const line = (p, q, colour = '#6f6b64', wide = 0.014) => limb(V(...p), V(...q), wide, colour);
      const sub = (a, o, na, no) => frame(P(a, o).x, P(a, o).y, ax * na + fx * no, ay * na + fy * no, -ax * no + fx * na, -ay * no + fy * na);
      const dir = (na, no, ny = 0) => [ax * na + fx * no, ny, ay * na + fy * no]; // a direction in this frame, in space
      return { P, V, rect, box, face, line, sub, dir };
    };
    const { f, r, cu, v0 } = plot;
    const origin = { x: r.x * cu + f.x * v0, y: r.y * cu + f.y * v0 };
    const Y = frame(origin.x, origin.y, r.x, r.y, f.x, f.y);
    const hw = plot.w / 2, depth = plot.d;

    /* Ground laid flat, `y` above the yard, never covering the floors of the house itself. */
    const ground = (F, a0, o0, a1, o1, colour, y = 0.02, mat) => {
      const poly = F.rect(a0, o0, a1, o1);
      const snowed = winter && (mat === 'lawn' || mat === 'dirt' || mat === 'field' || mat === 'gravel'); // whatever the frost lies on
      const finish = snowed ? 'snow' : mat;
      if (snowed) colour = '#e6eaf0';
      const pieces = plot.rooms.length ? cut(poly, plot.rooms) : null;
      for (const piece of pieces || [poly]) b.prism(piece, G + y - 0.0003, G + y, colour, { flat: true, bare: true, mat: finish });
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

    /* A tapering length of trunk or bough from p to q, its bark furrowed. */
    const bough = (p, q, r0, r1, colour = '#73604d', sides = 6) => {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1;
      const u = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [-d[2] / Math.hypot(d[0], d[2]), 0, d[0] / Math.hypot(d[0], d[2])];
      const w = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l];
      const rim = (c, radius) => Array.from({ length: sides }, (_, i) => {
        const t = (i / sides) * 6.2832, n = [0, 1, 2].map((k) => u[k] * Math.cos(t) + w[k] * Math.sin(t));
        return { p: c.map((v, k) => v + n[k] * radius), n };
      });
      b.loft([rim(p, r0), rim(q, r1)], colour, { mat: 'bark', caps: false });
    };
    const toward = (p, turn, out, rise) => [p[0] + Math.cos(turn) * out, p[1] + rise, p[2] + Math.sin(turn) * out];
    const SPRIG = [[0, 0], [0.25, 0], [0.25, 0.5], [0, 0.5]];
    /* A sprig of leaves, turned its own way so no two sit alike and the crown has depth from every side. */
    const sprig = (c, s, colour) => {
      const t = rand() * 6.2832, dip = between(-1.3, 1.3), roll = between(0, 6.2832);
      const n = [Math.cos(t) * Math.cos(dip), Math.sin(dip), Math.sin(t) * Math.cos(dip)];
      const u = [-Math.sin(t), 0, Math.cos(t)], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const x = [0, 1, 2].map((k) => (u[k] * Math.cos(roll) + v[k] * Math.sin(roll)) * s), y = [0, 1, 2].map((k) => (v[k] * Math.cos(roll) - u[k] * Math.sin(roll)) * s);
      b.card([[0, 1, 2].map((k) => c[k] - x[k] - y[k]), [0, 1, 2].map((k) => c[k] + x[k] - y[k]), [0, 1, 2].map((k) => c[k] + x[k] + y[k]), [0, 1, 2].map((k) => c[k] - x[k] + y[k])], SPRIG, colour);
    };
    // tints of the leaf picture, from the shaded inside of a crown out to its sunlit top
    const GREENS = { ash: ['#55603f', '#6a7648', '#7f8b52', '#96a15c', '#adb568'], elm: ['#45533a', '#586a42', '#6a7e4a', '#7f9353', '#94a75e'],
      birch: ['#6f7a42', '#87914a', '#a0a853', '#b9bd5d', '#cfd06a'], crab: ['#6e3440', '#874050', '#9c4c5a', '#b05a66', '#c26a72'] };
    /* A tree grown the way one grows: a flared trunk, boughs that fork twice, and leaves gathered at the ends of
       the twigs, so there is sky between the clumps. Birches are white and slender; in winter the boughs are bare. */
    const tree = (F, a, o, tall = 3.6, sort = null) => {
      const kind = sort || ['ash', 'ash', 'elm', 'elm', 'birch', 'crab'][Math.floor(rand() * 6)], greens = GREENS[kind];
      const bark = kind === 'birch' ? '#e4e1d8' : '#6f5c4a', thick = kind === 'birch' ? 0.055 : 0.085;
      mulch(F, a, o, 0.55);
      const base = F.V(a, o, 0), fork = F.V(a + between(-0.05, 0.05), o + between(-0.05, 0.05), tall * 0.4), head = F.V(a + between(-0.15, 0.15), o + between(-0.15, 0.15), tall * 0.8);
      bough(base, F.V(a, o, 0.16), thick * 1.7, thick * 1.05, bark, 9);
      bough(F.V(a, o, 0.16), fork, thick * 1.05, thick * 0.78, bark, 9);
      bough(fork, head, thick * 0.78, thick * 0.3, bark);
      const tips = [head];
      const main = 6;
      for (let i = 0; i < main; i++) {
        const t = i / main, turn = i * 2.4 + between(-0.35, 0.35);
        const from = fork.map((v, k) => v + (head[k] - v) * t * 0.75);
        const mid = toward(from, turn, tall * between(0.1, 0.16), tall * between(0.1, 0.17));
        bough(from, mid, thick * 0.45 * (1 - t * 0.35), thick * 0.24, bark, 5);
        for (const side of [-1, 0.9]) {
          const end = toward(mid, turn + side * between(0.5, 1.0), tall * between(0.07, 0.14), tall * between(0.02, 0.14));
          bough(mid, end, thick * 0.22, thick * 0.08, bark, 4);
          tips.push(end);
          if (winter) for (let k = 0; k < 4; k++) {
            const twig = toward(end, rand() * 6.2832, tall * between(0.03, 0.09), tall * between(-0.01, 0.08));
            limb(end, twig, 0.01, bark);
          }
        }
        if (winter) limb([from[0], from[1] + thick * 0.4, from[2]], [mid[0], mid[1] + thick * 0.28, mid[2]], thick * 0.3, '#eef1f6'); // snow lying along the bough
        tips.push(mid);
      }
      if (winter) return;
      const low = tall * 0.45, high = tall * 1.02, ground0 = F.V(a, o, 0)[1];
      for (const tip of tips) {
        for (let i = 0; i < 6; i++) {
          const t = rand() * 6.2832, up = between(-1, 1), r = Math.sqrt(1 - up * up) * Math.cbrt(rand()) * tall * 0.11;
          const c = [tip[0] + Math.cos(t) * r, tip[1] + up * tall * 0.07 + 0.05, tip[2] + Math.sin(t) * r];
          const level = Math.min(4, Math.max(0, Math.floor(((c[1] - ground0 - low) / (high - low)) * 4 + between(-0.6, 1.2))));
          sprig(c, tall * between(0.062, 0.092), greens[level]);
        }
      }
    };
    /* A spruce: whorls of boughs drooping and lifting at the tips, each made of sprays of needles. */
    const spruce = (F, a, o, tall = 6) => {
      bough(F.V(a, o, 0), F.V(a, o, tall * 0.97), tall * 0.03, 0.015, '#5d493b', 7);
      const tiers = 14, greens = ['#5d6b5c', '#6c7b66', '#7b8a70', '#8b997a'];
      // a bough from the trunk out along `turn`, drooping as it goes, as a card carrying the photographed bough
      const limbOf = (y, turn, long, wide, droop, colour) => {
        const at = (s, side) => F.V(a + Math.cos(turn) * long * s - Math.sin(turn) * side, o + Math.sin(turn) * long * s + Math.cos(turn) * side, y - long * droop * s + Math.abs(side) * -0.25);
        for (const half of [-1, 1]) {
          
          b.card([at(0, half * wide), at(1.08, half * wide), at(1.08, 0), at(0, 0)], half < 0
            ? [[0.25, 0], [0.5, 0], [0.5, 0.25], [0.25, 0.25]] : [[0.25, 0.5], [0.5, 0.5], [0.5, 0.25], [0.25, 0.25]], colour);
        }
      };
      for (let k = 0; k < tiers; k++) {
        const t = k / tiers, y = tall * (0.14 + t * 0.82), wide = tall * 0.27 * (1 - t * 0.88), arms = 9;
        for (let i = 0; i < arms; i++) {
          const turn = (i / arms) * 6.2832 + k * 1.9 + between(-0.25, 0.25), long = wide * between(0.8, 1.15);
          const colour = greens[Math.min(3, Math.floor(between(0, 2.4) + (i % 2) * 0.6 + t * 1.4))];
          limbOf(y, turn, long, long * 0.42, between(0.2, 0.45), colour);
          if (winter && i % 2) limbOf(y + 0.05, turn, long * 0.75, long * 0.24, 0.3, '#ffffff');
        }
      }
      for (let i = 0; i < 4; i++) { // the leading shoot
        const turn = (i / 4) * 6.2832, at = (side, y) => F.V(a + Math.cos(turn) * side, o + Math.sin(turn) * side, y);
        b.card([at(0, tall * 0.84), at(tall * 0.05, tall * 0.86), at(tall * 0.012, tall * 1.03), at(0, tall * 1.04)], [[0.25, 0.25], [0.3, 0.02], [0.5, 0.22], [0.5, 0.25]], greens[2]);
      }
    };
    const shrub = (F, a, o, size = 0.4) => {
      if (inWell(F.P(a, o), size)) return;
      const centre = F.V(a, o, size * 0.62);
      const colour = winter ? '#6d6450' : ['#66744a', '#76864f', '#55663f'][Math.floor(rand() * 3)];
      blob(F, a, o, size * 0.6, size * 0.6, size * 0.55, winter ? '#5f5848' : '#41502f', { mat: 'leaves', rough: 0.3 });
      for (let i = 0; i < (winter ? 9 : 22); i++) {
        const t = rand() * 6.2832, up = between(-0.5, 1), r = Math.sqrt(1 - up * up) * size * 0.78;
        sprig([centre[0] + Math.cos(t) * r, centre[1] + up * size * 0.62, centre[2] + Math.sin(t) * r], size * between(0.34, 0.5), colour);
      }
      if (winter) blob(F, a, o, size * 1.12, size * 0.72, size * 0.24, '#e8ecf2', { mat: 'snow', rough: 0.2, rows: 5 });
    };

    /* Glass as it looks from the street: the shader puts the room's curtains or blinds behind it and the sky across it.
       Each pane carries which way it faces, and a number of its own so no two rooms look alike. */
    const glaze = (F, a0, a1, y0, y1, o, way = 1) => {
      const n = F.dir(0, way), turn = Math.atan2(n[2], n[0]), grey = Math.floor(rand() * 255).toString(16).padStart(2, '0');
      b.card([F.V(a0, o, y0), F.V(a1, o, y0), F.V(a1, o, y1), F.V(a0, o, y1)], [[0, 0], [1, 0], [1, 1], [0, 1]], `#${grey}${grey}${grey}`, 10 + turn, 43);
    };
    /* A window in its casing, on the face `o` of a wall, looking out toward +o: the glass set back inside a deep
       casing with a head above and a sloped sill below, divided into two sashes. */
    let framing = '#f3f1ea';
    const pane = (F, a, y, wide, high, o, way = 1, trim = framing) => {
      const out = (d) => o + d * way, l = a - wide / 2, r = a + wide / 2;
      glaze(F, l, r, y, y + high, out(0.022), way);
      for (const [p, q, lo, hi, d] of [[l - 0.1, l, y - 0.02, y + high, 0.075], [r, r + 0.1, y - 0.02, y + high, 0.075], [l - 0.1, r + 0.1, y + high, y + high + 0.11, 0.075],
        [l - 0.13, r + 0.13, y + high + 0.11, y + high + 0.15, 0.11], [l - 0.13, r + 0.13, y - 0.07, y - 0.02, 0.13], [l - 0.09, r + 0.09, y - 0.14, y - 0.07, 0.07], [l, r, y - 0.02, y, 0.06]]) F.box(p, out(0), q, out(d), lo, hi, trim);
      F.box(a - 0.03, out(0.022), a + 0.03, out(0.05), y, y + high, trim); // where the two sashes meet
      for (const [p, q] of [[l, a - 0.03], [a + 0.03, r]]) for (const [x0, x1, lo, hi] of [[p, p + 0.035, y, y + high], [q - 0.035, q, y, y + high], [p, q, y, y + 0.04], [p, q, y + high - 0.035, y + high]]) F.box(x0, out(0.022), x1, out(0.038), lo, hi, trim === '#f3f1ea' ? '#e4e2dc' : '#3a3d41', { quiet: true });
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
      // the boarded underside of the eaves, and the capping along the ridge
      for (const [edge, sign] of [[t0, -1], [t1, 1]]) {
        const e = edge + sign * over, low = y - drop - 0.14;
        F.face([at(s0 - over, edge, low), at(s1 + over, edge, low), at(s1 + over, e, low), at(s0 - over, e, low)], '#dedcd5', true);
      }
      const ridge = (s) => { const p = F.P(...at(s, mid, 0).slice(0, 2)); return { x: p.x, y: p.y, lo: G + y + rise - 0.02, hi: G + y + rise + 0.055 }; };
      b.beam(ridge(s0 - over), ridge(s1 + over), 0.24, winter ? '#e8ecf2' : '#3b3836');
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
    const house = (F, { wide = 9.6, deep = 11, mirrored = false, colour, roofing, stage = 'done', simple = false, porch = false } = {}) => {
      const side = mirrored ? -1 : 1, hw2 = wide / 2, eave = 5.7;
      const wall = stage === 'wrap' ? '#9fc0d8' : stage === 'ply' ? '#c9a878' : colour || COLOURS[Math.floor(rand() * COLOURS.length)];
      const top = roofing || (stage === 'ply' ? '#c9a878' : ROOFS[Math.floor(rand() * ROOFS.length)]);
      const done = stage === 'done';
      // three ways the front is put together: a gable over the upstairs windows, a bonus room over the garage, or a
      // craftsman front with stone across its foot
      const design = simple ? 0 : Math.floor(rand() * 3), accent = ['#f0eee7', '#5d6367', '#8b6f55', '#e2ddd0'][Math.floor(rand() * 4)];
      framing = rand() < 0.45 ? '#2b2d30' : '#f3f1ea';
      F.box(-hw2, -deep, hw2, 0, 0, 0.45, '#b4b1aa', { mat: 'paving' });
      F.box(-hw2 + 0.02, -deep + 0.02, hw2 - 0.02, -0.02, 0.45, eave, wall, { mat: done ? 'siding' : undefined });
      if (done) {
        for (const a of [-hw2, hw2]) for (const o of [0, -deep]) F.box(a - 0.07, o - 0.07, a + 0.07, o + 0.07, 0.45, eave, '#f3f1ea');
        F.box(-hw2 - 0.04, -deep - 0.04, hw2 + 0.04, 0.04, 3.0, 3.18, '#f3f1ea');
        F.box(-hw2 - 0.05, -deep - 0.05, hw2 + 0.05, 0.05, eave - 0.24, eave, '#f3f1ea'); // the frieze under the eaves
        for (const a of [-hw2 - 0.09, hw2 + 0.09]) F.box(a - 0.035, -0.19, a + 0.035, -0.12, 0.12, eave - 0.05, '#dcdad3'); // downpipes
        for (const a of [-hw2 * 0.45, hw2 * 0.3]) F.box(a, -deep * 0.72, a + 0.34, -deep * 0.72 + 0.34, eave + 0.85, eave + 1.12, '#2f3032', { mat: 'metal' }); // roof vents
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
      if (porch) porchFront(F, { hw2, side, wall, top, done });
      else {
        // the garage, out in front on one side, under its own gable
        const gw = Math.min(5.8, wide - 3.4), ga = side * (hw2 - gw / 2), out = 1.5;
        F.box(ga - gw / 2, -0.02, ga + gw / 2, out, 0, 0.25, '#b4b1aa', { mat: 'paving' });
        F.box(ga - gw / 2 + 0.02, 0, ga + gw / 2 - 0.02, out - 0.02, 0.25, 3.05, wall, { mat: done ? 'siding' : undefined });
        const bonus = design === 1 && done;
        if (!bonus) roof(F, ga - gw / 2, -0.3, ga + gw / 2, out, 3.05, 1.15, top, wall, false);
        else {
          F.box(ga - gw / 2 + 0.02, -0.02, ga + gw / 2 - 0.02, out - 0.3, 3.05, 5.55, wall, { mat: 'siding' });
          F.box(ga - gw / 2 - 0.06, -0.02, ga + gw / 2 + 0.06, out + 0.06, 3.05, 3.24, '#f3f1ea');
          F.face([[ga - gw / 2 - 0.1, out + 0.3, 2.82], [ga + gw / 2 + 0.1, out + 0.3, 2.82], [ga + gw / 2 + 0.1, out - 0.3, 3.26], [ga - gw / 2 - 0.1, out - 0.3, 3.26]], winter ? '#e8ecf2' : top, true, winter ? 'snow' : 'shingle');
          for (const a of [ga - gw / 2 + 0.05, ga + gw / 2 - 0.05]) F.box(a - 0.07, out - 0.37, a + 0.07, out - 0.23, 3.24, 5.55, '#f3f1ea');
          roof(F, ga - gw / 2, -1.4, ga + gw / 2, out - 0.3, 5.55, 1.45, top, accent, false);
          for (const k of [-1, 0, 1]) pane(F, ga + k * 0.92, 3.95, 0.72, 1.15, out - 0.3);
        }
        const dw = gw - 0.9;
        F.box(ga - dw / 2 - 0.12, out - 0.02, ga + dw / 2 + 0.12, out + 0.03, 0.02, 2.55, '#f3f1ea');
        const door = done ? ['#3d3f42', '#f0eee7', '#6a5545'][Math.floor(rand() * 3)] : '#3a3630';
        F.box(ga - dw / 2, out + 0.03, ga + dw / 2, out + 0.036, 0.04, 2.42, door);
        if (done) {
          for (let i = 0; i < 4; i++) { // four hinged sections, each with raised panels, windows in the top one
            const y = 0.04 + i * 0.595;
            F.box(ga - dw / 2, out + 0.036, ga + dw / 2, out + 0.05, y + 0.012, y + 0.583, door);
            for (let k = 0; k < 4; k++) {
              const a = ga - dw / 2 + (k + 0.5) * (dw / 4);
              if (i === 3) { F.box(a - dw / 10 - 0.03, out + 0.05, a + dw / 10 + 0.03, out + 0.066, y + 0.11, y + 0.48, door); glaze(F, a - dw / 10, a + dw / 10, y + 0.14, y + 0.45, out + 0.067); }
              else { F.box(a - dw / 10, out + 0.05, a + dw / 10, out + 0.064, y + 0.12, y + 0.47, door); F.box(a - dw / 10 + 0.05, out + 0.064, a + dw / 10 - 0.05, out + 0.074, y + 0.17, y + 0.42, door); }
            }
          }
          for (const a of [ga - gw / 2 + 0.22, ga + gw / 2 - 0.22]) { // stone at the foot of each pier, and a lantern above it
            F.box(a - 0.25, out - 0.02, a + 0.25, out + 0.075, 0.02, 0.98, '#a89f92', { mat: 'stone' });
            F.box(a - 0.29, out - 0.02, a + 0.29, out + 0.12, 0.98, 1.05, '#d8d3c8', { mat: 'paving' });
            F.box(a - 0.07, out, a + 0.07, out + 0.02, 1.86, 2.22, '#26262a');
            F.box(a - 0.055, out + 0.02, a + 0.055, out + 0.13, 1.93, 2.13, '#f4e3b0', { mat: 'gloss' });
            F.box(a - 0.085, out + 0.01, a + 0.085, out + 0.16, 2.13, 2.18, '#26262a');
          }
        }
        if (design === 2 && done) { // stone across the foot of the whole front
          F.box(-hw2 - 0.02, -0.01, ga - side * (gw / 2), 0.07, 0.02, 1.02, '#a89f92', { mat: 'stone' });
          F.box(-hw2 - 0.04, -0.01, ga - side * (gw / 2), 0.1, 1.02, 1.08, '#d8d3c8', { mat: 'paving' });
        }
        // the front door under a little roof on posts
        const da = -side * (hw2 - 1.7);
        F.box(da - 1.3, 0, da + 1.3, 1.5, 0, 0.32, '#c4c1ba', { mat: 'paving' });
        F.box(da - 0.9, 1.5, da + 0.9, 1.82, 0, 0.17, '#c4c1ba', { mat: 'paving' });
        const paint = done ? ['#a5533a', '#2f4a63', '#46694f', '#2e2c2a'][Math.floor(rand() * 4)] : '#3a3630';
        F.box(da - 0.66, 0, da + 0.66, 0.05, 0.32, 2.68, '#f3f1ea');
        F.box(da - 0.5, 0.05, da + 0.34, 0.075, 0.34, 2.45, paint, { mat: 'gloss' });
        glaze(F, da + 0.39, da + 0.57, 0.55, 2.42, 0.058);
        if (done) {
          for (const [y0, y1] of [[0.5, 1.05], [1.18, 1.72]]) for (const [p0, p1] of [[-0.41, -0.13], [-0.03, 0.25]]) { F.box(da + p0, 0.075, da + p1, 0.087, y0, y1, paint, { mat: 'gloss' }); F.box(da + p0 + 0.045, 0.087, da + p1 - 0.045, 0.097, y0 + 0.045, y1 - 0.045, paint, { mat: 'gloss' }); }
          F.box(da - 0.34, 0.075, da + 0.18, 0.09, 1.93, 2.3, '#f3f1ea'); glaze(F, da - 0.3, da + 0.14, 1.97, 2.26, 0.092);
          F.box(da + 0.21, 0.075, da + 0.26, 0.13, 1.28, 1.33, '#c9b27a', { mat: 'metal' });
          F.box(da + 0.66, 0.05, da + 0.86, 0.065, 1.75, 1.88, '#26262a'); // the house number
          for (const a of [da - 1.16, da + 1.16]) { F.box(a - 0.13, 1.23, a + 0.13, 1.49, 0.32, 0.95, '#a89f92', { mat: 'stone' }); F.box(a - 0.075, 1.285, a + 0.075, 1.435, 0.95, 2.72, '#f3f1ea'); }
          F.box(da - 1.35, 0, da + 1.35, 1.55, 2.72, 2.92, '#f3f1ea');
          F.face([[da - 1.45, 1.7, 2.9], [da + 1.45, 1.7, 2.9], [da + 1.45, 0, 3.45], [da - 1.45, 0, 3.45]], winter ? '#eef2f5' : top);
        }
        // windows: upstairs across the front, one beside the door, and down both sides
        pane(F, da, 3.85, 1.1, 1.2, 0);
        if (!bonus) { pane(F, ga - side * 0.9, 3.85, 1.3, 1.2, 0); pane(F, ga + side * 1.0, 3.85, 1.0, 1.2, 0); }
        // the gable over the upstairs windows, boarded and battened
        const half = Math.min(2, gw / 2 + 0.25), g0 = ga - half, g1 = ga + half;
        if (bonus) { /* the bonus room has its own */ } else {
          roof(F, g0, -1.6, g1, 0.28, 5.55, 1.35, top, done ? accent : wall, false);
          if (done) for (let a = g0 + 0.3; a < g1; a += 0.3) F.box(a - 0.022, 0.28, a + 0.022, 0.305, 5.57, 5.55 + 1.35 * (1 - Math.abs(a - ga) / half) - 0.07, '#f3f1ea', { quiet: true }); // battens over the boards
        }
      }
      if (simple) return;
      for (const s of [-1, 1]) {
        const W = F.sub(s * hw2, -deep / 2, 0, s); // the wall down that side, seen from outside
        for (const [a, y, w, h] of [[-3, 3.9, 0.9, 1.0], [2.2, 3.9, 1.2, 1.0], [-1.2, 1.5, 0.8, 0.9]]) pane(W, a, y, w, h, 0);
        W.box(deep / 2 - 0.34, 0.02, deep / 2 - 0.24, 0.12, 0.2, eave - 0.1, '#e9e7e0'); // downspout
      }
      const back = F.sub(0, -deep, -1, 0);
      for (const [a, y, w, h] of [[-2.4, 1.1, 1.8, 1.3], [2.3, 1.1, 1.0, 1.3], [-2.4, 3.9, 1.2, 1.1], [2.3, 3.9, 1.2, 1.1]]) pane(back, a, y, w, h, 0);
    };

    /* The front of a home whose garage is out back: a porch across the whole width, its roof on square posts,
       steps up to the door and a wide window beside it. */
    const porchFront = (F, { hw2, side, wall, top, done }) => {
      const door = -side * (hw2 - 1.25), big = side * (hw2 - 1.75), deck = 0.55;
      F.box(-hw2, 0, hw2, 1.7, deck - 0.12, deck, '#b9b4a8', { mat: 'paving' });
      F.box(-hw2 + 0.04, 0.02, hw2 - 0.04, 1.66, 0, deck - 0.12, '#8d877c', { mat: 'stone' });
      for (let i = 0; i < 3; i++) F.box(door - 0.75, 1.7 + i * 0.28, door + 0.75, 1.98 + i * 0.28, 0, deck - (i + 1) * 0.135, '#c4c1ba', { mat: 'paving' });
      F.box(door - 0.62, 0, door + 0.62, 0.05, deck, 2.9, '#f3f1ea');
      F.box(door - 0.5, 0.05, door + 0.34, 0.07, deck + 0.02, 2.7, done ? ['#a5533a', '#2f4a63', '#46694f', '#2e2c2a', '#c7a13f'][Math.floor(rand() * 5)] : '#3a3630', { mat: 'gloss' });
      glaze(F, door + 0.38, door + 0.56, deck + 0.2, 2.65, 0.062);
      if (done) { glaze(F, door - 0.3, door + 0.14, 2.12, 2.5, 0.082); F.box(door + 0.2, 0.07, door + 0.25, 0.12, 1.55, 1.6, '#c9b27a', { mat: 'metal' }); }
      pane(F, big, 1.15, Math.min(2.2, hw2 * 0.7), 1.45, 0);
      for (const a of hw2 > 3.2 ? [-hw2 + 1.5, 0, hw2 - 1.5] : [-hw2 + 1.4, hw2 - 1.4]) pane(F, a, 3.85, 1.0, 1.2, 0);
      if (!done) return;
      for (const a of [-hw2 + 0.14, door - 0.95 * -side, hw2 - 0.14]) {
        F.box(a - 0.14, 1.42, a + 0.14, 1.7, deck, 1.25, '#a89f92', { mat: 'stone' });
        F.box(a - 0.075, 1.485, a + 0.075, 1.635, 1.25, 2.92, '#f3f1ea');
      }
      for (let a = -hw2 + 0.3; a < hw2 - 0.2; a += 0.13) if (Math.abs(a - door) > 0.85) F.box(a, 1.63, a + 0.035, 1.665, deck, deck + 0.9, '#f3f1ea', { quiet: true });
      for (const [p, q] of [[-hw2, door - 0.85], [door + 0.85, hw2]]) if (q > p) F.box(p, 1.61, q, 1.69, deck + 0.9, deck + 0.97, '#f3f1ea');
      F.box(-hw2, 0, hw2, 1.75, 2.92, 3.1, '#f3f1ea');
      F.face([[-hw2 - 0.15, 1.95, 3.08], [hw2 + 0.15, 1.95, 3.08], [hw2 + 0.15, 0, 3.7], [-hw2 - 0.15, 0, 3.7]], winter ? '#e8ecf2' : top, true, winter ? 'snow' : 'shingle');
      F.box(door + side * 0.82 - 0.05, 0.02, door + side * 0.82 + 0.05, 0.1, 2.1, 2.35, '#f4e3b0', { mat: 'gloss' });
    };
    /* A two-car garage at the back of a lot, its door to the lane (the side at `o1`, which way is `way`). */
    const garageOut = (F, a, o0, o1, colour, top, done) => {
      const lo = Math.min(o0, o1), hi = Math.max(o0, o1), way = o1 > o0 ? 1 : -1, half = 2.9;
      F.box(a - half, lo, a + half, hi, 0, 2.75, colour, { mat: done ? 'siding' : undefined });
      roof(F, a - half, lo, a + half, hi, 2.75, 1.0, winter ? '#e8ecf2' : top, colour, false);
      const at = (d) => o1 + d * way;
      F.box(a - 2.45, at(0), a + 2.45, at(0.04), 0.02, 2.35, '#f3f1ea');
      F.box(a - 2.33, at(0.04), a + 2.33, at(0.05), 0.02, 2.22, done ? '#d9d7d0' : '#3a3630');
      if (done) for (let i = 1; i < 4; i++) F.line([a - 2.33, at(0.056), i * 0.55], [a + 2.33, at(0.056), i * 0.55]);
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
    /* A car built the way one is shaped: a rounded body lofted along its length with arches over the wheels, a glass
       house that leans in to a painted roof, tyres on alloy wheels, mirrors, lamps and a grille. Nose toward +o. */
    const CARS = {
      sedan: { from: -2.48, to: 2.43, wheels: [-1.41, 1.41], half: 0.92, wheel: 0.33,
        hood: [[-2.48, 0.74], [-2.34, 0.95], [-1.65, 1.01], [0.95, 0.96], [1.82, 0.85], [2.28, 0.74], [2.43, 0.58]],
        glass: [[-1.68, 0.99], [-1.0, 1.34], [-0.35, 1.43], [0.25, 1.39], [1.15, 0.96]], roof: [-0.95, 0.25] },
      suv: { from: -2.3, to: 2.3, wheels: [-1.35, 1.35], half: 0.93, wheel: 0.36,
        hood: [[-2.3, 0.9], [-2.18, 1.1], [0.95, 1.06], [1.8, 0.96], [2.16, 0.85], [2.3, 0.62]],
        glass: [[-2.2, 1.08], [-1.98, 1.6], [-0.4, 1.69], [0.4, 1.62], [1.15, 1.05]], roof: [-1.95, 0.4] },
      truck: { from: -3.02, to: 2.88, wheels: [-1.84, 1.85], half: 1.01, wheel: 0.41,
        hood: [[-3.02, 1.04], [-2.92, 1.27], [1.1, 1.27], [2.2, 1.21], [2.72, 1.07], [2.88, 0.74]],
        glass: [[-0.6, 1.27], [-0.47, 1.87], [0.4, 1.95], [1.0, 1.87], [1.66, 1.27]], roof: [-0.45, 0.97] },
    };
    const along = (profile, o) => {
      if (o <= profile[0][0]) return profile[0][1];
      for (let i = 1; i < profile.length; i++) if (o <= profile[i][0]) { const [p, q] = [profile[i - 1], profile[i]]; return p[1] + ((q[1] - p[1]) * (o - p[0])) / (q[0] - p[0]); }
      return profile[profile.length - 1][1];
    };
    const car = (F, a, o, colour, sort = null) => {
      const kind = sort || ['sedan', 'suv', 'suv', 'truck'][Math.floor(rand() * 4)], K = CARS[kind];
      const { half, wheel: R } = K;
      // cross-sections from one end to the other: [side, height] pairs round the body
      const ringAt = (v, section) => {
        const mid = section.reduce((m, p) => [m[0] + p[0] / section.length, m[1] + p[1] / section.length], [0, 0]);
        return section.map(([s, y]) => { const d = [s - mid[0], (y - mid[1]) * 2], l = Math.hypot(...d) || 1; return { p: F.V(a + s, o + v, y), n: F.dir(d[0] / l, 0, d[1] / l) }; });
      };
      const stations = [];
      for (let v = K.from + 0.11; v < K.to - 0.11; v += 0.11) stations.push(v);
      stations.unshift(K.from, K.from + 0.03); stations.push(K.to - 0.03, K.to);
      const sill = (v) => Math.max(0.3, ...K.wheels.map((w) => (Math.abs(v - w) < R + 0.08 ? R + Math.sqrt((R + 0.08) ** 2 - (v - w) ** 2) - 0.02 : 0)));
      b.loft(stations.map((v) => {
        const end = Math.min(1, Math.min(v - K.from, K.to - v) / 0.4), w = half * (0.74 + 0.26 * Math.sqrt(end)), top = along(K.hood, v) - 0.05 * (1 - Math.sqrt(end)), low = Math.min(sill(v), top - 0.12), belt = low + (top - low) * 0.62;
        return ringAt(v, [[-w * 0.9, low], [-w, low + (belt - low) * 0.35], [-w * 1.015, belt], [-w * 0.93, top - 0.07], [-w * 0.78, top], [0, top + 0.035],
          [w * 0.78, top], [w * 0.93, top - 0.07], [w * 1.015, belt], [w, low + (belt - low) * 0.35], [w * 0.9, low], [0, low]]);
      }), colour, { mat: 'gloss', caps: true });
      // the glass, then the roof over it
      const g0 = K.glass[0][0], g1 = K.glass[K.glass.length - 1][0], cabin = [];
      for (let i = 0; i <= 18; i++) cabin.push(g0 + ((g1 - g0) * i) / 18);
      b.loft(cabin.map((v) => {
        const top = along(K.glass, v), base = along(K.hood, v) - 0.03, up = Math.max(0.02, top - base), lean = half * (0.9 - 0.2 * Math.min(1, up / 0.5));
        return ringAt(v, [[-half * 0.9, base], [-(half * 0.9 + lean) / 2, base + up * 0.55], [-lean, base + up * 0.94], [-lean * 0.7, base + up], [lean * 0.7, base + up], [lean, base + up * 0.94], [(half * 0.9 + lean) / 2, base + up * 0.55], [half * 0.9, base]]);
      }), '#1c2730', { mat: 'gloss', caps: true });
      const roofed = [];
      for (let i = 0; i <= 8; i++) roofed.push(K.roof[0] + ((K.roof[1] - K.roof[0]) * i) / 8);
      b.loft(roofed.map((v) => { const y = along(K.glass, v), w = half * 0.71; return ringAt(v, [[-w, y - 0.03], [-w * 0.8, y + 0.025], [0, y + 0.045], [w * 0.8, y + 0.025], [w, y - 0.03], [0, y - 0.04]]); }), colour, { mat: 'gloss', caps: true });
      const nose = along(K.hood, K.to - 0.14), rump = along(K.hood, K.from + 0.1);
      for (const s of [-1, 1]) {
        const pillar = (low, high) => limb(F.V(a + s * half * 0.905, o + low, along(K.hood, low) - 0.02), F.V(a + s * half * 0.7, o + high, along(K.glass, high) - 0.03), 0.05, colour);
        pillar(g1 - 0.03, K.roof[1]); pillar(g0 + 0.05, K.roof[0]); pillar((K.roof[0] + K.roof[1]) / 2, (K.roof[0] + K.roof[1]) / 2 - 0.02);
        // wheels: a rounded tyre, a five-spoke alloy and its cap
        for (const w of K.wheels) {
          const disc = (d, radius) => Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * 6.2832; return { p: F.V(a + s * (half - 0.14 + d), o + w + Math.cos(t) * radius, R + Math.sin(t) * radius), n: F.dir(s * (radius < R * 0.9 ? 0.8 : 0), Math.cos(t), Math.sin(t)) }; });
          b.loft([disc(-0.13, R * 0.82), disc(-0.11, R), disc(0.11, R), disc(0.14, R * 0.86), disc(0.145, R * 0.66)], '#1d1d1f', { caps: true });
          b.loft([disc(0.146, R * 0.64), disc(0.158, R * 0.6)], '#3a3d40', { mat: 'metal', caps: true });
          for (let k = 0; k < 5; k++) { const t = (k / 5) * 6.2832 + 0.3; limb(F.V(a + s * (half + 0.028), o + w, R - 0.025), F.V(a + s * (half + 0.028), o + w + Math.cos(t) * R * 0.6, R + Math.sin(t) * R * 0.6 - 0.025), 0.05, '#c3c7cb'); }
          b.loft([disc(0.16, R * 0.17), disc(0.19, R * 0.13)], '#d4d7da', { mat: 'metal', caps: true });
        }
        // mirrors, handles, head and tail lamps
        const top = along(K.hood, g1 - 0.15);
        F.box(a + s * (half + 0.03), o + g1 - 0.24, a + s * (half + 0.2), o + g1 - 0.08, top - 0.03, top + 0.11, colour, { mat: 'gloss' });
        for (const v of [K.roof[0] + 0.25, (K.roof[0] + K.roof[1]) / 2 + 0.3]) F.box(a + s * (half + 0.012) - 0.012, o + v - 0.09, a + s * (half + 0.012) + 0.012, o + v + 0.09, along(K.hood, v) - 0.17, along(K.hood, v) - 0.13, '#c3c7cb', { mat: 'metal' });
        F.box(a + s * half * 0.49 - 0.13, o + K.to - 0.04, a + s * half * 0.49 + 0.13, o + K.to + 0.006, nose - 0.14, nose - 0.07, '#eef1ee', { mat: 'gloss' });
        F.box(a + s * half * 0.55 - 0.09, o + K.from - 0.006, a + s * half * 0.55 + 0.09, o + K.from + 0.04, rump - 0.2, rump - 0.09, '#a02a24', { mat: 'gloss' });
      }
      F.box(a - half * 0.3, o + K.to - 0.04, a + half * 0.3, o + K.to + 0.006, 0.4, nose - 0.17, '#17181a', { mat: 'metal' });
      for (const y of [0.43, 0.49]) if (y < nose - 0.2) F.box(a - half * 0.28, o + K.to + 0.006, a + half * 0.28, o + K.to + 0.014, y, y + 0.015, '#a9adb1', { mat: 'metal' });
      F.box(a - 0.17, o + K.from - 0.018, a + 0.17, o + K.from, rump - 0.34, rump - 0.21, '#e9ebee', { mat: 'gloss' });
      for (const v of [K.from + 0.05, K.to - 0.05]) F.box(a - half * 0.74, o + v - 0.05, a + half * 0.66, o + v + 0.05, 0.32, 0.4, '#232425');
      if (kind === 'truck') F.box(a - half * 0.86, o + K.from + 0.14, a + half * 0.86, o - 0.75, 1.27, 1.305, '#202123'); // the bed, covered
      if (winter) F.box(a - half * 0.62, o + K.roof[0] + 0.08, a + half * 0.62, o + K.roof[1] - 0.08, along(K.glass, K.roof[0] + 0.3) + 0.03, along(K.glass, K.roof[0] + 0.3) + 0.1, '#e8ecf2', { mat: 'snow' });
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
    /* Grass as it grows: tufts of blades standing on the ground, each a card of photographed-like blades turned its
       own way. `n` are scattered over the patch, except where `skip` says there is paving. */
    const laid = [], sown = [];
    /* Nothing grows in a window well, or leans over one. */
    const wells = (plot.holes || []).map((h) => [Math.min(...h.map((q) => q.x)), Math.min(...h.map((q) => q.y)), Math.max(...h.map((q) => q.x)), Math.max(...h.map((q) => q.y))]);
    const inWell = (p, by) => wells.some(([x0, y0, x1, y1]) => p.x > x0 - by && p.x < x1 + by && p.y > y0 - by && p.y < y1 + by);
    const tufts = (F, a0, o0, a1, o1, n, colours, tall = 0.09, skip = null) => sown.push(() => {
      for (let i = 0; i < n; i++) {
        const a = between(a0, a1), o = between(o0, o1);
        if (a > -hw - 0.1 && a < hw + 0.1 && o > -depth - 0.1 && o < 0.1) continue;
        if (skip && skip(a, o)) continue;
        const on = F.P(a, o);
        if (laid.some(([x0, y0, x1, y1]) => on.x > x0 && on.x < x1 && on.y > y0 && on.y < y1)) continue;
        if (inWell(on, tall * 1.4)) continue;
        const colour = colours[Math.floor(rand() * colours.length)];
        const t = rand() * 6.2832, half = tall * between(0.8, 1.35), h = tall * between(0.75, 1.3), tip = between(-0.5, 0.5) * h;
        const x = Math.cos(t) * half, z = Math.sin(t) * half;
        const at = (s, up, bend) => F.V(a + x * s - Math.sin(t) * bend, o + z * s + Math.cos(t) * bend, up);
        b.card([at(-1, h, tip), at(1, h, tip), at(1, 0.012, 0), at(-1, 0.012, 0)], [[0.5, 0], [0.75, 0], [0.75, 0.5], [0.5, 0.5]], colour);
      }
    });
    const WALK = 8.2, WALK_WIDE = 1.5, CURB = WALK + WALK_WIDE + 1.7, ROAD = 9.4, FAR = CURB + ROAD;
    const laned = kind === 'lane' || kind === 'town';
    const BACK = laned ? -Math.max(depth, 11) - 9 : -depth - 9, LANE = 6;
    const lotHalf = hw + 1.8;
    const REACH = lotHalf + 40;

    const streetBed = () => {
      const road = winter ? '#90959d' : '#64666a', walk = winter ? '#dfe1e4' : '#cbc8c0';
      ground(Y, -REACH, CURB, REACH, FAR, road, 0.012, 'asphalt');
      if (winter) { // packed snow over the road, worn down to the asphalt where the wheels run
        const ruts = [CURB + 1.5, CURB + 3.2, CURB + 6.2, CURB + 7.9], half = 0.19;
        let from = CURB + 0.12;
        for (const o of [...ruts, FAR - 0.12]) {
          const to = o === FAR - 0.12 ? o : o - half;
          // the edges wander, as slush does
          let was = [from, to], x = -REACH;
          while (x < REACH) {
            const next = Math.min(REACH, x + between(0.5, 1.3)), now = [from + between(-0.16, 0.16), to + between(-0.16, 0.16)];
            Y.face([[x, was[0], 0.017], [next, now[0], 0.017], [next, now[1], 0.017], [x, was[1], 0.017]], '#cfd5dd', false, 'snow');
            was = now; x = next;
          }
          from = o + half;
        }
      }
      for (const o of [CURB, FAR]) Y.box(-REACH, o - 0.12, REACH, o + 0.12, 0, 0.13, '#bbb8b0', { mat: 'paving' });
      if (!winter) for (let a = -REACH; a < REACH; a += 6) Y.box(a, CURB + ROAD / 2 - 0.06, a + 3, CURB + ROAD / 2 + 0.06, 0.012, 0.018, '#d9b343', { bare: true });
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
      const p = F.P(a0, o0), q = F.P(a1, o1);
      laid.push([Math.min(p.x, q.x) - 0.08, Math.min(p.y, q.y) - 0.08, Math.max(p.x, q.x) + 0.08, Math.max(p.y, q.y) + 0.08]);
      ground(F, a0, o0, a1, o1, winter ? '#d5d7da' : '#c6c3bc', y, 'paving');
      const n = Math.max(1, Math.round((o1 - o0) / 2.6));
      const joint = (p, q) => F.line(p, q, winter ? '#b9bcc0' : '#9c9a93', 0.02);
      for (let i = 0; i <= n; i++) joint([a0, o0 + ((o1 - o0) * i) / n, y], [a1, o0 + ((o1 - o0) * i) / n, y]);
      for (const a of [a0, a1]) joint([a, o0, y], [a, o1, y]);
      if (a1 - a0 > 4) joint([(a0 + a1) / 2, o0, y], [(a0 + a1) / 2, o1, y]);
    };

    const neighbourhood = (stage) => {
      const built = stage === 'done';
      const grass = winter ? ['#e6eaf0', '#e3e7ee'] : ['#8ea965', '#98b36f'];
      const earth = ['#a08869', '#97805f'];
      const yard = built ? grass : earth;
      streetBed();
      // lawns, or graded earth
      const lay = (a0, o0, a1, o1) => { if (built) stripes(Y, a0, o0, a1, o1, ...yard); else ground(Y, a0, o0, a1, o1, yard[0], 0.02, 'dirt'); };
      lay(-REACH, BACK - (laned ? 30 : 24), REACH, WALK);
      ground(Y, -REACH, WALK + WALK_WIDE, REACH, CURB - 0.12, built ? grass[1] : earth[1], 0.022, built ? 'lawn' : 'dirt');
      ground(Y, -REACH, FAR + 0.12, REACH, FAR + 1.8, built ? grass[1] : earth[1], 0.022, built ? 'lawn' : 'dirt');
      ground(Y, -REACH, FAR + 3.3, REACH, FAR + 30, yard[0], 0.02, built ? 'lawn' : 'dirt');

      // the lawn itself: this yard front and back, the boulevards, and the yards to each side
      if (built && !winter) {
        const turf = ['#8f9a88', '#a2ab94', '#80907a', '#b0b296'];
        const paved = (a, o) => (o > 0 && o < WALK && (Math.abs(a - walkAt.a) < 0.72 || (drive && Math.abs(a - drive.a) < drive.wide / 2 + 0.06)));
        tufts(Y, -lotHalf, 0.06, lotHalf, WALK - 0.05, Math.round(lotHalf * 2 * WALK * 30), turf, 0.085, paved);
        tufts(Y, -lotHalf, BACK, lotHalf, 0, Math.round(lotHalf * 2 * -BACK * 9), turf, 0.1);
        tufts(Y, -lotHalf - 6, WALK + WALK_WIDE + 0.05, lotHalf + 6, CURB - 0.15, Math.round((lotHalf + 6) * 2 * 1.4 * 24), turf, 0.085,
          (a, o) => drive && Math.abs(a - drive.a) < drive.wide / 2 + 0.06);
        for (const s of [-1, 1]) tufts(Y, Math.min(s * lotHalf, s * (lotHalf + 13)), 0.1, Math.max(s * lotHalf, s * (lotHalf + 13)), WALK - 0.1, 1100, turf, 0.09);
      }

      // this house: its walk, its drive and the planting along the front
      const w = walkAt;
      slab(Y, w.a - 0.62, w.from, w.a + 0.62, WALK);
      if (drive) slab(Y, drive.a - drive.wide / 2, drive.from, drive.a + drive.wide / 2, CURB - 0.12, 0.036);

      // the houses beside, across the road and over the back: where each stands, and what kind it is
      const stages = built ? ['done'] : ['wrap', 'ply', 'done', 'wrap', 'ply'];
      let n = 0;
      const state = () => stages[n++ % stages.length];
      // a house with its garage in front, its drive and walk out to the pavement
      const fronted = (F, mirrored) => {
        house(F, { mirrored, stage: state() });
        const s = mirrored ? 1 : -1;
        slab(F, -s * 1.9 - 2.55, 1.52, -s * 1.9 + 2.55, WALK, 0.028);
        slab(F, s * 3.1 - 0.55, 1.8, s * 3.1 + 0.55, WALK, 0.03);
        if (built) {
          for (const a of [s * 1.5, s * 4.5]) shrub(F, a, 2.3, between(0.28, 0.42));
          tree(F, s * 1.6, 5.2, between(3.2, 4.4));
        }
      };
      // half of a duplex: narrow, a single garage, sharing its far wall with the other half
      const half = (F, mirrored, colour, stageNow) => {
        const s = mirrored ? 1 : -1;
        house(F, { wide: 6.6, mirrored, stage: stageNow, colour });
        slab(F, -s * 1.7 - 1.6, 1.52, -s * 1.7 + 1.6, WALK, 0.028);
        slab(F, s * 1.6 - 0.5, 1.8, s * 1.6 + 0.5, WALK, 0.03);
        if (built) { shrub(F, s * 2.8, 2.3, between(0.25, 0.36)); shrub(F, s * 0.6, 2.2, between(0.22, 0.32)); }
      };
      // a house facing its porch to the street, its garage on the lane
      const porched = (F, { wide, mirrored, colour, stageNow, back, fenceSide = true }) => {
        const s = mirrored ? 1 : -1, door = s * (wide / 2 - 1.25);
        house(F, { wide, mirrored, stage: stageNow, colour, porch: true });
        slab(F, door - 0.55, 2.55, door + 0.55, WALK, 0.03);
        if (built) {
          for (const a of [-s * 0.6, -s * 1.9]) shrub(F, a, 2.25, between(0.24, 0.36));
          if (rand() < 0.6) tree(F, -s * (wide / 2 - 1.3), 5.4, between(2.8, 3.8));
          if (fenceSide) fence(F, wide / 2 + 0.05, -11, wide / 2 + 0.05, -16.5);
        }
        if (back) garageOut(F, 0.0, back[0], back[1], COLOURS[Math.floor(rand() * COLOURS.length)], ROOFS[Math.floor(rand() * ROOFS.length)], stageNow === 'done');
      };

      // the yard frame of a lot whose house stands `a` across from this one
      const near = (a) => Y.sub(a, -0.4, 1, 0), over = (a, o) => Y.sub(a, o, -1, 0);
      // where each lot's lane garage sits, measured from a house standing at -0.4
      const rear = [-(-BACK - 0.4) + 6.6, -(-BACK - 0.4) + 0.4];
      if (kind === 'street') {
        const beside = lotHalf + 5.2;
        for (const s of [1, -1]) { fronted(near(s * beside), s < 0); fronted(near(s * (lotHalf + 16.6)), s < 0); }
        for (let i = -2; i <= 2; i++) fronted(over(i * 11.4 + 1.5, FAR + 11), i % 2 === 0);
        for (let i = -2; i <= 2; i++) house(over(i * 11.4, BACK - 13), { mirrored: i % 2 !== 0, stage: built ? 'done' : 'ply', simple: true, deep: 10 });
      } else if (kind === 'duplex') {
        const pair = (at, frame) => {
          const colour = COLOURS[Math.floor(rand() * COLOURS.length)], now = state();
          half(frame(at - 3.3), true, colour, now); half(frame(at + 3.3), false, colour, now);
        };
        for (const s of [-1, 1]) for (const d of [7.8, 22.4]) pair(s * (lotHalf + d), near);
        for (let i = -2; i <= 2; i++) pair(i * 15.2 + 2, (a) => over(a, FAR + 11));
        for (let i = -3; i <= 3; i++) house(over(i * 9.8, BACK - 13), { wide: 8.4, mirrored: i % 2 !== 0, stage: built ? 'done' : 'ply', simple: true, deep: 10 });
      } else {
        // back lane homes and townhouses: porches to the street, garages on a lane behind
        const town = kind === 'town';
        const row = (from, way, count, frame, back) => {
          let colour = null;
          for (let i = 0; i < count; i++) {
            const wide = town ? 6 : 7.6, pitch = town ? 6 : 9;
            const at = from + way * (wide / 2 + i * pitch);
            // townhouses share walls in fours and take two colours turn about
            if (!town || i % 2 === 0) colour = COLOURS[Math.floor(rand() * COLOURS.length)];
            porched(frame(at), { wide, mirrored: i % 2 === 0, colour, stageNow: state(), back, fenceSide: !town || i === count - 1 });
          }
        };
        const gap = town ? 1.2 : 0.7;
        for (const s of [-1, 1]) row(s * (lotHalf + gap), s, town ? 6 : 4, near, rear);
        for (const s of [-1, 1]) row(s * 1.5, s, town ? 6 : 4, (a) => over(a, FAR + 11), [-17.5, -11.6]);
        // the lane, the homes backing onto it from the other side, power poles and bins
        ground(Y, -REACH, BACK - LANE, REACH, BACK, winter ? '#d7dce3' : '#8c8981', 0.026, winter ? 'snow' : 'gravel');
        for (const o of [BACK - LANE + 1.6, BACK - 1.6]) ground(Y, -REACH, o - 0.3, REACH, o + 0.3, winter ? '#9aa0a9' : '#76736c', 0.028, winter ? 'gravel' : 'gravel');
        for (let i = -4; i <= 4; i++) {
          const at = i * 9.2;
          house(over(at, BACK - LANE - 16.5), { wide: 7.6, mirrored: i % 2 !== 0, stage: built ? 'done' : 'ply', simple: true, deep: 10, porch: true });
          garageOut(over(at, BACK - LANE - 16.5), 0, -16.2, -16.5, COLOURS[(i + 9) % COLOURS.length], ROOFS[(i + 9) % ROOFS.length], built);
        }
        for (let x = -REACH + 6; x < REACH; x += 18) {
          post(Y, x, BACK - LANE + 0.3, 0.13, 0, 8, '#6d5844', 'bark');
          Y.box(x - 0.8, BACK - LANE + 0.24, x + 0.8, BACK - LANE + 0.36, 7.5, 7.62, '#6d5844');
          if (x + 18 < REACH) for (const d of [-0.7, 0, 0.7]) { Y.line([x + d, BACK - LANE + 0.3, 7.65], [x + d + 9, BACK - LANE + 0.3, 7.25]); Y.line([x + d + 9, BACK - LANE + 0.3, 7.25], [x + d + 18, BACK - LANE + 0.3, 7.65]); }
        }
        if (built) for (const x of [-lotHalf - 6, lotHalf + 11]) { cart(Y, x, BACK - 0.6, '#3b4a3e'); cart(Y, x + 0.9, BACK - 0.6, '#3f5c7a'); }
      }
      // the pavement trees, down both sides
      if (built) {
        const clear = (a) => Math.abs(a - w.a) > 1.1 && !(drive && Math.abs(a - drive.a) < drive.wide / 2 + 0.5);
        for (let a = -hw + 0.5; a < hw - 0.3; a += 0.85) if (clear(a)) { ground(Y, a - 0.43, 0.02, a + 0.43, 0.95, winter ? '#e3e7eb' : '#7a5a46', 0.03, 'dirt'); shrub(Y, a, 0.5, between(0.24, 0.38)); }
        for (const a of [-lotHalf + 1.2, lotHalf - 1.2]) if (clear(a)) tree(Y, a, 4.4, between(3.4, 4.2), 'birch');
        const sort = ['ash', 'elm'][Math.floor(rand() * 2)];
        for (let a = -REACH + 5; a < REACH; a += 9.5) {
          if (!(drive && Math.abs(a - drive.a) < drive.wide / 2 + 0.8) && Math.abs(a - w.a) > 1.2) tree(Y, a, WALK + WALK_WIDE + 0.8, between(3.4, 4.2), sort);
          tree(Y, a + 4, FAR + 0.95, between(3.4, 4.2), sort);
        }
        fence(Y, -lotHalf, BACK, lotHalf, BACK);
        for (const s of [-1, 1]) fence(Y, s * lotHalf, BACK, s * lotHalf, -depth * 0.35);
        lamp(Y, -lotHalf - 0.3, CURB - 0.8); lamp(Y, lotHalf + 19, CURB - 0.8);
        hydrant(Y, lotHalf + 0.9, CURB - 0.7);
        mailbox(Y, -lotHalf - 12, WALK + WALK_WIDE + 0.9);
        cart(Y, hw + 0.9, -1.2, '#3b4a3e'); cart(Y, hw + 0.9, -2.2, '#3f5c7a');
        const parked = (F, a, o, colour) => car(F, a, o, colour);
        if (kind === 'street' && !winter) car(Y, lotHalf + 5.2 + 1.9, 4.4, '#8d2f2a', 'suv');
        parked(Y.sub(-lotHalf - 3, CURB + 1.4, 0, 1), 0, 0, '#40566b');
        parked(Y.sub(lotHalf + 8, FAR - 1.4, 0, -1), 0, 0, '#d9d7d0');
        if (laned) { parked(Y.sub(lotHalf + 13, CURB + 1.4, 0, 1), 0, 0, '#8d2f2a'); parked(Y.sub(-lotHalf - 16, FAR - 1.4, 0, -1), 0, 0, '#3f4247'); }
      }
      if (winter) {
        // banks of ploughed snow along both gutters, each one smooth run broken where the walks cross
        const bank = (o, from, to) => {
          const rings = [];
          for (let x = from; ; x = Math.min(to, x + 0.7)) {
            const ends = Math.min(1, Math.min(x - from, to - x) / 1.4), high = (0.2 + 0.05 * Math.sin(x * 1.7) + 0.04 * Math.sin(x * 4.3 + 1)) * (0.15 + 0.85 * ends);
            rings.push(Array.from({ length: 9 }, (_, i) => {
              const t = (i / 8) * Math.PI, c = Math.cos(t), n = Math.sin(t);
              return { p: Y.V(x, o - c * (0.55 + 0.06 * Math.sin(x * 2.3)), 0.005 + Math.pow(n, 0.8) * high), n: [f.x * -c * 0.55, n * 0.9 + 0.1, f.y * -c * 0.55] };
            }));
            if (x >= to) break;
          }
          b.loft(rings, '#e8ecf2', { mat: 'snow', caps: false });
        };
        const gaps = [[walkAt.a, 1.4]];
        if (drive) gaps.push([drive.a, drive.wide / 2 + 0.6]);
        let from = -REACH;
        for (const [at, wide] of gaps.sort((p, q) => p[0] - q[0])) { if (at - wide > from) bank(CURB - 0.35, from, at - wide); from = Math.max(from, at + wide); }
        bank(CURB - 0.35, from, REACH);
        bank(FAR + 0.45, -REACH, REACH);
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
      if (!winter) tufts(Y, -hw - 14, -depth - 14, hw + 14, 16, 9000, ['#8f9a88', '#c2b990', '#80907a', '#d0c49a'], 0.14, (a, o) => o > 0 && Math.abs(a - (drive ? drive.a : walkAt.a)) < (drive ? drive.wide : 3.2) / 2 + 0.1);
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
      for (let x = -34; x < 40; x += 7) if (Math.abs(x - a) > wide + 2) tree(Y, x, 17, between(4.5, 6));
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

    if (kind === 'acreage') acreage();
    else if (kind === 'industrial') industrial();
    else if (season === 'build') building();
    else neighbourhood('done');
    for (const sow of sown) sow();
  }

  const OUTDOORS = 64; // added to a material to say it stands outside
  const kept = new Map();
  /* A choice as it is kept and passed about: the kind of place, and after a colon the season. Winter and a house
     still being built were once places of their own. */
  function choice(site) {
    let [kind, season = 'summer'] = String(site).split(':');
    if (kind === 'winter' || kind === 'build') [kind, season] = [DEFAULT, kind];
    if (!KINDS.some(([k]) => k === kind)) kind = DEFAULT;
    if (!SEASONS.some(([k]) => k === season) || (season === 'build' && !HOMES.includes(kind))) season = 'summer';
    return { kind, season };
  }
  /* The surroundings of the ground floor `elements`, the yard's surface at height `level`, as the lists a mesh is
     made of, or null for plain ground. */
  function make(elements, site, level, { builder, cut, holes = [] }) {
    const { kind, season } = choice(site);
    if (kind === 'none') return null;
    const plot = plotOf(elements);
    if (!plot) return null;
    const key = JSON.stringify([kind, season, level, plot, holes]);
    if (!kept.has(key)) {
      const b = builder();
      draw(b, holes.length ? { ...plot, holes, rooms: [...plot.rooms, ...holes] } : plot, kind, season, level, cut);
      if (kept.size > 3) kept.clear();
      const land = LAND[season === 'summer' ? kind : season];
      const solid = b.solid.packed(), none = new Float32Array(0);
      for (let i = 9; i < solid.length; i += 10) if (solid[i] >= 1) solid[i] += OUTDOORS;
      const ground = season === 'winter' ? 39 : season === 'build' ? 37 : kind === 'industrial' ? 38 : 32; // the land beyond, textured like what it carries on from
      kept.set(key, { land: [1, 3, 5].map((i) => parseInt(land.slice(i, i + 2), 16) / 255), landStuff: 1 + OUTDOORS + ground, solid, clear: b.clear.packed(), lines: none, clearLines: none, trimLines: none });
    }
    return kept.get(key);
  }

  const Site = { make, plotOf, frontOf, choice, OUTDOORS, KINDS, SEASONS, DEFAULT };
  if (node) module.exports = Site;
  else root.Site = Site;
})(this);
