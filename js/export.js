/* Vector exports. A stand-in for the canvas records what the renderer draws, and
   that recording is written out as SVG, PDF or DXF. Nothing leaves the device. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const IDENTITY = [1, 0, 0, 1, 0, 0];
  const times = ([a, b, c, d, e, f], [g, h, i, j, k, l]) =>
    [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
  const apply = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];
  const grown = ([a, b, c, d]) => Math.sqrt(Math.abs(a * d - b * c)); // how much lengths are scaled
  const num = (v) => String(Math.round(v * 1000) / 1000);

  /* '#rgb', '#rrggbb', '#rrggbbaa', 'rgb()' and 'rgba()' as [r, g, b, a], 0 to 1. */
  function color(value) {
    const text = String(value).trim();
    if (text[0] === '#') {
      const hex = text.length === 4 ? [...text.slice(1)].map((c) => c + c).join('') : text.slice(1);
      const part = (i) => parseInt(hex.slice(i, i + 2), 16) / 255;
      return [part(0), part(2), part(4), hex.length === 8 ? part(6) : 1];
    }
    const found = text.match(/[\d.]+/g);
    if (!found) return [0, 0, 0, 1];
    const [r, g, b, a = 1] = found.map(Number);
    return [r / 255, g / 255, b / 255, a];
  }
  const hexOf = ([r, g, b]) => `#${[r, g, b].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;

  /* The part of CanvasRenderingContext2D the renderer uses. Every point is stored
     already transformed, so the writers only deal in moves, lines and cubics. */
  function recorder(width, height, measure) {
    const out = [];
    const fresh = () => ({ m: IDENTITY, fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt',
      lineJoin: 'miter', globalAlpha: 1, globalCompositeOperation: 'source-over', font: '10px sans-serif',
      textAlign: 'start', textBaseline: 'alphabetic', dash: [] });
    const stack = [];
    let path = [], at = null;

    const ctx = { ...fresh(), canvas: { width, height }, shapes: out };
    const save = () => { const s = {}; for (const key of Object.keys(fresh())) s[key] = ctx[key]; return s; };
    const point = (x, y) => apply(ctx.m, x, y);
    const move = (x, y) => { path.push(['M', ...point(x, y)]); at = [x, y]; };
    const line = (x, y) => { if (!at) return move(x, y); path.push(['L', ...point(x, y)]); at = [x, y]; };
    const cubic = (ax, ay, bx, by, x, y) => {
      if (!at) move(ax, ay);
      path.push(['C', ...point(ax, ay), ...point(bx, by), ...point(x, y)]);
      at = [x, y];
    };
    const close = () => { if (path.length) path.push(['Z']); };

    function ellipse(cx, cy, rx, ry, turn, from, to, anticlockwise) {
      let sweep = to - from;
      if (!anticlockwise) sweep = sweep >= TAU ? TAU : ((sweep % TAU) + TAU) % TAU;
      else sweep = sweep <= -TAU ? -TAU : -((((-sweep) % TAU) + TAU) % TAU);
      const cos = Math.cos(turn), sin = Math.sin(turn);
      const on = (x, y) => [cx + x * cos - y * sin, cy + x * sin + y * cos];
      const parts = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
      const step = sweep / parts, k = (4 / 3) * Math.tan(step / 4);
      const start = on(rx * Math.cos(from), ry * Math.sin(from));
      line(...start);
      for (let i = 0; i < parts; i++) {
        const a = from + i * step, b = a + step;
        cubic(...on(rx * (Math.cos(a) - k * Math.sin(a)), ry * (Math.sin(a) + k * Math.cos(a))),
          ...on(rx * (Math.cos(b) + k * Math.sin(b)), ry * (Math.sin(b) - k * Math.cos(b))),
          ...on(rx * Math.cos(b), ry * Math.sin(b)));
      }
    }

    function roundRect(x, y, w, h, radii = 0) {
      const list = Array.isArray(radii) ? radii : [radii];
      const [tl, tr = tl, br = tl, bl = tr] = list.map((r) => Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)));
      const corner = (cx, cy, r, from) => { if (r > 0) ellipse(cx, cy, r, r, 0, from, from + Math.PI / 2, false); };
      move(x + tl, y);
      line(x + w - tr, y); corner(x + w - tr, y + tr, tr, -Math.PI / 2);
      line(x + w, y + h - br); corner(x + w - br, y + h - br, br, 0);
      line(x + bl, y + h); corner(x + bl, y + h - bl, bl, Math.PI / 2);
      line(x, y + tl); corner(x + tl, y + tl, tl, Math.PI);
      close();
      at = null;
    }

    const painted = (kind, segments, extra = {}) => {
      const style = color(kind === 'fill' ? ctx.fillStyle : ctx.strokeStyle);
      const alpha = style[3] * ctx.globalAlpha;
      if (alpha <= 0.001 || !segments.length) return;
      const wide = grown(ctx.m);
      out.push({ kind, segments, color: style.slice(0, 3), alpha, blend: ctx.globalCompositeOperation === 'multiply' ? 'multiply' : '',
        ...(kind === 'stroke' ? { width: ctx.lineWidth * wide, cap: ctx.lineCap, join: ctx.lineJoin, dash: ctx.dash.map((d) => d * wide) } : {}),
        ...extra });
    };
    const rectPath = (x, y, w, h) => [['M', ...point(x, y)], ['L', ...point(x + w, y)], ['L', ...point(x + w, y + h)], ['L', ...point(x, y + h)], ['Z']];

    const words = (value, x, y, stroked) => {
      const found = /^\s*(\d{3}|bold)?\s*([\d.]+)px/.exec(ctx.font) || [0, 400, 10];
      const size = Number(found[2]), bold = found[1] === 'bold' || Number(found[1]) >= 600;
      const wide = measure ? measure(String(value), size, bold) : String(value).length * size * 0.55;
      const dx = ctx.textAlign === 'center' ? -wide / 2 : ctx.textAlign === 'right' || ctx.textAlign === 'end' ? -wide : 0;
      const dy = ctx.textBaseline === 'middle' ? size * 0.35 : ctx.textBaseline === 'top' ? size * 0.8 : 0;
      const style = color(stroked ? ctx.strokeStyle : ctx.fillStyle);
      out.push({ kind: 'text', text: String(value), m: times(ctx.m, [1, 0, 0, 1, x + dx, y + dy]), size, bold, wide,
        color: style.slice(0, 3), alpha: style[3] * ctx.globalAlpha, ...(stroked ? { outline: ctx.lineWidth } : {}) });
    };

    return Object.assign(ctx, {
      m: IDENTITY, dash: [],
      save() { stack.push(save()); },
      restore() { Object.assign(ctx, stack.pop() || {}); },
      setTransform(a, b, c, d, e, f) { ctx.m = [a, b, c, d, e, f]; },
      translate(x, y) { ctx.m = times(ctx.m, [1, 0, 0, 1, x, y]); },
      scale(x, y) { ctx.m = times(ctx.m, [x, 0, 0, y, 0, 0]); },
      rotate(a) { ctx.m = times(ctx.m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); },
      setLineDash(dash) { ctx.dash = dash.slice(); },
      beginPath() { path = []; at = null; },
      closePath: close,
      moveTo: move,
      lineTo: line,
      bezierCurveTo: cubic,
      quadraticCurveTo(qx, qy, x, y) {
        if (!at) move(qx, qy);
        const [px, py] = at;
        cubic(px + (2 / 3) * (qx - px), py + (2 / 3) * (qy - py), x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), x, y);
      },
      ellipse,
      arc(cx, cy, r, from, to, anticlockwise) { ellipse(cx, cy, r, r, 0, from, to, anticlockwise); },
      rect(x, y, w, h) { roundRect(x, y, w, h, 0); },
      roundRect,
      fill(rule) { painted('fill', path.slice(), rule === 'evenodd' ? { evenodd: true } : {}); },
      stroke() { painted('stroke', path.slice()); },
      fillRect(x, y, w, h) { painted('fill', rectPath(x, y, w, h)); },
      strokeRect(x, y, w, h) { painted('stroke', rectPath(x, y, w, h)); },
      fillText(value, x, y) { words(value, x, y, false); },
      strokeText(value, x, y) { words(value, x, y, true); },
      drawImage(picture, x, y, w, h) {
        out.push({ kind: 'image', picture, m: times(ctx.m, [w, 0, 0, h, x, y]), alpha: ctx.globalAlpha });
      },
      beginGroup(name) { out.push({ kind: 'group', name: String(name) }); },
      endGroup() { out.push({ kind: 'end' }); },
    });
  }

  /* ---------- SVG ---------- */

  const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const pathData = (segments) => segments.map(([kind, ...v]) => kind + v.map(num).join(' ')).join('');

  /* Each item is its own named group, so it can be picked up and edited. */
  function svg(shapes, width, height, imageSource = (p) => p.src) {
    const body = shapes.map((s) => {
      if (s.kind === 'group') return `<g id="${escape(s.name.replace(/\s+/g, '-'))}">`;
      if (s.kind === 'end') return '</g>';
      const see = s.alpha < 0.999 ? ` opacity="${num(s.alpha)}"` : '';
      if (s.kind === 'image') {
        return `<image width="1" height="1" preserveAspectRatio="none" transform="matrix(${s.m.map(num).join(' ')})" href="${escape(imageSource(s.picture))}"${see}/>`;
      }
      if (s.kind === 'text') {
        const paint = s.outline ? `fill="none" stroke="${hexOf(s.color)}" stroke-width="${num(s.outline)}" stroke-linejoin="round"` : `fill="${hexOf(s.color)}"`;
        return `<text transform="matrix(${s.m.map(num).join(' ')})" font-family="Helvetica, Arial, sans-serif" font-size="${num(s.size)}"${s.bold ? ' font-weight="bold"' : ''} textLength="${num(s.wide)}" lengthAdjust="spacingAndGlyphs" ${paint}${see}>${escape(s.text)}</text>`;
      }
      const blend = s.blend ? ' style="mix-blend-mode:multiply"' : '';
      if (s.kind === 'fill') return `<path d="${pathData(s.segments)}" fill="${hexOf(s.color)}"${s.evenodd ? ' fill-rule="evenodd"' : ''}${see}${blend}/>`;
      return `<path d="${pathData(s.segments)}" fill="none" stroke="${hexOf(s.color)}" stroke-width="${num(s.width)}" stroke-linecap="${s.cap}" stroke-linejoin="${s.join}"${s.dash.length ? ` stroke-dasharray="${s.dash.map(num).join(' ')}"` : ''}${see}${blend}/>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}">\n${body.join('\n')}\n</svg>\n`;
  }

  /* ---------- PDF ---------- */

  /* Characters the built-in PDF fonts hold outside plain ASCII and Latin-1. */
  const WIN = { '′': "'", '″': '"', '’': '\x92', '‘': '\x91', '“': '\x93', '”': '\x94', '–': '\x96', '—': '\x97', '…': '\x85', '•': '\x95', '€': '\x80', '−': '-' };
  const pdfText = (s) => [...String(s)].map((c) => WIN[c] || (c.charCodeAt(0) < 256 ? c : '?')).join('').replace(/[\\()]/g, '\\$&').replace(/[\r\n]/g, ' ');

  const CAPS = { butt: 0, round: 1, square: 2 };
  const JOINS = { miter: 0, round: 1, bevel: 2 };

  /* One page, `width` by `height` points. `place` maps the recording onto it.
     `jpeg(picture)` returns {data, w, h} with data as a string of bytes. */
  function pdf(shapes, { width, height, place = IDENTITY, jpeg, notes = [] }) {
    const states = new Map(), images = new Map();
    const state = (alpha, blend) => {
      const key = `${num(alpha)}|${blend}`;
      if (!states.has(key)) states.set(key, { name: `G${states.size}`, alpha, blend });
      return `/${states.get(key).name} gs`;
    };
    const rgb = (c) => c.map(num).join(' ');
    const outline = (segments) => segments.map(([kind, ...v]) => (kind === 'Z' ? 'h'
      : `${v.map(num).join(' ')} ${kind === 'M' ? 'm' : kind === 'L' ? 'l' : 'c'}`)).join('\n');
    const write = (s) => {
      if (s.kind === 'group' || s.kind === 'end') return '';
      if (s.kind === 'image') {
        const found = jpeg && jpeg(s.picture);
        if (!found) return '';
        if (!images.has(s.picture)) images.set(s.picture, { name: `I${images.size}`, ...found });
        const [a, b, c, d, e, f] = s.m; // a unit square, drawn top row first
        return `q ${state(s.alpha, '')} ${[a, b, -c, -d, e + c, f + d].map(num).join(' ')} cm /${images.get(s.picture).name} Do Q`;
      }
      if (s.kind === 'text') {
        const [a, b, c, d, e, f] = s.m;
        const paint = s.outline ? `${rgb(s.color)} RG ${num(s.outline)} w 1 j 1 Tr` : `${rgb(s.color)} rg 0 Tr`;
        return `q ${state(s.alpha, '')} ${paint} BT /${s.bold ? 'F2' : 'F1'} ${num(s.size)} Tf ${[a, b, -c, -d, e, f].map(num).join(' ')} Tm (${pdfText(s.text)}) Tj ET Q`;
      }
      const head = `q ${state(s.alpha, s.blend)}`;
      if (s.kind === 'fill') return `${head} ${rgb(s.color)} rg\n${outline(s.segments)}\n${s.evenodd ? 'f*' : 'f'} Q`;
      return `${head} ${rgb(s.color)} RG ${num(s.width)} w ${CAPS[s.cap] || 0} J ${JOINS[s.join] || 0} j [${s.dash.map(num).join(' ')}] 0 d\n${outline(s.segments)}\nS Q`;
    };

    const body = shapes.map(write).filter(Boolean);
    const footer = notes.map(({ text, x, y, size = 9 }) => `BT 0.1 0.13 0.15 rg 0 Tr /F1 ${size} Tf 1 0 0 -1 ${num(x)} ${num(y)} Tm (${pdfText(text)}) Tj ET`);
    const content = [`q 1 0 0 -1 0 ${num(height)} cm`, `q ${place.map(num).join(' ')} cm`, ...body, 'Q', ...footer, 'Q'].join('\n');

    const objects = [];
    const add = (text) => { objects.push(text); return objects.length; };
    const stream = (dict, data) => `<< ${dict} /Length ${data.length} >>\nstream\n${data}\nendstream`;
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    add(''); // the page, filled in once its resources are numbered
    const contents = add(stream('', content));
    const font = (base) => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`);
    const f1 = font('Helvetica'), f2 = font('Helvetica-Bold');
    const gs = [...states.values()].map((s) => `/${s.name} << /ca ${num(s.alpha)} /CA ${num(s.alpha)}${s.blend ? ' /BM /Multiply' : ''} >>`);
    const xobjects = [...images.values()].map((i) => `/${i.name} ${add(stream(
      `/Type /XObject /Subtype /Image /Width ${i.w} /Height ${i.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, i.data))} 0 R`);
    objects[2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(width)} ${num(height)}] /Contents ${contents} 0 R /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /ExtGState << ${gs.join(' ')} >> /XObject << ${xobjects.join(' ')} >> >> >>`;

    let file = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const offsets = objects.map((text, i) => {
      const at = file.length;
      file += `${i + 1} 0 obj\n${text}\nendobj\n`;
      return at;
    });
    const table = file.length;
    file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
    file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`;
    return Uint8Array.from(file, (c) => c.charCodeAt(0) & 255);
  }

  /* ---------- DXF (the R12 text form, which any CAD program opens) ---------- */

  /* Recorded outlines as runs of points, curves broken into short straight pieces. */
  function polylines(segments, pieces = 16) {
    const runs = [];
    let run = null, start = null;
    for (const [kind, ...v] of segments) {
      if (kind === 'M') { start = [v[0], v[1]]; run = { points: [start], closed: false }; runs.push(run); continue; }
      if (!run) continue;
      if (kind === 'Z') { run.closed = true; run = { points: [start], closed: false }; runs.push(run); continue; }
      if (kind === 'L') { run.points.push([v[0], v[1]]); continue; }
      const [px, py] = run.points[run.points.length - 1];
      const [ax, ay, bx, by, x, y] = v;
      for (let i = 1; i <= pieces; i++) {
        const t = i / pieces, u = 1 - t;
        run.points.push([u * u * u * px + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x,
          u * u * u * py + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y]);
      }
    }
    return runs.filter((r) => r.points.length > 1);
  }

  const dxfName = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'ITEM';
  const dxfText = (s) => String(s).replace(/′/g, "'").replace(/″/g, '"').replace(/°/g, '%%d').replace(/[\r\n]/g, ' ')
    .replace(/[^\x20-\x7e]/g, (c) => `\\U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`);

  /* Entities are {line: [p, q]}, {run: {points, closed}}, {text, at, height, angle}
     or {insert: block, at, angle, mirrored}, each with a `layer`. Points are [x, y]
     with y downwards, as on screen; DXF counts y upwards. */
  function dxf({ layers, blocks, entities, unit }) {
    const out = [];
    const put = (...pairs) => { for (let i = 0; i < pairs.length; i += 2) out.push(pairs[i], pairs[i + 1]); };
    const xy = (x, y, base = 10) => put(base, num(x * unit), base + 10, num(-y * unit), base + 20, 0);
    const entity = (e) => {
      const layer = e.layer || '0';
      if (e.line) { put(0, 'LINE', 8, layer); xy(...e.line[0]); xy(...e.line[1], 11); return; }
      if (e.run) {
        put(0, 'POLYLINE', 8, layer, 66, 1, 70, e.run.closed ? 1 : 0, 10, 0, 20, 0, 30, 0);
        for (const p of e.run.points) { put(0, 'VERTEX', 8, layer); xy(...p); }
        put(0, 'SEQEND', 8, layer);
        return;
      }
      if (e.insert) {
        put(0, 'INSERT', 8, layer, 2, e.insert);
        xy(...e.at);
        put(41, e.mirrored ? -1 : 1, 42, 1, 43, 1, 50, num(e.angle || 0));
        return;
      }
      put(0, 'TEXT', 8, layer);
      xy(...e.at);
      put(40, num(e.height * unit), 1, dxfText(e.text), 50, num(e.angle || 0));
    };

    put(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, unit > 100 ? 4 : 1, 0, 'ENDSEC');
    put(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, layers.length);
    for (const [name, aci] of layers) put(0, 'LAYER', 2, name, 70, 0, 62, aci, 6, 'CONTINUOUS');
    put(0, 'ENDTAB', 0, 'ENDSEC');
    put(0, 'SECTION', 2, 'BLOCKS');
    for (const block of blocks) {
      put(0, 'BLOCK', 8, '0', 2, block.name, 70, 0, 10, 0, 20, 0, 30, 0, 3, block.name);
      block.entities.forEach(entity);
      put(0, 'ENDBLK', 8, '0');
    }
    put(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    entities.forEach(entity);
    put(0, 'ENDSEC', 0, 'EOF');
    return `${out.join('\r\n')}\r\n`;
  }

  const Export = { recorder, svg, pdf, dxf, polylines, color, dxfName };

  if (typeof module !== 'undefined' && module.exports) module.exports = Export;
  else root.Export = Export;
})(this);
