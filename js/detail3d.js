/* The shapes of everyday things for the 3D view: cabinets with doors and drawers, appliances, lights,
   garden and play items, vehicles and the rest. Each is built from boxes and discs in the item's own
   axes: x across its width, y across its depth, the front at +y, heights in metres.
   `detail(k)` returns true when it drew the item, false when the caller should draw a plain block. */
(function (root) {
  'use strict';

  const Appliances = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./appliances.js') : root.Appliances;

  /* A shaker front: a flat panel inside a raised frame, with a brass knob or cup pull.
     `place(u, wide, out, thick, y0, y1, colour, opts)` sets a slab on the cabinet face, `out` metres proud of the carcass.
     The pieces of a frame are not ruled one by one, which drew every joint twice over: each front gets one line round
     it and one round its panel. */
  /* The fronts chosen for the piece being drawn: '' for shaker, or flat, fluted, flutedmarble, frosted, mirror. */
  let fronts = '';
  const MARBLE = '#ebe7df';
  const setFronts = (value) => { fronts = value || ''; };
  /* ---------- handles: their colour, style, size, place and texture, as chosen for the piece ---------- */
  const HW_COLOURS = { black: '#2b2a29', chrome: '#d9dde0', nickel: '#b9b5ac', bronze: '#5d4a38', gold: '#cfa85a', copper: '#b9744f', white: '#f3f1ec', oak: '#8d6b45' };
  const SIZES = { small: 0.6, large: 1.6, full: 4.5 };
  let chosen = {}, floor = 0;
  /* `base` is how high off the floor the piece stands, so a door hung on the wall takes its handle at the bottom. */
  let seen = { handles: false, shelves: null };
  const setHardware = (el, base) => { chosen = el || {}; floor = base > 0 ? base : 0; seen = { handles: false, shelves: null }; };
  const used = () => seen;
  /* Where the shelves go between z0 and z1: evenly, or in the proportions typed for this piece, bottom space first.
     A piece may also be given more or fewer spaces than it is drawn with, unless its count is chosen elsewhere. */
  function spread(el, z0, z1, rows, fixed) {
    const n = !fixed && el.shelfCount >= 1 && el.shelfCount <= 10 ? Math.round(el.shelfCount) : rows;
    const gaps = Array.isArray(el.gaps) && el.gaps.length === n && el.gaps.every((g) => g > 0) ? el.gaps : Array(n).fill(1);
    const sum = gaps.reduce((a, b) => a + b, 0), total = z1 - z0, at = [z0];
    if (!seen.shelves || total > seen.shelves.total) seen.shelves = { n, total, fixed: !!fixed };
    for (const g of gaps) at.push(at[at.length - 1] + (g / sum) * total);
    return at;
  }
  const hwColour = (usual) => HW_COLOURS[chosen.pulls] || (/^#[0-9a-f]{6}$/i.test(chosen.pulls) ? chosen.pulls : usual);
  const dim = (c, k) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;

  /* The handle of one front: `pull` is 'drawer', or 'left' or 'right' for the edge of a door it sits by. */
  function pullOn(place, u, wide, y0, y1, rail, brass, pull) {
    const style = chosen.pullStyle || 'bar', at = chosen.pullAt || '', drawer = pull === 'drawer';
    if (pull === 'none') return;
    seen.handles = true;
    if (style === 'none') return;
    const c = hwColour(brass), k = SIZES[chosen.pullSize] || 1, bare = { bare: true };
    const hungDoor = floor + y0 > 1.15, tallDoor = !drawer && floor + y0 < 0.7 && floor + y1 > 1.3;
    const inset = Math.max(0.02, rail / 2);
    if (style === 'latch') { // a long rod the height of the door, held in keepers, with a knob to turn it
      const cx = drawer ? u + wide / 2 : pull === 'left' ? u + inset + 0.002 : u + wide - inset - 0.002, tall = !drawer && y1 - y0 > 0.6;
      const at = tall ? Math.max(y0 + 0.1, Math.min(y1 - 0.1, 1.02 - floor)) : (y0 + y1) / 2;
      if (tall) {
        place(cx - 0.004, 0.008, 0.032, 0.01, y0 + 0.05, y1 - 0.05, c);
        for (const z of [y0 + 0.05, y0 + (y1 - y0) * 0.25, y0 + (y1 - y0) * 0.75, y1 - 0.075]) place(cx - 0.012, 0.024, 0.024, 0.022, z, z + 0.025, c);
        place(cx - 0.015, 0.03, 0.024, 0.012, at - 0.07, at + 0.07, c);
      } else place(cx - 0.025, 0.05, 0.024, 0.012, at - 0.012, at + 0.012, c);
      place(cx - 0.006, 0.012, 0.036, 0.024, at - 0.006, at + 0.006, c);
      place(cx - 0.018, 0.036, 0.058, 0.018, at - 0.012, at + 0.012, c);
      place(cx - 0.012, 0.024, 0.058, 0.018, at - 0.018, at + 0.018, c, bare);
      return;
    }
    if (style === 'edge') { // a slim lip to hook the fingers under, along the edge it opens by
      if (drawer) { const long = Math.min(wide - 0.02, wide * 0.55 * Math.min(k, 1.8)); place(u + (wide - long) / 2, long, 0.0245, 0.022, y1 - 0.014, y1 - 0.001, c); return; }
      const long = Math.min(y1 - y0 - 0.04, 0.3 * k), x = pull === 'left' ? u + 0.001 : u + wide - 0.014;
      const lo = hungDoor ? y0 + 0.02 : tallDoor ? Math.max(y0 + 0.02, 1.0 - floor - long / 2) : y1 - 0.02 - long;
      place(x, 0.013, 0.0245, 0.022, lo, lo + long, c);
      return;
    }
    const across = drawer || at === 'across'; // lying flat, as on a drawer
    const small = style === 'knob' || style === 'tbar' || style === 'cup';
    const room = across ? wide - 2 * inset : y1 - y0 - 2 * inset;
    const long = style === 'knob' ? 0.036 * Math.sqrt(k) : style === 'tbar' ? Math.min(room, 0.055 * k) : style === 'cup' ? Math.min(room, 0.095 * Math.sqrt(k))
      : Math.max(0.05, Math.min(room * 0.92, (drawer ? Math.min(0.18, wide * 0.45) : Math.min(0.16, (y1 - y0) * 0.3)) * k));
    const centres = [];
    if (drawer) {
      const cy = at === 'top' ? y1 - inset - 0.004 : (y0 + y1) / 2;
      if (at === 'double' && wide >= 0.5) centres.push([u + wide * 0.22, cy], [u + wide * 0.78, cy]);
      else centres.push([u + wide / 2, cy]);
    } else if (across) {
      const cy = at === 'across' ? (hungDoor ? y0 + inset + 0.004 : y1 - inset - 0.004) : (y0 + y1) / 2;
      centres.push([pull === 'left' ? u + inset + long / 2 : u + wide - inset - long / 2, cy]);
    } else {
      const cx = pull === 'left' ? u + inset + 0.002 : u + wide - inset - 0.002, gap = inset + 0.012 + long / 2;
      const cy = at === 'middle' ? (y0 + y1) / 2 : hungDoor ? y0 + gap : tallDoor ? Math.max(y0 + gap, Math.min(y1 - gap, 1.02 - floor)) : y1 - gap;
      centres.push([cx, cy]);
    }
    const flat = across || style === 'cup'; // which way the length runs
    for (const [cx, cy] of centres) {
      /* a block `l` along the handle and `t` across it, `da` and `dt` from its middle */
      const bit = (l, t, out, thick, col, da = 0, dt = 0, o) => {
        const w = flat ? l : t, h = flat ? t : l, x = cx + (flat ? da : dt), y = cy + (flat ? dt : da);
        place(x - w / 2, w, out, thick, y - h / 2, y + h / 2, col, o);
      };
      const texture = chosen.pullTexture || '';
      if (style === 'knob') { // a stem and a head with its corners taken off
        const r = long / 2;
        bit(0.011, 0.011, 0.024, 0.016, c);
        bit(r * 0.9, r * 2, 0.04, 0.018, c);
        for (const s of [-1, 1]) bit(r * 0.55, r * 1.35, 0.04, 0.018, c, s * r * 0.725, 0, bare);
        if (texture) bit(r * 0.7, r * 0.7, 0.058, 0.003, dim(c, 0.72), 0, 0, bare);
      } else if (style === 'cup') { // a half shell: a hood over a shadowed mouth
        bit(long, 0.016, 0.024, 0.028, c, 0, 0.012);
        bit(long * 0.9, 0.008, 0.024, 0.024, c, 0, 0.0, bare);
        for (const s of [-1, 1]) bit(0.008, 0.018, 0.024, 0.022, c, s * (long / 2 - 0.004), -0.005, bare);
        bit(long - 0.02, 0.014, 0.0245, 0.003, '#3b342c', 0, -0.007, bare);
      } else {
        const tbar = style === 'tbar';
        bit(long, tbar ? 0.013 : 0.015, 0.042, 0.016, c);
        if (tbar) bit(0.013, 0.013, 0.024, 0.018, c);
        else for (const s of [-1, 1]) bit(0.012, 0.012, 0.024, 0.018, c, s * (long / 2 - 0.018));
        if (texture === 'knurled') for (let d = -long / 2 + 0.012; d < long / 2 - 0.008; d += 0.009) bit(0.0028, 0.0165, 0.0572, 0.0016, dim(c, 0.55), d, 0, bare);
        if (texture === 'ribbed') for (const s of [-0.004, 0.004]) bit(long * 0.94, 0.0024, 0.058, 0.0012, dim(c, 0.55), 0, s, bare);
        if (texture === 'leather') bit(long * 0.56, 0.0195, 0.0405, 0.019, '#8c5a36', 0, 0, bare);
      }
    }
  }

  /* How far the piece being drawn stands open, 0 to 1, and the mesh to move its fronts in. */
  let opener = null;
  const setOpening = (b3, share) => { opener = b3 && b3.mark && share > 0.001 ? { b3, share: Math.min(1, share), hollow: [] } : null; };

  /* `draw` a front, then swing it on a hinge at `hinge` along the face (its other edge at `free`), or pull it
     straight out by `slide`. `place` is the same as for a shaker front, and `out` is where the hinge pin sits. */
  function swung(place, hinge, free, out, y0, y1, draw, slide = 0, drop = false) {
    if (!opener) return draw();
    const { b3, share } = opener;
    const spot = (u, o) => {
      b3.probe = [];
      place(u - 0.002, 0.004, o - 0.002, 0.004, y0, y1, '#000000'); // a speck: its middle is the spot
      const poly = b3.probe[0], up = b3.probeY;
      b3.probe = null;
      return poly && [poly.reduce((t, p) => t + p.x, 0) / poly.length, poly.reduce((t, p) => t + p.y, 0) / poly.length, up];
    };
    const h = spot(hinge, out), f = spot(free, out), front = spot(hinge, out + 1);
    if (!h || !f || !front) return draw();
    const unit = (p) => { const l = Math.hypot(p[0] - h[0], p[1] - h[1]) || 1; return [(p[0] - h[0]) / l, (p[1] - h[1]) / l]; };
    const mark = b3.mark();
    draw();
    b3.move(mark, { h, a: unit(f), n: unit(front), angle: slide ? 0 : share * (((drop ? 90 : 100) * Math.PI) / 180), slide: slide * share, drop });
  }

  const opening = () => (opener ? opener.share : 0);
  /* A case that has its own inside drawn: the fronts over it leave out their painted shadow. */
  const cased = (x0, x1, z0, z1) => { if (opener) opener.hollow.push({ x0, x1, z0, z1 }); };

  /* ---------- inside a cupboard ----------
     A cabinet's body is drawn as one solid block until a door or drawer is opened; then it is the case it really
     is: sides, back, bottom and top, shelves that can be moved, added or taken out, and what is kept there. */
  const LINER = '#e3d3b8';
  const DRAWERS = ['drawerbase', 'dresser', 'hobbase', 'nightstand', 'drawervanity', 'filing'];
  const SINKS = ['sinkbase', 'ksink', 'doublesink', 'laundrysink', 'drainsink'];
  /* What a cupboard is for: how far apart its shelves are and what is on them. */
  function cupboard(el, low, high) {
    const style = el.style || '', unit = el.unit || {};
    if (SINKS.includes(style)) return { load: 'sink' };
    if (DRAWERS.includes(style) || unit.type === 'drawers') return { load: null };
    if (/vanity|basin|medcab/.test(style)) return { load: 'bath', gap: 0.3 };
    if (/sideboard|^cabinet$|console|media|bookshelf/.test(style)) return { load: 'media', gap: 0.32 };
    if (/pantry|larder|ovenwall/.test(style) || unit.kind === 'tall' || high - low > 1.3) return { load: 'food', gap: 0.34 };
    if (style === 'wallcab' || unit.kind === 'wall' || floor + low > 1.1) return { load: 'dishes', gap: 0.3 };
    if (/island|basecab|kbase|kunit|counter|cornercab|^l$/.test(style) || el.type === 'counter') return { load: 'pots', gap: 0.34 };
    return { load: 'linen', gap: 0.34 };
  }

  /* One shelf's worth, standing on z with `room` above it, between x0 and x1 and from the back y0 to y1. */
  function stock(box, round, load, x0, x1, y0, y1, z, room, seed) {
    const cy = (y0 + y1) / 2, deep = y1 - y0, wide = x1 - x0;
    if (wide < 0.12 || deep < 0.14 || room < 0.07) return;
    const n = Math.max(1, Math.floor(wide / 0.24)), each = wide / n, r = Math.min(0.11, each * 0.42, deep * 0.36);
    const tall = (v) => Math.min(v, room - 0.015);
    for (let i = 0; i < n; i++) {
      const cx = x0 + each * (i + 0.5), pick = (seed + i) % 3;
      if (load === 'dishes') {
        if (pick === 0) for (let k = 0; k < 7 && k * 0.016 < room - 0.03; k++) round(cx, cy, r, r, z + k * 0.016, z + k * 0.016 + 0.011, k % 2 ? '#f4f2ec' : '#e6e2da');
        else if (pick === 1) for (const [dx, dy] of [[-0.045, -0.04], [0.045, -0.04], [-0.045, 0.045], [0.045, 0.045]]) { round(cx + dx, cy + dy, 0.034, 0.034, z, z + tall(0.12), '#cfe0e4', { alpha: 0.45 }); round(cx + dx, cy + dy, 0.035, 0.035, z, z + 0.008, '#b8ccd2'); }
        else for (let k = 0; k < 4 && k * 0.028 < room - 0.06; k++) { round(cx, cy, r * 0.55, r * 0.55, z + k * 0.028, z + k * 0.028 + 0.012, '#d8cdb6'); round(cx, cy, r * 0.8, r * 0.8, z + k * 0.028 + 0.012, z + k * 0.028 + 0.045, '#ece6d8'); }
      } else if (load === 'pots') {
        const c = ['#8f969c', '#3c3b39', '#b0573c'][pick], h = tall(pick === 1 ? 0.07 : 0.15);
        round(cx, cy, r, r, z, z + h, c);
        round(cx, cy, r + 0.006, r + 0.006, z + h, z + h + 0.012, pick === 2 ? '#c46a4c' : '#c4c9cd');
        round(cx, cy, 0.018, 0.018, z + h + 0.012, z + Math.min(room - 0.004, h + 0.035), '#2b2a28');
        for (const s of [-1, 1]) box(cx + s * r - 0.022, cy - 0.012, cx + s * r + 0.022, cy + 0.012, z + h - 0.035, z + h - 0.018, '#2b2a28');
      } else if (load === 'food') {
        if (pick === 1) for (const [dx, w, c] of [[-0.06, 0.055, '#c9953f'], [0.005, 0.06, '#9a4f3a'], [0.07, 0.05, '#6d8468']]) {
          const h = tall(0.26);
          box(cx + dx - w / 2, cy - 0.06, cx + dx + w / 2, cy + 0.05, z, z + h, c);
          box(cx + dx - w / 2 + 0.008, cy + 0.05, cx + dx + w / 2 - 0.008, cy + 0.052, z + h * 0.3, z + h * 0.7, '#f4efe2');
        } else for (const dx of [-0.05, 0.05]) {
          const h = tall(pick ? 0.14 : 0.2), jr = Math.min(0.045, each * 0.2);
          round(cx + dx, cy, jr, jr, z, z + h * 0.7, ['#d9b26a', '#a9684a', '#e8dcc0', '#8a9a6a'][(seed + i + (dx > 0 ? 1 : 0)) % 4]);
          round(cx + dx, cy, jr, jr, z + h * 0.7, z + h * 0.86, '#dce8ea', { alpha: 0.5 });
          round(cx + dx, cy, jr * 0.9, jr * 0.9, z + h * 0.86, z + h, '#b98f5c');
        }
      } else if (load === 'media') {
        if (pick === 2) { box(cx - each * 0.38, cy - deep * 0.3, cx + each * 0.38, cy + deep * 0.3, z, z + tall(0.18), '#b98f5c'); box(cx - 0.045, cy + deep * 0.3, cx + 0.045, cy + deep * 0.3 + 0.003, z + tall(0.18) - 0.05, z + tall(0.18) - 0.028, '#5a4530'); }
        else for (let x = cx - each * 0.4, k = 0; x < cx + each * 0.36; x += 0.033, k++) {
          const h = tall(0.2 + ((seed + i + k * 7) % 5) * 0.014);
          box(x, cy - 0.08, x + 0.028, cy + 0.07, z, z + h, ['#7d5a44', '#d8cdb6', '#45606b', '#a5533a', '#2f3b34', '#c9a85c'][(seed + k + i * 2) % 6]);
          box(x + 0.004, cy + 0.07, x + 0.024, cy + 0.072, z + h - 0.045, z + h - 0.03, '#efe6cc');
        }
      } else if (load === 'bath' || load === 'linen') {
        if (pick === 2 && load === 'bath') for (const [dx, c, h] of [[-0.065, '#e8e2d4', 0.19], [0, '#8fb3c2', 0.16], [0.065, '#c9a07a', 0.13]]) {
          round(cx + dx, cy, 0.028, 0.028, z, z + tall(h), c);
          round(cx + dx, cy, 0.012, 0.012, z + tall(h), z + Math.min(room - 0.004, tall(h) + 0.025), '#f6f4ee');
        } else for (let k = 0; k < 4 && (k + 1) * 0.045 < room; k++) {
          const c = ['#f1efe8', '#b9c4bd', '#d9cbb4'][(seed + i) % 3], in_ = (k % 2) * 0.006, hx = Math.min(0.14, each * 0.42);
          box(cx - hx + in_, cy - deep * 0.32, cx + hx - in_, cy + deep * 0.32, z + k * 0.045, z + k * 0.045 + 0.04, c);
          box(cx - hx + in_ + 0.01, cy + deep * 0.32, cx + hx - in_ - 0.01, cy + deep * 0.32 + 0.008, z + k * 0.045 + 0.008, z + k * 0.045 + 0.032, c);
        }
      }
    }
  }

  /* Under a sink: the waste pipe and trap, the two supply lines, a bin and the cleaning bottles. */
  function underSink(box, round, x0, x1, y0, y1, z0, z1) {
    const cx = (x0 + x1) / 2, deep = y1 - y0, back = y0 + 0.05, mid = y0 + deep * 0.45, pipe = '#e9e9e6';
    round(cx, mid, 0.024, 0.024, z0 + (z1 - z0) * 0.5, z1, pipe);
    box(cx - 0.024, mid - 0.024, cx + 0.11, mid + 0.024, z0 + (z1 - z0) * 0.5 - 0.048, z0 + (z1 - z0) * 0.5, pipe);
    round(cx + 0.086, mid, 0.022, 0.022, z0 + (z1 - z0) * 0.5, z0 + (z1 - z0) * 0.62, pipe);
    box(cx + 0.064, y0 + 0.012, cx + 0.108, mid, z0 + (z1 - z0) * 0.62 - 0.022, z0 + (z1 - z0) * 0.62 + 0.022, pipe);
    for (const [dx, c] of [[-0.09, '#b0573c'], [-0.14, '#4d7fa8']]) { round(cx + dx, back, 0.008, 0.008, z0 + 0.1, z1, '#b9bec2'); round(cx + dx, back, 0.018, 0.018, z0 + 0.09, z0 + 0.12, c); }
    const room = x1 - x0;
    if (room > 0.5) {
      box(x0 + 0.03, y0 + deep * 0.2, x0 + 0.24, y1 - 0.06, z0, z0 + Math.min(0.34, (z1 - z0) * 0.7), '#5d6b62');
      box(x0 + 0.025, y0 + deep * 0.19, x0 + 0.245, y1 - 0.055, z0 + Math.min(0.34, (z1 - z0) * 0.7), z0 + Math.min(0.36, (z1 - z0) * 0.7 + 0.02), '#4a564e');
    }
    for (let x = x1 - 0.07, i = 0; i < 3 && x > cx + 0.14; x -= 0.085, i++) {
      const c = ['#6f9ac0', '#e8e2d4', '#a7b3a2'][i];
      round(x, y0 + deep * 0.6, 0.035, 0.035, z0, z0 + 0.19, c);
      round(x, y0 + deep * 0.6, 0.014, 0.014, z0 + 0.19, z0 + 0.23, '#f6f4ee');
      box(x - 0.008, y0 + deep * 0.6 - 0.008, x + 0.008, y0 + deep * 0.6 + 0.04, z0 + 0.23, z0 + 0.245, '#f6f4ee');
    }
  }

  /* A cabinet body, x0..x1 across, from its back at y0 to its face at y1. `box` takes those corners and two
     heights. Returns true when it has been drawn open, so the solid block is not wanted. */
  function hollow(box, round, x0, y0, x1, y1, z0, z1, c) {
    if (x1 - x0 < 0.2 || y1 - y0 < 0.22 || z1 - z0 < 0.2) return false;
    const el = chosen, t = 0.018, what = cupboard(el, z0, z1);
    const levels = what.load && what.load !== 'sink' ? spread(el, z0 + t, z1 - t, Math.max(1, Math.round((z1 - z0) / what.gap))) : [z0 + t, z1 - t];
    if (!opener) return false;
    box(x0, y0, x0 + t, y1, z0, z1, c);
    box(x1 - t, y0, x1, y1, z0, z1, c);
    box(x0 + t, y0, x1 - t, y0 + 0.012, z0, z1, LINER);
    box(x0 + t, y0 + 0.012, x1 - t, y1, z0, z0 + t, LINER);
    box(x0 + t, y0 + 0.012, x1 - t, what.load === 'sink' ? y0 + 0.09 : y1, z1 - t, z1, c); // under a sink, only a rail at the back
    opener.hollow.push({ x0, x1, z0, z1 });
    for (let i = 1; i + 1 < levels.length; i++) box(x0 + t, y0 + 0.012, x1 - t, y1 - 0.025, levels[i] - t / 2, levels[i] + t / 2, LINER);
    if (el.bare === true) return true;
    if (what.load === 'sink') underSink(box, round, x0 + t, x1 - t, y0 + 0.012, y1, z0 + t, z1 - 0.012);
    else if (what.load) for (let i = 0; i + 1 < levels.length; i++) {
      const z = levels[i] + (i ? t / 2 : 0);
      stock(box, round, what.load, x0 + t + 0.015, x1 - t - 0.015, y0 + 0.025, y1 - 0.05, z, levels[i + 1] - z - t, i);
    }
    return true;
  }

  function shaker(place, u, wide, y0, y1, colour, brass, pull, hand) {
    /* Inset doors sit inside a frame on the face of the cabinet, level with it, with a fine gap all round; usual
       (overlay) doors cover the cabinet's edges. */
    if (chosen.doorFit === 'inset' && wide > 0.1 && y1 - y0 > 0.08) {
      const s = 0.016, gap = 0.003, bare = { bare: true };
      place(u, wide, 0, 0.024, y0, y0 + s, colour, bare);
      place(u, wide, 0, 0.024, y1 - s, y1, colour, bare);
      place(u, s, 0, 0.024, y0 + s, y1 - s, colour, bare);
      place(u + wide - s, s, 0, 0.024, y0 + s, y1 - s, colour, bare);
      u += s + gap; wide -= 2 * (s + gap); y0 += s + gap; y1 -= s + gap;
    }
    const side = hand || pull, leaf = () => front(place, u, wide, y0, y1, colour, brass, pull);
    if (!opener || !['left', 'right', 'drawer'].includes(side)) return leaf();
    const INSIDE = '#5b4a39';
    const um = u + wide / 2, zm = (y0 + y1) / 2, open = opener.hollow.some((h) => um > h.x0 && um < h.x1 && zm > h.z0 && zm < h.z1);
    if (!open) place(u, wide, 0.0004, 0.0012, y0, y1, INSIDE, { bare: true }); // the shadow inside, once the front is away
    if (side === 'drawer') { // the box comes out with its front
      const deep = 0.36;
      return swung(place, u, u + wide, 0, y0, y1, () => {
        for (const x of [u + 0.018, u + wide - 0.03]) place(x, 0.012, -deep, deep, y0 + 0.016, y1 - Math.min(0.04, (y1 - y0) * 0.3), colour);
        place(u + 0.03, wide - 0.06, -deep, deep, y0 + 0.016, y0 + 0.028, colour);
        place(u + 0.03, wide - 0.06, -deep, 0.012, y0 + 0.028, y1 - Math.min(0.04, (y1 - y0) * 0.3), colour);
        if (chosen.bare !== true && wide > 0.2) inDrawer(place, u + 0.035, wide - 0.07, y0 + 0.028, deep, floor + y0 > 0.6 && floor + y1 < 1.05 && y1 - y0 < 0.24);
        leaf();
      }, deep * 0.92);
    }
    if (!open && y1 - y0 > 0.45) place(u + 0.012, wide - 0.024, 0.0015, 0.004, (y0 + y1) / 2, (y0 + y1) / 2 + 0.018, colour); // a shelf
    // the handle sits at `side`, so the hinges are down the other edge
    const hinge = side === 'right' ? u : u + wide;
    swung(place, hinge, side === 'right' ? u + wide : u, 0.022, y0, y1, leaf);
  }

  /* What a drawer holds: cutlery in its tray by the counter, folded things elsewhere. */
  function inDrawer(place, u, wide, z, deep, cutlery) {
    const from = -deep + 0.03, long = deep - 0.07;
    if (cutlery) {
      const n = Math.max(3, Math.min(6, Math.round(wide / 0.09))), each = wide / n;
      for (let i = 0; i <= n; i++) place(u + Math.min(wide - 0.008, i * each), 0.008, from, long, z, z + 0.035, '#c9a87c');
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
        const x = u + i * each + each * (0.25 + k * 0.22);
        place(x, 0.009, from + 0.03, long * 0.55, z + k * 0.004, z + k * 0.004 + 0.006, '#c4c9cd');
        place(x - 0.006, 0.021, from + 0.03 + long * 0.55, long * 0.2, z + k * 0.004, z + k * 0.004 + 0.007, i % 3 === 2 ? '#2b2a28' : '#c4c9cd');
      }
      return;
    }
    const n = Math.max(1, Math.floor(wide / 0.2)), each = wide / n;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) place(u + i * each + 0.012 + k * 0.003, each - 0.024 - k * 0.006, from + 0.01, long - 0.02, z + k * 0.026, z + k * 0.026 + 0.022, ['#f1efe8', '#b9c4bd', '#d9cbb4', '#8ea3b3'][(i + k) % 4]);
  }

  function front(place, u, wide, y0, y1, colour, brass, pull) {
    let rail = Math.max(0.018, Math.min(0.062, wide / 5, (y1 - y0) / 4));
    // the sunk panel sits a shade darker than its frame, with a slim bead stepping down to it
    const shade = (k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(colour.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
    const door = pull !== 'drawer' && y1 - y0 > 0.3 && wide > 0.18; // only doors take glass
    const fluted = fronts === 'fluted' || fronts === 'flutedmarble';
    const glazed = door && (fronts === 'frosted' || fronts === 'mirror');
    const bare = { bare: true }, HAIR = 0.00105;
    place(u, wide, 0, 0.012, y0, y1, shade(fluted ? 0.95 : 0.94), bare);
    const frame = (x, fw, lo, hi, width, thick, c) => {
      place(x, fw, 0.012, thick, lo, lo + width, c, bare);
      place(x, fw, 0.012, thick, hi - width, hi, c, bare);
      place(x, width, 0.012, thick, lo + width, hi - width, c, bare);
      place(x + fw - width, width, 0.012, thick, lo + width, hi - width, c, bare);
    };
    // a single ink line round a rectangle on the face: hairline slivers, whose own edges lie on top of each other
    const ring = (x, fw, lo, hi, out) => {
      const ink = shade(0.55);
      place(x, fw, out, HAIR, lo, lo + HAIR, ink);
      place(x, fw, out, HAIR, hi - HAIR, hi, ink);
      place(x, HAIR, out, HAIR, lo, hi, ink);
      place(x + fw - HAIR, HAIR, out, HAIR, lo, hi, ink);
    };
    if (fluted) { // narrow half-round reeds from top to bottom
      const count = Math.max(2, Math.round(wide / 0.052)), each = wide / count, c = fronts === 'flutedmarble' ? MARBLE : colour;
      for (let i = 0; i < count; i++) {
        place(u + i * each + each * 0.08, each * 0.84, 0.012, 0.007, y0, y1, c);
        place(u + i * each + each * 0.26, each * 0.48, 0.019, 0.005, y0, y1, c);
      }
      rail = 0.05;
    } else if (fronts === 'flat') {
      place(u, wide, 0.012, 0.012, y0, y1, colour, bare);
      ring(u, wide, y0, y1, 0.0235);
    } else if (glazed) { // a slim frame round a pane of frosted glass or mirror
      rail = Math.min(0.045, rail);
      frame(u, wide, y0, y1, rail, 0.012, colour);
      ring(u, wide, y0, y1, 0.0235);
      ring(u + rail, wide - 2 * rail, y0 + rail, y1 - rail, 0.0235);
      const pane = (x, pw, lo, hi, out, c) => place(x, pw, 0.012 + out, 0.004, lo, hi, c);
      pane(u + rail, wide - 2 * rail, y0 + rail, y1 - rail, 0, fronts === 'mirror' ? '#b7c8d0' : '#dbe7e6');
      const tall = y1 - y0 - 2 * rail, inner = wide - 2 * rail;
      if (fronts === 'mirror') { // two bright streaks read as a reflection
        pane(u + rail + inner * 0.18, inner * 0.045, y0 + rail + tall * 0.6, y1 - rail - tall * 0.08, 0.001, '#e6eef1');
        pane(u + rail + inner * 0.28, inner * 0.02, y0 + rail + tall * 0.68, y1 - rail - tall * 0.14, 0.001, '#e6eef1');
      }
    } else if (fronts === 'slat') { // square battens with deep shadow lines between them
      place(u, wide, 0.012, 0.001, y0, y1, shade(0.62), bare);
      const count = Math.max(2, Math.round(wide / 0.045)), each = wide / count;
      for (let i = 0; i < count; i++) place(u + i * each + each * 0.13, each * 0.74, 0.012, 0.012, y0, y1, colour, bare);
      ring(u, wide, y0, y1, 0.0235);
      rail = 0.05;
    } else {
      if (fronts === 'slim') rail = Math.min(0.022, rail);
      frame(u, wide, y0, y1, rail, 0.012, colour);
      ring(u, wide, y0, y1, 0.0235);
      const iw = wide - 2 * rail, ih = y1 - y0 - 2 * rail;
      if (iw > 0.02 && ih > 0.02) {
        ring(u + rail, iw, y0 + rail, y1 - rail, 0.0235);
        if (fronts === 'raised' && iw > 0.07 && ih > 0.07) { // a field standing up from the middle, stepped down to the frame
          place(u + rail + 0.012, iw - 0.024, 0.012, 0.006, y0 + rail + 0.012, y1 - rail - 0.012, shade(0.98), bare);
          place(u + rail + 0.024, iw - 0.048, 0.012, 0.01, y0 + rail + 0.024, y1 - rail - 0.024, colour, bare);
          ring(u + rail + 0.024, iw - 0.048, y0 + rail + 0.024, y1 - rail - 0.024, 0.0215);
        } else if (fronts === 'beaded') { // boards in the panel, a groove and bead between each
          const boards = Math.max(2, Math.round(iw / 0.05)), each = iw / boards;
          for (let i = 1; i < boards; i++) place(u + rail + i * each - 0.002, 0.004, 0.012, 0.0012, y0 + rail, y1 - rail, shade(0.66), bare);
        }
      }
    }
    pullOn(place, u, wide, y0, y1, rail, brass, pull);
  }

  function detail(k) {
    const { style, el, w, h, box, round, high, b3, at, base } = k;
    const C = el.pulls ? { ...k.C, brass: hwColour(k.C.brass) } : k.C; // handles, taps and fittings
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
    const deskChair = (cx, cy, s, way = 1) => { // way is the side its back is on
      box(cx - s / 2, cy - s / 2, s, s, 0.42, 0.47, C.black);
      box(cx - s / 2, way > 0 ? cy + s / 2 - 0.05 : cy - s / 2, s, 0.05, 0.47, 0.9, C.black);
      box(cx - 0.03, cy - 0.03, 0.06, 0.06, 0, 0.42, C.metal);
    };
    const hung = (usual) => (el.lift > 0 ? 0 : usual); // wall things hang at their usual height unless the item says otherwise
    const rad = Math.min(w, h) / 2;
    const pole = (x, y, r, y0, y1, c, o) => round(x, y, r, r, y0, y1, c, o);
    const poly = (pts, z0, z1, c, o) => b3.prism(pts.map(([x, y]) => at(x, y)), base + z0, base + z1, el.fill && /^#[0-9a-f]{6}$/i.test(el.fill) && c === C.fabric ? el.fill : c, o);
    // a sloping bar from one point to another, and a flat face with its corners anywhere
    const bar = (x0, y0, z0, x1, y1, z1, wide, thick, c) => b3.beam({ ...at(x0, y0), lo: base + z0 - thick / 2, hi: base + z0 + thick / 2 }, { ...at(x1, y1), lo: base + z1 - thick / 2, hi: base + z1 + thick / 2 }, wide, c);
    const facet = (pts, c) => b3.quad(pts.map(([x, y, z]) => { const q = at(x, y); return [q.x, base + z, q.y]; }), el.fill && /^#[0-9a-f]{6}$/i.test(el.fill) && c === C.fabric ? el.fill : c, 1, true);

    /* ---------- cabinets ---------- */
    const carcass = (t, c, toe = 0.07, y0 = 0) => {
      box(-hw, -front, w, h - 0.025, y0 + toe, y0 + t, c);
      if (toe && el.cab === 'full') { // a moulded plinth down to the floor instead of a recessed kick
        box(-hw, -front, w, h + 0.008, y0, y0 + toe, c);
        box(-hw, -front, w, h + 0.018, y0, y0 + 0.022, c);
        box(-hw, -front, w, h + 0.014, y0 + toe - 0.012, y0 + toe, c);
      } else if (toe) {
        box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.08, y0, y0 + toe, c); // the toe kick, in the cabinet's own colour
      }
    };
    const handle = (x, y0, tall = 0.1, z = front - 0.034) => box(x - 0.006, z, 0.012, 0.014, y0, y0 + tall, C.metal);
    const face = (u, uw, out, thick, y0, y1, c, o) => box(u, front - 0.025 + out, uw, thick, y0, y1, c, o);
    const drawers = (t, rows, cols = 1, c = C.wood, toe = 0.07, y0 = 0) => {
      carcass(t, c, toe, y0);
      const dw = w / cols, dh = (t - toe - 0.04) / rows;
      for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
        const z0 = y0 + toe + 0.02 + r * dh;
        shaker(face, -hw + i * dw + 0.004, dw - 0.008, z0 + 0.003, z0 + dh - 0.003, c, C.brass, 'drawer');
      }
    };
    const doors = (t, cols, c = C.wood, toe = 0.07, y0 = 0) => {
      carcass(t, c, toe, y0);
      const dw = w / cols;
      for (let i = 0; i < cols; i++) shaker(face, -hw + i * dw + 0.004, dw - 0.008, y0 + toe + 0.015, y0 + t - 0.012, c, C.brass, i % 2 ? 'left' : 'right');
    };
    /* The moulding on top of a cabinet, as chosen for it: none, the usual crown, a crown with a light rail or
       plinth, or a crown carried up to the ceiling. */
    const crown = (t, y0 = 0) => {
      if (el.cab === 'none') return;
      let top2 = y0 + t;
      if (el.cab === 'ceiling' || el.cab === 'stacked') { // a plain panel up to the moulding, or a second cupboard
        const reach = k.tall - base - 0.07;
        if (reach > top2 + 0.02) {
          box(-hw, -front, w, h - 0.025, top2, reach, C.wood);
          if (el.cab === 'stacked' && reach - top2 >= 0.18) {
            const n = Math.max(1, Math.round(w / 0.5)), each = w / n, rows = reach - top2 > 1 ? 2 : 1, rise = (reach - top2 - 0.012) / rows;
            for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
              shaker(face, -hw + i * each + 0.004, each - 0.008, top2 + 0.01 + r * rise, top2 + 0.006 + (r + 1) * rise, C.wood, C.brass, i % 2 ? 'left' : 'right');
            }
          }
          top2 = reach;
        }
      }
      // the moulding stops flush on a side with a neighbour, so two runs of it never cross
      const join = el.join || {};
      for (const [out, rise] of [[0.008, 0.018], [0.02, 0.022], [0.034, 0.022]]) {
        const left = join.cl ? 0 : out, right = join.cr ? 0 : out;
        box(-hw - left, -front, w + left + right, h + out, top2, top2 + rise, C.wood); top2 += rise;
      }
      if (el.cab === 'full' && y0 > 0) box(-hw, front - 0.045, w, 0.022, y0 - 0.045, y0, C.wood); // the light rail
    };

    /* Books, frames, vases and plants along one shelf, a different arrangement for each `seed`. */
    const SPINES = ['#e8e2d6', '#cfc4b2', '#8d7a66', '#4c5650', '#2e2c2a', '#a9b39d', '#b88a62', '#f3efe8', '#6d7f8c'];
    const decor = (x, wide, y, deep, clear, seed) => {
      if (el.styled === false || clear < 0.12 || wide < 0.18) return;
      const slots = Math.max(1, Math.floor(wide / 0.3)), each = wide / slots, cy = -front + deep * 0.5;
      const tall = Math.min(0.28, clear - 0.035);
      for (let i = 0; i < slots; i++) {
        const sx = x + i * each, mid = sx + each / 2, pick = (seed * 5 + i * 3 + Math.floor(seed / 3)) % 7;
        if (pick === 0 || pick === 5) { // books standing
          let bx = sx + 0.02;
          const end = sx + each * (pick ? 0.62 : 0.9);
          for (let n = 0; bx < end; n++) {
            const bw = 0.022 + ((n * 7 + seed) % 3) * 0.008, bh = tall * (0.68 + ((n * 5 + i + seed) % 4) * 0.1);
            box(bx, -front + 0.03, bw - 0.003, deep * 0.62 - ((n + seed) % 2) * 0.015, y, y + bh, SPINES[(n * 4 + seed * 3 + i) % SPINES.length]);
            bx += bw;
          }
        } else if (pick === 1) { // a flat stack with a ball on it
          let z = y;
          for (let n = 0; n < 3; n++) { box(mid - 0.1 + n * 0.008, cy - 0.07, 0.2 - n * 0.016, 0.14, z, z + 0.026, SPINES[(seed + n * 2 + i) % SPINES.length]); z += 0.028; }
          if (tall > 0.18) for (const [r, lo, hi] of [[0.028, 0, 0.012], [0.042, 0.012, 0.048], [0.028, 0.048, 0.062]]) round(mid, cy, r, r, z + lo, z + hi, C.brass);
        } else if (pick === 2) { // a stoneware vase and a small bottle
          const c = seed % 2 ? C.pot : C.white, v = tall * 0.9;
          for (const [r, lo, hi] of [[0.038, 0, 0.1], [0.062, 0.1, 0.5], [0.048, 0.5, 0.68], [0.022, 0.68, 0.92], [0.03, 0.92, 1]]) round(mid - 0.04, cy, r, r, y + v * lo, y + v * hi, c);
          round(mid + 0.07, cy + 0.02, 0.032, 0.032, y, y + v * 0.42, C.white);
        } else if (pick === 3) { // a framed picture leaning on the back
          const fw = Math.min(each * 0.75, 0.24), fh = tall * 0.98, fx = mid - fw / 2;
          box(fx, -front + 0.022, fw, 0.016, y, y + fh, C.black);
          box(fx + 0.014, -front + 0.038, fw - 0.028, 0.003, y + 0.014, y + fh - 0.014, C.white);
          box(fx + fw * 0.24, -front + 0.041, fw * 0.52, 0.002, y + fh * 0.24, y + fh * 0.52, SPINES[2 + (seed % 5)]);
          box(fx + fw * 0.36, -front + 0.043, fw * 0.28, 0.002, y + fh * 0.44, y + fh * 0.72, '#b88a62');
        } else if (pick === 4) { // a little plant
          round(mid, cy, 0.05, 0.05, y, y + 0.08, C.white);
          for (const [dx, dy, r, lo] of [[0, 0, 0.055, 0.08], [-0.035, 0.012, 0.038, 0.1], [0.038, -0.012, 0.038, 0.095], [0.008, 0.01, 0.032, 0.14]]) round(mid + dx, cy + dy, r, r, y + Math.min(lo, tall - 0.05), y + Math.min(lo + 0.055, tall), C.leaf);
        } else { // a shallow bowl, with room to breathe around it
          round(mid, cy, 0.04, 0.04, y, y + 0.018, C.darkwood); round(mid, cy, 0.085, 0.085, y + 0.018, y + 0.055, C.darkwood);
        }
      }
    };
    /* A run of open shelves in bays, styled, from y0 to t. */
    const bays = (x, wide, y0, t, deep, frameC, backC, post, seed) => {
      const n = Math.max(1, Math.round(wide / 0.8)), each = wide / n, at = spread(el, y0, t - 0.022, Math.max(1, Math.round((t - y0) / 0.37))), rows = at.length - 1;
      if (backC) box(x, -front, wide, 0.012, y0, t, backC);
      for (let i = 0; i <= n; i++) box(x + Math.min(wide - post, Math.max(0, i * each - post / 2)), -front, post, deep, y0, t, frameC);
      for (let r = 0; r <= rows; r++) box(x, -front, wide, deep, at[r], at[r] + 0.022, frameC);
      for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) decor(x + i * each + post, each - 2 * post, at[r] + 0.022, deep, at[r + 1] - at[r] - 0.022, seed + r * n + i);
    };

    /* A wardrobe's inside, between the sides x0 and x1, the back y0 and the doors y1, floor z0 to ceiling z1. */
    const fitted = (x0, x1, y0, y1, z0, z1) => {
      const node = typeof module !== 'undefined' && module.exports;
      const world = (x, y, up) => { const p = at(x, y); return [p.x, base + up, p.y]; };
      const o = at(0, 0), normal = (nx, ny, nz) => { const p = at(nx, ny), x = p.x - o.x, far = p.y - o.y, l = Math.hypot(x, nz, far) || 1; return [x / l, nz / l, far / l]; };
      const soft = (node ? require('./crafted.js') : root.Crafted).tools({ b3, world, normal });
      (node ? require('./interiors.js') : root.Interiors).fit({ T: soft, box: (a, b, p, q, lo, hi, c, opt) => box(a, b, p - a, q - b, lo, hi, c, opt), rod: (a, b, r0, r1, c) => soft.tube([a, b], r0, c, { steps: 2, sides: 10, mat: 'metal' }) }, el, x0, x1, y0, y1, z0, z1);
    };

    /* Soft made-up bedding, `wide` across and centred on cx, from y0 to y1 with its mattress at z. */
    const bedding = (cx, y0, y1, wide, z, opts) => {
      const R = typeof module !== 'undefined' && module.exports ? require('./redrawn.js') : root.Redrawn;
      const world = (x, y, up) => { const p = at(x, y); return [p.x, base + up, p.y]; };
      const o = at(0, 0), normal = (nx, ny, nz) => { const p = at(nx, ny), x = p.x - o.x, far = p.y - o.y, l = Math.hypot(x, nz, far) || 1; return [x / l, nz / l, far / l]; };
      R.made({ el, b3, world, normal }, cx, y0, y1, wide, z, opts);
    };

    /* ---------- hanging lights ---------- */
    /* A smooth solid of revolution about an upright axis. `profile` is [radius, height] from the bottom up. */
    const turned = (cx, cy, profile, colour, { sides = 20, ribs = 0, inked, alpha } = {}) => {
      const o = at(cx, cy);
      const rings = profile.map(([r, z], i) => {
        const [r0, z0] = profile[Math.max(0, i - 1)], [r1, z1] = profile[Math.min(profile.length - 1, i + 1)];
        const l = Math.hypot(r1 - r0, z1 - z0) || 1, out = (z1 - z0) / l, up = (r0 - r1) / l;
        return Array.from({ length: sides }, (_, j) => {
          const t = (j / sides) * Math.PI * 2, q = at(cx + Math.cos(t) * r, cy + Math.sin(t) * r), e = at(cx + Math.cos(t), cy + Math.sin(t));
          return { p: [q.x, base + z, q.y], n: [(e.x - o.x) * out, up, (e.y - o.y) * out] };
        });
      });
      b3.loft(rings, colour, { alpha, inked: inked || [0, profile.length - 1], ribs: ribs ? Array.from({ length: Math.floor(sides / ribs) }, (_, i) => i * ribs) : [], caps: true });
    };
    const ball3 = (cx, cy, z, r, colour, o) => turned(cx, cy, Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI; return [Math.max(0.004, r * Math.cos(a)), z + r * Math.sin(a)]; }), colour, { inked: [], ...o });
    /* The ceiling, measured from the foot of the fitting: cords always reach it. */
    const ceiling = (usual) => (base > 0 ? Math.max(0.3, k.tall - base) : high(usual));
    const cord = (x, y, from, c, top = ceiling(0.75)) => { pole(x, y, 0.005, from, top - 0.022, c); round(x, y, 0.055, 0.055, top - 0.022, top, c); };
    /* One pendant, or a row of them when the fitting is long: stretching it adds more over a long island. */
    const hung3 = (draw) => {
      const many = w > h * 2, n = many ? Math.max(2, Math.min(6, Math.round(w / 0.5))) : 1;
      const r = Math.min(many ? h / 2 : rad, w / (2 * n));
      for (let i = 0; i < n; i++) draw(many ? -hw + r + (i * (w - 2 * r)) / (n - 1) : 0, 0, r);
    };
    const bulb = '#fff0cf';
    const dome = (c, trim) => hung3((x, y, r) => { // a spun metal dome with a lip and a globe glowing under it
      turned(x, y, [[r, 0.05], [r * 0.99, 0.085], [r * 0.9, 0.05 + r * 0.45], [r * 0.66, 0.05 + r * 0.74], [r * 0.34, 0.05 + r * 0.9], [r * 0.14, 0.05 + r * 0.95]], c);
      turned(x, y, [[r * 1.015, 0.042], [r * 1.015, 0.056]], trim);
      ball3(x, y, 0.045, r * 0.3, bulb);
      pole(x, y, 0.022, 0.05 + r * 0.94, 0.05 + r * 0.94 + 0.06, trim);
      cord(x, y, 0.05 + r, c);
    });
    const globe = (glass, clear) => hung3((x, y, r) => { // a glass globe in a brass collar
      if (clear) { ball3(x, y, r * 0.95, r * 0.34, bulb); ball3(x, y, r, r, glass, { alpha: 0.26, inked: [2, 4, 6] }); } else ball3(x, y, r, r, glass, { inked: [4] });
      turned(x, y, [[r * 0.3, r * 1.93], [r * 0.26, r * 2.16], [0.012, r * 2.24]], C.brass);
      cord(x, y, r * 2.2, C.brass);
    });
    const stocked = (x, wide, t) => {
      box(x, -front, wide, 0.02, 0.09, t, C.darkwood);
      for (const u of [x, x + wide - 0.02]) box(u, -front, 0.02, h - 0.025, 0.09, t, C.wood);
      const drawn = [0.09, 0.5, 0.88, 1.22, 1.55, 1.86].filter((y) => y < t - 0.2);
      const levels = drawn.length > 1 ? spread(el, 0.09, drawn[drawn.length - 1], drawn.length - 1) : drawn;
      levels.forEach((y, row) => {
        box(x, -front, wide, h - 0.04, y, y + 0.022, C.wood);
        if (row === 0) { box(x + 0.05, -front + 0.08, wide - 0.1, h - 0.18, y + 0.022, y + 0.27, C.pot); return; } // a basket
        const n = Math.max(2, Math.floor((wide - 0.06) / 0.12));
        for (let i = 0; i < n; i++) {
          const cx = x + 0.03 + ((wide - 0.06) / n) * (i + 0.5), cy = -front + h * 0.42;
          if (row % 2) { // glass jars with oak lids
            const tall = 0.13 + ((i * 7 + row) % 3) * 0.035;
            round(cx, cy, 0.045, 0.045, y + 0.022, y + 0.022 + tall, C.pillow);
            round(cx, cy, 0.047, 0.047, y + 0.022 + tall, y + 0.047 + tall, C.darkwood);
          } else for (let p = 0; p < 4; p++) round(cx, cy, 0.052, 0.052, y + 0.024 + p * 0.016, y + 0.036 + p * 0.016, C.white); // stacked plates
        }
      });
      box(x, -front, wide, h - 0.025, t - 0.02, t, C.wood);
    };
    const shelving = (t, spacing = 0.35, y0 = 0) => {
      const side = 0.025;
      box(-hw, -front, side, h, y0, y0 + t, C.wood);
      box(hw - side, -front, side, h, y0, y0 + t, C.wood);
      box(-hw + side, -front, w - 2 * side, 0.012, y0, y0 + t, C.darkwood);
      const at = spread(el, y0 + 0.05, y0 + t - 0.022, Math.max(1, Math.ceil((t - 0.072) / spacing)));
      for (const y of at.slice(0, -1)) box(-hw + side, -front + 0.012, w - 2 * side, h - 0.012, y, y + 0.022, C.wood);
      box(-hw + side, -front + 0.012, w - 2 * side, h - 0.012, y0 + t - 0.022, y0 + t, C.wood);
    };
    /* A wall of full-height pantry doors, short ones stacked above; `ovens` puts a double oven in the middle. */
    const tallWall = (ovens) => {
      const t = high(2.4), n = Math.max(3, Math.round(w / 0.6)), each = w / n, mid = t - 0.5, column = ovens ? Math.floor(n / 2) : -1;
      box(-hw, -front, w, h - 0.025, 0.09, t, C.wood);
      if (el.cab === 'full') { box(-hw, -front, w, h + 0.008, 0, 0.09, C.wood); box(-hw, -front, w, h + 0.018, 0, 0.022, C.wood); } else box(-hw + 0.02, -front, w - 0.04, h - 0.07, 0, 0.09, C.wood);
      for (let i = 0; i < n; i++) {
        const x = -hw + i * each, hinge = i % 2 ? 'left' : 'right';
        shaker(face, x + 0.004, each - 0.008, mid + 0.004, t - 0.01, C.wood, C.brass, 'none');
        box(x + each / 2 - 0.05, front, 0.1, 0.014, mid + 0.04, mid + 0.052, C.brass);
        if (i !== column) { shaker(face, x + 0.004, each - 0.008, 0.1, mid - 0.004, C.wood, C.brass, hinge); continue; }
        shaker(face, x + 0.004, each - 0.008, 0.1, 0.5, C.wood, C.brass, 'drawer');
        shaker(face, x + 0.004, each - 0.008, 1.79, mid - 0.004, C.wood, C.brass, 'none');
        for (const z of [0.52, 1.15]) { // two ovens: a steel front, dark glass, a rail and a control strip
          box(x + 0.015, front - 0.025, each - 0.03, 0.028, z, z + 0.6, C.metal);
          box(x + 0.05, front + 0.003, each - 0.1, 0.004, z + 0.07, z + 0.42, C.black);
          box(x + 0.05, front + 0.003, each - 0.1, 0.004, z + 0.5, z + 0.57, C.black);
          box(x + 0.07, front + 0.035, each - 0.14, 0.016, z + 0.44, z + 0.458, C.metal);
          for (const u of [x + 0.09, x + each - 0.105]) box(u, front, 0.015, 0.035, z + 0.442, z + 0.456, C.metal);
        }
      }
      crown(t);
    };
    /* ---------- cabinets and islands whose fronts are chosen ---------- */
    /* Where a front goes: `yf` is the carcass face, `dir` the way it looks (1 towards +y, -1 towards -y). */
    const facing = (yf, dir) => (u, uw, out, thick, y0, y1, c, o) => box(u, dir > 0 ? yf + out : yf - out - thick, uw, thick, y0, y1, c, o);
    /* One door, shut or swung right open on the hinge named. */
    const door = (yf, dir, u, wide, y0, y1, hinge, open, glass) => {
      const pull = hinge === 'left' ? 'right' : 'left';
      const put = open
        ? (a, aw, out, thick, z0, z1, c) => box(hinge === 'left' ? u - out - thick + 0.022 : u + wide + out - 0.022, dir > 0 ? yf + a : yf - a - aw, thick, aw, z0, z1, c)
        : facing(yf, dir);
      const x = open ? 0 : u;
      if (!glass) return shaker(put, x, wide, y0, y1, C.wood, C.brass, open ? 'right' : pull);
      const rail = 0.05;
      for (const [a, aw, lo, hi] of [[x, wide, y0, y0 + rail], [x, wide, y1 - rail, y1], [x, rail, y0 + rail, y1 - rail], [x + wide - rail, rail, y0 + rail, y1 - rail]]) put(a, aw, 0, 0.022, lo, hi, C.wood);
      put(x + wide / 2 - 0.007, 0.014, 0.004, 0.012, y0 + rail, y1 - rail, C.wood);
      pullOn(put, x, wide, y0, y1, rail, C.brass, open ? 'right' : pull);
    };
    /* A stack of `n` drawers; open, each is drawn out a little further than the one above, showing its box. */
    const stack = (yf, dir, u, wide, y0, y1, n, open, deep) => {
      const each = (y1 - y0) / n;
      for (let r = 0; r < n; r++) {
        const z0 = y0 + r * each + 0.003, z1 = y0 + (r + 1) * each - 0.003;
        const out = open ? Math.min(deep * 0.75, 0.16 + (n - 1 - r) * 0.09) : 0;
        shaker(facing(yf + dir * out, dir), u, wide, z0, z1, C.wood, C.brass, 'drawer');
        if (!open) continue;
        const from = dir > 0 ? yf : yf - out, side = z0 + (z1 - z0) * 0.7;
        box(u + 0.02, from, wide - 0.04, out, z0 + 0.02, z0 + 0.035, C.frame);
        for (const x of [u + 0.02, u + wide - 0.034]) box(x, from, 0.014, out, z0 + 0.035, side, C.frame);
      }
    };
    /* A cabinet body between two depths: solid when shut, a lined box with a shelf when its doors stand open. */
    const hull = (x, wide, y, deep, y0, y1, open, parts, dir, fitted) => {
      if (!open) return box(x, y, wide, deep, y0, y1, C.wood);
      const back = dir > 0 ? y : y + deep - 0.015;
      box(x, back, wide, 0.015, y0, y1, C.wood);
      for (let i = 0; i <= parts; i++) box(x + Math.min(wide - 0.018, Math.max(0, (wide / parts) * i - 0.009)), y, 0.018, deep, y0, y1, C.wood);
      for (const z of [y0, y1 - 0.018, ...(fitted ? [] : [y0 + (y1 - y0) * 0.5])]) box(x, y, wide, deep - 0.02, z, z + 0.018, C.frame);
    };
    /* The fronts of a run of base cabinets from x, between heights y0 and y1. */
    const run = (yf, dir, x, wide, y0, y1, front, rows, open, deep, glass) => {
      if (front === 'drawers') {
        const cols = Math.max(1, Math.round(wide / 0.9)), each = wide / cols;
        for (let i = 0; i < cols; i++) stack(yf, dir, x + i * each + 0.004, each - 0.008, y0, y1, rows, open, deep);
        return;
      }
      if (front === 'mix') { // drawer banks and door cupboards turn about
        const cols = Math.max(1, Math.round(wide / 0.7)), each = wide / cols;
        for (let i = 0; i < cols; i++) run(yf, dir, x + i * each, each, y0, y1, i % 2 === (cols > 2 ? 1 : 0) ? 'drawers' : 'doors', rows, open, deep);
        return;
      }
      const combo = front === 'combo', top = combo ? y1 - 0.18 : y1;
      if (combo) {
        const cols = Math.max(1, Math.round(wide / 0.7)), each = wide / cols;
        for (let i = 0; i < cols; i++) stack(yf, dir, x + i * each + 0.004, each - 0.008, top, y1, 1, open, deep);
      }
      const n = Math.max(1, Math.round(wide / (front === 'wide' ? 0.9 : 0.45))), each = wide / n;
      for (let i = 0; i < n; i++) door(yf, dir, x + i * each + 0.004, each - 0.008, y0 + 0.003, top - 0.003, n === 1 || i % 2 === 0 ? 'left' : 'right', open, glass);
    };
    const [TOP_COLOUR, TOP_MAT] = TOPS[el.counter] || [C.marble, undefined];
    const topThick = el.topThick >= 0.01 && el.topThick <= 0.15 ? el.topThick : 0.04;
    const behind = (top) => {
      for (const p of splashParts(el.splash, w, top, TOP_COLOUR, TOP_MAT)) box(-hw + p.u, -front + p.v, p.len, p.thick, p.z0, p.z1, p.colour, p.o);
    };
    /* The countertop, with a hole left for a sink when `bowl` gives its place {x, y, w, d}. `edges` are the sides
       that show a shaped edge: 1 for the +y front, -1 for the other (an island has both). */
    const slab = (y, deep, z0, z1, bowl, edges = [1]) => {
      // beside another cabinet the top carries straight across: no line or rounded edge where the two meet
      const join = el.join || {}, plain = join.l || join.r ? { bare: true, flat: true } : undefined;
      const piece = (x, py, pw, pd) => box(x, py, pw, pd, z0, z1, TOP_COLOUR, TOP_MAT ? { ...plain, mat: TOP_MAT } : plain);
      const shape = EDGES[el.edge];
      if (shape) { // the flat of the top stops short, and the shaped edge makes up the difference
        for (const side of edges) {
          const line = side > 0 ? y + deep - 0.012 : y + 0.012;
          for (const [from, to, out] of shape) box(-hw, side > 0 ? line : line - out, w, out, z0 + (z1 - z0) * from, z0 + (z1 - z0) * to, TOP_COLOUR, { bare: true, flat: true, mat: TOP_MAT });
          if (side < 0) y += 0.012;
          deep -= 0.012;
        }
      }
      if (!bowl) piece(-hw, y, w, deep);
      else {
        piece(-hw, y, bowl.x + hw, deep);
        piece(bowl.x + bowl.w, y, hw - bowl.x - bowl.w, deep);
        piece(bowl.x, y, bowl.w, bowl.y - y);
        piece(bowl.x, bowl.y + bowl.d, bowl.w, y + deep - bowl.y - bowl.d);
      }
      if (!plain) return;
      const stroke = (x0, y0, a, x1, y1, b2) => { const p = at(x0, y0), q = at(x1, y1); b3.stroke([p.x, base + a, p.y], [q.x, base + b2, q.y]); };
      for (const z of [z0, z1]) { stroke(-hw, y, z, hw, y, z); stroke(-hw, y + deep, z, hw, y + deep, z); }
      for (const [x, met] of [[-hw, join.l], [hw, join.r]]) if (!met) {
        for (const z of [z0, z1]) stroke(x, y, z, x, y + deep, z);
        for (const py of [y, y + deep]) stroke(x, py, z0, x, py, z1);
      }
    };
    /* The bowl itself and a gooseneck tap behind it (`toward` 1 when the spout reaches towards +y). */
    const basin = (bowl, top, farm, toward) => {
      const { x, y, w: bw, d } = bowl, c = farm ? C.white : C.metal, deep = 0.2, lip = farm ? top + 0.004 : top - 0.008;
      box(x, y, bw, d, top - deep, top - deep + 0.015, c);
      for (const [bx, by, sw, sd] of [[x, y, 0.018, d], [x + bw - 0.018, y, 0.018, d], [x, y, bw, 0.018], [x, y + d - 0.018, bw, 0.018]]) box(bx, by, sw, sd, top - deep, lip, c);
      const tx = x + bw / 2, ty = toward > 0 ? y - 0.05 : y + d + 0.05;
      pole(tx, ty, 0.016, top, top + 0.3, C.brass);
      box(tx - 0.012, toward > 0 ? ty : ty - 0.17, 0.024, 0.17, top + 0.28, top + 0.304, C.brass);
      pole(tx, ty + toward * 0.158, 0.012, top + 0.23, top + 0.28, C.brass);
    };
    /* What an any-width cabinet stands on, as chosen: a recessed kick, a plinth flush with its face, or feet; and
       finished panels down to the floor at either end. `deep` is the usual kick's depth, `high` its height. */
    const endPanels = (low, panel, depth) => {
      for (const [side, x] of [['left', -hw], ['right', hw - 0.019]]) {
        if (el.ends === side || el.ends === 'both') box(x, -front, 0.019, depth, low, panel, C.wood);
      }
    };
    const footing = (deep, tall, panel) => {
      endPanels(0, panel, h - 0.0005);
      if (el.toe === 'legs') {
        for (const x of [-hw + 0.06, hw - 0.06]) for (const y of [-front + 0.07, front - 0.09]) {
          round(x, y, 0.022, 0.022, 0.018, tall, C.wood);
          round(x, y, 0.016, 0.016, 0, 0.018, '#55575a');
        }
        return;
      }
      box(-hw + 0.02, -front + 0.02, w - 0.04, el.toe === 'flush' ? h - 0.045 : deep, 0, tall, C.wood);
    };
    /* Fittings inside a cupboard, drawn forward so they show when it stands open. */
    const inside = (what, x, wide, y0, y1, deep) => {
      const in0 = x + 0.03, across = wide - 0.06, back = -front + 0.03, long = deep - 0.08;
      if (across < 0.08 || y1 - y0 < 0.25) return;
      const tray = (z, out, lip, colour) => {
        const y = back + out;
        box(in0, y, across, long, z, z + 0.012, colour);
        for (const at of [in0, in0 + across - 0.012]) box(at, y, 0.012, long, z + 0.012, z + lip, colour);
        box(in0, y + long - 0.012, across, 0.012, z + 0.012, z + lip, colour);
      };
      if (what === 'pullouts') {
        const n = Math.max(2, Math.min(5, Math.round((y1 - y0) / 0.32)));
        for (let i = 0; i < n; i++) tray(y0 + 0.03 + i * ((y1 - y0 - 0.1) / n), 0.08 + (n - 1 - i) * 0.07, 0.07, '#c9a87c');
      } else if (what === 'bins') {
        tray(y0 + 0.02, 0.3, 0.06, C.metal);
        const n = across > 0.5 ? 3 : 2, each = (across - 0.03) / n;
        for (let i = 0; i < n; i++) box(in0 + 0.015 + i * each, back + 0.32, each - 0.012, long - 0.06, y0 + 0.032, y0 + Math.min(0.48, y1 - y0 - 0.08), i % 2 ? '#6f7a63' : '#55575a');
      } else if (what === 'spice') {
        const n = Math.max(2, Math.floor((y1 - y0 - 0.1) / 0.17)), each = (y1 - y0 - 0.08) / n;
        for (let i = 0; i < n; i++) {
          const z = y0 + 0.03 + i * each;
          tray(z, 0.22, 0.04, C.metal);
          for (let k = 0; k * 0.065 + 0.05 < across; k++) for (let r = 0; r < 3; r++) {
            const cx = in0 + 0.042 + k * 0.065, cy = back + 0.22 + long - 0.06 - r * 0.075;
            box(cx - 0.022, cy - 0.022, 0.044, 0.044, z + 0.012, z + 0.09, ['#a4583a', '#7d8a4f', '#c89b45', '#6e4b33'][(i + k + r) % 4]);
            box(cx - 0.018, cy - 0.018, 0.036, 0.036, z + 0.09, z + 0.104, C.metal);
          }
        }
      } else if (what === 'trays') {
        const n = Math.max(2, Math.floor(across / 0.08));
        for (let i = 1; i < n; i++) box(in0 + (across / n) * i - 0.004, back, 0.008, long, y0 + 0.02, y1 - 0.04, '#c9a87c');
        for (let i = 0; i < n; i += 2) box(in0 + (across / n) * i + 0.018, back + 0.02, 0.016, long - 0.04, y0 + 0.02, y0 + Math.min(0.42, y1 - y0 - 0.1), i % 4 ? C.metal : '#8a6a48');
      }
    };
    /* A narrow strip that closes the gap between a cabinet and a wall or appliance. */
    const filler = (kind) => {
      const face = front - 0.025;
      if (kind === 'wall') {
        const t = high(0.75);
        box(-hw, face, w, 0.022, 0, t, C.wood);
        return crown(t);
      }
      if (kind === 'tall') {
        const t = high(2.4);
        box(-hw, face, w, 0.022, 0.09, t, C.wood);
        box(-hw, face - 0.045, w, 0.019, 0, 0.09, C.wood);
        return crown(t);
      }
      const top = high(0.9144), t = top - topThick;
      box(-hw, face, w, 0.022, 0.1, t, C.wood);
      box(-hw, face - 0.045, w, 0.019, 0, 0.1, C.wood);
      slab(-front, h + 0.025, t, top);
      behind(top);
    };
    /* A cupboard standing on the countertop that hides the toaster and kettle behind a slatted door. */
    const garage = (open) => {
      const t = high(0.457), face = front - 0.025;
      box(-hw, -front, w, 0.012, 0, t, C.wood);
      for (const x of [-hw, hw - 0.019]) box(x, -front, 0.019, h - 0.005, 0, t, C.wood);
      box(-hw, -front, w, h - 0.005, t - 0.022, t, C.wood);
      const from = open ? t - 0.09 : 0.004, n = Math.max(1, Math.round((t - 0.022 - from) / 0.028)), each = (t - 0.022 - from) / n;
      for (let i = 0; i < n; i++) box(-hw + 0.019, face, w - 0.038, 0.016, from + i * each + 0.002, from + (i + 1) * each, C.wood);
      box(-0.07, face + 0.016, 0.14, 0.016, from + 0.018, from + 0.03, C.brass);
      if (!open) return;
      const y = front - 0.22; // forward, where it can be seen
      if (w > 0.5) { // a toaster beside a kettle
        box(-w * 0.28, y, 0.27, 0.16, 0, 0.18, C.metal, { bare: false });
        for (const dx of [0.045, 0.145]) box(-w * 0.28 + dx, y + 0.02, 0.028, 0.12, 0.18, 0.183, C.black);
      }
      round(w * 0.22, y + 0.09, 0.085, 0.085, 0, 0.03, C.black);
      round(w * 0.22, y + 0.09, 0.078, 0.078, 0.03, 0.22, '#f0efeb');
      round(w * 0.22, y + 0.09, 0.045, 0.045, 0.22, 0.24, C.black);
    };
    const unit = () => {
      const s = el.unit || {}, kind = s.kind || 'base', open = !!s.open;
      const rows = s.drawers >= 1 && s.drawers <= 5 ? s.drawers : 3;
      const yf = front - 0.025;
      if (s.front === 'filler') return filler(kind);
      if (s.front === 'garage') return garage(open);
      if (kind === 'wall') {
        const t = high(0.75), shown = s.front || 'doors';
        if (shown === 'open') { bays(-hw, w, 0, t, h, C.wood, C.wood, 0.02, 2); return crown(t); }
        const glass = shown === 'glass';
        hull(-hw, w, -front, h - 0.025, 0, t, open || glass, Math.max(1, Math.round(w / 0.9)), 1);
        run(yf, 1, -hw, w, 0.004, t - 0.004, shown === 'wide' ? 'wide' : 'doors', rows, open, h, glass);
        endPanels(0, t, h - 0.0005);
        return crown(t);
      }
      if (kind === 'tall') {
        const t = high(2.4), shown = s.front || 'combo';
        const split = Math.min(t - 0.5, s.split >= 0.4 && s.split <= 1.6 ? s.split : 0.9);
        const cols = Math.max(1, Math.round(w / 0.6)), each = w / cols, column = s.ovens ? Math.floor(cols / 2) : -1;
        const lid = t > 2.25 ? t - 0.45 : t; // a row of small top cupboards on the very tall ones
        if (shown === 'shelves') { // only the drawers are a closed box; the shelves stand open above them
          hull(-hw, w, -front, h - 0.025, 0.09, split, open, cols, 1);
          if (lid < t) hull(-hw, w, -front, h - 0.025, lid, t, open, cols, 1);
          if (s.ovens) box(-hw + column * each, -front, each, h - 0.025, split, lid, C.wood);
        } else hull(-hw, w, -front, h - 0.025, 0.09, t, open, cols, 1);
        footing(h - 0.07, 0.09, t);
        if (shown === 'fridge') { // a fridge and freezer behind doors that match the cabinets
          const head = Math.min(2.14, t), wide = w - 0.008, cut = 0.66;
          door(yf, 1, -hw + 0.004, wide, cut + 0.003, head - 0.003, 'left', open);
          stack(yf, 1, -hw + 0.004, wide, 0.1, cut, 1, open, h);
          box(-hw, yf, w, 0.022, 0.09, 0.1, C.black);
          if (t - head > 0.12) door(yf, 1, -hw + 0.004, wide, head + 0.003, t - 0.008, 'left', open);
          return crown(t);
        }
        if (shown === 'pullout') { // one tall front carrying shelves, drawn out when open
          const out = open ? Math.min(0.45, h * 0.75) : 0;
          for (let i = 0; i < cols; i++) {
            const x = -hw + i * each + 0.004, wide = each - 0.008;
            shaker(facing(yf + out, 1), x, wide, 0.1, t - 0.008, C.wood, C.brass, i % 2 ? 'right' : 'left');
            if (!open) continue;
            for (let z = 0.16; z < t - 0.2; z += 0.34) {
              box(x + 0.02, yf - 0.48 + out, wide - 0.04, 0.48, z, z + 0.014, '#c9a87c');
              for (const at of [x + 0.02, x + wide - 0.032]) box(at, yf - 0.48 + out, 0.012, 0.48, z + 0.08, z + 0.092, C.metal);
              for (let k = 0; 0.07 + k * 0.09 < wide - 0.04; k++) round(x + 0.07 + k * 0.09, yf - 0.12 - (k % 2) * 0.14 + out, 0.036, 0.036, z + 0.014, z + 0.2, ['#d9cbb4', '#a4583a', '#b9c4bd', '#c89b45'][k % 4]);
            }
          }
          return crown(t);
        }
        for (let i = 0; i < cols; i++) {
          const x = -hw + i * each + 0.004, wide = each - 0.008, hinge = i % 2 ? 'right' : 'left';
          if (i === column) {
            const oven = Math.max(split, 0.5);
            stack(yf, 1, x, wide, 0.1, oven, Math.min(rows, 2), open, h);
            const count = lid - oven > 1.25 ? 2 : 1;
            for (let n = 0; n < count; n++) {
              const z = oven + 0.02 + n * 0.62;
              box(x + 0.01, yf, wide - 0.02, 0.028, z, z + 0.6, C.metal);
              box(x + 0.045, yf + 0.028, wide - 0.09, 0.004, z + 0.07, z + 0.42, C.black);
              box(x + 0.045, yf + 0.028, wide - 0.09, 0.004, z + 0.5, z + 0.57, C.black);
              box(x + 0.065, yf + 0.06, wide - 0.13, 0.016, z + 0.44, z + 0.458, C.metal);
            }
            if (lid - (oven + count * 0.62) > 0.14) door(yf, 1, x, wide, oven + count * 0.62 + 0.03, lid - 0.003, hinge, open);
          } else {
            if (shown === 'doors') door(yf, 1, x, wide, 0.1, split - 0.003, hinge, open);
            else stack(yf, 1, x, wide, 0.1, split, rows, open, h);
            if (shown === 'shelves') {
              box(x + wide - 0.01, -front, 0.018, h, split, lid, C.wood);
              bays(x, wide, split, lid, h - 0.03, C.wood, C.wood, 0.018, i + 1);
            } else door(yf, 1, x, wide, split + 0.003, lid - 0.003, hinge, open);
          }
          if (lid < t) door(yf, 1, x, wide, lid + 0.003, t - 0.008, hinge, open);
        }
        return crown(t);
      }
      // a base cabinet: toe kick, chosen fronts, marble top and a sink if wanted
      const top = high(0.9144), t = top - topThick, shown = s.front || 'drawers', farm = s.sink === 'farm';
      const bowl = s.sink ? (() => { const bw = Math.max(0.2, Math.min(w - 0.12, 0.76)); return { x: -bw / 2, y: farm ? front - (h - 0.12) : -front + 0.13, w: bw, d: farm ? h - 0.085 : Math.max(0.2, h - 0.22) }; })() : null;
      footing(h - 0.09, 0.1, t);
      hull(-hw, w, -front, h - 0.025, 0.1, bowl ? t - 0.22 : t, open, Math.max(1, Math.round(w / 0.9)), 1, open && s.inside && !bowl && shown !== 'drawers');
      if (bowl) for (const x of [-hw, hw - 0.018]) box(x, -front, 0.018, h - 0.025, t - 0.22, t, C.wood);
      run(yf, 1, -hw, w, 0.11, farm ? t - 0.22 : t - 0.008, shown, rows, open, h);
      if (open && s.inside && !bowl && shown !== 'drawers') inside(s.inside, -hw, w, 0.118, (shown === 'combo' ? t - 0.18 : t) - 0.01, h);
      const over = el.over === 'flush' ? 0 : el.over === 'deep' ? 0.05 : 0.025;
      slab(-front, h + over, t, top, bowl ? { ...bowl, d: farm ? front + over - bowl.y : bowl.d } : el.join && el.join.hole);
      behind(top);
      if (bowl) basin(bowl, top, farm, 1);
      if (farm) box(bowl.x - 0.02, front - 0.02, bowl.w + 0.04, 0.055, t - 0.215, top + 0.004, C.white);
    };
    /* An island: cupboards to the cooking side (the back of its drawing), the top running on past them for seats,
       its ends left open, closed with cabinet panels, or falling to the floor in marble. */
    const isle = () => {
      const s = el.isle || {}, open = !!s.open;
      const seat = Math.max(0, Math.min(h - 0.35, s.seat >= 0 ? s.seat : 0.3)), deep = h - seat;
      const ends = s.ends || 'open', rows = s.drawers >= 1 && s.drawers <= 5 ? s.drawers : 3;
      const joined = [s.join === 'left', s.join === 'right']; // a peninsula: that end runs into the other cabinets
      const fall = [ends === 'fall' || ends === 'fallleft', ends === 'fall' || ends === 'fallright'].map((on, i) => on && !joined[i]);
      const panel = ends === 'panels';
      const top = high(0.9144), t = top - topThick;
      // how far the body sits in from each end
      const inset = fall.map((marble, i) => (joined[i] ? 0 : marble ? 0.045 : panel ? 0.04 : 0.02));
      const x = -hw + inset[0], wide = w - inset[0] - inset[1], yf = -front + 0.045;
      box(x + 0.04, yf + 0.05, wide - 0.08, deep - 0.11, 0, 0.1, C.wood);
      const bowl = s.sink ? { x: -w * 0.22 - 0.28, y: -front + 0.14, w: Math.min(0.56, w * 0.4), d: Math.max(0.2, Math.min(0.4, deep - 0.24)) } : null;
      const bay = s.appliance && Appliances.BAYS[s.appliance] !== undefined && wide > 0.6 && !bowl ? Math.min(0.61, wide) : 0;
      // seen from the cooking side, left is toward +x
      const bx = bay ? x + (s.applianceAt === 'right' ? 0 : s.applianceAt === 'middle' ? (wide - bay) / 2 : wide - bay) : 0;
      const low = bay && Appliances.BAYS[s.appliance] ? t - 0.008 - Appliances.BAYS[s.appliance] : 0.11;
      const parts = bay ? [[x, bx - x], [bx + bay, x + wide - bx - bay]].filter((p) => p[1] > 0.05) : [[x, wide]];
      if (bay && s.appliance === 'microshelf') { // open where the microwave stands
        for (const [from, len] of parts) hull(from, len, yf, deep - 0.045, 0.1, t, open, Math.max(1, Math.round(len / 0.9)), -1);
        box(bx, yf, bay, deep - 0.045, 0.1, low, C.wood);
        box(bx, yf + deep - 0.065, bay, 0.02, low, t, C.wood);
        for (const at of [bx, bx + bay - 0.018]) box(at, yf, 0.018, deep - 0.065, low, t, C.wood);
      } else hull(x, wide, yf, deep - 0.045, 0.1, bowl ? t - 0.22 : t, open, Math.max(1, Math.round(wide / 0.9)), -1);
      if (bowl) for (const at of [x, x + wide - 0.018]) box(at, yf, 0.018, deep - 0.045, t - 0.22, t, C.wood); // the sides run up past the bowl
      for (const [from, len] of parts) if (len > 0.15) run(yf, -1, from, len, 0.11, t - 0.008, s.front || 'mix', rows, open, deep);
      if (bay) {
        const world = (px, py, z) => { const q = at(px, py); return [q.x, base + z, q.y]; };
        Appliances.fit(b3, world, { kind: s.appliance, cx: bx + bay / 2, wide: bay - 0.008, yf: yf - 0.012, dir: -1, z0: 0.11, z1: t - 0.008, finish: s.finish || (s.appliance === 'winecooler' ? 'black' : 'steel') });
        if (Appliances.BAYS[s.appliance] && low - 0.11 > 0.12) stack(yf, -1, bx + 0.004, bay - 0.008, 0.11, low - 0.008, 1, open, deep);
      }
      // the seating side of the cupboards is panelled
      if (seat > 0.02) {
        const n = Math.max(1, Math.round(wide / 0.6)), each = wide / n;
        for (let i = 0; i < n; i++) shaker(facing(yf + deep - 0.045, 1), x + i * each + 0.004, each - 0.008, 0.11, t - 0.008, C.wood, C.brass, 'none');
      }
      for (const [i, side] of [[0, -1], [1, 1]]) {
        const at = side < 0 ? -hw : hw - inset[i];
        if (joined[i]) continue;
        if (fall[i]) box(at, -front, inset[i], h, 0, t, TOP_COLOUR, TOP_MAT && { mat: TOP_MAT });
        else if (panel) { // a side the full depth of the top, framed like a door, so no overhang shows from the end
          box(at, -front + 0.02, inset[i], h - 0.04, 0, t, C.wood);
          const face2 = side < 0 ? at - 0.012 : at + inset[i], n = Math.max(1, Math.round(h / 0.75)), each = (h - 0.04) / n;
          for (let k2 = 0; k2 < n; k2++) {
            const v = -front + 0.02 + k2 * each;
            for (const [a, len, lo, hi] of [[0, each, 0.01, 0.08], [0, each, t - 0.08, t - 0.01], [0, 0.065, 0.08, t - 0.08], [each - 0.065, 0.065, 0.08, t - 0.08]]) box(face2, v + a, 0.012, len, lo, hi, C.wood);
          }
        } else if (seat > 0.34) box(side < 0 ? -hw + 0.04 : hw - 0.1, front - 0.1, 0.06, 0.06, 0, t, C.wood); // a long overhang stands on legs
      }
      slab(-front, h, t, top, bowl || (el.join && el.join.hole), [1, -1]);
      if (bowl) basin(bowl, top, false, -1);
      if (s.hob) {
        const bw = Math.min(0.76, w * 0.4), bx = s.sink ? w * 0.22 - bw / 2 : -bw / 2, by = -front + 0.08, bd = Math.min(0.52, deep - 0.12);
        box(bx, by, bw, bd, top, top + 0.008, C.black);
        for (const [fx, fy, r] of [[0.25, 0.28, 0.07], [0.75, 0.28, 0.09], [0.25, 0.72, 0.09], [0.75, 0.72, 0.07]]) round(bx + bw * fx, by + bd * fy, r, r, top + 0.008, top + 0.012, C.grey);
      }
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
    const framed = (usual) => (/^#[0-9a-f]{6}$/i.test(el.fill || '') ? el.fill : usual); // a mirror's frame takes the chosen colour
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

    /* A piece of a backsplash, with windows, doors and the like cut out of it. It is a thin skin on the wall, so
       that shelves and whatever else hangs there stand in front of it. */
    const skin = Math.min(h, 0.01), rise = (el.join && el.join.rise) || 0;
    const splash = (x, y, bw, bd, z0, z1, c, o) => {
      let parts = [[x, x + bw, z0, z1]];
      for (const cut of (el.join && el.join.cuts) || []) {
        const lo = cut.z0 - base, hi = cut.z1 - base;
        parts = parts.flatMap(([a, b, p, q]) => (cut.x1 <= a || cut.x0 >= b || hi <= p || lo >= q ? [[a, b, p, q]]
          : [[a, cut.x0, p, q], [cut.x1, b, p, q], [Math.max(a, cut.x0), Math.min(b, cut.x1), p, lo], [Math.max(a, cut.x0), Math.min(b, cut.x1), hi, q]]));
      }
      const kept = parts.filter(([a, b, p, q]) => b - a > 0.004 && q - p > 0.004);
      // tiles are each ruled; a slab (and the grout behind tiles) is ruled only round its real edge, however it was cut
      const whole = c === C.marble || c === C.grey;
      for (const [a, b, p, q] of kept) box(a, y, b - a, bd, p, q, c, whole ? { ...o, bare: true } : o);
      if (!whole) return;
      const xs = [...new Set(kept.flatMap(([a, b]) => [a, b]))].sort((m, k) => m - k), zs = [...new Set(kept.flatMap(([, , p, q]) => [p, q]))].sort((m, k) => m - k);
      const filled = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < zs.length - 1
        && kept.some(([a, b, p, q]) => a <= xs[i] + 1e-6 && b >= xs[i + 1] - 1e-6 && p <= zs[j] + 1e-6 && q >= zs[j + 1] - 1e-6);
      const point = (x, z) => { const s = at(x, y + bd); return [s.x, base + z, s.y]; };
      // walk each cut line and stroke the unbroken stretches where there is slab on one side only
      const rule = (lines, steps, edge, draw) => lines.forEach((v, i) => {
        let from = null;
        for (let j = 0; j < steps.length; j++) {
          const on = j < steps.length - 1 && edge(i, j);
          if (on && from === null) from = steps[j];
          if (!on && from !== null) { draw(v, from, steps[j]); from = null; }
        }
      });
      rule(xs, zs, (i, j) => filled(i - 1, j) !== filled(i, j), (x, lo, hi) => b3.stroke(point(x, lo), point(x, hi)));
      rule(zs, xs, (j, i) => filled(i, j - 1) !== filled(i, j), (z, lo, hi) => b3.stroke(point(lo, z), point(hi, z)));
    };

    const shape = {
      dresser: () => drawers(top, top > 1.1 ? 5 : 3, w > 0.9 ? 2 : 1),
      vanity: () => drawers(top, 2, w > 0.7 ? 2 : 1),
      nightstand: () => drawers(top, 2),
      filing: () => drawers(top, 4, 1, C.metal),
      sideboard: () => doors(top, Math.max(2, Math.round(w / 0.5))),
      cabinet: () => doors(top, Math.max(1, Math.round(w / 0.5))),
      basecab: () => { doors(0.86, Math.max(1, Math.round(w / 0.55))); box(-hw, -front, w, h + 0.025, 0.86, 0.9, C.marble); },
      cornercab: () => { doors(0.86, 1); box(-hw, -front, w, h + 0.025, 0.86, 0.9, C.marble); },
      pantry: () => { doors(high(2.1), 2); crown(high(2.1)); },
      wallcab: () => { doors(top, Math.max(1, Math.round(w / 0.5)), C.wood, 0, hung(1.4)); crown(top, hung(1.4)); },
      bookshelf: () => { // a painted-oak bookcase with a plinth and crown, its shelves styled
        box(-hw, -front, w, h, 0, 0.09, C.wood);
        bays(-hw, w, 0.09, top, h - 0.01, C.wood, C.darkwood, 0.025, Math.round(w * 10));
        crown(top);
      },
      builtinshelves: () => { // cabinets below, open shelves with books and art above
        const t = high(2.4), low = 0.86, n = Math.max(2, Math.round(w / 0.55)), each = w / n;
        carcass(low, C.wood, 0.09);
        for (let i = 0; i < n; i++) shaker(face, -hw + i * each + 0.004, each - 0.008, 0.105, low - 0.012, C.wood, C.brass, i % 2 ? 'left' : 'right');
        box(-hw, -front, w, h + 0.02, low, low + 0.035, C.wood);
        bays(-hw, w, low + 0.035, t, h * 0.62, C.wood, C.darkwood, 0.032, 2);
        crown(t);
      },
      brassshelves: () => { // slim brass frame, oak shelves, books and art
        const t = high(2.0);
        bays(-hw, w, 0.08, t, h, C.wood, null, 0.018, 4);
        for (const x of [-hw, 0, hw - 0.018]) for (const y of [-front, front - 0.018]) box(x, y, 0.018, 0.018, 0, t + 0.02, C.brass);
        box(-hw, -front, w, h, t, t + 0.02, C.brass);
      },
      pantrywall: () => tallWall(false),
      ovenwall: () => tallWall(true),
      cart: () => { // a brass bar cart with two marble shelves, bottles and glasses
        for (const x of [-hw + 0.02, hw - 0.045]) for (const y of [-front + 0.02, front - 0.045]) { box(x, y, 0.022, 0.022, 0.09, 0.86, C.brass); round(x + 0.011, y + 0.011, 0.035, 0.014, 0, 0.09, C.black); }
        for (const z of [0.22, 0.76]) {
          box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.04, z, z + 0.022, C.marble);
          for (const y of [-front + 0.02, front - 0.034]) box(-hw + 0.02, y, w - 0.04, 0.014, z + 0.08, z + 0.094, C.brass);
        }
        for (const [x, c, tt] of [[-0.3, C.leaf, 0.28], [-0.14, C.darkwood, 0.24], [0.02, C.black, 0.3]]) { round(x * w, -h * 0.1, 0.038, 0.038, 0.782, 0.782 + tt * 0.72, c); round(x * w, -h * 0.1, 0.014, 0.014, 0.782 + tt * 0.72, 0.782 + tt, c); }
        for (const x of [0.24, 0.36]) round(x * w, h * 0.08, 0.032, 0.032, 0.782, 0.89, C.glass, { alpha: 0.45 });
        decor(-hw + 0.06, w - 0.12, 0.242, h, 0.36, 1);
      },
      steelfridge: () => { // brushed steel: two doors over two freezer drawers, long bar handles and a dispenser
        const t = high(1.82), cut = t * 0.38, STEEL = '#c4c5c1';
        box(-hw, -front, w, h - 0.06, 0.03, t, C.metal);
        box(-hw + 0.02, -front, w - 0.04, h - 0.08, 0, 0.03, C.black);
        for (const x of [-hw + 0.002, 0.003]) box(x, front - 0.06, hw - 0.005, 0.045, cut + 0.004, t - 0.004, STEEL);
        for (const [lo, hi] of [[0.04, cut / 2], [cut / 2 + 0.006, cut - 0.004]]) {
          box(-hw + 0.002, front - 0.06, w - 0.004, 0.045, lo, hi, STEEL);
          box(-w * 0.3, front - 0.004, w * 0.6, 0.016, hi - 0.07, hi - 0.052, C.metal);
        }
        for (const x of [-0.045, 0.027]) { box(x, front - 0.002, 0.018, 0.016, cut + 0.18, t - 0.3, C.metal); for (const z of [cut + 0.2, t - 0.34]) box(x, front - 0.016, 0.018, 0.016, z, z + 0.02, C.metal); }
        box(-hw + 0.1, front - 0.016, 0.2, 0.004, cut + 0.5, cut + 0.8, C.black);
        box(-hw + 0.13, front - 0.012, 0.14, 0.006, cut + 0.72, cut + 0.77, C.metal);
      },
      flathood: () => { // a slim steel canopy with a square chimney
        const t = high(0.9144);
        box(-hw, -front, w, h, 0, 0.055, C.metal);
        box(-hw + 0.03, -front + 0.03, w - 0.06, h - 0.06, -0.006, 0, C.black);
        box(-w * 0.16, -front, w * 0.32, h * 0.5, 0.055, t, C.metal);
        for (let i = -2; i <= 2; i++) box(i * 0.045 - 0.01, front, 0.02, 0.005, 0.018, 0.036, C.black);
      },
      showerdoor: () => { // clear glass on brass hinges with a bar handle
        const t = high(2.0);
        box(-hw, -0.006, w, 0.012, 0.012, t, C.glass, { alpha: 0.22 });
        for (const x of [-hw, hw - 0.02]) box(x, -0.016, 0.02, 0.032, 0, t + 0.015, C.brass);
        box(-hw, -0.016, w, 0.032, t, t + 0.02, C.brass); box(-hw, -0.022, w, 0.044, 0, 0.014, C.brass);
        for (const z of [0.3, t - 0.36]) box(-hw + 0.02, -0.02, 0.07, 0.04, z, z + 0.08, C.brass);
        for (const y of [-0.055, 0.04]) { box(hw - 0.12, y, 0.018, 0.018, 0.85, 1.25, C.brass); for (const z of [0.88, 1.2]) box(hw - 0.12, Math.min(y, 0), 0.018, Math.abs(y) + 0.004, z, z + 0.016, C.brass); }
      },
      doublesink: () => { // a shaker cabinet, two steel bowls in a marble top and a spring tap
        carcass(0.86, C.wood, 0.1);
        for (let i = 0; i < 2; i++) shaker(face, -hw + 0.004 + i * hw, hw - 0.008, 0.115, 0.845, C.wood, C.brass, i ? 'right' : 'left');
        const bw = w / 2 - 0.09, d0 = -front + 0.13, bd = h - 0.21;
        box(-hw, -front, w, 0.13, 0.86, 0.9, C.marble); box(-hw, d0 + bd, w, front - d0 - bd + 0.025, 0.86, 0.9, C.marble);
        for (const [x, ww] of [[-hw, 0.06], [-0.03, 0.06], [hw - 0.06, 0.06]]) box(x, d0, ww, bd, 0.86, 0.9, C.marble);
        for (const x of [-hw + 0.06, 0.03]) {
          box(x, d0, bw, bd, 0.87, 0.874, C.metal);
          box(x, d0, bw, 0.008, 0.874, 0.894, '#9da09e'); box(x, d0 + bd - 0.008, bw, 0.008, 0.874, 0.894, '#9da09e');
          box(x, d0, 0.008, bd, 0.874, 0.894, '#9da09e'); box(x + bw - 0.008, d0, 0.008, bd, 0.874, 0.894, '#9da09e');
          round(x + bw / 2, d0 + bd / 2, 0.03, 0.03, 0.874, 0.877, C.black);
        }
        pole(0, -front + 0.07, 0.02, 0.9, 1.0, C.black); pole(0, -front + 0.07, 0.011, 1.0, 1.38, C.black);
        for (let z = 1.04; z < 1.34; z += 0.03) round(0, -front + 0.07, 0.02, 0.02, z, z + 0.014, C.metal); // the spring
        box(-0.01, -front + 0.07, 0.02, 0.19, 1.37, 1.39, C.black); pole(0, -front + 0.26, 0.016, 1.2, 1.38, C.black);
        box(0.02, -front + 0.062, 0.06, 0.016, 0.96, 0.976, C.black);
      },
      sitter: () => { // someone on a chair's height, facing +y
        const SKIN = '#c99b78', SHIRT = el.fill || '#6d7f8c', PANTS = '#3c434d', HAIR = '#3a2c22';
        for (const x of [-0.15, 0.03]) {
          box(x, -0.08, 0.12, 0.44, 0.46, 0.6, PANTS); // the thigh
          box(x + 0.01, 0.24, 0.1, 0.12, 0.08, 0.5, PANTS); // the shin
          box(x + 0.01, 0.24, 0.1, 0.2, 0, 0.09, C.black);
        }
        box(-0.16, -0.2, 0.32, 0.2, 0.46, 0.62, PANTS);
        box(-0.17, -0.19, 0.34, 0.18, 0.62, 0.9, SHIRT); box(-0.2, -0.2, 0.4, 0.2, 0.9, 1.06, SHIRT); box(-0.17, -0.18, 0.34, 0.16, 1.06, 1.11, SHIRT);
        for (const x of [-0.25, 0.18]) { box(x, -0.16, 0.07, 0.11, 0.76, 1.05, SHIRT); box(x + 0.005, -0.1, 0.06, 0.26, 0.72, 0.79, SHIRT); box(x + 0.008, 0.16, 0.054, 0.08, 0.72, 0.775, SKIN); }
        round(0, -0.1, 0.05, 0.05, 1.11, 1.16, SKIN);
        for (const [r, lo, hi] of [[0.07, 1.16, 1.2], [0.095, 1.2, 1.32], [0.085, 1.32, 1.36]]) round(0, -0.09, r, r, lo, hi, SKIN);
        for (const [r, lo, hi] of [[0.1, 1.34, 1.39], [0.085, 1.39, 1.42], [0.05, 1.42, 1.44]]) round(0, -0.11, r, r, lo, hi, HAIR);
        box(-0.095, -0.21, 0.19, 0.08, 1.2, 1.36, HAIR);
      },
      drawervanity: () => { // black, two banks of drawers on legs, marble top, basin and brass tap
        const t = 0.84;
        for (const x of [-hw, hw - 0.04]) for (const y of [-front, front - 0.04]) box(x, y, 0.04, 0.04, 0, 0.16, C.brass);
        box(-hw, -front, w, h - 0.03, 0.16, t, C.charcoal);
        for (const x of [-hw + 0.006, 0.003]) for (const [lo, hi] of [[0.175, 0.49], [0.502, t - 0.012]]) shaker((u, uw, out, thick, y0, y1, c, o) => box(u, front - 0.03 + out, uw, thick, y0, y1, c, o), x, hw - 0.009, lo, hi, C.charcoal, C.brass, 'drawer');
        box(-hw - 0.012, -front, w + 0.024, h + 0.012, t, t + 0.035, C.marble);
        round(0, 0.02, Math.min(0.24, w * 0.3), h * 0.3, t + 0.035, t + 0.13, C.white);
        round(0, 0.02, Math.min(0.2, w * 0.25), h * 0.23, t + 0.13, t + 0.132, '#dfe3e2');
        pole(0, -front + 0.07, 0.015, t + 0.035, t + 0.27, C.brass); box(-0.01, -front + 0.07, 0.02, 0.15, t + 0.25, t + 0.27, C.brass);
      },
      jointlamp: () => { // a black floor lamp with two brass-jointed arms
        round(0, -front + 0.14, 0.14, 0.14, 0, 0.03, C.black);
        const pts = [[-front + 0.14, 0.03], [-front + 0.04, 0.95], [-front + 0.45, 1.55], [front - 0.14, 1.4]];
        for (let i = 0; i < 3; i++) {
          const [y0, z0] = pts[i], [y1, z1] = pts[i + 1];
          if (!i) for (let j = 0; j < 8; j++) pole(0, y0 + ((y1 - y0) * (j + 0.5)) / 8, 0.012, z0 + ((z1 - z0) * j) / 8, z0 + ((z1 - z0) * (j + 1)) / 8, C.black);
          else k.b3.beam({ ...at(0, y0), lo: base + z0 - 0.011, hi: base + z0 + 0.011 }, { ...at(0, y1), lo: base + z1 - 0.011, hi: base + z1 + 0.011 }, 0.022, C.black);
          if (i) round(0, y0, 0.026, 0.026, z0 - 0.022, z0 + 0.022, C.brass);
        }
        const [y, z] = pts[3];
        for (const [r, lo, hi] of [[0.035, 0.02, 0.05], [0.07, -0.03, 0.02], [0.11, -0.09, -0.03], [0.13, -0.13, -0.09]]) round(0, y, r, r, z + lo, z + hi, C.black);
        round(0, y, 0.06, 0.06, z - 0.15, z - 0.13, C.pillow);
      },
      closetshelf: () => {
        if (!/shoe/i.test(el.item || '')) return shelving(top, 0.4);
        for (const x of [-hw, hw - 0.025]) box(x, -front, 0.025, h, 0, 0.6, C.wood);
        const shoes = ['#3b342e', '#8a5a3a', '#e9e5dc', '#4a5a6a', '#a5533a'];
        for (const [row, z] of [0.08, 0.32, 0.56].entries()) {
          for (const y of [-front + 0.04, -0.02, front - 0.08]) box(-hw + 0.025, y, w - 0.05, 0.03, z, z + 0.02, C.wood);
          if (row === 2) continue;
          for (let x = -hw + 0.08, i = row; x < hw - 0.19; x += 0.24, i++) for (const dx of [0, 0.095]) { box(x + dx, -front + 0.05, 0.075, h * 0.72, z + 0.02, z + 0.055, shoes[i % 5]); box(x + dx, -front + 0.05, 0.075, h * 0.3, z + 0.055, z + 0.11, shoes[i % 5]); }
        }
      },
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
      kunit: () => unit(),
      kisland: () => isle(),
      shakerisland: () => {
        // shaker doors face the cooking side; the marble runs on past the back for stools
        const over = Math.min(0.3, h * 0.3), deep = h - over, n = Math.max(2, Math.round(w / 0.6)), each = (w - 0.08) / n;
        box(-hw + 0.06, -front + 0.08, w - 0.12, deep - 0.1, 0, 0.1, C.wood);
        box(-hw + 0.04, -front + 0.045, w - 0.08, deep - 0.045, 0.1, 0.86, C.wood);
        for (let i = 0; i < n; i++) shaker((u, uw, out, thick, y0, y1, c, o) => box(u, -front + 0.045 - out - thick, uw, thick, y0, y1, c, o),
          -hw + 0.04 + i * each + 0.004, each - 0.008, 0.12, 0.845, C.wood, C.brass, i % 2 ? 'left' : 'right');
        for (let i = 0; i < n; i++) shaker((u, uw, out, thick, y0, y1, c, o) => box(u, -front + deep + out, uw, thick, y0, y1, c, o),
          -hw + 0.04 + i * each + 0.01, each - 0.02, 0.12, 0.845, C.wood, C.brass, 'none');
        box(-hw, -front, w, h, 0.86, 0.9, C.marble);
      },
      creamstool: () => {
        const r = rad * 0.82;
        for (const x of [-r * 0.75, r * 0.75]) for (const y of [-r * 0.75, r * 0.75]) pole(x, y, 0.013, 0, 0.62, C.brass);
        box(-r * 0.75, r * 0.73, r * 1.5, 0.016, 0.2, 0.216, C.brass); // the foot rest
        round(0, 0, r, r, 0.62, 0.71, C.fabric);
        for (const x of [-r * 0.75, r * 0.75]) pole(x, -r * 0.75, 0.012, 0.7, 0.86, C.brass);
        box(-r * 0.9, -r * 0.86, r * 1.8, 0.05, 0.82, 0.98, C.fabric);
      },
      /* ---------- the oak kitchen ---------- */
      oventower: () => {
        const t = high(2.3);
        box(-hw, -front, w, h - 0.025, 0, t, C.wood);
        shaker(face, -hw + 0.006, w - 0.012, 0.09, 0.62, C.wood, C.brass, 'drawer');
        for (const y of [0.66, 1.26]) { // two ovens, each with its glass and bar handle
          box(-hw + 0.05, front - 0.025, w - 0.1, 0.022, y, y + 0.56, C.metal);
          box(-hw + 0.09, front - 0.006, w - 0.18, 0.006, y + 0.07, y + 0.4, C.black);
          box(-hw + 0.1, front + 0.022, w - 0.2, 0.018, y + 0.45, y + 0.47, C.brass);
          for (const x of [-hw + 0.13, hw - 0.15]) box(x, front - 0.004, 0.02, 0.028, y + 0.452, y + 0.468, C.brass);
        }
        for (let i = 0; i < 2; i++) shaker(face, -hw + 0.006 + i * (hw - 0.004), hw - 0.008, 1.86, t - 0.012, C.wood, C.brass, i ? 'right' : 'left');
        crown(t);
      },
      fridgesurround: () => {
        const t = high(2.3), inner = w - 0.1;
        for (const x of [-hw, hw - 0.05]) box(x, -front, 0.05, h, 0, t, C.wood);
        box(-hw + 0.05, -front, inner, h - 0.08, 0, 1.82, C.metal);
        for (let i = 0; i < 2; i++) box(-hw + 0.052 + i * (inner / 2), front - 0.08, inner / 2 - 0.004, 0.03, 0.66, 1.815, '#c4c5c1');
        box(-hw + 0.052, front - 0.08, inner - 0.004, 0.03, 0.02, 0.65, '#c4c5c1');
        for (const x of [-0.045, 0.027]) box(x, front - 0.04, 0.018, 0.022, 0.85, 1.6, C.brass);
        box(-inner * 0.32, front - 0.04, inner * 0.64, 0.022, 0.56, 0.578, C.brass);
        box(-hw + 0.05, -front, inner, h - 0.025, 1.85, t, C.wood);
        for (let i = 0; i < 2; i++) shaker(face, -hw + 0.056 + i * (inner / 2), inner / 2 - 0.012, 1.86, t - 0.012, C.wood, C.brass, i ? 'right' : 'left');
        crown(t);
      },
      glasscab: () => {
        const t = high(0.8), n = Math.max(1, Math.round(w / 0.45)), each = w / n;
        box(-hw, -front, w, 0.02, 0, t, C.wood);
        for (const x of [-hw, hw - 0.02]) box(x, -front, 0.02, h - 0.025, 0, t, C.wood);
        for (const y of [0, t * 0.34, t * 0.67, t - 0.02]) box(-hw, -front, w, h - 0.03, y, y + 0.02, C.wood);
        for (let i = 0; i < n; i++) { // framed glass doors with glazing bars, and china behind them
          const x = -hw + i * each;
          for (const y of [0.02, t * 0.34 + 0.02, t * 0.67 + 0.02]) for (const d of [0.3, 0.65]) round(x + each * d, -front + h * 0.4, 0.05, 0.05, y, y + 0.09, C.white);
          box(x + 0.035, front - 0.02, each - 0.07, 0.004, 0.035, t - 0.035, C.glass, { alpha: 0.25 });
          for (const [u, uw, y0, y1] of [[x + 0.003, 0.035, 0, t], [x + each - 0.038, 0.035, 0, t], [x + 0.038, each - 0.076, 0, 0.04], [x + 0.038, each - 0.076, t - 0.04, t],
            [x + each / 2 - 0.006, 0.012, 0.04, t - 0.04], [x + 0.038, each - 0.076, t / 2 - 0.006, t / 2 + 0.006]]) box(u, front - 0.025, uw, 0.022, y0, y1, C.wood);
          box(x + (i % 2 ? 0.012 : each - 0.028), front, 0.016, 0.02, 0.1, 0.2, C.brass);
        }
        crown(t);
      },
      drawerbase: () => { drawers(0.86, 3, 1, C.wood, 0.1); box(-hw, -front, w, h + 0.025, 0.86, 0.9, C.marble); },
      sinkbase: () => {
        carcass(0.6, C.wood, 0.1);
        for (let i = 0; i < 2; i++) shaker(face, -hw + 0.004 + i * hw, hw - 0.008, 0.115, 0.59, C.wood, C.brass, i ? 'right' : 'left');
        box(-hw + 0.04, -front + 0.06, w - 0.08, h - 0.06, 0.6, 0.66, C.white); // the farmhouse sink, its apron proud of the doors
        box(-hw + 0.04, front - 0.05, w - 0.08, 0.06, 0.6, 0.9, C.white);
        for (const x of [-hw + 0.04, hw - 0.08]) box(x, -front + 0.06, 0.04, h - 0.11, 0.66, 0.9, C.white);
        box(-hw + 0.04, -front + 0.06, w - 0.08, 0.1, 0.66, 0.9, C.white);
        box(-hw, -front, w, 0.06, 0.6, 0.9, C.marble);
        for (const x of [-hw, hw - 0.04]) box(x, -front, 0.04, h, 0.6, 0.9, C.marble);
        pole(0, -front + 0.09, 0.016, 0.9, 1.22, C.brass); // the gooseneck tap
        box(-0.012, -front + 0.09, 0.024, 0.18, 1.2, 1.224, C.brass);
        pole(0, -front + 0.27, 0.012, 1.13, 1.2, C.brass);
        for (const x of [-0.11, 0.11]) pole(x, -front + 0.09, 0.014, 0.9, 0.97, C.brass);
      },
      hobbase: () => {
        drawers(0.86, 3, 1, C.wood, 0.1);
        box(-hw, -front, w, h, 0.86, 0.9, C.marble);
        const bw = Math.min(w - 0.08, 0.76);
        box(-bw / 2, -front + 0.08, bw, h - 0.16, 0.9, 0.912, C.metal);
        for (const [x, y, r] of [[-0.32, -0.2, 0.07], [0.32, -0.2, 0.06], [-0.32, 0.2, 0.055], [0.32, 0.2, 0.07], [0, 0, 0.085]]) {
          round(x * bw, y * h, r, r, 0.912, 0.925, C.black);
          box(x * bw - r, y * h - 0.007, 2 * r, 0.014, 0.925, 0.94, C.black);
          box(x * bw - 0.007, y * h - r, 0.014, 2 * r, 0.925, 0.94, C.black);
        }
        for (let i = 0; i < 5; i++) round(-bw * 0.36 + i * bw * 0.18, front - 0.1, 0.016, 0.016, 0.912, 0.945, C.brass);
      },
      waterfall: () => {
        // marble falls to the floor at both ends; oak doors to the cooking side, stools tuck under the other
        const over = Math.min(0.32, h * 0.3), deep = h - over, inner = w - 0.1, n = Math.max(2, Math.round(inner / 0.6)), each = inner / n;
        for (const x of [-hw, hw - 0.05]) box(x, -front, 0.05, h, 0, 0.9, C.marble);
        box(-hw, -front, w, h, 0.85, 0.9, C.marble);
        box(-hw + 0.05, -front + 0.05, inner, deep - 0.05, 0.08, 0.85, C.wood);
        box(-hw + 0.08, -front + 0.09, inner - 0.06, deep - 0.12, 0, 0.08, C.wood);
        for (let i = 0; i < n; i++) shaker((u, uw, out, thick, y0, y1, c, o) => box(u, -front + 0.05 - out - thick, uw, thick, y0, y1, c, o),
          -hw + 0.05 + i * each + 0.004, each - 0.008, 0.1, 0.835, C.wood, C.brass, i % 2 ? 'left' : 'right');
        for (let x = -hw + 0.09; x < hw - 0.09; x += 0.075) box(x, -front + deep, 0.04, 0.018, 0.08, 0.85, C.wood); // oak slats behind the stools
        box(-hw * 0.45, -front + 0.18, 0.5, 0.36, 0.9, 0.904, C.metal); // the sink set into the top
        box(-hw * 0.45 + 0.03, -front + 0.21, 0.44, 0.3, 0.904, 0.906, C.grey);
        pole(-hw * 0.45 + 0.25, -front + 0.59, 0.015, 0.9, 1.22, C.brass);
        box(-hw * 0.45 + 0.238, -front + 0.4, 0.024, 0.19, 1.2, 1.222, C.brass);
      },
      oakhood: () => {
        const t = high(0.95);
        for (const x of [-hw, hw - 0.06]) box(x, -front, 0.06, h, 0, 0.1, C.wood); // an oak rim round the liner
        box(-hw + 0.06, front - 0.06, w - 0.12, 0.06, 0, 0.1, C.wood);
        box(-hw + 0.06, -front, w - 0.12, h - 0.06, 0.07, 0.1, '#b9bcbe');
        const K = typeof module !== 'undefined' && module.exports ? require('./kitchen.js') : root.Kitchen;
        K.insert((x0, y0, x1, y1, lo, hi, c, o) => box(x0, y0, x1 - x0, y1 - y0, lo, hi, c, o), round, -hw + 0.06, -front + 0.02, hw - 0.06, front - 0.06, 0.07);
        box(-hw + 0.01, -front, w - 0.02, h - 0.01, 0.1, 0.16, C.frame);
        // a plaster hood: one smooth slope up from the oak lip to the chimney
        const end = (y, hi) => ({ ...k.at(0, y), lo: k.base + 0.16, hi: k.base + hi });
        b3.beam(end(-front, 0.66), end(front - 0.01, 0.26), w - 0.04, C.wall);
        box(-w * 0.34, -front, w * 0.68, h * 0.55, 0.4, t, C.wall);
      },
      oakshelves: () => {
        const levels = spread(el, 0, 0.38, 1);
        for (const y of levels) {
          box(-hw, -front, w, h, y, y + 0.04, C.wood);
          for (const x of [-hw + 0.08, hw - 0.1]) { box(x, -front, 0.016, 0.016, y - 0.12, y, C.brass); box(x, -front, 0.016, h - 0.05, y - 0.016, y, C.brass); }
        }
        levels.forEach((y, i) => decor(-hw + 0.02, w - 0.04, y + 0.04, h, i + 1 < levels.length ? Math.min(0.34, levels[i + 1] - y - 0.17) : 0.34, 2 + i * 4));
      },
      /* ---------- tall pantry cabinets ---------- */
      /* ---------- kitchen parts added on their own ---------- */
      splashtile: () => { // white subway tiles in a running bond, grout showing between
        const t = high(0.4572) + rise, rows = Math.max(1, Math.round(t / 0.077)), tall = t / rows;
        splash(-hw, -front, w, skin * 0.5, 0, t, C.grey);
        for (let r = 0; r < rows; r++) for (let x = -hw - (r % 2) * 0.076; x < hw - 0.004; x += 0.152) {
          const a = Math.max(-hw, x), b = Math.min(hw, x + 0.149);
          if (b - a > 0.01) splash(a, -front + skin * 0.5, b - a, skin * 0.5, r * tall, r * tall + tall - 0.003, C.white);
        }
      },
      splashvert: () => { // narrow handmade tiles stood upright in straight columns, each a little its own ivory
        const t = high(0.4572) + rise, rows = Math.max(1, Math.round(t / 0.155)), tall = t / rows, shades = ['#efe8d8', '#e9e1ce', '#f3eee1', '#ece4d3'];
        const n = Math.max(1, Math.round(w / 0.055)), wide = w / n;
        splash(-hw, -front, w, skin * 0.5, 0, t, C.grey);
        for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) splash(-hw + i * wide, -front + skin * 0.5, wide - 0.003, skin * 0.5, r * tall, r * tall + tall - 0.003, shades[(i * 5 + r * 3 + (i >> 2)) % 4], { mat: 'gloss' });
      },
      splashslab: () => splash(-hw, -front, w, skin, 0, high(0.4572) + rise, C.marble),
      splashzellige: () => { // small square glazed tiles, each a slightly different shade
        const t = high(0.4572) + rise, rows = Math.max(1, Math.round(t / 0.1)), tall = t / rows, shades = ['#eee8dc', '#e6dfd0', '#f2eee5', '#e9e1cf'];
        const n = Math.max(1, Math.round(w / 0.1)), wide = w / n;
        splash(-hw, -front, w, skin * 0.5, 0, t, C.grey);
        for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) splash(-hw + i * wide, -front + skin * 0.5, wide - 0.003, skin * 0.5 - ((i * 5 + r * 3) % 3) * 0.0005, r * tall, r * tall + tall - 0.003, shades[(i * 7 + r * 3) % 4], { mat: 'gloss' });
      },
      potfiller: () => { // a jointed tap on the wall over the range, folded out halfway
        const metal = (el.unit && el.unit.metal) === 'black' ? '#2b2b2c' : '#b28a4a', z = 0.06;
        round(0, -front + 0.006, 0.026, 0.006, z - 0.026, z + 0.026, metal);
        box(-0.008, -front, 0.016, 0.05, z - 0.008, z + 0.008, metal);
        box(-0.008, -front + 0.042, w * 0.42, 0.015, z - 0.007, z + 0.007, metal);
        round(w * 0.42 - 0.008, -front + 0.05, 0.012, 0.012, z - 0.018, z + 0.042, metal);
        box(w * 0.42 - 0.008 - w * 0.3, -front + 0.042, w * 0.3, 0.015, z + 0.028, z + 0.042, metal);
        pole(w * 0.12, -front + 0.05, 0.009, z - 0.05, z + 0.035, metal);
        box(0.012, -front + 0.026, 0.008, 0.038, z - 0.004, z + 0.004, metal);
      },
      chimneyhood: () => { // a stainless canopy with its duct running up
        const t = high(0.9144);
        box(-hw, -front, w, h, 0, 0.06, C.metal);
        const end = (y, hi) => ({ ...k.at(0, y), lo: k.base + 0.06, hi: k.base + hi });
        b3.beam(end(-front, 0.3), end(front, 0.07), w, C.metal);
        box(-w * 0.17, -front, w * 0.34, h * 0.55, 0.22, t, C.metal);
        for (const x of [-0.09, 0, 0.09]) box(x - 0.012, front, 0.024, 0.006, 0.018, 0.042, C.black);
      },
      kitchentap: () => { // a gooseneck tap with a side lever
        pole(0, -front + 0.05, 0.028, 0, 0.02, C.brass);
        pole(0, -front + 0.05, 0.015, 0.02, 0.3, C.brass);
        for (let i = 0; i < 8; i++) { const p = (j) => { const q = Math.PI * (1 - j / 8); return [-front + 0.135 + Math.cos(q) * 0.085, 0.3 + Math.sin(q) * 0.075]; }; const [y0, z0] = p(i), [y1, z1] = p(i + 1); bar(0, y0, z0, 0, y1, z1, 0.024, 0.024, C.brass); }
        pole(0, -front + 0.22, 0.015, 0.23, 0.305, C.brass);
        box(0.016, -front + 0.042, 0.06, 0.016, 0.09, 0.106, C.brass);
      },
      worktopslab: () => box(-hw, -front, w, h, 0, high(0.04), C.marble),
      soffit: () => { // the boxed-down strip of ceiling over wall cabinets
        box(-hw, -front, w, h, 0, high(0.3), C.wall);
      },
      underlight: () => { // a slim light strip under the wall cabinets
        box(-hw, -front, w, h, 0.012, high(0.025), C.metal);
        box(-hw + 0.01, -front + 0.008, w - 0.02, h - 0.016, 0, 0.012, C.pillow);
      },
      outlet: () => {
        const t = high(0.115);
        box(-hw, -front, w, h, 0, t, C.white);
        for (const x of [-w * 0.22, w * 0.22]) for (const dx of [-0.008, 0.006]) box(x + dx, front, 0.003, 0.003, t * 0.42, t * 0.62, C.black);
      },
      slatwall: () => { // upright slats on a backing board, floor to ceiling
        const t = high(2.4), c = el.fill || (el.item && /green/i.test(el.item) ? '#4c5650' : C.wood);
        box(-hw, -front, w, h * 0.45, 0, t, c === C.wood ? C.darkwood : '#3c453f');
        const n = Math.max(2, Math.round(w / 0.085)), each = w / n;
        for (let i = 0; i < n; i++) box(-hw + i * each + each * 0.16, -front + h * 0.45, each * 0.68, h * 0.55, 0, t, c);
      },
      reededcab: () => { // black frames, reeded glass doors, crockery on shelves against oak
        const t = high(0.95);
        box(-hw, -front, w, 0.02, 0, t, C.wood);
        for (const x of [-hw, hw - 0.022]) box(x, -front, 0.022, h, 0, t, C.black);
        for (const y of [0, t - 0.022]) box(-hw, -front, w, h, y, y + 0.022, C.black);
        for (const y of [t * 0.34, t * 0.66]) box(-hw + 0.02, -front + 0.02, w - 0.04, h - 0.05, y, y + 0.012, C.black);
        for (const [k, y] of [0.022, t * 0.34 + 0.012, t * 0.66 + 0.012].entries()) {
          for (let x = -hw + 0.09, i = 0; x < hw - 0.07; x += 0.13, i++) round(x, -0.02, 0.045, 0.045, y, y + 0.07 + ((i + k) % 3) * 0.035, C.white);
        }
        const doors_ = Math.max(1, Math.round(w / 0.42)), dw = w / doors_;
        for (let i = 0; i <= doors_; i++) box(Math.min(hw - 0.018, -hw + i * dw - 0.009 * (i ? 1 : 0)), front - 0.018, 0.018, 0.018, 0, t, C.black);
        for (let x = -hw + 0.03; x < hw - 0.03; x += 0.028) box(x, front - 0.01, 0.012, 0.006, 0.022, t - 0.022, C.glass, { alpha: 0.3 }); // the reeds
      },
      blacktap: () => {
        pole(0, -front + 0.04, 0.016, 0, 0.36, C.black);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, b = ((i + 1) / 6) * Math.PI; box(-0.012, -front + 0.04 + (0.07 - Math.cos(a) * 0.07), 0.024, 0.07 * (Math.cos(a) - Math.cos(b)) + 0.006, 0.35 + Math.sin(a) * 0.06, 0.372 + Math.sin(b) * 0.06, C.black); }
        pole(0, -front + 0.18, 0.015, 0.25, 0.36, C.black);
        box(0.014, -front + 0.032, 0.06, 0.016, 0.07, 0.084, C.black);
      },
      branchlight: () => { // a black branching chandelier with cupped shades
        const t = high(1.2), mid = 0.35;
        pole(0, 0, 0.012, mid, t - 0.02, C.black);
        round(0, 0, 0.07, 0.07, t - 0.02, t, C.black);
        for (const [x, y, z] of [[-0.95, -0.35, 0.62], [-0.55, 0.55, 0.16], [0.95, 0.25, 0.55], [0.5, -0.6, 0.2], [0.05, 0.75, 0.02]]) {
          const p = at(x * hw * 0.8, y * front * 0.8);
          k.b3.beam({ ...at(0, 0), lo: k.base + mid - 0.008, hi: k.base + mid + 0.008 }, { ...p, lo: k.base + z - 0.008, hi: k.base + z + 0.008 }, 0.016, C.black);
          for (let i = 0; i < 4; i++) round(x * hw * 0.8, y * front * 0.8, 0.09 - i * 0.018, 0.09 - i * 0.018, z + i * 0.022, z + (i + 1) * 0.022, C.black);
          round(x * hw * 0.8, y * front * 0.8, 0.028, 0.028, z - 0.03, z, C.pillow);
        }
      },
      wishchair: () => { // a black dining chair with splayed legs and a curved back rail
        const d = Math.min(hw, front) * 0.82;
        for (const x of [-d, d]) { pole(x, d, 0.02, 0, 0.44, C.black); pole(x, -d, 0.02, 0, 0.74, C.black); }
        box(-d - 0.02, -d, 2 * d + 0.04, 2 * d + 0.02, 0.43, 0.47, C.black);
        const n = 8;
        for (let i = 0; i < n; i++) {
          const x0 = -d - 0.02 + ((2 * d + 0.04) * i) / n, bend = Math.sin(((i + 0.5) / n) * Math.PI) * 0.07;
          box(x0, -d - 0.03 - bend, (2 * d + 0.04) / n + 0.004, 0.032, 0.68, 0.76, C.black);
        }
      },
      pedtable: () => { // a round top on a ribbed drum
        const t = high(0.4), c = el.item && /white/i.test(el.item) ? C.white : C.wood;
        round(0, 0, hw, front, t - 0.035, t, c);
        round(0, 0, hw * 0.46, front * 0.46, 0, t - 0.035, c);
        for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; box(Math.cos(a) * hw * 0.465 - 0.006, Math.sin(a) * front * 0.465 - 0.006, 0.012, 0.012, 0.005, t - 0.04, c); }
      },
      floorvoid: () => { // a guard rail round an opening in the floor
        for (const [x, y, lw, ld] of [[-hw, -front, w, 0], [-hw, front, w, 0], [-hw, -front, 0, h], [hw, -front, 0, h]]) {
          const n = Math.max(1, Math.ceil((lw + ld) / 0.11)); // gaps under 100 mm, as code asks of a guard
          for (let i = 0; i <= n; i++) pole(x + (lw * i) / n, y + (ld * i) / n, i % n ? 0.008 : 0.03, 0, i % n ? 0.95 : 1.02, i % n ? C.black : C.wood);
          box(x - 0.03, y - 0.03, lw + 0.06, ld + 0.06, 0.95, 1, C.wood);
        }
      },
      floorhole: () => { // just the trim round an opening
        for (const [x, y, bw, bd] of [[-hw, -front, w, 0.04], [-hw, front - 0.04, w, 0.04], [-hw, -front, 0.04, h], [hw - 0.04, -front, 0.04, h]]) box(x, y, bw, bd, 0, 0.004, C.wood);
      },
      charcoalrug: () => { box(-hw, -front, w, h, 0, 0.018, C.charcoal); },
      waverug: () => { box(-hw, -front, w, h, 0, 0.016, C.moss); },
      niche: () => { // a plaster recess with an arched top and oak shelves
        const t = high(2.2), side = Math.min(0.12, w * 0.14), span = w - side * 2;
        const rise = Math.min(span / 2, t * 0.3), spring = t - 0.14 - rise;
        const y = (s) => spring + rise * Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2));
        box(-hw, -front, w, 0.02, 0, t, C.grey); // the shadowed back
        for (const x of [-hw, hw - side]) box(x, -front, side, h, 0, t, C.wall);
        box(-hw + side, -front, span, h, 0, 0.09, C.wall);
        for (let i = 0; i < 24; i++) {
          const end = (s) => ({ ...k.at(-hw + side + span * s, 0), lo: k.base + y(s), hi: k.base + t });
          b3.beam(end(i / 24), end((i + 1) / 24), h, C.wall);
        }
        const levels = [0.55, 0.95, 1.35].filter((z) => z < spring);
        for (const [i, z] of levels.entries()) {
          box(-hw + side, -front + 0.02, span, h - 0.04, z, z + 0.035, C.wood);
          decor(-hw + side + 0.01, span - 0.02, z + 0.035, h, 0.36, i * 2 + 1);
        }
      },
      larder4: () => {
        const t = high(2.2), mid = t * 0.6;
        box(-hw + 0.02, -front, w - 0.04, h - 0.06, 0, 0.09, C.wood);
        box(-hw, -front, w, h - 0.025, 0.09, t, C.wood);
        for (let i = 0; i < 2; i++) {
          shaker(face, -hw + 0.004 + i * hw, hw - 0.008, 0.1, mid - 0.004, C.wood, C.brass, i ? 'right' : 'left');
          shaker(face, -hw + 0.004 + i * hw, hw - 0.008, mid + 0.004, t - 0.01, C.wood, C.brass, i ? 'right' : 'left');
        }
        crown(t);
      },
      openlarder: () => {
        const t = high(2.2);
        stocked(-hw, w / 2, t);
        // the left door stands open, square to the cabinet; the right one is shut
        shaker((u, uw, out, thick, y0, y1, c, o) => box(-hw + 0.012 - out - thick, front - 0.025 + u, thick, uw, y0, y1, c, o),
          0, w / 2 - 0.006, 0.1, t - 0.01, C.wood, C.brass, 'right');
        box(0, -front, hw, h - 0.025, 0.09, t, C.wood);
        shaker(face, 0.004, hw - 0.008, 0.1, t - 0.01, C.wood, C.brass, 'left');
        box(-hw + 0.02, -front, w - 0.04, h - 0.06, 0, 0.09, C.wood);
        crown(t);
      },
      larderwall: () => {
        const t = high(2.4), n = Math.max(3, Math.round(w / 0.6)), each = w / n, mid = t - 0.48;
        box(-hw + 0.02, -front, w - 0.04, h - 0.06, 0, 0.09, C.wood);
        for (let i = 0; i < n; i++) {
          const x = -hw + i * each, hinge = i % 2 ? 'left' : 'right';
          if (i === 1) stocked(x, each, mid);
          else {
            box(x, -front, each, h - 0.025, 0.09, mid, C.wood);
            shaker(face, x + 0.004, each - 0.008, 0.1, mid - 0.004, C.wood, C.brass, hinge);
          }
          box(x, -front, each, h - 0.025, mid, t, C.wood);
          shaker(face, x + 0.004, each - 0.008, mid + 0.004, t - 0.01, C.wood, C.brass, 'none');
        }
        crown(t);
      },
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
      microwave: () => { // to the size and finish chosen, with its door, window and keys
        const m = el.unit && el.unit.mw;
        const world = (px, py, z) => { const q = at(px, py); return [q.x, base + z, q.y]; };
        Appliances.stand(b3, Appliances.make('counter', w, high(0.32), h - 0.03, (m && m.finish) || 'steel', { dial: !!(m && m.dial), bar: !!(m && m.bar), open: opening() }), world, 0, front - 0.02, 1, 0);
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
      trashpull: () => { // a base cabinet with one tall front and its bar pull, under the counter
        drawers(0.86, 1);
        box(-hw, -front, w, h + 0.02, 0.86, 0.9, C.marble);
      },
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
        const g = k.group, deep = d - 0.022; // the carcass, with its fronts standing proud of it
        /* Drawers over doors along the face of one run, from a to b. `place` puts a box against that face. */
        const fronts = (place, a, b) => {
          const count = Math.max(1, Math.round((b - a) / 0.5)), each = (b - a) / count;
          for (let i = 0; i < count; i++) {
            shaker(place, a + each * i + 0.004, each - 0.008, t - 0.2, t - 0.015, C.wood, C.brass, 'drawer');
            shaker(place, a + each * i + 0.004, each - 0.008, 0.1, t - 0.21, C.wood, C.brass, i % 2 ? 'left' : 'right');
          }
        };
        g('back', () => {
          box(-hw + d, -front, w - 2 * d, deep, 0, t, C.wood);
          fronts((u, uw, out, thick, y0, y1, c, o) => box(u, -front + deep + out, uw, thick, y0, y1, c, o), -hw + d, hw - d);
        });
        g('left', () => {
          box(-hw, -front, deep, h, 0, t, C.wood);
          fronts((u, uw, out, thick, y0, y1, c, o) => box(-hw + deep + out, u, thick, uw, y0, y1, c, o), -front + d, front);
        });
        g('right', () => {
          box(hw - deep, -front, deep, h, 0, t, C.wood);
          fronts((u, uw, out, thick, y0, y1, c, o) => box(hw - deep - out - thick, u, thick, uw, y0, y1, c, o), -front + d, front);
        });
        g('top', () => { box(-hw, -front, w, d, t, t + 0.03, C.marble); box(-hw, -front + d, d, h - d, t, t + 0.03, C.marble); box(hw - d, -front + d, d, h - d, t, t + 0.03, C.marble); });
      },
      bar: () => {
        const bar = h * 0.45;
        box(-hw, -front, w, bar, 0, top - 0.04, C.wood); box(-hw - 0.02, -front, w + 0.04, bar + 0.05, top - 0.04, top, C.marble);
        for (let i = 0, m = Math.max(2, Math.round(w / 0.55)); i < m; i++) shaker((u, uw, out, thick, y0, y1, c, o) => box(u, -front + bar + out, uw, thick, y0, y1, c, o),
          -hw + (w / m) * i + 0.01, w / m - 0.02, 0.1, top - 0.08, C.wood, C.brass, 'none');
        const n = Math.max(2, Math.round(w / 0.6));
        for (let i = 0; i < n; i++) {
          const x = -hw + (w / n) * (i + 0.5);
          pole(x, front - 0.2, 0.025, 0, 0.62, C.metal); round(x, front - 0.2, 0.17, 0.17, 0.62, 0.69, C.black); round(x, front - 0.2, 0.15, 0.15, 0.69, 0.72, C.fabric);
        }
      },
      stool: () => { // an upholstered seat with a low back on black legs, with a foot rail
        const r = rad * 0.82, d = r * 0.68;
        for (const x of [-d, d]) for (const y of [-d, d]) pole(x, y, 0.014, 0, top - 0.07, C.black);
        for (const y of [-d, d]) box(-d, y - 0.008, d * 2, 0.016, 0.22, 0.236, C.black);
        for (const x of [-d, d]) box(x - 0.008, -d, 0.016, d * 2, 0.22, 0.236, C.black);
        round(0, 0, r, r, top - 0.07, top - 0.03, C.black);
        round(0, 0, r * 0.97, r * 0.97, top - 0.03, top + 0.03, C.fabric);
        for (const x of [-d, d]) pole(x, -d, 0.012, top, top + 0.18, C.black);
        box(-r * 0.85, -r * 0.82, r * 1.7, 0.045, top + 0.12, top + 0.27, C.fabric);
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
          for (let y = 0, row = 0; y < tall - 0.1; y += 0.38, row++) {
            box(x0 + 0.025, -front + 0.012, side - 0.05, h - 0.012, y, y + 0.022, C.wood);
            if (row) decor(x0 + 0.03, side - 0.06, y + 0.022, h, Math.min(0.35, tall - y - 0.06), row * 2 + (x0 > 0 ? 1 : 0));
          }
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
      beanbag: () => { // a slumped sack: wide at the floor, pinched in, with a dented seat and a raised back
        const rings = [[0.86, 0, 0.06], [0.98, 0.06, 0.14], [1, 0.14, 0.22], [0.93, 0.22, 0.3], [0.8, 0.3, 0.37]];
        for (const [r, z0, z1] of rings) round(0, 0, rad * r, rad * r, z0, z1, C.fabric);
        for (const [r, z0, z1, dy] of [[0.6, 0.37, 0.47, 0.34], [0.46, 0.47, 0.56, 0.44], [0.28, 0.56, 0.62, 0.52]]) round(0, -rad * dy, rad * r, rad * r * 0.62, z0, z1, C.fabric);
      },
      mirror: () => { box(-hw, -front, w, h, 0, 0.04, C.darkwood); box(-0.02, -0.02, 0.04, 0.04, 0, 0.2, C.darkwood); box(-hw, -0.02, w, 0.04, 0.1, top, C.darkwood); box(-hw + 0.04, 0.02, w - 0.08, 0.005, 0.14, top - 0.04, PANE, { alpha: 0.95 }); },
      valet: () => { box(-hw, -front, w, h, 0, 0.03, C.darkwood); pole(0, 0, 0.012, 0.03, 1.0, C.darkwood); box(-hw * 0.7, -0.01, w * 0.7, 0.02, 1.0, 1.02, C.darkwood); box(-hw * 0.4, -0.01, w * 0.4, 0.02, 0.6, 0.62, C.darkwood); },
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
      doorbell: () => { // a slim video doorbell: camera eye above, ringed button below
        const z = hung(1.2);
        box(-0.032, -front, 0.064, 0.022, z, z + 0.15, C.black);
        box(-0.016, -front + 0.022, 0.032, 0.006, z + 0.1, z + 0.132, '#5d6b78');
        box(-0.019, -front + 0.022, 0.038, 0.004, z + 0.024, z + 0.062, C.metal);
        box(-0.011, -front + 0.026, 0.022, 0.003, z + 0.032, z + 0.054, C.white);
      },
      camera: () => { // a bullet camera on a short bracket, angled out from the wall
        const z = hung(2.4);
        box(-0.045, -front, 0.09, 0.02, z, z + 0.1, C.white);
        box(-0.012, -front + 0.02, 0.024, 0.06, z + 0.038, z + 0.062, C.white);
        bar(0, -front + 0.07, z + 0.055, 0, -front + 0.21, z + 0.025, 0.075, 0.075, C.white);
        bar(0, -front + 0.21, z + 0.025, 0, -front + 0.216, z + 0.024, 0.05, 0.05, C.black);
      },
      flood: () => box(-hw, -front, w, h, hung(2.6), hung(2.6) + 0.18, C.black),

      /* ---------- bathroom ---------- */
      bidet: () => { box(-hw * 0.9, -front, w * 0.9, h * 0.2, 0, 0.4, C.white); round(0, h * 0.1, w * 0.4, h * 0.38, 0, 0.4, C.white); round(0, h * 0.1, w * 0.3, h * 0.28, 0.4, 0.42, C.black); box(-0.02, -front, 0.04, 0.05, 0.4, 0.5, C.metal); },
      urinal: () => { // a china bowl on the wall: a tall back, side cheeks, a lipped basin and the flush pipe
        const y = hung(0.45), half = (rx, ry) => [[-rx, -front + 0.05], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI - (i / 12) * Math.PI; return [Math.cos(a) * rx, -front + 0.05 + Math.sin(a) * ry]; })];
        const deep = h - 0.05;
        box(-hw, -front, w, 0.05, y + 0.08, y + 0.72, C.white);
        poly(half(hw * 0.45, deep * 0.5), y, y + 0.08, C.white);
        poly(half(hw * 0.68, deep * 0.75), y + 0.08, y + 0.16, C.white);
        poly(half(hw * 0.9, deep), y + 0.16, y + 0.24, C.white);
        round(0, -front + 0.05 + deep * 0.45, hw * 0.55, deep * 0.3, y + 0.24, y + 0.245, C.grey);
        for (const x of [-hw * 0.9, hw * 0.9 - 0.045]) for (const face of [x, x + 0.045]) b3.quad([[face, -front + 0.05, y + 0.24], [face, -front + 0.05 + deep * 0.6, y + 0.24], [face, -front + 0.05 + deep * 0.18, y + 0.62], [face, -front + 0.05, y + 0.66]].map(([px, py, pz]) => { const q = at(px, py); return [q.x, base + pz, q.y]; }), C.white, 1, true);
        pole(0, -front + 0.08, 0.016, y + 0.72, y + 0.95, C.metal);
        round(0, -front + 0.08, 0.035, 0.035, y + 0.86, y + 0.93, C.metal);
      },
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
      tankless: () => { box(-hw, -front, w, h, 0, 0.7, C.white); box(-0.08, front - 0.005, 0.16, 0.01, 0.12, 0.2, C.black); pole(-w * 0.25, 0, 0.05, 0.7, 1.0, C.metal); },
      hrv: () => { box(-hw, -front, w, h, 0, 0.45, C.metal); for (const x of [-w * 0.28, w * 0.28]) for (const y of [-h * 0.2, h * 0.2]) pole(x, y, 0.07, 0.45, 0.7, C.grey); },
      shutoff: () => { box(-0.02, -front, 0.04, 0.04, -0.3, 0.3, C.metal); round(0, -front + 0.09, 0.08, 0.02, -0.01, 0.01, C.black); },
      sump: () => { round(0, 0, rad, rad, 0, 0.02, C.grey); round(0, 0, rad * 0.8, rad * 0.8, 0.02, 0.04, C.black); },
      ironing: () => { // a padded board with a pointed nose, crossed legs and an iron rest
        const d = h * 0.42;
        poly([[-hw, 0], [-hw + w * 0.2, -d], [hw - 0.16, -d], [hw - 0.16, d], [-hw + w * 0.2, d]], 0.86, 0.9, C.fabric);
        box(hw - 0.16, -d, 0.16, d * 2, 0.865, 0.885, C.metal);
        for (const side of [-1, 1]) bar(side * -hw * 0.6, side * d * 0.45, 0.02, side * hw * 0.55, side * d * 0.45, 0.86, 0.028, 0.034, C.metal);
        for (const x of [-hw * 0.6, hw * 0.55]) box(x - 0.02, -h * 0.4, 0.04, h * 0.8, 0, 0.025, C.metal);
        box(-hw * 0.55, -0.02, w * 0.55, 0.04, 0.74, 0.86, C.metal);
      },
      dryrack: () => { // a folding airer: two wings of rails with washing hung over some of them
        const t = Math.max(0.9, top);
        for (const x of [-hw, hw - 0.022]) {
          for (const side of [-1, 1]) bar(x + 0.011, side * front * 0.95, 0.012, x + 0.011, -side * front * 0.55, t * 0.9, 0.022, 0.028, C.metal);
          box(x, -front, 0.022, h, t - 0.03, t, C.metal);
        }
        for (let y = -front; y <= front - 0.02; y += (h - 0.02) / 5) box(-hw, y, w, 0.014, t - 0.02, t - 0.006, C.metal);
        box(-hw * 0.75, -front - 0.006, w * 0.32, 0.026, t - 0.5, t + 0.004, C.fabric);
        box(hw * 0.12, -0.014, w * 0.26, 0.026, t - 0.36, t + 0.004, C.white);
        box(hw * 0.3, front - 0.02, w * 0.26, 0.026, t - 0.44, t + 0.004, C.pillow);
      },
      vacuum: () => { // an upright: floor head, body with a clear bin, and a looped handle
        box(-hw, -front, w, h * 0.45, 0, 0.09, C.black);
        box(-hw * 0.85, -front + 0.01, w * 0.85, h * 0.36, 0.09, 0.11, C.metal);
        pole(0, -front * 0.2, 0.025, 0.09, 0.3, C.black);
        round(0, 0, rad * 0.55, rad * 0.45, 0.28, 0.42, C.pot);
        round(0, 0, rad * 0.5, rad * 0.42, 0.42, 0.66, C.glass, { alpha: 0.55 });
        round(0, 0, rad * 0.55, rad * 0.45, 0.66, 0.74, C.pot);
        pole(0, front * 0.15, 0.016, 0.74, 1.06, C.metal);
        for (const x of [-0.07, 0.05]) box(x, front * 0.15 - 0.014, 0.02, 0.028, 1.0, 1.16, C.black);
        box(-0.07, front * 0.15 - 0.016, 0.14, 0.032, 1.14, 1.18, C.black);
      },
      printer: () => { // a desktop printer: paper tray at the back, output slot and a small screen
        box(-hw, -front + 0.06, w, h - 0.12, 0, 0.2, C.white);
        box(-hw + 0.02, -front + 0.08, w - 0.04, h - 0.18, 0.2, 0.24, '#c9c8c4');
        box(-hw * 0.6, -front, w * 0.6, 0.03, 0.14, 0.38, '#c9c8c4');
        box(-hw * 0.52, -front + 0.03, w * 0.52, 0.006, 0.2, 0.36, C.white);
        box(-hw * 0.62, front - 0.07, w * 0.62, 0.012, 0.05, 0.1, C.black);
        box(-hw * 0.5, front - 0.07, w * 0.5, 0.07, 0.035, 0.05, C.grey);
        box(-hw * 0.45, front - 0.05, w * 0.45, 0.04, 0.05, 0.053, C.white);
        box(hw * 0.35, front - 0.075, w * 0.22, 0.018, 0.12, 0.17, C.black);
      },
      copier: () => { // a floor copier: paper drawers, output well, scanner lid and a tilted panel
        const t = Math.max(1, top);
        box(-hw, -front, w * 0.82, h - 0.02, 0.04, 0.55, C.white);
        for (let i = 0; i < 3; i++) { box(-hw + 0.015, front - 0.03, w * 0.82 - 0.03, 0.016, 0.07 + i * 0.16, 0.21 + i * 0.16, C.grey); box(-hw * 0.3, front - 0.016, w * 0.18, 0.012, 0.16 + i * 0.16, 0.18 + i * 0.16, C.black); }
        for (const x of [-hw, -hw + w * 0.82 - 0.06]) for (const y of [-front, front - 0.08]) box(x, y, 0.06, 0.06, 0, 0.04, C.black);
        box(-hw, -front, w * 0.82, h * 0.35, 0.55, t - 0.22, C.white);
        box(-hw, -front, w * 0.08, h - 0.02, 0.55, t - 0.22, C.white);
        box(-hw + w * 0.1, -front + h * 0.35, w * 0.64, h * 0.5, 0.56, 0.575, C.pillow);
        box(-hw, -front, w * 0.82, h - 0.02, t - 0.22, t - 0.1, C.white);
        box(-hw + 0.01, -front, w * 0.8, h * 0.82, t - 0.1, t - 0.04, '#c9c8c4');
        box(-hw + 0.01, -front, w * 0.8, h * 0.82, t - 0.04, t, C.white);
        box(-hw + w * 0.82, -front + h * 0.25, w * 0.18, h * 0.5, 0.55, 0.57, C.grey);
        box(-hw + w * 0.82, -front + h * 0.25, 0.03, h * 0.5, 0.57, t - 0.22, C.white);
        box(hw * 0.15, front - 0.1, w * 0.32, 0.1, t - 0.16, t - 0.09, C.black);
      },
      safe: () => { box(-hw, -front, w, h, 0, 0.6, C.black); box(-hw + 0.04, front - 0.02, w - 0.08, 0.02, 0.04, 0.56, C.metal); round(0, front - 0.03, 0.04, 0.012, 0.26, 0.34, C.black); },
      watercooler: () => { box(-hw, -front, w, h, 0, 1.0, C.white); round(0, 0, w * 0.3, w * 0.3, 1.0, 1.45, C.water, { alpha: 0.5 }); },
      cubicle: () => {
        for (const [x, y, bw, bh] of [[-hw, -front, w, 0.05], [-hw, -front, 0.05, h], [hw - 0.05, -front, 0.05, h]]) box(x, y, bw, bh, 0, 1.4, C.grey);
        box(-hw + 0.05, -front + 0.05, w - 0.1, 0.6, 0.72, 0.76, C.wood);
      },
      panel: () => { // a grey breaker panel: main breaker at the top, two rows of breakers, and a door over them
        const z = hung(1.0), t = high(0.6), grey = '#9aa0a3', face = front - 0.022, share = opening();
        box(-hw, -front, w, h - 0.03, z, z + t, grey);
        if (share) {
          box(-hw + 0.025, face - 0.008, w - 0.05, 0.008, z + 0.025, z + t - 0.025, '#3b3e40'); // the cover inside
          box(-0.05, face, 0.1, 0.016, z + t - 0.11, z + t - 0.055, '#222324'); // the main breaker
          box(-0.035, face + 0.016, 0.07, 0.006, z + t - 0.092, z + t - 0.072, '#c9473a');
          for (let row = z + t - 0.15; row > z + 0.045; row -= 0.034) for (const s of [-1, 1]) {
            box(s < 0 ? -0.085 : 0.012, face, 0.073, 0.012, row, row + 0.028, '#232425');
            box(s < 0 ? -0.042 : 0.024, face + 0.012, 0.018, 0.008, row + 0.007, row + 0.021, '#55585a');
            box(s < 0 ? -0.135 : 0.1, face, 0.035, 0.002, row + 0.006, row + 0.022, C.white); // its label
          }
        }
        // the door, hinged at the left edge
        swung((u, uw, out, thick, lo, hi, c, o) => box(u, front - 0.014 + out, uw, thick, lo, hi, c, o), -hw + 0.01, hw - 0.01, 0.014, z + 0.01, z + t - 0.01, () => {
          box(-hw + 0.01, front - 0.014, w - 0.02, 0.014, z + 0.01, z + t - 0.01, '#a7adb0');
          box(hw - 0.06, front, 0.02, 0.008, z + t * 0.46, z + t * 0.54, '#5d6163');
        });
      },
      netcabinet: () => { // the home's internet hub: modem, switch and a patch panel in a shallow white cabinet
        const z = hung(1.0), t = high(0.45), face = front - 0.02;
        box(-hw, -front, w, 0.012, z, z + t, C.white);
        for (const x of [-hw, hw - 0.012]) box(x, -front, 0.012, h, z, z + t, C.white);
        for (const lo of [z, z + t - 0.012]) box(-hw, -front, w, h, lo, lo + 0.012, C.white);
        box(-hw + 0.04, -front + 0.012, w - 0.08, h - 0.04, z + t - 0.09, z + t - 0.05, '#2c2e30'); // patch panel
        for (let x = -hw + 0.055; x < hw - 0.07; x += 0.028) box(x, face - 0.008, 0.018, 0.004, z + t - 0.078, z + t - 0.062, '#c9c4b8');
        box(-hw + 0.05, -front + 0.012, w * 0.45, h - 0.04, z + 0.19, z + 0.235, '#e8e6e0'); // switch
        for (let i = 0; i < 5; i++) box(-hw + 0.07 + i * 0.022, face - 0.008, 0.008, 0.003, z + 0.208, z + 0.216, i % 2 ? '#e0a33a' : '#4f9a5a');
        box(hw - 0.13, -front + 0.012, 0.07, h - 0.05, z + 0.04, z + 0.19, '#26282a'); // modem
        for (let i = 0; i < 4; i++) box(hw - 0.105, face - 0.018, 0.008, 0.003, z + 0.07 + i * 0.022, z + 0.078 + i * 0.022, '#4f9a5a');
        for (const [a, c] of [[-0.11, '#3f74b5'], [-0.05, '#d9b23f'], [0.01, '#3f74b5']]) { box(a, face - 0.006, 0.007, 0.007, z + 0.235, z + t - 0.078, c); }
      },
      router: () => { // a wireless router with its two aerials and a row of lights
        const z = hung(0.75);
        box(-hw * 0.9, -front * 0.55, w * 0.9, h * 0.6, z, z + 0.038, C.white);
        for (let i = 0; i < 5; i++) box(-hw * 0.5 + i * w * 0.11, front * 0.05, 0.008, 0.006, z + 0.014, z + 0.022, i ? '#4f9a5a' : '#e0a33a');
        for (const x of [-hw * 0.78, hw * 0.78 - 0.012]) { box(x, -front * 0.55, 0.012, 0.012, z + 0.038, z + 0.17, C.white); box(x - 0.003, -front * 0.55 - 0.003, 0.018, 0.018, z + 0.038, z + 0.052, C.grey); }
      },
      evcharger: () => { box(-hw, -front, w, h, hung(0.9), hung(0.9) + 0.4, C.white); box(-hw * 0.4, front - 0.02, w * 0.4, 0.02, hung(0.9) + 0.1, hung(0.9) + 0.35, C.black); },
      mower: () => { box(-hw * 0.8, -front * 0.7, w * 0.8, h * 0.8, 0.1, 0.4, C.leaf); for (const [x, y] of [[-hw, -front], [hw - 0.06, -front], [-hw, front - 0.06], [hw - 0.06, front - 0.06]]) box(x, y, 0.06, 0.06, 0, 0.1, C.black); box(-hw * 0.8, -0.01, 0.02, 0.02, 0.4, 1.0, C.metal); box(-hw * 0.8, -front * 0.7, 0.02, h * 0.8, 1.0, 1.03, C.metal); },

      /* ---------- outdoors ---------- */
      lounger: () => { // a slatted frame, a long seat pad, a raised back and two wheels
        for (const x of [-hw + 0.02, hw - 0.07]) for (const y of [-front + 0.3, front - 0.12]) box(x, y, 0.05, 0.05, 0, 0.26, C.wood);
        for (const x of [-hw + 0.02, hw - 0.05]) box(x, -front + 0.05, 0.03, h - 0.1, 0.24, 0.3, C.wood);
        for (let y = -front + h * 0.34; y < front - 0.06; y += 0.09) box(-hw + 0.02, y, w - 0.04, 0.065, 0.28, 0.305, C.wood);
        box(-hw + 0.04, -front + h * 0.36, w - 0.08, h * 0.6, 0.305, 0.38, C.fabric);
        bar(0, -front + h * 0.37, 0.34, 0, -front + h * 0.07, 0.74, w - 0.08, 0.09, C.fabric);
        bar(0, -front + h * 0.15, 0.71, 0, -front + h * 0.08, 0.8, w - 0.24, 0.08, C.pillow);
        for (const x of [-hw - 0.012, hw - 0.033]) box(x, -front + 0.24, 0.045, 0.16, 0.02, 0.18, C.black);
      },
      porchswing: () => { // a slatted bench hung on chains from its own A-frame
        for (const x of [-hw, hw - 0.06]) {
          for (const side of [-1, 1]) bar(x + 0.03, side * (front - 0.04), 0.05, x + 0.03, side * 0.03, 1.92, 0.06, 0.1, C.darkwood);
          box(x, -front * 0.55, 0.06, h * 0.55, 0.9, 0.96, C.darkwood);
        }
        box(-hw, -0.045, w, 0.09, 1.9, 1.99, C.darkwood);
        const bx = hw - 0.16;
        for (let i = 0; i < 4; i++) box(-bx, -front + 0.2 + i * 0.11, bx * 2, 0.09, 0.45, 0.48, C.wood);
        for (const z of [0.55, 0.68, 0.81]) box(-bx, -front + 0.15, bx * 2, 0.035, z, z + 0.09, C.wood);
        for (const x of [-bx, bx - 0.05]) { box(x, -front + 0.14, 0.05, 0.05, 0.45, 0.93, C.wood); box(x, -front + 0.19, 0.05, 0.42, 0.66, 0.69, C.wood); box(x, -front + 0.56, 0.05, 0.05, 0.48, 0.66, C.wood); pole(x + 0.025, -front + 0.58, 0.008, 0.69, 1.9, C.metal); pole(x + 0.025, -front + 0.17, 0.008, 0.93, 1.9, C.metal); }
        box(-bx + 0.06, -front + 0.2, bx * 2 - 0.12, 0.4, 0.48, 0.55, C.fabric);
      },
      parasol: () => { // an eight-sided canopy rising to a finial, on a weighted base
        const eight = (r) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
        poly(eight(0.28), 0, 0.07, C.paving);
        pole(0, 0, 0.022, 0.07, 2.55, C.wood);
        const rim = eight(rad);
        rim.forEach(([x, y], i) => { const [x1, y1] = rim[(i + 1) % 8];
          facet([[x, y, 2.14], [x1, y1, 2.14], [0, 0, 2.54]], C.fabric);
          facet([[x, y, 2.07], [x1, y1, 2.07], [x1, y1, 2.14], [x, y, 2.14]], C.fabric);
          bar(0, 0, 2.3, x * 0.9, y * 0.9, 2.13, 0.015, 0.015, C.wood);
        });
        pole(0, 0, 0.035, 2.52, 2.62, C.wood);
      },
      grill: () => { legged(0.75, C.black); box(-hw, -front, w, h, 0.75, 0.95, C.black); box(-hw, -front, w, 0.04, 0.95, 1.1, C.black); box(-hw, front - 0.04, w, 0.03, 0.8, 0.84, C.metal); },
      firepit: () => { // a ring of cut stones round the ash, with logs laid across and a low flame
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + 0.025, b = ((i + 1) / 14) * Math.PI * 2 - 0.025, p = (q, r) => [Math.cos(q) * hw * r, Math.sin(q) * front * r];
          poly([p(a, 1), p(b, 1), p(b, 0.72), p(a, 0.72)], 0, i % 2 ? 0.28 : 0.31, C.paving);
        }
        round(0, 0, hw * 0.71, front * 0.71, 0, 0.04, C.black);
        for (let i = 0; i < 3; i++) {
          const a = i * 1.05 + 0.3, c = Math.cos(a), sn = Math.sin(a), L = rad * 0.55, t = rad * 0.09;
          poly([[-c * L + sn * t, -sn * L - c * t], [c * L + sn * t, sn * L - c * t], [c * L - sn * t, sn * L + c * t], [-c * L - sn * t, -sn * L + c * t]], 0.04 + i * 0.05, 0.11 + i * 0.05, C.darkwood);
        }
        for (const [x, y, r, z] of [[0, 0, 0.14, 0.36], [0.12, 0.08, 0.09, 0.3], [-0.11, -0.06, 0.08, 0.28]]) {
          round(x * rad * 2, y * rad * 2, rad * r, rad * r, 0.18, z, '#e8902f');
          round(x * rad * 2, y * rad * 2, rad * r * 0.5, rad * r * 0.5, z, z + 0.1, '#f4c04a');
        }
      },
      shed: () => { // boarded walls, a plank door with a window beside it, and a pitched roof
        const t = Math.max(1.9, top - 0.25), rise = 0.5;
        box(-hw, -front, w, h, 0, t, C.wood);
        for (let x = -hw + 0.3; x < hw - 0.1; x += 0.3) box(x, -front - 0.006, 0.012, h + 0.012, 0.02, t - 0.02, C.darkwood);
        box(-hw * 0.45, front, w * 0.3, 0.02, 0.02, 1.92, C.darkwood);
        box(-hw * 0.45 + 0.05, front + 0.02, w * 0.3 - 0.1, 0.008, 0.1, 1.85, C.wood);
        box(-hw * 0.45 + 0.08, front + 0.028, 0.03, 0.03, 0.95, 1.1, C.black);
        box(hw * 0.25, front, w * 0.26, 0.02, 1.0, 1.55, C.white);
        box(hw * 0.25 + 0.05, front + 0.02, w * 0.26 - 0.1, 0.006, 1.05, 1.5, C.glass, { alpha: 0.7 });
        const eave = front + 0.18, x0 = -hw - 0.12, x1 = hw + 0.12;
        for (const side of [-1, 1]) {
          facet([[x0, side * eave, t - 0.02], [x1, side * eave, t - 0.02], [x1, 0, t + rise + 0.03], [x0, 0, t + rise + 0.03]], C.darkwood);
          for (let i = 1; i < 6; i++) { const u = i / 6, y = side * eave * (1 - u), z = t - 0.02 + (rise + 0.05) * u; b3.stroke(...[x0, x1].map((x) => { const q = at(x, y); return [q.x, base + z + 0.004, q.y]; })); }
        }
        for (const x of [-hw, hw]) facet([[x, -front, t], [x, front, t], [x, 0, t + rise * front / eave]], C.wood);
        box(-hw - 0.14, -0.05, w + 0.28, 0.1, t + rise, t + rise + 0.06, C.darkwood);
      },
      pergola: () => { for (const x of [-hw, hw - 0.12]) for (const y of [-front, front - 0.12]) box(x, y, 0.12, 0.12, 0, 2.4, C.wood); box(-hw - 0.1, -front, w + 0.2, 0.1, 2.4, 2.55, C.wood); box(-hw - 0.1, front - 0.1, w + 0.2, 0.1, 2.4, 2.55, C.wood); for (let x = -hw; x <= hw - 0.05; x += 0.35) box(x, -front - 0.1, 0.05, h + 0.2, 2.55, 2.6, C.wood); },
      gazebo: () => { for (const x of [-hw, hw - 0.12]) for (const y of [-front, front - 0.12]) box(x, y, 0.12, 0.12, 0, 2.4, C.wood); box(-hw - 0.2, -front - 0.2, w + 0.4, h + 0.4, 2.4, 2.5, C.darkwood); box(-hw * 0.5, -front * 0.5, w * 0.5, h * 0.5, 2.5, 2.9, C.darkwood); box(-hw, -front, w, h, 0, 0.1, C.deck); },
      fence: () => { const n = Math.max(2, Math.round(w / 0.9)); for (let i = 0; i <= n; i++) box(-hw + (w - 0.1) * (i / n), -0.05, 0.1, 0.1, 0, top + 0.05, C.darkwood); for (let y = 0.2; y < top; y += 0.45) box(-hw, -0.02, w, 0.04, y, y + 0.06, C.wood); for (let x = -hw; x < hw - 0.08; x += 0.12) box(x, 0.02, 0.1, 0.015, 0.05, top, C.wood); },
      gate: () => { for (const x of [-hw, hw - 0.1]) box(x, -0.05, 0.1, 0.1, 0, top + 0.05, C.darkwood); box(-hw + 0.1, -0.02, w - 0.2, 0.04, 0.2, 0.28, C.wood); box(-hw + 0.1, -0.02, w - 0.2, 0.04, top - 0.3, top - 0.22, C.wood); for (let x = -hw + 0.1; x < hw - 0.18; x += 0.12) box(x, 0.02, 0.1, 0.015, 0.1, top - 0.1, C.wood); },
      railing: () => { const n = Math.max(2, Math.round(w / 1.2)); for (let i = 0; i <= n; i++) box(-hw + (w - 0.06) * (i / n), -0.03, 0.06, 0.06, 0, 1.0, C.metal); box(-hw, -0.03, w, 0.06, 0.96, 1.02, C.metal); box(-hw, -0.01, w, 0.02, 0.3, 0.33, C.metal); },
      mailbox: () => { box(-0.04, -0.04, 0.08, 0.08, 0, 1.0, C.darkwood); box(-w * 0.45, -h * 0.45, w * 0.9, h * 0.9, 1.0, 1.25, C.black); },
      bins: () => { for (let i = 0; i < 2; i++) { const x = -hw + (w / 2) * (i + 0.5); box(x - w * 0.22, -front + 0.05, w * 0.44, h - 0.1, 0, 0.9, i ? C.leaf : C.grey); box(x - w * 0.24, -front + 0.03, w * 0.48, h - 0.06, 0.9, 0.95, C.black); } },
      outdoorkitchen: () => { box(-hw, -front, w, h, 0, top - 0.04, C.paving); box(-hw - 0.02, -front - 0.02, w + 0.04, h + 0.04, top - 0.04, top, C.darkwood); box(-hw * 0.5, -front * 0.5, w * 0.35, h * 0.5, top, top + 0.3, C.black); },
      pizzaoven: () => { // a brick stand with a log store, a slab, and a domed oven with its mouth and flue
        box(-hw, -front, w * 0.2, h, 0, 0.8, C.pot);
        box(hw - w * 0.2, -front, w * 0.2, h, 0, 0.8, C.pot);
        box(-hw * 0.6, -front, w * 0.6, h * 0.25, 0, 0.8, C.pot);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) { const x = -hw * 0.5 + (j + i * 0.5) * w * 0.14; box(x, -front + h * 0.3, w * 0.11, h * 0.6, i * 0.14, i * 0.14 + 0.12, C.darkwood); }
        box(-hw, -front, w, h, 0.8, 0.9, C.paving);
        const R = rad * 0.82;
        for (let i = 0; i < 6; i++) { const r = R * Math.cos((i / 6) * 1.35); round(0, -0.02, r, r, 0.9 + (i * 0.5) / 6, 0.9 + ((i + 1) * 0.5) / 6, C.pot); }
        box(-w * 0.19, R - 0.1, w * 0.38, 0.13, 0.9, 1.22, C.paving);
        box(-w * 0.14, R + 0.02, w * 0.28, 0.016, 0.91, 1.13, C.black);
        pole(0, -R * 0.35, 0.07, 1.3, 1.75, C.black);
        pole(0, -R * 0.35, 0.1, 1.75, 1.8, C.black);
      },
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
      grasses: () => { for (let i = 0; i < 9; i++) { const a = i * 0.7, d = rad * (0.2 + (i % 3) * 0.28); round(Math.cos(a) * d, Math.sin(a) * d, rad * 0.22, rad * 0.22, 0, high(0.9144) * (0.7 + (i % 3) * 0.15), C.lawn); } },
      flowerbed: () => { // a timber edging round dark soil, filled with mounds of leaves and blooms
        box(-hw, -front, w, 0.06, 0, 0.16, C.darkwood); box(-hw, front - 0.06, w, 0.06, 0, 0.16, C.darkwood);
        box(-hw, -front + 0.06, 0.06, h - 0.12, 0, 0.16, C.darkwood); box(hw - 0.06, -front + 0.06, 0.06, h - 0.12, 0, 0.16, C.darkwood);
        box(-hw + 0.06, -front + 0.06, w - 0.12, h - 0.12, 0, 0.11, '#4a382a');
        const cols = Math.max(2, Math.round(w / 0.3)), rows = Math.max(1, Math.round(h / 0.3)), blooms = ['#d9607a', '#e8b23f', '#8f6fc0', '#f1ece0'];
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const n = i * 7 + j * 3, x = -hw + ((i + 0.5) * w) / cols + (((n * 37) % 11) - 5) * 0.006, y = -front + ((j + 0.5) * h) / rows + (((n * 53) % 11) - 5) * 0.006, z = 0.19 + (n % 3) * 0.04;
          round(x, y, 0.11, 0.11, 0.11, z, C.leaf); round(x, y, 0.08, 0.08, z, z + 0.05, C.leaf);
          for (const [dx, dy] of [[-0.045, -0.02], [0.04, -0.04], [0.01, 0.045]]) round(x + dx, y + dy, 0.028, 0.028, z + 0.05, z + 0.085, blooms[(i + j) % blooms.length]);
        }
      },
      planter: () => { box(-hw, -front, w, h, 0, 0.45, C.wood); box(-hw + 0.04, -front + 0.04, w - 0.08, h - 0.08, 0.45, 0.5, C.black); bush(C.leaf, 3); },
      veggiebed: () => { // a raised timber bed planted in rows: lettuces, staked tomatoes and feathery tops
        for (const z of [0, 0.15]) { box(-hw, -front, w, 0.05, z, z + 0.14, C.wood); box(-hw, front - 0.05, w, 0.05, z, z + 0.14, C.wood); box(-hw, -front + 0.05, 0.05, h - 0.1, z, z + 0.14, C.wood); box(hw - 0.05, -front + 0.05, 0.05, h - 0.1, z, z + 0.14, C.wood); }
        for (const x of [-hw - 0.008, hw - 0.062]) for (const y of [-front - 0.008, front - 0.062]) box(x, y, 0.07, 0.07, 0, 0.33, C.darkwood);
        box(-hw + 0.05, -front + 0.05, w - 0.1, h - 0.1, 0, 0.25, '#4a382a');
        const n = Math.max(3, Math.round(w / 0.3));
        for (let i = 0; i < n; i++) {
          const x = -hw + ((i + 0.5) * w) / n;
          if (i % 3 === 1) for (const y of [-h * 0.2, h * 0.2]) { pole(x, y, 0.008, 0.25, 0.85, C.darkwood); round(x, y, 0.09, 0.09, 0.34, 0.5, C.leaf); round(x, y, 0.07, 0.07, 0.56, 0.7, C.leaf); for (const [dx, dz] of [[-0.06, 0.44], [0.05, 0.6], [0.06, 0.38]]) round(x + dx, y + 0.05, 0.028, 0.028, dz, dz + 0.05, '#c9473a'); }
          else for (let y = -front + 0.18; y < front - 0.1; y += 0.24) { if (i % 3 === 0) { round(x, y, 0.09, 0.09, 0.25, 0.3, C.leaf); round(x, y, 0.06, 0.06, 0.3, 0.35, '#a9c470'); } else for (const [dx, dy] of [[-0.03, 0], [0.03, -0.02], [0, 0.035]]) { pole(x + dx, y + dy, 0.012, 0.25, 0.42, C.leaf); } }
        }
      },
      rock: () => { // a boulder in two uneven courses, with a small stone beside it
        const lump = (cx, cy, rx, ry, turn, z0, z1, c) => poly(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, r = 0.82 + 0.18 * Math.sin(i * 2.3 + turn); return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]; }), z0, z1, c);
        const t = high(0.45);
        lump(0, 0, hw, front, 0, 0, t * 0.45, '#8f8b83'); lump(-hw * 0.06, -front * 0.04, hw * 0.86, front * 0.84, 1.4, t * 0.45, t * 0.78, '#9c988f');
        lump(-hw * 0.14, -front * 0.08, hw * 0.55, front * 0.55, 3.1, t * 0.78, t, '#aaa69c'); lump(hw * 0.7, front * 0.62, hw * 0.22, front * 0.26, 2, 0, t * 0.3, '#9c988f');
      },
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
      salon: () => { // a styling chair: round foot, hydraulic post, padded seat, arms, back, headrest and footrest
        round(0, 0, rad * 0.75, rad * 0.75, 0, 0.04, C.metal);
        pole(0, 0, 0.06, 0.04, 0.44, C.metal);
        box(-hw * 0.72, -front * 0.55, w * 0.72, h * 0.6, 0.44, 0.56, C.black);
        box(-hw * 0.66, front * 0.2, w * 0.66, 0.1, 0.56, 1.02, C.black);
        box(-hw * 0.3, front * 0.24, w * 0.3, 0.07, 1.06, 1.2, C.black);
        pole(0, front * 0.3, 0.012, 1.0, 1.08, C.metal);
        for (const x of [-hw * 0.95, hw * 0.95 - 0.08]) { box(x + 0.02, -front * 0.2, 0.04, 0.04, 0.46, 0.68, C.metal); box(x + 0.02, front * 0.25, 0.04, 0.04, 0.46, 0.68, C.metal); box(x, -front * 0.45, 0.08, h * 0.42, 0.68, 0.73, C.black); }
        for (const x of [-hw * 0.4, hw * 0.4 - 0.025]) box(x, -front * 0.9, 0.025, h * 0.2, 0.2, 0.23, C.metal);
        box(-hw * 0.5, -front * 0.95, w * 0.5, 0.1, 0.19, 0.215, C.metal);
      },

      /* ---------- people, pets and symbols that stand up ---------- */
      person: () => { round(0, 0, 0.18, 0.12, 0, 0.8, C.fabric); round(0, 0, 0.2, 0.13, 0.8, 1.5, C.fabric); round(0, 0, 0.1, 0.1, 1.5, 1.7, C.pot); },
      dog: () => { const long = w >= h; const L = long ? w : h, p = (x, y, bw, bh, y0, y1, c) => (long ? box(x, y, bw, bh, y0, y1, c) : box(y, x, bh, bw, y0, y1, c)); p(-L / 2, -0.1, L * 0.7, 0.2, 0.2, 0.5, C.wood); p(L / 2 - L * 0.3, -0.07, L * 0.3, 0.14, 0.4, 0.62, C.wood); for (const x of [-L / 2, L * 0.1]) for (const y of [-0.1, 0.05]) p(x + 0.03, y, 0.05, 0.05, 0, 0.2, C.darkwood); },
      cat: () => { const long = w >= h; const L = long ? w : h, p = (x, y, bw, bh, y0, y1, c) => (long ? box(x, y, bw, bh, y0, y1, c) : box(y, x, bh, bw, y0, y1, c)); p(-L / 2, -0.06, L * 0.7, 0.12, 0.1, 0.3, C.grey); p(L / 2 - L * 0.28, -0.05, L * 0.28, 0.1, 0.22, 0.4, C.grey); },
      wheelchair: () => { // two big wheels with push rims, two casters, seat, back, handles and footplates
        const wheel = (x, y, r, t, c) => { // a round tyre with its push rim and spokes
          const n = 16, p = (i, rr) => [y + Math.cos((i / n) * Math.PI * 2) * rr, r + Math.sin((i / n) * Math.PI * 2) * rr];
          for (let i = 0; i < n; i++) { const [y0, z0] = p(i, r - 0.018), [y1, z1] = p(i + 1, r - 0.018); if (Math.abs(y1 - y0) > 0.004) bar(x + t / 2, y0, z0, x + t / 2, y1, z1, t, 0.036, c); }
          for (let i = 0; i < 4; i++) { const [y0, z0] = p(i * 2, r - 0.03), [y1, z1] = p(i * 2 + 8, r - 0.03); if (Math.abs(y1 - y0) > 0.01) bar(x + t / 2, y0, z0, x + t / 2, y1, z1, t * 0.3, 0.012, C.metal); else box(x + t * 0.35, y - 0.006, t * 0.3, 0.012, 0.03, 2 * r - 0.03, C.metal); }
          box(x, y - 0.025, t, 0.05, r - 0.025, r + 0.025, C.metal);
        };
        const cy = front - 0.34;
        for (const x of [-hw, hw - 0.04]) wheel(x, cy, 0.3, 0.04, C.black);
        for (const x of [-hw * 0.7, hw * 0.7 - 0.035]) { wheel(x, -front * 0.45, 0.07, 0.035, C.black); box(x + 0.008, -front * 0.45 - 0.01, 0.02, 0.02, 0.14, 0.48, C.metal); }
        box(-hw * 0.72, -front * 0.45, w * 0.72, cy + front * 0.45 + 0.05, 0.46, 0.5, C.black);
        box(-hw * 0.72, cy + 0.04, w * 0.72, 0.035, 0.5, 0.9, C.black);
        for (const x of [-hw * 0.76, hw * 0.76 - 0.03]) { box(x, cy + 0.06, 0.03, 0.03, 0.46, 0.98, C.metal); box(x, cy + 0.06, 0.03, 0.14, 0.95, 0.98, C.black); box(x, -front * 0.35, 0.04, cy + front * 0.35, 0.66, 0.69, C.black); box(x, -front * 0.45, 0.025, 0.025, 0.12, 0.48, C.metal); }
        for (const x of [-hw * 0.6, hw * 0.1]) box(x, -front, w * 0.25, 0.14, 0.11, 0.13, C.metal);
      },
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
        const out = el.open > 0 ? el.open / 100 : 0, mine = y0 + dy - 0.2, theirs = y0 - 0.14;
        if (!el.noChairs) g('chairs', () => {
          const size = el.chairW > 0 ? el.chairW : 0.55;
          deskChair(0, mine + (front - 0.3 - mine) * out, size);
          for (const s of [-1, 1]) deskChair(s * w * 0.14, theirs + (-front + 0.25 - theirs) * out, size * 0.9, -1);
        });
      },
      builtindesk: () => {
        const g = k.group, side = Math.min(0.45, w * 0.22), dy = h * 0.6, y0 = -front;
        g('top', () => box(-hw, y0, w, dy, 0.70, 0.74, C.wood || C.darkwood, { mat: 'grain' }));
        g('left', () => deskCabinet(-hw, y0, side, dy, 0.70, 2));
        g('right', () => deskCabinet(hw - side, y0, side, dy, 0.70, 2));
        const size = el.chairW > 0 ? el.chairW : Math.min(0.5, h * 0.4), tucked = y0 + dy - size / 2 + 0.07;
        if (!el.noChairs) g('chair', () => deskChair(0, tucked + (front - size / 2 - tucked) * (el.open > 0 ? el.open / 100 : 0), size));
      },
      wallmirror: () => panel(framed(C.darkwood), rectOutline(T(1.0))),
      roundmirror: () => panel(framed(GOLD), ring(hw, T(0.7) / 2, T(0.7) / 2)),
      ovalmirror: () => panel(framed(C.darkwood), ring(hw, T(0.9) / 2, T(0.9) / 2)),
      archmirror: () => panel(framed(C.black), archOutline(T(1.7))),
      strapmirror: () => { // a round mirror hung from a peg by a leather strap
        const tt = T(0.9), r = hw, strap = '#8a5a34';
        panel(framed(C.black), ring(r, r, r));
        for (const s of [-1, 1]) plate([[s * r * 0.99, r], [s * r * 0.9, r], [s * 0.004, tt - 0.03], [s * 0.03, tt - 0.012]], 0, front + 0.002, 0.004, strap);
        plate(ring(0.022, 0.022, tt - 0.022, 14), 0, front + 0.004, 0.012, GOLD);
      },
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
        const wood = framed(C.darkwood);
        for (const x of [-hw, hw - 0.04]) { box(x, -0.02, 0.04, 0.04, 0, tt, wood); box(x - 0.01, -front, 0.06, h, 0, 0.04, wood); }
        const body = [[-hw + 0.04, 0.22], [hw - 0.04, 0.22], [hw - 0.04, tt - 0.02], [-hw + 0.04, tt - 0.02]];
        plate(body, 0, -0.015, 0.03, wood);
        plate(shrink(body, 0.03), 0, 0.012, 0.006, PANE); plate(shrink(body, 0.03), 0, -0.018, 0.006, PANE);
      },
      leanermirror: () => {
        const tt = T(1.7);
        const wood = framed(C.darkwood);
        plate(rectOutline(tt), 0, -front, 0.04, wood); plate(shrink(rectOutline(tt), 0.03), 0, -front + 0.04, 0.006, PANE);
        box(-hw * 0.8, -front, 0.04, 0.16, 0, 0.03, wood); box(hw * 0.8 - 0.04, -front, 0.04, 0.16, 0, 0.03, wood);
      },
      mirrorrobe: () => {
        const tt = T(2.2), n = Math.max(2, Math.round(w / 0.6)), dw = w / n, share = opening();
        if (!share) box(-hw, -front, w, h - 0.05, 0, tt, C.white);
        else { // a case, with what hangs and stands in it
          for (const x of [-hw, hw - 0.02]) box(x, -front, 0.02, h - 0.05, 0, tt, C.white);
          box(-hw, -front, w, 0.015, 0, tt, C.white);
          for (const z of [[0, 0.05], [tt - 0.03, tt]]) box(-hw, -front, w, h - 0.05, z[0], z[1], C.white);
          fitted(-hw + 0.02, hw - 0.02, -front + 0.015, front - 0.055, 0.05, tt - 0.03);
        }
        for (let i = 0; i < n; i++) { // the mirrors slide one behind the next
          const slid = i % 2 ? share * (dw - 0.04) : 0, x = -hw + i * dw - slid, y = front - 0.045 + (i % 2) * 0.022;
          box(x + 0.005, y, dw - 0.01, 0.018, 0.04, tt - 0.04, C.white);
          box(x + 0.025, y + 0.018, dw - 0.05, 0.004, 0.06, tt - 0.06, PANE, { alpha: 0.95 });
          box(x + dw - 0.025, y + 0.018, 0.012, 0.008, 0.05, tt - 0.05, C.metal);
        }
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
        const n = 14, step = (tt - 0.5) / 4;
        for (let i = 0; i < 4; i++) { // skirts of branches, each narrower than the one below
          const rr = r * (1 - i * 0.2), z = 0.22 + i * step, tip = i === 3 ? tt - 0.2 : z + step * 1.7;
          const p = (j) => { const a = ((j + i * 0.5) / n) * Math.PI * 2, out = rr * (j % 2 ? 1 : 0.86); return [Math.cos(a) * out, Math.sin(a) * out, z + (j % 2 ? 0 : 0.05)]; };
          for (let j = 0; j < n; j++) facet([p(j), p(j + 1), [0, 0, tip]], C.leaf);
        }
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
      picnic: () => { // a plank table with a bench fixed along each side
        for (let i = 0; i < 5; i++) box(-hw, -0.37 + i * 0.15, w, 0.138, 0.72, 0.76, C.wood);
        for (const y of [-front, front - 0.27]) for (let i = 0; i < 2; i++) box(-hw, y + i * 0.138, w, 0.128, 0.43, 0.47, C.wood);
        for (const x of [-hw + 0.2, hw - 0.28]) {
          box(x, -0.34, 0.08, 0.68, 0.65, 0.72, C.darkwood);
          box(x, -front + 0.02, 0.08, h - 0.04, 0.36, 0.43, C.darkwood);
          for (const side of [-1, 1]) bar(x + 0.04, side * front * 0.72, 0.045, x + 0.04, side * 0.24, 0.69, 0.08, 0.09, C.darkwood);
        }
      },
      lift: () => null,
    };

    /* small things fixed to a wall: a plate at its usual height */
    const PLATES = { outlet: [0.3, 0.12], outlet2: [0.3, 0.12], gfci: [1.1, 0.12], outlet240: [0.3, 0.14], switch: [1.2, 0.12], switch3: [1.2, 0.12], dimmer: [1.2, 0.12],
      datajack: [0.3, 0.1], tvjack: [1.2, 0.1], thermostat: [1.5, 0.12], vent: [2.2, 0.2], returnvent: [0.3, 0.3], exhaust: [2.3, 0.25], firstaid: [1.4, 0.3] };

    if (style === 'lift' || style === 'steelcolumn' && !(k.tall > 0)) return false;
    if (shape[style] && !(style === 'bench' && el.type === 'shower')) { shape[style](); return true; } // a shower with a bench is a shower
    if (style === 'extinguisher') { pole(0, 0, Math.max(0.05, rad * 0.7), hung(0.8), hung(0.8) + 0.5, C.pot); round(0, 0, 0.03, 0.03, hung(0.8) + 0.5, hung(0.8) + 0.6, C.black); return true; }
    if (PLATES[style]) { wallPlate(PLATES[style][0], PLATES[style][1]); return true; }
    return false;
  }

  /* What a countertop may be made of: [colour, texture]. The usual one is veined marble. */
  /* A rounded or bevelled countertop front, built up in slices: [from, to (parts of the thickness), how far out]. */
  const EDGES = { bevel: [[0, 0.7, 0.012], [0.7, 0.85, 0.008], [0.85, 1, 0.003]],
    round: [[0, 0.18, 0.004], [0.18, 0.34, 0.009], [0.34, 0.66, 0.012], [0.66, 0.82, 0.009], [0.82, 1, 0.004]] };
  const TOPS = { quartz: ['#e4e1da', 'plain'], granite: ['#3b3a39', 'stone'], blackmarble: ['#2c2b2b', 'veined'], butcher: ['#b98a56', 'grain'],
    walnut: ['#6e4b33', 'grain'], concrete: ['#a9a8a3', 'limestone'], stainless: ['#c4c9cd', 'metal'], laminate: ['#cfc6b6', 'plain'] };

  /* Tile, an upstand or a full slab up the wall behind base cabinets with their countertop at `top`, as pieces
     { u, len: along the wall, v, thick: out from it, z0, z1 }. */
  function splashParts(kind, long, top, colour, mat) {
    const out = [];
    if (!kind) return out;
    const head = kind === 'upstand' ? top + 0.102 : 1.3716, off = 0.036; // stands clear of the wall's mouldings
    if (kind !== 'tile') return [{ u: 0, len: long, v: 0, thick: off + 0.004, z0: top, z1: head, colour, o: mat && { mat } }];
    out.push({ u: 0, len: long, v: 0, thick: off, z0: top, z1: head, colour: '#c9c4ba', o: { bare: true, mat: 'stone' } });
    const high = 0.076, wide = 0.152, gap = 0.003;
    for (let row = 0; top + row * high < head - 0.01; row++) {
      for (let u = row % 2 ? -wide / 2 : 0; u < long - 0.01; u += wide) {
        const from = Math.max(0, u), to = Math.min(long, u + wide - gap);
        if (to - from > 0.01) out.push({ u: from, len: to - from, v: off, thick: 0.004, z0: top + row * high + gap, z1: Math.min(head, top + (row + 1) * high), colour: '#f1eee6', o: { bare: true, mat: 'glaze' } });
      }
    }
    return out;
  }

  const Detail3D = { splashParts, TOPS, EDGES, cased, hollow, detail, shaker, swung, setOpening, opening, setFronts, setHardware, hwColour, spread, used };
  if (typeof module !== 'undefined' && module.exports) module.exports = Detail3D;
  else root.Detail3D = Detail3D;
})(this);
