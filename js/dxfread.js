/* Reads a text DXF drawing into lines and words. Points come out with y
   downwards, as on screen; DXF counts y upwards. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const MOST = 60000; // points, so that a huge or hostile file cannot stall the app

  /* [code, value] pairs. */
  function pairs(text) {
    const lines = text.split(/\r\n|\r|\n/), out = [];
    for (let i = 0; i + 1 < lines.length; i += 2) out.push([parseInt(lines[i], 10), lines[i + 1].trim()]);
    return out;
  }

  /* Entities as {type, first(code), all(code), pairs}. */
  function entities(list) {
    const out = [];
    for (const [code, value] of list) {
      if (code === 0) out.push({ type: value, pairs: [] });
      else if (out.length) out[out.length - 1].pairs.push([code, value]);
    }
    for (const e of out) {
      e.text = (code, otherwise = '') => { const p = e.pairs.find((q) => q[0] === code); return p ? p[1] : otherwise; };
      e.num = (code, otherwise = 0) => { const n = parseFloat(e.text(code)); return Number.isFinite(n) ? n : otherwise; };
      e.nums = (code) => e.pairs.filter((q) => q[0] === code).map((q) => parseFloat(q[1]));
    }
    return out;
  }

  /* Vertices with their coordinates in the order they come. */
  function points(e) {
    const out = [];
    for (const [code, value] of e.pairs) {
      if (code === 10) out.push({ x: parseFloat(value), y: 0, bulge: 0 });
      else if (code === 20 && out.length) out[out.length - 1].y = parseFloat(value);
      else if (code === 42 && out.length) out[out.length - 1].bulge = parseFloat(value);
    }
    return out;
  }

  function arc(cx, cy, r, from, turn) {
    const steps = Math.max(2, Math.ceil(Math.abs(turn) / (TAU / 48)));
    return Array.from({ length: steps + 1 }, (_, i) => {
      const a = from + (turn * i) / steps;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  }

  /* A polyline whose segments may bow: bulge is tan(quarter of the angle turned). */
  function bowed(vertices, closed) {
    if (!vertices.length) return [];
    const out = [[vertices[0].x, vertices[0].y]];
    const n = closed ? vertices.length : vertices.length - 1;
    for (let i = 0; i < n; i++) {
      const a = vertices[i], b = vertices[(i + 1) % vertices.length];
      const dx = b.x - a.x, dy = b.y - a.y, chord = Math.hypot(dx, dy);
      if (!a.bulge || chord < 1e-9) { out.push([b.x, b.y]); continue; }
      const turn = 4 * Math.atan(a.bulge);
      const away = chord / (2 * Math.tan(turn / 2)); // from the chord's middle to the centre, to its left
      const cx = (a.x + b.x) / 2 - (dy / chord) * away, cy = (a.y + b.y) / 2 + (dx / chord) * away;
      out.push(...arc(cx, cy, Math.hypot(a.x - cx, a.y - cy), Math.atan2(a.y - cy, a.x - cx), turn).slice(1, -1), [b.x, b.y]);
    }
    return out;
  }

  function spline(e) {
    const fit = e.nums(11), fitY = e.nums(21);
    const control = points(e);
    if (control.length < 2) return fit.map((x, i) => [x, fitY[i]]);
    const degree = Math.max(1, Math.min(5, e.num(71, 3))), knots = e.nums(40);
    if (knots.length < control.length + degree + 1) return control.map((p) => [p.x, p.y]);
    const from = knots[degree], to = knots[control.length];
    const steps = Math.min(400, control.length * 8);
    return Array.from({ length: steps + 1 }, (_, s) => {
      const t = s === steps ? to - (to - from) * 1e-9 : from + ((to - from) * s) / steps;
      let span = degree;
      while (span < control.length - 1 && t >= knots[span + 1]) span++;
      const d = [];
      for (let j = 0; j <= degree; j++) d.push([control[j + span - degree].x, control[j + span - degree].y]);
      for (let r = 1; r <= degree; r++) {
        for (let j = degree; j >= r; j--) {
          const low = knots[j + span - degree], high = knots[j + 1 + span - r];
          const k = high > low ? (t - low) / (high - low) : 0;
          d[j] = [d[j - 1][0] * (1 - k) + d[j][0] * k, d[j - 1][1] * (1 - k) + d[j][1] * k];
        }
      }
      return d[degree];
    });
  }

  const words = (s) => s
    .replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\P/g, ' ')
    .replace(/\\[A-Za-z][^;\\{}]*;/g, '')
    .replace(/\\[LlOoKk]/g, '')
    .replace(/[{}]/g, '')
    .replace(/%%d/gi, '°').replace(/%%p/gi, '±').replace(/%%c/gi, 'Ø').replace(/%%[uo]/gi, '')
    .trim();

  /* [a, b, c, d, e, f] taking (x, y) to (ax + cy + e, bx + dy + f). */
  const through = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const times = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];

  function parse(source) {
    if (/^AutoCAD Binary DXF/.test(source)) throw new Error('This is a binary DXF. Save it as a text (ASCII) DXF.');
    const all = entities(pairs(source));
    if (!all.some((e) => e.type === 'SECTION')) throw new Error('That is not a DXF drawing.');

    // sort into header, blocks and model space
    const blocks = new Map(), model = [];
    let section = '', block = null, insunits = 0;
    for (const e of all) {
      if (e.type === 'SECTION') {
        section = e.text(2);
        if (section === 'HEADER') {
          const at = e.pairs.findIndex((p) => p[0] === 9 && p[1] === '$INSUNITS');
          if (at >= 0 && e.pairs[at + 1]) insunits = parseInt(e.pairs[at + 1][1], 10) || 0;
        }
      } else if (e.type === 'ENDSEC') section = '';
      else if (section === 'BLOCKS') {
        if (e.type === 'BLOCK') { block = { base: [e.num(10), e.num(20)], list: [] }; blocks.set(e.text(2), block); }
        else if (e.type === 'ENDBLK') block = null;
        else if (block) block.list.push(e);
      } else if (section === 'ENTITIES') model.push(e);
    }

    const paths = [], texts = [];
    let used = 0, cut = false, skipped = 0;
    const add = (layer, m, pts, closed) => {
      if (cut || pts.length < 2) return;
      if (used + pts.length > MOST) { cut = true; return; }
      const out = pts.map((p) => through(m, p)).filter((p) => p.every(Number.isFinite));
      if (closed && out.length > 2) out.push(out[0].slice());
      if (out.length < 2) return;
      used += out.length;
      paths.push({ layer, pts: out });
    };

    function walk(list, m, parent, depth) {
      for (let i = 0; i < list.length && !cut; i++) {
        const e = list[i];
        if (e.num(67) === 1) continue; // paper space
        const own = e.text(8, '0'), layer = own === '0' && parent ? parent : own;
        // entities drawn facing away are mirrored left to right
        const facing = e.num(230, 1) < 0 && !['LINE', 'SPLINE', 'ELLIPSE', 'MTEXT'].includes(e.type) ? times(m, [-1, 0, 0, 1, 0, 0]) : m;
        if (e.type === 'LINE') add(layer, m, [[e.num(10), e.num(20)], [e.num(11), e.num(21)]]);
        else if (e.type === 'LWPOLYLINE') add(layer, facing, bowed(points(e), e.num(70) & 1));
        else if (e.type === 'POLYLINE') {
          const vertices = [];
          while (list[i + 1] && list[i + 1].type === 'VERTEX') {
            const v = list[++i];
            vertices.push({ x: v.num(10), y: v.num(20), bulge: v.num(42) });
          }
          if (!(e.num(70) & (16 | 64))) add(layer, facing, bowed(vertices, e.num(70) & 1));
        } else if (e.type === 'CIRCLE') add(layer, facing, arc(e.num(10), e.num(20), e.num(40), 0, TAU));
        else if (e.type === 'ARC') {
          const from = (e.num(50) * Math.PI) / 180;
          let turn = (((e.num(51) - e.num(50)) % 360) + 360) % 360;
          if (!turn) turn = 360;
          add(layer, facing, arc(e.num(10), e.num(20), e.num(40), from, (turn * Math.PI) / 180));
        } else if (e.type === 'ELLIPSE') {
          const cx = e.num(10), cy = e.num(20), ax = e.num(11), ay = e.num(21), ratio = e.num(40, 1) * (e.num(230, 1) < 0 ? -1 : 1);
          const from = e.num(41, 0);
          let turn = e.num(42, TAU) - from;
          if (turn <= 1e-9) turn += TAU;
          add(layer, m, arc(0, 0, 1, from, turn).map(([c, s]) => [cx + ax * c - ay * ratio * s, cy + ay * c + ax * ratio * s]));
        } else if (e.type === 'SPLINE') add(layer, m, spline(e), e.num(70) & 1);
        else if (e.type === 'SOLID' || e.type === '3DFACE' || e.type === 'TRACE') {
          const corner = (k) => [e.num(10 + k), e.num(20 + k)];
          add(layer, facing, e.type === '3DFACE' ? [0, 1, 2, 3].map(corner) : [0, 1, 3, 2].map(corner), true);
        } else if (e.type === 'TEXT' || e.type === 'MTEXT') {
          const raw = e.type === 'MTEXT' ? e.pairs.filter((p) => p[0] === 3 || p[0] === 1).map((p) => p[1]).join('') : e.text(1);
          const value = words(raw);
          if (value && texts.length < 2000) texts.push({ layer, at: through(facing, [e.num(10), e.num(20)]), text: value.slice(0, 60) });
        } else if (e.type === 'INSERT' || e.type === 'DIMENSION') {
          const found = blocks.get(e.text(2));
          if (!found || depth > 6) { skipped++; continue; }
          if (e.type === 'DIMENSION') { walk(found.list, m, layer, depth + 1); continue; } // drawn in place already
          const sx = e.num(41, 1), sy = e.num(42, 1), a = (e.num(50) * Math.PI) / 180;
          const cos = Math.cos(a), sin = Math.sin(a);
          const columns = Math.min(50, Math.max(1, e.num(70, 1))), rows = Math.min(50, Math.max(1, e.num(71, 1)));
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < columns; c++) {
              const place = times([cos, sin, -sin, cos, e.num(10), e.num(20)],
                [sx, 0, 0, sy, c * e.num(44) - found.base[0] * sx, r * e.num(45) - found.base[1] * sy]);
              walk(found.list, times(facing, place), layer, depth + 1);
            }
          }
        } else if (!['VERTEX', 'SEQEND', 'ATTRIB', 'ATTDEF', 'POINT', 'VIEWPORT'].includes(e.type)) skipped++;
      }
    }
    walk(model, [1, 0, 0, -1, 0, 0], '', 0); // the first matrix turns y downwards
    return { paths: join(paths), texts, insunits, cut, skipped };
  }

  /* Separate lines that meet end to end on a layer become one line, so there is
     far less to keep and an erased stroke takes a whole outline's run. */
  function join(paths) {
    const size = paths.reduce((most, p) => p.pts.reduce((m, q) => Math.max(m, Math.abs(q[0]), Math.abs(q[1])), most), 1);
    const grain = size * 1e-7;
    const key = (p) => `${Math.round(p[0] / grain)},${Math.round(p[1] / grain)}`;
    const ends = new Map();
    paths.forEach((path, i) => {
      for (const p of [path.pts[0], path.pts[path.pts.length - 1]]) {
        const k = `${path.layer}|${key(p)}`;
        if (!ends.has(k)) ends.set(k, []);
        ends.get(k).push(i);
      }
    });
    const taken = new Set(), out = [];
    paths.forEach((path, i) => {
      if (taken.has(i)) return;
      taken.add(i);
      let pts = path.pts.slice();
      for (let pass = 0; pass < 2; pass++) {
        for (;;) {
          const last = pts[pts.length - 1], k = key(last);
          const next = (ends.get(`${path.layer}|${k}`) || []).find((j) => !taken.has(j));
          if (next === undefined || pts.length > 500) break;
          taken.add(next);
          const more = paths[next].pts;
          pts = pts.concat(key(more[0]) === k ? more.slice(1) : more.slice(0, -1).reverse());
        }
        pts.reverse();
      }
      out.push({ layer: path.layer, pts });
    });
    return out;
  }

  const UNITS = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 7: 1000, 10: 0.9144, 14: 0.1 };

  /* Metres per drawing unit: what the file says, else a guess from how big it is. */
  function unitOf(drawing, feetAndInches) {
    if (UNITS[drawing.insunits]) return { metres: UNITS[drawing.insunits], guessed: false };
    const all = drawing.paths.flatMap((p) => p.pts);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of all) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const span = Math.max(maxX - minX, maxY - minY) || 0;
    const metres = span > 3000 ? 0.001 : span > 200 ? (feetAndInches ? 0.0254 : 0.01) : span > 40 && feetAndInches ? 0.3048 : 1;
    return { metres, guessed: true };
  }

  const DxfRead = { parse, unitOf };

  if (typeof module !== 'undefined' && module.exports) module.exports = DxfRead;
  else root.DxfRead = DxfRead;
})(this);
