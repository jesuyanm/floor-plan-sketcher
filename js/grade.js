/* The ground around the house, as one set of levels that elevations, sections, the site plan, the checks and the
   3D view all read. A level is given at each corner of the house (top left, top right, bottom right and bottom
   left of the plan) and runs straight between them, so each side can slope on its own. Levels are measured from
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

  /* Levels read from any file, or null when the ground is level at 0. */
  function clean(data) {
    if (!data || typeof data !== 'object') return null;
    const out = Object.fromEntries(CORNERS.map((k) => [k, Number.isFinite(data[k]) ? Math.round(Math.max(-LIMIT, Math.min(LIMIT, data[k])) * 1000) / 1000 : 0]));
    return CORNERS.some((k) => out[k] !== 0) ? out : null;
  }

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
    return (grade.tl * (1 - u) + grade.tr * u) * (1 - v) + (grade.bl * (1 - u) + grade.br * u) * v;
  }

  const lowest = (grade) => (grade ? Math.min(...CORNERS.map((k) => grade[k])) : 0);
  const highest = (grade) => (grade ? Math.max(...CORNERS.map((k) => grade[k])) : 0);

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

  /* Places where the ground and the drawing do not agree, in words. `len` writes a length. */
  function check(floors, grade, len = (m) => `${m.toFixed(2)} m`) {
    const flags = [];
    const name = (f) => f.name || 'A floor';
    for (const o of openings(floors, grade)) {
      const window = o.el.type === 'window';
      if (window && o.low < o.ground + 0.15) {
        const under = o.high <= o.ground + 0.01;
        flags.push({ id: o.el.id, floor: o.floor.id, kind: under ? 'buried' : 'low-window',
          text: `${name(o.floor)}: a window is ${under ? 'entirely below the ground' : o.low < o.ground ? `partly below the ground (sill ${len(o.ground - o.low) || '0'} under)` : 'almost at ground level'}. It needs a window well, or lower ground on that side.` });
      } else if (!window && o.low < o.ground - 0.1) {
        flags.push({ id: o.el.id, floor: o.floor.id, kind: 'low-door',
          text: `${name(o.floor)}: a door opens ${len(o.ground - o.low)} below the ground. It needs a walkout with lower ground, or steps down in a stairwell.` });
      } else if (!window && o.low > o.ground + 0.25 && o.floor.id !== Fl.GROUND) {
        flags.push({ id: o.el.id, floor: o.floor.id, kind: 'high-door',
          text: `${name(o.floor)}: a door is ${len(o.low - o.ground)} above the ground outside. It needs steps, a deck or a balcony.` });
      }
    }
    const levels = Fl.levels(floors), i = floors.findIndex((f) => f.id === Fl.GROUND);
    if (i >= 0 && ringsOf([floors[i]]).length && highest(grade) > levels[i] - 0.15) {
      flags.push({ kind: 'soil', text: `The ground reaches ${len(highest(grade))} above the usual level, at or above the ground floor (${len(levels[i]) || '0'}). Soil would rest against the framed wall: raise the floor or lower the ground.` });
    }
    return flags;
  }

  const Grade = { CORNERS, LIMIT, clean, box, at, lowest, highest, openings, check };
  if (typeof module !== 'undefined' && module.exports) module.exports = Grade;
  else root.Grade = Grade;
})(this);
