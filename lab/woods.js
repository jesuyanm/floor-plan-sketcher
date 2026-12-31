/* Seven wood finishes side by side under plain white light, in the live 3D view, the browser renderer and
   Cycles, with the colour each one comes out.   Run:  node lab/woods.js      writes lab/out/woods-*.png */
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const FINISHES = [['light oak', '#d9bd93'], ['natural oak', '#c6a57c'], ['medium oak', '#b8894f'], ['walnut', '#98775a'], ['dark walnut', '#5e4431'], ['espresso', '#3a2a20'], ['painted black', '#2b2a29']];
const out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const elements = FINISHES.map(([, fill], i) => ({ id: `w${i}`, type: 'furniture', style: 'latticescreen', c: { x: (i - 3) * 0.8, y: 0 }, w: 0.7, h: 0.08, tall: 1.8, angle: 0, fill }));
fs.writeFileSync(path.join(out, 'woods.plan.json'), JSON.stringify({ floor: 'g', floors: [{ id: 'g', name: 'Ground floor', height: 2.7, elements: [] }], elements }));
fs.writeFileSync(path.join(out, 'woods.camera.json'), JSON.stringify([{ name: 'woods', x: 0, z: 6.6, height: 1.0, toward: [0, 0], pitch: 0, fovY: 34, site: 'none', live: true }]));
const node = (...a) => execFileSync(process.execPath, a, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();
node(path.join(__dirname, 'export.js'), path.join(out, 'woods.plan.json'), '0', path.join(out, 'woods.camera.json'));
execFileSync(path.join(__dirname, 'blender', 'blender-4.5.18-windows-x64', 'blender.exe'), ['-b', '--factory-startup', '-P', path.join(__dirname, '..', 'tools', 'cycles_render.py'), '--', 'woods', '--width', '1920', '--samples', '128', '--calibrate', '1']);
node(path.join(__dirname, 'bench.js'), '--engines', 'webgpu', '--views', 'woods', '--samples', '64', '--seconds', '200', '--weights', 'rt_hdr_calb_cnrm_large', '--neutral', '1');
