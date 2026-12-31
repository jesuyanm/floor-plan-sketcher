/* Smoke and carbon monoxide alarms for one floor. Every design level gets the same ones. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  const Lighting = need('./lighting.js', 'Lighting');
  const Fit = need('./fit.js', 'Fit');

  const s = (e) => e.style || '';
  const isSmoke = (e) => s(e) === 'smoke' || (s(e) === 'codetector' && !!(e.unit && e.unit.combo));
  const isCo = (e) => s(e) === 'codetector';

  const COOKING = /^(stove|range|krange|cooktop|kcooktop|hobbase)$/;
  const cooking = (e) => e.type === 'stove' || COOKING.test(s(e));

  /* A ceiling place near the middle of a room, clear of walls, fans, light fittings and tall pieces, and away from
     the stove where the room allows. Null when there is none: an alarm is never put somewhere it cannot work. */
  function place(pts, near, elements, height, room) {
    const clutter = elements.filter((e) => e.c && (Lighting.spec(e) || /exhaust|ceilingfan|smoke|codetector/.test(s(e))));
    const stairs = elements.filter((e) => e.c && e.type === 'stairs');
    const free = pts.filter((p) => p.clear >= 0.3 && clutter.every((e) => G.dist(e.c, p) >= (/ceilingfan/.test(s(e)) ? e.w / 2 + 0.9 : 0.45))
      && stairs.every((e) => S.away(p, e) > 0.3) && Fit.ceilingSpot(p, { elements, ceiling: height, room }).ok);
    const stoves = elements.filter((e) => e.c && cooking(e));
    const calm = free.filter((p) => stoves.every((e) => S.away(p, e) >= 3));
    const from = calm.length ? calm : free;
    return from.length ? from.reduce((best, p) => (G.dist(p, near) < G.dist(best, near) ? p : best), from[0]) : null;
  }

  /* `spaces`: [{ room, use, pts, ways }]. → [{ space, add, why, notes }] */
  function layout({ spaces, rooms, elements, planned, facts, height, ceiling, usual = 0.15 }) {
    const out = new Map(), all = () => [...elements, ...planned, ...[...out.values()].flatMap((r) => r.add)];
    const entry = (space) => out.get(space) || out.set(space, { space, add: [], why: [], notes: [] }).get(space);
    const inSpace = (space, e) => e.c && S.roomOf(e.c, rooms) === space.room;
    const has = (space, test) => all().some((e) => test(e) && inSpace(space, e));
    const middle = (space) => G.centroid(space.pts);
    const put = (space, name, why, near = middle(space)) => {
      if (!space.pts.length) return;
      // a combination alarm takes the place of the plain one planned in the same room
      const r = entry(space), plain = name.startsWith('Smoke and CO') ? r.add.findIndex((e) => s(e) === 'smoke') : -1;
      const was = plain >= 0 ? r.add.splice(plain, 1)[0] : null;
      const p = place(space.pts, near, all(), height, space.room);
      if (!p) {
        if (was) r.add.splice(plain, 0, was);
        r.notes.push(`No clear ceiling place was found for ${why}. Choose one with your electrician.`);
        return;
      }
      r.add.push(S.make(name, { x: p.x, y: p.y }, { lift: height - 0.05 }));
      r.why.push(why);
    };
    const beds = spaces.filter((x) => x.use === 'bedroom');
    const garaged = facts.garage === 'yes' || spaces.some((x) => x.use === 'garage' && S.attachedGarage(x.room, rooms));
    const needsCo = facts.fuel === 'yes' || garaged, unsure = !needsCo && !(facts.fuel === 'no' && facts.garage === 'no');
    // the hall that serves the most bedrooms stands for the storey
    const halls = spaces.filter((x) => x.use === 'hall' || (!x.use && x.pts.length > 40)).sort((a, b) => b.pts.length - a.pts.length);
    const hall = halls[0];

    for (const bed of beds) if (!has(bed, isSmoke)) put(bed, 'Smoke detector', 'a smoke alarm in the bedroom');
    if (beds.length && hall && !has(hall, isSmoke)) {
      // between the bedroom doors it opens to, so one unit can serve them all and both kinds of alarm
      const doors = beds.flatMap((b) => b.ways.map((w) => w.mid)).filter((d) => hall.pts.some((p) => G.dist(p, d) <= 1.5));
      put(hall, needsCo ? 'Smoke and CO alarm, combination' : 'Smoke detector', 'an alarm outside the bedrooms, heard with their doors shut', doors.length ? G.centroid(doors) : middle(hall));
    }
    if (!all().some((e) => isSmoke(e) && spaces.some((x) => inSpace(x, e)))) {
      const where = hall || spaces.filter((x) => x.pts.length > 40)[0] || spaces[0];
      if (where) put(where, 'Smoke detector', 'every storey needs at least one smoke alarm');
    }
    if (needsCo) {
      for (const bed of beds) {
        const covered = () => all().some((e) => isCo(e) && (inSpace(bed, e) || bed.ways.some((w) => S.servesDoor(e.c, w, rooms, usual, 4.8))));
        if (covered()) continue;
        const why = 'a carbon monoxide alarm within reach of the bedroom door';
        // outside the door if the hall is what the door opens into, or else inside the bedroom
        const way = hall && bed.ways.find((w) => S.roomOf(G.add(w.mid, G.mul(w.n, -(usual / 2 + 0.2))), rooms) === hall.room);
        if (way) {
          const others = beds.flatMap((b) => b.ways.map((w) => w.mid)).filter((d) => G.dist(d, way.mid) <= 6);
          put(hall, 'Smoke and CO alarm, combination', why, G.centroid(others.length ? others : [way.mid]));
        }
        if (!covered()) put(bed, 'Smoke and CO alarm, combination', why);
      }
    }
    if (unsure && beds.length) for (const r of out.values()) r.notes.push('Carbon monoxide alarms are not planned yet: say under “About this house” whether it burns fuel or has an attached garage.');
    if (!beds.length && ceiling) for (const r of out.values()) r.notes.push('No bedroom is known on this floor.');
    for (const r of out.values()) r.notes.push('Alarms are normally wired together so that one sounding sounds them all. Confirm power and interconnection with your electrician.');
    return [...out.values()];
  }

  /* What is wrong with where the alarms already drawn are: [{ el, why, to }]. `to` is a better place, when one is found. */
  function judge({ spaces, elements, height }) {
    const out = [];
    for (const space of spaces) {
      const mine = elements.filter((e) => e.c && (isSmoke(e) || isCo(e)) && space.pts.some((p) => G.dist(p, e.c) < 0.2));
      for (const el of mine) {
        if (el.lift > 0 && el.lift < height - 0.4) continue; // on a wall or low down: a CO alarm may be
        const others = elements.filter((e) => e !== el);
        const spot = Fit.ceilingSpot(el.c, { elements: others, ceiling: height, room: space.room });
        const stove = isSmoke(el) && others.find((e) => e.c && cooking(e) && S.away(el.c, e) < 1.8);
        const fan = others.find((e) => e.c && /ceilingfan/.test(s(e)) && G.dist(e.c, el.c) < e.w / 2 + 0.9);
        const why = !spot.ok ? spot.by[0].why : stove ? 'it is close to the stove, where cooking sets it off' : fan ? 'a ceiling fan beside it can keep smoke from reaching it' : '';
        if (why) out.push({ el, why, to: place(space.pts, el.c, others, height, space.room) });
      }
    }
    return out;
  }

  const Alarms = { layout, judge, place, isSmoke, isCo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Alarms;
  else root.Alarms = Alarms;
})(this);
