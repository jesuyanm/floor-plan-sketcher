/* Exports views of a saved plan to lab/out, and can render each with the app's own tracer.
   Run:  node lab/export.js <saved plan.json> [seconds for the tracer, 0 for none] [cameras.json]
   Without cameras, the two comparison views (kitchen, outside) are worked out from the plan. A camera is
   { name, level, x, z, height, toward: [x, z], pitch, fovY, site, open (keeps a room without a ceiling so) }. The plan is only read. */
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const gpu = process.env.GPU || 'nvidia';
const cardMemory = () => { try { return Number(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits']).toString().trim()); } catch { return 0; } };
const serve = require('./serve.js'), browser = require('./browser.js');
const OUT = path.join(__dirname, 'out');
const [planFile, seconds = '0', cameraFile] = process.argv.slice(2);
const cameras = cameraFile ? JSON.parse(fs.readFileSync(cameraFile, 'utf8')) : [{ name: 'kitchen' }, { name: 'outside' }];

(async () => {
  let plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  while (typeof plan === 'string' || (plan.data && !plan.floors)) plan = typeof plan === 'string' ? JSON.parse(plan) : plan.data;
  fs.mkdirSync(OUT, { recursive: true });
  const before = cardMemory(), server = await serve(), chrome = await browser(gpu);
  let peak = 0;
  const watch = setInterval(() => { peak = Math.max(peak, cardMemory()); }, 4000);
  const page = await (await chrome.newContext({ viewport: { width: 1200, height: 800 }, serviceWorkers: 'block' })).newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.route(/^https:/, (route) => route.abort()); // nothing is sent anywhere
  await page.goto(server.url);
  await page.addScriptTag({ url: 'js/materials.js' });
  await page.addScriptTag({ url: 'js/renderscene.js' });
  await page.exposeFunction('__save', (name, base64) => fs.writeFileSync(path.join(OUT, name), Buffer.from(base64, 'base64')));
  const chip = await browser.chip(page, 'webgl');
  console.log('chip', chip);
  const lines = await page.evaluate(async ({ s, limit, gpu, chip, cameras }) => {
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    const floors = s.floors.map((f) => (f.id === s.floor ? { ...f, elements: s.elements } : f))
      .map((f) => ({ ...f, elements: (f.elements || []).filter((e) => e.item !== 'Toddler').map((e) => (e.type === 'room' && e.ceiling === 'none' && !cameras.some((c) => c.open) ? { ...e, ceiling: undefined } : e)) }));
    await Promise.all([...new Set(floors.flatMap((f) => f.elements).map((e) => e.model).filter(Boolean))].map((m) => window.Models.ensure(m).catch(() => null)));
    const canvas = document.body.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'position:fixed;left:-3000px;top:0;width:960px;height:540px';
    const view = window.View3D.create(canvas, {});
    view.look('colour'); view.style(false);
    const photos = await Promise.all(window.Raytrace.PHOTOS.map((n) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `textures/${n}.webp`; })));
    const level = floors.find((f) => f.name === 'Ground floor');
    const base64 = (bytes) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(new Blob([bytes])); });
    const under = () => level.elements.filter((el) => el.c && /^(wallcab|glasscab|reededcab)$/.test(el.style || '')).flatMap((el) => {
      const off = window.Mesh3D.offFloor(el, level.height);
      if (!off || off.low < 0.9) return [];
      const turn = el.angle || 0, count = Math.max(1, Math.round(el.w / 0.45));
      return Array.from({ length: count }, (_, i) => { const a = ((i + 0.5) / count - 0.5) * el.w; return [el.c.x + Math.cos(turn) * a, off.low - 0.04, el.c.y + Math.sin(turn) * a, 0.22]; });
    });
    const lines = [];
    for (const cam of cameras) {
      const name = cam.name, inside = name !== 'outside';
      const mesh = window.Mesh3D.stack(floors, { current: level.id, show: inside ? 'up' : 'all', usual: s.wallThickness, peek: true, site: cam.site || 'street:summer' });
      view.show(mesh); view.paintNow();
      if (cam.toward) {
        view.ceilings('inside');
        view.stand(cam.height, { x: cam.x, z: cam.z, yaw: Math.atan2(-(cam.toward[0] - cam.x), -(cam.toward[1] - cam.z)) });
        view.eye.pitch = cam.pitch || 0;
      } else if (inside) {
        view.ceilings('inside');
        const area = (p) => Math.abs(p.reduce((t, q, i) => t + q.x * p[(i + 1) % p.length].y - p[(i + 1) % p.length].x * q.y, 0));
        const room = level.elements.filter((e) => e.type === 'room' && !e.zone).sort((a, b) => area(b.pts) - area(a.pts))[0];
        const xs = room.pts.map((q) => q.x), ys = room.pts.map((q) => q.y);
        const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }, from = { x: mid.x, y: Math.min(...ys) + 1.6 };
        view.stand(1.55, { x: from.x, z: from.y, yaw: Math.atan2(-(mid.x - from.x), -(mid.y - from.y)) });
        view.eye.pitch = -0.08;
      } else {
        const step = mesh.walk.treads.find((q) => q.yard && q.y < -0.6);
        const p = { x: step.ring.reduce((t, q) => t + q.x, 0) / 4, y: step.ring.reduce((t, q) => t + q.y, 0) / 4 };
        const u = { x: step.ring[2].x - step.ring[1].x, y: step.ring[2].y - step.ring[1].y }, l = Math.hypot(u.x, u.y);
        const from = { x: p.x + (u.x / l) * 5 + (u.y / l) * 3, y: p.y + (u.y / l) * 5 - (u.x / l) * 3 };
        view.stand(1.55, { x: from.x, z: from.y, yaw: Math.atan2(-(p.x - from.x), -(p.y - from.y)) });
        view.eye.pitch = 0.06;
      }
      view.paintNow(); view.paintNow();
      if (cam.live) await window.__save(`${name}-live.png`, canvas.toDataURL('image/png').split(',')[1]);
      const shot = view.shot();
      if (cam.fovY) shot.fov = (cam.fovY * Math.PI) / 360;
      let t = performance.now();
      const scene = window.RenderScene.from(shot, { under: under(), width: 1920, height: 1080, ground: shot.ground });
      const sets = { foliage: { color: '../../assets/pbr/foliage/color.png' } };
      const glb = window.RenderScene.glb(scene, (set, map) => (sets[set] ? sets[set][map] || null : `../../assets/pbr/${set}/${map}.jpg`));
      const made = Math.round(performance.now() - t);
      await window.__save(`${name}.glb`, await base64(glb));
      await window.__save(`${name}.json`, await base64(JSON.stringify(window.RenderScene.sidecar(scene))));
      const triangles = scene.meshes.reduce((n, g) => n + g.positions.length / 9, 0);
      lines.push(`${name}: ${triangles} triangles, ${scene.materials.length} materials, ${scene.lights.length} lights, ${(glb.length / 1e6).toFixed(1)} MB, export ${made} ms`);
      if (limit) {
        const picture = document.createElement('canvas'); picture.width = 1920; picture.height = 1080;
        const started = performance.now(), marks = {};
        let tracer;
        const done = await new Promise((resolve) => {
          tracer = window.Raytrace.start(picture, shot, (n, over, wrong) => {
            const now = (performance.now() - started) / 1000;
            if (!marks.first) marks.first = now;
            if (over || wrong || now > limit) resolve({ samples: n, seconds: now, wrong: wrong || null });
          }, { time: 'day', upright: false, photos, samples: 4000 });
          marks.built = (performance.now() - started) / 1000;
        });
        await window.__save(`${name}-current-${gpu}.png`, picture.toDataURL('image/png').split(',')[1]);
        tracer.stop();
        await window.__save(`${name}-current-${gpu}.json`, await base64(JSON.stringify({ engine: 'current tracer', gpu, chip, setup: marks.built, first: marks.first, ...done })));
        lines.push(`${name} current tracer: setup ${marks.built.toFixed(1)} s, ${done.samples} samples in ${Math.round(done.seconds)} s ${done.wrong || ''}`);
      }
    }
    return lines;
  }, { s: plan, limit: Number(seconds), gpu, chip, cameras });
  clearInterval(watch);
  console.log(lines.join('\n'));
  if (gpu === 'nvidia') console.log('graphics memory', Math.max(0, peak - before), 'MB');
  await chrome.close(); server.close();
})().catch((error) => { console.error(error); process.exit(1); });
