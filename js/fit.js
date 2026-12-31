/* Whether a component can really go where it is proposed: how high each piece stands off the floor, as the 3D view
   draws it, and what that leaves free at the ceiling, on a wall and under an upper cabinet.
   A piece whose height cannot be found is never taken to be out of the way: it is reported as unsure. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const need = (file, name) => (node ? require(file) : root[name]);
  const S = need('./spatial.js', 'Spatial');
  const Lighting = need('./lighting.js', 'Lighting');

  // over head height a fixed piece takes the ceiling above it: a fitting there lights its top
  const OVERHEAD = 1.75;
  const style = (e) => e.style || '';

  let models = null; // name → { model, w, d, h } for items drawn from a real model
  const realMap = () => models || root.RealMap || {};
  const useModels = (map) => { models = map; cache.clear(); standing = new WeakMap(); };
  let standing = new WeakMap(); // the pieces of one set that reach the ceiling's concern, with their heights

  const cache = new Map();
  function measured(el, ceiling) {
    const lift = el.lift > 0 ? el.lift : 0;
    if (style(el) === 'model' || style(el) === 'appliance') {
      const all = realMap();
      const real = style(el) === 'model' ? Object.values(all).find((m) => m.model === el.model) : all[el.item];
      if (el.tall > 0) return { low: lift, high: lift + el.tall, source: 'typed' };
      if (real && real.h > 0) return { low: lift, high: lift + real.h * Math.sqrt((el.w / real.w) * (el.h / real.d)), source: 'model' };
      return null;
    }
    const Mesh3D = node ? require('./mesh3d.js') : root.Mesh3D;
    const off = Mesh3D && Mesh3D.offFloor(el, ceiling);
    if (off) return { ...off, source: 'drawn' };
    return el.tall > 0 ? { low: lift, high: lift + el.tall, source: 'typed' } : null;
  }

  /* Where a piece starts and ends off the floor: { low, high, source }, or null when it cannot be told. */
  function envelope(el, ceiling = 2.4) {
    if (!el.c || !(el.w > 0 && el.h > 0)) return null;
    const key = JSON.stringify([el.type, el.style, el.item, el.model, el.w, el.h, el.tall, el.lift, el.sized, el.cab, el.reach, el.unit, el.topThick, el.stair, ceiling]);
    if (!cache.has(key)) {
      if (cache.size > 3000) cache.clear();
      cache.set(key, measured(el, ceiling));
    }
    return cache.get(key);
  }

  const ELECTRICAL = ['outlet', 'switch', 'detector', 'jack', 'panel', 'thermostat', 'label', 'dimension', 'room', 'wall', 'door', 'window', 'sliding', 'opening', 'line'];
  // things that can stand in the way: not lights, not flat drawings, not the electrical symbols themselves
  const solid = (el) => !!(el.c && el.w > 0 && el.h > 0 && !ELECTRICAL.includes(el.type) && !Lighting.spec(el) && !/^(rug|curtain|outlet|switch|smoke|alarm)/i.test(style(el)));
  const named = (el) => el.item || el.label || (el.type === 'furniture' ? style(el) : el.type) || 'a piece';

  const isFan = (e) => /ceilingfan/.test(style(e));
  const isBeam = (e) => /^(beam|soffit)$/.test(style(e));

  /* The pieces of a set that could stand in anything's way, each with the circle it lies within and its height, worked
     out once for the set: a layout asks about thousands of places. */
  function standingIn(elements, ceiling) {
    let by = standing.get(elements);
    if (!by || by.length !== elements.length) standing.set(elements, (by = { length: elements.length, at: new Map() }));
    let list = by.at.get(ceiling);
    if (!list) by.at.set(ceiling, (list = elements.filter(solid).map((e) => ({ e, x: e.c.x, y: e.c.y, round: Math.hypot(e.w, e.h) / 2, fan: isFan(e), env: envelope(e, ceiling) }))));
    return list;
  }

  /* Whether a ceiling fitting can go at `p`. `by` are the pieces in the way, `unsure` the ones whose height is not known.
     `room` is the drawn room, for ceilings that are not flat. */
  function ceilingSpot(p, { elements, ceiling = 2.4, room = null, margin = 0.15 }) {
    const by = [], unsure = [];
    for (const { e, x, y, round, fan, env } of standingIn(elements, ceiling)) {
      const reach = fan ? 0.3 : margin;
      if (Math.abs(p.x - x) > round + reach || Math.abs(p.y - y) > round + reach || S.away(p, e) >= reach) continue;
      if (!env) unsure.push({ el: e, why: `the height of ${named(e)} is not known` });
      else if (env.high >= Math.min(OVERHEAD, ceiling - 0.35)) {
        by.push({ el: e, why: isFan(e) ? `${named(e)} turns there` : isBeam(e) ? `${named(e)} is in the ceiling there` : `${named(e)} reaches ${env.high.toFixed(2)} m, so the fitting would be in or above it` });
      }
    }
    const kind = room && (room.el || room).ceiling; // a surveyed room carries the drawn one in `el`
    if (kind === 'gable') unsure.push({ el: room, why: 'the ceiling is pitched, so the mounting height changes across the room' });
    if (kind === 'beams' || kind === 'coffered' || kind === 'diamond') unsure.push({ el: room, why: 'the ceiling has beams; the fitting has to fall between them' });
    return { ok: !by.length, by, unsure };
  }

  /* Whether a stretch of wall face is open between two heights, for an outlet, switch or wall light at `p` facing `n`. */
  function wallSpot(p, n, { elements, ceiling = 2.4, low = 0.3, high = 0.4 }) {
    const by = [], unsure = [];
    const front = { x: p.x + n.x * 0.06, y: p.y + n.y * 0.06 };
    for (const e of elements) {
      if (!solid(e) || S.away(front, e) > 0.01) continue;
      const env = envelope(e, ceiling);
      if (!env) unsure.push({ el: e, why: `the height of ${named(e)} is not known` });
      else if (env.high > low + 0.01 && env.low < high - 0.01) by.push({ el: e, why: `${named(e)} stands in front of it` });
    }
    return { ok: !by.length, by, unsure };
  }

  // how much of `a`'s footprint lies over `b`'s, by sampling
  function overlap(a, b) {
    let n = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if (S.away(S.local(a, (i / 4 - 0.5) * a.w * 0.9, (j / 2 - 0.5) * a.h * 0.9), b) < 0.02) n++;
    return n / 15;
  }

  /* The upper cabinets with a work surface under them: where a strip light is of use, and how high its underside is.
     A cabinet over a fridge, a range or bare floor gets none. */
  function underCabinet(elements, ceiling = 2.4) {
    const out = [];
    const surfaces = elements.filter((e) => e.c && (S.isCounter(e) || S.isSink(e) || /island|^waterfall$|^shakerisland$/.test(style(e))));
    for (const cab of elements) {
      if (!cab.c || !S.isWallCab(cab)) continue;
      const env = envelope(cab, ceiling);
      if (!env || env.low < 1.1) continue;
      let best = null;
      for (const s of surfaces) {
        const share = overlap(cab, s);
        if (share < 0.3) continue;
        const top = s.type === 'counter' || S.isSink(s) ? Math.min((envelope(s, ceiling) || {}).high || 0.91, 0.95) : (envelope(s, ceiling) || {}).high;
        if (!(top >= 0.75 && top <= 1.1)) continue;
        const gap = env.low - top;
        if (gap >= 0.3 && gap <= 0.85 && (!best || share > best.share)) best = { share, surface: s, gap };
      }
      if (best) out.push({ cab, surface: best.surface, underside: env.low, gap: best.gap });
    }
    return out;
  }

  const Fit = { OVERHEAD, envelope, solid, ceilingSpot, wallSpot, underCabinet, useModels, named };
  if (node) module.exports = Fit;
  else root.Fit = Fit;
})(this);
