/* The separate pieces that some items are made of, so each can be taken away, recoloured or given another material.
   A piece is named here and drawn by the item's own 2D and 3D drawing, which asks "is this piece on?" before it draws it.
   An item keeps its changes in `parts`: { pieceId: { off: true, fill: '#rrggbb', mat: 'stone' } }. */
(function (root) {
  'use strict';

  const CATALOG = {
    execdesk: [
      ['top', 'Counter'], ['left', 'Left cabinet'], ['right', 'Right cabinet'], ['screen', 'Monitor and keyboard'], ['chairs', 'Chairs'],
    ],
    builtindesk: [
      ['top', 'Counter'], ['left', 'Left cabinet'], ['right', 'Right cabinet'], ['chair', 'Chair'],
    ],
    builtinvanity: [
      ['top', 'Counter'], ['left', 'Left drawers'], ['right', 'Right drawers'], ['knee', 'Knee space drawer'], ['mirror', 'Mirror'], ['lights', 'Wall lights'],
    ],
    builtinvanityl: [
      ['top', 'Counter'], ['left', 'Drawers'], ['end', 'End panel'], ['knee', 'Knee space drawer'], ['mirror', 'Mirror'], ['lights', 'Wall lights'],
    ],
  };

  /* a run of cabinets is one unit for about every 60 cm of its length; a wardrobe has a door for about every 50 cm */
  const runUnits = (el) => Math.max(1, Math.min(8, Math.round(Math.max(el.w, el.h) / 0.6)));
  const doorCount = (el) => (el.style === 'sliding' ? 2 : Math.max(2, Math.min(5, Math.round(el.w / 0.5))));
  const numbered = (n, id, name) => Array.from({ length: n }, (_, i) => [`${id}${i + 1}`, n > 1 ? `${name} ${i + 1}` : name]);
  const straight = (el) => [['top', 'Worktop'], ['toe', 'Toe kick'], ...numbered(runUnits(el), 'u', 'Cabinet')];
  const wardrobe = (el) => [['carcass', 'Sides, top and back'], ['plinth', 'Plinth'], ['shelf', 'Shelf'], ['rail', 'Hanging rail'],
    ...numbered(doorCount(el), 'd', 'Door'), ['handles', 'Handles']];
  CATALOG['counter:'] = straight;
  CATALOG['counter:island'] = straight;
  CATALOG['counter:l'] = [['top', 'Worktop'], ['run', 'Long run'], ['return', 'Short return']];
  CATALOG.ucounter = [['top', 'Worktop'], ['left', 'Left run'], ['back', 'Back run'], ['right', 'Right run']];
  CATALOG['wardrobe:'] = wardrobe;
  CATALOG['wardrobe:sliding'] = wardrobe;

  const keyOf = (el) => (typeof el === 'string' ? el : el.type === 'furniture' ? el.style || '' : `${el.type}:${el.style || ''}`);
  const Stairs = () => root.Stairs || (typeof require === 'function' ? require('./stairs.js') : null);
  const isStair = (el) => typeof el !== 'string' && !!Stairs() && Stairs().is(el);
  const entry = (el) => (isStair(el) ? Stairs().PIECES : CATALOG[keyOf(el)]);

  const MATERIALS = [['', 'As drawn'], ['plain', 'Painted'], ['grain', 'Wood grain'], ['stone', 'Stone'], ['metal', 'Metal'], ['gloss', 'Glass or gloss'], ['weave', 'Fabric'], ['plaster', 'Plaster']];

  /* a real model's pieces are its colour groups, once the model has arrived */
  const modelOf = (el) => (el && el.style === 'model' && !(root.Redrawn && root.Redrawn.own(el)) && root.Models && root.Models.get ? root.Models.get(el.model) : null);
  const list = (el) => {
    const model = modelOf(el);
    if (model) return root.Models.groups(model).list.map((g) => ({ id: g.id, name: g.name, rgb: g.hex }));
    const found = entry(el); return (typeof found === 'function' ? found(el) : found || []).map(([id, name, rgb]) => (rgb ? { id, name, rgb } : { id, name }));
  };
  const has = (el) => !!entry(el) || !!modelOf(el);
  const get = (el, id) => (el && el.parts && el.parts[id]) || {};
  const on = (el, id) => !get(el, id).off;
  const colour = (el, id) => (/^#[0-9a-f]{6}$/i.test(get(el, id).fill) ? get(el, id).fill : null);

  /* the item with one piece changed; a piece back to normal leaves no trace */
  function patch(el, id, change) {
    const now = { ...get(el, id), ...change };
    for (const key of Object.keys(now)) if (now[key] === undefined || now[key] === false || now[key] === '') delete now[key];
    const parts = { ...(el.parts || {}) };
    if (Object.keys(now).length) parts[id] = now; else delete parts[id];
    const next = { ...el, parts };
    if (!Object.keys(parts).length) delete next.parts;
    return next;
  }

  const reset = (el) => { const next = { ...el }; delete next.parts; return next; };
  const changed = (el) => !!(el && el.parts && Object.keys(el.parts).length);

  const Parts = { runUnits, doorCount, list, has, get, on, colour, patch, reset, changed, MATERIALS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Parts;
  else root.Parts = Parts;
})(this);
