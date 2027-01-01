/* Run with: node --test tests/account.test.mjs */
import test from 'node:test';
import assert from 'node:assert';
import worker from '../worker/worker.mjs';
import { Account, Directory, b64u } from '../worker/account.mjs';

const ORIGIN = 'https://jesuyanm.github.io';
const RP = 'jesuyanm.github.io';

function fakeStorage() {
  const map = new Map();
  return {
    map,
    get: async (k) => (Array.isArray(k) ? new Map(k.filter((x) => map.has(x)).map((x) => [x, structuredClone(map.get(x))])) : structuredClone(map.get(k))),
    put: async (k, v) => { if (typeof k === 'string') map.set(k, structuredClone(v)); else for (const [a, b] of Object.entries(k)) map.set(a, structuredClone(b)); },
    delete: async (k) => map.delete(k),
    deleteAll: async () => map.clear(),
    list: async ({ prefix = '' } = {}) => new Map([...map].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, structuredClone(v)])),
  };
}

function setup({ mail = true } = {}) {
  const accounts = new Map();
  const sent = [];
  const directories = new Map();
  const directory = (n) => {
    if (!directories.has(n)) directories.set(n, new Directory({ storage: fakeStorage() }, env));
    return directories.get(n);
  };
  const env = {
    ALLOWED_ORIGIN: ORIGIN,
    DIRECTORY: { idFromName: (n) => n, get: (n) => ({ fetch: (r) => directory(n).fetch(r) }) },
    ...(mail ? { EMAIL: { send: async (m) => { sent.push(m); } }, MAIL_FROM: 'Floor Plan Sketcher <noreply@yanmife.ca>' } : {}),
    AUTH_LIMITER: { limit: async () => ({ success: true }) },
    SYNC_LIMITER: { limit: async () => ({ success: true }) },
    LIMITER: { limit: async () => ({ success: true }) },
    CAP: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response('full', { status: 429 }) }) },
    ACCOUNT: {
      idFromName: (n) => n,
      get: (n) => {
        if (!accounts.has(n)) accounts.set(n, new Account({ storage: fakeStorage() }, env));
        const account = accounts.get(n);
        return { fetch: (request) => account.fetch(request) };
      },
    },
  };
  const ask = async (op, more = {}) => (await directory('members').fetch(new Request('https://d/', { method: 'POST', body: JSON.stringify({ op: `member:${op}`, ...more }) }))).json();
  const call = async (method, path, body, token) => {
    // most tests are about something else: they are given an invite of their own
    if (path.startsWith('/auth/register') && body && !('invite' in body)) body = { ...body, invite: (await ask('invite')).code };
    const headers = { Origin: ORIGIN };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await worker.fetch(new Request(`https://w.example${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: res.status, ...(await res.json()) };
  };
  return { call, accounts, env, sent, ask };
}

/* A pretend Face ID: makes and uses real P-256 passkeys. */
async function authenticator(counter = 0) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const id = b64u.enc(crypto.getRandomValues(new Uint8Array(16)));
  const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(RP)));
  const data = (n, flags = 0x45) => {
    const out = new Uint8Array(37);
    out.set(rpHash);
    out[32] = flags;
    new DataView(out.buffer).setUint32(33, n);
    return out;
  };
  const cdj = (type, challenge, origin = ORIGIN) => new TextEncoder().encode(JSON.stringify({ type, challenge, origin }));
  const toDer = (raw) => {
    const part = (x) => { let v = [...x]; while (v.length > 1 && v[0] === 0) v.shift(); if (v[0] & 0x80) v.unshift(0); return [2, v.length, ...v]; };
    const r = part(raw.slice(0, 32)), s = part(raw.slice(32));
    return new Uint8Array([0x30, r.length + s.length, ...r, ...s]);
  };
  return {
    id,
    create: async (challenge, flags) => ({
      id, clientDataJSON: b64u.enc(cdj('webauthn.create', challenge)), authenticatorData: b64u.enc(data(0, flags)),
      publicKey: b64u.enc(await crypto.subtle.exportKey('spki', pair.publicKey)),
    }),
    get: async (challenge, { type = 'webauthn.get', origin = ORIGIN, flags, at } = {}) => {
      counter = at === undefined ? counter + 1 : at;
      const auth = data(counter, flags), client = cdj(type, challenge, origin);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', client));
      const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new Uint8Array([...auth, ...hash])));
      return { id, clientDataJSON: b64u.enc(client), authenticatorData: b64u.enc(auth), signature: b64u.enc(toDer(signature)) };
    },
  };
}

const PASSWORD = 'correct horse battery';

test('a password account signs up, signs in on another device and gets a recovery code', async () => {
  const { call } = setup();
  const made = await call('POST', '/auth/register/password', { username: 'Ada', password: PASSWORD, device: 'iPad' });
  assert.equal(made.status, 200);
  assert.equal(made.username, 'ada');
  assert.match(made.recovery, /^[A-Z0-9]{5}(-[A-Z0-9]{5}){3}$/);
  assert.ok(made.token.startsWith('ada~'));
  assert.equal((await call('POST', '/auth/register/password', { username: 'ada', password: PASSWORD })).status, 409, 'name taken');
  assert.equal((await call('POST', '/auth/register/password', { username: 'bob', password: 'short' })).status, 400);
  assert.equal((await call('POST', '/auth/register/password', { username: 'a b', password: PASSWORD })).status, 400);
  const wrong = await call('POST', '/auth/login/password', { username: 'ada', password: 'not the one' });
  assert.equal(wrong.status, 401);
  const again = await call('POST', '/auth/login/password', { username: 'ADA', password: PASSWORD, device: 'iPhone' });
  assert.equal(again.status, 200);
  const me = await call('GET', '/auth/me', undefined, again.token);
  assert.equal(me.username, 'ada');
  assert.equal(me.sessions.length, 2);
  assert.ok(me.sessions.find((s) => s.current).device === 'iPhone');
  assert.ok(!JSON.stringify(me).includes('hash'));
});

test('five wrong passwords lock the account for a while, even for the right one', async () => {
  const { call } = setup();
  await call('POST', '/auth/register/password', { username: 'lock', password: PASSWORD });
  for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/auth/login/password', { username: 'lock', password: 'nope nope nope' })).status, 401);
  assert.equal((await call('POST', '/auth/login/password', { username: 'lock', password: PASSWORD })).status, 429);
});

test('requests without a valid session are refused, and a made-up header does not skip the sign-in limit', async () => {
  const { call, env } = setup();
  assert.equal((await call('GET', '/sync/plans')).status, 401);
  assert.equal((await call('GET', '/auth/me', undefined, 'ghost~aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')).status, 401);
  let asked = 0;
  env.AUTH_LIMITER.limit = async () => { asked++; return { success: false }; };
  const res = await call('POST', '/auth/login/password', { username: 'ada', password: 'x' }, 'ada~aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  assert.equal(res.status, 429);
  assert.equal(asked, 1);
});

test('a passkey account: create, sign in, and refuse replays, wrong sites and unverified use', async () => {
  const { call } = setup();
  const phone = await authenticator();
  const opts = await call('POST', '/auth/register/options', { username: 'pat' });
  assert.equal(opts.rp.id, RP);
  const made = await call('POST', '/auth/register/passkey', { username: 'pat', challengeId: opts.challengeId, credential: await phone.create(opts.challenge), device: 'iPad' });
  assert.equal(made.status, 200);
  assert.equal(made.recovery, undefined);
  const replay = await call('POST', '/auth/register/passkey', { username: 'pat', challengeId: opts.challengeId, credential: await phone.create(opts.challenge) });
  assert.equal(replay.status, 409);

  const ask = () => call('POST', '/auth/login/options', { username: 'pat' });
  let step = await ask();
  assert.deepEqual(step.allow, [phone.id]);
  const ok = await call('POST', '/auth/login/passkey', { username: 'pat', challengeId: step.challengeId, credential: await phone.get(step.challenge), device: 'iPad' });
  assert.equal(ok.status, 200, JSON.stringify(ok));

  // the same challenge cannot be used twice
  assert.equal((await call('POST', '/auth/login/passkey', { username: 'pat', challengeId: step.challengeId, credential: await phone.get(step.challenge) })).status, 400);
  // another site's origin
  step = await ask();
  assert.equal((await call('POST', '/auth/login/passkey', { username: 'pat', challengeId: step.challengeId, credential: await phone.get(step.challenge, { origin: 'https://evil.example' }) })).status, 400);
  // a different challenge than the one issued
  step = await ask();
  assert.equal((await call('POST', '/auth/login/passkey', { username: 'pat', challengeId: step.challengeId, credential: await phone.get('x'.repeat(43)) })).status, 400);
  // Face ID or passcode not used
  step = await ask();
  assert.equal((await call('POST', '/auth/login/passkey', { username: 'pat', challengeId: step.challengeId, credential: await phone.get(step.challenge, { flags: 0x01 }) })).status, 400);
  // a passkey from someone else
  const other = await authenticator();
  step = await ask();
  assert.equal((await call('POST', '/auth/login/passkey', { username: 'pat', challengeId: step.challengeId, credential: await other.get(step.challenge) })).status, 401);
  // a forged signature
  step = await ask();
  const forged = await phone.get(step.challenge);
  const sig = b64u.dec(forged.signature);
  sig[sig.length - 1] ^= 1;
  assert.equal((await call('POST', '/auth/login/passkey', { username: 'pat', challengeId: step.challengeId, credential: { ...forged, signature: b64u.enc(sig) } })).status, 401);
  // an unknown account gets no passkeys to try
  assert.deepEqual((await call('POST', '/auth/login/options', { username: 'nobody' })).allow, []);
});

test('a copied passkey (counter not going up) is refused', async () => {
  const { call } = setup();
  const key = await authenticator(10);
  const opts = await call('POST', '/auth/register/options', { username: 'cnt' });
  await call('POST', '/auth/register/passkey', { username: 'cnt', challengeId: opts.challengeId, credential: await key.create(opts.challenge) });
  const login = async (options) => {
    const step = await call('POST', '/auth/login/options', { username: 'cnt' });
    return call('POST', '/auth/login/passkey', { username: 'cnt', challengeId: step.challengeId, credential: await key.get(step.challenge, options) });
  };
  assert.equal((await login()).status, 200); // 11
  assert.equal((await login({ at: 11 })).status, 401);
  assert.equal((await login({ at: 3 })).status, 401);
  assert.equal((await login({ at: 12 })).status, 200);
});

test('a signed-in person can add a passkey and a password, and cannot remove their only way in', async () => {
  const { call } = setup();
  const made = await call('POST', '/auth/register/password', { username: 'sam', password: PASSWORD });
  const token = made.token;
  const key = await authenticator();
  const add = await call('POST', '/auth/passkey/options', {}, token);
  assert.equal((await call('POST', '/auth/passkey/add', { challengeId: add.challengeId, credential: await key.create(add.challenge), name: 'iPad' }, token)).status, 200);
  assert.equal((await call('GET', '/auth/me', undefined, token)).passkeys.length, 1);
  const again = await call('POST', '/auth/passkey/options', {}, token);
  assert.deepEqual(again.exclude, [key.id]);

  const onlyKey = await call('POST', '/auth/register/options', { username: 'kay' });
  const kay = await call('POST', '/auth/register/passkey', { username: 'kay', challengeId: onlyKey.challengeId, credential: await key.create(onlyKey.challenge) });
  assert.equal((await call('POST', '/auth/passkey/remove', { id: key.id }, kay.token)).status, 400, 'last way in');
  const set = await call('POST', '/auth/password/set', { password: PASSWORD }, kay.token);
  assert.match(set.recovery, /-/);
  assert.equal((await call('POST', '/auth/passkey/remove', { id: key.id }, kay.token)).status, 200);
  assert.equal((await call('POST', '/auth/login/password', { username: 'kay', password: PASSWORD })).status, 200);
});

test('a recovery code sets a new password once and ends the old sessions', async () => {
  const { call } = setup();
  const made = await call('POST', '/auth/register/password', { username: 'rue', password: PASSWORD });
  assert.equal((await call('POST', '/auth/recover', { username: 'rue', recovery: 'AAAAA-AAAAA-AAAAA-AAAAA', password: 'a brand new one' })).status, 401);
  const back = await call('POST', '/auth/recover', { username: 'rue', recovery: made.recovery.toLowerCase().replace(/-/g, ' '), password: 'a brand new one' });
  assert.equal(back.status, 200);
  assert.notEqual(back.recovery, made.recovery);
  assert.equal((await call('GET', '/auth/me', undefined, made.token)).status, 401, 'old device signed out');
  assert.equal((await call('POST', '/auth/login/password', { username: 'rue', password: PASSWORD })).status, 401);
  assert.equal((await call('POST', '/auth/login/password', { username: 'rue', password: 'a brand new one' })).status, 200);
  assert.equal((await call('POST', '/auth/recover', { username: 'rue', recovery: made.recovery, password: 'another new one!' })).status, 401, 'the code is single use');
});

test('sessions last 30 days after the last visit, can be ended, and sign-out works', async () => {
  const { call, accounts } = setup();
  const one = await call('POST', '/auth/register/password', { username: 'dev', password: PASSWORD, device: 'iPad' });
  const two = await call('POST', '/auth/login/password', { username: 'dev', password: PASSWORD, device: 'Mac' });
  const me = await call('GET', '/auth/me', undefined, one.token);
  const mac = me.sessions.find((s) => s.device === 'Mac');
  assert.equal((await call('POST', '/auth/sessions/revoke', { id: mac.id }, one.token)).status, 200);
  assert.equal((await call('GET', '/auth/me', undefined, two.token)).status, 401);
  // thirty days on, an unused session is gone; a used one is kept
  const store = accounts.get('dev').storage;
  const [key, value] = [...(await store.list({ prefix: 'sess:' }))][0];
  await store.put(key, { ...value, last: Date.now() - 29 * 86400000, expires: Date.now() + 86400000 });
  assert.equal((await call('GET', '/auth/me', undefined, one.token)).status, 200);
  assert.ok((await store.get(key)).expires > Date.now() + 29 * 86400000, 'renewed');
  await store.put(key, { ...(await store.get(key)), expires: Date.now() - 1 });
  assert.equal((await call('GET', '/auth/me', undefined, one.token)).status, 401);
  const three = await call('POST', '/auth/login/password', { username: 'dev', password: PASSWORD });
  await call('POST', '/auth/logout', {}, three.token);
  assert.equal((await call('GET', '/auth/me', undefined, three.token)).status, 401);
});

test('one account cannot reach another account, even with a name swapped in', async () => {
  const { call } = setup();
  const a = await call('POST', '/auth/register/password', { username: 'amy', password: PASSWORD });
  await call('POST', '/auth/register/password', { username: 'ben', password: PASSWORD });
  await call('PUT', '/sync/plan', { id: 'plan-ben-1', name: 'Ben house', base: 0, data: '{"elements":[]}' }, (await call('POST', '/auth/login/password', { username: 'ben', password: PASSWORD })).token);
  const swapped = `ben~${a.token.split('~')[1]}`;
  assert.equal((await call('GET', '/sync/plans', undefined, swapped)).status, 401);
  assert.deepEqual((await call('GET', '/sync/plans', undefined, a.token)).plans, []);
});

test('plans sync with revisions, big plans are split, conflicts return the other copy, deletes leave a marker', async () => {
  const { call } = setup();
  const { token } = await call('POST', '/auth/register/password', { username: 'syn', password: PASSWORD });
  const big = JSON.stringify({ elements: [], filler: 'é'.repeat(1_300_000) });
  const first = await call('PUT', '/sync/plan', { id: 'plan-aaaa', name: 'House', base: 0, data: big }, token);
  assert.equal(first.rev, 1);
  const got = await call('GET', '/sync/plan?id=plan-aaaa', undefined, token);
  assert.equal(got.data, big);
  assert.equal((await call('GET', '/sync/plans', undefined, token)).plans[0].size, big.length);

  const second = await call('PUT', '/sync/plan', { id: 'plan-aaaa', name: 'House 2', base: 1, data: '{"elements":[1]}' }, token);
  assert.equal(second.rev, 2);
  const clash = await call('PUT', '/sync/plan', { id: 'plan-aaaa', name: 'Mine', base: 1, data: '{"elements":[2]}' }, token);
  assert.equal(clash.status, 409);
  assert.equal(clash.rev, 2);
  assert.equal(clash.data, '{"elements":[1]}');
  assert.equal((await call('GET', '/sync/plan?id=plan-aaaa', undefined, token)).data, '{"elements":[1]}', 'smaller plan leaves no old pieces');

  assert.equal((await call('PUT', '/sync/plan', { id: 'plan-bbbb', name: 'x', base: 0, data: 'not json' }, token)).status, 413);
  assert.equal((await call('PUT', '/sync/plan', { id: '../x', name: 'x', base: 0, data: '{}' }, token)).status, 400);

  assert.equal((await call('DELETE', '/sync/plan?id=plan-aaaa&base=1', undefined, token)).status, 409);
  assert.equal((await call('DELETE', '/sync/plan?id=plan-aaaa&base=2', undefined, token)).status, 200);
  const list = (await call('GET', '/sync/plans', undefined, token)).plans;
  assert.equal(list[0].deleted, true);
  assert.equal(list[0].rev, 3);
});

test('deleting the account removes every plan and every device', async () => {
  const { call } = setup();
  const { token } = await call('POST', '/auth/register/password', { username: 'bye', password: PASSWORD });
  await call('PUT', '/sync/plan', { id: 'plan-cccc', name: 'x', base: 0, data: '{"elements":[]}' }, token);
  assert.equal((await call('POST', '/auth/delete', { confirm: 'wrong' }, token)).status, 400);
  assert.equal((await call('POST', '/auth/delete', { confirm: 'bye' }, token)).status, 200);
  assert.equal((await call('GET', '/sync/plans', undefined, token)).status, 401);
  assert.equal((await call('POST', '/auth/register/password', { username: 'bye', password: PASSWORD })).status, 200, 'the name is free again');
});

test('other sites are refused', async () => {
  const { env } = setup();
  const res = await worker.fetch(new Request('https://w.example/auth/login/password', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' }), env);
  assert.equal(res.status, 403);
});

/* ---------- deciding what to send and fetch (the browser side) ---------- */

import { createRequire } from 'node:module';
const Client = createRequire(import.meta.url)('../js/account.js');

test('new plans are sent, empty ones are not, and unknown account plans come down', () => {
  const todo = Client.decide(
    [{ id: 'p1', name: 'My plan', hash: 'a', empty: true }, { id: 'p2', name: 'House', hash: 'b', empty: false }],
    {}, [{ id: 'far', name: 'Cabin', rev: 3, deleted: false }, { id: 'gone', name: 'Old', rev: 4, deleted: true }]);
  assert.deepEqual(todo.map((a) => a.do).sort(), ['pull', 'push']);
  assert.equal(todo.find((a) => a.do === 'push').local, 'p2');
  assert.equal(todo.find((a) => a.do === 'push').base, 0);
  assert.equal(todo.find((a) => a.do === 'pull').local, null);
});

test('a plan changed here is sent, changed there is fetched, changed in both is a conflict', () => {
  const meta = { a: { remote: 'ra', rev: 2, hash: 'h1' }, b: { remote: 'rb', rev: 2, hash: 'h1' }, c: { remote: 'rc', rev: 2, hash: 'h1' }, d: { remote: 'rd', rev: 2, hash: 'h1' } };
  const remote = [2, 2, 3, 3].map((rev, i) => ({ id: `r${'abcd'[i]}`, name: 'x', rev, deleted: false }));
  const local = [{ id: 'a', hash: 'h2' }, { id: 'b', hash: 'h1' }, { id: 'c', hash: 'h1' }, { id: 'd', hash: 'h9' }];
  const todo = Client.decide(local, meta, remote);
  assert.deepEqual(todo.map((a) => `${a.local}:${a.do}`), ['a:push', 'c:pull', 'd:conflict']);
  assert.equal(todo[0].base, 2);
  // sending only: nothing is replaced
  assert.deepEqual(Client.decide(local, meta, remote, { pushOnly: true }).map((a) => `${a.local}:${a.do}`), ['a:push']);
});

test('deleted elsewhere: removed here only if unchanged; a deleted plan here is deleted there', () => {
  const meta = { a: { remote: 'ra', rev: 2, hash: 'h1' }, b: { remote: 'rb', rev: 2, hash: 'h1' }, gone: { remote: 'rg', rev: 5, hash: 'z' } };
  const remote = [{ id: 'ra', rev: 3, deleted: true }, { id: 'rb', rev: 3, deleted: true }, { id: 'rg', rev: 5, deleted: false }];
  const todo = Client.decide([{ id: 'a', hash: 'h1' }, { id: 'b', hash: 'edited' }], meta, remote);
  assert.deepEqual(todo.map((a) => a.do), ['removeLocal', 'push', 'deleteRemote']);
  assert.notEqual(todo[1].remote, 'rb', 'edited plan is kept as a new one');
  assert.equal(todo[2].base, 5);
});

test('fingerprints change when anything changes', () => {
  assert.equal(Client.hash('abc'), Client.hash('abc'));
  assert.notEqual(Client.hash('abc'), Client.hash('abd'));
  assert.notEqual(Client.hash('abc'), Client.hash('acb'));
});

/* ---------- email ---------- */

const codeIn = (message) => message.text.match(/\b(\d{6})\b/)[1];

test('an email address is confirmed with a code, then works as a way to sign in', async () => {
  const { call, sent } = setup();
  const { token } = await call('POST', '/auth/register/password', { username: 'eve', password: PASSWORD });
  assert.equal((await call('POST', '/auth/email/add', { email: 'not an email' }, token)).status, 400);
  assert.equal((await call('POST', '/auth/email/add', { email: 'Eve@Example.com' }, token)).status, 200);
  assert.equal(sent[0].to, 'eve@example.com');
  assert.equal(sent[0].from, 'Floor Plan Sketcher <noreply@yanmife.ca>');
  let me = await call('GET', '/auth/me', undefined, token);
  assert.equal(me.email, null);
  assert.equal(me.pendingEmail, 'eve@example.com');
  assert.equal((await call('POST', '/auth/login/password', { username: 'eve@example.com', password: PASSWORD })).status, 401, 'not usable before it is confirmed');
  assert.equal((await call('POST', '/auth/email/verify', { code: '000000' }, token)).status, 400);
  assert.equal((await call('POST', '/auth/email/verify', { code: codeIn(sent[0]) }, token)).status, 200);
  me = await call('GET', '/auth/me', undefined, token);
  assert.deepEqual(me.email, { address: 'eve@example.com', verified: true });
  const byEmail = await call('POST', '/auth/login/password', { username: 'EVE@example.com', password: PASSWORD });
  assert.equal(byEmail.status, 200);
  assert.equal(byEmail.username, 'eve', 'the account name still works too');
  assert.equal((await call('POST', '/auth/login/password', { username: 'eve', password: PASSWORD })).status, 200);
  assert.equal((await call('POST', '/auth/login/password', { username: 'nobody@example.com', password: PASSWORD })).status, 401);
});

test('a code stops working after five wrong tries, and an address belongs to one account', async () => {
  const { call, sent } = setup();
  const one = await call('POST', '/auth/register/password', { username: 'one', password: PASSWORD });
  const two = await call('POST', '/auth/register/password', { username: 'two', password: PASSWORD });
  await call('POST', '/auth/email/add', { email: 'shared@example.com' }, one.token);
  for (let i = 0; i < 5; i++) await call('POST', '/auth/email/verify', { code: '111111' }, one.token);
  assert.equal((await call('POST', '/auth/email/verify', { code: codeIn(sent[0]) }, one.token)).status, 400, 'locked out of that code');
  await call('POST', '/auth/email/add', { email: 'shared@example.com' }, one.token);
  assert.equal((await call('POST', '/auth/email/verify', { code: codeIn(sent[1]) }, one.token)).status, 200);
  await call('POST', '/auth/email/add', { email: 'shared@example.com' }, two.token);
  assert.equal((await call('POST', '/auth/email/verify', { code: codeIn(sent[2]) }, two.token)).status, 409);
  // no more than three emails an hour
  const three = await call('POST', '/auth/register/password', { username: 'three', password: PASSWORD });
  for (let i = 0; i < 3; i++) assert.equal((await call('POST', '/auth/email/add', { email: `x${i}@example.com` }, three.token)).status, 200);
  assert.equal((await call('POST', '/auth/email/add', { email: 'x9@example.com' }, three.token)).status, 429);
});

test('forgot password: a code by email sets a new password, once, and signs out other devices', async () => {
  const { call, sent } = setup();
  const made = await call('POST', '/auth/register/password', { username: 'fay', password: PASSWORD });
  await call('POST', '/auth/email/add', { email: 'fay@example.com' }, made.token);
  await call('POST', '/auth/email/verify', { code: codeIn(sent[0]) }, made.token);
  const count = sent.length;
  // an unknown address looks the same and sends nothing
  assert.equal((await call('POST', '/auth/reset/request', { username: 'ghost@example.com' })).status, 200);
  assert.equal(sent.length, count);
  assert.equal((await call('POST', '/auth/reset/request', { username: 'fay@example.com' })).status, 200);
  assert.equal(sent.length, count + 1);
  const code = codeIn(sent[count]);
  assert.equal((await call('POST', '/auth/reset/confirm', { username: 'fay', code: '000000', password: 'a brand new one' })).status, 401);
  const back = await call('POST', '/auth/reset/confirm', { username: 'fay@example.com', code, password: 'a brand new one', device: 'iPad' });
  assert.equal(back.status, 200, JSON.stringify(back));
  assert.equal((await call('GET', '/auth/me', undefined, made.token)).status, 401);
  assert.equal((await call('POST', '/auth/login/password', { username: 'fay', password: 'a brand new one' })).status, 200);
  assert.equal((await call('POST', '/auth/reset/confirm', { username: 'fay', code, password: 'once more please' })).status, 400, 'single use');
});

test('a passkey-only account can add and remove an email, and it can be signed into by email', async () => {
  const { call, sent } = setup();
  const key = await authenticator();
  const opts = await call('POST', '/auth/register/options', { username: 'pky' });
  const made = await call('POST', '/auth/register/passkey', { username: 'pky', challengeId: opts.challengeId, credential: await key.create(opts.challenge) });
  assert.equal((await call('POST', '/auth/email/add', { email: 'pk@example.com' }, made.token)).status, 200);
  await call('POST', '/auth/email/verify', { code: codeIn(sent[0]) }, made.token);
  const step = await call('POST', '/auth/login/options', { username: 'pk@example.com' });
  assert.deepEqual(step.allow, [key.id]);
  assert.equal((await call('POST', '/auth/login/passkey', { username: 'pk@example.com', challengeId: step.challengeId, credential: await key.get(step.challenge) })).status, 200);
  assert.equal((await call('POST', '/auth/email/remove', {}, made.token)).status, 200);
  assert.equal((await call('POST', '/auth/login/password', { username: 'pk@example.com', password: PASSWORD })).status, 401);
});

test('a plan can be emailed only to your own confirmed address', async () => {
  const { call, sent } = setup();
  const { token } = await call('POST', '/auth/register/password', { username: 'pia', password: PASSWORD });
  const file = { name: 'House', filename: 'House.pdf', type: 'application/pdf', content: Buffer.from('%PDF-1.4').toString('base64') };
  assert.equal((await call('POST', '/auth/email/send', file, token)).status, 400, 'no confirmed address yet');
  await call('POST', '/auth/email/add', { email: 'pia@example.com' }, token);
  await call('POST', '/auth/email/verify', { code: codeIn(sent[0]) }, token);
  assert.equal((await call('POST', '/auth/email/send', { ...file, to: 'someone@else.com' }, token)).status, 200);
  const mail = sent[sent.length - 1];
  assert.equal(mail.to, 'pia@example.com');
  assert.equal(mail.attachments[0].filename, 'House.pdf');
  assert.equal((await call('POST', '/auth/email/send', { ...file, type: 'text/html' }, token)).status, 400);
  assert.equal((await call('POST', '/auth/email/send', { ...file, filename: '../x' }, token)).status, 400);
  assert.equal((await call('POST', '/auth/email/send', { ...file, content: '<script>' }, token)).status, 413);
});

test('without a mail sender set up, email features say so and nothing else breaks', async () => {
  const { call } = setup({ mail: false });
  const { token } = await call('POST', '/auth/register/password', { username: 'nom', password: PASSWORD });
  assert.equal((await call('POST', '/auth/email/add', { email: 'nom@example.com' }, token)).status, 503);
  assert.equal((await call('POST', '/auth/reset/request', { username: 'nom' })).status, 503);
  assert.equal((await call('POST', '/auth/login/password', { username: 'nom', password: PASSWORD })).status, 200);
});

test('deleting an account frees its email address', async () => {
  const { call, sent } = setup();
  const a = await call('POST', '/auth/register/password', { username: 'del', password: PASSWORD });
  await call('POST', '/auth/email/add', { email: 'del@example.com' }, a.token);
  await call('POST', '/auth/email/verify', { code: codeIn(sent[0]) }, a.token);
  await call('POST', '/auth/delete', { confirm: 'del' }, a.token);
  const b = await call('POST', '/auth/register/password', { username: 'new', password: PASSWORD });
  await call('POST', '/auth/email/add', { email: 'del@example.com' }, b.token);
  assert.equal((await call('POST', '/auth/email/verify', { code: codeIn(sent[1]) }, b.token)).status, 200);
});

test('changing RESET_EPOCH wipes an account the next time it is used', async () => {
  const { call, env, accounts } = setup();
  const made = await call('POST', '/auth/register/password', { username: 'fresh1', password: 'a long enough password' });
  assert.equal(made.status, 200);
  env.RESET_EPOCH = 'one';
  const again = await call('POST', '/auth/login/password', { username: 'fresh1', password: 'a long enough password' });
  assert.notEqual(again.status, 200);
  const remade = await call('POST', '/auth/register/password', { username: 'fresh1', password: 'another long password' });
  assert.equal(remade.status, 200);
  env.RESET_EPOCH = 'two';
  const wiped = await call('POST', '/auth/login/password', { username: 'fresh1', password: 'another long password' });
  assert.notEqual(wiped.status, 200);
});

test('nobody can make an account without an invite, and an invite works once', async () => {
  const { call, env, ask } = setup();
  const make = (username, invite) => call('POST', '/auth/register/password', { username, password: PASSWORD, invite });
  assert.equal((await make('nobody', '')).status, 403);
  assert.equal((await make('nobody', 'AAAAA-AAAAA-AAAAA-AAAAA')).status, 403);
  assert.equal((await call('POST', '/auth/register/options', { username: 'nobody', invite: 'wrong' })).status, 403);
  const { code } = await ask('invite');
  assert.equal((await make('friend', code)).role, 'tester');
  assert.equal((await make('another', code)).status, 403, 'used up');
  env.OWNER_CODE = 'OWNER-SETUP-CODE';
  assert.equal((await make('boss', 'owner setup code')).role, 'owner');
  assert.equal((await make('boss2', 'OWNER-SETUP-CODE')).status, 403, 'there is one owner');
});

test('only the owner invites and removes people; removing signs their devices out', async () => {
  const { call, env } = setup();
  env.OWNER_CODE = 'OWNER-SETUP-CODE';
  const boss = await call('POST', '/auth/register/password', { username: 'boss', password: PASSWORD, invite: env.OWNER_CODE });
  const made = await call('POST', '/admin/invite', { note: 'Sam' }, boss.token);
  const sam = await call('POST', '/auth/register/password', { username: 'sam', password: PASSWORD, invite: made.code });
  for (const [method, path, body] of [['POST', '/admin/invite', {}], ['GET', '/admin/members'], ['POST', '/admin/access', { username: 'boss', disabled: true }], ['POST', '/admin/adopt-shared', {}]]) {
    assert.equal((await call(method, path, body, sam.token)).status, 403, path);
    assert.equal((await call(method, path, body)).status, 401, `${path} signed out`);
  }
  assert.equal((await call('GET', '/admin/members', undefined, boss.token)).members.length, 2);
  assert.equal((await call('POST', '/admin/access', { username: 'boss', disabled: true }, boss.token)).status, 400, 'the owner cannot be locked out');
  assert.equal((await call('POST', '/admin/access', { username: 'sam', disabled: true }, boss.token)).status, 200);
  assert.equal((await call('GET', '/sync/plans', undefined, sam.token)).status, 401);
  assert.equal((await call('POST', '/auth/login/password', { username: 'sam', password: PASSWORD })).status, 403);
  await call('POST', '/admin/access', { username: 'sam', disabled: false }, boss.token);
  assert.equal((await call('POST', '/auth/login/password', { username: 'sam', password: PASSWORD })).status, 200);
});

test('an account made before invites has no access', async () => {
  const { call, accounts } = setup();
  const made = await call('POST', '/auth/register/password', { username: 'old', password: PASSWORD });
  const storage = accounts.get('old').storage;
  const { role, ...user } = await storage.get('user');
  await storage.put('user', user);
  assert.equal((await call('GET', '/sync/plans', undefined, made.token)).status, 401);
});

test('shared saving is closed to everyone', async () => {
  const { call } = setup();
  for (const [method, path] of [['GET', '/shared/plans'], ['GET', '/shared/plan?id=p-mine-0001'], ['PUT', '/shared/plan'], ['DELETE', '/shared/plan?id=p-mine-0001']]) {
    assert.equal((await call(method, path, method === 'PUT' ? {} : undefined)).status, 410, path);
  }
  assert.notEqual((await call('POST', '/internal/access', { disabled: true })).status, 200, 'internal paths are not forwarded');
});

test('the owner is given the shared projects under their own ids, without the test copies', async () => {
  const { call, env, accounts } = setup();
  env.OWNER_CODE = 'OWNER-SETUP-CODE';
  env.ADOPT_SKIP = 'p-junk-0001';
  env.ACCOUNT.get('shared/projects');
  const storage = accounts.get('shared/projects').storage;
  for (const id of ['p-mine-0001', 'p-junk-0001']) {
    await storage.put(`plan:${id}`, { id, name: id, rev: 3, updated: 1, size: 15, chunks: 1, deleted: false });
    await storage.put(`data:${id}:0`, '{"elements":[]}');
  }
  const boss = await call('POST', '/auth/register/password', { username: 'boss', password: PASSWORD, invite: env.OWNER_CODE });
  assert.equal((await call('POST', '/admin/adopt-shared', {}, boss.token)).copied, 1);
  assert.equal((await call('POST', '/admin/adopt-shared', {}, boss.token)).copied, 0, 'once');
  const got = await call('GET', '/sync/plan?id=p-mine-0001', undefined, boss.token);
  assert.deepStrictEqual([got.rev, got.data], [3, '{"elements":[]}']);
  assert.equal(storage.map.size >= 4, true, 'the originals stay');
});

test('the shared AI answers members only', async () => {
  const { call } = setup();
  assert.equal((await call('POST', '/', { image: 'x' })).status, 401);
  const sam = await call('POST', '/auth/register/password', { username: 'sam', password: PASSWORD });
  assert.notEqual((await call('POST', '/', { image: 'x' }, sam.token)).status, 401);
});

