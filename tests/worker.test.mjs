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
    CAP: { idFromName: () => 'site', get: () => ({ fetch: (url) => cap.fetch(new Request(url)) }) },
  };
  const ask = async (body = good, origin = ORIGIN) => {
    const res = await worker.fetch(new Request('https://w.example/', {
      method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body),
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
