/* Signing in, passkeys, and deciding what to send or fetch when plans are kept in an account.
   The session token stays in this browser only (not a cookie: Safari blocks those across sites). */
(function (root) {
  'use strict';

  const SERVER = 'https://floor-plan-ai.yanmife.workers.dev';
  const SESSION = 'floorplan.account.v1', META = 'floorplan.sync.v1';

  /* ---------- plain encoding helpers ---------- */

  const b64u = {
    enc: (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (text) => Uint8Array.from(atob(String(text).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
  };

  /* A short fingerprint, to tell whether a plan changed since it was last sent. */
  function hash(text) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  const newId = () => `p-${b64u.enc(crypto.getRandomValues(new Uint8Array(12)))}`;

  /* ---------- what to do with each plan ---------- */

  /* local:  [{ id, name, hash, empty }]
     meta:   { [localId]: { remote, rev, hash } }  what was last agreed with the account
     remote: [{ id, name, rev, deleted }]          what the account holds now
     Nothing is ever dropped without a copy: a plan changed in two places is kept in both. */
  function decide(local, meta, remote, { pushOnly = false } = {}) {
    const actions = [];
    const held = new Map(remote.map((r) => [r.id, r]));
    const taken = new Set();
    for (const item of local) {
      const known = meta[item.id];
      const there = known && held.get(known.remote);
      // brought back after being deleted: it carries on as the same plan online
      if (known && known.revive) {
        taken.add(known.remote);
        actions.push({ do: 'push', local: item.id, remote: known.remote, base: there ? there.rev : 0 });
        continue;
      }
      if (!known || !there || there.deleted && item.hash !== known.hash) {
        if (!item.empty) actions.push({ do: 'push', local: item.id, remote: newId(), base: 0 });
        continue;
      }
      taken.add(known.remote);
      if (there.deleted) { if (!pushOnly) actions.push({ do: 'removeLocal', local: item.id }); continue; }
      const edited = item.hash !== known.hash;
      if (there.rev === known.rev) {
        if (edited) actions.push({ do: 'push', local: item.id, remote: known.remote, base: known.rev });
      } else if (!edited) {
        if (!pushOnly) actions.push({ do: 'pull', local: item.id, remote: known.remote });
      } else if (!pushOnly) {
        actions.push({ do: 'conflict', local: item.id, remote: known.remote });
      }
    }
    const ids = new Set(local.map((l) => l.id));
    for (const [id, known] of Object.entries(meta)) {
      if (ids.has(id)) continue;
      taken.add(known.remote);
      const there = held.get(known.remote);
      if (there && !there.deleted) actions.push({ do: 'deleteRemote', remote: known.remote, base: there.rev, forget: id });
      else actions.push({ do: 'forget', forget: id });
    }
    if (!pushOnly) {
      for (const r of remote) if (!r.deleted && !taken.has(r.id)) actions.push({ do: 'pull', local: null, remote: r.id });
    }
    return actions;
  }

  /* A plan someone else shares with this account. `held` is what this device last agreed with them
     ({ rev, hash, role }), `remote` what they hold now, or undefined once it is no longer shared. */
  function decideShared(item, held, remote) {
    if (!remote) return item.hash === held.hash ? 'remove' : 'keep';
    const edited = item.hash !== held.hash;
    // changes made while only allowed to look are never sent, even if editing is allowed later
    if (edited && held.role !== 'edit' && remote.role === 'edit') return 'conflict';
    if (remote.rev === held.rev) return edited && remote.role === 'edit' ? 'push' : 'none';
    if (!edited) return 'pull';
    return 'conflict';
  }

  /* ---------- talking to the server ---------- */

  function create({ storage = root.localStorage, fetcher = (...a) => root.fetch(...a), server = SERVER } = {}) {
    const listeners = [];
    const read = () => { try { return JSON.parse(storage.getItem(SESSION)) || null; } catch { return null; } };
    let session = read();

    const api = {
      server,
      onchange: (fn) => listeners.push(fn),
      user: () => (session ? session.username : null),
      role: () => (session ? session.role || 'tester' : null),
      signedIn: () => !!session,
      passkeys: () => !!(root.PublicKeyCredential && navigator.credentials),
      meta() {
        try { return JSON.parse(storage.getItem(META)) || { owner: null, map: {} }; } catch { return { owner: null, map: {} }; }
      },
      saveMeta: (meta) => storage.setItem(META, JSON.stringify(meta)),

      set(next) {
        session = next;
        if (next) storage.setItem(SESSION, JSON.stringify(next)); else storage.removeItem(SESSION);
        listeners.forEach((fn) => fn(session));
      },

      /* Always answers with { status, ...body }; status 0 means the server could not be reached. */
      async request(method, path, body) {
        const headers = {};
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        if (session && !/^\/auth\/(register|login|recover)/.test(path)) headers.Authorization = `Bearer ${session.token}`;
        let res;
        try {
          res = await fetcher(server + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
        } catch { return { status: 0, error: 'Could not reach the server. Check your connection.' }; }
        const out = await res.json().catch(() => ({}));
        if (res.status === 401 && session && !/^\/auth\/(register|login|recover)/.test(path)) api.set(null);
        return { status: res.status, ...out };
      },

      /* ---------- passkeys ---------- */

      async makePasskey(options, name) {
        const credential = await navigator.credentials.create({ publicKey: {
          challenge: b64u.dec(options.challenge), rp: options.rp,
          user: { id: b64u.dec(options.user.id), name: options.user.name, displayName: options.user.name },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
          excludeCredentials: (options.exclude || []).map((id) => ({ type: 'public-key', id: b64u.dec(id) })),
          timeout: 120000, attestation: 'none',
        } });
        const r = credential.response;
        if (!r.getPublicKey || !r.getAuthenticatorData) throw new Error('This browser cannot make passkeys.');
        return {
          id: b64u.enc(credential.rawId), clientDataJSON: b64u.enc(r.clientDataJSON),
          authenticatorData: b64u.enc(r.getAuthenticatorData()), publicKey: b64u.enc(r.getPublicKey()), name,
        };
      },

      async usePasskey(options) {
        const credential = await navigator.credentials.get({ publicKey: {
          challenge: b64u.dec(options.challenge), rpId: options.rpId, userVerification: 'required', timeout: 120000,
          allowCredentials: options.allow.map((id) => ({ type: 'public-key', id: b64u.dec(id) })),
        } });
        const r = credential.response;
        return {
          id: b64u.enc(credential.rawId), clientDataJSON: b64u.enc(r.clientDataJSON),
          authenticatorData: b64u.enc(r.authenticatorData), signature: b64u.enc(r.signature),
        };
      },
    };

    /* These return { ok, message, recovery }. Face ID being cancelled is not an error to shout about. */
    const kept = (res, extra = {}) => {
      if (res.status === 200 && res.token) { api.set({ token: res.token, username: res.username, role: res.role }); return { ok: true, recovery: res.recovery, ...extra }; }
      return { ok: false, message: res.error || 'That did not work.' };
    };
    const cancelled = (error) => ({ ok: false, message: error && error.name === 'NotAllowedError'
      ? 'Cancelled, or Face ID did not match. Try again.' : (error && error.message) || 'That did not work.' });

    api.signUpWithPasskey = async (username, device, invite) => {
      try {
        const options = await api.request('POST', '/auth/register/options', { username, invite });
        if (options.status !== 200) return { ok: false, message: options.error };
        const made = await api.makePasskey(options);
        return kept(await api.request('POST', '/auth/register/passkey', { username, challengeId: options.challengeId, credential: made, device, invite }));
      } catch (error) { return cancelled(error); }
    };
    api.signUpWithPassword = async (username, password, device, invite) =>
      kept(await api.request('POST', '/auth/register/password', { username, password, device, invite }));
    api.signInWithPasskey = async (username, device) => {
      try {
        const options = await api.request('POST', '/auth/login/options', { username });
        if (options.status !== 200) return { ok: false, message: options.error };
        if (!options.allow.length) return { ok: false, message: 'No passkey found for that name. Check the name, or use the password.' };
        const credential = await api.usePasskey(options);
        return kept(await api.request('POST', '/auth/login/passkey', { username, challengeId: options.challengeId, credential, device }));
      } catch (error) { return cancelled(error); }
    };
    api.signInWithPassword = async (username, password, device) =>
      kept(await api.request('POST', '/auth/login/password', { username, password, device }));
    api.recover = async (username, recovery, password, device) =>
      kept(await api.request('POST', '/auth/recover', { username, recovery, password, device }));
    api.reset = async (username, code, password, device) =>
      kept(await api.request('POST', '/auth/reset/confirm', { username, code, password, device }));
    api.addPasskey = async (name) => {
      try {
        const options = await api.request('POST', '/auth/passkey/options', {});
        if (options.status !== 200) return { ok: false, message: options.error };
        const made = await api.makePasskey(options, name);
        const res = await api.request('POST', '/auth/passkey/add', { challengeId: options.challengeId, credential: made, name });
        return res.status === 200 ? { ok: true } : { ok: false, message: res.error };
      } catch (error) { return cancelled(error); }
    };
    api.signOut = async () => {
      await api.request('POST', '/auth/logout', {});
      api.set(null);
    };
    return api;
  }

  /* A name for this device, shown in the list of signed-in devices. */
  function deviceName(ua = (root.navigator && navigator.userAgent) || '') {
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && root.navigator && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/Android/.test(ua)) return 'Android';
    if (/Macintosh/.test(ua)) return 'Mac';
    if (/Windows/.test(ua)) return 'Windows PC';
    return 'This device';
  }

  const Account = { create, decide, decideShared, hash, newId, deviceName, b64u };
  if (typeof module !== 'undefined' && module.exports) module.exports = Account;
  else root.Account = Account;
})(this);
