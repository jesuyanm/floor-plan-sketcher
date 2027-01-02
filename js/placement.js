/* Whether something fixed on a wall can be where it is drawn, and be got at. One set of tests for switches,
   outlets, jacks and thermostats, used by the warnings on the plan and by every proposal, so that moving a door, a
   window or a wardrobe shows at once what it spoiled. These are physical and practical tests, not code rules.

   A problem is { kind, grade, text }: grade 'conflict' means it cannot go there as drawn; 'access' means it can,
   but is awkward to reach. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const S = need('./spatial.js', 'Spatial');
  // heights of furniture are known once the 3D shapes are in; without them only doors, windows and walls are judged
  const fit = () => (typeof require === 'function' && typeof module !== 'undefined' ? require('./fit.js') : root.Fit);

  const SWITCH = /^(switch|switch3|dimmer)$/, OUTLET = /^(outlet|outlet2|gfci|outlet240)$/, JACK = /^(datajack|tvjack)$/, STAT = /^thermostat/;
  const HEIGHT = { outlet: 0.3, outlet2: 0.3, gfci: 1.1, outlet240: 0.3, datajack: 0.3, tvjack: 0.3 };
  // an appliance stands in front of its own outlet on purpose
  const APPLIANCE = /^(range|krange|stove|dryer|washer|washstack|washtower|washpair|washpedestal|washcentre|dryertop|kfridge|fridgesurround|fridge|dishwasher|kdishwasher)$/;
  const CURTAIN = /curtain|drape|blind/;
  const style = (e) => e.style || '';
  const kindOf = (e) => (SWITCH.test(style(e)) ? 'switch' : OUTLET.test(style(e)) ? 'outlet' : JACK.test(style(e)) ? 'jack' : STAT.test(style(e)) ? 'thermostat' : '');
  const liftOf = (e) => (e.lift > 0 ? e.lift : HEIGHT[style(e)] ?? 1.2);
  const NAMES = { switch: 'switch', outlet: 'outlet', jack: 'jack', thermostat: 'thermostat' };

  /* Every problem with a fitting of `kind` on the wall face at `p`, facing `n`, its middle `lift` up. `skip` is the
     piece itself. `rooms` are { ring } as the checks and the assistant already have them. */
  function at(p, n, { kind = 'switch', lift = 1.2, half = 0.06, elements, rooms = [], usual = 0.14, skip = null, onPiece = false }) {
    const out = [], name = NAMES[kind] || 'fitting';
    // worked by hand, so how it is reached matters; an outlet behind a door or beside trim is ordinary
    const hand = kind === 'switch' || kind === 'thermostat';
    const say = (k, grade, text) => { if (!out.some((o) => o.kind === k)) out.push({ kind: k, grade, text }); };
    const front = G.add(p, G.mul(n, 0.08));

    const faces = S.faces(elements, usual);
    const onWall = faces.some((f) => G.dot(f.n, n) > 0.9 && G.projectOnSegment(p, f.a, f.b).distance < 0.07);
    if (!onWall && !onPiece) say('off-wall', 'conflict', `this ${name} is not on a wall.`);

    for (const o of elements) {
      if (!['door', 'sliding', 'opening', 'window'].includes(o.type) || !o.a || !o.b) continue;
      const long = G.dist(o.a, o.b), u = G.unit(G.sub(o.b, o.a));
      if (Math.abs(G.dot(u, n)) > 0.3 || Math.abs(G.dot(G.sub(p, o.a), n)) > usual / 2 + 0.14) continue; // another wall
      const window = o.type === 'window';
      const low = window ? (o.lift >= 0 ? o.lift : 0.9) : 0, high = low + (o.tall > 0 ? o.tall : window ? 1.2 : 2.05);
      if (lift + half <= low || lift - half >= high) continue; // below the sill or over the head
      const t = G.dot(G.sub(p, o.a), u), what = window ? 'window' : o.type === 'opening' ? 'opening' : 'door';
      if (t > -half + 0.005 && t < long + half - 0.005) say(window ? 'window' : 'doorway', 'conflict', `this ${name} is where the ${what} is.`);
      else if (hand && what !== 'opening' && t > -half - 0.07 && t < long + half + 0.07) say('trim', 'access', `this ${name} is on the trim of a ${what}. Leave about 3″ (75 mm) beside it.`);
    }

    const room = S.roomOf(front, rooms);
    if (room && hand) {
      for (const way of S.doorways(room, rooms, elements, usual)) {
        if (!way.swings) continue;
        const hinge = way.jambs[1], past = G.dot(G.sub(p, hinge.p), hinge.out), off = Math.abs(G.dot(G.sub(p, hinge.p), way.n));
        if (past > 0.01 && past < G.dist(way.door.a, way.door.b) && off < usual + 0.1) say('behind-door', 'access', `this ${name} is behind the door when the door is open.`);
      }
    }

    const Fit = fit();
    const others = elements.filter((e) => e !== skip && e.c);
    if (Fit) {
      const tall = kind === 'outlet' || kind === 'jack';
      const list = kind === 'outlet' ? others.filter((e) => !APPLIANCE.test(style(e)) && e.type !== 'fridge' && e.type !== 'stove') : others;
      for (const b of Fit.wallSpot(p, n, { elements: list, low: lift - half, high: lift + half }).by) {
        if (CURTAIN.test(style(b.el))) continue;
        const env = Fit.envelope(b.el);
        // an outlet behind a sofa or under a desk is usual; one shut behind something tall is not
        if (tall && !(env.low <= 0.2 && env.high >= 1.4)) continue;
        say('blocked', 'conflict', `this ${name} cannot be reached: ${b.why}.`);
      }
    }
    if (hand && others.some((e) => CURTAIN.test(style(e)) && S.away(front, e) < 0.02)) say('curtain', 'access', `this ${name} is behind a curtain or blind.`);
    if (hand) {
      const tight = faces.some((f) => Math.abs(G.dot(f.n, n)) < 0.5 && G.projectOnSegment(front, f.a, f.b).distance < half + 0.03);
      if (tight) say('corner', 'access', `this ${name} is tight in a corner.`);
    }
    return out;
  }

  /* The same for a fitting already drawn. */
  function of(el, { elements, rooms, usual = 0.14 }) {
    const kind = kindOf(el);
    if (!kind || !el.c || el.sits) return [];
    // the wall face it is on is the nearest one, whichever way the piece was drawn turned
    const turned = G.rotate({ x: 0, y: 1 }, el.angle || 0);
    let n = turned, p = G.sub(el.c, G.mul(turned, (el.h || 0.06) / 2)), near = 0.16;
    // of the faces it touches, one it is turned to suit comes first: in a corner the other wall is just as near
    const suits = (f) => G.dot(f.n, turned) > 0.7;
    const faces = S.faces(elements, usual);
    for (const f of [...faces.filter(suits), ...faces.filter((f) => !suits(f))]) {
      if (near < 0.16 && suits({ n }) && !suits(f)) break;
      const hit = G.projectOnSegment(el.c, f.a, f.b), q = G.add(f.a, G.mul(G.sub(f.b, f.a), Math.max(0, Math.min(1, G.dot(G.sub(el.c, f.a), G.sub(f.b, f.a)) / (G.dot(G.sub(f.b, f.a), G.sub(f.b, f.a)) || 1)))));
      const front = G.dot(G.sub(el.c, q), f.n) >= -0.06; // drawn a little into the wall still counts
      if (front && hit.distance < near) { near = hit.distance; n = f.n; p = q; }
    }
    const onPiece = elements.some((e) => e !== el && e.c && !kindOf(e) && S.away(el.c, e) < 0.08 && (e.type === 'counter' || /island|desk|vanity|counter|kbase|kunit|waterfall/.test(style(e))));
    return at(p, n, { kind, lift: liftOf(el), elements, rooms, usual, skip: el, onPiece });
  }

  const all = (ctx) => ctx.elements.filter((e) => e.c && kindOf(e)).flatMap((el) => of(el, ctx).map((problem) => ({ el, ...problem })));

  const Placement = { at, of, all, kindOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = Placement;
  else root.Placement = Placement;
})(this);
