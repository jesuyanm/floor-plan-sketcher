/* Pure 2D geometry helpers. World units are metres. */
(function (root) {
  'use strict';

  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const len = (a) => Math.hypot(a.x, a.y);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const unit = (a) => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l }; };
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const rotate = (p, ang, o = { x: 0, y: 0 }) => {
    const c = Math.cos(ang), s = Math.sin(ang), dx = p.x - o.x, dy = p.y - o.y;
    return { x: o.x + dx * c - dy * s, y: o.y + dx * s + dy * c };
  };

  function pathLength(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
    return total;
  }

  /* Evenly spaced points, so drawing speed does not bias the fits. */
  function resample(pts, n = 64) {
    const total = pathLength(pts);
    if (pts.length < 2 || total === 0) return pts.slice();
    const step = total / (n - 1);
    const out = [pts[0]];
    let carried = 0;
    let prev = pts[0];
    for (let i = 1; i < pts.length; i++) {
      let d = dist(prev, pts[i]);
      while (carried + d >= step && out.length < n - 1) {
        const t = (step - carried) / d;
        prev = add(prev, mul(sub(pts[i], prev), t));
        out.push(prev);
        d = dist(prev, pts[i]);
        carried = 0;
      }
      carried += d;
      prev = pts[i];
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function projectOnSegment(p, a, b) {
    const ab = sub(b, a);
    const l2 = dot(ab, ab);
    const t = l2 ? Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2)) : 0;
    const q = add(a, mul(ab, t));
    return { point: q, t, distance: dist(p, q) };
  }

  /* Ramer-Douglas-Peucker simplification. */
  function simplify(pts, eps) {
    if (pts.length < 3) return pts.slice();
    const a = pts[0], b = pts[pts.length - 1];
    let worst = 0, index = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = projectOnSegment(pts[i], a, b).distance;
      if (d > worst) { worst = d; index = i; }
    }
    if (worst <= eps) return [a, b];
    return simplify(pts.slice(0, index + 1), eps).slice(0, -1)
      .concat(simplify(pts.slice(index), eps));
  }

  /* Corner points of a stroke. Drops near-straight and near-duplicate vertices. */
  function corners(pts, closed, size) {
    let v;
    if (closed) {
      let far = 0;
      for (let i = 1; i < pts.length; i++) if (dist(pts[0], pts[i]) > dist(pts[0], pts[far])) far = i;
      v = simplify(pts.slice(0, far + 1), size * 0.06).slice(0, -1)
        .concat(simplify(pts.slice(far), size * 0.06).slice(0, -1));
    } else {
      v = simplify(pts, size * 0.06);
    }
    const minCount = closed ? 3 : 2;
    let changed = true;
    while (changed && v.length > minCount) {
      changed = false;
      const from = closed ? 0 : 1;
      const to = closed ? v.length : v.length - 1;
      for (let i = from; i < to; i++) {
        const p = v[(i - 1 + v.length) % v.length], q = v[i], r = v[(i + 1) % v.length];
        const turn = Math.abs(Math.atan2(cross(sub(q, p), sub(r, q)), dot(sub(q, p), sub(r, q))));
        if (turn < 0.5 || dist(q, r) < size * 0.09) {
          v.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    return v;
  }

  function bbox(pts) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
    }
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY,
      cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  function signedArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) a += cross(pts[i], pts[(i + 1) % pts.length]);
    return a / 2;
  }
  const polygonArea = (pts) => Math.abs(signedArea(pts));

  function centroid(pts) {
    const a = signedArea(pts);
    if (Math.abs(a) < 1e-9) {
      const b = bbox(pts);
      return { x: b.cx, y: b.cy };
    }
    let x = 0, y = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], c = cross(p, q);
      x += (p.x + q.x) * c;
      y += (p.y + q.y) * c;
    }
    return { x: x / (6 * a), y: y / (6 * a) };
  }

  function pointInPolygon(p, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
        inside = !inside;
      }
    }
    return inside;
  }

  /* Smallest enclosing rectangle, searched in 1 degree steps. angle is in (-45, 45]. */
  function minAreaRect(pts) {
    let best = null;
    for (let deg = -44; deg <= 45; deg++) {
      const angle = (deg * Math.PI) / 180;
      const b = bbox(pts.map((p) => rotate(p, -angle)));
      const area = b.w * b.h;
      if (!best || area < best.area) {
        best = { area, angle, w: b.w, h: b.h, c: rotate({ x: b.cx, y: b.cy }, angle) };
      }
    }
    return best;
  }

  const rectCorners = (c, w, h, angle) =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) =>
      rotate({ x: c.x + (sx * w) / 2, y: c.y + (sy * h) / 2 }, angle, c));

  /* How far a piece could be widened either way along its own width before meeting something. `c` is its middle,
     `depth` how deep it is, and each shape a list of plan points (two for a line). Distances are from the middle,
     left ones negative; null where nothing is in the way. Shapes reaching across the middle are not counted, so a
     rug underneath or a wall the back is sunk into does not stop it. */
  function freeSpan(c, angle, depth, shapes) {
    let left = -Infinity, right = Infinity;
    const half = Math.max(0.005, depth / 2 - 0.02);
    for (const shape of shapes) {
      let pts = shape.map((p) => rotate(sub(p, c), -angle));
      for (const side of [1, -1]) { // keep only what lies within the piece's depth
        const kept = [];
        pts.forEach((a, i) => {
          const b = pts[(i + 1) % pts.length], da = half - a.y * side, db = half - b.y * side;
          if (da >= 0) kept.push(a);
          if (da >= 0 !== db >= 0) kept.push({ x: a.x + ((b.x - a.x) * da) / (da - db), y: a.y + ((b.y - a.y) * da) / (da - db) });
        });
        pts = kept;
        if (!pts.length) break;
      }
      if (!pts.length) continue;
      const lo = Math.min(...pts.map((p) => p.x)), hi = Math.max(...pts.map((p) => p.x));
      if (lo > 0.001) right = Math.min(right, lo);
      else if (hi < -0.001) left = Math.max(left, hi);
    }
    return { left: left === -Infinity ? null : left, right: right === Infinity ? null : right };
  }

  /* Gauss-Newton on true point-to-circle distance. The algebraic estimate alone
     shrinks the radius of a shaky short arc. */
  function refineCircle(pts, c, r) {
    for (let it = 0; it < 12; it++) {
      // normal equations for (dx, dy, dr)
      const m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
      for (const p of pts) {
        const d = dist(p, c) || 1e-9;
        const row = [(c.x - p.x) / d, (c.y - p.y) / d, -1, -(d - r)];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) m[i][j] += row[i] * row[j];
      }
      for (let i = 0; i < 3; i++) {
        if (Math.abs(m[i][i]) < 1e-12) return { c, r };
        for (let k = 0; k < 3; k++) {
          if (k === i) continue;
          const f = m[k][i] / m[i][i];
          for (let j = i; j < 4; j++) m[k][j] -= f * m[i][j];
        }
      }
      const step = m.map((row, i) => row[3] / row[i]);
      if (!step.every(Number.isFinite) || Math.hypot(step[0], step[1]) > r) break;
      c = { x: c.x + step[0], y: c.y + step[1] };
      r += step[2];
    }
    return { c, r };
  }

  /* Least-squares circle fit (Kasa, then refined). Returns null for collinear input. */
  function fitCircle(pts) {
    const n = pts.length;
    if (n < 3) return null;
    const m = pts.reduce((s, p) => add(s, p), { x: 0, y: 0 });
    m.x /= n; m.y /= n;
    let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
    for (const p of pts) {
      const u = p.x - m.x, v = p.y - m.y;
      suu += u * u; svv += v * v; suv += u * v;
      suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
    }
    const det = suu * svv - suv * suv;
    if (Math.abs(det) < 1e-9 * (suu + svv) ** 2 || det === 0) return null;
    const a = (suuu + suvv) / 2, b = (svvv + svuu) / 2;
    const uc = (a * svv - b * suv) / det, vc = (b * suu - a * suv) / det;
    const { c, r } = refineCircle(pts, { x: uc + m.x, y: vc + m.y },
      Math.sqrt(uc * uc + vc * vc + (suu + svv) / n));
    const error = Math.sqrt(pts.reduce((s, p) => s + (dist(p, c) - r) ** 2, 0) / n) / r;
    return { c, r, error };
  }

  /* Total angle travelled around centre c, signed. */
  function sweepAround(pts, c) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = sub(pts[i - 1], c), b = sub(pts[i], c);
      total += Math.atan2(cross(a, b), dot(a, b));
    }
    return total;
  }

  /* Pull a segment's direction onto the nearest multiple of 45 degrees. Level and
     upright pull harder than diagonals, because most walls are meant that way. */
  function snapAngle(a, b, toleranceDeg = 14) {
    const d = sub(b, a);
    const ang = Math.atan2(d.y, d.x);
    const step = Math.PI / 4;
    const nearest = Math.round(ang / step);
    const target = nearest * step;
    const reach = nearest % 2 ? Math.min(toleranceDeg, 7) : toleranceDeg;
    if (Math.abs(ang - target) > (reach * Math.PI) / 180) return b;
    const dir = { x: Math.cos(target), y: Math.sin(target) };
    const l = dot(d, dir);
    return { x: a.x + dir.x * l, y: a.y + dir.y * l };
  }

  const roundTo = (v, step) => Math.round(v / step) * step;
  const snapPoint = (p, step) => ({ x: roundTo(p.x, step), y: roundTo(p.y, step) });
  /* Onto the grid line when close to it, otherwise only to the nearest `fine`. */
  const soft = (v, step, fine, reach = step * 0.25) => {
    const line = roundTo(v, step);
    return Math.abs(v - line) <= reach + 1e-9 ? line : roundTo(v, fine);
  };

  const Geo = {
    add, sub, mul, dot, cross, len, dist, unit, mid, rotate, pathLength, resample,
    projectOnSegment, simplify, corners, bbox, signedArea, polygonArea, centroid,
    pointInPolygon, minAreaRect, rectCorners, freeSpan, fitCircle, sweepAround, snapAngle,
    roundTo, snapPoint, soft,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Geo;
  else root.Geo = Geo;
})(this);
