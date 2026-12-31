const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', 'js', name), 'utf8');

/* A browser with nothing but storage, an address and the consent dialog. */
function browser({ search = '', stored = {}, answer = 'allow' } = {}) {
  const sent = [], kept = { ...stored }, asked = [];
  const dialog = {
    returnValue: '',
    addEventListener(type, done) { this.done = done; },
    showModal() { asked.push(1); this.returnValue = answer; queueMicrotask(() => this.done()); },
  };
  const context = {
    URLSearchParams, location: { search },
    localStorage: { getItem: (k) => (k in kept ? kept[k] : null), setItem: (k, v) => { kept[k] = String(v); }, removeItem: (k) => { delete kept[k]; } },
    document: { getElementById: () => dialog },
    fetch: async (url) => { sent.push(url); return { ok: true, json: async () => ({ name: 'sofa' }) }; },
  };
  vm.createContext(context);
  vm.runInContext(read('access.js'), context);
  vm.runInContext(read('ai.js'), context);
  return { AI: context.AI, Access: context.Access, sent, kept, asked };
}

test('external AI is off for a new visitor and nothing can be sent', async () => {
  const b = browser();
  assert.strictEqual(b.AI.isOn(), false);
  assert.strictEqual(await b.AI.permit(), false);
  await assert.rejects(b.AI.photo('data:image/jpeg;base64,x'), /Nothing was sent/);
  assert.deepStrictEqual([b.sent.length, b.asked.length], [0, 0]);
});

test('switching it on still asks before the first send, and the answer is remembered', async () => {
  const b = browser();
  b.AI.setOn(true);
  await assert.rejects(b.AI.photo('x'), /Nothing was sent/);
  assert.strictEqual(await b.AI.permit(), true);
  assert.strictEqual(await b.AI.permit(), true);
  await b.AI.photo('x');
  assert.deepStrictEqual([b.asked.length, b.sent.length], [1, 1]);
  const again = browser({ stored: b.kept });
  assert.strictEqual(await again.AI.permit(), true);
  assert.strictEqual(again.asked.length, 0);
});

test('declining switches it off; dismissing the question sends nothing and changes nothing', async () => {
  const no = browser({ stored: { 'floorplan.ai': 'on' }, answer: 'off' });
  assert.strictEqual(await no.AI.permit(), false);
  assert.strictEqual(no.AI.isOn(), false);
  const away = browser({ stored: { 'floorplan.ai': 'on' }, answer: '' });
  assert.strictEqual(await away.AI.permit(), false);
  assert.strictEqual(away.AI.isOn(), true);
});

test('a testing device starts with it on, still asks, and the switch wins', async () => {
  const b = browser({ search: '?testing=on' });
  assert.strictEqual(b.Access.level(), 'testing');
  assert.strictEqual(b.AI.isOn(), true);
  await assert.rejects(b.AI.photo('x'), /Nothing was sent/);
  b.AI.setOn(false);
  assert.strictEqual(browser({ stored: b.kept }).AI.isOn(), false);
  assert.strictEqual(browser({ search: '?testing=off', stored: { 'floorplan.testing': '1' } }).AI.isOn(), false);
});

test('someone who had switched it off before stays off, and switching off is understood by earlier versions', () => {
  assert.strictEqual(browser({ search: '?testing=on', stored: { 'floorplan.ai.off': '1' } }).AI.isOn(), false);
  const b = browser();
  b.AI.setOn(false);
  assert.strictEqual(b.kept['floorplan.ai.off'], '1');
});
