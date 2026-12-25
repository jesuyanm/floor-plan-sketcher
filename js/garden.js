/* Garden and seasonal pieces: loungers, a swing, parasols, fires, a shed, a brick oven, planted beds and a
   Christmas tree, built up from boards, bricks, leaves and branches rather than blocks. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const crafted = () => (node ? require('./crafted.js') : root.Crafted); // loaded after this file in the page

  const TAU = Math.PI * 2;
  const TEAK = '#b08a5e', DARKWOOD = '#7a5a3d', BLACK = '#2f2d2b', CHROME = '#b4babf', CUSHION = '#e8e0cf', STONE = '#bdb6aa', BRICK = '#b0654a', SOIL = '#4f3c2c';
  const LEAF = ['#5f7d47', '#739157', '#4c6a3d', '#87a061'];

  const tools = (k) => crafted().tools({ b3: k.b3, world: k.world, normal: k.normal });
  const kind = (k, usual) => (k.el.unit || {}).kind || usual;
  /* Repeatable unevenness, so a garden looks grown and is the same every time it is drawn. */
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const quad = (k, pts, c, ink = true) => k.b3.quad(pts.map((p) => k.world(...p)), c, 1, true, ink); // lit from above
  /* A board lying along x, between two y positions and two heights (so it can slope). */
  const board = (T, x0, x1, ya, za, yb, zb, thick, c, mat = 'grain') => T.skin([x0, x1].map((x) => [[x, ya, za], [x, yb, zb], [x, yb, zb + thick], [x, ya, za + thick]]), c, { mat, inkRows: [0, 1], inkCols: [0, 1, 2, 3] });
  const pole = (T, a, b, r, c, sides = 10) => T.tube([a, b], r, c, { steps: 2, sides });
  const chain = (T, a, b, c = BLACK) => {
    const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.045));
    for (let i = 0; i < n; i++) {
      const p = a.map((v, j) => v + ((b[j] - v) * (i + 0.5)) / n), flat = i % 2;
      T.path(Array.from({ length: 9 }, (_, s) => { const t = (s / 8) * TAU; return [p[0] + (flat ? 0 : Math.cos(t) * 0.012), p[1] + (flat ? Math.cos(t) * 0.012 : 0), p[2] + Math.sin(t) * 0.03]; }));
    }
    T.tube([a, b], 0.004, c, { steps: 2, sides: 6 });
  };
  const soft = (T, x, y, z, hx, hy, hz, c, seed = 1, turn = 0, tilt = 0) => T.cushion([x, y, z], [hx, hy, hz], c, { boxy: 0.3, edge: 0.55, seed, turn, tilt, crease: 0.03, around: 28, rings: 10, mat: 'weave' });

  /* ---------- seating ---------- */
  function lounger(k) {
    const { hw, hd, h } = k, T = tools(k), rattan = kind(k, 'teak') === 'rattan', c = rattan ? '#55463c' : TEAK;
    const hinge = -hd + h * 0.34, seat = 0.3, head = [-hd + 0.05, 0.76];
    for (const x of [-hw + 0.025, hw - 0.025]) { // curved side rails on two legs and two wheels
      T.tube([[x, hd - 0.02, seat - 0.03], [x, hd * 0.4, seat - 0.015], [x, hinge, seat - 0.015], [x, -hd + 0.04, seat - 0.03]], 0.028, c, { steps: 16, sides: 10, mat: 'grain' });
      T.tube([[x, hd - 0.12, seat - 0.03], [x, hd - 0.08, 0]], 0.026, c, { steps: 2 });
      T.tube([[x, -hd + 0.2, seat - 0.03], [x, -hd + 0.17, 0.09]], 0.026, c, { steps: 2 });
      pole(T, [x - 0.03, -hd + 0.17, 0.09], [x + 0.03, -hd + 0.17, 0.09], 0.09, BLACK, 24);
      pole(T, [x - 0.035, -hd + 0.17, 0.09], [x + 0.035, -hd + 0.17, 0.09], 0.028, CHROME, 14);
    }
    const n = Math.round((hd - hinge) / 0.11);
    for (let i = 0; i < n; i++) { const y = hinge + (i * (hd - hinge - 0.02)) / n; board(T, -hw + 0.05, hw - 0.05, y, seat - 0.02, y + 0.085, seat - 0.02, 0.022, c, rattan ? 'weave' : 'grain'); }
    for (let i = 0; i < 6; i++) { const t = i / 6, u = (i + 0.75) / 6, at = (v) => [hinge + (head[0] - hinge) * v, seat + (head[1] - seat - 0.06) * v]; board(T, -hw + 0.05, hw - 0.05, ...at(t), ...at(u), 0.02, c, rattan ? 'weave' : 'grain'); }
    pole(T, [-hw + 0.06, -hd + 0.24, seat - 0.05], [-hw + 0.06, -hd + 0.16, 0.56], 0.012, c);
    pole(T, [hw - 0.06, -hd + 0.24, seat - 0.05], [hw - 0.06, -hd + 0.16, 0.56], 0.012, c);
    // the pad: tufted along its length, rising up the back, with a bolster strapped at the head
    for (let i = 0; i < 3; i++) { const each = (hd - 0.03 - hinge) / 3; soft(T, 0, hinge + each * (i + 0.5), seat + 0.045, hw - 0.055, each / 2 + 0.008, 0.042, CUSHION, i + 1); }
    const dy = head[0] - hinge, dz = head[1] - seat - 0.06, len = Math.hypot(dy, dz), tilt = -Math.atan2(dz, -dy);
    for (let i = 0; i < 2; i++) { const t = (i + 0.5) / 2; soft(T, 0, hinge + dy * t + 0.02, seat + dz * t + 0.075, hw - 0.055, len / 4 + 0.008, 0.042, CUSHION, i + 5, 0, tilt); }
    T.tube([[-hw + 0.09, head[0] + 0.09, head[1] + 0.02], [hw - 0.09, head[0] + 0.09, head[1] + 0.02]], 0.07, '#c9d2c3', { steps: 6, sides: 16, mat: 'weave' });
  }
  function porchswing(k) {
    const { hw, hd } = k, T = tools(k), H = 1.95, sx = hw - 0.13;
    for (const x of [-hw + 0.04, hw - 0.04]) { // the A-frames
      for (const s of [-1, 1]) pole(T, [x, s * (hd - 0.02), 0], [x, s * 0.03, H], 0.04, DARKWOOD, 12);
      pole(T, [x, -hd * 0.55, H * 0.42], [x, hd * 0.55, H * 0.42], 0.028, DARKWOOD);
    }
    pole(T, [-hw, 0, H + 0.02], [hw, 0, H + 0.02], 0.055, DARKWOOD, 14);
    const seat = 0.46, front = hd * 0.62, back = -hd * 0.3;
    for (let i = 0; i < 5; i++) { const y = back + (i * (front - back - 0.09)) / 4; board(T, -sx, sx, y, seat - (i === 4 ? 0.012 : 0), y + 0.085, seat - (i === 4 ? 0.02 : 0), 0.022, TEAK); }
    for (let i = 0; i < 4; i++) { const t = i / 4; board(T, -sx, sx, back - 0.02 - t * 0.13, seat + 0.1 + t * 0.4, back - 0.045 - t * 0.13, seat + 0.18 + t * 0.4, 0.02, TEAK); }
    for (const x of [-sx + 0.02, -sx / 3, sx / 3, sx - 0.02]) T.tube([[x, front - 0.04, seat - 0.03], [x, back, seat - 0.035], [x, back - 0.07, seat + 0.14], [x, back - 0.19, seat + 0.54]], 0.018, TEAK, { steps: 20, mat: 'grain' });
    for (const x of [-sx - 0.01, sx + 0.01]) { // rolled arms on turned uprights
      T.tube([[x, back - 0.09, seat + 0.24], [x, front - 0.06, seat + 0.22], [x, front, seat + 0.19], [x, front - 0.01, seat + 0.15]], 0.03, TEAK, { steps: 18, squash: 1.3, mat: 'grain' });
      pole(T, [x, front - 0.07, seat - 0.02], [x, front - 0.07, seat + 0.2], 0.022, TEAK);
      chain(T, [x, front - 0.07, seat + 0.23], [x, 0.02, H - 0.03]);
      chain(T, [x, back - 0.1, seat + 0.28], [x, -0.02, H - 0.03]);
    }
    soft(T, 0, (back + front) / 2 + 0.005, seat + 0.062, sx - 0.02, (front - back) / 2 - 0.02, 0.042, CUSHION, 2);
    soft(T, -sx * 0.62, back + 0.04, seat + 0.27, 0.19, 0.075, 0.17, '#8f9b80', 4, 0.15, -0.25);
    soft(T, sx * 0.62, back + 0.04, seat + 0.27, 0.19, 0.075, 0.17, '#c48a64', 6, -0.15, -0.25);
  }

  /* ---------- shade ---------- */
  function parasol(k) {
    const { hw, hd } = k, T = tools(k), side = kind(k, 'centre') === 'side', R = Math.min(hw, hd) * 0.98, N = 8, rim = 2.05, apex = 2.45, c = '#e6dcc6';
    const pt = (i, r, z) => [Math.cos((i / N) * TAU) * r, Math.sin((i / N) * TAU) * r, z];
    for (let i = 0; i < N; i++) {
      const mid = [0, 1].map((j) => (pt(i, R * 0.55, 0)[j] + pt(i + 1, R * 0.55, 0)[j]) / 2);
      const a = pt(i, R * 0.55, rim + 0.27), b = pt(i + 1, R * 0.55, rim + 0.27), m = [mid[0] * 0.985, mid[1] * 0.985, rim + 0.24];
      quad(k, [pt(i, 0.05, apex), a, m, pt(i, 0.05, apex)], c, false); quad(k, [pt(i, 0.05, apex), m, b, pt(i + 1, 0.05, apex)], c, false);
      const e = pt(i, R, rim), f = pt(i + 1, R, rim), dip = [(e[0] + f[0]) * 0.47, (e[1] + f[1]) * 0.47, rim - 0.035];
      quad(k, [a, e, dip, m], c, false); quad(k, [m, dip, f, b], c, false);
      T.path([pt(i, 0.05, apex), a, e]); T.path([e, dip, f]);
      // the scalloped valance
      const drop = (p, z) => [p[0], p[1], z];
      quad(k, [e, dip, drop(dip, rim - 0.15), drop(e, rim - 0.11)], '#ded2b9'); quad(k, [dip, f, drop(f, rim - 0.11), drop(dip, rim - 0.15)], '#ded2b9');
      pole(T, pt(i, 0.03, apex - 0.03), pt(i, R * 0.98, rim - 0.005), 0.008, DARKWOOD, 6); // rib
      pole(T, [0, 0, rim + 0.02], pt(i, R * 0.5, rim + 0.24), 0.007, DARKWOOD, 6); // strut
    }
    T.lathe([[0.06, apex], [0.04, apex + 0.04], [0.012, apex + 0.06], [0.028, apex + 0.09], [0.004, apex + 0.12]], DARKWOOD, { sides: 14, inkRows: [0, 2] });
    pole(T, [0, 0, rim - 0.01], [0, 0, rim + 0.06], 0.032, BLACK);
    if (side) { // cantilevered from a post at the back
      const px = -R * 0.98;
      T.tube([[px, 0, 0.1], [px, 0, 2.3], [px * 0.75, 0, 2.72], [0, 0, apex + 0.1]], 0.032, BLACK, { steps: 40, sides: 12 });
      pole(T, [px, 0, 1.45], [px * 0.5, 0, 2.66], 0.016, BLACK);
      for (const [a, b] of [[[px - 0.42, -0.05], [px + 0.42, 0.05]], [[px - 0.05, -0.42], [px + 0.05, 0.42]]]) T.stack([[0, (b[0] - a[0]) / 2, a[1], b[1], 0.02], [0.08, (b[0] - a[0]) / 2, a[1], b[1], 0.02]], BLACK, { inkRows: [0, 1] });
      return;
    }
    pole(T, [0, 0, 0.1], [0, 0, apex], 0.022, DARKWOOD, 14);
    pole(T, [0, 0, 1.12], [0, 0, 1.18], 0.032, BLACK);
    pole(T, [0.03, 0, 1.15], [0.09, 0, 1.15], 0.008, BLACK); pole(T, [0.09, 0, 1.15], [0.09, 0, 1.08], 0.012, BLACK); // the crank
    T.lathe([[0.3, 0], [0.31, 0.04], [0.27, 0.085], [0.06, 0.11], [0.038, 0.12], [0.038, 0.28], [0.03, 0.3]], '#6f6b66', { sides: 32, mat: 'gloss', inkRows: [0, 1, 2, 4, 5] });
  }

  /* ---------- fire ---------- */
  function flames(T, z, s) {
    for (const [dx, dy, h, c, lean] of [[0, 0, 0.3, '#e8862c', 0.02], [-0.08, 0.03, 0.2, '#e56a24', -0.05], [0.085, -0.02, 0.22, '#e8862c', 0.05], [0.02, 0.07, 0.15, '#f0b23a', 0.02], [0.005, 0.01, 0.17, '#f7d354', -0.01], [-0.03, -0.07, 0.16, '#e56a24', -0.02]]) {
      T.tube([[dx * s, dy * s, z], [dx * s * 1.2 - lean, dy * s, z + h * s * 0.35], [dx * s + lean, dy * s, z + h * s * 0.7], [dx * s, dy * s, z + h * s]], (t) => Math.max(0.003, 0.05 * s * Math.sin(Math.PI * (0.18 + 0.8 * t)) ** 1.3 * (1 - t * 0.55)), c, { steps: 9, sides: 8, dome: false });
    }
  }
  function logs(T, z, r, s) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4, p = [Math.cos(a) * r, Math.sin(a) * r, z], q = [-Math.cos(a) * r * 0.25, -Math.sin(a) * r * 0.25, z + 0.11 * s];
      T.tube([p, q], 0.038 * s, '#6e4a30', { steps: 3, sides: 9, dome: false, mat: 'grain' });
      T.tube([p, [p[0] * 1.012, p[1] * 1.012, p[2]]], 0.034 * s, '#c99a66', { steps: 2, sides: 9, dome: false }); // the sawn end
    }
  }
  function firepit(k) {
    const { hw, hd } = k, T = tools(k), R = Math.min(hw, hd) * 0.96, k2 = kind(k, 'stone');
    if (k2 === 'bowl') { // a steel fire bowl on a tripod ring
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; pole(T, [Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75, 0], [Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45, 0.22], 0.018, BLACK); }
      T.lathe([[R * 0.2, 0.19], [R * 0.6, 0.23], [R * 0.86, 0.32], [R * 0.93, 0.4], [R, 0.405], [R, 0.425], [R * 0.9, 0.42], [R * 0.82, 0.34], [R * 0.55, 0.27], [R * 0.1, 0.255]], '#453a33', { sides: 44, mat: 'gloss', inkRows: [3, 4, 5, 6] });
      logs(T, 0.3, R * 0.6, 1);
      flames(T, 0.33, 1.25);
      return;
    }
    T.lathe([[R * 0.74, 0.005], [R * 0.4, 0.035], [0.05, 0.05]], '#6b625a', { sides: 24, caps: false, inkRows: [] });
    for (const [course, z0, n] of [[0, 0, 14], [1, 0.13, 14]]) {
      for (let i = 0; i < n; i++) { // rough-cut stones, the joints staggered
        const a0 = ((i + course * 0.5) / n) * TAU + 0.012, a1 = a0 + TAU / n - 0.03, s = rnd(i + course * 31);
        const out = R * (0.99 + s * 0.035), inn = R * 0.76, z1 = z0 + 0.12 + s * 0.012;
        const face = (z, m) => [[a0, inn + m], [a0, out - m], [(a0 + a1) / 2, out + 0.012 - m], [a1, out - m], [a1, inn + m], [(a0 + a1) / 2, inn - 0.008 + m]].map(([a, r]) => [Math.cos(a) * r, Math.sin(a) * r, z]);
        T.skin([face(z0 + 0.004, 0.012), face(z0 + 0.02, 0), face(z1 - 0.018, 0), face(z1, 0.016)], ['#bdb6aa', '#aca497', '#c9c2b4', '#b3a596'][(i + course * 2) % 4], { mat: 'stone', inkRows: [0, 3], inkCols: [1, 3] });
      }
    }
    logs(T, 0.06, R * 0.6, 1.1);
    flames(T, 0.1, 1.3);
  }

  /* ---------- the shed ---------- */
  function shed(k) {
    const { hw, hd, w, box } = k, T = tools(k), wall = '#a9b09c', trim = '#efece3', eave = 1.95, ridge = 2.5, over = 0.14;
    const x0 = -hw + 0.08, x1 = hw - 0.08, y0 = -hd + 0.08, y1 = hd - 0.1;
    box(x0 - 0.03, y0 - 0.03, x1 - x0 + 0.06, y1 - y0 + 0.06, 0, 0.09, '#8b857b');
    box(x0, y0, x1 - x0, y1 - y0, 0.09, eave, wall);
    for (const y of [y0, y1]) quad(k, [[x0, y, eave], [x1, y, eave], [0, y, ridge - 0.04], [0, y, ridge - 0.04]], wall);
    for (let x = x0 + 0.2; x < x1 - 0.05; x += 0.2) for (const [y, s] of [[y1, 1], [y0, -1]]) { const top = eave + (ridge - eave - 0.09) * (1 - Math.abs(x) / hw); T.path([[x, y + s * 0.006, 0.12], [x, y + s * 0.006, top]]); }
    for (let y = y0 + 0.2; y < y1 - 0.05; y += 0.2) for (const x of [x0 - 0.006, x1 + 0.006]) T.path([[x, y, 0.12], [x, y, eave - 0.03]]);
    for (const x of [x0 - 0.02, x1 - 0.05]) for (const y of [y0 - 0.02, y1 - 0.05]) box(x, y, 0.07, 0.07, 0.09, eave, trim);
    // the roof: two pitches of overlapping shingle courses, barge boards and a ridge cap
    for (const s of [-1, 1]) {
      const ex = s * (hw + over * 0.4), n = 7;
      for (let i = 0; i < n; i++) {
        const at = (t) => [ex * (1 - t), eave - 0.08 + (ridge - eave + 0.08) * t], [xa, za] = at(i / n), [xb, zb] = at((i + 1.15) / n);
        const lift = 0.028;
        quad(k, [[xa, -hd - 0.02, za + lift], [xa, hd + 0.02, za + lift], [xb, hd + 0.02, zb + lift * 0.2], [xb, -hd - 0.02, zb + lift * 0.2]], i % 2 ? '#5d5a57' : '#54514e');
        for (let y = -hd + (i % 2) * 0.12; y < hd; y += 0.24) T.path([[xa, y, za + lift + 0.002], [(xa + xb) / 2, y, (za + zb) / 2 + lift * 0.65]]);
      }
      for (const y of [-hd - 0.03, hd + 0.03]) T.tube([[ex, y, eave - 0.07], [0, y, ridge + 0.02]], 0.026, trim, { steps: 2, sides: 4, dome: false });
    }
    T.tube([[0, -hd - 0.04, ridge + 0.035], [0, hd + 0.04, ridge + 0.035]], 0.035, '#46433f', { steps: 2 });
    // double doors with their strap hinges, a window with shutters, and a step
    const f = y1 + 0.002, dw = Math.min(0.62, w * 0.22), dx = -w * 0.14;
    for (const s of [-1, 1]) {
      const a = dx + (s < 0 ? -dw : 0.006), b = dx + (s < 0 ? -0.006 : dw);
      box(a, f, b - a, 0.022, 0.11, 1.8, '#7d8a70');
      T.path([[a + 0.05, f + 0.024, 0.18], [b - 0.05, f + 0.024, 0.95], [a + 0.05, f + 0.024, 0.95], [a + 0.05, f + 0.024, 0.18], [b - 0.05, f + 0.024, 0.18], [b - 0.05, f + 0.024, 0.95]]);
      T.path([[a + 0.05, f + 0.024, 1.05], [b - 0.05, f + 0.024, 1.72], [a + 0.05, f + 0.024, 1.72], [a + 0.05, f + 0.024, 1.05], [b - 0.05, f + 0.024, 1.05], [b - 0.05, f + 0.024, 1.72]]);
      for (const z of [0.3, 1.55]) box(s < 0 ? a : b - 0.24, f + 0.022, 0.24, 0.008, z, z + 0.04, BLACK);
      pole(T, [dx + s * 0.06, f + 0.05, 0.92], [dx + s * 0.06, f + 0.05, 1.06], 0.011, BLACK);
    }
    box(dx - dw - 0.05, f, 2 * dw + 0.1, 0.03, 1.8, 1.87, trim);
    for (const x of [dx - dw - 0.05, dx + dw]) box(x, f, 0.05, 0.03, 0.09, 1.8, trim);
    box(dx - dw, y1 + 0.02, 2 * dw, 0.12, 0, 0.07, DARKWOOD);
    const wx = w * 0.26, wwide = Math.min(0.5, w * 0.17);
    box(wx - wwide / 2, f, wwide, 0.02, 1.0, 1.55, '#bcd3db');
    for (const [x, z, bw, bh] of [[-wwide / 2 - 0.04, 0.96, wwide + 0.08, 0.04], [-wwide / 2 - 0.04, 1.55, wwide + 0.08, 0.04], [-wwide / 2 - 0.04, 1.0, 0.04, 0.55], [wwide / 2, 1.0, 0.04, 0.55], [-0.012, 1.0, 0.024, 0.55], [-wwide / 2, 1.265, wwide, 0.022]]) box(wx + x, f + 0.018, bw, 0.014, z, z + bh, trim);
    box(wx - wwide / 2 - 0.05, f, wwide + 0.1, 0.11, 0.82, 0.93, '#7d8a70'); // a window box, planted
    for (let i = 0; i < 9; i++) { const x = wx - wwide / 2 + (i * wwide) / 8; T.lathe([[0.012, 0.93], [0.035, 0.96 + rnd(i) * 0.02], [0.006, 0.99 + rnd(i) * 0.03]], LEAF[i % 4], { cx: x, cy: f + 0.06, sides: 7, inkRows: [] }); T.lathe([[0.004, 1.0], [0.016, 1.012], [0.004, 1.024]], ['#c9576a', '#e0b13c', '#efe9dc'][i % 3], { cx: x + 0.012, cy: f + 0.075, sides: 7, inkRows: [1] }); }
  }

  /* ---------- the oven ---------- */
  function pizzaoven(k) {
    const { hw, hd, box } = k, T = tools(k), R = Math.min(hw, hd) * 0.8, top = 0.92;
    // a brick stand with an open store for logs, a stone hearth slab, then the dome
    const courses = (x, y, bw, bd) => { box(x, y, bw, bd, 0, top - 0.09, BRICK); for (let z = 0.082, i = 0; z < top - 0.1; z += 0.082, i++) { T.path([[x, y + bd + 0.002, z], [x + bw, y + bd + 0.002, z]]); for (let u = x + (i % 2 ? 0.07 : 0.15); u < x + bw - 0.02; u += 0.16) T.path([[u, y + bd + 0.002, z - 0.082], [u, y + bd + 0.002, z]]); const side = x < 0 ? x - 0.002 : x + bw + 0.002; T.path([[side, y, z], [side, y + bd, z]]); } };
    courses(-hw * 0.92, -hd * 0.85, 0.17, hd * 1.7);
    courses(hw * 0.92 - 0.17, -hd * 0.85, 0.17, hd * 1.7);
    box(-hw * 0.92 + 0.17, -hd * 0.85, hw * 1.84 - 0.34, 0.1, 0, top - 0.09, BRICK);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - (row % 2); i++) { const x = -hw * 0.6 + i * hw * 0.29 + (row % 2) * hw * 0.14, z = 0.075 + row * 0.13; T.tube([[x, -hd * 0.6, z], [x, hd * 0.7, z]], 0.068, '#7d5638', { steps: 2, sides: 10, dome: false, mat: 'grain' }); T.tube([[x, hd * 0.7, z], [x, hd * 0.708, z]], 0.058, '#cfa370', { steps: 2, sides: 10, dome: false }); }
    T.stack([[top - 0.09, hw, -hd, hd, 0.04], [top - 0.02, hw, -hd, hd, 0.04], [top, hw - 0.012, -hd + 0.012, hd - 0.012, 0.035]], STONE, { inkRows: [0, 1, 2] });
    const prof = [[R, top], [R, top + 0.08], [R * 0.95, top + 0.2], [R * 0.82, top + 0.33], [R * 0.62, top + 0.43], [R * 0.36, top + 0.49], [0.06, top + 0.52]];
    T.lathe(prof, '#c47a55', { cy: -0.04, sides: 40, mat: 'stone', inkRows: [1, 2, 3, 4, 5] });
    for (let j = 0; j < prof.length - 2; j++) for (let i = 0; i < 18; i++) { const a = ((i + (j % 2) * 0.5) / 18) * TAU; T.path([prof[j], prof[j + 1]].map(([r, z]) => [Math.cos(a) * r * 1.004, -0.04 + Math.sin(a) * r * 1.004, z])); }
    // the mouth: a dark arch ringed with wedge bricks, a fire glowing inside
    const f = -0.04 + R + 0.02, mw = R * 0.46, arch = (r, y) => Array.from({ length: 13 }, (_, i) => { const a = Math.PI - (i / 12) * Math.PI; return [Math.cos(a) * r, y, top + 0.04 + Math.sin(a) * r * 0.85]; });
    T.skin([f - 0.16, f].map((y) => [...arch(mw, y), [mw, y, top], [-mw, y, top]]), '#2b211c', { inkRows: [1] });
    const inner = arch(mw, f + 0.012), outer = arch(mw + 0.085, f + 0.012);
    for (let i = 0; i < 12; i++) quad(k, [inner[i], outer[i], outer[i + 1], inner[i + 1]], i % 2 ? '#a5583f' : '#b9694b');
    for (const s of [-1, 1]) quad(k, [[s * mw, f + 0.012, top], [s * (mw + 0.085), f + 0.012, top], [s * (mw + 0.085), f + 0.012, top + 0.04], [s * mw, f + 0.012, top + 0.04]], '#a5583f');
    const g = tools({ ...k, world: (x, y, z) => k.world(x, y + f - 0.05, z) });
    flames(g, top + 0.005, 0.62);
    T.lathe([[0.085, top + 0.47], [0.085, top + 0.53], [0.062, top + 0.55], [0.062, top + 0.86], [0.082, top + 0.87], [0.082, top + 0.9], [0.02, top + 0.93]], BLACK, { cy: -0.04 - R * 0.35, sides: 24, mat: 'gloss', inkRows: [0, 1, 3, 4, 5] });
  }

  /* ---------- planting ---------- */
  /* One leaf from `base`, pointing along angle `a`, `len` long, rising by `lift` and drooping at the tip. */
  function leaf(k, base, a, len, wide, lift, c, ink = true) {
    const at = (t, side) => [base[0] + Math.cos(a) * len * t - Math.sin(a) * side, base[1] + Math.sin(a) * len * t + Math.cos(a) * side, base[2] + lift * Math.sin(t * Math.PI * 0.72)];
    quad(k, [at(0, 0), at(0.45, wide / 2), at(1, 0), at(0.45, -wide / 2)], c, false);
    if (!ink) return; // one line round the whole leaf, never across it, or small leaves turn black
    const rim = [at(0, 0), at(0.45, wide / 2), at(1, 0), at(0.45, -wide / 2)];
    for (let i = 0; i < 4; i++) k.b3.line3(k.world(...rim[i]), k.world(...rim[(i + 1) % 4]));
  }
  const bloom = (k, T, p, r, c, n = 6) => {
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + p[0] * 9; quad(k, [p, [p[0] + Math.cos(a - 0.45) * r, p[1] + Math.sin(a - 0.45) * r, p[2] + r * 0.35], [p[0] + Math.cos(a) * r * 1.25, p[1] + Math.sin(a) * r * 1.25, p[2] + r * 0.45], [p[0] + Math.cos(a + 0.45) * r, p[1] + Math.sin(a + 0.45) * r, p[2] + r * 0.35]], c); }
    T.lathe([[r * 0.35, p[2]], [r * 0.3, p[2] + r * 0.35], [0.002, p[2] + r * 0.5]], '#d9a62e', { cx: p[0], cy: p[1], sides: 7, inkRows: [] });
  };
  function bed(k, T, tall, c) {
    const { hw, hd, w, h, box } = k, m = 0.05;
    for (let z = 0; z < tall - 0.01; z += 0.11) for (const [x, y, bw, bd] of [[-hw, -hd, w, m], [-hw, hd - m, w, m], [-hw, -hd + m, m, h - 2 * m], [hw - m, -hd + m, m, h - 2 * m]]) box(x, y, bw, bd, z, z + 0.105, c);
    for (const x of [-hw - 0.008, hw - 0.062]) for (const y of [-hd - 0.008, hd - 0.062]) box(x, y, 0.07, 0.07, 0, tall + 0.025, DARKWOOD);
    box(-hw + m, -hd + m, w - 2 * m, h - 2 * m, 0, tall - 0.035, SOIL);
    for (let i = 0; i < 40; i++) T.path([[-hw + 0.08 + rnd(i) * (w - 0.18), -hd + 0.08 + rnd(i + 50) * (h - 0.16), tall - 0.034], [-hw + 0.1 + rnd(i) * (w - 0.18), -hd + 0.085 + rnd(i + 50) * (h - 0.16), tall - 0.034]]);
  }
  function flowerbed(k) {
    const { w, h } = k, T = tools(k), tall = 0.22;
    bed(k, T, tall, TEAK);
    const soilZ = tall - 0.035, nx = Math.max(3, Math.min(9, Math.round(w / 0.28))), ny = Math.max(2, Math.min(4, Math.round(h / 0.27)));
    const colours = ['#c9576a', '#e7b43c', '#8e6bb0', '#efe9dc', '#e07a4a'];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const s = i * 13 + j * 7, x = -w / 2 + 0.08 + ((i + 0.5) * (w - 0.16)) / nx + (rnd(s) - 0.5) * 0.07, y = -h / 2 + 0.08 + ((j + 0.5) * (h - 0.16)) / ny + (rnd(s + 1) - 0.5) * 0.06;
      const what = (i + j * 2) % 3, c = colours[(i * 2 + j) % colours.length];
      for (let l = 0; l < 7; l++) leaf(k, [x, y, soilZ], (l / 7) * TAU + rnd(s + l), 0.1 + rnd(s + l * 3) * 0.06, 0.05, 0.07 + rnd(s + l) * 0.04, LEAF[(s + l) % 4]);
      if (what === 0) for (let f = 0; f < 3; f++) { // daisies on their stems
        const p = [x + (rnd(s + f * 5) - 0.5) * 0.12, y + (rnd(s + f * 9) - 0.5) * 0.12, soilZ + 0.17 + rnd(s + f) * 0.08];
        T.path([[x, y, soilZ], p]); bloom(k, T, p, 0.034, c);
      } else if (what === 1) for (let f = 0; f < 3; f++) { // tulips
        const p = [x + (f - 1) * 0.055, y + (rnd(s + f) - 0.5) * 0.08, soilZ + 0.2 + rnd(s + f * 2) * 0.06];
        T.path([[x, y, soilZ], p]);
        T.lathe([[0.006, p[2]], [0.028, p[2] + 0.018], [0.031, p[2] + 0.045], [0.02, p[2] + 0.065]], c, { cx: p[0], cy: p[1], sides: 9, caps: false, inkRows: [3], flute: 0.12, ribs: 3 });
      } else for (let f = 0; f < 4; f++) { // spikes of lavender
        const p = [x + (rnd(s + f * 3) - 0.5) * 0.14, y + (rnd(s + f * 4) - 0.5) * 0.12, soilZ + 0.15];
        T.path([[x, y, soilZ], p]);
        T.lathe([[0.004, p[2]], [0.019, p[2] + 0.025], [0.012, p[2] + 0.045], [0.017, p[2] + 0.06], [0.009, p[2] + 0.08], [0.012, p[2] + 0.095], [0.002, p[2] + 0.115]], '#8e72b4', { cx: p[0], cy: p[1], sides: 7, inkRows: [] });
      }
    }
  }
  function veggiebed(k) {
    const { w, h } = k, T = tools(k), tall = 0.33, soilZ = tall - 0.035;
    bed(k, T, tall, TEAK);
    const n = Math.max(3, Math.min(7, Math.round(w / 0.36))), x = (i) => -w / 2 + 0.14 + (i * (w - 0.28)) / (n - 1);
    for (let i = 0; i < n; i++) { // staked tomatoes along the back
      const px = x(i), py = -h * 0.27, top = soilZ + 0.52 + rnd(i) * 0.12;
      pole(T, [px + 0.02, py - 0.02, soilZ], [px + 0.02, py - 0.02, top + 0.1], 0.009, TEAK, 6);
      T.tube([[px, py, soilZ], [px + 0.02, py + 0.01, soilZ + 0.2], [px - 0.01, py, top]], 0.007, '#5f7d47', { steps: 8, sides: 6 });
      for (let l = 0; l < 14; l++) leaf(k, [px, py, soilZ + 0.08 + (l / 14) * (top - soilZ - 0.1)], l * 2.4 + rnd(i + l), 0.11 - l * 0.003, 0.065, 0.035, LEAF[(i + l) % 4]);
      for (let f = 0; f < 4; f++) T.lathe(Array.from({ length: 7 }, (_, j) => { const a = -Math.PI / 2 + (j / 6) * Math.PI; return [Math.max(0.002, 0.025 * Math.cos(a)), soilZ + 0.16 + f * 0.08 + 0.025 * Math.sin(a)]; }), f === 3 ? '#d98a2f' : '#c0402f', { cx: px + Math.cos(f * 2.2 + i) * 0.045, cy: py + Math.sin(f * 2.2 + i) * 0.045 + 0.02, sides: 9, mat: 'gloss', inkRows: [] });
    }
    for (let i = 0; i < n; i++) { // lettuces and cabbages in the middle, ruffled rosettes
      const px = x(i), py = h * 0.02, c = i % 3 === 2 ? '#8a5a6e' : i % 2 ? '#a9c26a' : '#8fb05c';
      for (let ringAt = 0; ringAt < 3; ringAt++) for (let l = 0; l < 6 - ringAt; l++) leaf(k, [px, py, soilZ + ringAt * 0.014], (l / (6 - ringAt)) * TAU + ringAt * 0.6 + i, 0.12 - ringAt * 0.032, 0.11 - ringAt * 0.02, 0.05 + ringAt * 0.04, c);
      T.lathe([[0.03, soilZ], [0.042, soilZ + 0.035], [0.028, soilZ + 0.065], [0.004, soilZ + 0.078]], c, { cx: px, cy: py, sides: 10, inkRows: [1], flute: 0.08, ribs: 5 });
    }
    const m = n * 2;
    for (let i = 0; i < m; i++) { // a row of carrots, their shoulders showing
      const px = -w / 2 + 0.11 + (i * (w - 0.22)) / (m - 1), py = h * 0.29;
      T.lathe([[0.02, soilZ - 0.01], [0.019, soilZ + 0.018], [0.006, soilZ + 0.026]], '#d9762c', { cx: px, cy: py, sides: 8, inkRows: [1] });
      for (let l = 0; l < 5; l++) leaf(k, [px, py, soilZ + 0.025], l * 1.3 + rnd(i + l), 0.05 + rnd(l + i) * 0.03, 0.022, 0.12 + rnd(i * 3 + l) * 0.05, LEAF[(i + l) % 4]);
    }
  }

  /* ---------- the tree ---------- */
  function xmastree(k) {
    const { hw, hd } = k, T = tools(k), R = Math.min(hw, hd) * 0.98, H = k.el.tall > 0 ? k.el.tall : 2.1;
    const snowy = kind(k, 'green') === 'snowy', greens = snowy ? ['#9db09a', '#c9d4c6', '#8aa189'] : ['#41643f', '#4f7549', '#385a39'];
    T.lathe([[0.13, 0], [0.17, 0.02], [0.2, 0.22], [0.22, 0.24], [0.22, 0.27]], '#a9745a', { sides: 24, mat: 'gloss', inkRows: [1, 3, 4] });
    T.lathe([[0.07, 0.24], [0.05, 0.5], [0.012, H - 0.1]], '#6e4a30', { sides: 10, inkRows: [] });
    // tiers of drooping boughs, each a spray with a spine and needled edges, shorter toward the top
    const tiers = 10;
    for (let t = 0; t < tiers; t++) {
      const u = t / (tiers - 1), z = 0.45 + (H - 0.66) * u, len = R * (1 - u * 0.84), n = Math.max(6, Math.round(13 - u * 7));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + t * 0.77, c = greens[(i + t) % 3], far = len * (0.9 + rnd(t * 17 + i) * 0.16);
        const at = (d, side, dz) => [Math.cos(a) * d - Math.sin(a) * side, Math.sin(a) * d + Math.cos(a) * side, z + dz];
        const wide = far * 0.3 + 0.03, droop = -far * 0.3;
        const pts = [at(0.02, 0, 0.1), at(far * 0.34, wide * 0.55, 0.02), at(far * 0.3, wide * 0.3, 0.035), at(far * 0.66, wide * 0.5, droop * 0.55), at(far * 0.6, wide * 0.2, droop * 0.4), at(far, 0, droop + 0.04)];
        const mirror = [at(0.02, 0, 0.1), at(far * 0.34, -wide * 0.55, 0.02), at(far * 0.3, -wide * 0.3, 0.035), at(far * 0.66, -wide * 0.5, droop * 0.55), at(far * 0.6, -wide * 0.2, droop * 0.4), at(far, 0, droop + 0.04)];
        const spine = [at(0.02, 0, 0.1), at(far * 0.34, 0, 0.055), at(far * 0.66, 0, droop * 0.42 + 0.02), at(far, 0, droop + 0.04)];
        for (const side of [pts, mirror]) {
          quad(k, [spine[0], side[1], side[2], spine[1]], c, true);
          quad(k, [spine[1], side[2], side[3], side[4]], c, true);
          quad(k, [spine[1], side[4], side[5], spine[2]], c, true);
        }
      }
    }
    // a string of lights wound round, baubles hung at the bough ends, and a star
    const spiral = (t) => { const z = 0.5 + (H - 0.8) * t, r = R * (1 - ((z - 0.45) / (H - 0.66)) * 0.84) * 0.86, a = t * TAU * 5; return [Math.cos(a) * r, Math.sin(a) * r, z - 0.02]; };
    T.path(Array.from({ length: 101 }, (_, i) => spiral(i / 100)));
    const ballAt = (p, r, c) => T.lathe(Array.from({ length: 7 }, (_, j) => { const a = -Math.PI / 2 + (j / 6) * Math.PI; return [Math.max(0.002, r * Math.cos(a)), p[2] + r * Math.sin(a)]; }), c, { cx: p[0], cy: p[1], sides: 10, mat: 'gloss', inkRows: [3] });
    for (let i = 0; i < 46; i++) ballAt(spiral((i + 0.5) / 46), 0.014, '#ffdf8a');
    for (let i = 0; i < 26; i++) { const p = spiral((i * 0.037 + 0.02) % 0.95), turn = 1.9, cs = Math.cos(turn), sn = Math.sin(turn); ballAt([(p[0] * cs - p[1] * sn) * 1.06, (p[0] * sn + p[1] * cs) * 1.06, p[2] - 0.03], 0.038, ['#b0342f', '#c9a14a', '#b0342f', '#e9e5da'][i % 4]); }
    const star = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.045 : 0.11; return [Math.cos(a) * r, 0, H - 0.01 + Math.sin(a) * r]; });
    T.skin([star.map(([x, , z]) => [x, -0.012, z]), star.map(([x, , z]) => [x, 0.012, z])], '#e0b13c', { mat: 'gloss', inkRows: [0, 1] });
    // parcels underneath
    for (const [x, y, s, c, ribbon, turn] of [[R * 0.5, R * 0.45, 0.13, '#b0342f', '#efe9dc', 0.3], [-R * 0.55, R * 0.3, 0.1, '#41643f', '#e0b13c', -0.4], [R * 0.05, R * 0.66, 0.085, '#e9e5da', '#b0342f', 0.1]]) {
      const g = tools({ ...k, world: (px, py, pz) => k.world(x + px * Math.cos(turn) - py * Math.sin(turn), y + px * Math.sin(turn) + py * Math.cos(turn), pz) });
      g.stack([[0, s, -s * 0.8, s * 0.8, 0.008], [s * 1.2, s, -s * 0.8, s * 0.8, 0.008]], c, { inkRows: [0, 1], inkCols: [2, 7, 12, 17] });
      g.stack([[0.001, s * 0.16, -s * 0.81, s * 0.81, 0.004], [s * 1.21, s * 0.16, -s * 0.81, s * 0.81, 0.004]], ribbon, { inkRows: [1] });
      g.stack([[0.002, s * 1.01, -s * 0.13, s * 0.13, 0.004], [s * 1.215, s * 1.01, -s * 0.13, s * 0.13, 0.004]], ribbon, { inkRows: [1] });
      for (const d of [-1, 1]) g.tube([[0, 0, s * 1.22], [d * s * 0.4, 0, s * 1.45], [d * s * 0.5, 0, s * 1.24], [0, 0, s * 1.22]], 0.009, ribbon, { steps: 16, sides: 6 });
    }
  }

  /* ---------- a big bonsai and tall house plants ---------- */
  /* A round pot with a rim and a saucer of soil. */
  function pot(T, r, high, c, x = 0, y = 0) {
    T.lathe([[r * 0.68, 0], [r * 0.76, 0.02], [r, high * 0.86], [r * 1.08, high * 0.88], [r * 1.08, high], [r * 0.94, high], [r * 0.92, high * 0.9]], c, { cx: x, cy: y, sides: 32, mat: 'gloss', inkRows: [1, 3, 4, 5], caps: false });
    T.lathe([[r * 0.93, high * 0.9], [r * 0.4, high * 0.93], [0.01, high * 0.94]], SOIL, { cx: x, cy: y, sides: 32, inkRows: [] });
  }
  /* A pad of foliage: many small leaves over a flattened dome. */
  function pad(k, c, rx, ry, rz, n, seed, long = 0.045) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.399, t = Math.sqrt((i + 0.5) / n), p = [c[0] + Math.cos(a) * rx * t, c[1] + Math.sin(a) * ry * t, c[2] + rz * (1 - t * t) + (rnd(seed + i) - 0.5) * 0.03];
      leaf(k, p, a + rnd(seed + i * 3) * 1.6, long * (0.8 + rnd(seed + i * 7) * 0.5), long * 0.62, 0.012, LEAF[(seed + i) % 4], i % 9 === 0);
    }
  }
  function bonsai(k) {
    const { hw, hd, w, box } = k, T = tools(k), H = k.el.tall > 0 ? k.el.tall : 1.25, base = H * 0.18;
    // a shallow glazed tray on little feet, moss and stones over the soil
    for (const x of [-hw * 0.7, hw * 0.7]) for (const y of [-hd * 0.6, hd * 0.6]) box(x - 0.04, y - 0.03, 0.08, 0.06, 0, 0.04, '#33424a');
    T.stack([[0.04, hw * 0.82, -hd * 0.78, hd * 0.78, 0.06], [base - 0.035, hw * 0.93, -hd * 0.88, hd * 0.88, 0.07], [base - 0.03, hw * 0.97, -hd * 0.92, hd * 0.92, 0.075], [base, hw * 0.97, -hd * 0.92, hd * 0.92, 0.075]], '#415660', { inkRows: [0, 1, 3] });
    T.stack([[base - 0.005, hw * 0.88, -hd * 0.82, hd * 0.82, 0.06], [base + 0.012, hw * 0.84, -hd * 0.78, hd * 0.78, 0.06]], SOIL, { mat: 'plain', inkRows: [1] });
    for (const [x, y, r, c] of [[-0.45, 0.3, 0.09, '#6e8a48'], [0.3, 0.4, 0.07, '#7d9a52'], [0.55, -0.2, 0.06, STONE], [-0.2, -0.45, 0.075, '#6e8a48'], [0.42, 0.15, 0.04, STONE]]) T.lathe([[r, base + 0.008], [r * 0.85, base + r * 0.45], [r * 0.4, base + r * 0.7], [0.004, base + r * 0.75]], c, { cx: x * hw, cy: y * hd, sides: 14, inkRows: [0] });
    // the old trunk: thick at flared roots, twisting, with boughs out to level pads of leaves
    const trunk = [[-hw * 0.12, 0, base], [-hw * 0.3, 0.02, H * 0.36], [hw * 0.1, -0.02, H * 0.5], [hw * 0.14, 0, H * 0.66], [-hw * 0.1, 0.01, H * 0.8], [0, 0, H * 0.9]];
    T.tube(trunk, (t) => 0.075 * (1 - t) ** 1.3 + 0.014 + (t < 0.06 ? (0.06 - t) * 0.9 : 0), '#6b4a34', { steps: 40, sides: 12, mat: 'grain' });
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.3; T.tube([[-hw * 0.12, 0, base + 0.07], [-hw * 0.12 + Math.cos(a) * 0.09, Math.sin(a) * 0.07, base + 0.02], [-hw * 0.12 + Math.cos(a) * 0.17, Math.sin(a) * 0.13, base + 0.008]], (t) => 0.024 * (1 - t) + 0.005, '#6b4a34', { steps: 10, sides: 7 }); }
    const s = Math.min(w / 0.9, 1.6);
    for (const [from, to, rx, ry, n, seed] of [[[-hw * 0.27, 0.02, H * 0.38], [-hw * 0.72, 0.05, H * 0.47], 0.19, 0.14, 120, 3], [[hw * 0.1, -0.02, H * 0.52], [hw * 0.74, -0.04, H * 0.58], 0.21, 0.15, 140, 11], [[hw * 0.13, 0, H * 0.68], [-hw * 0.48, -0.08, H * 0.71], 0.18, 0.13, 110, 23], [[-hw * 0.06, 0.01, H * 0.78], [hw * 0.4, 0.1, H * 0.81], 0.14, 0.11, 80, 31], [[-hw * 0.08, 0.01, H * 0.82], [0, -0.02, H * 0.9], 0.2, 0.15, 150, 41], [[hw * 0.05, 0, H * 0.6], [-hw * 0.1, hd * 0.55, H * 0.64], 0.13, 0.1, 70, 53]]) {
      T.tube([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, to[2] - 0.035], to], (t) => 0.026 * (1 - t) + 0.008, '#6b4a34', { steps: 14, sides: 8 });
      pad(k, to, rx * s, ry * s, 0.075, n, seed);
    }
  }
  const tallness = (k, usual) => (k.el.tall > 0 ? k.el.tall : usual);
  /* A tall plant for indoors: `unit.kind` names which. */
  function houseplant(k) {
    const { hw, hd } = k, T = tools(k), what = kind(k, 'olive'), R = Math.min(hw, hd), H = tallness(k, { olive: 1.8, paradise: 1.7, snake: 1.2, rubber: 1.6, palm: 1.9, dracaena: 1.6 }[what]);
    const high = Math.min(0.42, H * 0.24), colour = { olive: '#c99a7a', paradise: '#e9e5da', snake: '#4a4c4e', rubber: '#b9b2a4', palm: '#c4a06a', dracaena: '#e9e5da' }[what];
    pot(T, R * 0.62, high, colour);
    if (what === 'palm') for (let j = 0; j < 14; j++) T.path(Array.from({ length: 2 }, (_, i) => { const a = (j / 14) * TAU + i * 0.45, r = R * 0.62 * (0.8 + i * 0.22); return [Math.cos(a) * r, Math.sin(a) * r, 0.03 + i * high * 0.8]; })); // a woven basket
    const soilZ = high * 0.92;
    if (what === 'snake') {
      for (let i = 0; i < 16; i++) { // upright blades, edged in yellow
        const a = i * 2.399, r = R * 0.45 * Math.sqrt((i + 0.5) / 16), x = Math.cos(a) * r, y = Math.sin(a) * r, tall = (H - soilZ) * (0.55 + rnd(i) * 0.45), wide = 0.032 + rnd(i + 3) * 0.014;
        const lean = 0.09 * rnd(i + 9), dir = [-Math.sin(a * 1.7), Math.cos(a * 1.7)];
        const at = (t, s) => [x + Math.cos(a) * lean * t + dir[0] * s, y + Math.sin(a) * lean * t + dir[1] * s, soilZ + tall * t];
        const half = (t) => wide * (t < 0.6 ? 0.75 + t * 0.4 : (1 - t) / 0.4);
        for (let j = 0; j < 4; j++) { const t0 = j / 4, t1 = (j + 1) / 4, z = (t, s) => at(t, s * half(t)); quad(k, [z(t0, -1), z(t0, 1), z(t1, 1), z(t1, -1)], j % 2 ? '#4f7049' : '#5d7f52', false); T.path([z(t0, -1), z(t1, -1)]); T.path([z(t0, 1), z(t1, 1)]); }
      }
      return;
    }
    if (what === 'paradise') {
      for (let i = 0; i < 11; i++) { // long stems, each with a broad split blade
        const a = i * 2.399, tall = (H - soilZ) * (0.55 + rnd(i) * 0.4), out = R * (0.25 + rnd(i + 5) * 0.6);
        const top = [Math.cos(a) * out, Math.sin(a) * out, soilZ + tall * 0.72];
        T.tube([[Math.cos(a) * 0.04, Math.sin(a) * 0.04, soilZ], [Math.cos(a) * out * 0.45, Math.sin(a) * out * 0.45, soilZ + tall * 0.5], top], 0.009, '#6f8a4c', { steps: 12, sides: 6 });
        const len = 0.34, wide = 0.2, at = (t, s) => [top[0] + Math.cos(a) * len * t * 0.55 - Math.sin(a) * s, top[1] + Math.sin(a) * len * t * 0.55 + Math.cos(a) * s, top[2] + len * (t - t * t * 0.5)];
        const half = (t) => (wide / 2) * Math.sin(Math.PI * Math.min(0.98, 0.1 + t * 0.88));
        for (let j = 0; j < 6; j++) for (const s of [-1, 1]) { const t0 = j / 6, t1 = (j + 0.92) / 6; quad(k, [at(t0, 0), at(t0, s * half(t0)), at(t1, s * half(t1)), at(t1, 0)], LEAF[(i + (s > 0 ? 1 : 0)) % 4], false); T.path([at(t0, s * half(t0)), at(t1, s * half(t1))]); }
        T.path(Array.from({ length: 7 }, (_, j) => at(j / 6, 0)));
      }
      return;
    }
    if (what === 'palm' || what === 'dracaena') {
      const canes = what === 'palm' ? [[0, 0, 0.62], [-0.07, 0.03, 0.45], [0.08, -0.02, 0.5]] : [[-0.05, 0, 0.82], [0.07, 0.04, 0.6], [0.02, -0.07, 0.4]];
      for (const [ci, [x, y, tall]] of canes.entries()) {
        const top = [x * 1.8, y * 1.8, soilZ + (H - soilZ) * tall];
        T.tube([[x * 0.4, y * 0.4, soilZ], [x, y, soilZ + (top[2] - soilZ) * 0.5], top], 0.016, what === 'palm' ? '#8aa06a' : '#9a7b55', { steps: 14, sides: 8 });
        for (let z = soilZ + 0.1; z < top[2]; z += 0.11) { const t = (z - soilZ) / (top[2] - soilZ); T.path(Array.from({ length: 9 }, (_, i) => [x * (0.4 + t * 1.4) + Math.cos((i / 8) * TAU) * 0.018, y * (0.4 + t * 1.4) + Math.sin((i / 8) * TAU) * 0.018, z])); }
        if (what === 'dracaena') { for (let i = 0; i < 38; i++) leaf(k, [top[0], top[1], top[2] - 0.08 + (i / 38) * 0.14], i * 2.399 + ci, R * (0.5 + rnd(i + ci * 40) * 0.3), 0.028, 0.13 - (1 - i / 38) * 0.1, LEAF[(i + ci) % 4], i % 7 === 0); continue; }
        for (let f = 0; f < 8; f++) { // arching fronds with leaflets down both sides
          const a = f * 2.399 + ci, len = R * (0.75 + rnd(f + ci * 9) * 0.35), up = 0.22 + rnd(f * 3 + ci) * 0.25;
          const rib = (t) => [top[0] + Math.cos(a) * len * t, top[1] + Math.sin(a) * len * t, top[2] + up * Math.sin(t * Math.PI * 0.68)];
          T.path(Array.from({ length: 9 }, (_, i) => rib(i / 8)));
          for (let i = 1; i < 10; i++) for (const s of [-1, 1]) { const p = rib(i / 10), b = a + s * 1.0; quad(k, [p, [p[0] + Math.cos(b) * 0.07 - Math.cos(a) * 0.012, p[1] + Math.sin(b) * 0.07 - Math.sin(a) * 0.012, p[2] - 0.012], [p[0] + Math.cos(b - s * 0.2) * 0.15, p[1] + Math.sin(b - s * 0.2) * 0.15, p[2] - 0.05], [p[0] + Math.cos(a) * 0.035, p[1] + Math.sin(a) * 0.035, p[2]]], LEAF[(f + ci) % 4], false); }
        }
      }
      return;
    }
    if (what === 'rubber') {
      for (const [x, y, tall] of [[0, 0, 1], [-0.08, 0.05, 0.72], [0.09, -0.03, 0.82]]) {
        const top = soilZ + (H - soilZ) * tall * 0.95;
        T.tube([[x * 0.4, y * 0.4, soilZ], [x, y, soilZ + (top - soilZ) * 0.55], [x * 1.3, y * 1.3, top]], 0.012, '#7d5f47', { steps: 14, sides: 7 });
        for (let i = 0; i < 16; i++) { const t = 0.2 + (i / 16) * 0.8; leaf(k, [x * (0.4 + t * 0.9), y * (0.4 + t * 0.9), soilZ + (top - soilZ) * t], i * 2.399 + x * 20, 0.2 - t * 0.05, 0.11, 0.07, i % 3 === 0 ? '#3f5a3a' : '#4c6b43'); }
      }
      return;
    }
    // an olive: a forked woody trunk and a loose round head of small silvery leaves
    const fork = soilZ + (H - soilZ) * 0.45;
    T.tube([[0, 0, soilZ], [-0.025, 0.01, soilZ + (fork - soilZ) * 0.6], [0.01, 0, fork]], (t) => 0.035 - 0.012 * t, '#7a6655', { steps: 14, sides: 9, mat: 'grain' });
    for (let b = 0; b < 7; b++) {
      const a = b * 2.399, out = R * (0.3 + rnd(b) * 0.55), z = fork + (H - fork) * (0.3 + rnd(b + 4) * 0.55), end = [Math.cos(a) * out, Math.sin(a) * out, z];
      T.tube([[0.01, 0, fork], [end[0] * 0.45, end[1] * 0.45, (fork + z) / 2 + 0.06], end], (t) => 0.016 * (1 - t) + 0.004, '#7a6655', { steps: 12, sides: 6 });
      for (let i = 0; i < 55; i++) { const u = i * 2.399, rr = 0.17 * Math.cbrt(rnd(b * 60 + i)), v = rnd(b * 97 + i * 3) * 2 - 1, q = Math.sqrt(1 - v * v); leaf(k, [end[0] + Math.cos(u) * q * rr, end[1] + Math.sin(u) * q * rr, end[2] + v * rr * 0.8 + 0.03], u * 1.7, 0.09, 0.034, 0.025 * (rnd(i) - 0.3), ['#8a9a78', '#a3b193', '#748662'][(i + b) % 3], i % 11 === 0); }
    }
  }

  const DRAW = { bonsai, houseplant, lounger, porchswing, parasol, firepit, shed, pizzaoven, flowerbed, veggiebed, xmastree };
  const Garden = { DRAW };
  if (node) module.exports = Garden;
  else root.Garden = Garden;
})(this);
