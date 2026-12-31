/* The benchmark buildings. All are made up, and furnished to the sizes named in PERFORMANCE.md. */
const path = require('path');
const root = process.env.PERF_ROOT || path.join(__dirname, '..', '..'); // another checkout can be measured
const { HOUSES } = require(path.join(__dirname, '..', '..', 'tests', 'scenes', 'houses.js'));
const { thing } = require(path.join(__dirname, '..', '..', 'tests', 'scenes', 'build.js'));

const LOOSE = ['Three-seat sofa', 'Queen bed', 'Wardrobe', 'Base cabinet', 'Fluted oak table, four curved chairs', 'Washing machine', 'Basin', 'Toilet'];
const copy = (x) => JSON.parse(JSON.stringify(x));
/* A floor again, with its own ids, `extra` more pieces scattered over its rooms in a fixed pattern. */
function again(floor, id, name, extra) {
  const out = copy(floor);
  out.id = id;
  out.name = name;
  out.elements = out.elements.map((e) => ({ ...e, id: `${id}-${e.id}` }));
  const rooms = out.elements.filter((e) => e.type === 'room');
  for (let i = 0; i < extra; i++) {
    const pts = rooms[i % rooms.length].pts, xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const at = (lo, hi, k) => lo + (hi - lo) * (((k * 0.618) % 0.8) + 0.1);
    out.elements.push({ ...thing(LOOSE[i % LOOSE.length], at(Math.min(...xs), Math.max(...xs), i + 1), at(Math.min(...ys), Math.max(...ys), i + 3)), id: `${id}-x${i}`, layer: out.elements[0].layer });
  }
  return out;
}

const SCENES = {
  apartment: () => HOUSES.starter[1](),
  starter: () => { const [main] = HOUSES.starter[1](); return [again(main, 'b', 'Basement', 20), again(main, 'g', 'Ground floor', 30)]; },
  luxury: () => { const [down, up] = HOUSES.luxury[1](); return [again(down, 'b', 'Basement', 60), again(down, 'g', 'Ground floor', 90), again(up, 'f1', 'First floor', 90)]; },
};
module.exports = { SCENES, root };
