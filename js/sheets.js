/* The drawing set: one sheet for each discipline on each floor, with its legend and schedule. It draws what is on
   the plan, so suggestions appear once accepted. These are planning drawings, not construction documents. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const W = need('./walls.js', 'Walls');
  const M = need('./model.js', 'Model');
  const Design = need('./design.js', 'Design');
  const Lighting = need('./lighting.js', 'Lighting');
  const Controls = need('./controls.js', 'Controls');
  const Services = need('./services.js', 'Services');

  const TYPES = { door: 'Door', sliding: 'Sliding door', window: 'Window' };
  /* The doors and windows of a floor, numbered from the top left: [{ mark, el, type, width }]. */
  function openings(floor) {
    const got = floor.elements.filter((e) => e.a && e.b && TYPES[e.type]).map((el) => ({ el, mid: G.mid(el.a, el.b) }))
      .sort((a, b) => a.mid.y - b.mid.y || a.mid.x - b.mid.x);
    let doors = 0, windows = 0;
    return got.map(({ el, mid }) => ({ el, mid, type: TYPES[el.type], width: el.type === 'window' ? G.dist(el.a, el.b) : M.doorSize(el), mark: el.type === 'window' ? `W${(windows += 1)}` : `D${(doors += 1)}` }));
  }

  const SETS = { architectural: 'Architectural', electrical: 'Electrical and alarms', lighting: 'Lighting and switching', plumbing: 'Plumbing and mechanical', lowvoltage: 'Network and low voltage' };
  const SYSTEMS = { electrical: ['outlets', 'alarms'], lighting: ['lighting', 'controls'], lowvoltage: ['network'] };
  const style = (e) => e.style || '';
  // code → [what it means, which pieces]; the first that fits names a piece
  const MARKS = {
    electrical: [['240', '240 V outlet', (e) => style(e) === 'outlet240'], ['G', 'GFCI outlet', (e) => style(e) === 'gfci'], ['O2', 'Double outlet', (e) => style(e) === 'outlet2'], ['O', 'Outlet', (e) => /^(outlet|flooroutlet)$/.test(style(e))],
      ['SC', 'Smoke and CO alarm', (e) => style(e) === 'codetector' && !!(e.unit && e.unit.combo)], ['CO', 'CO alarm', (e) => style(e) === 'codetector'], ['SA', 'Smoke alarm', (e) => style(e) === 'smoke'], ['EP', 'Electrical panel', (e) => style(e) === 'panel']],
    lighting: [['UC', 'Under-cabinet strip', (e) => Lighting.spec(e) && Lighting.spec(e).kind === 'under'], ['R', 'Recessed light', (e) => Lighting.spec(e) && Lighting.spec(e).kind === 'recessed'],
      ['P', 'Pendant or chandelier', (e) => Lighting.spec(e) && /pendant|island|chandelier/.test(Lighting.spec(e).kind)], ['W', 'Wall light', (e) => Lighting.spec(e) && /sconce|vanity/.test(Lighting.spec(e).kind)],
      ['L', 'Ceiling light', (e) => Lighting.spec(e) && !/lamp/.test(Lighting.spec(e).kind)], ['S3', 'Three-way switch', (e) => style(e) === 'switch3'], ['D', 'Dimmer', (e) => style(e) === 'dimmer'], ['S', 'Switch', (e) => style(e) === 'switch']],
    plumbing: [['WH', 'Water heater', (e) => style(e) === 'heater'], ['TWH', 'Tankless water heater', (e) => style(e) === 'tankless'], ['AH', 'Air handler', (e) => style(e) === 'furnace' && e.item === 'Air handler'], ['F', 'Furnace', (e) => style(e) === 'furnace'],
      ['HRV', 'HRV or ERV', (e) => style(e) === 'hrv'], ['MS', 'Main water shutoff', (e) => style(e) === 'shutoff'], ['FD', 'Floor drain', (e) => style(e) === 'drain'], ['EP', 'Electrical panel', (e) => style(e) === 'panel'], ['WS', 'Water softener', (e) => style(e) === 'softener'], ['SP', 'Sump pit', (e) => style(e) === 'sump'],
      ['EF', 'Exhaust fan', (e) => style(e) === 'exhaust'], ['V', 'Supply or return vent', (e) => /^(vent|returnvent)$/.test(style(e))], ['T', 'Thermostat', (e) => style(e) === 'thermostat'], ['HD', 'Range hood', (e) => /hood/.test(style(e))],
      ['WC', 'Toilet', (e) => e.type === 'toilet' || /toilet/i.test(e.item || '')], ['B', 'Bath or shower', (e) => e.type === 'bath' || e.type === 'shower' || /^(walkin|alcovetub|roundshower)$/.test(style(e))],
      ['SK', 'Sink', (e) => e.type === 'sink' || /sink|vanity|^basin|pedestal/.test(style(e)) || !!(e.unit && e.unit.sink)], ['WM', 'Washer', (e) => /^(washer|washertop|washstack|washtower|washpair|washpedestal|washcentre)$/.test(style(e))],
      ['DR', 'Dryer', (e) => /^(dryer|dryertop)$/.test(style(e))]],
    lowvoltage: [['DJ', 'Data jack', (e) => style(e) === 'datajack'], ['TV', 'TV jack', (e) => style(e) === 'tvjack'], ['AP', 'Wi-Fi access point', (e) => style(e) === 'accesspoint'], ['NC', 'Network cabinet', (e) => style(e) === 'netcabinet'],
      ['RT', 'Router', (e) => style(e) === 'router'], ['DB', 'Doorbell', (e) => style(e) === 'doorbell'], ['CAM', 'Camera', (e) => style(e) === 'camera']],
    architectural: [],
  };
  const markOf = (set, e) => (e.c ? MARKS[set].find(([, , test]) => test(e)) : null);
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const n = (v) => Math.round(v * 1000) / 1000;

  /* A room's width and depth between its wall faces, squared to its own walls. */
  function inside(room, usual, len) {
    const got = W.roomSizes(room.el.pts || room.ring, usual || W.DEFAULT).inside;
    return `${len(got.w)} × ${len(got.h)}`;
  }

  /* A dimension line along x or y through `marks`, standing at `at` on the other axis, with each length written on it;
     a length too short to hold its own words is left unwritten, and the ticks still show it. */
  function chain(along, marks, at, len, size) {
    const point = (s, off = 0) => (along === 'x' ? `${n(s)} ${n(at + off)}` : `${n(at + off)} ${n(s)}`);
    let path = `M${point(marks[0])}L${point(marks[marks.length - 1])}`, words = '';
    for (const s of marks) path += `M${point(s, -0.08)}L${point(s, 0.08)}`;
    for (let i = 1; i < marks.length; i++) {
      const long = marks[i] - marks[i - 1], text = len(long);
      if (long < text.length * size * 0.5) continue;
      const middle = (marks[i] + marks[i - 1]) / 2;
      words += along === 'x' ? `<text x="${n(middle)}" y="${n(at - 0.04)}" font-size="${size}" text-anchor="middle">${esc(text)}</text>`
        : `<text transform="translate(${n(at - 0.04)} ${n(middle)}) rotate(-90)" font-size="${size}" text-anchor="middle">${esc(text)}</text>`;
    }
    return `<path d="${path}" stroke="#000" stroke-width="0.012" fill="none"/>${words}`;
  }

  /* → { svg, legend: [[code, label, count]] } or null when there is nothing of this kind on the floor. */
  function sheet(floors, index, set, { usual, len = (v) => `${v.toFixed(2)} m` } = {}) {
    const floor = floors[index], s = Design.survey(floors, index, usual);
    const pts = floor.elements.flatMap((e) => (e.type === 'room' ? M.ring(e) : e.c ? [e.c] : e.a ? [e.a, e.b] : []));
    if (!s.rooms.length || !pts.length) return null;
    const marked = floor.elements.map((e) => [e, markOf(set, e)]).filter(([, m]) => m);
    if (set !== 'architectural' && !marked.length) return null;
    const x0 = Math.min(...pts.map((p) => p.x)) - 1.05, y0 = Math.min(...pts.map((p) => p.y)) - 1.05; // room for the dimensions
    const w = Math.max(...pts.map((p) => p.x)) + 0.85 - x0, h = Math.max(...pts.map((p) => p.y)) + 1.3 - y0;
    const at = (e) => `transform="translate(${n(e.c.x)} ${n(e.c.y)}) rotate(${n(((e.angle || 0) * 180) / Math.PI)})"`;
    let g = '';
    // every floor first, then every outline, so a large room never paints over the walls of a small one inside its box
    const outline = (r) => r.ring.map((p) => `${n(p.x)},${n(p.y)}`).join(' ');
    for (const r of s.rooms) g += `<polygon points="${outline(r)}" fill="#fff"/>`;
    for (const r of s.rooms) g += `<polygon points="${outline(r)}" fill="none" stroke="#111" stroke-width="${n(s.usual)}" stroke-linejoin="miter"/>`;
    for (const e of floor.elements.filter((x) => x.type === 'wall' && x.a && x.b)) g += `<line x1="${n(e.a.x)}" y1="${n(e.a.y)}" x2="${n(e.b.x)}" y2="${n(e.b.y)}" stroke="#111" stroke-width="${n(e.thick || s.usual)}" stroke-linecap="square"/>`;
    for (const e of floor.elements) {
      if (e.a && (e.type === 'door' || e.type === 'sliding' || e.type === 'opening' || e.type === 'window')) {
        const line = `x1="${n(e.a.x)}" y1="${n(e.a.y)}" x2="${n(e.b.x)}" y2="${n(e.b.y)}"`;
        g += `<line ${line} stroke="#fff" stroke-width="${n(s.usual + 0.02)}"/>`;
        if (e.type === 'window') g += `<line ${line} stroke="#111" stroke-width="0.05"/><line ${line} stroke="#fff" stroke-width="0.018"/>`;
        else if (e.type !== 'opening') g += `<line ${line} stroke="#555" stroke-width="0.025"/>`;
      } else if (e.c && e.w > 0 && !Object.values(Design.OF).some((is) => is(e)) && !/^(floorfill|splash)/.test(style(e))) {
        const strong = set === 'architectural' || (set === 'plumbing' && markOf(set, e));
        g += `<rect x="${n(-e.w / 2)}" y="${n(-e.h / 2)}" width="${n(e.w)}" height="${n(e.h)}" ${at(e)} fill="none" stroke="${strong ? '#333' : '#8a8a8a'}" stroke-width="${strong ? 0.018 : 0.012}"/>`;
      }
    }
    /* Which switch works which light: a letter on both, as drawings do. Lines across an open floor cannot be followed. */
    const tags = new Map(); // piece id → letters
    if (set === 'lighting') {
      const { by } = Controls.coverage(s.elements, s.rooms), groups = new Map();
      const tag = (id, t) => tags.set(id, (tags.get(id) || new Set()).add(t));
      for (const l of s.elements.filter((e) => by.has(e.id) && by.get(e.id).length)) {
        const ids = by.get(l.id).map((w) => w.id).sort(), key = ids.join(' ');
        if (!groups.has(key)) groups.set(key, groups.size < 26 ? String.fromCharCode(97 + groups.size) : `a${groups.size - 25}`);
        for (const id of [l.id, ...ids]) tag(id, groups.get(key));
      }
    }
    const placed = []; // pieces side by side (two switches by a door) get symbols side by side, not on top of each other
    for (const [e, [code]] of marked) {
      const clear = (p) => placed.every((q) => G.dist(p, q) >= 0.25);
      const spot = [[0, 0], [0.27, 0], [-0.27, 0], [0, 0.27], [0, -0.27], [0.27, 0.27], [-0.27, -0.27], [0.54, 0], [-0.54, 0]]
        .map(([dx, dy]) => ({ x: e.c.x + dx, y: e.c.y + dy })).find(clear) || e.c;
      placed.push(spot);
      if (code === 'UC') g += `<rect x="${n(-e.w / 2)}" y="-0.035" width="${n(e.w)}" height="0.07" ${at(e)} fill="#000"/>`;
      const long = code.length > 2 ? 0.075 : 0.1;
      g += `<circle cx="${n(spot.x)}" cy="${n(spot.y)}" r="0.12" fill="#fff" stroke="#000" stroke-width="0.022"/><text x="${n(spot.x)}" y="${n(spot.y + long * 0.36)}" font-size="${long}" font-weight="700" text-anchor="middle">${code}</text>`;
      if (tags.has(e.id)) g += `<text x="${n(spot.x + 0.13)}" y="${n(spot.y - 0.08)}" font-size="0.13" font-weight="700" font-style="italic" stroke="#fff" stroke-width="0.04" paint-order="stroke">${[...tags.get(e.id)].join(',')}</text>`;
    }
    for (const r of s.rooms) {
      const c = G.centroid(r.ring), label = r.name || (s.spaces.find((x) => x.room === r) || {}).name || '';
      if (label) g += `<text x="${n(c.x)}" y="${n(c.y - 0.2)}" font-size="0.2" text-anchor="middle" fill="#333">${esc(label)}</text>`;
      if (set === 'architectural') {
        g += `<text x="${n(c.x)}" y="${n(c.y + 0.08)}" font-size="0.15" text-anchor="middle" fill="#555">${esc(inside(r, s.usual, len))}</text>`;
      }
    }
    if (set === 'architectural') {
      // each door and window by its mark in the schedule, set off to one side of the wall
      for (const o of openings(floor)) {
        const u = G.unit(G.sub(o.el.b, o.el.a)), aside = G.mul({ x: -u.y, y: u.x }, 0.24);
        // inside the house, where the dimensions outside do not run through it
        const p = [G.add(o.mid, aside), G.sub(o.mid, aside)].find((q) => s.rooms.some((r) => G.pointInPolygon(q, r.ring))) || G.add(o.mid, aside);
        g += `<text x="${n(p.x)}" y="${n(p.y + 0.05)}" font-size="0.14" font-weight="700" text-anchor="middle" stroke="#fff" stroke-width="0.04" paint-order="stroke">${o.mark}</text>`;
      }
      // along each outside wall a chain to every jamb of its doors and windows, and outside that the whole length
      const ends = s.rooms.flatMap((r) => r.el.pts || []);
      if (ends.length) {
        const half = s.usual / 2, ax = Math.min(...ends.map((p) => p.x)) - half, bx2 = Math.max(...ends.map((p) => p.x)) + half;
        const ay = Math.min(...ends.map((p) => p.y)) - half, by2 = Math.max(...ends.map((p) => p.y)) + half;
        const doors = openings(floor);
        // [along, across, the face of that side, which way is out from it]
        for (const [along, across, face, out, from, to, whole] of [['x', 'y', ay, -1, ax, bx2, true], ['x', 'y', by2, 1, ax, bx2, false], ['y', 'x', ax, -1, ay, by2, true], ['y', 'x', bx2, 1, ay, by2, false]]) {
          const jambs = doors.filter(({ el }) => Math.abs(el.a[across] - el.b[across]) < 0.05 && Math.abs(el.a[across] - (face - out * half)) < s.usual + 0.05)
            .flatMap(({ el }) => [el.a[along], el.b[along]]).sort((p, q) => p - q);
          if (jambs.length) g += chain(along, [from, ...jambs, to], face + out * 0.3, len, 0.12);
          if (whole || jambs.length) g += chain(along, [from, to], face + out * (jambs.length ? 0.62 : 0.3), len, 0.18);
        }
      }
    }
    // a bar one metre long, so the sheet can be scaled however it is printed
    const bx = x0 + 0.2, by = y0 + h - 0.3;
    g += `<path d="M${n(bx)} ${n(by - 0.08)}v0.16M${n(bx)} ${n(by)}h1M${n(bx + 1)} ${n(by - 0.08)}v0.16" stroke="#000" stroke-width="0.025" fill="none"/><text x="${n(bx + 1.15)}" y="${n(by + 0.06)}" font-size="0.18">${esc(len(1))}</text>`;
    const counts = new Map();
    for (const [, [code]] of marked) counts.set(code, (counts.get(code) || 0) + 1);
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0)} ${n(y0)} ${n(w)} ${n(h)}" preserveAspectRatio="xMidYMid meet" font-family="sans-serif" role="img" aria-label="${esc(`${SETS[set]}, ${floor.name}`)}">${g}</svg>`,
      legend: MARKS[set].filter(([code]) => counts.has(code)).map(([code, label]) => [code, label, counts.get(code)]),
    };
  }

  /* The whole set: [{ set, title, floor, svg, legend, tables: [{ heads, rows }], notes }] */
  function build(floors, { sets = Object.keys(SETS), usual, len = (v) => `${v.toFixed(2)} m`, area = (v) => `${v.toFixed(1)} m²`, prefs = {}, revisions = [] } = {}) {
    const schedule = Design.schedule(floors, usual, prefs), report = Services.report(floors, usual), out = [];
    for (const set of Object.keys(SETS).filter((k) => sets.includes(k))) {
      floors.forEach((floor, index) => {
        const drawn = sheet(floors, index, set, { usual, len });
        if (!drawn) return;
        const tables = [], notes = [];
        if (SYSTEMS[set]) {
          const names = SYSTEMS[set].map((k) => Design.SYSTEMS[k]);
          const rows = schedule.filter((r) => r.floor === floor.name && names.includes(r.system));
          if (rows.length) tables.push({ heads: ['Room', 'Item', 'Quantity', 'Allowance ($)'], rows: rows.map((r) => [r.room, r.item, r.quantity, r.cost]) });
          if (rows.length) notes.push(`Allowances total $${rows.reduce((t, r) => t + r.cost, 0).toLocaleString('en-CA')}. They are placeholders, not quotes.`);
        }
        if (set === 'architectural') {
          const s = Design.survey(floors, index, usual);
          tables.push({ heads: ['Room', 'Size inside', 'Floor area inside'], rows: s.rooms.map((r) => [r.name || (s.spaces.find((x) => x.room === r) || {}).name || 'Room', inside(r, usual, len), area(r.area)]) });
          notes.push('Room sizes are between the wall faces; for a room that is not a rectangle they are its greatest width and depth.');
          const list = openings(floor), height = (e) => (e.tall > 0 ? len(e.tall) : 'Not set');
          const doors = list.filter((o) => o.el.type !== 'window'), windows = list.filter((o) => o.el.type === 'window');
          if (doors.length) tables.push({ heads: ['Door', 'Type', 'Width', 'Height'], rows: doors.map((o) => [o.mark, o.type, len(o.width), height(o.el)]) });
          if (windows.length) tables.push({ heads: ['Window', 'Width', 'Height', 'Sill above floor'], rows: windows.map((o) => [o.mark, len(o.width), height(o.el), o.el.lift > 0 ? len(o.el.lift) : 'Not set']) });
          notes.push('Door widths are the leaf between the jambs; window widths are the opening drawn. Confirm rough openings with the supplier.');
        }
        if (set === 'plumbing') notes.push(...report.floors[index].notes.map((x) => x.text), ...report.house);
        if (set === 'lighting') notes.push('The small letter beside a light matches the switch or switches that work it. It is not a wiring run.');
        if (set === 'electrical') notes.push('Circuits, breaker sizes and wiring are designed by the electrician.');
        if (revisions.length) tables.push({ heads: ['Revision', 'Date', 'What changed'], rows: revisions.map((r, i) => [i + 1, r.date, r.note]) });
        out.push({ set, title: `${SETS[set]}: ${floor.name}`, floor: floor.id, ...drawn, tables, notes });
      });
    }
    return out;
  }

  const Sheets = { SETS, sheet, build, openings };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sheets;
  else root.Sheets = Sheets;
})(this);
