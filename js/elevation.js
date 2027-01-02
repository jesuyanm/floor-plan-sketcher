/* Elevations and sections, drawn from the floors themselves: nothing here is kept in the plan. Heights come from the
   floor levels, ceiling heights and floor thicknesses; openings from where they are on the walls; the roof, where
   one has been chosen, from roof.js. These are conceptual planning drawings, not construction documents. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const L = need('./library.js', 'Library');
  const Fl = need('./floors.js', 'Floors');
  const Lot = need('./lot.js', 'Lot');
  const Fit = need('./fit.js', 'Fit');
  const Codecheck = need('./codecheck.js', 'Codecheck');
  const Roof = need('./roof.js', 'Roof');
  const Grade = need('./grade.js', 'Grade');
  const Terrain = need('./terrain.js', 'Terrain');
  const Porch = need('./porch.js', 'Porch');

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n = (v) => +v.toFixed(3);
  const NO_ROOF = 'No roof is drawn: none has been chosen for this plan. Heights stop at the highest ceiling.';
  const ROOFED = 'The roof is a planning shape. Framing, thickness, gutters and venting are not drawn.';
  const CONCEPT = 'Conceptual planning drawing. Not a construction or permit drawing; have it drawn and checked by a professional.';

  const roomsOf = (floor) => floor.elements.filter((e) => e.type === 'room' && !e.zone && e.pts);
  const OPENING = /^(door|sliding|window|opening)$/;
  const openingsOf = (floor) => floor.elements.filter((e) => OPENING.test(e.type) && e.a && e.b);

  /* Where an opening starts and ends above its floor. */
  function reach(el, height) {
    if (el.type === 'window') { const w = Codecheck.windowSize(el, height); return [w.sill, w.sill + w.high]; }
    return [0, Math.min(height, el.tall > 0 ? el.tall : el.style === 'garage' ? 2.15 : 2.05)];
  }

  /* One drawing: things put in metres with height upward, then framed. */
  function sheet() {
    const parts = [], box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    const grow = (x, y) => { box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y); };
    const line = 'vector-effect="non-scaling-stroke"';
    return {
      box,
      rect(u0, z0, u1, z1, fill, stroke = '#111', width = 1, more = '') {
        const [a, b] = [Math.min(u0, u1), Math.max(u0, u1)], [c, d] = [Math.min(z0, z1), Math.max(z0, z1)];
        grow(a, -d); grow(b, -c);
        parts.push(`<rect x="${n(a)}" y="${n(-d)}" width="${n(b - a)}" height="${n(d - c)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${line} ${more}/>`);
      },
      shape(points, fill, stroke = 'none', width = 0) {
        for (const [u, z] of points) grow(u, -z);
        parts.push(`<path d="M${points.map(([u, z]) => `${n(u)} ${n(-z)}`).join('L')}Z" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${line}/>`);
      },
      line(u0, z0, u1, z1, stroke = '#111', width = 1, more = '') {
        grow(u0, -z0); grow(u1, -z1);
        parts.push(`<path d="M${n(u0)} ${n(-z0)}L${n(u1)} ${n(-z1)}" stroke="${stroke}" stroke-width="${width}" fill="none" ${line} ${more}/>`);
      },
      text(u, z, words, size, anchor = 'middle', more = '') {
        const wide = String(words).length * size * 0.55, left = anchor === 'middle' ? u - wide / 2 : anchor === 'end' ? u - wide : u;
        grow(left, -z - size); grow(left + wide, -z);
        parts.push(`<text x="${n(u)}" y="${n(-z)}" font-size="${n(size)}" text-anchor="${anchor}" ${more}>${esc(words)}</text>`);
      },
      svg() {
        const pad = Math.max(box.x1 - box.x0, box.y1 - box.y0, 1) * 0.03;
        const view = [box.x0 - pad, box.y0 - pad, box.x1 - box.x0 + pad * 2, box.y1 - box.y0 + pad * 2].map(n);
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.join(' ')}" preserveAspectRatio="xMidYMid meet" font-family="system-ui, sans-serif">${parts.join('')}</svg>`;
      },
    };
  }

  const sizeFor = (box) => Math.max(box.x1 - box.x0, box.y1 - box.y0, 3) / 40;

  /* Floor and ceiling levels down the right-hand side, and the whole height. */
  function levelsBeside(out, floors, at, right, size, len) {
    const x = right + size * 2;
    const said = (z) => `${z < -0.0005 ? '−' : ''}${len(Math.abs(z)) || '0'}`;
    floors.forEach((floor, i) => {
      for (const [z, name] of [[at[i], `${floor.name}: floor`], [at[i] + floor.height, `${floor.name}: ceiling`]]) {
        out.line(right + size * 0.5, z, x + size * 4, z, '#555', 0.75, 'stroke-dasharray="4 3"');
        out.text(x, z + size * 0.2, `${name} ${said(z)}`, size * 0.8, 'start');
      }
      out.line(x - size, at[i], x - size, at[i] + floor.height, '#555', 0.75);
      out.text(x - size * 1.3, at[i] + floor.height / 2, len(floor.height), size * 0.8, 'middle', `transform="rotate(-90 ${n(x - size * 1.3)} ${n(-(at[i] + floor.height / 2))})"`);
    });
  }

  /* The ground line: across the whole of an elevation, only outside the walls of a section. `height(u)` is the
     ground's level along the drawing. */
  function ground(out, left, right, size, height, cut = false, fine = 12) {
    const line = (a, b) => {
      for (let i = 0; i < fine; i++) {
        const u = a + ((b - a) * i) / fine, v = a + ((b - a) * (i + 1)) / fine;
        out.line(u, height(u), v, height(v), '#111', 2.5);
      }
    };
    if (cut) { line(left - size * 2, left); line(right, right + size * 0.5); }
    else line(left - size * 2, right + size * 0.5);
    out.text(left - size * 2, height(left - size * 2) + size * 0.3, 'Grade', size * 0.8, 'start');
  }

  /* The earth under the ground line, down to `floor`. */
  function earth(out, left, right, height, floor, fill, opacity, fine = 24) {
    const top = [];
    for (let i = 0; i <= fine; i++) { const u = left + ((right - left) * i) / fine; top.push([u, height(u)]); }
    if (top.every(([, z]) => z <= floor + 0.001)) return;
    out.shape([...top, [right, floor], [left, floor]], fill, 'none', 0);
  }

  /* A porch or balcony seen from the side: posts, boards, steps and the guard. */
  function porched(out, plan, u) {
    const span = (points) => { const across = points.map(u); return [Math.min(...across), Math.max(...across)]; };
    for (const post of plan.posts) out.rect(u(post.c) - post.size / 2, post.foot, u(post.c) + post.size / 2, post.top, '#c9a87c');
    if (plan.ring) out.rect(...((at) => [at[0], plan.under, at[1], plan.top])(span(plan.ring)), '#c9a87c');
    for (const step of plan.steps) { // the lower steps are the nearer ones from in front
      const [a, b] = span(step.ring);
      out.rect(a, Math.min(step.foot, step.top - 0.04), b, step.top, plan.ring ? '#c9a87c' : '#d5d1c8', '#111', 0.75);
    }
    for (const rail of plan.rails) {
      const a = u(rail.a), b = u(rail.b), top = plan.top + plan.guard, wide = Math.abs(b - a), count = Math.floor(wide / 0.125);
      out.line(a, top, b, top, '#111', 1.5);
      out.line(a, plan.top + 0.09, b, plan.top + 0.09, '#111', 0.75);
      // seen end on, a guard is one post; otherwise its pickets
      for (let k = 0; k <= count; k++) { const x = a + ((b - a) * k) / (count || 1); out.line(x, plan.top, x, top, '#333', 0.75); }
    }
  }

  /* The house seen from one side. `towards` points from the house to the viewer. */
  function side(floors, towards, { len, usual = 0.14, roof = null, grade = null, below = true }) {
    const at = Fl.levels(floors), right = { x: towards.y, y: -towards.x };
    const u = (p) => G.dot(p, right), depth = (p) => G.dot(p, towards);
    const walls = [];
    floors.forEach((floor, i) => {
      const rings = roomsOf(floor).map((r) => M.ring(r)).filter((r) => r.length > 2);
      for (const outline of Lot.joined(rings)) {
        const outer = Lot.outward(outline, usual / 2);
        outer.forEach((a, k) => {
          const b = outer[(k + 1) % outer.length], mid = G.mid(a, b), dir = G.unit(G.sub(b, a));
          let normal = { x: -dir.y, y: dir.x };
          if (G.pointInPolygon({ x: mid.x + normal.x * 0.05, y: mid.y + normal.y * 0.05 }, outer)) normal = { x: -normal.x, y: -normal.y };
          if (G.dot(normal, towards) < 0.15) return;
          const openings = openingsOf(floor).filter((o) => {
            const hit = G.projectOnSegment(G.mid(o.a, o.b), a, b);
            return hit.distance < usual + 0.1 && Math.abs(G.dot(G.unit(G.sub(o.b, o.a)), dir)) > 0.9;
          });
          walls.push({ i, a, b, depth: depth(mid), openings, floor });
        });
      }
    });
    if (!walls.length) return null;
    const out = sheet();
    const topping = Roof.build(floors, roof, usual);
    const all = walls.flatMap((w) => [u(w.a), u(w.b)]), left = Math.min(...all), far = Math.max(...all);
    const size = sizeFor({ x0: left, x1: far, y0: 0, y1: Math.max(topping.top, ...floors.map((f, i) => at[i] + f.height)) - Math.min(0, ...at) });
    // the farthest first, so that nearer walls cover what is behind them
    // roof faces that look this way, or are seen edge on, go in among the walls by how near their nearest point is
    const roofs = topping.faces.filter((f) => G.dot(f.facing, towards) > -0.001).map((f) => ({ face: f, depth: Math.max(...f.pts.map(depth)) }));
    const around = Grade.box(floors);
    const T = Terrain.make(floors, grade, usual);
    const height = (p) => (T ? T.at(p) : Grade.at(grade, around, p));
    // the ground along the side of the house that is looked at
    const front = around ? Math.max(...[[around.x0, around.y0], [around.x1, around.y0], [around.x1, around.y1], [around.x0, around.y1]].map(([x, y]) => depth({ x, y }))) : 0;
    const level = (x) => height({ x: right.x * x + towards.x * front, y: right.y * x + towards.y * front });
    // porches and balconies, built as they are in 3D; one behind the house is drawn first and so hidden by it
    const ground0 = Math.max(0, floors.findIndex((f) => f.id === Fl.GROUND));
    const porches = floors.flatMap((floor, i) => (i < ground0 ? [] : floor.elements.filter((e) => Porch.is(e) && (i === ground0 || e.style !== 'gardensteps')).map((el) => {
      const rooms = roomsOf(floor).map((r) => M.ring(r)), deck = at[i] - 0.02, upstairs = i > ground0;
      const plan = Porch.plan(el, { top: upstairs ? deck : Math.max(deck, height(el.c) + 0.025), ground: height, wall: (p) => rooms.some((r) => G.pointInPolygon(p, r)), posts: !upstairs });
      return { porch: plan, depth: depth(el.c) };
    })));
    for (const w of [...walls, ...roofs, ...porches].sort((p, q) => p.depth - q.depth)) {
      if (w.porch) {
        porched(out, w.porch, u);
        continue;
      }
      if (w.face) {
        out.shape(w.face.pts.map((p) => [u(p), p.z]), w.face.kind === 'gable' ? '#f4f1ea' : (Roof.COLOURS[(roof || {}).colour] || Roof.COLOURS.weathered)[1]);
        for (const [a, b] of w.face.edges) out.line(u(a), a.z, u(b), b.z, '#111', 1);
        continue;
      }
      const slab = Fl.slabOf(w.floor), z = at[w.i];
      out.rect(u(w.a), z - slab, u(w.b), z + w.floor.height, '#f4f1ea');
      // with no basement drawn, the foundation stands between the ground and the lowest floor
      if (w.i === 0) {
        const [a, b] = [u(w.a), u(w.b)].sort((p, q) => p - q), foot = [a, (a + b) / 2, b].map((x) => [x, Math.min(level(x), z - slab)]);
        if (foot.some(([, y]) => y < z - slab - 0.02)) out.shape([[a, z - slab], [b, z - slab], ...foot.reverse()], '#dcd8d0', '#111', 1);
      }
      for (const o of w.openings) {
        const [low, high] = reach(o, w.floor.height), glazed = o.type === 'window' || o.type === 'sliding';
        out.rect(u(o.a), z + low, u(o.b), z + high, glazed ? '#cfe0ea' : '#d8c3a5', '#111', 1.25);
        if (glazed) out.line((u(o.a) + u(o.b)) / 2, z + low, (u(o.a) + u(o.b)) / 2, z + high, '#111', 0.75);
      }
    }
    // what is below the ground is shown through it, faintly, or hidden by it
    const low = Math.min(...floors.map((f, i) => at[i] - Fl.slabOf(f)));
    const deep = Math.min(low, T ? T.lowest : Grade.lowest(grade));
    // the labels and the ground clear whatever stands out to the sides
    const beside = porches.flatMap((p) => [...(p.porch.ring || []), ...p.porch.steps.flatMap((step) => step.ring)].map(u));
    const wide = [Math.min(left, ...beside), Math.max(far, ...beside)];
    earth(out, wide[0] - size * 2, wide[1] + size * 0.5, level, deep - size, below ? 'rgba(141,133,119,0.28)' : '#cfc8bb', undefined, T || grade?.points ? 96 : 24);
    // window wells on the side looked at: below the ground in broken lines, their rim drawn above it
    for (const w of Grade.wells(floors, grade, usual)) {
      if (!w.dug || G.dot(w.way, towards) < 0.5) continue;
      const across = w.ring.map(u), a = Math.min(...across), b = Math.max(...across), colour = Grade.MATERIALS[w.well.material];
      out.rect(a, w.floorY, b, w.ground, below ? 'none' : colour, below ? '#111' : 'none', below ? 1 : 0, below ? 'stroke-dasharray="4 3"' : '');
      out.rect(a, w.ground, b, w.ground + 0.1, colour, '#111', 1);
    }
    ground(out, wide[0], wide[1], size, level, false, T || grade?.points ? 48 : 12); // finer where the ground has points to turn at
    levelsBeside(out, floors, at, wide[1], size, len);
    const dim = Math.min(low, deep, 0) - size * 2.5;
    out.line(left, dim, far, dim, '#111', 1);
    for (const x of [left, far]) out.line(x, dim - size * 0.4, x, dim + size * 0.4, '#111', 1);
    out.text((left + far) / 2, dim + size * 0.3, len(far - left), size);
    return { svg: out.svg(), width: far - left };
  }

  /* Where the line axis·p = s runs inside a ring, as pairs along `along`. */
  function spans(ring, axis, along, s) {
    const hits = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], da = G.dot(a, axis) - s, db = G.dot(b, axis) - s;
      if ((da > 0) === (db > 0)) return;
      const t = da / (da - db);
      hits.push(G.dot({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, along));
    });
    hits.sort((a, b) => a - b);
    const out = [];
    for (let i = 0; i + 1 < hits.length; i += 2) out.push([hits[i], hits[i + 1]]);
    return out;
  }

  const stairLike = (e) => e.c && e.w > 0 && (e.type === 'stairs' || e.style === 'lstairs' || e.style === 'winder');
  const corners = (e) => Lot.rect({ x: e.c.x, y: e.c.y, w: e.w, d: e.h, turn: ((e.angle || 0) * 180) / Math.PI });

  /* The house cut through by the upright plane axis·p = s, looking along `axis`. */
  function section(floors, axis, s, { len, usual = 0.14, roof = null, grade = null }) {
    const at = Fl.levels(floors), along = { x: -axis.y, y: axis.x };
    const cuts = floors.map((floor) => roomsOf(floor).flatMap((room) => spans(M.ring(room), axis, along, s).map(([a, b]) => ({ room, a, b }))));
    if (!cuts.some((c) => c.length)) return null;
    const every = cuts.flat(), left = Math.min(...every.map((c) => c.a)) - usual / 2, far = Math.max(...every.map((c) => c.b)) + usual / 2;
    const size = sizeFor({ x0: left, x1: far, y0: 0, y1: Math.max(...floors.map((f, i) => at[i] + f.height)) - Math.min(0, ...at) });
    const out = sheet();
    const lowest = Math.min(...floors.map((f, i) => at[i] - Fl.slabOf(f)));
    const around = Grade.box(floors);
    const T = Terrain.make(floors, grade, usual);
    const height = (p) => (T ? T.at(p) : Grade.at(grade, around, p));
    const level = (x) => height({ x: axis.x * s + along.x * x, y: axis.y * s + along.y * x });
    const deep = Math.min(lowest, T ? T.lowest : Grade.lowest(grade)) - size;
    // earth on each side of the house; what is cut through is drawn over it
    earth(out, left - size * 2, left, level, deep, 'rgba(141,133,119,0.28)');
    earth(out, far, far + size * 0.5, level, deep, 'rgba(141,133,119,0.28)');
    if (lowest < 0) earth(out, left, far, level, deep, 'rgba(141,133,119,0.18)');
    floors.forEach((floor, i) => {
      const z = at[i], slab = Fl.slabOf(floor), here = cuts[i];
      for (const c of here) out.rect(c.a, z, c.b, z + floor.height, '#fff', 'none', 0);
      // the floor structure under each room, and a ceiling over the top storey's
      for (const c of here) out.rect(c.a - usual / 2, z - slab, c.b + usual / 2, z, '#bdb6a8', '#111', 1);
      if (i === floors.length - 1) for (const c of here) out.rect(c.a - usual / 2, z + floor.height, c.b + usual / 2, z + floor.height + 0.03, '#bdb6a8', '#111', 1);
      // walls where the cut meets a room's edge, once for two rooms that share one
      const done = [];
      for (const c of here) {
        for (const x of [c.a, c.b]) {
          if (done.some((d) => Math.abs(d - x) < usual)) continue;
          done.push(x);
          const open = openingsOf(floor).find((o) => {
            const d0 = G.dot(o.a, axis) - s, d1 = G.dot(o.b, axis) - s;
            if ((d0 > 0) === (d1 > 0)) return false;
            const t = d0 / (d0 - d1);
            return Math.abs(G.dot({ x: o.a.x + (o.b.x - o.a.x) * t, y: o.a.y + (o.b.y - o.a.y) * t }, along) - x) < usual;
          });
          const [low, high] = open ? reach(open, floor.height) : [floor.height, floor.height];
          if (low > 0) out.rect(x - usual / 2, z, x + usual / 2, z + Math.min(low, floor.height), '#333');
          if (high < floor.height) out.rect(x - usual / 2, z + high, x + usual / 2, z + floor.height, '#333');
          if (open && (open.type === 'window' || open.type === 'sliding')) out.line(x, z + low, x, z + high, '#2f5d8a', 1.5);
        }
      }
      for (const stair of floor.elements.filter(stairLike)) {
        for (const [a, b] of spans(corners(stair), axis, along, s)) {
          const top = i + 1 < floors.length ? at[i + 1] - z : floor.height;
          out.line(a, z, b, z + top, '#111', 1, 'stroke-dasharray="6 3"');
          out.text((a + b) / 2, z + top * 0.2, 'Stair', size * 0.8);
        }
      }
      for (const c of here) {
        if (c.b - c.a < size * 4) continue;
        const name = c.room.label || c.room.name || '';
        if (name) out.text((c.a + c.b) / 2, z + floor.height * 0.62, name, size * 0.9);
        out.text((c.a + c.b) / 2, z + floor.height * 0.62 - size * 1.2, `ceiling ${len(floor.height)}`, size * 0.75);
      }
    });
    // where the cut passes through the roof
    for (const face of Roof.build(floors, roof, usual).faces) {
      const hits = [];
      face.pts.forEach((a, i) => {
        const b = face.pts[(i + 1) % face.pts.length], da = G.dot(a, axis) - s, db = G.dot(b, axis) - s;
        if ((da > 0) === (db > 0)) return;
        const t = da / (da - db);
        hits.push([G.dot({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, along), a.z + (b.z - a.z) * t]);
      });
      if (hits.length === 2) out.line(hits[0][0], hits[0][1], hits[1][0], hits[1][1], '#111', face.kind === 'gable' ? 1 : 3);
    }
    ground(out, left, far, size, level, true, T || grade?.points ? 48 : 12);
    levelsBeside(out, floors, at, far, size, len);
    return { svg: out.svg() };
  }

  /* One wall of a room seen from inside it: openings, and what stands or hangs against it. */
  function wall(floor, room, a, b, { len, usual = 0.14, name = (e) => e.item || e.type }) {
    const ring = M.ring(room), mid = G.mid(a, b), dir = G.unit(G.sub(b, a));
    let inward = { x: -dir.y, y: dir.x };
    if (!G.pointInPolygon({ x: mid.x + inward.x * 0.05, y: mid.y + inward.y * 0.05 }, ring)) inward = { x: -inward.x, y: -inward.y };
    // as seen by someone in the room facing the wall
    const right = { x: -inward.y, y: inward.x };
    const u = (p) => G.dot(p, right), x0 = Math.min(u(a), u(b)), x1 = Math.max(u(a), u(b)), from = x0 + usual / 2, to = x1 - usual / 2;
    const height = floor.height, out = sheet(), size = sizeFor({ x0, x1, y0: 0, y1: height });
    out.rect(from, 0, to, height, '#faf8f3', '#111', 1.5);
    for (const o of openingsOf(floor)) {
      const hit = G.projectOnSegment(G.mid(o.a, o.b), a, b);
      if (hit.distance > usual + 0.1 || Math.abs(G.dot(G.unit(G.sub(o.b, o.a)), dir)) < 0.9) continue;
      const [low, high] = reach(o, height);
      out.rect(u(o.a), low, u(o.b), high, o.type === 'window' ? '#cfe0ea' : '#d8c3a5', '#111', 1.25);
    }
    const near = floor.elements.filter((e) => e.c && e.w > 0 && e.h > 0 && e.type !== 'room' && G.pointInPolygon(e.c, ring)).map((e) => {
      // how far its box reaches toward the wall and along it, at whatever angle it sits
      const c = Math.cos(e.angle || 0), s = Math.sin(e.angle || 0);
      const extent = (d) => (Math.abs(c * d.x + s * d.y) * e.w + Math.abs(-s * d.x + c * d.y) * e.h) / 2;
      const off = G.dot(G.sub(e.c, a), inward) - usual / 2 - extent(inward), along = G.dot(G.sub(e.c, a), dir);
      return { e, off, half: extent(dir), x: u(e.c), along };
    }).filter((m) => m.off < 0.15 && m.along > 0 && m.along < G.dist(a, b)).sort((p, q) => q.off - p.off);
    const listed = [];
    for (const m of near) {
      const env = Fit.envelope(m.e, height);
      if (!env) continue;
      const device = /^(outlet|outlet2|gfci|switch|switch3|dimmer|outlet240|datajack|tvjack)$/.test(m.e.style || '');
      if (device) {
        const z = m.e.lift > 0 ? m.e.lift : /switch|dimmer/.test(m.e.style) ? 1.2 : 0.3;
        out.rect(m.x - 0.045, z - 0.06, m.x + 0.045, z + 0.06, '#fff', '#111', 1.25);
        out.text(m.x, z + 0.09, /switch|dimmer/.test(m.e.style) ? 'S' : 'O', size * 0.7);
        continue;
      }
      const low = Math.max(0, env.low), high = Math.min(height, env.high);
      if (high - low < 0.01) continue;
      listed.push(name(m.e));
      out.rect(Math.max(from, m.x - m.half), low, Math.min(to, m.x + m.half), high, '#e7e0d2', '#111', 1);
      out.text(m.x, (low + high) / 2, String(listed.length), size * 0.9);
    }
    out.line(from, -size * 1.6, to, -size * 1.6, '#111', 1);
    for (const x of [from, to]) out.line(x, -size * 2, x, -size * 1.2, '#111', 1);
    out.text((from + to) / 2, -size * 1.3, len(to - from), size);
    out.line(to + size, 0, to + size, height, '#111', 1);
    out.text(to + size * 2.2, height / 2, len(height), size, 'middle', `transform="rotate(-90 ${n(to + size * 2.2)} ${n(-height / 2)})"`);
    const facing = Math.abs(inward.x) > Math.abs(inward.y) ? (inward.x > 0 ? 'left' : 'right') : inward.y > 0 ? 'top' : 'bottom';
    return { svg: out.svg(), facing, listed };
  }

  const page = (title, drawn, notes) => ({ title, svg: drawn.svg, legend: [], tables: [], notes: [...notes, CONCEPT] });
  const WAYS = [['Front elevation', 0], ['Right side elevation', -90], ['Rear elevation', 180], ['Left side elevation', 90]];

  /* The pages asked for. `front` is the way the house faces on the plan. */
  function build(floors, { sets = ['elevations'], front = { x: 0, y: 1 }, len = (m) => `${m.toFixed(2)} m`, usual = 0.14, name, roof = null, grade = null, below = true } = {}) {
    const ground0 = Grade.clean(grade);
    const out = [], opts = { len, usual, roof, grade: ground0, below }, about = Roof.clean(roof) ? ROOFED : NO_ROOF;
    if (sets.includes('elevations')) {
      for (const [title, turn] of WAYS) {
        const way = Lot.turned(front, turn), got = side(floors, { x: Math.round(way.x * 1e6) / 1e6, y: Math.round(way.y * 1e6) / 1e6 }, opts);
        if (got) out.push(page(title, got, [about, ground0 ? 'Grade is drawn from the corner levels given for the plan. Finishes, trim and materials are not shown.' : 'Grade is drawn level. Finishes, trim and materials are not shown.', ...(ground0 ? Grade.check(floors, ground0, len).map((f) => f.text) : [])]));
      }
    }
    if (sets.includes('sections')) {
      const rooms = floors.flatMap((f) => roomsOf(f).flatMap((r) => M.ring(r)));
      const stairs = floors.flatMap((f) => f.elements.filter(stairLike));
      // where Section markers are placed, the house is cut there, looking the way each arrow points; otherwise one cut
      // each way, through the stair where there is one, else a little off the middle so it misses the walls there
      const cuts = floors.flatMap((f) => f.elements.filter((e) => e.c && e.style === 'section')).slice(0, 6).map((m, i) => {
        const turn = m.angle || 0, axis = { x: Math.round(Math.sin(turn) * 1e6) / 1e6, y: -Math.round(Math.cos(turn) * 1e6) / 1e6 };
        return { title: `Section ${'ABCDEF'[i]}, at its marker`, axis, s: G.dot(m.c, axis) };
      });
      if (!cuts.length && rooms.length) {
        for (const [title, axis] of [['Section A, side to side', front], ['Section B, front to back', { x: front.y, y: -front.x }]]) {
          const d = rooms.map((p) => G.dot(p, axis));
          cuts.push({ title, axis, s: stairs.length ? G.dot(stairs[0].c, axis) : Math.min(...d) + (Math.max(...d) - Math.min(...d)) * 0.47 });
        }
      }
      for (const { title, axis, s } of cuts) {
        const got = section(floors, axis, s, opts);
        if (got) out.push(page(title, got, [about, 'Floor and ceiling thicknesses are those set on each floor. Foundations, framing and insulation are not drawn.']));
      }
    }
    if (sets.includes('interiors')) {
      for (const floor of floors) {
        for (const room of roomsOf(floor)) {
          const ring = M.ring(room), title = room.label || room.name || 'Room';
          let count = 0;
          ring.forEach((a, i) => {
            const b = ring[(i + 1) % ring.length];
            if (G.dist(a, b) < 0.9) return;
            const got = wall(floor, room, a, b, { ...opts, name });
            count += 1;
            const p = page(`${floor.name}: ${title}, wall ${count} (${got.facing} on the plan)`, got, ['Sizes of furniture and fittings are those on the plan.']);
            if (got.listed.length) p.tables = [{ heads: ['No.', 'Against this wall'], rows: got.listed.map((what, k) => [String(k + 1), what]) }];
            out.push(p);
          });
        }
      }
    }
    return out;
  }

  const Elevation = { build, side, section, wall, reach, spans, CONCEPT };
  if (typeof module !== 'undefined' && module.exports) module.exports = Elevation;
  else root.Elevation = Elevation;
})(this);
