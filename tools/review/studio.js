/* Opens the app in a browser and photographs pieces with its own 3D code, from set angles, so that every picture in
   a review report is something the application really draws. PLAYWRIGHT may name where Playwright is. */
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const VIEWS = { corner: { turn: 0.55, tilt: 0.42 }, front: { turn: 0, tilt: 0.08 }, top: { turn: 0, tilt: 1.569 } };
const HOOK = `window.__studio = {
    shot(parts, view, height) {
      thumbnail3d({ type: 'furniture', w: 1, h: 1 }); // sets up the shared canvas
      thumbGlCanvas.style.width = thumbGlCanvas.style.height = '300px';
      const mesh = window.Mesh3D.build(parts, { height, usual: 0.1 });
      if (!mesh.solid.length && !mesh.clear.length) return null;
      thumbGl.show(mesh, false, true);
      Object.assign(thumbGl.orbit, view);
      thumbGl.orbit.far *= 1.08 / (view.zoom || 1); // zoom above 1 for a close-up
      thumbGl.paintNow();
      const out = document.createElement('canvas');
      out.width = out.height = 480;
      const c = out.getContext('2d');
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, 480, 480);
      c.drawImage(thumbGlCanvas, 0, 0, 480, 480);
      const px = c.getImageData(0, 0, 480, 480).data;
      let ink = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i] < 244 || px[i + 1] < 244 || px[i + 2] < 244) ink++;
      return { url: framed(out).toDataURL('image/jpeg', 0.86), ink: ink / (480 * 480) };
    },
    part(entry, more) { return { id: 't', layer: 't', ...L.make(entry, { x: 0, y: 0 }), lift: 0, ...more }; },
    facts(entry) {
      const b = window.Mesh3D.build([this.part(entry)], { height: 2.44, usual: 0.1 });
      return { corners: b.solid.length / 10 + b.clear.length / 10, handles: b.handles > 0, glass: b.panes > 0, plate: b.plates > 0, shelves: !!b.shelves };
    },
    downloaded: (entry) => !!shownModel(entry),
    picture: (entry) => (shownModel(entry) ? 'models/thumbs/' + pictureName(entry) + '-3d.webp' : null),
  };
  const thumbnail = (entry) =>`;

/* `repo` is the copy of the app to photograph: this one, or an older checkout for a "before" picture. */
async function open(repo) {
  const serve = require(path.join(__dirname, '../../lab/serve.js'));
  const server = await serve(path.resolve(repo));
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https:/, (route) => route.abort());
  await page.route(/js\/app\.js/, (route) => route.fulfill({ contentType: 'text/javascript',
    body: fs.readFileSync(path.join(repo, 'js/app.js'), 'utf8').replace('const thumbnail = (entry) =>', HOOK) }));
  await page.goto(server.url);
  await page.waitForFunction(() => window.__studio);
  await page.evaluate(() => window.Loader && window.Loader.need('engine')); // an older checkout has it already
  return { page, errors, close: async () => { await browser.close(); server.close(); } };
}

/* HTML to a PDF with real, searchable text. */
async function pdf(html, file) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  const source = file.replace(/\.pdf$/, '.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(source, html);
  await page.goto(`file:///${path.resolve(source).replace(/\\/g, '/')}`, { waitUntil: 'load' });
  await page.pdf({ path: file, format: 'Letter', printBackground: true, outline: true, tagged: true,
    margin: { top: '12mm', bottom: '14mm', left: '11mm', right: '11mm' },
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8px;width:100%;text-align:right;padding-right:11mm;color:#555">Private review copy. Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>' });
  await browser.close();
}

const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const CSS = `body{font:10pt/1.45 "Segoe UI",system-ui,sans-serif;color:#1d1d1b;margin:0}h1{font-size:20pt;margin:0 0 4px}h2{font-size:14pt;margin:0 0 8px;break-after:avoid;border-bottom:1.5px solid #1d1d1b;padding-bottom:3px}
h3{font-size:11pt;margin:10px 0 4px;break-after:avoid}section{break-before:page}.meta{color:#55534e}.card{break-inside:avoid;border-top:1px solid #d8d5ce;padding:6px 0}
.shots{display:flex;gap:6px}.shots figure{margin:0;flex:1}.shots img{width:100%;border:1px solid #e4e1da;display:block}figcaption{font-size:8pt;color:#55534e}
table{border-collapse:collapse;width:100%;font-size:9pt}th,td{border:1px solid #d8d5ce;padding:3px 6px;text-align:left;vertical-align:top}a{color:inherit}`;

module.exports = { open, pdf, escape, CSS, VIEWS, repo: path.join(__dirname, '../..') };
