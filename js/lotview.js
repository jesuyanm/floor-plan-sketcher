/* The site plan screen: the lot, the house set on it, what stands around it, and what can be measured. Loaded
   when first opened. Every change goes through the host as one undoable step. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const Lot = need('./lot.js', 'Lot');
  const G = need('./geometry.js', 'Geo');

  const FILL = { garage: '#c9b79c', accessory: '#d8c9a8', driveway: '#c8c8c4', parking: '#d6d6d2', walk: '#dcd8cf', deck: '#d9b98c', patio: '#ded6c6', planting: '#bcd2a4', tree: '#8fb37a', easement: 'none' };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n = (v) => +v.toFixed(3);
  const path = (pts) => `M${pts.map((p) => `${n(p.x)} ${n(p.y)}`).join('L')}Z`;

  /* The drawing, as SVG text in metres. `handles` adds what the screen needs to take hold of things. */

  function draw(lot, got, { len = (m) => `${m.toFixed(2)} m`, floors = [], usual = 0.14, handles = false, picked = '', shade = null, feet = false, ground = true } = {}) {
    const all = [...lot.pts, ...got.house.flat(), ...lot.items.flatMap((e) => Lot.rect(e))];
    const box = Lot.boxOf(all), span = Math.max(box.x1 - box.x0, box.y1 - box.y0, 5), pad = span * 0.1;
    const size = span / 45, out = [];
    const text = (x, y, words, more = '') => `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" text-anchor="middle" ${more}>${esc(words)}</text>`;
    const line = 'vector-effect="non-scaling-stroke"';
    out.push(`<path d="${path(lot.pts)}" fill="#eef1e6" stroke="#333" stroke-width="2" stroke-dasharray="12 4 3 4" ${line}/>`);
    const item = (e) => {
      const shape = Lot.rect(e), mine = picked === e.id ? 'stroke="#b4530a" stroke-width="3"' : `stroke="${e.kind === 'easement' ? '#8a2be2' : '#555'}" stroke-width="1"`;
      const body = e.kind === 'tree' ? `<ellipse cx="${n(e.x)}" cy="${n(e.y)}" rx="${n(e.w / 2)}" ry="${n(e.d / 2)}" fill="${FILL.tree}" fill-opacity="0.7" ${mine} ${line}/>`
        : `<path d="${path(shape)}" fill="${FILL[e.kind]}" ${e.kind === 'easement' ? 'fill-opacity="0" stroke-dasharray="6 4"' : ''} ${mine} ${line}/>`;
      // an easement is taken hold of by its whole area, though it is drawn empty
      return `<g data-hold="item:${esc(e.id)}" ${e.kind === 'easement' ? 'pointer-events="all"' : ''}>${body}${text(e.x, e.y + size * 0.35, Lot.nameOf(e))}</g>`;
    };
    // flat things first, buildings over them, easements over all so they are not hidden
    const order = (e) => (e.kind === 'easement' ? 2 : Lot.KINDS[e.kind].covers ? 1 : 0);
    if (shade) out.push(...got.house.map((r) => { const s = Lot.shadow(lot, r, got.height, shade); return s.length ? `<path d="${path(s)}" fill="#1c2326" fill-opacity="0.18" pointer-events="none"/>` : ''; }));
    out.push(...lot.items.filter((e) => order(e) === 0).map(item));
    // contour lines from the terrain the 3D view and elevations read
    const Land = window.Terrain, T = floors.length && Land ? Land.make(floors, floors.grade, usual, lot) : null;
    if (T) {
      const level = (z) => (lot.datum === undefined ? `${z < 0 ? '-' : ''}${len(Math.abs(z))}` : (lot.datum + z).toFixed(2));
      const lines = (from, colour, dash, named) => {
        for (const c of Land.contours(from, 0.25)) {
          const [a, b] = Lot.place(lot.house, c.line);
          out.push(`<path d="M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}" stroke="${colour}" stroke-width="${Math.abs(c.z % 1) > 0.01 ? 0.5 : 1.2}" stroke-opacity="0.75" ${dash} pointer-events="none" ${line}/>`);
          if (named && c.named) out.push(text(a.x, a.y, level(c.z), 'fill="#7a4b12" pointer-events="none"'));
        }
      };
      // the ground as it is, dashed and grey, under the ground as proposed
      if (ground && lot.grades.some((g) => g.was !== null)) lines(Land.existing(T, lot), '#8b9096', 'stroke-dasharray="5 4"', false);
      lines(T, '#8a6a3a', '', true);
      if (ground) {
        for (const f of Land.falls(T, lot, Math.max(2, span / 14))) {
          if (f.flat) continue;
          const [a] = Lot.place(lot.house, [f.p]), [b] = Lot.place(lot.house, [{ x: f.p.x + f.way.x, y: f.p.y + f.way.y }]);
          const u = { x: b.x - a.x, y: b.y - a.y }, long = size * 1.5, tip = { x: a.x + u.x * long, y: a.y + u.y * long };
          const barb = (s) => `${n(tip.x - u.x * long * 0.35 - u.y * s * long * 0.22)} ${n(tip.y - u.y * long * 0.35 + u.x * s * long * 0.22)}`;
          out.push(`<path d="M${n(a.x)} ${n(a.y)}L${n(tip.x)} ${n(tip.y)}M${barb(1)}L${n(tip.x)} ${n(tip.y)}L${barb(-1)}" fill="none" stroke="${f.toward ? '#b3261e' : '#1f6f8b'}" stroke-width="${f.toward ? 2 : 1.2}" pointer-events="none" ${line}/>`);
        }
      }
    }
    const house = got.house.map((r) => `<path d="${path(r)}" fill="#f7f3ea" stroke="#111" stroke-width="2.5" ${line}/>`).join('')
      + got.garages.map((r) => `<path d="${path(r)}" fill="#c9b79c" stroke="#111" stroke-width="1" ${line}/>`).join('')
      + got.porches.map((r) => `<path d="${path(r)}" fill="#d9b98c" stroke="#111" stroke-width="1" ${line}/>`).join('')
      + Lot.wells(floors, usual).map((w) => `<path d="${path(Lot.place(lot.house, w.pts))}" fill="${w.drawn ? '#d9d6cf' : '#fff'}" stroke="#111" stroke-width="${w.drawn ? 1.5 : 1}" ${w.drawn ? '' : 'stroke-dasharray="3 2"'} ${line}/>`
        + (w.steps || []).map((s) => `<path d="${path(Lot.place(lot.house, s))}" fill="none" stroke="#111" stroke-width="0.5" ${line}/>`).join('')).join('');
    if (got.house.length) {
      const b = Lot.boxOf(got.house.flat());
      out.push(`<g data-hold="house">${house}${text((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 'House')}${text((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2 + size * 1.3, `${len(b.x1 - b.x0)} × ${len(b.y1 - b.y0)}`)}</g>`);
    }
    out.push(...lot.items.filter((e) => order(e) === 1).map(item), ...lot.items.filter((e) => order(e) === 2).map(item));
    // each side of the lot: its length, what it is, and how near the house comes
    for (const e of Lot.edges(lot)) {
      const mid = G.mid(e.a, e.b), u = G.unit(G.sub(e.b, e.a)), way = G.dot({ x: u.y, y: -u.x }, G.sub(mid, centre(lot.pts))) >= 0 ? 1 : -1;
      const away = { x: u.y * way, y: -u.x * way };
      let angle = (Math.atan2(u.y, u.x) * 180) / Math.PI;
      if (angle > 90) angle -= 180;
      if (angle <= -90) angle += 180;
      const at = { x: mid.x + away.x * size * 1.2, y: mid.y + away.y * size * 1.2 };
      out.push(`<g data-hold="edge:${e.i}" pointer-events="all">${handles ? `<path d="M${n(e.a.x)} ${n(e.a.y)}L${n(e.b.x)} ${n(e.b.y)}" stroke="#000" stroke-opacity="0" stroke-width="22" ${line}/>` : ''}${picked === `edge:${e.i}` ? `<path d="M${n(e.a.x)} ${n(e.a.y)}L${n(e.b.x)} ${n(e.b.y)}" stroke="#b4530a" stroke-width="4" ${line}/>` : ''}${text(at.x, at.y + size * 0.35, `${len(e.length)}${e.side ? ` · ${Lot.SIDES[e.side].split(' (')[0]}` : ''}`, `transform="rotate(${n(angle)} ${n(at.x)} ${n(at.y)})"`)}</g>`);
    }
    for (const [side, gap] of Object.entries(got.clearances)) {
      // drawn from the nearest corner of the house to the side it was measured to
      let best = null;
      for (const e of Lot.edges(lot).filter((x) => x.side === side)) for (const r of got.house) for (const v of r) { const hit = G.projectOnSegment(v, e.a, e.b); if (!best || hit.distance < best.d) best = { d: hit.distance, v, to: hit.point || hit.pt }; }
      if (!best || !best.to || Math.abs(best.d - gap) > 0.05 || gap < 0.05) continue;
      const m = G.mid(best.v, best.to), short = lot.rules[side] !== null && gap + 0.005 < lot.rules[side];
      const colour = short ? '#c0392b' : '#2f5d8a';
      out.push(`<g pointer-events="none"><path d="M${n(best.v.x)} ${n(best.v.y)}L${n(best.to.x)} ${n(best.to.y)}" stroke="${colour}" stroke-width="1" ${line}/>${text(m.x, m.y - size * 0.25, len(gap), `fill="${colour}"`)}</g>`);
    }
    for (const g of lot.grades) {
      const said = [g.was === null ? '' : `${g.was.toFixed(2)}`, g.to === null ? '' : `→ ${g.to.toFixed(2)}`].join(' ').trim() || 'level';
      out.push(`<g data-hold="grade:${esc(g.id)}"><circle cx="${n(g.x)}" cy="${n(g.y)}" r="${n(size * 0.4)}" fill="${picked === g.id ? '#b4530a' : '#fff'}" stroke="#7a4b12" stroke-width="1.5" ${line}/><path d="M${n(g.x - size * 0.4)} ${n(g.y)}h${n(size * 0.8)}M${n(g.x)} ${n(g.y - size * 0.4)}v${n(size * 0.8)}" stroke="#7a4b12" stroke-width="1" ${line}/>${text(g.x, g.y - size * 0.7, said, 'fill="#7a4b12"')}</g>`);
    }
    if (handles) out.push(...lot.pts.map((p, i) => `<circle data-hold="corner:${i}" cx="${n(p.x)}" cy="${n(p.y)}" r="${n(size * 0.55)}" fill="${picked === `corner:${i}` ? '#b4530a' : '#fff'}" stroke="#333" stroke-width="1.5" ${line}/>`));
    // north arrow and a scale bar
    const dir = Lot.heading(lot, 0), c = { x: box.x1 + pad * 0.55, y: box.y0 - pad * 0.3 }, r = size * 1.6;
    const tip = { x: c.x + dir.x * r, y: c.y + dir.y * r }, tail = { x: c.x - dir.x * r, y: c.y - dir.y * r }, side = { x: -dir.y * r * 0.35, y: dir.x * r * 0.35 };
    out.push(`<g pointer-events="none"><path d="M${n(tip.x)} ${n(tip.y)}L${n(c.x + side.x)} ${n(c.y + side.y)}L${n(c.x - side.x)} ${n(c.y - side.y)}Z" fill="#111"/><path d="M${n(c.x)} ${n(c.y)}L${n(tail.x)} ${n(tail.y)}" stroke="#111" stroke-width="1" ${line}/>${text(c.x + dir.x * (r + size), c.y + dir.y * (r + size) + size * 0.35, 'N')}</g>`);
    // a round number in whichever units the plan counts in
    const bar = (feet ? 0.3048 : 1) * (feet ? (span > 40 ? 30 : 20) : span > 40 ? 10 : 5), bx = box.x0, by = box.y1 + pad * 0.75;
    out.push(`<path d="M${n(bx)} ${n(by)}h${bar}M${n(bx)} ${n(by - size * 0.4)}v${n(size * 0.8)}M${n(bx + bar)} ${n(by - size * 0.4)}v${n(size * 0.8)}" stroke="#111" stroke-width="1.5" fill="none" ${line}/>${text(bx + bar / 2, by - size * 0.4, len(bar))}`);
    const view = [box.x0 - pad, box.y0 - pad, box.x1 - box.x0 + pad * 2, box.y1 - box.y0 + pad * 2].map(n);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.join(' ')}" preserveAspectRatio="xMidYMid meet" font-family="system-ui, sans-serif" fill="#111">${out.join('')}</svg>`;
  }
  const centre = (pts) => ({ x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length });

  const MONTHS = [['Spring equinox (March)', 80], ['Longest day (June)', 172], ['Autumn equinox (September)', 266], ['Shortest day (December)', 355]];
  const STATUS = { short: 'Check', over: 'Over', ok: 'Within your figure', missing: 'Missing', info: 'For information' };

  let view = null; // the open screen

  function open(host) {
    if (view) view.close();
    const doc = root.document;
    const el = (tag, props = {}, ...kids) => { const e = doc.createElement(tag); Object.assign(e, props); e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false)); return e; };
    const button = (label, onclick, more = {}) => el('button', { type: 'button', textContent: label, onclick, ...more });
    const field = (label, input) => el('label', {}, el('span', { textContent: label }), input);
    const note = (textContent) => el('p', { className: 'note', textContent });
    const select = (value, options, onchange) => { const s = el('select', { onchange: (e) => onchange(e.target.value) }, ...Object.entries(options).map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = value; return s; };
    const open_ = new Set(['lot', 'checks']);
    const section = (id, title, ...kids) => el('details', { open: open_.has(id), ontoggle: (e) => open_[e.target.open ? 'add' : 'delete'](id) }, el('summary', { textContent: title }), ...kids);

    const drawing = el('div', { className: 'lot-drawing' }), panel = el('div', { className: 'lot-panel' });
    const dialog = el('dialog', { id: 'lot', className: 'lotpage' },
      el('header', {}, el('h2', { textContent: 'Site plan' }), button('Print', print), button('Close', () => close())),
      el('div', { className: 'lot-body' }, drawing, panel));
    dialog.addEventListener('close', () => { dialog.remove(); view = null; });
    doc.body.append(dialog);

    let picked = '', sunOn = false, month = 172, hour = 12, other = '';
    /* The sun for the day and hour chosen: by the property's own clocks where the site says where and in which time
       zone it is, and otherwise by the sun's own time, as on a sundial. */
    const byClock = (l) => !!(window.Sun && l.lon !== null && l.timeZone);
    const sunAt = (l) => (byClock(l) ? window.Sun.at(l, new Date(Date.UTC(new Date().getFullYear(), 0, month)).toISOString().slice(0, 10), hour) : Lot.sun(l.lat, month, hour));
    const usual = () => host.usual();
    const floors = () => host.floors();
    const lot = () => Lot.clean(host.lot());
    const set = (next) => { host.save(next); render(); };
    const patch = (more) => set({ ...lot(), ...more });
    const len = (m) => host.len(m);
    // a length as typed, or nothing for an empty box
    const metres = (input, lo, hi) => { const v = host.parse(input); return v !== undefined && v >= lo && v <= hi ? v : null; };
    const lengthBox = (value, done, lo = 0, hi = 500) => el('input', { type: 'text', value: value === null ? '' : len(value), onchange: (e) => { const v = metres(e.target.value, lo, hi); if (e.target.value.trim() && v === null) { host.say('That length could not be read.'); render(); return; } done(v); } });
    const numberBox = (value, done, lo, hi, step = 1) => el('input', { type: 'number', min: lo, max: hi, step, value: value === null || value === undefined ? '' : value, onchange: (e) => done(e.target.value === '' ? null : Math.min(hi, Math.max(lo, +e.target.value))) });
    const measure = () => Lot.measure(lot(), floors(), usual(), len, host.area);
    const frontOf = () => host.front();

    function start() {
      let w = 10.4, d = 33.5;
      panel.replaceChildren(note('No site plan yet. Start with a rectangle; you can drag its corners into any shape afterwards. The plan of the house is not changed, and you can remove the site plan at any time.'),
        field('Lot width (along the street)', lengthBox(w, (v) => { w = v || w; }, 3, 500)),
        field('Lot depth', lengthBox(d, (v) => { d = v || d; }, 3, 500)),
        button('Start the site plan', () => {
          const fresh = Lot.rectangle(w, d);
          set({ ...fresh, house: Lot.setOut(fresh, floors(), frontOf(), usual()) });
        }, { className: 'primary' }));
      drawing.replaceChildren();
    }

    /* The time zones this browser knows, keeping one a project already has. */
    const zones = (now) => {
      const known = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['America/Edmonton', 'America/Vancouver', 'America/Regina', 'America/Winnipeg', 'America/Toronto', 'America/Halifax', 'America/St_Johns'];
      return Object.fromEntries([['', 'Not said'], ...[...new Set([...(now ? [now] : []), ...known])].filter((z) => z.includes('/')).map((z) => [z, z.replace(/_/g, ' ')])]);
    };

    function lotSection() {
      const l = lot(), edge = picked.startsWith('edge:') ? Lot.edges(l)[+picked.slice(5)] : null;
      const corner = picked.startsWith('corner:') ? +picked.slice(7) : -1;
      return section('lot', 'Boundary and street',
        note('Drag a corner to shape the lot. Tap a side to give its length and say what it faces.'),
        edge ? el('div', {},
          field('This side is', select(edge.side, { '': 'Not said', ...Lot.SIDES }, (side) => patch({ sides: l.sides.map((s, i) => (i === edge.i ? side : s)) }))),
          field('Its length', lengthBox(edge.length, (v) => {
            if (!v) return render();
            // the far end moves along the side; its neighbour follows
            const u = G.unit(G.sub(edge.b, edge.a)), j = (edge.i + 1) % l.pts.length;
            patch({ pts: l.pts.map((p, i) => (i === j ? { x: edge.a.x + u.x * v, y: edge.a.y + u.y * v } : p)) });
          }, 0.5, 500)),
          button('Add a corner halfway along', () => {
            const pts = [...l.pts], sides = [...l.sides];
            pts.splice(edge.i + 1, 0, G.mid(edge.a, edge.b));
            sides.splice(edge.i + 1, 0, edge.side);
            picked = `corner:${edge.i + 1}`;
            patch({ pts, sides });
          })) : null,
        corner >= 0 && l.pts.length > 3 ? button('Remove this corner', () => { picked = ''; patch({ pts: l.pts.filter((_, i) => i !== corner), sides: l.sides.filter((_, i) => i !== corner) }); }) : null,
        field('North, degrees clockwise from the top of the drawing', numberBox(l.north, (v) => patch({ north: v || 0 }), -360, 360)),
        field('Latitude, for the sun (south is negative)', numberBox(l.lat, (v) => patch({ lat: v }), -90, 90, 0.1)),
        field('Longitude (west is negative)', numberBox(l.lon, (v) => patch({ lon: v }), -180, 180, 0.1)),
        field('Time zone of the property', select(l.timeZone, zones(l.timeZone), (timeZone) => patch({ timeZone }))),
        note('With the longitude and time zone, the shadows here and the daylight in 3D follow the clocks at the property.'));
    }

    function houseSection(got) {
      const l = lot();
      return section('house', 'The house on the lot',
        note(got.house.length ? 'Drag the house, or type a distance. Its shape comes from your floors, so editing them updates this drawing.' : 'Draw rooms on the plan and the house appears here.'),
        button('Face the street and centre it', () => patch({ house: Lot.setOut(l, floors(), frontOf(), usual()) })),
        field('Turn, degrees', numberBox(l.house.turn, (v) => {
          // turned about its own middle, not about the corner of the lot
          const before = got.house.flat();
          if (!before.length) return patch({ house: { ...l.house, turn: v || 0 } });
          const c = centre(before), turn = v || 0, back = Lot.turned({ x: c.x - l.house.x, y: c.y - l.house.y }, -l.house.turn), now = Lot.turned(back, turn);
          patch({ house: { turn, x: c.x - now.x, y: c.y - now.y } });
        }, -360, 360)),
        ...['front', 'side'].map((side) => (got.clearances[side] === undefined ? null : field(`Distance to the ${side} boundary`, lengthBox(got.clearances[side], (v) => {
          if (v === null) return render();
          const nearest = Lot.edges(l).filter((e) => e.side === side).map((e) => ({ e, gap: Math.min(...got.house.flat().map((p) => G.projectOnSegment(p, e.a, e.b).distance)) })).sort((a, b) => a.gap - b.gap)[0];
          const u = G.unit(G.sub(nearest.e.b, nearest.e.a)), way = G.dot({ x: u.y, y: -u.x }, G.sub(centre(got.house.flat()), nearest.e.a)) >= 0 ? 1 : -1;
          const by = v - nearest.gap;
          patch({ house: { ...l.house, x: l.house.x + u.y * way * by, y: l.house.y - u.x * way * by } });
        })))));
    }

    function aroundSection() {
      const l = lot(), item = l.items.find((e) => e.id === picked);
      const add = (kind) => {
        const k = Lot.KINDS[kind], id = `s${Date.now().toString(36)}`;
        // where such a thing usually goes, to be dragged from there: garages to the back, drives and walks to the street
        const want = /garage|accessory|parking/.test(kind) ? 'rear' : /driveway|walk/.test(kind) ? 'front' : '';
        const edge = want && Lot.edges(l).find((e) => e.side === want);
        let spot = centre(l.pts), turn = l.house.turn;
        if (edge) {
          const u = G.unit(G.sub(edge.b, edge.a)), mid = G.mid(edge.a, edge.b), way = G.dot({ x: u.y, y: -u.x }, G.sub(spot, mid)) >= 0 ? 1 : -1;
          const inward = { x: u.y * way, y: -u.x * way }, back = k.d / 2 + (want === 'rear' ? 1 : 0);
          spot = { x: mid.x + inward.x * back, y: mid.y + inward.y * back };
          turn = (((Math.atan2(u.y, u.x) * 180) / Math.PI) % 180 + 180) % 180;
        }
        picked = id;
        patch({ items: [...l.items, { id, kind, x: spot.x, y: spot.y, w: k.w, d: k.d, turn, height: k.height || 0 }] });
      };
      const change = (more) => patch({ items: l.items.map((e) => (e.id === item.id ? { ...e, ...more } : e)) });
      return section('around', `Garage, drive, yard and easements (${l.items.length})`,
        field('Add', select('', { '': 'Choose…', ...Object.fromEntries(Object.entries(Lot.KINDS).map(([k, v]) => [k, v.name])) }, (kind) => { if (kind) add(kind); })),
        item ? el('div', {},
          field('Name', el('input', { type: 'text', value: item.name, placeholder: Lot.KINDS[item.kind].name, maxLength: 40, onchange: (e) => change({ name: e.target.value }) })),
          field('Width', lengthBox(item.w, (v) => change({ w: v || item.w }), 0.1, 200)),
          field('Length', lengthBox(item.d, (v) => change({ d: v || item.d }), 0.1, 200)),
          field('Turn, degrees', numberBox(item.turn, (v) => change({ turn: v || 0 }), -360, 360)),
          Lot.KINDS[item.kind].height ? field('Height', lengthBox(item.height, (v) => change({ height: v || item.height }), 0.5, 30)) : null,
          button('Remove it', () => { picked = ''; patch({ items: l.items.filter((e) => e.id !== item.id) }); })) : note('Tap something on the drawing to size it.'));
    }

    function rulesSection() {
      const l = lot();
      return section('rules', 'What is allowed (your figures)',
        note('No zoning bylaw has been checked. Enter the figures that apply to your lot, from your city or county, and say where they came from. Leave a box empty if you do not know.'),
        ...Object.entries(Lot.RULES).map(([key, label]) => field(label.replace(', m', ''), key === 'coverage'
          ? numberBox(l.rules.coverage, (v) => patch({ rules: { ...l.rules, coverage: v } }), 0, 100)
          : lengthBox(l.rules[key], (v) => patch({ rules: { ...l.rules, [key]: v } })))),
        field('Where these figures came from', el('input', { type: 'text', value: l.rules.source, maxLength: 200, placeholder: 'Bylaw, section and date', onchange: (e) => patch({ rules: { ...l.rules, source: e.target.value } }) })));
    }

    /* What the levels amount to: soil moved, and water led toward the house. */
    function groundNotes(l) {
      const T = window.Terrain && floors().length && window.Terrain.make(floors(), floors().grade, usual(), l);
      if (!T) return [];
      const cubic = (v) => (host.feet() ? `${Math.round(v * 1.30795)} yd\u00b3` : `${Math.round(v)} m\u00b3`);
      const moved = window.Terrain.volumes(T, l), toward = window.Terrain.falls(T, l, 1.5).filter((f) => f.toward).length;
      return [el('p', { textContent: `Soil moved, roughly: cut ${cubic(moved.cut)}, fill ${cubic(moved.fill)}.` }),
        toward ? el('p', { textContent: 'Red arrows: the proposed ground falls toward the house there. Have the drainage designed.' }) : null,
        note('Conceptual only. Blue and red arrows show which way the ground falls; dashed grey lines are the existing ground. Volumes leave out the house excavation, topsoil and bases. Not a survey, grading plan or drainage design.')];
    }
    let showGround = true;

    function gradeSection() {
      const l = lot(), g = l.grades.find((e) => e.id === picked);
      const change = (more) => patch({ grades: l.grades.map((e) => (e.id === g.id ? { ...e, ...more } : e)) });
      return section('grades', `Grades (${l.grades.length})`,
        note('Spot levels in metres. They belong to the land: moving the house leaves them where they are, and they shape the ground in 3D, elevations and sections.'),
        field('Survey height of level 0, m (optional)', numberBox(l.datum ?? null, (v) => patch({ datum: v === null ? undefined : v }), -500, 9000, 0.01)),
        note(l.datum === undefined ? 'Without it, type levels above or below 0, the ground the floor heights are measured from.' : 'Type levels as the survey gives them. Level 0 is the ground the floor heights are measured from.'),
        button('Add a spot level', () => { const id = `g${Date.now().toString(36)}`, c = centre(l.pts); picked = id; patch({ grades: [...l.grades, { id, x: c.x, y: c.y, was: l.datum ?? 0, to: null }] }); }),
        g ? el('div', {},
          field('Existing level, m', numberBox(g.was, (v) => change({ was: v }), -500, 9000, 0.01)),
          field('Proposed level, m', numberBox(g.to, (v) => change({ to: v }), -500, 9000, 0.01)),
          button('Remove it', () => { picked = ''; patch({ grades: l.grades.filter((e) => e.id !== g.id) }); })) : null,
        el('label', { className: 'row' }, el('input', { type: 'checkbox', checked: showGround, onchange: (e) => { showGround = e.target.checked; render(); } }), 'Show existing contours and fall arrows'),
        ...groundNotes(l));
    }

    function sunSection() {
      const l = lot();
      const faces = Lot.facings(l);
      const up = l.lat === null ? null : sunAt(l);
      return section('sun', 'Sun and orientation',
        faces.length ? el('ul', {}, ...faces.map((f) => el('li', { textContent: `The ${f.side === 'flank' ? 'street side' : f.side} looks ${f.points}.` }))) : note('Say which sides are front, rear and side.'),
        l.lat === null ? note('Give the latitude under Boundary and street to see the sun and its shadows.') : el('div', {},
          el('label', { className: 'row' }, el('input', { type: 'checkbox', checked: sunOn, onchange: (e) => { sunOn = e.target.checked; render(); } }), 'Show the house’s shadow'),
          field('Time of year', select(String(month), Object.fromEntries(MONTHS.map(([t, d]) => [d, t])), (v) => { month = +v; render(); })),
          field(`${byClock(l) ? 'Clock time' : 'Sun time'}: ${hour}:00`, el('input', { type: 'range', min: 5, max: 20, value: hour, onchange: (e) => { hour = +e.target.value; render(); } })),
          note(up.altitude > 2 ? `The sun is ${Math.round(up.altitude)}° up, bearing ${Math.round(up.bearing)}°. Shadows take the house as a block of its full height and ignore the slope and the neighbours.${byClock(l) ? '' : ' Sun time differs from clock time; add the longitude and time zone to use clock time.'}` : 'The sun is down or barely up at this hour.')));
    }

    function checkSection(got) {
      return section('checks', `Measurements and checks (${got.findings.filter((f) => ['short', 'over'].includes(f.status)).length} to look at)`,
        el('ul', {}, ...got.findings.map((f) => el('li', { className: `lot-${f.status}` }, el('div', {}, el('span', { textContent: `${f.what}: ${STATUS[f.status]}` }), el('small', { textContent: f.detail }))))),
        note('A planning aid, not a survey or a zoning approval. Have the boundary and grades surveyed.'));
    }

    function compareSection(got) {
      const others = host.designs();
      if (!others.length) return section('compare', 'Compare house designs', note('Keep each house design as its own project, and compare them on this lot here.'));
      const l = lot(), rows = [{ name: `${host.name()} (this one)`, got }];
      const found = others.find((d) => d.id === other);
      if (found) {
        const theirs = host.design(found.id);
        if (theirs) rows.push({ name: found.name, got: Lot.measure({ ...l, house: Lot.setOut(l, theirs, host.front(theirs), usual()) }, theirs, usual(), len, host.area) });
      }
      const cell = (t) => el('td', { textContent: t });
      const gap = (g, side) => (g.clearances[side] === undefined ? '—' : len(g.clearances[side]));
      const lines = [['Footprint', (g) => (g.house.length ? (() => { const b = Lot.boxOf(g.house.flat()); return `${len(b.x1 - b.x0)} × ${len(b.y1 - b.y0)}`; })() : '—')],
        ['House area', (g) => host.area(g.houseArea)], ['Coverage', (g) => `${g.coverage.toFixed(1)}%`], ['Height', (g) => len(g.height)],
        ['Front', (g) => gap(g, 'front')], ['Side', (g) => gap(g, 'side')], ['Rear', (g) => gap(g, 'rear')], ['To look at', (g) => String(g.findings.filter((f) => ['short', 'over'].includes(f.status)).length)]];
      return section('compare', 'Compare house designs',
        field('With', select(other, { '': 'Choose a project…', ...Object.fromEntries(others.map((d) => [d.id, d.name])) }, (v) => { other = v; render(); })),
        rows.length > 1 ? el('table', {}, el('thead', {}, el('tr', {}, el('th', {}), ...rows.map((r) => el('th', { textContent: r.name })))),
          el('tbody', {}, ...lines.map(([label, of]) => el('tr', {}, el('th', { textContent: label }), ...rows.map((r) => cell(of(r.got))))))) : null,
        rows.length > 1 ? note('The other design is set facing the street and centred, at your front setback.') : null);
    }

    function picture(got, handles = true) {
      const l = lot();
      return draw(l, got, { len, feet: host.feet(), ground: showGround, floors: floors(), usual: usual(), handles, picked: handles ? picked : '', shade: sunOn && l.lat !== null ? sunAt(l) : null });
    }

    function render() {
      if (!lot()) { start(); return; }
      const got = measure(), at = panel.scrollTop;
      // built by this app, with every name from the plan escaped
      drawing.innerHTML = picture(got);
      panel.replaceChildren(lotSection(), houseSection(got), aroundSection(), rulesSection(), gradeSection(), sunSection(), checkSection(got), compareSection(got),
        button('Remove the site plan', () => { if (root.confirm('Remove the site plan from this project? The house is not changed, and Undo brings the site plan back.')) set(null); }, { className: 'danger' }));
      panel.scrollTop = at;
    }

    function print() {
      if (!lot()) return;
      const got = measure(), l = lot(), sheet = doc.getElementById('print-sheet'), shown = picked;
      picked = '';
      const art = el('div', { className: 'sheet-drawing' });
      art.innerHTML = picture(got, false);
      picked = shown;
      const table = (heads, rows) => el('table', {}, el('thead', {}, el('tr', {}, ...heads.map((h) => el('th', { textContent: h })))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((v) => el('td', { textContent: v }))))));
      sheet.replaceChildren(el('section', { className: 'drawing-page' },
        el('h1', { textContent: `Site plan: ${host.name()}` }),
        el('p', { textContent: `Printed ${new Date().toLocaleDateString('en-CA')}. A conceptual planning drawing, not a survey, a construction drawing or a zoning approval.` }),
        art,
        table(['Measure', 'Standing', 'Detail'], got.findings.map((f) => [f.what, STATUS[f.status], f.detail])),
        el('p', { textContent: l.rules.source ? `Figures for what is allowed, as entered by the owner from: ${l.rules.source}. Not verified.` : 'No zoning figures have been verified.' })));
      dialog.close();
      doc.body.classList.add('printing-sheet');
      root.print();
    }

    /* Dragging. Only what is held moves while the finger is down; the plan changes once, when it lifts. */
    let held = null;
    const at = (e, svg) => { const p = new root.DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };
    const snap = (v) => Math.round(v * 20) / 20;
    drawing.addEventListener('pointerdown', (e) => {
      const svg = drawing.querySelector('svg'), target = e.target.closest('[data-hold]');
      if (!svg || !target) { if (picked) { picked = ''; render(); } return; }
      e.preventDefault();
      held = { what: target.dataset.hold, target, from: at(e, svg), matrix: svg, moved: false };
      drawing.setPointerCapture(e.pointerId);
    });
    drawing.addEventListener('pointermove', (e) => {
      if (!held) return;
      const p = at(e, held.matrix), dx = snap(p.x - held.from.x), dy = snap(p.y - held.from.y);
      if (!held.moved && Math.hypot(e.movementX, e.movementY) === 0 && !dx && !dy) return;
      held.dx = dx; held.dy = dy; held.moved = held.moved || Math.hypot(dx, dy) > 0.04;
      const [kind] = held.what.split(':');
      if (kind === 'corner') { held.target.setAttribute('transform', `translate(${dx} ${dy})`); return; }
      if (kind !== 'edge') held.target.setAttribute('transform', `translate(${dx} ${dy})`);
    });
    const drop = () => {
      if (!held) return;
      const { what, moved, dx = 0, dy = 0 } = held, l = lot(), [kind, id] = what.split(':');
      held = null;
      if (kind !== 'house') picked = kind === 'item' || kind === 'grade' ? id : what;
      if (kind === 'item') open_.add('around'); else if (kind === 'grade') open_.add('grades'); else if (kind === 'house') open_.add('house'); else open_.add('lot');
      if (!moved) { render(); return; }
      if (kind === 'house') patch({ house: { ...l.house, x: l.house.x + dx, y: l.house.y + dy } });
      else if (kind === 'item') patch({ items: l.items.map((x) => (x.id === id ? { ...x, x: x.x + dx, y: x.y + dy } : x)) });
      else if (kind === 'grade') patch({ grades: l.grades.map((x) => (x.id === id ? { ...x, x: x.x + dx, y: x.y + dy } : x)) });
      else if (kind === 'corner') patch({ pts: l.pts.map((p, i) => (i === +id ? { x: p.x + dx, y: p.y + dy } : p)) });
      else render();
    };
    drawing.addEventListener('pointerup', drop);
    drawing.addEventListener('pointercancel', () => { held = null; render(); });

    function close() { if (dialog.open) dialog.close(); }
    view = { close, render };
    dialog.showModal();
    render();
    return view;
  }

  const LotView = { open, draw };
  if (typeof module !== 'undefined' && module.exports) module.exports = LotView;
  else root.LotView = LotView;
})(this);
