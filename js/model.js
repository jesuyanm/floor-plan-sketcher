/* Plan elements: creation, conversion between types, hit testing, moving. */
(function (root) {
  'use strict';
  const G = typeof require === 'function' && typeof module !== 'undefined' ? require('./geometry.js') : root.Geo;

  let counter = 0;
  const uid = () => `e${Date.now().toString(36)}${(counter++).toString(36)}`;

  const TYPE_NAMES = {
    wall: 'Wall', room: 'Room', door: 'Door', sliding: 'Sliding door', opening: 'Opening', window: 'Window',
    column: 'Column', shower: 'Shower', wardrobe: 'Wardrobe', counter: 'Counter', stove: 'Stove',
    fridge: 'Fridge', lift: 'Lift',
    table: 'Table', bed: 'Bed', sofa: 'Sofa', toilet: 'Toilet', sink: 'Sink',
    bath: 'Bathtub', stairs: 'Stairs', box: 'Fixture', curve: 'Curved wall',
    chair: 'Chair', measure: 'Measurement', plant: 'Plant', tv: 'TV unit', furniture: 'Furniture', floorover: 'Floor over stairs', sketch: 'Sketch', text: 'Text', ink: 'Ink', image: 'Image',
  };
  const LINEAR = ['wall', 'door', 'sliding', 'opening', 'window', 'measure'];
  const BOXED = ['floorover', 'column', 'table', 'bed', 'sofa', 'toilet', 'sink', 'bath', 'shower', 'wardrobe',
    'counter', 'stove', 'fridge', 'stairs', 'lift', 'chair', 'plant', 'tv', 'furniture', 'box'];

  /* Words that, typed as a label, tell the app what the shape is. Exact match only,
     so a room labelled "Bedroom" stays a room. */
  const KEYWORDS = {
    wall: 'wall', door: 'door', window: 'window', column: 'column', pillar: 'column', post: 'column',
    table: 'table', desk: 'table', bed: 'bed', sofa: 'sofa', couch: 'sofa', toilet: 'toilet', wc: 'toilet',
    sink: 'sink', basin: 'sink', bath: 'bath', bathtub: 'bath', tub: 'bath', stairs: 'stairs',
    staircase: 'stairs', steps: 'stairs', room: 'room', shower: 'shower', wardrobe: 'wardrobe',
    closet: 'wardrobe', counter: 'counter', worktop: 'counter', stove: 'stove', cooker: 'stove',
    oven: 'stove', fridge: 'fridge', refrigerator: 'fridge', lift: 'lift', elevator: 'lift',
    opening: 'opening', 'sliding door': 'sliding', chair: 'chair', plant: 'plant', tv: 'tv',
  };

  /* The arc from a to b that turns through `degrees`. A positive extent bows to
     the left of the way from a to b, as seen on screen. */
  function arcOf(a, b, degrees) {
    const angle = (degrees * Math.PI) / 180;
    const length = G.dist(a, b), u = G.unit(G.sub(b, a)), n = { x: u.y, y: -u.x };
    const sag = (length / 2) * Math.tan(angle / 4), radius = length / (2 * Math.sin(angle / 2));
    const c = G.add(G.mid(a, b), G.mul(n, sag - radius));
    return { c, r: Math.abs(radius), start: Math.atan2(a.y - c.y, a.x - c.x), sweep: angle };
  }

  const bowed = (p) => Number.isFinite(p.arc) && Math.abs(p.arc) >= 1;

  /* One wall of a room as a line of points, from its first corner to its last. */
  function wallLine(room, index) {
    const a = room.pts[index], b = room.pts[(index + 1) % room.pts.length];
    if (!bowed(a) || G.dist(a, b) < 1e-6) return [a, b];
    const { c, r, start, sweep } = arcOf(a, b, a.arc);
    const steps = Math.max(8, Math.ceil(Math.abs(a.arc) / 3));
    const out = [a];
    for (let i = 1; i < steps; i++) {
      const at = start + (sweep * i) / steps;
      out.push({ x: c.x + Math.cos(at) * r, y: c.y + Math.sin(at) * r });
    }
    out.push(b);
    return out;
  }

  /* A room's outline with its curved walls followed. Each point says which wall
     (`edge`) starts there and how thick it is. */
  function ring(room) {
    const out = [];
    room.pts.forEach((p, edge) => {
      for (const q of wallLine(room, edge).slice(0, -1)) {
        out.push({ x: q.x, y: q.y, ...(p.t ? { t: p.t } : {}), ...(p.build ? { build: p.build } : {}), ...(p.high ? { high: p.high } : {}), edge });
      }
    });
    return out;
  }

  function outline(el) {
    if (el.type === 'room') return el.pts.some(bowed) ? ring(el) : el.pts;
    if (el.type === 'sketch' || el.type === 'ink') return el.pts;
    if (el.type === 'curve') {
      const out = [];
      for (let i = 0; i <= 32; i++) {
        const a = el.start + (el.sweep * i) / 32;
        out.push({ x: el.c.x + Math.cos(a) * el.r, y: el.c.y + Math.sin(a) * el.r });
      }
      return out;
    }
    if (LINEAR.includes(el.type)) return [el.a, el.b];
    if (el.type === 'text') return [el.p];
    return G.rectCorners(el.c, el.w, el.h, el.angle);
  }

  function center(el) {
    if (el.type === 'room') return G.centroid(outline(el));
    if (el.type === 'text') return el.p;
    if (el.c && el.type !== 'curve') return el.c;
    if (LINEAR.includes(el.type)) return G.mid(el.a, el.b);
    const b = G.bbox(outline(el));
    return { x: b.cx, y: b.cy };
  }

  /* Turn an element into another type, keeping its footprint and label.
     Returns null when the change makes no sense. */
  function convert(el, type) {
    if (el.type === type) return el;
    if (['text', 'ink', 'image', 'measure'].includes(el.type) || ['ink', 'image', 'measure'].includes(type)) return null;
    const base = { id: el.id, type, label: el.label || '', layer: el.layer };
    const linear = LINEAR.includes(el.type);

    if (LINEAR.includes(type)) {
      let a, b;
      if (linear) { a = el.a; b = el.b; }
      else {
        const r = G.minAreaRect(outline(el));
        const long = r.w >= r.h ? { x: r.w / 2, y: 0 } : { x: 0, y: r.h / 2 };
        const half = G.rotate(long, r.angle);
        a = G.sub(r.c, half); b = G.add(r.c, half);
      }
      return type === 'door' ? { ...base, a, b, side: el.side || 1 } : { ...base, a, b };
    }

    let box;
    if (linear) {
      const d = G.sub(el.b, el.a);
      const l = G.len(d);
      box = { c: G.mid(el.a, el.b), w: l, h: Math.max(0.3, l * 0.4), angle: Math.atan2(d.y, d.x) };
    } else if (BOXED.includes(el.type)) {
      box = { c: el.c, w: el.w, h: el.h, angle: el.angle };
    } else {
      const r = G.minAreaRect(outline(el));
      box = { c: r.c, w: Math.max(0.2, r.w), h: Math.max(0.2, r.h), angle: r.angle };
    }
    if (type === 'room') return { ...base, pts: G.rectCorners(box.c, box.w, box.h, box.angle) };
    if (!BOXED.includes(type)) return null;
    return { ...base, ...box, round: !!el.round };
  }

  /* Apply a typed label. A keyword also changes what the shape is. */
  function applyLabel(el, text) {
    const label = text.trim().slice(0, 60);
    if (el.type === 'text') return { ...el, text: label };
    const kind = KEYWORDS[label.toLowerCase()];
    // A full-size room named "Bath" or "WC" is a room name, not a fixture.
    const bigRoom = el.type === 'room' && Math.min(G.minAreaRect(el.pts).w, G.minAreaRect(el.pts).h) > 2.2;
    if (kind && kind !== el.type && !bigRoom && !el.zone) { // a named space stays a space
      const next = convert(el, kind);
      if (next) return { ...next, label };
    }
    return { ...el, label };
  }

  function distanceToEdges(p, pts, closed) {
    let best = Infinity;
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      best = Math.min(best, G.projectOnSegment(p, pts[i], pts[(i + 1) % pts.length]).distance);
    }
    return pts.length === 1 ? G.dist(p, pts[0]) : best;
  }

  /* Surfaces that other things stand on: drawn underneath, and picked last. */
  const GROUND = ['rug', 'roundrug', 'yogamat', 'wovenrunner', 'deck', 'paving', 'pavers', 'gravel', 'lawn', 'driveway', 'parking',
    'concreteslab', 'asphalt', 'mulch', 'soil', 'turf', 'levelpoint', 'terrace', 'porch', 'balcony', 'gardensteps'];
  const isGround = (el) => el.type === 'furniture' && GROUND.includes(el.style);

  /* How far a door can stand open, or null for one that does not vary. Hinged
     doors are measured in degrees; sliding and folding ones in percent. */
  /* Furniture with fronts, lids or legs that move, by style (or type), with how it is first drawn. */
  const OPENS = { ironing: 100, dryrack: 100 };
  for (const style of [
    'wardrobe', 'sliding', 'dresser', 'windowseatstore', 'sideboard', 'cabinet', 'sinkbase', 'hobbase', 'drawerbase', 'oventower',
    'fridgesurround', 'builtinshelves', 'pantrywall', 'ovenwall', 'doublesink', 'drawervanity', 'waterfall', 'larder4', 'openlarder',
    'larderwall', 'shakerisland', 'kunit', 'kisland', 'filing', 'counter', 'l', 'island', 'basecab', 'wallcab', 'pantry', 'cornercab',
    'walloven', 'fridge', 'frenchfridge', 'freezer', 'drainsink', 'trashpull', 'basin', 'basins', 'basinrect', 'basinsrect', 'washer',
    'dryer', 'washstack', 'washtower', 'washpair', 'washpedestal', 'builtinvanity', 'builtinvanityl', 'floatvanity', 'cornervanity',
    'vanitytower', 'kbase', 'kcorner', 'ksink', 'ktower', 'kpantry', 'kfridge', 'legvanity', 'roundvanity', 'slabvanity', 'closetlit',
    'laundrysink', 'lniche', 'lcounter', 'turnisland', 'archpantry', 'dishwasher',
    'range', 'krange', 'stove', 'microwave', 'bunk', 'stairbunk', 'widebunk', 'toybins', 'kidwardrobe', 'playkitchen', 'opencloset',
  ]) OPENS[style] = 0;
  OPENS.panel = 0;
  OPENS.folddesk = 100;
  OPENS.foldbench = 100;
  for (const style of ['mudwall', 'closedlockers', 'shoecupboard', 'shoebench', 'tipout', 'broomcab', 'mirrorhall', 'mudwardrobe', 'mudbench', 'mirrorrobe']) OPENS[style] = 0;
  /* Tables and desks that come with chairs: for these the same control pulls the chairs out. */
  const SEATING = ['chairs', 'dine', 'desk', 'ldesk', 'execdesk', 'builtindesk', 'kidstable', 'nook', 'poker', 'conference', 'roundset', 'kdesk', 'loft', 'oakdesk'];
  for (const style of SEATING) OPENS[style] = 0;
  /* A wall ironing cabinet takes up only its own depth while shut; with the board let down it reaches out into the
     room. `reach` keeps the open depth, `h` is what it takes up now, and its back stays where it is on the wall. */
  const IRON_SHUT = 0.19, IRON_DOOR = 0.62; // the cabinet with its knob; with the door swung out
  function folded(el) {
    if (el.style === 'foldbench' && el.c && el.h > 0) { // a wall seat: flat against the wall when up
      const share = (el.open >= 0 ? Math.min(100, el.open) : 100) / 100;
      return resized(el, share <= 0 ? 0.1 : Math.max(0.1, 0.06 + 0.32 * Math.cos((1 - share) * (Math.PI / 2))));
    }
    if (el.style !== 'ironing' || (el.unit || {}).kind !== 'wall' || !el.c || !(el.h > 0)) return el;
    const was = el.reach || (el.h > 0.4 ? el.h : 1.0414), reach = el.h > was ? el.h : was;
    const share = (el.open >= 0 ? Math.min(100, el.open) : 100) / 100;
    const s = Math.sin(share * (Math.PI / 2));
    const h = share <= 0 ? IRON_SHUT : Math.min(reach, Math.max(IRON_DOOR, 0.12 + (0.78 + s * (reach - 0.86)) * s));
    return resized(el, h, el.reach === reach ? {} : { reach });
  }
  /* The same thing made `h` deep, its back staying where it is. */
  function resized(el, h, more = {}) {
    if (!Object.keys(more).length && Math.abs(el.h - h) < 1e-9) return el;
    const a = el.angle || 0, d = (h - el.h) / 2;
    return { ...el, ...more, h, c: { ...el.c, x: el.c.x - Math.sin(a) * d, y: el.c.y + Math.cos(a) * d } };
  }
  /* Things fixed to a wall by their backs: they turn to face out from whichever wall they are put against. */
  const MOUNTED = ['toolrail', 'foldbench', 'pegrail', 'corkboard', 'plantshelf', 'mirrorhall'];
  const wallBacked = (el) => MOUNTED.includes(el.style) || (el.style === 'vacuum' && ['walldock', 'handheld'].includes((el.unit || {}).kind))
    || (el.style === 'ironing' && (el.unit || {}).kind === 'wall');
  const seating = (el) => SEATING.includes(el.style || '') && !(el.dine && (el.dine.base === '' || el.dine.seats === 0));
  const chaired = (el) => seating(el) && !el.noChairs && !(['desk', 'kdesk', 'oakdesk'].includes(el.style) && el.h < 0.8 && (el.unit || {}).kind !== 'corner');
  /* Chairs round a round table: the angle of each (0 is the top of the plan, going clockwise). `el.seating.spread`
     is how much of the table they take up, in degrees, and `el.seating.at` where the middle of them is. */
  function roundSeats(el, n) {
    const s = el.seating || {}, spread = ((s.spread > 0 && s.spread < 360 ? s.spread : 360) * Math.PI) / 180;
    const at = ((s.at || 0) * Math.PI) / 180, full = spread > 6.28;
    return { spread, angles: Array.from({ length: n }, (_, i) => (full ? at + (i * spread) / n : at - spread / 2 + (spread * (i + 0.5)) / n)) };
  }
  /* The particular set a dining set is drawn after, if it is one. */
  const replicas = () => (typeof module !== 'undefined' && module.exports ? require('./replica.js') : root.Replica);
  const lookOf = (el) => (el.style === 'chairs' && el.look ? replicas().LOOKS[el.look] : null);
  /* How wide a table's or desk's chairs are: what was asked for, else what suits its size. */
  function chairSize(el) {
    if (el.chairW > 0) return el.chairW;
    if (el.look && lookOf(el)) return lookOf(el).chair[0];
    const s = el.style, w = el.w, h = el.h;
    if (s === 'chairs') return Math.min(0.42, Math.min(w, h) * 0.26);
    if (s === 'dine') return 0.52;
    if (s === 'desk') return Math.min(h * 0.42, 0.52);
    if (s === 'kdesk') return Math.min(0.42, h * 0.45);
    if (s === 'kidstable') return Math.min(w, h) * 0.24;
    if (s === 'ldesk') return Math.min(0.52, Math.min(0.65, w * 0.45, h * 0.45) * 0.8);
    if (s === 'execdesk') return 0.55;
    if (s === 'builtindesk') return Math.min(0.5, h * 0.4);
    if (s === 'loft') return Math.min(0.42, w * 0.44);
    if (s === 'oakdesk') return Math.min(0.44, w * 0.6);
    return null;
  }
  /* How deep the top of a desk is, the rest of its footprint being room for the chair. */
  const deskDepth = (el) => (el.deskD > 0 ? Math.min(el.deskD, el.h) : el.h < 0.8 ? el.h : el.h * (el.style === 'desk' || el.style === 'oakdesk' ? 0.55 : 0.6));
  /* The top by itself, without the chairs: { w, d } for the pieces whose top can be sized on its own. */
  function topSize(el) {
    const s = chairSize(el), dine = el.dine || {};
    const look = lookOf(el);
    if (look) { const top = replicas().topOf(el); return look.round ? { w: top.w, d: null } : top; }
    if (el.style === 'chairs') return el.round ? { w: Math.min(el.w, el.h) - 1.8 * s, d: null } : { w: el.w - 1.7 * s, d: el.h - 1.7 * s };
    if (el.style === 'dine' && dine.base !== '') { const reach = dine.seats === 0 ? 0 : 0.6; return { w: el.w - reach, d: el.h - reach }; }
    if (el.style === 'desk' || el.style === 'oakdesk' || (el.style === 'kdesk' && (el.unit || {}).kind !== 'corner')) return { w: el.w, d: deskDepth(el) };
    if (el.style === 'kidstable') return { w: el.w * 0.48, d: el.h * 0.48 };
    return null;
  }
  /* The piece with its top or its chairs made the size asked. The one not asked about stays as it is, and the
     overall size follows. */
  function sizeSeating(el, { w, d, chair }) {
    const top = topSize(el), s = chair > 0 ? chair : chairSize(el), next = { ...el, chairW: s };
    const W = w > 0 ? w : top && top.w, D = d > 0 ? d : top && top.d;
    const look = lookOf(el);
    if (look) { // the room round the top is as wide as the chairs need
      const k = s / look.chair[0];
      next.w = W + (look.size[0] - look.table[0]) * k;
      next.h = look.round ? Math.max(W, W + (look.size[1] - look.table[1]) * k) : D + (look.size[1] - look.table[1]) * k;
    } else if (el.style === 'chairs' && el.round) next.w = next.h = W + 1.8 * s;
    else if (el.style === 'chairs') { next.w = W + 1.7 * s; next.h = D + 1.7 * s; }
    else if (el.style === 'dine' && top) { next.w = el.w + (W - top.w); next.h = el.h + (D - top.d); }
    else if (el.style === 'kidstable') { next.w = W / 0.48; next.h = D / 0.48; }
    else if (top) { // a desk: the room behind it is as deep as the chair needs
      next.w = W;
      if (el.h >= 0.8) { next.deskD = D; next.h = D + (chair > 0 ? 1.07 * s : el.h - top.d); } else next.h = D;
    }
    return next;
  }
  /* Chairs round a rectangular table: how many stand on each side, and how many each side has room for. */
  function tableSeats(el) {
    const s = Math.max(0.2, chairSize(el));
    const usual = Math.max(1, Math.floor((el.w - 2 * s) / (s * 1.15)));
    const long = Math.max(1, Math.floor((el.w - 2 * s) / s + 0.25)), short = Math.max(1, Math.floor((el.h - 2 * s) / s + 0.25));
    const cap = { top: long, bottom: long, left: short, right: short }, count = {}, look = lookOf(el);
    const usually = look ? Object.fromEntries(Object.entries(look.sides).map(([side, at]) => [side, at.length])) : { top: usual, bottom: usual, left: 1, right: 1 };
    if (look) for (const side of Object.keys(cap)) cap[side] = Math.max(usually[side], Math.floor(replicas().topOf(el)[side === 'top' || side === 'bottom' ? 'w' : 'd'] / (s * 0.9)));
    for (const [side, n] of Object.entries(usually)) {
      const asked = (el.seating || {})[side];
      count[side] = Number.isInteger(asked) && asked >= 0 ? Math.min(asked, cap[side]) : n;
    }
    return { count, cap };
  }
  function doorSwing(el) {
    const style = el.style || '';
    const degrees = (usual, max) => ({ unit: '\u00b0', usual, max });
    const share = (usual) => ({ unit: '%', usual, max: 100 });
    if (el.type === 'sliding') return share(0);
    if (el.type !== 'door') {
      if (SEATING.includes(style) && !chaired(el)) return null; // no chairs to move
      if (style === 'model' && el.model === 'real-p_stove') return share(0); // drawn as a range
      let usual = style === 'khood' && el.unit && el.unit.type === 'otr' ? 0 : OPENS[style || el.type]; // a microwave over the range
      if (usual === undefined || OPENINGS.includes(el.type) || (style === 'l' && el.type !== 'counter')) return null;
      if (style === 'dryrack' && el.unit && el.unit.kind === 'wall') usual = 50; // the pulley airer hangs half way
      return share(el.unit && el.unit.open ? 100 : usual);
    }
    if (['', 'double', 'french'].includes(style)) return degrees(90, 180);
    if (style === 'swing') return degrees(90, 120);
    if (style === 'pivot') return degrees(90, 90);
    if (style === 'pocket') return share(40);
    if (style === 'barn') return share(35);
    if (style === 'bifold') return share(65);
    if (style === 'accordion') return share(0);
    return null;
  }

  function doorOpen(el) {
    const swing = doorSwing(el);
    if (!swing) return 0;
    return Number.isFinite(el.open) ? Math.min(swing.max, Math.max(0, el.open)) : swing.usual;
  }

  /* A door is sold by the width of the door itself. In the plan it is drawn and stored as the frame opening cut in
     the wall, which is 2 in wider: a 3/4 in jamb and 1/4 in of shim each side. Garage, revolving and barn doors
     are sized by what they cover. */
  const JAMB = 0.0254;
  const sizedDoor = (el) => el.type === 'door' && !['garage', 'revolving', 'barn'].includes(el.style);
  function doorSize(el) {
    const clear = Math.hypot(el.b.x - el.a.x, el.b.y - el.a.y) - (sizedDoor(el) ? 2 * JAMB : 0);
    const lights = sizedDoor(el) && el.sidelights > 0 && clear > 1.1 ? el.sidelights * Math.min(0.36, (clear - 0.8) / el.sidelights) : 0;
    return Math.max(0, clear - lights);
  }
  /* The same door between its jambs: where the leaf hangs. */
  function doorLeaf(el) {
    const long = Math.hypot(el.b.x - el.a.x, el.b.y - el.a.y);
    if (!sizedDoor(el) || long < 0.2) return el;
    const x = ((el.b.x - el.a.x) / long) * JAMB, y = ((el.b.y - el.a.y) / long) * JAMB;
    return { ...el, a: { ...el.a, x: el.a.x + x, y: el.a.y + y }, b: { ...el.b, x: el.b.x - x, y: el.b.y - y } };
  }

  /* A room's name shows or not as set for the whole plan, unless the room says otherwise. */
  const nameShown = (room, show) => (typeof room.nameShown === 'boolean' ? room.nameShown : !show || show.names !== false);

  /* Handwriting on a room is its name, so it hides along with it. */
  function hiddenNotes(elements, show) {
    const off = new Set(elements.filter((e) => e.type === 'room' && !nameShown(e, show)).map((e) => e.id));
    return new Set(elements.filter((e) => e.type === 'ink' && off.has(e.on)).map((e) => e.id));
  }

  /* Topmost element under p. Rooms are only hit by their inside when interior is true,
     so the eraser does not delete a room just by passing across it. */
  function hitTest(elements, p, tol, interior = true) {
    const rank = (el) => {
      if (el.type === 'text') return 0;
      if (isGround(el)) return 3.5;
      if (LINEAR.includes(el.type) && el.type !== 'wall') return 1;
      if (BOXED.includes(el.type) || el.type === 'sketch') return 2;
      if (el.type === 'room') return 4;
      return 3;
    };
    // what hangs or stands higher is drawn on top, so it is touched first: a pendant over an island
    const up = (el) => (BOXED.includes(el.type) ? el.lift || 0 : 0);
    const ordered = elements.map((el, i) => ({ el, i })).sort((x, y) => rank(x.el) - rank(y.el) || up(y.el) - up(x.el) || y.i - x.i);
    // a wall made thicker than usual can be touched anywhere across it
    const extra = (t) => Math.max(0, (t || 0) - 0.15) / 2;
    const onRoom = (el) => ring(el).some((a, i, all) =>
      G.projectOnSegment(p, a, all[(i + 1) % all.length]).distance < tol + extra(a.t));
    for (const { el } of ordered) {
      if (el.type === 'image') continue;
      const pts = outline(el);
      if (el.type === 'text') {
        if (Math.abs(p.x - el.p.x) < tol * 3 && Math.abs(p.y - el.p.y) < tol * 1.5) return el;
      } else if (BOXED.includes(el.type)) {
        // like a room's floor, a surface is only touched at its edge when interior is false
        if ((G.pointInPolygon(p, pts) && (interior || !isGround(el))) || distanceToEdges(p, pts, true) < tol) return el;
      } else if (el.type === 'room') {
        if (onRoom(el)) return el;
      } else if (distanceToEdges(p, pts, false) < tol + extra(el.thick)) {
        return el;
      }
    }
    if (!interior) return null;
    const rooms = elements.filter((el) => el.type === 'room' && G.pointInPolygon(p, outline(el)));
    rooms.sort((a, b) => G.polygonArea(outline(a)) - G.polygonArea(outline(b)));
    // underlay images are picked last, so they never get in the way of drawing on them
    return rooms[0] || imageAt(elements, p);
  }

  function translate(el, d) {
    const next = { ...el };
    for (const key of ['a', 'b', 'c', 'p']) if (next[key]) next[key] = G.add(next[key], d);
    if (next.pts) next.pts = next.pts.map((q) => ({ ...q, ...G.add(q, d) })); // keeps pen pressure
    return next;
  }

  /* Every wall-like segment a door, window or new wall can snap to. */
  function wallSegments(elements) {
    const out = [];
    for (const el of elements) {
      if (el.type === 'wall') out.push({ a: el.a, b: el.b, id: el.id, t: el.thick });
      if (el.type === 'room' && !el.zone) { // an open-plan area has no walls to lean on or be measured from
        ring(el).forEach((p, i, all) => out.push({ a: p, b: all[(i + 1) % all.length], id: el.id, t: p.t }));
      }
      if (el.type === 'curve') {
        outline(el).slice(1).forEach((p, i, rest) => out.push({ a: i ? rest[i - 1] : outline(el)[0], b: p, id: el.id, t: el.thick }));
      }
    }
    return out;
  }

  const imageAt = (elements, p) =>
    elements.filter((el) => el.type === 'image' && G.pointInPolygon(p, outline(el))).pop() || null;

  /* ---------- layers, bottom first ---------- */

  const newLayer = (name, extra = {}) => ({ id: uid(), name, visible: true, locked: false, opacity: 1, ...extra });
  const onLayers = (state, test) => {
    const ids = new Set(state.layers.filter(test).map((l) => l.id));
    return state.elements.filter((el) => ids.has(el.layer));
  };
  const visibleElements = (state) => onLayers(state, (l) => l.visible);
  const editableElements = (state) => onLayers(state, (l) => l.visible && !l.locked);

  /* ---------- things that read as one object ---------- */

  const GROUP_GAP = 0.15; // metres
  const STRUCTURE = ['wall', 'room', 'curve'];
  const OPENINGS = ['door', 'sliding', 'opening', 'window'];
  const isClosed = (el) => el.type === 'room' || BOXED.includes(el.type);

  function segmentsCross(a, b, c, d) {
    const side = (p, q, r) => Math.sign(G.cross(G.sub(q, p), G.sub(r, p)));
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  }

  function touching(x, y, gap = GROUP_GAP) {
    const p = outline(x), q = outline(y);
    const edges = (pts, closed) => pts.slice(0, closed ? pts.length : -1)
      .map((a, i) => [a, pts[(i + 1) % pts.length]]);
    const pe = edges(p, isClosed(x)), qe = edges(q, isClosed(y));
    if (pe.some(([a, b]) => qe.some(([c, d]) => segmentsCross(a, b, c, d)))) return true;
    if (p.some((v) => distanceToEdges(v, q, isClosed(y)) <= gap)) return true;
    if (q.some((v) => distanceToEdges(v, p, isClosed(x)) <= gap)) return true;
    // one fixture lying wholly inside another
    return (BOXED.includes(y.type) && G.pointInPolygon(p[0], q))
      || (BOXED.includes(x.type) && G.pointInPolygon(q[0], p));
  }

  /* Everything that counts as the same object as `start`. Furniture groups with
     furniture and walls with walls, so a bed against a wall stays a bed. Doors and
     windows come along with their wall, but picking one picks only that one. */
  function groupOf(elements, start) {
    // lines from an imported drawing are picked one at a time
    if (start.imported || ['text', 'measure'].includes(start.type) || OPENINGS.includes(start.type) || start.style === 'floorfill') return [start];
    const family = (el) => (el.imported || el.style === 'floorfill' ? null : STRUCTURE.includes(el.type) ? 'structure'
      : BOXED.includes(el.type) || el.type === 'sketch' ? 'object' : null);
    const overhead = (el) => !!el.hung || (el.lift >= 1.2 && !el.sits); // hanging over something is not touching it
    const group = [start];
    for (let i = 0; i < group.length; i++) {
      for (const other of elements) {
        if (!group.includes(other) && family(other) === family(start) && overhead(other) === overhead(start) && touching(group[i], other)) group.push(other);
      }
    }
    if (family(start) === 'structure') {
      const hosted = elements.filter((el) => OPENINGS.includes(el.type)
        && group.some((host) => distanceToEdges(center(el), outline(host), host.type === 'room') <= GROUP_GAP));
      group.push(...hosted);
    }
    return group;
  }

  /* Everything lying wholly inside a dragged selection box. */
  function within(elements, a, b) {
    const area = G.bbox([a, b]);
    return elements.filter((el) => outline(el).every((p) =>
      p.x >= area.minX && p.x <= area.maxX && p.y >= area.minY && p.y <= area.maxY));
  }

  const Model = {
    groupOf, within, imageAt, newLayer, visibleElements, editableElements,
    uid, TYPE_NAMES, LINEAR, BOXED, KEYWORDS, arcOf, wallLine, ring, outline, center, convert, applyLabel,
    hitTest, translate, wallSegments, distanceToEdges,
    GROUND, isGround, OPENINGS, folded, wallBacked, seating, chaired, chairSize, deskDepth, topSize, sizeSeating, roundSeats, tableSeats, doorSwing, doorOpen, nameShown, hiddenNotes, JAMB, sizedDoor, doorSize, doorLeaf,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  else root.Model = Model;
})(this);
