/* The shapes of everyday things for the 3D view: cabinets with doors and drawers, appliances, lights,
   garden and play items, vehicles and the rest. Each is built from boxes and discs in the item's own
   axes: x across its width, y across its depth, the front at +y, heights in metres.
   `detail(k)` returns true when it drew the item, false when the caller should draw a plain block. */
(function (root) {
  'use strict';

  function detail(k) {
    const { style, el, w, h, box, round, C, high, b3, at, base } = k;
    const front = h / 2, top = k.top, hw = w / 2;
    const deskCabinet = (x, y, bw, bd, topY, rowsN) => {
      box(x, y, bw, bd, 0, topY, C.wood || C.darkwood);
      const dh = (topY - 0.04) / rowsN;
      for (let r = 0; r < rowsN; r++) {
        const z = 0.02 + r * dh;
        box(x + 0.01, y + bd - 0.015, bw - 0.02, 0.015, z + 0.005, z + dh - 0.005, C.wood || C.darkwood);
        box(x + bw * 0.3, y + bd - 0.03, bw * 0.4, 0.015, z + dh / 2, z + dh / 2 + 0.012, C.metal);
      }
    };
    const deskChair = (cx, cy, s) => {
      box(cx - s / 2, cy - s / 2, s, s, 0.42, 0.47, C.black);
      box(cx - s / 2, cy + s / 2 - 0.05, s, 0.05, 0.47, 0.9, C.black);
      box(cx - 0.03, cy - 0.03, 0.06, 0.06, 0, 0.42, C.metal);
    };
    const hung = (usual) => (el.lift > 0 ? 0 : usual); // wall things hang at their usual height unless the item says otherwise
    const rad = Math.min(w, h) / 2;
    const pole = (x, y, r, y0, y1, c, o) => round(x, y, r, r, y0, y1, c, o);

    /* ---------- cabinets ---------- */
    const carcass = (t, c, toe = 0.07, y0 = 0) => {
      box(-hw, -front, w, h - 0.02, y0 + toe, y0 + t, c);
      if (toe) box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.04, y0, y0 + toe, C.black);
    };
    const handle = (x, y0, tall = 0.1, z = front - 0.034) => box(x - 0.006, z, 0.012, 0.014, y0, y0 + tall, C.metal);
    const drawers = (t, rows, cols = 1, c = C.wood, toe = 0.07, y0 = 0) => {
      carcass(t, c, toe, y0);
      const dw = w / cols, dh = (t - toe - 0.04) / rows;
      for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
        const z0 = y0 + toe + 0.02 + r * dh;
        box(-hw + i * dw + 0.006, front - 0.02, dw - 0.012, 0.02, z0 + 0.004, z0 + dh - 0.004, c);
        box(-hw + i * dw + dw / 2 - 0.05, front - 0.034, 0.1, 0.014, z0 + dh / 2, z0 + dh / 2 + 0.012, C.metal);
      }
    };
    const doors = (t, cols, c = C.wood, toe = 0.07, y0 = 0) => {
      carcass(t, c, toe, y0);
      const dw = w / cols;
      for (let i = 0; i < cols; i++) {
        box(-hw + i * dw + 0.006, front - 0.02, dw - 0.012, 0.02, y0 + toe + 0.02, y0 + t - 0.02, c);
        handle(i % 2 ? -hw + i * dw + 0.06 : -hw + (i + 1) * dw - 0.06, y0 + t * 0.5, 0.12);
      }
    };
    const shelving = (t, spacing = 0.35, y0 = 0) => {
      const side = 0.025;
      box(-hw, -front, side, h, y0, y0 + t, C.wood);
      box(hw - side, -front, side, h, y0, y0 + t, C.wood);
      box(-hw + side, -front, w - 2 * side, 0.012, y0, y0 + t, C.darkwood);
      for (let y = 0.05; y < t; y += spacing) box(-hw + side, -front + 0.012, w - 2 * side, h - 0.012, y0 + y, y0 + y + 0.022, C.wood);
      box(-hw + side, -front + 0.012, w - 2 * side, h - 0.012, y0 + t - 0.022, y0 + t, C.wood);
    };
    /* ---------- mirrors and a few small things, shared pieces ---------- */
    const PANE = '#cfd6da', GOLD = '#c9a24b', T = (usual) => high(usual);
    const rgb8 = (hex) => [1, 3, 5].map((q) => parseInt(hex.slice(q, q + 2), 16));
    /* A thin upright plate with the outline `pts` ([across, up] pairs, convex), `d` thick, its back at depth `yy`.
       Drawn as one smooth solid with an outline, so a round mirror is not striped. */
    const plate = (pts, y0, yy, d, c) => {
      const glassy = c === PANE;
      const n = pts.length, mid = [pts.reduce((a, q) => a + q[0], 0) / n, pts.reduce((a, q) => a + q[1], 0) / n];
      const pos = [], col = [], edges = [], rgbc = rgb8(c);
      const tri = (a, b, e) => { pos.push(...a, ...b, ...e); col.push(...rgbc); };
      const P = (q, z) => [q[0], q[1], z];
      for (let i2 = 0; i2 < n; i2++) {
        const q = pts[i2], r = pts[(i2 + 1) % n];
        tri(P(mid, d / 2), P(q, d / 2), P(r, d / 2)); tri(P(mid, -d / 2), P(r, -d / 2), P(q, -d / 2));
        tri(P(q, -d / 2), P(r, -d / 2), P(r, d / 2)); tri(P(q, -d / 2), P(r, d / 2), P(q, d / 2));
        edges.push(q[0], q[1], d / 2, r[0], r[1], d / 2, q[0], q[1], -d / 2, r[0], r[1], -d / 2);
      }
      const low = Math.min(...pts.map((q) => q[1])), high2 = Math.max(...pts.map((q) => q[1]));
      const model = { pos: Float32Array.from(pos), col: Uint8Array.from(col), edges: Float32Array.from(edges), dims: { h: low + high2 }, alpha: glassy ? 0.95 : 0 }; // so that its middle sits at mid-height
      b3.mesh(model, (x, y, z) => { const q = at(x, yy + d / 2 + z); return [q.x, base + y0 + y, q.y]; });
    };
    const ring = (rx, rz, cz, n = 36) => Array.from({ length: n }, (_, q) => { const a = (q / n) * Math.PI * 2; return [Math.cos(a) * rx, cz + Math.sin(a) * rz]; });
    const archOutline = (tt, n = 20) => [[-hw, 0], [hw, 0], ...Array.from({ length: n + 1 }, (_, q) => { const a = (q / n) * Math.PI; return [hw * Math.cos(a), tt - hw + hw * Math.sin(a)]; })];
    const rectOutline = (tt) => [[-hw, 0], [hw, 0], [hw, tt], [-hw, tt]];
    const shrink = (pts, rim) => { const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2, sx = Math.max(0.2, 1 - rim / ((Math.max(...xs) - Math.min(...xs)) / 2)), sz = Math.max(0.2, 1 - rim / ((Math.max(...zs) - Math.min(...zs)) / 2)); return pts.map((q) => [cx + (q[0] - cx) * sx, cz + (q[1] - cz) * sz]); };
    const panel = (frameC, outline, y0 = 0) => { // a framed mirror: the frame, with the glass a hair proud of its face
      plate(outline, y0, -front, h, frameC);
      plate(shrink(outline, 0.035), y0, front - 0.004, 0.006, PANE);
    };
    const bulbs = (n, x0, x1, z) => { for (let i = 0; i <= n; i++) pole(x0 + ((x1 - x0) * i) / n, front + 0.004, 0.014, z, z + 0.028, C.pillow); };

    const legged = (seat, c = C.wood) => {
      const t = Math.min(0.05, w / 8, h / 8);
      for (const x of [-hw, hw - t]) for (const y of [-front, front - t]) box(x, y, t, t, 0, seat - 0.05, c);
    };
    const seatBack = (seat, backTop, c = C.fabric) => {
      box(-hw, -front, w, h, 0, 0.42, C.wood);
      box(-hw + 0.02, -front + 0.1, w - 0.04, h - 0.1, 0.42, seat, c);
      box(-hw + 0.02, -front, w - 0.04, 0.1, seat, backTop, c);
    };
    const wallPlate = (at, tall, depth = 0.04) => box(-hw, -front, w, Math.min(h, depth), hung(at), hung(at) + tall, C.white);
    const poolWith = (outline) => {
      outline(0, 0.07, C.paving);
      outline(0.15, 0.075, C.water, { alpha: 0.8 });
    };
    const poolBox = (shapeRound) => {
      if (shapeRound) {
        round(0, 0, w / 2, h / 2, 0, 0.07, C.paving);
        round(0, 0, w / 2 - 0.15, h / 2 - 0.15, 0.07, 0.075, C.water, { alpha: 0.8 });
      } else {
        box(-hw, -front, w, h, 0, 0.07, C.paving);
        box(-hw + 0.15, -front + 0.15, w - 0.3, h - 0.3, 0.07, 0.075, C.water, { alpha: 0.8 });
      }
    };
    const bush = (c = C.leaf, count = 3) => {
      const r = rad;
      round(0, 0, r, r, 0, high(0.7), c, { alpha: 1 });
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.5;
        round(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.55, r * 0.55, 0.1, high(0.7) * 1.05, c);
      }
    };

    const shape = {
      dresser: () => drawers(top, top > 1.1 ? 5 : 3, w > 0.9 ? 2 : 1),
      vanity: () => drawers(top, 2, w > 0.7 ? 2 : 1),
      nightstand: () => drawers(top, 2),
      filing: () => drawers(top, 4, 1, C.metal),
      sideboard: () => doors(top, Math.max(2, Math.round(w / 0.5))),
      cabinet: () => doors(top, Math.max(1, Math.round(w / 0.5))),
      basecab: () => { doors(0.86, Math.max(1, Math.round(w / 0.55))); box(-hw - 0.01, -front, w + 0.02, h + 0.01, 0.86, 0.9, C.darkwood); },
      cornercab: () => { doors(0.86, 1); box(-hw - 0.01, -front, w + 0.02, h + 0.01, 0.86, 0.9, C.darkwood); },
      pantry: () => doors(high(2.1), 2),
      wallcab: () => doors(top, Math.max(1, Math.round(w / 0.5)), C.wood, 0, hung(1.4)),
      bookshelf: () => shelving(top, 0.34),
      closetshelf: () => shelving(top, 0.4),
      winerack: () => shelving(top, 0.22),
      lockers: () => {
        const n = Math.max(2, Math.round(w / 0.3)), dw = w / n;
        box(-hw, -front, w, h - 0.02, 0.08, top, C.metal);
        box(-hw, -front, w, h, 0, 0.08, C.black);
        for (let i = 0; i < n; i++) {
          box(-hw + i * dw + 0.005, front - 0.02, dw - 0.01, 0.02, 0.09, top - 0.02, C.metal);
          for (const y of [top - 0.2, top - 0.25]) box(-hw + i * dw + dw * 0.25, front - 0.026, dw * 0.5, 0.006, y, y + 0.015, C.black);
          box(-hw + i * dw + dw * 0.4, front - 0.032, 0.03, 0.012, top * 0.5, top * 0.5 + 0.06, C.black);
        }
      },
      server: () => {
        box(-hw, -front, w, h, 0, top, C.black);
        box(-hw + 0.03, front - 0.02, w - 0.06, 0.02, 0.05, top - 0.05, C.metal);
        for (let y = 0.2; y < top - 0.2; y += 0.12) box(-hw + 0.06, front - 0.03, w - 0.12, 0.01, y, y + 0.035, C.grey);
      },

      /* ---------- kitchen and laundry ---------- */
      washer: () => {
        box(-hw, -front, w, h - 0.02, 0, top, C.white);
        round(0, front - 0.02, w * 0.32, 0.012, top * 0.3, top * 0.3 + w * 0.6, C.metal);
        box(-hw + 0.02, front - 0.02, w - 0.04, 0.02, top - 0.14, top - 0.02, C.grey);
        for (let i = 0; i < 3; i++) round(-w * 0.25 + i * w * 0.25, front - 0.03, 0.02, 0.012, top - 0.1, top - 0.06, C.black);
      },
      dryer: () => { box(-hw, -front, w, h - 0.02, 0, top, C.white); round(0, front - 0.02, w * 0.3, 0.012, top * 0.3, top * 0.3 + w * 0.56, C.glass, { alpha: 0.5 }); box(-hw + 0.02, front - 0.02, w - 0.04, 0.02, top - 0.14, top - 0.02, C.grey); },
      washstack: () => { box(-hw, -front, w, h - 0.02, 0, top, C.white); for (const y of [top * 0.22, top * 0.72]) round(0, front - 0.02, w * 0.27, 0.012, y, y + w * 0.5, C.metal); box(-hw + 0.02, front - 0.02, w - 0.04, 0.02, top * 0.5 - 0.04, top * 0.5 + 0.1, C.grey); },
      dishwasher: () => {
        box(-hw, -front, w, h - 0.02, 0, top, C.metal);
        box(-hw + 0.01, front - 0.02, w - 0.02, 0.02, 0.05, top - 0.04, C.metal);
        box(-hw + 0.06, front - 0.04, w - 0.12, 0.02, top - 0.12, top - 0.1, C.black);
        box(-hw + 0.01, front - 0.02, w - 0.02, 0.02, top - 0.1, top - 0.02, C.black);
      },
      range: () => {
        box(-hw, -front, w, h - 0.02, 0, top, C.metal);
        const cols = w > 0.8 ? 3 : 2;
        for (let r = 0; r < 2; r++) for (let i = 0; i < cols; i++) {
          const x = -hw + (w / cols) * (i + 0.5), y = -front + h * 0.3 + r * h * 0.4;
          round(x, y, 0.07, 0.07, top, top + 0.012, C.black);
          round(x, y, 0.035, 0.035, top + 0.012, top + 0.02, C.metal);
        }
        box(-hw + 0.04, front - 0.03, w - 0.08, 0.03, top * 0.6, top * 0.6 + 0.025, C.metal);
        box(-hw + 0.03, front - 0.02, w - 0.06, 0.02, 0.05, top * 0.58, C.black);
      },
      cooktop: () => {
        box(-hw, -front, w, h, 0, 0.04, C.black);
        const cols = w > 0.7 ? 3 : 2;
        for (let r = 0; r < 2; r++) for (let i = 0; i < cols; i++) {
          round(-hw + (w / cols) * (i + 0.5), -front + h * 0.27 + r * h * 0.46, Math.min(0.09, w / 8), Math.min(0.09, w / 8), 0.04, 0.052, C.metal);
        }
      },
      walloven: () => {
        box(-hw, -front, w, h - 0.02, 0, top, C.metal);
        box(-hw + 0.04, front - 0.025, w - 0.08, 0.025, top * 0.15, top * 0.45, C.black);
        box(-hw + 0.04, front - 0.025, w - 0.08, 0.025, top * 0.5, top * 0.8, C.black);
        box(-hw + 0.06, front - 0.045, w - 0.12, 0.02, top * 0.46, top * 0.48, C.metal);
      },
      microwave: () => {
        box(-hw, -front, w, h, 0, 0.3, C.metal);
        box(-hw + 0.02, front - 0.02, w * 0.7, 0.02, 0.04, 0.26, C.black);
        box(hw - w * 0.22, front - 0.02, w * 0.18, 0.02, 0.04, 0.26, C.grey);
      },
      hood: () => {
        const base = hung(1.5);
        box(-hw, -front, w, h, base, base + 0.12, C.metal);
        box(-hw * 0.35, -front * 0.35, w * 0.35, h * 0.35, base + 0.12, base + 0.9, C.metal);
      },
      frenchfridge: () => {
        box(-hw, -front, w, h - 0.03, 0, top, C.metal);
        box(-hw + 0.004, front - 0.03, w / 2 - 0.006, 0.03, top * 0.32, top - 0.02, C.metal);
        box(0.002, front - 0.03, w / 2 - 0.006, 0.03, top * 0.32, top - 0.02, C.metal);
        box(-hw + 0.004, front - 0.03, w - 0.008, 0.03, 0.02, top * 0.32 - 0.006, C.metal);
        handle(-0.03, top * 0.62, 0.35, front - 0.045); handle(0.03, top * 0.62, 0.35, front - 0.045);
      },
      freezer: () => {
        box(-hw, -front, w, h - 0.03, 0, top, C.white);
        box(-hw + 0.004, front - 0.03, w - 0.008, 0.03, 0.02, top - 0.02, C.white);
        handle(hw - 0.06, top * 0.5, 0.3, front - 0.045);
      },
      appliance: () => { box(-hw, -front, w, h - 0.03, 0, top, C.metal); box(-hw + 0.004, front - 0.03, w - 0.008, 0.03, 0.02, top - 0.02, C.metal); handle(hw - 0.06, top * 0.6, 0.2, front - 0.045); },
      winecooler: () => { box(-hw, -front, w, h - 0.03, 0, top, C.metal); box(-hw + 0.04, front - 0.03, w - 0.08, 0.03, 0.04, top - 0.04, C.glass, { alpha: 0.4 }); },
      icemaker: () => { box(-hw, -front, w, h, 0, top, C.metal); box(-hw + 0.02, front - 0.02, w - 0.04, 0.02, 0.03, top - 0.03, C.grey); },
      trashpull: () => { box(-hw, -front, w, h, 0, 0.6, C.wood); box(-hw + 0.01, front - 0.02, w - 0.02, 0.02, 0.04, 0.56, C.wood); handle(0, 0.5, 0.14); },
      bin: () => { round(0, 0, rad, rad, 0, 0.6, C.grey); round(0, 0, rad + 0.01, rad + 0.01, 0.6, 0.64, C.black); },
      chest: () => {
        box(-hw, -front, w, h, 0, top * 0.8, C.wood);
        box(-hw - 0.01, -front - 0.01, w + 0.02, h + 0.02, top * 0.8, top, C.darkwood);
        box(-0.03, front, 0.06, 0.012, top * 0.7, top * 0.9, C.metal);
      },
      drainsink: () => {
        const t = 0.9;
        box(-hw, -front, w, h, 0, t - 0.06, C.grey);
        box(-hw, -front, w, h, t - 0.06, t, C.metal);
        for (let i = 0; i < 6; i++) box(hw - w * 0.4 + i * ((w * 0.4) / 6), -front + 0.06, 0.012, h - 0.12, t, t + 0.012, C.metal);
        box(-hw + w * 0.25, -front + 0.05, 0.04, 0.05, t, t + 0.18, C.metal);
      },
      laundrysink: () => { box(-hw, -front, w, h, 0, 0.55, C.wood); box(-hw, -front, w, h, 0.55, 0.85, C.white); box(-hw + 0.04, -front + 0.04, w - 0.08, h - 0.08, 0.6, 0.85, C.water, { alpha: 0.3 }); box(-0.02, -front, 0.04, 0.05, 0.85, 1.0, C.metal); },
      ucounter: () => {
        const d = Math.min(0.6, w * 0.3, h * 0.45), t = top;
        const g = k.group;
        g('back', () => box(-hw + d, -front, w - 2 * d, d, 0, t, C.grey));
        g('left', () => box(-hw, -front, d, h, 0, t, C.grey));
        g('right', () => box(hw - d, -front, d, h, 0, t, C.grey));
        g('top', () => { box(-hw, -front, w, d, t, t + 0.03, C.darkwood); box(-hw, -front + d, d, h - d, t, t + 0.03, C.darkwood); box(hw - d, -front + d, d, h - d, t, t + 0.03, C.darkwood); });
      },
      bar: () => {
        const bar = h * 0.45;
        box(-hw, -front, w, bar, 0, top - 0.04, C.grey); box(-hw - 0.02, -front, w + 0.04, bar + 0.05, top - 0.04, top, C.darkwood);
        const n = Math.max(2, Math.round(w / 0.6));
        for (let i = 0; i < n; i++) {
          const x = -hw + (w / n) * (i + 0.5);
          pole(x, front - 0.2, 0.025, 0, 0.62, C.metal); round(x, front - 0.2, 0.17, 0.17, 0.62, 0.69, C.black); round(x, front - 0.2, 0.15, 0.15, 0.69, 0.72, C.fabric);
        }
      },
      stool: () => {
        const r = rad * 0.8;
        pole(0, 0, 0.025, 0, top - 0.05, C.metal); round(0, 0, r, r, top - 0.05, top, C.fabric); round(0, 0, r, r * 0.9, 0, 0.02, C.metal);
        round(0, 0, r * 0.7, r * 0.7, top * 0.3, top * 0.3 + 0.02, C.metal);
      },
      barcounter: () => { box(-hw, -front, w, h, 0, top - 0.04, C.wood); box(-hw - 0.03, -front - 0.03, w + 0.06, h * 0.5, top - 0.04, top, C.darkwood); box(-hw, front - 0.04, w, 0.04, 0.12, 0.17, C.metal); },
      checkout: () => { box(-hw, -front, w, h, 0, top - 0.04, C.grey); box(-hw - 0.02, -front, w + 0.04, h + 0.02, top - 0.04, top, C.darkwood); box(-hw + 0.1, -front + 0.1, 0.4, 0.3, top, top + 0.25, C.black); },
      reception: () => { box(-hw, -front, w, h * 0.6, 0, top - 0.04, C.wood); box(-hw, -front, w, h * 0.6, top - 0.04, top, C.darkwood); box(-hw + 0.05, -front, w - 0.1, h * 0.25, top, top + 0.15, C.wood); },

      /* ---------- seating, storage and the rooms of a house ---------- */
      bench: () => { box(-hw, -front, w, h, top * 0.9, top, C.wood); legged(top); },
      mudbench: () => { box(-hw, -front, w, h, 0.42, 0.47, C.wood); legged(0.47); box(-hw, -front, w, 0.04, 0.47, 1.4, C.wood); for (let i = 0; i < 4; i++) box(-hw + (w / 4) * (i + 0.5), -front + 0.04, 0.02, 0.05, 1.2, 1.24, C.metal); box(-hw, -front, w, h, 0.1, 0.12, C.wood); },
      windowseat: () => { box(-hw, -front, w, h, 0, 0.4, C.wood); box(-hw + 0.02, -front, w - 0.04, h - 0.02, 0.4, 0.48, C.fabric); },
      windowseatstore: () => { drawers(0.4, 1, Math.max(1, Math.round(w / 0.5)), C.wood, 0); box(-hw + 0.02, -front, w - 0.04, h - 0.02, 0.4, 0.48, C.fabric); },
      bayseat: () => { box(-hw, -front, w, h, 0, 0.4, C.wood); box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.04, 0.4, 0.48, C.fabric); },
      // as in the plan: a tower of shelves at each end and the cushioned seat between them, open under the window
      seatshelves: () => {
        const side = Math.min(0.45, w * 0.22), tall = 2.0;
        for (const x0 of [-hw, hw - side]) {
          box(x0, -front, 0.025, h, 0, tall, C.wood); box(x0 + side - 0.025, -front, 0.025, h, 0, tall, C.wood);
          box(x0 + 0.025, -front, side - 0.05, 0.012, 0, tall, C.darkwood);
          for (let y = 0; y < tall - 0.1; y += 0.38) box(x0 + 0.025, -front + 0.012, side - 0.05, h - 0.012, y, y + 0.022, C.wood);
          box(x0, -front, side, h, tall - 0.022, tall, C.wood);
        }
        box(-hw + side, -front, w - 2 * side, h, 0, 0.4, C.wood); box(-hw + side + 0.02, -front, w - 2 * side - 0.04, h - 0.02, 0.4, 0.48, C.fabric);
      },
      banquette: () => seatBack(0.5, 1.05),
      nook: () => seatBack(0.5, 1.05),
      lbanquette: () => { seatBack(0.5, 1.05); box(-hw, -front, 0.1, h, 0.5, 1.05, C.fabric); },
      ottoman: () => {
        box(-hw, -front, w, h, 0.08, 0.4, C.fabric); box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.04, 0.4, 0.44, C.fabric);
        for (const x of [-hw + 0.05, hw - 0.09]) for (const y of [-front + 0.05, front - 0.09]) box(x, y, 0.04, 0.04, 0, 0.08, C.darkwood);
      },
      beanbag: () => { round(0, 0, rad, rad, 0, 0.18, C.fabric); round(0, 0, rad * 0.85, rad * 0.85, 0.18, 0.34, C.fabric); round(0, 0, rad * 0.55, rad * 0.55, 0.34, 0.42, C.fabric); },
      mirror: () => { box(-hw, -front, w, h, 0, 0.04, C.darkwood); box(-0.02, -0.02, 0.04, 0.04, 0, 0.2, C.darkwood); box(-hw, -0.02, w, 0.04, 0.1, top, C.darkwood); box(-hw + 0.04, 0.02, w - 0.08, 0.005, 0.14, top - 0.04, PANE, { alpha: 0.95 }); },
      valet: () => { box(-hw, -front, w, h, 0, 0.03, C.darkwood); pole(0, 0, 0.012, 0.03, 1.0, C.darkwood); box(-hw * 0.7, -0.01, w * 0.7, 0.02, 1.0, 1.02, C.darkwood); box(-hw * 0.4, -0.01, w * 0.4, 0.02, 0.6, 0.62, C.darkwood); },
      loft: () => {
        for (const x of [-hw, hw - 0.05]) for (const y of [-front, front - 0.05]) box(x, y, 0.05, 0.05, 0, 1.6, C.darkwood);
        box(-hw, -front, w, h * 0.55, 1.3, 1.4, C.white); box(-hw + 0.03, -front + 0.03, w - 0.06, h * 0.5, 1.4, 1.5, C.fabric); box(-hw, -front, w, 0.04, 1.4, 1.6, C.darkwood);
        box(-hw + 0.1, front - 0.5, w - 0.3, 0.5, 0.7, 0.74, C.wood);
        for (const x of [-hw + 0.12, hw - 0.28]) box(x, front - 0.1, 0.04, 0.04, 0, 0.7, C.darkwood);
      },
      playpen: () => {
        for (const [x, y, bw, bh] of [[-hw, -front, w, 0.02], [-hw, front - 0.02, w, 0.02], [-hw, -front, 0.02, h], [hw - 0.02, -front, 0.02, h]]) box(x, y, bw, bh, 0, 0.7, C.wood);
        box(-hw, -front, w, h, 0, 0.03, C.fabric);
      },
      screen: () => { box(-hw, -0.02, w, 0.04, 0.2, 1.8, C.white); box(-hw * 0.9, -0.1, 0.04, 0.2, 0, 0.2, C.black); box(hw * 0.9 - 0.04, -0.1, 0.04, 0.2, 0, 0.2, C.black); },
      divider: () => { const n = Math.max(3, Math.round(w / 0.45)), pw = w / n; for (let i = 0; i < n; i++) box(-hw + i * pw, (i % 2 ? 0.07 : -0.07) - 0.01, pw - 0.01, 0.02, 0, 1.7, i % 2 ? C.wood : C.darkwood); },
      coatrack: () => { round(0, 0, rad * 0.8, rad * 0.8, 0, 0.03, C.darkwood); pole(0, 0, 0.02, 0.03, top, C.darkwood); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; box(Math.cos(a) * 0.08 - 0.01, Math.sin(a) * 0.08 - 0.01, 0.02, 0.02, top - 0.08, top - 0.02, C.darkwood); } },
      curtain: () => { const n = Math.max(4, Math.round(w / 0.12)); for (let i = 0; i < n; i++) box(-hw + (w / n) * i, i % 2 ? 0.02 : -0.02, w / n - 0.004, 0.025, 0.1, 2.3, C.fabric); box(-hw, -0.03, w, 0.02, 2.3, 2.34, C.metal); },
      fireplace: () => { box(-hw, -front, w, h * 0.3, 0, 1.1, C.paving); box(-hw, -front, w, h, 0, 0.1, C.paving); box(-hw * 0.55, -front + 0.02, w * 0.55, h * 0.3, 0.12, 0.8, C.black); box(-hw - 0.05, -front, w + 0.1, h * 0.35, 1.1, 1.14, C.darkwood); },
      cornerfire: () => { box(-hw, -front, w, h, 0, 0.1, C.paving); box(-hw, -front, w, h, 0.1, 1.1, C.paving); box(-hw * 0.5, front * 0.2, w * 0.5, h * 0.2, 0.2, 0.7, C.black); },
      woodstove: () => {
        for (const x of [-hw + 0.03, hw - 0.08]) for (const y of [-front + 0.03, front - 0.08]) box(x, y, 0.05, 0.05, 0, 0.12, C.black);
        box(-hw, -front, w, h, 0.12, top, C.black); box(-hw + 0.06, front - 0.02, w - 0.12, 0.02, 0.25, top - 0.15, C.metal); pole(0, -front * 0.3, 0.07, top, 2.4, C.black);
      },
      piano: () => {
        box(-hw, -front, w, h * 0.55, 0, 1.2, C.black); box(-hw + 0.02, -front * 0.1, w - 0.04, h * 0.2, 0.7, 0.75, C.white);
        for (let i = 0; i < 14; i++) box(-hw + 0.05 + i * ((w - 0.1) / 14), front * 0.1 - 0.05, (w - 0.1) / 14 - 0.004, h * 0.12, 0.75, 0.77, C.white);
        for (const x of [-hw + 0.04, hw - 0.1]) box(x, front - 0.1, 0.06, 0.06, 0, 0.7, C.black);
        box(-hw, -front * 0.1, w, h * 0.12, 0.65, 0.7, C.black);
      },
      grand: () => {
        box(-hw, -front, w, h, 0.7, 0.92, C.black); box(-hw, -front, w * 0.5, h, 0.92, 1.0, C.black);
        for (const [x, y] of [[-hw + 0.1, -front + 0.1], [hw - 0.16, -front + 0.1], [-0.03, front - 0.16]]) box(x, y, 0.06, 0.06, 0, 0.7, C.black);
        box(-hw * 0.3, front - 0.3, w * 0.6, 0.25, 0.6, 0.66, C.white);
      },
      aquarium: () => { box(-hw, -front, w, h, 0, 0.7, C.wood); box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.04, 0.7, high(1.2), C.water, { alpha: 0.35 }); box(-hw, -front, w, h, high(1.2), high(1.2) + 0.04, C.black); },
      speaker: () => { box(-hw, -front, w, h, 0, top, C.black); round(0, front - 0.02, w * 0.28, 0.012, top * 0.3, top * 0.3 + w * 0.56, C.grey); },
      walltv: () => { box(-hw, -0.03, w, 0.05, hung(0.9), hung(0.9) + 0.65, C.black); box(-hw * 0.9, 0.01, w * 0.9, 0.005, hung(0.9) + 0.04, hung(0.9) + 0.61, C.grey); },
      whiteboard: () => { box(-hw, -0.02, w, 0.04, hung(0.9), hung(0.9) + 1.1, C.white); box(-hw, 0.02, w, 0.03, hung(0.9), hung(0.9) + 0.03, C.grey); },
      lamp: () => { round(0, 0, 0.12, 0.12, 0, 0.03, C.black); pole(0, 0, 0.01, 0.03, 1.4, C.black); round(0, 0, rad, rad, 1.4, 1.65, C.pillow); },
      tablelamp: () => { round(0, 0, 0.06, 0.06, 0, 0.03, C.black); pole(0, 0, 0.012, 0.03, 0.3, C.black); round(0, 0, rad, rad, 0.3, 0.5, C.pillow); },
      streetlamp: () => { round(0, 0, 0.1, 0.1, 0, 0.1, C.black); pole(0, 0, 0.04, 0.1, 3.2, C.black); box(-0.12, -0.08, 0.24, 0.16, 3.2, 3.35, C.black); },
      sconce: () => box(-hw, -front, w, h, hung(1.7), hung(1.7) + 0.2, C.metal),
      flood: () => box(-hw, -front, w, h, hung(2.6), hung(2.6) + 0.18, C.black),

      /* ---------- bathroom ---------- */
      bidet: () => { box(-hw * 0.9, -front, w * 0.9, h * 0.2, 0, 0.4, C.white); round(0, h * 0.1, w * 0.4, h * 0.38, 0, 0.4, C.white); round(0, h * 0.1, w * 0.3, h * 0.28, 0.4, 0.42, C.black); box(-0.02, -front, 0.04, 0.05, 0.4, 0.5, C.metal); },
      urinal: () => { round(0, -front + 0.15, w * 0.4, 0.16, hung(0.5), hung(0.5) + 0.65, C.white); box(-w * 0.3, -front, w * 0.6, 0.05, hung(0.5), hung(0.5) + 0.7, C.white); },
      towelrail: () => { for (const y of [0.9, 1.0, 1.1]) box(-hw, -0.01, w, 0.02, y, y + 0.02, C.metal); for (const x of [-hw, hw - 0.02]) box(x, -0.01, 0.02, 0.02, 0.88, 1.12, C.metal); },
      grabbar: () => { box(-hw, -0.02, w, 0.04, 0.85, 0.89, C.metal); for (const x of [-hw, hw - 0.03]) box(x, -0.03, 0.03, 0.06, 0.82, 0.92, C.metal); },
      sauna: () => {
        box(-hw, -front, w, 0.05, 0, 2.1, C.wood); box(-hw, front - 0.05, w, 0.05, 0, 2.1, C.wood); box(-hw, -front, 0.05, h, 0, 2.1, C.wood); box(hw - 0.05, -front, 0.05, h, 0, 2.1, C.wood);
        box(-hw + 0.05, -front + 0.05, w - 0.1, h * 0.35, 0.45, 0.5, C.wood); box(-hw + 0.05, -front + 0.05, w - 0.1, h * 0.2, 0.9, 0.95, C.wood);
        box(-hw + 0.1, front - 0.3, 0.3, 0.25, 0, 0.3, C.black);
      },
      hottub: () => {
        if (el.round) { round(0, 0, rad, rad, 0, 0.9, C.wood); round(0, 0, rad * 0.85, rad * 0.85, 0.9, 0.93, C.water, { alpha: 0.7 }); round(0, 0, rad * 0.95, rad * 0.95, 0.88, 0.9, C.white); }
        else { box(-hw, -front, w, h, 0, 0.9, C.wood); box(-hw + 0.1, -front + 0.1, w - 0.2, h - 0.2, 0.9, 0.93, C.water, { alpha: 0.7 }); }
      },

      /* ---------- heating, cooling, utilities ---------- */
      radiator: () => { const n = Math.max(3, Math.round(w / 0.08)); for (let i = 0; i < n; i++) box(-hw + (w / n) * i, -front, w / n - 0.012, h, 0.1, top, C.white); box(-hw, -front, w, 0.02, 0.2, 0.24, C.white); box(-hw, -front, w, 0.02, top - 0.12, top - 0.08, C.white); },
      baseboard: () => { box(-hw, -front, w, h, 0.08, 0.3, C.white); for (let y = 0.12; y < 0.28; y += 0.04) box(-hw + 0.01, front - 0.01, w - 0.02, 0.012, y, y + 0.015, C.grey); },
      furnace: () => { box(-hw, -front, w, h, 0, top, C.metal); box(-hw + 0.05, front - 0.02, w - 0.1, 0.02, 0.1, top * 0.6, C.grey); pole(hw * 0.4, -front * 0.4, 0.08, top, top + 0.5, C.metal); },
      acunit: () => { box(-hw, -front, w, h, hung(2.0), hung(2.0) + 0.3, C.white); for (let i = 0; i < 4; i++) box(-hw + 0.04, front - 0.012, w - 0.08, 0.012, hung(2.0) + 0.04 + i * 0.05, hung(2.0) + 0.06 + i * 0.05, C.grey); },
      condenser: () => { box(-hw, -front, w, h, 0, 0.75, C.grey); round(0, 0, rad * 0.76, rad * 0.76, 0.75, 0.78, C.black); for (let i = -1; i <= 1; i++) box(-0.2, i * 0.1 - 0.005, 0.4, 0.01, 0.78, 0.8, C.metal); },
      heater: () => { round(0, 0, rad, rad, 0, top, C.white); round(0, 0, rad * 0.15, rad * 0.15, top, top + 0.15, C.metal); box(-0.04, rad - 0.04, 0.08, 0.04, 0.25, 0.4, C.black); },
      softener: () => { round(-w * 0.15, 0, rad * 0.55, rad * 0.55, 0, 1.1, C.fabric); box(w * 0.1, -h * 0.3, w * 0.35, h * 0.6, 0, 0.5, C.black); },
      sump: () => { round(0, 0, rad, rad, 0, 0.02, C.grey); round(0, 0, rad * 0.8, rad * 0.8, 0.02, 0.04, C.black); },
      ironing: () => { box(-hw, -front * 0.3, w, h * 0.3, 0.88, 0.9, C.fabric); for (const x of [-hw * 0.6, hw * 0.6]) box(x - 0.01, -front * 0.4, 0.02, h * 0.6, 0, 0.88, C.metal); },
      dryrack: () => { for (const x of [-hw, hw - 0.02]) box(x, -front, 0.02, h, 0, top, C.metal); for (let y = 0.25; y < top; y += 0.2) box(-hw, -0.01, w, 0.02, y, y + 0.015, C.metal); },
      vacuum: () => { round(0, 0, rad, rad, 0.05, 0.4, C.fabric); pole(0, 0, 0.015, 0.4, 1.1, C.metal); },
      printer: () => { box(-hw, -front, w, h, 0, 0.3, C.white); box(-hw + 0.04, -front + 0.04, w - 0.08, h * 0.5, 0.3, 0.34, C.grey); box(-hw, front - 0.03, w, 0.03, 0.12, 0.16, C.black); },
      copier: () => { box(-hw, -front, w, h, 0, top - 0.06, C.white); box(-hw - 0.01, -front, w + 0.02, h * 0.7, top - 0.06, top, C.grey); box(-hw + 0.04, front - 0.02, w - 0.08, 0.02, 0.1, 0.5, C.metal); },
      safe: () => { box(-hw, -front, w, h, 0, 0.6, C.black); box(-hw + 0.04, front - 0.02, w - 0.08, 0.02, 0.04, 0.56, C.metal); round(0, front - 0.03, 0.04, 0.012, 0.26, 0.34, C.black); },
      watercooler: () => { box(-hw, -front, w, h, 0, 1.0, C.white); round(0, 0, w * 0.3, w * 0.3, 1.0, 1.45, C.water, { alpha: 0.5 }); },
      cubicle: () => {
        for (const [x, y, bw, bh] of [[-hw, -front, w, 0.05], [-hw, -front, 0.05, h], [hw - 0.05, -front, 0.05, h]]) box(x, y, bw, bh, 0, 1.4, C.grey);
        box(-hw + 0.05, -front + 0.05, w - 0.1, 0.6, 0.72, 0.76, C.wood);
      },
      panel: () => { box(-hw, -front, w, h, hung(1.2), hung(1.2) + 0.6, C.grey); box(-hw + 0.04, front - 0.008, w - 0.08, 0.008, hung(1.2) + 0.05, hung(1.2) + 0.55, C.metal); },
      evcharger: () => { box(-hw, -front, w, h, hung(0.9), hung(0.9) + 0.4, C.white); box(-hw * 0.4, front - 0.02, w * 0.4, 0.02, hung(0.9) + 0.1, hung(0.9) + 0.35, C.black); },
      mower: () => { box(-hw * 0.8, -front * 0.7, w * 0.8, h * 0.8, 0.1, 0.4, C.leaf); for (const [x, y] of [[-hw, -front], [hw - 0.06, -front], [-hw, front - 0.06], [hw - 0.06, front - 0.06]]) box(x, y, 0.06, 0.06, 0, 0.1, C.black); box(-hw * 0.8, -0.01, 0.02, 0.02, 0.4, 1.0, C.metal); box(-hw * 0.8, -front * 0.7, 0.02, h * 0.8, 1.0, 1.03, C.metal); },

      /* ---------- outdoors ---------- */
      lounger: () => { legged(0.35, C.metal); box(-hw, -front, w, h * 0.65, 0.3, 0.38, C.fabric); box(-hw, front * 0.3, w, h * 0.35, 0.38, 0.72, C.fabric); },
      porchswing: () => { for (const x of [-hw, hw - 0.05]) box(x, -front, 0.05, 0.05, 0, 1.9, C.darkwood); box(-hw, -front, w, 0.05, 1.85, 1.9, C.darkwood); box(-hw + 0.1, -front + 0.15, w - 0.2, h - 0.3, 0.45, 0.5, C.wood); box(-hw + 0.1, -front + 0.15, w - 0.2, 0.05, 0.5, 0.95, C.wood); },
      parasol: () => { round(0, 0, 0.12, 0.12, 0, 0.04, C.black); pole(0, 0, 0.02, 0.04, 2.3, C.metal); round(0, 0, rad, rad, 2.2, 2.28, C.fabric); round(0, 0, rad * 0.4, rad * 0.4, 2.28, 2.4, C.fabric); },
      grill: () => { legged(0.75, C.black); box(-hw, -front, w, h, 0.75, 0.95, C.black); box(-hw, -front, w, 0.04, 0.95, 1.1, C.black); box(-hw, front - 0.04, w, 0.03, 0.8, 0.84, C.metal); },
      firepit: () => { round(0, 0, rad, rad, 0, 0.4, C.paving); round(0, 0, rad * 0.8, rad * 0.8, 0.4, 0.42, C.black); for (let i = 0; i < 5; i++) { const a = i * 1.3; round(Math.cos(a) * rad * 0.3, Math.sin(a) * rad * 0.3, rad * 0.16, rad * 0.16, 0.42, 0.6, C.darkwood); } },
      shed: () => { box(-hw, -front, w, h, 0, top, C.wood); box(-hw - 0.1, -front - 0.1, w + 0.2, h + 0.2, top, top + 0.06, C.darkwood); box(-hw * 0.9, -front - 0.08, w * 0.9 * 2 - w * 0.9 * 1.3 + 0.1, h + 0.16, top + 0.06, top + 0.22, C.darkwood); box(-hw * 0.3, front, w * 0.4, 0.03, 0, 2.0, C.darkwood); },
      pergola: () => { for (const x of [-hw, hw - 0.12]) for (const y of [-front, front - 0.12]) box(x, y, 0.12, 0.12, 0, 2.4, C.wood); box(-hw - 0.1, -front, w + 0.2, 0.1, 2.4, 2.55, C.wood); box(-hw - 0.1, front - 0.1, w + 0.2, 0.1, 2.4, 2.55, C.wood); for (let x = -hw; x <= hw - 0.05; x += 0.35) box(x, -front - 0.1, 0.05, h + 0.2, 2.55, 2.6, C.wood); },
      gazebo: () => { for (const x of [-hw, hw - 0.12]) for (const y of [-front, front - 0.12]) box(x, y, 0.12, 0.12, 0, 2.4, C.wood); box(-hw - 0.2, -front - 0.2, w + 0.4, h + 0.4, 2.4, 2.5, C.darkwood); box(-hw * 0.5, -front * 0.5, w * 0.5, h * 0.5, 2.5, 2.9, C.darkwood); box(-hw, -front, w, h, 0, 0.1, C.deck); },
      fence: () => { const n = Math.max(2, Math.round(w / 0.9)); for (let i = 0; i <= n; i++) box(-hw + (w - 0.1) * (i / n), -0.05, 0.1, 0.1, 0, top + 0.05, C.darkwood); for (let y = 0.2; y < top; y += 0.45) box(-hw, -0.02, w, 0.04, y, y + 0.06, C.wood); for (let x = -hw; x < hw - 0.08; x += 0.12) box(x, 0.02, 0.1, 0.015, 0.05, top, C.wood); },
      gate: () => { for (const x of [-hw, hw - 0.1]) box(x, -0.05, 0.1, 0.1, 0, top + 0.05, C.darkwood); box(-hw + 0.1, -0.02, w - 0.2, 0.04, 0.2, 0.28, C.wood); box(-hw + 0.1, -0.02, w - 0.2, 0.04, top - 0.3, top - 0.22, C.wood); for (let x = -hw + 0.1; x < hw - 0.18; x += 0.12) box(x, 0.02, 0.1, 0.015, 0.1, top - 0.1, C.wood); },
      railing: () => { const n = Math.max(2, Math.round(w / 1.2)); for (let i = 0; i <= n; i++) box(-hw + (w - 0.06) * (i / n), -0.03, 0.06, 0.06, 0, 1.0, C.metal); box(-hw, -0.03, w, 0.06, 0.96, 1.02, C.metal); box(-hw, -0.01, w, 0.02, 0.3, 0.33, C.metal); },
      mailbox: () => { box(-0.04, -0.04, 0.08, 0.08, 0, 1.0, C.darkwood); box(-w * 0.45, -h * 0.45, w * 0.9, h * 0.9, 1.0, 1.25, C.black); },
      bins: () => { for (let i = 0; i < 2; i++) { const x = -hw + (w / 2) * (i + 0.5); box(x - w * 0.22, -front + 0.05, w * 0.44, h - 0.1, 0, 0.9, i ? C.leaf : C.grey); box(x - w * 0.24, -front + 0.03, w * 0.48, h - 0.06, 0.9, 0.95, C.black); } },
      outdoorkitchen: () => { box(-hw, -front, w, h, 0, top - 0.04, C.paving); box(-hw - 0.02, -front - 0.02, w + 0.04, h + 0.04, top - 0.04, top, C.darkwood); box(-hw * 0.5, -front * 0.5, w * 0.35, h * 0.5, top, top + 0.3, C.black); },
      pizzaoven: () => { box(-hw, -front, w, h, 0, 0.9, C.paving); round(0, 0, rad * 0.8, rad * 0.8, 0.9, 1.1, C.pot); round(0, 0, rad * 0.55, rad * 0.55, 1.1, 1.3, C.pot); box(-0.12, front * 0.3, 0.24, 0.1, 0.95, 1.15, C.black); },
      hammock: () => { for (const x of [-hw, hw - 0.1]) pole(x + 0.05, 0, 0.05, 0, 1.5, C.darkwood); round(0, 0, w * 0.4, h * 0.3, 0.6, 0.64, C.fabric); },
      outdoorshower: () => { box(-hw, -front, w, 0.05, 0, 2.2, C.wood); box(-0.02, -front, 0.04, 0.2, 2.1, 2.2, C.metal); round(0, -front + 0.2, 0.08, 0.08, 2.1, 2.14, C.metal); },
      greenhouse: () => { box(-hw, -front, w, h, 0, 0.1, C.wood); box(-hw, -front, w, h, 0.1, high(2.2), C.glass, { alpha: 0.25 }); for (const x of [-hw, hw - 0.04]) for (const y of [-front, front - 0.04]) box(x, y, 0.04, 0.04, 0, high(2.2), C.metal); box(-hw, -front, w, h, high(2.2), high(2.2) + 0.04, C.metal); },
      fountain: () => { round(0, 0, rad, rad, 0, 0.4, C.paving); round(0, 0, rad * 0.88, rad * 0.88, 0.4, 0.43, C.water, { alpha: 0.7 }); pole(0, 0, 0.1, 0.1, 1.0, C.paving); round(0, 0, rad * 0.4, rad * 0.4, 0.9, 1.0, C.paving); },
      birdbath: () => { round(0, 0, rad * 0.5, rad * 0.5, 0, 0.05, C.paving); pole(0, 0, rad * 0.15, 0.05, 0.7, C.paving); round(0, 0, rad, rad, 0.7, 0.78, C.paving); round(0, 0, rad * 0.85, rad * 0.85, 0.78, 0.8, C.water, { alpha: 0.7 }); },
      doghouse: () => { box(-hw, -front, w, h, 0, 0.7, C.wood); box(-hw - 0.05, -front - 0.05, w + 0.1, h + 0.1, 0.7, 0.75, C.darkwood); box(-hw * 0.6, -front * 0.6, w * 0.6, h * 0.6, 0.75, 0.95, C.darkwood); box(-0.15, front - 0.02, 0.3, 0.025, 0.02, 0.5, C.black); },
      trampoline: () => { round(0, 0, rad, rad, 0.5, 0.56, C.black); round(0, 0, rad * 0.93, rad * 0.93, 0.56, 0.58, C.fabric); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(Math.cos(a) * rad * 0.9 - 0.02, Math.sin(a) * rad * 0.9 - 0.02, 0.04, 0.04, 0, 0.5, C.metal); } },
      swingset: () => { for (const x of [-hw, hw - 0.08]) for (const y of [-front, front - 0.08]) box(x, y, 0.08, 0.08, 0, 2.3, C.metal); box(-hw, -0.04, w, 0.08, 2.3, 2.4, C.metal); for (const x of [-w * 0.25, w * 0.25]) { box(x - 0.01, -0.01, 0.02, 0.02, 0.5, 2.3, C.metal); box(x - 0.15, -0.1, 0.3, 0.2, 0.45, 0.5, C.black); } },
      slide: () => { box(-hw, -front, w * 0.3, h * 0.3, 0, 1.2, C.wood); box(-hw, -front, w * 0.3, h * 0.3, 1.2, 1.25, C.deck); const n = 6; for (let i = 0; i < n; i++) box(-hw + w * 0.3 + (i * (w * 0.7)) / n, -0.1, (w * 0.7) / n, 0.2, 1.2 - ((i + 1) * 1.2) / n * 0.95, 1.25 - (i * 1.2) / n, C.metal); },
      sandbox: () => { box(-hw, -front, w, 0.06, 0, 0.25, C.wood); box(-hw, front - 0.06, w, 0.06, 0, 0.25, C.wood); box(-hw, -front, 0.06, h, 0, 0.25, C.wood); box(hw - 0.06, -front, 0.06, h, 0, 0.25, C.wood); box(-hw + 0.06, -front + 0.06, w - 0.12, h - 0.12, 0, 0.18, C.deck); },
      playhouse: () => { box(-hw, -front, w, h, 0, top, C.wood); box(-hw - 0.1, -front - 0.1, w + 0.2, h + 0.2, top, top + 0.06, C.darkwood); box(-hw * 0.7, -front * 0.7, w * 0.7, h * 0.7, top + 0.06, top + 0.4, C.darkwood); box(-0.2, front, 0.4, 0.03, 0, 1.1, C.black); },
      hoop: () => { box(-0.05, -0.05, 0.1, 0.1, 0, 3.0, C.metal); box(-0.45, 0.04, 0.9, 0.04, 2.9, 3.5, C.white); round(0, 0.38, 0.23, 0.23, 3.0, 3.03, C.pot); },

      /* ---------- pools and ground ---------- */
      swimpool: () => poolBox(false), lappool: () => poolBox(false), plungepool: () => poolBox(el.round), romanpool: () => poolBox(false),
      kidneypool: () => poolBox(true), freepool: () => poolBox(true), ovalpool: () => poolBox(true), roundpool: () => poolBox(true), spapool: () => poolBox(true),
      lpool: () => poolBox(false),
      pond: () => { poolBox(true); for (let i = 0; i < 7; i++) { const a = i * 0.9; round(Math.cos(a) * (w / 2 - 0.05), Math.sin(a) * (h / 2 - 0.05), 0.1, 0.08, 0, 0.12, C.grey); } },
      deck: () => { box(-hw, -front, w, h, 0, 0.02, C.darkwood); for (let y = -front; y < front - 0.01; y += 0.14) box(-hw, y + 0.005, w, 0.13, 0.02, 0.045, C.deck); },
      paving: () => { box(-hw, -front, w, h, 0, 0.012, C.paving); for (let x = -hw; x < hw - 0.05; x += 0.5) for (let y = -front; y < front - 0.05; y += 0.5) box(x + 0.01, y + 0.01, Math.min(0.48, hw - x), Math.min(0.48, front - y), 0.012, 0.03, C.paving); },
      pavers: () => { box(-hw, -front, w, h, 0, 0.012, C.pot); let row = 0; for (let y = -front; y < front - 0.04; y += 0.1, row++) for (let x = -hw + (row % 2 ? 0.1 : 0); x < hw - 0.04; x += 0.2) box(x + 0.005, y + 0.005, Math.min(0.19, hw - x), Math.min(0.09, front - y), 0.012, 0.03, C.pot); },
      driveway: () => { box(-hw, -front, w, h, 0, 0.012, C.grey); for (let x = -hw + 3; x < hw - 0.05; x += 3) box(x, -front, 0.012, h, 0.012, 0.016, C.black); },
      parking: () => { box(-hw, -front, w, h, 0, 0.012, C.grey); for (const x of [-hw, hw - 0.1]) box(x, -front, 0.1, h, 0.012, 0.02, C.white); },

      /* ---------- garden ---------- */
      shrub: () => bush(C.leaf, 4),
      flowershrub: () => { bush(C.leaf, 4); for (let i = 0; i < 6; i++) { const a = i * 1.1; round(Math.cos(a) * rad * 0.6, Math.sin(a) * rad * 0.6, 0.06, 0.06, high(0.7) * 0.9, high(0.7), C.pot); } },
      boxwood: () => { round(0, 0, rad, rad, 0, high(0.6) * 0.5, C.leaf); round(0, 0, rad * 0.85, rad * 0.85, high(0.6) * 0.5, high(0.6) * 0.8, C.leaf); round(0, 0, rad * 0.5, rad * 0.5, high(0.6) * 0.8, high(0.6), C.leaf); },
      hedge: () => { box(-hw, -front, w, h, 0, top * 0.8, C.leaf); box(-hw + 0.05, -front + 0.03, w - 0.1, h - 0.06, top * 0.8, top, C.leaf); },
      grasses: () => { for (let i = 0; i < 9; i++) { const a = i * 0.7, d = rad * (0.2 + (i % 3) * 0.28); round(Math.cos(a) * d, Math.sin(a) * d, rad * 0.22, rad * 0.22, 0, high(0.9) * (0.7 + (i % 3) * 0.15), C.lawn); } },
      flowerbed: () => { box(-hw, -front, w, h, 0, 0.1, C.darkwood); box(-hw + 0.06, -front + 0.06, w - 0.12, h - 0.12, 0.1, 0.15, C.black); for (let i = 0; i < Math.min(18, Math.round(w * h * 8)); i++) { const x = -hw + 0.15 + ((i * 0.37) % 1) * (w - 0.3), y = -front + 0.15 + ((i * 0.61) % 1) * (h - 0.3); round(x, y, 0.07, 0.07, 0.15, 0.3 + (i % 3) * 0.08, i % 2 ? C.pot : C.leaf); } },
      planter: () => { box(-hw, -front, w, h, 0, 0.45, C.wood); box(-hw + 0.04, -front + 0.04, w - 0.08, h - 0.08, 0.45, 0.5, C.black); bush(C.leaf, 3); },
      veggiebed: () => { box(-hw, -front, w, h, 0, 0.3, C.wood); box(-hw + 0.05, -front + 0.05, w - 0.1, h - 0.1, 0.3, 0.34, C.black); for (let x = -hw + 0.2; x < hw - 0.1; x += 0.3) box(x, -front + 0.1, 0.1, h - 0.2, 0.34, 0.5, C.leaf); },
      rock: () => { const pts = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2, r = 0.8 + 0.2 * Math.sin(i * 2.3); return k.at(Math.cos(a) * hw * r, Math.sin(a) * front * r); }); k.b3.prism(pts, k.base, k.base + high(0.4), C.grey); },
      stones: () => { for (let i = 0; i < Math.max(3, Math.round(w * 3)); i++) { const x = -hw + 0.15 + ((i * 0.31) % 1) * (w - 0.3), y = -front + 0.15 + ((i * 0.53) % 1) * (h - 0.3); round(x, y, 0.15, 0.13, 0, 0.03, C.grey); } },

      /* ---------- gym, garage, shop ---------- */
      treadmill: () => { box(-hw, -front, w, h * 0.8, 0.12, 0.25, C.black); box(-hw + 0.05, -front + 0.05, w - 0.1, h * 0.7, 0.25, 0.27, C.grey); for (const x of [-hw, hw - 0.04]) box(x, -front, 0.04, 0.04, 0.25, 1.2, C.black); box(-hw, -front, w, 0.1, 1.15, 1.3, C.black); },
      exbike: () => { box(-hw * 0.3, -front * 0.2, w * 0.3, h * 0.6, 0, 0.1, C.black); pole(0, 0, 0.03, 0.1, 1.0, C.metal); round(0, -front * 0.5, 0.15, 0.04, 0.4, 0.8, C.metal); box(-hw * 0.4, front * 0.4, w * 0.4, 0.2, 0.9, 0.95, C.black); box(-hw * 0.4, -front * 0.5, w * 0.4, 0.05, 1.0, 1.05, C.black); },
      elliptical: () => { box(-hw, -front, w, h, 0, 0.12, C.black); for (const x of [-hw * 0.6, hw * 0.6 - 0.04]) box(x, -front * 0.4, 0.04, 0.3, 0.12, 0.2, C.metal); box(-0.03, front * 0.6, 0.06, 0.06, 0.12, 1.5, C.black); },
      rower: () => { box(-hw, -0.03, w, 0.06, 0.2, 0.26, C.metal); box(hw - 0.2, -h * 0.4, 0.2, h * 0.8, 0, 0.5, C.black); box(-hw * 0.4, -0.12, 0.25, 0.24, 0.26, 0.32, C.black); },
      weightbench: () => { box(-hw, -front * 0.4, w, h * 0.4, 0.4, 0.5, C.black); legged(0.45, C.metal); box(-hw, -front, 0.05, h, 0.4, 1.2, C.metal); },
      squatrack: () => { for (const x of [-hw, hw - 0.06]) for (const y of [-front, front - 0.06]) box(x, y, 0.06, 0.06, 0, 2.3, C.metal); box(-hw, -front, w, 0.06, 2.24, 2.3, C.metal); box(-hw, -front, w, 0.04, 1.3, 1.34, C.metal); },
      dumbbells: () => { box(-hw, -front, w, h, 0, 0.1, C.black); for (let i = 0; i < 6; i++) round(-hw + (w / 6) * (i + 0.5), 0, 0.06, 0.05, 0.1, 0.6, C.black); },
      dartboard: () => { round(0, 0, rad, 0.015, hung(1.4), hung(1.4) + rad * 2, C.black); },
      drums: () => { round(0, 0, rad * 0.3, rad * 0.3, 0.4, 0.8, C.pot); for (const [x, y] of [[-hw * 0.4, -front * 0.4], [hw * 0.4, -front * 0.4], [-hw * 0.6, front * 0.3], [hw * 0.6, front * 0.3]]) round(x, y, rad * 0.22, rad * 0.22, 0.6, 0.9, C.pot); round(0, front * 0.4, rad * 0.2, rad * 0.2, 0.4, 0.8, C.metal); pole(-hw * 0.9, front * 0.2, 0.01, 0, 1.3, C.metal); round(-hw * 0.9, front * 0.2, 0.18, 0.18, 1.3, 1.31, C.deck); },
      car: () => { // the body is long, so it runs along the longer side
        const long = w >= h, L = long ? w : h, B = long ? h : w, p = (x, y, bw, bh, y0, y1, c, o) => (long ? box(x, y, bw, bh, y0, y1, c, o) : box(y, x, bh, bw, y0, y1, c, o));
        p(-L / 2, -B / 2, L, B, 0.25, 0.8, C.fabric);
        p(-L * 0.22, -B / 2 + 0.06, L * 0.46, B - 0.12, 0.8, 1.35, C.glass, { alpha: 0.5 });
        p(-L * 0.22, -B / 2 + 0.05, L * 0.46, B - 0.1, 1.33, 1.38, C.fabric);
        for (const sx of [-L * 0.32, L * 0.32 - 0.2]) for (const sy of [-B / 2 - 0.02, B / 2 - 0.2]) p(sx, sy, 0.62, 0.22, 0, 0.62, C.black);
      },
      pickup: () => {
        const long = w >= h, L = long ? w : h, B = long ? h : w, p = (x, y, bw, bh, y0, y1, c, o) => (long ? box(x, y, bw, bh, y0, y1, c, o) : box(y, x, bh, bw, y0, y1, c, o));
        p(-L / 2, -B / 2, L * 0.4, B, 0.3, 1.0, C.fabric); p(-L / 2 + L * 0.1, -B / 2 + 0.06, L * 0.22, B - 0.12, 1.0, 1.6, C.glass, { alpha: 0.5 }); p(-L / 2 + L * 0.4, -B / 2, L * 0.6, B, 0.4, 0.95, C.fabric);
        for (const sx of [-L * 0.35, L * 0.28]) for (const sy of [-B / 2 - 0.02, B / 2 - 0.2]) p(sx, sy, 0.7, 0.24, 0, 0.7, C.black);
      },
      golfcart: () => { box(-hw, -front, w, h, 0.2, 0.5, C.fabric); box(-hw + 0.05, -front + 0.1, w * 0.4, h - 0.2, 0.5, 0.95, C.white); for (const x of [-hw + 0.02, hw - 0.06]) for (const y of [-front, front - 0.06]) box(x, y, 0.06, 0.06, 0.5, 1.9, C.metal); box(-hw, -front, w, h, 1.9, 1.94, C.white); for (const x of [-hw * 0.7, hw * 0.7 - 0.4]) for (const y of [-front - 0.02, front - 0.18]) box(x, y, 0.4, 0.2, 0, 0.4, C.black); },
      boat: () => { box(-hw, -front, w, h, 0.3, 0.9, C.white); box(-hw * 0.8, -front * 0.6, w * 0.4, h * 0.6, 0.9, 1.5, C.glass, { alpha: 0.5 }); box(-hw * 0.2, -front, w * 0.5, h, 0, 0.3, C.black); },
      motorcycle: () => { const long = w >= h; const p = (x, y, bw, bh, y0, y1, c) => (long ? box(x, y, bw, bh, y0, y1, c) : box(y, x, bh, bw, y0, y1, c)); const L = long ? w : h, B = long ? h : w; p(-L / 2, -0.05, 0.12, 0.1, 0, 0.7, C.black); p(L / 2 - 0.12, -0.05, 0.12, 0.1, 0, 0.7, C.black); p(-L * 0.25, -0.12, L * 0.5, 0.24, 0.45, 0.8, C.metal); p(-L * 0.15, -0.1, L * 0.3, 0.2, 0.8, 0.9, C.black); p(L / 2 - 0.3, -B / 2, 0.04, B, 0.9, 1.0, C.black); },
      bike: () => { const long = w >= h; const p = (x, y, bw, bh, y0, y1, c) => (long ? box(x, y, bw, bh, y0, y1, c) : box(y, x, bh, bw, y0, y1, c)); const L = long ? w : h; p(-L / 2, -0.01, 0.04, 0.02, 0, 0.65, C.black); p(L / 2 - 0.04, -0.01, 0.04, 0.02, 0, 0.65, C.black); p(-L * 0.3, -0.01, L * 0.6, 0.02, 0.35, 0.38, C.metal); p(-L * 0.1, -0.1, 0.2, 0.2, 0.7, 0.74, C.black); },
      workbench: () => { legged(0.9, C.metal); box(-hw, -front, w, h, 0.85, 0.92, C.wood); box(-hw + 0.05, -front + 0.05, w - 0.1, h - 0.1, 0.3, 0.33, C.wood); box(-hw, -front, w, 0.03, 0.92, 1.5, C.darkwood); },
      gondola: () => { box(-hw, -0.03, w, 0.06, 0, 1.5, C.metal); for (const y of [0.2, 0.5, 0.8, 1.1, 1.4]) { box(-hw, -front, w, h, y, y + 0.025, C.metal); } box(-hw, -front, 0.03, h, 0, 1.5, C.metal); box(hw - 0.03, -front, 0.03, h, 0, 1.5, C.metal); },
      clothesrail: () => { for (const x of [-hw, hw - 0.04]) box(x, -0.02, 0.04, 0.04, 0, 1.5, C.metal); box(-hw, -0.02, w, 0.04, 1.45, 1.5, C.metal); box(-hw, -front, 0.04, h, 0, 0.03, C.metal); box(hw - 0.04, -front, 0.04, h, 0, 0.03, C.metal); },
      fitting: () => { for (const [x, y, bw, bh] of [[-hw, -front, w, 0.04], [-hw, -front, 0.04, h], [hw - 0.04, -front, 0.04, h]]) box(x, y, bw, bh, 0.15, 2.1, C.wood); box(-hw, front - 0.03, w * 0.8, 0.03, 0.15, 2.1, C.fabric); },
      waiting: () => { const n = Math.max(2, Math.round(w / 0.5)); for (let i = 0; i < n; i++) { const x = -hw + (w / n) * i + 0.02, cw = w / n - 0.04; box(x, -front, cw, h, 0.4, 0.46, C.fabric); box(x, -front, cw, 0.06, 0.46, 0.9, C.fabric); box(x + 0.02, -front, 0.03, h, 0, 0.4, C.metal); box(x + cw - 0.05, -front, 0.03, h, 0, 0.4, C.metal); } },
      vending: () => { box(-hw, -front, w, h - 0.02, 0, top, C.pot); box(-hw + 0.05, front - 0.03, w * 0.65, 0.03, 0.4, top - 0.2, C.glass, { alpha: 0.4 }); box(hw - w * 0.25, front - 0.03, w * 0.2, 0.03, 0.8, 1.4, C.black); },
      atm: () => { box(-hw, -front, w, h, 0, top, C.metal); box(-hw + 0.05, front - 0.03, w - 0.1, 0.03, 1.0, 1.4, C.black); box(-hw + 0.05, front - 0.05, w - 0.1, 0.05, 0.9, 1.0, C.grey); },
      palletrack: () => { for (const x of [-hw, hw - 0.08]) for (const y of [-front, front - 0.08]) box(x, y, 0.08, 0.08, 0, top, C.metal); for (const y of [0.2, 1.0, 1.8].filter((v) => v < top)) { box(-hw, -front, w, 0.08, y, y + 0.1, C.pot); box(-hw, front - 0.08, w, 0.08, y, y + 0.1, C.pot); } },
      massage: () => { legged(0.7, C.metal); box(-hw, -front, w, h, 0.7, 0.82, C.fabric); box(-hw - 0.01, -front * 0.2, w + 0.02, h * 0.15, 0.82, 0.9, C.fabric); },
      salon: () => { round(0, 0, rad * 0.7, rad * 0.7, 0, 0.1, C.black); pole(0, 0, 0.05, 0.1, 0.5, C.metal); box(-hw * 0.7, -front * 0.5, w * 0.7, h * 0.7, 0.5, 0.6, C.black); box(-hw * 0.7, front * 0.4, w * 0.7, 0.1, 0.6, 1.1, C.black); box(-hw * 0.9, -front * 0.5, 0.06, h * 0.5, 0.6, 0.7, C.black); box(hw * 0.9 - 0.06, -front * 0.5, 0.06, h * 0.5, 0.6, 0.7, C.black); },

      /* ---------- people, pets and symbols that stand up ---------- */
      person: () => { round(0, 0, 0.18, 0.12, 0, 0.8, C.fabric); round(0, 0, 0.2, 0.13, 0.8, 1.5, C.fabric); round(0, 0, 0.1, 0.1, 1.5, 1.7, C.pot); },
      dog: () => { const long = w >= h; const L = long ? w : h, p = (x, y, bw, bh, y0, y1, c) => (long ? box(x, y, bw, bh, y0, y1, c) : box(y, x, bh, bw, y0, y1, c)); p(-L / 2, -0.1, L * 0.7, 0.2, 0.2, 0.5, C.wood); p(L / 2 - L * 0.3, -0.07, L * 0.3, 0.14, 0.4, 0.62, C.wood); for (const x of [-L / 2, L * 0.1]) for (const y of [-0.1, 0.05]) p(x + 0.03, y, 0.05, 0.05, 0, 0.2, C.darkwood); },
      cat: () => { const long = w >= h; const L = long ? w : h, p = (x, y, bw, bh, y0, y1, c) => (long ? box(x, y, bw, bh, y0, y1, c) : box(y, x, bh, bw, y0, y1, c)); p(-L / 2, -0.06, L * 0.7, 0.12, 0.1, 0.3, C.grey); p(L / 2 - L * 0.28, -0.05, L * 0.28, 0.1, 0.22, 0.4, C.grey); },
      wheelchair: () => { box(-hw * 0.6, -front * 0.5, w * 0.6, h * 0.5, 0.45, 0.5, C.black); box(-hw * 0.6, -front * 0.5, w * 0.6, 0.05, 0.5, 0.95, C.black); for (const x of [-hw, hw - 0.04]) box(x, -front * 0.2, 0.04, 0.6, 0.05, 0.65, C.metal); },
      ladder: () => { for (const x of [-hw, hw - 0.04]) box(x, -front * 0.5, 0.04, 0.04, 0, 2.0, C.metal); for (let y = 0.25; y < 2.0; y += 0.28) box(-hw, -front * 0.5, w, 0.03, y, y + 0.03, C.metal); },
      ramp: () => { const n = 10; for (let i = 0; i < n; i++) { const long = w >= h; if (long) box(-hw + (w / n) * i, -front, w / n, h, 0, (0.45 * (i + 1)) / n, C.paving); else box(-hw, front - (h / n) * (i + 1), w, h / n, 0, (0.45 * (i + 1)) / n, C.paving); } },
      steelcolumn: () => { box(-hw, -front, w, h * 0.12, 0, k.tall, C.metal); box(-hw, front - h * 0.12, w, h * 0.12, 0, k.tall, C.metal); box(-w * 0.06, -front, w * 0.12, h, 0, k.tall, C.metal); },
      chimney: () => { box(-hw, -front, w, h, 0, top + 0.3, C.pot); box(-hw - 0.05, -front - 0.05, w + 0.1, h + 0.1, top + 0.3, top + 0.4, C.paving); },

      execdesk: () => {
        const g = k.group, y0 = -front + h * 0.26, dy = h * 0.44, cab = w * 0.24, wood = C.wood || C.darkwood;
        g('top', () => box(-hw, y0, w, dy, 0.70, 0.74, wood, { mat: 'grain' }));
        g('left', () => deskCabinet(-hw + 0.02, y0 + 0.02, cab - 0.04, dy - 0.04, 0.70, 3));
        g('right', () => deskCabinet(hw - cab + 0.02, y0 + 0.02, cab - 0.04, dy - 0.04, 0.70, 3));
        g('screen', () => { box(-0.2, y0 + dy * 0.35, 0.4, 0.02, 0.74, 0.76, C.black); box(-0.015, y0 + dy * 0.35, 0.03, 0.03, 0.76, 0.86, C.black); box(-0.26, y0 + dy * 0.4, 0.52, 0.03, 0.86, 1.14, C.black); });
        g('chairs', () => { deskChair(0, front - 0.4, 0.55); deskChair(-w * 0.22, -front + 0.3, 0.5); deskChair(w * 0.22, -front + 0.3, 0.5); });
      },
      builtindesk: () => {
        const g = k.group, side = Math.min(0.45, w * 0.22), dy = h * 0.6, y0 = -front;
        g('top', () => box(-hw, y0, w, dy, 0.70, 0.74, C.wood || C.darkwood, { mat: 'grain' }));
        g('left', () => deskCabinet(-hw, y0, side, dy, 0.70, 2));
        g('right', () => deskCabinet(hw - side, y0, side, dy, 0.70, 2));
        g('chair', () => deskChair(0, y0 + h * 0.8, Math.min(0.5, h * 0.4)));
      },
      wallmirror: () => panel(C.darkwood, rectOutline(T(1.0))),
      roundmirror: () => panel(GOLD, ring(hw, T(0.7) / 2, T(0.7) / 2)),
      ovalmirror: () => panel(C.darkwood, ring(hw, T(0.9) / 2, T(0.9) / 2)),
      archmirror: () => panel(C.black, archOutline(T(1.7))),
      sunburst: () => {
        const tt = T(0.8);
        panel(GOLD, ring(hw * 0.7, tt * 0.35, tt / 2));
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = Math.cos(a) * hw * 0.88, z = tt / 2 + Math.sin(a) * tt * 0.44; box(x - 0.012, -front, 0.024, h, z - 0.012, z + 0.012, GOLD); }
      },
      medcab: () => { box(-hw, -front, w, h, 0, T(0.7), C.white); box(-hw + 0.02, front - 0.012, w / 2 - 0.025, 0.012, 0.02, T(0.7) - 0.02, PANE, { alpha: 0.95 }); box(0.005, front - 0.012, w / 2 - 0.025, 0.012, 0.02, T(0.7) - 0.02, PANE, { alpha: 0.95 }); },
      ledmirror: () => { box(-hw, -front, w, h, 0, T(0.7), C.white); box(-hw + 0.03, front - 0.012, w - 0.06, 0.012, 0.03, T(0.7) - 0.03, PANE, { alpha: 0.95 }); box(-hw + 0.01, front - 0.002, w - 0.02, 0.004, 0.008, 0.016, C.pillow); box(-hw + 0.01, front - 0.002, w - 0.02, 0.004, T(0.7) - 0.016, T(0.7) - 0.008, C.pillow); },
      hollywoodmirror: () => {
        const tt = T(0.8);
        box(-hw, -front, w, h, 0, tt, C.white); box(-hw + 0.05, front - 0.012, w - 0.1, 0.012, 0.05, tt - 0.05, PANE, { alpha: 0.95 });
        bulbs(Math.round(w / 0.1), -hw + 0.03, hw - 0.03, 0.01); bulbs(Math.round(w / 0.1), -hw + 0.03, hw - 0.03, tt - 0.04);
        for (let i = 1; i < 6; i++) for (const x of [-hw + 0.03, hw - 0.03]) pole(x, front + 0.004, 0.014, 0.01 + ((tt - 0.05) * i) / 6, 0.038 + ((tt - 0.05) * i) / 6, C.pillow);
      },
      chevalmirror: () => {
        const tt = T(1.6);
        for (const x of [-hw, hw - 0.04]) { box(x, -0.02, 0.04, 0.04, 0, tt, C.darkwood); box(x - 0.01, -front, 0.06, h, 0, 0.04, C.darkwood); }
        const body = [[-hw + 0.04, 0.22], [hw - 0.04, 0.22], [hw - 0.04, tt - 0.02], [-hw + 0.04, tt - 0.02]];
        plate(body, 0, -0.015, 0.03, C.darkwood);
        plate(shrink(body, 0.03), 0, 0.012, 0.006, PANE); plate(shrink(body, 0.03), 0, -0.018, 0.006, PANE);
      },
      leanermirror: () => {
        const tt = T(1.7);
        plate(rectOutline(tt), 0, -front, 0.04, C.darkwood); plate(shrink(rectOutline(tt), 0.03), 0, -front + 0.04, 0.006, PANE);
        box(-hw * 0.8, -front, 0.04, 0.16, 0, 0.03, C.darkwood); box(hw * 0.8 - 0.04, -front, 0.04, 0.16, 0, 0.03, C.darkwood);
      },
      mirrorrobe: () => {
        const tt = T(2.2), n = Math.max(2, Math.round(w / 0.6)), dw = w / n;
        box(-hw, -front, w, h, 0, tt, C.white);
        for (let i = 0; i < n; i++) { box(-hw + i * dw + 0.02, front - 0.012, dw - 0.04, 0.012, 0.06, tt - 0.06, PANE, { alpha: 0.95 }); box(-hw + i * dw + dw - 0.02, front - 0.02, 0.01, 0.02, 0.05, tt - 0.05, C.metal); }
      },
      tablemirror: () => {
        pole(0, 0, Math.min(0.07, hw * 0.5), 0, 0.02, C.metal); pole(0, 0, 0.012, 0.02, 0.1, C.metal);
        plate(ring(hw, hw, hw), 0.1, -0.012, 0.024, GOLD);
        plate(ring(hw - 0.02, hw - 0.02, hw), 0.1, 0.012, 0.006, PANE);
      },
      cattree: () => {
        const tt = T(1.5);
        box(-hw, -front, w, h, 0, 0.06, C.fabric);
        pole(0, 0, 0.06, 0.06, tt - 0.1, C.wood);
        box(-hw * 0.8, -front * 0.8, w * 0.8, h * 0.8, 0.45, 0.5, C.fabric);
        box(-hw * 0.5, -front * 0.5, w * 0.9, h * 0.6, 0.9, 0.95, C.fabric);
        round(0, 0, hw * 0.8, front * 0.8, tt - 0.12, tt - 0.04, C.fabric); round(0, 0, hw * 0.55, front * 0.55, tt - 0.04, tt, C.pillow);
      },
      petbed: () => {
        box(-hw, -front, w, 0.12, 0, 0.18, C.fabric); box(-hw, front - 0.12, w, 0.12, 0, 0.18, C.fabric); box(-hw, -front + 0.12, 0.12, h - 0.24, 0, 0.18, C.fabric); box(hw - 0.12, -front + 0.12, 0.12, h - 0.24, 0, 0.18, C.fabric);
        box(-hw + 0.12, -front + 0.12, w - 0.24, h - 0.24, 0, 0.08, C.pillow);
      },
      dogcrate: () => {
        const tt = T(0.75), n = Math.max(4, Math.round(w / 0.08)), m = Math.max(3, Math.round(h / 0.08));
        box(-hw, -front, w, h, 0, 0.03, C.black); box(-hw, -front, w, h, tt - 0.015, tt, C.black);
        for (let i = 0; i <= n; i++) { const x = -hw + ((w - 0.012) * i) / n; box(x, -front, 0.012, 0.012, 0.03, tt, C.black); box(x, front - 0.012, 0.012, 0.012, 0.03, tt, C.black); }
        for (let j = 1; j < m; j++) { const y = -front + ((h - 0.012) * j) / m; box(-hw, y, 0.012, 0.012, 0.03, tt, C.black); box(hw - 0.012, y, 0.012, 0.012, 0.03, tt, C.black); }
        box(-hw, front - 0.012, w, 0.012, tt * 0.5, tt * 0.5 + 0.012, C.black);
      },
      easel: () => {
        const tt = T(1.7);
        for (const x of [-hw * 0.7, hw * 0.7 - 0.03]) box(x, -front * 0.3, 0.03, 0.03, 0, tt, C.wood);
        box(-0.015, front * 0.7, 0.03, 0.03, 0, tt * 0.85, C.wood);
        box(-hw * 0.75, -front * 0.3 + 0.03, w * 0.75, 0.03, 0.75, 0.78, C.wood);
        box(-hw * 0.6, -front * 0.3 + 0.03, w * 1.2 * 0.6, 0.02, 0.9, 1.5, C.white); box(-hw * 0.4, -front * 0.3 + 0.05, w * 0.3, 0.004, 1.0, 1.3, C.fabric);
        box(-hw * 0.7, -front * 0.3 + 0.03, hw * 1.4, 0.03, tt - 0.1, tt - 0.07, C.wood);
      },
      recordconsole: () => {
        for (const x of [-hw + 0.04, hw - 0.08]) for (const y of [-front + 0.04, front - 0.08]) box(x, y, 0.04, 0.04, 0, 0.2, C.darkwood);
        box(-hw, -front, w, h, 0.2, 0.55, C.wood);
        const n = 3, dw = w / n; for (let i = 0; i < n; i++) { box(-hw + i * dw + 0.008, front - 0.02, dw - 0.016, 0.02, 0.22, 0.53, C.wood); box(-hw + i * dw + dw / 2 - 0.04, front - 0.034, 0.08, 0.014, 0.4, 0.412, C.metal); }
        box(-hw + 0.1, -front + 0.04, w * 0.35, h - 0.08, 0.55, 0.59, C.black); round(-hw + 0.1 + w * 0.35 * 0.55, 0, 0.14, 0.14, 0.59, 0.61, C.black); round(-hw + 0.1 + w * 0.35 * 0.55, 0, 0.02, 0.02, 0.61, 0.63, C.metal);
        box(-hw + 0.1 + w * 0.35 * 0.55 + 0.1, -front + 0.06, 0.012, 0.18, 0.59, 0.62, C.metal);
      },
      sewingtable: () => {
        for (const x of [-hw + 0.04, hw - 0.08]) for (const y of [-front + 0.04, front - 0.08]) box(x, y, 0.04, 0.04, 0, 0.7, C.darkwood);
        box(-hw, -front, w, h, 0.7, 0.74, C.wood);
        box(-hw + 0.12, -front * 0.4, 0.42, 0.22, 0.74, 0.8, C.white); box(-hw + 0.12, -front * 0.4, 0.1, 0.22, 0.8, 0.98, C.white); box(-hw + 0.12, -front * 0.4, 0.42, 0.08, 0.96, 1.0, C.white);
        round(-hw + 0.5, front * 0.1, 0.05, 0.05, 0.74, 0.77, C.fabric);
      },
      crafttable: () => {
        box(-hw, -front, w, h, 0.08, 0.88, C.wood); box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.04, 0, 0.08, C.black);
        const n = Math.max(3, Math.round(w / 0.45)), dw = w / n;
        for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) { const z = 0.12 + r * 0.25; box(-hw + i * dw + 0.01, front - 0.02, dw - 0.02, 0.02, z, z + 0.23, C.wood); box(-hw + i * dw + dw / 2 - 0.04, front - 0.034, 0.08, 0.014, z + 0.11, z + 0.122, C.metal); }
        box(-hw - 0.03, -front - 0.03, w + 0.06, h + 0.06, 0.88, 0.92, C.white, { mat: 'stone' });
      },
      kegerator: () => {
        box(-hw, -front, w, h, 0.05, 0.85, C.metal); box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.04, 0, 0.05, C.black);
        box(-hw + 0.04, front - 0.012, w - 0.08, 0.012, 0.1, 0.78, C.black);
        box(-0.05, front - 0.12, 0.1, 0.1, 0.85, 1.02, C.metal);
        for (const x of [-0.03, 0.03]) { pole(x, front - 0.08, 0.008, 0.95, 1.0, C.black); box(x - 0.008, front - 0.1, 0.016, 0.016, 1.0, 1.1, C.black); }
      },
      winecooler: () => {
        box(-hw, -front, w, h, 0, 0.82, C.black); box(-hw + 0.03, front - 0.012, w - 0.06, 0.012, 0.04, 0.78, C.glass, { alpha: 0.45 });
        for (let r = 0; r < 4; r++) box(-hw + 0.06, -front + 0.05, w - 0.12, h - 0.1, 0.1 + r * 0.17, 0.112 + r * 0.17, C.darkwood);
        box(hw - 0.07, front - 0.03, 0.014, 0.014, 0.3, 0.6, C.metal);
      },
      telescope: () => {
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5, r = Math.min(hw, front) * 0.85; pole(Math.cos(a) * r, Math.sin(a) * r, 0.014, 0, 0.9, C.metal); }
        round(0, 0, 0.06, 0.06, 0.9, 0.96, C.black);
        box(-hw * 0.45, -0.05, w * 0.95, 0.1, 0.96, 1.06, C.white);
        box(hw * 0.5 - 0.02, -0.03, 0.04, 0.06, 1.06, 1.12, C.black);
      },
      lectern: () => {
        const tt = T(1.05);
        box(-hw + 0.06, -front + 0.06, w - 0.12, h - 0.12, 0, tt - 0.12, C.wood);
        box(-hw, -front, w, h, tt - 0.12, tt - 0.07, C.darkwood); box(-hw, -front + 0.05, w, h - 0.1, tt - 0.07, tt, C.darkwood);
        box(-hw + 0.1, front - 0.1, w - 0.2, 0.02, tt, tt + 0.1, C.darkwood);
      },
      plinth: () => {
        const tt = T(0.9);
        box(-hw, -front, w, h, 0, tt, C.white); box(-hw - 0.02, -front - 0.02, w + 0.04, h + 0.04, tt, tt + 0.03, C.white);
        round(0, 0, Math.min(hw, front) * 0.45, Math.min(hw, front) * 0.45, tt + 0.03, tt + 0.28, C.metal); round(0, 0, Math.min(hw, front) * 0.28, Math.min(hw, front) * 0.28, tt + 0.28, tt + 0.42, C.metal);
      },
      xmastree: () => {
        const tt = T(1.9), r = Math.min(hw, front);
        pole(0, 0, 0.05, 0, 0.3, C.darkwood);
        for (let i = 0; i < 5; i++) round(0, 0, r * (1 - i * 0.2), r * (1 - i * 0.2), 0.2 + i * ((tt - 0.5) / 5), 0.2 + (i + 1) * ((tt - 0.5) / 5), C.leaf);
        round(0, 0, 0.04, 0.04, tt - 0.3, tt, GOLD);
        for (let i = 0; i < 8; i++) { const a = i * 2.4, k = 0.25 + (i % 4) * 0.18; round(Math.cos(a) * r * (1 - k) * 0.9, Math.sin(a) * r * (1 - k) * 0.9, 0.035, 0.035, 0.3 + k * (tt - 0.6), 0.37 + k * (tt - 0.6), i % 2 ? C.pot : GOLD); }
      },
      zafu: () => { round(0, 0, rad, rad, 0, 0.09, C.fabric); round(0, 0, rad * 0.86, rad * 0.86, 0.09, 0.14, C.fabric); round(0, 0, rad * 0.6, rad * 0.6, 0.14, 0.15, C.pillow); },
      terrarium: () => {
        box(-hw, -front, w, h, 0, 0.07, C.black); box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.04, 0.07, 0.12, C.darkwood);
        box(-hw, -front, w, h, 0.07, 0.5, C.glass, { alpha: 0.3 });
        round(-hw * 0.5, 0, 0.1, 0.1, 0.12, 0.3, C.leaf); round(hw * 0.2, front * 0.2, 0.14, 0.14, 0.12, 0.22, C.paving); round(hw * 0.55, -front * 0.2, 0.08, 0.08, 0.12, 0.36, C.leaf);
        box(-hw, -front, w, h, 0.5, 0.53, C.black);
      },
      mudbench: () => {
        const n = Math.max(3, Math.round(w / 0.4)), dw = w / n;
        box(-hw, -front, w, h, 0, 0.04, C.black);
        box(-hw, -front, 0.03, h, 0.04, 0.42, C.wood); box(hw - 0.03, -front, 0.03, h, 0.04, 0.42, C.wood);
        for (let i = 1; i < n; i++) box(-hw + i * dw - 0.01, -front, 0.02, h, 0.04, 0.42, C.wood);
        box(-hw, -front, w, 0.02, 0.04, 0.42, C.wood);
        box(-hw, -front, w, h, 0.42, 0.47, C.fabric);
        box(-hw, -front, w, 0.03, 0.47, 1.55, C.wood); box(-hw, -front, w, 0.16, 1.5, 1.55, C.wood);
        for (let i = 0; i < n; i++) { const x = -hw + (w * (i + 0.5)) / n; pole(x, -front + 0.07, 0.012, 1.2, 1.24, C.metal); box(x - 0.008, -front + 0.03, 0.016, 0.06, 1.2, 1.215, C.metal); }
      },
      potterywheel: () => {
        for (const x of [-hw + 0.04, hw - 0.08]) for (const y of [-front + 0.04, front - 0.08]) box(x, y, 0.04, 0.04, 0, 0.7, C.metal);
        box(-hw, -front, w, h, 0.62, 0.7, C.metal);
        round(-hw * 0.2, 0, 0.26, 0.26, 0.7, 0.76, C.white); round(-hw * 0.2, 0, 0.16, 0.16, 0.76, 0.8, C.grey);
        box(hw * 0.4, -front * 0.6, hw * 0.5, front * 1.2, 0.7, 0.86, C.metal);
      },
      kiln: () => {
        round(0, 0, hw, front, 0, 0.06, C.black);
        round(0, 0, hw * 0.94, front * 0.94, 0.06, 0.9, C.paving);
        round(0, 0, hw * 0.85, front * 0.85, 0.9, 1.02, C.paving); round(0, 0, hw * 0.4, front * 0.4, 1.02, 1.08, C.black);
        box(hw * 0.55, front * 0.5, 0.1, 0.08, 0.3, 0.5, C.black);
      },
      lift: () => null,
    };

    /* small things fixed to a wall: a plate at its usual height */
    const PLATES = { outlet: [0.3, 0.12], outlet2: [0.3, 0.12], gfci: [1.1, 0.12], outlet240: [0.3, 0.14], switch: [1.2, 0.12], switch3: [1.2, 0.12], dimmer: [1.2, 0.12],
      datajack: [0.3, 0.1], tvjack: [1.2, 0.1], thermostat: [1.5, 0.12], doorbell: [1.3, 0.12], camera: [2.4, 0.15], vent: [2.2, 0.2], returnvent: [0.3, 0.3], exhaust: [2.3, 0.25], firstaid: [1.4, 0.3] };

    if (style === 'lift' || style === 'steelcolumn' && !(k.tall > 0)) return false;
    if (shape[style]) { shape[style](); return true; }
    if (style === 'extinguisher') { pole(0, 0, Math.max(0.05, rad * 0.7), hung(0.8), hung(0.8) + 0.5, C.pot); round(0, 0, 0.03, 0.03, hung(0.8) + 0.5, hung(0.8) + 0.6, C.black); return true; }
    if (PLATES[style]) { wallPlate(PLATES[style][0], PLATES[style][1]); return true; }
    return false;
  }

  const Detail3D = { detail };
  if (typeof module !== 'undefined' && module.exports) module.exports = Detail3D;
  else root.Detail3D = Detail3D;
})(this);
