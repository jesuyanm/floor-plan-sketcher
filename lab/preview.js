/* Renders single pieces of a saved plan under plain white light, away from the room, to check their materials.
   Run:  node lab/preview.js <saved plan.json> <name of a piece> [more names...]
   A name is matched against the item, style or model of a piece on the ground floor. The plan is only read. */
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const [planFile, ...wanted] = process.argv.slice(2);
let plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
while (typeof plan === 'string' || (plan.data && !plan.floors)) plan = typeof plan === 'string' ? JSON.parse(plan) : plan.data;
const floors = plan.floors.map((f) => (f.id === plan.floor ? { ...f, elements: plan.elements } : f));
const level = floors.find((f) => f.name === 'Ground floor');
const out = path.join(__dirname, 'out'), blender = path.join(__dirname, 'blender', 'blender-4.5.18-windows-x64', 'blender.exe');
fs.mkdirSync(out, { recursive: true });

for (const want of wanted) {
  const piece = level.elements.find((e) => e.c && `${e.item || ''}|${e.style || ''}|${e.model || ''}`.toLowerCase().includes(want.toLowerCase()));
  if (!piece) { console.log(`no piece like "${want}"`); continue; }
  const name = `preview-${want.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const P = (x, y) => ({ x, y });
  const room = { id: 'room', type: 'room', ceiling: 'none', pts: [P(-6, -6), P(6, -6), P(6, 6), P(-6, 6)] };
  // turned to face the camera, which looks from a little to one side and above
  const alone = { ...piece, c: P(0, 0), angle: 0, group: undefined };
  const big = Math.max(piece.w, piece.h, (piece.tall || 1) * 0.9), far = big * 1.25 + 0.7, height = Math.min(2, 0.9 + big * 0.45);
  const middle = (piece.lift || 0) + (piece.tall || 0.9) / 2;
  const single = { floor: 'g', floors: [{ id: 'g', name: 'Ground floor', height: 3, elements: [] }], elements: [room, alone] };
  const cam = { name, x: far * 0.45, z: far * 0.9, height, toward: [0, 0], pitch: Math.atan2(middle - height, far), fovY: 45, site: 'none', open: true };
  fs.writeFileSync(path.join(out, `${name}.plan.json`), JSON.stringify(single));
  fs.writeFileSync(path.join(out, `${name}.camera.json`), JSON.stringify([cam]));
  execFileSync(process.execPath, [path.join(__dirname, 'export.js'), path.join(out, `${name}.plan.json`), '0', path.join(out, `${name}.camera.json`)], { stdio: 'ignore' });
  const log = execFileSync(blender, ['-b', '--factory-startup', '-P', path.join(__dirname, '..', 'tools', 'cycles_render.py'), '--', name,
    '--width', '1200', '--samples', '192', '--seconds', '120', '--calibrate', '1']).toString();
  console.log(log.includes('Traceback') ? log : `${name}: lab/out/${name}-cycles.png`);
}
