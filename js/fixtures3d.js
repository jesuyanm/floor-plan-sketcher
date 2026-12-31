/* Bathroom fixtures, vanities and chairs for the 3D view, each built to look like what it is:
   toilets with a tank, bowl, seat and lid; baths of every kind (oval, clawfoot, slipper, soaking);
   basins on pedestals, walls and cabinets; makeup vanities with a mirror; dining and office chairs.
   Built in the item's own axes: x across, y deep, the front at +y, heights in metres. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const sgn = (v) => (v < 0 ? -1 : 1);

  function detail(k) {
    const { el, w, h, box, round, C, high, at, b3, base } = k;
    const type = el.type, style = el.style || '', item = (el.item || '').toLowerCase();
    const hw = w / 2, fr = h / 2;
    const poly = (pts, y0, y1, c, o) => b3.prism(pts.map(([x, y]) => at(x, y)), base + y0, base + y1, c, o);
    /* a rounded outline: exponent 2 is an ellipse, higher is a rounded rectangle */
    const outline = (cx, cy, rx, ry, e = 2, n = 32) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
      return [cx + rx * sgn(c) * Math.abs(c) ** (2 / e), cy + ry * sgn(s) * Math.abs(s) ** (2 / e)];
    });
    const pts = (list) => list.map(([x, y]) => at(x, y));
    const solid = (cx, cy, rx, ry, e, y0, y1, c, o) => poly(outline(cx, cy, rx, ry, e), y0, y1, c, o);
    const wall = (cx, cy, rx, ry, e, thick, y0, y1, c, o) => b3.shell(pts(outline(cx, cy, rx, ry, e)),
      pts(outline(cx, cy, Math.max(0.01, rx - thick), Math.max(0.01, ry - thick), e)), base + y0, base + y1, c, o);
    const tap = (x, y, y0, reach = 0.12, tall = 0.12) => {
      round(x, y, 0.022, 0.022, y0, y0 + tall, C.metal);
      box(x - 0.014, y, 0.028, reach, y0 + tall - 0.03, y0 + tall, C.metal);
      round(x - 0.07, y, 0.016, 0.016, y0, y0 + 0.05, C.metal);
      round(x + 0.07, y, 0.016, 0.016, y0, y0 + 0.05, C.metal);
    };

    /* ---------- toilets ---------- */
    const toilet = () => {
      const deep = Math.min(h * 0.3, 0.2 + 0.1 * (h / 0.7)), bowlLen = h - deep, cy = -fr + deep + bowlLen / 2;
      const rx = Math.min(w * 0.45, 0.21), ry = bowlLen * 0.5; // an accessible toilet is wider for its bars, not its bowl
      const squareFront = style === 'square' || style === 'back';
      const e = squareFront ? 4 : 2;
      if (style === 'squat') {
        box(-hw, -fr, w, h, 0, 0.04, C.white);
        solid(0, 0, w * 0.2, h * 0.3, 2, 0.04, 0.05, C.black);
        for (const x of [-w * 0.3, w * 0.3]) box(x - 0.06, h * 0.05, 0.12, 0.28, 0.04, 0.07, C.white);
        return true;
      }
      const wallHung = style === 'wall';
      const seat = style === 'adatoilet' || el.item === 'Accessible toilet' ? 0.47 : 0.42;
      // the cistern, with a lid and a flush button
      if (style === 'corner') {
        poly([[-hw, -fr], [hw, -fr], [0, -fr + deep * 1.8]], wallHung ? 0.4 : 0.38, 0.8, C.white);
      } else if (wallHung) {
        box(-w * 0.3, -fr, w * 0.6, 0.06, 0.8, 1.15, C.white); // the flush plate, in the wall
        box(-0.05, -fr + 0.06, 0.1, 0.01, 1.05, 1.1, C.metal);
      } else {
        const tank = Math.min(w * 0.9, 0.46);
        box(-tank / 2, -fr, tank, deep, 0.38, 0.78, C.white);
        box(-tank / 2 - 0.008, -fr - 0.005, tank + 0.016, deep * 1.04, 0.78, 0.81, C.white);
        box(-0.03, -fr + deep * 0.4, 0.06, 0.025, 0.81, 0.83, C.metal);
        if (style === 'back' || style === 'smart') box(-w * 0.45, -fr, w * 0.9, deep * 1.3, 0, 0.38, C.white); // the cistern runs to the floor
      }
      // the bowl: wide at the rim, narrowing to the floor
      if (style === 'skirted' || style === 'onepiece' || style === 'back' || style === 'smart') {
        solid(0, cy, rx * 0.9, ry * 0.95, e, 0, seat - 0.04, C.white);
      } else if (wallHung) {
        solid(0, cy, rx * 0.8, ry * 0.9, e, 0.2, seat - 0.04, C.white);
      } else {
        solid(0, cy, rx * 0.5, ry * 0.5, 2, 0, 0.14, C.white); // the base
        solid(0, cy, rx * 0.7, ry * 0.72, 2, 0.14, 0.26, C.white);
        solid(0, cy, rx * 0.88, ry * 0.9, 2, 0.26, seat - 0.04, C.white);
      }
      // the china running back under the cistern, so bowl and tank are one piece
      if (!['skirted', 'onepiece', 'back', 'smart'].includes(style)) box(-w * 0.17, -fr + (wallHung ? 0 : deep * 0.2), w * 0.34, deep * 0.8 + bowlLen * 0.3, wallHung ? 0.22 : 0, seat - 0.05, C.white);
      // the seat ring and the lid, closed
      b3.shell(pts(outline(0, cy, rx, ry, e)), pts(outline(0, cy, rx * 0.62, ry * 0.62, e)), base + seat - 0.04, base + seat, C.white);
      solid(0, cy, rx * 0.96, ry * 0.96, e, seat, seat + 0.025, '#f4f2ec'); // glazed, not a woven cushion
      if (style === 'smart') box(hw - 0.08, -fr + deep, 0.08, 0.18, seat - 0.1, seat + 0.02, C.black);
      if (style === 'adatoilet' || el.item === 'Accessible toilet') {
        for (const x of [-hw - 0.02, hw - 0.01]) box(x, -fr + 0.05, 0.03, h * 0.7, 0.72, 0.75, C.metal);
      }
      return true;
    };

    /* ---------- baths ---------- */
    const bath = () => {
      const long = w >= h, L = long ? w : h, B = long ? h : w;
      const u = (a, b) => (long ? [a, b] : [b, a]); // along the bath, across it
      const edge = { free: 2, soaking: 4, soak: 4, softsquare: 4, round: 2, double: 2.4, slipper: 2, claw: 2 }[style] || 8;
      const footed = style === 'claw', lift = footed ? 0.16 : style === 'free' || style === 'slipper' || style === 'double' || style === 'round' ? 0.03 : 0;
      const rim = high(style === 'soak' ? 0.62 : 0.56), thick = Math.min(0.07, B / 6);
      const ring = (a, b, t, y0, y1, c, o) => {
        const o1 = outline(0, 0, L / 2 - a, B / 2 - a, edge).map(([p, q]) => u(p, q));
        const i1 = outline(0, 0, Math.max(0.02, L / 2 - a - t), Math.max(0.02, B / 2 - a - t), edge).map(([p, q]) => u(p, q));
        b3.shell(pts(o1), pts(i1), base + y0, base + y1, c, o);
      };
      const slab = (a, y0, y1, c, o) => poly(outline(0, 0, L / 2 - a, B / 2 - a, edge).map(([p, q]) => u(p, q)), y0, y1, c, o);
      if (style === 'whirlpool' || el.item === 'Whirlpool bath') {
        slab(0, 0, 0.1, C.white);
        ring(0, 0, 0.1, 0.1, rim, C.white);
      } else if (style === 'cornerbath' || el.item === 'Corner bath') {
        const d = Math.min(w, h) * 0.5;
        poly([[-hw, -fr], [hw, -fr], [hw, fr - d], [hw - d, fr], [-hw, fr]], 0, rim, C.white);
        poly([[-hw + thick, -fr + thick], [hw - thick, -fr + thick], [hw - thick, fr - d - thick * 0.4], [hw - d - thick * 0.4, fr - thick], [-hw + thick, fr - thick]], rim - 0.01, rim, C.water, { alpha: 0.55 });
        tap(0, -fr + thick, rim, 0.1, 0.12);
        return true;
      } else {
        if (footed) {
          for (const [a, b] of [[-0.32, -0.25], [-0.32, 0.25], [0.32, -0.25], [0.32, 0.25]]) {
            const [x, y] = u(L * a, B * b);
            round(x, y, 0.045, 0.045, 0, lift + 0.02, C.metal); // a claw foot, with its ball
            round(x, y, 0.065, 0.065, 0, 0.04, C.metal);
          }
        } else if (lift) {
          slab(0.1, 0, lift, C.black); // a recessed plinth
        }
        ring(0, 0, thick, lift, rim, C.white);
        slab(thick, lift, lift + 0.09, C.white); // the bottom of the tub
        slab(thick + 0.02, rim - 0.12, rim - 0.115, C.water, { alpha: 0.55 });
        if (style === 'slipper') { // one end sweeps up higher than the other
          const out = outline(0, 0, L / 2, B / 2, edge, 64), inner = outline(0, 0, L / 2 - thick, B / 2 - thick, edge, 64);
          const origin = at(0, 0);
          const place = (p, q, z) => { const a = at(...u(p, q)); return [a.x, base + z, a.y]; };
          const facing = (p, q, up) => { const a = at(...u(p, q)), x = a.x - origin.x, z = a.y - origin.y, l = Math.hypot(x, z) || 1; return [(x / l) * (1 - up), up, (z / l) * (1 - up)]; };
          const rings = [];
          out.forEach(([p, q], i) => {
            if (p > -L * 0.1) return; // the points on the raised end run one after another
            const t = Math.min(1, (-p - L * 0.1) / (L * 0.38)), top = rim + 0.022 + 0.19 * t * t * (3 - 2 * t), [ip, iq] = inner[i];
            rings.push([{ p: place(p, q, rim - 0.01), n: facing(p, q, 0) }, { p: place(p, q, top), n: facing(p, q, 0.5) },
              { p: place(ip, iq, top), n: facing(-ip, -iq, 0.5) }, { p: place(ip, iq, rim - 0.01), n: facing(-ip, -iq, 0) }]);
          });
          if (rings.length > 2) b3.loft(rings, C.white, { inked: [], ribs: [1, 2] });
        }
        if (style === 'claw' || style === 'free' || style === 'slipper' || style === 'double' || style === 'soak') {
          ring(-0.012, 0, 0.032, rim, rim + 0.025, C.white); // the rolled rim
        }
      }
      // taps: at the end for most baths, a floor-standing set for freestanding ones
      const [tx, ty] = u(-L / 2 + thick + 0.02, 0);
      if (style === 'free' || style === 'slipper' || style === 'claw' || style === 'double') {
        const [fx, fy] = u(-L / 2 - 0.02, 0);
        round(fx, fy, 0.02, 0.02, lift, lift + rim + 0.25, C.metal);
        const [rx, ry] = u(-L / 2 + 0.2, 0);
        box(Math.min(fx, rx) - 0.015, Math.min(fy, ry) - 0.015, Math.abs(rx - fx) + 0.03, Math.abs(ry - fy) + 0.03, lift + rim + 0.22, lift + rim + 0.25, C.metal);
      } else {
        tap(tx, ty, rim, 0.1, 0.14);
        if (!long) box(tx - 0.014, ty, 0.028, 0.1, rim + 0.08, rim + 0.11, C.metal);
      }
      return true;
    };

    /* ---------- basins and vanities ---------- */
    /* A slab from (x0, y0) to (x1, y1) with a hole the shape of the outline: the rim is matched point for point to
       the slab's edge, so it closes up with no gap. */
    const holed = (x0, y0, x1, y1, cx, cy, rx, ry, e, z0, z1, c, o) => {
      const inner = outline(cx, cy, rx, ry, e);
      const outer = inner.map(([x, y]) => {
        const dx = x - cx, dy = y - cy;
        const t = Math.min(dx > 1e-9 ? (x1 - cx) / dx : dx < -1e-9 ? (x0 - cx) / dx : Infinity, dy > 1e-9 ? (y1 - cy) / dy : dy < -1e-9 ? (y0 - cy) / dy : Infinity);
        return [cx + dx * t, cy + dy * t];
      });
      for (const q of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { // the corners of the slab are kept sharp
        let at2 = 0;
        outer.forEach((r, i) => { if (Math.hypot(r[0] - q[0], r[1] - q[1]) < Math.hypot(outer[at2][0] - q[0], outer[at2][1] - q[1])) at2 = i; });
        outer[at2] = q;
      }
      b3.shell(pts(outer), pts(inner), base + z0, base + z1, c, o);
    };
    /* A basin sunk below `top`: its walls, its floor and the drain. */
    const bowl = (cx, cy, rx, ry, e, top, depth = 0.13, c = C.white) => {
      wall(cx, cy, rx, ry, e, 0.014, top - depth, top, c);
      solid(cx, cy, rx - 0.008, ry - 0.008, e, top - depth - 0.012, top - depth, c);
      solid(cx, cy, 0.028, 0.028, 2, top - depth, top - depth + 0.003, C.metal); // the plug
      solid(cx, cy, 0.012, 0.012, 2, top - depth + 0.003, top - depth + 0.005, C.black);
    };
    // oak Shaker doors and drawers with brass pulls, as in the kitchen
    const shaker = (x, y, bw, z0, z1, pull, c = C.wood) => (typeof module !== 'undefined' && module.exports ? require('./detail3d.js') : root.Detail3D)
      .shaker((u, uw, out, thick, y0, y1, col, o) => box(u, y - 0.025 + out, uw, thick, y0, y1, col, o), x, bw, z0, z1, c, C.brass, pull);
    const cabinet = (top, doors, c = C.wood) => {
      box(-hw, -fr, w, h - 0.02, 0.1, top, c);
      box(-hw + 0.03, -fr + 0.03, w - 0.06, h - 0.08, 0, 0.1, c); // the toe kick, in the cabinet's own colour
      const dw = w / doors;
      for (let i = 0; i < doors; i++) {
        shaker(-hw + i * dw + 0.004, fr, dw - 0.008, 0.11, top - 0.008, i % 2 ? 'left' : 'right', c);
      }
    };
    const vanityCabinet = (count, rect) => {
      const top = 0.85, depthSlab = 0.035, under = top - depthSlab;
      cabinet(under - 0.17, Math.max(2, count * 2));
      // the upper part is open behind the drawer rail, to make room for the bowls
      for (const x of [-hw, hw - 0.02]) box(x, -fr, 0.02, h - 0.02, under - 0.17, under, C.wood);
      box(-hw, -fr, w, 0.02, under - 0.17, under, C.wood);
      box(-hw, fr - 0.04, w, 0.02, under - 0.17, under, C.wood);
      for (let i = 0; i < Math.max(2, count * 2); i++) {
        const dw = w / Math.max(2, count * 2);
        shaker(-hw + i * dw + 0.004, fr, dw - 0.008, under - 0.165, under - 0.008, 'drawer');
      }
      const e = rect ? 6 : 2;
      for (let i = 0; i < count; i++) { // the stone top, a little proud, cut out for each bowl
        const cx = -hw + (w * (i + 0.5)) / count, x0 = i ? -hw + (w * i) / count : -hw - 0.012, x1 = i < count - 1 ? -hw + (w * (i + 1)) / count : hw + 0.012;
        const rx = Math.min(w / count * 0.36, 0.26), ry = Math.min(h * 0.32, 0.2);
        holed(x0, -fr - 0.012, x1, fr, cx, 0.02, rx, ry, e, under, top, C.white);
        bowl(cx, 0.02, rx, ry, e, top);
        tap(cx, -fr + 0.08, top, 0.1, 0.13);
      }
    };
    const basinOnly = () => {
      const top = high(0.85), rx = w / 2 - 0.02, ry = h / 2 - 0.02;
      const rectangular = style === 'square' || style === 'trough' || /square|rectangular/.test(item);
      const e = rectangular ? 5 : 2;
      if (style === 'trough') {
        for (let i = 0; i < 2; i++) {
          const cx = -hw + (w * (i + 0.5)) / 2;
          holed(i ? 0 : -hw, -fr, i ? hw : 0, fr, cx, 0.02, w * 0.2, h * 0.32, 6, top - 0.14, top, C.white);
          bowl(cx, 0.02, w * 0.2, h * 0.32, 6, top, 0.12);
          tap(cx, -fr + 0.07, top, 0.1, 0.12);
        }
        box(-hw, -fr, w, h, top - 0.16, top - 0.14, C.white);
        box(-hw + 0.04, -fr + 0.04, 0.03, 0.03, 0, top - 0.16, C.metal);
        return true;
      }
      if (style === 'wallhung') {
        holed(-hw, -fr, hw, fr, 0, 0.03, rx * 0.8, ry * 0.72, 3, top - 0.14, top, C.white);
        bowl(0, 0.03, rx * 0.8, ry * 0.72, 3, top, 0.12);
        box(-hw, -fr, w, h, top - 0.16, top - 0.14, C.white);
        box(-hw * 0.6, -fr, w * 0.6, 0.04, top - 0.3, top - 0.16, C.white); // the trap cover
        tap(0, -fr + 0.06, top, 0.1, 0.12);
        return true;
      }
      if (style === 'vessel' || style === 'ovalvessel') {
        box(-hw, -fr, w, h, 0.78, 0.82, C.wood);
        for (const x of [-hw + 0.02, hw - 0.05]) for (const y of [-fr + 0.02, fr - 0.05]) box(x, y, 0.03, 0.03, 0, 0.78, C.metal);
        box(-hw + 0.02, -fr + 0.02, w - 0.04, h - 0.04, 0.22, 0.25, C.wood);
        wall(0, 0.02, rx, ry, 2, 0.02, 0.83, 0.96, C.white);
        solid(0, 0.02, rx * 0.72, ry * 0.72, 2, 0.82, 0.835, C.white);
        wall(0, 0.02, rx * 0.9, ry * 0.9, 2, rx * 0.2, 0.82, 0.86, C.white);
        solid(0, 0.02, 0.024, 0.024, 2, 0.835, 0.838, C.metal);
        tap(0, -fr + 0.03, 0.82, 0.1, 0.24);
        return true;
      }
      // a basin on a pedestal
      // a pedestal with a spread foot and a narrow waist, flaring up into the basin
      for (const [wide, long, from, to] of [[0.25, 0.27, 0, 0.035], [0.2, 0.22, 0.035, 0.1], [0.155, 0.18, 0.1, top - 0.34], [0.19, 0.22, top - 0.34, top - 0.25], [0.26, 0.3, top - 0.25, top - 0.19], [0.36, 0.38, top - 0.19, top - 0.15]]) {
        solid(0, -h * 0.1, w * wide, h * long, 2, from, to, C.white, { quiet: from > 0 && to < top - 0.15 });
      }
      solid(0, 0, rx, ry, e, top - 0.15, top - 0.132, C.white);
      wall(0, 0, rx, ry, e, 0.035, top - 0.132, top, C.white);
      bowl(0, 0, rx - 0.035, ry - 0.035, e, top, 0.12);
      tap(0, -fr + 0.05, top - 0.01, 0.1, 0.12);
      return true;
    };
    const kitchenSink = () => { // a steel sink set in a counter; on its own it brings a strip of counter with it
      const top = high(0.9144), count = /double/.test(style) || /double/.test(item) ? 2 : 1;
      const set = el.join && el.join.set, drainer = style === 'drainsink', e = /square|rect/.test(style + item) ? 9 : 5;
      for (let i = 0; i < count; i++) {
        const x0 = -hw + (w * i) / count, x1 = x0 + w / count, cx = (x0 + x1) / 2;
        const rx = (w / count) / 2 - 0.035, ry = h / 2 - 0.075;
        if (set) wall(cx, 0.035, rx + 0.012, ry + 0.012, e, 0.012, top - 0.004, top + 0.004, C.metal);
        else holed(x0, -fr, x1, fr, cx, 0.035, rx, ry, e, top - 0.035, top, C.metal);
        bowl(cx, 0.035, rx, ry, e, top, drainer ? 0.17 : 0.21, C.metal);
      }
      tap(0, -fr + 0.045, top, 0.14, 0.24);
      return true;
    };

    /* ---------- makeup vanity with a mirror ---------- */
    const makeupVanity = () => {
      const stoolR = Math.min(0.17, w * 0.18), deskDeep = h - stoolR * 2 - 0.1;
      const topY = 0.76, c = C.wood;
      box(-hw, -fr, w, deskDeep, topY - 0.04, topY, c, { top: C.white });
      for (const x of [-hw, hw - w * 0.22]) { // a bank of drawers either side, an open space between
        box(x, -fr, w * 0.22, deskDeep, 0.08, topY - 0.04, c);
        for (let r = 0; r < 3; r++) box(x + w * 0.04, -fr + deskDeep - 0.01, w * 0.14, 0.014, 0.12 + r * 0.19, 0.12 + r * 0.19 + 0.016, C.metal);
      }
      box(-hw + w * 0.22, -fr, w * 0.56, 0.02, 0.08, topY - 0.04, c); // the back panel
      // the mirror: a frame around a pane, standing on the desk
      box(-w * 0.3, -fr + 0.02, w * 0.6, 0.035, topY, topY + 0.72, C.darkwood);
      box(-w * 0.3 + 0.025, -fr + 0.05, w * 0.6 - 0.05, 0.01, topY + 0.03, topY + 0.69, PANE, { alpha: 0.95 });
      for (let i = 0; i < 5; i++) round(-w * 0.26 + (i * w * 0.52) / 4, -fr + 0.045, 0.012, 0.012, topY + 0.7, topY + 0.72, C.pillow); // the bulbs along the top
      // the stool in front: a round seat on four legs
      const sy = fr - stoolR - 0.02;
      round(0, sy, stoolR, stoolR, 0.4, 0.46, C.fabric);
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) round(dx * stoolR * 0.6, sy + dy * stoolR * 0.6, 0.015, 0.015, 0, 0.4, C.darkwood);
      return true;
    };

    /* ---------- chairs ---------- */
    const diningChair = () => {
      const seat = 0.45, s = Math.min(w, h), post = Math.max(0.03, s * 0.08), backTop = high(0.92);
      // front legs end at the seat, back legs carry on up as the posts of the back
      for (const x of [-hw, hw - post]) box(x, -fr, post, post, 0, seat, C.darkwood);
      for (const x of [-hw, hw - post]) box(x, fr - post, post, post, 0, backTop, C.darkwood);
      box(-hw, -fr, w, h - post, seat - 0.05, seat, C.wood); // the seat frame
      box(-hw + 0.02, -fr + 0.02, w - 0.04, h - post - 0.03, seat, seat + 0.04, C.fabric); // the cushion
      box(-hw + post, fr - post * 0.8, w - 2 * post, post * 0.6, seat + 0.2, backTop - 0.05, C.wood); // the back panel
      box(-hw, fr - post, w, post, backTop - 0.06, backTop, C.darkwood); // the top rail
      box(-hw + post, fr - post, w - 2 * post, post * 0.6, seat + 0.1, seat + 0.14, C.darkwood); // a lower rail
      return true;
    };
    const officeChair = () => {
      const r = Math.min(w, h) / 2;
      for (let i = 0; i < 5; i++) { // five legs on casters
        const a = (i / 5) * TAU + 0.3, x = Math.cos(a) * r * 0.75, y = Math.sin(a) * r * 0.75;
        box(Math.min(0, x) - 0.015, Math.min(0, y) - 0.015, Math.abs(x) + 0.03, Math.abs(y) + 0.03, 0.05, 0.08, C.black);
        round(x, y, 0.03, 0.03, 0, 0.05, C.black);
      }
      round(0, 0, 0.035, 0.035, 0.08, 0.42, C.metal); // the gas lift
      box(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6, 0.42, 0.5, C.black);
      box(-r * 0.72, r * 0.45, r * 1.44, 0.07, 0.5, 0.98, C.black); // the back
      box(-r * 0.2, r * 0.38, r * 0.4, 0.08, 0.5, 0.56, C.metal);
      for (const x of [-r * 0.82, r * 0.72]) box(x, -r * 0.3, 0.05, r * 0.9, 0.62, 0.66, C.black); // the arms
      for (const x of [-r * 0.82, r * 0.72]) box(x + 0.01, r * 0.3, 0.03, 0.03, 0.5, 0.62, C.black);
      return true;
    };
    const swivelChair = () => {
      const r = Math.min(w, h) / 2;
      round(0, 0, r * 0.45, r * 0.45, 0, 0.04, C.metal);
      round(0, 0, 0.04, 0.04, 0.04, 0.4, C.metal);
      solid(0, 0, r * 0.85, r * 0.85, 2, 0.4, 0.55, C.fabric);
      const arcOut = outline(0, 0, r * 0.95, r * 0.95, 2, 36).filter(([x, y]) => y > r * 0.1);
      const arcIn = outline(0, 0, r * 0.8, r * 0.8, 2, 36).filter(([x, y]) => y > r * 0.1);
      if (arcOut.length === arcIn.length && arcOut.length > 2) b3.shell(pts(arcOut), pts(arcIn), base + 0.55, base + 0.9, C.fabric, { closed: false });
      return true;
    };

    /* ---------- tables with chairs pulled up ---------- */
    const seatAt = (x, y, s, face) => { // a small dining chair at x,y whose back faces away from the table
      const c = Math.cos(face), sn = Math.sin(face);
      const loc = (a, b) => [x + a * c - b * sn, y + a * sn + b * c];
      const post = (a, b, y1) => { const [px, py] = loc(a, b); round(px, py, 0.016, 0.016, 0, y1, C.darkwood); };
      for (const a of [-1, 1]) { post(a * s * 0.42, -s * 0.42, 0.45); post(a * s * 0.42, s * 0.42, 0.9); }
      const sq = (a0, b0, a1, b1, y0, y1, col) => poly([loc(a0, b0), loc(a1, b0), loc(a1, b1), loc(a0, b1)].map(([px, py]) => [px, py]), y0, y1, col);
      sq(-s * 0.46, -s * 0.46, s * 0.46, s * 0.46, 0.42, 0.47, C.fabric);
      sq(-s * 0.44, s * 0.4, s * 0.44, s * 0.48, 0.55, 0.88, C.wood);
    };
    const out = el.open > 0 ? Math.min(100, el.open) / 100 : 0;
    const tableWithChairs = (seats) => {
      const Seats = typeof module !== 'undefined' && module.exports ? require('./model.js') : root.Model;
      const top = 0.75, s = el.chairW > 0 ? el.chairW : Math.min(0.42, Math.min(w, h) * 0.26);
      if (el.round || style === 'roundset') {
        const n = seats || 4, reach = Math.min(w, h) / 2 - s / 2;
        const tr = Math.min(w, h) / 2 - s * 0.9;
        round(0, 0, tr, tr, top - 0.04, top, C.wood);
        round(0, 0, 0.07, 0.07, 0.03, top - 0.04, C.darkwood);
        round(0, 0, Math.min(0.3, tr * 0.5), Math.min(0.3, tr * 0.5), 0, 0.03, C.darkwood);
        const count = el.seating && Number.isInteger(el.seating.n) ? el.seating.n : n, places = Seats.roundSeats(el, el.noChairs ? 0 : count);
        const near = Math.max(tr + 0.07 - s / 2, count > 1 ? (count * s) / places.spread : 0), r = near + Math.max(0, reach - near) * out;
        for (const a of places.angles) seatAt(Math.sin(a) * r, -Math.cos(a) * r, s, a + Math.PI);
        return true;
      }
      const tx = -hw + s * 0.85, ty = -fr + s * 0.85, tw = w - s * 1.7, th = h - s * 1.7;
      box(tx, ty, tw, th, top - 0.04, top, C.wood);
      for (const [x, y] of [[tx + 0.05, ty + 0.05], [tx + tw - 0.09, ty + 0.05], [tx + 0.05, ty + th - 0.09], [tx + tw - 0.09, ty + th - 0.09]]) box(x, y, 0.04, 0.04, 0, top - 0.04, C.darkwood);
      if (el.noChairs) return true;
      const { count } = Seats.tableSeats(el), tuck = Math.max(0, s * 0.85 - 0.07) * (1 - out);
      const end = Math.min(tuck, Math.max(0, tw / 2 - 0.05)), along = (len, n, i) => -len / 2 + s + ((len - 2 * s) / n) * (i + 0.5);
      for (let i = 0; i < count.top; i++) seatAt(along(w, count.top, i), -fr + s / 2 + tuck, s, Math.PI);
      for (let i = 0; i < count.bottom; i++) seatAt(along(w, count.bottom, i), fr - s / 2 - tuck, s, 0);
      for (let i = 0; i < count.left; i++) seatAt(-hw + s / 2 + end, along(h, count.left, i), s, Math.PI / 2);
      for (let i = 0; i < count.right; i++) seatAt(hw - s / 2 - end, along(h, count.right, i), s, -Math.PI / 2);
      return true;
    };

    /* ---------- built-in and wall-hung makeup vanities ---------- */
    const GOLD = C.brass, PANE = '#cfd6da', CAB = C.wood;
    const cabinetBank = (x, bw, rowsN, topY, toe = 0.08, face = 'front') => {
      box(x, -fr, bw, h, toe, topY, CAB);
      if (toe) box(x + 0.02, -fr + 0.02, bw - 0.04, h - 0.04, 0, toe, CAB);
      const dh = (topY - toe - 0.04) / rowsN;
      for (let r = 0; r < rowsN; r++) {
        const z0 = toe + 0.02 + r * dh;
        shaker(x + 0.006, fr, bw - 0.012, z0 + 0.003, z0 + dh - 0.003, 'drawer');
      }
    };
    const marbleTop = (x0, y0, bw, bh, z0, z1) => box(x0, y0, bw, bh, z0, z1, C.white, { mat: 'stone' });
    const wallMirror = (x0, bw, z0, z1) => {
      box(x0, -fr, bw, 0.03, z0, z1, GOLD);
      box(x0 + 0.025, -fr + 0.02, bw - 0.05, 0.012, z0 + 0.025, z1 - 0.025, PANE, { alpha: 0.95 });
    };
    const sconce = (x, z0) => { box(x - 0.03, -fr, 0.06, 0.03, z0, z0 + 0.3, GOLD); box(x - 0.025, -fr + 0.03, 0.05, 0.05, z0 + 0.05, z0 + 0.25, C.pillow); };
    const counterTop = 0.74;
    if (style === 'builtinvanity' || style === 'builtinvanityl') {
      const bank = Math.min(w * 0.26, 0.5), both = style === 'builtinvanity', g = k.group;
      g('top', () => marbleTop(-hw, -fr, w, h + 0.02, counterTop, counterTop + 0.04));
      g('left', () => cabinetBank(-hw, bank, 3, counterTop));
      if (both) g('right', () => cabinetBank(hw - bank, bank, 3, counterTop));
      else g('end', () => box(hw - 0.04, -fr, 0.04, h, 0.08, counterTop, CAB)); // an end panel on the open side
      const from = -hw + bank, span = (both ? w - 2 * bank : w - bank - 0.04);
      box(from, -fr, span, 0.02, 0.08, counterTop, CAB); // the back of the knee space
      g('knee', () => {
        box(from, fr - 0.02, span, 0.02, counterTop - 0.1, counterTop, CAB); // a shallow drawer above the knees
        box(from + span * 0.4, fr - 0.034, span * 0.2, 0.014, counterTop - 0.06, counterTop - 0.048, GOLD);
      });
      g('mirror', () => wallMirror(-w * 0.3, w * 0.6, counterTop + 0.22, counterTop + 1.25));
      g('lights', () => { sconce(-hw + w * 0.07, counterTop + 0.7); sconce(hw - w * 0.07, counterTop + 0.7); });
      return true;
    }
    if (style === 'floatvanity') { // hangs off the wall; the item's lift is how high the underside is
      box(-hw, -fr, w, h, 0, 0.3, CAB);
      const n = Math.max(2, Math.round(w / 0.5));
      for (let i = 0; i < n; i++) {
        const dw = w / n;
        shaker(-hw + i * dw + 0.006, fr, dw - 0.012, 0.01, 0.29, 'drawer');
      }
      marbleTop(-hw - 0.01, -fr, w + 0.02, h + 0.02, 0.3, 0.34);
      wallMirror(-w * 0.32, w * 0.64, 0.5, 1.5);
      sconce(-hw + 0.1, 0.8); sconce(hw - 0.1, 0.8);
      return true;
    }
    if (style === 'cornervanity') {
      const d = Math.min(0.55, h * 0.36);
      marbleTop(-hw, -fr, w, d, counterTop, counterTop + 0.04);
      marbleTop(-hw, -fr + d, d, h - d, counterTop, counterTop + 0.04);
      const bank = Math.min(0.5, w * 0.28);
      box(hw - bank, -fr, bank, d, 0.08, counterTop - 0.03, CAB); // drawers at the far end of the back run
      for (let r = 0; r < 3; r++) shaker(hw - bank + 0.006, -fr + d + 0.012, bank - 0.012, 0.1 + r * 0.2, 0.29 + r * 0.2, 'drawer');
      box(-hw + 0.02, -fr, bank * 0.0 + (w - bank - 0.04), 0.02, 0.08, counterTop - 0.03, CAB); // the back of the knee space
      box(-hw, -fr + d, d, h - d, 0.08, counterTop - 0.03, CAB); // the left run is cabinets all the way
      // drawers facing into the room along the left run
      for (let r = 0; r < 3; r++) (typeof module !== 'undefined' && module.exports ? require('./detail3d.js') : root.Detail3D)
        .shaker((u, uw, out, thick, y0, y1, col, o) => box(-hw + d - 0.012 + out, u, thick, uw, y0, y1, col, o), -fr + d + 0.01, h - d - 0.02, 0.1 + r * 0.2, 0.29 + r * 0.2, CAB, C.brass, 'drawer');
      wallMirror(-w * 0.3, w * 0.6, counterTop + 0.22, counterTop + 1.25);
      return true;
    }
    if (style === 'vanitytower') {
      const tower = Math.min(0.55, w * 0.3), bank = Math.min(0.5, (w - tower) * 0.35);
      marbleTop(-hw, -fr, w - tower, h + 0.02, counterTop, counterTop + 0.04);
      cabinetBank(-hw, bank, 3, counterTop);
      box(-hw + bank, -fr, w - tower - bank, 0.02, 0.08, counterTop, CAB);
      shaker(-hw + bank + 0.004, fr, w - tower - bank - 0.008, counterTop - 0.11, counterTop - 0.004, 'drawer');
      const tall = high(2.1);
      box(hw - tower, -fr, tower, h - 0.02, 0.05, tall, C.wood); // the tall cabinet
      box(hw - tower, -fr + 0.02, tower, h - 0.04, 0, 0.05, C.black);
      for (const [i, x] of [[0, hw - tower + 0.01], [1, hw - tower / 2 + 0.005]]) { shaker(x, fr, tower / 2 - 0.015, 0.1, tall - 0.05, i ? 'left' : 'right'); }
      wallMirror(-hw + 0.1, w - tower - 0.2, counterTop + 0.22, counterTop + 1.25);
      return true;
    }
    if (style === 'hollywoodvanity') {
      box(-hw, -fr, w, h, counterTop - 0.04, counterTop, C.white);
      for (const [x, y] of [[-hw + 0.04, -fr + 0.04], [hw - 0.08, -fr + 0.04], [-hw + 0.04, fr - 0.08], [hw - 0.08, fr - 0.08]]) box(x, y, 0.04, 0.04, 0, counterTop - 0.04, GOLD);
      for (const x of [-hw + 0.05, hw - 0.05 - w * 0.26]) { box(x, -fr + 0.03, w * 0.26, h - 0.06, counterTop - 0.26, counterTop - 0.04, C.white); box(x + w * 0.26 * 0.3, fr - 0.04, w * 0.26 * 0.4, 0.014, counterTop - 0.16, counterTop - 0.148, GOLD); }
      // the mirror, ringed with bulbs
      const mw = w * 0.62, mx = -mw / 2, my0 = counterTop + 0.04, my1 = counterTop + 0.85;
      box(mx, -fr + 0.04, mw, 0.03, my0, my1, C.white);
      box(mx + 0.05, -fr + 0.07, mw - 0.1, 0.012, my0 + 0.05, my1 - 0.05, PANE, { alpha: 0.95 });
      const bulb = (x, z) => round(x, -fr + 0.085, 0.017, 0.017, z, z + 0.034, C.pillow);
      for (let i = 0; i <= 8; i++) { bulb(mx + 0.025 + ((mw - 0.05) * i) / 8, my1 - 0.03); bulb(mx + 0.025 + ((mw - 0.05) * i) / 8, my0 + 0.0); }
      for (let i = 1; i < 5; i++) { bulb(mx + 0.025, my0 + ((my1 - my0) * i) / 5); bulb(mx + mw - 0.025 - 0.0, my0 + ((my1 - my0) * i) / 5); }
      return true;
    }
    if (style === 'vstool') {
      const t = Math.min(0.04, w / 10, h / 10);
      for (const x of [-hw + 0.05, hw - 0.05 - t]) for (const y of [-fr + 0.05, fr - 0.05 - t]) box(x, y, t, t, 0, 0.42, C.darkwood);
      box(-hw, -fr, w, h, 0.38, 0.48, C.fabric);
      box(-hw + 0.015, -fr + 0.015, w - 0.03, h - 0.03, 0.48, 0.5, C.pillow);
      return true;
    }
    if (style === 'vchair') return diningChair();

    if (style === 'chairs') return tableWithChairs();
    if (style === 'roundset') return tableWithChairs(6);
    if (style === 'conference') {
      const s = Math.min(0.45, h * 0.2), n = Math.max(2, Math.round((w - 0.6) / 0.7));
      box(-hw + 0.3, -fr + s * 0.9, w - 0.6, h - s * 1.8, 0.71, 0.75, C.wood);
      for (const x of [-hw + 0.5, hw - 0.5 - 0.1]) box(x, -fr + s * 1.2, 0.1, h - s * 2.4, 0, 0.71, C.darkwood);
      const tuck = Math.max(0, s * 0.9 - 0.07) * (1 - out);
      for (let i = 0; i < (el.noChairs ? 0 : n); i++) { const cx = -hw + 0.3 + ((w - 0.6) / n) * (i + 0.5); seatAt(cx, -fr + s / 2 + tuck, s, Math.PI); seatAt(cx, fr - s / 2 - tuck, s, 0); }
      return true;
    }
    if (type === 'toilet' || style === 'adatoilet') return toilet();
    if (type === 'bath' || style === 'cornerbath' || style === 'whirlpool') return bath();
    if (style === 'vanity') return makeupVanity();
    if (['basin', 'basinrect'].includes(style)) { vanityCabinet(1, style === 'basinrect'); return true; }
    if (['basins', 'basinsrect'].includes(style)) { vanityCabinet(2, style === 'basinsrect'); return true; }
    if (type === 'sink') return /sink/.test(item) && !/basin/.test(item) ? kitchenSink() : basinOnly();
    if (style === 'pedestal' || style === 'cornersink') return basinOnly();
    if (style === 'drainsink') return kitchenSink();
    if (style === 'office') return officeChair();
    if (style === 'swivel') return swivelChair();
    if (type === 'chair') return diningChair();
    return false;
  }

  const Fixtures3D = { detail };
  if (typeof module !== 'undefined' && module.exports) module.exports = Fixtures3D;
  else root.Fixtures3D = Fixtures3D;
})(this);
