/* Which look each piece in a plan is drawn with.

   A piece saved with a downloaded model keeps the model's name for good. When we draw our own version of it, or
   redraw that, the new drawing is another look of the same piece: nothing saved is rewritten, and any earlier look
   can be had back. Look 1 is the downloaded model; 2 is our first drawing; each later drawing adds one.
   `el.look` is a look somebody chose, and is always honoured.

   Until the app is launched, a piece with no choice takes the newest look. From launch it keeps the look that was
   newest when it was placed, until its owner asks for the newer one (see ASSETS.md). */
(function (root) {
  'use strict';

  const LAUNCHED = false;
  /* filled in at launch: the newest look of each model on that day, for pieces placed before looks were noted */
  const AT_LAUNCH = {};
  /* Raise this and give the change an entry below whenever a look that people may have placed is replaced, so plans
     holding one are told about it. */
  const REVISION = 1;
  const CHANGES = {
    'furn-rm_chandelier_brass_branch_globes': { rev: 1, what: 'Redrawn with straight brass arms and frosted glass globes. The kind of glass can be changed.' },
    'furn-rm_barrel_chair_cream_dark_wood': { rev: 1, what: 'Redrawn with a softer padded back and turned wood. Colours you chose are carried over.' },
    'furn-kit_islA_stool': { rev: 1, what: 'Redrawn with a padded seat and joined wooden legs.' },
    'furn-rm_clothes_rail_hangers': { rev: 1, what: 'Redrawn with a metal frame, hangers and clothes.' },
  };

  /* Redrawings that change a piece's shape or what is on it. These are only offered: a piece stays as the download
     until its owner takes the new drawing, before launch as after. */
  const OFFERED = ['furn-rm_barrel_chair_cream_dark_wood', 'furn-kit_islA_stool', 'furn-rm_clothes_rail_hangers'];

  /* The look to draw for `el`, of `newest` looks in all. */
  function lookOf(el, newest, launched = LAUNCHED, atLaunch = AT_LAUNCH) {
    if (Number.isInteger(el.look) && el.look >= 1) return Math.min(el.look, newest);
    if (OFFERED.includes(el.model)) return 1;
    return launched ? Math.min(atLaunch[el.model] || newest, newest) : newest;
  }

  /* After launch, each newly placed piece notes the look it was placed with, so later drawings leave it alone. */
  function stamp(el, newest, launched = LAUNCHED) {
    return launched && newest > 1 && !Number.isInteger(el.look) && !OFFERED.includes(el.model) ? { ...el, look: newest } : el;
  }

  /* The pieces among `elements` whose look changed after revision `seen`, by model: [{ model, what, pieces }].
     `drawn(el)` says whether a piece is shown with one of our drawings. */
  function news(elements, seen, drawn) {
    const found = new Map();
    for (const el of elements) {
      const change = el.style === 'model' && CHANGES[el.model];
      if (!change || change.rev <= (seen || 0) || !drawn(el)) continue;
      if (!found.has(el.model)) found.set(el.model, { model: el.model, what: change.what, pieces: [] });
      found.get(el.model).pieces.push(el);
    }
    return [...found.values()];
  }

  const Versions = { LAUNCHED, REVISION, CHANGES, OFFERED, lookOf, stamp, news };
  if (typeof module !== 'undefined' && module.exports) module.exports = Versions;
  else root.Versions = Versions;
})(this);
