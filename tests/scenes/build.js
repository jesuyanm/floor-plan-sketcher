/* Made-up buildings for the Design Assistant's tests. None is a real house. */
const L = require('../../js/library.js');

let n = 0;
const layer = { id: 't', name: 'Plan', visible: true, locked: false, opacity: 1 };
const poly = (label, pts, more) => ({ id: `r${n += 1}`, layer: 't', type: 'room', label, pts: pts.map(([x, y]) => ({ x, y })), ...more });
const room = (label, x, y, w, h, more) => poly(label, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], more);
const thing = (name, x, y, more) => ({ id: `e${n += 1}`, layer: 't', ...L.make(L.ITEMS.find((i) => i.name === name), { x, y }), c: { x, y }, ...more });
const door = (ax, ay, bx, by, more) => ({ id: `d${n += 1}`, layer: 't', type: 'door', a: { x: ax, y: ay }, b: { x: bx, y: by }, side: 1, ...more });
const floor = (elements, more) => ({ id: 'g', name: 'Ground floor', height: 2.7, elements, layers: [layer], active: 't', ...more });

module.exports = { layer, poly, room, thing, door, floor };
