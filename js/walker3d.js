/* The person who walks about in the 3D view: an adult of ordinary build, with a sculpted face, hair that falls in
   locks, a fitted top and trousers, jointed arms and legs and a soft shadow. build() returns vertices in the view's
   layout (position, normal, colour, alpha), already placed in the plan. They face -z before turning to `yaw`. */
(function (root) {
  'use strict';
  const WHITE = [0.82, 0.79, 0.75], PUPIL = [0.03, 0.02, 0.02], BELT = [0.27, 0.18, 0.12], SHOE = [0.88, 0.86, 0.82], SOLE = [0.74, 0.71, 0.66];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

  /* The people there are to choose from: [key, name, look]. `tall` is how tall they usually are, in metres.
     build: w shoulders, waist and hips as shares of the usual, chest, limb thickness, head size. */
  const WOMAN = { wide: [1, 1, 1], chest: 1, limb: 1, head: 1, jaw: 1 };
  const MAN = { wide: [1.14, 1.16, 0.92], chest: 0.15, limb: 1.14, head: 1.02, jaw: 1.09 };
  const CHILD = { wide: [0.9, 1.12, 0.9], chest: 0, limb: 0.95, head: 1.24, jaw: 0.95 };
  const tone = (skin, lip, blush = 0.25) => ({ skin, lip, blush });
  const FAIR = tone([0.87, 0.67, 0.56], [0.72, 0.4, 0.39], 0.35), TAN = tone([0.6, 0.42, 0.31], [0.52, 0.27, 0.25]), DEEP = tone([0.38, 0.24, 0.17], [0.36, 0.17, 0.16], 0.12);
  const PEOPLE = [
    ['woman', 'Woman, long brown hair', { ...WOMAN, ...TAN, hair: 'long', colour: [0.14, 0.095, 0.07], eyes: [0.16, 0.09, 0.05], top: [0.8, 0.77, 0.71], legs: [0.2, 0.23, 0.29], tall: 1.6764 }],
    ['curly', 'Woman, natural curls', { ...WOMAN, ...DEEP, hair: 'curls', colour: [0.075, 0.052, 0.042], eyes: [0.09, 0.05, 0.03], top: [0.72, 0.42, 0.29], legs: [0.23, 0.29, 0.4], tall: 1.6764 }],
    ['blonde', 'Woman, long blonde hair', { ...WOMAN, ...FAIR, hair: 'long', colour: [0.77, 0.6, 0.34], eyes: [0.2, 0.34, 0.45], top: [0.34, 0.42, 0.4], legs: [0.3, 0.38, 0.52], tall: 1.6764 }],
    ['redhead', 'Woman, wavy red hair', { ...WOMAN, ...FAIR, hair: 'long', wave: 2.4, freckles: true, colour: [0.58, 0.22, 0.09], eyes: [0.22, 0.36, 0.22], top: [0.24, 0.32, 0.26], legs: [0.19, 0.19, 0.2], tall: 1.6764 }],
    ['man', 'Man, short dark hair', { ...MAN, ...TAN, hair: 'short', colour: [0.08, 0.06, 0.05], eyes: [0.13, 0.08, 0.05], top: [0.27, 0.34, 0.45], legs: [0.33, 0.3, 0.25], tall: 1.8288 }],
    ['fairman', 'Man, fair, short brown hair', { ...MAN, ...FAIR, blush: 0.2, hair: 'short', colour: [0.34, 0.22, 0.13], eyes: [0.22, 0.33, 0.42], top: [0.85, 0.84, 0.81], legs: [0.2, 0.25, 0.34], tall: 1.8288 }],
    ['grandpa', 'Grandpa', { ...MAN, ...FAIR, wide: [1.08, 1.34, 0.98], hair: 'balding', colour: [0.72, 0.72, 0.7], eyes: [0.25, 0.3, 0.35], glasses: true, moustache: true, lines: true, top: [0.45, 0.36, 0.3], legs: [0.36, 0.35, 0.33], tall: 1.6764 }],
    ['boy', 'Little boy', { ...CHILD, ...TAN, hair: 'short', thick: 1.6, colour: [0.12, 0.08, 0.055], eyes: [0.14, 0.08, 0.05], top: [0.26, 0.45, 0.4], legs: [0.24, 0.3, 0.44], tall: 1.2192 }],
    ['girl', 'Little girl', { ...CHILD, ...DEEP, hair: 'puffs', colour: [0.07, 0.048, 0.04], eyes: [0.09, 0.05, 0.03], top: [0.82, 0.56, 0.58], legs: [0.36, 0.42, 0.58], tall: 1.2192 }],
  ];

  /* A value along a table of [height, ...values] rows, eased between them. */
  function along(table, y) {
    let i = 0;
    while (i < table.length - 2 && y > table[i + 1][0]) i++;
    const a = table[i], b = table[i + 1], before = table[Math.max(0, i - 1)], after = table[Math.min(table.length - 1, i + 2)];
    const u = clamp((y - a[0]) / (b[0] - a[0] || 1));
    return [1, 2, 3].map((at) => { // a smooth curve through the rows, so no section shows a crease
      const v = a[at] || 0, p0 = before[at] || 0, p3 = after[at] || 0, p2 = b[at] || 0;
      return 0.5 * (2 * v + (p2 - p0) * u + (2 * p0 - 5 * v + 4 * p2 - p3) * u * u + (3 * v - p0 - 3 * p2 + p3) * u * u * u);
    });
  }

  /* [height, half width, depth in front, depth behind] */
  const HEAD = [[1.53, 0.014, 0.05, 0.0], [1.542, 0.034, 0.076, 0.012], [1.565, 0.05, 0.084, 0.034], [1.59, 0.061, 0.083, 0.056], [1.62, 0.069, 0.084, 0.077], [1.65, 0.0725, 0.084, 0.09],
    [1.68, 0.074, 0.087, 0.096], [1.71, 0.072, 0.082, 0.095], [1.735, 0.063, 0.068, 0.084], [1.755, 0.046, 0.046, 0.064], [1.768, 0.022, 0.02, 0.034], [1.771, 0.0, 0.0, 0.0]];
  const BODY = [[0.86, 0.075, 0.05, 0.06], [0.885, 0.13, 0.075, 0.095], [0.93, 0.166, 0.088, 0.118], [0.98, 0.16, 0.086, 0.108], [1.04, 0.132, 0.08, 0.084], [1.09, 0.118, 0.076, 0.076],
    [1.15, 0.124, 0.082, 0.08], [1.22, 0.138, 0.096, 0.088], [1.27, 0.146, 0.116, 0.092], [1.31, 0.15, 0.108, 0.094], [1.36, 0.156, 0.09, 0.094], [1.41, 0.162, 0.076, 0.085],
    [1.445, 0.138, 0.062, 0.07], [1.47, 0.086, 0.05, 0.056], [1.495, 0.047, 0.04, 0.044], [1.53, 0.037, 0.038, 0.04], [1.575, 0.04, 0.035, 0.04]];

  function build(at, { height = 1.75, phase = 0, amp = 0, yaw = 0, who = 'woman' } = {}) {
    const out = [], clear = [], k = height / 1.75;
    const L = (PEOPLE.find(([key]) => key === who) || PEOPLE[0])[2];
    const SKIN = L.skin, LIP = L.lip, HAIR = L.colour, IRIS = L.eyes, TOP = L.top, TROUSERS = L.legs;
    const BROW = L.hair === 'balding' ? [0.55, 0.54, 0.52] : mix(HAIR, [0.05, 0.03, 0.02], 0.35);
    // a bigger head (a child's) grows about the top of the neck, the rest drawn a little smaller to keep the height
    const NECK = 1.53, TALLEST = NECK + (1.775 - NECK) * L.head, shrink = 1.775 / TALLEST;
    let headed = false;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    /* The gait: each hip swings, and its knee folds back while that leg is coming forward. */
    const THIGH = 0.45, SHIN = 0.43, HIP = 0.93;
    const gait = (ph) => ({ hip: Math.sin(ph) * amp * 0.66, knee: 0.04 + 1.45 * amp * Math.max(0, Math.cos(ph)) ** 2 });
    const ankle = (g) => HIP - THIGH * Math.cos(g.hip) - SHIN * Math.cos(g.hip - g.knee);
    const sink = Math.min(ankle(gait(phase)), ankle(gait(phase + Math.PI))) - (HIP - THIGH - SHIN); // the foot that is down stays on the floor
    /* One corner of a triangle: swung about its joint, sized to the person, turned to face yaw, moved to the spot. */
    const push = (p, n, c, swing) => {
      let [x, y, z] = p, [nx, ny, nz] = n;
      if (swing) {
        const [a, px, py, pz] = swing, co = Math.cos(a), s = Math.sin(a), qy = y - py, qz = z - pz;
        y = py + qy * co - qz * s; z = pz + qy * s + qz * co;
        [ny, nz] = [ny * co - nz * s, ny * s + nz * co];
      }
      if (headed) { x *= L.head; y = NECK + (y - NECK) * L.head; z *= L.head; }
      x *= k * shrink; y = (y - sink) * k * shrink; z *= k * shrink;
      out.push(at.x + x * cy + z * sy, y, at.z - x * sy + z * cy, nx * cy + nz * sy, ny, -nx * sy + nz * cy, c[0], c[1], c[2], 15);
    };
    /* A skin stretched over a grid: `point(u, v)` gives [position, colour]; the light is worked out from the
       surface itself, so bumps and hollows shade as they should. */
    const skin = (nu, nv, point, swing, flip) => {
      const grid = [];
      for (let j = 0; j <= nv; j++) { grid.push([]); for (let i = 0; i <= nu; i++) grid[j].push(point(i / nu, j / nv)); }
      const normal = (i, j) => {
        const wrap = Math.hypot(...grid[j][0][0].map((v, q) => v - grid[j][nu][0][q])) < 1e-5;
        const l = grid[j][wrap && i === 0 ? nu - 1 : Math.max(0, i - 1)][0], r = grid[j][wrap && i === nu ? 1 : Math.min(nu, i + 1)][0];
        const d = grid[Math.max(0, j - 1)][i][0], u = grid[Math.min(nv, j + 1)][i][0];
        const a = [r[0] - l[0], r[1] - l[1], r[2] - l[2]], b = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
        const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = Math.hypot(...n);
        if (len < 1e-10) return [0, j > nv / 2 ? 1 : -1, 0];
        return n.map((v) => ((flip ? -v : v) / len));
      };
      const normals = grid.map((row, j) => row.map((_, i) => normal(i, j)));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) push(grid[b][a][0], normals[b][a], grid[b][a][1], swing);
      }
    };
    /* A round section swept up through [height, radius, forward offset] rows about (cx, cz). */
    const tube = (cx, cz, rows, colour, swing, seg = 18, deep = 1) => {
      const lo = rows[0][0], hi = rows[rows.length - 1][0];
      skin(seg, rows.length * 4, (u, v) => {
        const y = lo + (hi - lo) * v, [r, dz = 0] = along(rows, y), t = u * Math.PI * 2;
        const fat = Math.max(0, r) * (headed ? 1 : L.limb);
        return [[cx + Math.cos(t) * fat, y, cz + dz + Math.sin(t) * fat * deep], typeof colour === 'function' ? colour(y) : colour];
      }, swing, true);
    };
    const ball = (cx, cyy, cz, rx, ry, rz, c, swing, seg = 12, rings = 8) => skin(seg, rings, (u, v) => {
      const a = u * Math.PI * 2, b = (1 - v) * Math.PI;
      return [[cx + rx * Math.sin(b) * Math.cos(a), cyy + ry * Math.cos(b), cz + rz * Math.sin(b) * Math.sin(a)], c];
    }, swing, true);

    /* ---------- the trunk, from the seat to the top of the neck ---------- */
    skin(48, 90, (u, v) => {
      const y = BODY[0][0] + (BODY[BODY.length - 1][0] - BODY[0][0]) * v, [wide, out0, back] = along(BODY, y), t = u * Math.PI * 2;
      // a man's or a child's chest runs flat from the ribs to the collar
      const front = y > 1.15 && y < 1.41 ? Math.min(out0, 0.086) + (out0 - Math.min(out0, 0.086)) * L.chest : out0;
      const [shoulders, waist, hips] = L.wide, share = y < 0.96 ? hips : y < 1.1 ? hips + (waist - hips) * clamp((y - 0.96) / 0.12) : y < 1.45 ? waist + (shoulders - waist) * clamp((y - 1.1) / 0.24) : y < 1.5 ? shoulders + (1 - shoulders) * clamp((y - 1.45) / 0.05) : L.limb;
      const w = wide * share;
      const c = Math.cos(t), s = Math.sin(t), round = 0.82; // a little squarer than an ellipse, as a body is
      const x = Math.sign(c) * Math.abs(c) ** round * w;
      let z = Math.sign(s) * Math.abs(s) ** round * (s < 0 ? front : back);
      if (s < 0) z -= 0.014 * L.chest * (bump(x, y, -0.062, 1.272, 0.042, 0.04) + bump(x, y, 0.062, 1.272, 0.042, 0.04)); // the chest
      if (s > 0) z -= 0.01 * bump(x, y, 0, 1.22, 0.014, 0.16); // the hollow down the back
      // the neckline dips at the front by drawing that whole ring of the body lower, so its edge stays clean
      const dip = s < 0 ? 0.024 * bump(x, 0, 0, 0, 0.045, 1) * clamp(1 - Math.abs(y - 1.462) / 0.05) : 0;
      const colour = y > 1.462 ? SKIN : y > 1.052 ? TOP : y > 1.022 ? BELT : TROUSERS;
      return [[x, y - dip, z], colour];
    }, null, true);

    /* ---------- the head: one surface, its features raised and hollowed out of it ---------- */
    headed = true;
    skin(84, 90, (u, v) => {
      const y = 1.53 + (1.771 - 1.53) * v, [w, front, back] = along(HEAD, y), t = u * Math.PI * 2;
      const c = Math.cos(t), s = Math.sin(t);
      const x = c * Math.max(0, w) * (y < 1.62 ? 1 + (L.jaw - 1) * clamp((1.62 - y) / 0.05) : 1);
      let z = s * Math.max(0, s < 0 ? front : back), colour = SKIN;
      if (s < 0) {
        const face = -s;
        let out = 0.0;
        out += 0.02 * bump(x, y, 0, 1.618, 0.0085, 0.011) + 0.011 * bump(x, y, 0, 1.64, 0.0062, 0.022); // the tip and bridge of the nose
        out += 0.006 * (bump(x, y, -0.0105, 1.612, 0.0055, 0.005) + bump(x, y, 0.0105, 1.612, 0.0055, 0.005)); // nostrils
        out -= 0.011 * (bump(x, y, -0.029, 1.652, 0.0135, 0.0085) + bump(x, y, 0.029, 1.652, 0.0135, 0.0085)); // eye sockets
        out += 0.0045 * (bump(x, y, -0.03, 1.669, 0.022, 0.0065) + bump(x, y, 0.03, 1.669, 0.022, 0.0065)); // brow
        out += 0.0035 * (bump(x, y, -0.047, 1.627, 0.02, 0.016) + bump(x, y, 0.047, 1.627, 0.02, 0.016)); // cheekbones
        out += 0.006 * bump(x, y, 0, 1.5955, 0.019, 0.0042) + 0.0055 * bump(x, y, 0, 1.5835, 0.0165, 0.0046) - 0.004 * bump(x, y, 0, 1.5895, 0.022, 0.0018); // lips
        out += 0.0045 * bump(x, y, 0, 1.553, 0.018, 0.012) - 0.003 * bump(x, y, 0, 1.57, 0.018, 0.006); // chin
        z -= out * face ** 2;
        const lips = clamp(1.6 * Math.max(bump(x, y, 0, 1.5945, 0.019, 0.0048), bump(x, y, 0, 1.584, 0.0175, 0.0052)) - 0.35);
        const arch = 1.6725 + 0.0022 * bump(Math.abs(x), 0, 0.029, 0, 0.016, 1);
        const brow = Math.abs(x) > 0.011 && Math.abs(x) < 0.049 ? clamp(1.5 * bump(0, y, 0, arch, 1, 0.0026) - 0.25) : 0;
        const blush = L.blush * (bump(x, y, -0.044, 1.62, 0.018, 0.016) + bump(x, y, 0.044, 1.62, 0.018, 0.016));
        colour = mix(mix(mix(SKIN, LIP, blush), LIP, lips), BROW, brow * (L.wide[0] > 1 ? 0.75 : 0.6));
        if (L.freckles && Math.sin(x * 2300) * Math.sin(y * 2100) > 0.55) colour = mix(colour, [0.55, 0.3, 0.18], bump(x, y, 0, 1.628, 0.045, 0.014));
        if (L.lines) colour = mix(colour, [0.45, 0.28, 0.22], 0.35 * Math.min(1, bump(x, y, -0.022, 1.603, 0.003, 0.012) + bump(x, y, 0.022, 1.603, 0.003, 0.012) + bump(x, y, 0, 1.697, 0.04, 0.0018) + bump(x, y, 0, 1.711, 0.032, 0.0018)));
      }
      return [[x, y, z - 0.003], colour];
    }, null, true);
    for (const s of [-1, 1]) {
      // an eye set in its socket: white, iris and pupil, under a lid with a dark line of lashes
      ball(s * 0.029, 1.652, -0.0685, 0.0118, 0.0062, 0.008, WHITE);
      ball(s * 0.0285, 1.652, -0.0758, 0.0048, 0.005, 0.0016, IRIS, null, 12, 8);
      ball(s * 0.0285, 1.652, -0.077, 0.0022, 0.0023, 0.0008, PUPIL, null, 8, 6);
      for (const [dy, c, thick] of [[0.0048, BROW, 0.0011], [0.0066, mix(SKIN, BROW, 0.08), 0.0022], [-0.0056, mix(SKIN, BROW, 0.18), 0.0012]]) {
        skin(10, 2, (u, v) => { // a narrow band curved over the eye
          const q = u * 2 - 1;
          return [[s * 0.029 + q * 0.0125, 1.652 + dy * Math.sqrt(Math.max(0.06, 1 - q * q * 0.9)) + (v - 0.5) * thick * 2, -0.0772 + q * q * 0.006 + (dy > 0.006 ? 0.001 : 0)], c];
        }, null, true);
      }
      ball(s * 0.0745, 1.64, 0.004, 0.008, 0.026, 0.017, SKIN); // ears
    }

    if (L.glasses) { // thin frames round the eyes, a bridge and the arms back to the ears
      const METAL = [0.25, 0.22, 0.18];
      for (const s of [-1, 1]) {
        skin(28, 2, (u, v) => { const t = u * Math.PI * 2, r = 1 + v * 0.11; return [[s * 0.031 + Math.cos(t) * 0.02 * r, 1.651 + Math.sin(t) * 0.0145 * r, -0.091], METAL]; }, null, true);
        skin(8, 2, (u, v) => [[s * (0.051 + u * 0.028), 1.655 + v * 0.0025, -0.091 + u * u * 0.095], METAL], null, s > 0);
      }
      skin(4, 2, (u, v) => [[(u - 0.5) * 0.022, 1.655 + v * 0.0025 + Math.sin(u * Math.PI) * 0.003, -0.092], METAL], null, true);
    }
    if (L.moustache) for (const s of [-1, 1]) ball(s * 0.011, 1.6025, -0.0875, 0.0135, 0.0042, 0.006, HAIR, null, 12, 6);

    /* ---------- hair ---------- */
    const shade = (i) => mix(HAIR, mix(HAIR, [1, 0.9, 0.72], 0.3), [0, 0.6, 0.2, 1, 0.08, 0.45, 0.8][((i % 7) + 7) % 7]);
    const PART = Math.PI * 1.5 - 0.42; // the parting, a little to one side of the forehead
    /* Close over the crown: `lift` off the scalp, `low` how far down the sides and back it comes. */
    const cap = (lift0, puff, low, brow, part = true) => skin(72, 30, (u, v) => {
      const t = u * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), facing = clamp(-s);
      // the hairline: high on the forehead, lower at the temples, low at the nape
      const edge = s < 0 ? 1.655 + brow * facing ** 1.6 + 0.005 * Math.sin(t * 9) : 1.655 - (1.655 - low) * clamp(s * 1.6);
      const y = edge + (1.777 - edge) * v;
      const [w, front, back] = along(HEAD, Math.min(1.771, y));
      const lift = lift0 + puff * Math.sin(Math.PI * Math.min(1, v * 1.1)) - (part ? 0.005 * bump(t, 0, PART, 0, 0.07, 1) * v : 0);
      const grow = v >= 1 ? 0 : 1;
      return [[c * (Math.max(0, w) + lift) * grow, y, s * (Math.max(0, s < 0 ? front : back) + lift) * grow - 0.002], shade(Math.floor(u * 72 * 0.6 + Math.sin(u * 40)))];
    }, null, true);
    /* A mass of small curls about a middle point. */
    const curls = (cx, cy, cz, rx, ry, rz, n, size, keep = () => true) => {
      for (let i = 0; i < n; i++) {
        const yy = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - yy * yy), t = i * 2.39996, lumpy = 1 + 0.1 * Math.sin(i * 7.31);
        const p = [cx + rx * r * Math.cos(t) * lumpy, cy + ry * yy * lumpy, cz + rz * r * Math.sin(t) * lumpy];
        if (keep(p)) ball(p[0], p[1], p[2], size * lumpy, size * lumpy, size * lumpy, shade(i), null, 6, 5);
      }
    };
    if (L.hair === 'long') {
      cap(0.0065, 0.008, 1.575, 0.074);
      const LOCKS = 46;
      for (let i = 0; i < LOCKS; i++) {
        // from one side of the face round the back to the other
        const t = -0.2 + (Math.PI + 0.4) * ((i + 0.5) / LOCKS), c = Math.cos(t), s = Math.sin(t);
        const jitter = Math.sin(i * 12.9898) * 0.5 + Math.sin(i * 4.1414) * 0.5, behind = clamp(s);
        const tip = 1.385 - 0.075 * behind + 0.028 * jitter, from = 1.715 + 0.012 * jitter, wave = i * (L.wave ? 0.35 : 1.7);
        for (const [layer, wide, colour] of [[0, 0.011, shade(i)], [0.006, 0.0055, shade(i + 3)]]) {
          skin(4, 26, (u, v) => {
            const y = from + (tip - from) * v + layer * 2 * v;
            const [w, , back] = along(HEAD, clamp(y, 1.6, 1.74));
            const drop = clamp((1.62 - y) / 0.2); // below the jaw it lies out over the shoulders and back
            const rx = Math.max(0, w) + 0.012 + layer + drop * 0.038 * L.wide[0], rz = back + 0.012 + layer + drop * (0.012 + 0.03 * behind);
            const sway = Math.sin(v * (L.wave ? 17 : 7) + wave) * 0.006 * (L.wave || 1) * v, half = wide * (1 - v ** 3 * 0.85) * (u - 0.5) * 2;
            const x = c * rx - s * half + sway * c, z = s * rz + c * half + sway * s + (1 - behind) * drop * -0.012;
            return [[x, y, z], mix(colour, HAIR, clamp(v * 0.5 - 0.1))];
          }, null, true);
        }
      }
    } else if (L.hair === 'short') {
      cap(0.0045, 0.007 * (L.thick || 1), 1.6, 0.078);
    } else if (L.hair === 'balding') { // bare on top, grey round the sides and back
      skin(60, 8, (u, v) => {
        const t = -0.35 + u * (Math.PI + 0.7), s = Math.sin(t), c = Math.cos(t);
        const low = 1.645 - 0.045 * clamp(s), y = low + (1.705 + 0.012 * clamp(s) - low) * v;
        const [w, front, back] = along(HEAD, y), lift = 0.004 + 0.002 * Math.sin(v * Math.PI);
        return [[c * (w + lift), y, s * ((s < 0 ? front : back) + lift)], shade(Math.floor(u * 40))];
      }, null, true);
    } else if (L.hair === 'curls') {
      cap(0.008, 0.012, 1.56, 0.07, false);
      curls(0, 1.69, 0.022, 0.118, 0.108, 0.108, 330, 0.02, (p) => p[2] > -0.052 || p[1] > 1.735); // clear of the face
      curls(0, 1.6, 0.06, 0.1, 0.075, 0.07, 110, 0.021, (p) => p[2] > 0.028);
    } else if (L.hair === 'puffs') { // two round puffs tied up high
      cap(0.005, 0.004, 1.585, 0.072);
      for (const s of [-1, 1]) { curls(s * 0.07, 1.772, 0.015, 0.043, 0.04, 0.043, 70, 0.012); ball(s * 0.06, 1.745, 0.012, 0.017, 0.009, 0.017, L.top, null, 10, 6); }
    }
    headed = false;

    /* ---------- legs ---------- */
    const leg = (side, ph) => {
      const x = side * 0.082 * L.wide[2], g = gait(ph), hip = [g.hip, 0, HIP, 0];
      tube(x, 0, [[0.455, 0.044], [0.5, 0.047], [0.58, 0.054], [0.7, 0.068], [0.82, 0.079], [0.9, 0.082], [0.955, 0.066], [0.975, 0]], TROUSERS, hip, 20, 1.08);
      const kneeY = HIP - THIGH * Math.cos(g.hip), kneeZ = -THIGH * Math.sin(g.hip), sw = [g.hip - g.knee, 0, kneeY, kneeZ];
      ball(x, kneeY, kneeZ, 0.042, 0.045, 0.045, TROUSERS, null, 16, 10);
      // the shin, with the swell of the calf behind it
      tube(x, kneeZ, [[kneeY - 0.39, 0.031], [kneeY - 0.34, 0.033], [kneeY - 0.23, 0.045, 0.006], [kneeY - 0.14, 0.054, 0.01], [kneeY - 0.06, 0.049, 0.003], [kneeY + 0.02, 0.045], [kneeY + 0.045, 0]], TROUSERS, sw, 20, 1.06);
      tube(x, kneeZ, [[kneeY - 0.435, 0.026], [kneeY - 0.385, 0.026]], SKIN, sw, 12);
      // a trainer: sole, upper rounded over the toes, and the collar round the ankle
      const foot = (yLo, yHi, halfW, toe, heel, c, round) => skin(24, 6, (u, v) => {
        const t = u * Math.PI * 2, y = yLo + (yHi - yLo) * v, ease = round ? Math.sqrt(Math.max(0, 1 - v * v * 0.82)) : 1;
        const s = Math.sin(t), long = s < 0 ? toe * ease : heel * ease;
        return [[x + Math.cos(t) * halfW * ease * (s < 0 ? 1 - 0.12 * -s : 1), kneeY + y + (round && s < 0 ? -0.018 * -s * v : 0), kneeZ + s * long], c];
      }, sw, true);
      foot(-0.482, -0.462, 0.048, 0.15, 0.062, SOLE, false);
      foot(-0.462, -0.412, 0.046, 0.14, 0.056, SHOE, true);
      tube(x, kneeZ + 0.004, [[kneeY - 0.432, 0.036], [kneeY - 0.405, 0.032]], SHOE, sw, 14);
    };
    leg(-1, phase); leg(1, phase + Math.PI);

    /* ---------- arms ---------- */
    const arm = (side, ph) => {
      const x = side * 0.187 * L.wide[0], a = Math.sin(ph) * amp * 0.5, sw = [a, 0, 1.405, 0];
      // upper arm: the rounded shoulder under a short sleeve, then bare to the elbow
      tube(x, 0, [[1.12, 0.026], [1.18, 0.0285], [1.215, 0.0305], [1.29, 0.0335], [1.36, 0.036], [1.415, 0.035], [1.44, 0.024], [1.452, 0]], (y) => (y > 1.23 ? TOP : SKIN), sw, 18);
      const elbowY = 1.405 - 0.285 * Math.cos(a), elbowZ = -0.285 * Math.sin(a), bent = [a + 0.18 + Math.max(0, a) * 0.7, 0, elbowY, elbowZ];
      ball(x, elbowY, elbowZ, 0.0255, 0.028, 0.027, SKIN, null, 14, 10);
      tube(x, elbowZ, [[elbowY - 0.253, 0.017], [elbowY - 0.2, 0.019], [elbowY - 0.09, 0.0275], [elbowY - 0.035, 0.028], [elbowY + 0.012, 0.022], [elbowY + 0.026, 0]], SKIN, bent, 16);
      const wrist = elbowY - 0.25;
      ball(x, wrist - 0.04, elbowZ, 0.0125, 0.045, 0.031, SKIN, bent, 14, 10); // the palm, turned to the leg
      for (const [dz, long] of [[-0.022, 0.06], [-0.0072, 0.068], [0.0076, 0.064], [0.0215, 0.05]]) { // fingers, curling a little inward
        const base = wrist - 0.074;
        tube(x, elbowZ + dz, [[base - long * 0.55, 0.0064], [base, 0.0073], [base + 0.008, 0]], SKIN, bent, 8);
        tube(x - side * 0.005, elbowZ + dz, [[base - long, 0], [base - long + 0.006, 0.0052], [base - long * 0.5, 0.0063]], SKIN, bent, 8);
      }
      tube(x - side * 0.008, elbowZ - 0.031, [[wrist - 0.066, 0.0085], [wrist - 0.02, 0.011], [wrist - 0.012, 0]], SKIN, bent, 8);
      tube(x - side * 0.012, elbowZ - 0.04, [[wrist - 0.094, 0], [wrist - 0.086, 0.0065], [wrist - 0.06, 0.008]], SKIN, bent, 8);
    };
    arm(-1, phase + Math.PI); arm(1, phase);

    // a soft shadow under the feet
    const blob = (r) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, b = ((i + 1) / 20) * Math.PI * 2; for (const [x, z, al] of [[0, 0, 0.3], [Math.cos(a) * r, Math.sin(a) * r * 0.8, 0], [Math.cos(b) * r, Math.sin(b) * r * 0.8, 0]]) clear.push(at.x + x, 0.012, at.z + z, 0, 1, 0, 0.05, 0.05, 0.05, al); } };
    blob(0.4 * k);
    return { solid: new Float32Array(out), clear: new Float32Array(clear) };
  }

  const Walker = { build, PEOPLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = Walker; else root.Walker = Walker;
})(typeof window !== 'undefined' ? window : globalThis);
