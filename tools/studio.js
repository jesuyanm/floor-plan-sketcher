/* The studio: the app served from this computer, with Blender doing its most realistic photographs.
   Run:  node tools/studio.js [--port 8777]      then open the address it prints.
   It listens to this computer only, answers only pages it served itself, and sends nothing anywhere.
   Needs Blender: set BLENDER to the program, or keep the portable copy under lab/blender. */
const http = require('http'), fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'lab', 'out'), MOST = 400e6;
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
/* what each choice of time means: the lux the sky throws on open ground, and how much of each lamp */
const TIMES = { morning: { skyLux: 2500 }, day: { skyLux: 4000 }, evening: { skyLux: 900 }, night: { skyLux: 4 } };

function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const portable = path.join(ROOT, 'lab', 'blender');
  if (fs.existsSync(portable)) {
    for (const d of fs.readdirSync(portable)) {
      const exe = path.join(portable, d, process.platform === 'win32' ? 'blender.exe' : 'blender');
      if (fs.existsSync(exe)) return exe;
    }
  }
  return null;
}

/* A request body is: 4 bytes saying how long the description is, the description (JSON), then the glTF. */
function unpack(body) {
  const size = body.readUInt32LE(0);
  if (size > body.length - 4) throw new Error('The picture request was cut short.');
  const about = JSON.parse(body.subarray(4, 4 + size).toString('utf8')), glb = body.subarray(4 + size);
  if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error('No geometry came with the picture request.');
  return { about, glb };
}

/* Only the app itself is served: named folders and the files beside index.html. An allowed list, not a barred
   one, as Windows will find a folder under more spellings than one can list. */
const FOLDERS = ['js', 'models', 'textures', 'vendor', 'assets'];
function served(inside) {
  const parts = inside.split(/[\\/]/);
  if (path.isAbsolute(inside) || parts.some((p) => !p || p.startsWith('.') || /[. ]$/.test(p) || p.includes(':'))) return false;
  return parts.length === 1 ? /\.(html|css|js|json|png|jpg|webp|svg)$/.test(parts[0]) && !/^package/.test(parts[0]) : FOLDERS.includes(parts[0]);
}

function start({ port = 8777, blender = findBlender() } = {}) {
  let job = null; // one picture at a time: there is one graphics card
  const stop = () => { if (job && job.child && job.state === 'rendering') { job.child.kill(); job.state = 'cancelled'; } };

  function render({ about, glb }) {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'studio.glb'), glb);
    fs.writeFileSync(path.join(OUT, 'studio.json'), JSON.stringify(about.scene));
    const out = path.join(OUT, 'studio.png'), want = about.want || {};
    fs.rmSync(out, { force: true });
    const number = (v, low, high, usual) => (Number.isFinite(+v) ? Math.min(high, Math.max(low, +v)) : usual);
    const made = (job = { state: 'rendering', progress: 0, message: 'Loading the house…', started: Date.now(), out });
    const child = (made.child = spawn(blender, ['-b', '--factory-startup', '-P', path.join(ROOT, 'tools', 'cycles_render.py'), '--', 'studio', '--out', out,
      '--width', String(number(want.width, 320, 3840, 1920)), '--samples', String(number(want.samples, 16, 4096, 384)),
      '--seconds', String(number(want.seconds, 0, 3600, 240)), '--skyLux', String((TIMES[want.time] || TIMES.day).skyLux),
      '--lamps', String(number(want.lamps, 0, 2, 1)), '--brighten', String(number(want.bright, 0.2, 4, 1))], { cwd: ROOT }));
    let tail = '';
    const read = (data) => {
      tail = (tail + data).slice(-4000);
      const sample = [...String(data).matchAll(/Sample (\d+)\/(\d+)/g)].pop();
      if (sample) { made.progress = +sample[1] / +sample[2]; made.message = 'Tracing light…'; }
      if (/Denois/i.test(data)) made.message = 'Cleaning up grain…';
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', (e) => { made.state = 'failed'; made.message = `Blender could not be started: ${e.message}`; });
    child.on('close', (code) => {
      if (made.state !== 'rendering') return;
      if (code === 0 && fs.existsSync(out)) { made.state = 'done'; made.progress = 1; made.message = `Finished in ${Math.round((Date.now() - made.started) / 1000)} seconds.`; return; }
      made.state = 'failed';
      made.message = 'Blender stopped before the picture was made.';
      console.error(tail);
    });
  }

  const server = http.createServer((q, r) => {
    const say = (code, body) => { r.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(body)); };
    // only this computer, and only our own page: another site in the same browser must not be able to drive it
    const own = [`127.0.0.1:${server.address().port}`, `localhost:${server.address().port}`];
    if (!own.includes(q.headers.host) || (q.headers.origin && !own.includes(q.headers.origin.replace(/^http:\/\//, '')))) return say(403, { message: 'Not from here.' });
    let url;
    try { url = decodeURIComponent(q.url.split('?')[0]); } catch { return say(400, {}); }
    if (url === '/studio/status') return say(200, { studio: !!blender, state: job?.state || 'idle', progress: job?.progress || 0, message: job?.message || '', seconds: job ? Math.round((Date.now() - job.started) / 1000) : 0 });
    if (url === '/studio/picture' && job?.state === 'done') { r.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' }); return fs.createReadStream(job.out).pipe(r); }
    if (url === '/studio/cancel' && q.method === 'POST') { stop(); return say(200, { state: job?.state || 'idle' }); }
    if (url === '/studio/render' && q.method === 'POST') {
      if (!blender) return say(503, { message: 'Blender was not found on this computer.' });
      if (job?.state === 'rendering') return say(409, { message: 'A picture is already being made.' });
      if (q.headers['content-type'] !== 'application/octet-stream') return say(415, {});
      const parts = [];
      let size = 0;
      q.on('data', (d) => { size += d.length; if (size > MOST) q.destroy(); else parts.push(d); });
      q.on('end', () => {
        try { render(unpack(Buffer.concat(parts))); say(202, { state: 'rendering' }); } catch (error) { say(400, { message: error.message }); }
      });
      return;
    }
    const file = path.join(ROOT, url.endsWith('/') ? `${url}index.html` : url), inside = path.relative(ROOT, file);
    if (!served(inside)) return say(404, {});
    fs.readFile(file, (error, data) => {
      if (error) return say(404, {});
      r.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      r.end(data);
    });
  });
  server.on('close', stop);
  return new Promise((done, fail) => {
    server.on('error', fail);
    server.listen(port, '127.0.0.1', () => done({ server, url: `http://127.0.0.1:${server.address().port}/`, close: () => { stop(); server.close(); } }));
  });
}

module.exports = { start, unpack, TIMES };
if (require.main === module) {
  const at = process.argv.indexOf('--port');
  start({ port: at > 0 ? Number(process.argv[at + 1]) : 8777 }).then(({ url }) => {
    console.log(`Studio is running. Open ${url}`);
    console.log(findBlender() ? 'Blender found: "Studio photo" will appear under Render photo.' : 'Blender was not found, so Studio photos are off.');
    for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));
  }, (error) => { console.error(error.code === 'EADDRINUSE' ? 'That port is in use. Is the studio already running?' : error.message); process.exit(1); });
}
