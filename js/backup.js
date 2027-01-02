/* Automatic copies of each plan, kept on this device apart from the plan itself,
   and the one-file copy of every project that can be kept somewhere else. */
(function (root) {
  'use strict';
  const RECENT = 30, DAYS = 30, DAY = 86400000;
  const KIND = 'floor-plan-backup';

  const dayOf = (time) => new Date(time).toDateString();

  /* Which versions of one project to let go: all but the newest RECENT, and
     the newest of each day for DAYS days. */
  function surplus(versions, now = Date.now()) {
    const newest = versions.slice().sort((a, b) => b.time - a.time);
    const days = new Set(), drop = [];
    newest.forEach((v, i) => {
      const day = dayOf(v.time), first = !days.has(day);
      days.add(day);
      if (i >= RECENT && !(first && now - v.time < DAYS * DAY)) drop.push(v.id);
    });
    return drop;
  }

  /* One file holding every project. `projects` is [{name, data}] with data the saved JSON text. */
  const pack = (projects, time = Date.now(), sets = []) => JSON.stringify({ kind: KIND, time,
    projects: projects.filter((p) => p.data).map((p) => ({ name: p.name, plan: JSON.parse(p.data) })), ...(sets.length ? { sets } : {}) });

  /* The person's own library sets in such a file. */
  const setsIn = (data) => (data && data.kind === KIND && Array.isArray(data.sets) ? data.sets.filter((s) => s && s.type === 'set' && typeof s.name === 'string' && Array.isArray(s.own)) : []);

  /* The projects in such a file, or null when the file is something else. */
  function unpack(data) {
    if (!data || data.kind !== KIND || !Array.isArray(data.projects)) return null;
    return data.projects.filter((p) => p && p.plan && Array.isArray(p.plan.elements))
      .map((p) => ({ name: String(p.name || 'Plan').slice(0, 40), plan: p.plan }));
  }

  /* ---------- the store ---------- */

  const wait = (request) => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  function create(factory = root.indexedDB) {
    let opening = null;
    const db = () => {
      if (!factory) return Promise.reject(new Error('no storage'));
      if (!opening) {
        const request = factory.open('floorplan-backups', 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('versions', { keyPath: 'id', autoIncrement: true });
          request.result.createObjectStore('pictures');
        };
        opening = wait(request).catch((error) => { opening = null; throw error; });
      }
      return opening;
    };
    const store = async (name, mode = 'readonly') => (await db()).transaction(name, mode).objectStore(name);

    const list = async () => (await wait((await store('versions')).getAll())).sort((a, b) => b.time - a.time);

    /* Keep this version, unless it is what was kept last. Pictures are kept once
       and shared between versions. */
    async function add(project, name, plan, time = Date.now()) {
      const { images = {}, ...rest } = plan;
      const floors = rest.floors && rest.floors.length ? rest.floors : undefined;
      const body = JSON.stringify({ elements: rest.elements, layers: rest.layers, floors });
      const mine = (await list()).filter((v) => v.project === project);
      if (mine[0] && mine[0].body === body) return false;
      const pictures = await store('pictures', 'readwrite');
      await Promise.all(Object.entries(images).map(([key, src]) => wait(pictures.put(src, key))));
      const versions = await store('versions', 'readwrite');
      const version = { project, name, time, body, count: rest.elements.length + (floors || []).reduce((n, f) => n + (f.elements || []).length, 0),
        json: JSON.stringify(rest), images: Object.keys(images) };
      const id = await wait(versions.add(version));
      const drop = surplus([{ ...version, id }, ...mine], time);
      if (drop.length) {
        const again = await store('versions', 'readwrite');
        await Promise.all(drop.map((old) => wait(again.delete(old))));
        const used = new Set((await list()).flatMap((v) => v.images));
        const loose = await store('pictures', 'readwrite');
        const keys = await wait(loose.getAllKeys());
        const clear = await store('pictures', 'readwrite');
        await Promise.all(keys.filter((k) => !used.has(k)).map((k) => wait(clear.delete(k))));
      }
      return true;
    }

    /* A version as a whole plan again. */
    async function plan(version) {
      const out = { ...JSON.parse(version.json), images: {} };
      const pictures = await store('pictures');
      await Promise.all(version.images.map(async (key) => {
        const src = await wait(pictures.get(key));
        if (src) out.images[key] = src;
      }));
      return out;
    }

    return { add, list, plan };
  }

  const Backup = { create, surplus, pack, unpack, setsIn };

  if (typeof module !== 'undefined' && module.exports) module.exports = Backup;
  else root.Backup = Backup;
})(this);
