/* Draws the plan onto a canvas. The same code serves the screen and PNG export. */
(function (root) {
  'use strict';
  const G = root.Geo, M = root.Model;

  const INK = '#1c2326', PAPER = '#fbfbf8', GRID_MINOR = '#e9ebe6', GRID_MAJOR = '#d6d9d2';
  const ACCENT = '#0b63ce', DANGER = '#b3261e', MUTED = '#59646a', ROOM_FILL = 'rgba(70, 110, 120, 0.07)';
  const WALL = 0.15;
  const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

  const formatLength = (m, units) => {
    if (units !== 'ft') return `${m.toFixed(2)} m`;
    const inches = Math.round(m / 0.0254);
    return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
  };
  const formatArea = (m2, units) =>
    units === 'ft' ? `${Math.round(m2 * 10.7639)} sq ft` : `${m2.toFixed(1)} m²`;

  function path(ctx, pts, closed) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (closed) ctx.closePath();
  }

  function drawGrid(ctx, view, width, height) {
    const step = view.scale < 22 ? 1 : 0.5;
    const x0 = -view.x / view.scale, y0 = -view.y / view.scale;
    const x1 = x0 + width / view.scale, y1 = y0 + height / view.scale;
    ctx.lineWidth = 1 / view.scale;
    for (const [major, color] of [[false, GRID_MINOR], [true, GRID_MAJOR]]) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = Math.floor(x0 / step); i <= Math.ceil(x1 / step); i++) {
        const x = i * step;
        if ((Math.abs(x - Math.round(x)) < 1e-6) !== major) continue;
        ctx.moveTo(x, y0); ctx.lineTo(x, y1);
      }
      for (let i = Math.floor(y0 / step); i <= Math.ceil(y1 / step); i++) {
        const y = i * step;
        if ((Math.abs(y - Math.round(y)) < 1e-6) !== major) continue;
        ctx.moveTo(x0, y); ctx.lineTo(x1, y);
      }
      ctx.stroke();
    }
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

    if (styledSymbol()) { ctx.restore(); return; }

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

  function drawOpening(ctx, el, line) {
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

  function drawDimension(ctx, view, a, b, units, away) {
    const d = G.sub(b, a), l = G.len(d);
    if (l * view.scale < 56) return;
    let n = G.unit({ x: -d.y, y: d.x });
    if (away && G.dot(n, G.sub(G.mid(a, b), away)) < 0) n = G.mul(n, -1);
    let angle = Math.atan2(d.y, d.x);
    if (angle > Math.PI / 2 || angle <= -Math.PI / 2) angle += Math.PI;
    const p = G.add(G.mid(a, b), G.mul(n, WALL / 2 + 11 / view.scale));
    text(ctx, view, p, formatLength(l, units), { size: 11, color: MUTED, angle });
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
    if (opts.grid !== false) drawGrid(ctx, view, width, height);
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

    ctx.strokeStyle = INK;
    ctx.lineWidth = WALL;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    for (const el of of('room', 'wall', 'curve')) {
      path(ctx, M.outline(el), el.type === 'room');
      ctx.stroke();
    }

    for (const el of of('door', 'sliding', 'opening', 'window')) drawOpening(ctx, el, line);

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
      for (const el of of(...M.LINEAR)) drawDimension(ctx, view, el.a, el.b, state.units);
      for (const el of of('room')) {
        const c = G.centroid(el.pts);
        el.pts.forEach((p, i) => drawDimension(ctx, view, p, el.pts[(i + 1) % el.pts.length], state.units, c));
      }
    }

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
            formatArea(G.polygonArea(el.pts), state.units), { size: 12, color: MUTED });
        }
      } else if (el.label && M.KEYWORDS[el.label.toLowerCase()] !== el.type) {
        // "sofa" written on a sofa symbol adds nothing
        text(ctx, view, M.center(el), el.label, { size: 12, weight: 600 });
      }
    }
  }

  root.Render = {
    drawScene, drawInk, setPictureListener, strokeElement, path, formatLength, formatArea,
    ACCENT, DANGER, INK, MUTED, WALL,
  };
})(this);
