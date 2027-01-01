/* One Durable Object per account name. It holds the sign-in details, the signed-in
   devices and the synced plans, so a name can only be taken once and every change is
   applied in order. Passkeys are checked here with WebCrypto; no library is needed. */

const enc = new TextEncoder();
const DAY = 86400000;
const SESSION_DAYS = 30;
const MAX_PLANS = 100;
const MAX_PLAN = 8_000_000;
const CHUNK = 500_000;
const MAX_SESSIONS = 20;
const TRASH_DAYS = 30;        // a deleted plan can be brought back for this long
const MAX_VERSIONS = 20;      // earlier copies kept online for each plan
const VERSION_GAP = 15 * 60000;
const MAX_SHARES = 20;        // people one plan can be shared with
const MAX_SHARED_WITH_ME = 200;

export const NAME = /^[a-z0-9_-]{3,32}$/;

/* ---------- small helpers ---------- */

export const b64u = {
  enc: (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (text) => Uint8Array.from(atob(String(text).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
};
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const sha256 = async (data) => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));
const same = (a, b) => a.length === b.length && a.reduce((diff, v, i) => diff | (v ^ b[i]), 0) === 0;
const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

class Refused extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refused(status, message); };

/* Workers allow at most 100,000 rounds. */
async function stretch(secret, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
function recoveryCode() {
  const letters = [...random(20)].map((v) => ALPHABET[v % ALPHABET.length]);
  return [0, 5, 10, 15].map((i) => letters.slice(i, i + 5).join('')).join('-');
}
const cleanCode = (text) => String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/* ---------- email ---------- */

export const EMAIL = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;
const MAX_EMAIL = 120;
const addressKey = async (address) => `email:${b64u.enc(await sha256(address))}`;

/* Two objects of this kind: one for the whole site's verified addresses ('all'), and one that says who may
   use the app at all ('members'). There is no public registration: an account is made only with the owner's
   set-up code (a server secret, usable while there is no owner) or an invite the owner issued. */
const INVITE_DAYS = 14;
const codeHash = async (code) => b64u.enc(await sha256(cleanCode(code)));

/* Changing RESET_EPOCH in wrangler.toml wipes every account, plan and address: each object
   empties itself the next time it is used, so everyone starts fresh. */
async function startFresh(storage, env) {
  const epoch = env && env.RESET_EPOCH;
  if (!epoch || (await storage.get('epoch')) === epoch) return;
  await storage.deleteAll();
  await storage.put('epoch', epoch);
}

export class Directory {
  constructor(state, env) { this.storage = state.storage; this.env = env; }

  async fetch(request) {
    await startFresh(this.storage, this.env);
    const body = await request.json();
    const { op, address, username } = body;
    if (op.startsWith('member:')) return Response.json(await this.members(op.slice(7), body));
    const key = await addressKey(address);
    const held = await this.storage.get(key);
    if (op === 'find') return Response.json({ username: held || null });
    if (op === 'claim') {
      if (held && held !== username) return Response.json({ ok: false });
      await this.storage.put(key, username);
      return Response.json({ ok: true });
    }
    if (op === 'release' && held === username) await this.storage.delete(key);
    return Response.json({ ok: true });
  }

  async members(op, { code, username, note, id, disabled }) {
    const all = async (prefix) => [...(await this.storage.list({ prefix }))];
    const now = Date.now();
    if (op === 'check' || op === 'redeem') {
      const hash = await codeHash(code);
      const owner = (await all('member:')).find(([, m]) => m.role === 'owner');
      const setUp = !owner && this.env && this.env.OWNER_CODE && hash === await codeHash(this.env.OWNER_CODE);
      const invite = setUp ? null : await this.storage.get(`invite:${hash}`);
      if (!setUp && (!invite || invite.expires < now)) return { ok: false };
      const role = setUp ? 'owner' : 'tester';
      if (op === 'redeem') {
        if (invite) await this.storage.delete(`invite:${hash}`);
        await this.storage.put(`member:${username}`, { username, role, joined: now, disabled: false, note: invite ? invite.note : '' });
      }
      return { ok: true, role };
    }
    if (op === 'invite') {
      const fresh = recoveryCode(), hash = await codeHash(fresh), expires = now + INVITE_DAYS * DAY;
      await this.storage.put(`invite:${hash}`, { id: b64u.enc(random(6)), note: String(note || '').slice(0, 40), created: now, expires });
      return { code: fresh, expires };
    }
    if (op === 'cancel') {
      for (const [key, v] of await all('invite:')) if (v.id === id) await this.storage.delete(key);
      return {};
    }
    if (op === 'list') {
      return {
        members: (await all('member:')).map(([, m]) => m).sort((a, b) => a.joined - b.joined),
        invites: (await all('invite:')).map(([, v]) => v).filter((v) => v.expires >= now),
      };
    }
    const member = await this.storage.get(`member:${username}`);
    if (op === 'forget') { await this.storage.delete(`member:${username}`); return {}; }
    if (op !== 'access' || !member || member.role === 'owner') return { ok: false };
    await this.storage.put(`member:${username}`, { ...member, disabled: !!disabled });
    return { ok: true };
  }
}

/* Sending goes through Cloudflare Email Service when it is set up; until then, email features say so. */
async function sendMail(env, message) {
  if (!env.EMAIL || !env.MAIL_FROM) refuse(503, 'Email is not set up yet.');
  try {
    await env.EMAIL.send({ from: env.MAIL_FROM, ...message });
  } catch { refuse(502, 'The email could not be sent. Try again later.'); }
}

const sixDigits = () => String(new Uint32Array(random(4).buffer)[0] % 1000000).padStart(6, '0');

/* ---------- passkey checks ---------- */

function derToRaw(sig) {
  let at = 2;
  if (sig[0] !== 0x30) throw new Error('signature');
  if (sig[1] & 0x80) at = 2 + (sig[1] & 0x7f);
  const part = () => {
    if (sig[at] !== 2) throw new Error('signature');
    const length = sig[at + 1];
    let value = sig.slice(at + 2, at + 2 + length);
    at += 2 + length;
    while (value.length > 32 && value[0] === 0) value = value.slice(1);
    if (value.length > 32) throw new Error('signature');
    const out = new Uint8Array(32);
    out.set(value, 32 - value.length);
    return out;
  };
  const r = part(), s = part();
  return join(r, s);
}

/* The browser's description of what was asked and who asked it. */
function clientData(raw, type, challenge, origin) {
  let data;
  try { data = JSON.parse(new TextDecoder().decode(b64u.dec(raw))); } catch { refuse(400, 'The passkey answer was not readable.'); }
  if (data.type !== type || data.challenge !== challenge || data.origin !== origin || data.crossOrigin) {
    refuse(400, 'The passkey answer did not match.');
  }
}

async function authenticatorData(raw, rpId, needVerified) {
  const data = b64u.dec(raw);
  if (data.length < 37 || !same(data.slice(0, 32), await sha256(rpId))) refuse(400, 'The passkey answer did not match.');
  if (!(data[32] & 1)) refuse(400, 'The passkey was not confirmed.');
  if (needVerified && !(data[32] & 4)) refuse(400, 'Face ID, Touch ID or the passcode was not used.');
  return data;
}

const publicKeyOf = (spki) => crypto.subtle.importKey('spki', b64u.dec(spki), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);

/* ---------- the object ---------- */

export class Account {
  constructor(state, env) {
    this.storage = state.storage;
    this.env = env;
  }

  get origin() { return this.env.ALLOWED_ORIGIN; }
  get rpId() { return new URL(this.origin).hostname; }

  async fetch(request) {
    const url = new URL(request.url);
    const open = url.pathname.startsWith('/shared/'); // the projects everyone shares, which a fresh start leaves alone
    if (!open) await startFresh(this.storage, this.env);
    const op = `${request.method} ${url.pathname}`;
    try {
      const body = ['POST', 'PUT'].includes(request.method) ? await request.json().catch(() => ({})) : {};
      if (typeof body.username === 'string') body.username = body.username.toLowerCase();
      if ('username' in body && !NAME.test(body.username)) refuse(400, 'Use 3 to 32 letters, numbers, dashes or underscores for the name.');
      // reachable only from other objects in this Worker: the public router forwards /auth/, /sync/ and /admin/
      if (url.pathname.startsWith('/internal/')) return Response.json(await this.internal(url.pathname, body));
      const result = open ? await this.shared(op, url) : await this.route(op, body, url, request.headers.get('Authorization') || '');
      return Response.json(result ?? {});
    } catch (error) {
      if (error instanceof Refused) return Response.json({ error: error.message, ...(error.extra || {}) }, { status: error.status });
      return Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 });
    }
  }

  /* The projects saved while the app was shared with everyone. Closed to the outside; kept, and read only so
     that the owner's account can take a copy of them. */
  async shared(op, url) {
    switch (op) {
      case 'GET /shared/plans': return this.plans();
      case 'GET /shared/plan': return this.plan(url.searchParams.get('id'));
      default: return refuse(404, 'Not found.');
    }
  }

  async route(op, body, url, header) {
    switch (op) {
      case 'POST /auth/register/options': return this.registerOptions(body);
      case 'POST /auth/register/passkey': return this.registerPasskey(body);
      case 'POST /auth/register/password': return this.registerPassword(body);
      case 'POST /auth/login/options': return this.loginOptions();
      case 'POST /auth/login/passkey': return this.loginPasskey(body);
      case 'POST /auth/login/password': return this.loginPassword(body);
      case 'POST /auth/recover': return this.recover(body);
      case 'POST /auth/reset/request': return this.resetRequest();
      case 'POST /auth/reset/confirm': return this.resetConfirm(body);
      default: break;
    }
    const session = await this.signedIn(header);
    switch (op) {
      case 'GET /auth/me': return this.me(session);
      case 'GET /auth/check': { const user = await this.mustHave(); return { username: user.username, role: user.role }; }
      case 'POST /admin/invite': await this.mustOwn(); return this.memberOp('invite', body);
      case 'POST /admin/invite/cancel': await this.mustOwn(); return this.memberOp('cancel', body);
      case 'GET /admin/members': await this.mustOwn(); return this.memberOp('list', {});
      case 'POST /admin/access': return this.access(body);
      case 'POST /admin/adopt-shared': return this.adoptShared();
      case 'POST /auth/logout': await this.storage.delete(`sess:${session.key}`); return {};
      case 'POST /auth/sessions/revoke': return this.revoke(body, session);
      case 'POST /auth/passkey/options': return this.passkeyOptions();
      case 'POST /auth/passkey/add': return this.passkeyAdd(body);
      case 'POST /auth/passkey/remove': return this.passkeyRemove(body);
      case 'POST /auth/password/set': return this.passwordSet(body);
      case 'POST /auth/email/add': return this.emailAdd(body);
      case 'POST /auth/email/verify': return this.emailVerify(body);
      case 'POST /auth/email/remove': return this.emailRemove();
      case 'POST /auth/email/send': return this.emailPlan(body);
      case 'POST /auth/delete': return this.deleteAccount(body);
      case 'GET /sync/plans': return this.plans();
      case 'GET /sync/plan': return this.plan(url.searchParams.get('id'));
      case 'PUT /sync/plan': return this.putPlan(body);
      case 'DELETE /sync/plan': return this.deletePlan(url.searchParams.get('id'), Number(url.searchParams.get('base')) || 0, url.searchParams.get('forever') === '1');
      case 'POST /sync/restore': return this.restorePlan(body.id);
      case 'GET /sync/versions': return this.versions(url.searchParams.get('id'));
      case 'GET /sync/version': return this.version(url.searchParams.get('id'), Number(url.searchParams.get('rev')));
      case 'POST /sync/share': return this.share(body);
      case 'GET /sync/shared': return this.sharedWithMe();
      case 'GET /sync/shared/plan': return this.asGuest('get', { owner: url.searchParams.get('owner'), id: url.searchParams.get('id') });
      case 'PUT /sync/shared/plan': return this.asGuest('put', body);
      case 'POST /sync/shared/leave': return this.asGuest('leave', body);
      default: return refuse(404, 'Not found.');
    }
  }

  /* ---------- the person ---------- */

  async user() { return (await this.storage.get('user')) || null; }

  async mustHave() {
    const user = await this.user();
    return user || refuse(401, 'Sign in again.');
  }

  async challenge(kind) {
    const now = Date.now();
    const old = await this.storage.list({ prefix: 'chal:' });
    for (const [key, value] of old) if (value.expires < now) await this.storage.delete(key);
    const id = b64u.enc(random(12)), challenge = b64u.enc(random(32));
    await this.storage.put(`chal:${id}`, { challenge, kind, expires: now + 5 * 60000 });
    return { id, challenge };
  }

  /* Each challenge works once. */
  async spend(id, kind) {
    const key = `chal:${String(id)}`;
    const held = await this.storage.get(key);
    await this.storage.delete(key);
    if (!held || held.kind !== kind || held.expires < Date.now()) refuse(400, 'That took too long. Try again.');
    return held.challenge;
  }

  /* ---------- who may ---------- */

  mayUse(user) { return !!(user && user.role && !user.disabled); }

  async mustOwn() {
    const user = await this.mustHave();
    if (user.role !== 'owner') refuse(403, 'Only the owner can do that.');
    return user;
  }

  async memberOp(op, body) {
    if (!this.env.DIRECTORY) refuse(503, 'Invites are not set up.');
    const res = await this.env.DIRECTORY.get(this.env.DIRECTORY.idFromName('members')).fetch(new Request('https://directory/', {
      method: 'POST', body: JSON.stringify({ ...body, op: `member:${op}` }),
    }));
    return res.json();
  }

  object(name) { return this.env.ACCOUNT.get(this.env.ACCOUNT.idFromName(name)); }

  async access({ username, disabled }) {
    await this.mustOwn();
    const done = await this.memberOp('access', { username, disabled });
    if (!done.ok) refuse(400, 'That account cannot be changed.');
    await this.object(username).fetch(new Request('https://account/internal/access', { method: 'POST', body: JSON.stringify({ disabled: !!disabled }) }));
    return {};
  }

  /* Removing access signs every device out; the account's plans are kept. */
  async setAccess({ disabled }) {
    const user = await this.user();
    if (!user || user.role === 'owner') return {};
    user.disabled = !!disabled;
    await this.storage.put('user', user);
    if (disabled) for (const [key] of await this.storage.list({ prefix: 'sess:' })) await this.storage.delete(key);
    return {};
  }

  /* Copies what was saved in the shared space into the owner's account, under the same ids and revisions, so a
     device that already holds a copy carries on with it instead of making another. */
  async adoptShared() {
    await this.mustOwn();
    const from = this.object('shared/projects');
    const read = async (path) => (await from.fetch(new Request(`https://account${path}`))).json();
    const skip = new Set(String(this.env.ADOPT_SKIP || '').split(','));
    let copied = 0;
    for (const p of (await read('/shared/plans')).plans || []) {
      if (p.deleted || skip.has(p.id) || (await this.storage.get(`plan:${p.id}`))) continue;
      const got = await read(`/shared/plan?id=${encodeURIComponent(p.id)}`);
      if (typeof got.data !== 'string' || !got.data) continue;
      const pieces = [];
      for (let at = 0; at < got.data.length; at += CHUNK) pieces.push(got.data.slice(at, at + CHUNK));
      for (let i = 0; i < pieces.length; i++) await this.storage.put(`data:${p.id}:${i}`, pieces[i]);
      await this.storage.put(`plan:${p.id}`, { id: p.id, name: got.name, rev: got.rev, updated: got.updated, size: got.data.length, chunks: pieces.length, deleted: false });
      copied += 1;
    }
    return { copied };
  }

  async startSession(device) {
    if (!this.mayUse(await this.user())) refuse(403, 'This account does not have access.');
    const now = Date.now();
    const sessions = [...(await this.storage.list({ prefix: 'sess:' }))];
    sessions.sort((a, b) => a[1].last - b[1].last);
    for (const [key] of sessions.slice(0, Math.max(0, sessions.length - MAX_SESSIONS + 1))) await this.storage.delete(key);
    const user = await this.user();
    const token = `${user.username}~${b64u.enc(random(32))}`;
    const hash = b64u.enc(await sha256(token));
    await this.storage.put(`sess:${hash}`, {
      id: b64u.enc(random(6)), device: String(device || 'A device').slice(0, 40),
      created: now, last: now, expires: now + SESSION_DAYS * DAY,
    });
    return token;
  }

  async signedIn(header) {
    const token = (header.match(/^Bearer (\S+)$/) || [])[1];
    if (!token) refuse(401, 'Sign in again.');
    const key = b64u.enc(await sha256(token));
    const held = await this.storage.get(`sess:${key}`);
    const now = Date.now();
    if (!held || held.expires < now) {
      if (held) await this.storage.delete(`sess:${key}`);
      refuse(401, 'Sign in again.');
    }
    if (!this.mayUse(await this.user())) refuse(401, 'This account does not have access.');
    // stays valid for 30 days after the last visit
    if (now - held.last > 3600000) await this.storage.put(`sess:${key}`, { ...held, last: now, expires: now + SESSION_DAYS * DAY });
    return { key, id: held.id };
  }

  async granted(username, device, extra = {}) {
    const token = await this.startSession(device);
    return { token, username, role: (await this.user()).role, ...extra };
  }

  /* ---------- creating an account ---------- */

  async mustBeFree() {
    if (await this.user()) refuse(409, 'That name is taken. Try another.');
  }

  async mustBeInvited(invite) {
    if (!(await this.memberOp('check', { code: invite })).ok) refuse(403, 'You need an invite to make an account. That code is not valid or has expired.');
  }

  /* Uses the invite up; the name must still be free once it has. */
  async redeem(invite, username) {
    const got = await this.memberOp('redeem', { code: invite, username });
    if (!got.ok) refuse(403, 'You need an invite to make an account. That code is not valid or has expired.');
    await this.mustBeFree();
    return got.role;
  }

  async registerOptions({ username, invite }) {
    await this.mustBeFree();
    await this.mustBeInvited(invite);
    const { id, challenge } = await this.challenge('register');
    return { challengeId: id, challenge, rp: { id: this.rpId, name: 'Floor Plan Sketcher' }, user: { id: b64u.enc(await sha256(`user:${username}`)), name: username } };
  }

  async checkNewPasskey(credential, challenge) {
    const { id, clientDataJSON, authenticatorData: auth, publicKey } = credential || {};
    if (![id, clientDataJSON, auth, publicKey].every((v) => typeof v === 'string')) refuse(400, 'The passkey answer was not readable.');
    clientData(clientDataJSON, 'webauthn.create', challenge, this.origin);
    await authenticatorData(auth, this.rpId, true);
    try { await publicKeyOf(publicKey); } catch { refuse(400, 'This passkey type is not supported.'); }
    return { id, key: publicKey, counter: 0 };
  }

  async registerPasskey({ username, challengeId, credential, device, invite }) {
    await this.mustBeFree();
    const passkey = await this.checkNewPasskey(credential, await this.spend(challengeId, 'register'));
    const role = await this.redeem(invite, username);
    await this.storage.put('user', { role, username, created: Date.now(), pw: null, recovery: null, passkeys: [{ ...passkey, name: String(device || 'Passkey').slice(0, 40), created: Date.now() }], failures: { count: 0, until: 0 } });
    return this.granted(username, device);
  }

  passwordProblem(password) {
    if (typeof password !== 'string' || password.length < 10) return 'Use at least 10 characters.';
    if (password.length > 200) return 'That password is too long.';
    return '';
  }

  async makePassword(password) {
    const salt = random(16);
    return { salt: b64u.enc(salt), hash: b64u.enc(await stretch(password, salt)) };
  }

  async registerPassword({ username, password, device, invite }) {
    const problem = this.passwordProblem(password);
    if (problem) refuse(400, problem);
    await this.mustBeFree();
    const role = await this.redeem(invite, username);
    const recovery = recoveryCode();
    await this.storage.put('user', {
      role, username, created: Date.now(), pw: await this.makePassword(password),
      recovery: b64u.enc(await sha256(cleanCode(recovery))), passkeys: [], failures: { count: 0, until: 0 },
    });
    return this.granted(username, device, { recovery });
  }

  /* ---------- signing in ---------- */

  async loginOptions() {
    const user = await this.user();
    const { id, challenge } = await this.challenge('login');
    return { challengeId: id, challenge, rpId: this.rpId, allow: user ? user.passkeys.map((p) => p.id) : [] };
  }

  async loginPasskey({ challengeId, credential, device }) {
    const user = await this.user();
    const challenge = await this.spend(challengeId, 'login');
    const { id, clientDataJSON, authenticatorData: auth, signature } = credential || {};
    const known = user && user.passkeys.find((p) => p.id === id);
    if (!known || ![clientDataJSON, auth, signature].every((v) => typeof v === 'string')) refuse(401, 'That passkey is not on this account.');
    clientData(clientDataJSON, 'webauthn.get', challenge, this.origin);
    const data = await authenticatorData(auth, this.rpId, true);
    const signed = join(data, await sha256(b64u.dec(clientDataJSON)));
    let good = false;
    try {
      good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await publicKeyOf(known.key), derToRaw(b64u.dec(signature)), signed);
    } catch { good = false; }
    if (!good) refuse(401, 'The passkey did not check out.');
    const counter = new DataView(data.buffer, data.byteOffset + 33, 4).getUint32(0);
    if ((counter || known.counter) && counter <= known.counter) refuse(401, 'This passkey looks copied. Sign in another way.');
    known.counter = counter;
    await this.storage.put('user', user);
    return this.granted(user.username, device);
  }

  /* Five wrong tries in a row wait fifteen minutes, whatever the address. */
  async guess(user, test, wrong = 'That name and password do not match.') {
    const now = Date.now();
    if (user.failures.until > now) refuse(429, 'Too many wrong tries. Wait 15 minutes.');
    const right = await test();
    if (right) {
      if (user.failures.count) { user.failures = { count: 0, until: 0 }; await this.storage.put('user', user); }
      return;
    }
    user.failures.count += 1;
    if (user.failures.count >= 5) user.failures = { count: 0, until: now + 15 * 60000 };
    await this.storage.put('user', user);
    refuse(401, wrong);
  }

  async loginPassword({ username, password, device }) {
    const user = await this.user();
    if (!user || !user.pw) {
      await stretch(String(password || ''), random(16)); // takes as long as a real check
      refuse(401, 'That name and password do not match.');
    }
    await this.guess(user, async () => same(b64u.dec(user.pw.hash), await stretch(String(password || ''), b64u.dec(user.pw.salt))));
    return this.granted(username, device);
  }

  async recover({ username, recovery, password, device }) {
    const problem = this.passwordProblem(password);
    if (problem) refuse(400, problem);
    const user = await this.user();
    if (!user || !user.recovery) refuse(401, 'That name and recovery code do not match.');
    await this.guess(user, async () => same(b64u.dec(user.recovery), await sha256(cleanCode(recovery))));
    const fresh = recoveryCode();
    user.pw = await this.makePassword(password);
    user.recovery = b64u.enc(await sha256(cleanCode(fresh)));
    await this.storage.put('user', user);
    // anyone who had the old password is signed out
    for (const [key] of await this.storage.list({ prefix: 'sess:' })) await this.storage.delete(key);
    return this.granted(username, device, { recovery: fresh });
  }

  /* ---------- the signed-in person ---------- */

  async me(session) {
    const user = await this.mustHave();
    const sessions = [...(await this.storage.list({ prefix: 'sess:' }))].map(([key, v]) => ({
      id: v.id, device: v.device, created: v.created, last: v.last, current: key === `sess:${session.key}`,
    })).sort((a, b) => b.last - a.last);
    return {
      username: user.username, role: user.role, hasPassword: !!user.pw, created: user.created,
      email: user.email ? { address: user.email, verified: true } : null,
      pendingEmail: user.pending ? user.pending.address : null,
      passkeys: user.passkeys.map((p) => ({ id: p.id, name: p.name, created: p.created })), sessions,
    };
  }

  async revoke({ id }, session) {
    for (const [key, value] of await this.storage.list({ prefix: 'sess:' })) {
      if (value.id === id && key !== `sess:${session.key}`) await this.storage.delete(key);
    }
    return {};
  }

  async passkeyOptions() {
    const user = await this.mustHave();
    const { id, challenge } = await this.challenge('add');
    return {
      challengeId: id, challenge, rp: { id: this.rpId, name: 'Floor Plan Sketcher' },
      user: { id: b64u.enc(await sha256(`user:${user.username}`)), name: user.username }, exclude: user.passkeys.map((p) => p.id),
    };
  }

  async passkeyAdd({ challengeId, credential, name }) {
    const user = await this.mustHave();
    const passkey = await this.checkNewPasskey(credential, await this.spend(challengeId, 'add'));
    if (user.passkeys.some((p) => p.id === passkey.id)) refuse(409, 'That passkey is already added.');
    if (user.passkeys.length >= 10) refuse(400, 'There are already 10 passkeys.');
    user.passkeys.push({ ...passkey, name: String(name || 'Passkey').slice(0, 40), created: Date.now() });
    await this.storage.put('user', user);
    return {};
  }

  async passkeyRemove({ id }) {
    const user = await this.mustHave();
    if (!user.pw && user.passkeys.length <= 1) refuse(400, 'Add a password or another passkey first, or you could not sign in again.');
    user.passkeys = user.passkeys.filter((p) => p.id !== id);
    await this.storage.put('user', user);
    return {};
  }

  async passwordSet({ password }) {
    const problem = this.passwordProblem(password);
    if (problem) refuse(400, problem);
    const user = await this.mustHave();
    user.pw = await this.makePassword(password);
    const out = {};
    if (!user.recovery) {
      out.recovery = recoveryCode();
      user.recovery = b64u.enc(await sha256(cleanCode(out.recovery)));
    }
    await this.storage.put('user', user);
    return out;
  }

  async deleteAccount({ confirm }) {
    const user = await this.mustHave();
    if (confirm !== user.username) refuse(400, 'Type your account name to confirm.');
    if (user.email) await this.directory('release', user.email, user.username);
    await this.memberOp('forget', { username: user.username });
    for (const meta of await this.records()) await this.unshareAll(meta);
    await this.storage.deleteAll();
    return {};
  }

  /* ---------- email ---------- */

  async directory(op, address, username) {
    const res = await this.env.DIRECTORY.get(this.env.DIRECTORY.idFromName('all')).fetch(new Request('https://directory/', {
      method: 'POST', body: JSON.stringify({ op, address, username }),
    }));
    return res.json();
  }

  /* No more than three codes an hour per account, so this cannot be used to flood an inbox. */
  async allowCode(user) {
    const now = Date.now();
    user.sent = (user.sent || []).filter((t) => now - t < 3600000);
    if (user.sent.length >= 3) refuse(429, 'Too many emails. Try again in an hour.');
    user.sent.push(now);
  }

  async makeCode(user, purpose, extra = {}) {
    const code = sixDigits();
    const held = { codeHash: b64u.enc(await sha256(`${purpose}:${user.username}:${code}`)), expires: Date.now() + 15 * 60000, tries: 0, ...extra };
    return { code, held };
  }

  async checkCode(held, purpose, username, code) {
    if (!held || held.expires < Date.now() || held.tries >= 5) refuse(400, 'That code has expired. Ask for a new one.');
    held.tries += 1;
    const right = same(b64u.dec(held.codeHash), await sha256(`${purpose}:${username}:${String(code || '').replace(/\D/g, '')}`));
    return right;
  }

  async emailAdd({ email }) {
    const user = await this.mustHave();
    const address = String(email || '').trim().toLowerCase();
    if (address.length > MAX_EMAIL || !EMAIL.test(address)) refuse(400, 'That does not look like an email address.');
    await this.allowCode(user);
    const { code, held } = await this.makeCode(user, 'verify', { address });
    await sendMail(this.env, {
      to: address, subject: `Your Floor Plan Sketcher code: ${code}`,
      text: `Your code is ${code}. Enter it in the app to confirm this email address for the account "${user.username}". It works for 15 minutes.\n\nIf you did not ask for this, ignore this email.`,
    });
    user.pending = held;
    await this.storage.put('user', user);
    return {};
  }

  async emailVerify({ code }) {
    const user = await this.mustHave();
    const held = user.pending;
    const right = await this.checkCode(held, 'verify', user.username, code);
    if (!right) { await this.storage.put('user', user); refuse(400, 'That code is not right.'); }
    const claim = await this.directory('claim', held.address, user.username);
    if (!claim.ok) { user.pending = null; await this.storage.put('user', user); refuse(409, 'That address is already used by another account.'); }
    if (user.email && user.email !== held.address) await this.directory('release', user.email, user.username);
    user.email = held.address;
    user.pending = null;
    await this.storage.put('user', user);
    return {};
  }

  async emailRemove() {
    const user = await this.mustHave();
    if (!user.pw && !user.passkeys.length) refuse(400, 'Keep a way to sign in first.');
    if (user.email) await this.directory('release', user.email, user.username);
    user.email = null;
    user.pending = null;
    await this.storage.put('user', user);
    return {};
  }

  /* A plan goes only to the account's own confirmed address, so this cannot be used to mail other people. */
  async emailPlan({ name, filename, type, content }) {
    const user = await this.mustHave();
    if (!user.email) refuse(400, 'Add and confirm an email address first.');
    if (typeof content !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(content) || content.length > 7_000_000) refuse(413, 'That file is too big to email.');
    if (!/^[\w .()-]{1,80}$/.test(String(filename))) refuse(400, 'Bad file name.');
    if (!['application/pdf', 'application/json', 'image/svg+xml', 'application/dxf', 'image/png', 'image/jpeg', 'text/csv'].includes(type)) refuse(400, 'That file type cannot be emailed.');
    const now = Date.now();
    user.mailed = (user.mailed || []).filter((t) => now - t < 3600000);
    if (user.mailed.length >= 10) refuse(429, 'Too many emails. Try again in an hour.');
    user.mailed.push(now);
    await sendMail(this.env, {
      to: user.email, subject: `Floor plan: ${String(name || 'My plan').slice(0, 40)}`,
      text: 'Your floor plan is attached.',
      attachments: [{ content, filename, type, disposition: 'attachment' }],
    });
    await this.storage.put('user', user);
    return {};
  }

  /* Forgot password: a code goes to the confirmed address. The answer is the same whether or not one exists. */
  async resetRequest() {
    const user = await this.user();
    if (user && user.email) {
      try {
        await this.allowCode(user);
        const { code, held } = await this.makeCode(user, 'reset');
        await sendMail(this.env, {
          to: user.email, subject: `Your Floor Plan Sketcher reset code: ${code}`,
          text: `Your code to set a new password for "${user.username}" is ${code}. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email. Your password has not changed.`,
        });
        user.reset = held;
        await this.storage.put('user', user);
      } catch (error) {
        if (error instanceof Refused && error.status === 503) throw error;
      }
    } else if (!this.env.EMAIL || !this.env.MAIL_FROM) refuse(503, 'Email is not set up yet.');
    return {};
  }

  async resetConfirm({ username, code, password, device }) {
    const problem = this.passwordProblem(password);
    if (problem) refuse(400, problem);
    const user = await this.user();
    if (!user || !user.reset) refuse(400, 'That code is not right or has expired.');
    await this.guess(user, async () => {
      return this.checkCode(user.reset, 'reset', user.username, code);
    }, 'That code is not right.');
    user.reset = null;
    user.pw = await this.makePassword(password);
    const out = {};
    if (!user.recovery) { out.recovery = recoveryCode(); user.recovery = b64u.enc(await sha256(cleanCode(out.recovery))); }
    await this.storage.put('user', user);
    for (const [key] of await this.storage.list({ prefix: 'sess:' })) await this.storage.delete(key);
    return this.granted(username, device, out);
  }

  /* ---------- plans ---------- */

  planKey = (id) => (/^[A-Za-z0-9_-]{6,40}$/.test(String(id)) ? String(id) : refuse(400, 'Bad plan id.'));

  /* Every plan record, letting go of the drawings of those deleted too long ago. */
  async records() {
    const all = [...(await this.storage.list({ prefix: 'plan:' })).values()];
    for (const meta of all) {
      if (meta.deleted && (meta.chunks || (meta.versions || []).length) && Date.now() - meta.updated > TRASH_DAYS * DAY) await this.purge(meta);
    }
    return all;
  }

  async dropChunks(prefix, from, to) {
    for (let i = from; i < to; i++) await this.storage.delete(`${prefix}:${i}`);
  }

  /* The drawing and its earlier copies go for good; a marker stays so other devices learn it was deleted. */
  async purge(meta) {
    await this.dropChunks(`data:${meta.id}`, 0, meta.chunks);
    for (const v of meta.versions || []) await this.dropChunks(`ver:${meta.id}:${v.rev}`, 0, v.chunks);
    await this.unshareAll(meta);
    Object.assign(meta, { size: 0, chunks: 0, versions: [], shares: {}, info: null });
    await this.storage.put(`plan:${meta.id}`, meta);
  }

  async plans() {
    return {
      plans: (await this.records()).map((p) => ({
        id: p.id, name: p.name, rev: p.rev, updated: p.updated, size: p.size, deleted: !!p.deleted, info: p.info || null,
        recoverable: !!p.deleted && p.chunks > 0,
        shares: Object.entries(p.shares || {}).map(([username, s]) => ({ username, role: s.role })),
      })),
    };
  }

  async chunks(prefix, count) {
    const keys = Array.from({ length: count }, (_, i) => `${prefix}:${i}`);
    const found = await this.storage.get(keys);
    return keys.map((k) => found.get(k) || '').join('');
  }

  async record(rawId) {
    const id = this.planKey(rawId);
    return (await this.storage.get(`plan:${id}`)) || refuse(404, 'No such plan.');
  }

  async plan(rawId) {
    const meta = await this.record(rawId);
    const { id, name, rev, updated, size, deleted, info } = meta;
    return { id, name, rev, updated, size, deleted: !!deleted, info: info || null, data: deleted ? '' : await this.chunks(`data:${id}`, meta.chunks) };
  }

  /* The few words kept beside a plan; nothing else is accepted. */
  cleanInfo(info) {
    if (!info || typeof info !== 'object') return null;
    const out = {};
    if (typeof info.about === 'string' && info.about.trim()) out.about = info.about.slice(0, 300);
    if (typeof info.folder === 'string' && info.folder.trim()) out.folder = info.folder.slice(0, 40);
    if (typeof info.family === 'string' && /^[A-Za-z0-9_-]{2,40}$/.test(info.family)) out.family = info.family;
    if (info.archived === true) out.archived = true;
    return Object.keys(out).length ? out : null;
  }

  async room() {
    if ((await this.records()).filter((p) => !p.deleted).length >= MAX_PLANS) refuse(400, `Accounts hold up to ${MAX_PLANS} plans.`);
  }

  /* `by` names a guest who is writing; the owner's own saves have none. */
  async putPlan({ id: rawId, name, base, data, info }, by = '') {
    const id = this.planKey(rawId);
    if (typeof data !== 'string' || data[0] !== '{' || data.length > MAX_PLAN) refuse(413, 'This plan is too big to sync.');
    const meta = await this.storage.get(`plan:${id}`);
    if (meta && meta.rev !== (Number(base) || 0)) {
      const error = new Refused(409, 'This plan changed on another device.');
      error.extra = { rev: meta.rev, name: meta.name, deleted: !!meta.deleted, data: meta.deleted ? '' : await this.chunks(`data:${id}`, meta.chunks) };
      throw error;
    }
    if (!meta || meta.deleted) await this.room();
    // when someone else is about to write over what was last saved, it is always copied first
    const versions = meta ? await this.keepVersion(meta, !!by && meta.by !== by) : { versions: [], kept: 0 };
    const pieces = [];
    for (let at = 0; at < data.length; at += CHUNK) pieces.push(data.slice(at, at + CHUNK));
    const next = {
      id, name: String(name || 'My plan').slice(0, 40), rev: (meta ? meta.rev : 0) + 1,
      updated: Date.now(), size: data.length, chunks: pieces.length, deleted: false,
      info: info === undefined ? (meta && meta.info) || null : this.cleanInfo(info),
      shares: (meta && meta.shares) || {}, by, ...versions,
    };
    const writes = { [`plan:${id}`]: next };
    pieces.forEach((piece, i) => { writes[`data:${id}:${i}`] = piece; });
    await this.storage.put(writes);
    if (meta) await this.dropChunks(`data:${id}`, pieces.length, meta.chunks);
    return { rev: next.rev, updated: next.updated };
  }

  /* Before a drawing is written over, a copy of it is kept, at most one in a quarter of an hour. */
  async keepVersion(meta, always = false) {
    const versions = meta.versions || [], kept = meta.kept || 0;
    if (meta.deleted || !meta.chunks || (!always && Date.now() - kept < VERSION_GAP)) return { versions, kept };
    if (versions.some((v) => v.rev === meta.rev)) return { versions, kept };
    for (let i = 0; i < meta.chunks; i++) await this.storage.put(`ver:${meta.id}:${meta.rev}:${i}`, await this.storage.get(`data:${meta.id}:${i}`));
    const all = [{ rev: meta.rev, name: meta.name, time: meta.updated, size: meta.size, chunks: meta.chunks }, ...versions];
    for (const old of all.slice(MAX_VERSIONS)) await this.dropChunks(`ver:${meta.id}:${old.rev}`, 0, old.chunks);
    return { versions: all.slice(0, MAX_VERSIONS), kept: Date.now() };
  }

  async versions(rawId) {
    const meta = await this.record(rawId);
    return { versions: (meta.versions || []).map(({ rev, name, time, size }) => ({ rev, name, time, size })) };
  }

  async version(rawId, rev) {
    const meta = await this.record(rawId);
    const held = (meta.versions || []).find((v) => v.rev === rev) || refuse(404, 'No such version.');
    return { name: held.name, time: held.time, data: await this.chunks(`ver:${meta.id}:${held.rev}`, held.chunks) };
  }

  /* `forever` removes the drawing now; otherwise it can be brought back for a month. */
  async deletePlan(rawId, base, forever = false) {
    const id = this.planKey(rawId);
    const meta = await this.storage.get(`plan:${id}`);
    if (!meta) return {};
    if (!meta.deleted) {
      if (meta.rev !== base) refuse(409, 'This plan changed on another device.');
      Object.assign(meta, { rev: meta.rev + 1, updated: Date.now(), deleted: true });
      await this.storage.put(`plan:${id}`, meta);
    }
    if (forever) await this.purge(meta);
    return {};
  }

  async restorePlan(rawId) {
    const meta = await this.record(rawId);
    if (!meta.deleted) return { rev: meta.rev };
    if (!meta.chunks) refuse(404, 'That plan is gone for good.');
    await this.room();
    Object.assign(meta, { rev: meta.rev + 1, updated: Date.now(), deleted: false });
    await this.storage.put(`plan:${meta.id}`, meta);
    return { rev: meta.rev };
  }

  /* ---------- sharing ---------- */

  /* Who may open a plan is written on the plan itself, in the account that owns it, and checked there on every
     request. The other account holds only a note of where to ask. */

  async ask(name, path, body = {}) {
    const res = await this.object(name).fetch(new Request(`https://account${path}`, { method: 'POST', body: JSON.stringify(body) }));
    const out = await res.json();
    if (res.ok) return out;
    const error = new Refused(res.status, out.error);
    const { error: _words, ...extra } = out;
    error.extra = extra;
    throw error;
  }

  /* Reached only from other objects in this Worker: the public router forwards /auth/, /sync/ and /admin/. */
  async internal(path, body) {
    if (path === '/internal/access') return this.setAccess(body);
    const user = await this.user();
    if (path === '/internal/who') return this.mayUse(user) ? { uid: user.created } : refuse(404, 'There is no account with that name.');
    const key = `from:${body.owner}:${body.id}`;
    if (path === '/internal/offer') {
      if ((await this.storage.list({ prefix: 'from:' })).size >= MAX_SHARED_WITH_ME) refuse(400, 'That account has too many shared plans.');
      await this.storage.put(key, { owner: body.owner, id: body.id });
      return {};
    }
    if (path === '/internal/withdraw') { await this.storage.delete(key); return {}; }
    if (path !== '/internal/guest') return refuse(404, 'Not found.');
    return this.guest(body);
  }

  /* The owner's side of a request from someone the plan is shared with. */
  async guest({ op, by, uid, id, base, data }) {
    const meta = await this.storage.get(`plan:${this.planKey(id)}`);
    const share = meta && meta.shares && meta.shares[by];
    // the same words whether the plan is missing or simply not theirs, so ids cannot be probed
    if (!share || share.uid !== uid || !this.mayUse(await this.user())) refuse(404, 'No such plan.');
    if (op === 'leave') {
      delete meta.shares[by];
      await this.storage.put(`plan:${meta.id}`, meta);
      return {};
    }
    if (meta.deleted) refuse(404, 'No such plan.');
    const about = { name: meta.name, rev: meta.rev, updated: meta.updated, size: meta.size, role: share.role };
    if (op === 'info') return about;
    if (op === 'get') return { ...about, data: await this.chunks(`data:${meta.id}`, meta.chunks) };
    if (share.role !== 'edit') refuse(403, 'This plan is shared with you to look at only.');
    // an editor changes the drawing; the name, the details and who sees it stay the owner's
    return this.putPlan({ id: meta.id, name: meta.name, base, data }, by);
  }

  async share({ id: rawId, username, role }) {
    const me = await this.mustHave();
    const meta = await this.record(rawId);
    if (!username || username === me.username) refuse(400, 'Give the account name of the person to share with.');
    if (!['view', 'edit', 'none'].includes(role)) refuse(400, 'Choose view, edit or none.');
    meta.shares = meta.shares || {};
    const note = { owner: me.username, id: meta.id };
    if (role === 'none') {
      delete meta.shares[username];
      await this.storage.put(`plan:${meta.id}`, meta);
      await this.ask(username, '/internal/withdraw', note);
      return {};
    }
    if (meta.deleted) refuse(404, 'No such plan.');
    if (!meta.shares[username] && Object.keys(meta.shares).length >= MAX_SHARES) refuse(400, `A plan can be shared with up to ${MAX_SHARES} people.`);
    const { uid } = await this.ask(username, '/internal/who');
    await this.ask(username, '/internal/offer', note);
    meta.shares[username] = { role, uid };
    await this.storage.put(`plan:${meta.id}`, meta);
    return {};
  }

  async unshareAll(meta) {
    const me = await this.user();
    for (const name of Object.keys(meta.shares || {})) {
      if (me) await this.ask(name, '/internal/withdraw', { owner: me.username, id: meta.id });
    }
  }

  async asGuest(op, { owner: rawOwner, id: rawId, base, data }) {
    const me = await this.mustHave();
    const owner = String(rawOwner || '').toLowerCase();
    if (!NAME.test(owner) || owner === me.username) refuse(404, 'No such plan.');
    const id = this.planKey(rawId);
    const out = await this.ask(owner, '/internal/guest', { op, by: me.username, uid: me.created, id, base, data });
    if (op === 'leave') await this.storage.delete(`from:${owner}:${id}`);
    return out;
  }

  async sharedWithMe() {
    const me = await this.mustHave();
    const plans = [];
    for (const [key, { owner, id }] of await this.storage.list({ prefix: 'from:' })) {
      try {
        plans.push({ owner, id, ...(await this.ask(owner, '/internal/guest', { op: 'info', by: me.username, uid: me.created, id })) });
      } catch (error) {
        if (!(error instanceof Refused) || error.status !== 404) throw error;
        await this.storage.delete(key);
      }
    }
    return { plans };
  }
}
