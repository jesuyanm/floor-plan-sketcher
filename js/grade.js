/* The ground around the house, as one set of levels that elevations, sections, the site plan, the checks and the
   3D view all read. A level is given at each corner of the house (top left, top right, bottom right and bottom
   left of the plan), and at any number of extra places along its four sides; the ground runs straight from one to
   the next, so each side can rise and fall on its own. Levels are measured from
   the usual ground level, which is 0: the height the ground floor's own level is counted from. Nothing here moves
   a window or adds a well; where the ground and the drawing disagree, it says so. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const Fl = need('./floors.js', 'Floors');

  const CORNERS = ['tl', 'tr', 'br', 'bl'];
  const LIMIT = 8; // metres above or below the usual level

  /* The four sides, each running from one corner to another: left to right, or top to bottom. */
  const SIDES = { top: ['tl', 'tr'], right: ['tr', 'br'], bottom: ['bl', 'br'], left: ['tl', 'bl'] };
  const MOST = 24; // extra points in all

  /* Levels read from any file, or null when the ground is level at 0 and no points have been put in. An extra
     point is { side, t, z }: how far along its side, 0 to 1, so it stays in proportion if the house changes size. */
  function clean(data) {
    if (!data || typeof data !== 'object') return null;
    const level = (v) => (Number.isFinite(v) ? Math.round(Math.max(-LIMIT, Math.min(LIMIT, v)) * 1000) / 1000 : 0);
    const out = Object.fromEntries(CORNERS.map((k) => [k, level(data[k])]));
    const points = (Array.isArray(data.points) ? data.points : [])
      .filter((p) => p && Object.prototype.hasOwnProperty.call(SIDES, p.side) && Number.isFinite(p.t))
      .slice(0, MOST)
      .map((p) => ({ side: p.side, t: Math.round(Math.max(0.01, Math.min(0.99, p.t)) * 10000) / 10000, z: level(p.z) }));
    if (points.length) out.points = points;
    // set on the house on purpose: level ground there even where the property slopes
    if (data.own === true) out.own = true;
    return out.own || points.length || CORNERS.some((k) => out[k] !== 0) ? out : null;
  }

  /* How far a side stands above or below the straight line between its corners, at `t` along it. */
  function bend(grade, side, t) {
    const [a, b] = SIDES[side];
    const knots = [[0, 0], ...grade.points.filter((p) => p.side === side).sort((p, q) => p.t - q.t)
      .map((p) => [p.t, p.z - (grade[a] + (grade[b] - grade[a]) * p.t)]), [1, 0]];
    const i = Math.max(1, knots.findIndex(([at0]) => at0 >= t));
    const [t0, d0] = knots[i - 1], [t1, d1] = knots[i];
    return t1 - t0 > 1e-9 ? d0 + ((d1 - d0) * (t - t0)) / (t1 - t0) : d1;
  }

  /* Every level given, corners and points. */
  const levelsOf = (grade) => [...CORNERS.map((k) => grade[k]), ...(grade.points || []).map((p) => p.z)];

  const ringsOf = (floors) => floors.flatMap((f) => f.elements.filter((e) => e.type === 'room' && !e.zone).map((e) => M.ring(e)).filter((r) => r.length > 2));

  /* The plan rectangle the corner levels belong to: round the ground floor, or round everything drawn. */
  function box(floors) {
    const main = floors.filter((f) => f.id === Fl.GROUND);
    let points = ringsOf(main).flat();
    if (!points.length) points = ringsOf(floors).flat();
    if (!points.length) return null;
    return { x0: Math.min(...points.map((p) => p.x)), x1: Math.max(...points.map((p) => p.x)), y0: Math.min(...points.map((p) => p.y)), y1: Math.max(...points.map((p) => p.y)) };
  }

  /* The ground's height at a place on the plan. Beyond the house it stays as it is at the nearest edge. */
  function at(grade, around, p) {
    if (!grade || !around) return 0;
    const part = (v, lo, hi) => (hi - lo > 1e-6 ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 0.5);
    const u = part(p.x, around.x0, around.x1), v = part(p.y, around.y0, around.y1);
    const flat = (grade.tl * (1 - u) + grade.tr * u) * (1 - v) + (grade.bl * (1 - u) + grade.br * u) * v;
    if (!grade.points) return flat;
    // each side's own rises and falls, fading across to the side opposite (a Coons patch)
    const z = flat + (1 - v) * bend(grade, 'top', u) + v * bend(grade, 'bottom', u) + (1 - u) * bend(grade, 'left', v) + u * bend(grade, 'right', v);
    return Math.max(lowest(grade), Math.min(highest(grade), z)); // never past what was given
  }

  const lowest = (grade) => (grade ? Math.min(...levelsOf(grade)) : 0);
  const highest = (grade) => (grade ? Math.max(...levelsOf(grade)) : 0);

  const OPENING = /^(door|sliding|window)$/;
  /* Where an opening starts and ends above its own floor. */
  function reach(el, height) {
    if (el.type === 'window') {
      const sill = el.lift >= 0 ? el.lift : 0.9;
      return [sill, Math.min(height, sill + (el.tall > 0 ? el.tall : 1.2))];
    }
    return [0, Math.min(height, el.tall > 0 ? el.tall : 2.05)];
  }

  /* Every door and window in an outside wall, with the ground in front of it. */
  function openings(floors, grade) {
    const levels = Fl.levels(floors), around = box(floors), rings = ringsOf(floors), out = [];
    const inside = (p) => rings.some((r) => G.pointInPolygon(p, r));
    floors.forEach((floor, i) => {
      for (const el of floor.elements.filter((e) => OPENING.test(e.type) && e.a && e.b)) {
        const mid = G.mid(el.a, el.b), u = G.unit(G.sub(el.b, el.a)), n = { x: -u.y, y: u.x };
        const way = [1, -1].find((s) => !inside({ x: mid.x + n.x * s * 0.35, y: mid.y + n.y * s * 0.35 }));
        if (!way) continue; // between two rooms
        const [low, high] = reach(el, floor.height);
        out.push({ el, floor, level: levels[i], low: levels[i] + low, high: levels[i] + high, ground: at(grade, around, mid), way: { x: n.x * way, y: n.y * way }, mid });
      }
    });
    return out;
  }

  /* A window well is a setting of the window it serves, so it moves with it. None is ever added or changed here. */
  const SHAPES = ['rect', 'round', 'angled'];
  const MATERIALS = { steel: '#9aa1a6', concrete: '#b9b6ae', block: '#a89c8c', timber: '#8a6a48', composite: '#5f6468' };
  const COVERS = ['', 'grate', 'dome'];
  const WELL = { shape: 'rect', out: 0.914, side: 0.152, drop: 0.203, material: 'steel', cover: '' }; // 3 ft, 6 in, 8 in
  function wellOf(el) {
    const w = el && el.type === 'window' && el.well;
    if (!w || typeof w !== 'object') return null;
    const size = (v, usual, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : usual);
    return {
      shape: SHAPES.includes(w.shape) ? w.shape : WELL.shape,
      out: size(w.out, WELL.out, 0.3, 3), // how far it reaches from the wall
      side: size(w.side, WELL.side, 0, 2), // how much wider than the window, each side
      drop: size(w.drop, WELL.drop, 0, 1), // its floor below the sill
      material: Object.prototype.hasOwnProperty.call(MATERIALS, w.material) ? w.material : WELL.material,
      cover: COVERS.includes(w.cover) ? w.cover : '',
    };
  }

  /* The well's plan outline: the first edge lies against the house, the rest is its wall. */
  function wellRing(well, mid, way, half, face) {
    const u = { x: way.y, y: -way.x };
    const p = (along, out) => ({ x: mid.x + u.x * along + way.x * (face + out), y: mid.y + u.y * along + way.y * (face + out) });
    const h = half + well.side, d = well.out;
    const ring = [p(-h, 0), p(h, 0)];
    if (well.shape === 'round') for (let i = 1; i < 12; i++) ring.push(p(h * Math.cos((Math.PI * i) / 12), d * Math.sin((Math.PI * i) / 12)));
    else if (well.shape === 'angled') { const c = Math.min(h, d) * 0.6; ring.push(p(h, d - c), p(h - c, d), p(c - h, d), p(-h, d - c)); }
    else ring.push(p(h, d), p(-h, d));
    return ring;
  }

  /* The wells drawn so far, each with its outline, floor and the ground it is dug into. Levels are from the ground
     floor. One whose floor would be above the ground has nothing to dig, and is marked. */
  function wells(floors, grade, usual = 0.14) {
    return openings(floors, grade).flatMap((o) => {
      const stair = stairOf(o.el);
      if (stair) {
        const half = G.dist(o.el.a, o.el.b) / 2, face = usual / 2, depth = o.ground - o.low;
        if (depth <= 0.1) return [];
        return [{ ...o, stair, half, face, floorY: o.low, dug: true, ...stairwell(stair, o.mid, o.way, half, face, depth) }];
      }
      const well = wellOf(o.el);
      if (!well) return [];
      const half = G.dist(o.el.a, o.el.b) / 2, face = usual / 2, floorY = o.low - well.drop;
      return [{ ...o, well, half, face, floorY, ring: wellRing(well, o.mid, o.way, half, face), dug: o.ground - floorY > 0.05 }];
    });
  }

  /* An outside stairwell is likewise a setting of the door it serves: a landing, steps up to the ground and walls
     that hold the soil back. `turn` is which way the steps climb, seen from outside facing the door. */
  const TURNS = ['out', 'left', 'right'];
  const STAIR = { turn: 'out', landing: 1.219, width: 1.067, material: 'concrete' }; // 4 ft, 3 ft 6 in
  const RISE = 0.19, RUN = 0.28;
  function stairOf(el) {
    const s = el && (el.type === 'door' || el.type === 'sliding') && el.stairwell;
    if (!s || typeof s !== 'object') return null;
    const size = (v, usual, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : usual);
    return {
      turn: TURNS.includes(s.turn) ? s.turn : STAIR.turn,
      landing: size(s.landing, STAIR.landing, 0.9, 4),
      width: size(s.width, STAIR.width, 0.8, 3),
      material: Object.prototype.hasOwnProperty.call(MATERIALS, s.material) ? s.material : STAIR.material,
    };
  }

  /* The stairwell dug for a door: its outline (first edge against the house), the edge left open where the steps
     reach the ground, each step's outline and height above the landing, and how far it drops. */
  function stairwell(stair, mid, way, half, face, depth) {
    const u = { x: way.y, y: -way.x }; // to the viewer's left is +u
    const p = (along, out) => ({ x: mid.x + u.x * along + way.x * (face + out), y: mid.y + u.y * along + way.y * (face + out) });
    const count = Math.max(1, Math.ceil(depth / RISE - 1e-6)), rise = depth / count, run = (count - 1) * RUN;
    const landingHalf = half + 0.15, steps = [];
    let ring, open;
    if (stair.turn === 'out') {
      const h = Math.max(landingHalf, stair.width / 2), far = stair.landing + run;
      ring = [p(-h, 0), p(h, 0), p(h, far), p(-h, far)];
      open = 2;
      for (let i = 0; i < count - 1; i++) { const from = stair.landing + i * RUN; steps.push({ top: rise * (i + 1), ring: [p(-h, from), p(h, from), p(h, from + RUN), p(-h, from + RUN)] }); }
    } else {
      const way2 = stair.turn === 'left' ? 1 : -1, far = way2 * (landingHalf + run), near = -way2 * landingHalf, w = stair.width;
      const lo = Math.min(near, far), hi = Math.max(near, far);
      ring = [p(lo, 0), p(hi, 0), p(hi, w), p(lo, w)];
      open = way2 > 0 ? 1 : 3;
      for (let i = 0; i < count - 1; i++) {
        const a = way2 * (landingHalf + i * RUN), b = way2 * (landingHalf + (i + 1) * RUN);
        steps.push({ top: rise * (i + 1), ring: [p(Math.min(a, b), 0), p(Math.max(a, b), 0), p(Math.max(a, b), w), p(Math.min(a, b), w)] });
      }
    }
    // the level part by the door, and strips of it at a given distance out from the house
    const lh = stair.turn === 'out' ? Math.max(landingHalf, stair.width / 2) : landingHalf, deep = stair.turn === 'out' ? stair.landing : stair.width;
    const strip = (from, to) => [p(-lh, from), p(lh, from), p(lh, to), p(-lh, to)];
    return { ring, open, steps, count, rise, landing: strip(0, deep), entry: strip(-0.05, 0.3), exit: strip(0.5, deep) };
  }

  /* Sides where a point lies below both of its neighbours, so water would run to the house there. Only the levels
     given are looked at: nothing is known about the ground further out, or about any drain. */
  function dips(grade) {
    if (!grade || !grade.points) return [];
    return Object.entries(SIDES).filter(([side, [a, b]]) => {
      const line = [grade[a], ...grade.points.filter((p) => p.side === side).sort((p, q) => p.t - q.t).map((p) => p.z), grade[b]];
      return line.some((z, i) => i > 0 && i < line.length - 1 && z < line[i - 1] - 0.05 && z < line[i + 1] - 0.05);
    }).map(([side]) => side);
  }

  /* Places where the ground and the drawing do not agree, in words. `len` writes a length. */
  function check(floors, grade, len = (m) => `${m.toFixed(2)} m`) {
    const flags = [];
    const name = (f) => f.name || 'A floor';
    for (const o of openings(floors, grade)) {
      const window = o.el.type === 'window';
      const well = wellOf(o.el);
      if (window && well) {
        if (o.ground - (o.low - well.drop) <= 0.05) flags.push({ id: o.el.id, floor: o.floor.id, kind: 'well-unneeded', text: `${name(o.floor)}: a window has a well, but the ground there is below its floor, so there is nothing to dig.` });
        else if (well.drop < 0.1) flags.push({ id: o.el.id, floor: o.floor.id, kind: 'well-shallow', text: `${name(o.floor)}: a window well’s floor is less than ${len(0.1)} below the sill, so water and snow can reach the window. This is guidance, not a code check.` });
      } else if (window && o.low < o.ground + 0.15) {
        const under = o.high <= o.ground + 0.01;
        flags.push({ id: o.el.id, floor: o.floor.id, kind: under ? 'buried' : 'low-window',
          text: `${name(o.floor)}: a window is ${under ? 'entirely below the ground' : o.low < o.ground ? `partly below the ground (sill ${len(o.ground - o.low) || '0'} under)` : 'almost at ground level'}. It needs a window well, or lower ground on that side.` });
      } else if (!window && stairOf(o.el)) {
        if (o.ground - o.low <= 0.1) flags.push({ id: o.el.id, floor: o.floor.id, kind: 'well-unneeded', text: `${name(o.floor)}: a door has an outside stairwell, but the ground there is not above it, so there is nothing to dig.` });
        else flags.push({ id: o.el.id, floor: o.floor.id, kind: 'retaining', text: `${name(o.floor)}: the outside stairwell holds back ${len(o.ground - o.low)} of soil. Its walls, footings and drain need designing; drawing it does not show they will stand.` });
      } else if (!window && o.low < o.ground - 0.1) {
        flags.push({ id: o.el.id, floor: o.floor.id, kind: 'low-door',
          text: `${name(o.floor)}: a door opens ${len(o.ground - o.low)} below the ground. It needs a walkout with lower ground, or steps down in a stairwell.` });
      } else if (!window && o.low > o.ground + 0.25 && o.floor.id !== Fl.GROUND) {
        flags.push({ id: o.el.id, floor: o.floor.id, kind: 'high-door',
          text: `${name(o.floor)}: a door is ${len(o.low - o.ground)} above the ground outside. It needs steps, a deck or a balcony.` });
      }
    }
    for (const side of dips(clean(grade))) {
      flags.push({ id: `dip-${side}`, kind: 'drainage', text: `The ground along the ${side} side of the plan dips between higher ground, so water would collect against the house there. This is a first look from your height points, not a drainage design: have the grading checked.` });
    }
    for (const floor of floors) {
      for (const el of floor.elements.filter((e) => /^retain/.test(e.style || '') && e.tall > 1)) {
        flags.push({ id: el.id, floor: floor.id, kind: 'retaining', text: `${name(floor)}: a retaining wall is ${len(el.tall)} high. Walls much over ${len(1)} commonly need an engineered design, and sometimes a permit: ask the municipality. This is guidance, not a code check.` });
      }
    }
    const levels = Fl.levels(floors), i = floors.findIndex((f) => f.id === Fl.GROUND);
    if (i >= 0 && ringsOf([floors[i]]).length && highest(grade) > levels[i] - 0.15) {
      flags.push({ kind: 'soil', text: `The ground reaches ${len(highest(grade))} above the usual level, at or above the ground floor (${len(levels[i]) || '0'}). Soil would rest against the framed wall: raise the floor or lower the ground.` });
    }
    return flags;
  }

  const Grade = { CORNERS, SIDES, MOST, LIMIT, SHAPES, MATERIALS, COVERS, WELL, TURNS, STAIR, stairOf, stairwell, clean, box, at, lowest, highest, openings, wellOf, wellRing, wells, check };
  if (typeof module !== 'undefined' && module.exports) module.exports = Grade;
  else root.Grade = Grade;
})(this);
