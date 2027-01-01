/* Run with: node --test tests/manage.test.js */
const test = require('node:test');
const assert = require('node:assert');
const Manage = require('../js/manage.js');
const Projects = require('../js/projects.js');
const Account = require('../js/account.js');

const memory = () => {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
};

test('projects are searched, sorted, filed, and alternatives sit under their design', () => {
  const items = [
    { id: 'a', name: 'House 10', updated: 1 },
    { id: 'b', name: 'House 2', updated: 3, info: { folder: 'Cottages' } },
    { id: 'c', name: 'Garage idea', updated: 5, info: { family: 'a' } },
    { id: 'd', name: 'Old', updated: 9, info: { archived: true } },
  ];
  const ids = (o) => Manage.arrange(items, o).map((r) => r.item.id);
  assert.deepEqual(ids({}), ['b', 'a', 'c']);
  assert.deepEqual(ids({ sort: 'name' }), ['b', 'a', 'c']);
  assert.deepEqual(ids({ current: 'a' }), ['a', 'c', 'b']);
  assert.deepEqual(ids({ query: 'cottage' }), ['b']);
  assert.deepEqual(ids({ query: 'garage' }), ['c'], 'an alternative whose parent does not match still shows');
  assert.deepEqual(ids({ archived: true }), ['d']);
  const loop = [{ id: 'x', name: 'x', info: { family: 'y' } }, { id: 'y', name: 'y', info: { family: 'x' } }];
  assert.equal(Manage.arrange(loop).length, 2);
});

test('the notes beside a plan are trimmed to what the server keeps', () => {
  assert.equal(Manage.info(undefined), null);
  assert.equal(Manage.info({ about: '  ', archived: false, extra: 'no' }), null);
  assert.deepEqual(Manage.info({ archived: true, folder: 'F', about: 'A', family: '../no' }), { about: 'A', folder: 'F', archived: true });
});

test('a small picture comes from the walls and rooms, and bad data gives none', () => {
  const path = Manage.outline(JSON.stringify({ elements: [{ type: 'wall', a: { x: 0, y: 0 }, b: { x: 10, y: 0 } }, { type: 'room', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }] }] }));
  assert.match(path, /^M2\.0 9\.0L54\.0 9\.0M/);
  assert.equal(Manage.outline('not json'), '');
  assert.equal(Manage.outline('{"elements":[]}'), '');
});

test('deleted projects can be brought back, and the open one leaves another open', () => {
  const storage = memory(), projects = Projects.create(storage);
  storage.setItem('floorplan.v1', 'first drawing');
  const other = projects.add('Other', 'second drawing');
  assert.equal(projects.trash('p1', { was: 'p-remote-1' }), 'switched');
  assert.equal(storage.getItem('floorplan.v1'), 'second drawing');
  assert.deepEqual(projects.trashed().map((p) => [p.id, p.data, p.was]), [['p1', 'first drawing', 'p-remote-1']]);
  assert.equal(projects.untrash('p1').name, 'My plan');
  assert.equal(projects.find('p1').data, 'first drawing');
  assert.equal(projects.current().id, other);
  assert.equal(projects.trashed().length, 0);
});

test('the blank plan after deleting the only one has its own id, and old deletions are let go', () => {
  const storage = memory(), projects = Projects.create(storage);
  storage.setItem('floorplan.v1', 'only drawing');
  assert.equal(projects.trash('p1'), 'reset');
  assert.notEqual(projects.current().id, 'p1');
  assert.equal(projects.purge().length, 0);
  const list = JSON.parse(storage.getItem('floorplan.projects.v1'));
  list.trash[0].trashed = Date.now() - 31 * 86400000;
  storage.setItem('floorplan.projects.v1', JSON.stringify(list));
  assert.equal(projects.purge().length, 1);
  assert.equal(projects.trashed().length, 0);
});

test('nothing is deleted when there is no room to keep it', () => {
  const storage = memory(), projects = Projects.create(storage);
  const id = projects.add('Keep me', 'drawing');
  const set = storage.setItem;
  storage.setItem = () => { throw new Error('full'); };
  assert.throws(() => projects.trash(id));
  storage.setItem = set;
  assert.equal(projects.find(id).data, 'drawing');
});

test('any project can be renamed without changing its id', () => {
  const projects = Projects.create(memory());
  const id = projects.add('Before', 'x');
  projects.rename('After', id);
  assert.equal(projects.find(id).name, 'After');
  projects.rename('   ', id);
  assert.equal(projects.find(id).name, 'After');
});

test('what to do with a plan someone else shares', () => {
  const held = { rev: 2, hash: 'a', role: 'edit' };
  const act = (hash, remote, was = held) => Account.decideShared({ hash }, was, remote);
  assert.equal(act('a', { rev: 2, role: 'edit' }), 'none');
  assert.equal(act('b', { rev: 2, role: 'edit' }), 'push');
  assert.equal(act('b', { rev: 2, role: 'view' }), 'none');
  assert.equal(act('a', { rev: 3, role: 'view' }), 'pull');
  assert.equal(act('b', { rev: 3, role: 'edit' }), 'conflict');
  assert.equal(act('b', { rev: 2, role: 'edit' }, { ...held, role: 'view' }), 'conflict', 'what was changed while only looking is not sent');
  assert.equal(act('a', undefined), 'remove');
  assert.equal(act('b', undefined), 'keep');
});

test('a plan brought back after deleting carries on under the same online id', () => {
  const meta = { p1: { remote: 'p-remote-1', hash: '', revive: true } };
  assert.deepEqual(Account.decide([{ id: 'p1', hash: 'a', empty: false }], meta, [{ id: 'p-remote-1', rev: 4, deleted: true }]),
    [{ do: 'push', local: 'p1', remote: 'p-remote-1', base: 4 }]);
});

test('two versions are compared across floors', () => {
  const plan = (els, floors = []) => JSON.stringify({ elements: els, floor: 'g', floors });
  const a = plan([{ id: 1, x: 1 }, { id: 2 }], [{ id: 'b', elements: [{ id: 3 }] }]);
  const b = plan([{ id: 1, x: 2 }, { id: 4 }], [{ id: 'b', elements: [{ id: 3 }] }]);
  assert.deepEqual(Manage.differences(a, b), { onlyMine: 1, onlyTheirs: 1, changed: 1 });
  assert.deepEqual(Manage.differences(a, a), { onlyMine: 0, onlyTheirs: 0, changed: 0 });
});

test('choosing a version keeps the first project’s id and loses nothing', () => {
  for (const [open, second] of [['first', true], ['first', false], ['second', true], ['second', false], ['neither', true], ['neither', false]]) {
    const storage = memory(), projects = Projects.create(storage);
    storage.setItem('floorplan.v1', 'mine');
    const other = projects.add('Other device', 'theirs', { conflict: { of: 'p1' } });
    const spare = projects.add('Unrelated', 'else');
    if (open === 'second') projects.open(other);
    if (open === 'neither') projects.open(spare);
    projects.settle('p1', other, second);
    const list = projects.list();
    const data = (id) => (id === list.current ? storage.getItem('floorplan.v1') : list.items.find((p) => p.id === id).data);
    assert.equal(data('p1'), second ? 'theirs' : 'mine', `${open} ${second}`);
    assert.ok(!list.items.some((p) => p.id === other));
    assert.deepEqual(projects.trashed().map((p) => p.data), [second ? 'mine' : 'theirs'], `${open} ${second}`);
    assert.equal(data(spare), 'else');
  }
});
