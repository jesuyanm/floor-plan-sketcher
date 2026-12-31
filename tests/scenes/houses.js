/* Three made-up houses, drawn whole, for testing and demonstration. None is a real house. */
const { room, thing, door, floor, layer } = require('./build.js');

const window_ = (ax, ay, bx, by) => ({ id: `w${ax}${ay}${bx}${by}`, layer: 't', type: 'window', a: { x: ax, y: ay }, b: { x: bx, y: by } });
const turned = (name, x, y, deg, more) => thing(name, x, y, { angle: (deg * Math.PI) / 180, ...more });

/* A narrow starter home: 5 × 11 m, one storey, one bedroom, open living and kitchen. */
function starter() {
  return [floor([
    room('Living and kitchen', 0, 0, 5, 5.5), room('Hall', 0, 5.5, 1.4, 5.5), room('Bathroom', 1.4, 5.5, 3.6, 2.2), room('Bedroom', 1.4, 7.7, 3.6, 3.3),
    door(0.25, 0, 1.25, 0), door(0.3, 5.5, 1.1, 5.5), door(1.4, 6.0, 1.4, 6.8), door(1.4, 8.2, 1.4, 9.0),
    window_(2.2, 0, 3.8, 0), window_(5, 8.8, 5, 10.2),
    turned('Base cabinet', 4.69, 2.6, 90, { w: 1.2 }), turned('Sink cabinet, single bowl', 4.69, 3.9, 90), turned('Induction range, slide-in', 4.67, 4.9, 90),
    thing('Fridge', 3.6, 5.12, { angle: Math.PI }), thing('Three-seat sofa', 1.6, 2.6), thing('Fluted oak table, four curved chairs', 2.6, 4.2),
    thing('Basin', 2.5, 5.75), thing('Toilet', 3.3, 7.35, { angle: Math.PI }), turned('Bathtub', 4.55, 6.6, 90),
    thing('Queen bed', 3.6, 9.95, { angle: Math.PI }),
  ])];
}

/* A family home of two storeys, 9 × 8 m: kitchen, dining and living below; three bedrooms above. */
function family() {
  const down = [
    room('Kitchen', 0, 0, 4, 3.6), room('Dining room', 4, 0, 5, 3.6), room('Living room', 4, 3.6, 5, 4.4), room('Hall', 2.2, 3.6, 1.8, 4.4), room('Laundry', 0, 3.6, 2.2, 2.2), room('Powder room', 0, 5.8, 2.2, 2.2),
    door(2.6, 8, 3.6, 8), door(2.6, 3.6, 3.5, 3.6), door(4, 1.2, 4, 2.4, { style: 'sliding' }), door(5, 3.6, 6.4, 3.6), door(4, 4.4, 4, 5.4), door(2.2, 4.1, 2.2, 4.9), door(2.2, 6.3, 2.2, 7.1),
    window_(1, 0, 2.6, 0), window_(5.5, 0, 7.5, 0), window_(9, 5, 9, 7),
    thing('Base cabinet', 0.55, 0.31, { w: 1 }), thing('Sink cabinet, single bowl', 1.8, 0.31), thing('Induction range, slide-in', 3.2, 0.33), thing('Fridge', 0.4, 2.4, { angle: -Math.PI / 2 }), thing('Island', 2.1, 2.1),
    thing('Fluted oak table, four curved chairs', 6.4, 1.8), thing('Three-seat sofa', 6.4, 6.9, { angle: Math.PI }), thing('Wall-mounted TV', 6.4, 3.95),
    turned('Basin', 0.3, 6.6, -90), thing('Toilet', 0.5, 7.5, { angle: Math.PI }),
    turned('Washing machine', 0.4, 4.2, -90), turned('Dryer', 0.4, 5.0, -90),
  ];
  const up = [
    room('Primary bedroom', 0, 0, 4.4, 3.8), room('Ensuite', 4.4, 0, 2.2, 3.0), room('Bedroom 2', 6.6, 0, 2.4, 3.8), room('Hall', 0, 3.8, 9, 1.4), room('Bedroom 3', 0, 5.2, 4, 2.8), room('Bathroom', 4, 5.2, 2.6, 2.8), room('Office', 6.6, 5.2, 2.4, 2.8),
    door(3.0, 3.8, 3.9, 3.8), door(4.4, 1.6, 4.4, 2.4), door(7.0, 3.8, 7.9, 3.8), door(2.6, 5.2, 3.5, 5.2), door(4.4, 5.2, 5.2, 5.2), door(7.0, 5.2, 7.8, 5.2),
    window_(1.2, 0, 3, 0), window_(7, 0, 8.4, 0), window_(1, 8, 3, 8), window_(7, 8, 8.4, 8),
    thing('King bed', 1.6, 1.15), thing('Queen bed', 7.8, 1.2), thing('Single bed', 0.65, 6.9, { angle: Math.PI }),
    turned('Basin', 6.3, 0.8, 90), turned('Shower', 5.0, 0.55, 0), thing('Toilet', 6.0, 2.6, { angle: Math.PI }),
    thing('Basin', 4.5, 7.7, { angle: Math.PI }), turned('Bathtub', 6.2, 6.5, 0), thing('Toilet', 5.4, 7.6, { angle: Math.PI }),
    thing('Kids study desk with chair', 8.6, 6.6, { angle: Math.PI / 2 }),
  ];
  return [floor(down, { name: 'Ground floor' }), floor(up, { id: 'u', name: 'First floor' })];
}

/* A larger home, 14 × 11 m on two storeys: great room, chef's kitchen, four bedrooms, garage. */
function luxury() {
  const down = [
    room('Great room', 0, 0, 7.5, 6), room('Kitchen', 7.5, 0, 6.5, 4.4), room('Dining room', 7.5, 4.4, 3.5, 3.6), room('Office', 11, 4.4, 3, 3.6), room('Hall', 4.5, 6, 3, 5), room('Garage', 7.5, 8, 6.5, 5.6), room('Mudroom', 0, 6, 4.5, 2.4), room('Powder room', 0, 8.4, 2, 2.6), room('Walk-in pantry', 2, 8.4, 2.5, 2.6),
    door(5.4, 11, 6.6, 11), door(5, 6, 6.6, 6), door(7.5, 1.4, 7.5, 3.0, { type: 'opening' }), door(8.4, 4.4, 9.8, 4.4), door(11, 5.4, 11, 6.3), door(7.5, 9.0, 7.5, 9.9), door(4.5, 6.8, 4.5, 7.6), door(1.0, 8.4, 1.8, 8.4), door(2.6, 8.4, 3.4, 8.4), door(8, 13.6, 13, 13.6, { style: 'garage' }),
    window_(1.5, 0, 5.5, 0), window_(9, 0, 12, 0), window_(0, 2, 0, 4.5),
    thing('Three-seat sofa', 3.4, 3.8, { angle: Math.PI }), thing('Wall-mounted TV', 3.4, 0.45), thing('Base cabinet', 8.3, 0.31, { w: 1.4 }), thing('Sink cabinet, single bowl', 9.6, 0.31), thing('Induction range, slide-in', 11.6, 0.33), thing('Fridge', 13.55, 1.2, { angle: Math.PI / 2 }), thing('Island', 10.4, 2.3, { w: 2.4 }),
    thing('Fluted oak table, four curved chairs', 9.2, 6.2), thing('Kids study desk with chair', 13.5, 6.2, { angle: Math.PI / 2 }), turned('Basin', 0.3, 9.2, -90), thing('Toilet', 0.6, 10.5, { angle: Math.PI }), thing('Car', 10.0, 10.8), thing('Car', 12.6, 10.8),
    thing('Electrical panel', 7.7, 13.0, { angle: -Math.PI / 2 }),
  ];
  const up = [
    room('Primary bedroom', 0, 0, 5.5, 5), room('Primary ensuite', 5.5, 0, 3, 3.6), room('Walk-in closet', 8.5, 0, 2.5, 3.6), room('Bedroom 2', 11, 0, 3, 3.6), room('Hall', 5.5, 3.6, 8.5, 1.6), room('Bedroom 3', 0, 5.2, 4.6, 4), room('Bedroom 4', 4.6, 5.2, 4.2, 4), room('Bathroom', 8.8, 5.2, 2.8, 3), room('Laundry', 11.6, 5.2, 2.4, 3),
    door(5.5, 3.9, 5.5, 4.8), door(5.5, 1.6, 5.5, 2.6), door(8.5, 1.4, 8.5, 2.2), door(12, 3.6, 12.9, 3.6), door(3.4, 5.2, 4.3, 5.2), door(7.6, 5.2, 8.5, 5.2), door(9.4, 5.2, 10.2, 5.2), door(12.2, 5.2, 13.1, 5.2),
    window_(1.5, 0, 4, 0), window_(11.6, 0, 13.4, 0), window_(1, 9.2, 3.4, 9.2), window_(5.6, 9.2, 8, 9.2),
    thing('King bed', 1.1, 2.4, { angle: -Math.PI / 2 }), thing('Queen bed', 12.5, 1.15), thing('Queen bed', 1.6, 8.0, { angle: Math.PI }), thing('Single bed', 6.2, 8.1, { angle: Math.PI }),
    thing('Basin', 6.2, 0.3), thing('Basin', 7.4, 0.3), turned('Bathtub', 6.6, 3.0, 0), thing('Toilet', 8.0, 2.4, { angle: -Math.PI / 2 }),
    thing('Basin', 9.3, 7.9, { angle: Math.PI }), turned('Bathtub', 11.2, 6.7, 90), thing('Toilet', 10.2, 7.8, { angle: Math.PI }), thing('Washing machine', 12.1, 7.8, { angle: Math.PI }), thing('Dryer', 13.0, 7.8, { angle: Math.PI }),
  ];
  return [floor(down, { name: 'Ground floor' }), floor(up, { id: 'u', name: 'First floor' })];
}

/* The same house as a saved plan the app can open. */
function plan(floors, more = {}) {
  const [first, ...rest] = [floors.find((f) => f.id === 'g'), ...floors.filter((f) => f.id !== 'g')];
  return { elements: first.elements, layers: [layer], active: 't', units: 'ft', precision: 16, grid: 0.3048, snap: 0.0762, wallThickness: 0.1397, wallHeight: 2.7, floor: 'g',
    floors: floors.length > 1 ? floors.map((f) => (f.id === 'g' ? { id: 'g', name: first.name, height: first.height } : f)) : [], ...(rest.length ? {} : { floors: [] }), ...more };
}

module.exports = { starter, family, luxury, plan, HOUSES: { starter: ['Narrow starter home', starter], family: ['Family home', family], luxury: ['Larger home', luxury] } };
