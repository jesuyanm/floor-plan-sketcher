const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const Studio = require('../tools/studio.js');

const ask = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((done, fail) => {
  const q = http.request(url, { method, headers }, (r) => {
    const parts = [];
    r.on('data', (d) => parts.push(d));
    r.on('end', () => done({ code: r.statusCode, text: Buffer.concat(parts).toString() }));
  });
  q.on('error', fail);
  q.end(body);
});

test('the studio serves the app to this computer and no one else', async () => {
  const studio = await Studio.start({ port: 0, blender: null });
  try {
    assert.strictEqual((await ask(`${studio.url}index.html`)).code, 200);
    assert.strictEqual(JSON.parse((await ask(`${studio.url}studio/status`)).text).studio, false);
    // another site open in the same browser, or a name pointed at this computer, is turned away
    assert.strictEqual((await ask(`${studio.url}studio/status`, { headers: { origin: 'https://example.com' } })).code, 403);
    assert.strictEqual((await ask(`${studio.url}index.html`, { headers: { host: 'example.com' } })).code, 403);
    // private pictures, hidden files and anything outside the project stay put
    for (const path of ['audit/private/cameras.json', 'lab/out/dining.json', '.git/config', '%2e%2e/%2e%2e/secret', '..%5C..%5Csecret', 'AUDIT/private/cameras.json', 'audit./private/cameras.json', 'tools/studio.js', 'worker/wrangler.toml']) {
      assert.strictEqual((await ask(`${studio.url}${path}`)).code, 404, path);
    }
    assert.strictEqual((await ask(`${studio.url}studio/render`, { method: 'POST', body: 'x' })).code, 503);
  } finally {
    studio.close();
  }
});

test('a picture request is read back whole, and a broken one is refused', () => {
  const about = Buffer.from(JSON.stringify({ want: { time: 'day' } })), head = Buffer.alloc(4), glb = Buffer.alloc(12);
  head.writeUInt32LE(about.length);
  glb.writeUInt32LE(0x46546c67);
  assert.strictEqual(Studio.unpack(Buffer.concat([head, about, glb])).about.want.time, 'day');
  assert.throws(() => Studio.unpack(Buffer.concat([head, about, Buffer.alloc(12)])), /geometry/);
  assert.throws(() => Studio.unpack(head), /cut short/);
});
