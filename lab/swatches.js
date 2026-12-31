/* Does a chosen colour come out as that colour? Flat swatches of the materials the app uses, each given a colour,
   are rendered by Cycles under plain white light from all round, with no exposure or white balance, and the middle of
   each is read back.   Run:  node lab/swatches.js [blender.exe]     Writes lab/out/swatches.png and prints a table. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const Materials = require('../js/materials.js'), RenderScene = require('../js/renderscene.js');
const OUT = path.join(__dirname, 'out');
const blender = process.argv[2] || path.join(__dirname, 'blender', 'blender-4.5.18-windows-x64', 'blender.exe');
/* [what, the view's material number, chosen colour] */
const SWATCHES = [
  ['cream cloth', 23, '#e6ded0'], ['sage curtain', 5, '#9aa58c'], ['navy cloth', 5, '#3f5c7a'], ['charcoal cloth', 5, '#474644'],
  ['oak', 4, '#c6a57c'], ['walnut', 4, '#85593c'], ['dark wood', 4, '#4d3a2e'], ['oak floor', 1, '#c9ab84'],
  ['wall paint', 0, '#efe9df'], ['terracotta paint', 0, '#b0603f'], ['white stone', 19, '#ebe7df'], ['rug', 12, '#cdbfa8'],
];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/* just enough of a PNG reader for Blender's 8-bit pictures */
function readPng(file) {
  const b = fs.readFileSync(file), width = b.readUInt32BE(16), height = b.readUInt32BE(20), channels = b[25] === 6 ? 4 : 3, idat = [];
  for (let at = 8; at < b.length; at += b.readUInt32BE(at) + 12) if (b.toString('ascii', at + 4, at + 8) === 'IDAT') idat.push(b.subarray(at + 8, at + 8 + b.readUInt32BE(at)));
  const raw = zlib.inflateSync(Buffer.concat(idat)), line = width * channels, out = Buffer.alloc(line * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)];
    for (let x = 0; x < line; x++) {
      const i = y * line + x, a = x >= channels ? out[i - channels] : 0, up = y ? out[i - line] : 0, corner = y && x >= channels ? out[i - line - channels] : 0;
      const p = a + up - corner, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - corner);
      out[i] = raw[y * (line + 1) + 1 + x] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : corner][filter];
    }
  }
  return { width, height, at: (x, y) => [0, 1, 2].map((c) => out[y * line + x * channels + c]) };
}

const across = 4, down = Math.ceil(SWATCHES.length / across), size = 0.5, gap = 0.56;
const materials = [], meshes = [];
SWATCHES.forEach(([, stuff, hex], n) => {
  const d = Materials.describe(stuff, 0, rgb(hex)), { colour, factor, ...material } = d;
  materials.push({ ...material, name: `${material.name}.${n}`, bevel: 0 });
  const x = ((n % across) - across / 2) * gap, y = (down / 2 - 1 - Math.floor(n / across)) * gap;
  const corners = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  meshes.push({ material: n, positions: new Float32Array(corners.flatMap(([u, v]) => [x + u * size, y + v * size, 0])), normals: new Float32Array(corners.flatMap(() => [0, 0, 1])),
    uvs: new Float32Array(corners.flatMap(([u, v]) => [(u * size) / material.tile, (v * size) / material.tile])), colours: new Float32Array(corners.flatMap(() => factor)) });
});
const high = down * gap, fovY = 2 * Math.atan(high / 2 / 4), width = 1280, height = Math.round((width * down) / across);
const camera = { position: [-gap / 2 + size / 2 - gap / 2, -gap / 2 + size / 2, 4], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fovY, width, height };
camera.position = [(-across / 2) * gap + (across * gap) / 2 - (gap - size) / 2, (-down / 2) * gap + (down * gap) / 2 - (gap - size) / 2, 4];
const scene = { materials, meshes, lights: [], camera, environment: {}, bounds: {} };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'swatches.glb'), RenderScene.glb(scene, (set, map) => `../../assets/pbr/${set}/${map}.jpg`));
fs.writeFileSync(path.join(OUT, 'swatches.json'), JSON.stringify(RenderScene.sidecar(scene)));
const picture = path.join(OUT, 'swatches.png');
execFileSync(blender, ['-b', '--factory-startup', '-P', path.join(__dirname, '..', 'tools', 'cycles_render.py'), '--', 'swatches', '--calibrate', '1', '--width', String(width), '--samples', '64', '--out', picture], { stdio: 'pipe' });

const png = readPng(picture);
console.log('swatch              chosen    rendered  difference (of 255)');
SWATCHES.forEach(([what, stuff, hex], n) => {
  const cx = Math.round(((n % across) * gap + size / 2 + (gap - size) / 2) / (across * gap) * png.width), cy = Math.round((Math.floor(n / across) * gap + size / 2 + (gap - size) / 2) / (down * gap) * png.height);
  const sum = [0, 0, 0], reach = 40;
  for (let y = cy - reach; y < cy + reach; y++) for (let x = cx - reach; x < cx + reach; x++) png.at(x, y).forEach((v, c) => { sum[c] += v; });
  const got = sum.map((v) => Math.round(v / (4 * reach * reach))), want = rgb(hex).map((v) => Math.round(v * 255));
  console.log(what.padEnd(20), hex, ' ', `#${got.map((v) => v.toString(16).padStart(2, '0')).join('')}`, ' ', got.map((v, c) => v - want[c]).join(' '));
});
