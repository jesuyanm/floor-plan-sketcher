/* Networking and low voltage: a cabinet, jacks where screens and desks are, a ceiling access point for each floor
   and a doorbell. Offered only when asked for. Nothing here claims how far a wireless signal reaches. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  const Fit = need('./fit.js', 'Fit');

  const style = (e) => e.style || '';
  const DEVICE = /^(datajack|tvjack|accesspoint|netcabinet|router|doorbell|camera)$/;
  const SCREEN = /^(walltv|builtinmedia|tvstand|floatmedia|mediawall|slatmedia|tv)$/;
  const DESK = /^(kdesk|desk)/;
  const TAKEN = /^(outlet|outlet2|gfci|outlet240|switch|switch3|dimmer|datajack|tvjack|netcabinet|router|doorbell|camera)$/;

  /* The nearest open place on a wall to `p`, clear of other devices and of tall pieces at that height. */
  function wallNear(p, runs, elements, lift, reach = 1.5) {
    const spots = runs.flatMap((r) => r.pts).filter((q) => G.dist(q, p) <= reach).sort((a, b) => G.dist(a, p) - G.dist(b, p));
    return spots.find((q) => Fit.wallSpot(q, q.n, { elements, low: lift - 0.08, high: lift + 0.08 }).by.length === 0
      && !elements.some((e) => e.c && TAKEN.test(style(e)) && G.dist(e.c, q) < 0.25)) || null;
  }

  /* `spaces` are one floor's surveyed rooms. `house` says whether a cabinet is already had or planned elsewhere.
     → [{ space, add, why, notes }] */
  function layout({ spaces, rooms, elements, planned, height, tier, cabinet, outsideDoors = [] }) {
    const out = [], all = () => [...elements, ...planned, ...out.flatMap((r) => r.add)];
    const entry = (space) => out.find((r) => r.space === space) || out[out.push({ space, add: [], why: [], notes: [] }) - 1];
    const has = (test, near, d) => all().some((e) => e.c && test(e) && G.dist(e.c, near) <= d);
    const jack = (space, name, p, lift, why) => {
      const at = wallNear(p, space.runs, all(), lift);
      if (!at) { entry(space).notes.push(`No open wall was found for ${why}. Place it by hand.`); return; }
      const r = entry(space);
      r.add.push(S.onWall(name, at, at.n, { lift }));
      r.why.push(why);
    };
    const inSpace = (space) => elements.filter((e) => e.c && S.roomOf(e.c, rooms) === space.room);

    if (cabinet) {
      const home = ['mechanical', 'laundry', 'closet', 'garage', 'office'].map((use) => spaces.find((x) => x.use === use)).find(Boolean);
      if (home) jack(home, 'Network cabinet, internet hub', home.pts[Math.floor(home.pts.length / 2)], 1.2, 'one place where the internet service and every cable come together');
    }
    for (const space of spaces) {
      for (const e of inSpace(space)) {
        if (SCREEN.test(style(e))) {
          const lift = style(e) === 'walltv' ? 1.2 : 0.4;
          if (!has((x) => style(x) === 'datajack', e.c, 1.5)) jack(space, 'Data jack', e.c, lift, 'a wired connection behind the television');
          if (!has((x) => style(x) === 'tvjack', e.c, 1.5)) jack(space, 'TV jack', e.c, lift, 'a television outlet behind it');
        }
        if (DESK.test(style(e)) && !has((x) => style(x) === 'datajack', e.c, 1.5)) jack(space, 'Data jack', e.c, 0.4, 'a wired connection at the desk');
      }
    }
    // one access point for the floor, near its middle
    if (!elements.some((e) => style(e) === 'accesspoint') && spaces.length) {
      const points = spaces.flatMap((x) => x.pts), middle = G.centroid(points);
      const free = spaces.filter((x) => x.use !== 'bathroom' && x.use !== 'closet' && x.use !== 'mechanical')
        .flatMap((x) => x.pts.filter((p) => p.clear >= 0.45 && Fit.ceilingSpot(p, { elements, ceiling: height, room: x.room }).ok
          && !all().some((e) => e.c && /^(smoke|codetector)$/.test(style(e)) && G.dist(e.c, p) < 0.9)).map((p) => ({ p, x })))
        .sort((a, b) => G.dist(a.p, middle) - G.dist(b.p, middle))[0];
      if (free) {
        const r = entry(free.x);
        r.add.push(S.make('Wi-Fi access point, ceiling', { x: free.p.x, y: free.p.y }, { lift: height - 0.05 }));
        r.why.push('a ceiling access point near the middle of the floor');
        r.notes.push('How far the signal reaches depends on the building; no coverage is claimed. Run a cable there and test before adding more.');
      }
    }
    for (const { door, mid, n, usual } of outsideDoors.slice(0, 1)) {
      if (has((x) => style(x) === 'doorbell', mid, 2)) continue;
      const u = G.unit(G.sub(door.b, door.a)), face = G.add(door.b, G.mul(n, usual / 2)), p = G.add(face, G.mul(u, 0.18));
      const space = spaces.find((x) => x.room === outsideDoors[0].room);
      if (!space) continue;
      const r = entry(space);
      r.add.push(S.onWall('Doorbell', p, n, { lift: 1.2 }));
      if (tier === 'premium') r.add.push(S.onWall('Security camera', G.add(face, G.mul(u, 0.6)), n, { lift: 2.4 }));
      r.why.push(tier === 'premium' ? 'a doorbell and a camera at the front door' : 'a doorbell at the front door');
    }
    return out.filter((r) => r.add.length || r.notes.length);
  }

  const Network = { layout, DEVICE };
  if (typeof module !== 'undefined' && module.exports) module.exports = Network;
  else root.Network = Network;
})(this);
