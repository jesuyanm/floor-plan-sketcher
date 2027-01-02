/* The sizes of a piece beyond its outline: what fits inside it, how far it opens and the room needed to use it.
   Read from the piece as configured, never from a table of names, so a changed front or width is followed.
   Everything is in metres in the piece's own frame, +y its front:
     { footprint: {w, d},  usable: {w, d, h} | null,  sleep: {w, d} | null,
       moves: [{ kind: 'door'|'drawer'|'lid'|'pullout'|'extend', side: 'front'|'back'|'left'|'right', depth, x0, x1, hinge? }],
       clear: [{ side, depth, kind: 'use'|'install'|'service', basis: 'guideline'|'maker-typical' }],
       height: { from, to } | null }   above the floor, where it is known
   Clearances are comfortable working room, not building-code figures: those stay with their rule packs. */
(function (root) {
  'use strict';
  const BOARD = 0.018, BACK = 0.012, TOE = 0.1, COUNTER = 0.9144, TOP = 0.04;
  const use = (side, depth, basis = 'guideline') => ({ side, depth, kind: 'use', basis });

  /* Hinged doors across `w`: one up to 55 cm, then a pair. */
  function doors(w, side = 'front') {
    const n = w > 0.55 ? 2 : 1, each = w / n;
    return Array.from({ length: n }, (_, i) => ({ kind: 'door', side, depth: each, x0: -w / 2 + i * each, x1: -w / 2 + (i + 1) * each, hinge: i ? 'right' : 'left' }));
  }
  const drawers = (w, d, side = 'front') => ({ kind: 'drawer', side, depth: Math.max(0.2, (d - 0.08) * 0.9), x0: -w / 2, x1: w / 2 });

  function cabinet(el, out) {
    const u = el.unit || {}, kind = u.kind || 'base', w = el.w, d = el.h;
    if (u.front === 'filler') return out;
    const high = kind === 'base' ? (el.tall > 0 ? el.tall : COUNTER) - TOP - TOE : (el.tall > 0 ? el.tall : kind === 'wall' ? 0.76 : 2.13) - (kind === 'tall' ? TOE : 0);
    out.usable = { w: Math.max(0, w - 2 * BOARD), d: Math.max(0, d - BACK - 0.022), h: Math.max(0, high - 2 * BOARD) };
    const front = u.front || (kind === 'base' ? 'drawers' : 'doors');
    if (front === 'open') out.moves = [];
    else if (front === 'drawers') out.moves = [drawers(w, d)];
    else if (front === 'pullout') out.moves = [{ ...drawers(w, d), kind: 'pullout' }];
    else if (front === 'garage') out.moves = []; // the slats run back inside
    else if (front === 'combo') out.moves = [drawers(w, d), ...doors(w)];
    else if (front === 'fridge') out.moves = doors(w);
    else out.moves = doors(w);
    if (kind !== 'wall') out.clear = [use('front', front === 'drawers' || front === 'pullout' ? 1.07 : 0.9)];
    return out;
  }

  function wardrobe(el, out) {
    const w = el.w, d = el.h, sliding = el.style === 'sliding';
    out.usable = { w: Math.max(0, w - 2 * BOARD), d: Math.max(0, d - BACK - (sliding ? 0.09 : 0.022)), h: Math.max(0, (el.tall > 0 ? el.tall : 2.1) - TOE - 2 * BOARD) };
    const n = Math.max(1, Math.round(w / 0.5)), each = w / n;
    out.moves = sliding ? [] : Array.from({ length: n }, (_, i) => ({ kind: 'door', side: 'front', depth: each, x0: -w / 2 + i * each, x1: -w / 2 + (i + 1) * each, hinge: i % 2 ? 'right' : 'left' }));
    out.clear = [use('front', 0.76)];
    return out;
  }

  /* A lit closet unit: a case with what was chosen inside it, and doors only where they were asked for. */
  function closetUnit(el, out) {
    const tall = el.tall > 0 ? el.tall : 2.4384;
    // a corner unit is two arms; its inside depth is the arm's, not the whole square
    const deep = (el.unit || {}).kind === 'corner' ? Math.max(0.3, Math.min(0.6, Math.min(el.w, el.h) - 0.3)) : el.h;
    out.usable = { w: Math.max(0, el.w - 0.04), d: Math.max(0, deep - 0.012), h: Math.max(0, tall - 0.1) };
    if ((el.unit || {}).doors) out.moves = doors(el.w);
    out.clear = [use('front', 0.76)];
    return out;
  }

  /* Beds are drawn at their mattress size. */
  function bed(el, out) {
    out.sleep = { w: el.w, d: el.h };
    out.clear = [use('left', 0.6), use('right', 0.6), use('front', 0.6)];
    if (el.style === 'bedstore') out.moves = [{ kind: 'drawer', side: 'left', depth: 0.45, x0: -el.h / 2, x1: el.h / 2 }, { kind: 'drawer', side: 'right', depth: 0.45, x0: -el.h / 2, x1: el.h / 2 }];
    return out;
  }

  /* A fridge opens by its kind: a pair of doors, one door, or drawers only. */
  function fridge(el, out) {
    const type = el.style === 'frenchfridge' ? 'french' : (el.unit || {}).type || '';
    if (type === 'drawers') out.moves = [drawers(el.w, el.h)];
    else if (['french', 'french4', 'side', 'twin'].includes(type) || (type === 'glass' && el.w > 0.9)) {
      const half = el.w / 2;
      out.moves = [0, 1].map((i) => ({ kind: 'door', side: 'front', depth: half, x0: -half + i * half, x1: i * half, hinge: i ? 'right' : 'left' }));
    } else out.moves = [{ kind: 'door', side: 'front', depth: el.w, x0: -el.w / 2, x1: el.w / 2, hinge: 'left' }];
    out.clear = [use('front', 0.9)];
    return out;
  }

  /* Usual heights of tall and hung pieces that carry none of their own. */
  const USUAL = { frenchfridge: 1.8, freezer: 0.9, bookshelf: 1.9, cabinet: 1.8, wallcab: 0.7, glasscab: 0.76 };
  function heights(el) {
    const kind = el.style === 'kunit' ? (el.unit || {}).kind || 'base' : '';
    const tall = el.tall > 0 ? el.tall : kind ? { base: COUNTER, wall: 0.76, tall: 2.13 }[kind] : USUAL[el.style];
    const from = el.lift > 0 ? el.lift : 0;
    return tall ? { from, to: from + tall } : null;
  }

  function of(el) {
    const out = { footprint: { w: el.w, d: el.h }, usable: null, sleep: null, moves: [], clear: [], height: null };
    if (!(el.w > 0 && el.h > 0)) return out;
    out.height = heights(el);
    if (el.type === 'bed') return bed(el, out);
    if (el.type === 'wardrobe' || el.style === 'wardrobe' || el.style === 'kidwardrobe') return wardrobe(el, out);
    if (el.type === 'sofa') { out.clear = [use('front', 0.46)]; return out; }
    if (el.style === 'closetlit') return closetUnit(el, out);
    if (['kfridge', 'frenchfridge', 'steelfridge'].includes(el.style)) return fridge(el, out);
    if (['bookshelf', 'builtinshelves', 'brassshelves', 'cabinet'].includes(el.style)) { out.clear = [use('front', 0.6)]; return out; }
    if (el.style === 'kunit') return cabinet(el, out);
    if (el.style === 'kisland') { out.clear = ['front', 'back'].map((side) => use(side, 1.07)); return out; }
    return out;
  }

  const AssetInfo = { of };
  if (typeof module !== 'undefined' && module.exports) module.exports = AssetInfo;
  else root.AssetInfo = AssetInfo;
})(typeof self !== 'undefined' ? self : this);
