/* Made-up rooms that are awkward to switch: used by the tests and the visual report. */
'use strict';
const room = (id, label, x0, y0, x1, y1) => ({ id, type: 'room', layer: 'l1', label, pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });
const opening = (id, type, ax, ay, bx, by, more = {}) => ({ id, type, layer: 'l1', a: { x: ax, y: ay }, b: { x: bx, y: by }, ...more });
const piece = (id, style, x, y, w, h, more = {}) => ({ id, type: 'furniture', style, layer: 'l1', c: { x, y }, w, h, angle: 0, ...more });
const plan = (elements) => ({ elements, layers: [{ id: 'l1', name: 'Plan', visible: true, locked: false }], active: 'l1', wallHeight: 2.7, units: 'ft' });

/* A small bedroom whose wardrobe stands just where a switch usually goes, beside the handle of the door, and a
   narrow living room whose window starts right beside its front door. */
const tight = (extra = []) => plan([
  room('bed', 'Bedroom', 0, 0, 3.4, 3.2), room('liv', 'Living room', 0, 3.2, 3.4, 7.4),
  opening('d1', 'door', 0.5, 3.2, 1.4, 3.2, { side: -1 }), opening('d2', 'door', 0.5, 7.4, 1.4, 7.4, { side: -1 }),
  opening('w1', 'window', 1.55, 7.4, 3.1, 7.4, { lift: 0.6, tall: 1.5 }),
  piece('wr', 'wardrobe', 2.2, 2.82, 1.4, 0.6, { tall: 2.1 }), piece('bd', 'bed', 2.4, 1.05, 1.4, 1.9),
  ...extra,
]);
/* The same rooms with fittings drawn where they cause trouble. */
const wrong = () => tight([
  piece('s1', 'switch', 2.1, 3.11, 0.08, 0.04, { angle: Math.PI, lift: 1.2 }),
  piece('s2', 'switch', 1.9, 7.31, 0.08, 0.04, { angle: Math.PI, lift: 1.2 }),
  piece('l1', 'flush', 1.7, 1.6, 0.35, 0.35, { item: 'Flush mount ceiling light' }), piece('l2', 'recessed', 1.1, 5.3, 0.15, 0.15, { item: 'Recessed light' }), piece('l3', 'recessed', 2.3, 5.3, 0.15, 0.15, { item: 'Recessed light' }),
]);

/* A switch where it can be worked, with its rooms' lights drawn. */
const fine = () => tight([
  piece('s3', 'switch', 0.09, 2.4, 0.08, 0.04, { angle: -Math.PI / 2, lift: 1.2, lights: ['l1'] }),
  piece('l1', 'flush', 1.7, 1.6, 0.35, 0.35, { item: 'Flush mount ceiling light' }), piece('l2', 'recessed', 1.1, 2.2, 0.15, 0.15, { item: 'Recessed light' }),
]);

module.exports = { tight, wrong, fine };
