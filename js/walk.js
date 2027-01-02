/* Walking about inside: where a person can stand on one floor, and the way from one place to another through the
   doorways and round the furniture. Plan coordinates in metres, as {x, y}; spots and paths are [x, y] pairs. */
(function (root) {
  'use strict';

  const M = typeof module !== 'undefined' && module.exports ? require('./model.js') : root.Model;

  const CELL = 0.1, BODY = 0.2;
  const THROUGH = ['door', 'sliding', 'opening'];
  // things with no bulk, or over your head, that you walk across or under (and marks on the plan)
  const UNDERFOOT = /rug|runner|mat$|hatch|skylight|ceiling|pendant|chandelier|fan|detector|sprinkler|vent|beam|splash|curtain|blind|floorfill|\bdeck\b|porch|balcony|gardensteps|paving|pavers|gravel|lawn|driveway|parking|concreteslab|^asphalt$|^mulch$|^soil$|^turf$|^levelpoint$|^terrace$|drain$|\bramp\b|north|arrow|turning|section$|elevmark|outlet|gfci|switch|dimmer|jack$/i;

  const bulky = (e) => e.c && e.w > 0 && e.h > 0 && !(e.lift > 0.2 && !(e.style === 'ironing' && e.open !== 0)) // a let-down board is in the way
    && !['room', 'image', 'label', 'text'].includes(e.type) && !UNDERFOOT.test(`${e.type} ${e.style || ''}`);

  /* The rectangles a piece stands on. L and U shapes are only their arms, so you can walk into the crook. */
  function parts(e) {
    const hw = e.w / 2, hd = e.h / 2, w = e.w, h = e.h, style = e.style || '';
    let rects = [[-hw, -hd, hw, hd]];
    const back = (d) => [-hw, -hd, hw, -hd + d], left = (d) => [-hw, -hd, -hw + d, hd], right = (d) => [hw - d, -hd, hw, hd];
    if (e.type === 'counter' && style === 'l') { const d = Math.min(0.6, w * 0.5, h * 0.5); rects = [back(d), right(d)]; }
    else if (style === 'ldesk') { const d = Math.min(0.65, w * 0.45, h * 0.45); rects = [back(d), right(d)]; }
    else if (style === 'ucounter') { const d = Math.min(0.6, w * 0.3, h * 0.45); rects = [back(d), left(d), right(d)]; }
    else if (style === 'usofa') { const d = Math.min(0.85, w * 0.28, h * 0.5); rects = [back(d), left(d), right(d)]; }
    else if ((e.type === 'sofa' && style === 'l') || style === 'lowsectional' || style === 'leathersectional') {
      rects = [back(Math.min(0.95, h * 0.6, w * 0.45)), right(Math.min(1, w * 0.36))];
    } else if (style === 'cornermud') { const d = Math.min(0.41, w * 0.45, h * 0.45); rects = [back(d), left(d)]; }
    else if (style === 'lbanquette') { const d = Math.min(0.6, Math.min(w, h) * 0.4); rects = [back(d), left(d)]; }
    const cos = Math.cos(e.angle || 0), sin = Math.sin(e.angle || 0), flip = e.flip ? -1 : 1;
    return rects.map(([x0, y0, x1, y1]) => {
      const u = ((x0 + x1) / 2) * flip, v = (y0 + y1) / 2;
      return { x: e.c.x + u * cos - v * sin, y: e.c.y + u * sin + v * cos, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, cos, sin };
    });
  }

  /* Stairs under a walker. `treads` are {ring, y}: a step's outline on the plan and its height off this floor.
     Gives the height to stand at, on the spot (x, y), for someone now standing at `foot`, or null where they
     cannot get to from there: a step too high to take, or the edge of an open stairwell. */
  const STEP = 0.45, HEADROOM = 1.9;
  const onRing = (ring, x, y) => ring.reduce((odd, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return (a.y > y) !== (b.y > y) && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !odd : odd;
  }, false);
  // the yard of a raised house is everywhere outside its rooms, at `yard.y`, or at `yard.at(x, y)` where it slopes
  const inYard = (yard, x, y) => !!yard && !yard.outside.some((r) => onRing(r, x, y));
  function footing(treads, yard, x, y, foot) {
    const here = treads.filter((t) => onRing(t.ring, x, y)).map((t) => t.y);
    if (!here.length && inYard(yard, x, y)) here.push(yard.at ? yard.at(x, y) : yard.y); // a step is stood on, not walked under
    // the floor itself, unless it is cut away for stairs going down, or a flight is too low to walk under
    if (!here.some((h) => h < -0.05 || (h > 0.05 && h < HEADROOM))) here.push(0);
    const best = here.sort((a, b) => Math.abs(a - foot) - Math.abs(b - foot))[0];
    return best !== undefined && Math.abs(best - foot) <= STEP ? best : null;
  }

  function make(elements, usual = 0.15) {
    const walls = M.wallSegments(elements).map((s) => ({ a: s.a, b: s.b, half: (s.t || usual) / 2 }));
    const doors = elements.filter((e) => THROUGH.includes(e.type) && e.a && e.b);
    const things = elements.filter(bulky);
    const rooms = elements.filter((e) => e.type === 'room' && !e.zone);

    const along = (p, a, b) => {
      const dx = b.x - a.x, dy = b.y - a.y, long = dx * dx + dy * dy || 1;
      const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / long;
      const u = Math.max(0, Math.min(1, t));
      return { t, long: Math.sqrt(long), d: Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u) };
    };
    /* In a doorway: between its jambs, and no further from it than the wall is thick. */
    const inDoor = (p, reach, body) => doors.some((o) => {
      const s = along(p, o.a, o.b), jamb = Math.min(body * 0.6, s.long / 2 - 0.08) / s.long;
      return s.d <= reach && s.t >= jamb && s.t <= 1 - jamb;
    });
    const wall = (x, y, body = BODY) => {
      const p = { x, y };
      return walls.some((w) => along(p, w.a, w.b).d < w.half + body && !inDoor(p, w.half + body + 0.1, body));
    };
    /* How far off the nearest wall face, doorways apart. */
    const gap = (x, y, body) => {
      const p = { x, y };
      return walls.reduce((least, w) => {
        const d = along(p, w.a, w.b).d - w.half;
        return d < least && !(d < body && inDoor(p, w.half + body + 0.1, body)) ? d : least;
      }, Infinity);
    };
    /* Closer than `body` only if that is no closer than you already are, so nobody gets stuck in a wall. */
    const may = (x, y, nx, ny, body) => !wall(nx, ny, body) || gap(nx, ny, body) >= gap(x, y, body) - 1e-9;
    /* Where a step ends up: taken a little at a time so a long one cannot jump a wall, sliding along what it meets. */
    const move = (x, y, tx, ty, body = BODY, foot = 0) => {
      const treads = out.treads;
      // up or down the stairs the furniture is on another level; standing somewhere odd, any way out will do
      const yard = out.yard, levels = treads.length || yard;
      const rises = (nx, ny) => (!levels ? 0 : footing(treads, yard, nx, ny, foot) ?? (footing(treads, yard, x, y, foot) === null ? foot : null));
      const n = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / 0.04)), dx = (tx - x) / n, dy = (ty - y) / n;
      const can = (nx, ny) => may(x, y, nx, ny, body) && !(Math.abs(foot) < 0.5 && bumps(x, y, nx, ny, body)) && rises(nx, ny) !== null;
      for (let i = 0; i < n; i++) {
        if (can(x + dx, y + dy)) { x += dx; y += dy; } else if (dx && can(x + dx, y)) x += dx;
        else if (dy && can(x, y + dy)) y += dy;
        else break;
        if (levels) foot = rises(x, y) ?? foot;
      }
      return [x, y, foot];
    };
    /* How far you get along a straight line before a wall. */
    const reach = (x, y, tx, ty, body = BODY) => {
      const long = Math.hypot(tx - x, ty - y), n = Math.ceil(long / 0.05);
      let px = x, py = y;
      for (let i = 1; i <= n; i++) {
        const nx = x + ((tx - x) * i) / n, ny = y + ((ty - y) * i) / n;
        if (!may(px, py, nx, ny, body)) return (long * (i - 1)) / n;
        px = nx; py = ny;
      }
      return long;
    };
    const solid = things.flatMap(parts);
    const stairs = (e) => e.type === 'stairs' || e.style === 'lstairs' || e.style === 'winder';
    // stairs are climbed, not bumped into; the walk-through still goes round them
    const feet = things.filter((e) => !stairs(e)).flatMap(parts);
    /* How far inside a piece a spot is, counting your own width; 0 or less is clear of it. */
    const depth = (r, x, y, body) => {
      const dx = x - r.x, dy = y - r.y;
      return Math.min(r.hw + body - Math.abs(dx * r.cos + dy * r.sin), r.hh + body - Math.abs(dy * r.cos - dx * r.sin));
    };
    const thing = (x, y, body = BODY * 0.8) => solid.some((r) => depth(r, x, y, body) > 0);
    /* A step may not take you into a piece of furniture; someone already inside one can walk out. */
    const bumps = (x, y, nx, ny, body) => feet.some((r) => depth(r, nx, ny, body) > 0 && !(depth(r, x, y, body) > 0));

    const points = [...walls.flatMap((w) => [w.a, w.b]), ...things.map((e) => e.c)];
    if (!points.length) points.push({ x: -3, y: -3 }, { x: 3, y: 3 });
    const x0 = Math.min(...points.map((p) => p.x)) - 0.6, y0 = Math.min(...points.map((p) => p.y)) - 0.6;
    const x1 = Math.max(...points.map((p) => p.x)) + 0.6, y1 = Math.max(...points.map((p) => p.y)) + 0.6;
    const size = Math.max(CELL, Math.sqrt(((x1 - x0) * (y1 - y0)) / 60000)); // a big house gets a coarser grid
    const cols = Math.ceil((x1 - x0) / size), rows = Math.ceil((y1 - y0) / size);
    const where = (i) => [x0 + ((i % cols) + 0.5) * size, y0 + (Math.floor(i / cols) + 0.5) * size];
    const cellOf = (x, y) => Math.max(0, Math.min(rows - 1, Math.floor((y - y0) / size))) * cols + Math.max(0, Math.min(cols - 1, Math.floor((x - x0) / size)));
    let walled = null, filled = null;
    const grids = () => {
      if (walled) return;
      walled = new Uint8Array(cols * rows); filled = new Uint8Array(cols * rows);
      for (let i = 0; i < walled.length; i++) {
        const [x, y] = where(i);
        walled[i] = wall(x, y) ? 1 : 0;
        filled[i] = walled[i] || thing(x, y) ? 1 : 0;
      }
    };
    const nearestFree = (grid, x, y) => {
      let best = -1, far = Infinity;
      for (let i = 0; i < grid.length; i++) {
        if (grid[i]) continue;
        const [px, py] = where(i), d = (px - x) ** 2 + (py - y) ** 2;
        if (d < far) { far = d; best = i; }
      }
      return best;
    };

    const sight = (grid, a, b) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (size / 2));
      for (let i = 1; i < n; i++) if (grid[cellOf(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)]) return false;
      return true;
    };

    function search(grid, from, to) {
      const start = nearestFree(grid, from[0], from[1]), goal = nearestFree(grid, to[0], to[1]);
      if (start < 0 || goal < 0) return null;
      const cost = new Float64Array(grid.length).fill(Infinity), back = new Int32Array(grid.length).fill(-1);
      const heap = [];
      const push = (i, f) => {
        let n = heap.length; heap.push([f, i]);
        while (n && heap[(n - 1) >> 1][0] > heap[n][0]) { const up = (n - 1) >> 1; [heap[up], heap[n]] = [heap[n], heap[up]]; n = up; }
      };
      const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
          heap[0] = last;
          for (let n = 0; ;) {
            let low = n;
            for (const c of [2 * n + 1, 2 * n + 2]) if (c < heap.length && heap[c][0] < heap[low][0]) low = c;
            if (low === n) break;
            [heap[low], heap[n]] = [heap[n], heap[low]]; n = low;
          }
        }
        return top[1];
      };
      const gx = goal % cols, gy = Math.floor(goal / cols);
      cost[start] = 0; push(start, 0);
      while (heap.length) {
        const i = pop();
        if (i === goal) break;
        const cx = i % cols, cy = Math.floor(i / cols);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const x = cx + dx, y = cy + dy;
            if ((!dx && !dy) || x < 0 || y < 0 || x >= cols || y >= rows) continue;
            const j = y * cols + x;
            if (grid[j] || (dx && dy && (grid[cy * cols + x] || grid[y * cols + cx]))) continue;
            const c = cost[i] + (dx && dy ? Math.SQRT2 : 1);
            if (c < cost[j]) { cost[j] = c; back[j] = i; push(j, c + Math.hypot(x - gx, y - gy)); }
          }
        }
      }
      if (goal !== start && back[goal] < 0) return null;
      const cells = [];
      for (let i = goal; i >= 0; i = i === start ? -1 : back[i]) cells.push(where(i));
      cells.reverse();
      // pull the line tight: keep only the corners that have to be walked round
      const out = [];
      for (let i = 0; i < cells.length - 1;) {
        let j = cells.length - 1;
        while (j > i + 1 && !sight(grid, cells[i], cells[j])) j--;
        out.push(cells[j]); i = j;
      }
      return out.length ? out : [cells[0]];
    }

    /* The way from one spot to another, as the corners to walk to. Round the furniture if there is a way; failing
       that, keeping to the doorways; null when the two are not joined at all. */
    function path(from, to) {
      grids();
      return search(filled, from, to) || search(walled, from, to);
    }

    /* Places worth stopping: clear floor near the middle of each room, or a few round the only one. */
    function stops() {
      grids();
      const free = (x, y) => { const i = nearestFree(filled, x, y); return i < 0 ? [x, y] : where(i); };
      const middle = (ring) => [ring.reduce((t, p) => t + p.x, 0) / ring.length, ring.reduce((t, p) => t + p.y, 0) / ring.length];
      let out = rooms.map((r) => M.ring(r)).filter((r) => r.length).map((r) => free(...middle(r)));
      if (out.length < 2) {
        const ring = rooms.length ? M.ring(rooms[0]) : [{ x: x0 + 0.6, y: y0 + 0.6 }, { x: x1 - 0.6, y: y0 + 0.6 }, { x: x1 - 0.6, y: y1 - 0.6 }, { x: x0 + 0.6, y: y1 - 0.6 }];
        const [mx, my] = middle(ring);
        out = [out[0] || free(mx, my), ...ring.map((p) => free((p.x * 2 + mx) / 3, (p.y * 2 + my) / 3))];
      }
      // nearest first, so the tour does not cross the house and back
      const route = [out.shift()];
      while (out.length) {
        const [fx, fy] = route[route.length - 1];
        let best = 0;
        out.forEach((p, i) => { if (Math.hypot(p[0] - fx, p[1] - fy) < Math.hypot(out[best][0] - fx, out[best][1] - fy)) best = i; });
        route.push(out.splice(best, 1)[0]);
      }
      return route;
    }

    /* The height stood at by someone put down on this spot from nowhere: out in the yard of a raised house, the
       yard or the step there; anywhere else, the floor. */
    const ground = (x, y) => {
      if (!inYard(out.yard, x, y)) return 0;
      const steps = out.treads.filter((t) => t.yard && onRing(t.ring, x, y)).map((t) => t.y);
      return steps.length ? Math.max(...steps) : out.yard.at ? out.yard.at(x, y) : out.yard.y;
    };
    const out = { wall, thing, path, stops, move, reach, ground, treads: [], yard: null };
    return out;
  }

  const Walk = { make, footing, onRing };
  if (typeof module !== 'undefined' && module.exports) module.exports = Walk;
  else root.Walk = Walk;
})(this);
