/* Where each project was left on this device: the part of the page in view, the zoom, the tool, the library and
   the 3D view with its camera. None of it is part of a plan, so it is never sent anywhere or saved into a file.
   The floor is already kept with the plan, and other choices (look, ceilings, surroundings) have their own keys. */
(function (root) {
  'use strict';
  const STORE = 'floorplan.session.v1';
  const KEPT = 40; // projects remembered

  const real = (...values) => values.every(Number.isFinite);
  const point = (p) => (Array.isArray(p) && p.length === 3 && real(...p) ? p.map((v) => v) : null);

  /* A 3D camera as saved, or null when any of it is missing or not a number. */
  function camera(c) {
    if (!c || !['orbit', 'eye'].includes(c.mode) || !c.orbit || !c.eye) return null;
    const { orbit: o, eye: e } = c;
    const target = point(o.target);
    if (!target || !real(o.turn, o.tilt, o.far, e.x, e.z, e.yaw, e.pitch) || !(o.far > 0)) return null;
    return { mode: c.mode, orbit: { target, turn: o.turn, tilt: o.tilt, far: o.far }, eye: { x: e.x, z: e.z, yaw: e.yaw, pitch: e.pitch } };
  }

  function clean(s) {
    if (!s || typeof s !== 'object') return null;
    const v = s.view, t = s.three;
    return {
      view: v && real(v.cx, v.cy, v.scale) && v.scale >= 1 && v.scale <= 4000 ? { cx: v.cx, cy: v.cy, scale: v.scale } : null,
      tool: typeof s.tool === 'string' ? s.tool.slice(0, 12) : '',
      library: s.library === true,
      three: t && typeof t === 'object' ? { open: t.open === true, view: ['house', 'top', 'eye'].includes(t.view) ? t.view : 'house', camera: camera(t.camera) } : null,
      at: Number.isFinite(s.at) ? s.at : 0,
    };
  }

  function create(storage = root.localStorage) {
    const all = () => { try { const kept = JSON.parse(storage.getItem(STORE)); return kept && typeof kept === 'object' ? kept : {}; } catch { return {}; } };
    return {
      read: (id) => clean(all()[id]),
      write(id, state, now = Date.now()) {
        const kept = all();
        kept[id] = { ...state, at: now };
        const ids = Object.keys(kept).sort((a, b) => (kept[b].at || 0) - (kept[a].at || 0));
        for (const old of ids.slice(KEPT)) delete kept[old];
        try { storage.setItem(STORE, JSON.stringify(kept)); } catch { /* it is only a convenience */ }
      },
    };
  }

  const Session = { create, clean };
  if (typeof module !== 'undefined' && module.exports) module.exports = Session;
  else root.Session = Session;
})(this);
