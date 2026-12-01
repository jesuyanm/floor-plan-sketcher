/* Top-view drawings for furniture and plan symbols. The back of each piece is at
   the top, the side you use it from at the bottom. Drawn centred on 0,0. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;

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
  const stairRun = (k, x, y, w, h, along) => {
    k.rect(x, y, w, h);
    if (along === 'x') for (let s = x + 0.28; s < x + w - 0.05; s += 0.28) line(k, s, y, s, y + h);
    else for (let s = y + 0.28; s < y + h - 0.05; s += 0.28) line(k, x, s, x + w, s);
  };
  const stool = (k, cx, cy, r) => { dot(k, cx, cy, r); dot(k, cx, cy, r * 0.65); };
  const chairsAround = (k, rx, ry, n, size) => {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n;
      k.chair(Math.sin(a) * rx, -Math.cos(a) * ry, size, a + Math.PI);
    }
  };

  /* ---------- storage and bedroom ---------- */
  add('dresser', (k) => fronts(k, 3));
  add('sideboard', (k) => fronts(k, 4));
  add('filing', (k) => { fronts(k, 1); line(k, k.x, k.y + k.h * 0.4, k.x + k.w, k.y + k.h * 0.4); });
  add('cabinet pantry', (k) => { k.rect(k.x, k.y, k.w, k.h); cross(k, k.x, k.y, k.w, k.h); });
  add('closetshelf', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y + k.h / 2, k.x + k.w, k.y + k.h / 2); columns(k, k.x, k.y, k.w, k.h, Math.max(2, Math.round(k.w / 0.5))); });
  add('nightstand', (k) => { fronts(k, 1); dot(k, 0, k.y + k.h * 0.4, k.s * 0.22); });
  add('vanity', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h * 0.52, 0.03);
    k.rect(x + w * 0.2, y + h * 0.04, w * 0.6, h * 0.07, 0.02);
    k.oval(0, y + h * 0.78, Math.min(w * 0.2, h * 0.22), h * 0.2);
  });
  add('bench', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.08); columns(k, k.x, k.y, k.w, k.h, 3); });
  add('chest', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1, 0.03); line(k, -0.08, k.y + k.h - 0.1, 0.08, k.y + k.h - 0.1); });
  add('mirror', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); line(k, k.x + 0.06, 0, k.x + k.w - 0.06, 0); });
  add('valet', (k) => { k.rect(k.x, k.y, k.w, k.h * 0.3, 0.02); line(k, 0, k.y + k.h * 0.3, 0, k.y + k.h); line(k, k.x + k.w * 0.2, k.y + k.h, k.x + k.w * 0.8, k.y + k.h); });
  add('daybed', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.05); line(k, x, y + h * 0.18, x + w, y + h * 0.18);
    k.rect(x + 0.06, y + h * 0.25, w * 0.2, h * 0.65, 0.08);
    line(k, x + w * 0.08, y, x + w * 0.08, y + h * 0.18);
  });
  add('fourposter', (k) => {
    const { x, y, w, h } = k, p = 0.1;
    k.rect(x, y, w, h, 0.03);
    for (const side of [0, 1]) k.rect(x + 0.18 + side * (w / 2 - 0.1), y + 0.14, w / 2 - 0.26, h * 0.16, 0.08);
    line(k, x, y + h * 0.34, x + w, y + h * 0.34);
    for (const px of [x, x + w - p]) for (const py of [y, y + h - p]) solid(k, () => k.rect(px, py, p, p));
  });
  add('roundbed', (k) => { circleSymbol(k); k.oval(0, -k.h * 0.24, k.w * 0.22, k.h * 0.11); line(k, -k.w * 0.48, -k.h * 0.08, k.w * 0.48, -k.h * 0.08); });
  add('crib', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.03); k.rect(x + 0.07, y + 0.07, w - 0.14, h - 0.14, 0.05); k.rect(x + 0.14, y + 0.14, w - 0.28, h * 0.16, 0.06);
  });
  add('toddler', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.12); k.rect(k.x + 0.1, k.y + 0.1, k.w - 0.2, k.h * 0.18, 0.08); line(k, k.x, k.y + k.h * 0.38, k.x + k.w, k.y + k.h * 0.38); });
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
  add('highchair', (k) => { k.rect(k.x + k.w * 0.15, k.y, k.w * 0.7, k.h * 0.65, 0.08); k.rect(k.x, k.y + k.h * 0.65, k.w, k.h * 0.35, 0.08); });
  add('playpen', (k) => {
    k.rect(k.x, k.y, k.w, k.h, 0.06); k.rect(k.x + 0.08, k.y + 0.08, k.w - 0.16, k.h - 0.16, 0.04);
    for (let t = k.x + 0.15; t < -k.x - 0.1; t += 0.13) { line(k, t, k.y, t, k.y + 0.08); line(k, t, -k.y - 0.08, t, -k.y); }
  });
  add('kidstable', (k) => { chairsAround(k, k.w * 0.36, k.h * 0.36, 4, k.s * 0.24); k.rect(-k.w * 0.22, -k.h * 0.22, k.w * 0.44, k.h * 0.44, 0.08); });
  add('beanbag', (k) => { cloud(k, k.w / 2, k.h / 2, 7, 0.12); k.oval(0, k.h * 0.1, k.w * 0.2, k.h * 0.16); });
  add('rocker', (k) => {
    k.rect(k.x + k.w * 0.1, k.y + k.h * 0.12, k.w * 0.8, k.h * 0.65, 0.1); k.rect(k.x + k.w * 0.1, k.y + k.h * 0.1, k.w * 0.8, k.h * 0.14, 0.06);
    line(k, k.x, k.y, k.x, k.y + k.h); line(k, k.x + k.w, k.y, k.x + k.w, k.y + k.h);
  });

  /* ---------- living ---------- */
  add('usofa', (k) => {
    const { x, y, w, h } = k, d = Math.min(0.9, w * 0.28, h * 0.5), b = d * 0.28;
    k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x + d, y + d], [x + d, y + h], [x, y + h]);
    k.stroke([x + b, y + h], [x + b, y + b], [x + w - b, y + b], [x + w - b, y + h]);
    columns(k, x + d, y + b, w - 2 * d, d - b, 3);
    line(k, x + b, y + d, x + d, y + d); line(k, x + w - d, y + d, x + w - b, y + d);
  });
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
  add('sofabed', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, 0.08); k.rect(x, y, w, h * 0.28, 0.05); k.rect(x, y, w * 0.08, h, 0.05); k.rect(x + w * 0.92, y, w * 0.08, h, 0.05);
    dashed(k, () => cross(k, x + w * 0.08, y + h * 0.28, w * 0.84, h * 0.72));
  });
  add('recliner', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h * 0.72, 0.12); k.rect(x + w * 0.16, y + h * 0.18, w * 0.68, h * 0.54, 0.05); k.rect(x + w * 0.2, y + h * 0.72, w * 0.6, h * 0.28, 0.05);
  });
  add('chaise', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.2); k.rect(k.x, k.y, k.w, k.h * 0.2, 0.1); k.rect(k.x, k.y, k.w * 0.2, k.h * 0.5, 0.08); });
  add('swivel', (k) => { circleSymbol(k); k.ctx.beginPath(); k.ctx.arc(0, 0, k.s * 0.34, Math.PI * 0.85, Math.PI * 2.15); k.ctx.stroke(); dot(k, 0, 0, k.s * 0.2); });
  add('ottoman', (k) => { k.rect(k.x, k.y, k.w, k.h, k.s * 0.3); dot(k, 0, 0, k.s * 0.06); });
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
  add('fireplace', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h);
    k.shape([-w * 0.32, y], [w * 0.32, y], [w * 0.22, y + h * 0.65], [-w * 0.22, y + h * 0.65]);
    k.stroke([-w * 0.12, y + h * 0.45], [-w * 0.04, y + h * 0.2], [w * 0.03, y + h * 0.45], [w * 0.1, y + h * 0.25]);
  });
  add('cornerfire', (k) => {
    const { x, y, w, h } = k;
    k.shape([x, y], [x + w, y], [x + w, y + h * 0.3], [x + w * 0.3, y + h], [x, y + h]);
    k.shape([x + w * 0.1, y + h * 0.1], [x + w * 0.65, y + h * 0.2], [x + w * 0.2, y + h * 0.65]);
  });
  add('woodstove', (k) => { k.rect(k.x, k.y + k.h * 0.1, k.w, k.h * 0.9, 0.06); dot(k, 0, k.y + k.h * 0.32, k.s * 0.14); line(k, k.x + k.w * 0.2, k.y + k.h * 0.85, -k.x - k.w * 0.2, k.y + k.h * 0.85); });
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
  add('divider', (k) => { k.stroke([k.x, -k.y], [k.x + k.w * 0.25, k.y], [0, -k.y], [k.x + k.w * 0.75, k.y], [-k.x, -k.y]); });
  add('coatrack', (k) => { dot(k, 0, 0, k.s * 0.12); spokes(k, 0, 0, k.s * 0.12, k.s * 0.45, 6); for (let i = 0; i < 6; i++) dot(k, Math.cos((i * TAU) / 6) * k.s * 0.45, Math.sin((i * TAU) / 6) * k.s * 0.45, k.s * 0.05); });
  add('curtain', (k) => {
    const c = k.ctx, n = Math.max(4, Math.round(k.w / 0.2));
    c.beginPath(); c.moveTo(k.x, 0);
    for (let i = 0; i < n; i++) c.quadraticCurveTo(k.x + (k.w * (i + 0.5)) / n, i % 2 ? k.h * 0.6 : -k.h * 0.6, k.x + (k.w * (i + 1)) / n, 0);
    c.stroke();
  });

  /* ---------- dining ---------- */
  add('roundset', (k) => { const s = k.s * 0.2; chairsAround(k, k.w / 2 - s / 2, k.h / 2 - s / 2, 6, s); k.oval(0, 0, k.w * 0.31, k.h * 0.31); });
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
  add('winerack', (k) => { const { x, y, w, h } = k; k.rect(x, y, w, h); for (let s = x + h / 2; s < x + w - h * 0.3; s += h * 0.75) dot(k, s, 0, h * 0.26); });
  add('cart', (k) => { k.rect(k.x, k.y, k.w * 0.86, k.h, 0.04); line(k, -k.x - k.w * 0.14, 0, -k.x, 0); line(k, -k.x, k.y + 0.05, -k.x, -k.y - 0.05); for (const px of [k.x + 0.08, k.x + k.w * 0.74]) for (const py of [k.y + 0.08, -k.y - 0.08]) dot(k, px, py, 0.035); });

  /* ---------- office ---------- */
  add('ldesk', (k) => {
    const { x, y, w, h } = k, d = Math.min(0.65, w * 0.45, h * 0.45);
    k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x, y + d]);
    k.chair(x + w - d - 0.28, y + d + 0.3, Math.min(0.5, d * 0.8), Math.PI / 4);
  });
  add('execdesk', (k) => {
    const { x, y, w, h } = k, s = Math.min(0.55, h * 0.28);
    k.rect(x, y + h * 0.26, w, h * 0.44, 0.05); line(k, x + w * 0.25, y + h * 0.26, x + w * 0.25, y + h * 0.7); line(k, x + w * 0.75, y + h * 0.26, x + w * 0.75, y + h * 0.7);
    k.chair(0, y + h - s / 2, s, 0); k.chair(-w * 0.22, y + s / 2, s * 0.9, Math.PI); k.chair(w * 0.22, y + s / 2, s * 0.9, Math.PI);
  });
  add('standdesk', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); k.rect(-k.w * 0.22, k.y + 0.06, k.w * 0.44, 0.08); k.rect(-k.w * 0.18, k.h * 0.05, k.w * 0.36, k.h * 0.25, 0.02); });
  add('drafting', (k) => { k.rect(k.x, k.y, k.w, k.h * 0.7, 0.02); line(k, k.x + 0.08, k.y + k.h * 0.55, -k.x - 0.08, k.y + k.h * 0.55); line(k, k.x + 0.1, k.y + k.h * 0.1, k.x + k.w * 0.45, k.y + k.h * 0.55); stool(k, 0, -k.y - k.h * 0.13, k.h * 0.13); });
  add('office', (k) => {
    const { x, y, w, h } = k;
    k.rect(x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.76, k.s * 0.25);
    k.rect(x + w * 0.1, y, w * 0.8, h * 0.18, k.s * 0.09);
    k.rect(x, y + h * 0.3, w * 0.12, h * 0.45, 0.03); k.rect(x + w * 0.88, y + h * 0.3, w * 0.12, h * 0.45, 0.03);
  });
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
  add('printer', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); k.rect(k.x + k.w * 0.18, k.y + k.h * 0.06, k.w * 0.64, k.h * 0.28); line(k, k.x + k.w * 0.18, k.y + k.h * 0.78, -k.x - k.w * 0.18, k.y + k.h * 0.78); });
  add('copier', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); k.rect(k.x + k.w * 0.08, k.y + k.h * 0.1, k.w * 0.58, k.h * 0.8); columns(k, k.x + k.w * 0.7, k.y + k.h * 0.1, k.w * 0.24, k.h * 0.8, 2); });
  add('server', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1); rows(k, k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1, 6); });
  add('lockers', (k) => { const n = Math.max(2, Math.round(k.w / 0.35)); k.rect(k.x, k.y, k.w, k.h); columns(k, k.x, k.y, k.w, k.h, n); for (let i = 0; i < n; i++) dot(k, k.x + (k.w * (i + 0.8)) / n, k.y + k.h * 0.85, 0.02); });
  add('safe', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1); dot(k, 0, 0, k.s * 0.18); spokes(k, 0, 0, 0, k.s * 0.18, 4); });
  add('watercooler', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); dot(k, 0, 0, k.s * 0.38); dot(k, 0, 0, k.s * 0.1); });

  /* ---------- kitchen ---------- */
  add('ucounter', (k) => {
    const { x, y, w, h } = k, d = Math.min(0.6, w * 0.3, h * 0.45);
    k.shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x + d, y + d], [x + d, y + h], [x, y + h]);
    k.stroke([x + d * 0.85, y + h], [x + d * 0.85, y + d * 0.85], [x + w - d * 0.85, y + d * 0.85], [x + w - d * 0.85, y + h]);
  });
  add('basecab', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y + k.h * 0.88, -k.x, k.y + k.h * 0.88); dot(k, 0, k.y + k.h * 0.94, 0.015); });
  add('wallcab', (k) => { k.rect(k.x, k.y, k.w, k.h); cross(k, k.x, k.y, k.w, k.h); });
  add('cornercab', (k) => { const { x, y, w, h } = k, d = Math.min(w, h) * 0.65; k.shape([x, y], [x + w, y], [x + w, y + d], [x + d, y + h], [x, y + h]); line(k, x + w, y + d, x + d, y + h); line(k, x, y, x + w, y + d); });
  add('range', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); for (const px of [-0.31, 0, 0.31]) for (const py of [-0.2, 0.17]) dot(k, px * k.w, py * k.h, Math.min(k.w * 0.11, k.h * 0.14)); line(k, k.x, k.y + k.h * 0.88, -k.x, k.y + k.h * 0.88); });
  add('cooktop', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.06); dot(k, -k.w * 0.24, -k.h * 0.2, k.s * 0.18); dot(k, k.w * 0.22, -k.h * 0.2, k.s * 0.14); dot(k, -k.w * 0.24, k.h * 0.22, k.s * 0.14); dot(k, k.w * 0.22, k.h * 0.22, k.s * 0.18); });
  add('walloven', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.07, k.y + 0.07, k.w - 0.14, k.h - 0.18); line(k, k.x + 0.15, -k.y - 0.06, -k.x - 0.15, -k.y - 0.06); k.mark('OV', k.s * 0.3); });
  add('hood', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(-k.w * 0.16, k.y, k.w * 0.32, k.h * 0.45); line(k, k.x, -k.y, -k.w * 0.16, k.y + k.h * 0.45); line(k, -k.x, -k.y, k.w * 0.16, k.y + k.h * 0.45); });
  add('frenchfridge', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); line(k, k.x, k.y + k.h * 0.84, -k.x, k.y + k.h * 0.84); line(k, 0, k.y + k.h * 0.84, 0, -k.y); k.mark('REF', k.s * 0.24); });
  add('appliance', (k) => appliance(k, 'REF'));
  add('freezer', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); line(k, k.x, k.y + k.h * 0.84, -k.x, k.y + k.h * 0.84); k.mark('FZ', k.s * 0.34); });
  add('drainsink', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.04); k.rect(k.x + 0.06, k.y + 0.08, k.w * 0.42, k.h - 0.14, 0.08); for (let s = k.w * 0.06; s < k.w * 0.45; s += 0.07) line(k, s, k.y + 0.1, s, -k.y - 0.1); dot(k, k.x + 0.06 + k.w * 0.21, k.y + 0.05, 0.025); });
  add('dishwasher', (k) => appliance(k, 'DW'));
  add('microwave', (k) => appliance(k, 'MW'));
  add('winecooler', (k) => appliance(k, 'WC'));
  add('icemaker', (k) => appliance(k, 'ICE'));
  add('trashpull', (k) => { k.rect(k.x, k.y, k.w, k.h); dot(k, 0, -k.h * 0.22, k.w * 0.32); dot(k, 0, k.h * 0.22, k.w * 0.32); });
  add('bin', (k) => { k.rect(k.x, k.y, k.w, k.h, k.s * 0.18); dot(k, 0, 0, k.s * 0.32); });

  /* ---------- bathroom ---------- */
  add('basin', (k) => { k.rect(k.x, k.y, k.w, k.h); k.oval(0, k.h * 0.04, Math.min(k.w * 0.3, 0.28), k.h * 0.3); dot(k, 0, k.y + k.h * 0.14, 0.025); });
  add('basins', (k) => {
    k.rect(k.x, k.y, k.w, k.h);
    for (const side of [-1, 1]) { k.oval(side * k.w * 0.25, k.h * 0.04, Math.min(k.w * 0.15, 0.28), k.h * 0.3); dot(k, side * k.w * 0.25, k.y + k.h * 0.14, 0.025); }
  });
  const squareBowl = (k, cx, wide) => {
    k.rect(cx - wide / 2, k.y + k.h * 0.24, wide, k.h * 0.62, 0.02);
    dot(k, cx, k.y + k.h * 0.12, 0.025);
    dot(k, cx, k.y + k.h * 0.55, 0.02);
  };
  add('basinrect', (k) => { k.rect(k.x, k.y, k.w, k.h); squareBowl(k, 0, Math.min(k.w * 0.64, 0.6)); });
  add('basinsrect', (k) => { k.rect(k.x, k.y, k.w, k.h); for (const side of [-1, 1]) squareBowl(k, side * k.w * 0.25, Math.min(k.w * 0.34, 0.6)); });
  add('pedestal', (k) => { k.rect(k.x, k.y, k.w, k.h, k.s * 0.4); k.oval(0, k.h * 0.08, k.w * 0.34, k.h * 0.3); dot(k, 0, k.y + k.h * 0.14, 0.025); });
  add('cornersink', (k) => {
    const { x, y, w, h, ctx } = k;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.quadraticCurveTo(x + w, y + h, x, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
    dot(k, x + w * 0.38, y + h * 0.38, k.s * 0.22);
  });
  add('adatoilet', (k) => { k.rect(-k.w * 0.2, k.y, k.w * 0.4, k.h * 0.25, 0.03); k.oval(0, k.y + k.h * 0.62, k.w * 0.2, k.h * 0.36); k.rect(k.x, k.y + k.h * 0.25, 0.07, k.h * 0.65, 0.03); k.rect(-k.x - 0.07, k.y + k.h * 0.25, 0.07, k.h * 0.65, 0.03); });
  add('bidet', (k) => { k.oval(0, k.h * 0.05, k.w * 0.48, k.h * 0.45); k.oval(0, k.h * 0.1, k.w * 0.28, k.h * 0.28); dot(k, 0, k.y + k.h * 0.18, 0.025); });
  add('urinal', (k) => { k.rect(k.x, k.y, k.w, k.h * 0.3, 0.03); k.oval(0, k.y + k.h * 0.6, k.w * 0.34, k.h * 0.4); });
  add('cornerbath', (k) => {
    const { x, y, w, h, ctx } = k;
    k.shape([x, y], [x + w, y], [x + w, y + h * 0.4], [x + w * 0.4, y + h], [x, y + h]);
    ctx.beginPath(); ctx.moveTo(x + w * 0.1, y + h * 0.1); ctx.lineTo(x + w * 0.85, y + h * 0.1);
    ctx.quadraticCurveTo(x + w * 0.8, y + h * 0.8, x + w * 0.1, y + h * 0.85); ctx.closePath(); ctx.stroke();
    dot(k, x + w * 0.2, y + h * 0.2, 0.04);
  });
  add('whirlpool', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.12); k.oval(0, 0, k.w * 0.42, k.h * 0.4); for (const px of [-0.28, 0.28]) for (const py of [-0.18, 0.18]) dot(k, px * k.w, py * k.h, 0.035); });
  add('walkin', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, -k.y, k.x + k.w * 0.55, -k.y - 0.001); k.rect(k.x, -k.y - 0.05, k.w * 0.55, 0.05); dot(k, k.w * 0.2, 0, 0.06); cross(k, k.w * 0.2 - 0.04, -0.04, 0.08, 0.08); });
  add('roundshower', (k) => { circleSymbol(k); dot(k, 0, 0, k.s * 0.08); dashed(k, () => { k.ctx.beginPath(); k.ctx.arc(0, 0, k.s * 0.38, 0, TAU); k.ctx.stroke(); }); });
  add('towelrail', (k) => { line(k, k.x, 0, -k.x, 0); k.rect(k.x, k.y, 0.05, k.h); k.rect(-k.x - 0.05, k.y, 0.05, k.h); k.rect(-k.w * 0.25, -k.h * 0.35, k.w * 0.5, k.h * 0.7); });
  add('grabbar', (k) => { k.rect(k.x, -0.02, k.w, 0.04, 0.02); dot(k, k.x + 0.03, 0, 0.035); dot(k, -k.x - 0.03, 0, 0.035); });
  add('sauna', (k) => { const { x, y, w, h } = k; k.rect(x, y, w, h); k.rect(x, y, w, h * 0.28); k.rect(x, y + h * 0.28, w * 0.28, h * 0.72); rows(k, x, y, w, h * 0.28, 3); columns(k, x, y + h * 0.28, w * 0.28, h * 0.72, 3); k.rect(-x - 0.5, -y - 0.5, 0.4, 0.4); dot(k, -x - 0.3, -y - 0.3, 0.08); });

  /* ---------- laundry and utility ---------- */
  const machine = (k, letter) => { k.rect(k.x, k.y, k.w, k.h, 0.03); dot(k, 0, k.h * 0.06, k.s * 0.34); line(k, k.x, k.y + k.h * 0.14, -k.x, k.y + k.h * 0.14); k.mark(letter, k.s * 0.28); };
  add('washer', (k) => machine(k, 'W'));
  add('dryer', (k) => machine(k, 'D'));
  add('washstack', (k) => { machine(k, 'W/D'); dashed(k, () => k.ctx.strokeRect(k.x + 0.04, k.y + 0.04, k.w - 0.08, k.h - 0.08)); });
  add('laundrysink', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.06, k.y + 0.1, k.w - 0.12, k.h - 0.16, 0.05); dot(k, 0, k.y + 0.05, 0.025); dot(k, 0, 0.03, 0.03); });
  add('ironing', (k) => { const { x, y, w, h, ctx } = k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.7, y); ctx.quadraticCurveTo(x + w, y, x + w, 0); ctx.quadraticCurveTo(x + w, y + h, x + w * 0.7, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill(); ctx.stroke(); });
  add('dryrack', (k) => { k.rect(k.x, k.y, k.w, k.h); rows(k, k.x, k.y, k.w, k.h, 5); });
  add('heater', (k) => circleSymbol(k, 'WH', 0.3));
  add('softener', (k) => circleSymbol(k, 'WS', 0.3));
  add('sump', (k) => { circleSymbol(k); k.mark('SP', k.s * 0.34); dashed(k, () => k.ctx.strokeRect(k.x, k.y, k.w, k.h)); });
  add('vacuum', (k) => { circleSymbol(k); dot(k, 0, -k.s * 0.18, k.s * 0.16); line(k, 0, 0, 0, k.s * 0.42); });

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
  add('codetector', (k) => circleSymbol(k, 'CO', 0.45));
  add('doorbell', (k) => { k.rect(k.x, k.y, k.w, k.h); dot(k, 0, 0, k.s * 0.25); });
  add('camera', (k) => { k.rect(k.x, k.y + k.h * 0.2, k.w * 0.6, k.h * 0.6); k.shape([k.x + k.w * 0.6, -k.h * 0.1], [-k.x, k.y + k.h * 0.1], [-k.x, -k.y - k.h * 0.1], [k.x + k.w * 0.6, k.h * 0.1]); });
  add('panel', (k) => { k.rect(k.x, k.y, k.w, k.h); solid(k, () => k.shape([k.x, k.y], [-k.x, -k.y], [k.x, -k.y])); });
  add('evcharger', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); k.mark('EV', k.h * 0.8); });

  /* ---------- stairs and structure ---------- */
  add('lstairs', (k) => {
    const { x, y, w, h } = k, d = Math.min(w, h) * 0.45;
    stairRun(k, x, y, w - d, d, 'x'); k.rect(x + w - d, y, d, d); stairRun(k, x + w - d, y + d, d, h - d, 'y');
    k.stroke([x + 0.15, y + d / 2], [x + w - d / 2, y + d / 2], [x + w - d / 2, y + h - 0.12]);
    arrowHead(k, x + w - d / 2, y + h - 0.12, 0.18, Math.PI / 2);
  });
  add('winder', (k) => {
    const { x, y, w, h } = k, d = Math.min(w, h) * 0.5;
    stairRun(k, x, y, w - d, d, 'x'); k.rect(x + w - d, y, d, d); stairRun(k, x + w - d, y + d, d, h - d, 'y');
    for (const a of [Math.PI / 6, Math.PI / 3]) line(k, x + w - d, y + d, x + w - d + d * Math.min(1, 1 / Math.tan(a)), y + d - d * Math.min(1, Math.tan(a)));
  });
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
  add('swimpool', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.2); k.rect(k.x + 0.2, k.y + 0.2, k.w - 0.4, k.h - 0.4, 0.15); water(k); });
  add('roundpool', (k) => { circleSymbol(k); dot(k, 0, 0, k.s / 2 - 0.2); water(k); });
  add('shed', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, 0, -k.x, 0); cross(k, k.x, k.y, k.w, k.h); k.mark('SHED', k.s * 0.14); });
  add('pergola', (k) => { dashed(k, () => { k.ctx.strokeRect(k.x, k.y, k.w, k.h); columns(k, k.x, k.y, k.w, k.h, Math.max(3, Math.round(k.w / 0.5))); }); for (const px of [k.x, -k.x - 0.14]) for (const py of [k.y, -k.y - 0.14]) solid(k, () => k.rect(px, py, 0.14, 0.14)); });
  add('fence', (k) => { line(k, k.x, 0, -k.x, 0); for (let s = k.x + 0.15; s < -k.x; s += 0.3) cross(k, s - 0.05, -0.05, 0.1, 0.1); k.rect(k.x, -0.05, 0.08, 0.1); k.rect(-k.x - 0.08, -0.05, 0.08, 0.1); });
  add('gate', (k) => { const { x, y, w, h, ctx } = k; k.rect(x, -y - 0.1, 0.1, 0.1); k.rect(-x - 0.1, -y - 0.1, 0.1, 0.1); line(k, x + 0.05, -y - 0.05, x + 0.05, y); dashed(k, () => { ctx.beginPath(); ctx.arc(x + 0.05, y + h - 0.05, Math.min(w, h) - 0.1, -Math.PI / 2, 0); ctx.stroke(); }); });
  add('mailbox', (k) => { k.rect(k.x, k.y, k.w, k.h, k.w * 0.4); k.mark('MB', k.w * 0.45); });
  add('bins', (k) => { for (let i = 0; i < 3; i++) { const bw = k.w / 3 - 0.05, bx = k.x + (k.w / 3) * i + 0.025; k.rect(bx, k.y, bw, k.h, 0.05); line(k, bx, k.y + k.h * 0.2, bx + bw, k.y + k.h * 0.2); } });
  add('tree', (k) => { cloud(k, k.w / 2, k.h / 2, 11, 0.11); spokes(k, 0, 0, 0.05, k.s * 0.3, 5, 0.4); dot(k, 0, 0, k.s * 0.05); });
  add('pine', (k) => { const pts = Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 0.34 : 0.5; return [Math.cos((i * TAU) / 24) * k.w * r, Math.sin((i * TAU) / 24) * k.h * r]; }); k.shape(...pts); dot(k, 0, 0, k.s * 0.05); });
  add('palm', (k) => { for (let i = 0; i < 7; i++) { k.ctx.save(); k.ctx.rotate((i * TAU) / 7); k.oval(k.s * 0.26, 0, k.s * 0.24, k.s * 0.07); line(k, 0, 0, k.s * 0.48, 0); k.ctx.restore(); } dot(k, 0, 0, k.s * 0.07); });
  add('shrub', (k) => { cloud(k, k.w / 2, k.h / 2, 8, 0.2); dot(k, 0, 0, k.s * 0.04); });
  add('hedge', (k) => { const n = Math.max(2, Math.round(k.w / (k.h * 0.75))), r = k.h / 2; for (let i = 0; i < n; i++) dot(k, k.x + r + ((k.w - 2 * r) * i) / (n - 1), 0, r); });
  add('flowerbed', (k) => { k.rect(k.x, k.y, k.w, k.h, k.s * 0.4); for (let i = 0; i < 8; i++) { const px = k.x + (k.w * (i + 0.7)) / 8.4, py = (i % 2 ? 1 : -1) * k.h * 0.18; spokes(k, px, py, 0, 0.09, 6); } });
  add('planter', (k) => { k.rect(k.x, k.y, k.w, k.h); k.rect(k.x + 0.05, k.y + 0.05, k.w - 0.1, k.h - 0.1); for (let s = k.x + 0.2; s < -k.x - 0.1; s += 0.22) spokes(k, s, 0, 0, k.h * 0.28, 5); });
  add('veggiebed', (k) => { k.rect(k.x, k.y, k.w, k.h); for (let i = 1; i < 4; i++) for (let s = k.x + 0.2; s < -k.x - 0.1; s += 0.3) dot(k, s, k.y + (k.h * i) / 4, 0.06); });
  add('pond', (k) => { cloud(k, k.w / 2, k.h / 2, 6, 0.14); water(k); });
  add('rock', (k) => { k.shape([k.x + k.w * 0.15, k.y + k.h * 0.1], [k.x + k.w * 0.65, k.y], [-k.x, k.y + k.h * 0.4], [k.x + k.w * 0.85, -k.y], [k.x + k.w * 0.25, -k.y - k.h * 0.05], [k.x, k.y + k.h * 0.55]); k.stroke([k.x + k.w * 0.15, k.y + k.h * 0.1], [-k.w * 0.05, -k.h * 0.05], [k.x + k.w * 0.85, -k.y]); });
  add('stones', (k) => { const n = Math.max(2, Math.round(k.w / 0.6)); for (let i = 0; i < n; i++) k.oval(k.x + (k.w * (i + 0.5)) / n, (i % 2 ? 1 : -1) * k.h * 0.1, k.w / n * 0.38, k.h * 0.36); });

  /* ---------- gym and leisure ---------- */
  add('treadmill', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.08); k.rect(k.x + k.w * 0.18, k.y + k.h * 0.25, k.w * 0.64, k.h * 0.68, 0.04); k.rect(k.x + k.w * 0.1, k.y + k.h * 0.06, k.w * 0.8, k.h * 0.1, 0.04); });
  add('exbike', (k) => { line(k, 0, k.y, 0, -k.y); k.rect(k.x, k.y + k.h * 0.12, k.w, 0.07, 0.03); dot(k, 0, k.y + k.h * 0.38, k.w * 0.3); k.oval(0, k.y + k.h * 0.76, k.w * 0.2, k.h * 0.1); k.rect(k.x + 0.04, -k.y - 0.07, k.w - 0.08, 0.07, 0.03); });
  add('elliptical', (k) => { dot(k, 0, k.y + k.h * 0.18, k.w * 0.32); k.rect(k.x + k.w * 0.08, k.y + k.h * 0.38, k.w * 0.3, k.h * 0.55, 0.1); k.rect(k.x + k.w * 0.62, k.y + k.h * 0.38, k.w * 0.3, k.h * 0.55, 0.1); line(k, k.x, k.y + k.h * 0.08, k.x + k.w * 0.25, k.y + k.h * 0.4); line(k, -k.x, k.y + k.h * 0.08, -k.x - k.w * 0.25, k.y + k.h * 0.4); });
  add('rower', (k) => { line(k, 0, k.y, 0, -k.y); dot(k, 0, k.y + k.h * 0.1, k.w * 0.35); k.rect(k.x, k.y + k.h * 0.24, k.w, 0.07, 0.03); k.rect(-k.w * 0.25, k.h * 0.12, k.w * 0.5, k.h * 0.12, 0.08); });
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
  add('car', (k) => {
    const { x, y, w, h } = k;
    k.rect(x, y, w, h, w * 0.3);
    k.rect(x + w * 0.1, y + h * 0.25, w * 0.8, h * 0.14, 0.15);
    k.rect(x + w * 0.12, y + h * 0.7, w * 0.76, h * 0.1, 0.12);
    for (const side of [-1, 1]) k.rect(side * w * 0.5 - (side > 0 ? 0 : 0.14), y + h * 0.27, 0.14, 0.08, 0.03);
  });
  add('pickup', (k) => { const { x, y, w, h } = k; k.rect(x, y, w, h, 0.3); k.rect(x + w * 0.1, y + h * 0.2, w * 0.8, h * 0.1, 0.1); k.rect(x + w * 0.1, y + h * 0.42, w * 0.8, h * 0.06, 0.05); k.rect(x + w * 0.08, y + h * 0.54, w * 0.84, h * 0.42, 0.04); columns(k, x + w * 0.08, y + h * 0.54, w * 0.84, h * 0.42, 6); });
  add('bike', (k) => { const { x, y, w, h } = k; k.oval(0, y + h * 0.17, w * 0.08, h * 0.17); k.oval(0, y + h * 0.83, w * 0.08, h * 0.17); line(k, 0, y + h * 0.17, 0, y + h * 0.83); line(k, x, y + h * 0.28, x + w, y + h * 0.28); k.oval(0, y + h * 0.62, w * 0.14, h * 0.07); });
  add('motorcycle', (k) => { const { x, y, w, h } = k; k.rect(-w * 0.1, y, w * 0.2, h * 0.3, w * 0.1); k.rect(-w * 0.13, y + h * 0.7, w * 0.26, h * 0.3, w * 0.1); k.oval(0, y + h * 0.52, w * 0.25, h * 0.24); line(k, x, y + h * 0.28, -x, y + h * 0.28); k.oval(0, y + h * 0.66, w * 0.15, h * 0.1); });
  add('golfcart', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.15); k.rect(k.x + 0.08, k.y + k.h * 0.25, k.w - 0.16, k.h * 0.5, 0.05); for (const px of [-k.w * 0.22, k.w * 0.22]) dot(k, px, k.h * 0.12, 0.16); k.rect(k.x + 0.1, -k.y - k.h * 0.18, k.w - 0.2, k.h * 0.12, 0.04); });
  add('boat', (k) => { const { x, y, w, h, ctx } = k; ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(x + w, y + h * 0.22, -x, y + h * 0.5); ctx.lineTo(-x - w * 0.06, -y); ctx.lineTo(x + w * 0.06, -y); ctx.lineTo(x, y + h * 0.5); ctx.quadraticCurveTo(x, y + h * 0.22, 0, y); ctx.closePath(); ctx.fill(); ctx.stroke(); k.rect(-w * 0.28, h * 0.02, w * 0.56, h * 0.2, 0.15); });
  add('workbench', (k) => { k.rect(k.x, k.y, k.w, k.h); line(k, k.x, k.y + k.h * 0.2, -k.x, k.y + k.h * 0.2); k.rect(-k.x - 0.4, -k.y - 0.1, 0.22, 0.16); });
  add('mower', (k) => { k.rect(k.x, k.y + k.h * 0.4, k.w, k.h * 0.6, 0.1); dot(k, 0, k.y + k.h * 0.7, k.w * 0.28); k.stroke([k.x + 0.1, k.y + k.h * 0.4], [k.x + 0.1, k.y], [-k.x - 0.1, k.y], [-k.x - 0.1, k.y + k.h * 0.4]); });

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
  add('salon', (k) => { dot(k, 0, -k.h * 0.05, k.w / 2); k.rect(-k.w * 0.3, k.y, k.w * 0.6, k.h * 0.18, 0.08); k.rect(-k.w * 0.22, -k.y - k.h * 0.14, k.w * 0.44, k.h * 0.14, 0.04); });
  add('hospitalbed', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.08); k.rect(k.x + 0.12, k.y + 0.1, k.w - 0.24, 0.35, 0.1); line(k, k.x, k.y + k.h * 0.35, -k.x, k.y + k.h * 0.35); line(k, k.x + 0.07, k.y + k.h * 0.4, k.x + 0.07, -k.y - 0.2); line(k, -k.x - 0.07, k.y + k.h * 0.4, -k.x - 0.07, -k.y - 0.2); });

  /* ---------- plan symbols ---------- */
  add('north', (k) => {
    dot(k, 0, k.h * 0.1, k.s * 0.36);
    solid(k, () => k.shape([0, -k.h * 0.26], [k.w * 0.14, k.h * 0.36], [0, k.h * 0.22]));
    k.shape([0, -k.h * 0.26], [-k.w * 0.14, k.h * 0.36], [0, k.h * 0.22]);
    k.ctx.save(); k.ctx.translate(0, -k.h * 0.39); k.mark('N', k.s * 0.22); k.ctx.restore();
  });
  add('arrow', (k) => { line(k, k.x, 0, -k.x, 0); solid(k, () => k.shape([-k.x, 0], [-k.x - k.h, k.y], [-k.x - k.h, -k.y])); });
  add('turning', (k) => { k.ctx.fillStyle = 'rgba(0, 0, 0, 0)'; dashed(k, () => circleSymbol(k)); k.mark('TURN', k.s * 0.1); });
  add('wheelchair', (k) => { k.rect(k.x + 0.1, k.y + 0.1, k.w - 0.2, k.h * 0.55, 0.06); k.rect(k.x, k.y + 0.15, 0.08, k.h * 0.5, 0.03); k.rect(-k.x - 0.08, k.y + 0.15, 0.08, k.h * 0.5, 0.03); line(k, k.x + 0.15, k.y + k.h * 0.65, k.x + 0.15, -k.y - 0.08); line(k, -k.x - 0.15, k.y + k.h * 0.65, -k.x - 0.15, -k.y - 0.08); dot(k, k.x + 0.15, -k.y - 0.05, 0.05); dot(k, -k.x - 0.15, -k.y - 0.05, 0.05); });
  add('person', (k) => { k.oval(0, 0, k.w / 2, k.h * 0.38); dot(k, 0, 0, Math.min(k.w * 0.18, k.h * 0.32)); });
  add('dog', (k) => { k.oval(0, k.h * 0.06, k.w * 0.45, k.h * 0.28); dot(k, 0, -k.h * 0.3, k.w * 0.34); k.oval(-k.w * 0.34, -k.h * 0.3, k.w * 0.14, k.h * 0.1); k.oval(k.w * 0.34, -k.h * 0.3, k.w * 0.14, k.h * 0.1); line(k, 0, k.h * 0.34, k.w * 0.2, -k.y); });
  add('cat', (k) => { k.oval(0, k.h * 0.05, k.w * 0.4, k.h * 0.26); dot(k, 0, -k.h * 0.3, k.w * 0.35); k.stroke([-k.w * 0.3, -k.h * 0.36], [-k.w * 0.24, -k.h * 0.5], [-k.w * 0.06, -k.h * 0.43]); k.stroke([k.w * 0.3, -k.h * 0.36], [k.w * 0.24, -k.h * 0.5], [k.w * 0.06, -k.h * 0.43]); k.ctx.beginPath(); k.ctx.moveTo(0, k.h * 0.3); k.ctx.quadraticCurveTo(k.w * 0.6, k.h * 0.38, k.w * 0.25, -k.y); k.ctx.stroke(); });
  add('section', (k) => { solid(k, () => k.shape([-k.w * 0.42, -k.h * 0.1], [0, k.y], [k.w * 0.42, -k.h * 0.1])); dot(k, 0, k.h * 0.1, k.s * 0.38); k.mark('A', k.s * 0.4); });
  add('elevmark', (k) => { solid(k, () => k.shape([k.x, 0], [0, k.y], [-k.x, 0], [0, -k.y])); dot(k, 0, 0, k.s * 0.32); k.mark('1', k.s * 0.36); });
  add('exit', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.02); k.mark('EXIT', k.h * 0.7); });
  add('extinguisher', (k) => { circleSymbol(k, 'FE', 0.45); });
  add('firstaid', (k) => { k.rect(k.x, k.y, k.w, k.h, 0.03); const a = k.h * 0.16; solid(k, () => { k.rect(-a / 2, -k.h * 0.36, a, k.h * 0.72); k.rect(-k.h * 0.36, -a / 2, k.h * 0.72, a); }); });

  function draw(style, kit) {
    const shape = STYLES[style];
    if (shape) shape(kit);
    else kit.rect(kit.x, kit.y, kit.w, kit.h);
  }

  const Fittings = { draw, has: (style) => !!STYLES[style] };

  if (typeof module !== 'undefined' && module.exports) module.exports = Fittings;
  else root.Fittings = Fittings;
})(this);
