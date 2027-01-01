/* Run with: node --test tests/sharing.test.mjs. Who may touch which plan, tried the way someone would try:
   by changing ids, names and roles in the requests. */
import test from 'node:test';
import assert from 'node:assert';
import { setup, PASSWORD } from './serverkit.mjs';

const DRAWING = JSON.stringify({ elements: [{ secret: 'ada-drawing' }] });
const ID = 'plan-ada-0001';

async function people() {
  const kit = setup();
  const join = async (username) => (await kit.call('POST', '/auth/register/password', { username, password: PASSWORD })).token;
  const ada = await join('ada'), ben = await join('ben'), eve = await join('eve');
  await kit.call('PUT', '/sync/plan', { id: ID, name: 'Ada house', base: 0, data: DRAWING, info: { about: 'private words' } }, ada);
  return { ...kit, join, ada, ben, eve };
}
const guestGet = (call, token, owner = 'ada', id = ID) => call('GET', `/sync/shared/plan?owner=${owner}&id=${id}`, undefined, token);
const guestPut = (call, token, more = {}) => call('PUT', '/sync/shared/plan', { owner: 'ada', id: ID, base: 1, data: '{"elements":[]}', ...more }, token);

test('a plan is private until it is shared: ids and names in the request open nothing', async () => {
  const { call, ada, eve } = await people();
  for (const res of [
    await call('GET', `/sync/plan?id=${ID}`, undefined, eve),
    await guestGet(call, eve),
    await guestPut(call, eve),
    await call('GET', `/sync/versions?id=${ID}`, undefined, eve),
    await call('GET', `/sync/version?id=${ID}&rev=1`, undefined, eve),
    await call('POST', '/sync/restore', { id: ID }, eve),
    await call('POST', '/sync/share', { id: ID, username: 'eve', role: 'edit' }, eve),
    await call('POST', '/sync/shared/leave', { owner: 'ada', id: ID }, eve),
  ]) {
    assert.equal(res.status, 404);
    assert.ok(!JSON.stringify(res).includes('secret'));
  }
  // deleting by someone else's id does nothing to the real one
  await call('DELETE', `/sync/plan?id=${ID}&base=1&forever=1`, undefined, eve);
  // the same id written into eve's own account is a separate plan
  await call('PUT', '/sync/plan', { id: ID, name: 'Mine', base: 0, data: '{"elements":[]}' }, eve);
  const still = await call('GET', `/sync/plan?id=${ID}`, undefined, ada);
  assert.equal(still.data, DRAWING);
  assert.equal(still.name, 'Ada house');
  assert.deepEqual((await call('GET', '/sync/shared', undefined, eve)).plans, []);
});

test('a token cannot be moved to another account, and the inside routes cannot be called', async () => {
  const { call, eve } = await people();
  const swapped = `ada~${eve.split('~')[1]}`;
  assert.equal((await call('GET', `/sync/plan?id=${ID}`, undefined, swapped)).status, 401);
  assert.equal((await guestGet(call, swapped)).status, 401);
  for (const path of ['/internal/guest', '/sync/../internal/guest', '/sync/%2e%2e/internal/guest', '/auth/../internal/offer']) {
    const res = await call('POST', path, { op: 'get', by: 'eve', uid: 0, id: ID, username: 'ada' }, eve);
    assert.ok(res.status >= 400, path);
    assert.ok(!JSON.stringify(res).includes('secret'), path);
  }
});

test('view only means view only', async () => {
  const { call, ada, ben } = await people();
  assert.equal((await call('POST', '/sync/share', { id: ID, username: 'ben', role: 'view' }, ada)).status, 200);
  const [entry] = (await call('GET', '/sync/shared', undefined, ben)).plans;
  assert.equal(entry.owner, 'ada');
  assert.equal(entry.role, 'view');
  assert.equal((await guestGet(call, ben)).data, DRAWING);
  assert.equal((await guestPut(call, ben)).status, 403);
  assert.equal((await guestPut(call, ben, { role: 'edit', uid: 0, by: 'ada' })).status, 403);
  // not a way into the rest: history, details, sharing and the owner's list stay closed
  assert.equal((await call('GET', `/sync/versions?id=${ID}`, undefined, ben)).status, 404);
  assert.equal((await call('POST', '/sync/share', { id: ID, username: 'eve', role: 'view' }, ben)).status, 404);
  assert.deepEqual((await call('GET', '/sync/plans', undefined, ben)).plans, []);
  assert.ok(!JSON.stringify(await guestGet(call, ben)).includes('private words'));
  assert.equal((await call('GET', `/sync/plan?id=${ID}`, undefined, ada)).rev, 1);
});

test('an editor changes the drawing only, and sees the newer copy on a clash', async () => {
  const { call, ada, ben } = await people();
  await call('POST', '/sync/share', { id: ID, username: 'ben', role: 'edit' }, ada);
  const saved = await guestPut(call, ben, { name: 'Renamed by ben', info: { about: 'x' }, data: '{"elements":[1]}' });
  assert.equal(saved.status, 200);
  const mine = await call('GET', `/sync/plan?id=${ID}`, undefined, ada);
  assert.equal(mine.data, '{"elements":[1]}');
  assert.equal(mine.name, 'Ada house');
  assert.equal(mine.info.about, 'private words');
  const clash = await guestPut(call, ben, { base: 1 });
  assert.equal(clash.status, 409);
  assert.equal(clash.data, '{"elements":[1]}');
  assert.equal(clash.rev, 2);
  assert.equal((await call('GET', '/sync/plans', undefined, ada)).plans[0].shares[0].username, 'ben', 'saving keeps who it is shared with');
});

test('taking access back works at once, and so does leaving, deleting and removing an account', async () => {
  const { call, ada, ben, join } = await people();
  const share = (role, username = 'ben') => call('POST', '/sync/share', { id: ID, username, role }, ada);
  await share('edit');
  await share('none');
  assert.equal((await guestGet(call, ben)).status, 404);
  assert.deepEqual((await call('GET', '/sync/shared', undefined, ben)).plans, []);
  await share('view');
  await call('POST', '/sync/shared/leave', { owner: 'ada', id: ID }, ben);
  assert.equal((await guestGet(call, ben)).status, 404);
  assert.deepEqual((await call('GET', '/sync/plans', undefined, ada)).plans[0].shares, []);
  // a new person who takes a deleted account's name does not inherit what was shared with it
  await share('edit');
  await call('POST', '/auth/delete', { confirm: 'ben' }, ben);
  const other = await join('ben');
  assert.equal((await guestGet(call, other)).status, 404);
  assert.deepEqual((await call('GET', '/sync/shared', undefined, other)).plans, []);
  // a deleted plan cannot be opened by anyone it was shared with
  await share('view', 'eve');
  await share('view');
  await call('DELETE', `/sync/plan?id=${ID}&base=1`, undefined, ada);
  assert.equal((await guestGet(call, other)).status, 404);
  assert.equal((await share('view', 'nobody-here')).status, 404);
  assert.equal((await share('view', 'ada')).status, 400);
});

test('a deleted plan can be brought back for a month, or removed for good', async () => {
  const { call, ada, accounts } = await people();
  await call('DELETE', `/sync/plan?id=${ID}&base=1`, undefined, ada);
  let [entry] = (await call('GET', '/sync/plans', undefined, ada)).plans;
  assert.equal(entry.deleted, true);
  assert.equal(entry.recoverable, true);
  assert.equal((await call('GET', `/sync/plan?id=${ID}`, undefined, ada)).data, '');
  assert.equal((await call('POST', '/sync/restore', { id: ID }, ada)).status, 200);
  assert.equal((await call('GET', `/sync/plan?id=${ID}`, undefined, ada)).data, DRAWING);
  const rev = (await call('GET', `/sync/plan?id=${ID}`, undefined, ada)).rev;
  await call('DELETE', `/sync/plan?id=${ID}&base=${rev}`, undefined, ada);
  // a month later it is let go
  const store = accounts.get('ada').storage;
  await store.put(`plan:${ID}`, { ...(await store.get(`plan:${ID}`)), updated: Date.now() - 31 * 86400000 });
  [entry] = (await call('GET', '/sync/plans', undefined, ada)).plans;
  assert.equal(entry.recoverable, false);
  assert.equal((await call('POST', '/sync/restore', { id: ID }, ada)).status, 404);
  assert.ok(![...store.map.values()].some((v) => JSON.stringify(v).includes('ada-drawing')), 'nothing of the drawing is left');
  await call('PUT', '/sync/plan', { id: 'plan-ada-0002', name: 'x', base: 0, data: DRAWING }, ada);
  await call('DELETE', '/sync/plan?id=plan-ada-0002&base=1&forever=1', undefined, ada);
  assert.ok(![...store.map.values()].some((v) => JSON.stringify(v).includes('ada-drawing')));
});

test('earlier versions are kept, not more often than every quarter hour, and no more than twenty', async () => {
  const { call, ada, accounts } = await people();
  const store = accounts.get('ada').storage;
  let rev = 1;
  const save = async (n) => { rev = (await call('PUT', '/sync/plan', { id: ID, name: 'Ada house', base: rev, data: `{"n":${n}}` }, ada)).rev; };
  const later = async () => store.put(`plan:${ID}`, { ...(await store.get(`plan:${ID}`)), kept: 0 });
  await save(1);
  await save(2);
  let kept = (await call('GET', `/sync/versions?id=${ID}`, undefined, ada)).versions;
  assert.equal(kept.length, 1);
  assert.equal((await call('GET', `/sync/version?id=${ID}&rev=${kept[0].rev}`, undefined, ada)).data, DRAWING);
  for (let n = 3; n < 30; n++) { await later(); await save(n); }
  kept = (await call('GET', `/sync/versions?id=${ID}`, undefined, ada)).versions;
  assert.equal(kept.length, 20);
  assert.equal([...store.map.keys()].filter((k) => k.startsWith('ver:')).length, 20);
  assert.equal((await call('GET', `/sync/plan?id=${ID}`, undefined, ada)).data, '{"n":29}');
});

test('nothing secret is ever sent back', async () => {
  const { call, ada, ben, accounts } = await people();
  await call('POST', '/sync/share', { id: ID, username: 'ben', role: 'view' }, ada);
  const answers = JSON.stringify([
    await call('GET', '/auth/me', undefined, ada), await call('GET', '/sync/plans', undefined, ada),
    await call('GET', '/sync/shared', undefined, ben), await guestGet(call, ben),
  ]);
  const user = await accounts.get('ada').storage.get('user');
  for (const secret of [PASSWORD, user.pw.hash, user.pw.salt, user.recovery, ada.split('~')[1]]) assert.ok(!answers.includes(secret));
  const stored = JSON.stringify([...accounts.get('ada').storage.map]);
  assert.ok(!stored.includes(PASSWORD) && !stored.includes(ada.split('~')[1]), 'passwords and tokens are kept only as fingerprints');
});

test('what the owner last saved is copied before someone else writes over it', async () => {
  const { call, ada, ben } = await people();
  await call('POST', '/sync/share', { id: ID, username: 'ben', role: 'edit' }, ada);
  await call('PUT', '/sync/plan', { id: ID, name: 'Ada house', base: 1, data: '{"n":"first"}' }, ada);
  await call('PUT', '/sync/plan', { id: ID, name: 'Ada house', base: 2, data: '{"n":"latest by ada"}' }, ada);
  await guestPut(call, ben, { base: 3, data: '{"n":"ben"}' });
  const kept = (await call('GET', `/sync/versions?id=${ID}`, undefined, ada)).versions;
  assert.equal((await call('GET', `/sync/version?id=${ID}&rev=${kept[0].rev}`, undefined, ada)).data, '{"n":"latest by ada"}');
  // the guest's own further saves do not push the history out
  await guestPut(call, ben, { base: 4, data: '{"n":"ben again"}' });
  assert.equal((await call('GET', `/sync/versions?id=${ID}`, undefined, ada)).versions.length, kept.length);
});
