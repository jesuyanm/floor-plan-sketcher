/* Runs the browser tracers on the exported views and records what each managed.
   Run:  node lab/bench.js [--engines webgl,webgpu,current] [--views kitchen,outside] [--gpu nvidia|intel] [--seconds 120] [--plan saved.json]
   Writes lab/out/<view>-<engine>-<gpu>.png and .json. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const serve = require('./serve.js'), browser = require('./browser.js');
const OUT = path.join(__dirname, 'out');
const opt = { repeat: '', engines: 'webgl,webgpu', views: 'kitchen,outside', gpu: 'nvidia', seconds: '120', samples: '', weights: 'rt_hdr_calb_cnrm_large', width: '1920', tag: '', filter: '', glass: '', neutral: '' };
for (let i = 2; i < process.argv.length; i += 2) opt[process.argv[i].slice(2)] = process.argv[i + 1];
const cardMemory = () => { try { return Number(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits']).toString().trim()); } catch { return null; } };

(async () => {
  const server = await serve();
  for (const view of opt.views.split(',')) {
    for (const engine of opt.engines.split(',')) {
      const before = cardMemory(), chrome = await browser(opt.gpu);
      const page = await (await chrome.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
      const notes = [];
      page.on('pageerror', (e) => notes.push(e.message.slice(0, 300)));
      page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') notes.push(m.text().slice(0, 300)); });
      const name = `${view}-${engine}-${opt.gpu}${opt.width === '1920' ? '' : `-${opt.width}`}${opt.samples ? `-clean${opt.samples}` : ''}${opt.tag ? `-${opt.tag}` : ''}`, result = { engine, view, gpu: opt.gpu, seconds: Number(opt.seconds) };
      let peak = 0;
      try {
        await page.goto(`${server.url}lab/scene.html?engine=${engine}&view=${view}${opt.samples ? `&samples=${opt.samples}&weights=${opt.weights}` : ''}&width=${opt.width}${opt.filter === '' ? '' : `&filter=${opt.filter}`}${opt.glass ? `&glass=${opt.glass}` : ''}${opt.neutral ? '&neutral=1' : ''}`);
        await page.waitForFunction(() => window.state && (window.state.ready || window.state.error), null, { timeout: 600000, polling: 500 });
        const started = Date.now();
        result.chip = await browser.chip(page, engine === 'webgpu' ? 'webgpu' : 'webgl');
        for (const mark of [Number(opt.seconds) / 4, Number(opt.seconds)]) {
          if (opt.samples && mark < Number(opt.seconds)) continue;
          while ((Date.now() - started) / 1000 < mark && !(await page.evaluate(() => window.state.stages.done))) {
            await page.waitForTimeout(1000);
            peak = Math.max(peak, cardMemory() || 0);
            if (await page.evaluate(() => window.state.error || window.state.lost)) break;
          }
          if (await page.evaluate(() => !window.state.ready || window.state.lost)) break;
          const got = await page.evaluate(async () => ({ samples: await window.state.count(), picture: window.state.picture() }));
          const early = mark < Number(opt.seconds);
          result[early ? 'samplesEarly' : 'samples'] = Math.round(got.samples * 10) / 10;
          fs.writeFileSync(path.join(OUT, `${name}${early ? '-early' : ''}.png`), Buffer.from(got.picture.split(',')[1], 'base64'));
        }
        Object.assign(result, await page.evaluate(() => ({ stages: window.state.stages, triangles: window.state.triangles, error: window.state.error, lost: window.state.lost,
          heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null })));
      } catch (error) { result.error = error.message.slice(0, 600); }
      if (opt.gpu === 'nvidia' && before !== null) result.cardMB = Math.max(0, peak - before);
      result.notes = [...new Set(notes)].slice(0, 6);
      fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(result, null, 1));
      console.log(JSON.stringify(result));
      await chrome.close();
    }
  }
  server.close();
})().catch((error) => { console.error(error); process.exit(1); });
