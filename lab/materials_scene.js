/* Three beds with library materials on their parts, under plain white light in the browser renderer, to see that
   each surface looks as its name says.   Run:  node lab/materials_scene.js      writes lab/out/materials-webgpu-nvidia-clean64.png */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const Lib = require('../js/matlib.js'), Mesh = require('../js/mesh3d.js'), Library = require('../js/library.js');
const out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const item = Library.ITEMS.find((i) => i.name === 'Queen bed, walnut and cane headboard');
/* [part of the bed by its name, material] for each of the three */
const SETS = [
  [['Duvet', 'cloth.linen.natural'], ['Throw', 'cloth.wool.checked'], ['Pillows', 'cloth.linen.white'], ['Rich walnut', 'veneer.american-walnut.oiled.satin']],
  [['Duvet', 'cloth.velvet.emerald'], ['Throw', 'hide.saddle'], ['Pillows', 'cloth.linen.white'], ['Rich walnut', 'veneer.teak.satin']],
  [['Duvet', 'cloth.denim.indigo'], ['Throw', 'cloth.wool.herringbone.camel'], ['Pillows', 'cloth.linen.stone'], ['Rich walnut', 'veneer.white-maple.matte']],
];
const elements = SETS.map((set, n) => {
  const el = { id: `b${n}`, layer: 'l', ...Library.make(item, { x: (n - 1) * 1.9, y: 0 }) };
  const areas = Mesh.colourAreas(el);
  el.parts = Object.fromEntries(set.map(([name, id]) => {
    const area = areas.find((a) => a.name === name), e = Lib.get(id);
    if (!area || !e) throw new Error(`no part ${name} (${areas.map((a) => a.name).join(', ')}) or material ${id}`);
    return [area.key, { lib: id, fill: e.colour, mat: e.kind }];
  }));
  return el;
});
fs.writeFileSync(path.join(out, 'materials.plan.json'), JSON.stringify({ floor: 'g', floors: [{ id: 'g', name: 'Ground floor', height: 2.7, elements: [] }], elements }));
fs.writeFileSync(path.join(out, 'materials.camera.json'), JSON.stringify([{ name: 'materials', x: 0, z: 4.4, height: 3.1, toward: [0, 0], pitch: -0.5, fovY: 46, site: 'none' }]));
const node = (...a) => execFileSync(process.execPath, a, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();
node(path.join(__dirname, 'export.js'), path.join(out, 'materials.plan.json'), '0', path.join(out, 'materials.camera.json'));
node(path.join(__dirname, 'bench.js'), '--engines', 'webgpu', '--views', 'materials', '--samples', '64', '--seconds', '200', '--weights', 'rt_hdr_calb_cnrm_large', '--neutral', '1');
