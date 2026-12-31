/* The material browser: search the library, narrow by kind, keep favourites, and pick one. Each square is drawn
   from the same picture and numbers the renderers use, under one soft white light. */
(function (root) {
  'use strict';
  const Lib = root.MatLib;
  const KEY = 'floorplan.materials', SIZE = 128, SHOWN = 0.3; // each square shows 30 cm of the surface, unless the entry says
  const $ = (id) => document.getElementById(id);
  const kept = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return { fav: d.fav || [], recent: d.recent || [] }; } catch { return { fav: [], recent: [] }; } };
  const keep = (data) => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private browsing: kept until the page closes */ } };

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
      const part = Math.min(1, (entry.shows || SHOWN) / set.tile);
      pen.drawImage(img, 0, 0, img.width * part, img.height * part, 0, 0, size, size);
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
    for (const s of seen) if (s.isIntersecting) { watch.unobserve(s.target); paint(s.target, Lib.get(s.target.dataset.id)); }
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
    use.addEventListener('click', () => {
      const now = kept();
      keep({ fav: now.fav, recent: [entry.id, ...now.recent.filter((id) => id !== entry.id)].slice(0, 8) });
      $('matlib').close();
      pick(entry);
    });
    const on = data.fav.includes(entry.id);
    const star = make('button', { type: 'button', className: 'mat-fav', textContent: on ? '★' : '☆' });
    star.setAttribute('aria-pressed', String(on));
    star.setAttribute('aria-label', `${on ? 'Remove from' : 'Add to'} favourites: ${entry.name}`);
    star.addEventListener('click', () => {
      const now = kept(), has = now.fav.includes(entry.id);
      keep({ fav: has ? now.fav.filter((id) => id !== entry.id) : [...now.fav, entry.id], recent: now.recent });
      fill();
    });
    box.append(use, star);
    if (watch) watch.observe(square); else paint(square, entry);
    return box;
  }

  /* what the search box, the kind buttons, and favourites and recents leave */
  function matching(words, category, data) {
    const terms = words.toLowerCase().split(/\s+/).filter(Boolean);
    const from = category === 'Favourites' ? data.fav.map(Lib.get).filter(Boolean)
      : category === 'Recent' ? data.recent.map(Lib.get).filter(Boolean)
        : Lib.list.filter((e) => category === 'All' || e.category === category);
    return from.filter((e) => terms.every((t) => `${e.name} ${e.category}`.toLowerCase().includes(t)));
  }

  let chosen = '';
  function fill() {
    const data = kept(), found = matching($('matlib-search').value, kind, data);
    if (watch) watch.disconnect();
    $('matlib-list').replaceChildren(...found.map((e) => card(e, data, chosen)));
    $('matlib-none').hidden = !!found.length;
    $('matlib-count').textContent = `${found.length} material${found.length === 1 ? '' : 's'}`;
    for (const b of $('matlib-kinds').children) b.setAttribute('aria-pressed', String(b.textContent === kind));
  }

  let ready = false;
  function setUp() {
    ready = true;
    $('matlib-kinds').replaceChildren(...['All', 'Favourites', 'Recent', ...Lib.categories()].map((name) => {
      const b = make('button', { type: 'button', textContent: name });
      b.addEventListener('click', () => { kind = name; fill(); $('matlib-list').scrollTop = 0; });
      return b;
    }));
    $('matlib-search').addEventListener('input', fill);
    $('matlib-close').addEventListener('click', () => $('matlib').close());
  }

  /* `current` is the id in use, `onPick(entry)` is told the one chosen. */
  function open({ current = '', title = 'Material', show = '', onPick }) {
    if (!ready) setUp();
    pick = onPick;
    chosen = current;
    $('matlib-title').textContent = title;
    $('matlib-search').value = '';
    kind = current && Lib.get(current) ? Lib.get(current).category : show || 'All';
    fill();
    $('matlib').showModal();
  }

  root.MatPick = { open, matching };
})(window);
