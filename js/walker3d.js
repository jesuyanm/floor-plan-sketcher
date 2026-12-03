/* A walking person for the 3D view's eye level: legs and arms swing as they move, and a soft shadow sits under them.
   build() returns vertices in the 3D view's layout (position, normal, colour, alpha), already placed in the plan. */
(function (root) {
  'use strict';
  /* White figures with ink outlines, the way an architect's drawing shows people. */
  const SKIN = [0.96, 0.95, 0.94], HAIR = [0.62, 0.62, 0.63], SHIRT = [0.97, 0.97, 0.96], TROUSERS = [0.9, 0.9, 0.9], SHOE = [0.5, 0.5, 0.52];

  function build(at, { height = 1.75, phase = 0, amp = 0, yaw = 0 } = {}) {
    const out = [], clear = [], k = height / 1.75;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    // a part is placed by: swing about x around a pivot, then scaled to the person's height, turned to face yaw, moved to the spot
    const place = (p, swing) => {
      let [x, y, z] = p;
      if (swing) { const [a, px, py, pz] = swing, c = Math.cos(a), s = Math.sin(a), qy = y - py, qz = z - pz; y = py + qy * c - qz * s; z = pz + qy * s + qz * c; }
      x *= k; y *= k; z *= k;
      return [at.x + x * cy + z * sy, y, at.z - x * sy + z * cy];
    };
    const turn = (n, swing) => {
      let [x, y, z] = n;
      if (swing) { const c = Math.cos(swing[0]), s = Math.sin(swing[0]); [y, z] = [y * c - z * s, y * s + z * c]; }
      return [x * cy + z * sy, y, -x * sy + z * cy];
    };
    const push = (to, p, n, c, a, swing) => { const q = place(p, swing), m = turn(n, swing); to.push(q[0], q[1], q[2], m[0], m[1], m[2], c[0], c[1], c[2], a); };
    const box = (cx, y0, cz, sx, sy2, sz, c, swing) => {
      const hx = sx / 2, hz = sz / 2, y1 = y0 + sy2;
      const quad = (n, a, b, d, e) => { for (const p of [a, b, d, a, d, e]) push(out, p, n, c, 1, swing); };
      quad([0, 0, 1], [cx - hx, y0, cz + hz], [cx + hx, y0, cz + hz], [cx + hx, y1, cz + hz], [cx - hx, y1, cz + hz]);
      quad([0, 0, -1], [cx + hx, y0, cz - hz], [cx - hx, y0, cz - hz], [cx - hx, y1, cz - hz], [cx + hx, y1, cz - hz]);
      quad([1, 0, 0], [cx + hx, y0, cz + hz], [cx + hx, y0, cz - hz], [cx + hx, y1, cz - hz], [cx + hx, y1, cz + hz]);
      quad([-1, 0, 0], [cx - hx, y0, cz - hz], [cx - hx, y0, cz + hz], [cx - hx, y1, cz + hz], [cx - hx, y1, cz - hz]);
      quad([0, 1, 0], [cx - hx, y1, cz + hz], [cx + hx, y1, cz + hz], [cx + hx, y1, cz - hz], [cx - hx, y1, cz - hz]);
      quad([0, -1, 0], [cx - hx, y0, cz - hz], [cx + hx, y0, cz - hz], [cx + hx, y0, cz + hz], [cx - hx, y0, cz + hz]);
    };
    const ball = (cx, cyy, cz, rx, ry, rz, c, swing, seg = 12, rings = 8) => {
      const P = (i, j) => { const a = (i / seg) * Math.PI * 2, b = (j / rings) * Math.PI; return [[cx + rx * Math.sin(b) * Math.cos(a), cyy + ry * Math.cos(b), cz + rz * Math.sin(b) * Math.sin(a)], [Math.sin(b) * Math.cos(a) / rx, Math.cos(b) / ry, Math.sin(b) * Math.sin(a) / rz]]; };
      for (let i = 0; i < seg; i++) for (let j = 0; j < rings; j++) {
        const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
        const unitN = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
        for (const t of [[0, 1, 2], [0, 2, 3]]) for (const m of t) push(out, q[m][0], unitN(q[m][1]), c, 1, swing);
      }
    };

    /* A smooth solid of revolution about a vertical axis, stretched into an ellipse (ax, az), for rounded limbs and torso. */
    const lathe = (cx, cz, prof, ax, az, c, swing, seg = 14) => {
      const nrm = prof.map((q, i) => {
        const a0 = prof[Math.max(0, i - 1)], a1 = prof[Math.min(prof.length - 1, i + 1)];
        const dr = a1[0] - a0[0], dy = a1[1] - a0[1], l = Math.hypot(dr, dy) || 1;
        return [dy / l, -dr / l];
      });
      const P = (i, j) => {
        const t = (j / seg) * Math.PI * 2, [r, y] = prof[i], [nr, ny] = nrm[i];
        const n = [nr * Math.cos(t) / ax, ny, nr * Math.sin(t) / az], l = Math.hypot(...n) || 1;
        return [[cx + r * Math.cos(t) * ax, y, cz + r * Math.sin(t) * az], [n[0] / l, n[1] / l, n[2] / l]];
      };
      for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < seg; j++) {
        const q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)];
        for (const t of [[0, 1, 2], [0, 2, 3]]) for (const m of t) push(out, q[m][0], q[m][1], c, 1, swing);
      }
    };
    /* A limb: a tapered tube hanging from y1 down to y0 with rounded ends. */
    const limb = (cx, cz, y1, y0, r1, r0, c, swing) => {
      const p = [[0, y0 - r0 * 0.9], [r0 * 0.55, y0 - r0 * 0.7], [r0 * 0.9, y0 - r0 * 0.3], [r0, y0]];
      for (let k = 1; k < 5; k++) p.push([r0 + (r1 - r0) * (k / 5) + 0.004 * Math.sin((k / 5) * Math.PI), y0 + (y1 - y0) * (k / 5)]);
      p.push([r1 * 0.9, y1 + r1 * 0.3], [r1 * 0.55, y1 + r1 * 0.7], [0, y1 + r1 * 0.95]);
      lathe(cx, cz, p, 1, 1, c, swing);
    };
    const stride = Math.sin(phase) * amp, back = Math.sin(phase + Math.PI) * amp;
    const bend = (ph) => 0.6 * amp * (1 - Math.cos(ph + 0.6)) / 2;
    const leg = (side, a, ph) => {
      const x = side * 0.1;
      limb(x, 0, 0.92, 0.48, 0.078, 0.06, TROUSERS, [a, 0, 0.92, 0]);
      const kneeY = 0.92 - 0.44 * Math.cos(a), kneeZ = -0.44 * Math.sin(a), sw = [a + bend(ph), 0, kneeY, kneeZ];
      limb(x, kneeZ, kneeY, kneeY - 0.43, 0.06, 0.042, TROUSERS, sw);
      lathe(x, kneeZ - 0.05, [[0, kneeY - 0.485], [0.05, kneeY - 0.48], [0.062, kneeY - 0.43], [0.05, kneeY - 0.4], [0, kneeY - 0.395]], 1, 2.0, SHOE, sw);
    };
    leg(-1, stride, phase); leg(1, back, phase + Math.PI);
    // torso: hips, waist, chest, shoulders in one smooth form
    lathe(0, 0, [[0, 0.88], [0.16, 0.9], [0.17, 1.0], [0.145, 1.1], [0.16, 1.25], [0.185, 1.38], [0.17, 1.46], [0.09, 1.5], [0, 1.51]], 1.0, 0.68, SHIRT);
    limb(0, 0, 1.55, 1.48, 0.045, 0.05, SKIN);                                       // neck
    ball(0, 1.64, 0.004, 0.092, 0.115, 0.1, SKIN, null, 16, 12);                     // head
    ball(0, 1.675, 0.016, 0.098, 0.092, 0.104, HAIR, null, 16, 10);                  // hair
    const arm = (side, a) => {
      const x = side * 0.215, sw = [a, 0, 1.43, 0];
      limb(x, 0, 1.43, 1.15, 0.048, 0.04, SHIRT, sw);
      const e = a + 0.18 + Math.max(0, -a) * 0.6, elbowY = 1.43 - 0.28 * Math.cos(a), elbowZ = -0.28 * Math.sin(a), sw2 = [e, 0, elbowY, elbowZ];
      limb(x, elbowZ, elbowY, elbowY - 0.25, 0.04, 0.03, SKIN, sw2);
      ball(x, elbowY - 0.28, elbowZ, 0.033, 0.045, 0.026, SKIN, sw2, 10, 7);
    };
    arm(-1, back * 0.9); arm(1, stride * 0.9);
    // a soft shadow under the feet
    const blob = (r) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, b = ((i + 1) / 20) * Math.PI * 2; for (const [x, z, al] of [[0, 0, 0.3], [Math.cos(a) * r, Math.sin(a) * r * 0.8, 0], [Math.cos(b) * r, Math.sin(b) * r * 0.8, 0]]) clear.push(at.x + x, 0.012, at.z + z, 0, 1, 0, 0.05, 0.05, 0.05, al); } };
    blob(0.42 * k);
    return { solid: new Float32Array(out), clear: new Float32Array(clear) };
  }

  const Walker = { build };
  if (typeof module !== 'undefined' && module.exports) module.exports = Walker; else root.Walker = Walker;
})(typeof window !== 'undefined' ? window : globalThis);
