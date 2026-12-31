/* The building as the Design Assistant reads it: every floor with everything drawn on it, shown or hidden, its
   rooms, what stands in each and what the plan does not say. It only reads; the plan stays the one record. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const W = need('./walls.js', 'Walls');
  const Fl = need('./floors.js', 'Floors');

  const USES = { bedroom: 'Bedroom', bathroom: 'Bathroom', kitchen: 'Kitchen', living: 'Living room', dining: 'Dining room', office: 'Office',
    hall: 'Hall or entry', closet: 'Closet or storage', laundry: 'Laundry', mechanical: 'Mechanical room', garage: 'Garage', outdoor: 'Outdoors', other: 'Other' };
  // tried in order: "laundry closet" is a closet, "bedroom closet" too
  const NAMES = [['closet', /closet|pantry|w\.?i\.?c\b|storage|linen/i], ['bathroom', /bath|powder|ensuite|washroom|\bwc\b/i], ['bedroom', /bed(?!ding)|nursery|primary|master|guest/i],
    ['kitchen', /kitchen/i], ['dining', /dining/i], ['living', /living|family|great room|lounge/i], ['office', /office|study|den\b/i], ['hall', /hall|corridor|entry|foyer|landing/i],
    ['laundry', /laundry/i], ['mechanical', /mechanical|furnace|utility/i], ['garage', /garage/i], ['outdoor', /deck|patio|porch|yard|balcony|garden|drive/i]];
  const NEAR = 0.01; // a piece this close to a wall line could be on either side of it

  /* What a room is for, and how that is known: chosen by the person, read from its name or its fixtures, or not. */
  function useOf(el, items) {
    if (USES[el.use]) return { use: el.use, from: 'chosen' };
    const named = NAMES.find(([, words]) => words.test(el.label || ''));
    if (items.some((e) => ['toilet', 'bath', 'shower'].includes(e.type))) return { use: 'bathroom', from: 'fixtures' };
    if (named) return { use: named[0], from: 'name' };
    if (items.some((e) => e.type === 'bed')) return { use: 'bedroom', from: 'fixtures' };
    return { use: '', from: 'unknown' };
  }

  const edgeGap = (p, ring) => M.distanceToEdges(p, ring, true);
  /* The room a piece is in: the one on whose side of the wall line it sits. 'unclear' on the line itself. */
  function roomAt(rooms, p) {
    const room = rooms.find((r) => G.pointInPolygon(p, r.ring) && edgeGap(p, r.ring) > NEAR);
    if (room) return room;
    return rooms.some((r) => edgeGap(p, r.ring) <= NEAR) ? 'unclear' : null;
  }

  function floorModel(floors, i, usual) {
    const floor = floors[i], elements = floor.elements;
    // a space walled off inside a room answers for its own ground before the room around it
    const rooms = elements.filter((e) => e.type === 'room' && (!e.zone || e.space))
      .sort((a, b) => !!b.space - !!a.space || G.polygonArea(M.ring(a)) - G.polygonArea(M.ring(b)))
      .map((el) => {
        const ring = M.ring(el), inner = W.faces(ring, usual).inner.map(([from]) => from);
        return { id: el.id, el, name: el.label || '', ring, inner, area: G.polygonArea(inner), items: [] };
      });
    const unclear = [];
    for (const el of elements) {
      if (!el.c || el.type === 'room') continue;
      const r = roomAt(rooms, el.c);
      if (r === 'unclear') unclear.push(el);
      else if (r) r.items.push(el);
    }
    for (const r of rooms) Object.assign(r, useOf(r.el, r.items));
    const shown = new Set((floor.layers || []).filter((l) => l.visible === false).map((l) => l.id));
    return {
      id: floor.id, name: floor.name, index: i, height: floor.height, elements, rooms, unclear,
      hidden: elements.filter((e) => shown.has(e.layer)).length,
      climb: Fl.climbIn(floors, floor.id), drop: Fl.dropIn(floors, floor.id),
      below: i > 0 ? { elements: floors[i - 1].elements, climb: Fl.climbIn(floors, floors[i - 1].id), slab: Fl.slabOf(floor) } : null,
    };
  }

  /* `floors` as Floors.all gives them. */
  const build = (floors, { usual = W.DEFAULT } = {}) => ({ floors: floors.map((_, i) => floorModel(floors, i, usual)), usual });

  const Analysis = { USES, useOf, roomAt, floorModel, build };
  if (typeof module !== 'undefined' && module.exports) module.exports = Analysis;
  else root.Analysis = Analysis;
})(this);
