/* The cabinet maker's list: every cabinet and island in the plan with its finished outside sizes and what is
   in its front. Numbered room by room, left to right, so the numbers can be chalked on the walls. */
(function (root) {
  'use strict';
  // the choices on the Cabinet colour menu; the first is the oak they are drawn in
  const COLOURS = [['', 'Oak'], ['#f1eee7', 'White'], ['#cbc3b4', 'Greige'], ['#9aa58c', 'Sage green'], ['#56634f', 'Deep green'],
    ['#46464a', 'Charcoal'], ['#3d4a5e', 'Navy'], ['#7a5a43', 'Walnut']];
  // styles that are joinery a cabinet maker would build
  const BUILT = ['kbase', 'ksink', 'kcorner', 'krange', 'ktower', 'khood', 'kcooktop', 'kunit', 'kisland', 'basecab', 'cornercab', 'drawerbase', 'sinkbase', 'hobbase', 'doublesink', 'wallcab', 'glasscab', 'pantry', 'larder4',
    'openlarder', 'larderwall', 'pantrywall', 'ovenwall', 'builtinshelves', 'bookshelf', 'fridgesurround', 'sideboard', 'cabinet', 'dresser', 'vanity',
    'drawervanity', 'nightstand', 'shakerisland', 'waterfall', 'oventower', 'reededcab'];
  const FRONT = { drawers: 'drawers', doors: 'doors', wide: 'wide doors', combo: 'drawer over doors', glass: 'glass doors', open: 'open shelves',
    shelves: 'open shelves above drawers', mix: 'drawers and doors' };
  const ENDS = { open: 'open ends', panels: 'side panels hiding the overhang', fall: 'waterfall both ends', fallleft: 'waterfall left end', fallright: 'waterfall right end' };

  const is = (el) => !!el && !!el.c && BUILT.includes(el.style);
  const colourName = (el) => (COLOURS.find(([v]) => v === (el.cabColour || '')) || [0, el.cabColour])[1];

  /* How tall the piece is built, where its choices settle that; 0 when the drawing has to be measured. */
  function heightOf(el) {
    if (el.tall > 0) return el.tall;
    if (el.style === 'kisland') return 0.9;
    if (el.style !== 'kunit') return 0;
    const kind = (el.unit || {}).kind || 'base';
    return kind === 'wall' ? 0.75 : kind === 'tall' ? 2.4 : 0.9;
  }

  /* What is in the front and what is let into it, in words. `len` writes a length. */
  function notes(el, len) {
    const out = [];
    if (el.style === 'kunit') {
      const s = el.unit || {}, kind = s.kind || 'base';
      const front = s.front || (kind === 'tall' ? 'combo' : kind === 'wall' ? 'doors' : 'drawers');
      if (kind === 'tall') {
        out.push(front === 'combo' ? 'drawers below, doors above' : front === 'doors' ? 'doors below and above' : FRONT.shelves);
        if (front !== 'doors') out.push(`${s.drawers || 3} drawers a stack`);
        out.push(`lower section to ${len(s.split || 0.9)}`);
        if (s.ovens) out.push('double oven opening');
      } else {
        out.push(FRONT[front]);
        if (front === 'drawers') out.push(`${s.drawers || 3} drawers a stack`);
        if (s.sink) out.push(s.sink === 'farm' ? 'farmhouse sink' : 'under-mounted sink');
      }
    } else if (el.style === 'kisland') {
      const s = el.isle || {}, seat = s.seat >= 0 ? s.seat : 0.3;
      out.push(FRONT[s.front || 'mix'], `cupboards ${len(el.h - seat)} deep`, seat ? `${len(seat)} seating overhang` : 'no overhang', ENDS[s.ends || 'open']);
      if (s.sink) out.push('sink cut-out');
      if (s.hob) out.push('cooktop cut-out');
    }
    if (el.pulls === 'black') out.push('black handles');
    if (el.cab === 'none') out.push('no crown');
    if (el.cab === 'full') out.push('crown, light rail and plinth');
    if (el.cab === 'ceiling') out.push('crown up to the ceiling');
    return out.join('; ');
  }

  const HEADS = ['No.', 'Piece', 'Room', 'Width', 'Depth', 'Height', 'Off floor', 'Colour', 'Fronts and details'];

  /* `name(el)` and `room(el)` say what and where; `len(m)` writes a length; `measure(el)` gives a drawn height. */
  function rows(elements, { name, room, len, measure }) {
    return elements.filter(is)
      .map((el) => ({ el, where: room(el) }))
      .sort((a, b) => a.where.localeCompare(b.where) || a.el.c.x - b.el.c.x || a.el.c.y - b.el.c.y)
      .map(({ el, where }, i) => [String(i + 1), name(el), where, len(el.w), len(el.h), len(heightOf(el) || measure(el)),
        el.lift > 0 ? len(el.lift) : '', colourName(el), notes(el, len)]);
  }

  const Schedule = { rows, is, notes, heightOf, HEADS, COLOURS, BUILT };
  if (typeof module !== 'undefined' && module.exports) module.exports = Schedule;
  else root.Schedule = Schedule;
})(this);
