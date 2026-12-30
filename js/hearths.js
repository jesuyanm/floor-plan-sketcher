/* Fireplaces and media walls: feature walls built out from the wall they stand against, with real openings the
   fire sits back inside. Same kit and axes as redrawn.js: x across the width, y from the back (-hd) to the front
   (+hd), heights in metres. Those that run to the ceiling take the room's height unless given their own. */
(function (root) {
  'use strict';

  const PLASTER = '#e9e2d5', LIME = '#d9d0c0', CALACATTA = '#ece9e3', NERO = '#3a3835', OAK = '#c6a57c', WALNUT = '#7a5a43',
    IRON = '#2e2c2a', SOOT = '#3b332e', CAST = '#ded6c6', GLOW = '#ffd99a', SCREEN = '#39434d';
  const STONES = ['#b5a893', '#a69884', '#c3b7a3', '#998b78', '#cdc2af'];
  const chosen = (el, usual) => (/^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : usual);
  /* The same run of numbers every time, so a stone wall does not reshuffle itself. */
  const jitter = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  function tools(kit) {
    const { k, el, w, h, hw, hd, b3, world, normal, rod, pad } = kit;
    const top = el.tall > 0 ? el.tall : Math.max(2.2, k.tall || 2.4);
    const prism = (pts, z0, z1, c, o) => b3.prism(pts.map(([x, y]) => k.at(x, y)), k.base + z0, k.base + z1, c, o);
    const box = (x0, y0, x1, y1, z0, z1, c, o) => {
      if (x1 - x0 > 0.001 && y1 - y0 > 0.001 && z1 - z0 > 0.001) prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, c, o);
    };
    /* One flat face, lit from the side `n` points to. */
    const face = (pts, n, c, mat) => {
      const to = normal(...n), v = pts.map((p) => ({ p: world(...p), n: to }));
      b3.loft([[v[0], v[1]], [v[3], v[2]]], c, { caps: false, mat });
    };
    const line = (a, b) => b3.stroke(world(...a), world(...b));
    /* An upright shape in x and height, given depth from y0 to y1: `lower` and `upper` are matching runs of
       [x, z], so that arches and curved mantels can be built a slice at a time. */
    const ribbon = (lower, upper, y0, y1, c, mat) => {
      for (let i = 0; i + 1 < lower.length; i++) {
        const a = lower[i], b = lower[i + 1], d = upper[i + 1], e = upper[i];
        face([[a[0], y1, a[1]], [b[0], y1, b[1]], [d[0], y1, d[1]], [e[0], y1, e[1]]], [0, 1, 0], c, mat);
        for (const [p, q, out] of [[a, b, -1], [e, d, 1]]) {
          const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
          face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [(-dz / l) * out, 0, (dx / l) * out], c, mat);
          line([p[0], y1, p[1]], [q[0], y1, q[1]]);
        }
      }
      for (const [i, s] of [[0, -1], [lower.length - 1, 1]]) {
        const a = lower[i], e = upper[i];
        face([[a[0], y0, a[1]], [a[0], y1, a[1]], [e[0], y1, e[1]], [e[0], y0, e[1]]], [s, 0, 0], c, mat);
        line([a[0], y1, a[1]], [e[0], y1, e[1]]);
      }
    };
    /* A wall of material with one rectangular opening in it, so what is inside sits back. */
    const around = (x0, x1, y0, y1, z0, z1, o, c, opts) => {
      box(x0, y0, o.x0, y1, z0, z1, c, opts);
      box(o.x1, y0, x1, y1, z0, z1, c, opts);
      box(o.x0, y0, o.x1, y1, z0, o.z0, c, opts);
      box(o.x0, y0, o.x1, y1, o.z1, z1, c, opts);
    };
    const flame = (cx, y, z, wide, tall, c) => {
      const ring = (dz, r, lean) => Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return { p: world(cx + lean + Math.cos(a) * r, y + Math.sin(a) * r * 0.45, z + dz), n: normal(Math.cos(a), Math.sin(a), 0.4) };
      });
      const lean = (jitter(cx * 40 + tall * 9) - 0.5) * wide * 0.8;
      b3.loft([ring(0, wide * 0.3, 0), ring(tall * 0.35, wide * 0.5, lean * 0.3), ring(tall * 0.72, wide * 0.24, lean), ring(tall, 0.003, lean * 0.6)], c, { mat: 'plain' });
    };
    /* Logs and flames along a firebox floor. */
    const fire = (x0, x1, y, z, tall, logs = true) => {
      const long = x1 - x0, n = Math.max(3, Math.round(long / 0.09));
      if (logs) for (let i = 0; i < Math.max(2, Math.round(long / 0.28)); i++) {
        const at = x0 + 0.04 + i * (long - 0.08) / Math.max(2, Math.round(long / 0.28));
        rod([at, y - 0.03 + jitter(i) * 0.03, z + 0.03], [Math.min(x1 - 0.02, at + 0.26), y + 0.02 - jitter(i + 3) * 0.03, z + 0.045], 0.028, 0.024, '#5d4634');
      }
      for (let i = 0; i < n; i++) {
        const cx = x0 + (long * (i + 0.5)) / n, high = tall * (0.45 + 0.55 * jitter(i * 7 + 1)) * (0.7 + 0.3 * Math.sin((Math.PI * (i + 0.5)) / n));
        flame(cx, y - 0.015, z + 0.03, Math.min(0.09, (long / n) * 1.15), high, '#e2842c');
        if (i % 2 === 0) flame(cx + 0.012, y + 0.012, z + 0.03, Math.min(0.055, long / n), high * 0.6, '#f5bd45');
      }
    };
    /* A dark firebox behind an opening, lit: its back and sides, the fire, a thin frame and the glass line. */
    const firebox = (o, yb, yf, { frame = IRON, logs = true, tall } = {}) => {
      box(o.x0, yb, o.x1, yb + 0.02, o.z0, o.z1, SOOT);
      box(o.x0, yb, o.x0 + 0.015, yf - 0.02, o.z0, o.z1, IRON);
      box(o.x1 - 0.015, yb, o.x1, yf - 0.02, o.z0, o.z1, IRON);
      box(o.x0, yb, o.x1, yf - 0.02, o.z0, o.z0 + 0.02, IRON);
      fire(o.x0 + 0.05, o.x1 - 0.05, yb + (yf - yb) * 0.55, o.z0 + 0.02, tall || (o.z1 - o.z0) * 0.62, logs);
      if (frame) {
        const t = 0.022;
        box(o.x0 - t, yf - 0.012, o.x1 + t, yf + 0.006, o.z1, o.z1 + t, frame);
        box(o.x0 - t, yf - 0.012, o.x1 + t, yf + 0.006, o.z0 - t, o.z0, frame);
        box(o.x0 - t, yf - 0.012, o.x0, yf + 0.006, o.z0, o.z1, frame);
        box(o.x1, yf - 0.012, o.x1 + t, yf + 0.006, o.z0, o.z1, frame);
      }
    };
    const tv = (cx, y, z, wide) => {
      const tall = wide * 0.57;
      box(cx - wide / 2, y, cx + wide / 2, y + 0.04, z, z + tall, IRON);
      box(cx - wide / 2 + 0.018, y + 0.04, cx + wide / 2 - 0.018, y + 0.046, z + 0.018, z + tall - 0.018, SCREEN, { mat: 'gloss' });
    };
    const vase = (x, y, z, r, tall, c) => {
      const ring = (dz, rr) => Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return { p: world(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + dz), n: normal(Math.cos(a), Math.sin(a), 0.2) };
      });
      b3.loft([ring(0, r * 0.6), ring(tall * 0.4, r), ring(tall * 0.75, r * 0.55), ring(tall, r * 0.4)], c, { inked: [3], mat: 'plain' });
    };
    const books = (x, y, z, n) => {
      let at = x;
      for (let i = 0; i < n; i++) {
        const thick = 0.022 + jitter(i + x * 10) * 0.02;
        box(at, y - 0.06, at + thick, y + 0.06, z, z + 0.17 + jitter(i * 3 + z) * 0.07, ['#8f9b80', '#b0694a', '#46566e', '#e9e3d7', '#6b5a48'][(i + Math.round(z * 10)) % 5]);
        at += thick + 0.003;
      }
    };
    /* Open shelves in a recess, lit from above each, with a few things on them. */
    const shelves = (x0, x1, y0, y1, z0, z1, back, board, n = 4) => {
      box(x0, y0, x1, y0 + 0.02, z0, z1, back);
      const gap = (z1 - z0) / n, cx = (x0 + x1) / 2, mid = (y0 + y1) / 2;
      for (let i = 0; i < n; i++) {
        const z = z0 + i * gap;
        box(x0, y0 + 0.02, x1, y1 - 0.01, z, z + 0.03, board, { mat: 'grain' });
        box(x0 + 0.04, y1 - 0.06, x1 - 0.04, y1 - 0.045, z + gap - 0.012, z + gap - 0.002, GLOW, { bare: true });
        if ((x1 - x0) < 0.25) vase(cx, mid, z + 0.03, 0.05, gap * 0.45, i % 2 ? '#bfa78d' : '#f4f1ea');
        else if (i % 2) { books(x0 + 0.04, mid, z + 0.03, 5); vase(x1 - 0.1, mid, z + 0.03, 0.055, Math.min(0.2, gap * 0.5), '#bfa78d'); }
        else { vase(x0 + 0.12, mid, z + 0.03, 0.065, Math.min(0.24, gap * 0.6), '#f4f1ea'); box(cx + 0.02, mid - 0.06, cx + 0.16, mid + 0.06, z + 0.03, z + 0.07, '#e9e3d7'); }
      }
    };
    /* A shaker door on a cabinet front at y. */
    const door = (x0, x1, y, z0, z1, c, knobLeft) => {
      const t = 0.055;
      box(x0, y, x1, y + 0.008, z0, z1, c);
      for (const [a, b, d, e] of [[x0, x1, z0, z0 + t], [x0, x1, z1 - t, z1], [x0, x0 + t, z0 + t, z1 - t], [x1 - t, x1, z0 + t, z1 - t]]) box(a, y + 0.008, b, y + 0.018, d, e, c);
      const knob = knobLeft ? x0 + t / 2 : x1 - t / 2;
      rod([knob, y + 0.018, (z0 + z1) / 2], [knob, y + 0.04, (z0 + z1) / 2], 0.012, 0.01, '#b3945c');
    };
    /* Fieldstone or ledgestone laid in courses over a face, around an opening. */
    const stonework = (x0, x1, y0, y1, z0, z1, o, course, long, round) => {
      const inside = (a, b, lo, hi) => o && b > o.x0 + 0.005 && a < o.x1 - 0.005 && hi > o.z0 + 0.005 && lo < o.z1 - 0.005;
      let row = 0;
      for (let z = z0; z < z1 - 0.01; row++) {
        const tall = Math.min(z1 - z, course * (0.7 + 0.6 * jitter(row + 2)));
        let x = x0, i = 0;
        while (x < x1 - 0.01) {
          let wide = Math.min(x1 - x, long * (0.55 + 0.9 * jitter(row * 31 + i)));
          if (x1 - x - wide < long * 0.3) wide = x1 - x;
          const proud = jitter(row * 17 + i * 5) * (round ? 0.05 : 0.03), c = STONES[Math.floor(jitter(row * 13 + i * 7) * STONES.length)];
          const lay = (a, b, lo, hi) => {
            if (b - a < 0.02 || hi - lo < 0.02) return;
            if (round) { // a rough stone with its corners knocked off, uneven so no two sit alike
              const l = a + 0.004, r = b - 0.004, t = hi - 0.008, cut = Math.min(0.05, (r - l) * 0.3, (t - lo) * 0.3), k1 = 0.5 + jitter(a * 37 + lo), k2 = 0.5 + jitter(b * 41 + hi);
              ribbon([[l, lo + cut * k1], [l + cut * k2, lo], [r - cut * k1, lo], [r, lo + cut * k2]],
                [[l, t - cut * k2], [l + cut * k1, t], [r - cut * k2, t], [r, t - cut * k1]], y0, y1 + proud, c, 'stone');
            }
            else box(a, y0, b - 0.004, y1 + proud, lo, hi - 0.004, c, { mat: 'stone', flat: true });
          };
          if (!inside(x, x + wide, z, z + tall)) lay(x, x + wide, z, z + tall);
          else { // cut to the opening
            if (x < o.x0) lay(x, o.x0, z, z + tall);
            if (x + wide > o.x1) lay(o.x1, x + wide, z, z + tall);
            const a = Math.max(x, o.x0), b = Math.min(x + wide, o.x1);
            if (z < o.z0) lay(a, b, z, o.z0);
            if (z + tall > o.z1) lay(a, b, o.z1, z + tall);
          }
          x += wide; i++;
        }
        z += tall;
      }
    };
    /* Points round a rounded front: flat across the middle, curving back to the wall over `r` at each end. */
    const bowed = (x0, x1, y0, y1, r) => {
      const q = Math.min(r, (x1 - x0) / 2, y1 - y0), pts = [[x0, y0], [x1, y0]];
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); pts.push([x1 - q + Math.cos(a) * q, y1 - q + Math.sin(a) * q]); }
      for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + (i / 8) * (Math.PI / 2); pts.push([x0 + q + Math.cos(a) * q, y1 - q + Math.sin(a) * q]); }
      return pts;
    };
    return { top, prism, box, face, line, ribbon, around, fire, firebox, tv, vase, books, shelves, door, stonework, bowed, flame, el, w, h, hw, hd, rod, pad, b3, world, normal, k };
  }

  function candlestick(t, x, y, z, tall) {
    const c = '#ece6da';
    t.rod([x, y, z], [x, y, z + 0.015], 0.035, 0.03, c, { sides: 14 });
    t.rod([x, y, z + 0.015], [x, y, z + tall * 0.66], 0.012, 0.016, c);
    for (const at of [0.2, 0.45, 0.66]) t.rod([x, y, z + tall * at - 0.008], [x, y, z + tall * at + 0.008], 0.024, 0.024, c, { sides: 14 });
    t.rod([x, y, z + tall * 0.66], [x, y, z + tall], 0.011, 0.009, '#f6efdd', { sides: 8 });
  }
  /* A ceramic jar with fine upright ribs. */
  function ribbed(t, x, y, z, r, tall, c) {
    const ring = (dz, rr) => Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2, out = rr * (i % 2 ? 0.92 : 1);
      return { p: t.world(x + Math.cos(a) * out, y + Math.sin(a) * out, z + dz), n: t.normal(Math.cos(a + (i % 2 ? 0.2 : -0.2)), Math.sin(a + (i % 2 ? 0.2 : -0.2)), 0.15) };
    });
    t.b3.loft([ring(0, r * 0.6), ring(tall * 0.35, r), ring(tall * 0.72, r * 0.8), ring(tall * 0.86, r * 0.3), ring(tall, r * 0.38)], c, { mat: 'plain', inked: [0, 4], ribs: [0, 6, 12, 18] });
  }

  /* ---------- soft plaster work: no ink, curved surfaces shaded smooth ---------- */
  const soft = (kit) => {
    const t = tools(kit), { b3, world, normal, box, hd } = { ...kit, ...t };
    const P = { mat: 'plaster', quiet: true, flat: true };
    b3.role = 'Plaster'; // whatever is not given another name (the piece's own role is put back after it)
    // where the wall meets the floor behind it, marked for the line drawing
    b3.stroke(world(-kit.hw, -hd, 0.001), world(kit.hw, -hd, 0.001));
    const block = (x0, y0, x1, y1, z0, z1, c, mat = 'plaster') => box(x0, y0, x1, y1, z0, z1, c, { mat, quiet: true, flat: true });
    const V = (x, y, z, n) => ({ p: world(x, y, z), n: normal(...n) });
    /* What is drawn inside is one named part in the colours panel. */
    const part = (name, draw) => { const before = b3.role; b3.role = name; try { draw(); } finally { b3.role = before; } };
    const things = kit.el.bare !== true; // vases, books and pictures can be left out
    /* The surface between two matching runs of points. */
    const skin = (a, b, c, mat = 'plaster') => { for (let i = 0; i + 1 < a.length; i++) b3.loft([[a[i], a[i + 1]], [b[i], b[i + 1]]], c, { caps: false, mat }); };
    const span = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
    /* A wall with an arched opening: the face, and the curved underside running back to y0. */
    const arched = (x0, x1, spring, rise, top, y0, y1, c) => {
      const cx = (x0 + x1) / 2, r = (x1 - x0) / 2, xs = span(-1, 1, 48).map((u) => cx + r * Math.sin((u * Math.PI) / 2));
      const z = (x) => spring + rise * Math.sqrt(Math.max(0, 1 - ((x - cx) / r) ** 2));
      skin(xs.map((x) => V(x, y1, z(x), [0, 1, 0])), xs.map((x) => V(x, y1, top, [0, 1, 0])), c);
      const under = (x, y) => { const nx = -(x - cx) / (r * r), nz = -(z(x) - spring) / (rise * rise), l = Math.hypot(nx, nz) || 1; return V(x, y, z(x), [nx / l, 0, nz / l]); };
      skin(xs.map((x) => under(x, y0)), xs.map((x) => under(x, y1)), c);
    };
    /* A rounded upright corner: a quarter of a cylinder about (cx, cy), from angle a0 to a1. */
    const corner = (cx, cy, r, a0, a1, z0, z1, c) => {
      const run = (z) => span(a0, a1, 10).map((a) => V(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z, [Math.cos(a), Math.sin(a), 0]));
      skin(run(z0), run(z1), c);
    };
    /* A turned thing: [radius, height] pairs from the foot up. */
    const lathe = (x, y, z, profile, c, mat = 'plain') => {
      b3.loft(profile.map(([r, h], i) => {
        const [ra, ha] = profile[Math.max(0, i - 1)], [rb, hb] = profile[Math.min(profile.length - 1, i + 1)], l = Math.hypot(rb - ra, hb - ha) || 1;
        return span(0, 2 * Math.PI, 18).slice(1).map((a) => V(x + Math.cos(a) * r, y + Math.sin(a) * r, z + h, [(Math.cos(a) * (hb - ha)) / l, (Math.sin(a) * (hb - ha)) / l, -(rb - ra) / l]));
      }), c, { mat, caps: true });
    };
    const pot = (x, y, z, r, tall, c) => things && part('Vases and pots', () => lathe(x, y, z, [[r * 0.55, 0], [r * 0.85, tall * 0.12], [r, tall * 0.38], [r * 0.92, tall * 0.62], [r * 0.45, tall * 0.8], [r * 0.34, tall * 0.9], [r * 0.46, tall]], c));
      const books = (x, y, z, n) => things && part('Books', () => t.books(x, y, z, n));
    /* A cushion: square-shouldered, plump in the middle. */
    const pillow = (x, y, z, wide, deep, tall, c) => part('Cushions', () => {
      b3.loft(span(-1, 1, 12).map((u) => {
        const fat = Math.max(0.12, (1 - u ** 4) ** 0.5);
        return span(0, 2 * Math.PI, 16).slice(1).map((a) => {
          const cs = Math.cos(a), sn = Math.sin(a), sq = (v) => Math.sign(v) * Math.abs(v) ** 0.55;
          return V(x + (u * wide) / 2, y + (sq(cs) * deep * fat) / 2, z + tall / 2 + (sq(sn) * tall * (0.7 + 0.3 * fat)) / 2, [u ** 3 * 0.8, cs, sn]);
        });
      }), c, { mat: 'weave', caps: true });
    });
    /* A split log, a little crooked, pale where it was sawn. */
    const log = (a, b, r, c, seed = 1) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, f = d.map((v) => v / l);
      const u = Math.abs(f[2]) < 0.9 ? [-f[1], f[0], 0] : [1, 0, 0], ul = Math.hypot(...u), uu = u.map((v) => v / ul);
      const w = [f[1] * uu[2] - f[2] * uu[1], f[2] * uu[0] - f[0] * uu[2], f[0] * uu[1] - f[1] * uu[0]];
      const ring = (s, rr) => span(0, 2 * Math.PI, 9).slice(1).map((t2, i) => {
        const n = [0, 1, 2].map((k) => uu[k] * Math.cos(t2) + w[k] * Math.sin(t2)), rough = rr * (0.82 + 0.36 * jitter(seed * 13 + i * 3 + s * 7));
        return V(a[0] + d[0] * s + n[0] * rough, a[1] + d[1] * s + n[1] * rough, a[2] + d[2] * s + n[2] * rough, n);
      });
      b3.loft([ring(0, r), ring(0.33, r * 1.06), ring(0.68, r * 0.95), ring(1, r * 0.9)], c, { mat: 'grain', caps: false });
      for (const [s, out] of [[0, -0.004], [1, 0.004]]) b3.loft([ring(s, r * (s ? 0.9 : 1)), ring(s + out / l, r * 0.2)], '#b89a74', { mat: 'grain', caps: true });
    };
    /* A small soft flame, bright at the heart and darker at the tip. */
    const lick = (x, y, z, wide, tall, seed) => {
      const lean = (jitter(seed) - 0.5) * wide * 1.6;
      const ring = (h, r, at) => span(0, 2 * Math.PI, 8).slice(1).map((a) => V(x + lean * at + Math.cos(a) * r, y + Math.sin(a) * r * 0.35, z + h, [Math.cos(a), Math.sin(a), 0]));
      const rows = [[0, 0.3, 0], [0.18, 0.5, 0.1], [0.4, 0.38, 0.45], [0.65, 0.2, 0.2], [1, 0.015, 0.9]];
      for (const [i, c] of [[0, '#ffe3a0'], [1, '#ffbd55'], [2, '#f28a2c'], [3, '#c9551f']]) b3.loft([rows[i], rows[i + 1]].map(([h, r, at]) => ring(h * tall, r * wide, at)), c, { mat: 'flame', caps: false });
    };
    /* A fire laid on a grate: stacked logs, embers under them and a few flames between. */
    const hearthFire = (x0, x1, y, z, flames = 0.17) => part('Logs', () => {
      if (flames) flames *= 1.7;
      const cx = (x0 + x1) / 2, long = x1 - x0, bark = ['#6a5645', '#8d7b69', '#57473a', '#9a8a76'];
      for (let i = 0; i < 26; i++) block(x0 + jitter(i) * (long - 0.05), y - 0.07 + jitter(i + 40) * 0.12, x0 + jitter(i) * (long - 0.05) + 0.045, y - 0.03 + jitter(i + 40) * 0.12, z, z + 0.012 + jitter(i + 9) * 0.02, i % 7 ? '#2b2522' : '#e0702a', i % 7 ? 'stone' : 'flame');
      for (const [i, x] of span(x0 + 0.06, x1 - 0.06, Math.max(3, Math.round(long / 0.13))).entries()) block(x - 0.008, y - 0.09, x + 0.008, y + 0.09, z + 0.02, z + 0.035, '#1b1a19', 'metal');
      log([x0 + 0.02, y - 0.04, z + 0.075], [cx + long * 0.12, y - 0.02, z + 0.08], 0.043, bark[0], 2);
      log([cx - long * 0.1, y - 0.05, z + 0.08], [x1 - 0.02, y - 0.03, z + 0.07], 0.04, bark[1], 5);
      log([x0 + long * 0.1, y + 0.06, z + 0.07], [x1 - long * 0.12, y + 0.05, z + 0.072], 0.034, bark[2], 8);
      log([x0 + long * 0.16, y + 0.05, z + 0.13], [cx + long * 0.2, y - 0.05, z + 0.17], 0.036, bark[3], 11);
      log([x1 - long * 0.14, y + 0.045, z + 0.135], [cx - long * 0.18, y - 0.045, z + 0.19], 0.03, bark[1], 14);
      if (flames) part('Flames', () => { for (let i = 0; i < 9; i++) lick(x0 + long * (0.2 + 0.075 * i) + (jitter(i * 5) - 0.5) * 0.04, y + 0.01 + (jitter(i) - 0.5) * 0.05, z + 0.09 + jitter(i * 3) * 0.04, 0.05 + jitter(i * 7) * 0.05, flames * (0.45 + 0.9 * jitter(i * 11 + 2)) * Math.sin(Math.PI * (i + 1) / 10), i * 17 + 3); });
    });
    /* The inside of a fireplace: dark lining, brick laid herringbone on the back if asked, and the fire. */
    const cavity = (o, yb, yf, { brick = false, flames = 0.17, glass = false, frame = 0 } = {}) => part('Firebox', () => {
      block(o.x0, yb, o.x1, yb + 0.02, o.z0, o.z1, '#1e1c1a', 'stone');
      block(o.x0, yb + 0.02, o.x0 + 0.018, yf - 0.02, o.z0, o.z1, '#2a2725', 'stone');
      block(o.x1 - 0.018, yb + 0.02, o.x1, yf - 0.02, o.z0, o.z1, '#2a2725', 'stone');
      block(o.x0, yb + 0.02, o.x1, yf - 0.02, o.z0, o.z0 + 0.012, '#242220', 'stone');
      if (brick) {
        const L = 0.11, W = 0.035, k = Math.SQRT1_2, at = (x, z) => V(x, yb + 0.023, z, [0, 1, 0]);
        for (let col = 0, x = o.x0 + 0.06; x < o.x1 - 0.04; col++, x += L * k) for (let z = o.z0 + 0.03; z < o.z1 - 0.1; z += W * 1.55) {
          const s = col % 2 ? -1 : 1, ax = x - (L * k) / 2, az = z + (s < 0 ? L * k : 0), bx = ax + L * k * 0.95, bz = az + s * L * k * 0.95;
          if (bx > o.x1 - 0.02 || Math.max(az, bz) > o.z1 - 0.04) continue;
          part('Fire bricks', () => skin([at(ax, az), at(bx, bz)], [at(ax, az + W), at(bx, bz + W)], jitter(col * 31 + z * 97) > 0.5 ? '#57493f' : '#3c332d', 'stone'));
        }
      }
      hearthFire(o.x0 + 0.07, o.x1 - 0.07, (yb + yf) / 2, o.z0 + 0.012, flames);
      if (frame) for (const [a, b, lo, hi] of [[o.x0 - frame, o.x1 + frame, o.z1, o.z1 + frame], [o.x0 - frame, o.x1 + frame, o.z0 - frame, o.z0], [o.x0 - frame, o.x0, o.z0, o.z1], [o.x1, o.x1 + frame, o.z0, o.z1]]) block(a, yf - 0.012, b, yf + 0.012, lo, hi, '#171716', 'metal');
      if (glass) box(o.x0, yf - 0.012, o.x1, yf - 0.006, o.z0, o.z1, '#3a4248', { mat: 'gloss', alpha: 0.14, bare: true, flat: true });
    });
    /* A leafy branch standing out of a pot: a thin stem and small pointed leaves. */
    const sprig = (x, y, z, tall, seed) => things && part('Branches', () => {
      for (let s2 = 0; s2 < 5; s2++) {
        const tip = [x + (jitter(seed + s2) - 0.5) * tall * 0.8, y + (jitter(seed + s2 + 9) - 0.5) * 0.14, z + tall * (0.6 + 0.4 * jitter(seed + s2 + 4))];
        kit.rod([x, y, z], tip, 0.005, 0.0025, '#6b5640');
        for (let i = 1; i < 12; i++) {
          const at = [0, 1, 2].map((k) => [x, y, z][k] + (tip[k] - [x, y, z][k]) * (i / 12)), side = i % 2 ? 1 : -1, dx = side * (0.03 + 0.02 * jitter(seed * i)), dz = 0.018 + 0.02 * jitter(i + s2);
          const n = [0, 1, 0];
          skin([V(at[0], at[1], at[2], n), V(at[0] + dx * 0.5, at[1] + 0.004, at[2] + dz, n)], [V(at[0] + dx * 0.6, at[1], at[2] + dz * 0.1, n), V(at[0] + dx, at[1], at[2] + dz * 0.9, n)], i % 3 ? '#6f7b58' : '#87906c', 'plain');
        }
      }
    });
    /* A brass wall light with a small cream shade, lit. */
    const sconce = (x, y, z) => things && part('Wall lights', () => {
      block(x - 0.035, y, x + 0.035, y + 0.012, z - 0.09, z + 0.09, '#b8975a', 'metal');
      kit.rod([x, y + 0.012, z - 0.03], [x, y + 0.09, z - 0.03], 0.009, 0.009, '#b8975a');
      kit.rod([x, y + 0.09, z - 0.03], [x, y + 0.09, z + 0.04], 0.009, 0.009, '#b8975a');
      lathe(x, y + 0.09, z + 0.04, [[0.055, 0], [0.042, 0.05], [0.03, 0.095]], '#efe6d2');
      lathe(x, y + 0.09, z + 0.035, [[0.001, 0], [0.028, 0.004], [0.001, 0.008]], '#ffdf9a', 'flame');
    });
    return { ...t, P, block, V, skin, span, arched, corner, lathe, pot, pillow, cavity, log, part, books, sprig, sconce, things };
  };
  const DRAW = {
    /* A limewashed chimney breast to the ceiling, a long low flame, and a stone bench floating under it. */
    linearwall: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, c = chosen(el, LIME), yf = hd - 0.13;
      const o = { x0: -hw * 0.72, x1: hw * 0.72, z0: 0.52, z1: 0.92 };
      t.around(-hw, hw, -hd, yf, 0, top, o, c, { mat: 'stone', flat: true });
      t.firebox(o, -hd + 0.05, yf, { logs: false });
      box(-hw, yf, hw, hd, 0.22, 0.38, '#b9b2a6', { mat: 'stone' });
      t.vase(-hw + 0.3, hd - 0.07, 0.38, 0.09, 0.34, '#f4f1ea');
    },
    /* Bookmatched marble slab from floor to ceiling around a wide black firebox. */
    marblewall: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, c = chosen(el, CALACATTA), yf = hd - 0.1;
      const o = { x0: -hw * 0.6, x1: hw * 0.6, z0: 0.46, z1: 0.96 };
      t.around(-hw, hw, -hd, yf, 0, top, o, c, { mat: 'veined', flat: true });
      t.line([0, yf, o.z1], [0, yf, top]); // where the two slabs meet
      t.line([0, yf, 0], [0, yf, o.z0]);
      t.firebox(o, -hd + 0.05, yf);
      box(-hw, yf, hw, hd, 0, 0.09, c, { mat: 'veined' });
    },
    /* Ledgestone to the ceiling with a solid oak beam for a mantel. */
    ledgestone: (kit) => {
      const t = tools(kit), { box, hw, hd, top } = t, yf = hd - 0.2;
      const o = { x0: -0.56, x1: 0.56, z0: 0.46, z1: 1.02 };
      t.around(-hw + 0.01, hw - 0.01, -hd, yf - 0.05, 0, top, o, '#8f8272');
      t.stonework(-hw, hw, yf - 0.05, yf, 0, top, o, 0.085, 0.3, false);
      t.firebox(o, -hd + 0.06, yf);
      box(-hw * 0.82, yf, hw * 0.82, hd - 0.03, 1.24, 1.38, chosen(t.el, WALNUT), { mat: 'grain' });
      box(-hw, yf, hw, hd, 0, 0.16, '#b9b0a0', { mat: 'stone' });
      t.vase(-hw * 0.6, yf + 0.08, 1.38, 0.08, 0.3, '#f4f1ea');
      t.vase(-hw * 0.45, yf + 0.08, 1.38, 0.05, 0.18, '#bfa78d');
      t.books(hw * 0.4, yf + 0.08, 1.38, 4);
    },
    /* Rounded fieldstone, a heavy timber mantel, a raised hearth and a niche stacked with logs. */
    cabinfire: (kit) => {
      const t = tools(kit), { box, rod, hw, hd, top } = t, yf = hd - 0.3;
      const logs = { x0: hw - 0.46, x1: hw - 0.08, z0: 0.34, z1: 1.14 }, o = { x0: -hw * 0.56, x1: hw * 0.2, z0: 0.34, z1: 1.0 };
      box(-hw + 0.02, -hd, o.x0, yf - 0.08, 0, top, '#857868');
      box(o.x1, -hd, logs.x0, yf - 0.08, 0, top, '#857868');
      box(logs.x1, -hd, hw - 0.02, yf - 0.08, 0, top, '#857868');
      box(o.x0, -hd, o.x1, yf - 0.08, o.z1, top, '#857868');
      box(logs.x0, -hd, logs.x1, yf - 0.08, logs.z1, top, '#857868');
      box(o.x0, -hd, o.x1, yf - 0.08, 0, o.z0, '#857868');
      box(logs.x0, -hd, logs.x1, yf - 0.08, 0, logs.z0, '#857868');
      t.stonework(-hw, o.x1 + 0.05, yf - 0.08, yf, 0.34, top, o, 0.17, 0.3, true);
      t.stonework(o.x1 + 0.05, hw, yf - 0.08, yf, 0.34, top, logs, 0.17, 0.3, true);
      t.firebox(o, -hd + 0.06, yf, { frame: IRON });
      box(logs.x0, -hd, logs.x1, -hd + 0.02, logs.z0, logs.z1, SOOT);
      for (let row = 0; row < 5; row++) for (let i = 0; i < 3; i++) {
        const x = logs.x0 + 0.07 + i * 0.12 + (row % 2) * 0.03, z = logs.z0 + 0.065 + row * 0.11;
        rod([x, -hd + 0.04, z], [x, yf - 0.05, z], 0.055, 0.055, row % 2 ? '#8a6a4e' : '#76583f', { sides: 12 });
        rod([x, yf - 0.05, z], [x, yf - 0.042, z], 0.04, 0.04, '#d3b48a', { sides: 12, ink: false });
      }
      box(-hw * 0.86, yf - 0.02, hw * 0.5, hd - 0.08, 1.2, 1.4, chosen(t.el, '#8a6647'), { mat: 'grain' });
      for (const x of [-hw * 0.7, hw * 0.34]) box(x - 0.05, yf - 0.02, x + 0.05, yf + 0.14, 1.06, 1.2, '#6f5139', { mat: 'grain' });
      box(-hw, yf - 0.08, hw, hd, 0, 0.34, '#a89d8c', { mat: 'stone' });
      t.vase(-hw * 0.6, yf + 0.1, 1.4, 0.09, 0.26, '#46566e');
    },
    /* Smooth plaster with a tall arch let into it and a low curved bench running past. */
    archfire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el, ribbon } = t, c = chosen(el, PLASTER), yf = hd - 0.2;
      const r = Math.min(0.66, hw - 0.3), spring = Math.max(0.9, Math.min(top - r - 0.3, 1.3)), foot = 0.34;
      const arch = Array.from({ length: 19 }, (_, i) => { const a = Math.PI - (i / 18) * Math.PI; return [Math.cos(a) * r, spring + Math.sin(a) * r]; });
      box(-hw, -hd, -r, yf, 0, top, c, { mat: 'plain', flat: true });
      box(r, -hd, hw, yf, 0, top, c, { mat: 'plain', flat: true });
      box(-r, -hd, r, yf, 0, foot, c, { mat: 'plain' });
      ribbon(arch, arch.map(([x]) => [x, top]), -hd, yf, c, 'plain');
      box(-r, -hd, r, -hd + 0.06, foot, spring + r, '#d6cbba', { mat: 'plain' }); // the back of the niche
      const o = { x0: -r * 0.62, x1: r * 0.62, z0: foot + 0.14, z1: foot + 0.68 };
      t.around(-r + 0.02, r - 0.02, -hd + 0.06, -hd + 0.2, foot, o.z1 + 0.12, o, c, { mat: 'plain' });
      t.firebox(o, -hd + 0.07, -hd + 0.2);
      t.prism(t.bowed(-hw, hw, yf, hd, 0.22), 0.24, foot, c, { mat: 'plain' });
      box(-hw + 0.05, yf, hw - 0.3, hd - 0.1, 0, 0.24, c, { mat: 'plain' });
      t.vase(-r * 0.55, yf - 0.06, foot, 0.11, 0.3, '#bfa78d');
    },
    /* A chimney breast with soft rounded corners, over a hearth that sweeps round with it. */
    curvedfire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el, prism, bowed } = t, c = chosen(el, PLASTER);
      const wide = hw * 0.78, yf = hd - 0.22, r = Math.min(0.3, yf + hd);
      const o = { x0: -wide * 0.55, x1: wide * 0.55, z0: 0.5, z1: 1.0 };
      prism(bowed(-wide, wide, -hd, yf, r), 0, o.z0, c, { mat: 'plain', flat: true });
      prism(bowed(-wide, wide, -hd, yf, r), o.z1, top, c, { mat: 'plain', flat: true });
      for (const s of [-1, 1]) { // the curved piers either side of the fire
        const pts = [[s * o.x1, -hd], [s * wide, -hd]];
        for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); pts.push([s * (wide - r + Math.cos(a) * r), yf - r + Math.sin(a) * r]); }
        pts.push([s * o.x1, yf]);
        prism(s > 0 ? pts : pts.reverse(), o.z0, o.z1, c, { mat: 'plain', flat: true });
      }
      t.firebox(o, -hd + 0.05, yf, { frame: null });
      prism(bowed(-hw, hw, -hd, hd, 0.4), 0.22, 0.34, c, { mat: 'plain' });
      prism(bowed(-hw * 0.9, hw * 0.9, -hd, hd - 0.1, 0.32), 0, 0.22, c, { mat: 'plain' });
      t.vase(hw * 0.84, yf - 0.05, 0.34, 0.1, 0.42, '#6b5a48');
    },
    /* A half-round column of fine reeds with the fire set into its face. */
    flutedfire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el, prism } = t, c = chosen(el, PLASTER);
      const o = { x0: -hw * 0.45, x1: hw * 0.45, z0: 0.48, z1: 0.94 }, yf = hd - 0.1;
      const front = (x) => -hd + (yf + hd) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / hw), 4)), 0.5);
      const n = Math.max(12, Math.round(t.w / 0.09)), each = t.w / n;
      for (let i = 0; i < n; i++) {
        const a = -hw + i * each, b = a + each, y = front((a + b) / 2);
        const reed = [[a + 0.004, -hd], [b - 0.004, -hd], [b - 0.004, y - 0.02], [(a + b) / 2 + each * 0.2, y], [(a + b) / 2 - each * 0.2, y], [a + 0.004, y - 0.02]];
        const through = b <= o.x0 || a >= o.x1;
        const opts = { mat: 'plain', flat: true, bare: true };
        if (through) prism(reed, 0, top, c, opts);
        else { prism(reed, 0, o.z0, c, opts); prism(reed, o.z1, top, c, opts); }
        if (i % 2 === 0) t.line([(a + b) / 2, y, through ? 0 : o.z1], [(a + b) / 2, y, top]);
      }
      t.firebox(o, -hd + 0.05, yf, { frame: '#b3945c' });
      box(o.x0 - 0.06, yf - 0.03, o.x1 + 0.06, hd, o.z0 - 0.08, o.z0 - 0.022, '#b9b2a6', { mat: 'stone' });
    },
    /* A carved marble mantelpiece with a curved frieze, a tall arched gilt mirror above and panel mouldings. */
    parisfire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el, ribbon, line } = t, m = chosen(el, CALACATTA), wall = '#efeae0', gilt = '#b3945c';
      const yw = -hd + 0.06, yf = -hd + 0.26, inner = hw - 0.3;
      box(-hw, -hd, hw, yw, 0, top, wall, { mat: 'plain', flat: true });
      for (const [x0, x1, z0, z1] of [[-hw + 0.05, -hw + 0.24, 1.45, top - 0.18], [hw - 0.24, hw - 0.05, 1.45, top - 0.18]]) { // panel mouldings
        for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.025], [x0, x1, z1 - 0.025, z1], [x0, x0 + 0.025, z0, z1], [x1 - 0.025, x1, z0, z1]]) box(a, yw, b, yw + 0.016, c, d, wall);
      }
      const curve = (from, to, z, sag) => Array.from({ length: 15 }, (_, i) => { const u = i / 14, x = from + (to - from) * u; return [x, z - sag * Math.pow(Math.abs(u * 2 - 1), 2)]; });
      const under = curve(-inner + 0.1, inner - 0.1, 0.9, 0.12);
      ribbon(under, under.map(([x]) => [x, 1.06]), yw, yf - 0.03, m, 'marble');
      for (const s of [-1, 1]) { // the legs, each with a plinth and a scrolled head
        const a = Math.min(s * (inner - 0.1), s * (inner + 0.1)), b = a + 0.2;
        box(a, yw, b, yf - 0.03, 0, 1.06, m, { mat: 'marble' });
        box(a - 0.015, yw, b + 0.015, yf, 0, 0.14, m, { mat: 'marble' });
        box(a + 0.04, yf - 0.03, b - 0.04, yf, 0.18, 0.78, m, { mat: 'marble' });
        t.rod([a + 0.03, yf - 0.02, 0.9], [b - 0.03, yf - 0.02, 0.9], 0.055, 0.055, m, { sides: 14 });
      }
      for (let i = -3; i <= 3; i++) t.rod([i * 0.022, yf - 0.03, 0.98], [i * 0.05, yf - 0.005, 0.99 + (3 - Math.abs(i)) * 0.012], 0.014, 0.006, m); // the shell in the middle
      box(-inner - 0.16, yw, inner + 0.16, yf + 0.02, 1.06, 1.1, m, { mat: 'marble' });
      box(-inner - 0.2, yw, inner + 0.2, yf + 0.05, 1.1, 1.15, m, { mat: 'marble' });
      const o = { x0: -inner + 0.18, x1: inner - 0.18, z0: 0.04, z1: 0.72 };
      t.around(-inner + 0.1, inner - 0.1, yw, yf - 0.08, 0, 0.86, o, '#4a4540', { mat: 'stone' });
      t.firebox(o, yw + 0.01, yf - 0.08, { frame: gilt });
      // the mirror, arched at the head
      const r = inner * 0.62, spring = Math.max(1.6, top - r - 0.22);
      const arc = (rr) => Array.from({ length: 17 }, (_, i) => { const a = Math.PI - (i / 16) * Math.PI; return [Math.cos(a) * rr, spring + Math.sin(a) * rr]; });
      box(-r + 0.045, yw, r - 0.045, yw + 0.012, 1.19, spring, '#c4d0d2', { mat: 'gloss' });
      ribbon(arc(r - 0.045).map(([x]) => [x, spring]), arc(r - 0.045), yw, yw + 0.012, '#c4d0d2', 'gloss');
      ribbon(arc(r - 0.045), arc(r), yw, yw + 0.04, gilt, 'metal');
      for (const s of [-1, 1]) box(Math.min(s * (r - 0.045), s * r), yw, Math.max(s * (r - 0.045), s * r), yw + 0.04, 1.15, spring, gilt);
      line([-0.1, yw + 0.014, 1.4], [0.18, yw + 0.014, 1.8]);
      box(-hw, -hd, hw, hd, 0, 0.035, m, { mat: 'marble' });
      for (const s of [-1, 1]) { // candlesticks
        t.rod([s * inner, yf - 0.04, 1.15], [s * inner, yf - 0.04, 1.4], 0.018, 0.01, gilt);
        t.rod([s * inner, yf - 0.04, 1.4], [s * inner, yf - 0.04, 1.56], 0.011, 0.011, '#f4f1ea');
      }
    },
    /* A simple deep-moulded cast stone mantel, the hand-finished kind. */
    caststone: (kit) => {
      const t = tools(kit), { box, hw, hd, el } = t, c = chosen(el, CAST), yf = hd - 0.22;
      const o = { x0: -hw + 0.34, x1: hw - 0.34, z0: 0.14, z1: 0.94 };
      t.around(-hw + 0.1, hw - 0.1, -hd, yf, 0, 1.18, o, c, { mat: 'stone' });
      for (const [grow, proud] of [[0.11, 0.025], [0.05, 0.045]]) {
        box(o.x0 - grow, yf, o.x0 - grow + 0.05, yf + proud, 0.1, o.z1 + grow, c, { mat: 'stone' });
        box(o.x1 + grow - 0.05, yf, o.x1 + grow, yf + proud, 0.1, o.z1 + grow, c, { mat: 'stone' });
        box(o.x0 - grow + 0.05, yf, o.x1 + grow - 0.05, yf + proud, o.z1 + grow - 0.05, o.z1 + grow, c, { mat: 'stone' });
      }
      box(-hw + 0.06, -hd, hw - 0.06, yf + 0.06, 1.18, 1.23, c, { mat: 'stone' });
      box(-hw, -hd, hw, yf + 0.11, 1.23, 1.31, c, { mat: 'stone' });
      t.firebox(o, -hd + 0.04, yf);
      box(-hw, -hd, hw, hd, 0, 0.1, c, { mat: 'stone' });
      t.vase(-hw + 0.25, -hd + 0.12, 1.31, 0.09, 0.32, '#f4f1ea');
      t.vase(hw - 0.3, -hd + 0.12, 1.31, 0.06, 0.2, '#bfa78d');
    },
    /* A media wall: the screen in a plaster breast over a linear fire, lit shelves either side. */
    mediawall: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, c = chosen(el, '#cfc5b4'), yf = hd - 0.06;
      const mid = hw * 0.56;
      const o = { x0: -mid * 0.86, x1: mid * 0.86, z0: 0.46, z1: 0.86 };
      t.around(-mid, mid, -hd, yf, 0, top, o, c, { mat: 'stone', flat: true });
      t.firebox(o, -hd + 0.05, yf, { logs: true });
      t.tv(0, yf, 1.14, Math.min(1.65, mid * 1.55));
      box(-mid - 0.01, yf, mid + 0.01, hd, 0.96, 1.04, c, { mat: 'stone' });
      for (const [x0, x1] of [[-hw, -mid], [mid, hw]]) {
        box(x0, -hd, x0 + 0.03, yf - 0.06, 0, top, c);
        box(x1 - 0.03, -hd, x1, yf - 0.06, 0, top, c);
        box(x0, -hd, x1, yf - 0.06, top - 0.14, top, c);
        box(x0 + 0.03, -hd, x1 - 0.03, yf - 0.06, 0, 0.52, chosen(el, WALNUT), { mat: 'grain' });
        t.line([(x0 + x1) / 2, yf - 0.06, 0.03], [(x0 + x1) / 2, yf - 0.06, 0.5]);
        t.shelves(x0 + 0.03, x1 - 0.03, -hd, yf - 0.06, 0.55, top - 0.14, WALNUT, OAK, 4);
      }
    },
    /* Fine oak slats to the ceiling, a floating stone shelf, a long fire and the screen. */
    slatmedia: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, oak = chosen(el, OAK), yb = hd - 0.3, yf = hd - 0.22;
      const o = { x0: -hw * 0.62, x1: hw * 0.62, z0: 0.4, z1: 0.78 };
      t.around(-hw, hw, -hd, yb, 0, top, o, '#5d4a3a', { mat: 'grain', flat: true });
      const n = Math.round(t.w / 0.085), each = t.w / n;
      for (let i = 0; i < n; i++) {
        const a = -hw + i * each + 0.014, b = a + each - 0.028;
        if (b <= o.x0 || a >= o.x1) box(a, yb, b, yf, 0, top, oak, { mat: 'grain', flat: true });
        else { box(a, yb, b, yf, 0, o.z0 - 0.02, oak, { mat: 'grain', flat: true }); box(a, yb, b, yf, o.z1 + 0.02, top, oak, { mat: 'grain', flat: true }); }
      }
      t.firebox(o, -hd + 0.05, yf, { logs: false });
      box(-hw * 0.74, yf, hw * 0.74, hd, 0.92, 1.02, '#55514b', { mat: 'stone' });
      t.tv(0, yf, 1.18, Math.min(1.65, t.w * 0.56));
      t.vase(-hw * 0.64, hd - 0.1, 1.02, 0.07, 0.24, '#f4f1ea');
      t.books(hw * 0.46, hd - 0.1, 1.02, 4);
    },
    /* A painted built-in: shaker cupboards along the bottom, shelves above, the screen and fire in the middle. */
    builtinmedia: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, c = chosen(el, '#e8e2d6'), yf = hd - 0.04;
      const mid = hw * 0.52;
      const o = { x0: -mid * 0.6, x1: mid * 0.6, z0: 0.16, z1: 0.82 };
      t.around(-mid, mid, -hd, yf, 0, 1.12, o, c);
      t.firebox(o, -hd + 0.05, yf);
      box(-mid - 0.03, -hd, mid + 0.03, hd, 1.12, 1.19, OAK, { mat: 'grain' });
      box(-mid, -hd, mid, yf - 0.14, 1.19, top - 0.12, c, { mat: 'plain', flat: true });
      t.tv(0, yf - 0.14, 1.34, Math.min(1.5, mid * 1.7));
      for (const s of [-1, 1]) {
        const x0 = Math.min(s * mid, s * hw), x1 = Math.max(s * mid, s * hw), half = (x0 + x1) / 2;
        box(x0, -hd, x1, yf - 0.02, 0.09, 0.84, c);
        box(x0 + 0.03, -hd, x1 - 0.03, yf - 0.08, 0, 0.09, c);
        t.door(x0 + 0.02, half - 0.006, yf - 0.02, 0.12, 0.81, c, false);
        t.door(half + 0.006, x1 - 0.02, yf - 0.02, 0.12, 0.81, c, true);
        box(x0, -hd, x1, hd, 0.84, 0.89, OAK, { mat: 'grain' });
        const sy = -hd + 0.32;
        box(x0, -hd, x0 + 0.04, sy, 0.89, top - 0.12, c);
        box(x1 - 0.04, -hd, x1, sy, 0.89, top - 0.12, c);
        t.shelves(x0 + 0.04, x1 - 0.04, -hd, sy, 0.93, top - 0.12, c, c, 4);
      }
      box(-hw, -hd, hw, -hd + 0.34, top - 0.12, top - 0.04, c);
      box(-hw, -hd, hw, -hd + 0.37, top - 0.04, top, c);
    },
    /* A floating drawer unit under the screen, on a fluted panel with a soft light behind. */
    floatmedia: (kit) => {
      const t = tools(kit), { box, hw, hd, el } = t, oak = chosen(el, OAK), yw = -hd + 0.03;
      const wide = hw * 0.62;
      box(-wide - 0.015, -hd, wide + 0.015, -hd + 0.008, 0.1, 2.02, GLOW, { bare: true });
      box(-wide, -hd + 0.008, wide, yw, 0.12, 2.0, '#5d4a3a', { mat: 'grain', flat: true });
      const n = Math.round((wide * 2) / 0.07), each = (wide * 2) / n;
      for (let i = 0; i < n; i++) box(-wide + i * each + 0.01, yw, -wide + (i + 1) * each - 0.01, yw + 0.025, 0.12, 2.0, oak, { mat: 'grain', flat: true });
      t.tv(0, yw + 0.025, 0.88, Math.min(1.6, wide * 1.7));
      box(-hw, -hd, hw, hd, 0.3, 0.62, '#e8e2d6');
      box(-hw - 0.005, -hd, hw + 0.005, hd + 0.005, 0.62, 0.645, oak, { mat: 'grain' });
      for (let i = 1; i < 4; i++) t.line([-hw + (t.w * i) / 4, hd, 0.31], [-hw + (t.w * i) / 4, hd, 0.61]);
      for (let i = 0; i < 4; i++) box(-hw + (t.w * (i + 0.5)) / 4 - 0.08, hd, -hw + (t.w * (i + 0.5)) / 4 + 0.08, hd + 0.012, 0.555, 0.57, IRON);
      t.vase(-hw + 0.22, 0, 0.645, 0.08, 0.28, '#f4f1ea');
      t.books(hw - 0.3, 0, 0.645, 4);
    },
    /* A round black fire hung from the ceiling on its flue. */
    hangfire: (kit) => {
      const t = tools(kit), { hw, hd, top, world, normal, b3, rod } = t, r = Math.min(hw, hd), black = chosen(t.el, '#2b2927');
      const ring = (z, rr, up, from = 0, to = Math.PI * 2, n = 28) => Array.from({ length: n + 1 }, (_, i) => {
        const a = from + ((to - from) * i) / n, flat = Math.sqrt(1 - up * up);
        return { p: world(Math.cos(a) * rr, Math.sin(a) * rr, z), n: normal(Math.cos(a) * flat, Math.sin(a) * flat, up) };
      });
      // the bowl below the opening and the cap above; the front is left open onto the fire
      b3.loft([ring(0.32, r * 0.28, -0.9), ring(0.4, r * 0.72, -0.7), ring(0.55, r * 0.97, -0.2), ring(0.62, r, 0)], black, { mat: 'plain', inked: [0, 3] });
      b3.loft([ring(1.0, r, 0), ring(1.08, r * 0.86, 0.6), ring(1.2, r * 0.45, 0.8), ring(1.32, 0.13, 0.5)], black, { mat: 'plain', inked: [0, 3] });
      const back = [ring(0.62, r * 0.98, 0, Math.PI * 0.95, Math.PI * 2.05), ring(1.0, r * 0.98, 0, Math.PI * 0.95, Math.PI * 2.05)];
      b3.loft(back, black, { mat: 'plain', caps: false, ribs: [0, back[0].length - 1] });
      t.prism(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9]; }), 0.615, 0.64, SOOT);
      t.fire(-r * 0.6, r * 0.6, r * 0.35, 0.62, 0.36);
      rod([0, 0, 1.3], [0, 0, top], 0.11, 0.11, black, { sides: 20 });
      rod([0, 0, top - 0.04], [0, 0, top], 0.19, 0.19, black, { sides: 20 });
    },
    /* A see-through fire in a low divider: glass on both long sides, the chimney carried up over it. */
    throughfire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, c = chosen(el, '#8a857d');
      const x = hw * 0.62;
      box(-hw, -hd, hw, hd, 0, 0.42, c, { mat: 'stone' });
      for (const s of [-1, 1]) box(Math.min(s * x, s * hw), -hd, Math.max(s * x, s * hw), hd, 0.42, 0.94, c, { mat: 'stone', flat: true });
      box(-x, -hd, x, hd, 0.94, top, c, { mat: 'stone', flat: true });
      box(-x, -hd + 0.03, x, hd - 0.03, 0.42, 0.45, IRON);
      t.fire(-x + 0.06, x - 0.06, 0, 0.43, 0.34, false);
      for (const y of [-hd + 0.012, hd - 0.02]) {
        box(-x, y, x, y + 0.008, 0.45, 0.94, '#b9d0da', { alpha: 0.07 });
        box(-x, y - 0.004, x, y + 0.012, 0.42, 0.45, IRON);
        box(-x, y - 0.004, x, y + 0.012, 0.91, 0.94, IRON);
      }
    },
    /* A black stove on a long plaster bench, logs stored underneath. */
    benchstove: (kit) => {
      const t = tools(kit), { box, rod, hw, hd, top, el } = t, c = chosen(el, PLASTER);
      t.prism(t.bowed(-hw, hw, -hd, hd, 0.2), 0.34, 0.46, c, { mat: 'plain' });
      for (const [a, b] of [[-hw, -hw + 0.14], [hw * 0.1, hw * 0.1 + 0.14], [hw - 0.34, hw - 0.2]]) box(a, -hd, b, hd - 0.05, 0, 0.34, c, { mat: 'plain' });
      for (let row = 0; row < 3; row++) for (let i = 0; i < Math.floor((hw * 1.1 - 0.16) / 0.11); i++) {
        const x = -hw + 0.21 + i * 0.11 + (row % 2) * 0.04, z = 0.06 + row * 0.095;
        rod([x, -hd + 0.03, z], [x, hd - 0.12, z], 0.05, 0.05, row % 2 ? '#8a6a4e' : '#76583f', { sides: 12 });
        rod([x, hd - 0.12, z], [x, hd - 0.112, z], 0.036, 0.036, '#d3b48a', { sides: 12, ink: false });
      }
      const sx = -hw * 0.45, o = { x0: sx - 0.25, x1: sx + 0.25, z0: 0.58, z1: 0.98 };
      for (const x of [sx - 0.28, sx + 0.24]) box(x, -hd + 0.12, x + 0.04, -hd + 0.16, 0.46, 0.52, IRON);
      t.around(sx - 0.31, sx + 0.31, -hd + 0.08, hd - 0.1, 0.52, 1.06, o, IRON);
      t.firebox(o, -hd + 0.09, hd - 0.1, { frame: '#55524e' });
      box(sx - 0.33, -hd + 0.06, sx + 0.33, hd - 0.08, 1.06, 1.09, IRON);
      rod([sx, -hd + 0.24, 1.09], [sx, -hd + 0.24, top], 0.075, 0.075, IRON, { sides: 16 });
      t.vase(hw * 0.55, 0, 0.46, 0.13, 0.36, '#bfa78d');
    },

    /* A wide chimney breast finished in fine plaster flutes, a square opening and a slim stone hearth. */
    flutedwall: (kit) => {
      const t = tools(kit), { box, prism, hw, hd, top, el } = t, c = chosen(el, PLASTER), yb = hd - 0.14, yf = hd - 0.1;
      const o = { x0: -hw * 0.46, x1: hw * 0.46, z0: 0.12, z1: 0.86 };
      t.around(-hw, hw, -hd, yb, 0, top, o, c, { mat: 'plain', flat: true });
      const n = Math.round(t.w / 0.075), each = t.w / n;
      for (let i = 0; i < n; i++) {
        const a = -hw + i * each, b = a + each, rib = [[a + 0.008, yb], [b - 0.008, yb], [b - 0.022, yf], [a + 0.022, yf]];
        const clear = b <= o.x0 - 0.03 || a >= o.x1 + 0.03, low = clear ? 0 : o.z1 + 0.05;
        prism(rib, low, top, c, { mat: 'plain', flat: true, bare: true });
        if (i % 2 === 0) t.line([a + 0.022, yf, low], [a + 0.022, yf, top]);
      }
      t.line([-hw, yf, top], [hw, yf, top]);
      t.firebox(o, -hd + 0.05, yb, { frame: c });
      box(-hw * 0.62, yb, hw * 0.62, hd, 0, 0.1, '#cfc6b4', { mat: 'stone' });
    },
    /* The Mediterranean kind: a plaster hood that narrows as it climbs, over a low arched opening. */
    hoodfire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el, ribbon } = t, c = chosen(el, '#e4dac8'), yf = hd - 0.18;
      const half = hw * 0.78, head = 1.02, spring = 0.62, r = half * 0.62, foot = 0.3;
      // the face below the hood, its opening arched
      const xs = Array.from({ length: 17 }, (_, i) => -r + (2 * r * i) / 16);
      ribbon(xs.map((x) => [x, spring + (head - 0.2 - spring) * Math.sqrt(Math.max(0, 1 - (x / r) ** 2))]), xs.map((x) => [x, head]), -hd, yf, c, 'plain');
      for (const s of [-1, 1]) box(Math.min(s * r, s * half), -hd, Math.max(s * r, s * half), yf, 0, head, c, { mat: 'plain', flat: true });
      box(-r, -hd, r, yf, 0, foot, c, { mat: 'plain' });
      // the hood, curving in toward the ceiling
      const steps = 10, wide = (u) => half - half * 0.42 * Math.pow(u, 0.7), front = (u) => yf - 0.1 * Math.sqrt(u);
      for (let i = 0; i < steps; i++) {
        const a = i / steps, b = (i + 1) / steps, za = head + (top - head) * a, zb = head + (top - head) * b;
        const ya = front(a), yb = front(b);
        t.face([[-wide(a), ya, za], [wide(a), ya, za], [wide(b), yb, zb], [-wide(b), yb, zb]], [0, 1, 0.1], c, 'plain');
        for (const s of [-1, 1]) {
          t.face([[s * wide(a), -hd, za], [s * wide(a), ya, za], [s * wide(b), yb, zb], [s * wide(b), -hd, zb]], [s, 0, 0.1], c, 'plain');
          t.line([s * wide(a), ya, za], [s * wide(b), yb, zb]);
        }
      }
      t.line([-wide(1), front(1), top], [wide(1), front(1), top]);
      box(-half - 0.04, -hd, half + 0.04, yf + 0.03, head - 0.03, head + 0.03, c, { mat: 'plain' });
      t.firebox({ x0: -r, x1: r, z0: foot, z1: head - 0.2 }, -hd + 0.05, yf - 0.06, { frame: null });
      t.prism(t.bowed(-hw, hw, -hd, hd, 0.18), 0.16, foot, c, { mat: 'plain' });
      box(-hw + 0.08, -hd, hw - 0.08, hd - 0.08, 0, 0.16, c, { mat: 'plain' });
      t.vase(-hw * 0.84, hd - 0.14, foot, 0.11, 0.34, '#bfa78d');
      t.vase(hw * 0.84, hd - 0.14, foot, 0.08, 0.2, '#98775a');
    },
    /* A plain plaster breast with a lit niche over the mantel shelf. */
    nichefire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, c = chosen(el, PLASTER), yf = hd - 0.16;
      const o = { x0: -0.44, x1: 0.44, z0: 0.14, z1: 0.82 }, niche = { x0: -0.5, x1: 0.5, z0: 1.3, z1: Math.min(2.0, top - 0.25) };
      t.around(-hw, hw, -hd, yf, 0, 1.2, o, c, { mat: 'plain', flat: true });
      t.around(-hw, hw, -hd, yf, 1.2, top, niche, c, { mat: 'plain', flat: true });
      box(niche.x0, -hd, niche.x1, yf - 0.16, niche.z0, niche.z1, '#d9cfbe', { mat: 'plain' });
      box(niche.x0 + 0.04, yf - 0.05, niche.x1 - 0.04, yf - 0.035, niche.z1 - 0.012, niche.z1 - 0.002, GLOW, { bare: true });
      t.vase(-0.2, yf - 0.08, niche.z0, 0.09, 0.34, '#b0694a');
      box(0.06, yf - 0.14, 0.36, yf - 0.12, niche.z0, niche.z0 + 0.3, '#f4f1ea');
      box(-hw, yf, hw, yf + 0.08, 1.14, 1.2, c, { mat: 'plain' });
      t.firebox(o, -hd + 0.05, yf);
      box(-hw, yf, hw, hd, 0, 0.12, '#cfc6b4', { mat: 'stone' });
    },
    /* Lime plaster with a rough timber mantel and shelves of the same wood alongside. */
    beamfire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, c = chosen(el, PLASTER), yf = -hd + 0.4;
      const mid = hw * 0.5, o = { x0: -mid * 0.6, x1: mid * 0.6, z0: 0.34, z1: 0.96 };
      t.around(-mid, mid, -hd, yf, 0, top, o, c, { mat: 'plain', flat: true });
      t.firebox(o, -hd + 0.05, yf);
      box(-mid - 0.04, yf, mid + 0.04, yf + 0.17, 1.2, 1.34, '#8a6647', { mat: 'grain' });
      t.vase(-mid * 0.6, yf + 0.08, 1.34, 0.08, 0.28, '#f4f1ea');
      t.books(mid * 0.3, yf + 0.08, 1.34, 4);
      box(-hw, -hd, hw, hd, 0.2, 0.32, c, { mat: 'plain' });
      for (const s of [-1, 1]) for (const z of [1.2, 1.62, 2.04]) {
        if (z > top - 0.3) continue;
        box(Math.min(s * mid, s * hw), -hd, Math.max(s * mid, s * hw), -hd + 0.24, z, z + 0.045, '#8a6647', { mat: 'grain' });
        t.vase(s * (mid + (hw - mid) * (z > 1.4 ? 0.65 : 0.35)), -hd + 0.12, z + 0.045, 0.06, 0.2, s > 0 ? '#bfa78d' : '#f4f1ea');
      }
      for (const s of [-1, 1]) box(Math.min(s * (mid + 0.06), s * (hw - 0.04)), -hd, Math.max(s * (mid + 0.06), s * (hw - 0.04)), -hd + 0.34, 0.32, 0.94, chosen(el, '#e3dccd'));
    },

    /* A smooth plaster chimney, a deep mantel ledge and a black glass insert, its breast sweeping in as it climbs,
       beside an arched alcove fitted with an oak cupboard and two shelves. */
    archbuiltin: (kit) => {
      const t = soft(kit), { block, V, skin, span, hw, hd, top, el } = t, c = chosen(el, '#e9e4da'), oak = '#77604a';
      const half = Math.min(0.82, hw * 0.4), mid = 0, split = -half, end = half, yf = hd - 0.1;
      const o = { x0: mid - Math.min(0.52, half * 0.68), x1: mid + Math.min(0.52, half * 0.68), z0: 0.36, z1: 1.14 };
      block(split, -hd, o.x0 - 0.045, yf, 0, 1.34, c); block(o.x1 + 0.045, -hd, end, yf, 0, 1.34, c);
      block(o.x0 - 0.045, -hd, o.x1 + 0.045, yf, 0, o.z0 - 0.045, c); block(o.x0 - 0.045, -hd, o.x1 + 0.045, yf, o.z1 + 0.045, 1.34, c);
      t.cavity(o, -hd + 0.06, yf, { frame: 0.045, glass: true });
      t.part('Skirting', () => { block(split - 0.012, yf, end + 0.012, yf + 0.014, 0, 0.11, c); });
      block(split - 0.05, -hd, end + 0.05, hd, 1.36, 1.46, c);
      const cove = (x) => span(0, Math.PI / 2, 6).map((a) => V(x, yf + 0.045 * (1 - Math.cos(a)), 1.315 + 0.045 * Math.sin(a), [0, Math.cos(a), -Math.sin(a)]));
      skin(cove(split - 0.02), cove(end + 0.02), c);
      // the breast: wide at the ledge, drawing in with a long curve
      const sweep = (u) => 1 - (1 - u) ** 2.6, width = (u) => half - 0.02 - half * 0.17 * sweep(u), front = (u) => yf - 0.11 * sweep(u), high = (u) => 1.46 + (top - 1.46) * u;
      const us = span(0, 1, 16), slope = (u) => (front(Math.max(0, u - 0.02)) - front(Math.min(1, u + 0.02))) / (high(Math.min(1, u + 0.02)) - high(Math.max(0, u - 0.02)));
      const lean = (u) => (width(Math.max(0, u - 0.02)) - width(Math.min(1, u + 0.02))) / (high(Math.min(1, u + 0.02)) - high(Math.max(0, u - 0.02)));
      for (let i = 0; i < 16; i++) {
        const a = us[i], b = us[i + 1], row = (u) => [V(mid - width(u), front(u), high(u), [0, 1, slope(u)]), V(mid + width(u), front(u), high(u), [0, 1, slope(u)])];
        skin(row(a), row(b), c);
        for (const s of [-1, 1]) { const side = (u) => [V(mid + s * width(u), -hd, high(u), [s, 0, lean(u)]), V(mid + s * width(u), front(u), high(u), [s, 0, lean(u)])]; skin(side(a), side(b), c); }
      }
      for (const [from, to, flip] of [[-hw, split, false], [end, hw, true]]) {
        // the alcove, deep in the wall, its arch turned smooth
        const a0 = from + 0.1, a1 = to - 0.1, wall = -hd + 0.36, back = -hd + 0.03, r = (a1 - a0) / 2, spring = Math.min(1.82, top - r - 0.16);
        t.arched(a0, a1, spring, r, top, back, wall, c);
        block(from, -hd, a0, wall, 0, top, c); block(a1, -hd, to, wall, 0, top, c);
        block(a0, -hd, a1, back, 0, spring + r, '#e0dacd');
        t.part('Cabinets', () => {
        block(a0, back, a1, wall - 0.05, 0, 0.09, '#6d543b', 'grain');
        block(a0, back, a1, wall - 0.02, 0.09, 0.87, oak, 'grain');
        const each = (a1 - a0) / 3;
        for (let i = 0; i < 3; i++) {
          const x0 = a0 + i * each + 0.012, x1 = a0 + (i + 1) * each - 0.012, y = wall - 0.02;
          for (const [p, q, lo, hi] of [[x0, x1, 0.12, 0.19], [x0, x1, 0.76, 0.83], [x0, x0 + 0.065, 0.19, 0.76], [x1 - 0.065, x1, 0.19, 0.76]]) block(p, y, q, y + 0.018, lo, hi, '#7f664e', 'grain');
          const kx = (flip ? i === 0 : i === 2) ? (flip ? x1 - 0.033 : x0 + 0.033) : (flip ? x0 + 0.033 : x1 - 0.033);
          t.part('Knobs', () => block(kx - 0.016, y + 0.018, kx + 0.016, y + 0.042, 0.62, 0.652, '#b8975a', 'metal'));
        }
        });
        t.part('Countertop', () => block(a0, back, a1, wall + 0.02, 0.87, 0.915, '#846a50', 'grain'));
        t.part('Shelves', () => { for (const z of [1.32, 1.72]) block(a0, back, a1, wall - 0.07, z, z + 0.048, '#846a50', 'grain'); });
        t.part('Skirting', () => { block(from, wall, a0, wall + 0.014, 0, 0.11, c); block(a1, wall, to, wall + 0.014, 0, 0.11, c); });
      }
    },
    /* A broad plaster wall in fine half-round flutes that turn its rounded corners, a deep square fire lined in
       herringbone brick, a long limestone hearth and thick plaster shelves to each side. */
    flutedshelves: (kit) => {
      const t = soft(kit), { block, V, skin, span, hw, hd, top, el, b3 } = t, c = chosen(el, '#ece8df');
      const half = hw * 0.55, R = 0.24, yf = hd - 0.08, back = -hd, o = { x0: -half * 0.52, x1: half * 0.52, z0: 0.34, z1: 1.12 };
      // the line the face follows: back up one side, round, across, round and back
      const straight = yf - R - back, arc = (Math.PI / 2) * R, across = 2 * (half - R), total = 2 * straight + 2 * arc + across;
      const along = (s) => {
        if (s < straight) return [-half, back + s, -1, 0];
        if (s < straight + arc) { const a = Math.PI - (s - straight) / R; return [-half + R + Math.cos(a) * R, yf - R + Math.sin(a) * R, Math.cos(a), Math.sin(a)]; }
        if (s < straight + arc + across) return [-half + R + (s - straight - arc), yf, 0, 1];
        if (s < straight + 2 * arc + across) { const a = Math.PI / 2 - (s - straight - arc - across) / R; return [half - R + Math.cos(a) * R, yf - R + Math.sin(a) * R, Math.cos(a), Math.sin(a)]; }
        return [half, yf - R - (s - straight - 2 * arc - across), 1, 0];
      };
      const count = Math.round(total / 0.038), each = total / count;
      for (let i = 0; i < count; i++) {
        const [x, y, nx, ny] = along((i + 0.5) * each), z0 = x > o.x0 - 0.02 && x < o.x1 + 0.02 && ny > 0.9 ? o.z1 : 0.34, rad = each * 0.47;
        const flute = (z) => span(-Math.PI / 2, Math.PI / 2, 6).map((a) => {
          const dx = nx * Math.cos(a) - ny * Math.sin(a), dy = ny * Math.cos(a) + nx * Math.sin(a);
          return V(x + dx * rad, y + dy * rad, z, [dx, dy, 0]);
        });
        skin(flute(z0), flute(top), c);
        const gap = (z) => { const [gx, gy] = along(i * each); return [V(gx - ny * 0.004, gy + nx * 0.004, z, [nx, ny, 0]), V(gx + ny * 0.004, gy - nx * 0.004, z, [nx, ny, 0])]; };
        skin(gap(z0), gap(top), c);
      }
      block(-half + 0.02, -hd, o.x0, yf - 0.03, 0.34, top - 0.005, c); block(o.x1, -hd, half - 0.02, yf - 0.03, 0.34, top - 0.005, c);
      block(o.x0, -hd, o.x1, -hd + 0.05, 0.34, top - 0.005, c); block(o.x0, -hd, o.x1, yf - 0.012, o.z1, top - 0.005, c);
      t.cavity(o, -hd + 0.05, yf, { brick: true, flames: 0.12 });
      t.sprig(-half - 0.16, hd - 0.1, 0.62, 0.42, 7);
      t.pot(-half - 0.16, hd - 0.1, 0.34, 0.12, 0.3, '#8d7355');
      t.part('Hearth', () => block(-hw, -hd, hw, hd + 0.05, 0, 0.34, '#d3c9b6'));
      for (const s of [-1, 1]) {
        const x0 = Math.min(s * (half + 0.01), s * hw), x1 = Math.max(s * (half + 0.01), s * hw), cx = (x0 + x1) / 2, deep = -hd + 0.32, y = -hd + 0.17;
        block(x0, -hd, x1, -hd + 0.02, 0.34, top, '#e4ded2');
        for (const [i, z] of [0.98, 1.48, 1.98].entries()) {
          if (z > top - 0.3) continue;
          t.part('Shelves', () => block(x0, -hd + 0.02, x1, deep, z - 0.085, z, '#f0ede6'));
          if (i === 0 && s > 0) t.pot(cx, y, z, 0.13, 0.33, '#e6dfd0');
          else if (i === 0) { t.pot(cx - 0.1, y, z, 0.085, 0.22, '#3b3835'); t.pot(cx + 0.12, y, z, 0.06, 0.12, '#c7b59a'); }
          else if (i === 1) { if (t.things) t.part('Candlesticks', () => { for (const [dx, h] of [[-0.09, 0.32], [0.05, 0.27]]) t.lathe(cx + dx, y, z, [[0.045, 0], [0.012, 0.02], [0.022, h * 0.35], [0.011, h * 0.5], [0.024, h * 0.78], [0.012, h * 0.93], [0.022, h]], '#efebe3'); }); }
          else { t.pot(cx + (s > 0 ? -0.05 : 0.06), y, z, 0.085, 0.26, '#d8ccb4'); t.books(cx + (s > 0 ? 0.08 : -0.2), y, z, 3); }
        }
      }
    },
    /* A square-shouldered chimney in warm grey plaster on a long raised hearth, a landscape hung over the fire and
       a deep cushioned bench to each side. */
    benchfire: (kit) => {
      const t = soft(kit), { block, hw, hd, top, el } = t, c = chosen(el, '#bcb3a4'), half = hw * 0.4, yf = -hd + 0.5;
      const o = { x0: -half * 0.55, x1: half * 0.55, z0: 0.58, z1: 1.22 };
      block(-half, -hd, o.x0, yf, 0, top, c); block(o.x1, -hd, half, yf, 0, top, c); block(o.x0, -hd, o.x1, yf, 0, o.z0, c); block(o.x0, -hd, o.x1, yf, o.z1, top, c);
      t.cavity(o, -hd + 0.08, yf, { flames: 0.11 });
      t.part('Hearth', () => block(-half - 0.05, -hd, half + 0.05, hd, 0, 0.43, '#c2baab'));
      const pw = half * 1.3;
      if (t.things) t.part('Picture', () => {
        const y = yf + 0.047, x0 = -pw / 2 + 0.035, x1 = pw / 2 - 0.035, at = (x, z) => t.V(x, y, z, [0, 1, 0]);
        block(-pw / 2, yf, pw / 2, yf + 0.045, 1.46, 2.14, '#6f5236', 'grain');
        // a still lake under an evening sky: hills, their reflection and a dark stand of trees
        const xs = t.span(x0, x1, 24), far = (x) => 1.79 + 0.05 * Math.sin((x - x0) * 6.5) + 0.03 * Math.sin((x - x0) * 17), trees = (x) => 1.76 + Math.max(0, (x - x1 * 0.35)) * 0.55 + (x > x1 * 0.35 ? 0.025 * Math.abs(Math.sin(x * 60)) : 0);
        const band = (lo, hi, tone, lift = 0) => t.skin(xs.map((x) => t.V(x, y + lift, typeof lo === 'function' ? lo(x) : lo, [0, 1, 0])), xs.map((x) => t.V(x, y + lift, typeof hi === 'function' ? hi(x) : hi, [0, 1, 0])), tone, 'plain');
        band(1.495, 1.6, '#54462e'); band(1.6, 1.74, '#8a7349'); band(1.74, far, '#56502f'); band(far, 1.93, '#c4a877'); band(1.93, 2.02, '#cbb894'); band(2.02, 2.105, '#b5a88f');
        band(1.71, (x) => Math.max(1.712, trees(x)), '#3a3a24', 0.001);
        t.skin([at(x0, 1.66), at(x1, 1.67)], [at(x0, 1.668), at(x1, 1.678)], '#c9b386', 'plain');
      });
      t.pot(-half * 0.7, yf + 0.13, 0.43, 0.1, 0.17, '#35332f');
      if (t.things) for (let i = 0; i < 16; i++) t.pot(-half * 0.7 + (jitter(i) - 0.5) * 0.16, yf + 0.13 + (jitter(i + 5) - 0.5) * 0.12, 0.57 + jitter(i + 9) * 0.07, 0.024, 0.035, i % 3 ? '#6f7d56' : '#87946a');
      if (t.things) t.lathe(half * 0.62, yf + 0.14, 0.43, [[0.05, 0], [0.065, 0.03], [0.065, 0.16], [0.02, 0.2], [0.022, 0.27]], '#a9785a');
      for (const s of [-1, 1]) {
        const x0 = Math.min(s * (half + 0.05), s * hw), x1 = Math.max(s * (half + 0.05), s * hw), wide = x1 - x0;
        t.part('Benches', () => block(x0, -hd, x1, -hd + 0.58, 0, 0.34, '#c6beb0'));
        t.pillow((x0 + x1) / 2, -hd + 0.3, 0.34, wide * 0.98, 0.56, 0.15, '#dcd5c6');
        for (const [i, tone] of ['#c3ad92', '#e6e0d3', '#83888f'].entries()) t.pillow(x0 + wide * (0.2 + i * 0.3), -hd + 0.11 + (i % 2) * 0.07, 0.47, Math.min(0.42, wide * 0.36), 0.14, 0.36 - (i % 2) * 0.06, tone);
        t.part('Cushions', () => { for (let k = -2; k <= 2; k++) block(x0 + wide * 0.8 + k * 0.045 - 0.008, -hd + 0.25 - 0.002, x0 + wide * 0.8 + k * 0.045 + 0.008, -hd + 0.265, 0.56, 0.72, '#4d535c', 'weave'); });
        t.pillow(x0 + wide * 0.8, -hd + 0.19, 0.48, 0.3, 0.12, 0.26, '#d9d3c5');
        block(x0, -hd, x1, -hd + 0.02, 0.34, 1.2, '#cdc5b6');
      }
    },
    /* Stepped plaster mouldings framing a wide electric fire. */
    framefire: (kit) => {
      const t = soft(kit), { block, hw, hd, el } = t, c = chosen(el, '#e9e7df'), top = el.tall > 0 ? el.tall : 1.45, yf = -hd + 0.18;
      const o = { x0: -hw * 0.6, x1: hw * 0.6, z0: 0.22, z1: 0.82 };
      block(-hw, -hd, o.x0, yf, 0, top, c); block(o.x1, -hd, hw, yf, 0, top, c); block(o.x0, -hd, o.x1, yf, 0, o.z0, c); block(o.x0, -hd, o.x1, yf, o.z1, top, c);
      for (const [inset, proud, thick] of [[0, 0.085, 0.045], [0.045, 0.062, 0.025], [0.07, 0.04, 0.02], [0.17, 0.045, 0.022], [0.192, 0.028, 0.018]]) {
        const x = hw - inset, high = top - inset;
        block(-x, yf, -x + thick, yf + proud, 0, high, c); block(x - thick, yf, x, yf + proud, 0, high, c); block(-x + thick, yf, x - thick, yf + proud, high - thick, high, c);
      }
      block(-hw - 0.03, -hd, hw + 0.03, yf + 0.12, top, top + 0.045, c); block(-hw - 0.015, -hd, hw + 0.015, yf + 0.1, top - 0.02, top, c);
      t.cavity(o, -hd + 0.03, yf, { flames: 0.2, glass: true, frame: 0.035 });
      t.part('Ember glow', () => block(o.x0 + 0.04, -hd + 0.07, o.x1 - 0.04, yf - 0.06, o.z0 + 0.014, o.z0 + 0.03, '#d2521f', 'flame'));
      const up = el.tall > 0 ? 0 : 2.4;
      if (up > top) t.part('Wall above', () => block(-hw + 0.12, -hd, hw - 0.12, -hd + 0.14, top + 0.045, up, '#e4e1d8'));
      t.part('Skirting', () => { for (const s of [-1, 1]) block(Math.min(s * (hw - 0.001), s * (hw + 0.014)), -hd, Math.max(s * (hw - 0.001), s * (hw + 0.014)), yf + 0.09, 0, 0.12, c); });
    },
    /* A rounded plaster chimney with an arched fire and a long low hearth, between thick plaster shelves. */
    archshelves: (kit) => {
      const t = soft(kit), { block, hw, hd, top, el } = t, c = chosen(el, '#e7ddcc'), half = hw * 0.5, yf = hd - 0.14, R = 0.1;
      const r = half * 0.6, spring = 0.82, rise = 0.36, foot = 0.36;
      t.arched(-r, r, spring, rise, top, yf - 0.2, yf, c);
      for (const s of [-1, 1]) {
        block(Math.min(s * r, s * (half - R)), -hd, Math.max(s * r, s * (half - R)), yf, 0, top, c);
        block(Math.min(s * (half - R), s * half), -hd, Math.max(s * (half - R), s * half), yf - R, 0, top, c);
        t.corner(s * (half - R), yf - R, R, Math.PI / 2, s > 0 ? 0 : Math.PI, 0, top, c);
      }
      block(-r, -hd, r, yf, 0, foot, c);
      block(-r, -hd, r, -hd + 0.05, foot, spring + rise, '#86664d', 'stone');
      t.cavity({ x0: -r, x1: r, z0: foot, z1: spring }, -hd + 0.05, yf, { brick: true, flames: 0.22 });
      block(-r, -hd + 0.05, r, -hd + 0.07, spring, spring + rise, '#8a6a50', 'stone');
      const lip = (hd + 0.05) - (yf - 0.02);
      block(-half - 0.1, -hd, half + 0.1, yf, 0.23, foot, c); block(-half - 0.1 + lip, yf, half + 0.1 - lip, yf + lip, 0.23, foot, c);
      for (const s of [-1, 1]) t.corner(s * (half + 0.1 - lip), yf, lip, Math.PI / 2, s > 0 ? 0 : Math.PI, 0.23, foot, c);
      block(-half, -hd, half, yf - 0.04, 0, 0.23, c);
      for (const s of [-1, 1]) {
        const x0 = Math.min(s * (half + 0.01), s * hw), x1 = Math.max(s * (half + 0.01), s * hw), cx = (x0 + x1) / 2, y = -hd + 0.17;
        block(x0, -hd, x1, -hd + 0.02, 0, top, '#dfd4c1');
        block(x0, -hd + 0.02, x1, -hd + 0.44, 0, 0.43, c);
        for (const [i, z] of [0.94, 1.42, 1.9].entries()) {
          if (z > top - 0.3) continue;
          t.part('Shelves', () => block(x0, -hd + 0.02, x1, -hd + 0.31, z - 0.065, z, '#efe7d8'));
          if (i === 0) { t.pot(cx - 0.12, y, z, 0.09, 0.25, '#8f897e'); t.books(cx + 0.03, y, z, 4); }
          else if (i === 1 && s < 0) { t.pot(cx, y, z, 0.1, 0.17, '#c9b698'); t.sprig(cx, y, z + 0.16, 0.24, 3); }
          else if (i === 1) t.pot(cx, y, z, 0.12, 0.19, '#393633');
          else { t.books(cx - 0.16, y, z, 3); t.pot(cx + 0.12, y, z, 0.065, 0.2, '#ded3bd'); }
        }
        t.pot(cx, -hd + 0.25, 0.43, 0.16, 0.34, s < 0 ? '#2e2b28' : '#a88a69');
        if (s < 0) t.sprig(cx, -hd + 0.25, 0.74, 0.55, 11);
        t.sconce(s * half * 0.7, yf, 1.72);
        t.part('Fire irons', () => { block(s * r * 0.62 - 0.012, yf - 0.1, s * r * 0.62 + 0.012, yf - 0.076, foot, foot + 0.24, '#1d1c1b', 'metal'); t.lathe(s * r * 0.62, yf - 0.088, foot + 0.24, [[0.012, 0], [0.028, 0.025], [0.012, 0.05]], '#1d1c1b', 'metal'); });
      }
    },
    /* Fine reeds from floor to ceiling round a low square fire, with open plaster niches beside it. */
    reedniche: (kit) => {
      const t = tools(kit), { box, prism, hw, hd, top, el } = t, c = chosen(el, '#ece6da'), split = hw * 0.34, yb = hd - 0.09, yf = hd - 0.06;
      const o = { x0: -hw + 0.18, x1: -hw + 0.18 + Math.min(0.9, (split + hw) * 0.62), z0: 0.22, z1: 0.96 };
      t.around(-hw, split, -hd, yb, 0, top, o, c, { mat: 'plain', flat: true });
      const n = Math.round((split + hw) / 0.042), each = (split + hw) / n;
      for (let i = 0; i < n; i++) {
        const a = -hw + i * each, b = a + each, rib = [[a + 0.005, yb], [b - 0.005, yb], [b - 0.012, yf], [a + 0.012, yf]];
        const clear = b <= o.x0 || a >= o.x1;
        prism(rib, clear ? 0 : o.z1, top, c, { mat: 'plain', flat: true, bare: true });
        if (!clear) prism(rib, 0, o.z0, c, { mat: 'plain', flat: true, bare: true });
        if (i % 4 === 0) t.line([a, yf, clear ? 0.1 : o.z1], [a, yf, top]);
      }
      t.line([-hw, yf, top], [split, yf, top]);
      t.firebox(o, -hd + 0.05, yb, { frame: null });
      box(split, -hd, split + 0.06, yf, 0, top, c, { mat: 'plain' });
      box(hw - 0.06, -hd, hw, yf, 0, top, c, { mat: 'plain' });
      box(split + 0.06, -hd, hw - 0.06, -hd + 0.03, 0, top, '#ddd5c6', { mat: 'plain' });
      const cx = (split + hw) / 2, levels = [0.3, 0.92, 1.5, 2.06].filter((z) => z < top - 0.3);
      for (const [i, z] of levels.entries()) {
        box(split + 0.06, -hd + 0.03, hw - 0.06, yf - 0.02, z - 0.06, z, c, { mat: 'plain' });
        if (i === 0) t.vase(cx, -hd + 0.2, z, 0.14, 0.4, '#3a3734');
        else if (i === 1) for (const dx of [-0.08, 0.07]) candlestick(t, cx + dx, -hd + 0.2, z, dx < 0 ? 0.3 : 0.24);
        else ribbed(t, cx, -hd + 0.2, z, 0.1, i === 2 ? 0.34 : 0.22, '#e3d9c6');
      }
      box(split + 0.06, -hd, hw - 0.06, yf - 0.02, top - 0.12, top, c, { mat: 'plain' });
      box(-hw, yb, hw, hd, 0, 0.1, '#cfc6b4', { mat: 'stone' });
    },
    /* A tapered plaster breast between cupboards, floating shelves and a painting over the mantel. */
    cottagefire: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el, ribbon } = t, c = chosen(el, '#efeae0'), mid = hw * 0.42, yf = -hd + 0.42;
      const o = { x0: -mid * 0.56, x1: mid * 0.56, z0: 0.3, z1: 0.98 };
      t.around(-mid, mid, -hd, yf, 0, 1.3, o, c, { mat: 'plain', flat: true });
      t.firebox(o, -hd + 0.05, yf);
      box(-mid - 0.04, yf, mid + 0.04, yf + 0.09, 1.3, 1.37, c, { mat: 'plain' });
      ribbon([[-mid, 1.37], [mid, 1.37]], [[-mid * 0.6, top], [mid * 0.6, top]], -hd, yf - 0.1, c, 'plain');
      box(-mid * 0.55, yf - 0.1, mid * 0.55, yf - 0.075, 1.55, 2.1, '#98775a', { mat: 'grain' });
      box(-mid * 0.55 + 0.03, yf - 0.075, mid * 0.55 - 0.03, yf - 0.07, 1.58, 2.07, '#cfc9b4');
      box(-mid * 0.55 + 0.03, yf - 0.07, mid * 0.55 - 0.03, yf - 0.068, 1.58, 1.78, '#9aa387');
      t.vase(-mid * 0.7, yf + 0.04, 1.37, 0.06, 0.24, '#f4f1ea');
      for (const dx of [0.62, 0.78]) candlestick(t, mid * dx, yf + 0.04, 1.37, 0.26);
      box(-hw, -hd, hw, hd, 0, 0.1, '#cfc6b4', { mat: 'stone' });
      for (const s of [-1, 1]) {
        const x0 = Math.min(s * (mid + 0.04), s * hw), x1 = Math.max(s * (mid + 0.04), s * hw), half = (x0 + x1) / 2, front = -hd + 0.36, wood = '#d6bfa6';
        box(x0, -hd, x1, front, 0.1, 0.92, wood);
        t.door(x0 + 0.02, half - 0.005, front, 0.14, 0.88, wood, false);
        t.door(half + 0.005, x1 - 0.02, front, 0.14, 0.88, wood, true);
        box(x0, -hd, x1, front + 0.04, 0.92, 0.96, '#c6a57c', { mat: 'grain' });
        for (const z of [1.45, 1.9]) if (z < top - 0.3) {
          box(x0 + 0.04, -hd, x1 - 0.04, -hd + 0.22, z, z + 0.035, '#c6a57c', { mat: 'grain' });
          if (z < 1.6) { t.books(half - 0.12, -hd + 0.11, z + 0.035, 5); t.vase(half + 0.15, -hd + 0.11, z + 0.035, 0.05, 0.14, '#bfa78d'); }
          else t.vase(half, -hd + 0.11, z + 0.035, 0.07, 0.2, '#f4f1ea');
        }
        t.rod([half, -hd + 0.02, 2.2], [half, -hd + 0.14, 2.2], 0.012, 0.012, '#b3945c');
        t.rod([half - 0.16, -hd + 0.14, 2.2], [half + 0.16, -hd + 0.14, 2.2], 0.022, 0.022, '#b3945c');
      }
    },

    /* ---------- the small things round a fire ---------- */
    mushroomstool: (kit) => {
      const t = tools(kit), { hw, hd, el, rod, pad } = t, r = Math.min(hw, hd), high = el.tall > 0 ? el.tall : 0.46;
      for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 3; rod([Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7, 0], [Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, high - 0.1], 0.028, 0.038, chosen(el, '#7a5a43'), { mat: 'grain' }); }
      pad(0, 0, r * 2, r * 2, high - 0.11, high, '#a79a8a', { r, roll: 0.06, mat: 'weave' });
    },
    ribvases: (kit) => {
      const t = tools(kit), { hw, el } = t, c = chosen(el, '#e3d9c6');
      ribbed(t, -hw * 0.45, -0.02, 0, hw * 0.34, 0.42, c);
      ribbed(t, hw * 0.3, -0.05, 0, hw * 0.24, 0.3, '#bfa78d');
      ribbed(t, hw * 0.45, 0.07, 0, hw * 0.2, 0.16, '#f4f1ea');
    },
    candlesticks: (kit) => {
      const t = tools(kit), { hw } = t;
      for (const [x, tall] of [[-hw * 0.6, 0.42], [0, 0.56], [hw * 0.6, 0.34]]) candlestick(t, x, 0, 0, tall);
    },
    firetools: (kit) => {
      const t = tools(kit), { rod, hw, hd, el } = t, c = chosen(el, IRON), r = Math.min(hw, hd);
      rod([0, 0, 0], [0, 0, 0.02], r, r * 0.96, c, { sides: 20 });
      rod([0, 0, 0.02], [0, 0, 0.74], 0.01, 0.01, c);
      rod([-r * 0.7, 0, 0.66], [r * 0.7, 0, 0.66], 0.008, 0.008, c);
      for (const [i, x] of [-r * 0.7, -r * 0.25, r * 0.25, r * 0.7].entries()) {
        rod([x, 0.02, 0.14], [x, 0.02, 0.72], 0.006, 0.006, c);
        rod([x - 0.02, 0.02, 0.72], [x + 0.02, 0.02, 0.72], 0.014, 0.014, '#b3945c', { sides: 8 });
        if (i < 2) rod([x, 0.02, 0.06], [x, 0.02, 0.16], 0.03 - i * 0.012, 0.012, i ? c : '#5d4634');
        else rod([x, 0.02, 0.14], [x + (i === 2 ? 0.05 : -0.05), 0.02, 0.1], 0.007, 0.007, c);
      }
    },
    logtower: (kit) => {
      const t = tools(kit), { box, rod, hw, hd, el } = t, c = chosen(el, IRON), high = el.tall > 0 ? el.tall : 1.5;
      for (const x of [-hw, hw - 0.025]) box(x, -hd, x + 0.025, hd, 0, high, c);
      box(-hw, -hd, hw, hd, 0, 0.025, c);
      box(-hw, -hd, hw, hd, high - 0.025, high, c);
      const across = Math.max(2, Math.floor((t.w - 0.06) / 0.11)), wide = (t.w - 0.06) / across;
      for (let row = 0; 0.04 + (row + 1) * wide * 0.92 < high - 0.04; row++) for (let i = 0; i < across - (row % 2); i++) {
        const x = -hw + 0.03 + wide * (i + 0.5 + (row % 2) * 0.5), z = 0.03 + wide * 0.5 + row * wide * 0.9, rr = wide * (0.4 + 0.1 * jitter(row * 9 + i));
        rod([x, -hd + 0.01, z], [x, hd - 0.02, z], rr, rr, row % 2 ? '#8a6a4e' : '#76583f', { sides: 12 });
        rod([x, hd - 0.02, z], [x, hd - 0.012, z], rr * 0.72, rr * 0.72, '#d3b48a', { sides: 12, ink: false });
      }
    },
    picturelight: (kit) => {
      const t = tools(kit), { box, rod, hw, hd, el } = t, c = chosen(el, '#b3945c');
      box(-0.05, -hd, 0.05, -hd + 0.015, -0.04, 0.04, c);
      rod([0, -hd, 0], [0, hd - 0.02, 0.05], 0.008, 0.008, c);
      rod([-hw, hd - 0.02, 0.05], [hw, hd - 0.02, 0.05], 0.022, 0.022, c, { sides: 14 });
      box(-hw + 0.03, hd - 0.035, hw - 0.03, hd - 0.005, 0.024, 0.03, GLOW, { bare: true });
    },
    plastershelves: (kit) => {
      const t = tools(kit), { box, hw, hd, el } = t, c = chosen(el, '#ece6da');
      for (const [i, z] of [0, 0.42, 0.84].entries()) {
        t.prism(t.bowed(-hw, hw, -hd, hd, 0.1), z, z + 0.06, c, { mat: 'plain' });
        if (i === 0) { t.books(-hw + 0.08, 0, z + 0.06, 6); t.vase(hw - 0.18, 0, z + 0.06, 0.07, 0.22, '#bfa78d'); }
        else if (i === 1) ribbed(t, -hw * 0.3, 0, z + 0.06, 0.08, 0.24, '#e3d9c6');
        else { t.vase(hw * 0.3, 0, z + 0.06, 0.06, 0.18, '#3a3734'); box(-hw * 0.6, -0.04, -hw * 0.2, -0.02, z + 0.06, z + 0.3, '#98775a', { mat: 'grain' }); }
      }
    },
    archniche: (kit) => {
      const t = tools(kit), { box, hw, hd, el, ribbon } = t, c = chosen(el, PLASTER), high = el.tall > 0 ? el.tall : 2.1, r = hw - 0.14, spring = high - 0.16 - r;
      const arc = Array.from({ length: 17 }, (_, i) => { const a = Math.PI - (i / 16) * Math.PI; return [Math.cos(a) * r, spring + Math.sin(a) * r]; });
      for (const s of [-1, 1]) box(Math.min(s * r, s * hw), -hd, Math.max(s * r, s * hw), hd, 0, high, c, { mat: 'plain', flat: true });
      ribbon(arc, arc.map(([x]) => [x, high]), -hd, hd, c, 'plain');
      box(-r, -hd, r, -hd + 0.02, 0, spring + r, '#d6cbba', { mat: 'plain' });
      box(-r, -hd, r, hd, 0, 0.42, c, { mat: 'plain' });
      for (const z of [0.9, 1.35]) if (z < spring) box(-r, -hd + 0.02, r, hd - 0.02, z, z + 0.035, c, { mat: 'plain' });
      ribbed(t, -r * 0.35, 0, 0.42, r * 0.24, 0.3, '#e3d9c6');
      t.vase(r * 0.4, 0, 0.935, r * 0.18, 0.22, '#b0694a');
      t.books(-r * 0.6, 0, 1.385, 4);
    },

    /* ---------- entry and room dividers ---------- */
    /* An entry bench built into a slat screen: inset drawers or shoe cubbies on a recessed plinth, a piped cushion,
       a timber back with a ledge, and deep fins from there to a head, all inside an oak surround. `unit.kind` picks
       the make: curved (a fluted rounded end), tower (a drawer column and an end cheek), painted, cubbies. */
    slatbench: (kit) => {
      const t = tools(kit), { box, rod, hw, hd, top, el, b3, world, normal } = t;
      const Crafted = typeof module !== 'undefined' && module.exports ? require('./crafted.js') : root.Crafted;
      const soft = Crafted.tools({ b3, world, normal });
      const kind = (el.unit && el.unit.kind) || 'curved', painted = kind === 'painted', tower = kind === 'tower', curved = kind === 'curved';
      const oak = chosen(el, OAK), body = painted ? '#e4dccb' : oak, grain = { mat: 'grain' }, finish = painted ? {} : grain;
      const tone = (c, k) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;
      const BRASS = '#b3945c', REVEAL = tone(body, 0.55), PLINTH = '#4a4038';
      const front = hd - 0.02, seat = 0.45, post = 0.045;
      const col = tower ? Math.min(0.42, t.w * 0.26) : 0;
      const x0 = -hw + (tower ? 0.06 : 0), x1 = hw - (tower ? col : post);
      const R = curved ? Math.min(0.26, (front + hd) * 0.6, t.w * 0.18) : 0;
      const arc = (inset, n = 20) => Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * (Math.PI / 2); return [x0 + R - Math.sin(q) * (R - inset), front - R + Math.cos(q) * (R - inset)]; });
      const outline = (inset) => (R ? [[x0, -hd], [x1, -hd], [x1, front - inset], ...arc(inset), [x0 + inset, -hd]]
        : [[x0, -hd], [x1, -hd], [x1, front - inset], [x0, front - inset]]);
      // an inset front: a dark reveal behind it, the panel, and its brass pull
      const drawer = (a, b, z0, z1, { knob = false } = {}) => {
        box(a, front - 0.004, b, front, z0, z1, REVEAL, { bare: true });
        box(a + 0.005, front, b - 0.005, front + 0.016, z0 + 0.005, z1 - 0.005, body, finish);
        const mid = (a + b) / 2, y = front + 0.016, z = z1 - Math.min(0.07, (z1 - z0) * 0.4);
        if (knob) { rod([mid, y, z], [mid, y + 0.014, z], 0.006, 0.006, BRASS, { sides: 10 }); rod([mid, y + 0.014, z], [mid, y + 0.028, z], 0.016, 0.012, BRASS, { sides: 14 }); return; }
        const long = Math.min(0.15, (b - a) * 0.34);
        rod([mid - long / 2, y + 0.024, z], [mid + long / 2, y + 0.024, z], 0.007, 0.007, BRASS, { sides: 10 });
        for (const e of [-1, 1]) rod([mid + e * long * 0.36, y, z], [mid + e * long * 0.36, y + 0.024, z], 0.005, 0.005, BRASS, { sides: 8 });
      };
      t.prism(outline(0.07), 0, 0.085, PLINTH);
      if (kind === 'cubbies') { // open bays, a pair of shoes in each
        t.prism(outline(0), 0.085, 0.115, body, finish);
        t.prism(outline(0), seat - 0.055, seat, body, finish);
        box(x0, -hd, x1, -hd + 0.02, 0.115, seat - 0.055, tone(body, 0.72), finish);
        const n = Math.max(2, Math.round((x1 - x0) / 0.42)), each = (x1 - x0) / n;
        for (let i = 0; i <= n; i++) { const x = Math.min(x1 - 0.022, x0 + i * each); box(x, -hd + 0.02, x + 0.022, front, 0.115, seat - 0.055, body, finish); }
        for (let i = 0; i < n; i++) for (const q of [-0.072, 0.072]) {
          const cx = x0 + each * (i + 0.5) + q, shade = ['#8a5a3b', '#e8e4dc', '#3a3a3d', '#a98a68'][i % 4], y = front - 0.17;
          soft.tube([[cx, y - 0.1, 0.165], [cx, y - 0.02, 0.16], [cx, y + 0.1, 0.14]], (u) => 0.048 - 0.01 * u, shade, { squash: 0.95, sides: 14 });
          soft.tube([[cx, y - 0.13, 0.128], [cx, y + 0.13, 0.128]], () => 0.012, tone(shade, 0.6), { squash: 3.6, sides: 10 }); // the sole
          soft.tube([[cx, y - 0.1, 0.18], [cx, y - 0.085, 0.215]], () => 0.034, tone(shade, 0.85), { sides: 12 }); // the ankle
        }
      } else {
        t.prism(outline(0), 0.085, seat, body, finish);
        const from = x0 + R, n = Math.max(1, Math.round((x1 - from) / 0.6)), each = (x1 - from) / n;
        for (let i = 0; i < n; i++) drawer(from + i * each + 0.004, from + (i + 1) * each - 0.004, 0.11, seat - 0.035);
        if (R) arc(-0.004, 13).forEach(([x, y], i) => { if (i && i < 13) rod([x, y, 0.11], [x, y, seat - 0.035], 0.012, 0.012, tone(body, i % 2 ? 1.04 : 0.96), { sides: 10 }); }); // reeds round the end
        if (R) { // a brass band under the seat, following the curve
          const run = [...arc(-0.012, 12).reverse()];
          for (let i = 0; i + 1 < run.length; i++) rod([...run[i], seat - 0.02], [...run[i + 1], seat - 0.02], 0.006, 0.006, BRASS, { sides: 8, ink: false });
        }
      }
      // the seat cushion: puffed, piped, and swept round with a curved end
      const fabric = painted ? '#4a4641' : '#ddd3c0';
      const a = (x1 - x0 - 0.016) / 2, d = (front + hd - 0.012) / 2, mid = (x0 + x1) / 2, cy = -hd + d;
      soft.cushion([mid, cy, seat + 0.042], [a, d, 0.046], fabric, {
        boxy: 0.09, edge: 0.5, mat: 'weave', crease: 0.03, around: 64, rings: 14,
        shape: (x, y, z) => {
          if (!R || x > -a + R || y < d - R) return [x, y, z];
          const u = Math.min(R, -a + R - x), reach = Math.sqrt(Math.max(0, R * R - u * u));
          return [x, d - R + (y - (d - R)) * (reach / R), z];
        },
      });
      for (let x = x0 + R + 0.5; x < x1 - 0.3; x += 0.62) soft.path([[x, cy - d + 0.04, seat + 0.089], [x, cy + d - 0.05, seat + 0.089], [x, cy + d, seat + 0.05]]); // stitched divisions
      if (painted) for (let i = 0, x = x0 + 0.05; x < x1 - 0.09; x += 0.062, i++) for (let j = 0, y = -hd + 0.05; y < front - 0.09; y += 0.062, j++) {
        if ((i + j) % 2) box(x, y, x + 0.054, y + 0.054, seat + 0.0865, seat + 0.0885, '#e6dfcf', { bare: true });
      }
      // the screen: a timber back with a ledge, deep fins, and the oak surround
      const sx0 = painted ? x1 - (x1 - x0) * 0.34 : x0, rest = painted ? seat : 0.98, deep = 0.11;
      if (!painted) {
        const n = Math.max(2, Math.round((x1 - x0) / 0.55)), each = (x1 - x0) / n;
        box(x0, -hd, x1, -hd + 0.045, seat, rest, tone(oak, 0.9), grain);
        for (let i = 0; i < n; i++) box(x0 + i * each + 0.006, -hd + 0.045, x0 + (i + 1) * each - 0.006, -hd + 0.06, seat + 0.012, rest - 0.012, oak, grain);
        box(x0, -hd, x1, -hd + deep + 0.09, rest, rest + 0.028, tone(oak, 1.04), grain); // the ledge
      } else {
        box(x0, -hd, sx0, -hd + 0.015, seat, 1.02, body);
        for (let x = x0 + 0.09; x < sx0 - 0.02; x += 0.09) t.line([x, -hd + 0.015, seat], [x, -hd + 0.015, 1.02]); // boards
        box(x0, -hd, sx0, -hd + 0.07, 1.02, 1.045, body);
        box(sx0, -hd, x1, -hd + 0.06, seat, 1.0, oak, grain);
        box(sx0, -hd, x1, -hd + deep + 0.02, 1.0, 1.028, tone(oak, 1.04), grain);
      }
      const low = painted ? 1.028 : rest + 0.028, head = top - 0.07, n = Math.max(3, Math.round((x1 - sx0) / 0.068)), each = (x1 - sx0) / n;
      for (let i = 0; i < n; i++) {
        const x = sx0 + i * each + (each - 0.022) / 2;
        box(x, -hd + 0.01, x + 0.022, -hd + 0.01 + deep, low, head, tone(oak, [1, 0.93, 1.05, 0.97][i % 4]), grain);
      }
      box(painted ? sx0 : x0, -hd, x1, -hd + deep + 0.04, head, top, oak, grain);
      if (!tower) box(x1, -hd, x1 + post, -hd + deep + 0.04, 0, top, oak, grain);
      if (!tower) box(x1, -hd + deep + 0.04, x1 + post, front + 0.016, 0, seat + 0.1, oak, grain); // an end panel by the seat
      if (tower) {
        box(-hw, -hd, x0, front + 0.016, 0, 0.98, oak, grain); // the end cheek, capped
        box(-hw - 0.004, -hd, x0 + 0.004, front + 0.022, 0.98, 1.008, tone(oak, 1.05), grain);
      }
      // things on and around it
      const twigs = (x, y, z, tall) => {
        soft.lathe([[0.025, 0], [0.058, 0.03], [0.062, 0.09], [0.035, 0.15], [0.022, 0.185], [0.028, 0.2]].map(([r, q]) => [r, z + q]), '#c9bba3', { cx: x, cy: y });
        for (const [dx, dy, h] of [[-0.11, 0.01, 0.85], [0.03, -0.01, 1], [0.13, 0.015, 0.7]]) {
          const stem = [[x, y, z + 0.18], [x + dx * 0.35, y + dy, z + 0.18 + tall * h * 0.55], [x + dx, y + dy * 2, z + 0.18 + tall * h]];
          soft.tube(stem, () => 0.0035, '#6b5846', { sides: 6, dome: false });
          for (let i = 3; i <= 9; i++) {
            const u = i / 10, px = x + dx * u ** 1.4, pz = z + 0.18 + tall * h * u, side = i % 2 ? 1 : -1;
            soft.leaf([[0, 0], [0.25, 0.4], [0.6, 0.42], [1, 0], [0.6, -0.42], [0.25, -0.4]], i % 3 ? '#8a9470' : '#78845f', (l, v) => [px + side * l * 0.055, y + dy * 2 * u + v * 0.02, pz + l * 0.03 + v * 0.028], { rib: false });
          }
        }
      };
      if (curved) {
        soft.pillow(x1 - 0.27, -hd + 0.15, seat + 0.085, 0.42, 0.36, 0.13, '#b9805c', { mat: 'weave', lean: 0.3 });
        soft.pillow(x1 - 0.62, -hd + 0.14, seat + 0.085, 0.36, 0.3, 0.12, '#e9e3d6', { mat: 'weave', lean: 0.28, seed: 9 });
        twigs(x0 + 0.2, -hd + 0.165, rest + 0.028, 0.5);
      }
      if (tower) for (const i of [0, 1]) { // two striped bolsters
        const xa = x0 + 0.08 + i * 0.34, y = -hd + 0.17 + i * 0.02, z = seat + 0.165;
        soft.tube([[xa, y, z], [xa + 0.3, y, z]], () => 0.078, i ? '#d8cdb8' : '#c4b096', { sides: 20 });
        for (const q of [0.04, 0.062, 0.238, 0.26]) soft.path(Array.from({ length: 21 }, (_, j) => { const w = (j / 20) * Math.PI * 2; return [xa + q, y + Math.cos(w) * 0.079, z + Math.sin(w) * 0.079]; }));
      }
      if (painted) { // a framed mirror, a rail of brass hooks, a tote and a scarf
        const mx = (x0 + sx0) / 2, mw = Math.min(0.56, sx0 - x0 - 0.2);
        if (mw > 0.2) {
          box(mx - mw / 2, -hd, mx + mw / 2, -hd + 0.035, 1.38, 2.12, oak, grain);
          box(mx - mw / 2 + 0.045, -hd + 0.035, mx + mw / 2 - 0.045, -hd + 0.038, 1.425, 2.075, '#b7c8d0', { mat: 'gloss' });
          for (const [off, wide] of [[0.1, 0.035], [0.17, 0.015]]) t.face([[mx - mw / 2 + off, -hd + 0.0385, 1.7], [mx - mw / 2 + off + wide, -hd + 0.0385, 1.7], [mx - mw / 2 + off + wide + 0.14, -hd + 0.0385, 2.04], [mx - mw / 2 + off + 0.14, -hd + 0.0385, 2.04]], [0, 1, 0], '#dce7ec', 'gloss');
        }
        box(x0 + 0.04, -hd + 0.015, sx0 - 0.04, -hd + 0.035, 1.2, 1.27, oak, grain);
        const hooks = Math.max(2, Math.round((sx0 - x0 - 0.16) / 0.2));
        for (let i = 0; i < hooks; i++) {
          const x = x0 + 0.1 + (i * (sx0 - x0 - 0.2)) / Math.max(1, hooks - 1);
          soft.tube([[x, -hd + 0.035, 1.235], [x, -hd + 0.08, 1.23], [x, -hd + 0.09, 1.265]], () => 0.007, BRASS, { sides: 8 });
        }
        const bx = x0 + 0.1;
        for (const e of [-1, 1]) soft.tube([[bx, -hd + 0.075, 1.23], [bx + e * 0.05, -hd + 0.085, 1.12], [bx + e * 0.075, -hd + 0.085, 0.98]], () => 0.008, '#8a6a45', { sides: 8 });
        soft.cushion([bx, -hd + 0.095, 0.84], [0.13, 0.055, 0.155], '#c9b28c', { boxy: 0.25, edge: 0.4, mat: 'weave', crease: 0.08 });
        soft.pillow(sx0 + 0.02, -hd + 0.14, seat + 0.085, 0.38, 0.32, 0.12, '#e9e3d6', { mat: 'weave', lean: 0.3 });
      }
      if (kind === 'cubbies') {
        soft.pillow(x0 + 0.27, -hd + 0.14, seat + 0.085, 0.4, 0.34, 0.12, '#8e9a84', { mat: 'weave', lean: 0.3 });
        twigs(x1 - 0.18, -hd + 0.165, rest + 0.028, 0.45);
      }
      if (tower) { // a column of inset drawers with an open niche, a cupboard above
        box(x1, -hd, hw, front, 0.085, 1.0, oak, grain);
        box(x1 + 0.03, -hd + 0.03, hw - 0.03, front - 0.05, 0, 0.085, PLINTH);
        for (let i = 0; i < 4; i++) drawer(x1 + 0.02, hw - 0.02, 0.1 + i * 0.22, 0.32 + i * 0.22, { knob: true });
        for (const x of [x1, hw - 0.025]) box(x, -hd, x + 0.025, front + 0.016, 1.0, 1.42, oak, grain); // the niche
        box(x1, -hd, hw, -hd + 0.02, 1.0, 1.42, tone(oak, 0.82), grain);
        box(x1, -hd, hw, front + 0.016, 0.98, 1.008, tone(oak, 1.05), grain);
        for (let i = 0; i < 3; i++) box(x1 + 0.07 + i * 0.008, -hd + 0.1, hw - 0.09 - i * 0.012, front - 0.09, 1.008 + i * 0.032, 1.038 + i * 0.032, ['#e8e2d4', '#b9a88c', '#f1ede4'][i]); // folded linen
        box(x1, -hd, hw, front, 1.42, top, oak, grain);
        drawer(x1 + 0.02, hw - 0.02, 1.44, top - 0.02);
      }
    },
    /* A hall stand that divides the room: slats with coat hooks over a bench, a column of open shelves. */
    halltree: (kit) => {
      const t = tools(kit), { box, rod, hw, hd, top, el } = t, oak = chosen(el, WALNUT), split = hw - Math.min(0.45, t.w * 0.32), high = el.tall > 0 ? top - 0.045 : Math.min(2.15, top);
      box(-hw, -hd, hw, hd, 0, 0.1, oak, { mat: 'grain' });
      box(-hw, -hd, split, hd, 0.38, 0.46, oak, { mat: 'grain' });
      for (const x of [-hw, split - 0.03]) box(x, -hd, x + 0.03, hd, 0.1, 0.38, oak, { mat: 'grain' });
      for (let x = -hw + 0.05; x < split - 0.3; x += 0.36) { box(x, -hd + 0.04, x + 0.32, hd - 0.03, 0.11, 0.32, '#c3a372', { mat: 'weave' }); }
      const n = Math.max(3, Math.floor((split + hw) / 0.12));
      for (let i = 0; i < n; i++) { const x = -hw + (i * (split + hw - 0.045)) / (n - 1); box(x, -hd, x + 0.045, -hd + 0.05, 0.46, high, oak, { mat: 'grain' }); }
      box(-hw, -hd, split, -hd + 0.07, 1.5, 1.62, oak, { mat: 'grain' });
      for (let i = 0; i < 4; i++) { const x = -hw + ((i + 0.5) * (split + hw)) / 4; rod([x, -hd + 0.07, 1.55], [x, -hd + 0.14, 1.57], 0.011, 0.011, IRON); }
      t.pad(-hw + (split + hw) * 0.625, -hd + 0.14, 0.3, 0.09, 0.86, 1.52, '#46566e', { r: 0.04, roll: 0.05 }); // a coat
      for (const x of [split, hw - 0.03]) box(x, -hd, x + 0.03, hd, 0.1, high, oak, { mat: 'grain' });
      for (const z of [0.46, 0.86, 1.26, 1.66, 2.06]) {
        if (z > high - 0.03) continue;
        box(split + 0.03, -hd, hw - 0.03, hd, z, z + 0.03, oak, { mat: 'grain' });
        if (z < high - 0.3) t.vase((split + hw) / 2, 0, z + 0.03, 0.07, z > 1 ? 0.18 : 0.26, z > 1.4 ? '#bfa78d' : '#f4f1ea');
      }
      box(-hw, -hd, hw, hd, high, high + 0.045, oak, { mat: 'grain' });
    },
    /* Ribbed glass in a slim black frame with rounded shoulders, standing on a console. */
    reededscreen: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el, ribbon } = t, frame = chosen(el, IRON), high = el.tall > 0 ? top : Math.min(2.3, top), r = Math.min(0.24, hw * 0.45);
      box(-hw, -hd, hw, hd, 0.06, 0.78, '#cbbfae');
      box(-hw + 0.04, -hd + 0.04, hw - 0.04, hd - 0.04, 0, 0.06, frame);
      for (let i = 1; i < 3; i++) t.line([-hw + (t.w * i) / 3, hd, 0.07], [-hw + (t.w * i) / 3, hd, 0.77]);
      box(-hw - 0.005, -hd, hw + 0.005, hd + 0.005, 0.78, 0.8, frame);
      const x0 = -hw + 0.04, x1 = hw - 0.04;
      const shoulder = (inset) => {
        const q = r - inset, pts = [];
        for (let i = 0; i <= 8; i++) { const a = Math.PI - (i / 8) * (Math.PI / 2); pts.push([x0 + r + Math.cos(a) * q, high - r + Math.sin(a) * q]); }
        for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 - (i / 8) * (Math.PI / 2); pts.push([x1 - r + Math.cos(a) * q, high - r + Math.sin(a) * q]); }
        return pts;
      };
      ribbon(shoulder(0.025), shoulder(0), -0.015, 0.015, frame);
      for (const x of [x0, x1 - 0.025]) box(x, -0.015, x + 0.025, 0.015, 0.8, high - r, frame);
      box(x0 + 0.025, -0.006, x1 - 0.025, 0.006, 0.8, high - r, '#b9d0da', { alpha: 0.28 });
      box(x0 + r, -0.006, x1 - r, 0.006, high - r, high - 0.025, '#b9d0da', { alpha: 0.28 });
      for (let x = x0 + 0.07; x < x1 - 0.05; x += 0.045) for (const y of [-0.007, 0.007]) t.line([x, y, 0.8], [x, y, high - (x < x0 + r || x > x1 - r ? r * 0.6 : 0.025)]);
      t.vase(-hw * 0.45, hd - 0.1, 0.8, 0.09, 0.3, '#f4f1ea');
    },
    /* A black steel and glass screen, floor to ceiling, divided into panes. */
    steelscreen: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el } = t, frame = chosen(el, IRON);
      const cols = Math.max(2, Math.round(t.w / 0.42)), rows = 5;
      box(-hw, -hd, hw, hd, 0, 0.05, frame);
      box(-hw, -hd, hw, hd, top - 0.05, top, frame);
      for (let i = 0; i <= cols; i++) { const x = -hw + (i * (t.w - 0.03)) / cols; box(x, -0.02, x + 0.03, 0.02, 0.05, top - 0.05, frame); }
      for (let j = 1; j < rows; j++) box(-hw + 0.03, -0.012, hw - 0.03, 0.012, (top * j) / rows - 0.011, (top * j) / rows + 0.011, frame);
      box(-hw + 0.03, -0.004, hw - 0.03, 0.004, 0.05, top - 0.05, '#b9d0da', { alpha: 0.2 });
    },
    /* A carved wooden lattice in a frame, light through it. */
    latticescreen: (kit) => {
      const t = tools(kit), { box, hw, hd, top, el, line } = t, wood = chosen(el, OAK), high = el.tall > 0 ? top : Math.min(2.4, top);
      for (const x of [-hw, hw - 0.06]) box(x, -hd, x + 0.06, hd, 0, high, wood, { mat: 'grain' });
      box(-hw + 0.06, -hd, hw - 0.06, hd, 0, 0.12, wood, { mat: 'grain' });
      box(-hw + 0.06, -hd, hw - 0.06, hd, high - 0.06, high, wood, { mat: 'grain' });
      const w = t.w - 0.12, tall = high - 0.18, cols = Math.max(2, Math.round(w / 0.19)), rows = Math.max(3, Math.round(tall / (w / cols)));
      const cw = w / cols, ch = tall / rows, bar = 0.016;
      for (let i = 1; i < cols; i++) box(-hw + 0.06 + i * cw - bar / 2, -0.012, -hw + 0.06 + i * cw + bar / 2, 0.012, 0.12, high - 0.06, wood);
      for (let j = 1; j < rows; j++) box(-hw + 0.06, -0.012, hw - 0.06, 0.012, 0.12 + j * ch - bar / 2, 0.12 + j * ch + bar / 2, wood);
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { // a smaller square turned in each
        const cx = -hw + 0.06 + (i + 0.5) * cw, cz = 0.12 + (j + 0.5) * ch, a = cw * 0.36, b = ch * 0.36;
        const d = [[cx - a, cz], [cx, cz + b], [cx + a, cz], [cx, cz - b]];
        d.forEach((p, k) => { const q = d[(k + 1) % 4]; t.rod([p[0], 0, p[1]], [q[0], 0, q[1]], 0.007, 0.007, wood, { sides: 4 }); });
      }
    },
    /* Brass rods in tall arched panels between floor and ceiling. */
    archscreen: (kit) => {
      const t = tools(kit), { box, hw, top, el, rod } = t, brass = chosen(el, '#b3945c');
      const n = Math.max(2, Math.round(t.w / 0.5)), each = t.w / n, r = each / 2 - 0.03, spring = (el.tall > 0 ? top - 0.1 : Math.min(2.3, top - 0.1)) - r;
      for (let i = 0; i < n; i++) {
        const cx = -hw + (i + 0.5) * each;
        for (const s of [-1, 1]) rod([cx + s * r, 0, 0], [cx + s * r, 0, spring], 0.014, 0.014, brass);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI, b = ((k + 1) / 12) * Math.PI;
          rod([cx + Math.cos(a) * r, 0, spring + Math.sin(a) * r], [cx + Math.cos(b) * r, 0, spring + Math.sin(b) * r], 0.014, 0.014, brass, { ink: false });
        }
        for (let x = cx - r + 0.055; x < cx + r - 0.02; x += 0.055) rod([x, 0, 0.04], [x, 0, spring + Math.sqrt(Math.max(0, r * r - (x - cx) ** 2))], 0.005, 0.005, brass, { sides: 6, ink: false });
        rod([cx, 0, spring + r], [cx, 0, top], 0.008, 0.008, brass);
        box(cx - r - 0.02, -0.05, cx + r + 0.02, 0.05, 0, 0.035, brass);
      }
    },
  };

  /* Each one's footprint on the plan: the body, the fire, and any hearth or shelves. */
  const PLAN = {
    linearwall: { fire: 0.72, body: 0.72 }, marblewall: { fire: 0.6, body: 0.78 }, ledgestone: { fire: 0.5, body: 0.68 },
    cabinfire: { fire: 0.4, body: 0.6 }, archfire: { fire: 0.4, body: 0.66, bowed: 0.22 }, curvedfire: { fire: 0.43, body: 0.62, bowed: 0.4 },
    flutedfire: { fire: 0.45, body: 0.82, bowed: 0.5 }, parisfire: { fire: 0.44, body: 0.52 }, caststone: { fire: 0.55, body: 0.6 },
    mediawall: { fire: 0.48, body: 0.86, shelves: 0.56 }, slatmedia: { fire: 0.62, body: 0.56 }, builtinmedia: { fire: 0.31, body: 0.9, shelves: 0.52 },
    floatmedia: { body: 1 }, hangfire: { round: true, fire: 0.55 }, throughfire: { fire: 0.62, body: 1, through: true }, benchstove: { body: 0.45, fire: 0.3, bowed: 0.2 },
    flutedwall: { fire: 0.46, body: 0.72 }, hoodfire: { fire: 0.48, body: 0.66, bowed: 0.18 }, nichefire: { fire: 0.45, body: 0.66 }, beamfire: { fire: 0.3, body: 0.68 },
    reedniche: { fire: 0.4, body: 0.72, shelves: 0.34 }, cottagefire: { fire: 0.24, body: 0.66, shelves: 0.44 },
    archbuiltin: { fire: 0.24, body: 0.9, shelves: 0.3 }, flutedshelves: { fire: 0.3, body: 0.6, shelves: 0.22 }, benchfire: { fire: 0.22, body: 0.9 },
    framefire: { fire: 0.6, body: 0.5 }, archshelves: { fire: 0.3, body: 0.6, shelves: 0.25 },
    mushroomstool: { round: true }, ribvases: { things: 3 }, candlesticks: { things: 3 }, firetools: { round: true }, logtower: { slats: 0.11 },
    picturelight: { slats: 1 }, plastershelves: { body: 1 }, archniche: { body: 1 }, slatbench: { slats: 0.11 }, halltree: { slats: 0.12 }, reededscreen: { slats: 0.09 }, steelscreen: { slats: 0.42 }, latticescreen: { slats: 0.19 }, archscreen: { slats: 0.5 },
  };

  const Hearths = { DRAW, PLAN, STYLES: Object.keys(DRAW) };
  if (typeof module !== 'undefined' && module.exports) module.exports = Hearths;
  else root.Hearths = Hearths;
})(this);
