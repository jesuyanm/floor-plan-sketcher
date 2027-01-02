/* Pieces drawn more faithfully for the 3D view: soft seating with rounded cushions, chairs, games tables,
   desks, a few living and kids' things, cars and house plants. Same axes as detail3d: x across the width,
   y across the depth, the front at +y, heights in metres.
   `detail(k)` returns true when it drew the item, false when something else should. */
(function (root) {
  'use strict';

  const Versions = typeof module !== 'undefined' && module.exports ? require('./versions.js') : root.Versions;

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
  const Rugs = typeof module !== 'undefined' && module.exports ? require('./rugs.js') : root.Rugs;
  const Household = typeof module !== 'undefined' && module.exports ? require('./household.js') : root.Household;
  const Interiors = typeof module !== 'undefined' && module.exports ? require('./interiors.js') : root.Interiors;
  const Laundry = typeof module !== 'undefined' && module.exports ? require('./laundry.js') : root.Laundry;
  const Model = () => (typeof module !== 'undefined' && module.exports ? require('./model.js') : root.Model);
  const Replica = typeof module !== 'undefined' && module.exports ? require('./replica.js') : root.Replica;
  const Nook = typeof module !== 'undefined' && module.exports ? require('./nook.js') : root.Nook;
  const Kids = typeof module !== 'undefined' && module.exports ? require('./kids.js') : root.Kids;
  const Mudroom = typeof module !== 'undefined' && module.exports ? require('./mudroom.js') : root.Mudroom;
  const Garden = typeof module !== 'undefined' && module.exports ? require('./garden.js') : root.Garden;
  const Lamps = typeof module !== 'undefined' && module.exports ? require('./lamps.js') : root.Lamps;
  const Curtains = typeof module !== 'undefined' && module.exports ? require('./curtains.js') : root.Curtains;
  const Plants = typeof module !== 'undefined' && module.exports ? require('./plants.js') : root.Plants;
  const Kitchen = typeof module !== 'undefined' && module.exports ? require('./kitchen.js') : root.Kitchen;
  const Outdoors = typeof module !== 'undefined' && module.exports ? require('./outdoors.js') : root.Outdoors;

  const lighten = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;

  function detail(k) {
    const { el, w, h, box, round, at, base, b3, C } = k;
    const style = el.type === 'sofa' ? (el.style === 'l' ? 'l' : 'sofa') : el.type === 'toilet' ? 'toilet'
      : el.type === 'sink' && /vessel$/.test(el.style || '') ? 'vesselbasin' : k.style;
    // a dining set drawn after a particular one has its own drawing
    const draw = style === 'chairs' ? (el.look && Replica.LOOKS[el.look] ? Replica.draw3d : null) : DRAW[style];
    // an L-shaped counter or staircase is not an L-shaped sofa
    if (!draw || ((style === 'l' || style === 'sofa') && el.type !== 'sofa') || (style === 'bed' && w > h)) return false;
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

    /* Stuffed shapes: a pillow stands on its edge with pinched corners; `lean` is how far its top sits back along y. */
    const T = Crafted.tools({ b3, world, normal });
    const pillow = (cx, cy, z0, wide, tall, thick, colour, { lean = 0, turn = 0, seed = 3 } = {}) => T.pillow(cx, cy, z0, wide, tall, thick, colour,
      { lean: Math.asin(Math.max(-0.95, Math.min(0.95, -lean / tall))), turn, seed, around: 24, rings: 10 });
    /* A plump cushion filling the box pw x pd x (z0..z1): domed faces, soft edges and a sewn seam round its middle. */
    const plump = (cx, cy, pw, pd, z0, z1, colour, { tilt = 0, turn = 0, seed = 1, puff = 0.12 } = {}) => {
      const a = pw / 2, b = pd / 2, c = (z1 - z0) / 2;
      T.cushion([cx, cy, z0 + c], [a, b, c], colour, {
        boxy: 0.2, edge: 0.5, tilt, turn, seed, crease: 0.035, around: 32, rings: 10, mat: matOf(colour),
        shape: (x, y, z) => { const u = Math.min(1, Math.abs(x / a)), v = Math.min(1, Math.abs(y / b)); return [x, y, z * (1 - puff + puff * 1.6 * (1 - u ** 4) * (1 - v ** 4))]; },
      });
    };

    /* ---------- sofas ---------- */
    const KINDS = {
      //      arm width, arm top, frame underside, frame top, seat top, back top, back lean, corner, legs
      low: { arm: 0.23, armTop: 0.6, under: 0.05, frame: 0.23, seat: 0.42, back: 0.72, lean: -0.03, r: 0.075, roll: 0.06, leg: 'block', colour: '#e4ddce' },
      high: { arm: 0.15, armTop: 0.64, under: 0.17, frame: 0.3, seat: 0.46, back: 1.08, lean: -0.09, r: 0.07, roll: 0.05, leg: 'taper', colour: '#8f9b80' },
      usual: { arm: 0.2, armTop: 0.62, under: 0.1, frame: 0.27, seat: 0.45, back: 0.82, lean: -0.07, r: 0.055, roll: 0.045, leg: 'taper', colour: C.fabric },
    };

    /* A sofa in the box x0..x1, y0..y1 with its back at y0. `ends` says which arms it has, `long` pulls the
       last seat out as a chaise to y = long. A low platform, wide padded arms, crowned seat cushions, plump
       back cushions standing above the frame, and a throw pillow in each corner. */
    const sofa = (p, x0, y0, x1, y1, { seats, left = true, right = true, long = 0, backed = true, pillows = true } = {}) => {
      const c = cloth(p.colour), deep = y1 - y0, width = x1 - x0;
      const arm = Math.min(p.arm, width * 0.17), back = Math.min(0.17, deep * 0.2);
      const a = x0 + (left ? arm : 0), b = x1 - (right ? arm : 0);
      const n = seats || Math.max(1, Math.round((b - a) / (p === KINDS.low ? 0.95 : 0.7))), each = (b - a) / n;
      const legs = (lx, ly) => (p.leg === 'taper' ? taper(lx, ly, p.under, C.wood) : box(lx - 0.03, ly - 0.03, 0.06, 0.06, 0, p.under, C.black));
      for (const lx of [x0 + 0.08, x1 - 0.08]) legs(lx, y0 + 0.08);
      for (const lx of [x0 + 0.08, ...(long ? [] : [x1 - 0.08])]) legs(lx, y1 - 0.08);
      if (long) for (const lx of [b - each + 0.08, x1 - 0.08]) legs(lx, long - 0.08);
      pad((x0 + x1) / 2, (y0 + y1) / 2, width, deep, p.under, p.frame, c, { r: 0.035, roll: 0.018, mat: 'plain' });
      if (long) pad((b - each + x1) / 2, (y1 + long) / 2 - 0.01, x1 - b + each, long - y1 + 0.02, p.under, p.frame, c, { r: 0.035, roll: 0.018, mat: 'plain' });
      if (backed) pad((x0 + x1) / 2, y0 + 0.055, width, 0.11, p.frame - 0.01, p.armTop + 0.03, c, { r: 0.045, roll: 0.035, mat: 'plain' });
      for (const [on, ax, s] of [[left, x0 + arm / 2, -1], [right, x1 - arm / 2, 1]]) {
        if (!on) continue;
        pad(ax, (y0 + y1) / 2, arm, deep, p.frame - 0.01, p.armTop, c, { r: 0.07, roll: 0.075, mat: 'plain' });
      }
      for (let i = 0; i < n; i++) {
        const cx = a + each * (i + 0.5), reach = long && i === n - 1 ? long : y1;
        const over = reach > y1 && right ? arm : 0; // the chaise cushion runs right across to the end
        plump(cx + over / 2, (y0 + back + reach) / 2 + 0.005, each + over - 0.006, reach - y0 - back, p.frame - 0.008, p.seat + 0.012, lighten(c, 1.02), { seed: i + 1 });
        if (!backed) continue;
        // the back cushion: taller than the frame, leaning back into it
        const tall = p.back - p.seat + 0.05;
        T.pillow(cx, y0 + 0.12 + back * 0.5, p.seat - 0.035, each + 0.012, tall + 0.03, back * 1.3, c,
          { lean: -p.lean * 2.2, seed: i + 7, around: 28, rings: 10, mat: matOf(c) });
      }
      if (backed && pillows && n > 1) for (const [on, s, edge] of [[left, 1, a], [right, -1, b]]) {
        if (!on) continue;
        const tone2 = s > 0 ? '#8f9b80' : '#cdbda0';
        pillow(edge + s * 0.22, y0 + back + 0.17, p.seat - 0.005, 0.42, 0.38, 0.13, tone2, { lean: -0.12, turn: s * 0.22, seed: s + 5 });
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

    const throwCushion = (x, y, c, turn = 0) => pillow(x, y, 0.44, 0.4, 0.34, 0.13, c, { lean: -0.08, turn });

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

    draw({ k, el, w, h, hw, hd, base, tall: k.tall, high: k.high, box, round, C, cloth, matOf, pad, rod, hull, taper, sofa, side, throwCushion, fourLegs, chair, curve, KINDS, world, normal, b3, pillow, plump, T });
    return true;
  }

  /* Soft tools for a piece of bedding whose middle is at (cx, cy), turned a quarter if `turn`. */
  function softAt(k, cx = 0, cy = 0, turn = false) {
    const { b3, world, normal } = k;
    return Crafted.tools({
      b3,
      world: turn ? (x, y, z) => world(cx - y, cy + x, z) : (x, y, z) => world(cx + x, cy + y, z),
      normal: turn ? (x, y, z) => normal(-y, x, z) : normal,
    });
  }
  /* A made-up bed `wide` across, its head at y0: a mattress, a draped duvet turned back, and stuffed pillows. */
  function made(k, cx, y0, y1, wide, z, { cover = '#e4dccd', throwC, drop = 0.13, seed = 3, turn = false, pillows } = {}) {
    const len = y1 - y0, T = softAt(k, cx, (y0 + y1) / 2, turn), half = len / 2;
    const colour = /^#[0-9a-f]{6}$/i.test(k.el.fill || '') ? k.el.fill : cover;
    const b3 = k.b3, area = (name, draw) => { const before = b3.role; b3.role = name; try { draw(); } finally { b3.role = before; } };
    area('Mattress', () => {
      T.cushion([0, 0, z + 0.085], [wide / 2, half, 0.085], '#f3f0e9', { boxy: 0.12, edge: 0.32, around: 40, rings: 8 });
      // the piped seams round its top and bottom edges
      for (const up of [0.035, 0.135]) {
        const x = wide / 2 - 0.004, y = half - 0.006, r = 0.07;
        const round = [[x, -y + r], [x, y - r], [x - r * 0.3, y - r * 0.3], [x - r, y], [-x + r, y], [-x + r * 0.3, y - r * 0.3], [-x, y - r], [-x, -y + r], [-x + r * 0.3, -y + r * 0.3], [-x + r, -y], [x - r, -y], [x - r * 0.3, -y + r * 0.3], [x, -y + r]];
        for (let i = 0; i + 1 < round.length; i++) T.tube([[...round[i], z + up], [...round[i + 1], z + up]], 0.005, '#dcd7cc', { sides: 6, steps: 2 });
      }
    });
    const from = -half + Math.min(len * 0.32, 0.6);
    area('Duvet', () => T.drape({ hx: wide / 2 + 0.022, y0: from, y1: half + 0.012, z: z + 0.195, drop, colour, foot: drop * 0.8, wrinkle: 0.013, seed }));
    area('Turned-back sheet', () => T.turnback(wide / 2 + 0.012, from - 0.04, z + 0.188, drop * 0.75, '#f8f6f1', { long: 0.2 }));
    if (throwC) area('Throw', () => {
      const a = half - len * 0.24, b = half - len * 0.07, down = drop * 1.1;
      T.drape({ hx: wide / 2 + 0.035, y0: a, y1: b, z: z + 0.215, drop: down, colour: throwC, wrinkle: 0.012, seed: seed + 5, thick: 0.02, sag: 0.006 });
      // a fringe along both hanging ends
      for (const side of [-1, 1]) for (let y = a + 0.012, i = 0; y < b - 0.008; y += 0.018, i++) {
        const x = side * (wide / 2 + 0.042), top = z + 0.215 - down + 0.004;
        T.tube([[x, y, top], [x + side * 0.004, y + ((i % 3) - 1) * 0.004, top - 0.045 - (i % 2) * 0.008]], 0.0028, throwC, { sides: 4, steps: 2 });
      }
    });
    const n = pillows || (wide > 1.15 ? 2 : 1), pw = n === 2 ? wide * 0.43 : Math.min(wide * 0.76, 0.72);
    const spots = Array.from({ length: n }, (_, i) => (n === 2 ? (i ? 1 : -1) * wide * 0.235 : 0));
    // from the headboard forward: the large squares, the sleeping pillows, then a small cushion
    const squares = wide > 1.75 ? [-wide * 0.31, 0, wide * 0.31] : spots, across = wide > 1.75 ? wide * 0.3 : pw * 0.94;
    area('Large pillows', () => squares.forEach((x, i) => T.pillow(x, -half + 0.11, z + 0.165, across, 0.46, 0.13, '#e9e4d9', { lean: 0.22, seed: seed + 7 + i, flange: 0.025, around: 40, rings: 24 })));
    area('Pillows', () => spots.forEach((x, i) => T.pillow(x, -half + 0.3, z + 0.175, pw * 0.97, 0.34, 0.15, '#faf8f3', { lean: 0.95, seed: seed + i, around: 40, rings: 24 })));
    area('Small cushion', () => T.pillow(0, -half + 0.52, z + 0.2, Math.min(wide > 1.75 ? 0.98 : 0.62, wide * (wide > 1.75 ? 0.52 : 0.44)), 0.24, 0.11, throwC || '#b9a991', { lean: 0.62, seed: seed + 11, flange: 0.012, around: 24, rings: 10 }));
  }

  /* Draws inside a named part, which can then be given its own colour. */
  const areaIn = (b3) => (name, draw) => { const before = b3.role; b3.role = name; try { draw(); } finally { b3.role = before; } };
  /* How far a tufted top sinks at (x, y): deep at each button, rising between them. */
  const dents = (x, y, buttons) => buttons.reduce((k, [bx, by]) => k * (1 - 0.55 * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / 0.0018)), 1.12);
  /* A round buttoned ottoman stool on turned legs. */
  function tufted(k, { c: usual, legs }) {
    const { hw, taper, cloth } = k, T = softAt(k), c = cloth(usual), r = hw * 0.98;
    for (const a of [45, 135, 225, 315].map((d) => (d * Math.PI) / 180)) taper(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, 0.2, legs);
    T.lathe([[r * 0.9, 0.19], [r * 0.98, 0.205], [r * 0.98, 0.32], [r * 0.94, 0.33]], c, { sides: 48, inkRows: [0, 1, 2] });
    const buttons = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r * 0.52, Math.sin((i * Math.PI) / 3) * r * 0.52])];
    T.cushion([0, 0, 0.36], [r, r, 0.07], c, { boxy: 1, edge: 0.55, around: 56, rings: 16, shape: (x, y, z) => [x, y, z > 0 ? z * dents(x, y, buttons) : z] });
    for (const [x, y] of buttons) T.lathe([[0.022, 0.392], [0.018, 0.408], [0.002, 0.415]], lighten(usual, 0.72), { cx: x, cy: y, sides: 12, inkRows: [0] });
  }

  /* The plain fridges and freezer are the same machines as the fitted ones, standing on their own. */
  const standing = (unit) => (k) => Kitchen.DRAW.kfridge({ ...k, el: { ...k.el, unit } });

  /* ---------- partition screens ---------- */
  const TIMBER = { oak: '#c09a6e', walnut: '#75533a', black: '#2f2c2a', teak: '#a0673f', pale: '#d8bd93' };
  /* A flat face of a screen from `a` to `b` on the plan: draws in its own (u along, v up) metres. */
  function face({ b3, world, rod }, a, b, colour) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uy = (b[1] - a[1]) / long;
    const at = (u, v, out = 0) => [a[0] + ux * u - uy * out, a[1] + uy * u + ux * out, v];
    const solid = (u0, v0, u1, v1, thick = 0.035, c = colour, more) => {
      const pts = [at(u0, 0, -thick / 2), at(u1, 0, -thick / 2), at(u1, 0, thick / 2), at(u0, 0, thick / 2)].map(([x, y]) => world(x, y, 0));
      const z = world(0, 0, v0)[1], top = world(0, 0, v1)[1];
      b3.prism(pts.map((p) => ({ x: p[0], y: p[2] })), z, top, c, { flat: true, ...more });
    };
    const bar = (u0, v0, u1, v1, r = 0.009, c = colour) => rod(at(u0, v0), at(u1, v1), r, r, c, { sides: 4, ink: false });
    const stroke = (u0, v0, u1, v1, out = 0.02) => { for (const o of [out, -out]) b3.stroke(world(...at(u0, v0, o)), world(...at(u1, v1, o))); };
    const frame = (u0, v0, u1, v1, w = 0.045, thick = 0.035) => {
      solid(u0, v0, u0 + w, v1, thick); solid(u1 - w, v0, u1, v1, thick);
      solid(u0 + w, v0, u1 - w, v0 + w, thick); solid(u0 + w, v1 - w, u1 - w, v1, thick);
    };
    return { long, at, solid, bar, stroke, frame };
  }
  /* The part of a segment that lies inside a box, or null: used to crop a pattern to its frame. */
  function crop(x0, y0, x1, y1, [a, b, c, d]) {
    let lo = 0, hi = 1;
    for (const [p, q] of [[x0 - x1, x0 - a], [x1 - x0, c - x0], [y0 - y1, y0 - b], [y1 - y0, d - y0]]) {
      if (Math.abs(p) < 1e-9) { if (q < 0) return null; continue; }
      if (p < 0) lo = Math.max(lo, q / p); else hi = Math.min(hi, q / p);
    }
    return lo < hi - 0.02 ? [x0 + (x1 - x0) * lo, y0 + (y1 - y0) * lo, x0 + (x1 - x0) * hi, y0 + (y1 - y0) * hi] : null;
  }
  /* The cut-out patterns, as segments covering a box. */
  const FRETS = {
    squares([a, b, c, d]) {
      const out = [], s = 0.17;
      for (let x = a - s / 2; x < c; x += s) for (let y = b - s / 2; y < d; y += s) {
        const i = s * 0.24, j = s * 0.76;
        out.push([x + i, y + i, x + j, y + i], [x + j, y + i, x + j, y + j], [x + j, y + j, x + i, y + j], [x + i, y + j, x + i, y + i],
          [x + s / 2, y, x + s / 2, y + i], [x + s / 2, y + j, x + s / 2, y + s], [x, y + s / 2, x + i, y + s / 2], [x + j, y + s / 2, x + s, y + s / 2]);
      }
      return out;
    },
    hexagon([a, b, c, d]) {
      const out = [], r = 0.09, w = r * Math.sqrt(3);
      for (let row = 0, y = b; y < d + r; y += r * 1.5, row++) for (let x = a + (row % 2) * (w / 2); x < c + w; x += w) {
        const p = Array.from({ length: 6 }, (_, i) => [x + Math.cos((i * Math.PI) / 3 + Math.PI / 6) * r, y + Math.sin((i * Math.PI) / 3 + Math.PI / 6) * r]);
        for (const i of [0, 1, 2]) out.push([...p[i], ...p[i + 1]]);
      }
      return out;
    },
    quatrefoil([a, b, c, d]) {
      const out = [], s = 0.16;
      for (let x = a; x < c + s; x += s) for (let y = b; y < d + s; y += s) {
        for (let k = 0; k < 4; k++) {
          const t = (k * Math.PI) / 2, cx = x + Math.cos(t) * s * 0.27, cy = y + Math.sin(t) * s * 0.27;
          for (let i = 0; i < 4; i++) {
            const u = t - Math.PI / 2 + (i * Math.PI) / 4, v = u + Math.PI / 4, r = s * 0.23;
            out.push([cx + Math.cos(u) * r, cy + Math.sin(u) * r, cx + Math.cos(v) * r, cy + Math.sin(v) * r]);
          }
        }
      }
      return out;
    },
    leaves([a, b, c, d]) {
      const out = [], s = 0.19;
      for (let col = 0, x = a + s / 3; x < c; x += s * 0.75, col++) {
        out.push([x, b, x, d]);
        for (let y = b + (col % 2) * (s / 2); y < d; y += s * 0.8) for (const way of [-1, 1]) {
          const tip = [x + way * s * 0.34, y + s * 0.55];
          out.push([x, y, x + way * s * 0.3, y + s * 0.2], [x + way * s * 0.3, y + s * 0.2, ...tip], [x, y, x + way * s * 0.06, y + s * 0.4], [x + way * s * 0.06, y + s * 0.4, ...tip]);
        }
      }
      return out;
    },
    crisscross([a, b, c, d]) {
      const out = [], w = c - a, h = d - b;
      for (let i = 0; i < 16; i++) {
        const p = ((i * 0.618) % 1), q = ((i * 0.381 + 0.17) % 1);
        out.push(i % 2 ? [a, b + h * p, c, b + h * q] : [a + w * p, b, a + w * q, d]);
      }
      return out;
    },
  };

  /* What fills one leaf of a folding screen. */
  const LEAVES = {
    cane(p, w, H, c) {
      p.frame(0, 0.06, w, H);
      p.solid(0.045, 0.105, w - 0.045, H - 0.045, 0.008, '#d8bc8c', { bare: true });
      for (let u = 0.075; u < w - 0.05; u += 0.03) p.stroke(u, 0.11, u, H - 0.05, 0.005);
      for (let v = 0.135; v < H - 0.05; v += 0.03) p.stroke(0.05, v, w - 0.05, v, 0.005);
      p.solid(0.045, H * 0.34, w - 0.045, H * 0.34 + 0.045);
    },
    barnx(p, w, H, c) {
      p.frame(0, 0.06, w, H, 0.055);
      p.solid(0.055, 0.115, w - 0.055, H - 0.055, 0.012);
      for (let u = 0.055 + (w - 0.11) / 4; u < w - 0.08; u += (w - 0.11) / 4) p.stroke(u, 0.115, u, H - 0.055, 0.007);
      const mid = H * 0.5;
      p.solid(0.055, mid - 0.03, w - 0.055, mid + 0.03, 0.035);
      for (const [a, b] of [[0.115, mid - 0.03], [mid + 0.03, H - 0.055]]) {
        p.bar(0.06, a + 0.01, w - 0.06, b - 0.01, 0.022); p.bar(0.06, b - 0.01, w - 0.06, a + 0.01, 0.022);
        p.stroke(0.06, a + 0.03, w - 0.075, b - 0.01, 0.018); p.stroke(0.075, b - 0.01, w - 0.06, a + 0.03, 0.018);
      }
    },
    louvred(p, w, H, c) {
      p.frame(0, 0.06, w, H);
      p.solid(0.045, H * 0.5, w - 0.045, H * 0.5 + 0.05);
      for (let v = 0.12; v < H - 0.085; v += 0.052) if (Math.abs(v - H * 0.5) > 0.05) { p.solid(0.045, v, w - 0.045, v + 0.03, 0.018); }
    },
    shoji(p, w, H, c) {
      p.frame(0, 0.06, w, H, 0.035, 0.028);
      p.solid(0.035, 0.095, w - 0.035, H - 0.035, 0.006, '#f1ead9', { bare: true });
      for (const v of [0.32, H * 0.45, H * 0.72]) p.solid(0.035, v, w - 0.035, v + 0.018, 0.022);
      p.solid(w / 2 - 0.008, 0.32, w / 2 + 0.008, H - 0.035, 0.018);
      p.solid(0.035, 0.095, w - 0.035, 0.32, 0.014);
    },
    carved(p, w, H, c) {
      p.frame(0, 0.06, w, H, 0.05);
      for (const [lo, hi] of [[0.11, H * 0.36], [H * 0.36 + 0.05, H - 0.05]]) {
        for (const s of FRETS.quatrefoil([0.05, lo, w - 0.05, hi])) { const k = crop(...s, [0.05, lo, w - 0.05, hi]); if (k) p.bar(...k, 0.007); }
      }
      p.solid(0.05, H * 0.36, w - 0.05, H * 0.36 + 0.05);
    },
    arched(p, w, H, c) {
      const r = w / 2 - 0.022, top = H - w / 2;
      p.solid(0, 0.06, 0.045, top); p.solid(w - 0.045, 0.06, w, top); p.solid(0.045, 0.06, w - 0.045, 0.11); p.solid(0.045, H * 0.3, w - 0.045, H * 0.3 + 0.04);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI, b = ((i + 1) / 12) * Math.PI;
        p.bar(w / 2 + Math.cos(a) * r, top + Math.sin(a) * r, w / 2 + Math.cos(b) * r, top + Math.sin(b) * r, 0.026);
      }
      p.solid(0.045, 0.11, w - 0.045, top, 0.008, '#d8bc8c', { bare: true });
      for (let u = 0.075; u < w - 0.05; u += 0.032) p.stroke(u, 0.11, u, top + Math.sqrt(Math.max(0, r * r - (u - w / 2) ** 2)) - 0.02, 0.005);
      for (let v = 0.14; v < H - 0.06; v += 0.032) { const half = v <= top ? r - 0.02 : Math.sqrt(Math.max(0, r * r - (v - top) ** 2)) - 0.02; if (half > 0.02) p.stroke(w / 2 - half, v, w / 2 + half, v, 0.005); }
    },
  };

  function partition(k) {
    const { el, hw, hd, w, b3, world, C, rod, box } = k, u = el.unit || {}, kind = u.kind || 'slats';
    const c = /^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : TIMBER[u.wood] || TIMBER.oak;
    const H = el.tall > 0 ? el.tall : LEAVES[kind] ? 1.75 : FRETS[kind] ? 2.1 : k.tall || 2.4;
    const stroke = (a, b) => b3.stroke(world(...a), world(...b));

    if (LEAVES[kind]) { // leaves hinged together, standing in a zigzag
      const n = Math.max(3, Math.round(w / 0.45)), step = w / n, deep = Math.min(hd - 0.02, step * 0.36);
      for (let i = 0; i < n; i++) {
        const a = [-hw + i * step, i % 2 ? deep : -deep], b = [-hw + (i + 1) * step, i % 2 ? -deep : deep];
        const p = face(k, a, b, c);
        LEAVES[kind](p, p.long - 0.012, H, c);
        for (const x of [0.02, p.long - 0.032]) rod(p.at(x, 0), p.at(x, 0.065), 0.014, 0.012, c, { sides: 8 }); // little feet
      }
      return;
    }
    if (FRETS[kind]) { // cut-out panels standing in a frame, side by side
      const n = Math.max(1, Math.round(w / 0.9)), each = w / n;
      for (let i = 0; i < n; i++) {
        const p = face(k, [-hw + i * each, 0], [-hw + (i + 1) * each, 0], c), inside = [0.05, 0.11, each - 0.05, H - 0.05];
        p.frame(0, 0.02, each, H, 0.055, 0.04);
        p.solid(0.055, 0.075, each - 0.055, 0.11, 0.04);
        for (const s of FRETS[kind](inside)) { const cut = crop(...s, inside); if (cut) p.bar(...cut, 0.0095); }
      }
      return;
    }
    if (kind === 'branches') { // trunks standing in a timber foot, forking as they rise
      box(-hw, -hd, w, 2 * hd, 0, 0.09, c); box(-hw, -0.04, w, 0.08, H - 0.07, H, c);
      const T = softAt(k), n = Math.max(3, Math.round(w / 0.17));
      for (let i = 0; i < n; i++) {
        const x = -hw + (w / n) * (i + 0.5), sway = (z) => x + Math.sin(z * 2.3 + i * 1.7) * 0.05;
        T.tube([0.08, 0.6, 1.15, 1.7, H - 0.04].map((z) => [sway(Math.min(z, H - 0.04)), Math.sin(i * 2.1 + z * 1.4) * 0.025, Math.min(z, H - 0.04)]), (t) => 0.027 - t * 0.009, c, { sides: 8, steps: 18, dome: false });
        const from = 0.7 + (i % 3) * 0.3, way = i % 2 ? 1 : -1;
        T.tube([[sway(from), 0, from], [sway(from) + way * 0.09, 0, from + 0.32], [sway(from) + way * 0.12, 0, from + 0.62]], 0.012, c, { sides: 7, steps: 10 });
      }
      return;
    }
    // the slat screens: slats from a foot (or a low cabinet) to a head rail
    const low = kind === 'console' ? 0.6 : 0.03;
    if (kind === 'console') {
      box(-hw, -hd, w, 2 * hd, 0.08, low, c);
      for (const x of [-hw + 0.04, hw - 0.09]) box(x, -hd + 0.04, 0.05, 2 * hd - 0.08, 0, 0.08, '#2f2c2a');
      const n = Math.max(2, Math.round(w / 0.5));
      for (let i = 0; i < n; i++) {
        const x = -hw + (w / n) * i;
        for (const [a, b] of [[[x + 0.015, hd + 0.001, 0.11], [x + w / n - 0.015, hd + 0.001, 0.11]], [[x + 0.015, hd + 0.001, low - 0.03], [x + w / n - 0.015, hd + 0.001, low - 0.03]], [[x + 0.015, hd + 0.001, 0.11], [x + 0.015, hd + 0.001, low - 0.03]], [[x + w / n - 0.015, hd + 0.001, 0.11], [x + w / n - 0.015, hd + 0.001, low - 0.03]]]) stroke(a, b);
        box(x + w / n / 2 - 0.05, hd, 0.1, 0.012, low - 0.1, low - 0.085, '#2f2c2a');
      }
    } else box(-hw, -0.04, w, 0.08, 0, low, c);
    box(-hw, -0.04, w, 0.08, H - 0.04, H, c);
    const pitch = kind === 'louvre' ? 0.17 : kind === 'wavy' ? 0.12 : 0.105, n = Math.max(3, Math.floor(w / pitch));
    for (let i = 0; i < n; i++) {
      const x = -hw + (w / n) * (i + 0.5);
      if (kind === 'louvre') { // wide blades all turned the same way, as on pivots
        const p = face(k, [x - 0.055, -0.065], [x + 0.055, 0.065], c);
        p.solid(0, low + 0.015, p.long, H - 0.055, 0.028);
      } else if (kind === 'wavy') {
        const rows = Array.from({ length: 33 }, (_, r) => {
          const z = low + ((H - 0.04 - low) * r) / 32, swell = 0.045 + Math.sin(z * 5.2 + i * 0.75) * 0.032;
          return [[x - 0.022, -swell], [x + 0.022, -swell], [x + 0.022, swell], [x - 0.022, swell]].map(([px, py]) => [px, py, z]);
        });
        softAt(k).skin(rows, c, { mat: 'grain' });
        for (const [dx, side] of [[-0.022, 1], [0.022, 1], [-0.022, -1], [0.022, -1]]) for (let r = 0; r < 32; r++) stroke([x + dx, side * Math.abs(rows[r][2][1]), rows[r][0][2]], [x + dx, side * Math.abs(rows[r + 1][2][1]), rows[r + 1][0][2]]);
      } else box(x - 0.019, -0.025, 0.038, 0.05, low, H - 0.04, c);
    }
    if (kind === 'slatrail') for (const z of [H * 0.34, H * 0.66]) box(-hw, -0.034, w, 0.068, z, z + 0.035, c);
  }

  /* ---------- the bathroom: china is lofted in one piece, outside and in ---------- */
  const CHINA = '#f6f5f1', SEAT = '#edece7', PLATE = '#aeb4b9';
  const LOOP = 40;
  /* A rounded outline at height z: `back` and `front` are where it ends down the page; a small power is squarer. */
  const oval = (z, rx, back, front, pb = 0.6, pf = 0.95, cx = 0) => {
    const mid = back + (front - back) * 0.45, sign = (v, p) => Math.sign(v) * Math.abs(v) ** p;
    return Array.from({ length: LOOP }, (_, i) => {
      const a = (i / LOOP) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = s < 0 ? pb : pf;
      return [cx + sign(c, p) * rx, mid + sign(s, p) * (s < 0 ? mid - back : front - mid), typeof z === 'function' ? z(a) : z];
    });
  };

  /* A bowl with its seat and lid down. `o` says how it stands and how square it is. */
  function pan(k, T, o) {
    const { hd } = k, { rx, back, front, rim, foot = 0, skirt = false, sq = false, seat = true } = o;
    const pb = sq ? 0.3 : 0.55, pf = sq ? 0.4 : 0.92, len = front - back;
    const lv = (t) => foot + (rim - foot) * t;
    const rows = skirt
      ? [[0, 0.8, 0, 0.14], [0.03, 0.84, 0, 0.12], [0.35, 0.86, 0, 0.1], [0.7, 0.93, 0, 0.04], [0.9, 1, 0, 0], [1, 1, 0, 0]]
      : [[0, 0.64, 0.2, 0.2], [0.07, 0.62, 0.2, 0.21], [0.16, 0.5, 0.23, 0.25], [0.4, 0.5, 0.2, 0.22], [0.62, 0.72, 0.1, 0.11], [0.8, 0.93, 0.02, 0.03], [0.92, 1, 0, 0], [1, 0.99, 0, 0.005]];
    T.skin(rows.map(([t, sx, b, f]) => oval(lv(t), rx * sx, back + len * b, front - len * f, pb, pf)), CHINA, { mat: 'gloss', inkRows: [rows.length - 1] });
    if (!skirt) for (const s of [-1, 1]) T.path([[s * rx * 0.52, back + len * 0.24, foot + 0.02], [s * rx * 0.55, back + len * 0.2, lv(0.3)], [s * rx * 0.62, back + len * 0.34, lv(0.55)], [s * rx * 0.55, back + len * 0.56, lv(0.42)], [s * rx * 0.46, back + len * 0.6, foot + 0.02]]); // the trapway moulded into the side
    if (!seat) return;
    const sb = back + len * 0.09;
    const ring = (z, m) => oval(z, rx * 1.01 - m, sb + m, front + 0.008 - m, pb, pf);
    T.skin([ring(rim + 0.002, 0.012), ring(rim + 0.008, 0), ring(rim + 0.022, 0), ring(rim + 0.026, 0.008)], SEAT, { mat: 'gloss', inkRows: [1, 3] });
    T.skin([ring(rim + 0.03, 0.01), ring(rim + 0.034, 0.002), ring(rim + 0.046, 0.006), ring(rim + 0.056, 0.035), ring(rim + 0.059, rx * 0.6)], CHINA, { mat: 'gloss', inkRows: [1] }); // the lid, a little domed
    for (const s of [-1, 1]) T.tube([[s * rx * 0.55, sb - 0.008, rim + 0.04], [s * rx * 0.25, sb - 0.008, rim + 0.04]], 0.013, PLATE, { steps: 3, sides: 8 });
  }

  /* The cistern on its deck, lid oversailing, with a two-part button on top. */
  function cistern(k, T, { wide, deep, z0, z1, sq = false, lever = false }) {
    const { hd, C } = k, y0 = -hd + 0.004, y1 = y0 + deep, r = sq ? 0.008 : 0.035, hx = wide / 2;
    T.stack([[z0, hx * 0.9, y0, y1 - 0.012, r], [z0 + 0.03, hx * 0.93, y0, y1 - 0.008, r], [z1 - 0.04, hx * 0.98, y0, y1, r], [z1 - 0.035, hx * 0.98, y0, y1, r]], CHINA, { inkRows: [0, 3] });
    T.stack([[z1 - 0.035, hx, y0, y1 + 0.006, r + 0.004], [z1 - 0.008, hx, y0, y1 + 0.006, r + 0.004], [z1, hx - 0.012, y0 + 0.01, y1 - 0.006, r]], CHINA, { inkRows: [0, 1] });
    if (lever) { T.tube([[-hx + 0.05, y1, z1 - 0.09], [-hx + 0.05, y1 + 0.022, z1 - 0.09], [-hx + 0.13, y1 + 0.022, z1 - 0.1]], 0.009, PLATE, { steps: 8, sides: 8 }); return; }
    const cy = (y0 + y1) / 2;
    T.lathe([[0.028, z1], [0.028, z1 + 0.007], [0.022, z1 + 0.01]], PLATE, { cx: 0, cy, sides: 18, mat: 'gloss', inkRows: [1] });
    T.line([0, cy - 0.022, z1 + 0.011], [0, cy + 0.022, z1 + 0.011]);
  }

  function toilet(k) {
    const { el, hw, hd, w, h, box, C } = k, T = softAt(k), style = el.style || '';
    const sq = style === 'square', rx = Math.min(hw * 0.92, 0.19), front = hd - 0.012;
    if (style === 'squat') return squat(k, T);
    if (style === 'wall') { // hung clear of the floor, the cistern inside the wall and only its plate showing
      const back = -hd + 0.004;
      T.skin([[0.17, 0.5, 0.56], [0.19, 0.66, 0.66], [0.25, 0.86, 0.84], [0.33, 0.98, 0.98], [0.4, 1, 1]].map(([z, sx, f]) => oval(z, rx * sx, back, back + (front - back) * f, 0.3, 0.92)), CHINA, { mat: 'gloss', inkRows: [4] });
      pan(k, T, { rx, back, front, rim: 0.4, foot: 0.38, skirt: true });
      box(-0.12, -hd, 0.24, 0.012, 0.95, 1.11, CHINA);
      for (const x of [-0.052, 0.048]) box(x - 0.042, -hd + 0.012, 0.09, 0.005, 0.975, 1.085, PLATE);
      return;
    }
    if (style === 'smart') { // no cistern: a low rounded housing behind a heated seat, its side arm
      const back = -hd + 0.02;
      pan(k, T, { rx, back, front, rim: 0.39, skirt: true });
      T.stack([[0.39, rx * 1.04, back, back + h * 0.28, 0.07], [0.48, rx * 1.04, back, back + h * 0.27, 0.08], [0.52, rx * 0.95, back + 0.01, back + h * 0.23, 0.07], [0.53, rx * 0.7, back + 0.03, back + h * 0.19, 0.05]], CHINA, { inkRows: [0, 2] });
      T.stack([[0.405, 0.022, back + h * 0.28, back + h * 0.55, 0.012], [0.43, 0.022, back + h * 0.28, back + h * 0.55, 0.012]], SEAT, { inkRows: [0, 1] });
      box(-0.05, back + h * 0.275, 0.1, 0.006, 0.46, 0.49, '#4a5054');
      return;
    }
    const onepiece = style === 'onepiece', skirt = onepiece || style === 'skirted' || style === 'back' || sq;
    const rim = style === 'adatoilet' || el.type === 'adatoilet' ? 0.42 : 0.385;
    const deep = style === 'back' ? Math.min(0.14, h * 0.26) : Math.min(0.19, h * 0.27);
    const back = -hd + deep * 0.72;
    pan(k, T, { rx, back, front, rim, skirt, sq });
    if (style === 'back') { // a boxed-in unit, the bowl flat against it
      box(-hw, -hd, w, deep, 0, 0.8, '#e6e2da');
      box(-hw - 0.004, -hd, w + 0.008, deep + 0.008, 0.8, 0.825, CHINA);
      T.lathe([[0.03, 0.825], [0.03, 0.832], [0.024, 0.835]], PLATE, { cx: 0, cy: -hd + deep / 2, sides: 18, mat: 'gloss', inkRows: [1] });
      return;
    }
    // the deck the cistern bolts to, carried down to the floor behind the bowl
    T.stack([[skirt ? 0 : 0.2, rx * (skirt ? 0.74 : 0.5), -hd + 0.03, back + 0.08, 0.05], [rim - 0.06, rx * (skirt ? 0.82 : 0.78), -hd + 0.012, back + 0.09, 0.05], [rim, rx * 0.92, -hd + 0.006, back + 0.1, 0.04]], CHINA, { inkRows: [2] });
    if (style === 'corner') { // a three-sided cistern tucked into the corner
      const y0 = -hd + 0.004, y1 = y0 + deep + 0.03;
      const tri = (z, m) => [[-hw + m, y0 + m], [-hw + m, y0 + m], [hw - m, y0 + m], [hw - m, y0 + m], [rx - m, y1 - m], [rx - m, y1 - m], [-rx + m, y1 - m], [-rx + m, y1 - m]].map(([x, y]) => [x, y, z]);
      T.skin([tri(rim, 0.012), tri(0.75, 0), tri(0.75, -0.006), tri(0.785, -0.006), tri(0.79, 0.01)], CHINA, { mat: 'gloss', inkRows: [0, 1, 3], inkCols: [0, 2, 4, 6] });
      T.lathe([[0.028, 0.79], [0.028, 0.797], [0.022, 0.8]], PLATE, { cx: 0, cy: y0 + deep * 0.5, sides: 18, mat: 'gloss', inkRows: [1] });
      return;
    }
    cistern(k, T, { wide: Math.min(w, sq ? w * 0.98 : 0.42), deep, z0: rim, z1: onepiece ? 0.68 : 0.78, sq, lever: style === 'round' });
  }

  /* A floor pan set in a ribbed china tray, the bowl really sinking into it. */
  function squat(k, T) {
    const { hw, hd, w, h, box, C } = k;
    const front = hd * 0.72, back = -hd * 0.72, rx = hw * 0.42;
    const tray = (z, m) => oval(z, hw - m, -hd + m, hd - m, 0.18, 0.18);
    const hole = (z, m) => oval(z, rx - m, back + m, front - m, 0.8, 0.8);
    T.skin([tray(0, 0), tray(0.085, 0), tray(0.1, 0.012), tray(0.1, 0.04), hole(0.1, -0.012), hole(0.09, 0.004), hole(0.035, 0.035), hole(0.012, 0.075)], CHINA, { mat: 'gloss', inkRows: [1, 4] });
    T.lathe([[0.04, 0.013], [0.035, 0.018]], '#8f969a', { cx: 0, cy: back + 0.12, sides: 16, inkRows: [1] });
    for (const s of [-1, 1]) {
      const x = s * (rx + (hw - rx) * 0.5), half = (hw - rx) * 0.34;
      T.stack([[0.1, half, -h * 0.2, h * 0.24, 0.03], [0.116, half, -h * 0.2, h * 0.24, 0.03], [0.12, half - 0.008, -h * 0.19, h * 0.23, 0.025]], SEAT, { inkRows: [1] });
    }
  }

  function bidet(k) {
    const { hw, hd, h, C } = k, T = softAt(k), rx = Math.min(hw * 0.92, 0.185), back = -hd + 0.02, front = hd - 0.012, len = front - back, rim = 0.39;
    const ring = (z, sx, b, f) => oval(z, rx * sx, back + len * b, front - len * f, 0.55, 0.92);
    const inner = (z, m) => oval(z, rx - m, back + len * 0.24 + m * 0.6, front - m, 0.7, 0.92);
    T.skin([ring(0, 0.72, 0.12, 0.17), ring(0.05, 0.68, 0.13, 0.19), ring(0.18, 0.6, 0.14, 0.22), ring(0.3, 0.88, 0.04, 0.05), ring(0.37, 1, 0, 0), ring(rim, 0.98, 0.005, 0.008),
      inner(rim, 0.028), inner(0.375, 0.038), inner(0.31, 0.06), inner(0.28, 0.1)], CHINA, { mat: 'gloss', inkRows: [5, 6] });
    T.lathe([[0.022, 0.282], [0.018, 0.287]], PLATE, { cx: 0, cy: back + len * 0.62, sides: 14, inkRows: [1] });
    T.lathe([[0.024, rim], [0.02, rim + 0.012], [0.017, rim + 0.075], [0.012, rim + 0.085]], PLATE, { cx: 0, cy: back + len * 0.12, sides: 16, mat: 'gloss', inkRows: [0, 3] });
    T.tube([[0, back + len * 0.12, rim + 0.05], [0, back + len * 0.24, rim + 0.062], [0, back + len * 0.31, rim + 0.04]], 0.011, PLATE, { steps: 10, sides: 8 });
    T.tube([[0, back + len * 0.12, rim + 0.09], [0, back + len * 0.2, rim + 0.115]], 0.007, PLATE, { steps: 3, sides: 8 });
  }

  /* A wall urinal: one china shell, tall at the back and dipping to a lip at the front. */
  function urinal(k) {
    const { hw, hd, C, box } = k, T = softAt(k), back = -hd + 0.004, front = hd;
    const top = (a) => { const f = Math.max(0, Math.sin(a)); return 1.16 - 0.48 * f ** 0.45; };
    const shell = (t, sx, f, m = 0) => oval((a) => 0.42 + (top(a) - 0.42) * t - (t > 0.99 ? m * 0.3 : 0), hw * sx - m, back + m * 0.7, back + (front - back) * f - m, 0.35, 0.85);
    T.skin([shell(0, 0.3, 0.4), shell(0.04, 0.5, 0.62), shell(0.14, 0.76, 0.85), shell(0.32, 0.94, 0.98), shell(0.62, 1, 1), shell(1, 0.96, 0.95),
      shell(1, 0.96, 0.95, 0.03), shell(0.6, 0.92, 0.92, 0.035), shell(0.32, 0.86, 0.86, 0.045), shell(0.2, 0.7, 0.72, 0.06)], CHINA, { mat: 'gloss', inkRows: [5, 6] });
    T.lathe([[0.028, 0.56], [0.022, 0.567]], '#8f969a', { cx: 0, cy: back + hd, sides: 14, inkRows: [1] });
    T.tube([[0, back + 0.035, 1.15], [0, back + 0.035, 1.34]], 0.013, PLATE, { steps: 3, sides: 10 });
    T.tube([[0, back + 0.035, 1.3], [0, back + 0.005, 1.3]], 0.02, PLATE, { steps: 3, sides: 10 });
    T.lathe([[0.026, 1.19], [0.032, 1.205], [0.032, 1.25], [0.024, 1.262]], PLATE, { cx: 0, cy: back + 0.035, sides: 18, mat: 'gloss', inkRows: [0, 3] });
    T.tube([[0.03, back + 0.035, 1.228], [0.085, back + 0.035, 1.228]], 0.008, PLATE, { steps: 3, sides: 8 });
  }

  /* A china bowl sitting on a shut oak vanity, a tall tap behind it. */
  function vesselbasin(k) {
    const { el, hw, hd, w, h, box, C, rod } = k, T = softAt(k), ovalShape = el.style === 'ovalvessel';
    const rx = hw * 0.9, ry = Math.min((h - 0.1) / 2, ovalShape ? h : rx), cy = hd - ry - 0.01, deck = 0.76, rim = deck + 0.14;
    box(-hw, -hd, w, h - 0.02, 0.09, deck - 0.03, C.wood);
    box(-hw + 0.02, -hd, w - 0.04, h - 0.08, 0, 0.09, '#8d7658'); // the recessed plinth
    box(-hw - 0.012, -hd, w + 0.024, h + 0.008, deck - 0.03, deck, '#e9e6df'); // a stone top
    const doors = w > 0.5 ? 2 : 2, dw = (w - 0.012) / doors;
    for (let i = 0; i < doors; i++) {
      const x = -hw + 0.006 + i * dw, f = hd - 0.02;
      box(x + 0.004, f, dw - 0.008, 0.016, 0.1, deck - 0.04, C.wood);
      T.path([[x + 0.05, f + 0.018, 0.15], [x + dw - 0.05, f + 0.018, 0.15], [x + dw - 0.05, f + 0.018, deck - 0.09], [x + 0.05, f + 0.018, deck - 0.09], [x + 0.05, f + 0.018, 0.15]]); // the shaker panel
      const kx = i === 0 ? x + dw - 0.028 : x + 0.028;
      T.tube([[kx, f + 0.03, deck - 0.2], [kx, f + 0.03, deck - 0.11]], 0.006, '#b89a62', { steps: 3, sides: 8 });
    }
    const ring = (z, s, m = 0) => oval(z, rx * s - m, cy - ry * s + m, cy + ry * s - m, 0.95, 0.95);
    T.skin([ring(deck, 0.55), ring(deck + 0.012, 0.66), ring(deck + 0.045, 0.86), ring(deck + 0.09, 0.97), ring(rim - 0.008, 1), ring(rim, 0.985),
      ring(rim, 0.985, 0.014), ring(rim - 0.02, 0.95, 0.016), ring(deck + 0.07, 0.86, 0.02), ring(deck + 0.038, 0.62, 0.02), ring(deck + 0.028, 0.3)], CHINA, { mat: 'gloss', inkRows: [0, 5, 6] });
    T.lathe([[0.022, deck + 0.029], [0.016, deck + 0.033]], PLATE, { cx: 0, cy, sides: 14, inkRows: [1] });
    const ty = Math.max(-hd + 0.035, cy - ry - 0.03);
    T.lathe([[0.024, deck], [0.016, deck + 0.02], [0.015, rim + 0.13], [0.01, rim + 0.14]], PLATE, { cx: 0, cy: ty, sides: 16, mat: 'gloss', inkRows: [0, 3] });
    T.tube([[0, ty, rim + 0.09], [0, ty + 0.07, rim + 0.105], [0, ty + 0.13, rim + 0.07]], 0.011, PLATE, { steps: 12, sides: 10 });
    T.tube([[0, ty, rim + 0.14], [0, ty - 0.012, rim + 0.165], [0, ty + 0.05, rim + 0.19]], 0.007, PLATE, { steps: 8, sides: 8 });
  }

  function adatoilet(k) { // a taller seat between two grab rails
    const { hw, hd } = k, T = softAt(k), inner = { ...k, el: { ...k.el, type: 'adatoilet', style: '' }, w: 0.42, hw: 0.21 };
    toilet(inner);
    for (const s of [-1, 1]) {
      const x = s * (hw - 0.04);
      T.tube([[x, -hd + 0.01, 0.74], [x, hd - 0.12, 0.74], [x, hd - 0.04, 0.72], [x, hd - 0.04, 0.64], [x, hd - 0.14, 0.62], [x, -hd + 0.01, 0.62]], 0.017, PLATE, { steps: 40, sides: 10, dome: false });
      for (const z of [0.62, 0.74]) T.lathe([[0.042, z - 0.008], [0.042, z + 0.008]], PLATE, { cx: x, cy: -hd + 0.035, sides: 14, inkRows: [0, 1] });
    }
  }

  /* ---------- our own drawings of pieces whose downloaded models may not be passed on ---------- */
  /* What a person chose for a part of the old model ('g0', 'g1' by area), as a colour and material for ours. */
  const chosenPart = (el, id, colour, mat) => {
    const own = (el.parts && el.parts[id]) || {};
    return [/^#[0-9a-f]{6}$/i.test(own.fill) ? own.fill : colour, own.lib ? `lib:${own.lib}` : own.mat || mat];
  };
  /* A barrel chair: a curved back of upright padded channels round a deep seat, on a dark wood frame. */
  function woodbarrel(k) {
    const { el, hw, hd, rod, pad, plump } = k, tall = el.tall > 0 ? el.tall : 0.7, up = tall / 0.7;
    const [cloth, weave] = chosenPart(el, 'g0', '#e0dbd3', 'weave'), [wood, grain] = chosenPart(el, 'g1', '#8a7560', 'grain');
    const rx = hw - 0.045, ry = hd - 0.045, on = (t) => [Math.cos(t) * rx, Math.sin(t) * ry];
    const from = (146 * Math.PI) / 180, to = (394 * Math.PI) / 180, n = 17, step = (to - from) / n; // open to the front, +y
    for (let i = 0; i < n; i++) {
      const t = from + step * (i + 0.5), [x, y] = on(t), a = on(t - step / 2), b = on(t + step / 2);
      pad(x, y, Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.12, 0.082, 0.26 * up, tall, cloth, { r: 0.028, roll: 0.035, turn: Math.atan2(b[1] - a[1], b[0] - a[0]), mat: weave, ink: false });
    }
    pad(0, -0.005, hw * 1.72, hd * 1.7, 0.2 * up, 0.29 * up, cloth, { r: hw * 0.7, roll: 0.02, mat: weave });
    plump(0, 0.035, hw * 1.62, hd * 1.62, 0.27 * up, 0.44 * up, cloth, { seed: 2, puff: 0.14 });
    for (const t of [from, to]) { // the front posts run up to hold the ends of the back
      const [x, y] = on(t);
      rod([x * 1.02, y * 1.02 + 0.015, 0], [x, y, 0.56 * up], 0.02, 0.033, wood, { mat: grain, sides: 12 });
    }
    for (const t of [(232 * Math.PI) / 180, (308 * Math.PI) / 180]) {
      const [x, y] = on(t);
      rod([x * 1.03, y * 1.03, 0], [x * 0.94, y * 0.94, 0.24 * up], 0.018, 0.03, wood, { mat: grain, sides: 12 });
    }
  }
  /* A counter stool: a padded saddle seat with a low curved back, on four splayed wooden legs and a footring. */
  function counterstool(k) {
    const { el, hw, hd, rod, pad, plump } = k, tall = el.tall > 0 ? el.tall : 0.85, up = tall / 0.85;
    const [cloth, weave] = chosenPart(el, 'g0', '#b2a48f', 'weave'), [wood, grain] = chosenPart(el, 'g1', '#ad875a', 'grain');
    const T = softAt(k), lx = hw * 0.62, ly = hd * 0.62, seat = 0.66 * up;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) rod([sx * (lx + 0.045), sy * (ly + 0.045), 0], [sx * lx, sy * ly, seat - 0.05], 0.014, 0.024, wood, { mat: grain, sides: 12 });
    const at = 0.25 * up, grow = 1 - at / (seat - 0.05), ring = [];
    for (let i = 0; i <= 24; i++) { const t = (i / 24) * Math.PI * 2; ring.push([Math.cos(t) * (lx + 0.045 * grow) * 1.34, Math.sin(t) * (ly + 0.045 * grow) * 1.34, at]); }
    T.tube(ring, 0.009, '#bcb4a4', { sides: 8, steps: 48, mat: 'metal' });
    pad(0, 0, hw * 1.55, hd * 1.55, seat - 0.065, seat - 0.035, wood, { r: hw * 0.45, roll: 0.012, mat: grain });
    plump(0, 0.008, hw * 1.94, hd * 1.92, seat - 0.045, seat + 0.04, cloth, { seed: 4, puff: 0.1 });
    const rx = hw - 0.045, ry = hd - 0.04, n = 11, from = (212 * Math.PI) / 180, step = ((328 - 212) * Math.PI) / 180 / n;
    for (let i = 0; i < n; i++) {
      const t = from + step * (i + 0.5), x = Math.cos(t) * rx, y = Math.sin(t) * ry;
      const rise = Math.sin((Math.PI * (i + 0.5)) / n) ** 0.5; // highest in the middle, running down into the seat
      pad(x, y, rx * step * 1.5, 0.05, seat - 0.01, seat + 0.02 + (tall - seat - 0.02) * rise, cloth, { r: 0.022, roll: 0.024, turn: Math.atan2(ry * Math.cos(t), -rx * Math.sin(t)), mat: weave, ink: false });
    }
  }
  /* A closet rail full of clothes on hangers. */
  function hangrail(k) {
    const { el, hw, w, h, rod, hull } = k, tall = el.tall > 0 ? el.tall : 0.8, top = tall - 0.015;
    const [dark] = chosenPart(el, 'g0', '#242426', ''), [pale] = chosenPart(el, 'g2', '#d4cec4', '');
    const CLOTHES = [dark, dark, pale, dark, '#3d4350', dark, '#efebe2', '#4a4642', dark, '#77715f', pale, dark];
    rod([-hw, 0, top], [hw, 0, top], 0.011, 0.011, '#c9c9c7', { mat: 'metal' });
    for (const s of [-1, 1]) rod([s * (hw - 0.012), 0, top], [s * hw, 0, top], 0.028, 0.028, '#c9c9c7', { mat: 'metal' });
    const n = Math.max(1, Math.floor((w - 0.08) / 0.085)), gap = (w - 0.08) / n, wide = Math.min(0.2, h / 2 - 0.015);
    for (let i = 0; i < n; i++) {
      const x = -hw + 0.04 + gap * (i + 0.5) + ((i * 7) % 3 - 1) * 0.008, colour = CLOTHES[(i * 5) % CLOTHES.length];
      const neck = top - 0.055, shoulder = neck - 0.045, hem = Math.max(0.01, neck - tall * (0.62 + 0.34 * (((i * 13) % 10) / 10)));
      rod([x, 0, top + 0.012], [x, 0, neck], 0.003, 0.003, '#1d1d1f', { ink: false, sides: 6 });
      for (const s of [-1, 1]) rod([x, 0, neck], [x, s * wide, shoulder], 0.007, 0.006, '#1d1d1f', { ink: false, sides: 6 });
      const half = 0.012 + ((i * 11) % 4) * 0.004;
      // from the hem up to the shoulders, then sloping in to the neck
      hull([x - half, -wide * 0.86, x + half, wide * 0.86], hem, [x - half, -wide, x + half, wide], shoulder - 0.012, colour, { mat: 'weave' });
      hull([x - half, -wide, x + half, wide], shoulder - 0.012, [x - half * 0.7, -0.035, x + half * 0.7, 0.035], neck - 0.004, colour, { mat: 'weave' });
    }
  }
  const DRAW = {
    woodbarrel, counterstool, hangrail,
    toilet, adatoilet, bidet, urinal, vesselbasin,
    partition,
    divider: (k) => partition({ ...k, el: { ...k.el, unit: { kind: 'barnx', wood: 'walnut' } } }),
    fridge: standing({ type: 'top', finish: 'steel' }),
    frenchfridge: standing({ type: 'french', finish: 'steel' }),
    freezer: standing({ type: 'column', finish: 'steel' }),
    ...Crafted.DRAW,
    ...Hearths.DRAW,
    ...Kitchen.DRAW,
    ...Object.fromEntries(['monstera', 'fern', 'flowering', 'fig'].map((style) => [style, ({ k }) => {
      const { el, w, h, at, base, b3 } = k, tall = el.tall > 0 ? el.tall : { monstera: 0.9, fern: 0.6, flowering: 0.5, fig: 1.5 }[style];
      b3.mesh(Plants.make(`style-${style}`, { w, h: tall, d: h }), (x, y, z) => { const p = at(x, z); return [p.x, base + y, p.y]; });
    }])),
    ...Rugs.DRAW,
    ...Curtains.DRAW,
    ...Outdoors.DRAW,
    ...Lamps.DRAW,
    ...Household.DRAW,
    ...Interiors.DRAW,
    ...Laundry.DRAW,
    ...Kids.DRAW,
    ...Nook.DRAW,
    ...Mudroom.DRAW,
    ...Garden.DRAW,
    /* A plain bed with no model of its own is drawn as the soft bed of its width. */
    bed(k) { (k.w < 1.15 ? Crafted.DRAW.kidbed : k.w < 1.65 ? Crafted.DRAW.ironbed : DRAW.softking)(k); },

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

    /* ---------- beds with frames ---------- */
    fourposter(k) {
      const { el, hw, hd, w, h, box, C, rod } = k, T = softAt(k);
      for (const x of [-hw + 0.05, hw - 0.05]) for (const y of [-hd + 0.05, hd - 0.05]) {
        T.lathe([[0.045, 0], [0.058, 0.05], [0.05, 0.12], [0.05, 0.5], [0.062, 0.56], [0.038, 0.62], [0.052, 0.72], [0.055, 0.9], [0.036, 1.02], [0.046, 1.08], [0.028, 1.16], [0.03, 2.0], [0.046, 2.05], [0.046, 2.12], [0.022, 2.16], [0.036, 2.21], [0.004, 2.25]], C.darkwood, { cx: x, cy: y, sides: 14, mat: 'grain', inkRows: [1, 4, 8, 12] });
      }
      for (const y of [-hd + 0.05, hd - 0.05]) rod([-hw + 0.05, y, 2.085], [hw - 0.05, y, 2.085], 0.026, 0.026, C.darkwood);
      for (const x of [-hw + 0.05, hw - 0.05]) rod([x, -hd + 0.05, 2.085], [x, hd - 0.05, 2.085], 0.026, 0.026, C.darkwood);
      // a shaped headboard with a buttoned panel, and a low footboard
      box(-hw + 0.08, -hd + 0.02, w - 0.16, 0.06, 0.3, 1.12, C.darkwood);
      T.tube([[-hw + 0.09, -hd + 0.05, 1.12], [-hw * 0.5, -hd + 0.05, 1.2], [0, -hd + 0.05, 1.34], [hw * 0.5, -hd + 0.05, 1.2], [hw - 0.09, -hd + 0.05, 1.12]], 0.035, C.darkwood, { sides: 10, steps: 24, mat: 'grain' });
      T.cushion([0, -hd + 0.1, 0.92], [hw - 0.18, 0.045, 0.26], '#d9cfbd', { boxy: 0.14, edge: 0.4, around: 40, rings: 10 });
      box(-hw + 0.08, hd - 0.08, w - 0.16, 0.05, 0.2, 0.62, C.darkwood);
      for (const x of [-hw + 0.02, hw - 0.08]) box(x, -hd + 0.08, 0.06, h - 0.16, 0.24, 0.42, C.darkwood);
      made(k, 0, -hd + 0.1, hd - 0.1, w - 0.18, 0.4, { cover: '#efe9dc', throwC: '#b9a991', drop: 0.16 });
      for (const sx of [-1, 1]) { // curtains tied back at the head posts
        T.tube([[sx * (hw - 0.09), -hd + 0.07, 2.05], [sx * (hw - 0.14), -hd + 0.07, 1.5], [sx * (hw - 0.07), -hd + 0.07, 1.15], [sx * (hw - 0.14), -hd + 0.07, 0.6]], (t) => 0.05 + 0.035 * Math.abs(Math.sin(t * Math.PI * 1.6)), '#e9e3d6', { sides: 12, steps: 24, squash: 0.6 });
      }
    },
    daybed(k) {
      const { hw, hd, w, h, box, C, rod } = k, T = softAt(k);
      for (const x of [-hw + 0.035, hw - 0.035]) for (const y of [-hd + 0.035, hd - 0.035]) {
        const top = y < 0 ? 0.94 : 0.68;
        T.lathe([[0.022, 0], [0.034, 0.1], [0.03, 0.14], [0.032, top - 0.05], [0.042, top - 0.02], [0.03, top + 0.01], [0.004, top + 0.035]], C.wood, { cx: x, cy: y, sides: 12, mat: 'grain', inkRows: [2, 4] });
      }
      box(-hw + 0.02, -hd + 0.02, w - 0.04, h - 0.04, 0.17, 0.3, C.wood);
      T.tube([[-hw + 0.04, -hd + 0.035, 0.86], [-hw * 0.5, -hd + 0.035, 0.92], [0, -hd + 0.035, 0.95], [hw * 0.5, -hd + 0.035, 0.92], [hw - 0.04, -hd + 0.035, 0.86]], 0.024, C.wood, { sides: 10, steps: 24, mat: 'grain' });
      for (let x = -hw + 0.14; x < hw - 0.1; x += 0.11) rod([x, -hd + 0.035, 0.3], [x, -hd + 0.035, 0.9], 0.011, 0.011, C.wood);
      for (const x of [-hw + 0.035, hw - 0.035]) {
        T.tube([[x, -hd + 0.05, 0.66], [x, 0, 0.63], [x, hd - 0.06, 0.65]], 0.023, C.wood, { sides: 10, steps: 10, mat: 'grain' });
        for (let y = -hd + 0.14; y < hd - 0.1; y += 0.12) rod([x, y, 0.3], [x, y, 0.63], 0.011, 0.011, C.wood);
      }
      T.cushion([0, 0.01, 0.39], [hw - 0.07, hd - 0.06, 0.1], '#ece6da', { boxy: 0.14, edge: 0.36, around: 44, rings: 10 });
      const each = (w - 0.2) / 3;
      for (let i = 0; i < 3; i++) T.pillow(-hw + 0.1 + each * (i + 0.5), -hd + 0.19, 0.47, each + 0.02, 0.4, 0.19, i === 1 ? '#cdbda0' : '#ded6c6', { lean: 0.22, seed: i + 2 });
      for (const sx of [-1, 1]) { // round bolsters with a button on each end
        const x = sx * (hw - 0.16);
        T.tube([[x, -hd + 0.16, 0.565], [x, hd - 0.14, 0.565]], 0.085, '#8f9b80', { sides: 16, steps: 6 });
        T.tube([[x, hd - 0.075, 0.565], [x, hd - 0.062, 0.565]], 0.02, '#6f7a62', { sides: 8, steps: 2 });
      }
      T.pillow(hw * 0.38, -hd + 0.34, 0.47, 0.38, 0.34, 0.14, '#b98a63', { lean: 0.35, turn: -0.25, seed: 9 });
    },
    trundle(k) {
      const { hw, hd, w, h, box, C, rod } = k, T = softAt(k), each = (w - 0.06) / 2;
      const x0 = -hw, cx = x0 + each / 2;
      for (const x of [x0 + 0.03, x0 + each - 0.03]) for (const y of [-hd + 0.03, hd - 0.03]) rod([x, y, 0], [x, y, y < 0 ? 0.92 : 0.62], 0.032, 0.032, C.wood);
      box(x0 + 0.01, -hd + 0.02, each - 0.02, h - 0.04, 0.28, 0.39, C.wood);
      for (const [y, top] of [[-hd + 0.03, 0.82], [hd - 0.03, 0.54]]) {
        T.tube([[x0 + 0.03, y, top], [cx, y, top + 0.07], [x0 + each - 0.03, y, top]], 0.022, C.wood, { sides: 10, steps: 16, mat: 'grain' });
        for (let i = 1; i < 7; i++) rod([x0 + (each * i) / 7, y, 0.39], [x0 + (each * i) / 7, y, top + 0.04], 0.012, 0.012, C.wood);
      }
      made(k, cx, -hd + 0.06, hd - 0.06, each - 0.08, 0.37, { cover: '#a9b39d', drop: 0.1 });
      const tx = hw - each / 2;
      box(hw - each, -hd + 0.14, each, h - 0.2, 0.06, 0.16, C.wood);
      for (const x of [hw - each + 0.06, hw - 0.06]) for (const y of [-hd + 0.2, hd - 0.12]) rod([x, y, 0], [x, y, 0.06], 0.03, 0.03, C.black);
      made(k, tx, -hd + 0.17, hd - 0.09, each - 0.07, 0.14, { cover: '#d9c3a5', drop: 0.07, seed: 8 });
    },
    murphy(k) {
      const { hw, hd, w, h, box, C } = k;
      box(-hw, -hd, w, 0.03, 0, 2.2, C.wood);
      for (const x of [-hw, hw - 0.1]) {
        box(x, -hd + 0.03, 0.1, 0.35, 0, 2.2, C.wood);
        box(x + 0.015, -hd + 0.38, 0.07, 0.008, 0.12, 2.1, C.wood);
        box(x + 0.042, -hd + 0.388, 0.016, 0.02, 0.95, 1.2, C.brass);
      }
      box(-hw + 0.1, -hd + 0.03, w - 0.2, 0.35, 1.98, 2.2, C.wood);
      box(-hw - 0.015, -hd, w + 0.03, 0.4, 2.2, 2.25, C.wood);
      box(-hw + 0.12, -hd + 0.03, w - 0.24, 0.02, 0.6, 1.9, C.darkwood);
      for (let x = -hw + 0.12; x < hw - 0.15; x += (w - 0.24) / 6) box(x + 0.006, -hd + 0.05, (w - 0.24) / 6 - 0.012, 0.012, 0.62, 1.88, C.wood);
      box(-hw + 0.12, -hd + 0.06, w - 0.24, h - 0.08, 0.26, 0.36, C.wood);
      made(k, 0, -hd + 0.09, hd - 0.04, w - 0.3, 0.35, { cover: '#d8cfbe', throwC: '#8f9b80', drop: 0.11 });
      for (const x of [-hw + 0.2, hw - 0.24]) box(x, hd - 0.1, 0.04, 0.05, 0, 0.27, C.metal);
      box(-hw + 0.2, hd - 0.095, w - 0.4, 0.03, 0.04, 0.07, C.metal);
    },
    /* A rocking chair: bent runners, turned legs, a shaped seat with a tied cushion, spindle back and curved arms. */
    rocker(k) {
      const { el, hw, hd, C, rod, plump, pillow } = k, T = softAt(k), wood = C.wood, x = hw - 0.055;
      const turned = (px, py, z0, z1) => {
        const d = z1 - z0;
        T.lathe([[0.016, z0], [0.02, z0 + d * 0.12], [0.03, z0 + d * 0.2], [0.018, z0 + d * 0.27], [0.027, z0 + d * 0.5], [0.019, z0 + d * 0.76], [0.028, z0 + d * 0.84], [0.018, z0 + d * 0.9], [0.022, z1]], wood, { cx: px, cy: py, sides: 10, mat: 'grain', inkRows: [2, 6] });
      };
      for (const s of [-1, 1]) {
        T.tube(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return [s * x, u * hd, 0.028 + 0.11 * u * u]; }), 0.026, wood, { sides: 10, steps: 28, mat: 'grain', squash: 0.75 });
        turned(s * x, hd - 0.22, 0.06, 0.42); turned(s * x, -hd + 0.25, 0.06, 0.42);
        turned(s * x, hd - 0.22, 0.45, 0.66);
        T.tube([[s * x, -hd + 0.26, 0.42], [s * x, -hd + 0.21, 0.75], [s * x, -hd + 0.11, 1.08]], 0.025, wood, { sides: 10, steps: 14, mat: 'grain' });
        T.tube([[s * x, -hd + 0.11, 1.08], [s * x, -hd + 0.095, 1.13]], (t) => 0.03 * (1 - t * 0.7), wood, { sides: 10, steps: 3 });
        T.tube([[s * x, -hd + 0.2, 0.69], [s * (x + 0.012), -0.02, 0.665], [s * (x + 0.008), hd - 0.2, 0.685], [s * (x + 0.002), hd - 0.13, 0.66]], 0.03, wood, { sides: 12, steps: 20, mat: 'grain', squash: 1.5 });
        for (const y of [-0.08, 0.07]) rod([s * x, y, 0.43], [s * x, y, 0.66], 0.011, 0.011, wood);
        rod([s * x, -hd + 0.25, 0.2], [s * x, hd - 0.22, 0.2], 0.012, 0.012, wood);
      }
      rod([-x, hd - 0.22, 0.24], [x, hd - 0.22, 0.24], 0.014, 0.014, wood);
      rod([-x, -hd + 0.25, 0.28], [x, -hd + 0.25, 0.28], 0.012, 0.012, wood);
      T.cushion([0, -0.01, 0.43], [x + 0.025, hd - 0.21, 0.028], wood, { boxy: 0.3, edge: 0.3, mat: 'grain', around: 36, rings: 8 });
      plump(0, 0, 2 * x - 0.04, 2 * hd - 0.48, 0.45, 0.525, /^#/.test(el.fill || '') ? el.fill : '#cdbda0', { seed: 6, puff: 0.2 });
      const bent = (y, z, rise) => [[-x, y, z], [-x * 0.5, y - 0.03, z + rise * 0.6], [0, y - 0.04, z + rise], [x * 0.5, y - 0.03, z + rise * 0.6], [x, y, z]];
      T.tube(bent(-hd + 0.13, 1.02, 0.07), 0.032, wood, { sides: 12, steps: 22, mat: 'grain', squash: 1.8 });
      T.tube(bent(-hd + 0.225, 0.62, 0.015), 0.018, wood, { sides: 10, steps: 18, mat: 'grain' });
      for (let i = -2; i <= 2; i++) {
        const px = i * x * 0.3, b = 1 - (i / 3) ** 2;
        T.tube([[px, -hd + 0.225 - 0.04 * b, 0.62], [px, -hd + 0.175 - 0.05 * b, 0.82], [px, -hd + 0.13 - 0.04 * b, 1.04]], 0.011, wood, { sides: 8, steps: 10, mat: 'grain' });
      }
      pillow(0, -hd + 0.24, 0.51, 2 * x - 0.14, 0.24, 0.09, '#8f9b80', { lean: -0.05, seed: 2 });
    },
    /* An oval dining table on two turned pedestals. */
    ovaltable(k) {
      const { el, hw, hd, C } = k, T = softAt(k), wood = C.wood, dark = C.darkwood;
      const top = el.tall > 0 ? el.tall : 0.75, sy = hd / hw;
      T.lathe([[hw - 0.035, top - 0.055], [hw - 0.008, top - 0.04], [hw, top - 0.02], [hw - 0.004, top - 0.008], [hw - 0.018, top]], wood, { sy, sides: 64, mat: 'grain', inkRows: [1, 4] });
      T.lathe([[hw - 0.11, top - 0.09], [hw - 0.11, top - 0.055]], dark, { sy, sides: 64, inkRows: [0] });
      for (const cx of [-hw * 0.45, hw * 0.45]) {
        const foot = Math.min(0.24, hd * 0.55);
        T.lathe([[foot, 0], [foot, 0.025], [foot * 0.8, 0.045], [0.08, 0.08]], wood, { cx, cy: 0, sides: 32, mat: 'grain', inkRows: [0, 1] });
        T.lathe([[0.08, 0.08], [0.095, 0.16], [0.055, 0.28], [0.085, 0.44], [0.07, 0.54], [0.045, top - 0.15], [0.13, top - 0.09]], wood, { cx, cy: 0, sides: 20, mat: 'grain', inkRows: [2, 4] });
      }
    },
    /* A plain wooden dining chair. Its back is at the lower edge of the plan symbol. */
    chair(k) {
      const { hw, hd, w, h, C, rod, pad } = k, wood = C.wood, top = k.high(0.91);
      const x = hw - 0.035, y = hd - 0.035, seat = Math.min(0.46, top * 0.52);
      for (const sx of [-1, 1]) {
        rod([sx * (x + 0.012), -y - 0.012, 0], [sx * x, -y, seat - 0.035], 0.014, 0.022, wood, { mat: 'grain' });
        rod([sx * x, y + 0.02, 0], [sx * x, y - 0.005, seat], 0.016, 0.022, wood, { mat: 'grain' });
        rod([sx * x, y - 0.005, seat], [sx * (x - 0.008), y + 0.025, top - 0.015], 0.022, 0.017, wood, { mat: 'grain' });
        rod([sx * x, -y, 0.17], [sx * x, y, 0.17], 0.009, 0.009, wood, { mat: 'grain', ink: false }); // the side stretchers
      }
      rod([-x, 0, 0.17], [x, 0, 0.17], 0.009, 0.009, wood, { mat: 'grain', ink: false });
      for (const sy of [-1, 1]) pad(0, sy * (y - 0.002), w - 0.07, 0.022, seat - 0.075, seat - 0.035, wood, { r: 0.006, roll: 0.005, mat: 'grain' });
      pad(0, 0, w, h, seat - 0.035, seat + 0.004, wood, { r: Math.min(0.07, w * 0.16), roll: 0.018, mat: 'grain' });
      pad(0, y + 0.022, w - 0.045, 0.024, top - 0.085, top, wood, { r: 0.01, roll: 0.011, mat: 'grain' });
      pad(0, y + 0.012, w - 0.07, 0.018, top - 0.235, top - 0.185, wood, { r: 0.007, roll: 0.007, mat: 'grain' });
    },
    /* Wooden tables, with the joinery that makes them read as furniture. */
    table(k) {
      const { el, hw, hd, w, h, box, C, rod, round } = k, T = softAt(k), wood = C.wood, dark = C.darkwood;
      const coffee = /coffee/i.test(el.item || ''), top = el.tall > 0 ? el.tall : coffee ? 0.45 : 0.75;
      const leg = (x, y, z1) => T.lathe([[0.016, 0], [0.018, 0.015], [0.016, 0.03], [0.022, z1 * 0.45], [0.032, z1 * 0.72], [0.022, z1 * 0.76], [0.031, z1 * 0.8], [0.034, z1]], wood, { cx: x, cy: y, sides: 12, mat: 'grain', inkRows: [2, 5] });
      if (el.round) {
        const rx = hw, sy = hd / hw;
        T.lathe([[rx - 0.035, top - 0.055], [rx - 0.008, top - 0.04], [rx, top - 0.02], [rx - 0.004, top - 0.008], [rx - 0.018, top]], wood, { sy, sides: 48, mat: 'grain', inkRows: [1, 4] });
        T.lathe([[rx - 0.07, top - 0.07], [rx - 0.07, top - 0.055]], dark, { sy, sides: 48, inkRows: [0] });
        if (coffee) { // a fluted drum on a plinth
          T.lathe([[rx * 0.56, 0], [rx * 0.56, 0.035], [rx * 0.52, 0.05]], dark, { sy, sides: 48, inkRows: [0, 1] });
          T.lathe([[rx * 0.5, 0.05], [rx * 0.5, top - 0.085]], wood, { sy, sides: 144, ribs: 36, flute: 0.045, mat: 'grain', inkRows: [0, 1] });
          T.lathe([[rx * 0.54, top - 0.085], [rx * 0.54, top - 0.07]], dark, { sy, sides: 48, inkRows: [0, 1] });
        } else { // a turned pedestal on four curved feet
          T.lathe([[0.06, 0.12], [0.1, 0.17], [0.065, 0.24], [0.05, 0.3], [0.085, 0.42], [0.075, 0.52], [0.045, top - 0.14], [0.07, top - 0.1], [0.14, top - 0.07]], wood, { sides: 16, mat: 'grain', inkRows: [1, 3, 6] });
          const reach = Math.min(rx, hd) * 0.78;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            T.tube([[dx * 0.05, dy * 0.05, 0.2], [dx * reach * 0.45, dy * reach * 0.45, 0.16], [dx * reach * 0.82, dy * reach * 0.82, 0.04], [dx * reach, dy * reach, 0.03]], (t) => 0.038 - t * 0.012, wood, { sides: 10, steps: 16, mat: 'grain' });
          }
        }
        return;
      }
      // a top of planks with eased edges, an apron with a bead under it, and turned legs
      const n = Math.max(3, Math.round(h / 0.17)), each = h / n;
      for (let i = 0; i < n; i++) k.pad(0, -hd + each * (i + 0.5), w, each - 0.002, top - 0.038, top, wood, { r: 0.008, roll: 0.008, mat: 'grain' });
      const in_ = 0.06, apron = coffee ? 0.085 : 0.09, z = top - 0.038;
      for (const y of [-hd + in_, hd - in_ - 0.022]) { box(-hw + in_, y, w - 2 * in_, 0.022, z - apron, z, wood); box(-hw + in_, y - 0.002, w - 2 * in_, 0.026, z - apron - 0.008, z - apron, dark); }
      for (const x of [-hw + in_, hw - in_ - 0.022]) { box(x, -hd + in_, 0.022, h - 2 * in_, z - apron, z, wood); box(x - 0.002, -hd + in_, 0.026, h - 2 * in_, z - apron - 0.008, z - apron, dark); }
      const lx = hw - in_ - 0.022, ly = hd - in_ - 0.022;
      for (const x of [-lx, lx]) for (const y of [-ly, ly]) { box(x - 0.033, y - 0.033, 0.066, 0.066, z - apron - 0.02, z, wood); leg(x, y, z - apron - 0.02); }
      if (coffee) { // a drawer in the apron and a slatted shelf below, with two books and a bowl
        box(-w * 0.18, hd - in_, w * 0.36, 0.008, z - apron + 0.012, z - 0.012, wood);
        round(0, hd - in_ + 0.014, 0.014, 0.008, z - apron / 2 - 0.012, z - apron / 2 + 0.012, C.brass);
        for (let i = 0; i < 5; i++) box(-lx, -ly + 0.015 + i * ((2 * ly - 0.08) / 4), 2 * lx, 0.05, 0.13, 0.15, wood);
        for (const x of [-lx, lx - 0.02]) box(x, -ly, 0.02, 2 * ly, 0.11, 0.14, wood);
        box(-lx + 0.1, -0.11, 0.3, 0.22, 0.15, 0.18, '#8f9b80'); box(-lx + 0.12, -0.1, 0.26, 0.2, 0.18, 0.205, '#cdbda0');
        T.lathe([[0.04, 0.15], [0.09, 0.2], [0.1, 0.23], [0.088, 0.23], [0.07, 0.19]], '#e9e4da', { cx: lx - 0.2, cy: 0, sides: 24, inkRows: [2], caps: true });
      }
    },
    side(k) {
      const { el, hw, hd, w, h, box, C, rod, round } = k, T = softAt(k), wood = C.wood, dark = C.darkwood;
      const top = el.tall > 0 ? el.tall : 0.55, in_ = 0.035;
      k.pad(0, 0, w, h, top - 0.032, top, wood, { r: 0.015, roll: 0.012, mat: 'grain' });
      box(-hw + in_, -hd + in_, w - 2 * in_, h - 2 * in_, top - 0.17, top - 0.032, wood);
      box(-hw + 0.075, hd - in_, w - 0.15, 0.008, top - 0.155, top - 0.047, wood); // the drawer front
      box(-hw + 0.095, hd - in_ + 0.008, w - 0.19, 0.003, top - 0.138, top - 0.064, dark);
      round(0, hd - in_ + 0.022, 0.016, 0.012, top - 0.116, top - 0.086, C.brass);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const x = sx * (hw - in_ - 0.015), y = sy * (hd - in_ - 0.015);
        box(x - 0.022, y - 0.022, 0.044, 0.044, top - 0.19, top - 0.032, wood);
        rod([x + sx * 0.02, y + sy * 0.02, 0.05], [x, y, top - 0.19], 0.014, 0.023, wood);
        rod([x + sx * 0.025, y + sy * 0.025, 0], [x + sx * 0.02, y + sy * 0.02, 0.05], 0.012, 0.014, C.brass);
      }
      k.pad(0, 0, w - 0.1, h - 0.1, 0.15, 0.172, wood, { r: 0.01, roll: 0.006, mat: 'grain' });
      box(-0.1, -0.07, 0.2, 0.15, 0.172, 0.2, '#8f9b80'); box(-0.09, -0.065, 0.18, 0.14, 0.2, 0.222, '#cdbda0');
    },
    /* ---------- the same mattress on other frames ---------- */
    bedslat(k) { // white wood: square posts, a capped slatted headboard and a lower footboard
      const { hw, hd, w, h, box, C, rod } = k, T = softAt(k), white = '#efece4';
      for (const [y, tall] of [[-hd + 0.04, 1.14], [hd - 0.04, 0.66]]) {
        for (const x of [-hw + 0.035, hw - 0.035]) { box(x - 0.035, y - 0.035, 0.07, 0.07, 0, tall, white); box(x - 0.042, y - 0.042, 0.084, 0.084, tall, tall + 0.02, white); }
        box(-hw + 0.07, y - 0.022, w - 0.14, 0.044, tall - 0.09, tall - 0.02, white);
        box(-hw + 0.07, y - 0.016, w - 0.14, 0.032, 0.3, 0.38, white);
        const n = Math.max(5, Math.round(w / 0.14)), step = (w - 0.14) / n;
        for (let i = 0; i < n; i++) box(-hw + 0.07 + step * i + step * 0.22, y - 0.01, step * 0.56, 0.02, 0.38, tall - 0.09, white);
      }
      for (const x of [-hw + 0.012, hw - 0.052]) box(x, -hd + 0.07, 0.04, h - 0.14, 0.22, 0.4, white);
      made(k, 0, -hd + 0.07, hd - 0.07, w - 0.1, 0.33, { cover: '#d9cfbd', throwC: '#8f9b80' });
    },
    bedpanel(k) { // a plain oak frame with a tall panel headboard, veneer lines and a shadow gap
      const { hw, hd, w, h, box, C } = k;
      box(-hw, -hd, w, 0.06, 0.05, 1.0, C.wood);
      box(-hw - 0.01, -hd - 0.005, w + 0.02, 0.075, 1.0, 1.025, C.wood);
      for (const z of [0.55, 0.78]) box(-hw + 0.03, -hd + 0.06, w - 0.06, 0.003, z, z + 0.006, C.darkwood);
      for (const x of [-hw, hw - 0.045]) box(x, -hd + 0.06, 0.045, h - 0.06, 0.08, 0.4, C.wood);
      box(-hw, hd - 0.045, w, 0.045, 0.08, 0.4, C.wood);
      box(-hw + 0.06, -hd + 0.06, w - 0.12, h - 0.12, 0, 0.08, C.black);
      made(k, 0, -hd + 0.06, hd - 0.06, w - 0.09, 0.32, { cover: '#efe9dc', throwC: '#b98a63' });
    },
    bedstore(k) { // drawers along both sides of the base, with a padded headboard
      const { hw, hd, w, h, box, C, rod, pad } = k;
      pad(0, -hd + 0.05, w, 0.1, 0.05, 1.05, '#b9b2a6', { r: 0.04, roll: 0.05, mat: 'plain' });
      box(-hw + 0.02, -hd + 0.1, w - 0.04, h - 0.1, 0.03, 0.34, '#efece4');
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
        const len = (h - 0.16) / 2, y = -hd + 0.13 + i * len, x = s * (hw - 0.02);
        box(Math.min(x, x + s * 0.016), y + 0.012, 0.016, len - 0.024, 0.06, 0.3, '#f7f5ee');
        rod([x + s * 0.03, y + len * 0.36, 0.24], [x + s * 0.03, y + len * 0.64, 0.24], 0.009, 0.009, C.brass);
        for (const t of [0.38, 0.62]) rod([x + s * 0.012, y + len * t, 0.24], [x + s * 0.03, y + len * t, 0.24], 0.006, 0.006, C.brass);
      }
      made(k, 0, -hd + 0.11, hd - 0.03, w - 0.08, 0.33, { cover: '#9fb0b8' });
    },
    bedmetal(k) { // a black tube frame with hooped ends, spindles and brass knobs
      const { el, hw, hd, w, C, rod, round } = k, T = softAt(k), black = '#2d2b29';
      for (const [y, tall] of [[-hd + 0.04, 1.1], [hd - 0.04, 0.72]]) {
        const x = hw - 0.035;
        for (const s of [-x, x]) { rod([s, y, 0], [s, y, tall - 0.1], 0.022, 0.022, black); T.lathe([[0.012, tall - 0.1], [0.03, tall - 0.07], [0.012, tall - 0.04]], C.brass, { cx: s, cy: y, sides: 10 }); }
        T.tube([[-x, y, tall - 0.14], [-x * 0.9, y, tall - 0.01], [-x * 0.45, y, tall + 0.05], [0, y, tall + 0.07], [x * 0.45, y, tall + 0.05], [x * 0.9, y, tall - 0.01], [x, y, tall - 0.14]], 0.018, black, { sides: 10, steps: 36, dome: false });
        rod([-x, y, 0.42], [x, y, 0.42], 0.016, 0.016, black);
        const n = Math.max(5, Math.round(w / 0.14));
        for (let i = 1; i < n; i++) { const u = -x + (2 * x * i) / n; rod([u, y, 0.42], [u, y, tall - 0.01 + 0.07 * (1 - (u / x) ** 2)], 0.008, 0.008, black); }
      }
      for (const s of [-hw + 0.035, hw - 0.035]) rod([s, -hd + 0.04, 0.32], [s, hd - 0.04, 0.32], 0.022, 0.022, black);
      made(k, 0, -hd + 0.07, hd - 0.07, w - 0.1, 0.33, { cover: '#d9c3a5', throwC: '#8f9b80' });
    },
    bedchannel(k) { // an upholstered frame with a fluted headboard, on splayed oak legs
      const { el, hw, hd, w, h, C, pad, taper, cloth } = k, c = cloth('#b9ab95');
      for (const x of [-hw + 0.08, hw - 0.08]) for (const y of [-hd + 0.08, hd - 0.08]) taper(x, y, 0.13, C.wood);
      pad(0, -hd + 0.035, w, 0.07, 0.13, 1.1, c, { r: 0.02, roll: 0.02, mat: 'plain' });
      const n = Math.max(5, Math.round(w / 0.17)), each = (w - 0.02) / n;
      for (let i = 0; i < n; i++) pad(-hw + 0.01 + (i + 0.5) * each, -hd + 0.09, each - 0.004, 0.065, 0.3, 1.14, c, { r: 0.03, roll: 0.045, mat: 'plain' });
      pad(0, 0.04, w, h - 0.08, 0.13, 0.33, c, { r: 0.05, roll: 0.04, mat: 'plain' });
      made(k, 0, -hd + 0.11, hd - 0.04, w - 0.08, 0.32, { cover: '#efece5', throwC: '#b98a63' });
    },
    bedlow(k) { // a low platform that runs past the mattress, with a slatted headboard
      const { hw, hd, w, h, box, C, rod } = k;
      box(-hw, -hd, w, h, 0.1, 0.19, C.wood);
      box(-hw + 0.12, -hd + 0.12, w - 0.24, h - 0.24, 0, 0.1, C.darkwood);
      for (const x of [-hw + 0.06, hw - 0.1]) box(x, -hd, 0.04, 0.05, 0.19, 0.82, C.wood);
      for (const z of [0.42, 0.54, 0.66, 0.78]) box(-hw + 0.03, -hd + 0.045, w - 0.06, 0.022, z, z + 0.075, C.wood);
      made(k, 0, -hd + 0.09, hd - 0.14, w - 0.16, 0.17, { cover: '#e4dccd', throwC: '#8f9b80', drop: 0.09 });
    },
    /* ---------- more beds, first made for the queen mattress ---------- */
    bedwing(k) { // a tall buttoned headboard with wings that wrap round the pillows, on short oak legs
      const { hw, hd, w, h, C, pad, rod, taper, cloth } = k, c = cloth('#c9bfae');
      for (const x of [-hw + 0.08, hw - 0.08]) for (const y of [-hd + 0.08, hd - 0.08]) taper(x, y, 0.09, C.darkwood);
      pad(0, -hd + 0.06, w - 0.1, 0.09, 0.09, 1.3, c, { r: 0.035, roll: 0.03, mat: 'plain' });
      for (const s of [-1, 1]) pad(s * (hw - 0.035), -hd + 0.14, 0.07, 0.28, 0.09, 1.3, c, { r: 0.03, roll: 0.025, mat: 'plain' });
      const bw = w - 0.16, cols = 5, rows = 3;
      // a button where the padded squares meet
      for (let i = 1; i < cols; i++) for (let j = 1; j < rows; j++) {
        const x = -bw / 2 + (i * bw) / cols, z = 0.6 + (j * 0.66) / rows;
        rod([x, -hd + 0.14, z], [x, -hd + 0.178, z], 0.026, 0.016, lighten(c, 0.62));
      }
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) pad(-bw / 2 + ((i + 0.5) * bw) / cols, -hd + 0.125, bw / cols - 0.006, 0.05, 0.6 + (j * 0.66) / rows, 0.6 + ((j + 1) * 0.66) / rows - 0.006, c, { r: 0.022, roll: 0.022, mat: 'plain' });
      pad(0, 0.06, w - 0.02, h - 0.14, 0.09, 0.37, c, { r: 0.06, roll: 0.035, mat: 'plain' });
      made(k, 0, -hd + 0.15, hd - 0.04, w - 0.12, 0.35, { cover: '#efebe2', throwC: '#8c7f6c' });
    },
    bedarch(k) { // an arched headboard of rounded upright channels
      const { hw, hd, w, h, C, pad, taper, cloth } = k, c = cloth('#8f9b80');
      for (const x of [-hw + 0.1, hw - 0.1]) for (const y of [-hd + 0.1, hd - 0.1]) taper(x, y, 0.08, C.wood);
      const n = 9, each = w / n;
      for (let i = 0; i < n; i++) {
        const x = -hw + (i + 0.5) * each, lean = x / hw, top = 0.86 + 0.5 * Math.sqrt(Math.max(0, 1 - lean * lean));
        pad(x, -hd + 0.06, each - 0.006, 0.09, 0.08, top, c, { r: each * 0.42, roll: 0.04, mat: 'plain' });
      }
      pad(0, 0.05, w, h - 0.12, 0.08, 0.34, c, { r: 0.09, roll: 0.05, mat: 'plain' });
      made(k, 0, -hd + 0.11, hd - 0.04, w - 0.1, 0.32, { cover: '#f0ece3', throwC: '#c7a680' });
    },
    bedcane(k) { // a walnut frame with a curved rail over a woven cane headboard
      const { hw, hd, w, h, box, C, rod, b3, world, taper } = k, T = softAt(k), walnut = '#75533a';
      for (const x of [-hw + 0.045, hw - 0.045]) {
        rod([x, -hd + 0.045, 0], [x, -hd + 0.045, 0.98], 0.03, 0.026, walnut);
        taper(x, hd - 0.07, 0.17, walnut);
      }
      const arc = (x) => 0.98 + 0.17 * Math.sqrt(Math.max(0, 1 - (x / (hw - 0.045)) ** 2));
      const pts = Array.from({ length: 13 }, (_, i) => { const x = (-1 + i / 6) * (hw - 0.045); return [x, -hd + 0.045, arc(x)]; });
      T.tube(pts, 0.028, walnut, { sides: 10, steps: 36, mat: 'grain' });
      box(-hw + 0.06, -hd + 0.035, w - 0.12, 0.022, 0.47, 0.52, walnut);
      // the cane: a pale backing in narrow strips up to the rail, woven with a fine diamond
      const n = 28, each = (w - 0.13) / n;
      for (let i = 0; i < n; i++) { const x = -hw + 0.065 + i * each; box(x, -hd + 0.04, each, 0.012, 0.52, arc(x + each / 2) - 0.015, '#d8bd8e'); }
      const x0 = -hw + 0.09, x1 = hw - 0.09;
      for (const way of [1, -1]) for (let start = x0 - 0.5; start < x1 + 0.5; start += 0.075) {
        let last = null;
        for (let z = 0.53; z < 1.14; z += 0.04) {
          const x = start + way * (z - 0.53), inside = x > x0 && x < x1 && z < arc(x) - 0.03;
          const p = inside ? world(x, -hd + 0.054, z) : null;
          if (p && last) b3.stroke(last, p);
          last = p;
        }
      }
      for (const s of [-1, 1]) box(s > 0 ? hw - 0.06 : -hw + 0.02, -hd + 0.07, 0.04, h - 0.12, 0.17, 0.33, walnut);
      box(-hw + 0.02, hd - 0.075, w - 0.04, 0.04, 0.17, 0.33, walnut);
      made(k, 0, -hd + 0.08, hd - 0.08, w - 0.11, 0.3, { cover: '#efe9dc', throwC: '#a5533a' });
    },
    bedsleigh(k) { // a dark wood sleigh bed, its head and foot curling away from the mattress
      const { hw, hd, w, h, box, C } = k, T = softAt(k), wood = '#5c3b29';
      for (const [end, tall, way] of [[-hd, 1.12, 1], [hd, 0.72, -1]]) {
        const curve = (t) => ({ y: end + way * (0.2 - 0.15 * Math.sin((t * Math.PI) / 2)), z: 0.12 + (tall - 0.12) * t });
        for (let i = 0; i < 8; i++) {
          const a = curve(i / 8), b = curve((i + 1) / 8);
          box(-hw + 0.05, Math.min(a.y, b.y) - 0.02, w - 0.1, Math.abs(a.y - b.y) + 0.04, a.z, b.z, wood);
        }
        const lip = curve(1);
        T.tube([[-hw + 0.015, lip.y - way * 0.012, tall], [0, lip.y - way * 0.012, tall], [hw - 0.015, lip.y - way * 0.012, tall]], 0.045, wood, { sides: 14, steps: 6, mat: 'grain' });
        for (const x of [-hw + 0.04, hw - 0.04]) {
          T.tube([0, 0.25, 0.5, 0.75, 1].map((t) => [x, curve(t).y, curve(t).z]), 0.04, wood, { sides: 10, steps: 24, mat: 'grain' });
          box(x - 0.04, end + way * 0.2 - 0.04, 0.08, 0.08, 0, 0.14, wood);
        }
      }
      for (const s of [-1, 1]) box(s > 0 ? hw - 0.07 : -hw + 0.02, -hd + 0.2, 0.05, h - 0.4, 0.16, 0.42, wood);
      made(k, 0, -hd + 0.21, hd - 0.21, w - 0.13, 0.34, { cover: '#efe9dc', throwC: '#8d3428' });
    },
    bedcanopy(k) { // four slim black posts joined round the top, with a low linen headboard
      const { hw, hd, w, h, rod, pad, cloth } = k, black = '#2d2b29', x = hw - 0.02, y = hd - 0.02, top = 2.05;
      for (const [a, b] of [[-x, -y], [x, -y], [x, y], [-x, y]]) rod([a, b, 0], [a, b, top], 0.018, 0.018, black);
      for (const z of [0.3, top]) {
        for (const a of [-x, x]) rod([a, -y, z], [a, y, z], 0.016, 0.016, black);
        for (const b of [-y, y]) rod([-x, b, z], [x, b, z], 0.016, 0.016, black);
      }
      pad(0, -hd + 0.08, w - 0.12, 0.07, 0.42, 1.0, cloth('#d8cebd'), { r: 0.03, roll: 0.04, mat: 'plain' });
      made(k, 0, -hd + 0.12, hd - 0.05, w - 0.09, 0.3, { cover: '#f0ece3', throwC: '#3f5c7a' });
    },
    bedcloud(k) { // a low, deep bed rounded on every edge, its headboard two plump cushions
      const { hw, hd, w, h, C, pad, cloth } = k, c = cloth('#e3ded3');
      pad(0, 0.03, w - 0.14, h - 0.2, 0, 0.05, C.black, { r: 0.01, roll: 0.004, mat: 'plain' });
      pad(0, 0.02, w + 0.04, h - 0.06, 0.04, 0.34, c, { r: 0.16, roll: 0.11, mat: 'plain' });
      pad(0, -hd + 0.09, w + 0.04, 0.16, 0.06, 0.6, c, { r: 0.07, roll: 0.07, mat: 'plain' });
      for (const s of [-1, 1]) pad(s * (w / 4 + 0.005), -hd + 0.135, w / 2 + 0.005, 0.2, 0.46, 1.0, c, { r: 0.09, roll: 0.13, mat: 'plain' });
      made(k, 0, -hd + 0.23, hd - 0.1, w - 0.16, 0.31, { cover: '#efebe2', throwC: '#b9a991', drop: 0.1 });
    },
    /* ---------- beds made for the king mattress; each names its parts, so each takes its own colour ---------- */
    bedchester(k) { // a deep diamond-tufted headboard with a rolled top, buttons and brass nailheads
      const { hw, hd, w, h, C, rod, pad, taper, cloth, b3, world, normal } = k, T = softAt(k), area = areaIn(b3);
      const c = cloth('#4f6457'), y0 = -hd + 0.075, face = y0 + 0.045, zc = 0.98, hx = hw - 0.095, hz = 0.45;
      const across = 8, step = (2 * hx) / across, rise = 0.15;
      area('Legs', () => { for (const x of [-hw + 0.09, hw - 0.09]) for (const y of [-hd + 0.09, hd - 0.09]) taper(x, y, 0.1, C.darkwood); });
      area('Headboard', () => {
        pad(0, y0, 2 * hx + 0.06, 0.09, 0.1, zc + hz + 0.02, c, { r: 0.02, roll: 0.012, mat: 'plain' });
        // each diamond swells from its seams, so the light picks out the tufting
        for (let j = 0; j < 5; j++) for (let i = 0; i <= across; i++) {
          const x = -hx + (i + (j % 2) * 0.5) * step, z = zc - hz + rise * (j + 1);
          const rings = [[1, 0], [0.8, 0.02], [0.45, 0.033], [0.08, 0.037]].map(([size, out]) => [[1, 0], [0.5, 0.5], [0, 1], [-0.5, 0.5], [-1, 0], [-0.5, -0.5], [0, -1], [0.5, -0.5]].map(([u, v]) => {
            // a diamond cut off at the edge of the panel
            const px = Math.max(-hx, Math.min(hx, x + (u * size * step) / 2)), pz = z + v * size * rise;
            const lean = out ? (1 - size) * 0.7 : 0.75;
            return { p: world(px, face + out, pz), n: normal(u * (1 - lean), 1, v * (1 - lean)) };
          }));
          b3.loft(rings, c, { inked: [0], caps: true });
        }
        // the rolled top and the two rolled sides
        T.tube([[-hw + 0.055, y0 + 0.03, zc + hz + 0.02], [0, y0 + 0.03, zc + hz + 0.032], [hw - 0.055, y0 + 0.03, zc + hz + 0.02]], 0.062, c, { sides: 18, steps: 24 });
        for (const s of [-1, 1]) T.tube([[s * (hw - 0.05), y0 + 0.03, 0.1], [s * (hw - 0.05), y0 + 0.03, zc + hz + 0.02]], 0.05, c, { sides: 16, steps: 8 });
      });
      area('Buttons', () => {
        for (let j = 0; j < 5; j++) for (let i = 0; i < across; i++) {
          const x = -hx + (i + 0.5 + (j % 2) * 0.5) * step, z = zc - hz + rise * (j + 1);
          if (x < hx - 0.05) rod([x, face - 0.004, z], [x, face + 0.022, z], 0.024, 0.014, lighten(c, 0.8));
        }
      });
      area('Nailheads', () => {
        const nail = (x, y, z, along) => rod([x, y, z], along ? [x + along * 0.01, y, z] : [x, y + 0.01, z], 0.009, 0.005, C.brass);
        for (let z = 0.14; z < zc + hz; z += 0.045) for (const s of [-1, 1]) nail(s * (hw - 0.05), y0 + 0.078, z);
        for (let x = -hw + 0.06; x <= hw - 0.05; x += 0.045) nail(x, hd - 0.012, 0.13);
        for (let y = -hd + 0.16; y < hd - 0.03; y += 0.045) for (const s of [-1, 1]) nail(s * (hw - 0.012), y, 0.13, s);
      });
      area('Frame', () => pad(0, 0.04, w - 0.03, h - 0.1, 0.1, 0.36, c, { r: 0.05, roll: 0.03, mat: 'plain' }));
      made(k, 0, -hd + 0.15, hd - 0.04, w - 0.12, 0.34, { cover: '#f0ece3', throwC: '#c7a680' });
    },
    bedshaker(k) { // solid walnut: square posts, framed panels at head and foot, a moulded cap, turned feet
      const { hw, hd, w, h, box, C, rod } = k, T = softAt(k), area = areaIn(k.b3), wood = '#75533a', inset = '#805c41';
      for (const [y, tall, way] of [[-hd + 0.05, 1.22, 1], [hd - 0.05, 0.62, -1]]) {
        area('Posts and rails', () => {
          for (const x of [-hw + 0.045, hw - 0.045]) box(x - 0.045, y - 0.045, 0.09, 0.09, 0.1, tall, wood);
          for (const [a, b] of [[0.22, 0.34], [tall - 0.14, tall - 0.04]]) box(-hw + 0.09, y - 0.025, w - 0.18, 0.05, a, b, wood);
          const n = tall > 1 ? 3 : 2, each = (w - 0.18) / n;
          for (let i = 1; i < n; i++) box(-hw + 0.09 + i * each - 0.035, y - 0.025, 0.07, 0.05, 0.34, tall - 0.14, wood);
        });
        area('Panels', () => {
          const n = tall > 1 ? 3 : 2, each = (w - 0.18) / n;
          for (let i = 0; i < n; i++) {
            const x = -hw + 0.09 + i * each + (i ? 0.035 : 0), wide = each - (i ? 0.035 : 0) - (i < n - 1 ? 0.035 : 0);
            box(x, y - 0.01, wide, 0.02, 0.34, tall - 0.14, inset);
            // the small moulding that holds each panel
            for (const s of [x, x + wide - 0.014]) box(s, y + way * 0.01 - 0.007, 0.014, 0.014, 0.34, tall - 0.14, inset);
            for (const z of [0.34, tall - 0.154]) box(x, y + way * 0.01 - 0.007, wide, 0.014, z, z + 0.014, inset);
          }
        });
        area('Cap moulding', () => {
          box(-hw, y - 0.045, w, 0.09, tall, tall + 0.018, wood);
          box(-hw - 0.012, y - 0.057, w + 0.024, 0.114, tall + 0.018, tall + 0.045, wood);
        });
        area('Feet', () => { for (const x of [-hw + 0.045, hw - 0.045]) T.lathe([[0.022, 0], [0.042, 0.018], [0.048, 0.045], [0.034, 0.075], [0.046, 0.088], [0.046, 0.1]], wood, { cx: x, cy: y, sides: 20, mat: 'grain', inkRows: [1, 3] }); });
      }
      area('Side rails', () => { for (const x of [-hw + 0.02, hw - 0.06]) { box(x, -hd + 0.095, 0.04, h - 0.19, 0.2, 0.38, wood); box(x - 0.006, -hd + 0.095, 0.052, h - 0.19, 0.38, 0.395, wood); } });
      made(k, 0, -hd + 0.09, hd - 0.09, w - 0.13, 0.32, { cover: '#efe9dc', throwC: '#3f5c7a' });
    },
    bedreed(k) { // a reeded oak headboard with a ledge along it for a lamp, books and a vase
      const { hw, hd, w, h, box, C, rod } = k, T = softAt(k), area = areaIn(k.b3);
      area('Headboard', () => {
        box(-hw, -hd, w, 0.05, 0.08, 1.02, C.wood);
        const n = Math.round(w / 0.032), each = w / n;
        for (let i = 0; i < n; i++) T.tube([[-hw + (i + 0.5) * each, -hd + 0.055, 0.3], [-hw + (i + 0.5) * each, -hd + 0.055, 1.02]], each * 0.46, C.wood, { sides: 8, steps: 2, mat: 'grain', dome: false });
      });
      area('Ledge', () => box(-hw, -hd, w, 0.17, 1.02, 1.05, C.wood));
      area('Books', () => {
        let x = -hw + 0.1;
        for (const [t, tall, col] of [[0.034, 0.2, '#8d3428'], [0.026, 0.17, '#3f5c7a'], [0.04, 0.215, '#d8cebd'], [0.022, 0.16, '#46694f']]) {
          box(x, -hd + 0.035, t - 0.003, 0.11, 1.05, 1.05 + tall, col);
          box(x + 0.004, -hd + 0.146, t - 0.011, 0.002, 1.05 + tall * 0.75, 1.05 + tall * 0.8, '#e6dfd0');
          x += t;
        }
      });
      area('Vase and stems', () => {
        const vx = hw - 0.16;
        T.lathe([[0.03, 1.05], [0.058, 1.09], [0.056, 1.14], [0.024, 1.19], [0.022, 1.22], [0.03, 1.232]], '#e6dfd0', { cx: vx, cy: -hd + 0.09, sides: 24, inkRows: [0, 4] });
        for (const [dx, dz] of [[-0.09, 0.24], [0.01, 0.3], [0.08, 0.21]]) {
          T.tube([[vx, -hd + 0.09, 1.2], [vx + dx * 0.4, -hd + 0.09, 1.2 + dz * 0.6], [vx + dx, -hd + 0.09, 1.2 + dz]], 0.003, '#6f8260', { sides: 5, steps: 10 });
          for (let i = 0; i < 7; i++) T.lathe([0, 0.01, 0.024].map((up, m) => [m === 1 ? 0.011 : 0.002, 1.2 + dz * (0.35 + i * 0.1) + up]), '#77825f', { cx: vx + dx * (0.35 + i * 0.1) + (i % 2 ? 0.012 : -0.012), cy: -hd + 0.09, sides: 6 });
        }
      });
      area('Lamp', () => {
        const lx = hw - 0.4;
        rod([lx, -hd + 0.09, 1.05], [lx, -hd + 0.09, 1.065], 0.06, 0.055, C.brass);
        rod([lx, -hd + 0.09, 1.065], [lx, -hd + 0.09, 1.21], 0.008, 0.008, C.brass);
        rod([lx, -hd + 0.09, 1.19], [lx, -hd + 0.09, 1.31], 0.085, 0.055, '#f2ede4');
      });
      area('Frame', () => {
        for (const x of [-hw, hw - 0.05]) box(x, -hd + 0.05, 0.05, h - 0.05, 0.1, 0.34, C.wood);
        box(-hw + 0.05, hd - 0.05, w - 0.1, 0.05, 0.1, 0.34, C.wood);
      });
      area('Plinth', () => box(-hw + 0.09, -hd + 0.09, w - 0.18, h - 0.18, 0, 0.1, C.black));
      made(k, 0, -hd + 0.19, hd - 0.06, w - 0.11, 0.3, { cover: '#efebe2', throwC: '#8f9b80' });
    },
    bedleather(k) { // cognac leather rolls stitched across a black steel frame
      const { hw, hd, w, h, rod, pad, cloth, b3, world } = k, T = softAt(k), area = areaIn(b3), steel = '#2d2b29', c = cloth('#a4673d');
      area('Steel frame', () => {
        for (const x of [-hw + 0.02, hw - 0.02]) {
          rod([x, -hd + 0.03, 0], [x, -hd + 0.03, 1.2], 0.018, 0.018, steel);
          rod([x, hd - 0.04, 0], [x, hd - 0.04, 0.32], 0.018, 0.018, steel);
          rod([x, -hd + 0.03, 0.17], [x, hd - 0.04, 0.17], 0.015, 0.015, steel);
        }
        for (const [y, z] of [[-hd + 0.03, 1.2], [-hd + 0.03, 0.46], [hd - 0.04, 0.17]]) rod([-hw + 0.02, y, z], [hw - 0.02, y, z], 0.015, 0.015, steel);
      });
      area('Leather headboard', () => {
        for (let j = 0; j < 4; j++) {
          const z0 = 0.49 + j * 0.172;
          for (const s of [-1, 1]) {
            const x = s * (hw / 2 - 0.02), wide = hw - 0.07;
            pad(x, -hd + 0.075, wide, 0.09, z0, z0 + 0.166, c, { r: 0.05, roll: 0.06, mat: 'leather' });
            // two rows of stitching along each roll
            for (const dz of [0.035, 0.131]) for (let u = x - wide / 2 + 0.04; u < x + wide / 2 - 0.05; u += 0.028) b3.stroke(world(u, -hd + 0.122, z0 + dz), world(u + 0.014, -hd + 0.122, z0 + dz));
          }
        }
      });
      area('Straps', () => {
        for (const x of [-hw * 0.55, 0, hw * 0.55]) {
          pad(x, -hd + 0.035, 0.05, 0.02, 0.46, 1.23, '#7d4a2b', { r: 0.006, roll: 0.004, mat: 'leather' });
          T.tube([[x, -hd + 0.015, 1.215], [x, -hd + 0.06, 1.225]], 0.008, '#b3945c', { sides: 8, steps: 2 });
        }
      });
      area('Leather base', () => pad(0, 0.03, w - 0.08, h - 0.12, 0.17, 0.34, c, { r: 0.04, roll: 0.025, mat: 'leather' }));
      made(k, 0, -hd + 0.13, hd - 0.06, w - 0.12, 0.32, { cover: '#f0ece3', throwC: '#454440' });
    },
    /* ---------- beds first made for the double mattress ---------- */
    bedbrass(k) { // an antique brass bed: curved top rails, collared spindles, ball finials and castors
      const { hw, hd, w, h, rod, pad } = k, T = softAt(k), area = areaIn(k.b3), brass = '#b3945c', x = hw - 0.04;
      for (const [y, tall] of [[-hd + 0.045, 1.2], [hd - 0.045, 0.82]]) {
        const top = (u) => tall - 0.05 + 0.13 * Math.cos((u / x) * Math.PI / 2) ** 2;
        area('Posts', () => { for (const s of [-x, x]) rod([s, y, 0.07], [s, y, tall], 0.026, 0.026, brass); });
        area('Rails', () => {
          T.tube(Array.from({ length: 17 }, (_, i) => { const u = -x + (i * x) / 8; return [u, y, top(u)]; }), 0.019, brass, { sides: 12, steps: 48, dome: false });
          for (const z of [tall - 0.14, 0.46]) rod([-x, y, z], [x, y, z], 0.013, 0.013, brass);
        });
        area('Spindles', () => {
          const n = Math.max(7, Math.round(w / 0.14));
          for (let i = 1; i < n; i++) {
            const u = -x + (2 * x * i) / n, up = top(u);
            rod([u, y, 0.46], [u, y, up], 0.008, 0.008, brass);
            T.lathe([[0.008, tall - 0.165], [0.018, tall - 0.14], [0.008, tall - 0.115]], brass, { cx: u, cy: y, sides: 10 });
            T.lathe([[0.008, 0.62], [0.015, 0.64], [0.008, 0.66]], brass, { cx: u, cy: y, sides: 10 });
          }
        });
        area('Finials and collars', () => {
          for (const s of [-x, x]) {
            T.lathe([[0.027, tall], [0.04, tall + 0.012], [0.016, tall + 0.028], [0.038, tall + 0.052], [0.043, tall + 0.075], [0.03, tall + 0.096], [0.002, tall + 0.105]], brass, { cx: s, cy: y, sides: 24, inkRows: [1] });
            for (const z of [0.3, 0.46, tall - 0.14]) T.lathe([[0.027, z - 0.028], [0.037, z - 0.012], [0.037, z + 0.012], [0.027, z + 0.028]], brass, { cx: s, cy: y, sides: 20, inkRows: [1, 2] });
          }
        });
        area('Castors', () => { for (const s of [-x, x]) { rod([s - 0.012, y, 0.03], [s + 0.012, y, 0.03], 0.03, 0.03, '#2d2b29'); rod([s, y, 0.045], [s, y, 0.075], 0.016, 0.022, brass); } });
      }
      area('Side rails', () => { for (const s of [-x, x]) rod([s, -hd + 0.045, 0.3], [s, hd - 0.045, 0.3], 0.022, 0.022, brass); });
      area('Box spring', () => k.pad(0, 0, w - 0.13, h - 0.17, 0.2, 0.31, '#e3ddd0', { r: 0.03, roll: 0.012, mat: 'plain' }));
      made(k, 0, -hd + 0.08, hd - 0.08, w - 0.12, 0.31, { cover: '#f2eee5', throwC: '#8c6f6a' });
    },
    bedspindle(k) { // a turned cherry bed: bobbin posts and spindles under rounded rails
      const { hw, hd, w, h, box, C } = k, T = softAt(k), area = areaIn(k.b3), wood = '#96543a', x = hw - 0.045;
      // beads turned one after another between two heights
      const turned = (cx, cy, z0, z1, thin, fat) => {
        const n = Math.max(2, Math.round((z1 - z0) / (fat * 2.1))), each = (z1 - z0) / n, profile = [[thin, z0]];
        for (let i = 0; i < n; i++) for (const [t, r] of [[0.18, 0.78], [0.5, 1], [0.82, 0.78], [1, 0]]) profile.push([r ? fat * r : thin, z0 + each * (i + t)]);
        T.lathe(profile, wood, { cx, cy, sides: 18, mat: 'grain' });
      };
      for (const [y, tall] of [[-hd + 0.05, 1.12], [hd - 0.05, 0.74]]) {
        area('Posts', () => {
          for (const s of [-x, x]) {
            box(s - 0.036, y - 0.036, 0.072, 0.072, 0.2, 0.38, wood);
            turned(s, y, 0.04, 0.2, 0.02, 0.036); turned(s, y, 0.38, tall - 0.04, 0.02, 0.035);
            T.lathe([[0.02, 0], [0.03, 0.025], [0.02, 0.04]], wood, { cx: s, cy: y, sides: 18, mat: 'grain' });
            T.lathe([[0.022, tall - 0.04], [0.042, tall - 0.022], [0.026, tall], [0.04, tall + 0.03], [0.036, tall + 0.055], [0.002, tall + 0.075]], wood, { cx: s, cy: y, sides: 24, mat: 'grain', inkRows: [1] });
          }
        });
        area('Rails', () => {
          for (const z of [0.46, tall - 0.11]) T.tube([[-x, y, z], [0, y, z], [x, y, z]], 0.024, wood, { sides: 14, steps: 4, mat: 'grain' });
        });
        area('Spindles', () => {
          const n = Math.max(7, Math.round(w / 0.125));
          for (let i = 1; i < n; i++) turned(-x + (2 * x * i) / n, y, 0.48, tall - 0.13, 0.008, 0.019);
        });
      }
      area('Side rails', () => { for (const s of [-hw + 0.03, hw - 0.07]) box(s, -hd + 0.085, 0.04, h - 0.17, 0.22, 0.36, wood); });
      area('Box spring', () => k.pad(0, 0, w - 0.13, h - 0.17, 0.2, 0.31, '#e3ddd0', { r: 0.03, roll: 0.012, mat: 'plain' }));
      made(k, 0, -hd + 0.09, hd - 0.09, w - 0.12, 0.31, { cover: '#efe9dc', throwC: '#46694f' });
    },
    bedrattan(k) { // an arched rattan headboard with spokes fanning out like a sunrise, over a reeded base
      const { hw, hd, w, h, box, rod, taper } = k, T = softAt(k), area = areaIn(k.b3), cane = '#c4945c', bind = '#8f6437';
      const y = -hd + 0.045, base = 0.42, rise = 0.86, rx = hw - 0.035;
      const arch = (size, t) => [-Math.cos(t * Math.PI) * rx * size, y, base + Math.sin(t * Math.PI) * rise * size];
      const curve = (size) => [[-rx * size, y, size === 1 ? 0 : base], ...Array.from({ length: 25 }, (_, i) => arch(size, i / 24)), [rx * size, y, size === 1 ? 0 : base]];
      area('Arched frame', () => {
        T.tube(curve(1), 0.028, cane, { sides: 14, steps: 90, mat: 'grain' });
        T.tube(curve(0.89), 0.015, cane, { sides: 10, steps: 80, mat: 'grain' });
        T.tube([[-rx, y, base], [0, y, base], [rx, y, base]], 0.022, cane, { sides: 12, steps: 4, mat: 'grain' });
      });
      area('Spokes', () => {
        T.tube(curve(0.3), 0.014, cane, { sides: 10, steps: 40, mat: 'grain' });
        for (let i = 1; i < 16; i++) rod(arch(0.3, i / 16), arch(0.89, i / 16), 0.009, 0.009, cane);
      });
      area('Bindings', () => {
        // the wraps of peel that tie each piece to the next
        const wrap = (p, r) => T.lathe([[r * 0.7, p[2] - 0.022], [r, p[2] - 0.012], [r, p[2] + 0.012], [r * 0.7, p[2] + 0.022]], bind, { cx: p[0], cy: p[1], sides: 12, inkRows: [1, 2] });
        for (const s of [-rx, rx]) for (const z of [0.2, base, base + 0.09]) wrap([s, y, z], 0.036);
        for (let i = 2; i < 16; i += 2) { const p = arch(0.945, i / 16); rod([p[0], y - 0.022, p[2]], [p[0], y + 0.022, p[2]], 0.02, 0.02, bind); }
      });
      area('Base', () => {
        box(-hw + 0.03, -hd + 0.08, w - 0.06, h - 0.11, 0.14, 0.32, cane);
        const reed = (a, b) => T.tube([[a, b, 0.15], [a, b, 0.315]], 0.011, cane, { sides: 7, steps: 2, mat: 'grain', dome: false });
        for (let u = -hw + 0.045; u < hw - 0.04; u += 0.026) reed(u, hd - 0.028);
        for (let v = -hd + 0.1; v < hd - 0.04; v += 0.026) for (const s of [-hw + 0.028, hw - 0.028]) reed(s, v);
        for (const z of [0.145, 0.32]) {
          T.tube([[-hw + 0.025, -hd + 0.08, z], [-hw + 0.025, hd - 0.025, z]], 0.017, bind, { sides: 10, steps: 2 });
          T.tube([[hw - 0.025, -hd + 0.08, z], [hw - 0.025, hd - 0.025, z]], 0.017, bind, { sides: 10, steps: 2 });
          T.tube([[-hw + 0.025, hd - 0.025, z], [hw - 0.025, hd - 0.025, z]], 0.017, bind, { sides: 10, steps: 2 });
        }
      });
      area('Legs', () => { for (const a of [-hw + 0.09, hw - 0.09]) for (const b of [-hd + 0.14, hd - 0.1]) taper(a, b, 0.14, bind); });
      made(k, 0, -hd + 0.09, hd - 0.05, w - 0.1, 0.31, { cover: '#efebe2', throwC: '#a5533a' });
    },
    bedscallop(k) { // a scalloped upholstered headboard edged in piping, with a gathered skirt to the floor
      const { hw, hd, w, h, cloth, pad, b3, world, normal } = k, T = softAt(k), area = areaIn(b3), c = cloth('#c99f9a'), piping = lighten(c, 0.7);
      const n = 5, each = w / n, back = -hd + 0.01, front = -hd + 0.1;
      const crest = (i) => 1.0 + 0.16 * Math.sin(((i + 0.5) / n) * Math.PI);
      const edge = (i) => Array.from({ length: 13 }, (_, j) => { const a = Math.PI * (1 - j / 12); return [-hw + (i + 0.5) * each + Math.cos(a) * each / 2, crest(i) + Math.sin(a) * each * 0.34]; });
      area('Headboard', () => {
        for (let i = 0; i < n; i++) {
          const x0 = -hw + i * each, outline = [[x0, 0.08], ...edge(i), [x0 + each, 0.08]];
          const face = (y, way) => outline.map(([x, z]) => ({ p: world(x, y, z), n: normal(0, way, 0) }));
          b3.loft([face(back, -1), face(front, 1)], c, { inked: [], caps: true });
        }
      });
      area('Piping', () => {
        for (const y of [back + 0.008, front]) {
          for (let i = 0; i < n; i++) T.tube(edge(i).map(([x, z]) => [x, y, z]), 0.01, piping, { sides: 8, steps: 36 });
          T.tube([[-hw, y, 0.1], [-hw, y, crest(0)]], 0.01, piping, { sides: 8, steps: 2 });
          T.tube([[hw, y, 0.1], [hw, y, crest(n - 1)]], 0.01, piping, { sides: 8, steps: 2 });
        }
        // the seams between one scallop and the next
        for (let i = 1; i < n; i++) T.tube([[-hw + i * each, front, 0.36], [-hw + i * each, front, Math.min(crest(i - 1), crest(i))]], 0.007, piping, { sides: 6, steps: 2 });
      });
      area('Skirt', () => {
        const fold = (a, b, i) => T.tube([[a, b, 0.008], [a, b, 0.15], [a, b, 0.29]], i % 2 ? 0.02 : 0.026, c, { sides: 8, steps: 4, dome: false });
        let i = 0;
        for (let v = front + 0.03; v < hd - 0.04; v += 0.036, i++) for (const s of [-hw + 0.035, hw - 0.035]) fold(s, v, i);
        for (let u = -hw + 0.035; u <= hw - 0.03; u += 0.036, i++) fold(u, hd - 0.035, i);
      });
      area('Base', () => pad(0, 0.05, w - 0.03, h - 0.11, 0.27, 0.35, c, { r: 0.04, roll: 0.02, mat: 'plain' }));
      made(k, 0, -hd + 0.11, hd - 0.04, w - 0.09, 0.33, { cover: '#f3efe7', throwC: '#8f9b80' });
    },
    /* ---------- stools and ottomans ---------- */
    tuftround(k) { tufted(k, { c: '#cdbda0', legs: k.C.wood }); },
    tuftvelvet(k) { tufted(k, { c: '#3f6355', legs: k.C.brass }); },
    tuftbench(k) {
      const { hw, hd, C, pad, taper, cloth } = k, T = softAt(k), c = cloth('#d8cebd');
      for (const x of [-hw + 0.07, hw - 0.07]) for (const y of [-hd + 0.07, hd - 0.07]) taper(x, y, 0.22, C.wood);
      pad(0, 0, 2 * hw, 2 * hd, 0.21, 0.34, c, { r: 0.05, roll: 0.02, mat: 'plain' });
      const cols = Math.max(2, Math.round(hw / 0.14)), buttons = [];
      for (let i = 1; i <= cols; i++) buttons.push([-hw + (2 * hw * i) / (cols + 1), 0]);
      T.cushion([0, 0, 0.39], [hw, hd, 0.065], c, { boxy: 0.2, edge: 0.5, around: 56, rings: 14, shape: (x, y, z) => [x, y, z > 0 ? z * dents(x, y, buttons) : z] });
      for (const [x, y] of buttons) T.lathe([[0.022, 0.418], [0.018, 0.434], [0.002, 0.442]], '#8d7f66', { cx: x, cy: y, sides: 12, inkRows: [0] });
    },
    storeotto(k) {
      const { hw, hd, C, box, pad, plump, taper, cloth, rod } = k, c = cloth('#8f9b80');
      for (const x of [-hw + 0.07, hw - 0.07]) for (const y of [-hd + 0.07, hd - 0.07]) taper(x, y, 0.1, C.wood);
      pad(0, 0, 2 * hw, 2 * hd, 0.09, 0.34, c, { r: 0.05, roll: 0.02, mat: 'plain' });
      plump(0, 0, 2 * hw + 0.015, 2 * hd + 0.015, 0.345, 0.45, c, { seed: 5, puff: 0.12 });
      rod([-0.06, hd + 0.012, 0.32], [0.06, hd + 0.012, 0.32], 0.011, 0.011, C.darkwood);
    },
    knitpouf(k) {
      const { hw, el } = k, T = softAt(k), c = /^#/.test(el.fill || '') ? el.fill : '#d8cebd', r = hw;
      const profile = [[r * 0.62, 0], [r * 0.9, 0.035], [r, 0.12], [r * 0.98, 0.24], [r * 0.82, 0.32], [r * 0.45, 0.355], [r * 0.06, 0.34]];
      T.lathe(profile, c, { sides: 96, ribs: 24, flute: 0.035, inkRows: [1, 5] });
    },
    saddlestool(k) {
      const { hw, hd, C, rod } = k, T = softAt(k), seat = 0.64;
      T.cushion([0, 0, seat], [hw, hd, 0.03], C.wood, { boxy: 0.45, edge: 0.35, mat: 'grain', around: 40, rings: 8, shape: (x, y, z) => [x, y, z + 0.045 * (x / hw) ** 2] });
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) rod([sx * (hw - 0.015), sy * (hd - 0.012), 0], [sx * (hw - 0.07), sy * (hd - 0.07), seat - 0.01], 0.019, 0.024, C.wood);
      for (const [z, t] of [[0.17, 0.27], [0.45, 0.7]]) for (const s of [-1, 1]) {
        const x = hw - 0.015 - 0.055 * t, y = hd - 0.012 - 0.058 * t;
        if (z < 0.3 || s < 0) rod([-x, s * y, z], [x, s * y, z], 0.012, 0.012, C.wood);
        if (z > 0.3 || s < 0) rod([s * x, -y, z + 0.06], [s * x, y, z + 0.06], 0.011, 0.011, C.wood);
      }
    },
    /* A counter stool: a round padded seat, a curved padded back and splayed brass legs with a foot ring. */
    creamstool(k) {
      const { el, hw, hd, C, rod, cloth } = k, T = softAt(k), c = cloth('#e4ddce'), r = Math.min(hw, hd) * 0.9, seat = 0.66;
      for (const a of [45, 135, 225, 315].map((d) => (d * Math.PI) / 180)) rod([Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08, 0], [Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, seat - 0.03], 0.012, 0.018, C.brass);
      T.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, 0.22]; }), 0.01, C.brass, { sides: 8, steps: 48, dome: false });
      T.lathe([[r * 0.8, seat - 0.045], [r * 0.86, seat - 0.02], [r * 0.82, seat - 0.005]], C.darkwood, { sides: 36, mat: 'grain', inkRows: [1] });
      T.lathe([[r * 0.86, seat - 0.005], [r, seat + 0.018], [r * 0.98, seat + 0.05], [r * 0.82, seat + 0.072], [r * 0.4, seat + 0.082], [0.004, seat + 0.084]], c, { sides: 36, inkRows: [1] });
      for (const s of [-1, 1]) rod([s * r * 0.62, -r * 0.6, seat - 0.03], [s * r * 0.66, -r * 0.82, seat + 0.27], 0.01, 0.01, C.brass);
      const arc = (z) => [-62, -35, -12, 0, 12, 35, 62].map((d) => { const a = ((d - 90) * Math.PI) / 180; return [Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, z]; });
      T.wall(arc(0), () => ({ z0: seat + 0.19, z1: seat + 0.34, thick: 0.05 }), c, { steps: 28, soft: 0.6 });
    },
    /* A styling chair: a chrome foot and pump, a padded seat and curved back, armrests, headrest and footplate. */
    salon(k) {
      const { el, hw, hd, C, rod, plump, pad, pillow, box } = k, T = softAt(k), black = '#2a2927', chrome = '#cfd2d4';
      const leather = /^#/.test(el.fill || '') ? el.fill : black;
      T.lathe([[0.27, 0], [0.275, 0.018], [0.24, 0.035], [0.1, 0.06], [0.06, 0.09]], chrome, { sides: 40, inkRows: [1, 3] });
      T.lathe([[0.048, 0.08], [0.048, 0.24], [0.034, 0.25], [0.034, 0.4], [0.07, 0.42]], chrome, { sides: 20, inkRows: [1, 3] });
      rod([0.04, 0, 0.14], [0.22, -0.05, 0.11], 0.012, 0.012, chrome); // the pump pedal
      pad(0, 0.02, 0.5, 0.48, 0.42, 0.47, black, { r: 0.06, roll: 0.02, mat: 'plain' });
      plump(0, 0.035, 0.46, 0.45, 0.465, 0.57, leather, { seed: 2, puff: 0.16 });
      pillow(0, -0.235, 0.55, 0.46, 0.46, 0.14, leather, { lean: -0.1 });
      for (const x of [-0.07, 0.07]) rod([x, -0.3, 0.94], [x, -0.32, 1.08], 0.009, 0.009, chrome);
      T.tube([[-0.12, -0.32, 1.12], [0.12, -0.32, 1.12]], 0.055, leather, { sides: 18, steps: 6 });
      for (const s of [-1, 1]) {
        T.tube([[s * 0.27, -0.2, 0.5], [s * 0.29, -0.19, 0.66], [s * 0.29, 0.02, 0.7], [s * 0.29, 0.2, 0.66], [s * 0.26, 0.2, 0.48]], 0.016, chrome, { sides: 10, steps: 30 });
        T.tube([[s * 0.29, -0.14, 0.715], [s * 0.29, 0.14, 0.71]], 0.036, leather, { sides: 14, steps: 6, squash: 1.3 });
      }
      for (const s of [-0.16, 0.16]) T.tube([[s, 0.22, 0.44], [s, 0.34, 0.3], [s, 0.4, 0.18]], 0.014, chrome, { sides: 8, steps: 14 });
      box(-0.2, 0.36, 0.4, 0.11, 0.16, 0.18, chrome);
      for (let i = 0; i < 4; i++) box(-0.18, 0.37 + i * 0.026, 0.36, 0.01, 0.18, 0.186, black);
    },
    /* ---------- soft seating ---------- */
    leathersofa: ({ sofa, KINDS, C, hw, hd }) => sofa({ ...KINDS.usual, colour: C.leather }, -hw, -hd, hw, hd),
    leathersectional: ({ sofa, KINDS, C, hw, hd, w, h }) => {
      const d = Math.min(0.9, h * 0.6, w * 0.45);
      sofa({ ...KINDS.usual, colour: C.leather }, -hw, -hd, hw, -hd + d, { long: hd, seats: Math.max(2, Math.round((w - 0.2) / 0.8)) });
    },
    sofa: ({ sofa, KINDS, hw, hd, w }) => sofa(KINDS.usual, -hw, -hd, hw, hd, w < 1.2 ? { seats: 1 } : {}),
    l: ({ sofa, KINDS, hw, hd, w, h }) => {
      const d = Math.min(0.86, h * 0.6, w * 0.45), run = w - KINDS.usual.arm;
      sofa(KINDS.usual, -hw, -hd, hw, -hd + d, { long: hd, seats: Math.max(2, Math.round(run / Math.max(0.7, d - 0.1))) });
    },
    usofa: ({ sofa, side, pad, cloth, KINDS, hw, hd, w, h }) => {
      const d = Math.min(0.85, w * 0.28, h * 0.5), p = KINDS.usual;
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
    chaise: ({ pad, plump, pillow, taper, cloth, C, hw, hd, w, h }) => {
      const c = cloth('#e4ddce');
      for (const x of [-hw + 0.09, hw - 0.09]) for (const y of [-hd + 0.1, hd - 0.1]) taper(x, y, 0.19);
      pad(0, 0, w, h, 0.18, 0.31, c, { r: 0.13, roll: 0.025 });
      plump(0, 0.04, w - 0.03, h - 0.1, 0.3, 0.45, c, { seed: 3 });
      pillow(0, -hd + 0.22, 0.4, w - 0.06, 0.5, 0.24, c, { lean: -0.17 }); // the raised back
      pillow(0.02, -hd + 0.42, 0.43, w * 0.55, 0.32, 0.13, '#8f9b80', { lean: -0.14, seed: 8 });
      pad(-hw + 0.06, -hd + h * 0.26, 0.12, h * 0.42, 0.34, 0.6, c, { r: 0.055, roll: 0.05 }); // one low side
    },
    ottoman: ({ pad, plump, taper, cloth, hw, hd, w, h }) => {
      const c = cloth('#d8cebd');
      for (const x of [-hw + 0.09, hw - 0.09]) for (const y of [-hd + 0.09, hd - 0.09]) taper(x, y, 0.15);
      pad(0, 0, w, h, 0.14, 0.32, c, { r: 0.07, roll: 0.025 });
      plump(0, 0, w + 0.008, h + 0.008, 0.3, 0.44, c, { seed: 2, puff: 0.18 });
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
      const out = Kids.pulled(k.el), seats = k.el.noChairs ? [] : [0.3, 0.72];
      for (const t of seats) chair(-hw + deep + (w - deep) * t, hd - 0.34 + 0.12 * out, 0.4, Math.PI);
      if (!k.el.noChairs) chair(hw - 0.34 + 0.12 * out, -hd + deep + (h - deep) * 0.4, 0.4, Math.PI / 2);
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
    poker: ({ k, round, chair, hw, hd, w, h, C }) => {
      const s = Math.min(w, h) * 0.2;
      const near = 0.82 + 0.18 * Kids.pulled(k.el);
      if (!k.el.noChairs) for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; chair(Math.cos(a) * (hw - s / 2) * near, Math.sin(a) * (hd - s / 2) * near, s + 0.08, a + Math.PI / 2, C.darkwood); }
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
      const { box, chair, hw, hd, w, h, C } = k, deep = Model().deskDepth(k.el), top = 0.75, edge = -hd + deep;
      box(-hw, -hd, w, deep, top - 0.035, top, C.wood);
      for (const x of [-hw + 0.02, hw - 0.06]) for (const y of [-hd + 0.02, edge - 0.06]) box(x, y, 0.04, 0.04, 0, top - 0.035, C.black);
      box(hw - 0.46, -hd + 0.03, 0.4, deep - 0.08, top - 0.17, top - 0.035, C.wood); // a drawer under the top
      box(hw - 0.33, edge - 0.052, 0.14, 0.012, top - 0.11, top - 0.095, C.brass);
      computer(k, -w * 0.06, -hd + 0.13, top, Math.min(0.6, w * 0.46), deep);
      const size = Model().chairSize(k.el), tucked = edge - size / 2 + 0.07;
      if (h >= 0.8 && !k.el.noChairs) chair(0, tucked + (hd - size / 2 - tucked) * Kids.pulled(k.el), size, Math.PI, C.darkwood);
    },
    ldesk: (k) => {
      const { box, chair, hw, hd, w, h, C } = k, d = Math.min(0.65, w * 0.45, h * 0.45), top = 0.75;
      box(-hw, -hd, w, d, top - 0.035, top, C.wood);
      box(hw - d, -hd + d, d, h - d, top - 0.035, top, C.wood);
      for (const [x, y] of [[-hw + 0.02, -hd + 0.02], [-hw + 0.02, -hd + d - 0.06], [hw - 0.06, -hd + 0.02]]) box(x, y, 0.04, 0.04, 0, top - 0.035, C.black);
      box(hw - d + 0.02, hd - 0.48, d - 0.04, 0.46, 0.04, top - 0.035, C.wood); // drawers at the end of the return
      for (const z of [0.1, 0.32, 0.54]) box(hw - d, hd - 0.44, 0.022, 0.38, z, z + 0.14, C.wood);
      computer(k, -hw + (w - d) * 0.55, -hd + 0.13, top, Math.min(0.55, (w - d) * 0.5), d);
      const near = 0.45 + 0.55 * Kids.pulled(k.el);
      if (!k.el.noChairs) chair(hw - d - 0.3 * near, -hd + d + 0.32 * near, Model().chairSize(k.el), Math.PI * 0.75, C.darkwood);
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
    kidstable: ({ k, box, round, pad, chair, hw, hd, w, h, C, rod }) => {
      for (const x of [-w * 0.19, w * 0.19]) for (const y of [-h * 0.19, h * 0.19]) rod([x, y, 0], [x, y, 0.47], 0.02, 0.024, C.wood);
      pad(0, 0, w * 0.48, h * 0.48, 0.47, 0.51, C.wood, { r: 0.08, roll: 0.012, mat: 'grain' });
      const s = Model().chairSize(k.el);
      const near = Math.max(s, w * 0.24 + 0.07 - s / 2), r = near + (hw - s / 2 - near) * Kids.pulled(k.el);
      for (const [x, y, a, c] of k.el.noChairs ? [] : [[0, -r, 0, '#8f9b80'], [r, 0, Math.PI / 2, '#b0694a'], [0, r, Math.PI, '#46566e'], [-r, 0, -Math.PI / 2, '#c9a227']]) {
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

  function pebble(round, x, y, r, z, c) { round(x, y, r, r * 0.7, z, z + r * 0.5, c); round(x, y, r * 0.6, r * 0.42, z + r * 0.5, z + r * 0.75, c); }

  /* Heavy models replaced by our own drawing of the same piece, in 3D only. One whose pieces have been
     recoloured or removed by hand keeps its model, so that work is not lost. */
  const OWN = { 'furn-rm_std_king_bed': 'softking', 'scopia-beige_sofa': 'rollsofa', 'furn-rm_toilet_square': 'boxtoilet', 'furn-rm_curtain_sheer': 'curtain',
    'furn-rm_std_queen_bed': 'ironbed', 'scopia-iron_bed': 'ironbed', 'furn-rm_std_cal_king_bed': 'plumpking', 'furn-rm_std_twin_xl_bed': 'kidbed', 'furn-rm_std_single_bed': 'kidbed', 'real-p_stove': 'stove', // our own range, so its oven opens
    // the downloaded bunk and loft beds drew ragged
    'furn-rm_bunk_bed_oak_ladder': 'bunk', 'furn-rm_std_bunk_bed': 'bunk', 'furn-rm_loft_bed_oak_ladder': 'highsleeper',
    'furn-rm_bunk_bed_dark_wood_stairs': 'widebunk', 'furn-rm_bunk_set_tower_slide': 'towerbunk',
    // the chandelier, and three downloads that may not be passed on (see js/versions.js for keeping the old look)
    'furn-rm_chandelier_brass_branch_globes': 'branchglobes', 'furn-rm_barrel_chair_cream_dark_wood': 'woodbarrel',
    'furn-kit_islA_stool': 'counterstool', 'furn-rm_clothes_rail_hangers': 'hangrail' };
  /* these carry colours chosen for the old model's parts across to their own; taking a part away is not carried */
  const TAKES_COLOURS = ['woodbarrel', 'counterstool', 'hangrail'];
  /* How many looks a model has: the download, and each drawing of ours. A model redrawn again lists both drawings. */
  const looks = (model) => (OWN[model] ? [].concat(OWN[model]).length + 1 : 1);
  function own(el) {
    if (!el || el.style !== 'model' || !OWN[el.model]) return null;
    const draws = [].concat(OWN[el.model]), look = Versions.lookOf(el, draws.length + 1);
    const name = look > 1 ? draws[look - 2] : null;
    if (!name) return null;
    const changed = Object.entries(el.parts || {}).filter(([k]) => /^g\d$/.test(k)).map(([, v]) => v);
    return !changed.length || (TAKES_COLOURS.includes(name) && !changed.some((v) => v.off)) ? name : null;
  }

  const Redrawn = { detail, own, looks, made, OWN, UPHOLSTERY, SOFT, styles: Object.keys(DRAW) };
  if (typeof module !== 'undefined' && module.exports) module.exports = Redrawn;
  else root.Redrawn = Redrawn;
})(this);
