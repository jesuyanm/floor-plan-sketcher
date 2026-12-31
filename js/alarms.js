/* Smoke and carbon monoxide alarms for one floor. Every design level gets the same ones. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  const Lighting = need('./lighting.js', 'Lighting');

  const s = (e) => e.style || '';
  const isSmoke = (e) => s(e) === 'smoke' || (s(e) === 'codetector' && !!(e.unit && e.unit.combo));
  const isCo = (e) => s(e) === 'codetector';

  /* A ceiling place near the middle of a room, clear of walls, fans and light fittings. */
  function place(spaces, near, elements) {
    const clutter = elements.filter((e) => e.c && (Lighting.spec(e) || /exhaust|ceilingfan|smoke|codetector/.test(s(e))));
    const stairs = elements.filter((e) => e.c && e.type === 'stairs');
    const free = spaces.filter((p) => p.clear >= 0.3 && clutter.every((e) => G.dist(e.c, p) >= 0.45) && stairs.every((e) => S.away(p, e) > 0.3));
    const from = free.length ? free : spaces;
    return from.reduce((best, p) => (G.dist(p, near) < G.dist(best, near) ? p : best), from[0]);
  }

  /* `spaces`: [{ room, use, pts, ways }]. → [{ space, add, why, notes }] */
  function layout({ spaces, rooms, elements, planned, facts, height, ceiling }) {
    const out = new Map(), all = () => [...elements, ...planned, ...[...out.values()].flatMap((r) => r.add)];
    const entry = (space) => out.get(space) || out.set(space, { space, add: [], why: [], notes: [] }).get(space);
    const inSpace = (space, e) => e.c && S.roomOf(e.c, rooms) === space.room;
    const has = (space, test) => all().some((e) => test(e) && inSpace(space, e));
    const middle = (space) => G.centroid(space.pts);
    const put = (space, name, why, near = middle(space)) => {
      if (!space.pts.length) return;
      // a combination alarm takes the place of the plain one planned in the same room
      const r = entry(space), plain = name.startsWith('Smoke and CO') ? r.add.findIndex((e) => s(e) === 'smoke') : -1;
      if (plain >= 0) r.add.splice(plain, 1);
      const p = place(space.pts, near, all());
      r.add.push(S.make(name, { x: p.x, y: p.y }, { lift: height - 0.05 }));
      r.why.push(why);
    };
    const beds = spaces.filter((x) => x.use === 'bedroom');
    const garaged = facts.garage === 'yes' || spaces.some((x) => x.use === 'garage');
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
        const doors = bed.ways.map((w) => w.mid);
        if (all().some((e) => isCo(e) && (inSpace(bed, e) || doors.some((d) => G.dist(e.c, d) <= 4.8)))) continue;
        const door = hall && doors.find((d) => hall.pts.some((p) => p.clear >= 0.3 && G.dist(p, d) <= 3.5));
        const others = beds.flatMap((b) => b.ways.map((w) => w.mid)).filter((d) => door && G.dist(d, door) <= 6);
        put(door ? hall : bed, 'Smoke and CO alarm, combination', 'a carbon monoxide alarm within reach of the bedroom door', door ? G.centroid(others.length ? others : [door]) : middle(bed));
      }
    }
    if (unsure && beds.length) for (const r of out.values()) r.notes.push('Carbon monoxide alarms are not planned yet: say under “About this house” whether it burns fuel or has an attached garage.');
    if (!beds.length && ceiling) for (const r of out.values()) r.notes.push('No bedroom is known on this floor.');
    for (const r of out.values()) r.notes.push('Alarms are normally wired together so that one sounding sounds them all. Confirm power and interconnection with your electrician.');
    return [...out.values()];
  }

  const Alarms = { layout, isSmoke, isCo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Alarms;
  else root.Alarms = Alarms;
})(this);
