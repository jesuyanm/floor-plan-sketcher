/* Changing the lines of one item. It happens in a window of its own, opened on
   purpose, so tapping and dragging on the plan can never reshape anything.

   An item's own lines are kept as fractions of its box (-0.5 to 0.5), so they
   still follow when it is resized:
     { d: [['M', x, y], ['L', x, y], ['C', ax, ay, bx, by, x, y], ['Z']], fill, pen, dash }
   or lettering: { text, x, y, size }. */
(function (root) {
  'use strict';
  const SCALE = 1000, LINE = 0.01;
  const round = (v) => Math.round(v * 10000) / 10000;
  const copy = (lines) => JSON.parse(JSON.stringify(lines));

  /* What the renderer draws for this item, as editable lines. */
  function capture(el, paint, recorder, measure) {
    const take = recorder(1, 1, measure);
    take.scale(SCALE, SCALE);
    paint(take, { ...el, c: { x: 0, y: 0 }, angle: 0, flip: false, fill: undefined, lines: undefined }, LINE);
    const nx = (v) => round(v / SCALE / el.w), ny = (v) => round(v / SCALE / el.h);
    const lines = [];
    let last = null, outline = '';
    for (const s of take.shapes) {
      if (s.kind === 'text') {
        const [a, b, c, d, e, f] = s.m, mx = s.wide / 2, my = -s.size * 0.35;
        lines.push({ text: s.text, x: nx(a * mx + c * my + e), y: ny(b * mx + d * my + f),
          size: round((s.size * Math.hypot(a, b)) / SCALE / Math.min(el.w, el.h)) });
        last = null;
        continue;
      }
      if (s.kind !== 'fill' && s.kind !== 'stroke') continue;
      const d = s.segments.map(([k, ...v]) => [k, ...v.map((n, i) => (i % 2 ? ny(n) : nx(n)))]);
      if (!d.some((seg) => seg[0] === 'L' || seg[0] === 'C')) continue;
      const key = JSON.stringify(d);
      if (!last || key !== outline) {
        last = { d, fill: null, pen: 0, dash: false };
        outline = key;
        lines.push(last);
      }
      if (s.kind === 'fill') last.fill = s.color[0] + s.color[1] + s.color[2] < 0.6 ? 'ink' : 'paper';
      else {
        last.pen = round(s.width / (LINE * 1.5 * SCALE));
        last.dash = s.dash.length > 0;
      }
    }
    return lines;
  }

  /* The points a line can be taken hold of by, with their segment and position. */
  function anchors(line) {
    const out = [];
    (line.d || []).forEach((seg, i) => {
      if (seg[0] === 'Z') return;
      const at = seg.length - 2;
      out.push({ segment: i, x: seg[at], y: seg[at + 1] });
    });
    return out;
  }

  /* Move the anchor at (x, y), and any other sitting on it, with the curve handles beside it. */
  function movePoint(line, x, y, dx, dy) {
    const next = copy(line);
    const here = anchors(line).filter((a) => Math.abs(a.x - x) < 0.002 && Math.abs(a.y - y) < 0.002);
    for (const { segment } of here) {
      const seg = next.d[segment], at = seg.length - 2;
      seg[at] = round(seg[at] + dx); seg[at + 1] = round(seg[at + 1] + dy);
      if (seg[0] === 'C') { seg[3] = round(seg[3] + dx); seg[4] = round(seg[4] + dy); }
      const after = next.d[segment + 1];
      if (after && after[0] === 'C') { after[1] = round(after[1] + dx); after[2] = round(after[2] + dy); }
    }
    return next;
  }

  function moveLine(line, dx, dy) {
    if (line.text !== undefined) return { ...line, x: round(line.x + dx), y: round(line.y + dy) };
    return { ...line, d: line.d.map(([k, ...v]) => [k, ...v.map((n, i) => round(n + (i % 2 ? dy : dx)))]) };
  }

  /* A line as straight pieces in metres, for finding what was touched. */
  function trace(line, w, h) {
    const runs = [];
    let run = [], from = null, start = null;
    for (const [k, ...v] of line.d) {
      const p = (i) => ({ x: v[i] * w, y: v[i + 1] * h });
      if (k === 'M') { if (run.length > 1) runs.push(run); run = [p(0)]; from = start = p(0); }
      else if (k === 'L') { run.push(p(0)); from = p(0); }
      else if (k === 'C') {
        const a = from, b = p(0), c = p(2), d = p(4);
        for (let i = 1; i <= 10; i++) {
          const t = i / 10, u = 1 - t;
          run.push({ x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
            y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y });
        }
        from = d;
      } else if (k === 'Z' && start) { run.push(start); from = start; }
    }
    if (run.length > 1) runs.push(run);
    return runs;
  }

  function segmentDistance(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, long = dx * dx + dy * dy;
    const t = long ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long)) : 0;
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
  }

  /* The nearest line within reach of p (metres from the item's centre); later ones are on top. */
  function hit(lines, p, w, h, reach) {
    let best = -1, nearest = reach;
    lines.forEach((line, i) => {
      let d = Infinity;
      if (line.text !== undefined) {
        const size = line.size * Math.min(w, h);
        if (Math.abs(p.x - line.x * w) < size * line.text.length * 0.35 && Math.abs(p.y - line.y * h) < size * 0.5) d = 0;
      } else {
        for (const run of trace(line, w, h)) for (let j = 1; j < run.length; j++) d = Math.min(d, segmentDistance(p, run[j - 1], run[j]));
      }
      if (d <= nearest) { nearest = d; best = i; }
    });
    return best;
  }

  /* Fewer points that keep the shape of a hand-drawn stroke. */
  function simplify(points, tolerance) {
    if (points.length < 3) return points.slice();
    const a = points[0], b = points[points.length - 1];
    let far = 0, at = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const d = segmentDistance(points[i], a, b);
      if (d > far) { far = d; at = i; }
    }
    if (far <= tolerance) return [a, b];
    return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
  }

  /* A drawn stroke (metres) as a new line: straightened if nearly straight, closed if it returns. */
  function drawn(points, w, h, unit) {
    let kept = simplify(points, unit * 4);
    const first = kept[0], last = kept[kept.length - 1];
    let closed = false;
    if (kept.length > 3 && Math.hypot(last.x - first.x, last.y - first.y) < unit * 18) {
      kept = kept.slice(0, -1);
      closed = true;
    } else if (kept.length === 2) {
      const slope = Math.abs(Math.atan2(last.y - first.y, last.x - first.x));
      const near = (angle) => Math.abs(slope - angle) < 0.07;
      if (near(0) || near(Math.PI)) kept = [first, { x: last.x, y: first.y }];
      else if (near(Math.PI / 2)) kept = [first, { x: first.x, y: last.y }];
    }
    const d = kept.map((p, i) => [i ? 'L' : 'M', round(p.x / w), round(p.y / h)]);
    if (closed) d.push(['Z']);
    return { d, fill: null, pen: 1, dash: false };
  }

  /* ---------- the window ---------- */
  function open({ el, name, measure, onDone }) {
    const $ = (id) => document.getElementById(id);
    const dialog = $('lines'), canvas = $('lines-canvas'), ctx = canvas.getContext('2d');
    const paint = root.Render.drawSymbol;
    const original = capture(el, paint, root.Export.recorder, measure);
    const start = el.lines ? copy(el.lines) : copy(original);
    let lines = copy(start), mode = 'move', picked = -1, past = [], drag = null, leaving = false;
    let width = 0, height = 0, scale = 1;

    const changed = () => JSON.stringify(lines) !== JSON.stringify(start);
    const note = (text) => { $('lines-note').textContent = text; };
    const HELP = {
      move: 'Tap a line to pick it. Drag a blue point to reshape it, or drag the line to move it.',
      draw: 'Draw a new line. A closed loop becomes a shape.',
      erase: 'Tap a line to remove it. Undo brings it back.',
    };

    function render() {
      const dpr = window.devicePixelRatio || 1;
      width = canvas.clientWidth; height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      scale = Math.min((width - 60) / el.w, (height - 60) / el.h);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#fbfbf8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (dpr * width) / 2, (dpr * height) / 2);
      ctx.strokeStyle = '#1c2326';
      ctx.lineWidth = 1 / scale;
      ctx.setLineDash([4 / scale, 4 / scale]);
      ctx.globalAlpha = 0.25;
      ctx.strokeRect(-el.w / 2, -el.h / 2, el.w, el.h); // the item's size
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);
      paint(ctx, { ...el, c: { x: 0, y: 0 }, angle: 0, flip: false, lines }, 1 / scale);
      const line = lines[picked];
      if (line && line.d) {
        ctx.strokeStyle = '#0b63ce';
        ctx.lineWidth = 3 / scale;
        for (const run of trace(line, el.w, el.h)) {
          ctx.beginPath();
          run.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.stroke();
        }
        ctx.fillStyle = '#fff';
        ctx.lineWidth = 2 / scale;
        for (const a of anchors(line)) {
          ctx.beginPath();
          ctx.arc(a.x * el.w, a.y * el.h, 6 / scale, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        }
      }
      if (drag && drag.stroke) {
        ctx.strokeStyle = '#0b63ce';
        ctx.lineWidth = 2 / scale;
        ctx.beginPath();
        drag.stroke.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      }
      $('lines-undo').disabled = !past.length;
      $('lines-original').disabled = JSON.stringify(lines) === JSON.stringify(original);
    }

    const keep = (was) => { past.push(was); if (past.length > 100) past.shift(); };
    const setMode = (next) => {
      mode = next; picked = -1; leaving = false;
      for (const b of dialog.querySelectorAll('[data-lines]')) b.setAttribute('aria-pressed', String(b.dataset.lines === mode));
      note(HELP[mode]);
      render();
    };
    const where = (e) => {
      const box = canvas.getBoundingClientRect();
      return { x: (e.clientX - box.left - width / 2) / scale, y: (e.clientY - box.top - height / 2) / scale };
    };
    const rub = (p) => {
      const i = hit(lines, p, el.w, el.h, 12 / scale);
      if (i < 0) return;
      if (!drag.kept) { keep(drag.was); drag.kept = true; }
      lines.splice(i, 1);
    };

    canvas.onpointerdown = (e) => {
      if (drag || !e.isPrimary) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      const p = where(e);
      leaving = false;
      drag = { id: e.pointerId, from: p, was: copy(lines), moved: false };
      if (mode === 'draw') drag.stroke = [p];
      else if (mode === 'erase') rub(p);
      else {
        const line = lines[picked];
        const grip = line && line.d && anchors(line)
          .map((a) => ({ ...a, far: Math.hypot(a.x * el.w - p.x, a.y * el.h - p.y) }))
          .filter((a) => a.far < 16 / scale)
          .sort((a, b) => a.far - b.far)[0];
        if (grip) drag.point = grip;
        else {
          picked = hit(lines, p, el.w, el.h, 12 / scale);
          if (picked >= 0) drag.whole = true;
        }
      }
      render();
    };
    canvas.onpointermove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const p = where(e);
      if (mode === 'draw') drag.stroke.push(p);
      else if (mode === 'erase') rub(p);
      else if (picked >= 0) {
        // a tap picks; the line only moves once it is clearly being dragged
        if (!drag.moved && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) < 5 / scale) return;
        drag.moved = true;
        const dx = (p.x - drag.from.x) / el.w, dy = (p.y - drag.from.y) / el.h;
        const base = drag.was[picked];
        lines[picked] = drag.point ? movePoint(base, drag.point.x, drag.point.y, dx, dy) : moveLine(base, dx, dy);
      }
      render();
    };
    canvas.onpointerup = canvas.onpointercancel = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.type === 'pointercancel') lines = drag.was;
      else if (mode === 'draw') {
        const long = drag.stroke.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - drag.stroke[i - 1].x, p.y - drag.stroke[i - 1].y) : 0), 0);
        if (long > 10 / scale) {
          keep(drag.was);
          lines.push(drawn(drag.stroke, el.w, el.h, 1 / scale));
        }
      } else if (drag.moved) keep(drag.was);
      drag = null;
      render();
    };

    for (const b of dialog.querySelectorAll('[data-lines]')) b.onclick = () => setMode(b.dataset.lines);
    $('lines-undo').onclick = () => { if (past.length) { lines = past.pop(); picked = -1; leaving = false; render(); } };
    $('lines-original').onclick = () => { keep(copy(lines)); lines = copy(original); picked = -1; leaving = false; render(); };

    const close = () => {
      window.removeEventListener('resize', render);
      dialog.close();
    };
    const cancel = () => {
      if (changed() && !leaving) { // changes are only thrown away on a second, deliberate press
        leaving = true;
        note('Your changes will be lost. Press Cancel again to discard them, or Done to keep them.');
        return;
      }
      close();
    };
    $('lines-cancel').onclick = cancel;
    dialog.oncancel = (e) => { e.preventDefault(); cancel(); };
    dialog.onkeydown = (e) => e.stopPropagation(); // keys here must not act on the plan behind
    $('lines-done').onclick = () => {
      if (!lines.length) { note('There are no lines left. Draw one, or press Original.'); return; }
      close();
      if (changed()) onDone(JSON.stringify(lines) === JSON.stringify(original) ? null : lines);
    };

    $('lines-title').textContent = `Edit lines: ${name}`;
    dialog.showModal();
    window.addEventListener('resize', render);
    setMode('move');
  }

  const LineEdit = { open, capture, anchors, movePoint, moveLine, hit, simplify, drawn };

  if (typeof module !== 'undefined' && module.exports) module.exports = LineEdit;
  else root.LineEdit = LineEdit;
})(this);
