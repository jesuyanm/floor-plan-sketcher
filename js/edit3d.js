/* Changing the plan from inside the 3D view: tap a piece to choose it, drag the chosen piece to move it, and
   use the bar underneath to turn, size, copy, delete or add. World axes: plan x is x, plan y is z, height is y. */
(function (root) {
  'use strict';

  /* How far along the ray it enters a box standing on the plan, or null if it misses.
     box: { c, w, h, angle, lo, hi } with lo and hi the heights of its underside and top. */
  function rayBox({ origin, dir }, box) {
    const cos = Math.cos(box.angle || 0), sin = Math.sin(box.angle || 0);
    const px = origin[0] - box.c.x, pz = origin[2] - box.c.y;
    const from = [px * cos + pz * sin, origin[1], -px * sin + pz * cos];
    const way = [dir[0] * cos + dir[2] * sin, dir[1], -dir[0] * sin + dir[2] * cos];
    const low = [-box.w / 2, box.lo, -box.h / 2], high = [box.w / 2, box.hi, box.h / 2];
    let near = 0, far = Infinity;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(way[i]) < 1e-9) {
        if (from[i] < low[i] || from[i] > high[i]) return null;
        continue;
      }
      const a = (low[i] - from[i]) / way[i], b = (high[i] - from[i]) / way[i];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    return near <= far ? near : null;
  }

  /* Where the ray meets a level surface `height` up, as a point on the plan. */
  function onLevel({ origin, dir }, height) {
    const t = (height - origin[1]) / dir[1];
    return t > 0 && Number.isFinite(t) ? { x: origin[0] + dir[0] * t, y: origin[2] + dir[2] * t } : null;
  }

  /* The nearest box hit. Rugs and other flat things give way to anything standing above them. */
  function pick(ray, boxes) {
    let best = null, flat = null;
    for (const box of boxes) {
      const t = rayBox(ray, { ...box, hi: Math.max(box.hi, box.lo + 0.03) });
      if (t === null) continue;
      if (box.hi - box.lo < 0.05) { if (!flat || t < flat.t) flat = { box, t }; } else if (!best || t < best.t) best = { box, t };
    }
    return (best || flat || {}).box || null;
  }

  const corners = (box) => {
    const cos = Math.cos(box.angle || 0), sin = Math.sin(box.angle || 0);
    return [box.lo, box.hi].flatMap((y) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
      const x = (sx * box.w) / 2, z = (sy * box.h) / 2;
      return [box.c.x + x * cos - z * sin, y, box.c.y + x * sin + z * cos];
    }));
  };
  const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

  /* `api` is what the app lends: the view, the pieces on this floor, and ways to change them. */
  function create(api) {
    const $ = (id) => document.getElementById(id);
    let on = false, dragged = null;
    const outline = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    outline.setAttribute('class', 'three-outline');
    outline.setAttribute('aria-hidden', 'true');
    const path = outline.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
    const labels = outline.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'));
    let marks = [], sizes = true;

    const boxes = () => api.pieces().map((el) => api.boxOf(el));
    /* A wall is only taken hold of where nothing else is in the way. */
    const under = (ray) => pick(ray, boxes().filter((b) => b.el.type !== 'wall')) || pick(ray, boxes().filter((b) => b.el.type === 'wall'));
    const chosen = () => api.pieces().find((el) => api.isSelected(el.id));

    function draw() {
      const view = api.view(), canvas = $('three-canvas');
      if (!on || !view) { path.setAttribute('d', ''); labels.replaceChildren(); return; }
      Object.assign(outline.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${canvas.clientWidth}px`, height: `${canvas.clientHeight}px` });
      const el = chosen(), shown = [], taken = [];
      // a figure is left out where it would sit on top of one already there
      const tag = (at, text, own) => {
        const p = at && view.project(at);
        if (!p || p[0] < 0 || p[1] < 0 || p[0] > canvas.clientWidth || p[1] > canvas.clientHeight) return;
        const half = text.length * 3.6 + 6;
        const hits = () => taken.some((t) => Math.abs(t[0] - p[0]) < t[2] + half && Math.abs(t[1] - p[1]) < 17);
        if (own) { while (hits()) p[1] += 17; } else if (hits()) return; // the chosen piece's own sizes step down instead
        taken.push([p[0], p[1], half]);
        shown.push([p, text, own]);
      };
      if (el) {
        const box = api.boxOf(el), moved = dragged ? { ...box, c: dragged.c } : box, c = corners(moved);
        const pts = c.map((p) => view.project(p));
        path.setAttribute('d', EDGES.filter(([a, b]) => pts[a] && pts[b]).map(([a, b]) => `M${pts[a][0].toFixed(1)} ${pts[a][1].toFixed(1)}L${pts[b][0].toFixed(1)} ${pts[b][1].toFixed(1)}`).join(''));
        if (sizes) {
          const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
          // along whichever edges are nearer the eye
          const near = (list) => list.reduce((best, at) => { const q = view.project(at); return q && (!best || q[1] > best.q) ? { at, q: q[1] } : best; }, null);
          const wide = near([mid(c[0], c[1]), mid(c[3], c[2])]), deep = near([mid(c[0], c[3]), mid(c[1], c[2])]);
          if (wide) tag(wide.at, `${api.length(box.w)} wide`, true);
          if (deep && el.type !== 'wall') tag(deep.at, `${api.length(box.h)} deep`, true);
          tag(mid(c[2], c[6]), `${api.length(box.hi - box.lo)} high`, true);
          if (box.lo > 0.02) tag([moved.c.x, box.lo / 2, moved.c.y], `${api.length(box.lo)} off floor`, true);
        }
      } else path.setAttribute('d', '');
      if (sizes) for (const m of marks) tag([m.p.x, 0.02, m.p.y], m.label);
      // the same text nodes are used again, so turning the view does not churn the page
      while (labels.childNodes.length > shown.length) labels.lastChild.remove();
      shown.forEach(([p, text, own], i) => {
        const node = labels.childNodes[i] || labels.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'text'));
        if (node.textContent !== text) node.textContent = text;
        node.setAttribute('x', p[0].toFixed(1));
        node.setAttribute('y', p[1].toFixed(1));
        node.setAttribute('class', own ? 'own' : '');
      });
    }

    function refresh() {
      const el = chosen();
      marks = on ? api.marks() : [];
      $('three-edit-piece').classList.toggle('idle', !el || !el.c); // unseen but still taking its room
      $('three-edit-name').textContent = el ? api.describe(el) : 'Tap a piece to change it. Drag the outlined piece to move it.';
      if (el) $('three-edit-ceiling').setAttribute('aria-pressed', String(!!el.reach));
      draw();
    }

    function turnOn(next) {
      if (on === next) return;
      on = next;
      dragged = null;
      $('three-edit').setAttribute('aria-pressed', String(on));
      $('three-edit-bar').hidden = !on;
      $('three').classList.toggle('editing', on);
      if (on) $('three').append(outline); else outline.remove();
      api.mode(on);
      if (on) refresh();
    }

    $('three-edit').addEventListener('click', () => turnOn(!on));
    $('three-edit-done').addEventListener('click', () => turnOn(false));
    $('three').addEventListener('close', () => turnOn(false));
    $('three-edit-bar').addEventListener('click', (e) => {
      const button = e.target.closest('[data-edit]');
      if (!button) return;
      if (button.dataset.edit === 'sizes') {
        sizes = !sizes;
        button.setAttribute('aria-pressed', String(sizes));
        draw();
        return;
      }
      const el = chosen();
      api.act(button.dataset.edit, el);
      refresh();
    });

    return {
      get on() { return on; },
      /* The plan changed: build the view again, keeping where you are looking from. */
      sync() { if (on) { api.rebuild(); refresh(); } },
      say(message) { if (on) $('three-edit-name').textContent = message; },
      painted: draw,
      refresh() { if (on) refresh(); },
      tap(x, y) {
        if (!on) return;
        const hit = under(api.view().ray(x, y));
        api.select(hit ? hit.el : null);
        refresh();
      },
      grab(x, y) {
        const el = on && chosen();
        if (!el || !el.c) return null;
        const box = api.boxOf(el), ray = api.view().ray(x, y);
        if (rayBox(ray, box) === null) return null;
        // it slides on the level the finger took hold of it at
        const level = Math.min(box.hi, box.lo + (box.hi - box.lo) / 2), start = onLevel(ray, level);
        if (!start) return null;
        let moved = false;
        return {
          move(mx, my) {
            const at = onLevel(api.view().ray(mx, my), level);
            if (!at) return;
            const dx = at.x - start.x, dy = at.y - start.y;
            if (!moved && Math.hypot(dx, dy) < 0.03) return;
            moved = true;
            dragged = { c: { x: el.c.x + dx, y: el.c.y + dy } };
            draw();
          },
          end() {
            const to = dragged && dragged.c;
            dragged = null;
            if (moved && to) api.moveTo(el, to); else draw();
          },
          cancel() { dragged = null; draw(); },
        };
      },
    };
  }

  const Edit3D = { create, rayBox, onLevel, pick };
  if (typeof module !== 'undefined' && module.exports) module.exports = Edit3D;
  else root.Edit3D = Edit3D;
})(typeof window !== 'undefined' ? window : globalThis);
