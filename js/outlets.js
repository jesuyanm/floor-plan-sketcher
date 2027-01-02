/* Outlets for one room: what the checks ask for first, the same at every design level, then conveniences. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  const Electric = need('./electric.js', 'Electric');
  const Fit = need('./fit.js', 'Fit');
  const Placement = need('./placement.js', 'Placement');

  const ISLAND = /^(kisland|shakerisland|island|turnisland)$/;
  const RANGE = /^(range|krange|stove)$/, DRYER = /^(dryer|washstack|washtower|washpair|washpedestal|washcentre|dryertop)$/;
  const FRIDGE = /^(kfridge|fridgesurround|fridge)$/, WASHER = /^(washer|washstack|washtower|washpair|washpedestal|washcentre)$/;
  const TALL = /^(wardrobe|bookcase|shelves|larderwall|pantrywall)$/;
  const s = (e) => e.style || '';
  const isSink = S.isSink;
  const isBath = (e) => e.type === 'bath' || e.type === 'shower';

  // an appliance stands in front of its own outlet on purpose
  const APPLIANCE = /^(range|krange|stove|dryer|washer|washstack|washtower|washpair|washpedestal|washcentre|dryertop|kfridge|fridgesurround|fridge|dishwasher|kdishwasher)$/;
  const VEHICLE = /^(car|truck|suv|van|golfcart)$/;
  const appliance = (e) => APPLIANCE.test(s(e)) || e.type === 'fridge' || e.type === 'stove';

  /* The tall pieces standing on the floor that an outlet at `lift` on the wall face at `p` would be shut behind.
     A mirror or a shallow cupboard hung above a vanity has its outlets beside or through it, so it does not count. */
  function shutBehind(p, n, lift, elements) {
    return Fit.wallSpot(p, n, { elements: elements.filter((e) => !appliance(e)), low: lift - 0.06, high: lift + 0.06 })
      .by.filter((b) => { const env = Fit.envelope(b.el); return env.low <= 0.2 && env.high >= 1.4; });
  }

  /* Outlets already drawn that cannot be got at: [{ el, why, to }]. */
  function judge({ rooms, elements, usual, spaces }) {
    const out = [];
    for (const el of elements) {
      if (!el.c || !/^(outlet|outlet2|gfci)$/.test(s(el))) continue;
      const n = G.rotate({ x: 0, y: 1 }, el.angle || 0), face = G.sub(el.c, G.mul(n, el.h / 2)), lift = el.lift > 0 ? el.lift : 0.3;
      const hid = shutBehind(face, n, lift, elements)[0];
      const space = hid && spaces.find((x) => S.roomOf(el.c, rooms) === x.room);
      if (!space) continue;
      const free = space.runs.flatMap((r) => r.pts).filter((q) => G.dist(q, face) <= 2 && !shutBehind(q, q.n, lift, elements).length
        && !elements.some((e) => e !== el && e.c && /^(outlet|outlet2|gfci|outlet240|switch|switch3|dimmer)$/.test(s(e)) && G.dist(e.c, q) < 0.3));
      const best = free.sort((a, b) => G.dist(a, face) - G.dist(b, face))[0];
      const moved = best && S.onWall('Outlet', best, best.n);
      out.push({ el, why: hid.why.replace('stands in front of it', 'stands in front of it, so it cannot be reached'), to: moved ? { c: { x: best.x + best.n.x * el.h / 2, y: best.y + best.n.y * el.h / 2 }, angle: moved.angle } : null });
    }
    return out;
  }

  /* `ctx`: { room, rooms, elements, usual, use, tier, items, planned } → { add, why: [], notes: [] } */
  function layout(ctx) {
    const { room, rooms, elements, usual, use, tier, items, runs, planned = [] } = ctx;
    const add = [], why = [], notes = [];
    const outlets = () => [...elements.filter((e) => e.c && /^(outlet|outlet2|gfci|flooroutlet|outlet240)$/.test(s(e)) && S.roomOf(e.c, rooms) === room), ...add];
    const wet = items.filter((e) => isSink(e) || isBath(e));
    const baths = items.filter(isBath);
    // near water the outlet is a GFCI one, whatever it is for
    const put = (p, n, name = 'Outlet', lift = 0.3, behind = false) => {
      const wetted = wet.some((w) => S.away(G.add(p, G.mul(n, 0.11)), w) <= 1.55);
      const d = S.onWall(wetted && name !== '240V outlet' ? (lift > 0.9 ? 'GFCI outlet' : 'GFCI outlet') : name, p, n, { lift });
      if (baths.some((b) => S.away(d.c, b) < 0.5)) return null;
      // nor in a window or a doorway
      if (Placement.at(p, n, { kind: 'outlet', lift, elements, usual }).some((w) => w.kind === 'window' || w.kind === 'doorway')) return null;
      // nor shut behind a wardrobe or pantry. One serving the appliance that stands there may sit behind its
      // surround, but never behind a vehicle
      if (shutBehind(p, n, lift, elements).some((b) => !behind || VEHICLE.test(s(b.el)))) return null;
      // not on a switch, drawn or planned
      if ([...elements, ...planned].some((e) => e.c && /^(switch|switch3|dimmer)$/.test(s(e)) && Math.abs((e.lift || 1.2) - lift) < 0.25 && G.dist(e.c, d.c) < 0.16)) return null;
      add.push(d);
      return d;
    };
    const faces = () => runs.flatMap((r) => r.pts);
    const wallAt = (p, reach = 1.2) => {
      let best = null, d = reach;
      for (const q of faces()) { const k = G.dist(p, q); if (k < d) { d = k; best = q; } }
      return best;
    };
    const covered = (p, d, high) => outlets().some((o) => G.dist(o.c, p) <= d && (!high || (Electric.height(o) >= 0.9 && Electric.height(o) <= 1.5)));

    // appliances that need their own outlet
    for (const e of items) {
      const own = RANGE.test(s(e)) || e.type === 'stove' ? ['240V outlet', 1, 'the range'] : DRYER.test(s(e)) ? ['240V outlet', 1.5, 'the dryer'] : null;
      if (own && !outlets().some((o) => s(o) === 'outlet240' && S.away(o.c, e) <= own[1])) {
        const back = S.local(e, 0, -e.h / 2), inward = G.rotate({ x: 0, y: 1 }, e.angle || 0);
        if (put(back, inward, own[0], 0.3, true)) why.push(`a 240 V outlet for ${own[2]}`);
      }
      if ((FRIDGE.test(s(e)) || e.type === 'fridge') && !covered(e.c, 0.9)) { if (put(S.local(e, 0, -e.h / 2), G.rotate({ x: 0, y: 1 }, e.angle || 0), 'Outlet', 1.1, true)) why.push('an outlet behind the fridge'); }
      if (WASHER.test(s(e)) && !covered(e.c, 1)) { if (put(S.local(e, -e.w / 4, -e.h / 2), G.rotate({ x: 0, y: 1 }, e.angle || 0), 'Outlet', 1.1, true)) why.push('an outlet for the washer'); }
    }

    if (use === 'bathroom') {
      for (const sink of items.filter(isSink)) {
        // one that may already be protected is asked about, not doubled
        if (outlets().some((o) => S.away(o.c, sink) <= 1 && Electric.protection(o) !== 'no')) continue;
        const spots = [-1, 1].map((side) => S.local(sink, side * (sink.w / 2 + 0.15), -sink.h / 2))
          .map((p) => wallAt(p, 0.5)).filter(Boolean)
          .sort((a, b) => Math.min(9, ...baths.map((k) => S.away(b, k))) - Math.min(9, ...baths.map((k) => S.away(a, k))));
        const at = spots[0] || wallAt(sink.c, 1.1);
        if (at && put(at, at.n, 'GFCI outlet', 1.1)) why.push('a protected outlet beside the basin');
        else notes.push('No safe wall was found beside a basin for an outlet. Place one by hand.');
      }
      return { add, extra: [], why, extraWhy: [], notes };
    }
    if (['closet', 'outdoor'].includes(use)) return { add, extra: [], why, extraWhy: [], notes };

    // above the counters
    const counters = items.filter((e) => S.isCounter(e) && !ISLAND.test(s(e)) && !isSink(e));
    if (use !== 'laundry') {
      for (const c of counters) {
        const n = Math.max(1, Math.round(c.w / 0.2));
        for (let i = 0; i < n; i++) {
          const p = S.local(c, -c.w / 2 + (c.w * (i + 0.5)) / n, -c.h / 2);
          if (covered(p, 0.9, true)) continue;
          const q = S.local(c, Math.max(-c.w / 2 + 0.1, Math.min(c.w / 2 - 0.1, -c.w / 2 + (c.w * (i + 0.5)) / n + 0.5)), -c.h / 2);
          const inward = G.rotate({ x: 0, y: 1 }, c.angle || 0), along = G.rotate({ x: 0.2, y: 0 }, c.angle || 0);
          if ([q, G.sub(q, along), G.add(q, along), p].some((k) => put(k, inward, 'Kitchen counter outlet, 20A', 1.1))) why.push('outlets above the counter, no point of it far from one');
          else break;
          if (!covered(p, 0.9, true)) put(p, G.rotate({ x: 0, y: 1 }, c.angle || 0), 'Kitchen counter outlet, 20A', 1.1);
        }
      }
    }
    for (const island of items.filter((e) => ISLAND.test(s(e)) && e.w >= 0.6 && e.h >= 0.3)) {
      if (!outlets().some((o) => S.away(o.c, island) <= 0.08)) {
        const d = S.make(wet.some((w) => S.away(island.c, w) < 1.5) ? 'GFCI outlet' : 'Kitchen counter outlet, 20A', S.local(island, island.w / 2 - 0.05, 0), { lift: 0.75, angle: (island.angle || 0) - Math.PI / 2 });
        add.push(d);
        why.push('an outlet on the island');
      }
    }

    // round the walls, so that no point of a wall wide enough to stand furniture against is far from one
    const hall = use === 'hall', reach = 1.82;
    const blocked = (p) => items.some((e) => TALL.test(s(e)) && S.away(G.add(p, G.mul(p.n, 0.1)), e) === 0);
    if (use === 'garage') {
      const cars = Math.max(1, items.filter((e) => /^(car|truck|suv|van|golfcart)$/.test(s(e))).length);
      for (let i = outlets().length; i < cars && runs.length; i++) { const run = runs[0], p = run.pts[Math.floor(((i + 0.5) / cars) * (run.pts.length - 1))]; if (put(p, p.n, 'Outlet', 1.1)) why.push('one outlet for each car space'); }
    } else if (use === 'laundry') {
      for (let i = outlets().filter((o) => s(o) !== 'outlet240').length; i < 2 && runs.length; i++) { const p = runs[0].pts[Math.floor(((i + 1) / 3) * (runs[0].pts.length - 1))]; if (put(p, p.n, 'Outlet', 1.1)) why.push('a second laundry outlet for an iron or a charger'); else break; }
    } else if (use !== 'mechanical') {
      for (const run of runs.filter((r) => r.length >= 0.9)) {
        const marks = () => outlets().filter((o) => Electric.height(o) <= 1.7 && s(o) !== 'outlet240').map((o) => S.along(run, o.c)).filter((m) => m !== null);
        for (let guard = 0; guard < 30; guard++) {
          const have = marks();
          const gap = (p) => Math.min(Infinity, ...have.map((m) => (run.round ? Math.min(Math.abs(p.s - m), run.length - Math.abs(p.s - m)) : Math.abs(p.s - m))));
          const first = run.pts.find((p) => gap(p) > reach - 0.02);
          if (!first) break;
          // as far along as still serves that point, but not tight into a corner and not behind a tall piece
          const want = Math.min(first.s + reach - 0.12, run.length - 0.25);
          const options = run.pts.filter((p) => p.s <= Math.max(want, first.s) + 0.001 && p.s >= first.s - reach + 0.12);
          const order = [...options].reverse().filter((p) => gap(p) > 0.6);
          const tries = [...order.filter((p) => !blocked(p)), ...order, first];
          if (!tries.some((spot) => put(spot, spot.n))) break;
          why.push(hall ? 'outlets along the hall for cleaning' : 'outlets spaced so furniture can go anywhere without extension cords');
        }
      }
    }

    // conveniences: nothing here is asked for by a rule, so they are offered apart
    const asked = add.length, reasons = why.length;
    if (tier !== 'budget') {
      for (const bed of items.filter((e) => e.type === 'bed')) {
        for (const side of [-1, 1]) {
          const p = wallAt(S.local(bed, side * (bed.w / 2 + 0.2), -bed.h / 2), 0.6);
          if (p && !covered(p, 0.5) && put(p, p.n)) why.push('an outlet each side of the bed for phones and lamps');
        }
      }
      for (const desk of items.filter((e) => /^(kdesk|desk)/.test(s(e)))) {
        const p = wallAt(desk.c, 0.9);
        if (p && !covered(p, 0.6) && put(p, p.n, 'Double outlet', 0.9)) why.push('a double outlet above the desk');
      }
      for (const tv of items.filter((e) => /^(walltv|builtinmedia|tvstand)/.test(s(e)))) {
        const p = wallAt(tv.c, 0.8);
        if (p && !outlets().some((o) => G.dist(o.c, p) < 0.5 && Electric.height(o) > 0.8) && put(p, p.n, 'Double outlet', tv.style === 'walltv' ? 1.2 : 0.4)) why.push('power behind the television, so no cord shows');
      }
    }
    const extra = add.splice(asked), extraWhy = why.splice(reasons);
    return { add, extra, why: [...new Set(why)], extraWhy: [...new Set(extraWhy)], notes: [...new Set(notes)] };
  }

  const Outlets = { layout, judge };
  if (typeof module !== 'undefined' && module.exports) module.exports = Outlets;
  else root.Outlets = Outlets;
})(this);
