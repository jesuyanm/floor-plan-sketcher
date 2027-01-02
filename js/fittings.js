/* Top-view drawings for furniture and plan symbols. The back of each piece is at
   the top, the side you use it from at the bottom. Drawn centred on 0,0. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const Parts = typeof module !== 'undefined' && module.exports ? require('./parts.js') : root.Parts;
  const Dining = typeof module !== 'undefined' && module.exports ? require('./dining.js') : root.Dining;

  /* k carries the canvas, the box (x, y, w, h) and the drawing helpers. */
  const STYLES = {};
  const add = (names, draw) => { for (const name of names.split(' ')) STYLES[name] = draw; };

  /* ---------- shared pieces ---------- */
  const dot = (k, cx, cy, r) => k.oval(cx, cy, r, r);
  const line = (k, x1, y1, x2, y2) => k.stroke([x1, y1], [x2, y2]);
  const cross = (k, x, y, w, h) => { line(k, x, y, x + w, y + h); line(k, x + w, y, x, y + h); };
  const dashed = (k, fn) => {
    k.ctx.setLineDash([k.line * 5, k.line * 4]);
    fn();
    k.ctx.setLineDash([]);
  };
  const solid = (k, fn) => { const was = k.ctx.fillStyle; k.ctx.fillStyle = '#1c2326'; fn(); k.ctx.fillStyle = was; };
  const columns = (k, x, y, w, h, n) => { for (let i = 1; i < n; i++) line(k, x + (w * i) / n, y, x + (w * i) / n, y + h); };
  const rows = (k, x, y, w, h, n) => { for (let i = 1; i < n; i++) line(k, x, y + (h * i) / n, x + w, y + (h * i) / n); };
  const spokes = (k, cx, cy, from, to, n, turned = 0) => {
    for (let i = 0; i < n; i++) {
      const a = turned + (i * TAU) / n;
      line(k, cx + Math.cos(a) * from, cy + Math.sin(a) * from, cx + Math.cos(a) * to, cy + Math.sin(a) * to);
    }
  };
  /* A drawer or door front with knobs. */
  const fronts = (k, n) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.02);
    line(k, x, y + h * 0.78, x + w, y + h * 0.78);
    columns(k, x, y, w, h, n);
    for (let i = 0; i < n; i++) dot(k, x + (w * (i + 0.5)) / n, y + h * 0.89, Math.min(0.03, h * 0.07));
  };
  const appliance = (k, letters) => { k.rect(k.x, k.y, k.w, k.h, 0.03); k.mark(letters, k.s * 0.34); };
  /* A ring of small circles or blobs: trees, shrubs, rocks. */
  const cloud = (k, rx, ry, n, bump) => {
    const c = k.ctx;
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, m = ((i - 0.5) / n) * TAU;
      const px = Math.cos(a) * rx * (1 - bump), py = Math.sin(a) * ry * (1 - bump);
      if (!i) c.moveTo(px, py);
      else c.quadraticCurveTo(Math.cos(m) * rx * (1 + bump * 0.6), Math.sin(m) * ry * (1 + bump * 0.6), px, py);
    }
    c.closePath(); c.fill(); c.stroke();
  };
  const circleSymbol = (k, letters, size = 0.5) => { dot(k, 0, 0, k.s / 2); if (letters) k.mark(letters, k.s * size); };
  const outlet = (k, bars, letters) => {
    const r = k.s * 0.34;
    dot(k, 0, 0, r);
    for (let i = 0; i < bars; i++) {
      const px = bars === 1 ? 0 : (i / (bars - 1) - 0.5) * r * 0.9;
      line(k, px, -r * 1.45, px, r * 1.45);
    }
    if (letters) k.mark(letters, k.s * 0.3);
  };
  const arrowHead = (k, tx, ty, size, turned) => {
    const c = Math.cos(turned), s = Math.sin(turned);
    const at = (a, b) => [tx + a * c - b * s, ty + a * s + b * c];
    k.stroke(at(-size, -size * 0.6), [tx, ty], at(-size, size * 0.6));
  };
  const stool = (k, cx, cy, r) => { dot(k, cx, cy, r); dot(k, cx, cy, r * 0.65); };
  const chairsAround = (k, rx, ry, n, size) => {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n;
      k.chair(Math.sin(a) * rx, -Math.cos(a) * ry, size, a + Math.PI);
    }
  };

  /* ---------- storage and bedroom ---------- */
  add('filing', (k) => { fronts(k, 1); line(k, k.x, k.y + k.h * 0.4, k.x + k.w, k.y + k.h * 0.4); });
  add('cabinet pantry', (k) => { k.rect(k.x, k.y, k.w, k.h); cross(k, k.x, k.y, k.w, k.h); });
  add('closetshelf', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y + k.h / 2, k.x + k.w, k.y + k.h / 2); columns(k, k.x, k.y, k.w, k.h, Math.max(2, Math.round(k.w / 0.5))); });
  add('chest', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1, 0.03); line(k, -0.08, k.y + k.h - 0.1, 0.08, k.y + k.h - 0.1); });
  add('mirror', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); line(k, k.x + 0.06, 0, k.x + k.w - 0.06, 0); });
  add('changing', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); k.rect(k.x + 0.08, k.y + 0.07, k.w - 0.16, k.h - 0.14, k.h * 0.35); });
  add('loft', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h); k.rect(x + 0.1, y + 0.08, w - 0.2, h * 0.16, 0.08);
    dashed(k, () => { line(k, x, y + h * 0.55, x + w, y + h * 0.55); line(k, x + w * 0.5, y + h * 0.55, x + w * 0.5, y + h); });
    for (let t = 0.62; t < 0.96; t += 0.08) line(k, x + w * 0.68, y + h * t, x + w * 0.92, y + h * t);
  });
  add('trundle', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w / 2, h, 0.05); k.rect(x + 0.08, y + 0.08, w / 2 - 0.16, h * 0.16, 0.07);
    dashed(k, () => k.rect(0.03, y + 0.1, w / 2 - 0.06, h - 0.2, 0.05));
  });
  add('playpen', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.06); k.rect(k.x + 0.08, k.y + 0.08, k.w - 0.16, k.h - 0.16, 0.04);
    for (let t = k.x + 0.15; t < -k.x - 0.1; t += 0.13) { line(k, t, k.y, t, k.y + 0.08); line(k, t, -k.y - 0.08, t, -k.y); }
  });
  add('kidstable', (k) => { chairsAround(k, k.w * 0.36, k.h * 0.36, 4, k.s * 0.24); k.rect(-k.w * 0.22, -k.h * 0.22, k.w * 0.44, k.h * 0.44, 0.08); });
  add('beanbag', (k) => { cloud(k, k.w / 2, k.h / 2, 7, 0.12); k.oval(0, k.h * 0.1, k.w * 0.2, k.h * 0.16); });

  /* ---------- living ---------- */
  add('curvedsofa', (k) => {
    const c = k.ctx, rx = k.w / 2, ry = k.h;
    const band = (a, b) => {
      c.beginPath();
      c.ellipse(0, k.y + ry, rx * a, ry * a, 0, Math.PI, TAU);
      c.ellipse(0, k.y + ry, rx * b, ry * b, 0, TAU, Math.PI, true);
      c.closePath(); c.fill(); c.stroke();
    };
    band(1, 0.45); band(1, 0.8);
  });
  add('side console', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1, 0.02); });
  add('nesting', (k) => { k.rect(k.x, k.y, k.w * 0.65, k.h * 0.75, 0.04); k.rect(k.x + k.w * 0.35, k.y + k.h * 0.3, k.w * 0.65, k.h * 0.7, 0.04); });
  add('walltv', (k) => { solid(k, () => k.rect(k.x, k.y, k.w, k.h)); });
  add('speaker', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); dot(k, 0, k.h * 0.12, k.s * 0.28); dot(k, 0, -k.h * 0.28, k.s * 0.1); });
  add('screen whiteboard', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x + 0.05, 0, -k.x - 0.05, 0); });
  add('bookshelf', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h);
    for (let s = x + 0.12; s < x + w - 0.05; s += 0.12) line(k, s, y + h * 0.15, s, y + h * 0.85);
  });
  add('piano', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h * 0.42);
    k.rect(x + w * 0.03, y + h * 0.42, w * 0.94, h * 0.14);
    for (let s = x + w * 0.1; s < x + w * 0.95; s += 0.09) line(k, s, y + h * 0.42, s, y + h * 0.5);
    k.rect(-w * 0.22, y + h * 0.72, w * 0.44, h * 0.28, 0.04);
  });
  add('grand', (k) => {
    const { x, y, w, h, ctx } = k;
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.88); ctx.lineTo(x, y + h * 0.1);
    ctx.quadraticCurveTo(x, y, x + w * 0.35, y);
    ctx.quadraticCurveTo(x + w * 0.75, y, x + w * 0.65, y + h * 0.3);
    ctx.quadraticCurveTo(x + w * 0.55, y + h * 0.55, x + w, y + h * 0.65);
    ctx.lineTo(x + w, y + h * 0.88);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    k.rect(x + w * 0.04, y + h * 0.78, w * 0.92, h * 0.07);
    k.rect(-w * 0.2, y + h * 0.92, w * 0.4, h * 0.08, 0.03);
  });
  add('rug', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); dashed(k, () => k.ctx.strokeRect(k.x + 0.12, k.y + 0.12, k.w - 0.24, k.h - 0.24)); });
  add('roundrug', (k) => { circleSymbol(k); dashed(k, () => { k.ctx.beginPath(); k.ctx.arc(0, 0, k.s / 2 - 0.14, 0, TAU); k.ctx.stroke(); }); });
  add('lamp', (k) => { circleSymbol(k); dot(k, 0, 0, k.s * 0.12); line(k, k.x, 0, -k.x, 0); line(k, 0, k.y, 0, -k.y); });
  add('aquarium', (k) => {
    k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08);
    for (const px of [-k.w * 0.22, k.w * 0.18]) { k.oval(px, 0, k.w * 0.07, k.h * 0.12); k.stroke([px - k.w * 0.07, 0], [px - k.w * 0.12, -k.h * 0.1], [px - k.w * 0.12, k.h * 0.1], [px - k.w * 0.07, 0]); }
  });
  add('partition', (k) => {
    const kind = ((k.el && k.el.unit) || {}).kind || 'slats';
    if (['cane', 'barnx', 'louvred', 'shoji', 'carved', 'arched'].includes(kind)) {
      const n = Math.max(3, Math.round(k.w / 0.45)), step = k.w / n, deep = Math.min(-k.y - 0.02, step * 0.36);
      k.stroke(...Array.from({ length: n + 1 }, (_, i) => [k.x + i * step, i % 2 ? deep : -deep]));
    } else if (['slats', 'slatrail', 'louvre', 'wavy', 'console'].includes(kind)) {
      if (kind === 'console') k.rect(k.x, k.y, k.w, k.h);
      const n = Math.max(3, Math.floor(k.w / (kind === 'louvre' ? 0.17 : 0.105)));
      for (let i = 0; i < n; i++) {
        const x = k.x + (k.w / n) * (i + 0.5);
        if (kind === 'louvre') line(k, x - 0.055, -0.065, x + 0.055, 0.065); else k.rect(x - 0.019, -0.025, 0.038, 0.05);
      }
    } else { k.rect(k.x, -0.03, k.w, 0.06); line(k, k.x + 0.04, 0, -k.x - 0.04, 0); }
  });
  add('divider', (k) => { k.stroke([k.x, -k.y], [k.x + k.w * 0.25, k.y], [0, -k.y], [k.x + k.w * 0.75, k.y], [-k.x, -k.y]); });
  add('coatrack', (k) => { dot(k, 0, 0, k.s * 0.12); spokes(k, 0, 0, k.s * 0.12, k.s * 0.45, 6); for (let i = 0; i < 6; i++) dot(k, Math.cos((i * TAU) / 6) * k.s * 0.45, Math.sin((i * TAU) / 6) * k.s * 0.45, k.s * 0.05); });
  /* ---------- dining ---------- */
  add('roundset', (k) => { const s = k.s * 0.2; chairsAround(k, k.w / 2 - s / 2, k.h / 2 - s / 2, 6, s); k.oval(0, 0, k.w * 0.31, k.h * 0.31); });
  add('dine', (k) => Dining.plan(k));
  add('ovaltable', (k) => { k.oval(0, 0, k.w / 2, k.h / 2); k.oval(0, 0, k.w / 2 - 0.08, k.h / 2 - 0.08); });
  add('stool', (k) => stool(k, 0, 0, k.s / 2));
  add('bar', (k) => {
    const { x, y, w, h } = k, r = Math.min(0.19, h * 0.2), n = Math.max(2, Math.floor(w / 0.65));
    k.rect(x, y, w, h * 0.6, 0.03); line(k, x, y + h * 0.42, x + w, y + h * 0.42);
    for (let i = 0; i < n; i++) stool(k, x + (w * (i + 0.5)) / n, y + h - r, r);
  });
  add('booth', (k) => {
    const { x, y, w, h } = k, seat = h * 0.26;
    for (const [sy, back] of [[y, y], [y + h - seat, y + h - seat * 0.35]]) { k.rect(x, sy, w, seat, 0.06); k.rect(x, back, w, seat * 0.35, 0.04); }
    k.rect(x + w * 0.1, y + seat + h * 0.05, w * 0.8, h - 2 * seat - h * 0.1, 0.05);
  });
  add('cart', (k) => { k.rect(k.x, k.y, k.w * 0.86, k.h, 0.04); line(k, -k.x - k.w * 0.14, 0, -k.x, 0); line(k, -k.x, k.y + 0.05, -k.x, -k.y - 0.05); for (const px of [k.x + 0.08, k.x + k.w * 0.74]) for (const py of [k.y + 0.08, -k.y - 0.08]) dot(k, px, py, 0.035); });

  /* ---------- office ---------- */
  add('drafting', (k) => { k.rect(k.x, k.y, k.w, k.h * 0.7, 0.02); line(k, k.x + 0.08, k.y + k.h * 0.55, -k.x - 0.08, k.y + k.h * 0.55); line(k, k.x + 0.1, k.y + k.h * 0.1, k.x + k.w * 0.45, k.y + k.h * 0.55); stool(k, 0, -k.y - k.h * 0.13, k.h * 0.13); });
  add('conference', (k) => {
    const { x, y, w, h } = k, s = Math.min(0.45, h * 0.24);
    for (let i = 0; i < 3; i++) { const cx = x + s + ((w - 2 * s) / 3) * (i + 0.5); k.chair(cx, y + s / 2, s, Math.PI); k.chair(cx, y + h - s / 2, s, 0); }
    k.chair(x + s / 2, 0, s, Math.PI / 2); k.chair(x + w - s / 2, 0, s, -Math.PI / 2);
    k.rect(x + s * 0.85, y + s * 0.85, w - s * 1.7, h - s * 1.7, (h - s * 1.7) * 0.4);
  });
  add('cubicle', (k) => {
    const { x, y, w, h } = k;
    k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - 0.06, y + h], [x + w - 0.06, y + 0.06], [x + 0.06, y + 0.06], [x + 0.06, y + h], [x, y + h]);
    k.shape([x + 0.06, y + 0.06], [x + w - 0.06, y + 0.06], [x + w - 0.06, y + h * 0.7], [x + w - 0.6, y + h * 0.7], [x + w - 0.6, y + 0.66], [x + 0.06, y + 0.66]);
    k.chair(-w * 0.1, y + h * 0.62, Math.min(0.5, w * 0.28), 0);
  });
  add('reception', (k) => {
    const { x, y, w, h } = k;
    k.shape([x, y + h], [x, y + h * 0.35], [x + w * 0.2, y + h * 0.15], [x + w * 0.8, y + h * 0.15], [x + w, y + h * 0.35], [x + w, y + h], [x + w * 0.8, y + h], [x + w * 0.8, y + h * 0.55], [x + w * 0.2, y + h * 0.55], [x + w * 0.2, y + h]);
    k.chair(0, y + h * 0.78, Math.min(0.5, h * 0.4), 0);
  });
  add('copier', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); k.rect(k.x + k.w * 0.08, k.y + k.h * 0.1, k.w * 0.58, k.h * 0.8); columns(k, k.x + k.w * 0.7, k.y + k.h * 0.1, k.w * 0.24, k.h * 0.8, 2); });
  add('server', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1); rows(k, k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1, 6); });
  add('lockers', (k) => { const n = Math.max(2, Math.round(k.w / 0.35)); k.rect(k.x, k.y, k.w, k.h); columns(k, k.x, k.y, k.w, k.h, n); for (let i = 0; i < n; i++) dot(k, k.x + (k.w * (i + 0.8)) / n, k.y + k.h * 0.85, 0.02); });
  add('safe', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1); dot(k, 0, 0, k.s * 0.18); spokes(k, 0, 0, 0, k.s * 0.18, 4); });
  add('watercooler', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); dot(k, 0, 0, k.s * 0.38); dot(k, 0, 0, k.s * 0.1); });

  /* ---------- kitchen ---------- */
  add('ucounter', (k) => {
    const { x, y, w, h } = k, d = Math.min(0.6, w * 0.3, h * 0.45);
    const arms = [['left', x, y, d, h], ['back', x + d, y, w - 2 * d, d], ['right', x + w - d, y, d, h]];
    if (k.on('top')) {
      k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x + d, y + d], [x + d, y + h], [x, y + h]);
      k.stroke([x + d * 0.85, y + h], [x + d * 0.85, y + d * 0.85], [x + w - d * 0.85, y + d * 0.85], [x + w - d * 0.85, y + h]);
      for (const [id, ax, ay, aw, ah] of arms) if (!k.on(id)) dashed(k, () => k.rect(ax, ay, aw, ah));
    } else for (const [id, ax, ay, aw, ah] of arms) if (k.on(id)) k.rect(ax, ay, aw, ah);
  });
  add('basecab', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y + k.h * 0.88, -k.x, k.y + k.h * 0.88); dot(k, 0, k.y + k.h * 0.94, 0.015); });
  add('wallcab', (k) => { k.rect(k.x, k.y, k.w, k.h); cross(k, k.x, k.y, k.w, k.h); });
  add('cornercab', (k) => { const { x, y, w, h } = k, d = Math.min(w, h) * 0.65; k.shape([x, y], [x + w, y], [x + w, y + d], [x + d, y + h], [x, y + h]); line(k, x + w, y + d, x + d, y + h); line(k, x, y, x + w, y + d); });
  add('walloven', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.07, k.y + 0.07, k.w - 0.14, k.h - 0.18); line(k, k.x + 0.15, -k.y - 0.06, -k.x - 0.15, -k.y - 0.06); k.mark('OV', k.s * 0.3); });
  add('hood', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(-k.w * 0.16, k.y, k.w * 0.32, k.h * 0.45); line(k, k.x, -k.y, -k.w * 0.16, k.y + k.h * 0.45); line(k, -k.x, -k.y, k.w * 0.16, k.y + k.h * 0.45); });
  add('drainsink', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.025);
    const wide = k.w * 0.45, cx = k.x + 0.05 + wide / 2;
    k.rect(k.x + 0.05, k.y + k.h * 0.22, wide, k.h * 0.68, 0.06);
    for (let s = k.w * 0.1; s < k.w / 2 - 0.05; s += 0.06) line(k, s, k.y + k.h * 0.24, s, k.y + k.h * 0.88);
    dot(k, cx, k.y + k.h * 0.56, 0.032); dot(k, cx, k.y + k.h * 0.56, 0.015);
    dot(k, cx, k.y + k.h * 0.11, 0.024); k.rect(cx - 0.012, k.y + k.h * 0.11, 0.024, k.h * 0.3, 0.012);
    line(k, cx + 0.024, k.y + k.h * 0.11, cx + 0.07, k.y + k.h * 0.11);
  });
  add('dishwasher', (k) => appliance(k, 'DW'));
  add('microwave', (k) => appliance(k, 'MW'));
  add('icemaker', (k) => appliance(k, 'ICE'));
  add('bin', (k) => { k.rect(k.x, k.y, k.w, k.h, k.s * 0.18); dot(k, 0, 0, k.s * 0.32); });

  /* ---------- bathroom fixtures ---------- */
  /* A closed outline, filled and stroked. */
  const path = (k, fn) => { const c = k.ctx; c.beginPath(); fn(c); c.closePath(); c.fill(); c.stroke(); };
  /* Lighter lines for rims, falls and other details. */
  const fine = (k, fn) => { const c = k.ctx, was = c.lineWidth; c.lineWidth = was * 0.6; fn(c); c.lineWidth = was; };
  const box = (k, x, y, w, h, radii) => { // not closed again, which would leave a dot at the corner
    const c = k.ctx;
    c.beginPath(); c.roundRect(x, y, w, h, radii.map((r) => Math.max(0, Math.min(r, w / 2, h / 2)))); c.fill(); c.stroke();
  };

  /* A toilet seat or bowl seen from above: flat at the hinge (top), round at the front.
     `neck` is the hinge width and `belly` how far down the widest part sits. */
  const egg = (k, top, bottom, half, neck = 0.8, belly = 0.5) => path(k, (c) => {
    const long = bottom - top, mid = top + long * belly, n = half * neck;
    c.moveTo(-n, top);
    c.lineTo(n, top);
    c.bezierCurveTo(half * 0.97, top + long * 0.1, half, mid - long * 0.2, half, mid);
    c.bezierCurveTo(half, mid + (bottom - mid) * 0.62, half * 0.62, bottom, 0, bottom);
    c.bezierCurveTo(-half * 0.62, bottom, -half, mid + (bottom - mid) * 0.62, -half, mid);
    c.bezierCurveTo(-half, mid - long * 0.2, -half * 0.97, top + long * 0.1, -n, top);
  });
  /* Seat and lid: the egg with a second outline inside it, and the two hinges. */
  const seat = (k, top, bottom, half, neck, belly) => {
    egg(k, top, bottom, half, neck, belly);
    const gap = Math.min(0.022, half * 0.14);
    fine(k, () => {
      egg(k, top + gap * 1.8, bottom - gap, half - gap, neck, belly);
      for (const side of [-1, 1]) k.rect(side * half * 0.42 - 0.018, top + gap * 0.2, 0.036, gap * 1.2, 0.008);
    });
  };
  const button = (k, cx, cy, r) => { dot(k, cx, cy, r); fine(k, () => line(k, cx, cy - r, cx, cy + r)); };
  /* The cistern across the back, a little wider at the wall. */
  const tank = (k, deep, taper = 0.05) => {
    const { y, w } = k, half = w / 2, low = half - w * taper, r = Math.min(0.045, deep * 0.3);
    path(k, (c) => {
      c.moveTo(-half + r, y);
      c.lineTo(half - r, y); c.quadraticCurveTo(half, y, half - r * 0.15, y + r);
      c.lineTo(low, y + deep - r); c.quadraticCurveTo(low - r * 0.1, y + deep, low - r, y + deep);
      c.lineTo(-low + r, y + deep); c.quadraticCurveTo(-low + r * 0.1, y + deep, -low, y + deep - r);
      c.lineTo(-half + r * 0.15, y + r); c.quadraticCurveTo(-half, y, -half + r, y);
    });
  };

  add('toilet:', (k) => { // close-coupled, button in the tank lid, long oval seat
    const { y, w, h } = k, deep = h * 0.27;
    seat(k, y + deep, y + h, w * 0.47, 0.8, 0.45);
    tank(k, deep);
    fine(k, () => line(k, -w * 0.43, y + deep * 0.88, w * 0.43, y + deep * 0.88));
    button(k, 0, y + deep * 0.46, Math.min(w * 0.09, deep * 0.24));
  });
  add('toilet:round', (k) => {
    const { y, w, h } = k, deep = h * 0.3;
    seat(k, y + deep + h * 0.03, y + h, w * 0.46, 0.7, 0.52);
    tank(k, deep, 0.02);
    k.rect(-w * 0.4, y + deep * 0.34, w * 0.12, deep * 0.14, 0.01); // side lever
  });
  add('toilet:skirted', (k) => {
    const { y, w, h } = k, half = w * 0.46, deep = h * 0.27;
    path(k, (c) => { // one smooth skirt from the wall to the front of the bowl
      c.moveTo(-half, y + deep); c.lineTo(half, y + deep);
      c.lineTo(half, y + h * 0.66);
      c.bezierCurveTo(half, y + h * 0.9, half * 0.6, y + h, 0, y + h);
      c.bezierCurveTo(-half * 0.6, y + h, -half, y + h * 0.9, -half, y + h * 0.66);
    });
    seat(k, y + deep + h * 0.04, y + h - 0.02, half - 0.018, 0.72, 0.46);
    box(k, k.x, y, w, deep, [0.025, 0.025, 0.05, 0.05]);
    button(k, 0, y + deep * 0.5, Math.min(w * 0.09, deep * 0.24));
  });
  add('toilet:onepiece', (k) => {
    const { x, y, w, h } = k, deep = h * 0.25;
    path(k, (c) => {
      c.moveTo(x, y + 0.04); c.quadraticCurveTo(x, y, x + 0.04, y);
      c.lineTo(-x - 0.04, y); c.quadraticCurveTo(-x, y, -x, y + 0.04);
      c.bezierCurveTo(-x, y + deep * 1.1, w * 0.4, y + deep * 1.1, w * 0.4, y + deep * 1.7);
      c.lineTo(-w * 0.4, y + deep * 1.7);
      c.bezierCurveTo(-w * 0.4, y + deep * 1.1, x, y + deep * 1.1, x, y + 0.04);
    });
    seat(k, y + deep * 1.25, y + h, w * 0.44, 0.68, 0.46);
    fine(k, () => k.rect(x + w * 0.12, y + h * 0.03, w * 0.76, deep * 0.62, 0.03));
    button(k, 0, y + h * 0.03 + deep * 0.31, Math.min(w * 0.08, deep * 0.2));
  });
  add('toilet:square', (k) => {
    const { x, y, w, h } = k, deep = h * 0.27;
    box(k, x + w * 0.04, y + deep, w * 0.92, h - deep, [0.02, 0.02, w * 0.28, w * 0.28]);
    box(k, x + w * 0.09, y + deep + h * 0.04, w * 0.82, h - deep - h * 0.07, [0.02, 0.02, w * 0.25, w * 0.25]);
    fine(k, () => box(k, -w * 0.28, y + h * 0.4, w * 0.56, h * 0.5, [w * 0.12, w * 0.12, w * 0.2, w * 0.2]));
    k.rect(x, y, w, deep, 0.015);
    fine(k, () => k.rect(x + w * 0.07, y + deep * 0.14, w * 0.86, deep * 0.72, 0.01));
    k.rect(-w * 0.12, y + deep * 0.36, w * 0.24, deep * 0.28, 0.02);
    fine(k, () => line(k, 0, y + deep * 0.36, 0, y + deep * 0.64));
  });
  add('toilet:wall', (k) => {
    const { y, w, h } = k;
    k.rect(-w * 0.46, y, w * 0.92, h * 0.09, 0.01); // the flush plate in the wall
    fine(k, () => { k.rect(-w * 0.22, y + h * 0.018, w * 0.2, h * 0.054, 0.008); k.rect(w * 0.02, y + h * 0.018, w * 0.2, h * 0.054, 0.008); });
    egg(k, y + h * 0.09, y + h, w * 0.48, 0.86, 0.45);
    seat(k, y + h * 0.17, y + h - 0.018, w * 0.48 - 0.018, 0.72, 0.45);
  });
  add('toilet:back', (k) => {
    const { y, w, h } = k;
    box(k, k.x, y, w, h * 0.2, [0.012, 0.012, 0.012, 0.012]);
    button(k, 0, y + h * 0.1, Math.min(w * 0.09, h * 0.055));
    seat(k, y + h * 0.2, y + h, w * 0.47, 0.84, 0.45);
  });
  add('toilet:smart', (k) => {
    const { x, y, w, h } = k, deep = h * 0.3;
    seat(k, y + deep, y + h, w * 0.46, 0.84, 0.45);
    box(k, x, y, w, deep, [0.07, 0.07, 0.03, 0.03]);
    fine(k, () => line(k, x, y + deep * 0.68, x + w, y + deep * 0.68));
    k.rect(-w * 0.2, y + deep * 0.24, w * 0.4, deep * 0.24, 0.015);
    for (const px of [-0.11, 0, 0.11]) dot(k, px * w, y + deep * 0.36, 0.008);
  });
  add('toilet:corner', (k) => {
    const { x, y, w, h } = k, deep = h * 0.38;
    seat(k, y + deep * 0.82, y + h, w * 0.36, 0.7, 0.48);
    path(k, (c) => { c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(w * 0.17, y + deep); c.lineTo(-w * 0.17, y + deep); });
    button(k, 0, y + deep * 0.42, Math.min(w * 0.07, deep * 0.16));
  });
  add('toilet:squat', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.05);
    box(k, -w * 0.18, y + h * 0.14, w * 0.36, h * 0.72, [w * 0.18, w * 0.18, w * 0.18, w * 0.18]);
    dot(k, 0, y + h * 0.28, w * 0.07);
    fine(k, () => { for (const side of [-1, 1]) for (let t = 0.4; t < 0.74; t += 0.07) line(k, side * w * 0.25, y + h * t, side * w * 0.42, y + h * t); });
  });

  /* A mixer tap standing at (cx, cy), its spout reaching `reach` down the page. */
  const tap = (k, cx, cy, reach = 0.11) => {
    dot(k, cx, cy, 0.024);
    k.rect(cx - 0.011, cy, 0.022, reach, 0.011);
    dot(k, cx, cy, 0.01);
    line(k, cx + 0.024, cy, cx + 0.065, cy);
  };
  /* Two handles either side of a spout. */
  const bridge = (k, cx, cy, reach = 0.11, apart = 0.1) => {
    for (const side of [-1, 1]) { dot(k, cx + side * apart, cy, 0.02); line(k, cx + side * apart - 0.028, cy, cx + side * apart + 0.028, cy); }
    dot(k, cx, cy, 0.018);
    k.rect(cx - 0.011, cy, 0.022, reach, 0.011);
  };
  const drain = (k, cx, cy, r = 0.024) => { dot(k, cx, cy, r); fine(k, () => dot(k, cx, cy, r * 0.5)); };

  /* ---------- basins ---------- */
  /* An oval bowl with a lip, overflow and drain. */
  const ovalBowl = (k, cx, cy, rx, ry) => {
    k.oval(cx, cy, rx, ry);
    fine(k, () => k.oval(cx, cy + ry * 0.04, Math.max(0.01, rx - 0.022), Math.max(0.01, ry - 0.022)));
    dot(k, cx, cy - ry * 0.7, 0.01);
    drain(k, cx, cy);
  };
  const squareBowl = (k, left, top, wide, deep) => {
    k.rect(left, top, wide, deep, 0.045);
    fine(k, () => k.rect(left + 0.022, top + 0.022, wide - 0.044, deep - 0.044, 0.03));
    drain(k, left + wide / 2, top + deep * 0.44);
  };
  const ovalBasin = (k, count) => {
    const { y, w, h } = k;
    for (let i = 0; i < count; i++) {
      const cx = ((i + 0.5) / count - 0.5) * w;
      ovalBowl(k, cx, y + h * 0.58, Math.min((w / count) * 0.36, 0.27), h * 0.32);
      tap(k, cx, y + h * 0.13, h * 0.2);
    }
  };
  const squareBasin = (k, count) => {
    const { y, w, h } = k;
    for (let i = 0; i < count; i++) {
      const cx = ((i + 0.5) / count - 0.5) * w, wide = Math.min((w / count) * 0.78, 0.62);
      squareBowl(k, cx - wide / 2, y + h * 0.26, wide, h * 0.64);
      tap(k, cx, y + h * 0.12, h * 0.22);
    }
  };
  add('sink:', (k) => { k.rect(k.x, k.y, k.w, k.h, k.s * 0.14); ovalBasin(k, 1); });
  add('sink:square', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.025); squareBasin(k, 1); });
  add('sink:double', (k) => { k.rect(k.x, k.y, k.w, k.h, k.s * 0.1); ovalBasin(k, 2); });
  add('sink:doublesquare', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.025); squareBasin(k, 2); });
  add('sink:round', (k) => {
    const rx = k.w / 2, ry = k.h / 2;
    k.oval(0, 0, rx, ry);
    ovalBowl(k, 0, k.h * 0.1, rx * 0.72, ry * 0.7);
    tap(k, 0, k.y + k.h * 0.11, k.h * 0.18);
  });
  add('sink:vessel', (k) => { // a bowl standing on the counter, the tap behind it
    const { y, w, h } = k, r = Math.min(w / 2, h * 0.4);
    ovalBowl(k, 0, y + h - r, r, r);
    tap(k, 0, y + h * 0.08, h * 0.2);
  });
  add('sink:ovalvessel', (k) => {
    const { y, w, h } = k, r = h * 0.39;
    box(k, k.x, y + h * 0.22, w, h * 0.78, [r, r, r, r]);
    fine(k, () => box(k, k.x + 0.022, y + h * 0.22 + 0.022, w - 0.044, h * 0.78 - 0.044, [r, r, r, r]));
    drain(k, 0, y + h * 0.61);
    tap(k, 0, y + h * 0.08, h * 0.2);
  });
  add('sink:wallhung', (k) => {
    const { x, y, w, h } = k, r = Math.min(w * 0.42, h * 0.75);
    box(k, x, y, w, h, [0.02, 0.02, r, r]);
    fine(k, () => line(k, x, y + h * 0.22, x + w, y + h * 0.22));
    ovalBowl(k, 0, y + h * 0.58, w * 0.34, h * 0.28);
    tap(k, 0, y + h * 0.11, h * 0.18);
  });
  add('sink:trough', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.03);
    k.rect(x + 0.05, y + h * 0.26, w - 0.1, h * 0.64, 0.05);
    fine(k, () => line(k, x + 0.1, y + h * 0.58, -x - 0.1, y + h * 0.58));
    drain(k, 0, y + h * 0.58);
    for (const px of [-0.25, 0.25]) tap(k, px * w, y + h * 0.12, h * 0.24);
  });
  add('basin', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.015); ovalBasin(k, 1); });
  add('basins', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.015); ovalBasin(k, 2); });
  add('basinrect', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.015); squareBasin(k, 1); });
  add('basinsrect', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.015); squareBasin(k, 2); });
  add('pedestal', (k) => {
    const { x, y, w, h } = k;
    box(k, x, y, w, h, [0.04, 0.04, w * 0.4, w * 0.4]);
    ovalBowl(k, 0, y + h * 0.6, w * 0.36, h * 0.29);
    bridge(k, 0, y + h * 0.14, h * 0.18, Math.min(0.1, w * 0.2));
  });
  add('cornersink', (k) => {
    const { x, y, w, h } = k;
    path(k, (c) => { c.moveTo(x, y); c.lineTo(x + w, y); c.bezierCurveTo(x + w, y + h * 0.62, x + w * 0.62, y + h, x, y + h); });
    k.oval(x + w * 0.45, y + h * 0.45, w * 0.28, h * 0.28);
    fine(k, () => k.oval(x + w * 0.45, y + h * 0.45, w * 0.28 - 0.022, h * 0.28 - 0.022));
    drain(k, x + w * 0.45, y + h * 0.45);
    dot(k, x + w * 0.14, y + h * 0.14, 0.024);
    k.stroke([x + w * 0.14, y + h * 0.14], [x + w * 0.27, y + h * 0.27]);
  });

  /* ---------- baths ---------- */
  /* Taps and spout at the left end of a bath, which lies along x. */
  const filler = (k, at) => {
    for (const py of [-0.1, 0.1]) { dot(k, at, py, 0.022); line(k, at, py - 0.03, at, py + 0.03); }
    k.rect(at - 0.012, -0.014, 0.1, 0.028, 0.012);
  };
  const standTap = (k, cx, cy) => { dot(k, cx, cy, 0.035); k.rect(cx - 0.013, cy, 0.026, 0.12, 0.012); dot(k, cx + 0.06, cy, 0.012); };
  add('bath:', (k) => {
    const { x, y, w, h } = k, rim = Math.min(0.085, h * 0.12), end = h * 0.36;
    k.rect(x, y, w, h, 0.025);
    const ledge = rim * 2.1; // the wider end that carries the taps
    box(k, x + ledge, y + rim, w - ledge - rim, h - rim * 2, [0.09, end, end, 0.09]);
    fine(k, () => box(k, x + ledge + 0.04, y + rim + 0.04, w - ledge - rim - 0.12, h - rim * 2 - 0.08, [0.07, end * 0.84, end * 0.84, 0.07]));
    filler(k, x + ledge * 0.45);
    drain(k, x + ledge + w * 0.1, 0, 0.032);
    dot(k, x + ledge + 0.025, 0, 0.018); // overflow
  });
  add('bath:free', (k) => {
    const { x, y, w, h } = k, end = [h / 2, h / 2, h / 2, h / 2];
    box(k, x, y, w, h, end);
    box(k, x + 0.05, y + 0.05, w - 0.1, h - 0.1, end);
    fine(k, () => box(k, x + 0.12, y + 0.11, w - 0.24, h - 0.22, end));
    drain(k, 0, 0, 0.032);
    standTap(k, 0, y + 0.025);
  });
  add('bath:slipper', (k) => {
    const { x, y, w, h, ctx } = k;
    const shell = (i) => path(k, (c) => { // one end raised and fuller
      const l = x + i, r = -x - i, t = y + i, b = -y - i;
      c.moveTo(l + w * 0.3, t);
      c.bezierCurveTo(r - w * 0.2, t + h * 0.04, r, t + h * 0.1, r, 0);
      c.bezierCurveTo(r, b - h * 0.1, r - w * 0.2, b - h * 0.04, l + w * 0.3, b);
      c.bezierCurveTo(l + w * 0.02, b, l, b - h * 0.24, l, 0);
      c.bezierCurveTo(l, t + h * 0.24, l + w * 0.02, t, l + w * 0.3, t);
    });
    shell(0); shell(0.055);
    fine(k, () => { ctx.beginPath(); ctx.moveTo(x + w * 0.24, y + h * 0.2); ctx.quadraticCurveTo(x + w * 0.12, 0, x + w * 0.24, -y - h * 0.2); ctx.stroke(); });
    drain(k, w * 0.2, 0, 0.032);
    filler(k, -x - 0.12);
  });
  add('bath:softsquare', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.14);
    k.rect(x + 0.045, y + 0.045, w - 0.09, h - 0.09, 0.11);
    fine(k, () => k.rect(x + 0.11, y + 0.1, w - 0.22, h - 0.2, 0.08));
    drain(k, 0, 0, 0.032);
    standTap(k, -w * 0.3, y + 0.022);
  });
  add('bath:double', (k) => { // slopes at both ends, taps in the middle
    const { x, y, w, h, ctx } = k, rim = Math.min(0.085, h * 0.12);
    k.rect(x, y, w, h, 0.025);
    k.rect(x + rim, y + rim * 1.6, w - rim * 2, h - rim * 2.6, h * 0.3);
    fine(k, () => { for (const px of [-0.3, 0.3]) { ctx.beginPath(); ctx.moveTo(px * w, y + rim * 2.2); ctx.quadraticCurveTo(px * w * 1.2, rim * 0.3, px * w, -y - rim * 1.6); ctx.stroke(); } });
    drain(k, 0, rim * 0.3, 0.032);
    bridge(k, 0, y + rim * 0.75, 0.1, 0.11);
  });
  add('bath:claw', (k) => {
    const { x, y, w, h } = k, r = h / 2 - 0.03, end = [r, r, r, r];
    for (const px of [x + w * 0.16, -x - w * 0.16]) for (const py of [y + 0.03, -y - 0.03]) k.oval(px, py, 0.055, 0.035);
    box(k, x, y + 0.035, w, h - 0.07, end);
    box(k, x + 0.06, y + 0.095, w - 0.12, h - 0.19, end);
    drain(k, x + w * 0.24, 0, 0.032);
    filler(k, x + 0.04);
  });
  add('bath:round', (k) => {
    k.oval(0, 0, k.w / 2, k.h / 2);
    k.oval(0, 0, k.w / 2 - 0.07, k.h / 2 - 0.07);
    fine(k, () => k.oval(0, 0, k.w * 0.3, k.h * 0.3));
    drain(k, 0, 0, 0.035);
    standTap(k, 0, k.y + 0.035);
  });
  add('bath:soak', (k) => { // deep and square, with a seat across one end
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.07);
    k.rect(x + 0.09, y + 0.09, w - 0.18, h - 0.18, 0.12);
    fine(k, () => line(k, x + w * 0.68, y + 0.09, x + w * 0.68, -y - 0.09));
    drain(k, -w * 0.12, 0, 0.032);
    standTap(k, 0, y + 0.035);
  });
  add('cornerbath', (k) => {
    const { x, y, w, h } = k;
    path(k, (c) => { c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h * 0.38); c.lineTo(x + w * 0.38, y + h); c.lineTo(x, y + h); });
    const bowl = (i) => path(k, (c) => {
      c.moveTo(x + i, y + i);
      c.lineTo(x + w * 0.74 - i, y + i);
      c.bezierCurveTo(x + w - i, y + i, x + w - i, y + h * 0.3, x + w * 0.74 - i, y + h * 0.56 - i);
      c.lineTo(x + w * 0.56 - i, y + h * 0.74 - i);
      c.bezierCurveTo(x + w * 0.3, y + h - i, x + i, y + h - i, x + i, y + h * 0.74 - i);
    });
    bowl(0.1);
    fine(k, () => bowl(0.18));
    drain(k, x + w * 0.33, y + h * 0.33, 0.035);
    for (const d of [-0.1, 0, 0.1]) dot(k, x + w * 0.72 + d, y + h * 0.72 - d, d ? 0.025 : 0.018);
  });
  add('whirlpool', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.14);
    k.rect(x + 0.11, y + 0.1, w - 0.22, h - 0.2, h * 0.34);
    fine(k, () => k.rect(x + 0.18, y + 0.17, w - 0.36, h - 0.34, h * 0.28));
    for (const px of [-0.28, 0, 0.28]) for (const py of [-0.24, 0.24]) drain(k, px * w, py * h, 0.028);
    drain(k, w * 0.16, 0, 0.032);
    for (const px of [-0.06, 0.06]) dot(k, px, y + 0.05, 0.022);
  });

  /* ---------- showers ---------- */
  const rose = (k, cx, top) => { // the arm and head on the back wall
    k.rect(cx - 0.012, top, 0.024, 0.14, 0.01);
    dot(k, cx, top + 0.18, 0.075);
    fine(k, () => { dot(k, cx, top + 0.18, 0.048); dot(k, cx, top + 0.18, 0.02); });
  };
  const falls = (k, points, cx, cy) => fine(k, () => dashed(k, () => { for (const [px, py] of points) line(k, px, py, cx, cy); }));
  const grate = (k, cx, cy, size = 0.11) => {
    k.rect(cx - size / 2, cy - size / 2, size, size, 0.012);
    fine(k, () => { for (const t of [-0.25, 0, 0.25]) line(k, cx - size * 0.34, cy + t * size, cx + size * 0.34, cy + t * size); });
  };
  add('shower:', (k) => {
    const { x, y, w, h } = k, i = 0.045;
    k.rect(x, y, w, h, 0.02);
    fine(k, () => k.rect(x + i, y + i, w - i * 2, h - i * 2, 0.03));
    falls(k, [[x + i, y + i], [-x - i, y + i], [x + i, -y - i], [-x - i, -y - i]], 0, h * 0.08);
    grate(k, 0, h * 0.08);
    rose(k, 0, y + i);
  });
  add('shower:corner', (k) => {
    const { x, y, w, h } = k;
    const outline = (i) => path(k, (c) => {
      c.moveTo(x + i, y + i); c.lineTo(x + w - i, y + i); c.lineTo(x + w - i, y + h * 0.42);
      c.bezierCurveTo(x + w - i, y + h * 0.76, x + w * 0.76, y + h - i, x + w * 0.42, y + h - i);
      c.lineTo(x + i, y + h - i);
    });
    outline(0);
    fine(k, () => outline(0.045));
    falls(k, [[x + 0.05, y + 0.05], [-x - 0.05, y + 0.05], [x + 0.05, -y - 0.05]], -w * 0.1, -h * 0.1);
    grate(k, -w * 0.1, -h * 0.1);
    dot(k, x + w * 0.16, y + h * 0.16, 0.07);
    fine(k, () => dot(k, x + w * 0.16, y + h * 0.16, 0.035));
    for (const [px, py] of [[0.28, 0.43], [0.43, 0.28]]) dot(k, px * w, py * h, 0.018); // door handles
  });
  add('shower:neo', (k) => { // two walls and a glass door across the corner
    const { x, y, w, h } = k;
    const outline = (i) => path(k, (c) => {
      c.moveTo(x + i, y + i); c.lineTo(x + w - i, y + i); c.lineTo(x + w - i, y + h * 0.55 - i * 0.4);
      c.lineTo(x + w * 0.55 - i * 0.4, y + h - i); c.lineTo(x + i, y + h - i);
    });
    outline(0);
    fine(k, () => outline(0.045));
    falls(k, [[x + 0.05, y + 0.05], [-x - 0.05, y + 0.05], [x + 0.05, -y - 0.05]], -w * 0.08, -h * 0.08);
    grate(k, -w * 0.08, -h * 0.08);
    rose(k, -w * 0.08, y + 0.045);
    dot(k, w * 0.22, h * 0.34, 0.018);
  });
  add('shower:bench', (k) => {
    const { x, y, w, h } = k, i = 0.045, bench = Math.min(0.36, w * 0.28);
    k.rect(x, y, w, h, 0.02);
    fine(k, () => k.rect(x + i, y + i, w - i * 2, h - i * 2, 0.03));
    k.rect(-x - i - bench, y + i, bench, h - i * 2, 0.03);
    fine(k, () => columns(k, -x - i - bench, y + i, bench, h - i * 2, 4));
    const cx = -bench / 2;
    falls(k, [[x + i, y + i], [x + i, -y - i]], cx, h * 0.08);
    grate(k, cx, h * 0.08);
    rose(k, cx, y + i);
  });
  add('walkin', (k) => { // open at one end, glass along most of the front
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.015);
    k.rect(x, -y - 0.045, w * 0.62, 0.045); // glass screen
    for (const px of [x + 0.015, x + w * 0.62 - 0.045]) solid(k, () => k.rect(px, -y - 0.045, 0.03, 0.045));
    k.rect(-w * 0.28, y + 0.06, w * 0.56, 0.07, 0.01); // long drain
    fine(k, () => { for (let sx = -w * 0.26; sx < w * 0.27; sx += 0.06) line(k, sx, y + 0.075, sx, y + 0.115); });
    falls(k, [[x + 0.05, -y - 0.08], [-x - 0.05, -y - 0.08]], 0, y + 0.13);
    dot(k, -x - 0.22, 0, 0.11);
    fine(k, () => { dot(k, -x - 0.22, 0, 0.075); dot(k, -x - 0.22, 0, 0.03); });
    k.rect(-x - 0.11, -0.012, 0.11, 0.024, 0.01);
  });
  add('roundshower', (k) => {
    circleSymbol(k);
    fine(k, () => dot(k, 0, 0, k.s * 0.45));
    grate(k, 0, k.s * 0.1);
    dot(k, 0, -k.s * 0.2, 0.08);
    fine(k, () => dot(k, 0, -k.s * 0.2, 0.04));
  });

  /* ---------- the rest of the bathroom ---------- */
  add('adatoilet', (k) => {
    const { x, y, w, h } = k;
    STYLES['toilet:']({ ...k, x: -w * 0.21, w: w * 0.42 });
    for (const px of [x, -x - 0.06]) { k.rect(px, y + h * 0.24, 0.06, h * 0.68, 0.03); dot(k, px + 0.03, y + h * 0.24, 0.045); }
  });
  add('bidet', (k) => {
    const { y, w, h } = k;
    egg(k, y + h * 0.08, y + h, w * 0.48, 0.82, 0.45);
    egg(k, y + h * 0.3, y + h * 0.9, w * 0.32, 0.6, 0.45);
    drain(k, 0, y + h * 0.52, 0.02);
    bridge(k, 0, y + h * 0.17, h * 0.12, Math.min(0.08, w * 0.22));
  });
  add('urinal', (k) => {
    const { x, y, w, h } = k;
    box(k, x, y, w, h * 0.28, [0.03, 0.03, 0.015, 0.015]);
    egg(k, y + h * 0.28, y + h, w * 0.38, 0.9, 0.35);
    fine(k, () => egg(k, y + h * 0.36, y + h * 0.9, w * 0.26, 0.8, 0.35));
    drain(k, 0, y + h * 0.55, 0.018);
    dot(k, 0, y + h * 0.14, 0.022);
  });

  add('towelrail', (k) => { line(k, k.x, 0, -k.x, 0); k.rect(k.x, k.y, 0.05, k.h); k.rect(-k.x - 0.05, k.y, 0.05, k.h); k.rect(-k.w * 0.25, -k.h * 0.35, k.w * 0.5, k.h * 0.7); });
  add('grabbar', (k) => { k.rect(k.x, -0.02, k.w, 0.04, 0.02); dot(k, k.x + 0.03, 0, 0.035); dot(k, -k.x - 0.03, 0, 0.035); });
  add('sauna', (k) => { const { x, y, w, h } = k; k.rect(x, y, w, h); k.rect(x, y, w, h * 0.28); k.rect(x, y + h * 0.28, w * 0.28, h * 0.72); rows(k, x, y, w, h * 0.28, 3); columns(k, x, y + h * 0.28, w * 0.28, h * 0.72, 3); k.rect(-x - 0.5, -y - 0.5, 0.4, 0.4); dot(k, -x - 0.3, -y - 0.3, 0.08); });

  /* ---------- laundry and utility ---------- */
  const machine = (k, letter) => { k.rect(k.x, k.y, k.w, k.h, 0.03); dot(k, 0, k.h * 0.06, k.s * 0.34); line(k, k.x, k.y + k.h * 0.14, -k.x, k.y + k.h * 0.14); k.mark(letter, k.s * 0.28); };
  add('washer', (k) => machine(k, 'W'));
  add('dryer', (k) => machine(k, 'D'));
  add('washstack', (k) => { machine(k, 'W/D'); dashed(k, () => k.ctx.strokeRect(k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08)); });
  add('washertop', (k) => machine(k, 'W'));
  add('dryertop', (k) => machine(k, 'D'));
  add('washtower', (k) => { machine(k, 'W/D'); dashed(k, () => k.ctx.strokeRect(k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08)); });
  add('washcentre', (k) => { machine(k, 'W/D'); dashed(k, () => k.ctx.strokeRect(k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08)); });
  add('washpair washpedestal', (k) => {
    for (const [x, letter] of [[k.x, 'W'], [0.008, 'D']]) {
      const wide = k.w / 2 - 0.008;
      k.rect(x, k.y, wide, k.h, 0.03);
      dot(k, x + wide / 2, k.h * 0.06, k.s * 0.32);
      line(k, x, k.y + k.h * 0.14, x + wide, k.y + k.h * 0.14);
      k.ctx.save();
      k.ctx.translate(x + wide / 2, k.h * 0.06);
      k.mark(letter, k.s * 0.28);
      k.ctx.restore();
    }
  });
  add('laundrysink', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.02);
    k.rect(k.x + 0.05, k.y + k.h * 0.22, k.w - 0.1, k.h * 0.7, 0.05);
    k.rect(k.x + 0.08, k.y + k.h * 0.22 + 0.03, k.w - 0.16, k.h * 0.7 - 0.06, 0.04);
    dot(k, 0, k.y + k.h * 0.57, 0.032);
    for (const side of [-1, 1]) dot(k, side * 0.09, k.y + k.h * 0.11, 0.022);
    k.rect(-0.012, k.y + k.h * 0.11, 0.024, k.h * 0.26, 0.012);
  });
  add('ironing', (k) => { const { x, y, w, h, ctx } = k; if (k.el && k.el.open <= 0 && (k.el.unit || {}).kind === 'wall') { k.rect(x, y, w, h); line(k, x, y + h * 0.72, x + w, y + h * 0.72); return; } ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.7, y); ctx.quadraticCurveTo(x + w, y, x + w, 0); ctx.quadraticCurveTo(x + w, y + h, x + w * 0.7, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill(); ctx.stroke(); });
  add('shoerack', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, 0, k.x + k.w, 0); columns(k, k.x, k.y, k.w, k.h, Math.max(2, Math.round(k.w / 0.28))); });
  add('iron', (k) => { const { x, y, w, h, ctx } = k; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w * 0.7, y, x + w, 0); ctx.quadraticCurveTo(x + w * 0.7, y + h, x, y + h); ctx.closePath(); ctx.fill(); ctx.stroke(); line(k, x + w * 0.2, 0, x + w * 0.65, 0); });
  add('robovac', (k) => { circleSymbol(k); dot(k, 0, -k.s * 0.17, k.s * 0.09); });
  add('stepladder', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); rows(k, k.x, k.y + k.h * 0.4, k.w, k.h * 0.6, 3); });
  add('bonsai houseplant', (k) => { const { s } = k; k.oval(0, 0, s * 0.5, s * 0.5); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; line(k, 0, 0, Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42); k.oval(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3, s * 0.11, s * 0.11); } dot(k, 0, 0, s * 0.09); });
  add('dryrack', (k) => { k.rect(k.x, k.y, k.w, k.h); rows(k, k.x, k.y, k.w, k.h, 5); });
  add('heater', (k) => circleSymbol(k, 'WH', 0.3));
  add('softener', (k) => circleSymbol(k, 'WS', 0.3));
  add('tankless', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); k.mark('TWH', k.h * 0.45); });
  add('hrv', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); line(k, k.x, k.y, -k.x, -k.y); k.mark('HRV', k.h * 0.3); });
  add('shutoff', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y, -k.x, -k.y); line(k, k.x, -k.y, -k.x, k.y); });
  add('sump', (k) => { circleSymbol(k); k.mark('SP', k.s * 0.34); dashed(k, () => k.ctx.strokeRect(k.x, k.y, k.w, k.h)); });

  /* ---------- heating and cooling ---------- */
  add('radiator', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); for (let s = k.x + 0.07; s < -k.x - 0.03; s += 0.07) line(k, s, k.y, s, -k.y); });
  add('baseboard', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x + 0.04, 0, -k.x - 0.04, 0); });
  add('furnace', (k) => { k.rect(k.x, k.y, k.w, k.h); k.mark('F', k.s * 0.5); line(k, k.x, k.y + k.h * 0.85, -k.x, k.y + k.h * 0.85); });
  add('acunit', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.08); line(k, k.x + 0.08, k.h * 0.22, -k.x - 0.08, k.h * 0.22); k.mark('AC', k.h * 0.5); });
  add('condenser', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); dot(k, 0, 0, k.s * 0.4); spokes(k, 0, 0, 0, k.s * 0.4, 8); dot(k, 0, 0, k.s * 0.1); });
  add('vent', (k) => { k.rect(k.x, k.y, k.w, k.h); cross(k, k.x, k.y, k.w, k.h); });
  add('returnvent', (k) => { k.rect(k.x, k.y, k.w, k.h); rows(k, k.x, k.y, k.w, k.h, 6); });
  add('exhaust', (k) => { k.rect(k.x, k.y, k.w, k.h); dot(k, 0, 0, k.s * 0.4); spokes(k, 0, 0, 0, k.s * 0.4, 4, Math.PI / 4); });
  add('ceilingfan', (k) => {
    for (let i = 0; i < 4; i++) {
      k.ctx.save(); k.ctx.rotate((i * Math.PI) / 2 + Math.PI / 6);
      k.rect(k.s * 0.1, -k.s * 0.07, k.s * 0.4, k.s * 0.14, k.s * 0.07);
      k.ctx.restore();
    }
    dot(k, 0, 0, k.s * 0.11);
  });
  add('thermostat', (k) => circleSymbol(k, 'T', 0.6));

  /* ---------- lighting ---------- */
  add('ceilinglight', (k) => { dot(k, 0, 0, k.s * 0.34); spokes(k, 0, 0, 0, k.s / 2, 4, Math.PI / 4); });
  add('recessed', (k) => { circleSymbol(k); dot(k, 0, 0, k.s * 0.28); });
  add('pendant', (k) => { dot(k, 0, 0, k.s * 0.38); spokes(k, 0, 0, k.s * 0.38, k.s / 2, 8); solid(k, () => dot(k, 0, 0, k.s * 0.09)); });
  add('chandelier', (k) => { spokes(k, 0, 0, 0, k.s * 0.38, 6); for (let i = 0; i < 6; i++) dot(k, Math.cos((i * TAU) / 6) * k.s * 0.4, Math.sin((i * TAU) / 6) * k.s * 0.4, k.s * 0.09); dot(k, 0, 0, k.s * 0.12); });
  add('sconce', (k) => { const c = k.ctx; c.beginPath(); c.ellipse(0, k.y, k.w / 2, k.h, 0, 0, Math.PI); c.closePath(); c.fill(); c.stroke(); line(k, 0, k.y, 0, -k.y); });
  // flush and semi-flush fittings: the plate, what hangs under it, and what tells each apart
  add('fmbuilder fmdrum fmschool fmlinen', (k) => { dot(k, 0, 0, k.s * 0.48); dot(k, 0, 0, k.s * 0.36); solid(k, () => dot(k, 0, 0, k.s * 0.05)); });
  add('fmcage', (k) => { dot(k, 0, 0, k.s * 0.46); spokes(k, 0, 0, k.s * 0.1, k.s * 0.46, 8); dot(k, 0, 0, k.s * 0.1); });
  add('fmalabaster', (k) => { dot(k, 0, 0, k.s * 0.48); line(k, -k.s * 0.32, -k.s * 0.1, k.s * 0.3, k.s * 0.18); });
  add('fmcrystal chbubbles', (k) => { dot(k, 0, 0, k.s * 0.48); for (let i = 0; i < 6; i++) dot(k, Math.cos((i * TAU) / 6) * k.s * 0.28, Math.sin((i * TAU) / 6) * k.s * 0.28, k.s * 0.1); });
  add('fmsputnik', (k) => { spokes(k, 0, 0, 0, k.s * 0.42, 10); for (let i = 0; i < 10; i++) dot(k, Math.cos((i * TAU) / 10) * k.s * 0.44, Math.sin((i * TAU) / 10) * k.s * 0.44, k.s * 0.045); });
  add('pdribdome pdpaper', (k) => { dot(k, 0, 0, k.s * 0.48); spokes(k, 0, 0, k.s * 0.14, k.s * 0.48, 12); dot(k, 0, 0, k.s * 0.14); });
  add('pdpetal', (k) => { for (let i = 0; i < 7; i++) dot(k, Math.cos((i * TAU) / 7) * k.s * 0.3, Math.sin((i * TAU) / 7) * k.s * 0.3, k.s * 0.18); dot(k, 0, 0, k.s * 0.14); });
  add('chhalo', (k) => { dot(k, 0, 0, k.s * 0.48); dot(k, k.s * 0.04, 0, k.s * 0.32); solid(k, () => dot(k, 0, 0, k.s * 0.06)); });
  add('chmobile', (k) => { line(k, k.x * 0.7, -k.y * 0.2, -k.x * 0.6, k.y * 0.2); for (const [x, y] of [[0.75, -0.7], [0.75, 0.7], [-0.7, -0.6], [-0.7, 0.65]]) dot(k, k.x * x, k.y * y, k.s * 0.09); dot(k, 0, 0, k.s * 0.07); });
  add('chribbon', (k) => { const c = k.ctx; c.beginPath(); for (let i = 0; i <= 64; i++) { const a = (i / 64) * TAU, x = Math.cos(a) * k.x * 0.95, y = Math.sin(2 * a) * k.y * 0.8; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); });
  add('scbell scglobe scupdown scplaster', (k) => { const c = k.ctx; c.beginPath(); c.ellipse(0, k.y, k.w / 2, k.h, 0, 0, Math.PI); c.closePath(); c.fill(); c.stroke(); });
  add('vanitybar', (k) => { line(k, k.x, k.y * 0.7, -k.x, k.y * 0.7); for (let i = 0; i < 3; i++) dot(k, k.x + (k.w * (i + 0.5)) / 3, 0, Math.min(k.w / 8, k.h * 0.4)); });
  add('track', (k) => { line(k, k.x, 0, -k.x, 0); for (let i = 0; i < 4; i++) dot(k, k.x + (k.w * (i + 0.5)) / 4, 0, k.h / 2); });
  add('tube', (k) => { k.rect(k.x, k.y, k.w, k.h, k.h / 2); line(k, k.x + k.h / 2, 0, -k.x - k.h / 2, 0); });
  add('panellight', (k) => { k.rect(k.x, k.y, k.w, k.h); cross(k, k.x, k.y, k.w, k.h); k.rect(k.x + k.w * 0.25, k.y + k.h * 0.25, k.w * 0.5, k.h * 0.5); });
  add('tablelamp', (k) => { circleSymbol(k); spokes(k, 0, 0, 0, k.s / 2, 4); dot(k, 0, 0, k.s * 0.18); });
  add('flood', (k) => { dot(k, 0, -k.s * 0.12, k.s * 0.26); for (const a of [-0.6, 0, 0.6]) line(k, Math.sin(a) * k.s * 0.2, k.s * 0.18, Math.sin(a) * k.s * 0.55, k.s * 0.5); });

  /* ---------- electrical ---------- */
  add('outlet', (k) => outlet(k, 2));
  add('outlet2', (k) => outlet(k, 4));
  add('gfci', (k) => { outlet(k, 2); k.mark('GFI', k.s * 0.26); });
  add('outlet240', (k) => outlet(k, 3));
  add('flooroutlet', (k) => { k.rect(k.x, k.y, k.w, k.h); outlet(k, 2); });
  add('switch', (k) => k.mark('S', k.s));
  add('switch3', (k) => k.mark('S3', k.s * 0.9));
  add('dimmer', (k) => k.mark('SD', k.s * 0.9));
  add('datajack', (k) => { k.shape([k.x, -k.y], [0, k.y], [-k.x, -k.y]); });
  add('tvjack', (k) => { k.shape([k.x, -k.y], [0, k.y], [-k.x, -k.y]); k.mark('TV', k.s * 0.3); });
  add('smoke', (k) => circleSymbol(k, 'SD', 0.45));
  add('codetector', (k) => circleSymbol(k, k.el && k.el.unit && k.el.unit.combo ? 'SD/CO' : 'CO', k.el && k.el.unit && k.el.unit.combo ? 0.26 : 0.45));
  add('accesspoint', (k) => circleSymbol(k, 'AP', 0.45));
  add('router', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); k.mark('WiFi', k.s * 0.34); });
  add('netcabinet', (k) => { k.rect(k.x, k.y, k.w, k.h); k.mark('NET', k.s * 0.7); });
  add('doorbell', (k) => { k.rect(k.x, k.y, k.w, k.h); dot(k, 0, 0, k.s * 0.25); });
  add('camera', (k) => { k.rect(k.x, k.y + k.h * 0.2, k.w * 0.6, k.h * 0.6); k.shape([k.x + k.w * 0.6, -k.h * 0.1], [-k.x, k.y + k.h * 0.1], [-k.x, -k.y - k.h * 0.1], [k.x + k.w * 0.6, k.h * 0.1]); });
  add('panel', (k) => { k.rect(k.x, k.y, k.w, k.h); solid(k, () => k.shape([k.x, k.y], [-k.x, -k.y], [k.x, -k.y])); });
  add('evcharger', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); k.mark('EV', k.h * 0.8); });

  /* ---------- stairs and structure ---------- */
  add('shakerisland', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); const n = Math.max(2, Math.round(k.w / 0.6)); for (let i = 1; i < n; i++) line(k, k.x + (k.w * i) / n, k.y, k.x + (k.w * i) / n, k.y + k.h * 0.7); line(k, k.x, k.y + k.h * 0.7, -k.x, k.y + k.h * 0.7); });
  add('kunit', (k) => {
    const s = (k.el && k.el.unit) || {};
    k.rect(k.x, k.y, k.w, k.h);
    if (s.kind === 'tall') { const n = Math.max(1, Math.round(k.w / 0.6)); for (let i = 1; i < n; i++) line(k, k.x + (k.w * i) / n, k.y, k.x + (k.w * i) / n, -k.y); }
    else if (s.kind === 'wall') dashed(k, () => line(k, k.x, 0, -k.x, 0));
    else line(k, k.x, -k.y - 0.04, -k.x, -k.y - 0.04);
    if (s.sink) { const bw = Math.max(0.2, Math.min(k.w - 0.12, 0.76)); k.rect(-bw / 2, k.y + 0.13, bw, Math.max(0.2, k.h - 0.22), 0.05); dot(k, 0, k.y + 0.07, 0.022); }
  });
  add('kisland', (k) => {
    const s = (k.el && k.el.isle) || {};
    const seat = Math.max(0, Math.min(k.h - 0.35, s.seat >= 0 ? s.seat : 0.3)), edge = -k.y - seat, ends = s.ends || 'open';
    k.rect(k.x, k.y, k.w, k.h, 0.02);
    if (seat > 0.02) dashed(k, () => line(k, k.x, edge, -k.x, edge));
    const full = ends === 'panels' ? [true, true] : [ends === 'fall' || ends === 'fallleft', ends === 'fall' || ends === 'fallright'];
    if (full[0]) line(k, k.x + 0.045, k.y, k.x + 0.045, -k.y);
    if (full[1]) line(k, -k.x - 0.045, k.y, -k.x - 0.045, -k.y);
    const n = Math.max(1, Math.round(k.w / 0.6));
    for (let i = 1; i < n; i++) line(k, k.x + (k.w * i) / n, k.y, k.x + (k.w * i) / n, k.y + 0.1);
    if (s.sink) k.rect(-k.w * 0.22 - 0.28, k.y + 0.14, Math.min(0.56, k.w * 0.4), 0.38, 0.05);
    if (s.hob) { const bx = s.sink ? k.w * 0.22 : 0; for (const [x, y] of [[-0.18, 0.2], [0.18, 0.2], [-0.18, 0.44], [0.18, 0.44]]) dot(k, bx + x, k.y + y, 0.07); }
  });
  add('creamstool', (k) => { const r = Math.min(k.w, k.h) * 0.42; dot(k, 0, k.h * 0.05, r); k.rect(-r, -k.h / 2, 2 * r, k.h * 0.14, 0.03); });
  add('oventower fridgesurround', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y, -k.x, -k.y); line(k, k.x, -k.y, -k.x, k.y); });
  add('glasscab', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, 0, -k.x, 0); });
  add('drawerbase', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y + k.h * 0.82, -k.x, k.y + k.h * 0.82); });
  add('sinkbase', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.06, k.y + 0.12, k.w - 0.12, k.h - 0.14, 0.05); dot(k, 0, k.y + 0.07, 0.025); line(k, 0, k.y + 0.07, 0, k.y + 0.25); });
  add('hobbase', (k) => { k.rect(k.x, k.y, k.w, k.h); for (const [x, y] of [[-0.25, -0.18], [0.25, -0.18], [-0.25, 0.18], [0.25, 0.18]]) dot(k, x * k.w, y * k.h, Math.min(0.08, k.w * 0.1)); });
  add('waterfall', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x + 0.05, k.y, k.x + 0.05, -k.y); line(k, -k.x - 0.05, k.y, -k.x - 0.05, -k.y); k.rect(k.x + k.w * 0.28, k.y + 0.18, 0.5, 0.36, 0.04); });
  add('oakhood', (k) => dashed(k, () => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + k.w * 0.2, k.y, k.w * 0.6, k.h * 0.65); }));
  add('oakshelves', (k) => { k.rect(k.x, k.y, k.w, k.h); });
  add('brasspendant', (k) => { dot(k, 0, 0, k.s * 0.45); dot(k, 0, 0, k.s * 0.08); });
  add('soffit underlight', (k) => k.rect(k.x, k.y, k.w, k.h));
  add('outlet', (k) => { k.rect(k.x, k.y, k.w, k.h); });
  add('slatwall reededcab', (k) => { k.rect(k.x, k.y, k.w, k.h); });
  add('blacktap', (k) => { k.rect(k.x, k.y, k.w, k.h); });
  add('tapset', (k) => { dot(k, 0, k.y + 0.045, 0.024); k.rect(-0.012, k.y + 0.05, 0.024, k.h - 0.08, 0.01); });
  add('branchlight', (k) => { dot(k, 0, 0, k.s * 0.45); dot(k, 0, 0, k.s * 0.1); });
  add('wishchair pedtable', (k) => { k.rect(k.x, k.y, k.w, k.h); });
  add('floorvoid floorhole', (k) => { k.rect(k.x, k.y, k.w, k.h); });
  add('floorfill', (k) => {
    k.rect(k.x, k.y, k.w, k.h);
    const n = Math.max(3, Math.round((k.w + k.h) / 0.22));
    for (let i = 1; i < n; i++) { // hatched, as new framing is on a drawing
      const d = ((k.w + k.h) * i) / n;
      line(k, k.x + Math.min(d, k.w), k.y + Math.max(0, d - k.w), k.x + Math.max(0, d - k.h), k.y + Math.min(d, k.h));
    }
  });
  add('leathersofa leathersectional', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.08); k.rect(k.x + 0.16, k.y + 0.16, k.w - 0.32, Math.min(k.h - 0.2, 0.7), 0.05); });
  add('builtinshelves brassshelves pantrywall ovenwall', (k) => { k.rect(k.x, k.y, k.w, k.h); const n = Math.max(2, Math.round(k.w / 0.7)); for (let i = 1; i < n; i++) line(k, k.x + (k.w * i) / n, k.y, k.x + (k.w * i) / n, -k.y); });
  add('steelfridge', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, -k.y - 0.08, -k.x, -k.y - 0.08); line(k, 0, -k.y - 0.08, 0, -k.y); });
  add('flathood', (k) => dashed(k, () => { k.rect(k.x, k.y, k.w, k.h); k.rect(-k.w * 0.16, k.y, k.w * 0.32, k.h * 0.5); }));
  add('showerdoor', (k) => { k.rect(k.x, -0.012, k.w, 0.024); });
  add('doublesink', (k) => { k.rect(k.x, k.y, k.w, k.h); for (const x of [k.x + 0.06, 0.03]) k.rect(x, k.y + 0.13, k.w / 2 - 0.09, k.h - 0.21, 0.05); dot(k, 0, k.y + 0.07, 0.025); });
  add('drawervanity', (k) => { k.rect(k.x, k.y, k.w, k.h); k.oval(0, 0.02, Math.min(0.24, k.w * 0.3), k.h * 0.3); dot(k, 0, k.y + 0.07, 0.022); });
  add('stairbunk', (k) => { k.rect(k.x, k.y, k.w, k.h); const x = -k.x - Math.min(0.62, k.w * 0.25); line(k, x, k.y, x, -k.y); for (let i = 1; i < 5; i++) line(k, x + ((-k.x - x) * i) / 5, k.y, x + ((-k.x - x) * i) / 5, -k.y); k.rect(k.x + 0.1, k.y + 0.12, 0.34, k.h - 0.24, 0.05); });
  add('towerbunk', (k) => { const d = Math.min(1.05, k.h * 0.48), bw = k.w * 0.62; k.rect(k.x, k.y, bw, d); k.rect(k.x + bw, k.y, k.w - bw, d); k.rect(k.x + bw + (k.w - bw) / 2 - 0.22, k.y + d, 0.44, k.h - d, 0.06); k.rect(k.x + 0.1, k.y + 0.12, 0.32, d - 0.24, 0.05); });
  add('sitter', (k) => { k.oval(0, -k.h * 0.14, k.w / 2, k.h * 0.16); dot(k, 0, -k.h * 0.12, k.w * 0.18); k.rect(-0.15, -0.05, 0.12, 0.42, 0.05); k.rect(0.03, -0.05, 0.12, 0.42, 0.05); });
  add('jointlamp', (k) => { dot(k, 0, k.y + 0.14, 0.14); line(k, 0, k.y + 0.14, 0, -k.y - 0.13); k.oval(0, -k.y - 0.13, 0.13, 0.13); });
  add('charcoalrug waverug', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); });
  add('domependant', (k) => { dot(k, 0, 0, k.s * 0.45); dot(k, 0, 0, k.s * 0.08); });
  add('linearpendant', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); const n = Math.max(3, Math.round(k.w / 0.2)); for (let i = 0; i < n; i++) dot(k, k.x + (k.w * (i + 0.5)) / n, 0, 0.035); });
  // hanging lights: a ring for each shade, more of them as the fitting is stretched along an island
  add('pdbrassdome pdschool pdblack pdbrass pdsage pdopal pdglobe pdflute pdrattan pdpleat pdcyl pdlantern', (k) => {
    const many = k.w > k.h * 2, n = many ? Math.max(2, Math.min(6, Math.round(k.w / 0.5))) : 1, r = Math.min(many ? k.h / 2 : k.s / 2, k.w / (2 * n)) * 0.9;
    for (let i = 0; i < n; i++) { const x = many ? k.x + r + (i * (k.w - 2 * r)) / (n - 1) : 0; dot(k, x, 0, r); dot(k, x, 0, r * 0.18); }
  });
  add('pdbar pdshade', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); line(k, k.x, 0, -k.x, 0); });
  add('pdglobebar', (k) => { line(k, k.x, 0, -k.x, 0); const n = Math.max(3, Math.round(k.w / 0.3)); for (let i = 0; i < n; i++) dot(k, k.x + (k.w * (i + 0.5)) / n, 0, Math.min(0.08, k.w / n / 2.4)); });
  add('larder4 openlarder larderwall', (k) => { k.rect(k.x, k.y, k.w, k.h); const n = Math.max(2, Math.round(k.w / 0.6)); for (let i = 1; i < n; i++) line(k, k.x + (k.w * i) / n, k.y, k.x + (k.w * i) / n, -k.y); line(k, k.x, -k.y - 0.05, -k.x, -k.y - 0.05); });
  add('niche', (k) => { k.rect(k.x, k.y, k.w, k.h); const side = Math.min(0.12, k.w * 0.14); line(k, k.x + side, k.y, k.x + side, -k.y); line(k, -k.x - side, k.y, -k.x - side, -k.y); });
  add('splashtile splashslab splashzellige splashvert potfiller worktopslab', (k) => k.rect(k.x, k.y, k.w, k.h));
  add('chimneyhood', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(-k.w * 0.17, k.y, k.w * 0.34, k.h * 0.55); });
  add('kitchentap', (k) => { k.rect(-0.02, k.y + 0.02, 0.04, k.h - 0.04); line(k, -0.06, -k.y - 0.02, 0.06, -k.y - 0.02); });
  add('ramp', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x + 0.15, 0, -k.x - 0.15, 0); arrowHead(k, -k.x - 0.15, 0, 0.2, 0); line(k, k.x, -k.y, -k.x, 0); line(k, k.x, k.y, -k.x, 0); });
  add('ladder', (k) => { line(k, k.x, k.y, -k.x, k.y); line(k, k.x, -k.y, -k.x, -k.y); for (let s = k.x + 0.15; s < -k.x; s += 0.25) line(k, s, k.y, s, -k.y); });
  add('railing', (k) => { line(k, k.x, 0, -k.x, 0); for (let s = k.x; s <= -k.x + 0.001; s += k.w / Math.max(2, Math.round(k.w / 0.5))) k.rect(s - 0.025, -0.025, 0.05, 0.05); });
  add('steelcolumn', (k) => { const f = k.h * 0.18, t = k.w * 0.16; solid(k, () => k.shape([k.x, k.y], [-k.x, k.y], [-k.x, k.y + f], [t / 2, k.y + f], [t / 2, -k.y - f], [-k.x, -k.y - f], [-k.x, -k.y], [k.x, -k.y], [k.x, -k.y - f], [-t / 2, -k.y - f], [-t / 2, k.y + f], [k.x, k.y + f])); });
  add('beam', (k) => dashed(k, () => { line(k, k.x, k.y, -k.x, k.y); line(k, k.x, -k.y, -k.x, -k.y); }));
  add('chimney', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + k.w * 0.2, k.y + k.h * 0.2, k.w * 0.6, k.h * 0.6); cross(k, k.x + k.w * 0.2, k.y + k.h * 0.2, k.w * 0.6, k.h * 0.6); });
  add('skylight', (k) => dashed(k, () => { k.rect(k.x, k.y, k.w, k.h); cross(k, k.x, k.y, k.w, k.h); }));
  add('hatch', (k) => { k.rect(k.x, k.y, k.w, k.h); dashed(k, () => cross(k, k.x, k.y, k.w, k.h)); });
  add('drain', (k) => { circleSymbol(k); cross(k, -k.s * 0.35, -k.s * 0.35, k.s * 0.7, k.s * 0.7); });

  /* ---------- outdoor and garden ---------- */
  add('patioset', (k) => { chairsAround(k, k.w * 0.36, k.h * 0.36, 4, k.s * 0.22); dot(k, 0, 0, k.s * 0.24); dot(k, 0, 0, 0.04); });
  add('lounger', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.12); line(k, k.x, k.y + k.h * 0.32, -k.x, k.y + k.h * 0.32); rows(k, k.x, k.y + k.h * 0.32, k.w, k.h * 0.68, 6); });
  add('deckchair', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.05); rows(k, k.x + 0.08, k.y + 0.08, k.w - 0.16, k.h - 0.16, 5); line(k, k.x + 0.08, k.y, k.x + 0.08, -k.y); line(k, -k.x - 0.08, k.y, -k.x - 0.08, -k.y); });
  add('porchswing', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.06); line(k, k.x, k.y + k.h * 0.28, -k.x, k.y + k.h * 0.28); for (const px of [k.x + 0.08, -k.x - 0.08]) dot(k, px, 0.03, 0.05); });
  add('parasol', (k) => { const pts = Array.from({ length: 8 }, (_, i) => [Math.cos((i * TAU) / 8) * k.w / 2, Math.sin((i * TAU) / 8) * k.h / 2]); k.shape(...pts); for (const p of pts) line(k, 0, 0, p[0], p[1]); dot(k, 0, 0, 0.06); });
  add('grill', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.05); k.rect(k.x + k.w * 0.2, k.y + 0.05, k.w * 0.6, k.h - 0.1, 0.03); columns(k, k.x + k.w * 0.2, k.y + 0.05, k.w * 0.6, k.h - 0.1, 7); });
  add('firepit', (k) => { circleSymbol(k); dot(k, 0, 0, k.s * 0.34); k.stroke([-0.12, 0.1], [-0.04, -0.14], [0.02, 0.02], [0.08, -0.1], [0.14, 0.1]); });
  add('hottub', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.3); dot(k, 0, 0, k.s * 0.4); for (let i = 0; i < 4; i++) dot(k, Math.cos((i * TAU) / 4 + TAU / 8) * k.s * 0.27, Math.sin((i * TAU) / 4 + TAU / 8) * k.s * 0.27, 0.09); });
  const water = (k) => { const c = k.ctx; for (const py of [-k.h * 0.18, k.h * 0.18]) { c.beginPath(); c.moveTo(-k.w * 0.25, py); c.quadraticCurveTo(-k.w * 0.12, py - k.h * 0.09, 0, py); c.quadraticCurveTo(k.w * 0.12, py + k.h * 0.09, k.w * 0.25, py); c.stroke(); } };
  add('roundpool', (k) => { circleSymbol(k); dot(k, 0, 0, k.s / 2 - 0.2); water(k); });
  add('shed', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, 0, -k.x, 0); cross(k, k.x, k.y, k.w, k.h); k.mark('SHED', k.s * 0.14); });
  add('pergola', (k) => { dashed(k, () => { k.ctx.strokeRect(k.x, k.y, k.w, k.h); columns(k, k.x, k.y, k.w, k.h, Math.max(3, Math.round(k.w / 0.5))); }); for (const px of [k.x, -k.x - 0.14]) for (const py of [k.y, -k.y - 0.14]) solid(k, () => k.rect(px, py, 0.14, 0.14)); });
  add('fence', (k) => { line(k, k.x, 0, -k.x, 0); for (let s = k.x + 0.15; s < -k.x; s += 0.3) cross(k, s - 0.05, -0.05, 0.1, 0.1); k.rect(k.x, -0.05, 0.08, 0.1); k.rect(-k.x - 0.08, -0.05, 0.08, 0.1); });
  add('retainwall', (k) => { k.rect(k.x, k.y, k.w, k.h); for (let s = k.x + 0.2; s < -k.x; s += 0.4) line(k, s, k.y, s - Math.min(0.15, k.h), -k.y); });
  add('retainbed', (k) => { const t = Math.min(0.25, k.h / 3, k.w / 6); k.rect(k.x, k.y, k.w, k.h); line(k, k.x + t, k.y, k.x + t, -k.y - t); line(k, k.x + t, -k.y - t, -k.x - t, -k.y - t); line(k, -k.x - t, -k.y - t, -k.x - t, k.y); k.mark('RAISED', Math.min(k.w, k.h) * 0.14); });
  add('gate', (k) => { const { x, y, w, h, ctx } = k; k.rect(x, -y - 0.1, 0.1, 0.1); k.rect(-x - 0.1, -y - 0.1, 0.1, 0.1); line(k, x + 0.05, -y - 0.05, x + 0.05, y); dashed(k, () => { ctx.beginPath(); ctx.arc(x + 0.05, y + h - 0.05, Math.min(w, h) - 0.1, -Math.PI / 2, 0); ctx.stroke(); }); });
  add('mailbox', (k) => { k.rect(k.x, k.y, k.w, k.h, k.w * 0.4); k.mark('MB', k.w * 0.45); });
  add('bins', (k) => { for (let i = 0; i < 3; i++) { const bw = k.w / 3 - 0.05, bx = k.x + (k.w / 3) * i + 0.025; k.rect(bx, k.y, bw, k.h, 0.05); line(k, bx, k.y + k.h * 0.2, bx + bw, k.y + k.h * 0.2); } });

  /* ---------- gym and leisure ---------- */
  add('weightbench', (k) => { k.rect(-k.w * 0.1, k.y + k.h * 0.15, k.w * 0.2, k.h * 0.85, 0.06); line(k, k.x, k.y + k.h * 0.25, -k.x, k.y + k.h * 0.25); for (const px of [k.x + 0.08, k.x + 0.18, -k.x - 0.18, -k.x - 0.08]) k.rect(px - 0.035, k.y + k.h * 0.1, 0.07, k.h * 0.3, 0.02); });
  add('squatrack', (k) => { for (const px of [k.x, -k.x - 0.12]) for (const py of [k.y, -k.y - 0.12]) k.rect(px, py, 0.12, 0.12); line(k, k.x, 0, -k.x, 0); dot(k, k.x + 0.2, 0, 0.12); dot(k, -k.x - 0.2, 0, 0.12); });
  add('dumbbells', (k) => { k.rect(k.x, k.y, k.w, k.h); for (let s = k.x + 0.18; s < -k.x - 0.08; s += 0.24) { line(k, s, -k.h * 0.25, s, k.h * 0.25); dot(k, s, -k.h * 0.25, 0.07); dot(k, s, k.h * 0.25, 0.07); } });
  add('yogamat', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.06); line(k, k.x, k.y + 0.14, -k.x, k.y + 0.14); });
  add('pool', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.08); k.rect(x + 0.12, y + 0.12, w - 0.24, h - 0.24);
    for (const px of [x + 0.12, 0, x + w - 0.12]) for (const py of [y + 0.12, y + h - 0.12]) dot(k, px, py, 0.06);
  });
  add('pingpong', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, 0, k.y - 0.1, 0, -k.y + 0.1); line(k, k.x, 0, -k.x, 0); });
  add('airhockey', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.15); line(k, 0, k.y, 0, -k.y); dot(k, 0, 0, k.h * 0.18); for (const px of [k.x + 0.2, -k.x - 0.2]) dot(k, px, 0, 0.08); });
  add('foosball', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.08, k.y + 0.08, k.w - 0.16, k.h - 0.16); for (let i = 1; i < 6; i++) { const px = k.x + (k.w * i) / 6; line(k, px, k.y - 0.1, px, -k.y + 0.1); for (const py of [-k.h * 0.2, k.h * 0.2]) dot(k, px, py, 0.035); } });
  add('poker', (k) => { const s = k.s * 0.2; chairsAround(k, k.w / 2 - s / 2, k.h / 2 - s / 2, 6, s); k.shape(...Array.from({ length: 8 }, (_, i) => [Math.cos((i * TAU) / 8 + TAU / 16) * k.w * 0.32, Math.sin((i * TAU) / 8 + TAU / 16) * k.h * 0.32])); });
  add('dartboard', (k) => { k.rect(k.x, k.y, k.w, k.h * 0.5); dot(k, 0, k.h * 0.15, k.h * 0.35); });
  add('drums', (k) => { dot(k, 0, -k.h * 0.1, k.s * 0.22); for (const [px, py, r] of [[-0.28, 0.1, 0.14], [0.28, 0.08, 0.15], [-0.34, -0.26, 0.17], [0.34, -0.26, 0.17], [-0.12, -0.34, 0.11], [0.12, -0.34, 0.11]]) dot(k, px * k.w, py * k.h, r * k.s); stool(k, 0, k.h * 0.34, k.s * 0.11); });

  /* ---------- garage and vehicles ---------- */
  add('boat', (k) => { const { x, y, w, h, ctx } = k; ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(x + w, y + h * 0.22, -x, y + h * 0.5); ctx.lineTo(-x - w * 0.06, -y); ctx.lineTo(x + w * 0.06, -y); ctx.lineTo(x, y + h * 0.5); ctx.quadraticCurveTo(x, y + h * 0.22, 0, y); ctx.closePath(); ctx.fill(); ctx.stroke(); k.rect(-w * 0.28, h * 0.02, w * 0.56, h * 0.2, 0.15); });
  add('workbench', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y + k.h * 0.2, -k.x, k.y + k.h * 0.2); k.rect(-k.x - 0.4, -k.y - 0.1, 0.22, 0.16); });

  /* ---------- shop, restaurant and care ---------- */
  add('checkout', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); k.rect(k.x + k.w * 0.12, k.y + k.h * 0.15, k.w * 0.45, k.h * 0.7); k.rect(k.x + k.w * 0.68, k.y + k.h * 0.2, k.w * 0.2, k.h * 0.35); });
  add('barcounter', (k) => { const n = Math.max(3, Math.floor(k.w / 0.65)); k.rect(k.x, k.y, k.w, k.h * 0.28); k.rect(k.x, k.y + k.h * 0.45, k.w, k.h * 0.25, 0.04); for (let i = 0; i < n; i++) stool(k, k.x + (k.w * (i + 0.5)) / n, -k.y - k.h * 0.12, k.h * 0.12); });
  add('gondola', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, 0, -k.x, 0); columns(k, k.x, k.y, k.w, k.h, Math.max(2, Math.round(k.w / 0.8))); });
  add('clothesrail', (k) => { line(k, k.x, 0, -k.x, 0); for (let s = k.x + 0.1; s < -k.x - 0.05; s += 0.13) line(k, s - 0.04, k.y, s + 0.04, -k.y); });
  add('fitting', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x, k.y, k.w, k.h * 0.28); dashed(k, () => line(k, k.x, -k.y - 0.06, -k.x, -k.y - 0.06)); });
  add('bistro', (k) => { const s = Math.min(k.w * 0.65, k.h * 0.3); k.chair(0, k.y + s / 2, s, Math.PI); k.chair(0, -k.y - s / 2, s, 0); k.rect(k.x, -k.h * 0.2, k.w, k.h * 0.4, 0.05); });
  add('waiting', (k) => { const n = Math.max(2, Math.round(k.w / 0.55)); for (let i = 0; i < n; i++) k.chair(k.x + (k.w * (i + 0.5)) / n, 0, Math.min(k.h, k.w / n - 0.03), 0); });
  add('vending', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); line(k, k.x, -k.y - 0.12, -k.x, -k.y - 0.12); k.mark('VM', k.s * 0.3); });
  add('atm', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); k.mark('ATM', k.s * 0.26); });
  add('palletrack', (k) => { k.rect(k.x, k.y, k.w, k.h); columns(k, k.x, k.y, k.w, k.h, 2); cross(k, k.x, k.y, k.w / 2, k.h); cross(k, 0, k.y, k.w / 2, k.h); });
  add('massage', (k) => { k.rect(k.x, k.y + k.h * 0.1, k.w, k.h * 0.9, 0.15); k.oval(0, k.y + k.h * 0.07, k.w * 0.22, k.h * 0.07); });

  /* ---------- plan symbols ---------- */
  add('north', (k) => {
    dot(k, 0, k.h * 0.1, k.s * 0.36);
    solid(k, () => k.shape([0, -k.h * 0.26], [k.w * 0.14, k.h * 0.36], [0, k.h * 0.22]));
    k.shape([0, -k.h * 0.26], [-k.w * 0.14, k.h * 0.36], [0, k.h * 0.22]);
    k.ctx.save(); k.ctx.translate(0, -k.h * 0.39); k.mark('N', k.s * 0.22); k.ctx.restore();
  });
  add('arrow', (k) => { line(k, k.x, 0, -k.x, 0); solid(k, () => k.shape([-k.x, 0], [-k.x - k.h, k.y], [-k.x - k.h, -k.y])); });
  add('turning', (k) => { k.ctx.fillStyle = 'rgba(0, 0, 0, 0)'; dashed(k, () => circleSymbol(k)); k.mark('TURN', k.s * 0.1); });
  add('person', (k) => { k.oval(0, 0, k.w / 2, k.h * 0.38); dot(k, 0, 0, Math.min(k.w * 0.18, k.h * 0.32)); });
  add('dog', (k) => { k.oval(0, k.h * 0.06, k.w * 0.45, k.h * 0.28); dot(k, 0, -k.h * 0.3, k.w * 0.34); k.oval(-k.w * 0.34, -k.h * 0.3, k.w * 0.14, k.h * 0.1); k.oval(k.w * 0.34, -k.h * 0.3, k.w * 0.14, k.h * 0.1); line(k, 0, k.h * 0.34, k.w * 0.2, -k.y); });
  add('cat', (k) => { k.oval(0, k.h * 0.05, k.w * 0.4, k.h * 0.26); dot(k, 0, -k.h * 0.3, k.w * 0.35); k.stroke([-k.w * 0.3, -k.h * 0.36], [-k.w * 0.24, -k.h * 0.5], [-k.w * 0.06, -k.h * 0.43]); k.stroke([k.w * 0.3, -k.h * 0.36], [k.w * 0.24, -k.h * 0.5], [k.w * 0.06, -k.h * 0.43]); k.ctx.beginPath(); k.ctx.moveTo(0, k.h * 0.3); k.ctx.quadraticCurveTo(k.w * 0.6, k.h * 0.38, k.w * 0.25, -k.y); k.ctx.stroke(); });
  add('section', (k) => { solid(k, () => k.shape([-k.w * 0.42, -k.h * 0.1], [0, k.y], [k.w * 0.42, -k.h * 0.1])); dot(k, 0, k.h * 0.1, k.s * 0.38); k.mark('A', k.s * 0.4); });
  add('elevmark', (k) => { solid(k, () => k.shape([k.x, 0], [0, k.y], [-k.x, 0], [0, -k.y])); dot(k, 0, 0, k.s * 0.32); k.mark('1', k.s * 0.36); });
  add('exit', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); k.mark('EXIT', k.h * 0.7); });
  add('extinguisher', (k) => { circleSymbol(k, 'FE', 0.45); });
  add('firstaid', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); const a = k.h * 0.16; solid(k, () => { k.rect(-a / 2, -k.h * 0.36, a, k.h * 0.72); k.rect(-k.h * 0.36, -a / 2, k.h * 0.72, a); }); });

  /* ---------- beds ---------- */
  const rounded = (k, x, y, w, h, r) => box(k, x, y, w, h, [r, r, r, r]);
  /* A pillow with the two creases that tell it apart from a plain box. */
  const pillow = (k, x, y, w, h) => {
    rounded(k, x, y, w, h, Math.min(w, h) * 0.28);
    fine(k, () => {
      line(k, x + w * 0.1, y + h * 0.2, x + w * 0.2, y + h * 0.36);
      line(k, x + w * 0.9, y + h * 0.8, x + w * 0.8, y + h * 0.64);
    });
  };
  /* Headboard, pillows, and a duvet with its top turned back. */
  const bed = (k, x, y, w, h) => {
    rounded(k, x, y, w, h, 0.05);
    const head = Math.min(0.07, h * 0.04);
    box(k, x, y, w, head, [0.03, 0.03, 0, 0]);
    const n = w > 1.2 ? 2 : 1, gap = Math.min(0.1, w * 0.07), wide = (w - gap * (n + 1)) / n;
    for (let i = 0; i < n; i++) pillow(k, x + gap + i * (wide + gap), y + head + h * 0.035, wide, h * 0.15);
    const top = y + h * 0.28, fold = h * 0.1, in_ = Math.min(0.03, w * 0.03);
    box(k, x + in_, top, w - in_ * 2, y + h - top - in_, [0.02, 0.02, 0.07, 0.07]);
    path(k, (c) => { // the turned-back corner
      c.moveTo(x + in_, top); c.lineTo(x + w - in_, top); c.lineTo(x + w - in_, top + fold);
      c.lineTo(x + w * 0.28, top + fold); c.lineTo(x + in_, top + fold * 1.9);
    });
  };
  add('bed:', (k) => bed(k, k.x, k.y, k.w, k.h));
  add('bed:bedslat bed:bedpanel bed:bedstore bed:bedmetal bed:bedchannel bed:bedlow bed:bedwing bed:bedarch bed:bedcane bed:bedsleigh bed:bedcanopy bed:bedcloud bed:bedchester bed:bedshaker bed:bedreed bed:bedleather bed:bedbrass bed:bedspindle bed:bedrattan bed:bedscallop', (k) => bed(k, k.x, k.y, k.w, k.h));
  add('bed:bunk', (k) => {
    const { x, y, w, h } = k;
    bed(k, x, y, w, h);
    const lx = x + w * 0.68, lw = w * 0.22;
    k.rect(lx, y + h * 0.52, lw, h * 0.43, 0.02);
    for (let t = 0.59; t < 0.93; t += 0.07) line(k, lx, y + h * t, lx + lw, y + h * t);
  });
  add('fourposter', (k) => {
    const { x, y, w, h } = k, p = 0.11;
    bed(k, x + 0.04, y + 0.04, w - 0.08, h - 0.08);
    for (const px of [x, x + w - p]) for (const py of [y, y + h - p]) {
      k.rect(px, py, p, p, 0.015);
      solid(k, () => dot(k, px + p / 2, py + p / 2, p * 0.24));
    }
  });
  add('roundbed', (k) => {
    circleSymbol(k);
    fine(k, () => dot(k, 0, 0, k.s / 2 - 0.05));
    for (const side of [-1, 1]) pillow(k, side * k.w * 0.18 - k.w * 0.14, -k.h * 0.35, k.w * 0.28, k.h * 0.14);
    const c = k.ctx;
    c.beginPath(); c.moveTo(-k.w * 0.44, -k.h * 0.13); c.quadraticCurveTo(0, -k.h * 0.02, k.w * 0.44, -k.h * 0.13); c.stroke();
  });
  add('daybed', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x, y, w, h, 0.06);
    box(k, x, y, w, h * 0.17, [0.05, 0.05, 0, 0]);
    for (const left of [x, x + w - 0.1]) rounded(k, left, y, 0.1, h, 0.045);
    pillow(k, x + 0.14, y + h * 0.24, w * 0.2, h * 0.66);
    fine(k, () => line(k, x + w * 0.45, y + h * 0.17, x + w * 0.45, y + h));
  });
  add('toddler', (k) => {
    const { x, y, w, h } = k;
    bed(k, x, y, w, h);
    for (const left of [x - 0.001, x + w - 0.045]) rounded(k, left, y + h * 0.4, 0.046, h * 0.38, 0.022); // guard rails
  });
  add('crib', (k) => {
    const { x, y, w, h } = k, rail = 0.06;
    rounded(k, x, y, w, h, 0.05);
    rounded(k, x + rail, y + rail, w - rail * 2, h - rail * 2, 0.04);
    fine(k, () => {
      for (let t = y + 0.13; t < y + h - 0.08; t += 0.09) for (const sx of [x + rail / 2, x + w - rail / 2]) dot(k, sx, t, 0.012);
    });
    pillow(k, x + w * 0.22, y + rail + 0.05, w * 0.56, h * 0.13);
  });
  add('hospitalbed', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x + 0.07, y, w - 0.14, h, 0.07);
    box(k, x + 0.07, y, w - 0.14, 0.07, [0.035, 0.035, 0, 0]);
    box(k, x + 0.07, y + h - 0.07, w - 0.14, 0.07, [0, 0, 0.035, 0.035]);
    pillow(k, x + 0.18, y + 0.14, w - 0.36, 0.32);
    line(k, x + 0.07, y + h * 0.36, x + w - 0.07, y + h * 0.36);
    for (const left of [x, x + w - 0.05]) rounded(k, left, y + h * 0.28, 0.05, h * 0.42, 0.025);
  });

  /* ---------- sofas and soft seating ---------- */
  /* A modern sofa: a low frame, slim arms, loose back and seat cushions. */
  const sofa = (k, x, y, w, h, seats) => {
    const arm = Math.min(0.17, w * 0.14), back = h * 0.27;
    rounded(k, x, y, w, h, 0.07);
    for (const left of [x, x + w - arm]) rounded(k, left, y, arm, h, 0.065);
    const n = seats || Math.max(1, Math.round((w - 2 * arm) / 0.68)), wide = (w - 2 * arm) / n;
    for (let i = 0; i < n; i++) {
      const left = x + arm + i * wide + 0.006;
      rounded(k, left, y + back * 0.82, wide - 0.012, h - back * 0.82 - 0.012, 0.06); // seat
      rounded(k, left, y + 0.012, wide - 0.012, back * 0.9, 0.075); // back
    }
  };
  add('sofa:', (k) => sofa(k, k.x, k.y, k.w, k.h));
  add('sofa:l', (k) => {
    const { x, y, w, h } = k, d = Math.min(0.9, h * 0.6, w * 0.45), back = d * 0.27, arm = 0.17;
    k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x, y + d]);
    rounded(k, x, y, arm, d, 0.065);
    rounded(k, x + w - d, y + h - arm, d - back, arm, 0.065);
    const run = w - d - arm, n = Math.max(1, Math.round(run / 0.7));
    for (let i = 0; i < n; i++) {
      rounded(k, x + arm + (run / n) * i + 0.006, y + back * 0.85, run / n - 0.012, d - back * 0.85 - 0.012, 0.06);
      rounded(k, x + arm + (run / n) * i + 0.006, y + 0.012, run / n - 0.012, back * 0.88, 0.07);
    }
    rounded(k, x + w - d + 0.006, y + back * 0.85, d - back * 0.85 - 0.012, h - back * 0.85 - arm - 0.006, 0.06); // the chaise end
    rounded(k, x + w - d + 0.006, y + 0.012, d - back - 0.012, back * 0.88, 0.07);
    rounded(k, x + w - back * 0.88 - 0.012, y + 0.012, back * 0.88, d * 0.9, 0.07);
    rounded(k, x + w - back * 0.88 - 0.012, y + d * 0.92, back * 0.88, h - d * 0.92 - 0.012, 0.07);
  });
  add('usofa', (k) => {
    const { x, y, w, h } = k, d = Math.min(0.9, w * 0.28, h * 0.5), back = d * 0.28;
    k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x + d, y + d], [x + d, y + h], [x, y + h]);
    for (let i = 0; i < 3; i++) {
      const wide = (w - 2 * d) / 3;
      rounded(k, x + d + wide * i + 0.006, y + back, wide - 0.012, d - back - 0.012, 0.06);
      rounded(k, x + d + wide * i + 0.006, y + 0.012, wide - 0.012, back * 0.9, 0.07);
    }
    for (const side of [0, 1]) {
      const seat = side ? x + w - d + 0.012 : x + back, rest = side ? x + w - back * 0.9 - 0.012 : x + 0.012;
      rounded(k, seat, y + back, d - back - 0.012, h - back - 0.17, 0.06);
      rounded(k, rest, y + back, back * 0.9, h - back - 0.17, 0.07);
      rounded(k, side ? x + w - d : x, y + h - 0.17, d, 0.17, 0.065);
      rounded(k, rest, y + 0.012, back * 0.9, back - 0.024, 0.06);
    }
  });
  add('lowsofa2', (k) => sofa(k, k.x, k.y, k.w, k.h, 2));
  add('lowsofa3 highsofa', (k) => sofa(k, k.x, k.y, k.w, k.h, 3));
  add('highsofa2', (k) => sofa(k, k.x, k.y, k.w, k.h, 2));
  add('lowchair tallchair wingchair woodlounge', (k) => sofa(k, k.x, k.y, k.w, k.h, 1));
  add('lowsectional', (k) => {
    const { x, y, w, h } = k, d = Math.min(1.05, h * 0.62), each = (w - 0.34) / 3;
    sofa(k, x, y, w, d, 3);
    rounded(k, x + w - 0.17 - each + 0.006, y + d * 0.27, each - 0.012, h - d * 0.27, 0.07);
  });
  add('lowottoman', (k) => { rounded(k, k.x, k.y, k.w, k.h, 0.09); fine(k, () => rounded(k, k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1, 0.07)); });
  add('channelchair barrelchair', (k) => {
    const c = k.ctx, r = k.s / 2;
    circleSymbol(k);
    path(k, () => { c.arc(0, 0, r * 0.96, Math.PI * 0.9, Math.PI * 2.1); c.arc(0, 0, r * 0.66, Math.PI * 2.1, Math.PI * 0.9, true); });
    fine(k, () => dot(k, 0, r * 0.08, r * 0.55));
  });
  add('diningtall diningcurve', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x, y + h * 0.1, w, h * 0.9, 0.08);
    rounded(k, x + w * 0.04, y, w * 0.92, h * 0.16, 0.05);
  });
  add('sofabed', (k) => {
    sofa(k, k.x, k.y, k.w, k.h, 2);
    dashed(k, () => k.ctx.strokeRect(k.x + 0.2, k.y + k.h * 0.4, k.w - 0.4, k.h * 0.52));
  });
  add('recliner', (k) => {
    const { x, y, w, h } = k;
    sofa(k, x, y, w, h * 0.74, 1);
    rounded(k, x + w * 0.19, y + h * 0.77, w * 0.62, h * 0.23, 0.07); // footrest
  });
  add('chaise', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x, y, w, h, 0.14);
    rounded(k, x + 0.05, y + 0.3, w - 0.1, h - 0.35, 0.1);
    rounded(k, x + 0.07, y + 0.04, w - 0.14, 0.3, 0.13); // bolster
    rounded(k, x, y + 0.12, 0.12, h * 0.42, 0.06);
  });
  add('swivel', (k) => {
    circleSymbol(k);
    const c = k.ctx, r = k.s / 2;
    path(k, () => { c.arc(0, 0, r * 0.96, Math.PI * 0.92, Math.PI * 2.08); c.arc(0, 0, r * 0.68, Math.PI * 2.08, Math.PI * 0.92, true); });
    fine(k, () => dot(k, 0, r * 0.06, r * 0.56));
  });
  add('ottoman', (k) => {
    rounded(k, k.x, k.y, k.w, k.h, k.s * 0.22);
    fine(k, () => rounded(k, k.x + k.w * 0.08, k.y + k.h * 0.08, k.w * 0.84, k.h * 0.84, k.s * 0.16));
    dot(k, 0, 0, k.s * 0.035);
  });
  add('rocker', (k) => {
    const { x, y, w, h, ctx } = k;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * w * 0.4, y); ctx.quadraticCurveTo(side * w * 0.52, 0, side * w * 0.4, y + h); ctx.stroke();
    }
    rounded(k, x + w * 0.14, y + h * 0.24, w * 0.72, h * 0.6, 0.1);
    rounded(k, x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.17, 0.07);
    for (const left of [x + w * 0.06, x + w * 0.8]) rounded(k, left, y + h * 0.34, w * 0.14, h * 0.42, 0.05);
  });
  add('highchair', (k) => {
    const { x, y, w, h } = k;
    for (const px of [x + 0.05, x + w - 0.05]) for (const py of [y + 0.05, y + h - 0.05]) { line(k, 0, 0, px, py); dot(k, px, py, 0.025); }
    rounded(k, x + w * 0.22, y + h * 0.18, w * 0.56, h * 0.46, 0.09);
    rounded(k, x + w * 0.24, y + h * 0.1, w * 0.52, h * 0.13, 0.05);
    rounded(k, x + w * 0.12, y + h * 0.62, w * 0.76, h * 0.24, 0.1); // tray
  });
  add('salon', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x + w * 0.17, y + h * 0.18, w * 0.66, h * 0.55, 0.14);
    rounded(k, x + w * 0.22, y + h * 0.04, w * 0.56, h * 0.17, 0.07);
    for (const left of [x + w * 0.04, x + w * 0.82]) rounded(k, left, y + h * 0.28, w * 0.14, h * 0.42, 0.05);
    rounded(k, x + w * 0.24, y + h * 0.82, w * 0.52, h * 0.14, 0.04);
    line(k, 0, y + h * 0.73, 0, y + h * 0.82);
  });

  /* ---------- storage ---------- */
  /* A carcass seen from above: the top, then its fronts with bar handles. */
  const carcass = (k, doors) => {
    const { x, y, w, h } = k, front = Math.min(0.05, h * 0.14);
    k.rect(x, y, w, h, 0.012);
    line(k, x, y + h - front, x + w, y + h - front);
    for (let i = 0; i < doors; i++) {
      if (i) line(k, x + (w * i) / doors, y + h - front, x + (w * i) / doors, y + h);
      const mid = x + (w * (i + 0.5)) / doors, long = Math.min(0.16, (w / doors) * 0.4);
      k.rect(mid - long / 2, y + h - front * 0.66, long, front * 0.32, front * 0.16);
    }
  };
  add('dresser', (k) => { carcass(k, Math.max(1, Math.round(k.w / 0.55))); fine(k, () => k.rect(k.x + 0.03, k.y + 0.03, k.w - 0.06, k.h * 0.86 - 0.06, 0.01)); });
  add('sideboard', (k) => { carcass(k, Math.max(2, Math.round(k.w / 0.45))); fine(k, () => k.rect(k.x + 0.03, k.y + 0.03, k.w - 0.06, k.h * 0.86 - 0.06, 0.01)); });
  add('nightstand', (k) => {
    carcass(k, 1);
    const r = k.s * 0.26;
    dot(k, 0, -k.h * 0.07, r); fine(k, () => dot(k, 0, -k.h * 0.07, r * 0.55)); dot(k, 0, -k.h * 0.07, r * 0.12); // a lamp
  });
  add('vanity', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h * 0.52, 0.025);
    rounded(k, x + w * 0.22, y + h * 0.04, w * 0.56, h * 0.07, 0.03); // mirror
    for (const px of [-0.34, 0.34]) fine(k, () => k.rect(px * w - w * 0.1, y + h * 0.2, w * 0.2, h * 0.27, 0.02));
    fine(k, () => { dot(k, -w * 0.08, y + h * 0.28, 0.025); dot(k, w * 0.03, y + h * 0.33, 0.035); });
    dot(k, 0, y + h * 0.77, Math.min(w * 0.19, h * 0.21));
    fine(k, () => dot(k, 0, y + h * 0.77, Math.min(w * 0.19, h * 0.21) * 0.72));
  });
  add('bench', (k) => {
    rounded(k, k.x, k.y, k.w, k.h, 0.07);
    fine(k, () => rounded(k, k.x + 0.035, k.y + 0.035, k.w - 0.07, k.h - 0.07, 0.05));
    for (let i = 1; i < 6; i++) for (const py of [-k.h * 0.17, k.h * 0.17]) dot(k, k.x + (k.w * i) / 6, py, 0.012); // buttons
  });
  add('valet', (k) => {
    const { x, y, w, h, ctx } = k;
    ctx.beginPath(); ctx.moveTo(x, y + h * 0.42); ctx.quadraticCurveTo(0, y - h * 0.12, x + w, y + h * 0.42); ctx.stroke(); // hanger
    dot(k, 0, y + h * 0.16, 0.025);
    line(k, 0, y + h * 0.16, 0, y + h * 0.66);
    rounded(k, x + w * 0.16, y + h * 0.66, w * 0.68, h * 0.34, 0.03); // tray
  });
  /* Clothes on hangers along a rail, at slightly different angles. */
  const hangers = (k, x, w, deep) => {
    line(k, x, 0, x + w, 0);
    const lean = [0.05, -0.02, 0.01, -0.05, 0.03, -0.01];
    for (let i = 0, sx = x + 0.1; sx < x + w - 0.07; i++, sx += 0.12) {
      const tilt = lean[i % lean.length];
      fine(k, () => line(k, sx - tilt, -deep * (i % 3 ? 0.36 : 0.31), sx + tilt, deep * (i % 2 ? 0.34 : 0.37)));
    }
  };
  add('wardrobe:', (k) => {
    if (k.on('carcass')) { k.rect(k.x, k.y, k.w, k.h, 0.012); fine(k, () => k.rect(k.x + 0.03, k.y + 0.03, k.w - 0.06, k.h - 0.06)); }
    if (k.on('rail')) hangers(k, k.x + 0.03, k.w - 0.06, k.h);
    const n = Parts.doorCount(k.el), dw = k.w / n;
    for (let i = 0; i < n; i++) if (k.on(`d${i + 1}`)) k.rect(k.x + i * dw + 0.004, k.y + k.h - 0.03, dw - 0.008, 0.03);
  });
  add('wardrobe:sliding', (k) => {
    const { x, y, w, h } = k, door = 0.035;
    if (k.on('carcass')) k.rect(x, y, w, h, 0.012);
    if (k.on('rail')) hangers(k, x + 0.03, w - 0.06, h * 0.72);
    if (k.on('d1')) k.rect(x, y + h - door * 2, w * 0.53, door);
    if (k.on('d2')) k.rect(x + w * 0.47, y + h - door, w * 0.53, door);
  });

  /* ---------- desks and office ---------- */
  const screen = (k, cx, cy, wide) => {
    rounded(k, cx - wide / 2, cy, wide, 0.035, 0.012);
    k.rect(cx - 0.07, cy + 0.035, 0.14, 0.045, 0.01);
  };
  const keyboard = (k, cx, cy) => {
    rounded(k, cx - 0.2, cy, 0.4, 0.13, 0.015);
    fine(k, () => { for (const t of [0.045, 0.085]) line(k, cx - 0.18, cy + t, cx + 0.18, cy + t); });
    rounded(k, cx + 0.25, cy + 0.02, 0.06, 0.1, 0.03); // mouse
  };
  add('table:desk', (k) => {
    const { x, y, w, h } = k, top = h * 0.55;
    const bare = h < 0.8, deep = Model().deskDepth({ ...k.el, w, h }), size = Model().chairSize({ ...k.el, w, h }), tucked = y + deep - size / 2 + 0.07;
    if (!bare && !k.el.noChairs) k.chair(0, tucked + (y + h - size / 2 - tucked) * Kids.pulled(k.el), size, 0);
    k.rect(x, y, w, deep, 0.02);
    screen(k, 0, y + deep * 0.14, Math.min(0.6, w * 0.46));
    if (deep > 0.4) keyboard(k, 0, y + deep - 0.18);
  });
  add('standdesk', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.03);
    screen(k, -k.w * 0.16, k.y + k.h * 0.12, Math.min(0.5, k.w * 0.34));
    screen(k, k.w * 0.22, k.y + k.h * 0.12, Math.min(0.46, k.w * 0.3));
    keyboard(k, 0, k.y + k.h * 0.58);
    rounded(k, -k.x - 0.16, -k.y - 0.07, 0.1, 0.045, 0.012); // height buttons
  });
  add('chair:', (k) => k.chair(0, 0, k.s, 0));
  add('office', (k) => {
    const { s } = k;
    for (let i = 0; i < 5; i++) { // five-star base showing under the seat
      const a = (i * TAU) / 5 + Math.PI / 5, px = Math.cos(a) * s * 0.47, py = Math.sin(a) * s * 0.47;
      line(k, 0, 0, px, py); dot(k, px, py, s * 0.035);
    }
    rounded(k, -s * 0.31, -s * 0.24, s * 0.62, s * 0.6, s * 0.2);
    for (const side of [-1, 1]) rounded(k, side * s * 0.38 - s * 0.055, -s * 0.12, s * 0.11, s * 0.4, s * 0.05);
    const c = k.ctx;
    path(k, () => { c.moveTo(-s * 0.32, -s * 0.28); c.quadraticCurveTo(0, -s * 0.5, s * 0.32, -s * 0.28); c.lineTo(s * 0.28, -s * 0.18); c.quadraticCurveTo(0, -s * 0.34, -s * 0.28, -s * 0.18); });
  });
  add('ldesk', (k) => {
    const { x, y, w, h } = k, d = Math.min(0.65, w * 0.45, h * 0.45);
    k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x, y + d]);
    screen(k, x + (w - d) * 0.55, y + d * 0.16, Math.min(0.55, (w - d) * 0.5));
    keyboard(k, x + (w - d) * 0.55, y + d - 0.18);
    const near = 0.45 + 0.55 * Kids.pulled(k.el);
    if (!k.el.noChairs) k.chair(x + w - d - 0.3 * near, y + d + 0.32 * near, Model().chairSize({ ...k.el, w, h }), Math.PI / 4);
  });
  add('execdesk', (k) => {
    const { x, y, w, h } = k, s = k.el.chairW > 0 ? k.el.chairW : Math.min(0.55, h * 0.28);
    if (k.on('top')) k.rect(x, y + h * 0.26, w, h * 0.44, 0.04);
    for (const [id, left] of [['left', x], ['right', x + w * 0.76]]) if (k.on(id)) fine(k, () => k.rect(left + 0.04, y + h * 0.29, w * 0.24 - 0.08, h * 0.38, 0.015));
    if (k.on('screen')) { keyboard(k, 0, y + h * 0.55); screen(k, 0, y + h * 0.4, Math.min(0.55, w * 0.3)); }
    if (k.on('chairs') && !k.el.noChairs) {
      const out = Kids.pulled(k.el), mine = y + h * 0.7 - 0.2, theirs = y + h * 0.26 - 0.14;
      k.chair(0, mine + (y + h - s / 2 - mine) * out, s, 0);
      for (const side of [-1, 1]) k.chair(side * w * 0.14, theirs + (y + s / 2 - theirs) * out, s * 0.9, Math.PI);
    }
  });
  add('printer', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x, y + h * 0.18, w, h * 0.64, 0.05);
    k.rect(x + w * 0.2, y, w * 0.6, h * 0.18, 0.01); // paper feed
    k.rect(x + w * 0.14, y + h * 0.82, w * 0.72, h * 0.18, 0.015); // output tray
    fine(k, () => rounded(k, x + w * 0.1, y + h * 0.26, w * 0.8, h * 0.34, 0.02));
    rounded(k, x + w * 0.6, y + h * 0.66, w * 0.28, h * 0.1, 0.012);
  });

  /* ---------- kitchen ---------- */
  /* A gas ring: the pan support and the burner cap. */
  const burner = (k, cx, cy, r) => {
    dot(k, cx, cy, r);
    fine(k, () => { dot(k, cx, cy, r * 0.58); spokes(k, cx, cy, r * 0.58, r, 4, Math.PI / 4); });
    dot(k, cx, cy, r * 0.2);
  };
  const knobs = (k, n, cy) => { for (let i = 0; i < n; i++) dot(k, k.x + (k.w * (i + 0.5)) / n, cy, Math.min(0.022, k.h * 0.035)); };
  add('stove:', (k) => {
    const { x, y, w, h, s } = k;
    k.rect(x, y, w, h, 0.025);
    line(k, x, y + h * 0.85, x + w, y + h * 0.85);
    for (const [px, py, r] of [[-0.23, -0.24, 0.17], [0.23, -0.24, 0.13], [-0.23, 0.16, 0.13], [0.23, 0.16, 0.17]]) burner(k, px * w, py * h - h * 0.02, r * s);
    knobs(k, 4, y + h * 0.925);
  });
  add('range', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.025);
    line(k, x, y + h * 0.85, x + w, y + h * 0.85);
    for (const px of [-0.31, 0, 0.31]) for (const py of [-0.27, 0.12]) burner(k, px * w, py * h, Math.min(w * 0.12, h * 0.17));
    knobs(k, 6, y + h * 0.925);
  });
  add('cooktop', (k) => { // glass, with printed zones and touch controls
    const { w, h, s } = k;
    rounded(k, k.x, k.y, w, h, 0.03);
    for (const [px, py, r] of [[-0.24, -0.18, 0.2], [0.23, -0.2, 0.15], [-0.23, 0.2, 0.15], [0.24, 0.16, 0.2]]) {
      dot(k, px * w, py * h, r * s); fine(k, () => dot(k, px * w, py * h, r * s * 0.62));
    }
    fine(k, () => { for (let i = -2; i <= 2; i++) dot(k, i * 0.04, h * 0.42, 0.009); });
  });
  /* A fridge: the cabinet, door gap and handles along the front. */
  const fridge = (k, doors, letters) => {
    const { x, y, w, h } = k, door = Math.min(0.08, h * 0.12);
    rounded(k, x, y, w, h - door, 0.02);
    fine(k, () => line(k, x + 0.04, y + 0.05, x + w - 0.04, y + 0.05)); // coils at the back
    for (let i = 0; i < doors; i++) k.rect(x + (w / doors) * i, y + h - door, w / doors, door * 0.6, 0.012);
    const grips = doors === 2 ? [-0.1, 0.03] : [x + w - 0.22];
    for (const left of grips) rounded(k, left, y + h - door * 0.4, 0.07, door * 0.4, 0.012);
    k.mark(letters, k.s * 0.22);
  };
  add('fridge:', (k) => fridge(k, 1, 'REF'));
  add('frenchfridge', (k) => fridge(k, 2, 'REF'));
  add('appliance', (k) => fridge(k, 1, 'REF'));
  add('freezer', (k) => fridge(k, 1, 'FZ'));
  /* Bottles lying on a rack, necks to the front. */
  const bottles = (k, x, w, y, h) => {
    const n = Math.max(2, Math.floor(w / 0.11));
    for (let i = 0; i < n; i++) {
      const cx = x + (w * (i + 0.5)) / n, r = Math.min(0.038, (w / n) * 0.36);
      box(k, cx - r, y + h * 0.1, r * 2, h * 0.52, [r * 0.5, r * 0.5, r, r]);
      k.rect(cx - r * 0.35, y + h * 0.62, r * 0.7, h * 0.28, r * 0.2);
    }
  };
  add('winecooler', (k) => { rounded(k, k.x, k.y, k.w, k.h, 0.025); bottles(k, k.x + 0.03, k.w - 0.06, k.y, k.h * 0.88); line(k, k.x, k.y + k.h * 0.88, -k.x, k.y + k.h * 0.88); });
  add('winerack', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.012); bottles(k, k.x + 0.02, k.w - 0.04, k.y, k.h); });
  add('trashpull', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.012);
    for (const top of [y + h * 0.07, y + h * 0.5]) { rounded(k, x + w * 0.1, top, w * 0.8, h * 0.37, 0.05); fine(k, () => rounded(k, x + w * 0.18, top + h * 0.04, w * 0.64, h * 0.29, 0.035)); }
    rounded(k, -0.07, y + h * 0.92, 0.14, h * 0.035, 0.008);
  });
  add('vacuum', (k) => {
    const { x, y, w, h } = k, kind = ((k.el || {}).unit || {}).kind;
    if (kind === 'walldock' || kind === 'stand' || kind === 'stick') { // the unit seen from above, over its head
      if (kind === 'stand') k.rect(x, y, w, h, 0.05); else if (kind === 'walldock') k.rect(x, y, w, 0.02);
      rounded(k, -Math.min(w, 0.25) / 2, y + h - 0.1, Math.min(w, 0.25), 0.09, 0.02);
      k.oval(0, y + h * 0.4, 0.06, 0.06); rounded(k, -0.035, y + 0.02, 0.07, h * 0.28, 0.02);
      return;
    }
    if (kind === 'handheld') { rounded(k, -0.06, y + 0.04, 0.12, h - 0.1, 0.05); line(k, -0.02, y + h - 0.06, -0.02, y + h); line(k, 0.02, y + h - 0.06, 0.02, y + h); return; }
    rounded(k, x, y + h * 0.7, w, h * 0.28, 0.04); // floor head
    line(k, 0, y + h * 0.7, 0, y + h * 0.42);
    k.oval(0, y + h * 0.25, w * 0.3, h * 0.22);
    fine(k, () => k.oval(0, y + h * 0.25, w * 0.17, h * 0.12));
  });

  /* ---------- living extras ---------- */
  add('tv:', (k) => { // a low unit with the screen standing on it
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.015);
    fine(k, () => { for (const t of [0.33, 0.67]) line(k, x + w * t, y + h * 0.68, x + w * t, y + h); line(k, x, y + h * 0.68, x + w, y + h * 0.68); });
    solid(k, () => rounded(k, x + w * 0.13, y + h * 0.2, w * 0.74, Math.min(0.05, h * 0.14), 0.012));
    k.rect(-w * 0.08, y + h * 0.34, w * 0.16, h * 0.16, 0.015);
  });
  add('fireplace', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h * 0.72);
    k.shape([-w * 0.34, y + h * 0.72], [-w * 0.24, y + h * 0.18], [w * 0.24, y + h * 0.18], [w * 0.34, y + h * 0.72]);
    for (const px of [-0.12, 0, 0.12]) fine(k, () => rounded(k, px * w - w * 0.04, y + h * 0.4, w * 0.08, h * 0.2, w * 0.03)); // logs
    k.rect(x - 0.001, y + h * 0.72, w, h * 0.28, 0.01); // hearth
  });
  /* rugs show the pattern woven into them, the same one the 3D view draws */
  const Rugs = typeof module !== 'undefined' && module.exports ? require('./rugs.js') : root.Rugs;
  for (const style of Rugs.STYLES) add(style, (k) => Rugs.plan(k.ctx, k.el || { style }, k.w, k.h, k.colour !== false));
  /* curtains and blinds, seen from above */
  const Curtains = typeof module !== 'undefined' && module.exports ? require('./curtains.js') : root.Curtains;
  add('curtain', (k) => Curtains.plan(k.ctx, k.el || { style: 'curtain' }, k.w, k.h));
  /* cabinets, sinks, ranges, ovens and hoods fitted out by kitchen.js */
  const Kitchen = typeof module !== 'undefined' && module.exports ? require('./kitchen.js') : root.Kitchen;
  for (const style of Kitchen.PLANS) add(style, (k) => Kitchen.plan(k, style, k.el || {}, { line, dot }));
  /* vanities, the bath, closet units and the rest of interiors.js */
  const Interiors = typeof module !== 'undefined' && module.exports ? require('./interiors.js') : root.Interiors;
  for (const style of Interiors.PLANS) add(style, (k) => Interiors.plan(k, style, k.el || {}, { line, dot }));
  const Laundry = typeof module !== 'undefined' && module.exports ? require('./laundry.js') : root.Laundry;
  const Model = () => (typeof module !== 'undefined' && module.exports ? require('./model.js') : root.Model);
  const Kids = typeof module !== 'undefined' && module.exports ? require('./kids.js') : root.Kids;
  for (const style of Kids.PLANS) add(style, (k) => Kids.plan(k, style, k.el || {}, { line, dot }));
  const Nook = typeof module !== 'undefined' && module.exports ? require('./nook.js') : root.Nook;
  for (const style of Nook.PLANS) add(style, (k) => Nook.plan(k, style, k.el || {}, { line, dot }));
  const Mudroom = typeof module !== 'undefined' && module.exports ? require('./mudroom.js') : root.Mudroom;
  for (const style of Mudroom.PLANS) add(style, (k) => Mudroom.plan(k, style, k.el || {}, { line, dot }));
  for (const style of Laundry.PLANS) add(style, (k) => Laundry.plan(k, style, k.el || {}, { line, dot }));
  /* the built-out fireplaces and media walls */
  const Hearths = typeof module !== 'undefined' && module.exports ? require('./hearths.js') : root.Hearths;
  for (const style of Hearths.STYLES) add(style, (k) => {
    const { x, y, w, h, ctx } = k, p = Hearths.PLAN[style];
    if (p.slats) { // a divider: its outline and the line of its uprights
      k.rect(x, y, w, h, 0.01);
      const n = Math.max(2, Math.round(w / p.slats));
      for (let i = 1; i < n; i++) line(k, x + (w * i) / n, y + h * 0.15, x + (w * i) / n, y + h * 0.85);
      return;
    }
    if (p.things) { for (let i = 0; i < p.things; i++) k.oval(x + (w * (i + 0.5)) / p.things, 0, Math.min(w / p.things, h) * 0.34, Math.min(w / p.things, h) * 0.34); return; }
    if (p.round) { k.oval(0, 0, w / 2, h / 2); fine(k, () => k.oval(0, 0, w * 0.32, h * 0.32)); dot(k, 0, 0, k.s * 0.11); return; }
    const deep = h * p.body, wide = w * (p.fire || 0);
    if (p.bowed) { // a front that curves back to the wall
      const r = Math.min(p.bowed, w / 2, h);
      path(k, () => { ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.closePath(); });
    } else k.rect(x, y, w, h, 0.015);
    if (deep < h - 0.01) line(k, x, y + deep, x + w, y + deep); // where the hearth or shelf begins
    if (p.shelves) for (const s of [-1, 1]) line(k, (s * w * p.shelves) / 2, y, (s * w * p.shelves) / 2, y + deep);
    if (!wide) { k.rect(-w * 0.31, y, w * 0.62, h * 0.12, 0.005); return; } // the panel behind a floating unit
    const top = p.through ? y : y + deep * 0.22, tall = p.through ? h : deep * 0.78;
    k.rect(-wide / 2, top, wide, tall, 0.01);
    fine(k, () => { for (let i = -2; i <= 2; i++) line(k, (i * wide) / 6, top + tall * 0.68, (i * wide) / 6 + wide * 0.03, top + tall * 0.32); });
  });
  add('cornerfire', (k) => {
    const { x, y, w, h } = k;
    k.shape([x, y], [x + w, y], [x + w, y + h * 0.3], [x + w * 0.3, y + h], [x, y + h]);
    k.shape([x + w * 0.12, y + h * 0.45], [x + w * 0.45, y + h * 0.12], [x + w * 0.74, y + h * 0.38], [x + w * 0.38, y + h * 0.74]);
    fine(k, () => { line(k, x + w * 0.3, y + h * 0.46, x + w * 0.48, y + h * 0.3); line(k, x + w * 0.36, y + h * 0.54, x + w * 0.55, y + h * 0.38); });
  });
  add('woodstove', (k) => {
    const { x, y, w, h } = k;
    k.rect(x - 0.001, y, w, h, 0.02); // hearth pad
    rounded(k, x + w * 0.12, y + h * 0.22, w * 0.76, h * 0.62, 0.06);
    dot(k, 0, y + h * 0.2, k.s * 0.12); fine(k, () => dot(k, 0, y + h * 0.2, k.s * 0.08)); // flue
    rounded(k, x + w * 0.24, y + h * 0.7, w * 0.52, h * 0.09, 0.015); // door
  });

  /* ---------- gym ---------- */
  add('treadmill', (k) => {
    const { x, y, w, h } = k;
    for (const left of [x, x + w * 0.86]) rounded(k, left, y + h * 0.2, w * 0.14, h * 0.8, 0.04);
    k.rect(x + w * 0.14, y + h * 0.2, w * 0.72, h * 0.78, 0.02); // belt
    fine(k, () => { for (let t = 0.36; t < 0.92; t += 0.14) line(k, x + w * 0.14, y + h * t, x + w * 0.86, y + h * t); });
    rounded(k, x + w * 0.08, y, w * 0.84, h * 0.13, 0.06); // console
    k.rect(-w * 0.2, y + h * 0.03, w * 0.4, h * 0.06, 0.012);
    for (const sx of [x + w * 0.07, x + w * 0.93]) line(k, sx, y + h * 0.13, sx, y + h * 0.4);
  });
  add('exbike', (k) => {
    const { x, y, w, h } = k;
    for (const top of [y + h * 0.04, y + h * 0.9]) rounded(k, x + w * 0.1, top, w * 0.8, h * 0.06, 0.03);
    line(k, 0, y + h * 0.1, 0, y + h * 0.9);
    rounded(k, -w * 0.09, y + h * 0.16, w * 0.18, h * 0.34, w * 0.09); // flywheel
    rounded(k, x, y + h * 0.14, w, h * 0.045, 0.02); // handlebar
    for (const side of [-1, 1]) rounded(k, side * w * 0.3 - w * 0.12, y + h * 0.52, w * 0.24, h * 0.06, 0.02); // pedals
    const c = k.ctx;
    path(k, () => { c.moveTo(0, y + h * 0.66); c.quadraticCurveTo(w * 0.36, y + h * 0.84, 0, y + h * 0.84); c.quadraticCurveTo(-w * 0.36, y + h * 0.84, 0, y + h * 0.66); }); // saddle
  });
  add('elliptical', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x + w * 0.2, y, w * 0.6, h * 0.12, 0.05);
    line(k, 0, y + h * 0.12, 0, y + h * 0.3);
    k.oval(0, y + h * 0.8, w * 0.26, h * 0.16);
    for (const side of [-1, 1]) {
      rounded(k, side * w * 0.26 - w * 0.17, y + h * 0.34, w * 0.34, h * 0.42, w * 0.14);
      line(k, side * w * 0.46, y + h * 0.08, side * w * 0.32, y + h * 0.4);
      dot(k, side * w * 0.46, y + h * 0.08, 0.03);
    }
  });
  add('rower', (k) => {
    const { x, y, w, h } = k;
    k.oval(0, y + h * 0.13, w * 0.42, h * 0.11); fine(k, () => k.oval(0, y + h * 0.13, w * 0.26, h * 0.07));
    k.rect(-w * 0.07, y + h * 0.24, w * 0.14, h * 0.72, 0.02); // rail
    for (const side of [-1, 1]) rounded(k, side * w * 0.28 - w * 0.13, y + h * 0.26, w * 0.26, h * 0.08, 0.03); // footplates
    rounded(k, -w * 0.28, y + h * 0.38, w * 0.56, 0.05, 0.025); // handle
    rounded(k, -w * 0.24, y + h * 0.66, w * 0.48, h * 0.1, 0.07); // seat
    rounded(k, x + w * 0.1, y + h * 0.95, w * 0.8, h * 0.045, 0.02);
  });

  /* ---------- vehicles ---------- */
  /* A car from above: body, windscreen, roof, rear window, mirrors and lamps. */
  const car = (k, cabEnd) => {
    const { x, y, w, h, ctx } = k, side = w * 0.5;
    for (const s of [-1, 1]) rounded(k, s * side - (s > 0 ? w * 0.04 : w * 0.06), y + h * 0.3, w * 0.1, h * 0.028, w * 0.025);
    path(k, (c) => {
      c.moveTo(-w * 0.34, y); c.lineTo(w * 0.34, y);
      c.bezierCurveTo(w * 0.46, y, side * 0.94, y + h * 0.05, side * 0.94, y + h * 0.14);
      c.lineTo(side * 0.94, y + h * 0.93);
      c.quadraticCurveTo(side * 0.94, y + h, w * 0.36, y + h);
      c.lineTo(-w * 0.36, y + h);
      c.quadraticCurveTo(-side * 0.94, y + h, -side * 0.94, y + h * 0.93);
      c.lineTo(-side * 0.94, y + h * 0.14);
      c.bezierCurveTo(-side * 0.94, y + h * 0.05, -w * 0.46, y, -w * 0.34, y);
    });
    const band = (top, deep, wideTop, wideLow) => {
      ctx.beginPath(); ctx.moveTo(-wideTop, top); ctx.quadraticCurveTo(0, top - h * 0.018, wideTop, top);
      ctx.lineTo(wideLow, top + deep); ctx.lineTo(-wideLow, top + deep); ctx.closePath(); ctx.fill(); ctx.stroke();
    };
    band(y + h * 0.27, h * 0.11, w * 0.4, w * 0.34); // windscreen
    rounded(k, -w * 0.34, y + h * 0.38, w * 0.68, h * (cabEnd - 0.44), w * 0.06); // roof
    band(y + h * (cabEnd - 0.06), h * 0.06, w * 0.34, w * 0.38); // rear window
    fine(k, () => { for (const s of [-1, 1]) line(k, s * w * 0.28, y + h * 0.06, s * w * 0.36, y + h * 0.24); }); // bonnet creases
    for (const s of [-1, 1]) {
      rounded(k, s * w * 0.3 - w * 0.09, y + h * 0.015, w * 0.18, h * 0.022, 0.03);
      rounded(k, s * w * 0.31 - w * 0.09, y + h * 0.965, w * 0.18, h * 0.018, 0.02);
    }
  };
  add('car', (k) => car(k, 0.8));
  add('pickup', (k) => {
    const { x, y, w, h } = k;
    car(k, 0.56);
    k.rect(x + w * 0.08, y + h * 0.6, w * 0.84, h * 0.36, 0.05); // the open bed
    fine(k, () => { for (let i = 1; i < 6; i++) line(k, x + w * 0.08 + (w * 0.84 * i) / 6, y + h * 0.61, x + w * 0.08 + (w * 0.84 * i) / 6, y + h * 0.95); });
  });
  add('golfcart', (k) => {
    const { x, y, w, h } = k;
    for (const left of [x, x + w * 0.86]) for (const top of [y + h * 0.1, y + h * 0.7]) rounded(k, left, top, w * 0.14, h * 0.18, 0.05);
    rounded(k, x + w * 0.1, y, w * 0.8, h, 0.18);
    line(k, x + w * 0.16, y + h * 0.2, x + w * 0.84, y + h * 0.2);
    dot(k, -w * 0.2, y + h * 0.33, w * 0.11); // steering wheel
    for (const s of [-1, 1]) rounded(k, s * w * 0.2 - w * 0.16, y + h * 0.43, w * 0.32, h * 0.18, 0.07); // seats
    rounded(k, x + w * 0.18, y + h * 0.76, w * 0.64, h * 0.17, 0.05); // bag rack
  });
  /* Two wheels seen edge on, joined by a frame, with bars and a saddle. */
  const wheel = (k, cy, wide, long) => { rounded(k, -wide / 2, cy - long / 2, wide, long, wide / 2); };
  add('bike', (k) => {
    const { x, y, w, h } = k;
    wheel(k, y + h * 0.18, w * 0.09, h * 0.36); wheel(k, y + h * 0.82, w * 0.09, h * 0.36);
    for (const s of [-1, 1]) line(k, s * w * 0.03, y + h * 0.3, s * w * 0.03, y + h * 0.7);
    const c = k.ctx;
    c.beginPath(); c.moveTo(x, y + h * 0.31); c.quadraticCurveTo(0, y + h * 0.23, x + w, y + h * 0.31); c.stroke();
    for (const s of [-1, 1]) rounded(k, s * w * 0.28 - w * 0.09, y + h * 0.55, w * 0.18, h * 0.035, 0.01); // pedals
    path(k, () => { c.moveTo(0, y + h * 0.57); c.quadraticCurveTo(w * 0.24, y + h * 0.68, 0, y + h * 0.67); c.quadraticCurveTo(-w * 0.24, y + h * 0.68, 0, y + h * 0.57); });
  });
  add('motorcycle', (k) => {
    const { x, y, w, h, ctx } = k;
    wheel(k, y + h * 0.13, w * 0.18, h * 0.26); wheel(k, y + h * 0.85, w * 0.24, h * 0.3);
    ctx.beginPath(); ctx.moveTo(x, y + h * 0.31); ctx.quadraticCurveTo(0, y + h * 0.23, x + w, y + h * 0.31); ctx.stroke();
    for (const s of [-1, 1]) rounded(k, s * w * 0.46 - w * 0.07, y + h * 0.29, w * 0.14, h * 0.03, 0.015);
    path(k, (c) => { // tank and tail
      c.moveTo(-w * 0.12, y + h * 0.3); c.lineTo(w * 0.12, y + h * 0.3);
      c.bezierCurveTo(w * 0.36, y + h * 0.36, w * 0.3, y + h * 0.5, w * 0.13, y + h * 0.54);
      c.lineTo(w * 0.17, y + h * 0.78); c.quadraticCurveTo(0, y + h * 0.82, -w * 0.17, y + h * 0.78);
      c.lineTo(-w * 0.13, y + h * 0.54);
      c.bezierCurveTo(-w * 0.3, y + h * 0.5, -w * 0.36, y + h * 0.36, -w * 0.12, y + h * 0.3);
    });
    rounded(k, -w * 0.13, y + h * 0.54, w * 0.26, h * 0.2, w * 0.12); // seat
    dot(k, 0, y + h * 0.4, w * 0.07);
  });
  add('mower', (k) => {
    const { x, y, w, h } = k;
    k.stroke([x + w * 0.2, y + h * 0.44], [x + w * 0.14, y], [-x - w * 0.14, y], [-x - w * 0.2, y + h * 0.44]);
    rounded(k, x + w * 0.1, y + h * 0.02, w * 0.8, h * 0.035, 0.015);
    for (const left of [x, x + w * 0.88]) for (const top of [y + h * 0.46, y + h * 0.84]) rounded(k, left, top, w * 0.12, h * 0.14, 0.03);
    rounded(k, x + w * 0.1, y + h * 0.42, w * 0.8, h * 0.56, 0.16);
    dot(k, 0, y + h * 0.7, w * 0.24); fine(k, () => dot(k, 0, y + h * 0.7, w * 0.15)); dot(k, 0, y + h * 0.7, w * 0.05);
  });
  add('wheelchair', (k) => {
    const { x, y, w, h } = k;
    for (const left of [x, x + w - 0.07]) rounded(k, left, y + h * 0.02, 0.07, h * 0.58, 0.03); // large wheels
    rounded(k, x + 0.09, y + h * 0.1, w - 0.18, h * 0.5, 0.05);
    rounded(k, x + 0.09, y + h * 0.06, w - 0.18, 0.07, 0.03);
    for (const s of [-1, 1]) {
      line(k, s * w * 0.24, y + h * 0.6, s * w * 0.2, y + h * 0.82);
      rounded(k, s * w * 0.18 - 0.07, y + h * 0.8, 0.14, h * 0.12, 0.03); // footplates
      rounded(k, s * w * 0.4 - 0.025, y + h * 0.66, 0.05, 0.12, 0.025); // castors
    }
  });

  /* ---------- plants ---------- */
  /* A steady scatter, so a plant looks the same every time it is drawn. */
  const spread = (i, of = 1) => (((i + 1) * 0.6180339887 * of) % 1);
  /* One pointed leaf from (x, y) heading `turn`, with its midrib. */
  const leaf = (k, x, y, turn, long, wide, rib = true) => {
    const c = k.ctx, tx = x + Math.cos(turn) * long, ty = y + Math.sin(turn) * long;
    const mx = x + Math.cos(turn) * long * 0.5, my = y + Math.sin(turn) * long * 0.5;
    const sx = -Math.sin(turn) * wide, sy = Math.cos(turn) * wide;
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(mx + sx, my + sy, tx, ty);
    c.quadraticCurveTo(mx - sx, my - sy, x, y);
    c.fill(); c.stroke();
    if (rib) fine(k, () => line(k, x, y, x + (tx - x) * 0.72, y + (ty - y) * 0.72));
  };
  /* A canopy edge made of uneven scallops. */
  const canopy = (k, cx, cy, r, n, bump, turned = 0) => {
    const c = k.ctx;
    const at = (a, m) => [cx + Math.cos(a) * m, cy + Math.sin(a) * m];
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = turned + (TAU * i) / n, here = r * (1 - bump * (0.6 + 0.8 * spread(i % n)));
      if (!i) c.moveTo(...at(a, here));
      else c.quadraticCurveTo(...at(a - TAU / n / 2, r * (1 + bump * 0.5)), ...at(a, here));
    }
    c.closePath(); c.fill(); c.stroke();
  };
  /* Limbs that fork, seen from above. */
  const limbs = (k, r, n) => {
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n + spread(i) * 0.5, reach = r * (0.65 + 0.3 * spread(i, 3));
      const mx = Math.cos(a) * reach * 0.55, my = Math.sin(a) * reach * 0.55;
      line(k, 0, 0, mx, my);
      fine(k, () => { for (const bend of [-0.45, 0.4]) line(k, mx, my, mx + Math.cos(a + bend) * reach * 0.45, my + Math.sin(a + bend) * reach * 0.45); });
    }
  };
  const blossom = (k, cx, cy, r) => {
    for (let i = 0; i < 5; i++) dot(k, cx + Math.cos((TAU * i) / 5) * r * 0.62, cy + Math.sin((TAU * i) / 5) * r * 0.62, r * 0.45);
    dot(k, cx, cy, r * 0.28);
  };
  const frond = (k, turn, long) => {
    const c = k.ctx, tx = Math.cos(turn) * long, ty = Math.sin(turn) * long;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(tx * 0.55 - ty * 0.14, ty * 0.55 + tx * 0.14, tx, ty); c.stroke();
    fine(k, () => {
      for (let t = 0.22; t < 0.95; t += 0.12) {
        const bow = 2 * t * (1 - t);
        const px = bow * (tx * 0.55 - ty * 0.14) + t * t * tx, py = bow * (ty * 0.55 + tx * 0.14) + t * t * ty;
        for (const side of [-1, 1]) line(k, px, py, px + Math.cos(turn + side * 0.9) * long * 0.2 * (1 - t * 0.6), py + Math.sin(turn + side * 0.9) * long * 0.2 * (1 - t * 0.6));
      }
    });
  };
  const radius = (k) => k.s / 2;
  const squash = (k, fn) => { const c = k.ctx; c.save(); c.scale(k.w / k.s, k.h / k.s); fn(); c.restore(); };

  add('tree', (k) => squash(k, () => { const r = radius(k); canopy(k, 0, 0, r, 13, 0.09); limbs(k, r, 6); dot(k, 0, 0, r * 0.08); }));
  add('leafytree', (k) => squash(k, () => {
    const r = radius(k);
    canopy(k, 0, 0, r, 15, 0.1);
    for (let i = 0; i < 5; i++) { const a = (TAU * i) / 5 + 0.4; canopy(k, Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.34, 7, 0.14, a); }
    canopy(k, 0, 0, r * 0.32, 7, 0.14);
  }));
  add('baretree', (k) => squash(k, () => { const r = radius(k); dashed(k, () => { k.ctx.beginPath(); k.ctx.arc(0, 0, r * 0.98, 0, TAU); k.ctx.stroke(); }); limbs(k, r * 1.05, 9); dot(k, 0, 0, r * 0.1); }));
  add('flowertree', (k) => squash(k, () => {
    const r = radius(k);
    canopy(k, 0, 0, r, 12, 0.09);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, m = r * (0.2 + 0.52 * spread(i)); blossom(k, Math.cos(a) * m, Math.sin(a) * m, r * 0.11); }
  }));
  add('fruittree', (k) => squash(k, () => {
    const r = radius(k);
    canopy(k, 0, 0, r, 12, 0.09); limbs(k, r * 0.7, 5);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, m = r * (0.3 + 0.48 * spread(i)); solid(k, () => dot(k, Math.cos(a) * m, Math.sin(a) * m, r * 0.045)); }
  }));
  add('willow', (k) => squash(k, () => {
    const r = radius(k), c = k.ctx;
    canopy(k, 0, 0, r, 26, 0.07);
    for (let i = 0; i < 22; i++) {
      const a = (TAU * i) / 22;
      c.beginPath(); c.moveTo(0, 0);
      c.quadraticCurveTo(Math.cos(a - 0.35) * r * 0.55, Math.sin(a - 0.35) * r * 0.55, Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); c.stroke();
    }
  }));
  add('pine', (k) => squash(k, () => {
    const r = radius(k);
    for (const [size, n, turn] of [[1, 15, 0], [0.68, 12, 0.2], [0.38, 9, 0.5]]) {
      k.shape(...Array.from({ length: n * 2 }, (_, i) => { const a = turn + (TAU * i) / (n * 2), m = r * size * (i % 2 ? 0.74 : 1); return [Math.cos(a) * m, Math.sin(a) * m]; }));
    }
    dot(k, 0, 0, r * 0.05);
  }));
  add('palm', (k) => squash(k, () => { const r = radius(k); for (let i = 0; i < 9; i++) frond(k, (TAU * i) / 9 + spread(i) * 0.35, r * (0.85 + 0.15 * spread(i, 5))); dot(k, 0, 0, r * 0.1); fine(k, () => dot(k, 0, 0, r * 0.055)); }));
  add('treegroup', (k) => {
    for (const [px, py, size] of [[-0.2, -0.12, 0.3], [0.22, -0.18, 0.24], [0.1, 0.2, 0.32]]) {
      const cx = px * k.w, cy = py * k.h, r = size * k.s;
      canopy(k, cx, cy, r, 11, 0.1); dot(k, cx, cy, r * 0.08); spokes(k, cx, cy, r * 0.08, r * 0.55, 5, size * 9);
    }
  });
  add('shrub', (k) => squash(k, () => { const r = radius(k); canopy(k, 0, 0, r, 9, 0.18); canopy(k, 0, 0, r * 0.55, 6, 0.22, 0.5); dot(k, 0, 0, r * 0.07); }));
  add('boxwood', (k) => { dot(k, 0, 0, k.s / 2); fine(k, () => { for (let i = 0; i < 18; i++) { const a = i * 2.4, m = k.s * 0.4 * Math.sqrt((i + 0.5) / 18); dot(k, Math.cos(a) * m, Math.sin(a) * m, k.s * 0.035); } }); });
  add('flowershrub', (k) => squash(k, () => { const r = radius(k); canopy(k, 0, 0, r, 9, 0.16); for (const [px, py] of [[0, 0], [-0.45, -0.28], [0.42, -0.34], [0.35, 0.4], [-0.36, 0.38]]) blossom(k, px * r, py * r, r * 0.2); }));
  add('grasses', (k) => squash(k, () => {
    const r = radius(k), c = k.ctx;
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, long = r * (0.55 + 0.45 * spread(i));
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a + 0.4) * long * 0.6, Math.sin(a + 0.4) * long * 0.6, Math.cos(a) * long, Math.sin(a) * long); c.stroke();
    }
  }));
  add('hedge', (k) => {
    const n = Math.max(2, Math.round(k.w / (k.h * 0.7)));
    for (let i = 0; i < n; i++) canopy(k, k.x + (k.w * (i + 0.5)) / n, 0, Math.min(k.h / 2, (k.w / n) * 0.62), 8, 0.14, i);
  });
  add('flowerbed', (k) => {
    k.rect(k.x, k.y, k.w, k.h, k.s * 0.4);
    const n = Math.max(4, Math.round(k.w / (k.h * 0.34)));
    for (let i = 0; i < n; i++) blossom(k, k.x + (k.w * (i + 0.5)) / n, (i % 2 ? 1 : -1) * k.h * 0.18, Math.min(k.h * 0.19, (k.w / n) * 0.5));
  });
  add('planter', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.02); k.rect(k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08, 0.01);
    const n = Math.max(2, Math.round(k.w / (k.h * 0.7)));
    for (let i = 0; i < n; i++) canopy(k, k.x + (k.w * (i + 0.5)) / n, 0, Math.min(k.h * 0.4, (k.w / n) * 0.5), 7, 0.2, i);
  });
  add('lawn', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.05);
    fine(k, () => {
      for (let row = 0, py = k.y + 0.25; py < -k.y - 0.15; row++, py += 0.45) {
        for (let px = k.x + (row % 2 ? 0.45 : 0.2); px < -k.x - 0.15; px += 0.5) k.stroke([px - 0.07, py - 0.06], [px, py + 0.05], [px + 0.07, py - 0.07]);
      }
    });
  });

  /* Potted plants. The pot first, then what grows out of it. */
  const pot = (k, r) => { dot(k, 0, 0, r); fine(k, () => dot(k, 0, 0, r * 0.82)); };
  add('plant:monstera', (k) => squash(k, () => {
    const r = radius(k);
    pot(k, r * 0.55);
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6 + spread(i) * 0.4;
      leaf(k, 0, 0, a, r * 0.98, r * 0.55);
      fine(k, () => { for (const t of [0.5, 0.68]) for (const s of [-1, 1]) line(k, Math.cos(a) * r * t, Math.sin(a) * r * t, Math.cos(a + s * 0.24) * r * (t + 0.14), Math.sin(a + s * 0.24) * r * (t + 0.14)); });
    }
  }));
  add('plant:fern', (k) => squash(k, () => { const r = radius(k); pot(k, r * 0.45); for (let i = 0; i < 11; i++) frond(k, (TAU * i) / 11, r * (0.8 + 0.2 * spread(i))); }));
  add('plant:snake', (k) => squash(k, () => { const r = radius(k); pot(k, r * 0.7); for (let i = 0; i < 9; i++) leaf(k, Math.cos(i * 2.4) * r * 0.2, Math.sin(i * 2.4) * r * 0.2, i * 2.4, r * (0.55 + 0.25 * spread(i)), r * 0.16); }));
  add('plant:cactus', (k) => squash(k, () => {
    const r = radius(k);
    pot(k, r);
    const stem = (cx, cy, size) => { dot(k, cx, cy, size); fine(k, () => spokes(k, cx, cy, size * 0.25, size, 8)); spokes(k, cx, cy, size, size * 1.22, 8, 0.4); };
    stem(-r * 0.14, -r * 0.08, r * 0.38); stem(r * 0.36, r * 0.26, r * 0.22);
  }));
  add('plant:succulent', (k) => squash(k, () => {
    const r = radius(k);
    pot(k, r);
    for (const [size, n, turn] of [[0.8, 8, 0], [0.55, 6, 0.5], [0.32, 5, 0.2]]) for (let i = 0; i < n; i++) leaf(k, 0, 0, turn + (TAU * i) / n, r * size, r * size * 0.45, false);
  }));
  add('plant:bamboo', (k) => squash(k, () => {
    const r = radius(k);
    pot(k, r * 0.62);
    for (let i = 0; i < 12; i++) leaf(k, Math.cos(i * 2.4) * r * 0.3, Math.sin(i * 2.4) * r * 0.3, i * 2.4 + 0.5, r * 0.68, r * 0.13);
    for (let i = 0; i < 5; i++) dot(k, Math.cos(i * 1.9) * r * 0.24, Math.sin(i * 1.9) * r * 0.24, r * 0.06);
  }));
  add('plant:flowering', (k) => squash(k, () => {
    const r = radius(k);
    pot(k, r * 0.72);
    for (let i = 0; i < 7; i++) leaf(k, 0, 0, (TAU * i) / 7 + 0.3, r, r * 0.32);
    for (const [px, py] of [[0, 0], [-0.4, -0.22], [0.38, -0.2], [0.04, 0.44]]) blossom(k, px * r, py * r, r * 0.22);
  }));
  add('plant:fig', (k) => squash(k, () => { const r = radius(k); pot(k, r * 0.5); for (let i = 0; i < 13; i++) { const a = i * 2.4, m = r * 0.5 * Math.sqrt((i + 0.5) / 13); leaf(k, Math.cos(a) * m, Math.sin(a) * m, a, r * 0.5, r * 0.32); } }));
  add('plant:olive', (k) => squash(k, () => { const r = radius(k); canopy(k, 0, 0, r, 14, 0.1); limbs(k, r * 0.75, 5); fine(k, () => { for (let i = 0; i < 20; i++) { const a = i * 2.4, m = r * 0.78 * Math.sqrt((i + 0.5) / 20); leaf(k, Math.cos(a) * m, Math.sin(a) * m, a + 1, r * 0.17, r * 0.06, false); } }); dot(k, 0, 0, r * 0.07); }));
  add('plant:palm', (k) => squash(k, () => { const r = radius(k); pot(k, r * 0.4); for (let i = 0; i < 7; i++) frond(k, (TAU * i) / 7 + 0.2, r); dot(k, 0, 0, r * 0.08); }));
  add('plant:trailing', (k) => squash(k, () => {
    const r = radius(k), c = k.ctx;
    pot(k, r * 0.45);
    for (let i = 0; i < 7; i++) {
      const a = (TAU * i) / 7, bx = Math.cos(a + 0.5) * r * 0.6, by = Math.sin(a + 0.5) * r * 0.6, tx = Math.cos(a) * r * 0.92, ty = Math.sin(a) * r * 0.92;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(bx, by, tx, ty); c.stroke();
      for (const t of [0.45, 0.72, 1]) dot(k, 2 * t * (1 - t) * bx + t * t * tx, 2 * t * (1 - t) * by + t * t * ty, r * 0.08);
    }
  }));
  add('plant:herbs', (k) => {
    k.rect(k.x, k.y, k.w, k.h, k.s * 0.2);
    const n = Math.max(3, Math.round(k.w / (k.h * 0.8)));
    for (let i = 0; i < n; i++) {
      const cx = k.x + (k.w * (i + 0.5)) / n, r = Math.min(k.h * 0.4, (k.w / n) * 0.48);
      for (let j = 0; j < 5; j++) leaf(k, cx, 0, i + (TAU * j) / 5, r, r * 0.42, false);
    }
  });

  /* ---------- window seats and built-ins ---------- */
  const cushions = (k, x, y, w, h, n) => { for (let i = 0; i < n; i++) rounded(k, x + (w * i) / n + 0.02, y, w / n - 0.04, h, 0.06); };
  const seats = (w) => Math.max(1, Math.round(w / 0.7));
  const seatRun = (k, x, y, w, h) => {
    k.rect(x, y, w, h, 0.02);
    rounded(k, x + 0.05, y + 0.04, w - 0.1, h * 0.26, 0.05); // back cushion
    cushions(k, x + 0.03, y + h * 0.34, w - 0.06, h * 0.6, seats(w));
  };
  add('windowseat', (k) => {
    seatRun(k, k.x, k.y, k.w, k.h);
    for (const left of [k.x + 0.08, -k.x - 0.08 - k.h * 0.55]) pillow(k, left, k.y + k.h * 0.18, k.h * 0.55, k.h * 0.34);
  });
  add('windowseatstore', (k) => {
    seatRun(k, k.x, k.y, k.w, k.h * 0.82);
    const n = Math.max(2, Math.round(k.w / 0.6));
    k.rect(k.x, k.y + k.h * 0.82, k.w, k.h * 0.18);
    columns(k, k.x, k.y + k.h * 0.82, k.w, k.h * 0.18, n);
    for (let i = 0; i < n; i++) line(k, k.x + (k.w * (i + 0.5)) / n - 0.05, -k.y - k.h * 0.09, k.x + (k.w * (i + 0.5)) / n + 0.05, -k.y - k.h * 0.09);
  });
  add('bayseat', (k) => {
    const { x, y, w, h } = k, in1 = w * 0.2;
    k.shape([x + in1, y], [-x - in1, y], [-x, -y], [x, -y]);
    k.shape([x + in1 + 0.06, y + 0.07], [-x - in1 - 0.06, y + 0.07], [-x - 0.14, -y - 0.07], [x + 0.14, -y - 0.07]);
    line(k, x + in1 + 0.06, y + 0.07, x + w * 0.28, -y - 0.07); line(k, -x - in1 - 0.06, y + 0.07, -x - w * 0.28, -y - 0.07);
    pillow(k, -w * 0.16, y + h * 0.14, w * 0.32, h * 0.3);
  });
  add('seatshelves', (k) => {
    const side = Math.min(0.45, k.w * 0.22);
    for (const left of [k.x, -k.x - side]) { k.rect(left, k.y, side, k.h); for (let s = left + 0.1; s < left + side - 0.05; s += 0.1) line(k, s, k.y + k.h * 0.15, s, k.y + k.h * 0.85); }
    seatRun(k, k.x + side, k.y, k.w - 2 * side, k.h);
  });
  add('banquette', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.02);
    cushions(k, k.x + 0.02, k.y + 0.03, k.w - 0.04, k.h * 0.28, seats(k.w));
    rounded(k, k.x + 0.04, k.y + k.h * 0.35, k.w - 0.08, k.h * 0.6, 0.06);
  });
  const cornerBench = (k, deep) => {
    const { x, y, w, h } = k;
    k.shape([x, y], [-x, y], [-x, y + deep], [x + deep, y + deep], [x + deep, -y], [x, -y]);
    k.stroke([x + deep * 0.3, -y], [x + deep * 0.3, y + deep * 0.3], [-x, y + deep * 0.3]);
    for (let s = x + deep; s < -x - 0.2; s += 0.6) line(k, s, y + deep * 0.3, s, y + deep);
    for (let s = y + deep; s < -y - 0.2; s += 0.6) line(k, x + deep * 0.3, s, x + deep, s);
  };
  add('lbanquette', (k) => cornerBench(k, Math.min(0.6, k.s * 0.4)));
  add('nook', (k) => {
    const deep = Math.min(0.55, k.s * 0.3), { x, y, w, h } = k;
    cornerBench(k, deep);
    k.rect(x + deep + 0.08, y + deep + 0.08, w - deep - 0.55, h - deep - 0.55, 0.08); // table
    for (const t of [0.3, 0.72]) k.chair(x + deep + (w - deep) * t, -y - 0.22, 0.4, 0);
    k.chair(-x - 0.22, y + deep + (h - deep) * 0.4, 0.4, -Math.PI / 2);
  });
  add('mudbench', (k) => {
    const n = Math.max(2, Math.round(k.w / 0.45));
    k.rect(k.x, k.y, k.w, k.h);
    columns(k, k.x, k.y, k.w, k.h * 0.4, n);
    line(k, k.x, k.y + k.h * 0.4, -k.x, k.y + k.h * 0.4);
    for (let i = 0; i < n; i++) dot(k, k.x + (k.w * (i + 0.5)) / n, k.y + k.h * 0.12, 0.025);
    cushions(k, k.x + 0.02, k.y + k.h * 0.48, k.w - 0.04, k.h * 0.46, n);
  });
  add('murphy', (k) => {
    const deep = Math.min(0.45, k.h * 0.2);
    k.rect(k.x, k.y, k.w, deep); cross(k, k.x, k.y, k.w, deep);
    dashed(k, () => { k.ctx.strokeRect(k.x + 0.08, k.y + deep, k.w - 0.16, k.h - deep); k.ctx.strokeRect(k.x + 0.2, k.y + deep + 0.1, k.w - 0.4, 0.35); });
  });
  add('builtindesk', (k) => {
    const side = Math.min(0.45, k.w * 0.22);
    if (k.on('top')) k.rect(k.x, k.y, k.w, k.h * 0.6);
    for (const [id, left] of [['left', k.x], ['right', -k.x - side]]) if (k.on(id)) { k.rect(left, k.y, side, k.h * 0.6); line(k, left, k.y + k.h * 0.3, left + side, k.y + k.h * 0.3); }
    const size = k.el.chairW > 0 ? k.el.chairW : Math.min(0.5, k.h * 0.45), tucked = k.y + k.h * 0.6 - size / 2 + 0.07;
    if (k.on('chair') && !k.el.noChairs) k.chair(0, tucked + (-k.y - size / 2 - tucked) * Kids.pulled(k.el), size, 0);
  });

  /* ---------- pools ---------- */
  const ripples = (k, spots) => fine(k, () => {
    const c = k.ctx, long = Math.min(0.5, k.s * 0.14);
    for (const [px, py] of spots) {
      const cx = px * k.w, cy = py * k.h;
      c.beginPath(); c.moveTo(cx - long, cy); c.quadraticCurveTo(cx - long / 2, cy - long * 0.35, cx, cy); c.quadraticCurveTo(cx + long / 2, cy + long * 0.35, cx + long, cy); c.stroke();
    }
  });
  const SPOTS = [[-0.18, -0.16], [0.2, 0.02], [-0.08, 0.2]];
  const COPING = 0.2;
  const basinPool = (k, r) => { rounded(k, k.x, k.y, k.w, k.h, r + COPING * 0.5); rounded(k, k.x + COPING, k.y + COPING, k.w - 2 * COPING, k.h - 2 * COPING, r); };
  const steps = (k, x, y, w) => { for (let i = 1; i <= 3; i++) line(k, x + i * 0.25, y, x + i * 0.25, y + w); };
  add('swimpool', (k) => { basinPool(k, 0.05); steps(k, k.x + COPING, k.y + COPING, k.h - 2 * COPING); ripples(k, SPOTS); });
  add('lappool', (k) => {
    basinPool(k, 0.05);
    const n = Math.max(1, Math.round(k.h / 1.25));
    dashed(k, () => { for (let i = 1; i < n; i++) line(k, k.x + 0.6, k.y + (k.h * i) / n, -k.x - 0.6, k.y + (k.h * i) / n); });
    for (let i = 0; i < n; i++) { const py = k.y + (k.h * (i + 0.5)) / n; for (const [from, to] of [[k.x + COPING, k.x + 0.9], [-k.x - COPING, -k.x - 0.9]]) { line(k, from, py, to, py); line(k, to, py - 0.2, to, py + 0.2); } }
  });
  add('plungepool', (k) => { basinPool(k, 0.12); rows(k, k.x + COPING, k.y + COPING, k.w - 2 * COPING, 0.75, 3); ripples(k, [[0, 0.12], [0.08, 0.28]]); });
  const outline = (k, pts, inset) => { // a smooth closed shape through points given as fractions of the box
    const c = k.ctx, p = pts.map(([px, py]) => [px * (k.w - 2 * inset), py * (k.h - 2 * inset)]);
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    c.beginPath(); c.moveTo(...mid(p[p.length - 1], p[0]));
    p.forEach((q, i) => c.quadraticCurveTo(...q, ...mid(q, p[(i + 1) % p.length])));
    c.closePath(); c.fill(); c.stroke();
  };
  const moved = (c, dx, dy) => ({
    beginPath: () => c.beginPath(),
    moveTo: (x, y) => c.moveTo(x + dx, y + dy),
    quadraticCurveTo: (a, b, x, y) => c.quadraticCurveTo(a + dx, b + dy, x + dx, y + dy),
    closePath: () => c.closePath(),
    fill: () => c.fill(),
    stroke: () => c.stroke(),
  });
  const KIDNEY = [[-0.36, -0.52], [0, -0.28], [0.34, -0.52], [0.54, -0.2], [0.52, 0.34], [0.24, 0.54], [-0.28, 0.54], [-0.54, 0.3], [-0.54, -0.26]];
  const FREEFORM = [[-0.2, -0.54], [0.16, -0.4], [0.46, -0.48], [0.56, -0.05], [0.3, 0.2], [0.42, 0.52], [-0.02, 0.5], [-0.3, 0.36], [-0.56, 0.4], [-0.5, -0.08], [-0.5, -0.46]];
  add('kidneypool', (k) => { outline(k, KIDNEY, 0); outline(k, KIDNEY, COPING); ripples(k, SPOTS); });
  add('freepool', (k) => { outline(k, FREEFORM, 0); outline(k, FREEFORM, COPING); ripples(k, SPOTS); });
  add('ovalpool', (k) => { k.oval(0, 0, k.w / 2, k.h / 2); k.oval(0, 0, k.w / 2 - COPING, k.h / 2 - COPING); ripples(k, SPOTS); });
  add('romanpool', (k) => {
    const c = k.ctx;
    for (const inset of [0, COPING]) {
      const hh = k.h / 2 - inset, hw = k.w / 2 - inset, r = hh * 0.62;
      c.beginPath(); c.moveTo(-hw + r, -hh); c.lineTo(hw - r, -hh); c.lineTo(hw - r, -r); c.arc(hw - r, 0, r, -Math.PI / 2, Math.PI / 2); c.lineTo(hw - r, hh);
      c.lineTo(-hw + r, hh); c.lineTo(-hw + r, r); c.arc(-hw + r, 0, r, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill(); c.stroke();
    }
    ripples(k, SPOTS);
  });
  add('lpool', (k) => {
    const { x, y, w, h } = k, t = COPING, cx = w * 0.1, cy = h * 0.05;
    k.shape([x, y], [-x, y], [-x, -y], [cx, -y], [cx, cy], [x, cy]);
    k.shape([x + t, y + t], [-x - t, y + t], [-x - t, -y - t], [cx + t, -y - t], [cx + t, cy - t], [x + t, cy - t]);
    steps(k, x + t, y + t, cy - y - 2 * t); ripples(k, [[0.28, -0.2], [0.3, 0.24], [-0.02, -0.22]]);
  });
  add('spapool', (k) => {
    basinPool(k, 0.05); steps(k, k.x + COPING, k.y + COPING, k.h - 2 * COPING);
    const r = Math.min(1.1, k.s * 0.32);
    dot(k, -k.x - r * 0.7, -k.y - r * 0.7, r); dot(k, -k.x - r * 0.7, -k.y - r * 0.7, r - COPING);
    ripples(k, [[-0.18, -0.16], [-0.04, 0.2]]);
  });

  /* ---------- ground ---------- */
  add('deck', (k) => {
    k.rect(k.x, k.y, k.w, k.h);
    const n = Math.max(3, Math.round(k.h / 0.15));
    fine(k, () => {
      rows(k, k.x, k.y, k.w, k.h, n);
      for (let i = 0; i < n; i++) for (let px = k.x + 0.4 + spread(i) * 1.4; px < -k.x - 0.1; px += 1.8) line(k, px, k.y + (k.h * i) / n, px, k.y + (k.h * (i + 1)) / n);
    });
  });
  // a porch or balcony: boards, the guard round its open sides, and the porch's steps coming off the front (+y)
  const railed = (k) => {
    k.rect(k.x, k.y, k.w, k.h);
    const n = Math.max(3, Math.round(k.h / 0.15));
    fine(k, () => rows(k, k.x, k.y, k.w, k.h, n));
    line(k, k.x + 0.07, k.y, k.x + 0.07, -k.y - 0.07); line(k, -k.x - 0.07, k.y, -k.x - 0.07, -k.y - 0.07);
    line(k, k.x + 0.07, -k.y - 0.07, -k.x - 0.07, -k.y - 0.07);
  };
  add('balcony', railed);
  add('porch', (k) => {
    railed(k);
    const half = Math.min(0.6, k.w / 2);
    for (const out of [0.28, 0.56]) line(k, -half, -k.y + out, half, -k.y + out);
    line(k, -half, -k.y, -half, -k.y + 0.56); line(k, half, -k.y, half, -k.y + 0.56);
  });
  add('gardensteps', (k) => {
    k.rect(k.x, k.y, k.w, k.h);
    const n = Math.max(3, Math.round(k.h / 0.3));
    for (let i = 1; i < n; i++) line(k, k.x, k.y + (k.h * i) / n, -k.x, k.y + (k.h * i) / n);
  });
  add('paving', (k) => { k.rect(k.x, k.y, k.w, k.h); fine(k, () => { columns(k, k.x, k.y, k.w, k.h, Math.max(2, Math.round(k.w / 0.6))); rows(k, k.x, k.y, k.w, k.h, Math.max(2, Math.round(k.h / 0.6))); }); });
  add('pavers', (k) => {
    k.rect(k.x, k.y, k.w, k.h);
    const n = Math.max(3, Math.round(k.h / 0.2));
    fine(k, () => {
      rows(k, k.x, k.y, k.w, k.h, n);
      for (let i = 0; i < n; i++) for (let px = k.x + (i % 2 ? 0.2 : 0.4); px < -k.x - 0.05; px += 0.4) line(k, px, k.y + (k.h * i) / n, px, k.y + (k.h * (i + 1)) / n);
    });
  });
  add('gravel', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.05);
    const n = Math.min(260, Math.round(k.w * k.h * 14));
    fine(k, () => { for (let i = 0; i < n; i++) dot(k, k.x + 0.08 + spread(i) * (k.w - 0.16), k.y + 0.08 + spread(i, 2.7) * (k.h - 0.16), 0.025); });
  });
  add('driveway', (k) => { k.rect(k.x, k.y, k.w, k.h); dashed(k, () => { for (const px of [-k.w * 0.25, k.w * 0.25]) line(k, px, k.y + 0.2, px, -k.y - 0.2); }); });
  add('concreteslab', (k) => {
    k.rect(k.x, k.y, k.w, k.h);
    const n = Math.max(1, Math.round(k.h / 1.2));
    fine(k, () => { for (let i = 1; i < n; i++) line(k, k.x, k.y + (k.h * i) / n, -k.x, k.y + (k.h * i) / n); });
  });
  add('asphalt', (k) => {
    k.rect(k.x, k.y, k.w, k.h);
    const n = Math.min(200, Math.round(k.w * k.h * 8));
    fine(k, () => { for (let i = 0; i < n; i++) dot(k, k.x + 0.08 + spread(i, 5.1) * (k.w - 0.16), k.y + 0.08 + spread(i, 1.3) * (k.h - 0.16), 0.012); });
  });
  add('mulch soil', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.08);
    const n = Math.min(200, Math.round(k.w * k.h * 10));
    fine(k, () => {
      for (let i = 0; i < n; i++) {
        const px = k.x + 0.1 + spread(i, 3.3) * (k.w - 0.2), py = k.y + 0.1 + spread(i, 4.4) * (k.h - 0.2);
        line(k, px - 0.035, py, px + 0.035, py + (i % 2 ? 0.03 : -0.03));
      }
    });
  });
  add('turf', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.05); k.rect(k.x + 0.06, k.y + 0.06, k.w - 0.12, k.h - 0.12, 0.04);
    fine(k, () => { for (let px = k.x + 0.3; px < -k.x - 0.15; px += 0.3) line(k, px, k.y + 0.12, px, -k.y - 0.12); });
  });
  add('levelpoint', (k) => {
    k.oval(0, 0, k.w * 0.3, k.h * 0.3);
    line(k, k.x, 0, -k.x, 0); line(k, 0, k.y, 0, -k.y);
  });
  add('terrace', (k) => {
    dashed(k, () => k.rect(k.x, k.y, k.w, k.h));
    k.mark('LEVEL', Math.min(k.s * 0.22, 0.25));
  });
  add('parking', (k) => { k.stroke([k.x, -k.y], [k.x, k.y], [-k.x, k.y], [-k.x, -k.y]); k.mark('P', k.s * 0.3); });

  /* ---------- outdoor living and play ---------- */
  add('outdoorkitchen', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.02);
    k.rect(x + w * 0.08, y + h * 0.12, w * 0.34, h * 0.76, 0.03); columns(k, x + w * 0.08, y + h * 0.12, w * 0.34, h * 0.76, 7);
    rounded(k, x + w * 0.56, y + h * 0.2, w * 0.18, h * 0.62, 0.05); dot(k, x + w * 0.65, y + h * 0.12, 0.025);
    dot(k, x + w * 0.87, y + h * 0.5, Math.min(h * 0.24, w * 0.07));
  });
  add('pizzaoven', (k) => { rounded(k, k.x, k.y, k.w, k.h, k.s * 0.45); dot(k, 0, -k.h * 0.05, k.s * 0.3); k.rect(-k.w * 0.18, -k.y - k.h * 0.18, k.w * 0.36, k.h * 0.18); dot(k, 0, k.y + k.h * 0.14, k.s * 0.07); });
  add('gazebo', (k) => {
    const pts = (m) => Array.from({ length: 8 }, (_, i) => [Math.cos((TAU * (i + 0.5)) / 8) * (k.w / 2) * m, Math.sin((TAU * (i + 0.5)) / 8) * (k.h / 2) * m]);
    k.shape(...pts(1)); k.shape(...pts(0.86));
    for (const [px, py] of pts(0.93)) { line(k, 0, 0, px, py); solid(k, () => dot(k, px, py, 0.07)); }
    dot(k, 0, 0, 0.1);
  });
  add('hammock', (k) => {
    const c = k.ctx;
    for (const px of [k.x + 0.06, -k.x - 0.06]) dot(k, px, 0, 0.06);
    c.beginPath(); c.moveTo(k.x + 0.35, -k.h * 0.18); c.quadraticCurveTo(0, k.y, -k.x - 0.35, -k.h * 0.18); c.lineTo(-k.x - 0.35, k.h * 0.18); c.quadraticCurveTo(0, -k.y, k.x + 0.35, k.h * 0.18); c.closePath(); c.fill(); c.stroke();
    for (const [from, to] of [[k.x + 0.06, k.x + 0.35], [-k.x - 0.06, -k.x - 0.35]]) for (const py of [-k.h * 0.18, 0, k.h * 0.18]) line(k, from, 0, to, py);
    pillow(k, k.x + 0.42, -k.h * 0.18, 0.32, k.h * 0.36);
  });
  add('trampoline', (k) => { circleSymbol(k); dot(k, 0, 0, k.s * 0.4); spokes(k, 0, 0, k.s * 0.4, k.s * 0.5, 20); });
  add('swingset', (k) => {
    line(k, k.x, 0, -k.x, 0);
    for (const px of [k.x + 0.05, -k.x - 0.05]) { line(k, px, k.y, px, -k.y); solid(k, () => { dot(k, px, k.y, 0.05); dot(k, px, -k.y, 0.05); }); }
    for (const px of [-k.w * 0.2, k.w * 0.2]) rounded(k, px - 0.25, -0.1, 0.5, 0.2, 0.05);
  });
  add('slide', (k) => { k.rect(k.x, k.y, k.w, k.h * 0.28); rows(k, k.x, k.y, k.w, k.h * 0.28, 4); rounded(k, k.x + k.w * 0.12, k.y + k.h * 0.28, k.w * 0.76, k.h * 0.72, k.w * 0.3); fine(k, () => { for (const s of [-1, 1]) line(k, s * k.w * 0.24, k.y + k.h * 0.28, s * k.w * 0.24, -k.y - 0.1); }); });
  add('sandbox', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.12, k.y + 0.12, k.w - 0.24, k.h - 0.24); fine(k, () => { for (let i = 0; i < 50; i++) dot(k, k.x + 0.2 + spread(i) * (k.w - 0.4), k.y + 0.2 + spread(i, 2.7) * (k.h - 0.4), 0.012); }); });
  add('playhouse', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, 0, -k.x, 0); dashed(k, () => k.ctx.strokeRect(k.x + 0.15, k.y + 0.15, k.w - 0.3, k.h - 0.3)); });
  add('fountain', (k) => { circleSymbol(k); dot(k, 0, 0, k.s * 0.4); dot(k, 0, 0, k.s * 0.2); dot(k, 0, 0, k.s * 0.06); spokes(k, 0, 0, k.s * 0.22, k.s * 0.36, 8); });
  add('birdbath', (k) => { circleSymbol(k); dot(k, 0, 0, k.s * 0.34); ripples(k, [[0, 0]]); });
  add('picnic', (k) => {
    for (const top of [k.y, -k.y - k.h * 0.18]) k.rect(k.x + k.w * 0.04, top, k.w * 0.92, k.h * 0.18, 0.03);
    k.rect(k.x, k.y + k.h * 0.28, k.w, k.h * 0.44, 0.02); rows(k, k.x, k.y + k.h * 0.28, k.w, k.h * 0.44, 4);
  });
  add('patiosofa', (k) => {
    const { x, y, w, h } = k;
    const seat = (left, top, wide, deep) => { rounded(k, left, top, wide, deep, 0.06); rounded(k, left + 0.05, top + 0.05, wide - 0.1, deep * 0.24, 0.05); };
    seat(x, y, w * 0.76, h * 0.32);
    seat(x, y + h * 0.4, w * 0.28, h * 0.34); seat(-x - w * 0.28, y + h * 0.4, w * 0.28, h * 0.34);
    rounded(k, -w * 0.16, y + h * 0.46, w * 0.32, h * 0.24, 0.04);
    columns(k, x, y + h * 0.1, w * 0.76, h * 0.22, 3);
  });
  add('umbrellatable', (k) => {
    chairsAround(k, k.w * 0.4, k.h * 0.4, 4, k.s * 0.18);
    const pts = Array.from({ length: 8 }, (_, i) => [Math.cos((i * TAU) / 8 + TAU / 16) * k.w * 0.34, Math.sin((i * TAU) / 8 + TAU / 16) * k.h * 0.34]);
    k.shape(...pts); for (const p of pts) line(k, 0, 0, p[0], p[1]); dot(k, 0, 0, 0.06);
  });
  add('greenhouse', (k) => {
    k.rect(k.x, k.y, k.w, k.h); line(k, k.x, 0, -k.x, 0);
    fine(k, () => columns(k, k.x, k.y, k.w, k.h, Math.max(3, Math.round(k.w / 0.6))));
  });
  add('outdoorshower', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); fine(k, () => rows(k, k.x, k.y, k.w, k.h, 7)); dot(k, 0, k.y + k.h * 0.2, k.s * 0.13); line(k, 0, k.y, 0, k.y + k.h * 0.2); });
  add('doghouse', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, 0, k.y, 0, -k.y); k.mark('DOG', k.s * 0.18); });
  add('hoop', (k) => { line(k, -k.w * 0.4, k.y + 0.06, k.w * 0.4, k.y + 0.06); line(k, 0, k.y + 0.06, 0, k.y + k.h * 0.35); dot(k, 0, k.y + k.h * 0.45, 0.23); dashed(k, () => { k.ctx.beginPath(); k.ctx.arc(0, k.y + 0.06, Math.min(k.w / 2, k.h - 0.1), 0, Math.PI); k.ctx.stroke(); }); });
  add('streetlamp', (k) => { circleSymbol(k); dot(k, 0, 0, k.s * 0.18); spokes(k, 0, 0, k.s * 0.18, k.s * 0.5, 4, TAU / 8); });

  /* ---------- the basic plant and the garden floor ---------- */
  add('plant:', (k) => squash(k, () => { // two rings of leaves over a pot
    const r = radius(k);
    pot(k, r * 0.55);
    for (let i = 0; i < 8; i++) leaf(k, 0, 0, (TAU * i) / 8 + 0.2, r * (0.86 + 0.14 * spread(i)), r * 0.3);
    for (let i = 0; i < 5; i++) leaf(k, 0, 0, (TAU * i) / 5 + 0.65, r * 0.55, r * 0.22);
    dot(k, 0, 0, r * 0.06);
  }));
  add('veggiebed', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.02); k.rect(k.x + 0.08, k.y + 0.08, k.w - 0.16, k.h - 0.16, 0.01);
    const lines = Math.max(2, Math.round(k.h / 0.4));
    for (let row = 0; row < lines; row++) {
      const cy = k.y + 0.08 + ((k.h - 0.16) * (row + 0.5)) / lines;
      const size = Math.min(0.15, ((k.h - 0.16) / lines) * 0.42);
      const n = Math.max(3, Math.round((k.w - 0.16) / (size * 2.6)));
      for (let i = 0; i < n; i++) {
        const cx = k.x + 0.08 + ((k.w - 0.16) * (i + 0.5)) / n;
        if (row % 2) { dot(k, cx, cy, size * 0.7); fine(k, () => spokes(k, cx, cy, size * 0.2, size * 0.7, 5, i)); }
        else for (let j = 0; j < 4; j++) leaf(k, cx, cy, i + (TAU * j) / 4, size, size * 0.5, false);
      }
    }
  });
  const POND = [[-0.2, -0.54], [0.2, -0.46], [0.5, -0.3], [0.54, 0.14], [0.3, 0.5], [-0.1, 0.42], [-0.42, 0.52], [-0.56, 0.1], [-0.46, -0.34]];
  add('pond', (k) => {
    outline(k, POND, 0); outline(k, POND, Math.min(0.14, k.s * 0.1));
    for (const [px, py, size, turn] of [[-0.2, -0.12, 0.11, 0.4], [-0.07, 0.07, 0.08, 2.6], [0.24, 0.16, 0.1, 4.4]]) {
      const cx = px * k.w, cy = py * k.h, r = size * k.s, c = k.ctx;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, turn + 0.35, turn + TAU - 0.35); c.closePath(); c.fill(); c.stroke(); // lily pad
    }
    ripples(k, [[0.16, -0.18], [-0.16, 0.24]]);
  });
  add('rock', (k) => {
    const at = (px, py) => [px * k.w, py * k.h];
    k.shape(at(-0.5, 0.08), at(-0.34, -0.38), at(0.06, -0.5), at(0.42, -0.28), at(0.5, 0.16), at(0.22, 0.48), at(-0.28, 0.44));
    k.stroke(at(-0.34, -0.38), at(-0.1, -0.08), at(0.24, -0.14), at(0.42, -0.28));
    k.stroke(at(-0.1, -0.08), at(-0.16, 0.22), at(-0.28, 0.44));
    fine(k, () => k.stroke(at(0.24, -0.14), at(0.28, 0.18), at(0.22, 0.48)));
  });
  add('stones', (k) => {
    const n = Math.max(3, Math.round(k.w / (k.h * 1.1)));
    for (let i = 0; i < n; i++) {
      const cx = k.x + (k.w * (i + 0.5)) / n, cy = (i % 2 ? 1 : -1) * k.h * 0.08, rx = Math.min((k.w / n) * 0.42, k.h * 0.52), ry = k.h * 0.4;
      outline({ ...k, w: rx * 2, h: ry * 2, ctx: moved(k.ctx, cx, cy) }, [[-0.4, -0.5], [0.16, -0.54], [0.52, -0.2], [0.44, 0.4], [-0.1, 0.54], [-0.54, 0.16 - 0.1 * (i % 3)]], 0);
    }
  });

  /* ---------- mirrors ---------- */
  const glint = (k, x1, x2, y) => fine(k, () => { line(k, x1, y, x2, y); });
  const thinMirror = (k, extra) => { k.rect(k.x, k.y, k.w, k.h, 0.008); glint(k, k.x + k.w * 0.12, k.x + k.w * 0.88, 0); if (extra) extra(k); };
  add('wallmirror', (k) => thinMirror(k));
  add('roundmirror', (k) => thinMirror(k, () => fine(k, () => dot(k, 0, 0, Math.min(k.h * 0.3, 0.012)))));
  add('strapmirror', (k) => thinMirror(k, () => fine(k, () => dot(k, 0, 0, Math.min(k.h * 0.3, 0.014)))));
  add('ovalmirror', (k) => thinMirror(k, () => fine(k, () => { dot(k, -k.w * 0.1, 0, Math.min(k.h * 0.3, 0.012)); dot(k, k.w * 0.1, 0, Math.min(k.h * 0.3, 0.012)); })));
  add('archmirror', (k) => thinMirror(k, () => fine(k, () => { line(k, 0, k.y, 0, k.y + k.h); })));
  add('sunburst', (k) => thinMirror(k, () => fine(k, () => { for (let i = -2; i <= 2; i++) line(k, i * k.w * 0.14, k.y, i * k.w * 0.17, k.y - k.h * 0.8); })));
  add('medcab', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.01); line(k, 0, k.y, 0, k.y + k.h); glint(k, k.x + k.w * 0.1, -k.w * 0.1, 0); });
  add('ledmirror', (k) => thinMirror(k, () => dashed(k, () => line(k, k.x + 0.03, k.y + k.h + 0.025, k.x + k.w - 0.03, k.y + k.h + 0.025))));
  add('hollywoodmirror', (k) => thinMirror(k, () => fine(k, () => { const n = Math.max(4, Math.round(k.w / 0.12)); for (let i = 0; i < n; i++) dot(k, k.x + (k.w * (i + 0.5)) / n, k.y + k.h + 0.02, 0.014); })));
  add('chevalmirror', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x + w * 0.04, y + h * 0.35, w * 0.92, Math.min(0.05, h * 0.12), 0.015);
    fine(k, () => { line(k, x + w * 0.12, y + h * 0.41, x + w * 0.88, y + h * 0.41); });
    for (const px of [x + w * 0.14, x + w * 0.86]) { line(k, px, y + h * 0.35, px, y + h * 0.05); line(k, px, y + h * 0.5, px, y + h * 0.95); }
    line(k, x + w * 0.14, y + h * 0.05, x + w * 0.86, y + h * 0.05); line(k, x + w * 0.14, y + h * 0.95, x + w * 0.86, y + h * 0.95);
  });
  add('leanermirror', (k) => { k.rect(k.x, k.y, k.w, Math.min(k.h, 0.06), 0.01); fine(k, () => { line(k, k.x + k.w * 0.1, k.y + 0.03, k.x + k.w * 0.9, k.y + 0.03); for (const px of [-0.3, 0.3]) line(k, px * k.w, k.y + 0.06, px * k.w * 1.05, k.y + k.h * 0.9); }); });
  add('mirrorrobe', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.012);
    const n = Math.max(2, Math.round(k.w / 0.6)); columns(k, k.x, k.y, k.w, k.h, n);
    fine(k, () => { for (let i = 0; i < n; i++) { const x0 = k.x + (k.w * i) / n; line(k, x0 + k.w / n * 0.2, k.y + k.h * 0.85, x0 + k.w / n * 0.4, k.y + k.h * 0.15); } });
  });
  add('tablemirror', (k) => { k.oval(0, 0, k.w / 2, k.h / 2); fine(k, () => k.oval(0, 0, k.w * 0.36, k.h * 0.34)); });

  /* ---------- makeup and dressing ---------- */
  const drawerBank = (k, x, y, w, h, rowsN = 3) => { k.rect(x, y, w, h, 0.01); fine(k, () => { rows(k, x, y, w, h, rowsN); dot(k, x + w / 2, y + h * 0.17, 0.012); }); };
  const kneeSpace = (k, x, y, w, h) => { fine(k, () => k.rect(x, y, w, h * 0.22, 0.01)); dashed(k, () => k.rect(x + 0.03, y + h * 0.3, w - 0.06, h * 0.62, 0.01)); };
  add('builtinvanity', (k) => {
    const { x, y, w, h } = k, bank = Math.min(w * 0.26, 0.5);
    if (k.on('top')) k.rect(x, y, w, h, 0.012);
    if (k.on('mirror')) rounded(k, x + w * 0.2, y + 0.012, w * 0.6, Math.min(0.03, h * 0.07), 0.01); // mirror on the wall behind
    if (k.on('left')) drawerBank(k, x, y, bank, h);
    if (k.on('right')) drawerBank(k, x + w - bank, y, bank, h);
    if (k.on('knee')) kneeSpace(k, x + bank, y, w - 2 * bank, h);
  });
  add('builtinvanityl', (k) => {
    const { x, y, w, h } = k, bank = Math.min(w * 0.3, 0.5);
    if (k.on('top')) k.rect(x, y, w, h, 0.012);
    if (k.on('mirror')) rounded(k, x + w * 0.2, y + 0.012, w * 0.6, Math.min(0.03, h * 0.07), 0.01);
    if (k.on('left')) drawerBank(k, x, y, bank, h);
    if (k.on('knee')) kneeSpace(k, x + bank, y, w - bank, h);
  });
  add('floatvanity', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.02);
    fine(k, () => { rows(k, x, y, w, h, 2); const n = Math.max(2, Math.round(w / 0.5)); columns(k, x, y, w, h, n); });
    dashed(k, () => line(k, x + 0.02, y + 0.02, x + w - 0.02, y + 0.02));
  });
  add('cornervanity', (k) => {
    const { x, y, w, h } = k, d = Math.min(0.55, h * 0.36);
    k.shape([x, y], [x + w, y], [x + w, y + d], [x + d, y + d], [x + d, y + h], [x, y + h]);
    fine(k, () => { rows(k, x + d, y, w - d, d, 2); columns(k, x, y + d, d, h - d, 1); line(k, x + w * 0.35, y + d * 0.5, x + w * 0.9, y + d * 0.5); });
    dot(k, x + d + 0.25, y + d + 0.25, 0.18); // the stool at the inside corner
  });
  add('vanitytower', (k) => {
    const { x, y, w, h } = k, tower = Math.min(0.55, w * 0.3);
    k.rect(x, y, w, h, 0.012);
    line(k, x + w - tower, y, x + w - tower, y + h);
    cross(k, x + w - tower, y, tower, h);
    drawerBank(k, x, y, Math.min(0.5, (w - tower) * 0.35), h);
    kneeSpace(k, x + Math.min(0.5, (w - tower) * 0.35), y, w - tower - Math.min(0.5, (w - tower) * 0.35), h);
  });
  add('hollywoodvanity', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.02);
    fine(k, () => { const n = Math.max(5, Math.round(w / 0.14)); for (let i = 0; i < n; i++) dot(k, x + (w * (i + 0.5)) / n, y + 0.04, 0.014); });
    fine(k, () => { k.rect(x + w * 0.06, y + h * 0.3, w * 0.2, h * 0.55, 0.02); k.rect(x + w * 0.74, y + h * 0.3, w * 0.2, h * 0.55, 0.02); });
  });
  add('tuftround tuftvelvet knitpouf', (k) => { const r = Math.min(k.w, k.h) / 2; dot(k, 0, 0, r); fine(k, () => dot(k, 0, 0, r * 0.7)); dot(k, 0, 0, 0.018); });
  add('tuftbench storeotto', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.08); fine(k, () => k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1, 0.05)); });
  add('saddlestool', (k) => k.rect(k.x, k.y, k.w, k.h, 0.1));
  add('vstool', (k) => { dot(k, 0, 0, Math.min(k.w, k.h) * 0.46); fine(k, () => dot(k, 0, 0, Math.min(k.w, k.h) * 0.33)); dot(k, 0, 0, 0.02); });
  add('vchair', (k) => {
    const { x, y, w, h } = k;
    rounded(k, x + w * 0.06, y + h * 0.22, w * 0.88, h * 0.72, 0.06);
    k.ctx.beginPath(); k.ctx.arc(0, y + h * 0.22, w * 0.46, Math.PI, 0); k.ctx.stroke(); // the curved back
    fine(k, () => rounded(k, x + w * 0.16, y + h * 0.36, w * 0.68, h * 0.5, 0.04));
  });

  /* ---------- niche and special ---------- */
  add('cattree', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); fine(k, () => dot(k, 0, 0, Math.min(k.w, k.h) * 0.34)); dot(k, 0, 0, 0.035); fine(k, () => { dot(k, k.w * 0.25, -k.h * 0.25, 0.07); dot(k, -k.w * 0.25, k.h * 0.25, 0.07); }); });
  add('petbed', (k) => { rounded(k, k.x, k.y, k.w, k.h, Math.min(k.w, k.h) * 0.35); fine(k, () => rounded(k, k.x + 0.06, k.y + 0.06, k.w - 0.12, k.h - 0.12, Math.min(k.w, k.h) * 0.28)); });
  add('dogcrate', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.01); fine(k, () => { columns(k, k.x, k.y, k.w, k.h, Math.max(6, Math.round(k.w / 0.1))); rows(k, k.x, k.y, k.w, k.h, 2); }); });
  add('easel', (k) => {
    const { x, y, w, h } = k;
    line(k, x + w * 0.2, y + h * 0.95, 0, y + h * 0.15); line(k, x + w * 0.8, y + h * 0.95, 0, y + h * 0.15); line(k, 0, y + h * 0.15, 0, y + h * 0.85);
    k.rect(x + w * 0.12, y + h * 0.42, w * 0.76, 0.03, 0.005);
  });
  add('recordconsole', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.012); fine(k, () => { columns(k, k.x, k.y, k.w, k.h, 3); dot(k, -k.w * 0.18, 0, k.h * 0.34); dot(k, -k.w * 0.18, 0, k.h * 0.1); }); });
  add('sewingtable', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.012); rounded(k, k.x + k.w * 0.1, k.y + k.h * 0.18, k.w * 0.28, k.h * 0.6, 0.03); fine(k, () => { dot(k, k.x + k.w * 0.28, 0, k.h * 0.12); line(k, k.x + k.w * 0.45, k.y + k.h * 0.3, k.x + k.w * 0.9, k.y + k.h * 0.3); }); });
  add('crafttable', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); fine(k, () => { rounded(k, k.x + 0.06, k.y + 0.06, k.w - 0.12, k.h - 0.12, 0.02); line(k, k.x + 0.06, 0, k.x + k.w - 0.06, 0); columns(k, k.x + 0.06, k.y + 0.06, k.w - 0.12, k.h - 0.12, 4); }); });
  add('kegerator', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.012); fine(k, () => { k.rect(k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08, 0.01); }); dot(k, 0, k.y + k.h * 0.3, 0.03); line(k, 0, k.y + k.h * 0.3, 0, k.y + k.h * 0.6); });
  add('winecooler', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.012); fine(k, () => { rows(k, k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08, 4); }); line(k, k.x + k.w - 0.07, k.y + k.h * 0.3, k.x + k.w - 0.07, k.y + k.h * 0.7); });
  add('telescope', (k) => { for (const a of [Math.PI * 0.5, Math.PI * 1.17, Math.PI * 1.83]) line(k, 0, 0, Math.cos(a) * k.w * 0.46, Math.sin(a) * k.h * 0.46); dot(k, 0, 0, 0.035); line(k, 0, 0, k.w * 0.4, -k.h * 0.1); fine(k, () => k.rect(k.w * 0.1, -k.h * 0.16, k.w * 0.34, k.h * 0.12, 0.01)); });
  add('lectern', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); fine(k, () => { k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h * 0.55, 0.01); line(k, k.x + 0.05, k.y + k.h * 0.75, k.x + k.w - 0.05, k.y + k.h * 0.75); }); });
  add('plinth', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.01); fine(k, () => k.rect(k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08, 0.01)); dot(k, 0, 0, Math.min(k.w, k.h) * 0.2); });
  add('xmastree', (k) => { const r = Math.min(k.w, k.h) / 2; dot(k, 0, 0, r); fine(k, () => { dot(k, 0, 0, r * 0.72); dot(k, 0, 0, r * 0.45); }); dot(k, 0, 0, r * 0.1); spokes(k, 0, 0, r * 0.15, r, 12, 0.2); });
  add('zafu', (k) => { const r = Math.min(k.w, k.h) / 2; dot(k, 0, 0, r); fine(k, () => { dot(k, 0, 0, r * 0.6); spokes(k, 0, 0, r * 0.2, r * 0.95, 8); }); });
  add('terrarium', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.012); fine(k, () => { k.rect(k.x + 0.025, k.y + 0.025, k.w - 0.05, k.h - 0.05, 0.01); dot(k, -k.w * 0.25, 0, 0.05); dot(k, k.w * 0.05, k.h * 0.05, 0.07); dot(k, k.w * 0.3, -k.h * 0.05, 0.04); }); });
  add('mudbench', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.012); fine(k, () => { const n = Math.max(3, Math.round(k.w / 0.4)); columns(k, k.x, k.y + k.h * 0.45, k.w, k.h * 0.55, n); line(k, k.x, k.y + k.h * 0.45, k.x + k.w, k.y + k.h * 0.45); for (let i = 0; i < n; i++) dot(k, k.x + (k.w * (i + 0.5)) / n, k.y + k.h * 0.18, 0.015); }); });
  add('potterywheel', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); const r = Math.min(k.w, k.h) * 0.3; dot(k, -k.w * 0.1, 0, r); fine(k, () => dot(k, -k.w * 0.1, 0, r * 0.6)); fine(k, () => k.rect(k.x + k.w * 0.62, k.y + k.h * 0.18, k.w * 0.3, k.h * 0.64, 0.02)); });
  add('kiln', (k) => { const r = Math.min(k.w, k.h) / 2; dot(k, 0, 0, r); fine(k, () => { dot(k, 0, 0, r * 0.78); dot(k, 0, 0, r * 0.2); }); line(k, -r * 0.5, r * 0.9, r * 0.5, r * 0.9); });

  function draw(style, kit) {
    const shape = STYLES[style];
    if (!kit.on) kit.on = () => true;
    if (shape) shape(kit);
    else kit.rect(kit.x, kit.y, kit.w, kit.h);
  }

  const Fittings = { draw, has: (style) => !!STYLES[style] };

  if (typeof module !== 'undefined' && module.exports) module.exports = Fittings;
  else root.Fittings = Fittings;
})(this);
