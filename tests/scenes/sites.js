/* Made-up houses on made-up properties, shared by the site tests and the visual report. No real design is used.
   Lot coordinates: the rear boundary is at y = 0 and the street at y = depth. */
'use strict';

const room = (id, label, x0, y0, x1, y1, more = {}) => ({ id, type: 'room', layer: 'l1', label, pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], ...more });
const shell = (p, w, d) => [[0, 0, w, 0], [w, 0, w, d], [w, d, 0, d], [0, d, 0, 0]].map(([ax, ay, bx, by], i) => ({ id: `${p}w${i}`, type: 'wall', layer: 'l1', a: { x: ax, y: ay }, b: { x: bx, y: by }, thick: 0.15 }));
const opening = (id, type, ax, ay, bx, by, more = {}) => ({ id, type, layer: 'l1', a: { x: ax, y: ay }, b: { x: bx, y: by }, ...more });
const piece = (id, style, x, y, w, h, more = {}) => ({ id, type: 'furniture', style, layer: 'l1', c: { x, y }, w, h, angle: 0, ...more });
const layers = () => [{ id: 'l1', name: 'Plan', visible: true, locked: false }];

/* A house w by d on two levels: front door at the bottom of the plan, back door at the top, basement windows
   along both sides. `back` is the basement's back opening, if any. */
function house(w, d, { elev, back = [], extra = [] }) {
  const main = [room('r1', 'Living room', 0, d / 2, w, d), room('r2', 'Kitchen', 0, 0, w, d / 2), ...shell('g', w, d),
    opening('fd', 'door', w / 2 - 0.5, d, w / 2 + 0.5, d), opening('bd', 'door', w - 1.6, 0, w - 0.7, 0),
    opening('n1', 'window', 0, d - 3, 0, d - 1.4, { lift: 0.9, tall: 1.2 }), opening('n2', 'window', w, 2, w, 3.6, { lift: 0.9, tall: 1.2 }), ...extra];
  const below = [room('br', 'Suite', 0, 0, w, d), ...shell('b', w, d),
    opening('b1', 'window', 0, d - 3, 0, d - 2, { lift: 1.5, tall: 0.6, well: { shape: 'rect' } }),
    opening('b2', 'window', w, 2.2, w, 3.4, { lift: 1.5, tall: 0.6 }), ...back];
  return {
    elements: main, layers: layers(), active: 'l1', floor: 'g', wallHeight: 2.7, units: 'ft',
    floors: [{ id: 'b', name: 'Basement', height: 2.4, elements: below, layers: layers(), active: 'l1' }, { id: 'g', name: 'Ground floor', elev }],
  };
}

const lot = (width, depth, houseAt, grades, items = []) => ({ v: 1, pts: [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: depth }, { x: 0, y: depth }],
  sides: ['rear', 'side', 'front', 'side'], north: 0, house: { x: houseAt[0], y: houseAt[1], turn: 0 }, rules: {},
  grades: grades.map(([x, y, was, to = null], i) => ({ id: `s${i}`, x, y, was, to })), items });
const corners = (width, depth, rear, front) => [[0, 0, rear], [width, 0, rear], [0, depth, front], [width, depth, front]];
const garage = (x, y) => ({ id: 'gar', kind: 'garage', x, y, w: 6, d: 6, height: 3.5 });

const SITES = {
  infill: { title: 'Narrow infill lot, walkout at the back', about: 'A 25 ft lot falling 6 ft to the lane, an 18 ft house, a basement door at the rear.',
    data: () => ({ ...house(5.5, 13, { elev: 0.9, back: [opening('bk', 'door', 1, 0, 1.95, 0)] }),
      lot: lot(7.62, 33.5, [1.06, 14], corners(7.62, 33.5, -1.8, 0), [garage(3.8, 3.6)]) }) },
  raised: { title: 'Raised foundation, exposed basement windows', about: 'A 30 ft lot falling gently, the main floor 4 ft up, a window well on the side.',
    data: () => ({ ...house(7.3, 11, { elev: 1.2 }), lot: lot(9.14, 36.6, [0.92, 18], corners(9.14, 36.6, -0.5, 0)) }) },
  driveway: { title: 'Wider lot, drive falling to the street, detached garage', about: 'A 50 ft lot whose house sits above the street, with a drive and a garage behind.',
    data: () => ({ ...house(9, 10, { elev: 0.6, extra: [piece('dr', 'driveway', 11, 12, 3, 16)] }),
      lot: lot(15.24, 36.6, [1.2, 16], [[0, 36.6, -1.2], [15.24, 36.6, -1.2], [0, 22, 0], [15.24, 22, 0], [0, 0, 0.2], [15.24, 0, 0.2]], [garage(11.5, 4)]) }) },
  terraces: { title: 'Hillside with stepped retaining walls', about: 'A yard climbing behind the house, held in two level terraces.',
    data: () => ({ ...house(6, 10, { elev: 0.9, extra: [piece('t1', 'terrace', 3, -3, 7, 3, { level: 0.6 }), piece('w1', 'retainwall', 3, -4.9, 8, 0.3, { tall: 1 }),
      piece('t2', 'terrace', 3, -7, 7, 3.4, { level: 1.5 }), piece('w2', 'retainwall', 3, -1.1, 8, 0.3, { tall: 0.6 })] }),
      lot: lot(9.14, 33.5, [1.57, 15], corners(9.14, 33.5, 2.4, 0), [garage(4.5, 30)]) }) },
};

module.exports = { SITES };
