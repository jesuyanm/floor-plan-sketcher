/* How well the drawn floors use their space, and whether they meet a chosen set of design preferences. These are
   preferences, not building code. Rooms are known by their names. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const W = need('./walls.js', 'Walls');
  const St = need('./stairs.js', 'Stairs');
  const Plan = need('./stairplan.js', 'StairPlan');

  const IN = 0.0254, FT = 12 * IN;
  /* Widths and sizes in metres. A zero or false means that wish is not asked. */
  const starter = { ceiling: 9 * FT, hall: 36 * IN, stair: 39 * IN, bedroom: 10 * FT, primary: 12 * FT, vanity: 48 * IN, closet: 24 * IN,
    laundryUp: true, linen: true, cleaning: true, pantry: true, entry: true };
  const PRESETS = {
    starter: { name: 'Starter home', ...starter },
    townhouse: { name: 'Townhouse', ...starter, bedroom: 9.5 * FT, primary: 11 * FT, vanity: 36 * IN, stair: 36 * IN },
    apartment: { name: 'Apartment', ...starter, ceiling: 8 * FT, bedroom: 9 * FT, primary: 10 * FT, vanity: 30 * IN, laundryUp: false, cleaning: false, stair: 0 },
    luxury: { name: 'Luxury home', ...starter, ceiling: 10 * FT, hall: 48 * IN, stair: 48 * IN, bedroom: 12 * FT, primary: 15 * FT, vanity: 72 * IN },
  };
  const LABELS = { ceiling: 'Main floor ceiling', hall: 'Hallway clear width', stair: 'Stair width', bedroom: 'Other bedrooms, each way',
    primary: 'Primary bedroom, one wall', vanity: 'Full bathroom vanity', closet: 'Hanging closet depth', laundryUp: 'Laundry upstairs',
    linen: 'Linen storage', cleaning: 'Cleaning cupboard', pantry: 'Pantry', entry: 'Entry or mudroom storage' };

  const HALL = /\b(hall|hallway|corridor|landing|foyer|entry|vestibule)\b/i;
  const STORE = /\b(closet|pantry|storage|linen|wardrobe|mudroom|cupboard|utility)\b/i;

  /* The inside of a room: its area and its size along and across its longest wall. */
  function inside(room, usual) {
    const ring = W.faces(M.ring(room), usual).inner.map(([from]) => from);
    let long = 0, turn = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], l = G.dist(a, b);
      if (l > long) { long = l; turn = Math.atan2(b.y - a.y, b.x - a.x); }
    });
    const box = G.bbox(ring.map((p) => G.rotate(p, -turn)));
    const a = box.maxX - box.minX, b = box.maxY - box.minY;
    return { ring, area: G.polygonArea(ring), short: Math.min(a, b), long: Math.max(a, b) };
  }

  /* `describe(el)` names an item. Returns { floors: [...], totals, wishes: [{ label, state, detail }] }, where
     state is 'met', 'missed' or 'unknown'. */
  function analyze(floors, { preset = PRESETS.starter, usual = W.DEFAULT, describe = (e) => e.style || e.type, len = (m) => `${m.toFixed(2)} m` } = {}) {
    const rooms = [], items = [], stairs = [];
    const out = floors.map((floor, i) => {
      const t = { name: floor.name, gross: 0, net: 0, stair: 0, open: 0, recovered: 0, partition: 0, hall: 0, storage: 0, built: 0, under: 0 };
      for (const el of floor.elements) {
        if (el.type === 'room' && !el.zone) {
          const r = { ...inside(el, usual), name: el.label || '', floor: i };
          r.items = floor.elements.filter((e) => e.c && e.type !== 'room' && G.pointInPolygon(e.c, r.ring));
          rooms.push(r);
          t.gross += G.polygonArea(W.faces(M.ring(el), usual).outer.map(([from]) => from));
          t.net += r.area;
          if (HALL.test(r.name)) t.hall += r.area;
          if (STORE.test(r.name)) t.storage += r.area;
        } else if (el.c) {
          items.push({ name: describe(el), floor: i });
          if (STORE.test(describe(el))) t.built += el.w * el.h;
          if (St.is(el) && !(el.stair && el.stair.down)) {
            const ctx = Plan.span(floors, i, el), lay = St.layout({ ...el, tall: ctx.climb });
            const size = lay.steps.filter((s) => s.k < lay.risers).reduce((sum, s) => sum + G.polygonArea(s.poly), 0);
            t.stair += size;
            stairs.push({ floor: i, width: lay.o.width || St.STANDARD });
            const held = Plan.storage(el, ctx, ctx.upper);
            t.under += held.classes.full.area + held.classes.partial.area;
          }
        }
      }
      // the opening the stairs below leave in this floor, after what has been floored over
      if (i > 0) {
        for (const stair of floors[i - 1].elements.filter((e) => e.c && St.is(e) && !(e.stair && e.stair.down))) {
          const lay = St.layout({ ...stair, tall: Plan.span(floors, i - 1, stair).climb });
          const polys = lay.steps.filter((s) => s.k < lay.risers).map((s) => s.poly.map((p) => St.place(stair, p)));
          const whole = polys.reduce((sum, p) => sum + G.polygonArea(p), 0);
          const filled = floor.elements.filter((e) => e.over === stair.id && !(e.lift > 0))
            .reduce((sum, f) => sum + polys.reduce((q, p) => q + St.shared(St.floorShape(f), p), 0), 0);
          t.open += Math.max(0, whole - filled);
          t.recovered += Math.min(whole, filled); // part of the room's own area, so not added to it again
        }
      }
      // walls standing inside a room take floor from it
      const within = rooms.filter((r) => r.floor === i);
      for (const el of floor.elements) {
        if (el.type !== 'wall') continue;
        const [one, two] = W.freeFaces(el, floor.elements, usual), shape = [one[0], one[1], two[1], two[0]];
        if (within.some((r) => G.pointInPolygon(G.centroid(shape), r.ring))) t.partition += G.polygonArea(shape);
      }
      t.usable = Math.max(0, t.net - t.partition - t.hall - t.stair - t.open);
      return t;
    });
    const totals = out.reduce((sum, f) => {
      for (const [k, v] of Object.entries(f)) if (k !== 'name') sum[k] = (sum[k] || 0) + v;
      return sum;
    }, {});

    const wishes = [];
    const wish = (key, state, detail) => wishes.push({ label: LABELS[key], state, detail });
    /* Every one of `list` must reach `least` by `measure`. */
    const each = (key, list, measure, least, none) => {
      if (!least) return;
      if (!list.length) { wish(key, 'unknown', none); return; }
      const short = list.filter((r) => measure(r) < least - 0.01);
      wish(key, short.length ? 'missed' : 'met', short.length
        ? short.map((r) => `${r.name || 'Stairs'} is ${len(measure(r))}; wanted ${len(least)}`).join('. ')
        : `At least ${len(least)}.`);
    };
    const named = (re) => rooms.filter((r) => re.test(r.name));
    const has = (re, floor) => [...rooms, ...items].some((x) => re.test(x.name) && (floor === undefined || x.floor >= floor));
    if (preset.ceiling) {
      const ground = floors.find((f) => f.id === 'g') || floors[0];
      wish('ceiling', ground.height >= preset.ceiling - 0.01 ? 'met' : 'missed', `${len(ground.height)}; wanted ${len(preset.ceiling)}.`);
    }
    each('hall', named(HALL), (r) => r.short, preset.hall, 'No room is named hall, corridor or entry.');
    each('stair', stairs, (s) => s.width, preset.stair, 'No stairs drawn.');
    const bedrooms = named(/bed/i), main = bedrooms.filter((r) => /primary|master|main/i.test(r.name));
    each('bedroom', bedrooms.filter((r) => !main.includes(r)), (r) => r.short, preset.bedroom, 'No other bedroom is named.');
    each('primary', main, (r) => r.long, preset.primary, 'No room is named primary or master bedroom.');
    if (preset.vanity) {
      const full = named(/bath|ensuite/i).filter((r) => r.items.some((e) => /bath|tub|shower/i.test(`${e.type} ${describe(e)}`)));
      const vanity = (r) => Math.max(0, ...r.items.filter((e) => /vanity|sink|basin/i.test(describe(e))).map((e) => e.w));
      each('vanity', full, vanity, preset.vanity, 'No named bathroom with a tub or shower.');
    }
    each('closet', named(/closet/i), (r) => r.short, preset.closet, 'No room is named closet.');
    const present = (key, found, detail) => { if (preset[key]) wish(key, found ? 'met' : 'missed', found ? 'Found.' : detail); };
    present('laundryUp', has(/laundry|washer|washing/i, floors.findIndex((f) => f.id === 'g') + 1), 'No washer or laundry room on an upper floor.');
    present('linen', has(/linen/i), 'Name a room or cupboard “linen”.');
    present('cleaning', has(/clean|broom|utility/i), 'Name a room or cupboard “cleaning” or “utility”.');
    present('pantry', has(/pantry|larder/i), 'No pantry room or cabinet.');
    present('entry', has(/mudroom|coat|locker|shoe|hall tree|entry (bench|closet|storage)/i), 'No coat closet, lockers or shoe storage.');
    return { floors: out, totals, wishes };
  }

  const Efficiency = { PRESETS, LABELS, analyze };
  if (typeof module !== 'undefined' && module.exports) module.exports = Efficiency;
  else root.Efficiency = Efficiency;
})(this);
