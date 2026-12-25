/* Pieces drawn more faithfully for the 3D view: soft seating with rounded cushions, chairs, games tables,
   desks, a few living and kids' things, cars and house plants. Same axes as detail3d: x across the width,
   y across the depth, the front at +y, heights in metres.
   `detail(k)` returns true when it drew the item, false when something else should. */
(function (root) {
  'use strict';

  /* Upholstery colours offered in the panel; '' keeps the colour the piece is drawn in. */
  const UPHOLSTERY = [['', 'As drawn'], ['#e9e3d7', 'Cream'], ['#cdc0a9', 'Oatmeal'], ['#a7a39b', 'Grey'], ['#56585a', 'Charcoal'],
    ['#8f9b80', 'Sage green'], ['#4e6052', 'Deep green'], ['#46566e', 'Navy'], ['#b0694a', 'Rust'], ['#b0805a', 'Cognac leather'], ['#3a302b', 'Dark leather']];
  const LEATHER = ['#b0805a', '#3a302b'];

  const SOFAS = {
    lowsofa2: 'low', lowsofa3: 'low', lowchair: 'low', lowsectional: 'low',
    highsofa: 'high', highsofa2: 'high', tallchair: 'high',
  };
  const PLAIN_SOFA = ['sofa', 'l', 'usofa', 'curvedsofa', 'sofabed', 'recliner'];
  const SOFT = [...Object.keys(SOFAS), ...PLAIN_SOFA, 'lowottoman', 'ottoman', 'beanbag', 'chaise', 'swivel', 'wingchair', 'channelchair',
    'barrelchair', 'woodlounge', 'softking', 'ironbed', 'plumpking', 'kidbed', 'rollsofa', 'diningtall', 'diningcurve', 'lbanquette', 'nook', 'dine'];

  const Dining = typeof module !== 'undefined' && module.exports ? require('./dining.js') : root.Dining;
  const Crafted = typeof module !== 'undefined' && module.exports ? require('./crafted.js') : root.Crafted;
  const Hearths = typeof module !== 'undefined' && module.exports ? require('./hearths.js') : root.Hearths;
  const Kitchen = typeof module !== 'undefined' && module.exports ? require('./kitchen.js') : root.Kitchen;
  const Outdoors = typeof module !== 'undefined' && module.exports ? require('./outdoors.js') : root.Outdoors;

  const lighten = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;

  function detail(k) {
    const { el, w, h, box, round, at, base, b3, C } = k;
    const style = el.type === 'sofa' ? (el.style === 'l' ? 'l' : 'sofa') : k.style;
    const draw = DRAW[style];
    // an L-shaped counter or staircase is not an L-shaped sofa
    if (!draw || ((style === 'l' || style === 'sofa') && el.type !== 'sofa')) return false;
    const hw = w / 2, hd = h / 2;
    const chosen = /^#[0-9a-f]{6}$/i.test(el.upholstery) ? el.upholstery : /^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : '';
    const cloth = (usual) => chosen || usual;
    const matOf = (c) => (LEATHER.includes(c.toLowerCase()) ? 'leather' : 'weave');

    const world = (x, y, z) => { const p = at(x, y); return [p.x, base + z, p.y]; };
    const origin = at(0, 0);
    const normal = (nx, ny, nz) => {
      const p = at(nx, ny), x = p.x - origin.x, z = p.y - origin.y, l = Math.hypot(x, nz, z) || 1;
      return [x / l, nz / l, z / l];
    };

    /* A rounded rectangle about (0,0): points with their outward directions, five to a corner. */
    const plan = (pw, pd, r) => {
      const out = [], q = Math.max(0.002, Math.min(r, pw / 2 - 0.001, pd / 2 - 0.001));
      [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, n]) => {
        for (let i = 0; i <= 4; i++) {
          const a = (n + i / 4) * (Math.PI / 2), c = Math.cos(a), s = Math.sin(a);
          out.push([sx * (pw / 2 - q) + c * q, sy * (pd / 2 - q) + s * q, c, s]);
        }
      });
      return out;
    };
    const CORNERS = [2, 7, 12, 17]; // the middle of each rounded corner, where an upright line goes

    /* A soft block (cushion, arm, mattress) centred on cx, cy: rounded in plan and rolled over at the top.
       `lean` moves the top along y, `turn` spins it about its own centre. */
    const pad = (cx, cy, pw, pd, z0, z1, colour, { r = 0.06, roll = 0.04, lean = 0, turn = 0, mat, ink = true } = {}) => {
      if (pw < 0.01 || pd < 0.01 || z1 - z0 < 0.005) return;
      const soft = Math.min(roll, (z1 - z0) * 0.45, pw * 0.3, pd * 0.3), foot = soft * 0.5, cos = Math.cos(turn), sin = Math.sin(turn);
      const levels = [[z0, foot, -0.7], [z0 + foot, 0, -0.1], [z1 - soft, 0, 0.1], [z1 - soft * 0.32, soft * 0.27, 0.75], [z1, soft, 1]];
      const rings = levels.map(([z, inset, up]) => {
        const shift = lean * ((z - z0) / (z1 - z0)), flat = Math.sqrt(Math.max(0, 1 - up * up));
        return plan(pw - inset * 2, pd - inset * 2, r - inset * 0.5).map(([x, y, ox, oy]) => ({
          p: world(cx + x * cos - y * sin, cy + x * sin + y * cos + shift, z),
          n: normal((ox * cos - oy * sin) * flat, (ox * sin + oy * cos) * flat, up),
        }));
      });
      b3.loft(rings, colour, { mat: mat || matOf(colour), inked: ink ? (z0 > 0.012 ? [1, 3] : [3]) : [], ribs: ink ? CORNERS : [] });
    };

    /* A round rod from one local point [x,y,z] to another, `r0` thick at the start and `r1` at the end. */
    const rod = (a, b, r0, r1, colour, { mat, ink = true, sides = 10 } = {}) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
      if (l < 0.002) return;
      const u = d.map((v) => v / l);
      const side = Math.abs(u[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
      const unit = (v) => { const m = Math.hypot(...v) || 1; return v.map((x) => x / m); };
      const e = unit(cross(u, side)), f = cross(u, e);
      const ring = (c, r) => Array.from({ length: sides }, (_, i) => {
        const t = (i / sides) * Math.PI * 2, n = [0, 1, 2].map((j) => e[j] * Math.cos(t) + f[j] * Math.sin(t));
        return { p: world(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r), n: normal(n[0], n[1], n[2]) };
      });
      b3.loft([ring(a, r0), ring(b, r1)], colour, { mat, inked: ink ? [0, 1] : [], ribs: ink ? [0, Math.floor(sides / 2)] : [] });
    };

    /* A solid whose top is a different rectangle from its bottom: each is [x0, y0, x1, y1]. */
    const hull = (lo, z0, hi, z1, colour, { alpha = 1, mat } = {}) => {
      const ring = (q, z, up) => [[q[0], q[1], -1, -1], [q[2], q[1], 1, -1], [q[2], q[3], 1, 1], [q[0], q[3], -1, 1]]
        .map(([x, y, ox, oy]) => ({ p: world(x, y, z), n: normal(ox * 0.6, oy * 0.6, up) }));
      b3.loft([ring(lo, z0, 0.2), ring(hi, z1, 0.55)], colour, { alpha, mat, inked: [0, 1], ribs: [0, 1, 2, 3] });
    };

    const taper = (x, y, tall, c = C.darkwood, splay = 0.025) =>
      rod([x + Math.sign(x) * splay, y + Math.sign(y) * splay, 0], [x, y, tall], 0.014, 0.027, c);

    /* A stuffed cushion standing on its edge: plump in the middle, meeting in a seam all round, the corners a
       little drawn out. cx, cy is its middle, z0 its foot; `lean` carries the top along y. */
    const pillow = (cx, cy, z0, wide, tall, thick, colour, { lean = 0, turn = 0 } = {}) => {
      const cos = Math.cos(turn), sin = Math.sin(turn), N = 28;
      const rings = [[-1, 0.62], [-0.72, 0.87], [0, 1], [0.72, 0.87], [1, 0.62]].map(([t, k]) => Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), draw = 0.88 + 0.12 * Math.abs(Math.sin(2 * a)) ** 3; // corners drawn out, sides drawn in
        const x = Math.sign(c) * Math.abs(c) ** 0.4 * (wide / 2) * k * draw, up = Math.sign(d) * Math.abs(d) ** 0.4 * (tall / 2) * k * draw;
        const y = (t * thick) / 2 + lean * ((up + tall / 2) / tall), out = 1 - Math.abs(t) * 0.75;
        return { p: world(cx + x * cos - y * sin, cy + x * sin + y * cos, z0 + tall / 2 + up), n: normal(c * out * cos - t * sin, c * out * sin + t * cos, d * out) };
      }));
      b3.loft(rings, colour, { mat: 'plain', inked: [2] });
    };

    /* ---------- sofas ---------- */
    const KINDS = {
      //      arm width, arm top, frame underside, frame top, seat top, back top, back lean, corner, legs
      low: { arm: 0.23, armTop: 0.6, under: 0.05, frame: 0.23, seat: 0.42, back: 0.72, lean: -0.03, r: 0.075, roll: 0.06, leg: 'block', colour: '#e4ddce' },
      high: { arm: 0.15, armTop: 0.64, under: 0.17, frame: 0.3, seat: 0.46, back: 1.08, lean: -0.09, r: 0.07, roll: 0.05, leg: 'taper', colour: '#8f9b80' },
      usual: { arm: 0.17, armTop: 0.63, under: 0.13, frame: 0.27, seat: 0.45, back: 0.86, lean: -0.06, r: 0.055, roll: 0.045, leg: 'taper', colour: C.fabric },
    };

    /* A sofa in the box x0..x1, y0..y1 with its back at y0. `ends` says which arms it has, `long` pulls the
       last seat out as a chaise to y = long. */
    const sofa = (p, x0, y0, x1, y1, { seats, left = true, right = true, long = 0, backed = true } = {}) => {
      const c = cloth(p.colour), deep = y1 - y0, width = x1 - x0;
      const arm = Math.min(p.arm, width * 0.17), back = Math.min(0.2, deep * 0.24);
      const a = x0 + (left ? arm : 0), b = x1 - (right ? arm : 0);
      const n = seats || Math.max(1, Math.round((b - a) / (p === KINDS.low ? 0.95 : 0.7))), each = (b - a) / n;
      const legs = (lx, ly) => (p.leg === 'taper' ? taper(lx, ly, p.under) : box(lx - 0.03, ly - 0.03, 0.06, 0.06, 0, p.under, C.black));
      for (const lx of [x0 + 0.08, x1 - 0.08]) legs(lx, y0 + 0.08);
      for (const lx of [x0 + 0.08, ...(long ? [] : [x1 - 0.08])]) legs(lx, y1 - 0.08);
      if (long) for (const lx of [b - each + 0.08, x1 - 0.08]) legs(lx, long - 0.08);
      pad((x0 + x1) / 2, (y0 + y1) / 2, width, deep, p.under, p.frame, c, { r: p.r, roll: 0.02 });
      if (long) pad((b - each + x1) / 2, (y1 + long) / 2 - 0.01, x1 - b + each, long - y1 + 0.02, p.under, p.frame, c, { r: p.r, roll: 0.02 });
      if (backed) pad((x0 + x1) / 2, y0 + 0.07, width, 0.14, p.frame - 0.01, p.back - 0.2, c, { r: p.r * 0.7, roll: 0.035 });
      for (const [on, ax] of [[left, x0 + arm / 2], [right, x1 - arm / 2]]) if (on) pad(ax, (y0 + y1) / 2, arm, deep, p.frame - 0.01, p.armTop, c, { r: p.r, roll: p.roll });
      for (let i = 0; i < n; i++) {
        const cx = a + each * (i + 0.5), reach = long && i === n - 1 ? long : y1;
        pad(cx, (y0 + back + reach) / 2, each - 0.012, reach - y0 - back, p.frame, p.seat, lighten(c, 1.02), { r: p.r, roll: p.roll, mat: matOf(c) });
        if (!backed) continue;
        pad(cx, y0 + 0.09 + back * 0.55, each - 0.02, back, p.seat - 0.02, p.back, c, { r: p.r, roll: p.roll * 1.6, lean: p.lean });
      }
    };

    /* A sofa's side run, turned to face across the room: back at x = edge, from y0 to y1. `toward` is +1 when it
       faces +x. An arm closes the far end. */
    const side = (p, edge, toward, y0, y1, deep) => {
      const c = cloth(p.colour), arm = p.arm, cx = edge + (toward * deep) / 2, run = y1 - arm - y0;
      for (const ly of [y1 - 0.08]) for (const lx of [edge + toward * 0.08, edge + toward * (deep - 0.08)]) taper(lx, ly, p.under);
      pad(cx, (y0 + y1) / 2, deep, y1 - y0, p.under, p.frame, c, { r: p.r, roll: 0.02 });
      pad(edge + toward * 0.07, (y0 + y1) / 2, 0.14, y1 - y0, p.frame - 0.01, p.back - 0.2, c, { r: p.r * 0.7 });
      pad(cx, y1 - arm / 2, deep, arm, p.frame - 0.01, p.armTop, c, { r: p.r, roll: p.roll });
      const n = Math.max(1, Math.round(run / 0.7)), each = run / n;
      for (let i = 0; i < n; i++) {
        const cy = y0 + each * (i + 0.5);
        pad(edge + toward * (0.19 + (deep - 0.19) / 2), cy, deep - 0.19, each - 0.012, p.frame, p.seat, lighten(c, 1.02), { r: p.r, roll: p.roll, mat: matOf(c) });
        pad(edge + toward * 0.2, cy, 0.2, each - 0.02, p.seat - 0.02, p.back, c, { r: p.r, roll: p.roll * 1.6 });
      }
    };

    const throwCushion = (x, y, c, turn = 0) => pad(x, y, 0.4, 0.13, 0.44, 0.76, c, { r: 0.06, roll: 0.09, lean: -0.05, turn });

    /* ---------- chairs ---------- */
    const fourLegs = (dx, dy, tall, c, splay) => { for (const sx of [-1, 1]) for (const sy of [-1, 1]) taper(sx * dx, sy * dy, tall, c, splay); };
    /* A plain chair at cx, cy whose back is on the side `face` points away from. */
    const chair = (cx, cy, size, face = 0, c = C.wood) => {
      const cos = Math.cos(face), sin = Math.sin(face), s = size / 2;
      const to = (x, y, z) => [cx + x * cos - y * sin, cy + x * sin + y * cos, z];
      for (const x of [-s + 0.03, s - 0.03]) {
        rod(to(x, s - 0.03, 0), to(x, s - 0.03, 0.44), 0.016, 0.02, c);
        rod(to(x, -s + 0.03, 0), to(x, -s + 0.02, 0.86), 0.016, 0.018, c);
      }
      pad(cx, cy, size, size, 0.43, 0.48, cloth('#d8cebd'), { r: 0.05, roll: 0.02, turn: face });
      const rail = to(0, -s + 0.025, 0);
      pad(rail[0], rail[1], size - 0.02, 0.035, 0.68, 0.84, c, { r: 0.015, roll: 0.012, turn: face, mat: 'grain' });
    };
    /* A back bent round the rear of a seat: one rounded section swept along an arc from one side to the other. */
    const curve = (rx, ry, cy, z0, z1, thick, c, { from = Math.PI, to = Math.PI * 2, roll = 0.03 } = {}) => {
      const t2 = thick / 2, r = Math.min(roll, t2 * 0.95, (z1 - z0) * 0.45);
      // points of the section: how far out from the arc, how high, and which way the surface faces
      const section = [[-t2, z0, -1, -0.2], [t2, z0, 1, -0.2], [t2, z1 - r, 1, 0.1], [t2 - r * 0.3, z1 - r * 0.3, 0.7, 0.7],
        [t2 - r, z1, 0.15, 1], [-t2 + r, z1, -0.15, 1], [-t2 + r * 0.3, z1 - r * 0.3, -0.7, 0.7], [-t2, z1 - r, -1, 0.1]];
      const n = 28;
      const rings = Array.from({ length: n + 1 }, (_, i) => {
        const t = from + ((to - from) * i) / n, cos = Math.cos(t), sin = Math.sin(t);
        const l = Math.hypot(cos / rx, sin / ry), ox = cos / rx / l, oy = sin / ry / l; // outward from the ellipse
        return section.map(([out, z, no, up]) => ({ p: world(cos * rx + ox * out, cy + sin * ry + oy * out, z), n: normal(ox * no, oy * no, up) }));
      });
      b3.loft(rings, c, { mat: matOf(c), inked: [0, n], ribs: [1, 3, 6] });
    };

    draw({ k, el, w, h, hw, hd, box, round, C, cloth, matOf, pad, rod, hull, taper, sofa, side, throwCushion, fourLegs, chair, curve, KINDS, world, normal, b3, pillow });
    return true;
  }

  /* ---------- washers and dryers ---------- */

  /* The paint of a machine: white unless the plan gives it a colour, with trim that shows against it. */
  const enamel = (el) => {
    const body = /^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : '#f2f1ee';
    const dark = parseInt(body.slice(1, 3), 16) + parseInt(body.slice(3, 5), 16) + parseInt(body.slice(5), 16) < 420;
    return { body, chrome: dark ? '#a4a8ad' : '#c6c9ca', panel: dark ? '#2b2d31' : '#e3e3e0', black: '#22252a' };
  };
  /* A disc on the front of a machine, standing out from y0 to y1. */
  const disc = ({ rod }, x, z, r, y0, y1, colour) => rod([x, y0, z], [x, y1, z], r, r * 0.97, colour, { sides: 28, mat: 'plain' });
  /* The strip of controls: soap drawer, dial and lit display. `drawer` is left off a dryer. */
  function controls(k, p, x0, wide, y, z0, z1, drawer) {
    const { box } = k, mid = (z0 + z1) / 2;
    box(x0 + 0.015, y, wide - 0.03, 0.006, z0, z1, p.panel);
    if (drawer) box(x0 + 0.04, y + 0.006, wide * 0.27, 0.006, z0 + 0.025, z1 - 0.025, p.body);
    disc(k, x0 + wide * 0.53, mid, 0.038, y + 0.006, y + 0.032, p.chrome);
    box(x0 + wide * 0.66, y + 0.006, wide * 0.27, 0.004, mid - 0.028, mid + 0.028, p.black);
  }
  /* A front-loading washer or dryer from z0 to z1, its round door on the front face. */
  function frontload(k, p, cx, wide, z0, z1, { dryer = false, panel = true } = {}) {
    const { box, hd, h, b3, world } = k, front = hd - 0.04, x0 = cx - wide / 2, top = panel ? z1 - 0.165 : z1;
    box(x0, -hd, wide, h - 0.04, z0, z1, p.body);
    if (panel) controls(k, p, x0, wide, front, z1 - 0.15, z1 - 0.02, !dryer);
    const z = z0 + (top - z0) * 0.54, r = Math.min(wide * 0.39, (top - z0) * 0.44);
    disc(k, cx, z, r, front, front + 0.022, p.chrome);
    disc(k, cx, z, r * 0.8, front + 0.022, front + 0.031, p.black);
    disc(k, cx, z, r * 0.62, front + 0.031, front + 0.036, dryer ? '#3d4046' : '#47596a');
    if (!dryer) disc(k, cx, z, r * 0.15, front + 0.036, front + 0.04, p.chrome);
    b3.line3(world(x0 + 0.02, front + 0.001, z0 + 0.075), world(x0 + wide - 0.02, front + 0.001, z0 + 0.075));
  }
  /* The square hinged door of a top-load style dryer. */
  function hatch({ box }, p, wide, y, z0, z1) {
    box(-wide * 0.36, y, wide * 0.72, 0.014, z0, z1, p.body);
    box(-wide * 0.31, y + 0.014, 0.03, 0.012, (z0 + z1) / 2 - 0.05, (z0 + z1) / 2 + 0.05, p.chrome);
  }
  /* The raised console along the back of a top-loading machine. */
  function console_(k, p, z) {
    const { box, hw, hd, w } = k, y = -hd + 0.12;
    box(-hw, -hd, w, 0.12, z, z + 0.17, p.body);
    box(-hw + 0.03, y, w - 0.06, 0.006, z + 0.03, z + 0.14, p.panel);
    for (const x of [-w * 0.3, -w * 0.16, w * 0.14]) disc(k, x, z + 0.085, x > 0 ? 0.04 : 0.026, y + 0.006, y + 0.03, p.chrome);
    box(w * 0.26, y + 0.006, w * 0.16, 0.004, z + 0.06, z + 0.11, p.black);
  }
  /* A lid with a dark window, lying on top of a washer. */
  function lid({ box, hw, hd, w }, p, z) {
    box(-hw + 0.035, -hd + 0.15, w - 0.07, hd * 2 - 0.19, z, z + 0.022, p.body);
    box(-hw + 0.11, -hd + 0.23, w - 0.22, hd * 2 - 0.37, z + 0.022, z + 0.027, '#59646d');
    box(-0.08, hd - 0.085, 0.16, 0.022, z + 0.022, z + 0.03, p.chrome);
  }

  const DRAW = {
    ...Crafted.DRAW,
    ...Hearths.DRAW,
    ...Kitchen.DRAW,
    ...Outdoors.DRAW,
    washer(k) { frontload(k, enamel(k.el), 0, k.w, 0.015, k.el.tall > 0 ? k.el.tall : 0.98); },
    dryer(k) { frontload(k, enamel(k.el), 0, k.w, 0.015, k.el.tall > 0 ? k.el.tall : 0.98, { dryer: true }); },
    washertop(k) {
      const { el, w, h, hw, hd, box } = k, p = enamel(el), top = (el.tall > 0 ? el.tall : 1.1) - 0.17;
      box(-hw, -hd, w, h - 0.01, 0.03, top, p.body);
      box(-hw + 0.03, -hd + 0.03, w - 0.06, h - 0.07, 0, 0.03, p.black);
      console_(k, p, top);
      lid(k, p, top);
    },
    dryertop(k) {
      const { el, w, h, hw, hd, box } = k, p = enamel(el), top = (el.tall > 0 ? el.tall : 1.1) - 0.17;
      box(-hw, -hd, w, h - 0.02, 0.02, top, p.body);
      hatch(k, p, w, hd - 0.02, top * 0.28, top * 0.83);
      console_(k, p, top);
    },
    /* Two front loaders, the dryer on top. */
    washstack(k) {
      const p = enamel(k.el), tall = k.el.tall > 0 ? k.el.tall : 1.93, half = tall / 2;
      frontload(k, p, 0, k.w, 0.015, half - 0.006);
      frontload(k, p, 0, k.w, half + 0.006, tall, { dryer: true });
    },
    /* A one-piece wash tower: both doors, one black set of controls between them. */
    washtower(k) {
      const { el, w, hw, hd, box } = k, p = enamel(el), tall = el.tall > 0 ? el.tall : 1.9, mid = tall / 2;
      frontload(k, p, 0, w, 0.015, mid - 0.085, { panel: false });
      box(-hw, -hd, w, hd * 2 - 0.04, mid - 0.085, mid + 0.085, p.body);
      controls(k, { ...p, panel: p.black, black: '#4f6170' }, -hw, w, hd - 0.04, mid - 0.065, mid + 0.065, false);
      frontload(k, p, 0, w, mid + 0.085, tall, { dryer: true, panel: false });
    },
    /* The unitized laundry centre: a top-load washer with a dryer held above it. */
    washcentre(k) {
      const { el, w, h, hw, hd, box } = k, p = enamel(el), tall = el.tall > 0 ? el.tall : 1.92, rim = tall * 0.47, up = tall * 0.65;
      box(-hw, -hd, w, h - 0.01, 0.02, rim, p.body);
      lid(k, p, rim);
      box(-hw, -hd, w, 0.12, rim, up - 0.11, p.body);
      box(-hw, -hd, w, h - 0.09, up - 0.11, up, p.panel);
      for (const x of [-w * 0.3, -w * 0.14, w * 0.04, w * 0.32]) disc(k, x, up - 0.055, 0.028, hd - 0.09, hd - 0.066, p.chrome);
      box(-hw, -hd, w, h - 0.09, up, tall, p.body);
      hatch(k, p, w, hd - 0.09, up + 0.07, tall - 0.08);
    },
    /* Washer and dryer side by side. */
    washpair(k) {
      const p = enamel(k.el), each = k.w / 2 - 0.008, tall = k.el.tall > 0 ? k.el.tall : 0.98;
      for (const s of [-1, 1]) frontload(k, p, s * (each / 2 + 0.008), each, 0.015, tall, { dryer: s > 0 });
    },
    /* The same pair raised on drawer pedestals. */
    washpedestal(k) {
      const { el, hd, h, box } = k, p = enamel(el), each = k.w / 2 - 0.008, tall = el.tall > 0 ? el.tall : 1.34, base = 0.36;
      for (const s of [-1, 1]) {
        const cx = s * (each / 2 + 0.008);
        box(cx - each / 2, -hd, each, h - 0.04, 0.015, base, p.body);
        box(cx - each / 2 + 0.025, hd - 0.04, each - 0.05, 0.012, 0.055, base - 0.035, p.body);
        box(cx - each * 0.24, hd - 0.028, each * 0.48, 0.016, base - 0.11, base - 0.08, p.chrome);
        frontload(k, p, cx, each, base + 0.006, tall, { dryer: s > 0 });
      }
    },

    /* An upholstered bed with a tall panelled headboard, made up with a duvet, a folded-back top and pillows. */
    softking({ el, w, h, pad, pillow, taper, cloth }) {
      const hw = w / 2, hd = h / 2, frame = cloth('#ded6ca'), linen = '#e9e5dc', oat = '#e2dcd0', taupe = '#b9a991';
      const top = el.tall > 0 ? el.tall : 1.26, head = -hd + 0.13;
      for (const x of [-hw + 0.1, hw - 0.1]) for (const y of [-hd + 0.1, hd - 0.1]) taper(x, y, 0.07);
      // headboard: a padded surround with two long panels
      pad(0, -hd + 0.05, w, 0.1, 0.07, top, frame, { r: 0.04, roll: 0.035, mat: 'plain' });
      pad(0, -hd + 0.115, w - 0.14, 0.06, 0.5, 0.86, frame, { r: 0.03, roll: 0.04, mat: 'plain' });
      pad(0, -hd + 0.115, w - 0.14, 0.06, 0.875, top - 0.07, frame, { r: 0.03, roll: 0.04, mat: 'plain' });
      // the frame round the mattress
      pad(0, (head + hd) / 2, w, hd - head, 0.07, 0.36, frame, { r: 0.05, roll: 0.035, mat: 'plain' });
      pad(0, (head + hd) / 2 - 0.01, w - 0.13, hd - head - 0.09, 0.34, 0.52, linen, { r: 0.09, roll: 0.05, mat: 'plain' });
      // duvet, hanging a little over the sides, and its top turned back
      const from = -hd + 0.76;
      pad(0, (from + hd - 0.04) / 2, w - 0.07, hd - 0.04 - from, 0.4, 0.6, linen, { r: 0.13, roll: 0.09, mat: 'plain' });
      pad(0, from + 0.1, w - 0.04, 0.34, 0.43, 0.645, oat, { r: 0.09, roll: 0.07, mat: 'plain' });
      // two pillows standing against the headboard, two smaller ones in front
      const each = (w - 0.2) / 2;
      for (const side of [-1, 1]) {
        pillow(side * each * 0.5, -hd + 0.28, 0.5, each, 0.45, 0.2, oat, { lean: -0.09 });
        pillow(side * each * 0.47, -hd + 0.47, 0.5, each * 0.84, 0.33, 0.17, taupe, { lean: -0.09 });
      }
    },
    /* A three-seat sofa with flared arms, loose back and seat cushions and four throw cushions. */
    rollsofa({ el, w, h, pad: soft, pillow, hull, taper, cloth }) {
      const pad = (...args) => soft(...args.slice(0, 7), { mat: 'plain', ...args[7] }), tone = lighten;
      const hw = w / 2, hd = h / 2, c = cloth('#e8e3da'), tan = '#ad916b', oat = '#ded6c8';
      const arm = Math.min(0.2, w * 0.09), tall = el.tall > 0 ? el.tall : 0.88, k = tall / 0.88;
      const a = -hw + arm, b = hw - arm, each = (b - a) / 3, back = Math.min(0.2, h * 0.27);
      for (const x of [-hw + 0.1, hw - 0.1]) for (const y of [-hd + 0.08, hd - 0.08]) taper(x, y, 0.08 * k);
      pad(0, 0, w - 0.06, h - 0.03, 0.08 * k, 0.3 * k, c, { r: 0.05, roll: 0.03 });
      pad(0, -hd + 0.07, w - 0.14, 0.14, 0.29 * k, 0.66 * k, c, { r: 0.05, roll: 0.04 });
      for (const s of [-1, 1]) { // each arm widens a little as it rises, and runs higher at the back
        const inner = s * (hw - arm), foot = s * (hw - 0.04), lip = s * hw;
        hull([Math.min(inner, foot), -hd, Math.max(inner, foot), hd - 0.02], 0.29 * k, [Math.min(inner, lip), -hd, Math.max(inner, lip), hd - 0.05], 0.6 * k, c, { mat: 'plain' });
        pad(s * (hw - arm * 0.5), -0.005, arm, h - 0.05, 0.585 * k, 0.655 * k, c, { r: arm * 0.45, roll: 0.045 });
      }
      for (let i = 0; i < 3; i++) {
        const x = a + each * (i + 0.5);
        pad(x, back / 2, each - 0.008, h - back, 0.3 * k, 0.47 * k, tone(c, 1.02), { r: 0.06, roll: 0.055 });
        pad(x, -hd + 0.07 + back * 0.55, each - 0.012, back, 0.45 * k, tall, c, { r: 0.09, roll: 0.09, lean: -0.06 });
      }
      const front = -hd + back + 0.12;
      for (const s of [-1, 1]) {
        pillow(s * (hw - arm - 0.13), front + 0.02, 0.47 * k, 0.4, 0.36 * k, 0.14, oat, { lean: -0.09, turn: -s * 0.4 });
        pillow(s * each * 0.62, front - 0.01, 0.47 * k, 0.37, 0.34 * k, 0.13, tan, { lean: -0.09, turn: -s * 0.08 });
      }
    },
    dine: (k) => Dining.draw3d(k),

    /* ---------- soft seating ---------- */
    sofa: ({ sofa, KINDS, hw, hd, w }) => sofa(KINDS.usual, -hw, -hd, hw, hd, w < 1.2 ? { seats: 1 } : {}),
    l: ({ sofa, KINDS, hw, hd, w, h }) => {
      const d = Math.min(0.92, h * 0.6, w * 0.45), run = w - KINDS.usual.arm;
      sofa(KINDS.usual, -hw, -hd, hw, -hd + d, { long: hd, seats: Math.max(2, Math.round(run / Math.max(0.7, d - 0.1))) });
    },
    usofa: ({ sofa, side, pad, cloth, KINDS, hw, hd, w, h }) => {
      const d = Math.min(0.9, w * 0.28, h * 0.5), p = KINDS.usual;
      sofa(p, -hw + d, -hd, hw - d, -hd + d, { left: false, right: false }); // the back run, between the two sides
      side(p, -hw, 1, -hd, hd, d);
      side(p, hw, -1, -hd, hd, d);
      for (const x of [-hw + d / 2 + 0.06, hw - d / 2 - 0.06]) pad(x, -hd + 0.19, d - 0.2, 0.2, p.seat - 0.02, p.back, cloth(p.colour), { r: p.r, roll: p.roll * 1.6 });
    },
    curvedsofa: ({ pad, curve, taper, cloth, KINDS, hw, hd, w, h }) => {
      // a crescent: its back bows toward -y, its ends reach the front
      const p = KINDS.usual, c = cloth('#e4ddce'), deep = Math.min(0.85, h * 0.72);
      const rx = hw - deep / 2, ry = Math.max(0.1, h - deep), cy = hd - deep / 2;
      const n = 7, step = Math.PI / n;
      for (let i = 0; i <= n; i += 1) {
        const t = Math.PI + i * step;
        taper(Math.cos(t) * rx, cy + Math.sin(t) * ry, p.under);
      }
      for (let i = 0; i < n; i++) {
        const t = Math.PI + (i + 0.5) * step, dx = -Math.sin(t) * rx, dy = Math.cos(t) * ry, turn = Math.atan2(dy, dx);
        const long = Math.hypot(dx, dy) * step, x = Math.cos(t) * rx, y = cy + Math.sin(t) * ry;
        pad(x, y, long + 0.1, deep, p.under, p.frame, c, { r: 0.05, roll: 0.02, turn, ink: i === 0 || i === n - 1 });
        pad(x, y + 0.02, long + 0.06, deep - 0.06, p.frame, p.seat, c, { r: 0.07, roll: 0.05, turn });
      }
      curve(rx + deep * 0.36, ry + deep * 0.36, cy, p.frame, 0.8, 0.19, c, { roll: 0.09 });
    },
    sofabed: ({ sofa, pad, cloth, KINDS, hw, hd, w }) => {
      const p = { ...KINDS.usual, colour: '#a7a39b', seat: 0.43 };
      sofa(p, -hw, -hd, hw, hd, { seats: 2 });
      pad(0, hd - 0.008, w - 2 * p.arm - 0.04, 0.035, 0.17, 0.25, cloth('#8e8a83'), { r: 0.012, roll: 0.01 }); // the pull-out front
    },
    recliner: ({ sofa, pad, cloth, rod, C, KINDS, hw, hd, w, h }) => {
      const p = { ...KINDS.usual, colour: '#b0805a', arm: 0.19, back: 1.04, lean: -0.13, armTop: 0.62, under: 0.08, roll: 0.07, r: 0.09 };
      sofa(p, -hw, -hd, hw, hd - h * 0.24, { seats: 1 });
      const c = cloth(p.colour);
      pad(0, hd - h * 0.11, w - 2 * p.arm - 0.02, h * 0.2, 0.25, 0.4, c, { r: 0.07, roll: 0.06 }); // the raised footrest
      for (const x of [-hw * 0.3, hw * 0.3]) rod([x, hd - h * 0.3, 0.22], [x, hd - h * 0.13, 0.27], 0.012, 0.012, C.black);
    },
    lowsofa2: ({ sofa, KINDS, hw, hd }) => sofa(KINDS.low, -hw, -hd, hw, hd, { seats: 2 }),
    lowsofa3: ({ sofa, KINDS, hw, hd }) => sofa(KINDS.low, -hw, -hd, hw, hd, { seats: 3 }),
    lowchair: ({ sofa, KINDS, hw, hd }) => sofa(KINDS.low, -hw, -hd, hw, hd, { seats: 1 }),
    lowsectional: ({ sofa, KINDS, hw, hd, h }) => sofa(KINDS.low, -hw, -hd, hw, -hd + Math.min(1.05, h * 0.62), { seats: 3, long: hd }),
    lowottoman: ({ pad, box, cloth, C, KINDS, hw, hd, w, h }) => {
      for (const x of [-hw + 0.08, hw - 0.14]) for (const y of [-hd + 0.08, hd - 0.14]) box(x, y, 0.06, 0.06, 0, 0.05, C.black);
      pad(0, 0, w, h, 0.05, 0.23, cloth(KINDS.low.colour), { r: 0.075, roll: 0.02 });
      pad(0, 0, w - 0.01, h - 0.01, 0.23, 0.42, cloth(KINDS.low.colour), { r: 0.09, roll: 0.07 });
    },
    highsofa: ({ sofa, throwCushion, KINDS, C, hw, hd }) => {
      sofa(KINDS.high, -hw, -hd, hw, hd, { seats: 3 });
      throwCushion(-hw + 0.38, -hd + 0.42, C.pillow, 0.15);
      throwCushion(hw - 0.38, -hd + 0.42, '#b88a62', -0.15);
    },
    highsofa2: ({ sofa, KINDS, hw, hd }) => sofa(KINDS.high, -hw, -hd, hw, hd, { seats: 2 }),
    tallchair: ({ sofa, pad, cloth, KINDS, hw, hd, w }) => {
      const p = { ...KINDS.high, colour: '#cdc0a9', back: 1.12 };
      sofa(p, -hw, -hd, hw, hd, { seats: 1 });
      pad(0, -hd + 0.17, (w - 2 * p.arm) * 0.82, 0.1, 0.9, 1.08, cloth(p.colour), { r: 0.045, roll: 0.06, lean: -0.02 }); // the head cushion
    },
    wingchair: ({ sofa, pad, cloth, KINDS, hw, hd, w }) => {
      const p = { ...KINDS.high, colour: '#4e6052', arm: 0.13, armTop: 0.62, back: 1.14, lean: -0.1, under: 0.2 };
      sofa(p, -hw, -hd, hw, hd, { seats: 1 });
      for (const x of [-hw + 0.065, hw - 0.065]) pad(x, -hd + 0.2, 0.11, 0.3, 0.6, 1.08, cloth(p.colour), { r: 0.05, roll: 0.09, lean: -0.08 });
    },
    channelchair: ({ pad, curve, taper, cloth, hw, hd, w }) => {
      const c = cloth('#b0694a');
      for (const x of [-hw * 0.62, hw * 0.62]) for (const y of [-hd * 0.55, hd * 0.6]) taper(x, y, 0.24);
      pad(0, 0.02, w * 0.86, hd * 1.72, 0.22, 0.34, c, { r: 0.16, roll: 0.03 });
      pad(0, 0.06, w * 0.74, hd * 1.45, 0.34, 0.47, c, { r: 0.18, roll: 0.06 });
      const n = 7, rx = hw * 0.8, ry = hd * 0.72;
      for (let i = 0; i < n; i++) { // upright stitched channels round a tall back
        const t = Math.PI * (1.02 + (0.96 * (i + 0.5)) / n), dx = -Math.sin(t) * rx, dy = Math.cos(t) * ry;
        const tall = 0.86 + 0.24 * Math.sin((Math.PI * (i + 0.5)) / n);
        pad(Math.cos(t) * rx, Math.sin(t) * ry, (Math.hypot(dx, dy) * Math.PI * 0.96) / n + 0.012, 0.12, 0.32, tall, c, { r: 0.055, roll: 0.07, turn: Math.atan2(dy, dx) });
      }
    },
    barrelchair: ({ pad, curve, rod, taper, cloth, C, hw, hd, w, h }) => {
      const c = cloth('#e9e3d7'), r = Math.min(hw, hd);
      for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + (i * Math.PI) / 2; taper(Math.cos(t) * r * 0.62, Math.sin(t) * r * 0.62, 0.22); }
      pad(0, 0, r * 1.8, r * 1.8, 0.2, 0.34, c, { r: r * 0.89, roll: 0.03 });
      pad(0, 0.03, r * 1.5, r * 1.5, 0.34, 0.47, c, { r: r * 0.74, roll: 0.07 });
      curve(r * 0.82, r * 0.82, 0, 0.32, 0.72, 0.13, c, { from: Math.PI * 0.85, to: Math.PI * 2.15, roll: 0.06 });
    },
    swivel: ({ pad, curve, round, cloth, C, hw, hd }) => {
      const c = cloth('#cdc0a9'), r = Math.min(hw, hd);
      round(0, 0, r * 0.62, r * 0.62, 0, 0.03, C.black);
      round(0, 0, 0.045, 0.045, 0.03, 0.2, C.metal);
      pad(0, 0, r * 1.86, r * 1.86, 0.18, 0.34, c, { r: r * 0.92, roll: 0.05 });
      pad(0, 0.04, r * 1.45, r * 1.45, 0.34, 0.46, c, { r: r * 0.72, roll: 0.06 });
      curve(r * 0.8, r * 0.8, 0, 0.32, 0.8, 0.17, c, { from: Math.PI * 0.9, to: Math.PI * 2.1, roll: 0.08 });
    },
    woodlounge: ({ pad, rod, cloth, C, hw, hd, w, h }) => {
      const c = cloth('#e9e3d7'), x = hw - 0.035;
      for (const s of [-x, x]) {
        rod([s, hd - 0.07, 0], [s, hd - 0.09, 0.56], 0.02, 0.022, C.wood);
        rod([s, -hd + 0.06, 0], [s, -hd + 0.14, 0.56], 0.02, 0.022, C.wood);
        rod([s, -hd + 0.1, 0.56], [s, hd - 0.05, 0.57], 0.028, 0.028, C.wood); // the arm
        rod([s, -hd + 0.11, 0.27], [s, hd - 0.085, 0.27], 0.02, 0.02, C.wood);
        rod([s, -hd + 0.2, 0.3], [s, -hd + 0.03, 0.82], 0.022, 0.018, C.wood); // the back post
      }
      rod([-x, hd - 0.1, 0.27], [x, hd - 0.1, 0.27], 0.02, 0.02, C.wood);
      for (const z of [0.55, 0.79]) rod([-x, -hd + (z > 0.6 ? 0.04 : 0.12), z], [x, -hd + (z > 0.6 ? 0.04 : 0.12), z], 0.018, 0.018, C.wood);
      pad(0, 0.05, w - 0.13, h - 0.22, 0.28, 0.42, c, { r: 0.07, roll: 0.05 });
      pad(0, -hd + 0.21, w - 0.15, 0.14, 0.4, 0.83, c, { r: 0.06, roll: 0.08, lean: -0.11 });
    },
    diningtall: ({ pad, fourLegs, cloth, C, hw, hd, w, h }) => {
      const c = cloth('#cdc0a9');
      fourLegs(hw - 0.06, hd - 0.07, 0.43, C.darkwood, 0.015);
      pad(0, 0.02, w - 0.03, h - 0.05, 0.42, 0.5, c, { r: 0.07, roll: 0.035 });
      pad(0, -hd + 0.075, w - 0.07, 0.075, 0.47, 1.04, c, { r: 0.035, roll: 0.06, lean: -0.055 });
    },
    diningcurve: ({ pad, curve, fourLegs, cloth, C, hw, hd, w, h }) => {
      const c = cloth('#8f9b80'), r = Math.min(hw, hd);
      fourLegs(hw - 0.08, hd - 0.09, 0.44, C.black, 0.03);
      pad(0, 0.02, w - 0.05, h - 0.06, 0.42, 0.5, c, { r: 0.16, roll: 0.04 });
      for (const x of [-r * 0.78, r * 0.78]) pad(x, -r * 0.08, 0.035, 0.035, 0.46, 0.66, C.black, { r: 0.015, ink: false, mat: 'plain' });
      curve(r * 0.83, r * 0.83, 0, 0.62, 0.82, 0.07, c, { from: Math.PI * 0.98, to: Math.PI * 2.02, roll: 0.035 });
    },
    chaise: ({ pad, taper, cloth, C, hw, hd, w, h }) => {
      const c = cloth('#e4ddce');
      for (const x of [-hw + 0.09, hw - 0.09]) for (const y of [-hd + 0.1, hd - 0.1]) taper(x, y, 0.19);
      pad(0, 0, w, h, 0.18, 0.31, c, { r: 0.13, roll: 0.025 });
      pad(0, 0.04, w - 0.04, h - 0.12, 0.31, 0.43, c, { r: 0.12, roll: 0.05 });
      pad(0, -hd + 0.2, w - 0.06, 0.24, 0.4, 0.86, c, { r: 0.1, roll: 0.1, lean: -0.14 }); // the raised back
      pad(-hw + 0.06, -hd + h * 0.26, 0.12, h * 0.42, 0.34, 0.6, c, { r: 0.055, roll: 0.05 }); // one low side
    },
    ottoman: ({ pad, taper, cloth, hw, hd, w, h }) => {
      const c = cloth('#d8cebd');
      for (const x of [-hw + 0.09, hw - 0.09]) for (const y of [-hd + 0.09, hd - 0.09]) taper(x, y, 0.15);
      pad(0, 0, w, h, 0.14, 0.42, c, { r: 0.1, roll: 0.07 });
    },
    beanbag: ({ pad, cloth, hw, hd, w, h }) => {
      const c = cloth('#8f9b80'), r = Math.min(hw, hd);
      pad(0, 0, r * 2, r * 2, 0, 0.36, c, { r: r * 0.98, roll: 0.17 });
      pad(0, -r * 0.34, r * 1.5, r * 0.95, 0.24, 0.66, c, { r: r * 0.45, roll: 0.22, lean: -0.08 });
    },

    /* ---------- built-in seating ---------- */
    lbanquette: (k) => bench(k, Math.min(0.6, Math.min(k.w, k.h) * 0.4)),
    nook: (k) => {
      const { pad, round, chair, C, hw, hd, w, h } = k, deep = Math.min(0.55, Math.min(w, h) * 0.3);
      bench(k, deep);
      const tw = w - deep - 0.55, td = h - deep - 0.55, tx = -hw + deep + 0.08 + tw / 2, ty = -hd + deep + 0.08 + td / 2;
      round(tx, ty, 0.06, 0.06, 0.03, 0.72, C.darkwood);
      round(tx, ty, Math.min(0.3, tw / 3), Math.min(0.3, td / 3), 0, 0.03, C.darkwood);
      pad(tx, ty, tw, td, 0.72, 0.76, C.wood, { r: 0.08, roll: 0.01, mat: 'grain' });
      for (const t of [0.3, 0.72]) chair(-hw + deep + (w - deep) * t, hd - 0.22, 0.4, Math.PI);
      chair(hw - 0.22, -hd + deep + (h - deep) * 0.4, 0.4, Math.PI / 2);
    },

    /* ---------- games ---------- */
    pool: (k) => {
      const { box, round, rod, hw, hd, w, h, C } = k;
      for (const x of [-hw + 0.16, hw - 0.16]) for (const y of [-hd + 0.16, hd - 0.16]) rod([x, y, 0], [x, y, 0.62], 0.055, 0.09, C.darkwood);
      box(-hw + 0.02, -hd + 0.02, w - 0.04, h - 0.04, 0.6, 0.76, C.darkwood);
      box(-hw + 0.12, -hd + 0.12, w - 0.24, h - 0.24, 0.76, 0.775, '#3f7358', { mat: 'weave' });
      for (const [x, y, bw, bd] of [[-hw, -hd, w, 0.12], [-hw, hd - 0.12, w, 0.12], [-hw, -hd + 0.12, 0.12, h - 0.24], [hw - 0.12, -hd + 0.12, 0.12, h - 0.24]]) box(x, y, bw, bd, 0.76, 0.81, C.wood);
      for (const x of [-hw + 0.13, 0, hw - 0.13]) for (const y of [-hd + 0.13, hd - 0.13]) round(x, y, 0.05, 0.05, 0.776, 0.778, C.black);
      const balls = ['#c9a227', '#2f4f8f', '#a8322d', '#5b3a78', '#d06a2c', '#1d1b1a'];
      balls.forEach((c, i) => round(w * 0.18 + (i % 3) * 0.06 + (i > 2 ? 0.03 : 0), -0.05 + Math.floor(i / 3) * 0.06, 0.028, 0.028, 0.776, 0.82, c));
      round(-w * 0.22, 0, 0.028, 0.028, 0.776, 0.82, C.white);
      rod([-hw * 0.8, hd * 0.5, 0.83], [w * 0.02, hd * 0.12, 0.8], 0.014, 0.006, C.wood);
    },
    pingpong: ({ box, hw, hd, w, h, C }) => {
      for (const x of [-hw + 0.25, hw - 0.31]) for (const y of [-hd + 0.15, hd - 0.21]) box(x, y, 0.06, 0.06, 0, 0.73, C.black);
      box(-hw, -hd, w, h, 0.73, 0.758, '#2f5d77');
      for (const [x, y, bw, bd] of [[-hw, -hd, w, 0.02], [-hw, hd - 0.02, w, 0.02], [-hw, -hd, 0.02, h], [hw - 0.02, -hd, 0.02, h], [-hw, -0.006, w, 0.012]]) box(x, y, bw, bd, 0.758, 0.76, C.white);
      box(-0.004, -hd - 0.1, 0.008, h + 0.2, 0.76, 0.9, C.white, { alpha: 0.55 });
      box(-0.008, -hd - 0.1, 0.016, h + 0.2, 0.9, 0.915, C.white);
      for (const y of [-hd - 0.1, hd + 0.07]) box(-0.012, y, 0.024, 0.03, 0.72, 0.915, C.black);
    },
    airhockey: ({ box, round, hw, hd, w, h, C }) => {
      for (const x of [-hw + 0.12, hw - 0.28]) for (const y of [-hd + 0.1, hd - 0.26]) box(x, y, 0.16, 0.16, 0, 0.6, C.black);
      box(-hw, -hd, w, h, 0.6, 0.78, '#46566e');
      box(-hw + 0.08, -hd + 0.08, w - 0.16, h - 0.16, 0.78, 0.785, C.white);
      for (const [x, y, bw, bd] of [[-hw, -hd, w, 0.08], [-hw, hd - 0.08, w, 0.08]]) box(x, y, bw, bd, 0.78, 0.83, '#46566e');
      for (const x of [-hw, hw - 0.08]) for (const y of [-hd + 0.08, h * 0.18]) box(x, y, 0.08, hd - 0.08 - h * 0.18, 0.78, 0.83, '#46566e');
      box(-0.006, -hd + 0.08, 0.012, h - 0.16, 0.785, 0.787, '#a8322d');
      for (const [x, c] of [[-hw + 0.3, '#a8322d'], [hw - 0.3, '#2f4f8f']]) { round(x, 0.04, 0.055, 0.055, 0.787, 0.81, c); round(x, 0.04, 0.022, 0.022, 0.81, 0.85, c); }
      round(w * 0.08, -h * 0.1, 0.032, 0.032, 0.787, 0.797, C.black);
    },
    foosball: ({ box, round, rod, hw, hd, w, h, C }) => {
      for (const x of [-hw, hw - 0.09]) for (const y of [-hd, hd - 0.09]) box(x, y, 0.09, 0.09, 0, 0.66, C.darkwood);
      box(-hw, -hd, w, h, 0.66, 0.72, C.darkwood);
      box(-hw + 0.05, -hd + 0.05, w - 0.1, h - 0.1, 0.72, 0.73, '#3f7358', { mat: 'weave' });
      for (const [x, y, bw, bd] of [[-hw, -hd, w, 0.05], [-hw, hd - 0.05, w, 0.05], [-hw, -hd + 0.05, 0.05, h - 0.1], [hw - 0.05, -hd + 0.05, 0.05, h - 0.1]]) box(x, y, bw, bd, 0.72, 0.89, C.wood);
      for (let i = 0; i < 6; i++) {
        const x = -hw + (w * (i + 0.75)) / 6.5, red = i % 2;
        rod([x, -hd - 0.09, 0.85], [x, hd + 0.09, 0.85], 0.008, 0.008, C.metal);
        rod([x, red ? hd + 0.09 : -hd - 0.09, 0.85], [x, red ? hd + 0.18 : -hd - 0.18, 0.85], 0.018, 0.018, C.black);
        for (const y of [-h * 0.22, h * 0.02, h * 0.26]) { box(x - 0.018, y - 0.025, 0.036, 0.05, 0.76, 0.855, red ? '#a8322d' : '#2f4f8f'); round(x, y, 0.02, 0.02, 0.865, 0.895, red ? '#a8322d' : '#2f4f8f'); }
      }
    },
    poker: ({ round, chair, hw, hd, w, h, C }) => {
      const s = Math.min(w, h) * 0.2;
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; chair(Math.cos(a) * (hw - s / 2), Math.sin(a) * (hd - s / 2), s + 0.08, a + Math.PI / 2, C.darkwood); }
      round(0, 0, 0.09, 0.09, 0.04, 0.72, C.darkwood);
      round(0, 0, w * 0.16, h * 0.16, 0, 0.04, C.darkwood);
      round(0, 0, w * 0.34, h * 0.34, 0.72, 0.76, C.darkwood);
      round(0, 0, w * 0.29, h * 0.29, 0.76, 0.765, '#3f7358', { mat: 'weave' });
      for (const [x, y, c] of [[-0.1, 0.02, '#a8322d'], [0, -0.05, '#2f4f8f'], [0.09, 0.04, '#1d1b1a']]) round(x, y, 0.025, 0.025, 0.765, 0.805, c);
    },
    dartboard: ({ rod, el, w, C }) => {
      const z = el.lift > 0 ? 0 : 1.73, r = w / 2;
      const disc = (rr, out, c) => rod([0, -0.04, z], [0, out, z], rr, rr, c, { sides: 24 });
      disc(r, 0, C.black);
      disc(r * 0.78, 0.004, '#e8dfc8');
      disc(r * 0.68, 0.008, '#2e2c2a');
      disc(r * 0.46, 0.012, '#e8dfc8');
      disc(r * 0.38, 0.016, '#2e2c2a');
      disc(r * 0.1, 0.02, '#3f7358');
      disc(r * 0.045, 0.024, '#a8322d');
    },

    /* ---------- tables and desks ---------- */
    nesting: ({ round, box, rod, hw, hd, w, h, C }) => {
      const table = (cx, cy, r, z, top) => {
        for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 + 0.4; rod([cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82, 0], [cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, z - 0.025], 0.012, 0.02, C.darkwood); }
        round(cx, cy, r, r, z - 0.025, z, top);
      };
      const big = Math.min(hw * 0.68, hd * 0.85);
      table(-hw + big, -hd + big, big, 0.52, C.wood);
      table(hw - big * 0.72, hd - big * 0.72, big * 0.72, 0.42, C.marble);
    },
    desk: (k) => {
      const { box, chair, hw, hd, w, h, C } = k, deep = h * 0.55, top = 0.75, edge = -hd + deep;
      box(-hw, -hd, w, deep, top - 0.035, top, C.wood);
      for (const x of [-hw + 0.02, hw - 0.06]) for (const y of [-hd + 0.02, edge - 0.06]) box(x, y, 0.04, 0.04, 0, top - 0.035, C.black);
      box(hw - 0.46, -hd + 0.03, 0.4, deep - 0.08, top - 0.17, top - 0.035, C.wood); // a drawer under the top
      box(hw - 0.33, edge - 0.052, 0.14, 0.012, top - 0.11, top - 0.095, C.brass);
      computer(k, -w * 0.06, -hd + 0.13, top, Math.min(0.6, w * 0.46), deep);
      chair(0, -hd + h * 0.79, Math.min(h * 0.42, 0.52), Math.PI, C.darkwood);
    },
    ldesk: (k) => {
      const { box, chair, hw, hd, w, h, C } = k, d = Math.min(0.65, w * 0.45, h * 0.45), top = 0.75;
      box(-hw, -hd, w, d, top - 0.035, top, C.wood);
      box(hw - d, -hd + d, d, h - d, top - 0.035, top, C.wood);
      for (const [x, y] of [[-hw + 0.02, -hd + 0.02], [-hw + 0.02, -hd + d - 0.06], [hw - 0.06, -hd + 0.02]]) box(x, y, 0.04, 0.04, 0, top - 0.035, C.black);
      box(hw - d + 0.02, hd - 0.48, d - 0.04, 0.46, 0.04, top - 0.035, C.wood); // drawers at the end of the return
      for (const z of [0.1, 0.32, 0.54]) box(hw - d, hd - 0.44, 0.022, 0.38, z, z + 0.14, C.wood);
      computer(k, -hw + (w - d) * 0.55, -hd + 0.13, top, Math.min(0.55, (w - d) * 0.5), d);
      chair(hw - d - 0.3, -hd + d + 0.32, Math.min(0.52, d * 0.8), Math.PI * 0.75, C.darkwood);
    },
    drafting: ({ box, rod, round, b3, world, hw, hd, w, h, C }) => {
      const near = hd - h * 0.32, far = -hd + 0.04;
      for (const x of [-hw + 0.08, hw - 0.08]) {
        rod([x, far + 0.1, 0], [x, far + 0.16, 1.02], 0.022, 0.022, C.black);
        rod([x, near - 0.06, 0], [x, near - 0.08, 0.76], 0.022, 0.022, C.black);
        rod([x, far + 0.11, 0.24], [x, near - 0.065, 0.24], 0.014, 0.014, C.black);
      }
      b3.beam({ ...pt(world, 0, far), lo: 1.04, hi: 1.075 }, { ...pt(world, 0, near), lo: 0.76, hi: 0.795 }, w, C.wood);
      b3.beam({ ...pt(world, -w * 0.05, far + h * 0.08), lo: 1.03, hi: 1.035 }, { ...pt(world, -w * 0.05, near - h * 0.14), lo: 0.838, hi: 0.843 }, w * 0.55, C.white);
      box(-hw, near - 0.03, w, 0.045, 0.74, 0.775, C.wood); // the ledge
      round(0, hd - h * 0.13, h * 0.13, h * 0.13, 0.55, 0.6, C.black);
      round(0, hd - h * 0.13, 0.025, 0.025, 0, 0.55, C.metal);
      round(0, hd - h * 0.13, h * 0.11, h * 0.11, 0, 0.025, C.black);
    },

    /* ---------- bedroom, kids and hearth ---------- */
    nightstand: ({ box, rod, taper, hw, hd, w, h, C }) => {
      for (const x of [-hw + 0.05, hw - 0.05]) for (const y of [-hd + 0.05, hd - 0.05]) taper(x, y, 0.16);
      box(-hw, -hd, w, h - 0.02, 0.16, 0.58, C.wood);
      box(-hw - 0.01, -hd, w + 0.02, h + 0.005, 0.58, 0.605, C.wood);
      for (const [z0, z1] of [[0.19, 0.36], [0.38, 0.555]]) {
        box(-hw + 0.02, hd - 0.02, w - 0.04, 0.018, z0, z1, C.wood);
        box(-0.06, hd - 0.002, 0.12, 0.016, (z0 + z1) / 2 - 0.008, (z0 + z1) / 2 + 0.008, C.brass);
      }
    },
    changing: ({ box, pad, rod, hw, hd, w, h, C }) => {
      for (const x of [-hw, hw - 0.04]) for (const y of [-hd, hd - 0.04]) box(x, y, 0.04, 0.04, 0, 0.98, C.white);
      for (const z of [0.16, 0.5, 0.82]) box(-hw + 0.04, -hd + 0.02, w - 0.08, h - 0.04, z, z + 0.025, C.wood);
      for (const y of [-hd, hd - 0.025]) box(-hw + 0.04, y, w - 0.08, 0.025, 0.94, 0.975, C.white);
      for (const x of [-hw, hw - 0.025]) box(x, -hd + 0.04, 0.025, h - 0.08, 0.94, 0.975, C.white);
      pad(0, 0, w - 0.14, h - 0.12, 0.845, 0.9, C.pillow, { r: 0.08, roll: 0.03 });
      for (const [x, c] of [[-w * 0.28, C.fabric], [0, C.white], [w * 0.26, '#8f9b80']]) pad(x, 0, w * 0.2, h * 0.6, 0.525, 0.66, c, { r: 0.04, roll: 0.035 }); // folded linen
      for (const x of [-w * 0.24, w * 0.22]) box(x - 0.16, -hd + 0.08, 0.32, h - 0.16, 0.185, 0.36, C.pot); // baskets
    },
    kidstable: ({ box, round, pad, chair, hw, hd, w, h, C, rod }) => {
      for (const x of [-w * 0.19, w * 0.19]) for (const y of [-h * 0.19, h * 0.19]) rod([x, y, 0], [x, y, 0.47], 0.02, 0.024, C.wood);
      pad(0, 0, w * 0.48, h * 0.48, 0.47, 0.51, C.wood, { r: 0.08, roll: 0.012, mat: 'grain' });
      const s = Math.min(w, h) * 0.24;
      for (const [x, y, a, c] of [[0, -hd + s / 2, 0, '#8f9b80'], [hw - s / 2, 0, Math.PI / 2, '#b0694a'], [0, hd - s / 2, Math.PI, '#46566e'], [-hw + s / 2, 0, -Math.PI / 2, '#c9a227']]) {
        const cos = Math.cos(a), sin = Math.sin(a), to = (px, py, z) => [x + px * cos - py * sin, y + px * sin + py * cos, z], q = s / 2 - 0.025;
        for (const px of [-q, q]) { rod(to(px, q, 0), to(px, q, 0.28), 0.014, 0.016, C.wood); rod(to(px, -q, 0), to(px, -q, 0.56), 0.014, 0.016, C.wood); }
        pad(x, y, s, s, 0.27, 0.31, C.wood, { r: 0.05, roll: 0.012, turn: a, mat: 'grain' });
        const back = to(0, -q, 0);
        pad(back[0], back[1], s - 0.02, 0.03, 0.43, 0.56, c, { r: 0.012, roll: 0.012, turn: a, mat: 'plain' });
      }
    },
    cornerfire: ({ k, box, hw, hd, w, h, C, world, b3, rod }) => {
      // the chimney breast fills the corner behind; its face is set across it
      const prism = (pts, z0, z1, c, o) => b3.prism(pts.map(([x, y]) => k.at(x, y)), k.base + z0, k.base + z1, c, o);
      const face = [[-hw, -hd], [hw, -hd], [hw, -hd + h * 0.3], [-hw + w * 0.3, hd], [-hw, hd]];
      prism(face, 0, 1.12, C.wall);
      prism([[-hw, -hd], [hw + 0.04, -hd], [hw + 0.04, -hd + h * 0.33], [-hw + w * 0.33, hd + 0.04], [-hw, hd + 0.04]], 1.12, 1.19, C.wood);
      // along the slanted face, from the right end to the left
      const from = [hw, -hd + h * 0.3], to = [-hw + w * 0.3, hd], out = [Math.SQRT1_2, Math.SQRT1_2];
      const on = (t, proud) => [from[0] + (to[0] - from[0]) * t + out[0] * proud, from[1] + (to[1] - from[1]) * t + out[1] * proud];
      const slab = (t0, t1, p0, p1, z0, z1, c, o) => prism([on(t0, p0), on(t1, p0), on(t1, p1), on(t0, p1)], z0, z1, c, o);
      slab(0.2, 0.8, 0, 0.012, 0.16, 0.74, C.black);
      slab(0.17, 0.83, 0.012, 0.03, 0.74, 0.79, C.black);
      for (const t of [0.17, 0.8]) slab(t, t + 0.03, 0.012, 0.03, 0.13, 0.79, C.black);
      slab(0.24, 0.76, 0.012, 0.016, 0.2, 0.7, '#3a2f28');
      for (const [a, z] of [[0.3, 0.22], [0.5, 0.22], [0.4, 0.29]]) slab(a, a + 0.22, 0.016, 0.05, z, z + 0.055, C.darkwood);
      for (const [a, tall, c] of [[0.38, 0.19, '#d9822b'], [0.47, 0.26, '#e8a33c'], [0.56, 0.15, '#d9822b']]) slab(a, a + 0.05, 0.03, 0.034, 0.33, 0.33 + tall, c);
      slab(0.08, 0.92, 0, 0.16, 0, 0.09, C.marble);
    },
    woodstove: ({ box, rod, round, hw, hd, w, h, C }) => {
      const iron = '#3b3937';
      box(-hw, -hd, w, h, 0, 0.02, C.grey);
      const bw = w * 0.82, bd = h * 0.68;
      for (const x of [-bw / 2 + 0.03, bw / 2 - 0.03]) for (const y of [-bd / 2 + 0.03, bd / 2 - 0.03]) rod([x * 1.08, y * 1.08, 0.02], [x, y, 0.2], 0.018, 0.028, iron);
      box(-bw / 2, -bd / 2, bw, bd, 0.2, 0.72, iron);
      box(-bw / 2 - 0.02, -bd / 2 - 0.02, bw + 0.04, bd + 0.04, 0.72, 0.755, iron);
      box(-bw * 0.36, bd / 2, bw * 0.72, 0.018, 0.29, 0.64, C.black);
      box(-bw * 0.27, bd / 2 + 0.018, bw * 0.54, 0.004, 0.35, 0.58, '#4a3428');
      for (const [x, tall] of [[-0.07, 0.1], [0, 0.16], [0.07, 0.08]]) box(x - 0.02, bd / 2 + 0.022, 0.04, 0.003, 0.36, 0.36 + tall, '#d9822b');
      rod([bw * 0.3, bd / 2 + 0.018, 0.47], [bw * 0.3, bd / 2 + 0.07, 0.47], 0.012, 0.012, C.metal);
      box(-bw * 0.42, bd / 2, bw * 0.84, 0.02, 0.21, 0.26, C.black);
      rod([0, -bd * 0.18, 0.755], [0, -bd * 0.18, 2.35], 0.075, 0.075, iron, { sides: 16 });
      rod([0, -bd * 0.18, 0.755], [0, -bd * 0.18, 0.8], 0.092, 0.092, iron, { sides: 16 });
    },
    grand: ({ k, box, rod, pad, hw, hd, w, h, C, b3, world }) => {
      const case_ = [[0, 0.88], [0, 0.1], [0.04, 0.04], [0.14, 0.005], [0.32, 0.005], [0.5, 0.04], [0.62, 0.13], [0.66, 0.28], [0.66, 0.4], [0.74, 0.52], [0.9, 0.6], [1, 0.66], [1, 0.88]];
      const at = (u, v) => k.at(-hw + w * u, -hd + h * v), black = '#26231f';
      b3.prism(case_.map(([u, v]) => at(u, v)), k.base + 0.66, k.base + 0.98, black);
      for (const [x, y] of [[-hw + 0.12, hd - h * 0.18], [hw - 0.12, hd - h * 0.18], [-hw + w * 0.22, -hd + h * 0.14]]) rod([x, y, 0.02], [x, y, 0.66], 0.035, 0.06, black);
      box(-hw, hd - h * 0.12, w, h * 0.075, 0.66, 0.74, black); // the key bed
      box(-hw + 0.07, hd - h * 0.11, w - 0.14, h * 0.065, 0.74, 0.755, C.white);
      const keys = 28, step = (w - 0.14) / keys;
      for (let i = 1; i < keys; i++) if (![3, 0].includes(i % 7)) box(-hw + 0.07 + i * step - step * 0.28, hd - h * 0.11, step * 0.56, h * 0.038, 0.755, 0.77, C.black);
      for (const x of [-hw, hw - 0.07]) box(x, hd - h * 0.12, 0.07, h * 0.075, 0.74, 0.82, black);
      box(-w * 0.3, hd - h * 0.155, w * 0.6, 0.02, 0.98, 1.16, black); // the music stand
      box(-0.03, hd - h * 0.2, 0.06, 0.03, 0.02, 0.66, black); // the pedals
      for (const x of [-0.07, 0, 0.07]) box(x - 0.012, hd - h * 0.19, 0.024, 0.07, 0.07, 0.09, C.brass);
      pad(0, hd + 0.16, w * 0.55, 0.3, 0.44, 0.52, C.black, { r: 0.04, roll: 0.025, mat: 'leather' });
      for (const x of [-w * 0.23, w * 0.23]) for (const y of [hd + 0.05, hd + 0.27]) rod([x, y, 0], [x, y, 0.44], 0.018, 0.025, black);
    },
    aquarium: ({ box, rod, round, hw, hd, w, h, C }) => {
      box(-hw, -hd, w, h, 0, 0.7, C.darkwood); // the stand
      for (const x of [-hw + 0.03, 0.015]) box(x, hd, hw - 0.045, 0.016, 0.06, 0.64, C.wood);
      for (const x of [-0.05, 0.03]) box(x, hd + 0.016, 0.02, 0.012, 0.36, 0.48, C.brass);
      box(-hw, -hd, w, h, 0.7, 0.73, C.black);
      box(-hw + 0.02, -hd + 0.02, w - 0.04, h - 0.04, 0.73, 0.78, '#cfc2a4'); // gravel
      for (const [x, tall] of [[-0.34, 0.26], [-0.28, 0.18], [0.3, 0.3], [0.37, 0.2], [0.08, 0.12]]) rod([w * x, -h * 0.1, 0.77], [w * x + 0.03, -h * 0.05, 0.77 + tall], 0.014, 0.004, '#5f8a57', { ink: false });
      pebble(round, -w * 0.12, 0, 0.09, 0.78, '#8c857a');
      for (const [x, z, c] of [[-0.18, 1.0, '#d9822b'], [0.14, 0.93, '#2f4f8f'], [0.02, 1.05, '#c9a227'], [0.26, 1.02, '#a8322d']]) {
        rod([w * x - 0.035, h * 0.08, z], [w * x + 0.02, h * 0.08, z], 0.004, 0.024, c);
        rod([w * x + 0.02, h * 0.08, z], [w * x + 0.045, h * 0.08, z], 0.024, 0.004, c);
      }
      box(-hw + 0.01, -hd + 0.01, w - 0.02, h - 0.02, 0.73, 1.16, C.water, { alpha: 0.28 });
      for (const x of [-hw, hw - 0.012]) for (const y of [-hd, hd - 0.012]) box(x, y, 0.012, 0.012, 0.73, 1.2, C.black);
      box(-hw, -hd, w, h, 1.19, 1.25, C.black); // the light hood
    },

    /* ---------- speaker, grill and slide ---------- */
    speaker: ({ box, rod, hw, hd, w, h, el }) => {
      const top = el.tall > 0 ? el.tall : 1.05, wood = '#7a5a43';
      for (const x of [-hw + 0.035, hw - 0.035]) for (const y of [-hd + 0.035, hd - 0.035]) rod([x, y, 0], [x, y, 0.05], 0.01, 0.018, '#b3945c');
      box(-hw, -hd, w, h - 0.02, 0.05, top, wood);
      box(-hw + 0.012, hd - 0.02, w - 0.024, 0.018, 0.065, top - 0.015, '#2e2c2a'); // the baffle
      const cone = (z, r) => {
        const ring = (rr, out, c) => rod([0, hd - 0.004, z], [0, hd + out, z], rr, rr, c, { sides: 22 });
        ring(r, 0.004, '#aeb0ad');
        ring(r * 0.84, 0.008, '#3a3836');
        ring(r * 0.52, 0.012, '#57534e');
        rod([0, hd + 0.012, z], [0, hd + 0.03, z], r * 0.3, r * 0.08, '#2e2c2a', { sides: 16 });
      };
      cone(0.27, w * 0.36);
      cone(0.27 + w * 0.82, w * 0.36);
      cone(top - 0.1, w * 0.13); // the tweeter
    },
    grill: ({ box, rod, pad, hw, hd, w, h }) => {
      const steel = '#aeb0ad', black = '#35332f', body = w * 0.68, x0 = -body / 2, x1 = body / 2, deep = h * 0.86, y0 = -deep / 2;
      for (const x of [x0 + 0.03, x1 - 0.07]) for (const y of [y0 + 0.02, deep / 2 - 0.06]) box(x, y, 0.04, 0.04, 0.09, 0.72, black);
      for (const x of [x0 + 0.05, x1 - 0.05]) rod([x - 0.03, y0 + 0.04, 0.075], [x + 0.03, y0 + 0.04, 0.075], 0.075, 0.075, '#2e2c2a', { sides: 16 });
      box(x0 + 0.04, y0 + 0.02, body - 0.08, deep - 0.06, 0.16, 0.19, black); // the lower shelf
      box(x0 + 0.05, deep / 2 - 0.05, body - 0.1, 0.02, 0.21, 0.6, black); // cupboard doors
      box(-0.004, deep / 2 - 0.032, 0.008, 0.012, 0.21, 0.6, steel);
      for (const x of [-0.05, 0.03]) box(x, deep / 2 - 0.03, 0.02, 0.025, 0.38, 0.52, steel);
      box(x0, y0, body, deep, 0.72, 0.9, black); // the firebox
      box(x0, deep / 2 - 0.005, body, 0.03, 0.77, 0.88, steel); // the control panel
      for (let i = 0; i < 4; i++) { const x = x0 + (body * (i + 0.5)) / 4; rod([x, deep / 2 + 0.025, 0.825], [x, deep / 2 + 0.055, 0.825], 0.026, 0.022, '#2e2c2a', { sides: 14 }); }
      pad(0, -0.02, body - 0.02, deep - 0.06, 0.9, 1.14, black, { r: 0.05, roll: 0.11, mat: 'gloss' }); // the hood
      rod([x0 + 0.08, deep / 2 - 0.02, 0.98], [x1 - 0.08, deep / 2 - 0.02, 0.98], 0.016, 0.016, steel);
      for (const x of [x0 + 0.1, x1 - 0.1]) rod([x, deep / 2 - 0.06, 0.98], [x, deep / 2 - 0.02, 0.98], 0.01, 0.01, steel);
      const shelf = (w - body) / 2;
      for (const x of [-hw, x1]) {
        box(x + 0.005, y0 + 0.02, shelf - 0.01, deep - 0.04, 0.865, 0.9, steel);
        rod([x + 0.02, deep / 2 + 0.005, 0.84], [x + shelf - 0.02, deep / 2 + 0.005, 0.84], 0.01, 0.01, black);
      }
    },
    slide: ({ box, rod, pad, b3, world, hw, hd, w, h, C }) => {
      const deck = 1.2, chute = '#c9a227', far = -hd + h * 0.34, edge = w * 0.36;
      // a little platform on four posts, with guard rails on its sides
      for (const x of [-edge, edge - 0.06]) for (const y of [-hd + 0.02, far - 0.06]) box(x, y, 0.06, 0.06, 0, deck + 0.62, C.wood);
      box(-edge, -hd + 0.02, edge * 2, far + hd - 0.02, deck - 0.06, deck, C.deck);
      for (const x of [-edge, edge - 0.03]) for (const z of [deck + 0.3, deck + 0.56]) box(x + 0.005, -hd + 0.06, 0.02, far + hd - 0.1, z, z + 0.05, C.wood);
      // the ladder up the back
      for (let i = 1; i < 5; i++) box(-edge + 0.06, -hd - 0.015, edge * 2 - 0.12, 0.07, (deck * i) / 5 - 0.02, (deck * i) / 5 + 0.015, C.wood);
      // the chute: a curving run with a raised lip each side, levelling out at the foot
      const path = [[far, deck], [far + h * 0.14, deck * 0.8], [far + h * 0.3, deck * 0.5], [far + h * 0.44, deck * 0.28], [far + h * 0.54, deck * 0.21], [hd, deck * 0.19]];
      for (let i = 0; i + 1 < path.length; i++) {
        const [y0, z0] = path[i], [y1, z1] = path[i + 1];
        const run = (x, wide, up, tall, c) => b3.beam({ ...pt(world, x, y0), lo: z0 + up, hi: z0 + up + tall }, { ...pt(world, x, y1), lo: z1 + up, hi: z1 + up + tall }, wide, c);
        run(0, edge * 1.5, -0.03, 0.03, chute);
        for (const x of [-edge * 0.75, edge * 0.75]) run(x, 0.045, -0.03, 0.15, chute);
      }
      rod([-edge * 0.75, far, deck + 0.12], [-edge * 0.75, far, deck + 0.56], 0.015, 0.015, '#aeb0ad');
      rod([edge * 0.75, far, deck + 0.12], [edge * 0.75, far, deck + 0.56], 0.015, 0.015, '#aeb0ad');
      for (const x of [-edge * 0.6, edge * 0.6]) rod([x, far + h * 0.42, 0], [x, far + h * 0.42, deck * 0.27], 0.022, 0.022, '#aeb0ad');
    },

    /* ---------- cars ---------- */
    car: (k) => auto(k, false),
    pickup: (k) => auto(k, true),

    /* ---------- house plants ---------- */
    monstera: (k) => {
      const { hw, hd, C } = k, r = Math.min(hw, hd);
      pot(k, r * 0.46, 0.34, C.pot);
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4, far = r * (0.34 + ((i * 7) % 5) * 0.11), z = 0.55 + ((i * 3) % 7) * 0.09;
        leaf(k, a, far, z, r * 0.62, r * 0.5, i % 3 ? '#4f7a4a' : '#628c55', true);
      }
    },
    fig: (k) => {
      const { hw, hd, rod, C } = k, r = Math.min(hw, hd);
      pot(k, r * 0.45, 0.36, C.white);
      rod([0, 0, 0.3], [0.02, 0.01, 1.25], 0.028, 0.018, C.darkwood);
      for (const [a, z] of [[0.8, 0.95], [3.4, 1.1]]) rod([0.01, 0, z], [Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, z + 0.32], 0.014, 0.008, C.darkwood);
      for (let i = 0; i < 30; i++) {
        const a = i * 2.4, z = 0.95 + (i / 30) * 0.95, far = r * (0.55 - Math.abs(i / 30 - 0.4) * 0.42);
        leaf(k, a, far, z, r * 0.42, r * 0.32, i % 3 ? '#557a48' : '#6b8f56');
      }
    },
    flowering: (k) => {
      const { hw, hd, rod, round, C } = k, r = Math.min(hw, hd);
      pot(k, r * 0.55, 0.24, C.pot);
      for (let i = 0; i < 12; i++) { const a = i * 2.4; leaf(k, a, r * (0.35 + (i % 3) * 0.14), 0.3 + (i % 4) * 0.035, r * 0.55, r * 0.3, '#5f8a57'); }
      const blooms = ['#d96a86', '#e8899f', '#f3efe8'];
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + 0.7, far = r * 0.62 * Math.sqrt((i + 0.4) / 9), z = 0.45 + ((i * 5) % 7) * 0.022, x = Math.cos(a) * far, y = Math.sin(a) * far;
        rod([x * 0.4, y * 0.4, 0.24], [x, y, z], 0.005, 0.004, '#5f8a57', { ink: false });
        round(x, y, r * 0.13, r * 0.13, z, z + 0.025, blooms[i % 3]);
        round(x, y, r * 0.045, r * 0.045, z + 0.025, z + 0.035, '#c9a227');
      }
    },
    fern: (k) => {
      const { hw, hd, C } = k, r = Math.min(hw, hd);
      pot(k, r * 0.42, 0.28, C.white);
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4, reach = r * (0.65 + (i % 3) * 0.17), rise = 0.56 - (i % 4) * 0.075;
        frond(k, a, reach, rise, i % 3 ? '#5f8a57' : '#76a066');
      }
    },
  };

  const pt = (world, x, y) => { const p = world(x, y, 0); return { x: p[0], y: p[2] }; };

  function computer({ box }, x, y, top, wide, deep) {
    box(x - 0.09, y - 0.02, 0.18, 0.12, top, top + 0.012, '#aeb0ad');
    box(x - 0.02, y, 0.04, 0.03, top + 0.012, top + 0.13, '#aeb0ad');
    box(x - wide / 2, y + 0.03, wide, 0.025, top + 0.11, top + 0.11 + wide * 0.56, '#2e2c2a');
    box(x - wide / 2 + 0.012, y + 0.055, wide - 0.024, 0.003, top + 0.122, top + 0.098 + wide * 0.56, '#8fa3ad');
    if (deep > 0.4) { box(x - 0.2, y + deep - 0.33, 0.4, 0.13, top, top + 0.016, '#e9e6df'); box(x + 0.25, y + deep - 0.31, 0.065, 0.1, top, top + 0.025, '#e9e6df'); }
  }

  function bench({ pad, box, C, cloth, hw, hd, w, h }, deep) {
    const c = cloth('#8f9b80');
    box(-hw, -hd, w, deep, 0, 0.36, C.wood);
    box(-hw, -hd + deep, deep, h - deep, 0, 0.36, C.wood);
    box(-hw, -hd, w, 0.07, 0.36, 1.0, C.wood);
    box(-hw, -hd + 0.07, 0.07, h - 0.07, 0.36, 1.0, C.wood);
    const n = Math.max(2, Math.round((w - deep) / 0.6)), each = (w - deep) / n, m = Math.max(1, Math.round((h - deep) / 0.6)), tall = (h - deep) / m;
    pad(-hw + deep / 2 + 0.035, -hd + deep / 2 + 0.035, deep - 0.07, deep - 0.07, 0.36, 0.47, c, { r: 0.05, roll: 0.04 });
    for (let i = 0; i < n; i++) {
      const x = -hw + deep + each * (i + 0.5);
      pad(x, -hd + deep / 2 + 0.035, each - 0.012, deep - 0.07, 0.36, 0.47, c, { r: 0.05, roll: 0.04 });
      pad(x, -hd + 0.14, each - 0.02, 0.13, 0.46, 0.9, c, { r: 0.05, roll: 0.06, lean: -0.02 });
    }
    for (let i = 0; i < m; i++) {
      const y = -hd + deep + tall * (i + 0.5);
      pad(-hw + deep / 2 + 0.035, y, deep - 0.07, tall - 0.012, 0.36, 0.47, c, { r: 0.05, roll: 0.04 });
      pad(-hw + 0.14, y, 0.13, tall - 0.02, 0.46, 0.9, c, { r: 0.05, roll: 0.06 });
    }
  }

  /* A car seen with its nose toward -y; `open` gives it a cab and a load bed. */
  function auto({ pad, rod, box, hull, cloth, hw, hd, w, h, C }, open) {
    const paint = cloth(open ? '#7d8a93' : '#9aa9b4'), sill = 0.3, belt = open ? 1.02 : 0.9, roof = open ? 1.8 : w > 1.95 ? 1.75 : 1.46;
    const r = Math.min(0.36, h * 0.085), axle = [-hd + h * 0.18, hd - h * (open ? 0.17 : 0.18)];
    pad(0, open ? -h * 0.17 : 0, w, open ? h * 0.66 : h, sill, belt, paint, { r: 0.22, roll: 0.12, mat: 'gloss' });
    if (open) {
      const from = hd - h * 0.34;
      box(-hw, from, w, h * 0.34, sill, 0.62, paint);
      for (const x of [-hw, hw - 0.07]) box(x, from, 0.07, h * 0.34, 0.62, belt, paint);
      box(-hw + 0.07, hd - 0.07, w - 0.14, 0.07, 0.62, belt, paint);
      box(-hw + 0.07, from, w - 0.14, h * 0.34 - 0.07, 0.62, 0.64, C.black);
    }
    const front = -hd + h * (open ? 0.25 : 0.3), back = open ? hd - h * 0.36 : hd - h * 0.1, in0 = 0.07, in1 = 0.2;
    const roofFront = front + h * 0.11, roofBack = back - h * (open ? 0.015 : w > 1.95 ? 0.03 : 0.11);
    hull([-hw + in0, front, hw - in0, back], belt, [-hw + in1, roofFront, hw - in1, roofBack], roof - 0.05, '#3a4853', { mat: 'plain' });
    pad(0, (roofFront + roofBack) / 2, w - in1 * 2 + 0.03, roofBack - roofFront + 0.04, roof - 0.06, roof, paint, { r: 0.14, roll: 0.035, mat: 'gloss' });
    const mid = (front + back) / 2 + h * 0.02;
    for (const x of [-hw + 0.1, hw - 0.1]) rod([x, mid, belt], [x * 0.84, mid, roof - 0.05], 0.032, 0.028, paint); // the pillar between the doors
    for (const y of axle) for (const s of [-1, 1]) {
      rod([s * (hw - 0.24), y, r], [s * (hw + 0.015), y, r], r, r, '#2e2c2a', { sides: 20 });
      rod([s * (hw + 0.015), y, r], [s * (hw + 0.025), y, r], r * 0.62, r * 0.6, '#c3c5c2', { sides: 20 });
      rod([s * (hw + 0.025), y, r], [s * (hw + 0.035), y, r], r * 0.18, r * 0.16, '#2e2c2a', { sides: 10 });
    }
    for (const x of [-hw + 0.24, hw - 0.46]) {
      box(x, -hd - 0.004, 0.22, 0.012, belt - 0.24, belt - 0.14, C.white); // headlights
      box(x, hd - 0.008, 0.22, 0.012, belt - 0.24, belt - 0.14, '#a8322d'); // tail lights
    }
    box(-w * 0.18, -hd - 0.004, w * 0.36, 0.012, sill + 0.14, sill + 0.3, C.black); // the grille
    for (const s of [-1, 1]) pad(s * (hw + 0.07), front + 0.12, 0.16, 0.09, belt + 0.02, belt + 0.14, paint, { r: 0.04, roll: 0.03, mat: 'gloss' }); // mirrors
  }

  function pot({ rod, round }, r, tall, colour) {
    rod([0, 0, 0], [0, 0, tall], r * 0.72, r, colour, { sides: 18 });
    round(0, 0, r * 0.9, r * 0.9, tall, tall + 0.008, '#5b4a3a');
  }
  /* A broad leaf on its stalk, `far` out from the middle at angle a. */
  function leaf({ rod, world, b3 }, a, far, z, long, wide, colour, split) {
    const cos = Math.cos(a), sin = Math.sin(a), x = cos * far, y = sin * far;
    rod([0, 0, Math.max(0.25, z - 0.3)], [x, y, z], 0.006, 0.004, '#5f7a4c', { ink: false, sides: 6 });
    const shape = split
      ? [[-0.1, 0], [0.05, 0.42], [0.3, 0.5], [0.34, 0.18], [0.44, 0.48], [0.62, 0.4], [0.62, 0.14], [0.76, 0.34], [1, 0], [0.76, -0.34], [0.62, -0.14], [0.62, -0.4], [0.44, -0.48], [0.34, -0.18], [0.3, -0.5], [0.05, -0.42]]
      : [[0, 0], [0.2, 0.36], [0.55, 0.5], [0.85, 0.3], [1, 0], [0.85, -0.3], [0.55, -0.5], [0.2, -0.36]];
    const n = [0, 1, 0];
    const points = shape.map(([u, v]) => ({ p: world(x + cos * u * long * 0.8 - sin * v * wide, y + sin * u * long * 0.8 + cos * v * wide, z - u * u * long * 0.3 + Math.abs(v) * wide * 0.18), n }));
    b3.leaf(points, colour);
  }
  function frond({ world, b3 }, a, reach, rise, colour) {
    const cos = Math.cos(a), sin = Math.sin(a), n = [0, 1, 0];
    const spine = (t) => [t * reach, 0.28 + Math.sin(t * 2.2) * rise * 0.75];
    const side = (t, s) => { const [d, z] = spine(t), half = Math.sin(t * Math.PI) * reach * 0.13 * (Math.round(t * 16) % 2 ? 1 : 0.55); return { p: world(cos * d - sin * s * half, sin * d + cos * s * half, z), n }; };
    const ts = Array.from({ length: 17 }, (_, i) => i / 16);
    b3.leaf([...ts.map((t) => side(t, 1)), ...ts.slice(1, -1).reverse().map((t) => side(t, -1))], colour);
  }
  function pebble(round, x, y, r, z, c) { round(x, y, r, r * 0.7, z, z + r * 0.5, c); round(x, y, r * 0.6, r * 0.42, z + r * 0.5, z + r * 0.75, c); }

  /* Heavy models replaced by our own drawing of the same piece, in 3D only. One whose pieces have been
     recoloured or removed by hand keeps its model, so that work is not lost. */
  const OWN = { 'furn-rm_std_king_bed': 'softking', 'scopia-beige_sofa': 'rollsofa', 'furn-rm_toilet_square': 'boxtoilet',
    'furn-rm_fiddle_leaf_fig_tree': 'figtree', 'furn-rm_monstera_black_pot': 'bigmonstera', 'furn-rm_snake_plant_pot': 'blades',
    'furn-rm_std_queen_bed': 'ironbed', 'scopia-iron_bed': 'ironbed', 'furn-rm_std_cal_king_bed': 'plumpking', 'furn-rm_std_twin_xl_bed': 'kidbed', 'furn-rm_std_single_bed': 'kidbed' };
  const own = (el) => (el && el.style === 'model' && !Object.keys(el.parts || {}).some((k) => /^g\d$/.test(k)) ? OWN[el.model] || null : null);

  const Redrawn = { detail, own, UPHOLSTERY, SOFT, styles: Object.keys(DRAW) };
  if (typeof module !== 'undefined' && module.exports) module.exports = Redrawn;
  else root.Redrawn = Redrawn;
})(this);
