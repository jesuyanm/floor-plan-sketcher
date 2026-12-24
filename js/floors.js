/* Storeys, stacked. The floor being drawn is state.elements and state.layers; the others wait in
   state.floors, ordered from the bottom up. A plan with one floor has no state.floors at all.

   Heights are in metres. An elevation is the top of a floor's finished surface above the ground floor's.
   Each floor has its ceiling height and the thickness of the structure it stands on (its slab). */
(function (root) {
  'use strict';

  const GROUND = 'g';
  const SLAB = { ground: 0.15, upper: 0.3 };
  const WALLS = ['room', 'wall', 'curve', 'window', 'opening'];
  const HEIGHT = 2.4;

  const sane = (v, lo, hi) => (Number.isFinite(v) && v >= lo && v <= hi ? v : undefined);
  const slabOf = (f) => sane(f.slab, 0.02, 1.5) ?? (f.id === GROUND ? SLAB.ground : SLAB.upper);

  /* Every floor with its drawing, bottom to top. */
  function all(state, usual = HEIGHT) {
    const here = state.floor || GROUND;
    const list = state.floors && state.floors.length ? state.floors : [{ id: GROUND, name: 'Ground floor' }];
    return list.map((f) => (f.id === here
      ? { ...f, height: sane(state.wallHeight, 1.5, 8) ?? usual, elements: state.elements, layers: state.layers, active: state.active }
      : { ...f, height: sane(f.height, 1.5, 8) ?? usual, elements: f.elements || [], layers: f.layers || [], active: f.active || '' }));
  }

  /* The elevation of each floor in an ordered list. A floor given its own elevation keeps it, and the rest follow. */
  function levels(floors) {
    const at = floors.map(() => 0);
    const ground = Math.max(0, floors.findIndex((f) => f.id === GROUND));
    const own = (f) => sane(f.elev, -100, 200);
    at[ground] = own(floors[ground]) ?? 0;
    for (let i = ground + 1; i < floors.length; i++) at[i] = own(floors[i]) ?? at[i - 1] + floors[i - 1].height + slabOf(floors[i]);
    for (let i = ground - 1; i >= 0; i--) at[i] = own(floors[i]) ?? at[i + 1] - slabOf(floors[i + 1]) - floors[i].height;
    return at.map((v) => Math.round(v * 10000) / 10000);
  }

  const indexOf = (floors, id) => Math.max(0, floors.findIndex((f) => f.id === id));

  /* How far a staircase on floor `id` has to climb: to the floor above. With none drawn yet, to where one
     would be: this floor's ceiling and the thickness of the next floor's structure. */
  function climbIn(floors, id) {
    const i = indexOf(floors, id);
    if (i + 1 >= floors.length) return Math.round((floors[i].height + SLAB.upper) * 10000) / 10000;
    const at = levels(floors), rise = at[i + 1] - at[i];
    return rise >= 1.5 && rise <= 8 ? Math.round(rise * 10000) / 10000 : floors[i].height;
  }
  const climb = (state, usual) => climbIn(all(state, usual), state.floor || GROUND);
  /* How far a staircase going down from floor `id` drops. With no floor below, a storey like this one. */
  function dropIn(floors, id) {
    const i = indexOf(floors, id);
    if (i > 0) return climbIn(floors, floors[i - 1].id);
    return Math.round((floors[i].height + slabOf(floors[i])) * 10000) / 10000;
  }
  const drop = (state, usual) => dropIn(all(state, usual), state.floor || GROUND);

  /* The parts of the state that change when the list becomes `floors` and floor `id` is the one being drawn. */
  function patch(floors, id) {
    const here = floors[indexOf(floors, id)];
    return {
      floors: floors.map((f) => {
        if (f.id !== here.id) return f;
        const { elements, layers, active, ...about } = f;
        return about;
      }),
      floor: here.id, elements: here.elements, layers: here.layers, active: here.active, wallHeight: here.height,
    };
  }

  const switchTo = (state, id, usual) => patch(all(state, usual), id);

  /* A new floor above the top one, or a basement below the bottom one. With `copy`, the walls, rooms and
     windows of the floor next to it come along. `uid` makes ids, `newLayer` makes a layer. */
  function add(state, { below = false, copy = false, usual, uid, newLayer }) {
    const floors = all(state, usual);
    const beside = floors[below ? 0 : floors.length - 1];
    const layer = newLayer('Plan');
    const elements = !copy ? [] : beside.elements.filter((e) => WALLS.includes(e.type))
      .map((e) => ({ ...JSON.parse(JSON.stringify(e)), id: uid(), layer: layer.id }));
    const count = below ? floors.findIndex((f) => f.id === GROUND) : floors.length - 1 - indexOf(floors, GROUND);
    const name = below ? (count > 0 ? `Basement ${count + 1}` : 'Basement') : ['First', 'Second', 'Third', 'Fourth', 'Fifth'][count] ? `${['First', 'Second', 'Third', 'Fourth', 'Fifth'][count]} floor` : `Floor ${count + 1}`;
    const floor = { id: uid(), name, height: beside.height, elements, layers: [layer], active: layer.id };
    return patch(below ? [floor, ...floors] : [...floors, floor], floor.id);
  }

  /* The ground floor stays; any other floor can go. */
  function remove(state, id, usual) {
    const floors = all(state, usual);
    if (id === GROUND || floors.length < 2) return patch(floors, state.floor || GROUND);
    const i = indexOf(floors, id), next = floors.filter((f) => f.id !== id);
    return patch(next, (state.floor || GROUND) === id ? next[Math.min(i, next.length) - (i > 0 ? 1 : 0)].id : state.floor || GROUND);
  }

  /* Change a floor's name, height, slab or elevation. A value of undefined puts it back to automatic. */
  function set(state, id, change, usual) {
    const floors = all(state, usual).map((f) => {
      if (f.id !== id) return f;
      const next = { ...f, ...change };
      for (const key of Object.keys(change)) if (change[key] === undefined) delete next[key];
      return next;
    });
    return patch(floors, state.floor || GROUND);
  }

  /* Every element on every floor of a saved plan. */
  const everything = (data) => [...(data.elements || []), ...(Array.isArray(data.floors) ? data.floors.flatMap((f) => (f && f.elements) || []) : [])];

  const Floors = { GROUND, SLAB, slabOf, all, levels, climb, climbIn, drop, dropIn, switchTo, add, remove, set, everything, patch };

  if (typeof module !== 'undefined' && module.exports) module.exports = Floors;
  else root.Floors = Floors;
})(typeof self !== 'undefined' ? self : this);
