const test = require('node:test');
const assert = require('node:assert');
const Versions = require('../js/versions.js'), Redrawn = require('../js/redrawn.js');
const Glass = require('../js/glass.js'), Mesh = require('../js/mesh3d.js'), RenderScene = require('../js/renderscene.js');

const CHANDELIER = 'furn-rm_chandelier_brass_branch_globes';
const piece = (more) => ({ id: 'p', layer: 'l', type: 'furniture', style: 'model', model: CHANDELIER, c: { x: 0, y: 0 }, angle: 0, w: 1.3, h: 1.48, tall: 1.23, lift: 1.79, ...more });
const glassIn = (el) => {
  const { clear, panes } = Mesh.build([el], {});
  const kinds = new Set();
  for (let i = 0; i < clear.length; i += 10) kinds.add(Glass.finishOf(clear[i + 6], clear[i + 7], clear[i + 8], clear[i + 9]));
  return { kinds: [...kinds], panes, clear };
};

test('a saved piece takes the newest look, and keeps whichever was chosen', () => {
  assert.strictEqual(Redrawn.own(piece()), 'branchglobes');
  assert.strictEqual(Redrawn.own(piece({ look: 1 })), null);
  assert.strictEqual(Redrawn.own(piece({ look: 2 })), 'branchglobes');
  assert.strictEqual(Redrawn.own(piece({ look: 99 })), 'branchglobes');
});

test('a drawing that changes a shape is offered, not applied', () => {
  for (const model of Versions.OFFERED) {
    assert.strictEqual(Redrawn.own(piece({ model })), null, model);
    assert.ok(Redrawn.own(piece({ model, look: 2 })), model);
    assert.strictEqual(Versions.stamp(piece({ model }), 2, true).look, undefined, model);
  }
});

test('after launch a placed piece keeps the look it had until asked', () => {
  const old = piece();
  assert.strictEqual(Versions.lookOf(old, 3, true, { [CHANDELIER]: 2 }), 2);
  assert.strictEqual(Versions.lookOf({ ...old, look: 3 }, 3, true, { [CHANDELIER]: 2 }), 3);
  assert.strictEqual(Versions.lookOf(old, 3, false), 3);
  assert.strictEqual(Versions.stamp(old, 3, true).look, 3);
  assert.strictEqual(Versions.stamp(old, 3, false), old);
});

test('a plan is told about a redrawn piece once, and not about one drawn as the original', () => {
  const drawn = (el) => Redrawn.own({ ...el, look: 2 }) !== null;
  const plan = [piece(), piece({ id: 'q' }), { ...piece({ id: 'r' }), model: 'something-else' }];
  const news = Versions.news(plan, 0, drawn);
  assert.strictEqual(news.length, 1);
  assert.strictEqual(news[0].pieces.length, 2);
  assert.deepStrictEqual(Versions.news(plan, Versions.REVISION, drawn), []);
});

test('the chandelier is frosted, and its globes can be made any other kind', () => {
  assert.deepStrictEqual(glassIn(piece()).kinds, ['frosted']);
  assert.ok(glassIn(piece()).panes > 0, 'the glass control is offered');
  for (const id of Object.keys(Glass.FINISHES).filter((k) => k !== 'groove')) assert.deepStrictEqual(glassIn(piece({ glass: id })).kinds.filter((k) => k !== 'groove' || id !== 'fluted'), [id], id);
});

test('textured and ribbed glass lean their surface, smooth glass does not', () => {
  const normals = (glass) => glassIn(piece({ glass })).clear.filter((_, i) => i % 10 >= 3 && i % 10 < 6);
  const smooth = normals('clear');
  assert.deepStrictEqual(normals('frosted'), smooth);
  for (const id of ['seeded', 'textfrost', 'fluted']) assert.notDeepStrictEqual(normals(id), smooth, id);
});

test('the photo renderers are told how each kind passes light', () => {
  for (const id of ['seeded', 'textfrost', 'fluted', 'opal', 'smoked', 'amber']) {
    const scene = RenderScene.from({ lists: [], lamps: [], eye: [0, 2, 3], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 50, clear: glassIn(piece({ glass: id })).clear });
    const found = scene.materials.find((m) => m.name === `glass.${id}`);
    assert.ok(found, id);
    assert.strictEqual(found.roughness, Glass.FINISHES[id].rough, id);
  }
});
