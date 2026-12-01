/* Ready-made doors, windows, furniture and fittings. Sizes are in metres. */
(function (root) {
  'use strict';

  const item = (group, name, type, w, h, extra = {}) => ({ group, name, type, w, h, ...extra });

  const ITEMS = [
    item('Doors', 'Single door', 'door', 0.9, 0, { words: ['door', 'single door'] }),
    item('Doors', 'Double door', 'door', 1.5, 0, { style: 'double' }),
    item('Doors', 'Pocket door', 'door', 0.9, 0, { style: 'pocket' }),
    item('Doors', 'Bifold door', 'door', 0.9, 0, { style: 'bifold' }),
    item('Doors', 'Revolving door', 'door', 1.8, 0, { style: 'revolving' }),
    item('Doors', 'Sliding door', 'sliding', 1.8, 0, { words: ['sliding door'] }),
    item('Doors', 'Open doorway', 'opening', 0.9, 0, { words: ['opening', 'doorway'] }),

    item('Windows', 'Window', 'window', 1.2, 0, { words: ['window'] }),
    item('Windows', 'Casement window', 'window', 1.2, 0, { style: 'casement' }),
    item('Windows', 'Sliding window', 'window', 1.5, 0, { style: 'sliding' }),
    item('Windows', 'Picture window', 'window', 2.4, 0, { style: 'picture' }),
    item('Windows', 'Bay window', 'window', 2.0, 0, { style: 'bay' }),

    item('Bedroom', 'Single bed', 'bed', 0.9, 2.0, { words: ['single bed'] }),
    item('Bedroom', 'Double bed', 'bed', 1.4, 1.9, { words: ['bed', 'double bed'] }),
    item('Bedroom', 'Queen bed', 'bed', 1.5, 2.0, { words: ['queen bed'] }),
    item('Bedroom', 'King bed', 'bed', 1.9, 2.0, { words: ['king bed'] }),
    item('Bedroom', 'Bunk bed', 'bed', 0.9, 2.0, { style: 'bunk', words: ['bunk bed'] }),
    item('Bedroom', 'Wardrobe', 'wardrobe', 1.8, 0.6, { words: ['wardrobe', 'closet'] }),
    item('Bedroom', 'Sliding wardrobe', 'wardrobe', 2.4, 0.65, { style: 'sliding' }),

    item('Living', 'Armchair', 'sofa', 0.9, 0.85, { words: ['armchair'] }),
    item('Living', 'Two-seat sofa', 'sofa', 1.6, 0.9),
    item('Living', 'Three-seat sofa', 'sofa', 2.2, 0.9, { words: ['sofa', 'couch'] }),
    item('Living', 'L-shaped sofa', 'sofa', 2.6, 1.7, { style: 'l', words: ['l sofa', 'corner sofa'] }),
    item('Living', 'Coffee table', 'table', 1.1, 0.6, { words: ['coffee table'] }),
    item('Living', 'TV unit', 'tv', 1.8, 0.45, { words: ['tv', 'television'] }),
    item('Living', 'Plant', 'plant', 0.5, 0.5, { round: true, words: ['plant'] }),

    item('Dining and office', 'Table', 'table', 1.2, 0.8, { words: ['table'] }),
    item('Dining and office', 'Dining set for 6', 'table', 2.2, 1.7, { style: 'chairs', words: ['dining table', 'dining set'] }),
    item('Dining and office', 'Round set for 4', 'table', 1.8, 1.8, { style: 'chairs', round: true, words: ['round table'] }),
    item('Dining and office', 'Desk and chair', 'table', 1.4, 1.2, { style: 'desk', words: ['desk'] }),
    item('Dining and office', 'Chair', 'chair', 0.5, 0.5, { words: ['chair'] }),

    item('Kitchen', 'Counter', 'counter', 2.0, 0.6, { words: ['counter', 'worktop'] }),
    item('Kitchen', 'L-shaped counter', 'counter', 2.4, 1.8, { style: 'l', words: ['l counter'] }),
    item('Kitchen', 'Island', 'counter', 1.8, 0.9, { style: 'island', words: ['island'] }),
    item('Kitchen', 'Cooker', 'stove', 0.6, 0.6, { words: ['stove', 'cooker', 'oven'] }),
    item('Kitchen', 'Fridge', 'fridge', 0.7, 0.7, { words: ['fridge', 'refrigerator'] }),
    item('Kitchen', 'Double sink', 'sink', 1.0, 0.5, { style: 'double', words: ['double sink'] }),

    item('Bathroom', 'Toilet', 'toilet', 0.4, 0.7, { words: ['toilet', 'wc'] }),
    item('Bathroom', 'Wall-hung toilet', 'toilet', 0.38, 0.55, { style: 'wall' }),
    item('Bathroom', 'Basin', 'sink', 0.6, 0.45, { words: ['sink', 'basin'] }),
    item('Bathroom', 'Bathtub', 'bath', 1.7, 0.75, { words: ['bath', 'bathtub', 'tub'] }),
    item('Bathroom', 'Freestanding bath', 'bath', 1.7, 0.8, { style: 'free' }),
    item('Bathroom', 'Shower', 'shower', 0.9, 0.9, { words: ['shower'] }),
    item('Bathroom', 'Corner shower', 'shower', 0.9, 0.9, { style: 'corner' }),

    item('Stairs and structure', 'Straight stairs', 'stairs', 2.8, 1.0, { words: ['stairs', 'staircase', 'steps'] }),
    item('Stairs and structure', 'U-shaped stairs', 'stairs', 2.4, 2.1, { style: 'u' }),
    item('Stairs and structure', 'Spiral stairs', 'stairs', 1.8, 1.8, { style: 'spiral', round: true, words: ['spiral stairs'] }),
    item('Stairs and structure', 'Lift', 'lift', 1.6, 1.6, { words: ['lift', 'elevator'] }),
    item('Stairs and structure', 'Square column', 'column', 0.3, 0.3, { words: ['column', 'pillar', 'post'] }),
    item('Stairs and structure', 'Round column', 'column', 0.3, 0.3, { round: true }),
    item('Stairs and structure', 'Wall', 'wall', 3, 0, { words: ['wall'] }),
    item('Stairs and structure', 'Curved wall', 'curve', 3, 0, { words: ['curved wall'] }),
  ];

  const LINES = ['wall', 'door', 'sliding', 'opening', 'window'];

  /* The item a typed word asks for: "door", "a king bed", "add a window". */
  function find(text) {
    const word = String(text).toLowerCase().trim().replace(/^add\s+/, '').replace(/^(a|an)\s+/, '');
    return ITEMS.find((i) => i.name.toLowerCase() === word) || ITEMS.find((i) => (i.words || []).includes(word)) || null;
  }

  /* A new element of this kind centred on c. */
  function make(entry, c) {
    const base = { type: entry.type, label: '' };
    if (entry.style) base.style = entry.style;
    if (entry.type === 'curve') {
      // a quarter circle whose chord is about w long
      const r = entry.w / Math.SQRT2;
      return { ...base, c: { x: c.x, y: c.y + r * 0.85 }, r, start: -Math.PI * 0.75, sweep: Math.PI / 2 };
    }
    if (LINES.includes(entry.type)) {
      const line = { ...base, a: { x: c.x - entry.w / 2, y: c.y }, b: { x: c.x + entry.w / 2, y: c.y } };
      return entry.type === 'wall' ? line : { ...line, side: -1 };
    }
    return { ...base, c, w: entry.w, h: entry.h, angle: 0, round: !!entry.round };
  }

  /* Doors swap among doors and windows among windows; everything else within its type. */
  const family = (type) => (['door', 'sliding', 'opening'].includes(type) ? 'doors' : type);
  const variants = (el) => (['wall', 'curve'].includes(el.type) ? [] : ITEMS.filter((i) => family(i.type) === family(el.type)));

  /* Which variant an element currently is, going by style and then size. */
  function match(el) {
    const same = variants(el).filter((i) => i.type === el.type && (i.style || '') === (el.style || ''));
    const size = (i) => (el.a ? 0 : Math.abs(i.w - el.w) + Math.abs(i.h - el.h) + (!!i.round === !!el.round ? 0 : 10));
    return same.sort((a, b) => size(a) - size(b))[0] || null;
  }

  /* The same element in another style. Furniture takes that style's size. */
  function restyle(el, entry) {
    const next = { ...el, type: entry.type, style: entry.style || '' };
    if (el.a) {
      if (LINES.includes(entry.type) && entry.type !== 'wall') next.side = el.side || -1;
      return next;
    }
    return { ...next, w: entry.w, h: entry.h, round: !!entry.round };
  }

  const Library = { ITEMS, find, make, variants, match, restyle };

  if (typeof module !== 'undefined' && module.exports) module.exports = Library;
  else root.Library = Library;
})(this);
