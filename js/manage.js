/* The Projects window: find, open, rename, copy, file away, share, go back to an earlier version,
   delete and bring back. It draws what the project store and the account say; app.js does the rest. */
(function (root) {
  'use strict';

  /* ---------- plain parts, testable without a page ---------- */

  /* The words kept beside a plan, in the order the server keeps them, so both sides read them the same. */
  function info(value) {
    if (!value || typeof value !== 'object') return null;
    const out = {};
    if (typeof value.about === 'string' && value.about.trim()) out.about = value.about.slice(0, 300);
    if (typeof value.folder === 'string' && value.folder.trim()) out.folder = value.folder.slice(0, 40);
    if (typeof value.family === 'string' && /^[A-Za-z0-9_-]{2,40}$/.test(value.family)) out.family = value.family;
    if (value.archived === true) out.archived = true;
    return Object.keys(out).length ? out : null;
  }

  const matches = (item, query) => {
    const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    const text = `${item.name} ${(item.info && item.info.about) || ''} ${(item.info && item.info.folder) || ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  };

  /* Projects in the order asked, each alternative design directly under the project it came from. */
  function arrange(items, { query = '', sort = 'recent', archived = false, current = '' } = {}) {
    const when = (p) => (p.id === current ? Infinity : p.updated || 0);
    const order = sort === 'name' ? (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })
      : (a, b) => when(b) - when(a);
    const shown = items.filter((p) => !!(p.info && p.info.archived) === archived && matches(p, query)).sort(order);
    const ids = new Set(shown.map((p) => p.id));
    const parent = (p) => (p.info && p.info.family && p.info.family !== p.id && ids.has(p.info.family) ? p.info.family : '');
    const out = [];
    for (const p of shown.filter((x) => !parent(x))) {
      out.push({ item: p, alternative: false });
      for (const child of shown.filter((x) => parent(x) === p.id)) out.push({ item: child, alternative: true });
    }
    // two alternatives of each other would otherwise never be listed
    const listed = new Set(out.map((row) => row.item.id));
    for (const p of shown) if (!listed.has(p.id)) out.push({ item: p, alternative: false });
    return out;
  }

  /* A little picture of the ground floor's walls and rooms, as SVG path words in a 56 by 44 box. */
  function outline(data) {
    let plan;
    try { plan = typeof data === 'string' ? JSON.parse(data) : data; } catch { return ''; }
    if (!plan) return '';
    const floors = [plan.elements || [], ...(plan.floors || []).map((f) => f.elements || [])];
    const elements = floors.find((f) => f.some((e) => e.type === 'wall' || e.type === 'room')) || [];
    const lines = [];
    for (const e of elements) {
      if (e.type === 'wall' && e.a && e.b) lines.push([e.a, e.b]);
      else if (e.type === 'room' && Array.isArray(e.pts)) lines.push([...e.pts, e.pts[0]]);
    }
    const points = lines.flat().filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
    if (!points.length) return '';
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    const scale = Math.min(52 / (Math.max(...xs) - x || 1), 40 / (Math.max(...ys) - y || 1));
    const left = (56 - (Math.max(...xs) - x) * scale) / 2, top = (44 - (Math.max(...ys) - y) * scale) / 2;
    const at = (p) => `${((p.x - x) * scale + left).toFixed(1)} ${((p.y - y) * scale + top).toFixed(1)}`;
    return lines.slice(0, 400).map((line) => line.map((p, i) => `${i ? 'L' : 'M'}${at(p)}`).join('')).join('');
  }

  /* What differs between two drawings of the same plan, counted across every floor. */
  function differences(a, b) {
    const things = (data) => {
      const out = new Map();
      let plan;
      try { plan = typeof data === 'string' ? JSON.parse(data) : data; } catch { return out; }
      if (!plan) return out;
      const floors = (plan.floors || []).filter((f) => f.id !== plan.floor && Array.isArray(f.elements)).map((f) => f.elements);
      for (const e of [...(plan.elements || []), ...floors.flat()]) out.set(e.id, JSON.stringify(e));
      return out;
    };
    const mine = things(a), theirs = things(b);
    let onlyMine = 0, onlyTheirs = 0, changed = 0;
    for (const [id, text] of mine) { if (!theirs.has(id)) onlyMine++; else if (theirs.get(id) !== text) changed++; }
    for (const id of theirs.keys()) if (!mine.has(id)) onlyTheirs++;
    return { onlyMine, onlyTheirs, changed };
  }

  /* ---------- the window ---------- */

  function create(app) {
    const { $, control, projects, account, backups } = app;
    const view = { query: '', sort: 'recent', archived: false, open: '', panel: '' };
    const pictures = new Map(); // id → { size, path }
    const dated = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

    const button = (text, action, more = {}) => {
      const b = control('button', { type: 'button', textContent: text, ...more });
      b.addEventListener('click', action);
      return b;
    };
    const dataOf = (p) => (p.id === projects.list().current ? app.currentData() : p.data || '');
    const remoteOf = (id) => { const known = account.meta().map[id]; return known ? known.remote : ''; };
    const online = () => account.signedIn();

    function picture(p) {
      const data = dataOf(p);
      let held = pictures.get(p.id);
      if (!held || held.size !== data.length) { held = { size: data.length, path: outline(data) }; pictures.set(p.id, held); }
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 56 44');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', held.path);
      svg.append(path);
      return svg;
    }

    function words(p, current) {
      const parts = [];
      if (p.id === current) parts.push('Open now');
      else if (p.updated) parts.push(`Changed ${dated.format(p.updated)}`);
      if (p.shared) parts.push(`Shared by ${p.shared.owner}, ${p.shared.role === 'edit' ? 'you can edit' : 'view only'}`);
      else if (p.sharedTo) parts.push(`Shared with ${p.sharedTo}`);
      if (p.info && p.info.folder) parts.push(p.info.folder);
      return parts.join(' · ');
    }

    const show = (id, panel = '') => {
      view.open = view.open === id && view.panel === panel ? '' : id;
      view.panel = view.open ? panel : '';
      render();
    };

    function row(p, current, alternative) {
      const li = control('li', { className: alternative ? 'project alternative' : 'project' });
      const head = control('div', { className: 'project-head' });
      const text = control('span', { className: 'project-words' });
      text.append(control('b', { textContent: p.name }), control('small', { textContent: words(p, current) }));
      if (p.info && p.info.about) text.append(control('small', { textContent: p.info.about }));
      const open = control('button', { type: 'button', className: 'project-open', 'aria-label': `Open ${p.name}` });
      open.disabled = p.id === current;
      open.addEventListener('click', () => app.open(p.id));
      open.append(picture(p), text);
      head.append(open, button('More', () => show(p.id), { 'aria-expanded': view.open === p.id, 'aria-label': `More for ${p.name}` }));
      li.append(head);
      if (view.open !== p.id) return li;

      const actions = control('div', { className: 'project-actions' });
      const add = (label, action, more) => actions.append(button(label, action, more));
      const panel = (name) => () => show(p.id, name);
      if (p.shared) {
        add('Make an editable copy', () => copy(p, false));
        add('Export', () => app.exportPlan(p.name, dataOf(p)));
        add('History', panel('history'));
        add('Leave', () => leave(p), { className: 'danger' });
      } else {
        add('Rename', panel('rename'));
        add('Details', panel('details'));
        add('Duplicate', () => copy(p, false));
        add('New alternative', () => copy(p, true), { title: 'A copy kept with this one, to try another design' });
        add('Share', panel('share'));
        add('History', panel('history'));
        add('Export', () => app.exportPlan(p.name, dataOf(p)));
        const archived = !!(p.info && p.info.archived);
        add(archived ? 'Unarchive' : 'Archive', () => { projects.update(p.id, { info: info({ ...p.info, archived: !archived }) }); view.open = ''; done(); });
        add('Empty the drawing', () => app.clear(p));
        add('Delete', () => remove(p), { className: 'danger' });
      }
      li.append(actions);
      if (view.panel) {
        const box = control('div', { className: 'project-panel' });
        li.append(box);
        ({ rename, details, share, history })[view.panel](box, p);
      }
      return li;
    }

    function done() {
      render();
      app.sync();
    }

    function form(box, fields, label, submit) {
      const f = control('form', {});
      for (const field of fields) f.append(field);
      f.append(control('button', { type: 'submit', textContent: label, className: 'primary' }));
      f.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
      box.append(f);
    }
    const field = (label, node) => { const l = control('label', { textContent: label }); l.append(node); return l; };

    function rename(box, p) {
      const name = control('input', { type: 'text', value: p.name, maxLength: 40 });
      form(box, [field('Name', name)], 'Rename', () => {
        projects.rename(name.value, p.id);
        view.open = '';
        app.renamed();
        done();
      });
    }

    function details(box, p) {
      const about = control('input', { type: 'text', value: (p.info && p.info.about) || '', maxLength: 300 });
      const folder = control('input', { type: 'text', value: (p.info && p.info.folder) || '', maxLength: 40 });
      folder.setAttribute('list', 'project-folders');
      form(box, [field('Description', about), field('Folder or house family', folder)], 'Save details', () => {
        projects.update(p.id, { info: info({ ...p.info, about: about.value.trim(), folder: folder.value.trim() }) });
        view.open = '';
        done();
      });
    }

    function copy(p, alternative) {
      const data = dataOf(p);
      const family = (p.info && p.info.family) || p.id;
      const name = `${p.name} (${alternative ? 'alternative' : 'copy'})`.slice(0, 40);
      // a plain copy stands on its own; an alternative stays with the design it came from
      const own = info({ ...(p.shared ? {} : p.info), family: alternative ? family : '', archived: false });
      try {
        projects.add(name, data, own ? { info: own } : {});
      } catch { app.say('There is no room left to keep another project.'); return; }
      view.open = '';
      done();
      app.say(`Made “${name}”. The original is unchanged.`);
    }

    async function share(box, p) {
      if (!online()) { box.append(control('p', { className: 'note', textContent: 'Sign in to share a project.' })); return; }
      const status = control('p', { className: 'note', textContent: 'Looking…' });
      status.setAttribute('role', 'status');
      box.append(status);
      await app.sync();
      const remote = remoteOf(p.id);
      const list = remote ? await account.request('GET', '/sync/plans') : null;
      const plan = list && list.status === 200 && list.plans.find((x) => x.id === remote);
      if (!status.isConnected) return;
      if (!plan) {
        status.textContent = list && list.status === 0 ? 'Offline. Sharing needs a connection.' : 'Draw something first: an empty project is not saved online, so there is nothing to share yet.';
        return;
      }
      status.textContent = plan.shares.length ? 'Shared with:' : 'Only you can see this project.';
      const set = async (username, role) => {
        const res = await account.request('POST', '/sync/share', { id: remote, username, role });
        if (res.status !== 200) { status.textContent = res.error || 'Could not share.'; return; }
        const now = (await account.request('GET', '/sync/plans')).plans;
        const after = now && now.find((x) => x.id === remote);
        if (after) projects.update(p.id, { sharedTo: after.shares.map((s) => s.username).join(', ') || null });
        render();
      };
      const people = control('ul', {});
      for (const s of plan.shares) {
        const li = control('li', {});
        li.append(control('span', { textContent: `${s.username}, ${s.role === 'edit' ? 'can edit' : 'view only'}` }),
          button('Remove', () => set(s.username, 'none'), { 'aria-label': `Stop sharing with ${s.username}` }));
        people.append(li);
      }
      box.append(people);
      const who = control('input', { type: 'text', maxLength: 32, autocapitalize: 'none', autocomplete: 'off', required: true });
      const role = control('select', {});
      role.append(control('option', { value: 'view', textContent: 'View only' }), control('option', { value: 'edit', textContent: 'Can edit' }));
      form(box, [field('Their account name', who), field('They may', role)], 'Share', () => set(who.value.trim().toLowerCase(), role.value));
      box.append(control('p', { className: 'note', textContent: 'To let someone experiment without touching this one, use Duplicate and share the copy.' }));
    }

    async function history(box, p) {
      const rows = control('ul', {});
      const status = control('p', { className: 'note', textContent: 'Looking…' });
      box.append(status, rows);
      const entries = [];
      try {
        for (const v of await backups.list()) if (v.project === p.id) entries.push({ time: v.time, where: 'this device', get: () => backups.plan(v) });
      } catch { /* automatic copies are not available in this browser */ }
      const remote = !p.shared && online() && remoteOf(p.id);
      if (remote) {
        const res = await account.request('GET', `/sync/versions?id=${encodeURIComponent(remote)}`);
        for (const v of res.versions || []) {
          entries.push({ time: v.time, where: 'online', get: async () => JSON.parse((await account.request('GET', `/sync/version?id=${encodeURIComponent(remote)}&rev=${v.rev}`)).data) });
        }
      }
      entries.sort((a, b) => b.time - a.time);
      status.textContent = entries.length ? 'Opening an earlier version makes a copy; this project stays as it is.' : 'No earlier versions yet.';
      for (const v of entries.slice(0, 40)) {
        const li = control('li', {});
        li.append(control('span', { textContent: `${dated.format(v.time)}, ${v.where}` }), button('Copy out', async () => {
          try {
            app.addPlan(`${p.name} (${dated.format(v.time)})`.slice(0, 40), await v.get());
            done();
            app.say('That version is now its own project in the list.');
          } catch { app.say('That version could not be fetched.'); }
        }, { 'aria-label': `Copy out the version of ${dated.format(v.time)}` }));
        rows.append(li);
      }
    }

    function remove(p) {
      if (!root.confirm(`Delete “${p.name}”${online() ? ' from your account, on every device' : ''}? You can bring it back for 30 days.`)) return;
      const was = remoteOf(p.id);
      let result;
      try { result = projects.trash(p.id, was ? { was } : {}); } catch { app.say('There is no room to keep a copy for recovery. Export it first, then delete.'); return; }
      view.open = '';
      if (result === 'removed') { done(); return; }
      app.reload(); // the open project was deleted: another takes its place
    }

    async function leave(p) {
      if (!root.confirm(`Stop seeing “${p.name}”? ${p.shared.owner} keeps it. To see it again they must share it again.`)) return;
      const res = await account.request('POST', '/sync/shared/leave', { owner: p.shared.owner, id: p.shared.remote });
      if (res.status !== 200 && res.status !== 404) { app.say(res.error || 'Could not leave. Try again when online.'); return; }
      view.open = '';
      if (projects.remove(p.id) === 'removed') done(); else app.reload();
    }

    /* Deleted here (kept by this browser) and deleted elsewhere (kept online): one list. */
    function renderTrash() {
      const local = projects.trashed();
      const elsewhere = (app.online() || []).filter((x) => x.deleted && x.recoverable && !local.some((p) => p.was === x.id));
      const rows = [];
      const entry = (name, time, back, gone) => {
        const li = control('li', {});
        li.append(control('span', { textContent: `${name}, deleted ${dated.format(time)}` }),
          button('Restore', back, { 'aria-label': `Restore ${name}` }), button('Delete for good', gone, { className: 'danger', 'aria-label': `Delete ${name} for good` }));
        rows.push(li);
      };
      for (const p of local) {
        entry(p.name, p.trashed, () => {
          projects.untrash(p.id);
          const store = account.meta();
          if (p.was && !store.map[p.id]) { store.map[p.id] = { remote: p.was, hash: '', revive: true }; account.saveMeta(store); }
          done();
        }, async () => {
          if (!root.confirm(`Delete “${p.name}” for good? This cannot be undone.`)) return;
          projects.purge(p.id);
          if (p.was && online()) await account.request('DELETE', `/sync/plan?id=${encodeURIComponent(p.was)}&base=${app.revOf(p.was)}&forever=1`);
          done();
        });
      }
      for (const x of elsewhere) {
        entry(x.name, x.updated, async () => {
          const res = await account.request('POST', '/sync/restore', { id: x.id });
          if (res.status !== 200) app.say(res.error || 'Could not restore it.');
          await app.sync();
          render();
        }, async () => {
          if (!root.confirm(`Delete “${x.name}” for good? This cannot be undone.`)) return;
          await account.request('DELETE', `/sync/plan?id=${encodeURIComponent(x.id)}&base=${x.rev}&forever=1`);
          await app.sync();
          render();
        });
      }
      $('project-trash').replaceChildren(...rows);
      $('project-trash-box').hidden = !rows.length;
      $('project-trash-title').textContent = `Recently deleted (${rows.length})`;
    }

    const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

    /* Each pair of versions waiting for a choice. Whatever is chosen, the one not kept goes to Recently deleted. */
    function renderConflicts(items) {
      const pairs = items.filter((p) => p.conflict && items.some((o) => o.id === p.conflict.of));
      $('project-conflicts-box').hidden = !pairs.length;
      $('project-conflicts').replaceChildren(...pairs.map((other) => {
        const mine = items.find((p) => p.id === other.conflict.of);
        const diff = differences(dataOf(mine), dataOf(other));
        const li = control('li', { className: 'conflict' });
        li.append(control('p', { textContent: `“${mine.name}” was changed in two places. ${diff.changed || diff.onlyMine || diff.onlyTheirs
          ? [diff.changed && `${many(diff.changed, 'item')} changed`,
            diff.onlyMine && `${many(diff.onlyMine, 'item')} only in the first`,
            diff.onlyTheirs && `${many(diff.onlyTheirs, 'item')} only in the second`].filter(Boolean).join(', ') + '.'
          : 'The drawings are the same; only names or details differ.'}` }));
        const pair = control('div', { className: 'conflict-pair' });
        for (const [p, label] of [[mine, mine.name], [other, other.name]]) {
          const side = control('div', {});
          side.append(picture(p), control('small', { textContent: label }),
            button('Open', () => app.open(p.id), { disabled: p.id === projects.list().current, 'aria-label': `Open ${p.name}` }));
          pair.append(side);
        }
        const actions = control('div', { className: 'project-actions' });
        const readOnly = mine.shared && mine.shared.role === 'view'; // changes put into it would be overwritten by the next sync
        actions.append(
          button('Keep both', () => { projects.update(other.id, { conflict: null }); done(); }),
          button('Keep the first', () => app.settle(mine.id, other.id, false)),
          ...(readOnly ? [] : [button('Keep the second', () => app.settle(mine.id, other.id, true))]));
        li.append(pair, actions);
        return li;
      }));
    }

    function renderSharedWithMe(items) {
      const waiting = (app.sharedList() || []).filter((s) => !items.some((p) => p.shared && p.shared.owner === s.owner && p.shared.remote === s.id));
      $('project-shared-box').hidden = !waiting.length;
      $('project-shared').replaceChildren(...waiting.map((s) => {
        const li = control('li', {});
        li.append(control('span', { textContent: `${s.name}, from ${s.owner}, ${s.role === 'edit' ? 'you can edit' : 'view only'}` }),
          button('Open', () => app.openShared(s), { 'aria-label': `Open ${s.name} from ${s.owner}` }));
        return li;
      }));
    }

    function render() {
      const { current, items } = projects.list();
      const archived = items.some((p) => p.info && p.info.archived);
      if (!archived) view.archived = false;
      $('project-archived').hidden = !archived;
      $('project-archived').textContent = view.archived ? 'Back to projects' : 'Show archived';
      $('project-tools').hidden = items.length < 2 && !archived;
      const rows = arrange(items, { ...view, current }).map(({ item, alternative }) => row(item, current, alternative));
      $('project-list').replaceChildren(...(rows.length ? rows : [control('li', { textContent: 'No project matches.' })]));
      $('project-folders').replaceChildren(...[...new Set(items.map((p) => p.info && p.info.folder).filter(Boolean))].map((f) => control('option', { value: f })));
      renderConflicts(items);
      renderSharedWithMe(items);
      renderTrash();
    }

    /* A change arriving from online must not wipe out what is being typed. */
    const refresh = () => {
      const active = document.activeElement;
      if (view.panel && active && $('project-list').contains(active)) return;
      if (view.panel === 'share' || view.panel === 'history') return;
      render();
    };

    $('project-search').addEventListener('input', (e) => { view.query = e.target.value; render(); });
    $('project-sort').addEventListener('change', (e) => { view.sort = e.target.value; render(); });
    $('project-archived').addEventListener('click', () => { view.archived = !view.archived; view.open = ''; view.panel = ''; render(); });

    return { render, refresh, reset() { view.open = ''; view.panel = ''; view.query = ''; $('project-search').value = ''; view.archived = false; } };
  }

  const Manage = { create, arrange, outline, info, differences };
  if (typeof module !== 'undefined' && module.exports) module.exports = Manage;
  else root.Manage = Manage;
})(this);
