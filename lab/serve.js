/* A small local web server for the repository folder. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.cjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
module.exports = (root = ROOT) => new Promise((done) => {
  const server = http.createServer((q, r) => {
    const url = decodeURIComponent(q.url.split('?')[0]), file = path.join(root, url.endsWith('/') ? `${url}index.html` : url);
    if (!file.startsWith(root)) { r.writeHead(403); return r.end(); }
    fs.readFile(file, (error, data) => {
      r.writeHead(error ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      r.end(error ? '' : data);
    });
  }).listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }));
});
