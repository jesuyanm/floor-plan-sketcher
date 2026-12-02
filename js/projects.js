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

  function create(storage = root.localStorage) {
    const api = {
      list: () => read(storage),
      current() {
        const list = read(storage);
        return list.items.find((p) => p.id === list.current);
      },
      rename(name) {
        const list = read(storage);
        list.items.find((p) => p.id === list.current).name = name.trim().slice(0, 40) || 'My plan';
        write(storage, list);
      },
      /* Put the open plan away and bring out another. `id` null starts a new one
         holding `fresh`. Throws, changing nothing, if there is no room to save. */
      open(id, name, fresh) {
        const list = read(storage);
        const leaving = list.items.find((p) => p.id === list.current);
        let arriving = list.items.find((p) => p.id === id);
        if (arriving === leaving) return;
        if (!arriving) {
          arriving = { id: `p${Date.now().toString(36)}`, name: name.trim().slice(0, 40) || 'New plan', data: fresh };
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
      add(name, data) {
        const list = read(storage);
        const id = `p${Date.now().toString(36)}${list.items.length}`;
        list.items.push({ id, name: name.trim().slice(0, 40) || 'Restored plan', data, updated: Date.now() });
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
      /* Only a plan that is not open can be deleted. */
      remove(id) {
        const list = read(storage);
        if (id === list.current) return;
        list.items = list.items.filter((p) => p.id !== id);
        write(storage, list);
      },
    };
    return api;
  }

  const Projects = { create };

  if (typeof module !== 'undefined' && module.exports) module.exports = Projects;
  else root.Projects = Projects;
})(this);
