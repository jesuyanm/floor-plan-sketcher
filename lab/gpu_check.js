/* Says whether Cycles really renders on the graphics card, by watching the card while it works. A newer Blender
   on an older driver falls back to the processor while still naming the card, so its own word is not enough.
   Run:  node lab/gpu_check.js [view]      after lab/export.js has written lab/out/<view>.glb */
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const view = process.argv[2] || 'dining', home = path.join(__dirname, 'blender');
const smi = (what) => execFileSync('nvidia-smi', [`--query-gpu=${what}`, '--format=csv,noheader,nounits']).toString().trim();
console.log('driver', smi('driver_version'), '-', smi('name'));
const run = (dir) => new Promise((done) => {
  const busy = [];
  const child = spawn(path.join(home, dir, 'blender.exe'), ['-b', '--factory-startup', '-P', path.join(__dirname, '..', 'tools', 'cycles_render.py'), '--', view,
    '--width', '960', '--samples', '128', '--out', path.join(__dirname, 'out', `gpu-check-${dir}.png`)]);
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  const watch = setInterval(() => busy.push(Number(smi('utilization.gpu'))), 1000);
  child.on('close', () => {
    clearInterval(watch);
    const found = log.match(/RESULT (.*)/), result = found ? JSON.parse(found[1]) : null;
    const share = busy.filter((u) => u >= 50).length / (busy.length || 1);
    console.log(dir, result ? `says ${result.device}; ${result.total} s; card more than half busy ${Math.round(share * 100)}% of the time, peak ${Math.max(...busy)}% -> ${share > 0.4 ? 'USES THE CARD' : 'DOES NOT USE THE CARD'}` : 'failed');
    done();
  });
});
(async () => { for (const dir of fs.readdirSync(home)) if (fs.existsSync(path.join(home, dir, 'blender.exe'))) await run(dir); })();
