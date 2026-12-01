/* Draws the plan onto a canvas. The same code serves the screen and PNG export. */
(function (root) {
  'use strict';
  const G = root.Geo, M = root.Model;

  const INK = '#1c2326', PAPER = '#fbfbf8', GRID_MINOR = '#e9ebe6', GRID_MAJOR = '#d6d9d2';
  const ACCENT = '#0b63ce', DANGER = '#b3261e', MUTED = '#59646a', ROOM_FILL = 'rgba(70, 110, 120, 0.07)';
  const WALL = 0.15;
  const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

  const { formatLength, formatArea } = root.Units;
  const Walls = root.Walls;

  function path(ctx, pts, closed) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (closed) ctx.closePath();
  }

  /* One grid square is whatever the project says. Heavier lines fall on whole feet
     or metres, and squares too small to see are skipped. */
  function gridSteps(view, state) {
    const unit = state.units === 'ft' ? 0.3048 : 1;
    const square = state.grid > 0 ? state.grid : 0.5;
    let step = square;
    while (step * view.scale < 7) step *= 2;
    const perMajor = square < unit * 0.999 ? Math.round(unit / square) : 5;
    return { square, step, major: Math.max(square * perMajor, step * 2) };
  }

  function drawGrid(ctx, view, width, height, state) {
    const { step, major } = gridSteps(view, state);
    const x0 = -view.x / view.scale, y0 = -view.y / view.scale;
    const x1 = x0 + width / view.scale, y1 = y0 + height / view.scale;
    const heavy = (v) => Math.abs(v / major - Math.round(v / major)) < 1e-4;
    ctx.lineWidth = 1 / view.scale;
    for (const [wanted, color] of [[false, GRID_MINOR], [true, GRID_MAJOR]]) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = Math.floor(x0 / step); i <= Math.ceil(x1 / step); i++) {
        if (heavy(i * step) !== wanted) continue;
        ctx.moveTo(i * step, y0); ctx.lineTo(i * step, y1);
      }
      for (let i = Math.floor(y0 / step); i <= Math.ceil(y1 / step); i++) {
        if (heavy(i * step) !== wanted) continue;
        ctx.moveTo(x0, i * step); ctx.lineTo(x1, i * step);
      }
      ctx.stroke();
    }
  }

  /* A short form for ruler numbers: 12′, 12′ 6″, 6 1/2″ or 2.5 */
  function rulerLabel(m, state) {
    if (state.units !== 'ft') return String(Number(m.toFixed(4)));
    const full = formatLength(m, 'ft', 64);
    return full.replace(/′ 0″$/, '′').replace(/^(-?)0′ /, '$1').replace(/^0″$/, '0');
  }

  /* Numbered rulers along the top and left, counted from the plan's top left
     corner. Zoom in and the squares split into halves, quarters and so on. */
  const RULER = 24;
  function drawRulers(ctx, state, view, width, height) {
    const walls = state.elements.filter((e) => ['wall', 'room', 'curve'].includes(e.type));
    const box = walls.length ? G.bbox(walls.flatMap(M.outline)) : { minX: 0, minY: 0 };
    const { square } = gridSteps(view, state);
    const origin = { x: box.minX, y: box.minY };
    const feet = state.units === 'ft';
    // numbers go every so many squares, or every half, quarter ... of one when zoomed right in
    let labelEvery = square;
    const wide = 58;
    if (square * view.scale >= wide) {
      const least = root.Units.smallest(state.units, state.precision);
      while ((labelEvery / 2) * view.scale >= wide && labelEvery / 2 >= least * 0.999) labelEvery /= 2;
    } else {
      for (const times of [2, 4, 5, 10, 20, 50, 100, 200, 500, 1000]) {
        labelEvery = square * times;
        if (labelEvery * view.scale >= wide) break;
      }
      if (feet && square === 0.0254) labelEvery = [6, 12, 24, 60, 120, 600].map((n) => n * 0.0254).find((v) => v * view.scale >= wide) || labelEvery;
    }
    let tick = labelEvery;
    const parts = feet ? 2 : 5;
    while ((tick / parts) * view.scale >= 7 && tick / parts >= root.Units.smallest(state.units, state.precision) * 0.999) tick /= parts;

    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = 'rgba(244, 245, 241, 0.96)';
    ctx.fillRect(0, 0, width, RULER);
    ctx.fillRect(0, 0, RULER, height);
    ctx.strokeStyle = MUTED;
    ctx.fillStyle = INK;
    ctx.lineWidth = 1;
    ctx.font = `11px ${FONT}`;
    ctx.textBaseline = 'middle';
    for (const axis of ['x', 'y']) {
      const length = axis === 'x' ? width : height;
      const at = (value) => (origin[axis] + value) * view.scale + view[axis];
      const first = Math.floor((-view[axis] / view.scale - origin[axis]) / tick);
      const last = Math.ceil(((length - view[axis]) / view.scale - origin[axis]) / tick);
      for (let i = first; i <= last && last - first < 4000; i++) {
        const value = i * tick, p = at(value);
        if (p < RULER) continue;
        const numbered = Math.abs(value / labelEvery - Math.round(value / labelEvery)) < 1e-4;
        const mark = numbered ? 10 : Math.abs((value * 2) / labelEvery - Math.round((value * 2) / labelEvery)) < 1e-4 ? 7 : 4;
        ctx.beginPath();
        if (axis === 'x') { ctx.moveTo(p, RULER); ctx.lineTo(p, RULER - mark); } else { ctx.moveTo(RULER, p); ctx.lineTo(RULER - mark, p); }
        ctx.stroke();
        if (!numbered) continue;
        ctx.save();
        if (axis === 'x') { ctx.translate(p + 2, 8); } else { ctx.translate(8, p - 2); ctx.rotate(-Math.PI / 2); }
        ctx.textAlign = 'left';
        ctx.fillText(rulerLabel(value, state), 0, 0);
        ctx.restore();
      }
    }
    ctx.fillStyle = '#f4f5f1';
    ctx.fillRect(0, 0, RULER, RULER);
    ctx.restore();
  }

  /* Symbols are drawn in the box's own axes, centred on 0,0. */
  function drawSymbol(ctx, el, line) {
    const w = el.w, h = el.h, x = -w / 2, y = -h / 2;
    ctx.save();
    ctx.translate(el.c.x, el.c.y);
    ctx.rotate(el.angle);
    if (el.flip) ctx.scale(-1, 1);
    ctx.lineWidth = line * 1.5;
    ctx.fillStyle = '#ffffff';

    const rect = (rx, ry, rw, rh, radius = 0) => {
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, Math.min(radius, rw / 2, rh / 2));
      ctx.fill(); ctx.stroke();
    };
    const oval = (cx, cy, rx, ry) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    };

    const stroke = (...pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    };
    const shape = (...pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath(); ctx.fill(); ctx.stroke();
    };
    const chair = (cx, cy, size, turned) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(turned);
      rect(-size / 2, -size / 2, size, size, size * 0.2);
      stroke([-size / 2, size * 0.28], [size / 2, size * 0.28]); // the back, away from the table
      ctx.restore();
    };

    // lettering inside a symbol, such as DW for a dishwasher
    const mark = (value, size) => {
      ctx.save();
      ctx.scale(size / 100, size / 100);
      ctx.fillStyle = INK;
      ctx.font = '600 100px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, 0, 0);
      ctx.restore();
    };

    if (el.type === 'furniture') { drawFurniture(); ctx.restore(); return; }
    if (styledSymbol()) { ctx.restore(); return; }

    // The back of each piece is at the top, the side you use it from at the bottom.
    function drawFurniture() {
      const s = Math.min(w, h);
      const dot = (cx, cy, radius) => oval(cx, cy, radius, radius);
      const fronts = (n) => { // drawers or doors along the front, with knobs
        rect(x, y, w, h, 0.02);
        stroke([x, y + h * 0.78], [x + w, y + h * 0.78]);
        for (let i = 1; i < n; i++) stroke([x + (w * i) / n, y], [x + (w * i) / n, y + h]);
        for (let i = 0; i < n; i++) dot(x + (w * (i + 0.5)) / n, y + h * 0.89, Math.min(0.03, h * 0.07));
      };
      const appliance = (letters) => { rect(x, y, w, h, 0.03); mark(letters, s * 0.34); };
      switch (el.style) {
        case 'dresser': fronts(3); break;
        case 'sideboard': fronts(4); break;
        case 'filing': fronts(1); stroke([x, y + h * 0.4], [x + w, y + h * 0.4]); break;
        case 'cabinet': case 'pantry':
          rect(x, y, w, h); stroke([x, y], [x + w, y + h]); stroke([x + w, y], [x, y + h]); break;
        case 'nightstand': fronts(1); dot(0, y + h * 0.4, s * 0.22); break;
        case 'vanity': // table, mirror against the wall, stool in front
          rect(x, y, w, h * 0.52, 0.03);
          rect(x + w * 0.2, y + h * 0.04, w * 0.6, h * 0.07, 0.02);
          oval(0, y + h * 0.78, Math.min(w * 0.2, h * 0.22), h * 0.2);
          break;
        case 'crib':
          rect(x, y, w, h, 0.03);
          rect(x + 0.07, y + 0.07, w - 0.14, h - 0.14, 0.05);
          rect(x + 0.14, y + 0.14, w - 0.28, h * 0.16, 0.06);
          break;
        case 'bench': rect(x, y, w, h, 0.08); stroke([x + w / 3, y], [x + w / 3, y + h]); stroke([x + (2 * w) / 3, y], [x + (2 * w) / 3, y + h]); break;
        case 'mirror': rect(x, y, w, h, 0.02); stroke([x + 0.06, 0], [x + w - 0.06, 0]); break;
        case 'recliner':
          rect(x, y, w, h * 0.72, 0.12); rect(x + w * 0.16, y + h * 0.18, w * 0.68, h * 0.54, 0.05);
          rect(x + w * 0.2, y + h * 0.72, w * 0.6, h * 0.28, 0.05);
          break;
        case 'chaise': rect(x, y, w, h, 0.2); rect(x, y, w, h * 0.2, 0.1); rect(x, y, w * 0.2, h * 0.5, 0.08); break;
        case 'ottoman': rect(x, y, w, h, s * 0.3); dot(0, 0, s * 0.06); break;
        case 'side': case 'console': rect(x, y, w, h, 0.03); rect(x + 0.05, y + 0.05, w - 0.1, h - 0.1, 0.02); break;
        case 'bookshelf':
          rect(x, y, w, h);
          for (let sx = x + 0.12; sx < x + w - 0.05; sx += 0.12) stroke([sx, y + h * 0.15], [sx, y + h * 0.85]);
          break;
        case 'fireplace':
          rect(x, y, w, h);
          shape([-w * 0.32, y], [w * 0.32, y], [w * 0.22, y + h * 0.65], [-w * 0.22, y + h * 0.65]);
          stroke([-w * 0.12, y + h * 0.45], [-w * 0.04, y + h * 0.2], [w * 0.03, y + h * 0.45], [w * 0.1, y + h * 0.25]);
          break;
        case 'piano':
          rect(x, y, w, h * 0.42);
          rect(x + w * 0.03, y + h * 0.42, w * 0.94, h * 0.14);
          for (let sx = x + w * 0.1; sx < x + w * 0.95; sx += 0.09) stroke([sx, y + h * 0.42], [sx, y + h * 0.5]);
          rect(-w * 0.22, y + h * 0.72, w * 0.44, h * 0.28, 0.04);
          break;
        case 'grand':
          ctx.beginPath();
          ctx.moveTo(x, y + h * 0.88); ctx.lineTo(x, y + h * 0.1);
          ctx.quadraticCurveTo(x, y, x + w * 0.35, y);
          ctx.quadraticCurveTo(x + w * 0.75, y, x + w * 0.65, y + h * 0.3);
          ctx.quadraticCurveTo(x + w * 0.55, y + h * 0.55, x + w, y + h * 0.65);
          ctx.lineTo(x + w, y + h * 0.88);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          rect(x + w * 0.04, y + h * 0.78, w * 0.92, h * 0.07);
          rect(-w * 0.2, y + h * 0.92, w * 0.4, h * 0.08, 0.03);
          break;
        case 'rug':
          ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
          rect(x, y, w, h, 0.03);
          ctx.setLineDash([line * 6, line * 4]); ctx.strokeRect(x + 0.12, y + 0.12, w - 0.24, h - 0.24); ctx.setLineDash([]);
          break;
        case 'lamp': dot(0, 0, s / 2); dot(0, 0, s * 0.12); stroke([x, 0], [x + w, 0]); stroke([0, y], [0, y + h]); break;
        case 'stool': dot(0, 0, s / 2); dot(0, 0, s * 0.34); break;
        case 'office':
          rect(x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.76, s * 0.25);
          rect(x + w * 0.1, y, w * 0.8, h * 0.18, s * 0.09);
          rect(x, y + h * 0.3, w * 0.12, h * 0.45, 0.03); rect(x + w * 0.88, y + h * 0.3, w * 0.12, h * 0.45, 0.03);
          break;
        case 'dishwasher': appliance('DW'); break;
        case 'microwave': appliance('MW'); break;
        case 'washer': rect(x, y, w, h, 0.03); dot(0, h * 0.06, s * 0.34); stroke([x, y + h * 0.14], [x + w, y + h * 0.14]); mark('W', s * 0.28); break;
        case 'dryer': rect(x, y, w, h, 0.03); dot(0, h * 0.06, s * 0.34); stroke([x, y + h * 0.14], [x + w, y + h * 0.14]); mark('D', s * 0.28); break;
        case 'heater': dot(0, 0, s / 2); mark('WH', s * 0.3); break;
        case 'bin': rect(x, y, w, h, s * 0.18); dot(0, 0, s * 0.32); break;
        case 'basin': rect(x, y, w, h); oval(0, h * 0.04, Math.min(w * 0.3, 0.28), h * 0.3); dot(0, y + h * 0.14, 0.025); break;
        case 'basins':
          rect(x, y, w, h);
          for (const side of [-1, 1]) { oval(side * w * 0.25, h * 0.04, Math.min(w * 0.15, 0.28), h * 0.3); dot(side * w * 0.25, y + h * 0.14, 0.025); }
          break;
        case 'bidet': oval(0, h * 0.05, w * 0.48, h * 0.45); oval(0, h * 0.1, w * 0.28, h * 0.28); dot(0, y + h * 0.18, 0.025); break;
        case 'urinal': rect(x, y, w, h * 0.3, 0.03); oval(0, y + h * 0.6, w * 0.34, h * 0.4); break;
        case 'shoes':
          rect(x, y, w, h);
          for (let i = 1; i < 4; i++) stroke([x + (w * i) / 4, y], [x + (w * i) / 4, y + h]);
          break;
        case 'car':
          rect(x, y, w, h, w * 0.3);
          rect(x + w * 0.1, y + h * 0.25, w * 0.8, h * 0.14, 0.15);
          rect(x + w * 0.12, y + h * 0.7, w * 0.76, h * 0.1, 0.12);
          for (const side of [-1, 1]) rect(side * w * 0.5 - (side > 0 ? 0 : 0.14), y + h * 0.27, 0.14, 0.08, 0.03);
          break;
        case 'bike':
          oval(0, y + h * 0.17, w * 0.08, h * 0.17); oval(0, y + h * 0.83, w * 0.08, h * 0.17);
          stroke([0, y + h * 0.17], [0, y + h * 0.83]); stroke([x, y + h * 0.28], [x + w, y + h * 0.28]);
          oval(0, y + h * 0.62, w * 0.14, h * 0.07);
          break;
        case 'pool':
          rect(x, y, w, h, 0.08); rect(x + 0.12, y + 0.12, w - 0.24, h - 0.24);
          for (const px of [x + 0.12, 0, x + w - 0.12]) for (const py of [y + 0.12, y + h - 0.12]) dot(px, py, 0.06);
          break;
        case 'treadmill':
          rect(x, y, w, h, 0.08); rect(x + w * 0.18, y + h * 0.25, w * 0.64, h * 0.68, 0.04);
          rect(x + w * 0.1, y + h * 0.06, w * 0.8, h * 0.1, 0.04);
          break;
        default: rect(x, y, w, h);
      }
    }

    // Variants that differ too much from the basic symbol to share it.
    function styledSymbol() {
      const kind = `${el.type}:${el.style || ''}`;
      if (kind === 'sofa:l') {
        const d = Math.min(0.9, h * 0.6), back = d * 0.28;
        shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x, y + d]);
        stroke([x, y + back], [x + w - back, y + back], [x + w - back, y + h]);
        stroke([x + 0.18, y + back], [x + 0.18, y + d]);
        stroke([x + w - d, y + d], [x + w - back, y + d]);
      } else if (kind === 'counter:l') {
        const d = Math.min(0.6, w * 0.5, h * 0.5);
        shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x, y + d]);
        stroke([x, y + d * 0.15], [x + w - d * 0.15, y + d * 0.15], [x + w - d * 0.15, y + h]);
      } else if (kind === 'counter:island') {
        rect(x, y, w, h, 0.05); rect(x + 0.08, y + 0.08, w - 0.16, h - 0.16, 0.03);
      } else if (kind === 'table:chairs' && el.round) {
        const s = Math.min(w, h) * 0.24, reach = Math.min(w, h) / 2 - s / 2;
        for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; chair(Math.sin(a) * reach, -Math.cos(a) * reach, s, a + Math.PI); }
        oval(0, 0, w * 0.3, h * 0.3);
      } else if (kind === 'table:chairs') {
        const s = Math.min(0.45, h * 0.28, w * 0.22);
        const seats = Math.max(1, Math.floor((w - 2 * s) / (s * 1.15)));
        for (let i = 0; i < seats; i++) {
          const cx = x + s + ((w - 2 * s) / seats) * (i + 0.5);
          chair(cx, y + s / 2, s, Math.PI); chair(cx, y + h - s / 2, s, 0);
        }
        chair(x + s / 2, 0, s, Math.PI / 2); chair(x + w - s / 2, 0, s, -Math.PI / 2);
        rect(x + s * 0.85, y + s * 0.85, w - s * 1.7, h - s * 1.7, 0.04);
      } else if (kind === 'table:desk') {
        rect(x, y, w, h * 0.55, 0.03);
        chair(0, y + h * 0.78, Math.min(h * 0.4, 0.5), 0);
      } else if (kind === 'wardrobe:sliding') {
        rect(x, y, w, h);
        stroke([x, y + h * 0.65], [x + w * 0.55, y + h * 0.65]);
        stroke([x + w * 0.45, y + h * 0.82], [x + w, y + h * 0.82]);
        stroke([x, y + h * 0.35], [x + w, y + h * 0.35]);
      } else if (kind === 'sink:double') {
        rect(x, y, w, h, 0.05); oval(-w * 0.24, h * 0.05, w * 0.19, h * 0.3); oval(w * 0.24, h * 0.05, w * 0.19, h * 0.3);
      } else if (kind === 'toilet:wall') {
        rect(x, y, w, h * 0.1); oval(0, y + h * 0.55, w * 0.45, h * 0.45);
      } else if (kind === 'bath:free') {
        const long = Math.max(w, h), short = Math.min(w, h);
        if (h > w) ctx.rotate(Math.PI / 2);
        rect(-long / 2, -short / 2, long, short, short / 2);
        rect(-long / 2 + 0.07, -short / 2 + 0.07, long - 0.14, short - 0.14, short / 2);
      } else if (kind === 'shower:corner') {
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.3);
        ctx.quadraticCurveTo(x + w, y + h, x + w * 0.3, y + h); ctx.lineTo(x, y + h);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        oval(x + w * 0.35, y + h * 0.35, Math.min(w, h) * 0.07, Math.min(w, h) * 0.07);
      } else if (kind === 'stairs:u') {
        rect(x, y, w, h);
        const landing = Math.min(w * 0.35, h / 2), run = w - landing;
        stroke([x + run, y], [x + run, y + h]);
        stroke([x, 0], [x + run, 0]);
        for (let sx = x + 0.28; sx < x + run - 0.05; sx += 0.28) stroke([sx, y], [sx, y + h]);
        stroke([x + 0.15, h * 0.25], [x + run + landing / 2, h * 0.25], [x + run + landing / 2, -h * 0.25], [x + 0.15, -h * 0.25]);
        stroke([x + 0.32, -h * 0.25 - 0.1], [x + 0.15, -h * 0.25], [x + 0.32, -h * 0.25 + 0.1]);
      } else if (kind === 'stairs:spiral') {
        oval(0, 0, w / 2, h / 2);
        for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; stroke([0, 0], [(Math.cos(a) * w) / 2, (Math.sin(a) * h) / 2]); }
        oval(0, 0, w * 0.1, h * 0.1);
      } else if (el.type === 'chair') {
        rect(x, y, w, h, w * 0.2); stroke([x, y + h * 0.22], [x + w, y + h * 0.22]);
      } else if (el.type === 'plant') {
        oval(0, 0, w / 2, h / 2);
        for (let i = 0; i < 7; i++) { const a = (i * Math.PI * 2) / 7; stroke([0, 0], [Math.cos(a) * w * 0.42, Math.sin(a) * h * 0.42]); }
      } else if (el.type === 'tv') {
        rect(x, y, w, h, 0.03);
        ctx.lineWidth = line * 3; stroke([x + w * 0.12, y + h * 0.3], [x + w * 0.88, y + h * 0.3]);
      } else return false;
      return true;
    }

    // Long-axis symbols: draw as if the long side is horizontal.
    const turn = ['bed', 'sofa', 'bath', 'toilet', 'stairs', 'counter', 'wardrobe'].includes(el.type)
      && (el.type === 'bed' || el.type === 'toilet' ? w > h : h > w);
    let W = w, H = h;
    if (turn) { ctx.rotate(Math.PI / 2); W = h; H = w; }
    const X = -W / 2, Y = -H / 2;

    switch (el.type) {
      case 'column':
        ctx.fillStyle = INK;
        if (el.round) oval(0, 0, w / 2, h / 2); else rect(x, y, w, h);
        break;
      case 'table':
        if (el.round) { oval(0, 0, w / 2, h / 2); oval(0, 0, w / 2 - Math.min(0.06, w / 8), h / 2 - Math.min(0.06, h / 8)); }
        else {
          const i = Math.min(0.08, w / 8, h / 8);
          rect(x, y, w, h, 0.04); rect(x + i, y + i, w - 2 * i, h - 2 * i, 0.02);
        }
        break;
      case 'bed': {
        rect(X, Y, W, H, 0.05);
        const pillows = W > 1.2 ? 2 : 1, gap = W * 0.06;
        const pw = (W - gap * (pillows + 1)) / pillows;
        for (let i = 0; i < pillows; i++) rect(X + gap + i * (pw + gap), Y + H * 0.05, pw, H * 0.18, 0.08);
        ctx.beginPath(); ctx.moveTo(X, Y + H * 0.32); ctx.lineTo(X + W, Y + H * 0.32); ctx.stroke();
        if (el.style === 'bunk') { // a ladder down one side
          stroke([X + W * 0.72, Y + H * 0.5], [X + W * 0.72, Y + H * 0.95]);
          stroke([X + W * 0.92, Y + H * 0.5], [X + W * 0.92, Y + H * 0.95]);
          for (let t = 0.55; t < 0.95; t += 0.1) stroke([X + W * 0.72, Y + H * t], [X + W * 0.92, Y + H * t]);
        }
        break;
      }
      case 'sofa': {
        const arm = Math.min(W * 0.12, 0.2), back = H * 0.28;
        rect(X, Y, W, H, 0.1);
        rect(X, Y, W, back, 0.06); rect(X, Y, arm, H, 0.06); rect(X + W - arm, Y, arm, H, 0.06);
        const seats = Math.max(1, Math.round((W - 2 * arm) / 0.65));
        for (let i = 1; i < seats; i++) {
          const sx = X + arm + ((W - 2 * arm) / seats) * i;
          ctx.beginPath(); ctx.moveTo(sx, Y + back); ctx.lineTo(sx, Y + H); ctx.stroke();
        }
        break;
      }
      case 'toilet':
        rect(X + W * 0.05, Y, W * 0.9, H * 0.28, 0.03);
        oval(0, Y + H * 0.64, W * 0.4, H * 0.35);
        break;
      case 'sink':
        rect(x, y, w, h, 0.05); oval(0, h * 0.05, w * 0.32, h * 0.3);
        break;
      case 'bath':
        rect(X, Y, W, H, 0.06); rect(X + H * 0.1, Y + H * 0.1, W - H * 0.2, H * 0.8, H * 0.4);
        oval(X + W * 0.82, 0, H * 0.05, H * 0.05);
        break;
      case 'shower':
        rect(x, y, w, h);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
        oval(0, 0, Math.min(w, h) * 0.08, Math.min(w, h) * 0.08);
        break;
      case 'wardrobe':
        rect(X, Y, W, H);
        ctx.beginPath(); ctx.moveTo(X, 0); ctx.lineTo(X + W, 0);
        for (let sx = X + 0.15; sx < X + W - 0.05; sx += 0.18) { ctx.moveTo(sx - 0.05, -H * 0.32); ctx.lineTo(sx + 0.05, H * 0.32); }
        ctx.stroke();
        break;
      case 'counter':
        rect(X, Y, W, H);
        ctx.beginPath(); ctx.moveTo(X, Y + H * 0.85); ctx.lineTo(X + W, Y + H * 0.85); ctx.stroke();
        break;
      case 'stove':
        rect(x, y, w, h, 0.03);
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) oval(sx * w * 0.23, sy * h * 0.23, w * 0.15, h * 0.15);
        break;
      case 'fridge':
        rect(x, y, w, h, 0.03);
        ctx.beginPath(); ctx.moveTo(x, y + h * 0.82); ctx.lineTo(x + w, y + h * 0.82);
        ctx.moveTo(x, y); ctx.lineTo(x + w, y + h * 0.82); ctx.stroke();
        break;
      case 'lift':
        rect(x, y, w, h);
        rect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8);
        ctx.beginPath(); ctx.moveTo(x + w * 0.1, y + h * 0.1); ctx.lineTo(x + w * 0.9, y + h * 0.9);
        ctx.moveTo(x + w * 0.9, y + h * 0.1); ctx.lineTo(x + w * 0.1, y + h * 0.9); ctx.stroke();
        break;
      case 'stairs': {
        rect(X, Y, W, H);
        const treads = Math.max(3, Math.round(W / 0.28));
        ctx.beginPath();
        for (let i = 1; i < treads; i++) {
          const sx = X + (W / treads) * i;
          ctx.moveTo(sx, Y); ctx.lineTo(sx, Y + H);
        }
        // direction arrow
        ctx.moveTo(X + W * 0.1, 0); ctx.lineTo(X + W * 0.9, 0);
        ctx.moveTo(X + W * 0.9 - H * 0.15, -H * 0.12); ctx.lineTo(X + W * 0.9, 0);
        ctx.lineTo(X + W * 0.9 - H * 0.15, H * 0.12);
        ctx.stroke();
        break;
      }
      default:
        rect(x, y, w, h);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.stroke();
    }
    ctx.restore();
  }

  function drawOpening(ctx, el, line, WALL) {
    const d = G.sub(el.b, el.a), width = G.len(d), u = G.unit(d), n = { x: -u.y, y: u.x };
    // clear the wall underneath
    ctx.lineCap = 'butt';
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = WALL + line * 2;
    path(ctx, [el.a, el.b]); ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 1.5;
    const jamb = (p) => path(ctx, [G.add(p, G.mul(n, WALL / 2)), G.sub(p, G.mul(n, WALL / 2))]);
    jamb(el.a); ctx.stroke(); jamb(el.b); ctx.stroke();

    if (el.type === 'opening') return;
    const side = el.side || 1, out = G.mul(n, side);
    const at = (t, k = 0) => G.add(G.add(el.a, G.mul(u, width * t)), G.mul(out, k));
    const trace = (pts, weight = 1.5) => { ctx.lineWidth = line * weight; path(ctx, pts); ctx.stroke(); };
    const swing = (hinge, radius, from, turn) => {
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.arc(hinge.x, hinge.y, radius, from, from + (Math.PI / 2) * turn, turn < 0);
      ctx.stroke();
    };
    const heading = Math.atan2(u.y, u.x);

    if (el.style === 'double') {
      trace([el.a, at(0, width / 2)], 2.5); swing(el.a, width / 2, heading, side);
      trace([el.b, at(1, width / 2)], 2.5); swing(el.b, width / 2, heading + Math.PI, -side);
      return;
    }
    if (el.style === 'pocket') {
      trace([at(0.4), at(1)], 3);
      ctx.setLineDash([line * 5, line * 4]);
      trace([at(1, WALL / 3), at(1.55, WALL / 3)]); trace([at(1, -WALL / 3), at(1.55, -WALL / 3)]);
      ctx.setLineDash([]);
      return;
    }
    if (el.style === 'bifold') {
      trace([el.a, at(0.18, width * 0.38), at(0.36)], 2.5);
      trace([el.b, at(0.82, width * 0.38), at(0.64)], 2.5);
      return;
    }
    if (el.style === 'revolving') {
      const c = at(0.5);
      ctx.lineWidth = line * 1.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, width / 2, 0, Math.PI * 2); ctx.stroke();
      for (const turn of [Math.PI / 4, -Math.PI / 4]) {
        const arm = G.mul(G.rotate(u, turn), width / 2);
        trace([G.sub(c, arm), G.add(c, arm)], 2);
      }
      return;
    }
    if (el.type === 'window' && el.style === 'casement') {
      for (const k of [-WALL / 2, WALL / 2]) trace([at(0, k), at(1, k)]);
      trace([at(0.5, -WALL / 2), at(0.5, WALL / 2)]);
      trace([el.a, at(0.35, width * 0.35)]); swing(el.a, width * 0.495, heading, side * 0.5);
      trace([el.b, at(0.65, width * 0.35)]); swing(el.b, width * 0.495, heading + Math.PI, -side * 0.5);
      return;
    }
    if (el.type === 'window' && el.style === 'sliding') {
      for (const k of [-WALL / 2, WALL / 2]) trace([at(0, k), at(1, k)]);
      trace([at(0, -WALL / 6), at(0.55, -WALL / 6)], 2.5); trace([at(0.45, WALL / 6), at(1, WALL / 6)], 2.5);
      return;
    }
    if (el.type === 'window' && el.style === 'picture') {
      for (const k of [-WALL / 2, WALL / 2]) trace([at(0, k), at(1, k)], 2.5);
      trace([el.a, el.b], 1);
      return;
    }
    if (el.type === 'window' && el.style === 'bay') {
      const depth = Math.min(0.55, width * 0.3);
      for (const [inset, deep] of [[0, depth], [0.04, depth - 0.1]]) {
        trace([at(inset), at(0.22 + inset / 2, deep), at(0.78 - inset / 2, deep), at(1 - inset)]);
      }
      return;
    }
    if (el.type === 'sliding') {
      // two panels that overlap in the middle
      for (const [from, to, k] of [[0, 0.55, -WALL / 6], [0.45, 1, WALL / 6]]) {
        path(ctx, [from, to].map((t) => G.add(G.add(el.a, G.mul(d, t)), G.mul(n, k))));
        ctx.lineWidth = line * 2.5; ctx.stroke();
      }
      return;
    }
    if (el.type === 'window') {
      for (const k of [-WALL / 2, 0, WALL / 2]) {
        path(ctx, [G.add(el.a, G.mul(n, k)), G.add(el.b, G.mul(n, k))]); ctx.stroke();
      }
      return;
    }
    const tip = G.add(el.a, G.mul(n, width * side));
    path(ctx, [el.a, tip]);
    ctx.lineWidth = line * 2.5;
    ctx.stroke();
    ctx.lineWidth = line;
    const from = Math.atan2(u.y, u.x);
    ctx.beginPath();
    ctx.arc(el.a.x, el.a.y, width, from, from + (Math.PI / 2) * side, side < 0);
    ctx.stroke();
  }

  function strokeElement(ctx, el, color, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pts = M.outline(el);
    if (el.type === 'text') {
      ctx.strokeRect(el.p.x - width * 10, el.p.y - width * 4, width * 20, width * 8);
    } else {
      path(ctx, pts, el.type === 'room' || el.type === 'image' || M.BOXED.includes(el.type));
      ctx.stroke();
    }
    ctx.restore();
  }

  /* Text is drawn in screen pixels so it stays readable at any zoom. */
  function text(ctx, view, p, value, { size = 13, color = INK, weight = 400, angle = 0, halo = true } = {}) {
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.translate(p.x * view.scale + view.x, p.y * view.scale + view.y);
    ctx.rotate(angle);
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (halo) {
      ctx.strokeStyle = 'rgba(251, 251, 248, 0.92)';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeText(value, 0, 0);
    }
    ctx.fillStyle = color;
    ctx.fillText(value, 0, 0);
    ctx.restore();
  }

  function drawDimension(ctx, view, a, b, units, away, precision, gap = WALL / 2 + 11 / view.scale) {
    const d = G.sub(b, a), l = G.len(d);
    if (l * view.scale < 56) return;
    let n = G.unit({ x: -d.y, y: d.x });
    if (away && G.dot(n, G.sub(G.mid(a, b), away)) < 0) n = G.mul(n, -1);
    let angle = Math.atan2(d.y, d.x);
    if (angle > Math.PI / 2 || angle <= -Math.PI / 2) angle += Math.PI;
    const p = G.add(G.mid(a, b), G.mul(n, gap));
    text(ctx, view, p, formatLength(l, units, precision), { size: 11, color: MUTED, angle });
  }

  /* Each wall of a room, along the face inside the room, the face outside, or both. */
  function drawRoomSizes(ctx, view, state, room, rooms) {
    const shown = state.sides || 'both', gap = 10 / view.scale;
    if (shown === 'centre') {
      const c = G.centroid(room.pts);
      room.pts.forEach((p, i) => drawDimension(ctx, view, p, room.pts[(i + 1) % room.pts.length], state.units, c, state.precision,
        (p.t || state.wallThickness || WALL) / 2 + 11 / view.scale));
      return;
    }
    const f = Walls.faces(room.pts, state.wallThickness);
    f.walls.forEach((wall, i) => {
      for (const [side, segments, sign] of [['inside', f.inner, 1], ['outside', f.outer, -1]]) {
        if (shown !== 'both' && shown !== side) continue;
        const [a, b] = segments[i];
        const away = G.mul(wall.inward, sign), p = G.add(G.mid(a, b), G.mul(away, gap));
        // a wall between two rooms has no outside
        if (side === 'outside' && rooms.some((r) => r !== room && G.pointInPolygon(p, r.pts))) continue;
        drawDimension(ctx, view, a, b, state.units, G.sub(G.mid(a, b), away), state.precision, gap);
      }
    });
  }

  /* A measurement someone placed: a thin line, a slash at each end, its length. */
  function drawMeasure(ctx, view, state, el) {
    const d = G.sub(el.b, el.a), length = G.len(d);
    if (length * view.scale < 2) return;
    const u = G.unit(d), tick = G.mul(G.rotate(u, Math.PI / 4), 7 / view.scale);
    ctx.save();
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.4 / view.scale;
    ctx.lineCap = 'round';
    path(ctx, [el.a, el.b]); ctx.stroke();
    for (const end of [el.a, el.b]) { path(ctx, [G.add(end, tick), G.sub(end, tick)]); ctx.stroke(); }
    ctx.restore();
    let angle = Math.atan2(d.y, d.x);
    if (angle > Math.PI / 2 || angle <= -Math.PI / 2) angle += Math.PI;
    const above = { x: Math.sin(angle), y: -Math.cos(angle) };
    text(ctx, view, G.add(G.mid(el.a, el.b), G.mul(above, 11 / view.scale)),
      formatLength(length, state.units, state.precision), { size: 13, weight: 600, color: ACCENT, angle });
  }

  /* An arc in a corner with the angle written beside it. */
  function drawCorner(ctx, view, p, a, b) {
    const u = G.unit(G.sub(a, p)), v = G.unit(G.sub(b, p));
    if (Math.min(G.dist(a, p), G.dist(b, p)) * view.scale < 44) return;
    const angle = Math.acos(Math.max(-1, Math.min(1, G.dot(u, v))));
    const degrees = Math.round((angle * 180) / Math.PI);
    if (degrees >= 178 || degrees <= 2) return;
    const reach = 18 / view.scale;
    ctx.save();
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.2 / view.scale;
    ctx.beginPath();
    if (degrees === 90) { // the draughting mark for a right angle
      const q = G.mul(u, reach * 0.7), s = G.mul(v, reach * 0.7);
      ctx.moveTo(p.x + q.x, p.y + q.y);
      ctx.lineTo(p.x + q.x + s.x, p.y + q.y + s.y);
      ctx.lineTo(p.x + s.x, p.y + s.y);
    } else {
      const from = Math.atan2(u.y, u.x);
      ctx.arc(p.x, p.y, reach, from, Math.atan2(v.y, v.x), G.cross(u, v) < 0);
    }
    ctx.stroke();
    ctx.restore();
    const middle = G.unit(G.add(u, v));
    text(ctx, view, G.add(p, G.mul(middle, 31 / view.scale)), `${degrees}\u00b0`, { size: 11, color: ACCENT });
  }

  function drawAngles(ctx, view, elements, usual) {
    for (const room of elements.filter((e) => e.type === 'room')) {
      // marked on the inside face, where a thick wall does not cover it
      const inner = Walls.faces(room.pts, usual).inner, n = room.pts.length;
      room.pts.forEach((p, i) => {
        const at = inner[i][0];
        drawCorner(ctx, view, at, G.add(at, G.sub(room.pts[(i + n - 1) % n], p)), G.add(at, G.sub(room.pts[(i + 1) % n], p)));
      });
    }
    // where exactly two walls meet
    const joints = new Map();
    for (const wall of elements.filter((e) => e.type === 'wall')) {
      for (const [end, other] of [[wall.a, wall.b], [wall.b, wall.a]]) {
        const key = `${Math.round(end.x * 20)},${Math.round(end.y * 20)}`;
        if (!joints.has(key)) joints.set(key, { p: end, others: [] });
        joints.get(key).others.push(other);
      }
    }
    for (const { p, others } of joints.values()) if (others.length === 2) drawCorner(ctx, view, p, others[0], others[1]);
    // a lone slanted wall says how far it leans
    for (const wall of elements.filter((e) => e.type === 'wall')) {
      const lean = Math.abs((Math.atan2(wall.b.y - wall.a.y, wall.b.x - wall.a.x) * 180) / Math.PI) % 90;
      const alone = [wall.a, wall.b].every((p) => joints.get(`${Math.round(p.x * 20)},${Math.round(p.y * 20)}`).others.length === 1);
      if (alone && lean > 0.5 && lean < 89.5) {
        const flat = Math.abs((Math.atan2(Math.abs(wall.b.y - wall.a.y), Math.abs(wall.b.x - wall.a.x)) * 180) / Math.PI);
        text(ctx, view, G.add(G.mid(wall.a, wall.b), { x: 0, y: 16 / view.scale }), `${Math.round(flat)}\u00b0`, { size: 11, color: ACCENT });
      }
    }
  }

  /* ---------- freehand ink and underlay images ---------- */

  const BRUSHES = {
    pen: { alpha: 1 },
    pencil: { alpha: 0.6 },
    marker: { alpha: 1 },
    highlighter: { alpha: 0.35, blend: 'multiply' },
  };

  function drawInk(ctx, el) {
    const brush = BRUSHES[el.brush] || BRUSHES.pen;
    const pts = el.pts;
    ctx.save();
    ctx.globalAlpha *= brush.alpha;
    if (brush.blend) ctx.globalCompositeOperation = brush.blend;
    ctx.strokeStyle = el.color;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = el.width;
    // curves through the midpoints smooth out hand jitter without moving the line
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const varies = !!el.pressure;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const next = mid(pts[i], pts[i + 1]);
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, next.x, next.y);
      if (varies) {
        ctx.lineWidth = el.width * (0.35 + 1.3 * (pts[i].p ?? 0.5));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(next.x, next.y);
      }
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    ctx.restore();
  }

  const pictures = new Map();
  /* Called when a picture finishes decoding, so the page can repaint. */
  let onPicture = () => {};
  const setPictureListener = (fn) => { onPicture = fn; };

  function drawImage(ctx, el, images) {
    const src = images && images[el.src];
    if (!src) return;
    let picture = pictures.get(el.src);
    if (!picture) {
      picture = new Image();
      picture.onload = () => onPicture();
      picture.src = src;
      pictures.set(el.src, picture);
    }
    if (!picture.complete || !picture.naturalWidth) return;
    ctx.save();
    ctx.translate(el.c.x, el.c.y);
    ctx.rotate(el.angle);
    if (el.flip) ctx.scale(-1, 1);
    ctx.drawImage(picture, -el.w / 2, -el.h / 2, el.w, el.h);
    ctx.restore();
  }

  function drawScene(ctx, state, view, width, height, opts = {}) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.x, view.dpr * view.y);
    if (opts.grid !== false) drawGrid(ctx, view, width, height, state);
    for (const layer of state.layers) {
      if (!layer.visible) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      drawElements(ctx, state, view, state.elements.filter((e) => e.layer === layer.id));
      ctx.restore();
    }
  }

  function drawElements(ctx, state, view, elements) {
    const line = 1 / view.scale;
    const of = (...types) => elements.filter((e) => types.includes(e.type));

    for (const el of of('image')) drawImage(ctx, el, state.images);

    for (const el of of('room')) { path(ctx, el.pts, true); ctx.fillStyle = ROOM_FILL; ctx.fill(); }

    const usual = state.wallThickness || WALL;
    ctx.fillStyle = INK;
    for (const el of of('room')) { // the solid between the two faces, so each wall can differ
      const f = Walls.faces(el.pts, usual);
      ctx.beginPath();
      for (const face of [Walls.ring(f.outer), Walls.ring(f.inner)]) {
        face.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
    ctx.strokeStyle = INK;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    for (const el of of('wall', 'curve')) {
      ctx.lineWidth = el.thick || usual;
      path(ctx, M.outline(el));
      ctx.stroke();
    }

    for (const el of of('door', 'sliding', 'opening', 'window')) {
      drawOpening(ctx, el, line, Walls.thicknessAt(state.elements, G.mid(el.a, el.b), usual));
    }

    ctx.strokeStyle = INK;
    ctx.lineJoin = 'miter';
    for (const el of of(...M.BOXED)) { ctx.strokeStyle = INK; drawSymbol(ctx, el, line); }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const el of of('sketch')) {
      ctx.strokeStyle = MUTED; ctx.lineWidth = line * 2;
      path(ctx, el.pts); ctx.stroke();
    }

    for (const el of of('ink')) drawInk(ctx, el);

    if (state.showDimensions) {
      drawAngles(ctx, view, elements, usual);
      for (const el of of('wall')) {
        drawDimension(ctx, view, el.a, el.b, state.units, null, state.precision, (el.thick || usual) / 2 + 11 / view.scale);
      }
      // door and window widths sit a line further out, clear of the wall sizes
      for (const el of of('door', 'sliding', 'opening', 'window')) {
        const t = Walls.thicknessAt(state.elements, G.mid(el.a, el.b), usual);
        drawDimension(ctx, view, el.a, el.b, state.units, null, state.precision, t / 2 + 25 / view.scale);
      }
      const rooms = state.elements.filter((e) => e.type === 'room');
      for (const el of of('room')) drawRoomSizes(ctx, view, state, el, rooms);
    }

    for (const el of of('measure')) drawMeasure(ctx, view, state, el);

    for (const el of elements) {
      if (el.type === 'text') {
        text(ctx, view, el.p, el.text, { size: 14, weight: 600 });
      } else if (el.type === 'room') {
        const c = G.centroid(el.pts);
        if (el.label) text(ctx, view, c, el.label, { size: 15, weight: 600 });
        if (state.showDimensions) {
          const written = state.elements.filter((e) => e.on === el.id).flatMap((e) => e.pts);
          const below = written.length ? Math.max(c.y, Math.max(...written.map((p) => p.y)) + 12 / view.scale)
            : c.y + (el.label ? 19 / view.scale : 0);
          text(ctx, view, { x: c.x, y: below },
            formatArea(state.sides === 'centre' ? G.polygonArea(el.pts) : Walls.insideArea(el.pts, state.wallThickness), state.units),
            { size: 12, color: MUTED });
        }
      } else if (el.label && M.KEYWORDS[el.label.toLowerCase()] !== el.type) {
        // "sofa" written on a sofa symbol adds nothing
        text(ctx, view, M.center(el), el.label, { size: 12, weight: 600 });
      }
    }
  }

  root.Render = {
    drawScene, drawRulers, drawMeasure, drawInk, setPictureListener, strokeElement, path, formatLength, formatArea,
    ACCENT, DANGER, INK, MUTED, WALL,
  };
})(this);
