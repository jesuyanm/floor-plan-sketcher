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

  // Fit reads the fixtures' kinds from here, so it is found when first used
  const fit = () => (typeof require === 'function' && typeof module !== 'undefined' ? require('./fit.js') : root.Fit);
  const CEILING_KINDS = ['recessed', 'flush', 'panel', 'track', 'pendant', 'chandelier', 'island'];
  const HUNG = ['pendant', 'chandelier', 'island'];
  const SURFACE = /island|^waterfall$|^dine|diningset|table|desk|^bed|tub|counter/i;
  const above = (p, elements, d = 0.3) => elements.some((e) => e.c && !spec(e) && (e.type === 'bed' || e.type === 'table' || e.type === 'counter' || e.type === 'bath' || SURFACE.test(e.style || '')) && S.away(p, e) < d);

  /* Light that fills the room, as against light over one worktop or table's edge: what an island pendant gives is not it. */
  // a bar at a mirror lights a bathroom all round, so it counts
  const ambient = (fixtures, elements) => fixtures.filter((e) => (['general', 'lamp'].includes(spec(e).group) || spec(e).kind === 'vanity')
    && !(HUNG.includes(spec(e).kind) && elements.some((x) => x.c && !spec(x) && /island|^waterfall$/.test(x.style || '') && S.away(e.c, x) < 0.2)));
  // at least this share of the wanted level has to come from light that fills the room
  const FILL = 0.5;

  /* What to do with each light already there: { el, verdict: 'keep'|'move'|'remove'|'confirm', to, why }.
     `pts` are the room's floor points. */
  function judge({ lights, elements, pts, height, room = null }) {
    const Fit = fit(), out = [], standing = [];
    const inRoom = (p) => !room || S.roomOf(p, [room]);
    const open = (p) => pts.filter((q) => q.clear >= 0.45 && G.dist(q, p) <= 1.8 && Fit.ceilingSpot(q, { elements, ceiling: height, room }).ok
      && ![...lights, ...standing].some((l) => G.dist(l.c, q) < 0.6));
    const under = Fit.underCabinet(elements, height).filter((u) => inRoom(u.cab.c));
    const fitted = (cab) => lights.some((l) => spec(l).kind === 'under' && S.away(l.c, cab) < 0.3);
    for (const el of lights) {
      const kind = spec(el).kind, say = (verdict, why, to) => out.push({ el, verdict, why, ...(to ? { to } : {}) });
      if (kind === 'under') {
        const cab = elements.find((e) => e.c && S.isWallCab(e) && S.away(el.c, e) < 0.3);
        const env = cab && Fit.envelope(cab, height), lift = el.lift > 0 ? el.lift : 0;
        if (!cab) {
          const spare = under.find((u) => !fitted(u.cab));
          if (spare) say('move', 'there is no upper cabinet above it, and this one has a worktop below and no strip', { c: { ...spare.cab.c }, lift: +(spare.underside - 0.03).toFixed(3), angle: spare.cab.angle || 0 });
          else say('remove', 'there is no upper cabinet above it to fix it to');
        } else if (!env) say('confirm', 'the height of the cabinet above it is not known');
        else if (lift > env.low + 0.02 || lift < env.low - 0.2) say('move', `it is at ${lift.toFixed(2)} m and the underside of the cabinet is at ${env.low.toFixed(2)} m`, { lift: +(env.low - 0.03).toFixed(3) });
        else if (!under.some((u) => u.cab === cab)) say('confirm', 'there is no worktop under its cabinet for it to light');
        else say('keep', 'it is under an upper cabinet with a worktop below');
        continue;
      }
      if (!CEILING_KINDS.includes(kind)) { say('keep', 'it is a wall or standing light'); continue; }
      const spot = Fit.ceilingSpot(el.c, { elements, ceiling: height, room });
      const twin = standing.find((l) => G.dist(l.c, el.c) < 0.25);
      if (!spot.ok) {
        const free = open(el.c);
        if (free.length) { const to = nearest(free, el.c); standing.push({ ...el, c: to }); say('move', spot.by[0].why, { c: { x: to.x, y: to.y } }); } else say('remove', `${spot.by[0].why}, and there is no open ceiling near it`);
        continue;
      }
      if (twin) { say('remove', 'it is all but on top of another fitting'); continue; }
      standing.push(el);
      if (spot.unsure.length) { say('confirm', spot.unsure[0].why); continue; }
      const env = HUNG.includes(kind) && Fit.envelope(el, height);
      if (env && env.low < 2.03 && !above(el.c, elements)) say('confirm', `it hangs down to ${env.low.toFixed(2)} m with no table, island or bed under it, low enough to walk into`);
      else say('keep', 'it is clear of cabinets and in a usable place');
    }
    return out;
  }

  /* The fittings for one zone of a room. `have` are all the lights already in the room, `area` its whole floor.
     Returns { add, why: [], target }. */
  function layout({ room, zone, area = zone.pts.length * 0.04, open = false, height, tier, prefs, have, blocked, elements, usual }) {
    const use = zone.use, factor = tier === 'premium' ? 1.15 : 1, target = (TARGET[use] ?? 120) * factor;
    const add = [], why = [];
    const Fit = fit(), confirm = [];
    const spot = (p) => Fit.ceilingSpot(p, { elements, ceiling: height, room });
    // new fittings stand well off tall pieces; where a room is too tight for that, just clear of them
    const free = zone.pts.filter((p) => !blocked.some((b) => S.away(p, b) < 0.15));
    const wide = free.filter((p) => Fit.ceilingSpot(p, { elements, ceiling: height, room, margin: 0.35 }).ok && p.clear >= 0.45);
    const pts = wide.length >= 20 ? free.filter((p) => Fit.ceilingSpot(p, { elements, ceiling: height, room, margin: 0.35 }).ok) : free.filter((p) => spot(p).ok);
    if (use === 'outdoor' || zone.pts.length < 5) return { add, why, confirm, target: 0 };
    // a fitting wanted over a table or island: placed only where the ceiling above it is open
    const overhead = (name, c, what) => {
      const got = spot(c);
      if (!got.ok) confirm.push(`No light is placed over the ${what}: ${got.by[0].why}.`);
      return got.ok;
    };
    const near = (p, d = 0.6) => [...have, ...add].some((e) => G.dist(e.c, p) < d);
    const put = (name, c, more = {}) => { const e = S.make(name, c, more); add.push({ ...e, light: { group: more.group || spec(e).group } }); return e; };
    const ceiling = (name, c) => put(name, c, { lift: height - (name === 'Recessed light' ? 0.02 : 0.13) });
    const has = (kind) => [...have, ...add].some((e) => spec(e).kind === kind);

    // light where the work is done comes first
    for (const item of zone.items) {
      const s = item.style || '';
      if (use === 'kitchen' && /^(kisland|shakerisland|waterfall)$|island/.test(s) && item.w >= 1 && !near(item.c, 1) && overhead('pendant', item.c, 'island')) {
        put(item.w >= 1.4 && tier !== 'budget' ? 'Island pendants, three black domes' : 'Pendant, opal globe', item.c, { lift: 1.65, angle: item.angle || 0, group: 'task' });
        why.push('light over the island, where food is prepared and people sit');
      }
      if (use === 'dining' && /^(dine|diningset)/.test(s) && !near(item.c, 1) && overhead('pendant', item.c, 'table')) {
        put(tier === 'premium' ? 'Chandelier, two lit halo rings' : 'Pendant, opal globe', item.c, { lift: 1.6 });
        why.push('a fitting centred on the table rather than on the room');
      }
    }
    // strips only where an upper cabinet has a worktop under it, fixed at that cabinet's own underside
    if (tier !== 'budget' && use === 'kitchen') {
      for (const { cab, underside } of Fit.underCabinet(elements, height)) {
        // a cabinet hung on the wall counts to the part of the room it is beside, listed there or not
        if (!(zone.items.includes(cab) || zone.pts.some((p) => S.away(p, cab) < 0.35)) || [...have, ...add].some((e) => spec(e).kind === 'under' && S.away(e.c, cab) < 0.3)) continue;
        put('Under-cabinet light strip', cab.c, { lift: +(underside - 0.03).toFixed(3), angle: cab.angle || 0, w: Math.min(cab.w, 1.2), group: 'task' });
        why.push('strips under the wall cabinets that have a worktop below, so you do not work in your own shadow');
      }
    }
    if (use === 'bathroom' || use === 'closet') {
      for (const item of zone.items.filter((e) => e.type === 'sink' || /vanity|^basin|pedestal/.test(e.style || ''))) {
        const wall = use === 'bathroom' && overBasin(item, room, elements, usual);
        const clear = wall && Fit.wallSpot(wall.at, wall.n, { elements: elements.filter((e) => e !== item), ceiling: height, low: 1.85, high: 2.0 });
        if (clear && !clear.ok) confirm.push(`No light bar is placed at the basin: ${clear.by[0].why}.`);
        if (clear && clear.ok && !near(wall.at, 0.8)) { put('Vanity light bar, three glass shades', wall.at, { lift: 1.9, angle: Math.atan2(-wall.n.x, wall.n.y), group: 'task' }); why.push('light at the mirror, on your face rather than behind your head'); }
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
      const fill = lux(zone.pts, ambient(all, elements), height, area).avg >= target * FILL;
      return { enough: got.avg >= target * NEAR && own && fill, even: dim >= got.avg * EVEN };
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
    // worktop with no upper cabinet over it gets its light from the ceiling, over its front edge
    if (use === 'kitchen' && tier !== 'budget' && surface === 'recessed') {
      const uppers = elements.filter((e) => e.c && S.isWallCab(e));
      for (const item of zone.items.filter((e) => S.isCounter(e) && !/island/.test(e.style || '') && !uppers.some((u) => S.away(u.c, e) < 0.2))) {
        const c = S.local(item, 0, item.h / 2 - 0.05);
        if (near(c, 0.7) || !spot(c).ok || lux([c], [...have, ...add], height, area).avg >= target * NEAR) continue;
        put('Recessed light', { x: c.x, y: c.y }, { lift: height - 0.02, group: 'task' });
        why.push('a light over worktop that has no cabinet above it');
      }
    }
    for (const e of add) if (CEILING_KINDS.includes(spec(e).kind)) for (const u of spot(e.c).unsure) confirm.push(`Check the ceiling fittings on site: ${u.why}.`);
    return { add, why: [...new Set(why)], confirm: [...new Set(confirm)], target };
  }

  const Lighting = { KINDS, TARGET, HOURS, EVEN, NEAR, FILL, CEILING_KINDS, spec, lux, grids, spread, layout, judge, ambient };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lighting;
  else root.Lighting = Lighting;
})(this);
