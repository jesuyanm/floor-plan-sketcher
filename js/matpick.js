/* The material browser: search the library, narrow by kind, keep favourites, and pick one. Each square is drawn
   from the same picture and numbers the renderers use, under one soft white light.
   A person's own materials are library ones with changes (MatLib.setCustom). The project keeps the ones it uses, so
   that a copy of it carries them; this browser keeps them all, so that other projects can use them. */
(function (root) {
  'use strict';
  const Lib = root.MatLib;
  const KEY = 'floorplan.materials', SIZE = 128, SHOWN = 0.3; // each square shows 30 cm of the surface, unless the entry says
  const $ = (id) => document.getElementById(id);
  const kept = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return { fav: d.fav || [], recent: d.recent || [] }; } catch { return { fav: [], recent: [] }; } };
  const keep = (data) => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private browsing: kept until the page closes */ } };
  const OWN = 'floorplan.mymaterials';
  const ownKept = () => { try { return Lib.clean(JSON.parse(localStorage.getItem(OWN))); } catch { return []; } };
  const ownKeep = (defs) => { try { localStorage.setItem(OWN, JSON.stringify(defs)); return true; } catch { return false; } };
  /* The project, as the app gives it: its materials, how to save them, and how often one is used. */
  let project = { materials: () => [], save: () => true, uses: () => 0 };
  /* every material of one's own: the project's, then those made elsewhere */
  const mine = () => {
    const here = project.materials(), ids = new Set(here.map((d) => d.id));
    return [...here, ...ownKept().filter((d) => !ids.has(d.id))];
  };
  const entryOf = (id) => {
    const def = !Lib.get(id) && mine().find((d) => d.id === id);
    return def ? Lib.made(def) : Lib.get(id);
  };
  const freeSlot = (defs) => defs.reduce((n, d) => Math.max(n, d.slot), 0) + 1;

  /* Wherever a design holds this material beside the colour it had, the colour follows the material's new one. */
  const PAIRS = [['wallLib', 'wallFill'], ['ceilingLib', 'ceilingFill'], ['cabLib', 'cabColour'], ['lib', 'fill'], ['mat', 'colour']];
  function recolour(data, { id, was, now }) {
    if (Array.isArray(data)) return data.map((v) => recolour(v, { id, was, now }));
    if (!data || typeof data !== 'object') return data;
    const out = {};
    for (const [k, v] of Object.entries(data)) out[k] = recolour(v, { id, was, now });
    for (const [material, colour] of PAIRS) if (out[material] === id && typeof out[colour] === 'string' && out[colour].toLowerCase() === was) out[colour] = now;
    return out;
  }

  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toScreen = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const pictures = new Map();
  const picture = (set) => {
    if (!pictures.has(set)) pictures.set(set, new Promise((ok) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => { pictures.delete(set); ok(null); };
      img.src = `assets/pbr/${set}/${root.MatSets[set] ? 'color' : 'tint'}.jpg`;
    }));
    return pictures.get(set);
  };

  /* The surface itself: the colour, times the neutral photograph where there is one. */
  async function paint(canvas, entry, colour = entry.colour) {
    const pen = canvas.getContext('2d', { willReadFrequently: true }), size = canvas.width;
    pen.fillStyle = colour;
    pen.fillRect(0, 0, size, size);
    const set = entry.texture && root.Materials.TEXTURES[entry.texture], img = set && (await picture(entry.texture));
    if (img) {
      const across = (size * set.tile * (entry.scale || 1)) / (entry.shows || SHOWN); // one copy of the picture, in dots
      pen.save();
      if (entry.spin) { pen.translate(size, 0); pen.rotate(Math.PI / 2); }
      for (let x = 0; x < size; x += across) for (let y = 0; y < size; y += across) pen.drawImage(img, x, y, across, across);
      pen.restore();
      const data = pen.getImageData(0, 0, size, size), px = data.data;
      const base = [1, 3, 5].map((i) => toLinear(parseInt(colour.slice(i, i + 2), 16) / 255));
      const luts = [0, 1, 2].map((k) => Array.from({ length: 256 }, (_, v) => Math.round(toScreen(Math.min(1, (base[k] * toLinear(v / 255)) / (set.photo ? set.light[k] : set.mean))) * 255)));
      for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) px[i + k] = luts[k][px[i + k]];
      pen.putImageData(data, 0, 0);
    }
    // the light: a highlight that is small and bright on a gloss, broad and faint on a matte; metals also darken
    const sharp = 1 - entry.rough;
    if (entry.metal) {
      const band = pen.createLinearGradient(0, 0, size, size);
      for (const [at, shade] of [[0, 0.25], [0.3, -0.25 - 0.5 * sharp], [0.5, 0.35], [0.75, -0.2 - 0.35 * sharp], [1, 0.1]]) band.addColorStop(at, shade > 0 ? `rgba(0,0,0,${shade * 0.8})` : `rgba(255,255,255,${-shade * 0.8})`);
      pen.fillStyle = band;
      pen.fillRect(0, 0, size, size);
    }
    const spot = pen.createRadialGradient(size * 0.32, size * 0.28, 0, size * 0.32, size * 0.28, size * (0.12 + 0.7 * entry.rough));
    spot.addColorStop(0, `rgba(255,255,255,${0.05 + 0.6 * sharp * sharp})`);
    spot.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = spot;
    pen.fillRect(0, 0, size, size);
  }

  let pick = null, kind = 'All';
  /* squares are painted as they scroll into view */
  const watch = root.IntersectionObserver ? new IntersectionObserver((seen) => {
    for (const s of seen) if (s.isIntersecting) { watch.unobserve(s.target); paint(s.target, entryOf(s.target.dataset.id)); }
  }, { rootMargin: '150px' }) : null;

  const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  function card(entry, data, chosen) {
    const box = make('li', { className: 'mat' });
    const use = make('button', { type: 'button', className: 'mat-use' });
    use.setAttribute('aria-pressed', String(entry.id === chosen));
    const square = make('canvas', { width: SIZE, height: SIZE });
    square.dataset.id = entry.id;
    square.setAttribute('aria-hidden', 'true');
    use.append(square, make('span', { textContent: entry.name }));
    use.addEventListener('click', () => choose(entry));
    const change = make('button', { type: 'button', className: 'mat-make', textContent: '✎' });
    change.setAttribute('aria-label', entry.custom ? `Change ${entry.name}` : `Make your own from ${entry.name}`);
    change.title = entry.custom ? 'Change this material' : 'Make your own from this one';
    change.addEventListener('click', () => edit(entry));
    const on = data.fav.includes(entry.id);
    const star = make('button', { type: 'button', className: 'mat-fav', textContent: on ? '★' : '☆' });
    star.setAttribute('aria-pressed', String(on));
    star.setAttribute('aria-label', `${on ? 'Remove from' : 'Add to'} favourites: ${entry.name}`);
    star.addEventListener('click', () => {
      const now = kept(), has = now.fav.includes(entry.id);
      keep({ fav: has ? now.fav.filter((id) => id !== entry.id) : [...now.fav, entry.id], recent: now.recent });
      fill();
    });
    box.append(use, change, star);
    if (watch) watch.observe(square); else paint(square, entry);
    return box;
  }

  /* what the search box, the kind buttons, and favourites and recents leave */
  function matching(words, category, data) {
    const terms = words.toLowerCase().split(/\s+/).filter(Boolean);
    const own = () => mine().map(Lib.made);
    const from = category === 'Favourites' ? data.fav.map(entryOf).filter(Boolean)
      : category === 'Recent' ? data.recent.map(entryOf).filter(Boolean)
        : category === 'My materials' ? own()
          : category === 'All' ? [...own(), ...Lib.list] : Lib.list.filter((e) => e.category === category);
    return from.filter((e) => terms.every((t) => `${e.name} ${e.category}`.toLowerCase().includes(t)));
  }

  let chosen = '';
  function fill() {
    const data = kept(), found = matching($('matlib-search').value, kind, data);
    if (watch) watch.disconnect();
    $('matlib-list').replaceChildren(...found.map((e) => card(e, data, chosen)));
    $('matlib-none').hidden = !!found.length;
    $('matlib-none').textContent = kind === 'My materials' && !mine().length ? 'Nothing here yet. Press the pencil on any material to make your own from it.' : 'Nothing matches. Try a shorter word, or another kind.';
    $('matlib-count').textContent = `${found.length} material${found.length === 1 ? '' : 's'}`;
    for (const b of $('matlib-kinds').children) b.setAttribute('aria-pressed', String(b.textContent === kind));
  }

  /* ---------- using, making and changing ---------- */

  /* Tells the caller which was chosen; one of one's own is first made part of the project. */
  function choose(entry) {
    if (entry.custom && !project.materials().some((d) => d.id === entry.id)) {
      const def = mine().find((d) => d.id === entry.id), here = project.materials();
      if (!def || !project.save([...here, { ...def, slot: freeSlot(here) }])) return;
    }
    const now = kept();
    keep({ fav: now.fav, recent: [entry.id, ...now.recent.filter((id) => id !== entry.id)].slice(0, 8) });
    $('matlib').close();
    pick(Lib.get(entry.id));
  }

  const FINISHES = [['', 'As the original'], ['0.75', 'Matte'], ['0.35', 'Satin'], ['0.08', 'Polished']];
  const SCALES = [['0.5', 'Half size'], ['0.75', 'Three quarters'], ['1', 'Real size'], ['1.5', 'Half as large again'], ['2', 'Double']];
  const RELIEFS = [['0', 'Smooth'], ['0.5', 'Soft'], ['1', 'As the original'], ['2', 'Strong']];
  let editing = null; // the entry the editor was opened on

  /* What the editor's fields make of the material it was opened on. */
  function drafted(id) {
    const base = Lib.get(editing.from || editing.id);
    return { id, name: $('matlib-name').value.trim() || `${base.name}, my own`, base: base.id, colour: $('matlib-colour').value,
      rough: $('matlib-rough').value === '' ? base.rough : +$('matlib-rough').value, scale: +$('matlib-scale').value, turn: +$('matlib-turn').value, relief: +$('matlib-relief').value };
  }
  function preview() {
    const entry = Lib.made(Lib.clean([{ ...drafted('my.preview'), slot: 1 }])[0]);
    paint($('matlib-preview'), { ...entry, shows: 0.6 });
  }
  function editorShown(on) {
    $('matlib-edit').hidden = !on;
    for (const id of ['matlib-search', 'matlib-kinds', 'matlib-count', 'matlib-list']) $(id).hidden = on;
    if (on) $('matlib-none').hidden = true;
  }
  function edit(entry) {
    editing = entry;
    const def = entry.custom ? mine().find((d) => d.id === entry.id) : null, base = Lib.get(entry.from || entry.id);
    $('matlib-name').value = def ? def.name : `${base.name}, my own`.slice(0, 60);
    $('matlib-colour').value = entry.colour;
    $('matlib-rough').value = def && FINISHES.some(([v]) => v && +v === def.rough) ? String(def.rough) : '';
    for (const [field, list, value] of [['matlib-scale', SCALES, def ? def.scale : 1], ['matlib-relief', RELIEFS, def ? def.relief : 1]]) {
      // the nearest of the choices, for a value set some other way
      $(field).value = list.reduce((best, [v]) => (Math.abs(+v - value) < Math.abs(+best - value) ? v : best), list[0][0]);
    }
    $('matlib-turn').value = String(def ? def.turn : 0);
    for (const row of $('matlib-edit').querySelectorAll('.matlib-pictured')) row.hidden = !base.texture;
    $('matlib-copy').hidden = $('matlib-delete').hidden = !def;
    $('matlib-delete').textContent = 'Delete';
    $('matlib-save').textContent = 'Save and use';
    $('matlib-said').textContent = '';
    editorShown(true);
    preview();
  }

  /* Saves the editor as `id`, in the project and in this browser. Returns its entry, or null if it could not be. */
  function store(id) {
    const here = project.materials(), old = here.find((d) => d.id === id);
    const def = { ...drafted(id), slot: old ? old.slot : freeSlot(here) };
    const was = mine().find((d) => d.id === id)?.colour;
    if (!project.save([...here.filter((d) => d.id !== id), def], was ? { id, was, now: def.colour } : null)) return null;
    if (!ownKeep([...ownKept().filter((d) => d.id !== id), def])) $('matlib-said').textContent = 'Saved in this project, but this browser would not keep it for others.';
    return Lib.get(id);
  }
  const newId = () => `my.${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;

  function remove() {
    const button = $('matlib-delete');
    if (button.textContent === 'Delete') { button.textContent = 'Delete: press again'; return; }
    const id = editing.id, used = project.uses(id);
    ownKeep(ownKept().filter((d) => d.id !== id));
    if (!used) project.save(project.materials().filter((d) => d.id !== id));
    editorShown(false);
    fill();
    if (used) $('matlib-count').textContent = 'Removed from this browser. This project still uses it, so it stays here.';
  }

  let ready = false;
  function setUp() {
    ready = true;
    $('matlib-kinds').replaceChildren(...['All', 'My materials', 'Favourites', 'Recent', ...Lib.categories()].map((name) => {
      const b = make('button', { type: 'button', textContent: name });
      b.addEventListener('click', () => { kind = name; fill(); $('matlib-list').scrollTop = 0; });
      return b;
    }));
    $('matlib-search').addEventListener('input', fill);
    $('matlib-close').addEventListener('click', () => $('matlib').close());
    for (const [field, list] of [['matlib-rough', FINISHES], ['matlib-scale', SCALES], ['matlib-relief', RELIEFS]]) $(field).replaceChildren(...list.map(([value, name]) => new Option(name, value)));
    $('matlib-edit').addEventListener('input', preview);
    $('matlib-edit').addEventListener('submit', (e) => {
      e.preventDefault();
      const entry = store(editing.custom ? editing.id : newId());
      if (entry) choose(entry);
    });
    $('matlib-copy').addEventListener('click', () => {
      if ($('matlib-name').value.trim() === editing.name) $('matlib-name').value = `${editing.name} copy`.slice(0, 60);
      const entry = store(newId());
      if (!entry) return;
      edit(entry);
      $('matlib-said').textContent = 'Saved as a new material. Change it as you like.';
    });
    $('matlib-delete').addEventListener('click', remove);
    $('matlib-cancel').addEventListener('click', () => { editorShown(false); fill(); });
  }

  /* `current` is the id in use, `onPick(entry)` is told the one chosen. */
  function open({ current = '', title = 'Material', show = '', onPick }) {
    if (!ready) setUp();
    pick = onPick;
    chosen = current;
    $('matlib-title').textContent = title;
    $('matlib-search').value = '';
    const now = current && entryOf(current);
    kind = now ? now.category : show || 'All';
    editorShown(false);
    fill();
    $('matlib').showModal();
  }

  root.MatPick = { open, matching, recolour, project: (given) => { project = given; } };
})(window);
