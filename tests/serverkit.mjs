/* The real Worker and its objects, with storage kept in memory. */
import worker from '../worker/worker.mjs';
import { Account, Directory } from '../worker/account.mjs';

export const ORIGIN = 'https://jesuyanm.github.io';
export const PASSWORD = 'correct horse battery';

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

export function setup({ mail = true } = {}) {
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

