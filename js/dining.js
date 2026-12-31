/* Round and oval dining tables with their chairs, made of parts that can be mixed: a base, a top, a chair
   and how many. An item carries them as el.dine = { base, top, finish, chair, seats }. A chair on its own has
   no base. Axes as in redrawn.js: x across, y deep, heights in metres; a chair's back is toward -y. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const M = () => (typeof module !== 'undefined' && module.exports ? require('./model.js') : root.Model);

  const BASES = [['fluted', 'Fluted drum'], ['tulip', 'Tulip pedestal'], ['cone', 'Cone'], ['egg', 'Rounded stone'],
    ['column', 'Column on a disc'], ['posts', 'Three round posts'], ['facet', 'Eight-sided'], ['scallop', 'Scalloped foot'],
    ['turned', 'Turned pedestal'], ['trestle', 'Farmhouse cross'], ['cross', 'Crossed legs'], ['star', 'Splayed spokes'], ['legs', 'Four legs']];
  const TOPS = [['oak', 'Oak'], ['walnut', 'Walnut'], ['dark', 'Dark wood'], ['glass', 'Glass'], ['marble', 'White marble'],
    ['greymarble', 'Grey marble'], ['white', 'White lacquer'], ['stone', 'Pale stone']];
  const FINISHES = [['', 'To match'], ['oak', 'Oak'], ['walnut', 'Walnut'], ['dark', 'Dark wood'], ['white', 'White'],
    ['stone', 'Pale stone'], ['black', 'Black'], ['brass', 'Brass']];
  const CHAIRS = [['curved', 'Curved back'], ['tub', 'Tub chair'], ['parsons', 'Tall upholstered'], ['cloud', 'Rounded bouclé'],
    ['cane', 'Oval cane back'], ['wood', 'Wood with rail back'], ['ladder', 'Black ladder back'], ['shell', 'Moulded shell'],
    ['woven', 'Woven rattan'], ['bucket', 'Leather bucket'], ['sled', 'Black leather, metal frame']];
  const SEATS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

  const PAINT = {
    oak: ['#c6a57c', 'grain'], walnut: ['#85593c', 'grain'], dark: ['#4d3a2e', 'grain'], white: ['#f2efe8', 'gloss'], stone: ['#d9d4c9', 'stone'],
    black: ['#2e2c2a', 'plain'], brass: ['#b3945c', 'metal'], marble: ['#ebe7df', 'veined'], greymarble: ['#b9bbbb', 'veined'], glass: ['#b9d0da', 'plain'],
  };
  const has = (list, value) => list.some(([v]) => v === value);

  /* The element's choices, with anything missing or unknown filled in. */
  function options(el) {
    const d = el.dine || {};
    const base = d.base === '' ? '' : has(BASES, d.base) ? d.base : 'fluted';
    return {
      base,
      top: has(TOPS, d.top) ? d.top : 'oak',
      finish: has(FINISHES, d.finish) ? d.finish : '',
      chair: has(CHAIRS, d.chair) ? d.chair : 'curved',
      seats: !base ? 1 : SEATS.includes(d.seats) ? d.seats : 4,
    };
  }

  /* Where the table and chairs go inside a footprint w by h. Chairs tuck a little under the top. */
  function layout(el) {
    const o = options(el), w = el.w, h = el.h;
    if (!o.base) return { o, rx: 0, ry: 0, places: [{ x: 0, y: 0, turn: 0 }], size: Math.min(w / 0.52, h / 0.55) };
    const reach = o.seats ? 0.3 : 0, rx = Math.max(0.25, w / 2 - reach), ry = Math.max(0.25, h / 2 - reach);
    // many chairs round a small table are drawn narrower so they do not run into each other
    const seats = M().roundSeats(el, el.noChairs ? 0 : o.seats);
    const room = o.seats > 1 ? ((seats.spread / 2) * (rx + ry + 0.1)) / o.seats : 1, size = el.chairW > 0 ? el.chairW / 0.52 : Math.max(0.75, Math.min(1, room / 0.54));
    // pushed in under the top unless they have been pulled out, but never into each other
    const out = el.open > 0 ? Math.min(100, el.open) / 100 : 0;
    // armless chairs slide well under; arms stop at the edge of the top
    const under = ['curved', 'tub', 'cloud', 'bucket', 'woven'].includes(o.chair) ? 0.08 * size : 0.08 - 0.27 * size;
    const reachOf = (r) => { const near = Math.max(r + under, o.seats > 1 ? (o.seats * 0.5 * size) / seats.spread : 0); return near + Math.max(0, r + 0.2 - near) * out; };
    const places = seats.angles.map((a) => ({ x: Math.sin(a) * reachOf(rx), y: -Math.cos(a) * reachOf(ry), turn: a }));
    return { o, rx, ry, places, size };
  }

  /* ---------- the plan ---------- */
  function plan(k) {
    const { o, rx, ry, places, size } = layout({ ...k.el, w: k.w, h: k.h });
    // k.chair takes the way the sitter's back faces the other way round from the 3D places
    for (const p of places) k.chair(p.x, p.y, 0.46 * size, p.turn + Math.PI);
    if (!o.base) return;
    k.oval(0, 0, rx, ry);
    if (o.top === 'glass' || o.top === 'marble' || o.top === 'greymarble') k.oval(0, 0, rx - 0.05, ry - 0.05);
  }

  /* ---------- 3D ---------- */
  function draw3d(kit) {
    const { el, world, normal, b3, rod, pad, cloth } = kit;
    const { o, rx, ry, places, size } = layout(el);

    /* A solid turned about an upright axis: levels are [height, radius as a share of 1]. `lobes` scallops the
       outline, `ribs` draws the upright lines at those steps round. */
    const turned = (cx, cy, levels, colour, { ax = 1, ay = 1, sides = 40, inked = [0], lobes = 0, deep = 0, ribs, mat, alpha = 1 } = {}) => {
      const n = lobes ? lobes * 4 : sides;
      const rings = levels.map(([z, r], level) => {
        const before = levels[Math.max(0, level - 1)], after = levels[Math.min(levels.length - 1, level + 1)];
        const slope = Math.atan2((before[1] - after[1]) * Math.min(ax, ay), Math.max(0.001, after[0] - before[0]));
        return Array.from({ length: n }, (_, i) => {
          const t = (i / n) * TAU, wave = lobes ? 1 - deep * (1 - Math.abs(Math.sin((t * lobes) / 2))) : 1;
          return {
            p: world(cx + Math.cos(t) * r * ax * wave, cy + Math.sin(t) * r * ay * wave, z),
            n: normal(Math.cos(t) * Math.cos(slope), Math.sin(t) * Math.cos(slope), Math.sin(slope)),
          };
        });
      });
      b3.loft(rings, colour, { alpha, mat, inked, ribs: ribs || (lobes ? Array.from({ length: lobes }, (_, i) => i * 4) : [0, n / 2]) });
    };

    /* What is drawn inside `part` can be given its own colour and material, under that name. */
    const part = (name, draw) => { const before = b3.role; b3.role = name; try { return draw(); } finally { b3.role = before; } };

    /* ----- the table ----- */
    if (o.base) part('Table base', () => {
      const top = el.tall > 0 ? el.tall : 0.76, glass = o.top === 'glass', thick = glass ? 0.016 : 0.038, under = top - thick;
      const [topColour, topMat] = PAINT[o.top];
      const usual = o.base === 'egg' ? 'stone' : o.base === 'tulip' ? 'white' : o.base === 'star' || o.base === 'cross' ? 'walnut' : glass || /marble/.test(o.top) ? 'walnut' : o.top;
      const [colour, mat] = PAINT[o.finish || usual] || PAINT.oak;
      const r = Math.min(rx, ry), foot = (levels, more = {}) => turned(0, 0, levels.map(([z, s]) => [z, s * r]), colour, { mat, ...more });
      const leg = (from, to, r0, r1 = r0, c = colour, m = mat) => rod(from, to, r0, r1, c, { mat: m });
      const round = (a, far, z) => [Math.cos(a) * far, Math.sin(a) * far, z];
      const thin = (z, s) => [z, s / r]; // a radius given in metres rather than as a share of the top's

      if (o.base === 'fluted') { // a drum faced with half-round reeds, on a recessed plinth, under a collar
        const at = 0.43 * r, reeds = Math.max(24, Math.round((TAU * at) / 0.034)), thick = (TAU * at) / reeds / 2;
        foot([[0, 0.41], [0.03, 0.41]], { inked: [0] });
        foot([[0.03, 0.43], [under - 0.03, 0.43]], { inked: [] });
        for (let i = 0; i < reeds; i++) leg(round((i / reeds) * TAU, at, 0.03), round((i / reeds) * TAU, at, under - 0.03), thick * 0.94);
        foot([[under - 0.03, 0.5], [under, 0.5]], { inked: [0, 1] });
      }
      else if (o.base === 'tulip') foot([[0, 0.58], [0.018, 0.56], [0.05, 0.24], thin(0.15, 0.06), thin(under * 0.55, 0.048), thin(under - 0.1, 0.07), [under, 0.24]], { inked: [0, 2] });
      else if (o.base === 'cone') foot([[0, 0.52], [0.015, 0.52], [under, 0.2]], { inked: [0, 1, 2] });
      else if (o.base === 'egg') foot([[0, 0.28], [0.08, 0.44], [0.24, 0.52], [0.4, 0.48], [0.56, 0.34], [under - 0.06, 0.2], [under, 0.17]], { inked: [0, 6] });
      else if (o.base === 'column') { foot([[0, 0.55], [0.035, 0.53]], { inked: [0, 1] }); foot([[0.035, 0.2], [under, 0.2]], { inked: [0, 1] }); }
      else if (o.base === 'posts') {
        for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2; turned(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22, [[0, r * 0.17], [under, r * 0.17]], colour, { mat, inked: [0, 1] }); }
      } else if (o.base === 'facet') foot([[0, 0.54], [0.04, 0.54], [under, 0.26]], { sides: 8, inked: [0, 1, 2], ribs: [0, 1, 2, 3, 4, 5, 6, 7] });
      else if (o.base === 'scallop') foot([[0, 0.62], [0.045, 0.56], [0.13, 0.26], [0.3, 0.15], [under - 0.14, 0.14], [under, 0.32]], { lobes: 8, deep: 0.2, inked: [0, 1, 5] });
      else if (o.base === 'turned') {
        foot([thin(0.09, 0.09), thin(0.16, 0.065), thin(0.24, 0.1), thin(0.34, 0.055), thin(under - 0.16, 0.05), thin(under - 0.08, 0.095), thin(under, 0.11)], { inked: [0, 2, 6] });
        for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + TAU / 8; leg(round(a, 0.05, 0.19), round(a, r * 0.36, 0.09), 0.035, 0.028); leg(round(a, r * 0.36, 0.09), round(a, r * 0.6, 0.022), 0.028, 0.022); }
      } else if (o.base === 'trestle') {
        leg([0, 0, 0.05], [0, 0, under], 0.085, 0.085);
        for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + TAU / 8; leg(round(a, 0, 0.045), round(a, r * 0.68, 0.035), 0.045, 0.035); leg(round(a, r * 0.52, 0.06), round(a, 0.07, 0.42), 0.032); }
        for (let i = 0; i < 2; i++) { const a = (i / 2) * Math.PI + TAU / 8; leg(round(a, r * 0.6, under - 0.025), round(a + Math.PI, r * 0.6, under - 0.025), 0.028); }
      } else if (o.base === 'cross') {
        for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2; leg(round(a, r * 0.66, 0), round(a + Math.PI, r * 0.46, under), 0.03, 0.026); }
      } else if (o.base === 'star') {
        for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + TAU / 8; leg(round(a, r * 0.68, 0), round(a, 0.03, under * 0.56), 0.018, 0.034); leg(round(a, 0.03, under * 0.56), round(a, r * 0.66, under), 0.034, 0.02); }
        leg([0, 0, under * 0.4], [0, 0, under * 0.72], 0.05);
      } else for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + TAU / 8; leg(round(a, r * 0.74, 0), round(a, r * 0.66, under), 0.022, 0.038); }

      part('Table top', () => {
      if (glass) for (const s of [-1, 1]) turned(s * r * 0.24, 0, [[under - 0.012, 0.04], [under, 0.04]], '#b3945c', { mat: 'metal', inked: [] });
      const edge = 0.012 / r;
      turned(0, 0, [[under, 1 - edge], [under + thick * 0.3, 1], [top - 0.004, 1], [top, 1 - edge * 0.4]], topColour,
        { ax: rx, ay: ry, sides: 96, mat: topMat, alpha: glass ? 0.3 : 1, inked: [1, 2], ribs: [] });
      });
    });

    /* ----- the chairs ----- */
    for (const place of places) {
      const cos = Math.cos(place.turn), sin = Math.sin(place.turn);
      const T = (x, y, z) => [place.x + (x * cos - y * sin) * size, place.y + (x * sin + y * cos) * size, z];
      const stick = (a, b, r0, r1, c, m) => part('Chair frame', () => rod(T(...a), T(...b), r0 * size, r1 * size, c, { mat: m, sides: 16 }));
      const soft = (x, y, wide, deep, z0, z1, c, more = {}) => part(z0 < 0.47 && z1 <= 0.62 ? 'Seat' : 'Backrest', () => { const at = T(x, y, 0); pad(at[0], at[1], wide * size, deep * size, z0, z1, c, { turn: place.turn, ...more }); });
      /* A back bent round the rear of the seat, from angle `from` to `to`, leaning back by `lean` at the top. */
      const bent = (radius, z0, z1, thick, c, { from = 1.04, to = 1.96, lean = 0.03, mat: m, roll = 0.025, inked = true, ry: deep = radius } = {}) => {
        const t2 = thick / 2, q = Math.min(roll, t2 * 0.95, (z1 - z0) * 0.45), n = 22;
        const section = [[-t2, z0, -1, -0.2], [t2, z0, 1, -0.2], [t2, z1 - q, 1, 0.1], [t2 - q * 0.3, z1 - q * 0.3, 0.7, 0.7], [t2 - q, z1, 0.15, 1], [-t2 + q, z1, -0.15, 1], [-t2 + q * 0.3, z1 - q * 0.3, -0.7, 0.7], [-t2, z1 - q, -1, 0.1]];
        const rings = Array.from({ length: n + 1 }, (_, i) => {
          const t = Math.PI * (from + ((to - from) * i) / n), ux = Math.cos(t), uy = Math.sin(t);
          return section.map(([out, z, no, up]) => ({
            p: world(...T(ux * (radius + out), uy * (deep + out) - (lean * (z - z0)) / (z1 - z0), z)),
            n: normal((ux * cos - uy * sin) * no, (ux * sin + uy * cos) * no, up),
          }));
        });
        part('Backrest', () => b3.loft(rings, c, { mat: m, inked: inked ? [0, n] : [], ribs: inked ? [1, 3, 6] : [] }));
      };
      const legs = (dx, dy, tall, c, { splay = 0.035, r0 = 0.013, r1 = 0.022, mat: m = 'grain' } = {}) => {
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) stick([sx * (dx + splay), sy * (dy + splay), 0], [sx * dx, sy * dy, tall], r0, r1, c, m);
      };
      const wood = '#a5815a', walnut = '#6d4a33', black = '#2e2c2a';

      if (o.chair === 'curved') {
        const c = cloth('#e6ded0');
        legs(0.18, 0.18, 0.43, wood);
        soft(0, 0.01, 0.48, 0.46, 0.42, 0.5, c, { r: 0.13, roll: 0.035 });
        for (const x of [-0.19, 0.19]) stick([x, -0.15, 0.44], [x * 1.04, -0.21, 0.66], 0.018, 0.016, wood, 'grain');
        bent(0.245, 0.62, 0.8, 0.055, c, { mat: 'weave' });
      } else if (o.chair === 'tub') {
        const c = cloth('#e9e3d5');
        legs(0.17, 0.17, 0.14, walnut, { splay: 0.01 });
        soft(0, 0, 0.5, 0.48, 0.13, 0.36, c, { r: 0.22, roll: 0.03 });
        soft(0, 0.02, 0.42, 0.42, 0.36, 0.48, c, { r: 0.19, roll: 0.06 });
        bent(0.23, 0.14, 0.76, 0.085, c, { from: 0.88, to: 2.12, roll: 0.05, mat: 'weave' });
      } else if (o.chair === 'parsons') {
        const c = cloth('#7c8266');
        legs(0.19, 0.19, 0.42, walnut, { splay: 0.02 });
        soft(0, 0.01, 0.48, 0.47, 0.4, 0.5, c, { r: 0.06, roll: 0.03 });
        soft(0, -0.2, 0.45, 0.08, 0.48, 1.0, c, { r: 0.035, roll: 0.05, lean: 0 });
      } else if (o.chair === 'cloud') {
        const c = cloth('#efe9dd');
        legs(0.18, 0.17, 0.4, wood, { splay: 0.005, r0: 0.03, r1: 0.034 });
        for (const x of [-0.18, 0.18]) stick([x, -0.17, 0.4], [x, -0.2, 0.68], 0.034, 0.03, wood, 'grain');
        soft(0, 0.01, 0.5, 0.48, 0.39, 0.5, c, { r: 0.17, roll: 0.06 });
        bent(0.23, 0.62, 0.84, 0.11, c, { from: 1.08, to: 1.92, roll: 0.055, mat: 'weave' });
      } else if (o.chair === 'cane') {
        const c = cloth('#8d99a8');
        legs(0.17, 0.17, 0.43, wood, { splay: 0.02 });
        soft(0, 0.01, 0.47, 0.46, 0.42, 0.49, c, { r: 0.18, roll: 0.035 });
        const oval = (i) => { const t = (i / 20) * TAU; return [Math.cos(t) * 0.19, -0.2 - 0.04 * (Math.sin(t) + 1) / 2, 0.76 + Math.sin(t) * 0.19]; };
        for (let i = 0; i < 20; i++) stick(oval(i), oval(i + 1), 0.022, 0.022, wood, 'grain');
        const disc = (off) => Array.from({ length: 20 }, (_, i) => { const [x, y, z] = oval(i); return { p: world(...T(x * 0.9, y + off, 0.76 + (z - 0.76) * 0.9)), n: normal(off > 0 ? -sin : sin, off > 0 ? cos : -cos, 0) }; });
        b3.loft([disc(-0.006), disc(0.006)], '#cdb184', { mat: 'weave', inked: [] });
        for (const x of [-0.1, 0.1]) stick([x, -0.18, 0.47], [x, -0.2, 0.6], 0.016, 0.014, wood, 'grain');
      } else if (o.chair === 'wood') {
        const c = cloth('#d8cebd');
        for (const x of [-0.2, 0.2]) { stick([x, 0.19, 0], [x, 0.19, 0.43], 0.018, 0.022, wood, 'grain'); stick([x, -0.21, 0], [x, -0.23, 0.83], 0.02, 0.018, wood, 'grain'); }
        soft(0, 0, 0.46, 0.45, 0.42, 0.48, c, { r: 0.05, roll: 0.022 });
        bent(0.235, 0.72, 0.84, 0.028, wood, { from: 1.17, to: 1.83, lean: 0.015, mat: 'grain', roll: 0.01, ry: 0.245 });
        stick([0, -0.23, 0.47], [0, -0.24, 0.73], 0.014, 0.014, wood, 'grain');
      } else if (o.chair === 'ladder') {
        const c = cloth('#c9ac78');
        for (const x of [-0.19, 0.19]) { stick([x, 0.19, 0], [x, 0.19, 0.45], 0.017, 0.017, black, 'plain'); stick([x, -0.19, 0], [x, -0.21, 0.97], 0.018, 0.014, black, 'plain'); }
        for (const z of [0.16]) { for (const x of [-0.19, 0.19]) stick([x, -0.19, z], [x, 0.19, z], 0.009, 0.009, black, 'plain'); stick([-0.19, 0.19, z], [0.19, 0.19, z], 0.009, 0.009, black, 'plain'); }
        soft(0, 0, 0.44, 0.43, 0.43, 0.47, c, { r: 0.04, roll: 0.015, mat: 'weave' });
        for (const z of [0.6, 0.73, 0.86]) soft(0, -0.205, 0.37, 0.022, z, z + 0.055, black, { r: 0.008, roll: 0.008, mat: 'plain' });
      } else if (o.chair === 'shell') {
        const c = cloth('#f1eee8');
        legs(0.13, 0.13, 0.43, wood, { splay: 0.085 });
        soft(0, 0.01, 0.46, 0.45, 0.42, 0.475, c, { r: 0.16, roll: 0.025, mat: 'gloss' });
        bent(0.215, 0.45, 0.83, 0.025, c, { from: 1.15, to: 1.85, lean: 0.06, mat: 'gloss', roll: 0.012 });
      } else if (o.chair === 'woven') {
        const c = cloth('#b58c5e');
        legs(0.18, 0.18, 0.43, walnut, { splay: 0.03 });
        soft(0, 0.01, 0.49, 0.46, 0.4, 0.47, c, { r: 0.14, roll: 0.025, mat: 'weave' });
        soft(0, 0.03, 0.42, 0.38, 0.47, 0.5, '#e6ded0', { r: 0.12, roll: 0.02 });
        bent(0.245, 0.45, 0.83, 0.038, c, { from: 0.98, to: 2.02, lean: 0.045, mat: 'weave' });
        for (let z = 0.53; z < 0.8; z += 0.07) bent(0.268, z, z + 0.012, 0.012, '#8f6b43', { from: 0.99, to: 2.01, lean: 0.004, inked: false });
      } else if (o.chair === 'bucket') {
        const c = cloth('#a9744b');
        legs(0.13, 0.13, 0.42, black, { splay: 0.09, r0: 0.01, r1: 0.014, mat: 'plain' });
        soft(0, 0.01, 0.46, 0.46, 0.41, 0.49, c, { r: 0.17, roll: 0.035, mat: 'leather' });
        bent(0.22, 0.46, 0.86, 0.04, c, { from: 1.06, to: 1.94, lean: 0.07, mat: 'leather', roll: 0.02 });
      } else {
        const c = cloth('#3a3735');
        for (const x of [-0.23, 0.23]) {
          stick([x, -0.24, 0.012], [x, 0.23, 0.012], 0.012, 0.012, black, 'plain');
          stick([x, 0.2, 0.012], [x, 0.17, 0.44], 0.012, 0.012, black, 'plain');
          stick([x, -0.2, 0.012], [x, -0.23, 0.78], 0.012, 0.012, black, 'plain');
          stick([x, -0.22, 0.63], [x, 0.14, 0.62], 0.014, 0.014, black, 'plain');
        }
        soft(0, 0, 0.44, 0.45, 0.43, 0.48, c, { r: 0.05, roll: 0.02, mat: 'leather' });
        soft(0, -0.225, 0.44, 0.035, 0.56, 0.82, c, { r: 0.015, roll: 0.02, mat: 'leather' });
      }
    }
  }

  const Dining = { BASES, TOPS, FINISHES, CHAIRS, SEATS, options, layout, plan, draw3d };
  if (typeof module !== 'undefined' && module.exports) module.exports = Dining;
  else root.Dining = Dining;
})(typeof self !== 'undefined' ? self : this);
