/* Made-up plans that are hard to wire and light: used by the tests. None is a real house. */
'use strict';
const { room, poly, thing, door, floor } = require('./build.js');

const pane = (ax, ay, bx, by) => ({ id: `w${ax},${ay},${bx},${by}`, layer: 't', type: 'window', a: { x: ax, y: ay }, b: { x: bx, y: by }, lift: 0.6, tall: 1.5 });
const turned = (name, x, y, deg, more) => thing(name, x, y, { angle: (deg * Math.PI) / 180, ...more });

const SCENES = {
  'open-plan kitchen': () => [floor([
    room('Kitchen, dining and living', 0, 0, 5.4, 8), door(0.3, 8, 1.25, 8), pane(1.6, 8, 4.8, 8), pane(0.4, 0, 2.6, 0), door(5.4, 5.2, 5.4, 6.1),
    thing('Base cabinet', 0.31, 2.4, { w: 2, angle: -Math.PI / 2 }), turned('Sink cabinet, single bowl', 0.31, 1.0, -90), turned('Induction range, slide-in', 0.33, 3.8, -90),
    thing('Fridge', 4.9, 0.4), thing('Island', 2.2, 2.4), thing('Fluted oak table, four curved chairs', 3, 4.9), thing('Three-seat sofa', 2.8, 7.2, { angle: Math.PI }),
  ])],
  'bedroom, closet and ensuite': () => [floor([
    room('Bedroom', 0, 0, 3.6, 3.8), room('Walk-in closet', 3.6, 0, 1.6, 1.9), room('Ensuite bathroom', 3.6, 1.9, 2.4, 1.9), room('Hall', 0, 3.8, 6, 1.1),
    door(0.4, 3.8, 1.3, 3.8), door(3.6, 0.5, 3.6, 1.3), door(3.6, 2.4, 3.6, 3.2), door(6, 3.9, 6, 4.8), pane(0.6, 0, 2.8, 0),
    thing('Queen bed', 1.7, 1.15), thing('Basin', 4.4, 3.55, { angle: Math.PI }), thing('Toilet', 5.6, 2.35, { angle: Math.PI / 2 }),
  ])],
  'secondary suite': () => [floor([
    room('Suite living and kitchen', 0, 0, 4.2, 4), room('Suite bedroom', 4.2, 0, 3, 3), room('Suite bathroom', 4.2, 3, 3, 1.8), room('Furnace room', 0, 4, 2, 1.8), room('Suite entry', 2, 4, 2.2, 1.8),
    door(2.6, 5.8, 3.5, 5.8), door(2.6, 4, 3.5, 4), door(4.2, 1, 4.2, 1.9), door(4.2, 3.4, 4.2, 4.2), door(2, 4.6, 2, 5.4), pane(0.8, 0, 2.4, 0), pane(5, 0, 6.4, 0),
    thing('Base cabinet', 0.31, 1.2, { w: 1.2, angle: -Math.PI / 2 }), turned('Induction range, slide-in', 0.33, 2.6, -90), thing('Queen bed', 5.7, 1.1), thing('Toilet', 6.9, 4.4, { angle: Math.PI / 2 }), thing('Basin', 5.4, 4.55, { angle: Math.PI }),
  ], { id: 'b', name: 'Basement' })],
  'attached garage': () => [floor([
    room('Garage', 0, 0, 6, 6.2), room('Mudroom', 6, 3.6, 2.2, 2.6), room('Living room', 6, 0, 4, 3.6),
    door(0.7, 6.2, 5.3, 6.2, { style: 'garage' }), door(6, 4.2, 6, 5.1), door(8.2, 4.4, 8.2, 5.3), door(6.4, 3.6, 7.3, 3.6), pane(10, 0.6, 10, 2.8),
  ])],
  'angled walls': () => [floor([
    poly('Bedroom', [[0, 0], [4, 0], [5, 2.4], [2.6, 4.2], [0, 3.4]]), door(0, 1.2, 0, 2.1), pane(1, 0, 3, 0),
    thing('Queen bed', 2.4, 1.3),
  ])],
  'room of windows': () => [floor([
    room('Living room', 0, 0, 4.4, 4), door(0.15, 4, 1.05, 4), pane(1.15, 4, 4.3, 4), pane(0, 0.15, 0, 3.85), pane(0.15, 0, 4.25, 0), pane(4.4, 0.15, 4.4, 3.85),
  ])],
};
module.exports = SCENES;
