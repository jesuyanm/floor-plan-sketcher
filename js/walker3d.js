/* A walking person for the 3D view's eye level: legs and arms swing as they move, and a soft shadow sits under them.
   build() returns vertices in the 3D view's layout (position, normal, colour, alpha), already placed in the plan. */
(function (root) {
  'use strict';
  const SKIN = [0.66, 0.47, 0.35], HAIR = [0.14, 0.1, 0.08], SHIRT = [0.86, 0.82, 0.74], TROUSERS = [0.27, 0.31, 0.39], SHOE = [0.93, 0.91, 0.87];
  const SOLE = [0.55, 0.5, 0.43], BELT = [0.3, 0.21, 0.15], LIP = [0.55, 0.3, 0.27], EYE = [0.1, 0.07, 0.06], WHITE = [0.93, 0.91, 0.88];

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
      const quad = (n, a, b, d, e) => { for (const p of [a, b, d, a, d, e]) push(out, p, n, c, 15, swing); };
      quad([0, 0, 1], [cx - hx, y0, cz + hz], [cx + hx, y0, cz + hz], [cx + hx, y1, cz + hz], [cx - hx, y1, cz + hz]);
      quad([0, 0, -1], [cx + hx, y0, cz - hz], [cx - hx, y0, cz - hz], [cx - hx, y1, cz - hz], [cx + hx, y1, cz - hz]);
      quad([1, 0, 0], [cx + hx, y0, cz + hz], [cx + hx, y0, cz - hz], [cx + hx, y1, cz - hz], [cx + hx, y1, cz + hz]);
      quad([-1, 0, 0], [cx - hx, y0, cz - hz], [cx - hx, y0, cz + hz], [cx - hx, y1, cz + hz], [cx - hx, y1, cz - hz]);
      quad([0, 1, 0], [cx - hx, y1, cz + hz], [cx + hx, y1, cz + hz], [cx + hx, y1, cz - hz], [cx - hx, y1, cz - hz]);
      quad([0, -1, 0], [cx - hx, y0, cz - hz], [cx + hx, y0, cz - hz], [cx + hx, y0, cz + hz], [cx - hx, y0, cz + hz]);
    };
    const ball = (cx, cyy, cz, rx, ry, rz, c, swing, seg = 16, rings = 10) => {
      const P = (i, j) => { const a = (i / seg) * Math.PI * 2, b = (j / rings) * Math.PI; return [[cx + rx * Math.sin(b) * Math.cos(a), cyy + ry * Math.cos(b), cz + rz * Math.sin(b) * Math.sin(a)], [Math.sin(b) * Math.cos(a) / rx, Math.cos(b) / ry, Math.sin(b) * Math.sin(a) / rz]]; };
      for (let i = 0; i < seg; i++) for (let j = 0; j < rings; j++) {
        const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
        const unitN = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
        for (const t of [[0, 1, 2], [0, 2, 3]]) for (const m of t) push(out, q[m][0], unitN(q[m][1]), c, 15, swing);
      }
    };

    /* A smooth solid of revolution about a vertical axis, stretched into an ellipse (ax, az), for rounded limbs and torso. */
    const lathe = (cx, cz, prof, ax, az, c, swing, seg = 22) => {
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
        for (const t of [[0, 1, 2], [0, 2, 3]]) for (const m of t) push(out, q[m][0], q[m][1], c, 15, swing);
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
      const x = side * 0.092, hip = [a, 0, 0.93, 0];
      // thigh, then a knee, a calf with some shape to it, and a narrow ankle
      lathe(x, 0, [[0, 0.99], [0.07, 0.97], [0.086, 0.9], [0.08, 0.8], [0.066, 0.66], [0.054, 0.53], [0.05, 0.47], [0, 0.44]], 1, 1.05, TROUSERS, hip);
      const kneeY = 0.93 - 0.45 * Math.cos(a), kneeZ = -0.45 * Math.sin(a), sw = [a + bend(ph), 0, kneeY, kneeZ];
      lathe(x, kneeZ, [[0, kneeY + 0.045], [0.05, kneeY + 0.02], [0.054, kneeY - 0.06], [0.058, kneeY - 0.13], [0.046, kneeY - 0.27], [0.037, kneeY - 0.38], [0.042, kneeY - 0.395], [0, kneeY - 0.4]], 1, 1.05, TROUSERS, sw);
      limb(x, kneeZ, kneeY - 0.39, kneeY - 0.43, 0.03, 0.03, SKIN, sw); // the ankle
      // a sneaker on its sole, toe forward
      lathe(x, kneeZ - 0.045, [[0, kneeY - 0.482], [0.045, kneeY - 0.48], [0.054, kneeY - 0.466], [0, kneeY - 0.462]], 0.98, 2.25, SOLE, sw);
      lathe(x, kneeZ - 0.042, [[0, kneeY - 0.468], [0.05, kneeY - 0.462], [0.05, kneeY - 0.44], [0.038, kneeY - 0.42], [0, kneeY - 0.41]], 0.98, 2.1, SHOE, sw);
      ball(x, kneeY - 0.43, kneeZ + 0.005, 0.042, 0.045, 0.052, SHOE, sw, 12, 8);
    };
    leg(-1, stride, phase); leg(1, back, phase + Math.PI);
    // hips, then a belted shirt: narrow at the waist, broader across the chest, sloping to the neck
    lathe(0, 0, [[0, 0.87], [0.11, 0.88], [0.162, 0.93], [0.155, 1.0], [0.138, 1.055], [0, 1.06]], 1.0, 0.7, TROUSERS);
    lathe(0, 0, [[0.141, 1.035], [0.145, 1.045], [0.141, 1.072], [0.136, 1.078]], 1.0, 0.71, BELT);
    lathe(0, 0, [[0.134, 1.072], [0.13, 1.13], [0.142, 1.22], [0.165, 1.31], [0.177, 1.38], [0.175, 1.425], [0.15, 1.46], [0.095, 1.49], [0.05, 1.505], [0, 1.51]], 1.02, 0.66, SHIRT);
    lathe(0, -0.002, [[0.052, 1.495], [0.058, 1.51], [0.047, 1.514]], 1, 1, SHIRT); // the collar
    limb(0, 0, 1.56, 1.5, 0.041, 0.047, SKIN); // neck
    // a head with a jaw and chin rather than a ball
    lathe(0, -0.004, [[0, 1.528], [0.036, 1.533], [0.058, 1.552], [0.073, 1.585], [0.082, 1.63], [0.084, 1.675], [0.077, 1.72], [0.055, 1.75], [0.028, 1.763], [0, 1.766]], 1.0, 1.1, SKIN, null, 26);
    for (const s of [-1, 1]) {
      ball(s * 0.083, 1.642, 0.006, 0.011, 0.025, 0.017, SKIN, null, 10, 7); // ears
      ball(s * 0.029, 1.655, -0.09, 0.011, 0.0062, 0.005, WHITE, null, 10, 6);
      ball(s * 0.029, 1.655, -0.0945, 0.005, 0.0055, 0.0025, EYE, null, 8, 6);
      ball(s * 0.031, 1.675, -0.092, 0.018, 0.0036, 0.005, HAIR, null, 10, 5); // eyebrows
    }
    ball(0, 1.627, -0.093, 0.011, 0.024, 0.013, SKIN, null, 10, 7); // nose
    ball(0, 1.59, -0.083, 0.022, 0.0062, 0.007, LIP, null, 12, 6);
    /* Hair: a shell over the crown that stops at the brow in front and falls to the shoulders behind. */
    const strand = (i, j) => {
      const t = (i / 30) * Math.PI * 2, behind = (Math.sin(t) + 1) / 2; // +z is the back of the head
      const low = 1.715 - 0.235 * Math.min(1, Math.max(0, behind - 0.3) / 0.4), top = 1.79, u = j / 8, y = top - (top - low) * u;
      const dome = y > 1.68 ? Math.sqrt(Math.max(0, 1 - ((y - 1.68) / 0.11) ** 2)) : 1 + (1.68 - y) * 0.25;
      const x = Math.cos(t) * 0.097 * dome, z = 0.006 + Math.sin(t) * 0.109 * dome;
      const l = Math.hypot(x / 0.097, (y - 1.68) / 0.11, (z - 0.006) / 0.109) || 1;
      return [[x, y, z], [x / 0.097 / l, Math.max(0, y - 1.68) / 0.11 / l, (z - 0.006) / 0.109 / l]];
    };
    for (let i = 0; i < 30; i++) for (let j = 0; j < 8; j++) {
      const q = [strand(i, j), strand(i + 1, j), strand(i + 1, j + 1), strand(i, j + 1)];
      const shade = HAIR.map((v) => v * (i % 3 ? 1 : 1.25));
      for (const tri of [[0, 1, 2], [0, 2, 3]]) for (const m of tri) push(out, q[m][0], q[m][1], shade, 15, null);
    }
    const arm = (side, a) => {
      const x = side * 0.205, sw = [a, 0, 1.425, 0];
      ball(side * 0.172, 1.415, 0, 0.055, 0.05, 0.055, SHIRT, null, 14, 9); // shoulder
      limb(x, 0, 1.41, 1.2, 0.047, 0.039, SHIRT, sw); // short sleeve
      limb(x, 0, 1.22, 1.14, 0.032, 0.028, SKIN, sw);
      const e = a + 0.16 + Math.max(0, -a) * 0.6, elbowY = 1.425 - 0.285 * Math.cos(a), elbowZ = -0.285 * Math.sin(a), sw2 = [e, 0, elbowY, elbowZ];
      limb(x, elbowZ, elbowY, elbowY - 0.245, 0.03, 0.021, SKIN, sw2);
      ball(x, elbowY - 0.29, elbowZ, 0.019, 0.045, 0.033, SKIN, sw2, 10, 8); // palm
      ball(x, elbowY - 0.335, elbowZ - 0.004, 0.015, 0.028, 0.026, SKIN, sw2, 10, 6); // fingers
      limb(x - side * 0.008, elbowZ - 0.028, elbowY - 0.265, elbowY - 0.305, 0.01, 0.008, SKIN, sw2); // thumb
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
