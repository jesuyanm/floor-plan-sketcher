/* Curved drawings of furniture and plants: draped bedding, bent chair shells, leaves. They are built from skins
   over rows of points, so they stay a few thousand triangles where a scanned model has fifty thousand. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
  const power = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  /* Smooth unevenness, the same every time for the same place. */
  const lumps = (x, y, seed = 0) => Math.sin(x * 13.1 + seed + Math.sin(y * 7.7)) * Math.sin(y * 11.3 - seed + Math.sin(x * 5.9)) * 0.7
    + Math.sin(x * 29 + y * 17 + seed * 3) * 0.3;
  const tint = (hex, k) => `#${[1, 3, 5].map((i) => clamp(Math.round(parseInt(hex.slice(i, i + 2), 16) * k), 0, 255).toString(16).padStart(2, '0')).join('')}`;

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const times = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const crossed = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return times(a, 1 / l); };
  /* A point part way along a chain of points, t from 0 to 1, rounded through the corners. */
  const along = (pts, t) => {
    const n = pts.length - 1, s = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(s)), f = s - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    return p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f * f * f));
  };
  const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

  /* ---------- the building pieces ---------- */

  function tools(k) {
    const { b3, world, normal } = k;
    const line = (a, b) => b3.line3(world(...a), world(...b));
    const path = (pts) => { for (let i = 0; i + 1 < pts.length; i++) line(pts[i], pts[i + 1]); };

    /* A skin over rows of points [x, y, z]; each row is a loop. Normals come from the neighbouring points. */
    const skin = (rows, colour, { mat = 'plain', inkRows = [], inkCols = [], caps = true, alpha = 1 } = {}) => {
      const n = rows[0].length, last = rows.length - 1;
      const rings = rows.map((row, r) => row.map((p, i) => {
        const across = sub(row[(i + 1) % n], row[(i + n - 1) % n]), up = sub(rows[Math.min(last, r + 1)][i], rows[Math.max(0, r - 1)][i]);
        let v = crossed(across, up);
        if (Math.hypot(...v) < 1e-9) v = [0, 0, r > last / 2 ? 1 : -1];
        v = unit(v);
        return { p: world(...p), n: normal(v[0], v[1], v[2]) };
      }));
      b3.loft(rings, colour, { mat, inked: inkRows, ribs: inkCols, caps, alpha });
    };

    /* A round or flattened bar following a chain of points, `radius(t)` thick, its ends domed over. */
    const tube = (pts, radius, colour, { mat, sides = 10, steps = 14, squash = 1, dome = true } = {}) => {
      const fat = typeof radius === 'function' ? radius : () => radius;
      let side = null;
      const frames = range(steps + 1, (s) => {
        const t = s / steps, p = along(pts, t), dir = unit(sub(along(pts, Math.min(1, t + 0.01)), along(pts, Math.max(0, t - 0.01))));
        const want = side || (Math.abs(dir[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]);
        side = unit(sub(want, times(dir, want[0] * dir[0] + want[1] * dir[1] + want[2] * dir[2])));
        return { p, dir, e: side, f: crossed(dir, side), r: fat(t) };
      });
      const ring = (c, fr, r) => range(sides, (i) => { const a = (i / sides) * TAU; return add(c, add(times(fr.e, Math.cos(a) * r * squash), times(fr.f, Math.sin(a) * r))); });
      const rows = frames.map((fr) => ring(fr.p, fr, fr.r));
      if (dome) for (const [end, way] of [[0, -1], [frames.length - 1, 1]]) {
        const fr = frames[end], cap = [[0.45, 0.89], [0.8, 0.6], [1, 0.02]].map(([out, r]) => ring(add(fr.p, times(fr.dir, way * out * fr.r * 0.8)), fr, fr.r * r));
        if (way < 0) rows.unshift(...cap.reverse()); else rows.push(...cap);
      }
      skin(rows, colour, { mat: mat || 'plain' });
    };

    /* A padded wall standing on a path seen from above: an arm, a chair back, a shell. At each point `at(t)`
       gives its foot z0, top z1, thickness, and how far the top leans outward. Its ends are rounded off. */
    const wall = (pts, at, colour, { mat = 'plain', steps = 40, ends = true, soft = 0.55, seams = [], bumps = 0 } = {}) => {
      const N = 24, frame = (t) => {
        const p = along(pts, t), d = unit(sub(along(pts, Math.min(1, t + 0.004)), along(pts, Math.max(0, t - 0.004))));
        return { p, d, out: [d[1], -d[0], 0] };
      };
      const section = (fr, s, shrink) => range(N, (i) => {
        const a = (i / N) * TAU, c = power(Math.cos(a), soft), v = power(Math.sin(a), soft), up = (v + 1) / 2;
        const mid = (s.z0 + s.z1) / 2, z = mid + (up - 0.5) * (s.z1 - s.z0) * shrink;
        const rough = bumps ? 1 + bumps * lumps(fr.p[0] * 3 + up, fr.p[1] * 3 + a) : 1;
        const off = (c * s.thick * shrink * rough) / 2 + (s.lean || 0) * up ** 1.6 + (s.belly || 0) * Math.sin(Math.PI * up) * Math.max(0, c);
        return [fr.p[0] + fr.out[0] * off, fr.p[1] + fr.out[1] * off, z + (s.drop ? s.drop * up : 0)];
      });
      const rows = range(steps + 1, (i) => { const t = i / steps; return section(frame(t), at(t), 1); });
      if (ends) for (const [t, way] of [[0, -1], [1, 1]]) {
        const fr = frame(t), s = at(t), cap = [[0.3, 0.92], [0.45, 0.7], [0.5, 0.2]].map(([out, shrink]) => section({ p: add(fr.p, times(fr.d, way * out * s.thick)), d: fr.d, out: fr.out }, s, shrink));
        if (way < 0) rows.unshift(...cap.reverse()); else rows.push(...cap);
      }
      skin(rows, colour, { mat });
      for (const i of seams) { // a sewn seam running the length of the wall
        const a = (i / N) * TAU;
        path(range(steps + 1, (j) => { const t = j / steps; return section(frame(t), at(t), 1.004)[Math.round((a / TAU) * N) % N]; }));
      }
    };

    /* A stuffed cushion centred on c, half sizes a (across), b (deep), h (high). `boxy` near 0 is square and near
       1 round; `tilt` tips the top back, `turn` spins it; `crease` puffs it unevenly; `shape` bends it. */
    const cushion = (c, [a, b, h], colour, { boxy = 0.45, edge = 0.6, tilt = 0, turn = 0, crease = 0, mat = 'plain', seam = true, shape, seed = 1, around: M = 36, rings: L = 14 } = {}) => {
      const place = (x, y, z) => {
        if (shape) [x, y, z] = shape(x, y, z);
        const ct = Math.cos(tilt), st = Math.sin(tilt), y2 = y * ct - z * st, z2 = y * st + z * ct;
        const cr = Math.cos(turn), sr = Math.sin(turn);
        return [c[0] + x * cr - y2 * sr, c[1] + x * sr + y2 * cr, c[2] + z2];
      };
      const rows = range(L + 1, (j) => {
        const v = -Math.PI / 2 + (j / L) * Math.PI, cv = power(Math.cos(v), edge) || 0, sv = power(Math.sin(v), edge);
        return range(M, (i) => {
          const u = (i / M) * TAU, x = power(Math.cos(u), boxy) * cv * a, y = power(Math.sin(u), boxy) * cv * b;
          const wr = 1 + crease * lumps(x * 2.2, y * 2.2 + v, seed);
          return place(x * (1 + (wr - 1) * 0.3), y * (1 + (wr - 1) * 0.3), sv * h * wr);
        });
      });
      skin(rows, colour, { mat, caps: false, inkRows: seam ? [L / 2] : [] });
    };

    /* A solid turned on a lathe: `profile` is [radius, height] pairs from the bottom up. */
    const lathe = (profile, colour, { cx = 0, cy = 0, sx = 1, sy = 1, sides = 32, mat = 'plain', flute = 0, ribs = 18, inkRows = [], caps = true } = {}) => {
      skin(profile.map(([r, z]) => range(sides, (i) => {
        const a = (i / sides) * TAU, f = 1 + flute * (Math.cos(a * ribs) + 0.5 * lumps(a, z * 3));
        return [cx + Math.cos(a) * r * f * sx, cy + Math.sin(a) * r * f * sy, z];
      })), colour, { mat, inkRows, caps });
    };

    /* Rows of rounded rectangles stacked up, each [z, halfWidth, back, front, corner]. */
    const stack = (levels, colour, { mat = 'gloss', inkRows = [], inkCols = [] } = {}) => {
      skin(levels.map(([z, hx, y0, y1, r]) => {
        const out = [], q = Math.min(r, hx - 0.002, (y1 - y0) / 2 - 0.002);
        [[1, y1, 0], [-1, y1, 1], [-1, y0, 2], [1, y0, 3]].forEach(([sx, y, n]) => range(5, (i) => {
          const a = (n + i / 4) * (Math.PI / 2);
          out.push([sx * (hx - q) + Math.cos(a) * q, (n < 2 ? y - q : y + q) + Math.sin(a) * q, z]);
        }));
        return out;
      }), colour, { mat, inkRows, inkCols });
    };

    /* A leaf from its midrib to its edge. `outline` runs from the stalk round one side to the tip and back,
       as [along 0..1, across -0.5..0.5]; `place` turns that into a point in space. */
    const leaf = (outline, colour, place, { rib = true } = {}) => {
      skin([outline.map(([u]) => place(clamp(u, 0.02, 0.96), 0)), outline.map(([u, v]) => place(u, v))], colour, { mat: 'leaves', caps: false, inkRows: [1] });
      if (rib) path(range(7, (i) => place(0.02 + i * 0.15, 0)));
    };

    /* A duvet or blanket draped over a bed: across the top from -hx to hx, hanging `drop` down each side,
       from y0 to y1. `foot` lets the far end fall over the end of the mattress. */
    const drape = ({ hx, y0, y1, z, drop, colour, mat = 'plain', thick = 0.045, wrinkle = 0.012, seed = 2, foot = 0, head = 0.02, sag = 0.015, hem = 0.022, quilt = 0, hems = true }) => {
      const R = 30, top = 18;
      const surface = (x, y) => z + wrinkle * lumps(x * 1.1, y * 1.3, seed) + wrinkle * 0.6 * lumps(x * 2.6 + 1, y * 0.9, seed + 4)
        - sag * (x / hx) ** 4;
      const rows = range(R + 1, (r) => {
        const t = r / R, y = mix(y0, y1, t);
        const lead = ease(t * R / 2.5), fall = foot ? ease((t - 0.86) / 0.14) : 0;
        const rim = 0.45 + 0.55 * Math.sqrt(lead);
        const low = z - drop + hem * Math.sin(y * 10 + seed) + hem * 0.7 * lumps(y * 2, seed, seed);
        const flare = (s) => hx + 0.018 * Math.max(0, Math.sin(y * 13 + seed * s)) + 0.006 * lumps(y * 3, s, seed);
        const lift = (x) => mix(z - thick, surface(x, y), rim) - fall * foot + (1 - lead) * head * 0;
        const row = [];
        const sideAt = (s, f) => [s * (flare(s) - 0.012 * (1 - f)), y, mix(low, lift(s * hx) - thick, f)];
        row.push(sideAt(-1, 0), sideAt(-1, 0.55));
        row.push([-flare(-1) + 0.004, y, lift(-hx) - thick * 0.8], [-hx + thick * 0.45, y, lift(-hx) - thick * 0.15]);
        for (let i = 0; i <= top; i++) { const x = mix(-hx + thick * 1.6, hx - thick * 1.6, i / top); row.push([x, y, lift(x)]); }
        row.push([hx - thick * 0.45, y, lift(hx) - thick * 0.15], [flare(1) - 0.004, y, lift(hx) - thick * 0.8]);
        row.push(sideAt(1, 0.55), sideAt(1, 0));
        row.push([hx - thick, y, low + 0.01], [hx - thick, y, lift(hx) - thick * 1.6], [0, y, lift(0) - thick * 1.6], [-hx + thick, y, lift(-hx) - thick * 1.6], [-hx + thick, y, low + 0.01]);
        return row;
      });
      const last = rows[0].length;
      skin(rows, colour, { mat, inkRows: hems ? [0, R] : [], inkCols: hems ? [0, last - 6] : [] });
      for (let q = 1; q <= quilt; q++) { // lines of stitching across
        const y = mix(y0, y1, q / (quilt + 1));
        path(range(21, (i) => { const x = mix(-hx + 0.04, hx - 0.04, i / 20); return [x, y, surface(x, y) + 0.003]; }));
      }
      return surface;
    };

    /* A bed pillow: two faces bulging between pinched corners, leaning back against what is behind it. */
    const pillow = (cx, cy, z0, wide, tall, thick, colour, { lean = 0.32, turn = 0, mat = 'plain', seed = 3, flange = 0, around, rings } = {}) => {
      cushion([cx, cy, z0 + (tall / 2) * Math.cos(lean)], [wide / 2, thick / 2, tall / 2], colour, {
        boxy: 0.5, edge: 0.75, turn, mat, seed, crease: 0.05, seam: false, around, rings,
        shape: (x, y, z) => {
          const u = x / (wide / 2), v = z / (tall / 2), pinch = 0.9 + 0.1 * Math.abs(u * v);
          const fat = 1 - 0.55 * Math.max(Math.abs(u), Math.abs(v)) ** 4;
          const zz = z * pinch;
          return [x * pinch, y * fat - zz * Math.sin(lean), zz];
        },
      });
      const c = Math.cos(turn), s = Math.sin(turn), edge = 0.93 + flange;
      path(range(33, (i) => { // the piped seam round its face
        const a = (i / 32) * TAU, u = power(Math.cos(a), 0.45) * edge, v = power(Math.sin(a), 0.45) * edge, pinch = 0.9 + 0.1 * Math.abs(u * v);
        const x = u * (wide / 2) * pinch, zz = v * (tall / 2) * pinch, y = thick * 0.2 - zz * Math.sin(lean);
        return [cx + x * c - y * s, cy + x * s + y * c, z0 + (tall / 2) * Math.cos(lean) + zz];
      }));
    };

    /* The rolled edge of a turned-back duvet, lying across the bed at y. */
    const fold = (hx, y, z, drop, colour, { r = 0.03, mat = 'linen', seed = 1 } = {}) => {
      const pts = [[-hx - 0.012, y, z - drop], [-hx - 0.008, y, z - 0.07], [-hx * 0.9, y, z], ...range(5, (i) => [mix(-hx * 0.55, hx * 0.55, i / 4), y + 0.02 * lumps(i, seed), z + 0.008 * lumps(i * 2, seed + 2)]), [hx * 0.9, y, z], [hx + 0.008, y, z - 0.07], [hx + 0.012, y, z - drop]];
      tube(pts, r, colour, { mat, steps: 40, sides: 12 });
      path(range(41, (i) => { const p = along(pts, i / 40); return [p[0], p[1] + r * 1.01, p[2]]; }));
    };

    /* The top of a duvet folded back on itself: a rounded crease toward the pillows, a flat flap lying toward
       the foot, both running down over the sides. */
    const turnback = (hx, y, z, drop, colour, { long = 0.3, thick = 0.055 } = {}) => {
      const rows = [[0, 0.004], [0.006, 0.55], [0.022, 0.86], [0.05, 1], [long - 0.02, 0.86], [long - 0.004, 0.7], [long, 0.12]].map(([d, k]) => {
        const up = z + thick * k, out = hx + 0.022 * k, low = z - drop;
        return [[-out, low], [-out, up - 0.075], [-out + 0.02, up - 0.022], [-hx + 0.07, up], [0, up], [hx - 0.07, up], [out - 0.02, up - 0.022], [out, up - 0.075], [out, low],
          [hx - 0.03, low], [hx - 0.03, z - 0.05], [0, z - 0.05], [-hx + 0.03, z - 0.05], [-hx + 0.03, low]].map(([x, h]) => [x, y + d, h]);
      });
      skin(rows, colour, { inkRows: [0, 3, 6] });
    };

    return { line, path, skin, tube, wall, cushion, lathe, stack, leaf, drape, turnback, pillow };
  }

  /* ---------- the drawings ---------- */

  const DRAW = {
    /* The double bed with wooden posts, curled iron at head and foot, a printed cover and a white fold. */
    ironbed(k) {
      const { el, w, h, hw, hd, pad, cloth } = k, T = tools(k), wood = '#a97c48', iron = '#a39684';
      const tall = el.tall > 0 ? el.tall : 1.31, x = hw - 0.05;
      for (const [y, top] of [[-hd + 0.05, tall], [hd - 0.05, tall * 0.66]]) {
        for (const s of [-x, x]) {
          T.lathe([[0.02, 0], [0.032, 0.04], [0.024, 0.1], [0.036, 0.14], [0.036, top - 0.19], [0.026, top - 0.16], [0.04, top - 0.12], [0.034, top - 0.07], [0.018, top - 0.05], [0.028, top - 0.025], [0.006, top]], wood, { cx: s, cy: y, sides: 8, mat: 'grain', inkRows: [3, 4, 6] });
        }
        const rise = 0.15, base = top - 0.24, arch = (u, lift = 0) => [-x + 2 * x * u, y, base + lift + rise * Math.sin(Math.PI * u)];
        for (const lift of [0.05, -0.04]) T.tube(range(9, (i) => arch(i / 8, lift)), 0.012, iron, { steps: 10, sides: 4, dome: false });
        for (const z of [base - 0.12, 0.34]) T.tube([[-x, y, z], [x, y, z]], 0.012, iron, { steps: 1, sides: 4, dome: false });
        for (let i = 1; i < 9; i++) T.tube([[-x + (2 * x * i) / 9, y, base - 0.3], [-x + (2 * x * i) / 9, y, base - 0.16]], 0.014, iron, { steps: 1, sides: 4, dome: false });
        for (let i = 1; i < 9; i++) T.tube([[-x + (2 * x * i) / 9, y, 0.34], [-x + (2 * x * i) / 9, y, base - 0.3]], 0.005, iron, { steps: 1, sides: 3, dome: false });
        for (const s of [-1, 1]) for (const [at, size] of [[0.16, 0.075], [0.34, 0.06]]) { // curls under the arch
          const cx = s * at * x * 2, cz = base + rise * Math.cos(at * Math.PI) - 0.025;
          T.tube(range(10, (i) => { const a = i * 0.87, r = size * (1 - (i * 1.4) / 18); return [cx + s * Math.cos(a) * r, y, cz + Math.sin(a) * r * 0.7]; }), 0.006, iron, { steps: 10, sides: 3, dome: false });
        }
        T.skin([[[-0.11, y - 0.008, base + 0.1], [0.11, y - 0.008, base + 0.1], [0, y - 0.008, base - 0.03]], [[-0.11, y + 0.008, base + 0.1], [0.11, y + 0.008, base + 0.1], [0, y + 0.008, base - 0.03]]], iron, { inkRows: [0, 1], inkCols: [0, 1, 2] });
      }
      for (const s of [-1, 1]) T.tube([[s * (hw - 0.07), -hd + 0.05, 0.3], [s * (hw - 0.07), hd - 0.05, 0.3]], 0.02, iron, { steps: 1, sides: 4, dome: false });
      const mw = hw - 0.09, white = '#eeebe4', print = cloth('#dcd2bf');
      pad(0, 0, mw * 2, h - 0.2, 0.3, 0.5, white, { r: 0.08, roll: 0.05, mat: 'plain' });
      pad(0, 0.14, mw * 2 + 0.09, h - 0.55, 0.32, 0.575, print, { r: 0.1, roll: 0.08, mat: 'plain' });
      pad(0, h * 0.3, mw * 2 + 0.11, h * 0.34, 0.24, 0.585, white, { r: 0.1, roll: 0.09, mat: 'plain' });
      T.turnback(mw + 0.04, -hd + 0.56, 0.575, 0.22, white, { long: 0.26 });
      for (const s of [-1, 1]) T.pillow(s * mw * 0.48, -hd + 0.31, 0.48, mw * 0.9, 0.36, 0.17, white, { lean: 0.42, seed: s + 4, around: 20, rings: 9 });
      T.pillow(0, -hd + 0.45, 0.5, mw * 1.0, 0.28, 0.13, print, { lean: 0.55, seed: 9, around: 20, rings: 9 });
    },

    /* A deep upholstered king: winged headboard with a padded top rail, thick base, a cloud of a duvet turned
       back, a knitted runner and four pillows. */
    plumpking(k) {
      const { el, w, h, hw, hd, pad, pillow, taper, cloth } = k, T = tools(k);
      const frame = cloth('#ded6ca'), linen = '#ebe7df', oat = '#ded6c8', taupe = '#b9a991';
      const tall = el.tall > 0 ? el.tall : 1.26, head = -hd + 0.13;
      for (const x of [-hw + 0.1, hw - 0.1]) for (const y of [-hd + 0.1, hd - 0.1]) taper(x, y, 0.07);
      pad(0, -hd + 0.05, w, 0.1, 0.07, tall, frame, { r: 0.04, roll: 0.035, mat: 'plain' });
      for (const [z0, z1] of [[0.5, 0.86], [0.875, tall - 0.07]]) pad(0, -hd + 0.115, w - 0.14, 0.06, z0, z1, frame, { r: 0.03, roll: 0.04, mat: 'plain' });
      pad(0, (head + hd) / 2, w, hd - head, 0.07, 0.36, frame, { r: 0.05, roll: 0.035, mat: 'plain' });
      pad(0, (head + hd) / 2 - 0.01, w - 0.13, hd - head - 0.09, 0.34, 0.52, linen, { r: 0.09, roll: 0.05, mat: 'plain' });
      const from = -hd + 0.74;
      pad(0, (from + hd - 0.04) / 2, w - 0.07, hd - 0.04 - from, 0.4, 0.6, linen, { r: 0.13, roll: 0.09, mat: 'plain' });
      T.turnback(hw - 0.035, from - 0.02, 0.595, 0.19, oat, { long: 0.32 });
      const each = (w - 0.2) / 2;
      for (const s of [-1, 1]) {
        pillow(s * each * 0.5, -hd + 0.28, 0.5, each, 0.45, 0.2, linen, { lean: -0.09 });
        pillow(s * each * 0.47, -hd + 0.47, 0.5, each * 0.84, 0.33, 0.17, taupe, { lean: -0.09 });
      }
    },

    /* A single bed: tall grey headboard, printed sheet, white duvet turned back, an orange cushion and a pale one. */
    kidbed(k) {
      const { el, w, h, hw, hd, pad, cloth } = k, T = tools(k);
      const grey = cloth('#a2998f'), white = '#eeede9', tall = el.tall > 0 ? el.tall : 1.19, head = -hd + 0.1;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) T.tube([[sx * (hw - 0.02), sy * (hd - 0.04), 0.008], [sx * (hw - 0.06), sy * (hd - 0.07), 0.05], [sx * (hw - 0.08), sy * (hd - 0.09), 0.14]], (t) => 0.01 + t * 0.014, '#35312d', { sides: 8, steps: 8 });
      pad(0, -hd + 0.05, w, 0.1, 0.12, tall, grey, { r: 0.025, roll: 0.02, mat: 'plain' });
      pad(0, (head + hd) / 2, w, hd - head, 0.13, 0.33, grey, { r: 0.04, roll: 0.03, mat: 'plain' });
      pad(0, (head + hd) / 2, w - 0.05, hd - head - 0.05, 0.32, 0.48, '#dddbd6', { r: 0.08, roll: 0.05, mat: 'plain' });
      const from = -hd + 0.68;
      pad(0, (from + hd - 0.02) / 2, w - 0.02, hd - 0.02 - from, 0.36, 0.56, white, { r: 0.11, roll: 0.09, mat: 'plain' });
      T.turnback(hw - 0.01, from - 0.02, 0.555, 0.19, '#f8f7f4', { long: 0.27 });
      for (const x of [-0.035, 0.015]) T.line([x, h * 0.04, 0.563], [x, h * 0.3, 0.563]);
      T.pillow(0, -hd + 0.23, 0.47, w * 0.76, 0.48, 0.15, '#cb6f43', { lean: 0.28 });
      T.pillow(0, -hd + 0.4, 0.48, w * 0.55, 0.31, 0.14, '#dddcd8', { lean: 0.4, seed: 6 });
    },

    /* A wingback armchair: a tall leaning back that widens into two ears, low nearly-flat arms, splayed legs. */
    wingback(k) {
      const { el, w, h, pad, cloth } = k, T = tools(k);
      const c = cloth('#54766a'), wood = '#4b3223', X = w / 0.86, Y = h / 0.96, Z = (el.tall > 0 ? el.tall : 0.97) / 0.97;
      const P = (x, y, z) => [x * X, y * Y, z * Z];
      for (const sx of [-1, 1]) for (const [foot, top] of [[[0.29, 0.44], [0.272, 0.40]], [[0.285, -0.225], [0.262, -0.165]]]) {
        T.tube([P(sx * foot[0], foot[1], 0.008), P(sx * top[0], top[1], 0.2)], (t) => 0.013 + t * 0.014, wood, { sides: 10, steps: 3, mat: 'grain' });
      }
      // the back: [height, half width, front face, rear face], one shell from the base to the ears
      const levels = [[0.17, 0.27, -0.1, -0.23], [0.22, 0.3, -0.095, -0.265], [0.3, 0.33, -0.09, -0.29], [0.45, 0.343, -0.095, -0.345], [0.6, 0.358, -0.14, -0.4],
        [0.74, 0.382, -0.175, -0.45], [0.84, 0.405, -0.2, -0.47], [0.885, 0.416, -0.215, -0.458], [0.91, 0.414, -0.238, -0.425], [0.922, 0.4, -0.27, -0.375]];
      const M = 16, rows = levels.map(([z, half, front, rear], n) => {
        const ears = [0, 0, 0, 0, 0, 0, 0.012, 0.028, 0.045, 0.048][n];
        const face = (u, y, curl) => P(u * half, y + curl * u ** 4, z + ears * u ** 8);
        const mid = (front + rear) / 2;
        return [
          ...range(M + 1, (i) => { const u = -1 + (2 * i) / M; return face(u * 0.95, front, 0.04); }),
          P(half, mid + 0.04, z + ears),
          ...range(M + 1, (i) => { const u = 1 - (2 * i) / M; return face(u * 0.95, rear, 0.07); }),
          P(-half, mid + 0.04, z + ears),
        ];
      });
      T.skin(rows, c, { inkRows: [] });
      // base and seat
      pad(0, 0.15 * Y, 0.53 * X, 0.56 * Y, 0.17 * Z, 0.29 * Z, c, { r: 0.05, roll: 0.03, mat: 'plain' });
      T.cushion(P(0, 0.165, 0.34), [0.253 * X, 0.29 * Y, 0.062 * Z], c, { boxy: 0.22, edge: 0.42 });
      // arms: low solid sides, rising a little toward their rounded front
      for (const sx of [-1, 1]) {
        T.wall([P(sx * 0.3, -0.19, 0), P(sx * 0.305, 0.12, 0), P(sx * 0.318, 0.42, 0)], (t) => ({
          z0: (0.165 + 0.03 * t) * Z, z1: (0.415 + 0.075 * t ** 0.8) * Z, thick: 0.1 * X, lean: 0.014,
        }), c, { steps: 24, soft: 0.55, seams: [6] });
      }
    },

    /* A barrel chair: two deep wooden slab legs in front, the channelled back running into them. */
    woodbarrel(k) {
      const { el, w, h, pad, cloth } = k, T = tools(k);
      const c = cloth('#ece8e0'), wood = '#a8957a', X = w / 0.74, Y = h / 0.73, tall = el.tall > 0 ? el.tall : 0.7, Z = tall / 0.7;
      for (const sx of [-1, 1]) { // deep slabs, their corners eased
        const slab = (z, hx, y0, y1) => [[hx, y1 - 0.012], [hx - 0.012, y1], [-hx + 0.012, y1], [-hx, y1 - 0.012], [-hx, y0 + 0.012], [-hx + 0.012, y0], [hx - 0.012, y0], [hx, y0 + 0.012]].map(([x, y]) => [(sx * 0.328 + x) * X, y * Y, z * Z]);
        T.skin([slab(0, 0.036, 0.095, 0.335), slab(0.688, 0.036, 0.095, 0.335), slab(0.7, 0.028, 0.105, 0.325)], wood, { mat: 'grain', inkRows: [0, 1], inkCols: [0, 2, 4, 6] });
      }
      pad(0, 0.265 * Y, 0.6 * X, 0.05 * Y, 0.25 * Z, 0.352 * Z, wood, { r: 0.008, roll: 0.006, mat: 'grain' });
      pad(0, -0.31 * Y, 0.12 * X, 0.065 * Y, 0, 0.5 * Z, wood, { r: 0.012, roll: 0.01, mat: 'grain' });
      T.cushion([0, 0.01 * Y, 0.405 * Z], [0.292 * X, 0.29 * Y, 0.052 * Z], c, { boxy: 0.34, edge: 0.3 });
      const path = [[0.324, 0.105], [0.33, 0.03], [0.322, -0.07], [0.275, -0.18], [0.185, -0.265], [0.085, -0.31], [0, -0.32]];
      const round = [...path.map(([x, y]) => [-x * X, y * Y, 0]), ...path.slice(0, -1).reverse().map(([x, y]) => [x * X, y * Y, 0])];
      T.wall(round, () => ({ z0: 0.36 * Z, z1: tall, thick: 0.068 }), c, { steps: 52, soft: 0.35, ends: false });
      for (let i = 1; i < 34; i++) { // the channels, inside and out
        const t = i / 34, p = along(round, t), d = unit(sub(along(round, t + 0.005), along(round, t - 0.005))), out = [d[1], -d[0]];
        for (const off of [-0.036, 0.036]) T.line([p[0] + out[0] * off, p[1] + out[1] * off, 0.385 * Z], [p[0] + out[0] * off, p[1] + out[1] * off, tall - 0.022]);
      }
    },

    /* A bouclé swivel armchair sitting on the floor: a fat horseshoe for arms and back round a deep front cushion. */
    puffchair(k) {
      const { el, w, h, cloth } = k, T = tools(k);
      const c = cloth('#e9e4da'), X = w / 0.97, Y = h / 0.85, Z = (el.tall > 0 ? el.tall : 0.65) / 0.65, mat = 'boucle';
      T.cushion([0, 0.125 * Y, 0.17 * Z], [0.318 * X, 0.305 * Y, 0.168 * Z], c, { boxy: 0.3, edge: 0.3, mat });
      const half = [[0.388, 0.33], [0.4, 0.17], [0.392, 0.0], [0.33, -0.15], [0.19, -0.25], [0, -0.285]];
      const round = [...half.map(([x, y]) => [-x * X, y * Y, 0]), ...half.slice(0, -1).reverse().map(([x, y]) => [x * X, y * Y, 0])];
      // the top of the roll, by how far back it is
      const top = (y) => along([[0.65], [0.648], [0.625], [0.585], [0.53], [0.45]], clamp((y + 0.285) / 0.615, 0, 1))[0];
      T.wall(round, (t) => {
        const y = along(round, t)[1] / Y, back = ease((0.12 - y) / 0.36);
        return { z0: (0.012 + 0.05 * back) * Z, z1: top(y) * Z, thick: (0.172 + 0.07 * back) * X, lean: 0.035 * back };
      }, c, { mat, steps: 56, soft: 0.72 });
    },

    /* A moulded tub dining chair: sides reaching forward beside the seat, a high back leaning out over a slot. */
    opentub(k) {
      const { el, w, h, cloth } = k, T = tools(k);
      const c = cloth('#56665c'), leg = '#636d72', X = w / 0.58, Y = h / 0.61, Z = (el.tall > 0 ? el.tall : 0.82) / 0.82;
      const P = (x, y, z) => [x * X, y * Y, z * Z];
      for (const sx of [-1, 1]) for (const [foot, knee] of [[0.28, 0.232], [-0.175, -0.13]]) {
        const at = P(sx * 0.232, foot, 0.006), bend = P(sx * 0.19, knee, 0.335);
        T.tube([at, bend], (t) => 0.014 + 0.01 * t, leg, { sides: 4, steps: 2, dome: false });
        T.tube([bend, P(0, 0.05, 0.345)], 0.019, leg, { sides: 4, steps: 2, dome: false });
      }
      T.cushion(P(0, 0.04, 0.402), [0.255 * X, 0.232 * Y, 0.044 * Z], c, { boxy: 0.45, edge: 0.55, seam: false });
      const half = [[0.265, 0.262], [0.272, 0.14], [0.264, -0.02], [0.232, -0.15], [0.14, -0.248], [0, -0.285]];
      const round = [...half.map(([x, y]) => [-x * X, y * Y, 0]), ...half.slice(0, -1).reverse().map(([x, y]) => [x * X, y * Y, 0])];
      // [how far back to front, height] along the top edge and the lower edge of the shell
      const curve = (table, y) => { let i = 0; while (i < table.length - 2 && y > table[i + 1][0]) i++; const [a, b] = [table[i], table[i + 1]]; return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)); };
      const upper = [[-0.29, 0.815], [-0.13, 0.775], [0.02, 0.715], [0.12, 0.645], [0.19, 0.575], [0.235, 0.51], [0.262, 0.44]];
      const lower = [[-0.29, 0.585], [-0.12, 0.575], [-0.05, 0.55], [-0.01, 0.5], [0.01, 0.415], [0.03, 0.372], [0.07, 0.36], [0.262, 0.362]];
      T.wall(round, (t) => {
        const y = along(round, t)[1] / Y;
        return { z0: curve(lower, y) * Z, z1: curve(upper, y) * Z, thick: 0.044, lean: 0.016 };
      }, c, { steps: 90, soft: 0.45 });
    },

    /* A dining chair: a round seat curled up at the sides and down at the front, a round back wrapping forward. */
    discchair(k) {
      const { el, w, h, cloth } = k, T = tools(k);
      const c = cloth('#ebe7df'), black = '#35302b', X = w / 0.5, Y = h / 0.58, Z = (el.tall > 0 ? el.tall : 0.78) / 0.78, mat = 'boucle';
      const P = (x, y, z) => [x * X, y * Y, z * Z];
      for (const sx of [-1, 1]) {
        T.tube([P(sx * 0.243, 0.25, 0.006), P(sx * 0.19, 0.21, 0.375), P(sx * 0.182, 0.185, 0.405), P(sx * 0.178, 0.12, 0.405), P(sx * 0.165, -0.185, 0.385)], 0.0095, black, { sides: 8, steps: 40 });
        T.tube([P(sx * 0.182, -0.283, 0.006), P(sx * 0.165, -0.215, 0.385), P(sx * 0.125, -0.175, 0.57)], 0.0095, black, { sides: 8, steps: 14 });
      }
      T.tube([P(-0.19, 0.212, 0.35), P(0.19, 0.212, 0.35)], 0.011, black, { sides: 8, steps: 2 });
      T.cushion(P(0, 0.075, 0.436), [0.24 * X, 0.212 * Y, 0.038], c, { boxy: 0.82, edge: 0.7, mat,
        shape: (x, y, z) => [x, y, z + 0.066 * (x / (0.24 * X)) ** 2 - 0.05 * Math.max(0, y / (0.212 * Y)) ** 3] });
      T.cushion(P(0, -0.172, 0.613), [0.21 * X, 0.033, 0.17 * Z], c, { boxy: 0.6, edge: 0.95, mat, seam: false, tilt: 0.3,
        shape: (x, y, z) => [x, y + 0.045 * (x / (0.21 * X)) ** 2, z] });
    },

    /* A velvet drum: straight pleated sides, a soft rounded shoulder, a flat top. */
    drumpouf(k) {
      const { el, hw, hd, cloth } = k, T = tools(k);
      const c = cloth('#63744a'), tall = el.tall > 0 ? el.tall : 0.5, r = Math.min(hw, hd), lip = tall - 0.06;
      const shoulder = range(7, (i) => { const a = (i / 6) * (Math.PI / 2); return [r - 0.062 + 0.062 * Math.cos(a), lip + 0.06 * Math.sin(a)]; });
      T.lathe([[r - 0.012, 0.002], [r, 0.018], ...shoulder, [r * 0.3, tall + 0.002]], c, { mat: 'crushed', sides: 96, flute: 0.006, ribs: 32 });
      for (let i = 0; i < 46; i++) { // the pleats
        const a = (i / 46) * TAU + 0.05 * Math.sin(i * 7), x = Math.cos(a) * r * 1.009, y = Math.sin(a) * r * 1.009, from = 0.02 + 0.05 * (i % 3);
        T.line([x, y, from], [x, y, lip - 0.02 * (i % 4)]);
      }
    },

    /* A low velvet sofa: thin square arms, a straight back rail, three boxed seats and back cushions, brass feet. */
    lowvelvet(k) {
      const { el, w, h, pad, cloth } = k, T = tools(k);
      const c = cloth('#3b5244'), X = w / 2.33, Y = h / 0.88, Z = (el.tall > 0 ? el.tall : 0.76) / 0.76, arm = 0.125;
      const hw = 1.165 * X, hd = 0.44 * Y, inner = hw - arm, each = (inner * 2) / 3, flat = { r: 0.022, roll: 0.018, mat: 'plain' };
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) T.tube([[sx * (hw - 0.008), sy * (hd - 0.012), 0.004], [sx * (hw - 0.02), sy * (hd - 0.022), 0.095], [sx * (hw - 0.06), sy * (hd - 0.05), 0.142]], (t) => 0.007 + 0.017 * t * t, '#9a7b48', { sides: 8, steps: 8, mat: 'metal' });
      pad(0, 0, inner * 2 + 0.01, hd * 2 - 0.012, 0.138 * Z, 0.265 * Z, c, flat);
      pad(0, -hd + 0.055, inner * 2 + 0.01, 0.11, 0.255 * Z, 0.6 * Z, c, flat);
      for (const sx of [-1, 1]) pad(sx * (hw - arm / 2), 0, arm, hd * 2, 0.138 * Z, 0.622 * Z, c, { r: 0.022, roll: 0.026, mat: 'plain' });
      for (let i = 0; i < 3; i++) {
        const x = -inner + each * (i + 0.5);
        T.cushion([x, 0.055 * Y, 0.318 * Z], [each / 2 - 0.002, hd - 0.058, 0.055 * Z], c, { boxy: 0.09, edge: 0.3, crease: 0.02, seed: i + 2 });
        T.cushion([x, -hd + 0.185, 0.56 * Z], [each / 2 - 0.003, 0.083, 0.192 * Z], c, { boxy: 0.1, edge: 0.24, tilt: 0.11, crease: 0.04, seed: i + 5 });
      }
    },

    /* A square one-piece toilet: a slim tank, a bowl flaring forward to a flat squared seat. */
    boxtoilet(k) {
      const { el, w, h, hw, hd, pad } = k, T = tools(k);
      const white = '#f6f5f2', tall = el.tall > 0 ? el.tall : 0.58, s = tall / 0.58, X = w / 0.28, Y = h / 0.54;
      const L = (z, x, y0, y1, r) => [z * s, x * X, y0 * Y, y1 * Y, r];
      T.stack([L(0.005, 0.082, -0.27, -0.15, 0.02), L(0.3, 0.078, -0.268, -0.16, 0.02), L(0.56, 0.085, -0.27, -0.142, 0.02), L(0.578, 0.085, -0.27, -0.142, 0.02), L(0.58, 0.072, -0.258, -0.152, 0.02)], white, { inkRows: [0, 3] });
      T.stack([L(0.005, 0.096, -0.11, 0.165, 0.025), L(0.13, 0.098, -0.11, 0.17, 0.025), L(0.235, 0.132, -0.125, 0.255, 0.025), L(0.3, 0.14, -0.13, 0.27, 0.022), L(0.325, 0.138, -0.13, 0.268, 0.022)], white, { inkRows: [0, 2] });
      T.stack([L(0.12, 0.05, -0.17, -0.1, 0.01), L(0.29, 0.06, -0.17, -0.11, 0.01)], white, {});
      T.stack([L(0.327, 0.139, -0.145, 0.27, 0.012), L(0.34, 0.14, -0.145, 0.27, 0.012)], '#e9e8e4', { inkRows: [0] });
      T.stack([L(0.343, 0.14, -0.14, 0.27, 0.014), L(0.362, 0.139, -0.14, 0.269, 0.014), L(0.368, 0.128, -0.13, 0.258, 0.016)], white, { inkRows: [0, 1] });
      pad(0, -0.206 * Y, 0.06, 0.035, tall, tall + 0.008, '#c2c5c3', { r: 0.015, roll: 0.004, mat: 'metal' });
      T.line([0, -0.224 * Y, tall + 0.009], [0, -0.188 * Y, tall + 0.009]);
      for (const x of [-0.06, 0.06]) pad(x * X, -0.128 * Y, 0.035, 0.022, 0.362 * s, 0.375 * s, '#c2c5c3', { r: 0.008, roll: 0.004, mat: 'metal' });
      return hw + hd;
    },

    /* A fiddle-leaf fig as a standard: a slender crooked trunk under a dense crown of broad, wavy leaves. */
    figtree(k) {
      const { el, hw, hd } = k, T = tools(k), r = Math.min(hw, hd), tall = el.tall > 0 ? el.tall : 2.2, trunk = '#4b3a2a';
      const spine = [[0, 0, 0], [0.012, 0.01, tall * 0.25], [-0.015, 0, tall * 0.5], [0.01, -0.008, tall * 0.72], [0, 0, tall * 0.9]];
      T.tube(spine, (t) => 0.024 - 0.015 * t, trunk, { sides: 8, steps: 20 });
      const outline = [[0, 0], [0.1, 0.13], [0.24, 0.24], [0.36, 0.2], [0.48, 0.3], [0.62, 0.45], [0.76, 0.5], [0.9, 0.38], [0.98, 0.2], [1, 0], [0.98, -0.2], [0.9, -0.38], [0.76, -0.5], [0.62, -0.45], [0.48, -0.3], [0.36, -0.2], [0.24, -0.24], [0.1, -0.13], [0, 0]];
      const rnd = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
      const N = 56;
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), a = i * 2.39996 + rnd(i) * 1.1, z0 = tall * clamp(0.5 + t * 0.38 + (rnd(i + 7) - 0.5) * 0.09, 0.47, 0.9), base = along(spine, z0 / (tall * 0.9));
        const out = r * (0.05 + 0.26 * Math.sin(Math.PI * clamp(t * 0.85 + 0.12, 0, 1)) * (0.45 + 0.75 * rnd(i + 3)));
        const long = r * (0.45 + 0.18 * rnd(i + 11)), wide = long * 0.86, rise = mix(-0.55, 0.9, t) + (rnd(i + 5) - 0.5) * 1.1, roll = (rnd(i + 9) - 0.5) * 0.9;
        const dir = [Math.cos(a), Math.sin(a)], start = [base[0] + dir[0] * out, base[1] + dir[1] * out, z0 + out * 0.3];
        T.tube([base, start], 0.004, '#55603a', { sides: 4, steps: 2, dome: false });
        T.leaf(outline, ['#3a4c23', '#465a29', '#31421f'][i % 3], (u, v) => {
          const flat = u * long * Math.cos(rise), up = u * long * Math.sin(rise) - u * u * long * 0.3;
          const wave = Math.sin(u * 11 + i) * 0.014 * Math.abs(v) + v * v * long * 0.35 + v * wide * Math.sin(roll);
          return [start[0] + dir[0] * flat - dir[1] * v * wide, start[1] + dir[1] * flat + dir[0] * v * wide, start[2] + up + wave];
        });
      }
    },

    /* A full monstera: many split leaves on long arching stalks out of a black pot. */
    bigmonstera(k) {
      const { el, hw, hd } = k, T = tools(k), r = Math.min(hw, hd), tall = el.tall > 0 ? el.tall : 1.56, pot = tall * 0.24, pr = r * 0.36;
      T.lathe([[pr * 0.86, 0], [pr * 0.95, 0.015], [pr, pot - 0.03], [pr * 1.02, pot], [pr * 0.9, pot], [pr * 0.88, pot - 0.025]], '#2a2a29', { inkRows: [1, 3, 4] });
      T.lathe([[pr * 0.89, pot - 0.03], [pr * 0.02, pot - 0.012]], '#4d3b2c', { mat: 'stone' });
      const half = [[0.0, 0.2], [0.04, 0.38], [0.14, 0.5], [0.27, 0.56], [0.39, 0.55], [0.32, 0.24], [0.33, 0.19], [0.39, 0.2], [0.53, 0.54], [0.66, 0.49], [0.54, 0.19], [0.56, 0.15], [0.62, 0.16], [0.79, 0.43], [0.89, 0.34], [0.74, 0.12], [0.77, 0.09], [0.83, 0.11], [0.97, 0.22]];
      const outline = [[0.13, 0], ...half, [1.04, 0], ...half.slice().reverse().map(([u, v]) => [u, -v]), [0.13, 0]];
      // [turn, how far out, how high, leaf size, tip of the leaf down]
      const leaves = [[0.2, 0.5, 0.86, 1, 0.5], [1.7, 0.62, 0.62, 1.15, 0.6], [2.9, 0.55, 0.8, 0.95, 0.5], [4.3, 0.45, 0.93, 0.85, 0.2], [5.5, 0.66, 0.55, 1.1, 0.7],
        [1.0, 0.35, 0.95, 0.8, 0.1], [3.6, 0.7, 0.5, 1.05, 0.7], [2.2, 0.3, 0.72, 0.9, 0.6], [0.9, 0.7, 0.42, 1, 0.8], [4.9, 0.55, 0.68, 0.95, 0.6], [1.5, 0.35, 0.47, 0.85, 0.7], [3.2, 0.2, 0.99, 0.7, -0.1], [6.0, 0.3, 0.76, 0.85, 0.4]];
      leaves.forEach(([a, far, high, size, droop], i) => {
        const dir = [Math.cos(a), Math.sin(a)], long = r * 0.76 * size, wide = long * 1.04;
        const tip = [dir[0] * far * r, dir[1] * far * r, tall * high * 0.94];
        const from = [dir[0] * pr * 0.35, dir[1] * pr * 0.35, pot - 0.02];
        T.tube([from, [from[0] + (tip[0] - from[0]) * 0.3, from[1] + (tip[1] - from[1]) * 0.3, from[2] + (tip[2] - from[2]) * 0.75], tip], (t) => 0.011 - 0.006 * t, '#3f5516', { sides: 6, steps: 10, dome: false });
        const tipped = droop * 0.75 - 0.1, cup = 0.12;
        T.leaf(outline, ['#48650f', '#547215', '#3f5a0e'][i % 3], (u, v) => {
          const q = u - 0.22, flat = q * long * Math.cos(tipped), drop = q * long * Math.sin(tipped) + q * q * long * 0.25;
          return [tip[0] + dir[0] * flat - dir[1] * v * wide, tip[1] + dir[1] * flat + dir[0] * v * wide, tip[2] - drop + Math.abs(v) * wide * cup];
        });
      });
      for (const [a, far] of [[0.8, 0.22], [2.6, 0.16], [4.4, 0.19]]) T.tube([[0, 0, pot], [Math.cos(a) * r * far, Math.sin(a) * r * far, tall * 0.34], [Math.cos(a + 0.7) * r * far * 0.6, Math.sin(a + 0.7) * r * far * 0.6, tall * 0.5]], 0.005, '#8a6a42', { sides: 5, steps: 10 });
    },

    /* Stiff, tapering blades curving out of a rounded grey pot. */
    blades(k) {
      const { el, hw, hd } = k, T = tools(k), r = Math.min(hw, hd), tall = el.tall > 0 ? el.tall : 0.5, pot = tall * 0.42, pr = r * 0.6;
      T.lathe([[pr * 0.72, 0], [pr * 0.86, pot * 0.12], [pr * 0.98, pot * 0.55], [pr, pot * 0.82], [pr * 0.95, pot], [pr * 0.85, pot], [pr * 0.82, pot - 0.012]], '#77737a', { mat: 'stone', inkRows: [1, 4, 5] });
      T.lathe([[pr * 0.83, pot - 0.016], [pr * 0.4, pot - 0.004], [pr * 0.02, pot]], '#5a4535', { mat: 'stone' });
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4, d = pr * 0.7 * Math.sqrt((i + 1) / 19), at = { cx: Math.cos(a) * d, cy: Math.sin(a) * d, sides: 7, mat: 'stone' };
        T.lathe([[0.009, pot - 0.008], [0.008, pot - 0.001], [0.001, pot + 0.002]], ['#6d5542', '#4a3829', '#7d6450'][i % 3], at);
      }
      // [turn, how far the tip reaches, how high it rises, width]
      const set = [[0.2, 1.4, 0.95, 1], [1.5, 0.55, 0.82, 0.9], [2.7, 1.25, 0.88, 1], [3.9, 0.7, 1, 1], [5.1, 1.15, 0.7, 0.9], [0.9, 0.2, 0.92, 0.85], [2.1, 0.85, 0.55, 0.8], [3.3, 0.3, 0.74, 0.8], [4.5, 1.0, 0.56, 0.8], [5.8, 0.55, 0.86, 0.9], [1.1, 0.8, 0.44, 0.7]];
      set.forEach(([a, far, high, fat], i) => {
        const dir = [Math.cos(a), Math.sin(a)], top = pot + (tall - pot) * high * 1.02, out = r * far;
        const spine = [[dir[0] * 0.012, dir[1] * 0.012, pot - 0.02], [dir[0] * out * 0.25, dir[1] * out * 0.25, mix(pot, top, 0.45)], [dir[0] * out * 0.62, dir[1] * out * 0.62, mix(pot, top, 0.8)], [dir[0] * out, dir[1] * out, top]];
        const rows = range(11, (j) => {
          const t = j / 10, p = along(spine, t), wd = 0.024 * fat * (1 - t ** 1.7) + 0.0008, up = 0.006 * (1 - t);
          const sx = -dir[1] * wd, sy = dir[0] * wd;
          return [[p[0] - sx, p[1] - sy, p[2] + up * 1.4], [p[0], p[1], p[2] - up], [p[0] + sx, p[1] + sy, p[2] + up * 1.4], [p[0], p[1], p[2] + up * 0.2]];
        });
        T.skin(rows, ['#24553c', '#2e6647', '#1d4731'][i % 3], { mat: 'leaves', inkCols: [0, 2] });
      });
    },
  };

  const Crafted = { DRAW, tools };
  if (typeof module !== 'undefined' && module.exports) module.exports = Crafted;
  else root.Crafted = Crafted;
})(this);
