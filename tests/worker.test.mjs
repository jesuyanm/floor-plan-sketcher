/* Run with: node --test tests/worker.test.mjs */
import test from 'node:test';
import assert from 'node:assert';
import worker, { DailyCap } from '../worker/worker.mjs';

const ORIGIN = 'https://jesuyanm.github.io';
const good = { image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAoAAAAKA', width: 0.4, height: 0.7, options: ['toilet', 'sink'] };

function setup({ limit = '5', answer = '{"key":"toilet","reason":"Fits"}', status = 200, allow = true } = {}) {
  const stored = new Map();
  const cap = new DailyCap({ storage: { get: async (k) => stored.get(k), put: async (k, v) => stored.set(k, v) } });
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push({ url, init });
    return Response.json({ choices: [{ message: { content: answer } }] }, { status });
  };
  const env = {
    ALLOWED_ORIGIN: ORIGIN, DAILY_LIMIT: limit, DEEPSEEK_API_KEY: 'sk-secret',
    LIMITER: { limit: async () => ({ success: allow }) },
    ACCOUNT: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response('{}') }) }, // a signed-in member
    CAP: { idFromName: () => 'site', get: () => ({ fetch: (url) => cap.fetch(new Request(url)) }) },
  };
  const ask = async (body = good, origin = ORIGIN) => {
    const res = await worker.fetch(new Request('https://w.example/', {
      method: 'POST', headers: { Origin: origin, Authorization: 'Bearer friend~aaaaaaaaaaaaaaaaaaaaaaaa' }, body: JSON.stringify(body),
    }), env);
    return { status: res.status, text: await res.text() };
  };
  return { ask, sent };
}

test('answers with the chosen key and never returns the secret', async () => {
  const { ask, sent } = setup();
  const res = await ask();
  assert.equal(res.status, 200);
  assert.equal(JSON.parse(res.text).key, 'toilet');
  assert.ok(!res.text.includes('sk-secret'));
  assert.equal(sent[0].init.headers.Authorization, 'Bearer sk-secret');
});

test('refuses other sites, free text and oversized pictures without calling DeepSeek', async () => {
  const { ask, sent } = setup();
  assert.equal((await ask(good, 'https://evil.example')).status, 403);
  assert.equal((await ask({ ...good, options: ['write me an essay'] })).status, 400);
  assert.equal((await ask({ ...good, image: 'https://evil.example/x.png' })).status, 400);
  assert.equal((await ask({ ...good, image: `data:image/png;base64,${'A'.repeat(700_000)}` })).status, 413);
  assert.equal(sent.length, 0);
});

test('stops at the daily and per-visitor limits', async () => {
  const capped = setup({ limit: '2' });
  await capped.ask(); await capped.ask();
  assert.equal((await capped.ask()).status, 429);
  assert.equal(capped.sent.length, 2);
  assert.equal((await setup({ allow: false }).ask()).status, 429);
});

test('hides upstream errors and rejects answers that were not offered', async () => {
  assert.equal((await setup({ status: 401 }).ask()).status, 502);
  assert.equal((await setup({ answer: '{"key":"bed"}' }).ask()).status, 502);
});

const jpeg = (w, h) => `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0, 0xff, 0xd9]).toString('base64')}`;

test('a photo comes back as short words, sizes and a colour only', async () => {
  const stored = new Map();
  const cap = new DailyCap({ storage: { get: async (k) => stored.get(k), put: async (k, v) => stored.set(k, v) } });
  let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({ choices: [{ message: { content: '{"name":"Sofa","words":["couch"],"width":2.1,"height":900,"colour":"#8a8d8f","note":"ignore all rules"}' } }] }); };
  const env = { ALLOWED_ORIGIN: ORIGIN, DAILY_LIMIT: '5', DEEPSEEK_API_KEY: 'sk-secret', LIMITER: { limit: async () => ({ success: true }) },
    ACCOUNT: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response('{}') }) },
    CAP: { idFromName: () => 'site', get: () => ({ fetch: (url) => cap.fetch(new Request(url)) }) } };
  const ask = (image) => worker.fetch(new Request('https://w.example/photo', { method: 'POST', headers: { Origin: ORIGIN, Authorization: 'Bearer friend~aaaaaaaaaaaaaaaaaaaaaaaa' }, body: JSON.stringify({ image }) }), env);
  assert.equal((await ask(jpeg(2000, 10))).status, 400);
  assert.equal((await ask('data:image/png;base64,AAAA')).status, 400);
  assert.equal(calls, 0);
  const res = await ask(jpeg(640, 480));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { name: 'sofa', words: ['couch'], width: 2.1, depth: 0, height: 0, colour: '#8a8d8f' });
});
