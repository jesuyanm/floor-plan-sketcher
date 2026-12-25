/* Microwaves and other small appliances, drawn once and set wherever they are wanted: on a counter, built into
   an island or cabinet, or on a shelf. x runs across the face from the viewer's left, y is up from the appliance's
   foot, z is 0 at its face and negative going back. */
(function (root) {
  'use strict';

  const Curtains = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./curtains.js') : root.Curtains;
  const TAU = Math.PI * 2;
  const FINISH = {
    steel: { body: '#c3c5c2', face: '#cbcdca', key: '#9ea09d', ink: '#3a3a38' },
    black: { body: '#2e2e30', face: '#333336', key: '#5a5a5e', ink: '#c9cbce' },
    white: { body: '#eeeeea', face: '#f4f4f0', key: '#cfd0cc', ink: '#4a4a48' },
    blacksteel: { body: '#55565a', face: '#5c5d61', key: '#85868a', ink: '#e0e2e4' },
  };
  const GLASS = '#1d2126', SHINE = '#3a4149', DISPLAY = '#8fe0c4';

  function kit() {
    const s = Curtains.sheet();
    /* A flat piece proud of the face by `z`, inked round unless told not to. */
    const flat = (x0, y0, x1, y1, z, c, ink = false) => {
      s.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c);
      if (ink) { s.line([x0, y0, z], [x1, y0, z]); s.line([x1, y0, z], [x1, y1, z]); s.line([x1, y1, z], [x0, y1, z]); s.line([x0, y1, z], [x0, y0, z]); }
    };
    const disc = (x, y, r, z0, z1, c, n = 16) => {
      const ring = (z) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r, z]);
      const a = ring(z0), b = ring(z1);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; s.quad(a[i], a[j], b[j], b[i], c); s.tri([x, y, z1], b[i], b[j], c); s.line(b[i], b[j]); }
    };
    /* The dark window of a door, with the soft slant of light across the glass. */
    const window_ = (x0, y0, x1, y1, z) => {
      flat(x0, y0, x1, y1, z, GLASS, true);
      const w = x1 - x0;
      s.quad([x0 + w * 0.44, y0, z + 0.001], [x0 + w * 0.64, y0, z + 0.001], [x0 + w * 0.82, y1, z + 0.001], [x0 + w * 0.62, y1, z + 0.001], SHINE);
    };
    const handle = (x0, y0, x1, y1, c) => {
      const up = y1 - y0 > x1 - x0;
      s.box(x0, y0, 0.028, x1, y1, 0.046, c);
      for (const t of [0.08, 0.92]) {
        const x = up ? x0 : x0 + (x1 - x0) * t, y = up ? y0 + (y1 - y0) * t : y0;
        s.box(x, y - (up ? 0.008 : 0), 0, x + (up ? x1 - x0 : 0.016), y + (up ? 0.008 : y1 - y0), 0.03, c, false);
      }
    };
    return { s, flat, disc, window_, handle };
  }

  /* A side-hung door standing open: the lit box behind it, then `draw` swung out on the hinge down its left. */
  function doorOut(k, x0, y0, x1, y1, f, share, draw) {
    k.flat(x0 + 0.012, y0 + 0.012, x1 - 0.012, y1 - 0.012, 0.0014, '#4a4d50', true);
    k.flat(x0 + 0.04, y0 + 0.035, x1 - 0.04, y0 + 0.055, 0.0022, '#cfe0e2', true); // the turntable
    k.disc(x1 - 0.045, y1 - 0.045, 0.014, 0.0016, 0.004, '#f6e7b0', 10);
    const pos = k.s.pos.length, edges = k.s.edges.length;
    k.s.box(x0, y0, 0.002, x1, y1, 0.016, f.body);
    draw(0.016);
    const turn = share * ((100 * Math.PI) / 180), c = Math.cos(turn), s = Math.sin(turn);
    for (const [list, from] of [[k.s.pos, pos], [k.s.edges, edges]]) {
      for (let i = from; i < list.length; i += 3) {
        const dx = list[i] - x0, z = list[i + 2] - 0.002;
        list[i] = x0 + dx * c - z * s; list[i + 2] = 0.002 + dx * s + z * c;
      }
    }
  }

  /* The door and control strip of a microwave between (x0, y0) and (x1, y1). */
  function microFace(k, x0, y0, x1, y1, f, { dial = false, bar = false, open = 0 } = {}) {
    const w = x1 - x0, h = y1 - y0, split = x1 - Math.min(0.15, w * 0.24);
    k.flat(open > 0 ? split : x0, y0, x1, y1, 0.001, f.face, true);
    const lip = Math.max(0.026, h * 0.11);
    const pane = (z) => k.window_(x0 + w * 0.035, y0 + lip, split - 0.022, y1 - h * 0.09, z);
    if (open > 0) doorOut(k, x0, y0, split, y1, f, open, (z) => { pane(z + 0.002); if (bar) withLift(k, 0.01).handle(split - 0.045, y0 + h * 0.12, split - 0.027, y1 - h * 0.12, f.body); });
    else pane(0.004);
    k.s.line([split, y0, 0.006], [split, y1, 0.006]);
    // the control strip, its display and its keys
    k.flat(split + 0.008, y0 + h * 0.2, x1 - 0.008, y1 - h * 0.06, 0.004, f === FINISH.steel ? '#d8dad7' : f.face, true);
    const a = split + 0.018, b = x1 - 0.018, top = y1 - h * 0.1;
    k.flat(a, top - h * 0.13, b, top, 0.006, GLASS, true);
    for (let i = 0; i < 4; i++) k.flat(a + (b - a) * (0.16 + i * 0.19), top - h * 0.09, a + (b - a) * (0.16 + i * 0.19) + (b - a) * 0.09, top - h * 0.04, 0.008, DISPLAY);
    let y = top - h * 0.19;
    if (dial) { k.disc((a + b) / 2, y - h * 0.11, Math.min((b - a) * 0.27, h * 0.1), 0.004, 0.022, f.key); y -= h * 0.25; }
    const rows = dial ? 3 : 5, pitch = Math.min(h * 0.082, (y - y0 - h * 0.24) / rows);
    for (let r = 0; r < rows; r++) for (let i = 0; i < 3; i++) {
      const x = a + ((b - a) * (i + 0.5)) / 3, yy = y - pitch * (r + 0.7);
      k.disc(x, yy, Math.min(pitch * 0.33, (b - a) * 0.12), 0.004, 0.008, f.key, 8);
    }
    k.flat(a, y0 + h * 0.05, b, y0 + h * 0.15, 0.006, f.key, true); // the door button
    k.flat(x0 + w * 0.36, y0 + lip * 0.32, x0 + w * 0.46, y0 + lip * 0.62, 0.003, f.ink); // the maker's name
    if (bar && !(open > 0)) k.handle(split - 0.045, y0 + h * 0.12, split - 0.027, y1 - h * 0.12, f.body);
  }

  const KINDS = {
    /* Standing on a counter or shelf, on its four feet. */
    counter(k, W, H, D, f, o) {
      const foot = 0.014;
      k.s.box(-W / 2, foot, -D, W / 2, H, -0.002, f.body);
      for (const x of [-W / 2 + 0.04, W / 2 - 0.07]) for (const z of [-D + 0.04, -0.06]) k.s.box(x, 0, z, x + 0.03, foot, z + 0.03, '#2a2a2a', false);
      microFace(k, -W / 2, foot, W / 2, H, f, o);
      for (let i = 0; i < 6; i++) k.s.line([W / 2 + 0.001, H * 0.3 + i * 0.02, -D * 0.75], [W / 2 + 0.001, H * 0.3 + i * 0.02, -D * 0.45]); // air slots
    },
    /* Hung over the range: a wide door with its window and bar, the controls beside it and the fan's louvres under. */
    otr(k, W, H, D, f, o) {
      k.s.box(-W / 2, 0, -D, W / 2, H, -0.004, f.body);
      const foot = Math.min(0.075, H * 0.18), split = W / 2 - Math.min(0.17, W * 0.23);
      const door = (pen, z) => { pen.window_(-W / 2 + 0.03, foot + 0.035, split - 0.07, H - 0.045, z); };
      if (o && o.open > 0) {
        k.flat(split, foot, W / 2, H, 0.001, f.face, true);
        doorOut(k, -W / 2, foot, split, H, f, o.open, (z) => { door(k, z + 0.002); withLift(k, 0.014).handle(split - 0.05, foot + 0.04, split - 0.028, H - 0.05, f.body); });
      } else {
        k.flat(-W / 2, foot, W / 2, H, 0.001, f.face, true);
        door(k, 0.004);
        k.handle(split - 0.05, foot + 0.04, split - 0.028, H - 0.05, f.body);
      }
      k.s.line([split, foot, 0.006], [split, H, 0.006]);
      k.flat(split + 0.012, foot + 0.015, W / 2 - 0.012, H - 0.018, 0.004, GLASS, true);
      const a = split + 0.028, b = W / 2 - 0.028;
      for (let i = 0; i < 4; i++) k.flat(a + (b - a) * (0.14 + i * 0.2), H - 0.066, a + (b - a) * (0.14 + i * 0.2) + (b - a) * 0.1, H - 0.042, 0.007, DISPLAY);
      for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) k.disc(a + ((b - a) * (i + 0.5)) / 3, H - 0.11 - r * ((H - foot - 0.15) / 5), 0.008, 0.004, 0.007, '#8d9096', 8);
      k.flat(-W / 2, 0, W / 2, foot - 0.006, 0.004, f.body, true);
      for (let i = 0; i < 3; i++) k.flat(-W * 0.4, 0.014 + i * 0.016, W * 0.4, 0.021 + i * 0.016, 0.006, '#3a3b3d');
    },
    /* Set into a cabinet with a trim frame, vent slots above. */
    builtin(k, W, H, D, f, o) {
      k.s.box(-W / 2, 0, -0.02, W / 2, H, 0.008, f.face);
      const side = 0.035, foot = 0.04, vent = Math.min(0.085, H * 0.18);
      for (let i = 0; i < 3; i++) k.flat(-W / 2 + side, H - 0.025 - i * 0.02, W / 2 - side, H - 0.016 - i * 0.02, 0.01, '#333333');
      microFace(withLift(k, 0.008), -W / 2 + side, foot, W / 2 - side, H - vent, f, o);
    },
    /* A drawer under the counter: its controls lean back along the top. */
    drawer(k, W, H, D, f) {
      k.s.box(-W / 2, 0, -0.02, W / 2, H, 0.012, f.face);
      k.s.quad([-W / 2 + 0.01, H - 0.085, 0.02], [W / 2 - 0.01, H - 0.085, 0.02], [W / 2 - 0.01, H - 0.008, 0.013], [-W / 2 + 0.01, H - 0.008, 0.013], GLASS);
      for (let i = 0; i < 4; i++) k.flat(-0.05 + i * 0.027, H - 0.056, -0.035 + i * 0.027, H - 0.038, 0.022, DISPLAY);
      k.window_(-W * 0.3, H * 0.2, W * 0.3, H - 0.19, 0.014);
      k.handle(-W * 0.4, H - 0.14, W * 0.4, H - 0.12, f.body);
    },
    /* An under-counter oven. */
    oven(k, W, H, D, f) {
      k.s.box(-W / 2, 0, -0.02, W / 2, H, 0.012, f.face);
      k.flat(-W / 2 + 0.015, H - 0.11, W / 2 - 0.015, H - 0.015, 0.014, GLASS, true);
      for (let i = 0; i < 4; i++) k.flat(-0.045 + i * 0.025, H - 0.072, -0.03 + i * 0.025, H - 0.05, 0.016, DISPLAY);
      for (const x of [-W * 0.32, W * 0.32]) k.disc(x, H - 0.062, 0.022, 0.012, 0.034, f.key);
      k.window_(-W * 0.37, H * 0.14, W * 0.37, H - 0.23, 0.014);
      k.handle(-W * 0.43, H - 0.175, W * 0.43, H - 0.152, f.body);
    },
    wine(k, W, H, D, f) { cooler(k, W, H, f, false); },
    beverage(k, W, H, D, f) { cooler(k, W, H, f, true); },
    /* A coffee machine built into a cabinet. */
    coffee(k, W, H, D, f) {
      k.s.box(-W / 2, 0, -0.02, W / 2, H, 0.012, f.face);
      k.flat(-W / 2 + 0.02, H - 0.1, W / 2 - 0.02, H - 0.02, 0.014, GLASS, true);
      for (let i = 0; i < 3; i++) k.flat(-0.04 + i * 0.03, H - 0.072, -0.022 + i * 0.03, H - 0.052, 0.016, DISPLAY);
      k.flat(-W * 0.22, 0.04, W * 0.22, H - 0.13, 0.014, '#26272a', true);
      k.s.box(-0.07, H - 0.2, 0.01, 0.07, H - 0.13, 0.05, f.body);
      for (const x of [-0.035, 0.035]) k.s.rod([x, H - 0.2, 0.035], [x, H - 0.235, 0.035], 0.009, '#77797c');
      k.s.box(-W * 0.2, 0.04, 0.012, W * 0.2, 0.055, 0.055, f.body);
      k.s.box(-0.03, 0.055, 0.015, 0.03, 0.12, 0.05, '#f4f1ea');
    },
  };
  /* The same pen, drawing a little further forward. */
  function withLift(k, dz) {
    const move = (p) => [p[0], p[1], p[2] + dz];
    const s = { ...k.s, quad: (a, b, c, d, col) => k.s.quad(move(a), move(b), move(c), move(d), col), line: (a, b) => k.s.line(move(a), move(b)), tri: (a, b, c, col) => k.s.tri(move(a), move(b), move(c), col) };
    return {
      s,
      flat: (x0, y0, x1, y1, z, c, ink) => k.flat(x0, y0, x1, y1, z + dz, c, ink),
      disc: (x, y, r, z0, z1, c, n) => k.disc(x, y, r, z0 + dz, z1 + dz, c, n),
      window_: (x0, y0, x1, y1, z) => k.window_(x0, y0, x1, y1, z + dz),
      handle: (x0, y0, x1, y1, c) => k.handle(x0, y0, x1, y1, c),
    };
  }
  /* A glass-doored cooler: shelves of bottles lying down, or rows of cans. */
  function cooler(k, W, H, f, cans) {
    k.s.box(-W / 2, 0, -0.02, W / 2, H, 0.01, f.face);
    for (let i = 0; i < 4; i++) k.flat(-W * 0.3, 0.022 + i * 0.012, W * 0.3, 0.028 + i * 0.012, 0.012, '#333333');
    const x0 = -W / 2 + 0.05, x1 = W / 2 - 0.05, y0 = 0.1, y1 = H - 0.05;
    k.flat(x0, y0, x1, y1, 0.012, '#1b2026', true);
    const shelves = Math.max(3, Math.round((y1 - y0) / (cans ? 0.17 : 0.13))), each = (y1 - y0) / shelves;
    for (let r = 0; r < shelves; r++) {
      const y = y0 + each * r;
      k.flat(x0, y + 0.006, x1, y + 0.022, 0.016, cans ? '#aeb2b4' : '#b08a5a');
      const n = Math.max(3, Math.floor((x1 - x0) / (cans ? 0.072 : 0.095))), step = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + step * (i + 0.5);
        if (cans) { const c = ['#c4483f', '#3f6fa8', '#d9d9d4', '#5c8a4f', '#d9a53c'][(r * 2 + i) % 5], tall = Math.min(0.12, each - 0.045); k.flat(x - 0.028, y + 0.022, x + 0.028, y + 0.022 + tall, 0.015, c, true); k.flat(x - 0.022, y + 0.022 + tall, x + 0.022, y + 0.03 + tall, 0.015, '#c9cbce'); }
        else { k.disc(x, y + 0.062, Math.min(0.038, step * 0.42), 0.012, 0.02, ['#2f4a37', '#4a2430', '#2a2a22'][(r + i) % 3], 12); k.disc(x, y + 0.062, 0.012, 0.02, 0.024, '#b8964f', 8); }
      }
    }
    k.handle(W / 2 - 0.035, H * 0.45, W / 2 - 0.018, H - 0.09, f.body);
  }

  const has = (kind) => Object.prototype.hasOwnProperty.call(KINDS, kind);
  const made = new Map();
  function make(kind, W, H, D, finish = 'steel', options = {}) {
    const key = `${kind}|${W.toFixed(3)}|${H.toFixed(3)}|${D.toFixed(3)}|${finish}|${JSON.stringify(options)}`;
    if (made.has(key)) return made.get(key);
    const k = kit();
    KINDS[kind](k, W, H, D, FINISH[finish] || FINISH.steel, options);
    const model = { id: `appliance-${made.size}`, name: 'appliance', dims: { w: W, h: H, d: D }, pos: Float32Array.from(k.s.pos), col: Uint8Array.from(k.s.col), edges: Float32Array.from(k.s.edges) };
    if (made.size > 80) made.delete(made.keys().next().value);
    made.set(key, model);
    return model;
  }

  /* Stand a model with its face on the line y = `yf`, looking toward +y (`dir` 1) or -y (-1), its foot at z0.
     `world(x, y, z)` is the piece's own axes turned into the scene. */
  const stand = (b3, model, world, cx, yf, dir, z0) => b3.mesh(model, (x, y, z) => world(cx + dir * x, yf + dir * z, z0 + y));

  /* How much height each appliance takes at the top of a cupboard; 0 takes all of it. */
  const BAYS = { micro: 0.43, microshelf: 0.44, microdrawer: 0.38, oven: 0.6, winecooler: 0, beverage: 0, coffee: 0.45 };
  /* Fit one into the top of a cupboard `wide` across, between z0 and z1; gives the height it starts at.
     A microwave on a shelf needs the cupboard left open behind it: that is the caller's job. */
  function fit(b3, world, { kind, cx, wide, yf, dir, z0, z1, finish }) {
    const tall = BAYS[kind] ? Math.min(BAYS[kind], z1 - z0) : z1 - z0, low = z1 - tall, W = wide - 0.012;
    if (kind === 'microshelf') stand(b3, make('counter', Math.min(0.56, wide - 0.08), tall - 0.1, 0.4, finish), world, cx, yf - dir * 0.02, dir, low + 0.012);
    else {
      const name = { micro: 'builtin', microdrawer: 'drawer', winecooler: 'wine' }[kind] || kind;
      stand(b3, make(name, name === 'wine' || name === 'beverage' ? Math.min(W, 0.6) : W, tall - 0.006, 0.45, finish), world, cx, yf, dir, low);
    }
    return low;
  }

  const Appliances = { has, make, stand, fit, BAYS, KINDS, FINISH };
  if (typeof module !== 'undefined' && module.exports) module.exports = Appliances;
  else root.Appliances = Appliances;
})(this);
