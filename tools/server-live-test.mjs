/* Tests the server as Cloudflare really runs it, without touching the real one.
   It deploys a second, temporary copy of the Worker (its own name, its own empty storage, a random owner code),
   makes throwaway accounts with made-up plans, tries the things that must work and the things that must be
   refused, and deletes the copy.

     node tools/server-live-test.mjs          needs `npx wrangler login` done once
     node tools/server-live-test.mjs --keep   leave the copy up, to look into a failure */
import { execSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { webcrypto as crypto } from 'node:crypto';

const NAME = 'floor-plan-ai-test';
const folder = fileURLToPath(new URL('../worker/', import.meta.url));
const config = 'wrangler.test.toml';
const real = readFileSync(`${folder}wrangler.toml`, 'utf8');
const ORIGIN = /ALLOWED_ORIGIN = "([^"]+)"/.exec(real)[1];
const RP = new URL(ORIGIN).hostname;

const wrangler = (args, input) => {
  const res = spawnSync('npx', ['wrangler', ...args, '-c', config], { cwd: folder, input, encoding: 'utf8', shell: true });
  if (res.status !== 0) throw new Error(`wrangler ${args[0]} failed:\n${res.stdout}\n${res.stderr}`);
  return res.stdout + res.stderr;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
const random = (n) => b64u(crypto.getRandomValues(new Uint8Array(n)));

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${ok || !detail ? '' : `  (${detail})`}`);
};

let base = '';
async function call(method, path, body, token, { origin = ORIGIN, tries = 4 } = {}) {
  const headers = { Origin: origin };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  // the sign-in limit is the real one: wait it out
  if (res.status === 429 && /Too many tries\. Wait a minute/.test(out.error || '') && tries > 0) {
    console.log('      (sign-in rate limit reached, as it should be; waiting a minute)');
    await wait(62000);
    return call(method, path, body, token, { origin, tries: tries - 1 });
  }
  return { status: res.status, ...out };
}

/* A software passkey, standing in for Face ID. */
async function authenticator() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const id = random(16);
  const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(RP)));
  let counter = 0;
  const data = () => {
    const out = new Uint8Array(37);
    out.set(rpHash);
    out[32] = 0x45;
    new DataView(out.buffer).setUint32(33, counter);
    return out;
  };
  const client = (type, challenge) => new TextEncoder().encode(JSON.stringify({ type, challenge, origin: ORIGIN }));
  const der = (raw) => {
    const part = (x) => { let v = [...x]; while (v.length > 1 && v[0] === 0) v.shift(); if (v[0] & 0x80) v.unshift(0); return [2, v.length, ...v]; };
    const r = part(raw.slice(0, 32)), s = part(raw.slice(32));
    return new Uint8Array([0x30, r.length + s.length, ...r, ...s]);
  };
  return {
    create: async (challenge) => ({ id, clientDataJSON: b64u(client('webauthn.create', challenge)), authenticatorData: b64u(data()), publicKey: b64u(await crypto.subtle.exportKey('spki', pair.publicKey)) }),
    get: async (challenge) => {
      counter += 1;
      const auth = data(), json = client('webauthn.get', challenge);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', json));
      const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new Uint8Array([...auth, ...hash])));
      return { id, clientDataJSON: b64u(json), authenticatorData: b64u(auth), signature: b64u(der(signature)) };
    },
  };
}

async function tests(ownerCode) {
  const password = `Test-${random(18)}`;
  const names = { owner: `t-owner-${random(4).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`, sam: 't-sam-one', eve: 't-eve-two' };
  const register = (username, invite) => call('POST', '/auth/register/password', { username, password, invite, device: 'test' });

  check('another website is refused', (await call('GET', '/sync/plans', undefined, '', { origin: 'https://example.com' })).status === 403);
  check('the old shared storage is closed', (await call('GET', '/shared/plans')).status === 410);
  check('no account without an invite', (await register(names.owner, 'WRONG-CODE')).status === 403);

  const owner = await register(names.owner, ownerCode);
  check('owner account made with the set-up code', owner.status === 200 && owner.role === 'owner', owner.error);
  check('the set-up code works only once', (await register('t-second', ownerCode)).status === 403);

  const invite = async () => (await call('POST', '/admin/invite', { note: 'test' }, owner.token)).code;
  const first = await invite();
  const sam = await register(names.sam, first);
  check('a tester joins with an invite', sam.status === 200 && sam.role === 'tester', sam.error);
  check('an invite works only once', (await register('t-third', first)).status === 403);
  const eve = await register(names.eve, await invite());
  check('a tester cannot invite', (await call('POST', '/admin/invite', { note: 'x' }, sam.token)).status === 403);

  // passkeys, checked by the runtime's own cryptography
  const device = await authenticator();
  const options = await call('POST', '/auth/passkey/options', {}, sam.token);
  const added = await call('POST', '/auth/passkey/add', { challengeId: options.challengeId, credential: await device.create(options.challenge), name: 'test' }, sam.token);
  check('a passkey can be added', added.status === 200, added.error);
  const ask = await call('POST', '/auth/login/options', { username: names.sam });
  const byKey = await call('POST', '/auth/login/passkey', { username: names.sam, challengeId: ask.challengeId, credential: await device.get(ask.challenge), device: 'second' });
  check('and used to sign in', byKey.status === 200 && !!byKey.token, byKey.error);

  const second = await call('POST', '/auth/login/password', { username: names.owner, password, device: 'second' });
  check('a second device signs in', second.status === 200, second.error);

  // plans
  const id = `test-plan-${random(6).replace(/[^A-Za-z0-9]/g, 'x')}`;
  const drawing = (mark, pad = 0) => JSON.stringify({ elements: [], layers: [], mark, pad: 'x'.repeat(pad) });
  const big = drawing('big', 3_200_000);
  check('a 3 MB plan is saved', (await call('PUT', '/sync/plan', { id, name: 'Test house', base: 0, data: big }, owner.token)).status === 200);
  check('and comes back exactly', (await call('GET', `/sync/plan?id=${id}`, undefined, second.token)).data === big);
  check('the second device saves over it', (await call('PUT', '/sync/plan', { id, name: 'Test house', base: 1, data: drawing('second') }, second.token)).status === 200);
  const clash = await call('PUT', '/sync/plan', { id, name: 'Test house', base: 1, data: drawing('first') }, owner.token);
  check('the first device is told, and given the other version', clash.status === 409 && clash.data === drawing('second'), clash.status);
  const versions = (await call('GET', `/sync/versions?id=${id}`, undefined, owner.token)).versions || [];
  check('the earlier drawing is kept as a version', versions.length >= 1 && (await call('GET', `/sync/version?id=${id}&rev=${versions[versions.length - 1].rev}`, undefined, owner.token)).data === big);

  // other accounts
  const blocked = async (token) => Promise.all([
    call('GET', `/sync/plan?id=${id}`, undefined, token),
    call('GET', `/sync/shared/plan?owner=${names.owner}&id=${id}`, undefined, token),
    call('PUT', '/sync/shared/plan', { owner: names.owner, id, base: 2, data: drawing('intruder') }, token),
    call('GET', `/sync/versions?id=${id}`, undefined, token),
    call('GET', `/sync/version?id=${id}&rev=1`, undefined, token),
    call('POST', '/sync/restore', { id }, token),
    call('POST', '/sync/share', { id, username: names.eve, role: 'edit' }, token),
  ]);
  check('another account is refused every way in', (await blocked(eve.token)).every((r) => r.status === 404 || r.status === 400));
  check('a token moved to another name is refused', (await call('GET', `/sync/plan?id=${id}`, undefined, `${names.owner}~${eve.token.split('~')[1]}`)).status === 401);
  for (const path of ['/internal/guest', '/sync/../internal/guest', '/sync/%2e%2e/internal/guest']) {
    const res = await call('POST', path, { op: 'get', by: names.eve, uid: 0, id }, eve.token);
    check(`inside route ${path} is not reachable`, res.status >= 400 && !JSON.stringify(res).includes('"data"'), res.status);
  }

  // sharing
  const share = (role, username = names.sam) => call('POST', '/sync/share', { id, username, role }, owner.token);
  check('shared to look at', (await share('view')).status === 200);
  check('the other account lists it', ((await call('GET', '/sync/shared', undefined, sam.token)).plans || []).some((p) => p.id === id && p.role === 'view'));
  const rev = (await call('GET', `/sync/shared/plan?owner=${names.owner}&id=${id}`, undefined, sam.token)).rev;
  check('view only cannot write', (await call('PUT', '/sync/shared/plan', { owner: names.owner, id, base: rev, data: drawing('viewer'), role: 'edit' }, sam.token)).status === 403);
  await share('edit');
  check('an editor can write', (await call('PUT', '/sync/shared/plan', { owner: names.owner, id, base: rev, data: drawing('editor') }, sam.token)).status === 200);
  check('and the owner sees it', (await call('GET', `/sync/plan?id=${id}`, undefined, owner.token)).data === drawing('editor'));
  await share('none');
  check('access taken back stops at once', (await call('GET', `/sync/shared/plan?owner=${names.owner}&id=${id}`, undefined, sam.token)).status === 404);

  // delete and recover
  const now = (await call('GET', `/sync/plan?id=${id}`, undefined, owner.token)).rev;
  check('deleted', (await call('DELETE', `/sync/plan?id=${id}&base=${now}`, undefined, owner.token)).status === 200);
  check('brought back', (await call('POST', '/sync/restore', { id }, owner.token)).status === 200
    && (await call('GET', `/sync/plan?id=${id}`, undefined, owner.token)).data === drawing('editor'));
  const again = (await call('GET', `/sync/plan?id=${id}`, undefined, owner.token)).rev;
  await call('DELETE', `/sync/plan?id=${id}&base=${again}&forever=1`, undefined, owner.token);
  check('deleted for good', (await call('POST', '/sync/restore', { id }, owner.token)).status === 404);

  // sessions
  await call('POST', '/auth/logout', {}, second.token);
  check('signing out ends that device only', (await call('GET', '/sync/plans', undefined, second.token)).status === 401
    && (await call('GET', '/sync/plans', undefined, owner.token)).status === 200);
  await call('POST', '/admin/access', { username: names.eve, disabled: true }, owner.token);
  check('removing access signs that person out', (await call('GET', '/sync/plans', undefined, eve.token)).status === 401);
  check('and keeps them out', (await call('POST', '/auth/login/password', { username: names.eve, password })).status >= 400);
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await call('POST', '/auth/login/password', { username: names.sam, password: 'not the password' })).status);
  check('wrong passwords lock the account', codes.includes(429) && (await call('POST', '/auth/login/password', { username: names.sam, password })).status === 429, codes.join(' '));
  check('the shared AI needs a member', (await call('POST', '/', { image: 'x' })).status === 401);
}

const ownerCode = random(24);
writeFileSync(`${folder}${config}`, real
  .replace(/^name = .*$/m, `name = "${NAME}"`)
  .replace(/namespace_id = "1(\d+)"/g, 'namespace_id = "9$1"'));
let deployed = false;
try {
  console.log(`Deploying a temporary copy, ${NAME}…`);
  const out = wrangler(['deploy']);
  deployed = true;
  base = /https:\/\/[^\s]+\.workers\.dev/.exec(out)[0];
  wrangler(['secret', 'put', 'OWNER_CODE'], ownerCode);
  for (let i = 0; i < 30; i++) { // a new address takes a little while to answer
    try { if ((await call('GET', '/shared/plans')).status === 410) break; } catch { /* not yet */ }
    await wait(3000);
  }
  await wait(10000); // and the secret to reach it
  await tests(ownerCode);
} catch (error) {
  check('the run finished', false, error.message);
} finally {
  if (deployed && !process.argv.includes('--keep')) {
    try { wrangler(['delete', '--force']); console.log('Temporary copy deleted.'); } catch (error) { console.log(`Could not delete ${NAME}: ${error.message}`); }
  }
  if (!process.argv.includes('--keep')) unlinkSync(`${folder}${config}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
