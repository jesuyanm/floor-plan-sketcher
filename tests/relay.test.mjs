import test from 'node:test';
import assert from 'node:assert';
import worker, { pngSize } from '../worker/worker.mjs';

// the head of a PNG saying it is w by h
const png = (w, h) => {
  const b = Buffer.alloc(24);
  b.write('\x89PNG\r\n\x1a\n', 'latin1'); b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  return `data:image/png;base64,${b.toString('base64')}`;
};
const env = {
  ALLOWED_ORIGIN: 'https://site.test', LIMITER: { limit: async () => ({ success: true }) },
  ACCOUNT: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response('{}') }) }, // a signed-in member
};
const ask = (image) => worker.fetch(new Request('https://relay.test/', {
  method: 'POST', headers: { Origin: 'https://site.test', Authorization: 'Bearer friend~aaaaaaaaaaaaaaaaaaaaaaaa' }, body: JSON.stringify({ image, width: 1, height: 1, options: ['door'] }),
}), env);

test('the size of a picture is read from its head', () => {
  assert.deepStrictEqual(pngSize(png(640, 480)), { width: 640, height: 480 });
  assert.strictEqual(pngSize('data:image/png;base64,AAAA'), null);
});

test('the relay turns away pictures bigger than the app sends, before any cost', async () => {
  for (const image of [png(10000, 10000), png(641, 100), 'data:image/png;base64,AAAA']) assert.strictEqual((await ask(image)).status, 400);
});
