/* Lighting: what each fixture gives off, an estimate of the light on a working surface, and a layout for each space.
   The estimate is direct light from each fixture plus a flat share bounced off the room. It is not a photometric
   simulation, and the target levels are design guides, not code. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');

  // lumens, watts, beam (360 is all round) and the layer of light it belongs to; assumed for a usual LED fitting
  const KINDS = {
    under: { lumens: 450, watts: 6, beam: 120, group: 'task' },
    vanity: { lumens: 1400, watts: 14, beam: 360, group: 'task' },
    island: { lumens: 1800, watts: 21, beam: 150, group: 'task' },
    chandelier: { lumens: 1800, watts: 24, beam: 360, group: 'general' },
    pendant: { lumens: 900, watts: 9, beam: 360, group: 'general' },
    recessed: { lumens: 700, watts: 9, beam: 100, group: 'general' },
    flush: { lumens: 1500, watts: 17, beam: 150, group: 'general' },
    sconce: { lumens: 400, watts: 5, beam: 360, group: 'accent' },
    lamp: { lumens: 800, watts: 9, beam: 360, group: 'lamp' },
    tablelamp: { lumens: 450, watts: 6, beam: 360, group: 'lamp' },
    panel: { lumens: 3200, watts: 30, beam: 150, group: 'general' },
    track: { lumens: 1600, watts: 20, beam: 100, group: 'general' },
    flood: { lumens: 1500, watts: 18, beam: 100, group: 'accent' },
  };
  const WORDS = [['under', /under-cabinet|underlight|under cabinet/i], ['vanity', /vanity light|vanitybar/i], ['island', /island (light|pendants)|linear pendant/i],
    ['chandelier', /chandelier|branchlight|^ch[a-z]+$/i], ['tablelamp', /table lamp|desk lamp|tablelamp|domelamp|bedside lamp/i], ['lamp', /floor lamp|arc lamp|\blamp\b|jointlamp/i],
    ['pendant', /pendant|^pd[a-z]+$/i], ['recessed', /recessed|pot light/i], ['flush', /flush mount|ceiling light|ceilinglight|^fm[a-z]+$/i], ['sconce', /sconce|wall light|wall lamp|picture light|^sc[a-z]+$/i],
    ['panel', /fluorescent|light panel|panellight|^tube$/i], ['track', /track light|^track$/i], ['flood', /flood light|^flood$/i]];

  /* What a piece gives off, or null when it is no light. Its own `light` settings win. */
  function spec(el) {
    if (!el.c || el.type !== 'furniture') return null;
    const words = [el.item || '', el.style === 'model' ? '' : el.style || ''];
    if (/fan/.test(el.style || '') && !/with light/i.test(el.item || '')) return null;
    const found = /with light/i.test(el.item || '') ? ['flush'] : WORDS.find(([, re]) => words.some((w) => w && re.test(w)));
    if (!found) return null;
    const own = el.light || {};
    return { kind: found[0], ...KINDS[found[0]], ...own };
  }

  // average light wanted on the working surface, in lux, and the hours a day it is likely to be on
  const TARGET = { living: 150, bedroom: 110, kitchen: 300, dining: 150, bathroom: 220, office: 300, hall: 90, closet: 100, laundry: 220, mechanical: 150, garage: 100, outdoor: 0, other: 120, '': 120 };
  const HOURS = { kitchen: 4, living: 4, dining: 2, bedroom: 2, bathroom: 2, office: 4, hall: 3, closet: 0.3, laundry: 1, mechanical: 0.2, garage: 0.5, outdoor: 4, other: 1, '': 1 };

  const PLANE = 0.8;
  /* The estimated light at each point. `area` is the floor of the whole room the light bounces round in, not only the
     part being measured, and `fixtures` are all that shine in it. */
  function lux(points, fixtures, height, area) {
    const lights = fixtures.map((el) => {
      const s = spec(el), lift = el.lift > 0 ? el.lift : s.kind === 'tablelamp' ? 1.1 : s.kind === 'lamp' ? 1.5 : height - 0.05;
      const m = s.beam >= 360 ? 0 : Math.log(0.5) / Math.log(Math.cos((s.beam / 2) * (Math.PI / 180)));
      return { c: el.c, h: Math.max(0.3, Math.min(lift, height) - PLANE), m, peak: s.beam >= 360 ? s.lumens / (4 * Math.PI) : (s.lumens * (m + 1)) / (2 * Math.PI), lumens: s.lumens };
    });
    const shell = 2 * area + 4 * Math.sqrt(area) * height, bounced = (lights.reduce((n, l) => n + l.lumens, 0) * 0.5) / Math.max(1, shell * 0.5);
    const values = points.map((p) => lights.reduce((sum, l) => {
      const d2 = (p.x - l.c.x) ** 2 + (p.y - l.c.y) ** 2, r2 = d2 + l.h * l.h, cos = l.h / Math.sqrt(r2);
      return sum + (l.peak * (l.m ? cos ** l.m : 1) * cos) / r2;
    }, bounced));
    const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    return { avg, min: values.length ? Math.min(...values) : 0, max: values.length ? Math.max(...values) : 0, values };
  }

  const bounds = (pts) => ({ x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) });
  const nearest = (pts, p) => pts.reduce((best, q) => (G.dist(q, p) < G.dist(best, p) ? q : best), pts[0]);

  /* Places in even rows over a zone, clear of walls: the tidy grids of `nx` by `ny`, fewest fittings first. */
  function grids(pts, limit) {
    const { x0, x1, y0, y1 } = bounds(pts), wide = x1 - x0 + 0.2, deep = y1 - y0 + 0.2;
    const all = [];
    for (let nx = 1; nx <= limit; nx++) {
      for (let ny = 1; nx * ny <= limit; ny++) {
        // cells near enough to square, or a single row down a narrow space
        const shape = Math.abs(Math.log(wide / nx / (deep / ny)));
        if (shape < 0.75 || (nx === 1 && wide < 2) || (ny === 1 && deep < 2)) all.push({ nx, ny, shape });
      }
    }
    return all.sort((a, b) => a.nx * a.ny - b.nx * b.ny || a.shape - b.shape).filter((g, i, list) => !i || g.nx * g.ny !== list[i - 1].nx * list[i - 1].ny);
  }
  function spread(pts, grid) {
    let usable = pts.filter((p) => p.clear >= 0.45);
    if (!usable.length) usable = pts.filter((p) => p.clear >= Math.min(0.25, Math.max(...pts.map((q) => q.clear))));
    if (!usable.length) return [];
    const { x0, x1, y0, y1 } = bounds(pts), wide = x1 - x0 + 0.2, deep = y1 - y0 + 0.2;
    const out = [];
    for (let j = 0; j < grid.ny; j++) {
      for (let i = 0; i < grid.nx; i++) {
        const p = nearest(usable, { x: x0 - 0.1 + (wide * (i + 0.5)) / grid.nx, y: y0 - 0.1 + (deep * (j + 0.5)) / grid.ny });
        if (!out.some((q) => G.dist(p, q) < 0.5)) out.push({ x: p.x, y: p.y });
      }
    }
    return out;
  }

  const CEILING = {
    recessed: 'Recessed light', flush: 'Flush mount, frosted dome, builder basic',
  };
  // general light should not leave corners much dimmer than the rest: darkest spot against the average
  const EVEN = 0.45;
  // the estimate is no finer than this, so a level this close to the target is left alone
  const NEAR = 0.8;
  /* Which ceiling fitting suits a zone. Recessed costs more fittings for the same light, so Balanced keeps it for the
     rooms where the look matters and are large enough to carry it. */
  function surfaceFor(use, tier, prefs, area) {
    if (prefs.ceilingLights === 'flush' || prefs.ceilingLights === 'recessed') return prefs.ceilingLights;
    if (tier === 'budget' || ['closet', 'laundry', 'mechanical', 'garage'].includes(use)) return 'flush';
    if (tier === 'premium') return area >= 4 ? 'recessed' : 'flush'; // a lone can does not light a small room
    return ['kitchen', 'living', 'dining', 'office'].includes(use) && area >= 6 ? 'recessed' : 'flush';
  }

  /* A place on the room's own wall nearest to a basin, and the way that wall faces. */
  function overBasin(item, room, elements, usual) {
    let best = null;
    for (const f of S.facesNear(room, elements, usual)) {
      const { point } = G.projectOnSegment(item.c, f.a, f.b), at = G.add(point, G.mul(f.n, 0.08)), d = G.dist(item.c, point);
      if (d < 1 && (!best || d < best.d) && S.roomOf(at, [room])) best = { at, n: f.n, d };
    }
    return best;
  }

  /* The fittings for one zone of a room. `have` are all the lights already in the room, `area` its whole floor.
     Returns { add, why: [], target }. */
  function layout({ room, zone, area = zone.pts.length * 0.04, open = false, height, tier, prefs, have, blocked, elements, usual }) {
    const use = zone.use, factor = tier === 'premium' ? 1.15 : 1, target = (TARGET[use] ?? 120) * factor;
    const add = [], why = [];
    const pts = zone.pts.filter((p) => !blocked.some((b) => S.away(p, b) < 0.15));
    if (use === 'outdoor' || pts.length < 5) return { add, why, target: 0 };
    const near = (p, d = 0.6) => [...have, ...add].some((e) => G.dist(e.c, p) < d);
    const put = (name, c, more = {}) => { const e = S.make(name, c, more); add.push({ ...e, light: { group: more.group || spec(e).group } }); return e; };
    const ceiling = (name, c) => put(name, c, { lift: height - (name === 'Recessed light' ? 0.02 : 0.13) });
    const has = (kind) => [...have, ...add].some((e) => spec(e).kind === kind);

    // light where the work is done comes first
    for (const item of zone.items) {
      const s = item.style || '';
      if (use === 'kitchen' && /^(kisland|shakerisland)$|island/.test(s) && item.w >= 1 && !near(item.c, 1)) {
        put(item.w >= 1.4 && tier !== 'budget' ? 'Island pendants, three black domes' : 'Pendant, opal globe', item.c, { lift: 1.65, angle: item.angle || 0, group: 'task' });
        why.push('light over the island, where food is prepared and people sit');
      }
      if (use === 'dining' && /^(dine|diningset)/.test(s) && !near(item.c, 1)) {
        put(tier === 'premium' ? 'Chandelier, two lit halo rings' : 'Pendant, opal globe', item.c, { lift: 1.6 });
        why.push('a fitting centred on the table rather than on the room');
      }
      if (tier !== 'budget' && use === 'kitchen' && S.isWallCab(item) && !near(item.c, 0.5)) {
        put('Under-cabinet light', item.c, { lift: 1.35, angle: item.angle || 0, w: Math.min(item.w, 1.2), group: 'task' });
        why.push('strips under the wall cabinets, so you do not work in your own shadow');
      }
    }
    if (use === 'bathroom' || use === 'closet') {
      for (const item of zone.items.filter((e) => e.type === 'sink' || /vanity|^basin|pedestal/.test(e.style || ''))) {
        const wall = use === 'bathroom' && overBasin(item, room, elements, usual);
        if (wall && !near(wall.at, 0.8)) { put('Vanity light bar, three glass shades', wall.at, { lift: 1.9, angle: Math.atan2(-wall.n.x, wall.n.y), group: 'task' }); why.push('light at the mirror, on your face rather than behind your head'); }
      }
    }
    if (tier === 'premium' && use === 'bedroom') {
      for (const bed of zone.items.filter((e) => e.type === 'bed')) {
        for (const side of [-1, 1]) {
          const at = S.local(bed, side * (bed.w / 2 + 0.25), -bed.h / 2 + 0.1);
          if (S.roomOf(at, [room]) && !near(at, 0.5)) put('Sconce, opal globe', at, { lift: 1.4, angle: bed.angle || 0, group: 'accent' });
        }
      }
      if (add.some((e) => spec(e).kind === 'sconce')) why.push('a reading light each side of the bed');
    }

    // then enough general light to reach the level wanted, counting everything that shines in the room
    const surface = surfaceFor(use, tier, prefs, zone.pts.length * 0.04);
    const name = use === 'garage' || use === 'mechanical' ? 'Fluorescent light' : CEILING[surface];
    const mine = (e) => !open || zone.pts.some((q) => G.dist(q, e.c) < 0.45);
    const corners = zone.pts.filter((p) => p.clear >= 0.3);
    const rate = (more) => {
      const all = [...have, ...add, ...more], got = lux(zone.pts, all, height, area);
      // an activity has to work with the areas beside it switched off
      const own = !open || use === 'hall' || lux(zone.pts, all.filter(mine), height, area).avg >= target * 0.6;
      const dim = lux(corners.length ? corners : zone.pts, all, height, area).min;
      return { enough: got.avg >= target * NEAR && own, even: dim >= got.avg * EVEN };
    };
    const start = rate([]);
    if (!start.enough) {
      // the fewest in a tidy arrangement that reach the level; a few more only if that leaves it patchy
      let chosen = null, first = 0;
      for (const grid of grids(pts, Math.max(4, Math.ceil(area / (surface === 'recessed' ? 1.3 : 3))))) {
        const placed = spread(pts, grid).filter((p) => !near(p, 0.5)).map((p) => S.make(name, p, { lift: height - 0.02 }));
        if (first && placed.length > first * 1.5) break;
        const got = rate(placed);
        if (!first) chosen = placed;
        if (!got.enough) continue;
        if (!first) [first, chosen] = [placed.length, placed];
        if (got.even) { chosen = placed; break; }
      }
      for (const e of chosen || []) add.push({ ...e, light: { group: 'general' } });
      if (chosen && chosen.length) why.push(`${chosen.length} ${surface === 'recessed' && name === 'Recessed light' ? 'recessed' : 'ceiling'} fitting${chosen.length > 1 ? 's' : ''} spread evenly for about ${Math.round(target)} lux`);
    }
    // a hall or stair needs no dark stretch, however bright on average
    if (use === 'hall' && pts.length) { // open rooms' walkways and entries too
      let dark = lux(pts, [...have, ...add], height, area);
      for (let i = 0; i < 5 && dark.values.length && dark.min < target * 0.4; i++) {
        const p = pts[dark.values.indexOf(dark.min)];
        const at = nearest(pts.filter((q) => q.clear >= 0.3).length ? pts.filter((q) => q.clear >= 0.3) : pts, p);
        if (near(at, 0.9)) break;
        ceiling(name, { x: at.x, y: at.y });
        why.push('one more so no stretch is left dark');
        dark = lux(pts, [...have, ...add], height, area);
      }
    }
    return { add, why: [...new Set(why)], target };
  }

  const Lighting = { KINDS, TARGET, HOURS, EVEN, NEAR, spec, lux, grids, spread, layout };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lighting;
  else root.Lighting = Lighting;
})(this);
