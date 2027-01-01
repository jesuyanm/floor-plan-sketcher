/* Separate projects, kept in this browser. The open one lives where the plan has
   always been saved; the others wait in the list until opened again. */
(function (root) {
  'use strict';
  const STORE = 'floorplan.v1', LIST = 'floorplan.projects.v1';

  function read(storage) {
    try {
      const list = JSON.parse(storage.getItem(LIST));
      if (list && Array.isArray(list.items) && list.items.some((p) => p.id === list.current)) return list;
    } catch { /* start a fresh list */ }
    return { current: 'p1', items: [{ id: 'p1', name: 'My plan', updated: Date.now() }] };
  }
  const write = (storage, list) => storage.setItem(LIST, JSON.stringify(list));

  let made = 0;
  function freshId(list) {
    const taken = new Set([...list.items, ...(list.trash || [])].map((p) => p.id));
    let id;
    do { id = `p${Date.now().toString(36)}${(made++).toString(36)}`; } while (taken.has(id));
    return id;
  }

  function create(storage = root.localStorage) {
    const api = {
      list: () => read(storage),
      current() {
        const list = read(storage);
        return list.items.find((p) => p.id === list.current);
      },
      find: (id) => read(storage).items.find((p) => p.id === id),
      /* The open project unless another id is given. The id never changes, so sync and history follow the name. */
      rename(name, id) {
        const list = read(storage);
        const item = list.items.find((p) => p.id === (id || list.current));
        if (!item) return false;
        item.name = name.trim().slice(0, 40) || (id ? item.name : 'My plan');
        write(storage, list);
        return true;
      },
      /* Change the notes kept beside a project (description, folder, archived, who shares it). */
      update(id, patch) {
        const list = read(storage);
        const item = list.items.find((p) => p.id === id);
        if (!item) return false;
        for (const [key, value] of Object.entries(patch)) {
          if (value === null || value === undefined) delete item[key]; else item[key] = value;
        }
        write(storage, list);
        return true;
      },
      /* Put the open plan away and bring out another. `id` null starts a new one
         holding `fresh`. Throws, changing nothing, if there is no room to save. */
      open(id, name, fresh) {
        const list = read(storage);
        const leaving = list.items.find((p) => p.id === list.current);
        let arriving = list.items.find((p) => p.id === id);
        if (arriving === leaving) return;
        if (!arriving) {
          arriving = { id: freshId(list), name: name.trim().slice(0, 40) || 'New plan', data: fresh };
          list.items.push(arriving);
        }
        leaving.data = storage.getItem(STORE);
        leaving.updated = Date.now();
        write(storage, list); // both plans are safe in the list before the open one is replaced
        storage.setItem(STORE, arriving.data || '');
        delete arriving.data;
        list.current = arriving.id;
        write(storage, list);
      },
      /* Keep another project without opening it. Throws if there is no room. */
      add(name, data, extra = {}) {
        const list = read(storage);
        const id = freshId(list);
        list.items.push({ ...extra, id, name: name.trim().slice(0, 40) || 'Restored plan', data, updated: Date.now() });
        write(storage, list);
        return id;
      },
      /* Replace a project that is not open with a newer copy. Throws if there is no room. */
      replace(id, name, data) {
        const list = read(storage);
        const item = list.items.find((p) => p.id === id);
        if (!item || id === list.current) return false;
        item.name = name.trim().slice(0, 40) || item.name;
        item.data = data;
        item.updated = Date.now();
        write(storage, list);
        return true;
      },
      /* Delete a project. If it is the open one, the most recently used other project opens in its place,
         or, when it was the only one, a blank plan takes over. Returns 'switched' or 'reset' for the open one. */
      remove(id) {
        const list = read(storage);
        if (id !== list.current) {
          list.items = list.items.filter((p) => p.id !== id);
          write(storage, list);
          return 'removed';
        }
        const others = list.items.filter((p) => p.id !== id).sort((a, b) => (b.updated || 0) - (a.updated || 0));
        if (!others.length) {
          storage.removeItem(STORE);
          const blank = freshId(list); // never the id of the one just deleted
          list.items = [{ id: blank, name: 'My plan', updated: Date.now() }]; list.current = blank;
          write(storage, list);
          return 'reset';
        }
        const next = others[0];
        storage.setItem(STORE, next.data || '');
        list.items = list.items.filter((p) => p.id !== id).map((p) => (p === next ? (({ data, ...rest }) => rest)(p) : p));
        list.current = next.id;
        write(storage, list);
        return 'switched';
      },
      /* Like remove, but what is deleted can be brought back for a month. */
      trash(id, extra = {}) {
        const before = read(storage);
        const item = before.items.find((p) => p.id === id);
        if (!item) return '';
        const kept = { ...item, ...extra, data: id === before.current ? storage.getItem(STORE) : item.data, trashed: Date.now() };
        // written first: if there is no room, nothing has been deleted
        write(storage, { ...before, trash: [kept, ...(before.trash || [])] });
        return api.remove(id);
      },
      trashed: () => read(storage).trash || [],
      untrash(id) {
        const list = read(storage);
        const item = (list.trash || []).find((p) => p.id === id);
        if (!item) return null;
        const { trashed, ...back } = item;
        list.trash = list.trash.filter((p) => p !== item);
        list.items.push(back);
        write(storage, list);
        return back;
      },
      /* Gone for good: one project, or all that have been deleted longer than `days`. */
      purge(id, days = 30) {
        const list = read(storage);
        const gone = (list.trash || []).filter((p) => (id ? p.id === id : Date.now() - p.trashed > days * 86400000));
        if (!gone.length) return [];
        list.trash = list.trash.filter((p) => !gone.includes(p));
        write(storage, list);
        return gone;
      },
      /* Settle two versions of one project. The first keeps its id, name, sharing and place online; with `second` it
         takes the other's drawing. What is not kept goes to Recently deleted. Returns true when the open drawing changed. */
      settle(firstId, secondId, second, extra = {}) {
        const list = read(storage);
        const first = list.items.find((p) => p.id === firstId), other = list.items.find((p) => p.id === secondId);
        if (!first || !other) return false;
        const data = (p) => (p.id === list.current ? storage.getItem(STORE) : p.data) || '';
        const theirs = data(other), mine = data(first);
        const drop = second ? { ...first, id: freshId(list), name: `${first.name} (replaced)`.slice(0, 40), data: mine } : { ...other, data: theirs };
        delete drop.conflict; delete drop.shared; delete drop.sharedTo;
        drop.trashed = Date.now();
        Object.assign(drop, second ? {} : extra);
        list.trash = [drop, ...(list.trash || [])];
        list.items = list.items.filter((p) => p !== other);
        const opened = list.current === firstId;
        if (second && !opened) first.data = theirs;
        first.updated = Date.now();
        let changed = second && opened;
        if (list.current === secondId) { // the one being looked at goes: the first takes its place
          storage.setItem(STORE, second ? theirs : mine);
          delete first.data;
          list.current = firstId;
          changed = true;
        }
        write(storage, list); // the dropped version is safe before anything is written over
        if (second && opened) storage.setItem(STORE, theirs);
        return changed;
      },
      /* Empty a project that is not open, keeping its name. */
      clear(id) {
        const list = read(storage);
        const item = list.items.find((p) => p.id === id);
        if (!item || id === list.current) return false;
        item.data = ''; item.updated = Date.now();
        write(storage, list);
        return true;
      },
    };
    return api;
  }

  const Projects = { create };

  if (typeof module !== 'undefined' && module.exports) module.exports = Projects;
  else root.Projects = Projects;
})(this);
