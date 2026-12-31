/* A picture of every named room of a plan through the app's own "Render photo" button, one after another, to
   see that nothing has broken.   Run:  node lab/rooms.js <saved plan.json> [--quality draft] [--time day]
   [--only Bathroom]   [--probe 640,300]   Stands in the emptiest corner of each room, facing its middle. Pictures go to
   lab/out/photo-room-*.png. The plan is only read. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [planFile, ...rest] = process.argv.slice(2);
const opt = { quality: 'draft', time: 'day', only: '', probe: '' };
for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
let plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
while (typeof plan === 'string' || (plan.data && !plan.floors)) plan = typeof plan === 'string' ? JSON.parse(plan) : plan.data;

for (const floor of plan.floors) {
  const elements = floor.id === plan.floor ? plan.elements : floor.elements;
  const things = elements.filter((e) => Number.isFinite(e.x) && Number.isFinite(e.y));
  for (const room of elements.filter((e) => e.type === 'room' && e.label)) {
    const xs = room.pts.map((p) => p.x), ys = room.pts.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const name = `${floor.name}-${room.label}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (opt.only && !name.includes(opt.only.toLowerCase())) continue;
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x + Math.sign((x0 + x1) / 2 - x) * 0.3, y + Math.sign((y0 + y1) / 2 - y) * 0.3]);
    const clear = ([x, y]) => Math.min(9, ...things.map((t) => Math.hypot(t.x - x, t.y - y) - Math.min(t.w || 0, t.d || t.h || 0) / 2));
    const [x, y] = corners.sort((a, b) => clear(b) - clear(a))[0];
    const turn = Math.atan2(x - (x0 + x1) / 2, y - (y0 + y1) / 2);
    const args = [path.join(__dirname, 'photo_check.js'), planFile, '--floor', floor.name.replace(/ floor$/i, ''), '--stand', [x, y, turn].map((v) => v.toFixed(3)).join(','),
      ...(opt.probe ? ['--probe', opt.probe] : []), '--quality', opt.quality, '--time', opt.time, '--name', `room-${name}${opt.time === 'day' ? '' : `-${opt.time}`}`];
    try { console.log(name, execFileSync(process.execPath, args, { encoding: 'utf8', timeout: 600000 }).trim()); }
    catch (error) { console.log(name, 'FAILED', String(error.stderr || error.message).slice(0, 300)); }
  }
}
